import assert from "node:assert/strict";
import { test } from "node:test";
import { anomaliesFiche } from "../outils/fiches.ts";
import { MOTOS } from "../src/motos.ts";
import { VOITURES } from "../src/voitures.ts";

test("fiches : chiffres, boîte, moteur et cotes de chaque véhicule se tiennent (voir outils/fiches.ts)", () => {
  const fautes = [...MOTOS, ...VOITURES].flatMap((f) => anomaliesFiche(f).map((a) => `${f.id} : ${a}`));
  assert.deepEqual(fautes, []);
});
