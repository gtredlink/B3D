/** Épreuves courtes sur la Grande Île d'Azur : véhicule prêté, un seul objectif, médaille et prime versée une fois par palier. */
import type { Carte } from "./carte/types.ts";
import type { StockageSimple } from "./carte/memoire.ts";
import type { Itineraire } from "./itineraire.ts";
import { SEUIL_CONFORT } from "./livraisons.ts";
import type { FicheMoto } from "./motos.ts";
import type { FicheVoiture } from "./voitures.ts";

/** Ce que la médaille récompense. */
export type Mesure = "temps" | "confort" | "etat" | "reste" | "frolements" | "pointe";
export interface Scenario {
  id: string; nom: string; genre: "moto" | "voiture"; vehicule: string;
  /** Une phrase : quoi faire, et ce qui compte. */
  but: string;
  mesure: Mesure;
  /** Nom d'un départ rapide ou identifiant d'un relais ou d'un lieu. */
  de: string; vers?: string;
  /** Il faut s'arrêter dans le cercle, au lieu de le franchir. */
  arret?: boolean;
  circulation: "aucune" | "legere" | "normale" | "dense" | "ultra";
  /** Bronze, argent, or. Temps : multiple du temps de référence du parcours. Autres mesures : valeur à atteindre. */
  paliers: [number, number, number];
  /** Durée (s) des épreuves sans arrivée. */
  duree?: number;
  /** Carburant au départ, en part du réservoir, et accélération de la consommation. */
  carburant?: number; conso?: number;
  /** Charge à bord, kg. */
  charge?: number;
}

export const MONDE_SCENARIOS = "azur";
export const SCENARIOS: readonly Scenario[] = [
  { id: "pli", nom: "Pli urgent", genre: "moto", vehicule: "mesange_mt", but: "Portez le pli de Port-Azur au relais Roc-Rouge le plus vite possible, dans la circulation.", mesure: "temps", de: "Port-Azur (Centre)", vers: "rel-canyon", circulation: "normale", paliers: [1.9, 1.55, 1.28] },
  { id: "verre", nom: "Colis en verre", genre: "voiture", vehicule: "facteur", but: "Livrez au port sans freiner sec ni prendre les virages trop fort : seule compte la casse.", mesure: "confort", de: "rel-ville", vers: "rel-port", arret: true, circulation: "legere", paliers: [50, 75, 92] },
  { id: "col", nom: "Descente du col", genre: "voiture", vehicule: "berlinette", but: "Du refuge au bas des lacets, route fermée. Le chrono décide.", mesure: "temps", de: "rel-col", vers: "Col des Cimes", circulation: "aucune", paliers: [1.6, 1.32, 1.12] },
  { id: "pointe", nom: "Pointe sur l'A1", genre: "voiture", vehicule: "supercar", but: "Une minute pour atteindre la plus haute vitesse possible sur l'autoroute.", mesure: "pointe", de: "Ligne droite A1", circulation: "legere", duree: 60, paliers: [240, 280, 310] },
  { id: "taxi", nom: "Client pressé", genre: "voiture", vehicule: "taxi_diesel", but: "Déposez le client à l'Autodrome sans le secouer. Il supporte mal les à-coups.", mesure: "confort", de: "Port-Azur (Centre)", vers: "lieu-autodrome", arret: true, circulation: "normale", paliers: [55, 78, 93] },
  { id: "terre", nom: "Coupe en forêt", genre: "voiture", vehicule: "groupeb", but: "Terre et gravier jusqu'à la scierie, route fermée. Laissez glisser, mais avancez.", mesure: "temps", de: "Piste 4×4 / Trail", vers: "rel-foret", circulation: "aucune", paliers: [1.6, 1.3, 1.1] },
  { id: "reserve", nom: "Sur la réserve", genre: "voiture", vehicule: "muscle_v8", but: "Le V8 a soif et le réservoir est presque vide. Arrivez au phare avec le plus de carburant possible.", mesure: "reste", de: "rel-ville", vers: "rel-phare", circulation: "legere", carburant: 0.08, conso: 6.3, paliers: [0.1, 15, 28] },
  { id: "froler", nom: "À un cheveu", genre: "moto", vehicule: "sportive", but: "Deux minutes pour frôler le plus de véhicules possible, vite et sans les toucher.", mesure: "frolements", de: "Ligne droite A1", circulation: "dense", duree: 120, paliers: [3, 7, 12] },
  { id: "neuve", nom: "Zéro rayure", genre: "voiture", vehicule: "absolue", but: "Convoyez cette voiture neuve à travers une circulation très dense. Chaque choc compte.", mesure: "etat", de: "Autodrome (Circuit)", vers: "rel-ville", arret: true, circulation: "ultra", paliers: [85, 95, 100] },
  { id: "glaciers", nom: "Ravitaillement des glaciers", genre: "voiture", vehicule: "mulet", but: "600 kg dans la benne et tout en montée. Gardez votre élan.", mesure: "temps", de: "rel-belv", vers: "rel-col", arret: true, circulation: "legere", charge: 600, paliers: [1.85, 1.55, 1.3] },
];

export const NOMS_MEDAILLES = ["Aucune médaille", "Bronze", "Argent", "Or"] as const;
/** Prime de chaque palier, avant le coefficient de difficulté. L'or verse aussi les paliers inférieurs jamais obtenus. */
export const PRIMES_MEDAILLES = [0, 400, 700, 1200] as const;
export const COMPTE_A_REBOURS = 3;
const RAYON_ARRIVEE = 14, RAYON_ARRET = 8, VITESSE_ARRET = 2.2;

export interface Lieu { nom: string; x: number; z: number }
export function lieu(carte: Pick<Carte, "departs" | "relais"> & Partial<Pick<Carte, "lieux">>, nom: string): Lieu | null {
  return carte.departs.find((d) => d.nom === nom) ?? carte.relais.find((r) => r.id === nom) ?? carte.lieux?.find((l) => l.id === nom) ?? null;
}

/** Temps (s) d'un bon conducteur sur route dégagée : vitesse tenue en virage, relances selon la puissance, freinages anticipés. */
export function tempsReference(it: Itineraire, f: FicheMoto | FicheVoiture, charge = 0): number {
  // Points tous les 10 m, lissés : la ligne brute casse aux carrefours.
  const P: { x: number; z: number }[] = [it.points[0]];
  let reste = 10;
  for (let i = 1; i < it.points.length; i++) {
    const a = it.points[i - 1], b = it.points[i], l = Math.hypot(b.x - a.x, b.z - a.z);
    let d = reste;
    for (; d <= l; d += 10) P.push({ x: a.x + ((b.x - a.x) * d) / l, z: a.z + ((b.z - a.z) * d) / l });
    reste = d - l;
  }
  const L = P.map((_, i) => { const v = P.slice(Math.max(0, i - 1), i + 2); return { x: v.reduce((s, p) => s + p.x, 0) / v.length, z: v.reduce((s, p) => s + p.z, 0) / v.length }; });
  const masse = f.masse + 80 + charge, puissance = f.couple.reduce((m, [t, n]) => Math.max(m, n * t * 0.10472), 0) * 0.8, lateral = Math.min(1.1, f.pneuAvant.mu) * 6;
  const v = L.map((p, i) => {
    const a = L[Math.max(0, i - 2)], b = L[Math.min(L.length - 1, i + 2)], u = [p.x - a.x, p.z - a.z], w = [b.x - p.x, b.z - p.z];
    const angle = Math.abs(Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1])), c = angle / Math.max(5, (Math.hypot(u[0], u[1]) + Math.hypot(w[0], w[1])) / 2);
    return Math.min(45, Math.sqrt(lateral / Math.max(1e-5, c)));
  });
  v[0] = 1;
  for (let i = 1; i < v.length; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 20 * Math.min(4.5, puissance / masse / Math.max(3, v[i - 1]))));
  for (let i = v.length - 2; i > 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 20 * 5.5));
  let t = 0;
  for (let i = 1; i < v.length; i++) t += 20 / (v[i] + v[i - 1]);
  return t;
}

export interface Releve { x: number; z: number; vitesse: number; acceleration: number; carburant: number; degats: number }
export interface Resultat { medaille: 0 | 1 | 2 | 3; valeur: number; raison: string }

/** Déroulement d'une épreuve : compte à rebours, mesure, arrivée ou échec. Ne connaît ni l'affichage ni la physique. */
export class Epreuve {
  readonly s: Scenario; readonly arrivee: Lieu | null;
  /** Seuils réels, en secondes pour les épreuves au temps. */
  readonly seuils: readonly number[];
  /** Au-delà, l'épreuve est perdue. */
  readonly limite: number;
  attente = COMPTE_A_REBOURS; temps = 0; confort = 100; frolements = 0; pointe = 0;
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
    this.releve = r; this.temps += dt;
    this.confort = Math.max(0, this.confort - Math.max(0, Math.min(r.acceleration, 14) - SEUIL_CONFORT) * 2.4 * dt);
    this.pointe = Math.max(this.pointe, r.vitesse);
    const finir = (raison: string, compte = true) => { const v = this.mesurer(); this.resultat = { medaille: compte ? this.medaille(v) : 0, valeur: v, raison }; return true; };
    if (this.s.mesure === "reste" && r.carburant < 0.0005) return finir("Panne sèche", false);
    if (this.s.mesure === "confort" && this.confort <= 0) return finir(this.s.id === "taxi" ? "Le client est descendu" : "Tout est cassé", false);
    if (this.arrivee) {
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
  return `${m === "confort" ? "intact à" : m === "etat" ? "état" : "reste"} ${Math.floor(x + 1e-6)} %`;
}
/** Seuil à atteindre, sans décimale : « 2:10 », « 92 % », « 12 ». */
export function texteSeuil(m: Mesure, x: number): string {
  return m === "temps" ? texteTemps(x) : m === "frolements" ? String(x) : m === "pointe" ? `${x} km/h` : m === "reste" && x < 1 ? "arriver" : `${x} %`;
}

export interface Palmares { medaille: number; valeur: number }
export const CLE_MEDAILLES = "b3d.medailles.v1";
/** Meilleurs résultats, gardés sur l'appareil. */
export class Medailles {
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

  /** Enregistre un résultat. Rend la prime des paliers obtenus pour la première fois, et si c'est un record. */
  noter(s: Scenario, r: Resultat): { prime: number; record: boolean } {
    const avant = this.etat[s.id], a = avant?.medaille ?? 0;
    if (!r.medaille) return { prime: 0, record: false };
    const record = !avant || (s.mesure === "temps" ? r.valeur < avant.valeur : r.valeur > avant.valeur);
    let prime = 0;
    for (let k = a + 1; k <= r.medaille; k++) prime += PRIMES_MEDAILLES[k];
    this.etat[s.id] = { medaille: Math.max(a, r.medaille), valeur: record ? r.valeur : avant!.valeur };
    try { this.storage?.setItem(this.cle, JSON.stringify({ ...this.autres, ...this.etat })); } catch { /* stockage refusé */ }
    return { prime, record };
  }
}
