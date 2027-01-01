// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Plantes des tuiles réunies en quelques maillages (`semis.ts`) : aucune perdue, aucune en double, ombres selon l'éloignement. */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { Semis, type TuilePlantee } from "../src/carte/semis.ts";

const geo = new THREE.BufferGeometry(), mat = new THREE.MeshBasicMaterial();
const creer = () => new Semis(2, (_e, max) => { const im = new THREE.InstancedMesh(geo, mat, max); im.castShadow = true; return im; });
const tuile = (x: number, z: number, n: number, marque: number): TuilePlantee => { const t = new Float32Array(n * 16); for (let i = 0; i < n; i++) new THREE.Matrix4().makeTranslation(marque, i, 0).toArray(t, i * 16); return { plants: [t, t], groupe: new THREE.Group(), x, z, arbres: true }; };
const lire = (s: Semis) => (s.groupe.children as THREE.InstancedMesh[]).filter((m) => m.visible).map((m) => ({ ombre: m.castShadow, tuile: m.userData.tuile as number | undefined, n: m.count, marques: Array.from({ length: m.count }, (_, i) => m.instanceMatrix.array[i * 16 + 12]) }));

test("chaque plante visible est dessinée une fois, avec les ombres de sa distance", () => {
  const s = creer(), l = [tuile(0, 0, 50, 1), tuile(300, 0, 40, 2), tuile(900, 0, 70, 3), tuile(0, 100, 30, 4)]; s.suivre(l, 0, 0);
  const v = lire(s), par = (o: boolean, t?: number) => v.filter((m) => m.ombre === o && m.tuile === t);
  assert.equal(v.reduce((a, m) => a + m.n, 0), 2 * 190); assert.deepEqual(par(true, 1).map((m) => m.n), [40]); assert.deepEqual(par(false).map((m) => m.n), [70]);
  assert.deepEqual([...new Set(par(true).flatMap((m) => m.marques))].sort(), [1, 2, 3, 4]); // la nappe au sol n'a pas de bandes
});
test("tuile cachée ou trop loin pour ses arbres : retirée ; revenue : reprise ; rien n'est recopié si rien ne change", () => {
  const s = creer(), l = [tuile(0, 0, 200, 1), tuile(50, 0, 10, 2)]; s.suivre(l, 0, 0); l[0].groupe.visible = false; s.suivre(l, 0, 0);
  assert.ok(lire(s).every((m) => m.n === 10 && m.marques.every((k) => k === 2)));
  const im = s.groupe.children.find((m) => m.visible) as THREE.InstancedMesh, version = im.instanceMatrix.version; s.suivre(l, 5, 5); assert.equal(im.instanceMatrix.version, version);
  l[0].groupe.visible = true; l[1].arbres = false; s.suivre(l, 0, 0); assert.ok(lire(s).every((m) => m.n === 200));
});
