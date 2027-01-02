// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Rythme de vie des lieux : qui est ouvert, combien de monde, combien de lumière, à chaque heure du jour.
 *
 * Tout part d'une courbe par genre de lieu, à la française : terrasses pleines à midi et le soir, marché le matin,
 * plage l'après-midi, bureaux de 9 h à 18 h. Passants, circulation et éclairage la lisent tous : un seul endroit à régler.
 * Tout nouveau genre de lieu doit avoir sa ligne dans `VIES` (contrôlé par `tests/rythmeLieux.test.ts`).
 */
import type { GenreLieu } from "./lieux.ts";
import type { GenreRelais } from "./relaisFonds.ts";
import { borne } from "./physique/maths.ts";

type Courbe = readonly (readonly [heure: number, part: number])[];
export interface VieLieu {
  /** Plages d'ouverture ; vide : toujours ouvert. Une fin au-delà de 24 déborde après minuit. */
  ouvert: readonly (readonly [number, number])[];
  /** Part des gens du lieu présents selon l'heure. */
  monde: Courbe;
  /** Lumières restées allumées une fois fermé : veilleuse, enseigne, logement. */
  veille: number;
  /** Ce que le lieu attire sur les trottoirs et les routes voisines, à son heure de pointe. */
  attrait: number;
}
const BUREAU: Courbe = [[7, 0], [8.7, 1], [9.5, 0.6], [12, 0.8], [13, 0.5], [14, 0.7], [17, 0.7], [18, 0.8], [19, 0]];
const ATELIER: VieLieu = { ouvert: [[7, 18]], monde: [[6.5, 0], [7.5, 1], [12, 1], [12.5, 0.4], [13.5, 1], [17, 0.9], [18.2, 0]], veille: 0.2, attrait: 0 };
export const VIES: Record<GenreLieu | GenreRelais, VieLieu> = {
  restaurant: { ouvert: [[11.5, 14.75], [18.75, 23.5]], monde: [[10.5, 0], [11.5, 0.25], [12.4, 1], [13.6, 1], [14.8, 0.3], [16, 0.12], [18.5, 0.2], [19.8, 0.9], [21.3, 1], [22.5, 0.6], [23.6, 0]], veille: 0.06, attrait: 1 },
  marche: { ouvert: [[7, 13.5]], monde: [[6, 0], [7, 0.4], [9, 0.9], [10.5, 1], [12, 0.9], [13.3, 0.25], [14, 0]], veille: 0.05, attrait: 0.9 },
  plage: { ouvert: [], monde: [[6.5, 0], [8, 0.15], [9, 0.5], [10.5, 0.8], [12.7, 0.75], [15, 1], [17, 0.95], [19, 0.6], [20.5, 0.2], [22, 0.05], [23, 0]], veille: 0.15, attrait: 0.7 },
  supermarche: { ouvert: [[8.5, 20]], monde: [[8, 0], [9, 0.5], [11, 0.8], [13, 0.5], [15, 0.6], [17.5, 1], [19, 0.9], [20.2, 0]], veille: 0.12, attrait: 0.6 },
  pharmacie: { ouvert: [[8.5, 19.5]], monde: [[8, 0], [9, 0.7], [12, 0.7], [15, 0.6], [18, 1], [19.7, 0]], veille: 0.15, attrait: 0.2 },
  medecin: { ouvert: [[8, 19]], monde: [[7.7, 0], [8.5, 0.8], [12.5, 0.5], [16.5, 1], [18, 0.8], [19.2, 0]], veille: 0.06, attrait: 0.1 },
  hopital: { ouvert: [], monde: [[0, 0.2], [5, 0.2], [8, 0.8], [15, 1], [19, 0.7], [22, 0.3], [24, 0.2]], veille: 1, attrait: 0.3 },
  gare: { ouvert: [[5, 24]], monde: [[4.7, 0], [6, 0.4], [7.6, 1], [9, 0.8], [11, 0.5], [16, 0.7], [18, 1], [20, 0.6], [23, 0.2], [24, 0]], veille: 0.35, attrait: 0.7 },
  hotel: { ouvert: [], monde: [[0, 0.1], [5, 0.05], [8, 0.7], [10.5, 0.9], [14, 0.4], [18, 1], [21, 0.7], [23, 0.3], [24, 0.1]], veille: 0.6, attrait: 0.2 },
  musee: { ouvert: [[10, 18]], monde: [[9.7, 0], [10.5, 0.6], [13, 0.6], [15.5, 1], [17.5, 0.6], [18.2, 0]], veille: 0.2, attrait: 0.3 },
  cinema: { ouvert: [[13.5, 24.5]], monde: [[13, 0], [14, 0.6], [17, 0.6], [19.8, 1], [22, 0.8], [23, 0.4], [24, 0.2], [24.6, 0]], veille: 0.15, attrait: 0.7 },
  ecole: { ouvert: [[8, 18.25]], monde: [[7.7, 0], [8.3, 1], [9, 0.6], [12, 0.8], [16.5, 1], [17.5, 0.4], [18.3, 0]], veille: 0.04, attrait: 0.3 },
  stade: { ouvert: [[9, 22]], monde: [[8.5, 0], [10, 0.6], [15, 1], [18.5, 0.9], [20.5, 0.6], [22.2, 0]], veille: 0.08, attrait: 0.4 },
  mairie: { ouvert: [[8.5, 17.5]], monde: [[8.2, 0], [10, 1], [12, 0.6], [13, 0.3], [15, 0.8], [17.7, 0]], veille: 0.25, attrait: 0.2 },
  bureaux: { ouvert: [[7.5, 19]], monde: BUREAU, veille: 0.1, attrait: 0.4 },
  quartier: { ouvert: [], monde: [[0, 0.05], [5.5, 0.05], [7.7, 0.7], [10, 0.5], [12.5, 0.6], [15, 0.5], [18, 1], [20, 0.8], [22, 0.3], [24, 0.05]], veille: 0, attrait: 0.1 },
  panorama: { ouvert: [], monde: [[7, 0], [10, 0.6], [15, 1], [18, 0.8], [20.5, 0.9], [22, 0.2], [23, 0]], veille: 0.2, attrait: 0.2 },
  refuge: { ouvert: [], monde: [[5, 0.05], [7, 0.6], [12.5, 1], [16, 0.7], [19, 0.8], [21, 0.3], [23, 0.05]], veille: 0.35, attrait: 0.1 },
  phare: { ouvert: [[10, 19]], monde: [[9.5, 0], [11, 0.7], [15.5, 1], [18.5, 0.6], [19.3, 0]], veille: 0.6, attrait: 0.1 },
  port: { ouvert: [], monde: [[0, 0.05], [4.5, 0.1], [6, 0.7], [9, 0.8], [12, 0.8], [15, 0.7], [19, 1], [21.5, 0.8], [23.5, 0.1]], veille: 0.4, attrait: 0.5 },
  entrepot: ATELIER, depot: ATELIER, silos: ATELIER, scierie: ATELIER, carriere: ATELIER, comptoir: ATELIER,
};
/** Trottoirs de ville : presque vides à 3 h, pleins à midi et en fin d'après-midi, animés encore à 21 h. */
const RUE: Courbe = [[0, 0.15], [2, 0.04], [5, 0.04], [6.5, 0.25], [8.2, 0.8], [10, 0.65], [12.3, 0.95], [14, 0.7], [16.5, 0.85], [18, 1], [20, 0.75], [22, 0.45], [24, 0.15]];
/** Fenêtres éclairées des logements, la nuit tombée. */
const FOYERS: Courbe = [[0, 0.3], [1.5, 0.1], [4.5, 0.08], [6.3, 0.5], [7.5, 0.8], [17, 0.7], [19, 1], [21.5, 1], [23, 0.6], [24, 0.3]];

const jour = (h: number) => ((h % 24) + 24) % 24;
function lire(c: Courbe, h: number): number {
  const lu = (x: number) => { let i = 0; while (i < c.length && c[i][0] <= x) i++; if (!i || i === c.length) return i ? (x === c[i - 1][0] ? c[i - 1][1] : 0) : 0; const [a, p] = c[i - 1], [b, q] = c[i]; return p + ((q - p) * (x - a)) / (b - a); };
  return Math.max(lu(jour(h)), lu(jour(h) + 24));
}
/** Chaque adresse a ses habitudes : jusqu'à un quart d'heure d'avance ou de retard, toujours le même. */
const manie = (id: string) => { let n = 7; for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) % 9973; return (n / 9973 - 0.5) * 0.5; };

export interface Moment { ouvert: boolean; monde: number; lumiere: number }
export function moment(genre: GenreLieu | GenreRelais, heure: number, id = ""): Moment {
  const v = VIES[genre], h = jour(heure - manie(id)), dans = (marge: number) => !v.ouvert.length || v.ouvert.some(([a, b]) => (h > a - marge && h < b + marge) || h + 24 < b + marge);
  const ouvert = dans(0), monde = borne(lire(v.monde, h), 0, 1);
  // On allume avant d'ouvrir et l'on range encore après la fermeture. Un logement suit ses habitants.
  const lumiere = genre === "quartier" ? foyers(heure) : v.ouvert.length ? (ouvert ? 1 : dans(0.6) ? Math.max(0.45, v.veille) : v.veille) : Math.max(v.veille, Math.min(1, monde * 1.2));
  return { ouvert, monde, lumiere };
}
export const rue = (heure: number) => lire(RUE, heure);
export const foyers = (heure: number) => lire(FOYERS, heure);
/** Vitrines de quartier : éteintes peu à peu après la fermeture, quelques-unes restent en veilleuse. */
export const vitrines = (heure: number) => { const h = jour(heure); return h > 8 && h < 19.5 ? 1 : h >= 19.5 && h < 21 ? 1 - ((h - 19.5) / 1.5) * 0.7 : h > 7 && h <= 8 ? 0.6 : 0.3; };

const RAYON = 320;
/** Animation autour d'un point (0 à 1) : un restaurant plein à midi remplit ses trottoirs et amène des voitures. */
export function animation(lieux: readonly { id: string; genre: GenreLieu; x: number; z: number }[], x: number, z: number, heure: number): number {
  let a = 0;
  for (const l of lieux) { const d = Math.hypot(l.x - x, l.z - z); if (d < RAYON) a = Math.max(a, VIES[l.genre].attrait * moment(l.genre, heure, l.id).monde * Math.min(1, (1.25 * (RAYON - d)) / RAYON)); }
  return a;
}
