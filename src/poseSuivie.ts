// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Véhicule qui vient d'être posé (téléportation, départ, dépannage, reprise) : ses roues restent sur la chaussée définitive.
 * Tant que la tuile du lieu n'est pas là, le sol lu est celui de la tuile voisine, parfois cent mètres plus haut ; et il peut encore changer quand elle arrive.
 */
import type { Carte } from "./carte/types.ts";

/** Durée de jeu pendant laquelle un sol qui change repose le véhicule, sans choc ni dégât (s). */
export const SUITE_POSE = 5;
/** Écart de sol qui vaut une nouvelle pose (m). */
const ECART = 0.02;

export class PoseSuivie {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private la: { x: number; z: number; cap: number; y?: number; sol: number; fin: number; carte: Carte } | null = null;
  /** `y` : altitude connue de la route ; sans elle, le niveau du dessus. */
  noter(carte: Carte, x: number, z: number, cap: number, y: number | undefined, temps: number) {
    this.la = { carte, x, z, cap, y, sol: carte.enAttente?.(x, z) ? NaN : this.lire(carte, x, z, y), fin: temps + SUITE_POSE };
  }
  oublier() { this.la = null; }
  lire(carte: Carte, x: number, z: number, y?: number) { return carte.hauteurSol(x, z, y === undefined ? undefined : y + 0.5); }
  /** À chaque image : la pose à refaire si le sol a changé sous un véhicule encore à l'arrêt, sinon `null`. */
  suivre(carte: Carte, v: { x: number; z: number; vitesse: number }, temps: number): { x: number; z: number; cap: number; y?: number } | null {
    const p = this.la; if (!p) return null;
    if (carte !== p.carte || temps > p.fin || Math.hypot(v.x - p.x, v.z - p.z) > 1) { this.la = null; return null; }
    if (carte.enAttente?.(p.x, p.z)) return null;
    const sol = this.lire(carte, p.x, p.z, p.y); if (Math.abs(sol - p.sol) <= ECART) return null; // vrai aussi la première fois que la tuile répond
    p.sol = sol; p.fin = temps + SUITE_POSE; return p;
  }
}
