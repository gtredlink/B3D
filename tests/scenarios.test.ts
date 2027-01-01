// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { CIRCUIT_CARRIERE, telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { SuiviPiste, tempsPiste } from "../src/pisteEpreuve.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { Guide } from "../src/itineraire.ts";
import { GestionnaireGarage } from "../src/garage.ts";
import { MOTOS } from "../src/motos.ts";
import { exporterPartie, importerPartie } from "../src/sauvegarde.ts";
import { equipementDe } from "../src/physique/regulateur.ts";
import { CATEGORIES, Epreuve, lieu, Medailles, MONDE_SCENARIOS, PRIMES_MEDAILLES, REJOUEE, SCENARIOS, tempsReference } from "../src/scenarios.ts";
import { VOITURES } from "../src/voitures.ts";

class Memoire {
  m = new Map<string, string>(); plein = false;
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { if (this.plein && k === "b3d.b") { this.plein = false; throw new Error("quota"); } this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}
const releve = { x: 1e4, z: 0, vitesse: 20, acceleration: 0, carburant: 1, degats: 0 };

test("épreuves : lieux, véhicules et parcours existent, durée d'une à cinq minutes", () => {
  const M = MONDES_PRETS.find((m) => m.id === MONDE_SCENARIOS)!, c = construireCarteMonde(genererMonde(M.graine, M.id, M.nom), () => false), g = new Guide(c.routes);
  assert.equal(new Set(SCENARIOS.map((s) => s.id)).size, SCENARIOS.length);
  for (const s of SCENARIOS) {
    if (s.piste) continue; // circuit : test suivant
    const f = (s.genre === "moto" ? MOTOS : VOITURES).find((x) => x.id === s.vehicule), a = lieu(c, s.de), b = s.vers ? lieu(c, s.vers) : null;
    assert.ok(f, `${s.id} : véhicule inconnu`); assert.ok(a && (!s.vers || b), `${s.id} : lieu inconnu`);
    assert.ok(Boolean(s.vers) !== Boolean(s.duree), `${s.id} : une arrivée ou une durée`);
    const it = b && g.tracer(a.x, a.z, b.x, b.z), e = new Epreuve(s, b, it ? tempsReference(it, f, s.charge, c.lireSol) : 0);
    // Le bronze se mérite, l'or reste au-dessus du temps d'un excellent pilote : la même règle partout.
    if (s.mesure === "temps") assert.ok(s.paliers[2] >= 1.1 && s.paliers[2] <= 1.3 && s.paliers[0] <= 1.8, `${s.id} : paliers`);
    if (it) assert.ok(it.longueur > 1200 && it.longueur < 5000, `${s.id} : ${it.longueur} m`);
    assert.ok(e.limite >= 60 && e.limite <= 360, `${s.id} : ${e.limite} s`);
    const [x, y, z] = e.seuils; assert.ok(s.mesure === "temps" ? x > y && y > z : x < y && y < z, `${s.id} : paliers dans le désordre`);
    assert.ok(s.mesure !== "temps" || e.limite > x);
  }
});

test("épreuves de circuit : portions dans la piste, temps à la portée d'un conducteur, hors-piste compté double", async () => {
  const L = SCENARIOS.filter((s) => s.piste); assert.ok(L.length >= 5); assert.ok(L.every((s) => s.categorie === "circuit" && s.piste!.monde === CIRCUIT_CARRIERE));
  const carte = construireCarteMonde(await telechargerCarteReelle("public/cartes/eifel", async (f) => JSON.parse(fs.readFileSync(f, "utf8"))), () => false), c = carte.circuit!.points, tour = c.points.length * c.pas;
  for (const s of L) {
    const f = (s.genre === "moto" ? MOTOS : VOITURES).find((x) => x.id === s.vehicule); assert.ok(f, s.vehicule);
    const p = s.piste!, t = tempsPiste(c, s.genre, f, p), e = new Epreuve(s, null, t), kmh = (p.longueur / t) * 3.6;
    assert.ok(p.longueur > 2000 && p.longueur < tour, s.id); assert.ok(kmh > 90 && kmh < 190, `${s.id} : ${kmh.toFixed(0)} km/h`); assert.ok(e.seuils[0] > e.seuils[1] && e.seuils[1] > e.seuils[2] && e.limite > e.seuils[0]);
    // Un véhicule qui suit la piste arrive ; couper annule.
    const suivi = new SuiviPiste(c, p.de), au = (m: number) => c.points[Math.round((p.de + m) / c.pas) % c.points.length];
    for (let m = 0; m < p.longueur + 5; m += 5) suivi.suivre(au(m).x, au(m).z);
    assert.ok(suivi.fait >= p.longueur - 1 && !suivi.coupe && !suivi.hors, `${s.id} : ${suivi.fait}`);
    const triche = new SuiviPiste(c, p.de), loin = au(p.longueur * 0.6); triche.suivre(loin.x, loin.z); assert.ok(triche.coupe);
  }
  const s = L[0], e = new Epreuve(s, null, 100); e.attente = 0; e.avancer(1, { ...releve, fait: 10, hors: true }); assert.equal(e.temps, 2); assert.ok(e.avancer(1, { ...releve, fait: s.piste!.longueur })); assert.equal(e.resultat!.medaille, 3);
  const k = new Epreuve(s, null, 100); k.attente = 0; assert.ok(k.avancer(1, { ...releve, fait: 10, coupe: true })); assert.equal(k.resultat!.medaille, 0);
});

test("épreuve au temps : le chrono attend le départ, l'arrivée donne la médaille, trop tard ne donne rien", () => {
  const s = SCENARIOS.find((x) => x.id === "col")!, b = { nom: "b", x: 0, z: 0 };
  const jouer = (t: number) => { const e = new Epreuve(s, b, 100); for (let i = 0; i < 30; i++) e.avancer(0.1, releve); assert.equal(e.temps, 0); e.attente = 0; e.temps = t; assert.ok(e.avancer(0.01, { ...releve, x: 5 })); return e.resultat!.medaille; };
  assert.deepEqual([jouer(105), jouer(120), jouer(140), jouer(160)], [3, 2, 1, 0]);
  const e = new Epreuve(s, b, 100); e.attente = 0; e.temps = e.limite; assert.ok(e.avancer(0.1, releve)); assert.equal(e.resultat!.medaille, 0);
});

test("épreuves : confort, panne sèche, frôlements et état", () => {
  const de = (id: string) => { const e = new Epreuve(SCENARIOS.find((s) => s.id === id)!, id === "froler" ? null : { nom: "b", x: 0, z: 0 }, 60); e.attente = 0; return e; };
  const v = de("verre"); v.avancer(1, { ...releve, acceleration: 8 }); assert.ok(v.confort < 95); v.choc(9); assert.ok(v.confort < 60);
  v.avancer(0.01, { ...releve, x: 1 }); assert.equal(v.resultat, null, "il faut s'arrêter pour livrer");
  assert.ok(v.avancer(0.01, { ...releve, x: 1, vitesse: 1 }));
  const r = de("reserve"); assert.ok(r.avancer(0.1, { ...releve, carburant: 0 })); assert.equal(r.resultat!.medaille, 0);
  const f = de("froler"); for (let i = 0; i < 7; i++) f.frole(); f.temps = 120; assert.ok(f.avancer(0.1, releve)); assert.equal(f.resultat!.medaille, 2);
  const n = de("neuve"); assert.ok(n.avancer(0.1, { ...releve, x: 1, vitesse: 0, degats: 0.1 })); assert.equal(n.resultat!.medaille, 1);
});

test("médailles : chaque palier n'est payé qu'une fois et le palmarès survit", () => {
  const st = new Memoire(), m = new Medailles(st), s = SCENARIOS.find((x) => x.mesure === "temps")!, P = PRIMES_MEDAILLES;
  assert.deepEqual(m.noter(s, { medaille: 1, valeur: 200, raison: "" }), { prime: P[1], record: true });
  assert.deepEqual(m.noter(s, { medaille: 1, valeur: 210, raison: "" }), { prime: P[1] * REJOUEE, record: false });
  assert.deepEqual(m.noter(s, { medaille: 3, valeur: 100, raison: "" }), { prime: P[2] + P[3], record: true });
  assert.deepEqual(new Medailles(st).lire(s.id), { medaille: 3, valeur: 100 });
  assert.equal(new Medailles(st, "autre").lire(s.id), null);
});

test("bac à sable : tout est offert et la partie normale reste intacte", () => {
  const st = new Memoire(), g = new GestionnaireGarage(st); g.reglerDepart(1000);
  g.utiliser("b3d.garage.v1.bac", true);
  assert.equal(g.prixPiece("moto", "roadster", "moteur", 3), 0); assert.ok(g.acheterPiece("moto", "roadster", "moteur", 3).ok);
  g.ajouterCredits(5000);
  g.utiliser("b3d.garage.v1", false);
  assert.equal(g.credits, 1000); assert.equal(g.preparation("moto", "roadster").pieces.moteur, 0);
  g.utiliser("b3d.garage.v1.bac", true); assert.equal(g.preparation("moto", "roadster").pieces.moteur, 3);
});

test("sauvegarde : aller-retour, fichier refusé, place insuffisante", () => {
  const a = new Memoire(); a.setItem("b3d.a", "{\"x\":1}"); a.setItem("autre", "secret");
  const t = exporterPartie(a); assert.ok(!t.includes("secret"));
  const b = new Memoire(); b.setItem("b3d.vieux", "1"); b.setItem("autre", "2");
  assert.ok(importerPartie(b, t).ok); assert.deepEqual([...b.m.keys()].sort(), ["autre", "b3d.a", "b3d.secours.1"], "la partie remplacée est mise de côté");
  for (const mauvais of ["", "{}", "null", "[1]", '{"format":"b3d-partie","version":1,"donnees":{"pirate":"1"}}', '{"format":"b3d-partie","version":1,"donnees":{"b3d.garage.v1":"{"}}', '{"format":"b3d-partie","version":9,"donnees":{"b3d.a":"1"}}']) assert.ok(!importerPartie(b, mauvais).ok, mauvais);
  assert.equal(b.getItem("b3d.a"), "{\"x\":1}");
  b.plein = true; assert.ok(!importerPartie(b, '{"format":"b3d-partie","version":1,"donnees":{"b3d.z":"1","b3d.b":"2"}}').ok);
  assert.deepEqual([...b.m.keys()].sort(), ["autre", "b3d.a", "b3d.secours.1"]);
});

test("défis : rangés par catégorie, au moins deux par rubrique, tous de vraies manières de conduire", () => {
  const ordre = Object.keys(CATEGORIES), rangs = SCENARIOS.map((s) => ordre.indexOf(s.categorie));
  assert.deepEqual(rangs, [...rangs].sort((a, b) => a - b));
  for (const k of ordre) assert.ok(SCENARIOS.filter((s) => s.categorie === k).length >= 2, k);
});

test("défi d'allure : seul compte le temps passé à la bonne vitesse, une fois lancé", () => {
  assert.equal(equipementDe("voiture", SCENARIOS.find((x) => x.id === "allure")!.vehicule).regulateur, "aucun");
  const s = SCENARIOS.find((x) => x.id === "allure")!, jouer = (part: number) => { const e = new Epreuve(s, null, 0); e.attente = 0; while (!e.resultat) e.avancer(0.1, { ...releve, vitesse: (e.temps < 15 + 75 * part ? 112 : 130) / 3.6 }); return e.resultat; };
  assert.deepEqual([1, 0.8, 0.6, 0.3].map((p) => jouer(p).medaille), [3, 2, 1, 0]);
});
