import assert from "node:assert/strict";
import { test } from "node:test";
import { profilPourVehicule } from "../src/audio/moteurDsp.ts";
import { VOITURES } from "../src/voitures.ts";

test("voix : un moteur refroidi par air a plus de grain que le même refroidi par eau, sans changer de note", () => {
  const f = VOITURES.find((v) => v.id === "boxer3_c")!, voix = (architecture: string) => profilPourVehicule(f.id, f.typeSon, "voiture", { ...f, architecture });
  const air = voix(f.architecture), eau = voix(f.architecture.replace(" à air", ""));
  assert.ok(air.grain! > 1.2 * (eau.grain ?? 0.3)); assert.ok(air.claque! > (eau.claque ?? 0) && air.claque! < 0.15, "un cliquetis, pas un diesel");
  assert.equal(air.freqDebut, eau.freqDebut); assert.equal(air.cutoffMax, eau.cutoffMax);
});
