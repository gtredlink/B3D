// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Aucun parapet de pont ne mord sur la chaussée d'une route qui le rejoint ; partout ailleurs il reste fermé. */
import assert from "node:assert/strict"; import { test } from "node:test";
import { genererMonde } from "../src/carte/mondeProcedural.ts";

test("ponts d'Azur : aucun muret sur la chaussée d'une route qui s'y raccorde", () => {
  const d = genererMonde(42, "azur", "A"), fautes: string[] = []; let poses = 0, ouverts = 0;
  for (const r of d.routes) if (r.niveau > 0) for (let i = 0; i < r.points.length - 1; i += 2) {
    const a = r.points[i], b = r.points[Math.min(r.points.length - 1, i + 2)]; if (r.parapet && (a.s < r.parapet.s0 || b.s > r.parapet.s1)) continue;
    const bouts = d.routes.filter((q) => q !== r && [q.noeudDepart, q.noeudArrivee].some((n) => n !== undefined && (n === r.noeudDepart || n === r.noeudArrivee)));
    for (const c of [-1, 1]) {
      if (r.parapetOuvert?.has(i * 2 + (c > 0 ? 1 : 0))) { ouverts++; continue; } poses++; const l = (r.largeur / 2 + 0.65 - 0.24) * c;
      for (const p of [a, b]) for (const q of bouts) for (let k = 1; k < q.points.length; k++) {
        const u = q.points[k - 1], v = q.points[k], x = p.x - p.tz * l, z = p.z + p.tx * l; if (Math.abs(u.x - x) > 40 || Math.abs(u.z - z) > 40) continue;
        const dx = v.x - u.x, dz = v.z - u.z, t = Math.max(0, Math.min(1, ((x - u.x) * dx + (z - u.z) * dz) / (dx * dx + dz * dz || 1))), e = Math.hypot(u.x + dx * t - x, u.z + dz * t - z);
        if (e < q.largeur / 2 - 0.05 && Math.abs(u.y - p.y) < 2.5) fautes.push(`${r.nom} et ${q.nom} en ${x.toFixed(0)},${z.toFixed(0)} : ${(q.largeur / 2 - e).toFixed(1)} m`);
      }
    }
  }
  assert.deepEqual(fautes, []); assert.ok(poses > 6000 && ouverts > 10 && ouverts < 120, `${poses} posés, ${ouverts} ouverts`);
});
