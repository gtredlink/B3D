// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Autobus urbain et car scolaire conduisibles. Cotes, masses à pleine charge, moteurs, freins et braquage relevés sur des fiches de constructeurs ;
 * la masse à vide du car, que la fiche ne donne pas, est estimée. Les voyageurs s'ajoutent en jeu (`masseCargaison`).
 */
import type { FicheVoiture } from "./voitures.ts";
import { type Base, chassis, type Couple, NEZ_SECOURS, PNEUS_SECOURS } from "./voituresSecours.ts";

const URBAIN: Base = { L: 12.0, l: 2.55, h: 3.1, emp: 5.9, r: 0.48, masse: 12100, charge: 4500, equipage: 80, avant: 0.35, cg: 1.12, k: 235000, barre: 170000, mu: 0.72, pneu: 0.29 };
const CAR: Base = { L: 12.18, l: 2.54, h: 3.36, emp: 6.08, r: 0.5, masse: 12800, charge: 3400, equipage: 80, avant: 0.38, cg: 1.22, k: 245000, barre: 200000, mu: 0.72, pneu: 0.3 };
/** Six cylindres de 7,7 L : 299 ch à 2 200 tr/min, 1 200 N·m de 1 200 à 1 600. */
const SIX: Couple = [[0, 420], [600, 700], [900, 1010], [1200, 1200], [1600, 1200], [1900, 1090], [2200, 955], [2400, 690], [2600, 320]];
/** Boîte automatique à six rapports et ralentisseur intégré : beaucoup de frein moteur. */
const commun = {
  typeSon: "diesel", freinMoteur: 7, couple: SIX, ralenti: 600, zoneRouge: 2300, rupteur: 2500, inertieMoteur: 1.7, turbo: { boost: 0.6, tempsReponse: 0.5, seuilRpm: 1150 }, coupleEmbrayage: 2100, consoSpecifique: 205, scx: 4.6,
  rapports: [3.36, 1.91, 1.42, 1.0, 0.72, 0.62], marcheArriere: 4.2, transmission: "propulsion", autobloquant: 120, categorie: "Bus et cars",
} as const;
export const VOITURES_BUS: readonly FicheVoiture[] = [
  {
    id: "citybus", nom: "Agora 12", architecture: "6 cyl 7.7 turbo diesel • Propulsion", description: "Autobus de douze mètres à plancher bas : 82 voyageurs, 299 ch, boîte automatique. Freinez de loin, vos passagers sont debout.",
    ...commun, visuel: { carrosserie: "fourgon", couleur: 0x2f7de0, jantes: 0xc9ced4, hauteur: URBAIN.h }, bus: { places: 82 },
    ...chassis(URBAIN), finale: 6.2, braquage: 0.76, reservoir: 260, bride: 85, passagers: 8, emport: { tailleMax: "L", emplacements: 4, poidsMaxKg: 600 }, prix: 265_000,
  },
  {
    id: "carscolaire", nom: "Liaison 12", architecture: "6 cyl 7.7 turbo diesel • Propulsion", description: "Car de ligne et de ramassage scolaire : 55 places assises, soutes, 299 ch. Long mais agile, il braque comme un camion bien plus court.",
    ...commun, visuel: { carrosserie: "fourgon", couleur: 0xf2b01e, jantes: 0xc9ced4, hauteur: CAR.h }, bus: { places: 55 },
    ...chassis(CAR), finale: 5.4, braquage: 0.87, reservoir: 300, bride: 100, passagers: 8, emport: { tailleMax: "XL", emplacements: 8, poidsMaxKg: 1500 }, prix: 238_000,
  },
];
/** Porte-à-faux avant et largeur de pneu des carrosseries dessinées à part : secours et bus, m. */
export const NEZ_LOURDS: Record<string, number> = { ...NEZ_SECOURS, citybus: 2.7, carscolaire: 2.8 };
export const PNEUS_LOURDS: Record<string, number> = { ...PNEUS_SECOURS, citybus: URBAIN.pneu, carscolaire: CAR.pneu };
