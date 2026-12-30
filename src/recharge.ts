/** Bornes de recharge : réseaux, tarifs, puissance reçue et déroulé d'une charge (sans Three.js ni DOM). Leur place est cherchée par `carte/bornes.ts`. */
import type { Obstacle } from "./chocs.ts";
import { melange } from "./physique/maths.ts";
import type { Vehicule } from "./physique/vehicule.ts";
import type { EtatRavitaillement, Station } from "./stations.ts";
import { stationsUtiles } from "./carburants.ts";

export type Reseau = "lente" | "commerce" | "rapide" | "marque";
/** Réseau rapide d'un constructeur : la marque de voitures dont toute la gamme est électrique (contrôlé par `tests/recharge.test.ts`). */
export const MARQUE_RESEAU = "Tamarack";
/**
 * Prix du kWh relevés en France fin 2026 : borne lente de voirie, borne rapide de supermarché, haute puissance d'autoroute sans abonnement,
 * réseau de constructeur (`prix` pour toutes les marques, `prixMarque` pour la sienne). `occupation` : €/min une fois la charge finie, après le délai de grâce.
 */
export const RESEAUX: Record<Reseau, { nom: string; kW: number; prix: number; prixMarque?: number; continu: boolean; occupation: number; couleur: number }> = {
  lente: { nom: "Ampérine", kW: 22, prix: 0.45, continu: false, occupation: 0, couleur: 0x2f9e6e },
  commerce: { nom: "Caddywatt", kW: 120, prix: 0.39, continu: true, occupation: 0, couleur: 0xe08a1e },
  rapide: { nom: "Grand Volt", kW: 300, prix: 0.61, continu: true, occupation: 0.5, couleur: 0x2b62c9 },
  marque: { nom: `${MARQUE_RESEAU} Rapide`, kW: 250, prix: 0.58, prixMarque: 0.41, continu: true, occupation: 0.5, couleur: 0x7b45c9 },
};
/** Une place : son milieu et le cap du véhicule garé nez vers la borne. */
export interface Place { x: number; z: number; cap: number }
/** (x, z, cap) : première place, où mènent GPS et dépanneuse. */
export interface Borne extends Place {
  id: string; nom: string; reseau: Reseau; places: readonly Place[];
  /** Écart de cette borne au tarif du réseau, en proportion. */
  ecart: number;
  /** Station-service voisine, sur la même aire. */
  station?: string;
}
/** Milieu de la place à la borne, m. */
export const NEZ = 2.85;
/** On charge garé sur la place, ou juste devant : le câble a de la marge. */
export const PORTEE_CABLE = 4;
/** Secondes de charge passées en une seconde de jeu : une minute sur une borne rapide, trois sur une lente, que l'on quitte sans attendre le plein. */
export const ACCELERATION = { rapide: 60, lente: 180 } as const;
/** Place gardée charge finie : durée offerte, s de jeu. */
export const GRACE = 60;

/** Puissance acceptée, kW : en continu (0 : pas de prise rapide) et en alternatif. Chiffres des modèles réels ; les absents suivent la règle de `chargeurDe`. */
const CHARGEURS: Record<string, readonly [continu: number, alternatif: number]> = {
  electrique: [250, 11], arc_perf: [250, 11], eclair_y: [250, 11], eclair_sr: [170, 11], plaid: [250, 11], foudre_x: [250, 11], monolithe: [250, 11], eclair_roadster: [0, 13], eclair_r2: [250, 11],
  braise: [100, 11], libellule: [100, 11], tarn7_elec: [40, 7.2], taxi_elec: [175, 11], emissaire_elec: [100, 11], nevada: [500, 22], shizuku_r: [0, 3.5],
};
const CHARGEURS_MOTOS: typeof CHARGEURS = { electrique: [0, 6], etincelle: [0, 3], energica: [24, 3] };
type Rechargeable = Pick<Vehicule, "electrique" | "genre"> & { capaciteReservoir: number; fiche: { id: string; marque?: string; hybride?: { batterieWh: number; prise?: unknown } } };
/** Une hybride simple n'a pas de prise : seule l'essence la fait avancer. */
export const aPrise = (v: Pick<Rechargeable, "electrique" | "fiche">) => v.electrique || Boolean(v.fiche.hybride?.prise);
/** Boit de l'essence ou du gazole. */
export const aReservoir = (v: Pick<Rechargeable, "electrique">) => !v.electrique;
export const capaciteKWh = (v: Rechargeable) => (v.electrique ? v.capaciteReservoir : (v.fiche.hybride?.batterieWh ?? 0) / 1000);
export function chargeurDe(v: Rechargeable): readonly [number, number] {
  return (v.genre === "moto" ? CHARGEURS_MOTOS : CHARGEURS)[v.fiche.id] ?? (v.electrique ? (v.genre === "moto" ? [0, 6] : [Math.min(250, v.capaciteReservoir * 2), 11]) : [0, 3.5]);
}
/** Ce qu'une batterie accepte selon son niveau, en kW par kWh de capacité : fort à moitié vide, réduit de moitié entre 50 et 80 %, presque rien à la fin. */
const COURBE: readonly (readonly [number, number])[] = [[0, 2.6], [0.1, 3.3], [0.3, 2], [0.5, 1.5], [0.8, 0.85], [0.9, 0.4], [1, 0.1]];
export function accepte(niveau: number): number {
  for (let i = 1; i < COURBE.length; i++) { const [a, ya] = COURBE[i - 1], [b, yb] = COURBE[i]; if (niveau <= b) return melange(ya, yb, Math.max(0, (niveau - a) / (b - a))); }
  return COURBE[COURBE.length - 1][1];
}
/** Puissance reçue, kW : la plus faible de la borne, de la voiture et de ce que la batterie accepte à ce niveau. Sans prise rapide, une borne rapide donne le courant alternatif. */
export function puissanceRecue(v: Rechargeable, reseau: Reseau, niveau: number): number {
  const R = RESEAUX[reseau], [continu, alternatif] = chargeurDe(v);
  return Math.min(R.continu && continu ? Math.min(R.kW, continu) : Math.min(22, alternatif), capaciteKWh(v) * accepte(niveau));
}
/** Vitesse du temps pendant cette charge : celle de la prise réellement utilisée. */
export const acceleration = (v: Rechargeable, reseau: Reseau) => (RESEAUX[reseau].continu && chargeurDe(v)[0] ? ACCELERATION.rapide : ACCELERATION.lente);
/** La voiture est-elle de la marque du réseau ? */
export const duReseau = (v: Pick<Rechargeable, "fiche" | "genre">) => v.genre === "voiture" && v.fiche.marque === MARQUE_RESEAU;
/** Prix du kWh à cette borne pour ce véhicule, au centime. */
export function tarif(b: Pick<Borne, "reseau" | "ecart">, v?: Pick<Rechargeable, "fiche" | "genre">): number {
  const R = RESEAUX[b.reseau]; return Math.round((v && R.prixMarque && duReseau(v) ? R.prixMarque : R.prix) * (1 + b.ecart) * 100) / 100;
}
/** Niveau de la batterie, 0 à 1. */
export const niveauDe = (v: Vehicule) => (v.electrique ? v.carburant / v.capaciteReservoir : (v as Vehicule & { batterie?: number }).batterie ?? 0);
/** Secondes de jeu pour aller jusqu'à ce niveau. */
export function dureeCharge(v: Rechargeable, reseau: Reseau, de: number, a: number): number {
  let t = 0; const pas = 0.01, C = capaciteKWh(v); for (let n = de; n < a - 1e-6; n += pas) { const d = Math.min(pas, a - n); t += (C * d * 3600) / puissanceRecue(v, reseau, n + d / 2); }
  return t / acceleration(v, reseau);
}

export function borneProche(x: number, z: number, bornes: readonly Borne[]): { borne: Borne; dist: number } | null {
  let borne: Borne | null = null, dist = Infinity;
  for (const b of bornes) { const d = Math.hypot(b.x - x, b.z - z); if (d > dist + 40) continue; for (const p of b.places) { const e = Math.hypot(p.x - x, p.z - z); if (e < dist) { dist = e; borne = b; } } }
  return borne && { borne, dist };
}
export interface EtatCharge extends EtatRavitaillement { borne: Borne | null; kW: number; niveau: number; prix: number }
/** Au plus proche de la fin, la charge s'arrête d'elle-même. */
const PLEIN = 0.995;
export function charger(v: Vehicule, bornes: readonly Borne[], dt: number): EtatCharge {
  const p = aPrise(v) ? borneProche(v.x, v.z, bornes) : null, vide = { station: null, enCours: false, litresAjoutes: 0, kWhAjoutes: 0, coutAjoute: 0, kW: 0 };
  if (!p || p.dist > PORTEE_CABLE) return { ...vide, enZone: false, borne: null, pleinFait: false, niveau: 0, prix: 0 };
  const b = p.borne, niveau = niveauDe(v), prix = tarif(b, v), plein = niveau >= PLEIN;
  if (plein || v.vitesse >= 0.8 || v.chute) return { ...vide, enZone: true, borne: b, pleinFait: plein, niveau, prix };
  const kW = puissanceRecue(v, b.reseau, niveau), kWh = Math.min((kW * acceleration(v, b.reseau) * dt) / 3600, capaciteKWh(v) * (1 - niveau));
  const pris = v.electrique ? v.remplir(kWh) : (v as Vehicule & { brancher(k: number): number }).brancher(kWh), apres = niveauDe(v);
  return { ...vide, enZone: true, borne: b, enCours: pris > 0, litresAjoutes: v.electrique ? pris : 0, kWhAjoutes: v.electrique ? 0 : pris, coutAjoute: pris * prix, pleinFait: apres >= PLEIN, kW, niveau: apres, prix };
}

export interface PointEnergie { id: string; nom: string; x: number; z: number; cap: number; dist: number; genre: "essence" | "recharge" }
type Points = { stations: readonly Station[]; bornes?: readonly Borne[] };
/** Points où ce véhicule fait le plein de ce qui le fait avancer, carburant du jour compris. Une station qui a une prise (paddock, circuits, lieux réels) sert à tous. */
export function pointsEnergie(c: Points, v: Pick<Vehicule, "electrique" | "genre" | "fiche">, recharge = v.electrique): readonly (Station | Borne)[] {
  return recharge ? [...(c.bornes ?? []), ...c.stations.filter((s) => s.prise)] : stationsUtiles(v, c.stations);
}
/** Le plus proche : pour l'électrique la borne, pour les autres la pompe. `recharge` : la borne d'une rechargeable. */
export function pointProche(c: Points, v: Pick<Vehicule, "x" | "z" | "electrique" | "genre" | "fiche">, recharge = v.electrique): PointEnergie | null {
  let m: PointEnergie | null = null;
  for (const p of pointsEnergie(c, v, recharge)) { const dist = Math.hypot(p.x - v.x, p.z - v.z); if (!m || dist < m.dist) m = { id: p.id, nom: p.nom, x: p.x, z: p.z, cap: p.cap, dist, genre: recharge ? "recharge" : "essence" }; }
  return m;
}

/** Point à `a` mètres devant et `d` mètres à droite d'une place. */
export const devantPlace = (p: Place, a: number, d = 0) => ({ x: p.x + Math.sin(p.cap) * a + Math.cos(p.cap) * d, z: p.z - Math.cos(p.cap) * a + Math.sin(p.cap) * d });
/** Auvent des grands sites : piliers derrière les bornes, au bout de chaque paire de places. */
export const abritee = (b: Pick<Borne, "reseau" | "places">) => b.places.length >= 4 && RESEAUX[b.reseau].continu;
export const RECUL_PILIER = 3.75, LARGEUR_PLACE = 2.8;
export const piliersDe = (b: Borne) => (abritee(b) ? b.places.filter((_, i) => i % 2 === 0 && i + 1 < b.places.length).map((p) => devantPlace(p, RECUL_PILIER, coteSuivant(b) * LARGEUR_PLACE / 2)) : []);
/** De quel côté d'une place se trouve la suivante : 1 à droite, -1 à gauche. */
export function coteSuivant(b: Pick<Borne, "places">): 1 | -1 { const [p, q] = b.places; return !q || (q.x - p.x) * Math.cos(p.cap) + (q.z - p.z) * Math.sin(p.cap) >= 0 ? 1 : -1; }
/** Mât de l'enseigne, au bout de la rangée. */
export const totemDe = (b: Borne) => devantPlace(b.places[0], NEZ + 0.1, -coteSuivant(b) * (LARGEUR_PLACE / 2 + 0.35));
export function obstaclesBorne(b: Borne): Obstacle[] {
  const boite = (q: { x: number; z: number }, dl: number, dL: number, nom: string): Obstacle => ({ forme: "boite", x: q.x, z: q.z, cap: b.cap, dl, dL, nom });
  return [...b.places.map((p) => boite(devantPlace(p, NEZ), 0.28, 0.2, "la borne de recharge")), ...piliersDe(b).map((q) => boite(q, 0.14, 0.14, "le pilier de l'auvent")), ...(b.places.length > 2 ? [boite(totemDe(b), 0.3, 0.12, "le totem des bornes")] : [])];
}

export const ECLAIR = [[1.4, -7], [-3.6, 1], [-0.4, 1], [-1.4, 7], [3.6, -1.2], [0.4, -1.2]] as const;
/** Éclair centré, une quinzaine d'unités de haut. */
export function dessinerEclair(c: CanvasRenderingContext2D, x: number, y: number, k: number) { c.beginPath(); for (const [a, b] of ECLAIR) c.lineTo(x + a * k, y + b * k); c.closePath(); c.fill(); }
