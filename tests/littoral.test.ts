// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { genererMonde } from "../src/carte/mondeProcedural.ts";

const MER = /^(mimosa-|ville5-|sauvage-|village-calanque)/;
const sans = genererMonde(42, "azur", "A", { littoral: false }), avec = genererMonde(42, "azur", "A", { ile: false });

test("bord de mer : l'existant ne bouge pas, les sauvegardes restent valables", () => {
  // Les droites assouplies ont leur propre contrôle (droites.test.ts) : ici, le bord de mer seul
  const avec = genererMonde(42, "azur", "A", { plaisir: false });
  const routes = new Map(avec.routes.map((r) => [r.id, r]));
  for (const r of sans.routes) {
    const q = routes.get(r.id); assert.ok(q, `${r.id} a disparu`);
    assert.equal(q.points.length, r.points.length, r.id);
    for (const i of [0, r.points.length >> 1, r.points.length - 1]) assert.deepEqual([q.points[i].x, q.points[i].y, q.points[i].z], [r.points[i].x, r.points[i].y, r.points[i].z], `${r.id} déplacée`);
  }
  for (const k of ["stations", "garages", "relais", "lieux", "departs"] as const) for (const a of sans[k]) {
    const b = (avec[k] as readonly { id: string; x: number; z: number }[]).find((q) => q.id === (a as { id: string }).id);
    assert.ok(b, `${k} ${(a as { id: string }).id} a disparu`); assert.ok(Math.hypot(b.x - a.x, b.z - a.z) < 0.01, `${k} ${b.id} déplacé`);
  }
});

test("bord de mer : routes hors de l'eau, équipements et plages en place, noms uniques", () => {
  const routes = avec.routes.filter((r) => MER.test(r.id)); assert.ok(routes.length >= 24, `${routes.length} routes`);
  for (const r of routes) for (const p of r.points) assert.ok(p.y > 3, `${r.id} s ${p.s | 0} : chaussée à ${p.y.toFixed(1)} m`);
  assert.equal(avec.stations.length - sans.stations.length, 2); assert.equal(avec.relais.length - sans.relais.length, 3);
  const plages = avec.lieux.filter((l) => l.id.startsWith("lieu-mer-") && l.genre === "plage"); assert.ok(plages.length >= 9, `${plages.length} plages`);
  for (const l of plages) assert.ok(l.anse, `${l.id} sans rivage`);
  for (const k of ["stations", "relais", "lieux"] as const) { const n = (avec[k] as readonly { nom: string }[]).map((q) => q.nom); assert.deepEqual(n.filter((x, i) => n.indexOf(x) !== i), [], `${k} : noms en double`); }
});
