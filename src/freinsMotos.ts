// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Freins de chaque moto calés sur les distances d'arrêt mesurées de 100 à 0 km/h (essais de presse, machine identique ou très proche) : couple des disques rapporté à la fiche.
 * Les autres gardent leur fiche, contrôlée par les fourchettes de leur famille (`tests/freinage100.test.ts`). Recalage : `node .reprise/banc-frein.mts moto`.
 */
export const FREINS_MESURES: Record<string, number> = {
  // Trails, scramblers et customs modernes : bien plus mordants que leur fiche d'origine
  trail: 1.4, gipfel990: 1.4, mouflon: 1.45, epervier: 1.45, chamois1200: 1.4, bouquetin: 1.35, courlis500: 1.35, vagabonde: 1.3, coyote: 1.45, alouette350: 1.18, bonneville: 1.3, cigogne: 1.15,
  roadster: 1.15, autour: 1.15, fleetway: 1.2, brightway: 1.2, milan900: 1.2, mesange_mt: 1.25, mesange_mt18: 1.25, mesange_mt14: 1.25, mesange_mt25: 1.25, mesange_mt25a: 1.25, nagare560: 1.3,
  // Petites cylindrées, disque simple : moins fortes que prévu
  moineau: 0.83, renard390: 0.85, libellule_400: 0.7, mono500: 0.74, mono125: 0.85,
};
