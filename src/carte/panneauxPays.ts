// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Signalisation propre à un pays hors de France : quels panneaux poser le long d'une route, et ce qu'annoncent les carrefours. Dessins :
 * `renduMonde.ts` ; places au bord : `mondeProcedural.ts`. Les limites viennent toutes de `limites.ts`.
 */
import { REGLES } from "./explo/pays.ts";
import { auNoeud, limiteEn } from "./limites.ts";
import type { NoeudMonde, SchemaCarrefour, TronconRoute, TypePanneau } from "./types.ts";

/** Panneau à planter, `a` mètres après le début de la route dans le sens suivi ; sans `a` : à la première place libre. */
export type PosePays = { type: TypePanneau; valeur?: number; lignes?: string[]; fond?: "agglo" | "finAgglo"; pays?: "DE"; a?: number };
/** Où mène un bras : localités, la plus proche d'abord, et mètres par la route. */
export type Destination = { nom: string; m: number };
export type Directions = ReadonlyMap<string, readonly Destination[]>;
export const cleDirection = (noeud: number, route: string) => `${noeud}|${route.split("#")[0]}`;
/** Numéro d'une route allemande d'après son nom : « B 257 », « A 1 », « L 96 ». */
export const numeroRoute = (nom: string): string | undefined => { const m = /\b([ABLK]) ?(\d{1,4})\b/.exec(nom); return m ? `${m[1]} ${m[2]}` : undefined; };
export const kmPanneau = (m: number) => (m < 1000 ? `${Math.max(100, Math.round(m / 100) * 100)} m` : m < 9500 && Math.round(m / 500) % 2 ? `${(Math.round(m / 500) / 2).toFixed(1).replace(".", ",")} km` : `${Math.round(m / 1000)} km`);

/** Ce que sait le conducteur en un point : la limite et la localité. */
type Etat = { limite: number | null; agglo: string | undefined };
const etatEn = (r: TronconRoute, s: number, sens: 1 | -1): Etat => ({ limite: limiteEn(r, s, false, sens), agglo: r.agglo ?? r.approches?.find((a) => a.nom && s >= a.s0 && s <= a.s1)?.nom });

/**
 * Panneaux d'une route dans un sens : entrée et sortie de chaque localité, changements de limite, fin de limitation, et rappel après un
 * vrai carrefour. Une limite qui découle déjà de la plaque (50 en localité, 100 dehors) ne se répète pas.
 */
export function posesPays(r: TronconRoute, sens: 1 | -1, avant: readonly TronconRoute[], noeud: number, carrefour: boolean, suivante: (agglo: string) => Destination | undefined): PosePays[] {
  const regle = REGLES[r.pays ?? "FR"], L = r.points[r.points.length - 1].s, out: PosePays[] = [], pays = r.pays;
  const changer = (de: readonly Etat[], ici: Etat, a?: number) => {
    const place = a === undefined ? {} : { a }, legal = ici.agglo ? regle.localite : r.libre ? null : regle.campagne, limites = new Set(de.map((q) => q.limite)), d = limites.size === 1 ? [...limites][0] : undefined;
    const entre = ici.agglo !== undefined && de.some((q) => q.agglo !== ici.agglo), quitte = ici.agglo ? undefined : de.find((q) => q.agglo)?.agglo;
    if (entre) out.push({ type: "D", fond: "agglo", pays, lignes: [ici.agglo!], ...place });
    if (quitte) { const s = suivante(quitte); out.push({ type: "D", fond: "finAgglo", pays, lignes: [quitte, ...(s ? [s.nom, kmPanneau(s.m)] : [])], ...place }); }
    const plaque = entre || quitte !== undefined, change = de.some((q) => q.limite !== ici.limite);
    if (ici.limite === legal) { if (plaque || !change) return; if (legal === null) out.push({ type: "B31", ...place }); else if (ici.agglo && d === 30) out.push({ type: "B51", valeur: 50, ...place }); else if (d) out.push({ type: "B33", valeur: d, ...place }); else out.push({ type: "B14", valeur: legal, ...place }); return; }
    if (ici.limite === null) { if (change) out.push({ type: "B31", ...place }); return; }
    if (!plaque && !change && !(carrefour && a === undefined && r.importance <= 3 && L > 150)) return;
    out.push(ici.agglo && ici.limite === 30 && r.importance >= 5 ? { type: "B30", valeur: 30, ...place } : { type: "B14", valeur: ici.limite, ...place });
  };
  const s = (d: number) => (sens > 0 ? d : L - d), bornes = [...new Set((r.approches ?? []).filter((a) => !a.sens || a.sens === sens).flatMap((a) => (sens > 0 ? [a.s0, a.s1] : [L - a.s1, L - a.s0])))].filter((d) => d > 1 && d < L - 1).sort((a, b) => a - b);
  let ici = etatEn(r, s(Math.min(0.5, L / 2)), sens); changer(avant.map((q) => { const e = auNoeud(q, noeud); return { limite: e.limite, agglo: e.agglo }; }), ici);
  for (const d of bornes) { const apres = etatEn(r, s(d + 0.5), sens); changer([ici], apres, d); ici = apres; }
  return out;
}

/** Prochaine localité devant soi sur `r`, par ses raccords sans choix puis par les directions du premier vrai carrefour. */
export function localiteDevant(r: TronconRoute, sens: 1 | -1, sauf: string, bouts: readonly (readonly TronconRoute[])[], directions: Directions | undefined): Destination | undefined {
  let q = r, c = sens, m = 0;
  for (let n = 0; n < 12; n++) {
    const L = q.points[q.points.length - 1].s, k = (c > 0 ? q.noeudArrivee : q.noeudDepart) ?? -1; if (n && q.agglo && q.agglo !== sauf) return { nom: q.agglo, m };
    const dedans = (q.approches ?? []).filter((a) => a.nom && a.nom !== sauf).map((a) => ({ nom: a.nom!, m: m + (c > 0 ? a.s0 : L - a.s1) })).sort((a, b) => a.m - b.m)[0]; if (dedans) return dedans;
    m += L; const suite = (bouts[k] ?? []).filter((o) => o !== q); if (!suite.length) return undefined;
    if (suite.length > 1) return suite.flatMap((o) => (directions?.get(cleDirection(k, o.id)) ?? []).filter((d) => d.nom !== sauf).map((d) => ({ nom: d.nom, m: d.m + m }))).sort((a, b) => a.m - b.m)[0];
    q = suite[0]; c = q.noeudDepart === k ? 1 : -1;
  }
  return undefined;
}

/** Bras d'un schéma : numéro de la route, localité la plus proche, puis la ville au-delà. `null` : rien à écrire. */
export function brasPays(nd: NoeudMonde, r: TronconRoute, directions: Directions | undefined, court: boolean): Omit<SchemaCarrefour["bras"][number], "angle"> | null {
  const num = numeroRoute(r.nom), d = directions?.get(cleDirection(nd.id, r.id)) ?? [], vues = d.slice(0, court ? 1 : 2), textes = vues.map((q) => `${q.nom} ${kmPanneau(q.m)}`);
  // Une seule localité : sa distance passe dessous, le nom s'écrit plus gros.
  const lignes = [...(num ? [num] : []), ...(vues.length === 1 ? [vues[0].nom, kmPanneau(vues[0].m)] : textes)];
  return lignes.length ? { nom: [...textes, ...(num ? [num] : [])].join(" · "), lignes } : null;
}
