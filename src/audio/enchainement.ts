// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Passage d'un rapport à l'embrayage, tel qu'on l'entend. La physique recale le moteur sur la boîte en quelques centièmes, gaz toujours ouverts : l'aiguille le supporte, l'oreille entend
 * une marche. Un vrai moteur a un volant : gaz lâchés, son régime tombe en un quart de seconde, s'arrondit en rejoignant la boîte, puis les gaz reviennent. En descendant, un filet de gaz le fait remonter.
 * Aucun son ajouté : seuls le régime et les gaz entendus changent, et ils rejoignent ceux du moteur sans à-coup.
 */
const DUREE = 0.62, /** Inertie entendue (s), deux étages. */ INERTIE = 0.055, FERME = 0.07, CREUX = 0.16, REPRISE = 0.36;
const doux = (x: number) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
export class Enchainement {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private t = Infinity; private monte = true; private a = 0; private b = 0; private part = 1;
  declencher(monte: boolean) { this.t = 0; this.monte = monte; }
  oublier() { this.t = Infinity; this.a = this.b = 0; this.part = 1; }
  suivre(dt: number, charge: number, tours: number): { charge: number; tours: number } {
    if (!this.a) this.a = this.b = tours;
    if (this.t >= DUREE) { this.a = this.b = tours; this.part = 1; return { charge, tours }; }
    this.t += dt;
    // L'inertie s'efface à la fin : le régime entendu redevient celui du moteur, sans saut.
    const reste = 1 - doux((this.t - DUREE * 0.55) / (DUREE * 0.45)), k = 1 - Math.exp(-dt / Math.max(1e-4, INERTIE * reste)); this.a += (tours - this.a) * k; this.b += (this.a - this.b) * k;
    if (this.monte) {
      // Gaz lâchés en montant le rapport, rendus en douceur. Deux passages rapprochés : on repart de l'ouverture en cours.
      const but = this.t < FERME + CREUX ? 1 - 0.84 * doux(this.t / FERME) : 0.16 + 0.84 * doux((this.t - FERME - CREUX) / REPRISE); this.part += (but - this.part) * (1 - Math.exp(-dt / 0.02));
      return { charge: charge * this.part, tours: this.b };
    }
    const elan = Math.max(0, this.a - this.b) / Math.max(600, tours); return { charge: Math.max(charge, Math.min(0.4, elan * 5)), tours: this.b };
  }
}
