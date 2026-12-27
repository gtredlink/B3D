import assert from "node:assert/strict";
import { test } from "node:test";
import { appliquerImpactDegats, creerDegats, reparerDegats } from "../src/degats.ts";

test("feux : seul le coin touché s'éteint, un accrochage de parking n'éteint rien, la réparation rend tout", async () => {
  const { CircuitFeux, vestirFeux } = await import("../src/autoMatieres.ts"), THREE = await import("three"), e = creerDegats();
  appliquerImpactDegats(e, 0, -2, 3, false); assert.equal(e.feuxCasses, 0);
  appliquerImpactDegats(e, -0.7, -2.05, 8, false); assert.equal(e.feuxCasses, 1, "avant gauche seul");
  appliquerImpactDegats(e, 0.9, 0.1, 12, false); assert.equal(e.feuxCasses, 1, "un choc dans la portière n'éteint aucun feu");
  appliquerImpactDegats(e, 0, 2.1, 8, false); assert.equal(e.feuxCasses, 13, "choc arrière central : les deux feux arrière");
  reparerDegats(e); assert.equal(e.feuxCasses, 0);
  appliquerImpactDegats(e, 0, -1, 8, true); assert.equal(e.feuxCasses, 3, "moto : le phare, pas le feu arrière");
  const c = new CircuitFeux(); assert.equal(c.vivants(100), 15); c.casser(1, 100); assert.equal(c.vivants(800), 14); assert.equal(c.vivants(9e5), 14); c.casser(8, 9e5); assert.equal(c.vivants(9.1e5), 6); c.retablir(); assert.equal(c.vivants(900), 15);
  // Quatre optiques dans un seul maillage : chacune prend sa matière, sans perdre un triangle.
  const p: number[] = []; for (const [x, z] of [[-1, -2], [1, -2], [-1, 2], [1, 2]]) p.push(x, 0, z, x + 0.1, 0, z, x, 0.1, z);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  const vif = new THREE.MeshBasicMaterial(), mort = new THREE.MeshBasicMaterial(), m = new THREE.Mesh(g, vif);
  vestirFeux(m, 14, vif, mort);
  assert.deepEqual(m.material, [mort, vif, vif, vif]); assert.deepEqual(g.groups.map((q) => [q.start, q.count, q.materialIndex]), [[0, 3, 0], [3, 3, 1], [6, 3, 2], [9, 3, 3]]);
  vestirFeux(m, 15, vif, mort); assert.equal(m.material, vif);
});

test("une moto n'éclate qu'au-dessus de 160 km/h encaissés", () => {
  const sous = appliquerImpactDegats(creerDegats(), 0, -1, 155 / 3.6, true), sur = appliquerImpactDegats(creerDegats(), 0, -1, 162 / 3.6, true);
  assert.equal(sous.pulverise, false); assert.equal(sur.pulverise, true);
});
