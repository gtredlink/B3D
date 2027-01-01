// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Façade de compatibilité pour la synthèse d'impacts : délègue au module pur `froissement.ts`.
 */
import { type MatiereKart, synthetiserKart } from "./chocKart.ts";
import { synthetiserFroissement, type MatiereChoc } from "./froissement.ts";

export type ForceImpact = 0 | 1 | 2;
export type StyleImpact = "choc" | "sol" | "poteau" | MatiereKart;

const INTENSITES: readonly number[] = [0.18, 0.52, 0.95];
const MATIERES: Record<Exclude<StyleImpact, MatiereKart>, MatiereChoc> = {
  choc: "voiture",
  sol: "sol",
  poteau: "poteau",
};

export function synthetiserImpact(
  sr: number,
  force: ForceImpact,
  graine: number,
  style: StyleImpact = "choc",
): Float32Array<ArrayBuffer> {
  if (style === "plastique" || style === "eraflure") return synthetiserKart(sr, force, graine, style);
  return synthetiserFroissement(sr, {
    intensite: INTENSITES[force],
    matiere: MATIERES[style],
    glisse: style === "sol" ? 0.25 : 0,
    verre: false,
    graine,
  });
}
