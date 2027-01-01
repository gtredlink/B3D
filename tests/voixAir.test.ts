// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { profilPourVehicule } from "../src/audio/moteurDsp.ts";
import { VOITURES } from "../src/voitures.ts";

test("voix : un moteur refroidi par air a plus de grain que le même refroidi par eau, sans changer de note", () => {
  const f = VOITURES.find((v) => v.id === "boxer3_c")!, voix = (architecture: string) => profilPourVehicule(f.id, f.typeSon, "voiture", { ...f, architecture });
  const air = voix(f.architecture), eau = voix(f.architecture.replace(" à air", ""));
  assert.ok(air.grain! > 1.2 * (eau.grain ?? 0.3)); assert.ok(air.claque! > (eau.claque ?? 0) && air.claque! < 0.15, "un cliquetis, pas un diesel");
  assert.equal(air.freqDebut, eau.freqDebut); assert.equal(air.ordres[1], eau.ordres[1]); // même note, l'ordre 3 ; le six à plat à eau a son propre timbre (`boxerEau`)
});
