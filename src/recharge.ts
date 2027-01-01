// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Bornes de recharge : réseaux, tarifs, puissance reçue et déroulé d'une charge (sans Three.js ni DOM). Leur place est cherchée par `carte/bornes.ts`. */
import type { Obstacle } from "./chocs.ts";
import { melange } from "./physique/maths.ts";
import type { Vehicule } from "./physique/vehicule.ts";
import type { EtatRavitaillement, Station } from "./stations.ts";
import { jourCourant, stationsUtiles } from "./carburants.ts";

export type Reseau = "lente" | "commerce" | "rapide" | "marque";
/** Réseau rapide d'un constructeur : la marque de voitures dont toute la gamme est électrique (contrôlé par `tests/recharge.test.ts`). */
export const MARQUE_RESEAU = "Tamarack";
/**
 * Prix du kWh payé à la borne, relevés en France fin 2026 : borne lente de voirie, borne rapide de supermarché, haute puissance sans abonnement (0,54 à 0,69 €),
 * réseau de constructeur en heures normales (`prix` pour toutes les marques, `prixMarque` pour la sienne ; la nuit et la pointe, `heuresTarif`).
 * `occupation` : €/min une fois la charge finie, après le délai de grâce. `panne` : part des places hors service. Disponibilité technique relevée par l'Avere-France
 * à l'été et à l'automne 2026 : 90 % en alternatif, 85 % en continu jusqu'à 150 kW, 88 % au-delà ; réseau de constructeur bien plus fiable, part supposée.
 */
/* `kW` : puissance courante du réseau ; chaque site a la sienne, `puissanceSite`. */
export const RESEAUX: Record<Reseau, { nom: string; kW: number; prix: number; prixMarque?: number; continu: boolean; occupation: number; panne: number; couleur: number }> = {
  lente: { nom: "Ampérine", kW: 22, prix: 0.45, continu: false, occupation: 0, panne: 0.1, couleur: 0x2f9e6e },
  commerce: { nom: "Caddywatt", kW: 120, prix: 0.39, continu: true, occupation: 0, panne: 0.15, couleur: 0xe08a1e },
  rapide: { nom: "Grand Volt", kW: 300, prix: 0.61, continu: true, occupation: 0.5, panne: 0.12, couleur: 0x2b62c9 },
  marque: { nom: `${MARQUE_RESEAU} Rapide`, kW: 250, prix: 0.5, prixMarque: 0.4, continu: true, occupation: 0.5, panne: 0.02, couleur: 0x7b45c9 },
};
/** Une place : son milieu et le cap du véhicule garé nez vers la borne. */
export interface Place { x: number; z: number; cap: number }
/** (x, z, cap) : première place, où mènent GPS et dépanneuse. */
export interface Borne extends Place {
  id: string; nom: string; reseau: Reseau; places: readonly Place[];
  /** Puissance la plus forte d'une place, kW, et tension la plus haute, V. */
  kW: number; volts: number;
  /** Écart de cette borne au tarif du réseau, en proportion. */
  ecart: number;
  /** Station-service voisine, sur la même aire. */
  station?: string;
}
/** Ce qu'une prise peut donner. */
export type Prise = Pick<Borne, "reseau" | "kW" | "volts">;
/** Là où l'on reste longtemps, on trouve du courant alternatif : 7,4 kW en montagne ou au phare, 11 kW à l'hôtel ou au bureau, 22 kW ailleurs. */
const LENTES: Record<string, number> = { refuge: 7.4, phare: 7.4, hotel: 11, bureaux: 11 };
/**
 * Puissance d'un site, toujours la même, d'après ce qu'on trouve en France fin 2026 : parkings de magasins de 50 à 300 kW, bord de route 150 ou 300 kW,
 * aires d'autoroute 300 ou 400 kW, réseau de constructeur en trois générations (150, 250 et 325 kW, les deux premières limitées à 500 V).
 */
export function puissanceSite(reseau: Reseau, id: string, o: { genre?: string; aire?: boolean } = {}): Pick<Borne, "kW" | "volts"> {
  let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; const rang = Number(/\d+$/.exec(id)?.[0] ?? h), un = (l: readonly number[]) => l[rang % l.length];
  if (reseau === "lente") return { kW: LENTES[o.genre ?? ""] ?? 22, volts: 400 };
  if (reseau === "commerce") return { kW: o.genre === "cinema" ? 50 : un([120, 50, 150, 300]), volts: 1000 };
  if (reseau === "rapide") return { kW: o.aire ? un([400, 300]) : un([300, 150]), volts: 1000 };
  const kW = un([250, 150, 250, 325]); return { kW, volts: kW > 250 ? 1000 : 500 };
}
/** Milieu de la place à la borne, m. */
export const NEZ = 2.85;
/** On charge garé sur la place, ou juste devant : le câble a de la marge. */
export const PORTEE_CABLE = 4;
/**
 * Attente en jeu pour aller de 10 à 80 %, s : la charge la plus rapide, puis la plus lente. Ces bornes gardent leur ordre réel, pas leur écart :
 * une charge de `minutes[0]` ou moins prend `secondes[0]`, une charge de `minutes[1]` ou plus `secondes[1]`, soit deux minutes au plus pour le plein.
 */
export const ATTENTE = { minutes: [18, 600], secondes: [20, 88] } as const;
/** Place gardée charge finie : durée offerte, s de jeu. */
export const GRACE = 60;

/**
 * Ce que le véhicule accepte : pointe en continu, kW (0 : pas de prise rapide), alternatif, kW, et minutes de 10 à 80 % sur une borne assez puissante.
 * Chiffres des modèles réels quand ils sont publiés ; pour `libellule`, `emissaire_elec`, `foudre_x` et `eclair_r2`, durée estimée d'après des voitures proches.
 */
const CHARGEURS: Record<string, readonly [continu: number, alternatif: number, minutes: number]> = {
  electrique: [250, 11, 27], arc_perf: [250, 11, 27], eclair_y: [250, 11, 27], eclair_sr: [170, 11, 25], plaid: [250, 11, 30.6], foudre_x: [250, 11, 31], monolithe: [325, 11, 33], eclair_roadster: [0, 13, 0], eclair_r2: [250, 11, 31],
  embrun: [165, 11, 30], dorade: [85, 11, 32], otarie: [150, 11, 36], comete: [154, 6.6, 25], iris: [263, 11, 18], esker: [135, 11, 33],
  braise: [100, 11, 32], libellule: [66, 11, 40], tarn7_elec: [40, 7.2, 36], taxi_elec: [175, 11, 28.2], emissaire_elec: [100, 11, 35], nevada: [500, 22, 17], shizuku_r: [0, 3.5, 0], farallon_hr: [0, 3.6, 0], estu3_hr180: [0, 3.7, 0], estu3_hr225: [0, 3.7, 0], estu3_elec: [100, 11, 31],
  clairiere: [150, 11, 37], grelot: [50, 6.6, 30], genette: [100, 7.4, 31], lucane: [100, 7.4, 28], mugur: [40, 6.6, 30], tison: [100, 11, 32],
};
const CHARGEURS_MOTOS: typeof CHARGEURS = { electrique: [0, 6, 0], etincelle: [0, 1.3, 0], energica: [24, 3, 40],
  klassiker: [0, 2, 0], vidyut: [0, 3, 0], shanfeng: [0, 0.85, 0], costaud: [0, 1.7, 0], ovale: [0, 5, 0], castorel: [0, 6.6, 0] };
/** Batteries de 800 V d'un seul tenant : sur une borne limitée à 500 V, un convertisseur de bord plafonne la charge. */
const HAUTE_TENSION: Record<string, number> = { nevada: 150, iris: 135 };
type Rechargeable = Pick<Vehicule, "electrique" | "genre"> & { capaciteReservoir: number; fiche: { id: string; reservoir?: number; marque?: string; hybride?: { batterieWh: number; prise?: unknown } } };
/** Une hybride simple n'a pas de prise : seule l'essence la fait avancer. */
export const aPrise = (v: Pick<Rechargeable, "electrique" | "fiche">) => v.electrique || Boolean(v.fiche.hybride?.prise);
/** Boit de l'essence ou du gazole. */
export const aReservoir = (v: Pick<Rechargeable, "electrique">) => !v.electrique;
export const capaciteKWh = (v: Rechargeable) => (v.electrique ? v.capaciteReservoir : (v.fiche.hybride?.batterieWh ?? 0) / 1000);
export function chargeurDe(v: Rechargeable): readonly [continu: number, alternatif: number, minutes: number] {
  return (v.genre === "moto" ? CHARGEURS_MOTOS : CHARGEURS)[v.fiche.id] ?? (v.electrique ? (v.genre === "moto" ? [0, 6, 0] : [Math.min(250, v.capaciteReservoir * 2), 11, 32]) : [0, 3.5, 0]);
}
/** Allure d'une charge rapide, en part de la pointe : à fond batterie presque vide, puis de moins en moins. L'exposant `pente` rend la chute plus ou moins vive. */
const ALLURE: readonly (readonly [number, number])[] = [[0, 0.8], [0.1, 1], [0.2, 1], [0.5, 0.62], [0.8, 0.3]];
function allure(n: number, pente: number): number {
  const i = Math.max(1, ALLURE.findIndex(([a]) => n <= a)), [a, ya] = ALLURE[i - 1], [b, yb] = ALLURE[i]; return melange(ya, yb, Math.max(0, (n - a) / (b - a))) ** pente;
}
const minutesDe = (pente: number, kWh: number, pointe: number) => { let t = 0; for (let n = 0.105; n < 0.8; n += 0.01) t += (0.01 * kWh * 60) / (pointe * allure(n, pente)); return t; };
const pentes = new Map<string, number>();
/** Pente qui donne à ce véhicule son vrai temps de 10 à 80 %. */
function penteDe(v: Rechargeable): number {
  const kWh = capaciteKWh(v), cle = `${v.genre} ${v.fiche.id} ${kWh}`, vue = pentes.get(cle); if (vue !== undefined) return vue;
  const [pointe, , minutes] = chargeurDe(v), but = (minutes * kWh) / Math.max(1e-6, capaciteUsine(v)); let a = 0, b = 4; for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (minutesDe(m, kWh, pointe) < but) a = m; else b = m; }
  pentes.set(cle, a); return a;
}
const capaciteUsine = (v: Rechargeable) => v.fiche.reservoir ?? capaciteKWh(v);
/** Puissance qu'accepte la batterie en charge rapide à ce niveau, kW : après 80 %, elle tombe vite. */
export function accepte(v: Rechargeable, niveau: number): number {
  const pointe = chargeurDe(v)[0], pente = penteDe(v); if (niveau <= 0.8) return pointe * allure(niveau, pente);
  const bas = pointe * allure(0.8, pente); return niveau <= 0.9 ? bas * melange(1, 0.5, (niveau - 0.8) / 0.1) : bas * melange(0.5, 0.12, Math.min(1, (niveau - 0.9) / 0.1));
}
/** Prise rapide utilisable par ce véhicule sur cette borne ? Sinon, une borne rapide donne le courant alternatif. */
const enContinu = (v: Rechargeable, p: Prise) => RESEAUX[p.reseau].continu && chargeurDe(v)[0] > 0;
/** Le plus que ce véhicule puisse recevoir ici, kW, et qui en décide. */
export function plafond(v: Rechargeable, p: Prise): { kW: number; par: "borne" | "vehicule" } {
  const [continu, alternatif] = chargeurDe(v), sien = enContinu(v, p) ? Math.min(continu, p.volts <= 500 ? HAUTE_TENSION[v.fiche.id] ?? Infinity : Infinity) : alternatif, donne = enContinu(v, p) ? p.kW : Math.min(22, p.kW);
  return sien <= donne ? { kW: sien, par: "vehicule" } : { kW: donne, par: "borne" };
}
/** Puissance reçue, kW : la plus faible de la borne, du véhicule et de ce que la batterie accepte à ce niveau. En alternatif, elle ne baisse que tout à la fin. */
export function puissanceRecue(v: Rechargeable, p: Prise, niveau: number): number {
  const { kW } = plafond(v, p); return enContinu(v, p) ? Math.min(kW, accepte(v, niveau)) : kW * melange(1, 0.25, Math.max(0, Math.min(1, (niveau - 0.93) / 0.07)));
}
/** Secondes réelles pour aller d'un niveau à l'autre. */
export function dureeReelle(v: Rechargeable, p: Prise, de: number, a: number): number {
  let t = 0; const pas = 0.01, C = capaciteKWh(v); for (let n = de; n < a - 1e-6; n += pas) { const d = Math.min(pas, a - n); t += (C * d * 3600) / puissanceRecue(v, p, n + d / 2); }
  return t;
}
const vitesses = new Map<string, number>();
/** Vitesse du temps pendant cette charge : secondes réelles par seconde de jeu, propre au véhicule et à la prise. */
export function acceleration(v: Rechargeable, p: Prise): number {
  const cle = `${v.genre} ${v.fiche.id} ${capaciteKWh(v)} ${p.reseau} ${p.kW} ${p.volts}`, vue = vitesses.get(cle); if (vue !== undefined) return vue;
  const reel = dureeReelle(v, p, 0.1, 0.8), [m0, m1] = ATTENTE.minutes, [s0, s1] = ATTENTE.secondes, k = Math.max(0, Math.min(1, Math.log(reel / 60 / m0) / Math.log(m1 / m0))), r = reel / melange(s0, s1, k);
  vitesses.set(cle, r); return r;
}
/** La voiture est-elle de la marque du réseau ? */
export const duReseau = (v: Pick<Rechargeable, "fiche" | "genre">) => v.genre === "voiture" && v.fiche.marque === MARQUE_RESEAU;
/** Heures du réseau de constructeur : creuses la nuit, de pointe l'après-midi, avec leur effet sur le prix. Les autres réseaux ont un prix unique. */
export type Tranche = "creuses" | "normales" | "pointe";
export const TRANCHES: Record<Tranche, number> = { creuses: 0.68, normales: 1, pointe: 1.12 };
export const trancheDe = (reseau: Reseau, heure: number): Tranche | null => (reseau !== "marque" ? null : heure >= 23 || heure < 6 ? "creuses" : heure >= 12 ? "pointe" : "normales");
export const facteurHeure = (reseau: Reseau, heure?: number) => { const t = heure === undefined ? null : trancheDe(reseau, heure); return t ? TRANCHES[t] : 1; };
/** Prix du kWh à cette borne pour ce véhicule, au centime ; sans `heure`, celui des heures normales. */
export function tarif(b: Pick<Borne, "reseau" | "ecart">, v?: Pick<Rechargeable, "fiche" | "genre">, heure?: number): number {
  const R = RESEAUX[b.reseau]; return Math.round((v && R.prixMarque && duReseau(v) ? R.prixMarque : R.prix) * facteurHeure(b.reseau, heure) * (1 + b.ecart) * 100) / 100;
}
const tirage = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Place hors service ce jour-là : panne ou câble volé, réparé au bout d'un à trois jours, puis au tour d'une autre. Tirée du jour, sans rien garder en mémoire. */
export function enPanne(b: Pick<Borne, "id" | "reseau">, place: number, jour: number): boolean {
  const c = `${b.id}/${place}`, duree = 1 + Math.floor(tirage(`${c}/duree`) * 3); return tirage(`${c}/${Math.floor((jour + Math.floor(tirage(`${c}/debut`) * duree)) / duree)}`) < RESEAUX[b.reseau].panne;
}
/** Aucune place ne marche : le GPS et la jauge mènent ailleurs. */
export const horsService = (b: Pick<Borne, "id" | "reseau" | "places">, jour = jourCourant()) => b.places.every((_, i) => enPanne(b, i, jour));
/** Niveau de la batterie, 0 à 1. */
export const niveauDe = (v: Vehicule) => (v.electrique ? v.carburant / v.capaciteReservoir : (v as Vehicule & { batterie?: number }).batterie ?? 0);
/** Secondes de jeu pour aller jusqu'à ce niveau. */
export function dureeCharge(v: Rechargeable, p: Prise, de: number, a: number): number {
  return dureeReelle(v, p, de, a) / acceleration(v, p);
}

export function borneProche(x: number, z: number, bornes: readonly Borne[]): { borne: Borne; dist: number; place: number } | null {
  let borne: Borne | null = null, dist = Infinity, place = 0;
  for (const b of bornes) { const d = Math.hypot(b.x - x, b.z - z); if (d > dist + 40) continue; for (let i = 0; i < b.places.length; i++) { const p = b.places[i], e = Math.hypot(p.x - x, p.z - z); if (e < dist) { dist = e; borne = b; place = i; } } }
  return borne && { borne, dist, place };
}
export interface EtatCharge extends EtatRavitaillement { borne: Borne | null; /** Place hors service. */ panne?: boolean; kW: number; niveau: number; prix: number }
/** Au plus proche de la fin, la charge s'arrête d'elle-même. */
const PLEIN = 0.995;
/** `prixDe` : prix du kWh à cette borne, abonnements compris. */
export function charger(v: Vehicule, bornes: readonly Borne[], dt: number, prixDe: (b: Borne) => number = (b) => tarif(b, v)): EtatCharge {
  const p = aPrise(v) ? borneProche(v.x, v.z, bornes) : null, vide = { station: null, enCours: false, litresAjoutes: 0, kWhAjoutes: 0, coutAjoute: 0, kW: 0 };
  if (!p || p.dist > PORTEE_CABLE) return { ...vide, enZone: false, borne: null, pleinFait: false, niveau: 0, prix: 0 };
  const b = p.borne, niveau = niveauDe(v), prix = prixDe(b), plein = niveau >= PLEIN;
  if (enPanne(b, p.place, jourCourant())) return { ...vide, enZone: true, borne: b, panne: true, pleinFait: false, niveau, prix };
  if (plein || v.vitesse >= 0.8 || v.chute) return { ...vide, enZone: true, borne: b, pleinFait: plein, niveau, prix };
  const kW = puissanceRecue(v, b, niveau), kWh = Math.min((kW * acceleration(v, b) * dt) / 3600, capaciteKWh(v) * (1 - niveau));
  const pris = v.electrique ? v.remplir(kWh) : (v as Vehicule & { brancher(k: number): number }).brancher(kWh), apres = niveauDe(v);
  return { ...vide, enZone: true, borne: b, enCours: pris > 0, litresAjoutes: v.electrique ? pris : 0, kWhAjoutes: v.electrique ? 0 : pris, coutAjoute: pris * prix, pleinFait: apres >= PLEIN, kW, niveau: apres, prix };
}

export interface PointEnergie { id: string; nom: string; x: number; z: number; cap: number; dist: number; genre: "essence" | "recharge" }
type Points = { stations: readonly Station[]; bornes?: readonly Borne[] };
const enService = new WeakMap<readonly Borne[], { jour: number; l: readonly Borne[] }>();
/** Bornes dont une place au moins marche aujourd'hui. */
function bornesEnService(l: readonly Borne[]): readonly Borne[] {
  const j = jourCourant(), m = enService.get(l); if (m?.jour === j) return m.l; const r = l.filter((b) => !horsService(b, j)); enService.set(l, { jour: j, l: r }); return r;
}
/** Points où ce véhicule fait le plein de ce qui le fait avancer, carburant du jour compris. Une station qui a une prise (paddock, circuits, lieux réels) sert à tous. */
export function pointsEnergie(c: Points, v: Pick<Vehicule, "electrique" | "genre" | "fiche">, recharge = v.electrique): readonly (Station | Borne)[] {
  return recharge ? [...bornesEnService(c.bornes ?? []), ...c.stations.filter((s) => s.prise)] : stationsUtiles(v, c.stations);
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
