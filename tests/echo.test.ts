// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { dansTunnel, reglagesEcho, rueAutour } from "../src/audio/echo.ts";

const mur = (x: number, z = 0, cap = 0): any => ({ forme: "boite", x, z, cap, dl: 5, dL: 12, nom: "un immeuble" });
test("écho : rue bâtie des deux côtés seulement, plus fort dans un tunnel, et toujours léger", () => {
  assert.equal(rueAutour(0, 0, 0, []).force, 0); assert.equal(rueAutour(0, 0, 0, [mur(12)]).force, 0, "une façade seule ne fait pas une rue");
  const rue = rueAutour(0, 0, 0, [mur(12), mur(-14)]), large = rueAutour(0, 0, 0, [mur(24), mur(-24)]);
  assert.ok(Math.abs(rue.droite - 7) < 0.01 && Math.abs(rue.gauche - 9) < 0.01); assert.ok(rue.force > large.force && large.force > 0);
  const retour = rueAutour(0, 0, Math.PI, [mur(12), mur(-14)]); assert.ok(Math.abs(retour.droite - 9) < 0.01, "demi-tour : les côtés s'échangent");
  assert.equal(rueAutour(0, 0, 0, [{ ...mur(4), dl: 0.9, dL: 2 }, mur(-14)]).force, 0, "une voiture garée n'est pas un mur");
  const t = reglagesEcho(dansTunnel(1, 6)), r = reglagesEcho(rue); assert.ok(t.niveau > 2 * r.niveau && t.niveau < 0.4 && t.boucle < 0.6); assert.ok(t.a > r.a && t.b < 0.4);
});
