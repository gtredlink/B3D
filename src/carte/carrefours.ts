// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Emprise revêtue d'un croisement sans îlot : les chaussées se rejoignent par des angles arrondis, au lieu d'une grande place ronde vide. */
import type { NoeudMonde, TronconRoute } from "./types.ts";

/** Bras à `dist` m du nœud : point d'axe, direction qui s'éloigne du nœud, demi-largeur. */
export interface Bras { route: TronconRoute; dep: boolean; x: number; z: number; ex: number; ez: number; demi: number; /** Altitude de l'axe et pente en travers (par mètre vers la droite d'un point qui s'éloigne du nœud). */ y: number; dev: number }

/** Hauteur du plateau d'un carrefour en (x, z) : plan horizontal, ou incliné comme les routes qui s'y croisent. */
export const hauteurPlateau = (nd: NoeudMonde, x: number, z: number) => (nd.pente ? nd.y + nd.pente[0] * (x - nd.x) + nd.pente[1] * (z - nd.z) : nd.y);
export function brasA(nd: NoeudMonde, route: TronconRoute, dist: number): Bras {
  const l = route.points, tot = l[l.length - 1].s, dep = route.noeudDepart === nd.id, s = Math.min(tot, Math.max(0, dep ? dist : tot - dist));
  let i = 0; while (i < l.length - 2 && l[i + 1].s < s) i++;
  const a = l[i], b = l[i + 1], t = (s - a.s) / Math.max(1e-6, b.s - a.s), lg = Math.hypot(b.x - a.x, b.z - a.z) || 1, c = dep ? 1 : -1;
  return { route, dep, x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, ex: (c * (b.x - a.x)) / lg, ez: (c * (b.z - a.z)) / lg, demi: route.largeur / 2, y: a.y + (b.y - a.y) * t, dev: c * (a.devers + (b.devers - a.devers) * t) };
}

type P2 = [number, number];

/** Un coin par intervalle entre deux bras voisins : du bord d'un bras au bord du suivant, angle arrondi compris. */
export function coinsCarrefour(nd: NoeudMonde, bras: readonly Bras[]): P2[][] {
  const tries = [...bras].sort((a, b) => Math.atan2(a.z - nd.z, a.x - nd.x) - Math.atan2(b.z - nd.z, b.x - nd.x));
  return tries.map((a, k) => {
    const b = tries[(k + 1) % tries.length], out: P2[] = [];
    // Bord de `a` du côté de `b`, puis bord de `b` du côté de `a`.
    const p: P2 = [a.x - a.ez * a.demi, a.z + a.ex * a.demi], q: P2 = [b.x + b.ez * b.demi, b.z - b.ex * b.demi];
    out.push(p);
    // Coin : là où les deux bords prolongés vers le nœud se coupent. Bras presque alignés ou trop serrés : on relie droit.
    const det = a.ex * b.ez - a.ez * b.ex, dx = p[0] - q[0], dz = p[1] - q[1], u = Math.abs(det) < 0.2 ? -1 : (b.ez * dx - b.ex * dz) / det, v = Math.abs(det) < 0.2 ? -1 : (a.ez * dx - a.ex * dz) / det;
    if (u > 0.5 && v > 0.5) {
      const r = Math.min(9, u, v), cx = p[0] - a.ex * u, cz = p[1] - a.ez * u;
      for (let i = 0; i <= 10; i++) {
        const t = i / 10, m = (1 - t) ** 2, n = 2 * t * (1 - t), w = t * t;
        out.push([m * (cx + a.ex * r) + n * cx + w * (cx + b.ex * r), m * (cz + a.ez * r) + n * cz + w * (cz + b.ez * r)]);
      }
    }
    out.push(q);
    return out;
  });
}

/** Contour (x, z) du revêtement, dans l'ordre des angles, étoilé vu du nœud. */
export const contourCarrefour = (nd: NoeudMonde, bras: readonly Bras[]): P2[] => coinsCarrefour(nd, bras).flat();

/** Rayon revêtu d'un giratoire, bande de rive comprise. */
export const rayonAnneau = (nd: NoeudMonde) => (nd.giratoire?.rExt ?? 0) + 0.9;

/**
 * Raccords d'un giratoire : de chaque côté d'un bras, le bord de la chaussée rejoint l'anneau par un arc tangent aux deux.
 * `arc` va du bras vers l'anneau, `angle` est l'azimut du point de tangence sur l'anneau, `cote` = +1 à droite en s'éloignant du nœud.
 */
export interface Raccord { bras: Bras; cote: 1 | -1; coin: P2; arc: P2[]; angle: number }
export function raccordsGiratoire(nd: NoeudMonde, routes: readonly TronconRoute[]): Raccord[] {
  const R = rayonAnneau(nd), out: Raccord[] = [];
  for (const r of routes) {
    const b = brasA(nd, r, R + 4), d = b.demi, max = (nd.rayon ?? R + 7) - 0.3;
    // Arc le plus large qui tienne dans le plateau.
    let rf = 9; while (rf > 1 && Math.sqrt(Math.max(0, (R + rf) ** 2 - (d + rf) ** 2)) > max) rf -= 0.5;
    const L = Math.sqrt(Math.max(0, (R + rf) ** 2 - (d + rf) ** 2)), l0 = Math.sqrt(Math.max(0, R * R - d * d));
    // Axe du bras prolongé jusqu'au nœud : repère (e, droite) centré sur lui.
    const cap = Math.atan2(b.z - nd.z, b.x - nd.x), ex = Math.cos(cap), ez = Math.sin(cap);
    for (const c of [1, -1] as const) {
      const P = (l: number, t: number): P2 => [nd.x + ex * l - ez * c * t, nd.z + ez * l + ex * c * t], arc: P2[] = [];
      // Centre de l'arc en (L, d + rf) ; de la tangence sur le bord (droit vers l'axe) à la tangence sur l'anneau (droit vers le nœud).
      const a0 = -Math.PI / 2, a1 = Math.atan2(-(d + rf), -L);
      for (let i = 0; i <= 8; i++) { const a = a0 + ((a1 - a0) * i) / 8; arc.push(P(L + Math.cos(a) * rf, d + rf + Math.sin(a) * rf)); }
      const f = arc[8]; out.push({ bras: b, cote: c, coin: P(l0 - 0.3, d - 0.3), arc, angle: Math.atan2(f[1] - nd.z, f[0] - nd.x) });
    }
  }
  return out;
}

const dansTriangle = (x: number, z: number, a: P2, b: P2, c: P2) => {
  const s = (p: P2, q: P2) => (q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0]), u = s(a, b), v = s(b, c), w = s(c, a);
  return (u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0);
};
/** Triangles revêtus d'un carrefour, hors anneau : sert au dessin comme à l'adhérence, pour que l'œil et le pneu soient d'accord. */
export function trianglesCarrefour(nd: NoeudMonde, routes: readonly TronconRoute[]): [P2, P2, P2][] {
  const t: [P2, P2, P2][] = [];
  if (nd.giratoire) for (const r of raccordsGiratoire(nd, routes)) for (let i = 0; i < r.arc.length - 1; i++) t.push([r.coin, r.arc[i], r.arc[i + 1]]);
  else { const c = contourCarrefour(nd, routes.map((r) => brasA(nd, r, nd.rayon ?? 0))); for (let i = 0; i < c.length; i++) t.push([[nd.x, nd.z], c[i], c[(i + 1) % c.length]]); }
  return t;
}
export const estRevetu = (nd: NoeudMonde, tri: readonly [P2, P2, P2][], x: number, z: number) =>
  (nd.giratoire !== undefined && Math.hypot(x - nd.x, z - nd.z) <= rayonAnneau(nd)) || tri.some(([a, b, c]) => dansTriangle(x, z, a, b, c));

/** Dans une patte à trois bras de même rang, celui qui n'est dans le prolongement d'aucun autre : c'est lui qui cède. */
export function brasIsole(bras: readonly Bras[]): TronconRoute {
  const droit = (b: Bras) => Math.min(...bras.filter((q) => q !== b).map((q) => b.ex * q.ex + b.ez * q.ez));
  return bras.reduce((m, b) => (droit(b) > droit(m) ? b : m)).route;
}
