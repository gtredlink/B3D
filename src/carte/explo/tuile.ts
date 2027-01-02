// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Format des cartes réelles : `index.json` et une tuile `est_nord.json` par kilomètre Lambert-93 (coin sud-ouest, en km).
 * Repère du jeu : x = est − origine.e, z = origine.n − nord, en mètres ; l'origine est fixe pour toute la carte.
 * Dans une tuile, x et z partent de son coin nord-ouest. Longueurs en cm (routes, nœuds), dm (bâtiments, eaux) ; altitudes en cm.
 * Identifiants globaux et stables : nœud = « est_nord » en mètres Lambert-93, route = plus petit identifiant IGN de ses tronçons.
 */
import type { Pays } from "./pays.ts";

export const TAILLE_TUILE = 1000, NB_RELIEF = 51, CASES_TUILE = 100;
export const codes = { champ: 0, jardin: 1, dense: 2, bois: 3, haie: 4, eau: 5 } as const;
export const SURFACES = ["bitume", "paves", "gravier", "terre"] as const;
export interface TuileReelle {
  v: 1;
  /** Relief tous les 20 m, bords compris (51 × 51), en 1/20 m, écarts successifs, du nord au sud. */
  h: number[];
  /** Occupation du sol, cases de 10 m (100 × 100), codée par répétitions : « 12a » = douze cases de code 0. */
  sol: string;
  noms: string[];
  /** id, x, z, y, rayon du plateau (dm), rayon moyen d'anneau (dm, 0 = croisement), feux, nom, nombre de bras, pente du plateau selon x et z (en dix-millièmes, absente à plat). */
  noeuds: [string, number, number, number, number, number, 0 | 1, number, number, number?, number?][];
  /** id, nœud de départ, d'arrivée, rang du morceau, nombre de morceaux, largeur (dm), voies, drapeaux (1 sens unique, 2 terre-plein), km/h, surface, niveau, importance, nom, lieu, points x z y : le premier, puis des écarts d'écarts (pas constant, donc petits nombres). */
  routes: [string, string, string, number, number, number, number, number, number, number, number, number, number, number, number[]][];
  /** Par bâtiment : x, z, cap (°), largeur, profondeur, hauteur (dm), style (0 maison, 1 immeuble, 2 hangar, 3 tour, 4 église). */
  bat: number[];
  /** Altitude (cm), puis contour. */
  eaux: number[][];
  /** Genre (0 station, 1 garage, 2 relais), route, rang du point, côté, nom, complément. */
  services: [0 | 1 | 2, string, number, 1 | -1, string, string][];
  /** Gares de péage dont la barrière est dans cette tuile : x, z (cm), cap de l'axe (dix-millièmes de radian), emprise devant, derrière et en largeur (dm ; 0 = inconnue), puis position en travers de chaque voie payante (dm, positif à droite de l'axe). */
  peages?: number[][];
  /** Tuiles converties en direct : lieux habités (nom, x, z, rang) et présence des données OpenStreetMap. */
  lieux?: [string, number, number, number][];
  osm?: 0 | 1;
  /** Hors des données IGN : relief approximatif. */
  approx?: 1;
  /** Pays dont suivre la signalisation ; absent : la France. Les km/h d'une route y valent `SANS_LIMITE` là où la loi n'en fixe pas. */
  pays?: Pays;
  /** Là où la limitation d'une route est plus basse que la sienne : route, morceau, d'une abscisse à l'autre du morceau (m), km/h, localité traversée (rang dans `noms`, -1 : aucune). */
  passages?: [string, number, number, number, number, number][];
  /** Directions d'un carrefour, préparées sur toute une région : nœud, route, puis localité (rang dans `noms`) et distance par la route (hectomètres), la plus proche d'abord. */
  directions?: [string, string, ...number[]][];
}
export interface IndexReel {
  v: 1; id: string; nom: string; origine: { e: number; n: number }; cote: number; tuiles: string[]; sources: string[];
  departs: { id: string; nom: string; zone: string; x: number; z: number; cap: number }[];
  lieux: { nom: string; x: number; z: number; rang: number }[];
}
