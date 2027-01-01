// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import { borne, lisse } from "./maths.ts";

export interface FichePneu {
  /** Adhérence maximale sur bitume sec, pneu à température. */
  mu: number;
  /** Rigidité de dérive, par newton de charge et par radian. */
  derive: number;
  /** Poussée due à l'inclinaison, par newton de charge et par radian. */
  carrossage: number;
  /** Rigidité longitudinale, par newton de charge et par unité de glissement. */
  glissement: number;
  /** Distance (m) que le pneu doit parcourir pour établir sa force latérale. */
  relaxation: number;
  /** Charge de référence (N) : au-delà, le pneu perd un peu d'adhérence relative. */
  chargeRef: number;
  /** Voitures : adhérence en ligne (freinage, motricité) rapportée à l'adhérence en virage. 1 si absent. */
  long?: number;
  /** Voitures : adhérence à l'accélération, même rapport (pneu arrière large, chauffé, posé par le transfert de charge). `long` si absent. */
  motricite?: number;
  /** Voitures : largeur (mm) et type de gomme, qui font la tenue sous la pluie (voir pneusVoitures.ts). */
  largeur?: number; gomme?: Gomme;
  /** Pneus de la boutique (`pneumatiques.ts`), rapportés à la monte d'origine : tenue sous la pluie en plus de `mu`, vitesse où l'eau n'est plus chassée. */
  mouille?: number; eau?: number;
  /** Adhérence à froid, °C où la gomme est prête, °C où elle surchauffe, perte par degré. Absent : gomme routière. */
  temperature?: readonly [number, number, number, number];
}

/** Route : sculptures profondes, silice. Semi : presque lisse. Ancienne : gomme et dessin d'avant 1990. Terrain : gros pavés. Lourd : camions et bus. */
export type Gomme = "route" | "sport" | "semi" | "ancienne" | "terrain" | "lourd";
/** Tenue sur route mouillée à basse vitesse, rapportée à celle du sol, puis part perdue à grande vitesse quand l'eau n'est plus chassée. */
const PLUIE: Record<Gomme, readonly [number, number]> = { route: [1.15, 0.2], sport: [1.12, 0.25], semi: [0.97, 0.38], ancienne: [0.97, 0.26], terrain: [1.0, 0.2], lourd: [1.1, 0.12] };

/**
 * Tenue du pneu sur une route mouillée, rapportée à l'adhérence du sol mouillé. `charge` : poids porté à l'arrêt (N) ; `vitesse` en m/s.
 * Un pneu large et peu chargé flotte plus tôt : il a davantage d'eau à chasser et moins de poids pour le faire.
 */
export function tenueMouillee(p: FichePneu, charge: number, vitesse: number): number {
  const [base, perte] = PLUIE[p.gomme ?? "route"], appui = charge / (p.largeur ?? 205), flotte = 27 * (p.eau ?? 1) * borne(appui / 17, 0.5, 2.2) ** 0.35;
  return base * (p.mouille ?? 1) * (1 - perte * lisse(0.45 * flotte, 1.55 * flotte, Math.abs(vitesse)));
}

export interface Effort {
  fx: number;
  fy: number;
  /** Glissement rapporté à celui du sommet : 1 = limite, au-delà le pneu décroche. */
  usage: number;
  /** Part de l'adhérence disponible réellement utilisée, de 0 à 1. */
  part: number;
}

const C = 1.45; // forme de la courbe : montée, sommet, puis perte d'environ 25 % en glissade
export const S_SOMMET = C * Math.tan(Math.PI / 2 / C);

/** Adhérence selon la température de la gomme (°C). */
export function effetTemperature(t: number, gomme?: FichePneu["temperature"]): number {
  if (gomme) { const [froid, prete, chaude, perte] = gomme; return t < prete ? froid + (1 - froid) * Math.sin((borne(t, 0, prete) / prete) * (Math.PI / 2)) : t < chaude ? 1 : 1 - perte * Math.min(t - chaude, 50); }
  if (t < 55) return 0.86 + 0.14 * Math.sin((borne(t, 0, 55) / 55) * (Math.PI / 2)); // gomme routière : prête à 55 °C
  return t < 110 ? 1 : 1 - 0.005 * Math.min(t - 110, 60);
}

/** Une gomme qui glisse vite chauffe et accroche un peu moins. Avec la perte de la courbe (un quart), une roue bloquée ou qui patine garde les deux tiers de son adhérence, comme sur route sèche. */
export const effetGlissade = (vitesse: number) => 1 - 0.12 * lisse(3, 14, Math.abs(vitesse));

/**
 * Force du pneu avec glissements combinés : freiner et tourner puisent dans la même réserve.
 * kappa : glissement longitudinal ; tanAlpha : dérive ; gamma : inclinaison par rapport au sol.
 */
export function forcePneu(
  p: FichePneu, charge: number, kappa: number, tanAlpha: number, gamma: number, muSol: number,
): Effort {
  if (charge <= 0) return { fx: 0, fy: 0, usage: 0, part: 0 };
  const ratio = borne(charge / p.chargeRef, 0.2, 3.0);
  const mu = p.mu * muSol * (1 - 0.06 * (ratio - 1));
  const sx = (p.glissement * kappa) / mu;
  const sy = (-p.derive * tanAlpha + p.carrossage * gamma) / mu;
  const s = Math.hypot(sx, sy);
  if (s < 1e-9) return { fx: 0, fy: 0, usage: 0, part: 0 };
  const f = mu * charge * Math.sin(C * Math.atan(s / C));
  return { fx: (f * sx) / s, fy: (f * sy) / s, usage: s / S_SOMMET, part: Math.sin(C * Math.atan(s / C)) };
}
