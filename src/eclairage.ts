// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Phares des autres sur le véhicule du joueur : qui l'éclaire, et combien (sans Three.js). */
import { borne } from "./physique/maths.ts";

export interface Phares { x: number; y: number; z: number; cap: number; avance: number; force: number }
interface Source { x: number; z: number; cap: number; dL: number }
/** Portée utile des feux de croisement d'un autre usager, m. */
const PORTEE = 48;
/** Part du faisceau de `o` reçue au point (x, z) : 0 hors du cône ou trop loin, 1 en plein dedans. */
export function eclairement(o: Source, x: number, z: number): number {
  const s = Math.sin(o.cap), c = Math.cos(o.cap), dx = x - o.x, dz = z - o.z, lo = dx * s - dz * c - o.dL, la = Math.abs(dx * c + dz * s);
  // Le joueur a une longueur : il commence à être éclairé avant que son centre n'entre dans le cône.
  if (lo < -3 || lo > PORTEE) return 0;
  return borne((PORTEE - lo) / 14, 0, 1) * borne((lo + 3) / 3, 0, 1) * borne((3.4 + Math.max(0, lo) * 0.36 - la) / 1.4, 0, 1);
}
/** Les `n` usagers qui éclairent le plus le joueur, du plus fort au plus faible. */
export function eclaireurs<T extends Source>(l: readonly T[], x: number, z: number, n: number, allume: (o: T) => boolean): { o: T; force: number }[] {
  const r: { o: T; force: number }[] = [];
  for (const o of l) {
    if (Math.abs(o.x - x) > PORTEE + 8 || Math.abs(o.z - z) > PORTEE + 8) continue;
    const e = eclairement(o, x, z); if (e <= 0 || !allume(o)) continue;
    r.push({ o, force: e });
  }
  return r.sort((a, b) => b.force / (6 + Math.hypot(b.o.x - x, b.o.z - z)) - a.force / (6 + Math.hypot(a.o.x - x, a.o.z - z))).slice(0, n);
}
