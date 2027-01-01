// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Terrains hors route : ce que chaque biome oppose aux roues, par temps sec et sous la pluie. */
import type { Biome } from "../carte/types.ts";

export type Terrain = "herbe" | "sousbois" | "sable" | "ocre" | "rocaille" | "neige" | "gravier";
export interface Tenue { mu: number; roulement: number; /** Sol qui devient glissant et freine moins (voir `Sol.gras`). */ gras?: boolean; /** Gravier profond (voir `Sol.profond`). */ profond?: number }
/**
 * [sec, pluie]. La terre végétale sèche retient les roues ; détrempée, on glisse dessus. Le sable fait l'inverse :
 * mouillé, il se tasse et porte mieux. La rocaille change peu, la neige sous la pluie devient lourde et plus glissante.
 */
export const TERRAINS: Record<Terrain, readonly [Tenue, Tenue]> = {
  herbe: [{ mu: 0.52, roulement: 0.125 }, { mu: 0.33, roulement: 0.085, gras: true }],
  sousbois: [{ mu: 0.50, roulement: 0.135 }, { mu: 0.31, roulement: 0.095, gras: true }],
  sable: [{ mu: 0.46, roulement: 0.17 }, { mu: 0.50, roulement: 0.12 }],
  ocre: [{ mu: 0.58, roulement: 0.115 }, { mu: 0.40, roulement: 0.09, gras: true }],
  rocaille: [{ mu: 0.60, roulement: 0.105 }, { mu: 0.47, roulement: 0.10 }],
  // Bac d'arrêt : graviers ronds et profonds. Lancée, la roue laboure et le véhicule s'arrête court ; au pas, on en ressort.
  gravier: [{ mu: 0.45, roulement: 0.16, profond: 1 }, { mu: 0.42, roulement: 0.15, profond: 1 }],
  neige: [{ mu: 0.34, roulement: 0.14 }, { mu: 0.29, roulement: 0.16 }],
};
/** Altitude (m) sous laquelle le littoral est une plage ; au-dessus, l'herbe a repris. */
export const HAUT_SABLE = 4;
export function terrainDe(biome: Biome | undefined, hauteur: number): Terrain {
  switch (biome) {
    case "neige": return "neige";
    case "montagne": return "rocaille";
    case "canyon": return "ocre";
    case "foret": return "sousbois";
    case "mer": return "sable";
    case "cote": return hauteur < HAUT_SABLE ? "sable" : "herbe";
    default: return "herbe";
  }
}
export const tenue = (t: Terrain, pluie: boolean): Tenue => TERRAINS[t][pluie ? 1 : 0];
