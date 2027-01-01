// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Compte à zéro en mode carrière : ce qui reste possible, et ce qu'on peut vendre. Logique pure ; la fenêtre est dans `main.ts`. */
import { aPayer, ECHEANCE, type Lettre } from "./courrier.ts";

export interface Comptes { credits: number; courrier: readonly Lettre[]; vehicules: number; maisons: number }
/**
 * `aise` : rien à signaler. `vendre` : un logement ou un véhicule de trop peut renflouer le compte. `missions` : un seul véhicule, on repart en travaillant.
 * `fin` : ni argent, ni logement, ni véhicule.
 */
export type Situation = "aise" | "vendre" | "missions" | "fin";
/** Amendes et loyers échus, que l'on ne peut plus repousser. */
export const exigible = (l: readonly Lettre[]) => l.filter((x) => x.age >= ECHEANCE).reduce((s, x) => s + aPayer(x), 0);
export function situation(c: Comptes): Situation {
  if (c.credits <= 0 && !c.vehicules && !c.maisons) return "fin";
  if (c.credits > 0 && exigible(c.courrier) <= c.credits) return "aise";
  return c.maisons > 0 || c.vehicules > 1 ? "vendre" : "missions";
}

/** Prévient une seule fois par passage à vide : il faut être revenu à l'aise pour être prévenu de nouveau. */
export class Alerte {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private dite: Situation = "aise";
  /** Situation à annoncer maintenant, ou null. */
  suivre(s: Situation): Situation | null {
    if (s === "aise") { this.dite = s; return null; }
    if (s === this.dite || (s === "missions" && this.dite === "vendre")) return null;
    this.dite = s; return s;
  }
}
