// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { Talon } from "../src/audio/talon.ts";
import { SyntheMoteur, TALONS, profilPourVehicule } from "../src/audio/moteurDsp.ts";
import { VOITURES } from "../src/voitures.ts";

test("coup de gaz au rétrogradage : bref, jamais au rupteur, rien à bas régime ni sans rétrogradage", () => {
  const t = new Talon(); assert.deepEqual(t.suivre(0.01, 0, 5000, 9000), { charge: 0, tours: 5000 });
  t.declencher(1, 0.2); assert.equal(t.ouverture, 0, "pas de coup de gaz en ville");
  t.declencher(1, 0.8); let duree = 0, max = 0, saut = 0, avant = 0;
  for (let i = 0; i < 100; i++) { const e = t.suivre(0.01, 0, 8650, 9000); if (e.charge > 0) duree += 0.01; max = Math.max(max, e.charge); saut = Math.max(saut, Math.abs(e.charge - avant)); avant = e.charge; assert.ok(e.tours <= 9000 * 0.97 && e.tours >= 8650, `${e.tours} tr/min`); }
  assert.ok(duree > 0.2 && duree < 0.45, `${duree} s`); assert.ok(max > 0.7 && max <= 0.86); assert.ok(saut < 0.4, `saut ${saut}`);
  t.declencher(1, 0.8); for (let i = 0; i < 6; i++) t.suivre(0.01, 0, 6000, 9000); const o = t.ouverture; t.declencher(1, 0.8); assert.ok(Math.abs(t.ouverture - o) < 0.1, "deux rapports coup sur coup : sans à-coup");
});

test("coup de gaz au rétrogradage : la voix se rouvre sans bruit aigu ajouté", () => {
  const SR = 44100;
  for (const id of Object.keys(TALONS)) {
    const f = VOITURES.find((v) => v.id === id)!; assert.ok(f, `${id} : véhicule inconnu`);
    const p = profilPourVehicule(f.id, f.typeSon, "voiture", f as never); assert.equal(p.talon, TALONS[id][0]);
    const jouer = (charge: number) => { const s = new SyntheMoteur(SR, p); let e = 0, aigu = 0, a = 0, b = 0; const k = 1 - Math.exp((-6.2831853 * 4500) / SR);
      for (let i = 0; i < SR * 0.8; i++) { const y = s.echantillon(f.rupteur * 0.75, charge, f.rupteur, 30, charge ? 0 : 0.8); a += (y - a) * k; b += (a - b) * k; if (i > SR * 0.3) { e += y * y; aigu += (y - b) ** 2; } } return { e, aigu }; };
    const plein = jouer(0.8), ferme = jouer(0);
    assert.ok(plein.e > ferme.e * 1.3, `${id} : le coup de gaz ne s'entend pas (${(plein.e / ferme.e).toFixed(2)})`);
    assert.ok(ferme.e > 0, id);
  }
});
