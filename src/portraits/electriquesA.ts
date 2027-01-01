// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Électriques courantes de la route : SUV familial tchèque, citadine, berline et compacte chinoises, deux coréennes.
 * Profils relevés sur photos de côté, faces et poupes d'après photos ; aucun emblème réel.
 */
import * as THREE from "three";
import { M, N, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { BLANC, GRENAT, GRIS_NOIR, NOIR, VIF } from "./teintes.ts";

const ORANGE = 0xe8780e, SATIN = 0xc9ced5, FUME = 0x1b1f26, VERRE = 0x0a0c10, LAME = 0x33373e;
const R = (a0: number, a1: number, b0: number, b1: number): Pt[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
/** Limite en profondeur d'une optique : sans elle, une zone vue de face file jusqu'à la roue. */
const bout = (p: number, y0: number, y1: number) => R(-0.1, p, y0, y1);
/** Pavillon noir : verre continu sur le toit entre deux arches couleur caisse. */
function toitNoir(o: Outils, marge = 0.09) {
  const { so, c } = o.ca, z0 = c.zHaut - 0.07, z1 = c.zFin + 0.09;
  so.inter([(k) => z0 - so.v[k + 7], (k) => so.v[k + 7] - z1, (k) => marge - so.v[k + 8]], (t) => so.n[t] === N.DESSUS && so.m[t] === M.PEINTURE, 0, (t) => { so.m[t] = M.LAQUE; so.c[t] = VERRE; });
}
/** Poignée affleurante. */
const poignee = (o: Outils, d: number, y: number) => o.flanc(-1, [[d - 0.085, y - 0.012], [d + 0.085, y - 0.010], [d + 0.085, y + 0.014], [d - 0.085, y + 0.012]], M.CHROME, SATIN);
/** Répétiteur d'aile. */
const repetiteur = (o: Outils, d: number, y: number) => o.flanc(-1, [[d, y], [d + 0.08, y + 0.004], [d + 0.08, y + 0.022], [d, y + 0.018]], M.CLIGNO, ORANGE);

export const ELECTRIQUES_A: Record<string, Portrait> = {
  embrun: {
    // SUV familial : face lisse sous un masque noir brillant, deux étages de feux, sabot satiné, feux arrière horizontaux.
    archesPleines: true, levreBrute: true, lisereArche: 0.06, pli: 0.012,
    creux: [[2.3, 0.52, 0.85, 0.11, 0.018]],
    profil: [[0.00, 0.62], [0.05, 0.86, 0.03], [0.20, 0.97, 0.10], [0.70, 1.06, 0.20], [1.28, 1.14, 0.05], [2.02, 1.57, 0.16], [2.55, 1.625, 0.36], [3.30, 1.60, 0.30], [3.95, 1.52, 0.10], [4.34, 1.16, 0.05], [4.43, 1.00, 0.04], [4.488, 0.74]],
    ceinture: [[0.00, 0.64], [0.20, 0.88, 0.10], [0.60, 1.00, 0.20], [1.28, 1.07, 0.25], [2.30, 1.09, 0.30], [3.40, 1.13, 0.26], [4.00, 1.14, 0.20], [4.488, 0.98]],
    vitres: [[1.46, 1.095], [2.06, 1.47], [2.40, 1.525], [2.95, 1.525], [3.50, 1.49], [3.90, 1.40], [3.95, 1.29], [3.68, 1.17], [2.40, 1.12]],
    montants: [[2.46, 2.50, 0.05], [3.46, 3.50, 0.03]], porte: 2.46,
    lunette: { face: [[-0.1, 1.17], [0.64, 1.17], [0.66, 1.22], [0.56, 1.46], [-0.1, 1.47]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, c = bout(0.34, 0.55, 1.02);
      // Masque noir d'un feu à l'autre, fines lames de jour en haut, projecteurs en dessous.
      zone(-1, { face: [[-0.1, 0.80], [0.55, 0.81], [0.93, 0.86], [0.93, 0.93], [0.56, 0.905], [-0.1, 0.90]], cote: c }, M.LAQUE, NOIR);
      trait(-1, [[0.42, 0.875], [0.64, 0.88], [0.92, 0.905]], 0.020, M.PHARE, BLANC, c);
      trait(-1, [[0.46, 0.845], [0.62, 0.848]], 0.010, M.PHARE, BLANC, c);
      zone(-1, { face: [[0.56, 0.64], [0.93, 0.66], [0.95, 0.77], [0.60, 0.755]], cote: c }, M.LAQUE, FUME);
      zone(-1, { face: [[0.63, 0.70], [0.75, 0.702], [0.755, 0.728], [0.635, 0.726]], cote: c }, M.PHARE, BLANC);
      zone(-1, { face: [[0.78, 0.705], [0.88, 0.708], [0.885, 0.734], [0.785, 0.731]], cote: c }, M.PHARE, BLANC);
      zone(-1, { face: R(0.86, 0.945, 0.685, 0.705), cote: c }, M.CLIGNO, ORANGE);
      // Guides d'air verticaux aux coins.
      zone(-1, { face: [[0.84, 0.34], [0.90, 0.34], [0.93, 0.62], [0.89, 0.62]], cote: bout(0.34, 0.3, 0.65) }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[0.875, 0.42], [0.892, 0.42], [0.91, 0.58], [0.893, 0.58]], cote: bout(0.34, 0.3, 0.65) }, M.PHARE, 0xdfe5ec);
      // Calandre basse à alvéoles et sabot satiné.
      zone(-1, { face: [[-0.1, 0.30], [0.62, 0.30], [0.72, 0.50], [-0.1, 0.50]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.35, 0.40, 0.45]) trait(-1, [[-0.1, y], [0.66, y]], 0.008, M.PLASTIQUE, LAME);
      zone(-1, { face: [[-0.1, 0.20], [0.70, 0.20], [0.82, 0.29], [-0.1, 0.285]] }, M.CHROME, SATIN);
      cr.plaque(-1, 0.57, 0.26, 0.056, P.PC_AV);
      // Protections basses.
      flanc(-1, [[1.20, 0.10], [3.38, 0.10], [3.38, 0.40], [1.20, 0.38]], M.PLASTIQUE, GRIS_NOIR);
      flanc(-1, [[1.28, 0.33], [3.30, 0.35], [3.30, 0.362], [1.28, 0.342]], M.CHROME, SATIN);
      poignee(o, 2.28, 0.98); poignee(o, 3.26, 1.01); repetiteur(o, 1.28, 0.95);
      // Feux en lame brisée, barre claire au milieu.
      const cf: Pt[] = R(-0.1, 0.32, 0.9, 1.2);
      zone(1, { face: [[0.42, 0.99], [0.95, 0.96], [0.95, 1.12], [0.50, 1.085]], cote: cf }, M.LAQUE, 0x2a1014);
      trait(1, [[0.46, 1.04], [0.94, 1.075]], 0.030, M.FEU, VIF, cf);
      trait(1, [[0.60, 1.012], [0.94, 0.990]], 0.020, M.FEU, GRENAT, cf);
      zone(1, { face: R(0.68, 0.90, 1.02, 1.040), cote: cf }, M.CHROME, 0xe8d8da);
      zone(1, { face: [[-0.1, 0.05], [0.96, 0.05], [0.96, 0.52], [-0.1, 0.50]], cote: bout(0.36, 0, 0.56) }, M.PLASTIQUE, GRIS_NOIR);
      zone(1, { face: R(-0.1, 0.62, 0.22, 0.31) }, M.CHROME, SATIN);
      zone(1, { face: R(0.56, 0.78, 0.39, 0.42) }, M.FEU, 0x9a1018);
      cr.plaque(1, 0.80, 0.26, 0.056, P.PC_AR);
      o.visiere(3.90, 4.14, 0.0, 0.035, -0.06, M.LAQUE, NOIR);
    },
  },
  dorade: {
    // Citadine anguleuse : optiques effilées en haut des ailes, bouclier noir taillé en pointes, éclair sur les bas de caisse, barre arrière pleine largeur.
    archesPleines: true, levreBrute: true, lisereArche: 0.04, pli: 0.014,
    creux: [[1.9, 0.56, 0.75, 0.10, 0.022]],
    profil: [[0.00, 0.56], [0.05, 0.74, 0.03], [0.20, 0.86, 0.08], [0.55, 0.95, 0.15], [0.98, 1.03, 0.04], [1.62, 1.50, 0.16], [2.20, 1.59, 0.36], [2.90, 1.565, 0.30], [3.55, 1.49, 0.06], [3.88, 1.12, 0.05], [3.95, 0.96, 0.03], [3.99, 0.70]],
    ceinture: [[0.00, 0.58], [0.18, 0.80, 0.08], [0.55, 0.92, 0.20], [1.05, 0.98, 0.22], [2.00, 1.00, 0.30], [2.90, 1.07, 0.20], [3.50, 1.14, 0.18], [3.99, 0.95]],
    vitres: [[1.20, 1.015], [1.66, 1.38], [1.95, 1.455], [2.50, 1.46], [3.02, 1.42], [3.24, 1.34], [3.02, 1.13], [2.00, 1.045]],
    montants: [[2.14, 2.18, 0.045], [2.88, 2.93, 0.03]], porte: 2.14,
    lunette: { face: [[-0.1, 1.13], [0.56, 1.13], [0.58, 1.17], [0.50, 1.43], [-0.1, 1.44]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, c = bout(0.36, 0.55, 0.98);
      // Optiques en amande pointue.
      zone(-1, { face: [[0.38, 0.750], [0.56, 0.735], [0.84, 0.820], [0.86, 0.880], [0.54, 0.815]], cote: c }, M.LAQUE, FUME);
      trait(-1, [[0.40, 0.752], [0.57, 0.750], [0.83, 0.840]], 0.016, M.PHARE, BLANC, c);
      zone(-1, { face: [[0.54, 0.755], [0.68, 0.788], [0.68, 0.822], [0.54, 0.796]], cote: c }, M.PHARE, BLANC);
      zone(-1, { face: [[0.70, 0.797], [0.81, 0.828], [0.81, 0.860], [0.70, 0.830]], cote: c }, M.PHARE, BLANC);
      zone(-1, { face: [[0.795, 0.855], [0.85, 0.870], [0.845, 0.884], [0.79, 0.868]], cote: c }, M.CLIGNO, ORANGE);
      // Bouclier noir en hexagone, barrette claire, pointes de coin.
      zone(-1, { face: [[-0.1, 0.20], [0.56, 0.20], [0.82, 0.55], [0.62, 0.58], [-0.1, 0.58]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.25, 0.30, 0.35]) trait(-1, [[-0.1, y], [0.55, y]], 0.008, M.PLASTIQUE, LAME);
      trait(-1, [[0.36, 0.43], [0.62, 0.43], [0.76, 0.535]], 0.020, M.CHROME, SATIN);
      zone(-1, { face: [[0.70, 0.22], [0.92, 0.24], [0.90, 0.46]], cote: bout(0.34, 0.2, 0.5) }, M.PLASTIQUE, GRIS_NOIR);
      cr.plaque(-1, 0.50, 0.26, 0.056, P.PC_AV);
      // Bas de caisse en éclair : bande noire qui remonte devant la roue arrière.
      flanc(-1, [[1.15, 0.12], [3.02, 0.12], [3.02, 0.30], [1.15, 0.28]], M.PLASTIQUE, NOIR);
      flanc(-1, [[2.10, 0.28], [2.40, 0.28], [2.98, 0.52], [2.98, 0.44], [2.45, 0.22], [2.10, 0.22]], M.PLASTIQUE, LAME);
      poignee(o, 1.98, 0.90); poignee(o, 2.74, 0.95); repetiteur(o, 1.14, 0.80);
      // Barre arrière d'un montant à l'autre, rappel rouge dans le bouclier.
      zone(1, { face: R(-0.1, 0.80, 0.985, 1.09), cote: bout(0.45, 0.9, 1.15) }, M.LAQUE, 0x241014);
      trait(1, [[-0.1, 1.045], [0.78, 1.045]], 0.018, M.FEU, GRENAT, bout(0.45, 0.9, 1.15));
      trait(1, [[0.34, 1.012], [0.74, 1.014]], 0.026, M.FEU, VIF, bout(0.45, 0.9, 1.15));
      zone(1, { face: [[-0.1, 0.20], [0.86, 0.20], [0.86, 0.58], [-0.1, 0.55]], cote: bout(0.34, 0, 0.62) }, M.PLASTIQUE, GRIS_NOIR);
      zone(1, { face: [[0.56, 0.38], [0.68, 0.38], [0.72, 0.50], [0.60, 0.50]] }, M.FEU, 0x9a1018);
      cr.plaque(1, 0.45, 0.26, 0.056, P.PC_AR);
      o.visiere(3.46, 3.74, -0.005, 0.045, -0.05, M.LAQUE, NOIR);
    },
  },
  esker: {
    // SUV carré : feux verticaux en équerre aux coins, masque inférieur cerné de noir, arches anguleuses, feux arrière en crochet.
    archesPleines: true, levreBrute: true, lisereArche: 0.07, pli: 0.01,
    creux: [[2.3, 0.55, 0.80, 0.14, 0.020]],
    profil: [[0.00, 0.66], [0.04, 0.92, 0.03], [0.16, 1.01, 0.08], [0.60, 1.07, 0.20], [1.20, 1.13, 0.05], [1.86, 1.50, 0.14], [2.40, 1.56, 0.36], [3.30, 1.545, 0.30], [3.96, 1.50, 0.08], [4.22, 1.12, 0.05], [4.27, 0.95, 0.03], [4.30, 0.72]],
    ceinture: [[0.00, 0.68], [0.16, 0.92, 0.08], [0.60, 1.02, 0.20], [1.20, 1.07, 0.22], [2.20, 1.085, 0.30], [3.30, 1.13, 0.20], [3.90, 1.20, 0.10], [4.30, 0.98]],
    vitres: [[1.36, 1.10], [1.90, 1.43], [2.25, 1.475], [3.05, 1.475], [3.58, 1.445], [3.62, 1.30], [3.35, 1.17], [2.20, 1.12]],
    montants: [[2.32, 2.36, 0.05], [3.20, 3.30, 0.03]], porte: 2.32,
    lunette: { face: [[-0.1, 1.17], [0.62, 1.17], [0.64, 1.22], [0.58, 1.46], [-0.1, 1.46]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, c = bout(0.30, 0.55, 1.05);
      // Équerres : lame de jour horizontale qui descend le long du coin, projecteurs empilés.
      zone(-1, { face: [[0.58, 0.64], [0.80, 0.66], [0.86, 0.93], [0.60, 0.93]], cote: c }, M.LAQUE, FUME);
      trait(-1, [[0.36, 0.905], [0.66, 0.925], [0.84, 0.915], [0.815, 0.67]], 0.022, M.PHARE, BLANC, bout(0.40, 0.55, 1.05));
      for (const y of [0.70, 0.76, 0.82]) zone(-1, { face: R(0.68, 0.76, y, y + 0.030), cote: c }, M.PHARE, BLANC);
      zone(-1, { face: R(0.68, 0.78, 0.875, 0.895), cote: c }, M.CLIGNO, ORANGE);
      trait(-1, [[-0.1, 0.915], [0.36, 0.905]], 0.012, M.PLASTIQUE, NOIR, c);
      // Cadre noir du bouclier, barrette satinée, grille basse à lamelles.
      trait(-1, [[-0.1, 0.62], [0.58, 0.62], [0.72, 0.44], [0.74, 0.22]], 0.055, M.PLASTIQUE, NOIR);
      zone(-1, { face: R(-0.1, 0.52, 0.535, 0.575) }, M.CHROME, SATIN);
      zone(-1, { face: [[-0.1, 0.20], [0.72, 0.20], [0.70, 0.36], [-0.1, 0.36]] }, M.PLASTIQUE, NOIR);
      for (let x = 0.04; x < 0.64; x += 0.07) zone(-1, { face: R(x, x + 0.018, 0.23, 0.33) }, M.PLASTIQUE, LAME);
      cr.plaque(-1, 0.46, 0.26, 0.056, P.PC_AV);
      flanc(-1, [[1.18, 0.12], [3.26, 0.12], [3.26, 0.38], [1.18, 0.37]], M.PLASTIQUE, NOIR);
      flanc(-1, [[1.55, 0.29], [3.20, 0.34], [3.20, 0.385], [1.55, 0.335]], M.CHROME, SATIN);
      poignee(o, 2.16, 0.98); poignee(o, 3.02, 1.02); repetiteur(o, 1.18, 0.95);
      // Crochets rouges : branche horizontale sous la lunette, descente inclinée sur l'aile.
      const cf = bout(0.40, 0.55, 1.2);
      zone(1, { face: [[0.70, 0.74], [0.93, 0.72], [0.93, 1.12], [0.66, 1.14]], cote: cf }, M.LAQUE, 0x241014);
      trait(1, [[0.40, 1.115], [0.76, 1.118], [0.86, 0.96], [0.86, 0.76]], 0.030, M.FEU, VIF, cf);
      for (const y of [0.78, 0.83, 0.88]) trait(1, [[0.74, y], [0.83, y]], 0.018, M.FEU, GRENAT, cf);
      zone(1, { face: R(-0.1, 0.40, 1.105, 1.135), cote: cf }, M.LAQUE, NOIR);
      zone(1, { face: [[-0.1, 0.18], [0.92, 0.18], [0.92, 0.56], [0.66, 0.60], [-0.1, 0.60]], cote: bout(0.34, 0, 0.64) }, M.PLASTIQUE, NOIR);
      zone(1, { face: R(-0.1, 0.60, 0.50, 0.545) }, M.CHROME, SATIN);
      zone(1, { face: R(0.70, 0.75, 0.33, 0.50) }, M.FEU, 0x9a1018);
      cr.plaque(1, 0.40, 0.26, 0.056, P.PC_AR);
      o.visiere(3.90, 4.12, -0.005, 0.04, -0.06, M.LAQUE, NOIR);
    },
  },
  otarie: {
    // Longue berline fuyante : nez lisse et bas, optiques effilées qui filent sur l'aile, écopes en triangle striées, toit vitré, barre arrière pleine largeur.
    archesPleines: true, pli: 0.014,
    creux: [[2.6, 0.50, 0.95, 0.09, 0.022]],
    profil: [[0.00, 0.50], [0.06, 0.66, 0.04], [0.28, 0.77, 0.14], [0.80, 0.87, 0.25], [1.34, 0.945, 0.05], [2.34, 1.40, 0.18], [2.92, 1.46, 0.40], [3.55, 1.385, 0.35], [4.38, 1.11, 0.12], [4.66, 1.05, 0.04], [4.76, 0.95, 0.03], [4.80, 0.72]],
    ceinture: [[0.00, 0.52], [0.28, 0.73, 0.14], [0.90, 0.845, 0.24], [1.40, 0.88, 0.20], [2.60, 0.90, 0.40], [3.60, 0.97, 0.25], [4.40, 1.03, 0.10], [4.80, 0.88]],
    vitres: [[1.58, 0.915], [2.22, 1.28], [2.65, 1.345], [3.20, 1.325], [3.68, 1.23], [4.00, 1.08], [3.55, 1.02], [2.30, 0.94]],
    montants: [[2.66, 2.70, 0.05], [3.52, 3.57, 0.028]], porte: 2.66,
    lunette: { dessus: [[-0.1, 1.30], [0.56, 1.28], [0.60, 0.92], [0.52, 0.55], [-0.1, 0.55]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, c = bout(0.55, 0.45, 0.95);
      zone(-1, { face: [[0.45, 0.645], [0.60, 0.635], [0.90, 0.755], [0.92, 0.815], [0.66, 0.735]], cote: c }, M.LAQUE, FUME);
      trait(-1, [[0.47, 0.650], [0.63, 0.662], [0.90, 0.790]], 0.015, M.PHARE, BLANC, c);
      zone(-1, { face: [[0.58, 0.662], [0.79, 0.732], [0.79, 0.768], [0.58, 0.700]], cote: c }, M.PHARE, BLANC);
      zone(-1, { face: [[0.81, 0.750], [0.88, 0.775], [0.88, 0.795], [0.81, 0.772]], cote: c }, M.CLIGNO, ORANGE);
      // Écopes triangulaires à trois lames claires, lame noire sous le nez.
      zone(-1, { face: [[0.48, 0.37], [0.72, 0.53], [0.90, 0.46], [0.86, 0.31]], cote: bout(0.45, 0.25, 0.60) }, M.PLASTIQUE, NOIR);
      for (const d of [0, 0.045, 0.09]) trait(-1, [[0.58 + d, 0.39], [0.68 + d, 0.475 - d / 3]], 0.010, M.CHROME, SATIN, bout(0.45, 0.25, 0.60));
      zone(-1, { face: [[-0.1, 0.17], [0.72, 0.17], [0.86, 0.27], [-0.1, 0.28]] }, M.LAQUE, NOIR);
      for (const x of [0.2, 0.42]) zone(-1, { face: R(x - 0.008, x + 0.008, 0.18, 0.27) }, M.CHROME, SATIN);
      cr.plaque(-1, 0.42, 0.26, 0.056, P.PC_AV);
      // Ouïe d'aile, bas de caisse noir à lame satinée.
      flanc(-1, [[1.36, 0.70], [1.42, 0.70], [1.53, 0.56], [1.47, 0.54]], M.LAQUE, NOIR);
      flanc(-1, [[1.28, 0.10], [3.38, 0.10], [3.38, 0.25], [1.28, 0.23]], M.LAQUE, NOIR);
      flanc(-1, [[1.40, 0.21], [3.30, 0.235], [3.30, 0.250], [1.40, 0.224]], M.CHROME, SATIN);
      poignee(o, 2.50, 0.80); poignee(o, 3.42, 0.86); repetiteur(o, 1.22, 0.72);
      // Barre rouge d'un bord à l'autre, petits traits en dessous.
      const cf = bout(0.40, 0.80, 1.12);
      zone(1, { face: [[-0.1, 0.935], [0.94, 0.915], [0.94, 1.015], [-0.1, 1.015]], cote: cf }, M.LAQUE, 0x241014);
      trait(1, [[-0.1, 0.990], [0.90, 0.985]], 0.022, M.FEU, VIF, cf);
      for (let x = 0.08; x < 0.80; x += 0.09) zone(1, { face: R(x, x + 0.028, 0.938, 0.958), cote: cf }, M.FEU, GRENAT);
      zone(1, { face: [[-0.1, 0.14], [0.88, 0.14], [0.84, 0.36], [-0.1, 0.38]], cote: bout(0.34, 0, 0.45) }, M.LAQUE, NOIR);
      for (const x of [0.18, 0.40]) zone(1, { face: R(x - 0.010, x + 0.010, 0.15, 0.31) }, M.PLASTIQUE, LAME);
      cr.plaque(1, 0.66, 0.26, 0.056, P.PC_AR);
      toitNoir(o);
    },
  },
  comete: {
    // Compacte tendue : nez en pointe, optiques en griffe, coins noirs verticaux, toit noir flottant, feux arrière en branches sous une barre.
    archesPleines: true, levreBrute: true, lisereArche: 0.035, pli: 0.016,
    creux: [[2.2, 0.50, 0.80, 0.12, 0.028]],
    profil: [[0.00, 0.52], [0.06, 0.69, 0.03], [0.28, 0.81, 0.10], [0.80, 0.93, 0.22], [1.24, 1.00, 0.05], [2.14, 1.46, 0.16], [2.70, 1.516, 0.36], [3.35, 1.47, 0.30], [3.90, 1.36, 0.10], [4.16, 1.10, 0.05], [4.24, 0.97, 0.03], [4.287, 0.72]],
    ceinture: [[0.00, 0.54], [0.25, 0.76, 0.10], [0.80, 0.90, 0.22], [1.30, 0.945, 0.20], [2.30, 0.975, 0.30], [3.30, 1.07, 0.22], [3.90, 1.14, 0.12], [4.287, 0.92]],
    vitres: [[1.44, 0.985], [2.02, 1.35], [2.40, 1.405], [2.95, 1.395], [3.42, 1.31], [3.66, 1.18], [3.20, 1.09], [2.20, 1.02]],
    montants: [[2.38, 2.42, 0.048], [3.16, 3.22, 0.03]], porte: 2.38,
    lunette: { face: [[-0.1, 1.13], [0.56, 1.13], [0.58, 1.17], [0.48, 1.36], [-0.1, 1.37]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, c = bout(0.50, 0.50, 0.98);
      zone(-1, { face: [[0.36, 0.695], [0.52, 0.680], [0.86, 0.800], [0.90, 0.855], [0.62, 0.770]], cote: c }, M.LAQUE, FUME);
      trait(-1, [[0.39, 0.700], [0.55, 0.700], [0.87, 0.825]], 0.016, M.PHARE, BLANC, c);
      zone(-1, { face: [[0.52, 0.705], [0.76, 0.778], [0.76, 0.815], [0.52, 0.742]], cote: c }, M.PHARE, BLANC);
      zone(-1, { face: [[0.79, 0.785], [0.86, 0.812], [0.86, 0.830], [0.79, 0.806]], cote: c }, M.CLIGNO, ORANGE);
      // Prises de coin en lames obliques, large bouche basse.
      zone(-1, { face: [[0.62, 0.30], [0.74, 0.30], [0.92, 0.62], [0.82, 0.60]], cote: bout(0.45, 0.25, 0.66) }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[0.78, 0.28], [0.90, 0.30], [0.92, 0.47]], cote: bout(0.45, 0.25, 0.66) }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.19], [0.66, 0.19], [0.56, 0.38], [-0.1, 0.39]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.25, 0.32]) trait(-1, [[-0.1, y], [0.55, y]], 0.008, M.PLASTIQUE, LAME);
      zone(-1, { face: [[-0.1, 0.12], [0.84, 0.13], [0.86, 0.19], [-0.1, 0.19]] }, M.LAQUE, NOIR);
      cr.plaque(-1, 0.48, 0.26, 0.056, P.PC_AV);
      flanc(-1, [[1.20, 0.10], [3.16, 0.10], [3.16, 0.30], [2.6, 0.27], [1.20, 0.26]], M.LAQUE, NOIR);
      poignee(o, 2.24, 0.88); poignee(o, 3.04, 0.94); repetiteur(o, 1.18, 0.78);
      // Toit noir et montants arrière noirs.
      zone(-1, { dessus: [[-0.1, 1.95], [0.95, 1.95], [0.95, 3.80], [-0.1, 3.80]], cote: [[1.90, 1.36], [2.2, 1.435], [2.7, 1.47], [3.35, 1.42], [3.82, 1.33], [3.82, 1.75], [1.90, 1.75]] }, M.LAQUE, NOIR);
      const cf = bout(0.42, 0.70, 1.15);
      zone(1, { face: [[-0.1, 1.00], [0.50, 1.00], [0.92, 0.96], [0.92, 1.085], [-0.1, 1.085]], cote: cf }, M.LAQUE, 0x241014);
      trait(1, [[-0.1, 1.055], [0.62, 1.055], [0.90, 1.035]], 0.018, M.FEU, VIF, cf);
      trait(1, [[0.56, 1.045], [0.82, 0.90], [0.90, 0.80]], 0.040, M.FEU, GRENAT, cf);
      trait(1, [[0.60, 1.030], [0.83, 0.905]], 0.014, M.FEU, VIF, cf);
      zone(1, { face: [[-0.1, 0.16], [0.90, 0.16], [0.90, 0.48], [0.60, 0.56], [-0.1, 0.56]], cote: bout(0.34, 0, 0.60) }, M.PLASTIQUE, GRIS_NOIR);
      zone(1, { face: R(-0.1, 0.55, 0.24, 0.34) }, M.CHROME, 0x8c939c);
      cr.plaque(1, 0.80, 0.26, 0.056, P.PC_AR);
      o.visiere(3.78, 4.08, -0.005, 0.05, -0.04, M.LAQUE, NOIR);
    },
  },
  iris: {
    // Grande cinq portes aux arêtes nettes : bandeau noir à petits carrés lumineux devant et derrière, plis obliques sur les portes.
    archesPleines: true, levreBrute: true, lisereArche: 0.05, pli: 0.008,
    profil: [[0.00, 0.64], [0.03, 0.88, 0.03], [0.14, 0.96, 0.08], [0.75, 1.04, 0.20], [1.14, 1.09, 0.04], [1.98, 1.53, 0.14], [2.60, 1.605, 0.40], [3.50, 1.585, 0.30], [4.14, 1.50, 0.08], [4.54, 1.10, 0.04], [4.61, 0.96, 0.03], [4.655, 0.70]],
    ceinture: [[0.00, 0.66], [0.14, 0.88, 0.08], [0.70, 0.98, 0.20], [1.20, 1.02, 0.20], [2.40, 1.035, 0.30], [3.50, 1.07, 0.20], [4.20, 1.12, 0.10], [4.655, 0.95]],
    vitres: [[1.32, 1.055], [1.96, 1.44], [2.35, 1.51], [3.30, 1.51], [3.85, 1.44], [4.02, 1.33], [3.62, 1.12], [2.30, 1.07]],
    montants: [[2.44, 2.48, 0.05], [3.46, 3.50, 0.035]], porte: 2.46,
    lunette: { face: [[-0.1, 1.14], [0.66, 1.14], [0.68, 1.18], [0.60, 1.47], [-0.1, 1.48]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, c = bout(0.26, 0.60, 1.0), sombre = new THREE.Color(o.ca.couleur).multiplyScalar(0.6).getHex();
      zone(-1, { face: [[-0.1, 0.755], [0.92, 0.775], [0.92, 0.885], [-0.1, 0.885]], cote: c }, M.LAQUE, NOIR);
      for (let k = 0; k < 4; k++) zone(-1, { face: R(0.50 + k * 0.095, 0.585 + k * 0.095, 0.782, 0.872), cote: c }, M.LAQUE, 0x39414c);
      for (let k = 0; k < 4; k++) zone(-1, { face: R(0.508 + k * 0.095, 0.577 + k * 0.095, 0.793, 0.861), cote: c }, M.PHARE, BLANC);
      zone(-1, { face: R(0.53, 0.86, 0.766, 0.778), cote: c }, M.CLIGNO, ORANGE);
      trait(-1, [[-0.1, 0.730], [0.90, 0.750]], 0.022, M.CHROME, SATIN, c);
      // Bouclier : lame satinée, stries de coin, grille centrale.
      zone(-1, { face: [[-0.1, 0.28], [0.52, 0.28], [0.58, 0.44], [-0.1, 0.44]] }, M.PLASTIQUE, LAME);
      for (const y of [0.34, 0.38, 0.42, 0.46]) trait(-1, [[0.64, y], [0.88, y]], 0.014, M.CHROME, SATIN, bout(0.34, 0.3, 0.5));
      zone(-1, { face: [[-0.1, 0.19], [0.86, 0.20], [0.92, 0.27], [-0.1, 0.27]] }, M.CHROME, 0x8c939c);
      zone(-1, { face: [[-0.1, 0.12], [0.88, 0.12], [0.88, 0.19], [-0.1, 0.19]] }, M.PLASTIQUE, NOIR);
      cr.plaque(-1, 0.55, 0.26, 0.056, P.PC_AV);
      // Deux plis obliques sur les portes, bas de caisse gris.
      flanc(-1, [[1.30, 0.40], [3.55, 0.80], [3.55, 0.815], [1.30, 0.428]], M.PEINTURE, sombre);
      flanc(-1, [[3.20, 0.40], [3.62, 0.78], [3.62, 0.80], [3.16, 0.41]], M.PEINTURE, sombre);
      flanc(-1, [[1.22, 0.11], [3.55, 0.11], [3.55, 0.33], [1.22, 0.31]], M.LAQUE, 0x6a7078);
      poignee(o, 2.30, 0.93); poignee(o, 3.34, 0.97); repetiteur(o, 1.16, 0.90);
      const cf = bout(0.36, 0.75, 1.12);
      zone(1, { face: R(-0.1, 0.94, 0.885, 1.075), cote: cf }, M.LAQUE, NOIR);
      for (let k = 0; k < 4; k++) for (let j = 0; j < 2; j++) zone(1, { face: R(0.52 + k * 0.095, 0.595 + k * 0.095, 0.915 + j * 0.075, 0.975 + j * 0.075), cote: cf }, M.FEU, (k + j) % 2 ? GRENAT : VIF);
      for (let x = 0.06; x < 0.45; x += 0.085) zone(1, { face: R(x, x + 0.04, 0.915, 0.945), cote: cf }, M.FEU, GRENAT);
      zone(1, { face: [[-0.1, 0.16], [0.90, 0.16], [0.90, 0.50], [-0.1, 0.52]], cote: bout(0.34, 0, 0.56) }, M.LAQUE, 0x6a7078);
      for (const y of [0.24, 0.29, 0.34]) trait(1, [[-0.1, y], [0.60, y]], 0.014, M.PLASTIQUE, NOIR, bout(0.34, 0, 0.56));
      cr.plaque(1, 0.66, 0.26, 0.056, P.PC_AR);
      o.visiere(4.06, 4.34, -0.005, 0.045, -0.05, M.PEINTURE, o.ca.couleur);
    },
  },
};
