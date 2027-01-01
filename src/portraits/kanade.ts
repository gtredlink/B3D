// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Coupé à dix cylindres avant-central : nez en coin, optiques en crochet, ouïes derrière la roue avant, grandes prises devant les hanches,
 * trois sorties en triangle dans un panneau ajouré et aileron mobile, remplacé par un aileron fixe sur la série de circuit.
 */
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { ailettes, grandAileron, lame } from "./crotale.ts";
import { cercle, jupe, rect, sombre } from "./sportives.ts";
import { BLANC, NOIR, ROUGE, VIF } from "./teintes.ts";

const coque: Omit<Portrait, "visage" | "pieces"> = {
  archesPleines: true, sansAntenne: true, sansPoignee: true, pli: 0.012, ailes: [0.020, 0.08],
  profil: [[0, 0.360], [0.06, 0.455, 0.02], [0.35, 0.600, 0.1], [0.90, 0.735, 0.25], [1.46, 0.825, 0.08], [2.20, 1.160, 0.2], [2.62, 1.215, 0.35], [3.04, 1.170, 0.3], [3.64, 1.030, 0.25], [4.14, 0.950, 0.08], [4.40, 0.955, 0.02], [4.505, 0.700]],
  ceinture: [[0, 0.400], [0.30, 0.630, 0.08], [0.75, 0.800, 0.15], [1.05, 0.830, 0.15], [1.55, 0.780, 0.2], [2.30, 0.790, 0.25], [3.00, 0.835, 0.25], [3.50, 0.975, 0.2], [4.05, 0.930, 0.25], [4.42, 0.880, 0.05], [4.505, 0.680]],
  torpilles: { crete: [[0, 0.42], [0.25, 0.620, 0.05], [0.70, 0.815, 0.1], [1.10, 0.855, 0.15], [1.60, 0.830, 0.2]], ecart: [[0, 0.54], [0.9, 0.66, 0.25], [1.6, 0.70]], pied: 0.16, retombee: 0.08 },
  vitres: [[1.78, 0.850], [2.22, 1.085], [2.52, 1.140], [2.86, 1.132], [3.14, 1.078], [3.36, 0.990], [3.22, 0.920], [1.92, 0.840]],
  montants: [[2.94, 2.90, 0.024]], porte: 2.90, cintre: [0.28, 0.10],
  lunette: { dessus: [[-0.1, 1.40], [0.46, 1.34], [0.38, 0.62], [-0.1, 0.56]] },
};
function visage(o: Outils, piste: boolean) {
  const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur, lit = rect(-0.1, 0.80, 0.38, 0.95);
  // Optique en crochet : bloc qui file sur l'aile et descend en pointe vers le bouclier.
  zone(-1, { face: [[0.470, 0.470], [0.545, 0.610], [0.660, 0.665], [0.905, 0.715], [0.900, 0.650], [0.720, 0.585], [0.560, 0.520]], cote: lit }, M.LAQUE, 0x23272d);
  zone(-1, { face: [[0.500, 0.505], [0.565, 0.598], [0.670, 0.648], [0.875, 0.695], [0.870, 0.660], [0.715, 0.602], [0.570, 0.540]], cote: lit }, M.PHARE, 0xaeb8c2);
  for (const [x, y] of [[0.610, 0.585], [0.725, 0.637]] as const) zone(-1, { face: cercle(x, y, 0.032, 12), cote: lit }, M.PHARE, 0xeef3f8);
  trait(-1, [[0.485, 0.485], [0.555, 0.595], [0.665, 0.652], [0.895, 0.700]], 0.011, M.PHARE, BLANC, lit);
  // Bouche centrale trapézoïdale et grandes prises d'angle triangulaires.
  zone(-1, { face: [[-0.1, 0.170], [0.34, 0.170], [0.44, 0.330], [-0.1, 0.340]] }, M.PLASTIQUE, NOIR);
  for (const y of [0.215, 0.275]) trait(-1, [[-0.1, y], [0.40, y]], 0.008, M.LAQUE, 0x33373d);
  zone(-1, { face: [[0.520, 0.180], [0.880, 0.200], [0.900, 0.470], [0.700, 0.390]] }, M.PLASTIQUE, NOIR);
  trait(-1, [[0.58, 0.215], [0.89, 0.340]], 0.016, M.PEINTURE, caisse);
  zone(-1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.125], [-0.1, 0.145]] }, M.PLASTIQUE, NOIR);
  cr.plaque(-1, 0.400, 0.26, 0.044, P.PC_AV);
  zone(-1, { dessus: [[0.525, 0.35], [0.534, 0.35], [0.660, 1.44], [0.651, 1.44]] }, M.PLASTIQUE, sombre(caisse, 0.35));
  // Ouïe de l'aile avant, grande prise creusée devant la hanche et sa lame.
  flanc(-1, [[1.42, 0.560], [1.56, 0.545], [1.66, 0.750], [1.52, 0.760]], M.PLASTIQUE, NOIR);
  flanc(-1, [[2.78, 0.400], [3.16, 0.410], [3.17, 0.735], [3.07, 0.740], [2.96, 0.545]], M.PLASTIQUE, NOIR);
  flanc(-1, [[2.90, 0.445], [2.97, 0.445], [3.11, 0.725], [3.06, 0.730]], M.PEINTURE, caisse);
  jupe(o, 1.36, 3.18, 0.205, M.PLASTIQUE, NOIR);
  // Poupe : feux minces en crochet, panneau ajouré pleine largeur, diffuseur.
  const fin: Pt[] = rect(-0.1, 0.34, 0.4, 1.0);
  zone(1, { face: [[0.380, 0.795], [0.880, 0.790], [0.920, 0.870], [0.400, 0.850]], cote: fin }, M.LAQUE, NOIR);
  trait(1, [[0.40, 0.832], [0.86, 0.850], [0.86, 0.805], [0.62, 0.802]], 0.022, M.FEU, VIF, fin);
  zone(1, { face: cercle(0.50, 0.822, 0.022, 10), cote: fin }, M.FEU, ROUGE);
  zone(1, { face: [[-0.1, 0.440], [0.820, 0.460], [0.900, 0.720], [-0.1, 0.735]] }, M.PLASTIQUE, NOIR);
  for (const y of [0.505, 0.570, 0.635, 0.695]) trait(1, [[0.36, y], [0.86, y + 0.006]], 0.008, M.LAQUE, 0x3a3f47);
  zone(1, { face: [[-0.1, 0.05], [0.86, 0.05], [0.76, 0.300], [-0.1, 0.300]] }, M.PLASTIQUE, NOIR);
  for (const x of [0.22, 0.42, 0.60]) trait(1, [[x, 0.08], [x, 0.27]], 0.016, M.LAQUE, 0x3a3f47);
  zone(1, { face: rect(-0.1, 0.08, 0.210, 0.245) }, M.FEU, ROUGE);
  cr.plaque(1, 0.365, 0.26, 0.048, P.PC_AR);
  if (piste) zone(-1, { cote: [[-0.1, 0.02], [0.60, 0.02], [0.60, 0.115], [-0.1, 0.140]] }, M.PLASTIQUE, NOIR);
}
function pieces(o: Outils, piste: boolean) {
  const { so, c } = o.ca;
  // Trois sorties en triangle : une en haut, deux dessous, dans le panneau ajouré.
  o.sortie(0, 0.655, 0.056, 0.035); o.sortie(0.080, 0.525, 0.056, 0.035);
  if (!piste) {
    // Aileron mobile relevé sur deux petits vérins.
    o.aile(4.20, 4.44, 1.035, 0.68, 0.022, M.PEINTURE, o.ca.couleur, [], 1, 0.004);
    for (const s of [-1, 1]) so.geo(new THREE.BoxGeometry(0.03, 0.09, 0.07), M.PLASTIQUE, NOIR, new THREE.Matrix4().makeTranslation(s * 0.40, 0.985, c.zAv + 4.31), P.AILERON);
    return;
  }
  lame(o, 0.88, 0.095, 0.09); ailettes(o, 0.98, 0.300, 0.33);
  grandAileron(o, 4.22, 4.52, 1.200, 0.86, 0.50);
}
export const KANADE: Record<string, Portrait> = {
  kanade: { ...coque, visage: (o) => visage(o, false), pieces: (o) => pieces(o, false) },
  kanade_piste: { ...coque, visage: (o) => visage(o, true), pieces: (o) => pieces(o, true) },
};
