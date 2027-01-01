// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { suivante } from "../src/audio/froissement.ts";
import { cleChoc, D_AVANCE, fabriquerBruit, plusProche } from "../src/audio/reserveChocs.ts";

test("réserve de chocs : le calcul entier donne la même suite que le reste exact", () => { let g = 12345; for (let k = 0; k < 20_000; k++) { const n = (g * 16807) % 2147483647; assert.equal(suivante(g), n); g = n; } });
test("réserve de chocs : chaque demande d'avance se fabrique, sans doublon ni silence", () => {
  assert.equal(new Set(D_AVANCE).size, D_AVANCE.length);
  for (const c of ["verre", "cloc:0", "cloc:1", cleChoc("voiture", 0, false, false)]) { assert.ok(D_AVANCE.includes(c)); const l = fabriquerBruit(12_000, c); assert.ok(l.length >= 3); for (const [a, b] of l) assert.ok(a.length === b.length && a.some((x) => Math.abs(x) > 0.02) && a.every(Number.isFinite), c); }
});
test("réserve de chocs : en attendant le bruit exact, le plus proche déjà prêt", () => {
  const p = [cleChoc("mur", 2, false, false), cleChoc("voiture", 0, false, false), cleChoc("vegetation", 2, false, false), "verre", "cloc:0"];
  assert.equal(plusProche(cleChoc("voiture", 2, true, false), p), p[1]); assert.equal(plusProche(cleChoc("poteau", 2, false, false), p), p[0]); assert.equal(plusProche("cloc:1", p), null); assert.equal(plusProche(cleChoc("mur", 1, false, false), []), null);
});
