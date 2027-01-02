// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Droites assouplies : grandes courbes, et une position sauvegardée retrouve la route. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { ASSOUPLIES } from "../src/carte/droitesTraces.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { reposer } from "../src/carte/plaisir.ts";
import type { TronconRoute } from "../src/carte/types.ts";

const longueurRoute = (r: TronconRoute) => r.points[r.points.length - 1].s;
const P = MONDES_PRETS.find((m) => m.id === "azur")!, avant = genererMonde(P.graine, P.id, P.nom, { plaisir: false }), d = genererMonde(P.graine, P.id, P.nom, { courbes: false }), par = new Map(d.routes.map((r) => [r.id, r])), carte = construireCarteMonde(d);
/** Rayon d'un arc passant par trois points espacés d'une dizaine de mètres. */
const rayon = (Q: TronconRoute["points"], i: number) => { const a = Q[i - 2], b = Q[i], c = Q[i + 2], A = Math.hypot(b.x - a.x, b.z - a.z), B = Math.hypot(c.x - b.x, c.z - b.z), C = Math.hypot(c.x - a.x, c.z - a.z), S = Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)); return S < 1e-6 ? Infinity : (A * B * C) / (2 * S); };

test("droites assouplies : grandes courbes, presque la même longueur, et de vraies droites restent", () => {
  let km = 0; for (const a of ASSOUPLIES) {
    const r = par.get(a.route)!, O = avant.routes.find((q) => q.id === a.route)!; km += (r.points[a.i1].s - r.points[a.i0].s) / 1000; assert.ok(!r.autoroute && r.niveau === 0 && !r.agglo && !r.id.startsWith("circuit-"), r.id);
    assert.ok(longueurRoute(r) / longueurRoute(O) < 1.04, `${r.id} s'allonge trop`); assert.equal(r.origine, longueurRoute(O));
    for (let i = a.i0 + 2; i < a.i1 - 2; i++) { assert.ok(rayon(r.points, i) > 215, `${r.id} : rayon ${rayon(r.points, i).toFixed(0)} m`); assert.ok(Math.hypot(r.points[i].x - O.points[i].x, r.points[i].z - O.points[i].z) < 60, `${r.id} s'écarte trop`); }
  }
  assert.ok(km > 15, `${km.toFixed(1)} km`);
});
test("position sauvegardée sur une droite assouplie : reposée sur la route, sinon laissée là", () => {
  let n = 0; for (const a of ASSOUPLIES) {
    const O = avant.routes.find((q) => q.id === a.route)!;
    for (let i = a.i0; i <= a.i1; i += 7) for (const c of [-1, 1]) {
      const p = O.points[i], x = p.x - (p.tz * c * O.largeur) / 4, z = p.z + (p.tx * c * O.largeur) / 4, cap = Math.atan2(p.tx * c, -p.tz * c), q = reposer(d, carte.bordRoute!, x, z, cap), la = q ?? { x, z, cap };
      assert.ok(carte.bordRoute!(la.x, la.z) < -0.4, `${a.route} : hors de la route`); if (q) { n++; assert.ok(Math.cos(carte.recaler(q.x, q.z).cap - q.cap) > 0.9, `${a.route} : reposé à contresens`); }
    }
  }
  assert.ok(n > 100); assert.equal(reposer(d, carte.bordRoute!, 1500, -500, 0), null);
});
