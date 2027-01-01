// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { allumes, CompteurNumerique, septBarres, type PlanNumerique } from "../src/compteurNumerique.ts";

const s = (n: number) => Array.from({ length: n }, (_, i) => ({ x: i, y: 0, l: 1, h: 1, a: 0, c: 0xffffff }));
const plan: PlanNumerique = { z: 0, tours: 9000, regime: s(27), chiffres: [0, 1, 2].map((k) => septBarres(k, 0, 1, 0xffffff)), carburant: s(6) };

test("compteur numérique : le barregraphe suit le régime, la vitesse s'écrit sans zéros devant, la jauge suit le réservoir", () => {
  const regime = (t: number) => allumes(plan, t, 0, 0).filter((i) => i < 27).length, chiffres = (v: number) => allumes(plan, 0, v, 0).filter((i) => i >= 27 && i < 48).length, plein = (p: number) => allumes(plan, 0, 0, p).filter((i) => i >= 48).length;
  assert.deepEqual([0, 3000, 9000, 9400].map(regime), [0, 9, 27, 27]);
  assert.deepEqual([0, 8, 88, 111, 240].map(chiffres), [6, 7, 14, 6, 5 + 4 + 6]);
  assert.deepEqual([0, 0.5, 1].map(plein), [0, 3, 6]);
});
test("compteur numérique : la vitesse se rafraîchit dix fois par seconde, pas à chaque image", () => {
  const c = new CompteurNumerique(plan), n = () => c.mesh.geometry.drawRange.count; c.suivre(0, 8, 0, 1); const a = n(); c.suivre(0, 1, 0, 1.05); assert.equal(n(), a); c.suivre(0, 1, 0, 1.2); assert.equal(n(), 2 * 6);
});
