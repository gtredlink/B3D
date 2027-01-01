// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Adhérence commune d'une partie à plusieurs : imposée, bornée, et rendue à l'identique. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { GOMME_COMMUNE, lireGomme, VerrouGomme } from "../src/multi/gomme.ts";
import { type Aides, GRIP, NIVEAUX } from "../src/physique/aides.ts";

test("partie neuve : Réaliste pour tous ; le réglage de chacun revient en la quittant", () => {
  assert.equal(GOMME_COMMUNE, 1.2); const v = new VerrouGomme(), a: Aides = { ...NIVEAUX.arcade.aides }, mienne = a.adherence;
  v.suivre(a, GOMME_COMMUNE); assert.equal(a.adherence, NIVEAUX.sport.aides.adherence); assert.equal(v.propre(a), mienne); assert.ok(v.bloquee); assert.equal(a.rattrapage, NIVEAUX.arcade.aides.rattrapage, "les aides restent à chacun");
  v.suivre(a, 1); assert.equal(a.adherence, GRIP, "l'hôte change pour tous"); v.suivre(a, undefined); assert.equal(a.adherence, mienne); assert.ok(!v.bloquee);
});
test("niveau d'aide changé pendant la partie : la gomme commune tient, le nouveau réglage attend la sortie, même s'il vaut la gomme commune", () => {
  for (const n of ["route", "sport"]) { const v = new VerrouGomme(), a: Aides = { ...NIVEAUX.arcade.aides }; v.suivre(a, 1.2); v.choisir(a, NIVEAUX[n].aides.adherence); v.suivre(a, 1.2); assert.equal(a.adherence, 1.2 * GRIP); v.suivre(a, undefined); assert.equal(a.adherence, NIVEAUX[n].aides.adherence); }
});
test("valeur reçue d'un autre : bornée, ou ignorée", () => { assert.equal(lireGomme(50), 2); assert.equal(lireGomme(-3), 0.8); for (const x of ["1", NaN, null, undefined]) assert.equal(lireGomme(x), undefined); });
