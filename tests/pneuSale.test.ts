// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { motoParId } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";
import { PneuSale } from "../src/physique/pneuSale.ts";
import { COMMANDES_NEUTRES, type Sol } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { voitureParId } from "../src/voitures.ts";

const ROUTE: Sol = { hauteur: 0, mu: 1, roulement: 0.015 }, HUILE: Sol = { ...ROUTE, mu: 0.32, fluide: 0.32 }, HERBE: Sol = { hauteur: 0, mu: 0.52, roulement: 0.125 }, BOUE: Sol = { hauteur: 0, mu: 0.33, roulement: 0.085, gras: true };
/** Adhérence sur le dur, à 1, 5, 10, 20 et 40 m de la sortie. */
function apres(sol: Sol, metres: number, route = ROUTE) {
  const p = new PneuSale(), l: number[] = []; for (let d = 0; d < metres; d += 0.05) p.lire(sol, 0.05);
  for (let d = 0.05, k = 0; k < 5; d += 0.05) { const mu = p.lire(route, 0.05).mu; if (d >= [1, 5, 10, 20, 40][k] - 1e-6) { l.push(mu); k++; } } return l;
}
test("pneu sali : très glissant à la sortie d'une nappe, un peu après l'herbe, puis propre en quelques dizaines de mètres", () => {
  const h = apres(HUILE, 1), g = apres(HERBE, 15), b = apres(BOUE, 15);
  assert.ok(h[0] < 0.42 && h[2] > 0.6 && h[2] < 0.85 && h[3] > 0.85 && h[4] > 0.97, h.map((x) => x.toFixed(2)).join(" "));
  assert.ok(g[0] > 0.78 && g[0] < 0.86 && g[3] > 0.95 && b[0] < g[0], `${g.map((x) => x.toFixed(2))} ${b.map((x) => x.toFixed(2))}`);
  for (const l of [h, g, b]) for (let k = 1; k < 5; k++) assert.ok(l[k] >= l[k - 1], "toujours de mieux en mieux");
  assert.ok(apres(HUILE, 0.1)[0] > h[0] + 0.2, "une goutte salit moins qu'une nappe"); assert.ok(apres(HERBE, 15, { ...ROUTE, eau: true })[1] > g[1], "l'eau rince");
  const p = new PneuSale(); assert.equal(p.lire(ROUTE, 1), ROUTE, "pneu propre : rien ne change");
});
test("pneu sali : freiner juste après une nappe ou l'herbe allonge l'arrêt, un véhicule reposé a des pneus propres", () => {
  const arret = (zone: Sol | null, cree = () => new Voiture(voitureParId("gti7"))) => { const v = cree(), sol = (_x: number, z: number) => (zone && z > 90 && z < 100 ? zone : ROUTE); v.placer(0, 100.5, 0, sol, 20); let z0 = 0; for (let k = 0; k < 20000 && v.u > 0.2; k++) { const f = v.z < 88; if (f && !z0) z0 = v.z; if (!f) v.u = 20; v.pas({ ...COMMANDES_NEUTRES, freinAvant: f ? 1 : 0, freinArriere: f ? 1 : 0 }, sol); } return z0 - v.z; };
  const net = arret(null), huile = arret(HUILE), herbe = arret(HERBE); assert.ok(huile > net * 1.15 && herbe > net * 1.03 && huile > herbe, `${net.toFixed(1)} ${huile.toFixed(1)} ${herbe.toFixed(1)}`);
  const v = new Voiture(voitureParId("gti7")), sol = () => HUILE; v.placer(0, 0, 0, sol, 10); for (let k = 0; k < 300; k++) v.pas(COMMANDES_NEUTRES, sol); v.placer(0, 0, 0, () => ROUTE, 10); v.pas(COMMANDES_NEUTRES, () => ROUTE); assert.ok(v.roues.every((r) => r.sol.mu === 1));
});
test("pneu sali : une moto qui traverse une nappe tout droit reste debout", () => {
  const m = new Moto(motoParId("roadster")), sol = (_x: number, z: number) => (z > 90 && z < 92 ? HUILE : ROUTE); m.placer(0, 100, 0, sol, 18); for (let k = 0; k < 4000; k++) m.pas({ ...COMMANDES_NEUTRES, gaz: 0.15 }, sol); assert.ok(!m.chute);
});
