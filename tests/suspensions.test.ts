// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { VOITURES } from "../src/voitures.ts";

// Caisses assouplies en 0.1.84 : jusque vers 8° par g pour les plus hautes, comme en vrai.
test("aucune voiture ne tangue : roulis en virage, plongée au freinage et amortissement tenus", () => {
  for (const f of VOITURES) {
    const voie = f.voie ** 2 / 2, emp = f.empattement ** 2 / 2, k = f.raideurAvant + f.raideurArriere, c = f.amortAvant + f.amortArriere;
    const kr = (k + 2 * (f.barreAvant + f.barreArriere)) * voie - f.masse * 9.81 * f.cgHauteur, deg = 180 / Math.PI;
    const roulis = ((f.masse * 7 * f.cgHauteur) / kr) * deg, plongee = ((f.masse * 8 * f.cgHauteur) / (k * emp)) * deg;
    const amorti = (c * voie) / (2 * Math.sqrt(kr * f.inertieRoulis));
    if (process.env.VOIR && /4x4|pickup|suv/.test(f.visuel.carrosserie)) console.log(f.id, roulis.toFixed(1), plongee.toFixed(1), amorti.toFixed(2));
    assert.ok(roulis < 6.2, `${f.id} : ${roulis.toFixed(1)}° de roulis à 7 m/s²`);
    assert.ok(plongee < 4, `${f.id} : ${plongee.toFixed(1)}° de plongée à 8 m/s²`);
    assert.ok(amorti > 0.42, `${f.id} : roulis amorti à ${amorti.toFixed(2)}`);
  }
});
