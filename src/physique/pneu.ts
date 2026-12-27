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
const S_SOMMET = C * Math.tan(Math.PI / 2 / C);

/** Adhérence selon la température de la gomme (°C). */
export function effetTemperature(t: number): number {
  if (t < 55) return 0.86 + 0.14 * Math.sin((borne(t, 0, 55) / 55) * (Math.PI / 2)); // gomme routière : prête à 55 °C
  return t < 110 ? 1 : 1 - 0.005 * Math.min(t - 110, 60);
}

/** Une gomme qui glisse vite accroche moins : c'est ce qui rend un burn possible. */
export const effetGlissade = (vitesse: number) => 1 - 0.38 * lisse(3, 14, Math.abs(vitesse));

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
