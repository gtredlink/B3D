// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AVERSES, Meteo, Temps, tenueHumide, viseeMeteo } from "../src/meteo.ts";

test("météo : averses rares, courtes, annoncées, au plus cinq minutes par heure en moyenne", () => {
  let g = 7; const m = new Meteo(undefined, () => (g = (g * 16807) % 2147483647) / 2147483647);
  let pluie = 0, n = 0, dernier = "", debut = 0; const heures = 400;
  for (let t = 0; t < heures * 3600; t++) {
    const b = m.pas(1); if (m.averse) pluie++;
    if (b === "debut") { assert.equal(dernier, "gouttes", "averse non annoncée"); if (n++) assert.ok(t - debut >= AVERSES.sec[0], "averses trop rapprochées"); debut = t; }
    if (b === "fin") assert.ok(t - debut <= AVERSES.duree[1] + 1);
    if (b) dernier = b;
  }
  const parHeure = pluie / 60 / heures; assert.ok(parHeure > 1.5 && parHeure < 5, `${parHeure.toFixed(1)} min de pluie par heure`);
});

test("météo : l'attente se garde d'une partie à l'autre, sans averse au démarrage", () => {
  const m = new Meteo(3000); m.pas(600); assert.equal(m.attente, 2400); assert.equal(new Meteo(m.attente).reste, 2400);
  for (const x of [0, -5, NaN, "x", null, 1e9]) { const q = new Meteo(x); assert.ok(q.reste >= 120 && q.reste <= AVERSES.sec[1]); }
});

test("météo : l'averse arrive et repart peu à peu, ciel d'abord, gouttes ensuite, route enfin, sans marche d'adhérence", () => {
  const m = new Meteo(300, () => 0.5), c = new Temps(), dt = 1 / 30; let mouille = false, avant = 1, fin = -1, prevCiel = 0, prevPluie = 0; const vu: Record<string, number> = {}, noter = (k: string, t: number) => { vu[k] ??= t; };
  for (let t = 0; t < 1200; t += dt) {
    const b = m.pas(dt), v = viseeMeteo(m); if (b === "debut") noter("debut", t); if (b === "fin") { fin = t; vu.fin = t; } if (fin >= 0 && t > fin + 600) break;
    c.pas(dt, v.ciel, v.pluie); mouille = c.mouille(mouille);
    assert.ok(Math.abs(c.ciel - prevCiel) < 0.002 && Math.abs(c.pluie - prevPluie) < 0.002, "saut visible"); prevCiel = c.ciel; prevPluie = c.pluie;
    // Adhérence du bitume : 1 sec, 0,65 mouillé, comme la lit le jeu.
    const mu = mouille ? tenueHumide(0.65, c.sol) : tenueHumide(1, c.sol) / tenueHumide(1, 0); assert.ok(Math.abs(mu - avant) < 0.03, `marche d'adhérence ${avant.toFixed(2)} → ${mu.toFixed(2)}`); avant = mu;
    if (c.ciel > 0.5) noter("nuages", t); if (c.pluie > 0.05) noter("gouttes", t); if (mouille) noter("mouille", t); if (vu.mouille && !mouille) noter("sec", t); if (c.pluie > 0.95) noter("forte", t);
  }
  assert.ok(vu.nuages < vu.gouttes && vu.gouttes < vu.debut && vu.debut < vu.forte && vu.gouttes < vu.mouille, JSON.stringify(vu));
  assert.ok(vu.forte - vu.nuages > 60 && vu.sec - vu.fin > 60, JSON.stringify(vu)); assert.equal(c.ciel, 0); assert.ok(c.sol === 0);
});
test("météo : la pluie suit la part choisie, de jamais à toujours", () => {
  for (const part of [0.05, 0.3, 0.6, 0.9, 1]) {
    let g = 11, pluie = 0; const m = new Meteo(undefined, () => (g = (g * 16807) % 2147483647) / 2147483647, part), H = 400 * 3600; for (let t = 0; t < H; t += 2) { m.pas(2); if (m.averse) pluie += 2; }
    assert.ok(Math.abs(pluie / H - part) < 0.04 + part * 0.08, `${part} demandé, ${(pluie / H).toFixed(3)} obtenu`);
  }
  const m = new Meteo(3000); m.regler(0.5); assert.ok(m.reste < 600 && m.reste >= AVERSES.voile); m.regler(1); assert.equal(m.reste, AVERSES.voile);
});
