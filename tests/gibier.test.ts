// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Gros gibier : rare, jamais sous les yeux, choc selon les masses, caméra de l'adaptatif. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { alea, avecCampagne, campagneDe } from "../src/campagne.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import type { TronconRoute } from "../src/carte/types.ts";
import { appliquerImpactDegats, creerDegats, heurterPareBrise } from "../src/degats.ts";
import { avecFonds } from "../src/fondLieux.ts";
import { chanceDetection, Gibier, GIBIER, poidsHeure, porteeDetection, REGLES, routeAGibier, vitesseDegats, type Joueur, type Traversee } from "../src/gibier.ts";
import { MOTOS } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";
import { equipementDe, Regulateur } from "../src/physique/regulateur.ts";
import { COMMANDES_NEUTRES, type Vehicule } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { voitureParId } from "../src/voitures.ts";

const p = MONDES_PRETS[0], d = genererMonde(p.graine, p.id, p.nom), carte = avecCampagne(avecFonds(construireCarteMonde(d), d), d), C = campagneDe(carte)!;
const plan = () => ({ hauteur: 0, mu: 1, roulement: 0.012 });
const DT = 1 / 60;

/** Places de conduite en lisière, assez loin d'un bout de tronçon. */
const places: { r: TronconRoute; k: number; j: Joueur }[] = [];
{
  const g = new Gibier(carte, C, alea(3));
  for (const r of carte.routes) for (let k = 0; k < r.points.length && places.length < 400; k += 7) {
    const q = r.points[k], L = r.points.at(-1)!.s;
    if (q.s < 40 || q.s > L - 260 || r.niveau !== 0 || !routeAGibier(r, q.s) || !g.lisiere(r, q).length) continue;
    const loin = r.points.find((o) => o.s >= q.s + 170)!; if (!g.convient(r, loin) || Math.hypot(loin.x - q.x, loin.z - q.z) < 130) continue;
    places.push({ r, k, j: { x: q.x, y: q.y, z: q.z, cap: Math.atan2(q.tx, -q.tz), u: 22 } });
    k += 100;
  }
}

test("heures et routes : rarissime le jour, jamais sur autoroute, pont, ville ni circuit", () => {
  for (let h = 7; h < 17.75; h += 0.25) assert.ok(poidsHeure(h) > 0 && poidsHeure(h) <= poidsHeure(2) * 0.1);
  assert.ok(poidsHeure(6) > poidsHeure(2) && poidsHeure(19) > poidsHeure(23) && poidsHeure(2) > 0);
  let bonnes = 0;
  for (const r of carte.routes) {
    const oui = routeAGibier(r, r.points[r.points.length >> 1].s);
    if (r.niveau !== 0 || r.autoroute || r.bretelle || r.agglo || r.piste || r.id.startsWith("circuit-")) assert.ok(!oui, r.id);
    if (oui) bonnes++;
  }
  assert.ok(bonnes > 15 && places.length > 25, `${bonnes} routes, ${places.length} places`);
});

/** Conducteur qui parcourt le réseau au hasard, de tronçon en tronçon. */
function rouler(g: Gibier, heures: number, heure: number, permis: boolean, h: () => number, voir?: (t: Traversee, j: Joueur, temps: number) => void) {
  const routes = carte.routes.filter((r) => r.niveau >= 0 && !r.piste && !r.id.startsWith("circuit-") && r.points.length > 3);
  let r = routes[0], s = 0, sens = 1, k = 0, vue: Traversee | null = null, km = 0;
  const j: Joueur = { x: 0, y: 0, z: 0, cap: 0, u: 22 };
  for (let t = 0; t < heures * 3600; t++) {
    s += sens * j.u;
    const L = r.points[r.points.length - 1].s;
    if (s > L || s < 0) {
      const n = sens > 0 ? r.noeudArrivee : r.noeudDepart, suite = routes.filter((o) => o !== r && (o.noeudDepart === n || o.noeudArrivee === n));
      if (n === undefined || !suite.length) sens = -sens;
      else { r = suite[Math.floor(h() * suite.length)]; sens = r.noeudDepart === n ? 1 : -1; }
      s = sens > 0 ? 0 : r.points[r.points.length - 1].s; k = sens > 0 ? 0 : r.points.length - 1;
    }
    while (k < r.points.length - 1 && r.points[k].s < s) k++; while (k > 0 && r.points[k].s > s) k--;
    const q = r.points[k]; j.x = q.x; j.y = q.y; j.z = q.z; j.cap = Math.atan2(q.tx * sens, -q.tz * sens); km += j.u / 1000;
    g.pas(1, j, heure, permis);
    if (g.active && g.active !== vue) { vue = g.active; voir?.(vue, j, t); }
  }
  return km;
}

test("fréquence : une traversée pour une trentaine de km de nuit en lisière, soit 140 à 300 km de nuit en tout, 20 minutes au moins entre deux, jamais près", () => {
  const g = new Gibier(carte, C, alea(11)), h = alea(12), temps: number[] = [], especes = new Set<string>(); let compagnies = 0, tard = 0, figees = 0;
  const total = rouler(g, 600, 23, true, h, (t, j, s) => {
    temps.push(s); especes.add(t.esp); if (t.membres.length > 1) { compagnies++; assert.ok(t.esp === "sanglier" && t.membres.length <= 5); }
    if (t.tard) tard++; if (t.manege === "fige") figees++;
    for (const m of t.membres) assert.ok(Math.hypot(m.b.x - j.x, m.b.z - j.z) >= 100, "apparue trop près");
    assert.ok(Math.hypot(t.x - j.x, t.z - j.z) >= REGLES.apparitionMin);
  });
  const parTraversee = g.km / g.nombre, ecarts = temps.slice(1).map((t, i) => t - temps[i]);
  console.log(`      ${g.nombre} traversées, ${Math.round(total)} km de nuit dont ${Math.round(g.km)} en lisière : une pour ${Math.round(parTraversee)} km de forêt, ${Math.round(total / g.nombre)} km en tout ; écart mini ${Math.round(Math.min(...ecarts) / 60)} min ; ${compagnies} compagnies, ${tard} tardives, ${figees} figées`);
  assert.ok(parTraversee > 22 && parTraversee < 38 && total / g.nombre > 140 && total / g.nombre < 300, `${parTraversee}, ${total / g.nombre}`);
  assert.ok(Math.min(...ecarts) >= REGLES.delai);
  assert.equal(especes.size, 2); assert.ok(compagnies > 0 && tard < g.nombre * 0.35);
});

test("rarissime en plein jour, jamais pendant une épreuve", () => {
  const g = new Gibier(carte, C, alea(13)); rouler(g, 40, 23, false, alea(15)); assert.equal(g.nombre, 0);
  const k = new Gibier(carte, C, alea(17)), km = rouler(k, 300, 12, true, alea(14)); assert.ok(k.nombre <= km / 1200, `${k.nombre} en ${Math.round(km)} km de jour`);
});

/** Traversée forcée devant une voiture posée sur la place `i`, au repère du plan (cap 0, vers -z). */
function banc(id: string, kmh: number, i = 0, opts: Parameters<Gibier["forcer"]>[1] = {}) {
  const { j } = places[i % places.length], g = new Gibier(carte, C, alea(100 + i));
  assert.ok(g.forcer(j, { esp: "biche", nombre: 1, ...opts }, 90));
  const moto = id === "naked", v: Vehicule = moto ? new Moto(MOTOS[2]) : new Voiture(voitureParId(id));
  v.placer(0, 0, 0, plan, kmh / 3.6);
  return { g, v, t: g.active! };
}
/** Pose la bête en travers, à `gap` m devant, et rend le véhicule au repère. */
function enTravers(g: Gibier, v: Vehicule, gap: number) {
  const t = g.active!, m = t.membres[0];
  m.b.x = v.x; m.b.z = v.z - v.gabarit.demiLongueur - GIBIER[m.esp].dl - gap; m.b.y = v.y; m.b.cap = Math.PI / 2; m.v = 0; t.y = v.y; t.x = m.b.x; t.z = m.b.z;
}

test("choc : vitesse perdue selon les masses, dégâts selon la vitesse, à moto la chute", () => {
  let avant = 0;
  for (const kmh of [30, 60, 90, 130]) {
    const { g, v } = banc("coupe", kmh); enTravers(g, v, -0.1);
    const u = v.u, c = g.heurter(v)!; assert.ok(c, `pas de contact à ${kmh}`);
    const perte = u - v.u, attendu = (u * GIBIER.biche.masse) / (v.masse + GIBIER.biche.masse);
    assert.ok(perte > attendu * 0.5 && perte < attendu * 2, `${kmh} km/h : perdu ${perte}, attendu ${attendu}`);
    const e = creerDegats(), r = appliquerImpactDegats(e, 0, -2, c.degats, false);
    assert.ok(e.total > avant || (kmh === 30 && r.delta >= 0), `${kmh} : ${e.total}`); avant = e.total;
    if (kmh === 90) assert.ok(e.total > 0.06 && e.total < 0.4 && e.feuxCasses && !e.moteurCasse, `${e.total}`);
    assert.equal(g.active!.membres[0].etat, c.vn > 4.5 ? "projete" : "fuit");
    assert.equal(g.heurter(v), null, "heurtée deux fois");
  }
  assert.ok(vitesseDegats(25, 12000, "biche", false) < vitesseDegats(25, 1300, "biche", false));
  const lent = banc("coupe", 12); enTravers(lent.g, lent.v, -0.1); lent.g.heurter(lent.v); assert.equal(lent.t.membres[0].etat, "fuit");
  const m = banc("naked", 70); enTravers(m.g, m.v, -0.1); assert.ok(m.g.heurter(m.v)); assert.ok(m.v.chute);
  const vit = creerDegats(); assert.ok(heurterPareBrise(vit, 0.3, 22)); assert.equal(vit.vitres.pareBrise, 1);
});

test("projetée, la bête finit couchée hors de la chaussée", () => {
  const { g, v, t } = banc("coupe", 90);
  const m = t.membres[0]; v.placer(0, 0, 0, plan, 25); enTravers(g, v, -0.15); m.q = 0;
  assert.ok(g.heurter(v));
  for (let i = 0; i < 600; i++) g.pas(DT, { x: t.x, y: 0, z: t.z + 20, cap: 0, u: 0 }, 23, true);
  assert.equal(m.etat, "couche"); assert.ok(Math.abs((m.b.x - t.x) * t.nx + (m.b.z - t.z) * t.nz) >= t.demi + 1);
});

test("la traversée tardive surprend, la précoce passe devant", () => {
  let touches = { tard: 0, tot: 0 };
  for (const tard of [true, false]) for (let i = 0; i < 20; i++) {
    const g = new Gibier(carte, C, alea(200 + i)), { r, k, j } = places[i]; if (!g.forcer(j, { esp: "biche", nombre: 1, tard, manege: "traverse" }, 130)) continue;
    const t = g.active!, sens = Math.sign(Math.sin(j.cap) * r.points[k].tx - Math.cos(j.cap) * r.points[k].tz), v = new Voiture(voitureParId("coupe"));
    let s = r.points[k].s, n = k, touche = false;
    for (let pas = 0; pas < 900 && g.active; pas++) {
      s += sens * 22 * DT; while (r.points[n + sens] && (s - r.points[n].s) * sens > 0) n += sens;
      const q = r.points[n], tx = q.tx * sens, tz = q.tz * sens, x = q.x - tz * 1.7 + tx * (s - q.s) * sens, z = q.z + tx * 1.7 + tz * (s - q.s) * sens, cap = Math.atan2(tx, -tz);
      g.pas(DT, { x, y: q.y, z, cap, u: 22 }, 23, true);
      v.placer(x, z, cap, plan, 22); v.y = t.y; if (g.heurter(v)) { touche = true; break; }
    }
    if (touche) touches[tard ? "tard" : "tot"]++;
  }
  console.log(`      sans freiner à 80 km/h : ${touches.tard}/20 heurtées si tardives, ${touches.tot}/20 sinon`);
  assert.ok(touches.tard >= 6 && touches.tot <= 3);
});

test("appel de phares : la bête figée repart, celle qui attend rentre", () => {
  let repart = 0, rentre = 0;
  for (let i = 0; i < 40; i++) {
    const { g, t } = banc("coupe", 60, i), j = places[i % places.length].j;
    if (i % 2) t.membres[0].etat = "fige"; const fige = i % 2;
    g.alerter({ ...j, x: t.x + 60, z: t.z });
    if (fige && t.membres[0].etat === "traverse") repart++; if (!fige && t.membres[0].etat === "rentre") rentre++;
  }
  assert.ok(repart > 8 && repart < 20 && rentre > 8 && rentre < 20, `${repart} ${rentre}`);
});

test("détection : adaptatif à caméra récent souvent, ancien ou radar seul presque jamais, sans adaptatif et à moto jamais", () => {
  const taux = (genre: "voiture" | "moto", id: string) => chanceDetection(equipementDe(genre, id), genre === "moto");
  assert.ok(taux("voiture", "m4") >= 0.7 && taux("voiture", "berline_l6") >= 0.5);
  assert.ok(taux("voiture", "gti7") < 0.1 && taux("voiture", "monolithe") < 0.1 && taux("voiture", "kazoku") < 0.2);
  assert.equal(taux("voiture", "coupe"), 0); assert.equal(taux("moto", "gerfaut"), 0);
  assert.ok(porteeDetection(0, 1) === 25 && porteeDetection(1, 1) === 45 && porteeDetection(0.5, 0) > 60);
  // Sur 150 traversées, la part vue suit la chance ; le tirage ne se rejoue pas
  let vues = 0;
  const e = equipementDe("voiture", "m4");
  for (let i = 0; i < 150; i++) {
    const { g, v } = banc("m4", 60, i); enTravers(g, v, 20);
    let n = 0; for (let k = 0; k < 120; k++) if (g.detecter(v, e, 1, DT)) n++;
    assert.ok(n <= 1); vues += n;
  }
  assert.ok(Math.abs(vues / 150 - taux("voiture", "m4")) < 0.12, `${vues / 150}`);
});

test("détection : le freinage réduit la vitesse de choc sans toujours l'éviter, et seulement adaptatif enclenché", () => {
  const vitesses: number[] = []; let evites = 0;
  for (let i = 0; i < 60; i++) {
    const { g, v, t } = banc("m4", 70, i), r = new Regulateur(equipementDe("voiture", "m4")); r.basculer(v, 0.2); assert.ok(r.actif);
    t.tirage = 0; t.vu = 0; enTravers(g, v, 25 + (i % 20) * 2.2);
    let choc = 0;
    for (let k = 0; k < 600 && v.u > 0.5; k++) {
      const vu = r.actif ? g.detecter(v, r.equipement, 1, DT) : null; if (vu) r.freinerPour(v, vu);
      const c = r.conduire({ ...COMMANDES_NEUTRES }, v, DT);
      let h = null; for (let n = 0; n < 16; n++) { v.pas(c, plan); if (!h) h = g.heurter(v); }
      if (h) { choc = h.vn; break; }
    }
    if (choc) vitesses.push(choc); else evites++;
  }
  const moyenne = vitesses.reduce((a, b) => a + b, 0) / Math.max(1, vitesses.length);
  console.log(`      à 70 km/h de nuit, bête arrêtée à 25-67 m : ${evites}/60 évitées, sinon choc à ${Math.round(moyenne * 3.6)} km/h en moyenne`);
  assert.ok(evites > 3 && vitesses.length > 10 && moyenne * 3.6 < 75);
  // Adaptatif coupé : rien ne freine
  const { g, v } = banc("m4", 90), r = new Regulateur(equipementDe("voiture", "m4"));
  r.freinerPour(v, () => 10); assert.ok(!r.enUrgence); assert.equal(r.conduire({ ...COMMANDES_NEUTRES }, v, DT).freinAvant, 0); assert.ok(g.active);
});

test("panneaux « animaux sauvages » : quelques-uns, au bord des routes à gibier, solides", () => {
  const P = carte.decor!.panneaux, n = P.filter((q) => q.type === "A15b");
  assert.ok(n.length >= 4 && n.length <= 14, `${n.length}`);
  for (const q of n) { assert.ok(carte.bordRoute!(q.x, q.z) > 0.8); assert.ok(carte.autour(q.x, q.z).some((o) => o.forme === undefined && o.mobilier?.i === P.indexOf(q) && o.mobilier.famille === "panneau")); }
});
