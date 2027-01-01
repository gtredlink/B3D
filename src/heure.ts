// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Cycle jour-nuit : couleur du ciel, soleil, lune et éclairage selon l'heure. Aucun rendu ici. */
import { borne, lisse, melange } from "./physique/maths.ts";

export type ModeHeure = "jour" | "soir" | "nuit" | "cycle";
export const MODES_HEURE: Record<ModeHeure, { nom: string; heure: number }> = {
  jour: { nom: "Jour", heure: 10.5 }, soir: { nom: "Coucher de soleil", heure: 18.9 }, nuit: { nom: "Nuit", heure: 23 }, cycle: { nom: "Cycle jour-nuit", heure: 9 },
};
/** Durée d'une journée complète en mode cycle, en minutes réelles. */
export const DUREES_CYCLE: readonly [minutes: number, nom: string][] = [[6, "Très rapide (6 min)"], [12, "Rapide (12 min)"], [24, "Normale (24 min)"], [60, "Lente (1 h)"], [180, "Très lente (3 h)"], [1440, "Temps réel (24 h)"]];
export const avancerHeure = (h: number, dt: number, minutesParJour = 24) => (h + (dt * 24) / (minutesParJour * 60)) % 24;
export const texteHeure = (h: number) => { const m = Math.floor(h * 60) % 1440; return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`; };

/** Affluence sur les routes selon l'heure : creux de la nuit, pointes de 8 h et de 17 h 30, petit pic de midi. 1 au plus fort. */
const AFFLUENCE: readonly (readonly [heure: number, part: number])[] = [[0, 0.2], [2, 0.12], [4.5, 0.12], [6, 0.4], [7.5, 0.95], [8.5, 1], [10, 0.7], [11.5, 0.72], [12.5, 0.85], [14, 0.7], [16, 0.85], [17.5, 1], [18.5, 0.95], [20, 0.6], [22, 0.35], [24, 0.2]];
export function affluence(heure: number): number {
  const h = ((heure % 24) + 24) % 24, i = AFFLUENCE.findIndex(([a]) => a > h), [a, p] = AFFLUENCE[i - 1], [b, q] = AFFLUENCE[i];
  return melange(p, q, lisse(a, b, h));
}

type C3 = [number, number, number];
export interface EtatCiel {
  /** 0 en plein jour, 1 en pleine nuit : allume phares, lampadaires et fenêtres. */
  nuit: number;
  /** Direction unitaire vers l'astre qui éclaire : soleil, puis lune. */
  astre: C3; lune: boolean;
  couleurAstre: C3; intensiteAstre: number;
  ambiante: number; couleurCiel: C3; couleurSol: C3;
  zenith: C3; horizon: C3;
}

const mel = (a: C3, b: C3, t: number): C3 => [melange(a[0], b[0], t), melange(a[1], b[1], t), melange(a[2], b[2], t)];

export function etatCiel(heure: number): EtatCiel {
  const a = ((heure - 6) / 12) * Math.PI, haut = Math.sin(a);
  const jour = lisse(-0.10, 0.28, haut), nuit = 1 - lisse(-0.12, 0.10, haut);
  // Rougeoiement quand le soleil frôle l'horizon.
  const rouge = borne(1 - Math.abs(haut - 0.06) / 0.32, 0, 1) ** 1.4;
  const lune = haut < -0.09;
  const x = -Math.cos(a), brut: C3 = lune ? [-x * 0.8, 0.35 + -haut * 0.75, -0.45] : [x, Math.max(0.16, haut * 1.1), 0.45];
  const n = Math.hypot(...brut), astre: C3 = [brut[0] / n, brut[1] / n, brut[2] / n];
  // L'éclairage direct s'annule au passage du soleil à la lune : pas de saut d'ombre.
  const force = lune ? 0.42 * lisse(0.09, 0.3, -haut) : 2.9 * lisse(-0.09, 0.3, haut);
  return {
    nuit, astre, lune,
    couleurAstre: lune ? [0.62, 0.74, 1] : mel([1, 0.94, 0.82], [1, 0.52, 0.24], rouge), intensiteAstre: force,
    ambiante: melange(0.36, 1.12, jour),
    couleurCiel: mel(mel([0.30, 0.40, 0.68], [0.74, 0.85, 1], jour), [0.86, 0.62, 0.62], rouge * 0.5),
    couleurSol: mel([0.10, 0.12, 0.17], [0.49, 0.54, 0.35], jour),
    zenith: mel(mel([0.008, 0.016, 0.05], [0.14, 0.38, 0.72], jour), [0.20, 0.22, 0.46], rouge * 0.6),
    horizon: mel(mel([0.035, 0.055, 0.11], [0.68, 0.81, 0.92], jour), [0.96, 0.50, 0.26], rouge * 0.75),
  };
}
