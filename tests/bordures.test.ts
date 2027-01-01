// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { heurterBordure } from "../src/crevaison.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES, PAS, type LecteurSol } from "../src/physique/vehicule.ts";
import { VOITURES } from "../src/voitures.ts";
import { MOTOS } from "../src/motos.ts";
import type { Carnet } from "../src/usure.ts";

const neuf = () => ({ use: { pneus: 0 } }) as unknown as Carnet;
/** Trottoir de 14 cm au-delà de z = -20, pris sous `angle` (degrés avec la bordure). */
const trottoir: LecteurSol = (_x, z) => { const d = z + 20; return { hauteur: d <= 0 ? 0.14 : 0, mu: 0.9, roulement: 0.019, arete: { d, h: 0.14, nx: 0, nz: -1 } }; };
function lancer(genre: "voiture" | "moto", id: string, kmh: number, angle: number) {
  const v = genre === "voiture" ? new Voiture(VOITURES.find((f) => f.id === id)!) : new Moto(MOTOS.find((f) => f.id === id)!), a = ((90 - angle) * Math.PI) / 180, u = kmh / 3.6, c = neuf(); let r: string | null = null;
  v.x = 0; v.z = -20 + 1 + v.fiche.empattement; v.y = v.fiche.cgHauteur; v.cap = a; v.u = u; if (v instanceof Voiture) for (const q of v.roues) q.w = u / v.fiche.rayonRoue;
  for (let t = 0; t < 6 / Math.max(2, u * Math.cos(a)) + 0.3; t += PAS) { v.pas(COMMANDES_NEUTRES, trottoir, PAS); for (const b of v.bordures.splice(0)) r ??= (heurterBordure(c, b) ?? null); }
  return { r, c };
}
test("bordure : règle selon l'allure et l'angle", () => {
  const h = (kmh: number, angle: number) => { const c = neuf(), v = kmh / 3.6; return { r: heurterBordure(c, { roue: 1, vitesse: v, face: v * Math.sin((angle * Math.PI) / 180), h: 0.14 }), c }; };
  assert.equal(h(60, 80).r, "eclate"); assert.equal(h(60, 80).c.creve!.roue, 1); assert.equal(h(55, 20).r, "creve"); assert.equal(h(55, 20).c.creve!.vite, false);
  assert.equal(h(80, 5).r, "use"); assert.equal(h(40, 90).r, "use"); assert.equal(h(8, 90).r, null); assert.ok(h(40, 90).c.use.pneus > h(20, 90).c.use.pneus);
});
test("bordure : en voiture comme à moto, le pneu avant éclate de front au-delà de 50 km/h, jamais au pas", () => {
  for (const [g, id] of [["voiture", "gti7"], ["voiture", "citadine"], ["voiture", "4x4"], ["moto", MOTOS[0].id], ["moto", MOTOS[4].id]] as const) {
    const vite = lancer(g, id, 65, 80), lent = lancer(g, id, 8, 80), biais = lancer(g, id, 65, 20); assert.equal(vite.r, "eclate", `${id} de front`); assert.ok(vite.c.creve!.roue < (g === "moto" ? 1 : 2), `${id} : roue avant`);
    assert.equal(lent.c.creve, undefined, `${id} au pas`); assert.equal(biais.r, "creve", `${id} en biais`);
  }
});
