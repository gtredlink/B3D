// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Véhicules de secours : ambulance, fourgon pompe-tonne et camion-citerne feux de forêt.
 * Cotes, masses et moteurs relevés sur des fiches techniques de services de secours ; la masse est celle du véhicule armé, citerne vide :
 * l'eau s'ajoute en jeu (`masseCargaison`) et part avec la lance.
 */
import type { FicheVoiture } from "./voitures.ts";

export type RoleSecours = "ambulance" | "urbain" | "foret";
export interface Secours { role: RoleSecours; /** Citerne, litres. */ eau: number; /** Débit de la lance du camion, L/min, et portée, m. */ debit: number; portee: number }

export type Couple = FicheVoiture["couple"];
export interface Base { L: number; l: number; h: number; emp: number; r: number; masse: number; charge: number; equipage: number; avant: number; cg: number; k: number; barre: number; mu: number; pneu: number }
/** Tout ce qui découle de la masse et des cotes : inerties, suspension, freins et pneus. */
export function chassis({ L, l, h, emp, r, masse, charge, equipage, avant, cg, k, barre, mu }: Base) {
  const m = masse + charge * 0.7 + equipage, rond = (x: number) => Math.round(x), amort = 1.42 * Math.sqrt((k * m) / 4), frein = 0.5 * m * 9.81 * mu * r * 1.25;
  const pneu = (part: number) => ({ mu, derive: masse > 4000 ? 13 : 17, carrossage: 0, glissement: masse > 4000 ? 15 : 18, relaxation: masse > 4000 ? 0.42 : 0.3, chargeRef: rond((m * 9.81 * part) / 2), long: masse > 4000 ? 0.92 : 0.95 });
  return {
    masse, pilote: equipage, longueur: L, largeur: l, empattement: emp, voie: Math.round((l - (masse > 4000 ? 0.46 : 0.31)) * 1000) / 1000,
    cgHauteur: cg, cgArriere: Math.round(emp * avant * 1000) / 1000, rayonRoue: r, inertieRoue: Math.round(330 * r ** 4.6 * 10) / 10,
    inertieRoulis: rond((m * (l * l + h * h)) / 14), inertieTangage: rond((m * (L * L + h * h)) / 13), inertieLacet: rond((m * (L * L + l * l)) / 13),
    raideurAvant: rond(k * 0.94), raideurArriere: rond(k * 1.06), amortAvant: rond(amort), amortArriere: rond(amort * 1.05), barreAvant: rond(barre * 1.2), barreArriere: rond(barre * 0.8),
    freinAvant: rond(frein * 1.12), freinArriere: rond(frein * 0.88), freinMain: rond(frein * 0.9), pneuAvant: pneu(avant), pneuArriere: pneu(1 - avant),
  };
}
const FOURGON: Base = { L: 5.55, l: 2.07, h: 2.6, emp: 3.68, r: 0.35, masse: 2850, charge: 200, equipage: 170, avant: 0.53, cg: 0.86, k: 62000, barre: 34000, mu: 0.86, pneu: 0.225 };
const URBAIN: Base = { L: 7.4, l: 2.5, h: 3.2, emp: 4.1, r: 0.49, masse: 11200, charge: 3000, equipage: 540, avant: 0.41, cg: 1.24, k: 250000, barre: 120000, mu: 0.7, pneu: 0.3 };
const FORET: Base = { L: 6.6, l: 2.45, h: 3.15, emp: 3.6, r: 0.6, masse: 9300, charge: 4000, equipage: 360, avant: 0.46, cg: 1.28, k: 225000, barre: 120000, mu: 0.64, pneu: 0.37 };

/** Six cylindres de 7,7 L : 1 050 N·m de 1 200 à 1 850 tr/min, 280 ch à 2 300. */
const GROS_SIX: Couple = [[0, 380], [600, 640], [900, 880], [1200, 1050], [1850, 1050], [2100, 942], [2300, 855], [2500, 620], [2700, 300]];
const BOITE = { rapports: [3.49, 1.86, 1.41, 1.0, 0.75, 0.65], marcheArriere: 3.6 };
const lourd = { categorie: "Secours", typeSon: "diesel", freinMoteur: 5, couple: GROS_SIX, ralenti: 600, zoneRouge: 2400, rupteur: 2600, inertieMoteur: 1.6, turbo: { boost: 0.6, tempsReponse: 0.55, seuilRpm: 1200 }, ...BOITE, coupleEmbrayage: 1900, consoSpecifique: 205, scx: 5.1 } as const;

export const VOITURES_SECOURS: readonly FicheVoiture[] = [
  {
    id: "ambulance", nom: "Vigie Ambulance", categorie: "Secours", architecture: "4 cyl 2.3 turbo diesel • Traction",
    description: "Fourgon aménagé pour deux soignants et un brancard : 165 ch, toit haut et suspension souple. Conduite douce de rigueur.",
    typeSon: "diesel", freinMoteur: 1.2, turbo: { boost: 0.6, tempsReponse: 0.4, seuilRpm: 1500 },
    visuel: { carrosserie: "fourgon", couleur: 0xf4f6f7, jantes: 0x9aa2ab, hauteur: FOURGON.h }, secours: { role: "ambulance", eau: 0, debit: 0, portee: 0 },
    ...chassis(FOURGON), scx: 1.75,
    couple: [[0, 150], [900, 235], [1300, 350], [1500, 380], [2750, 380], [3050, 380], [3500, 331], [4000, 262], [4500, 160], [4800, 70]],
    ralenti: 780, zoneRouge: 4200, rupteur: 4500, inertieMoteur: 0.24, rapports: [4.05, 2.2, 1.42, 1.02, 0.79, 0.63], marcheArriere: 3.7, finale: 4.35, coupleEmbrayage: 620,
    braquage: 0.66, autobloquant: 12, transmission: "traction", reservoir: 80, consoSpecifique: 215, bride: 158, passagers: 2, emport: { tailleMax: "M", emplacements: 3, poidsMaxKg: 250 }, prix: 98_000,
  },
  {
    id: "fpt", nom: "Bastion 280", architecture: "6 cyl 7.7 turbo diesel • Propulsion",
    description: "Le fourgon pompe-tonne des villes : six pompiers, 3 000 litres d'eau, 280 ch. Plein, il pèse quinze tonnes : freinez tôt.",
    ...lourd, visuel: { carrosserie: "fourgon", couleur: 0xc8141c, jantes: 0xc9ced4, hauteur: URBAIN.h }, secours: { role: "urbain", eau: 3000, debit: 1500, portee: 38 },
    ...chassis(URBAIN), finale: 6.2, braquage: 0.72, autobloquant: 120, transmission: "propulsion", reservoir: 140, bride: 105, passagers: 5, emport: { tailleMax: "L", emplacements: 4, poidsMaxKg: 600 }, prix: 285_000,
  },
  {
    id: "ccf", nom: "Garrigue 280", architecture: "6 cyl 7.7 turbo diesel • Intégrale",
    description: "Camion-citerne feux de forêt : quatre roues motrices, 4 000 litres, arceaux de protection et grands pneus. Il passe partout, sans se presser.",
    ...lourd, visuel: { carrosserie: "fourgon", couleur: 0xc8141c, jantes: 0xb9bfc6, hauteur: FORET.h }, secours: { role: "foret", eau: 4000, debit: 1200, portee: 42 },
    ...chassis(FORET), finale: 8.6, braquage: 0.66, autobloquant: 900, transmission: "integrale", adherenceTerre: 1, reservoir: 135, bride: 92, passagers: 3, emport: { tailleMax: "M", emplacements: 3, poidsMaxKg: 400 }, prix: 298_000,
  },
];
export const PNEUS_SECOURS: Record<string, number> = { ambulance: FOURGON.pneu, fpt: URBAIN.pneu, ccf: FORET.pneu };
/** Porte-à-faux avant, m. */
export const NEZ_SECOURS: Record<string, number> = { ambulance: 0.98, fpt: 1.35, ccf: 1.3 };
