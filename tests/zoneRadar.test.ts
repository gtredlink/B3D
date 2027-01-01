// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import test from "node:test";
import { RAYON_ZONE, zoneRadar } from "../src/voitureRadar.ts";

test("boîtier d'alerte : la zone suit la voiture-radar, la contient toujours et ne la désigne jamais", () => {
  const o = { x: 0, z: 0 }; let avant = zoneRadar(o, 0);
  for (let t = 0; t < 600; t += 0.5) {
    o.x += 11; const q = zoneRadar(o, t), d = Math.hypot(q.x - o.x, q.z - o.z);
    assert.ok(d < RAYON_ZONE * 0.7 && d > 30, `${d} m du centre`); assert.ok(t === 0 || Math.hypot(q.x - avant.x, q.z - avant.z) < 20, "saut"); avant = q;
  }
});
