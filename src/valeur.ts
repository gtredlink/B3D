// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Valeur des véhicules et coût des accidents : une rayure de supercar coûte plus cher qu'une citadine à refaire. */
import type { EtatDegats } from "./degats.ts";
import { coteDe, prixDeBase } from "./marche.ts";
import type { FicheMoto } from "./motos.ts";
import { baremeDe, type Bareme, chiffrer, type LignePiece } from "./pieces.ts";
import { electroniqueDe } from "./physique/equipements.ts";
import type { FicheVoiture } from "./voitures.ts";

type Fiche = FicheMoto | FicheVoiture;
const chevaux = (f: Fiche) => f.couple.reduce((m, [t, n]) => Math.max(m, (n * t) / 7023.5), 0);

/** Prix à l'état neuf, en euros : celui du marché (`cotes.ts`), sinon une estimation d'après le gabarit, la puissance rapportée à la masse et la catégorie. */
export function prixVehicule(f: Fiche): number {
  const cote = coteDe("carrosserie" in f.visuel ? "voiture" : "moto", f.id);
  if (cote) return prixDeBase(cote);
  return f.prix || prixEstime(f);
}
/** Prix neuf déduit de la fiche seule. */
function prixEstime(f: Fiche): number {
  const ch = chevaux(f), rapport = ch / (f.masse / 1000);
  if (!("carrosserie" in f.visuel)) {
    const luxe = /Custom|GT|Routière|Trail/.test(f.categorie) ? 1.55 : /Superbike|Hyper|Café/.test(f.categorie) ? 1.35 : 1;
    return Math.round(((2600 + f.masse * 7 + 3300 * (rapport / 400) ** 1.6) * luxe) / 100) * 100;
  }
  const base = 4000 + f.masse * 8, elec = f.electrique ? 0.32 : 1;
  return Math.round((base * (f.electrique ? 1.35 : 1) * (1 + elec * (rapport / 130) ** 2.05)) / 100) * 100;
}

/**
 * Barème de réparation de ce véhicule. Une occasion bon marché garde des pièces au prix du modèle neuf ; une pièce de collection hors de prix
 * ne multiplie pas d'autant celui de ses ailes.
 */
export function baremePour(f: Fiche): Bareme {
  const genre = "carrosserie" in f.visuel ? "voiture" : "moto", prix = prixVehicule(f), neuf = prixEstime(f), base = coteDe(genre, f.id)?.neuf ? prix : prix < neuf ? neuf : Math.sqrt(prix * neuf);
  return baremeDe(genre, prix, f.marque, electroniqueDe(genre, f.id).annee, Boolean(f.electrique), base);
}

export type Difficulte = "facile" | "moyen" | "difficile" | "libre";
/** Règles d'argent. `plafond` : part maximale du portefeuille qu'un accident peut prendre, pour ne jamais ruiner une partie. */
export interface Regles {
  gains: number; casse: number; plafond: number;
  /** Cotisation, franchise et bonus-malus. Sans : chaque réparation se paie directement. */
  assurance: boolean;
  /** Trop de malus : l'assureur résilie le contrat. */
  resiliation: boolean;
  /** Véhicule hors d'état : dépanneuse jusqu'au garage. Sans : « repartir » répare sur place. */
  remorquage: boolean;
  /** Choc très violent : passage par l'hôpital. */
  hopital: boolean;
}
const TOUT = { assurance: true, resiliation: true, remorquage: true, hopital: true };
/** `libre` est la difficulté personnalisée : ses règles sont celles du joueur (`reglerPerso`). */
export const DIFFICULTES: Record<Difficulte, Regles & { nom: string; somme: number; dire: string }> = {
  facile: { nom: "Facile", somme: 25_000, gains: 2, casse: 0.4, plafond: 0.08, ...TOUT, resiliation: false, dire: "Gains doublés, accidents presque indolores." },
  moyen: { nom: "Moyen", somme: 15_000, gains: 1.3, casse: 0.75, plafond: 0.2, ...TOUT, dire: "Gains majorés de 30 %, accidents raisonnables." },
  difficile: { nom: "Difficile", somme: 5_000, gains: 1, casse: 1, plafond: 0.45, ...TOUT, dire: "Gains normaux, chaque accident compte." },
  libre: { nom: "Personnalisé", somme: 15_000, gains: 1.3, casse: 0.75, plafond: 0.2, ...TOUT, dire: "Vos propres règles, à changer quand vous voulez." },
};
/** Bornes des curseurs de la difficulté personnalisée. */
export const BORNES_PERSO = { gains: [0.5, 4, 0.1], casse: [0, 2, 0.05], plafond: [0.05, 1, 0.05] } as const;
export const BASCULES_PERSO = ["assurance", "resiliation", "remorquage", "hopital"] as const;
/** Applique des règles personnelles, même incomplètes ou abîmées. */
export function reglerPerso(x: unknown) {
  const q = (x && typeof x === "object" ? x : {}) as Partial<Regles>, r = DIFFICULTES.libre;
  for (const k of Object.keys(BORNES_PERSO) as (keyof typeof BORNES_PERSO)[]) { const y = q[k], [a, b] = BORNES_PERSO[k]; if (typeof y === "number" && Number.isFinite(y)) r[k] = Math.max(a, Math.min(b, y)); }
  for (const k of BASCULES_PERSO) if (typeof q[k] === "boolean") r[k] = q[k];
}
export function lirePerso(): Regles {
  const { gains, casse, plafond, assurance, resiliation, remorquage, hopital } = DIFFICULTES.libre;
  return { gains, casse, plafond, assurance, resiliation, remorquage, hopital };
}

/** Prix de reprise : 65 % du neuf, moins ce que coûtent les bosses. */
export const prixReprise = (prix: number, total = 0) => Math.round((prix * 0.65 * (1 - 0.6 * Math.max(0, Math.min(1, total)))) / 50) * 50;

export type Assurance = "aucune" | "eco" | "franchise" | "tous";
/** Formules : franchise = `fixe` + `part` de la valeur ; `reste` : part du surplus laissée au joueur ; `prime` : cotisation par journée, en part de la valeur ; `remorquage` et `rachat` : part à payer. */
export const ASSURANCES: Record<Assurance, { nom: string; dire: string; fixe: number; part: number; reste: number; prime: number; remorquage: number; rachat: number }> = {
  aucune: { nom: "Sans assurance", dire: "Aucune cotisation, mais vous payez tout : réparations, remorquage, dégâts causés aux autres. Interdit sur route : amende de 750 € au premier contrôle.", fixe: 0, part: 0, reste: 1, prime: 0, remorquage: 1, rachat: 1.8 },
  eco: { nom: "Éco", dire: "Petite cotisation, grosse franchise, puis 40 % du reste à votre charge. Remorquage non compris.", fixe: 250, part: 0.02, reste: 0.4, prime: 0.0015, remorquage: 1, rachat: 1.4 },
  franchise: { nom: "Confort", dire: "Petite franchise, puis 5 % du reste. La moitié du remorquage est prise en charge.", fixe: 100, part: 0.006, reste: 0.05, prime: 0.004, remorquage: 0.5, rachat: 1 },
  tous: { nom: "Tous risques", dire: "Cotisation élevée, aucune franchise : réparation et remorquage entièrement pris en charge.", fixe: 0, part: 0, reste: 0, prime: 0.009, remorquage: 0, rachat: 0.7 },
};
/** Ce qui reste à charge : franchise (`fixe` + `part` de la valeur), puis `reste` du surplus. */
export type Garantie = { fixe: number; part: number; reste: number };
export const franchiseDe = (a: Assurance, prix: number) => Math.round((ASSURANCES[a].fixe + prix * ASSURANCES[a].part) / 10) * 10;

export interface Facture {
  /** Coût réel de la réparation. */
  total: number;
  /** Payé par l'assureur de l'autre conducteur quand il est en tort. */
  tiers?: number;
  /** Part à la charge du joueur. */
  aPayer: number;
  /** Réparer coûterait plus que l'essentiel du prix d'achat. */
  epave: boolean;
  lignes: LignePiece[];
}

/** Au-delà de cette part de la valeur, le véhicule est remplacé au lieu d'être réparé. */
const SEUIL_EPAVE = 0.72;

/** Facture détaillée, élément par élément (`pieces.ts`). `quoi` : barème du véhicule, ou son seul prix pour une voiture courante. */
export function factureReparation(d: EtatDegats, quoi: Bareme | number, assurance: Assurance | Garantie = "aucune"): Facture {
  const b = typeof quoi === "number" ? baremeDe("voiture", quoi) : quoi, prix = b.prix;
  let lignes = chiffrer(d, b);
  let total = lignes.reduce((s, l) => s + l.cout, 0);
  const epave = total > prix * SEUIL_EPAVE;
  if (epave) { total = Math.round((prix * 0.8) / 10) * 10; const main = Math.round((total * 0.35) / 10) * 10; lignes = [{ nom: "caisse et mécanique remplacées", cout: total, piece: total - main, main }]; }
  const F = typeof assurance === "string" ? ASSURANCES[assurance] : assurance, franchise = F.fixe + prix * F.part, tiers = Math.min(total, Math.round((d.tiers ?? 0) / 10) * 10), reste = total - tiers;
  const aPayer = Math.round((Math.min(reste, franchise) + Math.max(0, reste - franchise) * F.reste) / 10) * 10;
  return { total, aPayer, epave, lignes, ...(tiers ? { tiers } : {}) };
}

/** Part des dégâts dont le joueur n'est pas responsable, 0 à 1 : remorquage, hôpital et remplacement suivent. */
export const partTiers = (f: Pick<Facture, "total" | "tiers">) => (f.total > 0 ? (f.tiers ?? 0) / f.total : 0);
/** Somme réellement prélevée : adoucie par la difficulté, et jamais plus qu'une part du portefeuille. */
export function aPrelever(f: Facture, credits: number, d: Difficulte, remise = 1): number {
  const { casse, plafond } = DIFFICULTES[d];
  return Math.max(0, Math.min(credits, Math.round(Math.min(f.aPayer * casse * remise, credits * plafond) / 10) * 10));
}

/** Véhicule qui ne peut plus rouler : moteur cassé, deux roues perdues ou coque détruite. */
export const horsService = (d: EtatDegats) => d.moteurCasse || d.total >= 0.95 || d.roues.filter((r) => r >= 1).length >= 2;

/** Choc que le corps encaisse mal (m/s, environ 70 km/h, 47 à moto) : passage par l'hôpital. */
export const CHOC_GRAVE = { voiture: 19, moto: 13 };
/** Gros dégâts : à partir de là, remplacer le véhicule se discute. */
export const grosDegats = (d: EtatDegats, f: Facture) => f.epave || d.total >= 0.7;
/** Remplacement par le même modèle : part du prix neuf laissée au joueur une fois l'épave reprise et l'assurance passée. */
export const REMPLACEMENT = { occasion: 0.08, neuf: 0.3 };
export const prixRemplacement = (prix: number, s: keyof typeof REMPLACEMENT, d: Difficulte, assurance: Assurance, remise = 1) =>
  Math.round((prix * REMPLACEMENT[s] * DIFFICULTES[d].casse * ASSURANCES[assurance].rachat * remise) / 10) * 10;
/** Hôpital, à la charge du blessé : forfait journalier et participation aux actes lourds (tarifs 2026), puis taxi jusqu'au garage. Les soins sont remboursés. */
export const HOPITAL = { jour: 23, actes: 32, taxi: 4, parKm: 2 };
/** Durée du séjour selon la violence du choc (m/s), de 2 à 15 jours. */
export const joursHopital = (choc: number, genre: "voiture" | "moto") => Math.max(2, Math.min(15, Math.round(2 * (choc / CHOC_GRAVE[genre]) ** 3)));
export const coutHopital = (metres: number, credits: number, jours = 2) => Math.min(credits, Math.round(HOPITAL.jour * jours + HOPITAL.actes + HOPITAL.taxi + (metres / 1000) * HOPITAL.parKm));

/** Dépannage : forfait de prise en charge, puis prix au kilomètre de route jusqu'au garage. Relevés 2026 : remorquage 120 à 280 €, puis 1,80 à 3,50 € par kilomètre ; nuit, moitié plus cher. */
export const REMORQUAGE = { forfait: 190, parKm: 3.5, nuit: 1.5 };
/** De 20 h à 7 h, tout déplacement de dépanneuse est majoré. */
export const majorationNuit = (heure: number) => (heure >= 20 || heure < 7 ? REMORQUAGE.nuit : 1);
/** Remise sur la route sans aller au garage : déplacement, treuil selon l'éloignement de la route, relevage d'un véhicule couché, carburant d'appoint. */
export const SUR_PLACE = { forfait: 110, parMetre: 1.2, treuilMax: 90, relevage: 35, appoint: 15 };
/** Litres versés par le dépanneur en panne sèche ; au plus la contenance du réservoir. */
export const JERRICAN = 5;
/** `ecart` : mètres entre le véhicule et le bord de la route. */
export function coutSurPlace(ecart: number, couche: boolean, appoint: boolean, assurance: Assurance, credits: number, d: Difficulte, nuit = 1): number {
  const p = SUR_PLACE.forfait * nuit + Math.min(SUR_PLACE.treuilMax, Math.max(0, ecart) * SUR_PLACE.parMetre) + (couche ? SUR_PLACE.relevage : 0);
  // L'assurance couvre l'intervention, jamais le carburant.
  return Math.max(0, Math.min(credits, Math.round(((p * ASSURANCES[assurance].remorquage + (appoint ? SUR_PLACE.appoint : 0)) * DIFFICULTES[d].casse) / 5) * 5));
}
export function coutRemorquage(metres: number, assurance: Assurance, credits: number, d: Difficulte, remise = 1): number {
  return Math.max(0, Math.min(credits, Math.round((REMORQUAGE.forfait + (metres / 1000) * REMORQUAGE.parKm) * DIFFICULTES[d].casse * ASSURANCES[assurance].remorquage * remise)));
}
