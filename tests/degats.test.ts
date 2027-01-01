// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { appliquerImpactDegats, BLOC_TOUCHE, creerDegats, reparerDegats } from "../src/degats.ts";
import { voyantsDe } from "../src/pannes.ts";
import { carnetNeuf } from "../src/usure.ts";
import { userParChoc } from "../src/usureChoc.ts";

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

test("petits chocs de face : jamais de voyant moteur, de ratés ni de perte de puissance ; un gros choc, si", () => {
  for (const genre of ["voiture", "moto"] as const) for (const electrique of [false, true]) for (const kmh of [8, 15, 22, 30, 34]) for (let k = 0; k < 40; k++) {
    const e = creerDegats(), c = carnetNeuf(); c.use.revision = 0.99;
    for (let j = 0; j < 10; j++) { const r = appliquerImpactDegats(e, 0.1, -2, kmh / 3.6, genre === "moto"); assert.ok(!r.moteurCasse, `${genre} ${kmh} km/h, choc ${j + 1}`); userParChoc(c, genre, { vn: kmh / 3.6, x: 0.1, z: -2, demiLongueur: 2.1 }, electrique); }
    assert.equal(e.bloc, 0); assert.equal(c.use.revision, 0.99); assert.ok(!voyantsDe(c, [], electrique, e.moteurCasse || e.bloc > BLOC_TOUCHE).includes("moteur"));
  }
  const e = creerDegats(); appliquerImpactDegats(e, 0, -2, 72 / 3.6, false); assert.ok(e.bloc > BLOC_TOUCHE && !e.moteurCasse); appliquerImpactDegats(e, 0, -2, 90 / 3.6, false); assert.ok(e.moteurCasse); reparerDegats(e); assert.equal(e.bloc, 0);
});

test("clé d'entretien : jamais allumée par un choc, toujours par un entretien dû ; un pare-chocs protège les trains à petite allure", () => {
  for (const [z, x] of [[-2.1, 0], [2.1, 0], [-1.3, 0.9], [0, 0.9]]) for (const kmh of [10, 18, 30, 60]) for (const genre of ["voiture", "moto"] as const) {
    const c = carnetNeuf(); c.use.revision = 0.7; for (let k = 0; k < 6; k++) userParChoc(c, genre, { vn: kmh / 3.6, x, z, demiLongueur: 2.1 }); assert.ok(!voyantsDe(c, [], false).includes("entretien"), `${genre} ${kmh} km/h ${z}`);
    if (genre === "voiture" && Math.abs(z) > 2 && kmh < 20) assert.equal(c.choc, undefined);
  }
  const c = carnetNeuf(); c.use.revision = 0.95; userParChoc(c, "voiture", { vn: 12, x: 0, z: -2.1, demiLongueur: 2.1 }); assert.ok(c.use.suspension > 1); assert.ok(voyantsDe(c, [], false).includes("entretien"));
});
