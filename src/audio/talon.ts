// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Coup de gaz au rétrogradage : le conducteur (talon-pointe) ou la boîte relance le moteur pour accorder son régime au rapport inférieur.
 * C'est ce qui fait chanter un grand moteur au freinage : sans lui, gaz coupés, la voix s'étouffe juste au moment où le régime bondit.
 * Aucun son ajouté : on rouvre les gaz du moteur pour l'oreille, un quart de seconde, avec un léger dépassement de régime qui retombe en place.
 */
const MONTEE = 0.16, TENUE = 0.32;
export class Talon {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private t = Infinity; private force = 0; private duree = 0.3;
  /** Un rapport descend. `force` : tempérament du moteur, 0 à 1 ; `regime` en part du rupteur : discret bas dans les tours, plein au-delà des deux tiers ; `duree` (s) : brève avec un double embrayage, ample au talon-pointe. */
  declencher(force: number, regime: number, duree = 0.3) {
    const f = force * Math.min(1, Math.max(0, (regime - 0.22) / 0.42)); if (f <= 0.02) return;
    // Deux rapports coup sur coup : on repart de l'ouverture en cours, sans à-coup.
    const deja = this.ouverture; this.force = f; this.duree = duree; this.t = Math.min(1, Math.sqrt(deja / f)) * MONTEE * duree;
  }
  oublier() { this.t = Infinity; }
  get ouverture(): number {
    // Attaque franche, retombée deux fois plus longue.
    const t = this.t / this.duree; if (t >= 1) return 0;
    const u = t < MONTEE ? t / MONTEE : t < MONTEE + TENUE ? 1 : 1 - (t - MONTEE - TENUE) / (1 - MONTEE - TENUE);
    return this.force * (t < MONTEE ? u * u : u * u * (3 - 2 * u));
  }
  /** Gaz et régime à faire entendre ; jamais au rupteur, qui hacherait la note. */
  suivre(dt: number, charge: number, tours: number, rupteur: number): { charge: number; tours: number } {
    const o = this.ouverture; this.t += dt;
    return o <= 0 ? { charge, tours } : { charge: Math.max(charge, 0.85 * o), tours: Math.max(tours, Math.min(rupteur * 0.97, tours * (1 + 0.055 * o))) };
  }
}
