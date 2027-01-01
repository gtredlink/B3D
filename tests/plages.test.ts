// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { avecCampagne, campagneDe } from "../src/campagne.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { avecFonds, fondsDe, pointFond } from "../src/fondLieux.ts";

test("plages : chacune descend jusqu'à l'eau par une pente douce, sans forêt sur le sable", () => {
  const p = MONDES_PRETS[0], d = genererMonde(p.graine, p.id, p.nom), carte = avecCampagne(avecFonds(construireCarteMonde(d), d), d), C = campagneDe(carte)!;
  const plages = fondsDe(carte).filter((f) => f.l.genre === "plage" && f.l.anse);
  assert.ok(plages.length >= 3, `${plages.length} plages`);
  for (const f of plages) {
    const H = (u: number) => { const q = pointFond(f, u, 0); return d.hauteurNaturelle(q.x, q.z); };
    const A = f.l.anse!; let eau = 0; if (A.lagune) eau = 40; else for (let u = 10; u < 260 && !eau; u += 2) if (H(u) < 0) eau = u;
    assert.ok(eau > 0, `${f.l.id} : pas d'eau à moins de 260 m`);
    for (let u = 30; u < eau; u += 4) {
      assert.ok(Math.abs(H(u + 4) - H(u)) / 4 < 0.45, `${f.l.id} : ressaut à ${u} m`);
      const q = pointFond(f, u, 0); for (const m of C.massifs) assert.ok(Math.hypot(m.x - q.x, m.z - q.z) > 4, `${f.l.id} : bois sur le sable à ${u} m`);
    }
  }
});
