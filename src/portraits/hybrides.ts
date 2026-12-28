/** Portraits des deux hybrides japonaises, même famille : optiques en équerre, bouche basse, échappement caché. Mode d'emploi en tête d'autoPortraits.ts. */
import { M, P } from "../autoCoque.ts";
import type { Portrait, Pt } from "../autoPortraits.ts";
import { filet, filetFace, filetFlanc, rect, sombre } from "./italiennes.ts";
import { BLANC, GRENAT, NOIR, VIF } from "./teintes.ts";

const AMBRE = 0xe8780e, BRUT = 0x1c1e22;

export const HYBRIDES: Record<string, Portrait> = {
  shizuku: { archesPleines: true,
    // Flèche : une seule ligne du nez au sommet, reculé, puis une longue lunette jusqu'à la lame arrière.
    profil: [[0, 0.590], [0.04, 0.685, 0.03], [0.20, 0.775, 0.12], [0.60, 0.868, 0.3], [1.17, 0.968, 0.06], [2.25, 1.388, 0.22], [2.62, 1.420, 0.4], [3.10, 1.378, 0.4], [3.70, 1.240, 0.3], [4.22, 1.088, 0.12], [4.48, 1.052, 0.02], [4.60, 0.92]],
    ceinture: [[0, 0.600], [0.20, 0.755, 0.12], [0.60, 0.836, 0.3], [1.20, 0.890, 0.4], [2.50, 0.918, 0.4], [3.55, 0.985, 0.4], [4.25, 0.985, 0.15], [4.60, 0.91]],
    vitres: [[1.400, 0.928], [2.180, 1.236], [2.38, 1.288], [2.66, 1.300], [3.10, 1.258], [3.52, 1.142], [3.62, 1.075], [3.58, 1.026], [2.55, 0.944]],
    montants: [[2.480, 2.455, 0.032], [3.285, 3.240, 0.014]], porte: 2.49, bouclier: [[0.560, 0.520], [0.600, 0.620]],
    lunette: { dessus: [[-0.1, 1.36], [0.50, 1.33], [0.60, 0.80], [0.60, 0.44], [-0.1, 0.37]] },
    visage: (o) => {
      const { zone, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35);
      // Optiques en équerre : boîtier fumé qui file sur l'aile, crochet lumineux ouvert vers l'extérieur.
      const cote: Pt[] = [[-0.1, 0.545], [0.22, 0.578], [0.60, 0.742], [0.56, 0.775], [0.25, 0.752], [-0.1, 0.710]];
      zone(-1, { face: [[0.420, 0.592], [0.60, 0.560], [1.1, 0.565], [1.1, 0.800], [0.64, 0.728], [0.44, 0.668]], cote }, M.LAQUE, 0x14171b);
      zone(-1, { face: [[0.445, 0.638], [0.66, 0.690], [1.1, 0.725], [1.1, 0.750], [0.64, 0.712], [0.445, 0.658]], cote }, M.PHARE, BLANC);
      zone(-1, { face: rect(0.520, 0.605, 0.590, 0.628), cote }, M.PHARE, 0xdfe5ea); zone(-1, { face: rect(0.625, 0.710, 0.600, 0.642), cote }, M.PHARE, 0xdfe5ea); zone(-1, { cote: rect(0.300, 0.390, 0.672, 0.694), face: rect(0.6, 1.1, 0.5, 0.8) }, M.CLIGNO, AMBRE);
      // Nez plein, fine fente, large bouche basse et prises verticales aux coins.
      filetFace(o, -1, [[0, 0.625], [0.425, 0.612]], 0.012, NOIR);
      zone(-1, { face: [[-0.1, 0.205], [0.62, 0.205], [0.520, 0.345], [-0.1, 0.360]] }, M.PLASTIQUE, NOIR); for (const y of [0.250, 0.300]) filetFace(o, -1, [[0, y], [0.54, y]], 0.006, 0x3a3f47);
      zone(-1, { face: [[0.700, 0.235], [0.775, 0.250], [0.790, 0.440], [0.745, 0.440]] }, M.PLASTIQUE, NOIR);
      cr.plaque(-1, 0.445, 0.26, 0.054, P.PC_AV);
      // Flanc : creux de bas de porte remontant vers la roue arrière, bas de caisse noir.
      zone(-1, { cote: [[1.24, 0.05], [3.42, 0.05], [3.42, 0.215], [1.24, 0.185]] }, M.PLASTIQUE, BRUT); zone(-1, { cote: rect(-0.1, 0.62, 0.05, 0.175) }, M.PLASTIQUE, BRUT);
      filetFlanc(o, [[1.42, 0.300], [2.40, 0.315], [3.24, 0.430]], 0.014, sombre(caisse, 0.6)); filetFlanc(o, [[2.95, 0.800], [3.70, 0.850], [4.30, 0.845]], 0.009, sombre(caisse, 0.7));
      // Bandeau rouge d'une aile à l'autre, dans une gorge noire ; bas de bouclier noir, sans sortie visible.
      const fin: Pt[] = [[-0.1, 0.84], [0.34, 0.86], [0.30, 0.935], [-0.1, 0.945]];
      zone(1, { face: [[-0.1, 0.862], [1.1, 0.842], [1.1, 0.935], [-0.1, 0.930]], cote: fin }, M.LAQUE, NOIR);
      zone(1, { face: [[-0.1, 0.888], [1.1, 0.882], [1.1, 0.916], [-0.1, 0.914]], cote: fin }, M.FEU, VIF); zone(1, { face: [[0.520, 0.862], [0.700, 0.858], [0.700, 0.878], [0.520, 0.882]], cote: fin }, M.CLIGNO, AMBRE);
      filetFace(o, 1, [[0, 0.560], [0.52, 0.560], [0.57, 0.835]], 0.007, joint);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.240], [0.70, 0.330], [-0.1, 0.330]], cote: [[-0.1, 0.05], [0.60, 0.05], [0.60, 0.200], [-0.1, 0.290]] }, M.PLASTIQUE, BRUT);
      zone(1, { face: rect(0.560, 0.720, 0.355, 0.378) }, M.FEU, GRENAT);
      cr.plaque(1, 0.690, 0.26, 0.054, P.COFFRE);
    },
    pieces: (o) => { o.visiere(4.40, 4.555, 0.012, 0.024, -0.05, M.PEINTURE, o.ca.couleur, 10); },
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
