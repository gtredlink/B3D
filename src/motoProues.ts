/**
 * Proues des sportives carénées sans portrait complet : tête de fourche, optiques encastrées, bulle, flancs et ailerons.
 * Une coque commune tendue en étrave, percée d'ouvertures réelles : chaque moto choisit son profil, ses ouvertures et sa livrée.
 *
 * REPÈRE. Demi-face droite en (x, y), flanc en (z, y), pour un axe de roue avant à z = ZREF ; `proue` recale en z sur la moto.
 * Une ouverture qui touche x = 0 est une encoche de l'axe : ses deux points extrêmes sont sur l'axe, du bas vers le haut.
 */
import { NOIRMAT, matiere, type Matiere, type P3 } from "./motoFormes.ts";
import type { OutilsMoto, P2, Surface } from "./motoPortraits.ts";
import { JOUR, NOIRVERNIS, OPTIQUE, TROU, cuvette, fond, lame, nez, tablette } from "./portraitsMoto/commun.ts";

const ZREF = -0.74, FUME = matiere(0x20252c, 0.05), CLAIR = matiere(0xbfd4e6, 0.05), BLANC = matiere(0xeef1f5, 0.4, 0.05, 1);
const PROJECTEUR = matiere(0xdfe9f6, 0.08, 0.3, 1, 1.4);

/** Ouverture du nez. */
interface Ouverture {
  c: readonly P2[];
  /** Profondeur ; sans optique, c'est une prise d'air. */
  prof: number;
  /** Lentilles au fond : [x, y, rayon, étirement, inclinaison]. */
  lentilles?: readonly (readonly [number, number, number, number, number])[];
  /** Vitre d'optique pleine : contour posé au fond de la cuvette. */
  vitres?: readonly (readonly P2[])[];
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
  /** Ailerons : lames logées dans un conduit, ou lames libres. */
  ailes?: "conduit" | "lames";
}

/** Demi-largeur de la coque et abscisse de son arête arrière selon la hauteur. */
const ARETE: readonly (readonly [number, number, number])[] = [[0.655, 0.139, -0.829], [0.765, 0.185, -0.795], [0.806, 0.204, -0.772], [0.862, 0.212, -0.748], [0.94, 0.2, -0.702], [1.01, 0.178, -0.635], [1.077, 0.142, -0.555]];
const arete = (y: number, k: 1 | 2) => { let i = 0; while (i < ARETE.length - 2 && ARETE[i + 1][0] < y) i++; const a = ARETE[i], b = ARETE[i + 1], t = (y - a[0]) / (b[0] - a[0]); return a[k] + (b[k] - a[k]) * t; };
const FLANC: readonly P2[] = [[-0.829, 0.655], [-0.815, 0.7], [-0.795, 0.765], [-0.773, 0.806], [-0.762, 0.83], [-0.747, 0.868], [-0.66, 0.862], [-0.52, 0.86], [-0.38, 0.84], [-0.24, 0.795], [-0.08, 0.735], [0.03, 0.68], [0.045, 0.64], [-0.05, 0.585], [-0.09, 0.53], [-0.06, 0.475], [-0.05, 0.4, 1], [0.0, 0.33, 1], [0.12, 0.27], [0.1, 0.235], [-0.15, 0.17], [-0.33, 0.145], [-0.395, 0.22, 1], [-0.44, 0.36, 1], [-0.51, 0.5, 1], [-0.6, 0.6], [-0.735, 0.655]];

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
      { c: [[0.052, 0.752], [0.11, 0.776], [0.188, 0.81], [0.178, 0.77], [0.152, 0.712], [0.125, 0.686], [0.05, 0.69]], prof: 0.09 },
    ],
    jour: [[[[0.054, 0.76], [0.112, 0.785], [0.192, 0.82]], 0.004]],
    nezPeint: [["accent", [[0.045, 0.85], [0.1, 0.862], [0.2, 0.925], [0.194, 0.955], [0.13, 0.9], [0.075, 0.89]]]],
    flancPeint: [["accent", [[-0.74, 0.665], [-0.55, 0.7], [-0.3, 0.665], [-0.05, 0.6], [-0.09, 0.55], [-0.3, 0.6], [-0.5, 0.62], [-0.6, 0.61]]]],
    filets: [["accent", [[-0.44, 0.4], [-0.25, 0.37], [-0.05, 0.37]], 0.008]],
    ouies: [[[-0.45, 0.56], [-0.2, 0.545], [-0.16, 0.5], [-0.24, 0.48], [-0.42, 0.52]]], bulle: "fumee",
  },
  // Gros écusson central à deux étages, ouïes simples rejetées sur les côtés.
  hobereau: {
    l: 0.94, av: 0, v: 0.15, yP: 0.8,
    ouvertures: [
      { c: [[0, 0.698], [0.03, 0.702], [0.056, 0.755], [0.072, 0.81], [0.052, 0.842], [0, 0.85]], prof: 0.022, vitres: [[[0, 0.792], [0.058, 0.79], [0.06, 0.81], [0.046, 0.83], [0, 0.838]], [[0, 0.716], [0.024, 0.718], [0.05, 0.778], [0, 0.78]]] },
      { c: [[0.086, 0.775], [0.13, 0.79], [0.186, 0.812], [0.176, 0.768], [0.152, 0.712], [0.125, 0.688], [0.052, 0.69], [0.07, 0.735]], prof: 0.09 },
    ],
    nezPeint: [["accent", [[0.09, 0.8], [0.14, 0.812], [0.205, 0.835], [0.21, 0.875], [0.14, 0.85], [0.085, 0.845]]], ["accent", [[0.11, 0.878], [0.205, 0.93], [0.2, 0.945], [0.12, 0.905]]]],
    flancPeint: [["accent", [[-0.74, 0.8], [-0.5, 0.775], [-0.3, 0.72], [-0.16, 0.62], [-0.12, 0.5], [-0.2, 0.58], [-0.34, 0.66], [-0.52, 0.7], [-0.765, 0.74]]]],
    filets: [["accent", [[-0.72, 0.672], [-0.52, 0.65], [-0.36, 0.56], [-0.26, 0.42], [-0.2, 0.24]], 0.01]], bulle: "claire",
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
  // Projecteur unique caché dans la bouche centrale, deux traits de jour pour tout regard.
  hayase700: {
    l: 0.93, av: 0.012, v: 0.5, yP: 0.79,
    ouvertures: [
      { c: [[0, 0.694], [0.04, 0.696], [0.054, 0.73], [0.036, 0.772], [0, 0.782]], prof: 0.05, lentilles: [[0, 0.738, 0.026, 1, 0]] },
      { c: [[0.062, 0.782], [0.125, 0.814], [0.198, 0.856], [0.199, 0.838], [0.135, 0.792], [0.07, 0.757]], prof: 0.018 },
      { c: [[0.074, 0.716], [0.13, 0.746], [0.168, 0.766], [0.15, 0.71], [0.128, 0.684], [0.07, 0.686]], prof: 0.07 },
    ],
    jour: [[[[0.068, 0.773], [0.128, 0.805], [0.194, 0.847]], 0.005]],
    nezPeint: [["noir", [[0.04, 0.88], [0.09, 0.892], [0.2, 0.945], [0.195, 0.96], [0.126, 0.935], [0.075, 0.906]]]],
    flancPeint: [["noir", [[-0.6, 0.605], [-0.42, 0.61], [-0.22, 0.53], [-0.07, 0.47], [-0.05, 0.4], [0.0, 0.33], [0.11, 0.268], [0.09, 0.24], [-0.15, 0.18], [-0.33, 0.16], [-0.43, 0.35], [-0.5, 0.49]]]],
    filets: [["accent", [[-0.74, 0.77], [-0.5, 0.76], [-0.3, 0.71], [-0.02, 0.61]], 0.006]], sabot: "noir", bulle: "fumee",
  },
  // Même famille, regard en crochet et ailettes libres sous le nez.
  hayase900: {
    l: 0.97, av: 0.012, v: 0.5, yP: 0.785,
    ouvertures: [
      { c: [[0, 0.692], [0.046, 0.694], [0.06, 0.728], [0.046, 0.76], [0, 0.768]], prof: 0.05, lentilles: [[0, 0.73, 0.024, 1.05, 0]] },
      { c: [[0.06, 0.79], [0.125, 0.812], [0.2, 0.848], [0.188, 0.806], [0.158, 0.762], [0.148, 0.788], [0.074, 0.758]], prof: 0.022 },
      { c: [[0.082, 0.722], [0.134, 0.742], [0.158, 0.738], [0.146, 0.705], [0.126, 0.684], [0.076, 0.686]], prof: 0.07 },
    ],
    jour: [[[[0.068, 0.777], [0.125, 0.801], [0.188, 0.834], [0.176, 0.8], [0.161, 0.776]], 0.0046]],
    nezPeint: [["accent", [[0.036, 0.838], [0.1, 0.854], [0.208, 0.905], [0.2, 0.94], [0.13, 0.898], [0.07, 0.876], [0.036, 0.868]]]],
    flancPeint: [["accent", [[-0.735, 0.665], [-0.5, 0.7], [-0.3, 0.665], [-0.04, 0.59], [-0.09, 0.53], [-0.3, 0.585], [-0.5, 0.59], [-0.6, 0.605]]]],
    ouies: [[[-0.45, 0.545], [-0.2, 0.525], [-0.16, 0.48], [-0.24, 0.46], [-0.42, 0.5]]], sabot: "noir", bulle: "fumee", ailes: "lames",
  },
};
export const aProue = (id: string) => id in PROUES;

/** Tête de fourche, bulle, rétroviseurs, flancs et sabot d'une sportive carénée. */
export function proue(o: OutilsMoto) {
  const { F, V, G } = o, p = PROUES[G.f.id], l = p.l ?? 1, dz = G.zAv - ZREF, { corps, accent } = G.C, zC = G.zC;
  const teinte = (t: Teinte): Matiere => t === "corps" ? corps : t === "accent" ? accent : t === "blanc" ? BLANC : NOIRVERNIS;
  /** Recalage : tout l'avant suit la roue, l'arrière du flanc reste sur le moteur. */
  const Z = (z: number) => z + dz * Math.min(1, Math.max(0, (-0.05 - z) / 0.5)), z2 = (c: readonly P2[]): P2[] => c.map(([z, y, r]) => [Z(z), y, r]), x2 = (c: readonly P2[]): P2[] => c.map(([x, y, r]) => [x * l, y, r]);

  // Étrave : profil dans l'axe, puis fuite vers l'arête du flanc, plus ou moins vive.
  const av = -0.918 - (p.av ?? 0), yP = p.yP ?? 0.79, yB = p.yB ?? 0.68, v = p.v ?? 0.4, axe = (y: number) => y < yP ? av + 0.45 * (yP - y) ** 1.2 : av + 0.95 * (y - yP) ** 1.12;
  const pts: P3[] = [];
  for (const y of [0.66, 0.72, 0.78, 0.84, 0.9, 0.98, 1.06]) for (const u of [0, 0.3, 0.62, 1]) {
    const za = Math.min(axe(y), arete(y, 2) - 0.02); pts.push([arete(y, 1) * l * u, y, Z(za + (arete(y, 2) - za) * (v * 0.75 * u + (1 - v * 0.75) * u ** 2.6))]);
  }
  const N: Surface = nez(o, pts), pN = (x: number, y: number, d = 0): P3 => [x, y, N.h(x, y) + d];

  // Contour de la demi-coque : encoches de l'axe comprises, les autres ouvertures sont des trous.
  const encoches = p.ouvertures.filter((q) => q.c[0][0] === 0).sort((a, b) => a.c[0][1] - b.c[0][1]), trous = p.ouvertures.filter((q) => q.c[0][0] !== 0).map((q) => x2(q.c));
  const bord: P2[] = x2([[0.05, yB - 0.006], [0.139, 0.655], [0.158, 0.7], [0.185, 0.765], [0.204, 0.806], [0.213, 0.83, 1], [0.212, 0.865, 1], [0.202, 0.935, 1], [0.18, 1.008, 1], [0.142, 1.077], [0.112, 1.08], [0.108, 1.04], [0.127, 0.985], [0.124, 0.945], [0.07, 0.905], [0.035, 0.89, 1], [0, 0.885]]);
  o.sym(() => {
    o.peau(corps, [[0, yB], ...bord, ...encoches.slice().reverse().flatMap((q) => x2(q.c).reverse())], N, { ep: 0.018, pas: 0.045, trous });
    for (const q of p.ouvertures) {
      const optique = q.lentilles || q.vitres || q.prof < 0.03;
      cuvette(o, optique ? NOIRVERNIS : TROU, x2(q.c), N, q.prof);
      for (const c of q.vitres ?? []) o.peau(OPTIQUE, x2(c), N, { d: -q.prof + 0.008, ep: 0.008, pas: 0.06 });
      for (const [x, y, r, e, a] of q.lentilles ?? []) F.de(TROU).bille(r * 1.3, pN(x * l, y, q.prof), [e, 0.95, 0.7], [0, x ? -0.4 : 0, a], 12).de(PROJECTEUR).bille(r, pN(x * l, y, q.prof - 0.012), [e, 0.9, 0.6], [0, x ? -0.4 : 0, a], 12);
    }
    for (const [c, r] of p.jour ?? []) F.de(JOUR).tube(c.map(([x, y]) => pN(x * l, y, 0.006)), c.map((_, i) => i === 0 || i === c.length - 1 ? r * 0.55 : r), { n: 6, sub: 4 });
    for (const [t, c] of p.nezPeint ?? []) o.peau(teinte(t), x2(c), N, { d: 0.003, pas: 0.045 });
    // Dessous du nez, remonté au-dessus de la roue.
    F.de(TROU).voile([[0, yB], [0.06 * l, yB], [0.139 * l, 0.662]].map(([x, y]) => [pN(x, y, 0.004), [x, 0.75, Z(-0.72)]] as P3[]), { sub: 2, subV: 1 });
    o.peau(NOIRMAT, x2([[0.066, 0.906], [0.124, 0.947], [0.127, 0.985], [0.109, 1.04], [0.098, 1.0], [0.085, 0.95]]), N, { d: -0.006, ep: 0.012, pas: 0.04 });
  });

  // Bulle galbée, bords ramenés vers l'arrière ; tablette mate dessous.
  const rang = (y: number, z: number, w: number, r: number): P3[] => [[-1, 0, 1], [-0.58, 0.72, 0.36], [0, 1, 0], [0.58, 0.72, 0.36], [1, 0, 1]].map(([a, h, k]) => [a * w * l, y + h * r * 0.3, Z(z) + k * r]);
  V.de(p.bulle === "claire" ? CLAIR : FUME).voile([rang(0.9, N.h(0, 0.89) - Z(0) - dz + 0.004, 0.07, 0.03), rang(0.992, -0.785, 0.099, 0.066), rang(1.08, -0.665, 0.106, 0.08), rang(1.152, -0.555, 0.084, 0.07), rang(1.19, -0.5, 0.036, 0.028)], { sub: 3 });
  tablette(o, [[0.885, Z(-0.85), 0.07], [0.955, Z(-0.69), 0.1], [0.94, Z(-0.55), 0.14]]);
  o.sym(() => o.retroCarene([0.15 * l, 1.05, Z(-0.56)], [0.235, 1.12, Z(-0.5)], corps));

  // Flanc d'un seul tenant, tendu de l'arête du nez au moteur.
  const S = o.surface(([...ARETE.slice(0, 4).map(([y, x, z]) => [x * l, y, z]), [0.215 * l, 0.82, -0.58], [0.2, 0.86, -0.4], [0.222, 0.68, -0.58], [0.236, 0.67, -0.35], [0.222, 0.64, -0.05], [0.205, 0.5, -0.47], [0.232, 0.44, -0.27], [0.215, 0.42, -0.08], [0.15, 0.22, -0.39], [0.165, 0.2, -0.15], [0.175, 0.29, 0.08]] as P3[]).map(([x, y, z]) => [x, y, Z(z)] as P3));
  const conduit: P2[] = [[-0.715, 0.798], [-0.545, 0.796], [-0.515, 0.75], [-0.535, 0.706], [-0.69, 0.706]], ouies = [...(p.ouies ?? []), ...(p.ailes === "conduit" ? [conduit] : [])].map(z2);
  fond(o, z2([[-0.36, 0.76], [-0.1, 0.72], [0.0, 0.64], [-0.08, 0.5], [-0.3, 0.46]]), 0.24);
  o.sym(() => {
    o.peau(corps, z2(FLANC), S, { ep: 0.016, pas: 0.08, trous: ouies });
    for (const c of ouies) cuvette(o, TROU, c, S, 0.035);
    for (const [t, c] of p.flancPeint ?? []) o.peau(teinte(t), z2(c), S, { d: 0.003, pas: 0.08 });
    for (const [t, c, r] of p.filets ?? []) o.filet(teinte(t), z2(c), r, S, 0.004);
    if (p.ailes === "conduit") {
      // Lames étagées sous une joue peinte, détachée du flanc.
      for (const y of [0.778, 0.752, 0.726]) lame(F, NOIRMAT, [S.h(Z(-0.66), y) - 0.02, y, Z(-0.67)], [S.h(Z(-0.66), y) + 0.04, y - 0.004, Z(-0.655)], 0.115);
      o.peau(corps, z2([[-0.655, 0.785], [-0.572, 0.786], [-0.556, 0.75], [-0.575, 0.716], [-0.64, 0.714]]), S, { d: 0.044, ep: 0.006 });
    } else if (p.ailes === "lames") lame(F, NOIRMAT, [S.h(Z(-0.74), 0.775) - 0.01, 0.775, Z(-0.74)], [S.h(Z(-0.74), 0.775) + 0.055, 0.757, Z(-0.7)], 0.11);
  });
  F.de(teinte(p.sabot ?? "corps")).coque([[Z(-0.385), 0.19, 0.225, 0.05, 4], [Z(-0.3), 0.155, 0.24, 0.13, 4, 0.6], [zC + 0.1, 0.15, 0.24, 0.14, 4, 0.6], [0.14, 0.18, 0.23, 0.1, 4]], { n: 18, sub: 2 });
}
