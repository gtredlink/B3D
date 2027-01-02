// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Légères courbures des routes et autoroutes d'Azur : rayons amples, des droites gardées, et rien d'autre ne bouge. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { bonusDe } from "../src/bonus.ts";
import { avecCampagne, campagneDe } from "../src/campagne.ts";
import { testerObstacle } from "../src/chocs.ts";
import { COURBES } from "../src/carte/courbesTraces.ts";
import { limiteLegale } from "../src/carte/limites.ts";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { estPlaisir, reposer } from "../src/carte/plaisir.ts";
import { placerRadars } from "../src/carte/radars.ts";
import type { TronconRoute } from "../src/carte/types.ts";
import { avecFonds } from "../src/fondLieux.ts";
import { avecFourgons } from "../src/fourgonsAd.ts";
import { lignesDe } from "../src/lignesBus.ts";
import { logementsDe } from "../src/logements.ts";

const avant = genererMonde(42, "azur", "A", { courbes: false }), d = genererMonde(42, "azur", "A"), vivre = (m: typeof d) => avecCampagne(avecFonds(avecFourgons(construireCarteMonde(m), m), m), m), carte = vivre(d), carteAvant = vivre(avant);
const par = new Map(d.routes.map((r) => [r.id, r])), vieux = new Map(avant.routes.map((r) => [r.id, r])), long = (r: TronconRoute) => r.points[r.points.length - 1].s, sansY = (l: unknown) => JSON.stringify(l, (k, v) => (k === "y" || k === "bord" || typeof v === "function" ? undefined : v));
const rayon = (Q: TronconRoute["points"], i: number) => { const a = Q[i - 2], b = Q[i], c = Q[i + 2], A = Math.hypot(b.x - a.x, b.z - a.z), B = Math.hypot(c.x - b.x, c.z - b.z), C = Math.hypot(c.x - a.x, c.z - a.z), S = Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)); return S < 1e-6 ? Infinity : (A * B * C) / (2 * S); };
/** Kilomètres en ligne droite : plus de 250 m sans vraie courbe. */
const droits = (m: typeof d, auto: boolean) => { let km = 0, tout = 0, max = 0; for (const r of m.routes) { if (r.niveau || r.agglo || r.bretelle || r.surface !== "bitume" || Boolean(r.autoroute) !== auto || estPlaisir(r.id)) continue; const P = r.points; tout += long(r); let l = 0; for (let i = 1; i <= P.length; i++) { const a = P[Math.max(0, i - 8)], b = P[Math.min(P.length - 1, i + 8)]; if (i < P.length && Math.abs(Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz)) / (b.s - a.s) < (auto ? 1 / 5000 : 1 / 2000)) l += P[i].s - P[i - 1].s; else { if (l > 250) km += l; max = Math.max(max, l); l = 0; } } } return { part: km / tout, max }; };

test("moins de longues droites, mais il en reste", () => {
  const a = droits(avant, false), b = droits(d, false), c = droits(avant, true), e = droits(d, true); assert.ok(b.part < a.part - 0.08 && b.part > 0.15, `routes : ${a.part.toFixed(2)} puis ${b.part.toFixed(2)}`); assert.ok(e.part < c.part - 0.08, `autoroutes : ${c.part.toFixed(2)} puis ${e.part.toFixed(2)}`);
  assert.ok(e.max < 700, `autoroute droite sur ${e.max.toFixed(0)} m`); const touchees = new Set(COURBES.map((q) => q.route)), droites = avant.routes.filter((r) => !touchees.has(r.id) && !r.autoroute && !r.agglo && r.niveau === 0 && !estPlaisir(r.id)); assert.ok(droites.length > 50);
});
test("rayon mini selon la limite, bouts immobiles, altitudes et limites gardées", () => {
  const mini = { 130: 1150, 110: 1150, 90: 280, 80: 280, 70: 280 } as Record<number, number>; let km = 0; const rs: number[] = [];
  for (const a of COURBES) {
    const r = par.get(a.route)!, O = vieux.get(a.route)!; assert.ok(r && O, a.route); km += (r.points[a.i1].s - r.points[a.i0].s) / 1000; assert.ok(r.niveau === 0 && !r.bretelle && !r.agglo && !r.aire && !r.peage, r.id); assert.equal(limiteLegale(r), limiteLegale(O), r.id);
    for (let i = a.i0 + 2; i < a.i1 - 1; i++) { const R = rayon(r.points, i); assert.ok(R > mini[limiteLegale(r)!], `${r.id} : rayon ${R.toFixed(0)} m à ${limiteLegale(r)}`); } for (const q of a.sommets.slice(1, -1)) rs.push(q[2]);
  }
  assert.ok(km > 25, `${km.toFixed(1)} km`); rs.sort((p, q) => p - q); assert.ok(rs[Math.floor(rs.length * 0.85)] > rs[Math.floor(rs.length * 0.15)] * 1.5, "rayons variés");
  for (const r of d.routes) { const O = vieux.get(r.id)!, l = COURBES.filter((a) => a.route === r.id); assert.equal(r.points.length, O.points.length); assert.ok(long(r) / long(O) < 1.02, r.id); r.points.forEach((p, i) => { const q = O.points[i]; assert.equal(p.y, q.y, `${r.id} : altitude`); if (!l.some((a) => i > a.i0 && i < a.i1)) assert.ok(p.x === q.x && p.z === q.z, `${r.id} : point ${i} déplacé`); }); }
});
test("rien d'autre ne bouge : lieux, carrefours, bâtiments, bornes, radars, campagne, bonus, bus", () => {
  for (const k of ["noeuds", "batiments", "stations", "garages", "relais", "lieux", "departs", "concessions", "parcs", "bornes", "arbres"] as const) assert.equal(sansY(d[k]), sansY(avant[k]), k);
  const A = campagneDe(carteAvant)!, B = campagneDe(carte)!, place = (l: readonly { x: number; z: number }[]) => l.map((q) => [Math.round(q.x * 10), Math.round(q.z * 10)]);
  for (const k of ["fermes", "enclos", "massifs"] as const) assert.deepEqual(place(B[k]), place(A[k]), k); assert.deepEqual(place(B.habitations.maisons), place(A.habitations.maisons)); assert.deepEqual(place(B.champs.parcelles), place(A.champs.parcelles)); assert.ok(B.champs.rejoue && B.habitations.reseau.rejoue);
  assert.deepEqual(logementsDe(carte).map((l) => [l.id, l.x, l.z]), logementsDe(carteAvant).map((l) => [l.id, l.x, l.z])); assert.deepEqual(bonusDe(carte).map((b) => b.id), bonusDe(carteAvant).map((b) => b.id), "bonus");
  for (const n of [1, 5]) { const f = (c: typeof carte) => placerRadars(c, n).map((q) => [q.route, q.sens, q.limite, q.px.toFixed(1), q.pz.toFixed(1), q.panneau.x.toFixed(1), q.panneau.z.toFixed(1)]); assert.deepEqual(f(carte), f(carteAvant), `radars, densité ${n}`); }
  assert.deepEqual(lignesDe(carte).map((l) => place(l.arrets)), lignesDe(carteAvant).map((l) => place(l.arrets)), "arrêts de bus");
});
test("chaussée libre, posée sur le sol, et une position sauvegardée retrouve la route", () => {
  let reposes = 0; for (const a of COURBES) {
    const r = par.get(a.route)!, O = vieux.get(a.route)!, voie = r.autoroute ? 5.2 : r.largeur / 4;
    for (let i = a.i0; i <= a.i1; i++) for (const c of [-1, 1]) {
      const p = r.points[i], k = { x: p.x - p.tz * voie * c, z: p.z + p.tx * voie * c, cap: Math.atan2(p.tx * c, -p.tz * c), vx: 0, vz: 0, w: 0, m: 1500, I: 2500, dl: 0.95, dL: 2.35 };
      for (const o of carte.autour(k.x, k.z)) assert.ok(!testerObstacle(k, o, p.y + 0.5), `${r.id} à ${p.s.toFixed(0)} m : ${o.nom}`); const y = carte.lireSol(p.x, p.z, p.y + 0.5).hauteur; assert.ok(Math.abs(y - p.y) < 0.3, `${r.id} à ${p.s.toFixed(0)} m : sol à ${(y - p.y).toFixed(2)} m`);
      if (i % 7) continue; const q = O.points[i], x = q.x - q.tz * voie * c, z = q.z + q.tx * voie * c, la = reposer(d, carte.bordRoute!, x, z, Math.atan2(q.tx * c, -q.tz * c)); if (la) reposes++; assert.ok(carte.bordRoute!(la?.x ?? x, la?.z ?? z) < -0.4, `${r.id} : hors de la route`);
    }
  }
  assert.ok(reposes > 20, `${reposes}`);
});
