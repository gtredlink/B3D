// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Tête du conducteur dans un choc, en vue intérieure : la voiture s'arrête, elle continue. La ceinture la retient puis la ramène.
 * En avant dans un choc de face, vers le côté touché, un peu en arrière (appui-tête) quand on est percuté par-derrière.
 */
/** Course au plus, m : en avant retenu par la ceinture seule, puis par le coussin gonflé, de côté avant la vitre, en arrière avant l'appui-tête. */
export const COURSE_TETE = { avant: 0.24, coussin: 0.15, cote: 0.15, arriere: 0.07 } as const;
/** Rappel du cou et de la ceinture, rad/s : au plus loin après un dixième de seconde, revenu en une demi-seconde. */
const RAPPEL = 9;
const borner = (x: number, moins: number, plus: number) => (x >= 0 ? plus * Math.tanh(x / plus) : -moins * Math.tanh(-x / moins));

export class InertieTete {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Écart libre, m, et sa vitesse : x à droite, z vers l'arrière. */
  private ex = 0; private ez = 0; private vx = 0; private vz = 0;
  /** La caisse gagne (dvx, dvz) m/s, repère du véhicule : la tête part à l'opposé. */
  lancer(dvx: number, dvz: number) {
    const k = 0.4, v = Math.hypot(dvx, dvz), f = v > 1.2 ? k * Math.min(1, 22 / v) : 0; // un frôlement ne bouge pas la tête
    this.vx -= dvx * f; this.vz -= dvz * f;
  }
  avancer(dt: number) {
    for (let n = Math.ceil(dt / 0.004), h = dt / Math.max(1, n); n > 0; n--) {
      this.vx += (-RAPPEL * RAPPEL * this.ex - 2 * RAPPEL * this.vx) * h; this.vz += (-RAPPEL * RAPPEL * this.ez - 2 * RAPPEL * this.vz) * h;
      this.ex += this.vx * h; this.ez += this.vz * h;
    }
    if (!this.actif && Math.hypot(this.vx, this.vz) < 1e-3) this.coussin = false;
  }
  /** Coussin de face gonflé : il arrête la tête plus tôt. */
  coussin = false;
  raz() { this.coussin = false; this.ex = this.ez = this.vx = this.vz = 0; }
  get actif() { return Math.abs(this.ex) + Math.abs(this.ez) > 1e-4; }
  get x() { return borner(this.ex, COURSE_TETE.cote, COURSE_TETE.cote); }
  get z() { return borner(this.ez, this.coussin ? COURSE_TETE.coussin : COURSE_TETE.avant, COURSE_TETE.arriere); }
}
