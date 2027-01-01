// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import type { Vehicule } from "../src/physique/vehicule.ts";
import { type Conducteur, pousse, TraficReseau, TYPES } from "../src/trafic.ts";

const m0 = MONDES_PRETS.find((m) => m.id === "azur") ?? MONDES_PRETS[0], carte = genererMonde(m0.graine, { etendue: true } as never);
type Prive = { etats: { hate?: number; course?: { reste: number; avec: number } | null; allure: number }[] };
function vivre(noeud: number, erreurs: number, duree: number, nombre = 28) {
  const n = carte.noeuds.find((q) => q.id === noeud)!, t = new TraficReseau(carte.routes, carte.noeuds), p = t as unknown as Prive;
  const j = { x: n.x + 60, z: n.z + 60, cap: 0, u: 0, v: 0, vitesse: 0, lacet: 0, masse: 1400, gabarit: { demiLargeur: 0.1, demiLongueur: 0.1, inertie: 2200 } } as unknown as Vehicule;
  t.erreurs = erreurs; t.regler(nombre, j.x, j.z);
  let chocs = 0, dernier = -9, vDuel = 0, nDuel = 0, vLibre = 0, nLibre = 0; const hates: number[] = [];
  for (let i = 0; i < duree / 0.02; i++) {
    t.pas(0.02, j, () => { if (i * 0.02 - dernier > 5) chocs++; dernier = i * 0.02; }); // un accident = plusieurs contacts
    if (i % 50 === 0) t.usagers.forEach((o, k) => { const e = p.etats[k]; hates.push(e.hate ?? 1); if (o.libre) return; if (e.course) { vDuel += o.vit; nDuel++; } else { vLibre += o.vit; nLibre++; } });
  }
  return { chocs, fautes: t.fautes, duels: t.duels, lents: hates.filter((h) => h < 0.9).length / hates.length, presses: hates.filter((h) => h > 1.1).length / hates.length, duel: vDuel / nDuel, libre: vLibre / nLibre };
}
test("vraie vie : flâneurs, pressés et duels se mêlent aux autres, sans carambolage permanent", () => {
  // Quatre tirages mesurés (26 et 13, à 28 et 34 usagers) : duels à 16,9 m/s, les autres à 13. À 28, un duel coincé derrière un car suffit à fausser la moyenne.
  const l = [26, 13].map((n) => vivre(n, 1, 300, 34)), somme = (f: (r: (typeof l)[0]) => number) => l.reduce((s, r) => s + f(r), 0), dire = JSON.stringify(l);
  assert.ok(somme((r) => r.lents) / 2 > 0.04 && somme((r) => r.lents) / 2 < 0.3, dire); assert.ok(somme((r) => r.presses) / 2 > 0.05 && somme((r) => r.presses) / 2 < 0.4, dire);
  assert.ok(somme((r) => r.duels) >= 2, dire); assert.ok(somme((r) => r.chocs) <= somme((r) => r.fautes), dire);
  assert.ok(somme((r) => r.duel) > somme((r) => r.libre) * 1.1, dire);
});
test("vraie vie : conducteurs prudents, personne ne dépasse ni ne fait la course", () => {
  const r = vivre(26, 0, 60); assert.equal(r.duels, 0); assert.equal(r.presses, 0); assert.equal(r.lents, 0);
});
test("vraie vie : une majorité de bons conducteurs, des lents à droite, des pressés plutôt en sportive", () => {
  const n = carte.noeuds.find((q) => q.id === 13)!, t = new TraficReseau(carte.routes, carte.noeuds), p = t as unknown as { etats: { genre?: Conducteur; hate: number; intervalle: number; voie: number }[] };
  const compte: Record<string, number> = {}; let total = 0, sport = 0, sportVif = 0, sage = 0, sageVif = 0;
  t.erreurs = 1;
  for (let e = 0; e < 40; e++) {
    t.regler(60, n.x + 60, n.z + 60);
    t.usagers.forEach((o, k) => {
      const g = TYPES[o.type], st = p.etats[k];
      if (g.lourd) { assert.equal(st.genre, undefined); assert.equal(st.voie, 0, "un poids lourd apparaît à droite"); return; }
      total++; compte[st.genre!] = (compte[st.genre!] ?? 0) + 1;
      const vif = st.genre === "presse" || st.genre === "sportif" ? 1 : 0;
      if (g.accel >= 2.4) { sport++; sportVif += vif; } else if (g.accel <= 1.7) { sage++; sageVif += vif; }
      if (st.genre === "flaneur") { assert.ok(st.hate < 0.9 && st.intervalle >= 1.4); assert.equal(st.voie, 0, "un flâneur roule à droite"); }
    });
  }
  const part = (g: Conducteur) => (compte[g] ?? 0) / total, dire = JSON.stringify(compte);
  assert.ok(part("ordinaire") + part("tranquille") > 0.6, dire); assert.ok(part("flaneur") > 0.06 && part("flaneur") < 0.2, dire);
  assert.ok(part("presse") > 0.07 && part("presse") < 0.24, dire); assert.ok(part("sportif") > 0.01 && part("sportif") < 0.09, dire);
  assert.ok(sportVif / sport > 1.8 * (sageVif / sage), `sportives ${(sportVif / sport).toFixed(2)}, familiales ${(sageVif / sage).toFixed(2)}`);
});

test("accélérations : chaque usager pousse selon son véhicule et son pied, et un camion peine en côte", () => {
  const zeroA = (id: string, douceur: number, kmh: number) => { const i = TYPES.findIndex((g) => (g.fiche ?? g.modele) === id), cap = TYPES[i].accel * 1.15 * douceur; let v = 0, t = 0; while (v < kmh / 3.6 && t < 120) { v += Math.min(cap, pousse(i, v, douceur, 0)) * 0.05; t += 0.05; } return t; };
  const [petite, sport, fourgon, camion] = ["citadine", "gt3rs", "fourgon", "porteur"].map((id) => zeroA(id, 1, 80)), dire = JSON.stringify({ petite, sport, fourgon, camion });
  assert.ok(sport < petite && petite < fourgon && fourgon < camion, dire); assert.ok(petite > 9 && petite < 18 && camion > 22 && camion < 45, dire);
  assert.ok(zeroA("citadine", 1.3, 80) < petite * 0.85 && zeroA("citadine", 0.8, 80) > petite * 1.15, "le conducteur compte autant que la voiture");
  const camionI = TYPES.findIndex((g) => g.modele === "porteur"); assert.ok(pousse(camionI, 22, 1, 0) > 0 && pousse(camionI, 22, 1, 0.08) < 0, "à 80 km/h, un camion ralentit dans une côte à 8 %");
});
