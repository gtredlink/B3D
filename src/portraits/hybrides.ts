/** Portraits des hybrides japonaises : bouche basse, échappement caché. Mode d'emploi en tête d'autoPortraits.ts. */
import { M, P } from "../autoCoque.ts";
import type { Portrait, Pt } from "../autoPortraits.ts";
import { filet, filetFace, filetFlanc, rect, sombre } from "./italiennes.ts";
import { BLANC, CHROME, GRENAT, NOIR, VIF } from "./teintes.ts";

const AMBRE = 0xe8780e, BRUT = 0x1c1e22;

export const HYBRIDES: Record<string, Portrait> = {
  shizuku: { archesPleines: true, levreBrute: true, sansAntenne: true,
    // Flèche : une seule ligne du nez au sommet, placé derrière le montant central, puis une poupe haute coupée net.
    profil: [[0, 0.645], [0.05, 0.70, 0.03], [0.353, 0.862, 0.15], [0.609, 0.935, 0.2], [0.865, 1.0, 0.2], [1.364, 1.10, 0.2], [1.786, 1.245, 0.2], [2.067, 1.335, 0.2], [2.297, 1.381, 0.15], [2.604, 1.410, 0.2], [2.86, 1.42, 0.2], [3.167, 1.396, 0.2], [3.473, 1.352, 0.2], [3.832, 1.272, 0.2], [4.19, 1.180, 0.2], [4.50, 1.10, 0.03], [4.60, 1.075]],
    ceinture: [[0, 0.60], [0.10, 0.66], [0.35, 0.80, 0.1], [0.646, 0.885], [1.2, 0.935], [1.46, 0.905, 0.15], [2.5, 0.94, 0.3], [3.59, 1.045, 0.3], [4.1, 1.05, 0.2], [4.6, 0.96]],
    vitres: [[1.285, 0.964], [1.759, 1.132], [2.034, 1.239], [2.393, 1.309], [2.608, 1.323], [2.99, 1.304], [3.278, 1.261], [3.517, 1.203], [3.63, 1.150], [3.589, 1.065], [1.46, 0.923]],
    montants: [[2.565, 2.565, 0.050], [3.60, 3.46, 0.105]], porte: 2.505, bouclier: [[0.60, 0.56], [0.62, 0.64]],
    lunette: { dessus: [[-0.1, 1.42], [0.46, 1.38], [0.62, 0.60], [0.64, 0.24], [-0.1, 0.17]] },
    visage: (o) => {
      const { zone, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35), ombre = sombre(caisse, 0.62);
      // Optiques en crochet : boîtier noir étiré sur l'aile, deux filets lumineux qui se rejoignent dehors, réunis par une bande noire.
      const cote: Pt[] = [[-0.1, 0.60], [0.10, 0.625], [0.66, 0.835], [0.60, 0.86], [0.25, 0.79], [-0.1, 0.70]];
      zone(-1, { face: [[-0.1, 0.600], [0.40, 0.612], [0.40, 0.664], [-0.1, 0.660]] }, M.LAQUE, NOIR);
      zone(-1, { face: [[0.36, 0.612], [0.62, 0.630], [1.1, 0.65], [1.1, 0.90], [0.62, 0.80], [0.36, 0.672]], cote }, M.LAQUE, 0x0e1013);
      zone(-1, { face: [[0.40, 0.652], [0.62, 0.752], [1.1, 0.82], [1.1, 0.85], [0.62, 0.776], [0.40, 0.668]], cote }, M.PHARE, BLANC);
      zone(-1, { face: [[0.40, 0.620], [0.62, 0.640], [1.1, 0.665], [1.1, 0.685], [0.62, 0.658], [0.40, 0.634]], cote }, M.PHARE, BLANC);
      for (const x of [0.53, 0.62]) zone(-1, { face: rect(x - 0.03, x + 0.03, 0.672, 0.702), cote }, M.PHARE, 0xdfe5ea);
      zone(-1, { cote: [[0.33, 0.752], [0.50, 0.805], [0.52, 0.835], [0.47, 0.822], [0.32, 0.772]], face: rect(0.6, 1.1, 0.5, 0.9) }, M.PHARE, BLANC); zone(-1, { cote: rect(0.36, 0.42, 0.728, 0.740), face: rect(0.6, 1.1, 0.5, 0.9) }, M.CLIGNO, AMBRE);
      // Bouche basse en trapèze dans un cadre clair, ailettes noires aux coins.
      zone(-1, { face: [[-0.1, 0.195], [0.66, 0.195], [0.56, 0.425], [-0.1, 0.425]] }, M.PLASTIQUE, 0x8d949b);
      zone(-1, { face: [[-0.1, 0.225], [0.61, 0.225], [0.53, 0.400], [-0.1, 0.400]] }, M.PLASTIQUE, NOIR); for (const y of [0.27, 0.32, 0.365]) filetFace(o, -1, [[0, y], [0.52, y]], 0.006, 0x34383f);
      zone(-1, { face: [[0.62, 0.215], [1.1, 0.24], [1.1, 0.33], [0.74, 0.30], [0.66, 0.36]], cote: [[-0.1, 0.1], [0.42, 0.2], [0.42, 0.29], [-0.1, 0.40]] }, M.PLASTIQUE, NOIR);
      zone(-1, { cote: rect(-0.1, 0.62, 0.05, 0.185) }, M.PLASTIQUE, BRUT);
      cr.plaque(-1, 0.505, 0.26, 0.054, P.PC_AV);
      // Flanc lisse : seul un pli remonte du bas de la porte vers la roue arrière ; bas de caisse noir.
      zone(-1, { cote: [[1.24, 0.05], [3.42, 0.05], [3.42, 0.165], [1.24, 0.155]] }, M.PLASTIQUE, BRUT);
      filetFlanc(o, [[1.45, 0.265], [2.30, 0.285], [3.05, 0.44]], 0.014, ombre); filetFlanc(o, [[2.90, 0.850], [3.70, 0.925], [4.30, 0.930]], 0.008, ombre);
      // Arrière : panneau noir pleine largeur traversé d'une ligne rouge, branches descendantes aux coins.
      const fin: Pt[] = [[-0.1, 0.885], [0.26, 0.895], [0.34, 1.00], [0.28, 1.05], [-0.1, 1.075]], bras: Pt[] = [[0.20, 0.97], [0.34, 1.00], [0.345, 0.64], [0.29, 0.69]];
      zone(1, { face: [[-0.1, 0.885], [1.1, 0.885], [1.1, 1.06], [-0.1, 1.06]], cote: fin }, M.LAQUE, 0x101216);
      zone(1, { face: [[-0.1, 0.972], [1.1, 0.968], [1.1, 0.994], [-0.1, 0.992]], cote: fin }, M.FEU, VIF);
      zone(1, { cote: bras, face: rect(0.5, 1.1, 0.5, 1.1) }, M.LAQUE, 0x4a0a10); zone(1, { cote: [[0.27, 0.96], [0.315, 0.97], [0.325, 0.70], [0.30, 0.72]], face: rect(0.5, 1.1, 0.5, 1.1) }, M.FEU, VIF);
      zone(1, { face: rect(0.62, 0.72, 0.930, 0.945), cote: fin }, M.CLIGNO, AMBRE);
      filetFace(o, 1, [[0, 0.660], [0.58, 0.660], [0.66, 0.880]], 0.007, joint);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.26], [0.80, 0.36], [0.64, 0.50], [-0.1, 0.50]], cote: [[-0.1, 0.05], [0.60, 0.05], [0.60, 0.20], [0.2, 0.28], [-0.1, 0.52]] }, M.PLASTIQUE, BRUT);
      zone(1, { face: [[0.66, 0.355], [0.80, 0.315], [0.80, 0.345], [0.66, 0.390]] }, M.FEU, GRENAT);
      cr.plaque(1, 0.385, 0.26, 0.054, P.PC_AR);
    },
    pieces: (o) => { o.visiere(4.40, 4.575, 0.010, 0.022, -0.04, M.LAQUE, NOIR, 10); },
  },
  shizuku2: { archesPleines: true, sansAntenne: true,
    // Arche unique : capot très court, pare-brise couché, sommet au-dessus du conducteur, hayon à double vitre.
    profil: [[0, 0.60], [0.06, 0.68, 0.04], [0.30, 0.845, 0.15], [0.60, 0.945, 0.2], [0.93, 1.03, 0.2], [1.48, 1.225, 0.2], [1.78, 1.355, 0.2], [2.08, 1.445, 0.2], [2.41, 1.49, 0.25], [2.82, 1.48, 0.25], [3.2, 1.415, 0.2], [3.57, 1.318, 0.2], [4.02, 1.195, 0.2], [4.26, 1.115, 0.03], [4.45, 1.06]],
    ceinture: [[0, 0.56], [0.12, 0.66], [0.35, 0.80], [0.65, 0.87], [1.2, 0.93], [1.4, 0.89], [2.43, 0.945], [3.58, 0.99], [3.9, 1.0], [4.45, 0.93]],
    vitres: [[1.20, 0.962], [1.55, 1.165], [1.88, 1.315], [2.47, 1.395], [2.89, 1.375], [3.27, 1.295], [3.77, 1.14], [3.58, 1.007], [1.39, 0.903]],
    montants: [[1.43, 1.60, 0.020], [2.52, 2.53, 0.045], [3.44, 3.30, 0.030]], porte: 2.46, bouclier: [[0.58, 0.54], [0.60, 0.62]],
    lunette: { dessus: [[-0.1, 1.20], [0.50, 1.16], [0.60, 0.50], [0.62, 0.30], [-0.1, 0.26]] },
    visage: (o) => {
      const { zone, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35), ombre = sombre(caisse, 0.68);
      // Grandes optiques claires en triangle, remontant sur l'aile ; fente de calandre sous le capot, filet chromé.
      const cote: Pt[] = [[-0.1, 0.575], [0.10, 0.585], [0.30, 0.65], [0.68, 0.875], [0.45, 0.88], [0.20, 0.80], [-0.1, 0.74]], face: Pt[] = [[0.45, 0.580], [0.80, 0.59], [1.1, 0.61], [1.1, 0.92], [0.66, 0.90], [0.53, 0.78]];
      zone(-1, { face, cote }, M.CHROME, 0xd5dbe0);
      zone(-1, { face: [[0.50, 0.610], [0.80, 0.620], [0.80, 0.650], [0.52, 0.650]], cote }, M.LAQUE, 0x8f979f);
      o.rond(-1, 0.600, 0.672, 0.052, 0.048, M.LAQUE, 0x30353b, 14); o.rond(-1, 0.600, 0.672, 0.038, 0.036, M.PHARE, BLANC, 14); o.rond(-1, 0.705, 0.720, 0.044, 0.046, M.PHARE, 0xe6ebef, 12);
      zone(-1, { cote: [[0.36, 0.695], [0.42, 0.725], [0.41, 0.74], [0.35, 0.71]], face: rect(0.6, 1.1, 0.5, 0.95) }, M.CLIGNO, AMBRE);
      zone(-1, { face: [[-0.1, 0.540], [0.40, 0.552], [0.43, 0.600], [-0.1, 0.600]] }, M.PLASTIQUE, NOIR); filetFace(o, -1, [[0, 0.604], [0.44, 0.604]], 0.012, CHROME); filetFace(o, -1, [[0, 0.570], [0.41, 0.574]], 0.006, 0x4a4f56);
      zone(-1, { face: [[-0.1, 0.262], [0.62, 0.270], [0.70, 0.300], [0.69, 0.355], [0.60, 0.362], [-0.1, 0.350]] }, M.PLASTIQUE, NOIR); filetFace(o, -1, [[0, 0.306], [0.56, 0.312]], 0.007, 0x3a3f47);
      o.rond(-1, 0.645, 0.318, 0.036, 0.036, M.PHARE, 0xe2e7ea, 12);
      zone(-1, { cote: rect(-0.1, 0.62, 0.05, 0.180) }, M.PLASTIQUE, BRUT);
      cr.plaque(-1, 0.445, 0.26, 0.054, P.PC_AV);
      // Flanc : baguette à mi-porte et bas de caisse rapporté.
      zone(-1, { cote: [[1.24, 0.05], [3.36, 0.05], [3.36, 0.185], [1.24, 0.185]] }, M.PLASTIQUE, BRUT);
      filetFlanc(o, [[1.30, 0.400], [2.40, 0.410], [3.28, 0.425]], 0.016, ombre); filetFlanc(o, [[0.75, 0.745], [2.40, 0.800], [4.05, 0.860]], 0.008, ombre);
      // Seconde vitre, verticale, sous le becquet ; feux clairs en hauteur à bas rouge.
      zone(1, { face: [[-0.1, 0.895], [0.60, 0.890], [0.57, 1.075], [-0.1, 1.080]] }, M.LAQUE, 0x14181c);
      const fin: Pt[] = [[-0.1, 0.675], [0.22, 0.685], [0.34, 0.98], [0.30, 1.06], [-0.1, 1.07]];
      zone(1, { face: [[0.655, 0.69], [0.90, 0.68], [1.1, 0.68], [1.1, 1.06], [0.62, 1.06], [0.66, 0.86]], cote: fin }, M.CHROME, 0xc9ced2);
      zone(1, { face: [[0.655, 0.69], [1.1, 0.68], [1.1, 0.755], [0.660, 0.755]], cote: fin }, M.FEU, 0xc01420); for (const y of [0.80, 0.865, 0.93]) o.rond(1, 0.728, y, 0.028, 0.024, M.FEU, VIF, 10);
      zone(1, { face: rect(0.69, 0.75, 0.985, 1.01), cote: fin }, M.CLIGNO, AMBRE);
      filetFace(o, 1, [[0, 0.640], [0.60, 0.640], [0.64, 0.700]], 0.007, joint); filetFace(o, 1, [[0, 0.838], [0.36, 0.838]], 0.014, CHROME);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.22], [0.60, 0.285], [-0.1, 0.285]], cote: [[-0.1, 0.05], [0.60, 0.05], [0.60, 0.19], [-0.1, 0.29]] }, M.PLASTIQUE, BRUT);
      zone(1, { face: rect(0.62, 0.75, 0.330, 0.355) }, M.FEU, GRENAT);
      cr.plaque(1, 0.765, 0.26, 0.054, P.COFFRE);
    },
    pieces: (o) => { o.visiere(4.17, 4.34, 0.012, 0.028, -0.05, M.PEINTURE, o.ca.couleur, 10); },
  },
  shizuku3: { archesPleines: true, sansAntenne: true,
    // La même arche, arêtes vives : sommet reculé, poupe plus haute, épaule qui file du phare au feu.
    profil: [[0, 0.62], [0.06, 0.70, 0.03], [0.30, 0.85, 0.12], [0.60, 0.95, 0.2], [1.0, 1.045, 0.2], [1.5, 1.22, 0.15], [1.85, 1.37, 0.2], [2.15, 1.45, 0.2], [2.6, 1.49, 0.25], [3.0, 1.475, 0.2], [3.4, 1.40, 0.2], [3.8, 1.30, 0.2], [4.1, 1.215, 0.2], [4.30, 1.15, 0.02], [4.46, 1.09]],
    ceinture: [[0, 0.58], [0.12, 0.67], [0.35, 0.81], [0.65, 0.89], [1.2, 0.945], [1.45, 0.91], [2.45, 0.955], [3.60, 1.025], [3.95, 1.03], [4.46, 0.95]],
    vitres: [[1.28, 0.97], [1.62, 1.19], [1.95, 1.33], [2.5, 1.405], [2.95, 1.385], [3.35, 1.305], [3.72, 1.18], [3.62, 1.045], [1.45, 0.925]],
    montants: [[1.50, 1.67, 0.018], [2.56, 2.57, 0.045], [3.48, 3.36, 0.028]], porte: 2.50, bouclier: [[0.60, 0.56], [0.62, 0.64]],
    lunette: { dessus: [[-0.1, 1.22], [0.50, 1.18], [0.60, 0.50], [0.62, 0.28], [-0.1, 0.24]] },
    visage: (o) => {
      const { zone, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35), ombre = sombre(caisse, 0.62);
      // Optiques pointues tirées vers le haut de l'aile, au bord inférieur brisé ; moustache étroite sous le capot.
      const cote: Pt[] = [[-0.1, 0.59], [0.10, 0.60], [0.34, 0.69], [0.76, 0.905], [0.50, 0.905], [0.20, 0.81], [-0.1, 0.74]];
      zone(-1, { face: [[0.42, 0.640], [0.56, 0.598], [0.80, 0.615], [1.1, 0.64], [1.1, 0.94], [0.70, 0.90], [0.50, 0.755]], cote }, M.CHROME, 0xcfd6dc);
      zone(-1, { face: [[0.46, 0.645], [0.56, 0.612], [0.80, 0.628], [0.80, 0.655], [0.55, 0.660]], cote }, M.LAQUE, 0x59616a);
      o.rond(-1, 0.610, 0.688, 0.050, 0.046, M.LAQUE, 0x23272c, 14); o.rond(-1, 0.610, 0.688, 0.041, 0.039, M.PHARE, BLANC, 14); o.rond(-1, 0.715, 0.745, 0.044, 0.048, M.PHARE, 0xe6ebef, 12);
      zone(-1, { cote: [[0.38, 0.735], [0.44, 0.762], [0.43, 0.777], [0.37, 0.75]], face: rect(0.6, 1.1, 0.5, 0.97) }, M.CLIGNO, AMBRE);
      zone(-1, { face: [[-0.1, 0.575], [0.30, 0.590], [0.42, 0.640], [0.40, 0.655], [-0.1, 0.625]] }, M.PLASTIQUE, NOIR); filetFace(o, -1, [[0, 0.600], [0.33, 0.616]], 0.009, CHROME);
      // Large bouche basse et logements verticaux d'antibrouillards.
      zone(-1, { face: [[-0.1, 0.230], [0.60, 0.230], [0.52, 0.405], [-0.1, 0.410]] }, M.PLASTIQUE, NOIR); for (const y of [0.275, 0.32, 0.365]) filetFace(o, -1, [[0, y], [0.52, y]], 0.007, 0x3a3f47);
      zone(-1, { face: [[0.67, 0.255], [0.79, 0.270], [0.80, 0.510], [0.74, 0.500]], cote: rect(-0.1, 0.5, 0.1, 0.6) }, M.PLASTIQUE, NOIR); o.rond(-1, 0.725, 0.325, 0.034, 0.036, M.PHARE, 0xe2e7ea, 12);
      zone(-1, { cote: rect(-0.1, 0.62, 0.05, 0.185) }, M.PLASTIQUE, BRUT);
      cr.plaque(-1, 0.485, 0.26, 0.054, P.PC_AV);
      zone(-1, { cote: [[1.24, 0.05], [3.36, 0.05], [3.36, 0.200], [1.24, 0.185]] }, M.PLASTIQUE, BRUT);
      filetFlanc(o, [[0.80, 0.725], [2.40, 0.800], [4.10, 0.900]], 0.014, ombre); filetFlanc(o, [[1.40, 0.275], [2.40, 0.300], [3.24, 0.370]], 0.012, ombre);
      // Double vitre sous becquet noir ; feux clairs effilés vers le haut, cœur rouge.
      zone(1, { face: [[-0.1, 0.925], [0.60, 0.920], [0.57, 1.105], [-0.1, 1.110]] }, M.LAQUE, 0x14181c);
      const fin: Pt[] = [[-0.1, 0.70], [0.20, 0.71], [0.30, 0.88], [0.36, 1.12], [0.24, 1.13], [-0.1, 1.10]];
      zone(1, { face: [[0.60, 0.715], [1.1, 0.70], [1.1, 1.13], [0.68, 1.12], [0.67, 0.90]], cote: fin }, M.FEU, 0xa8121b);
      zone(1, { face: [[0.665, 0.80], [1.1, 0.80], [1.1, 1.11], [0.70, 1.10], [0.69, 0.92]], cote: fin }, M.CHROME, 0xccd1d5);
      zone(1, { face: [[0.655, 0.755], [0.80, 0.735], [0.80, 0.770], [0.665, 0.775]], cote: fin }, M.FEU, VIF); zone(1, { cote: [[0.20, 0.77], [0.215, 0.77], [0.295, 1.08], [0.275, 1.08]], face: rect(0.5, 1.1, 0.6, 1.2) }, M.FEU, VIF);
      zone(1, { face: rect(0.72, 0.78, 0.835, 0.86), cote: fin }, M.CLIGNO, AMBRE);
      filetFace(o, 1, [[0, 0.655], [0.56, 0.655], [0.60, 0.715]], 0.007, joint); filetFace(o, 1, [[0, 0.862], [0.36, 0.862]], 0.016, CHROME);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.24], [0.66, 0.33], [-0.1, 0.33]], cote: [[-0.1, 0.05], [0.60, 0.05], [0.60, 0.20], [-0.1, 0.33]] }, M.PLASTIQUE, BRUT);
      zone(1, { face: [[0.70, 0.34], [0.79, 0.36], [0.79, 0.46], [0.74, 0.44]] }, M.FEU, GRENAT);
      cr.plaque(1, 0.785, 0.26, 0.054, P.COFFRE);
    },
    pieces: (o) => { o.visiere(4.18, 4.37, 0.012, 0.026, -0.05, M.LAQUE, NOIR, 10); },
  },
  yamaneko: { archesPleines: true, sansAntenne: true,
    // Coupé haut sur pattes : pavillon noir fuyant, hanches gonflées, vitrage qui se referme en pointe.
    profil: [[0, 0.740], [0.04, 0.840, 0.03], [0.16, 0.918, 0.10], [0.55, 0.998, 0.3], [1.25, 1.075, 0.05], [2.07, 1.495, 0.20], [2.42, 1.560, 0.35], [2.95, 1.535, 0.4], [3.50, 1.448, 0.2], [3.72, 1.392, 0.05], [4.12, 1.165, 0.06], [4.31, 1.112, 0.03], [4.39, 0.97]],
    ceinture: [[0, 0.750], [0.16, 0.890, 0.10], [0.55, 0.950, 0.3], [1.30, 1.005, 0.4], [2.40, 1.030, 0.4], [3.20, 1.082, 0.4], [3.80, 1.105, 0.3], [4.20, 1.060, 0.12], [4.39, 0.96]],
    vitres: [[1.470, 1.040], [2.040, 1.366], [2.22, 1.412], [2.55, 1.424], [2.98, 1.392], [3.38, 1.300], [3.47, 1.235], [3.42, 1.178], [2.50, 1.062]],
    montants: [[2.420, 2.395, 0.034], [3.120, 3.080, 0.014]], porte: 2.43, bouclier: [[0.660, 0.600], [0.660, 0.660]],
    lunette: { dessus: [[-0.1, 0.645], [0.540, 0.625], [0.620, 0.305], [-0.1, 0.285]] },
    visage: (o) => {
      const { zone, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35), ombre = sombre(caisse, 0.6);
      zone(-1, { cote: [[1.28, 1.000], [1.48, 1.040], [2.04, 1.335], [2.22, 1.380], [2.55, 1.390], [2.98, 1.360], [3.38, 1.270], [3.47, 1.235], [3.85, 1.215], [3.85, 1.7], [1.20, 1.7]] }, M.LAQUE, NOIR);
      // Optiques étirées loin sur l'aile, reliées par une fente ; bouche en trapèze.
      const cote: Pt[] = [[-0.1, 0.700], [0.30, 0.755], [0.68, 0.900], [0.60, 0.918], [0.25, 0.880], [-0.1, 0.850]];
      zone(-1, { face: [[0.360, 0.735], [0.60, 0.700], [1.1, 0.725], [1.1, 0.930], [0.66, 0.865], [0.36, 0.785]], cote }, M.LAQUE, 0x14171b);
      zone(-1, { face: [[0.380, 0.742], [0.62, 0.708], [1.1, 0.732], [1.1, 0.754], [0.62, 0.730], [0.380, 0.760]], cote }, M.PHARE, BLANC);
      for (const x of [0.520, 0.650]) o.rond(-1, x, 0.782, 0.038, 0.034, M.PHARE, 0xe6ebef, 12); zone(-1, { cote: rect(0.300, 0.420, 0.822, 0.848), face: rect(0.6, 1.1, 0.7, 0.95) }, M.CLIGNO, AMBRE);
      filetFace(o, -1, [[0, 0.742], [0.375, 0.760]], 0.030, NOIR);
      zone(-1, { face: [[-0.1, 0.300], [0.60, 0.300], [0.480, 0.500], [-0.1, 0.515]] }, M.PLASTIQUE, NOIR); for (const y of [0.350, 0.400, 0.450]) filetFace(o, -1, [[0, y], [0.52, y]], 0.006, 0x3a3f47);
      zone(-1, { face: [[0.660, 0.330], [0.800, 0.345], [0.815, 0.560], [0.770, 0.560]] }, M.PLASTIQUE, NOIR); o.rond(-1, 0.735, 0.385, 0.030, 0.030, M.PHARE, 0xdfe4e8, 10);
      zone(-1, { cote: rect(-0.1, 0.62, 0.05, 0.285) }, M.PLASTIQUE, BRUT);
      cr.plaque(-1, 0.590, 0.26, 0.054, P.PC_AV);
      // Flanc : bas noir qui remonte vers l'arrière, deux muscles soulignés.
      zone(-1, { cote: [[1.20, 0.05], [3.26, 0.05], [3.26, 0.420], [2.90, 0.345], [1.20, 0.285]] }, M.PLASTIQUE, BRUT);
      filetFlanc(o, [[0.62, 0.830], [1.40, 0.850], [2.30, 0.720]], 0.012, ombre); filetFlanc(o, [[2.55, 0.640], [3.10, 0.850], [3.62, 0.945], [4.12, 0.930]], 0.012, ombre);
      // Feux en boomerang : pointe sur l'aile, branche vers la plaque ; bas de bouclier noir, catadioptres obliques.
      const fin: Pt[] = [[-0.1, 0.800], [0.24, 0.880], [0.50, 1.030], [0.44, 1.055], [-0.1, 1.030]];
      zone(1, { face: [[0.300, 0.905], [0.62, 0.850], [1.1, 0.830], [1.1, 1.060], [0.66, 1.020], [0.330, 0.945]], cote: fin }, M.LAQUE, 0x3a0b10);
      zone(1, { face: [[0.310, 0.912], [0.62, 0.860], [0.72, 0.862], [0.72, 0.892], [0.62, 0.888], [0.330, 0.935]], cote: fin }, M.FEU, VIF); zone(1, { face: [[0.690, 0.862], [1.1, 0.960], [1.1, 1.050], [0.690, 0.892]], cote: fin }, M.FEU, VIF);
      zone(1, { face: [[0.560, 0.915], [0.680, 0.905], [0.680, 0.945], [0.560, 0.945]], cote: fin }, M.CLIGNO, AMBRE);
      filetFace(o, 1, [[0, 0.620], [0.50, 0.620], [0.58, 0.850]], 0.007, joint);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.400], [0.76, 0.430], [0.62, 0.500], [-0.1, 0.500]], cote: [[-0.1, 0.05], [0.62, 0.05], [0.62, 0.360], [-0.1, 0.410]] }, M.PLASTIQUE, BRUT);
      zone(1, { face: [[0.690, 0.500], [0.790, 0.470], [0.830, 0.600], [0.800, 0.610]] }, M.FEU, 0xa0121a);
      cr.plaque(1, 0.745, 0.26, 0.054, P.COFFRE);
      filet(o, [[0.34, 0.20], [0.42, 0.70], [0.50, 1.18]], 0.008, ombre);
    },
    pieces: (o) => { o.visiere(3.56, 3.80, 0.004, 0.028, -0.03, M.LAQUE, NOIR, 10); },
  },
};
