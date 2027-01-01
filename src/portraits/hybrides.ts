// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits des hybrides japonaises : bouche basse, échappement caché. Mode d'emploi en tête d'autoPortraits.ts. */
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { filet, filetFace, jointFace, filetFlanc, rect, sombre } from "./italiennes.ts";
import { BLANC, CHROME, GRENAT, NOIR, VIF } from "./teintes.ts";

const AMBRE = 0xe8780e, BRUT = 0x1c1e22;

/** Trappe à carburant ou de charge : filet arrondi sur l'aile arrière, d'un seul côté (-1 gauche, 1 droite) ; [d, y] centre, demi-longueur, demi-hauteur. */
export function trappe(o: Outils, cote: -1 | 1, d: number, y: number, a: number, b: number, coul: number) {
  const { so, c, carene } = o.ca, n = 16, p = new THREE.Vector3();
  const P3 = (i: number, k: number) => { const u = (i / n) * Math.PI * 2, f = (x: number) => Math.sign(x) * Math.abs(x) ** 0.5; carene.surFlanc(c.zAv + d + a * k * f(Math.cos(u)), y + b * k * f(Math.sin(u)), p); return [cote * (p.x + 0.003), p.y, p.z, cote, 0, 0, 0, 0, 0]; };
  const e = 1 - 0.006 / Math.min(a, b);
  for (let i = 0; i < n; i++) { const A = P3(i, 1), B = P3(i + 1, 1), C = P3(i + 1, e), D = P3(i, e); so.facette(A, B, C, M.PLASTIQUE, coul); so.facette(A, C, D, M.PLASTIQUE, coul); }
}

/** Cinquième génération, commune à l'hybride simple et à la rechargeable. Cotes relevées sur une photo de profil, perspective corrigée (.reprise/photo.mjs). */
const SHIZUKU5: Portrait = { archesPleines: true, levreBrute: true, sansPoignee: "arriere", lisereArche: 0.042, sansAntenne: true, retro: [1.25, 0.27],
    // Flèche : une seule ligne du nez au sommet, placé derrière le montant central, puis une poupe haute coupée net.
    profil: [[0, 0.645], [0.05, 0.70, 0.03], [0.353, 0.862, 0.15], [0.609, 0.935, 0.2], [0.865, 1.0, 0.2], [1.364, 1.10, 0.2], [1.786, 1.245, 0.2], [2.067, 1.335, 0.2], [2.297, 1.381, 0.15], [2.604, 1.410, 0.2], [2.86, 1.42, 0.2], [3.167, 1.396, 0.2], [3.473, 1.352, 0.2], [3.832, 1.272, 0.2], [4.19, 1.180, 0.2], [4.50, 1.10, 0.03], [4.60, 1.075]],
    ceinture: [[0, 0.60], [0.10, 0.66], [0.35, 0.80, 0.1], [0.646, 0.885], [1.2, 0.925], [1.46, 0.892, 0.15], [2.5, 0.925, 0.3], [3.12, 0.965, 0.3], [3.62, 1.035, 0.2], [3.9, 1.055, 0.2], [4.2, 1.045, 0.2], [4.6, 0.96]],
    // Flanc lisse : le seul pli naît au bas de la porte avant et monte vers la roue arrière.
    // Devant, le raccord avec la ligne du bouclier se cache dans l'arche.
    caractere: [[0, 0.50], [1.0, 0.50], [1.24, 0.26, 0.05], [1.75, 0.19, 0.2], [3.10, 0.47, 0.2], [3.65, 0.55, 0.3], [4.6, 0.50]],
    poupe: [[0.18, 0.05], [0.33, 0], [0.64, 0], [0.80, 0.055], [0.90, 0.095], [1.07, 0.10], [1.2, 0.10]],
    vitres: [[1.265, 0.962], [1.759, 1.132], [2.034, 1.239], [2.393, 1.309], [2.608, 1.323], [2.99, 1.310], [3.29, 1.272], [3.526, 1.216], [3.72, 1.142], [3.775, 1.104], [3.752, 1.088], [3.62, 1.060], [3.12, 0.990], [1.435, 0.912]],
    // Triangle noir devant, petite glace fixe, montant central, puis le bloc noir qui cache la poignée arrière.
    montants: [[1.29, 1.527, 0.10], [1.70, 1.80, 0.013], [2.51, 2.615, 0.082], [3.30, 3.265, 0.012], [3.61, 3.54, 0.17]], ouvertures: [1.39, 2.505, 3.60], bouclier: [[0.69, 0.80], [0.70, 0.84]],
    lunette: { dessus: [[-0.1, 1.42], [0.46, 1.38], [0.62, 0.60], [0.64, 0.30], [-0.1, 0.25]] },
    visage: (o) => {
      const { zone, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35), aile = rect(0.36, 1.1, 0.5, 0.95);
      // Optiques en C couché : bras haut le long du capot, bras bas plus épais, coin de tôle entre les deux ; fente noire d'une optique à l'autre.
      zone(-1, { face: [[-0.1, 0.608], [0.42, 0.612], [0.42, 0.656], [-0.1, 0.660]] }, M.LAQUE, NOIR);
      zone(-1, { face: aile, cote: [[0.09, 0.708], [0.30, 0.756], [0.617, 0.824], [0.45, 0.720], [0.22, 0.624], [0.02, 0.600], [0.02, 0.657], [0.18, 0.678], [0.31, 0.722], [0.09, 0.679]] }, M.LAQUE, 0x0e1013);
      for (const bras of [[[0.10, 0.687], [0.42, 0.764], [0.42, 0.777], [0.10, 0.700]], [[0.36, 0.749], [0.42, 0.764], [0.32, 0.706], [0.28, 0.701]], [[0.03, 0.640], [0.17, 0.660], [0.31, 0.702], [0.31, 0.716], [0.17, 0.671], [0.03, 0.651]]] as Pt[][]) zone(-1, { face: aile, cote: bras }, M.PHARE, BLANC);
      for (const x of [0.60, 0.69]) zone(-1, { face: rect(x - 0.034, x + 0.034, 0.5, 0.8), cote: [[0.02, 0.610], [0.20, 0.632], [0.30, 0.670], [0.30, 0.688], [0.20, 0.652], [0.02, 0.628]] }, M.PHARE, 0xc4ccd3);
      zone(-1, { cote: [[0.34, 0.700], [0.41, 0.728], [0.41, 0.738], [0.34, 0.711]], face: aile }, M.CLIGNO, AMBRE);
      // Bouche basse dans un cadre clair, cornes noires effilées vers la roue ; dessous peint.
      const coins: Pt[] = [[-0.1, 0.1], [0.10, 0.1], [0.36, 0.285], [0.10, 0.44], [-0.1, 0.44]];
      zone(-1, { face: [[-0.1, 0.412], [0.56, 0.405], [0.68, 0.335], [1.1, 0.310], [1.1, 0.270], [0.72, 0.245], [0.66, 0.20], [-0.1, 0.20]], cote: coins }, M.LAQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.200], [0.61, 0.200], [0.655, 0.262], [0.57, 0.382], [-0.1, 0.390]] }, M.PLASTIQUE, 0xa9b0b7);
      zone(-1, { face: [[-0.1, 0.246], [0.555, 0.246], [0.585, 0.278], [0.53, 0.358], [-0.1, 0.366]] }, M.PLASTIQUE, NOIR); for (const y of [0.275, 0.305, 0.335]) filetFace(o, -1, [[0, y], [0.53, y]], 0.005, 0x34383f);
      cr.plaque(-1, 0.505, 0.26, 0.054, P.PC_AV);
      // Arrière : panneau noir en creux sous le becquet, barre lumineuse pleine largeur, seconde barre aux coins, pointe noire qui descend sur l'aile.
      const fin: Pt[] = [[-0.1, 1.15], [0.12, 1.15], [0.20, 0.97], [0.245, 0.86], [0.31, 0.61], [0.225, 0.80], [0.16, 0.885], [-0.1, 0.885]], barre: Pt[] = [[-0.1, 0.88], [0.24, 0.88], [0.18, 1.09], [-0.1, 1.09]];
      zone(1, { face: rect(-0.1, 1.1, 0.5, 1.2), cote: fin }, M.LAQUE, 0x101216);
      zone(1, { face: rect(-0.1, 1.1, 0.952, 0.990), cote: barre }, M.CHROME, 0xb9bfc4); zone(1, { face: rect(-0.1, 1.1, 0.961, 0.981), cote: barre }, M.FEU, VIF);
      zone(1, { face: rect(0.58, 1.1, 0.906, 0.924), cote: barre }, M.FEU, VIF); zone(1, { face: rect(0.59, 0.635, 0.906, 0.924), cote: barre }, M.CLIGNO, AMBRE);
      jointFace(o, 1, [[0, 0.655], [0.55, 0.660], [0.62, 0.720], [0.65, 0.885]], 0.007, joint);
      zone(1, { face: [[-0.1, 0.245], [0.92, 0.245], [0.86, 0.290], [0.66, 0.345], [0.50, 0.500], [-0.1, 0.515]], cote: [[-0.1, 0.1], [0.12, 0.1], [0.34, 0.250], [0.12, 0.53], [-0.1, 0.53]] }, M.LAQUE, NOIR);
      zone(1, { face: [[0.60, 0.350], [0.88, 0.292], [0.86, 0.322], [0.60, 0.395]], cote: rect(-0.1, 0.3, 0.2, 0.5) }, M.FEU, 0xa0121a);
      cr.plaque(1, 0.385, 0.26, 0.054, P.PC_AR);
    },
    pieces: (o) => { o.visiere(4.30, 4.535, 0.006, 0.042, -0.03, M.LAQUE, NOIR, 12);
      // Aileron d'antenne, à la teinte de la caisse.
      const { so, c, carene } = o.ca, z = c.zAv + 3.18, f = new THREE.Shape([[0, 0], [0.20, 0], [0.19, 0.062], [0.15, 0.058]].map(([a, b]) => new THREE.Vector2(a, b)));
      so.geo(new THREE.ExtrudeGeometry(f, { depth: 0.03, bevelEnabled: false }).translate(0, 0, -0.015).rotateY(-Math.PI / 2), M.PEINTURE, o.ca.couleur, new THREE.Matrix4().makeRotationX(0.12).setPosition(0, carene.surDessus(z, 0, new THREE.Vector3()).y - 0.006, z));
      trappe(o, -1, 3.845, 0.935, 0.108, 0.072, sombre(o.ca.couleur, 0.35)); },
};

export const HYBRIDES: Record<string, Portrait> = {
  shizuku: SHIZUKU5,
  // Rechargeable : trappe de charge à droite, en face de celle du réservoir, et un petit badge sur le hayon.
  shizuku_r: { ...SHIZUKU5, pieces: (o) => {
    SHIZUKU5.pieces!(o); trappe(o, 1, 3.845, 0.935, 0.108, 0.072, sombre(o.ca.couleur, 0.35));
    const { so, carene } = o.ca, p = new THREE.Vector3(), S = (x: number, y: number) => { carene.surFace(1, x, y, p); return [x, y, p.z + 0.012, 0, 0, 1, 0, 0, 0]; };
    for (const [x0, x1, y0, y1, coul] of [[0.42, 0.55, 0.795, 0.821, 0x14171b], [0.424, 0.446, 0.799, 0.817, 0x2f8fe0]]) { const d = coul === 0x14171b ? 0 : 0.002, q = [S(x0, y0), S(x1, y0), S(x1, y1), S(x0, y1)]; for (const v of q) v[2] += d; so.facette(q[0], q[1], q[2], M.PLASTIQUE, coul); so.facette(q[0], q[2], q[3], M.PLASTIQUE, coul); }
  } },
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
      cr.plaque(-1, 0.445, 0.26, 0.054, P.PC_AV);
      // Flanc : bas de caisse peint, moulure au bas des portes.
      filetFlanc(o, [[1.30, 0.400], [2.40, 0.410], [3.28, 0.425]], 0.016, ombre); filetFlanc(o, [[0.75, 0.745], [2.40, 0.800], [4.05, 0.860]], 0.008, ombre);
      // Seconde vitre, verticale, sous le becquet ; feux clairs en hauteur à bas rouge.
      zone(1, { face: [[-0.1, 0.895], [0.60, 0.890], [0.57, 1.075], [-0.1, 1.080]] }, M.LAQUE, 0x14181c);
      const fin: Pt[] = [[-0.1, 0.675], [0.22, 0.685], [0.34, 0.98], [0.30, 1.06], [-0.1, 1.07]];
      zone(1, { face: [[0.655, 0.69], [0.90, 0.68], [1.1, 0.68], [1.1, 1.06], [0.62, 1.06], [0.66, 0.86]], cote: fin }, M.CHROME, 0xc9ced2);
      zone(1, { face: [[0.655, 0.69], [1.1, 0.68], [1.1, 0.755], [0.660, 0.755]], cote: fin }, M.FEU, 0xc01420); for (const y of [0.80, 0.865, 0.93]) o.rond(1, 0.728, y, 0.028, 0.024, M.FEU, VIF, 10);
      zone(1, { face: rect(0.69, 0.75, 0.985, 1.01), cote: fin }, M.CLIGNO, AMBRE);
      jointFace(o, 1, [[0, 0.640], [0.60, 0.640], [0.64, 0.700]], 0.007, joint); filetFace(o, 1, [[0, 0.838], [0.36, 0.838]], 0.014, CHROME);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.215], [0.60, 0.240], [-0.1, 0.240]], cote: [[-0.1, 0.05], [0.60, 0.05], [0.60, 0.19], [-0.1, 0.245]] }, M.PLASTIQUE, BRUT);
      zone(1, { face: rect(0.62, 0.75, 0.330, 0.355) }, M.FEU, GRENAT);
      cr.plaque(1, 0.765, 0.26, 0.054, P.COFFRE);
    },
    pieces: (o) => { o.visiere(4.17, 4.34, 0.012, 0.028, -0.05, M.PEINTURE, o.ca.couleur, 10); trappe(o, -1, 3.83, 0.875, 0.085, 0.072, sombre(o.ca.couleur, 0.35)); },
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
      cr.plaque(-1, 0.485, 0.26, 0.054, P.PC_AV);
      filetFlanc(o, [[0.80, 0.725], [2.40, 0.800], [4.10, 0.900]], 0.014, ombre); filetFlanc(o, [[1.40, 0.275], [2.40, 0.300], [3.24, 0.370]], 0.012, ombre);
      // Double vitre sous becquet noir ; feux clairs effilés vers le haut, cœur rouge.
      zone(1, { face: [[-0.1, 0.925], [0.60, 0.920], [0.57, 1.105], [-0.1, 1.110]] }, M.LAQUE, 0x14181c);
      const fin: Pt[] = [[-0.1, 0.70], [0.20, 0.71], [0.30, 0.88], [0.36, 1.12], [0.24, 1.13], [-0.1, 1.10]];
      zone(1, { face: [[0.60, 0.715], [1.1, 0.70], [1.1, 1.13], [0.68, 1.12], [0.67, 0.90]], cote: fin }, M.FEU, 0xa8121b);
      zone(1, { face: [[0.665, 0.80], [1.1, 0.80], [1.1, 1.11], [0.70, 1.10], [0.69, 0.92]], cote: fin }, M.CHROME, 0xccd1d5);
      zone(1, { face: [[0.655, 0.755], [0.80, 0.735], [0.80, 0.770], [0.665, 0.775]], cote: fin }, M.FEU, VIF); zone(1, { cote: [[0.20, 0.77], [0.215, 0.77], [0.295, 1.08], [0.275, 1.08]], face: rect(0.5, 1.1, 0.6, 1.2) }, M.FEU, VIF);
      zone(1, { face: rect(0.72, 0.78, 0.835, 0.86), cote: fin }, M.CLIGNO, AMBRE);
      jointFace(o, 1, [[0, 0.655], [0.56, 0.655], [0.60, 0.715]], 0.007, joint); filetFace(o, 1, [[0, 0.862], [0.36, 0.862]], 0.016, CHROME);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.20], [0.66, 0.245], [-0.1, 0.245]], cote: [[-0.1, 0.05], [0.60, 0.05], [0.60, 0.18], [-0.1, 0.25]] }, M.PLASTIQUE, BRUT);
      zone(1, { face: [[0.70, 0.34], [0.79, 0.36], [0.79, 0.46], [0.74, 0.44]] }, M.FEU, GRENAT);
      cr.plaque(1, 0.785, 0.26, 0.054, P.COFFRE);
    },
    pieces: (o) => { o.visiere(4.18, 4.37, 0.012, 0.026, -0.05, M.LAQUE, NOIR, 10); trappe(o, -1, 3.94, 0.86, 0.080, 0.080, sombre(o.ca.couleur, 0.35)); },
  },
  yamaneko: { archesPleines: true, sansAntenne: true,
    // Coupé haut sur pattes : pavillon noir fuyant, hanches gonflées, vitrage qui se referme en pointe.
    profil: [[0, 0.740], [0.04, 0.840, 0.03], [0.16, 0.918, 0.10], [0.55, 0.998, 0.3], [1.25, 1.075, 0.05], [2.07, 1.495, 0.20], [2.42, 1.560, 0.35], [2.95, 1.553, 0.4], [3.50, 1.520, 0.2], [3.80, 1.485, 0.04], [4.17, 1.185, 0.06], [4.31, 1.135, 0.03], [4.39, 0.97]],
    ceinture: [[0, 0.750], [0.16, 0.890, 0.10], [0.55, 0.950, 0.3], [1.30, 1.005, 0.4], [2.40, 1.040, 0.4], [3.20, 1.125, 0.4], [3.80, 1.145, 0.3], [4.20, 1.090, 0.12], [4.39, 0.96]],
    vitres: [[1.470, 1.040], [2.040, 1.366], [2.22, 1.412], [2.55, 1.424], [2.90, 1.405], [3.14, 1.365], [3.29, 1.275], [3.26, 1.212], [3.05, 1.140], [2.50, 1.072]],
    montants: [[2.420, 2.395, 0.034], [3.060, 3.030, 0.014]], porte: 2.43, bouclier: [[0.660, 0.600], [0.660, 0.660]],
    lunette: { dessus: [[-0.1, 0.645], [0.540, 0.625], [0.620, 0.305], [-0.1, 0.285]] },
    visage: (o) => {
      const { zone, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35), ombre = sombre(caisse, 0.6);
      zone(-1, { cote: [[1.28, 1.000], [1.48, 1.040], [2.04, 1.335], [2.22, 1.380], [2.55, 1.390], [2.90, 1.370], [3.14, 1.330], [3.29, 1.275], [3.50, 1.290], [3.80, 1.330], [3.85, 1.7], [1.20, 1.7]] }, M.LAQUE, NOIR);
      // Optiques étirées loin sur l'aile, reliées par une fente ; bouche en trapèze.
      const cote: Pt[] = [[-0.1, 0.700], [0.30, 0.755], [0.68, 0.900], [0.60, 0.918], [0.25, 0.880], [-0.1, 0.850]];
      zone(-1, { face: [[0.360, 0.735], [0.60, 0.700], [1.1, 0.725], [1.1, 0.930], [0.66, 0.865], [0.36, 0.785]], cote }, M.LAQUE, 0x14171b);
      zone(-1, { face: [[0.380, 0.742], [0.62, 0.708], [1.1, 0.732], [1.1, 0.900], [0.70, 0.842], [0.40, 0.772]], cote: [[-0.1, 0.715], [0.30, 0.772], [0.58, 0.880], [0.25, 0.862], [-0.1, 0.835]] }, M.LAQUE, 0xaab2b9);
      zone(-1, { face: [[0.380, 0.742], [0.62, 0.708], [1.1, 0.732], [1.1, 0.754], [0.62, 0.730], [0.380, 0.760]], cote }, M.PHARE, BLANC);
      for (const x of [0.520, 0.650]) o.rond(-1, x, 0.782, 0.038, 0.034, M.PHARE, 0xe6ebef, 12); zone(-1, { cote: rect(0.300, 0.420, 0.822, 0.848), face: rect(0.6, 1.1, 0.7, 0.95) }, M.CLIGNO, AMBRE);
      filetFace(o, -1, [[0, 0.742], [0.375, 0.760]], 0.034, NOIR); filetFace(o, -1, [[0, 0.590], [0.40, 0.610], [0.60, 0.650]], 0.022, NOIR);
      zone(-1, { face: [[-0.1, 0.280], [0.66, 0.280], [0.60, 0.420], [0.500, 0.500], [-0.1, 0.515]] }, M.PLASTIQUE, NOIR); for (const y of [0.350, 0.400, 0.450]) filetFace(o, -1, [[0, y], [0.52, y]], 0.006, 0x3a3f47);
      zone(-1, { face: [[0.660, 0.330], [0.800, 0.345], [0.815, 0.560], [0.770, 0.560]] }, M.PLASTIQUE, NOIR); o.rond(-1, 0.735, 0.385, 0.030, 0.030, M.PHARE, 0xdfe4e8, 10);
      zone(-1, { cote: rect(-0.1, 0.62, 0.05, 0.310) }, M.PLASTIQUE, BRUT);
      cr.plaque(-1, 0.440, 0.26, 0.054, P.PC_AV);
      // Flanc : bas noir qui remonte vers l'arrière, deux muscles soulignés.
      zone(-1, { cote: [[1.20, 0.05], [3.26, 0.05], [3.26, 0.420], [2.90, 0.345], [1.20, 0.285]] }, M.PLASTIQUE, BRUT);
      filetFlanc(o, [[0.62, 0.830], [1.40, 0.850], [2.30, 0.720]], 0.012, ombre); filetFlanc(o, [[2.55, 0.640], [3.10, 0.850], [3.62, 0.945], [4.12, 0.930]], 0.012, ombre);
      // Feux en boomerang : pointe sur l'aile, branche vers la plaque ; bas de bouclier noir, catadioptres obliques.
      const fin: Pt[] = [[-0.1, 0.800], [0.24, 0.880], [0.50, 1.030], [0.44, 1.055], [-0.1, 1.030]];
      zone(1, { face: [[0.300, 0.905], [0.62, 0.850], [1.1, 0.830], [1.1, 1.060], [0.66, 1.020], [0.330, 0.945]], cote: fin }, M.FEU, 0x8a1019);
      zone(1, { face: [[0.310, 0.912], [0.62, 0.860], [0.72, 0.862], [0.72, 0.892], [0.62, 0.888], [0.330, 0.935]], cote: fin }, M.FEU, VIF); zone(1, { face: [[0.690, 0.862], [1.1, 0.960], [1.1, 1.050], [0.690, 0.892]], cote: fin }, M.FEU, VIF);
      zone(1, { face: [[0.560, 0.915], [0.680, 0.905], [0.680, 0.945], [0.560, 0.945]], cote: fin }, M.CLIGNO, AMBRE);
      jointFace(o, 1, [[0, 0.640], [0.50, 0.640], [0.58, 0.850]], 0.007, joint);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.440], [0.76, 0.470], [0.64, 0.590], [-0.1, 0.590]], cote: [[-0.1, 0.05], [0.62, 0.05], [0.62, 0.400], [0.42, 0.440], [0.20, 0.640], [-0.1, 0.640]] }, M.PLASTIQUE, BRUT);
      zone(1, { face: [[0.700, 0.530], [0.780, 0.490], [0.830, 0.640], [0.795, 0.650]] }, M.FEU, 0xa0121a);
      cr.plaque(1, 0.745, 0.26, 0.054, P.COFFRE);
      filet(o, [[0.34, 0.20], [0.42, 0.70], [0.50, 1.18]], 0.008, ombre);
    },
    pieces: (o) => { o.visiere(3.62, 3.92, 0.004, 0.028, -0.03, M.LAQUE, NOIR, 10); },
  },
  kotori: { archesPleines: true, sansAntenne: true, retro: [1.15, 0.12],
    // Citadine ramassée : capot court et bombé, pare-brise très couché, pavillon qui retombe, montant arrière épais, hanches rondes.
    profil: [[0, 0.63], [0.035, 0.745, 0.035], [0.15, 0.815, 0.1], [0.42, 0.885, 0.2], [0.75, 0.935, 0.2], [1.02, 0.975, 0.08], [1.50, 1.215, 0.25], [1.95, 1.40, 0.25], [2.35, 1.485, 0.25], [2.70, 1.50, 0.3], [3.10, 1.465, 0.25], [3.50, 1.385, 0.04], [3.82, 1.09, 0.06], [3.90, 1.00, 0.03], [3.94, 0.78]],
    ceinture: [[0, 0.60], [0.12, 0.745], [0.42, 0.865], [0.80, 0.925], [1.15, 0.945], [1.70, 0.955], [2.30, 1.00], [2.75, 1.065], [3.15, 1.135], [3.55, 1.10], [3.94, 0.90]],
    caractere: [[0, 0.62], [0.8, 0.74, 0.4], [1.8, 0.70, 0.5], [2.6, 0.76, 0.3], [3.3, 0.88, 0.3], [3.94, 0.86]],
    vitres: [[1.20, 0.975], [1.55, 1.180], [1.95, 1.340], [2.30, 1.400], [2.60, 1.405], [2.85, 1.370], [3.02, 1.285], [3.10, 1.180], [2.75, 1.095], [2.30, 1.030], [1.70, 0.980]],
    montants: [[1.40, 1.48, 0.016], [2.26, 2.34, 0.050]], porte: 2.24, bouclier: [[0.56, 0.52], [0.60, 0.66]],
    // Ailes gonflées, hanche saillante sous une cellule qui se resserre, flanc de porte creusé. [d, y, demi-longueur, demi-hauteur, creux]
    creux: [[0.82, 0.80, 0.36, 0.14, -0.014], [3.30, 0.80, 0.40, 0.20, -0.016], [3.15, 1.16, 0.55, 0.13, 0.060], [1.75, 0.56, 0.45, 0.14, 0.022], [2.25, 0.64, 0.30, 0.13, 0.028], [2.55, 0.78, 0.22, 0.11, 0.022]],
    lunette: { face: [[-0.1, 1.105], [0.60, 1.105], [0.66, 1.165], [0.50, 1.345], [-0.1, 1.355]] },
    visage: (o) => {
      const { zone, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35), ombre = sombre(caisse, 0.62);
      // Optiques : longue amande étroite qui file sur l'aile, liseré de jour le long du bas et remontant au bout.
      const cote: Pt[] = [[-0.1, 0.640], [0.14, 0.660], [0.46, 0.735], [0.86, 0.880], [0.60, 0.865], [0.22, 0.785], [-0.1, 0.720]], face: Pt[] = [[0.36, 0.668], [0.56, 0.650], [1.1, 0.700], [1.1, 0.920], [0.70, 0.850], [0.40, 0.716]];
      zone(-1, { face, cote }, M.LAQUE, 0x14171b);
      zone(-1, { face: [[0.38, 0.690], [0.66, 0.735], [1.1, 0.80], [1.1, 0.885], [0.70, 0.820], [0.42, 0.712]], cote }, M.PHARE, 0x8d969f);
      zone(-1, { face: [[0.38, 0.668], [0.56, 0.655], [1.1, 0.708], [1.1, 0.735], [0.56, 0.679], [0.39, 0.690]], cote }, M.PHARE, BLANC);
      for (const x of [0.485, 0.575, 0.665]) { const y = x * 0.30 + 0.545; zone(-1, { face: [[x - 0.036, y - 0.020], [x + 0.022, y - 0.004], [x + 0.036, y + 0.022], [x - 0.020, y + 0.008]], cote }, M.PHARE, 0xe6ebef); }
      zone(-1, { cote: rect(0.54, 0.68, 0.822, 0.846), face: rect(0.6, 1.1, 0.5, 0.95) }, M.CLIGNO, AMBRE);
      // Petite calandre haute, pincée sous l'emblème, puis la grande bouche en trapèze.
      zone(-1, { face: [[-0.1, 0.545], [0.06, 0.545], [0.11, 0.580], [0.34, 0.585], [0.30, 0.640], [-0.1, 0.650]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.180], [0.55, 0.180], [0.62, 0.270], [0.45, 0.530], [0.12, 0.540], [0.05, 0.505], [-0.1, 0.505]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.235, 0.280, 0.325, 0.445, 0.485]) filetFace(o, -1, [[0, y], [y > 0.4 ? 0.44 : 0.58, y]], 0.007, 0x3a3f47);
      for (const y of [0.578, 0.612]) filetFace(o, -1, [[0, y], [0.28, y]], 0.006, 0x3a3f47);
      filetFace(o, -1, [[0, 0.195], [0.56, 0.200], [0.64, 0.280]], 0.013, 0xb9c0c6);
      // Creux latéraux en C à antibrouillard.
      zone(-1, { face: [[0.62, 0.210], [0.90, 0.250], [0.90, 0.560], [0.74, 0.520], [0.70, 0.350]], cote: rect(-0.1, 0.50, 0.1, 0.6) }, M.PLASTIQUE, NOIR); o.rond(-1, 0.745, 0.305, 0.034, 0.030, M.PHARE, 0xe2e7ea, 10);
      zone(-1, { cote: rect(-0.1, 0.5, 0.05, 0.165) }, M.PLASTIQUE, BRUT);
      cr.plaque(-1, 0.385, 0.26, 0.054, P.PC_AV);
      // Flanc : bas de porte brut, arête qui plonge dans la porte arrière, épaule de hanche jusqu'au feu.
      zone(-1, { cote: [[1.14, 0.05], [3.00, 0.05], [3.00, 0.185], [1.14, 0.170]] }, M.PLASTIQUE, BRUT);
      filetFlanc(o, [[1.20, 0.275], [2.10, 0.305], [2.90, 0.430]], 0.014, ombre);
      filetFlanc(o, [[2.95, 0.990], [2.68, 0.800], [2.38, 0.630], [1.95, 0.500], [1.35, 0.455]], 0.009, ombre);
      filetFlanc(o, [[2.55, 0.875], [2.95, 0.965], [3.45, 0.970]], 0.008, ombre);
      // Bandeau noir brillant d'une aile à l'autre, feux rouges en crochet qui débordent sur les hanches.
      const fin: Pt[] = [[-0.1, 0.880], [0.16, 0.900], [0.52, 1.015], [0.34, 1.085], [-0.1, 1.100]];
      zone(1, { face: [[-0.1, 0.915], [0.40, 0.915], [0.58, 0.865], [1.1, 0.865], [1.1, 1.095], [-0.1, 1.095]], cote: fin }, M.LAQUE, 0x0e1014);
      zone(1, { face: [[0.44, 0.985], [0.58, 0.890], [1.1, 0.880], [1.1, 1.085], [0.44, 1.070]], cote: fin }, M.FEU, 0x3c080d);
      zone(1, { face: [[0.42, 1.038], [0.66, 1.036], [1.1, 1.030], [1.1, 1.090], [0.46, 1.080]], cote: fin }, M.FEU, VIF);
      zone(1, { face: [[0.690, 0.882], [1.1, 0.882], [1.1, 1.060], [0.745, 1.060]], cote: fin }, M.FEU, VIF);
      zone(1, { face: [[0.550, 0.885], [0.71, 0.882], [0.71, 0.935], [0.600, 0.937]], cote: fin }, M.FEU, VIF);
      zone(1, { face: rect(0.58, 0.68, 0.982, 0.998), cote: fin }, M.CHROME, 0xc9ced3); zone(1, { face: rect(0.61, 0.68, 0.955, 0.970), cote: fin }, M.CLIGNO, AMBRE);
      // Hayon creusé autour de la plaque.
      filetFace(o, 1, [[0.56, 0.930], [0.47, 0.660], [0.38, 0.625], [0, 0.625]], 0.016, ombre); jointFace(o, 1, [[0, 0.548], [0.50, 0.548], [0.62, 0.875]], 0.007, joint);
      // Large bouclier noir bas, catadioptres obliques.
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.27], [0.70, 0.330], [0.58, 0.500], [-0.1, 0.500]], cote: [[-0.1, 0.05], [0.5, 0.05], [0.5, 0.24], [-0.1, 0.52]] }, M.PLASTIQUE, BRUT);
      zone(1, { face: [[0.650, 0.300], [0.700, 0.300], [0.620, 0.450], [0.575, 0.450]] }, M.FEU, 0xa0121a);
      cr.plaque(1, 0.770, 0.26, 0.054, P.COFFRE);
    },
    pieces: (o) => { o.visiere(3.36, 3.64, 0.004, 0.040, -0.05, M.LAQUE, NOIR, 10); },
  },
  minato: { archesPleines: true, sansAntenne: true,
    // Break bas : capot plongeant, arc de toit qui descend vers un hayon couché, custode qui s'affine.
    profil: [[0, 0.55], [0.03, 0.70, 0.03], [0.12, 0.775, 0.06], [0.50, 0.925, 0.2], [0.80, 0.995, 0.2], [1.08, 1.045, 0.05], [1.40, 1.21, 0.1], [1.77, 1.375, 0.2], [2.20, 1.43, 0.3], [2.70, 1.435, 0.3], [3.30, 1.405, 0.3], [3.98, 1.32, 0.02], [4.42, 0.97, 0.05], [4.55, 0.90, 0.03], [4.65, 0.72]],
    ceinture: [[0, 0.53], [0.12, 0.68], [0.50, 0.82], [0.90, 0.885], [1.30, 0.855], [2.57, 0.875], [3.36, 0.915], [3.95, 0.955], [4.30, 0.93], [4.65, 0.80]],
    vitres: [[1.32, 0.885], [1.71, 1.125], [2.12, 1.250], [2.50, 1.280], [3.10, 1.265], [3.50, 1.225], [3.72, 1.140], [3.92, 1.030], [3.88, 0.985], [3.36, 0.935], [2.57, 0.895]],
    montants: [[1.56, 1.66, 0.018], [2.54, 2.54, 0.060], [3.41, 3.22, 0.030]], porte: 2.52, bouclier: [[0.58, 0.54], [0.58, 0.58]],
    lunette: { face: [[-0.1, 0.985], [0.62, 0.985], [0.54, 1.275], [-0.1, 1.285]] },
    visage: (o) => {
      const { zone, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35), ombre = sombre(caisse, 0.62);
      // Optique longue et fuselée : pointe fine contre la calandre, elle s'ouvre vers l'aile, tombe en coin devant la roue et file en pointe sur le flanc.
      const cote: Pt[] = [[-0.1, 0.545], [0.20, 0.560], [0.31, 0.625], [0.46, 0.725], [0.72, 0.838], [0.60, 0.832], [0.30, 0.785], [-0.1, 0.735]];
      const bloc: Pt[] = [[0.33, 0.655], [0.52, 0.638], [0.66, 0.600], [0.745, 0.548], [1.1, 0.548], [1.1, 0.86], [0.80, 0.790], [0.62, 0.742], [0.33, 0.698]];
      const fond: Pt[] = [[0.40, 0.664], [0.54, 0.652], [0.68, 0.614], [0.755, 0.566], [1.1, 0.566], [1.1, 0.86], [0.80, 0.774], [0.62, 0.727], [0.40, 0.692]];
      const cote2: Pt[] = [[-0.1, 0.562], [0.19, 0.576], [0.30, 0.640], [0.45, 0.738], [0.62, 0.815], [0.30, 0.770], [-0.1, 0.72]];
      zone(-1, { face: [[-0.1, 0.650], [0.36, 0.655], [0.36, 0.698], [-0.1, 0.706]] }, M.LAQUE, NOIR); filetFace(o, -1, [[0, 0.706], [0.34, 0.698]], 0.007, CHROME);
      zone(-1, { face: bloc, cote }, M.LAQUE, 0x101317);
      zone(-1, { face: fond, cote: cote2 }, M.CHROME, 0x8d97a1);
      // Trois modules sous une casquette noire, puis le jonc de jour qui souligne le bas et remonte au coin.
      for (const [x, y] of [[0.545, 0.682], [0.645, 0.680], [0.745, 0.682]]) zone(-1, { face: [[x - 0.038, y - 0.018], [x + 0.034, y - 0.020], [x + 0.038, y + 0.024], [x - 0.034, y + 0.017]], cote: cote2 }, M.PHARE, 0xe9eef3);
      zone(-1, { face: [[0.40, 0.660], [0.54, 0.648], [0.68, 0.610], [0.755, 0.562], [1.1, 0.562], [1.1, 0.588], [0.766, 0.588], [0.692, 0.634], [0.548, 0.668], [0.40, 0.678]], cote: cote2 }, M.PHARE, BLANC);
      zone(-1, { cote: [[0.40, 0.752], [0.53, 0.806], [0.525, 0.815], [0.395, 0.763]], face: rect(0.6, 1.1, 0.5, 0.9) }, M.CLIGNO, AMBRE);
      // Grande bouche en trapèze, plus large en bas, cernée d'un cadre noir brillant ; crocs couleur caisse aux coins.
      zone(-1, { face: [[-0.1, 0.200], [0.715, 0.200], [0.745, 0.245], [0.570, 0.590], [0.52, 0.612], [-0.1, 0.622]] }, M.LAQUE, 0x0c0e11);
      zone(-1, { face: [[-0.1, 0.225], [0.680, 0.225], [0.705, 0.255], [0.545, 0.565], [0.50, 0.585], [-0.1, 0.594]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.290, 0.525]) filetFace(o, -1, [[0, y], [0.690 - (y - 0.255) * 0.50, y]], 0.006, 0x343941);
      filetFace(o, -1, [[0, 0.190], [0.70, 0.190], [0.765, 0.250], [0.735, 0.330]], 0.010, 0xb9bfc5);
      zone(-1, { cote: rect(-0.1, 0.62, 0.05, 0.175) }, M.PLASTIQUE, BRUT);
      cr.plaque(-1, 0.445, 0.26, 0.054, P.PC_AV);
      zone(-1, { cote: [[1.24, 0.05], [3.36, 0.05], [3.36, 0.165], [1.24, 0.155]] }, M.PLASTIQUE, BRUT);
      filetFlanc(o, [[0.72, 0.760], [2.0, 0.790], [4.20, 0.860]], 0.009, ombre);
      // Feux couchés qui s'affinent vers la plaque, contour rouge en C ; bouclier plein, bas noir relevé d'une lame.
      const fin: Pt[] = [[-0.1, 0.745], [0.07, 0.735], [0.27, 0.765], [0.42, 0.890], [0.36, 0.905], [-0.1, 0.915]];
      zone(1, { face: [[0.32, 0.875], [0.58, 0.800], [0.64, 0.745], [1.1, 0.735], [1.1, 0.915], [0.34, 0.905]], cote: fin }, M.FEU, 0x4a0a10);
      zone(1, { face: [[0.60, 0.800], [0.66, 0.757], [1.1, 0.748], [1.1, 0.775], [0.68, 0.780], [0.62, 0.815], [0.62, 0.880], [1.1, 0.880], [1.1, 0.900], [0.60, 0.898]], cote: fin }, M.FEU, VIF);
      zone(1, { face: [[0.36, 0.880], [0.56, 0.822], [0.56, 0.845], [0.40, 0.892]], cote: fin }, M.FEU, VIF); zone(1, { face: rect(0.66, 0.76, 0.805, 0.835), cote: fin }, M.CLIGNO, AMBRE); zone(1, { face: rect(0.66, 0.76, 0.845, 0.868), cote: fin }, M.CHROME, 0xd6dade);
      jointFace(o, 1, [[0, 0.520], [0.55, 0.520], [0.62, 0.745]], 0.007, joint);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.20], [0.60, 0.300], [-0.1, 0.300]], cote: [[-0.1, 0.05], [0.6, 0.05], [0.6, 0.18], [-0.1, 0.30]] }, M.PLASTIQUE, BRUT); filetFace(o, 1, [[0, 0.235], [0.52, 0.235]], 0.022, 0xa9b0b6);
      zone(1, { face: [[0.765, 0.330], [0.795, 0.330], [0.810, 0.450], [0.785, 0.450]] }, M.FEU, 0xa0121a);
      cr.plaque(1, 0.690, 0.26, 0.054, P.COFFRE);
    },
    pieces: (o) => { o.visiere(3.86, 4.06, 0.010, 0.028, -0.05, M.PEINTURE, o.ca.couleur, 10); },
  },
  hayama: { archesPleines: true, sansAntenne: true,
    // Taillé à la règle : capot haut et plat, passages de roue anguleux, custode en pointe, feux en flèche.
    profil: [[0, 0.82], [0.05, 0.975, 0.03], [0.20, 1.035, 0.08], [0.45, 1.085, 0.2], [0.95, 1.145, 0.2], [1.30, 1.190, 0.05], [2.05, 1.595, 0.15], [2.50, 1.675, 0.3], [3.10, 1.685, 0.3], [3.80, 1.645, 0.2], [4.26, 1.58, 0.02], [4.46, 1.22, 0.04], [4.54, 1.14, 0.03], [4.60, 0.90]],
    ceinture: [[0, 0.78], [0.10, 0.94], [0.45, 1.035], [0.95, 1.085], [1.40, 1.110], [2.50, 1.145], [3.55, 1.195], [3.90, 1.220], [4.30, 1.17], [4.60, 1.00]],
    vitres: [[1.49, 1.135], [1.94, 1.415], [2.20, 1.522], [2.60, 1.560], [3.33, 1.560], [3.66, 1.530], [3.87, 1.335], [3.87, 1.290], [3.80, 1.258], [3.55, 1.222], [2.50, 1.170]],
    montants: [[1.72, 1.80, 0.018], [2.52, 2.64, 0.062], [3.53, 3.46, 0.032]], porte: 2.44, bouclier: [[0.62, 0.62], [0.64, 0.66]], ouvertures: [1.42, 2.44, 3.52],
    lunette: { face: [[-0.1, 1.235], [0.66, 1.235], [0.57, 1.525], [-0.1, 1.535]] },
    visage: (o) => {
      const { zone, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35);
      // Passages de roue en plastique brut, coupés à pans.
      const pans = (sens: number, d: number): void => { zone(sens, { cote: [[d - 0.485, 0.05], [d - 0.485, 0.50], [d - 0.28, 0.830], [d + 0.28, 0.830], [d + 0.485, 0.50], [d + 0.485, 0.05]], face: rect(0.70, 1.2, 0, 1) }, M.PLASTIQUE, BRUT); };
      pans(-1, 0.92); pans(1, 0.99);
      zone(-1, { cote: [[1.40, 0.05], [3.12, 0.05], [3.12, 0.42], [1.40, 0.335]] }, M.PLASTIQUE, BRUT);
      // Optiques trapues, coupées droit, sous l'arête du capot.
      const cote: Pt[] = [[-0.1, 0.835], [0.12, 0.850], [0.50, 0.935], [0.58, 1.018], [-0.1, 0.965]];
      zone(-1, { face: [[0.50, 0.900], [0.60, 0.835], [1.1, 0.835], [1.1, 1.020], [0.66, 0.990], [0.50, 0.950]], cote }, M.LAQUE, 0x15181c);
      zone(-1, { face: [[0.53, 0.925], [0.66, 0.960], [1.1, 0.985], [1.1, 1.005], [0.66, 0.981], [0.53, 0.943]], cote: rect(-0.1, 0.50, 0.8, 1.1) }, M.PHARE, BLANC); zone(-1, { face: rect(0.587, 0.763, 0.870, 0.920), cote: rect(-0.1, 0.5, 0.8, 1.1) }, M.PHARE, 0xe2e7eb);
      zone(-1, { cote: rect(0.34, 0.46, 0.935, 0.953), face: rect(0.6, 1.1, 0.7, 1.1) }, M.CLIGNO, AMBRE);
      // Calandre hexagonale, puis bouche basse noire et sabot gris.
      zone(-1, { face: [[-0.1, 0.660], [0.52, 0.660], [0.62, 0.775], [0.50, 0.935], [-0.1, 0.940]] }, M.PLASTIQUE, NOIR); 

      zone(-1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.40], [0.80, 0.43], [0.66, 0.560], [-0.1, 0.560]], cote: rect(-0.1, 0.45, 0.05, 0.7) }, M.PLASTIQUE, BRUT);
      zone(-1, { face: rect(-0.1, 0.66, 0.275, 0.335) }, M.LAQUE, 0x9aa1a7);
      o.rond(-1, 0.780, 0.605, 0.075, 0.062, M.PLASTIQUE, NOIR, 6);
      cr.plaque(-1, 0.590, 0.26, 0.054, P.PC_AV);

      // Feux en flèche, barrette claire entre les deux ; large bouclier brut, sabot gris.
      const fin: Pt[] = [[-0.1, 1.040], [0.58, 1.035], [0.42, 1.145], [-0.1, 1.180]];
      zone(1, { face: [[-0.1, 1.080], [0.40, 1.080], [0.40, 1.112], [-0.1, 1.115]] }, M.CHROME, 0xc6cbd0);
      zone(1, { face: [[0.34, 1.050], [1.1, 1.030], [1.1, 1.180], [0.60, 1.165], [0.34, 1.105]], cote: fin }, M.FEU, 0x7a0e16);
      zone(1, { face: rect(0.37, 1.1, 1.056, 1.078), cote: rect(-0.1, 0.46, 1.0, 1.2) }, M.FEU, VIF);
      zone(1, { face: rect(0.60, 0.72, 1.086, 1.110), cote: fin }, M.CLIGNO, AMBRE);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.52], [0.80, 0.56], [0.70, 0.620], [-0.1, 0.620]], cote: rect(-0.1, 0.5, 0.05, 0.7) }, M.PLASTIQUE, BRUT); zone(1, { face: rect(-0.1, 0.70, 0.330, 0.440) }, M.LAQUE, 0x9aa1a7);
      cr.plaque(1, 0.930, 0.26, 0.054, P.COFFRE);
    },
    pieces: (o) => { o.visiere(4.10, 4.36, 0.006, 0.034, -0.05, M.LAQUE, NOIR, 4); },
  },
  kazoku: { archesPleines: true, sansAntenne: true,
    // La même arche que les Shizuku, étirée en break haut : long pare-brise, toit qui plane, custode en pointe, feux en écusson.
    profil: [[0, 0.62], [0.06, 0.71, 0.03], [0.30, 0.865, 0.12], [0.60, 0.965, 0.2], [1.0, 1.060, 0.15], [1.50, 1.255, 0.2], [1.95, 1.430, 0.2], [2.30, 1.525, 0.2], [2.80, 1.570, 0.3], [3.40, 1.550, 0.3], [3.90, 1.495, 0.2], [4.32, 1.43, 0.02], [4.51, 1.10, 0.04], [4.58, 1.03, 0.03], [4.645, 0.85]],
    ceinture: [[0, 0.59], [0.12, 0.68], [0.35, 0.82], [0.65, 0.90], [1.20, 0.955], [1.50, 0.935], [2.60, 0.985], [3.55, 1.030], [4.10, 1.06], [4.645, 0.96]],
    vitres: [[1.33, 0.995], [1.68, 1.215], [2.02, 1.365], [2.45, 1.455], [2.90, 1.475], [3.35, 1.455], [3.80, 1.390], [4.06, 1.320], [4.03, 1.270], [3.55, 1.050], [2.60, 1.005], [1.50, 0.955]],
    montants: [[1.55, 1.74, 0.020], [2.62, 2.68, 0.045], [3.52, 3.50, 0.024]], porte: 2.58, bouclier: [[0.60, 0.56], [0.62, 0.64]], ouvertures: [1.42, 2.58, 3.50],
    lunette: { face: [[-0.1, 1.115], [0.64, 1.115], [0.57, 1.385], [-0.1, 1.395]] },
    visage: (o) => {
      const { zone, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.35), ombre = sombre(caisse, 0.62);
      // Grande optique triangulaire sous glace claire : pointe basse contre la calandre, dessus au ras du capot, longue pointe sur l'aile.
      const cote: Pt[] = [[-0.1, 0.585], [0.14, 0.600], [0.34, 0.690], [0.58, 0.835], [0.76, 0.925], [0.58, 0.915], [0.30, 0.835], [-0.1, 0.70]];
      const cote2: Pt[] = [[-0.1, 0.600], [0.13, 0.615], [0.33, 0.706], [0.56, 0.846], [0.68, 0.900], [0.57, 0.900], [0.30, 0.818], [-0.1, 0.685]];
      zone(-1, { face: [[0.420, 0.640], [0.520, 0.596], [0.80, 0.590], [1.1, 0.60], [1.1, 0.96], [0.74, 0.895], [0.56, 0.775]], cote }, M.LAQUE, 0x14171b);
      zone(-1, { face: [[0.437, 0.644], [0.526, 0.609], [0.80, 0.604], [1.1, 0.614], [1.1, 0.96], [0.745, 0.880], [0.570, 0.764]], cote: cote2 }, M.CHROME, 0xb9c2ca);
      // Casquette sombre, projecteur rond, feu de route à côté, barrette claire au pied.
      zone(-1, { face: [[0.455, 0.655], [0.585, 0.755], [0.75, 0.862], [0.80, 0.880], [0.82, 0.835], [0.70, 0.775], [0.56, 0.668]], cote: cote2 }, M.LAQUE, 0x59626b);
      o.rond(-1, 0.625, 0.672, 0.056, 0.052, M.LAQUE, 0x15181c, 18, cote2); o.rond(-1, 0.625, 0.672, 0.044, 0.041, M.CHROME, 0xdfe5ec, 18, cote2); o.rond(-1, 0.625, 0.672, 0.035, 0.033, M.PHARE, BLANC, 16, cote2);
      o.rond(-1, 0.738, 0.722, 0.044, 0.044, M.LAQUE, 0x59626b, 16, cote2); o.rond(-1, 0.738, 0.722, 0.036, 0.036, M.CHROME, 0xdfe5ec, 16, cote2); o.rond(-1, 0.738, 0.722, 0.028, 0.028, M.PHARE, 0xe6ebef, 12, cote2);
      zone(-1, { face: [[0.455, 0.640], [0.530, 0.611], [0.80, 0.606], [0.80, 0.622], [0.534, 0.626], [0.468, 0.651]], cote: cote2 }, M.PHARE, BLANC);
      zone(-1, { cote: [[0.45, 0.800], [0.57, 0.868], [0.563, 0.879], [0.443, 0.813]], face: rect(0.6, 1.1, 0.5, 0.97) }, M.CLIGNO, AMBRE);
      // Calandre en V doublée de chrome, bouche mince à antibrouillards, fentes lumineuses aux coins.
      zone(-1, { face: [[-0.1, 0.560], [0.28, 0.580], [0.45, 0.645], [0.42, 0.665], [-0.1, 0.625]] }, M.PLASTIQUE, NOIR); filetFace(o, -1, [[0, 0.590], [0.28, 0.606], [0.43, 0.655]], 0.012, CHROME); filetFace(o, -1, [[0, 0.552], [0.28, 0.570], [0.46, 0.640]], 0.009, CHROME);
      zone(-1, { face: [[-0.1, 0.245], [0.64, 0.262], [0.72, 0.320], [0.67, 0.392], [-0.1, 0.398]] }, M.PLASTIQUE, NOIR); for (const y of [0.285, 0.322, 0.360]) filetFace(o, -1, [[0, y], [0.56, y + 0.006]], 0.006, 0x3a3f47); filetFace(o, -1, [[0, 0.225], [0.66, 0.240], [0.76, 0.305]], 0.008, sombre(caisse, 0.55)); o.rond(-1, 0.640, 0.335, 0.030, 0.030, M.PHARE, 0xe2e7ea, 12);
      // Écope verticale aux coins, avec son feu de jour.
      zone(-1, { face: [[0.725, 0.300], [0.800, 0.305], [0.835, 0.540], [0.775, 0.515]], cote: rect(-0.1, 0.42, 0.28, 0.56) }, M.PLASTIQUE, NOIR); zone(-1, { face: [[0.762, 0.330], [0.783, 0.332], [0.812, 0.505], [0.788, 0.492]], cote: rect(-0.1, 0.42, 0.3, 0.56) }, M.PHARE, 0xeef2f5);
      zone(-1, { cote: rect(-0.1, 0.62, 0.05, 0.185) }, M.PLASTIQUE, BRUT);
      cr.plaque(-1, 0.465, 0.26, 0.054, P.PC_AV);
      zone(-1, { cote: [[1.26, 0.05], [3.42, 0.05], [3.42, 0.195], [1.26, 0.185]] }, M.PLASTIQUE, BRUT);
      filetFlanc(o, [[0.85, 0.735], [2.50, 0.820], [4.25, 0.910]], 0.012, ombre); filetFlanc(o, [[1.45, 0.280], [2.45, 0.300], [3.30, 0.380]], 0.012, ombre);
      // Feux hauts sur l'arête : contour rouge, moitié basse claire, pointe vers le hayon.
      const fin: Pt[] = [[-0.1, 0.790], [0.14, 0.800], [0.235, 0.960], [0.15, 1.215], [-0.1, 1.225]];
      zone(1, { face: [[0.655, 0.800], [0.70, 0.785], [1.1, 0.785], [1.1, 1.225], [0.655, 1.215], [0.560, 1.020]], cote: fin }, M.FEU, 0x9c0f18);
      zone(1, { face: [[0.662, 0.832], [0.71, 0.818], [1.1, 0.818], [1.1, 0.975], [0.605, 0.985], [0.598, 0.960]], cote: [[-0.1, 0.80], [0.13, 0.82], [0.205, 0.965], [-0.1, 0.985]] }, M.CHROME, 0xd2d7db);
      zone(1, { face: [[0.590, 1.020], [1.1, 1.010], [1.1, 1.040], [0.605, 1.048]], cote: fin }, M.FEU, VIF); zone(1, { face: [[0.640, 1.120], [1.1, 1.110], [1.1, 1.140], [0.655, 1.150]], cote: fin }, M.FEU, VIF);
      zone(1, { face: rect(0.67, 0.80, 0.860, 0.905), cote: fin }, M.CLIGNO, AMBRE);
      jointFace(o, 1, [[0, 0.600], [0.58, 0.600], [0.62, 0.755]], 0.007, joint); filetFace(o, 1, [[0, 0.930], [0.34, 0.930]], 0.014, CHROME); filetFace(o, 1, [[0, 0.575], [0.56, 0.575]], 0.022, BRUT);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.22], [0.72, 0.330], [-0.1, 0.330]], cote: [[-0.1, 0.05], [0.6, 0.05], [0.6, 0.19], [-0.1, 0.33]] }, M.PLASTIQUE, BRUT);
      zone(1, { face: rect(0.760, 0.785, 0.400, 0.520) }, M.FEU, 0xa0121a);
      cr.plaque(1, 0.820, 0.26, 0.054, P.COFFRE);
    },
    pieces: (o) => { o.visiere(4.16, 4.41, 0.010, 0.030, -0.05, M.PEINTURE, o.ca.couleur, 10); },
  },
};
