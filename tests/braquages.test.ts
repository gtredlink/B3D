// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Commande à fond, à allure normale : chaque voiture tourne dans le diamètre de sa fiche, et tout le parc passe les virages serrés du jeu. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { diametreBraquage, diametreDe, EQUIVALENTS } from "../src/braquages.ts";
import { MOTOS } from "../src/motos.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.013 });
/** Rayon tenu (m) au centre de gravité, commande à fond, à l'allure donnée (km/h). */
function rayon(v: Voiture | Moto, kmh: number): number {
  Object.assign(v.aides, NIVEAUX.sport.aides); v.tempAv = v.tempAr = 60; v.placer(0, 0, 0, sol, kmh / 3.6); let l = 0, u = 0;
  for (let i = 0; i < 1100; i++) { v.pas({ ...COMMANDES_NEUTRES, direction: Math.min(1, i / 120), gaz: Math.max(0, Math.min(0.6, (kmh / 3.6 - v.u) * 0.5 + 0.1)) }, sol, 0.0025); if (i > 600) { l += Math.abs(v.lacet); u += v.u; } }
  if (v instanceof Moto) assert.ok(!v.chute, `${v.fiche.id} tombe à ${kmh} km/h`); return u / l;
}
/** Virages à passer sans élan : carrefour à 18 km/h, giratoire à 28, lacet le plus serré de l'île à 36, virage de col à 50. On garde de la marge : même le plus gros pick-up passe. */
const VIRAGES = [[18, 7], [28, 12], [36, 16.8], [50, 30]] as const;

test("chaque voiture a son diamètre de braquage, relevé ou repris d'une voiture proche", () => {
  for (const f of VOITURES) if (!f.bus && !f.secours) assert.ok(diametreBraquage(f.id), `${f.id} : à ajouter dans src/braquages.ts`);
  for (const [a, b] of Object.entries(EQUIVALENTS)) assert.ok(!(b in EQUIVALENTS) && diametreBraquage(b), `${a} renvoie à ${b}`);
});
for (const i of [0, 1, 2, 3]) test(`au pas, volant à fond, le parc auto tourne dans le diamètre de sa fiche (${i + 1}/4)`, () => {
  VOITURES.filter((f, k) => k % 4 === i && diametreBraquage(f.id) && !f.bus).forEach((f) => { const r = rayon(new Voiture(f), 7), b = f.empattement - f.cgArriere, d = diametreDe(Math.sqrt(Math.max(0, r * r - b * b)), f.empattement, f.voie), voulu = diametreBraquage(f.id)!; assert.ok(Math.abs(d - voulu) < 0.05 * voulu, `${f.id} : ${d.toFixed(1)} m pour ${voulu}`); });
});
for (const i of [0, 1, 2, 3]) test(`allure normale : toute voiture passe carrefours, giratoires et lacets avec de la marge (${i + 1}/4)`, () => {
  VOITURES.filter((f, k) => k % 4 === i && !f.bus && !/^(fpt|ccf|ambulance)$/.test(f.id)).forEach((f) => { for (const [kmh, r] of VIRAGES) { const x = rayon(new Voiture(f), kmh); assert.ok(x < r * 0.87, `${f.id} à ${kmh} km/h : ${x.toFixed(1)} m pour un virage de ${r}`); } });
});
test("allure normale : toute moto les passe aussi, stick à fond, sans tomber", () => {
  for (const f of MOTOS) for (const [kmh, r] of VIRAGES) { const x = rayon(new Moto(f), kmh); assert.ok(x < r * 0.75, `${f.id} à ${kmh} km/h : ${x.toFixed(1)} m pour un virage de ${r}`); }
});
