// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Temps de fabrication du décor, commun à toute l'image. Chaque ouvrage (secteur, tuile de terrain, ferme, lieu, concession, parking) est
 * un générateur dont une étape prend moins d'une milliseconde ; ils se partagent un seul budget au lieu d'en avoir chacun un, dépensés le même jour.
 */
/** Temps de fabrication par image, ms. Une étape entamée se termine : une image peut le dépasser d'une étape, pas plus. */
export const BUDGET_IMAGE = 2.5;
/** Rallonge quand on va plus vite que la fabrication : mieux vaut une image un peu longue qu'une route qui apparaît sous les yeux. */
export const BUDGET_RETARD = 4;
/** Rendu par une étape qui veut laisser passer l'image, quel que soit le temps restant (envoi de tampons à la carte graphique). */
export const IMAGE = "image";
export type Etapes<T = void> = Generator<typeof IMAGE | void, T, void>;

let fin = Infinity, restait = Infinity;
/** Ouvre le budget de l'image ; jusqu'à `fermer`, `libre` dit s'il en reste. Hors de là (démarrage, essais), rien n'est limité. */
export function ouvrir(ms = BUDGET_IMAGE) { fin = performance.now() + ms; }
export function fermer() { restait = fin - performance.now(); fin = Infinity; }
export const libre = () => fin === Infinity || performance.now() < fin;
/** Vrai si la dernière image avait du temps de reste : on peut poser un modèle prêt. */
export const aise = () => restait > 0.5;

/** Mène un ouvrage tant qu'il reste du temps, ou jusqu'au bout si `tout`. Rend le résultat, ou null s'il n'est pas fini. */
export function mener<T>(g: Etapes<T>, tout = false): { fini: T } | null {
  while (tout || libre()) { const r = g.next(); if (r.done) return { fini: r.value }; if (r.value === IMAGE && !tout) return null; }
  return null;
}
export const finir = <T>(g: Etapes<T>): T => mener(g, true)!.fini;
