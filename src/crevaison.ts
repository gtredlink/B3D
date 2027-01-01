// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Pneus qui lâchent : crevaison au hasard, très rare, et éclatement d'un pneu usé jusqu'à la corde ou surchauffé par un burn. On peut continuer
 * à rouler sur le flanc, puis sur la jante : le pneu seul est à remplacer si l'on s'arrête vite, sinon la jante, puis l'aile y passent.
 * Repère : un pneu est crevé tous les 70 000 à 100 000 km, soit une crevaison pour 25 000 km en voiture ; moitié moins sur deux roues.
 */
import { borne, lisse } from "./physique/maths.ts";
import type { ToucheBordure } from "./physique/vehicule.ts";
import type { Carnet } from "./usure.ts";

/** `roue` : avant gauche, avant droit, arrière gauche, arrière droit ; moto : avant 0, arrière 1. `air` de 1 à 0. `jante` et `aile` : abîmées, de 0 à 1. */
export interface Creve { roue: number; air: number; vite: boolean; metres: number; jante: number; aile: number; /** Flanc coupé par un choc violent : jamais réparable. */ flanc?: true }
export const KM_CREVAISON = { voiture: 25_000, moto: 50_000 } as const;
/** Mètres roulés à plat avant que la gomme parte en lambeaux : au-delà, on roule sur la jante. */
export const METRES_GOMME = { voiture: 1500, moto: 600 } as const;
/** Mètres sur la jante avant qu'elle soit morte, puis que les lambeaux et le bas de caisse frottent. */
const METRES_JANTE = 2500;

export interface InstantPneus {
  genre: "voiture" | "moto"; metres: number; vitesse: number; lateral: number; frein: number;
  /** Vitesse de frottement de la gomme, m/s ; roues motrices à l'arrière ; hors route ou chemin. */
  frotte: number; arriere: boolean; terre: boolean;
  /** Faux en épreuve, sur circuit et au bac à sable : pas de crevaison due au hasard. */
  hasard: boolean;
}
export class SuiviPneus {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Secondes de frottement soutenu : la carcasse chauffe. */
  chauffe = 0;
  private h: () => number;
  constructor(h: () => number = Math.random) { this.h = h; }
  oublier() { this.chauffe = 0; }
  /** Rend « eclate » ou « creve » à l'instant où un pneu lâche, « jante » quand la gomme est partie. */
  pas(dt: number, c: Carnet, i: InstantPneus): "eclate" | "creve" | "jante" | null {
    const e = c.creve, deux = i.genre === "moto";
    if (e) {
      e.air = Math.max(0, e.air - dt / (e.vite ? 0.4 : 45)); if (e.air > 0.4) return null;
      const avant = e.metres; e.metres += i.metres * lisse(0.4, 0, e.air) * (1 + lisse(8, 25, i.vitesse));
      const seuil = METRES_GOMME[i.genre], sur = Math.max(0, e.metres - Math.max(seuil, avant));
      if (sur > 0) { e.jante = Math.min(1, e.jante + (sur / METRES_JANTE) * (i.terre ? 0.5 : 1)); if (e.jante > 0.35) e.aile = Math.min(1, e.aile + sur / (1.6 * METRES_JANTE)); }
      return avant < seuil && e.metres >= seuil ? "jante" : null;
    }
    this.chauffe = i.frotte > 5 ? Math.min(120, this.chauffe + dt * Math.min(1.5, i.frotte / 10)) : Math.max(0, this.chauffe - dt / 2);
    const use = c.use.pneus, calme = Math.abs(i.lateral) < 2.5 && i.frein < 0.3;
    // Usé à la corde, il finit par céder sous l'effort ; un burn interminable a raison d'un pneu sain.
    const risque = (i.frotte > 1 ? i.frotte * lisse(1.5, 2.6, use) * 0.02 : 0) + 0.12 * lisse(45, 100, this.chauffe) * (0.6 + use) + (i.metres > 0 ? (i.metres / 1000) * 0.15 * lisse(2, 3, use) : 0);
    // Jamais en virage appuyé, sauf si le joueur fait lui-même glisser la voiture à l'arrêt ou presque.
    if ((calme || i.vitesse < 8) && risque > 0 && this.h() < 1 - Math.exp(-risque * dt)) return this.lacher(c, deux, i.arriere, true);
    if (!i.hasard || !calme || i.vitesse < 3) return null;
    const p = (i.metres / 1000 / KM_CREVAISON[i.genre]) * (1 + 2 * lisse(0.8, 1.6, use)) * (i.terre ? 1.5 : 1);
    return this.h() < p ? this.lacher(c, deux, this.h() < 0.6, this.h() < 0.15) : null;
  }
  private lacher(c: Carnet, deux: boolean, arriere: boolean, vite: boolean) {
    c.creve = { roue: deux ? (arriere ? 1 : 0) : (arriere ? 2 : 0) + (this.h() < 0.5 ? 0 : 1), air: 1, vite, metres: 0, jante: 0, aile: 0 };
    this.chauffe = 0; return vite ? "eclate" as const : "creve" as const;
  }
}
/** Bordure de trottoir : à partir de cette allure (km/h), un pneu pris de front éclate ; en biais, il se coupe et se vide lentement. */
export const VITE_BORDURE = 50;
/** En biais, au-delà (km/h), la bordure coupe le flanc ; en dessous, elle perce ou décolle le talon. */
export const FLANC_COUPE = 80;
const FRONT = 0.5, BIAIS = 0.2; // sinus de l'angle avec la bordure : 30 et 12 degrés
/** Roue contre une bordure : éclatement, crevaison lente, ou gomme entamée quand on la frôle ou qu'on la monte doucement. */
export function heurterBordure(c: Carnet, t: ToucheBordure): "eclate" | "creve" | "use" | null {
  if (t.h < 0.06 || t.vitesse < 1) return null;
  const angle = t.face / t.vitesse, vite = t.vitesse * 3.6 > VITE_BORDURE;
  if (vite && angle >= BIAIS) {
    const eclate = angle >= FRONT; if (c.creve && (!eclate || c.creve.vite)) return null;
    c.creve = { roue: t.roue, air: 1, vite: eclate, metres: 0, jante: eclate ? 0.1 : 0, aile: 0, ...(!eclate && t.vitesse * 3.6 > FLANC_COUPE ? { flanc: true as const } : {}) }; return eclate ? "eclate" : "creve";
  }
  // Au pas, un trottoir ne coûte rien.
  const u = vite ? 0.05 : 0.06 * lisse(2.5, 12, t.face); if (u <= 0) return null;
  c.use.pneus += u; return "use";
}
/** Ce que la roue à plat change à la conduite : `mou` de 0 (gonflé) à 1 (à plat) ; `jante` : plus de gomme. */
export interface RoueAPlat { roue: number; mou: number; jante: boolean }
export const roueAPlat = (c: Carnet, genre: "voiture" | "moto"): RoueAPlat | undefined => c.creve && { roue: c.creve.roue, mou: 1 - c.creve.air, jante: c.creve.metres >= METRES_GOMME[genre] };
/** Adhérence qui reste et résistance ajoutée, pour la roue concernée. */
export const tenueAPlat = (p: RoueAPlat | undefined, roue: number) => (p && p.roue === roue ? 1 - (p.jante ? 0.55 : 0.34) * p.mou : 1);
export const traineAPlat = (p: RoueAPlat | undefined, roue: number) => (p && p.roue === roue ? (p.jante ? 0.07 : 0.045) * p.mou : 0);
export const nomRoue = (roue: number, moto: boolean) => (moto ? ["avant", "arrière"] : ["avant gauche", "avant droit", "arrière gauche", "arrière droit"])[roue] ?? "avant";
/** Mètres roulés à plat au-delà desquels la carcasse est cuite de l'intérieur. */
const METRES_CUIT = 300;
/** Mèche ou talon refait : crevaison lente, flanc et jante sains, à peine roulé à plat, et encore de la gomme. */
export const reparable = (e: Creve, use: number) => !e.vite && !e.flanc && e.jante <= 0.05 && e.metres < METRES_CUIT && use < 1;
export const COUT_MECHE = { piece: 10, main: 25 } as const;
/** Pneus à remplacer : un seul s'il en reste des presque neufs, sinon les deux du même essieu, qui doivent s'user ensemble. */
export const pneusAChanger = (use: number, moto: boolean) => (moto || use < 0.35 ? 1 : 2);
export const coutJante = (e: Creve, moto: boolean, neuf: number) => (e.jante > 0.05 ? Math.round((moto ? 220 + 0.012 * neuf : 90 + 0.006 * neuf) / 10) * 10 : 0);
/** `n` pneus, et la jante si elle a souffert. `train` : prix d'un train complet. */
export function coutCreve(e: Creve, train: number, moto: boolean, neuf: number, n = 1) {
  const pneu = Math.round((n * train) / (moto ? 2 : 4) / 10) * 10, jante = coutJante(e, moto, neuf);
  return { piece: pneu + jante, main: (e.jante > 0.05 ? 40 : 30) + 20 * (n - 1) };
}
export function lireCreve(x: unknown): Creve | undefined {
  if (!x || typeof x !== "object") return undefined; const o = x as Record<string, unknown>, n = (k: string, max: number) => (typeof o[k] === "number" && Number.isFinite(o[k]) ? borne(o[k] as number, 0, max) : 0);
  return { roue: Math.round(n("roue", 3)), air: n("air", 1), vite: o.vite === true, metres: n("metres", 1e6), jante: n("jante", 1), aile: n("aile", 1), ...(o.flanc === true ? { flanc: true as const } : {}) };
}
