// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Noms affichés près du circuit : pas ceux des virages, portés aussi par des hameaux et des rues ; les villages gardent leur vrai nom. Aucun n'est écrit ici :
 * `pose.json` n'en garde que des empreintes, tirées des données publiques par `outils/carteRegion.ts`. Appliqué à la lecture des paquets.
 */
import type { TuileReelle } from "../explo/tuile.ts";

/** Empreintes des noms de virages. */
export type NomsReserves = readonly number[];
/** Distance à la piste où les noms de virages sont écartés (m) : plus loin, ce sont de vrais villages homonymes. */
const PRES = 1500, VIDE = "Campagne";
export const empreinte = (q: string): number => { let h = 2166136261; for (const c of q.toLowerCase()) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); return h >>> 0; };
export const numeroDe = (q: string) => /\b([ABLK]) ?(\d+)\b/.exec(q)?.slice(1).join(" ") ?? "";

/** Le nom sans sa partie réservée, remplacée par `numero` ; « Village – Hameau » garde la moitié permise. */
export function taire(nom: string, r: NomsReserves, pres: boolean, numero: string): string {
  const un = (q: string): string | null => {
    const mots = q.split(" "); for (let i = 0; i < mots.length; i++) {
      if (pres && r.includes(empreinte(mots.slice(i).join(" ").replace(/ \([ABLK] ?\d+\)$/, "")))) return i ? [...mots.slice(0, i), numero].join(" ").trim() : null;
    } return q;
  };
  const gardes = nom.split(" – ").map(un).filter((q) => q !== null); return gardes.length ? gardes.join(" – ") : numero;
}
/** Tuile prête à jouer. `loin` : distance à la piste d'un point de la tuile (m). */
export function nommer(t: TuileReelle, r: NomsReserves, loin: (x: number, z: number) => number): TuileReelle {
  const noms: string[] = [], rang = (q: string) => { const i = noms.indexOf(q); return i < 0 ? noms.push(q) - 1 : i; }, rues = new Map<string, { numero: string; pres: boolean }>(), defaut = t.routes.map((q) => numeroDe(t.noms[q[12]])).find(Boolean) ?? ""; // la route numérotée de la tuile, à défaut
  const routes = t.routes.map((q) => { const o = [...q] as typeof q, pres = loin(q[14][0] / 100, q[14][1] / 100) < PRES, numero = numeroDe(t.noms[q[12]]); rues.set(q[0], { numero, pres }); o[12] = rang(taire(t.noms[q[12]], r, pres, numero || "Route locale")); o[13] = rang(taire(t.noms[q[13]], r, pres, numero || defaut || VIDE)); return o; });
  const noeuds = t.noeuds.map((q) => { const o = [...q] as typeof q; o[7] = rang(taire(t.noms[q[7]], r, loin(q[1] / 100, q[2] / 100) < PRES, numeroDe(t.noms[q[7]]) || "Route locale")); return o; });
  const services = t.services.map((s) => { const o = [...s] as typeof s, u = rues.get(s[1]); o[4] = taire(s[4], r, u?.pres ?? false, u?.numero || defaut) || "Atelier"; return o; });
  // Un vrai village garde son nom ; un homonyme de virage, près de la piste, n'entre ni sur un panneau ni sur une plaque.
  const permis = (q: string, pres: boolean) => !(pres && r.includes(empreinte(q))), lieuN = new Map(t.noeuds.map((q) => [q[0], loin(q[1] / 100, q[2] / 100) < PRES]));
  const passages = t.passages?.map((q) => { const o = [...q] as typeof q; o[5] = q[5] >= 0 && permis(t.noms[q[5]], rues.get(q[0])?.pres ?? false) ? rang(t.noms[q[5]]) : -1; return o; });
  const directions = t.directions?.map(([n, route, ...l]) => { const d: number[] = []; for (let i = 0; i + 1 < l.length; i += 2) if (permis(t.noms[l[i]], lieuN.get(n) ?? false)) d.push(rang(t.noms[l[i]]), l[i + 1]); return [n, route, ...d] as [string, string, ...number[]]; }).filter((q) => q.length > 2);
  return { ...t, noms, routes, noeuds, services, ...(passages && { passages }), ...(directions && { directions }) };
}
