// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { blessure, equivalentChoc, gMoyen, risques } from "../src/blessures.ts";
import { subie } from "../src/airbags.ts";
import { gravite } from "../src/secoursReels.ts";

const kmh = (v: number) => v / 3.6;
test("blessures : repères publiés, 10 % de blessés graves à 112 km/h de rapprochement entre voitures, 48 à moto, 44 à vélo", () => {
  // À 65 ans, l'âge de ces repères ; notre conducteur en a 40, il encaisse un peu mieux.
  const de = (qui: "voiture" | "moto" | "velo", v: number) => risques(kmh(v), qui).grave;
  assert.ok(de("voiture", 56) > 0.04 && de("voiture", 56) < 0.11); assert.ok(de("moto", 48) > 0.07 && de("moto", 48) < 0.11); assert.ok(de("velo", 44) > 0.02 && de("velo", 44) < 0.11);
});
test("blessures : plus on perd de vitesse, pire c'est ; le côté du conducteur est le plus exposé, l'arrière le moins", () => {
  for (const q of ["voiture", "moto", "velo"] as const) for (let v = 1; v < 50; v++) assert.ok(risques(v + 1, q).grave > risques(v, q).grave);
  const a = (nx: number, nz: number) => equivalentChoc(kmh(40), nx, nz);
  assert.ok(a(1, 0) > a(-1, 0) && a(-1, 0) > a(0, 1) * 0.99 && a(0, 1) > a(0, -1)); assert.ok(a(0.7, 0.7) > a(0, 1) && a(0.7, 0.7) < a(1, 0));
});
test("blessures : même choc, la citadine souffre et le camion non", () => {
  const vn = kmh(90); assert.equal(blessure(equivalentChoc(subie(vn, 1000, 15000), 0, 1), "voiture"), "grave"); assert.equal(blessure(equivalentChoc(subie(vn, 15000, 1000), 0, 1), "voiture"), "indemne");
  assert.equal(blessure(kmh(12), "moto"), "legere"); assert.equal(blessure(kmh(60), "moto"), "grave"); assert.equal(blessure(kmh(30), "voiture"), "legere"); assert.equal(Math.round(gMoyen(kmh(50))), 14);
});
test("blessures : l'état du conducteur appelle les secours, la tôle la dépanneuse", () => {
  const e = { choc: 20, immobile: true, renverse: false, deuxRoues: false, travers: 0 };
  assert.equal(gravite({ ...e, blessure: "legere" }), "moyen"); assert.equal(gravite({ ...e, choc: 10, blessure: "serieuse" }), "lourd"); assert.equal(gravite({ ...e, choc: 3, immobile: false, blessure: "indemne" }), "leger"); assert.equal(gravite(e), "lourd");
});
