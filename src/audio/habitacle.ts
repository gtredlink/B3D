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
  if (c === "Piste" || c === "Rallye" || k === "gt3rs" || k === "rallye") return 0.45;
  if (c === "Classique") return 0.5;
  if (c === "Supercar" || c === "Hypercar" || c === "Muscle" || c === "Sportive") return 0.6;
  if (c === "Utilitaire" || c === "Secours" || c === "Bus et cars" || c === "4×4" || c === "Citadine") return 0.7;
  return f.electrique || c === "Berline" || c === "GT" || c === "Familiale" || c === "SUV" ? 1 : 0.85;
}
/**
 * Réglages du filtre pour une isolation donnée : les aigus partent d'abord, le grave traverse la tôle, le vent passe le moins bien.
 * `timbre` : part gardée de la résonance de l'échappement (l'aboiement du médium), qui se perd derrière la tôle et les garnitures.
 */
export function filtreHabitacle(iso: number): { coupure: number; aigus: number; niveau: number; vent: number; timbre: number } {
  return { coupure: 18000 * (3300 / 18000) ** iso, aigus: -10 * iso, niveau: 10 ** ((-3.4 * iso) / 20), vent: 1 - 0.45 * iso, timbre: 1 - 0.55 * iso };
}
