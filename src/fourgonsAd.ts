// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Fourgon de livraison garé à côté de chaque garage BD, et choix des garages restés à l'ancienne enseigne. Logique pure, sans rendu.
 * Rien n'est repéré par un numéro : tout se déduit de la carte, qui peut s'agrandir.
 */
import type { Carte, DonneesMonde } from "./carte/types.ts";
import type { Obstacle } from "./chocs.ts";
import { enseigneDe } from "./enseignes.ts";
import type { Garage } from "./garage.ts";
import { ficheGaree, type VehiculeGare } from "./gares.ts";

/** Garages BD de campagne qui n'ont jamais changé d'enseigne. */
export const NB_ANCIENNES = 2;
/** Marque les garages à l'ancienne enseigne : les plus loin de toute maison, et loin l'un de l'autre. */
export function marquerAnciennes(garages: readonly Garage[], batiments: readonly { x: number; z: number }[]) {
  const l = garages.filter((g) => g.propre === "ad").map((g) => ({ g, loin: batiments.reduce((m, b) => Math.min(m, Math.hypot(b.x - g.x, b.z - g.z)), 1e9) })).sort((a, b) => b.loin - a.loin || (a.g.id < b.g.id ? -1 : 1)), pris: Garage[] = [];
  for (const ecart of [2500, 1000, 0]) for (const { g } of l) if (pris.length < NB_ANCIENNES && !pris.includes(g) && pris.every((p) => Math.hypot(p.x - g.x, p.z - g.z) > ecart)) pris.push(g);
  for (const g of garages) if (pris.includes(g)) g.epoque = "ancienne"; else delete g.epoque;
}

export interface FourgonGare extends VehiculeGare { x: number; z: number; cap: number; garage: Garage }
/** Places possibles le long de l'atelier, devant ou derrière lui, hors de la baie et de la bretelle : [avant, droite]. */
const PLACES: readonly (readonly [number, number])[] = [[8.8, 6], [-8.8, 6], [9.4, 7.2], [-9.4, 7.2], [10.6, 6.6], [-10.6, 6.6], [0, 9.2], [2, 10], [-2, 10]];
const hasard = (g: Garage) => { let h = Math.imul(Math.round(g.x * 10) ^ Math.imul(Math.round(g.z * 10), 0x5bd1e995), 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); return (h ^ (h >>> 13)) >>> 0; };
export const estVegetal = (o: Obstacle) => o.nom === "un arbre" || o.nom === "un rocher";

/** Place du fourgon d'un garage : la plus plate et la plus dégagée. `bord` : distance à la chaussée la plus proche. */
export function placerFourgon(g: Garage, sol: (x: number, z: number) => number, bord: (x: number, z: number) => number, autour: (x: number, z: number) => readonly Obstacle[]): FourgonGare {
  const h = hasard(g), v = ficheGaree(g.epoque ? "musette" : h & 1 ? "emissaire" : "emissaire_elec"), s = Math.sin(g.cap), c = Math.cos(g.cap); let mieux: FourgonGare | null = null, note = Infinity;
  PLACES.forEach(([lo, la], i) => {
    const x = g.x + s * lo + c * la, z = g.z - c * lo + s * la, tour = [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => { const p = lo + a * (v.L / 2 + 0.3), q = la + b * (v.l / 2 + 0.3); return [g.x + s * p + c * q, g.z - c * p + s * q] as const; }));
    const hs = tour.map(([a, b]) => sol(a, b)), pente = Math.max(...hs) - Math.min(...hs), rive = Math.min(...tour.map(([a, b]) => bord(a, b)));
    const gene = autour(x, z).some((o) => !estVegetal(o) && touche(o, tour));
    const n = pente + (rive < 0.6 ? 20 + (0.6 - rive) : 0) + (gene ? 50 : 0) + i * 0.03 + ((h >> 1) & 1) * (i % 2 ? 0 : 0.05);
    if (n < note) { note = n; mieux = { ...v, x, z, cap: g.cap + ((h >> 2) & 1 ? Math.PI : 0), garage: g }; }
  });
  return mieux!;
}
/** Un des points du pourtour est-il dans l'obstacle, à 25 cm près ? */
function touche(o: Obstacle, pts: readonly (readonly [number, number])[]): boolean {
  if (o.forme === "segment") { const dx = o.x2 - o.x1, dz = o.z2 - o.z1, l2 = dx * dx + dz * dz || 1; return pts.some(([x, z]) => { const t = Math.max(0, Math.min(1, ((x - o.x1) * dx + (z - o.z1) * dz) / l2)); return Math.hypot(x - o.x1 - dx * t, z - o.z1 - dz * t) < o.r + 0.25; }); }
  if (o.forme === "boite") { const s = Math.sin(o.cap), c = Math.cos(o.cap); return pts.some(([x, z]) => { const dx = x - o.x, dz = z - o.z; return Math.abs(dx * s - dz * c) < o.dL + 0.25 && Math.abs(dx * c + dz * s) < o.dl + 0.25; }); }
  return pts.some(([x, z]) => Math.hypot(x - o.x, z - o.z) < o.r + 0.25);
}
export const obstacleFourgon = (f: FourgonGare): Obstacle => ({ forme: "boite", x: f.x, z: f.z, cap: f.cap, dl: f.l / 2, dL: f.L / 2, nom: "le fourgon du garage" });

const FOURGONS = new WeakMap<readonly Garage[], readonly FourgonGare[]>();
/** Fourgons à montrer en ce moment : dans le bac à sable, les garages indépendants passent eux aussi au réseau BD. */
export const fourgonsDe = (garages: readonly Garage[]) => (FOURGONS.get(garages) ?? []).filter((f) => enseigneDe(f.garage) === "ad");

/** Carte avec les fourgons en obstacles, sans arbre à leur place. */
export function avecFourgons(carte: Carte, d: DonneesMonde): Carte {
  if (d.reel || !carte.bordRoute) return carte;
  const bord = carte.bordRoute, l = d.garages.filter((g) => g.propre !== "moto" && g.propre !== "fracas").map((g) => placerFourgon(g, (x, z) => carte.hauteurSol(x, z), bord, carte.autour)), grille = new Map<string, { f: FourgonGare; o: Obstacle }[]>(), C = 64, cle = (x: number, z: number) => `${Math.floor(x / C)},${Math.floor(z / C)}`;
  FOURGONS.set(d.garages, l);
  for (const f of l) { const o = obstacleFourgon(f); for (const k of new Set([-10, 10].flatMap((a) => [-10, 10].map((b) => cle(f.x + a, f.z + b))))) { const q = grille.get(k); if (q) q.push({ f, o }); else grille.set(k, [{ f, o }]); } }
  const dessus = (x: number, z: number) => (grille.get(cle(x, z)) ?? []).some(({ f }) => Math.hypot(f.x - x, f.z - z) < 4.6);
  return {
    ...carte,
    autour: (x, z) => {
      const base = carte.autour(x, z), ici = grille.get(cle(x, z)); if (!ici) return base;
      const r = base.filter((o) => !(estVegetal(o) && o.forme === undefined && dessus(o.x, o.z)));
      for (const { f, o } of ici) if (Math.hypot(f.x - x, f.z - z) < f.L / 2 + 6 && enseigneDe(f.garage) === "ad") r.push(o);
      return r;
    },
    plante: carte.plante && ((ix, iz) => { const p = carte.plante!(ix, iz); return p && dessus(p.x, p.z) ? null : p; }),
  };
}
