// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Le circuit est levé en UTM 32, la région autour de lui en Lambert-93, comme toute l'exploration. Il y est posé d'un bloc, tourné
 * autour du portail du parking, sans la moindre déformation : à 5 km de là, l'écart avec ses voisins réels reste sous 5 m.
 */
import type { TraceCircuit } from "../tuileReelle.ts";

/** Portail dans le repère du circuit (x, z), le même point en mètres Lambert-93, et l'angle entre les deux nords. */
export const ANCRE = { x: 266.604, z: 1839.465, e: 982533.41, n: 7034761.586, angle: 0.0775580467 } as const;
export interface Pose { vers(x: number, z: number): [number, number]; depuis(x: number, z: number): [number, number]; cap(c: number): number; angle: number; dx: number; dz: number }
const C = Math.cos(ANCRE.angle), S = Math.sin(ANCRE.angle);

/** Pose du circuit dans un monde dont l'origine est (e, n) Lambert-93. */
export function poseDe(o: { e: number; n: number }): Pose {
  const X = ANCRE.e - o.e, Z = o.n - ANCRE.n;
  return {
    vers: (x, z) => { const u = x - ANCRE.x, w = z - ANCRE.z; return [X + u * C + w * S, Z - u * S + w * C]; },
    depuis: (x, z) => { const u = x - X, w = z - Z; return [ANCRE.x + u * C - w * S, ANCRE.z + u * S + w * C]; },
    cap: (c) => c - ANCRE.angle, angle: ANCRE.angle, dx: X, dz: Z,
  };
}
/** Le tracé et tout ce qui s'y rattache, posés. Les altitudes, les largeurs et les dévers ne changent pas. */
export function poserTrace(t: TraceCircuit, q: Pose): TraceCircuit {
  const n = t.pts.length / 3, pts = new Array<number>(n * 3), o: [number, number] = q.vers(0, 0), tourner = (x: number, z: number): [number, number] => { const p = q.vers(x, z); return [p[0] - o[0], p[1] - o[1]]; };
  // Écarts d'écarts : une rotation s'y applique telle quelle ; seul le premier point porte aussi le déplacement.
  for (let i = 0; i < n; i++) { const [x, z] = tourner(t.pts[i * 3], t.pts[i * 3 + 1]); pts[i * 3] = x + (i ? 0 : o[0] * 1000); pts[i * 3 + 1] = z + (i ? 0 : o[1] * 1000); pts[i * 3 + 2] = t.pts[i * 3 + 2]; }
  return {
    ...t, pts,
    ponts: t.ponts.map(([x, z, cap, ...r]) => [...q.vers(x, z), q.cap(cap), ...r] as (typeof t.ponts)[number]),
    ...(t.acces && { acces: t.acces.map((l) => l.flatMap((v, i) => (i % 2 ? [] : q.vers(v / 10, l[i + 1] / 10).map((w) => w * 10)))) }),
    ...(t.monuments && { monuments: t.monuments.map(([f, x, z, cap, ...r]) => [f, ...q.vers(x, z), cap - (q.angle * 180) / Math.PI, ...r] as NonNullable<typeof t.monuments>[number]) }),
  };
}
