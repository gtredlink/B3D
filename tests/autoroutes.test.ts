// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { DEVERS_MAX, RAYON_110, RAYON_130 } from "../src/carte/courbes.ts";
import { auNoeud, limiteEn, limiteLegale } from "../src/carte/limites.ts";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { casePolice } from "../src/carte/renduMonde.ts";
import type { TronconRoute } from "../src/carte/types.ts";
import { NOEUDS_ILE } from "../src/carte/ileDepartementale.ts";
import { Guide } from "../src/itineraire.ts";
import { TraficReseau } from "../src/trafic.ts";

const d = genererMonde(42, "azur", "A", { tardifs: false }), carte = construireCarteMonde(d, () => false), nus = genererMonde(42, "azur", "A", { autoroutes: false, tardifs: false });
const long = (r: TronconRoute) => r.points[r.points.length - 1].s, autos = d.routes.filter((r) => r.autoroute), bretelles = d.routes.filter((r) => r.bretelle);
const bras = (n: number) => d.routes.filter((r) => r.noeudDepart === n || r.noeudArrivee === n);

test("autoroutes : chaussées séparées, terre-plein sans coupure, aucun carrefour à niveau, pente et rayon tenus", () => {
  assert.ok(autos.reduce((s, r) => s + long(r), 0) > 45_000);
  for (const r of autos) {
    assert.ok(r.terrePlein && r.terrePlein.coupures.length === 0 && r.voies === 4 && r.largeur > 20, r.id);
    for (const n of [r.noeudDepart!, r.noeudArrivee!]) {
      assert.ok(d.noeuds[n].voie && !d.noeuds[n].giratoire && !d.noeuds[n].feux, `${r.id} : ${d.noeuds[n].nom} est à niveau`);
      for (const q of bras(n)) assert.ok(q.terrePlein || q.bretelle, `${r.id} touche ${q.id}`);
    }
    for (let i = 1; i < r.points.length; i++) {
      const p = r.points[i], q = r.points[i - 1];
      assert.ok(Math.abs(p.y - q.y) / (p.s - q.s) < 0.095, `${r.id} s=${p.s.toFixed(0)} : pente ${(100 * Math.abs(p.y - q.y) / (p.s - q.s)).toFixed(1)} %`);
    }
  }
  const sep = carte.decor!.separateurs.reduce((s, g) => s + Math.hypot(g.x2 - g.x1, g.z2 - g.z1), 0), total = d.routes.filter((r) => r.terrePlein).reduce((s, r) => s + long(r), 0);
  assert.ok(sep > total * 0.97, `glissière centrale : ${(100 * sep / total).toFixed(1)} % de la longueur`);
});

test("échangeurs : quatre bretelles à sens unique, raccordées à l'autoroute et au giratoire, roulantes sur toute leur largeur", () => {
  assert.equal(d.echangeurs!.length, 18); assert.equal(new Set(d.echangeurs!.map((e) => e.numero)).size, 18);
  for (const e of d.echangeurs!) {
    const l = bras(e.noeud).filter((r) => r.bretelle);
    assert.equal(l.length, 4); assert.equal(l.filter((r) => r.bretelle === "sortie").length, 2); assert.ok(d.noeuds[e.noeud].giratoire);
  }
  for (const r of bretelles) {
    assert.ok(r.sensUnique && r.voies === 1, r.id);
    assert.ok(d.noeuds[(r.bretelle === "sortie" ? r.noeudDepart : r.noeudArrivee)!].voie, r.id);
    for (let i = 1; i < r.points.length; i++) { const p = r.points[i], q = r.points[i - 1]; assert.ok(Math.abs(p.y - q.y) / (p.s - q.s) < 0.085, `${r.id} s=${p.s.toFixed(0)} : trop raide`); }
  }
  let pire = 0, ou = "";
  for (const r of [...autos, ...bretelles]) for (const p of r.points) for (const f of [-1, 0, 1]) {
    const dl = f * (r.largeur / 2 - 0.4), x = p.x - p.tz * dl, z = p.z + p.tx * dl, y = p.y + p.devers * dl;
    if (d.noeuds.some((n) => n.giratoire && Math.hypot(n.x - x, n.z - z) < n.giratoire.rIlot + 0.4) && r.niveau === 0) continue;
    const e = Math.abs(carte.hauteurSol(x, z, y + 0.5) - y); if (e > pire) { pire = e; ou = `${r.id} s=${p.s.toFixed(0)}`; }
  }
  assert.ok(pire < 0.15, `physique à ${pire.toFixed(2)} m du ruban : ${ou}`);
});

test("échangeurs : rien d'existant ne bouge, ni équipement, ni bâtiment, et les routes ne s'écartent qu'au ras des bretelles", () => {
  // `bord` suit la rive de la route, plus large là où une bretelle la longe : la station, elle, ne bouge pas.
  // Les stations d'autoroute, elles, s'écartent sur leur aire (aires.test.ts).
  const aires = new Set(d.aires!.map((a) => a.station)), fixes = (l: typeof d.stations) => l.filter((s) => !aires.has(s.id)).map(({ bord: _, ...s }) => s); assert.deepEqual(fixes(d.stations), fixes(nus.stations), "stations");
  for (const k of ["garages", "concessions", "relais", "lieux", "departs", "batiments"] as const) assert.deepEqual(d[k], nus[k], k);
  assert.deepEqual(d.arbres.slice(0, nus.arbres.length), nus.arbres, "arbres"); // ceux des aires viennent à la suite
  // Les carrefours de Courbelande se numérotent après ceux des échangeurs : mêmes places, rangs différents
  for (const [i, n] of nus.noeuds.slice(0, -NOEUDS_ILE.length).entries()) assert.ok(n.x === d.noeuds[i].x && n.z === d.noeuds[i].z && n.nom.length > 0, n.nom);
  // Sept routes s'écartent un peu des bretelles, sur leurs derniers mètres seulement
  const ecartees = new Set<string>();
  for (const r of nus.routes) if (r.voies < 4) d.routes.find((q) => q.id === r.id)!.points.forEach((p, i) => {
    const e = Math.hypot(p.x - r.points[i].x, p.z - r.points[i].z); if (e === 0) return;
    ecartees.add(r.id); assert.ok(e < 25 && d.echangeurs!.some((q) => Math.hypot(d.noeuds[q.noeud].x - p.x, d.noeuds[q.noeud].z - p.z) < 260), `${r.id} : déplacée de ${e.toFixed(1)} m`);
  });
  assert.ok(ecartees.size <= 7, [...ecartees].join());
});

test("autoroutes : on y entre et on en sort dans les deux sens, et le GPS n'y fait jamais demi-tour", () => {
  const g = new Guide(d.routes), dep = d.departs[0];
  // Un point sur chaque chaussée : en venir et y aller
  for (const r of autos) for (const c of [1, -1]) {
    const p = r.points[r.points.length >> 1], x = p.x - p.tz * 6 * c, z = p.z + p.tx * 6 * c;
    for (const it of [g.tracer(dep.x, dep.z, x, z), g.tracer(x, z, dep.x, dep.z)]) assert.ok(it && it.longueur < 45_000, `${r.id} côté ${c} : ${it?.longueur}`);
  }
  // Le long de chaque itinéraire, aucun demi-tour hors des giratoires
  const lieux = [...d.stations, ...d.garages, ...d.relais, ...d.departs];
  for (let i = 0; i < lieux.length; i++) {
    const a = lieux[i], b = lieux[(i * 7 + 5) % lieux.length], it = a === b ? null : g.tracer(a.x, a.z, b.x, b.z); if (!it) { assert.equal(a, b); continue; }
    const P = it.points;
    for (let k = 2; k < P.length - 2; k++) {
      const ux = P[k].x - P[k - 1].x, uz = P[k].z - P[k - 1].z, vx = P[k + 1].x - P[k].x, vz = P[k + 1].z - P[k].z, l = Math.hypot(ux, uz) * Math.hypot(vx, vz);
      if (l > 1 && (ux * vx + uz * vz) / l < -0.5) assert.ok(d.noeuds.some((n) => !n.voie && Math.hypot(n.x - P[k].x, n.z - P[k].z) < (n.rayon ?? 10) + 25), `demi-tour en ${P[k].x.toFixed(0)}, ${P[k].z.toFixed(0)}`);
    }
  }
});

test("circulation : aux échangeurs, on sort et on s'insère sans accident, jamais à contresens ni sur la file voisine du séparateur", () => {
  // Au giratoire du bas, un accrochage au pas arrive environ une fois par heure de jeu : un seul toléré ici. Sur l'autoroute et ses bretelles, aucun.
  let pas = 0;
  for (const n of [13, 60, 102]) {
    const nd = d.noeuds[n], t = new TraficReseau(d.routes, d.noeuds), prive = t as unknown as { etats: { route: number; engage: boolean; sommeil: number }[]; routes: { r: TronconRoute }[] };
    const j = { x: nd.x + 15, z: nd.z + 15, y: nd.y! + 300, vx: 0, vz: 0, u: 0, v: 0, vitesse: 0, cap: 0, genre: "voiture", gabarit: { demiLargeur: 0.9, demiLongueur: 2 } } as never;
    t.regler(36, nd.x, nd.z);
    let sorties = 0, entrees = 0, dernier = -99; const avant = prive.etats.map((e) => e.route);
    for (let i = 0; i < 90 * 30; i++) {
      t.pas(1 / 30, j);
      t.usagers.forEach((o, k) => {
        const e = prive.etats[k], r = prive.routes[e.route].r; if (e.sommeil > 0) return;
        if (o.libre) { assert.ok(e.engage || !(r.bretelle || r.autoroute), `accident sur ${r.id}`); if (i - dernier > 600) pas++; dernier = i; return; }
        if (r.sensUnique) assert.equal(o.sens, 1, `contresens sur ${r.id}`);
        if (r.terrePlein && !e.engage) assert.ok(o.d > r.terrePlein.demi, `${r.id} : sur le terre-plein`);
        if (e.route !== avant[k]) { if (r.bretelle === "sortie") sorties++; if (prive.routes[avant[k]].r.bretelle === "entree") entrees++; avant[k] = e.route; }
      });
    }
    assert.ok(sorties > 2 && entrees > 5, `N${n} : ${sorties} sorties, ${entrees} entrées`);
  }
  assert.ok(pas <= 1, `${pas} accrochages aux giratoires`);
});

test("limitations : la règle française, par temps sec et sous la pluie", () => {
  const de = (id: string) => d.routes.find((r) => r.id === id)!, L = (id: string) => [limiteLegale(de(id)), limiteLegale(de(id), true)];
  assert.deepEqual(L("a1-droite"), [130, 110]); assert.deepEqual(L("ville-n1"), [50, 50]); assert.deepEqual(L("ville-c1"), [30, 30]);
  assert.deepEqual(L("vallee-nord"), [90, 80]); assert.deepEqual(L("vallee-verte"), [80, 80]); assert.deepEqual(L("circuit-esses"), [null, null]); assert.deepEqual(L("village-lac"), [50, 50]);
  assert.deepEqual([limiteLegale({ id: "x", terrePlein: { demi: 1.5, coupures: [] } }), limiteLegale({ id: "x", terrePlein: { demi: 1.5, coupures: [] } }, true)], [110, 100]);
  for (const m of [d, genererMonde(7)]) for (const r of m.routes) {
    const l = limiteLegale(r); if (r.id.startsWith("circuit-")) { assert.equal(l, null); continue; }
    assert.ok(l && [30, 50, 70, 80, 90, 110, 130].includes(l) && r.vitesseMax <= l, `${r.id} : ${l}, allure ${r.vitesseMax}`);
    assert.ok(limiteLegale(r, true)! <= l);
  }
  for (const e of d.lieux.filter((l) => l.genre === "ecole")) assert.ok(d.routes.some((r) => r.zone30 && r.points.some((p) => Math.hypot(p.x - e.x, p.z - e.z) < 14)), `${e.nom} : pas de zone 30`);
});

test("giratoires d'échangeur : 70 puis 50 avant d'arriver, dans le seul sens de l'arrivée, et panneaux au pied", () => {
  const G = d.noeuds.filter((n) => n.giratoire && d.routes.some((r) => (r.bretelle || r.autoroute === false) && (r.noeudArrivee === n.id || r.noeudDepart === n.id))), muets: string[] = []; assert.ok(G.length >= 8, `${G.length}`); let vus = 0;
  for (const n of G) for (const r of bras(n.id)) {
    const L = r.points[r.points.length - 1].s, fin = r.noeudArrivee === n.id, sens = fin ? 1 : -1; if (L < 150 || r.surface !== "bitume" || (r.sensUnique && !fin)) continue; vus++;
    const a = (k: number) => limiteEn(r, fin ? L - k : k, false, sens)!; assert.ok(a(20) <= 50 && a(Math.min(90, L * 0.32)) <= 50, `${r.id} : ${a(20)} au giratoire`);
    if (limiteLegale(r)! > 70 && L > 430 && !r.approches!.some((q) => q.nom)) assert.equal(a(150), 70, r.id);
    for (const q of (r.approches ?? []).filter((q) => q.sens === sens)) if (!carte.decor!.panneaux.some((p) => p.route === r.id && p.type === "B14" && p.valeur === q.limite)) muets.push(`${r.id} ${q.limite}`);
  }
  assert.ok(vus > 20); assert.deepEqual(muets, []);
});

test("panneaux de limitation : chacun dit la limite de son tronçon, et aucun changement de limite n'est muet", () => {
  const P = carte.decor!.panneaux, plaque = (f?: string) => f === "agglo" || f === "finAgglo";
  const sensDe = (r: TronconRoute, p: (typeof P)[number]) => { const q = r.points.reduce((m, c) => (Math.hypot(c.x - p.x, c.z - p.z) < Math.hypot(m.x - p.x, m.z - p.z) ? c : m)); return Math.sin(p.cap) * q.tx - Math.cos(p.cap) * q.tz > 0 ? 1 : -1; };
  const vus = new Set<string>();
  for (const p of P) {
    if (p.type !== "D") casePolice(p);
    if (!p.route) continue;
    const r = d.routes.find((q) => q.id === p.route)!, l = limiteLegale(r);
    if (p.type === "B14" || p.type === "B30" || p.type === "B51" || p.type === "C207") assert.ok(p.valeur === l || r.approches?.some((a) => !a.nom && a.limite === p.valeur), `${p.type} sur ${r.id}`);
    if (p.type === "B33") assert.ok(l === 80 && p.valeur !== 80, r.id);
    if (p.fond === "agglo") assert.ok(p.lignes![0] === r.agglo || r.approches?.some((a) => a.nom === p.lignes![0]), r.id);
    if (p.type !== "B1") vus.add(`${r.id} ${sensDe(r, p)}`);
    // Une entrée d'agglomération vaut 50 : jamais de 50 en double
    if (p.type === "B14" && r.agglo) assert.fail(`${r.id} : 50 en double`);
  }
  for (const r of d.routes) for (const s of r.sensUnique ? [1] : [1, -1]) {
    const n = s > 0 ? r.noeudDepart! : r.noeudArrivee!, avant = bras(n).filter((q) => q !== r && (!q.sensUnique || q.noeudArrivee === n) && !(r.bretelle === "sortie" && !q.terrePlein) && !(r.terrePlein && q.bretelle === "sortie"));
    if (limiteLegale(r) && avant.some((q) => limiteLegale(q) && auNoeud(q, n).limite !== auNoeud(r, n).limite)) assert.ok(vus.has(`${r.id} ${s}`), `${r.id} (${s}) : la limite passe à ${limiteLegale(r)} sans panneau`);
  }
  for (const r of bretelles.filter((q) => q.bretelle === "sortie")) assert.ok(P.some((p) => p.type === "B1" && p.route === r.id && sensDe(r, p) < 0), `${r.id} : pas de sens interdit`);
  assert.ok(P.filter((p) => p.lignes?.[0].startsWith("SORTIE")).length >= 34); assert.ok(P.some((p) => plaque(p.fond)));
});

test("remise sur la route : une bretelle se reprend toujours dans son sens", () => {
  let vus = 0;
  for (const r of d.routes.filter((q) => q.sensUnique)) for (const cote of [2, -2]) {
    const p = r.points[Math.floor(r.points.length / 2)], rec = carte.recaler(p.x - p.tz * cote, p.z + p.tx * cote);
    if (Math.hypot(rec.x - p.x, rec.z - p.z) > 6) continue; // une autre route était plus proche
    vus++; assert.ok(Math.sin(rec.cap) * p.tx - Math.cos(rec.cap) * p.tz > 0.7, `${r.id} : remis à contresens`);
  }
  assert.ok(vus > 40);
});

/** Accélération latérale que ressent le conducteur à l'allure `kmh`, dévers déduit, en g. */
const lateral = (p: TronconRoute["points"][number], kmh: number) => ((kmh / 3.6) ** 2 * Math.abs(p.courbure)) / 9.81 + p.devers * Math.sign(p.courbure);

test("autoroutes : chaque courbe tient à la vitesse affichée, 600 m de rayon à 130, 400 m à 110, et presque tout le réseau reste à 130", () => {
  let a130 = 0, tout = 0;
  for (const r of autos) {
    const l = limiteLegale(r)!, mini = l === 130 ? RAYON_130 : l === 110 ? RAYON_110 * 0.96 : 220; tout += long(r); if (l === 130) a130 += long(r);
    for (const p of r.points) {
      assert.ok(1 / Math.max(1e-6, Math.abs(p.courbure)) >= mini, `${r.id} s=${p.s.toFixed(0)} : ${(1 / Math.abs(p.courbure)).toFixed(0)} m de rayon à ${l} km/h`);
      assert.ok(lateral(p, l) < 0.26 && lateral(p, limiteLegale(r, true)!) < 0.26, `${r.id} s=${p.s.toFixed(0)} : ${lateral(p, l).toFixed(2)} g`);
      assert.ok(Math.abs(p.devers) <= DEVERS_MAX + 1e-6, `${r.id} : dévers ${p.devers}`);
      if (Math.abs(p.courbure) > 1 / 700 && !(l < 130)) assert.ok(-p.devers * Math.sign(p.courbure) > 0.025, `${r.id} s=${p.s.toFixed(0)} : courbe sans dévers (${p.devers.toFixed(3)})`);
    }
  }
  assert.ok(a130 / tout > 0.92, `${((100 * a130) / tout).toFixed(0)} % à 130`);
});

test("autoroutes : on ne passe jamais de 130 à 90 d'un coup, et une section limitée est assez longue pour son panneau", () => {
  for (const r of autos) {
    const l = limiteLegale(r)!; if (l < 130) assert.ok(long(r) > 100, `${r.id} : ${long(r).toFixed(0)} m à ${l}`);
    for (const n of [r.noeudDepart!, r.noeudArrivee!]) for (const q of bras(n)) if (q !== r && q.autoroute) assert.ok(Math.abs(limiteLegale(q)! - l) <= 20, `${r.id} ${l} → ${q.id} ${limiteLegale(q)}`);
  }
});

test("bretelles : la courbe se prend à 70 ou 50, l'insertion se prépare à 90", () => {
  assert.equal(bretelles.filter((r) => r.acces && !r.aire).length, 36);
  for (const r of bretelles) {
    const l = limiteLegale(r)!, L = long(r); assert.ok(r.bretelle === "sortie" || r.acces ? l === 70 || l === 50 : l === 90, `${r.id} : ${l}`);
    // Les derniers mètres avant le giratoire et les premiers après lui se font au pas
    for (const p of r.points) if (!(r.bretelle === "sortie" && p.s > L - 45) && !(r.acces && p.s < 45)) assert.ok(lateral(p, l) < 0.45, `${r.id} s=${p.s.toFixed(0)} : ${lateral(p, l).toFixed(2)} g à ${l}`);
  }
});

test("routes revêtues : un virage qui ne se prend pas à la vitesse limite est annoncé dans les deux sens", () => {
  const P = carte.decor!.panneaux.filter((p) => p.type === "A1a" || p.type === "A1b");
  for (const r of d.routes) {
    const l = limiteLegale(r); if (l === null || l <= 50 || r.terrePlein || r.bretelle || r.niveau !== 0 || r.surface !== "bitume" || long(r) < 320) continue;
    const rA = d.noeuds[r.noeudDepart!].rayon ?? 0, rB = d.noeuds[r.noeudArrivee!].rayon ?? 0, serres = r.points.filter((p) => p.s > rA + 160 && long(r) - p.s > rB + 160 && lateral(p, l) > 0.5);
    if (serres.length < 4) continue;
    for (const sens of [1, -1]) assert.ok(P.some((p) => { const q = r.points.reduce((m, c) => (Math.hypot(c.x - p.x, c.z - p.z) < Math.hypot(m.x - p.x, m.z - p.z) ? c : m)); return Math.hypot(q.x - p.x, q.z - p.z) < 14 && (Math.sin(p.cap) * q.tx - Math.cos(p.cap) * q.tz) * sens > 0; }), `${r.id} (${sens}) : ${serres.length} points à plus de 0,5 g à ${l} km/h, aucun panneau de virage`);
  }
});

test("autoroutes et bretelles : aucune bosse n'allège une voiture de plus d'un cinquième à la vitesse affichée", () => {
  for (const r of [...autos, ...bretelles]) for (let i = 1; i < r.points.length - 1; i++) {
    const [a, p, b] = [r.points[i - 1], r.points[i], r.points[i + 1]], v = limiteLegale(r)! / 3.6;
    const g = (v * v * Math.abs((b.y - p.y) / (b.s - p.s) - (p.y - a.y) / (p.s - a.s))) / ((b.s - a.s) / 2) / 9.81;
    assert.ok(g < 0.2, `${r.id} s=${p.s.toFixed(0)} : ${g.toFixed(2)} g à ${limiteLegale(r)} km/h`);
  }
});

test("changement de file : jamais de demi-tour en plein geste, et rarement un repentir", () => {
  const t = new TraficReseau(d.routes, d.noeuds) as any; t.erreurs = 1; t.graine = 4711;
  const A = t.routes.map((r: any, i: number) => ({ r, i })).filter((x: any) => t.files(x.i) > 1).sort((a: any, b: any) => b.r.L - a.r.L)[0], p0 = t.surRoute(A.i, 1, 900, 0);
  const j = { x: p0.x, z: p0.z, y: -900, cap: 0, vitesse: 0, u: 0, v: 0, vx: 0, vz: 0, lacet: 0, masse: 1400, genre: "voiture", gabarit: { demiLongueur: 2.2, demiLargeur: 0.9, inertie: 2200 } } as never;
  t.regler(60, p0.x, p0.z); const vus = new Map<any, { voie: number; t: number }>(); let changes = 0, repentirs = 0, tremble = 0;
  for (let k = 0; k < 60 * 30; k++) {
    t.pas(1 / 30, j);
    t.usagers.forEach((o: any, i: number) => {
      const e = t.etats[i]; if (t.files(e.route) < 2 || e.engage || o.libre || e.sommeil > 0) { vus.delete(o); return; }
      const v = vus.get(o) ?? { voie: e.voie, t: -99 };
      if (v.voie !== e.voie) { changes++; if (k / 30 - v.t < 4) { repentirs++; if (Math.min(Math.abs(o.d - t.decalage(e.route, 0)), Math.abs(o.d - t.decalage(e.route, 1))) > 0.6) tremble++; } v.voie = e.voie; v.t = k / 30; }
      vus.set(o, v);
    });
  }
  assert.ok(changes > 10, `${changes} changements`); assert.equal(tremble, 0, "un usager hésite à cheval sur les pointillés"); assert.ok(repentirs <= changes * 0.2, `${repentirs} repentirs sur ${changes}`);
});
