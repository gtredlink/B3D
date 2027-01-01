// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Adhérence des voitures selon la gomme, la largeur du pneu, le poids, la vitesse et le sol. Le sec est contrôlé contre les essais dans performances.test.ts. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { tenueMouillee } from "../src/physique/pneu.ts";
import { COMMANDES_NEUTRES, type Sol } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { PNEUS } from "../src/pneusVoitures.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const SEC: Sol = { hauteur: 0, mu: 1, roulement: 0.015 }, MOUILLE: Sol = { hauteur: 0, mu: 0.65, roulement: 0.015, eau: true };
const arret = (id: string, s: Sol, kmh = 100) => {
  const c = new Voiture(voitureParId(id)), sol = () => s; c.consoFacteur = 0; c.placer(0, 0, 0, sol, kmh / 3.6); for (let i = 0; i < 300; i++) c.pas(COMMANDES_NEUTRES, sol);
  c.u = kmh / 3.6; const z = c.z; for (let i = 0; i < 16000 && c.u > 0.15; i++) c.pas({ ...COMMANDES_NEUTRES, freinAvant: 1 }, sol); return z - c.z;
};

test("adhérence : chaque voiture a sa monte de pneus, plausible pour son poids", () => {
  const rates = VOITURES.flatMap((f) => { const p = PNEUS[f.id]; if (!p) return [`${f.id} : sans pneus`]; const kg = f.masse / (2 * (p[0] + p[1])); return p[1] < p[0] || (p[2] !== "lourd" && (kg < 0.6 || kg > 3.3)) ? [`${f.id} : ${kg.toFixed(2)} kg par mm`] : []; });
  assert.deepEqual(rates, []);
});

test("adhérence : sur route mouillée, l'arrêt s'allonge d'un tiers à trois quarts, le double au plus en semi-lisses", () => {
  const rates: string[] = [];
  for (const id of ["citadine", "gti7", "m4", "gt3rs", "quaranta", "griffe19", "mx", "4x4", "plaid", "emissaire"]) { const k = arret(id, MOUILLE) / arret(id, SEC); if (k < 1.3 || k > (voitureParId(id).pneuAvant.gomme === "semi" ? 2 : 1.85)) rates.push(`${id} : x${k.toFixed(2)}`); }
  assert.deepEqual(rates, []);
});

test("adhérence : semi-lisses et gommes d'époque souffrent plus sous la pluie, et un tout-terrain n'y bat pas une sportive", () => {
  const perte = (id: string) => arret(id, MOUILLE) / arret(id, SEC), route = perte("gti7");
  assert.ok(perte("gt3rs") > route * 1.1); assert.ok(perte("griffe19") > route * 1.08); assert.ok(arret("4x4", MOUILLE) > arret("altair", MOUILLE) * 1.15);
});

test("adhérence : l'eau porte d'autant plus que l'on va vite, que le pneu est large et la voiture légère", () => {
  const p = { ...voitureParId("gti7").pneuAvant, largeur: 205 }, large = { ...p, largeur: 305 };
  assert.ok(tenueMouillee(p, 3400, 36) < tenueMouillee(p, 3400, 14) - 0.1); assert.ok(tenueMouillee(large, 3400, 28) < tenueMouillee(p, 3400, 28)); assert.ok(tenueMouillee(p, 2300, 28) < tenueMouillee(p, 4600, 28));
});
