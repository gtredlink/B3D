/** Portraits Arvenne : coupé central arrière à quatre phares ronds et petite sportive électrique à feux de jour en X. */
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { BLANC, CHROME, GRENAT, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

const R = (a0: number, a1: number, b0: number, b1: number): Pt[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
const sombre = (coul: number, k: number) => new THREE.Color(coul).multiplyScalar(k).getHex();
const ORANGE = 0xe8780e, BLEU_ACCENT = 0x2674e8;

export const ARVENNE: Record<string, Portrait> = {
  berlinette250: {
    // Coupé bas tout aluminium : flancs creusés, quatre phares ronds, lunette galbée enveloppante, feux en X et sortie centrale.
    archesPleines: true, pli: 0.015, sansAntenne: true,
    bouclier: [[0.52, 0.44], [0.60, 0.65]],
    creux: [[2.14, 0.45, 0.58, 0.145, 0.046], [3.10, 0.72, 0.34, 0.09, 0.016]],
    ailes: [0.020, 0.09],
    profil: [
      [0.00, 0.43], [0.05, 0.54, 0.03], [0.18, 0.62, 0.08], [0.46, 0.70, 0.18], [0.88, 0.785, 0.2], [1.27, 0.833, 0.05],
      [1.62, 1.03, 0.16], [1.96, 1.222, 0.18], [2.30, 1.252, 0.32], [2.66, 1.22, 0.26], [3.08, 1.08, 0.26],
      [3.52, 0.945, 0.18], [3.92, 0.875, 0.10], [4.10, 0.835, 0.04], [4.18, 0.66],
    ],
    ceinture: [
      [0.00, 0.46], [0.16, 0.62, 0.08], [0.44, 0.74, 0.18], [0.86, 0.79, 0.24], [1.30, 0.775, 0.25],
      [1.92, 0.795, 0.30], [2.56, 0.835, 0.28], [3.06, 0.88, 0.26], [3.62, 0.86, 0.20], [4.08, 0.80, 0.05], [4.18, 0.64],
    ],
    // Vitre latérale en goutte d'eau sans montant central.
    vitres: [
      [1.42, 0.83], [1.74, 1.03], [1.98, 1.155], [2.26, 1.188], [2.56, 1.168],
      [2.80, 1.105], [2.98, 1.01], [2.92, 0.96], [2.60, 0.895], [2.00, 0.84],
    ],
    montants: [], porte: 2.66,
    // Lunette arrière galbée et enveloppante.
    lunette: { dessus: [[-0.10, 1.50], [0.55, 1.44], [0.59, 1.15], [0.50, 0.72], [0.36, 0.54], [-0.10, 0.52]] },
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, caisse = o.ca.couleur;
      // Nervure centrale du capot, signature de la ligne.
      zone(-1, { dessus: [[-0.10, 0.14], [0.055, 0.14], [0.095, 1.24], [-0.10, 1.24]], face: R(-0.1, 0.5, 0.50, 1.0) }, M.PEINTURE, sombre(caisse, 0.72));
      // Quatre phares ronds : optiques extérieures en goutte d'eau à anneau LED fin et fond sombre.
      const coteAv: Pt[] = [[-0.1, 0.42], [0.24, 0.44], [0.54, 0.66], [0.50, 0.78], [-0.1, 0.78]];
      zone(-1, { face: [[0.46, 0.535], [0.59, 0.495], [0.75, 0.525], [0.89, 0.635], [0.85, 0.725], [0.64, 0.725], [0.48, 0.635]], cote: coteAv }, M.LAQUE, 0x1b2026);
      rond(-1, 0.665, 0.620, 0.100, 0.078, M.CHROME, 0x6f7985, 18, coteAv);
      rond(-1, 0.665, 0.620, 0.082, 0.065, M.PHARE, BLANC, 18, coteAv);
      rond(-1, 0.665, 0.620, 0.063, 0.050, M.PHARE, 0x3a434f, 16, coteAv);
      rond(-1, 0.665, 0.620, 0.032, 0.028, M.CHROME, 0xd8dfe8, 12, coteAv);
      // Optiques rondes additionnelles, encastrées dans le nez : anneau fin et cœur fumé.
      const nez: Pt[] = R(-0.1, 0.34, 0.38, 0.78);
      rond(-1, 0.305, 0.545, 0.074, 0.072, M.LAQUE, 0x1a1e24, 18, nez);
      rond(-1, 0.305, 0.545, 0.064, 0.062, M.PHARE, BLANC, 18, nez);
      rond(-1, 0.305, 0.545, 0.048, 0.046, M.PHARE, 0x3c4552, 16, nez);
      rond(-1, 0.305, 0.545, 0.026, 0.025, M.CHROME, 0xd0d7e0, 14, nez);
      // Clignotant intégré à la pointe extérieure du phare principal.
      zone(-1, { face: [[0.73, 0.665], [0.86, 0.69], [0.83, 0.718], [0.72, 0.695]], cote: coteAv }, M.CLIGNO, ORANGE);
      // Grande bouche basse trapézoïdale élargie et écopes de coin acérées.
      zone(-1, { face: [[-0.1, 0.19], [0.64, 0.19], [0.71, 0.30], [0.56, 0.385], [-0.1, 0.39]] }, M.PLASTIQUE, NOIR);
      trait(-1, [[-0.1, 0.29], [0.65, 0.29]], 0.011, M.LAQUE, 0x3a3f46);
      for (const y of [0.238, 0.338]) trait(-1, [[-0.1, y], [0.58, y]], 0.006, M.PLASTIQUE, 0x2e3238);
      zone(-1, { face: [[0.73, 0.21], [0.95, 0.26], [0.95, 0.48], [0.80, 0.44]], cote: R(-0.1, 0.30, 0.2, 0.50) }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.05], [0.93, 0.05], [0.93, 0.15], [-0.1, 0.15]] }, M.LAQUE, GRIS_NOIR);
      cr.plaque(-1, 0.37, 0.25, 0.052, P.PC_AV);
      // Petit jonc de custode et répétiteur d'aile.
      flanc(-1, [[2.94, 0.99], [3.14, 0.975], [3.14, 1.00], [2.94, 1.015]], M.LAQUE, 0x23272d);
      flanc(-1, [[2.99, 0.993], [3.08, 0.986], [3.08, 0.998], [2.99, 1.005]], M.CHROME, CHROME);
      flanc(-1, [[1.36, 0.56], [1.45, 0.565], [1.45, 0.585], [1.36, 0.58]], M.CLIGNO, ORANGE);
      // Persiennes d'extraction d'air sous la lunette galbée.
      for (const d of [3.53, 3.59, 3.65]) zone(1, { dessus: [[0.03, 4.18 - d - 0.028], [0.48, 4.18 - d - 0.028], [0.45, 4.18 - d], [0.03, 4.18 - d]] }, M.PLASTIQUE, NOIR);
      // Feux arrière horizontaux fumés : fond sombre pour faire ressortir la signature en X rouge vif.
      const cf: Pt[] = [[-0.1, 0.62], [0.22, 0.64], [0.34, 0.72], [0.26, 0.80], [-0.1, 0.80]];
      zone(1, { face: [[0.34, 0.662], [0.42, 0.638], [0.89, 0.654], [0.95, 0.715], [0.89, 0.770], [0.34, 0.770]], cote: cf }, M.LAQUE, 0x211216);
      // Liserés supérieur/inférieur sombre-rouge + croix en X rouge vif nettement découpée.
      trait(1, [[0.37, 0.674], [0.87, 0.674]], 0.011, M.FEU, 0xa8121a, cf);
      trait(1, [[0.37, 0.758], [0.87, 0.758]], 0.011, M.FEU, 0xa8121a, cf);
      trait(1, [[0.39, 0.674], [0.86, 0.756]], 0.022, M.FEU, VIF, cf);
      trait(1, [[0.39, 0.756], [0.86, 0.674]], 0.022, M.FEU, VIF, cf);
      zone(1, { face: [[0.54, 0.708], [0.70, 0.708], [0.70, 0.722], [0.54, 0.722]], cote: cf }, M.CHROME, 0xe8d8da);
      zone(1, { face: [[0.73, 0.706], [0.87, 0.706], [0.87, 0.724], [0.73, 0.724]], cote: cf }, M.CLIGNO, ORANGE);
      // Bandeau noir entre les feux, plaque centrée et grand diffuseur à ailettes.
      zone(1, { face: R(-0.1, 0.36, 0.695, 0.765) }, M.LAQUE, 0x16181c);
      zone(1, { face: [[-0.1, 0.05], [0.90, 0.05], [0.84, 0.25], [0.52, 0.34], [-0.1, 0.345]], cote: [[-0.1, 0], [0.40, 0], [0.32, 0.32], [-0.1, 0.34]] }, M.PLASTIQUE, GRIS_NOIR);
      for (const x of [0.22, 0.40, 0.58]) zone(1, { face: R(x - 0.010, x + 0.010, 0.06, 0.26) }, M.LAQUE, 0x3a3f47);
      zone(1, { face: R(0.60, 0.80, 0.355, 0.378) }, M.FEU, 0x9a1018);
      cr.plaque(1, 0.565, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => {
      // Unique sortie d'échappement centrale ovalisée.
      o.sortie(0, 0.245, 0.054, 0.04, 1.55, true);
    },
  },
  braise: {
    // Petite sportive électrique 5 portes : ailes élargies noires, feux de jour carrés en X, feux verticaux, zéro échappement.
    archesPleines: true, levreBrute: true, lisereArche: 0.056, pli: 0.012, sansPoignee: "arriere",
    creux: [[1.96, 0.36, 0.56, 0.075, 0.014]],
    lunette: { face: [[-0.1, 1.07], [0.58, 1.07], [0.59, 1.11], [0.52, 1.40], [-0.1, 1.41]] },
    profil: [
      [0.00, 0.60], [0.04, 0.77, 0.03], [0.16, 0.89, 0.08], [0.55, 0.96, 0.20], [1.07, 0.99, 0.05],
      [1.79, 1.47, 0.16], [2.26, 1.512, 0.36], [2.95, 1.50, 0.30], [3.46, 1.45, 0.06], [3.84, 1.06, 0.06], [3.96, 0.95, 0.04], [3.997, 0.74],
    ],
    ceinture: [
      [0.00, 0.62], [0.18, 0.82, 0.10], [0.55, 0.95, 0.22], [1.08, 0.965, 0.25],
      [2.10, 0.99, 0.30], [2.96, 1.025, 0.26], [3.55, 1.03, 0.20], [3.997, 0.94],
    ],
    vitres: [
      [1.22, 0.985], [1.80, 1.355], [2.06, 1.405], [2.56, 1.415], [3.08, 1.39],
      [3.32, 1.31], [3.38, 1.18], [3.26, 1.05], [2.20, 1.015],
    ],
    montants: [[2.22, 2.26, 0.052], [3.04, 3.08, 0.028]], porte: 2.22,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      // Pavillon noir laqué (dessus + longerons) et fin liseré bleu le long du bord de toit.
      zone(-1, { dessus: [[-0.1, 1.76], [0.95, 1.76], [0.95, 3.55], [-0.1, 3.55]], cote: [[1.70, 1.40], [1.96, 1.45], [2.46, 1.468], [3.10, 1.445], [3.55, 1.39], [3.62, 1.65], [1.72, 1.65]] }, M.LAQUE, NOIR);
      zone(-1, { cote: [[1.68, 1.38], [1.96, 1.432], [2.46, 1.448], [3.10, 1.425], [3.48, 1.375], [3.48, 1.392], [3.10, 1.442], [2.46, 1.464], [1.96, 1.448], [1.68, 1.396]] }, M.LAQUE, BLEU_ACCENT);
      // Optiques principales anguleuses avec retour plongeant vers les feux additionnels en X.
      const coteAv: Pt[] = [[-0.1, 0.60], [0.22, 0.62], [0.46, 0.78], [0.42, 0.90], [-0.1, 0.90]];
      zone(-1, { face: [[0.51, 0.78], [0.54, 0.68], [0.60, 0.77], [0.89, 0.78], [0.95, 0.875], [0.60, 0.885]], cote: coteAv }, M.LAQUE, 0x1a1e24);
      zone(-1, { face: [[0.60, 0.795], [0.87, 0.80], [0.88, 0.86], [0.60, 0.865]], cote: coteAv }, M.PHARE, 0x7e8894);
      rond(-1, 0.72, 0.83, 0.036, 0.030, M.PHARE, BLANC, 12, coteAv);
      zone(-1, { face: [[0.78, 0.78], [0.90, 0.785], [0.90, 0.802], [0.78, 0.796]], cote: coteAv }, M.CLIGNO, ORANGE);
      // Deux feux additionnels carrés fins à fond noir et croix lumineuse en X nettement fendue.
      const nez: Pt[] = R(-0.1, 0.28, 0.45, 0.82);
      zone(-1, { face: R(0.365, 0.545, 0.565, 0.735), cote: nez }, M.LAQUE, NOIR);
      zone(-1, { face: R(0.376, 0.534, 0.576, 0.724), cote: nez }, M.LAQUE, 0xcfd6de);
      zone(-1, { face: R(0.384, 0.526, 0.584, 0.716), cote: nez }, M.LAQUE, 0x15181e);
      trait(-1, [[0.398, 0.598], [0.512, 0.702]], 0.016, M.PHARE, BLANC, nez);
      trait(-1, [[0.398, 0.702], [0.512, 0.598]], 0.016, M.PHARE, BLANC, nez);
      zone(-1, { face: R(0.443, 0.467, 0.638, 0.662), cote: nez }, M.LAQUE, 0x15181e);
      // Large bouche basse trapézoïdale et prises latérales en boomerang.
      zone(-1, { face: [[-0.1, 0.21], [0.64, 0.21], [0.72, 0.31], [0.60, 0.385], [-0.1, 0.39]] }, M.PLASTIQUE, NOIR);
      trait(-1, [[-0.1, 0.305], [0.62, 0.305]], 0.008, M.LAQUE, 0x353940);
      zone(-1, { face: [[0.70, 0.24], [0.95, 0.28], [0.95, 0.54], [0.76, 0.48], [0.80, 0.36]], cote: R(-0.1, 0.30, 0.22, 0.56) }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.06], [0.94, 0.06], [0.94, 0.19], [-0.1, 0.19]] }, M.LAQUE, GRIS_NOIR);
      cr.plaque(-1, 0.455, 0.25, 0.052, P.PC_AV);
      // Bas de caisse élargi noir laqué avec liseré bleu discret.
      flanc(-1, [[1.10, 0.06], [3.04, 0.06], [3.04, 0.28], [1.10, 0.265]], M.LAQUE, NOIR);
      flanc(-1, [[1.14, 0.14], [3.00, 0.15], [3.00, 0.168], [1.14, 0.158]], M.LAQUE, BLEU_ACCENT);
      // Poignée avant noire affleurante (l'arrière est cachée dans le montant de custode).
      flanc(-1, [[2.02, 0.87], [2.16, 0.872], [2.16, 0.896], [2.02, 0.894]], M.LAQUE, NOIR);
      // Répétiteur d'aile.
      flanc(-1, [[1.18, 0.64], [1.26, 0.644], [1.26, 0.664], [1.18, 0.66]], M.CLIGNO, ORANGE);
      // Feux arrière verticaux fins aux angles avec barres LED rouges empilées sur fond fumé.
      const cf: Pt[] = [[-0.1, 0.72], [0.18, 0.73], [0.28, 0.90], [0.24, 1.18], [-0.1, 1.18]];
      zone(1, { face: [[0.73, 0.76], [0.96, 0.74], [0.96, 1.15], [0.76, 1.17]], cote: cf }, M.LAQUE, 0x221216);
      zone(1, { face: [[0.76, 0.785], [0.815, 0.785], [0.825, 1.125], [0.78, 1.135]], cote: cf }, M.FEU, ROUGE);
      for (const y of [0.83, 0.92, 1.01, 1.09]) trait(1, [[0.78, y], [0.92, y]], 0.017, M.FEU, VIF, cf);
      zone(1, { face: [[0.81, 0.95], [0.92, 0.95], [0.92, 0.975], [0.81, 0.975]], cote: cf }, M.CLIGNO, ORANGE);
      // Diffuseur noir sportif bas, plaque intégrée au bouclier, liseré bleu de lame arrière.
      zone(1, { face: [[-0.1, 0.05], [0.96, 0.05], [0.96, 0.37], [0.70, 0.395], [-0.1, 0.40]], cote: [[-0.1, 0], [0.36, 0], [0.30, 0.35], [-0.1, 0.39]] }, M.LAQUE, GRIS_NOIR);
      trait(1, [[-0.1, 0.165], [0.78, 0.165]], 0.014, M.LAQUE, BLEU_ACCENT);
      zone(1, { face: R(0.66, 0.85, 0.335, 0.362) }, M.FEU, 0xa3121c);
      cr.plaque(1, 0.34, 0.25, 0.052, P.PC_AR);
    },
    pieces: (o) => {
      // Becquet de toit noir laqué, sans aucune sortie d'échappement (électrique).
      o.visiere(3.38, 3.60, -0.014, 0.032, -0.02, M.LAQUE, NOIR);
    },
  },
};
