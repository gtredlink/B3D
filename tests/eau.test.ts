// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Mer, fluides et retours de manette : lois simples, vérifiées sans image. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { dansEau, FLOTTEURS, gerbe } from "../src/eau.ts";
import * as THREE from "three";
import { VIE_TRACE } from "../src/monde.ts";
import { Flaques, fluidesPerdus, rayonFlaque, VIE_FLAQUE } from "../src/flaques.ts";
import { retourManette } from "../src/retourManette.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { NIVEAUX, GOMME_MESURE } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { voitureParId } from "../src/voitures.ts";

/** Lâche un corps de 12 m au-dessus de l'eau : vitesse et profondeur au bout de `s` secondes, à `ips` images par seconde. */
function chute(nom: keyof typeof FLOTTEURS, s: number, ips = 60) {
  const v = { x: 6, y: 0, z: 0 }; let y = 12, creux = 0; for (let i = 0; i < s * ips; i++) { v.y -= 9.81 / ips; dansEau(v, y, FLOTTEURS[nom], 1 / ips); y += v.y / ips; creux = Math.min(creux, y); } return { v, y, creux };
}
test("eau : une roue gonflée remonte et flotte, un moteur coule, et rien ne va plus vite dans l'eau qu'en l'air", () => {
  const roue = chute("roue", 12); assert.ok(Math.abs(roue.y) < 0.35 && Math.abs(roue.v.y) < 0.1, `roue à ${roue.y.toFixed(2)} m`); assert.ok(roue.creux > -3);
  const motard = chute("motard", 12); assert.ok(Math.abs(motard.y) < 0.3);
  for (const n of ["moteur", "voiture", "moto", "plat", "eclat"] as const) { const c = chute(n, 6); assert.ok(c.y < -1.5 && c.v.y > -4 && c.v.y < -0.1, `${n} : ${c.v.y.toFixed(1)} m/s`); assert.ok(Math.abs(c.v.x) < 0.3, `${n} : la course s'arrête`); }
  for (const n of ["roue", "voiture"] as const) assert.ok(Math.abs(chute(n, 5, 30).y - chute(n, 5, 144).y) < 0.8, `${n} : même chute à 30 et 144 images par seconde`);
  assert.ok(gerbe(15, 1.8).haut > gerbe(3, 0.3).haut && gerbe(40, 3).gouttes <= 90);
});
test("fluides : rien sur un petit choc, huile et essence sur un gros, jamais sur une électrique", () => {
  assert.deepEqual(fluidesPerdus(6, false, false, false, false), []); assert.deepEqual(fluidesPerdus(30, false, false, true, true).map(([q]) => q), ["refroidissement", "huile", "essence"]);
  assert.deepEqual(fluidesPerdus(30, false, true, true, true).map(([q]) => q), ["refroidissement"]); assert.deepEqual(fluidesPerdus(45, true, false, true, true).map(([q]) => q), ["huile", "essence"]);
  assert.ok(rayonFlaque(4) > 0.9 && rayonFlaque(4) < 1.4);
});
test("manette : l'antiblocage bat à gauche, le patinage se sent à droite, une route tranquille ne fait rien vibrer", () => {
  const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 }), rouler = (abs: boolean, gaz: number, frein: number, u: number, tc = true) => {
    const v = new Voiture(voitureParId("muscle_v8")); Object.assign(v.aides, NIVEAUX.sport.aides, GOMME_MESURE, { origine: false, abs, antipatinage: tc, stabilite: false, boiteAuto: false }); v.placer(0, 0, 0, sol, u); v.tempAv = v.tempAr = 65; let g = 0, d = 0;
    for (let i = 0; i < 900; i++) { v.pas({ ...COMMANDES_NEUTRES, gaz, freinAvant: frein }, sol); if (i > 300) { const r = retourManette(v, gaz, frein, false); g = Math.max(g, r.gauche); d = Math.max(d, r.droite); } } return { g, d };
  };
  const calme = rouler(true, 0.2, 0, 25); assert.ok(calme.g < 0.05 && calme.d < 0.05, JSON.stringify(calme));
  assert.ok(rouler(true, 0, 1, 30).g > 0.15, "antiblocage"); assert.ok(rouler(false, 0, 1, 20).g > 0.15, "roue bloquée"); assert.ok(rouler(true, 1, 0, 6, false).d > 0.15, "patinage");
});

test("fluides d'un choc : l'huile domine sur tout véhicule thermique, jamais sur un électrique", () => {
  for (const moto of [false, true]) for (const vn of [14, 20, 30, 45]) for (const casse of [false, true]) {
    const l = new Map(fluidesPerdus(vn, moto, false, casse, vn > 40)); assert.ok(l.get("huile")! > (l.get("refroidissement") ?? 0) * 1.4, `${moto} ${vn}`);
    assert.ok(!fluidesPerdus(vn, moto, true, casse, vn > 40).some(([q]) => q !== "refroidissement"));
  }
});

test("flaques d'accident : elles glissent tant qu'on les voit, dix minutes au plus ; les traces de pneus ne durent pas davantage", () => {
  const f = new Flaques(new THREE.Scene()), plat = () => 0; assert.equal(f.tenue(0, 0), 1);
  f.repandre(0, 0, plat, "huile", 4); for (let t = 0; t < 30; t++) f.avancer(1);
  assert.ok(f.tenue(0, 0) < 0.5); assert.equal(f.tenue(4, 0), 1); f.repandre(0.2, 0, plat, "essence", 4); f.avancer(1); assert.ok(f.tenue(0, 0) < 0.4, "la plus glissante l'emporte");
  for (let t = 0; t < VIE_FLAQUE; t++) f.avancer(1); assert.equal(f.tenue(0, 0), 1); assert.ok(VIE_FLAQUE <= 600 && VIE_TRACE <= 600);
});
