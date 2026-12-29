/** Places des lignes et des voies selon la largeur de la chaussée, sans dépendance. */
import type { TronconRoute } from "./types.ts";

export const estRueUrbaine = (id: string) => id.startsWith("ville");
/** Place de la ligne de rive d'une route à deux voies : voie de 3,5 m au plus, le reste de la chaussée fait un accotement revêtu. */
export const riveDe = (r: Pick<TronconRoute, "id" | "largeur">) => Math.min(r.largeur / 2 - 0.2, estRueUrbaine(r.id) ? Infinity : 3.6);
