// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { noter, reprise } from "../outils/vieSon.ts";
import { CODE_WORKLET, profilPourVehicule, VOIX_ACQUISES, type ProfilMoteur } from "../src/audio/moteurDsp.ts";
import { errance } from "../src/audio/voix.ts";
import { VOITURES } from "../src/voitures.ts";

const fiche = (id: string) => VOITURES.find((v) => v.id === id)!, voix = (id: string) => { const f = fiche(id); return profilPourVehicule(f.id, f.typeSon, "voiture", f); };

test("vie du son : l'outil range les voix approuvées du bon côté, celles jugées artificielles ou robotiques de l'autre", () => {
  for (const id of ["boxer1_rs", "belcanto", "tirreno_s"]) assert.ok(noter(voix(id), fiche(id)).note < 35, id);
  // Voix de la 0.1.82, telles que le joueur les a jugées
  const gt3: ProfilMoteur = { ...voix("gt3rs"), vie: 0, freqDebut: 212, freqPot: 122, decay: 37, h3: 0.22, ordres: [1.5, 3, 4.5, 9], ordresGain: [0.28, 0.44, 0.44, 0.22], harmoniqueGain: 0.47, souffle: 0.12, bodyHz: 142, barkHz: 1240, barkDb: 6, cutoffBase: 620, cutoffMax: 3850, grain: 0.34, admission: 0.16, metal: 1.7, metalHz: 1260, metalSeuil: undefined, chant: 0.55 };
  const notes = { gt3Avant: noter(gt3, fiche("gt3rs")).note, gt3: noter(voix("gt3rs"), fiche("gt3rs")).note, quarantaAvant: noter({ ...voix("quaranta"), vie: 0 }, fiche("quaranta")).note, quaranta: noter(voix("quaranta"), fiche("quaranta")).note };
  assert.ok(notes.gt3Avant > 60 && notes.gt3 < 30 && notes.quarantaAvant > 35 && notes.quaranta < 15, JSON.stringify(notes));
});

test("vie du son : deux accélérations de suite ne sont plus la copie l'une de l'autre", () => {
  for (const id of ["gt3rs", "quaranta", "quaranta_lm", "kanade", "gransport"]) assert.ok(reprise(voix(id), fiche(id)) > 1.5, id);
});

test("vie du son : règle par architecture ; voix approuvées, hybrides feutrées et petits trois cylindres intacts", () => {
  for (const f of VOITURES) {
    const p = voix(f.id); if (p.electrique) continue;
    assert.equal(Boolean(p.vie), !VOIX_ACQUISES.has(f.id) && p.angles.length > 3 && !/atkinson/i.test(f.architecture), `${f.id} (${f.architecture})`);
    if (p.vie) assert.ok(p.vie <= 0.7 && p.ligne! >= 130 && p.ligne! <= 290 && p.ordres.length <= 8, f.id);
  }
});

test("montée en régime : le processeur avance droit entre deux images, sans marches", () => {
  const SR = 48000, g = globalThis as Record<string, unknown>; let C: new () => any = class {}; g.sampleRate = SR;
  g.AudioWorkletProcessor = class { port = { onmessage: null, postMessage() {} }; }; g.registerProcessor = (n: string, c: new () => any) => { if (n === "b3d-moteur") C = c; }; (0, eval)(`{${CODE_WORKLET}}`);
  const q = new C(), o = [[new Float32Array(128)]], etat = (rpm: number, t: number) => q.port.onmessage({ data: { type: "etat", t, rpm, charge: 1, rupteur: 7750, vitesse: 20, decel: 0 } }), pentes: number[] = [];
  q.port.onmessage({ data: { type: "profil", profil: voix("quaranta") } }); for (let b = 0; b < 200; b++) { if (b % 6 === 0) etat(4000, (b * 128) / SR); q.process([], o); }
  let avant = q.rpm; for (let b = 0; b < 300; b++) { if (b % 6 === 0) etat(4000 + 3000 * (b * 128) / SR, (200 + b) * 128 / SR); q.process([], o); if (b > 30) pentes.push((q.rpm - avant) * SR / 128); avant = q.rpm; }
  assert.ok(Math.min(...pentes) > 2700 && Math.max(...pentes) < 3300, `pente de ${Math.min(...pentes).toFixed(0)} à ${Math.max(...pentes).toFixed(0)} tr/min/s au lieu de 3000`);
});

test("sifflement de turbo : il erre, sans période courte", () => {
  let haut = 0; for (let t = 0; t < 60; t += 0.01) haut = Math.max(haut, Math.abs(errance(t))); assert.ok(haut > 0.7 && haut <= 1);
  for (let retard = 0.5; retard < 6; retard += 0.05) { let e = 0; for (let t = 0; t < 20; t += 0.05) e = Math.max(e, Math.abs(errance(t) - errance(t + retard))); assert.ok(e > 0.1, `période de ${retard.toFixed(2)} s`); }
});
