// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Raccourcis du rendu : mêmes matrices que three.js, mêmes dessins, sans le travail inutile. */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { alea } from "../src/hasard.ts";
import { placerTout } from "../src/placement.ts";
import { dedoubler, deuxFaces, variante } from "../src/variantes.ts";

test("matrices : identiques à celles de three.js, objets cachés, déplacés ou changés de parent compris", () => {
  const r = alea(11), scene = new THREE.Scene(), tous: THREE.Object3D[] = [scene];
  for (let i = 0; i < 160; i++) { const o = i % 3 ? new THREE.Mesh() : new THREE.Group(); tous[Math.floor(r() * tous.length)].add(o); tous.push(o); o.position.set(r() * 9, r() * 9, r() * 9); if (i % 17 === 0) { o.matrixAutoUpdate = false; o.updateMatrix(); } }
  const descend = (a: THREE.Object3D, b: THREE.Object3D) => { for (let p: THREE.Object3D | null = b; p; p = p.parent) if (p === a) return true; return false; };
  for (let k = 0; k < 120; k++) {
    for (let n = 0; n < 12; n++) {
      const o = tous[1 + Math.floor(r() * (tous.length - 1))], q = r();
      if (q < 0.35) { o.position.x += r(); if (!o.matrixAutoUpdate) o.updateMatrix(); } else if (q < 0.5) o.rotation.y = r() * 6; else if (q < 0.6) o.scale.setScalar(0.5 + r()); else if (q < 0.85) o.visible = !o.visible; else { const p = tous[Math.floor(r() * tous.length)]; if (!descend(o, p)) p.add(o); }
    }
    placerTout(scene);
    const vus: [THREE.Object3D, number[]][] = []; scene.traverseVisible((o) => { vus.push([o, o.matrixWorld.toArray()]); });
    const copie = (o: THREE.Object3D, m: THREE.Matrix4): void => { if (!o.visible) return; const w = new THREE.Matrix4().multiplyMatrices(m, o.matrixAutoUpdate ? new THREE.Matrix4().compose(o.position, o.quaternion, o.scale) : o.matrix); attendu.set(o, w.toArray()); for (const c of o.children) copie(c, w); };
    const attendu = new Map<THREE.Object3D, number[]>(); copie(scene, new THREE.Matrix4());
    for (const [o, m] of vus) m.forEach((x, i) => assert.ok(Math.abs(x - attendu.get(o)![i]) < 1e-9, `image ${k}`));
  }
});
test("un décor immobile n'est plus recalculé, même après avoir été caché", () => {
  const scene = new THREE.Scene(), g = new THREE.Group(), m = new THREE.Mesh(); scene.add(g); g.add(m); placerTout(scene);
  let n = 0; const f = m.updateMatrix.bind(m); m.updateMatrix = () => { n++; f(); };
  placerTout(scene); g.visible = false; placerTout(scene); g.visible = true; placerTout(scene); assert.equal(n, 0);
  g.visible = false; g.position.x = 5; placerTout(scene); g.visible = true; placerTout(scene); assert.equal(m.matrixWorld.elements[12], 5);
});
test("vitres : le dos puis la face, sans changer de version ; objets répétés : leur propre matière d'ombre", () => {
  const faits: { m: THREE.Material; side: number; v: number }[] = [], gl = { renderBufferDirect: (_c: unknown, _s: unknown, _g: unknown, m: THREE.Material) => { faits.push({ m, side: m.side, v: m.version }); } } as unknown as THREE.WebGLRenderer; dedoubler(gl);
  const v = deuxFaces(new THREE.MeshStandardMaterial({ transparent: true, side: THREE.DoubleSide })), o = new THREE.Mesh(), dire = (m: THREE.Material, q: THREE.Object3D) => gl.renderBufferDirect(null!, null!, o.geometry, m, q, null!);
  dire(v, o); dire(v, o); assert.deepEqual(faits.map((f) => f.side), [THREE.BackSide, THREE.FrontSide, THREE.BackSide, THREE.FrontSide]); assert.equal(new Set(faits.map((f) => f.m)).size, 2); assert.ok(faits.every((f) => f.v === v.version));
  v.opacity = 0.3; assert.equal(variante(v, "dos").opacity, 0.3); assert.ok(v.clone().userData.deuxFaces);
  faits.length = 0; const d = new THREE.MeshDepthMaterial(), a = new THREE.InstancedMesh(o.geometry, v, 2), b = new THREE.InstancedMesh(o.geometry, v, 2); b.setColorAt(0, new THREE.Color());
  for (const q of [o, a, b, a]) dire(d, q); assert.equal(new Set(faits.map((f) => f.m)).size, 3); assert.equal(faits[0].m, d); assert.equal(faits[1].m, faits[3].m);
});
