// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Bord du plateau de Port-Azur laissé libre par les rues et les immeubles : de l'herbe, pas de la dalle. Logique pure, une grille calculée au premier besoin. */
import type { DonneesMonde } from "./types.ts";

export interface Pelouse { n: number; m: number; x0: number; z0: number; /** 1 : herbe, par case. */ cases: Uint8Array; en: (x: number, z: number) => boolean; /** Rend à la dalle les cases d'un terrain aménagé (parking, cour, jardin). */ retirer: (occupe: (x: number, z: number) => boolean) => void }
export const PAS_PELOUSE = 4;
/** Distances (m) gardées en dalle : au bord des rues, autour des immeubles, autour des lieux. */
const RUE = 9, MUR = 6, LIEU = 26;
/** Le dallage dépasse d'autant (m) les rues du pourtour (`empriseVille`) : seule cette couronne verdit, le centre reste minéral. */
export const COURONNE = 95;

export function pelouseDe(d: Pick<DonneesMonde, "batiments" | "lieux" | "relais" | "garages" | "stations" | "concessions">, zone: { xMin: number; xMax: number; zMin: number; zMax: number }, bordRoute: (x: number, z: number) => number): Pelouse {
  const x0 = zone.xMin, z0 = zone.zMin, n = Math.max(0, Math.floor((zone.xMax - x0) / PAS_PELOUSE)), m = Math.max(0, Math.floor((zone.zMax - z0) / PAS_PELOUSE)), libre = new Uint8Array(n * m).fill(1), cases = new Uint8Array(n * m);
  const cx = (i: number) => x0 + (i + 0.5) * PAS_PELOUSE, cz = (j: number) => z0 + (j + 0.5) * PAS_PELOUSE;
  const barrer = (x: number, z: number, r: number, test: (x: number, z: number) => boolean) => {
    for (let i = Math.max(0, Math.floor((x - r - x0) / PAS_PELOUSE)); i <= Math.min(n - 1, Math.floor((x + r - x0) / PAS_PELOUSE)); i++) for (let j = Math.max(0, Math.floor((z - r - z0) / PAS_PELOUSE)); j <= Math.min(m - 1, Math.floor((z + r - z0) / PAS_PELOUSE)); j++) if (test(cx(i), cz(j))) libre[i * m + j] = 0;
  };
  for (const b of d.batiments) { const s = Math.sin(b.cap), c = Math.cos(b.cap); barrer(b.x, b.z, Math.hypot(b.largeur, b.profondeur) / 2 + MUR, (x, z) => { const u = x - b.x, w = z - b.z; return Math.abs(u * c + w * s) < b.largeur / 2 + MUR && Math.abs(w * c - u * s) < b.profondeur / 2 + MUR; }); }
  for (const l of [...d.lieux, ...d.relais, ...d.garages, ...d.stations, ...(d.concessions ?? [])]) barrer(l.x, l.z, LIEU, (x, z) => Math.hypot(x - l.x, z - l.z) < LIEU);
  // De proche en proche depuis le pourtour : les cours intérieures restent en dalle
  const file: number[] = [], dehors = (i: number, j: number) => Math.min(cx(i) - zone.xMin, zone.xMax - cx(i), cz(j) - zone.zMin, zone.zMax - cz(j)) < COURONNE, voir = (i: number, j: number) => { if (i < 0 || j < 0 || i >= n || j >= m || !dehors(i, j)) return; const k = i * m + j; if (cases[k] || !libre[k]) return; if (bordRoute(cx(i), cz(j)) < RUE) { libre[k] = 0; return; } cases[k] = 1; file.push(k); };
  for (let i = 0; i < n; i++) { voir(i, 0); voir(i, m - 1); } for (let j = 0; j < m; j++) { voir(0, j); voir(n - 1, j); }
  for (let q = 0; q < file.length; q++) { const i = Math.floor(file[q] / m), j = file[q] % m; voir(i + 1, j); voir(i - 1, j); voir(i, j + 1); voir(i, j - 1); }
  return { n, m, x0, z0, cases, retirer: (occupe) => { for (let k = 0; k < cases.length; k++) if (cases[k] && occupe(cx(Math.floor(k / m)), cz(k % m))) cases[k] = 0; }, en: (x, z) => { const i = Math.floor((x - x0) / PAS_PELOUSE), j = Math.floor((z - z0) / PAS_PELOUSE); return i >= 0 && j >= 0 && i < n && j < m && cases[i * m + j] === 1; } };
}
