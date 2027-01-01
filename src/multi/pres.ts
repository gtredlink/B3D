/** Multijoueur : place libre sur la route près d'un autre joueur, derrière lui d'abord. Sans rien de propre à un circuit : vaut aussi pour une grande carte. */
import { centreObstacle, type Obstacle } from "../chocs.ts";

interface Route { recaler(x: number, z: number, yRef?: number): { x: number; z: number; cap: number; y?: number }; autour(x: number, z: number): readonly Obstacle[] }
/** Distances essayées (m) : derrière, puis devant. Jamais collé à lui. */
const PAS = [14, 21, 28, 36, 45, 55, -18, -26, -36];
const ECART = 7, ETAGE = 5;
export function placePres(q: { x: number; y: number; z: number; cap: number }, route: Route, autres: readonly { x: number; z: number }[], demiLongueur: number): { x: number; z: number; cap: number; y?: number } | null {
  const s = Math.sin(q.cap), c = Math.cos(q.cap);
  for (const d of PAS) {
    const r = route.recaler(q.x - s * d, q.z + c * d, q.y), loin = Math.hypot(r.x - q.x, r.z - q.z);
    if (loin < ECART || loin > 90 || (r.y !== undefined && Math.abs(r.y - q.y) > ETAGE)) continue; // autre étage d'un pont, ou route trop éloignée
    if (autres.some((o) => Math.hypot(o.x - r.x, o.z - r.z) < ECART)) continue;
    if (route.autour(r.x, r.z).some((o) => { const k = o.forme === "boite" ? o : centreObstacle(o); return Math.hypot(k.x - r.x, k.z - r.z) < demiLongueur + 0.6; })) continue;
    return r;
  }
  return null;
}
