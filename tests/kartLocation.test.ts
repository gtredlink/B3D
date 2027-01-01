// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { kartPret, mesurerKart, PLAT, roulerKart } from "../outils/tourKart.ts";
import { construireCarteMonde } from "../src/carte/mondeProcedural.ts";
import { MONDES_REELS, telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { projeterCircuit } from "../src/chrono.ts";
import { chocs } from "../src/chocs.ts";
import { CourseKart } from "../src/courseKart.ts";
import { paysDe } from "../src/pays.ts";
import { KART_BOITE, KART_LOCATION, KARTS, LIVREES_KART } from "../src/karts.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { TYPES } from "../src/trafic.ts";
import { KARTS_MAX, TraficKarts } from "../src/traficKarts.ts";
import { voitureParId, VOITURES, VOITURES_EN_VENTE } from "../src/voitures.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { Voiture } from "../src/physique/voiture.ts";

const donnees = await telechargerCarteReelle("public/cartes/karting", async (f) => JSON.parse(readFileSync(f, "utf8"))), carte = construireCarteMonde(donnees), q = carte.circuit!, c = q.points, P = c.points, n = P.length, rang = donnees.reel!.trace.ligne, k = donnees.reel!.trace.karting!;
const alea = (g: number) => () => (g = (g * 16807) % 2147483647) / 2147483647;
const trafic = (nb: number, o: Partial<TraficKarts> = {}, g = 7) => { const t = new TraficKarts(c, rang, (x, z) => carte.lireSol(x, z), carte.autour, alea(g)); Object.assign(t, o); t.regler(nb, P[rang].x, P[rang].z); return t; };
const loin = () => { const v = kartPret(); v.placer(400, 400, 0, () => PLAT); return v; };

test("karting : longueur, largeur et sens horaire de la configuration longue", () => {
  const L = n * c.pas; assert.ok(L > 1480 && L < 1560, `${L} m`); assert.ok(Math.min(...c.demi) > 3.2 && Math.max(...c.demi) < 5);
  assert.ok(P.reduce((s, p, i) => { const r = P[(i + 1) % n]; return s + p.x * r.z - p.z * r.x; }, 0) > 0, "x est, z sud : aire positive dans le sens des aiguilles d'une montre");
  for (let i = 0; i < n; i++) assert.ok(Math.hypot(P[(i + 1) % n].x - P[i].x, P[(i + 1) % n].z - P[i].z) < 1.3);
  assert.ok(P[rang].tx > 0.8, "la grille part vers l'est"); assert.equal(MONDES_REELS.some((m) => m.id === carte.id && /OpenStreetMap/.test(m.mention) && /IGN/.test(m.mention)), true);
});
test("karting : barrières, pneus et bâtiments hors de la piste, grille et stands dégagés", () => {
  const O = carte.autour, vus = new Set<unknown>(); for (let i = 0; i < n; i += 3) for (const o of O(P[i].x, P[i].z)) { if (vus.has(o)) continue; vus.add(o); if (o.forme === "segment") for (const t of [0, 0.5, 1]) { const b = projeterCircuit(c, o.x1 + (o.x2 - o.x1) * t, o.z1 + (o.z2 - o.z1) * t).bord; assert.ok(b > 1, `${o.nom} à ${b.toFixed(2)} m du bord`); } else assert.ok(projeterCircuit(c, o.x, o.z).bord > 0.8, o.nom); }
  assert.ok(vus.size > 100); assert.ok(q.karting!.grille.length > KARTS_MAX);
  for (const g of [...q.karting!.grille, ...carte.departs]) { const v = kartPret(); v.placer(g.x, g.z, g.cap, carte.lireSol); assert.equal(chocs(v, { usagers: [], liberer() {} }, carte.autour), 0, `place occupée ${g.x} ${g.z}`); }
  q.karting!.grille.forEach((a, i) => q.karting!.grille.forEach((b, j) => { if (i < j) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 2.6); }));
  assert.equal(carte.lireSol(k.stands[0], k.stands[1]).roulement < 0.02, true, "stands en enrobé");
});
test("kart : une marque à eux, inventée, avec son pays", () => {
  for (const k of KARTS) { assert.equal(k.marque, "Rasebitume"); assert.equal(k.nom, `${k.marque} ${k.modele}`); assert.equal(paysDe("voiture", k), "France"); }
});
test("kart : hors catalogue, hors vente et hors circulation", () => {
  assert.ok(![...VOITURES, ...VOITURES_EN_VENTE].some((f) => f.kart)); assert.ok(!TYPES.some((t) => KARTS.some((f) => f.id === t.fiche))); assert.equal(voitureParId(KART_LOCATION.id), KART_LOCATION); assert.equal(new Set(LIVREES_KART.map((l) => l.numero)).size, LIVREES_KART.length); assert.ok(LIVREES_KART.length > KARTS_MAX);
});
test("kart : pointe, reprises et freinage d'un 14 ch de location", () => {
  const m = mesurerKart(); assert.ok(m.vmax > 74 && m.vmax < 86, `${m.vmax} km/h`); assert.ok(m.a50 > 5.5 && m.a50 < 8.5, `0 à 50 en ${m.a50} s`); assert.ok(m.arret > 17 && m.arret < 32, `arrêt en ${m.arret} m`); assert.ok(m.ecart < 0.05, "freine droit");
  const ch = Math.max(...KART_LOCATION.couple.map(([t, c]) => (c * t) / 7023.5)); assert.ok(ch > 13.5 && ch < 14.6, `${ch} ch`);
});
test("kart : essieu rigide, roue intérieure délestée, ni calage ni passage de rapport", () => {
  const v = kartPret(); v.placer(0, 0, 0, () => PLAT, 11); for (let i = 0; i < 1500; i++) v.pas({ ...COMMANDES_NEUTRES, direction: 0.8, gaz: 0.4 }, () => PLAT);
  assert.equal(v.roues[2].w, v.roues[3].w); assert.ok(v.lacet > 0.3); assert.ok(v.roues[3].charge < v.roues[2].charge * 0.6, "à droite, l'arrière droit se déleste"); v.changerRapport(1); assert.equal(v.rapport, 1);
  for (let i = 0; i < 6000; i++) v.pas({ ...COMMANDES_NEUTRES, freinMain: 1 }, () => PLAT); assert.ok(v.vitesse < 0.2 && v.tours > 900, `${v.tours} tr/min`);
});
test("kart : avec les aides, ni tonneau ni demi-tour, volant à fond, gaz ou frein", () => {
  for (const niveau of ["arcade", "route"]) for (const [gaz, frein] of [[1, 0], [0, 1], [0, 0]]) { const v = kartPret(niveau); v.placer(0, 0, 0, () => PLAT, 19); let g = 0; for (let i = 0; i < 4000; i++) { v.pas({ ...COMMANDES_NEUTRES, direction: 1, gaz, freinAvant: frein }, () => PLAT); if (v.u > 4) g = Math.max(g, Math.abs(v.glissade)); } assert.ok(!v.chute && Math.abs(v.roulis) < 0.25); // Hors Arcade, aucune aide cachée : freiné volant à fond, il pivote, sans faire demi-tour.
    assert.ok(g < (niveau !== "arcade" && frein ? 1.3 : 0.6), `${niveau} gaz ${gaz} frein ${frein} : ${(g * 57.3).toFixed(0)}°`); }
});
test("kart : un pilote boucle des tours valables, dans les temps réels publiés", () => {
  const b = roulerKart(carte, { talent: 0.97, tours: 2 }); assert.equal(b.chute, ""); assert.ok(b.tours.every((t) => t.valide && t.secteurs.length === 2), `sortie de ${b.bordMax} m`); const t = b.tours[1].temps; assert.ok(t > 85 && t < 107, `${t} s`); assert.ok(b.roulisMax < 0.2);
});
test("karts : le plateau tourne sans s'arrêter, sans sortir et sans épave", () => {
  for (const conduite of ["corrects", "dangereux"]) {
    const t = trafic(12, { conduite }), j = loin(), dep = t.pilotes.map((p) => p.progres(t.piste)); let pire = -9; for (let i = 0; i < 6000; i++) { t.pas(0.01, j); if (i % 20 === 0) for (const p of t.pilotes) pire = Math.max(pire, projeterCircuit(c, p.v.x, p.v.z).bord); }
    assert.ok(t.usagers.every((u) => u.klaxon <= 0), "un kart n'a pas d'avertisseur"); const faits = t.pilotes.map((p, i) => p.progres(t.piste) - dep[i]); assert.ok(Math.min(...faits) > 500, `${conduite} : ${faits.map((f) => f.toFixed(0))}`); assert.ok(pire < 3, `${pire}`); assert.ok(t.pilotes.every((p) => !p.v.chute && Number.isFinite(p.v.x)));
  }
});
test("karts : personne sur la piste, ni gel ni erreur", () => { const t = trafic(0), j = kartPret(); for (let i = 0; i < 200; i++) t.pas(0.01, j); assert.equal(t.usagers.length, 0); t.regler(5, 0, 0); t.regler(0, 0, 0); t.degager(0, 0); t.pas(0.01, j); assert.equal(chocs(j, t, () => []), 0); });
test("karts : un choc avec le joueur pousse les deux et ne détruit personne", () => {
  const t = trafic(1), p = t.pilotes[0], j = kartPret(), s = Math.sin(p.v.cap), co = Math.cos(p.v.cap); j.placer(p.v.x - s * 2.3, p.v.z + co * 2.3, p.v.cap, carte.lireSol, p.v.u + 4); let vn = 0; for (let i = 0; i < 200; i++) { for (let q = 0; q < 10; q++) j.pas(COMMANDES_NEUTRES, carte.lireSol); t.pas(0.01, j); vn = Math.max(vn, chocs(j, t, () => [])); }
  assert.ok(vn > 1 && vn < 6, `${vn}`); assert.ok(!j.chute && !p.v.chute && t.usagers[0].libre === 0); assert.ok(p.v.u > 3);
});
test("course : grille, feux, tours, classement et arrivée", () => {
  const t = trafic(5), g = q.karting!.grille; t.aligner(5, g, 5); const x = t.pilotes.map((p) => p.v.x), j = loin(); for (let i = 0; i < 100; i++) t.pas(0.01, j); assert.deepEqual(t.pilotes.map((p) => p.v.x), x, "personne ne part avant les feux"); assert.ok(t.pilotes.every((p) => p.progres(t.piste) < 0 && p.progres(t.piste) > -60));
  const L = n * c.pas, r = new CourseKart(3, L), ev: string[] = []; let s = L - 20; const autres = [{ nom: 1, progres: -10 }]; for (let i = 0; i < 40000 && !r.finie; i++) { if (r.lancee) { s = (s + 0.2) % L; autres[0].progres += 0.19; } const e = r.avancer(0.01, s, autres); if (e) ev.push(e); if (i === 5000) assert.equal(r.place(autres), autres[0].progres > (r.tour - 1) * L + s ? 2 : 1); }
  assert.deepEqual(ev.filter((e) => e !== "feu"), ["depart", "tour", "tour", "fin"]); assert.equal(r.place(autres), 1); assert.ok(Math.abs(r.temps - (3 * L + 20) / 20) < 0.5);
});

test("kart 125 à boîte : 48 ch, six rapports qui passent, 100 km/h en moins de 7 s, freine droit et tourne sans se retourner", () => {
  const ch = Math.max(...KART_BOITE.couple.map(([t, c]) => (c * t) / 7023.5)); assert.ok(ch > 46 && ch < 50, `${ch} ch`);
  const neuf = (u: number) => { const v = new Voiture(KART_BOITE); v.aides = { ...NIVEAUX.route.aides, boiteAuto: true }; v.tempAv = v.tempAr = 70; v.placer(0, 0, 0, () => PLAT, u); return v; };
  const v = neuf(0); let a100 = 0; for (let t = 0; t < 25; t += 0.001) { v.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, () => PLAT); if (!a100 && v.u > 100 / 3.6) a100 = t; }
  assert.equal(v.rapport, 6); assert.ok(a100 > 3.5 && a100 < 7, `0 à 100 en ${a100} s`); assert.ok(v.u * 3.6 > 145 && v.u * 3.6 < 175, `${v.u * 3.6} km/h`);
  const f = neuf(100 / 3.6); let d = 0; while (f.u > 0.2 && d < 90) { f.pas({ ...COMMANDES_NEUTRES, freinAvant: 1 }, () => PLAT); d += f.u * 0.001; } assert.ok(d < 45 && Math.abs(f.cap) < 0.05, `arrêt en ${d} m`);
  const w = neuf(19); for (let i = 0; i < 4000; i++) w.pas({ ...COMMANDES_NEUTRES, direction: 1, gaz: 1 }, () => PLAT); assert.ok(!w.chute && Math.abs(w.roulis) < 0.25);
});
