// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { motoParId } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";

/** En appui à 90 km/h, direction tenue : frein avant gardé 1,2 s, puis relâché peu à peu. Angles en degrés. */
function essai(id: string, frein: number, abs = true) {
  const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 }), m = new Moto(motoParId(id)), deg = () => Math.abs(m.roulis) * 57.3;
  Object.assign(m.aides, NIVEAUX.sport.aides, { boiteAuto: true }); if (!abs) m.aides.abs = false;
  m.placer(0, 0, 0, sol, 25); m.tempAv = m.tempAr = 70;
  let avant = 0, bas = 90, haut = 0;
  for (let i = 0; i < 4600 && !m.chute; i++) {
    const f = i < 2200 ? 0 : i < 3400 ? frein * Math.min(1, (i - 2200) / 150) : frein * Math.max(0, 1 - (i - 3400) / 900);
    m.pas({ ...COMMANDES_NEUTRES, direction: Math.min(0.9, i * 0.006), gaz: i < 2200 ? Math.max(0, Math.min(1, (25 - m.u) * 0.5 + 0.2)) : 0, freinAvant: f }, sol);
    if (i === 2200) avant = deg(); if (i > 2200) bas = Math.min(bas, deg()); if (i > 3400) haut = Math.max(haut, deg());
  }
  return { perd: avant - bas, rebond: haut - avant, chute: m.chute };
}
test("frein avant sur l'angle : un filet de frein se garde, un gros freinage redresse, sans zigzag au relâchement", () => {
  for (const id of ["loup1290", "sportive", "roadster", "merle"]) {
    const filet = essai(id, 0.15), moyen = essai(id, 0.3), fort = essai(id, 0.8);
    assert.ok(!filet.chute && filet.perd < 4.5 && filet.rebond < 6, `${id}, filet : ${JSON.stringify(filet)}`);
    assert.ok(!moyen.chute && moyen.perd > filet.perd && moyen.perd < 8 && moyen.rebond < 7, `${id}, moyen : ${JSON.stringify(moyen)}`);
    if (id !== "merle") assert.ok(!fort.chute && fort.perd > moyen.perd + 3, `${id}, fort : ${JSON.stringify(fort)}`);
  }
});
test("frein avant écrasé sur l'angle sans antiblocage : l'avant se dérobe", () => { assert.ok(essai("sportive", 1, false).chute); });
