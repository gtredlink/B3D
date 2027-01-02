// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Parapets des ponts : ouverts partout où une autre route, à la même hauteur, rejoint l'ouvrage. */
import type { TronconRoute } from "./types.ts";

/** Écart entre le bord de la chaussée et l'axe du parapet, et demi-épaisseur avec un peu de marge (m). */
const ECART = 0.65, GARDE = 0.24 + 0.5;

/** Enlève chaque morceau de parapet (deux points de tracé) qui mordrait sur la chaussée d'une route aboutissant au même carrefour. */
export function ouvrirParapets(routes: readonly TronconRoute[]) {
  const par = new Map<number, TronconRoute[]>();
  for (const r of routes) for (const n of [r.noeudDepart, r.noeudArrivee]) if (n !== undefined) { const l = par.get(n); if (l) l.push(r); else par.set(n, [r]); }
  for (const r of routes) {
    if (r.niveau <= 0) continue;
    const P = r.points, D = r.largeur / 2 + ECART, fin = P.length - 1, ouverts = new Set(r.parapetOuvert);
    for (const [n, bout] of [[r.noeudDepart, P[0]], [r.noeudArrivee, P[fin]]] as const) for (const q of (n === undefined ? undefined : par.get(n)) ?? []) {
      if (q === r) continue;
      for (let i = 0; i < fin; i += 2) {
        const a = P[i], b = P[Math.min(fin, i + 2)]; if (Math.hypot(a.x - bout.x, a.z - bout.z) > 150) continue;
        for (const c of [-1, 1]) {
          const cle = i * 2 + (c > 0 ? 1 : 0); if (ouverts.has(cle)) continue;
          for (let t = 0; t <= 1; t += 0.125) { const x = a.x + (b.x - a.x) * t - (a.tz + (b.tz - a.tz) * t) * D * c, z = a.z + (b.z - a.z) * t + (a.tx + (b.tx - a.tx) * t) * D * c; if (surChaussee(q, x, z, a.y + (b.y - a.y) * t)) { ouverts.add(cle); break; } }
        }
      }
    }
    if (ouverts.size) r.parapetOuvert = ouverts;
  }
}

function surChaussee(q: TronconRoute, x: number, z: number, y: number): boolean {
  const P = q.points, max = q.largeur / 2 + GARDE;
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i]; if (Math.abs(a.x - x) > 40 || Math.abs(a.z - z) > 40) continue;
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, t = ((x - a.x) * dx + (z - a.z) * dz) / l2; if (t < 0 || t > 1) continue; // dans le prolongement d'une route, ce n'est pas elle
    if (Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < max && Math.abs(a.y + (b.y - a.y) * t - y) < 2.5) return true;
  }
  return false;
}
