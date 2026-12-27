/** Emprise revêtue d'un croisement sans îlot : les chaussées se rejoignent par des angles arrondis, au lieu d'une grande place ronde vide. */
import type { NoeudMonde, TronconRoute } from "./types.ts";

/** Bras à `dist` m du nœud : point d'axe, direction qui s'éloigne du nœud, demi-largeur. */
export interface Bras { route: TronconRoute; dep: boolean; x: number; z: number; ex: number; ez: number; demi: number; /** Altitude de l'axe et pente en travers (par mètre vers la droite d'un point qui s'éloigne du nœud). */ y: number; dev: number }

export function brasA(nd: NoeudMonde, route: TronconRoute, dist: number): Bras {
  const l = route.points, tot = l[l.length - 1].s, dep = route.noeudDepart === nd.id, s = Math.min(tot, Math.max(0, dep ? dist : tot - dist));
  let i = 0; while (i < l.length - 2 && l[i + 1].s < s) i++;
  const a = l[i], b = l[i + 1], t = (s - a.s) / Math.max(1e-6, b.s - a.s), lg = Math.hypot(b.x - a.x, b.z - a.z) || 1, c = dep ? 1 : -1;
  return { route, dep, x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, ex: (c * (b.x - a.x)) / lg, ez: (c * (b.z - a.z)) / lg, demi: route.largeur / 2, y: a.y + (b.y - a.y) * t, dev: c * (a.devers + (b.devers - a.devers) * t) };
}

/** Contour (x, z) du revêtement, dans l'ordre des angles, étoilé vu du nœud. */
export function contourCarrefour(nd: NoeudMonde, bras: readonly Bras[]): [number, number][] {
  const tries = [...bras].sort((a, b) => Math.atan2(a.z - nd.z, a.x - nd.x) - Math.atan2(b.z - nd.z, b.x - nd.x)), out: [number, number][] = [];
  tries.forEach((a, k) => {
    const b = tries[(k + 1) % tries.length];
    // Bord de `a` du côté de `b`, puis bord de `b` du côté de `a`.
    const p = [a.x - a.ez * a.demi, a.z + a.ex * a.demi], q = [b.x + b.ez * b.demi, b.z - b.ex * b.demi];
    out.push([a.x + a.ez * a.demi, a.z - a.ex * a.demi], [p[0], p[1]]);
    // Coin : là où les deux bords prolongés vers le nœud se coupent. Bras presque alignés ou trop serrés : on relie droit.
    const det = a.ex * b.ez - a.ez * b.ex, dx = p[0] - q[0], dz = p[1] - q[1], u = Math.abs(det) < 0.2 ? -1 : (b.ez * dx - b.ex * dz) / det, v = Math.abs(det) < 0.2 ? -1 : (a.ez * dx - a.ex * dz) / det;
    if (u <= 0.5 || v <= 0.5) return;
    const r = Math.min(7, u, v), cx = p[0] - a.ex * u, cz = p[1] - a.ez * u;
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, m = (1 - t) ** 2, n = 2 * t * (1 - t), w = t * t;
      out.push([m * (cx + a.ex * r) + n * cx + w * (cx + b.ex * r), m * (cz + a.ez * r) + n * cz + w * (cz + b.ez * r)]);
    }
  });
  return out;
}
