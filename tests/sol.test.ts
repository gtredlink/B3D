// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { creerDegats } from "../src/degats.ts";
import { ROADSTER } from "../src/motos.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { Moto } from "../src/physique/moto.ts";
import { monterArete } from "../src/physique/sol.ts";
import { COMMANDES_NEUTRES, type Sol } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { GTI } from "../src/voitures.ts";

const H = 0.14;
/** Trottoir de 14 cm au nord de z = -10 ; on avance vers les z négatifs. */
const trottoir = (_x: number, z: number): Sol => {
  const d = z + 10;
  return { hauteur: d <= 0 ? H : 0, mu: 1, roulement: 0.015, arete: Math.abs(d) < 0.6 ? { d, h: H, nx: 0, nz: -1 } : undefined };
};
/** Trottoir à droite, à 1,6 m de l'axe. */
const longe = (x: number): Sol => {
  const d = 1.6 - x;
  return { hauteur: d <= 0 ? H : 0, mu: 1, roulement: 0.015, arete: Math.abs(d) < 0.6 ? { d, h: H, nx: 1, nz: 0 } : undefined };
};

test("bordure : la roue monte progressivement et sans saut de hauteur", () => {
  let avant = 0;
  for (let d = 0.5; d > 0; d -= 0.002) {
    const m = monterArete({ hauteur: 0, mu: 1, roulement: 0, arete: { d, h: H, nx: 0, nz: -1 } }, 0.32, 0, 1);
    assert.ok(m.hauteur >= avant - 1e-9 && m.hauteur - avant < 0.012, `d=${d.toFixed(3)} : ${avant} → ${m.hauteur}`);
    assert.ok(m.long >= 0 && Math.abs(m.lat) < 1e-9);
    avant = m.hauteur;
  }
  assert.ok(Math.abs(avant - H) < 0.002);
});

test("bordure : une voiture la franchit en perdant de l'élan, sans dégât au pas, roue abîmée à vive allure", () => {
  const passer = (v0: number) => {
    const v = new Voiture(GTI);
    Object.assign(v.aides, NIVEAUX.route.aides);
    v.placer(0, 0, 0, trottoir, v0); v.degats = creerDegats();
    let pic = 0;
    for (let i = 0; i < 4000 && v.z > -20; i++) { v.pas({ ...COMMANDES_NEUTRES, gaz: v0 < 5 ? 0.35 : 0 }, trottoir); pic = Math.max(pic, Math.abs(v.tangage)); assert.ok(Number.isFinite(v.y) && !v.chute); }
    return { v, pic };
  };
  const lent = passer(4), vite = passer(20);
  assert.ok(lent.v.z < -12 && lent.v.y > GTI.cgHauteur + 0.08, `z ${lent.v.z.toFixed(1)}`);
  assert.equal(Math.max(...lent.v.degats!.roues), 0);
  assert.ok(lent.pic > 0.02, "la caisse doit se cabrer sur la marche");
  assert.ok(Math.max(...vite.v.degats!.roues) > 0.03, "une bordure à 72 km/h marque la jante");
  assert.ok(vite.v.u > 8 && vite.v.u < 20);
});

test("bordure : longée de biais, elle retient la roue au lieu de laisser traverser", () => {
  const essai = (sol: (x: number, z: number) => Sol) => {
    const v = new Voiture(GTI);
    Object.assign(v.aides, NIVEAUX.route.aides);
    v.placer(0, 0, 0.05, sol, 12);
    for (let i = 0; i < 1500; i++) v.pas(COMMANDES_NEUTRES, sol);
    assert.ok(!v.chute);
    return v.x;
  };
  const plat = essai(() => ({ hauteur: 0, mu: 1, roulement: 0.015 })), bord = essai(longe);
  assert.ok(bord < plat - 0.05, `avec bordure ${bord.toFixed(2)} m, sans ${plat.toFixed(2)} m`);
});

test("bordure : une moto la prend de face à 25 km/h sans tomber", () => {
  const m = new Moto(ROADSTER);
  Object.assign(m.aides, NIVEAUX.route.aides);
  m.placer(0, 0, 0, trottoir, 7);
  for (let i = 0; i < 3500; i++) { m.pas({ ...COMMANDES_NEUTRES, gaz: 0.12 }, trottoir); assert.ok(Number.isFinite(m.y)); }
  assert.ok(!m.chute, m.raisonChute);
  assert.ok(m.z < -12);
});
