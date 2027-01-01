// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PointRoute, TronconRoute } from "../src/carte/types.ts";
import type { Vehicule } from "../src/physique/vehicule.ts";
import { delaiRetro, SOURD, TraficReseau } from "../src/trafic.ts";

const points: PointRoute[] = []; for (let s = 0; s <= 9000; s += 10) points.push({ x: 0, y: 0, z: 4500 - s, tx: 0, tz: -1, s, courbure: 0, devers: 0 } as PointRoute);
const A = { id: "a", nom: "A", zone: "", points, largeur: 17.4, voies: 4, sensUnique: false, vitesseMax: 130, surface: "bitume", niveau: 0, importance: 1, terrePlein: { demi: 1.5, coupures: [] } } as unknown as TronconRoute;
/** Le joueur arrive derrière une voiture seule sur la file de gauche ; rend le temps qu'elle met à se ranger, ou 99. `occupe` : elle double encore, et n'a pas d'elle-même de raison de se rabattre. `freine` : il lève le pied plutôt que de percuter. */
function approche(k: number, dv: number, appel: boolean, squatte: boolean, duree = 25, depart = 70, freine = true, occupe = true) {
  const t = new TraficReseau([A]) as any; t.graine = 100 + k; t.erreurs = 1; t.regler(1, 0, 3000); const o = t.usagers[0], st = t.etats[0];
  Object.assign(o, { sens: 1, type: 0 }); Object.assign(st, { route: 0, s: 1200, voie: 1, file: 99, hate: 1, genre: "ordinaire", rear: (k + 0.5) / 20, squatte, sommeil: 0, allure: 1 });
  o.d = t.decalage(0, 1); Object.assign(o, t.surRoute(0, 1, st.s, o.d)); o.vit = 30; o.vx = 0; o.vz = -30;
  const j = { x: o.x, y: undefined, z: o.z + depart, cap: 0, u: 30 + dv, v: 0, vitesse: 30 + dv, lacet: 0, masse: 1400, gabarit: { demiLargeur: 0.9, demiLongueur: 2.15, inertie: 2200 } } as unknown as Vehicule & { vitesse: number; u: number };
  t.appel = appel;
  for (let q = 0; q < duree / 0.02; q++) { if (occupe) st.file = st.presse ? 9 : 0; const e = j.z - o.z - 4.5; j.vitesse = j.u = freine && e < 12 ? o.vit : o.vit + dv; j.z -= j.vitesse * 0.02; t.pas(0.02, j); if (st.voie === 0) return q * 0.02; if (!freine && e < 0) return 99; }
  return 99;
}
const serie = (dv: number, appel: boolean, squatte = false, o: { duree?: number; depart?: number; freine?: boolean } = {}) => Array.from({ length: 20 }, (_, k) => approche(k, dv, appel, squatte, o.duree, o.depart, o.freine)).sort((a, b) => a - b);

test("voie de gauche : à peine plus lent que nous, il prend son temps ; les phares l'aident", () => {
  const sans = serie(2, false, false, { depart: 25 }), avec = serie(2, true, false, { depart: 25 });
  assert.ok(sans[10] > 7 && sans[10] < 16, `médiane ${sans[10]} s`); assert.ok(avec[10] < 5, `aux phares ${avec[10]} s`); assert.ok(sans[0] > 4, "personne ne se range d'emblée");
});
test("voie de gauche : nettement plus vite, il oblige souvent à freiner ; bien plus vite, il ne voit presque jamais rien", () => {
  const moyen = serie(8, false, false, { freine: false }), phares = serie(8, true, false, { freine: false }), vite = serie(22, true, false, { depart: 140, freine: false });
  const libres = (l: number[]) => l.filter((x) => x < 99).length; assert.ok(libres(moyen) >= 2 && libres(moyen) <= 9, `${libres(moyen)} sur 20 rangés à temps`); assert.ok(libres(phares) > libres(moyen) + 3, `${libres(phares)} aux phares`); assert.ok(libres(vite) <= 3, `${libres(vite)} à grande vitesse`);
  assert.ok(serie(22, true, false, { depart: 140 }).filter((x) => x < 99).length >= 17, "une fois qu'on a ralenti, il se range");
});
test("voie de gauche : certains y restent sans rien doubler, l'appel de phares les réveille, sauf les durs de la feuille", () => {
  const seuls = Array.from({ length: 6 }, (_, k) => approche(k, 0, false, true, 25, 400, true, false)); assert.ok(seuls.every((x) => x === 99), "il se rabat sans raison");
  assert.ok(Array.from({ length: 6 }, (_, k) => approche(k, 0, false, false, 25, 400, true, false)).every((x) => x < 10), "les autres se rabattent d'eux-mêmes");
  const l = serie(3, true, true, { depart: 30 }); assert.ok(l[10] < 6, `${l[10]} s`); assert.equal(l.filter((x) => x === 99).length, 1, "un dur de la feuille sur vingt");
  assert.equal(delaiRetro(3, 10, true, SOURD + 0.01), Infinity);
});
test("voie de gauche : un appel bref compte encore un moment", () => {
  const t = new TraficReseau([A]) as any, j = { x: 0, z: 0, cap: 0, u: 0, v: 0, vitesse: 0, gabarit: { demiLargeur: 0.9, demiLongueur: 2 } }; t.regler(1, 0, 0); t.appel = true; t.pas(0.02, j); t.appel = false; for (let k = 0; k < 50; k++) t.pas(0.02, j); assert.ok(t.appelT > 0); for (let k = 0; k < 100; k++) t.pas(0.02, j); assert.equal(t.appelT, 0);
});
