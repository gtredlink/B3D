// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Ombres de la foule : l'ombre proche garde chaque pièce de ceux qui y projettent, la lointaine n'a que des silhouettes. */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { SunLight } from "three/addons/lights/SunLight.js";
import { alea } from "../src/hasard.ts";
import { ModelePietons } from "../src/modelePietons.ts";
import { OMBRE_SEULE, parTuile } from "../src/ombres.ts";
import type { Pieton } from "../src/pietons.ts";
import { tirerTenue } from "../src/pietons.ts";
import { COUCHES, PASSANT, ranger } from "../src/retroviseurs.ts";

const r = alea(11), passant = (x: number, z: number) => ({ actif: true, x, y: 2, z, cap: r() * 6, phase: r() * 6, vit: 1.2, s: 1, sens: 1, pose: "marche", tic: 3, decale: 1, vif: 0.5, geste: "aucun", tete: 0.2, tenue: tirerTenue(r) }) as unknown as Pieton;
const jumeaux = (m: ModelePietons) => m.racine.children.filter((o) => o.layers.isEnabled(OMBRE_SEULE)) as THREE.InstancedMesh[];

test("chaque objet dans sa tuile, les autres selon la règle ordinaire", () => {
  const s = new SunLight(0xffffff, 1), cam = new THREE.PerspectiveCamera(60, 1.7, 0.2, 4000); s.position.set(0.3, 0.8, 0.2); s.updateMatrixWorld(); s.shadow.camera.far = 170; parTuile(s.shadow); cam.updateMatrixWorld(); s.shadow.updateMatrices(s, cam);
  const boite = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)); boite.position.set(0, 0, -20); boite.updateMatrixWorld(); const dans = () => [0, 1].map((i) => s.shadow.getFrustum(i).intersectsObject(boite));
  assert.equal(dans()[0], true); boite.position.z = 5000; boite.updateMatrixWorld(); assert.deepEqual(dans(), [false, false]);
  boite.userData.tuile = 0; assert.deepEqual(dans(), [true, false]); boite.userData.tuile = 1; assert.deepEqual(dans(), [false, true]); assert.ok(s.shadow.camera.layers.isEnabled(OMBRE_SEULE) && s.shadow.camera.layers.isEnabled(0));
});

const compte = (m: ModelePietons, tuile: number) => jumeaux(m).filter((o) => o.userData.tuile === tuile), triangles = (l: THREE.InstancedMesh[]) => l.reduce((n, m) => n + (m.count * (m.geometry.index ?? m.geometry.getAttribute("position")).count) / 3, 0);

test("tout près, l'ombre a chaque pièce du passant ; plus loin, une silhouette bien plus légère, dans une seule tuile", () => {
  const gens = Array.from({ length: 60 }, () => passant((r() - 0.5) * 160, (r() - 0.5) * 160)), lire = (x: number, _y: number, z: number) => { const d = Math.hypot(x, z); return { proche: d < 40, loin: d >= 40, d }; }, dans = (R: number) => gens.filter((p) => Math.hypot(p.x, p.z) < R), fins = dans(14), pres = dans(40);
  const tri = new ModelePietons(80, true), seul = new ModelePietons(80), tous = new ModelePietons(80); tri.suivre(gens, 1, false, undefined, { lire }); seul.suivre(fins, 1); tous.suivre(gens, 1);
  assert.ok(fins.length > 0 && pres.length > fins.length); const portent = (m: ModelePietons) => (m.racine.children as THREE.InstancedMesh[]).filter((o) => o.castShadow), teinte = (o: THREE.InstancedMesh) => Boolean(o.geometry.getAttribute("teinteB")), pieces = compte(tri, 0).filter(teinte), attendus = portent(seul);
  assert.equal(pieces.length, attendus.length); assert.ok(portent(tri).every((m) => m.layers.isEnabled(OMBRE_SEULE)));
  pieces.forEach((m, i) => { assert.equal(m.count, attendus[i].count); assert.deepEqual(m.instanceMatrix.array.slice(0, m.count * 16), attendus[i].instanceMatrix.array.slice(0, m.count * 16)); });
  const plats = (t: number) => compte(tri, t).filter((o) => !teinte(o)); assert.equal(plats(0)[0].count, pres.length - fins.length); assert.equal(plats(1)[0].count, 60 - pres.length); assert.equal(plats(1)[1].count, (60 - pres.length) * 8);
  const avant = triangles(portent(tous)) / 60, apres = triangles(plats(1)) / (60 - pres.length); console.log(`ombre d'un passant : ${avant | 0} triangles, silhouette ${apres | 0}`); assert.ok(apres < avant / 5 && apres < 280);
});

test("hors de l'image, l'ombre reste ; la silhouette a la taille et les appuis du passant", () => {
  const p = passant(0, 0), M = new THREE.Matrix4(), boite = (l: THREE.InstancedMesh[]) => { const b = new THREE.Box3(), v = new THREE.Vector3(); for (const o of l) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); const P = o.geometry.getAttribute("position"); for (let k = 0; k < P.count; k++) b.expandByPoint(v.fromBufferAttribute(P, k).applyMatrix4(M)); } return b; };
  const lire = { lire: () => ({ proche: false, loin: true, d: 60 }) }, vrai = new ModelePietons(4), vu = new ModelePietons(4, true), cache = new ModelePietons(4, true); vrai.suivre([p], 0); vu.suivre([p], 0, false, undefined, lire); cache.suivre([p], 0, false, { proche: 40, voit: (_x, _z, _r, pres) => pres === undefined }, lire);
  const B = boite((vrai.racine.children as THREE.InstancedMesh[]).filter((o) => o.castShadow));
  for (const m of [vu, cache]) { const S = boite(compte(m, 1)); for (const k of ["x", "y", "z"] as const) assert.ok(Math.abs(B.min[k] - S.min[k]) < 0.17 && Math.abs(B.max[k] - S.max[k]) < 0.17, `${k} : ${B.min[k]} ${S.min[k]} ${B.max[k]} ${S.max[k]}`); }
  assert.ok((cache.racine.children as THREE.InstancedMesh[]).every((o) => o.count === 0 || o.layers.isEnabled(OMBRE_SEULE)), "derrière la caméra, seule l'ombre est dessinée");
});
test("lumière à tuiles : elle projette le décor, les petits détails (passants, mobilier) et ce qui n'existe qu'en ombre", () => {
  const l = new THREE.DirectionalLight(); parTuile(l.shadow); for (const c of [0, ...COUCHES, OMBRE_SEULE]) assert.ok(l.shadow.camera.layers.isEnabled(c), `calque ${c}`);
  const m = new ModelePietons(2, true); ranger(m.racine, PASSANT); const porte = (o: THREE.Object3D) => o.layers.test(l.shadow.camera.layers); let n = 0; m.racine.traverse((o) => { if (o.castShadow) { n++; assert.ok(porte(o), o.name); } }); assert.ok(n > 0);
});
