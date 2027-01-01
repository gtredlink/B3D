// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Musique du menu : douce, dans sa gamme, jamais dense ni aiguë, reproductible avec la même graine. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { composer, hasard, TEMPS } from "../src/audio/musique.ts";

const morceau = (graine: number, n = 64) => { const h = hasard(graine), e = { degre: 2 }; return Array.from({ length: n }, (_, m) => composer(m, e, h)); };
test("musique du menu : notes de la gamme de ré majeur, sans aigu, et peu à la fois", () => {
  for (const g of [1, 7, 99]) for (const [m, l] of morceau(g).entries()) {
    assert.ok(l.length > 0 && l.length <= 15, `mesure ${m} : ${l.length} notes`);
    for (const n of l) { assert.ok([2, 4, 6, 7, 9, 11, 1].includes(n.midi % 12), `note ${n.midi}`); assert.ok(n.midi >= 35 && n.midi <= 81); assert.ok(n.t >= 0 && n.t < TEMPS && n.d > 0); assert.ok(n.force > 0 && n.force <= 0.8); }
  }
});
test("musique du menu : même graine, même morceau ; autre graine, autre mélodie", () => { assert.deepEqual(morceau(7), morceau(7)); assert.notDeepEqual(morceau(7), morceau(8)); });
