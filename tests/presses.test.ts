// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { genererMonde } from "../src/carte/mondeProcedural.ts";
import { TraficReseau } from "../src/trafic.ts";
import type { Vehicule } from "../src/physique/vehicule.ts";

// Sur une petite route, un conducteur pressé remonte les plus lents par la voie d'en face, sans toucher personne ; un tranquille reste derrière.
test("petites routes : les pressés doublent les lents, sans accrochage", () => {
  const d = genererMonde(42, "azur", "A"), r = d.routes.find((q) => q.id === "coteaux-anse")!, p = r.points[r.points.length >> 1];
  const t = new TraficReseau(d.routes, d.noeuds), prive = t as unknown as { etats: { double?: number; genre?: string }[] };
  const j = { x: p.x - p.tz * 30, z: p.z + p.tx * 30, y: p.y, cap: 0, vitesse: 0, u: 0, v: 0, lacet: 0, masse: 1400, gabarit: { demiLargeur: 0.9, demiLongueur: 2.1, inertie: 2200 } } as unknown as Vehicule;
  t.erreurs = 1; t.regler(50, j.x, j.z); let doubles = 0, chocs = 0;
  for (let s = 0; s < 2400; s++) { const avant = prive.etats.map((e) => (e.double ?? 0) > 0); t.pas(0.05, j, () => { chocs++; }); prive.etats.forEach((e, i) => { if ((e.double ?? 0) > 0 && !avant[i]) { doubles++; assert.ok(e.genre !== "flaneur", "un flâneur double"); } }); }
  assert.ok(doubles >= 4, `${doubles} dépassements en deux minutes`); assert.ok(chocs <= 1, `${chocs} accrochages`);
});
