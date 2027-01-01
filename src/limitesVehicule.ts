// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Ce qu'une voiture ou une moto du catalogue peut faire, tiré de sa fiche avec les mêmes formules que la conduite du joueur (`physique/`) :
 * couple, rapports, rendement, masse, air, appui, pneus, freins, pluie. Sert aux pilotes de la circulation sur circuit : jamais au-delà.
 */
import type { FicheMoto } from "./motos.ts";
import { adherenceBornee, GRIP_PILOTES } from "./physique/aides.ts";
import { densiteAir, G, table } from "./physique/maths.ts";
import { tenueMouillee } from "./physique/pneu.ts";
import type { FicheVoiture } from "./voitures.ts";

export interface Limites {
  masse: number;
  /** Adhérence en virage, rapportée au poids. */
  lat: number;
  /** Freinage au sol, m/s². */
  frein: number;
  /** Poussée nette du moteur sur le plat, m/s², par m/s de vitesse : gaz ouverts en grand, air et roulement déduits. */
  pousse: Float32Array;
  /** Freinage de l'air, m/s² par (m/s)² ; appui, m/s² par (m/s)². */
  air: number; appui: number;
  /** Vitesse de mise en appui, m/s³ : une auto s'inscrit plus vite qu'une moto ne bascule. */
  vivacite: number;
  /** Part d'un dévers favorable dont le véhicule profite : l'angle qu'un motard accepte ne dépend pas du dévers. */
  devers: number;
}
const ALTITUDE = 480;
/** Part des pneus qu'un excellent pilote tient tout un tour : le reste corrige bosses, transferts de charge et imprécisions. */
export const TENUE = { voiture: 0.9, moto: 0.8 } as const;
/** Ce que le volant laisse vraiment prendre de la gomme, mesuré au banc (`banc-plateau.mts`) : les pilotes ne demandent pas plus. */
const MENAGE = 0.93;
const poids = (p: { chargeRef: number }, charge: number) => 1 - 0.06 * (Math.min(3, Math.max(0.2, charge / p.chargeRef)) - 1);

export function limitesVoiture(f: FicheVoiture, pluie = false): Limites {
  const m = f.masse + f.pilote, b = f.cgArriere, a = f.empattement - b, sol = (pluie ? 0.65 : 1) * adherenceBornee(f, GRIP_PILOTES) * MENAGE, rho = densiteAir(ALTITUDE), h = f.cgHauteur;
  const essieu = (p: FicheVoiture["pneuAvant"], part: number) => { const N = (m * G * part) / 2, transfert = Math.min(0.9, (2 * h) / f.voie) * 0.5; return p.mu * sol * (pluie ? tenueMouillee(p, N, 30) : 1) * ((1 + transfert) * poids(p, N * (1 + transfert)) + (1 - transfert) * poids(p, N * (1 - transfert))) / 2; };
  const muAv = essieu(f.pneuAvant, b / f.empattement), muAr = essieu(f.pneuArriere, a / f.empattement), lat = Math.min(muAv, muAr) * TENUE.voiture, long = (f.pneuAvant.long ?? 1), mot = (f.pneuArriere.motricite ?? f.pneuArriere.long ?? 1);
  const freinRoues = (2 * (f.freinAvant + f.freinArriere)) / f.rayonRoue / m, frein = Math.min(freinRoues * 0.95, Math.min(muAv, muAr) * long * G * TENUE.voiture);
  const demults = f.hybride ? [f.hybride.reduction] : f.rapports.map((r) => r * f.finale), alti = f.electrique || f.hybride ? 1 : f.turbo ? (rho / 1.2) ** 0.35 : (rho / 1.2) ** 0.85, air = (0.5 * rho * f.scx) / m;
  const part = f.transmission === "integrale" ? 1 : f.transmission === "traction" ? b / f.empattement : a / f.empattement;
  const pousse = Float32Array.from({ length: 121 }, (_, v) => {
    const w = Math.max(v, 4) / f.rayonRoue; let F = 0;
    for (const d of demults) { const t = Math.max(f.ralenti, (w * d * 60) / (2 * Math.PI)); if (t <= f.rupteur) F = Math.max(F, (f.hybride ? Math.min(f.hybride.coupleNm, (Math.max(...f.couple.map(([t, n]) => t * n)) * Math.PI) / 30 / (w * d)) : table(f.couple, t) * alti) * d * 0.92 * (f.rendement ?? 1) / f.rayonRoue); }
    if (f.bride && v * 3.6 > f.bride) F = 0;
    // Propulsion : l'arrière se charge en accélérant ; traction : l'avant se déleste.
    let aMax = Infinity; if (part < 1) { const mu = (f.transmission === "traction" ? muAv * long : muAr * mot) * 0.95, k = (h / f.empattement) * mu; aMax = (mu * part * G) / (f.transmission === "traction" ? 1 + k : 1 - k); } else aMax = Math.min(muAv, muAr) * mot * G * 0.95;
    // Les passages de rapport coûtent un peu de poussée, davantage en bas.
    return Math.min((F / m) * (f.doubleEmbrayage || f.electrique ? 0.97 : 0.935), aMax) - air * v * v - 0.015 * G;
  });
  return { masse: m, lat, frein, pousse, air, appui: f.appuiAero ? (0.5 * rho * f.appuiAero) / m : 0, vivacite: 13, devers: 1 };
}

export function limitesMoto(f: FicheMoto, pluie = false): Limites {
  const m = f.masse + f.pilote, rho = densiteAir(ALTITUDE), sol = (pluie ? 0.65 : 1) * GRIP_PILOTES * MENAGE, b = f.cgArriere, a = f.empattement - b, h = f.cgHauteur, mu = Math.min(f.pneuAvant.mu, f.pneuArriere.mu) * sol;
  const lat = Math.tan(Math.min(f.angleMax - 0.08, Math.atan(mu * 0.9))) * TENUE.moto, air = (0.5 * rho * f.scx) / m;
  // Freinage : la roue arrière décolle avant que le pneu avant ne lâche sur le sec.
  const frein = Math.min((f.freinAvant / f.rayonAvant + f.freinArriere / f.rayonArriere) / m, (a / h) * G * 0.72, mu * G * 0.85), alti = f.electrique ? 1 : (rho / 1.2) ** 0.85;
  const pousse = Float32Array.from({ length: 121 }, (_, v) => {
    const w = Math.max(v, 4) / f.rayonArriere; let F = 0;
    for (const r of f.rapports) { const d = r * f.primaire * f.finale, t = Math.max(f.ralenti, (w * d * 60) / (2 * Math.PI)); if (t <= f.rupteur) F = Math.max(F, (table(f.couple, t) * alti * d * 0.92) / f.rayonArriere); }
    if (f.vmaxBride && v * 3.6 > f.vmaxBride) F = 0;
    return Math.min((F / m) * 0.87, (b / h) * G * 0.72, mu * G * 0.8) - air * v * v - 0.015 * G;
  });
  return { masse: m, lat, frein, pousse, air, appui: f.appuiAero ? (0.5 * rho * f.appuiAero) / m : 0, vivacite: 9, devers: 0 };
}
/** Poussée nette (m/s²) à la vitesse `v`. */
export const poussee = (l: Limites, v: number): number => { const i = Math.min(119, Math.max(0, Math.floor(v))), t = Math.min(1, v - i); return l.pousse[i] + (l.pousse[i + 1] - l.pousse[i]) * t; };
