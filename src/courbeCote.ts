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
