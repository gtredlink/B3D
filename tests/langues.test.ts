// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import test from "node:test";
import { CHARGEURS, definirDictionnaire, detecter, LANGUES, t, type Dictionnaire } from "../src/langues.ts";
import { MOTOS } from "../src/motos.ts";
import { VOITURES } from "../src/voitures.ts";

const dicos = Object.fromEntries(await Promise.all(Object.entries(CHARGEURS).map(async ([c, f]) => [c, (await f()).default]))) as Record<keyof typeof CHARGEURS, Dictionnaire>;
const codes = Object.keys(dicos) as (keyof typeof CHARGEURS)[];
/** Un « s » du pluriel français, collé au mot (« médaille{1} »), peut manquer dans la traduction. */
const sansPluriel = (s: string) => s.replace(/(?<=\p{L})\{\d\}/gu, "");
const trous = (s: string) => [...s.matchAll(/\{\d\}/g)].map((m) => m[0]).sort().join();

test("un dictionnaire par langue, hors français", () => assert.deepEqual([...codes, "fr"].sort(), [...LANGUES].sort()));

test("mêmes clés, mêmes gabarits, aucune traduction vide", () => {
  const cles = Object.keys(dicos.en).sort();
  assert.ok(cles.length > 700);
  for (const c of codes) {
    assert.deepEqual(Object.keys(dicos[c]).sort(), cles, c);
    for (const [k, v] of Object.entries(dicos[c])) {
      assert.ok(v.trim(), `${c} vide : ${k}`);
      assert.ok(trous(v) === trous(k) || trous(v) === trous(sansPluriel(k)), `${c} : ${k}`);
    }
  }
});

test("détection d'après les langues du navigateur, repli français", () => {
  assert.equal(detecter(["de-CH", "en"]), "de");
  assert.equal(detecter(["ja", "pt-BR"]), "pt");
  assert.equal(detecter(["EN_us"]), "en");
  assert.equal(detecter(["ja", "zh-CN"]), "fr");
  assert.equal(detecter([]), "fr");
});

test("en français et pour un texte inconnu, rien ne change", () => {
  definirDictionnaire("fr", {});
  assert.equal(t("Rouler"), "Rouler");
  definirDictionnaire("en", dicos.en);
  for (const s of ["Port-Azur", "Grande Île d'Azur", "1:02,5", "", "  ", "Un texte jamais vu."]) assert.equal(t(s), s);
});

test("gabarits et phrases assemblées", () => {
  definirDictionnaire("en", dicos.en);
  assert.equal(t("Garage le plus proche : Garage AD du Paddock (120 m)"), "Nearest garage: Garage AD du Paddock (120 m)");
  assert.equal(t("  Rouler "), "  Drive ");
  assert.equal(t("Citadine • ~90 ch • Emport L (4 pl., 165 kg)"), "City car • ~90 hp • Cargo L (4 slots, 165 kg)");
  assert.equal(t("Voitures (68)"), "Cars (68)");
  assert.equal(t("Emport max : S • 0/2 places"), "Max cargo: S • 0/2 slots");
  assert.equal(t("Entretien à faire : pneus, freins. Passez au garage"), "Maintenance due: tyres, brakes. Visit a garage");
  assert.equal(t("Réparation −120 € (carrosserie 90 €, roues 30 €), assurance 200 €"), "Repair −120 € (bodywork 90 €, wheels 30 €), insurance 200 €");
  assert.equal(t("Vous avez percuté une berline"), "You hit a saloon");
  assert.equal(t("Course terminée (+40 €) (rapide +5 €, intact +3 €)"), "Ride complete (+40 €) (fast +5 €, intact +3 €)");
  assert.equal(t("PRISE [S] Dépôt Paddock — 200 m • 1:20"), "PICK UP [S] Dépôt Paddock — 200 m • 1:20");
});

test("t() est idempotente", () => {
  for (const c of codes) {
    definirDictionnaire(c, dicos[c]);
    for (const k of Object.keys(dicos[c])) {
      const une = t(k.replace(/\{\d\}/g, "7"));
      assert.equal(t(une), une, `${c} : ${k}`);
    }
  }
});

test("noms, marques et descriptions de véhicules ne se traduisent pas, même par bribes", () => {
  for (const c of codes) {
    definirDictionnaire(c, dicos[c]);
    for (const f of [...MOTOS, ...VOITURES]) for (const s of [f.nom, f.marque ?? "", f.description]) assert.equal(t(s), s, `${c} : ${s}`);
  }
});
