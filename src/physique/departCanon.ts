// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Départ canon, tel que le font les véhicules qui en ont un : à l'arrêt, boîte en Sport (ou première engagée en manuelle), frein et gaz à fond ensemble.
 * Le calculateur débraye, tient le régime de départ et laisse monter la suralimentation ; frein lâché, l'embrayage mord et les gaz se dosent sur le glissement des roues.
 * Ni puissance ni adhérence en plus : le gain vient du régime, du turbo et du glissement. Seuls les modèles de `DEPART_CANON` (`equipements.ts`) l'ont.
 */
import { borne, lisse } from "./maths.ts";
import type { Effort } from "./pneu.ts";

/** Pédale considérée à fond ; gaz au-dessous desquels on renonce ; frein au-dessous duquel il est lâché. */
const A_FOND = 0.9, RENONCE = 0.8, LACHE = 0.3;
/** Temps d'appui avant que le départ soit prêt (s), et allure où il rend la main (m/s). */
export const APPUI_CANON = 0.3, FIN_CANON = 80 / 3.6;
/** Part du rupteur à tenir, pour un moteur qui respire seul. Un turbo souffle déjà plus bas, mais le régime ne peut que l'aider. */
const PART_REGIME = 0.58;

export interface EtatCanon {
  /** Modèle équipé, en état de marche, boîte en Sport ou première engagée en manuelle. */
  pret: boolean;
  gaz: number; frein: number;
  vitesse: number; rapport: number;
}

export class DepartCanon {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private phase: "repos" | "appui" | "arme" | "part" = "repos";
  private t = 0;
  /** Départ en cours : l'embrayage glisse à la limite des pneus, le moteur pousse plus qu'ils ne passent. */
  sature = false;
  /** Frein et gaz tenus : embrayage ouvert, véhicule immobile. */
  get tenu() { return this.phase === "appui" || this.phase === "arme"; }
  get arme() { return this.phase === "arme"; }
  /** Frein lâché : départ en cours. */
  get part() { return this.phase === "part"; }

  /** Le véhicule en a un, prêt à servir : frein et gaz ensemble lui reviennent. */
  pret = false;

  oublier() { this.phase = "repos"; this.t = 0; this.sature = false; }

  suivre(e: EtatCanon, dt: number) {
    this.pret = e.pret;
    if (!e.pret || e.rapport < 1) return this.oublier();
    if (this.phase === "part") { if (e.gaz < RENONCE || e.frein > LACHE || e.vitesse > FIN_CANON) this.oublier(); return; }
    if (e.gaz < RENONCE || e.vitesse > 1) return this.oublier();
    if (this.phase === "arme") { if (e.frein < LACHE) this.phase = "part"; return; }
    if (e.gaz < A_FOND || e.frein < A_FOND || e.rapport !== 1) return this.oublier();
    this.phase = "appui"; this.t += dt;
    if (this.t >= APPUI_CANON) this.phase = "arme";
  }
}

/** Régime tenu avant le départ : jamais sous celui d'un bon départ au pied. */
export const regimeCanon = (auPied: number, rupteur: number) => Math.max(auPied, PART_REGIME * rupteur);

/** Gaz qui tiennent ce régime, embrayage ouvert. */
export const tenirRegime = (tours: number, vise: number) => borne((vise + 150 - tours) / 300, 0, 1);

/**
 * Poussée qu'une roue peut passer au sol (N), estimée comme le fait un calculateur : ce qu'elle transmet, rapporté à ce que dit son glissement du moment.
 * Près du sommet, on en rend un peu pour que la roue ne parte pas.
 */
export function pousseTenable({ fx, fy, usage, part }: Effort, charge: number): number {
  if (part < 0.02) return charge * 0.9;
  const tenue = Math.hypot(fx, fy) / part;
  return Math.sqrt(Math.max(0, tenue * tenue - fy * fy)) * borne(1 - 1.5 * (usage - 1), 0.5, 1.05);
}

/**
 * Part de cette poussée que l'embrayage sait tenir. `exces` : couple disponible rapporté à ce que les roues passent ; `elan` : inertie du moteur ramenée à celle des roues.
 * Un gros couple et un moteur lourd demandent une marge, sinon les roues s'emballent ; un moteur électrique, sans embrayage, se dose au plus juste.
 */
export const finesseCanon = (exces: number, elan: number) => 1 - 0.12 * lisse(1, 1.25, exces) * lisse(3.5, 6.5, elan);
