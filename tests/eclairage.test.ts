// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { eclairement, eclaireurs } from "../src/eclairage.ts";
import { PRIX_ENERGIE, prixEnergie, type Station } from "../src/stations.ts";
import { VOITURES } from "../src/voitures.ts";

test("de nuit, un usager qui suit ou qui croise éclaire le joueur ; un usager dépassé, éloigné ou aux feux cassés, non", () => {
  const suit = { x: 0, z: 12, cap: 0, dL: 2 }, croise = { x: -3.5, z: -20, cap: Math.PI, dL: 2 }, devant = { x: 0, z: -12, cap: 0, dL: 2 }, loin = { x: 0, z: 90, cap: 0, dL: 2 };
  assert.ok(eclairement(suit, 0, 0) > 0.9 && eclairement(croise, 0, 0) > 0.9);
  assert.equal(eclairement(devant, 0, 0), 0); assert.equal(eclairement(loin, 0, 0), 0);
  // Croisement : l'éclairage monte puis s'éteint sans saut.
  let avant = eclairement({ ...croise, z: -70 }, 0, 0);
  for (let z = -70; z < 10; z += 0.5) { const e = eclairement({ ...croise, z }, 0, 0); assert.ok(Math.abs(e - avant) < 0.4, `saut à ${z}`); avant = e; }
  assert.equal(avant, 0);
  assert.deepEqual(eclaireurs([suit, croise, devant, loin], 0, 0, 2, (o) => o !== croise).map((e) => e.o), [suit]);
});

test("énergie : prix français de l'essence, du gazole et du kWh public selon le véhicule", () => {
  const s: Station = { id: "s", nom: "s", x: 0, z: 0, cap: 0, prixEssence: PRIX_ENERGIE.essence };
  const prix = (id: string) => { const f = VOITURES.find((v) => v.id === id)!; return prixEnergie({ electrique: Boolean(f.electrique), genre: "voiture", fiche: f }, s); };
  assert.equal(prix("plaid"), PRIX_ENERGIE.kWh); assert.equal(prix("taxi_diesel"), PRIX_ENERGIE.gazole); assert.equal(prix("gti7"), PRIX_ENERGIE.essence);
});
