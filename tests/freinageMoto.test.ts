// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { MOTOS } from "../src/motos.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES, Moto } from "../src/physique/moto.ts";

/** Avec les aides, ni le frein ni le moteur au rétrogradage ne bloquent la roue arrière : au plus un dixième de seconde d'affilée. */
test("motos, aides actives : la roue arrière ne reste pas bloquée au freinage, au sec comme sous la pluie", () => {
  for (const f of MOTOS.filter((m, i) => i % 5 === 0 || ["mono125", "moineau", "hayase1000"].includes(m.id))) for (const [av, ar, mu] of [[1, 1, 1], [1, 0, 1], [0, 1, 1], [1, 0.35, 0.65]]) {
    const m = new Moto(f), sol = () => ({ hauteur: 0, mu, roulement: 0.012 }); Object.assign(m.aides, NIVEAUX.route.aides); m.placer(0, 0, 0, sol, 100 / 3.6); m.tempAv = m.tempAr = 60;
    let suite = 0, pire = 0;
    for (let i = 0; i < 8000 && !m.chute && m.u > 3; i++) {
      const k = i > 400 ? 1 : 0; m.pas({ ...COMMANDES_NEUTRES, gaz: k ? 0 : 0.2, freinAvant: av * k, freinArriere: ar * k }, sol);
      suite = k && m.u - m.roueAr * f.rayonArriere > 0.35 * m.u ? suite + 1 : 0; pire = Math.max(pire, suite);
    }
    assert.equal(m.raisonChute, "", f.id); assert.ok(pire < 100, `${f.id}, freins ${av}/${ar}, sol ${mu} : roue bloquée ${pire} ms d'affilée`);
  }
});

/** Freins relâchés : la roue arrière retrouve l'allure de la route presque sans délai, sinon la moto devient inconduisible. */
test("motos, aides actives : freins relâchés, la roue arrière reprend sa vitesse aussitôt", () => {
  for (const id of ["mono125", "moineau", "roadster", "mammouth"]) for (const mu of [1, 0.65]) for (const duree of [0.5, 1.2]) {
    const m = new Moto(MOTOS.find((f) => f.id === id)!), sol = () => ({ hauteur: 0, mu, roulement: 0.012 }); Object.assign(m.aides, NIVEAUX.route.aides); m.placer(0, 0, 0, sol, 28); m.tempAv = m.tempAr = 60;
    let av = 0, ar = 0, delai = 0;
    for (let t = 0; t < duree + 1.2; t += 0.001) {
      const k = t < duree; av += Math.max(-0.016, Math.min(0.004, (k ? 0.95 : 0) - av)); ar += Math.max(-0.02, Math.min(0.003, (k ? 0.35 : 0) - ar));
      m.pas({ ...COMMANDES_NEUTRES, freinAvant: av, freinArriere: ar }, sol); if (!k && m.u - m.roueAr * m.fiche.rayonArriere > 0.05 * m.u) delai = t - duree;
    }
    assert.ok(delai < 0.2, `${id}, sol ${mu}, ${duree} s de frein : ${(delai * 1000).toFixed(0)} ms avant de retrouver l'adhérence`);
  }
});
