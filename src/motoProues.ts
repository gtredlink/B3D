// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Proues des sportives carénées sans portrait complet : tête de fourche, optiques encastrées, bulle, flancs et ailerons.
 * Une seule coque du nez au moteur (`coque`, motoCoque.ts), percée d'ouvertures réelles : chaque moto choisit son profil, ses ouvertures et sa livrée.
 *
 * REPÈRE. Demi-face droite en (x, y), flanc en (z, y), pour un axe de roue avant à z = ZREF ; `proue` recale en z sur la moto.
 * Une ouverture qui touche x = 0 est une encoche de l'axe : ses deux points extrêmes sont sur l'axe, du bas vers le haut.
 */
import { NOIRMAT, matiere, type Matiere, type P3 } from "./motoFormes.ts";
import type { OutilsMoto, P2 } from "./motoPortraits.ts";
import { coque, type FormeCoque, type Morceau } from "./motoCoque.ts";
import { JOUR, NOIRVERNIS, OPTIQUE, TROU, cuvette, fond, lame, menton, tablette } from "./portraitsMoto/commun.ts";

const ZREF = -0.74, FUME = matiere(0x20252c, 0.05), CLAIR = matiere(0xbfd4e6, 0.05), BLANC = matiere(0xeef1f5, 0.4, 0.05, 1);
/** Verre à facettes d'un grand phare : clair et brillant, moins lumineux que ses projecteurs. */
const REFLECTEUR = matiere(0xa9b8c8, 0.12, 0.55, 1, 0.25), PROJECTEUR = matiere(0xdfe9f6, 0.08, 0.3, 1, 1.4);

/** Ouverture du nez. */
interface Ouverture {
  c: readonly P2[];
  /** Profondeur ; sans optique, c'est une prise d'air. */
  prof: number;
  /** Lentilles au fond : [x, y, rayon, étirement, inclinaison]. */
  lentilles?: readonly (readonly [number, number, number, number, number])[];
  /** Vitre d'optique pleine : contour posé au fond de la cuvette. */
  vitres?: readonly (readonly P2[])[];
  /** Projecteurs ronds allumés derrière une vitre à facettes : [x, y, rayon]. */
  anneaux?: readonly P3[];
}
type Teinte = "corps" | "accent" | "blanc" | "noir";
interface Proue {
  /** Largeur relative ; avancée de l'étrave (m) ; acuité 0 (nez rond) à 1 (étrave en V) ; hauteur du point le plus avancé ; bas du menton. */
  l?: number; av?: number; v?: number; yP?: number; yB?: number;
  ouvertures: readonly Ouverture[];
  /** Traits de feu de jour : lignes (x, y) et rayon. */
  jour?: readonly (readonly [readonly P2[], number])[];
  /** Livrée : panneaux peints sur le nez et sur le flanc. */
  nezPeint?: readonly (readonly [Teinte, readonly P2[]])[]; flancPeint?: readonly (readonly [Teinte, readonly P2[]])[]; filets?: readonly (readonly [Teinte, readonly P2[], number])[];
  /** Ouïes du flanc. */
  ouies?: readonly (readonly P2[])[];
  sabot?: Teinte; bulle?: "claire" | "fumee";
  /** Panneau noir en retrait dans l'échancrure du flanc. */
  creux?: readonly P2[];
  /** Ailerons : lames logées dans un conduit. */
  ailes?: "conduit";
  /** Moto relevée sur photo : coque propre, en coordonnées de la moto (sans recalage), contour de profil, rive et sommet de bulle. */
  forme?: { coque: FormeCoque; cote: readonly P2[]; rive: readonly P2[]; bulle: Morceau[] };
}

/** Demi-largeur de la coque et abscisse de son arête arrière selon la hauteur. */
const ARETE: readonly (readonly [number, number, number])[] = [[0.655, 0.139, -0.829], [0.765, 0.185, -0.795], [0.806, 0.204, -0.772], [0.862, 0.212, -0.748], [0.94, 0.2, -0.702], [1.01, 0.178, -0.635], [1.077, 0.142, -0.555]];
const arete = (y: number, k: 1 | 2) => { let i = 0; while (i < ARETE.length - 2 && ARETE[i + 1][0] < y) i++; const a = ARETE[i], b = ARETE[i + 1], t = (y - a[0]) / (b[0] - a[0]); return a[k] + (b[k] - a[k]) * t; };
/** Bord du flanc vu de profil : du menton au sabot, puis retour par le dos jusqu'au montant de bulle. */
const COTE: readonly P2[] = [[-0.76, 0.655], [-0.6, 0.6, 1], [-0.51, 0.5, 1], [-0.44, 0.36, 1], [-0.395, 0.22, 1], [-0.33, 0.145], [-0.15, 0.17], [0.1, 0.235], [0.12, 0.27], [0.0, 0.33, 1], [-0.05, 0.4, 1], [-0.06, 0.475, 1], [-0.09, 0.53, 1], [-0.05, 0.585], [0.045, 0.64], [0.03, 0.68], [-0.08, 0.735, 1], [-0.24, 0.795, 1], [-0.38, 0.838, 1], [-0.52, 0.858, 1], [-0.655, 0.866, 1], [-0.7, 0.9, 1], [-0.67, 0.965, 1], [-0.6, 1.04, 1], [-0.555, 1.078]];
/** Rive de la bulle vue de face, de l'axe au montant. */
const RIVE: readonly P2[] = [[0, 0.885], [0.035, 0.89], [0.07, 0.905], [0.112, 0.945, 1], [0.12, 0.985, 1], [0.114, 1.04, 1], [0.112, 1.08]];

const PROUES: Record<string, Proue> = {
  // Regard de rapace : deux fentes très basses de part et d'autre d'une grande bouche, ailettes logées dans les flancs.
  pelerin: {
    l: 0.97, av: 0.012, v: 0.45, yP: 0.79,
    ouvertures: [
      { c: [[0, 0.693], [0.036, 0.693], [0.052, 0.742], [0.046, 0.775], [0, 0.782]], prof: 0.1 },
      { c: [[0.066, 0.768], [0.12, 0.795], [0.192, 0.838], [0.194, 0.82], [0.135, 0.765], [0.074, 0.737]], prof: 0.022, vitres: [[[0.08, 0.755], [0.112, 0.77], [0.112, 0.76], [0.083, 0.745]], [[0.12, 0.775], [0.165, 0.805], [0.165, 0.795], [0.126, 0.765]]] },
      { c: [[0.07, 0.705], [0.13, 0.735], [0.168, 0.762], [0.15, 0.71], [0.128, 0.682], [0.074, 0.682]], prof: 0.07 },
    ],
    jour: [[[[0.068, 0.763], [0.12, 0.79], [0.19, 0.832]], 0.0036]],
    nezPeint: [["blanc", [[0.15, 0.862], [0.21, 0.9], [0.205, 0.93], [0.14, 0.884], [0.085, 0.862], [0.06, 0.835]]], ["accent", [[0.14, 0.892], [0.201, 0.938], [0.179, 1.007, 1], [0.142, 1.075], [0.113, 1.078], [0.109, 1.04], [0.128, 0.985], [0.125, 0.944], [0.09, 0.917]]]],
    flancPeint: [["blanc", [[-0.6, 0.61], [-0.42, 0.63], [-0.2, 0.6], [-0.06, 0.585], [-0.09, 0.53], [-0.3, 0.52], [-0.5, 0.505]]], ["accent", [[-0.5, 0.49], [-0.3, 0.5], [-0.088, 0.515], [-0.06, 0.47], [-0.05, 0.4], [0.0, 0.33], [0.1, 0.27], [-0.15, 0.2], [-0.36, 0.17], [-0.435, 0.35]]]],
    sabot: "accent", bulle: "fumee", ailes: "conduit",
  },
  // Optique unique à deux étages dans l'axe, deux grandes ouïes sous un sourcil de jour.
  gypaete: {
    l: 1, av: 0, v: 0.25, yP: 0.8,
    ouvertures: [
      { c: [[0, 0.7], [0.022, 0.704], [0.036, 0.765], [0.034, 0.835], [0, 0.848]], prof: 0.02, vitres: [[[0, 0.782], [0.026, 0.782], [0.025, 0.828], [0, 0.836]], [[0, 0.718], [0.016, 0.72], [0.024, 0.77], [0, 0.77]]] },
      { c: [[0.052, 0.752], [0.11, 0.776], [0.174, 0.805], [0.166, 0.765], [0.148, 0.725], [0.12, 0.706], [0.05, 0.7]], prof: 0.07 },
    ],
    jour: [[[[0.054, 0.76], [0.112, 0.785], [0.174, 0.814]], 0.0065]],
    nezPeint: [["accent", [[0.045, 0.852], [0.1, 0.87], [0.142, 0.915], [0.136, 0.945], [0.105, 0.91], [0.06, 0.88]]]],
    flancPeint: [["accent", [[-0.73, 0.71], [-0.5, 0.758], [-0.235, 0.775], [-0.205, 0.748], [-0.42, 0.725], [-0.6, 0.692], [-0.7, 0.68]]]],
    filets: [["accent", [[-0.41, 0.36], [-0.25, 0.4], [-0.09, 0.44]], 0.008]],
    ouies: [[[-0.5, 0.632], [-0.4, 0.635], [-0.31, 0.545], [-0.345, 0.525], [-0.44, 0.565]]], bulle: "fumee",
    forme: {
      coque: {
        axe: [[0.66, -0.8], [0.7, -0.83], [0.74, -0.85], [0.78, -0.853], [0.82, -0.84], [0.86, -0.818], [0.9, -0.788], [0.95, -0.745], [1, -0.695], [1.05, -0.635], [1.1, -0.585], [1.17, -0.52]],
        flanc: [[0.135, 0.68, -0.76], [0.17, 0.7, -0.66], [0.185, 0.78, -0.68], [0.205, 0.8, -0.56], [0.212, 0.8, -0.42], [0.195, 0.77, -0.24], [0.168, 0.9, -0.64], [0.185, 0.86, -0.58], [0.145, 1, -0.56], [0.128, 1.08, -0.5], [0.1, 1.16, -0.44], [0.2, 0.64, -0.58], [0.226, 0.62, -0.4], [0.222, 0.62, -0.08], [0.2, 0.5, -0.46], [0.232, 0.46, -0.27], [0.222, 0.45, -0.1], [0.155, 0.25, -0.4], [0.198, 0.24, -0.18], [0.205, 0.28, 0.02], [0.115, 0.15, -0.4], [0.165, 0.16, -0.1], [0.178, 0.23, 0.2]],
        L: 0.21, v: 0.25,
      },
      cote: [[-0.77, 0.69], [-0.66, 0.65, 1], [-0.57, 0.588, 1], [-0.49, 0.5, 1], [-0.44, 0.4, 1], [-0.42, 0.3, 1], [-0.424, 0.15], [-0.2, 0.15], [0, 0.16], [0.21, 0.185], [0.21, 0.255], [0.1, 0.29, 1], [0, 0.3, 1], [-0.06, 0.36, 1], [-0.085, 0.46, 1], [-0.04, 0.6], [-0.08, 0.68], [-0.2, 0.745], [-0.225, 0.787], [-0.34, 0.842, 1], [-0.45, 0.83, 1], [-0.58, 0.852, 1], [-0.665, 0.9, 1], [-0.648, 0.955, 1], [-0.57, 1.008, 1], [-0.48, 1.06, 1], [-0.482, 1.105]],
      rive: [[0, 0.94], [0.05, 0.946], [0.092, 0.98, 1], [0.112, 1.04, 1], [0.118, 1.105]], bulle: [{ x: [[0.118, 1.105], [0.1, 1.14, 1], [0.06, 1.162, 1], [0, 1.168]] }],
    },
  },
  // Grand phare en losange dans un nez pointu, prises d'air sous ses flancs, un seul grand flanc plein échancré derrière.
  hobereau: {
    yB: 0.694,
    ouvertures: [
      { c: [[0, 0.738], [0.05, 0.757, 1], [0.098, 0.8, 1], [0.1, 0.838, 1], [0.066, 0.885, 1], [0.03, 0.925, 1], [0, 0.935]], prof: 0.016, vitres: [[[0, 0.748], [0.047, 0.765, 1], [0.089, 0.803, 1], [0.091, 0.834, 1], [0.062, 0.866, 1], [0, 0.875]], [[0, 0.886], [0.05, 0.882], [0.028, 0.915], [0, 0.924]]], anneaux: [[0, 0.846, 0.022], [0.046, 0.797, 0.023]] },
      { c: [[0.03, 0.704], [0.09, 0.714], [0.137, 0.768], [0.13, 0.805], [0.11, 0.79], [0.054, 0.742], [0.03, 0.726]], prof: 0.07 },
    ],
    flancPeint: [["accent", [[-0.275, 0.744], [-0.36, 0.722], [-0.5, 0.728], [-0.62, 0.722], [-0.715, 0.715], [-0.748, 0.785], [-0.73, 0.83], [-0.685, 0.885], [-0.65, 0.945], [-0.614, 0.955], [-0.625, 0.89], [-0.608, 0.848], [-0.54, 0.83], [-0.42, 0.823], [-0.34, 0.79]]],
      ["accent", [[-0.386, 0.33], [-0.24, 0.42], [-0.152, 0.38], [-0.155, 0.34], [-0.09, 0.3], [0.05, 0.264], [0.216, 0.253], [0.216, 0.212], [0.12, 0.183], [-0.1, 0.168], [-0.33, 0.149], [-0.402, 0.154], [-0.386, 0.25]]]],
    bulle: "claire",
    creux: [[-0.27, 0.748], [-0.1, 0.665], [-0.02, 0.6], [-0.06, 0.54], [-0.19, 0.485], [-0.26, 0.48], [-0.33, 0.6], [-0.365, 0.69]],
    forme: {
      coque: {
        axe: [[0.66, -0.8], [0.69, -0.818], [0.75, -0.838], [0.78, -0.834], [0.82, -0.808], [0.86, -0.778], [0.9, -0.75], [0.95, -0.715], [1, -0.68], [1.05, -0.628], [1.1, -0.572], [1.155, -0.51], [1.19, -0.47]],
        flanc: [[0.13, 0.69, -0.7], [0.165, 0.72, -0.64], [0.178, 0.8, -0.66], [0.2, 0.8, -0.56], [0.208, 0.79, -0.45], [0.195, 0.77, -0.32], [0.163, 0.9, -0.61], [0.178, 0.86, -0.6], [0.145, 1, -0.55], [0.128, 1.07, -0.48], [0.098, 1.15, -0.42], [0.2, 0.66, -0.56], [0.222, 0.64, -0.42], [0.216, 0.65, -0.28], [0.198, 0.52, -0.46], [0.228, 0.48, -0.3], [0.228, 0.5, -0.12], [0.155, 0.25, -0.36], [0.195, 0.24, -0.18], [0.205, 0.28, 0], [0.105, 0.15, -0.38], [0.16, 0.17, -0.15], [0.17, 0.2, 0.1], [0.178, 0.25, 0.2]],
        L: 0.21, v: 0.25,
      },
      cote: [[-0.745, 0.688], [-0.66, 0.655, 1], [-0.57, 0.598, 1], [-0.49, 0.535, 1], [-0.42, 0.455, 1], [-0.39, 0.37, 1], [-0.388, 0.25], [-0.41, 0.15], [-0.33, 0.145], [-0.1, 0.163], [0.12, 0.178], [0.22, 0.208], [0.22, 0.257], [0.05, 0.268, 1], [-0.09, 0.305, 1], [-0.155, 0.35, 1], [-0.13, 0.45, 1], [-0.07, 0.56], [-0.19, 0.5], [-0.25, 0.495], [-0.31, 0.6], [-0.345, 0.68], [-0.26, 0.74], [-0.34, 0.79, 1], [-0.42, 0.82, 1], [-0.54, 0.826, 1], [-0.615, 0.845, 1], [-0.632, 0.89, 1], [-0.61, 0.965, 1], [-0.565, 1.01, 1], [-0.5, 1.05], [-0.452, 1.085]],
      rive: [[0, 0.955], [0.045, 0.96], [0.088, 0.985, 1], [0.112, 1.035, 1], [0.12, 1.085]], bulle: [{ x: [[0.12, 1.085], [0.108, 1.12, 1], [0.07, 1.146, 1], [0, 1.156]] }],
    },
  },
  // Museau en lame : fentes d'appui au-dessus, petits projecteurs tapis dessous, bouche basse.
  circaete: {
    l: 1, av: 0.012, v: 0.55, yP: 0.77, yB: 0.674,
    ouvertures: [
      { c: [[0, 0.686], [0.03, 0.688], [0.046, 0.71], [0.03, 0.733], [0, 0.738]], prof: 0.08 },
      { c: [[0.048, 0.8], [0.12, 0.836], [0.202, 0.872], [0.203, 0.846], [0.13, 0.806], [0.056, 0.778]], prof: 0.05 },
      { c: [[0.056, 0.752], [0.12, 0.774], [0.19, 0.808], [0.178, 0.766], [0.14, 0.722], [0.064, 0.706]], prof: 0.035, lentilles: [[0.092, 0.737, 0.0165, 1.15, 0.2], [0.134, 0.755, 0.0135, 1.15, 0.3]] },
    ],
    jour: [[[[0.176, 0.79], [0.164, 0.756], [0.142, 0.732]], 0.0034]],
    nezPeint: [["noir", [[0.05, 0.775], [0.128, 0.801], [0.202, 0.838], [0.198, 0.815], [0.12, 0.78], [0.054, 0.758]]]],
    flancPeint: [["noir", [[-0.6, 0.605], [-0.4, 0.6], [-0.2, 0.52], [-0.12, 0.42], [-0.05, 0.36], [0.11, 0.268], [0.09, 0.24], [-0.15, 0.18], [-0.33, 0.16], [-0.43, 0.35], [-0.5, 0.49]]]],
    filets: [["blanc", [[-0.58, 0.622], [-0.4, 0.617], [-0.2, 0.538], [-0.11, 0.43]], 0.004]],
    ouies: [[[-0.52, 0.745], [-0.3, 0.71], [-0.22, 0.655], [-0.34, 0.665], [-0.5, 0.7]]], sabot: "noir", bulle: "fumee",
  },
  // Trois optiques : un œil central et deux longs regards tirés vers l'arrière, bouche étroite dessous.
  aspic: {
    l: 0.97, av: 0.008, v: 0.5, yP: 0.78,
    ouvertures: [
      { c: [[0, 0.744], [0.022, 0.747], [0.036, 0.782], [0.026, 0.808], [0, 0.813]], prof: 0.022, vitres: [[[0, 0.756], [0.016, 0.759], [0.026, 0.782], [0.018, 0.798], [0, 0.802]]] },
      { c: [[0, 0.686], [0.05, 0.688], [0.05, 0.71], [0.028, 0.73], [0, 0.73]], prof: 0.08 },
      { c: [[0.05, 0.782], [0.11, 0.818], [0.2, 0.868], [0.2, 0.84], [0.14, 0.776], [0.06, 0.74]], prof: 0.024, vitres: [[[0.068, 0.775], [0.112, 0.797], [0.12, 0.778], [0.073, 0.757]], [[0.124, 0.803], [0.178, 0.838], [0.172, 0.82], [0.131, 0.785]]] },
      { c: [[0.075, 0.717], [0.13, 0.742], [0.168, 0.762], [0.15, 0.71], [0.128, 0.684], [0.075, 0.686]], prof: 0.07 },
    ],
    jour: [[[[0.052, 0.777], [0.112, 0.813], [0.198, 0.861]], 0.0036]],
    nezPeint: [["accent", [[0.17, 0.875], [0.21, 0.895], [0.205, 0.925], [0.16, 0.895], [0.1, 0.868], [0.05, 0.852], [0.05, 0.842], [0.1, 0.85]]]],
    flancPeint: [["accent", [[-0.5, 0.49], [-0.3, 0.44], [-0.05, 0.4], [0.0, 0.33], [0.11, 0.268], [0.09, 0.24], [-0.15, 0.18], [-0.3, 0.155], [-0.24, 0.27], [-0.44, 0.37]]]],
    filets: [["accent", [[-0.74, 0.85], [-0.52, 0.843], [-0.24, 0.78], [0.02, 0.678]], 0.005]],
    ouies: [[[-0.44, 0.6], [-0.22, 0.575], [-0.17, 0.51], [-0.26, 0.49], [-0.4, 0.55]]], sabot: "noir", bulle: "fumee", ailes: "conduit",
  },
  // Yeux de chat à deux lentilles autour d'une bouche haute, nez fin.
  daytona: {
    l: 0.94, av: 0.01, v: 0.5, yP: 0.79,
    ouvertures: [
      { c: [[0, 0.692], [0.026, 0.694], [0.038, 0.735], [0.032, 0.786], [0, 0.796]], prof: 0.1 },
      { c: [[0.054, 0.782], [0.115, 0.822, 1], [0.196, 0.858], [0.19, 0.82, 1], [0.142, 0.763, 1], [0.058, 0.726]], prof: 0.032, lentilles: [[0.09, 0.768, 0.0195, 1.15, 0.4], [0.14, 0.798, 0.0175, 1.2, 0.45]] },
    ],
    jour: [[[[0.062, 0.731], [0.14, 0.768], [0.184, 0.817]], 0.003]],
    nezPeint: [["accent", [[0.036, 0.842], [0.1, 0.862], [0.205, 0.92], [0.198, 0.948], [0.13, 0.898], [0.07, 0.876], [0.036, 0.868]]]],
    flancPeint: [["accent", [[-0.6, 0.605], [-0.4, 0.58], [-0.2, 0.5], [-0.05, 0.4], [0.0, 0.33], [0.06, 0.295], [-0.1, 0.33], [-0.28, 0.42], [-0.5, 0.49]]]],
    ouies: [[[-0.56, 0.755], [-0.36, 0.73], [-0.26, 0.67], [-0.36, 0.665], [-0.54, 0.705]]], bulle: "fumee",
  },
};
export const aProue = (id: string) => id in PROUES;

/** Tête de fourche, bulle, rétroviseurs, flancs et sabot d'une sportive carénée. */
export function proue(o: OutilsMoto) {
  const { F, V, G } = o, p = PROUES[G.f.id], l = p.l ?? 1, dz = G.zAv - ZREF, { corps, accent } = G.C, zC = G.zC;
  const teinte = (t: Teinte): Matiere => t === "corps" ? corps : t === "accent" ? accent : t === "blanc" ? BLANC : NOIRVERNIS;
  /** Recalage : tout l'avant suit la roue, l'arrière du flanc reste sur le moteur. */
  const Z = (z: number) => p.forme ? z : z + dz * Math.min(1, Math.max(0, (-0.05 - z) / 0.5)), z2 = (c: readonly P2[]): P2[] => c.map(([z, y, r]) => [Z(z), y, r]), x2 = (c: readonly P2[]): P2[] => c.map(([x, y, r]) => [x * l, y, r]);

  // Étrave : profil dans l'axe, puis fuite vers l'arête du flanc, plus ou moins vive.
  const av = -0.918 - (p.av ?? 0), yP = p.yP ?? 0.79, yB = p.yB ?? 0.68, v = p.v ?? 0.4, axe = (y: number) => y < yP ? av + 0.45 * (yP - y) ** 1.2 : av + 0.95 * (y - yP) ** 1.12;
  const flanc = ([...ARETE.map(([y, x, z]) => [x * l, y, z]), [0.215 * l, 0.82, -0.58], [0.2, 0.86, -0.4], [0.222, 0.68, -0.58], [0.236, 0.67, -0.35], [0.222, 0.64, -0.05], [0.205, 0.5, -0.47], [0.232, 0.44, -0.27], [0.215, 0.42, -0.08], [0.15, 0.22, -0.39], [0.165, 0.2, -0.15], [0.175, 0.29, 0.08], [0.1 * l, 1.17, -0.44]] as P3[]).map(([x, y, z]) => [x, y, Z(z)] as P3);
  const C = coque(p.forme?.coque ?? { axe: (y) => Z(Math.min(axe(Math.max(yB - 0.03, y)), arete(y, 2) - 0.06)), flanc, L: (y) => Z(arete(Math.max(0.655, y), 2)) - Z(Math.min(axe(Math.max(yB - 0.03, y)), arete(y, 2) - 0.06)), v });
  const pN = (x: number, y: number, d = 0): P3 => C.devant(x, y, -d), devant = (c: readonly P2[]) => C.face(x2(c)), cote = (c: readonly P2[]) => C.profil(z2(c));

  // Contour de la demi-coque : menton, bas du flanc, dos, rive de la bulle ; les encoches de l'axe en font partie, les autres ouvertures sont des trous.
  const encoches = p.ouvertures.filter((q) => q.c[0][0] === 0).sort((a, b) => a.c[0][1] - b.c[0][1]), rive = p.forme?.rive ?? RIVE;
  const conduit: P2[] = [[-0.715, 0.798], [-0.545, 0.796], [-0.515, 0.75], [-0.535, 0.706], [-0.69, 0.706]], ouies = [...(p.ouies ?? []), ...(p.ailes === "conduit" ? [conduit] : [])];
  const contour: Morceau[] = [{ x: x2([[0, yB], [0.05, yB - 0.006]]) }, { z: z2(p.forme?.cote ?? COTE) }, { x: x2(rive).reverse() }, ...encoches.slice().reverse().map((q) => ({ x: x2(q.c).reverse() }))];
  const sommet: Morceau[] = p.forme?.bulle ?? [{ x: x2([[0.112, 1.08], [0.108, 1.12, 1], [0.09, 1.155, 1], [0.05, 1.18, 1], [0, 1.185]]) }];
  o.sym(() => {
    o.peau(corps, C.trace(contour), C, { ep: 0.015, pas: 0.05, nus: encoches.map((q) => C.trace([{ x: x2(q.c) }])), trous: [...p.ouvertures.filter((q) => q.c[0][0] !== 0).map((q) => devant(q.c)), ...ouies.map(cote)] });
    for (const q of p.ouvertures) {
      const optique = q.lentilles || q.vitres || q.prof < 0.03;
      cuvette(o, optique ? NOIRVERNIS : TROU, devant(q.c), C, q.prof);
      for (const c of q.vitres ?? []) o.peau(q.anneaux ? REFLECTEUR : OPTIQUE, devant(c), C, { d: -q.prof + 0.008, ep: 0.008, pas: 0.04 });
      for (const [x, y, r] of q.anneaux ?? []) { const c = Array.from({ length: x ? 14 : 8 }, (_, i): P2 => { const a = -Math.PI / 2 + i * Math.PI / 7; return [Math.max(0, x + Math.cos(a) * r), y + Math.sin(a) * r]; }); o.peau(PROJECTEUR, devant(c), C, { d: -q.prof + 0.011, ep: 0.002, pas: 0.05 }); }
      for (const [x, y, r, e, a] of q.lentilles ?? []) F.de(TROU).bille(r * 1.3, pN(x * l, y, q.prof), [e, 0.95, 0.7], [0, x ? -0.4 : 0, a], 12).de(PROJECTEUR).bille(r, pN(x * l, y, q.prof - 0.012), [e, 0.9, 0.6], [0, x ? -0.4 : 0, a], 12);
    }
    for (const [c, r] of p.jour ?? []) F.de(JOUR).tube(c.map(([x, y]) => pN(x * l, y, 0.001)), c.map((_, i) => i === 0 || i === c.length - 1 ? r * 0.55 : r), { n: 6, sub: 4 });
    for (const [t, c] of p.nezPeint ?? []) o.peau(teinte(t), devant(c), C, { d: 0.003, pas: 0.04 });
    for (const [t, c] of p.flancPeint ?? []) o.peau(teinte(t), cote(c), C, { d: 0.003, pas: 0.05 });
    for (const [t, c, r] of p.filets ?? []) o.filet(teinte(t), C.trace([{ z: z2(c) }]), r, C, 0.004);
    for (const c of ouies) cuvette(o, TROU, cote(c), C, 0.035);
    if (p.creux) o.peau(NOIRMAT, cote(p.creux), C, { d: -0.016, ep: 0.02, pas: 0.08 });
    // Dessous du nez, remonté au-dessus de la roue.
    menton(o, C, yB + 0.004, 0.15 * l);
    // Bulle dans le prolongement de la coque : même surface, même rive.
    o.verre(p.bulle === "claire" ? CLAIR : FUME, C.trace([{ x: x2(rive) }, ...sommet]), C, { pas: 0.045 });
  });
  // Tablette tenue à l'intérieur de la coque : ni pointe ni arête qui la traverse.
  tablette(o, ([[rive[0][1] - 0.025, 0, 0.045], [Math.min(0.955, rive[0][1]), Z(-0.69), 0.1], [0.94, Z(-0.55), 0.14]] as P3[]).map(([y, z0, l0]) => {
    const z = Math.max(z0 || -9, C.z0(y + 0.01) + 0.035), s = C.profil([[z, y], [z + 0.01, y], [z, y + 0.01]])[0][0];
    return [y, z, Math.min(l0, C.p(s, y)[0] - 0.014)];
  }));
  o.sym(() => o.retroCarene([0.15 * l, 1.05, Z(-0.56)], [0.235, 1.12, Z(-0.5)], corps));
  fond(o, z2([[-0.36, 0.76], [-0.1, 0.72], [0.0, 0.64], [-0.08, 0.5], [-0.3, 0.46]]), 0.24);
  o.sym(() => {
    if (p.ailes === "conduit") {
      // Lames étagées sous une joue peinte, détachée du flanc.
      for (const y of [0.778, 0.752, 0.726]) lame(F, NOIRMAT, [C.h(Z(-0.66), y) - 0.02, y, Z(-0.67)], [C.h(Z(-0.66), y) + 0.04, y - 0.004, Z(-0.655)], 0.115);
      o.peau(corps, cote([[-0.655, 0.785], [-0.572, 0.786], [-0.556, 0.75], [-0.575, 0.716], [-0.64, 0.714]]), C, { d: 0.03, ep: 0.006 });
    }
  });
  F.de(teinte(p.sabot ?? "corps")).coque([[Z(-0.36), 0.19, 0.225, 0.05, 4], [Z(-0.3), 0.155, 0.24, 0.13, 4, 0.6], [zC + 0.1, 0.15, 0.24, 0.14, 4, 0.6], [0.14, 0.18, 0.23, 0.1, 4]], { n: 18, sub: 2 });
}
