// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Sur circuit, une touchette sans gravité n'arrête personne : le pilote touché poursuit et garde son allure. Un vrai choc l'arrête toujours. */
import { test } from "node:test"; import assert from "node:assert/strict"; import { CAS, MOTOS, touchette } from "./touchette.ts";

test("circuit : touché de 1 à 8 km/h d'écart, un pilote ne s'arrête ni ne ralentit", () => {
  for (const qui of ["pilote", "joueur"] as const) for (const cas of CAS) for (const [T, E] of [[14, 8], [23, 5]] as const) {
    if (cas === "rail" && qui === "joueur") continue;
    const x = touchette(cas, qui, E, T, 3, false); assert.ok(x); if (x.force > 9) continue; // le rail arrivait de biais : vrai choc
    assert.ok(!x.libre && !x.arret && x.a3 >= 0.7, `auto, ${qui}, ${cas}, ${E} km/h : ${JSON.stringify(x)}`);
  }
});
test("circuit : une moto effleurée reste debout et poursuit", () => {
  for (const cas of CAS) { const x = touchette(cas, "pilote", 3, 23, MOTOS[0], true); assert.ok(x); assert.ok(!x.libre && !x.arret && x.a3 >= 0.7, `moto, ${cas} : ${JSON.stringify(x)}`); }
});
test("circuit : moto effleurée par l'arrière par le joueur, au pas ou un peu plus : elle vacille et continue", () => {
  const avant = Math.random; Math.random = () => 0.5;
  try { for (const E of [1, 3, 5]) for (const g of MOTOS) { const x = touchette("arrière", "joueur", E, 23, g, true); assert.ok(x?.contact && !x.libre && x.a3 >= 0.7, `${E} km/h : ${JSON.stringify(x)}`); } const fort = touchette("arrière", "joueur", 25, 23, MOTOS[0], true); assert.ok(fort?.libre, "un vrai choc la couche"); } finally { Math.random = avant; }
});
test("circuit : un vrai choc garde ses suites", () => { const x = touchette("arrière", "joueur", 40, 23, 3, false); assert.ok(x?.libre, JSON.stringify(x)); });
