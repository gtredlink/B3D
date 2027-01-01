// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Contrôle d'autoroute à deux équipes : la première mesure, la seconde attend à l'aire suivante, un à deux kilomètres plus loin. */
import type { LecteurVoie } from "../physique/regulateur.ts";
import type { Embuscade } from "../police.ts";
import { placeAuBord } from "./radars.ts";
import type { Carte, PointRoute, TronconRoute } from "./types.ts";

export interface PointDevant { r: TronconRoute; i: number; p: PointRoute; sens: 1 | -1; /** Mètres depuis le départ. */ m: number }
type Reseau = Pick<Carte, "routes" | "noeuds">;
const index = (P: readonly PointRoute[], s: number) => { let a = 0, b = P.length - 1; while (a < b) { const m = (a + b) >> 1; if (P[m].s < s) a = m + 1; else b = m; } return a; };
/** La route devant soi sur `loin` mètres. Elle se prolonge d'un tronçon d'autoroute au suivant, et s'arrête à tout autre carrefour. */
export function routeDevant(carte: Reseau, id: string, s: number, sens: 1 | -1, loin: number): PointDevant[] {
  let r = carte.routes.find((q) => q.id === id); const l: PointDevant[] = []; if (!r) return l; let i = index(r.points, s), m = 0;
  for (let tour = 0; r && tour < 24; tour++) {
    const P: readonly PointRoute[] = r.points; for (; i >= 0 && i < P.length && m <= loin; i += sens) { const p = P[i], a = l.at(-1)?.p; if (a) m += Math.hypot(p.x - a.x, p.z - a.z); l.push({ r, i, p, sens, m }); }
    if (m > loin || !r.autoroute) break;
    const n: number | undefined = sens > 0 ? r.noeudArrivee : r.noeudDepart, ici: TronconRoute = r, suite: TronconRoute | undefined = n === undefined ? undefined : carte.routes.find((q) => q !== ici && q.autoroute && !q.bretelle && q.terrePlein && (q.noeudDepart === n || q.noeudArrivee === n)); if (!suite) break;
    const z = l.at(-1)!, d = suite.noeudDepart === n ? suite.points[0] : suite.points[suite.points.length - 1]; sens = suite.noeudDepart === n ? 1 : -1; if (Math.hypot(d.x - z.p.x, d.z - z.p.z) > 60 || (d.tx * z.p.tx + d.tz * z.p.tz) * sens * z.sens < 0.7) break;
    r = suite; i = sens > 0 ? 0 : suite.points.length - 1;
  }
  return l;
}
/** Même route, dans la file à `d` mètres à droite de l'axe (sens de marche). */
export const fileDevant = (l: readonly PointDevant[], d: number) => l.map(({ p, sens }) => ({ x: p.x - p.tz * sens * d, y: p.y, z: p.z + p.tx * sens * d }));

/** Une embuscade sur l'autoroute que suit le joueur, si une aire s'y prête ; sinon null : les appareils automatiques suffisent. */
export function embuscadeDevant(carte: Carte, id: string | undefined, s: number, sens: 1 | -1, alea: () => number): Embuscade | null {
  const ici = carte.routes.find((r) => r.id === id); if (!ici?.autoroute || ici.bretelle || !ici.terrePlein) return null;
  const l = routeDevant(carte, ici.id, s, sens, 6000);
  for (const a of carte.stations) {
    let k = -1, m = 60; l.forEach((q, i) => { const d = Math.hypot(q.p.x - a.x, q.p.z - a.z); if (d < m) { m = d; k = i; } }); if (k < 0) continue;
    const q = l[k]; if (((a.x - q.p.x) * -q.p.tz + (a.z - q.p.z) * q.p.tx) * q.sens < 0 || q.m < 1550) continue; // aire de l'autre sens, ou trop proche
    // L'équipe qui part : au premier bord libre après l'aire, passé la glissière et la voie d'insertion.
    const depart = l.slice(k).find((c) => c.m > q.m + 30 && c.m < q.m + 650 && placeAuBord(carte, c.r, c.i, c.sens, 3.2, 2.8)), aire = depart && placeAuBord(carte, depart.r, depart.i, depart.sens, 3.2, 2.8); if (!aire) continue;
    const vise = 1000 + 900 * alea(), places = l.filter((c) => c.m > 450 && depart!.m - c.m > 1050 && depart!.m - c.m < 2000).sort((c, d) => Math.abs(depart!.m - c.m - vise) - Math.abs(depart!.m - d.m - vise)).slice(0, 160);
    for (const c of places) { const mesure = placeAuBord(carte, c.r, c.i, c.sens, 3.2, 2.8); if (mesure && mesure.limite >= 110 && l.every((e) => Math.abs(e.m - c.m) > 120 || Math.abs(e.p.courbure) < 1 / 260)) return { mesure, aire }; }
  }
  return null;
}
/** La file du joueur, prolongée devant lui. Vide hors de la route ou en travers. */
export function suiteDe(carte: Reseau, voie: LecteurVoie | null, j: { x: number; y: number; z: number; cap: number }, loin: number): { x: number; y: number; z: number }[] {
  const q = voie?.(j.x, j.z, j.y); if (!q?.trace || q.s === undefined) return []; const a = Math.sin(j.cap) * q.tx - Math.cos(j.cap) * q.tz; if (Math.abs(a) < 0.8) return [];
  const sens = a > 0 ? 1 : -1, sx = Math.sin(j.cap), cx = Math.cos(j.cap); return fileDevant(routeDevant(carte, q.trace.r.id, q.s, sens, loin), q.d * sens).filter((p, i) => i > 3 || (p.x - j.x) * sx - (p.z - j.z) * cx > 1);
}
