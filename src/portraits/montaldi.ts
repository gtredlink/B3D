// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits Montaldi : grand coupé GT 4 places à calandre ovale et trois ouïes d'aile (tirreno_s), et supercar lisse à portes en élytre et sorties hautes (sirio_v6). */
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Portrait, Pt } from "../autoPortraits.ts";
import { filet, filetFace, filetFlanc } from "./italiennes.ts";
import { BLANC, CHROME, GRENAT, GRIS_NOIR, NOIR, VIF } from "./teintes.ts";

const rect = (a0: number, a1: number, b0: number, b1: number): Pt[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
const sombre = (coul: number, k: number) => new THREE.Color(coul).multiplyScalar(k).getHex();
const ORANGE = 0xe8780e, CARBONE = 0x16181d, ALU_SAT = 0xc2c8d2;

/** Ovale [rx cos, cy + ry sin] sur la demi-face x ≥ 0. */
const demiOvale = (rx: number, cy: number, ry: number, n = 16): Pt[] => {
  const pts: Pt[] = [[-0.08, cy + ry]];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI / 2 - (Math.PI * i) / n;
    pts.push([rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  pts.push([-0.08, cy - ry]);
  return pts;
};

export const MONTALDI: Record<string, Portrait> = {
  tirreno_s: {
    // Coupé GT 4 places (4.881 × 1.847 × 1.353, emp 2.942, essieu Av à d=0.970, essieu Ar à d=3.912)
    archesPleines: true, sansAntenne: true, jonc: CHROME, pli: 0.013,
    creux: [[2.42, 0.48, 0.72, 0.12, 0.026]],
    bouclier: [[0.54, 0.46], [0.58, 0.62]],
    profil: [
      [0.000, 0.450], [0.055, 0.560, 0.03], [0.240, 0.690, 0.10], [0.640, 0.805, 0.20], [1.140, 0.865, 0.24],
      [1.720, 0.895, 0.05], [2.160, 1.125, 0.18], [2.560, 1.315, 0.18], [2.980, 1.353, 0.30], [3.540, 1.295, 0.28],
      [4.040, 1.095, 0.22], [4.460, 0.965, 0.14], [4.760, 0.935, 0.05], [4.881, 0.770],
    ],
    ceinture: [
      [0.000, 0.490], [0.260, 0.680, 0.10], [0.660, 0.790, 0.20], [1.140, 0.830, 0.26], [1.780, 0.835, 0.26],
      [2.480, 0.860, 0.30], [3.100, 0.895, 0.30], [3.580, 0.940, 0.28], [4.060, 0.948, 0.24], [4.500, 0.915, 0.18],
      [4.790, 0.895, 0.05], [4.881, 0.760],
    ],
    vitres: [
      [1.860, 0.870], [2.200, 1.065], [2.540, 1.215], [2.920, 1.255], [3.320, 1.225],
      [3.640, 1.125], [3.760, 1.015], [3.600, 0.970], [3.160, 0.918], [2.480, 0.875],
    ],
    montants: [[3.120, 3.165, 0.020]], porte: 3.160,
    lunette: { dessus: [[-0.100, 1.480], [0.510, 1.430], [0.530, 0.920], [0.400, 0.560], [-0.100, 0.490]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur;
      // Grande calandre ovale concave basse et large, entourage chromé fin et 11 barrettes verticales.
      const coin: Pt[] = [[-0.10, 0.05], [0.48, 0.05], [0.22, 0.56], [-0.10, 0.56]];
      zone(-1, { face: demiOvale(0.59, 0.295, 0.165, 16), cote: coin }, M.CHROME, CHROME);
      zone(-1, { face: demiOvale(0.565, 0.295, 0.146, 16), cote: coin }, M.PLASTIQUE, 0x050608);
      for (const [x, hy] of [[0.00, 0.140], [0.100, 0.138], [0.200, 0.132], [0.300, 0.120], [0.400, 0.102], [0.495, 0.074]] as const) {
        const hw = x === 0 ? 0.012 : 0.008;
        cr.patch(-1, x, x + hw, 0.295 - hy, 0.295 + hy, 0.012, M.CHROME, x === 0 ? CHROME : ALU_SAT, P.PC_AV, 1, 2);
      }
      // Deux grandes prises d'air latérales triangulaires basses encadrant la calandre ovale.
      zone(-1, { face: [[0.59, 0.115], [0.89, 0.125], [0.92, 0.340], [0.76, 0.365], [0.60, 0.265]], cote: [[-0.10, 0.06], [0.48, 0.06], [0.38, 0.44], [-0.10, 0.44]] }, M.PLASTIQUE, NOIR);
      cr.patch(-1, 0.62, 0.88, 0.225, 0.238, 0.009, M.LAQUE, 0x3b4049, P.PC_AV, 2, 1);
      zone(-1, { cote: [[-0.10, 0.02], [0.56, 0.02], [0.56, 0.110], [-0.10, 0.106]] }, M.LAQUE, GRIS_NOIR);
      // Optiques avant en amande effilée remontant sur l'aile.
      const coteAv: Pt[] = rect(-0.02, 0.68, 0.48, 0.86);
      zone(-1, { face: [[0.52, 0.565], [0.64, 0.535], [0.84, 0.590], [0.92, 0.680], [0.88, 0.728], [0.70, 0.695], [0.54, 0.625]], cote: coteAv }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.56, 0.578], [0.65, 0.552], [0.82, 0.602], [0.88, 0.676], [0.83, 0.706], [0.60, 0.630]], cote: coteAv }, M.CHROME, 0x5c6470);
      for (const [x, y] of [[0.655, 0.618], [0.768, 0.648]] as const) {
        zone(-1, { face: rect(x - 0.044, x + 0.044, y - 0.034, y + 0.034), cote: coteAv }, M.PHARE, BLANC);
      }
      trait(-1, [[0.550, 0.588], [0.650, 0.556], [0.830, 0.602], [0.892, 0.672]], 0.020, M.PHARE, BLANC, coteAv);
      zone(-1, { face: [[0.79, 0.665], [0.89, 0.686], [0.86, 0.714], [0.77, 0.690]], cote: coteAv }, M.CLIGNO, ORANGE);
      cr.plaque(-1, 0.185, 0.22, 0.038, P.PC_AV);

      // Plis en V doux sur le long capot plongeant.
      filet(o, [[0.24, 0.28], [0.46, 0.92], [0.58, 1.56]], 0.008, sombre(caisse, 0.60));
      filet(o, [[0.06, 0.18], [0.06, 1.52]], 0.005, sombre(caisse, 0.72));

      // Trois ouïes d'aile avant agrandies à entourage chromé franc, bien lisibles de profil et de 3/4.
      for (let i = 0; i < 3; i++) {
        const d0 = 1.43 + i * 0.155, d1 = d0 + 0.122, y0 = 0.576 + i * 0.008, y1 = y0 + 0.062;
        flanc(-1, [[d0, y0], [d1, y0], [d1 + 0.010, y1], [d0 + 0.010, y1]], M.CHROME, CHROME);
        flanc(-1, [[d0 + 0.014, y0 + 0.011], [d1 - 0.012, y0 + 0.011], [d1 - 0.006, y1 - 0.011], [d0 + 0.020, y1 - 0.011]], M.PLASTIQUE, 0x050608);
      }
      // Bas de caisse sculpté et répétiteur latéral discret.
      flanc(-1, [[1.380, 0.020], [3.500, 0.020], [3.440, 0.168], [2.460, 0.188], [1.440, 0.162]], M.PEINTURE, sombre(caisse, 0.65));
      flanc(-1, [[1.400, 0.020], [3.480, 0.020], [3.460, 0.085], [1.420, 0.085]], M.LAQUE, GRIS_NOIR);
      flanc(-1, [[1.640, 0.478], [1.715, 0.478], [1.715, 0.498], [1.640, 0.498]], M.CHROME, ALU_SAT);

      // Arrière : grands feux triangulaires enveloppants, contour rouge vif et cœur blanc/argent bien lisible.
      const fin: Pt[] = rect(-0.10, 0.58, 0.52, 1.05);
      zone(1, { face: [[0.38, 0.840], [0.56, 0.700], [0.81, 0.692], [0.92, 0.768], [0.88, 0.858], [0.52, 0.870]], cote: fin }, M.FEU, VIF);
      zone(1, { face: [[0.47, 0.822], [0.59, 0.732], [0.79, 0.728], [0.86, 0.778], [0.82, 0.834], [0.52, 0.842]], cote: fin }, M.PHARE, 0xe8eef5);
      zone(1, { face: [[0.61, 0.808], [0.68, 0.762], [0.77, 0.762], [0.79, 0.796], [0.73, 0.812], [0.62, 0.812]], cote: fin }, M.CHROME, 0xc8d0dc);
      // Baguette chromée fine traversant le coffre au-dessus de la plaque.
      filetFace(o, 1, [[0, 0.842], [0.40, 0.842]], 0.017, CHROME);
      zone(1, { face: rect(-0.08, 0.39, 0.862, 0.872) }, M.PEINTURE, sombre(caisse, 0.60));

      // Diffuseur arrière noir sobre encadrant deux grandes sorties ovales écartées.
      zone(1, { face: [[-0.10, 0.05], [0.92, 0.05], [0.92, 0.355], [0.76, 0.425], [0.42, 0.415], [-0.10, 0.395]], cote: [[-0.10, 0], [0.52, 0], [0.34, 0.41], [-0.10, 0.43]] }, M.LAQUE, GRIS_NOIR);
      zone(1, { face: [[-0.10, 0.06], [0.44, 0.06], [0.40, 0.34], [-0.10, 0.34]] }, M.PLASTIQUE, 0x101216);
      zone(1, { face: rect(0.58, 0.79, 0.455, 0.474) }, M.FEU, 0xa3121c);
      cr.plaque(1, 0.725, 0.25, 0.052, P.PC_AR);
    },
    pieces: (o) => {
      // Lèvre de coffre fine plaquée à fleur de malle et deux grandes sorties ovales chromées.
      o.visiere(4.62, 4.81, 0.004, 0.011, 0.68, M.LAQUE, 0x161920, 14, 0.05);
      o.sortie(0.590, 0.282, 0.056, 0.046, 1.48);
    },
  },
  sirio_v6: {
    // Supercar moteur central très lisse, portes en élytre, pas d'aileron fixe (4.669 × 1.965 × 1.224, emp 2.700, essieu Av d=1.004, essieu Ar d=3.704)
    archesPleines: true, sansAntenne: true, sansPoignee: true, pli: 0.010,
    creux: [[2.22, 0.44, 0.62, 0.14, 0.024]],
    bouclier: [[0.48, 0.42], [0.54, 0.58]],
    profil: [
      [0.000, 0.365], [0.055, 0.465, 0.03], [0.230, 0.585, 0.10], [0.600, 0.705, 0.20], [1.060, 0.790, 0.22],
      [1.460, 0.855, 0.05], [1.860, 1.070, 0.18], [2.220, 1.198, 0.22], [2.560, 1.224, 0.32], [2.980, 1.160, 0.28],
      [3.500, 1.010, 0.24], [4.060, 0.935, 0.18], [4.490, 0.915, 0.06], [4.669, 0.755],
    ],
    ceinture: [
      [0.000, 0.395], [0.240, 0.575, 0.10], [0.620, 0.705, 0.20], [1.040, 0.768, 0.26], [1.560, 0.755, 0.26],
      [2.180, 0.785, 0.32], [2.780, 0.840, 0.30], [3.320, 0.900, 0.26], [3.860, 0.915, 0.22], [4.380, 0.890, 0.16],
      [4.669, 0.740],
    ],
    vitres: [
      [1.560, 0.795], [1.900, 1.005], [2.220, 1.125], [2.540, 1.148], [2.800, 1.105],
      [2.940, 0.990], [2.880, 0.870], [2.240, 0.802],
    ],
    montants: [[2.580, 2.540, 0.022]], porte: 2.800,
    lunette: { dessus: [[-0.100, 1.560], [0.460, 1.520], [0.480, 0.960], [0.360, 0.560], [-0.100, 0.500]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur;
      // Bouche ovale basse et large en carbone + deux prises latérales triangulaires prolongées sur la lame.
      const coin: Pt[] = [[-0.10, 0.04], [0.48, 0.04], [0.22, 0.48], [-0.10, 0.48]];
      zone(-1, { face: demiOvale(0.56, 0.225, 0.108, 16), cote: coin }, M.LAQUE, CARBONE);
      zone(-1, { face: demiOvale(0.525, 0.225, 0.090, 16), cote: coin }, M.PLASTIQUE, 0x050608);
      cr.patch(-1, 0, 0.50, 0.220, 0.232, 0.008, M.LAQUE, 0x353942, P.PC_AV, 4, 1);
      zone(-1, { face: [[0.58, 0.100], [0.90, 0.115], [0.95, 0.290], [0.72, 0.300], [0.59, 0.205]], cote: [[-0.10, 0.05], [0.46, 0.05], [0.40, 0.38], [-0.10, 0.38]] }, M.PLASTIQUE, NOIR);
      zone(-1, { cote: [[-0.10, 0.02], [0.60, 0.02], [0.60, 0.105], [-0.10, 0.102]] }, M.LAQUE, CARBONE);
      // Optiques avant en goutte verticale-oblique effilée posées sur les ailes.
      const coteAv: Pt[] = rect(-0.02, 0.74, 0.44, 0.82);
      zone(-1, { face: [[0.56, 0.525], [0.69, 0.478], [0.85, 0.555], [0.90, 0.690], [0.81, 0.722], [0.65, 0.635]], cote: coteAv }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.60, 0.538], [0.70, 0.498], [0.83, 0.570], [0.87, 0.678], [0.79, 0.696], [0.66, 0.618]], cote: coteAv }, M.CHROME, 0x454c57);
      for (const [x, y] of [[0.690, 0.565], [0.785, 0.625]] as const) {
        zone(-1, { face: rect(x - 0.045, x + 0.045, y - 0.036, y + 0.036), cote: coteAv }, M.PHARE, BLANC);
      }
      trait(-1, [[0.650, 0.522], [0.785, 0.598], [0.850, 0.676]], 0.022, M.PHARE, BLANC, coteAv);
      trait(-1, [[0.720, 0.512], [0.842, 0.592]], 0.018, M.PHARE, BLANC, coteAv);
      zone(-1, { face: [[0.78, 0.672], [0.86, 0.684], [0.85, 0.700], [0.77, 0.688]], cote: coteAv }, M.CLIGNO, ORANGE);
      cr.plaque(-1, 0.165, 0.21, 0.036, P.PC_AV);

      // Deux ouïes d'extraction creusées dans le capot avant.
      zone(-1, { dessus: [[0.23, 0.50], [0.39, 0.52], [0.43, 0.96], [0.27, 0.92]] }, M.LAQUE, CARBONE);
      zone(-1, { dessus: [[0.26, 0.54], [0.365, 0.558], [0.395, 0.92], [0.295, 0.89]] }, M.PLASTIQUE, 0x050608);

      // Pavillon et montants noirs laqués contrastant avec la carrosserie claire.
      zone(-1, { dessus: [[-0.10, 1.82], [0.66, 1.80], [0.68, 3.04], [-0.10, 3.06]] }, M.LAQUE, NOIR);

      // Flanc très lisse + grand bas de caisse carbone noir remontant en pointe devant la roue arrière.
      flanc(-1, [[1.400, 0.020], [3.340, 0.020], [3.300, 0.295], [2.980, 0.375], [2.420, 0.200], [1.460, 0.175]], M.LAQUE, CARBONE);
      flanc(-1, [[2.940, 0.180], [3.260, 0.195], [3.240, 0.345], [3.000, 0.305]], M.PLASTIQUE, 0x050608);
      // Découpe bien lisible des portes en élytre + fine poignée encastrée sombre.
      filetFlanc(o, [[1.480, 0.185], [1.480, 0.545], [1.625, 0.785]], 0.014, sombre(caisse, 0.26));
      filetFlanc(o, [[1.480, 0.185], [2.420, 0.205], [2.785, 0.445], [2.805, 0.835]], 0.012, sombre(caisse, 0.30));
      flanc(-1, [[2.420, 0.618], [2.585, 0.618], [2.585, 0.650], [2.420, 0.650]], M.LAQUE, 0x2f333b);
      // Petit badge latéral fin derrière l'arche avant.
      filetFlanc(o, [[1.420, 0.485], [1.780, 0.488]], 0.013, 0x20232a);
      // Prise d'air d'épaule arrière triangulaire en croissant noir derrière la custode.
      flanc(-1, [[2.940, 0.785], [3.220, 0.825], [3.460, 0.905], [3.160, 0.918], [2.950, 0.855]], M.PLASTIQUE, NOIR);

      // Capot moteur arrière sombre vitré à lames.
      zone(1, { dessus: [[-0.100, 1.660], [0.540, 1.620], [0.550, 0.940], [0.410, 0.520], [-0.100, 0.470]] }, M.LAQUE, NOIR);
      for (const d of [0.68, 0.88, 1.08, 1.28]) zone(1, { dessus: [[-0.10, d], [0.32, d], [0.32, d + 0.024], [-0.10, d + 0.024]] }, M.PLASTIQUE, 0x262a32);

      // Arrière : feux horizontaux fumés fins en lame triangulaire plate, sans bandeau central.
      const fin: Pt[] = rect(-0.10, 0.54, 0.52, 1.04);
      zone(1, { face: [[0.32, 0.665], [0.91, 0.652], [0.93, 0.750], [0.34, 0.760]], cote: fin }, M.LAQUE, 0x101216);
      zone(1, { face: [[0.35, 0.680], [0.89, 0.670], [0.90, 0.738], [0.37, 0.746]], cote: fin }, M.FEU, GRENAT);
      trait(1, [[0.38, 0.716], [0.88, 0.708]], 0.017, M.FEU, VIF, fin);
      trait(1, [[0.42, 0.688], [0.76, 0.682]], 0.009, M.PHARE, 0xdfe4ea, fin);
      // Catadioptres fins sous les feux et trapèze carbone encadrant la plaque.
      zone(1, { face: rect(0.49, 0.74, 0.568, 0.586) }, M.FEU, 0xa3121c);
      zone(1, { face: [[-0.10, 0.36], [0.46, 0.36], [0.38, 0.61], [-0.10, 0.61]] }, M.LAQUE, CARBONE);
      // Grand diffuseur carbone à ailettes verticales et grilles latérales.
      zone(1, { face: [[-0.10, 0.05], [0.94, 0.05], [0.94, 0.385], [0.74, 0.495], [0.42, 0.465], [-0.10, 0.460]], cote: [[-0.10, 0], [0.54, 0], [0.38, 0.48], [-0.10, 0.50]] }, M.LAQUE, CARBONE);
      zone(1, { face: [[0.46, 0.195], [0.84, 0.215], [0.86, 0.375], [0.44, 0.365]] }, M.PLASTIQUE, 0x050608);
      for (const x of [0.12, 0.28, 0.44, 0.60]) zone(1, { face: rect(x - 0.011, x + 0.011, 0.05, 0.31) }, M.LAQUE, 0x353a42);
      cr.plaque(1, 0.520, 0.24, 0.050, P.PC_AR);
    },
    pieces: (o) => {
      // Deux grandes sorties rondes en position haute et rapprochée, aucun aileron fixe.
      o.sortie(0.285, 0.355, 0.056, 0.046);
    },
  },
};
