/** Portraits des voitures courantes (voituresCourantes.ts) : voir le mode d'emploi en tête d'autoPortraits.ts. */
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { BLANC, CHROME, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

const ORANGE = 0xe8780e, SATIN = 0xb9c0c8;
const R = (a0: number, a1: number, b0: number, b1: number): Pt[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
/** Projecteur : cercle clair, lentille dedans. */
const oeil = (o: Outils, x: number, y: number, r: number, cote: Pt[]) => { o.rond(-1, x, y, r * 1.25, r * 1.18, M.CHROME, SATIN, 14, cote); o.rond(-1, x, y, r, r * 0.94, M.PHARE, BLANC, 14, cote); };
/** Antibrouillard rond dans sa niche. */
const antibrouillard = (o: Outils, x: number, y: number, cote: Pt[]) => { o.rond(-1, x, y, 0.040, 0.038, M.CHROME, 0x8b929b, 12, cote); o.rond(-1, x, y, 0.026, 0.025, M.PHARE, 0xdfe6ee, 10, cote); };

export const COURANTES: Record<string, Portrait> = {
  mirabelle: {
    // Citadine galbée : bandeau noir d'un phare à l'autre, hanches rondes, vitre arrière qui remonte en virgule, bas de porte gainé.
    archesPleines: true, pli: 0.012,
    creux: [[1.95, 0.42, 0.70, 0.11, 0.016]],
    profil: [[0, 0.555], [0.05, 0.680, 0.03], [0.20, 0.778, 0.09], [0.60, 0.888, 0.25], [1.12, 0.985, 0.05], [1.82, 1.350, 0.20], [2.32, 1.448, 0.40], [2.90, 1.426, 0.35], [3.50, 1.336, 0.08], [3.80, 1.035, 0.08], [3.96, 0.915, 0.05], [4.062, 0.745]],
    vitres: [[1.24, 0.950], [1.82, 1.268], [2.07, 1.338], [2.45, 1.352], [2.95, 1.322], [3.24, 1.255], [3.34, 1.180], [3.20, 1.085], [2.30, 0.982]],
    montants: [[2.30, 2.36, 0.042], [2.98, 3.02, 0.018]], porte: 2.28,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      const cote: Pt[] = [[-0.1, 0.60], [0.22, 0.625], [0.50, 0.765], [0.46, 0.812], [0.22, 0.812], [-0.1, 0.80]];
      // Bandeau noir plein centre, élargi autour de l'emblème, filet clair dessous.
      zone(-1, { face: [[-0.1, 0.560], [0.13, 0.572], [0.24, 0.628], [0.46, 0.640], [0.46, 0.700], [-0.1, 0.722]] }, M.LAQUE, NOIR);
      trait(-1, [[0.16, 0.602], [0.24, 0.638], [0.45, 0.648]], 0.009, M.CHROME, CHROME);
      rond(-1, 0, 0.648, 0.074, 0.074, M.CHROME, CHROME, 14); rond(-1, 0, 0.648, 0.055, 0.055, M.LAQUE, 0x2a2e35, 14);
      // Optiques en amande qui montent sur l'aile.
      zone(-1, { face: [[0.45, 0.648], [0.54, 0.612], [0.68, 0.606], [1.0, 0.660], [1.0, 0.86], [0.70, 0.790], [0.52, 0.724]], cote }, M.LAQUE, 0x23272e);
      zone(-1, { face: [[0.50, 0.660], [0.57, 0.630], [0.68, 0.626], [0.74, 0.660], [0.76, 0.760], [0.66, 0.754], [0.53, 0.708]], cote }, M.CHROME, 0x9aa3ad);
      oeil(o, 0.620, 0.690, 0.052, cote); oeil(o, 0.752, 0.714, 0.042, cote);
      zone(-1, { cote: [[0.357, 0.733], [0.417, 0.754], [0.417, 0.772], [0.368, 0.763]] }, M.CLIGNO, ORANGE);
      // Grande bouche, plaque dessus, deux niches rondes.
      zone(-1, { face: [[-0.1, 0.225], [0.44, 0.240], [0.55, 0.330], [0.48, 0.400], [-0.1, 0.415]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.285, 0.335]) trait(-1, [[-0.1, y], [0.48, y + 0.008]], 0.010, M.PLASTIQUE, 0x31353b);
      const bas: Pt[] = R(-0.1, 0.34, 0.2, 0.5);
      zone(-1, { face: [[0.62, 0.285], [0.74, 0.275], [0.80, 0.350], [0.76, 0.410], [0.64, 0.375]], cote: bas }, M.PLASTIQUE, 0x15181c); antibrouillard(o, 0.705, 0.340, bas);
      zone(-1, { face: [[-0.1, 0.1], [0.86, 0.1], [0.88, 0.178], [-0.1, 0.178]] }, M.PLASTIQUE, GRIS_NOIR);
      cr.plaque(-1, 0.470, 0.26, 0.054, P.PC_AV);
      // Feux larges, pointe vers l'emblème, recul blanc au cœur.
      const cf: Pt[] = [[-0.1, 0.72], [0.22, 0.735], [0.44, 0.860], [0.40, 0.945], [-0.1, 0.945]];
      zone(1, { face: [[0.34, 0.815], [0.50, 0.745], [1.0, 0.740], [1.0, 0.960], [0.60, 0.925], [0.42, 0.880]], cote: cf }, M.LAQUE, 0x7c0d14);
      zone(1, { face: [[0.53, 0.770], [1.0, 0.762], [1.0, 0.835], [0.56, 0.835]], cote: cf }, M.FEU, VIF); zone(1, { face: [[0.40, 0.818], [0.50, 0.772], [0.53, 0.835], [0.47, 0.862]], cote: cf }, M.CHROME, 0xd9c9ca);
      zone(1, { face: [[0.60, 0.862], [1.0, 0.870], [1.0, 0.925], [0.64, 0.900]], cote: cf }, M.FEU, ROUGE); zone(1, { cote: [[0.30, 0.800], [0.40, 0.850], [0.38, 0.890], [0.30, 0.880]] }, M.CLIGNO, 0xc2540e);
      rond(1, 0, 0.850, 0.050, 0.050, M.CHROME, CHROME, 12);
      trait(1, [[-0.1, 0.640], [0.52, 0.645], [0.62, 0.740]], 0.006, M.PLASTIQUE, NOIR);
      zone(1, { face: [[-0.1, 0.1], [0.84, 0.1], [0.78, 0.270], [0.52, 0.335], [-0.1, 0.345]] }, M.PLASTIQUE, GRIS_NOIR);
      for (const x of [0.66]) zone(1, { face: R(x, x + 0.12, 0.345, 0.370) }, M.FEU, 0x9a1018);
      cr.plaque(1, 0.510, 0.26, 0.056, P.PC_AR);
      // Protection de bas de porte à jonc clair.
      flanc(-1, [[1.42, 0.255], [2.96, 0.295], [2.90, 0.385], [1.60, 0.315]], M.PLASTIQUE, NOIR); flanc(-1, [[1.60, 0.315], [2.90, 0.385], [2.90, 0.398], [1.60, 0.328]], M.CHROME, SATIN);
    },
    pieces: (o) => o.visiere(3.38, 3.60, -0.014, 0.028, -0.02, M.PEINTURE, o.ca.couleur),
  },
  pastille: {
    // Tout en rondeurs : feux de jour minces en haut, projecteurs en galet au milieu, coussins dans les portes, pavillon d'une autre teinte.
    levreBrute: true, pli: 0.010,
    profil: [[0, 0.560], [0.04, 0.720, 0.03], [0.14, 0.840, 0.10], [0.50, 0.950, 0.25], [1.05, 1.020, 0.06], [1.74, 1.372, 0.20], [2.25, 1.474, 0.40], [2.85, 1.452, 0.35], [3.42, 1.370, 0.10], [3.74, 1.060, 0.10], [3.90, 0.920, 0.06], [3.996, 0.760]],
    vitres: [[1.17, 0.990], [1.74, 1.290], [2.00, 1.362], [2.40, 1.378], [2.90, 1.350], [3.16, 1.285], [3.26, 1.180], [3.14, 1.060], [2.25, 1.010]],
    montants: [[2.22, 2.28, 0.045], [2.90, 2.94, 0.018]], porte: 2.20,
    visage: (o) => {
      const { zone, trait, flanc, cr } = o;
      // Pavillon noir, montants compris.
      zone(-1, { cote: [[1.62, 1.330], [1.86, 1.402], [2.25, 1.424], [2.90, 1.398], [3.42, 1.300], [3.60, 1.650], [1.70, 1.650]] }, M.LAQUE, NOIR);
      // Étage haut : deux filets clairs qui partent de l'emblème et s'ouvrent en feux de jour.
      const haut: Pt[] = [[-0.1, 0.68], [0.30, 0.755], [0.42, 0.830], [0.30, 0.850], [-0.1, 0.85]];
      zone(-1, { face: [[-0.1, 0.700], [0.46, 0.712], [0.58, 0.722], [1.0, 0.775], [1.0, 0.835], [0.56, 0.800], [-0.1, 0.790]], cote: haut }, M.LAQUE, 0x1c2026);
      for (const y of [0.722, 0.768]) trait(-1, [[-0.1, y], [0.50, y + 0.006]], 0.012, M.CHROME, CHROME);
      zone(-1, { face: [[0.53, 0.738], [0.70, 0.748], [0.86, 0.782], [0.86, 0.806], [0.70, 0.785], [0.54, 0.775]], cote: haut }, M.PHARE, BLANC);
      // Étage du milieu : galets.
      const mil: Pt[] = R(-0.1, 0.36, 0.50, 0.70);
      zone(-1, { face: [[0.54, 0.560], [0.60, 0.530], [0.74, 0.535], [0.82, 0.575], [0.81, 0.650], [0.72, 0.675], [0.58, 0.660], [0.54, 0.620]], cote: mil }, M.LAQUE, 0x23272e);
      oeil(o, 0.635, 0.602, 0.046, mil); oeil(o, 0.745, 0.608, 0.034, mil);
      // Bouche ovale entre les galets, prise basse, niches cerclées.
      zone(-1, { face: [[-0.1, 0.500], [0.40, 0.500], [0.47, 0.545], [0.47, 0.620], [0.41, 0.665], [-0.1, 0.668]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.545, 0.590, 0.630]) trait(-1, [[-0.1, y], [0.44, y]], 0.008, M.PLASTIQUE, 0x31353b);
      zone(-1, { face: [[-0.1, 0.1], [0.90, 0.1], [0.90, 0.300], [0.62, 0.270], [0.50, 0.345], [-0.1, 0.350]] }, M.PLASTIQUE, GRIS_NOIR);
      const bas: Pt[] = R(-0.1, 0.34, 0.25, 0.5);
      zone(-1, { face: [[0.60, 0.345], [0.78, 0.340], [0.82, 0.395], [0.78, 0.435], [0.62, 0.430]], cote: bas }, M.PLASTIQUE, 0x15181c); antibrouillard(o, 0.705, 0.388, bas);
      zone(-1, { cote: [[0.422, 0.708], [0.478, 0.716], [0.478, 0.727], [0.422, 0.720]] }, M.CLIGNO, ORANGE);
      cr.plaque(-1, 0.430, 0.26, 0.054, P.PC_AV);
      // Feux en galet à double anneau.
      const cf: Pt[] = R(-0.1, 0.34, 0.68, 0.95);
      zone(1, { face: [[0.48, 0.745], [0.56, 0.705], [0.78, 0.705], [1.0, 0.745], [1.0, 0.880], [0.76, 0.905], [0.56, 0.895], [0.48, 0.850]], cote: cf }, M.LAQUE, 0x5e0b11);
      zone(1, { face: [[0.525, 0.760], [0.58, 0.732], [0.80, 0.735], [0.80, 0.872], [0.58, 0.868], [0.525, 0.840]], cote: cf }, M.FEU, VIF); zone(1, { face: [[0.575, 0.778], [0.74, 0.778], [0.74, 0.828], [0.575, 0.828]], cote: cf }, M.LAQUE, 0x3a0a0e);
      zone(1, { cote: [[0.22, 0.760], [0.31, 0.775], [0.31, 0.850], [0.22, 0.860]] }, M.CLIGNO, 0xc2540e);
      // Plaque au milieu du hayon, bouclier noir épais.
      cr.plaque(1, 0.640, 0.26, 0.056, P.PC_AR);
      zone(1, { face: [[-0.1, 0.1], [1.1, 0.1], [1.1, 0.400], [0.70, 0.455], [-0.1, 0.470]], cote: [[-0.1, 0], [0.40, 0], [0.36, 0.38], [-0.1, 0.46]] }, M.PLASTIQUE, GRIS_NOIR);
      zone(1, { face: R(0.60, 0.74, 0.375, 0.402) }, M.FEU, 0x9a1018);
      // Bas de caisse et coussins de porte.
      flanc(-1, [[1.10, 0.05], [3.05, 0.05], [3.05, 0.255], [1.10, 0.245]], M.PLASTIQUE, GRIS_NOIR);
      flanc(-1, [[1.36, 0.430], [1.42, 0.395], [2.82, 0.410], [2.88, 0.450], [2.88, 0.530], [2.82, 0.565], [1.42, 0.545], [1.36, 0.510]], M.PLASTIQUE, 0x24272c);
      for (let i = 0; i < 6; i++) { const d = 1.46 + i * 0.232; flanc(-1, [[d, 0.425 + i * 0.002], [d + 0.195, 0.427 + i * 0.002], [d + 0.195, 0.530 + i * 0.003], [d, 0.528 + i * 0.003]], M.PLASTIQUE, 0x3b3f46); }
    },
    pieces: (o) => o.visiere(3.32, 3.54, -0.014, 0.028, -0.02, M.LAQUE, NOIR),
  },
  codru: {
    // Honnête et haute : phares en trapèze, calandre à deux barres, vitres hautes, feux verticaux au coin de la hanche.
    archesPleines: true, pli: 0.010,
    profil: [[0, 0.580], [0.04, 0.710, 0.03], [0.16, 0.820, 0.09], [0.55, 0.930, 0.25], [1.12, 1.025, 0.05], [1.80, 1.405, 0.18], [2.28, 1.523, 0.40], [2.95, 1.510, 0.35], [3.55, 1.430, 0.08], [3.86, 1.060, 0.10], [3.98, 0.900, 0.06], [4.057, 0.735]],
    vitres: [[1.23, 0.985], [1.80, 1.315], [2.05, 1.400], [2.45, 1.425], [2.98, 1.412], [3.24, 1.370], [3.32, 1.260], [3.24, 1.045], [2.28, 1.000]],
    montants: [[2.27, 2.31, 0.052], [2.98, 3.03, 0.020]], porte: 2.25,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      const cote: Pt[] = [[-0.1, 0.60], [0.22, 0.610], [0.40, 0.735], [0.34, 0.810], [-0.1, 0.80]];
      // Calandre large, deux barres claires coupées par l'emblème.
      zone(-1, { face: [[-0.1, 0.560], [0.38, 0.575], [0.46, 0.640], [0.44, 0.755], [-0.1, 0.785]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.645, 0.710]) { trait(-1, [[0.09, y], [0.43, y - 0.006]], 0.018, M.CHROME, SATIN); }
      zone(-1, { face: [[-0.1, 0.635], [0.045, 0.635], [0.070, 0.665], [0.070, 0.725], [-0.1, 0.725]] }, M.CHROME, CHROME);
      // Phares.
      zone(-1, { face: [[0.45, 0.625], [0.62, 0.600], [1.0, 0.635], [1.0, 0.850], [0.66, 0.795], [0.46, 0.752]], cote }, M.LAQUE, 0x2a2e35);
      zone(-1, { face: [[0.475, 0.640], [0.63, 0.618], [0.80, 0.640], [0.80, 0.790], [0.66, 0.775], [0.485, 0.738]], cote }, M.CHROME, 0xaab2bb);
      oeil(o, 0.560, 0.688, 0.045, cote); oeil(o, 0.695, 0.700, 0.045, cote);
      zone(-1, { cote: [[0.264, 0.690], [0.330, 0.734], [0.313, 0.756], [0.264, 0.754]] }, M.CLIGNO, ORANGE);
      // Bouche basse et niches rectangulaires.
      zone(-1, { face: [[-0.1, 0.225], [0.44, 0.235], [0.54, 0.300], [0.50, 0.385], [-0.1, 0.390]] }, M.PLASTIQUE, NOIR);
      const bas: Pt[] = R(-0.1, 0.36, 0.2, 0.5);
      zone(-1, { face: [[0.62, 0.285], [0.84, 0.300], [0.84, 0.395], [0.60, 0.395]], cote: bas }, M.PLASTIQUE, 0x15181c); antibrouillard(o, 0.715, 0.342, bas);
      zone(-1, { face: [[-0.1, 0.1], [0.86, 0.1], [0.88, 0.180], [-0.1, 0.180]] }, M.PLASTIQUE, GRIS_NOIR);
      cr.plaque(-1, 0.468, 0.26, 0.054, P.PC_AV);
      // Feux hauts : rouge autour, clignotant et recul clairs au cœur.
      const cf: Pt[] = [[-0.1, 0.66], [0.20, 0.68], [0.36, 0.86], [0.34, 0.945], [-0.1, 0.945]];
      zone(1, { face: [[0.56, 0.690], [1.0, 0.670], [1.0, 0.960], [0.66, 0.940], [0.55, 0.900]], cote: cf }, M.LAQUE, 0x7c0d14);
      zone(1, { face: [[0.585, 0.875], [0.68, 0.905], [1.0, 0.915], [1.0, 0.850], [0.585, 0.845]], cote: cf }, M.FEU, VIF); zone(1, { face: [[0.585, 0.715], [1.0, 0.705], [1.0, 0.745], [0.585, 0.750]], cote: cf }, M.FEU, ROUGE);
      zone(1, { face: [[0.60, 0.765], [0.72, 0.765], [0.72, 0.828], [0.60, 0.828]], cote: cf }, M.CHROME, 0xe0d6d6); zone(1, { face: [[0.73, 0.765], [1.0, 0.765], [1.0, 0.828], [0.73, 0.828]], cote: cf }, M.CLIGNO, 0xd98a2a);
      rond(1, 0, 0.865, 0.044, 0.044, M.CHROME, CHROME, 6);
      trait(1, [[-0.1, 0.620], [0.54, 0.625], [0.60, 0.690]], 0.006, M.PLASTIQUE, NOIR);
      cr.plaque(1, 0.505, 0.26, 0.056, P.PC_AR);
      zone(1, { face: R(0.62, 0.76, 0.315, 0.345) }, M.FEU, 0x9a1018); zone(1, { face: [[-0.1, 0.1], [0.86, 0.1], [0.84, 0.215], [-0.1, 0.225]] }, M.PLASTIQUE, GRIS_NOIR);
      flanc(-1, [[1.16, 0.05], [3.08, 0.05], [3.08, 0.205], [1.16, 0.200]], M.PLASTIQUE, GRIS_NOIR);
    },
    pieces: (o) => o.visiere(3.46, 3.62, -0.012, 0.024, -0.02, M.PEINTURE, o.ca.couleur),
  },
  estuaire: {
    // Compacte sobre : calandre flottante cerclée de clair, phares en biseau sourcillés, feux à griffes, montant arrière épais.
    archesPleines: true, pli: 0.012,
    profil: [[0, 0.540], [0.05, 0.660, 0.03], [0.20, 0.745, 0.09], [0.65, 0.860, 0.25], [1.28, 0.965, 0.05], [2.02, 1.345, 0.20], [2.50, 1.457, 0.40], [3.05, 1.440, 0.35], [3.66, 1.340, 0.08], [4.02, 1.010, 0.08], [4.16, 0.890, 0.05], [4.253, 0.720]],
    vitres: [[1.40, 0.930], [2.02, 1.262], [2.28, 1.338], [2.65, 1.354], [3.12, 1.330], [3.44, 1.262], [3.56, 1.165], [3.42, 1.010], [2.45, 0.955]],
    montants: [[2.44, 2.50, 0.044], [3.16, 3.20, 0.018]], porte: 2.42,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      const cote: Pt[] = [[-0.1, 0.56], [0.24, 0.590], [0.56, 0.735], [0.48, 0.775], [-0.1, 0.77]];
      zone(-1, { face: [[-0.1, 0.545], [0.36, 0.550], [0.45, 0.620], [0.41, 0.690], [-0.1, 0.700]] }, M.CHROME, CHROME);
      zone(-1, { face: [[-0.1, 0.562], [0.35, 0.566], [0.425, 0.620], [0.395, 0.672], [-0.1, 0.682]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.595, 0.622, 0.650]) trait(-1, [[-0.1, y], [0.39, y]], 0.007, M.CHROME, 0x767e88);
      zone(-1, { face: [[0.47, 0.605], [0.62, 0.570], [1.0, 0.605], [1.0, 0.810], [0.66, 0.735], [0.47, 0.668]], cote }, M.LAQUE, 0x23272e);
      zone(-1, { face: [[0.50, 0.616], [0.62, 0.590], [0.80, 0.612], [0.80, 0.740], [0.66, 0.715], [0.51, 0.662]], cote }, M.CHROME, 0x9aa3ad);
      oeil(o, 0.610, 0.640, 0.040, cote); oeil(o, 0.735, 0.668, 0.044, cote);
      trait(-1, [[0.49, 0.668], [0.66, 0.728], [0.86, 0.768]], 0.012, M.PHARE, BLANC, cote);
      zone(-1, { cote: [[0.372, 0.683], [0.460, 0.723], [0.438, 0.736], [0.372, 0.727]] }, M.CLIGNO, ORANGE);
      zone(-1, { face: [[-0.1, 0.225], [0.50, 0.240], [0.62, 0.330], [0.52, 0.400], [-0.1, 0.405]] }, M.PLASTIQUE, NOIR);
      const bas: Pt[] = R(-0.1, 0.38, 0.2, 0.5);
      trait(-1, [[0.56, 0.408], [0.70, 0.414], [0.84, 0.440]], 0.016, M.CHROME, 0xe6eaee, bas); antibrouillard(o, 0.715, 0.330, bas);
      zone(-1, { face: [[-0.1, 0.1], [0.88, 0.1], [0.90, 0.170], [-0.1, 0.170]] }, M.PLASTIQUE, GRIS_NOIR);
      cr.plaque(-1, 0.455, 0.26, 0.054, P.PC_AV); rond(-1, 0, 0.745, 0.030, 0.034, M.CHROME, CHROME, 10);
      const cf: Pt[] = [[-0.1, 0.70], [0.24, 0.720], [0.44, 0.845], [0.38, 0.905], [-0.1, 0.905]];
      zone(1, { face: [[0.40, 0.790], [0.56, 0.725], [1.0, 0.715], [1.0, 0.930], [0.62, 0.900], [0.44, 0.875]], cote: cf }, M.LAQUE, 0x5e0b11);
      for (const x of [0.50, 0.60, 0.70]) zone(1, { face: [[x, 0.755], [x + 0.050, 0.752], [x + 0.072, 0.868], [x + 0.024, 0.868]], cote: cf }, M.FEU, VIF);
      zone(1, { cote: [[0.26, 0.760], [0.36, 0.825], [0.34, 0.865], [0.26, 0.855]] }, M.CLIGNO, 0xc2540e); rond(1, 0, 0.830, 0.036, 0.042, M.CHROME, CHROME, 10);
      trait(1, [[-0.1, 0.610], [0.54, 0.615], [0.62, 0.725]], 0.006, M.PLASTIQUE, NOIR);
      cr.plaque(1, 0.690, 0.26, 0.056, P.PC_AR);
      zone(1, { face: [[-0.1, 0.1], [0.88, 0.1], [0.82, 0.280], [-0.1, 0.300]] }, M.PLASTIQUE, GRIS_NOIR); zone(1, { face: R(0.60, 0.80, 0.330, 0.355) }, M.FEU, 0x9a1018);
      flanc(-1, [[1.26, 0.05], [3.12, 0.05], [3.12, 0.190], [1.26, 0.185]], M.PLASTIQUE, GRIS_NOIR);
    },
    pieces: (o) => o.visiere(3.55, 3.78, -0.014, 0.030, -0.02, M.PEINTURE, o.ca.couleur),
  },
  belvedere: {
    // Haut sur roues : grande calandre pointillée, trois griffes et crocs de lumière, bandeau noir arrière, montant de custode noir à pointe.
    levreBrute: true, pli: 0.014,
    creux: [[2.05, 0.60, 0.55, 0.10, 0.020]],
    lunette: { face: [[-0.1, 1.105], [0.600, 1.105], [0.610, 1.140], [0.540, 1.405], [-0.1, 1.415]] },
    profil: [[0, 0.660], [0.05, 0.800, 0.03], [0.18, 0.885, 0.09], [0.60, 0.975, 0.25], [1.18, 1.040, 0.05], [1.92, 1.420, 0.20], [2.45, 1.530, 0.40], [3.10, 1.515, 0.35], [3.72, 1.425, 0.07], [4.02, 1.115, 0.07], [4.20, 1.010, 0.05], [4.300, 0.820]],
    vitres: [[1.30, 1.010], [1.92, 1.338], [2.18, 1.412], [2.55, 1.426], [3.10, 1.404], [3.44, 1.340], [3.54, 1.250], [3.42, 1.100], [2.40, 1.040]],
    montants: [[2.42, 2.48, 0.044], [3.14, 3.18, 0.020]], porte: 2.40,
    visage: (o) => {
      const { zone, trait, flanc, cr } = o;
      zone(-1, { cote: [[1.80, 1.375], [2.05, 1.462], [2.45, 1.482], [3.10, 1.456], [3.70, 1.360], [3.86, 1.700], [1.88, 1.700]] }, M.LAQUE, NOIR);
      // Calandre évasée vers le haut, points clairs en lignes.
      zone(-1, { face: [[-0.1, 0.420], [0.36, 0.430], [0.50, 0.600], [0.53, 0.720], [0.48, 0.765], [-0.1, 0.780]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.475, 0.520, 0.565, 0.610, 0.655, 0.700]) { const l = 0.32 + (y - 0.43) * 0.65; for (let x = 0.03; x < l; x += 0.09) trait(-1, [[x, y], [x + 0.040, y]], 0.012, M.CHROME, 0x848d97); }
      const cote: Pt[] = [[-0.1, 0.62], [0.22, 0.660], [0.44, 0.810], [0.40, 0.860], [-0.1, 0.86]];
      zone(-1, { face: [[0.525, 0.725], [0.62, 0.688], [1.0, 0.700], [1.0, 0.890], [0.68, 0.845], [0.53, 0.785]], cote }, M.LAQUE, GRIS_NOIR);
      for (const x of [0.600, 0.665, 0.730]) zone(-1, { face: [[x, 0.706], [x + 0.032, 0.706], [x + 0.046, 0.826], [x + 0.014, 0.818]], cote }, M.PHARE, BLANC);
      zone(-1, { face: [[0.545, 0.738], [0.590, 0.722], [0.600, 0.790], [0.555, 0.775]], cote }, M.CHROME, 0x8b949f);
      zone(-1, { face: [[0.690, 0.450], [0.712, 0.446], [0.770, 0.690], [0.742, 0.695]], cote: R(-0.1, 0.44, 0.3, 0.72) }, M.PHARE, BLANC);
      zone(-1, { face: [[-0.1, 0.240], [0.52, 0.250], [0.60, 0.330], [0.50, 0.375], [-0.1, 0.375]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.1], [0.90, 0.1], [0.90, 0.210], [-0.1, 0.210]] }, M.PLASTIQUE, GRIS_NOIR);
      zone(-1, { face: [[0.70, 0.300], [0.90, 0.310], [0.90, 0.420], [0.74, 0.410]], cote: R(-0.1, 0.38, 0.2, 0.5) }, M.PLASTIQUE, NOIR);
      cr.plaque(-1, 0.520, 0.26, 0.054, P.PC_AV);
      const cf: Pt[] = [[-0.1, 0.92], [0.26, 0.945], [0.42, 1.040], [0.38, 1.090], [-0.1, 1.09]];
      zone(1, { face: [[-0.1, 0.985], [0.44, 0.980], [0.52, 0.945], [1.0, 0.935], [1.0, 1.100], [0.60, 1.075], [-0.1, 1.070]], cote: cf }, M.LAQUE, NOIR);
      for (const x of [0.515, 0.595, 0.675]) zone(1, { face: [[x, 0.962], [x + 0.042, 0.960], [x + 0.066, 1.058], [x + 0.024, 1.058]], cote: cf }, M.FEU, VIF);
      zone(1, { cote: [[0.26, 0.965], [0.36, 1.020], [0.34, 1.058], [0.26, 1.050]] }, M.CLIGNO, 0xc2540e);
      trait(1, [[-0.1, 0.665], [0.54, 0.670], [0.62, 0.940]], 0.006, M.PLASTIQUE, NOIR);
      cr.plaque(1, 0.830, 0.26, 0.056, P.PC_AR);
      zone(1, { face: [[-0.1, 0.1], [1.1, 0.1], [1.1, 0.520], [0.74, 0.560], [-0.1, 0.565]], cote: [[-0.1, 0], [0.46, 0], [0.42, 0.42], [-0.1, 0.55]] }, M.PLASTIQUE, GRIS_NOIR);
      trait(1, [[-0.1, 0.545], [0.66, 0.540]], 0.012, M.CHROME, SATIN); zone(1, { face: [[0.70, 0.430], [0.80, 0.430], [0.80, 0.500], [0.70, 0.500]] }, M.FEU, 0x9a1018);
      zone(1, { face: [[0.36, 0.300], [0.56, 0.300], [0.54, 0.350], [0.38, 0.350]] }, M.CHROME, SATIN);
      flanc(-1, [[1.28, 0.05], [3.10, 0.05], [3.10, 0.310], [1.28, 0.300]], M.PLASTIQUE, GRIS_NOIR); flanc(-1, [[1.30, 0.345], [3.06, 0.355], [3.06, 0.372], [1.30, 0.362]], M.CHROME, SATIN);
    },
    pieces: (o) => o.visiere(3.62, 3.84, -0.014, 0.032, -0.02, M.LAQUE, NOIR),
  },
};
