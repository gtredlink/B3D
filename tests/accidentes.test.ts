// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Accidentés : on ne leur passe pas au travers, où qu'ils aient fini. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { chocs } from "../src/chocs.ts";
import { Pantin } from "../src/physique/pantin.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { poserEpaves, TYPES, type Usager } from "../src/trafic.ts";
import { VOITURES } from "../src/voitures.ts";

const epave = (type: number): Usager => { const g = TYPES[type]; return { type, teinte: 0, sens: 1, s: 0, d: 0, vit: 0, freine: true, klaxon: 0, bloque: 0, deport: false, libre: 3, tour: 0, biais: 0, clignotant: 0, x: 0, z: -4, y: 10, cap: Math.PI / 2, vx: 0, vz: 0, w: 0, m: g.m, I: (g.m * (g.L ** 2 + g.l ** 2)) / 12, dl: g.l / 2, dL: g.L / 2 }; };
/** Fonce sur l'accidenté, posé sur un sol à `h` m ; la route qu'il suivait est à 10 m. */
function foncer(type: number, h: number, poser: boolean) {
  const v = new Voiture(VOITURES[0]) as any, o = epave(type); v.x = 0; v.z = 0; v.cap = 0; v.u = 14; v.y = h + v.fiche.cgHauteur; let pire = 0;
  for (let k = 0; k < 60; k++) { v.z -= v.u / 120; if (poser) poserEpaves([o], () => h, v.x, v.z); pire = Math.max(pire, chocs(v, { usagers: [o], liberer: () => {} }, () => [])); }
  return pire;
}
test("accidenté tombé d'un talus : la voiture le heurte, quel que soit le modèle", () => {
  const auto = TYPES.findIndex((g) => !g.deux && !g.lourd);
  assert.equal(foncer(auto, 5, false), 0, "sans relire le terrain, on passait au travers");
  TYPES.forEach((_, i) => { for (const h of [5, 10, 12]) assert.ok(foncer(i, h, true) > 2, `${TYPES[i].fiche ?? TYPES[i].modele}, sol à ${h} m`); });
});
test("deux-roues : large une fois couché, étroit de nouveau quand il roule", () => {
  const i = TYPES.findIndex((g) => g.deux), o = epave(i); poserEpaves([o], () => 0, 0, 0); assert.ok(o.dl >= 0.5); o.libre = 0; poserEpaves([o], () => 0, 0, 0); assert.equal(o.dl, TYPES[i].l / 2);
});
test("motard au sol : une voiture le pousse au lieu de lui passer au travers", () => {
  const p = new Pantin(), m = { sol: () => 0, autour: () => [], boites: [] }; p.lancer({ x: 0, y: 0, z: 0, cap: 0, roulis: 0, tangage: 0, vx: 0, vy: 0, vz: 0, choc: 3 });
  for (let k = 0; k < 600 && !p.repos; k++) p.avancer(1 / 60, m); assert.ok(p.repos); const c0 = p.centre();
  let z = c0.z + 6; for (let k = 0; k < 120; k++) { z -= 6 / 60; p.reveiller(); p.avancer(1 / 60, { ...m, boites: [{ x: c0.x, z, cap: 0, dl: 0.9, dL: 2.1, h: 1.4, vx: 0, vz: -6 }] }); }
  const c = p.centre(); assert.ok(Math.hypot(c.x - c0.x, c.z - c0.z) > 1, JSON.stringify([c0, c])); assert.ok(Math.abs(c.x - c0.x) > 0.8 || Math.abs(c.z - z) > 1.9, "il n'est plus sous la voiture");
});
