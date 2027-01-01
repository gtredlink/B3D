// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Monde autour des garages aux heures d'ouverture : quelqu'un de l'atelier qui va et vient, des passionnés qui discutent, un client au téléphone. */
import { dansBoite, type Fond, type Passant } from "./fondLieux.ts";
import type { Garage } from "./garage.ts";
import type { Obstacle } from "./chocs.ts";
import type { Carte } from "./carte/types.ts";

export const OUVERTURE = [8, 19] as const;
// Repère du garage : u vers l'atelier, w vers l'arrière ; la baie (|u| < 2,5) reste libre.
const GENS: readonly (readonly Passant[])[] = [
  [{ pts: [[5, 6.9], [8.4, 6.9]], travail: true }, { pts: [[5, -7]], pose: "discute", vers: 0 }, { pts: [[5.95, -7]], pose: "discute", vers: 180 }],
  [{ pts: [[5, -6.9], [8.4, -6.9]], travail: true }, { pts: [[5.2, 7]], pose: "telephone", vers: 180 }],
  [{ pts: [[5, 6.6]], pose: "discute", vers: 0, travail: true }, { pts: [[5.95, 6.6]], pose: "discute", vers: 180 }, { pts: [[8.2, -7.1], [5, -7.1]] }],
];
/** Une place ne vaut que sur du sol presque plat, hors chaussée et hors de tout obstacle. */
export function accueils(carte: Carte): Fond[] {
  if (carte.circuit) return [];
  return carte.garages.flatMap((g: Garage, i) => {
    const s = Math.sin(g.cap), c = Math.cos(g.cap), y0 = carte.hauteurSol(g.x, g.z);
    const libre = (u: number, w: number) => { const x = g.x + c * u - s * w, z = g.z + s * u + c * w; return Math.abs(carte.hauteurSol(x, z) - y0) < 1 && (carte.bordRoute?.(x, z) ?? 9) > 0.8 && !carte.autour(x, z).some((o: Obstacle) => (o.forme === "boite" ? dansBoite(o, x, z, 0.35) : o.forme === undefined && Math.hypot(o.x - x, o.z - z) < o.r + 0.4)); };
    const gens = GENS[i % GENS.length].filter((p) => p.pts.every(([u, w], k) => { const [u1, w1] = p.pts[k + 1] ?? [u, w]; for (let t = 0; t <= 1; t += 0.125) if (!libre(u + (u1 - u) * t, w + (w1 - w) * t)) return false; return true; }));
    if (!gens.length) return [];
    return [{ l: { id: g.id, nom: g.nom, zone: "", x: g.x, z: g.z, cap: g.cap, difficulte: 1, genre: "depot", bord: 0 }, plan: { P: 0, w0: 0, w1: 0, acces: 0, entree: 0, sols: [], boites: [], parcs: [], gens }, x0: 0, z0: 0, m: 1, zA: 0, large: 0, xRoute: 0, passage: null, facade: null, etals: [], cx: g.x, cz: g.z, r: 8, ouvert: OUVERTURE } satisfies Fond];
  });
}
