// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { animation, foyers, moment, rue, VIES, vitrines } from "../src/rythmeLieux.ts";
import type { GenreLieu } from "../src/lieux.ts";
const GENRES = Object.keys(VIES) as (keyof typeof VIES)[];

test("chaque genre de lieu a des horaires cohérents : du monde à son heure, personne une fois fermé, pas de saut brusque", () => {
  for (const g of GENRES) {
    let max = 0; for (let h = 0; h < 24; h += 0.1) {
      const m = moment(g, h), n = moment(g, h + 0.1); max = Math.max(max, m.monde);
      assert.ok(m.monde >= 0 && m.monde <= 1 && m.lumiere >= 0 && m.lumiere <= 1, `${g} à ${h.toFixed(1)} h`);
      assert.ok(Math.abs(n.monde - m.monde) < 0.25, `${g} à ${h.toFixed(1)} h : ${m.monde.toFixed(2)} puis ${n.monde.toFixed(2)}`);
    }
    assert.ok(max > 0.9, `${g} : jamais plein`);
    if (VIES[g].ouvert.length) { const m = moment(g, 3); assert.ok(!m.ouvert && m.monde === 0 && m.lumiere <= 0.6, `${g} ouvert à 3 h`); }
  }
});
test("le rythme est celui d'une ville française : midi et soir au restaurant, matin au marché, après-midi à la plage", () => {
  const m = (g: GenreLieu, h: number) => moment(g, h).monde;
  assert.ok(m("restaurant", 12.8) > 0.9 && m("restaurant", 21) > 0.9 && m("restaurant", 16) < 0.2);
  assert.ok(m("marche", 10) > 0.9 && m("marche", 16) === 0 && m("plage", 15) > m("plage", 10));
  assert.ok(moment("hopital", 3).lumiere === 1 && moment("mairie", 21).lumiere < 0.3);
  assert.ok(rue(3) < 0.1 && rue(12.5) > 0.85 && foyers(20) > 0.9 && foyers(3) < 0.15 && vitrines(22) < 0.4);
});
test("un restaurant plein anime ses abords, pas toute la ville, et se calme l'après-midi", () => {
  const l = [{ id: "r", genre: "restaurant" as const, x: 0, z: 0 }];
  assert.ok(animation(l, 40, 0, 13) > 0.8 && animation(l, 40, 0, 16) < 0.2 && animation(l, 500, 0, 13) === 0);
});
