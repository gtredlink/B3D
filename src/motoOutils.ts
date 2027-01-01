// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Outils des portraits de motos : nappes tendues sur quelques points, panneaux découpés dans ces nappes, volumes fermés. */
import * as THREE from "three";
import { Bouche } from "./flammes.ts";
import { ACIER, Forge, NOIRMAT, ORANGE, PLASTIQUE, MIROIR, REFLECTEUR, matiere, type Matiere, type P3, type Section } from "./motoFormes.ts";
import type { OptionsPeau, OutilsMoto, P2, Surface, Volume } from "./motoPortraits.ts";
import { silencieuxLigne } from "./motoSilencieux.ts";
import { glace } from "./motoPieces.ts";

const E = 0.25; // échelle de la plaque mince : évite les écarts de grandeur dans le système
const U = (r2: number) => r2 < 1e-12 ? 0 : r2 * Math.log(r2);

/** Plaque mince (interpolation lisse et sans oscillation) passant par les points donnés. */
export function surface(points: readonly P3[], axe: "x" | "y" | "z" = "x", sens = 1): Surface {
  const lire = (p: P3) => axe === "x" ? [p[2], p[1], p[0]] : axe === "z" ? [p[0], p[1], p[2]] : [p[0], p[2], p[1]];
  const Q = points.map(lire).map(([a, b, h]) => [a / E, b / E, h]), n = Q.length, N = n + 3, M: number[][] = [];
  for (let i = 0; i < n; i++) M.push([...Q.map((q, j) => U((Q[i][0] - q[0]) ** 2 + (Q[i][1] - q[1]) ** 2) + (i === j ? 1e-4 : 0)), 1, Q[i][0], Q[i][1], Q[i][2]]);
  for (let k = 0; k < 3; k++) M.push([...Q.map((q) => k ? q[k - 1] : 1), 0, 0, 0, 0]);
  for (let c = 0; c < N; c++) {
    let p = c; for (let i = c + 1; i < N; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i;
    [M[c], M[p]] = [M[p], M[c]];
    if (Math.abs(M[c][c]) < 1e-12) continue;
    for (let i = 0; i < N; i++) if (i !== c) { const k = M[i][c] / M[c][c]; if (k) for (let j = c; j <= N; j++) M[i][j] -= k * M[c][j]; }
  }
  const w = M.map((l, i) => Math.abs(l[i]) < 1e-12 ? 0 : l[N] / l[i]);
  const h = (a: number, b: number) => { const x = a / E, y = b / E; let s = w[n] + w[n + 1] * x + w[n + 2] * y; for (let i = 0; i < n; i++) s += w[i] * U((x - Q[i][0]) ** 2 + (y - Q[i][1]) ** 2); return s; };
  return { axe, sens, h, n: (a, b) => [(h(a + 0.004, b) - h(a - 0.004, b)) / 0.008, (h(a, b + 0.004) - h(a, b - 0.004)) / 0.008] };
}

/** Contour resserré : segments droits entre angles vifs, courbes là où les points sont marqués 1. `ouvert` : ligne sans retour au départ. */
export function suivre(c: readonly P2[], pas: number, ouvert = false): [number, number][] {
  const n = c.length, r: [number, number][] = [], de = (i: number) => ouvert ? c[Math.min(n - 1, Math.max(0, i))] : c[(i + n) % n];
  for (let i = 0; i < (ouvert ? n - 1 : n); i++) {
    const p = de(i - 1), a = c[i], b = de(i + 1), q = de(i + 2), l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(l / (a[2] || b[2] ? Math.min(pas, 0.025) : pas)));
    const ta = a[2] ? [(b[0] - p[0]) / 2, (b[1] - p[1]) / 2] : [b[0] - a[0], b[1] - a[1]], tb = b[2] ? [(q[0] - a[0]) / 2, (q[1] - a[1]) / 2] : [b[0] - a[0], b[1] - a[1]];
    for (const [t, s] of [[ta, a], [tb, b]] as const) { void s; const lt = Math.hypot(t[0], t[1]); if (lt > l) { t[0] *= l / lt; t[1] *= l / lt; } }
    for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; r.push([0, 1].map((x) => (2 * t3 - 3 * t2 + 1) * (a[x] as number) + (t3 - 2 * t2 + t) * ta[x] + (3 * t2 - 2 * t3) * (b[x] as number) + (t3 - t2) * tb[x]) as [number, number]); }
  }
  if (ouvert) r.push([c[n - 1][0], c[n - 1][1]]);
  return r;
}

type P = [number, number];
/** Écart maximal (m) entre une coque et ses facettes : la maille se resserre dans les arrondis et s'élargit sur les flancs plats. */
const FLECHE = 0.0021;
/** Faut-il recouper cette arête d'une coque ? Oui si la peau s'en écarte, au milieu ou aux quarts. */
function bombe(p: (a: number, b: number) => P3, a: P, b: P, tol: number, max: number) {
  if (Math.hypot(a[0] - b[0], a[1] - b[1]) > max) return true;
  const A = p(...a), B = p(...b);
  return [0.25, 0.5, 0.75].some((t) => { const M = p(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); return Math.hypot(...[0, 1, 2].map((i) => A[i] + (B[i] - A[i]) * t - M[i])) > tol; });
}
/** Contour d'une coque débarrassé des points qui ne changent rien à son tracé. */
function alleger(p: (a: number, b: number) => P3, c: P[], max: number): P[] {
  const r: P[] = [c[0]]; let saute: P[] = [];
  for (let i = 1; i < c.length; i++) {
    const a = r[r.length - 1], b = c[(i + 1) % c.length], A = p(...a), B = p(...b), l = Math.hypot(...[0, 1, 2].map((k) => B[k] - A[k])); saute.push(c[i]);
    if (l < max && saute.every((q) => { const M = p(...q), t = Math.min(1, Math.max(0, [0, 1, 2].reduce((x, k) => x + (M[k] - A[k]) * (B[k] - A[k]), 0) / (l * l || 1))); return Math.hypot(...[0, 1, 2].map((k) => A[k] + (B[k] - A[k]) * t - M[k])) < FLECHE * 0.6; })) continue;
    r.push(c[i]); saute = [];
  }
  return r.length < 3 ? c : r;
}

/** Triangles d'un contour, recoupés jusqu'à ce qu'aucune arête ne dépasse `pas` (la décision ne dépend que de l'arête : pas de fissure). */
function mailler(c: [number, number][], pas: number, trous: [number, number][][] = [], couper = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]) > pas): [number, number][][] {
  const v2 = (l: [number, number][]) => l.map(([a, b]) => new THREE.Vector2(a, b)), tous = [c, ...trous].flat();
  let T = THREE.ShapeUtils.triangulateShape(v2(c), trous.map(v2)).map((t) => t.map((i) => tous[i]));
  for (let tour = 0; tour < 6; tour++) {
    const S: [number, number][][] = []; let coupe = false;
    for (const t of T) {
      const long = t.map((p, i) => couper(p, t[(i + 1) % 3])), nb = long.filter(Boolean).length, mi = (i: number) => [(t[i][0] + t[(i + 1) % 3][0]) / 2, (t[i][1] + t[(i + 1) % 3][1]) / 2] as [number, number];
      if (!nb) { S.push(t); continue; }
      coupe = true;
      if (nb === 3) { const [a, b, d] = [mi(0), mi(1), mi(2)]; S.push([t[0], a, d], [a, t[1], b], [d, b, t[2]], [a, b, d]); }
      else if (nb === 1) { const i = long.indexOf(true), m = mi(i); S.push([t[i], m, t[(i + 2) % 3]], [m, t[(i + 1) % 3], t[(i + 2) % 3]]); }
      else { const i = (long.indexOf(false) + 1) % 3, m = mi(i), q = mi((i + 1) % 3); S.push([t[i], m, t[(i + 2) % 3]], [m, t[(i + 1) % 3], q], [m, q, t[(i + 2) % 3]]); }
    }
    T = S; if (!coupe) break;
  }
  return T;
}

function peau(F: Forge, m: Matiere, contour: readonly P2[], S: Surface, o: OptionsPeau = {}) {
  const pas = o.pas ?? 0.095, d = o.d ?? 0, ep = o.ep ?? (d ? 0 : 0.01), pos: number[] = [], nor: number[] = [], s = S.sens;
  const vers = (a: number, b: number, h: number): P3 => S.axe === "x" ? [h, b, a] : S.axe === "z" ? [a, b, h] : [a, h, b];
  const G = S.p && S.no ? S as Required<Surface> : null, bord = S.bord ?? 0;
  const MAX = 0.14, bord1 = (l: readonly P2[]) => G ? alleger(G.p, suivre(l, pas), MAX) : suivre(l, pas), c = bord1(contour);
  const pt = (a: number, b: number, k = 0): P3 => { if (!G) return vers(a, b, S.h(a, b) + s * k); const p = G.p(a, b), n = G.no(a, b); return [p[0] + n[0] * k, p[1] + n[1] * k, p[2] + n[2] * k]; };
  const no = (a: number, b: number): P3 => { if (G) return G.no(a, b); const [x, y] = S.n(a, b), l = 1 / Math.hypot(x, y, 1); return vers(-x * l * s, -y * l * s, l * s); };
  const A = new THREE.Vector3(), B = new THREE.Vector3(), K = new THREE.Vector3();
  const tri = (P: P3[], N: P3[]) => {
    A.set(P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]); B.set(P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]); K.crossVectors(A, B);
    const ordre = K.x * N[0][0] + K.y * N[0][1] + K.z * N[0][2] < 0 ? [0, 2, 1] : [0, 1, 2];
    for (const i of ordre) { pos.push(...P[i]); nor.push(...N[i]); }
  };
  for (const t of mailler(c, pas, o.trous?.map(bord1), G ? (a, b) => bombe(G.p, a, b, FLECHE, MAX) : undefined)) tri(t.map(([a, b]) => pt(a, b, d)), t.map(([a, b]) => no(a, b)));
  // Épaisseur négative : le panneau est le fond d'une cuvette, ses parois remontent vers la surface. Pas de paroi sur l'axe de la moto, où les deux moitiés se rejoignent.
  if (ep) {
    let aire = 0; c.forEach((p, i) => { const q = c[(i + 1) % c.length]; aire += p[0] * q[1] - q[0] * p[1]; });
    const tour = Math.sign(aire), cle = (p: P2) => p[0].toFixed(5) + p[1].toFixed(5), nus = new Set(o.nus?.flat().map(cle));
    c.forEach((p, i) => {
      const q = c[(i + 1) % c.length]; if (S.axe === "z" && Math.abs(p[0] - bord) + Math.abs(q[0] - bord) < 1e-6 || nus.size && nus.has(cle(p)) && nus.has(cle(q))) return;
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, a = pt(...p, d), b = pt(...q, d), e = pt(...q, d - ep), f = pt(...p, d - ep);
      let n = vers(((q[1] - p[1]) / l) * tour, (-(q[0] - p[0]) / l) * tour, 0);
      if (G) { const u = G.no(...p); A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); K.crossVectors(A, B.set(...u)).multiplyScalar(tour); n = [K.x, K.y, K.z]; }
      tri([a, b, e], [n, n, n]); tri([a, e, f], [n, n, n]);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  F.de(m).ajouter(g);
}

/** Courbe y(z) monotone par morceaux (pas de bosse entre deux points) ; angle vif sauf point marqué 1. */
function courbe(p: readonly P2[]) {
  const n = p.length, pente = (i: number) => (p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0] || 1e-9);
  const m = p.map((_, i) => { if (i === 0) return pente(0); if (i === n - 1) return pente(n - 2); const a = pente(i - 1), b = pente(i); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); });
  return (z: number) => {
    if (z <= p[0][0]) return p[0][1]; if (z >= p[n - 1][0]) return p[n - 1][1];
    let i = 0; while (i < n - 2 && p[i + 1][0] < z) i++;
    const l = p[i + 1][0] - p[i][0], t = (z - p[i][0]) / l, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * l * m[i] + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * l * m[i + 1];
  };
}

function corps(F: Forge, m: Matiere, v: Volume) {
  const h = courbe(v.haut), b = courbe(v.bas), l = courbe(v.large), z0 = Math.max(v.haut[0][0], v.bas[0][0]), z1 = Math.min(v.haut[v.haut.length - 1][0], v.bas[v.bas.length - 1][0]), nb = Math.max(6, Math.ceil((z1 - z0) / (v.pas ?? 0.04))), S: Section[] = [];
  for (let i = 0; i <= nb; i++) { const z = z0 + ((z1 - z0) * (1 - Math.cos((Math.PI * i) / nb)) * 0.35) + ((z1 - z0) * i / nb) * 0.3; S.push([z, Math.min(b(z), h(z) - 0.004), h(z), l(z), v.e ?? 2.8, v.wb ?? 0.8, v.wt ?? 0.75, v.ym ?? 0.5]); }
  F.de(m).coque(S, { n: v.n ?? 20, sub: 1, peindre: undefined, facette: v.peindre ? (_u, _v, x, y, z) => v.peindre!(z, y, Math.abs(x)) : undefined });
}

export interface Prets extends Pick<OutilsMoto, "phareRond" | "clignotant" | "supportPlaque" | "bouchon" | "gardeBoueArriere" | "assise"> {}
/** Trousse remise à un portrait : `F` matière opaque, `V` verres. */
export function outils(F: Forge, V: Forge, G: OutilsMoto["G"], prets: Prets): OutilsMoto {
  return {
    F, V, G, surface, ...prets,
    peau: (m, c, S, o) => peau(F, m, c, S, o),
    verre: (m, c, S, o) => peau(V, m, c, S, { ep: 0, ...o }),
    filet: (m, l, r, S, d = 0.003) => {
      const n = l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], k = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / k, (b[0] - a[0]) / k]; });
      peau(F, m, [...l.map((p, i) => [p[0] + n[i][0] * r, p[1] + n[i][1] * r] as P2), ...l.map((p, i) => [p[0] - n[i][0] * r, p[1] - n[i][1] * r] as P2).reverse()], S, { d, ep: 0 });
    },
    corps: (m, v) => corps(F, m, v),
    sym: (f) => { V.sym(() => F.sym(f)); },
    silencieux: (a, b, r0, r1, coul, o = {}) => {
      if (G.f.echappement) return silencieuxLigne(F, G.f.echappement, a, b, r0, r1);
      const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), l = D.length(), pt = (t: number): P3 => [a[0] + D.x * t, a[1] + D.y * t, a[2] + D.z * t], ex = o.ex;
      F.bouches.push(new Bouche(...b, r1 * 0.6, D));
      F.de(coul).tube([pt(0), pt(0.12), pt(0.5), pt(0.95)], [r0, r1 * 0.94, r1, r1], { n: 18, sub: 3, ex });
      F.de(o.bout ?? NOIRMAT).tube([pt(0.93), pt(1)], [r1 * 1.03, r1 * 0.95], { n: 18, ex });
      F.de(matiere(0x050506, 0.9)).tube([pt(1 + 0.001 / l), pt(1 + 0.002 / l)], r1 * 0.58, { n: 14, ex });
      F.de(ACIER).tube([pt(0.985), pt(1 + 0.004 / l)], [r1 * 0.66, r1 * 0.66], { n: 14, ex, bouts: false });
    },
    couvercle: (m, x, y, z, r, o = {}) => {
      const s = Math.sign(x) || 1, ep = (o.ep ?? 0.03) * s, seg = { seg: 22, p: [x, y, z] as P3, vif: true };
      F.de(o.bord ?? m).tour([[0, r * 1.06], [ep * 0.45, r * 1.06], [ep * 0.5, r * 1.02], [ep * 0.5, r * 0.9]], seg);
      F.de(m).tour([[ep * 0.5, r * 0.92], [ep * 0.85, r * 0.86], [ep, r * 0.74], [ep, r * 0.5], [ep * 0.9, r * 0.47], [ep * 0.9, 0]], seg);
      F.de(ACIER); for (let i = 0; i < (o.vis ?? 8); i++) { const a = (i / (o.vis ?? 8)) * Math.PI * 2 + 0.3; F.barre([x + ep * 0.4, y + Math.cos(a) * r * 0.98, z + Math.sin(a) * r * 0.98], [x + ep * 0.72, y + Math.cos(a) * r * 0.98, z + Math.sin(a) * r * 0.98], 0.0055, 0.0055, 5); }
    },
    retroCarene: (a, b, coul) => {
      F.de(PLASTIQUE).tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.012, (a[2] + b[2]) / 2], b], [0.013, 0.0085, 0.0085], { n: 8, sub: 3, ex: 1.6 });
      F.de(coul).bille(0.06, [b[0] + 0.03, b[1] + 0.005, b[2]], [1.12, 0.52, 0.36], glace(0).rot(0.1), 12).de(MIROIR).bille(0.052, glace(0).devant([b[0] + 0.03, b[1] + 0.005, b[2]], 0.017), [1.12, 0.48, 0.1], glace(0).rot(0.1), 10);
      F.de(ORANGE).galet([0.045, 0.008, 0.008], [b[0] + 0.035, b[1] + 0.002, b[2] - 0.022], [0, 0.15, 0.1], 0.003, 1);
    },
  };
}

