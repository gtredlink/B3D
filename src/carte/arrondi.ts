// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Courbes bien rondes à l'image. Un tronçon est une suite de points tous les 5,5 m : tendu d'un point à l'autre, un virage serré
 * se voit en ligne brisée. Ici la route est lue entre ses points le long d'une courbe qui respecte leurs tangentes, avec d'autant plus
 * de coupes que le virage est serré. La carte et la conduite gardent leurs points : l'écart reste de l'ordre de quelques dizaines de centimètres.
 */
import type { TronconRoute } from "./types.ts";

type Point = TronconRoute["points"][number];
/** Angle (rad) entre deux coupes voisines dans un virage, et coupes au plus entre deux points. */
export const ANGLE_COUPE = 0.06, COUPES_MAX = 6;

/** Angle dont la route tourne du point `i` au suivant. */
export function tourne(P: readonly Point[], i: number): number {
  const a = P[i], b = P[i + 1]; return b ? Math.abs(Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz)) : 0;
}

/** Point de la route à l'indice réel `u` : position et direction sur la courbe, altitude et dévers d'un point à l'autre comme pour la conduite. */
export function pointLisse(P: readonly Point[], u: number): Point {
  const i = Math.min(P.length - 1, Math.max(0, Math.floor(u))), t = u - i, a = P[i], b = P[i + 1]; if (t <= 0 || !b) return a;
  const l = Math.hypot(b.x - a.x, b.z - a.z), m = (p: number, q: number) => p + (q - p) * t;
  // Tangentes en désaccord avec le segment (raccord forcé à un nœud) : on reste en ligne droite plutôt que de faire une boucle.
  const droit = (p: Point) => (p.tx * (b.x - a.x) + p.tz * (b.z - a.z)) / (l || 1) < 0.82, c = l && !droit(a) && !droit(b);
  const t2 = t * t, t3 = t2 * t, h = (p0: number, d0: number, p1: number, d1: number) => (2 * t3 - 3 * t2 + 1) * p0 + (t3 - 2 * t2 + t) * d0 * l + (3 * t2 - 2 * t3) * p1 + (t3 - t2) * d1 * l;
  const tx = m(a.tx, b.tx), tz = m(a.tz, b.tz), n = Math.hypot(tx, tz) || 1;
  return { ...a, x: c ? h(a.x, a.tx, b.x, b.tx) : m(a.x, b.x), z: c ? h(a.z, a.tz, b.z, b.tz) : m(a.z, b.z), y: m(a.y, b.y), s: m(a.s, b.s), tx: tx / n, tz: tz / n, devers: m(a.devers, b.devers), courbure: m(a.courbure, b.courbure) };
}

/** Indices réels où couper la route de `i` à `j` : les deux bouts en ligne droite, des coupes serrées en virage. */
export function coupesLisses(P: readonly Point[], i: number, j: number): number[] {
  let total = 0; for (let k = i; k < j; k++) total += tourne(P, k); if (total < ANGLE_COUPE * 0.75) return [i, j];
  const l = [i]; for (let k = i; k < j; k++) { const n = Math.min(COUPES_MAX, Math.max(1, Math.ceil(tourne(P, k) / ANGLE_COUPE))); for (let q = 1; q <= n; q++) l.push(k + q / n); }
  return l;
}

/** Valeur d'un tableau tenu point par point, à l'indice réel `u`. */
export const lireTable = (t: ArrayLike<number>, u: number) => { const i = Math.floor(u), f = u - i; return f > 0 ? t[i] + (t[i + 1] - t[i]) * f : t[i]; };
