// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Raccord entre la tête de fourche et le flanc des motos carénées : une seule peau, sans marche, ni panneau flottant, ni jour. */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { MOTOS } from "../src/motos.ts";
import { ModeleMoto } from "../src/modeleMoto.ts";
import { coque, type FormeCoque } from "../src/motoCoque.ts";

const CARENEES = ["busard", "fulmar800", "hobereau", "gypaete", "pelerin", "circaete", "aspic", "daytona", "hayase700", "hayase900", "supersport600", "sportive", "cormoran750", "albatros1100", "tiercelet650", "tiercelet650_24", "gt", "cuiniao675r", "kongque450r", "burle_cr", "burle_gn"];
const FORME: FormeCoque = { axe: [[0.6, -0.85], [0.8, -0.9], [1, -0.75]], flanc: [[0.14, 0.7, -0.75], [0.2, 0.8, -0.6], [0.18, 0.95, -0.55], [0.22, 0.6, -0.3], [0.2, 0.4, -0.1]], L: 0.2, v: 0.2 };

test("coque de carénage : le nez et le flanc sont la même surface, sans marche ni pli à la jonction", () => {
  const C = coque(FORME);
  for (let y = 0.66; y < 0.96; y += 0.05) {
    assert.ok(Math.abs(C.p(C.bord, y)[0]) < 1e-6, "la coque commence dans l'axe");
    let a = C.p(C.bord, y), n = C.no(C.bord + 0.002, y);
    for (let s = C.bord + 0.004; s < -0.3; s += 0.004) {
      const b = C.p(s, y), m = C.no(s, y);
      assert.ok(Math.hypot(b[0] - a[0], b[2] - a[2]) < 0.02, `marche à ${s.toFixed(3)}, ${y}`);
      assert.ok(n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > 0.9, `pli à ${s.toFixed(3)}, ${y}`);
      a = b; n = m;
    }
  }
  // Un même point décrit de face puis de profil tombe au même endroit.
  const q = C.p(C.bord + 0.05, 0.8), f = C.face([[q[0], 0.8], [0.02, 0.7], [0.02, 0.8]])[0], g = C.profil([[q[2], 0.8], [-0.7, 0.7], [-0.7, 0.8]])[0];
  for (const [s, y] of [f, g]) assert.ok(new THREE.Vector3(...C.p(s, y)).distanceTo(new THREE.Vector3(...q)) < 0.001);
});

/**
 * Longueur de peau continue : parmi les morceaux d'un seul tenant (triangles soudés par leurs sommets) qui partent de l'axe du nez,
 * celui qui va le plus loin sur le flanc. Deux panneaux posés bord à bord ou l'un sur l'autre font deux morceaux.
 */
export function continuite(m: ModeleMoto) {
  m.racine.updateMatrixWorld(true);
  const caisse = (m as unknown as { caisse: THREE.Object3D }).caisse, inv = caisse.matrixWorld.clone().invert(), M = new THREE.Matrix4(), v = new THREE.Vector3();
  let loin = -Infinity;
  caisse.traverse((o) => {
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined; if (!g || ((o as THREE.Mesh).material as THREE.Material).transparent) return;
    const p = g.getAttribute("position") as THREE.BufferAttribute, ix = g.index, cle = new Map<string, number>(), P: THREE.Vector3[] = [], pere: number[] = [];
    const chef = (i: number): number => { while (pere[i] !== i) i = pere[i] = pere[pere[i]]; return i; };
    M.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0, n = ix ? ix.count : p.count; i < n; i += 3) {
      const t = [0, 1, 2].map((k) => { v.fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(M); const c = `${Math.round(v.x * 5000)},${Math.round(v.y * 5000)},${Math.round(v.z * 5000)}`; let j = cle.get(c); if (j === undefined) { j = P.length; cle.set(c, j); P.push(v.clone()); pere.push(j); } return j; });
      pere[chef(t[1])] = chef(t[0]); pere[chef(t[2])] = chef(t[0]);
    }
    const nez = new Set<number>(), bout = new Map<number, number>();
    P.forEach((q, i) => { const c = chef(i); if (Math.abs(q.x) < 0.003 && q.z < -0.7 && q.y > 0.6) nez.add(c); if (q.x > 0.12) bout.set(c, Math.max(bout.get(c) ?? -Infinity, q.z)); });
    for (const c of nez) loin = Math.max(loin, bout.get(c) ?? -Infinity);
  });
  return loin;
}

test("carénages : la tête de fourche et le flanc sont d'un seul tenant, de l'axe du nez jusqu'au moteur", () => {
  const fautes: string[] = [];
  for (const id of CARENEES) {
    const f = MOTOS.find((x) => x.id === id)!; assert.ok(f, id);
    const m = new ModeleMoto(f), z = continuite(m); m.dispose();
    if (process.env.VOIR) console.log(id, z.toFixed(3));
    if (z < -0.2) fautes.push(`${id} : la peau du nez s'arrête à ${z.toFixed(2)} m`);
  }
  assert.deepEqual(fautes, []);
});
