// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Diamètre de braquage entre trottoirs (m), relevé sur des fiches de constructeurs et de la presse pour les modèles dont chaque voiture s'inspire.
 * L'angle des roues au bout du volant s'en déduit (empattement, voie) : une seule règle pour toutes, contrôlée par `tests/braquages.test.ts`.
 * Toute nouvelle voiture a sa ligne dans RELEVES, ou à défaut dans EQUIVALENTS, avec la voiture proche dont elle reprend la valeur.
 */
const RELEVES: Record<string, string> = {
  "9.2": "libellule mx",
  "9.3": "biglia",
  "9.4": "brise brise_rf",
  "9.5": "solvik",
  "9.6": "puce chamois hachi kitsune_240 mugur noisette",
  "9.7": "rainette",
  "9.8": "citadine fjord mulet",
  "9.9": "s16 griffe2_11 dorade grelot",
  "10.0": "criquet fleuret430 sylphe griffe2_cc16 griffe2_cc16a griffe2_cc20 griffe2_cc16d abisko",
  "10.2": "braise kotori griffe2_14 griffe2_14v griffe2_16 griffe2_16a griffe2_14d griffe2_20d griffe2_16d griffe2_sw14 griffe2_sw16 griffe2_sw20d taxi_elec",
  "10.3": "groupeb lucane tison",
  "10.4": "estuaire luciole tarn1800 saetta shizuku3 yamaneko minato swift esker belvedere boxer8_club estu2_12 estu2_12a estu2_15d estu2_sw estu2_thp estu2_gtd estu2_s250 estu2_s270 estu2_s263",
  "10.5": "gt3rs griffe19 tarn16s griffe2_rc codru estu3_12 estu3_15d estu3_hr180 estu3_hr225",
  "10.6": "colibri comete genette mirabelle boxer5_c boxer5_club boxer5_t boxer5_clubt arceau_200 arceau_r",
  "10.7": "selkie_r farallon_hr farallon_x versant plai estu3_sw",
  "10.8": "coupe sorano2000 onyx grenadine16 kaminari shizuku shizuku_r quadri corsaire embrun",
  "10.9": "ravenscar mistral alcyon tarn32 isar23 gti7 gti7_m gti7_230m gti7_230 gti7_245m gti7_245 tarn7_10 tarn7_16d tarn7_20d tarn7_x tarn7_10a tarn7_16da tarn7_20da tarn7_xa tarn7_15a tarn7_15sw tarn7_20sw tarn7_gtdm tarn7_gtd gti7_265m gti7_265 gti7_290 tarn7_elec endurance clairiere pastille boxer2_30 boxer2_32 boxer2_t boxer6_c boxer6_s boxer6_sa boxer6_club boxer6_t",
  "11.0": "rallye kitsune kitsune_370 tarn28 isar321 isar343 hayama kazoku farallon farallon_a farallon_c boxer1_t boxer1_s boxer1_rs estu3_elec",
  "11.1": "tarn7_xsw gti eclair_roadster boxer7_s boxer7_sa boxer7_s2 boxer7_club boxer7_clubt",
  "11.2": "godai34 sterling boxer8_c boxer8_s boxer8_gts boxer8_ts",
  "11.3": "selkie42 riviera taxi_diesel",
  "11.4": "berlinette250 berl2_252l berl2_252v berl2_292 berl2_292v berl2_300v berl2_300 berl2_300a berl2_300s berl2_300p berl2_300c berl2_300e berl2_345 berl2_270k berl2_350k godai nordmark otarie",
  "11.5": "supercar bronco68 tribu massif tempete heritage",
  "11.6": "raiden stingray ambassade arc_perf quaranta quaranta_lm belcanto",
  "11.7": "boxer4_c boxer4_rs boxer4_t boxer4_clubt",
  "11.8": "sirio_v6 vipere eclair_sr urus",
  "12.0": "berline_l6 bramwell_s absolue iris",
  "12.1": "zephyr_r eclair_y avant_rs",
  "12.2": "muscle_v8 m4",
  "12.3": "4x4 tirreno_s plaid crotale2 crotale3 crotale4 crotale4_piste crotale5 crotale5_piste",
  "12.4": "belgrave foudre_x emissaire emissaire_elec",
  "12.5": "crotale1",
  "12.8": "maelstrom gransport",
  "12.9": "baroudeur",
  "13.3": "monolithe",
  "13.6": "ambulance",
  "15.2": "colosse",
};
/** Sans relevé sûr : même diamètre que cette voiture de gabarit et d'époque proches. */
export const EQUIVALENTS: Record<string, string> = { electrique: "clairiere", shizuku2: "shizuku3", altair: "gti", berlinette: "chamois", eclair_r2: "eclair_sr", facteur: "plai", musette: "plai", atelier: "ambulance", cantata: "quaranta", nevada: "absolue", kanade: "stingray", kanade_piste: "stingray", boxer3_c: "heritage", boxer3_rs: "heritage", boxer3_t: "heritage" };

const DIAMETRES = new Map(Object.entries(RELEVES).flatMap(([d, l]) => l.split(" ").map((id) => [id, Number(d)] as const)));
export const diametreBraquage = (id: string): number | null => DIAMETRES.get(id) ?? DIAMETRES.get(EQUIVALENTS[id] ?? "") ?? null;
/** Demi-largeur du pneu : le trottoir se touche par son flanc. */
const FLANC = 0.1;
/** Angle moyen des roues avant (rad) pour que la roue extérieure décrive ce diamètre. */
export const angleDe = (d: number, empattement: number, voie: number) => Math.atan(empattement / (Math.sqrt((d / 2 - FLANC) ** 2 - empattement ** 2) - voie / 2));
/** Diamètre entre trottoirs (m) d'une voiture dont le milieu de l'essieu arrière tourne au rayon `r`. */
export const diametreDe = (r: number, empattement: number, voie: number) => 2 * (Math.hypot(r + voie / 2, empattement) + FLANC);
