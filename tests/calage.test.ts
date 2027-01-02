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
import { creerDegats, encaisserReception } from "../src/degats.ts";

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
test("saut, frein à fond en l'air et à la réception : le moteur continue de tourner, et dix réceptions ne le cassent pas", () => {
  const rampe = (_x: number, z: number) => { const d = -z; return { hauteur: d < 30 ? 0 : d < 42 ? (d - 30) / 4 : -2, mu: 1, roulement: 0.015 }; };
  for (const f of VOITURES.filter((f, i) => i % 9 === 0 && !f.electrique && !f.hybride)) for (const gaz of [0, 1]) for (const boiteAuto of [false, true]) {
    const v = new Voiture(f); Object.assign(v.aides, NIVEAUX.simulation.aides, { boiteAuto }); v.placer(0, 0, 0, rampe, 30); let vol = 0, bas = Infinity;
    for (let t = 0; t < 4000; t++) { if (-v.z > 30 && v.y - f.cgHauteur - rampe(0, v.z).hauteur > 0.3) vol++; v.pas({ ...COMMANDES_NEUTRES, gaz: vol ? gaz : 0.3, freinAvant: vol ? 1 : 0, freinArriere: vol ? 1 : 0 }, rampe); if (vol) bas = Math.min(bas, v.moteur * 9.549); }
    assert.ok(vol > 300, `${f.id} ne décolle pas`); assert.ok(bas > 0.7 * f.ralenti, `${f.id} tombe à ${bas.toFixed(0)} tr/min`);
  }
  for (const moto of [false, true]) { const e = creerDegats(); for (let k = 0; k < 10; k++) encaisserReception(e, 2.1, 7, 7.5, moto); assert.ok(!e.moteurCasse && e.total > 0); encaisserReception(e, 2.1, 20, 24, moto); assert.ok(e.moteurCasse, "une chute de vingt mètres casse tout"); }
});
