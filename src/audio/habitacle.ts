// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Ce que la carrosserie retient du bruit du dehors quand on écoute depuis le siège. */

/** Isolation de l'habitacle, de 0 (dehors, kart) à 1 (grande berline bien insonorisée). À moto, seul le casque étouffe un peu. */
export function isolation(genre: "moto" | "voiture", f: { categorie: string; electrique?: boolean; visuel?: { carrosserie?: string } }): number {
  const c = f.categorie, k = f.visuel?.carrosserie ?? "";
  if (/kart/i.test(c) || /kart|barquette/i.test(k)) return 0;
  if (genre === "moto") return 0.22;
  if (k === "cabriolet") return 0.18;
  // Selon l'usage, jamais selon la silhouette : une sportive de route partage souvent la caisse d'une version de piste, pas son dépouillement.
  if (c === "Piste" || c === "Rallye") return 0.45;
  if (c === "Classique") return k === "rallye" ? 0.45 : 0.6;
  if (c === "Supercar" || c === "Hypercar" || c === "Muscle") return 0.65;
  if (c === "Sportive") return 0.75;
  if (c === "Utilitaire" || c === "Secours" || c === "Bus et cars" || c === "4×4" || c === "Citadine") return 0.75;
  return f.electrique || c === "Berline" || c === "GT" || c === "Familiale" || c === "SUV" ? 1 : 0.85;
}
/**
 * Réglages du filtre pour une isolation donnée : les aigus partent d'abord, le grave traverse la tôle, le vent passe le moins bien.
 * `timbre` : part gardée de la résonance de l'échappement (l'aboiement du médium), qui se perd derrière la tôle et les garnitures.
 * `caisse` : l'habitacle résonne dans le grave, dB. C'est ce contraste (moins d'aigus, autant de grondement) qui fait entrer dans la voiture ; baisser tout ensemble ne fait que baisser le son.
 */
export function filtreHabitacle(iso: number): { coupure: number; aigus: number; niveau: number; vent: number; timbre: number; caisse: number } {
  return { coupure: 18000 * (3000 / 18000) ** iso, aigus: -11 * iso, niveau: 10 ** ((-3.4 * iso) / 20), vent: 1 - 0.45 * iso, timbre: 1 - 0.15 * iso, caisse: 2.6 * iso };
}
