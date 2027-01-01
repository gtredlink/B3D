// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Ombre légère d'un modèle détaillé (moto, pilote, roue) : les mêmes sommets, reliés par huit fois moins de triangles.
 * Comme rien n'est recopié, l'ombre se plie, s'articule et perd ses pièces avec le modèle, sans calcul de plus.
 */
import * as THREE from "three";
import { OMBRE_SEULE } from "./ombres.ts";

const NOM = "ombre légère";
/** Index allégé : un seul sommet par case de `pas` mètres, par orientation (un tube garde ses deux flancs) et par os. */
export function alleger(geo: THREE.BufferGeometry, pas = 0.12): Uint32Array {
  const p = geo.getAttribute("position"), N = geo.getAttribute("normal"), os = geo.getAttribute("skinIndex"), ix = geo.index?.array, n = p.count, rang = new Uint32Array(n), cases = new Map<string, number>(), somme: number[] = [];
  const axe = (i: number) => { const x = N.getX(i), y = N.getY(i), z = N.getZ(i), a = Math.abs(x), b = Math.abs(y), c = Math.abs(z); return a > b && a > c ? (x > 0 ? 0 : 1) : b > c ? (y > 0 ? 2 : 3) : z > 0 ? 4 : 5; };
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), cle = `${Math.floor(x / pas)},${Math.floor(y / pas)},${Math.floor(z / pas)},${N ? axe(i) : 0},${os ? os.getX(i) : 0}`; let k = cases.get(cle);
    if (k === undefined) { k = cases.size; cases.set(cle, k); somme.push(0, 0, 0, 0); } rang[i] = k; somme[k * 4] += x; somme[k * 4 + 1] += y; somme[k * 4 + 2] += z; somme[k * 4 + 3]++;
  }
  // Représentant : le sommet le plus proche du milieu de la case.
  const elu = new Uint32Array(cases.size), mieux = new Float64Array(cases.size).fill(Infinity);
  for (let i = 0; i < n; i++) { const k = rang[i], m = somme[k * 4 + 3], d = (p.getX(i) - somme[k * 4] / m) ** 2 + (p.getY(i) - somme[k * 4 + 1] / m) ** 2 + (p.getZ(i) - somme[k * 4 + 2] / m) ** 2; if (d < mieux[k]) { mieux[k] = d; elu[k] = i; } }
  const out: number[] = [], vus = new Set<string>(), total = ix ? ix.length : n;
  for (let t = 0; t + 2 < total; t += 3) {
    const [a, b, c] = [0, 1, 2].map((q) => rang[ix ? ix[t + q] : t + q]); if (a === b || b === c || a === c) continue;
    const cle = [a, b, c].sort((u, v) => u - v).join(); if (vus.has(cle)) continue; vus.add(cle); out.push(elu[a], elu[b], elu[c]);
  }
  return new Uint32Array(out);
}

const jumelles = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/** Géométrie d'ombre qui partage les sommets de `g`. */
function jumelle(g: THREE.BufferGeometry, index: THREE.BufferAttribute): THREE.BufferGeometry {
  const deja = jumelles.get(g); if (deja) return deja;
  const j = new THREE.BufferGeometry(); for (const nom of ["position", "skinIndex", "skinWeight"]) { const a = g.getAttribute(nom); if (a) j.setAttribute(nom, a); }
  j.setIndex(index); j.userData.partage = true; if (!g.boundingSphere) g.computeBoundingSphere(); j.boundingSphere = g.boundingSphere;
  g.addEventListener("dispose", () => { jumelles.delete(g); j.dispose(); }); jumelles.set(g, j); return j;
}
const indices = new WeakMap<Uint32Array, THREE.BufferAttribute>();
const jumeau = (m: THREE.Mesh) => m.children.find((o) => o.name === NOM) as THREE.Mesh | undefined;
export const estOmbre = (o: THREE.Object3D) => o.name === NOM;
/** `m` ne porte plus d'ombre ; son double léger, posé sur lui et vu des seules ombres, la porte à sa place. */
export function porterLegere(m: THREE.Mesh, index = alleger(m.geometry)) {
  let a = indices.get(index); if (!a) indices.set(index, (a = new THREE.BufferAttribute(index, 1)));
  const g = jumelle(m.geometry, a), s = m as THREE.SkinnedMesh, o = s.isSkinnedMesh ? new THREE.SkinnedMesh(g, m.material) : new THREE.Mesh(g, m.material);
  if (s.isSkinnedMesh) { (o as THREE.SkinnedMesh).bind(s.skeleton, s.bindMatrix); o.frustumCulled = m.frustumCulled; }
  o.name = NOM; o.castShadow = true; o.layers.set(OMBRE_SEULE); m.castShadow = false; m.add(o);
}
/** À appeler quand la géométrie de `m` vient d'être remplacée par une copie de mêmes sommets. */
export function suivreLegere(m: THREE.Mesh) { const o = jumeau(m); if (o) o.geometry = jumelle(m.geometry, o.geometry.index!); }
