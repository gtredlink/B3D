// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { placerOmbreSol, rayonCouronne, semerOmbresSol } from "../src/ombres.ts";

test("ombre d'arbre : au pied, à la taille de la couronne et couchée sur la pente", () => {
  const r = rayonCouronne(new THREE.ConeGeometry(1.5, 4, 32).translate(0.2, 2, 0)); assert.ok(Math.abs(r - 1.7) < 0.02);
  const pente = 0.4, m = placerOmbreSol(10, 5, -3, r, -pente, 0), p = new THREE.Vector3();
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    p.set(x, 0, z).applyMatrix4(m);
    const audessus = p.y - (5 + (p.x - 10) * pente); assert.ok(audessus > 0.03 && audessus < 0.12, `${audessus}`);
    assert.ok(Math.abs(p.distanceTo(new THREE.Vector3(10, 5, -3)) - r) < 0.03);
  }
  const im = semerOmbresSol([m, m]); assert.equal(im.count, 2); assert.ok(!im.castShadow && im.boundingSphere!.radius > 1);
});
