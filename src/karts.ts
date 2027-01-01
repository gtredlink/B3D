// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Karts prêtés partout, hors vente et circulation ; ils se prennent dans le choix des véhicules, sous leur marque. */
import type { FicheVoiture } from "./voitures.ts";

const PNEU = { carrossage: 0, glissement: 17, relaxation: 0.1, long: 0.95, gomme: "semi" as const };
/**
 * Kart de location 14 ch : monocylindre quatre temps de 390 cm³, 154 kg à vide et 80 kg de pilote lesté.
 * Une seule démultiplication, choisie comme sur une grande piste : environ 80 km/h au régulateur du moteur (4500 tr/min).
 */
export const KART_LOCATION: FicheVoiture = {
  id: "kart390", marque: "Rasebitume", modele: "Location 390", nom: "Rasebitume Location 390", categorie: "Kart", architecture: "Mono 390 cm³ 4 temps 14 ch • Embrayage centrifuge",
  description: "Kart de location ceinturé de pare-chocs. Pas de boîte, pas de suspension, freins à l'arrière seulement : on freine droit, on braque, on relance tôt.",
  typeSon: "mono", freinMoteur: 0.16,
  visuel: { carrosserie: "cabriolet", couleur: 0xd8342c, jantes: 0x8f959c, hauteur: 1.05 },
  masse: 154, pilote: 80,
  empattement: 1.07, voie: 1.12, longueur: 2.02, largeur: 1.42,
  cgHauteur: 0.27, cgArriere: 0.45,
  inertieRoulis: 15, inertieTangage: 30, inertieLacet: 38,
  rayonRoue: 0.137, inertieRoue: 0.11,
  raideurAvant: 42000, raideurArriere: 46000, amortAvant: 1500, amortArriere: 1600,
  barreAvant: 0, barreArriere: 0,
  scx: 0.68,
  couple: [[0, 12], [1000, 18], [1800, 25.5], [2500, 29], [3000, 28.8], [3600, 27.2], [4200, 23.3], [4500, 19], [4700, 10]],
  ralenti: 1500, zoneRouge: 4400, rupteur: 4500, inertieMoteur: 0.02,
  rapports: [1], marcheArriere: 2.6, finale: 2.86,
  coupleEmbrayage: 60,
  freinAvant: 0, freinArriere: 150, freinMain: 150,
  braquage: 0.5, autobloquant: 0,
  transmission: "propulsion", reservoir: 6.5, consoSpecifique: 330,
  kart: { delestage: 1500, embrayage: [2000, 2900] },
  pneuAvant: { ...PNEU, mu: 1.12, derive: 17, chargeRef: 520, largeur: 115 }, pneuArriere: { ...PNEU, mu: 1.16, derive: 20, chargeRef: 700, largeur: 180 },
};
/**
 * Kart de course 125 deux-temps à six rapports : 95 kg à vide, 48 ch vers 13 000 tr/min, rien sous 8 000, freins aux quatre roues.
 * Même châssis que la location pour les cotes ; gommes tendres, démultiplication de grande piste (environ 165 km/h).
 */
export const KART_BOITE: FicheVoiture = {
  ...KART_LOCATION,
  id: "kart125", modele: "125 à boîte", nom: "Rasebitume 125 à boîte", architecture: "Mono 125 2 temps • 6 rapports",
  description: "Kart de course à six vitesses. Vide en bas, furieux en haut : gardez-le dans les tours. Aucune suspension, le moindre trottoir se paie.",
  typeSon: "mono2t", freinMoteur: 0.12,
  masse: 95, cgHauteur: 0.25, inertieRoulis: 12, inertieTangage: 24, inertieLacet: 30, inertieRoue: 0.07,
  scx: 0.55,
  couple: [[0, 2], [3000, 6], [6000, 10.5], [8000, 15.5], [9500, 21], [11000, 25.6], [12000, 26.8], [13000, 26], [13800, 22], [14600, 12]],
  ralenti: 2600, zoneRouge: 13800, rupteur: 14300, inertieMoteur: 0.005,
  rapports: [2.12, 1.7, 1.43, 1.25, 1.11, 1], marcheArriere: 1.2, finale: 4.38,
  coupleEmbrayage: 60,
  freinAvant: 78, freinArriere: 92, freinMain: 150,
  reservoir: 8.5, consoSpecifique: 480,
  kart: { delestage: 1250, embrayage: [7600, 11200] },
  pneuAvant: { ...PNEU, mu: 1.42, derive: 20, chargeRef: 480, largeur: 115 }, pneuArriere: { ...PNEU, mu: 1.5, derive: 24, chargeRef: 640, largeur: 180 },
};
export const KARTS: readonly FicheVoiture[] = [KART_LOCATION, KART_BOITE];

/** Habillage de chaque kart du parc : couleur des pontons, de l'avant, du casque et de la combinaison, puis numéro de course. */
export interface LivreeKart { fond: number; accent: number; casque: number; tenue: number; numero: number }
export const LIVREES_KART: readonly LivreeKart[] = [
  { fond: 0xd8342c, accent: 0xf3f1ea, casque: 0xf3f1ea, tenue: 0x23304a, numero: 7 }, { fond: 0x2b6cb0, accent: 0xf2c230, casque: 0xf2c230, tenue: 0x2a2d34, numero: 12 },
  { fond: 0xf2b632, accent: 0x1c1f26, casque: 0xd8342c, tenue: 0x39404c, numero: 3 }, { fond: 0x3f9d5f, accent: 0xf3f1ea, casque: 0x23272f, tenue: 0x7c2730, numero: 21 },
  { fond: 0xf07f2f, accent: 0x20242c, casque: 0x2b6cb0, tenue: 0xd9d6cc, numero: 9 }, { fond: 0xf1efe8, accent: 0xd8342c, casque: 0x3f9d5f, tenue: 0x23304a, numero: 5 },
  { fond: 0x7a4fa3, accent: 0xf2c230, casque: 0xf07f2f, tenue: 0x2a2d34, numero: 14 }, { fond: 0x23272f, accent: 0x49c2c9, casque: 0x49c2c9, tenue: 0x5a5f66, numero: 27 },
  { fond: 0x49b3d1, accent: 0xf3f1ea, casque: 0x7a4fa3, tenue: 0x2a2d34, numero: 18 }, { fond: 0x8fbf3a, accent: 0x20242c, casque: 0xf3f1ea, tenue: 0x39404c, numero: 31 },
  { fond: 0xc23b78, accent: 0xf3f1ea, casque: 0x23272f, tenue: 0x23304a, numero: 11 }, { fond: 0x8c939c, accent: 0xf07f2f, casque: 0xd8342c, tenue: 0x7c2730, numero: 24 },
  { fond: 0x1f6f6b, accent: 0xf2c230, casque: 0xf3f1ea, tenue: 0x2a2d34, numero: 16 },
];
