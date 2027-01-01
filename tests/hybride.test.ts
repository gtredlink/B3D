// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Hybrides : départ électrique, redémarrage du thermique, recharge, hystérésis et consommation en ville. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { COMMANDES_NEUTRES, type Commandes } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
const HYBRIDES = ["shizuku", "shizuku2", "shizuku3", "yamaneko", "kotori", "minato", "hayama", "kazoku"];
const creer = (id: string, v = 0) => { const c = new Voiture(voitureParId(id)); c.placer(0, 0, 0, sol, v); return c; };
function rouler(c: Voiture, s: number, cmd: Partial<Commandes>, suivi?: () => void) {
  for (let i = 0; i < s * 1000; i++) { c.pas({ ...COMMANDES_NEUTRES, ...cmd }, sol); suivi?.(); }
}
/** Ville : départs doux à 45 km/h, croisière, freinage, arrêt au feu. */
function ville(c: Voiture, cycles: number) {
  let metres = 0;
  const suivi = () => { metres += Math.abs(c.u) / 1000; };
  for (let k = 0; k < cycles; k++) {
    for (let i = 0; i < 25000; i++) { c.pas({ ...COMMANDES_NEUTRES, gaz: Math.max(0, Math.min(0.3, (12.5 - c.u) * 0.15 + 0.05)) }, sol); suivi(); }
    for (let i = 0; i < 8000 && c.u > 0.3; i++) { c.pas({ ...COMMANDES_NEUTRES, freinAvant: 0.3 }, sol); suivi(); }
    rouler(c, 8, { freinAvant: 0.15 }, suivi);
  }
  return metres;
}
const conso = (id: string) => { const c = creer(id), d = ville(c, 12); return { l100: ((c.fiche.reservoir - c.carburant) / d) * 1e5, c }; };

for (const id of HYBRIDES) {
  test(`hybride ${id} : départ doux en électrique, sans consommation ni régime`, () => {
    const c = creer(id);
    rouler(c, 8, { gaz: 0.2 });
    assert.ok(c.u > 3.5, `vitesse ${c.u}`);
    assert.equal(c.modeVe, true); assert.equal(c.tours, 0); assert.equal(c.carburant, c.fiche.reservoir); assert.ok(c.batterie < 0.6);
  });

  test(`hybride ${id} : le thermique redémarre sous forte charge et le régime suit la demande, pas la vitesse`, () => {
    const c = creer(id);
    rouler(c, 3, { gaz: 1 });
    assert.equal(c.modeVe, false); assert.ok(c.tours > 3000, `régime ${c.tours}`); assert.ok(c.carburant < c.fiche.reservoir);
    const lance = c.u;
    rouler(c, 4, { gaz: 0 });
    assert.equal(c.modeVe, true); assert.equal(c.tours, 0); assert.ok(c.u > lance * 0.7);
    const route = creer(id, 90 / 3.6);
    rouler(route, 3, { gaz: 0.2 });
    assert.equal(route.modeVe, false, "au-delà du seuil, le thermique entraîne");
  });

  test(`hybride ${id} : le freinage recharge, la charge reste entre 0 et 1`, () => {
    const c = creer(id, 25); c.batterie = 0.5;
    rouler(c, 4, { freinAvant: 0.5 });
    // Énergie rendue, pas part de charge : les premières générations ont une plus grosse batterie, qui accepte moins de puissance.
    const wh = (c.batterie - 0.5) * c.fiche.hybride!.batterieWh;
    assert.ok(wh > 15, `${wh.toFixed(1)} Wh récupérés`);
    for (const [depart, cmd] of [[0.999, { freinAvant: 0.6 }], [0.001, { gaz: 1 }]] as const) {
      const v = creer(id, 30); v.batterie = depart;
      rouler(v, 6, cmd, () => assert.ok(v.batterie >= 0 && v.batterie <= 1));
    }
  });

  test(`hybride ${id} : pas d'oscillation marche/arrêt, même avec une pédale hésitante`, () => {
    for (const v of [0, 70 / 3.6]) {
      const c = creer(id, v);
      let n = 0, avant = c.modeVe, i = 0;
      for (; i < 60000; i++) {
        c.pas({ ...COMMANDES_NEUTRES, gaz: Math.floor(i / 300) % 2 ? 0.75 : 0 }, sol);
        if (c.modeVe !== avant) { n++; avant = c.modeVe; }
      }
      assert.ok(n <= 32, `${n} bascules en 60 s`);
    }
  });
}

test("hybride : en ville, moins de 65 % de la consommation d'une compacte essence, batterie tenue", () => {
  const essence = conso("mistral").l100;
  for (const id of HYBRIDES) {
    const { l100, c } = conso(id);
    console.log(`# ${id} ${l100.toFixed(2)} L/100 contre ${essence.toFixed(2)}, batterie ${c.batterie.toFixed(2)}`);
    assert.ok(l100 < essence * 0.65, `${id} : ${l100.toFixed(2)} contre ${essence.toFixed(2)}`);
    assert.ok(c.batterie > 0.25, `batterie ${c.batterie}`);
  }
});

test("hybride : les autres voitures sont inchangées", () => {
  // Les rechargeables ont leurs propres contrôles : rechargeable.test.ts.
  assert.deepEqual(VOITURES.filter((f) => f.hybride && !f.hybride.prise).map((f) => f.id).sort(), [...HYBRIDES].sort());
  const c = creer("mistral");
  rouler(c, 3, { gaz: 0.5 });
  assert.equal(c.modeVe, false); assert.equal(c.batterie, 0.6); assert.ok(c.tours >= c.fiche.ralenti * 0.9);
});
