// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Ce que la manette fait sentir de l'adhérence, déduit des pneus et des aides. La gâchette gauche parle du frein, la droite des gaz ; sur une manette
 * sans moteurs de gâchettes, les deux moteurs du corps disent la même chose. Une aide qui agit bat par coups séparés ; un pneu qui lâche sans aide gronde en continu.
 */
import { bruitFrein } from "./audio/freinage.ts";
import { cadenceAbs } from "./physique/equipements.ts";
import { borne, lisse } from "./physique/maths.ts";
import type { Vehicule } from "./physique/vehicule.ts";

export interface Retour {
  /** Gâchettes et moteurs du corps (gros à gauche, petit à droite), 0 à 1. */
  gauche: number; droite: number; fort: number; faible: number;
  /** Coups par seconde d'une aide au travail ; 0 : vibration continue. */
  cadence: number;
}
type Lu = Pick<Vehicule, "effortAv" | "effortAr" | "absActif" | "abs" | "u" | "electronique" | "masse" | "tcActif" | "vitesse" | "chute"> & { stabActive?: number };
/** Cadence de coupure d'un antipatinage : vive, on sent l'allumage haché dans la poignée. */
export const CADENCE_TC = 14;
const RIEN: Retour = { gauche: 0, droite: 0, fort: 0, faible: 0, cadence: 0 };

/** `gaz` et `frein` : commandes du joueur, 0 à 1. `mauvais` : une roue au moins sur l'herbe, la terre ou le gravier. */
export function retourManette(v: Lu, gaz: number, frein: number, mauvais: boolean): Retour {
  if (v.chute) return RIEN;
  const son = bruitFrein(v), lance = lisse(1.5, 5, Math.abs(v.u)), sol = mauvais && v.vitesse > 3 ? 0.35 : 0;
  // Antiblocage : c'est lui qu'il faut sentir, seul.
  if (son.battement > 0.05) return { gauche: 0.35 + 0.65 * son.battement, droite: 0, fort: 0.15 + 0.35 * son.battement, faible: 0.1 * son.battement, cadence: cadenceAbs(v.electronique.annee, v.masse) };
  let serre = 0, patine = 0, ripe = 0;
  for (const e of [v.effortAv, v.effortAr]) {
    const f = Math.hypot(e.fx, e.fy); if (f < 1) continue;
    const long = e.fx / f, exces = lisse(0.95, 2.6, e.usage), sens = v.u < -0.5 ? -1 : 1;
    if (long * sens < 0 && frein > 0.05) serre = Math.max(serre, exces * -long * sens); else if (long * sens > 0 && gaz > 0.05) patine = Math.max(patine, exces * long * sens);
    ripe = Math.max(ripe, exces * Math.sqrt(1 - long ** 2));
  }
  serre *= lance; ripe *= lance;
  const tc = lisse(0.04, 0.35, v.tcActif), esp = lisse(0.05, 0.4, v.stabActive ?? 0);
  // Une aide coupe ou freine : coups séparés, à droite pour les gaz, des deux côtés pour l'antidérapage.
  if (Math.max(tc, esp) > 0.05 && serre < 0.3) return { gauche: 0.5 * esp, droite: Math.max(0.25 + 0.5 * tc, 0.5 * esp), fort: 0.35 * esp + 0.4 * ripe, faible: Math.max(sol, 0.2 + 0.4 * tc), cadence: esp > tc ? 9 : CADENCE_TC };
  // Sans aide : la roue qui se bloque, celle qui patine, puis la caisse qui part. La plainte de la gomme prévient juste avant.
  return { gauche: 0.9 * serre, droite: 0.8 * patine, fort: borne(0.7 * serre + 0.45 * ripe + 0.25 * patine, 0, 0.9), faible: borne(0.16 * son.plainte + 0.45 * patine + 0.35 * ripe + sol, 0, 1), cadence: 0 };
}
