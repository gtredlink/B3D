// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Contact d'une roue ronde avec une arête franche : bordure de trottoir, îlot de giratoire. */
import type { Sol } from "./vehicule.ts";

export interface Montee { hauteur: number; long: number; lat: number }
const RIEN: Montee = { hauteur: 0, long: 0, lat: 0 };
/** Le pneu s'écrase sur l'arête : la pente ressentie reste bornée. */
const PENTE_MAX = 0.95;

/**
 * La roue touche l'arête avant d'être au-dessus : son centre décrit un arc autour d'elle.
 * Rend la hauteur déjà gagnée et la pente de cet arc dans l'axe et en travers du véhicule.
 * `s`, `c` : sinus et cosinus du cap. De face, c'est le rayon de la roue qui compte ; de côté, le flanc du pneu, bien plus raide.
 */
export function monterArete(sol: Sol, rayon: number, s: number, c: number): Montee {
  const e = sol.arete;
  if (!e || e.d <= 0 || e.h <= 0) return RIEN;
  const dansAxe = s * e.nx - c * e.nz, travers = c * e.nx + s * e.nz;
  const r = Math.max(e.h * 1.05, rayon * Math.abs(dansAxe) + 0.10 * Math.abs(travers));
  const y = e.h - r + Math.sqrt(Math.max(0, r * r - e.d * e.d));
  if (e.d >= r || y <= 0) return RIEN;
  const pente = Math.min(PENTE_MAX, e.d / Math.sqrt(Math.max(1e-6, r * r - e.d * e.d)));
  return { hauteur: y, long: pente * dansAxe, lat: pente * travers };
}
