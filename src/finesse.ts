// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Soixante images par seconde : quand l'appareil n'y arrive plus, l'image est calculée un peu moins fine, puis retrouve sa finesse dès que possible.
 * Seule la résolution bouge ; le décor, les ombres et la circulation restent ceux de la qualité choisie.
 */
const FENETRE = 80, PAS = 0.09, PLANCHER = 0.73, REMONTEE = 14, REPOS = 60;

export class Finesse {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Part de la résolution de la qualité choisie, de `PLANCHER` à 1. */
  facteur = 1;
  private temps: number[] = []; private avant = 0; private ratees = 0; private bonnes = 0; private repos = 0; private plafond = 1;

  oublier() { this.facteur = 1; this.plafond = 1; this.avant = this.ratees = this.bonnes = this.repos = 0; this.temps = []; }

  /** Durée de l'image (s). Vrai quand `facteur` vient de changer. */
  pas(dt: number): boolean {
    // Un gel isolé (chargement, onglet caché) ne dit rien de la cadence.
    if (dt <= 0 || dt > 0.2) return false;
    this.repos = Math.max(0, this.repos - dt);
    if (this.temps.push(dt) < FENETRE) return false;
    // Médiane par paquets : quelques images lentes ne font pas baisser la finesse.
    const l = this.temps.sort((a, b) => a - b), t = (l[FENETRE / 2] + l[Math.floor(FENETRE * 0.7)]) / 2; this.temps = [];
    if (t > 1 / 55) {
      this.bonnes = 0; if (this.repos > 0) return false;
      // Une image plus légère qui ne va pas plus vite : l'écran ou le processeur limite, inutile de perdre en finesse.
      if (this.avant && t > this.avant * 0.96) { if (++this.ratees >= 2) { this.repos = REPOS; this.avant = this.ratees = 0; const change = this.facteur !== 1; this.facteur = 1; return change; } }
      else this.ratees = 0;
      if (this.facteur <= PLANCHER) return false;
      this.plafond = Math.max(PLANCHER, this.facteur - PAS);
      this.avant = t; this.facteur = this.plafond; return true;
    }
    this.avant = this.ratees = 0;
    if (this.facteur >= 1 || ++this.bonnes < REMONTEE * (this.facteur >= this.plafond ? 4 : 1)) return false;
    this.bonnes = 0; this.facteur = Math.min(1, this.facteur + PAS); return true;
  }
}
