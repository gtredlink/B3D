// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { LOGOS, svgLogo } from "../src/logos.ts";
import { MARQUES, MARQUES_PRETEES } from "../src/marques.ts";

test("emblèmes : chaque marque a le sien, distinct, léger et sans trace invalide", () => {
  const noms = new Set([...MARQUES.voiture, ...MARQUES.moto, ...MARQUES_PRETEES].map((m) => m.nom)), vus = new Set<string>();
  for (const n of noms) {
    const s = svgLogo(n); assert.ok(s, `${n} : pas d'emblème`); assert.ok(!/NaN|undefined/.test(s) && s.length < 4500, `${n} : ${s.length} caractères`);
    const dessin = JSON.stringify(LOGOS[n].slice(1)); assert.ok(!vus.has(dessin), `${n} : emblème en double`); vus.add(dessin);
  }
  for (const n of Object.keys(LOGOS)) assert.ok(noms.has(n), `${n} : emblème sans marque`);
});
