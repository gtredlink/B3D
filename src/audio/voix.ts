// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Voix d'un moteur, lue dans la description de son architecture : une seule source pour le texte affiché et le son entendu. */
import type { TypeSonMoteur } from "../physique/vehicule.ts";

export interface Voix {
  type: TypeSonMoteur;
  cylindres: number;
  /** cm³ ; 0 = inconnue. */
  cylindree: number;
  /** Turbo (étouffe légèrement l'échappement). */
  suralimente: boolean;
  /** Compresseur mécanique (sifflement linéaire au régime, échappement ouvert). */
  compresseur: boolean;
  /** Calage propre à ce moteur, quand il diffère de celui de sa famille : angles d'allumage sur deux tours (0 à 720°). */
  angles?: number[];
}

export function voixDe(architecture: string, genre: "moto" | "voiture"): Voix {
  const a = architecture.toLowerCase(), suralimente = /turbo/.test(a), compresseur = /compresseur/.test(a);
  // Extrait la cylindrée sans avaler le chiffre du nombre de cylindres (ex. "4 cyl 1 103 cm³", "V4 1 103 cm³", "Twin CP2 689 cm³").
  const propre = a.replace(/\b(?:v|w|l|r|cp|i)\d+\b/g, " ");
  const cc = /(?:^|[^\d])(\d[\s\u202f]\d{3}|\d{3,4})\s*(?:cm³|·)/.exec(propre);
  const litres = /(\d+[.,]\d+)/.exec(propre);
  const repli = /\b(\d[\s\u202f]\d{3}|[1-9]\d{2,3})\b(?!\s*(?:ch|kw|tr|°))/.exec(propre);
  const cylindree = cc ? Number(cc[1].replace(/\D/g, ""))
    : litres ? Math.round(Number(litres[1].replace(",", ".")) * 1000)
    : repli ? Number(repli[1].replace(/\D/g, ""))
    : 0;
  const v = (type: TypeSonMoteur, cylindres: number): Voix => ({ type, cylindres, cylindree, suralimente, compresseur });
  if (/électrique|bimoteur|trimoteur|moteurs/.test(a)) return { type: "elec", cylindres: 0, cylindree: 0, suralimente: false, compresseur: false };
  if (/2 temps/.test(a)) return /v-twin/.test(a) ? v("vtwin2t", 2) : v("mono2t", 1);
  if (/diesel/.test(a)) return /6 cyl/.test(a) ? { ...v("diesel", 6), angles: [0, 120, 240, 360, 480, 600] } : v("diesel", 4);
  if (/w16/.test(a)) return v("w16", 16);
  if (/v12/.test(a)) return v("v12", 12);
  // Deux bancs de cinq à 90° sur des manetons communs : l'allumage alterne 90° et 54°, les coups vont par paires.
  if (/v10.*allumage irrégulier/.test(a)) return { ...v("v10", 10), angles: [0, 90, 144, 234, 288, 378, 432, 522, 576, 666] };
  if (/v10/.test(a)) return v("v10", 10);
  if (/v8.*vilebrequin plat/.test(a)) return v("v8plat", 8);
  // Vilebrequin en croix : turbos dans le V (école allemande, étouffée et régulière) ou atmosphérique/compresseur (américaine, bancs séparés).
  if (/v8/.test(a)) return v(suralimente ? "v8turbo" : "v8", 8);
  if (/v6.*(étroit|15°)/.test(a)) return v("v6etroit", 6);
  if (/v6/.test(a)) return v("v6", 6);
  if (/flat-6/.test(a)) return v("flat6", 6);
  if (/6 cyl/.test(a)) return v("l6", 6);
  if (/5 cyl/.test(a)) return v("l5", 5);
  // V4 à manetons décalés de 180° : deux explosions à un demi-tour par rangée, la seconde rangée suit de l'angle du V. Le V à 90° à manetons à 70° (allumages groupés) est le cas de base.
  if (/v4/.test(a)) { const V = Number(/v4 (\d\d)°/.exec(a)?.[1] ?? 90); return V === 90 ? v("v4", 4) : { ...v("v4", 4), angles: [0, 180, 360 + V, 540 + V] }; }
  if (/crossplane/.test(a)) return v("cp4", 4);
  if (/boxer/.test(a)) return genre === "moto" ? v("boxer2", 2) : v("boxer", 4);
  if (/v-twin/.test(a)) {
    const V = Number(/v-twin (7\d)°/.exec(a)?.[1]); if (V) return { ...v("ltwin", 2), angles: [0, 360 - V] };
    return /90°|270°/.test(a) || (cylindree > 850 && cylindree < 1000 && !/883/.test(propre)) ? v("ltwin", 2) : v("vtwin", 2);
  }
  // Bicylindre en ligne : 270° par défaut ; à 180°, deux coups rapprochés puis un long vide ; à 360°, un coup par tour.
  if (/twin/.test(a)) { const c = Number(/(180|360)°/.exec(a)?.[1] ?? 270); return c === 270 ? v("twin", 2) : { ...v("twin", 2), angles: [0, c] }; }
  if (/3 cyl/.test(a)) return v("triple", 3);
  if (/mono/.test(a)) return v("mono", 1);
  return v("i4", 4);
}

/**
 * Force du turbo à l'oreille : 1 pour un petit moteur courant, bientôt 2 pour une grosse sportive. Elle se déduit de la fiche, donc de la motorisation
 * choisie ; seule une fiche au son particulier (gros turbo d'époque sans soupape) la fixe elle-même, au-delà de 2. 0 sans turbo.
 */
export function voixTurbo(f: { architecture: string; typeSon?: string; turbo?: { boost: number; voix?: number }; couple: readonly (readonly [number, number])[] }): number {
  if (!f.turbo) return 0; if (f.turbo.voix) return f.turbo.voix;
  const ch = Math.max(...f.couple.map(([n, c]) => (n * c) / 7023.5)), arriere = /arrière|flat-6/i.test(f.architecture), diesel = f.typeSon === "diesel";
  return diesel ? Math.min(1.5, 0.9 + ch / 500) : Math.min(1.95, 1.12 + Math.max(0, ch - 90) / 640 + (arriere ? 0.3 : 0));
}

/** Air aspiré par le turbo : presque rien sur un moteur courant (un souffle large bande y sonne comme un aspirateur), franc sur les gros turbos anciens sans soupape. */
export function souffleTurbo(voix: number): number {
  if (voix <= 1) return 0; const x = Math.max(0, Math.min(1, (voix - 1.9) / 0.6)), gros = x * x * (3 - 2 * x);
  return 0.02 * (voix - 1) ** 2 * (1 - gros) + 0.22 * (voix - 1) * gros;
}
/** Sifflement et décharge : discrets sur une compacte, pleins à partir d'une grosse sportive. */
export const siffleTurbo = (voix: number) => voix ** 1.9 * (0.5 + 0.5 * Math.max(0, Math.min(1, (voix - 1.1) / 0.75)));
/**
 * Errance lente entre -1 et 1, sans période audible : trois ondulations sans rapport simple. Un turbo tourne au gré du débit de gaz ; un sifflement parfaitement tenu pendant toute la montée s'entend comme un appareil.
 */
export const errance = (t: number) => 0.5 * Math.sin(t * 4.7) + 0.3 * Math.sin(t * 11.3 + 1) + 0.2 * Math.sin(t * 26.9 + 2);
