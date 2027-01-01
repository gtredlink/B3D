// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Coupés à moteur arrière, une famille par génération (familles.ts) : fiches dérivées comme celles de voituresPlus.ts ;
 * réglages, pneus, habitacles et noms sont dans les registres habituels, portraits dans portraits/pfalzer.ts.
 */
import type { Modele } from "./voituresPlus.ts";
import type { FicheVoiture } from "./voitures.ts";

type Courbe = FicheVoiture["couple"];
/** Quatre places dont deux d'appoint, petit coffre sous le capot avant. */
const COFFRE = { tailleMax: "M", emplacements: 2, poidsMaxKg: 60 } as const;
const ALU = 0xc3c8ce, ANTHRACITE = 0x3a3e46;
const n1 = (x: number) => Math.round(x * 10) / 10;

/** Atmosphérique : couple et puissance maximaux aux régimes de la fiche d'usine, reste de la courbe déduit. */
const atmo = (ch: number, trCh: number, nm: number, trNm: number, rupteur: number): Courbe => {
  const nP = (ch * 7023.5) / trCh, mi = (trNm + trCh) / 2;
  return [[0, n1(nm * 0.36)], [1000, n1(nm * 0.62)], [2000, n1(nm * 0.80)], [Math.round(trNm * 0.7), n1(nm * 0.92)], [trNm, nm], [Math.round(mi), n1((nm + nP) / 2 + (nm - nP) * 0.1)], [trCh, n1(nP)], [rupteur, n1((nP * trCh / rupteur) * 0.95)], [rupteur + 250, n1(nP * 0.55)]];
};
/** Turbo : couple plein de `de` à `a`, puis puissance qui monte jusqu'à son régime. */
const souffle = (ch: number, trCh: number, nm: number, de: number, a: number, rupteur: number): Courbe => {
  const nP = (ch * 7023.5) / trCh;
  return [[0, n1(nm * 0.26)], [1000, n1(nm * 0.40)], [Math.round(de * 0.75), n1(nm * 0.72)], [de, nm], [a, nm], [trCh, n1(nP)], [rupteur, n1((nP * trCh / rupteur) * 0.93)], [rupteur + 250, n1(nP * 0.5)]].filter((p, i, l) => !i || p[0] > l[i - 1][0]) as unknown as Courbe;
};

const BASE = { appuiAero: 0, passagers: 3, emport: COFFRE, freinMoteur: 1.1 } as const;
/* Boxer I : 2.4 et 2.7 à injection mécanique, boîte à cinq rapports. */
const B1 = { categorie: "Classique", L: 4.163, l: 1.61, h: 1.32, emp: 2.271, roue: 0.317, trainMobile: 1 } as const;
const BV5 = { rapports: [3.18, 1.834, 1.261, 0.926, 0.724], marcheArriere: 3.33, finale: 4.43, ralenti: 900, reservoir: 62, autobloquant: 30 } as const;
/* Boxer II : pare-chocs à soufflets. III : boucliers lisses. IV : phares couchés, boîte à six rapports. */
const B2 = { categorie: "Classique", L: 4.291, l: 1.652, h: 1.31, emp: 2.272, roue: 0.317, trainMobile: 1 } as const;
const B3 = { categorie: "Sportive", L: 4.25, l: 1.652, h: 1.31, emp: 2.272, roue: 0.318, trainMobile: 0.95 } as const;
const B4 = { categorie: "Sportive", L: 4.245, l: 1.735, h: 1.30, emp: 2.272, roue: 0.320, trainMobile: 0.85 } as const;
const BV6 = { rapports: [3.818, 2.15, 1.56, 1.242, 1.024, 0.820], marcheArriere: 2.86, finale: 3.444, ralenti: 850, reservoir: 73, autobloquant: 45 } as const;
/* Boxer V et VI : à eau, boîte manuelle à six rapports. VII : sept rapports. VIII : double embrayage à huit rapports. */
const B5 = { categorie: "Sportive", L: 4.43, l: 1.765, h: 1.305, emp: 2.35, roue: 0.322, trainMobile: 0.6 } as const;
const B6 = { categorie: "Sportive", L: 4.427, l: 1.808, h: 1.31, emp: 2.35, roue: 0.328, trainMobile: 0.5 } as const;
const B7 = { categorie: "Sportive", L: 4.491, l: 1.808, h: 1.295, emp: 2.45, roue: 0.338, trainMobile: 0.35 } as const;
const B8 = { categorie: "Sportive", L: 4.519, l: 1.852, h: 1.298, emp: 2.45, roue: 0.340 } as const;
const BV6E = { rapports: [3.82, 2.20, 1.52, 1.22, 1.02, 0.84], marcheArriere: 3.55, finale: 3.44, ralenti: 800, reservoir: 64, autobloquant: 40 } as const;
const BV7 = { rapports: [3.91, 2.29, 1.55, 1.30, 1.08, 0.88, 0.71], marcheArriere: 3.55, finale: 3.44, ralenti: 800, reservoir: 64, autobloquant: 60 } as const;
const BV8 = { doubleEmbrayage: true, rapports: [4.89, 3.17, 2.15, 1.56, 1.18, 0.94, 0.76, 0.61], marcheArriere: 3.99, finale: 3.39, ralenti: 750, reservoir: 64, autobloquant: 70, turbo: { boost: 0.9, tempsReponse: 0.18, seuilRpm: 1900 }, zoneRouge: 7300, rupteur: 7500 } as const;

export const PFALZER: readonly Modele[] = [
  // --- Boxer I (1963-1973)
  { ref: "GT3_RS", id: "boxer1_t", nom: "Boxer I 2.4", ...B1, architecture: "Flat-6 2.4 à air • Propulsion", description: "Le coupé qui a tout commencé : six cylindres à plat refroidi par air derrière les roues arrière, 130 ch, chromes fins et phares droits.",
    ch: 130, masse: 1050, visuel: { carrosserie: "classique", couleur: 0xd8c9a3, jantes: ALU }, plus: { ...BASE, ...BV5, couple: atmo(130, 5600, 196, 4000, 6500), zoneRouge: 6200, rupteur: 6500 } },
  { ref: "GT3_RS", id: "boxer1_s", nom: "Boxer I 2.4 S", ...B1, architecture: "Flat-6 2.4 à air • Propulsion", description: "La version affûtée de 1972 : 190 ch à 6 500 tr/min, un six à plat qui ne vit qu'en haut du compte-tours.",
    ch: 190, masse: 1075, visuel: { carrosserie: "classique", couleur: 0xc8361c, jantes: ALU }, plus: { ...BASE, ...BV5, couple: atmo(190, 6500, 216, 5200, 7300), zoneRouge: 7200, rupteur: 7300 } },
  { ref: "GT3_RS", id: "boxer1_rs", nom: "Boxer I 2.7 Allégée", ...B1, L: 4.163, l: 1.652, architecture: "Flat-6 2.7 à air • Propulsion", description: "Tôle fine, queue de canard et bandeau de flanc : 210 ch pour moins d'une tonne, la mère de toutes les versions de piste.",
    ch: 210, masse: 975, visuel: { carrosserie: "classique", couleur: 0xf0efe8, jantes: 0xb5121b }, plus: { ...BASE, ...BV5, couple: atmo(210, 6300, 255, 5100, 7300), zoneRouge: 7200, rupteur: 7300, passagers: 1 } },
  // --- Boxer II (1974-1989)
  { ref: "GT3_RS", id: "boxer2_30", nom: "Boxer II 3.0", ...B2, architecture: "Flat-6 3.0 à air • Propulsion", description: "Pare-chocs à soufflets, bandeau rouge et 204 ch increvables : celle que l'on garde trente ans.",
    ch: 204, masse: 1160, visuel: { carrosserie: "classique", couleur: 0x5b3a26, jantes: 0x8a9099 }, plus: { ...BASE, ...BV5, rapports: [3.18, 1.833, 1.261, 1.0, 0.785], finale: 3.875, couple: atmo(204, 5900, 267, 4300, 6800), zoneRouge: 6500, rupteur: 6800, reservoir: 80 } },
  { ref: "GT3_RS", id: "boxer2_32", nom: "Boxer II 3.2", ...B2, architecture: "Flat-6 3.2 à air • Propulsion", description: "Injection électronique et 231 ch : la dernière des classiques à barres de torsion.",
    ch: 231, masse: 1160, visuel: { carrosserie: "classique", couleur: 0x23365c, jantes: 0x8a9099 }, plus: { ...BASE, ...BV5, rapports: [3.18, 1.833, 1.261, 0.966, 0.763], finale: 3.875, couple: atmo(231, 5900, 284, 4800, 6700), zoneRouge: 6500, rupteur: 6700, reservoir: 80 } },
  { ref: "GT3_RS", id: "boxer2_t", nom: "Boxer II Turbo", ...B2, l: 1.775, architecture: "Flat-6 3.3 Turbo à air • Propulsion", description: "Hanches larges, queue de baleine et un seul gros turbo : rien jusqu'à 3 500 tr/min, puis tout d'un coup.",
    ch: 300, masse: 1335, visuel: { carrosserie: "classique", couleur: 0x15171b, aileron: true, jantes: 0x9aa0a8 }, plus: { ...BASE, ...BV5, rapports: [2.25, 1.304, 0.893, 0.625], finale: 4.22, turbo: { boost: 0.8, tempsReponse: 0.75, seuilRpm: 3400 }, couple: souffle(300, 5500, 430, 4000, 4200, 6800), zoneRouge: 6500, rupteur: 6800, reservoir: 80 } },
  // --- Boxer III (1989-1994)
  { ref: "GT3_RS", id: "boxer3_c", nom: "Boxer III 3.6", ...B3, architecture: "Flat-6 3.6 à air • Propulsion", description: "Silhouette de toujours, dessous tout neufs : ressorts, antiblocage, aileron qui sort tout seul et 250 ch.",
    ch: 250, masse: 1350, visuel: { carrosserie: "gt3rs", couleur: 0xb3141c, jantes: ALU }, plus: { ...BASE, ...BV5, rapports: [3.5, 2.059, 1.407, 1.086, 0.868], finale: 3.444, couple: atmo(250, 6100, 310, 4800, 6800), zoneRouge: 6700, rupteur: 6800, reservoir: 77 } },
  { ref: "GT3_RS", id: "boxer3_rs", nom: "Boxer III 3.6 Allégée", ...B3, L: 4.275, h: 1.27, architecture: "Flat-6 3.6 à air • Propulsion", description: "Plus basse, plus raide, sans sièges arrière ni confort : 260 ch, 1 230 kg et une direction qui raconte tout.",
    ch: 260, masse: 1230, visuel: { carrosserie: "gt3rs", couleur: 0xc4206a, jantes: ALU }, plus: { ...BASE, ...BV5, rapports: [3.154, 1.895, 1.407, 1.086, 0.868], finale: 3.444, couple: atmo(260, 6100, 325, 4800, 6800), zoneRouge: 6700, rupteur: 6800, reservoir: 77, passagers: 1, autobloquant: 70 } },
  { ref: "GT3_RS", id: "boxer3_t", nom: "Boxer III Turbo", ...B3, L: 4.275, l: 1.775, h: 1.29, architecture: "Flat-6 3.6 Turbo à air • Propulsion", description: "360 ch et 520 N·m d'un seul turbo sur les seules roues arrière : l'accélérateur se dose, surtout en courbe.",
    ch: 360, masse: 1470, visuel: { carrosserie: "gt3rs", couleur: 0xe0b020, aileron: true, jantes: ALU }, plus: { ...BASE, ...BV5, rapports: [3.154, 1.789, 1.269, 0.967, 0.756], finale: 3.444, turbo: { boost: 0.85, tempsReponse: 0.6, seuilRpm: 3000 }, couple: souffle(360, 5500, 520, 4200, 4400, 6800), zoneRouge: 6600, rupteur: 6800, reservoir: 92, autobloquant: 60 } },
  // --- Boxer IV (1994-1998)
  { ref: "GT3_RS", id: "boxer4_c", nom: "Boxer IV 3.6", ...B4, architecture: "Flat-6 3.6 à air • Propulsion", description: "La dernière à air : phares couchés, hanches rondes, essieu arrière multibras et 285 ch à la voix rauque.",
    ch: 285, masse: 1370, visuel: { carrosserie: "gt3rs", couleur: 0x1f5a5e, jantes: ALU }, plus: { ...BASE, ...BV6, couple: atmo(285, 6100, 340, 5250, 6800), zoneRouge: 6700, rupteur: 6800 } },
  { ref: "GT3_RS", id: "boxer4_rs", nom: "Boxer IV 3.8 Allégée", ...B4, h: 1.27, architecture: "Flat-6 3.8 à air • Propulsion", description: "3,8 litres, 300 ch et 100 kg de moins que la version de route : la plus vive des refroidies par air.",
    ch: 300, masse: 1270, visuel: { carrosserie: "gt3rs", couleur: 0xf0c419, aileron: true, jantes: ALU }, plus: { ...BASE, ...BV6, couple: atmo(300, 6500, 355, 5400, 6900), zoneRouge: 6800, rupteur: 6900, passagers: 1, autobloquant: 80 } },
  { ref: "GT3_RS", id: "boxer4_t", nom: "Boxer IV Turbo", ...B4, l: 1.795, h: 1.285, architecture: "Flat-6 3.6 biturbo à air • Intégrale", description: "Deux petits turbos au lieu d'un gros, quatre roues motrices : 408 ch enfin faciles à vivre.",
    ch: 408, masse: 1500, visuel: { carrosserie: "gt3rs", couleur: 0xb9bdc2, aileron: true, jantes: ALU }, plus: { ...BASE, ...BV6, rapports: [3.818, 2.15, 1.56, 1.212, 0.973, 0.75], finale: 3.444, transmission: "integrale", turbo: { boost: 0.8, tempsReponse: 0.38, seuilRpm: 2700 }, couple: souffle(408, 5750, 540, 4500, 4600, 6800), zoneRouge: 6600, rupteur: 6800 } },
  { ref: "GT3_RS", id: "boxer4_clubt", nom: "Boxer IV Club Turbo", ...B4, L: 4.245, l: 1.855, h: 1.27, architecture: "Flat-6 3.6 biturbo à air • Propulsion", description: "Le biturbo de 430 ch, deux roues motrices, ailes boulonnées et aileron à écopes : une voiture de course immatriculée.",
    ch: 430, masse: 1290, visuel: { carrosserie: "gt3rs", couleur: 0xeef0ee, aileron: true, jantes: ALU }, plus: { ...BASE, ...BV6, rapports: [3.154, 2.0, 1.44, 1.133, 0.941, 0.75], finale: 3.444, appuiAero: 0.4, turbo: { boost: 0.9, tempsReponse: 0.38, seuilRpm: 2700 }, couple: souffle(430, 5750, 540, 4500, 4700, 6900), zoneRouge: 6700, rupteur: 6900, passagers: 1, autobloquant: 100 } },
  // --- Boxer V (1997-2006)
  { ref: "GT3_RS", id: "boxer5_c", nom: "Boxer V 3.4", ...B5, architecture: "Flat-6 3.4 Atmo • Propulsion", description: "La révolution : le six à plat passe à l'eau, l'optique coule vers le bouclier et la voiture devient facile. 300 ch, et la plus abordable de la lignée.",
    ch: 300, masse: 1320, visuel: { carrosserie: "gt3rs", couleur: 0x2b4a86, jantes: ALU }, plus: { ...BASE, ...BV6E, couple: atmo(300, 6800, 350, 4600, 7300), zoneRouge: 7200, rupteur: 7300 } },
  { ref: "GT3_RS", id: "boxer5_club", nom: "Boxer V Club 3.6", ...B5, L: 4.435, l: 1.77, h: 1.275, emp: 2.355, architecture: "Flat-6 3.6 Atmo • Propulsion", description: "Moteur dérivé de l'endurance, 381 ch à 7 400 tr/min, aucune aide sinon l'antiblocage : une école de pilotage.",
    ch: 381, masse: 1380, visuel: { carrosserie: "gt3rs", couleur: 0xe9eaea, aileron: true, jantes: ALU }, plus: { ...BASE, ...BV6E, rapports: [3.82, 2.15, 1.56, 1.21, 1.0, 0.85], couple: atmo(381, 7400, 385, 5000, 8200), zoneRouge: 8100, rupteur: 8200, passagers: 1, appuiAero: 0.5, reservoir: 89, autobloquant: 90 } },
  { ref: "GT3_RS", id: "boxer5_t", nom: "Boxer V Turbo", ...B5, L: 4.435, l: 1.83, h: 1.295, architecture: "Flat-6 3.6 biturbo • Intégrale", description: "420 ch, 560 N·m et quatre roues motrices : prises d'air sur les hanches, petit aileron double et des reprises de moto.",
    ch: 420, masse: 1540, visuel: { carrosserie: "gt3rs", couleur: 0x4a4e54, aileron: true, jantes: ALU }, plus: { ...BASE, ...BV6E, rapports: [3.82, 2.05, 1.41, 1.12, 0.92, 0.75], transmission: "integrale", turbo: { boost: 0.8, tempsReponse: 0.32, seuilRpm: 2400 }, couple: souffle(420, 6000, 560, 2700, 4600, 6750), zoneRouge: 6600, rupteur: 6750 } },
  { ref: "GT3_RS", id: "boxer5_clubt", nom: "Boxer V Club Turbo", ...B5, L: 4.45, l: 1.83, h: 1.275, emp: 2.355, architecture: "Flat-6 3.6 biturbo • Propulsion", description: "Le moteur de la Turbo poussé à 462 ch, l'avant qui ne tire plus et pas d'antipatinage : elle s'est fait un surnom.",
    ch: 462, masse: 1440, visuel: { carrosserie: "gt3rs", couleur: 0xb9bdc2, aileron: true, jantes: ALU }, plus: { ...BASE, ...BV6E, rapports: [3.82, 2.05, 1.41, 1.12, 0.92, 0.75], turbo: { boost: 0.95, tempsReponse: 0.34, seuilRpm: 2700 }, couple: souffle(462, 5700, 620, 3500, 4500, 6750), zoneRouge: 6600, rupteur: 6750, passagers: 1, appuiAero: 0.5, reservoir: 89, autobloquant: 110 } },
  // --- Boxer VI (2004-2012)
  { ref: "GT3_RS", id: "boxer6_c", nom: "Boxer VI 3.6", ...B6, architecture: "Flat-6 3.6 Atmo • Propulsion", description: "Les phares ronds reviennent, la taille se marque : 325 ch et un équilibre que beaucoup préfèrent encore.",
    ch: 325, masse: 1395, visuel: { carrosserie: "gt3rs", couleur: 0xb9bdc2, jantes: ALU }, plus: { ...BASE, ...BV6E, rapports: [3.91, 2.32, 1.56, 1.28, 1.08, 0.88], couple: atmo(325, 6800, 370, 4250, 7300), zoneRouge: 7200, rupteur: 7300 } },
  { ref: "GT3_RS", id: "boxer6_s", nom: "Boxer VI 3.8 S", ...B6, h: 1.30, architecture: "Flat-6 3.8 Atmo • Propulsion", description: "3,8 litres et 355 ch, boîte manuelle courte : la sportive à vivre tous les jours.",
    ch: 355, masse: 1420, visuel: { carrosserie: "gt3rs", couleur: 0x22344f, jantes: 0x8a9099 }, plus: { ...BASE, ...BV6E, rapports: [3.91, 2.32, 1.61, 1.28, 1.08, 0.88], couple: atmo(355, 6600, 400, 4600, 7300), zoneRouge: 7200, rupteur: 7300 } },
  { ref: "GT3_RS", id: "boxer6_sa", nom: "Boxer VI 3.8 S injection directe", ...B6, L: 4.435, h: 1.30, architecture: "Flat-6 3.8 Atmo • Propulsion", description: "L'injection directe porte le 3.8 à 385 ch et la première double embrayage arrive : sept rapports, aucun temps mort.",
    ch: 385, masse: 1455, visuel: { carrosserie: "gt3rs", couleur: 0xf2f3f0, jantes: ANTHRACITE }, plus: { ...BASE, ...BV6E, doubleEmbrayage: true, rapports: [3.91, 2.29, 1.65, 1.30, 1.08, 0.88, 0.62], couple: atmo(385, 6500, 420, 4400, 7500), zoneRouge: 7300, rupteur: 7500 } },
  { ref: "GT3_RS", id: "boxer6_club", nom: "Boxer VI Club 3.6", ...B6, h: 1.28, emp: 2.355, architecture: "Flat-6 3.6 Atmo • Propulsion", description: "415 ch à 7 600 tr/min, échappement central et aileron fixe : la route pour aller au circuit, le circuit pour s'amuser.",
    ch: 415, masse: 1395, visuel: { carrosserie: "gt3rs", couleur: 0xe06a1c, aileron: true, jantes: 0x1b1d21 }, plus: { ...BASE, ...BV6E, rapports: [3.82, 2.26, 1.64, 1.29, 1.06, 0.92], couple: atmo(415, 7600, 405, 5500, 8400), zoneRouge: 8200, rupteur: 8400, passagers: 1, appuiAero: 0.6, reservoir: 90, autobloquant: 100 } },
  { ref: "GT3_RS", id: "boxer6_t", nom: "Boxer VI Turbo", ...B6, L: 4.45, l: 1.852, h: 1.30, architecture: "Flat-6 3.6 biturbo • Intégrale", description: "Turbos à géométrie variable : 620 N·m dès 1 950 tr/min, 480 ch et quatre roues motrices qui n'en perdent rien.",
    ch: 480, masse: 1585, visuel: { carrosserie: "gt3rs", couleur: 0x15171b, aileron: true, jantes: 0xb9bfc7 }, plus: { ...BASE, ...BV6E, rapports: [3.82, 2.14, 1.48, 1.18, 0.97, 0.79], finale: 3.33, transmission: "integrale", turbo: { boost: 0.9, tempsReponse: 0.22, seuilRpm: 1900 }, couple: souffle(480, 6000, 620, 1950, 5000, 6750), zoneRouge: 6600, rupteur: 6750 } },
  // --- Boxer VII (2011-2019)
  { ref: "GT3_RS", id: "boxer7_s", nom: "Boxer VII 3.8 S", ...B7, architecture: "Flat-6 3.8 Atmo • Propulsion", description: "Plus longue, plus large, plus stable : 400 ch atmosphériques et une boîte manuelle à sept rapports.",
    ch: 400, masse: 1470, visuel: { carrosserie: "gt3rs", couleur: 0xb4121b, jantes: ALU }, plus: { ...BASE, ...BV7, couple: atmo(400, 7400, 440, 5600, 7800), zoneRouge: 7600, rupteur: 7800 } },
  { ref: "GT3_RS", id: "boxer7_sa", nom: "Boxer VII 3.8 S", ...B7, architecture: "Flat-6 3.8 Atmo • Propulsion", description: "Le même 3.8 de 400 ch avec la double embrayage à sept rapports : le dernier atmosphérique de la version de route.",
    ch: 400, masse: 1490, visuel: { carrosserie: "gt3rs", couleur: 0xd5d8da, jantes: ALU }, plus: { ...BASE, ...BV7, doubleEmbrayage: true, rapports: [3.91, 2.29, 1.65, 1.30, 1.08, 0.88, 0.62], couple: atmo(400, 7400, 440, 5600, 7800), zoneRouge: 7600, rupteur: 7800 } },
  { ref: "GT3_RS", id: "boxer7_s2", nom: "Boxer VII 3.0 S biturbo", ...B7, L: 4.499, h: 1.296, architecture: "Flat-6 3.0 biturbo • Propulsion", description: "La petite cylindrée suralimentée : 420 ch, 500 N·m dès 1 700 tr/min, feux à quatre points.",
    ch: 420, masse: 1535, visuel: { carrosserie: "gt3rs", couleur: 0xe8b820, jantes: ANTHRACITE }, plus: { ...BASE, ...BV7, doubleEmbrayage: true, rapports: [3.91, 2.29, 1.58, 1.18, 0.94, 0.79, 0.62], finale: 3.59, turbo: { boost: 0.85, tempsReponse: 0.18, seuilRpm: 1700 }, couple: souffle(420, 6500, 500, 1700, 5000, 7500), zoneRouge: 7300, rupteur: 7500 } },
  { ref: "GT3_RS", id: "boxer7_club", nom: "Boxer VII Club 4.0", ...B7, L: 4.562, l: 1.852, h: 1.271, emp: 2.457, roue: 0.340, architecture: "Flat-6 4.0 Atmo • Propulsion", description: "500 ch à 8 250 tr/min, zone rouge à 9 000 : un moteur de course avec une carte grise.",
    ch: 500, masse: 1430, visuel: { carrosserie: "gt3rs", couleur: 0x1b4f9c, aileron: true, jantes: 0x1b1d21 }, plus: { ...BASE, ...BV7, doubleEmbrayage: true, rapports: [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84], finale: 3.76, couple: atmo(500, 8250, 460, 6250, 9000), zoneRouge: 8800, rupteur: 9000, passagers: 1, appuiAero: 0.9, autobloquant: 120 } },
  { ref: "GT3_RS", id: "boxer7_clubt", nom: "Boxer VII Club Turbo", ...B7, L: 4.549, l: 1.88, h: 1.297, emp: 2.453, roue: 0.342, architecture: "Flat-6 3.8 biturbo • Propulsion", description: "700 ch sur les seules roues arrière, écopes partout et appui de voiture de course : la plus brutale de toutes.",
    ch: 700, masse: 1470, visuel: { carrosserie: "gt3rs", couleur: 0xc3c6c9, aileron: true, jantes: 0xb39a6a }, plus: { ...BASE, ...BV7, doubleEmbrayage: true, rapports: [3.91, 2.29, 1.58, 1.18, 0.94, 0.79, 0.67], finale: 3.40, turbo: { boost: 1.1, tempsReponse: 0.22, seuilRpm: 2400 }, couple: souffle(700, 7000, 750, 2500, 4500, 7200), zoneRouge: 7100, rupteur: 7200, passagers: 1, appuiAero: 1.6, autobloquant: 130 } },
  // --- Boxer VIII (depuis 2019) ; la Piste 4.0 et la Biturbo hybride sont dans voitures.ts et voituresPlus.ts
  { ref: "GT3_RS", id: "boxer8_c", nom: "Boxer VIII 3.0", ...B8, architecture: "Flat-6 3.0 biturbo • Propulsion", description: "Ruban rouge d'une hanche à l'autre, écrans dans la planche et 385 ch : la version d'entrée n'a plus rien d'une entrée de gamme.",
    ch: 385, masse: 1505, visuel: { carrosserie: "gt3rs", couleur: 0x6f7378, jantes: ALU }, plus: { ...BASE, ...BV8, couple: souffle(385, 6500, 450, 1950, 5000, 7500) } },
  { ref: "GT3_RS", id: "boxer8_s", nom: "Boxer VIII 3.0 S", ...B8, h: 1.30, architecture: "Flat-6 3.0 biturbo • Propulsion", description: "450 ch, 530 N·m et une boîte à huit rapports : trois secondes et demie suffisent pour atteindre cent.",
    ch: 450, masse: 1515, visuel: { carrosserie: "gt3rs", couleur: 0x1d5fa8, jantes: ALU }, plus: { ...BASE, ...BV8, couple: souffle(450, 6500, 530, 2300, 5000, 7500) } },
  { ref: "GT3_RS", id: "boxer8_gts", nom: "Boxer VIII 3.0 GT", ...B8, L: 4.533, h: 1.301, architecture: "Flat-6 3.0 biturbo • Propulsion", description: "480 ch, châssis abaissé, jantes et bouclier noirs : la version de route la plus affûtée.",
    ch: 480, masse: 1525, visuel: { carrosserie: "gt3rs", couleur: 0xb4121b, jantes: 0x1b1d21 }, plus: { ...BASE, ...BV8, couple: souffle(480, 6500, 570, 2300, 5000, 7500) } },
  { ref: "GT3_RS", id: "boxer8_club", nom: "Boxer VIII Club 4.0", ...B8, L: 4.573, h: 1.279, emp: 2.457, roue: 0.345, architecture: "Flat-6 4.0 Atmo • Propulsion", description: "510 ch atmosphériques, double triangulation avant et aileron suspendu par le dessus : elle tourne à 9 000 tr/min.",
    ch: 510, masse: 1435, visuel: { carrosserie: "gt3rs", couleur: 0x6fa8c9, aileron: true, jantes: 0x1b1d21 }, plus: { ...BASE, ...BV7, doubleEmbrayage: true, rapports: [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84], finale: 3.90, couple: atmo(510, 8400, 470, 6100, 9000), zoneRouge: 8800, rupteur: 9000, passagers: 1, appuiAero: 1.2, autobloquant: 130 } },
  { ref: "GT3_RS", id: "boxer8_ts", nom: "Boxer VIII Turbo", ...B8, L: 4.535, l: 1.90, h: 1.303, roue: 0.345, architecture: "Flat-6 3.8 biturbo • Intégrale", description: "650 ch et 800 N·m aux quatre roues : de l'arrêt à cent en moins de trois secondes, sans effort apparent.",
    ch: 650, masse: 1640, visuel: { carrosserie: "gt3rs", couleur: 0x39424e, aileron: true, jantes: ANTHRACITE }, plus: { ...BASE, ...BV8, transmission: "integrale", appuiAero: 0.6, turbo: { boost: 1.0, tempsReponse: 0.18, seuilRpm: 2200 }, couple: souffle(650, 6750, 800, 2500, 4000, 7200), zoneRouge: 7000, rupteur: 7200 } },
];
