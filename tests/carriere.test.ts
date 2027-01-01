// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { bonusDe, NOMBRE_BONUS } from "../src/bonus.ts";
import { avecCampagne } from "../src/campagne.ts";
import { atteindre, type Bilan, carriereNeuve, type Collection, collectionsDe, lireCarriere, OBJECTIFS, objectifsVus, RANGS, rangDe, facturesDuMois, joursAvantFactures, LOYER, MOIS, passerJours, PLACES, surprise, totalFactures } from "../src/carriere.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { avecFonds } from "../src/fondLieux.ts";
import { avecFourgons } from "../src/fourgonsAd.ts";
import { MOTOS } from "../src/motos.ts";
import { paysDe } from "../src/pays.ts";
import { electroniqueDe } from "../src/physique/equipements.ts";
import { VOITURES } from "../src/voitures.ts";
import { GestionnaireGarage } from "../src/garage.ts";
import { VARIANTES } from "../src/habitations.ts";
import { logementProche, logementsDe, REVENTE_MAISON } from "../src/logements.ts";

const RIEN: Bilan = { missions: 0, medailles: 0, routes: 0, km: 0, vehicules: 1, cote: 9000, maisons: 0, bastides: 0, chateaux: 0, bonus: 0, economie: 0, pieces: 0, collections: { france: 0, italie: 0, japon: 0, allemagne: 0, anciennes: 0, annees90: 0, electriques: 0, motos: 0 } };
const memoire = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as never; };

test("objectifs : libres, dans n'importe quel ordre, payés une seule fois", () => {
  const c = carriereNeuve(); assert.deepEqual(atteindre(c, RIEN), []);
  assert.deepEqual(atteindre(c, { ...RIEN, maisons: 1 }).map((o) => o.id), ["maison"], "le dernier peut venir en premier");
  assert.deepEqual(atteindre(c, { ...RIEN, maisons: 1 }), []); assert.deepEqual(atteindre(c, RIEN), [], "revendre ne rouvre rien");
  assert.equal(new Set(OBJECTIFS.map((o) => o.id)).size, OBJECTIFS.length);
  assert.deepEqual(lireCarriere(JSON.parse(JSON.stringify(c))), c); assert.deepEqual(lireCarriere({ faits: [3, "a", "a"], missions: -4, maisons: [null, { id: "x", paye: "1" }] }), { faits: ["a"], missions: 0, maisons: [{ id: "x", paye: 0 }], bonus: [], outils: [], economie: 0, jours: 0, releve: 0 });
});

test("maisons : annonces sur la carte, atteignables, réparties et stables", () => {
  const { graine, id, nom } = MONDES_PRETS[0], d = genererMonde(graine, id, nom), carte = avecCampagne(avecFonds(avecFourgons(construireCarteMonde(d), d), d), d), L = logementsDe(carte);
  assert.equal(L.length, Object.values(VARIANTES).reduce((s, x) => s + x.length, 1), "les maisons, plus l'appartement"); assert.equal(new Set(L.map((l) => l.id)).size, L.length);
  for (const l of L) {
    assert.ok(l.prix >= 48_000 && l.prix < (l.sorte === "chateau" ? 1_600_000 : 850_000), `${l.nom} : ${l.prix}`); assert.equal(logementProche(carte, l.x, l.z), l);
    assert.ok(L.every((q) => q === l || Math.hypot(q.x - l.x, q.z - l.z) > 400), `${l.nom} trop près d'une autre`);
  }
});

test("maisons : achat, revente à perte, et rien au bac à sable", () => {
  const s = memoire(), g = new GestionnaireGarage(s, "k"), l = { id: "bourg:1:2", prix: 60_000 }; g.nouvellePartie(70_000);
  assert.ok(g.acheterMaison(l).ok); assert.equal(g.credits, 10_000); assert.equal(g.acheterMaison(l).ok, false); assert.equal(g.acheterMaison({ id: "b", prix: 60_000 }).ok, false); assert.equal(g.credits, 10_000);
  const relu = new GestionnaireGarage(s, "k"); assert.deepEqual(relu.carriere.maisons, [{ id: l.id, paye: 60_000 }]);
  assert.equal(relu.vendreMaison(l.id, REVENTE_MAISON), 55_200); assert.equal(relu.credits, 65_200); assert.equal(relu.vendreMaison(l.id, REVENTE_MAISON), 0);
  assert.equal(relu.carriere.bail, 0, "sans maison, on redevient locataire");
  g.utiliser("bac", true); assert.equal(g.acheterMaison(l).ok, false);
});

test("bonus : trente places atteignables en roulant, réparties, toujours les mêmes", () => {
  const { graine, id, nom } = MONDES_PRETS[0], d = genererMonde(graine, id, nom), a = bonusDe(construireCarteMonde(d)), carte = construireCarteMonde(d), b = bonusDe(carte);
  assert.equal(a.length, NOMBRE_BONUS); assert.deepEqual(a, b);
  for (const q of b) { assert.ok(carte.bordRoute!(q.x, q.z) < 0.6, `${q.id} hors de la route`); assert.ok(b.every((o) => o === q || Math.hypot(o.x - q.x, o.z - q.z) > 500)); assert.ok(Math.abs(carte.lireSol(q.x, q.z).hauteur - q.y) < 1.5, `${q.id} : en l'air ou enterré`); }
});

test("collections : chacune se complète avec des véhicules en vente", () => {
  const n: Partial<Record<Collection, number>> = {};
  for (const [genre, L] of [["moto", MOTOS], ["voiture", VOITURES]] as const) for (const f of L) for (const c of collectionsDe({ genre, pays: paysDe(genre, f), annee: electroniqueDe(genre, f.id).annee, electrique: Boolean(f.electrique) })) n[c] = (n[c] ?? 0) + 1;
  for (const o of OBJECTIFS) for (const c of ["france", "italie", "japon", "allemagne", "anciennes", "annees90", "electriques", "motos"] as const) if (o.compte({ ...RIEN, collections: { ...RIEN.collections, [c]: 1000 } }) >= o.cible && o.compte(RIEN) < o.cible) assert.ok(n[c]! >= o.cible * 2, `${o.nom} : ${n[c]} véhicules`);
  assert.equal(rangDe([]), RANGS[0]); assert.equal(rangDe(OBJECTIFS.map((o) => o.id)), RANGS[5]);
});

test("loyer : une fois par mois de jeu, rappelé avant, et plus rien une fois propriétaire", () => {
  const g = new GestionnaireGarage(memoire(), "k"); g.nouvellePartie(70_000); const c = g.carriere, vus: string[] = []; assert.equal(facturesDuMois(c)[0].montant, LOYER); assert.equal(joursAvantFactures(c), MOIS);
  for (let t = 0; t < 2 * MOIS; t++) { const e = passerJours(c, 1); if (e) vus.push(e); } assert.equal(c.jours, 2 * MOIS);
  assert.deepEqual(vus, ["rappel", "du", "rappel", "du"]); assert.equal(passerJours(c, 3 * MOIS), "du", "un long séjour ne fait tomber qu'un mois"); assert.equal(joursAvantFactures(c), MOIS);
  const relu = lireCarriere(JSON.parse(JSON.stringify(c))); assert.equal(relu.jours, c.jours); assert.equal(relu.releve, c.releve);
  assert.equal(passerJours(carriereNeuve(), 100), null, "sans logement, aucune facture"); const loc = totalFactures(facturesDuMois(c)); assert.ok(g.acheterMaison({ id: "appart:centre", prix: 52_000 }).ok); assert.ok(!facturesDuMois(c).some((f) => f.nom === "Loyer")); assert.ok(totalFactures(facturesDuMois(c)) < loc - LOYER + 1); for (const s of Object.keys(PLACES)) assert.ok(totalFactures(facturesDuMois({ maisons: [{ id: `${s}:1`, paye: 1 }] })) < 1500, s);
  assert.equal(lireCarriere({}).bail, undefined, "une partie d'avant ne se voit pas imposer un loyer"); assert.equal(lireCarriere({ bail: 60 }).bail, 0);
});

test("surprise de fin : une seule fois, jamais avant le dernier objectif, sans doublon du parc", () => {
  const c = carriereNeuve(); c.faits = OBJECTIFS.slice(1).map((o) => o.id); assert.equal(surprise(c, () => false), null);
  c.faits.push(OBJECTIFS[0].id); const premier = surprise({ ...c, faits: [...c.faits] }, () => false)!; assert.ok(VOITURES.some((f) => f.id === premier));
  const id = surprise(c, (q) => q === premier)!; assert.ok(VOITURES.some((f) => f.id === id)); assert.notEqual(id, premier);
  assert.equal(surprise(lireCarriere(JSON.parse(JSON.stringify(c))), () => false), null); assert.equal(rangDe(c.faits), RANGS[5]);
});

test("paliers de kilomètres : un super bonus chacun, une seule fois, et seul le prochain s'affiche", () => {
  const c = carriereNeuve(), km = (n: number) => atteindre(c, { ...RIEN, km: n }).filter((o) => o.unite === "km").map((o) => o.cible);
  assert.deepEqual(km(9.9), []); assert.deepEqual(objectifsVus(c.faits).filter((o) => o.unite === "km").map((o) => o.cible), [10]); assert.deepEqual(km(27), [10, 25]); assert.deepEqual(km(27), []);
  assert.deepEqual(objectifsVus(lireCarriere(JSON.parse(JSON.stringify(c))).faits).filter((o) => o.unite === "km").map((o) => o.cible), [50]);
});
