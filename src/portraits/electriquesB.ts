// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Portraits de cinq électriques populaires (2023-2026), profils relevés sur photo de côté. Mode d'emploi en tête d'autoPortraits.ts.
 */
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { BLANC, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

const ORANGE = 0xe8780e, FUME = 0x1a0c10, ARGENT = 0xc9ced5, LAME = 0x3a3f47, SOMBRE = 0x9a1018;
const R = (x0: number, x1: number, y0: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const poignee = (o: Outils, d: number, y: number) => o.flanc(-1, [[d - 0.085, y - 0.012], [d + 0.085, y - 0.010], [d + 0.085, y + 0.014], [d - 0.085, y + 0.012]], M.LAQUE, NOIR);
/** Répétiteur d'aile. */
const repetiteur = (o: Outils, d: number, y: number) => o.flanc(-1, [[d, y], [d + 0.08, y + 0.004], [d + 0.08, y + 0.024], [d, y + 0.02]], M.CLIGNO, ORANGE);

export const ELECTRIQUES_B: Record<string, Portrait> = {
  clairiere: {
    // Familiale haute : pavillon noir, custode relevée, calandre semée de losanges, chevrons de lumière aux coins, feux en flèche.
    archesPleines: true, levreBrute: true, lisereArche: 0.062, sansPoignee: true, pli: 0.01,
    profil: [[0, 0.62], [0.05, 0.79, 0.03], [0.20, 0.89, 0.08], [0.60, 0.975, 0.2], [1.17, 1.05, 0.05], [1.92, 1.465, 0.18], [2.40, 1.555, 0.3], [2.90, 1.571, 0.4], [3.50, 1.535, 0.3], [4.07, 1.44, 0.07], [4.36, 1.14, 0.05], [4.43, 0.98, 0.04], [4.47, 0.66]],
    ceinture: [[0, 0.64], [0.22, 0.83, 0.1], [0.65, 0.95, 0.25], [1.25, 1.02, 0.3], [2.40, 1.06, 0.4], [3.25, 1.12, 0.3], [3.95, 1.20, 0.2], [4.47, 1.02]],
    vitres: [[1.45, 1.075], [1.95, 1.375], [2.40, 1.455], [2.95, 1.47], [3.50, 1.435], [3.90, 1.355], [3.70, 1.235], [3.15, 1.14], [2.30, 1.105]],
    montants: [[2.45, 2.51, 0.055], [3.40, 3.46, 0.02]], porte: 2.45,
    visage: (o) => {
      const { zone, trait, flanc, cr } = o;
      zone(-1, { dessus: R(-0.1, 1, 1.90, 4.05), cote: [[1.85, 1.43], [2.4, 1.49], [3.0, 1.505], [3.6, 1.46], [4.1, 1.385], [4.2, 1.7], [1.85, 1.7]] }, M.LAQUE, NOIR);
      // Calandre : bandeau sombre semé de losanges argentés.
      zone(-1, { face: [[-0.1, 0.555], [0.50, 0.555], [0.62, 0.64], [0.56, 0.735], [-0.1, 0.735]] }, M.LAQUE, 0x2a2e35);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const x = 0.04 + i * 0.09 + (j % 2) * 0.045, y = 0.585 + j * 0.052; if (x < 0.52) zone(-1, { face: [[x - 0.022, y], [x, y - 0.018], [x + 0.022, y], [x, y + 0.018]] }, M.CHROME, ARGENT); }
      // Phares fins prolongés d'un trait vers le centre.
      const c: Pt[] = [[-0.1, 0.5], [0.30, 0.6], [0.45, 0.75], [0.45, 0.95], [-0.1, 0.95]];
      zone(-1, { face: [[0.42, 0.775], [0.60, 0.745], [0.90, 0.76], [0.93, 0.835], [0.45, 0.825]], cote: c }, M.LAQUE, NOIR);
      zone(-1, { face: [[0.55, 0.775], [0.87, 0.785], [0.88, 0.815], [0.57, 0.808]], cote: c }, M.PHARE, 0xdfe6ee);
      trait(-1, [[0.10, 0.782], [0.45, 0.800]], 0.008, M.CHROME, ARGENT);
      // Chevrons verticaux aux coins du bouclier.
      zone(-1, { face: [[0.66, 0.30], [0.86, 0.33], [0.90, 0.70], [0.74, 0.66]], cote: R(-0.1, 0.45, 0.2, 0.75) }, M.LAQUE, NOIR);
      for (const y of [0.40, 0.47, 0.54, 0.61]) trait(-1, [[0.745, y - 0.045], [0.83, y + 0.02]], 0.017, M.PHARE, BLANC, R(-0.1, 0.45, 0.2, 0.75));
      repetiteur(o, 1.25, 0.70);
      zone(-1, { face: [[-0.1, 0.30], [0.52, 0.31], [0.60, 0.43], [-0.1, 0.45]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.05], [1.0, 0.05], [1.0, 0.27], [-0.1, 0.27]] }, M.PLASTIQUE, GRIS_NOIR);
      trait(-1, [[-0.1, 0.275], [0.66, 0.28]], 0.012, M.CHROME, ARGENT);
      cr.plaque(-1, 0.49, 0.25, 0.052, P.PC_AV);
      // Protections basses et poignées.
      flanc(-1, [[1.20, 0.08], [3.30, 0.08], [3.30, 0.34], [1.20, 0.32]], M.PLASTIQUE, GRIS_NOIR);
      flanc(-1, [[1.30, 0.30], [3.25, 0.32], [3.25, 0.335], [1.30, 0.315]], M.CHROME, ARGENT);
      poignee(o, 2.25, 0.92); poignee(o, 3.22, 0.965);
      // Feux en flèche : barre horizontale ouverte en deux branches vers l'intérieur.
      const cf: Pt[] = [[-0.1, 0.7], [0.30, 0.8], [0.45, 1.0], [0.40, 1.3], [-0.1, 1.3]];
      zone(1, { face: [[0.38, 0.975], [0.56, 0.90], [0.94, 0.985], [0.94, 1.085], [0.56, 1.075]], cote: cf }, M.LAQUE, FUME);
      trait(1, [[0.90, 1.035], [0.64, 1.02], [0.42, 0.975]], 0.026, M.FEU, VIF, cf);
      trait(1, [[0.64, 1.02], [0.50, 1.06]], 0.020, M.FEU, VIF, cf);
      trait(1, [[0.64, 1.02], [0.56, 0.935]], 0.018, M.FEU, ROUGE, cf);
      zone(1, { face: R(0.82, 0.90, 0.995, 1.012), cote: cf }, M.CLIGNO, ORANGE);
      zone(1, { face: [[-0.1, 0.05], [0.96, 0.05], [0.96, 0.50], [0.66, 0.56], [-0.1, 0.56]], cote: [[-0.1, 0], [0.40, 0], [0.30, 0.50], [-0.1, 0.56]] }, M.PLASTIQUE, GRIS_NOIR);
      trait(1, [[-0.1, 0.34], [0.60, 0.34]], 0.016, M.CHROME, ARGENT);
      zone(1, { face: R(0.64, 0.82, 0.43, 0.455) }, M.FEU, SOMBRE);
      cr.plaque(1, 0.72, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => o.visiere(4.00, 4.20, -0.012, 0.03, 0.62, M.LAQUE, NOIR),
  },
  grelot: {
    // Petit œuf à cinq portes : feux en demi-lune cerclés, ouïes noires au bas du pare-brise, boutons ronds aux coins, hayon vitré noir.
    archesPleines: true, levreBrute: true, lisereArche: 0.04, sansPoignee: true,
    profil: [[0, 0.58], [0.05, 0.73, 0.03], [0.18, 0.84, 0.1], [0.50, 0.93, 0.25], [0.95, 1.02, 0.1], [1.62, 1.37, 0.3], [2.05, 1.475, 0.35], [2.50, 1.491, 0.4], [3.05, 1.45, 0.3], [3.42, 1.36, 0.08], [3.67, 1.04, 0.1], [3.75, 0.86, 0.06], [3.789, 0.62]],
    ceinture: [[0, 0.60], [0.20, 0.78, 0.15], [0.60, 0.89, 0.3], [1.20, 0.97, 0.3], [2.30, 0.99, 0.4], [3.10, 1.04, 0.3], [3.50, 1.03, 0.2], [3.789, 0.88]],
    vitres: [[1.25, 0.99], [1.72, 1.30], [2.10, 1.385], [2.60, 1.395], [3.02, 1.35], [3.22, 1.22], [3.12, 1.07], [2.30, 1.03]],
    montants: [[2.15, 2.21, 0.05], [2.92, 2.96, 0.022]], porte: 2.15,
    lunette: { face: [[-0.1, 1.02], [0.56, 1.02], [0.60, 1.08], [0.54, 1.33], [0.44, 1.37], [-0.1, 1.38]] },
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      // Ouïes du capot : bande noire au pied du pare-brise, trois fentes argentées.
      zone(-1, { dessus: [[-0.1, 0.70], [0.34, 0.72], [0.50, 0.98], [-0.1, 0.98]] }, M.PLASTIQUE, NOIR);
      for (const x of [0.06, 0.19, 0.32]) zone(-1, { dessus: R(x - 0.035, x + 0.035, 0.80, 0.90) }, M.LAQUE, LAME);
      // Phares en demi-lune : coque noire, arc de jour, foyer.
      const cx = 0.55, cy = 0.665, demi = (rx: number, ry: number, bas: number): Pt[] => [[cx - rx, cy - bas], ...Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 - i / 8); return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as Pt; }), [cx + rx, cy - bas]];
      const c: Pt[] = R(-0.1, 0.65, 0.4, 1.0);
      zone(-1, { face: demi(0.165, 0.165, 0.035), cote: c }, M.LAQUE, NOIR);
      zone(-1, { face: demi(0.14, 0.14, 0.02), cote: c }, M.PHARE, BLANC);
      zone(-1, { face: demi(0.082, 0.082, 0.008), cote: c }, M.LAQUE, 0x2a2f37);
      rond(-1, cx, cy + 0.035, 0.045, 0.04, M.PHARE, 0xc9d0d8, 12, c);
      zone(-1, { face: R(cx - 0.12, cx + 0.12, cy - 0.032, cy - 0.014), cote: c }, M.PHARE, BLANC);
      trait(-1, [[-0.1, 0.69], [0.34, 0.695]], 0.012, M.PLASTIQUE, NOIR);
      // Boutons ronds des coins du bouclier.
      rond(-1, 0.63, 0.46, 0.062, 0.082, M.LAQUE, NOIR, 16, R(-0.1, 0.4, 0.3, 0.6));
      repetiteur(o, 1.05, 0.66);
      zone(-1, { face: [[-0.1, 0.20], [0.54, 0.20], [0.60, 0.34], [-0.1, 0.36]] }, M.PLASTIQUE, NOIR);
      for (const x of [0.1, 0.22, 0.34, 0.46]) zone(-1, { face: R(x - 0.008, x + 0.008, 0.23, 0.32) }, M.LAQUE, LAME);
      zone(-1, { face: [[-0.1, 0.05], [1.0, 0.05], [1.0, 0.19], [-0.1, 0.19]] }, M.PLASTIQUE, GRIS_NOIR);
      cr.plaque(-1, 0.46, 0.24, 0.052, P.PC_AV);
      flanc(-1, [[1.05, 0.08], [2.95, 0.08], [2.95, 0.27], [1.05, 0.25]], M.PLASTIQUE, GRIS_NOIR);
      poignee(o, 1.98, 0.85);
      // Feux arrière : la même demi-lune, cerclée de rouge.
      const cf: Pt[] = R(-0.1, 0.42, 0.7, 1.3), rx = 0.62, ry = 0.90, d2 = (a: number, h: number, bas: number): Pt[] => [[rx - a, ry - bas], ...Array.from({ length: 9 }, (_, i) => { const t = Math.PI * (1 - i / 8); return [rx + Math.cos(t) * a, ry + Math.sin(t) * h] as Pt; }), [rx + a, ry - bas]];
      zone(1, { face: d2(0.135, 0.16, 0.085), cote: cf }, M.LAQUE, NOIR);
      zone(1, { face: d2(0.11, 0.135, 0.06), cote: cf }, M.FEU, VIF);
      zone(1, { face: d2(0.072, 0.09, 0.028), cote: cf }, M.LAQUE, FUME);
      for (const x of [-0.042, 0, 0.042]) rond(1, rx + x, ry - 0.005, 0.015, 0.022, M.FEU, x ? ROUGE : BLANC, 10, cf);
      zone(1, { face: [[-0.1, 1.335], [0.5, 1.325], [0.5, 1.36], [-0.1, 1.37]] }, M.LAQUE, NOIR);
      rond(1, 0.62, 0.55, 0.06, 0.08, M.LAQUE, NOIR, 16, R(-0.1, 0.34, 0.4, 0.7));
      zone(1, { face: [[-0.1, 0.05], [0.95, 0.05], [0.95, 0.36], [0.70, 0.40], [-0.1, 0.40]], cote: [[-0.1, 0], [0.30, 0], [0.24, 0.36], [-0.1, 0.40]] }, M.PLASTIQUE, GRIS_NOIR);
      zone(1, { face: R(0.56, 0.76, 0.30, 0.325) }, M.FEU, SOMBRE);
      cr.plaque(1, 0.62, 0.25, 0.052, P.PC_AR);
    },
    pieces: (o) => o.visiere(3.34, 3.52, -0.012, 0.028, 0.50, M.LAQUE, NOIR),
  },
  genette: {
    // Citadine haute au cordeau : toit noir, rampes de jour à trois segments, large bouclier noir à sabot clair, feux verticaux.
    archesPleines: true, levreBrute: true, lisereArche: 0.075, sansPoignee: true, pli: 0.01,
    profil: [[0, 0.68], [0.04, 0.88, 0.03], [0.16, 0.965, 0.07], [0.60, 1.035, 0.25], [1.12, 1.09, 0.05], [1.74, 1.49, 0.14], [2.15, 1.565, 0.25], [2.70, 1.577, 0.5], [3.45, 1.555, 0.3], [3.78, 1.48, 0.07], [3.93, 1.10, 0.07], [3.985, 0.90, 0.04], [4.015, 0.66]],
    ceinture: [[0, 0.70], [0.20, 0.92, 0.08], [0.60, 1.01, 0.2], [1.20, 1.07, 0.3], [2.40, 1.085, 0.4], [3.30, 1.11, 0.3], [3.80, 1.12, 0.1], [4.015, 0.96]],
    vitres: [[1.35, 1.095], [1.83, 1.42], [2.20, 1.475], [3.00, 1.48], [3.45, 1.455], [3.52, 1.35], [3.40, 1.14], [2.30, 1.12]],
    montants: [[2.34, 2.40, 0.055], [3.15, 3.22, 0.03]], porte: 2.34,
    visage: (o) => {
      const { zone, trait, flanc, cr } = o;
      // Toit et montants laqués noir.
      zone(-1, { dessus: R(-0.1, 1, 1.75, 3.85), cote: [[1.70, 1.45], [2.1, 1.505], [3.45, 1.50], [3.85, 1.43], [3.95, 1.75], [1.70, 1.75]] }, M.LAQUE, NOIR);
      // Rampe haute et trois segments empilés.
      const c: Pt[] = R(-0.1, 0.42, 0.55, 1.1);
      zone(-1, { face: [[0.40, 0.80], [0.86, 0.79], [0.90, 0.92], [0.44, 0.915]], cote: c }, M.LAQUE, NOIR);
      for (const [y, x0] of [[0.812, 0.62], [0.848, 0.56], [0.884, 0.50]]) zone(-1, { face: R(x0, 0.86, y, y + 0.02), cote: c }, M.PHARE, BLANC);
      zone(-1, { face: [[-0.1, 0.855], [0.42, 0.860], [0.42, 0.885], [-0.1, 0.885]] }, M.CHROME, ARGENT);
      zone(-1, { face: [[0.60, 0.66], [0.84, 0.68], [0.84, 0.72], [0.62, 0.715]], cote: c }, M.PHARE, 0x8f98a4);
      repetiteur(o, 1.20, 0.76);
      // Bouclier : grande bouche noire, sabot clair, prises de coin.
      zone(-1, { face: [[-0.1, 0.36], [0.48, 0.36], [0.62, 0.52], [0.50, 0.66], [-0.1, 0.66]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.43, 0.50, 0.57]) trait(-1, [[-0.1, y], [0.46, y]], 0.008, M.LAQUE, LAME);
      zone(-1, { face: [[0.68, 0.34], [0.92, 0.36], [0.90, 0.58], [0.72, 0.56]], cote: R(-0.1, 0.40, 0.2, 0.7) }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.05], [1.0, 0.05], [1.0, 0.33], [-0.1, 0.33]] }, M.PLASTIQUE, GRIS_NOIR);
      zone(-1, { face: [[-0.1, 0.20], [0.48, 0.20], [0.56, 0.31], [-0.1, 0.31]] }, M.CHROME, 0x9aa0a8);
      cr.plaque(-1, 0.735, 0.25, 0.052, P.PC_AV);
      // Protections de flanc, coques de couleur claire et pastille de custode.
      flanc(-1, [[1.15, 0.10], [3.00, 0.10], [3.00, 0.40], [1.15, 0.37]], M.PLASTIQUE, GRIS_NOIR);
      flanc(-1, [[3.24, 1.14], [3.40, 1.15], [3.44, 1.28], [3.28, 1.28]], M.CHROME, ARGENT);
      poignee(o, 2.18, 0.95); poignee(o, 3.00, 0.975);
      // Feux verticaux à deux pavés dans un cadre noir.
      const cf: Pt[] = R(-0.1, 0.32, 0.8, 1.45);
      zone(1, { face: R(0.62, 0.90, 0.84, 1.20), cote: cf }, M.LAQUE, NOIR);
      zone(1, { face: R(0.66, 0.86, 1.06, 1.17), cote: cf }, M.FEU, VIF);
      zone(1, { face: R(0.66, 0.86, 0.87, 0.96), cote: cf }, M.FEU, ROUGE);
      zone(1, { face: R(0.66, 0.73, 0.96, 1.06), cote: cf }, M.FEU, VIF);
      zone(1, { face: R(0.76, 0.86, 0.99, 1.03), cote: cf }, M.CLIGNO, ORANGE);
      zone(1, { face: R(-0.1, 0.62, 0.99, 1.05) }, M.LAQUE, NOIR);
      zone(1, { face: [[-0.1, 0.05], [0.96, 0.05], [0.96, 0.58], [0.70, 0.62], [-0.1, 0.62]], cote: [[-0.1, 0], [0.34, 0], [0.26, 0.56], [-0.1, 0.62]] }, M.PLASTIQUE, GRIS_NOIR);
      zone(1, { face: [[-0.1, 0.30], [0.46, 0.30], [0.52, 0.40], [-0.1, 0.40]] }, M.CHROME, 0x9aa0a8);
      zone(1, { face: R(0.62, 0.82, 0.48, 0.505) }, M.FEU, SOMBRE);
      cr.plaque(1, 0.80, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => o.visiere(3.68, 3.86, -0.012, 0.03, 0.58, M.LAQUE, NOIR),
  },
  lucane: {
    // Citadine basse et nerveuse : trois griffes de lumière à chaque coin, calandre teinte caisse en tirets, bandeau arrière noir.
    archesPleines: true, levreBrute: true, lisereArche: 0.045, sansPoignee: true, pli: 0.014,
    creux: [[1.95, 0.52, 0.62, 0.09, 0.012]],
    profil: [[0, 0.60], [0.04, 0.75, 0.03], [0.18, 0.84, 0.08], [0.65, 0.93, 0.25], [1.22, 0.985, 0.05], [2.00, 1.355, 0.2], [2.40, 1.42, 0.3], [2.85, 1.43, 0.4], [3.35, 1.39, 0.2], [3.70, 1.27, 0.08], [3.95, 1.06, 0.05], [4.01, 0.92, 0.04], [4.055, 0.64]],
    ceinture: [[0, 0.62], [0.18, 0.80, 0.1], [0.60, 0.90, 0.25], [1.25, 0.96, 0.3], [2.30, 0.98, 0.4], [3.10, 1.04, 0.3], [3.75, 1.08, 0.2], [4.055, 0.95]],
    vitres: [[1.42, 0.985], [2.00, 1.275], [2.42, 1.335], [2.95, 1.335], [3.32, 1.29], [3.52, 1.19], [3.30, 1.085], [2.30, 1.02]],
    montants: [[2.33, 2.39, 0.05], [3.12, 3.18, 0.03]], porte: 2.33,
    visage: (o) => {
      const { zone, trait, flanc, cr } = o;
      zone(-1, { dessus: R(-0.1, 1, 2.05, 3.60), cote: [[2.0, 1.33], [2.4, 1.375], [3.0, 1.38], [3.6, 1.29], [3.7, 1.6], [2.0, 1.6]] }, M.LAQUE, NOIR);
      // Calandre large, à fond sombre et tirets teinte caisse.
      zone(-1, { face: [[-0.1, 0.36], [0.44, 0.36], [0.62, 0.66], [-0.1, 0.66]] }, M.LAQUE, 0x15171b);
      for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) { const x = 0.05 + k * 0.12 + (j % 2) * 0.06, y = 0.41 + j * 0.065; if (x < 0.36 + j * 0.05) zone(-1, { face: R(x - 0.03, x + 0.03, y, y + 0.018) }, M.LAQUE, o.ca.couleur); }
      // Phares fins et effilés sur l'aile.
      const c: Pt[] = R(-0.1, 0.46, 0.55, 1.0);
      zone(-1, { face: [[0.42, 0.72], [0.80, 0.75], [0.88, 0.84], [0.50, 0.805]], cote: c }, M.LAQUE, NOIR);
      zone(-1, { face: [[0.52, 0.745], [0.79, 0.768], [0.82, 0.808], [0.55, 0.787]], cote: c }, M.PHARE, 0xc9d0d8);
      // Trois griffes verticales.
      const g: Pt[] = R(-0.1, 0.34, 0.2, 0.75);
      zone(-1, { face: [[0.58, 0.30], [0.90, 0.34], [0.86, 0.66], [0.66, 0.66]], cote: g }, M.LAQUE, NOIR);
      for (const x of [0.66, 0.735, 0.81]) trait(-1, [[x - 0.03, 0.36], [x + 0.02, 0.62]], 0.022, M.PHARE, BLANC, g);
      repetiteur(o, 1.25, 0.68);
      zone(-1, { face: [[-0.1, 0.05], [1.0, 0.05], [1.0, 0.27], [-0.1, 0.27]] }, M.PLASTIQUE, GRIS_NOIR);
      cr.plaque(-1, 0.305, 0.25, 0.052, P.PC_AV);
      flanc(-1, [[1.15, 0.08], [3.05, 0.08], [3.05, 0.27], [1.15, 0.25]], M.LAQUE, NOIR);
      poignee(o, 2.15, 0.87); poignee(o, 3.00, 0.90);
      // Bandeau noir d'un feu à l'autre, trois griffes rouges à chaque bout.
      const cf: Pt[] = R(-0.1, 0.40, 0.7, 1.2);
      zone(1, { face: [[-0.1, 0.855], [0.82, 0.85], [0.87, 0.99], [-0.1, 0.995]] }, M.LAQUE, NOIR);
      for (const x of [0.52, 0.63, 0.74]) trait(1, [[x - 0.015, 0.885], [x + 0.02, 0.962], [x + 0.075, 0.966]], 0.024, M.FEU, VIF, cf);
      trait(1, [[0.20, 0.875], [0.44, 0.875]], 0.008, M.FEU, ROUGE);
      zone(1, { face: R(0.45, 0.50, 0.87, 0.89), cote: cf }, M.CLIGNO, ORANGE);
      zone(1, { face: [[-0.1, 0.05], [0.94, 0.05], [0.94, 0.40], [0.66, 0.47], [-0.1, 0.47]], cote: [[-0.1, 0], [0.34, 0], [0.26, 0.42], [-0.1, 0.47]] }, M.LAQUE, NOIR);
      zone(1, { face: R(0.58, 0.80, 0.34, 0.365) }, M.FEU, SOMBRE);
      cr.plaque(1, 0.66, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => o.visiere(3.55, 3.80, 0.0, 0.032, 0.55, M.LAQUE, NOIR),
  },
  mugur: {
    // Petit baroudeur de ville : bandeau avant noir barré de traits clairs, protections de portes, sabots, feux en Y et bandeau arrière.
    archesPleines: true, levreBrute: true, lisereArche: 0.07, sansPoignee: true,
    profil: [[0, 0.66], [0.04, 0.83, 0.03], [0.15, 0.91, 0.07], [0.50, 0.97, 0.2], [0.98, 1.02, 0.05], [1.50, 1.36, 0.14], [1.88, 1.46, 0.25], [2.40, 1.489, 0.4], [2.95, 1.46, 0.3], [3.32, 1.39, 0.08], [3.56, 1.07, 0.07], [3.66, 0.90, 0.05], [3.701, 0.64]],
    ceinture: [[0, 0.68], [0.18, 0.87, 0.08], [0.55, 0.94, 0.2], [1.10, 1.00, 0.3], [2.20, 1.02, 0.4], [3.00, 1.05, 0.3], [3.45, 1.07, 0.1], [3.701, 0.92]],
    vitres: [[1.18, 1.025], [1.60, 1.31], [1.95, 1.385], [2.55, 1.395], [3.00, 1.355], [3.12, 1.25], [3.00, 1.085], [2.10, 1.045]],
    montants: [[2.08, 2.14, 0.05], [2.82, 2.88, 0.028]], porte: 2.08,
    visage: (o) => {
      const { zone, trait, flanc, cr } = o;
      // Bandeau noir d'une aile à l'autre, traits de lumière en pointillé et fourches.
      const c: Pt[] = R(-0.1, 0.36, 0.55, 1.0);
      zone(-1, { face: [[-0.1, 0.735], [0.74, 0.735], [0.80, 0.80], [0.78, 0.87], [-0.1, 0.87]], cote: c }, M.LAQUE, NOIR);
      for (const x of [0.07, 0.22, 0.37]) zone(-1, { face: R(x - 0.052, x + 0.052, 0.782, 0.806) }, M.CHROME, ARGENT);
      trait(-1, [[0.47, 0.815], [0.62, 0.815], [0.74, 0.845]], 0.022, M.PHARE, BLANC, c);
      trait(-1, [[0.62, 0.815], [0.73, 0.775]], 0.018, M.PHARE, BLANC, c);
      // Projecteurs dans le bouclier.
      zone(-1, { face: [[0.48, 0.56], [0.74, 0.57], [0.72, 0.68], [0.50, 0.66]], cote: R(-0.1, 0.34, 0.45, 0.75) }, M.LAQUE, NOIR);
      zone(-1, { face: R(0.55, 0.68, 0.59, 0.645), cote: R(-0.1, 0.34, 0.45, 0.75) }, M.PHARE, 0xc9d0d8);
      repetiteur(o, 1.08, 0.72);
      zone(-1, { face: [[-0.1, 0.34], [0.46, 0.34], [0.54, 0.50], [-0.1, 0.50]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.05], [1.0, 0.05], [1.0, 0.32], [-0.1, 0.32]] }, M.PLASTIQUE, GRIS_NOIR);
      zone(-1, { face: [[-0.1, 0.20], [0.40, 0.20], [0.48, 0.31], [-0.1, 0.31]] }, M.CHROME, 0x9aa0a8);
      cr.plaque(-1, 0.645, 0.24, 0.052, P.PC_AV);
      // Protections de bas de porte et de caisse.
      flanc(-1, [[1.05, 0.10], [2.80, 0.10], [2.80, 0.30], [1.05, 0.28]], M.PLASTIQUE, GRIS_NOIR);
      flanc(-1, [[1.22, 0.50], [2.66, 0.51], [2.72, 0.62], [1.22, 0.61]], M.PLASTIQUE, GRIS_NOIR);
      poignee(o, 1.92, 0.90); poignee(o, 2.72, 0.92);
      // Feux en Y et bandeau noir de hayon.
      const cf: Pt[] = R(-0.1, 0.34, 0.75, 1.25);
      zone(1, { face: [[-0.1, 0.875], [0.76, 0.87], [0.78, 1.01], [-0.1, 1.00]] }, M.LAQUE, NOIR);
      trait(1, [[0.78, 0.945], [0.60, 0.94], [0.47, 0.99]], 0.042, M.FEU, VIF, cf);
      trait(1, [[0.60, 0.94], [0.47, 0.89]], 0.038, M.FEU, ROUGE, cf);
      zone(1, { face: R(0.66, 0.74, 0.895, 0.912), cote: cf }, M.CLIGNO, ORANGE);
      zone(1, { face: [[-0.1, 0.05], [0.92, 0.05], [0.92, 0.50], [0.66, 0.54], [-0.1, 0.54]], cote: [[-0.1, 0], [0.30, 0], [0.22, 0.48], [-0.1, 0.54]] }, M.PLASTIQUE, GRIS_NOIR);
      zone(1, { face: [[-0.1, 0.28], [0.40, 0.28], [0.46, 0.38], [-0.1, 0.38]] }, M.CHROME, 0x9aa0a8);
      zone(1, { face: R(0.56, 0.72, 0.43, 0.455) }, M.FEU, SOMBRE);
      cr.plaque(1, 0.73, 0.25, 0.052, P.PC_AR);
    },
    pieces: (o) => o.visiere(3.24, 3.42, -0.012, 0.028, 0.48, M.PEINTURE, o.ca.couleur),
  },
  tison: {
    // Néo-rétro : toit noir, optiques carrées à paupière, fente de calandre, témoin de charge sur le capot, feux verticaux.
    archesPleines: true, levreBrute: true, lisereArche: 0.035, sansPoignee: "arriere", pli: 0.012,
    creux: [[1.94, 0.36, 0.54, 0.07, 0.010]],
    profil: [[0, 0.60], [0.04, 0.765, 0.03], [0.16, 0.88, 0.08], [0.54, 0.95, 0.2], [1.05, 0.98, 0.05], [1.76, 1.455, 0.16], [2.22, 1.498, 0.36], [2.90, 1.487, 0.3], [3.40, 1.44, 0.06], [3.77, 1.05, 0.06], [3.89, 0.94, 0.04], [3.922, 0.73]],
    ceinture: [[0, 0.62], [0.18, 0.81, 0.1], [0.54, 0.94, 0.22], [1.06, 0.955, 0.25], [2.06, 0.98, 0.3], [2.90, 1.015, 0.26], [3.48, 1.02, 0.2], [3.922, 0.93]],
    vitres: [[1.20, 0.975], [1.77, 1.342], [2.02, 1.392], [2.51, 1.402], [3.02, 1.377], [3.25, 1.30], [3.31, 1.17], [3.20, 1.04], [2.16, 1.005]],
    montants: [[2.18, 2.22, 0.052], [2.98, 3.02, 0.028]], porte: 2.18,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      zone(-1, { dessus: R(-0.1, 0.95, 1.72, 3.48), cote: [[1.66, 1.39], [1.92, 1.44], [2.42, 1.455], [3.05, 1.43], [3.48, 1.375], [3.55, 1.65], [1.68, 1.65]] }, M.LAQUE, NOIR);
      // Témoin de charge au bout du capot.
      zone(-1, { dessus: R(-0.1, 0.075, 0.30, 0.52) }, M.LAQUE, NOIR);
      zone(-1, { dessus: R(-0.1, 0.045, 0.35, 0.47) }, M.PHARE, 0xd8e8f8);
      // Optiques carrées arrondies, barrées d'une paupière sombre.
      const c: Pt[] = R(-0.1, 0.40, 0.55, 1.0);
      zone(-1, { face: [[0.47, 0.675], [0.82, 0.69], [0.86, 0.83], [0.80, 0.87], [0.49, 0.855]], cote: c }, M.LAQUE, NOIR);
      zone(-1, { face: [[0.51, 0.70], [0.79, 0.712], [0.82, 0.80], [0.52, 0.79]], cote: c }, M.PHARE, 0xb8c0ca);
      rond(-1, 0.66, 0.745, 0.052, 0.045, M.PHARE, BLANC, 14, c);
      trait(-1, [[0.49, 0.822], [0.81, 0.836]], 0.02, M.PHARE, BLANC, c);
      // Fente entre les phares, feux de bouclier en virgule, bouche basse.
      zone(-1, { face: [[-0.1, 0.735], [0.44, 0.735], [0.44, 0.785], [-0.1, 0.785]] }, M.LAQUE, NOIR);
      trait(-1, [[-0.1, 0.76], [0.42, 0.76]], 0.008, M.CHROME, ARGENT);
      zone(-1, { face: [[0.66, 0.40], [0.80, 0.42], [0.80, 0.56], [0.68, 0.54]], cote: R(-0.1, 0.34, 0.3, 0.65) }, M.LAQUE, NOIR);
      trait(-1, [[0.70, 0.535], [0.77, 0.525], [0.765, 0.44]], 0.018, M.PHARE, BLANC, R(-0.1, 0.34, 0.3, 0.65));
      zone(-1, { face: [[-0.1, 0.23], [0.56, 0.23], [0.64, 0.34], [-0.1, 0.37]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.05], [0.92, 0.05], [0.92, 0.17], [-0.1, 0.17]] }, M.LAQUE, GRIS_NOIR);
      cr.plaque(-1, 0.48, 0.25, 0.052, P.PC_AV);
      flanc(-1, [[1.10, 0.06], [3.00, 0.06], [3.00, 0.23], [1.10, 0.215]], M.LAQUE, GRIS_NOIR);
      flanc(-1, [[1.98, 0.86], [2.12, 0.862], [2.12, 0.886], [1.98, 0.884]], M.LAQUE, NOIR);
      repetiteur(o, 1.16, 0.64);
      // Feux verticaux hauts, cadre sombre et deux pavés rouges.
      const cf: Pt[] = R(-0.1, 0.30, 0.68, 1.22);
      zone(1, { face: [[0.66, 0.74], [0.90, 0.73], [0.90, 1.13], [0.70, 1.15]], cote: cf }, M.LAQUE, NOIR);
      zone(1, { face: R(0.70, 0.86, 0.94, 1.09), cote: cf }, M.FEU, VIF);
      zone(1, { face: R(0.74, 0.82, 0.98, 1.05), cote: cf }, M.LAQUE, FUME);
      zone(1, { face: R(0.70, 0.86, 0.79, 0.89), cote: cf }, M.FEU, ROUGE);
      zone(1, { face: R(0.72, 0.84, 0.905, 0.928), cote: cf }, M.CLIGNO, ORANGE);
      zone(1, { face: [[-0.1, 0.05], [0.90, 0.05], [0.90, 0.33], [0.66, 0.37], [-0.1, 0.37]], cote: [[-0.1, 0], [0.34, 0], [0.28, 0.34], [-0.1, 0.37]] }, M.LAQUE, GRIS_NOIR);
      zone(1, { face: R(0.60, 0.78, 0.29, 0.315) }, M.FEU, SOMBRE);
      cr.plaque(1, 0.62, 0.25, 0.052, P.PC_AR);
    },
    pieces: (o) => o.visiere(3.33, 3.54, -0.014, 0.03, -0.03, M.LAQUE, NOIR),
  },
};

