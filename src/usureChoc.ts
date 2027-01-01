// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Ce qu'un choc abîme sous la carrosserie quand le véhicule roule encore : la pièce la plus proche du point touché dépasse son échéance d'un coup,
 * ses voisines vieillissent. On l'entend ensuite (`audio/usure.ts`), et la réparation du choc remet tout comme avant (`oublierChoc`).
 */
import { borne, lisse } from "./physique/maths.ts";
import { type EtatDegats, SEUIL_MOTEUR } from "./degats.ts";
import { type Carnet, LISTE_ORGANES, type Organe } from "./usure.ts";

export interface PointChoc { /** Vitesse encaissée, m/s. */ vn: number; /** Point touché : droite, arrière, m. */ x: number; z: number; demiLongueur: number }
/** Sous cette vitesse encaissée (13 km/h), les pare-chocs et les pneus suffisent. */
export const SEUIL_ORGANES = 3.6;
/** De face ou de l'arrière, à voiture : pare-chocs et absorbeurs protègent les trains jusqu'à 20 km/h encaissés. */
export const SEUIL_PARE_CHOCS = 5.6;
/** Pièce la plus exposée, puis celles qui souffrent à côté. */
export function exposes(genre: "voiture" | "moto", p: PointChoc): [Organe, ...Organe[]] {
  const long = p.z / Math.max(0.5, p.demiLongueur), cote = Math.abs(long) < 0.8;
  if (genre === "moto") return long < -0.35 ? ["suspension", "freins"] : cote ? ["transmission", "freins"] : ["transmission", "suspension"];
  // De côté à hauteur d'une roue : bras, roulement et cardan. Au milieu, la portière prend tout. De face : trains et disques, puis le radiateur si le choc est assez fort pour l'atteindre.
  if (cote) return Math.abs(long) > 0.35 ? ["suspension", "transmission", "pneus"] : ["suspension"];
  return long < 0 ? (p.vn >= SEUIL_MOTEUR ? ["suspension", "freins", "revision"] : ["suspension", "freins"]) : ["suspension", "transmission"];
}
/** Note le choc dans le carnet. Rend la pièce qui vient de passer hors d'usage, s'il y en a une. */
export function userParChoc(c: Carnet, genre: "voiture" | "moto", p: PointChoc, electrique = false, h: () => number = Math.random): Organe | null {
  if (p.vn < (genre === "voiture" && Math.abs(p.z) / Math.max(0.5, p.demiLongueur) >= 0.8 ? SEUIL_PARE_CHOCS : SEUIL_ORGANES)) return null;
  const force = lisse(SEUIL_ORGANES - 1, 13, p.vn), [premier, ...voisins] = exposes(genre, p), avant = c.use[premier];
  const user = (k: Organe, x: number) => { const y = Math.min(3, Math.max(c.use[k], x)); if (y > c.use[k]) { (c.choc ??= {})[k] = (c.choc[k] ?? 0) + y - c.use[k]; c.use[k] = y; } };
  user(premier, Math.max(1.15 + 0.85 * force, c.use[premier] + 0.35 * force));
  for (const k of voisins) if (!(electrique && k === "revision") && h() < 0.25 + 0.5 * force) user(k, c.use[k] + (0.25 + 0.6 * force) * (0.6 + 0.8 * h()));
  return avant < 1 ? premier : null;
}
/** Usure d'un organe sans la part due aux chocs, que la réparation du choc comprend. */
export const sansChoc = (c: Carnet, k: Organe) => Math.max(0, c.use[k] - (c.choc?.[k] ?? 0));
/** Choc réparé : les pièces touchées retrouvent leur usure d'avant. */
export function oublierChoc(c: Carnet) { if (!c.choc) return; for (const k of LISTE_ORGANES) c.use[k] = sansChoc(c, k); delete c.choc; }

/** Bruits de carrosserie, et silencieux ouvert par un choc arrière : aile rabattue contre le pneu, éléments qui ne tiennent plus. Une roue perdue ou une aile arrachée ne frotte plus. */
export function bruitsTole(d: Pick<EtatDegats, "roues" | "avant" | "arriere" | "gauche" | "droite" | "pareChocsAvPerdu" | "pareChocsArPerdu">) {
  const frotte = Math.max(...d.roues.map((r) => lisse(0.18, 0.55, r) * (1 - lisse(0.9, 1, r))));
  return { frotte, fuite: lisse(0.25, 0.6, d.arriere), tole: borne(Math.max(lisse(0.08, 0.5, d.avant) * (d.pareChocsAvPerdu ? 0.5 : 1), lisse(0.08, 0.5, d.arriere) * (d.pareChocsArPerdu ? 0.5 : 1), 0.7 * lisse(0.1, 0.6, Math.max(d.gauche, d.droite))), 0, 1) };
}
