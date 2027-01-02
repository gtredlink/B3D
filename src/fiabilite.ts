// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Fiabilité relative des modèles : fréquence de pannes comparée à la moyenne de leur catégorie (1). Tirée des classements publics de contrôle
 * technique, de dépannage et d'enquêtes auprès des propriétaires ; resserrée vers 1 quand la donnée porte sur la marque ou l'époque.
 * Un véhicule neuf et entretenu ne tombe pas en panne, quel que soit son coefficient (`tauxPanne`, pannes.ts).
 */
const FIABILITES: Record<"voiture" | "moto", Record<string, number>> = {
  voiture: {
    citadine: 0.8, coupe: 0.9, berline_l6: 0.85, muscle_v8: 0.95, rallye: 1.35, gt3rs: 0.65, supercar: 0.85, "4x4": 1.25, electrique: 1.15, puce: 0.82,
    luciole: 1.28, libellule: 0.9, colibri: 1.05, mistral: 0.85, tarn7_15sw: 0.85, tarn7_15a: 0.85, zephyr_r: 0.82, altair: 0.95, chamois: 1.28, berlinette: 1.2, berlinette250: 1.05, berl2_252l: 1.05, berl2_252v: 1.05, berl2_292: 1.05, berl2_292v: 1.05, berl2_300v: 1.05, berl2_300: 1.05, berl2_300a: 1.05, berl2_300s: 1.05, berl2_300p: 1.05, berl2_300c: 1.05, berl2_300e: 1.05, berl2_345: 1.2, berl2_270k: 1.25, berl2_350k: 1.3, braise: 1, clairiere: 1, grelot: 0.95, genette: 1.05, lucane: 1.1, mugur: 0.95, tison: 1, embrun: 1, dorade: 0.95, otarie: 1, comete: 1.08, iris: 0.95, esker: 0.92,
    bronco68: 1.12, hachi: 0.92, groupeb: 1.3, brise: 0.72, brise_rf: 0.76, sorano2000: 0.84, riviera: 1.15, criquet: 1.1, onyx: 1.15, kitsune: 1.04, kitsune_370: 0.94, kitsune_240: 1.08,
    griffe19: 1.15, tarn1800: 1.05, tarn16s: 1, tarn28: 1.15, tarn32: 1.18, grenadine16: 1.2, isar23: 1.22, isar321: 1.28, selkie42: 1.3, ravenscar: 1.12, selkie_r: 1.12, maelstrom: 1.4, isar343: 1.38, kaminari: 0.88, godai34: 1.08,
    saetta: 1.5, raiden: 0.88, farallon: 0.96, farallon_a: 1.02, farallon_hr: 1.1, farallon_x: 1.06, farallon_c: 1.16, shizuku: 0.68, shizuku_r: 0.74, shizuku2: 0.65, shizuku3: 0.82, yamaneko: 0.78, kotori: 0.7, minato: 0.65, hayama: 0.68,
    boxer1_t: 1.12, boxer1_s: 1.15, boxer1_rs: 1.15,
    boxer2_30: 0.95, boxer2_32: 0.92, boxer2_t: 1.1,
    boxer3_c: 1.0, boxer3_rs: 1.0, boxer3_t: 1.08,
    boxer4_c: 0.88, boxer4_rs: 0.9, boxer4_t: 0.92, boxer4_clubt: 1.05,
    crotale1: 1.15, crotale2: 1.08, crotale3: 1.05, crotale4: 0.95, crotale4_piste: 1.0, crotale5: 0.9, crotale5_piste: 0.95, kanade: 0.62, kanade_piste: 0.65,
    boxer5_c: 1.18, boxer5_club: 0.95, boxer5_t: 0.9, boxer5_clubt: 1.0,
    boxer6_c: 1.08, boxer6_s: 1.12, boxer6_sa: 0.8, boxer6_club: 0.85, boxer6_t: 0.82,
    boxer7_s: 0.7, boxer7_sa: 0.7, boxer7_s2: 0.68, boxer7_club: 0.68, boxer7_clubt: 0.75,
    boxer8_c: 0.64, boxer8_s: 0.64, boxer8_gts: 0.65, boxer8_club: 0.65, boxer8_ts: 0.68,
    kazoku: 0.72, m4: 0.9, godai: 1.04, gransport: 1.15, sterling: 1.12, vipere: 1.22, stingray: 1.1, gti7: 0.9, tarn7_gtd: 0.9, tarn7_10: 0.92, tarn7_10a: 0.95, tarn7_elec: 0.95, tarn7_16d: 0.85, tarn7_16da: 0.92, tarn7_20d: 0.9, tarn7_20da: 0.97, tarn7_20sw: 0.97, gti7_m: 0.88, tarn7_gtdm: 0.88, gti7_230: 0.92, gti7_265: 0.92, gti7_230m: 0.9, gti7_265m: 0.9, gti7_245: 0.93, gti7_290: 0.93, gti7_245m: 0.9, tarn7_x: 1.0, tarn7_xa: 1.05, tarn7_xsw: 1.05, gti: 1.22, s16: 1.18,
    swift: 0.72, mx: 0.95, taxi_diesel: 0.95, taxi_elec: 1.04, ambassade: 1.08, quadri: 1.28, plaid: 1.18, eclair_sr: 1.12, arc_perf: 1.15, eclair_y: 1.25, foudre_x: 1.32,
    monolithe: 1.5, eclair_roadster: 1.15, eclair_r2: 1, avant_rs: 1.2, fjord: 0.78, tribu: 0.88, massif: 0.9, urus: 1.05, mulet: 0.7, baroudeur: 1.32,
    colosse: 1.15, facteur: 0.9, atelier: 0.85, emissaire: 1.22, emissaire_elec: 0.92, musette: 0.82, corsaire: 1.05, quaranta: 1.2, quaranta_lm: 1.35, belcanto: 1.38, cantata: 1.18,
    tempete: 1.25, absolue: 1.02, nevada: 1.08, endurance: 0.68, heritage: 0.93, mirabelle: 0.96, pastille: 1.35, codru: 1.02, estuaire: 1.08, estu2_12: 1.2, estu2_12a: 1.22, estu2_15d: 1.05, estu2_sw: 1.06, estu2_thp: 1.12, estu2_gtd: 1.05, estu2_s250: 1.14, estu2_s270: 1.15, estu2_s263: 1.12, estu3_12: 1.18, estu3_15d: 1.02, estu3_sw: 1.18, estu3_hr180: 1.1, estu3_hr225: 1.12, estu3_elec: 1.05, arceau_200: 1.16, arceau_r: 1.17, belvedere: 1.48, versant: 1.32, plai: 0.94, biglia: 0.88, rainette: 0.86, noisette: 0.8, tirreno_s: 1.24, sirio_v6: 1.12,
    griffe2_11: 0.92, griffe2_14: 0.9, griffe2_14v: 0.95, griffe2_16: 0.98, griffe2_16a: 1.25, griffe2_14d: 0.88, griffe2_20d: 0.9, griffe2_16d: 1.12, griffe2_rc: 1.15, griffe2_sw14: 0.94, griffe2_sw16: 1.0, griffe2_sw20d: 0.93, griffe2_cc16: 1.18, griffe2_cc16a: 1.35, griffe2_cc20: 1.22, griffe2_cc16d: 1.25,
    ambulance: 0.98, fpt: 0.96, ccf: 0.98, citybus: 0.98, carscolaire: 0.99,
  },
  moto: {
    mono125: 0.8, supermotard: 1.38, mono500: 0.93, roadster: 1.15, trail: 1.05, custom: 0.98, triple: 0.78, supersport600: 0.88, sportive: 1.12, r1_cp4: 0.89,
    panigale_v4: 1.18, gt: 0.68, electrique: 1.35, moineau: 0.84, grillon: 0.8, gerboise: 1.1, chacal: 1.25, hyper950: 1.12, martinet125: 1.18, colibri125: 1.45,
    crecerelle250: 1.28, alouette350: 0.78, hirondelle: 0.92, butor500: 1.3, mainate: 0.95, rollier: 0.88, bonneville: 0.98, fleetway: 1, brightway: 1, mesange_mt: 0.65, mesange_mt18: 0.65, mesange_mt14: 0.7, mesange_mt25: 0.65, mesange_mt25a: 0.7,
    guepard: 0.92, chamois1200: 1.25, vagabonde: 1.05, merle: 1.18, autour: 1.05, epervier: 0.9, bourdon: 1.04, bouquetin: 0.65, mouflon: 1.15, coyote: 0.96,
    mammouth: 1.05, hibou: 1.22, libellule_400: 0.9, daytona: 1.08, gerfaut: 0.88, pelerin: 0.82, gypaete: 0.78, hobereau: 0.8, circaete: 0.82, aspic: 1.08,
    ouragan: 0.94, busard: 0.72, cigogne: 0.65, grue: 1.12, hayase700: 0.7, hayase900: 0.84, nobushi600: 0.8, guepier600: 0.7, fauvette650: 0.8, quatuor750: 0.88,
    goeland900: 0.96, primadonna: 1.38, caravane750: 0.78, goliath: 0.96, etincelle: 1.32, energica: 1.02, klassiker: 1.2, vidyut: 1.22, shanfeng: 1.3, costaud: 1.14, ovale: 0.95, castorel: 1.0, burle_rs: 1.2, burle_cr: 1.18, burle_sc: 1.12, burle_ss: 1.1, burle_mn: 1.08, burle_gn: 1.12, loup1290: 1.16, renard390: 1.18, gipfel990: 1.15,
    cuiniao675r: 1.08, cuiniao675n: 1.06, cuiniao450t: 0.96, kongque450r: 1.22, kongque450rl: 1.2, kongque800: 1.12,
    nagare560: 0.78, milan900: 0.72, courlis500: 0.65, luchs1200: 0.86,
    sapajou125: 0.66, lutin125: 0.66, cormoran750: 0.92, albatros1100: 0.88, sterne800: 0.72, fulmar800: 0.72, tiercelet650: 0.66, tiercelet650_24: 0.7,
  },
};
export const FIABILITE_BORNES = [0.6, 1.6] as const;
export const fiabiliteDe = (genre: "voiture" | "moto", id: string): number => FIABILITES[genre][id] ?? 1;
/** Mot donné à l'acheteur. */
export const motFiabilite = (c: number) => (c < 0.76 ? "excellente" : c < 0.92 ? "bonne" : c < 1.1 ? "moyenne" : c < 1.28 ? "en retrait" : "délicate");
