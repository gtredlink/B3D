// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Fond de chaque arrêt de taxi : supermarché et son parking, gare et son quai, école et sa cour…
 * Données pures : plans, placement sur le terrain libre, obstacles et passants. Le décor 3D est dans `modeleFonds.ts`.
 *
 * Repère d'un plan : `u` s'éloigne de la route depuis le devant du terrain, `w` court le long de la route.
 * Rien ici ne touche au réseau routier : la voie d'accès n'est qu'un sol carrossable.
 */
import { moment } from "./rythmeLieux.ts";
import { tenue } from "./physique/terrains.ts";
import { arreter, flaner, humeur, tourner, lisserPas } from "./flanerie.ts";
import type { Obstacle } from "./chocs.ts";
import { centreObstacle } from "./chocs.ts";
import type { Carte, DonneesMonde } from "./carte/types.ts";
import { coinsDePlage, riveEau, toilesDe } from "./carte/rivages.ts";
import { DECOR_LIEU, EMPRISE_LIEU, GENRES, type GenreLieu, type LieuTaxi } from "./lieux.ts";
import { accueils } from "./accueilGarages.ts";
import { DEMI_AIRE, estGenreRelais, genresRelais, type LieuFond, lieuRelais, PLANS_RELAIS } from "./relaisFonds.ts";
import { enfantsDehors, foulee, type Menace, milieuDe, type Milieu, type Pieton, rythme, tirerTenue } from "./pietons.ts";
import { MONDES_PRETS } from "./carte/mondeProcedural.ts";
import { type ModeleGare, tirerVehicule, type VehiculeGare } from "./gares.ts";
import { FONDS_POSES } from "./carte/fondsPoses.ts";
import { ecartDe } from "./carte/bornes.ts";
import { type Borne, obstaclesBorne, puissanceSite, type Reseau, RESEAUX } from "./recharge.ts";

/** Rectangle du plan : u0, u1, w0, w1. */
export type Rect = readonly [number, number, number, number];
export type Matiere = "bitume" | "dalle" | "paves" | "gravier" | "sable" | "bois" | "herbe" | "cour";
/** Rangée de places : centre `u`, début `w0`, places de 2,5 m ; `pris` = numéros occupés. */
export interface Parc { u: number; w0: number; n: number; pris: readonly number[]; modeles?: Partial<Record<number, ModeleGare>> }
/** Passant : trajet parcouru dans les deux sens, ou pose fixe tournée vers `vers` (degrés, 0 = dos à la route). */
export interface Passant { pts: readonly (readonly [number, number])[]; pose?: "telephone" | "discute" | "assis" | "allonge" | "transat" | "attable"; baignade?: boolean; vers?: number; enfant?: boolean; ete?: boolean; travail?: boolean;
  /** Installés ensemble sur le sable : ils viennent et repartent ensemble. */
  coin?: number;
  /** Marche à côté du précédent de la liste, main dans la main. */
  tient?: boolean }
/** Deux convives face à face par table (chaises de `Chantier.table`) ; les tables se remplissent dans le désordre. */
const attables = (u: number, tables: readonly number[]): Passant[] => {
  const l = tables.flatMap((w) => [-1, 1].map((k): Passant => ({ pts: [[u, w + k * 0.78]], pose: "attable", vers: -90 * k })));
  return l.map((_, i) => l[(i * 3 + 2) % l.length]);
};
export interface Plan {
  P: number; w0: number; w1: number;
  /** Axe de la voie d'accès, et point que l'on veut voir en face de l'arrêt. */
  acces: number; entree: number;
  sols: readonly (readonly [Rect, Matiere])[];
  boites: readonly (readonly [Rect, string])[];
  parcs: readonly Parc[];
  /** Véhicules hors rangées : u, w, angle en degrés (0 = vers le fond), modèle. */
  autos?: readonly (readonly [number, number, number, ModeleGare])[];
  gens: readonly Passant[];
  /** Pente acceptée (0,17 par défaut). */
  pente?: number;
}

const BAT = "un bâtiment", MOB = "le mobilier du lieu", CLOTURE = "une clôture";
/**
 * Karting derrière la tribune de l'autodrome : axe de la piste (points de passage en repère du plan, courbe fermée), largeur, et enceinte.
 * L'enceinte est pleine : les karts tournent sur un tracé calculé d'avance, personne ne peut les rencontrer.
 */
export const KARTING = {
  largeur: 3.6,
  axe: [[25.6, -12], [25.6, 0], [25.6, 14.6], [26.4, 16.6], [28.3, 17.5], [30.2, 16.6], [31, 14.6], [31, 8], [31, 2], [31.8, 0], [33.75, -0.9], [35.7, 0], [36.5, 2], [36.5, 8], [36.5, 14.4], [37.2, 16.6], [39.05, 17.2], [40.9, 16.6], [41.6, 14.4], [41.7, 5], [41.2, -1], [39.2, -5.5], [40.2, -10.5], [40.2, -14.2], [37.6, -16.8], [32.5, -16.6], [27.8, -15.8]] as readonly (readonly [number, number])[],
  enceinte: [[22.3, 22.9, -20.2, 20.2], [44.1, 44.7, -20.2, 20.2], [22.3, 44.7, -20.8, -20.2], [22.3, 44.7, 20.2, 20.8]] as readonly Rect[],
} as const;
/** Point du tracé : position, direction unitaire, courbure signée et temps de passage (s). */
export interface PointKart { u: number; w: number; du: number; dw: number; k: number; t: number }
/** Tracé échantillonné tous les `pas` mètres environ, avec le temps d'un kart qui freine avant les virages et accélère en sortie. */
export function tracerKarting(pas = 1): { pts: PointKart[]; tour: number } {
  const A = KARTING.axe, n = A.length, brut: [number, number][] = [];
  for (let i = 0; i < n; i++) { const [a, b, c, d] = [A[(i + n - 1) % n], A[i], A[(i + 1) % n], A[(i + 2) % n]]; for (let j = 0; j < 24; j++) { const t = j / 24, f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); brut.push([f(0), f(1)]); } }
  const decouper = (B: [number, number][]) => {
    const cum = [0]; for (let i = 1; i <= B.length; i++) { const a = B[i - 1], b = B[i % B.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const N = Math.round(cum[B.length] / pas), e = cum[B.length] / N, P: [number, number][] = [];
    for (let i = 0, j = 0; i < N; i++) { while (cum[j + 1] < i * e) j++; const k = (i * e - cum[j]) / (cum[j + 1] - cum[j]), a = B[j], b = B[(j + 1) % B.length]; P.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
    return { P, N, e };
  };
  // Épingles arrondies : aucun virage plus serré que ce que braque un kart
  const lisse = decouper(brut).P, m = lisse.length; for (let r = 0; r < 9; r++) { const Q = lisse.map(([u, w]) => [u, w]); for (let i = 0; i < m; i++) for (const q of [0, 1] as const) lisse[i][q] = Q[i][q] * 0.4 + (Q[(i + m - 1) % m][q] + Q[(i + 1) % m][q]) * 0.3; }
  const { P, N, e } = decouper(lisse);
  const pts: PointKart[] = P.map(([u, w], i) => { const a = P[(i + N - 1) % N], b = P[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = (u - a[0]) * (b[1] - w) - (w - a[1]) * (b[0] - u); return { u, w, du: (b[0] - a[0]) / l, dw: (b[1] - a[1]) / l, k: c / (e * e * e), t: 0 }; });
  // Vitesse tenable en virage (0,85 g), puis freinages et accélérations possibles, sur deux tours pour boucler
  const V = pts.map((_, i) => { let c = 0; for (let j = -2; j <= 2; j++) c += pts[(i + j + N) % N].k / 5; return Math.min(14, Math.sqrt(8.3 / Math.max(0.01, Math.abs(c)))); });
  for (let i = 2 * N; i > 0; i--) V[(i - 1) % N] = Math.min(V[(i - 1) % N], Math.sqrt(V[i % N] ** 2 + 2 * 6 * e)); for (let i = 0; i < 2 * N; i++) V[(i + 1) % N] = Math.min(V[(i + 1) % N], Math.sqrt(V[i % N] ** 2 + 2 * 3.2 * e));
  let t = 0; pts.forEach((p, i) => { p.t = t; t += (2 * e) / (V[i] + V[(i + 1) % N]); });
  return { pts, tour: t };
}

/** Petit commerce ou cabinet : quatre places devant, bâtiment de plain-pied. */
const PETIT: Plan = {
  P: 20.5, w0: -9.5, w1: 9.5, acces: 5.6, entree: -2,
  sols: [[[0, 10, -9.5, 9.5], "bitume"], [[10, 11.6, -9.5, 9.5], "dalle"]],
  boites: [[[11.6, 20, -8.5, 8.5], BAT]],
  parcs: [{ u: 7.2, w0: -8.5, n: 4, pris: [0, 2] }],
  gens: [{ pts: [[10.8, -7.5], [10.8, 7.5]] }, { pts: [[2.5, 1.9], [10.3, 1.9]] }, { pts: [[10.9, 4.6]], pose: "telephone", vers: 180 }],
};

export const PLANS: Partial<Record<GenreLieu, Plan>> = {
  supermarche: {
    P: 44, w0: -19, w1: 15.5, acces: 12.2, entree: -4,
    sols: [[[0, 23, -19, 15.5], "bitume"], [[23, 26, -19, 9.2], "dalle"], [[23, 44, 9.2, 15.5], "bitume"]],
    boites: [[[26, 43.5, -18.5, 9], BAT], [[12.7, 17.3, -5.4, -3.1], MOB]],
    parcs: [{ u: 3.7, w0: -18, n: 10, pris: [0, 1, 3, 6, 8] }, { u: 15, w0: -18, n: 10, pris: [1, 3, 7, 9] }],
    autos: [[36, 12.6, 180, "fourgon"]],
    gens: [{ pts: [[1, 8.2], [24.4, 8.2], [24.4, -2]] }, { pts: [[24.6, -17], [24.6, -6]] }, { pts: [[9.2, -14], [9.2, 5]] }, { pts: [[25, -12.5]], pose: "discute", vers: 90 }, { pts: [[25, -11.6]], pose: "discute", vers: -90 }, { pts: [[11.7, -4.4]], pose: "telephone", vers: 180 }],
  },
  gare: {
    P: 31, w0: -20, w1: 20, acces: 12, entree: -1,
    sols: [[[0, 12, -20, 8.6], "paves"], [[0, 12, 8.6, 20], "bitume"], [[12, 20.4, -20, 20], "dalle"], [[20.4, 25, -20, 20], "dalle"], [[25, 31, -20, 20], "gravier"]],
    boites: [[[12.4, 20.4, -7, 5], BAT], [[13, 19.8, -18, -7], BAT], [[13, 19.8, 5, 16], BAT], [[11.2, 14.8, -10.4, -6.8], BAT], [[25.8, 28.7, -16.2, 16.2], "le train"], [[30.4, 30.7, -20, 20], CLOTURE]],
    parcs: [],
    autos: [[3.2, 17.9, 180, "taxi"], [9, 17.9, 180, "auto"]],
    gens: [{ pts: [[1, 0], [11, 0]] }, { pts: [[22.4, -17], [22.4, 14]] }, { pts: [[23.6, 6]], pose: "telephone", vers: 0 }, { pts: [[6, -13]], pose: "discute", vers: 90 }, { pts: [[6, -12.1]], pose: "discute", vers: -90 }, { pts: [[10, -16], [3, 5]] }, { pts: [[23.6, -5]], pose: "telephone", vers: 0 }],
  },
  hopital: {
    P: 36, w0: -20, w1: 20, acces: 11, entree: -5,
    sols: [[[0, 20.5, -20, 20], "bitume"], [[20.5, 23.5, -20, 7.5], "dalle"], [[20.5, 23.5, 7.5, 20], "bitume"]],
    boites: [[[23.5, 35.5, -19, 7.5], BAT], [[23.5, 33, 7.5, 18.5], BAT]],
    parcs: [{ u: 3.7, w0: -19, n: 10, pris: [0, 2, 3, 7, 9] }, { u: 14.7, w0: -19, n: 10, pris: [1, 5, 8] }],
    autos: [[6, 17.8, 180, "ambulance"], [18.5, 16.4, 180, "ambulance"]],
    gens: [{ pts: [[1, 7.2], [22, 7.2], [22, -4]] }, { pts: [[22, -18], [22, -8]] }, { pts: [[22.6, -10.5]], pose: "telephone", vers: 180 }, { pts: [[22.4, 1.5]], pose: "discute", vers: 90 }, { pts: [[22.4, 2.4]], pose: "discute", vers: -90 }],
  },
  medecin: PETIT, pharmacie: PETIT,
  hotel: {
    P: 28.5, w0: -17, w1: 17, acces: 12.6, entree: -3,
    sols: [[[0, 13, -17, 17], "bitume"], [[13, 15.5, -17, 9.4], "dalle"], [[13, 28.5, 9.4, 17], "bois"]],
    boites: [[[15.5, 27.5, -16, 9], BAT], [[2.2, 6.6, -2, 6.5], MOB]],
    parcs: [{ u: 3.9, w0: -16.4, n: 5, pris: [0, 2, 3] }],
    gens: [{ pts: [[8.2, 8], [14.4, 8], [14.4, -2]] }, { pts: [[14.2, -15], [14.2, -6]] }, { pts: [[16, 10.4], [27, 10.4]], ete: true }, { pts: [[14.6, 4]], pose: "discute", vers: 90 }, { pts: [[14.6, 4.9]], pose: "discute", vers: -90 }],
  },
  restaurant: {
    P: 24, w0: -14, w1: 14, acces: 10, entree: -3,
    sols: [[[0, 10.2, -14, 14], "gravier"], [[10.2, 14.6, -13.5, 6.5], "bois"]],
    boites: [[[14.6, 23.5, -12.5, 6], BAT], [[11.4, 13.4, -12.4, -4.6], MOB], [[11.4, 13.4, 0.4, 5.6], MOB]],
    parcs: [{ u: 7.4, w0: -13.5, n: 7, pris: [0, 2, 5] }],
    gens: [{ pts: [[2, 5.6], [10.7, 5.6], [10.7, -11]] }, { pts: [[13.9, -3.4]], pose: "discute", vers: 90 }, { pts: [[13.9, -2.5]], pose: "discute", vers: -90 }, { pts: [[14, 8], [21, 8]] }, ...attables(12.4, [-11.2, -8.4, -5.6, 1.4, 4.4])],
  },
  plage: {
    P: 34, w0: -20, w1: 20, acces: 13.4, entree: -3,
    sols: [[[0, 10.4, -20, 20], "gravier"], [[10.4, 34, -20, 20], "sable"], [[10.4, 31, -4.1, -2.1], "bois"]],
    boites: [[[12, 16, -19, -11.5], BAT], [[12, 14, 7, 18.6], "les cabines de plage"], [[24.8, 26.2, -7.7, -6.3], MOB]],
    parcs: [{ u: 7.4, w0: -19, n: 11, pris: [0, 1, 3, 6, 9] }],
    autos: [[5.6, 18, 180, "campingcar"]],
    gens: [{ pts: [[11, -3.1], [30, -3.1]], ete: true }, { pts: [[17, -9.6], [17, -18]], ete: true }, { pts: [[19, 13.6]], pose: "discute", vers: 90, ete: true }, { pts: [[19, 14.6]], pose: "discute", vers: -90, ete: true }, { pts: [[33.2, -14], [33.2, 15]], ete: true }, { pts: [[17.4, 4]], pose: "telephone", vers: 0, ete: true }, { pts: [[27, 12], [22, 17]], enfant: true, ete: true }, { pts: [[11.6, 5.9], [30, 5.9]], ete: true }, { pts: [[11.6, 5.9]], enfant: true, ete: true, tient: true }],
  },
  panorama: {
    P: 22, w0: -14, w1: 14, acces: 9.4, entree: -3,
    sols: [[[0, 10.4, -14, 14], "gravier"], [[10.4, 20.4, -11, 5], "bois"], [[10.4, 20.4, 5, 14], "herbe"]],
    boites: [[[20.4, 20.7, -11, 5], CLOTURE], [[13, 15, 7, 9], MOB], [[13, 15, 10.6, 12.6], MOB]],
    parcs: [{ u: 7.4, w0: -13.5, n: 6, pris: [1, 4] }],
    gens: [{ pts: [[19.4, -9.6], [19.4, 3.6]] }, { pts: [[2, 3.4], [11.5, 3.4]] }, { pts: [[19.6, -4.8]], pose: "telephone", vers: 0 }, { pts: [[12.2, 9.4]], pose: "discute", vers: 90 }, { pts: [[12.2, 10.3]], pose: "discute", vers: -90 }],
  },
  refuge: {
    P: 21, w0: -11.5, w1: 11.5, acces: 7.6, entree: -3, pente: 0.24,
    sols: [[[0, 9, -11.5, 11.5], "gravier"], [[9, 11.6, -10, 2.4], "bois"]],
    boites: [[[11.6, 20, -10, 2], "le refuge"], [[12.4, 13.8, 4.4, 9.4], MOB]],
    parcs: [{ u: 5.9, w0: -11, n: 5, pris: [1, 3], modeles: { 1: "suv", 3: "pickup" } }],
    gens: [{ pts: [[2, 3.4], [10.2, 3.4]] }, { pts: [[10.2, -8.4]], pose: "discute", vers: 90 }, { pts: [[10.2, -7.5]], pose: "discute", vers: -90 }, { pts: [[10.3, 4.2], [10.3, 10.6]] }],
  },
  phare: {
    P: 21, w0: -12, w1: 12, acces: 8, entree: -2,
    sols: [[[0, 9.4, -12, 12], "gravier"], [[9.4, 11.4, -4.8, -3.2], "dalle"], [[9.4, 21, -12, 12], "herbe"]],
    boites: [[[11.4, 18.8, -10, 1], BAT], [[13.4, 16.6, 6, 9.2], MOB]],
    parcs: [{ u: 6.4, w0: -11.4, n: 5, pris: [0, 3] }],
    gens: [{ pts: [[2.4, 3], [12.2, 3]] }, { pts: [[12, 10.6], [19, 10.6]] }, { pts: [[10.4, -8]], pose: "telephone", vers: 180 }],
  },
  port: {
    P: 35, w0: -20, w1: 20, acces: 13.6, entree: -4,
    sols: [[[0, 35, -20, 20], "bitume"], [[10.6, 12.6, -20, -2], "dalle"]],
    boites: [[[12.6, 21, -18.5, -4], BAT], [[14, 20.2, 5, 10], "un conteneur"], [[25, 32.6, -17.6, -14.4], "un bateau"], [[25, 32.6, -9.6, -6.4], "un bateau"], [[25, 32.6, -1.6, 1.6], "un bateau"], [[23.5, 33.5, 11.4, 12.2], MOB], [[23.5, 33.5, 18, 18.8], MOB]],
    parcs: [{ u: 7.6, w0: -19.4, n: 8, pris: [0, 3, 4], modeles: { 4: "fourgon" } }],
    gens: [{ pts: [[11.6, -18], [11.6, -4]] }, { pts: [[23, -17], [23, 7]] }, { pts: [[28, -4.6]], pose: "discute", vers: 90 }, { pts: [[28, -3.7]], pose: "discute", vers: -90 }, { pts: [[11.6, 2.4]], pose: "telephone", vers: 180 }],
  },
  ecole: {
    P: 32, w0: -18, w1: 18, acces: 13.4, entree: -4,
    sols: [[[0, 10, -18, 18], "bitume"], [[10, 22, -18, 18], "cour"]],
    boites: [[[22, 31, -17, 13], BAT], [[10.4, 10.7, -18, -6], CLOTURE], [[10.4, 10.7, -2.4, 18], CLOTURE], [[15, 19.4, 8.6, 11], MOB]],
    parcs: [{ u: 7.4, w0: -17.5, n: 9, pris: [1, 4, 7] }],
    gens: [{ pts: [[20.6, -10], [20.6, -2]] }, { pts: [[11.6, -3.4]], pose: "discute", vers: 90 }, { pts: [[11.6, -2.5]], pose: "discute", vers: -90 }, { pts: [[12.4, -5.2], [20, -5.2]], enfant: true }, { pts: [[13, -14], [18, -8]], enfant: true }, { pts: [[14, 2], [20, 5]], enfant: true }, { pts: [[13.4, 13], [20, 15]], enfant: true }, { pts: [[13, -8.6]], pose: "discute", vers: 90, enfant: true }, { pts: [[13, -7.8]], pose: "discute", vers: -90, enfant: true }, { pts: [[12.2, 3], [12.2, 12]], enfant: true }, { pts: [[19, -15], [14.5, -16.4]], enfant: true }],
  },
  cinema: {
    P: 27.4, w0: -16, w1: 16, acces: 12, entree: -3,
    sols: [[[0, 11, -16, 16], "bitume"], [[11, 15.4, -16, 9], "paves"]],
    boites: [[[15.4, 27, -15, 8.6], BAT]],
    parcs: [{ u: 7.4, w0: -15.4, n: 8, pris: [0, 1, 4, 6] }],
    gens: [{ pts: [[12.6, -14], [12.6, 7]] }, { pts: [[2.5, 6.2], [14.4, 6.2]] }, { pts: [[14.6, -5]], pose: "discute", vers: 90 }, { pts: [[14.6, -4.1]], pose: "discute", vers: -90 }, { pts: [[14.8, 2]], pose: "telephone", vers: 180 }],
  },
  stade: {
    // Parking, tribune dos à la route, puis le petit circuit de karting qu'elle regarde (`KARTING`), fermé par des boudins
    P: 45, w0: -21, w1: 21, acces: 15.6, entree: -4,
    sols: [[[0, 11.4, -21, 21], "bitume"], [[11.4, 22.2, -21, 21], "dalle"], [[22.2, 45, -21, 21], "herbe"]],
    boites: [[[13, 20.6, -17, 9], "la tribune"], [[13.4, 15.8, 14.4, 17.8], BAT], ...KARTING.enceinte.map((r) => [r, "la barrière du karting"] as const)],
    parcs: [{ u: 3.7, w0: -20, n: 13, pris: [0, 2, 3, 6, 8, 9, 11] }],
    gens: [{ pts: [[12.1, -19], [12.1, 11]] }, { pts: [[12, 11.6], [21.5, 11.6]] }, { pts: [[8.6, -16], [8.6, 9]] }, { pts: [[12.6, 13.2]], pose: "telephone", vers: 0 }, { pts: [[21.4, -5]], pose: "discute", vers: 90 }, { pts: [[21.4, -4.1]], pose: "discute", vers: -90 }],
  },
  mairie: {
    P: 26, w0: -15, w1: 15, acces: 11, entree: -3,
    sols: [[[0, 14, -15, 7.6], "paves"], [[0, 14, 7.6, 15], "bitume"]],
    boites: [[[14, 25, -13, 7], BAT], [[4.6, 9, -12, -7.4], MOB], [[4.6, 9, 1.4, 6], MOB]],
    parcs: [], autos: [[11.6, 11.2, 90, "auto"], [5, 14, 180, "auto"]],
    gens: [{ pts: [[1, -3], [11.6, -3]] }, { pts: [[11, -12], [11, 5]] }, { pts: [[6, -5]], pose: "discute", vers: 90 }, { pts: [[6, -4.1]], pose: "discute", vers: -90 }],
  },
  quartier: {
    P: 32, w0: -19, w1: 19, acces: 0, entree: 0,
    sols: [[[0, 24, -2.8, 2.8], "bitume"], [[17, 26, -6.4, 6.4], "bitume"], [[12.6, 15.8, -14, -2.8], "gravier"], [[12.6, 15.8, 2.8, 14], "gravier"]],
    boites: [[[4, 12, -16, -7], BAT], [[4, 12, 7, 16], BAT], [[21.6, 30.4, -18, -9], BAT], [[21.6, 30.4, 9, 18], BAT]],
    parcs: [], autos: [[14.2, -8.6, 90, "auto"], [14.2, 9.6, -90, "auto"], [24.2, 0, 90, "auto"]],
    gens: [{ pts: [[2, 3.8], [15, 3.8]] }, { pts: [[19, -4.6], [19, 4.6]], enfant: true }, { pts: [[11, -5]], pose: "discute", vers: 90 }, { pts: [[11, -4.1]], pose: "discute", vers: -90 }],
  },
  bureaux: {
    P: 31, w0: -16, w1: 16, acces: 12, entree: -4,
    sols: [[[0, 11, -16, 16], "bitume"], [[11, 17, -16, 9], "dalle"]],
    boites: [[[17, 30, -13, 5], BAT], [[12.4, 15.6, -14.6, -10.8], MOB]],
    parcs: [{ u: 7.4, w0: -15.4, n: 9, pris: [0, 2, 3, 6] }],
    gens: [{ pts: [[12, -8], [12, 7]] }, { pts: [[2.4, 8], [15.4, 8], [15.4, -3]] }, { pts: [[15.6, -7]], pose: "telephone", vers: 180 }, { pts: [[14, 2]], pose: "discute", vers: 90 }, { pts: [[14, 2.9]], pose: "discute", vers: -90 }],
  },
};

/** Plage sauvage, sur la même emprise : un parking de terre, une table et un sentier dans les herbes. */
const PLAGE_SAUVAGE: Plan = {
  P: 34, w0: -20, w1: 20, acces: 13.4, entree: -3,
  sols: [[[0, 10.4, -11, 20], "gravier"], [[10.4, 34, -20, 20], "sable"]],
  boites: [[[12.6, 14.6, 7, 9], MOB]],
  parcs: [{ u: 7.4, w0: -9, n: 7, pris: [1, 4] }],
  gens: [{ pts: [[11, -3.1], [31, -3.1]], ete: true }, { pts: [[17, 12]], pose: "telephone", vers: 0, ete: true }, { pts: [[11.6, -6], [16, -14]], ete: true }],
};
/** Plan d'un lieu de taxi ou d'un relais colis. */
const planDe = ({ genre: g, sauvage }: Pick<LieuFond, "genre" | "sauvage">): Plan | null => (sauvage ? PLAGE_SAUVAGE : estGenreRelais(g) ? PLANS_RELAIS[g] : PLANS[g] ?? null);

/** Façade voisine habillée aux couleurs du lieu, quand un rang d'immeubles ne laisse aucun terrain derrière l'arrêt. */
export interface Facade { x: number; z0: number; z1: number; h: number }
export interface Fond {
  l: LieuFond; plan: Plan | null;
  /** Origine du plan dans le repère du lieu, sens de `w`, axe et largeur de la voie d'accès (0 : terrain rejoint à pied seulement), bord de la chaussée. */
  x0: number; z0: number; m: 1 | -1; zA: number; large: number; xRoute: number;
  /** Passage à pied entre deux maisons, jusqu'au terrain. */
  passage: { z: number; large: number } | null;
  facade: Facade | null;
  /** Étals ou jardinières au pied de la façade (repère du lieu : x0, x1, z0, z1). */
  etals: Rect[];
  /** Rayon d'encombrement autour de (cx, cz). */
  cx: number; cz: number; r: number;
  /** Heures où l'on y croise du monde ; absent : toujours. */
  ouvert?: readonly [number, number];
}

export interface Repere { x: number; z: number; cap: number }
/** Repère du lieu → monde. */
export const mondeDe = (l: Repere, x: number, z: number) => { const s = Math.sin(l.cap), c = Math.cos(l.cap); return { x: l.x + c * x - s * z, z: l.z + s * x + c * z }; };
export const localDe = (l: Repere, x: number, z: number) => { const s = Math.sin(l.cap), c = Math.cos(l.cap), dx = x - l.x, dz = z - l.z; return { x: c * dx + s * dz, z: c * dz - s * dx }; };
export const pointFond = (f: Fond, u: number, w: number) => mondeDe(f.l, f.x0 + u, f.z0 + f.m * w);
/** Cap (rad) d'une direction du plan donnée en degrés. */
export const capFond = (f: Fond, deg: number) => { const a = (deg * Math.PI) / 180, s = Math.sin(f.l.cap), c = Math.cos(f.l.cap), x = Math.cos(a), z = f.m * Math.sin(a); return Math.atan2(c * x - s * z, -(s * x + c * z)); };

/** Tous les sols revêtus, dans le repère du lieu : ceux du plan, la voie d'accès et le passage. */
export function solsFond(f: Fond): { r: Rect; m: Matiere }[] {
  const out: { r: Rect; m: Matiere }[] = [];
  if (!f.plan) return out;
  if (f.large) out.push({ r: [f.xRoute, f.x0, f.zA - f.large / 2, f.zA + f.large / 2], m: f.plan.sols[0][1] === "gravier" ? "gravier" : "bitume" });
  if (f.passage) out.push({ r: [f.l.bord + EMPRISE_LIEU.profondeur, f.x0, f.passage.z - f.passage.large / 2, f.passage.z + f.passage.large / 2], m: "paves" });
  // Un chemin de planches s'arrête avant l'eau.
  const A = (f.l as LieuTaxi).anse, sec = A ? riveEau(A, f.z0) - f.x0 - 3.5 : Infinity;
  for (const [[u0, fin, w0, w1], m] of f.plan.sols) { const u1 = m === "bois" ? Math.min(fin, sec) : fin; out.push({ r: [f.x0 + u0, f.x0 + u1, f.z0 + Math.min(f.m * w0, f.m * w1), f.z0 + Math.max(f.m * w0, f.m * w1)], m }); }
  return out;
}

export interface AutoGaree extends VehiculeGare { u: number; w: number; deg: number }
/** Véhicules garés : ceux des rangées (certains en marche arrière) puis les autres. Deux voisins ne sont jamais le même modèle. */
export function autosFond(f: Fond): AutoGaree[] {
  if (!f.plan) return [];
  let n = Math.abs(Math.round(f.l.x * 3 + f.l.z * 7)) % 99991; const n0 = n % 997, out: AutoGaree[] = [];
  const garer = (u: number, w: number, deg: number, modele: ModeleGare) => { out.push({ u, w, deg, ...tirerVehicule(modele, f.l.genre, (n += 13), out.slice(-3).map((a) => a.fiche)) }); };
  for (const p of f.plan.parcs) for (const i of p.pris) garer(p.u, p.w0 + 2.5 * i + 1.25, (i * 7 + n0) % 3 ? 0 : 180, p.modeles?.[i] ?? "auto");
  for (const [u, w, deg, modele] of f.plan.autos ?? []) garer(u, w, deg, modele);
  return out;
}
/** Les mêmes, en repère du monde. */
export const placesFond = (f: Fond) => autosFond(f).map((a) => ({ ...a, ...pointFond(f, a.u, a.w), cap: capFond(f, a.deg) }));

/** Lieux dont le parking a des bornes : rapides au supermarché, lentes là où l'on reste un moment. */
const BORNES_LIEUX: Partial<Record<GenreLieu, readonly [Reseau, number]>> = { supermarche: ["commerce", 2], hotel: ["lente", 2], restaurant: ["lente", 2], cinema: ["commerce", 2], bureaux: ["lente", 2], hopital: ["lente", 2], port: ["lente", 2], stade: ["lente", 2], plage: ["lente", 2], refuge: ["lente", 1], phare: ["lente", 1] };
/** Bornes d'un parking où une voiture peut entrer, sur des places libres, voisines si possible. */
export function borneFond(f: Fond): Borne | null {
  const g = f.l.genre, R = estGenreRelais(g) || f.l.sauvage || !f.large || !f.plan ? undefined : BORNES_LIEUX[g]; if (!R || !f.plan) return null;
  let choix: { u: number; w: number; bout: 1 | -1 }[] = [];
  for (const p of f.plan.parcs) {
    const libre = (i: number) => { const w = p.w0 + 2.5 * i + 1.25; return i >= 0 && i < p.n && !p.pris.includes(i) && !f.plan!.boites.some(([[u0, u1, w0, w1]]) => u0 < p.u + 2.4 && u1 > p.u - 2.4 && w0 < w + 1.2 && w1 > w - 1.2); };
    const l = Array.from({ length: p.n }, (_, i) => i).filter(libre), paire = l.findIndex((i, k) => l[k + 1] === i + 1), pris = R[1] === 1 ? l.slice(0, 1) : paire >= 0 ? l.slice(paire, paire + 2) : l.slice(0, 1);
    // La borne est au bout de la place opposé à l'allée.
    if (pris.length > choix.length) choix = pris.map((i) => ({ u: p.u, w: p.w0 + 2.5 * i + 1.25, bout: p.u < 5 ? -1 : 1 }));
  }
  if (!choix.length) return null;
  const places = choix.map(({ u, w, bout }) => ({ ...pointFond(f, u, w), cap: capFond(f, bout > 0 ? 0 : 180) })), id = `bor-${f.l.id}`;
  return { id, nom: `${RESEAUX[R[0]].nom} ${f.l.nom}`, reseau: R[0], ...puissanceSite(R[0], id, { genre: g }), ...places[0], places, ecart: ecartDe(id) };
}

export function obstaclesFond(f: Fond): Obstacle[] {
  const out: Obstacle[] = [];
  const boite = (x: number, z: number, cap: number, dl: number, dL: number, nom: string) => { const p = mondeDe(f.l, x, z); out.push({ forme: "boite", x: p.x, z: p.z, cap, dl, dL, nom }); };
  for (const [[u0, u1, w0, w1], nom] of f.plan?.boites ?? []) boite(f.x0 + (u0 + u1) / 2, f.z0 + f.m * (w0 + w1) / 2, f.l.cap, (u1 - u0) / 2, (w1 - w0) / 2, nom);
  for (const a of autosFond(f)) boite(f.x0 + a.u, f.z0 + f.m * a.w, capFond(f, a.deg), a.l / 2, a.L / 2, a.L > 7 ? "un camion garé" : "une voiture garée");
  for (const [x0, x1, z0, z1] of f.etals) boite((x0 + x1) / 2, (z0 + z1) / 2, f.l.cap, (x1 - x0) / 2, (z1 - z0) / 2, "un étal");
  const bornes = borneFond(f); if (bornes) out.push(...obstaclesBorne(bornes));
  return out;
}

/** Complète un fond par son encombrement. */
function cadrer(f: Omit<Fond, "cx" | "cz" | "r">): Fond {
  const p = f.plan, c = p ? mondeDe(f.l, f.x0 + p.P / 2, f.z0 + f.m * (p.w0 + p.w1) / 2) : mondeDe(f.l, 6, 0);
  return { ...f, cx: c.x, cz: c.z, r: p ? Math.hypot(p.P, p.w1 - p.w0) / 2 : 14 };
}

/** Les relais colis suivent les lieux de taxi, leur rang décalé d'autant. */
const RANG_RELAIS = 1000;
/** Place d'un fond, rangée par outils/poserFonds.ts : rang et position du lieu (contrôle), plan (0 : façade seule, sinon rang du genre retenu), puis le résultat de `placer`. */
export type Pose = readonly [rang: number, x: number, z: number, plan: number, x0: number, z0: number, m: 1 | -1, zA: number, large: number, xRoute: number, passage: Fond["passage"], facade: Facade | null, etals: readonly Rect[]];
export const resumer = (fonds: readonly Fond[], d: DonneesMonde): Pose[] => fonds.map((f) => [estGenreRelais(f.l.genre) ? RANG_RELAIS + d.relais.findIndex((r) => r.id === f.l.id) : d.lieux.findIndex((q) => q === f.l), f.l.x, f.l.z, !f.plan ? 0 : estGenreRelais(f.l.genre) ? 1 + genresRelais(f.l.nom).indexOf(f.l.genre) : 1, f.x0, f.z0, f.m, f.zA, f.large, f.xRoute, f.passage, f.facade, f.etals]);
/** Fonds rangés d'avance pour cette île, ou null si elle n'en a pas ou si ses lieux ont bougé. */
function relire(d: DonneesMonde): Fond[] | null {
  const poses = FONDS_POSES[d.id], pret = MONDES_PRETS.find((m) => m.id === d.id);
  if (!poses || pret?.graine !== d.graine) return null;
  const out: Fond[] = [];
  for (const [rang, x, z, plan, x0, z0, m, zA, large, xRoute, passage, facade, etals] of poses) {
    const relais = d.relais[rang - RANG_RELAIS], l: LieuFond | undefined = relais ? lieuRelais(relais, genresRelais(relais.nom)[plan - 1]) : d.lieux[rang]; if (!l || Math.hypot(l.x - x, l.z - z) > 0.01) return null;
    out.push(cadrer({ l, plan: plan ? planDe(l) : null, x0, z0, m, zA, large, xRoute, passage, facade, etals: [...etals] }));
  }
  return out;
}

const PAS = 2;
/** Cherche où poser le fond d'un lieu : terrain libre le plus près de l'arrêt, sinon la façade voisine, sinon rien. */
function placer(l: LieuFond, d: DonneesMonde, carte: Carte, poses: readonly Fond[]): Fond | null {
  let route = d.routes[0], dist = Infinity;
  for (const r of d.routes) for (const p of r.points) { const e = Math.hypot(p.x - l.x, p.z - l.z); if (e < dist) { dist = e; route = r; } }
  const xRoute = -(dist - route.largeur / 2) + 0.05, LOIN = 85;
  const pres = <T extends { x: number; z: number }>(t: readonly T[], e = 0) => t.filter((q) => Math.hypot(q.x - l.x, q.z - l.z) < LOIN + e);
  const bats = pres(d.batiments, 30), D = carte.decor, ronds: { x: number; z: number; r: number }[] = [
    ...pres(d.arbres ?? []).map((q) => ({ x: q.x, z: q.z, r: 1.6 })), ...pres(d.stations, 30).map((q) => ({ x: q.x, z: q.z, r: 34 })), ...pres(d.garages, 30).map((q) => ({ x: q.x, z: q.z, r: 34 })),
    ...pres(d.relais).filter((q) => q.id !== l.id).map((q) => ({ x: q.x, z: q.z, r: 14 })), ...pres(d.lieux).filter((q) => q !== l).map((q) => ({ x: q.x, z: q.z, r: 16 })), ...pres(d.noeuds, 40).map((q) => ({ x: q.x, z: q.z, r: (q.rayon ?? 0) + 10 })),
    ...(D ? [...pres(D.lampadaires), ...pres(D.panneaux), ...pres(D.feux), ...pres(D.bornes), ...pres(D.piliers), ...pres(D.piles).map((q) => ({ ...q, r: 2 }))].map((q) => ({ x: q.x, z: q.z, r: (q as { r?: number }).r ?? 0.5 })) : []),
    ...(D?.rails ?? []).map((q) => ({ x: (q.x1 + q.x2) / 2, z: (q.z1 + q.z2) / 2, r: Math.hypot(q.x2 - q.x1, q.z2 - q.z1) / 2 + 0.4 })).filter((q) => Math.hypot(q.x - l.x, q.z - l.z) < LOIN),
  ];
  // État d'une maille du terrain, calculé au besoin : hauteur, ou NaN si elle est prise. La voie d'accès part du bord même de la route.
  const memo = new Map<number, number>();
  const etat = (xx: number, zz: number, acces: boolean): number => {
    const x = Math.round(xx * 4) / 4, z = Math.round(zz * 4) / 4;
    const cle = ((x + 256) * 32768 + (z + 512) * 4) * 2 + +acces, deja = memo.get(cle); if (deja !== undefined) return deja;
    const { x: X, z: Z } = mondeDe(l, x, z), marge = acces ? 0.4 : 1;
    const calculer = () => {
      if (carte.bordRoute!(X, Z, acces ? route.id : undefined) < (acces ? 4 : 1.4)) return NaN;
      if (ronds.some((q) => Math.hypot(q.x - X, q.z - Z) < q.r + marge)) return NaN;
      if (bats.some((b) => { const s = Math.sin(b.cap), c = Math.cos(b.cap), dx = X - b.x, dz = Z - b.z; return Math.abs(dx * c + dz * s) < b.largeur / 2 + marge && Math.abs(dx * s - dz * c) < b.profondeur / 2 + marge; })) return NaN;
      if (poses.some((f) => Math.hypot(f.cx - X, f.cz - Z) < f.r + 1)) return NaN;
      const h = carte.hauteurSol(X, Z, -1e9);
      if (h < 1.6 || Math.abs(carte.hauteurSol(X, Z) - h) > 0.5) return NaN; // eau, ou pont au-dessus
      return h;
    };
    const h = calculer(); memo.set(cle, h); return h;
  };
  const relais = estGenreRelais(l.genre), plan = planDe(l), pente = plan?.pente ?? 0.17;
  /** Rectangle entièrement libre et pas trop pentu. */
  const libre = (x0: number, x1: number, z0: number, z1: number, acces = false, creux = Infinity) => {
    const nx = Math.max(1, Math.ceil((x1 - x0) / PAS)), nz = Math.max(1, Math.ceil((z1 - z0) / PAS)); let bas = Infinity, haut = -Infinity, rang: number[] = [];
    for (let i = 0; i <= nx; i++) {
      const suite: number[] = [];
      for (let j = 0; j <= nz; j++) {
        const h = etat(x0 + ((x1 - x0) * i) / nx, z0 + ((z1 - z0) * j) / nz, acces); if (Number.isNaN(h)) return false;
        if ((i && Math.abs(h - rang[j]) > pente * PAS) || (j && Math.abs(h - suite[j - 1]) > pente * PAS)) return false;
        bas = Math.min(bas, h); haut = Math.max(haut, h); suite.push(h);
      }
      rang = suite;
    }
    return haut - bas <= creux;
  };
  const devant = l.bord + EMPRISE_LIEU.profondeur, ville = Boolean(route.trottoirD || route.trottoirG), large = ville ? 4.2 : relais && l.genre !== "comptoir" ? 6.4 : 5.6;
  const fini = cadrer;
  if (plan && carte.bordRoute) {
    // Trouée la plus large derrière l'arrêt : c'est par là qu'on verra le lieu
    const trouee = (x1: number) => { let mieux: { z: number; large: number } | null = null, deb = NaN; for (let z = -13; z <= 13.01; z += 0.5) { const ok = z < 13 && libre(devant + 0.2, x1, z, z + 0.5, true); if (ok && Number.isNaN(deb)) deb = z; if (!ok && !Number.isNaN(deb)) { const L = z - deb; if (!mieux || L > mieux.large) mieux = { z: (deb + z) / 2, large: L }; deb = NaN; } } return mieux; };
    const essais: { x0: number; z0: number; zA: number; m: 1 | -1; score: number; passage: Fond["passage"] }[] = [];
    for (let e = 0; e <= (ville ? 26 : 12); e += 2) {
      const x0 = devant + 1 + e, t = x0 > 12 ? trouee(x0) : null, passage = t && t.large >= 2.4 ? t : null, zp = passage?.z ?? 0;
      for (const m of [1, -1] as const) for (let a = (estGenreRelais(l.genre) ? DEMI_AIRE : DECOR_LIEU.element.z + GENRES[l.genre].dL + 0.6) + large / 2; a <= (ville ? 36 : 22); a += 0.5) for (const zA of [a, -a]) {
        const vue = Math.abs(zA + m * (plan.entree - plan.acces) - zp);
        essais.push({ x0, z0: zA - m * plan.acces, zA, m, passage, score: vue + e * 1.6 + (ville && !passage ? 12 : 0) });
      }
    }
    // Aucune trouée assez large pour une voiture : le terrain ne se rejoint qu'à pied
    for (const { x0, m, passage } of [...new Map(essais.filter((q) => q.passage).map((q) => [q.x0 * q.m, q])).values()]) for (let e = -14; e <= 14; e++) essais.push({ x0, z0: passage!.z - m * plan.entree + e, zA: NaN, m, passage, score: 200 + Math.abs(e) + x0 });
    essais.sort((a, b) => a.score - b.score);
    for (const { x0, z0, zA, m, passage } of essais) {
      const pied = Number.isNaN(zA), r = (w0: number, w1: number) => [z0 + Math.min(m * w0, m * w1), z0 + Math.max(m * w0, m * w1)] as const, [zb0, zb1] = r(plan.w0, plan.w1);
      if (!pied && !libre(xRoute + 0.4, x0, zA - large / 2, zA + large / 2, true)) continue;
      if (!libre(x0, x0 + plan.P, zb0, zb1)) continue;
      if (plan.boites.some(([[u0, u1, w0, w1], nom]) => { const [a, b] = r(w0, w1); return !libre(x0 + u0, x0 + u1, a, b, false, nom === CLOTURE ? 9 : nom === "le refuge" ? 3.2 : 2.1); })) continue;
      return fini({ l, plan, x0, z0, m, zA: pied ? 0 : zA, large: pied ? 0 : large, xRoute, passage: passage && { z: passage.z, large: Math.min(5, passage.large - 0.8) }, facade: null, etals: [] });
    }
  }
  if (relais) return null;
  // Rang continu : la façade qui fait face à l'arrêt
  let facade: Facade | null = null, pd = 9;
  for (const b of bats) {
    const a = localDe(l, b.x, b.z), biais = Math.abs(Math.sin(b.cap - l.cap)), droit = biais < 0.05, travers = biais > 0.9987; if (!droit && !travers) continue;
    const dx = (droit ? b.largeur : b.profondeur) / 2, dz = (droit ? b.profondeur : b.largeur) / 2, e = Math.max(0, Math.abs(a.z) - dz), x = a.x - dx;
    if (x > devant - 0.3 && x < 8 && e < 6 && e + (x - devant) + Math.abs(a.z) * 0.05 < pd) { pd = e + (x - devant) + Math.abs(a.z) * 0.05; facade = { x, z0: a.z - dz, z1: a.z + dz, h: b.hauteur }; }
  }
  if (!facade) return null;
  const etals: Rect[] = [];
  if (l.genre === "marche") for (const c of [-1, 1]) for (let k = 0; k < 3; k++) {
    const z = c * (7.6 + k * 4), r: Rect = [facade.x - 1.5, facade.x - 0.25, z - 1.5, z + 1.5];
    if (r[2] > facade.z0 && r[3] < facade.z1 && !ronds.some((q) => { const p = localDe(l, q.x, q.z); return p.x > r[0] - 0.6 && p.x < r[1] && p.z > r[2] - 0.6 && p.z < r[3] + 0.6; })) etals.push(r);
  }
  return fini({ l, plan: null, x0: facade.x, z0: 0, m: 1, zA: 0, large: 0, xRoute, passage: null, facade, etals });
}

/** Maille de 10 m du terrain affiché (`creerChunk`, renduMonde.ts) : hauteur de la facette en (x, z). */
export function facettes(carte: Carte) {
  const noeuds = new Map<number, number>(), h = (i: number, j: number) => { const k = (i + 4096) * 8192 + j + 4096; let y = noeuds.get(k); if (y === undefined) noeuds.set(k, (y = (carte.hauteurTerrainRendu ?? carte.hauteurSol)(i * 10, j * 10))); return y; };
  return (x: number, z: number) => {
    if (carte.surPlateauVille?.(x, z)) return carte.hauteurSol(x, z); // la dalle ou sa pelouse cache le terrain
    const i = Math.floor(x / 10), j = Math.floor(z / 10), u = x / 10 - i, w = z / 10 - j;
    if (u + w < 1) { const a = h(i, j); return a + u * (h(i + 1, j) - a) + w * (h(i, j + 1) - a); }
    const c = h(i + 1, j + 1); return c - (1 - u) * (c - h(i, j + 1)) - (1 - w) * (c - h(i + 1, j));
  };
}

const FONDS = new WeakMap<Carte, readonly Fond[]>();
export const fondsDe = (c: Carte): readonly Fond[] => FONDS.get(c) ?? [];
export const retenirFonds = (c: Carte, fonds: readonly Fond[]) => { FONDS.set(c, fonds); };
const ADHERENCE: Record<Matiere, readonly [number, number, number]> = { bitume: [1, 0.65, 0.015], dalle: [0.88, 0.6, 0.02], paves: [0.88, 0.58, 0.022], cour: [0.95, 0.62, 0.016], gravier: [0.68, 0.5, 0.04], bois: [0.8, 0.45, 0.025], sable: [0.46, 0.42, 0.17], herbe: [0.52, 0.35, 0.125] };
const EPAISSEUR = 0.05;

/** Cherche la place de chaque fond : une à trois secondes, d'où les places rangées d'avance pour les îles fournies. */
export function chercherFonds(carte: Carte, donnees: DonneesMonde): Fond[] {
  const fonds: Fond[] = [];
  for (const l of donnees.lieux) { const f = placer(l, donnees, carte, fonds); if (f) fonds.push(f); }
  for (const r of donnees.relais) for (const g of genresRelais(r.nom)) { const f = placer(lieuRelais(r, g), donnees, carte, fonds); if (f) { fonds.push(f); break; } }
  return fonds;
}

/** Même carte, avec le fond des lieux : sols revêtus, obstacles, et aucun arbre semé au milieu. Les routes ne changent pas. */
export function avecFonds(carte: Carte, donnees: DonneesMonde, pluie: () => boolean = () => false): Carte {
  if (donnees.reel || !carte.lieux.length) return carte;
  const fonds = relire(donnees) ?? chercherFonds(carte, donnees);
  return habiller(carte, fonds, fonds, pluie);
}

/** Carte habillée des terrains `fonds` : sols, obstacles, arbres écartés. `lieux` : ceux que `fondsDe` rendra (décor et passants des arrêts). */
export function habiller(carte: Carte, fonds: readonly Fond[], lieux: readonly Fond[], pluie: () => boolean): Carte {
  const facette = facettes(carte), infos = fonds.map((f) => ({ f, sols: solsFond(f), obs: obstaclesFond(f).map((o) => ({ o, ...centreObstacle(o) })), R: Math.max(f.r, Math.hypot(f.cx - f.l.x, f.cz - f.l.z) + 40) }));
  // Repérage rapide : la plupart des appels sont loin de tout lieu
  const grille = new Map<string, typeof infos>(), cle = (x: number, z: number) => `${Math.floor(x / 128)},${Math.floor(z / 128)}`;
  for (const i of infos) for (let a = Math.floor((i.f.cx - i.R) / 128); a <= Math.floor((i.f.cx + i.R) / 128); a++) for (let b = Math.floor((i.f.cz - i.R) / 128); b <= Math.floor((i.f.cz + i.R) / 128); b++) { const k = `${a},${b}`; (grille.get(k) ?? grille.set(k, []).get(k)!).push(i); }
  const solEn = (x: number, z: number): { m: Matiere; d: number } | null => {
    let mat: Matiere | null = null, fond = 0;
    for (const { f, sols } of grille.get(cle(x, z)) ?? []) { const p = localDe(f.l, x, z); for (const { r, m } of sols) { const d = Math.min(p.x - r[0], r[1] - p.x, p.z - r[2], r[3] - p.z); if (d >= 0) { mat = m; fond = Math.max(d, fond); } } }
    return mat && { m: mat, d: fond };
  };
  /** Dessus du revêtement ; il s'efface sur son pourtour et au ras de la chaussée. */
  const dessus = (x: number, z: number, h: number, d: number) => { const k = Math.min(1, d / 0.4, Math.max(0, carte.bordRoute!(x, z)) / 0.8); return h + (Math.max(h, facette(x, z)) - h + EPAISSEUR) * k; };
  const interdit = (x: number, z: number) => (grille.get(cle(x, z)) ?? []).some(({ f, sols }) => { const p = localDe(f.l, x, z); return (f.plan && p.x > f.x0 - 3 && p.x < f.x0 + f.plan.P + 3 && Math.abs(p.z - f.z0 - f.m * (f.plan.w0 + f.plan.w1) / 2) < (f.plan.w1 - f.plan.w0) / 2 + 3) || sols.some(({ r }) => p.x > r[0] - 2.5 && p.x < r[1] + 2.5 && p.z > r[2] - 2.5 && p.z < r[3] + 2.5); });
  carte.pelouseVille?.().retirer(interdit);
  const out: Omit<Carte, "bornes"> & { bornes?: readonly Borne[] } = {
    ...carte,
    hauteurSol: (x, z, y) => { const h = carte.hauteurSol(x, z, y), s = solEn(x, z); return s ? dessus(x, z, h, s.d) : h; },
    lireSol: (x, z, y) => {
      const sol = carte.lireSol(x, z, y), s = solEn(x, z); if (!s || carte.bordRoute!(x, z) < 0) return sol;
      const h = carte.hauteurSol(x, z, y), [sec, humide, roulement] = ADHERENCE[s.m]; return { ...sol, gravier: s.m === "gravier", hauteur: dessus(x, z, h, s.d) + (s.m === "herbe" || s.m === "sable" ? sol.hauteur - h : 0), ...(s.m === "herbe" || s.m === "sable" ? { eau: false, ...tenue(s.m, pluie()) } : { mu: pluie() ? humide : sec, roulement, eau: pluie() && roulement < 0.03 }) };
    },
    autour: (x, z) => {
      const l = carte.autour(x, z), ici = grille.get(cle(x, z)); if (!ici) return l;
      const r = l.filter((o) => o.forme !== undefined || (o.nom !== "un arbre" && o.nom !== "un rocher") || !interdit(o.x, o.z));
      for (const { obs } of ici) for (const q of obs) if (Math.hypot(q.x - x, q.z - z) < q.demi + 6) r.push(q.o);
      return r;
    },
    plante: carte.plante && ((ix, iz) => { const p = carte.plante!(ix, iz); return p && interdit(p.x, p.z) ? null : p; }),
  };
  const bornes = fonds.flatMap((f) => borneFond(f) ?? []); if (bornes.length) out.bornes = [...(carte.bornes ?? []), ...bornes];
  FONDS.set(out, lieux);
  return out;
}

const MILIEUX: Partial<Record<GenreLieu, Milieu>> = { plage: "plage", stade: "sport" };
/** Promeneurs du plan : au bord d'une lagune, personne en habits dans l'eau. */
const horsEau = (f: Fond, gens: readonly Passant[]): readonly Passant[] => { const A = (f.l as LieuTaxi).anse; return A ? gens.map((p) => ({ ...p, pts: p.pts.map(([u, w]) => [Math.min(u, riveEau(A, f.z0 + f.m * w) - f.x0 - 1.3), w] as const) })) : gens; };
/** Installés au plus sur une plage, tous coins confondus : ceux près du joueur d'abord. */
const INSTALLES = 26;
/** Ceux de la plage, jusqu'à l'eau : en promenade au bord, les pieds dans l'eau, et installés sur le sable, chaque coin ensemble. */
function baigneurs(f: Fond): Passant[] {
  const A = (f.l as LieuTaxi).anse; if (!A) return []; const W = (w: number) => (w - f.z0) * f.m, bord = (w: number, du: number) => [riveEau(A, w) - f.x0 + du, W(w)] as const, long = (du: number, w0: number, w1: number) => [0, 1, 2, 3, 4].map((i) => bord(w0 + ((w1 - w0) * i) / 4, du));
  const passage: Passant[] = [{ pts: long(-2.4, -34, 30), baignade: true }, { pts: long(-3.5, 26, -28), ete: true }, { pts: long(-3, -14, 32), ete: true }, { pts: [bord(-14, -3)], enfant: true, ete: true, tient: true }, { pts: [bord(-9, 5.5)], pose: "discute", vers: 90 * f.m, baignade: true }, { pts: [bord(-8, 5.5)], pose: "discute", vers: -90 * f.m, baignade: true }];
  const coins = [...coinsDePlage(f.l as LieuTaxi, f.x0 + 34, f.z0).map((c) => c.qui.map((q) => ({ u: c.u - f.x0 + q.du, w: W(c.w + q.dw), vers: (q.vers ?? 0) * f.m, q }))), ...(f.l.sauvage ? [] : toilesDe(A, f.x0, f.z0, f.m).map((t) => t.qui.map((q) => ({ u: t.u + q.du, w: t.w + q.dw, vers: 0, q }))))];
  return [...(f.l.sauvage ? passage.slice(1, 2) : passage), ...coins.flatMap((c, coin) => c.map(({ u, w, vers, q }): Passant => ({ pts: [[u, w]], pose: q.pose, vers, enfant: q.enfant, baignade: true, coin })))];
}
/** Passants des lieux : quelques allers et retours lents et des poses, seulement près du joueur. Ils s'écartent des véhicules. */
export class Flaneurs {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly gens: Pieton[] = [];
  private suivi: { f: Fond; p: Passant; g: Pieton; k: number; dx: number; dz: number; pose?: boolean }[] = []; private coins: { l: Flaneurs["suivi"]; x: number; z: number; d: number }[] = []; private tri = 0; private h: () => number = Math.random;
  private fonds: readonly Fond[]; private carte: Carte; private ici: Fond | null = null; private obs: Obstacle[] = [];
  constructor(carte: Carte, fonds: readonly Fond[] = [...fondsDe(carte), ...accueils(carte)]) { this.carte = carte; this.fonds = fonds; }

  /** Milieu commun à ceux du lieu (gens des fermes) ; sinon d'après le lieu et l'altitude. */
  milieu: Milieu | null = null;
  /** Heure du jeu : pas d'enfant dehors la nuit, récréations et sorties à l'école. */
  heure = 12;

  pas(dt: number, x: number, z: number, part: number, menaces: readonly Menace[]) {
    let f: Fond | null = null, d = 105;
    for (const q of this.fonds) { const e = Math.hypot(q.cx - x, q.cz - z) - q.r; if (e < (q === this.ici ? 125 : d)) { d = Math.min(d, e); f = q; } }
    const avant = this.ici; if (f !== this.ici) { this.ici = f; this.peupler(f); }
    const libres = this.suivi.filter((s) => s.p.coin === undefined), petits = libres.filter((s) => s.p.enfant).length, ferme = f?.ouvert && (this.heure < f.ouvert[0] || this.heure > f.ouvert[1]), monde = f && !f.ouvert && f.plan && !this.milieu ? moment(f.l.genre, this.heure, f.l.id).monde * part : part, n = ferme ? 0 : Math.round((libres.length - petits) * monde + (monde > 0.02 ? 0.4 : 0)), m = Math.ceil(petits * monde * enfantsDehors(this.heure, f?.l.genre === "ecole")); let i = 0, k = 0;
    // Personne n'apparaît ni ne disparaît sous les yeux du joueur.
    libres.forEach((s) => { const la = s.p.enfant ? k++ < m : i++ < n; if (la !== s.g.actif && (f !== avant || Math.hypot(s.g.x - x, s.g.z - z) > 60)) s.g.actif = la; if (s.g.avec && !s.g.avec.actif) s.g.actif = false; });
    if (this.coins.length && ((this.tri -= dt) <= 0 || f !== avant)) { this.tri = 1; this.installer(x, z, f !== avant, Math.min(INSTALLES, this.suivi.length - libres.length) * monde, enfantsDehors(this.heure) > 0); }
    for (const s of this.suivi) if (s.g.actif) this.avancer(s, dt, menaces);
  }
  /** Coins occupés : les plus proches du joueur d'abord, chacun avec tous ses gens. Là aussi, rien ne change à moins de 60 m. */
  private installer(x: number, z: number, arrivee: boolean, places: number, enfants: boolean) {
    for (const c of this.coins) c.d = Math.hypot(c.x - x, c.z - z); this.coins.sort((a, b) => a.d - b.d); let n = 0;
    for (const c of this.coins) { const la = n + c.l.length / 2 <= places; if (arrivee || c.d > 60) for (const s of c.l) s.g.actif = la && (enfants || !s.p.enfant); if (c.l[0].g.actif) n += c.l.length; }
  }
  private peupler(f: Fond | null) {
    this.suivi = []; this.coins = []; this.gens.length = 0; if (!f) return;
    let h = 11 + Math.abs(Math.round(f.l.x * 31 + f.l.z * 17)) % 99991; const hasard = () => (h = (h * 16807 + 11) % 2147483647) / 2147483647;
    this.obs = obstaclesFond(f);
    const liste: readonly Passant[] = f.plan ? [...horsEau(f, f.plan.gens), ...baigneurs(f)] : f.etals.map(([x0, , z0, z1], i) => ({ pts: [[x0 - 0.6 - f.x0, (z0 + z1) / 2 + (i % 2 ? 0.5 : -0.5)] as const], pose: i % 2 ? "discute" as const : "telephone" as const, vers: i % 2 ? 90 : 0 }));
    for (const p of liste) {
      const haut = milieuDe(this.carte.lireBiome?.(f.cx, f.cz), hasard), milieu = this.milieu ?? (p.travail ? "travail" : p.ete ? "plage" : haut === "froid" ? haut : MILIEUX[f.l.genre as GenreLieu] ?? haut);
      const tenue = tirerTenue(hasard, { milieu, age: p.enfant ? "enfant" : undefined, baignade: p.baignade });
      const [u, w] = p.pts[0], a = pointFond(f, u, w), g = { actif: true, t: 0, s: hasard() * 20, lat: 0, voie: 0, sens: (p.vers ?? 0) > 0 ? 1 : -1, allure: (0.75 + hasard() * 0.35) * rythme(tenue.age), vit: 0, x: a.x, y: 0, z: a.z, cap: capFond(f, p.vers ?? 0), phase: hasard() * 6.28, pose: p.pose ?? "marche", fuite: 0, tenue, k: 0, droit: 1, ...humeur(hasard) } as Pieton;
      if (p.baignade) { const b = pointFond(f, u + 1.6, w); g.pente = Math.atan((this.carte.hauteurSol(a.x, a.z) - this.carte.hauteurSol(b.x, b.z)) / 1.6); }
      const s = { f, p, g, k: 1, ...this.ecarter(f, p, 1) };
      // Déjà en chemin quand on arrive
      if (p.pts.length > 1) { const b = pointFond(f, ...p.pts[1]), q = hasard(); g.x += (b.x - g.x) * q; g.z += (b.z - g.z) * q; }
      if (p.tient) { const a = this.gens[this.gens.length - 1]; g.avec = a; g.x = a.x + Math.cos(a.cap) * 0.5; g.z = a.z + Math.sin(a.cap) * 0.5; g.allure = a.allure *= 0.85; }
      if (p.coin !== undefined) { const c = this.coins.at(-1); if (c?.l[0].p.coin === p.coin) c.l.push(s); else this.coins.push({ l: [s], x: g.x, z: g.z, d: 0 }); }
      this.suivi.push(s); this.gens.push(g);
    }
  }
  /** Jamais deux fois exactement le même trajet : l'étape visée se décale un peu, si la place est libre. */
  private ecarter(f: Fond, p: Passant, k: number) {
    const n = p.pts.length, q = pointFond(f, ...p.pts[n > 1 ? (k < n ? k : 2 * n - 2 - k) : 0]), dx = (this.h() - 0.5) * 0.7, dz = (this.h() - 0.5) * 0.7;
    return n < 2 || this.obs.some((o) => o.forme === "boite" && dansBoite(o, q.x + dx, q.z + dz, 0.4)) ? { dx: 0, dz: 0 } : { dx, dz };
  }
  /** Un enfant reste dans la cour s'il y en a une, sinon hors des voies et des parkings. */
  private permis(f: Fond, x: number, z: number) {
    const q = localDe(f.l, x, z), u = q.x - f.x0, w = (q.z - f.z0) * f.m, dans = ([a, b, c, d]: Rect, m: number) => u > a + m && u < b - m && w > c + m && w < d - m, sols = f.plan?.sols ?? [], cour = sols.filter(([, m]) => m === "cour");
    return cour.length ? cour.some(([r]) => dans(r, 0.3)) : !sols.some(([r, m]) => m === "bitume" && dans(r, 0)) && (this.carte.bordRoute?.(x, z) ?? 9) > 0.6;
  }
  /** Vrai si le point tombe dans une boîte d'obstacle (avec marge). */
  private dansObstacle(x: number, z: number, marge = 0) {
    return this.obs.some((o) => o.forme === "boite" && dansBoite(o, x, z, marge));
  }
  /** Vrai si la ligne droite d'esquive coupe une boîte ou sort de la zone permise d'un enfant. */
  private trajetBloque(f: Fond, enfant: boolean, x0: number, z0: number, x1: number, z1: number) {
    const rester = enfant && this.permis(f, x0, z0), n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.35));
    for (let i = 1; i <= n; i++) {
      const k = i / n, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k;
      if (this.dansObstacle(x, z, i === n ? 0.25 : 0.1) || ((i === n ? enfant : rester) && !this.permis(f, x, z))) return true;
    }
    return false;
  }
  private avancer(s: Flaneurs["suivi"][number], dt: number, menaces: readonly Menace[]) {
    const { g, p, f } = s, marche = p.pts.length > 1; let vx = 0, vz = 0, urgent = false;
    // Installé, et aucun véhicule ne vient : il ne fait que regarder autour de lui.
    if (p.coin !== undefined && s.pose && !menaces.some((m) => { const r = 3 + 2 * (m.dL + m.dl) + 2.7 * Math.hypot(m.vx, m.vz), ex = g.x - m.x, ez = g.z - m.z; return ex * ex + ez * ez < r * r; })) { flaner(g, dt, this.h, false); return; }
    if (flaner(g, dt, this.h, marche) && this.h() < 0.16) { s.k = (2 * p.pts.length - 2 - s.k + 1) % (2 * p.pts.length - 2); Object.assign(s, this.ecarter(f, p, s.k)); }
    const n = p.pts.length, cible = pointFond(f, ...p.pts[n > 1 ? (s.k < n ? s.k : 2 * n - 2 - s.k) : 0]), dx = cible.x + s.dx - g.x, dz = cible.z + s.dz - g.z, d = Math.hypot(dx, dz);
    const coin = marche && s.k % (n - 1) !== 0; // un coin se coupe un peu, un bout de trajet s'atteint
    if (d > (coin ? 0.45 : 0.15)) { const v = Math.min(g.allure * g.elan * g.droit, d / Math.max(dt, 1e-3)); vx = (dx / d) * v; vz = (dz / d) * v; }
    else if (n > 1) { if (!coin && g.pause <= 0) { arreter(g, 1.5 + this.h() * 6, this.h() < 0.3 ? "telephone" : "aucun"); g.elan = 0; } s.k = (s.k + 1) % (2 * n - 2); Object.assign(s, this.ecarter(f, p, s.k)); }
    // Main dans la main : l'enfant reste à hauteur de l'adulte, du même côté.
    const a = g.avec; g.main = 0; if (a) { const c = Math.cos(a.cap), q = Math.sin(a.cap), ex = a.x + c * 0.5 - g.x, ez = a.z + q * 0.5 - g.z, e = Math.hypot(ex, ez), v = Math.min(1, 1.9 / Math.max(0.01, 2.2 * e)); vx = (a.va ?? 0) + ex * 2.2 * v; vz = (a.vb ?? 0) + ez * 2.2 * v; if (e < 0.3) { g.main = -1; a.main = 1; } }
    for (const m of menaces) {
      const ex = g.x - m.x, ez = g.z - m.z; if (ex * ex + ez * ez > (p.enfant ? 8100 : 1600)) continue;
      // Couloir balayé par le véhicule : on en sort par le côté le plus proche qui ne soit pas un mur
      const v = Math.hypot(m.vx, m.vz), roule = v > 1, ax = roule ? m.vx / v : Math.sin(m.cap), az = roule ? m.vz / v : -Math.cos(m.cap), lo = ex * ax + ez * az, tr = ez * ax - ex * az, biais = Math.abs(ax * Math.cos(m.cap) + az * Math.sin(m.cap)), droit = Math.sqrt(Math.max(0, 1 - biais * biais));
      const marge = m.dl * droit + m.dL * biais + (p.enfant ? 0.85 : 0.7), long = m.dL * droit + m.dl * biais;
      if (lo < -long - 0.5 || lo > long + 0.8 + v * (p.enfant ? 2.7 : 1.8)) continue;
      // Un enfant à l'abri au bord du couloir n'y remet pas les pieds avant que le véhicule soit passé.
      if (p.enfant && roule && Math.abs(tr) > marge - 0.2 && Math.abs(tr) < marge + 0.8) { const va = (vz * ax - vx * az) * Math.sign(tr); if (va < 0) { vx += az * Math.sign(tr) * va; vz -= ax * Math.sign(tr) * va; } if (Math.abs(tr) < marge) urgent = true; if (Math.abs(tr) > m.dl * droit + m.dL * biais + 0.5) continue; }
      // Véhicule arrêté : on le longe sans se rapprocher (voir `pietons.ts`).
      if (!roule && Math.abs(tr) > marge && Math.abs(tr) < marge + 0.25) { const c = Math.sign(tr), va = (vz * ax - vx * az) * c; if (va < 0) { const k = va * (1 - (Math.abs(tr) - marge) / 0.25); vx += az * c * k; vz -= ax * c * k; } }
      if (Math.abs(tr) > marge) continue;
      // Au pire, coincé dans un angle : une marge plus courte, ou de biais, plutôt que rester sur place.
      const cotes = tr >= 0 ? [1, -1] : [-1, 1], essais = p.enfant ? [[1.05, 0], [1.05, -2.5], [1.05, 2.5], [0.8, 0], [0.8, -2.5], [0.8, 2.5], [0.8, 5]] : [[1.05, 0]];
      let trouve = false;
      issue: for (const [part, avance] of essais) for (const c of cotes) {
        const e = c * marge * part - tr, px = g.x - az * e + ax * avance, pz = g.z + ax * e + az * avance;
        if (this.trajetBloque(f, Boolean(p.enfant), g.x, g.z, px, pz)) continue;
        // Trop tard pour passer devant : mieux vaut ne plus bouger, si l'on n'est pas sur sa trajectoire.
        if (p.enfant && c * tr < 0 && Math.abs(tr) > marge - 0.55 && Math.abs(e) / 7 > (lo - long) / Math.max(v, 1)) continue;
        const l = Math.hypot(e, avance), v2 = Math.min(7, Math.max(1.4, l / (roule ? Math.max(0.08, (lo - long) / v - 0.25) : 0.6))); if (l > 1e-3) { vx = ((-az * e + ax * avance) / l) * v2; vz = ((ax * e + az * avance) / l) * v2; } urgent = roule; trouve = true; break issue;
      }
      if (p.enfant && !trouve) { vx = 0; vz = 0; }
      break;
    }
    [vx, vz] = lisserPas(g, vx, vz, dt, urgent);
    // Empêche tout pas (glissade au bord du couloir ou retour vers l'étape) d'entrer dans une boîte ou de quitter la cour.
    const nx = g.x + vx * dt, nz = g.z + vz * dt, mPas = this.dansObstacle(g.x, g.z, 0.1) ? 0 : 0.1;
    if (this.dansObstacle(nx, nz, mPas) || (p.enfant && this.permis(f, g.x, g.z) && !this.permis(f, nx, nz))) { vx = 0; vz = 0; g.va = g.vb = 0; }
    g.x += vx * dt; g.z += vz * dt; g.y = this.carte.hauteurSol(g.x, g.z);
    const v = Math.hypot(vx, vz); g.vit += (v - g.vit) * Math.min(1, dt * 8); g.phase = (g.phase + (g.vit * dt * 6.283) / ((0.9 + 0.35 * g.vit) * foulee(g.tenue))) % 6.2832;
    g.pose = v > 0.3 ? "marche" : p.pose ?? "marche";
    // Même fondu que sur les trottoirs : lent, on regarde vers l'étape ; lancé, là où l'on va.
    const q = Math.max(0, Math.min(1, (v - 0.3) / 0.5)), w = (0.5 * (1 - q)) / Math.max(d, 0.01), allant = Math.atan2(vx * q + dx * w, -(vz * q + dz * w));
    s.pose = p.pose !== undefined && !marche && v < 0.01 && d < 0.15 && Math.abs(Math.sin(g.cap - capFond(f, p.vers ?? 0))) < 0.02;
    const vise = a && !urgent ? a.cap : p.pose && !marche ? (v > 0.4 ? allant : capFond(f, p.vers ?? 0)) : v < 0.4 && (g.pause > 0 || d < 0.3) ? g.cap : allant;
    g.droit = tourner(g, vise, dt, urgent); if (urgent) g.droit = 1;
  }
}
export function dansBoite(o: Extract<Obstacle, { forme: "boite" }>, x: number, z: number, marge = 0) { const s = Math.sin(o.cap), c = Math.cos(o.cap), dx = x - o.x, dz = z - o.z; return Math.abs(dx * s - dz * c) < o.dL + marge && Math.abs(dx * c + dz * s) < o.dl + marge; }
