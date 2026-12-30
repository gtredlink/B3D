/** Hôtels du monde ouvert : on s'arrête devant pour y passer la nuit. Prix moyens 2026 d'une nuit : 119 € en trois étoiles, 195 € en quatre étoiles sur la côte. */
import type { LieuTaxi } from "./lieux.ts";
const RAYON = 20, COTE = 2500;
export const hotelProche = (lieux: readonly LieuTaxi[] | undefined, x: number, z: number) => lieux?.find((l) => l.genre === "hotel" && Math.hypot(l.x - x, l.z - z) < RAYON) ?? null;
/** Près d'une plage, tarif de la côte ; ± 15 % d'un hôtel à l'autre, toujours le même. */
export function prixNuit(h: LieuTaxi, lieux: readonly LieuTaxi[]): number {
  const mer = lieux.some((l) => l.genre === "plage" && Math.hypot(l.x - h.x, l.z - h.z) < COTE), g = [...h.id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7);
  return Math.round((mer ? 195 : 119) * (0.85 + (0.3 * g) / 997));
}
