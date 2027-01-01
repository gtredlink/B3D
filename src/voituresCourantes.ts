// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Voitures courantes : celles que l'on croise tous les jours. Fiches dérivées comme celles de voituresPlus.ts ; réglages,
 * pneus, habitacles et noms sont dans les registres habituels, portraits dans portraits/courantes.ts.
 */
import type { Modele } from "./voituresPlus.ts";

const ALU = 0xb4bcc8;
const CITADINE = { tailleMax: "M", emplacements: 4, poidsMaxKg: 190 } as const;

export const COURANTES: readonly Modele[] = [
  { ref: "CITADINE", id: "mirabelle", nom: "Mirabelle 0.9", categorie: "Citadine", architecture: "3 cyl 0.9 Turbo • Traction", description: "La citadine que tout le monde a conduite un jour : ronde, souple, bonne à tout faire.",
    ch: 90, masse: 1082, L: 4.062, l: 1.731, h: 1.448, emp: 2.589, roue: 0.310, visuel: { carrosserie: "citadine", couleur: 0xb3202a, jantes: ALU }, plus: { reservoir: 45, emport: CITADINE } },
  { ref: "CITADINE", id: "pastille", nom: "Pastille 1.2", categorie: "Citadine", architecture: "3 cyl 1.2 • Traction", description: "Des rondeurs partout et des coussins dans les portes : elle ne craint ni les parkings ni les pavés.",
    ch: 82, masse: 1055, L: 3.996, l: 1.749, h: 1.474, emp: 2.54, roue: 0.312, visuel: { carrosserie: "citadine", couleur: 0xeceff2, jantes: ALU }, plus: { turbo: undefined, reservoir: 45, emport: CITADINE } },
  { ref: "CITADINE", id: "codru", nom: "Codru 0.9", categorie: "Citadine", architecture: "3 cyl 0.9 Turbo • Traction", description: "Rien de trop, tout ce qu'il faut : de la place, un grand coffre et un prix qui fait taire les moqueurs.",
    ch: 90, masse: 1030, L: 4.057, l: 1.733, h: 1.523, emp: 2.589, roue: 0.31, visuel: { carrosserie: "citadine", couleur: 0x274f9e, jantes: ALU }, plus: { reservoir: 50, emport: { tailleMax: "M", emplacements: 5, poidsMaxKg: 230 } } },
  { ref: "GTI", id: "estuaire", nom: "Estuaire 1.6 D", categorie: "Compacte", architecture: "4 cyl 1.6 turbo diesel • Traction", description: "La compacte des grands rouleurs : 300 N·m dès le ralenti ou presque, et la pompe tous les mille kilomètres.",
    ch: 120, masse: 1310, L: 4.253, l: 1.804, h: 1.457, emp: 2.62, roue: 0.316, visuel: { carrosserie: "compacte", couleur: 0x8d949c, jantes: ALU }, plus: { reservoir: 53 } },
  { ref: "GTI", id: "belvedere", nom: "Belvédère 1.2", categorie: "SUV", architecture: "3 cyl 1.2 Turbo • Traction", description: "Une citadine montée sur échasses, trois griffes dans les phares et le coffre des vacances.",
    ch: 130, masse: 1267, L: 4.300, l: 1.770, h: 1.530, emp: 2.605, roue: 0.340, visuel: { carrosserie: "suv", couleur: 0x1f5fd0, jantes: ALU }, plus: { reservoir: 44, emport: { tailleMax: "L", emplacements: 6, poidsMaxKg: 300 } } },
  { ref: "GTI", id: "versant", nom: "Versant 1.5 D", categorie: "SUV", architecture: "4 cyl 1.5 turbo diesel • Traction", description: "SUV familial au capot haut et plat : 300 N·m de couple à bas régime, pavillon noir et trois griffes rouges à l'arrière.",
    ch: 130, masse: 1417, L: 4.447, l: 1.841, h: 1.624, emp: 2.675, roue: 0.352, visuel: { carrosserie: "suv", couleur: 0x3b6e8c, jantes: ALU }, plus: { reservoir: 53, emport: { tailleMax: "L", emplacements: 6, poidsMaxKg: 340 } } },
  { ref: "GTI", id: "plai", nom: "Plai 1.5 D", categorie: "SUV", architecture: "4 cyl 1.5 turbo diesel • Traction", description: "Baroudeur franc du collier : sabots gris, barres de toit, moteur diesel coupleux et suspension conciliante sur les chemins.",
    ch: 115, masse: 1320, L: 4.341, l: 1.804, h: 1.650, emp: 2.673, roue: 0.345, visuel: { carrosserie: "suv", couleur: 0xb85826, jantes: ALU }, plus: { reservoir: 50, adherenceTerre: 0.92, emport: { tailleMax: "L", emplacements: 6, poidsMaxKg: 320 } } },
  { ref: "CITADINE", id: "biglia", nom: "Biglia 1.2", categorie: "Citadine", architecture: "4 cyl 1.2 • Traction", description: "Petit galet rétro venu d'Italie : yeux ronds, moustache chromée, bandeau peint dans l'habitacle et 1.2 atmosphérique indestructible.",
    ch: 69, masse: 865, L: 3.546, l: 1.627, h: 1.488, emp: 2.300, roue: 0.292, visuel: { carrosserie: "citadine", couleur: 0xebe8dc, jantes: ALU }, plus: { turbo: undefined, reservoir: 35, ralenti: 800, zoneRouge: 6000, rupteur: 6300, passagers: 3, emport: { tailleMax: "M", emplacements: 2, poidsMaxKg: 90 } } },
  { ref: "CITADINE", id: "rainette", nom: "Rainette 1.2", categorie: "Citadine", architecture: "4 cyl 1.2 • Traction", description: "Mini monovolume de 1993 au regard de grenouille : gros phares ronds, pare-chocs gris bruts, compteur numérique au centre et banquette coulissante.",
    ch: 55, masse: 790, L: 3.433, l: 1.630, h: 1.423, emp: 2.347, roue: 0.267, visuel: { carrosserie: "citadine", couleur: 0x459e72, jantes: 0xc2c7ce }, plus: { turbo: undefined, reservoir: 40, ralenti: 800, zoneRouge: 5600, rupteur: 6000, passagers: 3, emport: { tailleMax: "M", emplacements: 3, poidsMaxKg: 140 } } },
  { ref: "CITADINE", id: "noisette", nom: "Noisette 1.0", categorie: "Citadine", architecture: "3 cyl 1.0 • Traction", description: "Micro-citadine cinq portes aux roues placées aux quatre coins : regard rond, large bouche noire et hayon entièrement vitré.",
    ch: 68, masse: 805, L: 3.435, l: 1.630, h: 1.470, emp: 2.340, roue: 0.279, visuel: { carrosserie: "citadine", couleur: 0xc9262e, jantes: 0xc6cbd2 }, plus: { turbo: undefined, reservoir: 35, ralenti: 850, zoneRouge: 6200, rupteur: 6500, passagers: 3, emport: { tailleMax: "M", emplacements: 2, poidsMaxKg: 100 } } },
];
