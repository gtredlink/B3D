// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Ce que le pneu emporte : huile et fluides d'un accident, terre, herbe, sable. De retour sur le dur, il glisse d'abord beaucoup, puis se nettoie en roulant.
 * Une seule règle pour tous les véhicules : seule compte la distance parcourue.
 */
import type { Sol } from "./vehicule.ts";

/** Distance au bout de laquelle il ne reste qu'un tiers de la saleté, m ; l'eau rince deux fois plus vite. */
export const LONGUEUR_NETTOYAGE = 11;
/** Distance pour se couvrir entièrement : aussitôt dans une nappe, en quelques mètres dans la terre. */
const PRISE_FLUIDE = 0.4, PRISE_TERRE = 3;
/** Part d'adhérence gardée par un pneu plein de terre sèche, de boue, ou de la poussière d'un chemin. */
const TERRE = 0.8, BOUE = 0.68, CHEMIN = 0.92;

export class PneuSale {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Deux couches, de 0 (propre) à 1 (couvert), et l'adhérence que garde un pneu couvert de chacune. */
  private huile = 0; private tenueHuile = 1; private terre = 0; private tenueTerre = 1;
  /** Sol ressenti par cette roue après `d` mètres de plus. */
  lire(s: Sol, d: number): Sol {
    const meuble = s.roulement > 0.025; if (!this.huile && !this.terre && !meuble && s.fluide === undefined) return s;
    const use = Math.exp(-d / (s.eau ? LONGUEUR_NETTOYAGE / 2 : LONGUEUR_NETTOYAGE));
    if (s.fluide !== undefined) { this.huile = Math.min(1, this.huile + d / PRISE_FLUIDE); this.tenueHuile = s.fluide; return { ...s, sali: this.huile, huile: true }; }
    this.huile = this.huile * use < 0.02 ? 0 : this.huile * use; // l'herbe essuie l'huile comme la route
    if (meuble) { this.terre = Math.min(1, this.terre + d / PRISE_TERRE); this.tenueTerre = s.roulement <= 0.045 ? CHEMIN : s.gras ? BOUE : TERRE; }
    else this.terre = this.terre * use < 0.02 ? 0 : this.terre * use;
    const garde = (1 - (1 - this.tenueHuile) * this.huile) * (meuble ? 1 : 1 - (1 - this.tenueTerre) * this.terre); // dans la terre, le sol dit déjà tout
    return garde < 1 ? { ...s, mu: s.mu * garde, sali: Math.max(this.huile, meuble ? 0 : this.terre), huile: this.huile > 0 } : s;
  }
  propre() { this.huile = this.terre = 0; this.tenueHuile = this.tenueTerre = 1; }
}
