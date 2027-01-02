// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Tuiles de lieux réels livrées avec le jeu, groupées en petits paquets : gzip d'un JSON `{ "est_nord": TuileReelle }`. Écrits par
 * `outils/donneesRegion.ts`, lus à la demande. Sans DOM : même code dans le navigateur, un second fil ou Node.
 */
import { saine } from "../explo/controleTuile.ts";
import type { TuileReelle } from "../explo/tuile.ts";

export interface IndexPaquets {
  v: 1; nom: string;
  /** Kilomètres Lambert-93 couverts, bornes comprises : toutes les tuiles du rectangle sont livrées. */
  rect: { e0: number; n0: number; e1: number; n1: number };
  /** Côté d'un paquet, en tuiles. */
  bloc: number;
  /** `VERSION_CONVERSION` du jour de la préparation : une autre valeur invite à refaire les paquets (coutures avec le direct). */
  conversion: number;
  /** Localités de toute la région : nom, est, nord (m), 1 ville, 2 village, 3 hameau ou quartier. */
  lieux?: [string, number, number, 1 | 2 | 3][];
  sources: string[];
}
/** Nom du paquet qui contient une tuile, ou null hors du rectangle. */
export function fichierDe(ix: Pick<IndexPaquets, "rect" | "bloc">, cle: string): string | null {
  const [e, n] = cle.split("_").map(Number), { e0, n0, e1, n1 } = ix.rect; if (!(e >= e0 && e <= e1 && n >= n0 && n <= n1)) return null;
  return `b${Math.floor((e - e0) / ix.bloc)}_${Math.floor((n - n0) / ix.bloc)}.bin`;
}
/** Un serveur peut avoir déjà décompressé la réponse : la signature gzip décide. Une tuile abîmée manque à la réponse, comme hors du rectangle. */
export async function ouvrirPaquet(octets: ArrayBuffer | Uint8Array<ArrayBuffer>): Promise<Map<string, TuileReelle>> {
  const b = octets instanceof Uint8Array ? octets : new Uint8Array(octets), gz = b[0] === 0x1f && b[1] === 0x8b;
  const texte = gz ? await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text() : new TextDecoder().decode(b);
  return new Map(Object.entries(JSON.parse(texte) as Record<string, TuileReelle>).filter(([, t]) => saine(t)));
}
