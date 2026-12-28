import assert from "node:assert/strict";
import { test } from "node:test";
import { visibilite } from "../outils/visibilite.ts";
import { VOITURES } from "../src/voitures.ts";

// La vue intérieure sert à conduire : ni la planche, ni le volant, ni le capot, ni le haut du pare-brise ne doivent cacher la route.
["premier", "second", "tiers", "dernier"].forEach((lot, k) => test(`${lot} quart du parc : la route se voit en vue intérieure`, () => {
  for (const f of VOITURES.filter((_, i) => i % 4 === k)) {
    const q = visibilite(f);
    assert.ok(q.bas >= 5.5, `${f.id} : ${q.bas}° seulement sous l'horizon, bute à ${q.obstacle}`);
    assert.ok(q.haut >= 4, `${f.id} : ${q.haut}° seulement au-dessus de l'horizon`);
    assert.ok(q.route < 14, `${f.id} : première route visible à ${q.route.toFixed(1)} m`);
  }
}));
