// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { testerObstacle } from "../src/chocs.ts";

test("giratoires : rien ne barre l'anneau, même sous le pont d'un échangeur, et le sol y est plan", () => {
  const P = MONDES_PRETS[0], d = genererMonde(P.graine, P.id, P.nom), carte = construireCarteMonde(d, () => false); let ponts = 0;
  for (const g of d.noeuds) {
    if (!g.giratoire) continue;
    const { rIlot, rExt } = g.giratoire; let dessous = false;
    for (const R of [rIlot + 1.6, (rIlot + rExt) / 2, rExt - 1.6]) for (let a = 0; a < 360; a++) {
      const t = (a / 360) * 2 * Math.PI, x = g.x + Math.cos(t) * R, z = g.z + Math.sin(t) * R;
      if (carte.hauteurSol(x, z, 1e9) > g.y + 3) dessous = true;
      assert.ok(Math.abs(carte.lireSol(x, z, g.y + 0.5).hauteur - g.y) < 0.25, `${g.nom} : sol en ${x.toFixed(0)}, ${z.toFixed(0)}`);
      for (const o of carte.autour(x, z)) assert.ok(!testerObstacle({ x, z, cap: t, vx: 0, vz: 0, w: 0, m: 1400, I: 2000, dl: 0.9, dL: 2.1 }, o, g.y + 0.5), `${g.nom} : ${o.nom} en ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
    if (dessous) ponts++;
  }
  assert.ok(ponts >= 15, `${ponts} giratoires sous un pont`);
});
