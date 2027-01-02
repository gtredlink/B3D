// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Départementales de campagne : tracé, et rien d'existant qui bouge (droites assouplies comprises). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { avecCampagne, campagneDe } from "../src/campagne.ts";
import { limiteLegale } from "../src/carte/limites.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { estPlaisir } from "../src/carte/plaisir.ts";
import { ASSOUPLIES } from "../src/carte/droitesTraces.ts";
import { ROUTES_PLAISIR } from "../src/carte/plaisirTraces.ts";
import { placerRadars } from "../src/carte/radars.ts";
import type { TronconRoute } from "../src/carte/types.ts";
import { Decouverte } from "../src/itineraire.ts";
import { logementsDe } from "../src/logements.ts";

const longueurRoute = (r: TronconRoute) => r.points[r.points.length - 1].s;
// Courbelande et les légères courbures, venues ensuite, ont leurs propres contrôles (ileDepartementale.test.ts, courbes.test.ts) : ici, le monde sans elles
const P = MONDES_PRETS.find((m) => m.id === "azur")!, avant = genererMonde(P.graine, P.id, P.nom, { plaisir: false }), d = genererMonde(P.graine, P.id, P.nom, { ile: false, courbes: false }), par = new Map(d.routes.map((r) => [r.id, r])), neuves = d.routes.filter((r) => estPlaisir(r.id));
const nue = construireCarteMonde(d), nueAvant = construireCarteMonde(avant), carte = avecCampagne(nue, d), carteAvant = avecCampagne(nueAvant, avant), sansY = (l: readonly object[] | undefined) => JSON.stringify(l, (k, v) => (k === "y" || typeof v === "function" ? undefined : v));
/** Rayon d'un arc passant par trois points espacés d'une dizaine de mètres. */
const rayon = (Q: TronconRoute["points"], i: number) => { const a = Q[i - 2], b = Q[i], c = Q[i + 2], A = Math.hypot(b.x - a.x, b.z - a.z), B = Math.hypot(c.x - b.x, c.z - b.z), C = Math.hypot(c.x - a.x, c.z - a.z), S = Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)); return S < 1e-6 ? Infinity : (A * B * C) / (2 * S); };

test("rien d'existant ne bouge : routes, carrefours, lieux, garages, stations, bornes", () => {
  assert.deepEqual(d.routes.slice(0, avant.routes.length).map((r) => [r.id, r.nom, r.largeur, r.noeudDepart, r.noeudArrivee]), avant.routes.map((r) => [r.id, r.nom, r.largeur, r.noeudDepart, r.noeudArrivee]), "routes existantes : mêmes identifiants, même ordre");
  assert.equal(d.routes.length, avant.routes.length + neuves.length);
  for (const k of ["noeuds", "batiments", "stations", "garages", "relais", "lieux", "departs", "concessions", "parcs", "bornes", "arbres"] as const) assert.equal(sansY(d[k]), sansY(avant[k]), k);
  for (const r of avant.routes) {
    const N = par.get(r.id)!.points, l = ASSOUPLIES.filter((a) => a.route === r.id); assert.equal(N.length, r.points.length, r.id);
    r.points.forEach((p, i) => { if (!l.some((a) => i > a.i0 && i < a.i1)) assert.ok(p.x === N[i].x && p.z === N[i].z, `${r.id} : le point ${i} a bougé hors d'une portion assouplie`); assert.equal(N[i].y, p.y, `${r.id} : altitude du point ${i}`); });
  }
});
test("la campagne et les radars restent à leur place", () => {
  const A = campagneDe(carteAvant)!, B = campagneDe(carte)!, place = (l: readonly { x: number; z: number }[]) => l.map((q) => [Math.round(q.x * 10), Math.round(q.z * 10)]);
  assert.deepEqual(place(B.fermes), place(A.fermes), "fermes"); assert.deepEqual(place(B.enclos), place(A.enclos), "enclos"); assert.deepEqual(place(B.habitations.maisons), place(A.habitations.maisons), "maisons");
  assert.deepEqual(place(B.massifs.slice(0, A.massifs.length)), place(A.massifs), "forêts"); assert.ok(B.massifs.length > A.massifs.length + 40, "les départementales ont leurs bois");
  assert.deepEqual(place(B.champs.parcelles), place(A.champs.parcelles), "champs"); assert.ok(B.champs.rejoue && B.habitations.reseau.rejoue, "champs et chemins rangés d'avance");
  assert.deepEqual(logementsDe(carte).map((l) => [l.id, Math.round(l.x), Math.round(l.z)]), logementsDe(carteAvant).map((l) => [l.id, Math.round(l.x), Math.round(l.z)]), "maisons à vendre");
  for (const n of [1, 5]) assert.deepEqual(placerRadars(carte, n).map((q) => [q.route, Math.round(q.s), q.sens, q.limite]), placerRadars(carteAvant, n).map((q) => [q.route, Math.round(q.s), q.sens, q.limite]), `radars, densité ${n}`);
});
test("aucune chaussée neuve ni assouplie ne mord sur une autre, ni sur ce qui est posé", () => {
  const C = campagneDe(carte)!, cases = new Map<string, { x: number; z: number; r: TronconRoute }[]>(), cle = (x: number, z: number) => `${Math.floor(x / 30)},${Math.floor(z / 30)}`;
  for (const r of d.routes) for (const p of r.points) { const k = cle(p.x, p.z), l = cases.get(k); if (l) l.push({ x: p.x, z: p.z, r }); else cases.set(k, [{ x: p.x, z: p.z, r }]); }
  const solides = [...d.batiments.map((b) => ({ x: b.x, z: b.z, r: Math.hypot(b.largeur, b.profondeur) / 2, q: "bâtiment" })), ...C.fermes.map((f) => ({ x: f.x, z: f.z, r: f.r * 0.8, q: "ferme" })), ...C.habitations.maisons.map((f) => ({ x: f.x, z: f.z, r: f.r * 0.8, q: "maison" })), ...d.stations.map((f) => ({ x: f.x, z: f.z, r: 12, q: "station" })), ...d.garages.map((f) => ({ x: f.x, z: f.z, r: 12, q: "garage" }))];
  for (const r of d.routes) {
    const l = ASSOUPLIES.filter((a) => a.route === r.id); if (!l.length && !estPlaisir(r.id)) continue; const L = longueurRoute(r);
    r.points.forEach((p, i) => {
      if (l.length ? !l.some((a) => i > a.i0 && i < a.i1) : p.s < 70 || L - p.s < 70) return;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of cases.get(cle(p.x + a * 30, p.z + b * 30)) ?? []) if (q.r !== r) assert.ok(Math.hypot(q.x - p.x, q.z - p.z) > (q.r.largeur + r.largeur) / 2 + 6, `${r.id} à ${p.s.toFixed(0)} m touche ${q.r.id}`);
      for (const s of solides) assert.ok(Math.hypot(s.x - p.x, s.z - p.z) > s.r + r.largeur / 2, `${r.id} à ${p.s.toFixed(0)} m passe dans une ${s.q}`);
    });
  }
});
test("départementales : courbes amples, peu de droites, pentes et bosses douces", () => {
  const km = neuves.reduce((n, r) => n + longueurRoute(r), 0) / 1000; assert.ok(km > 45 && neuves.length >= 9, `${km.toFixed(1)} km`);
  for (const r of neuves) {
    const Q = r.points, L = longueurRoute(r); let courbe = 0, droit = 0, max = 0, haut = 0;
    assert.ok(Math.hypot(Q[0].x - d.noeuds[r.noeudDepart!].x, Q[0].z - d.noeuds[r.noeudDepart!].z) < 0.1 && Math.abs(Q[0].y - d.noeuds[r.noeudDepart!].y) < 0.05, `${r.id} part du carrefour, sans marche`);
    const f = Q[Q.length - 1], n = d.noeuds[r.noeudArrivee!]; assert.ok(Math.hypot(f.x - n.x, f.z - n.z) < 0.1 && Math.abs(f.y - n.y) < 0.05, `${r.id} arrive au carrefour, sans marche`);
    for (let i = 2; i < Q.length - 2; i++) { const R = rayon(Q, i), ds = Q[i].s - Q[i - 1].s; assert.ok(R > 105, `${r.id} : rayon ${R.toFixed(0)} m à ${Q[i].s.toFixed(0)} m`); if (R < 1000) { courbe += ds; droit = 0; } else max = Math.max(max, (droit += ds)); haut = Math.max(haut, Math.abs(Q[i + 1].y - Q[i - 1].y) / (Q[i + 1].s - Q[i - 1].s)); }
    assert.ok(courbe / L > 0.58, `${r.id} : ${((100 * courbe) / L).toFixed(0)} % en courbe`); assert.ok(max < 430, `${r.id} : droite de ${max.toFixed(0)} m`); assert.ok(haut < 0.078, `${r.id} : pente ${(haut * 100).toFixed(1)} %`);
    assert.equal(limiteLegale(r), 90); assert.equal(limiteLegale(r, true), 80);
  }
  assert.equal(neuves.length, ROUTES_PLAISIR.length);
});
test("découverte : ce qui était vu le reste, et rien n'est payé deux fois", () => {
  const plein = new Decouverte(avant.routes), memo = Object.fromEntries(avant.routes.map((r) => [r.id, Array.from({ length: Math.ceil(longueurRoute(r) / 100) }, (_, i) => i)])), A = new Decouverte(avant.routes, memo), B = new Decouverte(d.routes, memo);
  assert.equal(plein.part, 0); assert.equal(A.part, 1); assert.ok(B.part > 0.88 && B.part < 1, `reste à découvrir : ${B.part}`); assert.ok(B.km > A.km - 1, "aucun kilomètre perdu");
  for (const r of avant.routes) for (let s = 50; s < longueurRoute(par.get(r.id)!); s += 100) assert.ok(B.vue(r.id, s), `${r.id} à ${s} m`);
  for (const a of ASSOUPLIES) { const p = par.get(a.route)!.points[Math.round((a.i0 + a.i1) / 2)]; B.passer(p.x, p.z); } assert.equal(B.finies.length, 0);
});
