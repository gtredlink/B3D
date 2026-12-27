import assert from "node:assert/strict";
import { test } from "node:test";
import { AVERSES, Meteo } from "../src/meteo.ts";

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
