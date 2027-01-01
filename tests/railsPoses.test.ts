// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { RAILS_POSES } from "../src/carte/railsPoses.ts";

test("glissières rangées d'avance : les mêmes qu'au calcul complet, et l'empreinte suit la carte", () => {
  const m = MONDES_PRETS[0], d = genererMonde(m.graine, m.id, m.nom), ranges = RAILS_POSES[m.id], a = construireCarteMonde(d).decor!;
  assert.ok(a.railsPoses!.rejoue, "île modifiée : relancer node outils/poserFonds.ts");
  delete RAILS_POSES[m.id]; const b = construireCarteMonde(d).decor!; RAILS_POSES[m.id] = ranges;
  assert.ok(!b.railsPoses!.rejoue && a.rails.length > 1000); assert.deepEqual(a.rails, b.rails);
  d.noeuds[3].x += 1; assert.ok(!construireCarteMonde(d).decor!.railsPoses!.rejoue, "une carte modifiée garde d'anciennes glissières");
});
