// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { carnetNeuf, effets, lireCarnet, rouler } from "../src/usure.ts";
import { direVoyant, voyantsDe } from "../src/pannes.ts";

const calme = { frein: 0, regime: 0.3, glisse: 0, secousses: 0 };
test("pression : 0,05 bar perdu en 500 km, voyant vers 5 000 km, usure un quart plus rapide à 0,5 bar", () => {
  const c = carnetNeuf(); rouler(c, 500_000, "voiture", 1, calme); assert.ok(Math.abs(c.degonfle! - 0.05) < 0.002, String(c.degonfle));
  assert.deepEqual(voyantsDe(c, [], false), []); rouler(c, 4_800_000, "voiture", 1, calme); assert.deepEqual(voyantsDe(c, [], false), ["pneus"]); assert.match(direVoyant(c, "pneus"), /sous-gonflés/);
  const use = (d: number) => { const q = carnetNeuf(); q.degonfle = d; rouler(q, 1000, "voiture", 1, calme); return q.use.pneus; }; assert.ok(Math.abs(use(0.5) / use(0) - 1.25) < 0.01);
  const a = effets(c).adherence, vieux = carnetNeuf(); assert.ok(a < 1 && a > 0.94, String(a)); vieux.use.pneus = 0.9; rouler(vieux, 500_000, "voiture", 1, calme); assert.ok(vieux.degonfle! > 0.055 && vieux.degonfle! < 0.065);
  rouler(c, 1e9, "voiture", 1, calme); assert.equal(c.degonfle, 1); assert.equal(lireCarnet({ ...c, degonfle: 7 }).degonfle, 1); assert.equal(lireCarnet({ km: 10 }).degonfle, undefined);
});
