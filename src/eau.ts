// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Ce qui tombe dans la mer (surface à y = 0) : poussée d'Archimède et traînée de l'eau, les mêmes pour tout, seules la densité et la taille changent.
 * Traînée en carré de la vitesse : ½·ρ·Cx·S, rapportée à la masse. Un corps plein coule à vitesse constante, une roue gonflée flotte.
 */
import { borne, G } from "./physique/maths.ts";

/** Densité rapportée à l'eau, demi-épaisseur (m) et traînée par mètre (½·ρ·Cx·S / masse). */
export interface Flotteur { densite: number; rayon: number; trainee: number }
export const FLOTTEURS = {
  /** 21 kg pour une soixantaine de litres : le pneu gonflé la porte. */
  roue: { densite: 0.4, rayon: 0.3, trainee: 6 },
  /** Tôle et plastique : grande surface, ils descendent en planant. */
  plat: { densite: 1.5, rayon: 0.05, trainee: 18 },
  moteur: { densite: 4, rayon: 0.35, trainee: 1 }, mat: { densite: 2.5, rayon: 0.06, trainee: 3 },
  eclat: { densite: 1.8, rayon: 0.02, trainee: 25 },
  /** Combinaison et casque pleins d'air : le motard remonte. */
  motard: { densite: 0.85, rayon: 0.15, trainee: 2.2 },
  /** L'habitacle garde de l'air un moment, puis se remplit. */
  voiture: { densite: 1.15, rayon: 0.6, trainee: 0.75 }, moto: { densite: 2.6, rayon: 0.35, trainee: 0.8 },
} as const satisfies Record<string, Flotteur>;

/** Vitesse après `dt` secondes dans l'eau. `y` : centre du corps. Exact pour la traînée, donc stable quelle que soit l'image. */
export function dansEau(v: { x: number; y: number; z: number }, y: number, f: Flotteur, dt: number): void {
  const part = borne((f.rayon - y) / (2 * f.rayon), 0, 1); if (!part) return;
  v.y += (G / f.densite) * part * dt;
  const vit = Math.hypot(v.x, v.y, v.z), k = (1 + f.trainee * part * vit * dt) * Math.exp(1.2 * part * dt); // le terme linéaire calme les dernières oscillations
  v.x /= k; v.y /= k; v.z /= k;
}

/** Gerbe d'un corps qui perce la surface : nombre de gouttes et hauteur, selon la vitesse de chute et la largeur. */
export const gerbe = (vChute: number, largeur: number) => ({ gouttes: Math.round(borne(vChute * largeur * 9, 3, 90)), haut: borne(vChute * 0.45, 0.8, 7) });
