// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { autour, lireReleve } from "../outils/telemetrie.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Moto } from "../src/physique/moto.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { ROADSTER } from "../src/motos.ts";
import { CADENCE, COLONNES, MINUTES, Telemetrie } from "../src/telemetrie.ts";
import { voitureParId } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 }), mesure = { stick: 0.3, mu: 1, ips: 60, msPhys: 1 };
test("relevé de conduite : éteint il ne garde rien, allumé il se relit, voiture comme moto", () => {
  for (const v of [new Voiture(voitureParId("brise")), new Moto(ROADSTER)]) {
    const r = new Telemetrie(); v.placer(0, 0, 0, sol, 20); r.pas(0.02, v, COMMANDES_NEUTRES, mesure); assert.equal(r.lignes, 0);
    r.demarrer(new Date(0)); r.contexte({ carte: "azur" }); r.contexte({ carte: "azur" }); for (let i = 0; i < 500; i++) { for (let k = 0; k < 20; k++) v.pas({ ...COMMANDES_NEUTRES, gaz: 0.2 }, sol, 0.001); r.pas(0.02, v, { ...COMMANDES_NEUTRES, gaz: 0.2 }, mesure); }
    r.noter("marque"); const texte = r.exporter({ ecran: "1×1" }), l = lireReleve(gzipSync(texte)); assert.ok(Math.abs(l.lignes.length - 10 * CADENCE) <= 2, `${l.lignes.length}`); assert.deepEqual(l.colonnes, [...COLONNES]); assert.ok(l.lignes.every((x) => x.length === COLONNES.length && x[1] !== null));
    assert.deepEqual(l.evenements.map((e) => e.quoi), ["contexte", "marque"]); assert.ok(autour(l, 5).split("\n").length > 5); assert.ok(!/http|@/.test(texte)); r.oublier(); assert.equal(r.lignes, 0);
  }
});
test("relevé de conduite : au-delà de la durée gardée, le plus ancien s'efface, dans l'ordre", () => {
  const r = new Telemetrie(), v = new Voiture(voitureParId("brise")); v.placer(0, 0, 0, sol, 20); r.demarrer();
  for (let i = 0; i < CADENCE * 60 * (MINUTES + 1); i++) r.pas(1 / CADENCE, v, COMMANDES_NEUTRES, mesure);
  const l = lireReleve(Buffer.from(r.exporter({}))); assert.equal(l.lignes.length, CADENCE * 60 * MINUTES); assert.ok(l.lignes[0][0]! > 55); assert.ok(l.lignes.every((x, i) => !i || x[0]! > l.lignes[i - 1][0]!));
});
