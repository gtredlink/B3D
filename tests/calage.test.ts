// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { NIVEAUX } from "../src/physique/aides.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { MOTOS } from "../src/motos.ts";
import { VOITURES } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
/** Frein à fond de 40 km/h à l'arrêt, puis tenu, en Simulation pure : régime à la fin. */
function regimeArrete(C: any, f: any, boiteAuto: boolean) {
  const v = new C(f); Object.assign(v.aides, NIVEAUX.simulation.aides, { boiteAuto, modeBoite: "route" }); v.placer(0, 0, 0, sol, 40 / 3.6);
  for (let t = 0; t < 2600; t++) v.pas({ ...COMMANDES_NEUTRES, gaz: t < 300 ? 0.3 : 0, freinAvant: t < 300 ? 0 : C === Moto ? 0.3 : 1, freinArriere: 0 }, sol);
  return v.moteur;
}
test("freiner à fond jusqu'à l'arrêt ne cale jamais, en boîte manuelle comme en automatique", () => {
  for (const auto of [false, true]) {
    for (const f of VOITURES.filter((f, i) => (i % 5 === 0 || f.id === "boxer8_club") && !f.electrique && !f.hybride)) assert.ok(regimeArrete(Voiture, f, auto) * 9.549 > 0.9 * f.ralenti, `${f.id} cale à l'arrêt`);
    for (const f of MOTOS.filter((f, i) => i % 5 === 0 && !f.electrique)) assert.ok(regimeArrete(Moto, f, auto) * 9.549 > 0.9 * f.ralenti, `${f.id} cale à l'arrêt`);
  }
});
