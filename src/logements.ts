/** Maisons à vendre du mode carrière : prises parmi celles du décor (`habitations.ts`), avec une allée où se garer. Logique pure ; l'achat est dans `garage.ts`. */
import { campagneDe } from "./campagne.ts";
import type { Carte } from "./carte/types.ts";
import { capFond, pointFond } from "./fondLieux.ts";
import type { Maison, Sorte } from "./habitations.ts";

/** `x`, `z` : milieu de l'entrée ; `cap` : vers la maison. */
export interface Logement { id: string; nom: string; sorte: Sorte; prix: number; x: number; z: number; cap: number }
/** Nom, prix de base (€) et nombre d'annonces de chaque sorte, de la plus modeste à la plus belle. */
export const SORTES_VENDUES: Record<Sorte, { nom: string; prix: number; nombre: number }> = {
  bourg: { nom: "Maison de village", prix: 60_000, nombre: 3 },
  neuve: { nom: "Pavillon", prix: 110_000, nombre: 1 },
  chalet: { nom: "Chalet", prix: 160_000, nombre: 2 },
  mas: { nom: "Mas", prix: 210_000, nombre: 2 },
  villa: { nom: "Villa", prix: 320_000, nombre: 2 },
  bastide: { nom: "Bastide", prix: 650_000, nombre: 1 },
};
/** Part du prix payé rendue par une revente. */
export const REVENTE_MAISON = 0.92;
/** Distance (m) à l'entrée sous laquelle on est arrivé. */
export const RAYON_ENTREE = 14;

const connus = new WeakMap<Carte, readonly Logement[]>();
export function logementsDe(carte: Carte): readonly Logement[] {
  const deja = connus.get(carte); if (deja) return deja;
  const tous = carte.estPiste || carte.circuit ? [] : [...(campagneDe(carte)?.habitations?.maisons ?? [])], pris: Maison[] = [], out: Logement[] = [];
  for (const [sorte, S] of Object.entries(SORTES_VENDUES) as [Sorte, (typeof SORTES_VENDUES)[Sorte]][]) for (let n = 0; n < S.nombre; n++) {
    // Allée libre, piscine pour les plus belles, et loin des annonces déjà placées : chaque région a la sienne.
    const note = (m: Maison) => Math.min(9000, ...pris.map((q) => Math.hypot(q.x - m.x, q.z - m.z))) + (m.piscine && S.prix > 300_000 ? 1500 : 0) - (m.fond.plan!.autos?.length ? 6000 : 0) + (m.graine % 1000) / 1000;
    const m = tous.filter((q) => q.sorte === sorte && !pris.includes(q)).reduce<Maison | null>((a, b) => (a && note(a) >= note(b) ? a : b), null);
    if (!m) break;
    const p = pointFond(m.fond, 3, m.fond.plan!.acces), lieu = m.hameau ?? carte.zoneEn(m.x, m.z); pris.push(m);
    out.push({ id: `${sorte}:${Math.round(m.x)}:${Math.round(m.z)}`, nom: `${S.nom}, ${lieu}`, sorte, prix: Math.round((S.prix * (0.9 + (m.graine % 21) / 100) + (m.piscine ? 25_000 : 0)) / 1000) * 1000, x: p.x, z: p.z, cap: capFond(m.fond, 0) });
  }
  connus.set(carte, out); return out;
}
export function logementProche(carte: Carte, x: number, z: number): Logement | null { return logementsDe(carte).find((l) => Math.hypot(l.x - x, l.z - z) < RAYON_ENTREE) ?? null; }
