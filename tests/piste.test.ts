// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ROADSTER } from "../src/motos.ts";
import { COMMANDES_NEUTRES, Moto } from "../src/physique/moto.ts";
import { G } from "../src/physique/maths.ts";
import { hauteurSol, LARGEUR, lireSol, PISTE, projeter } from "../src/piste.ts";

test("la piste est continue et sans pente brutale", () => {
  for (const p of PISTE) for (const d of [-7, -LARGEUR / 2, 0, LARGEUR / 2, 7]) {
    const x = p.x - p.tz * d, z = p.z + p.tx * d, j = projeter(x, z)!;
    assert.ok(Math.abs(j.d - d) < 0.35, `écart ${j.d} pour ${d} à ${p.s}`); assert.ok(Math.abs(hauteurSol(x + 0.5, z) - hauteurSol(x, z)) < 0.25);
  }
});

test("un pilote automatique boucle la piste sans tomber", () => {
  for (const vmax of [16, 24]) {
    const m = new Moto(ROADSTER), p0 = PISTE[0]; m.placer(p0.x, p0.z, Math.atan2(p0.tx, -p0.tz), lireSol); m.tempAv = m.tempAr = 60;
    let fait = 0, s = 0, t = 0, pire = 0, cmd = { ...COMMANDES_NEUTRES };
    for (; t < 700 && fait < PISTE.length * 2 && !m.chute; t += 0.001) {
      if (Math.round(t * 1000) % 20 === 0) {
        const p = projeter(m.x, m.z); assert.ok(p, "sortie de piste"); const L = PISTE.length;
        let d = p.s - s; if (d < -1000) d += L * 2; s = p.s; fait += Math.max(0, d); pire = Math.max(pire, Math.abs(p.d));
        const q = PISTE[(p.index + Math.round((6 + m.u * 0.9) / 2)) % L], a = Math.atan2(q.x - m.x, -(q.z - m.z)) - m.cap, e = Math.atan2(Math.sin(a), Math.cos(a)), D = Math.hypot(q.x - m.x, q.z - m.z);
        let vv = vmax; for (let i = 0; i < 50; i++) vv = Math.min(vv, Math.sqrt(5.5 / Math.max(1e-4, Math.abs(PISTE[(p.index + i) % L].courbure)) + i * 8));
        cmd = { ...COMMANDES_NEUTRES, direction: Math.max(-1, Math.min(1, Math.atan((m.u ** 2 * 2 * Math.sin(e)) / D / G) / 0.78)), gaz: Math.max(0, Math.min(0.8, (vv - m.u) * 0.4 + 0.1)), freinAvant: Math.max(0, Math.min(0.6, (m.u - vv - 0.5) * 0.2)) };
      }
      m.pas(cmd, lireSol);
    }
    assert.equal(m.raisonChute, ""); assert.ok(fait >= PISTE.length * 2 * 0.99, `parcouru ${fait}`); assert.ok(pire < 4.5, `écart maximal ${pire.toFixed(1)} m`);
  }
});
