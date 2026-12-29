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
