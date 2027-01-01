// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Fiabilité par modèle : coefficients bornés, neuf sans panne, écart sensible mais jamais harcelant. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { FIABILITE_BORNES, fiabiliteDe, motFiabilite } from "../src/fiabilite.ts";
import { MOTOS } from "../src/motos.ts";
import { tauxPanne, vieillir } from "../src/pannes.ts";
import { carnetNeuf, LISTE_ELECS, rouler } from "../src/usure.ts";
import { VOITURES } from "../src/voitures.ts";

const PARC = [...VOITURES.map((f) => ["voiture", f.id] as const), ...MOTOS.map((f) => ["moto", f.id] as const)];

test("chaque coefficient reste dans les bornes et les deux familles ont de bons et de moins bons élèves", () => {
  for (const [g, id] of PARC) { const c = fiabiliteDe(g, id); assert.ok(c >= FIABILITE_BORNES[0] && c <= FIABILITE_BORNES[1], `${id} : ${c}`); }
  for (const g of ["voiture", "moto"] as const) { const l = PARC.filter(([x]) => x === g).map(([, id]) => fiabiliteDe(g, id)), moy = l.reduce((a, b) => a + b, 0) / l.length; assert.ok(Math.min(...l) < 0.8 && Math.max(...l) > 1.25 && moy > 0.9 && moy < 1.12, `${g} : moyenne ${moy.toFixed(2)}`); }
  assert.notEqual(motFiabilite(0.65), motFiabilite(1.4));
});

test("même le moins fiable ne tombe pas en panne tant qu'il est jeune, et lâche rarement ensuite", () => {
  const pannes = (use: number, fiab: number) => {
    let g = 12345, n = 0; const h = () => (g = (g * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 400; k++) { const c = carnetNeuf(); for (const e of LISTE_ELECS) c.elec[e].use = use; for (let i = 0; i < 100; i++) if (vieillir(c, 10_000, "voiture", 1, LISTE_ELECS, h, fiab)) n++; }
    return n / 400; // pannes pour 1000 km
  };
  assert.equal(pannes(0.1, 1.6), 0); assert.equal(tauxPanne(carnetNeuf(), "abs"), 0);
  const bon = pannes(1, 0.65), mauvais = pannes(1, 1.5); assert.ok(mauvais > bon * 1.5 && mauvais < 3.5, `${bon} contre ${mauvais} pour 1000 km`);
  const user = (fiab: number) => { const c = carnetNeuf(); rouler(c, 5e6, "voiture", 1, { frein: 0, regime: 0.4, glisse: 0, secousses: 0 }, fiab); return c.use; };
  assert.ok(user(1.5).revision / user(1).revision < 1.3); assert.equal(user(1.5).pneus, user(1).pneus);
});
