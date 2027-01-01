// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Brume mesurée depuis l'œil, en tout sens. Celle de three.js suit la profondeur de l'image : au bord de l'écran une route restait nette bien après
 * l'endroit où, au centre, tout est fondu ; le décor sortait et rentrait de la brume quand la vue tournait.
 */
import { ShaderChunk } from "three";

const C = ShaderChunk as Record<string, string>;
/** À appeler avant toute compilation de matière. */
export function brumeRonde() {
  C.fog_pars_vertex = C.fog_pars_vertex.replace("varying float vFogDepth;", "varying vec3 vBrume;"); C.fog_vertex = C.fog_vertex.replace("vFogDepth = - mvPosition.z;", "vBrume = mvPosition.xyz;");
  C.fog_pars_fragment = C.fog_pars_fragment.replace("varying float vFogDepth;", "varying vec3 vBrume;"); C.fog_fragment = C.fog_fragment.replaceAll("vFogDepth", "length( vBrume )");
}
/** Fond de la brume sous la pluie : 1 200 m au plus, jamais plus loin que par temps clair. `v` : force du ciel couvert (0 à 1). */
export const fondBrume = (clair: number, v: number) => clair * Math.min(0.85, 1200 / clair) ** v;
