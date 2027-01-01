// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Adhérence commune d'une partie à plusieurs : bloquée par défaut, pour que personne ne gagne par un réglage. Le reste du réalisme (aides, boîte) et le type de pneus montés
 * restent à chacun. Le réglage personnel est mis de côté, enregistré tel quel, et rendu en quittant la partie.
 */
import { type Aides, GRIP, NIVEAUX } from "../physique/aides.ts";

/** Part de la gomme réelle dans une partie neuve : celle du niveau Réaliste. */
export const GOMME_COMMUNE = Math.round((NIVEAUX.sport.aides.adherence / GRIP) * 100) / 100;
/** Valeur reçue d'un autre joueur, bornée comme le curseur ; absente ou illisible : chacun la sienne. */
export const lireGomme = (x: unknown): number | undefined => (typeof x === "number" && Number.isFinite(x) ? Math.max(0.8, Math.min(2, x)) : undefined);

export class VerrouGomme {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private mienne: number | null = null; private posee = 0;
  get bloquee() { return this.mienne !== null; }
  /** Réglage personnel, bloqué ou non. */
  propre(a: Aides) { return this.mienne ?? a.adherence; }
  /** Niveau d'aide choisi : son adhérence devient la sienne, sans toucher à celle de la partie. */
  choisir(a: Aides, x: number) { if (this.mienne === null) a.adherence = x; else { this.mienne = x; a.adherence = this.posee; } }
  /** À chaque image : pose la gomme commune, ou rend la sienne au joueur. */
  suivre(a: Aides, commune: number | undefined) {
    const mienne = this.propre(a);
    if (commune === undefined) { a.adherence = mienne; this.mienne = null; } else { this.mienne = mienne; a.adherence = this.posee = commune * GRIP; }
  }
}
