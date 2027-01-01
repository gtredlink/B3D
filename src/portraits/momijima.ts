// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Portraits Momijima : roadster 2.0 de 2018 à capote de toile (`brise`) et sa version à toit rigide rétractable (`brise_rf`).
 * Même caisse, même face et même poupe ; seuls changent le pavillon et les montants arrière, qui filent jusqu'à la malle.
 *
 * Cotes relevées sur une photo de côté (œil à 1,03 m, à 5,4 m de la caisse) : essieu avant à d = 0,75 m, arrière à 3,06 m,
 * pied de pare-brise à 1,55 m, haut à 2,08 m, crête d'aile arrière à 3,25 m.
 */
import { TROISIEME } from "../autoMatieres.ts";
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { filet, filetFace, jointFace, tube } from "./italiennes.ts";
import { BLANC, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

const R = (a0: number, a1: number, b0: number, b1: number): Pt[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
const rond = (x: number, y: number, rx: number, ry: number, n = 20): Pt[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry] as Pt; });
const sombre = (coul: number, k: number) => new THREE.Color(coul).multiplyScalar(k).getHex();
const AMBRE = 0xe8780e, FUME = 0x14161b;

/** Capot : bas au milieu, entre deux ailes galbées. */
const CAPOT: [number, number, number?][] = [[0, 0.425], [0.045, 0.495, 0.03], [0.17, 0.580, 0.08], [0.38, 0.670, 0.16], [0.70, 0.750, 0.22], [1.10, 0.772, 0.25], [1.50, 0.802, 0.05]];
/** Haut des ailes et bord des portes : deux vagues, l'une sur la roue avant, l'autre sur la roue arrière. */
const FLANCS: [number, number, number?][] = [[0, 0.455], [0.16, 0.580, 0.08], [0.38, 0.690, 0.14], [0.62, 0.778, 0.18], [0.95, 0.788, 0.24], [1.30, 0.780, 0.26], [1.72, 0.800, 0.28], [2.35, 0.818, 0.28], [2.80, 0.846, 0.22], [3.20, 0.872, 0.24], [3.52, 0.848, 0.18], [3.78, 0.802, 0.06], [3.86, 0.760, 0.03], [3.915, 0.62]];
const CARACTERE: [number, number, number?][] = [[0, 0.44], [0.75, 0.570, 0.4], [1.75, 0.560, 0.5], [3.06, 0.640, 0.4], [3.915, 0.60]];

function visage(o: Outils) {
  const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.26);
  // Avant : regard bridé. L'optique est une amande très fine, posée bas, qui s'ouvre vers l'aile.
  const cote: Pt[] = [[-0.1, 0.45], [0.20, 0.47], [0.44, 0.575], [0.52, 0.66], [0.44, 0.70], [-0.1, 0.70]];
  const amande: Pt[] = [[0.405, 0.536], [0.52, 0.532], [0.64, 0.541], [0.735, 0.563], [0.785, 0.592], [0.795, 0.640], [0.740, 0.647], [0.62, 0.626], [0.50, 0.582]];
  zone(-1, { face: amande, cote }, M.LAQUE, FUME);
  zone(-1, { face: [[0.505, 0.548], [0.63, 0.553], [0.725, 0.574], [0.770, 0.598], [0.778, 0.630], [0.735, 0.634], [0.62, 0.613], [0.530, 0.579]], cote }, M.CHROME, 0x5d646e);
  // Projecteur rond sous paupière, anneau clair, clignotant ambre au bout.
  // Glaces de part et d'autre du projecteur : grises de jour, elles s'éclairent avec lui.
  zone(-1, { face: [[0.492, 0.545], [0.592, 0.546], [0.592, 0.613], [0.525, 0.588]], cote }, M.PHARE, 0x3c444f);
  zone(-1, { face: [[0.650, 0.552], [0.730, 0.570], [0.779, 0.596], [0.786, 0.637], [0.738, 0.642], [0.650, 0.627]], cote }, M.PHARE, 0x3c444f);
  zone(-1, { face: rond(0.622, 0.583, 0.042, 0.034), cote }, M.LAQUE, 0x0d0f13);
  zone(-1, { face: rond(0.622, 0.583, 0.036, 0.029), cote }, M.PHARE, 0xd6dee8);
  zone(-1, { face: rond(0.622, 0.583, 0.014, 0.012, 14), cote }, M.PHARE, BLANC);
  zone(-1, { face: [[0.722, 0.590], [0.756, 0.602], [0.764, 0.624], [0.728, 0.620]], cote }, M.CLIGNO, 0xd9a068);
  // Trait de jour le long du bord inférieur.
  trait(-1, [[0.435, 0.541], [0.54, 0.539], [0.64, 0.548], [0.735, 0.572]], 0.011, M.PHARE, BLANC, cote);
  // Couvre-moteur : son bord descend d'une optique à l'autre au-dessus du museau.
  filet(o, [[0.44, 0.200], [0.33, 0.120], [0.16, 0.092], [0, 0.086]], 0.006, joint);
  // Grande bouche en sourire, barres horizontales, lèvre basse de la teinte de caisse.
  zone(-1, { face: [[-0.1, 0.205], [0.20, 0.208], [0.335, 0.226], [0.415, 0.275], [0.475, 0.345], [0.508, 0.398], [0.500, 0.414], [0.30, 0.424], [-0.1, 0.428]] }, M.PLASTIQUE, NOIR);
  for (const [y, x] of [[0.250, 0.35], [0.292, 0.40], [0.334, 0.44], [0.376, 0.47]] as const) filetFace(o, -1, [[0, y], [x, y + 0.006]], 0.008, 0x3a3e46);
  // Prises d'angle : fente noire inclinée, arête vive au-dessus, antibrouillard au fond.
  const coin: Pt[] = R(-0.1, 0.42, 0.18, 0.46);
  zone(-1, { face: [[0.600, 0.372], [0.690, 0.340], [0.790, 0.262], [0.800, 0.250], [0.735, 0.252], [0.665, 0.292], [0.615, 0.340]], cote: coin }, M.PLASTIQUE, NOIR);
  zone(-1, { face: [[0.690, 0.312], [0.755, 0.270], [0.735, 0.262], [0.680, 0.298]], cote: coin }, M.PHARE, 0x8d959f);
  // Lame noire sous le bouclier, en deux ailettes.
  zone(-1, { face: [[0.30, 0.02], [0.86, 0.02], [0.86, 0.158], [0.30, 0.142]], cote: R(-0.1, 0.40, 0, 0.17) }, M.LAQUE, GRIS_NOIR);
  cr.plaque(-1, 0.330, 0.26, 0.052, P.PC_AV);
  // Flanc : répétiteur en goutte dans le pli d'aile, bas de caisse noir, joint de l'aile arrière.
  flanc(-1, [[1.110, 0.668], [1.165, 0.658], [1.215, 0.672], [1.165, 0.690]], M.CHROME, 0xd4d9df);
  flanc(-1, [[1.128, 0.669], [1.165, 0.664], [1.198, 0.672], [1.165, 0.682]], M.CLIGNO, AMBRE);
  flanc(-1, [[1.10, 0.02], [2.72, 0.02], [2.70, 0.158], [1.12, 0.150]], M.LAQUE, GRIS_NOIR);
  // Poignée : cuvette sombre et palette de la teinte de caisse.
  flanc(-1, [[2.340, 0.756], [2.385, 0.744], [2.530, 0.744], [2.585, 0.758], [2.530, 0.780], [2.385, 0.780]], M.LAQUE, 0x15171b);
  flanc(-1, [[2.358, 0.764], [2.585, 0.760], [2.570, 0.780], [2.370, 0.782]], M.PEINTURE, sombre(caisse, 1.15));
  // Arrière : feu rond entier, prolongé d'une pointe claire qui file sur l'aile.
  const fin: Pt[] = R(-0.1, 0.46, 0.56, 0.84);
  zone(1, { face: [[0.420, 0.640], [0.470, 0.642], [0.560, 0.657], [0.690, 0.688], [0.790, 0.722], [0.760, 0.736], [0.600, 0.760], [0.480, 0.776], [0.420, 0.778]], cote: fin }, M.LAQUE, 0x1d0709);
  zone(1, { face: [[0.480, 0.655], [0.560, 0.668], [0.690, 0.697], [0.765, 0.722], [0.600, 0.748], [0.480, 0.764]], cote: fin }, M.FEU, ROUGE);
  zone(1, { face: [[0.500, 0.682], [0.590, 0.692], [0.690, 0.714], [0.600, 0.730], [0.500, 0.742]], cote: fin }, M.CHROME, 0xd9dee4);
  zone(1, { face: [[0.500, 0.713], [0.660, 0.716], [0.600, 0.729], [0.500, 0.741]], cote: fin }, M.CLIGNO, 0xe0a070);
  for (const [r, m, k] of [[0.077, M.LAQUE, 0x15080a], [0.068, M.FEU, VIF], [0.050, M.FEU, 0x7a0d15], [0.036, M.FEU, ROUGE]] as const) zone(1, { face: rond(0.425, 0.709, r, r, 24), cote: fin }, m, k);
  zone(1, { face: rond(0.425, 0.709, 0.014, 0.014, 12), cote: fin }, M.CHROME, 0xf0c8c8);
  // Malle : arête relevée, troisième feu, joint, renfoncement de plaque en trapèze.
  zone(1, { face: R(-0.1, 0.115, 0.792, 0.806) }, M.PLASTIQUE, TROISIEME);
  jointFace(o, 1, [[0, 0.600], [0.30, 0.604], [0.372, 0.650]], 0.007, joint);
  jointFace(o, 1, [[0, 0.480], [0.60, 0.490], [0.80, 0.560]], 0.005, joint);
  zone(1, { face: [[-0.1, 0.262], [0.375, 0.262], [0.300, 0.350], [0.245, 0.442], [-0.1, 0.446]] }, M.PEINTURE, sombre(caisse, 0.42));
  cr.plaque(1, 0.352, 0.26, 0.055, P.PC_AR);
  // Fentes de coin avec catadioptre, jupe noire sous la caisse.
  const bas: Pt[] = R(-0.1, 0.40, 0.2, 0.46);
  zone(1, { face: [[0.545, 0.352], [0.620, 0.336], [0.750, 0.262], [0.690, 0.262], [0.600, 0.300]], cote: bas }, M.PLASTIQUE, NOIR);
  zone(1, { face: [[0.605, 0.322], [0.690, 0.280], [0.672, 0.272], [0.600, 0.308]], cote: bas }, M.FEU, 0x9a1018);
  zone(1, { face: [[-0.1, 0.02], [0.70, 0.02], [0.640, 0.190], [0.440, 0.232], [-0.1, 0.236]], cote: [[-0.1, 0], [0.40, 0], [0.34, 0.24], [-0.1, 0.24]] }, M.PLASTIQUE, NOIR);
}

/** Trappe de carburant ronde sur l'aile arrière gauche : simple joint posé sur la tôle. */
function trappe(o: Outils) {
  const { so, c, carene } = o.ca, p = new THREE.Vector3(), n = 26, coul = sombre(o.ca.couleur, 0.26);
  const pt = (k: number, r: number) => { const a = (k / n) * Math.PI * 2, x = 0.705 + Math.cos(a) * r * 0.72, z = c.zAv + 3.23 + Math.sin(a) * r; carene.surDessus(z, x, p); return [-x, p.y + 0.0025, z, -0.5, 0.86, 0, 0, 0, 0]; };
  for (let k = 0; k < n; k++) { const A = pt(k, 0.078), B = pt(k + 1, 0.078), C = pt(k + 1, 0.073), D = pt(k, 0.073); so.facette(A, B, C, M.PLASTIQUE, coul); so.facette(A, C, D, M.PLASTIQUE, coul); }
}

/** Double sortie ronde, à droite seulement. */
const sorties = (o: Outils) => { tube(o, 0.262, 0.206, 0.034, 0.030, [1]); tube(o, 0.342, 0.206, 0.034, 0.030, [1]); };

/** Antenne souple sur l'aile arrière droite. */
function antenne(o: Outils) {
  const { so, c, carene } = o.ca, p = carene.surDessus(c.zAv + 3.60, 0.60, new THREE.Vector3());
  so.geo(new THREE.CylinderGeometry(0.0022, 0.0042, 0.34, 6).translate(0, 0.17, 0).rotateX(0.10), M.PLASTIQUE, 0x101114, new THREE.Matrix4().makeTranslation(p.x, p.y - 0.006, p.z));
}

/** Capote de toile pliée au ras du pont et deux arceaux à coque derrière les sièges. */
function arrierePoste(o: Outils) {
  const { so, c, carene } = o.ca, p = new THREE.Vector3(), z0 = c.zAv + 2.70, pont = (x: number, z: number) => carene.surDessus(z, Math.abs(x), p).y;
  for (const s of [-1, 1]) {
    const y = pont(0.355, z0) - 0.03, T = new THREE.Matrix4().makeTranslation(s * 0.355, y, z0 - 0.01);
    so.geo(new THREE.TorusGeometry(0.108, 0.020, 8, 18, Math.PI).scale(1.05, 1.42, 1.1), M.PLASTIQUE, 0x15161a, T, P.AUCUN);
    // Voile du fond de l'arceau : coque laquée, plus basse que l'arche.
    so.geo(new THREE.CircleGeometry(0.100, 16, 0, Math.PI).scale(1.0, 0.95, 1), M.LAQUE, 0x101114, T, P.AUCUN);
    so.geo(new THREE.CircleGeometry(0.100, 16, 0, Math.PI).scale(1.0, 0.95, 1).rotateY(Math.PI), M.LAQUE, 0x101114, T, P.AUCUN);
  }
  // Coupe-vent transparent entre les deux.
  const yc = pont(0, z0) - 0.01;
  so.geo(new THREE.BoxGeometry(0.47, 0.115, 0.008), M.LAQUE, 0x1b1e24, new THREE.Matrix4().makeTranslation(0, yc + 0.05, z0));
  // Toile pliée : bombé doux, plis en travers.
  const ni = 8, nj = 14, g = (i: number, j: number) => {
    const u = -1 + (2 * j) / nj, v = i / ni, z = z0 + 0.045 + 0.30 * v, x = 0.60 * u * (1 - 0.10 * v);
    const h = 0.040 * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 7)) * Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, v))) ** 0.45;
    return [x, pont(x, z) + h - 0.003, z, 0, 1, 0, 0, 0, 0];
  };
  for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) { const A = g(i, j), B = g(i + 1, j), C = g(i + 1, j + 1), D = g(i, j + 1); so.facette(A, B, C, M.TISSU, 0x1b1c20); so.facette(A, C, D, M.TISSU, 0x1b1c20); }
}

const COMMUN: Portrait = {
  archesPleines: true, sansAntenne: true, sansPoignee: true, pli: 0, porte: 2.62, ouvertures: [1.47, 2.64, 2.64], basPorte: 0.285, bouclier: [[0.50, 0.44], [0.56, 0.56]],
  caractere: CARACTERE, ceinture: FLANCS, retro: [0.92, 0.17], visage,
  // Vague de lumière sur la porte et épaule d'aile arrière.
  creux: [[1.95, 0.42, 0.62, 0.15, 0.022]],
};

export const MOMIJIMA: Record<string, Portrait> = {
  brise: {
    ...COMMUN, sansCapote: true,
    profil: [...CAPOT, [2.045, 1.175, 0.03], [2.10, 1.180, 0.01], [2.15, 0.842, 0.01], [2.62, 0.862, 0.2], [3.10, 0.878, 0.3], [3.52, 0.858, 0.2], [3.80, 0.828, 0.03], [3.86, 0.792, 0.02], [3.915, 0.63]],
    pieces: (o) => { arrierePoste(o); trappe(o); antenne(o); sorties(o); },
  },
  brise_rf: {
    ...COMMUN,
    // Pavillon court, puis lunette droite au fond d'un creux : les montants descendent seuls jusqu'à la malle.
    profil: [...CAPOT, [2.06, 1.175, 0.10], [2.36, 1.232, 0.18], [2.62, 1.226, 0.10], [2.74, 1.190, 0.03], [2.93, 0.905, 0.04], [3.12, 0.884, 0.15], [3.52, 0.860, 0.2], [3.80, 0.828, 0.03], [3.86, 0.792, 0.02], [3.915, 0.63]],
    arcs: [[2.58, 1.165], [2.76, 1.118, 0.1], [3.00, 1.022, 0.18], [3.24, 0.918, 0.18], [3.46, 0.862, 0.14], [3.80, 0.812, 0.05], [3.915, 0.62]],
    vitres: [[1.70, 0.838], [2.12, 1.082], [2.30, 1.132], [2.56, 1.130], [2.70, 1.090], [2.86, 1.018], [2.84, 0.990], [2.70, 0.878], [2.62, 0.852]],
    montants: [[2.640, 2.590, 0.016]],
    lunette: { dessus: [[-0.1, 1.165], [0.44, 1.155], [0.50, 1.000], [-0.1, 0.985]] },
    visage: (o) => {
      visage(o);
      const { zone } = o, joint = sombre(o.ca.couleur, 0.26);
      // Joints du toit : panneau avant, panneau central, puis capot de montants d'un seul tenant.
      for (const d of [2.30, 2.585]) filet(o, [[0, d], [0.50, d]], 0.006, joint);
      zone(1, { dessus: [[-0.1, 1.20], [0.47, 1.19], [0.535, 0.960], [-0.1, 0.945]] }, M.LAQUE, NOIR);
      filet(o, [[0, 3.02], [0.58, 3.04]], 0.006, joint);
    },
    pieces: (o) => { trappe(o); antenne(o); sorties(o); },
  },
};
