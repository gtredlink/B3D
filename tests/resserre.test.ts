// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { MOTOS } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.012 }) as never, base = { gaz: 0, freinAvant: 0, freinArriere: 0, freinMain: 0, embrayage: 0, direction: 0.6, poids: 0 };

test("sur l'angle : gaz coupés, toute moto resserre ; le frein arrière resserre plus, sans chute ni dérapage", () => {
  for (const f of MOTOS.filter((m, i) => (i % 9 === 0 || m.id === "loup1290") && !m.electrique && m.rapports.length > 3)) {
    const m = new Moto(f), essai = (c: Partial<typeof base>) => {
      Object.assign(m.aides, NIVEAUX.sport.aides, { boiteAuto: true, modeBoite: "sport" }); m.placer(0, 0, 0, sol, 20); m.tempAv = m.tempAr = 78; let g = 0.2;
      for (let i = 0; i < 2200; i++) { g = Math.max(0, Math.min(0.8, g + (20 - m.u) * 0.0006)); m.pas({ ...base, gaz: g } as never, sol); }
      const r0 = m.u / Math.abs(m.lacet), a0 = Math.abs(m.roulis); let glisse = 0;
      for (let i = 0; i < 1000 && !m.chute; i++) { m.pas({ ...base, gaz: g, ...c } as never, sol); glisse = Math.max(glisse, Math.abs(m.derAr)); }
      assert.ok(!m.chute, `${f.id} : ${m.raisonChute}`); return { r: m.u / Math.abs(m.lacet) / r0, angle: Math.abs(m.roulis) - a0, glisse };
    };
    const coupe = essai({ gaz: 0 }), frein = essai({ gaz: 0, freinArriere: 1 });
    assert.ok(coupe.r < 0.93 && coupe.glisse < 0.05, `${f.id} gaz coupés : rayon ${coupe.r.toFixed(2)}, dérive ${coupe.glisse.toFixed(2)}`);
    assert.ok(frein.r < coupe.r - 0.02 && frein.glisse < 0.15, `${f.id} frein arrière : rayon ${frein.r.toFixed(2)} contre ${coupe.r.toFixed(2)}, dérive ${frein.glisse.toFixed(2)}`);
  }
});
