// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import * as THREE from "three";
import { Bouche } from "../flammes.ts";
/** Portraits des coupés : voir le mode d'emploi en tête d'autoPortraits.ts. */
import { M, N, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { CHROME, BLANC, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

/** Disque en facettes, pour les vues de côté. */
const cercle = (a: number, b: number, r: number, n = 12): Pt[] => Array.from({ length: n }, (_, i) => [a + r * Math.cos((i * 2 * Math.PI) / n), b + r * Math.sin((i * 2 * Math.PI) / n)] as Pt);

/** Optique ovale dressée des 911 récentes : cercle sombre, verre uni, quatre points discrets. Partagée par gt3rs et endurance. */
export function optique992(o: Outils) {
  const { rond } = o, cote: Pt[] = [[-0.1, 0.4], [1.0, 0.4], [1.0, 1.05], [-0.1, 1.05]];
  rond(-1, 0.690, 0.690, 0.122, 0.116, M.LAQUE, 0x2a2e35, 20, cote); rond(-1, 0.690, 0.690, 0.109, 0.104, M.PHARE, 0xaab3bd, 20, cote);
  rond(-1, 0.690, 0.690, 0.085, 0.081, M.PHARE, 0x929ca7, 16, cote);
  for (const [x, y] of [[-0.032, -0.030], [0.032, -0.030], [-0.032, 0.030], [0.032, 0.030]] as const) rond(-1, 0.690 + x, 0.690 + y, 0.013, 0.014, M.PHARE, 0xe4e9ee, 8, cote);
}

export const COUPES: Record<string, Portrait> = {
  kitsune_370: {
    // Capot long et bombé, pare-brise très couché, pavillon qui file jusqu'à la malle, vitre en pointe de flèche.
    profil: [[0, 0.60], [0.08, 0.665, 0.04], [0.24, 0.775, 0.1], [0.60, 0.892, 0.2], [1.05, 0.943, 0.3], [1.43, 0.958, 0.05], [2.05, 1.265, 0.24], [2.32, 1.315, 0.3], [2.87, 1.242, 0.3], [3.45, 1.100, 0.3], [3.80, 1.015, 0.08], [4.02, 0.945, 0.06], [4.25, 0.80]],
    ceinture: [[0, 0.62], [0.30, 0.80, 0.2], [0.83, 0.90, 0.3], [1.55, 0.922, 0.4], [2.62, 0.914, 0.25], [3.05, 0.985, 0.25], [3.38, 1.028, 0.25], [3.75, 0.985, 0.25], [4.25, 0.80]],
    vitres: [[1.72, 0.934], [2.14, 1.226], [2.22, 1.242], [2.40, 1.236], [2.76, 1.178], [3.09, 1.092], [3.105, 1.075], [3.06, 1.030], [2.98, 0.990], [2.86, 0.956], [2.70, 0.928]],
    montants: [[2.78, 2.80, 0.07]], porte: 2.82, sansPoignee: true,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      // Optiques en boomerang : pointe haute sur l'aile, ergot vers l'arrière au milieu.
      const cote: Pt[] = [[0.76, 0.888], [0.50, 0.892], [0.28, 0.830], [0.06, 0.715], [0.05, 0.605], [0.26, 0.632], [0.51, 0.700], [0.43, 0.752], [0.58, 0.808]], face: Pt[] = [[0.53, 0.55], [0.70, 0.95], [1.1, 0.95], [1.1, 0.55]];
      zone(-1, { face, cote }, M.PHARE, 0x9aa4af);
      // Fond noir en chevron ; projecteur bas, petit rappel dans la pointe haute, clignotant dans l'ergot.
      zone(-1, { face, cote: [[0.10, 0.632], [0.25, 0.650], [0.40, 0.696], [0.355, 0.752], [0.50, 0.818], [0.47, 0.848], [0.29, 0.800], [0.10, 0.705]] }, M.LAQUE, 0x1f2329);
      rond(-1, 0.680, 0.690, 0.034, 0.032, M.PHARE, BLANC, 12, [[0, 0.55], [0.5, 0.55], [0.5, 0.9], [0, 0.9]]);
      zone(-1, { face, cote: [[0.33, 0.775], [0.37, 0.768], [0.45, 0.808], [0.42, 0.822]] }, M.PHARE, BLANC);
      zone(-1, { face, cote: [[0.40, 0.674], [0.49, 0.700], [0.43, 0.738], [0.395, 0.722]] }, M.CLIGNO, 0);
      // Large bouche basse et ses deux crocs, lèvre noire.
      zone(-1, { face: [[-0.1, 0.275], [0.46, 0.275], [0.545, 0.385], [0.52, 0.460], [-0.1, 0.475]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.315, 0.355, 0.395]) trait(-1, [[-0.1, y], [0.36, y]], 0.007, M.LAQUE, 0x343941);
      zone(-1, { face: [[0.345, 0.285], [0.375, 0.285], [0.435, 0.445], [0.395, 0.445]] }, M.CHROME, 0x8b929c);
      zone(-1, { face: [[-0.1, 0.1], [0.80, 0.1], [0.86, 0.195], [-0.1, 0.215]] }, M.PLASTIQUE, GRIS_NOIR);
      cr.plaque(-1, 0.525, 0.26, 0.056, P.PC_AV);
      // Feux arrière en boomerang, pointe couchée sur la hanche.
      const fF: Pt[] = [[0.66, 1.0], [0.475, 0.69], [1.1, 0.69], [1.1, 1.0]];
      const fC: Pt[] = [[0.62, 0.962], [0.40, 0.955], [0.12, 0.90], [-0.1, 0.80], [-0.1, 0.722], [0.31, 0.728], [0.385, 0.775], [0.37, 0.825]];
      zone(1, { face: fF, cote: fC }, M.FEU, ROUGE);
      zone(1, { face: [[0.655, 0.80], [0.685, 0.80], [0.755, 0.935], [0.715, 0.935]], cote: fC }, M.FEU, 0xe9c3c3);
      zone(1, { face: fF, cote: [[-0.1, 0.735], [0.27, 0.735], [0.31, 0.765], [-0.1, 0.765]] }, M.FEU, VIF);
      // Hayon : joint, niche de plaque, bouclier noir, feu de brouillard central.
      trait(1, [[-0.1, 0.785], [0.545, 0.785]], 0.007, M.PLASTIQUE, NOIR);
      zone(1, { face: [[-0.1, 0.44], [0.39, 0.44], [0.33, 0.655], [-0.1, 0.655]] }, M.LAQUE, 0x16181c);
      zone(1, { face: [[-0.1, 0.1], [0.72, 0.1], [0.60, 0.285], [0.36, 0.325], [-0.1, 0.325]] }, M.PLASTIQUE, GRIS_NOIR);
      zone(1, { face: [[-0.1, 0.215], [0.055, 0.215], [0.062, 0.30], [-0.1, 0.30]] }, M.FEU, 0xd01820);
      zone(1, { face: [[0.66, 0.770], [0.84, 0.770], [0.84, 0.792], [0.66, 0.792]], cote: [[-0.1, 0.6], [0.24, 0.6], [0.24, 1.0], [-0.1, 1.0]] }, M.CLIGNO, 0);
      cr.plaque(1, 0.545, 0.26, 0.056, P.PC_AR);
      // Poignée verticale chromée au bord de la porte, pastille d'aile.
      flanc(-1, [[2.655, 0.700], [2.775, 0.700], [2.800, 0.880], [2.745, 0.880]], M.CHROME, 0xc9ced5); flanc(-1, [[2.690, 0.735], [2.735, 0.735], [2.770, 0.865], [2.745, 0.865]], M.LAQUE, 0x30343b);
      flanc(-1, cercle(1.42, 0.635, 0.034), M.LAQUE, NOIR);
    },
    pieces: (o) => { o.visiere(3.88, 4.13, 0.012, 0.022, 0.60, M.PEINTURE, o.ca.couleur, 14, 0.06); o.sortie(0.47, 0.215, 0.052, 0.03); },
  },
  kitsune: {
    // Même cellule que la 370, capot plus long, nez haut et carré, malle en bec : pavillon noir souligné d'un jonc clair.
    profil: [[0, 0.655], [0.07, 0.715, 0.04], [0.28, 0.800, 0.12], [0.68, 0.895, 0.2], [1.12, 0.948, 0.3], [1.51, 0.962, 0.05], [2.13, 1.270, 0.24], [2.40, 1.32, 0.3], [2.95, 1.246, 0.3], [3.53, 1.100, 0.3], [3.92, 0.985, 0.08], [4.16, 0.928, 0.08], [4.38, 0.905]],
    ceinture: [[0, 0.66], [0.30, 0.82, 0.2], [0.91, 0.905, 0.3], [1.63, 0.925, 0.4], [2.78, 0.918, 0.3], [3.23, 0.985, 0.25], [3.63, 0.97, 0.3], [4.38, 0.86]],
    vitres: [[1.80, 0.936], [2.22, 1.226], [2.30, 1.240], [2.48, 1.234], [2.84, 1.176], [3.17, 1.092], [3.185, 1.075], [3.14, 1.030], [3.06, 0.990], [2.94, 0.956], [2.78, 0.928]],
    montants: [[2.86, 2.88, 0.055]], porte: 2.92, sansPoignee: true,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, caisse = o.ca.couleur;
      // Pavillon, montants et hayon noirs ; jonc satiné au-dessus des vitres, de la porte au hayon.
      zone(-1, { cote: [[1.77, 0.955], [2.24, 1.236], [2.50, 1.245], [3.97, 0.955], [3.97, 1.4], [1.77, 1.4]] }, M.LAQUE, NOIR);
      zone(-1, { dessus: [[-0.1, 3.40], [0.80, 3.40], [0.64, 4.05], [-0.1, 4.05]] }, M.LAQUE, NOIR);
      zone(-1, { dessus: [[-0.1, 3.20], [0.88, 3.20], [0.82, 3.80], [0.72, 4.10], [-0.1, 4.10]], cote: [[3.10, 1.010], [3.60, 0.978], [4.12, 0.930], [4.12, 1.4], [3.10, 1.4]] }, M.LAQUE, NOIR);
      zone(-1, { cote: [[2.30, 1.242], [2.50, 1.240], [3.60, 0.985], [3.60, 1.014], [3.05, 1.150], [2.50, 1.266]] }, M.CHROME, 0xb9c0c8);
      // Optiques en amande sur l'aile, deux arcs clairs.
      const face: Pt[] = [[0.56, 0.5], [0.66, 1.0], [1.1, 1.0], [1.1, 0.5]], cote: Pt[] = [[0.09, 0.715], [0.12, 0.665], [0.26, 0.650], [0.44, 0.690], [0.60, 0.765], [0.69, 0.832], [0.55, 0.842], [0.36, 0.812], [0.18, 0.760]];
      zone(-1, { face, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.60, 0.5], [0.70, 1.0], [1.1, 1.0], [1.1, 0.5]], cote: [[0.17, 0.735], [0.19, 0.690], [0.30, 0.680], [0.44, 0.720], [0.52, 0.790], [0.36, 0.790]] }, M.PHARE, 0x59616c);
      zone(-1, { face, cote: [[0.11, 0.712], [0.30, 0.790], [0.54, 0.834], [0.54, 0.820], [0.31, 0.774]] }, M.PHARE, BLANC);
      zone(-1, { face, cote: [[0.15, 0.676], [0.28, 0.664], [0.43, 0.700], [0.43, 0.712], [0.28, 0.679]] }, M.PHARE, BLANC);
      rond(-1, 0.735, 0.725, 0.036, 0.030, M.PHARE, BLANC, 12, [[0, 0.6], [0.5, 0.6], [0.5, 0.9], [0, 0.9]]);
      // Grande bouche rectangulaire : lamelles ovales en haut, vide en bas, lèvre caisse puis lame noire.
      zone(-1, { face: [[-0.1, 0.255], [0.575, 0.255], [0.635, 0.555], [-0.1, 0.570]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.535, 0.500, 0.465, 0.430]) for (const [a, b] of [[0.27, 0.42], [0.44, 0.59]] as const) zone(-1, { face: [[a, y - 0.004], [a + 0.012, y - 0.011], [b - 0.012, y - 0.011], [b, y - 0.004], [b, y + 0.004], [b - 0.012, y + 0.011], [a + 0.012, y + 0.011], [a, y + 0.004]] }, M.CHROME, 0x5d646e);
      trait(-1, [[-0.1, 0.330], [0.58, 0.330]], 0.008, M.LAQUE, 0x30353d);
      zone(-1, { face: [[-0.1, 0.1], [0.86, 0.1], [0.90, 0.185], [-0.1, 0.200]] }, M.PLASTIQUE, GRIS_NOIR);
      zone(-1, { face: [[0.80, 0.690], [1.1, 0.690], [1.1, 0.718], [0.81, 0.718]], cote: [[0.20, 0.6], [0.42, 0.6], [0.42, 0.8], [0.20, 0.8]] }, M.CLIGNO, 0);
      cr.plaque(-1, 0.470, 0.26, 0.056, P.PC_AV);
      // Bandeau arrière noir d'un bord à l'autre, deux barres rouges par feu.
      zone(1, { face: [[-0.1, 0.700], [1.1, 0.715], [1.1, 0.862], [-0.1, 0.868]], cote: [[-0.1, 0.6], [0.16, 0.6], [0.16, 0.9], [-0.1, 0.9]] }, M.LAQUE, NOIR);
      const cf: Pt[] = [[-0.1, 0.6], [0.145, 0.6], [0.145, 0.9], [-0.1, 0.9]];
      for (const y of [0.820, 0.758]) {
        zone(1, { face: [[0.36, y - 0.017], [1.1, y - 0.017], [1.1, y + 0.021], [0.36, y + 0.021]], cote: cf }, M.FEU, ROUGE);
        zone(1, { face: [[0.375, y - 0.005], [1.1, y - 0.005], [1.1, y + 0.010], [0.375, y + 0.010]], cote: cf }, M.FEU, VIF);
      }
      zone(1, { face: [[0.50, 0.72], [0.516, 0.72], [0.516, 0.86], [0.50, 0.86]] }, M.LAQUE, NOIR);
      flanc(1, [[0.28, 0.735], [0.43, 0.752], [0.43, 0.782], [0.28, 0.768]], M.LAQUE, 0x24262b);
      // Bouclier : jupe noire remontant aux coins, niche de plaque.
      zone(1, { face: [[-0.1, 0.1], [0.94, 0.1], [0.94, 0.27], [0.80, 0.335], [0.42, 0.345], [0.33, 0.500], [-0.1, 0.505]] }, M.PLASTIQUE, GRIS_NOIR);
      zone(1, { face: [[0.38, 0.781], [0.49, 0.781], [0.49, 0.797], [0.38, 0.797]], cote: cf }, M.CLIGNO, 0);
      cr.plaque(1, 0.425, 0.26, 0.056, P.PC_AR);
      // Poignée ronde affleurante, pastille de custode.
      flanc(-1, cercle(2.80, 0.80, 0.062), M.PLASTIQUE, NOIR); flanc(-1, cercle(2.80, 0.80, 0.055), M.PEINTURE, caisse); flanc(-1, [[2.765, 0.79], [2.835, 0.79], [2.835, 0.815], [2.765, 0.815]], M.LAQUE, NOIR);
      zone(-1, { cote: cercle(3.36, 0.995, 0.030), face: [[0.4, 0], [1.4, 0], [1.4, 2], [0.4, 2]] }, M.LAQUE, NOIR);
    },
    pieces: (o) => { o.visiere(4.16, 4.372, 0.010, 0.020, 0.60, M.PEINTURE, o.ca.couleur, 14, 0.05); o.sortie(0.53, 0.250, 0.042, 0.03, 1.35); },
  },
  kitsune_240: {
    // L'aïeule : capot sans fin, petit habitacle reculé, dos fuyant d'un trait, pare-chocs fins chromés.
    profil: [[0, 0.575], [0.05, 0.640, 0.03], [0.16, 0.700, 0.08], [0.36, 0.765, 0.2], [0.70, 0.828, 0.3], [1.20, 0.875, 0.3], [1.64, 0.905, 0.05], [2.13, 1.215, 0.10], [2.46, 1.285, 0.25], [2.86, 1.258, 0.25], [3.12, 1.198, 0.25], [3.39, 1.102, 0.3], [3.66, 0.992, 0.2], [3.92, 0.905, 0.06], [4.06, 0.862, 0.05], [4.135, 0.795]],
    ceinture: [[0, 0.585], [0.20, 0.715, 0.12], [0.60, 0.818, 0.3], [1.20, 0.858, 0.4], [1.70, 0.884, 0.4], [2.90, 0.905, 0.3], [3.40, 0.900, 0.3], [4.135, 0.790]],
    vitres: [[1.80, 0.902], [2.15, 1.166], [2.28, 1.200], [2.50, 1.210], [2.76, 1.197], [2.98, 1.150], [3.14, 1.082], [3.15, 1.058], [3.04, 0.985], [2.92, 0.932], [2.80, 0.914]],
    montants: [[2.74, 2.76, 0.018]], porte: 2.76, jonc: 0xc9d0d6,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, caisse = o.ca.couleur, clair = 0xc9d0d6;
      // Calandre large et basse sous la pointe du capot, fines lames horizontales.
      zone(-1, { face: [[-0.1, 0.440], [0.500, 0.440], [0.525, 0.560], [0.50, 0.592], [-0.1, 0.606]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.468, 0.496, 0.524, 0.552]) trait(-1, [[-0.1, y], [0.505, y]], 0.006, M.CHROME, 0x4c525a);
      // Phare rond au fond de sa coquille creusée dans l'aile.
      const coque: Pt[] = [[-0.1, 0.45], [0.30, 0.45], [0.42, 0.83], [-0.1, 0.83]];
      rond(-1, 0.655, 0.650, 0.112, 0.112, M.PEINTURE, new THREE.Color(caisse).multiplyScalar(0.42).getHex(), 24, coque);
      rond(-1, 0.655, 0.640, 0.092, 0.092, M.CHROME, clair, 24, coque); rond(-1, 0.655, 0.640, 0.082, 0.082, M.PHARE, 0x8d98a4, 24, coque);
      rond(-1, 0.655, 0.640, 0.060, 0.060, M.PHARE, 0xe9edf0, 20, coque);
      // Clignotants orange sous le pare-chocs, répétiteurs d'aile.
      zone(-1, { face: [[0.45, 0.322], [1.1, 0.330], [1.1, 0.378], [0.45, 0.372]], cote: [[-0.1, 0.2], [0.24, 0.2], [0.24, 0.5], [-0.1, 0.5]] }, M.CLIGNO, 0xe8780e);
      zone(-1, { face: [[-0.1, 0.300], [0.40, 0.300], [0.40, 0.375], [-0.1, 0.375]] }, M.PLASTIQUE, NOIR);
      flanc(-1, [[0.27, 0.620], [0.385, 0.620], [0.385, 0.675], [0.27, 0.675]], M.CHROME, clair); flanc(-1, [[0.28, 0.628], [0.375, 0.628], [0.375, 0.667], [0.28, 0.667]], M.CLIGNO, 0xe8780e);
      // Pare-chocs : lame chromée saillante, retour sur l'aile à bourrelet noir, butoirs.
      cr.barre(-1, 0, 0.415, 0.585, 0.418, 0.034, 0.055, M.ALU, 0xd3d8de, P.PC_AV, 10); cr.barre(-1, 0, 0.449, 0.585, 0.452, 0.004, 0.050, M.LAQUE, NOIR, P.PC_AV, 10);
      flanc(-1, [[0.02, 0.385], [0.46, 0.385], [0.46, 0.452], [0.02, 0.452]], M.CHROME, clair); flanc(-1, [[0.02, 0.408], [0.45, 0.408], [0.45, 0.430], [0.02, 0.430]], M.PLASTIQUE, NOIR);
      cr.barre(-1, 0.42, 0.365, 0.42, 0.485, 0.022, 0.085, M.PLASTIQUE, NOIR, P.PC_AV, 3);
      cr.plaque(-1, 0.325, 0.22, 0.050, P.PC_AV);
      // Nervures du capot, long relief central.
      zone(-1, { dessus: [[0.245, 0.55], [0.255, 0.55], [0.345, 1.50], [0.33, 1.50]] }, M.PEINTURE, new THREE.Color(caisse).multiplyScalar(0.62).getHex());
      zone(-1, { dessus: [[-0.1, 1.50], [0.28, 1.50], [0.28, 1.56], [-0.1, 1.56]] }, M.PLASTIQUE, NOIR);
      // Panneau arrière gris anthracite, feux rectangulaires rouge sur orange et blanc.
      zone(1, { face: [[-0.1, 0.565], [0.655, 0.570], [0.675, 0.600], [0.665, 0.765], [0.63, 0.785], [-0.1, 0.785]] }, M.LAQUE, 0x3a3d43);
      const L = (a: number, b: number, c: number, d: number): Pt[] => [[a, c], [b, c], [b, d], [a, d]];
      zone(1, { face: L(0.335, 0.635, 0.592, 0.760) }, M.CHROME, clair); zone(1, { face: L(0.345, 0.625, 0.602, 0.750) }, M.FEU, 0x4c0a0e);
      zone(1, { face: L(0.345, 0.625, 0.685, 0.750) }, M.FEU, 0xc01a1c); zone(1, { face: L(0.450, 0.620, 0.606, 0.676) }, M.CLIGNO, 0xd9680c); zone(1, { face: L(0.350, 0.442, 0.606, 0.676) }, M.CHROME, 0xe4e2dc);
      trait(1, [[0.345, 0.683], [0.625, 0.683]], 0.008, M.CHROME, clair);
      cr.plaque(1, 0.675, 0.23, 0.052, P.PC_AR);
      flanc(1, [[0.20, 0.620], [0.325, 0.620], [0.325, 0.675], [0.20, 0.675]], M.CHROME, clair); flanc(1, [[0.21, 0.628], [0.315, 0.628], [0.315, 0.667], [0.21, 0.667]], M.FEU, 0xb01418);
      cr.barre(1, 0, 0.482, 0.62, 0.482, 0.036, 0.055, M.ALU, 0xd3d8de, P.PC_AR, 10);
      flanc(1, [[0.02, 0.450], [0.56, 0.450], [0.56, 0.518], [0.02, 0.518]], M.CHROME, clair); flanc(1, [[0.02, 0.474], [0.55, 0.474], [0.55, 0.496], [0.02, 0.496]], M.PLASTIQUE, NOIR);
      cr.barre(1, 0.40, 0.440, 0.40, 0.535, 0.022, 0.085, M.PLASTIQUE, NOIR, P.PC_AR, 3);
      // Pastille ronde de custode, ouïes du hayon.
      zone(-1, { cote: cercle(3.29, 1.005, 0.034), face: [[0.4, 0], [1.4, 0], [1.4, 2], [0.4, 2]] }, M.CHROME, clair); zone(-1, { cote: cercle(3.29, 1.005, 0.025), face: [[0.4, 0], [1.4, 0], [1.4, 2], [0.4, 2]] }, M.LAQUE, NOIR);
      zone(-1, { dessus: [[0.22, 3.90], [0.46, 3.90], [0.46, 3.93], [0.22, 3.93]] }, M.PLASTIQUE, NOIR);
    },
    pieces: (o) => {
      const { so, carene } = o.ca, p = carene.surFace(1, 0.36, 0.300, new THREE.Vector3());
      o.ca.bouches = [-0.40, -0.335].map((x) => new Bouche(x, 0.275, p.z + 0.06, 0.022));
      for (const x of [-0.40, -0.335]) for (const [g, m, c, dz] of [[new THREE.CylinderGeometry(0.024, 0.024, 0.16, 14, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, -0.02], [new THREE.CircleGeometry(0.022, 14), M.PLASTIQUE, 0x050506, 0.05]] as const) so.geo(g, m, c, new THREE.Matrix4().makeTranslation(x, 0.275, p.z + dz));
    },
  },
  godai: {
    // Coupé haut et massif : pare-brise en visière, vitre arrière à cassure franche, ailes à arête, quatre feux ronds.
    profil: [[0, 0.590], [0.06, 0.660, 0.04], [0.24, 0.755, 0.1], [0.70, 0.900, 0.2], [1.12, 0.955, 0.2], [1.52, 0.978, 0.05], [2.22, 1.322, 0.16], [2.62, 1.37, 0.3], [3.18, 1.315, 0.25], [3.55, 1.212, 0.25], [3.95, 1.095, 0.10], [4.50, 1.030, 0.08], [4.71, 0.985]],
    ceinture: [[0, 0.62], [0.35, 0.82, 0.2], [0.90, 0.925, 0.3], [1.70, 0.945, 0.4], [2.90, 0.985, 0.4], [3.70, 1.025, 0.3], [4.30, 1.015, 0.2], [4.71, 0.955]],
    vitres: [[1.74, 0.962], [2.27, 1.268], [2.36, 1.292], [2.92, 1.262], [3.13, 1.205], [3.22, 1.155], [3.355, 1.055], [3.34, 1.032], [2.90, 1.008]],
    montants: [[2.875, 2.925, 0.028]], porte: 2.92,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      const face: Pt[] = [[0.665, 0.55], [0.735, 0.95], [1.1, 0.95], [1.1, 0.55]], cote: Pt[] = [[0.03, 0.690], [0.05, 0.645], [0.27, 0.645], [0.47, 0.742], [0.74, 0.868], [0.64, 0.892], [0.30, 0.800]];
      zone(-1, { face, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.70, 0.55], [0.76, 0.95], [1.1, 0.95], [1.1, 0.55]], cote: [[0.08, 0.690], [0.10, 0.665], [0.26, 0.665], [0.44, 0.755], [0.62, 0.850], [0.32, 0.785]] }, M.CHROME, 0xaab2bc);
      rond(-1, 0.785, 0.715, 0.040, 0.036, M.PHARE, BLANC, 12, [[0, 0.6], [0.4, 0.6], [0.4, 0.9], [0, 0.9]]);
      zone(-1, { face, cote: [[0.27, 0.650], [0.70, 0.860], [0.69, 0.874], [0.26, 0.667]] }, M.PHARE, BLANC);
      // Bouche en trapèze d'un seul tenant : calandre mince, panneau gris foncé, prise basse, joues noires.
      zone(-1, { face: [[-0.1, 0.240], [0.655, 0.248], [0.668, 0.545], [0.49, 0.652], [-0.1, 0.655]] }, M.LAQUE, 0x2b2f37);
      zone(-1, { face: [[-0.1, 0.555], [0.575, 0.572], [0.475, 0.640], [-0.1, 0.643]] }, M.PLASTIQUE, NOIR);
      trait(-1, [[-0.1, 0.548], [0.585, 0.565]], 0.010, M.CHROME, 0x7d858f);
      zone(-1, { face: [[-0.1, 0.268], [0.500, 0.268], [0.425, 0.390], [-0.1, 0.392]] }, M.PLASTIQUE, NOIR);
      trait(-1, [[-0.1, 0.330], [0.44, 0.330]], 0.006, M.LAQUE, 0x3a4048);
      zone(-1, { face: [[0.545, 0.255], [0.655, 0.255], [0.660, 0.385], [0.470, 0.385]] }, M.PLASTIQUE, NOIR);
      // Ouïes de coin à trois lames et feux de jour ; lame noire.
      const coin: Pt[] = [[-0.1, 0.2], [0.33, 0.2], [0.33, 0.6], [-0.1, 0.6]];
      trait(-1, [[0.70, 0.424], [1.1, 0.444]], 0.028, M.PHARE, BLANC, [[-0.1, 0.2], [0.24, 0.2], [0.24, 0.6], [-0.1, 0.6]]);
      trait(-1, [[0.70, 0.355], [1.1, 0.375]], 0.018, M.PLASTIQUE, NOIR, coin);
      zone(-1, { cote: [[-0.1, 0.05], [0.60, 0.05], [0.60, 0.195], [-0.1, 0.205]] }, M.LAQUE, GRIS_NOIR);
      flanc(-1, [[0.31, 0.655], [0.47, 0.660], [0.47, 0.684], [0.31, 0.676]], M.CLIGNO, 0);
      cr.plaque(-1, 0.470, 0.26, 0.056, P.PC_AV);
      // Écopes du capot.
      zone(-1, { dessus: [[0.26, 1.17], [0.36, 1.20], [0.37, 1.31], [0.31, 1.31]] }, M.PLASTIQUE, NOIR);
      // Entaille d'aile : barre haute puis lame oblique jusqu'au bas de caisse.
      flanc(-1, [[1.375, 0.770], [1.62, 0.785], [1.62, 0.742], [1.44, 0.732]], M.LAQUE, NOIR); flanc(-1, [[1.375, 0.770], [1.45, 0.738], [1.665, 0.400], [1.655, 0.345]], M.LAQUE, NOIR);
      zone(-1, { cote: [[1.25, 0.05], [3.40, 0.05], [3.40, 0.240], [1.25, 0.225]] }, M.LAQUE, GRIS_NOIR);
      // Arêtes : creux de porte qui remonte vers l'aile, cassure franche du montant arrière.
      const ombre = (f: number) => new THREE.Color(o.ca.couleur).multiplyScalar(f).getHex();
      flanc(-1, [[1.72, 0.350], [3.34, 0.445], [3.34, 0.490], [1.72, 0.368]], M.PEINTURE, ombre(0.58));
      zone(-1, { cote: [[3.14, 1.262], [3.20, 1.268], [3.64, 1.045], [3.50, 1.035]], face: [[0.4, 0], [1.4, 0], [1.4, 2], [0.4, 2]] }, M.PEINTURE, ombre(0.55));
      // Quatre feux ronds : couronne vive, cœur clair ; le plus grand dehors.
      const fin: Pt[] = [[-0.1, 0.6], [0.34, 0.6], [0.34, 1.05], [-0.1, 1.05]];
      for (const [x, y, r] of [[0.775, 0.845, 0.088], [0.560, 0.812, 0.080]] as const) {
        rond(1, x, y, r, r, M.LAQUE, 0x3a070b, 14, fin); rond(1, x, y, r * 0.86, r * 0.86, M.FEU, 0xe01a24, 14, fin);
        rond(1, x, y, r * 0.58, r * 0.58, M.LAQUE, 0x6a0c14, 12, fin); rond(1, x, y, r * 0.36, r * 0.36, M.CHROME, 0xd8c6c8, 10, fin);
      }
      trait(1, [[-0.1, 0.865], [0.40, 0.868], [0.62, 0.990]], 0.008, M.PLASTIQUE, NOIR);
      trait(1, [[-0.1, 0.638], [0.420, 0.634], [0.375, 0.440], [-0.1, 0.440]], 0.008, M.PLASTIQUE, NOIR);
      zone(1, { face: [[-0.1, 0.1], [0.84, 0.1], [1.1, 0.36], [1.1, 0.42], [0.86, 0.420], [0.44, 0.330], [-0.1, 0.330]], cote: [[-0.1, 0], [0.62, 0], [0.62, 0.36], [0.30, 0.43], [-0.1, 0.43]] }, M.LAQUE, GRIS_NOIR);
      zone(1, { face: [[-0.1, 0.225], [0.13, 0.225], [0.13, 0.250], [-0.1, 0.250]] }, M.FEU, ROUGE);
      rond(1, 0.560, 0.812, 0.029, 0.029, M.CLIGNO, 0, 10, fin);
      cr.plaque(1, 0.535, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => {
      o.aile(4.36, 4.66, 1.130, 0.80, 0.022, M.PEINTURE, o.ca.couleur, [0], 0.86);
      o.sortie(0.640, 0.300, 0.047, 0.03, 1.1); o.sortie(0.760, 0.312, 0.047, 0.03, 1.1);
    },
  },
  m4: {
    pli: 0.013,
    // Coupé tendu : deux naseaux verticaux jusqu'au bouclier, optiques étirées, vitrage à crochet, malle courte et haute.
    profil: [[0, 0.700], [0.05, 0.755, 0.05], [0.26, 0.850, 0.15], [0.80, 0.945, 0.3], [1.30, 0.988, 0.3], [1.66, 1.005, 0.05], [2.42, 1.345, 0.16], [2.78, 1.39, 0.4], [3.40, 1.318, 0.3], [3.82, 1.195, 0.3], [4.16, 1.085, 0.10], [4.62, 1.055, 0.06], [4.72, 1.050, 0.03], [4.79, 0.975]],
    ceinture: [[0, 0.70], [0.28, 0.855, 0.2], [0.86, 0.945, 0.3], [1.70, 0.965, 0.4], [2.90, 0.985, 0.4], [3.75, 1.020, 0.3], [4.35, 1.005, 0.2], [4.79, 0.95]],
    vitres: [[1.82, 0.985], [2.45, 1.275], [2.60, 1.312], [2.85, 1.318], [3.15, 1.280], [3.48, 1.185], [3.74, 1.072], [3.70, 1.042], [3.40, 1.022], [2.80, 1.000]],
    montants: [[2.94, 2.90, 0.026]], porte: 2.98,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      // Naseaux : deux hexagones hauts et étroits, séparés par un pont de tôle, barrettes horizontales.
      const naseau: Pt[] = [[0.045, 0.290], [0.275, 0.285], [0.375, 0.375], [0.425, 0.540], [0.420, 0.660], [0.375, 0.725], [0.120, 0.735], [0.045, 0.710]];
      zone(-1, { face: naseau }, M.CHROME, 0x3c4148); zone(-1, { face: naseau.map(([x, y]) => [0.235 + (x - 0.235) * 0.93, 0.53 + (y - 0.53) * 0.95] as Pt) }, M.PLASTIQUE, NOIR);
      for (const y of [0.360, 0.430, 0.560, 0.620, 0.675]) trait(-1, [[0.062, y], [0.40, y]], 0.013, M.LAQUE, 0x33373e);
      cr.plaque(-1, 0.500, 0.26, 0.056, P.PC_AV);
      // Optiques en lame qui filent sur l'aile, deux crochets clairs.
      const phare: Pt[] = [[0.47, 0.660], [0.55, 0.612], [0.70, 0.588], [0.92, 0.605], [1.1, 0.630], [1.1, 0.800], [0.90, 0.742], [0.62, 0.705], [0.48, 0.690]], cote: Pt[] = [[-0.1, 0.55], [0.16, 0.578], [0.486, 0.610], [0.565, 0.665], [0.638, 0.703], [0.58, 0.730], [0.30, 0.745], [-0.1, 0.72]];
      zone(-1, { face: phare, cote }, M.LAQUE, GRIS_NOIR);
      for (const [a, b] of [[0.54, 0.69], [0.715, 0.875]] as const) { zone(-1, { face: [[a, 0.622], [b - 0.02, 0.612], [b, 0.712], [a + 0.05, 0.690]], cote }, M.PHARE, 0x7d8793); trait(-1, [[a, 0.619], [b - 0.02, 0.608], [b + 0.004, 0.706]], 0.013, M.PHARE, BLANC, cote); }
      zone(-1, { face: [[0.9, 0.640], [1.1, 0.650], [1.1, 0.668], [0.9, 0.658]], cote: cote }, M.CLIGNO, 0);
      rond(-1, 0.625, 0.655, 0.024, 0.020, M.PHARE, BLANC, 10, cote); rond(-1, 0.800, 0.662, 0.024, 0.020, M.PHARE, BLANC, 10, cote);
      // Prises latérales en coin, fente verticale au bord du bouclier, lame noire.
      zone(-1, { face: [[0.40, 0.268], [0.770, 0.290], [0.700, 0.435], [0.465, 0.400]] }, M.PLASTIQUE, NOIR);
      zone(-1, { cote: [[0.30, 0.270], [0.335, 0.270], [0.300, 0.520], [0.265, 0.500]], face: [[0.6, 0.2], [1.1, 0.2], [1.1, 0.6], [0.6, 0.6]] }, M.PLASTIQUE, NOIR);
      zone(-1, { cote: [[-0.1, 0.05], [0.52, 0.05], [0.52, 0.200], [-0.1, 0.195]] }, M.LAQUE, GRIS_NOIR);
      zone(-1, { cote: [[1.30, 0.05], [3.36, 0.05], [3.36, 0.200], [1.30, 0.200]] }, M.LAQUE, GRIS_NOIR);
      // Ouïe d'aile pointue, nervures de capot.
      flanc(-1, [[1.395, 0.790], [1.53, 0.812], [1.535, 0.745], [1.475, 0.625]], M.LAQUE, NOIR); flanc(-1, [[1.425, 0.778], [1.505, 0.792], [1.51, 0.770], [1.44, 0.755]], M.CHROME, 0x59606a);
      // Feux en L épais, cœur vif, qui passent de l'aile à la malle.
      const cf: Pt[] = [[-0.1, 0.76], [0.14, 0.758], [0.37, 0.775], [0.43, 0.805], [0.565, 0.885], [0.53, 0.918], [-0.1, 0.940]];
      zone(1, { face: [[0.42, 0.832], [0.60, 0.765], [1.1, 0.765], [1.1, 0.935], [0.44, 0.905]], cote: cf }, M.FEU, 0x3a070b);
      zone(1, { face: [[0.46, 0.850], [1.1, 0.850], [1.1, 0.905], [0.46, 0.885]], cote: cf }, M.FEU, ROUGE); zone(1, { face: [[0.70, 0.785], [1.1, 0.785], [1.1, 0.850], [0.74, 0.850]], cote: cf }, M.FEU, ROUGE);
      trait(1, [[0.48, 0.842], [0.69, 0.842], [0.72, 0.796], [1.1, 0.796]], 0.014, M.FEU, VIF, cf);
      // Jupe noire à diffuseur, catadioptres verticaux dans une entaille.
      zone(1, { face: [[-0.1, 0.1], [0.95, 0.1], [0.95, 0.250], [0.66, 0.275], [0.60, 0.390], [-0.1, 0.400]] }, M.PLASTIQUE, GRIS_NOIR);
      for (const x of [0.10, 0.23]) zone(1, { face: [[x, 0.17], [x + 0.014, 0.17], [x + 0.014, 0.33], [x, 0.33]] }, M.LAQUE, 0x3a3e46);
      zone(1, { cote: [[0.20, 0.330], [0.25, 0.330], [0.285, 0.590], [0.245, 0.610]], face: [[0.55, 0.2], [1.1, 0.2], [1.1, 0.7], [0.55, 0.7]] }, M.PLASTIQUE, NOIR); zone(1, { cote: [[0.215, 0.345], [0.24, 0.345], [0.262, 0.500], [0.238, 0.500]], face: [[0.55, 0.2], [1.1, 0.2], [1.1, 0.7], [0.55, 0.7]] }, M.FEU, 0xa01018);
      zone(1, { face: [[0.62, 0.838], [0.72, 0.838], [0.72, 0.862], [0.62, 0.862]], cote: cf }, M.CLIGNO, 0);
      cr.plaque(1, 0.740, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => { o.visiere(4.60, 4.775, 0.020, 0.018, 0.72, M.LAQUE, NOIR, 14, 0.05); o.sortie(0.385, 0.262, 0.050, 0.03); o.sortie(0.505, 0.266, 0.050, 0.03); },
  },
  isar343: {
    pli: 0.010, basPorte: 0.282,
    // Coupé six cylindres du début des années 2000 : capot à dôme, ailes gonflées, vitrage en virgule, optiques qui montent vers l'aile, feux en L et quatre tubes ronds.
    profil: [[0, 0.600], [0.02, 0.690, 0.02], [0.085, 0.748, 0.05], [0.42, 0.836, 0.2], [0.90, 0.910, 0.3], [1.32, 0.956, 0.05], [2.15, 1.318, 0.18], [2.55, 1.372, 0.4], [3.08, 1.340, 0.3], [3.40, 1.258, 0.2], [3.90, 1.066, 0.10], [4.30, 1.040, 0.05], [4.415, 1.046, 0.02], [4.44, 0.995, 0.02], [4.492, 0.90]],
    ceinture: [[0, 0.62], [0.20, 0.775, 0.2], [0.72, 0.885, 0.3], [1.50, 0.915, 0.4], [2.60, 0.930, 0.4], [3.50, 0.972, 0.3], [4.10, 0.975, 0.2], [4.492, 0.90]],
    caractere: [[0, 0.660], [0.75, 0.790, 0.3], [2.40, 0.835, 0.5], [3.60, 0.862, 0.4], [4.492, 0.850]],
    dome: { dedans: 0.225, dehors: 0.36, haut: 0.022, d: [0.16, 0.62, 1.02, 1.32] },
    vitres: [[1.485, 0.936], [2.02, 1.238], [2.22, 1.292], [2.55, 1.310], [2.92, 1.292], [3.18, 1.228], [3.36, 1.148], [3.47, 1.070], [3.515, 1.022], [3.51, 0.996], [3.45, 0.982], [2.70, 0.954]],
    montants: [[2.69, 2.765, 0.026]], porte: 2.73, jonc: NOIR, sansPoignee: true, cintre: [0.26, 0.20],
    bouclier: [[0.566, 0.566], [0.582, 0.582]],
    visage: (o) => {
      const { zone, trait, flanc, cr } = o;
      // Optiques : base en deux vagues posée sur le bouclier, pointe basse près des naseaux, dessus qui remonte jusqu'au bout arrondi sur l'aile.
      const phare: Pt[] = [[0.352, 0.606], [0.372, 0.594], [0.450, 0.584], [0.540, 0.583], [0.580, 0.590], [0.625, 0.582], [0.740, 0.584], [1.1, 0.612], [1.1, 0.806], [0.86, 0.780], [0.74, 0.757], [0.62, 0.736], [0.51, 0.716], [0.425, 0.699], [0.402, 0.690], [0.386, 0.672]];
      const cote: Pt[] = [[-0.1, 0.5], [0.30, 0.582], [0.385, 0.600], [0.425, 0.628], [0.436, 0.668], [0.424, 0.706], [0.390, 0.738], [0.32, 0.762], [-0.1, 0.79]];
      zone(-1, { face: phare, cote }, M.LAQUE, 0x101216);
      const dedans: Pt[] = [[0.374, 0.608], [0.460, 0.595], [0.742, 0.597], [0.752, 0.745], [0.62, 0.715], [0.51, 0.703], [0.430, 0.687], [0.408, 0.678], [0.396, 0.664]];
      zone(-1, { face: dedans, cote }, M.LAQUE, 0x353b44);
      // Bout transparent, ampoule orange au fond.
      const bout: Pt[] = [[-0.1, 0.52], [0.30, 0.594], [0.372, 0.610], [0.410, 0.634], [0.421, 0.668], [0.411, 0.700], [0.380, 0.728], [0.31, 0.750], [-0.1, 0.778]];
      zone(-1, { face: [[0.764, 0.602], [1.1, 0.622], [1.1, 0.795], [0.86, 0.768], [0.776, 0.752]], cote: bout }, M.LAQUE, 0xa3adb8);
      zone(-1, { face: [[0.79, 0.5], [1.1, 0.5], [1.1, 0.9], [0.79, 0.9]], cote: cercle(0.300, 0.682, 0.022, 9) }, M.CLIGNO, 0);
      for (const [x, y, r] of [[0.664, 0.657, 0.060], [0.522, 0.643, 0.049]] as const) {
        cr.disque(-1, x, y, r, r, 0.0030, M.LAQUE, 0x14171b, 0, 16); cr.anneau(-1, x, y, r * 0.90, r * 0.90, r, r, 0.0045, M.CHROME, 0xd3d8de, 0, 16);
        cr.disque(-1, x, y, r * 0.82, r * 0.82, 0.0070, M.PHARE, 0x9fb0c2, 0, 16); cr.disque(-1, x, y + r * 0.06, r * 0.46, r * 0.42, 0.0150, M.PHARE, BLANC, 0, 14);
      }
      // Naseaux larges aux angles ronds, filet de chrome, barrettes verticales serrées.
      const naseau = (rx: number, ry: number): Pt[] => Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), n = c < 0 ? 0.52 : 0.68; return [0.163 + Math.sign(c) * Math.abs(c) ** n * rx, 0.655 + Math.sign(s) * Math.abs(s) ** 0.62 * ry] as Pt; });
      zone(-1, { face: naseau(0.146, 0.077) }, M.CHROME, CHROME); zone(-1, { face: naseau(0.134, 0.065) }, M.PLASTIQUE, 0x08090a);
      for (let i = 0; i < 8; i++) { const x = 0.163 + (i - 3.5) * 0.031, h = 0.056 - 0.010 * (Math.abs(i - 3.5) / 3.5) ** 4; cr.barre(-1, x, 0.655 - h, x, 0.655 + h, 0.0038, 0.0045, M.CHROME, 0x6d747d, 0, 2); }
      // Bouclier : bouche centrale en trapèze, deux prises à antibrouillard rond, lèvre de la teinte.
      cr.barre(-1, 0, 0.566, 0.72, 0.566, 0.0035, 0.003, M.PLASTIQUE, NOIR, 0, 12);
      zone(-1, { face: [[-0.1, 0.225], [0.290, 0.225], [0.330, 0.240], [0.415, 0.372], [0.424, 0.398], [0.410, 0.414], [-0.1, 0.414]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.268, 0.311, 0.354]) cr.barre(-1, 0, y, 0.325 + (y - 0.268) * 0.55, y, 0.003, 0.004, M.LAQUE, 0x343941, 0, 3);
      zone(-1, { face: [[0.525, 0.304], [0.540, 0.294], [0.765, 0.300], [0.800, 0.318], [0.806, 0.372], [0.782, 0.402], [0.565, 0.396], [0.546, 0.384]], cote: [[-0.1, 0], [0.40, 0], [0.40, 0.6], [-0.1, 0.6]] }, M.PLASTIQUE, NOIR);
      cr.disque(-1, 0.738, 0.350, 0.042, 0.042, 0.003, M.CHROME, 0x8d949d, 0, 18); cr.disque(-1, 0.738, 0.350, 0.035, 0.035, 0.0045, M.LAQUE, 0x7d8893, 0, 16); cr.disque(-1, 0.738, 0.353, 0.015, 0.015, 0.0055, M.LAQUE, 0xcfd6dd, 0, 10);
      cr.plaque(-1, 0.484, 0.26, 0.056, P.PC_AV);
      // Ouïe d'aile à trois lames.
      flanc(-1, [[1.138, 0.7], [1.348, 0.722], [1.337, 0.786], [1.15, 0.764]], M.CHROME, 0xaeb5be); flanc(-1, [[1.148, 0.709], [1.338, 0.729], [1.329, 0.778], [1.158, 0.757]], M.LAQUE, NOIR);
      // Prise d'air au pied du pare-brise.
      zone(-1, { dessus: [[-0.1, 1.235], [0.30, 1.220], [0.30, 1.252], [-0.1, 1.268]] }, M.PLASTIQUE, NOIR);
      // Feux en L couché : bloc haut qui tourne sur l'aile, coiffé de cristal, retour rouge sur la malle.
      const cf: Pt[] = [[-0.1, 0.575], [0.28, 0.669], [0.322, 0.687], [0.328, 0.720], [0.300, 0.780], [0.245, 0.850], [0.180, 0.911], [0.115, 0.943], [-0.1, 0.967]];
      const ci: Pt[] = [[-0.1, 0.575], [0.27, 0.679], [0.308, 0.693], [0.314, 0.720], [0.288, 0.773], [0.236, 0.841], [0.174, 0.899], [0.110, 0.931], [-0.1, 0.955]];
      zone(1, { face: [[0.640, 0.675], [1.1, 0.669], [1.1, 0.961], [0.80, 0.953], [0.742, 0.941], [0.690, 0.830]], cote: cf }, M.FEU, 0x2c0709);
      zone(1, { face: [[0.430, 0.697], [0.446, 0.681], [0.630, 0.677], [0.674, 0.811], [0.664, 0.823], [0.476, 0.817], [0.458, 0.803]], cote: cf }, M.FEU, 0x2c0709);
      zone(1, { face: [[0.652, 0.683], [1.1, 0.677], [1.1, 0.827], [0.698, 0.827]], cote: ci }, M.FEU, 0xa8111b);
      zone(1, { face: [[0.704, 0.837], [1.1, 0.837], [1.1, 0.951], [0.80, 0.943], [0.750, 0.931]], cote: ci }, M.LAQUE, 0xb9c0c7);
      zone(1, { face: cercle(0.782, 0.881, 0.02, 9), cote: ci }, M.CLIGNO, 0);
      cr.disque(1, 0.752, 0.755, 0.048, 0.050, 0.004, M.FEU, 0xd01a26, 0, 14); cr.disque(1, 0.752, 0.755, 0.032, 0.034, 0.0055, M.FEU, VIF, 0, 12);
      zone(1, { face: [[0.442, 0.699], [0.452, 0.689], [0.622, 0.685], [0.647, 0.763], [0.462, 0.759]], cote: cf }, M.FEU, 0xa8111b);
      zone(1, { face: [[0.465, 0.767], [0.650, 0.771], [0.661, 0.809], [0.482, 0.806], [0.469, 0.797]], cote: cf }, M.LAQUE, 0xa9b1b9);
      // Malle : découpe, ombre sous la poignée ; bouclier à jupe rapportée.
      for (const [x0, y0, x1, y1] of [[0.632, 0.610, 0.636, 0.655], [0.636, 0.655, 0.682, 0.827], [0.682, 0.827, 0.716, 0.915]]) cr.barre(1, x0, y0, x1, y1, 0.003, 0.003, M.PLASTIQUE, NOIR, 0, 3);
      // Le joint monte entre les feux, contourne le coin et rejoint le bord du couvercle au bout de la lèvre.
      trait(1, [[0.714, 0.910], [0.718, 0.960], [0.690, 1.060]], 0.008, M.PLASTIQUE, NOIR, [[-0.1, 0.8], [0.25, 0.8], [0.25, 1.2], [-0.1, 1.2]]);
      cr.barre(1, 0, 0.610, 0.634, 0.610, 0.003, 0.003, M.PLASTIQUE, NOIR, 0, 6); cr.barre(1, 0, 0.582, 0.72, 0.582, 0.0035, 0.003, M.PLASTIQUE, NOIR, 0, 12);
      trait(1, [[-0.1, 0.816], [0.352, 0.816]], 0.012, M.LAQUE, 0x111317);
      cr.plaque(1, 0.730, 0.26, 0.056, P.PC_AR);
      for (const [x0, y0, x1, y1] of [[0.574, 0.168, 0.560, 0.292], [0.560, 0.292, 0.540, 0.314], [0.540, 0.314, 0, 0.318]]) cr.barre(1, x0, y0, x1, y1, 0.0025, 0.003, M.PLASTIQUE, NOIR, 0, 6);
      zone(1, { face: [[-0.1, 0.05], [0.88, 0.05], [0.86, 0.168], [0.500, 0.180], [0.482, 0.250], [0.462, 0.264], [0.268, 0.264], [0.248, 0.250], [0.232, 0.180], [-0.1, 0.180]] }, M.PLASTIQUE, GRIS_NOIR);
    },
    pieces: (o) => {
      const { so, carene, c, couleur } = o.ca, v = new THREE.Vector3();
      /** Bourrelet de la teinte tendu sur le flanc, de d0 à d1 : `bord(d)` donne le bas et le haut, `e` la saillie ; bouts fondus dans la tôle. */
      const bourrelet = (d0: number, d1: number, y0: number, y1: number, e: number, piece: number, n = 8) => {
        const S: [number, number][] = [[0, -0.003], [0.18, 1], [0.82, 1], [1, -0.003]], col = (i: number) => { const u = i / n, z = c.zAv + d0 + (d1 - d0) * u, k = i === 0 || i === n ? 0 : 1; return S.map(([t, r]) => { const y = y0 + (y1 - y0) * t; carene.surFlanc(z, y, v); return [v.x + (r > 0 ? r * e * k : r), y, z]; }); };
        const N0: [number, number][] = [[0.5, -0.86], [1, 0], [0.5, 0.86]];
        for (let i = 0; i < n; i++) { const A = col(i), B = col(i + 1); for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { const q = (p: number[]) => [s * p[0], p[1], p[2], s * N0[k][0], N0[k][1], 0, 0, 0, 0]; so.facette(q(A[k]), q(A[k + 1]), q(B[k + 1]), M.PEINTURE, couleur, piece); so.facette(q(A[k]), q(B[k + 1]), q(B[k]), M.PEINTURE, couleur, piece); } }
      };
      // Baguettes de porte et d'aile, bas de caisse galbé d'une roue à l'autre.
      bourrelet(1.425, 2.720, 0.545, 0.580, 0.012, P.PORTE, 5); bourrelet(2.740, 3.060, 0.550, 0.585, 0.012, 0, 2); bourrelet(1.180, 1.405, 0.544, 0.579, 0.012, 0, 2);
      bourrelet(1.150, 3.140, 0.140, 0.262, 0.026, 0, 6);
      // Lames claires de l'ouïe d'aile.
      for (const y of [0.722, 0.742]) for (const s of [-1, 1]) { const q = [[1.156, 0], [1.332, 0.0185], [1.332, 0.0265], [1.156, 0.008]].map(([d, h]) => { carene.surFlanc(c.zAv + d, y + h, v); return [s * (v.x + 0.008), y + h, v.z, s, 0, 0, 0, 0, 0]; }); so.facette(q[0], q[1], q[2], M.CHROME, 0x9aa1ab); so.facette(q[0], q[2], q[3], M.CHROME, 0x9aa1ab); }
      // Poignées à palette de la teinte sur leur cuvette ronde.
      for (const s of [-1, 1]) {
        const z = c.zAv + 2.60; carene.surFlanc(z, 0.812, v); const T = (x: number, y: number, dz: number, ex: number, ey: number, ez: number) => new THREE.Matrix4().compose(new THREE.Vector3(s * (v.x + x), y, z + dz), new THREE.Quaternion(), new THREE.Vector3(ex, ey, ez));
        so.geo(new THREE.SphereGeometry(1, 8, 4), M.PLASTIQUE, NOIR, T(-0.004, 0.803, -0.012, 0.009, 0.026, 0.040), P.PORTE);
        so.geo(new THREE.SphereGeometry(1, 8, 6), M.PEINTURE, couleur, T(0.012, 0.815, 0, 0.012, 0.0135, 0.088), P.PORTE);
      }
      // Poignée de malle : barre galbée au-dessus de la plaque.
      { const n = 10, bar = (i: number) => { const x = -0.355 + (0.71 * i) / n, k = Math.sqrt(Math.max(0, 1 - Math.abs(x / 0.355) ** 6)); carene.surFace(1, Math.abs(x), 0.806, v); return [x, v.z, k]; };
        const S: [number, number, number, number][] = [[-0.012, -0.004, -0.9, 0.4], [-0.009, 0.020, -0.3, 0.95], [0.010, 0.018, 0.5, 0.86], [0.020, -0.004, 0.95, 0.3]];
        for (let i = 0; i < n; i++) { const A = bar(i), B = bar(i + 1), q = (p: number[], k: number) => [p[0], 0.834 + S[k][0] * p[2], p[1] + (S[k][1] > 0 ? S[k][1] * p[2] : S[k][1]), 0, S[k][2], S[k][3], 0, 0, 0]; for (let k = 0; k < 3; k++) { so.facette(q(A, k), q(A, k + 1), q(B, k + 1), M.PEINTURE, couleur, P.COFFRE); so.facette(q(A, k), q(B, k + 1), q(B, k), M.PEINTURE, couleur, P.COFFRE); } } }
      o.visiere(4.27, 4.415, 0.006, 0.014, 0.64, M.PEINTURE, couleur, 14, 0.07);
      o.sortie(0.318, 0.212, 0.041, 0.045); o.sortie(0.412, 0.212, 0.041, 0.045);
    },
  },
  hachi: {
    // Petit coupé anguleux à deux tons : capot plat, optiques rentrées, montant de caisse entre les vitres, hayon en pente droite.
    profil: [[0, 0.610], [0.03, 0.700, 0.02], [0.14, 0.738, 0.05], [0.70, 0.815, 0.3], [1.40, 0.915, 0.04], [2.06, 1.292, 0.10], [2.40, 1.33, 0.3], [3.00, 1.312, 0.2], [3.24, 1.255, 0.1], [4.00, 0.945, 0.05], [4.12, 0.918, 0.03], [4.20, 0.850]],
    ceinture: [[0, 0.62], [0.12, 0.715, 0.05], [0.70, 0.795, 0.2], [1.45, 0.875, 0.3], [2.60, 0.905, 0.3], [3.60, 0.930, 0.2], [4.20, 0.840]],
    vitres: [[1.54, 0.895], [2.06, 1.225], [2.30, 1.252], [2.85, 1.248], [3.08, 1.212], [3.60, 0.995], [3.58, 0.965], [2.60, 0.925]],
    montants: [[2.60, 2.52, 0.055]], porte: 2.58,
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur, L = (a: number, b: number, c: number, d: number): Pt[] => [[a, c], [b, c], [b, d], [a, d]];
      zone(-1, { cote: [[2.545, 0.90], [2.655, 0.90], [2.575, 1.27], [2.465, 1.27]], face: [[0.4, 0], [1.4, 0], [1.4, 2], [0.4, 2]] }, M.PEINTURE, caisse);
      // Bas de caisse noir, filet clair, passages de roue noirs.
      zone(-1, { cote: L(-0.1, 4.4, 0.0, 0.598) }, M.PLASTIQUE, GRIS_NOIR); zone(-1, { cote: L(-0.1, 4.4, 0.532, 0.568) }, M.PEINTURE, caisse);
      flanc(-1, cercle(0.80, 0.30, 0.375, 16), M.PLASTIQUE, NOIR); flanc(-1, cercle(3.20, 0.30, 0.375, 16), M.PLASTIQUE, NOIR);
      // Face : bandeau noir ajouré, clignotants orange, bouclier à dessus clair.
      zone(-1, { face: L(-0.1, 0.56, 0.532, 0.700) }, M.PLASTIQUE, NOIR);
      for (const y of [0.565, 0.625, 0.660]) trait(-1, [[-0.1, y], [0.30, y]], 0.008, M.LAQUE, 0x3a3e45);
      zone(-1, { face: L(0.50, 1.1, 0.615, 0.690), cote: L(-0.1, 0.24, 0.5, 0.8) }, M.PLASTIQUE, NOIR); zone(-1, { face: L(0.65, 1.1, 0.632, 0.674), cote: L(-0.1, 0.20, 0.5, 0.8) }, M.CLIGNO, 0xd9680c);
      zone(-1, { face: L(0.38, 0.51, 0.548, 0.580) }, M.CLIGNO, 0xd9680c); zone(-1, { face: L(0.46, 0.625, 0.620, 0.685) }, M.PHARE, 0xe9edf0);
      zone(-1, { face: L(-0.1, 0.42, 0.250, 0.320) }, M.PLASTIQUE, 0x08090a);
      cr.plaque(-1, 0.420, 0.26, 0.056, P.PC_AV);
      // Bandeau arrière noir, feux rouges cernés d'orange au bord.
      const cf = L(-0.1, 0.20, 0.5, 1.0);
      zone(1, { face: L(-0.1, 1.1, 0.635, 0.800), cote: cf }, M.LAQUE, NOIR);
      zone(1, { face: L(0.33, 0.74, 0.650, 0.785) }, M.FEU, 0x4c0a0e); zone(1, { face: L(0.34, 0.57, 0.690, 0.775) }, M.FEU, ROUGE); zone(1, { face: L(0.585, 0.73, 0.690, 0.775) }, M.FEU, 0xa01018); zone(1, { face: L(0.40, 0.50, 0.655, 0.690) }, M.CHROME, 0xe4e2dc);
      zone(1, { face: L(0.74, 1.1, 0.650, 0.785), cote: L(-0.1, 0.17, 0.5, 1.0) }, M.CLIGNO, 0xc85a10);
      cr.plaque(1, 0.700, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => {
      const { so, carene } = o.ca, p = carene.surFace(1, 0.45, 0.300, new THREE.Vector3());
      // Lèvres de passage de roue noires.
      for (let t = 0; t < so.nt; t++) if (so.n[t] === N.AJOUT && so.m[t] === M.PEINTURE && so.v[t * 27 + 1] < 0.72) { so.m[t] = M.PLASTIQUE; so.c[t] = NOIR; }
      o.ca.bouches = [new Bouche(-0.45, 0.225, p.z + 0.06, 0.028)];
      so.geo(new THREE.CylinderGeometry(0.030, 0.030, 0.16, 14, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, new THREE.Matrix4().makeTranslation(-0.45, 0.225, p.z - 0.02)); so.geo(new THREE.CircleGeometry(0.028, 14), M.PLASTIQUE, 0x050506, new THREE.Matrix4().makeTranslation(-0.45, 0.225, p.z + 0.05));
    },
  },
  gt3rs: {
    // Profil relevé sur photo : capot court et plongeant, pare-brise 0,25 m derrière l'essieu, toit en arc jusqu'au becquet, ailes plus hautes que le capot.
    profil: [[0.000, 0.460], [0.015, 0.530, 0.05], [0.110, 0.600, 0.08], [0.400, 0.704, 0.18], [0.800, 0.812, 0.25], [1.300, 0.914, 0.05], [2.030, 1.274, 0.16], [2.480, 1.322, 0.40], [2.980, 1.270, 0.35], [3.540, 1.120, 0.30], [3.900, 0.994, 0.20], [4.110, 0.938, 0.08], [4.402, 0.910, 0.03], [4.482, 0.844, 0.03], [4.572, 0.651]],
    ceinture: [[0.000, 0.490], [0.150, 0.625, 0.1], [0.400, 0.752, 0.12], [0.580, 0.812, 0.15], [0.850, 0.858, 0.3], [1.300, 0.872, 0.3], [1.652, 0.877, 0.4], [2.750, 0.893, 0.4], [3.350, 0.944, 0.35], [3.850, 0.910, 0.3], [4.301, 0.803, 0.1], [4.572, 0.651]],
    vitres: [[1.790, 0.892], [1.960, 1.012], [2.120, 1.128], [2.250, 1.174], [2.440, 1.194], [2.700, 1.184], [2.960, 1.138], [3.190, 1.072], [3.355, 1.000], [3.375, 0.972], [3.310, 0.946], [2.700, 0.912]],
    // Ailes avant en crête au-dessus du capot, les mêmes que toute la génération : l'optique y est debout, donc ronde.
    torpilles: { crete: [[0, 0.470], [0.170, 0.625], [0.320, 0.742, 0.08], [0.500, 0.815, 0.12], [0.800, 0.866, 0.25], [1.250, 0.894, 0.3], [1.650, 0.912]], ecart: [[0, 0.640], [0.700, 0.650, 0.3], [1.650, 0.700]], pied: 0.16, retombee: 0.10, bandes: 10 },
    montants: [[2.780, 2.840, 0.030]], porte: 2.840, retro: [1, 0.34],
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, L = (a: number, b: number, c: number, d: number): Pt[] => [[a, c], [b, c], [b, d], [a, d]];
      // Optiques ovales dressées sur les ailes.
      optique992(o);
      // Radiateur central pleine largeur, montants, rideaux d'air et lame.
      zone(-1, { face: [[-0.1, 0.185], [0.56, 0.185], [0.63, 0.300], [0.56, 0.395], [-0.1, 0.405]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.245, 0.300, 0.350]) trait(-1, [[-0.1, y], [0.54, y]], 0.007, M.LAQUE, 0x30343b);
      for (const x of [0.20, 0.42]) zone(-1, { face: L(x, x + 0.016, 0.19, 0.40) }, M.LAQUE, 0x30343b);
      zone(-1, { face: [[0.72, 0.200], [1.1, 0.200], [1.1, 0.400], [0.76, 0.380]], cote: L(-0.1, 0.40, 0, 0.6) }, M.PLASTIQUE, NOIR);
      zone(-1, { cote: [[-0.1, 0.02], [0.68, 0.02], [0.68, 0.165], [-0.1, 0.180]] }, M.LAQUE, GRIS_NOIR);
      flanc(-1, [[0.271, 0.442], [0.411, 0.442], [0.411, 0.468], [0.271, 0.468]], M.CLIGNO, 0);
      cr.plaque(-1, 0.455, 0.26, 0.056, P.PC_AV);
      // Deux naseaux de capot, ouïes en escalier sur les ailes.
      zone(-1, { dessus: [[0.085, 0.501], [0.400, 0.421], [0.450, 0.561], [0.400, 0.862], [0.130, 0.962], [0.085, 0.902]] }, M.PLASTIQUE, NOIR);
      for (const d of [0.62, 0.74]) zone(-1, { dessus: [[0.10, d], [0.42, d - 0.05], [0.42, d - 0.03], [0.10, d + 0.02]] }, M.LAQUE, 0x3a3f47);
      for (const d of [0.84, 0.95, 1.06]) zone(-1, { dessus: [[0.66, d], [0.90, d + 0.06], [0.90, d + 0.115], [0.66, d + 0.060]], cote: L(0.7, 1.4, 0.70, 1.2) }, M.PLASTIQUE, NOIR);
      // Volets noirs autour des roues, bas de caisse, prise d'air de hanche.
      flanc(-1, [[0.441, 0.100], [0.662, 0.100], [0.662, 0.400], [0.561, 0.470]], M.LAQUE, GRIS_NOIR); flanc(-1, [[1.302, 0.470], [1.492, 0.470], [1.622, 0.100], [1.302, 0.100]], M.LAQUE, GRIS_NOIR);
      zone(-1, { cote: L(1.45, 3.20, 0.02, 0.180) }, M.LAQUE, GRIS_NOIR);
      flanc(-1, [[3.000, 0.560], [3.075, 0.540], [3.235, 0.745], [3.165, 0.765]], M.PLASTIQUE, NOIR);
      flanc(-1, [[3.860, 0.470], [4.031, 0.470], [4.171, 0.230], [4.171, 0.100], [3.860, 0.100]], M.LAQUE, GRIS_NOIR);
      // Bandeau de feux d'une hanche à l'autre, effilé sur l'aile.
      const cf: Pt[] = [[-0.1, 0.60], [0.10, 0.66], [0.54, 0.735], [0.40, 0.775], [-0.1, 0.80]];
      zone(1, { face: L(-0.1, 1.1, 0.660, 0.752), cote: cf }, M.LAQUE, NOIR); zone(1, { face: L(-0.1, 1.1, 0.686, 0.732), cote: cf }, M.FEU, ROUGE); trait(1, [[-0.1, 0.712], [1.1, 0.712]], 0.012, M.FEU, VIF, cf);
      zone(1, { face: L(0.62, 0.78, 0.666, 0.682), cote: cf }, M.CLIGNO, 0);
      // Jupe : fentes verticales de coin, diffuseur à lames.
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.300], [0.70, 0.335], [0.50, 0.410], [-0.1, 0.410]] }, M.PLASTIQUE, GRIS_NOIR);
      zone(1, { face: L(0.66, 1.1, 0.375, 0.455), cote: L(-0.1, 0.30, 0, 1) }, M.PLASTIQUE, NOIR); zone(1, { face: L(0.70, 1.1, 0.400, 0.425), cote: L(-0.1, 0.24, 0, 1) }, M.FEU, 0xa01018);
      for (const x of [0.20, 0.34, 0.48]) zone(1, { face: L(x, x + 0.014, 0.10, 0.33) }, M.LAQUE, 0x3a3f47);
      cr.plaque(1, 0.545, 0.26, 0.056, P.PC_AR);
      // Grille du capot moteur.
      for (const d of [0.62, 0.56, 0.50]) zone(1, { dessus: [[-0.1, d], [0.40, d], [0.40, d + 0.030], [-0.1, d + 0.030]] }, M.PLASTIQUE, NOIR);
    },
    pieces: (o) => {
      const { so, c } = o.ca, plat = (pts: readonly Pt[], x: number, e: number) => so.geo(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), { depth: e, bevelEnabled: false }).translate(0, 0, -e / 2).rotateY(-Math.PI / 2), M.LAQUE, GRIS_NOIR, new THREE.Matrix4().makeTranslation(x, 0, c.zAv), P.AILERON);
      o.visiere(4.10, 4.46, 0.022, 0.020, 0.60, M.PEINTURE, o.ca.couleur, 14, 0.10);
      // Aileron col de cygne : mâts devant puis au-dessus de la lame, volet arrière, grandes dérives.
      o.aile(4.101, 4.442, 1.337, 0.860, 0.022, M.LAQUE, GRIS_NOIR, [], 1, 0); o.aile(4.452, 4.602, 1.373, 0.860, 0.014, M.LAQUE, GRIS_NOIR, [], 1, 0);
      for (const s of [-1, 1]) {
        plat([[3.80, 0.93], [3.95, 0.90], [4.06, 1.20], [4.07, 1.325], [4.12, 1.360], [4.32, 1.335], [4.34, 1.365], [4.12, 1.405], [4.01, 1.360], [3.96, 1.230]], s * 0.36, 0.022);
        plat([[4.07, 1.200], [4.14, 1.130], [4.44, 1.190], [4.66, 1.330], [4.64, 1.385], [4.10, 1.335]], s * 0.865, 0.014);
      }
      o.sortie(0.066, 0.270, 0.050, 0.03);
    },
  },
};
