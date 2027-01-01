// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Animaux, CARRURE } from "../src/animaux.ts";
import { alea, avecCampagne, campagneDe, cotesEnclos, ecarter, PLAN_FERME } from "../src/campagne.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import type { Obstacle } from "../src/chocs.ts";
import { avecFonds, fondsDe, localDe, mondeDe, obstaclesFond } from "../src/fondLieux.ts";
import { ModeleAnimaux } from "../src/modeleAnimaux.ts";
import { construireEnclos, construireFerme, geosForet } from "../src/modeleCampagne.ts";
import type { Menace } from "../src/pietons.ts";
import { contactSegment } from "../src/physique/collisions.ts";

// Une seconde île, jamais proposée en jeu : la campagne doit tenir sur un autre terrain que celui d'Azur.
const ILES = [MONDES_PRETS[0], { graine: 7, id: "essai", nom: "Île d'essai" }];
const [azur, cretes] = ILES.map((p) => { const d = genererMonde(p.graine, p.id, p.nom), avant = avecFonds(construireCarteMonde(d), d), carte = avecCampagne(avant, d); return { d, avant, carte, C: campagneDe(carte)! }; });
const mondes = [azur, cretes];
const tris = (g: { index: { count: number } | null; getAttribute(n: string): { count: number } }) => (g.index?.count ?? g.getAttribute("position").count) / 3;

test("campagne : assez de fermes, d'enclos et de forêts, et des bêtes variées", () => {
  for (const { d, C } of mondes) {
    assert.ok(C.fermes.length >= 8 && C.enclos.length >= 18 && C.massifs.length >= 20, `${d.id} : ${C.fermes.length} fermes, ${C.enclos.length} enclos, ${C.massifs.length} massifs`);
    assert.equal(new Set(C.enclos.map((e) => e.espece)).size, 3, `${d.id} : il manque une espèce`);
    assert.ok(new Set(C.massifs.map((m) => m.essences[0])).size >= 2, `${d.id} : forêts toutes pareilles`);
  }
});

test("déterminisme : mêmes tirages, routes et lieux inchangés", () => {
  const p = ILES[1], d = genererMonde(p.graine, p.id, p.nom), empreinte = JSON.stringify([d.routes[0].points, d.garages, d.stations, d.relais, d.lieux, d.departs]), c = avecCampagne(avecFonds(construireCarteMonde(d), d), d), C = campagneDe(c)!;
  assert.equal(JSON.stringify([d.routes[0].points, d.garages, d.stations, d.relais, d.lieux, d.departs]), empreinte);
  const forme = (q: typeof C) => JSON.stringify([q.fermes.map((f) => [f.x, f.z, f.style]), q.enclos, q.massifs]); assert.equal(forme(C), forme(cretes.C));
  // Une forêt semée d'un coup ou par petits bouts donne les mêmes arbres
  const m = C.massifs[0], a = cretes.C.peuplement(cretes.C.massifs[0]); let b = C.peuplement(m, 0); for (let i = 0; i < 500 && !b.fini; i++) b = C.peuplement(m, 0); assert.ok(b.fini && a.n > 100); assert.deepEqual(b.t.subarray(0, b.n * 7), a.t.subarray(0, a.n * 7));
  assert.equal(fondsDe(c).length, fondsDe(cretes.avant).length, "décors des arrêts perdus");
});

test("rien sur les chaussées, leurs abords, les lieux ni les départs ; virages dégagés", () => {
  for (const { d, avant, carte, C } of mondes) {
    const bord = avant.bordRoute!;
    for (const e of C.enclos) for (let i = 0; i <= 8; i++) for (const [x, z] of [[e.x0, e.z0 + ((e.z1 - e.z0) * i) / 8], [e.x1, e.z0 + ((e.z1 - e.z0) * i) / 8], [e.x0 + ((e.x1 - e.x0) * i) / 8, e.z0], [e.x0 + ((e.x1 - e.x0) * i) / 8, e.z1]]) { const p = mondeDe(e.l, x, z); assert.ok(bord(p.x, p.z) > 7, `${d.id} : clôture à ${bord(p.x, p.z).toFixed(1)} m de la route`); }
    for (const f of C.fermes) for (const o of obstaclesFond(f.fond)) if (o.forme === "boite") assert.ok(bord(o.x, o.z) - Math.hypot(o.dl, o.dL) > 5, `${d.id} : ${o.nom} trop près de la route`);
    const sites = [...C.fermes, ...C.enclos]; for (const q of [...d.stations, ...d.garages, ...d.relais, ...d.lieux, ...d.departs]) for (const s of sites) assert.ok(Math.hypot(q.x - s.x, q.z - s.z) > s.r + 8, `${d.id} : ferme ou pré sur un lieu`);
    for (const m of C.massifs.slice(0, 9)) {
      const p = C.peuplement(m), virages = d.routes.flatMap((r) => r.points.filter((q) => Math.abs(q.courbure) > 0.012 && Math.hypot(q.x - m.x, q.z - m.z) < m.r + 40).map((q) => ({ q, demi: r.largeur / 2 })));
      for (let i = 0; i < p.n; i++) { const x = p.t[i * 7], z = p.t[i * 7 + 2]; assert.ok(bord(x, z) >= 13, `${d.id} : arbre à ${bord(x, z)} m`); for (const { q, demi } of virages) assert.ok(Math.hypot(q.x - x, q.z - z) > demi + 18, `${d.id} : arbre dans un virage`); for (const s of sites) assert.ok(Math.hypot(s.x - x, s.z - z) > s.r, "arbre dans un pré ou une cour"); }
    }
    // La chaussée elle-même n'a pas bougé
    for (const r of d.routes.slice(0, 30)) for (let i = 0; i < r.points.length; i += 9) { const q = r.points[i]; if (r.niveau === 0) assert.equal(carte.hauteurSol(q.x, q.z), avant.hauteurSol(q.x, q.z)); }
  }
});

test("écarter : une concession ajoutée au bord de la route chasse la ferme voisine", () => {
  const { C, d, avant } = cretes, f = C.fermes[0]; assert.ok(!ecarter(C.fermes, [{ x: f.x + 20, z: f.z }]).includes(f)); assert.equal(ecarter(C.fermes, []).length, C.fermes.length);
  const c2 = campagneDe(avecCampagne(avant, d, () => false, [{ x: f.x, z: f.z, r: 40 }]))!; for (const s of [...c2.fermes, ...c2.enclos]) assert.ok(Math.hypot(s.x - f.x, s.z - f.z) > s.r + 36);
});

test("clôtures, bâtiments et arbres solides ; enclos fermés", () => {
  const { carte, C } = azur, corps = (x: number, z: number) => ({ x, z, cap: 0, vx: 0, vz: 0, w: 0, m: 1000, i: 1000, dl: 0.3, dL: 0.3 }) as unknown as Parameters<typeof contactSegment>[0];
  const touche = (x: number, z: number) => carte.autour(x, z).some((o: Obstacle) => o.nom === "une clôture" && o.forme === "segment" && contactSegment(corps(x, z), o.x1, o.z1, o.x2, o.z2, o.r));
  for (const e of C.enclos) {
    for (const [x1, z1, x2, z2] of cotesEnclos(e).murs) for (const k of [0.1, 0.5, 0.9]) { const p = mondeDe(e.l, x1 + (x2 - x1) * k, z1 + (z2 - z1) * k); assert.ok(touche(p.x, p.z), "clôture traversée"); }
    const p = mondeDe(e.l, e.x0, (e.z0 + e.z1) / 2); assert.ok(touche(p.x, p.z), "enclos ouvert");
  }
  for (const f of C.fermes.slice(0, 6)) { const p = mondeDe(f.fond.l, f.fond.x0 + 33, f.fond.m * -3), o = carte.autour(p.x, p.z); assert.ok(o.some((q) => q.forme === "boite" && q.nom === "un bâtiment"), "grange traversée"); const a = mondeDe(f.fond.l, 5, 0); assert.ok(!carte.autour(a.x, a.z).some((q) => { if (q.nom === "un arbre") return false; const c = q.forme === "segment" ? null : localDe(f.fond.l, q.x, q.z); return c && c.x > 0 && c.x < 11 && Math.abs(c.z) < 2; }), "accès barré"); }
  const p = C.peuplement(C.massifs[0]); for (let i = 0; i < p.n; i += 17) assert.ok(carte.autour(p.t[i * 7] + 1, p.t[i * 7 + 2]).some((o) => o.nom === "un arbre" && o.forme === undefined && Math.hypot(o.x - p.t[i * 7], o.z - p.t[i * 7 + 2]) < 0.01), "arbre fantôme");
});

/** Écart (m) entre la silhouette du véhicule et l'axe de la bête, tête et croupe comprises. */
const ecartA = (m: Menace, x: number, z: number) => { const s = Math.sin(m.cap), c = Math.cos(m.cap), dx = x - m.x, dz = z - m.z; return Math.hypot(Math.max(0, Math.abs(dx * s - dz * c) - m.dL), Math.max(0, Math.abs(dx * c + dz * s) - m.dl)); };
test("les bêtes esquivent toujours, restent dans leur pré, et vivent sans à-coups", () => {
  const { carte, C } = azur, h = alea(5);
  for (const espece of ["vache", "mouton", "cheval"] as const) {
    const e = C.enclos.find((q) => q.espece === espece)!, A = new Animaux(carte, C, h), v: Menace = { x: e.x + 900, z: e.z, vx: 0, vz: 0, cap: 0, dl: 0.95, dL: 2.3 };
    A.pas(0.02, e.x, e.z, [v], "hd"); const t = A.troupeaux.find((q) => q.e === e)!; assert.ok(t.betes.length >= 3);
    const etats = new Set<string>(); let bouge = 0; const x0 = t.betes.map((b) => [b.x, b.z]); for (let i = 0; i < 2400; i++) { A.pas(0.03, e.x, e.z, [v], "hd"); for (const b of t.betes) etats.add(b.etat); } t.betes.forEach((b, i) => { bouge += Math.hypot(b.x - x0[i][0], b.z - x0[i][1]); });
    assert.ok(etats.has("broute") && etats.has("marche") && etats.has("regarde") && bouge > 1, `${espece} figés`);
    // Traversées du pré à diverses allures, droit sur une bête
    for (const vit of [3, 9, 18, 30]) for (let k = 0; k < 4; k++) {
      const cible = t.betes[k % t.betes.length], a = h() * 6.283; Object.assign(v, { cap: a, vx: Math.sin(a) * vit, vz: -Math.cos(a) * vit, x: cible.x - Math.sin(a) * vit * 2.5, z: cible.z + Math.cos(a) * vit * 2.5 });
      for (let i = 0; i < 250; i++) { v.x += v.vx * 0.02; v.z += v.vz * 0.02; A.pas(0.02, e.x, e.z, [v], "hd"); for (const b of t.betes) { assert.ok(ecartA(v, b.x, b.z) > CARRURE[espece].L * b.e * 0.55, `${espece} touchée à ${vit} m/s`); assert.ok(A.permis(e, b.x, b.z, -0.3) , "hors du pré"); } }
    }
  }
});

test("bêtes sauvages et oiseaux : loin des routes, ils fuient, et le corbeau s'envole", () => {
  const { carte, C, d } = azur, h = alea(9); let hardes = 0, envols = 0;
  for (const m of C.massifs.slice(0, 14)) {
    C.peuplement(m); const q = carte.recaler(m.x, m.z), A = new Animaux(carte, C, h), v: Menace = { x: q.x, z: q.z, vx: 0, vz: 0, cap: 0, dl: 0.9, dL: 2.2 }; for (let i = 0; i < 40; i++) A.pas(0.05, q.x, q.z, [v], "hd");
    const pose = A.vols.find((o) => o.pose); if (pose) { Object.assign(v, { x: pose.x + 20, z: pose.z, vx: -12 }); for (let i = 0; i < 60; i++) A.pas(0.05, q.x, q.z, [v], "hd"); assert.ok(!pose.pose && pose.oiseaux.every((o) => o.y > C.facette(o.x, o.z) + 1), "corbeaux restés au sol"); envols++; }
    const t = A.hardes[0]; if (!t) continue; hardes++; const b = t.betes[0], d0 = 22; Object.assign(v, { x: b.x + d0, z: b.z, vx: -8, vz: 0, cap: -Math.PI / 2 });
    for (let i = 0; i < 200; i++) { v.x += v.vx * 0.02; A.pas(0.02, b.x, b.z, [v], "hd"); for (const o of t.betes) { assert.ok(carte.bordRoute!(o.x, o.z) > 5, `${o.espece} sur la route`); assert.ok(ecartA(v, o.x, o.z) > 0.1, `${o.espece} touché`); } }
  }
  assert.ok(hardes >= 3, `${hardes} hardes`); assert.ok(envols >= 1, "aucun corbeau vu"); void d;
});

test("budget de triangles et d'appels de dessin", () => {
  const { carte, C } = azur, G = geosForet();
  for (const [n, g] of Object.entries(G)) { assert.ok(tris(g.loin) <= 32, `${n} lointain : ${tris(g.loin)}`); assert.ok(tris(g.pres) <= 270, `${n} proche : ${tris(g.pres)}`); }
  const f = construireFerme(C.fermes[0], carte); let t = 0; f.traverse((o) => { const g = (o as unknown as { geometry?: Parameters<typeof tris>[0] }).geometry; if (g) t += tris(g); }); assert.ok(f.children.length <= 3 && t < 9000, `ferme : ${t} triangles, ${f.children.length} maillages`);
  for (const e of C.enclos.slice(0, 6)) { const n = tris(construireEnclos(e, C, carte).geometry); assert.ok(n < 7000, `enclos : ${n} triangles`); }
  const A = new Animaux(carte, C, alea(3)), e = C.enclos[0], M = new ModeleAnimaux(); for (let i = 0; i < 20; i++) A.pas(0.05, e.x, e.z, [], "hd"); M.suivre(A.betes, A.oiseaux);
  let appels = 0, n = 0; for (const o of M.racine.children) { const m = o as unknown as { visible: boolean; count: number; geometry: Parameters<typeof tris>[0] }; if (m.visible) { appels++; n += m.count * tris(m.geometry); } } assert.ok(A.betes.length && appels <= 18 && n < 45000, `bêtes : ${appels} appels, ${n} triangles`);
  assert.equal(PLAN_FERME.boites.length, 7);
});

test("aucune voiture garée le nez dans un mur, sur toute la carte", () => {
  type B = Extract<Obstacle, { forme: "boite" }>; const m = MONDES_PRETS[0], d = genererMonde(m.graine, m.id, m.nom), c = avecCampagne(avecFonds(construireCarteMonde(d), d), d), k = campagneDe(c)!;
  const axes = (o: B) => [[Math.cos(o.cap), Math.sin(o.cap)], [Math.sin(o.cap), -Math.cos(o.cap)]], portee = (o: B, x: number, z: number) => { const [a, b] = axes(o); return o.dl * Math.abs(a[0] * x + a[1] * z) + o.dL * Math.abs(b[0] * x + b[1] * z); };
  for (const f of [...fondsDe(c), ...k.fermes.map((q) => q.fond), ...k.habitations.maisons.map((q) => q.fond)]) {
    const obs = obstaclesFond(f).filter((o): o is B => o.forme === "boite");
    for (const a of obs) if (/garée?$/.test(a.nom ?? "")) for (const b of obs) if (a !== b) { const p = Math.min(...[...axes(a), ...axes(b)].map(([x, z]) => portee(a, x, z) + portee(b, x, z) - Math.abs((a.x - b.x) * x + (a.z - b.z) * z))); assert.ok(p < 0.12, `${f.l.id || "ferme"} : ${a.nom} dans ${b.nom} de ${p.toFixed(2)} m en ${a.x.toFixed(0)},${a.z.toFixed(0)}`); }
  }
});
