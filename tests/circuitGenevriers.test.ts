// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { lireTrace, type TraceCircuit } from "../src/carte/circuit.ts";

const c = lireTrace(JSON.parse(readFileSync("public/cartes/genevriers/circuit.json", "utf8")) as TraceCircuit), P = c.points;

test("Genévriers : relief vallonné, et pas de creux au droit du passage souterrain (ligne droite)", () => {
  const y = P.map((p) => p.y), d = Math.max(...y) - Math.min(...y);
  assert.ok(d > 28 && d < 38, `dénivelé ${d.toFixed(1)} m`);
  // Entre 500 et 950 m du début du tour la ligne droite monte doucement : le relief laser, lui, tombait de 4 m dans le souterrain.
  for (let i = Math.round(500 / c.pas); i < 950 / c.pas; i++) assert.ok(y[i + 1] - y[i] > -0.05, `creux à ${(i * c.pas).toFixed(0)} m`);
});
