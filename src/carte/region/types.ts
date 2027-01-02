// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import type { NomsReserves } from "./noms.ts";

/** Région posée autour d'un circuit réel. Les tuiles sont au format des lieux réels (`explo/tuile.ts`), en Lambert-93. */
export interface Passage {
  /** Point de la piste au droit du croisement. */
  i: number;
  /** Demi-largeur libre sous l'ouvrage (m), accotements compris. */
  demi: number;
  /** Axe de la route, des deux côtés : est − ANCRE.e, ANCRE.n − nord et altitude, à la suite. */
  axe: number[];
}
/** Ce que le circuit doit savoir de la région avant qu'elle n'arrive : routes proches et ouvrages. Écrit par `outils/carteRegion.ts`. */
export interface PoseRegion {
  v: 1;
  /** Par route proche de la piste : largeur (dm), puis x, z en dm depuis le portail, le premier point et des écarts. */
  axes: number[][];
  passages: Passage[];
  /** Chaussées publiques à moins de 45 m du circuit : par point, est − ANCRE.e, ANCRE.n − nord, altitude et demi-largeur (m). L'herbe du circuit s'y arrête. */
  voisines: number[][];
  /** Plateaux de carrefour aussi proches : position, altitude, rayon, pente selon x et z. */
  plateaux: [number, number, number, number, number, number][];
  noms: NomsReserves;
}
/** Accotement laissé de chaque côté de la chaussée sous la piste (m) : bornes et panneaux y tiennent. */
export const DEMI_PASSAGE = 2.2;
/** Affichée en roulant. Le texte complet de chaque source est dans `index.json`, repris par `public/LICENCES.txt`. */
export const MENTION_REGION = "© contributeurs OpenStreetMap (ODbL) · © GeoBasis-DE / LVermGeoRP 2026, dl-de/by-2-0 [modifié] · Copernicus EU-DEM [modifié]";
export const NOM_REGION = "Eifel et sa région", ID_REGION = "reel-eifel-region";
