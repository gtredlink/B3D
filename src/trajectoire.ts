// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Trajectoire de course sur une boucle fermée, et vitesse tenable en chaque point. Sans DOM ni hasard. */
import type { PointsCircuit } from "./carte/circuit.ts";

export interface Trajectoire {
  /** Écart à l'axe (m, positif à droite) et position, point par point. */
  e: Float64Array; x: Float64Array; z: Float64Array;
  /** Courbure de la ligne, positive à droite, 1/m. */
  k: Float64Array;
}

/**
 * Ligne la plus tendue : chaque point glisse en travers de la piste jusqu'à prendre la courbure moyenne de ses voisins, d'abord de loin puis de près.
 * On obtient l'extérieur, la corde puis l'extérieur. `garde` : distance minimale entre l'axe du véhicule et le bord (m).
 */
export function tracerLigne(c: PointsCircuit, garde: number): Trajectoire {
  const n = c.points.length, e = new Float64Array(n), x = new Float64Array(n), z = new Float64Array(n), k = new Float64Array(n), P = c.points, bornes = Float64Array.from(P, (_, i) => Math.max(0, Math.min(c.demi[i], c.demi[(i + 1) % n], c.demi[(i + n - 1) % n]) - garde));
  const poser = (i: number) => { x[i] = P[i].x - P[i].tz * e[i]; z[i] = P[i].z + P[i].tx * e[i]; }; for (let i = 0; i < n; i++) poser(i);
  const courbure = (i: number, s: number) => { const a = (i - s + n) % n, b = (i + s) % n, dx = x[b] - x[a], dz = z[b] - z[a], L = Math.hypot(dx, dz) || 1; return (-8 * ((x[i] - x[a]) * -dz + (z[i] - z[a]) * dx)) / L ** 3; };
  for (const [s, fois] of [[32, 60], [16, 50], [8, 40], [4, 40], [2, 30], [1, 20]] as const) for (let q = 0; q < fois; q++) for (let i = 0; i < n; i++) {
    const a = (i - s + n) % n, b = (i + s) % n, dx = x[b] - x[a], dz = z[b] - z[a], L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L, voulu = (-(courbure(a, s) + courbure(b, s)) / 2) * L * L / 8;
    const pente = -P[i].tz * nx + P[i].tx * nz; if (Math.abs(pente) < 0.2) continue;
    e[i] = Math.max(-bornes[i], Math.min(bornes[i], e[i] + (voulu - ((x[i] - x[a]) * nx + (z[i] - z[a]) * nz)) / pente)); poser(i);
  }
  for (let i = 0; i < n; i++) { let t = 0; for (let j = -2; j <= 2; j++) t += courbure((i + j + n) % n, 3) / 5; k[i] = t; }
  return { e, x, z, k };
}

/** Vitesse visée (m/s) : adhérence en virage `lat`, freinage `frein` (m/s²), plafond `vmax`. On ralentit avant le virage, jamais dedans. */
export function vitessesLigne(c: PointsCircuit, t: Trajectoire, lat: number, frein: number, vmax: number): Float64Array {
  const n = c.points.length, v = Float64Array.from(t.k, (k) => Math.min(vmax, Math.sqrt(lat / Math.max(Math.abs(k), 1e-5))));
  for (let i = 2 * n - 1; i >= 0; i--) {
    const a = i % n, b = (a + 1) % n, d = Math.hypot(t.x[b] - t.x[a], t.z[b] - t.z[a]);
    // Le pneu qui tourne freine moins : la part prise par le virage n'est plus disponible.
    const part = Math.min(1, (v[b] * v[b] * Math.abs(t.k[b])) / lat); v[a] = Math.min(v[a], Math.sqrt(v[b] ** 2 + 2 * frein * Math.sqrt(1 - 0.85 * part * part) * d));
  }
  return v;
}
