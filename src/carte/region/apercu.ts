// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Toute la région sur la grande carte : routes simplifiées et nature du sol par cases de 200 m, tirées des paquets par `outils/carteRegion.ts`.
 * Lu à la première ouverture de la carte seulement ; près du joueur, les vraies tuiles passent par-dessus.
 */
import type { Apercu } from "../types.ts";
import type { Origine } from "../explo/carteGlissante.ts";

export const CASE_APERCU = 200;
/** `sol` : codes de tuile par répétitions (« 12a »), d'ouest en est puis du nord au sud. `routes` : importance, puis x, z en pas de 5 m depuis le coin nord-ouest, le premier point et des écarts. */
export interface ApercuRegion { v: 1; cote: number; sol: string; routes: number[][] }
const BIOMES: Record<string, string> = { a: "plaine", b: "plaine", c: "vide", d: "foret", e: "plaine", f: "mer" };

/** Points à garder d'une ligne pour qu'aucun ne s'écarte de plus de `ecart` mètres. */
export function simplifier(p: readonly (readonly number[])[], ecart: number): (readonly number[])[] {
  const garde = new Set([0, p.length - 1]), pile: [number, number][] = [[0, p.length - 1]];
  while (pile.length) {
    const [a, b] = pile.pop()!, ux = p[b][0] - p[a][0], uz = p[b][1] - p[a][1], l = Math.hypot(ux, uz); let m = -1, d = ecart;
    for (let i = a + 1; i < b; i++) { const e = l < 1 ? Math.hypot(p[i][0] - p[a][0], p[i][1] - p[a][1]) : Math.abs((p[i][0] - p[a][0]) * uz - (p[i][1] - p[a][1]) * ux) / l; if (e > d) { d = e; m = i; } }
    if (m > 0) { garde.add(m); pile.push([a, m], [m, b]); }
  }
  return p.filter((_, i) => garde.has(i));
}
/** Prêt à dessiner, dans le repère du jeu. */
export function deplier(a: ApercuRegion, rect: { e0: number; n1: number }, o: Origine): Apercu {
  const x0 = rect.e0 * 1000 - o.e, z0 = o.n - (rect.n1 + 1) * 1000, biomes: string[] = [];
  for (const m of a.sol.matchAll(/(\d*)([a-f])/g)) for (let k = Number(m[1] || 1); k > 0; k--) biomes.push(BIOMES[m[2]]);
  const routes = a.routes.map(([importance, ...l]) => { const points: [number, number][] = []; let x = 0, z = 0; for (let i = 0; i < l.length; i += 2) points.push([x0 + (x += l[i]) * 5, z0 + (z += l[i + 1]) * 5]); return { importance, points }; });
  return { x: x0, z: z0, taille: a.cote * CASE_APERCU, cote: a.cote, biomes, routes };
}
