// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Électronique d'origine : antiblocage, antipatinage, antidérapage et anticabrage que porte le modèle dont la fiche s'inspire, à son millésime,
 * de série ou en option courante sur le marché européen (même règle que `regulateur.ts`). Une fiche inscrite sans aucune aide n'en a réellement pas.
 * La table ne compte que si l'aide « équipement d'origine » est cochée (niveau Réaliste) ; sinon les réglages du joueur valent pour tout le parc.
 *
 * Sources : dossiers de presse et notices des constructeurs, essais d'époque, guides d'achat (recoupés en décembre 2026). Cas partagés :
 * - `griffe19`, `mx` : antiblocage proposé seulement en fin de carrière (1990-91) ; la version visée est la première, sans rien.
 * - `grenadine16` : série limitée de 1993 vendue sans antiblocage ; une seule source d'époque le dit en option, de série en 1995.
 * - `saetta` : antiblocage en option sur la plupart des marchés, de série sur d'autres. Retenu.
 * - `groupeb` : la version de route avait un antiblocage débrayable ; rien ne l'atteste sur la voiture de rallye. Écarté.
 * - `kaminari` : antipatinage monté sur les versions biturbo d'exportation. Retenu.
 * - `heritage` : garde l'antiblocage de la voiture de 1990 qui lui sert de base, sans autre aide.
 * - `s16` : antidérapage arrivé en cours de carrière (2002-2003) ; la version de 1999 n'a que l'antiblocage.
 * - `chacal` : son antipatinage calme aussi les wheelings, sans commande séparée. Compté sans anticabrage.
 * - `gipfel990` : version rallye 115 ch sans antiblocage (contrairement au trail standard de la même année).
 * - `cigogne` : antipatinage réservé à la version à top-case. Écarté.
 * - `mono500` : pas de modèle unique ; équipement de sa petite sœur `alouette350`.
 */
export interface Electronique {
  /** Millésime du modèle visé. */
  annee: number;
  abs: boolean;
  /** Antipatinage. */
  tc: boolean;
  /** Antidérapage (voitures). */
  esp: boolean;
  /** Anticabrage (motos). */
  cabrage: boolean;
}
export const SANS_AIDE: Electronique = { annee: 0, abs: false, tc: false, esp: false, cabrage: false };
const TOUT = "abs tc esp", MOTO = "abs tc cabrage";
const lire = (t: Record<string, readonly [number, string]>): Record<string, Electronique> => Object.fromEntries(Object.entries(t).map(([id, [annee, aides]]) => {
  const a = aides.split(" "); return [id, { annee, abs: a.includes("abs"), tc: a.includes("tc"), esp: a.includes("esp"), cabrage: a.includes("cabrage") }];
}));

export const ELECTRONIQUE: { voiture: Record<string, Electronique>; moto: Record<string, Electronique> } = {
  voiture: lire({
    // Estuaire et Arceau.
    estu2_12: [2014, TOUT], estu2_12a: [2019, TOUT], estu2_15d: [2018, TOUT], estu2_sw: [2018, TOUT], estu2_thp: [2014, TOUT], estu2_gtd: [2017, TOUT], estu2_s250: [2015, TOUT], estu2_s270: [2015, TOUT], estu2_s263: [2018, TOUT], estu3_12: [2021, TOUT], estu3_15d: [2021, TOUT], estu3_sw: [2021, TOUT], estu3_hr180: [2022, TOUT], estu3_hr225: [2021, TOUT], estu3_elec: [2023, TOUT], arceau_200: [2010, TOUT], arceau_r: [2014, TOUT], 
    // Griffe II : les moteurs d'entrée de gamme n'ont pas d'antiblocage ; antidérapage sur la seule 177 ch.
    griffe2_11: [1998, ""], griffe2_14: [1998, ""], griffe2_sw14: [2002, ""], griffe2_20d: [1999, "abs"], griffe2_sw20d: [2002, "abs"], griffe2_16: [2000, "abs"], griffe2_16a: [2000, "abs"], griffe2_sw16: [2002, "abs"], griffe2_14d: [2001, "abs"], griffe2_cc16: [2001, "abs"], griffe2_cc16a: [2001, "abs"], griffe2_cc20: [2001, "abs"], griffe2_14v: [2003, "abs"], griffe2_16d: [2004, "abs"], griffe2_cc16d: [2005, "abs"], griffe2_rc: [2003, TOUT],
    // Avant l'électronique, ou volontairement sans.
    cantata: [1962, ""], chamois: [1964, ""], solvik: [1965, ""], selkie42: [1965, ""], bronco68: [1968, ""], kitsune_240: [1970, ""], berlinette: [1971, ""], tarn1800: [1982, ""], hachi: [1983, ""], fjord: [1985, ""], groupeb: [1985, ""], griffe19: [1986, ""], tarn16s: [1986, ""],
    maelstrom: [1992, ""], quaranta: [1987, ""], quaranta_lm: [1989, ""], mx: [1989, ""], musette: [1989, ""], grenadine16: [1993, ""], rainette: [1993, ""], sylphe: [1996, ""], criquet: [2008, ""],
    // Antiblocage seul, puis avec antipatinage.
    isar23: [1986, "abs"], heritage: [1990, "abs"], saetta: [1991, "abs"], tarn28: [1992, "abs"], isar321: [1996, "abs"], belcanto: [1994, "abs"], godai34: [1999, "abs"], s16: [1999, "abs"], sorano2000: [1999, "abs"], noisette: [2005, "abs"], biglia: [2007, "abs"],
    raiden: [1990, "abs tc"], kaminari: [1993, "abs tc"], abisko: [1995, "abs tc"], eclair_roadster: [2008, "abs tc"],
    isar343: [2001, TOUT], tarn32: [2002, TOUT], shizuku2: [2004, TOUT], rallye: [2008, TOUT], tirreno_s: [2008, TOUT], kitsune_370: [2009, TOUT], ravenscar: [2009, TOUT], shizuku3: [2009, TOUT], taxi_diesel: [2009, TOUT],
    // L'antidérapage est obligatoire en Europe sur les voitures neuves depuis 2014.
    luciole: [2012, TOUT], coupe: [2012, TOUT], swift: [2012, TOUT], colibri: [2012, TOUT], gti7: [2013, TOUT], tarn7_gtd: [2013, TOUT], tarn7_10: [2017, TOUT], tarn7_10a: [2017, TOUT], tarn7_elec: [2017, TOUT], tarn7_16d: [2017, TOUT], tarn7_16da: [2017, TOUT], tarn7_20d: [2017, TOUT], tarn7_20da: [2017, TOUT], tarn7_20sw: [2017, TOUT], gti7_m: [2013, TOUT], tarn7_gtdm: [2013, TOUT], gti7_230: [2014, TOUT], selkie_r: [2014, TOUT], gti7_265: [2014, TOUT], gti7_230m: [2014, TOUT], gti7_265m: [2014, TOUT], gti7_245: [2017, TOUT], gti7_290: [2017, TOUT], gti7_245m: [2017, TOUT], tarn7_x: [2017, TOUT], tarn7_xa: [2017, TOUT], tarn7_xsw: [2017, TOUT], facteur: [2013, TOUT], tribu: [2015, TOUT], brise: [2018, TOUT], brise_rf: [2018, TOUT], vipere: [2015, TOUT], kazoku: [2015, TOUT],
    massif: [2016, TOUT], ambassade: [2016, TOUT], quadri: [2016, TOUT], riviera: [2016, TOUT], absolue: [2016, TOUT], supercar: [2016, TOUT], godai: [2017, TOUT], mistral: [2017, TOUT], tarn7_15sw: [2017, TOUT], tarn7_15a: [2017, TOUT], gransport: [2017, TOUT],
    berlinette250: [2017, TOUT], berl2_252l: [2018, TOUT], berl2_252v: [2018, TOUT], berl2_292: [2019, TOUT], berl2_292v: [2021, TOUT], berl2_300v: [2022, TOUT], berl2_300: [2022, TOUT], berl2_300a: [2022, TOUT], berl2_300s: [2025, TOUT], berl2_300p: [2022, TOUT], berl2_300c: [2023, TOUT], berl2_300e: [2023, TOUT], berl2_345: [2024, TOUT], berl2_270k: [2018, "abs tc"], berl2_350k: [2022, "abs tc"], braise: [2024, TOUT], clairiere: [2024, TOUT], grelot: [2026, TOUT], genette: [2024, TOUT], lucane: [2023, TOUT], mugur: [2025, TOUT], tison: [2024, TOUT], embrun: [2025, TOUT], dorade: [2025, TOUT], otarie: [2023, TOUT], comete: [2022, TOUT], iris: [2021, TOUT], esker: [2024, TOUT], nordmark: [2024, TOUT], fleuret430: [2018, TOUT], alcyon: [2022, TOUT], mirabelle: [2012, TOUT], codru: [2012, TOUT], pastille: [2013, TOUT], estuaire: [2013, TOUT], belvedere: [2013, TOUT],
    electrique: [2017, TOUT], eclair_sr: [2017, TOUT], arc_perf: [2024, TOUT], muscle_v8: [2018, TOUT], "4x4": [2018, TOUT], sterling: [2018, TOUT], urus: [2018, TOUT], tempete: [2018, TOUT], mulet: [2018, TOUT], emissaire: [2018, TOUT], citadine: [2018, TOUT], atelier: [2018, TOUT], versant: [2018, TOUT], plai: [2018, TOUT],
    berline_l6: [2019, TOUT], avant_rs: [2019, TOUT], corsaire: [2019, TOUT], baroudeur: [2019, TOUT], yamaneko: [2019, TOUT], minato: [2019, TOUT], hayama: [2019, TOUT], ambulance: [2019, TOUT],
    gti: [2020, TOUT], libellule: [2020, TOUT], eclair_y: [2020, TOUT], puce: [2020, TOUT], emissaire_elec: [2020, TOUT], kotori: [2020, TOUT], endurance: [2020, TOUT], sirio_v6: [2020, TOUT],
    m4: [2021, TOUT], altair: [2021, TOUT], onyx: [2021, TOUT], plaid: [2021, TOUT], foudre_x: [2021, TOUT], taxi_elec: [2021, TOUT], nevada: [2021, TOUT], gt3rs: [2022, TOUT], zephyr_r: [2022, TOUT], kitsune: [2022, TOUT],
    stingray: [2022, TOUT], colosse: [2022, TOUT], shizuku: [2023, TOUT], shizuku_r: [2023, TOUT], belgrave: [2023, TOUT], monolithe: [2023, TOUT], bramwell_s: [2025, TOUT], eclair_r2: [2025, TOUT],
    farallon: [2020, TOUT], farallon_a: [2020, TOUT], farallon_hr: [2021, TOUT], farallon_x: [2020, TOUT], farallon_c: [2021, TOUT],
    crotale1: [1992, ""], crotale2: [1996, ""], crotale3: [2003, "abs"], crotale4: [2008, "abs"], crotale4_piste: [2008, "abs"], crotale5: [2013, TOUT], crotale5_piste: [2016, TOUT], kanade: [2010, TOUT], kanade_piste: [2011, TOUT],
    boxer1_t: [1972, ""], boxer1_s: [1972, ""], boxer1_rs: [1972, ""],
    boxer2_30: [1980, ""], boxer2_32: [1984, ""], boxer2_t: [1978, ""],
    boxer3_c: [1990, "abs"], boxer3_rs: [1991, "abs"], boxer3_t: [1993, "abs"],
    boxer4_c: [1995, "abs"], boxer4_rs: [1995, "abs"], boxer4_t: [1995, "abs"], boxer4_clubt: [1995, "abs"],
    boxer5_c: [1998, "abs tc"], boxer5_club: [2003, "abs"], boxer5_t: [2001, TOUT], boxer5_clubt: [2001, "abs"],
    boxer6_c: [2005, TOUT], boxer6_s: [2005, TOUT], boxer6_sa: [2009, TOUT], boxer6_club: [2007, "abs tc"], boxer6_t: [2007, TOUT],
    boxer7_s: [2012, TOUT], boxer7_sa: [2012, TOUT], boxer7_s2: [2016, TOUT], boxer7_club: [2017, TOUT], boxer7_clubt: [2018, TOUT],
    boxer8_c: [2020, TOUT], boxer8_s: [2019, TOUT], boxer8_gts: [2021, TOUT], boxer8_club: [2021, TOUT], boxer8_ts: [2020, TOUT],
    // Poids lourds : antiblocage obligatoire ; antidérapage exigé des cars, pas des autobus urbains, des tout-terrain ni des véhicules spéciaux.
    ccf: [2014, "abs"], fpt: [2014, "abs tc"], citybus: [2014, "abs tc"], carscolaire: [2014, TOUT],
    // Kart de location : pas même de freins à l'avant.
    kart390: [2015, ""], kart125: [2020, ""],
  }),
  moto: lire({
    butor500: [1932, ""], quatuor750: [1969, ""], goeland900: [1973, ""], goliath: [1985, ""], crecerelle250: [1991, ""], martinet125: [1993, ""], colibri125: [1994, ""], primadonna: [1994, ""], caravane750: [1996, ""],
    burle_rs: [1999, ""], burle_cr: [2000, ""], burle_sc: [2001, ""], burle_ss: [2003, ""], burle_mn: [2004, ""], burle_gn: [2006, ""], fauvette650: [1999, ""], nobushi600: [2002, ""], guepier600: [2003, ""], merle: [2006, ""], custom: [2007, ""], supersport600: [2008, ""], gipfel990: [2009, ""], hobereau: [2011, ""],
    // Compétition : homologation sans antiblocage.
    gerboise: [2020, ""], supermotard: [2021, "tc"],
    // Antiblocage obligatoire en Europe au-dessus de 125 cm³ depuis 2016-2017.
    daytona: [2013, "abs"], vagabonde: [2015, "abs"], coyote: [2016, "abs"], hibou: [2016, "abs"], renard390: [2017, "abs"], mono125: [2018, "abs"], grillon: [2018, "abs"], moineau: [2018, "abs"], rollier: [2018, "abs"], cigogne: [2018, "abs"],
    bouquetin: [2019, "abs"], mesange_mt18: [2018, "abs"], mesange_mt: [2021, "abs"], mesange_mt14: [2014, "abs"], mesange_mt25: [2025, "abs tc"], mesange_mt25a: [2025, "abs tc"], hirondelle: [2021, "abs"], etincelle: [2021, "abs"], hayase700: [2022, "abs"], courlis500: [2022, "abs"], sapajou125: [2018, "abs"], lutin125: [2018, "abs"], cormoran750: [1985, ""], albatros1100: [1986, ""], sterne800: [2023, "abs tc"], fulmar800: [2024, "abs tc"], tiercelet650: [2019, "abs tc"], tiercelet650_24: [2024, "abs tc"], mainate: [2024, "abs"],
    gt: [2013, "abs tc"], chamois1200: [2013, "abs tc"], roadster: [2014, "abs tc"], epervier: [2015, "abs tc"], bonneville: [2017, "abs tc"], energica: [2018, "abs tc"], trail: [2019, "abs tc"], chacal: [2019, "abs tc"], electrique: [2019, "abs tc"],
    brightway: [2019, "abs tc"], milan900: [2020, "abs tc"], fleetway: [2021, "abs tc"], luchs1200: [2021, "abs tc"], mono500: [2021, "abs tc"], alouette350: [2021, "abs tc"], nagare560: [2022, "abs tc"], mammouth: [2023, "abs tc"], libellule_400: [2023, "abs tc"], gypaete: [2017, "abs tc"],
    // Électriques : freinage combiné sans antiblocage sur la suédoise et la petite chinoise.
    klassiker: [2022, ""], shanfeng: [2020, ""], costaud: [2024, "abs"], ovale: [2023, "abs tc"], vidyut: [2025, "abs tc"], castorel: [2025, "abs tc"],
    cuiniao675r: [2025, "abs tc"], cuiniao675n: [2025, "abs tc"], cuiniao450t: [2024, "abs tc"], kongque450r: [2026, "abs tc"], kongque450rl: [2025, "abs"], kongque800: [2025, "abs tc"],
    r1_cp4: [2015, MOTO], ouragan: [2017, MOTO], panigale_v4: [2018, MOTO], mouflon: [2018, MOTO], sportive: [2019, MOTO], hyper950: [2019, MOTO], aspic: [2019, MOTO], pelerin: [2020, MOTO], grue: [2020, MOTO], loup1290: [2020, MOTO],
    autour: [2021, MOTO], bourdon: [2021, MOTO], gerfaut: [2021, MOTO], circaete: [2021, MOTO], busard: [2021, MOTO], guepard: [2023, MOTO], triple: [2024, MOTO], hayase900: [2025, MOTO],
  }),
};

/**
 * Départ canon d'origine (`departCanon.ts`), même règle : de série ou en option courante du modèle visé, à son millésime et avec sa boîte. Un doute vaut absence. Écartés ainsi :
 * - `quadri`, `zephyr_r`, `colosse`, `alcyon` : les essais disent qu'il manque ;
 * - `supercar`, `fleuret430`, `tarn7_gtd`, `farallon_hr`, `arc_perf`, `monolithe`, `kanade`, `hyper950`, `triple` : rien de sûr pour cette version précise ;
 * - `criquet` : option de course, sur une fiche sans aucune électronique ; `berl2_270k`, `berl2_350k` : voitures de course, procédure inconnue ; `eclair_r2` : pas encore vendue.
 */
const DEPART_CANON: { voiture: ReadonlySet<string>; moto: ReadonlySet<string> } = {
  voiture: new Set(("gt3rs endurance boxer6_sa boxer7_sa boxer7_s2 boxer7_club boxer7_clubt boxer8_c boxer8_s boxer8_gts boxer8_club boxer8_ts " +
    "altair avant_rs gti gti7 gti7_230 gti7_245 gti7_265 gti7_290 tarn7_xa tarn7_xsw farallon_x farallon_c m4 berline_l6 riviera " +
    "berlinette250 berl2_252l berl2_252v berl2_292 berl2_292v berl2_300v berl2_300 berl2_300a berl2_300s berl2_300p berl2_300c berl2_300e berl2_345 " +
    "tempete urus corsaire gransport sirio_v6 sterling bramwell_s belgrave absolue godai kitsune stingray " +
    "muscle_v8 vipere crotale5 crotale5_piste braise plaid foudre_x nevada").split(" ")), // muscle_v8, vipere et crotale5 : boîte manuelle
  moto: new Set("sportive r1_cp4 panigale_v4 aspic pelerin gypaete circaete ouragan busard loup1290 autour hayase900 supermotard".split(" ")),
};
export const departCanonDe = (genre: "moto" | "voiture", id: string): boolean => DEPART_CANON[genre].has(id);
export const electroniqueDe = (genre: "moto" | "voiture", id: string): Electronique => ELECTRONIQUE[genre][id] ?? SANS_AIDE;

/** Ce qui manque au modèle, en clair, pour prévenir le joueur ; vide s'il a tout. */
export function manquesDe(genre: "moto" | "voiture", e: Electronique): string {
  const m = [e.abs ? "" : "ABS", e.tc ? "" : "antipatinage", genre === "voiture" && !e.esp ? "antidérapage" : "", genre === "moto" && e.tc && !e.cabrage ? "anti-wheeling" : ""].filter(Boolean);
  return m.length ? `Non équipé : ${m.join(", ")}` : "";
}

/**
 * Cadence de l'antiblocage, en coups par seconde. Chaque roue fait quelques cycles par seconde, mais la pression y remonte
 * par petites marches et les roues ne battent pas ensemble : on entend un grelottement serré. Plus lent sur les centrales des années 80 et 90, plus encore sur un frein à air de poids lourd.
 */
export const cadenceAbs = (annee: number, masse: number): number => (masse > 7000 ? 10 : annee && annee < 2000 ? 17 : 27);
