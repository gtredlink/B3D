// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Avertisseur « deux-tons » des véhicules de secours français : deux notes tenues qui alternent, sans glissement.
 * Timbre volontairement rond (fondamentale et deux harmoniques faibles, passe-bas) : on l'entend sans qu'il fatigue.
 */
import type { RoleSecours } from "../voituresSecours.ts";

export type RoleSirene = RoleSecours | "police";

/** Notes (Hz) et nombre d'alternances complètes par minute. Pompiers : un ton d'écart ; ambulance : une quinte. */
export const DEUX_TONS: Record<"pompier" | "ambulance" | "police", { grave: number; aigu: number; cadence: number }> = {
  pompier: { grave: 435, aigu: 488, cadence: 55 },
  ambulance: { grave: 435, aigu: 651, cadence: 55 },
  police: { grave: 435, aigu: 580, cadence: 55 },
};
export const HARMONIQUES = [1, 0.22, 0.08] as const;
/** Coupure du passe-bas, Hz, et volume : sous le moteur en accélération, au-dessus au ralenti. */
export const COUPURE = 1500, VOLUME_SIRENE = 0.085;
/** Niveau selon la distance (m) : plein à 12 m, à peu près moitié moins fort à chaque doublement, inaudible à 900 m. */
export const forceSirene = (d: number) => Math.min(1, 12 / Math.max(1, d)) ** 0.85 * Math.max(0, 1 - d / 900);
export const tonsDe = (role: RoleSirene) => DEUX_TONS[role === "ambulance" || role === "police" ? role : "pompier"];
/** Note jouée à l'instant `t` (s) depuis la mise en route. */
export function tonSirene(role: RoleSirene, t: number): number {
  const d = tonsDe(role), periode = 60 / d.cadence; return t % periode < periode / 2 ? d.grave : d.aigu;
}

export class Sirene {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private lp: BiquadFilterNode; private osc: OscillatorNode; private gain: GainNode; private depart = -1; private note = 0;
  constructor(c: AudioContext, sortie: AudioNode) {
    this.osc = c.createOscillator(); this.gain = c.createGain(); this.gain.gain.value = 0;
    this.osc.setPeriodicWave(c.createPeriodicWave(new Float32Array(HARMONIQUES.length + 1), new Float32Array([0, ...HARMONIQUES])));
    const lp = this.lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = COUPURE; lp.Q.value = 0.5;
    this.osc.connect(lp).connect(this.gain).connect(sortie); this.osc.start();
  }
  /** `force` : 1 tout près, moins quand elle s'éloigne. */
  suivre(t: number, role: RoleSirene | null, force = 1) {
    this.gain.gain.setTargetAtTime(role ? VOLUME_SIRENE * force : 0, t, 0.05);
    // De loin, l'air et les murs mangent les aigus.
    if (role) this.lp.frequency.setTargetAtTime(COUPURE * (0.4 + 0.6 * force ** 0.5), t, 0.1);
    if (!role) { this.depart = -1; return; }
    if (this.depart < 0) { this.depart = t; this.note = 0; }
    const n = tonSirene(role, t - this.depart);
    // Passage d'une note à l'autre en une dizaine de millisecondes : net, mais sans claquement.
    if (n !== this.note) { this.note = n; this.osc.frequency.setTargetAtTime(n, t, 0.006); }
  }
}
