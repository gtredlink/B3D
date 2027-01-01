// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { amenagerAires, AXE_AIRE } from "../src/carte/aires.ts";
import { LARGEUR_AUTOROUTE, LARGEUR_BRETELLE } from "../src/carte/autoroutes.ts";
import { limiteLegale } from "../src/carte/limites.ts";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import type { TronconRoute } from "../src/carte/types.ts";
import type { Obstacle } from "../src/chocs.ts";
import { Decouverte, Guide } from "../src/itineraire.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { obstaclesStation } from "../src/stations.ts";
import { TraficReseau } from "../src/trafic.ts";
import { VOITURES } from "../src/voitures.ts";

const d = genererMonde(42, "azur", "A"), carte = construireCarteMonde(d, () => false), avant = genererMonde(42, "azur", "A", { aires: false });
const long = (r: TronconRoute) => r.points[r.points.length - 1].s, id = (q: string) => d.routes.find((r) => r.id === q)!;
const L = d.aires!.map((a) => { const base = `aire-${a.station.slice(3)}`, s = d.stations.find((q) => q.id === a.station)!; return { a, s, sortie: id(`${base}-sortie`), voie: id(base), entree: id(`${base}-entree`), auto: d.routes.find((r) => r.aire === a.station && r.autoroute)! }; });
const loinDe = (r: TronconRoute, x: number, z: number) => Math.min(...r.points.map((p) => Math.hypot(p.x - x, p.z - z)));

test("aire séparée : une vraie sortie, seize mètres d'herbe, et une glissière sans trou côté autoroute", () => {
  assert.equal(L.length, 8, "huit stations d'autoroute sur Azur");
  for (const { a, s, voie, auto } of L) {
    assert.ok(voie.points.every((p) => Math.abs(loinDe(auto, p.x, p.z) - AXE_AIRE) < 1.5), `${a.nom} : traversée trop près`);
    assert.ok(AXE_AIRE - LARGEUR_BRETELLE / 2 - LARGEUR_AUTOROUTE / 2 > 14); assert.ok(loinDe(auto, s.x, s.z) > 38, a.nom); assert.ok(carte.bordRoute!(s.x, s.z) < -2, `${a.nom} : station hors du revêtement`);
    // Toute la traversée, et une bonne part des bretelles : en face de chaque point, une glissière, jointive à la suivante
    const { cote, i0, i1 } = auto.separation!, R = carte.decor!.rails.filter((g) => g.cote === cote && auto.points.slice(i0, i1 + 1).some((p) => Math.hypot(p.x - g.x1, p.z - g.z1) < LARGEUR_AUTOROUTE / 2 + 2.5) && loinDe(auto, g.x1, g.z1) > LARGEUR_AUTOROUTE / 2 + 1);
    const face = R.filter((g) => loinDe(auto, g.x1, g.z1) < 14); assert.ok(face.reduce((n, g) => n + Math.hypot(g.x2 - g.x1, g.z2 - g.z1), 0) > 290, `${a.nom} : glissière trop courte`);
    for (const p of voie.points) assert.ok(face.some((g) => Math.hypot((g.x1 + g.x2) / 2 - p.x, (g.z1 + g.z2) / 2 - p.z) < 24), `${a.nom} : trou dans la glissière en ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
    assert.equal(face.filter((g) => g.fin).length, 1, `${a.nom} : glissière en plusieurs morceaux`);
  }
});

test("aire séparée : rien sur la voie, ni sur les places, ni dans la voie de la pompe", () => {
  const touche = (o: Obstacle, x: number, z: number) => { if (o.forme === "segment") { const ux = o.x2 - o.x1, uz = o.z2 - o.z1, t = Math.max(0, Math.min(1, ((x - o.x1) * ux + (z - o.z1) * uz) / (ux * ux + uz * uz || 1))); return Math.hypot(x - o.x1 - ux * t, z - o.z1 - uz * t) < o.r; }
    if (o.forme === "boite") { const s = Math.sin(o.cap), c = Math.cos(o.cap), dx = x - o.x, dz = z - o.z; return Math.abs(dx * s - dz * c) < o.dL && Math.abs(dx * c + dz * s) < o.dl; } return Math.hypot(x - o.x, z - o.z) < o.r; };
  for (const { a, s, sortie, voie, entree } of L) {
    for (const r of [sortie, voie, entree]) for (const p of r.points) for (const v of [-2.4, -1.2, 0, 1.2, 2.4]) { const x = p.x - p.tz * v, z = p.z + p.tx * v, o = carte.autour(x, z).find((q) => !(q.yMin !== undefined && q.yMin > p.y + 3) && touche(q, x, z)); assert.ok(!o, `${r.id} s=${p.s.toFixed(0)} : ${o?.nom}`); }
    for (let lo = -16; lo <= 16; lo++) { const x = s.x + Math.sin(s.cap) * lo, z = s.z - Math.cos(s.cap) * lo; assert.ok(!carte.autour(x, z).some((q) => touche(q, x, z)), `${a.nom} : voie de la pompe barrée`); }
    assert.equal(a.places.length, 8); for (const p of a.places) { assert.ok(carte.bordRoute!(p.x, p.z) < -2, `${a.nom} : place hors du revêtement`); if (!a.garees.some((g) => g.x === p.x && g.z === p.z)) assert.ok(!carte.autour(p.x, p.z).some((q) => touche(q, p.x, p.z)), `${a.nom} : place occupée`); }
    assert.ok(obstaclesStation(s).every((o) => voie.points.every((p) => !touche(o, p.x, p.z))));
  }
});

test("aire séparée : tout le reste de l'île est resté en place, et une station garde son identifiant", () => {
  for (const k of ["garages", "concessions", "relais", "lieux", "departs", "batiments"] as const) assert.deepEqual(d[k], avant[k], k);
  assert.deepEqual(d.stations.map((s) => [s.id, s.nom, s.prixEssence]), avant.stations.map((s) => [s.id, s.nom, s.prixEssence]));
  const parId = new Map(avant.routes.map((r) => [r.id, r])); for (const r of d.routes) if (!r.terrePlein && !r.aire) assert.deepEqual(r.points, parId.get(r.id)?.points, r.id);
  for (const s of d.stations) { const o = avant.stations.find((q) => q.id === s.id)!; if (!L.some((q) => q.s === s)) assert.ok(s.x === o.x && s.z === o.z, s.id); }
});

test("aire séparée : une voiture sort à l'allure des panneaux, s'arrête à la pompe, repart et s'insère", () => {
  for (const { a, s, sortie, voie, entree, auto } of L) {
    // Parcours : voie lente, voie de décélération, bretelle, pompe, bretelle, voie d'insertion
    const n0 = d.noeuds[sortie.noeudDepart!], sens = auto.separation!.cote, P = [...auto.points], T: { x: number; z: number; v: number }[] = []; if (sens < 0) P.reverse();
    const long2 = (p: { x: number; z: number }) => P.reduce((m, q, i) => (Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(P[m].x - p.x, P[m].z - p.z) ? i : m), 0), i0 = long2(sortie.points[0]), i1 = long2(entree.points.at(-1)!), i00 = long2(n0);
    const cote = (p: (typeof P)[number], v: number) => ({ x: p.x - p.tz * v * sens, z: p.z + p.tx * v * sens });
    for (let i = i00; i < i0; i++) T.push({ ...cote(P[i], 6.75 + 3.5 * Math.min(1, (i - i00) / 9)), v: 105 - (35 * (i - i00)) / (i0 - i00) });
    for (const p of sortie.points) T.push({ x: p.x, z: p.z, v: 70 - (20 * p.s) / long(sortie) });
    for (const p of voie.points) { const u = (p.x - s.x) * Math.sin(s.cap) - (p.z - s.z) * Math.cos(s.cap), w = 10.3 * (1 - Math.min(1, Math.max(0, (Math.abs(u) - 7) / 24)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, (Math.abs(u) - 7) / 24)))); T.push({ x: p.x - p.tz * w, z: p.z + p.tx * w, v: 24 }); }
    for (const p of entree.points) T.push({ x: p.x, z: p.z, v: 50 + (40 * p.s) / long(entree) });
    for (let i = i1 + 1; i < P.length; i++) T.push({ ...cote(P[i], 10.25 - 3.5 * Math.min(1, (i - i1) / 12)), v: 90 });
    const v = new Voiture(VOITURES.find((q) => q.id === "gti7") ?? VOITURES[0]), cap = Math.atan2(T[1].x - T[0].x, T[0].z - T[1].z); v.placer(T[0].x, T[0].z, cap, carte.lireSol, 105 / 3.6);
    const DT = 1 / 500; let k = 0, arret = 0, t = 0, pire = -99, fini = false; const vus = new Set<Obstacle>();
    for (; t < 120 && !fini; t += DT) {
      while (k < T.length - 1 && Math.hypot(T[k + 1].x - v.x, T[k + 1].z - v.z) <= Math.hypot(T[k].x - v.x, T[k].z - v.z)) k++;
      let m = k, vise = 0; const but = 5 + v.vitesse * 0.45; while (m < T.length - 1 && vise < but) { vise += Math.hypot(T[m + 1].x - T[m].x, T[m + 1].z - T[m].z); m++; }
      const e = Math.atan2(Math.sin(Math.atan2(T[m].x - v.x, v.z - T[m].z) - v.cap), Math.cos(Math.atan2(T[m].x - v.x, v.z - T[m].z) - v.cap)), pompe = Math.hypot(s.x - v.x, s.z - v.z);
      let allure = T[Math.min(T.length - 1, k + Math.round(v.vitesse / 9))].v / 3.6; if (arret < 1) { const reste = (s.x - v.x) * Math.sin(s.cap) - (s.z - v.z) * Math.cos(s.cap); if (Math.abs(reste) < 45 && pompe < 60) allure = Math.min(allure, Math.sqrt(2 * 2 * Math.max(0, reste - 0.3))); if (v.vitesse < 0.5 && pompe < 3) arret += DT; }
      const dv = allure - v.vitesse; v.pas({ gaz: Math.max(0, Math.min(1, dv * 0.5)), freinAvant: Math.max(0, Math.min(1, -dv * 0.35)), direction: Math.max(-1, Math.min(1, e * 2.6)), freinArriere: 0, freinMain: 0, embrayage: 0, poids: 0 }, carte.lireSol, DT);
      pire = Math.max(pire, carte.bordRoute!(v.x, v.z)); for (const o of carte.autour(v.x, v.z)) if (o.forme === undefined && Math.hypot(o.x - v.x, o.z - v.z) < o.r + 0.8) vus.add(o); fini = k >= T.length - 4;
    }
    assert.ok(arret >= 1, `${a.nom} : pas d'arrêt à la pompe`); assert.ok(fini, `${a.nom} : n'a pas rejoint l'autoroute en ${t.toFixed(0)} s`); assert.ok(pire < -0.95, `${a.nom} : sorti du revêtement (${pire.toFixed(2)})`); assert.equal(vus.size, 0); assert.ok(v.vitesse > 20, `${a.nom} : insertion à ${(v.vitesse * 3.6).toFixed(0)} km/h`);
  }
});

test("aire séparée : 70 en sortie, 50 dans l'aire, 90 pour s'insérer ; le GPS y mène et n'y passe pas pour rien", () => {
  const g = new Guide(d.routes);
  for (const { a, s, sortie, voie, entree, auto } of L) {
    assert.deepEqual([sortie, voie, entree].map((r) => limiteLegale(r)), [70, 50, 90], a.nom);
    assert.ok(carte.decor!.panneaux.some((p) => p.type === "D" && p.lignes?.[0] === a.nom), `${a.nom} : pas annoncée`);
    const sens = auto.separation!.cote, pt = (r: TronconRoute, f: number) => { const p = r.points[Math.round((r.points.length - 1) * f)]; return [p.x - p.tz * 6 * sens, p.z + p.tx * 6 * sens] as const; };
    const amont = d.routes.find((r) => r !== auto && r.autoroute && (sens > 0 ? r.noeudArrivee === auto.noeudDepart : r.noeudDepart === auto.noeudArrivee))!, aval = d.routes.find((r) => r !== auto && r.autoroute && (sens > 0 ? r.noeudDepart === auto.noeudArrivee : r.noeudArrivee === auto.noeudDepart))!;
    const droit = g.tracer(...pt(amont, 0.5), ...pt(aval, 0.5))!; assert.ok(!droit.etapes.some((e) => d.routes.find((r) => r.id === e.route)!.bretelle), `${a.nom} : le GPS coupe par l'aire`);
    const va = g.tracer(...pt(amont, 0.5), s.x, s.z)!; assert.ok(va.longueur < 1500 && va.etapes.some((e) => e.route === sortie.id), `${a.nom} : ${va.longueur}`); assert.ok(g.tracer(s.x, s.z, ...pt(aval, 0.5))!.longueur < 1500);
  }
});

test("aire séparée : la circulation y passe sans se bloquer, et l'autoroute reste fluide", () => {
  let passages = 0, accidents = 0; const heurtes = new Set<object>();
  for (const { a, s, sortie, entree, auto } of L.slice(0, 4)) {
    const t = new TraficReseau(d.routes, d.noeuds) as any, j = { x: s.x, z: s.z, y: 900, vx: 0, vz: 0, u: 0, v: 0, vitesse: 0, cap: 0, genre: "voiture", gabarit: { demiLargeur: 0.9, demiLongueur: 2 } };
    t.regler(44, s.x, s.z); const lents = new Map<number, number>(), ici = t.etats.map((e: any) => e.route); let v = 0, n = 0, dernier = -99;
    for (let i = 0; i < 150 * 30; i++) { t.pas(1 / 30, j); t.usagers.forEach((o: any, k: number) => {
      const e = t.etats[k], r = t.routes[e.route].r as TronconRoute; if (e.sommeil > 0) { lents.delete(k); return; } if (o.libre && !heurtes.has(o)) { heurtes.add(o); if (i / 30 - dernier > 40) accidents++; dernier = i / 30; }
      if (e.route !== ici[k]) { if (r === entree) passages++; ici[k] = e.route; } if (r === auto && !e.engage) { v += o.vit; n++; }
      if (r.aire) { const l = o.vit < 0.5 ? (lents.get(k) ?? 0) + 1 / 30 : 0; lents.set(k, l); if (l > 25) assert.ok(l < 90 && t.usagers.some((q: any) => q.libre && Math.hypot(q.x - o.x, q.z - o.z) < 90), `${a.nom} : bloqué ${l.toFixed(0)} s sur ${r.id}, sans accident devant`); } }); }
    assert.ok(n > 500 && v / n > 20, `${a.nom} : autoroute à ${((v / n) * 3.6).toFixed(0)} km/h`); assert.ok(sortie.points.length > 10);
  }
  // Accrochages de changement de file, carambolage compté une fois. Sur douze graines : 2 à 4 par heure, avec ou sans les derniers véhicules (`.reprise/acc-aires.mts`) ; ici, dix minutes.
  assert.ok(accidents <= 1, `${accidents} accidents`); assert.ok(passages >= 4, `${passages} passages par les aires`);
});

test("aire séparée : une autoroute déjà parcourue le reste une fois coupée en morceaux", () => {
  const vieux = new Decouverte(avant.routes), r = avant.routes.find((q) => q.id === "a1-droite")!; for (const p of r.points) vieux.passer(p.x, p.z);
  const neuf = new Decouverte(d.routes, vieux.exporter()); for (const q of d.routes.filter((q) => q.id.startsWith("a1-droite"))) for (let s = 60; s < long(q) - 60; s += 40) assert.ok(neuf.vue(q.id, s), `${q.id} s=${s} oubliée`);
});

test("aire séparée : sans place (relief trop raide, ou bâtiments partout), la station reste où elle était, et on le sait", () => {
  for (const c of [{ evites: [], relief: (x: number, z: number) => 40 * Math.sin(x / 9) + 40 * Math.cos(z / 9) }, { evites: avant.stations.flatMap((s) => Array.from({ length: 1600 }, (_, i) => ({ x: s.x + ((i % 40) - 20) * 40, z: s.z + (((i / 40) | 0) - 20) * 40, r: 30 }))), relief: (x: number, z: number) => carte.hauteurSol(x, z) }]) {
    const w = structuredClone({ routes: avant.routes, noeuds: avant.noeuds, stations: avant.stations }), n = w.routes.length, a = amenagerAires(w.routes, w.noeuds, { stations: w.stations, arbres: [], ...c });
    assert.equal(a.aires.length, 0); assert.equal(a.gardees.length, 8); assert.equal(w.routes.length, n); assert.deepEqual(w.stations, avant.stations); assert.deepEqual(w.routes, avant.routes);
  }
});
