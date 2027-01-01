// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { Finesse } from "../src/finesse.ts";
/** Joue `s` secondes ; la durée d'une image dépend de la finesse. */
function jouer(c: Finesse, s: number, duree: (f: number) => number) { let t = 0, n = 0; while (t < s) { const d = duree(c.facteur); t += d; if (c.pas(d)) n++; } return n; }

test("finesse : la finesse baisse jusqu'à tenir 60 images par seconde, pas plus bas", () => {
  const c = new Finesse(), carte = (f: number) => Math.max(1 / 60, 0.0205 * f * f);
  jouer(c, 20, carte); assert.ok(c.facteur < 1 && c.facteur >= 0.73); assert.ok(carte(c.facteur) < 1 / 55, `${1 / carte(c.facteur)} images/s`);
});
test("finesse : rien ne bouge quand tout va bien, ni sur un gel isolé", () => {
  const c = new Finesse(); let i = 0; assert.equal(jouer(c, 60, () => (i++ % 90 === 0 ? 0.15 : 1 / 60)), 0); assert.equal(c.facteur, 1);
});
test("finesse : un écran à 30 images ou un processeur saturé ne fait pas perdre de finesse", () => {
  const c = new Finesse(); jouer(c, 20, () => 1 / 30); assert.equal(c.facteur, 1); assert.ok(jouer(c, 40, () => 1 / 30) === 0, "elle n'insiste pas");
});
test("finesse : la finesse revient quand la scène s'allège, sans va-et-vient", () => {
  const c = new Finesse(); jouer(c, 15, (f) => Math.max(1 / 60, 0.022 * f * f)); assert.ok(c.facteur < 1);
  const d = new Finesse(); d.facteur = c.facteur; jouer(c, 300, () => 1 / 60); assert.equal(c.facteur, 1);
  assert.ok(jouer(d, 120, (f) => Math.max(1 / 60, 0.0205 * f * f)) <= 6);
});
