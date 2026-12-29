import test from "node:test";
import assert from "node:assert/strict";
import { VOITURES } from "../src/voitures.ts";
import { interieurDe } from "../src/interieurs.ts";
import { fautesPoste } from "../outils/cadrans.ts";

test("postes de conduite : cadrans séparés et dégagés, pas de faces confondues ni de jour sous le pare-brise", () => {
  const fautes = VOITURES.flatMap((f) => fautesPoste(f).map((x) => `${f.id} : ${x}`));
  assert.deepEqual(fautes, []);
});

test("cadrans imbriqués : seulement là où c'est déclaré", () => {
  const imbriques = VOITURES.filter((f) => !f.secours && interieurDe({ id: f.id, carrosserie: f.visuel.carrosserie }, { electrique: Boolean(f.electrique), meplat: false }, 0).imbrique).map((f) => f.id);
  assert.deepEqual(imbriques, ["gt3rs"]);
});
