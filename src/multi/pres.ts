// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Multijoueur : place libre sur la route près d'un autre joueur, derrière lui d'abord. Sans rien de propre à un circuit : vaut aussi pour une grande carte. */
import { centreObstacle, type Obstacle } from "../chocs.ts";

interface Route { recaler(x: number, z: number, yRef?: number): { x: number; z: number; cap: number; y?: number }; autour(x: number, z: number): readonly Obstacle[] }
/** Distances essayées (m) : derrière, puis devant. Jamais collé à lui. */
const PAS = [14, 21, 28, 36, 45, 55, -18, -26, -36];
/** Plus loin que cela de la chaussée (m), il est garé : stands, parking. */ const GARE = 14, LIEU = 260;
const ECART = 7, ETAGE = 5;
/** `rang` : chacun commence par une place à lui. Deux joueurs qui arrivent au même instant ne se voient pas encore l'un l'autre. */
export function placePres(q: { x: number; y: number; z: number; cap: number }, route: Route, autres: readonly { x: number; z: number }[], demiLongueur: number, rang = 0): { x: number; z: number; cap: number; y?: number } | null {
  const s = Math.sin(q.cap), c = Math.cos(q.cap);
  for (let i = 0; i < PAS.length; i++) {
    const d = PAS[(i + rang) % PAS.length];
    const r = route.recaler(q.x - s * d, q.z + c * d, q.y), loin = Math.hypot(r.x - q.x, r.z - q.z);
    if (loin < ECART || loin > 90 || (r.y !== undefined && Math.abs(r.y - q.y) > ETAGE)) continue; // autre étage d'un pont, ou route trop éloignée
    if (autres.some((o) => Math.hypot(o.x - r.x, o.z - r.z) < ECART)) continue;
    if (route.autour(r.x, r.z).some((o) => { const k = o.forme === "boite" ? o : centreObstacle(o); return Math.hypot(k.x - r.x, k.z - r.z) < demiLongueur + 0.6; })) continue;
    return r;
  }
  return null;
}
/** Il est garé hors de la route : le départ le plus proche (stands, parking), plutôt que la piste à côté. */
export function lieuPres<D extends { x: number; z: number }>(q: { x: number; y: number; z: number }, route: Pick<Route, "recaler">, departs: readonly D[]): D | null {
  const r = route.recaler(q.x, q.z, q.y); if (Math.hypot(r.x - q.x, r.z - q.z) < GARE) return null;
  const l = departs.map((d) => ({ d, m: Math.hypot(d.x - q.x, d.z - q.z) })).sort((a, b) => a.m - b.m)[0]; return l && l.m < LIEU ? l.d : null;
}
