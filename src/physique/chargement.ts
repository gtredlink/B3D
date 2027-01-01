// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Chargement : où pèse ce que le véhicule transporte, et ce que cela déplace. Colis au-dessus de l'essieu arrière, passagers sur les sièges arrière,
 * eau et marchandises d'un lourd au milieu du plateau. Même calcul pour tout le parc, d'après les cotes de la fiche ; à vide, rien ne change.
 */
import { borne, lisse } from "./maths.ts";

export interface Lest {
  /** Masse transportée, kg, dont celle des passagers. */ kg: number; assis: number;
  /** Recul et montée du centre de gravité, m. */ recul: number; hausse: number;
  /** Ce qui s'ajoute aux inerties de la fiche, kg·m². */ lacet: number; tangage: number; roulis: number;
}
export const A_VIDE: Lest = { kg: 0, assis: 0, recul: 0, hausse: 0, lacet: 0, tangage: 0, roulis: 0 };
/** Affaissement le plus grand dû à la charge, m : au-delà, lames et butées progressives d'un utilitaire prennent le relais. */
export const AFFAISSEMENT = { voiture: 0.06, moto: 0.03 } as const;

interface Cotes { masse: number; pilote: number; empattement: number; cgArriere: number; cgHauteur: number; hauteur?: number }
export function lester(f: Cotes, kg: number, assis: number, moto: boolean): Lest {
  if (kg <= 0) return A_VIDE;
  const b = f.cgArriere, lourd = !moto && f.masse > 3600, gens = lourd ? 0 : borne(assis, 0, kg), colis = kg - gens, m0 = f.masse + f.pilote, m = m0 + kg;
  // Position derrière le centre de gravité à vide, et hauteur au-dessus du sol. Plus il y en a, plus le chargement remonte du hayon vers la cabine.
  const zColis = lourd ? 0.55 * b : moto ? 0.95 * b : b - 0.25 * f.empattement * lisse(150, 700, colis), zGens = moto ? 0.6 * b : b - 0.28 * f.empattement, H = f.hauteur ?? 1.45;
  const yColis = moto ? 0.85 : lourd ? 0.45 * H : 0.42 * H, yGens = moto ? 0.95 : 0.42 * H;
  const z = (colis * zColis + gens * zGens) / kg, y = (colis * yColis + gens * yGens) / kg - f.cgHauteur, part = kg / m, reduite = (m0 * kg) / m;
  return { kg, assis, recul: part * z, hausse: part * y, lacet: reduite * z * z, tangage: reduite * (z * z + y * y), roulis: reduite * y * y + kg * (moto ? 0.02 : 0.12) };
}
/** Appui déjà tenu par le ressort, à vide : la charge en plus le comprime, jusqu'à `max` mètres. */
export const precontrainte = (vide: number, charge: number, raideur: number, max: number) => Math.max(vide, charge - max * raideur);
