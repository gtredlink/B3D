// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Feux tricolores : cycle à deux groupes (les bras qui se font face passent ensemble), à la française : vert, orange 3 s, rouge, puis vert directement. */
export type EtatFeu = "vert" | "orange" | "rouge";
export interface FeuxNoeud {
  /** Décalage du cycle, s : les carrefours ne changent pas tous en même temps. */
  decalage: number;
  /** Groupe de chaque bras, par identifiant de route. */
  groupes: Record<string, 0 | 1>;
}
export const VERT = 16, ORANGE = 3, DEGAGEMENT = 2;
const DEMI = VERT + ORANGE + DEGAGEMENT;

/** État d'un groupe à l'instant `t`. Le rouge de dégagement laisse le carrefour se vider avant le vert d'en face. */
export function etatFeu(f: FeuxNoeud, groupe: 0 | 1, t: number): EtatFeu {
  const c = 2 * DEMI, q = (((t + f.decalage - groupe * DEMI) % c) + c) % c;
  return q < VERT ? "vert" : q < VERT + ORANGE ? "orange" : "rouge";
}

/** Distance entre le bord du plateau et la ligne d'arrêt : le passage piéton tient entre les deux. */
export const RECUL_LIGNE = 5;
