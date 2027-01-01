// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Volume d'ombre d'un véhicule : une coque fermée de quelques centaines de triangles, tendue sur des coupes mesurées dans la vraie géométrie.
 * Elle porte l'ombre à la place de la tôle, des vitres et de l'habitacle : l'ombre au sol est pleine par construction, et cent fois moins chère.
 * Aucune cote n'est saisie : une voiture, un bus ou une carcasse pliée passent par le même calcul.
 */
import * as THREE from "three";
import { demanderVolume } from "./filTole.ts";
import { OMBRE_SEULE } from "./ombres.ts";

/** Retrait sous la tôle, pour que le volume ne l'assombrisse jamais (m) ; plus grand quand elle est froissée. */
const RETRAIT = 0.02, RETRAIT_PLIE = 0.07;
/** Hauteurs relatives d'une coupe, du bas au haut. */
const NIVEAUX = [0, 0.06, 0.17, 0.42, 0.66, 0.87, 1];
/** Hauteur du niveau `j`. Bas de caisse : à la même hauteur sur un bus que sur une auto. */
const niveau = (j: number, bas: number, haut: number) => bas + NIVEAUX[j] * (j === 1 || j === 2 ? Math.min(1.5, haut - bas) : haut - bas);
const J = NIVEAUX.length, MESURES = 64, COUPES = 16;
/** Écart toléré entre la coque et les coupes mesurées avant d'en garder une de plus (m). */
const TOLERANCE = 0.015;
/** Ce qui dépasse la coque d'autant reçoit sa propre boîte : rétroviseur, aileron, galerie. */
const SAILLIE = 0.12;

/** Coupe en travers : à chaque niveau, hauteur, bord gauche et bord droit ; `creux` : dessus le plus bas entre les flancs (habitacle ouvert). */
interface Coupe { z: number; y: Float64Array; g: Float64Array; d: Float64Array; creux: number }
/** Sous cette hauteur, un sommet est rangé hors de vue (pièce perdue, vitre brisée : `Froisseur.cacher`). */
const CACHE = -5;

/** Triangles à la suite, en coordonnées du repère du volume ; copie, que le second fil peut emporter. */
export function relever(mailles: readonly { geo: THREE.BufferGeometry; matrice?: THREE.Matrix4 }[]): Float32Array {
  let n = 0; for (const { geo } of mailles) n += (geo.index ?? geo.getAttribute("position")).count; const t = new Float32Array(n * 3), v = new THREE.Vector3(); let k = 0;
  for (const { geo, matrice } of mailles) {
    const p = geo.getAttribute("position"), a = p.array as Float32Array, ix = geo.index?.array, d = k;
    if (!ix) { t.set(a.length === p.count * 3 ? a : a.subarray(0, p.count * 3), k); k += p.count * 3; } else for (let i = 0; i < ix.length; i++, k += 3) { const s = ix[i] * 3; t[k] = a[s]; t[k + 1] = a[s + 1]; t[k + 2] = a[s + 2]; }
    if (matrice) for (let i = d; i < k; i += 3) { v.fromArray(t, i).applyMatrix4(matrice); v.toArray(t, i); }
  }
  return t;
}
/** Ôte les triangles rangés hors de vue. */
function garder(t: Float32Array): Float32Array {
  let k = 0; for (let i = 0; i < t.length; i += 9) { if (t[i + 1] < CACHE || t[i + 4] < CACHE || t[i + 7] < CACHE) continue; if (k !== i) t.copyWithin(k, i, i + 9); k += 9; } return t.subarray(0, k);
}

/** Segments de chaque plan de coupe : x1, y1, x2, y2. */
function trancher(t: Float32Array, z0: number, pas: number): number[][] {
  const S: number[][] = Array.from({ length: MESURES }, () => []);
  for (let i = 0; i < t.length; i += 9) {
    const za = t[i + 2], zb = t[i + 5], zc = t[i + 8], k0 = Math.max(0, Math.ceil((Math.min(za, zb, zc) - z0) / pas)), k1 = Math.min(MESURES - 1, Math.floor((Math.max(za, zb, zc) - z0) / pas));
    for (let k = k0; k <= k1; k++) {
      const z = z0 + k * pas, l = S[k]; let n = 0;
      for (let e = 0; e < 3 && n < 2; e++) { const a = i + e * 3, b = i + ((e + 1) % 3) * 3, u = t[a + 2] - z, w = t[b + 2] - z; if (u < 0 === w < 0) continue; const f = u / (u - w); l.push(t[a] + (t[b] - t[a]) * f, t[a + 1] + (t[b + 1] - t[a + 1]) * f); n++; }
      if (n === 1) l.length -= 2;
    }
  }
  return S;
}

function mesurer(l: readonly number[], z: number): Coupe | null {
  let bas = Infinity, haut = -Infinity, gauche = Infinity, droite = -Infinity;
  for (let i = 0; i < l.length; i += 2) { bas = Math.min(bas, l[i + 1]); haut = Math.max(haut, l[i + 1]); gauche = Math.min(gauche, l[i]); droite = Math.max(droite, l[i]); }
  if (!(haut - bas > 0.03)) return null;
  const y = new Float64Array(J), g = new Float64Array(J).fill(Infinity), d = new Float64Array(J).fill(-Infinity), dessus = new Float64Array(7).fill(-Infinity);
  for (let j = 0; j < J; j++) {
    y[j] = niveau(j, bas, haut); const h = j === 0 ? bas + 0.02 : j === J - 1 ? haut - Math.min(0.03, (haut - bas) * 0.1) : y[j];
    for (let i = 0; i < l.length; i += 4) { const a = l[i + 1] - h, b = l[i + 3] - h; if (a > 0 === b > 0) continue; const x = l[i] + ((l[i + 2] - l[i]) * a) / (a - b); if (x < g[j]) g[j] = x; if (x > d[j]) d[j] = x; }
  }
  for (let j = 0; j < J; j++) if (g[j] > d[j]) { const k = j > 0 && g[j - 1] <= d[j - 1] ? j - 1 : NIVEAUX.findIndex((_, q) => g[q] <= d[q]); if (k < 0) return null; g[j] = g[k]; d[j] = d[k]; }
  for (let c = 0; c < 7; c++) { const x = (gauche + droite) / 2 + ((c - 3) / 3) * 0.62 * ((droite - gauche) / 2); for (let i = 0; i < l.length; i += 4) { const a = l[i] - x, b = l[i + 2] - x; if (a > 0 === b > 0) continue; dessus[c] = Math.max(dessus[c], l[i + 1] + ((l[i + 3] - l[i + 1]) * a) / (a - b)); } }
  return { z, y, g, d, creux: Math.max(bas, Math.min(...dessus)) };
}

const interpoler = (A: Coupe, B: Coupe, z: number): Coupe => { const f = B.z > A.z ? (z - A.z) / (B.z - A.z) : 0, m = (a: Float64Array, b: Float64Array) => a.map((v, i) => v + (b[i] - v) * f); return { z, y: m(A.y, B.y), g: m(A.g, B.g), d: m(A.d, B.d), creux: A.creux + (B.creux - A.creux) * f }; };
const ecart = (a: Coupe, b: Coupe) => { let m = 0; for (let j = 0; j < J; j++) m = Math.max(m, Math.abs(a.g[j] - b.g[j]), Math.abs(a.d[j] - b.d[j]), Math.abs(a.y[j] - b.y[j])); return m; };

/** Efface d'une suite de coupes ce qui ne tient que sur une courte longueur (rétroviseur, antenne). */
function lisser(l: Coupe[]) {
  const o = l.map((c) => ({ g: c.g.slice(), d: c.d.slice(), h: c.y[J - 1], b: c.y[0] })), R = 3;
  l.forEach((c, i) => {
    const a = o.slice(Math.max(0, i - R), i), b = o.slice(i + 1, i + 1 + R); if (!a.length || !b.length) return;
    // Ouverture morphologique : la saillie doit durer pour compter.
    const borner = (v: number, f: (q: (typeof o)[number]) => number) => Math.min(v, Math.max(Math.min(...a.map(f)), Math.min(...b.map(f)), Math.min(...o.slice(Math.max(0, i - 1), i + 2).map(f))) + 0.02);
    for (let j = 0; j < J; j++) { c.d[j] = borner(c.d[j], (q) => q.d[j]); c.g[j] = -borner(-c.g[j], (q) => -q.g[j]); }
    const haut = borner(c.y[J - 1], (q) => q.h), bas = c.y[0]; for (let j = 0; j < J; j++) c.y[j] = niveau(j, bas, haut);
  });
}
/** Referme les passages de roue, que la roue et l'aile remplissent : ce qui se creuse sur moins de `ARCHE` mètres entre deux flancs pleins. */
const ARCHE = 1;
function refermer(l: Coupe[], pas: number) {
  const R = Math.round(ARCHE / pas), fermer = (v: number[]) => v.map((x, i) => Math.max(x, Math.min(Math.max(...v.slice(Math.max(0, i - R), i + 1)), Math.max(...v.slice(i, i + R + 1)))));
  const bas = fermer(l.map((c) => -c.y[0])); l.forEach((c, i) => { const haut = c.y[J - 1]; for (let j = 0; j < J; j++) c.y[j] = niveau(j, -bas[i], haut); });
  for (let j = 0; j < 4; j++) { const d = fermer(l.map((c) => c.d[j])), g = fermer(l.map((c) => -c.g[j])); l.forEach((c, i) => { c.d[j] = d[i]; c.g[j] = -g[i]; }); }
}
/** Garde les coupes qui portent la forme, la plus utile d'abord. */
function choisir(l: readonly Coupe[]): Coupe[] {
  const pris = [0, l.length - 1];
  while (pris.length < COUPES) {
    let pire = TOLERANCE, ou = -1;
    for (let s = 0; s < pris.length - 1; s++) for (let i = pris[s] + 1; i < pris[s + 1]; i++) { const e = ecart(l[i], interpoler(l[pris[s]], l[pris[s + 1]], l[i].z)); if (e > pire) { pire = e; ou = i; } }
    if (ou < 0) break; pris.push(ou); pris.sort((a, b) => a - b);
  }
  return pris.map((i) => l[i]);
}

/** Anneau d'une coupe : la droite de bas en haut, puis la gauche de haut en bas. */
const anneau = (c: Coupe, r: number): [number, number][] => { const e = Math.min(r, (c.y[J - 1] - c.y[0]) * 0.3), Y = (j: number) => Math.min(c.y[J - 1] - e, Math.max(c.y[0] + e, c.y[j])); return [...NIVEAUX.map((_, j): [number, number] => [c.d[j] - Math.min(r, (c.d[j] - c.g[j]) * 0.3), Y(j)]), ...NIVEAUX.map((_, k): [number, number] => { const j = J - 1 - k; return [c.g[j] + Math.min(r, (c.d[j] - c.g[j]) * 0.3), Y(j)]; })]; };
/** Tend une coque fermée sur des anneaux ; `envers` : tournée vers l'intérieur. */
function tendre(pos: number[], A: { z: number; p: [number, number][] }[], envers = false) {
  const face = (a: number[], b: number[], c: number[]) => (envers ? pos.push(...a, ...c, ...b) : pos.push(...a, ...b, ...c)), en = (i: number, k: number) => { const { z, p } = A[i], q = p[k % p.length]; return [q[0], q[1], z]; }, n = A[0].p.length;
  for (let i = 0; i < A.length - 1; i++) for (let k = 0; k < n; k++) { const a = en(i, k), b = en(i, k + 1), c = en(i + 1, k), d = en(i + 1, k + 1); face(a, c, b); face(b, c, d); }
  for (let k = 1; k < n - 1; k++) { face(en(0, 0), en(0, k), en(0, k + 1)); const f = A.length - 1; face(en(f, 0), en(f, k + 1), en(f, k)); }
}
const BOITE = [[0, 4, 6, 0, 6, 2], [1, 3, 7, 1, 7, 5], [0, 1, 5, 0, 5, 4], [2, 6, 7, 2, 7, 3], [0, 2, 3, 0, 3, 1], [4, 5, 7, 4, 7, 6]].flat();
const boite = (pos: number[], b: THREE.Box3) => { for (const i of BOITE) pos.push(i & 4 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 1 ? b.max.z : b.min.z); };

/** Morceaux qui dépassent de la coque, regroupés de proche en proche. */
function saillies(t: Float32Array, C: readonly Coupe[]): THREE.Box3[] {
  const L = 0.12, cases = new Map<string, THREE.Box3>(), v = new THREE.Vector3(); let k = 0;
  for (let i = 0; i < t.length; i += 3) {
    const x = t[i], y = t[i + 1], z = t[i + 2]; while (k > 0 && z < C[k].z) k--; while (k < C.length - 2 && z > C[k + 1].z) k++;
    const A = C[k], B = C[k + 1], f = Math.min(1, Math.max(0, (z - A.z) / (B.z - A.z || 1))), m = (a: Float64Array, b: Float64Array, j: number) => a[j] + (b[j] - a[j]) * f, bas = m(A.y, B.y, 0), haut = m(A.y, B.y, J - 1); if (y < bas) continue;
    let j = 0; while (j < J - 2 && y > m(A.y, B.y, j + 1)) j++; const y0 = m(A.y, B.y, j), w = Math.min(1, (y - y0) / (m(A.y, B.y, j + 1) - y0 || 1)), d = m(A.d, B.d, j) * (1 - w) + m(A.d, B.d, j + 1) * w, g = m(A.g, B.g, j) * (1 - w) + m(A.g, B.g, j + 1) * w;
    if (y - haut < SAILLIE && x - d < SAILLIE && g - x < SAILLIE) continue;
    const cle = `${Math.floor(x / L)},${Math.floor(y / L)},${Math.floor(z / L)}`, b = cases.get(cle) ?? new THREE.Box3(); cases.set(cle, b.expandByPoint(v.set(x, y, z)));
  }
  const amas: THREE.Box3[][] = [];
  while (cases.size) {
    const [cle, b] = cases.entries().next().value!, l = [b], pile = [cle]; cases.delete(cle);
    while (pile.length) { const [a, c, e] = pile.pop()!.split(",").map(Number); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let q = -1; q < 2; q++) { const k2 = `${a + i},${c + j},${e + q}`, o = cases.get(k2); if (o) { l.push(o); cases.delete(k2); pile.push(k2); } } }
    amas.push(l);
  }
  // Un amas creux (arête de toit, tour d'aile) se coupe en deux jusqu'à ce que sa boîte soit remplie.
  const out: THREE.Box3[] = [], n = (v: number) => Math.max(1, Math.round(v / L)), aire = (b: THREE.Box3) => { const s = b.getSize(v); return s.x * s.y + s.y * s.z + s.x * s.z; };
  while (amas.length) {
    const l = amas.pop()!, b = l.reduce((q, o) => q.union(o), new THREE.Box3()), s = b.getSize(new THREE.Vector3()); if (aire(b) < 0.012) continue;
    if (l.length < 3 || l.length > 0.55 * (n(s.x) * n(s.y) + n(s.y) * n(s.z) + n(s.x) * n(s.z))) { out.push(b); continue; }
    const axe = s.x > s.y && s.x > s.z ? "x" : s.y > s.z ? "y" : "z", m = b.getCenter(new THREE.Vector3())[axe], g = l.filter((o) => o.min[axe] + o.max[axe] < 2 * m), d = l.filter((o) => o.min[axe] + o.max[axe] >= 2 * m); if (g.length && d.length) amas.push(g, d); else out.push(b);
  }
  return out.sort((a, b) => aire(b) - aire(a)).slice(0, 8);
}

/** Cylindre d'axe x fermé, pour une roue. */
function cylindre(pos: number[], x: number, y: number, z: number, r: number, l: number, n = 14) {
  const p = (k: number, c: number) => { const a = (k / n) * Math.PI * 2; return [x + (c * l) / 2, y + Math.cos(a) * r, z + Math.sin(a) * r]; };
  for (let k = 0; k < n; k++) { pos.push(...p(k, -1), ...p(k + 1, -1), ...p(k, 1), ...p(k, 1), ...p(k + 1, -1), ...p(k + 1, 1)); if (k > 0 && k < n - 1) pos.push(...p(0, 1), ...p(k, 1), ...p(k + 1, 1), ...p(0, -1), ...p(k + 1, -1), ...p(k, -1)); }
}

export interface RoueOmbre { x: number; y: number; z: number; r: number; l: number }
export interface Volume { pos: Float32Array; dehors: number }
/**
 * Le volume, dans le repère des sources. Deux coques : le dehors, dont seul l'envers projette (la tôle au soleil reste nette), et un dedans plus
 * petit et retourné, qui garde l'habitacle à l'ombre sous un toit. `dehors` : sommets de la première, seule utile assis dans la voiture.
 */
export function tracerVolume(sommets: Float32Array, roues: readonly RoueOmbre[] = [], plie = false): Volume {
  const retrait = plie ? RETRAIT_PLIE : RETRAIT;
  const t = garder(sommets), pos: number[] = []; let z0 = Infinity, z1 = -Infinity; for (let i = 2; i < t.length; i += 3) { z0 = Math.min(z0, t[i]); z1 = Math.max(z1, t[i]); }
  const pas = (z1 - z0 - 0.02) / (MESURES - 1), l = pas > 0 ? trancher(t, z0 + 0.01, pas).map((s, k) => mesurer(s, z0 + 0.01 + k * pas)).filter((c): c is Coupe => c !== null) : []; let dehors = 0;
  if (l.length > 3) {
    lisser(l); refermer(l, pas); const C = choisir(l), F = C.map((c, i) => ({ ...c, z: c.z + (i === 0 ? retrait : i === C.length - 1 ? -retrait : 0) }));
    tendre(pos, F.map((c) => ({ z: c.z, p: anneau(c, retrait) }))); for (const b of saillies(t, C)) boite(pos, b); for (const r of roues) cylindre(pos, r.x, r.y, r.z, r.r, r.l); dehors = pos.length / 3;
    // Dedans : trois niveaux, sous le dessus le plus bas de chaque coupe et de ses voisines.
    const R = 0.09, D = F.map((c, i) => { const haut = Math.min(c.creux, F[Math.max(0, i - 1)].creux, F[Math.min(F.length - 1, i + 1)].creux) - R, bas = c.y[0] + R, a = (h: number) => { let j = 0; while (j < J - 2 && h > c.y[j + 1]) j++; const w = Math.min(1, Math.max(0, (h - c.y[j]) / (c.y[j + 1] - c.y[j] || 1))); return [c.g[j] + (c.g[j + 1] - c.g[j]) * w + R, c.d[j] + (c.d[j + 1] - c.d[j]) * w - R]; }, N = [bas, (bas + haut) / 2, haut].map((h) => ({ h, x: a(h) })); return haut - bas > 0.1 && N.every((q) => q.x[1] - q.x[0] > 0.2) ? { z: c.z, p: [...N.map((q): [number, number] => [q.x[1], q.h]), ...[...N].reverse().map((q): [number, number] => [q.x[0], q.h])] } : null; });
    let suite: { z: number; p: [number, number][] }[] = []; const clore = () => { if (suite.length > 1) { suite[0].z += R; suite.at(-1)!.z -= R; if (suite.at(-1)!.z > suite[0].z) tendre(pos, suite, true); } suite = []; };
    for (const d of D) if (d) suite.push(d); else clore(); clore();
  } else for (const r of roues) { cylindre(pos, r.x, r.y, r.z, r.r, r.l); dehors = pos.length / 3; }
  return { pos: new Float32Array(pos), dehors };
}

export function geometrieVolume({ pos, dehors }: Volume): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.userData.dehors = dehors; g.computeBoundingSphere(); return g; }
/** Disque plein d'une roue, à poser sur elle. */
export const volumeRoue = (r: number, l: number) => { const pos: number[] = []; cylindre(pos, 0, 0, 0, r, l, 20); return geometrieVolume({ pos: new Float32Array(pos), dehors: pos.length / 3 }); };
/** Volume d'un véhicule neuf, calculé sur place. */
export const volumeOmbre = (mailles: Parameters<typeof relever>[0], roues?: readonly RoueOmbre[]) => geometrieVolume(tracerVolume(relever(mailles), roues));

/** Ne sert qu'à l'ombre : on n'en retient que les faces à l'opposé du soleil. */
const MATIERE = new THREE.MeshBasicMaterial({ side: THREE.FrontSide, shadowSide: THREE.BackSide });
/** Maillage d'un volume, vu des seules ombres portées. */
export function mailleOmbre(g: THREE.BufferGeometry): THREE.Mesh { const m = new THREE.Mesh(g, MATIERE); m.name = "volume d'ombre"; m.castShadow = true; m.layers.set(OMBRE_SEULE); return m; }

/** Ombre d'un véhicule qui peut se plier et perdre des pièces : le volume est mesuré à nouveau, dans le second fil, chaque fois que la tôle a pris sa forme. */
export class OmbrePleine {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly maille: THREE.Mesh;
  private neuf: THREE.BufferGeometry; private vu = 0; private attente = false; private assis = false;
  private sources: () => readonly THREE.Mesh[]; private roues?: () => readonly RoueOmbre[];
  /** `neuf` : volume de la caisse intacte ; `sources` et `roues` : ce qui porte l'ombre, dans le repère du parent de `maille`. */
  constructor(neuf: THREE.BufferGeometry, sources: () => readonly THREE.Mesh[], roues?: () => readonly RoueOmbre[]) { this.neuf = neuf; this.sources = sources; this.roues = roues; this.maille = mailleOmbre(neuf); }
  /** À chaque image : ne fait rien tant que la tôle n'a pas changé. */
  suivre(t: { version: number; calme: boolean; neuve: boolean }) {
    if (t.version === this.vu || this.attente || !t.calme) return; this.vu = t.version;
    if (t.neuve) { this.poser(this.neuf); return; }
    const parent = this.maille.parent!; parent.updateWorldMatrix(true, true); const inv = parent.matrixWorld.clone().invert(), id = new THREE.Matrix4();
    const sommets = relever(this.sources().map((m) => { const M = inv.clone().multiply(m.matrixWorld); return { geo: m.geometry, matrice: M.elements.every((v, i) => Math.abs(v - id.elements[i]) < 1e-6) ? undefined : M }; })), roues = this.roues?.();
    this.attente = true; demanderVolume(sommets, roues, (v) => { this.attente = false; this.poser(geometrieVolume(v)); });
  }
  private poser(g: THREE.BufferGeometry) { const a = this.maille.geometry; if (a === g) return; this.maille.geometry = g; if (a !== this.neuf) a.dispose(); this.cadrer(); }
  /** Assis dans la voiture, la tôle porte elle-même son ombre dans l'habitacle : seul le dehors du volume sert encore, pour l'ombre au sol. */
  asseoir(oui: boolean) { if (oui !== this.assis) { this.assis = oui; this.cadrer(); } }
  private cadrer() { const g = this.maille.geometry; if (this.neuf.userData.partage) return; g.setDrawRange(0, this.assis ? (g.userData.dehors as number) : Infinity); }
}
