// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Halos des feux la nuit : lumière des motos à plat sur la route, halos à la forme des optiques. */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { centres, geoHalos } from "../src/autoMatieres.ts";
import { ModeleMotoUsager } from "../src/modeleMotoUsager.ts";
import { motoParId } from "../src/motos.ts";

test("moto de la circulation penchée : sa lumière reste à plat sur la route", () => {
  const m = new ModeleMotoUsager(motoParId("roadster"), 0x2a5fa8, 0.8, 2.1);
  for (const a of [0, 0.4, -0.7]) {
    m.incliner(a); m.racine.updateMatrixWorld(true); let vus = 0;
    m.racine.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || (o.material as THREE.Material).blending !== THREE.AdditiveBlending) return; const b = new THREE.Box3().setFromObject(o, true); if (b.max.x - b.min.x < 5) return;
      vus++; assert.ok(b.min.y > 0.03 && b.max.y < 0.12, `${a} rad : de ${b.min.y.toFixed(2)} à ${b.max.y.toFixed(2)} m`);
    });
    assert.equal(vus, 1);
  }
});
test("halo d'une optique : plus large que haut pour un bandeau, sans être étiré par un antibrouillard isolé", () => {
  const g = new THREE.BufferGeometry(), pos: number[] = []; for (const s of [-1, 1]) { for (let i = 0; i <= 40; i++) pos.push(s * (0.4 + i * 0.01), 0.7 + (i % 3) * 0.02, -2); for (let i = 0; i < 6; i++) pos.push(s * 0.6, 0.2, -2); }
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); const c = centres(g, -0.04); assert.equal(c.length, 2); assert.ok(c[0].x < 0 && c[1].x > 0);
  for (const q of c) { assert.ok(q.l! > 2 * q.h! && Math.abs(q.y - 0.72) < 0.05, `${q.l} × ${q.h} à ${q.y}`); }
  const b = geoHalos(c, [], null); b.computeBoundingBox(); assert.ok(b.boundingBox!.min.y > 0.4);
});
