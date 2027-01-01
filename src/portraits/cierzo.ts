// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits du coupé haut Cierzo : optiques effilées à trois triangles, calandre en trapèze, bandeau de feux d'un bord à l'autre. */
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { filetFace, filetFlanc, jointFace, rect, sombre } from "./italiennes.ts";
import { trappe } from "./hybrides.ts";
import { BLANC, CHROME, NOIR, VIF } from "./teintes.ts";

const AMBRE = 0xe8780e, BRUT = 0x1c1e22, CUIVRE = 0xb8763f, GRIS = 0x6d727a;
/** Finition du bouclier arrière et de la signature : la base, la sportive à quatre sorties, la cinq cylindres à sorties en diagonale. */
type Finition = "base" | "sport" | "cinq";

function visage(o: Outils, finition: Finition) {
  const { zone, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35), ombre = sombre(caisse, 0.62), sport = finition !== "base";
  // Optique effilée : lame noire pointue vers la calandre, qui remonte sur l'aile ; trois triangles de jour.
  const cote: Pt[] = [[-0.1, 0.690], [0.20, 0.735], [0.52, 0.860], [0.40, 0.875], [0.12, 0.830], [-0.1, 0.800]];
  zone(-1, { face: [[0.455, 0.712], [0.60, 0.698], [1.1, 0.780], [1.1, 0.900], [0.72, 0.840], [0.470, 0.758]], cote }, M.LAQUE, 0x14171b);
  zone(-1, { face: [[0.475, 0.718], [0.61, 0.708], [1.1, 0.790], [1.1, 0.875], [0.72, 0.822], [0.485, 0.748]], cote }, M.PHARE, 0x6e7781);
  for (const [x, y] of [[0.545, 0.730], [0.635, 0.755], [0.725, 0.784]] as const) zone(-1, { face: [[x - 0.040, y - 0.016], [x + 0.038, y - 0.004], [x + 0.022, y + 0.038]], cote }, M.PHARE, BLANC);
  zone(-1, { face: [[0.47, 0.712], [0.61, 0.700], [0.80, 0.732], [0.80, 0.746], [0.61, 0.714], [0.475, 0.724]], cote }, M.PHARE, 0xe2e7ec);
  zone(-1, { face: rect(0.6, 1.1, 0.5, 0.97), cote: [[0.36, 0.800], [0.47, 0.842], [0.46, 0.855], [0.35, 0.813]] }, M.CLIGNO, AMBRE);
  // Calandre en trapèze renversé, cadre gris, maille losangée et écu cuivre.
  zone(-1, { face: [[-0.1, 0.515], [0.315, 0.515], [0.475, 0.700], [0.430, 0.745], [-0.1, 0.750]] }, M.LAQUE, sport ? 0x2a2d32 : GRIS);
  zone(-1, { face: [[-0.1, 0.532], [0.306, 0.532], [0.448, 0.699], [0.416, 0.729], [-0.1, 0.734]] }, M.PLASTIQUE, NOIR);
  if (finition !== "cinq") for (const x of [0.12, 0.22]) filetFace(o, -1, [[x, 0.540], [x + 0.11, 0.720]], 0.005, 0x3b4047);
  for (const [y, l] of [[0.662, 0.085], [0.632, 0.105], [0.602, 0.065]] as const) zone(-1, { face: rect(-0.1, l, y - 0.008, y + 0.007) }, M.ALU, CUIVRE);
  // Grande bouche basse à maille, lame claire ou noire, écopes dans les coins et projecteurs ronds au-dessus.
  zone(-1, { face: [[-0.1, 0.235], [0.52, 0.235], [0.66, 0.335], [0.55, 0.405], [-0.1, 0.410]] }, M.PLASTIQUE, NOIR);
  if (finition !== "cinq") filetFace(o, -1, [[0, 0.32], [0.53, 0.32]], 0.006, 0x3b4047);
  filetFace(o, -1, [[0.36, 0.240], [0.47, 0.325], [0.63, 0.345]], 0.030, finition === "cinq" ? CUIVRE : sport ? 0x23262b : 0xaeb4bb);
  zone(-1, { face: [[0.665, 0.355], [0.735, 0.300], [0.835, 0.545], [0.775, 0.545]], cote: rect(-0.1, 0.55, 0.25, 0.6) }, M.PLASTIQUE, NOIR);
  if (sport) filetFace(o, -1, [[0.695, 0.350], [0.795, 0.525]], 0.012, finition === "cinq" ? CUIVRE : 0x4a5058);
  o.rond(-1, 0.580, 0.515, 0.047, 0.045, M.LAQUE, 0x15181c, 12); o.rond(-1, 0.580, 0.515, 0.024, 0.023, M.PHARE, 0xaeb6bd, 10);
  zone(-1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, sport ? 0.195 : 0.235], [-0.1, sport ? 0.195 : 0.235]], cote: rect(-0.1, 0.55, 0.05, 0.3) }, M.PLASTIQUE, BRUT);
  cr.plaque(-1, 0.465, 0.26, 0.054, P.PC_AV);
  // Flanc : bas de caisse rapporté, pli des portes et hanche creusée au-dessus de la roue arrière.
  zone(-1, { cote: [[1.33, 0.05], [3.20, 0.05], [3.28, 0.385], [2.45, 0.335], [1.33, 0.330]] }, M.PLASTIQUE, finition === "cinq" ? BRUT : GRIS);
  zone(-1, { cote: [[1.33, 0.05], [3.20, 0.05], [3.24, 0.255], [1.33, 0.245]] }, M.PLASTIQUE, BRUT);
  filetFlanc(o, [[0.80, 0.760], [1.60, 0.740], [2.60, 0.800], [3.00, 0.880]], 0.010, ombre);
  filetFlanc(o, [[2.95, 0.700], [3.20, 0.860], [3.55, 0.960], [4.05, 0.985]], 0.018, ombre);
  // Arrière : bandeau rouge d'un bord à l'autre, feux en flèche aux coins.
  const fin: Pt[] = [[-0.1, 0.930], [0.16, 0.930], [0.40, 1.045], [0.30, 1.075], [-0.1, 1.085]];
  zone(1, { face: [[-0.1, 1.030], [0.50, 1.030], [0.60, 0.955], [1.1, 0.950], [1.1, 1.075], [-0.1, 1.072]] }, M.FEU, 0x8c0d16);
  zone(1, { face: [[-0.1, 1.047], [1.1, 1.047], [1.1, 1.058], [-0.1, 1.058]], cote: rect(-0.1, 0.45, 0.9, 1.2) }, M.FEU, VIF);
  zone(1, { face: [[0.56, 0.978], [0.80, 0.972], [0.80, 0.992], [0.585, 0.998]], cote: fin }, M.FEU, VIF);
  zone(1, { face: [[0.62, 1.012], [0.80, 1.008], [0.80, 1.024], [0.64, 1.028]], cote: fin }, M.FEU, VIF);
  zone(1, { face: rect(0.72, 0.80, 0.955, 0.972), cote: fin }, M.CLIGNO, AMBRE);
  jointFace(o, 1, [[0, 0.640], [0.52, 0.640], [0.62, 0.760], [0.68, 0.950]], 0.007, joint);
  for (const [y, l] of [[0.985, 0.060], [0.962, 0.075]] as const) zone(1, { face: rect(-0.1, l, y - 0.006, y + 0.005) }, M.ALU, CUIVRE);
  
  // Bouclier : bas de teinte grise ou noire, diffuseur et catadioptres couchés.
  zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.540], [0.70, 0.555], [0.40, 0.500], [-0.1, 0.500]], cote: rect(-0.1, 0.55, 0.05, 0.62) }, M.PLASTIQUE, finition === "cinq" ? BRUT : GRIS);
  zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.385], [0.72, 0.430], [-0.1, 0.400]], cote: rect(-0.1, 0.55, 0.05, 0.5) }, M.LAQUE, NOIR);
  if (finition !== "cinq") zone(1, { face: rect(0.16, 0.18, 0.230, 0.360) }, M.PLASTIQUE, 0x3b4047);
  zone(1, { face: rect(0.55, 0.79, 0.505, 0.530), cote: rect(-0.1, 0.45, 0.45, 0.6) }, M.FEU, 0xa0121a);
  // La version de base cache son échappement derrière deux enjoliveurs.
  if (!sport) for (const y of [0.305, 0.335]) zone(1, { face: rect(0.43, 0.66, y - 0.008, y + 0.008) }, M.CHROME, 0x9aa1a8);
  cr.plaque(1, 0.760, 0.26, 0.054, P.COFFRE);
}

function pieces(o: Outils, finition: Finition, charge = false) {
  o.visiere(3.93, 4.16, 0.014, 0.030, -0.05, M.LAQUE, NOIR, 12);
  if (finition === "sport") for (const x of [0.485, 0.595]) o.sortie(x, 0.320, 0.047, 0.025);
  if (finition === "cinq") { o.sortie(0.530, 0.375, 0.048, 0.035); o.sortie(0.635, 0.300, 0.048, 0.030); }
  // Aileron d'antenne.
  const { so, c, carene } = o.ca, z = c.zAv + 3.42, f = new THREE.Shape([[0, 0], [0.19, 0], [0.18, 0.060], [0.14, 0.056]].map(([a, b]) => new THREE.Vector2(a, b)));
  so.geo(new THREE.ExtrudeGeometry(f, { depth: 0.03, bevelEnabled: false }).translate(0, 0, -0.015).rotateY(-Math.PI / 2), M.LAQUE, NOIR, new THREE.Matrix4().makeRotationX(0.12).setPosition(0, carene.surDessus(z, 0, new THREE.Vector3()).y - 0.006, z));
  const volet = sombre(o.ca.couleur, 0.35);
  trappe(o, 1, 3.80, 0.905, 0.090, 0.066, volet);
  // Rechargeable : la trappe de charge sur l'aile avant gauche.
  if (charge) trappe(o, -1, 0.93, 0.800, 0.065, 0.048, volet);
}

const BASE: Portrait = {
  archesPleines: true, levreBrute: true, lisereArche: 0.052, sansAntenne: true,
  // Capot haut, pare-brise couché, pavillon fuyant jusqu'au becquet, poupe haute.
  profil: [[0, 0.690], [0.05, 0.820, 0.03], [0.16, 0.890, 0.10], [0.55, 0.955, 0.3], [1.15, 1.020, 0.08], [1.55, 1.200, 0.2], [2.05, 1.420, 0.25], [2.55, 1.490, 0.35], [3.05, 1.480, 0.4], [3.55, 1.425, 0.3], [3.98, 1.355, 0.03], [4.32, 1.110, 0.06], [4.40, 1.060, 0.03], [4.45, 0.93]],
  ceinture: [[0, 0.660], [0.14, 0.850, 0.08], [0.50, 0.925, 0.3], [1.30, 0.985, 0.4], [2.40, 1.020, 0.4], [3.10, 1.085, 0.3], [3.55, 1.150, 0.3], [4.05, 1.120, 0.2], [4.45, 0.93]],
  vitres: [[1.420, 1.030], [1.950, 1.318], [2.260, 1.400], [2.650, 1.415], [3.020, 1.385], [3.340, 1.320], [3.640, 1.230], [3.400, 1.170], [2.500, 1.075]],
  montants: [[2.400, 2.385, 0.038], [3.150, 3.080, 0.018]], porte: 2.40, ouvertures: [1.36, 2.39, 3.36], bouclier: [[0.600, 0.560], [0.640, 0.620]],
  caractere: [[0, 0.560], [1.0, 0.600], [2.20, 0.600], [3.10, 0.720, 0.3], [3.60, 0.840, 0.3], [4.45, 0.800]],
  creux: [[2.45, 0.530, 0.80, 0.14, 0.014], [3.62, 0.900, 0.55, 0.13, -0.016]],
  lunette: { dessus: [[-0.1, 0.580], [0.500, 0.555], [0.600, 0.230], [-0.1, 0.200]] },
};
const portrait = (finition: Finition, charge = false): Portrait => ({ ...BASE, visage: (o) => visage(o, finition), pieces: (o) => pieces(o, finition, charge) });

export const CIERZO: Record<string, Portrait> = { farallon: portrait("base"), farallonhr: portrait("sport", true), farallonx: portrait("sport"), farallonc: portrait("cinq") };
