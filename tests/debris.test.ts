// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { MOTOS } from "../src/motos.ts";
import { SystemeDebris } from "../src/debris.ts";
import type { Corps } from "../src/physique/collisions.ts";

const plat = () => 0;
const auto = (vz: number): Corps => ({ x: 0, z: 0, cap: 0, vx: 0, vz, w: 0, m: 1400, I: 2200, dl: 0.9, dL: 2.1 });
/** Pose une pièce devant la voiture, puis roule dessus pendant deux secondes. */
function rouler(nom: string, genre: "plat" | "roue", vz: number) {
  const d = new SystemeDebris(new THREE.Scene()), o = new THREE.Object3D(); o.position.set(0.2, 0.2, -12);
  d.projeterPiece(o, 0, 0, 0, 0.1, genre, nom);
  for (let i = 0; i < 240; i++) d.avancer(1 / 60, plat);
  const k = auto(vz), z0 = o.position.z; let vn = 0;
  for (let i = 0; i < 120; i++) { k.z += k.vz / 60; k.x += k.vx / 60; vn = Math.max(vn, d.heurter(k, 0)?.vn ?? 0); d.avancer(1 / 60, plat); }
  return { k, vn, deplace: z0 - o.position.z, y: o.position.y };
}

test("débris : la voiture pousse une pièce au sol et y laisse un élan proportionné à la masse", () => {
  const aile = rouler("aile", "plat", -15), roue = rouler("roue", "roue", -15), moteur = rouler("moteur", "plat", -15);
  for (const r of [aile, roue, moteur]) { assert.ok(r.vn > 8, `choc ${r.vn}`); assert.ok(r.deplace > 3, `déplacée de ${r.deplace} m`); assert.ok(r.y > -0.2 && r.y < 3); }
  const perte = (r: typeof aile) => 15 + r.k.vz;
  assert.ok(perte(aile) < 0.6, `une aile freine de ${perte(aile)}`);
  assert.ok(perte(moteur) > perte(aile) * 3 && perte(moteur) < 6, `un moteur freine de ${perte(moteur)}`);
});

test("débris : une pièce reste au moins une minute et demie, sans heurter la caisse qui vient de la perdre", () => {
  const d = new SystemeDebris(new THREE.Scene()), o = new THREE.Object3D(), scene = o; scene.position.set(0, 0.5, 0);
  d.projeterPiece(o, 0, 0, 0, 0.1);
  assert.equal(d.heurter(auto(-20), 0), null);
  for (let i = 0; i < 85 * 30; i++) d.avancer(1 / 30, plat);
  assert.ok(o.parent, "encore là après 85 s");
  for (let i = 0; i < 40 * 30; i++) d.avancer(1 / 30, plat);
  assert.equal(o.parent, null);
});

test("motos : identifiants uniques", () => assert.equal(new Set(MOTOS.map((m) => m.id)).size, MOTOS.length));
