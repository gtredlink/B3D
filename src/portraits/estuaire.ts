// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Portraits Pontvallier : la compacte Estuaire en deux générations (deux phases pour la deuxième, breaks, versions sportives)
 * et le coupé Arceau à pavillon à double bosse.
 */
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { COURANTES } from "./courantes.ts";
import { BLANC, CHROME, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

const ORANGE = 0xe8780e, SATIN = 0xb9c0c8, BRILLANT = 0x0d0e11, ALU_ARC = 0xc9ced5, ROUGE_SPORT = 0xc4161c;
const R = (a0: number, a1: number, b0: number, b1: number): Pt[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
const BASE2 = COURANTES.estuaire;

/** Ce qu'une version ajoute au visage de série. */
interface Kit { ph2?: boolean; /** Finition haute : entourages chromés, bas de caisse peints. */ gt?: boolean; /** 250 : liseré rouge ; 270 : lame, diffuseur, deux grosses sorties. */ sport?: "250" | "270" }
const KITS: Record<string, Kit> = {
  estu2_12a: { ph2: true }, estu2_15d: { ph2: true }, estu2_sw: { ph2: true },
  estu2_thp: { gt: true }, estu2_gtd: { ph2: true, gt: true },
  estu2_s250: { sport: "250" }, estu2_s270: { sport: "270" }, estu2_s263: { ph2: true, sport: "270" },
};
const kitDe = (o: Outils): Kit => KITS[o.ca.m.id] ?? {};

/** Phase 2 : calandre plus large d'un seul tenant, optiques à deux modules, prises d'air verticales. */
function avantPhase2(o: Outils) {
  const { zone, trait, rond, cr } = o;
  const cote: Pt[] = [[-0.1, 0.56], [0.24, 0.590], [0.56, 0.735], [0.48, 0.785], [-0.1, 0.78]];
  zone(-1, { face: [[-0.1, 0.500], [0.34, 0.510], [0.48, 0.640], [0.44, 0.725], [-0.1, 0.735]] }, M.CHROME, CHROME);
  zone(-1, { face: [[-0.1, 0.518], [0.33, 0.527], [0.455, 0.640], [0.42, 0.708], [-0.1, 0.716]] }, M.PLASTIQUE, NOIR);
  for (const y of [0.560, 0.600, 0.640, 0.680]) for (let x = 0.07; x < 0.36; x += 0.072) trait(-1, [[x, y], [x + 0.030, y]], 0.012, M.CHROME, 0x8d97a2);
  zone(-1, { face: [[0.47, 0.625], [0.60, 0.585], [1.0, 0.615], [1.0, 0.810], [0.66, 0.750], [0.47, 0.688]], cote }, M.LAQUE, BRILLANT);
  zone(-1, { face: [[0.50, 0.640], [0.62, 0.606], [0.86, 0.630], [0.86, 0.735], [0.68, 0.720], [0.51, 0.678]], cote }, M.CHROME, 0x9aa3ad);
  rond(-1, 0.600, 0.655, 0.043, 0.028, M.PHARE, BLANC, 10, cote); rond(-1, 0.725, 0.678, 0.050, 0.033, M.PHARE, BLANC, 10, cote);
  trait(-1, [[0.49, 0.695], [0.66, 0.745], [0.90, 0.776]], 0.016, M.PHARE, BLANC, cote);
  zone(-1, { cote: [[0.372, 0.683], [0.460, 0.723], [0.438, 0.736], [0.372, 0.727]] }, M.CLIGNO, ORANGE);
  zone(-1, { face: [[-0.1, 0.225], [0.46, 0.240], [0.54, 0.330], [0.46, 0.400], [-0.1, 0.405]] }, M.PLASTIQUE, NOIR);
  const bas: Pt[] = R(-0.1, 0.40, 0.2, 0.5);
  zone(-1, { face: [[0.60, 0.250], [0.84, 0.280], [0.86, 0.450], [0.72, 0.430]], cote: bas }, M.LAQUE, BRILLANT);
  trait(-1, [[0.66, 0.285], [0.76, 0.420]], 0.022, M.CHROME, 0xdfe5ec, bas);
  zone(-1, { face: [[-0.1, 0.1], [0.88, 0.1], [0.90, 0.170], [-0.1, 0.170]] }, M.PLASTIQUE, GRIS_NOIR);
  cr.plaque(-1, 0.455, 0.26, 0.054, P.PC_AV); rond(-1, 0, 0.650, 0.038, 0.046, M.CHROME, CHROME, 12);
}
/** Arrière de la phase 2 : trois griffes pleine hauteur sur fond noir. */
function arrierePhase2(o: Outils) {
  const { zone, trait, rond, flanc, cr } = o;
  const cf: Pt[] = [[-0.1, 0.70], [0.24, 0.720], [0.44, 0.845], [0.38, 0.915], [-0.1, 0.915]];
  zone(1, { face: [[0.38, 0.780], [0.54, 0.715], [1.0, 0.705], [1.0, 0.940], [0.60, 0.910], [0.42, 0.875]], cote: cf }, M.LAQUE, BRILLANT);
  for (const x of [0.47, 0.57, 0.67]) zone(1, { face: [[x, 0.735], [x + 0.062, 0.732], [x + 0.090, 0.890], [x + 0.028, 0.890]], cote: cf }, M.FEU, VIF);
  zone(1, { cote: [[0.26, 0.760], [0.36, 0.825], [0.34, 0.865], [0.26, 0.855]] }, M.CLIGNO, 0xc2540e); rond(1, 0, 0.830, 0.038, 0.046, M.CHROME, CHROME, 12);
  trait(1, [[-0.1, 0.610], [0.54, 0.615], [0.62, 0.725]], 0.006, M.PLASTIQUE, NOIR);
  cr.plaque(1, 0.690, 0.26, 0.056, P.PC_AR);
  zone(1, { face: [[-0.1, 0.1], [0.88, 0.1], [0.82, 0.300], [-0.1, 0.320]] }, M.PLASTIQUE, GRIS_NOIR); zone(1, { face: R(0.60, 0.80, 0.350, 0.375) }, M.FEU, 0x9a1018);
  flanc(-1, [[1.26, 0.05], [3.12, 0.05], [3.12, 0.190], [1.26, 0.185]], M.PLASTIQUE, GRIS_NOIR);
}
/** Habillage des versions hautes et sportives, par-dessus le visage. */
function habiller(o: Outils, k: Kit) {
  const { zone, trait } = o;
  if (k.gt) trait(-1, [[-0.1, 0.205], [0.62, 0.215], [0.78, 0.250]], 0.018, M.CHROME, SATIN, R(-0.1, 0.30, 0.15, 0.3));
  if (!k.sport) return;
  // Bouche basse agrandie, cernée de rouge : la signature des deux sportives.
  zone(-1, { face: [[-0.1, 0.190], [0.52, 0.210], [0.66, 0.330], [0.56, 0.425], [-0.1, 0.430]] }, M.PLASTIQUE, NOIR);
  trait(-1, [[-0.1, 0.205], [0.50, 0.222], [0.64, 0.330]], 0.015, M.LAQUE, ROUGE_SPORT, R(-0.1, 0.40, 0.15, 0.45));
  trait(-1, [[-0.1, k.ph2 ? 0.727 : 0.574], [0.36, k.ph2 ? 0.718 : 0.576]], 0.010, M.LAQUE, ROUGE_SPORT);
  for (const y of [0.265, 0.310, 0.355]) trait(-1, [[-0.1, y], [0.48, y]], 0.007, M.CHROME, 0x596069, R(-0.1, 0.40, 0.15, 0.45));
  zone(1, { face: [[-0.1, 0.1], [0.90, 0.1], [0.86, 0.340], [-0.1, 0.360]] }, M.LAQUE, BRILLANT);
  if (k.sport === "270") {
    zone(-1, { face: [[-0.1, 0.1], [0.92, 0.1], [0.92, 0.185], [-0.1, 0.165]] }, M.LAQUE, BRILLANT);
    for (const x of [0.16, 0.36]) trait(1, [[x, 0.150], [x, 0.315]], 0.016, M.PLASTIQUE, GRIS_NOIR, R(-0.1, 0.35, 0.1, 0.4));
  }
}
/** Bas de caisse peint en noir et relevé de rouge, sorties, becquet. */
function piecesSport(o: Outils, k: Kit, d0: number, d1: number) {
  o.visiere(d0, d1, -0.016, k.sport ? 0.036 : 0.030, -0.02, k.sport ? M.LAQUE : M.PEINTURE, k.sport ? BRILLANT : o.ca.couleur);
  if (k.sport === "270") o.sortie(0.53, 0.255, 0.052, 0.005, 1.55);
  else if (k.sport) o.sortie(0.55, 0.255, 0.046, 0.005, 1.35);
  else if (k.gt) o.sortie(0.55, 0.245, 0.034, 0.02, 1.4);
}
function visage2(o: Outils) {
  const k = kitDe(o);
  if (k.ph2) { avantPhase2(o); arrierePhase2(o); } else BASE2.visage!(o);
  habiller(o, k);
  if (k.sport || k.gt) o.flanc(-1, [[1.28, 0.150], [3.10, 0.150], [3.10, 0.225], [1.28, 0.220]], M.LAQUE, BRILLANT);
  if (k.sport === "270") o.flanc(-1, [[1.30, 0.226], [3.08, 0.231], [3.08, 0.243], [1.30, 0.238]], M.LAQUE, ROUGE_SPORT);
}
const ESTU2: Portrait = { ...BASE2, visage: visage2, pieces: (o) => piecesSport(o, kitDe(o), 3.55, 3.78) };
const ESTU2SW: Portrait = {
  ...ESTU2,
  profil: [[0, 0.540], [0.05, 0.660, 0.03], [0.20, 0.745, 0.09], [0.65, 0.860, 0.25], [1.28, 0.965, 0.05], [2.02, 1.345, 0.20], [2.55, 1.461, 0.40], [3.40, 1.455, 0.35], [4.05, 1.385, 0.10], [4.32, 1.290, 0.08], [4.50, 1.000, 0.06], [4.585, 0.720]],
  vitres: [[1.40, 0.930], [2.02, 1.262], [2.28, 1.338], [2.75, 1.362], [3.55, 1.345], [4.06, 1.280], [4.22, 1.180], [4.05, 1.060], [2.45, 0.955]],
  montants: [[2.47, 2.53, 0.044], [3.44, 3.49, 0.040]], porte: 2.46,
  pieces: (o) => piecesSport(o, kitDe(o), 4.06, 4.30),
};

/** Troisième génération : crocs de lumière, calandre sans entourage à écusson, trois griffes dans un bandeau noir. */
const ESTU3: Portrait = {
  archesPleines: true, pli: 0.014,
  creux: [[2.20, 0.52, 0.62, 0.12, 0.020], [3.55, 0.78, 0.30, 0.09, -0.010]],
  profil: [[0, 0.580], [0.05, 0.705, 0.03], [0.22, 0.790, 0.10], [0.75, 0.895, 0.28], [1.42, 0.990, 0.06], [2.22, 1.360, 0.22], [2.70, 1.441, 0.42], [3.20, 1.420, 0.35], [3.82, 1.325, 0.07], [4.17, 1.060, 0.06], [4.30, 0.940, 0.05], [4.367, 0.720]],
  vitres: [[1.57, 0.965], [2.20, 1.272], [2.46, 1.338], [2.85, 1.345], [3.28, 1.312], [3.56, 1.250], [3.70, 1.150], [3.52, 1.045], [2.55, 0.990]],
  montants: [[2.56, 2.62, 0.044], [3.28, 3.32, 0.020]], porte: 2.54, retro: [1, 0.24],
  visage: (o) => {
    const { zone, trait, rond, flanc, cr } = o;
    // Calandre large aux points clairs qui se resserrent vers l'écusson.
    zone(-1, { face: [[-0.1, 0.360], [0.30, 0.380], [0.52, 0.600], [0.46, 0.715], [-0.1, 0.735]] }, M.PLASTIQUE, NOIR);
    for (const y of [0.430, 0.480, 0.530, 0.580, 0.630, 0.680]) { const l = 0.24 + (y - 0.38) * 0.7; for (let x = 0.10; x < l; x += 0.080) trait(-1, [[x, y], [x + 0.032, y + 0.006]], 0.012, M.CHROME, 0x848d97); }
    zone(-1, { face: [[-0.1, 0.600], [0.062, 0.610], [0.068, 0.690], [-0.1, 0.720]] }, M.CHROME, CHROME);
    zone(-1, { face: [[-0.1, 0.616], [0.048, 0.624], [0.052, 0.682], [-0.1, 0.702]] }, M.LAQUE, BRILLANT);
    const cote: Pt[] = [[-0.1, 0.62], [0.22, 0.660], [0.56, 0.780], [0.46, 0.830], [-0.1, 0.82]];
    zone(-1, { face: [[0.47, 0.710], [0.62, 0.690], [1.0, 0.730], [1.0, 0.815], [0.60, 0.780], [0.48, 0.750]], cote }, M.LAQUE, BRILLANT);
    for (const x of [0.575, 0.665, 0.755]) rond(-1, x, 0.736 + (x - 0.575) * 0.12, 0.038, 0.019, M.PHARE, BLANC, 8, cote);
    trait(-1, [[0.52, 0.765], [0.70, 0.785], [0.90, 0.800]], 0.009, M.PHARE, BLANC, cote);
    // Le croc : feu de jour qui descend du phare dans le bouclier.
    const croc: Pt[] = R(-0.1, 0.40, 0.2, 0.8);
    zone(-1, { face: [[0.575, 0.420], [0.66, 0.430], [0.690, 0.700], [0.615, 0.690]], cote: croc }, M.LAQUE, BRILLANT);
    trait(-1, [[0.608, 0.450], [0.655, 0.690]], 0.020, M.PHARE, BLANC, croc);
    zone(-1, { face: [[0.62, 0.230], [0.86, 0.265], [0.88, 0.430], [0.70, 0.400]], cote: croc }, M.LAQUE, BRILLANT);
    zone(-1, { cote: [[0.40, 0.735], [0.47, 0.765], [0.45, 0.778], [0.40, 0.766]] }, M.CLIGNO, ORANGE);
    zone(-1, { face: [[-0.1, 0.1], [0.90, 0.1], [0.88, 0.215], [-0.1, 0.235]] }, M.PLASTIQUE, GRIS_NOIR);
    cr.plaque(-1, 0.290, 0.26, 0.054, P.PC_AV);
    // Arrière : bandeau noir d'un feu à l'autre, trois griffes penchées, écusson au centre.
    const cf: Pt[] = [[-0.1, 0.70], [0.22, 0.720], [0.40, 0.880], [0.34, 0.960], [-0.1, 0.960]];
    zone(1, { face: [[-0.1, 0.820], [0.44, 0.825], [0.56, 0.780], [1.0, 0.775], [1.0, 0.975], [0.46, 0.945], [-0.1, 0.940]], cote: cf }, M.LAQUE, BRILLANT);
    for (const x of [0.52, 0.61, 0.70]) zone(1, { face: [[x, 0.805], [x + 0.045, 0.802], [x + 0.080, 0.920], [x + 0.035, 0.920]], cote: cf }, M.FEU, VIF);
    rond(1, 0, 0.880, 0.040, 0.045, M.CHROME, CHROME, 12);
    zone(1, { cote: [[0.24, 0.775], [0.34, 0.825], [0.32, 0.860], [0.24, 0.850]] }, M.CLIGNO, 0xc2540e);
    cr.plaque(1, 0.660, 0.26, 0.056, P.PC_AR);
    zone(1, { face: [[-0.1, 0.1], [0.90, 0.1], [0.84, 0.390], [-0.1, 0.410]] }, M.PLASTIQUE, GRIS_NOIR);
    for (const x of [0.42]) zone(1, { face: R(x, x + 0.20, 0.215, 0.290) }, M.CHROME, 0x8b929b);
    trait(1, [[0.62, 0.440], [0.82, 0.450]], 0.018, M.FEU, 0x9a1018);
    flanc(-1, [[1.34, 0.05], [3.22, 0.05], [3.22, 0.200], [1.34, 0.195]], M.PLASTIQUE, GRIS_NOIR);
  },
  pieces: (o) => o.visiere(3.72, 3.99, -0.020, 0.032, -0.02, M.LAQUE, BRILLANT),
};
const ESTU3SW: Portrait = {
  ...ESTU3,
  profil: [[0, 0.580], [0.05, 0.705, 0.03], [0.22, 0.790, 0.10], [0.75, 0.895, 0.28], [1.42, 0.990, 0.06], [2.22, 1.360, 0.22], [2.75, 1.442, 0.42], [3.60, 1.430, 0.35], [4.20, 1.350, 0.10], [4.40, 1.250, 0.08], [4.56, 0.980, 0.06], [4.636, 0.720]],
  vitres: [[1.57, 0.965], [2.20, 1.272], [2.46, 1.338], [2.95, 1.348], [3.65, 1.330], [4.12, 1.265], [4.30, 1.170], [4.10, 1.065], [2.55, 0.990]],
  montants: [[2.58, 2.64, 0.044], [3.54, 3.59, 0.040]], porte: 2.56,
  pieces: (o) => o.visiere(4.10, 4.36, -0.022, 0.030, -0.02, M.LAQUE, BRILLANT),
};

/** Coupé à pavillon à double bosse, deux arceaux d'aluminium, aileron fixe sur la version sportive. */
const ARCEAU: Portrait = {
  archesPleines: true, pli: 0.014, jonc: ALU_ARC, sansAntenne: true,
  creux: [[2.45, 0.48, 0.55, 0.13, 0.022], [3.55, 0.74, 0.34, 0.10, -0.012]],
  profil: [[0, 0.500], [0.06, 0.640, 0.04], [0.30, 0.750, 0.12], [0.95, 0.860, 0.30], [1.52, 0.925, 0.06], [2.30, 1.285, 0.22], [2.62, 1.345, 0.35], [3.00, 1.322, 0.35], [3.40, 1.212, 0.30], [3.80, 1.060, 0.15], [4.12, 0.992, 0.06], [4.22, 0.900, 0.05], [4.290, 0.700]],
  vitres: [[1.70, 0.920], [2.28, 1.215], [2.55, 1.255], [2.90, 1.232], [3.22, 1.140], [3.34, 1.065], [3.12, 1.010], [2.30, 0.950]],
  montants: [], porte: 2.95, retro: [1, 0.22],
  visage: (o) => {
    const { zone, trait, rond, flanc, cr, ca } = o, r = ca.m.id === "arceau_r";
    const cote: Pt[] = [[-0.1, 0.58], [0.30, 0.605], [0.72, 0.760], [0.62, 0.800], [-0.1, 0.79]];
    // Optiques étirées sur l'aile.
    zone(-1, { face: [[0.46, 0.610], [0.64, 0.570], [1.0, 0.620], [1.0, 0.790], [0.66, 0.725], [0.48, 0.660]], cote }, M.LAQUE, 0x23272e);
    zone(-1, { face: [[0.52, 0.620], [0.66, 0.592], [0.84, 0.630], [0.84, 0.725], [0.68, 0.700], [0.53, 0.655]], cote }, M.CHROME, 0x9aa3ad);
    rond(-1, 0.630, 0.642, 0.046, 0.041, M.PHARE, BLANC, 10, cote); rond(-1, 0.750, 0.672, 0.052, 0.046, M.PHARE, BLANC, 10, cote);
    zone(-1, { cote: [[0.42, 0.672], [0.52, 0.710], [0.50, 0.722], [0.42, 0.712]] }, M.CLIGNO, ORANGE);
    // Grande gueule basse, jonc clair.
    zone(-1, { face: [[-0.1, 0.205], [0.46, 0.225], [0.56, 0.420], [0.40, 0.520], [-0.1, 0.530]] }, M.CHROME, r ? 0x1c1e23 : CHROME);
    zone(-1, { face: [[-0.1, 0.222], [0.445, 0.240], [0.538, 0.418], [0.39, 0.503], [-0.1, 0.512]] }, M.PLASTIQUE, NOIR);
    for (const y of [0.285, 0.345, 0.405, 0.465]) trait(-1, [[-0.1, y], [0.40, y]], 0.007, M.CHROME, 0x68707a);
    const bas: Pt[] = R(-0.1, 0.40, 0.2, 0.55);
    if (r) { zone(-1, { face: [[0.62, 0.220], [0.84, 0.250], [0.86, 0.500], [0.68, 0.470]], cote: bas }, M.PLASTIQUE, NOIR); trait(-1, [[0.70, 0.260], [0.76, 0.470]], 0.018, M.PHARE, 0xdfe6ee, bas); }
    else { zone(-1, { face: [[0.62, 0.270], [0.82, 0.290], [0.83, 0.400], [0.66, 0.380]], cote: bas }, M.PLASTIQUE, NOIR); rond(-1, 0.720, 0.330, 0.030, 0.026, M.PHARE, 0xdfe6ee, 10, bas); }
    zone(-1, { face: [[-0.1, 0.1], [0.88, 0.1], [0.88, r ? 0.190 : 0.165], [-0.1, r ? 0.180 : 0.160]] }, M.LAQUE, r ? BRILLANT : GRIS_NOIR);
    cr.plaque(-1, 0.575, 0.24, 0.048, P.PC_AV); rond(-1, 0, 0.690, 0.028, 0.034, M.CHROME, CHROME, 10);
    // Feux en amande qui filent sur le flanc, diffuseur.
    const cf: Pt[] = [[-0.1, 0.66], [0.26, 0.680], [0.52, 0.820], [0.46, 0.885], [-0.1, 0.885]];
    zone(1, { face: [[0.38, 0.775], [0.55, 0.710], [1.0, 0.720], [1.0, 0.885], [0.60, 0.870], [0.42, 0.840]], cote: cf }, M.FEU, 0x5e0b11);
    trait(1, [[0.44, 0.808], [0.62, 0.802], [0.84, 0.822]], 0.026, M.FEU, VIF, cf);
    zone(1, { face: R(0.60, 0.72, 0.735, 0.765), cote: cf }, M.CLIGNO, 0xc2540e);
    rond(1, 0, 0.850, 0.030, 0.036, M.CHROME, CHROME, 10);
    cr.plaque(1, 0.640, 0.26, 0.056, P.PC_AR);
    zone(1, { face: [[-0.1, 0.1], [0.88, 0.1], [0.80, 0.410], [-0.1, 0.430]] }, M.PLASTIQUE, GRIS_NOIR);
    if (r) { for (const x of [0.14, 0.30]) trait(1, [[x, 0.180], [x, 0.360]], 0.016, M.LAQUE, BRILLANT); trait(1, [[-0.1, 0.420], [0.70, 0.405]], 0.010, M.LAQUE, ROUGE); }
    flanc(-1, [[1.30, 0.05], [3.10, 0.05], [3.10, 0.200], [1.30, 0.195]], M.LAQUE, r ? BRILLANT : GRIS_NOIR);
    // Les deux arceaux d'aluminium : un bandeau le long du pavillon, du pied de pare-brise à la malle.
    const arc: Pt[] = [[1.62, 0.925], [2.26, 1.232], [2.55, 1.272], [2.92, 1.250], [3.26, 1.160], [3.70, 1.030]];
    for (let i = 0; i + 1 < arc.length; i++) { const [p, q] = [arc[i], arc[i + 1]]; zone(-1, { cote: [p, q, [q[0], q[1] + 0.052], [p[0], p[1] + 0.052]], face: R(0.36, 1.4, 0.8, 2) }, M.CHROME, ALU_ARC); }
  },
  pieces: (o) => {
    if (o.ca.m.id === "arceau_r") o.aile(3.97, 4.20, 1.085, 0.66, 0.026, M.LAQUE, BRILLANT, [0.40], 0.82, 0.008);
    else o.visiere(3.98, 4.16, 0.004, 0.022, -0.06, M.PEINTURE, o.ca.couleur);
    o.sortie(0.50, 0.275, 0.050, 0.03, 1.45);
  },
};

export const ESTUAIRES: Record<string, Portrait> = { estu2: ESTU2, estu2sw: ESTU2SW, estu3: ESTU3, estu3sw: ESTU3SW, arceau: ARCEAU };
