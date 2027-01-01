// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Compte à zéro : on vend, on travaille, et la partie ne finit que sans argent, sans logement et sans véhicule. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { monter } from "../src/agencement.ts";
import { ECHEANCE, nouvelleLettre } from "../src/courrier.ts";
import { Alerte, exigible, situation } from "../src/faillite.ts";
import { GestionnaireGarage } from "../src/garage.ts";
import { REVENTE_MAISON } from "../src/logements.ts";

const memoire = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const de = (g: GestionnaireGarage) => situation({ credits: g.credits, courrier: g.courrier, vehicules: g.parc.length, maisons: g.carriere.maisons.length });
test("compte : la fin seulement quand il ne reste rien", () => {
  for (const credits of [0, 500]) for (const vehicules of [0, 1, 2]) for (const maisons of [0, 1]) assert.equal(situation({ credits, courrier: [], vehicules, maisons }) === "fin", !credits && !vehicules && !maisons, `${credits} € ${vehicules} ${maisons}`);
  assert.equal(situation({ credits: 0, courrier: [], vehicules: 1, maisons: 0 }), "missions"); assert.equal(situation({ credits: 0, courrier: [], vehicules: 2, maisons: 0 }), "vendre"); assert.equal(situation({ credits: 0, courrier: [], vehicules: 1, maisons: 1 }), "vendre");
});
test("compte : une dette échue qui dépasse l'argent compte, une amende récente non", () => {
  const l = nouvelleLettre("Excès de vitesse", "", 900, 0, false), c = { credits: 300, courrier: [l], vehicules: 2, maisons: 0 };
  assert.equal(exigible([l]), 0); assert.equal(situation(c), "aise"); l.age = ECHEANCE; assert.ok(exigible([l]) >= 900); assert.equal(situation(c), "vendre"); assert.equal(situation({ ...c, credits: 90_000 }), "aise");
});
test("compte : on vend tout sauf le dernier véhicule, et le dernier logement ramène en location", () => {
  const g = new GestionnaireGarage(memoire()); g.nouvellePartie(60_000); g.acheterMaison({ id: "appart:centre", prix: 52_000 }); g.acheterVehicule("voiture", "puce", 4000); g.acheterVehicule("voiture", "gti7", 4000);
  assert.equal(g.credits, 0); assert.equal(de(g), "vendre"); assert.ok(g.vendreVehicule("voiture", "gti7", 0)); assert.equal(g.vendreVehicule("voiture", "puce", 3000), false); assert.equal(de(g), "vendre");
  assert.equal(g.vendreMaison("appart:centre", REVENTE_MAISON), 47_840); assert.equal(g.carriere.bail, 0, "retour en location"); assert.equal(de(g), "aise"); g.depenser(47_840); assert.equal(de(g), "missions");
  g.nouvellePartie(25_000); assert.equal(g.credits, 25_000); assert.equal(g.perte, null);
});
test("compte : prévenu une fois, puis de nouveau après être revenu à l'aise", () => {
  const a = new Alerte(); assert.equal(a.suivre("aise"), null); assert.equal(a.suivre("vendre"), "vendre"); assert.equal(a.suivre("vendre"), null); assert.equal(a.suivre("missions"), null); a.suivre("aise"); assert.equal(a.suivre("missions"), "missions"); assert.equal(a.suivre("vendre"), "vendre");
});
test("bouton du garage : il monte au-dessus du compteur, et renonce s'il faut trop monter", () => {
  const z = { x: 100, y: 580, w: 180, h: 40 }, compteur = { x: 80, y: 520, w: 260, h: 120 };
  assert.equal(monter(z, [], 0)!.y, 580); const q = monter(z, [compteur, { x: 0, y: 460, w: 300, h: 50 }], 200)!; assert.ok(q.y + q.h <= 456, String(q.y)); assert.equal(monter(z, [compteur], 500), null);
});
