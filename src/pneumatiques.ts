// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Boutique de pneus des voitures : huit types, trois gammes, et ce que chacun change à la conduite, à la consommation, à la durée et au prix.
 * Tout est rapporté au pneu route de milieu de gamme (1). Ordres de grandeur des essais comparatifs et de l'étiquette européenne ; le détail et
 * les sources sont dans SPEC.md, « Pneus ». L'adhérence des fiches vient d'essais avec la monte d'origine : on n'applique que le rapport entre les deux montes.
 */
import type { FichePneu } from "./physique/pneu.ts";
import type { FicheVoiture } from "./voitures.ts";

export type TypePneu = "saisons" | "eco" | "route" | "sport" | "hyper" | "semi" | "slick" | "pluie" | "terrain";
export type GammePneu = "budget" | "milieu" | "haut";
export interface Monte { type: TypePneu; gamme: GammePneu }
/** Jeu rangé au garage, avec son usure (1 : à changer). `monte` absente : la monte d'origine. */
export interface JeuPneus { monte?: Monte; use: number }

interface Type {
  nom: string; dire: string;
  /** Adhérence gomme chaude, sèche et mouillée ; vitesse où l'eau n'est plus chassée. */
  sec: number; mouille: number; eau: number;
  /** Résistance au roulement, kg par tonne ; durée de vie, km ; rigidité de dérive. */
  roule: number; duree: number; derive: number;
  /** Adhérence restante à froid, °C où la gomme est prête, °C où elle surchauffe, perte par degré au-delà. */
  gomme: readonly [number, number, number, number];
  /** Prix d'un pneu, euros, pour des largeurs de 175, 225, 245 et 325 mm. */
  prix: readonly [number, number, number, number];
  /** Interdit sur route ouverte : ni sculptures ni homologation. */
  piste?: true;
}
export const TYPES_PNEUS: Record<TypePneu, Type> = {
  saisons: { nom: "4 saisons", dire: "Prêt dès les premiers mètres, même par temps froid et sous la pluie", sec: 0.95, mouille: 0.97, eau: 1.02, roule: 9, duree: 45_000, derive: 0.9, gomme: [0.97, 15, 75, 0.005], prix: [70, 105, 170, 400] },
  eco: { nom: "Éco", dire: "Roule facilement et dure longtemps, freine moins bien sous la pluie", sec: 0.98, mouille: 0.9, eau: 0.98, roule: 6.8, duree: 48_000, derive: 0.95, gomme: [0.92, 30, 90, 0.005], prix: [70, 105, 165, 370] },
  route: { nom: "Route", dire: "Polyvalent, celui de la plupart des voitures", sec: 1, mouille: 1, eau: 1, roule: 8.5, duree: 40_000, derive: 1, gomme: [0.91, 32, 95, 0.005], prix: [65, 100, 150, 340] },
  sport: { nom: "Route sport", dire: "Plus précis et plus accrocheur, sec comme mouillé", sec: 1.07, mouille: 1.05, eau: 0.98, roule: 9.2, duree: 32_000, derive: 1.15, gomme: [0.87, 42, 110, 0.005], prix: [80, 120, 180, 370] },
  hyper: { nom: "Hyper sport", dire: "Le meilleur pneu de route, une fois en température", sec: 1.14, mouille: 1.08, eau: 0.95, roule: 9.8, duree: 25_000, derive: 1.3, gomme: [0.83, 50, 115, 0.005], prix: [110, 150, 220, 425] },
  semi: { nom: "Semi-slick", dire: "Pour la piste, autorisé sur route. À chauffer, et méfiance sous la pluie", sec: 1.24, mouille: 0.85, eau: 0.86, roule: 10.6, duree: 10_000, derive: 1.5, gomme: [0.75, 68, 118, 0.006], prix: [150, 200, 300, 550] },
  slick: { nom: "Slick", dire: "Piste sèche seulement, interdit sur route. Glisse à froid, imprenable à chaud", sec: 1.45, mouille: 0.45, eau: 0.45, roule: 11.5, duree: 400, derive: 1.9, gomme: [0.46, 82, 122, 0.008], prix: [220, 280, 380, 550], piste: true },
  pluie: { nom: "Pluie piste", dire: "Piste détrempée seulement, interdit sur route. Fond sur le sec", sec: 1.1, mouille: 1.25, eau: 1.2, roule: 11.5, duree: 600, derive: 1.3, gomme: [0.8, 30, 72, 0.009], prix: [230, 290, 390, 560], piste: true },
  terrain: { nom: "Tout-terrain", dire: "Gros pavés pour la terre et la boue", sec: 0.9, mouille: 0.9, eau: 1.05, roule: 11, duree: 50_000, derive: 0.8, gomme: [0.94, 25, 90, 0.005], prix: [100, 140, 190, 330] },
};
interface Gamme { nom: string; dire: string; sec: number; mouille: number; eau: number; roule: number; duree: number; prix: number }
export const GAMMES_PNEUS: Record<GammePneu, Gamme> = {
  budget: { nom: "Premier prix", dire: "Correct sur le sec, bien plus long à s'arrêter sous la pluie", sec: 0.97, mouille: 0.86, eau: 0.95, roule: 1.08, duree: 0.85, prix: 0.65 },
  milieu: { nom: "Équilibré", dire: "Bon partout, prix raisonnable", sec: 1, mouille: 1, eau: 1, roule: 1, duree: 1, prix: 1 },
  haut: { nom: "Haut de gamme", dire: "Le plus sûr sous la pluie, consomme moins et dure plus", sec: 1.02, mouille: 1.06, eau: 1.03, roule: 0.93, duree: 1.15, prix: 1.35 },
};
export const LISTE_TYPES = Object.keys(TYPES_PNEUS) as TypePneu[], LISTE_GAMMES = Object.keys(GAMMES_PNEUS) as GammePneu[];
/** Montage, équilibrage et valves, par roue. */
export const MONTAGE = 18;

type Bilan = Pick<Type, "sec" | "mouille" | "eau" | "roule" | "duree" | "derive">;
/** Les pneus de course n'existent qu'en une gamme. */
export const gammesDe = (t: TypePneu): readonly GammePneu[] => (TYPES_PNEUS[t].piste ? ["milieu"] : LISTE_GAMMES);
export function bilanDe({ type, gamme }: Monte): Bilan {
  const t = TYPES_PNEUS[type], g = GAMMES_PNEUS[gamme];
  return { sec: t.sec * g.sec, mouille: t.mouille * g.mouille, eau: t.eau * g.eau, roule: t.roule * g.roule, duree: t.duree * g.duree, derive: t.derive };
}
/** Ce qui équipe la voiture à la sortie d'usine : un haut de gamme du type qui va avec elle. */
export function monteOrigine(f: FicheVoiture): Monte {
  const g = f.pneuAvant.gomme ?? "route", large = Math.max(f.pneuAvant.largeur ?? 0, f.pneuArriere.largeur ?? 0);
  return { type: g === "semi" ? "semi" : g === "terrain" ? "terrain" : g === "sport" ? (large >= 265 ? "hyper" : "sport") : "route", gamme: g === "ancienne" ? "budget" : "haut" };
}
/** Types vendus pour cette voiture : ni kart, ni poids lourd ; le tout-terrain aux franchisseurs, la piste à partir de 185 mm. */
export function typesPour(f: FicheVoiture): TypePneu[] {
  if (f.kart || f.pneuAvant.gomme === "lourd") return [];
  const etroit = (f.pneuAvant.largeur ?? 205) < 185, terrain = f.pneuAvant.gomme === "terrain";
  return LISTE_TYPES.filter((t) => (t === "terrain" ? terrain : !(etroit && (t === "hyper" || t === "semi" || t === "slick" || t === "pluie"))));
}
const LARGEURS = [175, 225, 245, 325] as const;
function prixPneu(type: TypePneu, largeur: number) {
  const p = TYPES_PNEUS[type].prix, l = Math.max(155, Math.min(355, largeur)); let i = 0; while (i < 2 && l > LARGEURS[i + 1]) i++;
  return p[i] + ((p[i + 1] - p[i]) * (l - LARGEURS[i])) / (LARGEURS[i + 1] - LARGEURS[i]);
}
/** Quatre pneus montés, euros, avant remise du garage. */
export const prixTrain = (f: FicheVoiture, m: Monte) => Math.round((2 * GAMMES_PNEUS[m.gamme].prix * (prixPneu(m.type, f.pneuAvant.largeur ?? 205) + prixPneu(m.type, f.pneuArriere.largeur ?? 205)) + 4 * MONTAGE) / 10) * 10;

/** La fiche avec d'autres pneus. `f` porte encore ses pneus d'origine. */
export function chausser(f: FicheVoiture, m: Monte | undefined): FicheVoiture {
  if (!m || !TYPES_PNEUS[m.type] || !GAMMES_PNEUS[m.gamme] || !typesPour(f).includes(m.type)) return f;
  const a = bilanDe(monteOrigine(f)), b = bilanDe(m), sec = b.sec / a.sec, raide = (b.derive / a.derive) ** 0.6;
  const pneu = (p: FichePneu): FichePneu => ({ ...p, mu: p.mu * sec, derive: p.derive * raide, glissement: p.glissement * raide, temperature: TYPES_PNEUS[m.type].gomme, mouille: b.mouille / a.mouille / sec, eau: b.eau / a.eau });
  return { ...f, pneuAvant: pneu(f.pneuAvant), pneuArriere: pneu(f.pneuArriere), roulementPneus: (b.roule - a.roule) / 1000, dureePneus: b.duree / a.duree, horsRoute: TYPES_PNEUS[m.type].piste };
}
/** Relit une monte de la sauvegarde. */
export function lireMonte(x: unknown): Monte | undefined {
  const m = (x && typeof x === "object" ? x : {}) as Partial<Monte>;
  return m.type && m.gamme && Object.hasOwn(TYPES_PNEUS, m.type) && Object.hasOwn(GAMMES_PNEUS, m.gamme) ? { type: m.type, gamme: m.gamme } : undefined;
}
export const lireJeux = (x: unknown): JeuPneus[] => (Array.isArray(x) ? x : []).slice(0, 12).flatMap((j) => { const use = Number((j as JeuPneus | null)?.use), monte = lireMonte((j as JeuPneus | null)?.monte); return Number.isFinite(use) && use >= 0 && (monte || (j as JeuPneus).monte === undefined) ? [{ ...(monte ? { monte } : {}), use: Math.min(3, use) }] : []; });
/** Jeux gardés au garage, au plus. */
export const RATELIER = 3;
export const memeMonte = (a?: Monte, b?: Monte) => a?.type === b?.type && a?.gamme === b?.gamme;
