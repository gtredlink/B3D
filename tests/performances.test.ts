// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Voitures repères mesurées par la vraie physique, aides « route », contre les essais de presse de leurs modèles.
 * Tolérances : 0 à 100 ±7 %, vitesse maximale ±4 %, freinage 100 à 0 entre 8 % plus court et 2 % plus long, tenue latérale de −1,5 à +13 % :
 * à pneus égaux, l'adhérence vaut celle de la réalité ou un peu plus, jamais moins.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES_EN_VENTE, voitureParId } from "../src/voitures.ts";
import { appliquerPreparationVoiture } from "../src/garage.ts";
import { REGLAGES } from "../src/voituresReglages.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
const creer = (id: string, v = 0) => { const c = new Voiture(voitureParId(id)); c.consoFacteur = 0; if (c.energie?.options.sources) c.energie.source = "auto"; c.aides = { ...c.aides, adherence: 1.08 }; c.placer(0, 0, 0, sol, v); return c; }; // réglage d'étalonnage : le niveau « Accessible » du jeu ajoute un peu de confort par-dessus

/** id : 0-100 (s), vitesse maximale (km/h), 100-0 (m), accélération latérale (g). */
const REELS: Record<string, [number, number, number, number]> = {
  gti7: [6.4, 244, 35, 0.92],
  gti7_230: [6.4, 248, 35, 0.93], gti7_230m: [6.5, 250, 35, 0.93], gti7_245: [6.2, 248, 35, 0.93], gti7_245m: [6.2, 250, 35, 0.93],
   tarn7_10: [9.9, 196, 34.8, 0.83],  tarn7_10a: [9.9, 196, 34.8, 0.83],  tarn7_16d: [10.2, 198, 36.6, 0.83],  tarn7_16da: [10.5, 198, 36.6, 0.83],  tarn7_20d: [8.6, 216, 34.2, 0.83],  tarn7_20da: [8.6, 214, 34.2, 0.83],  gti7_m: [6.5, 246, 35, 0.92],  tarn7_x: [5.1, 250, 35.2, 0.97],  tarn7_xa: [4.6, 250, 35.2, 0.97],
  tarn7_15a: [8.3, 216, 34.2, 0.86], tarn7_15sw: [8.7, 218, 34.4, 0.85], tarn7_20sw: [8.9, 216, 34.8, 0.82], tarn7_xsw: [4.8, 250, 35.5, 0.95],
  tarn7_gtdm: [7.5, 230, 35.8, 0.9], tarn7_gtd: [7.5, 228, 35.8, 0.9], gti7_265m: [6.3, 250, 34.5, 0.95], gti7_265: [6.1, 250, 34.5, 0.95], gti7_290: [5.6, 260, 34.5, 0.96], tarn7_elec: [9.6, 150, 37.5, 0.83],
  // Griffe II : relevés de presse, estimés quand ils manquent (break, découvrable, automatiques).
  griffe2_11: [15.2, 162, 40, 0.8], griffe2_14: [13.3, 170, 40, 0.8], griffe2_14v: [11.8, 180, 39.5, 0.81], griffe2_16: [10.2, 195, 39, 0.83], griffe2_16a: [11.8, 188, 39, 0.83], griffe2_14d: [13.5, 168, 40, 0.8], griffe2_20d: [12.2, 184, 39.5, 0.81], griffe2_16d: [10.0, 190, 39, 0.82], griffe2_rc: [7.4, 220, 37, 0.9], griffe2_sw14: [13.9, 170, 40, 0.8], griffe2_sw16: [10.8, 190, 39, 0.82], griffe2_sw20d: [12.8, 180, 39.5, 0.8], griffe2_cc16: [11.0, 194, 39.5, 0.83], griffe2_cc16a: [12.8, 188, 39.5, 0.83], griffe2_cc20: [9.3, 204, 39, 0.85], griffe2_cc16d: [11.1, 190, 40, 0.82],
  citadine: [8.8, 196, 37, 0.85], s16: [8.2, 210, 39, 0.85], berlinette: [7, 210, 44, 0.82], berlinette250: [4.5, 250, 34.5, 0.99], braise: [6.4, 170, 37.5, 0.91], fleuret430: [3.3, 290, 33.5, 1.22], sylphe: [5.9, 202, 37, 0.98], alcyon: [4.3, 290, 34, 1.05], bramwell_s: [3.4, 325, 32.5, 1.12], belgrave: [3.6, 325, 34.5, 1.05], tirreno_s: [4.9, 295, 35.0, 0.98], sirio_v6: [2.9, 325, 32.5, 1.08],
  gt3rs: [3.3, 296, 29.5, 1.2], altair: [3.7, 290, 35.2, 1], m4: [3.8, 290, 33.6, 1.02], electrique: [4.4, 233, 36.5, 0.92],
  griffe19: [7.8, 206, 40, 0.82], tarn1800: [8.2, 187, 43, 0.79], tarn16s: [8.0, 208, 41, 0.82], tarn28: [7.6, 225, 39, 0.85], tarn32: [6.6, 247, 36.6, 0.91], grenadine16: [7.8, 215, 40, 0.86], isar23: [6.7, 235, 38, 0.87], isar321: [5.5, 250, 37.5, 0.88], isar343: [5.2, 250, 36.8, 0.89],
  kaminari: [5.1, 250, 35.5, 0.97], godai34: [4.9, 250, 36.3, 0.89], saetta: [6, 220, 38.5, 0.88], raiden: [5.9, 270, 37, 0.93],
  shizuku: [7.5, 178, 37, 0.86], shizuku_r: [6.8, 177, 36.6, 0.86], shizuku2: [10.9, 170, 40, 0.8], shizuku3: [10.4, 180, 41, 0.82], yamaneko: [8.2, 180, 36, 0.84],
  kotori: [9.7, 175, 38.5, 0.84], minato: [9.4, 180, 36.8, 0.84], hayama: [8.4, 180, 38.6, 0.82], kazoku: [11.3, 165, 39, 0.82],
  estuaire: [9.7, 196, 37.5, 0.85], belvedere: [9.1, 198, 37.5, 0.84], versant: [10.8, 192, 37.5, 0.83], plai: [10.5, 181, 36.5, 0.79],
  mirabelle: [13.1, 180, 36.3, 0.82], pastille: [14, 170, 39, 0.81], codru: [11.6, 175, 35, 0.79], biglia: [12.9, 160, 38.5, 0.80], rainette: [13.8, 150, 42.5, 0.77], noisette: [13.5, 158, 39.5, 0.80],
  mistral: [8.5, 220, 36.5, 0.86],
  plaid: [2.4, 322, 35, 1.06], arc_perf: [3.1, 261, 34, 1.0], mulet: [12.8, 145, 44.2, 0.7], quaranta: [4.4, 321, 37, 1], quaranta_lm: [3.2, 367, 29, 1.32], belcanto: [4.7, 292, 37.4, 0.98], cantata: [5.8, 280, 44, 0.85], selkie42: [7.4, 241, 46, 0.78], ravenscar: [4.8, 250, 38.5, 0.92], selkie_r: [4.2, 300, 36, 0.98], maelstrom: [4.0, 342, 36, 1.0], taxi_diesel: [10.2, 209, 37.5, 0.83], muscle_v8: [4.8, 250, 36.5, 0.95],
  // Fourgons : deux relevés de 0 à 100 assez différents, on vise entre les deux ; freinage et tenue estimés, comme pour les autres utilitaires.
  emissaire: [11.5, 182, 41, 0.75], emissaire_elec: [13.6, 130, 38.5, 0.75], musette: [18.5, 136, 43, 0.72],
  embrun: [6.6, 180, 36.5, 0.85], dorade: [9.1, 150, 38, 0.82], otarie: [5.9, 180, 36, 0.9], comete: [7.5, 180, 36.5, 0.87], iris: [7.5, 185, 37, 0.85], esker: [7.7, 170, 37, 0.84],
  abisko: [6.9, 245, 39, 0.84], solvik: [11.8, 174, 44, 0.74], nordmark: [6.9, 180, 35, 0.82],
  brise: [6.5, 219, 36.5, 0.92], brise_rf: [6.8, 220, 36.8, 0.91],
  sorano2000: [6.3, 240, 36.5, 0.92],
  // Coupé haut espagnol : 0 à 100 et vitesse de presse ; freinage et tenue estimés.
  farallon: [8.9, 204, 36, 0.86], farallon_a: [8.9, 203, 36, 0.86], farallon_hr: [7.0, 210, 37, 0.88], farallon_x: [4.9, 250, 35, 0.95], farallon_c: [4.2, 250, 34.5, 0.97],
  // Estuaire II et III, Arceau : 0 à 100 et pointe du constructeur ; freinage et tenue estimés d'après la presse.
  estu2_12: [9.6, 202, 37, 0.85], estu2_12a: [9.8, 204, 37, 0.85], estu2_15d: [9.6, 204, 36.5, 0.86], estu2_sw: [9.9, 203, 37, 0.85], estu2_thp: [7.5, 235, 35.5, 0.92], estu2_gtd: [8.4, 218, 36, 0.89],
  estu2_s250: [6.2, 250, 35, 0.96], estu2_s270: [6.0, 250, 33.5, 0.99], estu2_s263: [6.0, 250, 33.5, 0.99],
  estu3_12: [9.7, 208, 36.5, 0.86], estu3_15d: [10.6, 205, 36.5, 0.86], estu3_sw: [10.0, 205, 37, 0.85], estu3_hr180: [7.6, 225, 36, 0.89], estu3_hr225: [7.5, 233, 36, 0.89], estu3_elec: [9.8, 170, 36.5, 0.85],
  arceau_200: [7.5, 237, 35.5, 0.94], arceau_r: [5.9, 250, 33.5, 1.0],
  // Coupés à moteur arrière : 0 à 100 et pointe du constructeur ; freinage et tenue estimés d'après la presse de l'époque.
  crotale1: [4.7, 265, 39, 0.94], crotale2: [4.4, 298, 38, 0.98], crotale3: [4.1, 305, 34, 1.04], crotale4: [3.9, 325, 33, 1.07], crotale4_piste: [3.6, 296, 30.5, 1.2], crotale5: [3.5, 331, 32.5, 1.09], crotale5_piste: [3.4, 285, 29.5, 1.28], kanade: [3.7, 325, 32.5, 1.05], kanade_piste: [3.6, 325, 31.5, 1.14],
  boxer1_t: [9.5, 205, 44, 0.8], boxer1_s: [7.2, 230, 43.5, 0.83], boxer1_rs: [5.9, 243, 42.5, 0.87],
  boxer2_30: [6.7, 235, 41, 0.84], boxer2_32: [6.1, 245, 40.5, 0.86], boxer2_t: [5.3, 260, 39.5, 0.88],
  boxer3_c: [5.7, 260, 38.5, 0.9], boxer3_rs: [5.3, 260, 37.5, 0.95], boxer3_t: [4.8, 280, 37, 0.94],
  boxer4_c: [5.4, 275, 37.5, 0.93], boxer4_rs: [5.0, 277, 36.5, 0.98], boxer4_t: [4.5, 290, 36, 0.96], boxer4_clubt: [4.4, 295, 35.5, 1.0],
  boxer5_c: [5.2, 280, 36.5, 0.93], boxer5_club: [4.5, 306, 35, 1.02], boxer5_t: [4.2, 305, 35.5, 0.97], boxer5_clubt: [4.1, 315, 34.5, 1.02],
  boxer6_c: [5.0, 285, 35.5, 0.97], boxer6_s: [4.8, 293, 35, 0.99], boxer6_sa: [4.5, 300, 34.5, 1.0], boxer6_club: [4.3, 310, 33.5, 1.08], boxer6_t: [3.9, 310, 34.5, 1.0],
  boxer7_s: [4.5, 304, 34, 1.03], boxer7_sa: [4.3, 302, 34, 1.03], boxer7_s2: [4.1, 306, 33.5, 1.04], boxer7_club: [3.4, 318, 31.5, 1.13], boxer7_clubt: [2.9, 340, 30.5, 1.2],
  boxer8_c: [4.2, 293, 33.5, 1.03], boxer8_s: [3.6, 308, 33, 1.05], boxer8_gts: [3.4, 311, 32.5, 1.07], boxer8_club: [3.4, 318, 30.5, 1.17], boxer8_ts: [2.7, 330, 32, 1.08],
  // Berlinette II : 0 à 100 et vitesse du constructeur ; freinage et tenue estimés. Les deux voitures de course n'ont pas de chronos publiés.
  berl2_252l: [4.5, 250, 34.5, 0.99], berl2_252v: [4.5, 250, 34.8, 0.98], berl2_292: [4.4, 260, 34.2, 1.02], berl2_292v: [4.4, 250, 34.8, 0.98], berl2_300v: [4.2, 250, 34.5, 0.99], berl2_300: [4.2, 260, 34, 1.02], berl2_300a: [4.2, 275, 34, 1.02], berl2_300s: [4.2, 275, 34, 1.02], berl2_300p: [3.9, 285, 32, 1.1], berl2_300c: [3.9, 285, 32, 1.1], berl2_300e: [3.9, 285, 32, 1.1], berl2_345: [3.8, 280, 31, 1.14],
};

function de0a100(id: string) { const c = creer(id); for (let i = 1; i < 30000; i++) { c.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, sol); if (c.u >= 100 / 3.6) return i / 1000; } return 99; }
/** Lancée à 95 % de la vitesse attendue, jusqu'à ce qu'elle n'accélère plus. */
function vmax(id: string, v: number) {
  const c = creer(id, (v * 0.95) / 3.6); let ref = 0;
  for (let i = 1; i < 90000; i++) { c.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, sol); if (i % 4000 === 0) { if (i > 8000 && c.u - ref < 0.04) break; ref = c.u; } }
  return c.u * 3.6;
}
function arret(id: string) {
  const c = creer(id, 100 / 3.6); for (let i = 0; i < 300; i++) c.pas(COMMANDES_NEUTRES, sol);
  c.u = 100 / 3.6; const z = c.z; for (let i = 0; i < 9000 && c.u > 0.15; i++) c.pas({ ...COMMANDES_NEUTRES, freinAvant: 1 }, sol);
  return z - c.z;
}
/** Meilleure seconde tenue sur un cercle de 40 m, la vitesse montant très lentement depuis 85 % de l'allure attendue : une montée plus vive lisait jusqu'à 8 % trop bas. */
function lateral(id: string, vise: number) {
  const R = 40, N = 250; let v = Math.sqrt(0.85 * vise * 9.81 * R), dir = 0, somme = 0, n = 0, g = 0; const c = creer(id, v), q: number[] = [];
  for (let i = 0; i < 24000; i++) {
    v += 0.00018; const e = 1 / R - c.lacet / Math.max(3, c.u); dir = Math.max(0, Math.min(1, dir + e * 0.03));
    c.pas({ ...COMMANDES_NEUTRES, gaz: Math.max(0, Math.min(1, (v - c.u) * 0.6 + 0.12)), direction: Math.max(0, Math.min(1, dir + e * 6)) }, sol);
    somme += (c.u * c.lacet) / 9.81;
    if (++n === N) { q.push(Math.abs(e) * R < 0.08 && i > 3000 ? somme / n : 0); somme = n = 0; if (q.length > 4) q.shift(); if (q.length === 4 && Math.min(...q) > 0) g = Math.max(g, q.reduce((a, b) => a + b) / 4); }
  }
  return g;
}

for (const [id, [t, v, d, g]] of Object.entries(REELS)) test(`performances : ${id} tient les chiffres de son modèle`, () => {
  const m = { "0-100": [de0a100(id), t, 0.07], vmax: [vmax(id, v), v, 0.04], "100-0": [arret(id), d, 0.08, 0.02], "g latéral": [lateral(id, g), g, 0.015, 0.13] } as Record<string, [number, number, number, number?]>;
  const ecarts = Object.entries(m).filter(([, [x, r, bas, haut = bas]]) => x / r - 1 < -bas || x / r - 1 > haut).map(([n, [x, r]]) => `${n} ${x.toFixed(2)} au lieu de ${r}`);
  assert.deepEqual(ecarts, []);
});

test("performances : chaque voiture a son réglage, et le limiteur saute avec une préparation du moteur", () => {
  assert.deepEqual(VOITURES_EN_VENTE.filter((f) => !REGLAGES[f.id]).map((f) => f.id), []);
  const f = voitureParId("berline_l6"); assert.equal(f.bride, 250);
  assert.equal(appliquerPreparationVoiture(f, { pieces: { moteur: 1 } } as never).bride, undefined);
});
