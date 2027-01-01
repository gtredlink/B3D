// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits des compactes : voir le mode d'emploi en tête d'autoPortraits.ts. */
import { TROISIEME } from "../autoMatieres.ts";
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { filetFace, jointFace, filetFlanc, tube } from "./italiennes.ts";
import { BLANC, CHROME, GRENAT, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

/** La coque commune des Tarn 7 : seuls les boucliers, les feux, le becquet et les sorties changent d'une version à l'autre. */
const TARN7 = {
  lunette: { face: [[-0.1, 1.005], [0.585, 1.005], [0.60, 1.03], [0.545, 1.325], [-0.1, 1.335]] },
  pli: 0.014,
  profil: [[0, 0.70], [0.055, 0.768, 0.04], [0.17, 0.826, 0.10], [0.42, 0.882, 0.2], [0.80, 0.932, 0.2], [1.20, 0.972, 0.05], [2.02, 1.405, 0.22], [2.60, 1.44, 0.4], [3.45, 1.412, 0.3], [3.92, 1.352, 0.05], [4.17, 0.985, 0.04], [4.27, 0.90]],
  vitres: [[1.33, 0.905], [2.02, 1.338], [2.35, 1.372], [3.05, 1.366], [3.35, 1.334], [3.405, 1.285], [3.475, 1.105], [3.472, 1.078], [3.40, 1.020], [2.4, 0.945]],
  montants: [[2.42, 2.36], [3.20, 3.09, 0.016]],
} satisfies Partial<Portrait>;

/** Le break : même avant et mêmes portes avant, toit prolongé jusqu'au hayon plus droit, 31 cm de plus. */
const TARN7_BREAK = {
  lunette: { face: [[-0.1, 1.005], [0.60, 1.005], [0.615, 1.03], [0.565, 1.325], [-0.1, 1.335]] },
  pli: 0.014,
  profil: [[0, 0.70], [0.055, 0.768, 0.04], [0.17, 0.826, 0.10], [0.42, 0.882, 0.2], [0.80, 0.932, 0.2], [1.20, 0.972, 0.05], [2.02, 1.402, 0.22], [2.62, 1.442, 0.4], [3.60, 1.438, 0.4], [4.27, 1.385, 0.05], [4.49, 0.985, 0.04], [4.567, 0.90]],
  vitres: [[1.33, 0.905], [2.02, 1.338], [2.35, 1.372], [3.10, 1.374], [4.02, 1.345], [4.16, 1.300], [4.20, 1.150], [4.12, 1.045], [3.40, 0.995], [2.4, 0.945]],
  montants: [[2.42, 2.36], [3.36, 3.24, 0.022]],
} satisfies Partial<Portrait>;
/** Filet de calandre des sportives : rouge, gris pour la diesel. */
const filet = (id: string) => (id.startsWith("tarn7_gtd") ? 0xc6cbd2 : 0xd91420);

/** Poupe de la berline : feu en amande qui file sur l'aile, hayon, bouclier. */
function arriereHayon(o: Outils) {
  const { zone, cr } = o, caisse = o.ca.couleur, joint = new THREE.Color(caisse).multiplyScalar(0.26).getHex(), GRAIN = 0x24272c;
  const ovale = (x: number, y: number, rx: number, ry: number, n = 20): Pt[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry] as Pt; });
      // Feu en amande : gros bout côté hayon, pointe haute qui file sur l'aile, coin clair en bas.
      const fuite: Pt[] = [[-0.1, 0.726], [0.10, 0.744], [0.28, 0.788], [0.44, 0.852], [0.515, 0.898], [0.490, 0.920], [0.42, 0.930], [0.27, 0.926], [-0.1, 0.930]];
      const feu = (e: number): Pt[] => [[0.560 - e, 0.742 - e], [0.90, 0.750 - e], [0.90, 0.940 + e], [0.690, 0.930 + e], [0.630, 0.898 + e], [0.588 - e, 0.848], [0.560 - e, 0.790]];
      zone(1, { face: feu(0.007), cote: fuite }, M.LAQUE, 0x1c0709);
      zone(1, { face: feu(0), cote: fuite }, M.FEU, ROUGE);
      zone(1, { face: ovale(0.690, 0.862, 0.060, 0.044), cote: fuite }, M.FEU, 0xe02a30);
      zone(1, { face: [[0.566, 0.748], [0.640, 0.751], [0.640, 0.792], [0.606, 0.792], [0.606, 0.776], [0.566, 0.776]], cote: fuite }, M.CHROME, 0xe3d3d3);
      zone(1, { face: [[0.650, 0.755], [0.740, 0.758], [0.740, 0.792], [0.650, 0.792]], cote: fuite }, M.CLIGNO, 0xb4442c);
      // Hayon : troisième feu, poignée en lame, creux de plaque, joints.
      zone(1, { face: [[-0.1, 1.372], [0.13, 1.372], [0.13, 1.390], [-0.1, 1.390]] }, M.PLASTIQUE, TROISIEME);
      zone(1, { face: [[-0.1, 0.700], [0.300, 0.700], [0.345, 0.745], [0.370, 0.842], [-0.1, 0.842]] }, M.PEINTURE, new THREE.Color(caisse).multiplyScalar(0.62).getHex());
      zone(1, { face: [[-0.1, 0.836], [0.360, 0.836], [0.372, 0.846], [0.340, 0.856], [-0.1, 0.862]] }, M.PEINTURE, new THREE.Color(caisse).lerp(new THREE.Color(0xffffff), 0.18).getHex());
      jointFace(o, 1, [[0.612, 1.004], [0.575, 0.850], [0.540, 0.700], [0.520, 0.650]], 0.007, joint); jointFace(o, 1, [[0, 0.648], [0.52, 0.650]], 0.007, joint);
      zone(1, { face: [[-0.1, 0.520], [1.0, 0.520], [1.0, 0.632], [-0.1, 0.632]], cote: [[-0.1, 0.51], [0.30, 0.51], [0.325, 0.530], [0.325, 0.612], [0.295, 0.640], [-0.1, 0.64]] }, M.PLASTIQUE, GRAIN);
      cr.plaque(1, 0.768, 0.26, 0.055, P.PC_AR);
      zone(1, { face: ovale(0, 0.372, 0.088, 0.034) }, M.FEU, 0xb5141c);
      zone(1, { face: [[-0.1, 0.02], [0.80, 0.02], [0.80, 0.180], [0.40, 0.200], [0.28, 0.235], [-0.1, 0.240]], cote: [[-0.1, 0], [0.32, 0], [0.32, 0.25], [-0.1, 0.25]] }, M.PLASTIQUE, NOIR);
}

/** Break : feux hauts et étroits montés le long des montants de hayon. */
function arriereBreak(o: Outils) {
  const { zone, cr } = o, caisse = o.ca.couleur, joint = new THREE.Color(caisse).multiplyScalar(0.26).getHex(), GRAIN = 0x24272c;
  const flanc: Pt[] = [[-0.1, 0.74], [0.09, 0.76], [0.20, 0.88], [0.34, 1.06], [0.52, 1.27], [0.47, 1.31], [-0.1, 1.31]];
  const feu = (e: number): Pt[] => [[0.560 - e, 0.760 - e], [0.90, 0.760 - e], [0.90, 1.33 + e], [0.500 - e, 1.33 + e], [0.545 - e, 1.00]];
  zone(1, { face: feu(0), cote: flanc }, M.FEU, ROUGE);
  // Peu de découpes : le break est le plus long, il tient ainsi le budget de la voiture du joueur.
  jointFace(o, 1, [[0.512, 1.27], [0.555, 0.90], [0.540, 0.700], [0.520, 0.650]], 0.007, joint);
  zone(1, { face: [[-0.1, 0.520], [1.0, 0.520], [1.0, 0.632], [-0.1, 0.632]], cote: [[-0.1, 0.51], [0.30, 0.51], [0.325, 0.530], [0.325, 0.612], [0.295, 0.640], [-0.1, 0.64]] }, M.PLASTIQUE, GRAIN);
  cr.plaque(1, 0.768, 0.26, 0.055, P.PC_AR);
}

/** Découvrable : feux couchés sous une malle longue et haute. */
function arriereDecouvrable(o: Outils) {
  const { zone, cr } = o, caisse = o.ca.couleur, joint = new THREE.Color(caisse).multiplyScalar(0.26).getHex(), GRAIN = 0x24272c;
  const fuite: Pt[] = [[-0.1, 0.70], [0.14, 0.72], [0.34, 0.79], [0.46, 0.86], [0.38, 0.885], [0.18, 0.905], [-0.1, 0.905]];
  const feu = (e: number): Pt[] => [[0.455 - e, 0.760 - e], [0.90, 0.715 - e], [0.90, 0.915 + e], [0.560, 0.905 + e], [0.455 - e, 0.850]];
  zone(1, { face: feu(0.007), cote: fuite }, M.LAQUE, 0x1c0709);
  zone(1, { face: feu(0), cote: fuite }, M.FEU, ROUGE);
  zone(1, { face: [[0.500, 0.775], [0.620, 0.765], [0.620, 0.850], [0.500, 0.840]], cote: fuite }, M.CHROME, 0xe3d3d3);
  zone(1, { face: [[0.640, 0.765], [0.740, 0.760], [0.740, 0.840], [0.640, 0.845]], cote: fuite }, M.CLIGNO, 0xb4442c);
  zone(1, { face: [[-0.1, 0.660], [0.300, 0.660], [0.345, 0.700], [0.370, 0.820], [-0.1, 0.820]] }, M.PEINTURE, new THREE.Color(caisse).multiplyScalar(0.62).getHex());
  zone(1, { face: [[-0.1, 0.905], [0.17, 0.905], [0.17, 0.928], [-0.1, 0.928]] }, M.FEU, ROUGE);
  jointFace(o, 1, [[0.440, 0.90], [0.430, 0.750], [0.420, 0.640]], 0.007, joint); jointFace(o, 1, [[0, 0.636], [0.42, 0.640]], 0.007, joint);
  zone(1, { face: [[-0.1, 0.500], [1.0, 0.500], [1.0, 0.610], [-0.1, 0.610]], cote: [[-0.1, 0.49], [0.30, 0.49], [0.325, 0.510], [0.325, 0.590], [0.295, 0.620], [-0.1, 0.62]] }, M.PLASTIQUE, GRAIN);
  cr.plaque(1, 0.740, 0.26, 0.055, P.PC_AR);
  zone(1, { face: [[-0.1, 0.34], [0.09, 0.34], [0.09, 0.39], [-0.1, 0.39]] }, M.FEU, 0xb5141c);
  zone(1, { face: [[-0.1, 0.02], [0.80, 0.02], [0.80, 0.180], [0.40, 0.200], [0.28, 0.235], [-0.1, 0.240]], cote: [[-0.1, 0], [0.32, 0], [0.32, 0.25], [-0.1, 0.25]] }, M.PLASTIQUE, NOIR);
}

function visageGriffe2(o: Outils) {
      const { zone, flanc, cr } = o, caisse = o.ca.couleur, joint = new THREE.Color(caisse).multiplyScalar(0.26).getHex(), GRAIN = 0x24272c;
      const sig = o.ca.m.signature, rc = sig === "griffe2rc", sport = rc || o.ca.m.id === "s16", cc = sig === "griffe2cc", sw = sig === "griffe2sw", cinq = sig === "griffe2" || sw;
      // Entrée de gamme : bas des boucliers en plastique brut, ni antibrouillards ni chromes.
      const brut = /^griffe2_(11|14|14d|20d|sw14|sw20d)$/.test(o.ca.m.id);
      const ovale = (x: number, y: number, rx: number, ry: number, n = 20): Pt[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry] as Pt; });
      // Optique : pointe basse près de la calandre, dos bombé qui remonte sur l'aile ; verre lisse, deux projecteurs ronds.
      const cote: Pt[] = [[-0.1, 0.54], [0.20, 0.566], [0.30, 0.612], [0.365, 0.690], [0.345, 0.742], [-0.1, 0.742]];
      const oeil = (e: number): Pt[] => [[0.375 - e, 0.580 - e * 0.5], [0.55, 0.578 - e], [0.70, 0.582 - e], [0.80, 0.600 - e], [0.90, 0.630], [0.90, 0.738 + e], [0.76, 0.735 + e], [0.67, 0.716 + e], [0.56, 0.676 + e], [0.45, 0.622 + e]];
      zone(-1, { face: oeil(0.006), cote }, M.LAQUE, NOIR);
      zone(-1, { face: oeil(0), cote }, sport || cc ? M.CHROME : M.PHARE, 0xb4bcc6);
      for (const [x, y, rx, ry] of [[0.692, 0.651, 0.069, 0.055], [0.546, 0.615, 0.044, 0.030]] as const) {
        zone(-1, { face: ovale(x, y, rx, ry), cote }, M.PHARE, 0x6f7884);
        zone(-1, { face: ovale(x, y, rx * 0.80, ry * 0.80), cote }, M.PHARE, 0xd3dbe5);
        zone(-1, { face: ovale(x, y, rx * 0.34, ry * 0.34, 12), cote }, M.PHARE, BLANC);
      }
      zone(-1, { face: [[0.780, 0.622], [0.90, 0.640], [0.90, 0.700], [0.790, 0.696]], cote }, M.CLIGNO, 0xdcb48c);
      // Fente de calandre au bord du capot, lèvre peinte dessous.
      zone(-1, { face: [[-0.1, 0.586], [0.30, 0.590], [0.372, 0.600], [0.30, 0.616], [-0.1, 0.622]] }, M.PLASTIQUE, NOIR);
      // Jonc noir du bouclier, d'une arche à l'autre.
      zone(-1, { face: [[-0.1, 0.462], [1.0, 0.462], [1.0, 0.566], [-0.1, 0.566]], cote: [[-0.1, 0.45], [0.30, 0.45], [0.318, 0.470], [0.318, 0.545], [0.30, 0.572], [-0.1, 0.575]] }, M.PLASTIQUE, GRAIN);
      if (brut) zone(-1, { face: [[-0.1, 0.02], [1.0, 0.02], [1.0, 0.40], [-0.1, 0.40]], cote: [[-0.1, 0], [0.34, 0], [0.34, 0.40], [-0.1, 0.40]] }, M.PLASTIQUE, GRAIN);
      // Bouche en sourire à lames, antibrouillards ovales dans les coins, lame noire sous la lèvre peinte.
      zone(-1, { face: [[-0.1, 0.262], [0.30, 0.266], [0.42, 0.290], [0.52, 0.338], [0.585, 0.392], [0.605, 0.446], [-0.1, 0.446]] }, M.PLASTIQUE, NOIR);
      for (const [y, x] of (sw ? [[0.320, 0.44], [0.390, 0.56]] : [[0.300, 0.40], [0.330, 0.48], [0.360, 0.52], [0.390, 0.56], [0.420, 0.57]]) as [number, number][]) filetFace(o, -1, [[0, y], [x, y + 0.003]], 0.007, 0x4b5059);
      // La 177 ch ouvre grand sa bouche, d'un coin à l'autre.
      if (rc) zone(-1, { face: [[-0.1, 0.19], [0.52, 0.20], [0.70, 0.30], [0.62, 0.45], [-0.1, 0.45]] }, M.PLASTIQUE, 0x08090b);
      const coin: Pt[] = [[-0.1, 0.25], [0.40, 0.25], [0.40, 0.45], [-0.1, 0.45]];
      if (sport || cc) {
        zone(-1, { face: ovale(0.700, 0.362, 0.058, 0.056), cote: coin }, M.PLASTIQUE, NOIR);
        zone(-1, { face: ovale(0.700, 0.362, 0.049, 0.048), cote: coin }, M.CHROME, 0x98a1ac);
        zone(-1, { face: ovale(0.700, 0.362, 0.031, 0.031), cote: coin }, M.PHARE, 0xdfe5ec);
      }
      zone(-1, { face: [[-0.1, 0.02], [0.64, 0.02], [0.62, 0.196], [-0.1, 0.186]], cote: [[-0.1, 0], [0.30, 0], [0.30, 0.2], [-0.1, 0.2]] }, M.PLASTIQUE, NOIR);
      cr.plaque(-1, 0.300, 0.26, 0.055, P.PC_AV);
      // Flanc : baguette noire montante, joint de bas de caisse, dessous noir, poignée ovale.
      if (!sw) flanc(-1, [[1.13, 0.496], [1.145, 0.478], [2.70, 0.538], [2.765, 0.556], [2.765, 0.576], [2.70, 0.584], [1.145, 0.524]], M.PLASTIQUE, GRAIN);
      if (!sw) filetFlanc(o, [[1.06, 0.330], [cinq ? 2.98 : 2.40, 0.330]], 0.006, joint);
      if (!sw) flanc(-1, [[1.00, 0.02], [2.84, 0.02], [2.84, 0.182], [1.00, 0.192]], M.PLASTIQUE, NOIR);
      for (const d of cinq ? [1.90, 2.80] : [2.235]) {
        flanc(-1, ovale(d, 0.772, 0.066, 0.045), M.PEINTURE, new THREE.Color(caisse).multiplyScalar(0.42).getHex());
        flanc(-1, [[d - 0.063, 0.782], [d - 0.045, 0.766], [d + 0.045, 0.766], [d + 0.063, 0.782], [d + 0.040, 0.806], [d, 0.817], [d - 0.040, 0.806]], M.PEINTURE, caisse);
      }
      if (sport) flanc(-1, ovale(2.345, 0.716, 0.010, 0.010, 10), M.ALU, 0xb9c0c8);
      if (sw) arriereBreak(o); else if (cc) arriereDecouvrable(o); else arriereHayon(o);
}

/** Petite 2.0 16S et ses sœurs : grands yeux en amande, jonc noir aux boucliers, custode arrondie. Cotes : photo de côté, œil à 1,5 m et à 7 m. */
const GRIFFE2 = {
  pli: 0, sansAntenne: true, sansPoignee: true, retro: [1.05, 0.20], bouclier: [[0.500, 0.500], [0.550, 0.640]], basPorte: 0.335,
  ouvertures: [1.05, 2.44, 2.44],
  profil: [[0, 0.572], [0.05, 0.612, 0.03], [0.13, 0.672, 0.05], [0.26, 0.748, 0.09], [0.50, 0.834, 0.14], [0.76, 0.898, 0.14], [1.00, 0.950, 0.03], [1.54, 1.270, 0.10], [1.76, 1.372, 0.10], [2.04, 1.420, 0.18], [2.45, 1.430, 0.25], [2.98, 1.406, 0.15], [3.19, 1.375, 0.03], [3.36, 1.142, 0.08], [3.55, 1.004, 0.06], [3.71, 0.952, 0.04], [3.785, 0.850, 0.04], [3.82, 0.70, 0.03], [3.84, 0.58]],
  ceinture: [[0, 0.47], [0.06, 0.585, 0.04], [0.20, 0.690, 0.10], [0.45, 0.788, 0.16], [0.80, 0.846, 0.2], [1.12, 0.866, 0.2], [2.40, 0.934, 0.3], [2.90, 0.968, 0.2], [3.30, 0.975, 0.18], [3.62, 0.940, 0.1], [3.77, 0.860, 0.04], [3.84, 0.64]],
  caractere: [[0, 0.50], [0.73, 0.640, 0.4], [1.90, 0.680, 0.5], [3.17, 0.740, 0.4], [3.84, 0.60]],
  creux: [[1.75, 0.42, 0.75, 0.13, 0.012]],
  vitres: [[1.17, 0.886], [1.40, 1.050], [1.79, 1.300], [2.00, 1.334], [2.36, 1.344], [2.80, 1.332], [2.92, 1.304], [2.965, 1.250], [2.958, 1.160], [2.905, 1.066], [2.80, 1.004], [2.68, 0.978], [2.40, 0.956]],
  montants: [[2.455, 2.400, 0.030]],
  lunette: { face: [[-0.1, 1.000], [0.590, 1.002], [0.640, 1.030], [0.600, 1.160], [0.550, 1.350], [-0.1, 1.362]] },
  visage: visageGriffe2,
  // Sortie d'échappement ronde à gauche, sans aileron : le hayon file d'un trait.
  pieces: (o: Outils) => { tube(o, 0.50, 0.215, 0.034, 0.028, [-1]); },
} satisfies Portrait;

/** Cinq portes : même caisse, montant central avancé et seconde porte. */
const CINQ = { ouvertures: [1.05, 2.12, 3.02], montants: [[2.10, 2.12, 0.035], [3.01, 2.97, 0.030]] } satisfies Partial<Portrait>;

/** Break : même avant, pavillon prolongé jusqu'à un hayon presque droit, 19 cm de plus et barres de toit. */
const GRIFFE2_BREAK: Portrait = {
  ...GRIFFE2, ...CINQ, retro: [1.05, 0.20],
  profil: [...GRIFFE2.profil.slice(0, 10), [2.45, 1.440, 0.25], [3.10, 1.430, 0.3], [3.55, 1.395, 0.2], [3.66, 1.350, 0.03], [3.88, 1.050, 0.08], [3.98, 0.950, 0.06], [4.005, 0.800, 0.04], [4.015, 0.70, 0.03], [4.028, 0.58]],
  ceinture: [...GRIFFE2.ceinture.slice(0, 8), [2.90, 0.968, 0.2], [3.45, 0.985, 0.2], [3.82, 0.950, 0.1], [3.96, 0.860, 0.04], [4.028, 0.64]],
  caractere: [[0, 0.50], [0.73, 0.640, 0.4], [1.90, 0.680, 0.5], [3.35, 0.740, 0.4], [4.028, 0.60]],
  vitres: [[1.17, 0.886], [1.40, 1.050], [1.79, 1.300], [2.00, 1.338], [2.36, 1.350], [3.00, 1.346], [3.35, 1.318], [3.56, 1.250], [3.66, 1.100], [3.60, 1.030], [3.40, 1.005], [2.40, 0.956]],
  montants: [[2.10, 2.12, 0.035], [3.02, 3.03, 0.032]],
  lunette: { face: [[-0.1, 0.980], [0.470, 0.982], [0.500, 1.020], [0.470, 1.250], [0.440, 1.330], [-0.1, 1.340]] },
  pieces: (o: Outils) => {
    tube(o, 0.50, 0.215, 0.034, 0.028, [-1]);
    barresToit(o, 1.85, 3.45);
    o.visiere(3.56, 3.74, -0.030, 0.026, -0.03, M.PEINTURE, o.ca.couleur);
  },
};

/** Découvrable, toit replié : pare-brise couché, habitacle ouvert, malle longue et haute. */
const GRIFFE2_DECOUVRABLE: Portrait = {
  ...GRIFFE2,
  profil: [...GRIFFE2.profil.slice(0, 7), [1.54, 1.245, 0.10], [1.80, 1.345, 0.03], [1.88, 1.340, 0.01], [1.93, 0.930, 0.01], [2.70, 0.940, 0.1], [2.82, 1.010, 0.08], [3.10, 1.045, 0.2], [3.52, 1.020, 0.15], [3.72, 0.960, 0.06], [3.80, 0.840, 0.04], [3.825, 0.70, 0.03], [3.84, 0.58]],
  ceinture: [[0, 0.47], [0.06, 0.585, 0.04], [0.20, 0.690, 0.10], [0.45, 0.788, 0.16], [0.80, 0.846, 0.2], [1.12, 0.866, 0.2], [2.40, 0.900, 0.3], [2.90, 0.975, 0.2], [3.45, 0.975, 0.18], [3.70, 0.925, 0.1], [3.79, 0.850, 0.04], [3.84, 0.64]],
  vitres: undefined, montants: undefined, lunette: undefined, ouvertures: [1.05, 2.56, 2.56],
  pieces: (o: Outils) => {
    tube(o, 0.50, 0.215, 0.038, 0.028, [-1]);
    o.visiere(3.62, 3.76, 0.030, 0.022, -0.12, M.PEINTURE, o.ca.couleur);
    // Deux petites places derrière : dossiers et appuie-tête posés sous la ceinture.
    const { so, c, t } = o.ca, y = t.ceintAr - 0.07;
    for (const x of [-0.27, 0.27]) {
      so.geo(new THREE.SphereGeometry(1, 14, 10), M.PLASTIQUE, 0x26282d, new THREE.Matrix4().makeScale(0.17, 0.12, 0.07).setPosition(x, y, c.zAv + 2.62));
      so.geo(new THREE.SphereGeometry(1, 10, 8), M.PLASTIQUE, 0x1c1d21, new THREE.Matrix4().makeScale(0.08, 0.06, 0.05).setPosition(x, y + 0.14, c.zAv + 2.66));
    }
  },
};

/** La 177 ch : bouche ouverte, double sortie et becquet de toit. */
const GRIFFE2_RC: Portrait = {
  ...GRIFFE2,
  pieces: (o: Outils) => { tube(o, 0.50, 0.215, 0.040, 0.030, [-1, 1]); o.visiere(3.12, 3.36, -0.030, 0.028, -0.01, M.PEINTURE, o.ca.couleur); },
};

/** Deux barres de toit longitudinales, sur leurs pieds. */
function barresToit(o: Outils, d0: number, d1: number) {
  const { so, c, carene } = o.ca, p = new THREE.Vector3();
  for (const x of [-0.50, 0.50]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) { const z = c.zAv + d0 + ((d1 - d0) * i) / 8; carene.surDessus(z, Math.abs(x), p); pts.push(new THREE.Vector3(x, p.y + (i === 0 || i === 8 ? -0.005 : 0.045), z)); }
    so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.016, 6), M.PLASTIQUE, 0x1a1c20);
  }
}

export const COMPACTES: Record<string, Portrait> = {
  tarn32: {
    // Compacte 3 portes lisse et trapue (2002) : doubles lentilles rondes sous glace claire, grandes prises d'air avant en trois parties, bas de caisse peints, double sortie écartée.
    profil: [[0, 0.655], [0.045, 0.738, 0.04], [0.16, 0.810, 0.10], [0.54, 0.885, 0.24], [1.18, 0.955, 0.06], [1.86, 1.390, 0.20], [2.32, 1.440, 0.38], [3.00, 1.425, 0.36], [3.54, 1.365, 0.08], [3.96, 0.935, 0.07], [4.09, 0.855, 0.04], [4.149, 0.745]],
    ceinture: [[0, 0.665], [0.16, 0.790, 0.10], [0.56, 0.865, 0.24], [1.22, 0.922, 0.3], [2.30, 0.942, 0.4], [3.42, 0.960, 0.3], [3.99, 0.900, 0.09], [4.149, 0.740]],
    vitres: [[1.36, 0.948], [1.88, 1.310], [2.08, 1.350], [2.60, 1.360], [3.10, 1.338], [3.18, 1.300], [3.26, 0.995], [3.20, 0.958], [2.06, 0.948]],
    montants: [[2.50, 2.44, 0.028]], porte: 2.49, bouclier: [[0.525, 0.525], [0.525, 0.525]],
    lunette: { dessus: [[-0.1, 0.600], [0.565, 0.585], [0.630, 0.220], [-0.1, 0.200]] },
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, caisse = o.ca.couleur;
      // Calandre noire à deux barres couleur caisse entre deux optiques rectangulaires arrondies à doubles lentilles rondes.
      zone(-1, { face: [[-0.1, 0.578], [0.395, 0.578], [0.395, 0.688], [-0.1, 0.692]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.612, 0.656]) trait(-1, [[-0.1, y], [0.390, y]], 0.015, M.PEINTURE, caisse);
      const cote: Pt[] = [[-0.1, 0.52], [0.16, 0.54], [0.18, 0.71], [-0.1, 0.72]];
      zone(-1, { face: [[0.398, 0.578], [0.445, 0.565], [0.715, 0.570], [0.765, 0.598], [0.765, 0.680], [0.715, 0.702], [0.440, 0.702], [0.398, 0.680]], cote }, M.CHROME, 0xc3cbd5);
      zone(-1, { face: [[0.415, 0.588], [0.745, 0.588], [0.745, 0.686], [0.415, 0.686]], cote }, M.PHARE, 0xa2aebc);
      rond(-1, 0.505, 0.636, 0.036, 0.034, M.CHROME, 0xdfe5ec, 16, cote);
      rond(-1, 0.505, 0.636, 0.024, 0.024, M.PHARE, BLANC, 14, cote);
      rond(-1, 0.648, 0.636, 0.040, 0.036, M.CHROME, 0xdfe5ec, 16, cote);
      rond(-1, 0.648, 0.636, 0.026, 0.026, M.PHARE, BLANC, 14, cote);
      // Bouclier avant profond à trois grandes prises d'air grillagées noires.
      zone(-1, { face: [[-0.1, 0.210], [0.385, 0.210], [0.405, 0.435], [-0.1, 0.435]] }, M.PLASTIQUE, 0x090a0c);
      for (const y of [0.255, 0.305, 0.355, 0.400]) trait(-1, [[-0.1, y], [0.390, y]], 0.007, M.PLASTIQUE, 0x2a2e35);
      const coin: Pt[] = [[-0.1, 0.19], [0.23, 0.19], [0.24, 0.45], [-0.1, 0.45]];
      zone(-1, { face: [[0.460, 0.210], [0.795, 0.210], [0.805, 0.440], [0.475, 0.440]], cote: coin }, M.PLASTIQUE, 0x090a0c);
      for (const y of [0.255, 0.310, 0.365, 0.415]) trait(-1, [[0.475, y], [0.790, y]], 0.007, M.PLASTIQUE, 0x2a2e35, coin);
      cr.plaque(-1, 0.485, 0.26, 0.056, P.PC_AV);
      // Flanc propre, répétiteur latéral, bas de caisse peint et jupes profondes.
      flanc(-1, [[1.21, 0.665], [1.27, 0.665], [1.27, 0.692], [1.21, 0.692]], M.CLIGNO, 0xd8d6c8);
      // Arrière : feux rectangulaires rouge foncé à bande claire médiane, plaque encastrée dans le bouclier, échancrures de double sortie écartée.
      const cf: Pt[] = [[-0.1, 0.60], [0.16, 0.61], [0.18, 0.82], [-0.1, 0.82]];
      zone(1, { face: [[0.475, 0.615], [1.0, 0.615], [1.0, 0.810], [0.475, 0.810]], cote: cf }, M.FEU, GRENAT);
      zone(1, { face: [[0.488, 0.625], [1.0, 0.625], [1.0, 0.688], [0.488, 0.688]], cote: cf }, M.FEU, ROUGE);
      zone(1, { face: [[0.488, 0.694], [1.0, 0.694], [1.0, 0.735], [0.488, 0.735]], cote: cf }, M.CHROME, 0xcac6c2);
      zone(1, { face: [[0.488, 0.741], [1.0, 0.741], [1.0, 0.800], [0.488, 0.800]], cote: cf }, M.FEU, 0x861016);
      trait(1, [[-0.1, 0.560], [0.68, 0.560]], 0.007, M.PLASTIQUE, NOIR);
      zone(1, { face: [[0.425, 0.16], [0.555, 0.16], [0.555, 0.285], [0.425, 0.285]] }, M.PLASTIQUE, 0x0a0b0d);
      cr.plaque(1, 0.355, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => {
      o.visiere(3.48, 3.68, -0.036, 0.030, -0.03, M.PEINTURE, o.ca.couleur);
      o.sortie(0.49, 0.225, 0.044, 0.03);
    },
  },
  // Petite 2.0 16S : grands yeux en amande, jonc noir aux boucliers, custode arrondie. Cotes : photo de côté, œil à 1,5 m et à 7 m.
  s16: GRIFFE2,
  griffe2t: GRIFFE2,
  griffe2: { ...GRIFFE2, ...CINQ },
  griffe2rc: GRIFFE2_RC,
  griffe2sw: GRIFFE2_BREAK,
  griffe2cc: GRIFFE2_DECOUVRABLE,
  gti7: {
    ...TARN7,
    pli: 0.014, sansPoignee: true, basPorte: 0.275,
    profil: [[0, 0.668], [0.055, 0.702, 0.04], [0.17, 0.738, 0.08], [0.37, 0.812, 0.16], [0.57, 0.872, 0.2], [0.82, 0.926, 0.2], [1.20, 0.978, 0.05], [2.02, 1.405, 0.22], [2.60, 1.44, 0.4], [3.45, 1.412, 0.3], [3.92, 1.352, 0.05], [4.17, 0.985, 0.04], [4.27, 0.90]],
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, restylee = /^gti7_2(45|90)/.test(o.ca.m.id), piste = /^gti7_2(65|90)/.test(o.ca.m.id), FILET = filet(o.ca.m.id);
      // Calandre fine en nid d'abeille, optiques effilées qui tournent sur l'aile, filet rouge continu de l'une à l'autre.
      zone(-1, { face: [[-0.1, 0.632], [0.44, 0.632], [0.44, 0.706], [-0.1, 0.712]] }, M.PLASTIQUE, NOIR);
      const phare: Pt[] = [[0.40, 0.632], [0.52, 0.606], [0.72, 0.604], [1.0, 0.640], [1.0, 0.79], [0.80, 0.770], [0.50, 0.714], [0.40, 0.706]], cote: Pt[] = [[-0.1, 0.5], [0.30, 0.5], [0.36, 0.60], [0.47, 0.715], [0.455, 0.765], [-0.1, 0.80]];
      zone(-1, { face: phare, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.44, 0.668], [0.592, 0.668], [0.632, 0.724], [0.52, 0.710]], cote }, M.PHARE, 0x98a2ae);
      zone(-1, { face: [[0.662, 0.668], [0.810, 0.668], [0.852, 0.759], [0.706, 0.741]], cote }, M.PHARE, 0x98a2ae);
      rond(-1, 0.535, 0.697, 0.026, 0.022, M.PHARE, BLANC); rond(-1, 0.735, 0.706, 0.030, 0.025, M.PHARE, BLANC);
      if (restylee) { // Optiques à diodes : deux crochets de jour ouverts vers le haut au lieu des lames obliques
        trait(-1, [[0.455, 0.660], [0.612, 0.660], [0.646, 0.728]], 0.011, M.PHARE, BLANC, cote); trait(-1, [[0.675, 0.660], [0.842, 0.660], [0.874, 0.762]], 0.011, M.PHARE, BLANC, cote);
      } else { trait(-1, [[0.60, 0.678], [0.655, 0.742]], 0.012, M.PHARE, BLANC, cote); trait(-1, [[0.815, 0.678], [0.870, 0.785]], 0.012, M.PHARE, BLANC, cote); }
      trait(-1, [[-0.1, 0.652], [0.44, 0.652], [1.0, 0.655]], 0.014, M.LAQUE, FILET, [[-0.1, 0.5], [0.25, 0.5], [0.25, 0.8], [-0.1, 0.8]]);
      // Bouclier : prise basse trapézoïdale, trois lames de chaque côté, lame noire en bas.
      zone(-1, { face: [[-0.1, 0.285], [0.42, 0.285], [0.50, 0.425], [-0.1, 0.425]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.315, 0.350, 0.385]) trait(-1, [[-0.1, y], [0.47, y]], 0.006, M.PLASTIQUE, 0x33373e);
      zone(-1, { face: [[0.74, 0.27], [1.0, 0.27], [1.0, 0.445], [0.77, 0.445]], cote: [[-0.1, 0.2], [0.29, 0.2], [0.33, 0.5], [-0.1, 0.5]] }, M.PLASTIQUE, NOIR);
      for (const [i, y] of [0.290, 0.350, 0.410].entries()) zone(-1, { face: [[0.51 + i * 0.012, y - 0.006], [0.80, y - 0.016], [0.80, y + 0.018], [0.51 + i * 0.012, y + 0.008]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.225], [0.86, 0.225], [0.90, 0.252], [-0.1, 0.252]] }, M.LAQUE, NOIR);
      zone(-1, { face: [[0.82, 0.628], [1.0, 0.628], [1.0, 0.644], [0.82, 0.644]], cote: [[-0.1, 0.5], [0.24, 0.5], [0.24, 0.8], [-0.1, 0.8]] }, M.CLIGNO, 0);
      cr.plaque(-1, 0.505, 0.26, 0.056, P.PC_AV);
      // Feux arrière en deux parties qui tournent sur l'aile, éclairage en double L, barre claire.
      const feu: Pt[] = [[0.32, 0.925], [0.40, 0.875], [0.54, 0.842], [1.0, 0.838], [1.0, 1.02], [0.74, 1.008], [0.36, 0.972], [0.325, 0.95]], cf: Pt[] = [[-0.1, 0.80], [0.20, 0.832], [0.325, 0.844], [0.352, 0.862], [0.350, 0.890], [0.322, 0.985], [0.295, 1.005], [0.15, 1.02], [-0.1, 1.02]];
      zone(1, { face: feu, cote: cf }, M.FEU, GRENAT);
      zone(1, { face: [[0.40, 0.925], [0.60, 0.925], [0.60, 0.985], [0.47, 0.975], [0.40, 0.955]], cote: cf }, M.FEU, ROUGE);
      zone(1, { face: [[0.63, 0.927], [1.0, 0.927], [1.0, 0.987], [0.63, 0.987]], cote: cf }, M.FEU, ROUGE);
      // Restylée : le guide de lumière remonte le long du bord et dessine un crochet dans chaque bloc
      trait(1, restylee ? [[0.41, 0.939], [0.59, 0.939], [0.59, 0.978]] : [[0.41, 0.939], [0.59, 0.939]], 0.014, M.FEU, VIF); trait(1, restylee ? [[0.65, 0.983], [0.65, 0.939], [0.84, 0.939]] : [[0.64, 0.939], [0.84, 0.939]], 0.014, M.FEU, VIF, cf);
      if (restylee) zone(1, { face: [[0.45, 0.861], [0.84, 0.854], [0.84, 0.891], [0.45, 0.893]], cote: cf }, M.FEU, ROUGE);
      else { zone(1, { face: [[0.45, 0.861], [0.58, 0.858], [0.58, 0.891], [0.45, 0.893]], cote: cf }, M.FEU, ROUGE); zone(1, { face: [[0.62, 0.857], [0.84, 0.853], [0.84, 0.891], [0.62, 0.891]], cote: cf }, M.FEU, ROUGE); }
      zone(1, { face: [[0.52, 0.355], [0.84, 0.375], [0.84, 0.402], [0.56, 0.380]] }, M.FEU, 0x9a1018);
      zone(1, { face: [[-0.1, 0.1], [0.78, 0.1], [0.70, 0.315], [-0.1, 0.315]] }, M.PLASTIQUE, GRIS_NOIR);
      // Joint du hayon, filet rouge d'aile.
      trait(1, [[-0.1, 0.685], [0.56, 0.685], [0.600, 0.840]], 0.008, M.PLASTIQUE, NOIR);
      zone(1, { face: [[0.645, 0.862], [0.735, 0.862], [0.735, 0.882], [0.645, 0.882]], cote: cf }, M.CLIGNO, 0);
      cr.plaque(1, 0.50, 0.26, 0.056, P.PC_AR);
      // Poignées de la teinte de caisse sur leur cuvette, bas de caisse noir d'une arche à l'autre.
      for (const d of [2.20, 3.06]) {
        flanc(-1, [[d - 0.085, 0.842], [d - 0.05, 0.822], [d + 0.05, 0.822], [d + 0.085, 0.842], [d + 0.05, 0.866], [d - 0.05, 0.866]], M.PEINTURE, new THREE.Color(o.ca.couleur).multiplyScalar(0.45).getHex());
        flanc(-1, [[d - 0.098, 0.838], [d + 0.098, 0.842], [d + 0.094, 0.860], [d - 0.094, 0.856]], M.PEINTURE, o.ca.couleur);
      }
      flanc(-1, [[1.22, 0.02], [3.18, 0.02], [3.18, 0.205], [1.22, 0.205]], M.LAQUE, GRIS_NOIR);
      // Séries de piste : bande noire en bas de portes, bouclier avant cerné de noir.
      if (piste) { flanc(-1, [[1.24, 0.300], [3.14, 0.300], [3.02, 0.385], [1.24, 0.345]], M.LAQUE, NOIR); trait(-1, [[0.49, 0.262], [0.72, 0.262], [0.78, 0.462], [0.96, 0.470]], 0.016, M.LAQUE, NOIR); }
      flanc(-1, [[1.24, 0.742], [1.40, 0.750], [1.27, 0.764]], M.CHROME, CHROME); flanc(-1, [[1.255, 0.748], [1.34, 0.752], [1.27, 0.759]], M.LAQUE, FILET);
    },
    pieces: (o) => {
      if (/^gti7_2(65|90)/.test(o.ca.m.id)) o.visiere(3.77, 4.09, -0.040, 0.036, -0.02, M.LAQUE, NOIR);
      else o.visiere(3.79, 3.985, -0.045, 0.03, -0.02, M.PEINTURE, o.ca.couleur);
      o.sortie(0.56, 0.275, 0.040);
    },
  },
  tarn7: {
    ...TARN7,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      // Calandre à deux barrettes chromées, optiques à fond clair, bouclier peint avec une simple prise basse.
      zone(-1, { face: [[-0.1, 0.632], [0.44, 0.632], [0.44, 0.716], [-0.1, 0.728]] }, M.LAQUE, NOIR);
      for (const y of [0.652, 0.700]) trait(-1, [[-0.1, y], [0.44, y], [0.62, y]], 0.008, M.CHROME, CHROME, [[-0.1, 0.5], [0.25, 0.5], [0.25, 0.8], [-0.1, 0.8]]);
      const phare: Pt[] = [[0.40, 0.632], [0.52, 0.606], [0.72, 0.604], [1.0, 0.640], [1.0, 0.83], [0.80, 0.800], [0.50, 0.728], [0.40, 0.712]], cote: Pt[] = [[-0.1, 0.5], [0.22, 0.5], [0.29, 0.64], [0.385, 0.785], [0.37, 0.825], [-0.1, 0.825]];
      zone(-1, { face: phare, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.45, 0.668], [0.86, 0.668], [0.90, 0.772], [0.55, 0.730]], cote }, M.PHARE, 0x98a2ae);
      rond(-1, 0.64, 0.702, 0.036, 0.028, M.PHARE, BLANC);
      zone(-1, { face: [[-0.1, 0.285], [0.46, 0.285], [0.52, 0.390], [-0.1, 0.390]] }, M.PLASTIQUE, NOIR);
      trait(-1, [[-0.1, 0.338], [0.49, 0.338]], 0.006, M.PLASTIQUE, 0x33373e);
      rond(-1, 0.68, 0.335, 0.030, 0.022, M.PHARE, 0x98a2ae);
      zone(-1, { face: [[-0.1, 0.225], [0.86, 0.225], [0.90, 0.252], [-0.1, 0.252]] }, M.PLASTIQUE, GRIS_NOIR);
      zone(-1, { face: [[0.82, 0.628], [1.0, 0.628], [1.0, 0.644], [0.82, 0.644]], cote: [[-0.1, 0.5], [0.24, 0.5], [0.24, 0.8], [-0.1, 0.8]] }, M.CLIGNO, 0);
      cr.plaque(-1, 0.505, 0.26, 0.056, P.PC_AV);
      const feu: Pt[] = [[0.32, 0.925], [0.40, 0.875], [0.54, 0.842], [1.0, 0.838], [1.0, 1.02], [0.74, 1.008], [0.36, 0.972], [0.325, 0.95]], cf: Pt[] = [[-0.1, 0.78], [0.26, 0.834], [0.312, 0.846], [0.330, 0.864], [0.326, 0.890], [0.26, 1.005], [0.15, 1.02], [-0.1, 1.02]];
      zone(1, { face: feu, cote: cf }, M.FEU, GRENAT);
      zone(1, { face: [[0.40, 0.925], [0.60, 0.925], [0.60, 0.985], [0.47, 0.975], [0.40, 0.955]], cote: cf }, M.FEU, ROUGE);
      zone(1, { face: [[0.63, 0.927], [1.0, 0.927], [1.0, 0.987], [0.63, 0.987]], cote: cf }, M.FEU, ROUGE);
      zone(1, { face: [[0.45, 0.861], [0.84, 0.855], [0.84, 0.891], [0.45, 0.893]], cote: cf }, M.FEU, ROUGE);
      trait(1, [[-0.1, 0.685], [0.56, 0.685], [0.600, 0.840]], 0.008, M.PLASTIQUE, NOIR);
      zone(1, { face: [[0.645, 0.862], [0.735, 0.862], [0.735, 0.882], [0.645, 0.882]], cote: cf }, M.CLIGNO, 0);
      cr.plaque(1, 0.50, 0.26, 0.056, P.PC_AR);
      zone(1, { face: [[-0.1, 0.1], [0.78, 0.1], [0.72, 0.285], [-0.1, 0.285]] }, M.PLASTIQUE, GRIS_NOIR);
    },
    pieces: (o) => {
      o.visiere(3.84, 4.00, -0.040, 0.02, -0.02, M.PEINTURE, o.ca.couleur);
      if (o.ca.m.id === "tarn7_elec") o.trait(-1, [[-0.1, 0.652], [0.44, 0.652], [1.0, 0.655]], 0.012, M.LAQUE, 0x2f7bff, [[-0.1, 0.5], [0.25, 0.5], [0.25, 0.8], [-0.1, 0.8]]);
      else o.sortie(0.50, 0.235, 0.028);
    },
  },
  tarn7x: {
    ...TARN7,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      // Calandre à double barrette bleutée, grandes ouïes latérales barrées d'aluminium, lame peinte.
      zone(-1, { face: [[-0.1, 0.632], [0.44, 0.632], [0.44, 0.716], [-0.1, 0.728]] }, M.LAQUE, NOIR);
      for (const y of [0.650, 0.698]) trait(-1, [[-0.1, y], [0.44, y], [0.62, y]], 0.010, M.CHROME, 0xb9c4d4, [[-0.1, 0.5], [0.25, 0.5], [0.25, 0.8], [-0.1, 0.8]]);
      const phare: Pt[] = [[0.40, 0.632], [0.52, 0.606], [0.72, 0.604], [1.0, 0.640], [1.0, 0.83], [0.80, 0.800], [0.50, 0.728], [0.40, 0.712]], cote: Pt[] = [[-0.1, 0.5], [0.22, 0.5], [0.29, 0.64], [0.385, 0.785], [0.37, 0.825], [-0.1, 0.825]];
      zone(-1, { face: phare, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.425, 0.644], [0.595, 0.635], [0.660, 0.758], [0.508, 0.728]], cote }, M.PHARE, 0x98a2ae);
      zone(-1, { face: [[0.652, 0.626], [0.875, 0.635], [0.910, 0.801], [0.725, 0.778]], cote }, M.PHARE, 0x98a2ae);
      rond(-1, 0.535, 0.697, 0.026, 0.022, M.PHARE, BLANC, 14, cote); rond(-1, 0.735, 0.706, 0.030, 0.025, M.PHARE, BLANC, 14, cote);
      trait(-1, [[-0.1, 0.675], [0.44, 0.675], [0.62, 0.670]], 0.010, M.LAQUE, 0x2f7bff, [[-0.1, 0.5], [0.25, 0.5], [0.25, 0.8], [-0.1, 0.8]]);
      zone(-1, { face: [[-0.1, 0.285], [0.40, 0.285], [0.44, 0.420], [-0.1, 0.420]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[0.50, 0.255], [1.0, 0.255], [1.0, 0.455], [0.60, 0.455]], cote: [[-0.1, 0.2], [0.29, 0.2], [0.33, 0.52], [-0.1, 0.52]] }, M.PLASTIQUE, NOIR);
      trait(-1, [[0.56, 0.340], [0.96, 0.350]], 0.018, M.CHROME, CHROME);
      zone(-1, { face: [[-0.1, 0.205], [0.90, 0.205], [0.94, 0.248], [-0.1, 0.248]] }, M.LAQUE, 0xb4bcc8);
      zone(-1, { face: [[0.82, 0.628], [1.0, 0.628], [1.0, 0.644], [0.82, 0.644]], cote: [[-0.1, 0.5], [0.24, 0.5], [0.24, 0.8], [-0.1, 0.8]] }, M.CLIGNO, 0);
      cr.plaque(-1, 0.505, 0.26, 0.056, P.PC_AV);
      const feu: Pt[] = [[0.32, 0.925], [0.40, 0.875], [0.54, 0.842], [1.0, 0.838], [1.0, 1.02], [0.74, 1.008], [0.36, 0.972], [0.325, 0.95]], cf: Pt[] = [[-0.1, 0.78], [0.26, 0.834], [0.312, 0.846], [0.330, 0.864], [0.326, 0.890], [0.26, 1.005], [0.15, 1.02], [-0.1, 1.02]];
      zone(1, { face: feu, cote: cf }, M.FEU, GRENAT);
      zone(1, { face: [[0.40, 0.925], [0.60, 0.925], [0.60, 0.985], [0.47, 0.975], [0.40, 0.955]], cote: cf }, M.FEU, ROUGE);
      zone(1, { face: [[0.63, 0.927], [1.0, 0.927], [1.0, 0.987], [0.63, 0.987]], cote: cf }, M.FEU, ROUGE);
      zone(1, { face: [[0.45, 0.861], [0.84, 0.855], [0.84, 0.891], [0.45, 0.893]], cote: cf }, M.FEU, ROUGE);
      trait(1, [[-0.1, 0.685], [0.56, 0.685], [0.600, 0.840]], 0.008, M.PLASTIQUE, NOIR);
      zone(1, { face: [[0.645, 0.862], [0.735, 0.862], [0.735, 0.882], [0.645, 0.882]], cote: cf }, M.CLIGNO, 0);
      cr.plaque(1, 0.50, 0.26, 0.056, P.PC_AR);
      // Diffuseur noir à lamelles.
      zone(1, { face: [[-0.1, 0.1], [0.86, 0.1], [0.80, 0.345], [-0.1, 0.345]] }, M.PLASTIQUE, 0x0a0b0d);
      for (const x of [0.10, 0.22]) trait(1, [[x, 0.16], [x, 0.30]], 0.008, M.PLASTIQUE, 0x33373e);
      flanc(-1, [[1.24, 0.742], [1.40, 0.750], [1.27, 0.764]], M.CHROME, CHROME);
    },
    pieces: (o) => {
      o.visiere(3.82, 4.09, -0.045, 0.035, -0.02, M.PEINTURE, o.ca.couleur);
      o.sortie(0.62, 0.265, 0.040); o.sortie(0.51, 0.265, 0.040);
    },
  },
  gti: {
    lunette: { face: [[-0.1, 1.010], [0.585, 1.010], [0.60, 1.035], [0.545, 1.340], [-0.1, 1.350]] },
    pli: 0.014,
    // Même coque que la VII, nez plus bas, optiques étirées sur l'aile, large bouche noire coupée de deux ailettes.
    profil: [[0, 0.655], [0.055, 0.735, 0.04], [0.18, 0.806, 0.10], [0.44, 0.872, 0.2], [0.80, 0.930, 0.2], [1.21, 0.975, 0.05], [2.03, 1.422, 0.22], [2.60, 1.46, 0.4], [3.45, 1.430, 0.3], [3.94, 1.365, 0.05], [4.19, 0.99, 0.04], [4.29, 0.90]],
    vitres: [[1.34, 0.910], [2.03, 1.355], [2.36, 1.390], [3.05, 1.385], [3.44, 1.340], [3.61, 1.10], [3.62, 1.06], [3.56, 1.000], [2.4, 0.952]],
    montants: [[2.42, 2.36], [3.28, 3.17]],
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, caisse = o.ca.couleur;
      // Fente de calandre et trait de lumière d'une optique à l'autre.
      zone(-1, { face: [[-0.1, 0.640], [0.44, 0.640], [0.44, 0.682], [-0.1, 0.692]] }, M.LAQUE, NOIR);
      trait(-1, [[-0.1, 0.672], [0.44, 0.668]], 0.010, M.PHARE, BLANC); trait(-1, [[-0.1, 0.656], [0.40, 0.655]], 0.008, M.CHROME, 0x3d7bd8);
      const cote: Pt[] = [[-0.1, 0.57], [0.14, 0.605], [0.27, 0.632], [0.35, 0.664], [0.44, 0.722], [0.51, 0.782], [0.49, 0.802], [0.25, 0.785], [-0.1, 0.73]];
      zone(-1, { face: [[0.37, 0.652], [0.50, 0.640], [0.70, 0.622], [1.0, 0.620], [1.0, 0.82], [0.80, 0.80], [0.67, 0.762], [0.50, 0.715], [0.37, 0.692]], cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.47, 0.656], [0.61, 0.645], [0.655, 0.735], [0.51, 0.704]], cote }, M.PHARE, 0x98a2ae);
      zone(-1, { face: [[0.68, 0.640], [0.81, 0.645], [0.85, 0.755], [0.725, 0.745]], cote }, M.PHARE, 0x98a2ae);
      rond(-1, 0.560, 0.686, 0.032, 0.024, M.PHARE, BLANC, 18, cote); rond(-1, 0.765, 0.696, 0.036, 0.029, M.PHARE, BLANC, 18, cote);
      trait(-1, [[0.45, 0.652], [0.70, 0.632], [1.0, 0.634]], 0.011, M.PHARE, BLANC, cote);
      // Bouche pleine largeur, retour noir sur le coin, ailette couleur caisse.
      const large: Pt[] = [[-0.1, 0.2], [0.24, 0.2], [0.24, 0.6], [-0.1, 0.6]], coin: Pt[] = [[0.6, 0], [1.4, 0], [1.4, 1], [0.6, 1]];
      zone(-1, { face: [[-0.1, 0.225], [0.50, 0.225], [0.66, 0.335], [1.1, 0.400], [1.1, 0.505], [0.60, 0.485], [-0.1, 0.485]], cote: large }, M.LAQUE, NOIR);
      for (const y of [0.270, 0.320, 0.370, 0.420]) trait(-1, [[-0.1, y], [0.46, y]], 0.007, M.PLASTIQUE, 0x353a42);
      // Ailettes de coin couleur caisse, puis arête noire en C qui ferme la bouche sur l'aile.
      for (const y of [0.400, 0.443]) trait(-1, [[0.56, y - 0.012], [1.1, y + 0.018]], 0.009, M.LAQUE, 0x4a505a, [[-0.1, 0.2], [0.17, 0.2], [0.17, 0.6], [-0.1, 0.6]]);
      zone(-1, { face: coin, cote: [[0.15, 0.500], [0.28, 0.512], [0.385, 0.415], [0.315, 0.235], [0.265, 0.235], [0.325, 0.405], [0.250, 0.468], [0.15, 0.462]] }, M.LAQUE, NOIR);
      zone(-1, { cote: [[-0.1, 0.05], [0.50, 0.05], [0.50, 0.185], [-0.1, 0.190]] }, M.LAQUE, NOIR);
      zone(-1, { face: [[0.74, 0.622], [0.90, 0.640], [0.90, 0.656], [0.74, 0.638]], cote }, M.CLIGNO, 0);
      cr.plaque(-1, 0.535, 0.26, 0.056, P.PC_AV);
      // Feux en pointe : effilés vers le hayon et vers l'aile.
      const cf: Pt[] = [[-0.1, 0.765], [0.25, 0.790], [0.36, 0.840], [0.20, 1.005], [-0.1, 1.005]];
      zone(1, { face: [[0.31, 0.970], [0.36, 0.920], [0.50, 0.845], [1.1, 0.810], [1.1, 0.990], [0.36, 0.985]], cote: cf }, M.FEU, GRENAT);
      zone(1, { face: [[0.38, 0.925], [0.50, 0.880], [0.58, 0.875], [0.60, 0.970], [0.38, 0.970]], cote: cf }, M.FEU, ROUGE);
      zone(1, { face: [[0.63, 0.830], [1.1, 0.825], [1.1, 0.970], [0.63, 0.970]], cote: cf }, M.FEU, ROUGE);
      for (const y of [0.905, 0.915]) trait(1, [[0.42, y], [1.0, y]], 0.013, M.FEU, VIF, cf); trait(1, [[0.52, 0.881], [1.0, 0.863]], 0.013, M.FEU, VIF, cf);
      trait(1, [[-0.1, 0.665], [0.56, 0.665], [0.615, 0.850]], 0.008, M.PLASTIQUE, NOIR);
      zone(1, { face: [[0.54, 0.385], [0.84, 0.400], [0.84, 0.425], [0.56, 0.408]] }, M.FEU, 0x9a1018);
      // Diffuseur noir à lames, large lèvre supérieure.
      zone(1, { face: [[-0.1, 0.1], [0.80, 0.1], [0.74, 0.335], [-0.1, 0.355]] }, M.LAQUE, GRIS_NOIR);
      for (const x of [0.10, 0.24, 0.38]) zone(1, { face: [[x - 0.008, 0.1], [x + 0.008, 0.1], [x + 0.008, 0.30], [x - 0.008, 0.30]] }, M.LAQUE, 0x3a3f47);
      zone(1, { face: [[0.66, 0.838], [0.86, 0.838], [0.86, 0.856], [0.66, 0.856]], cote: cf }, M.CLIGNO, 0);
      cr.plaque(1, 0.475, 0.26, 0.056, P.PC_AR);
      flanc(-1, [[1.24, 0.765], [1.40, 0.772], [1.40, 0.795], [1.26, 0.788]], M.LAQUE, NOIR);
    },
    pieces: (o) => {
      o.visiere(3.86, 4.13, -0.030, 0.035, -0.02, M.LAQUE, NOIR);
      o.sortie(0.50, 0.265, 0.042, 0.03); o.sortie(0.605, 0.265, 0.042, 0.03);
    },
  },
  zephyr_r: {
    // Longue compacte à hayon fuyant : regard mince et horizontal, bouche large, trois sorties au centre, aileron sur équerres.
    profil: [[0, 0.690], [0.07, 0.765, 0.05], [0.30, 0.840, 0.15], [0.80, 0.930, 0.3], [1.30, 0.985, 0.3], [1.52, 1.000, 0.05], [2.36, 1.355, 0.2], [2.80, 1.40, 0.4], [3.45, 1.352, 0.3], [3.95, 1.205, 0.3], [4.28, 1.075, 0.08], [4.48, 1.030, 0.05], [4.55, 0.955]],
    ceinture: [[0, 0.68], [0.34, 0.835, 0.2], [0.92, 0.930, 0.3], [1.70, 0.945, 0.4], [2.90, 0.985, 0.4], [3.75, 1.030, 0.3], [4.55, 0.950]],
    vitres: [[1.66, 0.965], [2.36, 1.285], [2.55, 1.325], [2.95, 1.332], [3.35, 1.285], [3.70, 1.175], [3.96, 1.070], [3.92, 1.052], [3.60, 1.030], [2.60, 0.990]],
    montants: [[2.63, 2.57, 0.035], [3.46, 3.38, 0.022]],
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, gris = 0x3a3e45;
      // Calandre mince en nid d'abeille et optiques d'un seul trait, filet clair au-dessus.
      zone(-1, { face: [[-0.1, 0.515], [0.33, 0.522], [0.47, 0.590], [0.49, 0.690], [-0.1, 0.700]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.560, 0.607, 0.655]) trait(-1, [[-0.1, y], [0.46, y]], 0.007, M.LAQUE, gris);
      const cote: Pt[] = [[-0.1, 0.5], [0.12, 0.565], [0.42, 0.647], [0.505, 0.691], [0.585, 0.745], [0.54, 0.765], [0.17, 0.70], [-0.1, 0.70]], phare: Pt[] = [[0.46, 0.565], [0.59, 0.588], [0.87, 0.640], [1.1, 0.690], [1.1, 0.790], [0.88, 0.752], [0.58, 0.692], [0.46, 0.650]];
      zone(-1, { face: phare, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.56, 0.602], [0.85, 0.660], [0.87, 0.722], [0.58, 0.665]], cote }, M.PHARE, 0x7d8793); 
      zone(-1, { face: [[0.70, 0.618], [0.86, 0.652], [0.86, 0.664], [0.70, 0.630]], cote: cote }, M.CLIGNO, 0);
      rond(-1, 0.640, 0.648, 0.032, 0.024, M.PHARE, BLANC, 10, cote); rond(-1, 0.775, 0.676, 0.032, 0.024, M.PHARE, BLANC, 10, cote);
      trait(-1, [[0.50, 0.658], [0.80, 0.724], [1.1, 0.772]], 0.020, M.PHARE, BLANC, cote);
      zone(-1, { face: [[-0.1, 0.585], [0.035, 0.585], [0.040, 0.652], [-0.1, 0.652]] }, M.LAQUE, 0xb5121b);
      // Grande bouche basse, jambages noirs qui remontent sur les coins, lame.
      zone(-1, { face: [[-0.1, 0.190], [0.700, 0.190], [0.690, 0.300], [0.610, 0.455], [-0.1, 0.462]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.250, 0.325, 0.400]) trait(-1, [[-0.1, y], [0.60, y]], 0.007, M.LAQUE, gris);
      zone(-1, { face: [[0.68, 0.185], [1.1, 0.185], [1.1, 0.235], [0.68, 0.245]], cote: [[-0.1, 0.1], [0.40, 0.1], [0.40, 0.3], [-0.1, 0.3]] }, M.LAQUE, NOIR);
      zone(-1, { cote: [[0.22, 0.200], [0.30, 0.200], [0.345, 0.500], [0.300, 0.510]], face: [[0.6, 0.1], [1.1, 0.1], [1.1, 0.6], [0.6, 0.6]] }, M.LAQUE, NOIR);
      cr.plaque(-1, 0.395, 0.26, 0.056, P.PC_AV);
      zone(-1, { dessus: [[-0.1, 0.93], [0.26, 0.96], [0.24, 1.00], [-0.1, 0.985]] }, M.PLASTIQUE, NOIR);
      // Sortie d'air derrière la roue, bas de caisse noir.
      flanc(-1, [[1.325, 0.250], [1.365, 0.250], [1.345, 0.640], [1.300, 0.680]], M.PLASTIQUE, NOIR);
      zone(-1, { cote: [[1.30, 0.05], [3.28, 0.05], [3.28, 0.200], [1.30, 0.200]] }, M.LAQUE, GRIS_NOIR);
      // Feux en pointe reliés par un trait rouge sous le hayon, entailles noires aux coins.
      const cf: Pt[] = [[-0.1, 0.648], [0.30, 0.808], [0.52, 0.948], [0.36, 1.068], [-0.1, 1.068]];
      zone(1, { face: [[0.47, 0.888], [0.62, 0.833], [1.1, 0.838], [1.1, 1.003]], cote: cf }, M.FEU, 0x4c0a0e);
      zone(1, { face: [[-0.1, 0.963], [0.60, 0.960], [0.60, 1.003], [-0.1, 1.006]] }, M.FEU, 0x5a0a10); trait(1, [[-0.1, 0.984], [0.60, 0.984]], 0.020, M.FEU, ROUGE);
      zone(1, { face: [[0.55, 0.886], [0.74, 0.860], [0.76, 0.953], [0.57, 0.953]], cote: cf }, M.CHROME, 0xbfa9ab);
      trait(1, [[0.55, 0.978], [1.1, 0.980]], 0.020, M.FEU, VIF, cf); zone(1, { face: [[0.80, 0.863], [1.1, 0.863], [1.1, 0.968], [0.78, 0.968]], cote: cf }, M.FEU, ROUGE);
      zone(1, { cote: [[0.16, 0.330], [0.22, 0.330], [0.265, 0.590], [0.200, 0.600]], face: [[0.55, 0.2], [1.1, 0.2], [1.1, 0.7], [0.55, 0.7]] }, M.LAQUE, NOIR); zone(1, { cote: [[0.175, 0.345], [0.210, 0.345], [0.232, 0.450], [0.195, 0.450]], face: [[0.55, 0.2], [1.1, 0.2], [1.1, 0.7], [0.55, 0.7]] }, M.FEU, 0xa01018);
      zone(1, { face: [[-0.1, 0.1], [0.95, 0.1], [0.95, 0.215], [0.60, 0.250], [0.50, 0.345], [-0.1, 0.350]] }, M.LAQUE, GRIS_NOIR);
      zone(1, { face: [[0.6, 0.925], [0.70, 0.925], [0.70, 0.942], [0.6, 0.942]], cote: cf }, M.CLIGNO, 0);
      cr.plaque(1, 0.680, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => { o.aile(4.20, 4.46, 1.225, 0.78, 0.018, M.LAQUE, NOIR, [0.62], 1, 0.045); o.sortie(0, 0.255, 0.056, 0.05); o.sortie(0.135, 0.255, 0.046, 0.05); },
  },
  altair: {
    lunette: { face: [[-0.1, 1.050], [0.600, 1.050], [0.615, 1.075], [0.545, 1.290], [-0.1, 1.305]] },
    pli: 0.016,
    // Compacte bodybuildée : calandre noire hexagonale jusqu'aux optiques, prises de coin en nid d'abeille, gros ovales derrière.
    profil: [[0, 0.700], [0.045, 0.782, 0.04], [0.14, 0.848, 0.09], [0.38, 0.900, 0.2], [0.80, 0.950, 0.2], [1.27, 0.988, 0.05], [2.06, 1.385, 0.2], [2.60, 1.42, 0.4], [3.45, 1.386, 0.3], [3.90, 1.322, 0.05], [4.22, 1.010, 0.04], [4.40, 0.915]],
    ceinture: [[0, 0.68], [0.30, 0.840, 0.2], [0.90, 0.940, 0.3], [1.60, 0.945, 0.4], [2.70, 0.985, 0.4], [3.70, 1.035, 0.3], [4.40, 0.905]],
    vitres: [[1.42, 0.965], [2.08, 1.315], [2.40, 1.348], [3.00, 1.333], [3.38, 1.280], [3.60, 1.135], [3.625, 1.100], [3.56, 1.055], [2.40, 0.990]],
    montants: [[2.46, 2.40], [3.26, 3.14, 0.022]],
    visage: (o) => {
      const { zone, trait, rond, cr } = o, gris = 0x3a3e45;
      // Masque noir : hexagone large, quadrillage en losange, prolongé sous les optiques.
      zone(-1, { face: [[-0.1, 0.275], [0.40, 0.275], [0.56, 0.430], [0.66, 0.560], [0.66, 0.610], [0.50, 0.690], [-0.1, 0.705]] }, M.LAQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.300], [0.37, 0.300], [0.525, 0.480], [0.455, 0.665], [-0.1, 0.680]] }, M.PLASTIQUE, 0x0b0c0e);
      for (const y of [0.360, 0.610]) trait(-1, [[-0.1, y], [0.47, y]], 0.008, M.LAQUE, gris);
      // Nid d'abeille : lignes brisées décalées, posées devant la maille.
      for (let r = 0; r < 7; r++) for (let k = 0; k < 6; k++) {
        const x = k * 0.082 + (r % 2) * 0.041, y = 0.325 + r * 0.055, bord = y < 0.48 ? 0.37 + (y - 0.30) * 0.86 : 0.525 - (y - 0.48) * 0.38;
        if (x + 0.041 < bord) { cr.barre(-1, x, y + 0.012, x + 0.041, y - 0.012, 0.004, 0.003, M.LAQUE, gris); if (x > 0.03) cr.barre(-1, x - 0.041, y - 0.012, x, y + 0.012, 0.004, 0.003, M.LAQUE, gris); }
      }
      const cote: Pt[] = [[-0.1, 0.5], [0.34, 0.60], [0.56, 0.80], [0.52, 0.83], [-0.1, 0.83]], phare: Pt[] = [[0.50, 0.660], [0.70, 0.600], [1.1, 0.610], [1.1, 0.800], [0.52, 0.715]];
      zone(-1, { face: phare, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.57, 0.665], [0.72, 0.630], [0.74, 0.725], [0.58, 0.700]], cote }, M.PHARE, 0x8d98a4); zone(-1, { face: [[0.62, 0.612], [0.76, 0.612], [0.76, 0.626], [0.62, 0.626]], cote: cote }, M.CLIGNO, 0);
      rond(-1, 0.660, 0.680, 0.024, 0.020, M.PHARE, BLANC, 10, cote);
      trait(-1, [[0.53, 0.716], [1.1, 0.788]], 0.011, M.PHARE, BLANC, cote);
      for (const x of [0.770, 0.805, 0.840]) zone(-1, { face: [[x, 0.625], [x + 0.020, 0.625], [x + 0.034, 0.735], [x + 0.014, 0.735]], cote }, M.PHARE, BLANC);
      // Prises de coin à cinq pans, montant de tôle entre elles et la calandre.
      const coin: Pt[] = [[-0.1, 0.2], [0.36, 0.2], [0.40, 0.55], [-0.1, 0.55]];
      zone(-1, { face: [[0.565, 0.300], [0.80, 0.262], [1.1, 0.262], [1.1, 0.515], [0.67, 0.505]], cote: coin }, M.LAQUE, NOIR);
      for (const y of [0.345, 0.420]) trait(-1, [[0.63, y], [1.1, y]], 0.009, M.LAQUE, gris, coin);
      zone(-1, { face: [[-0.1, 0.1], [0.93, 0.1], [0.93, 0.180], [-0.1, 0.180]] }, M.LAQUE, GRIS_NOIR);
      cr.plaque(-1, 0.475, 0.26, 0.056, P.PC_AV);
      zone(-1, { cote: [[1.28, 0.05], [3.16, 0.05], [3.16, 0.190], [1.28, 0.190]] }, M.LAQUE, GRIS_NOIR);
      zone(-1, { cote: [[1.265, 0.300], [1.300, 0.300], [1.300, 0.700], [1.250, 0.730]], face: [[0.45, 0], [1.4, 0], [1.4, 2], [0.45, 2]] }, M.PLASTIQUE, NOIR);
      // Feux en coin effilés vers la plaque, bandeau en nid d'abeille, diffuseur noir.
      const cf: Pt[] = [[-0.1, 0.7], [0.24, 0.74], [0.40, 0.90], [0.30, 1.0], [-0.1, 1.0]];
      zone(1, { face: [[0.36, 0.890], [0.56, 0.810], [1.1, 0.775], [1.1, 0.950], [0.40, 0.925]], cote: cf }, M.FEU, 0x4c0a0e);
      zone(1, { face: [[0.62, 0.812], [1.1, 0.800], [1.1, 0.905], [0.60, 0.880]], cote: cf }, M.FEU, ROUGE); trait(1, [[0.40, 0.905], [0.62, 0.903], [1.1, 0.925]], 0.013, M.FEU, VIF, cf);
      for (const x of [0.655, 0.715, 0.775]) zone(1, { face: [[x, 0.815], [x + 0.022, 0.815], [x + 0.040, 0.885], [x + 0.018, 0.885]], cote: cf }, M.FEU, VIF);
      zone(1, { face: [[-0.1, 0.470], [0.52, 0.470], [0.62, 0.370], [1.1, 0.370], [1.1, 0.530], [-0.1, 0.545]], cote: [[-0.1, 0.2], [0.32, 0.2], [0.32, 0.7], [-0.1, 0.7]] }, M.PLASTIQUE, NOIR);
      trait(1, [[-0.1, 0.508], [1.1, 0.500]], 0.008, M.LAQUE, gris, [[-0.1, 0.2], [0.31, 0.2], [0.31, 0.7], [-0.1, 0.7]]); trait(1, [[0.52, 0.545], [1.1, 0.540]], 0.018, M.FEU, 0xa01018, [[-0.1, 0.2], [0.26, 0.2], [0.26, 0.7], [-0.1, 0.7]]);
      zone(1, { face: [[-0.1, 0.1], [0.90, 0.1], [0.90, 0.195], [0.74, 0.330], [-0.1, 0.345]] }, M.LAQUE, GRIS_NOIR);
      zone(1, { face: [[0.46, 0.872], [0.58, 0.845], [0.58, 0.875], [0.47, 0.888]], cote: cf }, M.CLIGNO, 0);
      cr.plaque(1, 0.725, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => { o.visiere(3.82, 4.05, -0.028, 0.032, -0.02, M.PEINTURE, o.ca.couleur); o.sortie(0.56, 0.262, 0.052, 0.04, 1.7); },
  },
};

/** Breaks : le visage de la cinq portes, la caisse allongée. */
for (const [id, base, sorties] of [["tarn7sw", "tarn7", [0.50]], ["tarn7xsw", "tarn7x", [0.62, 0.51]]] as const) COMPACTES[id] = {
  ...COMPACTES[base], ...TARN7_BREAK,
  pieces: (o) => {
    o.visiere(4.17, 4.36, -0.040, 0.02, -0.02, M.PEINTURE, o.ca.couleur);
    for (const x of sorties) o.sortie(x, sorties.length > 1 ? 0.265 : 0.235, sorties.length > 1 ? 0.040 : 0.028);
  },
};
