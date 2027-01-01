// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Coque de carénage d'un seul tenant : la tête de fourche et le flanc sont la même surface, il n'y a donc ni joint ni recouvrement.
 *
 * REPÈRE. Un point de la demi-coque droite se note (s, y) : y est la hauteur, s suit la peau depuis l'axe du nez.
 * Passé l'arrondi du nez, s est simplement l'abscisse z : un contour de flanc s'y lit comme sur une photo de profil.
 * Devant, `face` traduit un contour vu de face (x, y), `profil` un contour vu de côté (z, y), et `trace` les met bout à bout.
 */
import type { P3 } from "./motoFormes.ts";
import type { P2, Surface } from "./motoPortraits.ts";
import { surface, suivre } from "./motoOutils.ts";

export interface FormeCoque {
  /** Ligne du nez dans l'axe, bulle comprise : (y, z) du bas vers le haut, ou fonction. */
  axe: readonly P2[] | ((y: number) => number);
  /** Demi-largeurs connues : points (x, y, z), arrondi du nez non compris. */
  flanc: readonly P3[];
  /** Longueur de l'arrondi du nez, du point le plus avancé au flanc. */
  L: number | ((y: number) => number);
  /** Acuité du nez : 0 rond, 1 étrave en V. */
  v?: number;
}
/** Morceau de contour : vu de face (x, y) ou de profil (z, y). */
export type Morceau = { x: readonly P2[] } | { z: readonly P2[] };
export interface Coque extends Surface {
  p: (s: number, y: number) => P3;
  no: (s: number, y: number) => P3;
  /** Abscisse s de l'axe de la moto. */
  bord: number;
  face: (c: readonly P2[]) => P2[];
  profil: (c: readonly P2[]) => P2[];
  trace: (m: readonly Morceau[]) => P2[];
  /** Point de la coque vu de face, décollé de `d`. */
  devant: (x: number, y: number, d?: number) => P3;
  /** Abscisse du nez à cette hauteur. */
  z0: (y: number) => number;
}

/** Ligne z(y) lissée sans dépassement. */
function ligne(p: readonly P2[]) {
  const n = p.length, k = (i: number) => (p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]);
  const m = p.map((_, i) => { if (!i) return k(0); if (i === n - 1) return k(n - 2); const a = k(i - 1), b = k(i); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); });
  return (y: number) => {
    if (y <= p[0][0]) return p[0][1]; if (y >= p[n - 1][0]) return p[n - 1][1] + (y - p[n - 1][0]) * m[n - 1];
    let i = 0; while (i < n - 2 && p[i + 1][0] < y) i++;
    const l = p[i + 1][0] - p[i][0], t = (y - p[i][0]) / l, u = t * t, w = u * t;
    return (2 * w - 3 * u + 1) * p[i][1] + (w - 2 * u + t) * l * m[i] + (3 * u - 2 * w) * p[i + 1][1] + (w - u) * l * m[i + 1];
  };
}

export function coque(f: FormeCoque): Coque {
  const z0 = typeof f.axe === "function" ? f.axe : ligne(f.axe), L = typeof f.L === "function" ? f.L : () => f.L as number, v = f.v ?? 0.15;
  const W = surface(f.flanc), bord = z0(0.8) - 0.09;
  // t de 0 (axe) à 1 (fin de l'arrondi) : le nez avance en t², la largeur s'ouvre en 1 - (1 - t)².
  const zt = (t: number, y: number) => z0(y) + L(y) * (v * t + (1 - v) * t * t), large = (t: number, y: number) => W.h(zt(t, y), y) * (1 - (1 - t) ** (2 + 0.4 * v));
  const p = (s: number, y: number): P3 => {
    if (s < bord) { const q = p(2 * bord - s, y); return [-q[0], q[1], q[2]]; }
    const zl = z0(y) + L(y);
    if (s >= zl) return [W.h(s, y), y, s];
    const t = (s - bord) / (zl - bord); return [large(t, y), y, zt(t, y)];
  };
  const E = 0.004, no = (s: number, y: number): P3 => {
    const a = p(s - E, y), b = p(s + E, y), c = p(s, y - E), d = p(s, y + E), sx = b[0] - a[0], sz = b[2] - a[2], hx = (d[0] - c[0]) / (2 * E), hz = (d[2] - c[2]) / (2 * E), n = [sz, hz * sx - hx * sz, -sx], l = Math.hypot(...n) || 1;
    return [n[0] / l, n[1] / l, n[2] / l];
  };
  const deT = (t: number, y: number) => bord + t * (z0(y) + L(y) - bord);
  const face1 = ([x, y]: readonly [number, number, number?]): P2 => {
    if (x <= 0) return [bord, y];
    let a = 0, b = 1; if (large(1, y) <= x) return [z0(y) + L(y), y];
    for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (large(m, y) < x) a = m; else b = m; }
    return [deT(a, y), y];
  };
  const prof1 = ([z, y]: readonly [number, number, number?]): P2 => {
    const k = (z - z0(y)) / L(y); if (k >= 1) return [z, y]; if (k <= 0) return [bord, y];
    return [deT((-v + Math.sqrt(v * v + 4 * (1 - v) * k)) / (2 * (1 - v)), y), y];
  };
  const PAS = 0.03;
  return {
    axe: "z", sens: 1, bord, p, no, z0, h: (s, y) => p(s, y)[0], n: () => [0, 0],
    face: (c) => suivre(c, PAS).map(face1), profil: (c) => suivre(c, PAS).map(prof1),
    trace: (m) => m.flatMap((q) => "x" in q ? suivre(q.x, PAS, true).map(face1) : suivre(q.z, PAS, true).map(prof1)).filter((q, i, l) => { const r = l[(i + 1) % l.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 0.0015; }),
    devant: (x, y, d = 0) => { const s = face1([x, y])[0], q = p(s, y), n = no(s, y); return [q[0] + n[0] * d, q[1] + n[1] * d, q[2] + n[2] * d]; },
  };
}
