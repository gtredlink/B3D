// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { anomaliesFiche } from "../outils/fiches.ts";
import { MOTOS } from "../src/motos.ts";
import { VOITURES } from "../src/voitures.ts";

test("fiches : chiffres, boîte, moteur et cotes de chaque véhicule se tiennent (voir outils/fiches.ts)", () => {
  const fautes = [...MOTOS, ...VOITURES].flatMap((f) => anomaliesFiche(f).map((a) => `${f.id} : ${a}`));
  assert.deepEqual(fautes, []);
});
