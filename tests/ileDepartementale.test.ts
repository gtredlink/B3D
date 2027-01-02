// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Courbelande, l'île des départementales : longueur, parcours, rayons, raccord au réseau, et rien d'ancien qui bouge. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { bonusDe } from "../src/bonus.ts";
import { testerObstacle } from "../src/chocs.ts";
import { avecCampagne, campagneDe } from "../src/campagne.ts";
import { BOITE_ILE, EQUIPEMENTS_ILE, estIle, NOEUDS_ILE, NOM_ILE } from "../src/carte/ileDepartementale.ts";
import { limiteEn, limiteLegale } from "../src/carte/limites.ts";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { placerRadars } from "../src/carte/radars.ts";
import { brasCedants } from "../src/carte/signalisation.ts";
import type { TronconRoute } from "../src/carte/types.ts";
import { avecFonds } from "../src/fondLieux.ts";
import { avecFourgons } from "../src/fourgonsAd.ts";
import { Guide } from "../src/itineraire.ts";
import { lignesDe } from "../src/lignesBus.ts";
import { limitesMoto, limitesVoiture } from "../src/limitesVehicule.ts";
import { logementsDe } from "../src/logements.ts";
import { MOTOS } from "../src/motos.ts";
import { TraficReseau } from "../src/trafic.ts";
import { VOITURES } from "../src/voitures.ts";

const M = { ile: false } as const, avant = genererMonde(42, "azur", "A", M), d = genererMonde(42, "azur", "A"), vivre = (m: typeof d) => avecCampagne(avecFonds(avecFourgons(construireCarteMonde(m), m), m), m), carte = vivre(d), carteAvant = vivre(avant);
const ile = d.routes.filter((r) => estIle(r.id)), terre = ile.filter((r) => r.niveau === 0 && r.zone !== "Cap Gris"), courbes = terre.filter((r) => !r.agglo), tour = ile.filter((r) => r.id.startsWith("courbe-tour-")), long = (r: TronconRoute) => r.points[r.points.length - 1].s;
/** Rayon de l'arc passant par trois points espacés d'une dizaine de mètres. */
const rayon = (Q: TronconRoute["points"], i: number) => { const a = Q[i - 2], b = Q[i], c = Q[i + 2], A = Math.hypot(b.x - a.x, b.z - a.z), B = Math.hypot(c.x - b.x, c.z - b.z), C = Math.hypot(c.x - a.x, c.z - a.z), S = Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)); return S < 1e-6 ? Infinity : (A * B * C) / (2 * S); };
const sansY = (l: unknown) => JSON.stringify(l, (k, v) => (k === "y" || typeof v === "function" ? undefined : v));

test("plus de 50 km de départementales à 90, un tour prioritaire de plus de 15 km", () => {
  const km = courbes.reduce((n, r) => n + long(r), 0) / 1000; assert.ok(km > 50, `${km.toFixed(1)} km`);
  for (const r of courbes) { assert.equal(limiteLegale(r), 90, r.id); assert.equal(r.surface, "bitume"); for (let s = 5; s < long(r); s += 20) if (!r.approches) assert.equal(limiteEn(r, s), 90, `${r.id} à ${s.toFixed(0)} m`); }
  // Le tour : chaque tronçon finit où le suivant commence, dans le même cap, et personne n'y cède le passage.
  const total = tour.reduce((n, r) => n + long(r), 0); assert.ok(total > 15_000, `${total.toFixed(0)} m`); let n = tour[0].noeudDepart!;
  for (const _ of tour) {
    const r = tour.find((q) => q.noeudDepart === n)!; assert.ok(r, `le tour s'arrête au carrefour ${n}`); n = r.noeudArrivee!; const s = tour.find((q) => q.noeudDepart === n)!, f = r.points[r.points.length - 1], p = s.points[0];
    assert.ok(f.tx * p.tx + f.tz * p.tz > 0.999, `${r.id} → ${s.id} : tout droit`); const l = d.routes.filter((q) => q.noeudDepart === n || q.noeudArrivee === n), cede = brasCedants(d.noeuds[n], l).map((q) => q.id); assert.ok(!cede.some((i) => i.startsWith("courbe-tour-")), `cède à ${d.noeuds[n].nom} : ${cede}`);
  }
  assert.equal(n, tour[0].noeudDepart);
});

test("parcours de 5, 10 et 15 km, par la côte comme par l'intérieur, sans ville ni demi-tour", () => {
  const sorties = (n: number) => courbes.flatMap((r) => [...(r.noeudDepart === n ? [{ r, a: r.noeudArrivee! }] : []), ...(r.noeudArrivee === n ? [{ r, a: r.noeudDepart! }] : [])]);
  let max = 0, interieur = 0; const suivre = (n: number, pris: Set<string>, L: number, dedans: number) => { max = Math.max(max, L); interieur = Math.max(interieur, dedans); if (pris.size < 9) for (const { r, a } of sorties(n)) if (!pris.has(r.id)) { pris.add(r.id); suivre(a, pris, L + long(r), dedans + (r.id.startsWith("courbe-tour-") ? 0 : long(r))); pris.delete(r.id); } };
  for (const r of tour) suivre(r.noeudDepart!, new Set(), 0, 0);
  assert.ok(max > 20_000, `${max.toFixed(0)} m sans repasser deux fois`); assert.ok(interieur > 12_000, `${interieur.toFixed(0)} m par l'intérieur`);
  for (const l of [["courbe-tour-nord-est", "courbe-tour-nord"], ["courbe-sommets", "courbe-vallons"], ["courbe-balcon", "courbe-aube"]]) assert.ok(l.reduce((n, i) => n + long(ile.find((r) => r.id === i)!), 0) > 5000, l.join(" + "));
  for (const l of [["courbe-tour-nord-est", "courbe-tour-nord", "courbe-tour-septentrion", "courbe-tour-ponant", "courbe-tour-couchant"]]) assert.ok(l.reduce((n, i) => n + long(ile.find((r) => r.id === i)!), 0) > 10_000);
});

test("tout véhicule passe le virage le plus serré à 90 ; rayons variés, droites courtes, pentes douces", () => {
  const tranches = [0, 0, 0, 0]; let min = Infinity, total = 0, droites = 0;
  for (const r of ile.filter((q) => !q.agglo)) {
    const Q = r.points; let droit = 0, max = 0, pente = 0;
    for (let i = 2; i < Q.length - 2; i++) { const R = rayon(Q, i), ds = Q[i].s - Q[i - 1].s; total += ds; min = Math.min(min, R); if (R < 1100) droit = 0; else { max = Math.max(max, (droit += ds)); droites += ds; } tranches[R < 220 ? 0 : R < 350 ? 1 : R < 1100 ? 2 : 3] += ds; pente = Math.max(pente, Math.abs(Q[i + 1].y - Q[i - 1].y) / (Q[i + 1].s - Q[i - 1].s)); }
    assert.ok(max < 330, `${r.id} : droite de ${max.toFixed(0)} m`); assert.ok(pente < 0.078, `${r.id} : pente ${(pente * 100).toFixed(1)} %`);
  }
  assert.ok(min >= 145, `rayon mini ${min.toFixed(0)} m`); const part = tranches.map((t) => t / total); assert.ok(part[0] > 0.12 && part[1] > 0.12 && part[2] > 0.2 && part[3] < 0.45, part.map((p) => p.toFixed(2)).join(" / "));
  // Accélération demandée à 90 km/h, face à ce que tient chaque véhicule du catalogue, sans dévers ni aide
  const a = 25 * 25 / min; assert.ok(a < 4.4, a.toFixed(2)); for (const [f, l] of [...VOITURES.map((f) => [f.id, limitesVoiture(f)] as const), ...MOTOS.map((f) => [f.id, limitesMoto(f)] as const)]) assert.ok(l.lat * 9.81 > a * 1.1, `${f} tient ${(l.lat * 9.81).toFixed(1)} m/s² pour ${a.toFixed(1)}`);
});

test("l'île est reliée par deux ponts, tout se rejoint, aucune marche ni chaussée dans l'eau", () => {
  const ponts = ile.filter((r) => r.niveau > 0); assert.equal(ponts.length, 2);
  for (const p of ponts) assert.ok(p.points.slice(20, -20).every((q) => q.y > 15), `${p.id} trop bas`);
  const vus = new Set([0]), file = [0], par = new Map<number, number[]>(); for (const r of d.routes) for (const [a, b] of [[r.noeudDepart!, r.noeudArrivee!], [r.noeudArrivee!, r.noeudDepart!]]) par.set(a, [...(par.get(a) ?? []), b]);
  while (file.length) for (const b of par.get(file.pop()!) ?? []) if (!vus.has(b)) { vus.add(b); file.push(b); }
  for (const n of NOEUDS_ILE) assert.ok(vus.has(d.noeuds.findIndex((q) => q.nom === n.nom && Math.hypot(q.x - n.x, q.z - n.z) < 0.1)), `${n.nom} : isolé`);
  for (const r of ile) for (const [n, p] of [[r.noeudDepart!, r.points[0]], [r.noeudArrivee!, r.points[r.points.length - 1]]] as const) { const q = d.noeuds[n]; assert.equal(q.id, n); assert.ok(Math.hypot(q.x - p.x, q.z - p.z) < 0.1 && Math.abs(q.y - p.y) < 0.05, `${r.id} au carrefour ${q.nom}`); }
  for (const r of terre) for (const p of r.points) assert.ok(p.y > 6 && p.x > BOITE_ILE.x0 && Math.abs(p.x) < d.rayon && Math.abs(p.z) < d.rayon, r.id);
  // Le sol suit la chaussée, d'un bout à l'autre et d'un bord à l'autre
  const ilots = d.noeuds.filter((n) => n.giratoire);
  for (const r of ile) { let y0 = NaN; for (let i = 0; i < r.points.length; i++) { const p = r.points[i], y = carte.lireSol(p.x, p.z, p.y + 0.5).hauteur; if (ilots.some((n) => Math.hypot(n.x - p.x, n.z - p.z) < 9)) { y0 = NaN; continue; } assert.ok(Math.abs(y - p.y) < 0.25, `${r.id} à ${p.s.toFixed(0)} m : sol à ${(y - p.y).toFixed(2)} m`); if (i && !Number.isNaN(y0)) assert.ok(Math.abs(y - y0) < 0.65, `${r.id} : marche à ${p.s.toFixed(0)} m`); y0 = y; } }
  assert.ok(carte.zoneEn(-9000, -11500).startsWith(NOM_ILE));
});

test("routes écartées les unes des autres, rien de bâti ni de planté sur la chaussée", () => {
  for (const r of ile) for (const p of r.points) {
    if (p.s > 110 && long(r) - p.s > 110) for (const q of d.routes) if (q !== r && Math.hypot(q.points[q.points.length >> 1].x - p.x, q.points[q.points.length >> 1].z - p.z) < 3500) for (let i = 0; i < q.points.length; i += 2) assert.ok(Math.hypot(q.points[i].x - p.x, q.points[i].z - p.z) > 26, `${r.id} à ${p.s.toFixed(0)} m touche ${q.id}`);
    for (const b of d.batiments) if (Math.abs(b.x - p.x) < 30 && Math.abs(b.z - p.z) < 30) assert.ok(Math.hypot(b.x - p.x, b.z - p.z) > r.largeur / 2 + Math.min(b.largeur, b.profondeur) / 2, `${r.id} : bâtiment`);
    const k = { x: p.x + p.tz * -1.8, z: p.z + p.tx * 1.8, cap: Math.atan2(p.tx, -p.tz), vx: 0, vz: 0, w: 0, m: 1500, I: 2500, dl: 1.2, dL: 2.35 }; if (!d.noeuds.some((n) => Math.hypot(n.x - p.x, n.z - p.z) < 26)) for (const o of carte.autour(k.x, k.z)) assert.ok(!testerObstacle(k, o, p.y + 0.5), `${r.id} à ${p.s.toFixed(0)} m : ${o.nom} au milieu de la route`);
  }
});

test("l'île est équipée : station, garages, bornes, lieux, maisons", () => {
  const ici = <T extends { x: number; z: number }>(l: readonly T[] = []) => l.filter((q) => q.x < BOITE_ILE.x1 && q.z < BOITE_ILE.z1), E = EQUIPEMENTS_ILE;
  assert.equal(ici(d.stations).length, E.stations.length); assert.equal(ici(d.garages).length, E.garages.length); assert.equal(ici(d.lieux).length, E.lieux.length); assert.equal(ici(d.relais).length, E.relais.length); assert.equal(ici(d.bornes).length, E.bornes.length); assert.equal(ici(d.departs).length, E.departs.length);
  assert.ok(ici(d.batiments).length > 40, `${ici(d.batiments).length} maisons`); for (const b of ici(d.batiments)) assert.ok(d.hauteurNaturelle(b.x, b.z) > 3); assert.ok(ici(campagneDe(carte)!.massifs).length > 30, "des bois");
});

test("GPS et circulation : on y va depuis Port-Azur, et les usagers y roulent sans se bloquer", () => {
  const g = new Guide(d.routes), dep = d.departs[0], but = d.stations.find((q) => q.id === "st-courbelande")!; const it = g.tracer(dep.x, dep.z, but.x, but.z); assert.ok(it && it.longueur > 9000 && it.longueur < 40_000, `${it?.longueur}`);
  const t = new TraficReseau(d.routes, d.noeuds), p = ile.find((r) => r.id === "courbe-tour-midi")!.points[60], j = { x: p.x, z: p.z, y: 900, vx: 0, vz: 0, u: 0, v: 0, vitesse: 0, cap: 0, genre: "voiture", gabarit: { demiLargeur: 0.9, demiLongueur: 2 } }; const arret = new Map<object, number>(); let vite = 0, n = 0, pire = 0; t.regler(24, p.x, p.z);
  // On attend son tour au cédez-le-passage du pont, mais personne ne reste planté.
  for (let i = 0; i < 30 * 120; i++) { t.pas(1 / 30, j as never); if (i > 900 && i % 30 === 0) for (const u of t.usagers) { n++; if (u.vit > 8) vite++; const a = u.vit < 0.5 ? (arret.get(u) ?? 0) + 1 : 0; arret.set(u, a); pire = Math.max(pire, a); } }
  assert.ok(n > 100 && vite / n > 0.55, `${vite} sur ${n} roulent`); assert.ok(pire < 40, `un usager arrêté ${pire} s`);
});

test("le reste du monde est inchangé : routes, lieux, altitudes, maisons, bonus, radars, bus", () => {
  const n = avant.routes.length; assert.equal(d.routes.length, n + ile.length); assert.deepEqual(d.routes.slice(0, n).map((r) => r.id), avant.routes.map((r) => r.id)); for (let i = 0; i < n; i++) assert.equal(JSON.stringify(d.routes[i].points), JSON.stringify(avant.routes[i].points), avant.routes[i].id);
  for (const k of ["noeuds", "batiments", "stations", "garages", "relais", "lieux", "departs", "concessions", "parcs", "bornes", "arbres"] as const) assert.equal(sansY(d[k]!.slice(0, avant[k]!.length)), sansY(avant[k]), k);
  for (let x = -11_700; x <= 11_700; x += 260) for (let z = -11_700; z <= 11_700; z += 260) { if (x < BOITE_ILE.x1 + 400 && z < -6200) continue; assert.equal(d.hauteurNaturelle(x, z), avant.hauteurNaturelle(x, z), `relief en ${x}, ${z}`); assert.equal(d.lireBiome(x, z), avant.lireBiome(x, z)); }
  // Autour des deux attaches, le sol d'un point de route ou d'un équipement ne bouge pas non plus
  for (const r of avant.routes) for (let i = 0; i < r.points.length; i += 5) { const p = r.points[i]; assert.ok(Math.abs(carte.lireSol(p.x, p.z, p.y + 0.5).hauteur - carteAvant.lireSol(p.x, p.z, p.y + 0.5).hauteur) < 0.02, `${r.id} à ${p.s.toFixed(0)} m`); }
  const A = campagneDe(carteAvant)!, B = campagneDe(carte)!, place = (l: readonly { x: number; z: number }[]) => l.map((q) => [Math.round(q.x), Math.round(q.z)]);
  assert.deepEqual(place(B.fermes), place(A.fermes)); assert.deepEqual(place(B.habitations.maisons), place(A.habitations.maisons)); assert.deepEqual(place(B.massifs.slice(0, A.massifs.length)), place(A.massifs)); assert.ok(B.champs.rejoue && B.habitations.reseau.rejoue);
  assert.deepEqual(logementsDe(carte).map((l) => [l.id, l.x, l.z]), logementsDe(carteAvant).map((l) => [l.id, l.x, l.z])); assert.deepEqual(bonusDe(carte), bonusDe(carteAvant), "bonus déjà trouvés");
  assert.deepEqual(placerRadars(carte, 5).map((q) => [q.route, q.s, q.sens]), placerRadars(carteAvant, 5).map((q) => [q.route, q.s, q.sens]));
  assert.deepEqual(lignesDe(carte).slice(0, lignesDe(carteAvant).length).map((l) => place(l.arrets)), lignesDe(carteAvant).map((l) => place(l.arrets)), "lignes de bus");
});
