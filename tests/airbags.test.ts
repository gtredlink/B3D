// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Airbags : qui en a, quand ils partent, une seule fois jusqu'au garage, et un bruit fort sans être strident. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { airbagsDe, airbagsPour, declencher, declencherTonneau, FRONTAUX, gonflage, POSE, RIDEAU_D, RIDEAU_G } from "../src/airbags.ts";
import { synthetiserAirbag } from "../src/audio/usure.ts";
import { creerDegats, garderDegats, reparerDegats, reprendreDegats } from "../src/degats.ts";
import { electroniqueDe } from "../src/physique/equipements.ts";
import { chiffrer } from "../src/pieces.ts";
import { baremePour } from "../src/valeur.ts";
import { VOITURES } from "../src/voitures.ts";

const moderne = airbagsDe(2018, 1300), kmh = (x: number) => x / 3.6;
test("airbags : équipement selon l'année et le genre", () => {
  assert.deepEqual(airbagsDe(1988, 1000), { conducteur: false, passager: false, rideaux: false, tonneau: false });
  assert.ok(airbagsDe(1997, 1000).passager && !airbagsDe(1997, 1000).rideaux); assert.ok(moderne.rideaux && moderne.tonneau);
  const bus = airbagsDe(2015, 12000); assert.ok(bus.conducteur && !bus.passager && !bus.rideaux); assert.ok(!airbagsDe(2018, 1200, true).conducteur, "voiture de course");
  for (const f of VOITURES) { const e = airbagsPour(f, electroniqueDe("voiture", f.id).annee); if (f.categorie === "Cabriolet") assert.ok(!e.rideaux, f.id); }
});
test("airbags : rien pour un accrochage, les frontaux de face, le rideau du bon côté, rien par l'arrière", () => {
  assert.equal(declencher(moderne, 0, kmh(20), 0, 1), 0); assert.equal(declencher(moderne, 0, kmh(30), 0, 1), FRONTAUX); assert.equal(declencher(moderne, 0, kmh(30), 0.4, 0.92), FRONTAUX);
  assert.equal(declencher(moderne, 0, kmh(25), 1, 0), RIDEAU_G, "poussé vers la droite : choc reçu à gauche"); assert.equal(declencher(moderne, 0, kmh(25), -1, 0), RIDEAU_D);
  assert.equal(declencher(moderne, 0, kmh(16), 1, 0), 0); assert.equal(declencher(moderne, 0, kmh(16), 1, 0, true), RIDEAU_G, "un poteau entre plus profond");
  assert.equal(declencher(moderne, 0, kmh(120), 0, -1), 0); assert.equal(declencherTonneau(moderne, 0), RIDEAU_G | RIDEAU_D); assert.equal(declencherTonneau(airbagsDe(2005, 1300), 0), 0);
});
test("airbags : un coussin ne part qu'une fois, se garde dans la sauvegarde, se paie au garage et redevient prêt", () => {
  const f = VOITURES.find((q) => q.id === "pastille")!, d = creerDegats(); d.avant = d.total = 0.3; const avant = chiffrer(d, baremePour(f)); assert.ok(!avant.some((l) => /airbag/.test(l.nom)), "non partis : rien à payer");
  d.airbags |= declencher(moderne, d.airbags, kmh(60), 0, 1); assert.equal(declencher(moderne, d.airbags, kmh(90), 0, 1), 0); assert.ok(chiffrer(d, baremePour(f)).some((l) => l.nom === "airbags et ceintures"));
  const e = creerDegats(); reprendreDegats(e, JSON.parse(JSON.stringify(garderDegats(d)))); assert.equal(e.airbags, FRONTAUX); reprendreDegats(e, { total: 0.2 }); assert.equal(e.airbags, 0, "ancienne sauvegarde");
  reparerDegats(d); assert.equal(declencher(moderne, d.airbags, kmh(60), 0, 1), FRONTAUX);
});
test("airbags : gonflés en un clin d'œil, puis vidés doucement", () => {
  for (const r of [false, true]) { assert.equal(gonflage(0.05, r), 1); assert.equal(gonflage(POSE, r), 0); let g = 1; for (let t = 0.05; t < POSE; t += 0.05) { const x = gonflage(t, r); assert.ok(x <= g && g - x < 0.06); g = x; } }
  assert.ok(gonflage(2) < 0.05, "la route se revoit vite"); assert.ok(gonflage(3, true) === 1, "un rideau reste tendu");
});
test("airbags : la détonation est brève et mate", () => {
  const sr = 48000, x = synthetiserAirbag(sr); let tot = 0, aigu = 0, y = 0, tete = 0, c = 0; x.forEach((v, i) => { y += 0.408 * (v - y); tot += v * v; aigu += (v - y) ** 2; if (i < sr * 0.25) tete += v * v; c = Math.max(c, Math.abs(v)); });
  assert.ok(c <= 0.93 && c > 0.85); assert.ok(aigu / tot < 0.06, `aigus : ${(aigu / tot).toFixed(3)}`); assert.ok(tete / tot > 0.85); assert.ok(Math.abs(x[x.length - 1]) < 0.001);
});
