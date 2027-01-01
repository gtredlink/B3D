// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ANGLE_COUPE, coupesLisses, lireTable, pointLisse } from "../src/carte/arrondi.ts";
import { genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";

const carte = genererMonde(MONDES_PRETS[0].graine, MONDES_PRETS[0].id, MONDES_PRETS[0].nom);

test("virages bien ronds à l'image : jamais plus de 4° entre deux coupes, à moins de 35 cm de la route où l'on roule", () => {
  let coupes = 0, travees = 0;
  for (const r of carte.routes) { const P = r.points; for (let i = 0; i < P.length - 1; i += 2) {
    const l = coupesLisses(P, i, Math.min(P.length - 1, i + 2)); travees++; coupes += l.length - 1;
    for (let k = 1; k < l.length; k++) {
      const a = pointLisse(P, l[k - 1]), b = pointLisse(P, l[k]), d = Math.abs(Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz)); assert.ok(d < 0.07, `${r.id} à ${a.s.toFixed(0)} m : ${(d * 57.3).toFixed(1)}°`);
      if (l.length > 2) { const u = (l[k - 1] + l[k]) / 2, e = Math.floor(u), t = u - e, q = pointLisse(P, u); assert.ok(Math.hypot(q.x - P[e].x - (P[e + 1].x - P[e].x) * t, q.z - P[e].z - (P[e + 1].z - P[e].z) * t) < 0.35, `${r.id} à ${q.s.toFixed(0)} m`); }
    }
  } }
  assert.ok(coupes < travees * 1.3, `${coupes} coupes pour ${travees} travées : les lignes droites n'en demandent pas plus`);
});

test("aux points de la route, la courbe passe exactement par eux", () => {
  const P = carte.routes[0].points; for (let i = 0; i < 20; i++) assert.equal(pointLisse(P, i), P[i]); assert.equal(pointLisse(P, P.length - 1), P[P.length - 1]);
  assert.equal(lireTable([0, 2, 6], 1.5), 4); assert.equal(lireTable([0, 2, 6], 2), 6); assert.ok(ANGLE_COUPE > 0);
});
