// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Portraits des électriques : profils relevés sur photo de côté (perspective corrigée), nez sans calandre, optiques qui
 * remontent sur l'aile, pavillon vitré. Mode d'emploi en tête d'autoPortraits.ts. Deux familles de visage (amande, moustache),
 * chacune portée par la berline et par le haut sur pattes : les hauteurs passent par une table `[y berline, y modèle]`.
 */
import * as THREE from "three";
import { M, N, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt, Vues } from "../autoPortraits.ts";
import { BLANC, GRENAT, GRIS_NOIR, NOIR, VIF } from "./teintes.ts";

type Ligne = [number, number, number?][];
const VERRE = 0x0a0c10, FUME = 0x14070a, SOURD = 0x9a1018, SATIN = 0xc9ced5, ECLAT = 0xb8141f, RECUL = 0x33363c, LAME = 0x33373e;

/** Mêmes outils, hauteurs passées par une table de correspondance. */
function hausse(o: Outils, table: readonly Pt[]) {
  const f = (y: number) => { let i = 1; while (i < table.length - 1 && y > table[i][0]) i++; const [a, b] = table[i - 1], [c, d] = table[i]; return b + ((y - a) * (d - b)) / (c - a); };
  const g = (p?: readonly Pt[]) => p?.map(([a, y]) => [a, f(y)] as Pt);
  return {
    f, zone: (s: number, v: Vues, mat: number, coul: number) => o.zone(s, { face: g(v.face), cote: g(v.cote) }, mat, coul),
    trait: (s: number, p: readonly Pt[], e: number, mat: number, coul: number, cote?: readonly Pt[]) => o.trait(s, g(p)!, e, mat, coul, g(cote)),
    rond: (s: number, x: number, y: number, rx: number, ry: number, mat: number, coul: number) => o.rond(s, x, f(y), rx, ry, mat, coul),
    plaque: (s: number, y: number) => o.cr.plaque(s, f(y), 0.26, 0.056, s < 0 ? P.PC_AV : P.PC_AR),
  };
}
type Haut = ReturnType<typeof hausse>;
/** Pavillon vitré : verre noir continu du pare-brise à la lunette, entre deux arches couleur caisse. */
function pavillonVitre(o: Outils, marge = 0.07) {
  const { so, c } = o.ca, z0 = c.zHaut - 0.07, z1 = c.zFin + 0.09;
  so.inter([(k) => z0 - so.v[k + 7], (k) => so.v[k + 7] - z1, (k) => marge - so.v[k + 8]], (t) => so.n[t] === N.DESSUS && so.m[t] === M.PEINTURE, 0, (t) => { so.m[t] = M.LAQUE; so.c[t] = VERRE; });
}
/** Poignée affleurante. */
const poignee = (o: Outils, d: number, y: number, noire = false) => o.flanc(-1, [[d - 0.095, y - 0.012], [d + 0.095, y - 0.010], [d + 0.095, y + 0.013], [d - 0.095, y + 0.011]], noire ? M.LAQUE : M.CHROME, noire ? NOIR : SATIN);
/** Caméra d'aile : écusson noir en pointe derrière la roue avant. */
function camera(o: Outils, d: number, y: number) {
  o.flanc(-1, [[d, y + 0.018], [d + 0.155, y + 0.026], [d + 0.06, y - 0.028]], M.LAQUE, NOIR);
  o.flanc(-1, [[d + 0.01, y + 0.020], [d + 0.15, y + 0.027], [d + 0.15, y + 0.033], [d + 0.01, y + 0.027]], M.CHROME, SATIN);
}

/** Nez « amande » : optique à pointe basse dont le bord haut file sur l'aile, bouclier lisse, écopes de coin en pointe. */
function nezAmande({ zone, trait, rond, plaque }: Haut) {
  const face: Pt[] = [[0.475, 0.592], [0.62, 0.577], [1.05, 0.600], [1.05, 0.86], [0.80, 0.815], [0.64, 0.722], [0.51, 0.630]], cote: Pt[] = [[-0.1, 0.5], [0.34, 0.5], [0.40, 0.665], [0.63, 0.815], [0.60, 0.86], [-0.1, 0.86]];
  zone(-1, { face, cote }, M.LAQUE, GRIS_NOIR);
  zone(-1, { face: [[0.56, 0.612], [0.70, 0.607], [0.76, 0.735], [0.65, 0.690]], cote }, M.LAQUE, 0x353b44);
  rond(-1, 0.635, 0.640, 0.040, 0.030, M.PHARE, BLANC); rond(-1, 0.735, 0.668, 0.041, 0.035, M.PHARE, BLANC);
  trait(-1, [[0.50, 0.600], [0.63, 0.588], [0.835, 0.606], [0.868, 0.70]], 0.019, M.PHARE, BLANC, cote);
  zone(-1, { face: [[0.845, 0.70], [1.05, 0.70], [1.05, 0.76], [0.85, 0.75]], cote: [[-0.1, 0.5], [0.42, 0.5], [0.50, 0.86], [-0.1, 0.86]] }, M.CLIGNO, 0);
  zone(-1, { face: [[-0.1, 0.232], [0.50, 0.232], [0.585, 0.268], [0.55, 0.302], [-0.1, 0.302]] }, M.PLASTIQUE, NOIR);
  trait(-1, [[-0.1, 0.268], [0.54, 0.268]], 0.007, M.PLASTIQUE, LAME);
  zone(-1, { face: [[0.60, 0.416], [1.05, 0.352], [1.05, 0.446], [0.80, 0.440]], cote: [[-0.1, 0.3], [0.36, 0.3], [0.30, 0.5], [-0.1, 0.5]] }, M.PLASTIQUE, NOIR);
  zone(-1, { face: [[0.76, 0.404], [0.84, 0.394], [0.84, 0.410], [0.76, 0.414]] }, M.PHARE, 0xdfe5ec);
  zone(-1, { face: [[-0.1, 0.05], [1.05, 0.05], [1.05, 0.168], [-0.1, 0.168]] }, M.PLASTIQUE, GRIS_NOIR);
  plaque(-1, 0.400);
}
/** Seconde série : optique en lame, plus d'écope de coin, longue fente basse. */
function nezLame({ zone, trait, rond, plaque }: Haut) {
  const face: Pt[] = [[0.44, 0.588], [0.60, 0.594], [1.05, 0.640], [1.05, 0.80], [0.80, 0.752], [0.60, 0.672], [0.46, 0.612]], cote: Pt[] = [[-0.1, 0.5], [0.33, 0.5], [0.42, 0.690], [0.60, 0.785], [0.57, 0.82], [-0.1, 0.82]];
  zone(-1, { face, cote }, M.LAQUE, GRIS_NOIR);
  rond(-1, 0.66, 0.640, 0.040, 0.025, M.PHARE, BLANC); rond(-1, 0.76, 0.670, 0.042, 0.028, M.PHARE, BLANC);
  trait(-1, [[0.47, 0.606], [0.62, 0.670], [0.80, 0.738], [0.875, 0.755]], 0.019, M.PHARE, BLANC, cote);
  zone(-1, { face: [[0.845, 0.655], [1.05, 0.660], [1.05, 0.70], [0.85, 0.692]], cote: [[-0.1, 0.5], [0.42, 0.5], [0.46, 0.86], [-0.1, 0.86]] }, M.CLIGNO, 0);
  zone(-1, { face: [[-0.1, 0.225], [0.64, 0.225], [0.72, 0.262], [0.66, 0.286], [-0.1, 0.300]] }, M.PLASTIQUE, NOIR);
  trait(-1, [[-0.1, 0.258], [0.62, 0.255]], 0.007, M.PLASTIQUE, LAME);
  zone(-1, { face: [[0.80, 0.30], [0.835, 0.30], [0.87, 0.46], [0.845, 0.46]] }, M.PLASTIQUE, NOIR);
  zone(-1, { face: [[-0.1, 0.05], [1.05, 0.05], [1.05, 0.168], [-0.1, 0.168]] }, M.PLASTIQUE, GRIS_NOIR);
  plaque(-1, 0.400);
}
/** Feu en C : bout vers la malle, pointe couchée sur l'aile. */
function feuC({ zone, trait, plaque }: Haut, lame: boolean) {
  const face: Pt[] = lame ? [[0.43, 0.846], [0.49, 0.824], [1.05, 0.812], [1.05, 0.962], [0.53, 0.942], [0.44, 0.916]] : [[0.445, 0.852], [0.56, 0.820], [1.05, 0.806], [1.05, 0.962], [0.62, 0.952], [0.51, 0.922]];
  const cote: Pt[] = [[-0.1, 0.7], [0.15, 0.79], [0.27, 0.835], [0.41, 0.930], [0.38, 0.97], [-0.1, 0.97]];
  // Bloc fumé : fond grenat éteint, un seul C fin, recul et clignotant noyés dans la masse.
  zone(1, { face, cote }, M.LAQUE, FUME);
  zone(1, { face: [[0.60, 0.842], [1.05, 0.832], [1.05, 0.930], [0.64, 0.926]], cote: [[-0.1, 0.80], [0.20, 0.83], [0.32, 0.915], [-0.1, 0.94]] }, M.FEU, GRENAT);
  if (lame) trait(1, [[0.93, 0.936], [0.54, 0.927], [0.462, 0.900], [0.462, 0.864], [0.52, 0.842], [0.93, 0.830]], 0.013, M.FEU, ECLAT, cote);
  else { trait(1, [[0.535, 0.918], [0.63, 0.938], [0.93, 0.944]], 0.013, M.FEU, ECLAT, cote); trait(1, [[0.535, 0.842], [0.93, 0.822]], 0.011, M.FEU, ECLAT, cote); }
  zone(1, { cote: [[0.255, 0.835], [0.275, 0.835], [0.385, 0.930], [0.360, 0.930]], face: [[0.6, 0.7], [1.05, 0.7], [1.05, 1], [0.6, 1]] }, M.FEU, ECLAT);
  zone(1, { face: [[0.57, 0.866], [0.67, 0.862], [0.67, 0.876], [0.57, 0.879]] }, M.LAQUE, RECUL); zone(1, { face: [[0.70, 0.866], [0.745, 0.865], [0.745, 0.870], [0.70, 0.871]] }, M.CLIGNO, 0);
  trait(1, [[-0.1, 0.570], [0.55, 0.580], [0.665, 0.625], [0.70, 0.800]], 0.008, M.PLASTIQUE, NOIR);
  plaque(1, 0.70);
}
/** Nez « moustache » : aile noire au bord du capot, pointe centrale vers le bas, optique en virgule et crochet de jour, équerres de coin. */
function nezMoustache({ zone, trait, rond, plaque }: Haut, filet = false, fine = false) {
  const face: Pt[] = fine ? [[0.45, 0.606], [0.60, 0.594], [0.82, 0.618], [1.05, 0.660], [1.05, 0.79], [0.86, 0.758], [0.68, 0.692], [0.52, 0.636]] : [[0.40, 0.590], [0.58, 0.568], [0.80, 0.585], [1.05, 0.625], [1.05, 0.85], [0.84, 0.808], [0.66, 0.710], [0.48, 0.628]], cote: Pt[] = fine ? [[-0.1, 0.5], [0.36, 0.5], [0.46, 0.680], [0.66, 0.775], [0.62, 0.79], [-0.1, 0.79]] : [[-0.1, 0.5], [0.33, 0.5], [0.40, 0.645], [0.62, 0.790], [0.58, 0.85], [-0.1, 0.85]];
  zone(-1, { face, cote }, M.LAQUE, GRIS_NOIR);
  if (fine) {
    // Fente presque horizontale : deux projecteurs plats, trait de jour sur le bord haut et crochet court.
    rond(-1, 0.665, 0.640, 0.044, 0.020, M.PHARE, BLANC); rond(-1, 0.775, 0.664, 0.044, 0.023, M.PHARE, BLANC);
    trait(-1, [[0.53, 0.630], [0.69, 0.684], [0.86, 0.746], [0.925, 0.742], [0.918, 0.690]], 0.017, M.PHARE, BLANC, cote);
    zone(-1, { face: [[0.70, 0.608], [0.80, 0.619], [0.81, 0.631], [0.71, 0.621]] }, M.CLIGNO, 0);
  } else {
    rond(-1, 0.645, 0.632, 0.040, 0.030, M.PHARE, BLANC); rond(-1, 0.755, 0.664, 0.040, 0.034, M.PHARE, BLANC);
    trait(-1, [[0.50, 0.625], [0.67, 0.702], [0.84, 0.790], [0.905, 0.775], [0.900, 0.68], [0.84, 0.612]], 0.016, M.PHARE, BLANC, cote);
    zone(-1, { face: [[0.70, 0.590], [0.80, 0.598], [0.81, 0.615], [0.71, 0.608]] }, M.CLIGNO, 0);
  }
  zone(-1, { face: [[-0.1, 0.520], [0.012, 0.520], [0.095, 0.572], [0.30, 0.594], [0.395, 0.608], [0.24, 0.626], [-0.1, 0.632]] }, M.LAQUE, NOIR);
  if (filet) trait(-1, [[-0.1, 0.622], [0.22, 0.617], [0.38, 0.606]], 0.007, M.CHROME, SATIN);
  zone(-1, { face: [[-0.1, 0.205], [0.56, 0.205], [0.60, 0.232], [0.50, 0.298], [-0.1, 0.298]] }, M.PLASTIQUE, NOIR);
  for (const y of [0.236, 0.268]) trait(-1, [[-0.1, y], [0.50, y]], 0.007, M.PLASTIQUE, LAME);
  const coin: Pt[] = [[-0.1, 0.1], [0.36, 0.1], [0.32, 0.55], [-0.1, 0.55]];
  zone(-1, { face: [[0.58, 0.408], [1.05, 0.366], [1.05, 0.440], [0.80, 0.444]], cote: coin }, M.LAQUE, NOIR); zone(-1, { face: [[0.835, 0.220], [0.905, 0.220], [0.94, 0.40], [0.865, 0.40]], cote: coin }, M.LAQUE, NOIR);
  zone(-1, { face: [[-0.1, 0.05], [1.05, 0.05], [1.05, 0.158], [-0.1, 0.158]] }, M.PLASTIQUE, GRIS_NOIR);
  plaque(-1, 0.398);
}

/** Berline compacte en arc : une seule courbe du nez à la malle. */
function berlineArc(kx: number, ky: number, lame: boolean): Portrait {
  const e = (p: readonly (readonly number[])[]) => p.map((q) => [q[0] * kx, q[1] * ky, ...q.slice(2)]) as Ligne;
  return {
    profil: e([[0, 0.575], [0.06, 0.632, 0.03], [0.19, 0.705, 0.07], [0.34, 0.770, 0.1], [0.575, 0.852, 0.12], [0.81, 0.898, 0.12], [1.10, 0.925, 0.05], [1.41, 1.090, 0.15], [1.645, 1.208, 0.12], [1.88, 1.305, 0.12], [2.12, 1.372, 0.12], [2.415, 1.417, 0.15], [2.80, 1.440, 0.2], [3.18, 1.430, 0.2], [3.60, 1.382, 0.2], [3.90, 1.306, 0.15], [4.20, 1.212, 0.15], [4.44, 1.128, 0.1], [4.62, 1.072, 0.03], [4.72, 1.060]]),
    ceinture: e([[0, 0.60], [0.30, 0.775, 0.2], [0.75, 0.875, 0.3], [1.40, 0.912, 0.3], [2.60, 0.950, 0.5], [3.45, 1.015, 0.3], [4.15, 1.035, 0.3], [4.72, 1.02]]),
    vitres: e([[1.46, 0.930], [1.69, 1.085], [1.913, 1.215], [2.135, 1.290], [2.414, 1.325], [2.75, 1.336], [3.05, 1.330], [3.416, 1.296], [3.694, 1.224], [3.86, 1.150], [3.83, 1.122], [3.62, 1.050], [2.60, 0.966]]) as unknown as Pt[],
    montants: [[2.50 * kx, 2.60 * kx, 0.062], [3.50 * kx, 3.53 * kx, 0.009]], sansPoignee: true, archesPleines: true,
    visage: (o) => {
      const h = hausse(o, [[0, 0], [1, ky]]);
      pavillonVitre(o);
      (lame ? nezLame : nezAmande)(h); feuC(h, lame);
      h.zone(1, { face: [[0.60, 0.372], [0.88, 0.392], [0.88, 0.408], [0.64, 0.390]] }, M.FEU, SOURD);
      h.zone(1, { face: [[-0.1, 0.05], [0.80, 0.05], [0.74, 0.262], [-0.1, 0.262]] }, M.PLASTIQUE, GRIS_NOIR);
      poignee(o, 2.33 * kx, 0.838 * ky); poignee(o, 3.33 * kx, 0.888 * ky); camera(o, 1.12 * kx, 0.738 * ky);
    },
    pieces: (o) => o.visiere(4.52 * kx, 4.68 * kx, 0.012, 0.014, 0.62, M.PEINTURE, o.ca.couleur, 14, 0.09),
  };
}

/** Berline restylée affûtée : nez plongeant à lames effilées et entrées d'air verticales, feux en C sur le coffre, becquet et diffuseur sombres. */
const arcPerf: Portrait = {
  profil: [[0, 0.545], [0.05, 0.615, 0.03], [0.18, 0.690, 0.07], [0.36, 0.755, 0.1], [0.60, 0.818, 0.12], [0.86, 0.868, 0.12], [1.14, 0.912, 0.05], [1.45, 1.092, 0.15], [1.68, 1.208, 0.12], [1.92, 1.303, 0.12], [2.16, 1.370, 0.12], [2.45, 1.413, 0.15], [2.82, 1.430, 0.2], [3.18, 1.420, 0.2], [3.58, 1.372, 0.2], [3.90, 1.294, 0.15], [4.18, 1.206, 0.15], [4.42, 1.128, 0.1], [4.62, 1.088, 0.03], [4.72, 1.075]],
  ceinture: [[0, 0.57], [0.30, 0.755, 0.2], [0.75, 0.862, 0.3], [1.40, 0.912, 0.3], [2.60, 0.950, 0.5], [3.45, 1.015, 0.3], [4.15, 1.040, 0.3], [4.72, 1.02]],
  vitres: [[1.46, 0.930], [1.69, 1.085], [1.913, 1.215], [2.135, 1.290], [2.414, 1.325], [2.75, 1.336], [3.05, 1.330], [3.416, 1.296], [3.694, 1.224], [3.90, 1.135], [3.86, 1.105], [3.62, 1.045], [2.60, 0.966]],
  montants: [[2.50, 2.60, 0.062], [3.50, 3.53, 0.009]], sansPoignee: true, archesPleines: true,
  visage: (o) => {
    const { zone, trait, cr } = o;
    pavillonVitre(o);
    // Optiques effilées : amande fumée très plate qui file sur l'aile, trait de jour sur le bord bas et pointe qui remonte.
    const face: Pt[] = [[0.45, 0.606], [0.62, 0.592], [0.84, 0.634], [1.05, 0.685], [1.05, 0.775], [0.80, 0.728], [0.62, 0.676], [0.47, 0.628]], cote: Pt[] = [[-0.1, 0.4], [0.36, 0.4], [0.56, 0.745], [0.54, 0.775], [-0.1, 0.775]];
    zone(-1, { face, cote }, M.LAQUE, 0x15191f);
    trait(-1, [[0.465, 0.612], [0.62, 0.605], [0.84, 0.650], [0.95, 0.692]], 0.019, M.PHARE, BLANC, cote);
    zone(-1, { face: [[0.63, 0.628], [0.74, 0.646], [0.75, 0.682], [0.64, 0.664]] }, M.PHARE, 0xc9d0d8);
    zone(-1, { face: [[0.755, 0.652], [0.855, 0.674], [0.865, 0.712], [0.765, 0.690]] }, M.PHARE, 0xc9d0d8);
    zone(-1, { cote: [[0.44, 0.690], [0.52, 0.715], [0.52, 0.724], [0.44, 0.699]], face: [[0.6, 0], [1.05, 0], [1.05, 1], [0.6, 1]] }, M.CLIGNO, 0);
    // Bouclier lisse, sans antibrouillards : une fente verticale inclinée à chaque coin, son creux souligné, bouche basse et lame.
    zone(-1, { face: [[0.735, 0.250], [0.795, 0.255], [0.858, 0.500], [0.825, 0.498]], cote: [[-0.1, 0.1], [0.38, 0.1], [0.34, 0.6], [-0.1, 0.6]] }, M.PLASTIQUE, NOIR);
    // Creux en pointe au pied de la fente.
    zone(-1, { face: [[0.610, 0.255], [0.735, 0.250], [0.770, 0.345]] }, M.LAQUE, GRIS_NOIR);
    trait(-1, [[0.60, 0.290], [0.745, 0.375], [0.825, 0.500]], 0.006, M.PLASTIQUE, 0x8a9099);
    zone(-1, { face: [[-0.1, 0.175], [0.64, 0.180], [0.56, 0.262], [-0.1, 0.268]] }, M.PLASTIQUE, NOIR);
    trait(-1, [[-0.1, 0.220], [0.58, 0.222]], 0.007, M.PLASTIQUE, LAME);
    zone(-1, { face: [[-0.1, 0.05], [1.05, 0.05], [1.05, 0.150], [-0.1, 0.150]] }, M.LAQUE, NOIR);
    cr.plaque(-1, 0.385, 0.26, 0.056, P.PC_AV);
    // Feux d'un seul tenant : un C ouvert vers le centre, grand bras haut effilé, montant extérieur, bras bas court.
    const cR: Pt[] = [[-0.1, 0.70], [0.14, 0.78], [0.34, 0.935], [0.31, 0.99], [-0.1, 0.99]];
    zone(1, { face: [[0.40, 0.938], [0.60, 0.905], [0.66, 0.822], [1.05, 0.800], [1.05, 0.990], [0.62, 0.975]], cote: cR }, M.LAQUE, FUME);
    trait(1, [[0.420, 0.940], [0.62, 0.955], [0.82, 0.962], [0.875, 0.935], [0.875, 0.858], [0.835, 0.832], [0.64, 0.836]], 0.030, M.FEU, ECLAT, cR);
    zone(1, { cote: [[0.17, 0.83], [0.20, 0.83], [0.31, 0.94], [0.28, 0.94]], face: [[0.6, 0.7], [1.05, 0.7], [1.05, 1], [0.6, 1]] }, M.FEU, ECLAT);
    trait(1, [[0.70, 0.898], [0.82, 0.900]], 0.022, M.FEU, GRENAT);
    zone(1, { face: [[0.70, 0.866], [0.80, 0.866], [0.80, 0.874], [0.70, 0.874]] }, M.CLIGNO, 0);
    // Découpe de la malle et du bouclier.
    trait(1, [[-0.1, 0.565], [0.55, 0.575], [0.665, 0.625], [0.70, 0.800]], 0.008, M.PLASTIQUE, NOIR);
    cr.plaque(1, 0.680, 0.26, 0.056, P.PC_AR);
    // Diffuseur sombre remontant dans les coins, dérives et réflecteurs.
    zone(1, { face: [[-0.1, 0.05], [0.88, 0.05], [0.86, 0.270], [0.72, 0.365], [-0.1, 0.375]] }, M.LAQUE, 0x0b0c0e);
    for (const x of [0.14, 0.36]) zone(1, { face: [[x - 0.010, 0.08], [x + 0.010, 0.08], [x + 0.010, 0.255], [x - 0.010, 0.255]] }, M.PLASTIQUE, LAME);
    trait(1, [[-0.1, 0.265], [0.62, 0.262], [0.76, 0.310]], 0.010, M.PLASTIQUE, LAME);
    zone(1, { face: [[0.46, 0.322], [0.70, 0.326], [0.70, 0.348], [0.46, 0.344]] }, M.FEU, SOURD);
    poignee(o, 2.33, 0.838, true); poignee(o, 3.33, 0.888, true); camera(o, 1.12, 0.738);
    // Bas de caisse sombre entre les roues.
    o.flanc(-1, [[1.30, 0.12], [3.50, 0.12], [3.50, 0.215], [1.30, 0.215]], M.PLASTIQUE, GRIS_NOIR);
  },
  pieces: (o) => o.visiere(4.50, 4.70, 0.034, 0.018, 0.68, M.LAQUE, NOIR, 14, 0.10),
};

export const ELECTRIQUES: Record<string, Portrait> = {
  // Tôle plane : le dessin propre est dans autoDetails.ts, ici seulement les passages de roue fermés et les portes sans poignée.
  monolithe: { archesPleines: true, sansPoignee: true },
  electrique: berlineArc(1, 1, false),
  eclair_sr: berlineArc(1, 1, false),
  arc_perf: arcPerf,
  taxi_elec: berlineArc(4.80 / 4.72, 1.47 / 1.44, true),
  eclair_y: {
    // Même visage un étage plus haut : pavillon en coquille d'œuf, hayon court à becquet, arches et bas de caisse noirs.
    profil: [[0, 0.68], [0.06, 0.745, 0.03], [0.20, 0.835, 0.07], [0.45, 0.945, 0.12], [0.75, 1.030, 0.15], [1.10, 1.080, 0.05], [1.42, 1.270, 0.15], [1.70, 1.417, 0.14], [2.00, 1.530, 0.15], [2.35, 1.597, 0.17], [2.75, 1.620, 0.2], [3.12, 1.608, 0.18], [3.48, 1.560, 0.18], [3.85, 1.468, 0.18], [4.20, 1.350, 0.17], [4.50, 1.232, 0.08], [4.64, 1.195, 0.05], [4.77, 1.200]],
    ceinture: [[0, 0.72], [0.30, 0.905, 0.2], [0.75, 1.005, 0.3], [1.40, 1.045, 0.3], [2.60, 1.085, 0.5], [3.50, 1.155, 0.3], [4.20, 1.170, 0.3], [4.77, 1.14]],
    vitres: [[1.44, 1.062], [1.70, 1.238], [2.00, 1.400], [2.33, 1.492], [2.72, 1.528], [3.05, 1.520], [3.42, 1.465], [3.72, 1.372], [3.95, 1.275], [3.92, 1.240], [3.66, 1.178], [2.62, 1.098]],
    montants: [[2.52, 2.62, 0.066], [3.38, 3.46, 0.012]], sansPoignee: true, archesPleines: true,
    visage: (o) => {
      pavillonVitre(o, 0.075);
      nezAmande(hausse(o, [[0, 0], [0.17, 0.232], [0.30, 0.362], [0.41, 0.50], [0.58, 0.690], [0.82, 0.968], [1, 1.16]]));
      feuC(hausse(o, [[0.5, 0.49], [0.70, 0.815], [0.80, 0.900], [0.97, 1.080], [1, 1.11]]), false);
      // Large bas de bouclier noir en trapèze, réflecteurs dans ses coins hauts.
      o.zone(1, { face: [[-0.1, 0.1], [1.05, 0.1], [0.92, 0.30], [0.78, 0.455], [-0.1, 0.470]] }, M.PLASTIQUE, GRIS_NOIR);
      o.zone(1, { face: [[0.44, 0.422], [0.72, 0.415], [0.70, 0.445], [0.45, 0.450]] }, M.FEU, SOURD);
      poignee(o, 2.33, 0.960, true); poignee(o, 3.36, 1.020, true); camera(o, 1.14, 0.858);
    },
    pieces: (o) => o.visiere(4.50, 4.72, 0.022, 0.018, 0.66, M.PEINTURE, o.ca.couleur, 14, 0.10),
  },
  plaid: {
    // Grande routière : capot long, pavillon étiré jusqu'à la malle, vitres au bout arrondi.
    profil: [[0, 0.585], [0.06, 0.645, 0.03], [0.20, 0.725, 0.07], [0.45, 0.815, 0.12], [0.80, 0.890, 0.17], [1.10, 0.930, 0.15], [1.36, 0.950, 0.05], [1.66, 1.112, 0.14], [1.94, 1.250, 0.13], [2.22, 1.350, 0.14], [2.55, 1.410, 0.16], [2.92, 1.430, 0.18], [3.28, 1.415, 0.18], [3.66, 1.358, 0.18], [4.02, 1.268, 0.17], [4.36, 1.166, 0.16], [4.66, 1.080, 0.08], [4.84, 1.050, 0.05], [4.97, 1.040]],
    ceinture: [[0, 0.61], [0.30, 0.790, 0.2], [0.80, 0.905, 0.3], [1.60, 0.922, 0.4], [2.70, 0.950, 0.5], [3.60, 1.010, 0.3], [4.15, 1.035, 0.3], [4.97, 1.00]],
    vitres: [[1.66, 0.940], [1.94, 1.105], [2.20, 1.230], [2.50, 1.302], [2.80, 1.326], [3.10, 1.318], [3.42, 1.274], [3.68, 1.205], [3.86, 1.125], [3.905, 1.085], [3.89, 1.060], [3.80, 1.038], [3.62, 1.018], [2.70, 0.962]],
    montants: [[2.72, 2.80, 0.060], [3.56, 3.58, 0.010]], sansPoignee: true, archesPleines: true,
    visage: (o) => {
      const { zone, trait, cr } = o;
      pavillonVitre(o); nezMoustache(hausse(o, [[0, 0], [1, 1]]), false, true);
      // Feux horizontaux effilés, pointe ronde sur l'aile.
      const face: Pt[] = [[0.33, 0.800], [0.40, 0.782], [1.05, 0.778], [1.05, 0.922], [0.60, 0.914], [0.35, 0.876]], cote: Pt[] = [[-0.1, 0.7], [0.24, 0.75], [0.42, 0.815], [0.50, 0.872], [0.44, 0.915], [-0.1, 0.94]];
      zone(1, { face, cote }, M.LAQUE, FUME);
      zone(1, { face: [[0.40, 0.806], [1.05, 0.802], [1.05, 0.890], [0.62, 0.886], [0.40, 0.858]], cote: [[-0.1, 0.77], [0.26, 0.80], [0.40, 0.862], [-0.1, 0.90]] }, M.FEU, GRENAT);
      trait(1, [[0.365, 0.864], [0.60, 0.898], [1.0, 0.905]], 0.013, M.FEU, ECLAT, cote); trait(1, [[0.42, 0.796], [1.0, 0.793]], 0.011, M.FEU, ECLAT, cote);
      zone(1, { face: [[0.45, 0.824], [0.58, 0.826], [0.58, 0.840], [0.45, 0.838]] }, M.LAQUE, RECUL); zone(1, { face: [[0.63, 0.829], [0.68, 0.829], [0.68, 0.834], [0.63, 0.834]] }, M.CLIGNO, 0);
      zone(1, { face: [[-0.1, 0.786], [0.345, 0.790], [0.34, 0.810], [-0.1, 0.810]] }, M.LAQUE, NOIR);
      trait(1, [[-0.1, 0.545], [0.58, 0.555], [0.70, 0.610], [0.735, 0.770]], 0.008, M.PLASTIQUE, NOIR);
      cr.plaque(1, 0.695, 0.26, 0.056, P.PC_AR);
      // Diffuseur noir relevé dans les coins.
      zone(1, { face: [[-0.1, 0.05], [0.90, 0.05], [0.84, 0.225], [0.70, 0.300], [0.56, 0.285], [-0.1, 0.285]] }, M.LAQUE, NOIR);
      for (const x of [0.12, 0.30, 0.48]) zone(1, { face: [[x - 0.008, 0.1], [x + 0.008, 0.1], [x + 0.008, 0.27], [x - 0.008, 0.27]] }, M.LAQUE, LAME);
      zone(1, { face: [[0.60, 0.335], [0.88, 0.352], [0.88, 0.372], [0.64, 0.356]] }, M.FEU, SOURD);
      poignee(o, 2.50, 0.838, true); poignee(o, 3.52, 0.895, true); camera(o, 1.24, 0.745);
    },
    pieces: (o) => o.visiere(4.74, 4.955, 0.035, 0.016, 0.72, M.LAQUE, GRIS_NOIR, 14, 0.10),
  },
  foudre_x: {
    // Œuf géant : capot court dans le prolongement du pare-brise, pavillon en arc complet, hayon tronqué à becquet noir.
    profil: [[0, 0.70], [0.06, 0.765, 0.03], [0.20, 0.860, 0.07], [0.45, 0.960, 0.12], [0.75, 1.035, 0.14], [1.12, 1.095, 0.06], [1.42, 1.255, 0.13], [1.70, 1.405, 0.14], [2.00, 1.530, 0.15], [2.34, 1.622, 0.18], [2.74, 1.672, 0.2], [3.12, 1.680, 0.22], [3.55, 1.655, 0.22], [3.98, 1.595, 0.2], [4.40, 1.490, 0.2], [4.76, 1.370, 0.1], [4.90, 1.325, 0.04], [5.04, 1.300]],
    ceinture: [[0, 0.74], [0.30, 0.925, 0.2], [0.80, 1.060, 0.3], [1.50, 1.115, 0.3], [2.70, 1.155, 0.5], [3.80, 1.235, 0.3], [4.50, 1.260, 0.3], [5.04, 1.23]],
    vitres: [[1.50, 1.130], [1.80, 1.302], [2.10, 1.440], [2.42, 1.530], [2.80, 1.575], [3.24, 1.575], [3.70, 1.525], [4.06, 1.445], [4.32, 1.360], [4.30, 1.325], [3.96, 1.255], [2.70, 1.168]],
    montants: [[2.56, 2.70, 0.070], [3.62, 3.66, 0.024]], sansPoignee: true, archesPleines: true,
    visage: (o) => {
      const { zone, trait, cr } = o;
      pavillonVitre(o, 0.08); nezMoustache(hausse(o, [[0, 0], [0.158, 0.215], [0.30, 0.375], [0.43, 0.545], [0.57, 0.692], [0.63, 0.756], [0.81, 0.945], [1, 1.15]]), true);
      // Goutte fumée arrondie sur l'aile, jonc sombre au-dessus de la plaque.
      const face: Pt[] = [[0.42, 1.018], [0.46, 0.996], [0.76, 0.978], [1.05, 0.970], [1.05, 1.150], [0.68, 1.136], [0.48, 1.066]], cote: Pt[] = [[-0.1, 0.92], [0.20, 0.965], [0.32, 1.005], [0.31, 1.065], [0.20, 1.14], [-0.1, 1.16]];
      zone(1, { face, cote }, M.LAQUE, FUME);
      zone(1, { face: [[0.58, 1.020], [1.05, 1.000], [1.05, 1.115], [0.70, 1.105]], cote: [[-0.1, 0.98], [0.20, 0.995], [0.26, 1.045], [0.16, 1.12], [-0.1, 1.13]] }, M.FEU, GRENAT);
      trait(1, [[0.50, 1.052], [0.69, 1.120], [0.95, 1.131]], 0.013, M.FEU, ECLAT, cote); trait(1, [[0.52, 1.008], [1.0, 0.988]], 0.011, M.FEU, ECLAT, cote);
      zone(1, { face: [[0.58, 1.036], [0.68, 1.031], [0.68, 1.045], [0.58, 1.050]] }, M.LAQUE, RECUL); zone(1, { face: [[0.72, 1.035], [0.765, 1.033], [0.765, 1.038], [0.72, 1.040]] }, M.CLIGNO, 0);
      zone(1, { face: [[-0.1, 1.004], [0.44, 0.994], [0.42, 1.026], [-0.1, 1.036]] }, M.LAQUE, NOIR);
      trait(1, [[-0.1, 0.665], [0.55, 0.675], [0.70, 0.735], [0.75, 0.955]], 0.008, M.PLASTIQUE, NOIR);
      cr.plaque(1, 0.905, 0.26, 0.056, P.PC_AR);
      zone(1, { face: [[-0.1, 0.1], [1.05, 0.1], [0.90, 0.32], [0.78, 0.435], [-0.1, 0.450]] }, M.PLASTIQUE, GRIS_NOIR);
      zone(1, { face: [[0.46, 0.402], [0.74, 0.396], [0.72, 0.424], [0.47, 0.430]] }, M.FEU, SOURD);
      poignee(o, 2.38, 1.030, true); poignee(o, 2.86, 1.052, true); camera(o, 1.24, 0.905);
    },
    pieces: (o) => o.visiere(4.70, 4.97, 0.055, 0.022, 0.62, M.LAQUE, NOIR, 14, 0.07),
  },
  eclair_roadster: {
    // Petit roadster : capot plongeant entre deux ailes, pont arrière haut tenu par deux arcs-boutants et un arceau en carbone.
    profil: [[0, 0.500], [0.05, 0.560, 0.03], [0.20, 0.625, 0.08], [0.50, 0.695, 0.15], [0.85, 0.748, 0.15], [1.23, 0.795, 0.04], [1.83, 1.100, 0.015], [1.95, 1.100, 0.01], [1.99, 0.86, 0.01], [2.49, 0.955, 0.10], [3.10, 0.915, 0.3], [3.60, 0.870, 0.15], [3.85, 0.835, 0.04], [3.95, 0.79]],
    ceinture: [[0, 0.52], [0.30, 0.660, 0.15], [0.80, 0.752, 0.3], [1.30, 0.752, 0.3], [2.10, 0.765, 0.4], [2.70, 0.805, 0.3], [3.15, 0.838, 0.3], [3.60, 0.825, 0.2], [3.95, 0.76]],
    porte: 2.36, sansPoignee: true, archesPleines: true, sansCapote: true,
    visage: (o) => {
      const { zone, trait, flanc, cr } = o;
      const rondD = (x: number, d: number, r: number, mat: number, coul: number) => zone(-1, { dessus: Array.from({ length: 12 }, (_, i) => [x + Math.cos(i * Math.PI / 6) * r, d + Math.sin(i * Math.PI / 6) * r * 1.25] as Pt), face: [[0.4, 0.5], [1, 0.5], [1, 0.9], [0.4, 0.9]] }, mat, coul);
      // Grande optique sombre couchée sur l'aile, trois projecteurs ronds en diagonale.
      const ovale: Pt[] = Array.from({ length: 14 }, (_, i) => { const a = i * Math.PI / 7, u = Math.cos(a) * 0.34, w = Math.sin(a) * 0.135; return [0.625 + u * 0.42 + w * 0.91, 0.53 + u * 0.91 - w * 0.42]; });
      zone(-1, { dessus: ovale, face: [[0.4, 0.548], [0.72, 0.588], [1, 0.690], [1, 0.9], [0.4, 0.9]] }, M.LAQUE, 0x0b0d10);
      // Fond des paraboles éteint, petit foyer clair : l'optique reste sombre sous son verre.
      const avant: Pt[] = [[-0.1, 0.4], [0.62, 0.4], [0.62, 0.9], [-0.1, 0.9]];
      for (const [x, y, r] of [[0.535, 0.640, 0.034], [0.625, 0.668, 0.040], [0.712, 0.696, 0.034]]) { o.rond(-1, x, y, r * 1.12, r, M.PHARE, 0x3b4048, 14, avant); o.rond(-1, x, y, r * 0.52, r * 0.46, M.PHARE, 0xc9d0d8, 10, avant); }
      rondD(0.745, 0.64, 0.024, M.CLIGNO, 0);
      // Trois ouïes cintrées en travers du capot.
      for (const d of [0.76, 0.86, 0.96]) for (let i = 0; i < 4; i++) { const f = (x: number) => d + 0.32 * x * x, a = -0.01 + i * 0.105, b = a + 0.106; zone(-1, { dessus: [[a, f(a)], [b, f(b)], [b, f(b) + 0.022], [a, f(a) + 0.022]] }, M.PLASTIQUE, NOIR); }
      // Bouche en sourire, plaque basse.
      zone(-1, { face: [[-0.1, 0.165], [0.60, 0.165], [0.72, 0.205], [0.50, 0.262], [-0.1, 0.282]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.05], [1, 0.05], [1, 0.158], [-0.1, 0.158]] }, M.PLASTIQUE, GRIS_NOIR);
      cr.plaque(-1, 0.372, 0.26, 0.056, P.PC_AV);
      // Feux : amande noire à trois ronds, le plus intérieur rouge.
      zone(1, { face: [[0.43, 0.790], [0.46, 0.680], [0.52, 0.640], [0.74, 0.655], [0.92, 0.725], [0.90, 0.775], [0.76, 0.792]], cote: [[-0.1, 0.5], [0.42, 0.5], [0.42, 0.9], [-0.1, 0.9]] }, M.LAQUE, NOIR);
      for (const [x, y, r, coul] of [[0.532, 0.722, 0.054, 0x8f959d], [0.660, 0.728, 0.052, 0x8f959d], [0.765, 0.736, 0.032, 0x8f959d]] as const) { o.rond(1, x, y, r, r, M.CHROME, 0x8b9098); o.rond(1, x, y, r * 0.90, r * 0.90, M.FEU, coul); }
      o.rond(1, 0.532, 0.722, 0.038, 0.038, M.FEU, VIF);
      zone(1, { face: [[-0.1, 0.762], [0.41, 0.764], [0.42, 0.790], [-0.1, 0.790]] }, M.PLASTIQUE, NOIR);
      cr.plaque(1, 0.450, 0.26, 0.056, P.PC_AR);
      zone(1, { face: [[-0.1, 0.05], [0.74, 0.05], [0.66, 0.200], [0.52, 0.285], [-0.1, 0.300]] }, M.PLASTIQUE, NOIR);
      trait(1, [[-0.1, 0.225], [0.62, 0.225]], 0.007, M.PLASTIQUE, LAME);
      // Entrée d'air derrière la porte, feux de position d'aile.
      flanc(-1, [[2.435, 0.560], [2.475, 0.560], [2.560, 0.790], [2.490, 0.790]], M.PLASTIQUE, NOIR);
      zone(-1, { cote: [[0.36, 0.50], [0.39, 0.50], [0.47, 0.62], [0.44, 0.62]], face: [[0.6, 0], [1, 0], [1, 1], [0.6, 1]] }, M.CLIGNO, 0);
      zone(1, { cote: [[0.34, 0.50], [0.37, 0.50], [0.43, 0.64], [0.40, 0.64]], face: [[0.6, 0], [1, 0], [1, 1], [0.6, 1]] }, M.FEU, SOURD);
    },
    pieces: (o) => {
      const { so, c, carene, couleur } = o.ca, V3 = THREE.Vector3, z0 = c.zAv + 2.47, z1 = c.zAv + 3.52, n = 9, pt = new V3();
      const yPont = (z: number, x: number) => carene.surDessus(z, Math.abs(x), pt).y;
      // Arcs-boutants : arête haute à l'arceau, qui meurt dans le pont ; section lissée de l'aile vers l'intérieur.
      for (const s of [-1, 1]) {
        const P3 = (i: number, j: number) => {
          const u = i / n, z = z0 + (z1 - z0) * u, xe = carene.vitre(z, carene.haut(z)) - 0.012, X = [xe, xe - 0.07, 0.565 - 0.05 * u, 0.505 - 0.05 * u, 0.465 - 0.05 * u, 0.43 - 0.05 * u][j];
          const k = Math.pow(1 - u, 1.25), base = yPont(z, X) - 0.004, haut = 1.070, H = [0, 0.26, 0.93, 1, 0.9, 0][j];
          return new V3(s * X, base + Math.max(0, haut - base) * H * k, z);
        };
        const N3 = (i: number, j: number) => { const a = P3(Math.max(0, i - 1), j), b = P3(Math.min(n, i + 1), j), d = P3(i, Math.max(0, j - 1)), e = P3(i, Math.min(5, j + 1)), v = b.sub(a).cross(e.sub(d)); if (v.y < 0) v.negate(); return v.normalize(); };
        const S = (i: number, j: number) => { const p = P3(i, j), q = N3(i, j); return [p.x, p.y, p.z, q.x, q.y, q.z, 0, 0, 0]; };
        for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { const A = S(i, j), B = S(i + 1, j), C = S(i + 1, j + 1), D = S(i, j + 1); so.facette(A, B, C, M.PEINTURE, couleur); so.facette(A, C, D, M.PEINTURE, couleur); }
        // Joue avant noire, contre le dossier.
        const F = (j: number) => { const p = P3(0, j); return [p.x, p.y, p.z, 0, 0, -1, 0, 0, 0]; };
        for (let j = 1; j < 5; j++) so.facette(F(0), F(j), F(j + 1), M.PLASTIQUE, GRIS_NOIR);
      }
      // Arceau large en carbone d'un arc-boutant à l'autre, petite lunette verticale dessous.
      const arc = (x: number) => 1.092 - 0.022 * Math.pow(Math.abs(x) / 0.56, 2.4), nx = 12;
      const B = (x: number, k: number) => { const y = arc(x); return [[x, y - 0.035, z0 - 0.045, 0, -0.4, -1], [x, y, z0 - 0.02, 0, 1, -0.4], [x, y, z0 + 0.075, 0, 1, 0.3], [x, y - 0.045, z0 + 0.115, 0, 0, 1], [x, y - 0.035, z0 - 0.045, 0, -1, 0]][k].concat([0, 0, 0]); };
      for (let i = 0; i < nx; i++) {
        const xa = -0.56 + (1.12 * i) / nx, xb = xa + 1.12 / nx;
        for (let k = 0; k < 4; k++) { so.facette(B(xa, k), B(xb, k), B(xb, k + 1), M.LAQUE, GRIS_NOIR); so.facette(B(xa, k), B(xb, k + 1), B(xa, k + 1), M.LAQUE, GRIS_NOIR); }
        if (Math.abs(xa + xb) / 2 < 0.44) for (const [dz, nz] of [[0.050, 1], [0.040, -1]]) {
          const G = (x: number, y: number) => [x, y, z0 + dz, 0, 0, nz, 0, 0, 0], ba = yPont(z0 + 0.05, xa) - 0.01, bb = yPont(z0 + 0.05, xb) - 0.01;
          so.facette(G(xa, ba), G(xb, bb), G(xb, arc(xb) - 0.02), M.LAQUE, VERRE); so.facette(G(xa, ba), G(xb, arc(xb) - 0.02), G(xa, arc(xa) - 0.02), M.LAQUE, VERRE);
        }
      }
      o.visiere(3.62, 3.84, 0.004, 0.014, 0.50, M.PEINTURE, couleur, 16, 0.10);
    },
  },
  eclair_r2: {
    // Seconde génération : capot creusé entre deux ailes hautes, bulle de verre noir, hanches larges, poupe courte et basse.
    profil: [[0, 0.500], [0.05, 0.560, 0.03], [0.20, 0.645, 0.08], [0.55, 0.735, 0.15], [0.90, 0.785, 0.15], [1.11, 0.812, 0.05], [1.46, 0.968, 0.14], [1.78, 1.075, 0.14], [2.08, 1.132, 0.15], [2.42, 1.150, 0.18], [2.75, 1.132, 0.18], [3.10, 1.072, 0.18], [3.50, 0.985, 0.18], [3.90, 0.912, 0.20], [4.20, 0.862, 0.16], [4.40, 0.872, 0.08], [4.555, 0.915, 0.02], [4.62, 0.800]],
    ceinture: [[0, 0.54], [0.35, 0.735, 0.2], [0.87, 0.822, 0.3], [1.40, 0.795, 0.3], [2.00, 0.800, 0.3], [2.70, 0.858, 0.3], [3.40, 0.935, 0.3], [3.95, 0.905, 0.3], [4.40, 0.835, 0.2], [4.62, 0.75]],
    vitres: [[1.54, 0.815], [1.80, 0.945], [2.06, 1.030], [2.34, 1.062], [2.62, 1.048], [2.88, 0.996], [3.08, 0.938], [3.10, 0.918], [3.04, 0.902], [2.60, 0.862]],
    montants: [[2.66, 2.68, 0.022]], porte: 2.72, sansPoignee: true, archesPleines: true,
    visage: (o) => {
      const { zone, trait, flanc, cr } = o;
      pavillonVitre(o, 0.075);
      // Optiques : fentes noires qui montent vers l'aile, trait de jour sur le bord bas.
      const face: Pt[] = [[0.42, 0.588], [0.58, 0.590], [0.82, 0.632], [1.05, 0.680], [1.05, 0.80], [0.84, 0.752], [0.62, 0.668], [0.46, 0.612]], cote: Pt[] = [[-0.1, 0.4], [0.40, 0.4], [0.47, 0.650], [0.62, 0.755], [0.58, 0.80], [-0.1, 0.80]];
      zone(-1, { face, cote }, M.LAQUE, NOIR);
      trait(-1, [[0.47, 0.598], [0.60, 0.602], [0.82, 0.644], [0.96, 0.672]], 0.021, M.PHARE, BLANC, cote);
      trait(-1, [[0.64, 0.655], [0.86, 0.735]], 0.010, M.LAQUE, 0x4a505a, cote);
      zone(-1, { face: [[0.66, 0.634], [0.79, 0.662], [0.80, 0.704], [0.67, 0.668]], cote }, M.PHARE, BLANC);
      zone(-1, { cote: [[0.38, 0.47], [0.415, 0.47], [0.445, 0.57], [0.41, 0.57]], face: [[0.6, 0], [1.05, 0], [1.05, 1], [0.6, 1]] }, M.CLIGNO, 0);
      // Grande bouche en trapèze, lame noire pleine largeur, prises d'air de coin en virgule.
      zone(-1, { face: [[-0.1, 0.190], [0.62, 0.190], [0.70, 0.215], [0.52, 0.345], [-0.1, 0.350]] }, M.PLASTIQUE, NOIR);
      trait(-1, [[-0.1, 0.275], [0.58, 0.272]], 0.008, M.LAQUE, LAME);
      zone(-1, { face: [[0.795, 0.200], [0.86, 0.200], [0.93, 0.50], [0.905, 0.50], [0.86, 0.36]], cote: [[-0.1, 0.1], [0.36, 0.1], [0.32, 0.6], [-0.1, 0.6]] }, M.LAQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.05], [1.05, 0.05], [1.05, 0.172], [-0.1, 0.172]] }, M.LAQUE, NOIR);
      cr.plaque(-1, 0.425, 0.26, 0.056, P.PC_AV);
      // Feux : traits sombres qui retombent dans les coins, filet rouge.
      const cR: Pt[] = [[-0.1, 0.4], [0.30, 0.4], [0.46, 0.66], [0.56, 0.775], [0.46, 0.80], [-0.1, 0.81]];
      zone(1, { face: [[-0.1, 0.742], [0.45, 0.736], [0.84, 0.690], [1.05, 0.600], [1.05, 0.775], [0.86, 0.775], [0.46, 0.782], [-0.1, 0.784]], cote: cR }, M.LAQUE, NOIR);
      zone(1, { face: [[0.48, 0.742], [0.84, 0.702], [1.05, 0.630], [1.05, 0.755], [0.86, 0.758], [0.48, 0.768]], cote: cR }, M.FEU, GRENAT);
      trait(1, [[-0.1, 0.770], [0.46, 0.768], [0.86, 0.752], [1.05, 0.735]], 0.014, M.FEU, ECLAT, cR);
      trait(1, [[0.80, 0.712], [0.92, 0.672]], 0.014, M.FEU, ECLAT, cR);
      cr.plaque(1, 0.475, 0.26, 0.056, P.PC_AR);
      // Diffuseur relevé dans les coins, dérives verticales.
      zone(1, { face: [[-0.1, 0.05], [1.05, 0.05], [1.05, 0.470], [0.92, 0.470], [0.80, 0.330], [0.62, 0.262], [0.46, 0.310], [-0.1, 0.310]] }, M.LAQUE, NOIR);
      for (const x of [0.15, 0.32, 0.50]) zone(1, { face: [[x - 0.008, 0.05], [x + 0.008, 0.05], [x + 0.008, 0.285], [x - 0.008, 0.285]] }, M.LAQUE, 0x3b4048);
      // Ouïe d'aile en écaille derrière la roue avant, poignée affleurante.
      flanc(-1, [[1.335, 0.610], [1.500, 0.690], [1.400, 0.700], [1.350, 0.670]], M.LAQUE, NOIR);
      poignee(o, 2.55, 0.780, true);
    },
    pieces: () => { /* becquet pris dans la tôle (profil), rien de rapporté */ },
  },
};
