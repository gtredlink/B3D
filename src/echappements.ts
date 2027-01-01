// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Lignes d'échappement des motos : la ligne de série, ou celle d'un accessoiriste. Une moto peut en porter une d'origine (`FicheMoto.echappement`) ; l'atelier en monte une autre (`PreparationVehicule.echappement`).
 * Logique pure : le dessin est dans `motoSilencieux.ts`, la voix dans `ligneLibre` (`audio/moteurDsp.ts`), la même règle pour toutes les motos.
 */
export type IdLigne = "skarabec";
/** Dessin du silencieux : court et évasé à calotte taillée en biais. */
export type FormeLigne = "evase";
export interface Ligne {
  marque: string; nom: string; forme: FormeLigne;
  /** Écart de masse avec la ligne de série (kg) et part de couple gagnée. */
  masse: number; gain: number; prix: number;
}
/** `skarabec` : −1,9 kg et +0,7 kW, chiffres du fabricant de la ligne dont elle s'inspire, catalyseur en place. */
export const LIGNES: Readonly<Record<IdLigne, Ligne>> = {
  skarabec: { marque: "Skarabec", nom: "Titane court", forme: "evase", masse: -2, gain: 0.013, prix: 1190 },
};
/** Lignes proposées à l'atelier, moto par moto. */
export const LIGNES_POUR: Readonly<Record<string, readonly IdLigne[]>> = {
  mesange_mt18: ["skarabec"],
};
export type Echappement = IdLigne | "serie";
export const lireEchappement = (x: unknown): Echappement | undefined => (x === "serie" || (typeof x === "string" && Object.hasOwn(LIGNES, x)) ? (x as Echappement) : undefined);

interface Porteuse { masse: number; couple: readonly (readonly [number, number])[]; echappement?: IdLigne; /** Chiffres avec la ligne de série, gardés pour pouvoir y revenir sans arrondi. */ serie?: { masse: number; couple: readonly (readonly [number, number])[] } }
/** La même moto avec la ligne demandée ; absente : celle qu'elle porte déjà. */
export function monterLigne<T extends Porteuse>(f: T, ligne?: Echappement): T {
  if (lireEchappement(ligne) === undefined || ligne === (f.echappement ?? "serie")) return f;
  const serie = f.serie ?? { masse: f.masse, couple: f.couple };
  if (ligne === "serie") return { ...f, ...serie, serie: undefined, echappement: undefined };
  const l = LIGNES[ligne!];
  return { ...f, serie, echappement: ligne, masse: serie.masse + l.masse, couple: serie.couple.map(([t, n]) => [t, Math.round(n * (1 + l.gain) * 10) / 10] as const) };
}
