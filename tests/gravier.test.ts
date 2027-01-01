// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { mondeDuJeu } from "../outils/signalisation.ts";
import { niveauGravier, synthetiserGravier } from "../src/audio/gravier.ts";
import { tirages } from "../src/concessions.ts";

test("gravier : crépitement sans souffle aigu ni clic, plus grainé au pas", () => {
  const sr = 24000, bande = (d: Float32Array, hz: number) => { const c = 1 - Math.exp((-6.2832 * hz) / sr); let a = 0, b = 0, e = 0; for (const x of d) { a += c * (x - a); b += c * (a - b); e += (x - b) ** 2; } return e; }, relief = (d: Float32Array) => { let e = 0, q = 0; for (const x of d) { e += x * x; q += x ** 4; } return (q * d.length) / e ** 2; };
  const L = (["lent", "vite"] as const).map((a, i) => synthetiserGravier(sr, a, tirages(7 + i)));
  for (const d of L) { let e = 0; for (const x of d) e += x * x; assert.ok(Math.abs(Math.sqrt(e / d.length) - 0.1) < 0.01); assert.ok(bande(d, 5000) < e * 0.25, "trop d'aigu"); assert.ok(Math.abs(d[0] - d[d.length - 1]) < 0.15, "couture"); }
  assert.ok(relief(L[0]) > relief(L[1]) && relief(L[1]) > 3.2, `${relief(L[0])} ${relief(L[1])}`);
  assert.equal(niveauGravier(0, 1).lent, 0); assert.equal(niveauGravier(20, 0).vite, 0); assert.ok(niveauGravier(20, 1).vite > niveauGravier(6, 1).vite && niveauGravier(2, 1).lent > niveauGravier(20, 1).lent);
});
test("gravier : toutes les routes en gravier crépitent, aucune route revêtue", () => {
  const { d, carte } = mondeDuJeu(); let n = 0;
  for (const r of d.routes) { if (r.niveau || r.surface === "terre") continue; const p = r.points[r.points.length >> 1], lat = r.terrePlein ? r.terrePlein.demi + 4 : 1, s = carte.lireSol(p.x - p.tz * lat, p.z + p.tx * lat, p.y + 0.5); if (r.surface === "gravier") n++; assert.equal(Boolean(s.gravier), r.surface === "gravier", r.id); }
  assert.ok(n > 30, `${n} routes`);
});
