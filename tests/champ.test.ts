// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Champ de la caméra : rien de ce qui est à l'image n'est jamais donné pour invisible. */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { Champ } from "../src/champ.ts";
import { alea } from "../src/hasard.ts";

test("un point à l'image est toujours dans le champ, et le champ écarte vraiment ce qui est derrière", () => {
  const r = alea(5), c = new Champ(), f = new THREE.Frustum(), m = new THREE.Matrix4(), cam = new THREE.PerspectiveCamera(62, 1.78, 0.1, 4000), s = new THREE.Sphere(); let vus = 0, ecartes = 0, total = 0;
  for (let k = 0; k < 300; k++) {
    cam.fov = 40 + r() * 60; cam.aspect = 0.5 + r() * 1.8; cam.updateProjectionMatrix();
    cam.position.set(r() * 900, 40 + r() * 30, r() * 900); cam.rotation.set((r() - 0.5) * 1.4, r() * 6.28, (r() - 0.5) * 0.9, "YXZ"); cam.updateMatrixWorld(true);
    c.regler(cam, cam.position.x, cam.position.z); f.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (let i = 0; i < 120; i++) {
      s.center.set(cam.position.x + (r() - 0.5) * 900, r() * 120, cam.position.z + (r() - 0.5) * 900); s.radius = 1 + r() * 8; const v = c.voit(s.center.x, s.center.z, s.radius); total++;
      // Le rejet de three.js, plan par plan, garde des sphères proches des coins : on ne juge que les centres vus.
      if (f.containsPoint(s.center)) { vus++; assert.ok(v, `vu mais écarté, essai ${k}`); }
      if (!v) ecartes++;
    }
  }
  assert.ok(vus > 1000 && ecartes > total * 0.3, `${vus} vus, ${ecartes} écartés sur ${total}`);
});
test("autour du joueur, rien n'est écarté : ombres et rétroviseurs", () => {
  const c = new Champ(), cam = new THREE.PerspectiveCamera(60, 1.7, 0.1, 1000); cam.position.set(0, 3, 6); cam.updateMatrixWorld(true); c.regler(cam, 0, 0);
  assert.ok(c.voit(0, 30, 1)); assert.ok(!c.voit(0, 80, 1)); assert.ok(c.voit(0, -300, 1));
});
