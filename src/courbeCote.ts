// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Prix d'une occasion selon son compteur, d'après les trois repères du marché relevés pour chaque modèle (`cotes.ts`) : belle et peu roulée, milieu de vie, fatiguée. */
import { COTES, type Cote } from "./cotes.ts";

type Genre = "voiture" | "moto";
/** Repères d'un modèle ; sans relevé, ceux d'un modèle moyen de ce prix. */
export const reperesDe = (genre: Genre, id: string, base: number): Pick<Cote, "bas" | "moyen" | "haut" | "kmBas" | "kmHaut" | "collection"> =>
  COTES[genre][id] ?? { bas: base * 0.42, moyen: base * 0.62, haut: base * 0.8, kmBas: genre === "moto" ? 60_000 : 160_000, kmHaut: genre === "moto" ? 6_000 : 25_000 };
/** Compteur à une place donnée de la vie du modèle : 0 = belle peu roulée, 0,5 = milieu de vie, 1 = fatiguée ; au-delà, en bout de course. */
export const kmAuRang = (c: Pick<Cote, "kmBas" | "kmHaut">, w: number) => c.kmHaut * (c.kmBas / Math.max(1, c.kmHaut)) ** w;
/** Prix du marché à ce kilométrage : la courbe passe par les trois repères, plafonne à la plus belle et finit au quart du prix de la fatiguée. */
export function prixAuKm(c: Pick<Cote, "bas" | "moyen" | "haut" | "kmBas" | "kmHaut">, km: number): number {
  const w = Math.log(Math.max(1, km) / Math.max(1, c.kmHaut)) / Math.log(Math.max(1.01, c.kmBas / Math.max(1, c.kmHaut)));
  if (w <= 0) return c.haut;
  if (w <= 0.5) return c.haut + (c.moyen - c.haut) * w * 2;
  if (w <= 1) return c.moyen + (c.bas - c.moyen) * (w * 2 - 1);
  return c.bas * Math.max(0.25, c.kmBas / km);
}

/** Année en cours, avec sa part écoulée, au jour près : une annonce relue ne change pas. */
export const anneeCourante = () => 1970 + Math.floor(Date.now() / 86_400_000) / 365.2425;
/** Kilomètres d'une année ordinaire. */
const PAR_AN = { voiture: 12_500, moto: 4_500 };
/** Mise en circulation la plus probable pour ce compteur, dans les années de vente du modèle. */
export function anneeProbable(genre: Genre, id: string, km: number, an = anneeCourante()): number {
  const c = COTES[genre][id], debut = c?.debut ?? 1990, fin = Math.min(an, c?.fin ? c.fin + 0.9 : an);
  return Math.max(Math.min(debut, fin), Math.min(fin, an - km / PAR_AN[genre]));
}
/** Mise en circulation d'une occasion : à deux ans près selon l'usage du premier propriétaire. */
export function tirerAnnee(genre: Genre, id: string, km: number, an = anneeCourante()): number {
  const c = COTES[genre][id], h = (km * 0.6180339887) % 1, a = anneeProbable(genre, id, km, an) + (h - 0.5) * 4;
  return Math.max(Math.min(c?.debut ?? 1990, an), Math.min(c?.fin ? Math.min(an, c.fin + 0.9) : an - 0.5, a));
}
/** Effet de l'âge sur la cote : 3,5 % par année d'écart avec l'âge habituel à ce kilométrage. Une voiture de collection ne perd rien à vieillir. */
export function facteurAge(genre: Genre, id: string, annee: number | undefined, km: number, an = anneeCourante()): number {
  if (annee === undefined || COTES[genre][id]?.collection) return 1;
  return Math.max(0.75, Math.min(1.1, 1 + 0.035 * (annee - anneeProbable(genre, id, km, an))));
}
