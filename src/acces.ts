// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Se rendre à un lieu depuis la carte : accrochage de l'appui, listes par distance, point d'arrivée dégagé. Logique pure. */
import type { Obstacle } from "./chocs.ts";
import { enseigneDe, garagesPour } from "./enseignes.ts";
import type { Carte } from "./carte/types.ts";
import { contactBoiteFixe, contactBoites, contactRond, contactSegment, type Corps } from "./physique/collisions.ts";

export interface Destination { x: number; z: number; nom: string; cap?: number }
/** Demi-largeur (px d'écran) de la zone d'appui autour d'un repère : 44 px en tout, la taille d'un doigt. */
export const RAYON_APPUI = 22;

/**
 * Prise d'un repère au doigt : 44 px quand il est isolé, sinon à peine plus que son dessin, pour que la route voisine reste touchable.
 * Un repère réduit à un point ne se prend pas : il faut zoomer.
 */
export function prises<T extends { x: number; y: number; r?: number; point?: boolean }>(l: readonly T[], k: number): (T & { prise: number })[] {
  const vus = l.filter((q) => !q.point);
  return vus.map((q) => ({ ...q, prise: vus.some((o) => o !== q && Math.hypot(o.x - q.x, o.y - q.y) < RAYON_APPUI * 2 * k) ? (q.r ?? 8 * k) + 4 * k : Math.min(RAYON_APPUI * k, (q.r ?? 8 * k) + 8 * k) }));
}
/** Repère touché, le plus proche parmi ceux dont la prise couvre l'appui. */
export const toucher = <T extends { x: number; y: number; prise: number }>(l: readonly T[], x: number, y: number) => accrocher(l.filter((q) => Math.hypot(q.x - x, q.y - y) <= q.prise), x, y, Infinity);

/** Repère le plus proche de l'appui, centre à centre, à moins de `rayon` ; à distance égale, le premier de la liste. */
export function accrocher<T extends { x: number; y: number }>(l: readonly T[], x: number, y: number, rayon: number): T | null {
  let m: T | null = null, d = rayon;
  for (const q of l) { const e = Math.hypot(q.x - x, q.y - y); if (e < d || (!m && e === d)) { d = e; m = q; } }
  return m;
}

/** Lieux du plus proche au plus lointain, avec leur distance à vol d'oiseau (m). */
export const parDistance = <T extends { x: number; z: number }>(l: readonly T[], x: number, z: number) => l.map((q) => ({ q, d: Math.hypot(q.x - x, q.z - z) })).sort((a, b) => a.d - b.d);
export const texteDistance = (d: number) => (d < 950 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace(".", ",")} km`);
/** Garage le plus proche qui prend ce véhicule : réseau BD pour les voitures, atelier moto pour les motos. Celui où l'on se trouve déjà ne compte pas. */
export function garageDirect(carte: Pick<Carte, "garages">, genre: "moto" | "voiture", x: number, z: number) {
  const l = genre === "voiture" ? carte.garages.filter((g) => enseigneDe(g) === "ad") : garagesPour(carte.garages, "moto");
  return parDistance(l.length ? l : carte.garages, x, z).find((e) => e.d > 25)?.q ?? null;
}

const corps = (x: number, z: number, cap: number, dl: number, dL: number): Corps => ({ x, z, cap, vx: 0, vz: 0, w: 0, m: 1000, I: 1000, dl, dL });
/** Vrai si un véhicule de demi-largeur `dl` et demi-longueur `dL` tient là sans rien toucher. */
export function placeLibre(x: number, z: number, cap: number, dl: number, dL: number, obstacles: readonly Obstacle[], autres: readonly Corps[]): boolean {
  const k = corps(x, z, cap, dl, dL);
  return !autres.some((o) => Math.hypot(o.x - x, o.z - z) < o.dL + dL + 1 && contactBoites(k, o)) && !obstacles.some((o) => !("tombe" in o && o.tombe)
    && (o.forme === "segment" ? contactSegment(k, o.x1, o.z1, o.x2, o.z2, o.r) : o.forme === "boite" ? contactBoiteFixe(k, o.x, o.z, o.cap, o.dl, o.dL) : contactRond(k, o.x, o.z, o.r)));
}
/**
 * Où poser le véhicule en arrivant à un lieu : au milieu de son aire, dans l'axe, sinon un peu avant ou après, à moins de 6 m pour rester
 * dans la baie. Sans place libre (ou lieu sans aire), la voie de droite de la route la plus proche.
 */
export function pointArrivee(l: Destination, carte: Pick<Carte, "autour" | "recaler">, autres: readonly Corps[], dl: number, dL: number): { x: number; z: number; cap: number; y?: number } {
  if (l.cap !== undefined) for (const lo of [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6]) {
    const x = l.x + Math.sin(l.cap) * lo, z = l.z - Math.cos(l.cap) * lo;
    if (placeLibre(x, z, l.cap, dl + 0.15, dL + 0.15, carte.autour(x, z), autres)) return { x, z, cap: l.cap };
  }
  return carte.recaler(l.x, l.z);
}
