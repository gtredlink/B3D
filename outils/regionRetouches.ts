// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Retouches des données publiques autour du circuit de l'Eifel, à faire avant la conversion des tuiles (`explo/convertir.ts`) : le
 * giratoire d'entrée, la liaison du portail et les routes qui passent sous la piste. Repère : Lambert-93. Aucun accès réseau.
 */
import fs from "node:fs";
import { lireTrace } from "../src/carte/circuit.ts";
import { ROUTES_OSM } from "../src/carte/explo/osm.ts";
import { versDegres, versLambert } from "../src/carte/explo/projection.ts";
import { pointsDe } from "../src/carte/explo/controleTuile.ts";
import type { TuileReelle } from "../src/carte/explo/tuile.ts";
import { ANCRE, poseDe, poserTrace } from "../src/carte/region/pose.ts";
import { AireTouriste } from "../src/carte/touriste.ts";

/** Repère de travail : x vers l'est, z vers le sud, depuis le portail. */
export const ORIGINE = { e: ANCRE.e, n: ANCRE.n }, pose = poseDe(ORIGINE);
export const circuit = lireTrace(poserTrace(JSON.parse(fs.readFileSync(new URL("../public/cartes/eifel/circuit.json", import.meta.url), "utf8")), pose)), aire = new AireTouriste(circuit);
const borne = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)); export const lisse = (a: number, b: number, v: number) => { const t = borne((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const P = circuit.points, CG = 50, grille = new Map<string, number[]>(); P.forEach((p, i) => { const k = `${Math.floor(p.x / CG)},${Math.floor(p.z / CG)}`, l = grille.get(k); if (l) l.push(i); else grille.set(k, [i]); });
/** Point de la piste le plus proche de (x, z), à moins de `R` mètres ; i = -1 au-delà. */
export const piste = (x: number, z: number, R: number) => { let d = R, i = -1; const q = Math.ceil(R / CG), a = Math.floor(x / CG), b = Math.floor(z / CG); for (let u = -q; u <= q; u++) for (let v = -q; v <= q; v++) for (const k of grille.get(`${a + u},${b + v}`) ?? []) { const m = Math.hypot(P[k].x - x, P[k].z - z); if (m < d) { d = m; i = k; } } return { d, i }; };
/** Hauteur libre exigée entre la chaussée publique et la piste (m), tablier compris. */
const GABARIT = 5.4;

type Pt = { lat: number; lon: number };
const PORTE = aire.en(19313, 82.4), FOND = aire.en(19313, 26), CIBLE = aire.en(19313, 82.4 + 32), EFFET = 170, RECUL = 18;
export const PORTAIL = PORTE;
/** Voie d'accès au parking : une voie de service, à garder en lisant l'extrait. */
export const ACCES = 31009175;
const metres = (g: Pt): [number, number] => { const [e, n] = versLambert(g.lon, g.lat); return [e - ORIGINE.e, ORIGINE.n - n]; }, degres = (x: number, z: number): Pt => { const [lon, lat] = versDegres(ORIGINE.e + x, ORIGINE.n - z); return { lat, lon }; };

/** Éléments OpenStreetMap prêts pour `routesOsm` et `convertirTuile` : voies publiques seulement, entrée du circuit mise en place. */
export function retoucherOsm(elements: readonly any[]): any[] {
  const publiques = new RegExp(`^(${ROUTES_OSM.replace("|raceway", "")})$`), vraie = elements.find((o) => o.id === ACCES && o.type === "way"); if (!vraie) throw new Error("accès du parking absent de l'extrait");
  const noeud = vraie.nodes.at(-1), rond = elements.find((o) => o.type === "way" && o.tags?.junction === "roundabout" && o.nodes?.includes(noeud)); if (!rond) throw new Error("giratoire d'entrée introuvable");
  const c = rond.geometry.slice(1).map(metres), G = [0, 1].map((k) => c.reduce((s: number, q: number[]) => s + q[k], 0) / c.length), D = [CIBLE[0] - G[0], CIBLE[1] - G[1]];
  // Le giratoire touche le parking dessiné : il recule d'une vingtaine de mètres, ses abords avec lui, de moins en moins jusqu'à 170 m.
  const deplacer = (g: Pt): Pt => { const [x, z] = metres(g), d = Math.hypot(x - G[0], z - G[1]); if (d > EFFET) return g; const w = 1 - lisse(16, EFFET, d); return degres(x + D[0] * w, z + D[1] * w); };
  // Un tunnel sous la piste (trois tubes de suite, sous deux routes et le circuit) reste fermé : la route s'arrête RECUL mètres avant chaque bouche.
  const voies = elements.filter((o) => o.type === "way" && o.tags?.highway && publiques.test(o.tags.highway)), fermees = new Set<any>(), bouches = new Set<number>();
  for (const o of voies) if (o.tags.tunnel && o.geometry.some((q: Pt | null) => q && piste(...metres(q), 60).i >= 0)) { fermees.add(o); bouches.add(o.nodes[0]); bouches.add(o.nodes.at(-1)); }
  for (const o of voies) if (!fermees.has(o) && bouches.has(o.nodes[0]) && bouches.has(o.nodes.at(-1))) fermees.add(o); // l'air libre entre deux tubes
  const reculer = (o: any): any => { const g = [...o.geometry], n = [...o.nodes]; for (const fin of [false, true]) { if (!bouches.has(fin ? n.at(-1) : n[0])) continue; if (fin) { g.reverse(); n.reverse(); } let r = RECUL; for (;;) { const a = metres(g[0]), b = metres(g[1]), L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > r || g.length < 3) { const t = Math.min(0.9, r / L); g[0] = degres(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); n[0] = 1000 + (n[0] % 1e6); break; } r -= L; g.shift(); n.shift(); } if (fin) { g.reverse(); n.reverse(); } } return { ...o, geometry: g, nodes: n }; };
  const out = elements.filter((o) => !fermees.has(o) && (o.type !== "way" || !o.tags?.highway || publiques.test(o.tags.highway))).map((o) => {
    if (o.type === "node") return o.tags?.highway ? { ...o, ...deplacer(o) } : o; if (o.type !== "way" || !o.tags?.highway) return o;
    return reculer({ ...o, geometry: (o.geometry as (Pt | null)[]).map((q) => q && deplacer(q)) });
  });
  // La conversion efface les impasses de moins de 75 m : la liaison entre donc dans le parking, et `nettoyer` la ramène au portail.
  const fin = metres(deplacer(vraie.geometry.at(-1)));
  out.push({ type: "way", id: 1, nodes: [1, 2, 3, noeud], tags: { highway: "unclassified", width: "6.5", maxspeed: "30", lanes: "2" }, geometry: [degres(...FOND), degres(...PORTE), degres((PORTE[0] + fin[0]) / 2, (PORTE[1] + fin[1]) / 2), degres(...fin)] });
  return out;
}
/** Altitude à donner à `routesOsm` : le sol mesuré, et celle du parking au portail. */
export const altitudeRegion = (mnt: (e: number, n: number) => number) => (e: number, n: number): number => {
  const x = e - ORIGINE.e, z = ORIGINE.n - n, y = mnt(e, n), a = Math.abs(x) < 130 && Math.abs(z) < 130 ? aire.bord(x, z) : Infinity; if (a >= 30) return y; const w = lisse(4, 30, a); return aire.hauteurEnXZ(x, z) * (1 - w) + y * w;
};
/** Près de la piste, des points tous les 6 m ; dessous, la route va droit d'un côté à l'autre, au gabarit. À appeler sur la réponse de `routesOsm`. */
export function tendreSousPiste(routes: any[], altitude: (e: number, n: number) => number): any[] {
  for (const r of routes) {
    const X = (q: number[]) => q[0] - ORIGINE.e, Z = (q: number[]) => ORIGINE.n - q[1], c = r.geometry.coordinates as number[][], l: number[][] = [c[0]];
    for (let i = 1; i < c.length; i++) { const a = c[i - 1], b = c[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 6), pres = n > 1 && piste((X(a) + X(b)) / 2, (Z(a) + Z(b)) / 2, L / 2 + 60).i >= 0; if (pres) for (let k = 1; k < n; k++) { const e = a[0] + ((b[0] - a[0]) * k) / n, m = a[1] + ((b[1] - a[1]) * k) / n; l.push([e, m, altitude(e, m)]); } l.push(b); }
    const d = l.map((q) => piste(X(q), Z(q), 30)), coupe = d.map((q, i) => { const s = d[i + 1]; if (q.i < 0 || !s || s.i < 0) return false; const p = P[q.i], cote = (v: number[]) => (X(v) - p.x) * -p.tz + (Z(v) - p.z) * p.tx; return q.d < 10 && cote(l[i]) * cote(l[i + 1]) <= 0; });
    coupe.forEach((oui, i) => { if (!oui) return; const y = P[d[i].i].y - GABARIT; let a = i, b = i + 1; while (a > 0 && d[a].i >= 0) a--; while (b < l.length - 1 && d[b].i >= 0) b++; const ya = Math.min(l[a][2], y + 3), yb = Math.min(l[b][2], y + 3); for (let k = a + 1; k < b; k++) { const t = (k - a) / (b - a); l[k][2] = Math.min(l[k][2], Math.max(ya + (yb - ya) * t, y)); } for (let k = a; k <= b; k++) if (d[k].i >= 0 && d[k].d < 14) l[k][2] = Math.min(l[k][2], y); });
    r.geometry.coordinates = l;
  }
  return routes;
}
/** La liaison du portail, coupée au portail et recodée ; null pour toute autre route. */
function rogner(p: [number, number, number][], x0: number, z0: number): number[] | null {
  const fond = (q: number[]) => Math.hypot(q[0] + x0 - FOND[0], q[1] + z0 - FOND[1]) < 3, bout = fond(p[0]) ? 0 : fond(p[p.length - 1]) ? 1 : -1; if (bout < 0) return null;
  const l = bout ? [...p].reverse() : p, dehors = l.findIndex((q) => aire.bord(q[0] + x0, q[1] + z0) > 1.5), g = [[PORTE[0] - x0, PORTE[1] - z0, aire.hauteurEnXZ(...PORTE)], ...l.slice(dehors)]; if (bout) g.reverse();
  const e = g.map((q) => q.map((v) => Math.round(v * 100))), out = [...e[0]]; for (let i = 1; i < e.length; i++) for (let k = 0; k < 3; k++) out.push(e[i][k] - e[i - 1][k] - (i > 1 ? e[i - 1][k] - e[i - 2][k] : 0)); return out;
}
/** Près de la piste (1 km), les rues portent le nom du circuit ou de ses virages : le numéro de la route suffit. Ailleurs, les noms restent ceux de l'exploration. */
const ABORDS = 1000, COURSE = /schleife|rennstrecke/i, numero = (q: string) => /\b([ABLK]) ?(\d+)\b/.exec(q)?.slice(1).join(" ") ?? "Route locale";
/** Noms de rues du circuit retirés ; ni commerce ni dépôt au bord de la piste ; pas de raquette de demi-tour au portail. */
export function nettoyer(t: TuileReelle, e: number, n: number): TuileReelle {
  const x0 = e * 1000 - ORIGINE.e, z0 = ORIGINE.n - (n + 1) * 1000, noms: string[] = [], rang = (q: string) => { const i = noms.indexOf(q); return i < 0 ? noms.push(q) - 1 : i; }, rue = (q: string, x: number, z: number) => rang(COURSE.test(q) || piste(x0 + x, z0 + z, ABORDS).i >= 0 ? numero(q) : q);
  const noeuds = t.noeuds.map((q) => { const o = [...q] as typeof q; o[7] = rue(t.noms[q[7]], q[1] / 100, q[2] / 100); if (o[8] === 1 && Math.hypot(x0 + q[1] / 100 - FOND[0], z0 + q[2] / 100 - FOND[1]) < 3) { o[8] = 2; o[1] = Math.round((PORTE[0] - x0) * 100); o[2] = Math.round((PORTE[1] - z0) * 100); o[3] = Math.round(aire.hauteurEnXZ(...PORTE) * 100); } return o; });
  const bord = new Set<string>(), routes = t.routes.map((q) => { const o = [...q] as typeof q, p = pointsDe(q), m = p[p.length >> 1]; if (p.some((v) => piste(x0 + v[0], z0 + v[1], 90).i >= 0)) bord.add(q[0]); o[12] = rue(t.noms[q[12]], m[0], m[1]); o[13] = rang(t.noms[q[13]]); o[14] = rogner(p, x0, z0) ?? q[14]; return o; });
  return { ...t, noms, noeuds, routes, services: t.services.filter((s) => !bord.has(s[1])) };
}
