// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Vie du moteur lui-même, à part de la vidange : zone rouge, moteur poussé à froid, vidange en retard et préparation l'usent.
 * Tout prévient longtemps avant la casse : cliquetis, cognement, voyant, message. Un moteur électrique n'est pas concerné.
 */
import { borne, lisse } from "./physique/maths.ts";
import type { Carnet } from "./usure.ts";

/** Durée de vie d'un moteur suivi, km : au-delà il est fatigué, pas cassé. */
export const VIE_MOTEUR = { voiture: 380_000, moto: 130_000 } as const;
/** Secondes de rupteur, cumulées par petites touches, qu'un moteur sain encaisse dans sa vie. */
const RESERVE = 1500;
/** Une seconde au rupteur vieillit l'huile comme autant de kilomètres. */
const KM_HUILE = 40;
export type Cause = "rupteur" | "froid" | "vidange" | "ancien";
export const CAUSES: Record<Cause, string> = { rupteur: "trop de zone rouge", froid: "poussé à froid", vidange: "vidange dépassée", ancien: "maltraité avant vous" };

export interface InstantMoteur {
  /** Régime en part du rupteur, gaz de 0 à 1, mètres parcourus. */
  regime: number; gaz: number; metres: number;
  tourne: boolean; genre: "voiture" | "moto";
  /** Échelle d'usure choisie, 0 = aucune ; intervalle de vidange, km ; contrainte de la préparation, 1 = origine. */
  fois: number; vidange: number; contrainte: number;
  /** Faux là où aucune dépanneuse ne viendrait (bac à sable, épreuve) : le moteur souffre sans jamais casser. */
  cassable: boolean;
}
export const usureMoteur = (c: Pick<Carnet, "moteur">) => borne(c.moteur ?? 0, 0, 1);

export class SuiviMoteur {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Secondes de suite au rupteur ; température, de 0 (froid) à 1. */
  tenu = 0; chaud = 0;
  private dit = false;
  oublier() { this.tenu = 0; this.chaud = 0; this.dit = false; }
  /** Fait vieillir le moteur d'un pas. Rend « souffre » quand le rupteur est tenu trop longtemps, « casse » à l'instant où il lâche. */
  pas(dt: number, c: Carnet, i: InstantMoteur): "souffre" | "casse" | null {
    if (!i.tourne || c.casse) { this.chaud = Math.max(0, this.chaud - dt / 900); this.tenu = 0; return null; }
    this.chaud = Math.min(1, this.chaud + (dt / 150) * (0.4 + i.regime));
    // Le rupteur coupe et rend : le régime oscille juste dessous.
    const rouge = lisse(0.93, 0.985, i.regime) * (i.gaz > 0.1 || i.regime > 1.02 ? 1 : 0.3);
    this.tenu = rouge > 0.4 ? this.tenu + dt * rouge : Math.max(0, this.tenu - 3 * dt); if (this.tenu < 3) this.dit = false;
    if (!i.fois) return null;
    const retard = borne((c.use.revision ?? 0) - 1, 0, 2), temps = Math.min(2, Math.max(1, i.fois ** 0.2)), km = (i.metres / 1000) * i.fois;
    const s = { rupteur: 0, froid: 0, vidange: 0, ancien: 0 };
    s.rupteur = (dt * rouge * temps * Math.sqrt(i.contrainte) * (1 + 14 * lisse(20, 75, this.tenu)) * (1 + retard)) / RESERVE;
    s.froid = (dt * temps * lisse(0.55, 0.9, i.regime) * i.gaz * (1 - lisse(0.15, 0.5, this.chaud)) * 0.3) / RESERVE;
    const usage = (km / VIE_MOTEUR[i.genre]) * (0.5 + 1.2 * i.gaz * i.regime ** 2) * i.contrainte ** 0.7; s.vidange = usage * 10 * retard;
    c.use.revision = Math.min(3, c.use.revision + (dt * rouge * temps * KM_HUILE + s.froid * RESERVE * 20) / i.vidange);
    const avant = usureMoteur(c); let m = avant + s.rupteur + s.froid + s.vidange;
    // L'âge seul fatigue le moteur, il ne le casse pas.
    if (m < 0.8) m = Math.min(0.8, m + usage);
    c.moteur = Math.min(i.cassable ? 1 : 0.95, m);
    for (const k of Object.keys(s) as Cause[]) if (s[k] > 0) (c.causes ??= {})[k] = (c.causes[k] ?? 0) + s[k];
    if (c.moteur >= 1) { c.casse = true; this.tenu = 0; return "casse"; }
    if (this.tenu > 8 && !this.dit) { this.dit = true; return "souffre"; }
    return null;
  }
}
/** Ce qui a le plus abîmé ce moteur, s'il y a de quoi le dire. */
export function causePrincipale(c: Carnet): string | null {
  const l = (Object.keys(CAUSES) as Cause[]).map((k) => [k, c.causes?.[k] ?? 0] as const).sort((a, b) => b[1] - a[1]);
  return l[0][1] > 0.08 ? CAUSES[l[0][0]] : null;
}
/** Puissance qui reste à un moteur fatigué. */
export const souffleMoteur = (c: Carnet) => 1 - 0.18 * lisse(0.5, 1, usureMoteur(c));
/** Paliers : bruit et voyant, réfection conseillée, moteur à remplacer. */
export const PALIER_VOYANT = 0.6, PALIER_REFECTION = 0.5;
/**
 * Moteur remplacé, ou refait tant qu'il tourne encore. Repères : 3 000 à 5 000 € posé sur une citadine, environ 8 000 € sur une compacte sportive,
 * plusieurs dizaines de milliers sur une voiture d'exception.
 */
export function coutMoteur(genre: "voiture" | "moto", neuf: number, casse: boolean) {
  const plein = Math.min(120_000, genre === "moto" ? 500 + 0.28 * neuf : 600 + 0.18 * neuf), t = Math.round((plein * (casse ? 1 : 0.4)) / 10) * 10, main = Math.round((t * (casse ? 0.25 : 0.6)) / 10) * 10;
  return { piece: t - main, main };
}
/** Jeu aux soupapes : surtout de la main-d'œuvre. Échappement percé : ligne complète posée. */
export function coutBruit(quoi: "poussoirs" | "silencieux", genre: "voiture" | "moto", neuf: number) {
  const c = coutMoteur(genre, neuf, true), plein = c.piece + c.main, t = Math.round((quoi === "poussoirs" ? 60 + 0.055 * plein : 120 + 0.1 * plein) / 10) * 10, main = Math.round((t * (quoi === "poussoirs" ? 0.8 : 0.3)) / 10) * 10;
  return { piece: t - main, main };
}
