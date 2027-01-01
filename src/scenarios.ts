// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Épreuves courtes sur la Grande Île d'Azur : véhicule prêté, un seul objectif, médaille et prime versée une fois par palier. */
import { limitesMoto, limitesVoiture, poussee } from "./limitesVehicule.ts";
import { G } from "./physique/maths.ts";
import type { Carte } from "./carte/types.ts";
import type { StockageSimple } from "./carte/memoire.ts";
import type { Itineraire } from "./itineraire.ts";
import { SEUIL_CONFORT } from "./livraisons.ts";
import type { FicheMoto } from "./motos.ts";
import type { Portion } from "./pisteEpreuve.ts";
import type { FicheVoiture } from "./voitures.ts";

/** Ce que la médaille récompense. */
export type Mesure = "temps" | "confort" | "etat" | "reste" | "frolements" | "pointe" | "allure";
export interface Scenario {
  id: string; categorie: Categorie; nom: string; genre: "moto" | "voiture"; vehicule: string;
  /** Une phrase : quoi faire, et ce qui compte. */
  but: string;
  mesure: Mesure;
  /** Nom d'un départ rapide ou identifiant d'un relais ou d'un lieu. */
  de: string; vers?: string;
  /** Il faut s'arrêter dans le cercle, au lieu de le franchir. */
  arret?: boolean;
  circulation: "aucune" | "legere" | "normale" | "dense" | "ultra";
  /** Bronze, argent, or. Temps : multiple du temps d'un excellent pilote sur le parcours, plus large quand il y a du monde. Autres mesures : valeur à atteindre. */
  paliers: [number, number, number];
  /** Durée (s) des épreuves sans arrivée. */
  duree?: number;
  /** Carburant au départ, en part du réservoir, et accélération de la consommation. */
  carburant?: number; conso?: number;
  /** Charge à bord, kg. */
  charge?: number;
  /** Vitesse à tenir (km/h), à `TOLERANCE_ALLURE` près. */
  cible?: number;
  /** Épreuve sur circuit : la carte et la portion à parcourir, au lieu d'un départ et d'une arrivée. */
  piste?: Portion & { monde: string };
}

export const MONDE_SCENARIOS = "azur";
/** Rubriques de la liste des épreuves, dans l'ordre d'affichage. */
export const CATEGORIES = {
  chrono: { nom: "Contre la montre", aide: "Aller vite sur route, proprement." },
  terre: { nom: "Terre et gravier", aide: "Doser la glisse, route fermée." },
  douceur: { nom: "Conduite douce", aide: "Arriver sans secousse ni rayure." },
  energie: { nom: "Économie", aide: "Consommer le moins possible." },
  charge: { nom: "Lourdement chargé", aide: "Anticiper avec du poids à bord." },
  sangfroid: { nom: "Sang-froid", aide: "Autoroute et circulation." },
  circuit: { nom: "Circuit", aide: "Boucle de l'Eifel, piste fermée. Hors piste, le temps compte double." },
} as const;
export type Categorie = keyof typeof CATEGORIES;
/** Rangés par catégorie : « Suivante » passe au épreuve d’après. */
export const SCENARIOS: readonly Scenario[] = [
  { id: "pli", categorie: "chrono", nom: "Pli urgent", genre: "moto", vehicule: "mesange_mt", but: "Portez le pli de Port-Azur au relais Roc-Rouge le plus vite possible, dans la circulation.", mesure: "temps", de: "Port-Azur (Centre)", vers: "rel-canyon", circulation: "normale", paliers: [1.75, 1.46, 1.28] },
  { id: "col", categorie: "chrono", nom: "Descente du col", genre: "voiture", vehicule: "berlinette", but: "Du refuge au bas des lacets, route fermée. Le chrono décide.", mesure: "temps", de: "rel-col", vers: "Col des Cimes", circulation: "aucune", paliers: [1.5, 1.26, 1.12] },
  { id: "corniche", categorie: "chrono", nom: "La Corniche à ciel ouvert", genre: "voiture", vehicule: "sorano2000", but: "Longez la côte jusqu'au belvédère. Le moteur ne vit qu'en haut du compte-tours.", mesure: "temps", de: "Grande Corniche de l'Est", vers: "rel-corniche", circulation: "legere", paliers: [1.58, 1.33, 1.18] },
  { id: "nord", categorie: "chrono", nom: "Montée du col du Nord", genre: "moto", vehicule: "roadster", but: "Du pied du col au chalet, route fermée. Freinez droit, relancez tôt.", mesure: "temps", de: "Col du Nord", vers: "rel-colnord", circulation: "aucune", paliers: [1.5, 1.26, 1.12] },
  { id: "aiguilles", categorie: "chrono", nom: "Col des Aiguilles", genre: "voiture", vehicule: "isar23", but: "Montagne étroite et route fermée, avec une propulsion des années 80. La finesse paie plus que la puissance.", mesure: "temps", de: "Col des Aiguilles", vers: "rel-aiguilles", circulation: "aucune", paliers: [1.5, 1.26, 1.12] },
  { id: "couchant", categorie: "chrono", nom: "Corniche du Couchant", genre: "voiture", vehicule: "zephyr_r", but: "Quatre kilomètres de falaises face au large. Choisissez vos freinages.", mesure: "temps", de: "Corniche du Couchant", vers: "rel-grisaille", circulation: "aucune", paliers: [1.5, 1.26, 1.12] },
  { id: "lacnoir", categorie: "chrono", nom: "Sprint du Lac Noir", genre: "moto", vehicule: "hayase700", but: "Court et nerveux, route fermée. Pas une seconde à rendre.", mesure: "temps", de: "Lac Noir", vers: "rel-scierie", circulation: "aucune", paliers: [1.5, 1.26, 1.12] },
  { id: "calanques", categorie: "chrono", nom: "Côte sauvage", genre: "moto", vehicule: "sterne800", but: "Une route tourmentée au-dessus des calanques, avec un gros bicylindre plein de caractère.", mesure: "temps", de: "Côte sauvage", vers: "rel-roche", circulation: "legere", paliers: [1.58, 1.33, 1.18] },
  { id: "mimosas", categorie: "chrono", nom: "Corniche des Mimosas", genre: "voiture", vehicule: "brise", but: "Le toit ouvert et peu de chevaux : tout se gagne en virage.", mesure: "temps", de: "Corniche des Mimosas", vers: "rel-plage", circulation: "legere", paliers: [1.58, 1.33, 1.18] },
  { id: "crete", categorie: "chrono", nom: "La crête des Vents", genre: "voiture", vehicule: "gt3rs", but: "Une voiture de piste sur une route de montagne fermée. Elle freine plus tard que vous ne le croyez.", mesure: "temps", de: "Col des Vents", vers: "rel-grisaille", circulation: "aucune", paliers: [1.5, 1.26, 1.12] },
  { id: "ocre", categorie: "chrono", nom: "La Corniche Rouge", genre: "voiture", vehicule: "griffe19", but: "Une petite sportive légère des années 80, dans la circulation du littoral.", mesure: "temps", de: "Corniche Rouge", vers: "rel-ocre", circulation: "normale", paliers: [1.75, 1.46, 1.28] },
  { id: "levee", categorie: "chrono", nom: "La levée des Salines", genre: "moto", vehicule: "supersport600", but: "Tout droit ou presque entre les bassins : une 600 chante au-dessus de 10 000 tours.", mesure: "temps", de: "Levée des Salines", vers: "lieu-large", circulation: "aucune", paliers: [1.5, 1.26, 1.12] },
  { id: "valpin", categorie: "chrono", nom: "La montée du Val-Pin", genre: "voiture", vehicule: "isar343", but: "De la forêt au refuge par les lacets, route fermée. Dosez les gaz en sortie.", mesure: "temps", de: "Forêt Val-Pin", vers: "rel-col", circulation: "aucune", paliers: [1.5, 1.26, 1.12] },
  { id: "galet", categorie: "chrono", nom: "Belrive en urgence", genre: "voiture", vehicule: "braise", but: "Traversez Belrive jusqu'à la côte en électrique, au milieu du trafic.", mesure: "temps", de: "Belrive", vers: "rel-galet", circulation: "normale", paliers: [1.75, 1.46, 1.28] },
  { id: "tourbe", categorie: "chrono", nom: "La vieille école", genre: "moto", vehicule: "mono500", but: "Un gros monocylindre et 28 chevaux : ne perdez jamais votre élan.", mesure: "temps", de: "rel-tourbe", vers: "lieu-gare-montorage", circulation: "legere", paliers: [1.58, 1.33, 1.18] },
  { id: "brumes", categorie: "chrono", nom: "La route des Brumes", genre: "voiture", vehicule: "rallye", but: "Quatre roues motrices et une route d'altitude qui ne se repose jamais.", mesure: "temps", de: "rel-brumes", vers: "lieu-aiguilles", circulation: "aucune", paliers: [1.5, 1.26, 1.12] },
  { id: "gorges", categorie: "terre", nom: "Les gorges ocre", genre: "voiture", vehicule: "bronco68", but: "Moitié goudron, moitié gravier au fond du canyon, avec un gros V8 aux roues arrière.", mesure: "temps", de: "Canyon Roc-Rouge", vers: "lieu-gorges", circulation: "legere", paliers: [1.58, 1.33, 1.18] },
  { id: "terre", categorie: "terre", nom: "Coupe en forêt", genre: "voiture", vehicule: "groupeb", but: "Terre et gravier jusqu'à la scierie, route fermée. Laissez glisser, mais avancez.", mesure: "temps", de: "Piste 4×4 / Trail", vers: "rel-foret", circulation: "aucune", paliers: [1.5, 1.26, 1.12] },
  { id: "vergers", categorie: "terre", nom: "Spéciale des Vergers", genre: "voiture", vehicule: "rallye", but: "Quatre roues motrices et du gravier entre les vergers et le lac, route fermée.", mesure: "temps", de: "Spéciale des Vergers", vers: "rel-lac", circulation: "aucune", paliers: [1.5, 1.26, 1.12] },
  { id: "coteaux", categorie: "terre", nom: "Spéciale des Coteaux", genre: "voiture", vehicule: "saetta", but: "Une longue spéciale entre les bois et les vignes. Tenez le rythme sans sortir.", mesure: "temps", de: "Spéciale des Coteaux", vers: "lieu-coteaux", circulation: "aucune", paliers: [1.5, 1.26, 1.12] },
  { id: "verre", categorie: "douceur", nom: "Colis en verre", genre: "voiture", vehicule: "facteur", but: "Livrez au port sans freiner sec ni prendre les virages trop fort : seule compte la casse.", mesure: "confort", de: "rel-ville", vers: "rel-port", arret: true, circulation: "legere", paliers: [50, 75, 92] },
  { id: "taxi", categorie: "douceur", nom: "Client pressé", genre: "voiture", vehicule: "taxi_diesel", but: "Déposez le client à l'Autodrome sans le secouer. Il supporte mal les à-coups.", mesure: "confort", de: "Port-Azur (Centre)", vers: "lieu-autodrome", arret: true, circulation: "normale", paliers: [55, 78, 93] },
  { id: "gateau", categorie: "douceur", nom: "La pièce montée", genre: "voiture", vehicule: "pastille", but: "Le mariage attend à Port-Galet. Trois étages de crème sur la banquette : tout en souplesse.", mesure: "confort", de: "rel-belrive", vers: "rel-galet", arret: true, circulation: "legere", paliers: [50, 75, 92] },
  { id: "vacances", categorie: "douceur", nom: "Départ en vacances", genre: "voiture", vehicule: "brise", but: "Capote baissée, bagages mal calés : longez la corniche de Port-Mimosa jusqu'au belvédère, sans secousse.", mesure: "confort", de: "Port-Mimosa", vers: "lieu-mer-mimosa-panorama", arret: true, circulation: "normale", paliers: [55, 78, 93] },
  { id: "neuve", categorie: "douceur", nom: "Zéro rayure", genre: "voiture", vehicule: "absolue", but: "Convoyez cette voiture neuve à travers une circulation très dense. Chaque choc compte.", mesure: "etat", de: "Autodrome (Circuit)", vers: "rel-ville", arret: true, circulation: "ultra", paliers: [85, 95, 100] },
  { id: "collection", categorie: "douceur", nom: "Pièce de collection", genre: "voiture", vehicule: "cantata", but: "Ramenez cette ancienne du lac à Saint-Clair. Elle vaut une fortune et freine comme à son époque.", mesure: "etat", de: "Lac Bleu", vers: "rel-stclair", arret: true, circulation: "normale", paliers: [85, 95, 100] },
  { id: "reserve", categorie: "energie", nom: "Sur la réserve", genre: "voiture", vehicule: "muscle_v8", but: "Le V8 a soif et le réservoir est presque vide. Arrivez au phare avec le plus de carburant possible.", mesure: "reste", de: "rel-ville", vers: "rel-phare", circulation: "legere", carburant: 0.08, conso: 6.3, paliers: [0.1, 15, 28] },
  { id: "sobre", categorie: "energie", nom: "Trois gouttes", genre: "voiture", vehicule: "kotori", but: "Une hybride et un fond de réservoir. Anticipez, laissez rouler, et gardez-en le plus possible.", mesure: "reste", de: "rel-belrive", vers: "rel-ble", circulation: "legere", carburant: 0.05, conso: 9.5, paliers: [5, 20, 32] },
  { id: "batterie", categorie: "energie", nom: "Dernière barre", genre: "voiture", vehicule: "tarn7_elec", but: "La batterie est presque vide au milieu des salines. Lever le pied tôt la recharge un peu.", mesure: "reste", de: "Levée des Salines", vers: "rel-mulons", circulation: "legere", carburant: 0.1, conso: 5.5, paliers: [5, 20, 32] },
  { id: "glaciers", categorie: "charge", nom: "Ravitaillement des glaciers", genre: "voiture", vehicule: "mulet", but: "600 kg dans la benne et tout en montée. Gardez votre élan.", mesure: "temps", de: "rel-belv", vers: "rel-col", arret: true, circulation: "legere", charge: 600, paliers: [1.58, 1.33, 1.18] },
  { id: "vendange", categorie: "charge", nom: "Retour de vendange", genre: "voiture", vehicule: "atelier", but: "700 kg de caisses à rapporter à Belrive. Freinez tôt : le fourgon pousse.", mesure: "temps", de: "rel-vigne", vers: "rel-belrive", arret: true, circulation: "normale", charge: 700, paliers: [1.75, 1.46, 1.28] },
  { id: "vents", categorie: "charge", nom: "Descente chargée", genre: "voiture", vehicule: "musette", but: "350 kg à bord d'une vieille fourgonnette, du col à Montorage. Le chargement ne doit pas bouger.", mesure: "confort", de: "Col des Vents", vers: "rel-montorage", arret: true, circulation: "legere", charge: 350, paliers: [50, 75, 92] },
  { id: "pointe", categorie: "sangfroid", nom: "Pointe sur l'A1", genre: "voiture", vehicule: "supercar", but: "Une minute pour atteindre la plus haute vitesse possible sur l'autoroute.", mesure: "pointe", de: "Ligne droite A1", circulation: "legere", duree: 60, paliers: [240, 280, 310] },
  { id: "allure", categorie: "sangfroid", nom: "110, pas un de plus", genre: "voiture", vehicule: "griffe19", but: "Une minute et demie à 110 km/h sur l'autoroute, sans régulateur, dans la circulation.", mesure: "allure", cible: 110, de: "Ligne droite A1", circulation: "normale", duree: 90, paliers: [55, 75, 90] },
  { id: "froler", categorie: "sangfroid", nom: "À un cheveu", genre: "moto", vehicule: "sportive", but: "Deux minutes pour frôler le plus de véhicules possible, vite et sans les toucher.", mesure: "frolements", de: "Ligne droite A1", circulation: "dense", duree: 120, paliers: [3, 7, 12] },
  { id: "eifel-foret", categorie: "circuit", nom: "Premiers virages", genre: "voiture", vehicule: "gti7", but: "Du départ à la Forêt Basse avec une compacte sportive. Apprenez la piste avant de chercher le temps.", mesure: "temps", de: "", circulation: "aucune", piste: { monde: "reel-eifel", de: 135, longueur: 4900 }, paliers: [1.45, 1.24, 1.1] },
  { id: "eifel-mine", categorie: "circuit", nom: "La Mine et la Cuvette", genre: "moto", vehicule: "supersport600", but: "Du pont du village au Haut Sommet : la montée, le béton de la Cuvette, et une 600 qui veut des tours.", mesure: "temps", de: "", circulation: "aucune", piste: { monde: "reel-eifel", de: 7740, longueur: 4600 }, paliers: [1.45, 1.24, 1.1] },
  { id: "eifel-genets", categorie: "circuit", nom: "Côte aux Genêts", genre: "voiture", vehicule: "mx", but: "Peu de chevaux, peu de poids : gardez la vitesse du Haut Sommet au virage des Trois Croix.", mesure: "temps", de: "", circulation: "aucune", piste: { monde: "reel-eifel", de: 12_250, longueur: 5000 }, paliers: [1.45, 1.24, 1.1] },
  { id: "eifel-fourgon", categorie: "circuit", nom: "Le fourgon pressé", genre: "voiture", vehicule: "emissaire", but: "400 kg de pneus à livrer au Grand Chaudron, en fourgon. Freinez tôt, il est haut et lourd.", mesure: "temps", de: "", circulation: "aucune", charge: 400, piste: { monde: "reel-eifel", de: 4180, longueur: 5400 }, paliers: [1.45, 1.24, 1.1] },
  { id: "eifel-retour", categorie: "circuit", nom: "La Grande Ligne Droite", genre: "voiture", vehicule: "isar343", but: "Du Jardin des Bosses à la Compression, à fond de sixième. Le dernier freinage arrive vite.", mesure: "temps", de: "", circulation: "aucune", piste: { monde: "reel-eifel", de: 14_880, longueur: 5200 }, paliers: [1.45, 1.24, 1.1] },
  { id: "eifel-tour", categorie: "circuit", nom: "Le tour complet", genre: "voiture", vehicule: "gt3rs", but: "Vingt kilomètres et demi sans relâche, du départ à la chicane du retour. L'or se mérite.", mesure: "temps", de: "", circulation: "aucune", piste: { monde: "reel-eifel", de: 135, longueur: 20_500 }, paliers: [1.45, 1.24, 1.1] },
];

export const NOMS_MEDAILLES = ["Aucune médaille", "Bronze", "Argent", "Or"] as const;
/** Prime de chaque palier, avant le coefficient de difficulté. L'or verse aussi les paliers inférieurs jamais obtenus. */
export const PRIMES_MEDAILLES = [0, 400, 700, 1200] as const;
/** Part de la prime versée quand on réussit de nouveau une épreuve déjà gagnée. */
export const REJOUEE = 0.1;
export const COMPTE_A_REBOURS = 3;
/** Écart admis autour de l'allure demandée (km/h), et temps laissé pour l'atteindre (s). */
export const TOLERANCE_ALLURE = 5, MISE_EN_VITESSE = 15;
const RAYON_ARRIVEE = 14, RAYON_ARRET = 8, VITESSE_ARRET = 2.2;

export interface Lieu { nom: string; x: number; z: number }
export function lieu(carte: Pick<Carte, "departs" | "relais"> & Partial<Pick<Carte, "lieux">>, nom: string): Lieu | null {
  return carte.departs.find((d) => d.nom === nom) ?? carte.relais.find((r) => r.id === nom) ?? carte.lieux?.find((l) => l.id === nom) ?? null;
}

/** Vitesse (m/s) qu'on ne dépasse pas sur une route, même avec la puissance pour. */
const VITE = 60;
/** Sol lu sous le parcours : altitude et adhérence. */
type LireSol = (x: number, z: number) => { hauteur: number; mu: number };
/** Temps (s) d'un excellent pilote sur route dégagée, d'après les vraies limites du véhicule : adhérence, freins, moteur, charge, pente et revêtement. */
export function tempsReference(it: Itineraire, f: FicheMoto | FicheVoiture, charge = 0, sol?: LireSol): number {
  const PAS = 10, l = "angleMax" in f ? limitesMoto(f as FicheMoto) : limitesVoiture(f as FicheVoiture);
  // Points tous les 10 m, lissés : la ligne brute casse aux carrefours.
  const P: { x: number; z: number }[] = [it.points[0]];
  let reste = PAS;
  for (let i = 1; i < it.points.length; i++) {
    const a = it.points[i - 1], b = it.points[i], d = Math.hypot(b.x - a.x, b.z - a.z);
    let u = reste;
    for (; u <= d; u += PAS) P.push({ x: a.x + ((b.x - a.x) * u) / d, z: a.z + ((b.z - a.z) * u) / d });
    reste = u - d;
  }
  const L = P.map((_, i) => { const v = P.slice(Math.max(0, i - 1), i + 2); return { x: v.reduce((s, p) => s + p.x, 0) / v.length, z: v.reduce((s, p) => s + p.z, 0) / v.length }; });
  const S = L.map((p) => sol?.(p.x, p.z) ?? { hauteur: 0, mu: 1 }).map(({ hauteur, mu }) => ({ hauteur, mu })), part = l.masse / (l.masse + charge);
  const v = L.map((p, i) => {
    const a = L[Math.max(0, i - 2)], b = L[Math.min(L.length - 1, i + 2)], u = [p.x - a.x, p.z - a.z], w = [b.x - p.x, b.z - p.z];
    const courbure = Math.abs(Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1])) / (2 * PAS);
    return Math.min(VITE, Math.sqrt((l.lat * S[i].mu * G * 0.9) / Math.max(1e-5, courbure)));
  });
  v[0] = 1;
  for (let i = 1; i < v.length; i++) {
    const pente = Math.max(-0.15, Math.min(0.15, (S[i].hauteur - S[i - 1].hauteur) / PAS));
    v[i] = Math.min(v[i], Math.sqrt(Math.max(4, v[i - 1] ** 2 + 2 * PAS * (poussee(l, v[i - 1]) * part - G * pente))));
  }
  for (let i = v.length - 2; i > 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * PAS * l.frein * 0.8 * S[i].mu));
  let t = 0;
  for (let i = 1; i < v.length; i++) t += (2 * PAS) / (v[i] + v[i - 1]);
  return t;
}

export interface Releve { x: number; z: number; vitesse: number; acceleration: number; carburant: number; degats: number; /** Circuit : mètres parcourus, hors de la piste, portion sautée. */ fait?: number; hors?: boolean; coupe?: boolean }
export interface Resultat { medaille: 0 | 1 | 2 | 3; valeur: number; raison: string }

/** Déroulement d'une épreuve : compte à rebours, mesure, arrivée ou échec. Ne connaît ni l'affichage ni la physique. */
export class Epreuve {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly s: Scenario; readonly arrivee: Lieu | null;
  /** Seuils réels, en secondes pour les épreuves au temps. */
  readonly seuils: readonly number[];
  /** Au-delà, l'épreuve est perdue. */
  readonly limite: number;
  attente = COMPTE_A_REBOURS; temps = 0; confort = 100; frolements = 0; pointe = 0;
  private tenu = 0;
  resultat: Resultat | null = null;
  private releve: Releve | null = null;

  constructor(s: Scenario, arrivee: Lieu | null, reference: number) {
    this.s = s; this.arrivee = arrivee;
    this.seuils = s.mesure === "temps" ? s.paliers.map((k) => Math.round(k * reference)) as [number, number, number] : s.paliers;
    this.limite = s.duree ?? Math.round(reference * (s.mesure === "temps" ? s.paliers[0] * 1.4 : s.mesure === "confort" ? 2.2 : 3.2));
  }

  get lancee() { return this.attente <= 0; }
  get restant() { return Math.max(0, this.limite - this.temps); }

  private mesurer(): number {
    const r = this.releve;
    switch (this.s.mesure) {
      case "temps": return this.temps;
      case "confort": return this.confort;
      case "etat": return r ? 100 * (1 - Math.min(1, r.degats)) : 100;
      case "reste": return r && this.s.carburant ? (100 * r.carburant) / this.s.carburant : 100;
      case "frolements": return this.frolements;
      case "pointe": return this.pointe * 3.6;
      case "allure": return this.temps > MISE_EN_VITESSE ? (100 * this.tenu) / (this.temps - MISE_EN_VITESSE) : 100;
    }
  }
  get valeur() { return this.mesurer(); }

  medaille(valeur: number): 0 | 1 | 2 | 3 {
    const bon = (k: number) => this.s.mesure === "temps" ? valeur <= this.seuils[k] : valeur >= this.seuils[k] - 1e-6;
    return bon(2) ? 3 : bon(1) ? 2 : bon(0) ? 1 : 0;
  }

  /** Un choc secoue le chargement, comme pour les livraisons. */
  choc(intensite: number) { if (intensite > 2 && this.lancee) this.confort = Math.max(0, this.confort - Math.min(55, (intensite - 1) * 6)); }
  frole() { if (this.lancee && !this.resultat) this.frolements++; }

  /** Rend vrai au moment où l'épreuve se termine. */
  avancer(dt: number, r: Releve): boolean {
    if (this.resultat) return false;
    if (this.attente > 0) { this.attente -= dt; this.releve = r; return false; }
    this.releve = r; this.temps += r.hors ? 2 * dt : dt;
    this.confort = Math.max(0, this.confort - Math.max(0, Math.min(r.acceleration, 14) - SEUIL_CONFORT) * 2.4 * dt);
    this.pointe = Math.max(this.pointe, r.vitesse);
    if (this.s.cible && this.temps > MISE_EN_VITESSE && Math.abs(r.vitesse * 3.6 - this.s.cible) <= TOLERANCE_ALLURE) this.tenu += Math.min(dt, this.temps - MISE_EN_VITESSE);
    const finir = (raison: string, compte = true) => { const v = this.mesurer(); this.resultat = { medaille: compte ? this.medaille(v) : 0, valeur: v, raison }; return true; };
    if (this.s.mesure === "reste" && r.carburant < 0.0005) return finir(this.s.id === "batterie" ? "Batterie vide" : "Panne sèche", false);
    if (this.s.mesure === "confort" && this.confort <= 0) return finir(this.s.id === "taxi" ? "Le client est descendu" : "Tout est cassé", false);
    if (this.s.piste) {
      if (r.coupe) return finir("Piste coupée", false);
      if ((r.fait ?? 0) >= this.s.piste.longueur) return finir("Arrivée");
    } else if (this.arrivee) {
      const d = Math.hypot(r.x - this.arrivee.x, r.z - this.arrivee.z);
      if (this.s.arret ? d < RAYON_ARRET && r.vitesse < VITESSE_ARRET : d < RAYON_ARRIVEE) return finir("Arrivée");
    }
    if (this.temps >= this.limite) return finir(this.arrivee ? "Temps écoulé" : "Terminé", !this.arrivee);
    return false;
  }
}

const deux = (n: number) => String(n).padStart(2, "0");
export const texteTemps = (t: number) => `${Math.floor(t / 60)}:${deux(Math.floor(t % 60))}`;
/** Valeur lisible d'une mesure. */
export function texteMesure(m: Mesure, x: number): string {
  if (m === "temps") return `${Math.floor(x / 60)}:${(x % 60).toFixed(1).padStart(4, "0").replace(".", ",")}`;
  if (m === "frolements") return `${Math.round(x)} frôlement${x >= 2 ? "s" : ""}`;
  if (m === "pointe") return `${Math.round(x)} km/h`;
  return `${m === "confort" ? "intact à" : m === "etat" ? "état" : m === "allure" ? "allure tenue" : "reste"} ${Math.floor(x + 1e-6)} %`;
}
/** Seuil à atteindre, sans décimale : « 2:10 », « 92 % », « 12 ». */
export function texteSeuil(m: Mesure, x: number): string {
  return m === "temps" ? texteTemps(x) : m === "frolements" ? String(x) : m === "pointe" ? `${x} km/h` : m === "reste" && x < 1 ? "arriver" : `${x} %`;
}

export interface Palmares { medaille: number; valeur: number }
export const CLE_MEDAILLES = "b3d.medailles.v1";
/** Meilleurs résultats, gardés sur l'appareil. */
export class Medailles {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private storage: StockageSimple | null; private cle: string; private etat: Record<string, Palmares> = {};
  /** Épreuves que cette version ne connaît pas : réécrites telles quelles. */
  private autres: Record<string, unknown> = {};
  constructor(storage: StockageSimple | null, cle = CLE_MEDAILLES) {
    this.storage = storage; this.cle = cle;
    try {
      const lu: unknown = JSON.parse(storage?.getItem(cle) ?? "{}");
      if (lu && typeof lu === "object") for (const s of SCENARIOS) {
        const p = (lu as Record<string, Partial<Palmares>>)[s.id];
        if (p && [0, 1, 2, 3].includes(p.medaille as number) && Number.isFinite(p.valeur)) this.etat[s.id] = { medaille: p.medaille!, valeur: p.valeur! };
      }
      if (lu && typeof lu === "object" && !Array.isArray(lu)) this.autres = Object.fromEntries(Object.entries(lu).filter(([id]) => !SCENARIOS.some((s) => s.id === id)));
    } catch { /* palmarès illisible : on repart de zéro */ }
  }
  lire(id: string): Palmares | null { return this.etat[id] ?? null; }
  get total() { return Object.values(this.etat).reduce((s, p) => s + p.medaille, 0); }

  /** Ce que l'épreuve peut encore rapporter en médailles nouvelles. */
  reste(id: string): number { return PRIMES_MEDAILLES.reduce<number>((s, p, k) => s + (k > (this.etat[id]?.medaille ?? 0) ? p : 0), 0); }
  /** Enregistre un résultat. Rend la prime des paliers obtenus pour la première fois, sinon la petite prime d'une épreuve rejouée, et si c'est un record. */
  noter(s: Scenario, r: Resultat): { prime: number; record: boolean } {
    const avant = this.etat[s.id], a = avant?.medaille ?? 0;
    if (!r.medaille) return { prime: 0, record: false };
    const record = !avant || (s.mesure === "temps" ? r.valeur < avant.valeur : r.valeur > avant.valeur);
    let prime = 0;
    for (let k = a + 1; k <= r.medaille; k++) prime += PRIMES_MEDAILLES[k];
    prime ||= PRIMES_MEDAILLES[r.medaille] * REJOUEE;
    this.etat[s.id] = { medaille: Math.max(a, r.medaille), valeur: record ? r.valeur : avant!.valeur };
    try { this.storage?.setItem(this.cle, JSON.stringify({ ...this.autres, ...this.etat })); } catch { /* stockage refusé */ }
    return { prime, record };
  }
}
