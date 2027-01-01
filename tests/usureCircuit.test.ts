// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Échelle d'usure selon le mode et le lieu, et prix du tour. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { prixTour } from "../src/journeeCircuit.ts";
import { usureEnVigueur } from "../src/usure.ts";

test("usure : réaliste en bac à sable, choix du joueur sur route, dix fois au plus sur circuit", () => {
  for (const circuit of [false, true]) assert.equal(usureEnVigueur("x500", false, circuit), 1);
  assert.equal(usureEnVigueur("x50", true, false), 50); assert.equal(usureEnVigueur("x50", true, true), 10); assert.equal(usureEnVigueur("x1", true, true), 1); assert.equal(usureEnVigueur("aucun", true, true), 0);
});
test("péage : 30 € du lundi au jeudi, 40 € du vendredi au dimanche", () => {
  assert.deepEqual([4, 5, 6, 7, 8, 9, 10].map((j) => prixTour(new Date(2027, 0, j))), [30, 30, 30, 30, 40, 40, 40]);
});
