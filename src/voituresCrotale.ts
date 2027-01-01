// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Grandes sportives à dix cylindres et long capot : cinq générations à huit litres et plus, et un coupé à moteur aigu. Fiches dérivées
 * comme celles de voituresPlus.ts ; réglages, pneus, habitacles et noms sont dans les registres habituels, portraits dans portraits/crotale.ts et kanade.ts.
 */
import type { Modele } from "./voituresPlus.ts";
import type { FicheVoiture } from "./voitures.ts";

type Courbe = FicheVoiture["couple"];
const ALU = 0xc3c8ce, NOIR_MAT = 0x1b1d21;
const n1 = (x: number) => Math.round(x * 10) / 10;

/** Atmosphérique : couple et puissance maximaux aux régimes de la fiche, le reste de la courbe s'en déduit ; `plein` : couple déjà là en bas. */
const atmo = (ch: number, trCh: number, nm: number, trNm: number, rupteur: number, plein = 0.8): Courbe => {
  const nP = (ch * 7023.5) / trCh, mi = (trNm + trCh) / 2;
  return [[0, n1(nm * 0.36)], [1000, n1(nm * (plein - 0.14))], [1500, n1(nm * plein)], [Math.round(trNm * 0.7), n1(nm * 0.94)], [trNm, nm], [Math.round(mi), n1((nm + nP) / 2 + (nm - nP) * 0.1)], [trCh, n1(nP)], [rupteur, n1((nP * trCh / rupteur) * 0.95)], [rupteur + 250, n1(nP * 0.55)]];
};

const COFFRE = { tailleMax: "M", emplacements: 2, poidsMaxKg: 45 } as const;
const BASE = { appuiAero: 0, passagers: 1, emport: COFFRE, freinMoteur: 1.15, doubleEmbrayage: false } as const;
const V10A = "V10 8.0 atmo à allumage irrégulier • Propulsion", V10B = "V10 8.3 atmo à allumage irrégulier • Propulsion", V10C = "V10 8.4 atmo à allumage irrégulier • Propulsion";
/* Six rapports, deux derniers surmultipliés : cent s'atteint dans le premier ou le deuxième, l'autoroute au ralenti. */
const BV = { rapports: [2.66, 1.78, 1.30, 1.0, 0.74, 0.50], marcheArriere: 2.90, finale: 3.07, ralenti: 700, reservoir: 72, autobloquant: 110 } as const;
const BV5G = { rapports: [2.26, 1.58, 1.19, 1.0, 0.77, 0.63], marcheArriere: 2.90, finale: 3.55, ralenti: 750, reservoir: 61, autobloquant: 120 } as const;

export const CROTALE: readonly Modele[] = [
  { ref: "MUSCLE_V8", id: "crotale1", nom: "Crotale Spider 8.0", categorie: "Sportive", architecture: V10A, trainMobile: 0.7,
    description: "1992 : un dix cylindres de camion sous un capot interminable, 400 ch, un arceau, pas de vitres et aucune aide. À doser du bout du pied.",
    ch: 406, masse: 1490, L: 4.449, l: 1.923, h: 1.118, emp: 2.444, roue: 0.333, scx: 0.82, cg: 0.44, grip: 1.0, visuel: { carrosserie: "cabriolet", couleur: 0xc4121a, jantes: ALU },
    plus: { ...BASE, ...BV, couple: atmo(406, 4600, 630, 3600, 6000, 0.84), zoneRouge: 5600, rupteur: 6000 } },
  { ref: "MUSCLE_V8", id: "crotale2", nom: "Crotale II Coupé", categorie: "Sportive", architecture: V10A, trainMobile: 0.6,
    description: "1996 : le coupé à toit à double bosse, 450 ch et deux bandes blanches sur fond bleu. Taillé pour l'endurance, toujours sans antiblocage.",
    ch: 456, masse: 1535, L: 4.488, l: 1.923, h: 1.194, emp: 2.444, roue: 0.333, scx: 0.66, cg: 0.44, grip: 1.04, visuel: { carrosserie: "coupe", couleur: 0x17358f, bandes: 0xf0f2f4, jantes: ALU },
    plus: { ...BASE, ...BV, couple: atmo(456, 5200, 664, 3700, 6000, 0.84), zoneRouge: 5700, rupteur: 6000 } },
  { ref: "MUSCLE_V8", id: "crotale3", nom: "Crotale III Spider", categorie: "Sportive", architecture: V10B, trainMobile: 0.55,
    description: "2003 : arêtes vives, capote, 8,3 litres et 500 ch. Les pots sortent sous les portes et chauffent les mollets.",
    ch: 507, masse: 1536, L: 4.460, l: 1.911, h: 1.210, emp: 2.510, roue: 0.345, scx: 0.76, cg: 0.43, grip: 1.08, visuel: { carrosserie: "cabriolet", couleur: 0xd7dadd, jantes: ALU },
    plus: { ...BASE, ...BV, couple: atmo(507, 5600, 712, 4200, 6000, 0.82), zoneRouge: 5800, rupteur: 6200 } },
  { ref: "MUSCLE_V8", id: "crotale4", nom: "Crotale IV Coupé", categorie: "Sportive", architecture: V10C, trainMobile: 0.5,
    description: "2008 : 8,4 litres, 600 ch et le toit à double bosse de retour. Le couple est partout, la troisième suffit à tout.",
    ch: 608, masse: 1569, L: 4.459, l: 1.911, h: 1.210, emp: 2.510, roue: 0.345, scx: 0.70, cg: 0.43, grip: 1.12, visuel: { carrosserie: "coupe", couleur: 0xe0661a, jantes: ALU },
    plus: { ...BASE, ...BV, couple: atmo(608, 6100, 760, 5000, 6300, 0.80), zoneRouge: 6200, rupteur: 6400 } },
  { ref: "MUSCLE_V8", id: "crotale4_piste", nom: "Crotale IV Piste", categorie: "Sportive", architecture: V10C, trainMobile: 0.4,
    description: "La version circuit immatriculée : lame avant, ailettes, grand aileron sur mâts et pneus semi-lisses. Elle colle, et elle ne pardonne rien.",
    ch: 608, masse: 1546, L: 4.470, l: 1.911, h: 1.195, emp: 2.510, roue: 0.345, scx: 0.86, cg: 0.41, grip: 1.20, visuel: { carrosserie: "coupe", couleur: 0x15171b, bandes: 0xc4121a, aileron: true, jantes: NOIR_MAT },
    plus: { ...BASE, ...BV, appuiAero: 1.1, couple: atmo(608, 6100, 760, 5000, 6300, 0.80), zoneRouge: 6200, rupteur: 6400 } },
  { ref: "MUSCLE_V8", id: "crotale5", nom: "Crotale V Coupé", categorie: "Sportive", architecture: V10C, trainMobile: 0.4,
    description: "2013 : carbone et aluminium, baquets, antipatinage enfin, 640 ch et des rapports resserrés. Toujours la plus physique des grandes sportives.",
    ch: 649, masse: 1556, L: 4.463, l: 1.941, h: 1.246, emp: 2.510, roue: 0.348, scx: 0.68, cg: 0.42, grip: 1.14, visuel: { carrosserie: "coupe", couleur: 0x8a0f16, jantes: NOIR_MAT },
    plus: { ...BASE, ...BV5G, couple: atmo(649, 6150, 814, 4950, 6400, 0.80), zoneRouge: 6200, rupteur: 6400 } },
  { ref: "MUSCLE_V8", id: "crotale5_piste", nom: "Crotale V Piste Extrême", categorie: "Sportive", architecture: V10C, trainMobile: 0.3,
    description: "645 ch, un aileron large comme la caisse, lame et diffuseur : près d'une tonne de portance inversée promise, et des records de circuit à la pelle.",
    ch: 654, masse: 1537, L: 4.500, l: 1.950, h: 1.220, emp: 2.510, roue: 0.340, scx: 1.05, cg: 0.40, grip: 1.26, visuel: { carrosserie: "coupe", couleur: 0xe6c21a, bandes: NOIR_MAT, aileron: true, jantes: NOIR_MAT },
    plus: { ...BASE, ...BV5G, appuiAero: 2.0, couple: atmo(654, 6200, 814, 5000, 6400, 0.80), zoneRouge: 6200, rupteur: 6400 } },
  { ref: "SUPERCAR", id: "kanade", nom: "Kanadé V10", categorie: "Supercar", architecture: "V10 4.8 atmo à 72° • Propulsion", trainMobile: 0.3,
    description: "Coque en carbone, boîte à l'arrière et dix cylindres qui chantent jusqu'à 9 000 tr/min, réglés comme un instrument. Trois sorties en triangle.",
    ch: 560, masse: 1560, L: 4.505, l: 1.895, h: 1.220, emp: 2.605, roue: 0.345, scx: 0.62, cg: 0.40, grip: 1.08, visuel: { carrosserie: "coupe", couleur: 0xeef1f4, aileron: true, jantes: NOIR_MAT },
    plus: { ...BASE, appuiAero: 0.5, freinMoteur: 1.0, rapports: [3.231, 2.188, 1.609, 1.233, 0.970, 0.795], marcheArriere: 3.3, finale: 3.417, ralenti: 900, reservoir: 73, autobloquant: 100,
      couple: atmo(560, 8700, 480, 6800, 9500, 0.74), zoneRouge: 9000, rupteur: 9200 } },
  { ref: "SUPERCAR", id: "kanade_piste", nom: "Kanadé V10 Circuit", categorie: "Supercar", architecture: "V10 4.8 atmo à 72° • Propulsion", trainMobile: 0.25,
    description: "La série limitée : 570 ch, lame, ailettes, grand aileron fixe, caisse abaissée et jantes en magnésium.",
    ch: 571, masse: 1520, L: 4.505, l: 1.895, h: 1.210, emp: 2.605, roue: 0.345, scx: 0.68, cg: 0.39, grip: 1.15, visuel: { carrosserie: "coupe", couleur: 0xe8691c, aileron: true, jantes: 0x2a2c30 },
    plus: { ...BASE, appuiAero: 0.9, freinMoteur: 1.0, rapports: [3.231, 2.188, 1.609, 1.233, 0.970, 0.795], marcheArriere: 3.3, finale: 3.417, ralenti: 900, reservoir: 73, autobloquant: 110,
      couple: atmo(571, 8700, 480, 6800, 9500, 0.74), zoneRouge: 9000, rupteur: 9200 } },
];
