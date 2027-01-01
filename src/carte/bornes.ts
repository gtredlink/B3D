// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Bornes de recharge le long des routes, posées en tout dernier : rien d'existant ne bouge. Les sites des îles fournies sont rangés d'avance (`bornesPosees.ts`), à l'écart
 * des maisons, fermes et enclos : la campagne est tirée ensuite, et un site trop près déplacerait des maisons déjà vendues au joueur (`tests/recharge.test.ts`).
 * Aucun nom de route ici : les grosses stations d'autoroute reçoivent des bornes à côté des pompes, puis chaque réseau comble les vides de la carte.
 * Les bornes des parkings (supermarchés, hôtels, ports…) viennent du décor des lieux : `bornesDesFonds`, `fondLieux.ts`.
 */
import { type Borne, LARGEUR_PLACE, type Place as Case, puissanceSite, type Reseau, RESEAUX } from "../recharge.ts";
import { type Chantier, type Gabarit, lieuDe, outiller, type Place, villeDepart } from "./implantations.ts";
import type { TronconRoute } from "./types.ts";

type Point = { x: number; z: number };
/** Voie de passage le long de la route, puis places en épi droit et bornes au bout. */
const VOIE = 7.4, PROFONDEUR = 14.4;
const GABARIT: Gabarit = { plat: 21, biseau: 14, profondeur: PROFONDEUR, axe: VOIE + 2.5, fond: PROFONDEUR + 2 - VOIE - 2.5, courbure: 0.004, pente: 0.035, rayon: Math.hypot(12, PROFONDEUR / 2) };
/** Grosses stations d'autoroute qui font les deux. */
export const NB_MIXTES = 5;
/** Aucun point d'une route bitumée à plus de tant de mètres (à vol d'oiseau) d'une borne du réseau, tant qu'il reste un terrain pour la poser ; nombre maximal pour cent kilomètres. */
export const MAILLES = { marque: { portee: 2600, pour100: 6 }, rapide: { portee: 4600, pour100: 3 } } as const;
/** Entre deux sites de recharge, m. */
const ECART_SITES = 450;
const D = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
/** Écart de prix d'une borne à l'autre : ±6 %, toujours le même. */
export const ecartDe = (id: string) => { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (((h >>> 0) % 13) - 6) / 100; };

/** Site rangé d'avance : réseau, identifiant, nom, route, rang du point, côté, nombre de places, station voisine. */
export type PoseBorne = readonly [reseau: Reseau, id: string, nom: string, route: string, i: number, cote: 1 | -1, places: number, station?: string];
/** Rangée de `n` places perpendiculaires à la route, centrée sur le point `i` du tronçon. */
function rangee(r: TronconRoute, i: number, cote: 1 | -1, n: number, dec = 0): Case[] {
  const p = r.points[i], e = (r.largeur / 2 + VOIE + 2.5) * cote, ox = -p.tz * cote, oz = p.tx * cote, cap = Math.atan2(ox, -oz);
  return Array.from({ length: n }, (_, k) => { const lo = (k - (n - 1) / 2) * LARGEUR_PLACE + dec; return { x: p.x + p.tx * lo - p.tz * e, z: p.z + p.tz * lo + p.tx * e, cap }; });
}
const borneDe = ([reseau, id, nom, , i, cote, n, station]: PoseBorne, r: TronconRoute): Borne => { const places = rangee(r, i, cote, n); return { id, nom, reseau, ...puissanceSite(reseau, id, { aire: Boolean(station) }), ...places[0], places, ecart: ecartDe(id), ...(station ? { station } : {}) }; };
/** Ouvre l'aire d'un site : chaussée élargie, arbres retirés. */
function ouvrir(c: Chantier, r: TronconRoute, i: number, cote: 1 | -1) {
  const pas = r.points[r.points.length - 1].s / (r.points.length - 1), m = rangee(r, i, cote, 1)[0]; if (!c.occupe.has(r.id)) c.occupe.set(r.id, new Uint8Array(r.points.length));
  c.elargir(r, i, cote, Math.ceil((GABARIT.plat / 2 + GABARIT.biseau) / pas), PROFONDEUR, GABARIT.plat, GABARIT.biseau, false);
  for (let n = c.arbres.length - 1; n >= 0; n--) if (D(c.arbres[n], m) < 22) c.arbres.splice(n, 1);
}
/** Sites rangés d'avance ; null si une route a changé : il faut relancer outils/poserFonds.ts. */
export function relireBornes(c: Chantier, poses: readonly PoseBorne[]): Borne[] | null {
  const par = new Map(c.routes.map((r) => [r.id, r])); if (poses.some((q) => !par.get(q[3])?.points[q[4]])) return null;
  return poses.map((q) => { const r = par.get(q[3])!; ouvrir(c, r, q[4], q[5]); return borneDe(q, r); });
}
/** Cherche tous les sites. `poses` : reçoit de quoi les retrouver. */
export function implanterBornes(c: Chantier, evites: readonly (Point & { r?: number })[], poses: PoseBorne[] = []): Borne[] {
  const { chercher } = outiller(c), out: Borne[] = [], noms = new Set<string>();
  const creer = (reseau: Reseau, id: string, lieu: string, r: TronconRoute, i: number, cote: 1 | -1, n: number, station?: string) => {
    const base = `${RESEAUX[reseau].nom} ${lieu}`; let nom = base; for (let k = 2; noms.has(nom); k++) nom = `${base} ${k}`; noms.add(nom);
    const q: PoseBorne = station ? [reseau, id, nom, r.id, i, cote, n, station] : [reseau, id, nom, r.id, i, cote, n]; ouvrir(c, r, i, cote); poses.push(q); out.push(borneDe(q, r));
  };

  // ----- Grosses stations d'autoroute : bornes sur la même aire, après les pompes dans le sens de la marche -----
  const voisins = [...c.batiments.map((b) => ({ x: b.x, z: b.z, r: Math.hypot(b.largeur, b.profondeur) / 2 })), ...[...c.garages, ...c.relais, ...c.lieux, ...evites].map((q) => ({ x: q.x, z: q.z, r: "r" in q ? Number(q.r) : 24 }))];
  const mixtes = c.stations.flatMap((s) => {
    let r = c.routes[0], i = 0, dist = Infinity; for (const q of c.routes) if (q.aire && q.acces) for (let k = 0; k < q.points.length; k++) { const d = D(q.points[k], s); if (d < dist) { dist = d; r = q; i = k; } }
    if (dist > 22) return [];
    const P = r.points, p = P[i], cote = (s.z - p.z) * p.tx - (s.x - p.x) * p.tz > 0 ? 1 as const : -1 as const, total = P[P.length - 1].s;
    for (const lo of [34, 38, 44, 50, 58, -34, -38, -44, -50, -58]) {
      const but = p.s + lo * cote; let k = i; while (k > 0 && P[k].s > but) k--; while (k < P.length - 1 && P[k].s < but) k++;
      const a = P[k], long = GABARIT.plat / 2 + GABARIT.biseau; if (a.s - long < 1 || total - a.s < long + 1 || Math.abs(a.courbure) > 0.006) continue;
      const places = rangee(r, k, cote, 6), fond = { x: a.x - a.tz * (r.largeur / 2 + PROFONDEUR + 2) * cote, z: a.z + a.tx * (r.largeur / 2 + PROFONDEUR + 2) * cote }, m = places[3];
      if (voisins.some((q) => D(q, m) < q.r + 16) || c.routes.some((q) => q !== r && q.points.some((o) => D(o, m) < q.largeur / 2 + 16 || D(o, fond) < q.largeur / 2 + 6))) continue;
      const y = c.relief(fond.x, fond.z); if (y < 2 || Math.abs(y - a.y) > 5) continue;
      return [{ s, r, k, cote }];
    }
    return [];
  });
  // Les plus écartées les unes des autres.
  const gardees: typeof mixtes = [];
  while (gardees.length < NB_MIXTES && gardees.length < mixtes.length) gardees.push(mixtes.filter((m) => !gardees.includes(m)).reduce((a, b) => { const e = (q: typeof a) => (gardees.length ? Math.min(...gardees.map((g) => D(g.s, q.s))) : -D(q.s, { x: 0, z: 0 })); return e(b) > e(a) ? b : a; }));
  for (const { s, r, k, cote } of gardees) creer("rapide", `bor-${s.id}`, s.nom.replace(/ *\(.*\)/, ""), r, k, cote, 6, s.id);

  // ----- Sites en bord de route : chaque réseau va d'abord au point le moins bien servi -----
  const libres = chercher(GABARIT, 60, 40).filter((q) => q.r.largeur >= 6 && evites.every((o) => D(o, q) > (o.r ?? 45) + 30) && c.relais.every((o) => D(o, q) > 75));
  const bords = c.routes.filter((r) => r.surface === "bitume" && !r.id.startsWith("circuit-")).flatMap((r) => r.points.filter((_, i) => i % 12 === 6)), km = c.routes.reduce((t, r) => t + r.points[r.points.length - 1].s, 0) / 1000;
  const ville = villeDepart(c);
  for (const reseau of ["marque", "rapide"] as const) {
    const M = MAILLES[reseau], max = Math.max(1, Math.round((km * M.pour100) / 100)), l = bords.map((p) => ({ p, d: Math.min(Infinity, ...out.filter((b) => b.reseau === reseau).map((b) => D(b, p))) }));
    const poser = (but: Point, limite: number) => {
      let q: Place | null = null, d = limite; for (const e of libres) { const m = D(e, but); if (m < d && out.every((b) => D(b, e) > ECART_SITES)) { d = m; q = e; } }
      if (!q) return false;
      creer(reseau, `bor-${reseau}-${out.filter((b) => b.reseau === reseau && !b.station).length}`, lieuDe(q.r).replace(/^Petite route (de |d'|du |des )?/, "").replace(/, vers .*/, ""), q.r, q.i, q.cote, reseau === "marque" ? 6 : 4);
      const b = out[out.length - 1]; for (const e of l) e.d = Math.min(e.d, D(b, e.p)); return true;
    };
    // Le premier du constructeur borde la ville de départ.
    if (reseau === "marque" && ville) poser(ville, 4000);
    for (let n = out.filter((b) => b.reseau === reseau && !b.station).length; n < max;) {
      const pire = l.reduce((a, e) => (e.d > a.d ? e : a)); if (pire.d < M.portee) break;
      if (poser(pire.p, Math.min(pire.d, 6000) * 0.85)) n++; else pire.d = 0;
    }
  }
  return out;
}
