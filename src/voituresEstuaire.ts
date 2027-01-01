// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Compactes Pontvallier Estuaire (deux générations) et coupé Arceau : fiches dérivées comme celles de voituresPlus.ts ;
 * calage dans voituresReglages.ts, choix de version dans familles.ts, portraits dans portraits/estuaire.ts.
 */
import type { Modele } from "./voituresPlus.ts";

const ALU = 0xc3c8ce, ANTHRACITE = 0x3a3e46, NOIR = 0x17181b;
const COMPACTE = { tailleMax: "M", emplacements: 4, poidsMaxKg: 180 } as const, BREAK = { tailleMax: "L", emplacements: 7, poidsMaxKg: 360 } as const;
const COUPE_2 = { tailleMax: "M", emplacements: 3, poidsMaxKg: 110 } as const;
type Ligne = Omit<Modele, "ref" | "categorie" | "architecture" | "visuel"> & { couleur: number; jantes: number; signature: NonNullable<Modele["visuel"]["signature"]>; archi: string; ref?: Modele["ref"]; categorie?: string };
const fiche = ({ couleur, jantes, signature, archi, ref = "GTI", categorie = "Compacte", ...m }: Ligne): Modele =>
  ({ ref, categorie, architecture: `${archi} • Traction`, ...m, visuel: { carrosserie: signature === "arceau" ? "coupe" : "compacte", couleur, jantes, signature } });

/** Deuxième génération : cotes de la cinq portes, puis du break (31 cm et 11 cm d'empattement de plus). */
const C5 = { L: 4.253, l: 1.804, h: 1.457, emp: 2.62 }, SPORT = { L: 4.253, l: 1.804, h: 1.446, emp: 2.62 }, SW = { L: 4.585, l: 1.804, h: 1.461, emp: 2.73 };
/** Troisième génération, cinq portes et break. */
const N5 = { L: 4.367, l: 1.852, h: 1.441, emp: 2.675 }, NSW = { L: 4.636, l: 1.852, h: 1.444, emp: 2.732 };
/** Moteur des sportives : 1.6 turbo, plein couple de 1 900 à 5 000 tr/min, boîte manuelle et étriers d'origine. */
const sportif = { turbo: { boost: 1.1, tempsReponse: 0.3, seuilRpm: 1900 }, ralenti: 850, zoneRouge: 6500, rupteur: 6800, reservoir: 53, voie: 1.57, emport: COMPACTE,
  rapports: [3.54, 1.92, 1.32, 0.98, 0.82, 0.68], finale: 4.1 } as const;
/** Hybrides rechargeables : 1.6 turbo, moteur électrique avant, batterie de 12,4 kWh, boîte automatique à huit rapports. */
const rechargeable = (thermiqueKW: number) => ({ rapports: [3.36, 2.2, 1.49, 1.08, 0.82, 0.68, 0.6, 0.55], finale: 3.5, reservoir: 40, voie: 1.565, ralenti: 850, zoneRouge: 6000, rupteur: 6500, consoSpecifique: 235, emport: { tailleMax: "M", emplacements: 3, poidsMaxKg: 150 } as const,
  hybride: { kW: 81, thermiqueKW, coupleNm: 360, reduction: 7, batterieWh: 12_400, batterieKW: 70, seuilVe: 135, boutonVe: 140,
    prise: { kW: 81, recupKW: 50, appelKW: 32, reserve: 0.2, reprise: 0.26, jusqua: 0.8, chargeKW: 16, tamponWh: 910 } } });

export const ESTUAIRE: readonly Modele[] = [
  // --- Deuxième génération
  fiche({ id: "estu2_12", signature: "estu2", archi: "3 cyl 1.2 Turbo", nom: "Estuaire 1.2 Turbo", description: "La compacte de tous les jours à sa sortie : un trois cylindres de 130 ch, boîte manuelle et un petit volant sous les compteurs.",
    ch: 130, masse: 1165, ...C5, roue: 0.316, couleur: 0x274f9e, jantes: ALU, plus: { reservoir: 53, emport: COMPACTE, prix: 23_500 } }),
  fiche({ id: "estu2_12a", signature: "estu2", archi: "3 cyl 1.2 Turbo", nom: "Estuaire 1.2 Turbo auto", description: "Le même trois cylindres après restylage, avec la boîte automatique à huit rapports et la calandre élargie.",
    ch: 130, masse: 1245, ...C5, roue: 0.317, couleur: 0xeceff2, jantes: ALU, plus: { reservoir: 53, emport: COMPACTE, prix: 28_600 } }),
  fiche({ id: "estu2_15d", signature: "estu2", archi: "4 cyl 1.5 Turbo diesel", nom: "Estuaire 1.5 D", description: "Le diesel du restylage : 130 ch, 300 N·m, huit rapports et des pleins très espacés.",
    ch: 130, masse: 1320, ...C5, roue: 0.317, couleur: 0x55595f, jantes: ANTHRACITE, plus: { reservoir: 52, emport: COMPACTE, consoSpecifique: 248, prix: 30_900 } }),
  fiche({ id: "estu2_sw", signature: "estu2sw", archi: "4 cyl 1.5 Turbo diesel", nom: "Estuaire Break 1.5 D", description: "Le break : 33 cm de plus, 660 litres de coffre et le diesel de 130 ch en boîte automatique.",
    ch: 130, masse: 1395, ...SW, roue: 0.317, couleur: 0x8d949c, jantes: ALU, plus: { reservoir: 52, emport: BREAK, consoSpecifique: 248, prix: 32_100 } }),
  fiche({ id: "estu2_thp", signature: "estu2", archi: "4 cyl 1.6 Turbo", nom: "Estuaire GT 205", description: "La finition haute à essence : 205 ch, 285 N·m, jantes de dix-huit pouces et liseré clair sur la lame.",
    ch: 205, masse: 1275, ...C5, roue: 0.318, grip: 1.02, couleur: 0x1b3a6b, jantes: ANTHRACITE, plus: { turbo: { boost: 0.9, tempsReponse: 0.3, seuilRpm: 1750 }, reservoir: 53, emport: COMPACTE, prix: 31_200 } }),
  fiche({ id: "estu2_gtd", signature: "estu2", archi: "4 cyl 2.0 Turbo diesel", nom: "Estuaire GT D 180", description: "La grande routière : 2.0 diesel de 180 ch, 400 N·m et boîte automatique à six rapports, sous la tenue de la finition haute.",
    ch: 180, masse: 1395, ...C5, roue: 0.318, couleur: 0xf2f3f0, jantes: ANTHRACITE, plus: { reservoir: 53, emport: COMPACTE, consoSpecifique: 228, prix: 34_800 } }),
  fiche({ id: "estu2_s250", signature: "estu2", archi: "4 cyl 1.6 Turbo", nom: "Estuaire Sport 250", description: "La sportive d'accès : 250 ch pour moins de 1 200 kg, jantes de dix-huit pouces, liseré rouge et deux sorties d'échappement.",
    ch: 250, masse: 1185, ...SPORT, roue: 0.318, grip: 1.07, trainMobile: 0.4, chassis: { ressorts: 1.5, barres: [1.6, 1.9], baisse: 0.006 }, couleur: 0xeceff2, jantes: ANTHRACITE, plus: { ...sportif, prix: 34_200 } }),
  fiche({ id: "estu2_s270", signature: "estu2", archi: "4 cyl 1.6 Turbo", nom: "Estuaire Sport 270", description: "La vraie affûtée : 270 ch et 330 N·m pour 1 205 kg, autobloquant, grands disques de 380 mm, jantes de dix-neuf pouces et caisse abaissée. Elle se peint aussi en deux teintes.",
    ch: 270, masse: 1205, ...SPORT, roue: 0.324, grip: 1.11, trainMobile: 0.5, chassis: { ressorts: 1.8, barres: [1.9, 2.4], baisse: 0.011 }, couleur: 0xb4121b, jantes: NOIR, plus: { ...sportif, autobloquant: 120, freinAvant: 2900, freinArriere: 1200, prix: 37_200 } }),
  fiche({ id: "estu2_s263", signature: "estu2", archi: "4 cyl 1.6 Turbo", nom: "Estuaire Sport 263", description: "La sportive après restylage : nouvelle calandre, feux à trois griffes, 263 ch et le même châssis à autobloquant.",
    ch: 263, masse: 1210, ...SPORT, roue: 0.324, grip: 1.11, trainMobile: 0.5, chassis: { ressorts: 1.8, barres: [1.9, 2.4], baisse: 0.011 }, couleur: 0x2559b8, jantes: NOIR, plus: { ...sportif, autobloquant: 120, freinAvant: 2900, freinArriere: 1200, prix: 38_900 } }),
  // --- Troisième génération
  fiche({ id: "estu3_12", signature: "estu3", archi: "3 cyl 1.2 Turbo", nom: "Estuaire III 1.2", description: "La nouvelle compacte : long capot, crocs de lumière et le trois cylindres de 130 ch en boîte automatique.",
    ch: 130, masse: 1290, ...N5, roue: 0.317, couleur: 0x2f6b4f, jantes: ANTHRACITE, plus: { reservoir: 52, emport: COMPACTE, prix: 33_470 } }),
  fiche({ id: "estu3_15d", signature: "estu3", archi: "4 cyl 1.5 Turbo diesel", nom: "Estuaire III 1.5 D", description: "Le diesel de 130 ch et 300 N·m, huit rapports : le choix des gros rouleurs.",
    ch: 130, masse: 1375, ...N5, roue: 0.317, couleur: 0x62666a, jantes: ALU, plus: { reservoir: 52, emport: COMPACTE, consoSpecifique: 248, prix: 35_970 } }),
  fiche({ id: "estu3_sw", signature: "estu3sw", archi: "3 cyl 1.2 Turbo", nom: "Estuaire III Break 1.2", description: "Le break de la troisième génération : 27 cm de plus et 608 litres de coffre.",
    ch: 130, masse: 1345, ...NSW, roue: 0.317, couleur: 0xeceff2, jantes: ALU, plus: { reservoir: 52, emport: BREAK, prix: 34_470 } }),
  fiche({ id: "estu3_hr180", signature: "estu3", archi: "4 cyl 1.6 Turbo hybride rechargeable", nom: "Estuaire III Rechargeable 180", description: "Branchée, elle roule une cinquantaine de kilomètres sans essence ; les deux moteurs donnent 180 ch.",
    ch: 180, masse: 1600, ...N5, roue: 0.320, couleur: 0x1b4f9c, jantes: NOIR, plus: { ...rechargeable(110), consoSpecifique: 252, prix: 42_520 } }),
  fiche({ id: "estu3_hr225", signature: "estu3", archi: "4 cyl 1.6 Turbo hybride rechargeable", nom: "Estuaire III Rechargeable 225", description: "La plus puissante de la génération : 225 ch à deux moteurs, et le silence en ville tant que la batterie tient.",
    ch: 225, masse: 1610, ...N5, roue: 0.320, couleur: 0x2a2d33, jantes: NOIR, plus: { ...rechargeable(132), prix: 47_220 } }),
  fiche({ id: "estu3_elec", ref: "VOITURE_ELEC", signature: "estu3", archi: "Électrique 156 ch", nom: "Estuaire III électrique", description: "La troisième génération sur batterie : 156 ch, 260 N·m, 51 kWh utiles et un peu moins de 400 km d'autonomie.",
    ch: 156, masse: 1685, ...N5, roue: 0.320, finale: 1.4, grip: 0.9, couleur: 0x9db7c9, jantes: ANTHRACITE, plus: { transmission: "traction", reservoir: 51, voie: 1.565, emport: COMPACTE, prix: 43_900 } }),
  // --- Coupé
  fiche({ id: "arceau_200", signature: "arceau", categorie: "Coupé", archi: "4 cyl 1.6 Turbo", nom: "Arceau 200", description: "Coupé à pavillon à double bosse et deux arceaux d'aluminium : 200 ch, boîte manuelle et quatre petites places.",
    ch: 200, masse: 1300, L: 4.29, l: 1.845, h: 1.359, emp: 2.612, roue: 0.335, grip: 1.04, couleur: 0xeceff2, jantes: ALU, plus: { turbo: { boost: 0.9, tempsReponse: 0.3, seuilRpm: 1750 }, reservoir: 55, voie: 1.58, emport: COUPE_2, prix: 33_900 } }),
  fiche({ id: "arceau_r", signature: "arceau", categorie: "Coupé", archi: "4 cyl 1.6 Turbo", nom: "Arceau Sport 270", description: "Le coupé affûté : 270 ch, autobloquant, disques de 380 mm, jantes de dix-neuf pouces, caisse abaissée et aileron fixe.",
    ch: 270, masse: 1280, L: 4.294, l: 1.845, h: 1.349, emp: 2.612, roue: 0.330, grip: 1.11, trainMobile: 0.5, chassis: { ressorts: 1.7, barres: [1.9, 2.3], baisse: 0.01 }, couleur: 0x9a1b1f, jantes: NOIR, plus: { ...sportif, reservoir: 55, voie: 1.58, emport: COUPE_2, autobloquant: 120, freinAvant: 2900, freinArriere: 1200, appuiAero: 0.18, prix: 42_900 } }),
];
