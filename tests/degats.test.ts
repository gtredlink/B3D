import assert from "node:assert/strict";
import { test } from "node:test";
import { appliquerImpactDegats, creerDegats, reparerDegats } from "../src/degats.ts";

test("un choc coupe les feux du véhicule, un frottement de parking non, la réparation les rend", async () => {
  const { CircuitFeux } = await import("../src/autoMatieres.ts"), e = creerDegats();
  appliquerImpactDegats(e, 0, -2, 3, false); assert.equal(e.feuxCoupes, false);
  appliquerImpactDegats(e, 0, 2, 8, false); assert.equal(e.feuxCoupes, true);
  reparerDegats(e); assert.equal(e.feuxCoupes, false);
  const c = new CircuitFeux(); assert.ok(c.allume(100)); c.couper(100); assert.ok(!c.allume(800) && !c.allume(9e5)); c.retablir(); assert.ok(c.allume(900));
});

test("une moto n'éclate qu'au-dessus de 160 km/h encaissés", () => {
  const sous = appliquerImpactDegats(creerDegats(), 0, -1, 155 / 3.6, true), sur = appliquerImpactDegats(creerDegats(), 0, -1, 162 / 3.6, true);
  assert.equal(sous.pulverise, false); assert.equal(sur.pulverise, true);
});
