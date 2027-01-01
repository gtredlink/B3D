// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import test from "node:test";
import { genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { sanctionner } from "../src/permis.ts";
import { TraficReseau, TYPES, type Usager } from "../src/trafic.ts";
import { estRadar, MesureEnRoulant } from "../src/voitureRadar.ts";

const RADAR = TYPES.findIndex((t) => t.radar);
/** La voiture-radar roule vers -z à 20 m/s ; le joueur part de `z` et avance de `vz` m/s. */
function passage(z: number, vz: number, o: { x?: number; y?: number; type?: number } = {}) {
  const u = { type: o.type ?? RADAR, x: 0, z: 0, y: 0, cap: 0, vit: 20, dL: 2.1, dl: 0.9, libre: 0 } as Usager, m = new MesureEnRoulant(), l: boolean[] = [];
  const j = { x: o.x ?? -3.5, z, y: o.y ?? 0, cap: vz < 0 ? 0 : Math.PI };
  for (let t = 0; t < 12; t += 1 / 60) { u.z -= 20 / 60; j.z += vz / 60; const r = m.pas(1 / 60, [u], j); if (r) l.push(r.face); }
  return l;
}
test("voiture-radar : mesure une fois ce qui la croise ou la double, rien d'autre", () => {
  assert.deepEqual(passage(-300, 25), [true], "croisée : de face"); assert.deepEqual(passage(60, -32), [false], "doublée : de dos");
  assert.deepEqual(passage(60, -20), [], "suivie à la même allure"); assert.deepEqual(passage(-60, -12), [], "elle double le joueur");
  assert.deepEqual(passage(-300, 25, { y: 6 }), [], "sur le pont"); assert.deepEqual(passage(-300, 25, { x: -30 }), [], "sur une autre route");
  assert.deepEqual(passage(-300, 25, { type: 0 }), [], "voiture ordinaire");
});
test("voiture-radar : marge double en roulant", () => {
  assert.equal(sanctionner(90, 80, false, true), null); assert.equal(sanctionner(91, 80, false, true)!.exces, 1); assert.equal(sanctionner(140, 110, false, true)!.exces, 16);
});
test("voiture-radar : aucune par défaut, une seule à la fois, sur les routes hors des villes, sous la limite", () => {
  const M = MONDES_PRETS[0], carte = genererMonde(M.graine, M.id, M.nom), r = carte.routes.find((q) => !q.autoroute && !q.agglo && !q.bretelle && q.surface === "bitume" && !q.id.startsWith("circuit") && !q.acces && q.points.length > 60)!, p = r.points[r.points.length >> 1];
  const j = { x: p.x, z: p.z, y: p.y, cap: 0, u: 0, v: 0, vitesse: 0, gabarit: { demiLargeur: 0.9, demiLongueur: 2.1 } };
  for (const n of [0, 1]) {
    const t = new TraficReseau(carte.routes, carte.noeuds); t.voituresRadar = n; t.regler(14, j.x, j.z);
    const R = t.usagers.filter(estRadar); assert.equal(R.length, n); if (!n) continue;
    const e = t as unknown as { etats: { sommeil: number; route: number; allure: number }[]; repositionner(i: number, x: number, z: number): void; routes: { r: { agglo?: boolean; autoroute?: boolean } }[] };
    assert.ok(e.etats[2].sommeil > 60, "pas là dès le départ"); for (let k = 0; k < 40 && e.etats[2].sommeil > 0; k++) { e.etats[2].sommeil = 0; e.repositionner(2, j.x, j.z); }
    assert.ok(Math.hypot(R[0].x - j.x, R[0].z - j.z) < 700, "puis elle arrive"); const { r: ici } = e.routes[e.etats[2].route]; assert.ok(!ici.agglo && !ici.autoroute); assert.ok(e.etats[2].allure < 1);
    e.repositionner(2, j.x, j.z); assert.ok(e.etats[2].sommeil > 60, "et laisse une longue pause");
  }
});
