// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Logo du réseau BD collé sur la tôle, en triangles : aucune image, il se froisse avec la caisse. */
import * as THREE from "three";
import { M } from "../autoCoque.ts";
import type { Outils } from "../autoPortraits.ts";
import { charte } from "../charte.ts";
import { COUCHES_ANCIEN_BD, COUCHES_BD, type Forme } from "../logoBd.ts";
import { contourTriangle, COUCHES_ANCIEN_AD, LETTRES_AD } from "../logoAd.ts";

type P2 = readonly [number, number];
interface Couche { tris: number[][]; mat: number; coul: number }
const L = 454, CX = 247, CY = 145, hex = (c: string) => parseInt(c.slice(1), 16);
/** Contour élargi de `e`, à la manière d'un trait. */
function elargir(p: readonly P2[], e: number): P2[] {
  let aire = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; aire += a[0] * b[1] - b[0] * a[1]; }); const s = Math.sign(aire) * e;
  return p.map((q, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], n = (u: P2, v: P2): P2 => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(v[1] - u[1]) / l, -(v[0] - u[0]) / l]; }, n1 = n(a, q), n2 = n(q, b), k = Math.max(0.45, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [q[0] + ((n1[0] + n2[0]) * s) / k, q[1] + ((n1[1] + n2[1]) * s) / k]; });
}
function couche(contours: readonly { contour: readonly P2[]; trou?: readonly P2[] }[], mat: number, coul: number): Couche {
  const tris: number[][] = [];
  for (const { contour, trou } of contours) { const V = (p: readonly P2[]) => p.map(([a, b]) => new THREE.Vector2(a, b)), a = V(contour), t = trou ? [V(trou)] : [], tous = [...a, ...t.flat()]; for (const f of THREE.ShapeUtils.triangulateShape(a, t)) tris.push(f.flatMap((i) => [(tous[i].x - CX) / L, (CY - tous[i].y) / L])); }
  return { tris, mat, coul };
}
const LETTRES = couche(LETTRES_AD, M.PLASTIQUE, 0xf6f6f4), T = (x0: number, x1: number, y0: number, bas: number, r: number, mat: number, coul: number) => couche([{ contour: contourTriangle(x0, x1, y0, bas, r) }], mat, coul);
/** Logo actuel : bord chromé cerné de noir, lettres claires ombrées. */
const COUCHES_ACTUEL = [T(-8, 501, 22, 268, 20, M.PLASTIQUE, 0x161615), T(2, 491, 27, 258, 16, M.PLASTIQUE, 0xc9ccd0), T(46, 447, 38, 230, 8, M.PLASTIQUE, 0xcf0510), couche(LETTRES_AD.map(({ contour, trou }) => ({ contour: elargir(contour, 7).map(([x, y]) => [x - 3, y + 3] as const), trou: elargir(trou, -5).map(([x, y]) => [x - 3, y + 3] as const) })), M.PLASTIQUE, 0x161615), LETTRES];
/** Badge BD, d'un quart plus étroit que le triangle : il est aussi plus haut. */
const badge = (l: typeof COUCHES_BD): Couche[] => l.map(({ formes, coul, ombre }) => {
  const tris: number[][] = [], K = 520, e = ombre ? 5 : 0;
  for (const { contour, trous = [] } of formes as readonly Forme[]) { const V = (p: readonly P2[]) => p.map(([a, b]) => new THREE.Vector2(a, b)), a = V(contour), t = trous.map(V), tous = [a, ...t].flat(); for (const f of THREE.ShapeUtils.triangulateShape(a, t)) tris.push(f.flatMap((i) => [(tous[i].x + e) / K, -(tous[i].y + e) / K])); }
  return { tris, mat: M.PLASTIQUE, coul: hex(coul) };
});
const BD_ACTUEL = badge(COUCHES_BD), BD_ANCIEN = badge(COUCHES_ANCIEN_BD), AD_ANCIEN = badge(COUCHES_ANCIEN_AD);
const v = new THREE.Vector3();

/** `ou` : flancs (`d` depuis le bout avant), porte arrière (`x` depuis l'axe, `d` : plan de la tôle) ou capot ; `w` : largeur du logo, m. */
export function logoAd(o: Outils, ancien: boolean, ou: "flancs" | "arriere" | "capot", p: { d?: number; x?: number; y?: number; w: number; piece?: number }) {
  const { so, c, carene } = o.ca, { d = 0, x = 0, y = 0, w, piece = 0 } = p, couches = charte() === "bd" ? (ancien ? BD_ANCIEN : BD_ACTUEL) : ancien ? AD_ANCIEN : COUCHES_ACTUEL;
  for (const s of ou === "flancs" ? [-1, 1] : [1]) couches.forEach(({ tris, mat, coul }, k) => {
    const e = 0.006 + 0.0035 * k, n = ou === "flancs" ? [s, 0, 0] : ou === "arriere" ? [0, 0, 1] : [0, 1, 0];
    // Lu de l'extérieur : la droite du lecteur est l'avant à droite, l'arrière à gauche, la gauche de la voiture vue de face
    const P = (a: number, b: number) => {
      if (ou === "flancs") { const z = c.zAv + d - s * a * w; carene.surFlanc(z, y + b * w, v); return [s * (v.x + e), y + b * w, z]; }
      if (ou === "arriere") return [x + a * w, y + b * w, c.zAv + d + e];
      const z = c.zAv + d + b * w; carene.surDessus(z, Math.abs(a * w), v); return [-a * w, v.y + e, z];
    };
    for (const t of tris) {
      const A = P(t[0], t[1]), B = P(t[2], t[3]), C = P(t[4], t[5]), u = B.map((q, i) => q - A[i]), r = C.map((q, i) => q - A[i]), sens = (u[1] * r[2] - u[2] * r[1]) * n[0] + (u[2] * r[0] - u[0] * r[2]) * n[1] + (u[0] * r[1] - u[1] * r[0]) * n[2], S = (q: number[]) => [...q, ...n, 0, 0, 0];
      so.facette(S(A), S(sens > 0 ? B : C), S(sens > 0 ? C : B), mat, coul, piece);
    }
  });
}
