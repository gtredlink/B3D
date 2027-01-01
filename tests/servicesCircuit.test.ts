// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { construireCarteMonde } from "../src/carte/mondeProcedural.ts";
import { MONDES_REELS, telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { projeterCircuit } from "../src/chrono.ts";
import { testerObstacle } from "../src/chocs.ts";

// Demande du joueur : essence, recharge et atelier sur le parking de chaque circuit, jamais au bord de la piste.
for (const m of MONDES_REELS.filter((q) => q.dossier !== "karting")) test(`${m.nom} : pompe avec borne et atelier neutre au parking, accessibles et à plat`, async () => {
  const carte = construireCarteMonde(await telechargerCarteReelle(`public/cartes/${m.dossier}`, async (f) => JSON.parse(readFileSync(f, "utf8"))), () => false); assert.equal(carte.stations.length, 1); assert.equal(carte.garages.length, 1);
  assert.ok(carte.stations[0].prise || carte.bornes?.[0]?.places.length, "ni prise à la station, ni borne au parking"); assert.equal(carte.garages[0].propre, "stands");
  for (const q of [carte.stations[0], carte.garages[0]]) {
    const s = Math.sin(q.cap), c = Math.cos(q.cap), y = carte.hauteurSol(q.x, q.z); assert.ok(projeterCircuit(carte.circuit!.points, q.x, q.z).bord > 6, `${q.nom} trop près de la piste`);
    // On y entre et on en sort tout droit, sur du dur.
    for (let d = -9; d <= 9; d += 1) { const x = q.x + s * d, z = q.z - c * d; assert.ok(carte.lireSol(x, z).mu! > 0.9, `${q.nom} : sol meuble à ${d} m`); for (const o of carte.autour(x, z)) assert.ok(!testerObstacle({ x, z, cap: q.cap, vx: 0, vz: 0, w: 0, m: 1400, I: 2000, dl: 1, dL: 2.3 }, o, carte.hauteurSol(x, z) + 0.5), `${q.nom}, ${d} m : ${o.nom}`); }
    for (const [a, b] of [[5, 3], [-5, 3], [5, -3], [-5, -3]]) assert.ok(Math.abs(carte.hauteurSol(q.x + s * a + c * b, q.z - c * a + s * b) - y) < 0.55, `${q.nom} : pente`);
  }
});
