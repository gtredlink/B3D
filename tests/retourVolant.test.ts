// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { lireReponse, mainStick } from "../src/manette.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { voitureParId } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 }), lancer = (mains: Voiture["mains"], kmh = 50) => { const v = new Voiture(voitureParId("gti")); v.placer(0, 0, 0, sol, kmh / 3.6); v.tempAv = v.tempAr = 60; v.mains = mains; return v; };
/** Temps (s) pour que les roues reviennent à 10 % de leur angle, volant lâché après une demi-seconde de virage. */
function retour(mains: Voiture["mains"], voulu = 0) {
  const v = lancer(mains); for (let i = 0; i < 500; i++) v.pas({ ...COMMANDES_NEUTRES, gaz: 0.2, direction: 0.7 }, sol);
  const plein = v.braquage; for (let i = 1; i < 4000; i++) { v.pas({ ...COMMANDES_NEUTRES, gaz: 0.2, direction: voulu }, sol); if (v.braquage < plein * 0.1) return i / 1000; } return Infinity;
}
const temps = (mains: Voiture["mains"]) => { const v = lancer(mains); for (let i = 1; i < 3000; i++) { v.pas({ ...COMMANDES_NEUTRES, direction: 0.7 }, sol); if (v.braquage > 0.9 * 0.7 * v.butee) return i / 1000; } return Infinity; };

test("volant lâché : il revient en douceur, plus ou moins vite selon le curseur", () => {
  const [lent, naturel, vif, brut] = [0, 1, 2, null].map((r) => retour(r === null ? null : { retour: r, douceur: 0 }));
  console.log(`retour : ${lent} / ${naturel} / ${vif} s, sans réglage ${brut}`);
  assert.ok(Math.abs(vif - brut) < 0.01, "à 200 %, le retour immédiat d'avant"); assert.ok(naturel > brut + 0.08 && naturel < 0.7, `naturel : ${naturel} s`); assert.equal(lent, Infinity, "à 0 %, le volant lâché reste braqué");
  const T = [0.3, 0.5, 0.8, 1, 1.5, 2].map((r) => retour({ retour: r, douceur: 0 })); assert.ok(T.every((t, i) => !i || t <= T[i - 1]), `de plus en plus vif : ${T}`); assert.ok(T[1] > 2 * naturel);
  assert.ok(retour({ retour: 0, douceur: 0 }, 0.05) < 1, "à 0 %, le stick ramène encore le volant");
});
test("contre-braquer reste immédiat, quel que soit le retour choisi", () => assert.ok(retour({ retour: 0, douceur: 0 }, -0.7) <= retour(null, -0.7) + 0.01));
test("braquage : inchangé à 0 %, adouci au-delà", () => { const a = temps(null), b = temps({ retour: 1, douceur: 0 }), c = temps({ retour: 1, douceur: 1 }); console.log(a, b, c); assert.ok(Math.abs(a - b) < 0.01); assert.ok(c > a + 0.2 && c < 1.5); });
test("voiture en travers : la glisse validée ne change pas", () => {
  const suivre = (mains: Voiture["mains"]) => { const v = lancer(mains, 80); v.lacet = 1.2; v.v = -6; for (let i = 0; i < 1200; i++) v.pas({ ...COMMANDES_NEUTRES, gaz: 0.3, direction: i < 400 ? 0.5 : 0 }, sol); return v.cap; };
  assert.ok(Math.abs(suivre(null) - suivre({ retour: 1, douceur: 0 })) < 0.06, `${suivre(null)} contre ${suivre({ retour: 1, douceur: 0 })}`);
});

/** Stick poussé d'un coup à la manette : la main (`mainStick`) puis le volant, comme en jeu. Temps (s) jusqu'à 90 % de l'angle visé. */
function auStick(braque: number, kmh: number) {
  const v = lancer({ retour: 1, douceur: Math.max(0, braque) }, kmh), [aller] = mainStick(1, kmh / 3.6, braque); let d = 0;
  for (let i = 1; i < 3000; i++) { d = Math.min(0.7, d + aller / 1000); v.pas({ ...COMMANDES_NEUTRES, direction: d }, sol); if (v.braquage > 0.9 * 0.7 * v.butee) return i / 1000; } return Infinity;
}
test("braquage de la voiture : neutre inchangé, plus lent à gauche, plus vif à droite", () => {
  for (const u of [0, 10, 40]) { for (const b of [0, 0.5, 1]) assert.deepEqual(mainStick(1, u, b), mainStick(1, u)); assert.ok(mainStick(1, u, -1)[0] / 60 > 1, "à 200 %, butée à butée en une ou deux images"); }
  for (const kmh of [30, 90, 150]) {
    const T = [1, 0.5, 0, -0.5, -1].map((b) => auStick(b, kmh)); console.log(`${kmh} km/h, 0 à 200 % : ${T.join(" / ")} s`);
    assert.ok(T.every((t, i) => !i || t <= T[i - 1]), `de plus en plus vif : ${T}`); assert.ok(T[0] > T[2] + 0.1, "à gauche, plus lent"); assert.ok(T[4] <= T[2], "à droite, jamais plus lent");
  }
  assert.ok(auStick(-1, 150) < auStick(0, 150) - 0.03, "à vive allure, l'écart se sent");
});
test("anciens réglages du braquage relus tels quels", () => {
  for (const b of [0, 0.3, 1, -1]) assert.equal(lireReponse({ braque: b }).braque, b);
  assert.equal(lireReponse({}).braque, 0); assert.equal(lireReponse({ braque: -3 }).braque, -1);
});
