// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { decrirePassage, synthetiserPassage, type Passage } from "../src/audio/passage.ts";
const SR = 44100, suite = (g: number) => () => (g = (g * 16807) % 2147483647) / 2147483647;
const auto = (charge: number, regime: number, plus: Partial<Passage> = {}): Passage => ({ moto: false, cylindres: 4, tours: regime * 7000, regime, charge, ...plus });
const crete = (x: Float32Array) => x.reduce((m, y) => Math.max(m, Math.abs(y)), 0);
/** Part de l'énergie au-dessus de `hz`, par un passe-bas du premier ordre appliqué deux fois. */
const aigu = (x: Float32Array, hz: number) => { const k = 1 - Math.exp((-6.2831853 * hz) / SR); let a = 0, b = 0, e = 0, h = 0; for (const y of x) { a += (y - a) * k; b += (a - b) * k; e += y * y; h += (y - b) ** 2; } return h / e; };

test("passage de rapport : long et feutré sur un filet de gaz, court et plein à pleine charge", () => {
  const filet = decrirePassage(auto(0.12, 0.35)), plein = decrirePassage(auto(1, 0.95));
  assert.ok(filet.duree > 2 * plein.duree && filet.duree < 0.3 && plein.duree > 0.05, `${filet.duree} / ${plein.duree}`);
  for (const moto of [false, true]) {
    const f = (g: number, r: number) => crete(synthetiserPassage(SR, auto(g, r, { moto }), suite(7)));
    assert.ok(f(1, 0.95) > 1.6 * f(0.12, 0.35)); assert.ok(f(1, 0.95) > f(1, 0.6) && f(1, 0.6) > f(0.4, 0.6)); assert.ok(f(1, 1.02) <= 1); assert.equal(f(0.03, 0.9), 0);
  }
});
test("passage de rapport : rien à bas régime sur un filet, présent et long à mi-régime, bref et explosif en haut", () => {
  const e = (g: number, r: number, moto = false) => { const x = synthetiserPassage(SR, auto(g, r, { moto }), suite(7)); return { c: crete(x), d: decrirePassage(auto(g, r, { moto })) }; };
  for (const moto of [false, true]) {
    const bas = e(0.12, 0.25, moto), mi = e(0.15, 0.5, moto), miFort = e(0.9, 0.5, moto), haut = e(1, 0.95, moto);
    assert.ok(bas.c < 0.03, `bas ${bas.c}`); assert.ok(mi.c > 3 * bas.c && mi.c < 0.5 * haut.c, `mi ${mi.c}`);
    assert.ok(miFort.c > 1.5 * mi.c && miFort.d.duree < 0.65 * mi.d.duree, "à mi-régime, la charge raccourcit et renforce");
    assert.ok(haut.c > miFort.c && haut.d.duree < miFort.d.duree && haut.d.explosif > 0.8 && mi.d.explosif < 0.05);
  }
});
test("passage de rapport : son d'origine, grave et sans claquement sec, quel que soit le moteur", () => {
  for (const moto of [false, true]) for (const cylindres of [1, 2, 3, 4, 6, 8, 10, 12]) for (const [g, r] of [[0.12, 0.4], [0.5, 0.6], [1, 0.95]]) {
    const p = auto(g, r, { moto, cylindres, tours: r * (moto ? 11000 : 7500) }), x = synthetiserPassage(SR, p, suite(11)), d = decrirePassage(p);
    assert.ok(d.cadence < 130, `${cylindres} cyl : ${d.cadence} Hz`); assert.ok(aigu(x, 1200) < 0.12, `${cylindres} cyl, gaz ${g} : ${aigu(x, 1200).toFixed(3)}`);
    let saut = 0; for (let i = 1; i < x.length; i++) saut = Math.max(saut, Math.abs(x[i] - x[i - 1])); assert.ok(saut < 0.05 && Math.abs(x[0]) < 0.01 && Math.abs(x[x.length - 1]) < 0.01, `à-coup ${saut}`);
  }
});
