// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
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
