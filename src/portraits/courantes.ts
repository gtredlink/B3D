// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits des voitures courantes (voituresCourantes.ts) : voir le mode d'emploi en tête d'autoPortraits.ts. */
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { BLANC, CHROME, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

const ORANGE = 0xe8780e, SATIN = 0xb9c0c8, ALU_CLAIR = 0xc5ccd4, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const R = (a0: number, a1: number, b0: number, b1: number): Pt[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
/** Projecteur : cercle clair, lentille dedans. */
const oeil = (o: Outils, x: number, y: number, r: number, cote: Pt[]) => { o.rond(-1, x, y, r * 1.25, r * 1.18, M.CHROME, SATIN, 14, cote); o.rond(-1, x, y, r, r * 0.94, M.PHARE, BLANC, 14, cote); };
/** Antibrouillard rond dans sa niche. */
const antibrouillard = (o: Outils, x: number, y: number, cote: Pt[]) => { o.rond(-1, x, y, 0.040, 0.038, M.CHROME, 0x8b929b, 12, cote); o.rond(-1, x, y, 0.026, 0.025, M.PHARE, 0xdfe6ee, 10, cote); };
/** Barre de toit longitudinale posée au pavillon via `carene.surDessus`. */
function barreToit(o: Outils, d0: number, d1: number, mat: number, coul: number) {
  const { so, c, carene } = o.ca, p = V(0, 0, 0), n = 10;
  for (const s of [-1, 1]) {
    let prec: THREE.Vector3[] | null = null;
    for (let i = 0; i <= n; i++) {
      const d = d0 + ((d1 - d0) * i) / n, z = c.zAv + d, x = carene.vitre(z, carene.haut(z)) * 0.81;
      const ySol = carene.surDessus(z, x, p).y, bout = i === 0 || i === n, h = bout ? 0.008 : 0.032, w = 0.017, ep = 0.019;
      const ring = [V(s * (x - w), ySol + h - ep, z), V(s * (x + w), ySol + h - ep, z), V(s * (x + w), ySol + h, z), V(s * (x - w), ySol + h, z)];
      const S = (q: THREE.Vector3, nx: number, ny: number) => [q.x, q.y, q.z, s * nx, ny, 0, 0, 0, 0];
      if (prec) for (let k = 0; k < 4; k++) {
        const k2 = (k + 1) % 4, nx = k === 1 ? 1 : k === 3 ? -1 : 0, ny = k === 2 ? 1 : k === 0 ? -1 : 0;
        so.facette(S(prec[k], nx, ny), S(ring[k], nx, ny), S(ring[k2], nx, ny), mat, coul);
        so.facette(S(prec[k], nx, ny), S(ring[k2], nx, ny), S(prec[k2], nx, ny), mat, coul);
      }
      if (i === 1 || i === 5 || i === 9) so.geo(new THREE.BoxGeometry(0.024, 0.032, 0.058), M.PLASTIQUE, NOIR, new THREE.Matrix4().makeTranslation(s * x, ySol + 0.007, z));
      prec = ring;
    }
  }
}
/** Facettes posées devant la face avant/arrière via `carene.surFace` (évite de découper la coque pour chaque barrette). */
function lamesFace(o: Outils, sens: number, xs: readonly (readonly [number, number, number, number])[], y0: number, y1: number, av: number, mat: number, coul: number) {
  const { so, carene } = o.ca, p = V(0, 0, 0);
  const zDe = (x: number, y: number) => carene.surFace(sens, Math.max(0, Math.abs(x)), y, p).z + sens * av;
  for (const s of [-1, 1]) for (const [a, b, e, f] of xs) {
    const A = [s * a, y0, zDe(a, y0), 0, 0, sens, 0, 0, 0];
    const B = [s * b, y0, zDe(b, y0), 0, 0, sens, 0, 0, 0];
    const C = [s * e, y1, zDe(e, y1), 0, 0, sens, 0, 0, 0];
    const D = [s * f, y1, zDe(f, y1), 0, 0, sens, 0, 0, 0];
    so.facette(A, B, C, mat, coul); so.facette(A, C, D, mat, coul);
  }
}

/** SUV familial : le compact à cinq places, ou le long à sept places, au pavillon de la couleur de la caisse et au hayon droit. */
const visageVersant = (long: boolean): Portrait["visage"] => (o) => {
  const a = long ? 0.16 : 0;
  const { zone, trait, rond, flanc, cr } = o, caisse = o.ca.couleur;
  // Pavillon noir brillant, montants compris.
  if (!long) zone(-1, { cote: [[1.84, 1.460], [2.10, 1.552], [2.48, 1.572], [3.20, 1.550], [3.96, 1.455], [4.10, 1.720], [1.90, 1.720]] }, M.LAQUE, NOIR);
  // Jonc chromé supérieur de vitrage courant le long du pavillon jusqu'à la custode.
  flanc(-1, long ? [[2.18, 1.506], [4.02, 1.492], [4.02, 1.515], [2.18, 1.532]] : [[2.18, 1.504], [3.86, 1.400], [3.86, 1.425], [2.18, 1.530]], M.CHROME, ALU_CLAIR);
  // Grande calandre trapézoïdale inversée à entourage chromé et damier de tirets satinés.
  zone(-1, { face: [[-0.1, 0.560], [0.390, 0.575], [0.465, 0.680], [0.495, 0.855], [0.440, 0.905], [-0.1, 0.920]] }, M.CHROME, CHROME);
  zone(-1, { face: [[-0.1, 0.588], [0.368, 0.600], [0.435, 0.690], [0.462, 0.840], [0.415, 0.880], [-0.1, 0.892]] }, M.PLASTIQUE, NOIR);
  for (const y of [0.630, 0.680, 0.730, 0.780, 0.830]) {
    const l = 0.34 + (y - 0.60) * 0.34, xs: [number, number, number, number][] = [];
    for (let x = 0.06; x < l; x += 0.088) xs.push([x, Math.min(l, x + 0.044), Math.min(l, x + 0.044), x]);
    if (xs.length) lamesFace(o, -1, xs, y - 0.008, y + 0.008, 0.014, M.CHROME, ALU_CLAIR);
  }
  lamesFace(o, -1, [[0, 0.044, 0.044, 0]], 0.700, 0.790, 0.018, M.CHROME, CHROME);
  // Phares effilés échancrés par un croc couleur caisse au bas.
  const cote: Pt[] = [[-0.1, 0.70], [0.22, 0.72], [0.46, 0.87], [0.42, 0.94], [-0.1, 0.94]];
  zone(-1, { face: [[0.50, 0.785], [0.60, 0.745], [0.76, 0.765], [1.0, 0.820], [1.0, 0.945], [0.66, 0.915], [0.51, 0.865]], cote }, M.LAQUE, GRIS_NOIR);
  zone(-1, { face: [[0.525, 0.798], [0.61, 0.768], [0.74, 0.782], [0.85, 0.825], [0.85, 0.905], [0.67, 0.895], [0.53, 0.855]], cote }, M.CHROME, 0x9aa4ae);
  rond(-1, 0.60, 0.835, 0.036, 0.034, M.PHARE, BLANC, 8, cote); rond(-1, 0.745, 0.848, 0.040, 0.038, M.PHARE, BLANC, 8, cote);
  lamesFace(o, -1, [[0.52, 0.83, 0.83, 0.52]], 0.872, 0.888, 0.016, M.PHARE, BLANC);
  // Croc couleur caisse entamant le bord inférieur du phare.
  zone(-1, { face: [[0.640, 0.740], [0.705, 0.748], [0.688, 0.805], [0.652, 0.800]], cote }, M.PEINTURE, caisse);
  zone(-1, { cote: [[0.34, 0.815], [0.43, 0.860], [0.41, 0.880], [0.34, 0.855]] }, M.CLIGNO, ORANGE);
  // Sabre chromé soulignant la jonction aile/capot.
  flanc(-1, [[0.46, 0.940], [1.20, 1.070], [1.20, 1.092], [0.46, 0.962]], M.CHROME, ALU_CLAIR);
  // Prise d'air basse et large sabot gris satiné.
  zone(-1, { face: [[-0.1, 0.285], [0.52, 0.295], [0.62, 0.390], [0.54, 0.445], [-0.1, 0.455]] }, M.PLASTIQUE, NOIR);
  zone(-1, { face: [[-0.1, 0.14], [0.88, 0.14], [0.88, 0.245], [0.58, 0.285], [-0.1, 0.295]] }, M.CHROME, 0x9aa2ab);
  const bas: Pt[] = R(-0.1, 0.40, 0.26, 0.62);
  zone(-1, { face: [[0.68, 0.340], [0.88, 0.355], [0.90, 0.505], [0.72, 0.490]], cote: bas }, M.PLASTIQUE, NOIR);
  rond(-1, 0.77, 0.415, 0.032, 0.030, M.PHARE, 0xdfe6ee, 8, bas);
  cr.plaque(-1, 0.505, 0.26, 0.056, P.PC_AV);
  // Bandeau noir brillant pleine largeur à l'arrière avec trois griffes rouges inclinées de chaque côté.
  const cf: Pt[] = [[-0.1, 0.96], [0.24, 0.98], [0.44, 1.09], [0.38, 1.17], [-0.1, 1.17]];
  zone(1, { face: [[-0.1, 1.005], [0.48, 1.000], [0.56, 0.985], [1.0, 0.985], [1.0, 1.170], [0.58, 1.160], [-0.1, 1.160]], cote: cf }, M.LAQUE, NOIR);
  for (const x of [0.515, 0.600, 0.685]) zone(1, { face: [[x, 1.018], [x + 0.044, 1.018], [x + 0.068, 1.142], [x + 0.024, 1.142]], cote: cf }, M.FEU, VIF);
  zone(1, { face: R(0.86, 1.0, 0.98, 1.17), cote: [[0.24, 1.010], [0.36, 1.065], [0.34, 1.115], [0.24, 1.100]] }, M.CLIGNO, ORANGE);
  cr.plaque(1, 0.855, 0.26, 0.056, P.PC_AR);
  // Bouclier arrière noir épais à sabot gris satiné et canules chromées.
  zone(1, { face: [[-0.1, 0.14], [1.05, 0.14], [1.05, 0.440], [0.76, 0.495], [-0.1, 0.505]], cote: [[-0.1, 0], [0.48, 0], [0.44, 0.40], [-0.1, 0.49]] }, M.PLASTIQUE, GRIS_NOIR);
  zone(1, { face: [[-0.1, 0.16], [0.66, 0.16], [0.62, 0.305], [-0.1, 0.315]] }, M.CHROME, 0x9aa2ab);
  zone(1, { face: [[0.68, 0.415], [0.84, 0.415], [0.84, 0.455], [0.68, 0.455]] }, M.FEU, 0x9a1018);
  // Bas de porte gainé noir à insert chromé.
  flanc(-1, [[1.32, 0.06], [3.14 + a, 0.06], [3.14 + a, 0.360], [1.32, 0.345]], M.PLASTIQUE, GRIS_NOIR);
  flanc(-1, [[1.40, 0.380], [3.08 + a, 0.395], [3.08 + a, 0.422], [1.40, 0.406]], M.CHROME, ALU_CLAIR);
};

export const COURANTES: Record<string, Portrait> = {
  mirabelle: {
    // Citadine galbée : bandeau noir d'un phare à l'autre, hanches rondes, vitre arrière qui remonte en virgule, bas de porte gainé.
    archesPleines: true, pli: 0.012, sansPoignee: "arriere",
    creux: [[1.95, 0.42, 0.70, 0.11, 0.016]],
    profil: [[0, 0.555], [0.05, 0.680, 0.03], [0.20, 0.778, 0.09], [0.60, 0.888, 0.25], [1.12, 0.985, 0.05], [1.82, 1.350, 0.20], [2.32, 1.448, 0.40], [2.90, 1.426, 0.35], [3.50, 1.336, 0.08], [3.80, 1.035, 0.08], [3.96, 0.915, 0.05], [4.062, 0.745]],
    vitres: [[1.24, 0.950], [1.82, 1.268], [2.07, 1.338], [2.45, 1.352], [2.95, 1.322], [3.24, 1.255], [3.34, 1.180], [3.20, 1.085], [2.30, 0.982]],
    montants: [[2.30, 2.36, 0.042], [3.26, 3.10, 0.10]], porte: 2.28,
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
      zone(1, { face: [[0.34, 0.815], [0.50, 0.745], [1.0, 0.740], [1.0, 0.960], [0.60, 0.925], [0.42, 0.880]], cote: cf }, M.FEU, 0x7c0d14);
      zone(1, { face: [[0.53, 0.770], [1.0, 0.762], [1.0, 0.835], [0.56, 0.835]], cote: cf }, M.FEU, VIF); zone(1, { face: [[0.40, 0.818], [0.50, 0.772], [0.53, 0.835], [0.47, 0.862]], cote: cf }, M.CHROME, 0xd9c9ca);
      zone(1, { face: [[0.60, 0.862], [1.0, 0.870], [1.0, 0.925], [0.64, 0.900]], cote: cf }, M.FEU, ROUGE); zone(1, { cote: [[0.30, 0.800], [0.40, 0.850], [0.38, 0.890], [0.30, 0.880]] }, M.CLIGNO, 0xc2540e);
      rond(1, 0, 0.850, 0.050, 0.050, M.CHROME, CHROME, 12);
      trait(1, [[-0.1, 0.640], [0.52, 0.645], [0.62, 0.740]], 0.006, M.PLASTIQUE, NOIR);
      zone(1, { face: [[-0.1, 0.1], [0.84, 0.1], [0.78, 0.270], [0.52, 0.335], [-0.1, 0.345]] }, M.PLASTIQUE, GRIS_NOIR);
      for (const x of [0.66]) zone(1, { face: R(x, x + 0.12, 0.345, 0.370) }, M.FEU, 0x9a1018);
      cr.plaque(1, 0.510, 0.26, 0.056, P.PC_AR);
      // Poignée arrière cachée au bout du vitrage.
      flanc(-1, [[3.19, 1.120], [3.275, 1.150], [3.265, 1.172], [3.175, 1.142]], M.CHROME, 0x3a3f46);
      // Protection de bas de porte à jonc clair.
      flanc(-1, [[1.42, 0.255], [2.96, 0.295], [2.90, 0.385], [1.60, 0.315]], M.PLASTIQUE, NOIR); flanc(-1, [[1.60, 0.315], [2.90, 0.385], [2.90, 0.398], [1.60, 0.328]], M.CHROME, SATIN);
    },
    pieces: (o) => o.visiere(3.38, 3.60, -0.014, 0.028, -0.02, M.PEINTURE, o.ca.couleur),
  },
  pastille: {
    // Tout en rondeurs : feux de jour minces en haut, projecteurs en galet au milieu, coussins dans les portes, pavillon d'une autre teinte.
    levreBrute: true, lisereArche: 0.045, pli: 0.010,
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
      zone(1, { face: [[0.48, 0.745], [0.56, 0.705], [0.78, 0.705], [1.0, 0.745], [1.0, 0.880], [0.76, 0.905], [0.56, 0.895], [0.48, 0.850]], cote: cf }, M.FEU, 0x5e0b11);
      zone(1, { face: [[0.525, 0.760], [0.58, 0.732], [0.80, 0.735], [0.80, 0.872], [0.58, 0.868], [0.525, 0.840]], cote: cf }, M.FEU, VIF); zone(1, { face: [[0.575, 0.778], [0.74, 0.778], [0.74, 0.828], [0.575, 0.828]], cote: cf }, M.FEU, 0x3a0a0e);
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
      zone(1, { face: [[0.56, 0.690], [1.0, 0.670], [1.0, 0.960], [0.66, 0.940], [0.55, 0.900]], cote: cf }, M.FEU, 0x7c0d14);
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
      zone(1, { face: [[0.40, 0.790], [0.56, 0.725], [1.0, 0.715], [1.0, 0.930], [0.62, 0.900], [0.44, 0.875]], cote: cf }, M.FEU, 0x5e0b11);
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
  versant: {
    // SUV familial au capot haut et plat : calandre à damier, phares échancrés par un croc caisse, pavillon noir à sabre chromé, bandeau arrière à trois griffes inclinées.
    levreBrute: true, pli: 0.014,
    lunette: { face: [[-0.1, 1.175], [0.635, 1.175], [0.640, 1.210], [0.560, 1.495], [-0.1, 1.505]] },
    profil: [[0, 0.690], [0.05, 0.840, 0.03], [0.16, 0.930, 0.08], [0.56, 1.030, 0.22], [1.22, 1.104, 0.05], [1.96, 1.510, 0.20], [2.46, 1.624, 0.42], [3.20, 1.610, 0.36], [3.96, 1.525, 0.08], [4.24, 1.210, 0.07], [4.37, 1.115, 0.05], [4.447, 0.880]],
    vitres: [[1.36, 1.095], [1.96, 1.430], [2.24, 1.508], [2.62, 1.522], [3.30, 1.502], [3.70, 1.455], [3.86, 1.380], [3.74, 1.195], [2.56, 1.125]],
    montants: [[2.54, 2.58, 0.048], [3.32, 3.36, 0.022]], porte: 2.52,
    visage: visageVersant(false),
    pieces: (o) => {
      o.visiere(3.96, 4.18, -0.014, 0.034, -0.02, M.LAQUE, NOIR);
      o.sortie(0.56, 0.250, 0.038, 0.025, 1.45);
    },
  },
  versant7: {
    // Version longue à sept places : même face, pavillon étiré presque plat, troisième rangée vitrée, hayon droit.
    levreBrute: true, pli: 0.014,
    lunette: { face: [[-0.1, 1.185], [0.645, 1.185], [0.650, 1.220], [0.590, 1.530], [-0.1, 1.540]] },
    profil: [[0, 0.690], [0.05, 0.840, 0.03], [0.16, 0.930, 0.08], [0.56, 1.030, 0.22], [1.22, 1.104, 0.05], [1.96, 1.510, 0.20], [2.46, 1.628, 0.42], [3.45, 1.640, 0.40], [4.30, 1.590, 0.07], [4.50, 1.215, 0.06], [4.585, 1.115, 0.05], [4.641, 0.880]],
    vitres: [[1.36, 1.095], [1.96, 1.430], [2.24, 1.510], [2.70, 1.530], [3.45, 1.526], [4.06, 1.494], [4.24, 1.410], [4.22, 1.215], [2.64, 1.128]],
    montants: [[2.60, 2.65, 0.048], [3.50, 3.56, 0.034]], porte: 2.58,
    visage: visageVersant(true),
    pieces: (o) => {
      o.visiere(4.28, 4.44, -0.010, 0.030, -0.02, M.LAQUE, NOIR);
      o.sortie(0.56, 0.250, 0.038, 0.025, 1.45);
    },
  },
  plai: {
    // SUV robuste et carré : calandre à deux rangées de blocs chromés, sabots gris satinés, enjoliveur vertical d'aile, barres de toit, feux carrés à croix.
    archesPeintes: true, pli: 0.012,
    lunette: { face: [[-0.1, 1.175], [0.615, 1.175], [0.620, 1.210], [0.550, 1.500], [-0.1, 1.510]] },
    profil: [[0, 0.720], [0.05, 0.870, 0.03], [0.15, 0.960, 0.07], [0.54, 1.055, 0.20], [1.18, 1.122, 0.05], [1.88, 1.535, 0.16], [2.36, 1.650, 0.40], [3.26, 1.640, 0.35], [3.92, 1.565, 0.07], [4.16, 1.210, 0.06], [4.28, 1.115, 0.05], [4.341, 0.880]],
    vitres: [[1.32, 1.110], [1.88, 1.445], [2.14, 1.522], [2.56, 1.542], [3.26, 1.532], [3.62, 1.495], [3.74, 1.405], [3.64, 1.185], [2.44, 1.125]],
    montants: [[2.44, 2.48, 0.052], [3.16, 3.25, 0.055, true]], porte: 2.42,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      // Calandre rectangulaire large à deux rangées de barrettes chromées.
      zone(-1, { face: [[-0.1, 0.700], [0.460, 0.700], [0.475, 0.910], [-0.1, 0.920]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.765, 0.850]) {
        const xs: [number, number, number, number][] = [];
        for (let x = 0.06; x < 0.43; x += 0.095) xs.push([x, x + 0.064, x + 0.064, x]);
        lamesFace(o, -1, xs, y - 0.012, y + 0.012, 0.014, M.CHROME, ALU_CLAIR);
      }
      rond(-1, 0, 0.808, 0.050, 0.054, M.CHROME, CHROME, 6);
      // Phares rectangulaires aux coins avec signature de jour horizontale basse.
      const cote: Pt[] = [[-0.1, 0.68], [0.22, 0.695], [0.40, 0.835], [0.36, 0.935], [-0.1, 0.935]];
      zone(-1, { face: [[0.478, 0.715], [0.640, 0.705], [1.0, 0.735], [1.0, 0.930], [0.660, 0.925], [0.482, 0.895]], cote }, M.LAQUE, 0x23272e);
      zone(-1, { face: [[0.500, 0.732], [0.645, 0.722], [0.835, 0.745], [0.835, 0.905], [0.660, 0.902], [0.502, 0.875]], cote }, M.CHROME, 0x9aa4ae);
      oeil(o, 0.590, 0.822, 0.044, cote); oeil(o, 0.740, 0.832, 0.046, cote);
      trait(-1, [[0.505, 0.740], [0.830, 0.752]], 0.015, M.PHARE, BLANC, cote);
      zone(-1, { cote: [[0.24, 0.815], [0.34, 0.840], [0.32, 0.895], [0.24, 0.895]] }, M.CLIGNO, ORANGE);
      // Bouclier noir et large sabot gris satiné avant.
      zone(-1, { face: [[-0.1, 0.16], [0.90, 0.16], [0.90, 0.360], [0.60, 0.410], [-0.1, 0.420]] }, M.PLASTIQUE, GRIS_NOIR);
      zone(-1, { face: [[-0.1, 0.17], [0.48, 0.17], [0.54, 0.355], [0.48, 0.425], [-0.1, 0.435]] }, M.CHROME, 0xa8b0b8);
      for (const y of [0.24, 0.30, 0.36]) lamesFace(o, -1, [[0, 0.42, 0.42, 0]], y - 0.005, y + 0.005, 0.014, M.PLASTIQUE, 0x2b2f36);
      const bas: Pt[] = R(-0.1, 0.38, 0.25, 0.58);
      zone(-1, { face: [[0.62, 0.340], [0.84, 0.350], [0.85, 0.475], [0.62, 0.465]], cote: bas }, M.PLASTIQUE, NOIR);
      antibrouillard(o, 0.735, 0.408, bas);
      cr.plaque(-1, 0.525, 0.26, 0.056, P.PC_AV);
      // Feux arrière carrés aux coins à croix lumineuse / quatre carrés rouges.
      const cf: Pt[] = [[-0.1, 0.82], [0.22, 0.84], [0.34, 1.04], [0.30, 1.12], [-0.1, 1.12]];
      zone(1, { face: [[0.560, 0.855], [1.0, 0.845], [1.0, 1.115], [0.600, 1.110], [0.555, 1.060]], cote: cf }, M.FEU, 0x560a10);
      zone(1, { face: R(0.585, 0.785, 0.880, 1.080), cote: cf }, M.FEU, VIF);
      zone(1, { face: R(0.585, 0.785, 0.968, 0.992), cote: cf }, M.CHROME, 0xe8dede);
      zone(1, { face: R(0.674, 0.698, 0.880, 1.080), cote: cf }, M.CHROME, 0xe8dede);
      zone(1, { cote: [[0.20, 0.920], [0.30, 0.945], [0.28, 1.030], [0.20, 1.030]] }, M.CLIGNO, ORANGE);
      // Bandeau de poignée noir au-dessus de la plaque arrière.
      zone(1, { face: [[-0.1, 0.860], [0.290, 0.860], [0.295, 0.925], [-0.1, 0.925]] }, M.PLASTIQUE, NOIR);
      cr.plaque(1, 0.720, 0.26, 0.056, P.PC_AR);
      // Bouclier arrière noir mat et large sabot gris satiné.
      zone(1, { face: [[-0.1, 0.16], [1.05, 0.16], [1.05, 0.455], [0.72, 0.505], [-0.1, 0.515]], cote: [[-0.1, 0], [0.46, 0], [0.42, 0.40], [-0.1, 0.49]] }, M.PLASTIQUE, GRIS_NOIR);
      zone(1, { face: [[-0.1, 0.18], [0.56, 0.18], [0.50, 0.390], [-0.1, 0.405]] }, M.CHROME, 0xa8b0b8);
      zone(1, { face: R(0.64, 0.79, 0.415, 0.448) }, M.FEU, 0x9a1018);
      // Enjoliveur plastique noir vertical caractéristique derrière l'aile avant + bas de caisse.
      flanc(-1, [[1.23, 0.540], [1.33, 0.540], [1.36, 0.965], [1.26, 0.990]], M.PLASTIQUE, NOIR);
      flanc(-1, [[1.24, 0.06], [3.08, 0.06], [3.08, 0.310], [1.24, 0.295]], M.PLASTIQUE, GRIS_NOIR);
    },
    pieces: (o) => {
      barreToit(o, 1.98, 3.80, M.CHROME, ALU_CLAIR);
      o.visiere(3.88, 4.08, -0.010, 0.028, -0.02, M.PEINTURE, o.ca.couleur);
      o.sortie(0.56, 0.240, 0.036, 0.02, 1, true);
    },
  },
  biglia: {
    // Galet rétro 3 portes : doubles yeux ronds, moustache chromée, bouclier lisse à sourire, feux verticaux pleins à bandes blanches.
    archesPleines: true, pli: 0.010,
    lunette: { face: [[-0.1, 1.040], [0.530, 1.040], [0.555, 1.070], [0.480, 1.330], [-0.1, 1.350]] },
    profil: [[0.000, 0.625], [0.035, 0.745, 0.03], [0.110, 0.835, 0.07], [0.280, 0.905, 0.16], [0.540, 0.960, 0.22], [0.820, 1.010, 0.05], [1.480, 1.375, 0.18], [1.900, 1.488, 0.40], [2.460, 1.472, 0.35], [2.980, 1.385, 0.12], [3.320, 1.000, 0.12], [3.465, 0.880, 0.05], [3.546, 0.740]],
    vitres: [[0.940, 0.960], [1.480, 1.295], [1.740, 1.380], [2.100, 1.402], [2.400, 1.370], [2.560, 1.305], [2.660, 1.210], [2.680, 1.115], [2.635, 1.040], [2.555, 0.998], [1.940, 0.970]],
    montants: [[2.080, 2.130, 0.042]], porte: 2.060,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      // Grands phares ronds + petits feux de jour ronds juste dessous.
      const cote: Pt[] = [[-0.1, 0.42], [0.46, 0.42], [0.46, 0.95], [-0.1, 0.95]];
      for (const [r, m, c] of [[0.114, M.CHROME, CHROME], [0.100, M.CHROME, 0x76808a], [0.084, M.CHROME, 0xd8dee4], [0.054, M.PHARE, BLANC]] as const) rond(-1, 0.585, 0.735, r, r, m, c, 20, cote);
      for (const [r, m, c] of [[0.068, M.CHROME, CHROME], [0.056, M.CHROME, 0x8a939e], [0.040, M.PHARE, BLANC]] as const) rond(-1, 0.610, 0.540, r, r, m, c, 18, cote);
      rond(-1, 0.655, 0.620, 0.022, 0.022, M.CLIGNO, ORANGE, 12, cote);
      // Moustache chromée horizontale de part et d'autre de l'écusson central rond rouge et chrome.
      zone(-1, { face: [[-0.1, 0.652], [0.320, 0.658], [0.335, 0.674], [0.315, 0.688], [-0.1, 0.684]] }, M.PLASTIQUE, NOIR);
      lamesFace(o, -1, [[0.048, 0.340, 0.340, 0.048]], 0.674, 0.700, 0.012, M.CHROME, 0xd8dfe6);
      rond(-1, 0, 0.678, 0.058, 0.062, M.CHROME, CHROME, 16);
      rond(-1, 0, 0.678, 0.044, 0.048, M.LAQUE, 0x9b1a22, 16);
      // Fine barre chromée de bouclier et bouche basse souriante lisse (sans narines sportives).
      zone(-1, { face: [[-0.1, 0.275], [0.420, 0.285], [0.480, 0.340], [0.420, 0.395], [-0.1, 0.400]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.315, 0.355]) trait(-1, [[-0.1, y], [0.435, y]], 0.009, M.PLASTIQUE, 0x3b4048);
      trait(-1, [[0.490, 0.445], [0.680, 0.455]], 0.018, M.CHROME, CHROME);
      cr.plaque(-1, 0.470, 0.24, 0.054, P.PC_AV);
      // Feux arrière verticaux pleins à bandes horizontales blanches (bien distincts de colibri).
      const cf: Pt[] = [[-0.1, 0.62], [0.24, 0.62], [0.31, 0.88], [0.32, 1.00], [-0.1, 1.00]];
      const bloc: Pt[] = [[0.520, 0.715], [0.655, 0.720], [0.695, 0.765], [0.685, 0.925], [0.645, 0.960], [0.550, 0.955], [0.515, 0.905]];
      zone(1, { face: bloc, cote: cf }, M.CHROME, CHROME);
      zone(1, { face: [[0.532, 0.728], [0.644, 0.733], [0.680, 0.772], [0.672, 0.916], [0.638, 0.946], [0.560, 0.942], [0.528, 0.898]], cote: cf }, M.FEU, VIF);
      for (const y of [0.785, 0.875]) trait(1, [[0.545, y], [0.655, y]], 0.022, M.CHROME, 0xe8e8e4, cf);
      zone(1, { face: R(0.555, 0.645, 0.815, 0.848), cote: cf }, M.CLIGNO, ORANGE);
      // Poignée de hayon chromée et baguette chromée de pare-chocs arrière.
      zone(1, { face: [[-0.1, 0.855], [0.185, 0.855], [0.210, 0.890], [-0.1, 0.898]] }, M.CHROME, CHROME);
      trait(1, [[-0.1, 0.565], [0.50, 0.570], [0.52, 0.715]], 0.006, M.PLASTIQUE, NOIR);
      trait(1, [[0.460, 0.435], [0.680, 0.440]], 0.018, M.CHROME, CHROME);
      zone(1, { face: R(0.495, 0.610, 0.345, 0.372) }, M.FEU, 0x9a1018);
      cr.plaque(1, 0.765, 0.24, 0.054, P.PC_AR);
      // Lèche-vitre chromé sur le profil.
      flanc(-1, [[0.940, 0.955], [2.555, 0.992], [2.555, 1.012], [0.940, 0.974]], M.CHROME, CHROME);
    },
    pieces: (o) => o.sortie(0.46, 0.235, 0.030, 0.02, 1, true),
  },
  rainette: {
    // Mini monovolume 1993 au regard de grenouille : phares globuleux demi-ronds, clignotants orange aux coins, 3 ouïes asymétriques sur le capot, pare-chocs gris anthracite bruts.
    archesPleines: true, pli: 0.008, retro: [1, 0.13],
    lunette: { face: [[-0.1, 0.940], [0.540, 0.940], [0.560, 0.975], [0.490, 1.290], [-0.1, 1.310]] },
    profil: [[0, 0.540], [0.04, 0.655, 0.03], [0.14, 0.720, 0.06], [0.44, 0.800, 0.14], [0.72, 0.868, 0.05], [1.48, 1.345, 0.16], [1.94, 1.423, 0.38], [2.56, 1.415, 0.34], [3.08, 1.350, 0.08], [3.26, 0.960, 0.06], [3.38, 0.830, 0.04], [3.433, 0.630]],
    vitres: [[0.84, 0.870], [1.48, 1.258], [1.74, 1.330], [2.16, 1.342], [2.68, 1.326], [2.94, 1.275], [3.04, 1.150], [2.96, 0.940], [1.98, 0.895]],
    montants: [[2.05, 2.07, 0.060, true]], porte: 2.00,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      // Regard de grenouille : demi-lunes posées sur le pare-chocs, bande orange en bas.
      const cote: Pt[] = [[-0.1, 0.46], [0.40, 0.46], [0.42, 0.74], [0.36, 0.86], [-0.1, 0.86]];
      const lune = (r: number, h: number): Pt[] => [[0.600 - r, 0.478], ...Array.from({ length: 11 }, (_, i): Pt => { const t = Math.PI * (1 - i / 10); return [0.600 + Math.cos(t) * r, 0.560 + Math.sin(t) * h]; }), [0.600 + r, 0.478]];
      zone(-1, { face: lune(0.126, 0.186), cote }, M.PLASTIQUE, 0x2a2e35);
      zone(-1, { face: lune(0.112, 0.170), cote }, M.CHROME, 0xc3ccd5);
      rond(-1, 0.600, 0.626, 0.074, 0.072, M.PHARE, BLANC, 16, cote);
      zone(-1, { face: R(0.489, 0.711, 0.484, 0.534), cote }, M.CLIGNO, ORANGE);
      // Épais pare-chocs avant gris anthracite brut enveloppant avec fente basse souriante.
      zone(-1, { face: [[-0.1, 0.16], [0.90, 0.16], [0.90, 0.455], [0.58, 0.475], [-0.1, 0.480]], cote: [[-0.1, 0.14], [0.42, 0.14], [0.40, 0.44], [-0.1, 0.48]] }, M.PLASTIQUE, 0x454a52);
      zone(-1, { face: [[-0.1, 0.255], [0.460, 0.260], [0.510, 0.305], [0.450, 0.340], [-0.1, 0.345]] }, M.PLASTIQUE, 0x16181c);
      rond(-1, 0, 0.585, 0.036, 0.040, M.CHROME, CHROME, 4);
      cr.plaque(-1, 0.405, 0.25, 0.054, P.PC_AV);
      // Feux en quart de lune aux coins, posés sur le pare-chocs : coiffe fumée, bas rouge, clignotant rond.
      const cf: Pt[] = [[-0.1, 0.44], [0.30, 0.44], [0.28, 0.70], [0.20, 0.79], [-0.1, 0.79]];
      const quart = (e: number): Pt[] => [[0.560 + e, 0.44], [0.560 + e, 0.640 - e], [0.585 + e, 0.720 - e], [0.650, 0.768 - e], [0.740, 0.775 - e], [1.1, 0.735 - e], [1.1, 0.44]];
      zone(1, { face: quart(0), cote: cf }, M.FEU, 0x4a2226);
      zone(1, { face: [[0.572, 0.44], [0.572, 0.690], [1.1, 0.690], [1.1, 0.44]], cote: cf }, M.FEU, ROUGE);
      rond(1, 0.668, 0.610, 0.042, 0.040, M.CLIGNO, ORANGE, 14, cf);
      // Hayon presque vertical et épais pare-chocs arrière gris anthracite brut.
      trait(1, [[-0.1, 0.540], [0.54, 0.545], [0.57, 0.890]], 0.007, M.PLASTIQUE, NOIR);
      zone(1, { face: [[-0.1, 0.16], [0.95, 0.16], [0.95, 0.450], [0.60, 0.470], [-0.1, 0.475]], cote: [[-0.1, 0.14], [0.44, 0.14], [0.42, 0.43], [-0.1, 0.47]] }, M.PLASTIQUE, 0x454a52);
      cr.plaque(1, 0.600, 0.25, 0.054, P.PC_AR);
      // Baguette latérale gris brut entre les deux roues.
      flanc(-1, [[0.96, 0.415], [2.62, 0.435], [2.62, 0.475], [0.96, 0.455]], M.PLASTIQUE, 0x454a52);
    },
    pieces: (o) => {
      // Trois ouïes d'aération noires asymétriques côté passager sur le capot court.
      const { so, c, carene } = o.ca, p = V(0, 0, 0);
      for (const x of [0.22, 0.31, 0.40]) {
        const z = c.zAv + 0.50, y = carene.surDessus(z, x, p).y + 0.004;
        so.geo(new THREE.BoxGeometry(0.052, 0.012, 0.145), M.PLASTIQUE, NOIR, new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.24, 0, 0)), V(1, 1, 1)));
      }
      o.sortie(0.45, 0.220, 0.028, 0.02, 1, true);
    },
  },
  noisette: {
    // Micro-citadine 5 portes toute ronde : phares en goutte hauts, bouche basse trapézoïdale, hayon entièrement en verre noir brillant, feux verticaux en boomerang.
    archesPleines: true, pli: 0.009,
    lunette: { face: [[-0.1, 0.655], [0.560, 0.655], [0.585, 0.720], [0.510, 1.320], [-0.1, 1.345]] },
    profil: [[0, 0.560], [0.04, 0.695, 0.03], [0.15, 0.800, 0.08], [0.46, 0.895, 0.18], [0.795, 0.948, 0.05], [1.515, 1.380, 0.18], [1.955, 1.470, 0.40], [2.56, 1.460, 0.35], [3.095, 1.390, 0.08], [3.26, 1.000, 0.06], [3.38, 0.870, 0.05], [3.435, 0.680]],
    vitres: [[0.92, 0.940], [1.50, 1.295], [1.76, 1.372], [2.16, 1.392], [2.68, 1.374], [2.95, 1.322], [3.04, 1.205], [2.97, 1.005], [2.04, 0.960]],
    montants: [[2.06, 2.11, 0.048], [2.72, 2.77, 0.022]], porte: 2.04,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      // Grands phares globuleux en goutte remontant sur le capot court.
      const cote: Pt[] = [[-0.1, 0.52], [0.22, 0.54], [0.48, 0.78], [0.42, 0.89], [-0.1, 0.89]];
      zone(-1, { face: [[0.430, 0.635], [0.600, 0.605], [0.790, 0.660], [0.810, 0.825], [0.660, 0.880], [0.455, 0.810]], cote }, M.PLASTIQUE, 0x262a30);
      zone(-1, { face: [[0.448, 0.650], [0.598, 0.624], [0.772, 0.676], [0.790, 0.814], [0.658, 0.862], [0.472, 0.798]], cote }, M.CHROME, 0xd2d8e0);
      oeil(o, 0.578, 0.718, 0.066, cote); oeil(o, 0.705, 0.752, 0.044, cote);
      zone(-1, { face: [[0.648, 0.792], [0.782, 0.792], [0.766, 0.858], [0.642, 0.848]], cote }, M.CLIGNO, ORANGE);
      // Nez souriant lisse sans calandre haute, large bouche trapézoïdale basse.
      rond(-1, 0, 0.665, 0.040, 0.036, M.CHROME, CHROME, 8);
      zone(-1, { face: [[-0.1, 0.235], [0.485, 0.240], [0.560, 0.340], [0.435, 0.440], [-0.1, 0.455]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.295, 0.355, 0.405]) trait(-1, [[-0.1, y], [0.470, y]], 0.010, M.PLASTIQUE, 0x353941);
      zone(-1, { face: [[0.610, 0.315], [0.800, 0.330], [0.815, 0.405], [0.615, 0.395]], cote: R(-0.1, 0.36, 0.26, 0.46) }, M.PLASTIQUE, 0x262930);
      cr.plaque(-1, 0.505, 0.25, 0.054, P.PC_AV);
      // Hayon entièrement en verre noir brillant (descendant jusqu'au bouclier) encadré de deux hauts feux verticaux en boomerang translucides.
      zone(1, { face: [[-0.1, 0.615], [0.560, 0.615], [0.590, 0.720], [0.560, 1.320], [-0.1, 1.345]] }, M.LAQUE, NOIR);
      const cf: Pt[] = [[-0.1, 0.66], [0.20, 0.68], [0.34, 0.96], [0.30, 1.24], [-0.1, 1.24]];
      zone(1, { face: [[0.565, 0.680], [0.765, 0.675], [0.790, 0.900], [0.735, 1.220], [0.615, 1.220], [0.560, 0.940]], cote: cf }, M.CHROME, 0xd4dae2);
      rond(1, 0.665, 0.795, 0.068, 0.072, M.FEU, VIF, 14, cf);
      rond(1, 0.672, 0.945, 0.062, 0.068, M.FEU, ROUGE, 14, cf);
      rond(1, 0.668, 1.115, 0.048, 0.056, M.CLIGNO, ORANGE, 12, cf);
      // Bouclier arrière bombé couleur caisse avec plaque centrée.
      cr.plaque(1, 0.445, 0.25, 0.054, P.PC_AR);
      zone(1, { face: [[-0.1, 0.16], [0.82, 0.16], [0.80, 0.245], [-0.1, 0.255]] }, M.PLASTIQUE, GRIS_NOIR);
      flanc(-1, [[0.98, 0.425], [2.66, 0.445], [2.66, 0.480], [0.98, 0.460]], M.PLASTIQUE, GRIS_NOIR);
    },
    pieces: (o) => o.sortie(0.45, 0.225, 0.028, 0.02, 1, true),
  },
};
