// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { avancerHeure, DUREES_CYCLE, etatCiel, MODES_HEURE, texteHeure } from "../src/heure.ts";

test("heure : le cycle fait un tour complet en 24 minutes et l'affichage suit", () => {
  let h = 9;
  for (let i = 0; i < 24 * 60 * 10; i++) h = avancerHeure(h, 0.1);
  assert.ok(Math.abs(h - 9) < 1e-6);
  assert.equal(texteHeure(7.5), "7 h 30");
  assert.equal(texteHeure(23.999), "23 h 59");
});

test("ciel : jour clair, nuit sombre mais jouable, aucune saute de lumière", () => {
  const midi = etatCiel(MODES_HEURE.jour.heure), minuit = etatCiel(0);
  assert.equal(midi.nuit, 0); assert.equal(minuit.nuit, 1);
  assert.ok(midi.intensiteAstre > 2.5 && minuit.ambiante > 0.3 && minuit.intensiteAstre > 0.2);
  let av = etatCiel(0);
  for (let h = 0.01; h <= 24; h += 0.01) {
    const e = etatCiel(h);
    assert.ok(Math.abs(e.intensiteAstre - av.intensiteAstre) < 0.05 && Math.abs(e.nuit - av.nuit) < 0.05, `saut à ${h.toFixed(2)}`);
    assert.ok(Math.abs(Math.hypot(...e.astre) - 1) < 1e-9 && e.astre[1] > 0.1, `astre à ${h.toFixed(2)}`);
    if (e.lune !== av.lune) assert.ok(e.intensiteAstre < 0.05, "le soleil et la lune se relaient dans le noir");
    for (const c of [...e.zenith, ...e.horizon]) assert.ok(c >= 0 && c <= 1);
    av = e;
  }
});

test("cycle : la durée d'une journée est réglable", () => {
  for (const [minutes] of DUREES_CYCLE) {
    const h = avancerHeure(6, (minutes * 60) / 4, minutes);
    assert.ok(Math.abs(h - 12) < 1e-9, `${minutes} min : un quart de journée mène à ${h} h`);
  }
});
