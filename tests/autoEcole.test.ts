// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PAR_EXAMEN, QUESTIONS, tirerExamen } from "../src/autoEcole.ts";

test("permis repassé : les questions changent à chaque examen, et toutes passent avant qu'une revienne", () => {
  const n = Math.floor(QUESTIONS.length / PAR_EXAMEN); assert.ok(n >= 6); const vues = new Set<string>();
  for (let k = 0; k < n; k++) { const e = tirerExamen(); assert.equal(new Set(e.questions).size, PAR_EXAMEN); assert.ok(e.hesite.size === 2 && [...e.hesite].every((i) => i < PAR_EXAMEN)); for (const q of e.questions) { assert.ok(!vues.has(q[0]), q[0]); vues.add(q[0]); } }
  for (const h of [0, 0.5, 0.999]) for (let k = 0; k < 9; k++) assert.equal(new Set(tirerExamen(() => h).questions).size, PAR_EXAMEN);
});
test("questions du code : trois réponses, une bonne, courtes et traduites partout", () => {
  assert.equal(new Set(QUESTIONS.map((q) => q[0])).size, QUESTIONS.length);
  const L = ["en", "es", "it", "de", "pt"].map((l) => [l, readFileSync(new URL(`../src/langues/${l}.ts`, import.meta.url), "utf8")] as const);
  for (const [q, choix, bon] of QUESTIONS) { assert.ok(choix.length === 3 && new Set(choix).size === 3 && bon >= 0 && bon < 3, q); for (const t of [q, ...choix]) { assert.ok(t.length < 62, t); if (/^[\d,. ]+(km\/h|mm|cm|m)?$/.test(t)) continue; for (const [l, s] of L) assert.ok(s.includes(`"${t}": `), `${l} : ${t}`); } }
});
