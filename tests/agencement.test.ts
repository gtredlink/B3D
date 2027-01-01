// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { chevauche, placer } from "../src/agencement.ts";
const ecran = { w: 390, h: 844 }, degats = { x: 10, y: 168, w: 46, h: 64 };

test("agencement : téléphone tenu droit, les dégâts passent sous les boutons rangés le long de la mini-carte", () => {
  const boutons = [{ x: 10, y: 172, w: 42, h: 42 }, { x: 60, y: 172, w: 42, h: 42 }, { x: 10, y: 220, w: 68, h: 44 }, { x: 10, y: 270, w: 44, h: 44 }];
  const z = placer([degats], boutons, ecran); assert.ok(boutons.every((b) => !chevauche(z, b))); assert.ok(z.y >= 314 && z.y < 330);
});
test("agencement : une place libre est gardée, une place prise est rendue", () => {
  const la = { ...degats, y: 400 }; assert.equal(placer([degats], [], ecran, la), la);
  const z = placer([degats], [{ x: 0, y: 380, w: 200, h: 60 }], ecran, la); assert.deepEqual([z.x, z.y], [10, 168]);
  assert.equal(placer([degats], [], { w: 390, h: 420 }, la).y, 168, "hors de l'écran après rotation");
});
test("agencement : écran plein, la place la moins gênante, toujours à l'écran", () => {
  const z = placer([degats, { ...degats, x: 300 }], [{ x: 0, y: 0, w: 390, h: 844 }, { x: 0, y: 0, w: 60, h: 844 }], ecran); assert.equal(z.x, 300); assert.ok(z.y + z.h <= ecran.h);
});
test("agencement : quand aucun départ n'a de place, on en cherche une ailleurs plutôt que de se poser sur une commande", () => {
  // Téléphone couché : boutons en haut, bandeau d'épreuve et entrée du garage au milieu, curseur en bas. Il reste un creux sous les voyants.
  const e = { w: 667, h: 375 }, pris = [{ x: 0, y: 0, w: 667, h: 204 }, { x: 241, y: 208, w: 426, h: 167 }, { x: 12, y: 208, w: 44, h: 62 }, { x: 12, y: 300, w: 200, h: 72 }], m = { x: 12, y: 210, w: 132, h: 81 };
  const z = placer([m, { ...m, x: 116, y: 10 }], pris, e);
  assert.ok(pris.every((o) => !chevauche(z, o)), JSON.stringify(z)); assert.equal(z.x + z.w <= e.w && z.y + z.h <= e.h, true);
});
