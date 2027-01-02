// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { anomaliesFiche } from "../outils/fiches.ts";
import { PORTRAITS } from "../src/autoPortraits.ts";
import { MOTOS } from "../src/motos.ts";
import { VOITURES } from "../src/voitures.ts";

test("fiches : chiffres, boîte, moteur et cotes de chaque véhicule se tiennent (voir outils/fiches.ts)", () => {
  const fautes = [...MOTOS, ...VOITURES].flatMap((f) => anomaliesFiche(f).map((a) => `${f.id} : ${a}`));
  assert.deepEqual(fautes, []);
});

test("génération VIII : mêmes ailes avant en crête partout, donc mêmes phares ronds", () => {
  const nez = (id: string) => { const p = PORTRAITS[id]!; return [0.2, 0.35, 0.5, 0.8].map((d) => { const c = p.torpilles!.crete, i = c.findIndex((q) => q[0] >= d), a = c[i - 1], b = c[i]; return a[1] + (b[1] - a[1]) * (d - a[0]) / (b[0] - a[0]); }); };
  const repere = nez("boxer8_gts"); for (const id of ["gt3rs", "endurance", "boxer8_c", "boxer8_s", "boxer8_ts", "boxer8_club"]) nez(id).forEach((y, i) => assert.ok(Math.abs(y - repere[i]) < 0.015, `${id} : crête à ${y.toFixed(3)} m pour ${repere[i].toFixed(3)}`));
});
/** Montes d'origine relevées sur les fiches des modèles : largeur, flanc, jante. Le rayon de la fiche doit être celui de ce pneu. */
const MONTES: Record<string, [number, number, number]> = {
  luciole: [185, 65, 15], mirabelle: [185, 65, 15], pastille: [185, 65, 15], codru: [185, 65, 15], plai: [215, 65, 16], belvedere: [215, 60, 17], versant: [225, 55, 18], rainette: [145, 70, 13], isar321: [225, 45, 17], selkie42: [185, 80, 15], ravenscar: [245, 40, 19], selkie_r: [255, 35, 20], maelstrom: [345, 35, 18] /* roue motrice */,
};
test("fiches : le rayon de roue est celui du pneu d'origine, à 2 % près", () => {
  const fautes = Object.entries(MONTES).flatMap(([id, [l, f, j]]) => { const r = (j * 25.4) / 2000 + (l * f) / 1e5, v = VOITURES.find((q) => q.id === id)!; return Math.abs(v.rayonRoue / r - 1) > 0.02 ? [`${id} : ${v.rayonRoue} au lieu de ${r.toFixed(3)}`] : []; });
  assert.deepEqual(fautes, []);
});
