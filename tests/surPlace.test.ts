// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { testerObstacle } from "../src/chocs.ts";

const P = MONDES_PRETS[0], d = genererMonde(P.graine, P.id, P.nom), carte = construireCarteMonde(d, () => false);

test("remise en route : au même endroit, sur la chaussée, dans son sens, sans obstacle", () => {
  const loin: string[] = []; let n = 0;
  for (const r of d.routes) for (let i = 3; i < r.points.length - 3; i += 9) for (const e of [-0.3, 0.3, 0.5 + 4 / r.largeur]) for (const s of [1, -1]) {
    const p = r.points[i], x = p.x - p.tz * r.largeur * e, z = p.z + p.tx * r.largeur * e, cap = Math.atan2(p.tx * s, -p.tz * s), q = carte.surPlace(x, z, p.y, cap); n++;
    if (!q) { loin.push(`${r.id} : rien`); continue; }
    const ecart = Math.hypot(q.x - x, q.z - z); if (ecart > r.largeur * 0.75 + 7) loin.push(`${r.id} s ${p.s.toFixed(0)} : ${ecart.toFixed(0)} m`);
    assert.ok(Math.abs(q.y - carte.lireSol(q.x, q.z, q.y + 0.5).hauteur) < 0.6, `${r.id} : hauteur en ${q.x.toFixed(0)}, ${q.z.toFixed(0)}`);
    assert.ok(!carte.autour(q.x, q.z).some((o) => testerObstacle({ x: q.x, z: q.z, cap: q.cap, vx: 0, vz: 0, w: 0, m: 1400, I: 2000, dl: 0.95, dL: 2.3 }, o, q.y + 0.5)), `${r.id} : obstacle`);
  }
  assert.ok(loin.length < n * 0.01, `${loin.length} sur ${n} : ${loin.slice(0, 12).join(" ; ")}`);
});

test("remise en route : dans un giratoire, on reste sur l'anneau et on tourne dans le bon sens", () => {
  for (const g of d.noeuds) { if (!g.giratoire) continue; for (let a = 0; a < 12; a++) { const t = (a / 12) * 2 * Math.PI, R = (g.giratoire.rIlot + g.giratoire.rExt) / 2, x = g.x + Math.cos(t) * R, z = g.z + Math.sin(t) * R, q = carte.surPlace(x, z, g.y, 0)!; assert.ok(Math.hypot(q.x - x, q.z - z) < 0.5, g.nom); assert.ok(Math.sin(q.cap) * Math.sin(t) + Math.cos(q.cap) * Math.cos(t) > 0.99); } }
});
