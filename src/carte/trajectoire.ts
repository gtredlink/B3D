// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Trajectoire de course du circuit et allures possibles : large, corde, sortie large, puis freinages remontés depuis chaque virage. Sans DOM. */
import type { Limites } from "../limitesVehicule.ts";
import { G } from "../physique/maths.ts";
import type { PointsCircuit } from "./circuit.ts";

export interface Trajectoire {
  /** Écart à l'axe (m, droite positive), courbure suivie, et la même chose au milieu de la piste. */
  d: Float32Array; k: Float32Array; axe: Float32Array;
  /** Courbure verticale (1/m, négative sur une bosse). */
  bosse: Float32Array;
  /** On n'y voit pas assez loin pour doubler. */
  aveugle: Uint8Array;
}
/** Place gardée entre la trajectoire et le bord : une demi-voiture et vingt centimètres. */
const GARDE = 1.2;

/**
 * Écart à l'axe qui rend la courbure la plus faible possible, la piste servant de bornes. La courbure d'une ligne écartée de `d` vaut à peu près
 * k + k²·d + d'' : le problème est quadratique et se résout par allers-retours entre un système à cinq diagonales et les bornes (ADMM).
 */
function moindreCourbure(k: Float64Array, borne: Float64Array, h: number): Float64Array {
  const n = k.length, z = new Float64Array(n), w = new Float64Array(n), x = new Float64Array(n), i2 = 1 / (h * h), D = new Float64Array(n), E = new Float64Array(n), F = new Float64Array(n), g = new Float64Array(n);
  // A : ligne i = (i2, -2·i2 + k², i2). M = AᵀA, bornes de la ligne coupée au milieu de la grande ligne droite.
  const c = (i: number) => k[i] * k[i] - 2 * i2, m0 = new Float64Array(n), m1 = new Float64Array(n), m2 = new Float64Array(n);
  for (let i = 1; i < n - 1; i++) { const q = c(i); m0[i - 1] += i2 * i2; m0[i] += q * q; m0[i + 1] += i2 * i2; m1[i - 1] += i2 * q; m1[i] += q * i2; m2[i - 1] += i2 * i2; g[i - 1] -= i2 * k[i]; g[i] -= q * k[i]; g[i + 1] -= i2 * k[i]; }
  for (const [rho, tours] of [[2e-6, 120], [1.5e-5, 100], [1.2e-4, 80]] as const) {
    for (let i = 0; i < n; i++) { let d = m0[i] + rho, e = m1[i]; if (i > 0) { d -= E[i - 1] * E[i - 1] * D[i - 1]; e -= E[i - 1] * D[i - 1] * F[i - 1]; } if (i > 1) d -= F[i - 2] * F[i - 2] * D[i - 2]; D[i] = d; E[i] = e / d; F[i] = m2[i] / d; }
    w.fill(0);
    for (let t = 0; t < tours; t++) {
      for (let i = 0; i < n; i++) x[i] = g[i] + rho * (z[i] - w[i]) - (i > 0 ? E[i - 1] * x[i - 1] : 0) - (i > 1 ? F[i - 2] * x[i - 2] : 0);
      for (let i = n - 1; i >= 0; i--) x[i] = x[i] / D[i] - (i < n - 1 ? E[i] * x[i + 1] : 0) - (i < n - 2 ? F[i] * x[i + 2] : 0);
      for (let i = 0; i < n; i++) { const r = 1.6 * x[i] - 0.6 * z[i], q = r + w[i], b = borne[i]; z[i] = q < -b ? -b : q > b ? b : q; w[i] = q - z[i]; }
    }
  }
  return z;
}
export function tracer(c: PointsCircuit): Trajectoire {
  const P = c.points, n = P.length, d = new Float64Array(n), X = new Float64Array(n), Z = new Float64Array(n), at = (i: number) => ((i % n) + n) % n;
  const poser = (i: number, v: number) => { const m = Math.max(0.2, c.demi[i] - GARDE); d[i] = v < -m ? -m : v > m ? m : v; X[i] = P[i].x - P[i].tz * d[i]; Z[i] = P[i].z + P[i].tx * d[i]; };
  /** Inverse du rayon du cercle passant par trois points, positif à droite. */
  const inv = (a: number, b: number, x: number, z: number, e: number, f: number) => { const x1 = x - a, z1 = z - b, x2 = e - x, z2 = f - z, x3 = e - a, z3 = f - b, q = Math.sqrt((x1 * x1 + z1 * z1) * (x2 * x2 + z2 * z2) * (x3 * x3 + z3 * z3)); return q > 0 ? (2 * (x1 * z2 - z1 * x2)) / q : 0; };
  // Un point sur deux, à partir du tronçon le plus droit : là, la ligne peut être coupée sans rien changer.
  let droit = 0, mieux = Infinity; for (let i = 0; i < n; i += 50) { let s = 0; for (let j = -150; j <= 150; j += 5) s += Math.abs(P[at(i + j)].courbure); if (s < mieux) { mieux = s; droit = i; } }
  const m = n >> 1, k0 = new Float64Array(m), b0 = new Float64Array(m); for (let j = 0; j < m; j++) { let s = 0; for (let q = -2; q <= 2; q++) s += P[at(droit + 2 * j + q)].courbure / 5; k0[j] = s; b0[j] = Math.max(0.2, c.demi[at(droit + 2 * j)] - GARDE); }
  const z = moindreCourbure(k0, b0, 2 * c.pas); for (let j = 0; j < m; j++) { const v = j + 1 < m ? z[j + 1] : z[0]; poser(at(droit + 2 * j), z[j]); poser(at(droit + 2 * j + 1), (z[j] + v) / 2); } if (n % 2) poser(at(droit + n - 1), z[0]);
  for (let t = 0; t < 6; t++) { const q = d.slice(); for (let i = 0; i < n; i++) poser(i, (q[at(i - 2)] + q[at(i - 1)] * 2 + q[i] * 3 + q[at(i + 1)] * 2 + q[at(i + 2)]) / 9); }
  const k = new Float32Array(n), axe = new Float32Array(n), bosse = new Float32Array(n), aveugle = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const a = at(i - 3), b = at(i + 3); k[i] = inv(X[a], Z[a], X[i], Z[i], X[b], Z[b]); axe[i] = P[i].courbure; bosse[i] = (c.pentes[at(i + 4)] - c.pentes[at(i - 4)]) / (8 * c.pas); }
  for (let i = 0; i < n; i++) {
    // À 90 m devant : cap qui a trop tourné, ou chaussée passée sous l'horizon d'une bosse.
    let a = 0; for (let j = 0; j < 45; j++) a += P[at(i + j)].courbure * c.pas; let cache = false; const y0 = P[i].y + 1.1, y1 = P[at(i + 45)].y + 0.6; for (let j = 5; j < 45 && !cache; j += 5) cache = P[at(i + j)].y > y0 + ((y1 - y0) * j) / 45; aveugle[i] = Math.abs(a) > 0.6 || cache ? 1 : 0;
  }
  return { d: Float32Array.from(d), k, axe, bosse, aveugle };
}

/** Appui vertical (m/s²) : pesanteur, bosses et creux, appui aérodynamique. */
export const appuiEn = (l: Limites, bosse: number, v2: number) => Math.max(0.25 * G, G + v2 * (bosse + l.appui));
/** Part du freinage ou de la poussée qui reste quand le virage prend `q` de l'adhérence : un peu moins que l'ellipse idéale, aucun essieu n'étant parfaitement réparti. */
export const partage = (q: number) => Math.sqrt(1 - q * q) * (1 - 0.35 * q);
/** Vitesse possible en chaque point d'une ligne de courbure `k` : virages, puis freinages qui partagent l'adhérence avec le virage. */
export function allures(c: PointsCircuit, t: Trajectoire, l: Limites, k: Float32Array): Float32Array {
  const n = k.length, v = new Float32Array(n);
  for (let i = 0; i < n; i++) { const q = Math.max(Math.abs(k[i]), 1e-6), s = Math.sign(k[i]), dv = c.points[i].devers * s, haut = G * (l.lat - (dv < 0 ? dv * l.devers : dv)), bas = q - l.lat * (t.bosse[i] + l.appui); v[i] = Math.min(115, bas > 1e-5 ? Math.sqrt(Math.max(4, haut / bas)) : 115, t.bosse[i] < 0 ? Math.sqrt((0.7 * G) / -t.bosse[i]) : 115); }
  // Enchaînements : l'appui ne passe pas d'un côté à l'autre en un instant, surtout à moto.
  for (let i = 0; i < n; i++) { const g = Math.abs(k[(i + 4) % n] - k[(i + n - 4) % n]) / (8 * c.pas); if (g > 1e-7) v[i] = Math.min(v[i], Math.cbrt(l.vivacite / g)); }
  for (let j = 2 * n - 1; j >= 0; j--) {
    const i = j % n, b = (i + 1) % n, u = v[b] * v[b], N = appuiEn(l, t.bosse[b], u), q = Math.min(1, Math.abs(u * k[b] + G * c.points[b].devers) / (l.lat * N)), a = l.frein * (N / G) * partage(q) + l.air * u + G * c.pentes[i];
    v[i] = Math.min(v[i], Math.sqrt(Math.max(4, u + 2 * a * c.pas)));
  }
  return v;
}
