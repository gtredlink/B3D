// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { appliquerPreparationMoto, creerPreparationVide } from "../src/garage.ts";
import { MOTOS, type FicheMoto } from "../src/motos.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });

/** Chiffres d'essais des machines dont chaque moto s'inspire : 0-100 (s), vitesse maxi (km/h), arrêt depuis 100 km/h (m). */
// `butor500` : seule la vitesse maxi est documentée ; accélération et freinage sont estimés d'après la puissance, le poids et les tambours.
// `nagare560` : aucun essai complet ; 6 s se place entre l'ancienne estimation (6,5) et le seul chrono publié (5).
const REPERES: Record<string, [number, number, number]> = {
  cuiniao675r: [3.7, 228, 40], cuiniao675n: [3.7, 213, 40], kongque450r: [4.6, 215, 40], kongque450rl: [6.4, 158, 44], kongque800: [3.8, 205, 42], cuiniao450t: [6.3, 160, 43],
  alouette350: [13.1, 126, 46], butor500: [15.5, 120, 58], mesange_mt: [3.8, 207, 39.4], mesange_mt18: [3.8, 207, 39.4], mesange_mt14: [3.8, 207, 39.4], mesange_mt25: [3.8, 207, 39.4], mesange_mt25a: [3.8, 207, 39.4], custom: [5.3, 190, 44], chamois1200: [3.6, 219, 39.8],
  hayase700: [3.9, 222, 39.5], hayase900: [3.2, 255, 39], nobushi600: [4.5, 203, 41], guepier600: [3.7, 225, 40], fauvette650: [4.1, 206, 40],
  quatuor750: [5.8, 193, 49], goeland900: [4.9, 206, 48], primadonna: [3.5, 256, 39.5], caravane750: [5.5, 175, 43], goliath: [3.5, 224, 43],
  fleetway: [3.6, 217, 39.5], brightway: [3.6, 220, 39.5], mainate: [6.4, 155, 41.6], rollier: [6.4, 167, 43],
  supersport600: [3.5, 262, 38.5], busard: [3.0, 295, 40.6], gt: [3.3, 245, 42], electrique: [3.8, 194, 41],
  loup1290: [2.9, 280, 39], renard390: [5.5, 168, 40], gipfel990: [3.8, 211, 42],
  nagare560: [6, 167, 41], milan900: [3.2, 234, 40], courlis500: [6.1, 170, 40.5], cormoran750: [3.6, 235, 42], albatros1100: [3.2, 252, 41], sterne800: [3.7, 210, 40], fulmar800: [3.7, 216, 40], tiercelet650: [3.8, 232, 39.8], tiercelet650_24: [3.8, 232, 39.8], luchs1200: [3.6, 218, 39.8],
  // V-twins français des années 2000 : essais de 1999 à 2005 (0-100, pointe, et freinage pour `burle_cr` seulement) ; ailleurs, freinage estimé d'après la même partie-cycle. `burle_ss` et `burle_gn` : 0-100 estimé, pointe annoncée.
  burle_rs: [3.3, 230, 39.8], burle_cr: [3.4, 235, 39.8], burle_sc: [3.7, 201, 42], burle_ss: [3.6, 210, 39.8], burle_mn: [3.8, 225, 39.8], burle_gn: [3.6, 240, 39],
  // Mesures de presse relevées le 1er janvier 2027 ; une pointe un peu au-dessus reste admise, les compteurs et les constructeurs sont optimistes.
  roadster: [3.8, 222, 37.8], triple: [3.4, 212, 39.1], bonneville: [5.3, 170, 38], trail: [4.8, 181, 39.3], vagabonde: [4, 193, 38.9],
};

function lancer(m: Moto, vitesse: number) {
  m.placer(0, 0, 0, sol, vitesse); Object.assign(m.aides, NIVEAUX.route.aides); m.tempAv = m.tempAr = vitesse ? 60 : 45;
}
function zeroCent(m: Moto) {
  lancer(m, 0);
  for (let i = 1; i < 25000; i++) { m.pas({ ...COMMANDES_NEUTRES, gaz: Math.min(1, i / 380) }, sol); if (m.u >= 100 / 3.6) return i / 1000; }
  return Infinity;
}
function maxi(m: Moto, depart: number, duree = 16) {
  lancer(m, depart / 3.6);
  for (let i = 0; i < duree * 1000; i++) m.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, sol);
  return m.u * 3.6;
}
function arret(m: Moto) {
  lancer(m, 100 / 3.6);
  for (let i = 0; i < 8000 && m.u > 0.2; i++) m.pas({ ...COMMANDES_NEUTRES, freinAvant: Math.min(0.92, i / 330), freinArriere: Math.min(0.32, i / 330) }, sol);
  return -m.z;
}

for (const [id, [cent, vmax, frein]] of Object.entries(REPERES)) test(`performances de ${id} proches des essais`, () => {
  const f = MOTOS.find((x) => x.id === id) as FicheMoto, m = new Moto(f);
  const ecart = (nom: string, mesure: number, vise: number, tol: number) => assert.ok(Math.abs(mesure / vise - 1) <= tol, `${f.nom}, ${nom} : ${mesure.toFixed(1)} pour ${vise}`);
  ecart("0-100", zeroCent(m), cent, 0.09);
  ecart("vitesse maxi", maxi(m, vmax * 0.96), vmax, 0.05);
  ecart("100-0", arret(m), frein, 0.12);
  assert.equal(m.chute, false, m.raisonChute);
});

test("la bride électronique tient, et un moteur préparé s'en libère", () => {
  const f = MOTOS.find((x) => x.id === "sportive") as FicheMoto, prep = creerPreparationVide(); prep.pieces.moteur = 1;
  const serie = maxi(new Moto(f), 290, 8), libre = maxi(new Moto(appliquerPreparationMoto(f, prep)), 290, 8);
  assert.ok(serie > 292 && serie <= f.vmaxBride!, `${serie.toFixed(0)} km/h`); assert.ok(libre > serie + 4, `${libre.toFixed(0)} km/h`);
});

test("embrayage lâché, gaz ouverts : le moteur tourne avec la roue, il ne patine pas", () => {
  for (const f of MOTOS) {
    const m = new Moto(f); lancer(m, 30 / 3.6);
    let colle = 0, pire = 0, avant = m.rapport;
    for (let i = 0; i < 3000; i++) {
      m.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, sol);
      colle = m.rapport === avant && m.u > 40 / 3.6 ? colle + 1 : 0; avant = m.rapport;
      const roue = m.roueAr * m.demult(m.rapport) * 30 / Math.PI;
      if (colle > 600 && roue > 0.6 * f.rupteur) pire = Math.max(pire, Math.abs(m.tours / roue - 1)); // le passage et la prise du rapport sont finis
    }
    assert.ok(pire < 0.01, `${f.nom} : ${(pire * 100).toFixed(1)} % de patinage`);
  }
});

test("départ franc : poignée encore en route, le moteur est déjà au régime de départ ; un appui dosé garde le départ doux", () => {
  for (const id of ["nagare560", "tiercelet650", "hayase700", "courlis500", "libellule_400"]) {
    const f = MOTOS.find((x) => x.id === id)!;
    const partir = (gaz: (ms: number) => number, fin: (m: Moto) => boolean) => {
      const m = new Moto(f); m.placer(0, 0, 0, sol, 0); Object.assign(m.aides, NIVEAUX.route.aides); let haut = 0, i = 1;
      for (; i < 20000 && !fin(m); i++) { m.pas({ ...COMMANDES_NEUTRES, gaz: gaz(i) }, sol); haut = Math.max(haut, m.tours); }
      assert.ok(!m.chute, id); return { s: i / 1000, haut };
    };
    const cent = (m: Moto) => m.u >= 100 / 3.6, sec = partir(() => 1, cent).s, rampe = partir((i) => Math.min(1, i / 380), cent).s;
    assert.ok(rampe - sec < 0.14, `${id} : ${(rampe - sec).toFixed(2)} s perdues pendant l'ouverture de la poignée`);
    let n = 0; const doux = partir((i) => Math.min(0.4, i / 380), () => ++n > 1000).haut;
    assert.ok(doux < 2 * f.ralenti, `${id} : ${Math.round(doux)} tr/min sur un appui à 40 %`);
  }
});
