// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits des petites sportives et coupés des années 80 et 90 : voir le mode d'emploi en tête d'autoPortraits.ts. */
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { cercle, derive, feuRond, filet, filetFace, jointFace, filetFlanc, rect, sombre, tube } from "./italiennes.ts";
import { BLANC, CHROME, GRENAT, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

const ORANGE = 0xe8780e, BRUT = 0x1c1e22;
/** Élargisseur en plastique brut autour des deux arches : couronne posée 3 mm devant l'aile, bien moins lourde qu'une découpe. `pied` : hauteur où elle s'arrête (sinon le bas de caisse). */
function elargisseurs(o: Outils, large: number, mat: number, coul: number, n = 18, pied = 0) {
  const { so, c, carene } = o.ca, p = new THREE.Vector3();
  for (const z0 of [c.zEssAv, c.zEssAr]) {
    const a0 = Math.asin(Math.max(-0.95, (Math.max(pied, carene.p.bas(z0)) - c.r) / c.arche)), S = (i: number, r: number, dx: number) => { const a = a0 + ((Math.PI - 2 * a0) * i) / n, z = z0 - Math.cos(a) * r, y = Math.max(carene.p.bas(z) + 0.008, c.r + Math.sin(a) * r); carene.surFlanc(z, y, p); return [p.x + dx, y, z, 1, 0, 0, 0, 0, 0]; };
    for (let i = 0; i < n; i++) { const A = S(i, c.arche - 0.004, 0.010), B = S(i + 1, c.arche - 0.004, 0.010), C = S(i + 1, c.arche + large, 0.003), D = S(i, c.arche + large, 0.003); so.facette(A, B, C, mat, coul); so.facette(A, C, D, mat, coul); }
  }
}
/** Feu rond à plat : verre et cœur. */
function pastille(o: Outils, x: number, y: number, r: number, mat: number, coul: number, coeur: number, cote: readonly Pt[]) {
  o.rond(1, x, y, r, r, mat, coul, 14, cote); o.rond(1, x, y, r * 0.5, r * 0.5, mat, coeur, 10, cote);
}
/** Bloc optique rectangulaire : cuvelage noir, verre gris, cœur clair ; `bout` : longueur du retour sur l'aile. */
function phareCarre(o: Outils, pts: readonly Pt[], coeur: readonly Pt[], bout: number) {
  const cote = rect(-0.1, bout, 0.3, 1.1);
  o.zone(-1, { face: pts, cote }, M.PHARE, 0xb4bdc6); o.zone(-1, { face: coeur, cote }, M.PHARE, 0xeaeef1);
}

export const YOUNGTIMERS: Record<string, Portrait> = {
  griffe19: { archesPleines: true, levreBrute: true, sansAntenne: true,
    // Petite caisse nette, relevée sur photos : capot plongeant, vitres basses, montant arrière épais, hayon d'une seule pente jusqu'aux feux, plastiques noirs à liseré rouge.
    profil: [[0, 0.655], [0.025, 0.708, 0.02], [0.12, 0.742, 0.06], [0.50, 0.815, 0.2], [1.034, 0.908, 0.04], [1.69, 1.318, 0.12], [2.05, 1.355, 0.3], [2.62, 1.348, 0.3], [3.075, 1.303, 0.06], [3.50, 0.872, 0.10], [3.672, 0.722, 0.02], [3.705, 0.655]],
    ceinture: [[0, 0.660], [0.12, 0.730, 0.06], [0.50, 0.798, 0.2], [1.05, 0.852, 0.3], [2.00, 0.866, 0.4], [3.10, 0.874, 0.3], [3.48, 0.846, 0.08], [3.66, 0.716, 0.03], [3.705, 0.650]],
    vitres: [[1.215, 0.880], [1.700, 1.228], [1.83, 1.258], [2.30, 1.270], [2.76, 1.258], [2.845, 1.230], [2.910, 1.100], [2.918, 0.945], [2.880, 0.888], [1.90, 0.880]],
    montants: [[2.385, 2.350, 0.026]], porte: 2.387, bouclier: [[0.545, 0.545], [0.545, 0.545]],
    lunette: { dessus: [[-0.1, 0.612], [0.540, 0.598], [0.625, 0.205], [-0.1, 0.188]] },
    visage: (o) => {
      const { zone, flanc, cr } = o, caisse = o.ca.couleur, rouge = 0xc8141c, B0 = 0.430, B1 = 0.545, YR = 0.492;
      // Regard : trois lames de la teinte de caisse sur fond noir, entre deux blocs trapézoïdaux posés sur le bouclier ; clignotant orange au coin.
      zone(-1, { face: [[-0.1, 0.548], [0.425, 0.548], [0.452, 0.692], [-0.1, 0.698]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.582, 0.622, 0.662]) filetFace(o, -1, [[0, y], [0.440, y]], 0.018, caisse);
      phareCarre(o, [[0.430, 0.552], [0.678, 0.552], [0.678, 0.692], [0.458, 0.696]], [[0.452, 0.566], [0.658, 0.566], [0.658, 0.678], [0.474, 0.682]], 0.20);
      zone(-1, { face: [[0.686, 0.552], [1.1, 0.552], [1.1, 0.680], [0.686, 0.692]], cote: [[-0.1, 0.54], [0.205, 0.54], [0.150, 0.690], [-0.1, 0.70]] }, M.CLIGNO, ORANGE);
      // Bouclier : bandeau noir à liseré rouge qui fait le tour, jupe de la teinte, fente centrale, antibrouillards dans les coins.
      const bandeau = (sens: number) => zone(sens, { cote: rect(-0.1, 0.40, B0, B1) }, M.PLASTIQUE, BRUT);
      bandeau(-1); zone(-1, { cote: rect(-0.1, 0.36, YR - 0.006, YR + 0.006) }, M.PLASTIQUE, rouge);
      zone(-1, { face: [[-0.1, 0.285], [0.40, 0.285], [0.43, 0.345], [-0.1, 0.345]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: rect(0.510, 0.690, 0.312, 0.396) }, M.PLASTIQUE, NOIR); zone(-1, { face: rect(0.522, 0.678, 0.324, 0.384) }, M.PHARE, 0xe2dfc8);
      cr.plaque(-1, 0.440, 0.25, 0.052, P.PC_AV);
      // Flanc : élargisseurs qui meurent sur la baguette, large baguette noire, liseré rouge, bas de caisse de la teinte, répétiteur.
      filetFlanc(o, [[1.00, (B0 + B1) / 2], [2.80, (B0 + B1) / 2]], B1 - B0, BRUT); filetFlanc(o, [[1.085, YR], [2.725, YR]], 0.012, rouge);
      elargisseurs(o, 0.060, M.PLASTIQUE, BRUT, 18, B0);
      zone(-1, { cote: rect(0.9, 2.9, 0.05, 0.205) }, M.PLASTIQUE, BRUT);
      flanc(-1, rect(1.085, 1.145, 0.640, 0.672), M.CLIGNO, ORANGE);
      // Montant arrière : deux cartouches noirs superposés, trait rouge au milieu.
      const montant: readonly Pt[] = [[0.45, 0.7], [1.1, 0.7], [1.1, 1.1], [0.45, 1.1]];
      for (const [d0, d1, y] of [[3.035, 3.205, 0.948], [3.020, 3.265, 0.884]] as const) {
        zone(-1, { cote: [[d0, y], [d0 + 0.014, y - 0.021], [d1 - 0.014, y - 0.021], [d1, y], [d1 - 0.014, y + 0.021], [d0 + 0.014, y + 0.021]], face: montant }, M.PLASTIQUE, NOIR);
        zone(-1, { cote: rect(d0 + 0.045, d1 - 0.045, y - 0.006, y + 0.006), face: montant }, M.PLASTIQUE, rouge);
      }
      // Hayon : bandeau noir strié entre deux blocs hauts, rouge et orange dessus, fumé dessous, posés sur le bouclier.
      const fin = rect(-0.1, 0.105, 0.4, 1.1), Y0 = 0.550, Y1 = 0.704, YM = 0.606;
      zone(1, { face: rect(-0.1, 0.525, 0.556, 0.698) }, M.PLASTIQUE, 0x202226);
      for (const y of [0.584, 0.612, 0.640, 0.668]) filetFace(o, 1, [[0, y], [0.515, y]], 0.006, 0x3e434a);
      zone(1, { face: rect(0.530, 1.1, Y0, Y1), cote: fin }, M.FEU, GRENAT);
      zone(1, { face: rect(0.538, 0.672, YM + 0.004, Y1 - 0.006), cote: fin }, M.FEU, ROUGE); zone(1, { face: rect(0.680, 1.1, YM + 0.004, Y1 - 0.006), cote: fin }, M.CLIGNO, ORANGE);
      zone(1, { face: rect(0.538, 0.606, Y0 + 0.006, YM - 0.004), cote: fin }, M.CHROME, 0xb9b4ae); zone(1, { face: rect(0.614, 1.1, Y0 + 0.006, YM - 0.004), cote: fin }, M.FEU, VIF);
      bandeau(1); zone(1, { cote: rect(-0.1, 0.31, YR - 0.006, YR + 0.006) }, M.PLASTIQUE, rouge);
      // Jupe de la teinte : plaque sous le bandeau, deux feux de brouillard rouges de part et d'autre.
      zone(1, { face: rect(0.300, 0.430, 0.345, 0.402) }, M.PLASTIQUE, NOIR); zone(1, { face: rect(0.308, 0.422, 0.353, 0.394) }, M.FEU, ROUGE);
      zone(1, { face: rect(-0.1, 1.1, 0.05, 0.225), cote: rect(-0.1, 0.40, 0, 0.225) }, M.PLASTIQUE, BRUT);
      cr.plaque(1, 0.366, 0.25, 0.052, P.PC_AR);
    },
    pieces: (o) => {
      o.visiere(3.035, 3.125, -0.040, 0.016, -0.05, M.PLASTIQUE, NOIR, 10, 0.03);
      tube(o, 0.360, 0.225, 0.024, 0.040, [-1]); tube(o, 0.418, 0.225, 0.024, 0.040, [-1]);
    },
  },
  tarn1800: { archesPleines: true, sansAntenne: true,
    // La fondatrice : deux volumes au cordeau, phares ronds dans une calandre cerclée de rouge, lunette bordée de noir.
    profil: [[0, 0.700], [0.02, 0.765, 0.015], [0.08, 0.800, 0.02], [0.55, 0.860, 0.2], [1.112, 0.918, 0.02], [1.64, 1.362, 0.045], [2.05, 1.390, 0.2], [2.70, 1.386, 0.3], [3.22, 1.354, 0.03], [3.65, 0.945, 0.02], [3.76, 0.905, 0.03], [3.815, 0.80]],
    ceinture: [[0, 0.705], [0.10, 0.785, 0.06], [0.55, 0.838, 0.2], [1.15, 0.882, 0.3], [2.10, 0.892, 0.4], [3.20, 0.905, 0.3], [3.70, 0.892, 0.06], [3.815, 0.79]],
    vitres: [[1.260, 0.906], [1.735, 1.262], [1.86, 1.292], [2.40, 1.306], [2.76, 1.292], [2.815, 1.262], [2.915, 0.940], [2.89, 0.916], [1.95, 0.904]],
    montants: [[2.345, 2.320, 0.030]], porte: 2.35, bouclier: [[0.560, 0.560], [0.560, 0.560]],
    lunette: { dessus: [[-0.1, 0.590], [0.560, 0.575], [0.625, 0.225], [-0.1, 0.205]] },
    visage: (o) => {
      const { zone, rond, flanc, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35), rouge = 0xd0161e;
      // Calandre pleine largeur, liseré rouge tout autour, deux phares ronds.
      zone(-1, { face: rect(-0.1, 0.690, 0.572, 0.742) }, M.PLASTIQUE, 0x0a0b0d);
      for (const y of [0.606, 0.640, 0.674, 0.708]) filetFace(o, -1, [[0, y], [0.44, y]], 0.007, 0x3a3f47);
      filetFace(o, -1, [[0, 0.577], [0.684, 0.577], [0.684, 0.737], [0, 0.737]], 0.009, rouge);
      const fin = rect(-0.1, 0.16, 0.4, 0.9);
      for (const [r, m, k] of [[0.080, M.CHROME, 0xb6bdc5], [0.072, M.PHARE, 0xaeb8c2], [0.050, M.PHARE, 0xeef1f4]] as const) rond(-1, 0.555, 0.657, r, r, m, k, 18, fin);
      // Pare-chocs noir mince, clignotants orange dedans, bavette noire.
      zone(-1, { cote: rect(-0.1, 0.40, 0.448, 0.548) }, M.PLASTIQUE, BRUT); filetFace(o, -1, [[0, 0.522], [0.78, 0.522]], 0.007, 0x4a4f57);
      zone(-1, { face: rect(0.455, 0.640, 0.466, 0.510) }, M.CLIGNO, ORANGE);
      zone(-1, { face: rect(-0.1, 1.1, 0.05, 0.300), cote: rect(-0.1, 0.55, 0, 0.300) }, M.PLASTIQUE, BRUT);
      filetFace(o, -1, [[0, 0.385], [0.42, 0.385]], 0.022, NOIR);
      cr.plaque(-1, 0.488, 0.25, 0.050, P.PC_AV);
      // Flanc : élargisseurs, bas de caisse et double filet noirs, joints fins.
      elargisseurs(o, 0.045, M.PLASTIQUE, BRUT);
      zone(-1, { cote: rect(0.9, 3.0, 0.05, 0.230) }, M.PLASTIQUE, BRUT);
      filetFlanc(o, [[1.10, 0.292], [2.82, 0.292]], 0.060, NOIR); filetFlanc(o, [[1.10, 0.342], [2.82, 0.342]], 0.008, NOIR);
      filetFlanc(o, [[1.10, 0.560], [2.84, 0.560]], 0.018, BRUT);
      flanc(-1, rect(1.095, 1.150, 0.640, 0.672), M.CLIGNO, ORANGE);
      // Entourage noir de la lunette, feux étroits à trois couleurs, plaque entre les deux.
      zone(1, { dessus: [[-0.1, 0.665], [0.605, 0.645], [0.675, 0.180], [-0.1, 0.160]] }, M.LAQUE, NOIR);
      const bout = rect(-0.1, 0.16, 0.4, 1.0);
      zone(1, { face: rect(0.430, 1.1, 0.655, 0.775), cote: bout }, M.FEU, GRENAT);
      zone(1, { face: rect(0.440, 0.512, 0.665, 0.765), cote: bout }, M.CHROME, 0xd6d3cd); zone(1, { face: rect(0.522, 0.700, 0.665, 0.765), cote: bout }, M.FEU, ROUGE); zone(1, { face: rect(0.710, 1.1, 0.665, 0.765), cote: bout }, M.CLIGNO, ORANGE);
      jointFace(o, 1, [[0, 0.620], [0.64, 0.620]], 0.007, joint);
      zone(1, { cote: rect(-0.1, 0.36, 0.448, 0.548) }, M.PLASTIQUE, BRUT); filetFace(o, 1, [[0, 0.522], [0.78, 0.522]], 0.007, 0x4a4f57);
      zone(1, { face: rect(-0.1, 1.1, 0.05, 0.270), cote: rect(-0.1, 0.45, 0, 0.270) }, M.PLASTIQUE, BRUT);
      cr.plaque(1, 0.695, 0.25, 0.052, P.COFFRE);
    },
    pieces: (o) => { tube(o, 0.420, 0.232, 0.026, 0.050, [-1]); },
  },
  tarn16s: { archesPleines: true, sansAntenne: true,
    // Compacte 3 portes arrondie des années 80 : calandre noire à liseré rouge et quatre phares ronds, gros boucliers noirs, élargisseurs et baguettes noirs, gros montant arrière.
    profil: [[0, 0.665], [0.025, 0.728, 0.02], [0.09, 0.785, 0.03], [0.58, 0.858, 0.22], [1.14, 0.922, 0.03], [1.70, 1.366, 0.06], [2.14, 1.400, 0.25], [2.80, 1.394, 0.3], [3.40, 1.352, 0.04], [3.84, 0.905, 0.03], [3.95, 0.855, 0.02], [3.985, 0.740]],
    ceinture: [[0, 0.675], [0.12, 0.760, 0.08], [0.58, 0.835, 0.22], [1.16, 0.890, 0.3], [2.18, 0.902, 0.4], [3.28, 0.916, 0.3], [3.84, 0.870, 0.08], [3.985, 0.725]],
    vitres: [[1.30, 0.912], [1.78, 1.268], [1.94, 1.304], [2.44, 1.318], [2.98, 1.300], [3.04, 1.268], [3.12, 0.955], [3.08, 0.924], [1.98, 0.912]],
    montants: [[2.42, 2.385, 0.030]], porte: 2.42, bouclier: [[0.545, 0.545], [0.545, 0.545]],
    lunette: { dessus: [[-0.1, 0.610], [0.575, 0.592], [0.640, 0.230], [-0.1, 0.210]] },
    visage: (o) => {
      const { zone, rond, flanc, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35), rouge = 0xd0161e;
      // Calandre noire à liseré rouge, deux grands phares ronds extérieurs et deux longues portées intérieures.
      zone(-1, { face: rect(-0.1, 0.720, 0.556, 0.720) }, M.PLASTIQUE, 0x0a0b0d);
      for (const y of [0.592, 0.626, 0.660, 0.692]) filetFace(o, -1, [[0, y], [0.30, y]], 0.007, 0x3b4048);
      filetFace(o, -1, [[0, 0.561], [0.714, 0.561], [0.714, 0.715], [0, 0.715]], 0.010, rouge);
      const fin = rect(-0.1, 0.16, 0.4, 0.9);
      for (const [r, m, k] of [[0.078, M.CHROME, 0xb8bfc7], [0.070, M.PHARE, 0xaeb8c2], [0.048, M.PHARE, 0xeef1f4]] as const) rond(-1, 0.585, 0.638, r, r, m, k, 18, fin);
      for (const [r, m, k] of [[0.056, M.CHROME, 0xb8bfc7], [0.049, M.PHARE, 0xaeb8c2], [0.032, M.PHARE, 0xeef1f4]] as const) rond(-1, 0.365, 0.638, r, r, m, k, 16, fin);
      // Gros pare-chocs noir enveloppant, clignotants orange encastrés, prise d'air basse et lame noire.
      zone(-1, { cote: rect(-0.1, 0.44, 0.390, 0.535) }, M.PLASTIQUE, BRUT);
      filetFace(o, -1, [[0, 0.506], [0.80, 0.506]], 0.007, 0x454b54);
      zone(-1, { face: rect(0.470, 0.665, 0.415, 0.472) }, M.CLIGNO, ORANGE);
      zone(-1, { face: rect(-0.1, 0.44, 0.250, 0.340) }, M.PLASTIQUE, 0x090a0c);
      zone(-1, { face: rect(-0.1, 1.1, 0.05, 0.235), cote: rect(-0.1, 0.58, 0, 0.235) }, M.PLASTIQUE, BRUT);
      cr.plaque(-1, 0.455, 0.25, 0.052, P.PC_AV);
      // Flanc : élargisseurs noirs autour des arches, large baguette latérale, bas de caisse noir, répétiteur.
      elargisseurs(o, 0.048, M.PLASTIQUE, BRUT, 18, 0.19);
      zone(-1, { cote: rect(0.95, 3.12, 0.05, 0.215) }, M.PLASTIQUE, BRUT);
      filetFlanc(o, [[1.08, 0.498], [3.00, 0.498]], 0.042, BRUT);
      filetFlanc(o, [[1.14, 0.520], [2.94, 0.520]], 0.008, 0x3b4048);
      flanc(-1, rect(1.13, 1.19, 0.642, 0.674), M.CLIGNO, ORANGE);
      // Arrière : entourage noir autour de la lunette, feux rectangulaires fumés/tri-color, gros bouclier noir, plaque centrale.
      zone(1, { dessus: [[-0.1, 0.670], [0.625, 0.652], [0.695, 0.180], [-0.1, 0.160]] }, M.LAQUE, NOIR);
      const bout = rect(-0.1, 0.15, 0.4, 1.0);
      zone(1, { face: rect(0.435, 1.1, 0.595, 0.775), cote: bout }, M.FEU, GRENAT);
      zone(1, { face: rect(0.445, 0.625, 0.695, 0.765), cote: bout }, M.FEU, 0x6a1418);
      zone(1, { face: rect(0.635, 1.1, 0.695, 0.765), cote: bout }, M.CLIGNO, ORANGE);
      zone(1, { face: rect(0.445, 0.545, 0.605, 0.688), cote: bout }, M.CHROME, 0xcbc8c2);
      zone(1, { face: rect(0.555, 1.1, 0.605, 0.688), cote: bout }, M.FEU, ROUGE);
      jointFace(o, 1, [[0, 0.570], [0.66, 0.570]], 0.007, joint);
      zone(1, { cote: rect(-0.1, 0.42, 0.390, 0.535) }, M.PLASTIQUE, BRUT);
      filetFace(o, 1, [[0, 0.506], [0.80, 0.506]], 0.007, 0x454b54);
      zone(1, { face: rect(-0.1, 1.1, 0.05, 0.250), cote: rect(-0.1, 0.48, 0, 0.250) }, M.PLASTIQUE, BRUT);
      cr.plaque(1, 0.678, 0.25, 0.052, P.COFFRE);
    },
    pieces: (o) => {
      o.visiere(3.32, 3.43, -0.042, 0.020, -0.04, M.PLASTIQUE, NOIR, 10, 0.03);
      tube(o, 0.405, 0.215, 0.022, 0.048, [-1]); tube(o, 0.462, 0.215, 0.022, 0.048, [-1]);
    },
  },
  tarn28: { archesPleines: true, sansAntenne: true,
    // Compacte 3 portes aux angles arrondis (1992) : optiques ovales d'un seul tenant, pare-chocs couleur caisse, gros montant arrière lisse, becquet noir.
    profil: [[0, 0.630], [0.040, 0.710, 0.04], [0.16, 0.785, 0.10], [0.56, 0.862, 0.24], [1.14, 0.930, 0.06], [1.78, 1.358, 0.18], [2.22, 1.405, 0.36], [2.88, 1.392, 0.36], [3.38, 1.335, 0.09], [3.84, 0.915, 0.08], [3.96, 0.835, 0.04], [4.02, 0.720]],
    ceinture: [[0, 0.640], [0.16, 0.762, 0.10], [0.58, 0.840, 0.24], [1.18, 0.896, 0.3], [2.22, 0.915, 0.4], [3.32, 0.932, 0.3], [3.88, 0.875, 0.09], [4.02, 0.715]],
    vitres: [[1.32, 0.922], [1.80, 1.272], [1.98, 1.312], [2.48, 1.324], [3.00, 1.304], [3.07, 1.268], [3.16, 0.968], [3.12, 0.932], [2.00, 0.922]],
    montants: [[2.44, 2.395, 0.030]], porte: 2.44, bouclier: [[0.530, 0.530], [0.530, 0.530]],
    lunette: { dessus: [[-0.1, 0.610], [0.580, 0.592], [0.645, 0.225], [-0.1, 0.205]] },
    visage: (o) => {
      const { zone, rond, flanc, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35);
      // Calandre couleur caisse à deux barres horizontales entre deux optiques ovales d'un seul tenant.
      zone(-1, { face: rect(-0.1, 0.385, 0.562, 0.678) }, M.PLASTIQUE, 0x0b0c0e);
      for (const y of [0.596, 0.642]) filetFace(o, -1, [[0, y], [0.380, y]], 0.014, caisse);
      const cote: Pt[] = rect(-0.1, 0.14, 0.5, 0.85);
      zone(-1, { face: [[0.388, 0.568], [0.450, 0.556], [0.665, 0.560], [0.712, 0.585], [0.712, 0.658], [0.665, 0.680], [0.440, 0.680], [0.388, 0.658]], cote }, M.CHROME, 0xc3cbd4);
      zone(-1, { face: [[0.402, 0.578], [0.696, 0.578], [0.696, 0.666], [0.402, 0.666]], cote }, M.PHARE, 0xa8b4c0);
      for (const cx of [0.485, 0.610]) rond(-1, cx, 0.622, 0.036, 0.030, M.PHARE, 0xf2f4f7, 16, cote);
      // Pare-chocs couleur caisse : fine baguette noire sur le haut, bande antibrouillard/clignotant encastrée, lame basse noire.
      zone(-1, { cote: rect(-0.1, 0.42, 0.495, 0.528) }, M.PLASTIQUE, BRUT);
      zone(-1, { face: rect(0.455, 0.685, 0.382, 0.428) }, M.PLASTIQUE, 0x16181c);
      zone(-1, { face: rect(0.466, 0.580, 0.390, 0.420) }, M.PHARE, 0xd8d6c8);
      zone(-1, { face: rect(0.588, 0.675, 0.390, 0.420) }, M.CLIGNO, ORANGE);
      zone(-1, { face: rect(-0.1, 0.44, 0.235, 0.320) }, M.PLASTIQUE, 0x090a0d);
      zone(-1, { face: rect(-0.1, 1.1, 0.05, 0.220), cote: rect(-0.1, 0.56, 0, 0.220) }, M.PLASTIQUE, BRUT);
      cr.plaque(-1, 0.435, 0.25, 0.052, P.PC_AV);
      // Flanc : arches couleur caisse lisses, simple baguette noire mince, bas de caisse noir discret, répétiteur.
      zone(-1, { cote: rect(1.00, 3.08, 0.05, 0.195) }, M.PLASTIQUE, BRUT);
      filetFlanc(o, [[1.06, 0.502], [3.04, 0.502]], 0.032, BRUT);
      flanc(-1, rect(1.14, 1.20, 0.648, 0.678), M.CLIGNO, ORANGE);
      // Arrière : feux rectangulaires fumés en haut / rouges en bas de part et d'autre de la plaque, pare-chocs couleur caisse à bande noire.
      zone(1, { dessus: [[-0.1, 0.670], [0.635, 0.652], [0.700, 0.180], [-0.1, 0.160]] }, M.LAQUE, NOIR);
      const bout = rect(-0.1, 0.16, 0.4, 1.0);
      zone(1, { face: rect(0.455, 1.1, 0.600, 0.770), cote: bout }, M.FEU, 0x450b0f);
      zone(1, { face: rect(0.466, 0.675, 0.692, 0.762), cote: bout }, M.PLASTIQUE, 0x2a2426);
      zone(1, { face: rect(0.682, 1.1, 0.692, 0.762), cote: bout }, M.CLIGNO, 0x9c4612);
      zone(1, { face: rect(0.466, 1.1, 0.610, 0.684), cote: bout }, M.FEU, ROUGE);
      jointFace(o, 1, [[0, 0.562], [0.66, 0.562]], 0.007, joint);
      zone(1, { cote: rect(-0.1, 0.40, 0.495, 0.528) }, M.PLASTIQUE, BRUT);
      zone(1, { face: rect(-0.1, 1.1, 0.05, 0.225), cote: rect(-0.1, 0.48, 0, 0.225) }, M.PLASTIQUE, BRUT);
      cr.plaque(1, 0.675, 0.25, 0.052, P.COFFRE);
    },
    pieces: (o) => {
      o.visiere(3.34, 3.46, -0.042, 0.022, -0.04, M.PLASTIQUE, NOIR, 10, 0.03);
      tube(o, 0.415, 0.215, 0.023, 0.048, [-1]); tube(o, 0.472, 0.215, 0.023, 0.048, [-1]);
    },
  },
  grenadine16: { archesPleines: true, sansAntenne: true,
    // Citadine ronde des années 90 : ailes gonflées dans la tôle, capot à bosse et écope, regard en trapèze séparé d'une fente.
    profil: [[0, 0.660], [0.03, 0.722, 0.02], [0.15, 0.782, 0.08], [0.50, 0.868, 0.25], [0.952, 0.940, 0.05], [1.64, 1.345, 0.16], [2.05, 1.395, 0.35], [2.62, 1.382, 0.35], [3.13, 1.325, 0.10], [3.56, 0.965, 0.06], [3.67, 0.915, 0.03], [3.712, 0.82]],
    ceinture: [[0, 0.665], [0.15, 0.755, 0.10], [0.50, 0.842, 0.25], [1.00, 0.888, 0.3], [1.90, 0.900, 0.4], [3.00, 0.928, 0.3], [3.55, 0.915, 0.1], [3.712, 0.81]],
    vitres: [[1.115, 0.912], [1.660, 1.250], [1.82, 1.296], [2.32, 1.312], [2.72, 1.286], [2.84, 1.240], [2.985, 1.000], [2.980, 0.962], [2.90, 0.945], [1.90, 0.914]],
    montants: [[2.270, 2.225, 0.030]], porte: 2.28, bouclier: [[0.555, 0.555], [0.555, 0.555]],
    lunette: { dessus: [[-0.1, 0.620], [0.555, 0.600], [0.625, 0.235], [-0.1, 0.210]] },
    visage: (o) => {
      const { zone, flanc, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35);
      // Optiques en trapèze, clignotant blanc au coin ; fente de calandre sous le bord du capot.
      zone(-1, { face: [[0.395, 0.578], [1.1, 0.578], [1.1, 0.690], [0.66, 0.698], [0.43, 0.684]], cote: [[-0.1, 0.5], [0.27, 0.570], [0.25, 0.705], [-0.1, 0.72]] }, M.LAQUE, 0x2a2e35);
      phareCarre(o, [[0.405, 0.586], [0.665, 0.586], [0.665, 0.690], [0.438, 0.678]], [[0.440, 0.598], [0.635, 0.598], [0.635, 0.674], [0.462, 0.666]], 0.20);
      zone(-1, { face: [[0.675, 0.586], [1.1, 0.586], [1.1, 0.682], [0.675, 0.690]], cote: [[-0.1, 0.5], [0.255, 0.578], [0.235, 0.697], [-0.1, 0.71]] }, M.CLIGNO, 0xe6b083);
      zone(-1, { face: [[-0.1, 0.612], [0.375, 0.606], [0.392, 0.640], [-0.1, 0.650]] }, M.PLASTIQUE, NOIR);
      jointFace(o, -1, [[0, 0.675], [0.42, 0.668]], 0.006, joint);
      // Bouclier de la teinte : longue prise d'air basse, antibrouillards rectangulaires dans leurs niches.
      zone(-1, { face: [[-0.1, 0.225], [0.44, 0.225], [0.475, 0.345], [-0.1, 0.345]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.265, 0.305]) filetFace(o, -1, [[0, y], [0.44, y]], 0.008, 0x3a3f47);
      zone(-1, { face: rect(0.515, 0.720, 0.268, 0.362) }, M.PLASTIQUE, NOIR); zone(-1, { face: rect(0.532, 0.702, 0.284, 0.346) }, M.PHARE, 0xdde2e6);
      filetFace(o, -1, [[0, 0.392], [0.77, 0.392]], 0.020, BRUT);
      zone(-1, { cote: rect(-0.1, 0.36, 0.05, 0.175) }, M.PLASTIQUE, BRUT);
      cr.plaque(-1, 0.480, 0.25, 0.054, P.PC_AV);
      // Capot : écope centrale et deux grilles au pied du pare-brise.
      zone(-1, { dessus: [[-0.1, 0.615], [0.120, 0.615], [0.140, 0.660], [-0.1, 0.660]] }, M.PLASTIQUE, NOIR);
      zone(-1, { dessus: [[0.330, 0.700], [0.500, 0.670], [0.505, 0.725], [0.340, 0.755]] }, M.PLASTIQUE, NOIR);
      // Flanc : baguette dans le ton, bas de caisse sombre, répétiteur.
      filetFlanc(o, [[1.05, 0.470], [2.80, 0.470]], 0.034, sombre(caisse, 0.55)); filetFlanc(o, [[1.05, 0.450], [2.80, 0.450]], 0.006, 0x8d6a24);
      zone(-1, { cote: rect(0.9, 2.95, 0.05, 0.190) }, M.PLASTIQUE, BRUT);
      flanc(-1, rect(1.080, 1.140, 0.640, 0.672), M.CLIGNO, ORANGE);
      // Feux trapézoïdaux enveloppants, hayon à large bandeau de plaque.
      const cf: Pt[] = [[-0.1, 0.6], [0.215, 0.655], [0.170, 0.815], [-0.1, 0.83]];
      zone(1, { face: [[0.455, 0.660], [1.1, 0.660], [1.1, 0.815], [0.520, 0.815]], cote: cf }, M.FEU, GRENAT);
      zone(1, { face: [[0.468, 0.670], [0.660, 0.670], [0.660, 0.735], [0.496, 0.735]], cote: cf }, M.FEU, ROUGE); zone(1, { face: [[0.500, 0.745], [0.660, 0.745], [0.660, 0.806], [0.526, 0.806]], cote: cf }, M.FEU, VIF);
      zone(1, { face: rect(0.670, 1.1, 0.745, 0.806), cote: cf }, M.CLIGNO, ORANGE); zone(1, { face: rect(0.670, 1.1, 0.670, 0.735), cote: cf }, M.FEU, 0x8e1018);
      jointFace(o, 1, [[0, 0.625], [0.58, 0.625], [0.60, 0.655]], 0.007, joint);
      zone(1, { face: rect(-0.1, 0.285, 0.662, 0.790) }, M.PLASTIQUE, 0x101318);
      filetFace(o, 1, [[0, 0.445], [0.77, 0.445]], 0.022, BRUT);
      zone(1, { face: rect(-0.1, 1.1, 0.05, 0.265), cote: rect(-0.1, 0.25, 0, 0.265) }, M.PLASTIQUE, BRUT);
      cr.plaque(1, 0.725, 0.25, 0.052, P.COFFRE);
    },
    pieces: (o) => { o.visiere(3.05, 3.215, -0.020, 0.028, -0.03, M.PEINTURE, o.ca.couleur, 10); tube(o, 0.430, 0.255, 0.032, 0.050, [1]); },
  },
  isar321: { archesPleines: true, retroPeint: true, pli: 0.010,
    // Coupé sobre du milieu des années 90 : nez bas aux optiques d'un seul tenant, longue vitre en pointe, baguette noire d'un bouclier à l'autre, malle haute et courte.
    profil: [[0, 0.560], [0.02, 0.665, 0.02], [0.08, 0.735, 0.04], [0.50, 0.825, 0.25], [1.34, 0.930, 0.05], [2.02, 1.288, 0.16], [2.50, 1.335, 0.4], [3.00, 1.298, 0.3], [3.22, 1.240, 0.12], [3.80, 1.020, 0.10], [4.15, 1.000, 0.1], [4.34, 0.985, 0.03], [4.40, 0.900, 0.03], [4.433, 0.80]],
    ceinture: [[0, 0.57], [0.10, 0.715, 0.06], [0.60, 0.815, 0.25], [1.45, 0.880, 0.4], [2.60, 0.905, 0.4], [3.45, 0.935, 0.3], [4.10, 0.935, 0.2], [4.433, 0.82]],
    vitres: [[1.520, 0.902], [2.000, 1.212], [2.18, 1.262], [2.50, 1.280], [2.86, 1.262], [3.08, 1.208], [3.28, 1.110], [3.445, 1.010], [3.475, 0.970], [3.43, 0.948], [2.60, 0.922]],
    montants: [[2.72, 2.715, 0.024]], porte: 2.745, jonc: NOIR, cintre: [0.24, 0.19],
    bouclier: [[0.560, 0.548], [0.575, 0.560]],
    visage: (o) => {
      const { zone, flanc, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.3);
      // Optiques rectangulaires sous une seule glace, clignotant orange au coin, deux projecteurs ronds derrière.
      const cote: Pt[] = [[-0.1, 0.555], [0.25, 0.585], [0.31, 0.735], [-0.1, 0.735]];
      zone(-1, { face: [[0.325, 0.578], [1.1, 0.578], [1.1, 0.735], [0.60, 0.722], [0.335, 0.712]], cote }, M.LAQUE, 0x14161a);
      zone(-1, { face: [[0.337, 0.588], [0.660, 0.588], [0.668, 0.712], [0.345, 0.701]], cote }, M.LAQUE, 0x8d98a3);
      for (const [x, r] of [[0.570, 0.052], [0.420, 0.047]] as const) { cr.disque(-1, x, 0.646, r, r, 0.003, M.CHROME, 0xc4cbd3, 0, 16); cr.disque(-1, x, 0.646, r * 0.84, r * 0.84, 0.0055, M.PHARE, BLANC, 0, 16); }
      zone(-1, { face: [[0.682, 0.588], [1.1, 0.588], [1.1, 0.730], [0.690, 0.714]], cote: [[-0.1, 0.565], [0.235, 0.595], [0.285, 0.723], [-0.1, 0.723]] }, M.CLIGNO, ORANGE);
      // Deux naseaux larges cerclés de chrome, barrettes verticales.
      zone(-1, { face: [[0.018, 0.590], [0.030, 0.580], [0.262, 0.580], [0.288, 0.606], [0.280, 0.690], [0.262, 0.712], [0.030, 0.716], [0.018, 0.704]] }, M.CHROME, CHROME);
      zone(-1, { face: [[0.032, 0.594], [0.254, 0.594], [0.273, 0.612], [0.266, 0.684], [0.252, 0.699], [0.032, 0.702]] }, M.PLASTIQUE, 0x08090a);
      for (let i = 0; i < 7; i++) { const x = 0.056 + i * 0.032; cr.barre(-1, x, 0.604, x, 0.692, 0.0035, 0.004, M.LAQUE, 0x3d434b, 0, 2); }
      // Bouclier : bande noire d'une aile à l'autre, grande prise d'air, antibrouillards rectangulaires, lame basse.
      zone(-1, { face: [[-0.1, 0.508], [1.1, 0.508], [1.1, 0.552], [-0.1, 0.552]], cote: [[-0.1, 0.4], [0.46, 0.4], [0.46, 0.6], [-0.1, 0.6]] }, M.PLASTIQUE, BRUT);
      zone(-1, { face: [[-0.1, 0.245], [0.400, 0.245], [0.440, 0.262], [0.430, 0.372], [-0.1, 0.372]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.278, 0.308, 0.338]) filetFace(o, -1, [[0, y], [0.415, y]], 0.006, 0x3a3f47);
      zone(-1, { face: rect(0.480, 0.755, 0.258, 0.360) }, M.PLASTIQUE, NOIR); zone(-1, { face: rect(0.550, 0.740, 0.272, 0.346) }, M.CHROME, 0xc3cad1); zone(-1, { face: rect(0.566, 0.726, 0.284, 0.334) }, M.PHARE, 0xdfe6ec);
      jointFace(o, -1, [[0, 0.196], [0.78, 0.196]], 0.010, joint);
      cr.plaque(-1, 0.442, 0.26, 0.054, P.PC_AV);
      // Flanc : baguette noire, répétiteur orange dans sa grille d'aile, bas de caisse souligné.
      flanc(-1, rect(1.155, 3.155, 0.512, 0.556), M.PLASTIQUE, BRUT);
      flanc(-1, rect(1.055, 1.172, 0.598, 0.632), M.PLASTIQUE, NOIR); flanc(-1, rect(1.066, 1.108, 0.605, 0.625), M.CLIGNO, ORANGE);
      filetFlanc(o, [[1.16, 0.262], [3.13, 0.262]], 0.008, joint);
      // Feux horizontaux : bande claire et clignotant orange en haut, rouge en bas ; découpe de malle et bande noire du bouclier.
      const fin: Pt[] = [[-0.1, 0.60], [0.235, 0.60], [0.200, 0.815], [-0.1, 0.815]];
      zone(1, { face: [[0.418, 0.632], [1.1, 0.625], [1.1, 0.812], [0.430, 0.806]], cote: fin }, M.FEU, GRENAT);
      zone(1, { face: [[0.428, 0.642], [1.1, 0.635], [1.1, 0.722], [0.432, 0.722]], cote: fin }, M.FEU, ROUGE);
      zone(1, { face: [[0.433, 0.732], [0.582, 0.732], [0.582, 0.797], [0.438, 0.795]], cote: fin }, M.LAQUE, 0xcfc4c4);
      zone(1, { face: [[0.592, 0.732], [1.1, 0.732], [1.1, 0.802], [0.592, 0.798]], cote: fin }, M.CLIGNO, ORANGE);
      jointFace(o, 1, [[0.592, 0.600], [0.592, 0.820], [0.66, 0.915]], 0.007, joint); jointFace(o, 1, [[0, 0.600], [0.592, 0.600]], 0.007, joint);
      zone(1, { face: [[-0.1, 0.512], [1.1, 0.512], [1.1, 0.562], [-0.1, 0.562]], cote: [[-0.1, 0.4], [0.50, 0.4], [0.50, 0.6], [-0.1, 0.6]] }, M.PLASTIQUE, BRUT);
      filetFace(o, 1, [[0, 0.805], [0.300, 0.805]], 0.018, 0x1a1b1e);
      zone(1, { face: [[-0.1, 0.05], [0.72, 0.05], [0.700, 0.225], [0.640, 0.262], [-0.1, 0.262]] }, M.PLASTIQUE, GRIS_NOIR);
      cr.plaque(1, 0.712, 0.26, 0.054, P.COFFRE);
    },
    pieces: (o) => {
      o.visiere(4.24, 4.355, 0.006, 0.016, 0.64, M.PEINTURE, o.ca.couleur, 12, 0.06);
      tube(o, 0.400, 0.222, 0.036, 0.050, [-1]); tube(o, 0.485, 0.222, 0.036, 0.050, [-1]);
    },
  },
  isar23: { archesPleines: true, sansAntenne: true,
    ailes: [0.048, 0.07, true],
    // Berline de course homologuée : nez vertical à quatre phares ronds, ailes carrées, jupes, malle rehaussée et aileron en arche.
    profil: [[0, 0.690], [0.02, 0.765, 0.015], [0.10, 0.805, 0.05], [0.60, 0.862, 0.25], [1.405, 0.930, 0.05], [2.01, 1.272, 0.12], [2.40, 1.320, 0.3], [2.78, 1.312, 0.25], [3.04, 1.262, 0.12], [3.55, 0.992, 0.07], [3.95, 0.978, 0.1], [4.24, 0.965, 0.03], [4.345, 0.87]],
    ceinture: [[0, 0.695], [0.10, 0.785, 0.06], [0.60, 0.838, 0.25], [1.40, 0.875, 0.4], [2.40, 0.888, 0.4], [3.30, 0.912, 0.3], [3.95, 0.915, 0.2], [4.24, 0.895, 0.04], [4.345, 0.83]],
    vitres: [[1.560, 0.900], [2.050, 1.188], [2.17, 1.222], [2.55, 1.234], [2.82, 1.212], [2.92, 1.175], [3.200, 0.955], [3.180, 0.928], [2.35, 0.904]],
    montants: [[2.585, 2.545, 0.026]], porte: 2.60, bouclier: [[0.570, 0.555], [0.580, 0.565]],
    visage: (o) => {
      const { zone, rond, flanc, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.3), fin = rect(-0.1, 0.20, 0.4, 1.0);
      // Masque noir d'une aile à l'autre, quatre phares ronds, deux naseaux étroits cerclés de chrome.
      zone(-1, { face: [[-0.1, 0.595], [0.755, 0.595], [0.755, 0.742], [-0.1, 0.745]] }, M.PLASTIQUE, 0x0d0e11);
      for (const [x, r] of [[0.655, 0.064], [0.480, 0.060]] as const) { rond(-1, x, 0.668, r, r, M.CHROME, 0xaab2bb, 14, fin); rond(-1, x, 0.668, r * 0.88, r * 0.88, M.PHARE, 0xb0bac4, 14, fin); rond(-1, x, 0.668, r * 0.55, r * 0.55, M.PHARE, BLANC, 12, fin); }
      for (const y of [0.628, 0.655, 0.682, 0.709]) filetFace(o, -1, [[0.150, y], [0.400, y]], 0.006, 0x3a3f47);
      zone(-1, { face: [[0.012, 0.588], [0.125, 0.588], [0.130, 0.752], [0.012, 0.752]] }, M.CHROME, CHROME); zone(-1, { face: rect(0.026, 0.113, 0.602, 0.738) }, M.PLASTIQUE, NOIR);
      for (const x of [0.048, 0.070, 0.092]) filetFace(o, -1, [[x, 0.605], [x, 0.735]], 0.005, 0x59606a);
      // Bouclier profond : clignotants orange, prise d'air, lame avant.
      jointFace(o, -1, [[0, 0.555], [0.80, 0.555]], 0.009, joint);
      zone(-1, { face: rect(0.445, 0.690, 0.428, 0.492) }, M.PLASTIQUE, NOIR); zone(-1, { face: rect(0.458, 0.677, 0.438, 0.482) }, M.CLIGNO, ORANGE);
      zone(-1, { face: [[-0.1, 0.235], [0.42, 0.235], [0.46, 0.335], [-0.1, 0.335]] }, M.PLASTIQUE, NOIR); filetFace(o, -1, [[0, 0.285], [0.43, 0.285]], 0.008, 0x3a3f47);
      zone(-1, { face: rect(0.545, 0.700, 0.262, 0.330) }, M.PLASTIQUE, NOIR);
      jointFace(o, -1, [[0, 0.192], [0.79, 0.192]], 0.010, joint);
      cr.plaque(-1, 0.450, 0.26, 0.054, P.PC_AV);
      // Ailes carrées : méplat au-dessus de chaque roue, jupe basse, baguette fine.
      const ombre = sombre(caisse, 0.62);
      zone(-1, { cote: [[1.17, 0.05], [2.98, 0.05], [2.98, 0.205], [1.17, 0.205]] }, M.PEINTURE, ombre); filetFlanc(o, [[1.26, 0.262], [2.78, 0.262]], 0.007, joint);
      filetFlanc(o, [[1.26, 0.560], [2.78, 0.560]], 0.016, BRUT);
      flanc(-1, rect(1.205, 1.265, 0.652, 0.684), M.CLIGNO, ORANGE);
      // Feux horizontaux à étage : orange dehors, rouge, blanc dedans ; malle à arête haute.
      zone(1, { face: rect(0.400, 1.1, 0.655, 0.812), cote: fin }, M.FEU, GRENAT);
      zone(1, { face: rect(0.635, 1.1, 0.740, 0.803), cote: fin }, M.CLIGNO, ORANGE); zone(1, { face: rect(0.635, 1.1, 0.664, 0.730), cote: fin }, M.FEU, ROUGE);
      zone(1, { face: rect(0.410, 0.625, 0.740, 0.803), cote: fin }, M.FEU, VIF); zone(1, { face: rect(0.410, 0.500, 0.664, 0.730), cote: fin }, M.CHROME, 0xd9d6d0); zone(1, { face: rect(0.510, 0.625, 0.664, 0.730), cote: fin }, M.FEU, ROUGE);
      jointFace(o, 1, [[0.385, 0.625], [0.385, 0.840], [0.60, 0.845], [0.66, 0.90]], 0.007, joint); jointFace(o, 1, [[0, 0.625], [0.385, 0.625]], 0.007, joint);
      jointFace(o, 1, [[0, 0.560], [0.80, 0.560]], 0.009, joint);
      zone(1, { face: [[-0.1, 0.05], [0.82, 0.05], [0.80, 0.215], [-0.1, 0.225]] }, M.PLASTIQUE, GRIS_NOIR);
      cr.plaque(1, 0.725, 0.26, 0.054, P.COFFRE);
    },
    pieces: (o) => {
      o.aile(4.02, 4.26, 1.095, 0.690, 0.026, M.PEINTURE, o.ca.couleur, [], 0.90, 0.004);
      tube(o, 0.355, 0.245, 0.032, 0.055, [-1]); tube(o, 0.430, 0.245, 0.032, 0.055, [-1]);
    },
  },
  kaminari: { archesPleines: true, sansAntenne: true,
    // Coupé tout en rondeurs : nez plongeant, long capot, cellule en bulle rejetée en arrière, grand aileron en arche.
    profil: [[0, 0.520], [0.04, 0.600, 0.03], [0.18, 0.680, 0.10], [0.52, 0.785, 0.25], [0.95, 0.858, 0.3], [1.48, 0.900, 0.05], [2.23, 1.222, 0.20], [2.62, 1.275, 0.35], [3.02, 1.238, 0.35], [3.55, 1.098, 0.35], [4.02, 0.985, 0.12], [4.34, 0.950, 0.06], [4.46, 0.918, 0.03], [4.515, 0.82]],
    ceinture: [[0, 0.530], [0.18, 0.665, 0.12], [0.52, 0.765, 0.25], [0.95, 0.822, 0.3], [1.50, 0.850, 0.4], [2.50, 0.864, 0.4], [3.10, 0.900, 0.3], [3.60, 0.922, 0.3], [4.15, 0.888, 0.2], [4.515, 0.81]],
    vitres: [[1.665, 0.876], [2.180, 1.112], [2.34, 1.156], [2.60, 1.170], [2.86, 1.146], [3.08, 1.080], [3.24, 0.988], [3.245, 0.955], [3.16, 0.922], [2.95, 0.900], [2.30, 0.880]],
    montants: [[2.640, 2.590, 0.024]], porte: 2.66, bouclier: [[0.560, 0.520], [0.545, 0.560]],
    lunette: { dessus: [[-0.1, 1.42], [0.50, 1.39], [0.60, 0.85], [0.55, 0.66], [-0.1, 0.615]] },
    visage: (o) => {
      const { zone, rond, flanc, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.3);
      // Optiques en goutte sous verre : fond sombre, trois projecteurs, filet clair.
      const cote: Pt[] = [[-0.1, 0.485], [0.24, 0.520], [0.44, 0.612], [0.545, 0.708], [0.50, 0.735], [0.30, 0.722], [-0.1, 0.665]], face: Pt[] = [[0.395, 0.545], [0.48, 0.508], [0.66, 0.500], [1.1, 0.520], [1.1, 0.76], [0.72, 0.725], [0.52, 0.665], [0.41, 0.610]];
      zone(-1, { face, cote }, M.LAQUE, 0x3a4048);
      for (const [x, y, r] of [[0.745, 0.602, 0.060], [0.608, 0.580, 0.054], [0.488, 0.572, 0.040]] as const) { rond(-1, x, y, r, r * 0.92, M.CHROME, 0xaeb6bf, 14, cote); rond(-1, x, y, r * 0.84, r * 0.78, M.PHARE, BLANC, 12, cote); }
      // Bouche ovale basse, clignotants orange dans leurs niches, lame noire.
      zone(-1, { face: [[-0.1, 0.230], [0.36, 0.230], [0.44, 0.268], [0.455, 0.325], [0.40, 0.368], [-0.1, 0.375]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.275, 0.320]) filetFace(o, -1, [[0, y], [0.40, y]], 0.006, 0x3a3f47);
      zone(-1, { face: [[0.540, 0.265], [0.740, 0.280], [0.760, 0.355], [0.560, 0.355]] }, M.PLASTIQUE, NOIR); zone(-1, { face: [[0.590, 0.298], [0.728, 0.304], [0.738, 0.342], [0.600, 0.342]] }, M.CLIGNO, ORANGE);
      zone(-1, { cote: rect(-0.1, 0.64, 0.05, 0.165) }, M.PLASTIQUE, BRUT);
      cr.plaque(-1, 0.430, 0.26, 0.052, P.PC_AV);
      // Flanc : nervure de porte et prise de frein devant la roue arrière, répétiteur.
      flanc(-1, [[2.00, 0.300], [2.90, 0.318], [2.99, 0.372], [2.985, 0.420], [2.70, 0.390]], M.PEINTURE, sombre(caisse, 0.6)); flanc(-1, [[2.90, 0.318], [3.045, 0.310], [3.040, 0.425], [2.975, 0.440]], M.PLASTIQUE, NOIR);
      zone(-1, { cote: rect(1.24, 3.20, 0.05, 0.165) }, M.PLASTIQUE, BRUT);
      flanc(-1, cercle(1.405, 0.655, 0.018, 10), M.CLIGNO, ORANGE);
      // Feux : quatre verres ronds alignés dans un boîtier fumé, blanc dedans, orange dehors.
      const fin = rect(-0.1, 0.36, 0.4, 1.0);
      zone(1, { face: [[0.375, 0.700], [0.44, 0.655], [0.80, 0.668], [1.1, 0.70], [1.1, 0.815], [0.80, 0.812], [0.45, 0.795], [0.385, 0.755]], cote: fin }, M.LAQUE, 0x14161a);
      pastille(o, 0.446, 0.727, 0.050, M.CHROME, 0xc9ced4, 0xeceae6, fin); pastille(o, 0.560, 0.732, 0.054, M.FEU, VIF, 0x7a1016, fin); pastille(o, 0.678, 0.739, 0.055, M.FEU, VIF, 0x7a1016, fin); pastille(o, 0.794, 0.747, 0.054, M.CLIGNO, ORANGE, 0xf2b36b, rect(-0.1, 0.175, 0.4, 1.0));
      jointFace(o, 1, [[0, 0.625], [0.36, 0.632], [0.36, 0.78], [0.46, 0.86], [0.60, 0.90]], 0.007, joint);
      zone(1, { face: [[-0.1, 0.05], [0.84, 0.05], [0.82, 0.200], [0.62, 0.215], [-0.1, 0.215]] }, M.PLASTIQUE, BRUT);
      cr.plaque(1, 0.505, 0.26, 0.054, P.PC_AR);
    },
    pieces: (o) => { o.aile(4.00, 4.27, 1.185, 0.745, 0.028, M.PEINTURE, o.ca.couleur, [], 0.80, 0.030); tube(o, 0.480, 0.232, 0.060, 0.060, [1]); },
  },
  godai34: { archesPleines: true, sansAntenne: true,
    // Coupé taillé à la règle : optiques pointues, bouche en trapèze, malle haute, quatre feux ronds et aileron sur mâts.
    profil: [[0, 0.600], [0.03, 0.690, 0.02], [0.14, 0.758, 0.08], [0.55, 0.848, 0.25], [1.486, 0.940, 0.05], [2.28, 1.312, 0.15], [2.66, 1.360, 0.30], [3.03, 1.332, 0.22], [3.32, 1.250, 0.16], [3.80, 1.035, 0.07], [4.18, 1.012, 0.1], [4.49, 0.990, 0.03], [4.60, 0.88]],
    ceinture: [[0, 0.610], [0.14, 0.735, 0.10], [0.55, 0.826, 0.25], [1.50, 0.888, 0.4], [2.60, 0.908, 0.4], [3.35, 0.940, 0.3], [4.05, 0.948, 0.2], [4.49, 0.925, 0.05], [4.60, 0.86]],
    vitres: [[1.670, 0.914], [2.300, 1.206], [2.45, 1.240], [2.84, 1.254], [3.02, 1.222], [3.13, 1.168], [3.365, 0.990], [3.360, 0.960], [2.60, 0.922]],
    montants: [[2.800, 2.755, 0.028]], porte: 2.82, bouclier: [[0.600, 0.560], [0.590, 0.590]],
    lunette: { dessus: [[-0.1, 1.41], [0.53, 1.39], [0.61, 0.85], [-0.1, 0.825]] },
    visage: (o) => {
      const { zone, rond, flanc, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35);
      // Optiques : base droite, pointe qui remonte sur l'aile, deux projecteurs, orange au coin.
      const cote: Pt[] = [[-0.1, 0.560], [0.26, 0.572], [0.400, 0.690], [0.360, 0.722], [-0.1, 0.720]];
      zone(-1, { face: [[0.440, 0.585], [1.1, 0.585], [1.1, 0.735], [0.72, 0.715], [0.475, 0.665]], cote }, M.LAQUE, 0x23272d);
      zone(-1, { face: [[0.468, 0.596], [0.745, 0.596], [0.745, 0.700], [0.49, 0.655]], cote }, M.PHARE, 0x68717c);
      for (const [x, y, r] of [[0.675, 0.645, 0.040], [0.555, 0.630, 0.031]] as const) rond(-1, x, y, r, r, M.PHARE, BLANC, 12, cote);
      zone(-1, { face: [[0.760, 0.598], [1.1, 0.598], [1.1, 0.720], [0.760, 0.704]], cote: rect(-0.1, 0.265, 0.5, 0.8) }, M.CLIGNO, 0xe2a062);
      // Fente haute, grande bouche en trapèze, deux prises latérales et lame de carbone.
      zone(-1, { face: [[-0.1, 0.592], [0.400, 0.592], [0.375, 0.628], [-0.1, 0.632]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.218], [0.375, 0.218], [0.445, 0.330], [0.420, 0.500], [-0.1, 0.505]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.270, 0.325, 0.380]) filetFace(o, -1, [[0, y], [0.40, y]], 0.006, 0x3a3f47);
      zone(-1, { face: [[0.525, 0.230], [0.755, 0.245], [0.775, 0.345], [0.560, 0.385]] }, M.PLASTIQUE, NOIR);
      zone(-1, { cote: rect(-0.1, 0.63, 0.05, 0.170) }, M.PLASTIQUE, NOIR);
      cr.plaque(-1, 0.440, 0.26, 0.054, P.PC_AV);
      // Ailes gonflées à arête, ouïe derrière la roue avant, jupe.
      const { c } = o.ca, ombre = sombre(caisse, 0.55), a0 = c.zEssAv - c.zAv, a1 = c.zEssAr - c.zAv;
      filetFlanc(o, [[a0 - 0.38, 0.690], [a0 - 0.30, 0.758], [a0 + 0.32, 0.772], [a0 + 0.42, 0.700]], 0.012, ombre); filetFlanc(o, [[a1 - 0.52, 0.640], [a1 - 0.36, 0.778], [a1 + 0.30, 0.790], [a1 + 0.42, 0.700]], 0.012, ombre);
      flanc(-1, [[1.365, 0.470], [1.415, 0.470], [1.450, 0.640], [1.375, 0.640]], M.PLASTIQUE, NOIR);
      flanc(-1, [[1.42, 0.232], [3.08, 0.232], [3.14, 0.300], [1.42, 0.262]], M.PEINTURE, ombre); zone(-1, { cote: rect(1.22, 3.30, 0.05, 0.170) }, M.PLASTIQUE, BRUT);
      flanc(-1, rect(1.455, 1.510, 0.690, 0.716), M.CLIGNO, ORANGE);
      // Quatre feux ronds dans la tôle, le plus grand dehors.
      feuRond(o, 0.735, 0.775, 0.090, VIF, M.FEU, 0xe6b4b6); feuRond(o, 0.520, 0.768, 0.076, VIF, M.FEU, 0xe99a3c);
      rond(1, 0.520, 0.768, 0.028, 0.028, M.CLIGNO, ORANGE, 8);
      jointFace(o, 1, [[0, 0.655], [0.385, 0.655], [0.400, 0.860], [0.60, 0.905]], 0.007, joint);
      jointFace(o, 1, [[0, 0.590], [0.84, 0.590]], 0.007, joint);
      zone(1, { face: [[-0.1, 0.05], [0.86, 0.05], [0.84, 0.240], [0.64, 0.300], [-0.1, 0.300]] }, M.PLASTIQUE, BRUT);
      for (const x of [0.12, 0.26]) filetFace(o, 1, [[x, 0.215], [x, 0.285]], 0.014, 0x3a3e45);
      cr.plaque(1, 0.480, 0.26, 0.054, P.PC_AR);
    },
    pieces: (o) => {
      const { couleur } = o.ca, bord: Pt[] = [[4.19, 1.150], [4.21, 1.225], [4.52, 1.268], [4.535, 1.150]];
      o.aile(4.23, 4.51, 1.232, 0.770, 0.024, M.PEINTURE, couleur, [0.50], 1, 0.006); derive(o, bord, 0.790, 1.15, 0, 0.020, M.PEINTURE, couleur);
      tube(o, 0.495, 0.252, 0.058, 0.060, [1]);
    },
  },
  saetta: { archesPleines: true, sansAntenne: true,
    // Compacte de rallye : deux volumes carrés, quatre phares ronds, capot bosselé et grillagé, ailes en boîte, becquet dressé.
    profil: [[0, 0.690], [0.02, 0.762, 0.015], [0.10, 0.805, 0.05], [0.50, 0.878, 0.15], [1.162, 0.935, 0.05], [1.76, 1.322, 0.11], [2.15, 1.365, 0.25], [2.80, 1.354, 0.3], [3.32, 1.318, 0.06], [3.70, 0.955, 0.05], [3.84, 0.915, 0.03], [3.90, 0.82]],
    ceinture: [[0, 0.695], [0.10, 0.782, 0.06], [0.50, 0.838, 0.2], [1.20, 0.880, 0.3], [2.20, 0.892, 0.4], [3.20, 0.908, 0.3], [3.78, 0.895, 0.06], [3.90, 0.81]],
    vitres: [[1.320, 0.902], [1.805, 1.232], [1.94, 1.264], [2.55, 1.276], [3.04, 1.258], [3.12, 1.226], [3.265, 0.965], [3.24, 0.930], [2.20, 0.904]],
    montants: [[2.205, 2.180, 0.036], [2.955, 2.900, 0.014]], porte: 2.21, bouclier: [[0.580, 0.565], [0.580, 0.575]],
    lunette: { dessus: [[-0.1, 0.630], [0.560, 0.612], [0.640, 0.245], [-0.1, 0.225]] },
    visage: (o) => {
      const { zone, rond, flanc, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35), fin = rect(-0.1, 0.20, 0.4, 1.0);
      // Calandre noire bordée de rouge, quatre phares ronds : le grand dehors.
      zone(-1, { face: [[-0.1, 0.585], [0.772, 0.585], [0.772, 0.735], [-0.1, 0.742]], cote: fin }, M.PLASTIQUE, 0x0c0d10);
      for (const y of [0.615, 0.645, 0.675, 0.705]) filetFace(o, -1, [[0, y], [0.40, y]], 0.006, 0x3a3f47);
      filetFace(o, -1, [[0, 0.592], [0.412, 0.592], [0.412, 0.732], [0, 0.735]], 0.010, 0xc3c8ce);
      for (const [x, r] of [[0.672, 0.070], [0.500, 0.058]] as const) { rond(-1, x, 0.660, r, r, M.CHROME, 0xaab2bb, 16, fin); rond(-1, x, 0.660, r * 0.88, r * 0.88, M.PHARE, 0xaab4be, 16, fin); rond(-1, x, 0.660, r * 0.56, r * 0.56, M.PHARE, BLANC, 12, fin); }
      // Bouclier massif : clignotants orange, larges grilles, longues-portées rondes.
      zone(-1, { face: rect(0.490, 0.740, 0.470, 0.520) }, M.CLIGNO, ORANGE);
      zone(-1, { face: [[-0.1, 0.235], [0.375, 0.235], [0.375, 0.400], [-0.1, 0.400]] }, M.PLASTIQUE, NOIR); for (const y of [0.290, 0.345]) filetFace(o, -1, [[0, y], [0.37, y]], 0.006, 0x3a3f47);
      zone(-1, { face: rect(0.440, 0.755, 0.250, 0.400) }, M.PLASTIQUE, NOIR);
      rond(-1, 0.560, 0.325, 0.056, 0.056, M.CHROME, 0xaab2bb, 14); rond(-1, 0.560, 0.325, 0.046, 0.046, M.PHARE, 0xdfe4e8, 12);
      zone(-1, { cote: rect(-0.1, 0.50, 0.05, 0.180) }, M.PLASTIQUE, BRUT);
      cr.plaque(-1, 0.475, 0.25, 0.052, P.PC_AV);
      // Capot : bosse soulignée, deux grilles devant, deux au pied du pare-brise.
      filet(o, [[0.170, 0.30], [0.200, 0.62], [0.520, 0.95]], 0.008, sombre(caisse, 0.6));
      zone(-1, { dessus: [[0.235, 0.36], [0.510, 0.33], [0.530, 0.50], [0.250, 0.50]] }, M.PLASTIQUE, NOIR); zone(-1, { dessus: [[-0.1, 0.40], [0.120, 0.40], [0.135, 0.50], [-0.1, 0.50]] }, M.PLASTIQUE, NOIR);
      zone(-1, { dessus: [[0.200, 0.83], [0.530, 0.80], [0.540, 0.89], [0.210, 0.92]] }, M.PLASTIQUE, NOIR);
      // Ailes en boîte : arête supérieure et décrochement avant la porte.
      const { c } = o.ca, ombre = sombre(caisse, 0.55);
      for (const z of [c.zEssAv - c.zAv, c.zEssAr - c.zAv]) filetFlanc(o, [[z - 0.42, 0.590], [z - 0.36, 0.728], [z + 0.36, 0.728], [z + 0.42, 0.590]], 0.014, ombre);
      zone(-1, { cote: rect(1.05, 2.95, 0.05, 0.195) }, M.PLASTIQUE, BRUT); filetFlanc(o, [[1.10, 0.300], [2.86, 0.300]], 0.012, ombre);
      flanc(-1, rect(1.130, 1.190, 0.640, 0.670), M.CLIGNO, ORANGE);
      // Feux larges à trois couleurs, bandeau noir entre les deux.
      const bout = rect(-0.1, 0.18, 0.4, 1.0);
      zone(1, { face: rect(-0.1, 0.420, 0.668, 0.778) }, M.PLASTIQUE, 0x15171b);
      zone(1, { face: rect(0.420, 1.1, 0.655, 0.790), cote: bout }, M.FEU, GRENAT);
      zone(1, { face: rect(0.430, 0.530, 0.666, 0.780), cote: bout }, M.CHROME, 0xd6d3cd); zone(1, { face: rect(0.540, 0.710, 0.666, 0.780), cote: bout }, M.FEU, ROUGE); zone(1, { face: rect(0.720, 1.1, 0.728, 0.780), cote: bout }, M.CLIGNO, ORANGE); zone(1, { face: rect(0.720, 1.1, 0.666, 0.718), cote: bout }, M.FEU, VIF);
      jointFace(o, 1, [[0, 0.630], [0.64, 0.630]], 0.007, joint);
      zone(1, { face: [[-0.1, 0.05], [0.88, 0.05], [0.86, 0.225], [-0.1, 0.235]] }, M.PLASTIQUE, BRUT);
      cr.plaque(1, 0.480, 0.25, 0.054, P.PC_AR);
    },
    pieces: (o) => {
      const { couleur } = o.ca;
      o.aile(3.17, 3.43, 1.385, 0.565, 0.024, M.PEINTURE, couleur, [], 0.86, 0.006);
      tube(o, 0.450, 0.262, 0.042, 0.055, [1]);
    },
  },
  raiden: { archesPleines: true, sansAntenne: true,
    // Berlinette d'aluminium : nez très bas, bulle noire avancée, longue poupe, bandeau de feux et aileron fondu dans les ailes.
    profil: [[0, 0.465], [0.03, 0.530, 0.02], [0.18, 0.612, 0.10], [0.55, 0.715, 0.25], [1.144, 0.835, 0.06], [2.014, 1.128, 0.18], [2.34, 1.170, 0.28], [2.70, 1.128, 0.25], [3.33, 0.930, 0.12], [3.80, 0.888, 0.2], [4.20, 0.880, 0.08], [4.38, 0.868, 0.02], [4.43, 0.78]],
    ceinture: [[0, 0.475], [0.18, 0.598, 0.12], [0.55, 0.700, 0.25], [1.00, 0.758, 0.3], [1.50, 0.776, 0.4], [2.40, 0.790, 0.4], [3.00, 0.828, 0.3], [3.50, 0.862, 0.3], [4.10, 0.852, 0.2], [4.43, 0.77]],
    vitres: [[1.420, 0.800], [1.980, 1.022], [2.12, 1.058], [2.36, 1.068], [2.56, 1.045], [2.88, 0.932], [2.985, 0.876], [2.970, 0.850], [2.20, 0.806]],
    montants: [[2.585, 2.510, 0.022]], porte: 2.585, bouclier: [[0.520, 0.440], [0.545, 0.560]], trappes: [0.27, 0.54, 0.40, 0.71],
    lunette: { dessus: [[-0.1, 1.76], [0.50, 1.74], [0.60, 1.17], [-0.1, 1.13]] },
    visage: (o) => {
      const { zone, flanc, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.3), coin = rect(-0.1, 0.44, 0.3, 0.6);
      // Bulle noire : pavillon, montants et tour de lunette.
      zone(-1, { cote: [[1.26, 0.745], [1.44, 0.795], [1.98, 0.990], [2.36, 1.035], [2.60, 1.010], [2.92, 0.900], [3.36, 0.915], [3.36, 1.3], [1.24, 1.3]] }, M.LAQUE, NOIR);
      // Blocs fins au bord du nez : veilleuse claire, clignotant orange qui tourne sur l'aile.
      zone(-1, { face: [[0.400, 0.405], [1.1, 0.405], [1.1, 0.478], [0.415, 0.470]], cote: coin }, M.LAQUE, 0x2a2e35);
      zone(-1, { face: [[0.412, 0.414], [0.660, 0.414], [0.660, 0.464], [0.424, 0.462]], cote: coin }, M.PHARE, 0xe4e8ec); zone(-1, { face: rect(0.670, 1.1, 0.414, 0.468), cote: rect(-0.1, 0.40, 0.3, 0.6) }, M.CLIGNO, ORANGE);
      filet(o, [[0.400, 0.27], [0.400, 0.54], [0.710, 0.55], [0.710, 0.30], [0.400, 0.27]], 0.007, joint); filet(o, [[0.36, 0.13], [0.40, 0.60], [0.46, 1.10]], 0.006, joint);
      // Bouche large sous le nez, antibrouillards dans les coins.
      zone(-1, { face: [[-0.1, 0.190], [0.44, 0.190], [0.500, 0.300], [-0.1, 0.308]] }, M.PLASTIQUE, NOIR); filetFace(o, -1, [[0, 0.250], [0.46, 0.250]], 0.008, 0x3a3f47);
      zone(-1, { face: rect(0.560, 0.740, 0.235, 0.300) }, M.PLASTIQUE, NOIR); zone(-1, { face: rect(0.576, 0.724, 0.247, 0.288) }, M.PHARE, 0xd8dde2);
      zone(-1, { cote: rect(-0.1, 0.68, 0.05, 0.150) }, M.PLASTIQUE, BRUT);
      cr.plaque(-1, 0.355, 0.26, 0.046, P.PC_AV);
      // Flanc : pli de porte qui s'ouvre sur l'écope derrière la vitre.
      flanc(-1, [[1.62, 0.470], [2.66, 0.440], [2.755, 0.560], [2.755, 0.600], [2.55, 0.500]], M.PEINTURE, sombre(caisse, 0.6));
      flanc(-1, [[2.690, 0.440], [2.900, 0.500], [2.965, 0.640], [2.960, 0.790], [2.850, 0.780]], M.PLASTIQUE, NOIR);
      zone(-1, { cote: rect(1.26, 3.21, 0.05, 0.150) }, M.PLASTIQUE, BRUT); flanc(-1, rect(1.400, 1.450, 0.560, 0.584), M.CLIGNO, ORANGE);
      // Bandeau de feux rouge sombre sur toute la largeur.
      const fin = rect(-0.1, 0.26, 0.4, 0.95);
      zone(1, { face: [[-0.1, 0.640], [1.1, 0.625], [1.1, 0.790], [-0.1, 0.775]], cote: fin }, M.FEU, 0x6e0f17);
      zone(1, { face: [[0.360, 0.648], [1.1, 0.640], [1.1, 0.705], [0.360, 0.702]], cote: fin }, M.FEU, 0xc4141f); zone(1, { face: [[-0.1, 0.700], [0.345, 0.702], [0.345, 0.710], [-0.1, 0.708]], cote: fin }, M.FEU, 0x2c0a0d); zone(1, { face: [[0.360, 0.712], [0.700, 0.714], [0.700, 0.772], [0.360, 0.768]], cote: fin }, M.FEU, VIF);
      zone(1, { face: rect(0.710, 1.1, 0.714, 0.778), cote: fin }, M.CLIGNO, 0xc8590e); zone(1, { face: rect(0.235, 0.350, 0.650, 0.700), cote: fin }, M.CHROME, 0xbfb6b4);
      jointFace(o, 1, [[0, 0.600], [0.84, 0.590]], 0.008, joint);
      zone(1, { face: [[-0.1, 0.05], [0.86, 0.05], [0.84, 0.205], [0.72, 0.300], [0.48, 0.300], [0.44, 0.235], [-0.1, 0.235]] }, M.PLASTIQUE, BRUT);
      cr.plaque(1, 0.460, 0.26, 0.054, P.PC_AR);
    },
    pieces: (o) => {
      o.aile(4.13, 4.395, 0.968, 0.765, 0.032, M.PEINTURE, o.ca.couleur, [], 0.90, 0.006);
      o.sortie(0.600, 0.242, 0.034, 0.045, 1.6);
    },
  },
};
