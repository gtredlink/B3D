// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Réglages à crans : chaque modèle propose les siens, et le cran change vraiment ce que l'électronique laisse passer. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { MOTOS } from "../src/motos.ts";
import { NIVEAUX, type Aides, GOMME_MESURE } from "../src/physique/aides.ts";
import { type AideCran, cranDe, cransDe, cranSuivant, direCran, liberte, mettreCran, relireCrans } from "../src/physique/crans.ts";
import { electroniqueDe } from "../src/physique/equipements.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const neuves = (): Aides => ({ ...NIVEAUX.sport.aides, ...GOMME_MESURE }), sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });

test("un appui descend d'un cran, puis coupe, puis revient au plus haut ; un seul réglage reste marche ou arrêt", () => {
  const a = neuves(); mettreCran(a, "antipatinage", "voiture", "gt3rs", 7); const vus: string[] = [];
  for (let i = 0; i < 8; i++) { vus.push(a.antipatinage ? direCran(a, "antipatinage", "voiture", "gt3rs") : "arrêt"); cranSuivant(a, "antipatinage", "voiture", "gt3rs"); }
  assert.deepEqual(vus, ["7/7", "6/7", "5/7", "4/7", "3/7", "2/7", "1/7", "arrêt"]); assert.equal(cranDe(a, "antipatinage", "voiture", "gt3rs"), 7);
  const b = neuves(); cranSuivant(b, "antipatinage", "voiture", "brise"); assert.equal(b.antipatinage, false); cranSuivant(b, "antipatinage", "voiture", "brise"); assert.equal(b.antipatinage, true); assert.equal(b.crans, undefined);
  assert.equal(direCran(b, "stabilite", "voiture", "gti7"), "Normal"); cranSuivant(b, "stabilite", "voiture", "gti7"); assert.equal(direCran(b, "stabilite", "voiture", "gti7"), "Sport");
});

test("les crans ne visent que des modèles du parc qui portent l'aide, et une sauvegarde abîmée ne casse rien", () => {
  for (const [genre, parc] of [["voiture", VOITURES], ["moto", MOTOS]] as const) for (const f of parc) for (const [a, cle] of [["antipatinage", "tc"], ["stabilite", "esp"], ["cabrage", "cabrage"]] as [AideCran, "tc" | "esp" | "cabrage"][])
    if (cransDe(a, genre, f.id) > 1) assert.ok(electroniqueDe(genre, f.id)[cle], `${genre}/${f.id} : crans de ${a} sur un modèle qui n'en a pas`);
  assert.deepEqual(relireCrans({ "voiture/gt3rs": { antipatinage: 3, x: 2 }, "a/b": { antipatinage: 1 }, "moto/r1_cp4": null }), { "voiture/gt3rs": { antipatinage: 3 } }); assert.deepEqual(relireCrans("x"), {});
  const a = neuves(); mettreCran(a, "antipatinage", "voiture", "gt3rs", 1); assert.equal(liberte(a, "antipatinage", "voiture", "gt3rs"), 1); assert.equal(liberte(neuves(), "antipatinage", "voiture", "gt3rs"), 0);
});

/** Virage de 2e tenu à 85 % de l'adhérence, gaz dosés pour garder l'allure : l'électronique n'a rien à y faire. */
function virage(id: string, part: number) {
  const v = new Voiture(voitureParId(id)), f = v.fiche; v.aides = { ...neuves(), boiteAuto: true }; v.consoFacteur = 0; v.tempAv = v.tempAr = 70; const V = 22; v.placer(0, 0, 0, sol, V); let n = 0, tc = 0, esp = 0;
  const vol = Math.atan((f.empattement * 9.81 * Math.min(f.pneuAvant.mu, f.pneuArriere.mu) * part) / (V * V) + 0.02) / v.butee;
  for (let i = 0; i < 5000; i++) { v.pas({ ...COMMANDES_NEUTRES, gaz: Math.max(0, Math.min(0.5, (V - v.u) * 0.4 + 0.1)), direction: Math.min(1, i / 400) * vol }, sol, 0.001); if (i > 500) { n++; if (v.tcActif > 0.05) tc++; if (v.stabActive > 0.05) esp++; } }
  return [tc / n, esp / n];
}
test("tout le parc : un virage rapide tenu proprement n'allume ni l'antipatinage ni l'antidérapage", () => {
  const trop: string[] = [];
  for (const f of VOITURES) { if (f.kart || f.bus || f.secours) continue; const [tc, esp] = virage(f.id, 0.85); if (tc > 0.02 || esp > 0.02) trop.push(`${f.id} tc ${(tc * 100).toFixed(0)} % esp ${(esp * 100).toFixed(0)} %`); }
  assert.deepEqual(trop, []);
});

test("antipatinage : le cran le plus bas laisse plus patiner que le plus haut, sans jamais laisser partir la voiture en ligne droite", () => {
  const glisse = (c: number) => { const v = new Voiture(voitureParId("gt3rs")); v.aides = { ...neuves(), boiteAuto: true }; mettreCran(v.aides, "antipatinage", "voiture", "gt3rs", c); v.tempAv = v.tempAr = 70; v.placer(0, 0, 0, sol, 8); let g = 0; for (let i = 0; i < 2500; i++) { v.pas({ ...COMMANDES_NEUTRES, gaz: 1, direction: 0.25 }, sol, 0.001); g += Math.max(0, v.roues[2].glis, v.roues[3].glis) / 2500; } return g; };
  const bas = glisse(1), haut = glisse(7); assert.ok(bas > haut * 1.1 && bas < 0.6, `${bas.toFixed(3)} contre ${haut.toFixed(3)}`);
});
