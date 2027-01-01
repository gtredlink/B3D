// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Dégâts gardés d'une session à l'autre : ni réparation gratuite, ni sauvegarde abîmée qui casse la partie. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { creerDegats, garderDegats, reprendreDegats } from "../src/degats.ts";
import { lireCarnet } from "../src/usure.ts";

test("dégâts : enregistrés dans le carnet, ils reviennent tels quels", () => {
  const d = creerDegats(); assert.equal(garderDegats(d), undefined);
  Object.assign(d, { total: 0.6, avant: 0.8, moteurCasse: true, feuxCasses: 3, tiers: 400 }); d.roues[1] = 1; d.vitres.pareBrise = 2 as never;
  const lu = lireCarnet(JSON.parse(JSON.stringify({ ...lireCarnet({}), abime: garderDegats(d) }))), e = creerDegats(); reprendreDegats(e, lu.abime);
  assert.deepEqual({ ...e, tiers: 0 }, { ...d, tiers: 0 });
});
test("dégâts : une sauvegarde abîmée ou absente vaut « intact »", () => {
  for (const x of [undefined, null, 4, "x", { total: "a", roues: null, vitres: [] }, { avant: NaN }]) { const e = creerDegats(); reprendreDegats(e, x); assert.equal(garderDegats(e), undefined); }
});
