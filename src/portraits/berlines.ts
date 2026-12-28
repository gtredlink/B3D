/** Portraits des berlines, breaks et citadines européennes ou japonaises : voir le mode d'emploi en tête d'autoPortraits.ts. */
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { BLANC, CHROME, GRENAT, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

const ORANGE = 0xe8780e, SATIN = 0xb9c0c8, MAILLE = 0x3a3f47;
/** Rectangle [a0, a1] × [b0, b1]. */
const R = (a0: number, a1: number, b0: number, b1: number): Pt[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
/** Fines lames horizontales d'une calandre. */
const lames = (o: Outils, sens: number, ys: readonly number[], x0: number, x1: (y: number) => number, e: number, mat: number, coul: number) => { for (const y of ys) fil(o, sens, [[x0, y], [x1(y), y]], e, mat, coul); };

/** Sortie d'échappement en trapèze, affleurante : cadre clair, fond noir. */
const trapeze = (o: Outils, pts: readonly Pt[], e = 0.012, cadre = CHROME) => {
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  o.zone(1, { face: pts }, M.CHROME, cadre);
  o.zone(1, { face: pts.map(([x, y]) => [x - Math.sign(x - cx) * e * 1.3, y - Math.sign(y - cy) * e] as Pt) }, M.PLASTIQUE, 0x050506);
};
/** Barreau posé 3 mm devant la tôle, sans la tailler : à préférer à `trait` pour les mailles, dix fois plus léger. */
const fil = (o: Outils, sens: number, pts: readonly Pt[], e: number, mat: number, coul: number) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]]; o.cr.barre(sens, Math.max(0, a[0]), a[1], b[0], b[1], e / 2, 0.003, mat, coul, undefined, Math.abs(b[0] - a[0]) > 0.2 ? 4 : 1); } };
/** Fente ou ouïe posée à plat sur le capot, vue de dessus. */
const fente = (o: Outils, pts: readonly Pt[], mat: number = M.PLASTIQUE, coul = NOIR) => o.zone(-1, { dessus: pts }, mat, coul);

/** Tube d'échappement d'un seul côté (x signé, négatif = gauche de la voiture). */
const pot = (o: Outils, x: number, y: number, r: number, recul = 0.02) => {
  const { so, carene } = o.ca, z = carene.surFace(1, Math.abs(x), y, new THREE.Vector3()).z, T = (dz: number) => new THREE.Matrix4().makeTranslation(x, y, z + dz);
  so.geo(new THREE.CylinderGeometry(r, r, 0.12, 18, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, T(recul - 0.06));
  so.geo(new THREE.RingGeometry(r * 0.84, r, 18), M.CHROME, CHROME, T(recul)); so.geo(new THREE.CircleGeometry(r * 0.86, 18), M.PLASTIQUE, 0x050506, T(recul - 0.004));
};

export const BERLINES: Record<string, Portrait> = {
  mistral: {
    lunette: { face: [[-0.1, 1.020], [0.585, 1.020], [0.60, 1.045], [0.545, 1.350], [-0.1, 1.360]] },
    pli: 0.014,
    // Tarn civile : caisse de la Sport 220, calandre mince à jonc chromé, bas de bouclier étiré d'un antibrouillard à l'autre.
    archesPleines: true,
    profil: [[0.000, 0.71], [0.055, 0.778, 0.04], [0.170, 0.836, 0.10], [0.420, 0.893, 0.2], [0.800, 0.944, 0.2], [1.206, 0.984, 0.05], [2.020, 1.433, 0.22], [2.596, 1.470, 0.4], [3.439, 1.441, 0.3], [3.910, 1.378, 0.05], [4.158, 0.999, 0.04], [4.258, 0.91]],
    vitres: [[1.335, 0.917], [2.020, 1.364], [2.348, 1.400], [3.042, 1.396], [3.410, 1.351], [3.589, 1.107], [3.599, 1.066], [3.539, 1.006], [2.387, 0.957]],
    montants: [[2.417, 2.358], [3.261, 3.152]], porte: 2.437,
    visage: (o) => {
      const { zone, trait, rond, cr } = o;
      // Calandre mince à deux barreaux, jonc chromé en bas, pastille ronde au centre.
      zone(-1, { face: [[-0.1, 0.640], [0.43, 0.640], [0.40, 0.722], [-0.1, 0.734]] }, M.LAQUE, NOIR);
      for (const y of [0.684, 0.708]) trait(-1, [[-0.1, y + 0.004], [0.41, y]], 0.006, M.PLASTIQUE, 0x3a3f47);
      // Optiques en amande : pointe basse contre la calandre, elles montent et s'élargissent vers l'aile.
      const cote: Pt[] = [[-0.1, 0.55], [0.19, 0.60], [0.29, 0.660], [0.385, 0.785], [0.37, 0.835], [-0.1, 0.835]];
      zone(-1, { face: [[0.41, 0.648], [0.56, 0.622], [0.74, 0.622], [1.0, 0.660], [1.0, 0.85], [0.80, 0.822], [0.60, 0.765], [0.41, 0.724]], cote }, M.LAQUE, 0x1b1e23);
      zone(-1, { face: [[0.49, 0.660], [0.64, 0.650], [0.68, 0.755], [0.57, 0.735]], cote }, M.CHROME, 0x9aa3ad);
      zone(-1, { face: [[0.69, 0.652], [0.82, 0.670], [0.85, 0.805], [0.73, 0.772]], cote }, M.CHROME, 0x9aa3ad);
      rond(-1, 0.590, 0.700, 0.040, 0.036, M.PHARE, BLANC, 16, cote); rond(-1, 0.765, 0.720, 0.044, 0.040, M.PHARE, BLANC, 16, cote);
      trait(-1, [[0.45, 0.648], [0.60, 0.636], [0.76, 0.640], [0.88, 0.672], [0.90, 0.780]], 0.010, M.PHARE, BLANC, cote);
      zone(-1, { face: R(0.885, 1.0, 0.700, 0.740), cote }, M.CLIGNO, ORANGE);
      trait(-1, [[-0.1, 0.656], [0.45, 0.652]], 0.012, M.CHROME, CHROME);
      rond(-1, 0, 0.688, 0.056, 0.056, M.CHROME, CHROME, 20); rond(-1, 0, 0.688, 0.046, 0.046, M.LAQUE, 0x20242b, 20);
      // Bouclier : large bouche basse à lames, jonc chromé qui la surligne et remonte jusqu'aux antibrouillards de coin.
      zone(-1, { face: [[-0.1, 0.250], [0.52, 0.262], [0.70, 0.345], [0.62, 0.372], [-0.1, 0.366]] }, M.PLASTIQUE, NOIR);
      lames(o, -1, [0.285, 0.315, 0.342], -0.1, (y) => 0.50 + (y - 0.27) * 1.6, 0.007, M.PLASTIQUE, MAILLE);
      const coin: Pt[] = [[-0.1, 0.2], [0.24, 0.27], [0.27, 0.50], [-0.1, 0.50]];
      zone(-1, { face: [[0.70, 0.380], [0.80, 0.360], [1.0, 0.395], [1.0, 0.480], [0.86, 0.462]], cote: coin }, M.PLASTIQUE, NOIR);
      trait(-1, [[-0.1, 0.374], [0.60, 0.382], [0.74, 0.405], [0.90, 0.482]], 0.013, M.CHROME, CHROME, coin);
      zone(-1, { face: [[-0.1, 0.1], [0.86, 0.1], [0.90, 0.190], [-0.1, 0.190]] }, M.PLASTIQUE, GRIS_NOIR);
      cr.plaque(-1, 0.475, 0.26, 0.056, P.PC_AV);
      // Feux en deux parties qui tournent sur l'aile.
      const cf: Pt[] = [[-0.1, 0.78], [0.30, 0.838], [0.365, 0.855], [0.26, 1.005], [0.15, 1.02], [-0.1, 1.02]];
      zone(1, { face: [[0.32, 0.925], [0.40, 0.875], [0.54, 0.842], [1.0, 0.838], [1.0, 1.02], [0.74, 1.008], [0.36, 0.972], [0.325, 0.95]], cote: cf }, M.LAQUE, GRENAT);
      zone(1, { face: [[0.40, 0.925], [0.60, 0.925], [0.60, 0.988], [0.47, 0.978], [0.40, 0.955]], cote: cf }, M.FEU, ROUGE);
      zone(1, { face: R(0.63, 1.0, 0.932, 0.990), cote: cf }, M.FEU, ROUGE);
      trait(1, [[0.41, 0.944], [0.59, 0.944]], 0.014, M.FEU, VIF); trait(1, [[0.64, 0.944], [0.84, 0.944]], 0.014, M.FEU, VIF, cf);
      zone(1, { face: [[0.45, 0.866], [0.58, 0.863], [0.58, 0.914], [0.42, 0.916]] }, M.CHROME, 0xc7b0b2); zone(1, { face: R(0.62, 0.72, 0.862, 0.912) }, M.CHROME, 0xc7b0b2); zone(1, { face: R(0.735, 0.95, 0.862, 0.912), cote: cf }, M.FEU, ROUGE);
      trait(1, [[-0.1, 0.690], [0.56, 0.690], [0.600, 0.845]], 0.008, M.PLASTIQUE, NOIR);
      zone(1, { face: [[0.52, 0.365], [0.84, 0.385], [0.84, 0.412], [0.56, 0.390]] }, M.FEU, 0x9a1018);
      zone(1, { face: [[-0.1, 0.1], [0.80, 0.1], [0.74, 0.285], [-0.1, 0.285]] }, M.PLASTIQUE, GRIS_NOIR); trait(1, [[-0.1, 0.268], [0.72, 0.268]], 0.012, M.CHROME, SATIN);
      cr.plaque(1, 0.50, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => o.visiere(3.829, 4.008, -0.040, 0.028, -0.02, M.PEINTURE, o.ca.couleur),
  },
  berline_l6: {
    pli: 0.013,
    // Berline propulsion : capot long, custode en crochet, double naseau soudé, optiques à encoche, feux en L.
    archesPleines: true,
    profil: [[0.000, 0.60], [0.050, 0.700, 0.03], [0.200, 0.780, 0.08], [0.649, 0.880, 0.25], [1.426, 0.965, 0.05], [2.154, 1.366, 0.24], [2.639, 1.435, 0.35], [3.104, 1.422, 0.3], [3.448, 1.345, 0.22], [4.070, 1.084, 0.10], [4.589, 1.057, 0.05], [4.709, 0.986]],
    vitres: [[1.547, 0.938], [2.164, 1.285], [2.417, 1.350], [2.821, 1.361], [3.165, 1.335], [3.488, 1.247], [3.730, 1.139], [3.765, 1.107], [3.750, 1.063], [3.650, 1.023], [2.619, 0.968]],
    montants: [[2.680, 2.599], [3.387, 3.286, 0.022]], porte: 2.690, jonc: 0x17191d,
    visage: (o) => {
      const { zone, trait, flanc, cr } = o;
      // Optiques en deux modules, encoche en bas, qui rejoignent les naseaux.
      const cote: Pt[] = [[-0.1, 0.56], [0.20, 0.575], [0.28, 0.594], [0.43, 0.652], [0.54, 0.722], [0.46, 0.756], [-0.1, 0.77]];
      zone(-1, { face: [[0.345, 0.660], [0.405, 0.618], [0.56, 0.605], [0.575, 0.625], [0.62, 0.603], [1.0, 0.610], [1.0, 0.80], [0.72, 0.752], [0.345, 0.722]], cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.39, 0.635], [0.55, 0.622], [0.575, 0.705], [0.42, 0.695]], cote }, M.CHROME, 0x9aa3ad); zone(-1, { face: [[0.615, 0.620], [0.79, 0.618], [0.83, 0.725], [0.65, 0.712]], cote }, M.CHROME, 0x9aa3ad);
      for (const [x, w] of [[0.405, 0.145], [0.63, 0.17]] as const) trait(-1, [[x + 0.030, 0.690], [x, 0.636], [x + w, 0.628], [x + w + 0.030, 0.700]], 0.024, M.PHARE, BLANC, cote);
      zone(-1, { face: [[0.845, 0.640], [1.0, 0.648], [1.0, 0.685], [0.855, 0.672]], cote }, M.CLIGNO, ORANGE);
      // Double naseau : cadre satiné commun, maille sombre.
      zone(-1, { face: [[-0.1, 0.545], [0.05, 0.538], [0.29, 0.555], [0.368, 0.640], [0.345, 0.712], [0.26, 0.748], [-0.1, 0.755]] }, M.CHROME, 0x7f868f);
      zone(-1, { face: [[0.012, 0.558], [0.28, 0.570], [0.350, 0.640], [0.329, 0.702], [0.254, 0.734], [0.018, 0.740]] }, M.PLASTIQUE, NOIR);
      for (const x of [0.05, 0.095, 0.14, 0.185, 0.23, 0.275]) fil(o, -1, [[x - 0.008, 0.575], [x, 0.728]], 0.007, M.CHROME, 0x4b525b);
      for (const y of [0.600, 0.638, 0.676, 0.712]) fil(o, -1, [[0.02, y], [0.325, y]], 0.005, M.CHROME, 0x4b525b);
      // Bouclier : bouche basse en maille, prises triangulaires et leur équerre satinée.
      zone(-1, { face: [[-0.1, 0.262], [0.40, 0.262], [0.485, 0.405], [-0.1, 0.390]] }, M.PLASTIQUE, NOIR);
      lames(o, -1, [0.292, 0.322, 0.352, 0.380], -0.1, (y) => 0.41 + (y - 0.29) * 0.6, 0.005, M.PLASTIQUE, MAILLE);
      const coin: Pt[] = [[-0.1, 0.2], [0.34, 0.2], [0.34, 0.55], [-0.1, 0.55]];
      zone(-1, { face: [[0.51, 0.275], [0.80, 0.265], [0.80, 0.500], [0.70, 0.440], [0.56, 0.420]], cote: coin }, M.PLASTIQUE, NOIR);
      for (const y of [0.305, 0.340, 0.375]) fil(o, -1, [[0.54, y], [0.76, y]], 0.005, M.PLASTIQUE, MAILLE);
      trait(-1, [[0.79, 0.275], [0.835, 0.280], [0.845, 0.480], [0.765, 0.488]], 0.012, M.CHROME, 0xa9a08c, coin);
      zone(-1, { face: [[-0.1, 0.1], [0.86, 0.1], [0.90, 0.205], [0.55, 0.225], [-0.1, 0.205]] }, M.LAQUE, NOIR);
      cr.plaque(-1, 0.475, 0.26, 0.056, P.PC_AV);
      // Feux en L couché : verre fumé en haut, barre rouge en bas qui remonte sur l'aile.
      const cf: Pt[] = [[-0.1, 0.7], [0.25, 0.7], [0.36, 0.955], [0.30, 0.985], [-0.1, 0.99]];
      zone(1, { face: [[0.30, 0.930], [0.36, 0.815], [0.60, 0.800], [1.0, 0.795], [1.0, 1.0], [0.63, 0.965]], cote: cf }, M.LAQUE, 0x1c1214);
      zone(1, { face: [[0.345, 0.850], [0.37, 0.822], [1.0, 0.806], [1.0, 0.862], [0.60, 0.862]], cote: cf }, M.FEU, ROUGE);
      zone(1, { face: [[0.775, 0.860], [1.0, 0.860], [1.0, 0.975], [0.805, 0.960]], cote: cf }, M.FEU, ROUGE);
      trait(1, [[0.37, 0.836], [0.60, 0.836], [0.79, 0.836], [0.815, 0.945]], 0.014, M.FEU, VIF, cf);
      zone(1, { face: [[0.62, 0.885], [0.765, 0.882], [0.785, 0.945], [0.64, 0.940]], cote: cf }, M.CHROME, 0x6d5a5e);
      // Malle, catadioptres, ouïes verticales, diffuseur et sorties en trapèze.
      trait(1, [[-0.1, 0.660], [0.52, 0.662], [0.585, 0.800]], 0.008, M.PLASTIQUE, NOIR); trait(1, [[0.605, 0.800], [0.625, 0.965]], 0.006, M.PLASTIQUE, NOIR);
      zone(1, { face: [[0.55, 0.660], [0.81, 0.690], [0.80, 0.712], [0.56, 0.690]] }, M.FEU, 0xa81420);
      const joue: Pt[] = [[-0.1, 0.15], [0.42, 0.15], [0.42, 0.6], [-0.1, 0.6]];
      zone(1, { face: [[0.79, 0.535], [0.86, 0.520], [0.86, 0.330], [0.81, 0.400]], cote: joue }, M.LAQUE, NOIR);
      zone(1, { face: [[-0.1, 0.1], [0.86, 0.1], [0.82, 0.375], [0.70, 0.455], [0.48, 0.445], [0.40, 0.350], [-0.1, 0.350]], cote: joue }, M.LAQUE, 0x24272d);
      cr.plaque(1, 0.780, 0.26, 0.056, P.PC_AR);
      for (const [a, b] of [[0.49, 0.71]] as const) trapeze(o, [[a, 0.262], [b, 0.245], [b + 0.035, 0.335], [a + 0.03, 0.362]], 0.014, 0xaab1ba);
      flanc(-1, [[1.224, 0.690], [1.345, 0.700], [1.345, 0.716], [1.224, 0.708]], M.LAQUE, NOIR);
    },
    pieces: (o) => o.visiere(4.529, 4.694, 0.018, 0.020, 0.62, M.PEINTURE, o.ca.couleur, 14, 0.05),
  },
  quadri: {
    pli: 0.014,
    // Berline italienne : écu vertical, optiques en goutte, prises basses béantes, quatre sorties groupées dans un diffuseur noir.
    archesPleines: true,
    profil: [[0, 0.60], [0.040, 0.690, 0.03], [0.130, 0.768, 0.07], [0.330, 0.836, 0.15], [0.720, 0.905, 0.25], [1.38, 0.985, 0.05], [2.10, 1.360, 0.22], [2.58, 1.43, 0.35], [3.02, 1.408, 0.3], [3.40, 1.325, 0.25], [4.02, 1.085, 0.12], [4.52, 1.055, 0.05], [4.64, 0.975]],
    vitres: [[1.54, 0.905], [2.06, 1.205], [2.32, 1.300], [2.62, 1.325], [3.02, 1.312], [3.30, 1.272], [3.52, 1.180], [3.620, 1.100], [3.622, 1.076], [3.55, 1.022], [2.66, 0.952]],
    montants: [[2.66, 2.70, 0.050], [3.31, 3.33, 0.020]], porte: 2.65,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, caisse = o.ca.couleur;
      // Optiques en goutte couchée, pointe vers l'écu.
      const cote: Pt[] = [[-0.1, 0.57], [0.145, 0.615], [0.36, 0.658], [0.50, 0.756], [0.49, 0.785], [0.42, 0.800], [-0.1, 0.80]];
      zone(-1, { face: [[0.375, 0.642], [0.45, 0.628], [0.70, 0.612], [0.82, 0.626], [1.0, 0.650], [1.0, 0.84], [0.86, 0.800], [0.42, 0.682]], cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.50, 0.640], [0.64, 0.630], [0.69, 0.720], [0.55, 0.688]], cote }, M.CHROME, 0x7e8792);
      rond(-1, 0.725, 0.695, 0.064, 0.059, M.CHROME, 0xaab3bd, 14, cote); rond(-1, 0.725, 0.695, 0.056, 0.053, M.PHARE, BLANC, 14, cote);
      trait(-1, [[0.41, 0.650], [0.52, 0.636], [0.70, 0.622], [0.84, 0.640]], 0.016, M.PHARE, BLANC, cote);
      // Prises basses en nid d'abeille, coin plein, lame noire.
      zone(-1, { face: [[0.115, 0.258], [0.66, 0.268], [0.80, 0.335], [0.72, 0.405], [0.44, 0.412], [0.180, 0.470]], cote: [[-0.1, 0.2], [0.34, 0.2], [0.34, 0.5], [-0.1, 0.5]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.290, 0.320, 0.350, 0.380]) fil(o, -1, [[0.14 + (y - 0.29) * 0.3, y], [0.56, y]], 0.006, M.PLASTIQUE, MAILLE);
      for (const x of [0.22, 0.29, 0.36, 0.43, 0.50]) fil(o, -1, [[x, 0.275], [x + 0.03, 0.400]], 0.006, M.PLASTIQUE, MAILLE);
      zone(-1, { face: [[-0.1, 0.1], [0.86, 0.1], [0.90, 0.215], [-0.1, 0.235]] }, M.LAQUE, NOIR);
      // Écu : jonc satiné, maille noire, pointe jusqu'au bas du bouclier.
      zone(-1, { face: [[-0.1, 0.232], [0.030, 0.239], [0.085, 0.368], [0.172, 0.607], [0.158, 0.674], [0.10, 0.698], [-0.1, 0.701]] }, M.CHROME, SATIN);
      zone(-1, { face: [[-0.1, 0.269], [0.018, 0.276], [0.062, 0.382], [0.144, 0.607], [0.134, 0.657], [0.09, 0.675], [-0.1, 0.677]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.36, 0.42, 0.48, 0.54, 0.60, 0.66]) fil(o, -1, [[-0.1, y], [0.045 + (y - 0.36) * 0.32, y]], 0.006, M.PLASTIQUE, 0x4a5058);
      // Feux effilés, bord intérieur en pointe.
      const cf: Pt[] = [[-0.1, 0.76], [0.10, 0.828], [0.385, 0.892], [0.52, 0.948], [0.50, 0.966], [0.38, 0.984], [-0.1, 0.984]];
      zone(1, { face: [[0.36, 0.868], [0.42, 0.822], [0.62, 0.830], [1.0, 0.835], [1.0, 1.0], [0.80, 0.982], [0.44, 0.918]], cote: cf }, M.LAQUE, GRENAT);
      zone(1, { face: [[0.56, 0.842], [1.0, 0.848], [1.0, 0.99], [0.80, 0.970], [0.60, 0.932]], cote: cf }, M.FEU, 0x9c1019);
      trait(1, [[0.40, 0.868], [0.46, 0.904], [0.66, 0.938], [1.0, 0.962]], 0.013, M.FEU, VIF, cf); trait(1, [[0.40, 0.868], [0.45, 0.838], [0.85, 0.850]], 0.013, M.FEU, VIF, cf);
      zone(1, { face: [[-0.1, 0.735], [0.29, 0.735], [0.33, 0.870], [-0.1, 0.880]] }, M.PEINTURE, new THREE.Color(caisse).multiplyScalar(0.6).getHex());
      cr.plaque(1, 0.800, 0.26, 0.056, P.PC_AR);
      trait(1, [[-0.1, 0.600], [0.50, 0.602], [0.575, 0.795]], 0.008, M.PLASTIQUE, NOIR); trait(1, [[0.565, 0.935], [0.60, 1.03]], 0.006, M.PLASTIQUE, NOIR);
      zone(1, { face: [[-0.1, 0.1], [0.92, 0.1], [0.92, 0.215], [0.78, 0.395], [0.36, 0.395], [0.30, 0.335], [-0.1, 0.335]], cote: [[-0.1, 0], [0.40, 0], [0.40, 0.20], [0.22, 0.42], [-0.1, 0.42]] }, M.LAQUE, GRIS_NOIR);
      for (const x of [0.06, 0.18, 0.30]) zone(1, { face: R(x - 0.008, x + 0.008, 0.1, 0.330) }, M.LAQUE, 0x3a3f47);
      // Écopes de capot, sortie d'air en goutte derrière la roue, bas de caisse noir.
      fente(o, [[0.345, 0.98], [0.375, 0.96], [0.500, 1.20], [0.490, 1.24]]);
      flanc(-1, [[1.165, 0.655], [1.200, 0.690], [1.255, 0.650], [1.330, 0.545], [1.335, 0.515], [1.305, 0.518], [1.225, 0.575]], M.PLASTIQUE, NOIR);
      zone(-1, { cote: [[1.55, 0.05], [3.20, 0.05], [3.20, 0.195], [1.75, 0.205]] }, M.LAQUE, GRIS_NOIR);
    },
    pieces: (o) => {
      const { so, carene } = o.ca, p = new THREE.Vector3(), q = new THREE.Vector3();
      o.visiere(4.42, 4.645, 0.022, 0.016, 0.66, M.LAQUE, 0x14161a, 14, 0.07);
      o.sortie(0.500, 0.300, 0.044, 0.03); o.sortie(0.605, 0.305, 0.044, 0.03);
      // Plaque déportée à gauche de l'écu.
      carene.surFace(-1, 0.20, 0.520, p); carene.surFace(-1, 0.62, 0.520, q);
      const a = -Math.atan2(q.z - p.z, 0.42);
      for (const [w, h, c, dz] of [[0.42, 0.115, NOIR, 0], [0.40, 0.098, 0xe9ebee, 0.004]] as const) so.geo(new THREE.BoxGeometry(w, h, 0.012), M.PLASTIQUE, c, new THREE.Matrix4().makeRotationY(-a).setPosition(-0.41, 0.520, (p.z + q.z) / 2 - 0.022 - dz), P.PC_AV);
    },
  },
  citadine: {
    pli: 0.012,
    lunette: { face: [[-0.1, 1.060], [0.590, 1.060], [0.605, 1.085], [0.535, 1.385], [-0.1, 1.395]] },
    // Petit cube à roues aux coins : gros yeux ronds, museau noir en bouche de poisson, hayon entièrement vitré de noir.
    archesPleines: true,
    profil: [[0.000, 0.62], [0.028, 0.755, 0.02], [0.090, 0.845, 0.05], [0.230, 0.908, 0.12], [0.500, 0.968, 0.2], [0.884, 1.026, 0.05], [1.500, 1.393, 0.20], [2.100, 1.478, 0.45], [2.851, 1.462, 0.3], [3.275, 1.415, 0.06], [3.500, 0.985, 0.10], [3.600, 0.78]],
    vitres: [[0.963, 0.945], [1.550, 1.304], [1.824, 1.370], [2.215, 1.383], [2.949, 1.366], [3.077, 1.334], [3.099, 1.279], [3.024, 0.995], [2.019, 0.985]],
    montants: [[2.059, 2.156, 0.042]], porte: 2.039,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      // Optiques larges et rondes d'épaule, posées sur l'aile.
      const cote: Pt[] = [[-0.1, 0.56], [0.17, 0.595], [0.30, 0.690], [0.375, 0.800], [0.35, 0.880], [0.20, 0.880], [-0.1, 0.88]];
      zone(-1, { face: [[0.40, 0.660], [0.48, 0.622], [0.62, 0.612], [1.0, 0.640], [1.0, 0.90], [0.62, 0.836], [0.50, 0.785]], cote }, M.CHROME, 0xb9c1ca);
      zone(-1, { face: [[0.435, 0.664], [0.51, 0.628], [0.62, 0.622], [0.67, 0.640], [0.67, 0.795], [0.60, 0.795], [0.50, 0.745]], cote }, M.LAQUE, 0x4a515b);
      rond(-1, 0.580, 0.708, 0.060, 0.056, M.CHROME, 0xdde3e9, 16, cote); rond(-1, 0.580, 0.708, 0.051, 0.048, M.PHARE, BLANC, 16, cote); rond(-1, 0.720, 0.745, 0.046, 0.044, M.CHROME, 0xdde3e9, 14, cote); rond(-1, 0.720, 0.745, 0.039, 0.037, M.PHARE, BLANC, 14, cote);
      zone(-1, { face: [[0.45, 0.652], [0.52, 0.622], [0.54, 0.650], [0.47, 0.680]], cote }, M.CLIGNO, ORANGE);
      // Filet noir et rouge entre les optiques.
      zone(-1, { face: [[-0.1, 0.640], [0.42, 0.632], [0.44, 0.690], [-0.1, 0.702]] }, M.PLASTIQUE, NOIR); trait(-1, [[-0.1, 0.660], [0.43, 0.650]], 0.016, M.LAQUE, 0xd91420);
      // Bouche pleine largeur : cadre gris anthracite, laque noire, deux grilles, antibrouillards ronds.
      const m: Pt[] = [[-0.1, 0.2], [0.27, 0.2], [0.30, 0.6], [-0.1, 0.6]];
      zone(-1, { face: [[-0.1, 0.268], [0.50, 0.268], [0.72, 0.325], [0.80, 0.375], [0.79, 0.520], [0.74, 0.558], [-0.1, 0.556]], cote: m }, M.PLASTIQUE, 0x2e3137);
      zone(-1, { face: [[-0.1, 0.285], [0.49, 0.285], [0.70, 0.345], [0.765, 0.385], [0.755, 0.510], [0.72, 0.535], [-0.1, 0.534]], cote: m }, M.LAQUE, NOIR);
      for (const y of [0.505, 0.523]) fil(o, -1, [[-0.1, y], [0.56, y]], 0.005, M.PLASTIQUE, MAILLE); for (const y of [0.305, 0.325, 0.345]) fil(o, -1, [[-0.1, y], [0.50, y]], 0.005, M.PLASTIQUE, MAILLE);
      rond(-1, 0.670, 0.440, 0.048, 0.044, M.CHROME, SATIN, 16); rond(-1, 0.670, 0.440, 0.036, 0.033, M.CHROME, 0x5c636d, 16); rond(-1, 0.670, 0.440, 0.018, 0.017, M.PHARE, 0xdfe6ee, 10);
      zone(-1, { face: [[-0.1, 0.1], [0.86, 0.1], [0.90, 0.195], [-0.1, 0.212]] }, M.LAQUE, NOIR);
      cr.plaque(-1, 0.425, 0.26, 0.056, P.PC_AV);
      // Hayon laqué noir de la ceinture au bouclier, feux verticaux à crochet dans ses angles, filet rouge.
      zone(1, { face: [[-0.1, 0.700], [0.655, 0.710], [0.700, 0.850], [0.640, 1.08], [0.50, 1.44], [-0.1, 1.44]], cote: [[-0.1, 0.6], [0.32, 0.6], [0.32, 1.05], [0.44, 1.42], [-0.1, 1.46]] }, M.PLASTIQUE, 0x101216);
      const cf: Pt[] = [[-0.1, 0.6], [0.34, 0.6], [0.34, 1.2], [-0.1, 1.2]];
      zone(1, { face: [[0.525, 0.725], [0.660, 0.728], [0.703, 0.850], [0.655, 1.060], [0.625, 1.085], [0.575, 1.010], [0.525, 0.870]], cote: cf }, M.LAQUE, 0x4a090e);
      zone(1, { face: [[0.570, 0.965], [0.625, 0.965], [0.615, 0.995], [0.580, 0.995]], cote: cf }, M.CLIGNO, 0x5a1a12);
      trait(1, [[0.655, 0.950], [0.680, 0.850], [0.655, 0.785], [0.545, 0.785], [0.545, 0.865], [0.585, 0.945], [0.655, 0.950]], 0.026, M.FEU, VIF, cf);
      zone(1, { face: [[0.535, 0.732], [0.652, 0.735], [0.660, 0.762], [0.535, 0.762]], cote: cf }, M.CHROME, 0xd9c9ca);
      trait(1, [[-0.1, 0.735], [0.515, 0.738]], 0.012, M.LAQUE, 0xd91420);
      zone(1, { face: [[0.52, 0.415], [0.79, 0.425], [0.79, 0.458], [0.56, 0.452]], cote: [[-0.1, 0.3], [0.20, 0.3], [0.20, 0.6], [-0.1, 0.6]] }, M.FEU, 0x9a1018);
      zone(1, { face: [[-0.1, 0.1], [0.86, 0.1], [0.70, 0.285], [0.52, 0.340], [-0.1, 0.345]] }, M.PLASTIQUE, GRIS_NOIR);
      cr.plaque(1, 0.520, 0.26, 0.056, P.PC_AR);
      // Filets de bas de caisse, badge d'aile.
      flanc(-1, [[0.963, 0.292], [2.763, 0.330], [2.763, 0.385], [0.963, 0.350]], M.LAQUE, NOIR); flanc(-1, [[0.963, 0.268], [2.763, 0.300], [2.763, 0.314], [0.963, 0.281]], M.LAQUE, NOIR);
      flanc(-1, [[0.933, 0.770], [1.080, 0.782], [0.963, 0.795]], M.CHROME, CHROME);
    },
    pieces: (o) => { o.visiere(3.148, 3.370, -0.020, 0.030, -0.02, M.LAQUE, NOIR); pot(o, -0.44, 0.270, 0.036, 0.03); },
  },
  libellule: {
    // Bouille de console rétro : bandeau noir à yeux ronds devant comme derrière, pavillon et montants noirs, custode peinte.
    archesPleines: true,
    profil: [[0, 0.60], [0.05, 0.755, 0.04], [0.20, 0.835, 0.10], [0.55, 0.950, 0.25], [0.95, 1.000, 0.05], [1.42, 1.318, 0.10], [1.73, 1.442, 0.22], [2.49, 1.50, 0.45], [3.16, 1.462, 0.25], [3.36, 1.395, 0.06], [3.68, 1.050, 0.08], [3.85, 0.920, 0.08], [3.92, 0.79]],
    vitres: [[1.13, 1.006], [1.68, 1.345], [1.88, 1.398], [2.24, 1.412], [2.88, 1.392], [3.055, 1.068], [2.95, 1.018], [2.2, 1.006]],
    montants: [[2.24, 2.33, 0.068]], porte: 2.19,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, sombre = 0x2b3038;
      // Pavillon, montants avant et entourage de vitres noirs ; la custode reste couleur caisse.
      zone(-1, { cote: [[0.97, 1.003], [1.16, 1.000], [1.74, 1.31], [2.86, 1.31], [2.89, 1.402], [3.20, 1.402], [3.30, 1.372], [3.45, 1.60], [0.97, 1.60]] }, M.LAQUE, NOIR);
      const bandeau = (y0: number, y1: number, x: number, r: number): Pt[] => [[-0.1, y0], [x - r, y0], [x - r * 0.3, y0 + r * 0.3], [x, y0 + r], [x, y1 - r], [x - r * 0.3, y1 - r * 0.3], [x - r, y1], [-0.1, y1]];
      const cote: Pt[] = [[-0.1, 0.5], [0.30, 0.5], [0.30, 0.9], [-0.1, 0.9]];
      zone(-1, { face: bandeau(0.585, 0.800, 0.800, 0.080), cote }, M.LAQUE, NOIR);
      zone(-1, { face: bandeau(0.597, 0.788, 0.560, 0.012) }, M.PLASTIQUE, 0x1b1e23);
      for (const [r, m, c] of [[0.090, M.CHROME, 0x3b424c], [0.080, M.LAQUE, sombre], [0.074, M.PHARE, BLANC], [0.055, M.LAQUE, sombre], [0.032, M.CHROME, 0xb8c1cb], [0.030, M.PHARE, BLANC]] as const) rond(-1, 0.690, 0.692, r, r, m, c, 22, cote);
      // Trappe de charge vitrée au milieu du capot.
      zone(-1, { dessus: [[-0.1, 0.36], [0.17, 0.36], [0.20, 0.40], [0.235, 0.58], [0.21, 0.62], [-0.1, 0.62]] }, M.LAQUE, NOIR);
      zone(-1, { dessus: [[-0.1, 0.385], [0.155, 0.385], [0.200, 0.590], [-0.1, 0.590]] }, M.LAQUE, 0x2a2e35);
      // Bas noir, filet satiné, antibrouillards en gélule.
      const bas: Pt[] = [[-0.1, 0], [0.60, 0], [0.60, 0.335], [-0.1, 0.345]];
      zone(-1, { cote: bas }, M.LAQUE, NOIR); trait(-1, [[-0.1, 0.232], [0.80, 0.240]], 0.014, M.CHROME, SATIN, cote.map(([a, b]) => [a, b - 0.4] as Pt));
      zone(-1, { face: [[0.62, 0.285], [0.76, 0.290], [0.76, 0.312], [0.62, 0.310]] }, M.PHARE, 0xdfe6ee);
      cr.plaque(-1, 0.455, 0.26, 0.056, P.PC_AV);
      // Même bandeau à l'arrière, anneaux rouges.
      const cr2: Pt[] = [[-0.1, 0.6], [0.34, 0.6], [0.34, 1.05], [-0.1, 1.05]];
      zone(1, { face: bandeau(0.695, 0.945, 0.830, 0.095), cote: cr2 }, M.LAQUE, NOIR);
      for (const [r, m, c] of [[0.104, M.CHROME, 0x3b424c], [0.095, M.LAQUE, 0x2a090c], [0.082, M.FEU, VIF], [0.050, M.LAQUE, 0x2a090c], [0.034, M.CHROME, 0x8a6a6e]] as const) rond(1, 0.705, 0.820, r, r, m, c, 22, cr2);
      zone(1, { face: R(0.38, 0.50, 0.835, 0.858) }, M.CHROME, 0xc9ced5);
      trait(1, [[-0.1, 0.985], [0.60, 0.985]], 0.006, M.PLASTIQUE, NOIR); trait(1, [[-0.1, 0.665], [0.60, 0.668], [0.655, 0.700]], 0.007, M.PLASTIQUE, NOIR);
      zone(1, { cote: [[-0.1, 0], [0.60, 0], [0.60, 0.335], [-0.1, 0.365]] }, M.LAQUE, NOIR); trait(1, [[-0.1, 0.262], [0.80, 0.262]], 0.014, M.CHROME, SATIN, cote.map(([a, b]) => [a, b - 0.4] as Pt));
      zone(1, { face: R(0.44, 0.58, 0.305, 0.332) }, M.FEU, 0x9a1018);
      cr.plaque(1, 0.440, 0.26, 0.056, P.PC_AR);
      // Bas de caisse noir, poignée affleurante.
      zone(-1, { cote: [[1.0, 0.05], [2.95, 0.05], [2.95, 0.335], [1.0, 0.335]] }, M.LAQUE, NOIR);
      flanc(-1, [[1.92, 0.828], [2.14, 0.834], [2.14, 0.870], [1.92, 0.864]], M.PLASTIQUE, NOIR); flanc(-1, [[1.926, 0.834], [2.134, 0.840], [2.134, 0.864], [1.926, 0.858]], M.PEINTURE, o.ca.couleur);
    },
    sansPoignee: true,
    pieces: (o) => o.visiere(3.20, 3.44, -0.020, 0.030, -0.03, M.LAQUE, NOIR),
  },
  luciole: {
    pli: 0.013,
    // Citadine au lion : calandre béante sans cadre, crocs lumineux, bandeau noir arrière à trois griffes.
    archesPleines: true,
    profil: [[0.000, 0.584], [0.055, 0.696, 0.03], [0.220, 0.783, 0.09], [0.605, 0.885, 0.25], [1.120, 0.978, 0.05], [1.820, 1.338, 0.20], [2.300, 1.423, 0.40], [2.900, 1.401, 0.35], [3.460, 1.325, 0.08], [3.820, 1.017, 0.08], [3.960, 0.919, 0.05], [4.060, 0.778]],
    vitres: [[1.220, 0.926], [1.800, 1.257], [2.050, 1.325], [2.450, 1.338], [2.960, 1.315], [3.200, 1.265], [3.290, 1.172], [3.200, 0.992], [2.300, 0.952]],
    montants: [[2.30, 2.37, 0.045], [3.03, 3.00, 0.018]], porte: 2.28,
    visage: (o) => {
      const { zone, trait, flanc, cr } = o;
      // Toit noir, montants couleur caisse.
      zone(-1, { cote: [[1.680, 1.294], [1.900, 1.358], [2.300, 1.380], [3.000, 1.354], [3.540, 1.265], [3.700, 1.600], [1.760, 1.600]] }, M.LAQUE, NOIR);
      // Calandre en damier, large en haut, resserrée en bas, rien autour.
      zone(-1, { face: [[-0.1, 0.268], [0.27, 0.272], [0.44, 0.400], [0.520, 0.560], [0.500, 0.640], [-0.1, 0.660]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.32, 0.36, 0.40, 0.44, 0.48, 0.52, 0.56, 0.60]) { const l = 0.24 + (y - 0.30) * 0.85; for (let x = 0.03; x < Math.min(l, 0.49); x += 0.075) fil(o, -1, [[x, y], [x + 0.040, y]], 0.012, M.CHROME, 0x6a727c); }
      // Lame noire en sourire sous la calandre, menton couleur caisse.
      zone(-1, { face: [[-0.1, 0.222], [0.30, 0.225], [0.48, 0.300], [0.72, 0.362], [0.50, 0.352], [0.405, 0.340], [0.27, 0.262], [-0.1, 0.258]] }, M.LAQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.1], [0.86, 0.1], [0.88, 0.180], [-0.1, 0.180]] }, M.PLASTIQUE, GRIS_NOIR);
      // Optiques effilées à trois griffes, croc qui descend sur le bouclier.
      const cote: Pt[] = [[-0.1, 0.52], [0.18, 0.56], [0.42, 0.735], [0.40, 0.785], [0.2, 0.80], [-0.1, 0.80]];
      zone(-1, { face: [[0.505, 0.620], [0.60, 0.585], [1.0, 0.600], [1.0, 0.80], [0.68, 0.752], [0.53, 0.672]], cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.545, 0.636], [0.610, 0.612], [0.625, 0.690], [0.565, 0.668]], cote }, M.CHROME, 0x8b949f);
      for (const x of [0.650, 0.695, 0.740]) zone(-1, { face: [[x, 0.602], [x + 0.022, 0.604], [x + 0.034, 0.735], [x + 0.012, 0.728]], cote }, M.PHARE, BLANC);
      zone(-1, { face: [[0.700, 0.330], [0.716, 0.326], [0.795, 0.560], [0.772, 0.572]], cote: [[-0.1, 0.2], [0.42, 0.2], [0.42, 0.6], [-0.1, 0.6]] }, M.PHARE, BLANC);
      cr.plaque(-1, 0.430, 0.26, 0.056, P.PC_AV);
      // Bandeau noir arrière, trois griffes rouges inclinées à chaque bout.
      const cf: Pt[] = [[-0.1, 0.80], [0.24, 0.845], [0.36, 0.905], [0.47, 1.015], [0.43, 1.060], [-0.1, 1.060]];
      zone(1, { face: [[-0.1, 0.898], [0.42, 0.888], [0.50, 0.848], [1.0, 0.840], [1.0, 1.075], [0.60, 1.005], [-0.1, 0.995]], cote: cf }, M.LAQUE, NOIR);
      zone(1, { face: [[0.500, 0.864], [1.0, 0.854], [1.0, 1.020], [0.60, 0.988], [0.475, 0.980]], cote: cf }, M.LAQUE, 0x35090d);
      for (const x of [0.525, 0.600, 0.675]) zone(1, { face: [[x, 0.876], [x + 0.038, 0.876], [x + 0.066, 0.988], [x + 0.028, 0.986]], cote: cf }, M.FEU, VIF);
      trait(1, [[-0.1, 0.720], [0.50, 0.722], [0.62, 0.850]], 0.006, M.PLASTIQUE, NOIR);
      // Bas de bouclier noir en trapèze, plaque dedans, catadioptres.
      zone(1, { face: [[-0.1, 0.1], [0.62, 0.1], [0.66, 0.300], [0.80, 0.420], [0.62, 0.465], [-0.1, 0.480]] }, M.LAQUE, GRIS_NOIR);
      zone(1, { face: [[0.34, 0.262], [0.62, 0.270], [0.60, 0.300], [0.34, 0.290]] }, M.FEU, 0x9a1018);
      cr.plaque(1, 0.400, 0.26, 0.056, P.PC_AR);
      flanc(-1, [[1.14, 0.180], [2.98, 0.180], [2.98, 0.225], [1.14, 0.215]], M.PLASTIQUE, GRIS_NOIR);
    },
    pieces: (o) => o.visiere(3.34, 3.60, -0.014, 0.030, -0.02, M.LAQUE, NOIR),
  },
  colibri: {
    pli: 0.011,
    lunette: { face: [[-0.1, 1.035], [0.54, 1.035], [0.565, 1.065], [0.490, 1.325], [-0.1, 1.345]] },
    // Petit galet à quatre yeux ronds, bouclier de course à grosses narines, moustache noire sous le nez.
    archesPleines: true,
    profil: [[0.000, 0.62], [0.035, 0.745, 0.03], [0.110, 0.835, 0.07], [0.280, 0.905, 0.16], [0.560, 0.962, 0.22], [0.879, 1.012, 0.05], [1.480, 1.365, 0.18], [1.930, 1.483, 0.40], [2.500, 1.470, 0.35], [3.040, 1.380, 0.12], [3.410, 1.000, 0.12], [3.579, 0.880, 0.05], [3.660, 0.74]],
    vitres: [[0.998, 0.950], [1.480, 1.285], [1.740, 1.372], [2.110, 1.398], [2.430, 1.365], [2.610, 1.300], [2.715, 1.205], [2.735, 1.115], [2.690, 1.035], [2.610, 0.993], [1.999, 0.964]],
    montants: [[2.148, 2.198, 0.040]], porte: 2.128,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, caisse = o.ca.couleur;
      // Phare rond sur l'aile, feu de jour rond dans le bouclier.
      const cote: Pt[] = [[-0.1, 0.4], [0.50, 0.4], [0.50, 0.95], [-0.1, 0.95]];
      for (const [r, m, c] of [[0.116, M.CHROME, CHROME], [0.104, M.CHROME, 0x6b737d], [0.088, M.CHROME, 0xd4dae0], [0.056, M.LAQUE, 0x2a2e35], [0.052, M.PHARE, BLANC]] as const) rond(-1, 0.598, 0.735, r, r, m, c, 22, cote);
      for (const [r, m, c] of [[0.076, M.CHROME, CHROME], [0.066, M.CHROME, 0x767f8a], [0.045, M.PHARE, BLANC], [0.020, M.CHROME, 0x9ba4ae]] as const) rond(-1, 0.628, 0.535, r, r, m, c, 20, cote);
      // Moustache : fente noire, jonc chromé, écusson uni.
      zone(-1, { face: [[-0.1, 0.628], [0.28, 0.634], [0.33, 0.648], [0.28, 0.662], [-0.1, 0.660]] }, M.PLASTIQUE, NOIR);
      trait(-1, [[0.07, 0.690], [0.30, 0.700]], 0.020, M.CHROME, CHROME);
      zone(-1, { face: [[-0.1, 0.630], [0.030, 0.640], [0.055, 0.680], [0.050, 0.722], [-0.1, 0.728]] }, M.CHROME, 0xb9bec5); zone(-1, { face: [[-0.1, 0.642], [0.024, 0.650], [0.043, 0.684], [0.039, 0.712], [-0.1, 0.716]] }, M.LAQUE, 0x8d1a1e);
      // Bouclier : large bouche noire, narines à antibrouillard, lèvre.
      zone(-1, { face: [[-0.1, 0.225], [0.44, 0.225], [0.50, 0.300], [0.47, 0.430], [-0.1, 0.435]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.262, 0.300, 0.338, 0.376, 0.410]) fil(o, -1, [[-0.1, y], [0.455, y]], 0.006, M.PLASTIQUE, MAILLE);
      const n: Pt[] = [[-0.1, 0.1], [0.36, 0.1], [0.36, 0.5], [-0.1, 0.5]];
      zone(-1, { face: [[0.540, 0.240], [0.74, 0.262], [0.80, 0.330], [0.74, 0.430], [0.555, 0.408], [0.515, 0.330]], cote: n }, M.PLASTIQUE, NOIR);
      rond(-1, 0.635, 0.335, 0.046, 0.046, M.CHROME, SATIN, 16, n); rond(-1, 0.635, 0.335, 0.035, 0.035, M.CHROME, 0x6b747f, 16, n); rond(-1, 0.635, 0.335, 0.017, 0.017, M.PHARE, 0xdfe6ee, 10, n);
      zone(-1, { face: [[-0.1, 0.1], [0.82, 0.1], [0.84, 0.200], [-0.1, 0.205]] }, M.LAQUE, GRIS_NOIR);
      cr.plaque(-1, 0.485, 0.26, 0.056, P.PC_AV);
      // Feux en anneau à cœur peint.
      const cf: Pt[] = [[-0.1, 0.6], [0.26, 0.6], [0.32, 0.86], [0.34, 1.0], [-0.1, 1.0]], bague = (e: number): Pt[] => [[0.525 + e, 0.715 + e], [0.660 - e, 0.720 + e], [0.700 - e, 0.760 + e], [0.690 - e, 0.920 - e], [0.650 - e, 0.955 - e], [0.555 + e, 0.950 - e], [0.520 + e, 0.900 - e]];
      zone(1, { face: bague(-0.008), cote: cf }, M.LAQUE, 0x3a0a0d); zone(1, { face: bague(0), cote: cf }, M.FEU, VIF); zone(1, { face: bague(0.034), cote: cf }, M.PEINTURE, caisse);
      trait(1, [[-0.1, 0.575], [0.50, 0.580], [0.52, 0.715]], 0.006, M.PLASTIQUE, NOIR);
      zone(1, { face: [[-0.1, 0.862], [0.17, 0.862], [0.20, 0.885], [-0.1, 0.895]] }, M.CHROME, SATIN);
      cr.plaque(1, 0.780, 0.26, 0.056, P.PC_AR);
      // Diffuseur noir à ailettes, ouïes de coin.
      zone(1, { face: [[-0.1, 0.1], [0.80, 0.1], [0.80, 0.220], [0.68, 0.360], [0.40, 0.385], [-0.1, 0.390]] }, M.PLASTIQUE, NOIR);
      for (const x of [0.07, 0.17, 0.27]) zone(1, { face: R(x - 0.008, x + 0.008, 0.1, 0.350) }, M.LAQUE, 0x3a3f47);
      zone(1, { face: [[0.56, 0.455], [0.74, 0.462], [0.73, 0.505], [0.58, 0.495]], cote: cf.map(([a, b]) => [a, b - 0.3] as Pt) }, M.FEU, 0x9a1018);
      // Filets de bas de caisse.
      const filet = 0xc92a2a;
      flanc(-1, [[1.028, 0.300], [2.594, 0.333], [2.594, 0.393], [1.028, 0.365]], M.LAQUE, filet); flanc(-1, [[1.028, 0.272], [2.594, 0.303], [2.594, 0.316], [1.028, 0.286]], M.LAQUE, filet);
      zone(-1, { cote: [[1.008, 0.05], [2.693, 0.05], [2.693, 0.205], [1.008, 0.195]] }, M.LAQUE, GRIS_NOIR);
    },
    pieces: (o) => {
      o.visiere(2.991, 3.244, -0.012, 0.030, -0.02, M.PEINTURE, o.ca.couleur);
      o.sortie(0.400, 0.265, 0.040, 0.03); o.sortie(0.500, 0.270, 0.040, 0.03);
    },
  },
  swift: {
    // Pare-brise en visière à montants noirs, optiques dressées sur l'aile, calandre en entonnoir, feux bombés sur la hanche.
    archesPleines: true,
    profil: [[0, 0.62], [0.05, 0.750, 0.03], [0.20, 0.850, 0.09], [0.58, 0.960, 0.25], [1.02, 1.045, 0.05], [1.62, 1.395, 0.18], [2.12, 1.500, 0.40], [2.70, 1.490, 0.35], [3.32, 1.415, 0.08], [3.62, 1.080, 0.08], [3.79, 0.985, 0.05], [3.89, 0.82]],
    vitres: [[1.14, 0.985], [1.62, 1.318], [1.88, 1.392], [2.30, 1.412], [2.85, 1.390], [3.14, 1.340], [3.20, 1.250], [3.06, 1.085], [2.15, 1.010]],
    montants: [[2.17, 2.20, 0.040]], porte: 2.15,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      // Montants avant noirs : le pavillon flotte.
      zone(-1, { cote: [[1.02, 0.99], [1.18, 0.985], [1.68, 1.335], [1.60, 1.365]], face: [[0.35, 0.9], [1, 0.9], [1, 1.6], [0.35, 1.6]] }, M.LAQUE, NOIR);
      // Optique haute, pointe basse vers la calandre, pointe haute vers le pare-brise.
      const cote: Pt[] = [[-0.1, 0.56], [0.16, 0.60], [0.44, 0.76], [0.62, 0.945], [0.52, 0.955], [0.20, 0.90], [-0.1, 0.86]];
      zone(-1, { face: [[0.485, 0.690], [0.52, 0.635], [0.66, 0.640], [1.0, 0.700], [1.0, 1.0], [0.72, 0.950], [0.57, 0.835], [0.50, 0.755]], cote }, M.CHROME, 0xb4bcc5);
      zone(-1, { face: [[0.505, 0.692], [0.535, 0.652], [0.66, 0.658], [0.72, 0.700], [0.75, 0.880], [0.70, 0.905], [0.585, 0.812], [0.52, 0.745]], cote }, M.LAQUE, 0x353a42);
      rond(-1, 0.625, 0.745, 0.074, 0.074, M.CHROME, 0xdde3e9, 18, cote); rond(-1, 0.625, 0.745, 0.058, 0.058, M.LAQUE, 0x2a2e35, 16, cote); rond(-1, 0.625, 0.745, 0.054, 0.054, M.PHARE, BLANC, 14, cote);
      rond(-1, 0.540, 0.695, 0.040, 0.040, M.PHARE, BLANC, 12, cote);
      // Calandre en entonnoir : maille noire du capot au bas du bouclier, barrette caisse derrière la plaque.
      zone(-1, { face: [[-0.1, 0.232], [0.44, 0.232], [0.50, 0.290], [0.415, 0.450], [0.46, 0.660], [0.42, 0.705], [-0.1, 0.725]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.265, 0.300, 0.335, 0.370, 0.405, 0.560, 0.595, 0.630, 0.665, 0.695]) fil(o, -1, [[-0.1, y], [0.405, y]], 0.006, M.PLASTIQUE, 0x4a5058);
      for (let x = 0.04; x < 0.42; x += 0.062) { fil(o, -1, [[x, 0.560], [x + 0.006, 0.700]], 0.005, M.PLASTIQUE, 0x4a5058); fil(o, -1, [[x, 0.250], [x, 0.405]], 0.005, M.PLASTIQUE, 0x4a5058); }
      zone(-1, { face: [[-0.1, 0.432], [0.425, 0.432], [0.440, 0.535], [-0.1, 0.540]] }, M.LAQUE, GRIS_NOIR);
      // Antibrouillard rond cerné de trois lames.
      const n: Pt[] = [[-0.1, 0.1], [0.36, 0.1], [0.36, 0.6], [-0.1, 0.6]];
      zone(-1, { face: [[0.525, 0.300], [0.68, 0.262], [0.80, 0.330], [0.775, 0.470], [0.60, 0.452], [0.515, 0.390]], cote: n }, M.PLASTIQUE, NOIR);
      for (const [y, x] of [[0.300, 0.75], [0.360, 0.77], [0.420, 0.76]]) trait(-1, [[0.545, y], [x, y + 0.012]], 0.010, M.LAQUE, 0x3f454d);
      rond(-1, 0.650, 0.362, 0.052, 0.052, M.CHROME, SATIN, 16, n); rond(-1, 0.650, 0.362, 0.041, 0.041, M.CHROME, 0x6b747f, 16, n); rond(-1, 0.650, 0.362, 0.020, 0.020, M.PHARE, 0xdfe6ee, 10, n);
      zone(-1, { face: [[-0.1, 0.1], [0.84, 0.1], [0.86, 0.190], [-0.1, 0.195]] }, M.PLASTIQUE, GRIS_NOIR);
      cr.plaque(-1, 0.487, 0.26, 0.056, P.PC_AV);
      // Gros feux arrondis à cheval sur la hanche, moitié basse claire.
      const cf: Pt[] = [[-0.1, 0.66], [0.22, 0.70], [0.50, 0.93], [0.52, 1.02], [0.30, 1.06], [-0.1, 1.05]];
      zone(1, { face: [[0.455, 0.745], [0.56, 0.708], [1.0, 0.720], [1.0, 1.1], [0.66, 1.050], [0.555, 0.945]], cote: cf }, M.LAQUE, GRENAT);
      zone(1, { face: [[0.530, 0.840], [1.0, 0.850], [1.0, 1.05], [0.68, 1.030], [0.570, 0.930]], cote: cf }, M.FEU, 0xb3121d);
      rond(1, 0.665, 0.920, 0.050, 0.050, M.FEU, VIF, 16, cf);
      zone(1, { face: [[0.480, 0.752], [0.565, 0.722], [0.74, 0.728], [0.74, 0.815], [0.515, 0.812]], cote: cf }, M.CHROME, 0xd6c6c7); zone(1, { face: [[0.60, 0.735], [0.72, 0.740], [0.72, 0.800], [0.61, 0.798]], cote: cf }, M.CLIGNO, 0xc87a2a);
      trait(1, [[-0.1, 0.600], [0.50, 0.605], [0.545, 0.710]], 0.006, M.PLASTIQUE, NOIR);
      cr.plaque(1, 0.745, 0.26, 0.056, P.PC_AR); zone(1, { face: [[-0.1, 0.822], [0.28, 0.822], [0.28, 0.850], [-0.1, 0.855]] }, M.LAQUE, NOIR);
      // Diffuseur sombre relevé au centre, deux grosses sorties.
      zone(1, { face: [[-0.1, 0.1], [0.82, 0.1], [0.80, 0.220], [0.62, 0.350], [0.34, 0.345], [0.24, 0.405], [-0.1, 0.415]] }, M.PLASTIQUE, 0x2c3036);
      zone(1, { face: R(-0.1, 0.085, 0.300, 0.352) }, M.FEU, 0x9a1018);
      zone(-1, { cote: [[1.05, 0.05], [2.94, 0.05], [2.94, 0.200], [1.05, 0.190]] }, M.PLASTIQUE, GRIS_NOIR);
      flanc(-1, [[1.02, 0.700], [1.11, 0.705], [1.11, 0.722], [1.02, 0.718]], M.CLIGNO, ORANGE);
    },
    pieces: (o) => { o.visiere(3.20, 3.48, -0.010, 0.032, 0.0, M.PEINTURE, o.ca.couleur); o.sortie(0.500, 0.272, 0.054, 0.035); },
  },
  puce: {
    // Cube souriant : masque noir tendu entre deux gros yeux ronds, montants droits, feux dressés dans les angles.
    archesPleines: true,
    profil: [[0, 0.64], [0.03, 0.840, 0.03], [0.11, 0.965, 0.07], [0.32, 1.030, 0.14], [0.66, 1.070, 0.04], [1.08, 1.500, 0.14], [1.42, 1.600, 0.28], [2.05, 1.620, 0.45], [2.80, 1.595, 0.25], [3.10, 1.540, 0.05], [3.27, 1.060, 0.06], [3.36, 0.93, 0.04], [3.40, 0.72]],
    vitres: [[0.80, 1.048], [1.12, 1.400], [1.26, 1.472], [1.95, 1.502], [2.70, 1.485], [2.90, 1.445], [2.96, 1.330], [2.92, 1.085], [1.85, 1.052]],
    montants: [[1.74, 1.76, 0.042]], porte: 1.74,
    lunette: { face: [[-0.1, 1.080], [0.50, 1.080], [0.575, 1.150], [0.535, 1.440], [0.50, 1.470], [-0.1, 1.480]] },
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      const cote: Pt[] = [[-0.1, 0.3], [0.30, 0.3], [0.30, 1.0], [-0.1, 1.0]];
      // Masque : bandeau laqué cerclé de chrome, plus haut au bord qu'au centre.
      zone(-1, { face: [[-0.1, 0.660], [0.36, 0.672], [0.45, 0.760], [0.47, 0.905], [-0.1, 0.868]] }, M.CHROME, CHROME);
      zone(-1, { face: [[-0.1, 0.676], [0.355, 0.688], [0.44, 0.765], [0.46, 0.890], [-0.1, 0.854]] }, M.LAQUE, NOIR);
      for (const y of [0.712, 0.742, 0.772]) fil(o, -1, [[-0.1, y], [0.37, y + 0.012]], 0.007, M.CHROME, 0x4b525b);
      for (const [r, m, c] of [[0.128, M.LAQUE, NOIR], [0.118, M.CHROME, CHROME], [0.104, M.CHROME, 0x707985], [0.098, M.PHARE, BLANC], [0.084, M.CHROME, 0x9aa3ad], [0.056, M.LAQUE, 0x23272d], [0.044, M.PHARE, BLANC]] as const) rond(-1, 0.545, 0.805, r, r, m, c, 24, cote);
      // Bouche basse, antibrouillards, plaque sur la traverse.
      zone(-1, { face: [[-0.1, 0.345], [0.40, 0.345], [0.47, 0.390], [0.44, 0.500], [-0.1, 0.505]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.375, 0.410, 0.445, 0.478]) fil(o, -1, [[-0.1, y], [0.43, y]], 0.007, M.PLASTIQUE, 0x4a5058);
      zone(-1, { face: [[0.525, 0.345], [0.66, 0.360], [0.67, 0.470], [0.545, 0.480]], cote }, M.LAQUE, NOIR); rond(-1, 0.600, 0.412, 0.036, 0.036, M.CHROME, SATIN, 14, cote); rond(-1, 0.600, 0.412, 0.020, 0.020, M.PHARE, 0xdfe6ee, 10, cote);
      zone(-1, { face: [[-0.1, 0.1], [0.74, 0.1], [0.74, 0.200], [-0.1, 0.200]] }, M.PLASTIQUE, GRIS_NOIR);
      cr.plaque(-1, 0.545, 0.24, 0.056, P.PC_AV);
      // Feux verticaux arrondis, rouge en haut, clair au milieu, dans l'angle du hayon.
      const cf: Pt[] = [[-0.1, 0.7], [0.24, 0.7], [0.24, 1.2], [-0.1, 1.2]];
      zone(1, { face: [[0.500, 0.800], [0.620, 0.795], [0.700, 0.830], [0.690, 1.030], [0.650, 1.070], [0.520, 1.065]], cote: cf }, M.LAQUE, GRENAT);
      zone(1, { face: [[0.515, 0.960], [0.690, 0.965], [0.682, 1.022], [0.644, 1.056], [0.530, 1.052]], cote: cf }, M.FEU, VIF); zone(1, { face: [[0.515, 0.885], [0.695, 0.890], [0.691, 0.950], [0.515, 0.945]], cote: cf }, M.CHROME, 0xd9cfd0); zone(1, { face: [[0.515, 0.812], [0.620, 0.808], [0.692, 0.838], [0.695, 0.878], [0.515, 0.872]], cote: cf }, M.FEU, 0xa3121b);
      // Barrette chromée, plaque, joints du hayon et jonc de bouclier.
      zone(1, { face: [[-0.1, 0.965], [0.27, 0.965], [0.285, 0.990], [0.27, 1.012], [-0.1, 1.012]] }, M.CHROME, CHROME);
      cr.plaque(1, 0.885, 0.24, 0.056, P.PC_AR);
      trait(1, [[-0.1, 0.560], [0.54, 0.562], [0.565, 0.795]], 0.006, M.PLASTIQUE, NOIR);
      trait(1, [[-0.1, 0.455], [0.80, 0.462]], 0.014, M.CHROME, CHROME, [[-0.1, 0.2], [0.20, 0.2], [0.20, 0.6], [-0.1, 0.6]]);
      zone(1, { face: [[-0.1, 0.1], [0.74, 0.1], [0.74, 0.200], [-0.1, 0.200]] }, M.PLASTIQUE, GRIS_NOIR);
      // Jonc de bas de porte.
      flanc(-1, [[0.80, 0.330], [2.55, 0.330], [2.55, 0.356], [0.80, 0.356]], M.CHROME, CHROME);
    },
    pieces: (o) => { o.visiere(3.02, 3.20, -0.008, 0.024, 0.0, M.PEINTURE, o.ca.couleur); pot(o, -0.44, 0.215, 0.022, 0.0); },
  },
  ambassade: {
    pli: 0.012,
    // Grande berline : arc de vitres cerclé de chrome, calandre à deux lames, optiques en amande à double sourcil.
    archesPleines: true,
    profil: [[0, 0.60], [0.04, 0.735, 0.03], [0.20, 0.835, 0.10], [0.70, 0.945, 0.30], [1.38, 1.030, 0.05], [2.15, 1.380, 0.22], [2.68, 1.460, 0.40], [3.15, 1.445, 0.35], [3.58, 1.345, 0.25], [4.18, 1.120, 0.12], [4.62, 1.055, 0.06], [4.82, 0.985, 0.04], [4.88, 0.82]],
    vitres: [[1.58, 0.952], [2.12, 1.252], [2.42, 1.345], [2.78, 1.372], [3.20, 1.350], [3.56, 1.255], [3.83, 1.140], [3.845, 1.105], [3.70, 1.045], [2.70, 0.988]],
    montants: [[2.72, 2.70, 0.052], [3.46, 3.40, 0.020]], porte: 2.72, jonc: CHROME,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      // Calandre : large ovale tronqué, jonc épais, deux lames chromées, pastille unie.
      zone(-1, { face: [[-0.1, 0.455], [0.40, 0.462], [0.505, 0.575], [0.488, 0.660], [0.41, 0.710], [-0.1, 0.727]] }, M.CHROME, CHROME);
      zone(-1, { face: [[-0.1, 0.473], [0.390, 0.480], [0.484, 0.577], [0.468, 0.650], [0.400, 0.692], [-0.1, 0.708]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.505, 0.530, 0.640, 0.668]) fil(o, -1, [[-0.1, y], [0.40, y]], 0.004, M.PLASTIQUE, 0x4a5058);
      for (const y of [0.556, 0.608]) { fil(o, -1, [[0.094, y], [0.470, y]], 0.026, M.CHROME, 0xb7bdc5); fil(o, -1, [[0.094, y + 0.006], [0.470, y + 0.006]], 0.008, M.CHROME, 0xe6e9ed); }
      rond(-1, 0, 0.585, 0.092, 0.092, M.CHROME, CHROME, 24); rond(-1, 0, 0.585, 0.078, 0.078, M.LAQUE, NOIR, 24);
      // Optique en goutte, double trait lumineux.
      const cote: Pt[] = [[-0.1, 0.56], [0.18, 0.60], [0.36, 0.735], [0.40, 0.795], [0.22, 0.815], [-0.1, 0.80]];
      zone(-1, { face: [[0.550, 0.622], [0.60, 0.594], [0.76, 0.618], [1.0, 0.700], [1.0, 0.86], [0.80, 0.822], [0.64, 0.745], [0.555, 0.672]], cote }, M.CHROME, 0x8d959f);
      zone(-1, { face: [[0.562, 0.625], [0.605, 0.606], [0.76, 0.630], [1.0, 0.712], [1.0, 0.848], [0.80, 0.810], [0.645, 0.734], [0.567, 0.667]], cote }, M.LAQUE, 0x22262d);
      for (const pts of [[[0.602, 0.624], [0.690, 0.638], [0.722, 0.706], [0.640, 0.688]], [[0.718, 0.644], [0.810, 0.668], [0.842, 0.750], [0.752, 0.718]]] as Pt[][]) zone(-1, { face: pts, cote }, M.PHARE, 0xe8eef6);
      trait(-1, [[0.575, 0.664], [0.65, 0.722], [0.80, 0.794], [1.0, 0.832]], 0.014, M.PHARE, BLANC, cote);
      // Bas de bouclier noir en ailes, baguette chromée.
      const n: Pt[] = [[-0.1, 0.1], [0.36, 0.1], [0.36, 0.5], [-0.1, 0.5]];
      zone(-1, { face: [[-0.1, 0.225], [0.52, 0.225], [0.80, 0.285], [0.92, 0.445], [0.76, 0.418], [0.56, 0.345], [-0.1, 0.335]], cote: n }, M.PLASTIQUE, 0x30353c);
      for (const y of [0.262, 0.296]) fil(o, -1, [[-0.1, y], [0.54, y]], 0.007, M.PLASTIQUE, 0x7a828c);
      for (const [a, b] of [[0.315, 0.350], [0.350, 0.392]]) fil(o, -1, [[0.62, a], [0.86, b]], 0.007, M.PLASTIQUE, 0x7a828c);
      trait(-1, [[0.56, 0.352], [0.76, 0.425], [0.92, 0.452]], 0.010, M.CHROME, 0xb7bdc5, n); trait(-1, [[-0.1, 0.206], [0.53, 0.208], [0.84, 0.272]], 0.020, M.CHROME, CHROME, n);
      cr.plaque(-1, 0.400, 0.26, 0.056, P.PC_AV);
      // Feux en goutte dressée : pointe haute vers la plaque, ventre bas sur l'aile, filets lumineux.
      const cf: Pt[] = [[-0.1, 0.68], [0.14, 0.725], [0.32, 0.900], [0.30, 0.960], [0.12, 0.975], [-0.1, 0.975]];
      const coin = (e: number): Pt[] => [[0.655 + e, 0.735 + e * 0.5], [0.690, 0.712 + e], [1.0, 0.735 + e], [1.0, 0.975 - e], [0.845, 0.970 - e], [0.795 + e * 0.5, 0.945 - e]];
      zone(1, { face: coin(-0.008), cote: cf }, M.CHROME, 0xb9a4a6); zone(1, { face: coin(0.004), cote: cf }, M.LAQUE, 0x6a0b12);
      zone(1, { face: [[0.694, 0.774], [1.0, 0.784], [1.0, 0.920], [0.792, 0.914]], cote: cf }, M.FEU, 0xb3121c);
      for (const [y, x] of [[0.820, 0.725], [0.862, 0.755]] as const) fil(o, 1, [[x, y], [1.0, y + 0.008]], 0.010, M.LAQUE, 0x5a090f);
      trait(1, [[0.812, 0.928], [0.86, 0.948], [1.0, 0.952]], 0.016, M.FEU, VIF, cf);
      zone(1, { face: [[0.690, 0.732], [1.0, 0.752], [1.0, 0.774], [0.695, 0.756]], cote: cf }, M.CHROME, 0xd8c8c9);
      trait(1, [[-0.1, 0.915], [0.60, 0.905]], 0.016, M.CHROME, CHROME);
      cr.plaque(1, 0.810, 0.26, 0.056, P.PC_AR);
      zone(1, { face: [[-0.1, 0.1], [0.88, 0.1], [0.86, 0.250], [0.78, 0.330], [-0.1, 0.330]] }, M.PLASTIQUE, 0x30353c);
      trait(1, [[-0.1, 0.338], [0.80, 0.338]], 0.018, M.CHROME, CHROME); trait(1, [[0.60, 0.470], [0.86, 0.482]], 0.016, M.LAQUE, 0x8c1019);
      trapeze(o, [[0.47, 0.222], [0.75, 0.222], [0.81, 0.318], [0.44, 0.318]]);
      // Bas de caisse souligné, deux nervures de capot.
      flanc(-1, [[1.34, 0.222], [3.36, 0.222], [3.36, 0.236], [1.34, 0.236]], M.CHROME, CHROME);
    },
    pieces: () => {},
  },
  taxi_diesel: {
    // La berline des stations de taxi : quatre optiques facettées, calandre en V à lames, hanche marquée, feux en coin.
    archesPleines: true,
    profil: [[0.000, 0.60], [0.040, 0.745, 0.03], [0.181, 0.835, 0.09], [0.755, 0.955, 0.30], [1.394, 1.035, 0.05], [2.137, 1.386, 0.20], [2.616, 1.471, 0.40], [3.154, 1.456, 0.35], [3.545, 1.356, 0.22], [4.113, 1.110, 0.10], [4.646, 1.070, 0.05], [4.808, 1.005, 0.03], [4.868, 0.83]],
    vitres: [[1.590, 0.955], [2.118, 1.266], [2.391, 1.351], [2.763, 1.379], [3.154, 1.359], [3.496, 1.263], [3.740, 1.145], [3.760, 1.105], [3.643, 1.045], [2.665, 0.992]],
    montants: [[2.685, 2.665, 0.052], [3.388, 3.330, 0.020]], porte: 2.685, jonc: CHROME,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, caisse = o.ca.couleur, creux = new THREE.Color(caisse).multiplyScalar(0.72).getHex();
      // Calandre évasée vers le haut, cadre chromé, quatre lames.
      zone(-1, { face: [[-0.1, 0.480], [0.33, 0.494], [0.395, 0.545], [0.490, 0.700], [0.462, 0.752], [-0.1, 0.778]] }, M.CHROME, CHROME);
      zone(-1, { face: [[-0.1, 0.500], [0.322, 0.513], [0.378, 0.555], [0.466, 0.700], [0.447, 0.735], [-0.1, 0.758]] }, M.PLASTIQUE, NOIR);
      for (const [y, l] of [[0.548, 0.370], [0.598, 0.400], [0.648, 0.430], [0.698, 0.456]]) { fil(o, -1, [[-0.1, y], [l, y]], 0.018, M.CHROME, 0xaab1ba); fil(o, -1, [[-0.1, y + 0.005], [l, y + 0.005]], 0.006, M.CHROME, 0xe6e9ed); }
      trait(-1, [[0, 0.510], [0, 0.752]], 0.016, M.CHROME, CHROME);
      // Deux optiques par côté, en losange, séparées par une nervure peinte.
      const cote: Pt[] = [[-0.1, 0.53], [0.18, 0.580], [0.36, 0.665], [0.50, 0.790], [0.47, 0.828], [0.24, 0.825], [-0.1, 0.80]];
      const vers = (pts: Pt[], k: number): Pt[] => { const x = pts.reduce((a, p) => a + p[0], 0) / pts.length, y = pts.reduce((a, p) => a + p[1], 0) / pts.length; return pts.map(([a, b]) => [x + (a - x) * k, y + (b - y) * k]); };
      const petit: Pt[] = [[0.530, 0.575], [0.655, 0.615], [0.705, 0.738], [0.572, 0.722]], grand: Pt[] = [[0.715, 0.606], [0.845, 0.640], [0.895, 0.790], [0.765, 0.752]];
      zone(-1, { face: petit, cote }, M.LAQUE, 0x2c3138); zone(-1, { face: vers(petit, 0.88), cote }, M.LAQUE, 0xaeb6bf); zone(-1, { face: vers(petit, 0.60), cote }, M.PHARE, BLANC);
      zone(-1, { face: [[0.710, 0.600], [0.85, 0.635], [1.0, 0.690], [1.0, 0.86], [0.80, 0.793], [0.755, 0.760]], cote }, M.LAQUE, 0x2c3138); zone(-1, { face: [[0.725, 0.614], [0.85, 0.648], [1.0, 0.702], [1.0, 0.846], [0.80, 0.780], [0.768, 0.752]], cote }, M.LAQUE, 0xaeb6bf);
      zone(-1, { face: vers(grand, 0.78), cote }, M.LAQUE, 0x353b43); zone(-1, { face: vers(grand, 0.62), cote }, M.PHARE, BLANC);
      zone(-1, { face: [[0.905, 0.690], [1.0, 0.715], [1.0, 0.742], [0.91, 0.716]], cote }, M.CLIGNO, 0xd98a3a);
      // Bouclier : entrée centrale plate, coins à feux de jour en double trait.
      const n: Pt[] = [[-0.1, 0.1], [0.40, 0.1], [0.40, 0.5], [-0.1, 0.5]];
      zone(-1, { face: [[-0.1, 0.222], [0.45, 0.222], [0.54, 0.395], [-0.1, 0.395]] }, M.PLASTIQUE, NOIR); for (const y of [0.250, 0.280]) fil(o, -1, [[-0.1, y], [0.45, y]], 0.006, M.PLASTIQUE, 0x4a5058);
      zone(-1, { face: [[0.63, 0.262], [0.86, 0.298], [0.91, 0.405], [0.67, 0.372]], cote: n }, M.PLASTIQUE, NOIR);
      trait(-1, [[0.655, 0.330], [0.89, 0.368]], 0.018, M.CHROME, CHROME, n); trait(-1, [[0.655, 0.300], [0.87, 0.334]], 0.013, M.PHARE, BLANC, n);
      zone(-1, { face: [[-0.1, 0.1], [0.88, 0.1], [0.90, 0.170], [-0.1, 0.170]] }, M.PLASTIQUE, GRIS_NOIR);
      cr.plaque(-1, 0.345, 0.26, 0.056, P.PC_AV);
      // Feux en coin : rouge plein, bande claire basse, pointe vers la plaque.
      const cf: Pt[] = [[-0.1, 0.70], [0.18, 0.755], [0.40, 0.880], [0.38, 0.945], [0.16, 0.985], [-0.1, 0.98]];
      zone(1, { face: [[0.560, 0.762], [1.0, 0.772], [1.0, 0.990], [0.80, 0.978], [0.600, 0.945]], cote: cf }, M.LAQUE, GRENAT);
      zone(1, { face: [[0.590, 0.874], [1.0, 0.884], [1.0, 0.972], [0.80, 0.962], [0.612, 0.932]], cote: cf }, M.FEU, 0xb1121c); zone(1, { face: [[0.582, 0.826], [0.80, 0.832], [0.80, 0.862], [0.590, 0.858]], cote: cf }, M.LAQUE, 0xe6d6d6); zone(1, { face: [[0.80, 0.836], [1.0, 0.842], [1.0, 0.860], [0.80, 0.856]], cote: cf }, M.CLIGNO, 0x8a3420);
      trait(1, [[0.61, 0.910], [1.0, 0.922]], 0.012, M.FEU, VIF, cf);
      zone(1, { face: [[-0.1, 0.715], [0.40, 0.715], [0.47, 0.905], [-0.1, 0.912]] }, M.PEINTURE, creux); trait(1, [[-0.1, 0.918], [0.50, 0.912]], 0.018, M.CHROME, CHROME);
      cr.plaque(1, 0.815, 0.26, 0.056, P.PC_AR);
      fil(o, 1, [[0, 0.650], [0.52, 0.652], [0.565, 0.760]], 0.006, M.PLASTIQUE, NOIR);
      zone(1, { face: [[-0.1, 0.1], [0.88, 0.1], [0.88, 0.215], [-0.1, 0.225]] }, M.PLASTIQUE, GRIS_NOIR);
      // Baguette de porte.
      flanc(-1, [[1.414, 0.445], [3.252, 0.455], [3.252, 0.478], [1.414, 0.468]], M.PEINTURE, creux);
    },
    pieces: (o) => pot(o, -0.60, 0.225, 0.030, 0.005),
  },
  avant_rs: {
    pli: 0.015,
    // Break large et ras du sol : masque noir en nid d'abeille, optiques en fente, prises verticales, deux gueules ovales.
    archesPleines: true,
    profil: [[0, 0.60], [0.04, 0.740, 0.03], [0.18, 0.815, 0.09], [0.80, 0.940, 0.30], [1.45, 1.030, 0.05], [2.22, 1.390, 0.20], [2.76, 1.470, 0.40], [3.55, 1.445, 0.45], [4.42, 1.350, 0.08], [4.77, 1.045, 0.08], [4.92, 0.955, 0.04], [4.99, 0.78]],
    vitres: [[1.62, 0.962], [2.18, 1.262], [2.48, 1.352], [2.95, 1.372], [3.60, 1.342], [4.15, 1.265], [4.36, 1.185], [4.34, 1.150], [4.12, 1.070], [2.80, 1.000]],
    montants: [[2.78, 2.78, 0.050], [3.66, 3.60, 0.030]], porte: 2.78,
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur;
      const nid = (y0: number, y1: number, x0: (y: number) => number, x1: (y: number) => number) => { let k = 0; for (let y = y0; y <= y1; y += 0.040, k++) for (let x = Math.max(x0(y), 0) + (k % 2) * 0.034; x + 0.05 < x1(y); x += 0.068) fil(o, -1, [[x, y], [x + 0.017, y + 0.017], [x + 0.034, y + 0.017], [x + 0.051, y]], 0.006, M.LAQUE, 0x454b54); };
      // Calandre hexagonale à plat, sans jonc clair.
      zone(-1, { face: [[-0.1, 0.262], [0.35, 0.262], [0.530, 0.440], [0.575, 0.600], [0.51, 0.700], [-0.1, 0.712]] }, M.LAQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.285], [0.34, 0.285], [0.508, 0.448], [0.550, 0.595], [0.492, 0.680], [-0.1, 0.692]] }, M.PLASTIQUE, 0x0a0b0d);
      nid(0.300, 0.665, () => 0, (y) => (y < 0.45 ? 0.35 + (y - 0.30) * 1.0 : 0.50 + Math.min(0.05, (y - 0.45) * 0.3) - Math.max(0, y - 0.60) * 0.8));
      // Optiques étirées, damier intérieur, trait de jour bas.
      const cote: Pt[] = [[-0.1, 0.57], [0.145, 0.605], [0.36, 0.622], [0.40, 0.642], [0.47, 0.752], [0.452, 0.776], [0.20, 0.762], [-0.1, 0.72]];
      zone(-1, { face: [[0.475, 0.690], [0.51, 0.655], [0.62, 0.626], [0.86, 0.615], [1.0, 0.620], [1.0, 0.80], [0.74, 0.760], [0.475, 0.708]], cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.555, 0.660], [0.70, 0.648], [0.85, 0.655], [0.86, 0.750], [0.74, 0.735], [0.555, 0.698]], cote }, M.CHROME, 0x5e6671);
      for (const x of [0.590, 0.655, 0.720, 0.785]) zone(-1, { face: [[x, 0.664], [x + 0.050, 0.660], [x + 0.054, 0.724], [x + 0.004, 0.704]], cote }, M.PHARE, BLANC);
      trait(-1, [[0.52, 0.660], [0.62, 0.637], [1.0, 0.632]], 0.016, M.PHARE, BLANC, cote);
      // Prises latérales verticales, lame peinte en équerre devant.
      const n: Pt[] = [[-0.1, 0.1], [0.46, 0.1], [0.46, 0.6], [-0.1, 0.6]];
      zone(-1, { face: [[0.500, 0.262], [0.80, 0.262], [0.92, 0.330], [0.945, 0.520], [0.74, 0.482], [0.640, 0.420]], cote: n }, M.LAQUE, NOIR);
      nid(0.300, 0.440, (y) => 0.60 + (y - 0.30) * 0.7, () => 0.90);
      zone(-1, { face: [[0.675, 0.262], [0.715, 0.262], [0.800, 0.400], [0.775, 0.470], [0.750, 0.462], [0.760, 0.405]], cote: n }, M.PEINTURE, caisse);
      zone(-1, { face: [[-0.1, 0.195], [0.86, 0.195], [0.94, 0.262], [-0.1, 0.245]] }, M.LAQUE, 0x9aa1aa); zone(-1, { face: [[-0.1, 0.1], [0.92, 0.1], [0.92, 0.180], [-0.1, 0.180]] }, M.PLASTIQUE, NOIR);
      cr.plaque(-1, 0.440, 0.26, 0.056, P.PC_AV);
      // Feux fins reliés par un bandeau, barreaux verticaux.
      const cf: Pt[] = [[-0.1, 0.80], [0.21, 0.835], [0.37, 1.000], [0.345, 1.022], [-0.1, 1.022]];
      zone(1, { face: [[-0.1, 0.880], [0.24, 0.876], [0.32, 0.850], [0.70, 0.852], [0.84, 0.832], [1.0, 0.832], [1.0, 1.035], [0.80, 1.024], [0.27, 0.948], [-0.1, 0.940]], cote: cf }, M.LAQUE, 0x17181c);
      zone(1, { face: [[0.260, 0.900], [0.33, 0.862], [0.70, 0.864], [0.84, 0.845], [1.0, 0.845], [1.0, 1.025], [0.80, 1.012], [0.29, 0.936]], cote: cf }, M.LAQUE, 0x5a0a10);
      for (const x of [0.505, 0.560, 0.615, 0.670, 0.725]) trait(1, [[x + 0.012, 0.876], [x, 0.944 + (x - 0.5) * 0.1]], 0.022, M.FEU, VIF, cf);
      trait(1, [[0.76, 0.868], [1.0, 0.862]], 0.022, M.FEU, VIF, cf); trait(1, [[0.60, 0.968], [0.80, 0.998], [1.0, 1.005]], 0.020, M.FEU, VIF, cf); trait(1, [[-0.1, 0.950], [0.27, 0.956]], 0.010, M.CHROME, 0x3d434b);
      cr.plaque(1, 0.770, 0.26, 0.056, P.PC_AR);
      // Diffuseur noir, ailettes, prises de coin.
      zone(1, { face: [[-0.1, 0.1], [0.92, 0.1], [0.92, 0.250], [0.86, 0.395], [0.50, 0.405], [0.40, 0.350], [-0.1, 0.350]] }, M.LAQUE, GRIS_NOIR);
      for (const x of [0.06, 0.16, 0.26, 0.36]) zone(1, { face: R(x - 0.007, x + 0.007, 0.1, 0.330) }, M.LAQUE, 0x474d56);
      zone(-1, { cote: [[1.40, 0.05], [3.42, 0.05], [3.42, 0.205], [1.40, 0.190]] }, M.LAQUE, NOIR);
      flanc(-1, [[1.42, 0.230], [3.42, 0.245], [3.42, 0.262], [1.42, 0.247]], M.LAQUE, 0x3a3f47);
    },
    pieces: (o) => {
      o.visiere(4.28, 4.62, -0.012, 0.034, 0.0, M.PEINTURE, o.ca.couleur); o.sortie(0.660, 0.262, 0.056, 0.035, 1.55);
    },
  },
  riviera: {
    creux: [[2.35, 0.48, 0.80, 0.14, 0.014]],
    pli: 0.014,
    // Grand cabriolet allemand : calandre à lames verticales, capot à deux bosses, malle courte et basse, quatre trapèzes.
    archesPleines: true, sansCapote: true,
    profil: [[0.000, 0.580], [0.035, 0.735, 0.03], [0.130, 0.822, 0.07], [0.380, 0.885, 0.18], [0.800, 0.940, 0.30], [1.350, 0.996, 0.04], [2.050, 1.385, 0.02], [2.140, 1.385, 0.01], [2.190, 0.979, 0.01], [3.067, 1.005, 0.20], [3.710, 1.030, 0.30], [4.444, 1.005, 0.08], [4.689, 0.964, 0.04], [4.750, 0.796]],
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      // Calandre large plus étroite en haut, lames verticales chromées, pastille unie.
      zone(-1, { face: [[-0.1, 0.420], [0.41, 0.426], [0.480, 0.478], [0.440, 0.610], [0.375, 0.668], [-0.1, 0.686]] }, M.CHROME, CHROME);
      zone(-1, { face: [[-0.1, 0.434], [0.40, 0.440], [0.462, 0.484], [0.424, 0.602], [0.366, 0.654], [-0.1, 0.672]] }, M.PLASTIQUE, NOIR);
      for (let x = 0.14; x < 0.44; x += 0.043) fil(o, -1, [[x + 0.010, 0.446 + Math.max(0, x - 0.36) * 0.6], [x, 0.648 - Math.max(0, x - 0.34) * 0.45]], 0.013, M.CHROME, 0xd0d5db);
      rond(-1, 0, 0.548, 0.088, 0.088, M.CHROME, CHROME, 24); rond(-1, 0, 0.548, 0.074, 0.074, M.LAQUE, NOIR, 24);
      // Optiques effilées, sourcil lumineux.
      const cote: Pt[] = [[-0.1, 0.48], [0.22, 0.53], [0.50, 0.690], [0.52, 0.745], [0.24, 0.765], [-0.1, 0.76]];
      zone(-1, { face: [[0.510, 0.580], [0.58, 0.545], [0.72, 0.550], [1.0, 0.610], [1.0, 0.80], [0.76, 0.742], [0.57, 0.690], [0.515, 0.640]], cote }, M.CHROME, 0x8f98a3);
      zone(-1, { face: [[0.525, 0.586], [0.585, 0.560], [0.72, 0.565], [0.82, 0.605], [0.82, 0.725], [0.72, 0.712], [0.575, 0.670], [0.53, 0.632]], cote }, M.LAQUE, 0x23272d);
      for (const pts of [[[0.590, 0.576], [0.668, 0.580], [0.694, 0.652], [0.612, 0.640]], [[0.694, 0.582], [0.775, 0.600], [0.802, 0.690], [0.722, 0.662]]] as Pt[][]) zone(-1, { face: pts, cote }, M.PHARE, 0xe8eef6);
      trait(-1, [[0.535, 0.640], [0.59, 0.678], [0.72, 0.716], [0.84, 0.742]], 0.017, M.PHARE, BLANC, cote);
      // Trois prises basses, lame en A.
      const n: Pt[] = [[-0.1, 0.1], [0.42, 0.1], [0.42, 0.5], [-0.1, 0.5]];
      zone(-1, { face: [[-0.1, 0.215], [0.46, 0.215], [0.52, 0.330], [-0.1, 0.335]] }, M.PLASTIQUE, NOIR); for (const y of [0.245, 0.275, 0.305]) fil(o, -1, [[-0.1, y], [0.47, y]], 0.006, M.PLASTIQUE, MAILLE);
      zone(-1, { face: [[0.560, 0.215], [0.86, 0.240], [0.93, 0.405], [0.74, 0.385], [0.60, 0.330]], cote: n }, M.PLASTIQUE, NOIR); for (const y of [0.275, 0.325]) trait(-1, [[0.59, y - 0.008], [0.90, y + 0.012]], 0.016, M.LAQUE, 0x4a5058, n);
      trait(-1, [[-0.1, 0.188], [0.58, 0.190], [0.90, 0.215]], 0.016, M.CHROME, SATIN, n);
      cr.plaque(-1, 0.375, 0.26, 0.056, P.PC_AV);
      // Deux nervures de capot.
      for (const x of [0.20, 0.36]) zone(-1, { dessus: [[x, 0.42], [x + 0.006, 0.42], [x + 0.050, 1.26], [x + 0.044, 1.26]] }, M.PLASTIQUE, new THREE.Color(o.ca.couleur).multiplyScalar(0.55).getHex());
      // Feux étirés, pointe vers le centre, deux filets.
      const cf: Pt[] = [[-0.1, 0.64], [0.20, 0.72], [0.40, 0.820], [0.38, 0.880], [0.18, 0.905], [-0.1, 0.90]];
      zone(1, { face: [[0.400, 0.812], [0.47, 0.758], [0.64, 0.732], [1.0, 0.728], [1.0, 0.92], [0.68, 0.888], [0.48, 0.868], [0.41, 0.842]], cote: cf }, M.LAQUE, 0x6a0b12);
      trait(1, [[0.43, 0.815], [0.50, 0.772], [0.64, 0.752], [1.0, 0.750]], 0.019, M.FEU, VIF, cf); trait(1, [[0.44, 0.838], [0.52, 0.856], [0.70, 0.869], [1.0, 0.873]], 0.018, M.FEU, VIF, cf); zone(1, { face: [[0.52, 0.806], [0.70, 0.796], [0.75, 0.808], [0.70, 0.822], [0.54, 0.822]], cote: cf }, M.CHROME, 0xd8c8c9);
      cr.plaque(1, 0.520, 0.26, 0.056, P.PC_AR);
      trait(1, [[-0.1, 0.620], [0.48, 0.625], [0.55, 0.702]], 0.006, M.PLASTIQUE, NOIR);
      zone(1, { face: [[-0.1, 0.1], [0.90, 0.1], [0.88, 0.240], [0.78, 0.345], [0.42, 0.345], [0.34, 0.400], [-0.1, 0.400]] }, M.LAQUE, GRIS_NOIR);
      for (const x of [0.07, 0.17, 0.27]) zone(1, { face: R(x - 0.008, x + 0.008, 0.1, 0.330) }, M.LAQUE, 0x474d56);
      trapeze(o, [[0.455, 0.225], [0.585, 0.225], [0.592, 0.315], [0.445, 0.315]], 0.010); trapeze(o, [[0.610, 0.225], [0.735, 0.228], [0.762, 0.315], [0.617, 0.315]], 0.010);
      zone(-1, { cote: [[1.28, 0.05], [3.22, 0.05], [3.22, 0.205], [1.28, 0.190]] }, M.LAQUE, GRIS_NOIR);
      flanc(-1, [[1.24, 0.640], [1.40, 0.650], [1.38, 0.668], [1.25, 0.660]], M.CHROME, CHROME);
    },
    pieces: (o) => o.visiere(4.55, 4.74, 0.018, 0.018, 0.66, M.PEINTURE, o.ca.couleur, 14, 0.06),
  },
};
