/**
 * Voitures courantes : celles que l'on croise tous les jours. Fiches dérivées comme celles de voituresPlus.ts ; réglages,
 * pneus, habitacles et noms sont dans les registres habituels, portraits dans portraits/courantes.ts.
 */
import type { Modele } from "./voituresPlus.ts";

const ALU = 0xb4bcc8;
const CITADINE = { tailleMax: "M", emplacements: 4, poidsMaxKg: 190 } as const;

export const COURANTES: readonly Modele[] = [
  { ref: "CITADINE", id: "mirabelle", nom: "Mirabelle 0.9", categorie: "Citadine", architecture: "3 cyl 0.9 Turbo • Traction", description: "La citadine que tout le monde a conduite un jour : ronde, souple, bonne à tout faire.",
    ch: 90, masse: 1082, L: 4.062, l: 1.731, h: 1.448, emp: 2.589, roue: 0.302, visuel: { carrosserie: "citadine", couleur: 0xb3202a, jantes: ALU }, plus: { reservoir: 45, emport: CITADINE } },
  { ref: "CITADINE", id: "pastille", nom: "Pastille 1.2", categorie: "Citadine", architecture: "3 cyl 1.2 • Traction", description: "Des rondeurs partout et des coussins dans les portes : elle ne craint ni les parkings ni les pavés.",
    ch: 82, masse: 1055, L: 3.996, l: 1.749, h: 1.474, emp: 2.54, roue: 0.312, visuel: { carrosserie: "citadine", couleur: 0xeceff2, jantes: ALU }, plus: { turbo: undefined, reservoir: 45, emport: CITADINE } },
  { ref: "CITADINE", id: "codru", nom: "Codru 0.9", categorie: "Citadine", architecture: "3 cyl 0.9 Turbo • Traction", description: "Rien de trop, tout ce qu'il faut : de la place, un grand coffre et un prix qui fait taire les moqueurs.",
    ch: 90, masse: 1030, L: 4.057, l: 1.733, h: 1.523, emp: 2.589, roue: 0.31, visuel: { carrosserie: "citadine", couleur: 0x274f9e, jantes: ALU }, plus: { reservoir: 50, emport: { tailleMax: "M", emplacements: 5, poidsMaxKg: 230 } } },
  { ref: "GTI", id: "estuaire", nom: "Estuaire 1.6 D", categorie: "Compacte", architecture: "4 cyl 1.6 turbo diesel • Traction", description: "La compacte des grands rouleurs : 300 N·m dès le ralenti ou presque, et la pompe tous les mille kilomètres.",
    ch: 120, masse: 1310, L: 4.253, l: 1.804, h: 1.457, emp: 2.62, roue: 0.316, visuel: { carrosserie: "compacte", couleur: 0x8d949c, jantes: ALU }, plus: { reservoir: 53 } },
  { ref: "GTI", id: "belvedere", nom: "Belvédère 1.2", categorie: "SUV", architecture: "3 cyl 1.2 Turbo • Traction", description: "Une citadine montée sur échasses, trois griffes dans les phares et le coffre des vacances.",
    ch: 130, masse: 1267, L: 4.300, l: 1.770, h: 1.530, emp: 2.605, roue: 0.340, visuel: { carrosserie: "suv", couleur: 0x1f5fd0, jantes: ALU }, plus: { reservoir: 44, emport: { tailleMax: "L", emplacements: 6, poidsMaxKg: 300 } } },
];
