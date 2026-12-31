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
