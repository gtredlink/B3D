// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Course de karts : départ arrêté, feux, tours comptés, classement tenu mètre par mètre. Sans DOM. */
export const TOURS_COURSE = [3, 5, 10] as const;
/** Secondes de feux avant le départ. */
export const FEUX = 4;

export interface Coureur { nom: number; progres: number; arrivee: number }
export class CourseKart {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly tours: number; readonly longueur: number; compte = FEUX; temps = 0; finie = false;
  /** Joueur : tours bouclés (−1 derrière la ligne de départ), dernière abscisse et temps d'arrivée. */
  private faits = -1; private prec = -1; private depuis = 0; arrivee = 0;
  private arrivees = new Map<number, number>();
  constructor(tours: number, longueur: number) { this.tours = tours; this.longueur = longueur; }
  get lancee() { return this.compte <= 0; }
  /** Tour en cours du joueur, de 1 au dernier. */
  get tour() { return Math.min(this.tours, Math.max(1, this.faits + 1)); }
  /** Rend « feu » à chaque seconde du décompte, « depart », « tour » ou « fin ». */
  avancer(dt: number, r: number, autres: readonly { nom: number; progres: number }[]): "feu" | "depart" | "tour" | "fin" | null {
    if (this.prec < 0) this.prec = r;
    if (this.compte > 0) { const avant = Math.ceil(this.compte); this.compte -= dt; this.prec = r; return this.compte <= 0 ? "depart" : Math.ceil(this.compte) < avant || avant === FEUX && this.compte + dt === FEUX ? "feu" : null; }
    if (this.finie) return null; this.temps += dt; const L = this.longueur, d = r - this.prec; this.prec = r; let boucle = false;
    // Repasser la ligne à reculons retire le tour : il faudra le refaire.
    if (d < -L / 2) { this.faits++; boucle = this.faits > this.depuis; if (boucle) this.depuis = this.faits; } else if (d > L / 2) this.faits--;
    this.suivre(autres); if (this.faits >= this.tours) { this.arrivee = this.temps; this.finie = true; return "fin"; } return boucle && this.faits > 0 ? "tour" : null;
  }
  private suivre(autres: readonly { nom: number; progres: number }[]) { for (const o of autres) if (!this.arrivees.has(o.nom) && o.progres >= this.tours * this.longueur) this.arrivees.set(o.nom, this.temps); }
  /** Du premier au dernier ; le joueur porte le nom 0. */
  classement(autres: readonly { nom: number; progres: number }[]): Coureur[] {
    const l: Coureur[] = [{ nom: 0, progres: this.faits * this.longueur + Math.max(0, this.prec), arrivee: this.arrivee }, ...autres.map((o) => ({ ...o, arrivee: this.arrivees.get(o.nom) ?? 0 }))];
    return l.sort((a, b) => (a.arrivee || Infinity) - (b.arrivee || Infinity) || b.progres - a.progres);
  }
  place(autres: readonly { nom: number; progres: number }[]) { return this.classement(autres).findIndex((c) => c.nom === 0) + 1; }
}
