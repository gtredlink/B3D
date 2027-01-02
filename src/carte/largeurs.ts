// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Places des lignes et des voies selon la largeur de la chaussée, sans dépendance. */
import type { TronconRoute } from "./types.ts";

/**
 * Chaussée d'autoroute seule (les deux sens dessinés à part) : milieu et demi-largeur de ses files, de droite à gauche, m à droite de l'axe.
 * Nul ailleurs : une bretelle ou une rue à sens unique ne se partage pas.
 */
export function filesSeules(r: Pick<TronconRoute, "sensUnique" | "voies" | "largeur" | "importance" | "bretelle" | "terrePlein" | "surface" | "piste">): { demi: number; centres: number[] } | null {
  if (!r.sensUnique || r.bretelle || r.terrePlein || r.piste || r.importance !== 1 || r.surface !== "bitume" || r.voies < 2) return null;
  const nb = Math.min(r.voies, Math.floor((r.largeur - 0.6) / 3)); if (nb < 2) return null;
  const large = Math.min(3.5, (r.largeur - 0.6) / nb); return { demi: large / 2, centres: Array.from({ length: nb }, (_, i) => ((nb - 1) / 2 - i) * large) };
}
/** Voies de chaque sens d'une route à chaussées séparées : deux, trois ou quatre. */
export const voiesParSens = (r: Pick<TronconRoute, "voies">) => Math.max(2, Math.min(4, r.voies >> 1));
/** Demi-largeur d'un terre-plein, et bande revêtue à droite de la dernière voie, m. */
export const DEMI_TERRE_PLEIN = 1.5, BANDE_DROITE = 0.5;
/** Chaussée la plus étroite qui contient le terre-plein et toutes ses voies : le relevé donne parfois trois files à une chaussée de 20 m, et la voie de droite en sortait. */
export const largeurPourVoies = (voies: number) => 2 * (DEMI_TERRE_PLEIN + 3.5 * voiesParSens({ voies }) + BANDE_DROITE);
/** Milieu de la voie la plus à droite d'une route à chaussées séparées, m à droite de l'axe. */
export const voieLente = (r: Pick<TronconRoute, "voies" | "terrePlein">) => (r.terrePlein?.demi ?? 0) + 3.5 * voiesParSens(r) - 1.75;
/** Chaussée trop courte pour porter une voie de décélération ou d'insertion, m. */
export const VOIE_ACCES_MIN = 60;
/** Voies d'une chaussée quand le relevé ne les donne pas : d'après sa largeur, bande d'arrêt d'urgence comprise sur autoroute. */
export const voiesSelonLargeur = (largeur: number, seule: boolean, autoroute: boolean) => autoroute ? Math.max(seule ? 2 : 4, Math.min(seule ? 4 : 8, Math.round((largeur - (seule ? 2.5 : 5)) / 3.5))) : seule ? (largeur >= 6.5 ? Math.min(3, Math.floor(largeur / 3)) : 1) : largeur >= 13 ? 4 : 2;
export const estRueUrbaine = (id: string) => id.startsWith("ville");
/** Place de la ligne de rive d'une route à deux voies : voie de 3,5 m au plus, le reste de la chaussée fait un accotement revêtu. */
export const riveDe = (r: Pick<TronconRoute, "id" | "largeur">) => Math.min(r.largeur / 2 - 0.2, estRueUrbaine(r.id) ? Infinity : 3.6);
