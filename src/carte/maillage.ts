// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Maillage de la grande carte : petites routes entre celles qui existent (départementales, routes de campagne étroites,
 * chemins de gravier et de terre), avec un carrefour de hameau au cœur de chaque vide. Les tracés sont calculés d'avance
 * par `outils/tracerMaillage.ts`, qui connaît le relief, les bâtiments et les règles des carrefours : au lancement du
 * jeu, il n'y a rien à chercher. Tout s'ajoute en fin de liste, donc rien d'existant ne bouge.
 */
import { NOEUDS_MAILLAGE, ROUTES_MAILLAGE } from "./maillageTraces.ts";
import type { SurfaceRoute } from "./types.ts";

export type GenreMaille = "departementale" | "campagne" | "gravier" | "terre";
/** Largeur, vitesse et revêtement ; le reste (sinuosité, pente) vient du terrain. */
export const GENRES_MAILLAGE: Record<GenreMaille, { largeur: number; vmax: number; surface: SurfaceRoute; importance: number; voies: number }> = {
  departementale: { largeur: 7.6, vmax: 80, surface: "bitume", importance: 3, voies: 2 },
  campagne: { largeur: 6.2, vmax: 60, surface: "bitume", importance: 4, voies: 2 },
  gravier: { largeur: 5.8, vmax: 60, surface: "gravier", importance: 5, voies: 2 },
  terre: { largeur: 5, vmax: 45, surface: "terre", importance: 5, voies: 1 },
};
export interface Maillage {
  /** Nom, x, z ; numérotés à la suite des carrefours existants. Carrefour en T : route existante et rang du point où l'on s'y pique. */
  noeuds: readonly (readonly [string, number, number, string?, number?])[];
  /** Identifiant, nom, zone, carrefours de départ et d'arrivée, points de passage, genre. */
  routes: readonly (readonly [string, string, string, number, number, readonly (readonly [number, number])[], GenreMaille])[];
}
export const MAILLAGE: Maillage = { noeuds: NOEUDS_MAILLAGE, routes: ROUTES_MAILLAGE };
