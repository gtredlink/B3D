// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Burn : à l'arrêt, sans antipatinage, frein et gaz ensemble. Le pilote retient la machine par l'essieu qui ne pousse pas et laisse tourner l'autre ; frein lâché, elle part.
 * Les roues motrices brûlent leur gomme : elle fond et tient moins. Il allège aussi l'appui dessus (pieds au sol à moto), juste assez pour que l'autre essieu tienne : une machine bien menée reste sur place.
 */
import { borne } from "./maths.ts";

/** Ce que garde au mieux une gomme qui fond ; marge de l'essieu qui retient. */
const FONDUE = 0.62, MARGE = 0.7;
/** Part de la force du moteur qu'on laisse à la gomme : un petit moteur patine aussi, le pilote joue de l'embrayage et déleste. */
const FORCE = 0.55;

export const veutBruler = (gaz: number, frein: number, vitesse: number, rapport: number) => gaz > 0.3 && frein > 0.3 && vitesse < 3 && rapport > 0;

/** Part de la gomme des roues motrices, 1 hors burn. `tenir`, `pousse` : ce que peuvent l'essieu retenu et l'essieu moteur sur ce sol ; `moteur` : ce que le moteur pousse en première (N). */
export function fondre(part: number, brule: boolean, tenir: number, pousse: number, moteur: number, dt: number): number {
  const vise = brule ? borne(Math.min(MARGE * tenir, FORCE * moteur) / Math.max(1, pousse), 0.03, FONDUE) : 1;
  return part + borne(vise - part, -12 * dt, 2.5 * dt);
}
