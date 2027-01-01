// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Terrain derrière chaque relais colis : plateforme logistique et ses quais, dépôt, silos, scierie, carrière, ou simple comptoir de campagne.
 * Données pures, au même repère que les lieux de taxi (`fondLieux.ts`, qui les place) ; volumes dans `modeleRelaisFonds.ts`.
 */
import type { Plan } from "./fondLieux.ts";
import type { LieuTaxi } from "./lieux.ts";
import type { PointRelais } from "./livraisons.ts";

export type GenreRelais = "entrepot" | "depot" | "silos" | "scierie" | "carriere" | "comptoir";
export const estGenreRelais = (g: string): g is GenreRelais => Object.hasOwn(PLANS_RELAIS, g);
export type LieuFond = Omit<LieuTaxi, "genre"> & { genre: LieuTaxi["genre"] | GenreRelais };

const MOTS: readonly (readonly [RegExp, GenreRelais])[] = [
  [/^(hub|logistique|entrepôt)/i, "entrepot"], [/^(silos|coopérative|minoterie)/i, "silos"], [/^scierie/i, "scierie"], [/^(carrière|tourbière)/i, "carriere"],
  [/^(dépôt|halle|criée|conserverie|caves|magasin|moulin)/i, "depot"],
];
/** Genres essayés dans l'ordre : le terrain décide si le premier tient. */
export function genresRelais(nom: string): GenreRelais[] {
  const g = MOTS.find(([r]) => r.test(nom))?.[1] ?? "comptoir";
  return g === "comptoir" ? [g] : g === "depot" ? [g, "comptoir"] : [g, "depot", "comptoir"];
}
/** Le relais vu comme un lieu : le terrain commence derrière sa palette et son panneau. */
export const lieuRelais = (r: PointRelais, genre: GenreRelais): LieuFond => ({ ...r, genre, bord: 2.2 });
/** Couleur d'enseigne et demi-longueur de l'aire à laisser libre, m. */
export const TEINTE_RELAIS = 0x1f6f78, DEMI_AIRE = 3.4;

const BAT = "un bâtiment", MOB = "le mobilier du lieu", CLOTURE = "une clôture";
export const PLANS_RELAIS: Record<GenreRelais, Plan> = {
  // Quais au fond de la cour : les porteurs y sont à cul, place devant pour manœuvrer
  entrepot: {
    P: 50, w0: -27, w1: 25, acces: 20.5, entree: -6,
    sols: [[[0, 50, -27, 25], "bitume"]],
    boites: [[[30, 49, -26, 9], BAT], [[32, 43, 9, 16], BAT], [[1, 1.3, -26.6, -8], CLOTURE], [[1, 1.3, -4, 16], CLOTURE], [[13, 15.4, -26.4, -24], MOB]],
    parcs: [{ u: 5.2, w0: -24, n: 12, pris: [0, 1, 3, 4, 7, 9], modeles: { 9: "fourgon" } }],
    autos: [[25.7, -22, 180, "camion"], [25.7, -17, 180, "camion"], [25.7, -7, 180, "camion"], [26.8, 3, 180, "fourgon"], [45, 20.6, 180, "camion"]],
    gens: [{ pts: [[9.4, -20], [9.4, 6]] }, { pts: [[31, 17.2], [16, 17.2]] }, { pts: [[28.6, -12]], pose: "discute", vers: 90 }, { pts: [[28.6, -11.1]], pose: "discute", vers: -90 }, { pts: [[29, 6.6]], pose: "telephone", vers: 180 }],
  },
  depot: {
    P: 29, w0: -15, w1: 15, acces: 10.8, entree: -3,
    sols: [[[0, 29, -15, 15], "bitume"]],
    boites: [[[15, 28, -14, 5], BAT], [[11.8, 14.2, 2, 4.8], MOB]],
    parcs: [{ u: 3.7, w0: -14, n: 7, pris: [1, 2, 5] }],
    autos: [[11.6, -9.6, 180, "fourgon"], [22, 11, 180, "camion"]],
    gens: [{ pts: [[7.4, -12], [7.4, 6]] }, { pts: [[14, -3.4]], pose: "discute", vers: 90 }, { pts: [[14, -2.5]], pose: "discute", vers: -90 }],
  },
  silos: {
    P: 31, w0: -17, w1: 17, acces: 12.8, entree: -2,
    sols: [[[0, 31, -17, 17], "gravier"], [[6, 16, -5, 8], "dalle"]],
    boites: [[[16, 29.6, -4, 7], BAT], [[16.4, 21.6, -16, -10.8], "un silo"], [[23, 28.2, -16, -10.8], "un silo"], [[19.7, 24.9, -10.4, -5.2], "un silo"]],
    parcs: [{ u: 3.9, w0: -15, n: 5, pris: [1, 3], modeles: { 3: "pickup" } }],
    autos: [[11.4, -1.4, 180, "camion"]],
    gens: [{ pts: [[8, 8.8], [15, 8.8]] }, { pts: [[14.6, 4.4]], pose: "discute", vers: 90 }, { pts: [[14.6, 5.3]], pose: "discute", vers: -90 }],
  },
  scierie: {
    P: 31, w0: -16, w1: 16, acces: 11.6, entree: -3,
    sols: [[[0, 31, -16, 16], "gravier"]],
    boites: [[[17.6, 30, -15, 2], BAT], [[7.6, 13.6, -14.6, -10.6], "les grumes"], [[7.6, 13.6, -8.6, -5.8], "les planches"]],
    parcs: [{ u: 4, w0: -4, n: 4, pris: [0, 2], modeles: { 0: "pickup" } }],
    autos: [[22, 11.8, 180, "camion"]],
    gens: [{ pts: [[15.6, -13], [15.6, 0]] }, { pts: [[11, 3.4]], pose: "telephone", vers: 0 }, { pts: [[8, 8], [15, 8]] }],
  },
  carriere: {
    P: 31, w0: -16, w1: 16, acces: 11.6, entree: -3,
    sols: [[[0, 31, -16, 16], "gravier"]],
    boites: [[[8, 13.4, -14.6, -9.4], BAT], [[18, 25, -14.6, -7.6], "un tas de pierres"], [[21, 27, -5.4, 0.6], "un tas de pierres"], [[14.6, 19, 1.6, 6], "un tas de pierres"]],
    parcs: [{ u: 4, w0: -7, n: 4, pris: [1, 3], modeles: { 1: "pickup" } }],
    autos: [[23.4, 11.8, 180, "camion"]],
    gens: [{ pts: [[15, -13], [15, -3]] }, { pts: [[14.2, -10.6]], pose: "telephone", vers: 180 }, { pts: [[8, 1], [13, 1]] }],
  },
  comptoir: {
    P: 17, w0: -9.5, w1: 9.5, acces: 6.2, entree: -3, pente: 0.24,
    sols: [[[0, 9, -9.5, 9.5], "gravier"], [[7.4, 9.4, -8.4, 2.6], "dalle"]],
    boites: [[[9.4, 16.2, -8.4, 2.4], BAT], [[10, 12.4, 4.6, 7.6], MOB]],
    parcs: [{ u: 4.2, w0: -8.8, n: 4, pris: [0, 2] }],
    gens: [{ pts: [[8.4, -7.6], [8.4, 1.4]] }, { pts: [[8.6, 3.6]], pose: "telephone", vers: 180 }, { pts: [[13.6, 8.6], [10, 8.6]] }],
  },
};
