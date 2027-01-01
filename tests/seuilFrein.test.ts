// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { MOTOS } from "../src/motos.ts";
import { VOITURES } from "../src/voitures.ts";
import { Moto } from "../src/physique/moto.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.012 });
/** Une roue bloque-t-elle en ligne droite, à cette pédale, sans antiblocage ? */
function bloque(v: Voiture | Moto, p: number): boolean {
  v.aides.abs = false; v.aides.boiteAuto = true; v.placer(0, 0, 0, sol, 60 / 3.6);
  for (let i = 0; i < 600 && v.u > 9; i++) {
    const q = p * Math.min(1, i / 150); v.pas({ ...COMMANDES_NEUTRES, freinAvant: q, freinArriere: q }, sol);
    // Roue arrière d'une moto presque en l'air (moins d'un dixième du poids) : elle se bloque sans rien changer.
    const r = v instanceof Voiture ? v.roues.map((x) => x.w * v.fiche.rayonRoue) : [v.roueAv * v.fiche.rayonAvant, v.chargeAr > v.masse * 0.98 ? v.roueAr * v.fiche.rayonArriere : v.u];
    if (r.some((x) => x < v.u * 0.5)) return true;
  }
  return false;
}
test("sans antiblocage, d'origine ou coupé : aucune roue ne bloque aux trois quarts de la pédale sur sol sec", () => {
  const l = [...VOITURES.filter((f, i) => i % 7 === 0 || ["quaranta", "gti7", "griffe19"].includes(f.id)).filter((f) => !f.kart).map((f) => new Voiture(f)), ...MOTOS.filter((_, i) => i % 7 === 0).map((f) => new Moto(f))];
  assert.deepEqual(l.filter((v) => bloque(v, 0.75)).map((v) => v.fiche.id), []);
});
test("mouillé ou pied au plancher trop longtemps : sans antiblocage, une roue peut toujours bloquer", () => {
  const v = new Voiture(VOITURES.find((f) => f.id === "quaranta")!), eau = () => ({ hauteur: 0, mu: 0.6, roulement: 0.012 });
  v.aides.abs = false; v.placer(0, 0, 0, eau, 60 / 3.6); let b = false; for (let i = 0; i < 600 && v.u > 5; i++) { v.pas({ ...COMMANDES_NEUTRES, freinAvant: 1, freinArriere: 1 }, eau); b ||= v.roues.some((r) => r.w * v.fiche.rayonRoue < v.u * 0.5); } assert.ok(b);
});
test("sans antiblocage d'origine, un freinage bien dosé tient la distance relevée à 100 % de gomme", () => {
  for (const [id, releve, marge] of [["quaranta", 37, 1.05], ["griffe19", 41.8, 1.05]] as const) { // 100 à 0 km/h, en mètres
    const s = () => ({ hauteur: 0, mu: 1, roulement: 0.012 }); let mieux = 999;
    for (const c of [1, 1.05, 1.1]) { const v = new Voiture(VOITURES.find((f) => f.id === id)!); Object.assign(v.aides, { abs: false, adherence: 1.08, boiteAuto: true }); v.placer(0, 0, 0, s, 100 / 3.6); let d = 0, i = 0; for (; i < 9000 && v.u > 0.3; i++) { const p = Math.min(i / 120, 1, c * v.freinTenable[0]); v.pas({ ...COMMANDES_NEUTRES, freinAvant: p, freinArriere: p }, s); d += v.u / 1000; } if (v.u <= 0.3) mieux = Math.min(mieux, d); }
    assert.ok(mieux < releve * marge && mieux > releve * 0.9, `${id} : ${mieux.toFixed(1)} m`);
  }
});
