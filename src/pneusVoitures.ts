// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Monte de pneus de chaque voiture : largeur avant et arrière (mm), puis type de gomme.
 * Sur le sec, l'adhérence vient des essais (voituresReglages.ts), la largeur y est déjà comptée. Ici se joue la tenue sous la pluie (`tenueMouillee`, pneu.ts).
 * Toute nouvelle voiture doit avoir sa ligne : tests/adherence.test.ts.
 */
import type { Gomme } from "./physique/pneu.ts";

export const PNEUS: Record<string, readonly [number, number, Gomme]> = {
  // Citadines, compactes, familiales
  griffe2_11: [175, 175, "route"], griffe2_14: [175, 175, "route"], griffe2_14v: [185, 185, "route"], griffe2_16: [185, 185, "route"], griffe2_16a: [185, 185, "route"], griffe2_14d: [175, 175, "route"], griffe2_20d: [175, 175, "route"], griffe2_16d: [185, 185, "route"], griffe2_rc: [205, 205, "sport"], griffe2_sw14: [175, 175, "route"], griffe2_sw16: [185, 185, "route"], griffe2_sw20d: [175, 175, "route"], griffe2_cc16: [185, 185, "route"], griffe2_cc16a: [185, 185, "route"], griffe2_cc20: [185, 185, "route"], griffe2_cc16d: [185, 185, "route"],
  tarn7_10: [195, 195, "route"], tarn7_10a: [195, 195, "route"], tarn7_elec: [195, 195, "route"], tarn7_16d: [195, 195, "route"], tarn7_16da: [195, 195, "route"], tarn7_20d: [205, 205, "route"], tarn7_20da: [205, 205, "route"], tarn7_20sw: [205, 205, "route"], gti7_m: [225, 225, "sport"], tarn7_gtdm: [225, 225, "sport"], gti7_230: [225, 225, "sport"], gti7_265: [225, 225, "sport"], gti7_230m: [225, 225, "sport"], gti7_265m: [225, 225, "sport"], gti7_245: [225, 225, "sport"], gti7_290: [225, 225, "sport"], gti7_245m: [225, 225, "sport"], tarn7_x: [225, 225, "sport"], tarn7_xa: [225, 225, "sport"], tarn7_xsw: [225, 225, "sport"],
  embrun: [235, 255, "route"], dorade: [185, 185, "route"], otarie: [235, 235, "sport"], comete: [215, 215, "route"], iris: [235, 235, "route"], esker: [215, 215, "route"],
  braise: [225, 225, "sport"], citadine: [195, 195, "route"], puce: [155, 155, "route"], luciole: [185, 185, "route"], estuaire: [205, 205, "route"], estu2_12: [205, 205, "route"], estu2_12a: [225, 225, "route"], estu2_15d: [225, 225, "route"], estu2_sw: [225, 225, "route"], estu2_thp: [225, 225, "sport"], estu2_gtd: [225, 225, "sport"], estu2_s250: [225, 225, "sport"], estu2_s270: [235, 235, "sport"], estu2_s263: [235, 235, "sport"], estu3_12: [225, 225, "route"], estu3_15d: [225, 225, "route"], estu3_sw: [225, 225, "route"], estu3_hr180: [225, 225, "route"], estu3_hr225: [225, 225, "route"], estu3_elec: [225, 225, "route"], arceau_200: [235, 235, "sport"], arceau_r: [235, 235, "sport"], belvedere: [215, 215, "route"], versant: [225, 225, "route"], plai: [215, 215, "route"], mirabelle: [185, 185, "route"], pastille: [195, 195, "route"], noisette: [155, 155, "route"], codru: [185, 185, "route"], biglia: [175, 175, "route"], libellule: [205, 225, "route"], colibri: [205, 205, "sport"], mistral: [205, 205, "route"], tarn7_15sw: [205, 205, "route"], tarn7_15a: [205, 205, "route"],
  clairiere: [235, 235, "route"], grelot: [195, 195, "route"], genette: [205, 205, "route"], lucane: [205, 205, "route"], mugur: [165, 165, "route"], tison: [195, 195, "route"],
  zephyr_r: [245, 245, "sport"], altair: [245, 245, "sport"], tarn32: [225, 225, "sport"], gti7: [225, 225, "sport"], tarn7_gtd: [225, 225, "sport"], gti: [235, 235, "sport"], s16: [195, 195, "route"], swift: [195, 195, "sport"],
  farallon: [245, 245, "route"], farallon_a: [245, 245, "route"], farallon_hr: [245, 245, "sport"], farallon_x: [245, 245, "sport"], farallon_c: [255, 255, "sport"],
  shizuku: [195, 195, "route"], shizuku_r: [195, 195, "route"], shizuku2: [185, 185, "route"], shizuku3: [195, 195, "route"], yamaneko: [225, 225, "route"], kotori: [185, 185, "route"], minato: [205, 205, "route"], hayama: [225, 225, "route"], kazoku: [205, 205, "route"],
  avant_rs: [285, 285, "sport"], abisko: [205, 205, "sport"], tribu: [215, 215, "route"], massif: [235, 235, "route"], nordmark: [235, 235, "route"], urus: [285, 325, "sport"],
  // Berlines, taxis, électriques
  berline_l6: [225, 255, "sport"], ambassade: [225, 225, "route"], quadri: [245, 285, "sport"], taxi_diesel: [225, 225, "route"], taxi_elec: [235, 255, "route"],
  electrique: [235, 235, "sport"], plaid: [265, 295, "sport"], eclair_sr: [235, 235, "route"], arc_perf: [235, 275, "sport"], eclair_y: [255, 275, "sport"], foudre_x: [265, 285, "sport"], monolithe: [285, 285, "terrain"], eclair_roadster: [175, 225, "sport"],
  // Coupés, cabriolets, GT
  coupe: [215, 215, "sport"], berlinette250: [205, 235, "sport"], berl2_252l: [205, 235, "sport"], berl2_252v: [205, 235, "sport"], berl2_292: [215, 245, "sport"], berl2_292v: [205, 235, "sport"], berl2_300v: [205, 235, "sport"], berl2_300: [215, 245, "sport"], berl2_300a: [215, 245, "sport"], berl2_300s: [215, 245, "sport"], berl2_300p: [215, 245, "semi"], berl2_300c: [215, 245, "semi"], berl2_300e: [215, 245, "semi"], berl2_345: [225, 255, "semi"], berl2_270k: [230, 250, "semi"], berl2_350k: [230, 250, "semi"], onyx: [215, 215, "sport"], muscle_v8: [255, 275, "sport"], rallye: [245, 245, "sport"], brise: [205, 205, "sport"], brise_rf: [205, 205, "sport"], sorano2000: [205, 225, "sport"], mx: [185, 185, "route"], riviera: [245, 275, "sport"], criquet: [185, 205, "semi"], sylphe: [185, 205, "sport"], alcyon: [245, 295, "sport"],
  kitsune: [255, 275, "sport"], kitsune_370: [245, 275, "sport"], isar321: [225, 245, "sport"], isar343: [225, 255, "sport"], kaminari: [235, 255, "sport"], godai34: [245, 245, "sport"], m4: [275, 285, "sport"], godai: [255, 285, "sport"],
  gransport: [275, 315, "sport"], sterling: [255, 295, "sport"], bramwell_s: [275, 325, "sport"], belgrave: [275, 325, "sport"], tirreno_s: [245, 285, "sport"], vipere: [275, 275, "sport"], stingray: [275, 345, "sport"],
  // Supercars et sportives
  gt3rs: [265, 325, "semi"], fleuret430: [215, 285, "semi"], supercar: [245, 305, "sport"], corsaire: [245, 305, "sport"], sirio_v6: [245, 305, "sport"], maelstrom: [255, 345, "sport"], quaranta: [245, 335, "sport"], quaranta_lm: [315, 370, "semi"], belcanto: [225, 265, "sport"], tempete: [255, 355, "sport"], raiden: [205, 225, "sport"],
  absolue: [285, 355, "sport"], nevada: [275, 315, "sport"], eclair_r2: [265, 325, "sport"], endurance: [255, 315, "sport"], heritage: [245, 295, "sport"],
  boxer1_t: [165, 165, "ancienne"], boxer1_s: [185, 185, "ancienne"], boxer1_rs: [185, 215, "ancienne"],
  boxer2_30: [185, 215, "sport"], boxer2_32: [205, 225, "sport"], boxer2_t: [205, 245, "sport"],
  boxer3_c: [205, 225, "sport"], boxer3_rs: [205, 255, "sport"], boxer3_t: [225, 265, "sport"],
  boxer4_c: [205, 255, "sport"], boxer4_rs: [225, 265, "sport"], boxer4_t: [225, 285, "sport"], boxer4_clubt: [235, 285, "sport"],
  crotale1: [275, 335, "sport"], crotale2: [275, 335, "sport"], crotale3: [275, 345, "sport"], crotale4: [275, 345, "sport"], crotale4_piste: [295, 345, "semi"], crotale5: [295, 355, "sport"], crotale5_piste: [295, 355, "semi"], kanade: [265, 305, "sport"], kanade_piste: [265, 305, "semi"],
  boxer5_c: [205, 255, "sport"], boxer5_club: [235, 295, "sport"], boxer5_t: [225, 295, "sport"], boxer5_clubt: [235, 315, "sport"],
  boxer6_c: [235, 265, "sport"], boxer6_s: [235, 295, "sport"], boxer6_sa: [235, 295, "sport"], boxer6_club: [235, 305, "semi"], boxer6_t: [235, 305, "sport"],
  boxer7_s: [245, 295, "sport"], boxer7_sa: [245, 295, "sport"], boxer7_s2: [245, 305, "sport"], boxer7_club: [245, 305, "semi"], boxer7_clubt: [265, 325, "semi"],
  boxer8_c: [235, 295, "sport"], boxer8_s: [245, 305, "sport"], boxer8_gts: [245, 305, "sport"], boxer8_club: [255, 315, "semi"], boxer8_ts: [255, 315, "sport"],
  // Classiques
  chamois: [145, 145, "ancienne"], rainette: [145, 145, "ancienne"], solvik: [165, 165, "ancienne"], berlinette: [165, 165, "ancienne"], bronco68: [195, 195, "ancienne"], hachi: [185, 185, "ancienne"], groupeb: [225, 225, "sport"], kitsune_240: [175, 175, "ancienne"], griffe19: [185, 185, "ancienne"],
  selkie_r: [255, 295, "sport"], ravenscar: [245, 275, "sport"], selkie42: [185, 185, "ancienne"], cantata: [185, 205, "ancienne"], tarn1800: [175, 175, "ancienne"], tarn16s: [185, 185, "ancienne"], tarn28: [205, 205, "route"], grenadine16: [185, 185, "route"], isar23: [205, 205, "route"], saetta: [205, 205, "route"], fjord: [185, 185, "ancienne"],
  // Tout-terrain, utilitaires, poids lourds (roues arrière jumelées)
  "4x4": [255, 255, "terrain"], mulet: [195, 195, "terrain"], baroudeur: [265, 265, "terrain"], colosse: [315, 315, "terrain"], facteur: [195, 195, "route"], atelier: [235, 235, "route"],
  emissaire: [215, 215, "route"], emissaire_elec: [215, 215, "route"], musette: [155, 155, "ancienne"],
  ambulance: [225, 225, "route"], fpt: [295, 590, "lourd"], ccf: [365, 365, "lourd"], citybus: [275, 550, "lourd"], carscolaire: [295, 590, "lourd"],
};
