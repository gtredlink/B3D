// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { doserStick } from "../src/manette.ts";
import { MOTOS } from "../src/motos.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES, Moto } from "../src/physique/moto.ts";

/** Un pilote au stick, avec son temps de réaction et une main qui tremble, doit tenir sa voie dans les lacets d'un col. */
test("col des Cimes à moto, au stick : ni chute, ni sortie de route, montée et descente", () => {
  const z = MONDES_PRETS.find((m) => m.id === "azur")!, d = genererMonde(z.graine, z.id, z.nom), carte = construireCarteMonde(d), col = d.routes.find((r) => r.id === "col-alpin")!;
  for (const id of ["mono125", "moineau", "mammouth"]) for (const sens of [1, -1]) {
    const P = sens > 0 ? col.points : [...col.points].reverse(), n = P.length, m = new Moto(MOTOS.find((f) => f.id === id)!); Object.assign(m.aides, NIVEAUX.route.aides);
    let k = 6, dir = 0, pire = 0; const vu: number[] = [];
    m.placer(P[k].x, P[k].z, Math.atan2(P[k].tx * sens, -P[k].tz * sens), carte.lireSol, 10); m.tempAv = m.tempAr = 60;
    for (let i = 0; i < 80000 && k < n - 8 && !m.chute; i++) {
      let proche = 1e9, kk = k; for (let j = Math.max(0, k - 2); j < Math.min(n, k + 8); j++) { const q = Math.hypot(P[j].x - m.x, P[j].z - m.z); if (q < proche) { proche = q; kk = j; } } k = kk;
      if (i % 20 === 0) {
        const v = m.vitesse; let s = 0, j = k; while (j < n - 2 && s < 4 + v * 1.05) { s += Math.hypot(P[j + 1].x - P[j].x, P[j + 1].z - P[j].z); j++; }
        const dx = P[j].x - m.x, dz = P[j].z - m.z, e = Math.atan2(dx, -dz) - m.cap;
        vu.push(Math.max(-1, Math.min(1, Math.atan((2 * v * v * Math.sin(e)) / Math.hypot(dx, dz) / 9.81) / 0.9))) /* part du bord de course : la gomme du jeu laisse pencher davantage */;
        pire = Math.max(pire, Math.abs((P[k].z - m.z) * P[k].tx - (P[k].x - m.x) * P[k].tz));
      }
      const w = vu[Math.max(0, vu.length - 9)] ?? 0, x = doserStick(Math.sign(w) * Math.abs(w) ** (1 / 2.2) * 0.98 + 0.03 * Math.sin(0.031 * i), 1), p = Math.abs(x) > Math.abs(dir) && x * dir >= 0 ? 0.0056 : 0.007; dir += Math.max(-p, Math.min(p, x - dir));
      let lim = 25, s = 0; for (let j = k; j < Math.min(n - 1, k + 40) && s < 60; j++) { lim = Math.min(lim, Math.sqrt((0.38 * 9.81) / Math.max(1e-3, Math.abs(P[j].courbure)) + 7 * s)); s += Math.hypot(P[j + 1].x - P[j].x, P[j + 1].z - P[j].z); }
      const ev = lim - m.vitesse; m.pas({ ...COMMANDES_NEUTRES, gaz: Math.max(0, Math.min(0.9, ev * 0.35 + 0.1)), freinAvant: ev < -0.6 ? Math.min(0.5, -ev * 0.2) : 0, freinArriere: ev < -0.6 ? 0.2 : 0, direction: dir }, carte.lireSol);
    }
    assert.equal(m.raisonChute, "", `${id} sens ${sens}, repère ${k}`); assert.ok(pire < col.largeur / 2, `${id} sens ${sens} : ${pire.toFixed(1)} m de l'axe`);
  }
});
