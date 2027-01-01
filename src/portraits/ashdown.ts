// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits Ashdown : sportif 2 places à capot ajouré, becquet et 4 sorties (bramwell_s), et grand coupé 2+2 à interminable capot et feux arrière fins séparés (belgrave). */
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { BLANC, CHROME, GRENAT, GRIS_NOIR, NOIR, VIF } from "./teintes.ts";

const rect = (a0: number, a1: number, b0: number, b1: number): Pt[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
const sombre = (coul: number, k: number) => new THREE.Color(coul).multiplyScalar(k).getHex();
const ORANGE = 0xe8780e, ALU_SAT = 0xb8bec8;

export const ASHDOWN: Record<string, Portrait> = {
  bramwell_s: {
    // Coupé sportif deux places : nez bas et large calandre à lamelles, grands phares matrix, ouïes de capot centrales, becquet arrière pleine largeur, quatre sorties rondes horizontales.
    archesPleines: true, sansAntenne: true, pli: 0.014,
    creux: [[2.15, 0.44, 0.62, 0.12, 0.032]],
    bouclier: [[0.50, 0.44], [0.56, 0.60]],
    profil: [
      [0.000, 0.440], [0.045, 0.550, 0.03], [0.220, 0.680, 0.10], [0.560, 0.800, 0.20], [0.960, 0.860, 0.22],
      [1.530, 0.880, 0.05], [1.900, 1.070, 0.18], [2.270, 1.245, 0.18], [2.580, 1.275, 0.30], [3.075, 1.220, 0.28],
      [3.560, 1.040, 0.24], [4.035, 0.935, 0.14], [4.380, 0.955, 0.05], [4.495, 0.770],
    ],
    ceinture: [
      [0.000, 0.480], [0.240, 0.680, 0.10], [0.580, 0.790, 0.20], [0.950, 0.835, 0.25], [1.560, 0.840, 0.28],
      [2.180, 0.860, 0.30], [2.750, 0.895, 0.30], [3.200, 0.945, 0.28], [3.650, 0.955, 0.25], [4.100, 0.920, 0.20],
      [4.420, 0.910, 0.05], [4.495, 0.760],
    ],
    vitres: [
      [1.680, 0.875], [1.960, 1.030], [2.240, 1.155], [2.560, 1.185], [2.900, 1.155],
      [3.180, 1.075], [3.340, 0.995], [3.200, 0.962], [2.780, 0.912], [2.160, 0.875],
    ],
    montants: [[2.940, 3.000, 0.020]], porte: 2.980,
    lunette: { dessus: [[-0.100, 1.420], [0.490, 1.370], [0.510, 0.860], [0.390, 0.560], [-0.100, 0.500]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur;
      // Optiques Matrix LED larges en goutte (bien plus présentes que sur sterling) : 3 blocs + bandeau DRL.
      const coteAv: Pt[] = rect(-0.02, 0.64, 0.52, 0.86);
      zone(-1, { face: [[0.56, 0.595], [0.64, 0.560], [0.81, 0.575], [0.95, 0.645], [0.95, 0.725], [0.86, 0.755], [0.66, 0.725], [0.56, 0.665]], cote: coteAv }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.60, 0.610], [0.66, 0.585], [0.81, 0.598], [0.92, 0.658], [0.90, 0.720], [0.68, 0.700]], cote: coteAv }, M.CHROME, 0x454c57);
      for (const [x, y] of [[0.675, 0.642], [0.765, 0.654], [0.855, 0.676]] as const) {
        zone(-1, { face: rect(x - 0.033, x + 0.033, y - 0.027, y + 0.027), cote: coteAv }, M.PHARE, BLANC);
      }
      trait(-1, [[0.585, 0.655], [0.655, 0.588], [0.825, 0.598], [0.925, 0.658]], 0.019, M.PHARE, BLANC, coteAv);
      zone(-1, { face: [[0.81, 0.704], [0.92, 0.710], [0.91, 0.726], [0.81, 0.720]], cote: coteAv }, M.CLIGNO, ORANGE);

      // Large calandre trapézoïdale-arquée 2025 (+30 % d'air) à entourage noir et 5 lamelles horizontales titane (en patch pour préserver le budget triangles).
      const coin: Pt[] = [[-0.10, 0.04], [0.44, 0.04], [0.18, 0.52], [-0.10, 0.52]];
      zone(-1, { face: [[-0.10, 0.135], [0.72, 0.135], [0.77, 0.210], [0.66, 0.380], [0.50, 0.490], [-0.10, 0.498]], cote: coin }, M.LAQUE, NOIR);
      zone(-1, { face: [[-0.10, 0.160], [0.68, 0.160], [0.72, 0.215], [0.62, 0.365], [0.47, 0.462], [-0.10, 0.470]], cote: coin }, M.PLASTIQUE, 0x050608);
      for (const [y, hw] of [[0.205, 0.65], [0.260, 0.62], [0.315, 0.58], [0.370, 0.52], [0.425, 0.43]] as const) {
        cr.patch(-1, 0, hw, y - 0.005, y + 0.005, 0.010, M.CHROME, 0x9098a3, P.PC_AV, 6, 1);
      }
      // Écopes latérales verticales agressives aux angles du bouclier.
      zone(-1, { face: [[0.78, 0.175], [0.95, 0.195], [0.96, 0.445], [0.81, 0.440], [0.79, 0.295]], cote: [[-0.10, 0.10], [0.46, 0.10], [0.40, 0.48], [-0.10, 0.48]] }, M.PLASTIQUE, NOIR);
      cr.patch(-1, 0.80, 0.92, 0.300, 0.312, 0.008, M.LAQUE, 0x383e48, P.PC_AV, 3, 1);
      // Lame avant noire laquée et fin liseré rouge « S ».
      zone(-1, { cote: [[-0.10, 0.02], [0.54, 0.02], [0.54, 0.145], [-0.10, 0.138]] }, M.LAQUE, NOIR);
      cr.patch(-1, 0, 0.86, 0.114, 0.123, 0.009, M.FEU, 0xb81d26, P.PC_AV, 8, 1);
      cr.plaque(-1, 0.285, 0.25, 0.050, P.PC_AV);

      // Ligne d'ouverture du capot-coquille.
      zone(-1, { dessus: [[0.34, 0.38], [0.352, 0.38], [0.64, 1.46], [0.628, 1.46]] }, M.PEINTURE, sombre(caisse, 0.66));

      // Ouïe d'aile avant noire avec strake horizontal titane filant vers la portière.
      flanc(-1, [[1.250, 0.565], [1.440, 0.560], [1.560, 0.645], [1.520, 0.720], [1.260, 0.695]], M.PLASTIQUE, NOIR);
      flanc(-1, [[1.285, 0.622], [1.960, 0.650], [1.960, 0.674], [1.280, 0.648]], M.CHROME, ALU_SAT);
      flanc(-1, [[1.250, 0.020], [3.220, 0.020], [3.160, 0.210], [2.520, 0.265], [1.540, 0.215], [1.260, 0.165]], M.LAQUE, GRIS_NOIR);
      flanc(-1, [[1.310, 0.090], [3.110, 0.105], [3.110, 0.118], [1.310, 0.103]], M.FEU, 0xb81d26);
      flanc(-1, [[0.350, 0.525], [0.440, 0.540], [0.440, 0.558], [0.355, 0.544]], M.CLIGNO, ORANGE);

      // Arrière : bandeau lumineux LED sculpté fin sur fond fumé noir suivant la lèvre du ducktail.
      const fin: Pt[] = rect(-0.10, 0.50, 0.52, 1.05);
      const fil: Pt[] = [[-0.10, 0.892], [0.38, 0.888], [0.54, 0.848], [0.68, 0.785], [0.85, 0.772], [1.02, 0.788]];
      trait(1, fil, 0.056, M.LAQUE, GRIS_NOIR, fin);
      zone(1, { face: [[0.54, 0.798], [0.66, 0.742], [0.86, 0.734], [1.02, 0.758], [1.02, 0.808], [0.84, 0.808], [0.66, 0.830]], cote: fin }, M.FEU, GRENAT);
      trait(1, fil, 0.020, M.FEU, VIF, fin);
      zone(1, { face: [[0.62, 0.742], [0.78, 0.740], [0.78, 0.756], [0.62, 0.758]], cote: fin }, M.CLIGNO, ORANGE);

      // Grand diffuseur noir laqué sculpté à ailettes verticales entourant les 4 sorties rondes.
      zone(1, { face: [[-0.10, 0.05], [1.02, 0.05], [1.02, 0.340], [0.82, 0.445], [0.44, 0.455], [-0.10, 0.440]], cote: [[-0.10, 0], [0.56, 0], [0.34, 0.46], [-0.10, 0.48]] }, M.LAQUE, GRIS_NOIR);
      zone(1, { face: [[0.46, 0.215], [0.77, 0.215], [0.79, 0.360], [0.44, 0.360]] }, M.PLASTIQUE, 0x050608);
      for (const x of [0.10, 0.24, 0.38]) zone(1, { face: rect(x - 0.012, x + 0.012, 0.05, 0.29) }, M.LAQUE, 0x3b414a);
      zone(1, { face: rect(0.68, 0.86, 0.465, 0.484) }, M.FEU, 0xa3121c);
      cr.plaque(1, 0.595, 0.26, 0.054, P.PC_AR);
    },
    pieces: (o) => {
      // Deux grandes ouïes d'extraction en relief fin noir laqué (« bonnet blades »), ancrées dans le capot pour être bien lisibles en 3/4 avant.
      const { so, c, carene } = o.ca, p = new THREE.Vector3();
      const S = (x: number, d: number, dy: number) => { carene.surDessus(c.zAv + d, Math.abs(x), p); return [x, p.y + dy, c.zAv + d, 0, 1, 0, 0, 0, 0]; };
      const quad = (x0: number, x1: number, d0: number, d1: number, dy: number, mat: number, coul: number, n = 4) => {
        for (const s of [-1, 1]) {
          for (let i = 0; i < n; i++) {
            const u0 = i / n, u1 = (i + 1) / n, a0 = d0 + (d1 - d0) * u0, a1 = d0 + (d1 - d0) * u1;
            const P0 = S(s * x0, a0, dy), P1 = S(s * x1, a0, dy), P2 = S(s * x1, a1, dy), P3 = S(s * x0, a1, dy);
            if (s > 0) { so.facette(P0, P3, P2, mat, coul); so.facette(P0, P2, P1, mat, coul); }
            else { so.facette(P0, P1, P2, mat, coul); so.facette(P0, P2, P3, mat, coul); }
          }
          // Jupes latérales ancrées de 4 mm dans la tôle pour zéro jour et zéro pièce flottante.
          const sk = (xa: number, da: number, xb: number, db: number) => {
            const T0 = S(s * xa, da, dy), T1 = S(s * xb, db, dy), B0 = S(s * xa, da, -0.004), B1 = S(s * xb, db, -0.004);
            so.facette(T0, B0, B1, mat, coul); so.facette(T0, B1, T1, mat, coul);
          };
          sk(x0, d0, x1, d0); sk(x1, d0, x1, d1); sk(x1, d1, x0, d1); sk(x0, d1, x0, d0);
        }
      };
      quad(0.125, 0.375, 0.62, 1.18, 0.009, M.LAQUE, NOIR, 5);
      for (const dd of [0.74, 0.90, 1.06]) quad(0.145, 0.355, dd, dd + 0.042, 0.013, M.PLASTIQUE, 0x3a404a, 2);
      // Becquet de malle pleine largeur relevé en noir laqué, ancré sur le profil du ducktail.
      o.visiere(4.18, 4.46, 0.048, 0.024, 0.82, M.LAQUE, NOIR, 16, 0.08);
      // Quatre sorties rondes horizontales (2 par côté) confirmées sur les photos de la Vantage S de série.
      o.sortie(0.545, 0.285, 0.044, 0.046);
      o.sortie(0.675, 0.285, 0.044, 0.046);
    },
  },
  belgrave: {
    // Grand coupé 2+2 : plus long, capot interminable, immense calandre chromée 6 lamelles, jonc de vitres chromé, feux arrière fins séparés, deux grandes sorties ovales, pas de becquet fixe.
    archesPleines: true, sansAntenne: true, jonc: CHROME, pli: 0.012,
    creux: [[2.38, 0.45, 0.72, 0.11, 0.024]],
    bouclier: [[0.52, 0.45], [0.56, 0.58]],
    profil: [
      [0.000, 0.450], [0.050, 0.560, 0.03], [0.240, 0.690, 0.10], [0.600, 0.800, 0.22], [1.080, 0.860, 0.25],
      [1.702, 0.881, 0.05], [2.080, 1.070, 0.18], [2.462, 1.260, 0.18], [2.850, 1.295, 0.30], [3.387, 1.245, 0.28],
      [3.860, 1.060, 0.24], [4.367, 0.945, 0.14], [4.640, 0.925, 0.05], [4.725, 0.760],
    ],
    ceinture: [
      [0.000, 0.490], [0.260, 0.690, 0.10], [0.620, 0.790, 0.22], [1.080, 0.835, 0.28], [1.740, 0.830, 0.28],
      [2.420, 0.850, 0.30], [3.020, 0.885, 0.30], [3.480, 0.935, 0.28], [3.950, 0.945, 0.25], [4.380, 0.915, 0.20],
      [4.650, 0.895, 0.05], [4.725, 0.750],
    ],
    vitres: [
      [1.860, 0.865], [2.140, 1.030], [2.440, 1.170], [2.800, 1.205], [3.180, 1.180],
      [3.480, 1.100], [3.640, 1.005], [3.500, 0.960], [3.080, 0.910], [2.420, 0.868],
    ],
    montants: [[3.040, 3.090, 0.020]], porte: 3.120,
    lunette: { dessus: [[-0.100, 1.480], [0.500, 1.430], [0.520, 0.880], [0.390, 0.560], [-0.100, 0.490]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur;
      // Optiques effilées 6 blocs LED (2x3) + sourcil lumineux blanc.
      const coteAv: Pt[] = rect(-0.02, 0.66, 0.54, 0.88);
      zone(-1, { face: [[0.56, 0.630], [0.64, 0.595], [0.83, 0.625], [0.95, 0.695], [0.93, 0.745], [0.78, 0.755], [0.62, 0.705]], cote: coteAv }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.61, 0.638], [0.67, 0.615], [0.82, 0.642], [0.91, 0.698], [0.89, 0.730], [0.66, 0.695]], cote: coteAv }, M.PHARE, 0x4b535e);
      for (const [x, y] of [[0.665, 0.652], [0.745, 0.668], [0.825, 0.688], [0.680, 0.684], [0.760, 0.700], [0.840, 0.716]] as const) {
        zone(-1, { face: rect(x - 0.017, x + 0.017, y - 0.012, y + 0.012), cote: coteAv }, M.PHARE, BLANC);
      }
      trait(-1, [[0.585, 0.665], [0.650, 0.606], [0.835, 0.635], [0.920, 0.695]], 0.011, M.PHARE, BLANC, coteAv);
      zone(-1, { face: [[0.82, 0.722], [0.92, 0.732], [0.91, 0.744], [0.82, 0.734]], cote: coteAv }, M.CLIGNO, ORANGE);

      // Immense calandre emblématique à entourage satiné et 6 lamelles horizontales chromées (en patch pour préserver le budget triangles).
      const coin: Pt[] = [[-0.10, 0.05], [0.46, 0.05], [0.18, 0.54], [-0.10, 0.54]];
      zone(-1, { face: [[-0.10, 0.140], [0.64, 0.140], [0.70, 0.220], [0.60, 0.400], [0.44, 0.505], [-0.10, 0.515]], cote: coin }, M.CHROME, ALU_SAT);
      zone(-1, { face: [[-0.10, 0.160], [0.61, 0.160], [0.665, 0.225], [0.57, 0.390], [0.42, 0.485], [-0.10, 0.495]], cote: coin }, M.PLASTIQUE, 0x050608);
      for (const [y, hw] of [[0.198, 0.60], [0.246, 0.61], [0.294, 0.59], [0.342, 0.56], [0.390, 0.50], [0.438, 0.43]] as const) {
        cr.patch(-1, 0, hw, y - 0.004, y + 0.004, 0.010, M.CHROME, CHROME, P.PC_AV, 6, 1);
      }
      // Fines prises d'air verticales latérales et lame inférieure sobre.
      zone(-1, { face: [[0.78, 0.195], [0.93, 0.215], [0.94, 0.435], [0.81, 0.425]], cote: [[-0.10, 0.10], [0.48, 0.10], [0.40, 0.48], [-0.10, 0.48]] }, M.PLASTIQUE, NOIR);
      zone(-1, { cote: [[-0.10, 0.02], [0.54, 0.02], [0.54, 0.142], [-0.10, 0.135]] }, M.LAQUE, NOIR);
      cr.plaque(-1, 0.295, 0.26, 0.052, P.PC_AV);

      // Fines ouïes d'extraction élancées sur l'interminable capot-coquille.
      zone(-1, { dessus: [[0.24, 0.78], [0.35, 0.80], [0.32, 1.24], [0.22, 1.22]] }, M.LAQUE, GRIS_NOIR);
      zone(-1, { dessus: [[0.34, 0.40], [0.352, 0.40], [0.68, 1.62], [0.668, 1.62]] }, M.PEINTURE, sombre(caisse, 0.68));

      // Longue écope d'aile latérale avec élégant strake chromé horizontal.
      flanc(-1, [[1.380, 0.575], [1.580, 0.580], [1.670, 0.640], [1.620, 0.695], [1.390, 0.675]], M.PLASTIQUE, NOIR);
      flanc(-1, [[1.410, 0.625], [2.180, 0.648], [2.180, 0.668], [1.405, 0.645]], M.CHROME, CHROME);
      flanc(-1, [[1.380, 0.020], [3.380, 0.020], [3.330, 0.165], [2.620, 0.195], [1.650, 0.165], [1.390, 0.140]], M.LAQUE, GRIS_NOIR);
      flanc(-1, [[0.380, 0.535], [0.470, 0.550], [0.470, 0.568], [0.385, 0.554]], M.CLIGNO, ORANGE);

      // Arrière : feux arrière FINS SÉPARÉS en C/lame (centre de malle laissé en tôle peinte propre, sans bandeau continu).
      const fin: Pt[] = rect(-0.10, 0.50, 0.52, 1.05);
      const cFeu: Pt[] = [[0.47, 0.822], [0.64, 0.806], [0.87, 0.788], [0.95, 0.818], [0.88, 0.858], [0.66, 0.862], [0.47, 0.852]];
      zone(1, { face: cFeu, cote: fin }, M.LAQUE, GRIS_NOIR);
      zone(1, { face: [[0.49, 0.828], [0.87, 0.798], [0.93, 0.820], [0.87, 0.848], [0.49, 0.844]], cote: fin }, M.FEU, GRENAT);
      trait(1, [[0.50, 0.836], [0.85, 0.806], [0.92, 0.822], [0.86, 0.844], [0.56, 0.844]], 0.015, M.FEU, VIF, fin);
      zone(1, { face: [[0.66, 0.804], [0.81, 0.792], [0.81, 0.804], [0.66, 0.816]], cote: fin }, M.CLIGNO, ORANGE);
      // Fine découpe de coffre centrale.
      zone(1, { face: rect(-0.08, 0.44, 0.855, 0.865) }, M.PEINTURE, sombre(caisse, 0.62));

      // Diffuseur noir sobre et élégant encadrant deux grandes sorties ovales.
      zone(1, { face: [[-0.10, 0.05], [1.02, 0.05], [1.02, 0.300], [0.84, 0.415], [0.44, 0.425], [-0.10, 0.410]], cote: [[-0.10, 0], [0.56, 0], [0.34, 0.42], [-0.10, 0.44]] }, M.LAQUE, GRIS_NOIR);
      for (const x of [0.14, 0.32]) zone(1, { face: rect(x - 0.011, x + 0.011, 0.05, 0.25) }, M.LAQUE, 0x3b414a);
      zone(1, { face: rect(0.68, 0.86, 0.435, 0.452) }, M.FEU, 0xa3121c);
      cr.plaque(1, 0.590, 0.26, 0.054, P.PC_AR);
    },
    pieces: (o) => {
      // Deux grandes sorties ovales (une par côté), malle lisse sans becquet fixe.
      o.sortie(0.610, 0.295, 0.054, 0.046, 1.25);
    },
  },
};
