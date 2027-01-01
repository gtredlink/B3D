// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Coupés à moteur arrière, une génération par bloc (familles « Boxer I » à « Boxer VIII ») : voir le mode d'emploi en tête d'autoPortraits.ts.
 * Chaque génération a une caisse et des versions qui n'en changent que les ailes, le bouclier et l'aileron.
 * Les quatre premières partagent le même habitacle (refroidissement par air) ; leurs points sont comptés depuis l'essieu avant.
 */
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { optique992 } from "./coupes.ts";
import { cercle, joue, jupe, rect, sombre } from "./sportives.ts";
import { BLANC, CHROME, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

type Ligne = readonly [number, number, number?][];
const AMBRE = 0xe8780e, CAOUTCHOUC = 0x131416;
/** Points comptés depuis l'essieu avant, ramenés au bout de la voiture. */
const depuis = (av: number, l: Ligne): Ligne => l.map(([e, y, r]) => (r === undefined ? [av + e, y] : [av + e, y, r]) as Ligne[number]);
const pts = (av: number, l: readonly Pt[]): Pt[] => l.map(([e, y]) => [av + e, y]);

/** Habitacle commun aux quatre générations à air : pare-brise droit, pavillon en arc, custode en goutte. */
const TOIT_AIR: Ligne = [[0.565, 0.912, 0.04], [1.035, 1.262, 0.10], [1.37, 1.310, 0.30], [1.69, 1.296, 0.35], [2.00, 1.234, 0.35], [2.25, 1.140, 0.30], [2.46, 1.036, 0.25], [2.68, 0.935, 0.25]];
const VITRES_AIR: readonly Pt[] = [[0.81, 0.898], [1.10, 1.190], [1.23, 1.226], [1.54, 1.228], [1.81, 1.200], [2.01, 1.138], [2.18, 1.046], [2.295, 0.955], [2.29, 0.918], [2.21, 0.898]];
const FLANC_AIR: Ligne = [[-0.12, 0.812, 0.3], [0.30, 0.842, 0.3], [0.85, 0.858, 0.3], [1.50, 0.862, 0.3], [2.05, 0.872, 0.3], [2.45, 0.868, 0.25]];

interface CorpsAir {
  /** Porte-à-faux avant (m). */
  av: number;
  /** Capot sur l'axe, crête de l'aile, flanc : devant l'habitacle ; dessus et flanc : derrière. */
  capot: Ligne; crete: Ligne; flancAv: Ligne; dos: Ligne; flancAr: Ligne;
  /** Écart de la crête à l'axe : phare, pare-brise. */
  ecart: readonly [number, number];
  relief: number; poupe: readonly [number, number][];
}
const corpsAir = (k: CorpsAir): Omit<Portrait, "visage" | "pieces"> => ({
  archesPleines: true, sansAntenne: true, pli: 0.005, ailes: [k.relief, 0.12],
  profil: depuis(k.av, [...k.capot, ...TOIT_AIR, ...k.dos]),
  ceinture: depuis(k.av, [...k.flancAv, ...FLANC_AIR, ...k.flancAr]),
  torpilles: { crete: depuis(k.av, k.crete), ecart: [[0, k.ecart[0]], [k.av - 0.3, k.ecart[0] + 0.01, 0.3], [k.av + 0.65, k.ecart[1]]], pied: 0.15, retombee: 0.09 },
  vitres: pts(k.av, VITRES_AIR), montants: [[k.av + 1.715, k.av + 1.805, 0.018], [k.av + 1.055, k.av + 1.150, 0.008]], porte: k.av + 1.70, cintre: [0.24, 0.08],
  poupe: k.poupe,
  lunette: { dessus: [[-0.1, 1.36], [0.46, 1.33], [0.53, 0.90], [0.45, 0.80], [-0.1, 0.77]] },
});

/** Phare rond à verre bombé : cercle, verre clair, cuvette, ampoule. */
function phare(o: Outils, x: number, y: number, r: number, lit: readonly Pt[], cercleClair = CHROME) {
  const v = (k: number, mat: number, coul: number, dy = 0) => o.zone(-1, { face: cercle(x, y + dy, r * k, k > 0.5 ? 24 : 14), cote: lit }, mat, coul);
  v(1, M.CHROME, cercleClair); v(0.87, M.LAQUE, 0x2a3038); v(0.83, M.PHARE, 0xc9d3dd); v(0.62, M.PHARE, 0xb3bfca); v(0.24, M.PHARE, 0xf4f8ff, r * 0.04);
}
/** Joints du capot avant, du phare au coin du pare-brise. */
const jointCapot = (o: Outils, d0: number, x0: number, d1: number, x1: number) => o.zone(-1, { dessus: [[x0, d0], [x0 + 0.006, d0], [x1 + 0.006, d1], [x1, d1]] }, M.PLASTIQUE, NOIR);
/** Grille du moteur : barrettes sur fond noir, de `d0` à `d1` depuis le bout arrière. */
function grilleMoteur(o: Outils, d0: number, d1: number, demi: number, n: number, mat: number, coul: number) {
  o.zone(1, { dessus: [[-0.1, d0], [demi, d0], [demi * 0.95, d1], [-0.1, d1]] }, M.PLASTIQUE, NOIR);
  for (let i = 0; i < n; i++) { const d = d1 + ((d0 - d1) * (i + 0.5)) / n; o.zone(1, { dessus: [[-0.1, d], [demi * 0.96, d], [demi * 0.96, d + 0.012], [-0.1, d + 0.012]] }, mat, coul); }
}

/* ---------- Boxer I (1963-1973) : pare-chocs fins, clignotants à grille sous les phares, joncs chromés ---------- */
const AV1 = 0.80, AR1 = 1.091;
const BOXER1 = corpsAir({
  av: AV1, relief: 0.010, ecart: [0.555, 0.62],
  capot: [[-0.80, 0.390], [-0.785, 0.472, 0.02], [-0.755, 0.500, 0.02], [-0.70, 0.560, 0.05], [-0.45, 0.672, 0.15], [-0.10, 0.762, 0.25], [0.25, 0.835, 0.3]],
  crete: [[-0.80, 0.45], [-0.73, 0.50], [-0.655, 0.575, 0.05], [-0.555, 0.745, 0.08], [-0.44, 0.805, 0.12], [-0.15, 0.852, 0.25], [0.20, 0.878, 0.3], [0.65, 0.905]],
  flancAv: [[-0.80, 0.45], [-0.71, 0.505, 0.05], [-0.60, 0.575, 0.04], [-0.54, 0.69, 0.03], [-0.44, 0.760, 0.08]],
  dos: [[2.92, 0.812, 0.2], [3.10, 0.708, 0.12], [3.21, 0.625, 0.05], [3.29, 0.560, 0.03], [3.363, 0.44]],
  flancAr: [[2.75, 0.806, 0.25], [3.02, 0.690, 0.2], [3.24, 0.575, 0.05], [3.363, 0.43]],
  poupe: [[0.15, 0.10], [0.28, 0.02], [0.42, 0], [0.49, 0], [0.515, 0.055], [0.63, 0.075], [0.9, 0.12]],
});
function visage1(o: Outils, rs: boolean) {
  const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur;
  const bas: Pt[] = rect(-0.1, 0.40, 0.40, 0.62), lit: Pt[] = rect(-0.1, 0.42, 0.5, 0.95);
  // Clignotant orange qui tourne sur l'aile, grille d'avertisseur noire côté calandre.
  zone(-1, { face: [[0.375, 0.478], [1.1, 0.478], [1.1, 0.562], [0.375, 0.562]], cote: bas }, M.CHROME, 0xb7bdc5);
  zone(-1, { face: [[0.385, 0.486], [0.545, 0.486], [0.545, 0.554], [0.385, 0.554]], cote: bas }, M.PLASTIQUE, NOIR);
  for (const y of [0.508, 0.532]) trait(-1, [[0.39, y], [0.54, y]], 0.005, M.CHROME, rs ? 0x3a3f47 : 0xaab1ba, bas);
  zone(-1, { face: [[0.555, 0.486], [1.1, 0.486], [1.1, 0.554], [0.555, 0.554]], cote: bas }, M.CLIGNO, AMBRE);
  phare(o, 0.570, 0.682, 0.100, lit);
  // Pare-chocs à bandeau de caoutchouc, jupe noire dessous.
  trait(-1, [[-0.1, 0.470], [1.1, 0.470]], 0.007, M.PLASTIQUE, sombre(caisse, 0.35), rect(-0.1, 0.60, 0.3, 0.6));
  if (!rs) trait(-1, [[-0.1, 0.432], [1.1, 0.432]], 0.034, M.CHROME, CHROME, rect(-0.1, 0.52, 0.3, 0.6));
  trait(-1, [[-0.1, 0.432], [1.1, 0.432]], 0.018, M.PLASTIQUE, CAOUTCHOUC, rect(-0.1, 0.52, 0.3, 0.6));
  zone(-1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.175], [0.72, 0.205], [-0.1, 0.215]] }, M.PLASTIQUE, NOIR);
  cr.plaque(-1, 0.345, 0.26, 0.050, P.PC_AV);
  jointCapot(o, 0.13, 0.330, AV1 + 0.50, 0.44);
  zone(-1, { dessus: rect(-0.1, 0.20, AV1 + 0.40, AV1 + 0.455) }, M.PLASTIQUE, NOIR);
  // Bas de caisse : jonc chromé, ou bandeau de couleur de la version allégée.
  flanc(-1, [[1.16, 0.185], [2.72, 0.185], [2.72, 0.203], [1.16, 0.203]], M.CHROME, 0xb7bdc5); jupe(o, 1.16, 2.72, 0.175, M.PLASTIQUE, NOIR);
  if (rs) flanc(-1, [[1.18, 0.265], [2.70, 0.265], [2.70, 0.345], [1.18, 0.345]], M.LAQUE, 0xb5121b);
  grilleMoteur(o, rs ? 0.74 : 0.68, rs ? 0.56 : 0.45, 0.36, 5, M.CHROME, rs ? 0x33373d : 0xaab1ba);
  // Feux couchés sous l'arête du capot moteur, cerclés de chrome ; plaque entre les deux, butoirs sur le pare-chocs.
  const fin: Pt[] = rect(-0.1, 0.40, 0.3, 0.8);
  zone(1, { face: [[0.395, 0.514], [1.1, 0.514], [1.1, 0.624], [0.395, 0.632]], cote: fin }, M.CHROME, CHROME);
  zone(1, { face: [[0.405, 0.523], [0.625, 0.523], [0.625, 0.620], [0.405, 0.622]], cote: fin }, M.FEU, ROUGE);
  zone(1, { face: [[0.635, 0.523], [1.1, 0.523], [1.1, 0.616], [0.635, 0.619]], cote: fin }, M.CLIGNO, AMBRE);
  if (!rs) trait(1, [[-0.1, 0.440], [1.1, 0.440]], 0.034, M.CHROME, CHROME, rect(-0.1, 0.56, 0.3, 0.6));
  trait(1, [[-0.1, 0.440], [1.1, 0.440]], 0.018, M.PLASTIQUE, CAOUTCHOUC, rect(-0.1, 0.56, 0.3, 0.6));
  zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.215], [-0.1, 0.235]] }, M.PLASTIQUE, NOIR);
  cr.plaque(1, 0.560, 0.26, 0.050, P.PC_AR);
}
function pieces1(o: Outils, rs: boolean) {
  const y = 0.455;
  if (!rs) butoirs(o, 0.36, y, AV1 + 2.271 + AR1 - 0.030, CHROME, 0.040, 0.13);
  // Queue de canard : la poupe de la version allégée se relève derrière la grille.
  if (rs) queue(o, { d0: 0.62, d1: 0.235, d2: 0.20, y: 0.865, demi: 0.62, creux: 1.5 });
  o.sortie(-0.42, 0.215, 0.034, 0.03, 1, true);
}

interface Queue {
  /** Depuis le bout arrière : départ sur le capot moteur, lèvre, pied de la face arrière. */
  d0: number; d1: number; d2: number;
  /** Hauteur de la lèvre et demi-largeur. */
  y: number; demi: number;
  /** Au-dessus de 1, le dessus reste au ras du capot puis se redresse d'un coup. */
  creux: number;
  /** Lèvre de caoutchouc noir (épaisseur), avancée des bouts vers l'avant. */
  levre?: number; fuite?: number; mat?: number; coul?: number;
}
/** Aileron plein, d'un seul tenant avec le capot moteur : dessus creusé qui remonte à la lèvre, face arrière rentrante, bouts qui meurent sur l'aile. */
function queue(o: Outils, k: Queue) {
  const { so, c, carene, couleur } = o.ca, p = new THREE.Vector3(), nx = 24, nt = 7, nf = 4, fuite = k.fuite ?? 0.07, mat = k.mat ?? M.PEINTURE, coul = k.coul ?? couleur;
  const sol = (x: number, z: number) => carene.surDessus(z, Math.min(Math.abs(x), carene.demi(z) * 0.97), p).y;
  const col = (i: number) => {
    const u = -1 + (2 * i) / nx, x = k.demi * u, b = Math.max(0, (Math.abs(u) - 0.55) / 0.45), f = fuite * u * u, z0 = c.zAr - k.d0 - f, z1 = c.zAr - k.d1 - f, z2 = c.zAr - k.d2 - f;
    const s1 = sol(x, z1), h = Math.max(0, k.y - s1) * (1 - b * b * b), dessus: [number, number][] = [], dos: [number, number][] = [];
    for (let j = 0; j <= nt; j++) { const t = j / nt, z = z0 + (z1 - z0) * t; dessus.push([sol(x, z) + 0.002 + h * t ** k.creux, z]); }
    const haut = dessus[nt][0], bas = sol(x, z2) - 0.012, e = Math.min(k.levre ?? 0.012, h);
    dos.push([haut, z1], [haut - e, z1 + 0.004]);
    for (let j = 1; j <= nf; j++) { const t = j / nf; dos.push([haut - e + (bas - haut + e) * t, z1 + 0.004 + (z2 - z1 - 0.004) * t - Math.sin(Math.PI * t) * Math.min(0.03, h * 0.2)]); }
    return { x, dessus, dos };
  };
  const cols = Array.from({ length: nx + 1 }, (_, i) => col(i));
  // Normale vraie de la nappe : les flancs de l'aileron s'ombrent comme la tôle.
  const N = (l: "dessus" | "dos", i: number, j: number) => {
    const r = cols[i][l], a = r[Math.max(0, j - 1)], b = r[Math.min(r.length - 1, j + 1)], g = cols[Math.max(0, i - 1)], d = cols[Math.min(nx, i + 1)];
    const v = new THREE.Vector3(0, b[0] - a[0], b[1] - a[1]).cross(new THREE.Vector3(d.x - g.x, d[l][j][0] - g[l][j][0], d[l][j][1] - g[l][j][1])).normalize(); return [v.x, v.y, v.z];
  };
  const S = (l: "dessus" | "dos", i: number, j: number) => [cols[i].x, cols[i][l][j][0], cols[i][l][j][1], ...N(l, i, j), 0, 0, 0];
  for (let i = 0; i < nx; i++) for (const l of ["dessus", "dos"] as const) {
    for (let j = 0; j + 1 < cols[i][l].length; j++) {
      const noir = Boolean(k.levre) && ((l === "dos" && j === 0) || (l === "dessus" && j === nt - 1)), m = noir ? M.PLASTIQUE : mat, cc = noir ? CAOUTCHOUC : coul;
      so.facette(S(l, i, j), S(l, i, j + 1), S(l, i + 1, j + 1), m, cc, P.AILERON); so.facette(S(l, i, j), S(l, i + 1, j + 1), S(l, i + 1, j), m, cc, P.AILERON);
    }
  }
}
/** Butoirs de pare-chocs arrondis, des deux côtés. */
function butoirs(o: Outils, x: number, y: number, d: number, coul: number, lx: number, ly: number, mat: number = M.CHROME) {
  const { so, c } = o.ca;
  for (const s of [-1, 1]) so.geo(new THREE.CapsuleGeometry(lx * 0.62, ly - lx, 3, 8), mat, coul, new THREE.Matrix4().makeTranslation(s * x, y, c.zAv + d));
}

/* ---------- Boxer II (1974-1989) : gros pare-chocs à soufflets, clignotants dans le pare-chocs, bandeau rouge à l'arrière ---------- */
const AV2 = 0.895, AR2 = 1.124, L2 = AV2 + 2.272 + AR2;
const corps2 = (large: boolean) => corpsAir({
  av: AV2, relief: large ? 0.022 : 0.012, ecart: large ? [0.560, 0.63] : [0.555, 0.62],
  capot: [[-0.895, 0.36], [-0.885, 0.485, 0.02], [-0.865, 0.508, 0.015], [-0.765, 0.520, 0.02], [-0.715, 0.565, 0.04], [-0.45, 0.672, 0.15], [-0.10, 0.762, 0.25], [0.25, 0.835, 0.3]],
  crete: [[-0.895, 0.40], [-0.78, 0.505], [-0.665, 0.580, 0.05], [-0.560, 0.750, 0.08], [-0.44, 0.808, 0.12], [-0.15, 0.852, 0.25], [0.20, 0.878, 0.3], [0.65, 0.905]],
  flancAv: [[-0.895, 0.42], [-0.73, 0.510, 0.03], [-0.62, 0.575, 0.04], [-0.55, 0.69, 0.03], [-0.44, 0.762, 0.08]],
  dos: [[2.92, 0.812, 0.2], [3.10, 0.708, 0.12], [3.20, 0.628, 0.05], [3.255, 0.540, 0.03], [3.375, 0.515, 0.02], [3.396, 0.40]],
  flancAr: [[2.75, 0.806, 0.25], [3.02, 0.690, 0.2], [3.22, 0.580, 0.05], [3.396, 0.42]],
  poupe: [[0.15, 0.10], [0.28, 0.02], [0.40, 0], [0.50, 0.005], [0.525, 0.115], [0.64, 0.145], [0.9, 0.19]],
});
function visage2(o: Outils, turbo: boolean) {
  const { zone, trait, flanc, cr } = o, bas = rect(-0.1, 0.36, 0.25, 0.62), fin = rect(-0.1, 0.45, 0.3, 0.8);
  // Pare-chocs : bandeau de caoutchouc, clignotants, antibrouillards.
  zone(-1, { face: [[0.515, 0.372], [1.1, 0.372], [1.1, 0.432], [0.515, 0.432]], cote: bas }, M.CLIGNO, AMBRE);
  zone(-1, { face: rect(0.315, 0.490, 0.300, 0.385) }, M.LAQUE, NOIR); zone(-1, { face: rect(0.330, 0.475, 0.312, 0.373) }, M.PHARE, 0xd8d3b0);
  trait(-1, [[-0.1, 0.458], [1.1, 0.458]], 0.030, M.PLASTIQUE, CAOUTCHOUC, rect(-0.1, 0.40, 0.3, 0.6));
  zone(-1, { dessus: [[-0.1, 0.105], [0.44, 0.112], [0.44, 0.145], [-0.1, 0.140]] }, M.PLASTIQUE, CAOUTCHOUC);
  phare(o, 0.570, 0.688, 0.100, rect(-0.1, 0.52, 0.52, 0.95), turbo ? o.ca.couleur : CHROME);
  zone(-1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.150], [0.72, 0.185], [-0.1, 0.195]] }, M.PLASTIQUE, NOIR);
  cr.plaque(-1, 0.345, 0.26, 0.050, P.PC_AV);
  jointCapot(o, 0.20, 0.330, AV2 + 0.50, 0.44);
  zone(-1, { dessus: rect(-0.1, 0.20, AV2 + 0.40, AV2 + 0.455) }, M.PLASTIQUE, NOIR);
  jupe(o, AV2 + 0.36, AV2 + 1.92, 0.180, M.PLASTIQUE, NOIR);
  if (turbo) flanc(-1, [[AV2 + 1.80, 0.20], [AV2 + 1.955, 0.20], [AV2 + 1.930, 0.42], [AV2 + 1.985, 0.545], [AV2 + 1.895, 0.545], [AV2 + 1.83, 0.42]], M.PLASTIQUE, CAOUTCHOUC);
  if (!turbo) grilleMoteur(o, 0.76, 0.52, 0.36, 7, M.LAQUE, 0x33373d);
  // Bandeau réfléchissant d'un feu à l'autre, clignotants dehors, pare-chocs à butoirs noirs.
  zone(1, { face: [[-0.1, 0.548], [1.1, 0.548], [1.1, 0.632], [-0.1, 0.632]], cote: fin }, M.PLASTIQUE, NOIR);
  zone(1, { face: rect(-0.1, 0.42, 0.555, 0.624), cote: fin }, M.FEU, 0x8a1016);
  zone(1, { face: rect(0.43, 0.63, 0.555, 0.624), cote: fin }, M.FEU, ROUGE); zone(1, { face: rect(0.52, 0.585, 0.562, 0.617), cote: fin }, M.PHARE, 0xe8e8e4);
  zone(1, { face: rect(0.64, 1.1, 0.555, 0.624), cote: fin }, M.CLIGNO, AMBRE);
  trait(1, [[-0.1, 0.462], [1.1, 0.462]], 0.030, M.PLASTIQUE, CAOUTCHOUC, rect(-0.1, 0.52, 0.3, 0.6));
  flanc(1, [[0.445, 0.405], [0.505, 0.405], [0.505, 0.530], [0.445, 0.530]], M.PLASTIQUE, CAOUTCHOUC);
  zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.235], [-0.1, 0.255]] }, M.PLASTIQUE, NOIR);
  cr.plaque(1, 0.385, 0.26, 0.050, P.PC_AR);
}
function pieces2(o: Outils, turbo: boolean) {
  butoirs(o, 0.335, 0.440, L2 - 0.020, CAOUTCHOUC, 0.075, 0.17, M.PLASTIQUE);
  if (turbo) { baleine(o, L2, 0.895, 0.935, 0.665); o.sortie(-0.40, 0.215, 0.036, 0.03, 1, true); o.sortie(-0.49, 0.215, 0.036, 0.03, 1, true); }
  else o.sortie(-0.42, 0.215, 0.036, 0.03, 1, true);
}
/** Queue de baleine : socle étroit fondu dans le capot moteur, plateau débordant à bord de caoutchouc relevé, prise d'air de l'échangeur dessus. */
function baleine(o: Outils, L: number, y0: number, y1: number, demi: number) {
  const { so, c, couleur } = o.ca, nt = 8, d0 = L - 0.80, d1 = L - 0.185, ep = 0.030, bord = 0.034;
  queue(o, { d0: 0.84, d1: 0.36, d2: 0.34, y: y0 - 0.012, demi: 0.50, creux: 0.7, fuite: 0.02 });
  // Contour en plan : s'élargit d'un trait, angles arrière arrondis.
  const R = Array.from({ length: nt + 1 }, (_, j) => { const t = 1 - (1 - j / nt) ** 1.7; return { z: c.zAv + d0 + (d1 - d0) * t, w: demi * Math.min(1, 0.70 + 0.62 * t) * (t > 0.8 ? Math.sqrt(1 - ((t - 0.8) / 0.2) ** 2 * 0.42) : 1), y: y0 + (y1 - y0) * t * t, h: bord * Math.min(1, t * 1.6) }; });
  const S = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => [x, y, z, nx, ny, nz, 0, 0, 0], quad = (A: number[], B: number[], C: number[], D: number[], m: number, cc: number) => { so.facette(A, B, C, m, cc, P.AILERON); so.facette(A, C, D, m, cc, P.AILERON); };
  for (let j = 0; j < nt; j++) {
    const a = R[j], b = R[j + 1], ga = 0.045, i0 = a.w - ga, i1 = b.w - ga;
    quad(S(-i0, a.y, a.z, 0, 1, 0), S(-i1, b.y, b.z, 0, 1, 0), S(i1, b.y, b.z, 0, 1, 0), S(i0, a.y, a.z, 0, 1, 0), M.PEINTURE, couleur);
    quad(S(-a.w, a.y - ep, a.z, 0, -1, 0), S(-b.w, b.y - ep, b.z, 0, -1, 0), S(b.w, b.y - ep, b.z, 0, -1, 0), S(a.w, a.y - ep, a.z, 0, -1, 0), M.PLASTIQUE, CAOUTCHOUC);
    for (const s of [-1, 1]) {
      quad(S(s * i0, a.y, a.z, -s, 0.3, 0), S(s * i1, b.y, b.z, -s, 0.3, 0), S(s * (b.w - 0.012), b.y + b.h, b.z, -s, 0.6, 0), S(s * (a.w - 0.012), a.y + a.h, a.z, -s, 0.6, 0), M.PLASTIQUE, CAOUTCHOUC);
      quad(S(s * (a.w - 0.012), a.y + a.h, a.z, s, 0.5, 0), S(s * (b.w - 0.012), b.y + b.h, b.z, s, 0.5, 0), S(s * b.w, b.y - ep, b.z, s, 0, 0), S(s * a.w, a.y - ep, a.z, s, 0, 0), M.PLASTIQUE, CAOUTCHOUC);
    }
  }
  const f = R[nt], z = f.z, g = z - 0.05;
  quad(S(-f.w, f.y - ep, z, 0, 0, 1), S(f.w, f.y - ep, z, 0, 0, 1), S(f.w - 0.012, f.y + f.h, z, 0, 0.3, 1), S(-f.w + 0.012, f.y + f.h, z, 0, 0.3, 1), M.PLASTIQUE, CAOUTCHOUC);
  quad(S(-f.w + 0.012, f.y + f.h, z, 0, 1, -0.5), S(f.w - 0.012, f.y + f.h, z, 0, 1, -0.5), S(f.w - 0.045, f.y - 0.004, g, 0, 1, -0.5), S(-f.w + 0.045, f.y - 0.004, g, 0, 1, -0.5), M.PLASTIQUE, CAOUTCHOUC);
  for (let i = 0; i < 6; i++) so.geo(new THREE.BoxGeometry(0.62, 0.014, 0.018), M.PLASTIQUE, CAOUTCHOUC, new THREE.Matrix4().makeTranslation(0, y0 + 0.008 + 0.002 * i, c.zAv + d0 + 0.12 + i * 0.034), P.AILERON);
}

/* ---------- Boxer III (1989-1994) : mêmes phares droits, boucliers lisses, bandeau de feux d'un seul tenant ---------- */
const AV3 = 0.865, AR3 = 1.113, L3 = AV3 + 2.272 + AR3;
const corps3 = (large: boolean) => corpsAir({
  av: AV3, relief: large ? 0.022 : 0.012, ecart: large ? [0.560, 0.63] : [0.555, 0.62],
  capot: [[-0.865, 0.38], [-0.855, 0.470, 0.04], [-0.820, 0.530, 0.04], [-0.715, 0.592, 0.06], [-0.45, 0.676, 0.15], [-0.10, 0.762, 0.25], [0.25, 0.835, 0.3]],
  crete: [[-0.865, 0.42], [-0.76, 0.525], [-0.655, 0.590, 0.05], [-0.550, 0.750, 0.08], [-0.44, 0.808, 0.12], [-0.15, 0.852, 0.25], [0.20, 0.878, 0.3], [0.65, 0.905]],
  flancAv: [[-0.865, 0.43], [-0.72, 0.535, 0.05], [-0.61, 0.590, 0.04], [-0.54, 0.69, 0.03], [-0.44, 0.762, 0.08]],
  dos: [[2.92, 0.812, 0.2], [3.10, 0.712, 0.12], [3.23, 0.625, 0.04], [3.30, 0.560, 0.04], [3.360, 0.500, 0.04], [3.385, 0.38]],
  flancAr: [[2.75, 0.806, 0.25], [3.02, 0.690, 0.2], [3.24, 0.575, 0.05], [3.385, 0.42]],
  poupe: [[0.15, 0.06], [0.28, 0.01], [0.40, 0], [0.50, 0.02], [0.545, 0.065], [0.64, 0.095], [0.9, 0.15]],
});
function visage3(o: Outils, turbo: boolean) {
  const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur, bas = rect(-0.1, 0.36, 0.2, 0.62), fin = rect(-0.1, 0.46, 0.3, 0.8), ombre = sombre(caisse, 0.5);
  // Bouclier lisse : bloc clignotant et antibrouillard, joint sous les phares, bouche basse en trois parties.
  zone(-1, { face: [[0.480, 0.392], [1.1, 0.392], [1.1, 0.468], [0.480, 0.468]], cote: bas }, M.LAQUE, NOIR);
  zone(-1, { face: rect(0.492, 0.640, 0.402, 0.459), cote: bas }, M.PHARE, 0xdcdccc); zone(-1, { face: rect(0.650, 1.1, 0.402, 0.459), cote: bas }, M.CLIGNO, AMBRE);
  trait(-1, [[-0.1, 0.512], [1.1, 0.512]], 0.007, M.PLASTIQUE, ombre, rect(-0.1, 0.45, 0.3, 0.7));
  zone(-1, { face: [[-0.1, 0.205], [0.36, 0.205], [0.40, 0.268], [-0.1, 0.268]] }, M.PLASTIQUE, NOIR);
  zone(-1, { face: [[0.47, 0.215], [0.74, 0.225], [0.72, 0.295], [0.49, 0.285]] }, M.PLASTIQUE, NOIR);
  zone(-1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.135], [-0.1, 0.160]] }, M.PLASTIQUE, NOIR);
  phare(o, 0.570, 0.690, 0.100, rect(-0.1, 0.49, 0.52, 0.95), caisse);
  cr.plaque(-1, 0.365, 0.26, 0.050, P.PC_AV);
  jointCapot(o, 0.12, 0.330, AV3 + 0.50, 0.44);
  zone(-1, { dessus: rect(-0.1, 0.20, AV3 + 0.40, AV3 + 0.455) }, M.PLASTIQUE, NOIR);
  jupe(o, AV3 + 0.36, AV3 + 1.92, 0.200, M.PEINTURE, sombre(caisse, 0.82)); jupe(o, AV3 + 0.36, AV3 + 1.92, 0.140, M.PLASTIQUE, NOIR);
  if (turbo) flanc(-1, [[AV3 + 1.84, 0.22], [AV3 + 1.955, 0.22], [AV3 + 1.930, 0.42], [AV3 + 1.980, 0.530], [AV3 + 1.905, 0.530], [AV3 + 1.85, 0.42]], M.PEINTURE, sombre(caisse, 0.6));
  if (!turbo) grilleMoteur(o, 0.78, 0.50, 0.40, 8, M.LAQUE, 0x33373d);
  // Bandeau rouge continu, bouclier plein.
  zone(1, { face: rect(-0.1, 1.1, 0.545, 0.630), cote: fin }, M.LAQUE, NOIR);
  zone(1, { face: rect(-0.1, 0.42, 0.552, 0.623), cote: fin }, M.FEU, 0x9a1218); zone(1, { face: rect(0.43, 1.1, 0.552, 0.623), cote: fin }, M.FEU, ROUGE);
  zone(1, { face: rect(0.66, 1.1, 0.588, 0.623), cote: fin }, M.CLIGNO, AMBRE); zone(1, { face: rect(0.50, 0.60, 0.558, 0.580), cote: fin }, M.PHARE, 0xe8e8e4);
  trait(1, [[-0.1, 0.505], [1.1, 0.505]], 0.007, M.PLASTIQUE, ombre, rect(-0.1, 0.55, 0.3, 0.7));
  zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.215], [-0.1, 0.240]] }, M.PLASTIQUE, NOIR);
  cr.plaque(1, 0.405, 0.26, 0.050, P.PC_AR);
}
function pieces3(o: Outils, turbo: boolean) {
  if (turbo) { baleine(o, L3, 0.900, 0.945, 0.660); o.sortie(0.46, 0.225, 0.045, 0.03, 1.25); }
  else o.sortie(0.46, 0.225, 0.045, 0.03, 1.25, true);
}

/* ---------- Boxer IV (1994-1998) : phares couchés sur des ailes basses, hanches rondes, bandeau de feux incliné ---------- */
const AV4 = 0.905, AR4 = 1.068, L4 = AV4 + 2.272 + AR4;
const corps4 = (large: boolean) => corpsAir({
  av: AV4, relief: large ? 0.020 : 0.014, ecart: large ? [0.575, 0.65] : [0.565, 0.64],
  capot: [[-0.905, 0.36], [-0.895, 0.450, 0.04], [-0.850, 0.520, 0.05], [-0.74, 0.585, 0.08], [-0.45, 0.680, 0.2], [-0.10, 0.766, 0.25], [0.25, 0.838, 0.3]],
  crete: [[-0.905, 0.40], [-0.82, 0.510], [-0.71, 0.585, 0.06], [-0.55, 0.700, 0.12], [-0.38, 0.778, 0.16], [-0.12, 0.838, 0.25], [0.20, 0.872, 0.3], [0.65, 0.905]],
  flancAv: [[-0.905, 0.42], [-0.76, 0.530, 0.05], [-0.64, 0.590, 0.06], [-0.50, 0.68, 0.08], [-0.35, 0.755, 0.12]],
  dos: [[2.92, 0.822, 0.2], [3.10, 0.735, 0.10], [3.21, 0.655, 0.06], [3.285, 0.565, 0.05], [3.325, 0.480, 0.04], [3.340, 0.38]],
  flancAr: [[2.75, 0.812, 0.25], [3.02, 0.712, 0.2], [3.22, 0.600, 0.06], [3.340, 0.42]],
  poupe: [[0.15, 0.05], [0.28, 0.01], [0.42, 0], [0.52, 0.025], [0.60, 0.065], [0.70, 0.12], [0.9, 0.17]],
});
type Sorte4 = "route" | "rs" | "turbo" | "clubt";
function visage4(o: Outils, v: Sorte4) {
  const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur, bas = rect(-0.1, 0.40, 0.15, 0.62), fin: Pt[] = [[-0.1, 0.55], [0.42, 0.62], [0.42, 0.70], [-0.1, 0.73]], ombre = sombre(caisse, 0.5), large = v === "turbo" || v === "clubt";
  // Bandeaux minces du bouclier : clair dedans, orange dehors ; bouche basse et prises d'angle.
  zone(-1, { face: [[0.430, 0.385], [1.1, 0.400], [1.1, 0.455], [0.430, 0.440]], cote: bas }, M.LAQUE, NOIR);
  zone(-1, { face: [[0.440, 0.392], [0.650, 0.396], [0.650, 0.438], [0.440, 0.434]], cote: bas }, M.PHARE, 0xe2e2d8); zone(-1, { face: [[0.660, 0.396], [1.1, 0.406], [1.1, 0.449], [0.660, 0.439]], cote: bas }, M.CLIGNO, AMBRE);
  zone(-1, { face: large ? [[-0.1, 0.185], [0.40, 0.185], [0.42, 0.290], [-0.1, 0.290]] : [[-0.1, 0.200], [0.40, 0.200], [0.42, 0.265], [-0.1, 0.265]] }, M.PLASTIQUE, NOIR);
  zone(-1, { face: large ? [[0.47, 0.185], [0.78, 0.200], [0.80, 0.335], [0.50, 0.325]] : [[0.48, 0.205], [0.74, 0.215], [0.74, 0.280], [0.50, 0.270]] }, M.PLASTIQUE, NOIR);
  if (v !== "route") zone(-1, { cote: [[-0.1, 0.02], [0.60, 0.02], [0.60, 0.120], [-0.1, 0.165]] }, v === "clubt" ? M.PLASTIQUE : M.PEINTURE, v === "clubt" ? NOIR : sombre(caisse, 0.8));
  else zone(-1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.125], [-0.1, 0.150]] }, M.PLASTIQUE, NOIR);
  phare(o, 0.590, 0.668, 0.098, rect(-0.1, 0.62, 0.52, 0.95), caisse);
  cr.plaque(-1, 0.345, 0.26, 0.050, P.PC_AV);
  jointCapot(o, 0.16, 0.330, AV4 + 0.50, 0.44);
  zone(-1, { dessus: rect(-0.1, 0.20, AV4 + 0.40, AV4 + 0.455) }, M.PLASTIQUE, NOIR);
  jupe(o, AV4 + 0.36, AV4 + 1.92, 0.205, M.PEINTURE, sombre(caisse, 0.82)); jupe(o, AV4 + 0.36, AV4 + 1.92, 0.135, M.PLASTIQUE, NOIR);
  if (v === "turbo") flanc(-1, [[AV4 + 1.90, 0.475], [AV4 + 1.970, 0.460], [AV4 + 2.020, 0.610], [AV4 + 1.955, 0.630]], M.PLASTIQUE, NOIR);
  if (!large) grilleMoteur(o, 0.76, 0.46, 0.44, 8, M.LAQUE, 0x33373d);
  // Bandeau de feux incliné, plus haut dehors ; bouclier rond.
  zone(1, { face: [[-0.1, 0.580], [0.50, 0.580], [1.1, 0.600], [1.1, 0.690], [0.50, 0.665], [-0.1, 0.660]], cote: fin }, M.LAQUE, NOIR);
  zone(1, { face: [[-0.1, 0.587], [0.40, 0.587], [0.40, 0.655], [-0.1, 0.653]], cote: fin }, M.FEU, 0x9a1218); zone(1, { face: [[0.41, 0.587], [0.50, 0.587], [1.1, 0.608], [1.1, 0.683], [0.50, 0.658], [0.41, 0.656]], cote: fin }, M.FEU, ROUGE);
  zone(1, { face: [[0.62, 0.628], [1.1, 0.645], [1.1, 0.683], [0.62, 0.662]], cote: fin }, M.CLIGNO, AMBRE);
  trait(1, [[-0.1, 0.535], [1.1, 0.545]], 0.007, M.PLASTIQUE, ombre, rect(-0.1, 0.50, 0.3, 0.7));
  zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.195], [-0.1, 0.225]] }, M.PLASTIQUE, NOIR);
  cr.plaque(1, 0.425, 0.26, 0.050, P.PC_AR);
}
function pieces4(o: Outils, v: Sorte4) {
  if (v === "turbo") queue(o, { d0: 0.84, d1: 0.190, d2: 0.30, y: 0.900, demi: 0.70, creux: 0.85, levre: 0.012, fuite: 0.12 });
  if (v === "rs") queue(o, { d0: 0.66, d1: 0.215, d2: 0.24, y: 0.850, demi: 0.66, creux: 1.3, levre: 0.014, fuite: 0.10 });
  if (v === "clubt") {
    // Ailes rapportées boulonnées, grand aileron à écopes.
    queue(o, { d0: 0.84, d1: 0.260, d2: 0.34, y: 0.880, demi: 0.66, creux: 0.9, levre: 0.020, fuite: 0.10 });
    o.aile(L4 - 0.44, L4 - 0.16, 1.020, 0.72, 0.026, M.PEINTURE, o.ca.couleur, [], 1, 0.006);
    joue(o, 0.560, [[L4 - 0.54, 0.86], [L4 - 0.36, 0.84], [L4 - 0.26, 1.008], [L4 - 0.40, 1.008]], 0.040, M.PEINTURE, o.ca.couleur);
    joue(o, 0.720, [[L4 - 0.46, 0.970], [L4 - 0.15, 0.970], [L4 - 0.13, 1.050], [L4 - 0.46, 1.035]], 0.012, M.PEINTURE, o.ca.couleur);
  }
  o.sortie(0.50, 0.225, 0.045, 0.03, 1.5);
}

/* ---------- Boxer V à VIII : refroidissement par eau, pare-brise couché loin devant ; points comptés depuis l'essieu avant, poupe depuis le bout ---------- */
interface CorpsEau { L: number; emp: number; h: number; av: number; profil: Ligne; ceinture: Ligne; vitres: readonly Pt[]; crete: Ligne; ecart: readonly [number, number]; relief: number; /** Longueur, empattement et hauteur du dessin d'origine. */ de: readonly [number, number, number] }
/** Un même dessin aux cotes de la version : la poupe suit le bout, l'habitacle suit l'essieu, la hauteur suit le toit. */
function corpsEau(k: CorpsEau): Omit<Portrait, "visage" | "pieces"> {
  const [L0, , h0] = k.de, ky = k.h / h0, dL = k.L - L0, seuil = k.av + 2.3;
  const place = (l: Ligne): Ligne => l.map(([e, y, r]) => { const d = k.av + e, x = d <= seuil ? d : d + dL * Math.min(1, (d - seuil) / 0.9), Y = y > 0.8 ? 0.8 + (y - 0.8) * (k.h - 0.8) / (h0 - 0.8) : y; return (r === undefined ? [x, Y] : [x, Y, r]) as Ligne[number]; });
  return {
    archesPleines: true, sansAntenne: true, pli: 0.004, ailes: [k.relief, 0.10],
    profil: place(k.profil), ceinture: place(k.ceinture), vitres: place(k.vitres.map(([e, y]) => [e, y])).map(([d, y]) => [d, y] as Pt), montants: [[k.av + 1.75, k.av + 1.81, 0.028]], porte: k.av + 1.81,
    torpilles: { crete: place(k.crete), ecart: [[0, k.ecart[0]], [k.av - 0.3, k.ecart[0] + 0.01, 0.3], [k.av + 0.65, k.ecart[1]]], pied: 0.16, retombee: 0.10 * ky },
    lunette: { dessus: [[-0.1, 1.60], [0.50, 1.56], [0.54, 1.02], [0.46, 0.88], [-0.1, 0.84]] },
  };
}
const DOS5: Ligne = [[2.30, 1.140, 0.3], [2.66, 0.990, 0.25], [2.95, 0.872, 0.2], [3.18, 0.785, 0.08], [3.30, 0.705, 0.05], [3.39, 0.575, 0.04], [3.43, 0.45]];
const TOIT5: Ligne = [[0.27, 0.895, 0.05], [1.0, 1.250, 0.14], [1.40, 1.305, 0.4], [1.86, 1.265, 0.35], ...DOS5];
const FLANC5: Ligne = [[0.30, 0.858, 0.3], [1.0, 0.866, 0.35], [1.8, 0.878, 0.35], [2.3, 0.905, 0.35], [2.75, 0.872, 0.3], [3.15, 0.735, 0.15], [3.43, 0.50]];
const VITRES5: readonly Pt[] = [[0.80, 0.888], [1.10, 1.130], [1.25, 1.186], [1.45, 1.205], [1.72, 1.190], [2.0, 1.134], [2.22, 1.052], [2.345, 0.980], [2.34, 0.950], [2.2, 0.918]];
const corps5 = (L: number, h: number, large: boolean, emp = 2.35) => corpsEau({ L, emp, h, av: 1.0, de: [4.43, 2.35, 1.305], relief: large ? 0.016 : 0.010, ecart: [0.610, 0.67], vitres: VITRES5,
  profil: [[-1.0, 0.44], [-0.98, 0.520, 0.05], [-0.90, 0.590, 0.08], [-0.60, 0.695, 0.18], [-0.20, 0.798, 0.25], ...TOIT5],
  ceinture: [[-1.0, 0.47], [-0.85, 0.605, 0.1], [-0.55, 0.725, 0.2], [-0.15, 0.822, 0.3], ...FLANC5],
  crete: [[-1.0, 0.45], [-0.84, 0.610], [-0.60, 0.728, 0.15], [-0.25, 0.812, 0.25], [0.25, 0.872, 0.3], [0.65, 0.905]] });
/** Boxer VI : même habitacle, phares ronds relevés sur des ailes plus hautes, taille plus marquée. */
const corps6 = (L: number, h: number, large: boolean, emp = 2.35) => corpsEau({ L, emp, h, av: 0.99, de: [4.42, 2.35, 1.305], relief: large ? 0.018 : 0.014, ecart: [0.605, 0.67], vitres: VITRES5,
  profil: [[-0.99, 0.44], [-0.97, 0.520, 0.05], [-0.89, 0.585, 0.08], [-0.60, 0.685, 0.18], [-0.20, 0.785, 0.25], ...TOIT5],
  ceinture: [[-0.99, 0.47], [-0.84, 0.600, 0.1], [-0.60, 0.715, 0.12], [-0.45, 0.775, 0.15], [-0.15, 0.832, 0.3], ...FLANC5],
  crete: [[-0.99, 0.45], [-0.82, 0.600], [-0.68, 0.715, 0.08], [-0.52, 0.788, 0.12], [-0.20, 0.840, 0.25], [0.25, 0.880, 0.3], [0.65, 0.905]] });
/** Boxer VII : empattement allongé, pare-brise avancé, poupe tendue à feux minces. */
const corps7 = (L: number, h: number, large: boolean, emp = 2.45) => corpsEau({ L, emp, h, av: 0.985, de: [4.499, 2.45, 1.295], relief: large ? 0.018 : 0.013, ecart: [0.625, 0.69],
  vitres: [[0.73, 0.888], [1.00, 1.095], [1.16, 1.165], [1.40, 1.192], [1.70, 1.178], [2.0, 1.126], [2.24, 1.050], [2.40, 0.978], [2.40, 0.950], [2.26, 0.922]],
  profil: [[-0.985, 0.44], [-0.965, 0.515, 0.05], [-0.88, 0.585, 0.08], [-0.60, 0.688, 0.18], [-0.20, 0.795, 0.25], [0.19, 0.888, 0.05], [0.95, 1.240, 0.15], [1.40, 1.295, 0.4], [1.92, 1.252, 0.35], [2.42, 1.112, 0.3], [2.80, 0.978, 0.25], [3.06, 0.895, 0.2], [3.30, 0.832, 0.08], [3.415, 0.765, 0.04], [3.480, 0.610, 0.04], [3.514, 0.46]],
  ceinture: [[-0.985, 0.47], [-0.84, 0.600, 0.1], [-0.60, 0.722, 0.12], [-0.42, 0.785, 0.15], [-0.15, 0.838, 0.3], [0.30, 0.862, 0.3], [1.0, 0.868, 0.35], [1.8, 0.884, 0.35], [2.4, 0.915, 0.35], [2.85, 0.880, 0.3], [3.25, 0.765, 0.12], [3.514, 0.52]],
  crete: [[-0.985, 0.45], [-0.82, 0.600], [-0.68, 0.715, 0.08], [-0.50, 0.792, 0.12], [-0.20, 0.848, 0.25], [0.25, 0.884, 0.3], [0.65, 0.905]] });
/** Boxer VIII : large partout, capot creusé entre les ailes, ruban lumineux d'une hanche à l'autre. */
const corps8 = (L: number, h: number, large: boolean, emp = 2.45) => corpsEau({ L, emp, h, av: 1.0, de: [4.519, 2.45, 1.300], relief: large ? 0.018 : 0.014, ecart: [0.640, 0.70],
  vitres: [[0.73, 0.892], [1.00, 1.098], [1.16, 1.168], [1.40, 1.194], [1.70, 1.180], [2.0, 1.128], [2.24, 1.054], [2.40, 0.984], [2.40, 0.956], [2.26, 0.928]],
  profil: [[-1.0, 0.46], [-0.985, 0.530, 0.05], [-0.89, 0.600, 0.08], [-0.60, 0.704, 0.18], [-0.20, 0.812, 0.25], [0.20, 0.896, 0.05], [0.95, 1.244, 0.15], [1.40, 1.300, 0.4], [1.92, 1.256, 0.35], [2.42, 1.118, 0.3], [2.80, 0.990, 0.25], [3.06, 0.915, 0.2], [3.32, 0.862, 0.06], [3.44, 0.790, 0.03], [3.49, 0.640, 0.04], [3.519, 0.48]],
  ceinture: [[-1.0, 0.49], [-0.85, 0.625, 0.1], [-0.60, 0.752, 0.12], [-0.42, 0.812, 0.15], [-0.15, 0.858, 0.3], [0.30, 0.872, 0.3], [1.0, 0.872, 0.35], [1.8, 0.888, 0.35], [2.4, 0.922, 0.35], [2.85, 0.895, 0.3], [3.25, 0.795, 0.12], [3.519, 0.60]],
  crete: [[-1.0, 0.47], [-0.83, 0.625], [-0.68, 0.742, 0.08], [-0.50, 0.815, 0.12], [-0.20, 0.866, 0.25], [0.25, 0.894, 0.3], [0.65, 0.912]] });

type Sorte = "route" | "s" | "club" | "turbo" | "clubt";
/** Bas de proue commun : bouche centrale, prises d'angle, lame.  ouvertures plus grandes pour la piste et le turbo. */
function bouches(o: Outils, v: Sorte, haut: number, demi: number) {
  const { zone, trait } = o, coin = rect(-0.1, 0.52, 0.02, 0.60), gt = v === "club" || v === "clubt", b = 0.175;
  if (gt) {
    zone(-1, { face: [[-0.1, b], [0.52, b], [0.60, b + 0.06], [0.56, haut], [-0.1, haut]] }, M.PLASTIQUE, NOIR);
    zone(-1, { face: [[0.665, b + 0.01], [demi, b + 0.03], [1.1, b + 0.04], [1.1, haut - 0.01], [0.66, haut]], cote: coin }, M.PLASTIQUE, NOIR);
  } else {
    zone(-1, { face: [[-0.1, b + 0.005], [0.36, b + 0.005], [0.40, haut - 0.03], [-0.1, haut - 0.03]] }, M.PLASTIQUE, NOIR);
    zone(-1, { face: [[0.455, b + 0.01], [demi, b + 0.025], [1.1, b + 0.05], [1.1, haut], [0.48, haut]], cote: coin }, M.PLASTIQUE, NOIR);
  }
  for (const y of [b + 0.045, b + 0.085]) if (y < haut - 0.02) trait(-1, [[-0.1, y], [gt ? 0.55 : 0.37, y]], 0.006, M.LAQUE, 0x343941);
  if (gt) zone(-1, { cote: [[-0.1, 0.02], [0.64, 0.02], [0.64, 0.115], [-0.1, 0.140]] }, M.PLASTIQUE, NOIR);
  else zone(-1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.125], [-0.1, 0.145]] }, M.PLASTIQUE, NOIR);
}
/** Flancs : bas de caisse, prise d'air de hanche des turbos. */
function flancs(o: Outils, av: number, emp: number, v: Sorte) {
  const { flanc } = o, r = av + emp, caisse = o.ca.couleur;
  jupe(o, av + 0.37, r - 0.37, 0.205, M.PEINTURE, sombre(caisse, 0.80)); jupe(o, av + 0.37, r - 0.37, 0.140, M.PLASTIQUE, NOIR);
  if (v === "turbo" || v === "clubt") {
    flanc(-1, [[r - 0.52, 0.700], [r - 0.36, 0.765], [r - 0.30, 0.735], [r - 0.385, 0.540], [r - 0.45, 0.505], [r - 0.49, 0.560]], M.PLASTIQUE, NOIR);
    flanc(-1, [[r - 0.445, 0.715], [r - 0.415, 0.730], [r - 0.420, 0.530], [r - 0.440, 0.520]], M.PEINTURE, caisse);
  }
}
/** Poupe : joint du bouclier, jupe noire, plaque, joues ajourées du turbo. */
function basAr(o: Outils, v: Sorte, yPlaque: number, yJupe: number) {
  const { zone, trait, cr } = o;
  zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, yJupe - 0.03], [0.55, yJupe], [-0.1, yJupe]] }, M.PLASTIQUE, NOIR);
  if (v === "turbo" || v === "clubt") { zone(1, { face: [[0.70, 0.400], [1.1, 0.410], [1.1, 0.505], [0.74, 0.490]], cote: rect(-0.1, 0.42, 0.2, 0.7) }, M.PLASTIQUE, NOIR); }
  if (v !== "route" && v !== "s") for (const x of [0.16, 0.30]) trait(1, [[x, 0.10], [x, yJupe - 0.02]], 0.012, M.LAQUE, 0x3a3f47);
  cr.plaque(1, yPlaque, 0.26, 0.052, P.PC_AR);
}
/** Aileron à deux montants posé sur un capot relevé. */
function perchoir(o: Outils, L: number, y: number, demi: number, k: { base: number; pied: number; recul?: number; noir?: boolean; derives?: boolean }) {
  const r = k.recul ?? 0.10, coul = k.noir ? NOIR : o.ca.couleur, mat = k.noir ? M.LAQUE : M.PEINTURE;
  queue(o, { d0: 0.62, d1: 0.150, d2: 0.15, y: k.base, demi: 0.64, creux: 1.3, fuite: 0.10 });
  o.aile(L - r - 0.30, L - r, y, demi, 0.022, mat, coul, [], 1, 0.004);
  joue(o, k.pied, [[L - r - 0.27, k.base - 0.08], [L - r - 0.10, k.base - 0.10], [L - r - 0.06, y - 0.012], [L - r - 0.24, y - 0.030]], 0.022, k.noir ? M.LAQUE : M.PEINTURE, coul);
  if (k.derives) joue(o, demi, [[L - r - 0.33, y - 0.075], [L - r - 0.02, y - 0.055], [L - r + 0.02, y + 0.030], [L - r - 0.33, y + 0.005]], 0.012, mat, coul);
}

/* Boxer V : optique d'un seul bloc qui coule vers le bouclier. */
function visage5(o: Outils, v: Sorte, emp = 2.35) {
  const { zone, trait, cr } = o, lit = rect(-0.1, 0.60, 0.42, 0.95), caisse = o.ca.couleur, ancien = v === "route", gt = v !== "route";
  const bloc: Pt[] = gt ? [[0.500, 0.590], [0.520, 0.665], [0.590, 0.722], [0.690, 0.735], [0.790, 0.705], [1.1, 0.66], [1.1, 0.560], [0.80, 0.520], [0.64, 0.515], [0.54, 0.540]] : [[0.500, 0.590], [0.512, 0.655], [0.575, 0.715], [0.675, 0.735], [0.775, 0.712], [0.850, 0.650], [1.1, 0.62], [1.1, 0.520], [0.80, 0.492], [0.64, 0.500], [0.54, 0.535]];
  zone(-1, { face: bloc, cote: lit }, M.LAQUE, 0x2a3038);
  const dedans = bloc.map(([x, y]) => [x + (0.70 - Math.min(x, 0.9)) * 0.055, y + (0.615 - y) * 0.09] as Pt);
  zone(-1, { face: dedans, cote: lit }, M.PHARE, 0xbcc6d0);
  if (ancien) zone(-1, { face: [[0.54, 0.535], [0.64, 0.508], [0.80, 0.500], [1.1, 0.53], [1.1, 0.585], [0.80, 0.560], [0.66, 0.562], [0.565, 0.580]], cote: lit }, M.CLIGNO, AMBRE);
  else zone(-1, { face: [[0.545, 0.545], [0.64, 0.523], [0.80, 0.528], [1.1, 0.565], [1.1, 0.590], [0.80, 0.560], [0.66, 0.556]], cote: lit }, M.PHARE, 0xe6eaee);
  for (const [x, y, r, c] of [[0.655, 0.645, 0.066, 0x8f9aa6], [0.655, 0.645, 0.050, 0xdfe6ee], [0.775, 0.625, 0.036, 0x98a3ae]] as const) zone(-1, { face: cercle(x, y, r, 18), cote: lit }, M.PHARE, c);
  bouches(o, v, v === "turbo" ? 0.355 : gt ? 0.310 : 0.290, 0.82);
  if (!gt) zone(-1, { face: rect(0.60, 0.74, 0.225, 0.268) }, M.PHARE, 0xdcdccc);
  cr.plaque(-1, v === "turbo" ? 0.425 : 0.385, 0.26, 0.050, P.PC_AV);
  jointCapot(o, 0.17, 0.40, 1.0 + 0.26, 0.56); flancs(o, 1.0, emp, v);
  grilleMoteur(o, 0.80, gt ? 0.62 : 0.52, 0.42, gt ? 4 : 7, M.PEINTURE, sombre(caisse, 0.55));
  // Feux séparés, effilés sur l'aile ; clignotant dessus.
  const fin: Pt[] = [[-0.1, 0.53], [0.30, 0.585], [0.44, 0.665], [0.30, 0.715], [-0.1, 0.73]];
  zone(1, { face: [[0.455, 0.560], [1.1, 0.575], [1.1, 0.700], [0.56, 0.680], [0.470, 0.640]], cote: fin }, M.FEU, ROUGE);
  zone(1, { face: [[0.565, 0.640], [1.1, 0.655], [1.1, 0.700], [0.565, 0.680]], cote: fin }, M.CLIGNO, ancien ? AMBRE : 0xd9793a); zone(1, { face: rect(0.48, 0.555, 0.590, 0.632), cote: fin }, M.PHARE, 0xe4e4e2);
  trait(1, [[-0.1, 0.545], [1.1, 0.555]], 0.007, M.PLASTIQUE, sombre(caisse, 0.5), rect(-0.1, 0.50, 0.3, 0.7));
  basAr(o, v, 0.455, 0.225);
}
function pieces5(o: Outils, v: Sorte, L: number) {
  if (v === "turbo") { queue(o, { d0: 0.64, d1: 0.170, d2: 0.18, y: 0.865, demi: 0.66, creux: 1.1, fuite: 0.12 }); o.aile(L - 0.46, L - 0.22, 0.925, 0.60, 0.020, M.PEINTURE, o.ca.couleur, [0.50], 0.9, 0.006); }
  if (v === "club") perchoir(o, L, 1.045, 0.74, { base: 0.850, pied: 0.42, derives: true });
  if (v === "clubt") perchoir(o, L, 1.030, 0.74, { base: 0.860, pied: 0.55, derives: true });
  if (v === "club") { o.sortie(0.055, 0.255, 0.045, 0.03, 1); } else if (v === "turbo" || v === "clubt") for (const x of [0.48, 0.58]) o.sortie(x, 0.240, 0.042, 0.03, 1); else o.sortie(0.50, 0.235, 0.046, 0.03, 1.5);
}
/** Phare ovale dressé, un ou quatre points lumineux. */
function ovale(o: Outils, x: number, y: number, rx: number, ry: number, quatre: boolean, teinte: number) {
  const { rond } = o, lit = rect(-0.1, 0.70, 0.45, 0.98);
  rond(-1, x, y, rx, ry, M.LAQUE, teinte, 22, lit); rond(-1, x, y, rx * 0.90, ry * 0.91, M.PHARE, 0xaeb8c2, 22, lit); rond(-1, x, y, rx * 0.70, ry * 0.70, M.PHARE, 0x8f9aa6, 18, lit);
  if (quatre) for (const [a, b] of [[-0.030, -0.028], [0.030, -0.028], [-0.030, 0.028], [0.030, 0.028]] as const) rond(-1, x + a, y + b, 0.013, 0.014, M.PHARE, 0xeef3f8, 8, lit);
  else { rond(-1, x, y - 0.010, rx * 0.46, ry * 0.44, M.PHARE, 0xe6edf4, 16, lit); rond(-1, x, y - 0.010, rx * 0.20, ry * 0.20, M.PHARE, 0x9fb0c2, 10, lit); }
}
/* Boxer VI : retour des phares ronds, feux de jour et clignotants dans les prises d'angle. */
function visage6(o: Outils, v: Sorte, emp = 2.35) {
  const { zone, trait, cr } = o, caisse = o.ca.couleur, coin = rect(-0.1, 0.44, 0.3, 0.6), gt = v === "club" || v === "clubt";
  ovale(o, 0.655, 0.688, 0.104, 0.112, false, sombre(caisse, 0.7));
  bouches(o, v, v === "turbo" ? 0.400 : gt ? 0.330 : 0.355, 0.84);
  // Bandeau clair et orange au-dessus de la prise.
  zone(-1, { face: [[0.480, 0.405], [1.1, 0.430], [1.1, 0.470], [0.480, 0.442]], cote: coin }, M.LAQUE, NOIR);
  zone(-1, { face: [[0.490, 0.411], [0.70, 0.418], [0.70, 0.446], [0.490, 0.437]], cote: coin }, M.PHARE, 0xe8ecf0); zone(-1, { face: [[0.71, 0.418], [1.1, 0.435], [1.1, 0.464], [0.71, 0.447]], cote: coin }, M.CLIGNO, AMBRE);
  cr.plaque(-1, 0.405, 0.26, 0.050, P.PC_AV);
  jointCapot(o, 0.17, 0.40, 0.99 + 0.26, 0.56); flancs(o, 0.99, emp, v);
  grilleMoteur(o, 0.80, v === "route" || v === "s" ? 0.50 : 0.64, 0.42, v === "route" || v === "s" ? 8 : 4, M.PEINTURE, sombre(caisse, 0.55));
  if (gt) zone(-1, { dessus: [[-0.1, 0.10], [0.30, 0.12], [0.28, 0.155], [-0.1, 0.135]] }, M.PLASTIQUE, NOIR);
  const fin: Pt[] = [[-0.1, 0.56], [0.28, 0.610], [0.46, 0.700], [0.30, 0.740], [-0.1, 0.755]];
  zone(1, { face: [[0.470, 0.600], [1.1, 0.600], [1.1, 0.722], [0.60, 0.712], [0.480, 0.668]], cote: fin }, M.FEU, ROUGE);
  zone(1, { face: [[0.60, 0.680], [1.1, 0.690], [1.1, 0.722], [0.60, 0.712]], cote: fin }, M.FEU, 0xe0484a); zone(1, { face: rect(0.50, 0.585, 0.622, 0.652), cote: fin }, M.PHARE, 0xe4e4e2);
  trait(1, [[-0.1, 0.572], [1.1, 0.582]], 0.007, M.PLASTIQUE, sombre(caisse, 0.5), rect(-0.1, 0.52, 0.3, 0.7));
  basAr(o, v, 0.475, 0.245);
}
function pieces6(o: Outils, v: Sorte, L: number) {
  if (v === "turbo") { queue(o, { d0: 0.64, d1: 0.170, d2: 0.18, y: 0.880, demi: 0.68, creux: 1.1, fuite: 0.12 }); o.aile(L - 0.46, L - 0.21, 0.945, 0.62, 0.020, M.PEINTURE, o.ca.couleur, [0.52], 0.9, 0.006); }
  if (v === "club") perchoir(o, L, 1.085, 0.76, { base: 0.870, pied: 0.42, derives: true });
  if (v === "club") o.sortie(0.055, 0.260, 0.046, 0.03, 1); else if (v === "s") for (const x of [0.47, 0.57]) o.sortie(x, 0.240, 0.044, 0.03, 1); else o.sortie(0.52, 0.240, 0.048, 0.03, v === "turbo" ? 1.8 : 1.5);
}
/* Boxer VII : phares ovales plus larges, feux arrière en lames sous une arête, bouclier à fines lignes de jour. */
function visage7(o: Outils, v: Sorte, deux: boolean, emp = 2.45) {
  const { zone, trait, cr } = o, caisse = o.ca.couleur, coin = rect(-0.1, 0.46, 0.3, 0.6), gt = v === "club" || v === "clubt";
  ovale(o, 0.680, 0.692, 0.114, 0.108, deux, 0x23272d);
  bouches(o, v, v === "clubt" ? 0.410 : gt ? 0.360 : 0.375, 0.86);
  zone(-1, { face: [[0.500, 0.418], [1.1, 0.452], [1.1, 0.476], [0.500, 0.440]], cote: coin }, M.LAQUE, NOIR); trait(-1, [[0.51, 0.430], [0.85, 0.450], [1.1, 0.465]], 0.011, M.PHARE, 0xf4f7fa, coin);
  cr.plaque(-1, gt ? 0.445 : 0.395, 0.26, 0.050, P.PC_AV);
  jointCapot(o, 0.17, 0.41, 0.985 + 0.18, 0.58); flancs(o, 0.985, emp, v);
  // Barrettes en long sur la version récente, en travers sinon.
  if (deux && !gt) { zone(1, { dessus: [[-0.1, 0.86], [0.46, 0.86], [0.44, 0.52], [-0.1, 0.52]] }, M.PLASTIQUE, NOIR); for (let i = 0; i < 6; i++) zone(1, { dessus: rect(0.035 + i * 0.07, 0.049 + i * 0.07, 0.53, 0.85) }, M.LAQUE, 0x4a5059); }
  else grilleMoteur(o, 0.84, gt ? 0.64 : 0.54, 0.44, gt ? 3 : 7, M.PEINTURE, sombre(caisse, 0.55));
  if (gt) zone(-1, { dessus: [[-0.1, 0.10], [0.34, 0.12], [0.32, 0.160], [-0.1, 0.140]] }, M.PLASTIQUE, NOIR);
  if (v === "clubt") {
    for (const d of [0.88, 1.02]) zone(-1, { dessus: [[0.66, d], [0.88, d + 0.05], [0.88, d + 0.095], [0.66, d + 0.050]], cote: rect(0.7, 1.4, 0.70, 1.2) }, M.PLASTIQUE, NOIR);
    zone(-1, { dessus: rect(-0.1, 0.42, 0.24, 1.10) }, M.LAQUE, 0x202329);
  }
  const fin: Pt[] = [[-0.1, 0.62], [0.30, 0.680], [0.50, 0.752], [0.30, 0.775], [-0.1, 0.785]];
  zone(1, { face: [[0.440, 0.668], [1.1, 0.680], [1.1, 0.765], [0.62, 0.742], [0.440, 0.700]], cote: fin }, M.LAQUE, 0x30080b);
  zone(1, { face: [[0.450, 0.674], [1.1, 0.688], [1.1, 0.758], [0.62, 0.735], [0.450, 0.694]], cote: fin }, M.FEU, ROUGE); trait(1, [[0.50, 0.690], [1.1, 0.716]], 0.012, M.FEU, VIF, fin);
  if (deux) trait(1, [[-0.1, 0.682], [0.46, 0.684]], 0.012, M.LAQUE, 0x23272d, fin);
  trait(1, [[-0.1, 0.600], [1.1, 0.612]], 0.007, M.PLASTIQUE, sombre(caisse, 0.5), rect(-0.1, 0.52, 0.3, 0.7));
  basAr(o, v, 0.500, gt ? 0.330 : 0.275);
  if (gt) zone(1, { face: [[0.74, 0.440], [1.1, 0.450], [1.1, 0.490], [0.76, 0.480]], cote: rect(-0.1, 0.40, 0.2, 0.7) }, M.PLASTIQUE, NOIR);
}
function pieces7(o: Outils, v: Sorte, L: number, deux: boolean) {
  if (v === "club") perchoir(o, L, 1.120, 0.80, { base: 0.900, pied: 0.40, noir: true, derives: true });
  if (v === "clubt") perchoir(o, L, 1.245, 0.84, { base: 0.905, pied: 0.44, noir: true, derives: true, recul: 0.02 });
  if (v === "club" || v === "s" && deux) o.sortie(0.060, 0.275, 0.050, 0.03, 1); else if (v === "clubt") o.sortie(0.34, 0.270, 0.052, 0.03, 1.5); else for (const x of [0.47, 0.57]) o.sortie(x, 0.255, 0.044, 0.03, 1);
}
/* Boxer VIII : bouclier barré d'une calandre pleine largeur, ruban rouge continu, poignées affleurantes. */
function visage8(o: Outils, v: Sorte, emp = 2.45) {
  const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur, coin: Pt[] = [[-0.1, 0.05], [0.50, 0.05], [0.32, 0.52], [-0.1, 0.52]];
  optique992(o);
  if (v === "club") {
    bouches(o, v, 0.385, 0.88);
    for (const s of [0.13]) zone(-1, { dessus: [[s, 0.42], [0.36, 0.36], [0.40, 0.44], [0.34, 0.56], [s + 0.02, 0.60]] }, M.PLASTIQUE, NOIR);
  } else {
    zone(-1, { face: [[-0.1, 0.180], [0.78, 0.190], [1.1, 0.240], [1.1, 0.420], [0.80, 0.395], [0.62, 0.345], [-0.1, 0.335]], cote: coin }, M.PLASTIQUE, NOIR);
    for (const y of [0.225, 0.262, 0.299]) trait(-1, [[-0.1, y], [0.98, y + 0.012]], 0.007, M.LAQUE, 0x343941, coin);
    for (const x of [0.42]) zone(-1, { face: rect(x, x + 0.030, 0.180, 0.345) }, M.PEINTURE, v === "s" ? NOIR : caisse);
    trait(-1, [[0.60, 0.405], [0.84, 0.440], [1.02, 0.456]], 0.012, M.PHARE, BLANC, coin);
    zone(-1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.130], [-0.1, 0.150]] }, M.PLASTIQUE, NOIR);
  }
  cr.plaque(-1, v === "club" ? 0.465 : 0.425, 0.26, 0.050, P.PC_AV);
  jointCapot(o, 0.18, 0.40, 1.0 + 0.19, 0.58); flancs(o, 1.0, emp, v);
  flanc(-1, [[2.44, 0.765], [2.66, 0.778], [2.66, 0.752], [2.45, 0.740]], M.PEINTURE, sombre(caisse, 0.5));
  // Grille du capot moteur à barrettes verticales, troisième feu au milieu.
  zone(1, { dessus: [[-0.1, 0.88], [0.48, 0.88], [0.45, 0.50], [-0.1, 0.48]] }, M.PLASTIQUE, NOIR);
  if (v !== "club") for (let i = 0; i < 7; i++) zone(1, { dessus: rect(0.05 + i * 0.058, 0.066 + i * 0.058, 0.52, 0.86) }, M.LAQUE, 0x4a5059);
  const fin: Pt[] = [[-0.1, 0.66], [0.30, 0.715], [0.48, 0.775], [0.30, 0.795], [-0.1, 0.805]];
  zone(1, { face: [[-0.1, 0.706], [0.55, 0.706], [1.1, 0.700], [1.1, 0.785], [0.55, 0.772], [-0.1, 0.768]], cote: fin }, M.LAQUE, NOIR);
  trait(1, [[-0.1, 0.738], [0.55, 0.738], [1.1, 0.745]], 0.022, M.FEU, VIF, fin); zone(1, { face: [[0.50, 0.722], [1.1, 0.712], [1.1, 0.772], [0.52, 0.760]], cote: fin }, M.FEU, ROUGE); trait(1, [[0.52, 0.741], [1.1, 0.745]], 0.018, M.FEU, VIF, fin);
  zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.300], [0.80, 0.375], [-0.1, 0.375]] }, M.PLASTIQUE, GRIS_NOIR);
  zone(1, { face: [[0.74, 0.430], [1.1, 0.445], [1.1, 0.500], [0.76, 0.485]], cote: rect(-0.1, 0.44, 0.2, 0.7) }, M.PLASTIQUE, NOIR);
  if (v === "club" || v === "turbo") for (const x of [0.16, 0.30]) trait(1, [[x, 0.10], [x, 0.34]], 0.012, M.LAQUE, 0x4a5059);
  cr.plaque(1, 0.535, 0.26, 0.052, P.PC_AR);
}
function pieces8(o: Outils, v: Sorte, L: number) {
  if (v === "turbo") { o.aile(L - 0.47, L - 0.16, 0.960, 0.74, 0.026, M.PEINTURE, o.ca.couleur, [0.50], 0.92, 0.010); for (const x of [0.500, 0.615]) o.sortie(x, 0.275, 0.048, 0.04, 1.15); return; }
  if (v === "club") {
    // Aileron suspendu par le dessus, sur deux cols de cygne.
    queue(o, { d0: 0.56, d1: 0.120, d2: 0.12, y: 0.925, demi: 0.66, creux: 1.4, fuite: 0.10 });
    o.aile(L - 0.36, L - 0.03, 1.160, 0.82, 0.022, M.LAQUE, GRIS_NOIR, [], 1, 0.002);
    joue(o, 0.36, [[L - 0.66, 0.86], [L - 0.50, 0.84], [L - 0.42, 1.06], [L - 0.40, 1.170], [L - 0.14, 1.175], [L - 0.14, 1.205], [L - 0.44, 1.210], [L - 0.50, 1.10]], 0.020, M.LAQUE, GRIS_NOIR);
    joue(o, 0.825, [[L - 0.40, 1.065], [L - 0.04, 1.090], [L + 0.00, 1.195], [L - 0.40, 1.170]], 0.012, M.LAQUE, GRIS_NOIR);
    o.sortie(0.065, 0.285, 0.050, 0.03); return;
  }
  if (v === "s") o.sortie(0.075, 0.275, 0.056, 0.03, 1.1); else for (const x of [0.475, 0.590]) o.sortie(x, 0.270, 0.046, 0.03, 1.1);
}
export const PFALZER: Record<string, Portrait> = {
  boxer1_t: { ...BOXER1, jonc: CHROME, visage: (o) => visage1(o, false), pieces: (o) => pieces1(o, false) },
  boxer1_s: { ...BOXER1, jonc: CHROME, visage: (o) => visage1(o, false), pieces: (o) => pieces1(o, false) },
  boxer1_rs: { ...BOXER1, visage: (o) => visage1(o, true), pieces: (o) => pieces1(o, true) },
  boxer2_30: { ...corps2(false), visage: (o) => visage2(o, false), pieces: (o) => pieces2(o, false) },
  boxer2_32: { ...corps2(false), visage: (o) => visage2(o, false), pieces: (o) => pieces2(o, false) },
  boxer2_t: { ...corps2(true), visage: (o) => visage2(o, true), pieces: (o) => pieces2(o, true) },
  boxer3_c: { ...corps3(false), visage: (o) => visage3(o, false), pieces: (o) => pieces3(o, false) },
  boxer3_rs: { ...corps3(false), visage: (o) => visage3(o, false), pieces: (o) => pieces3(o, false) },
  boxer3_t: { ...corps3(true), visage: (o) => visage3(o, true), pieces: (o) => pieces3(o, true) },
  boxer4_c: { ...corps4(false), visage: (o) => visage4(o, "route"), pieces: (o) => pieces4(o, "route") },
  boxer4_rs: { ...corps4(false), visage: (o) => visage4(o, "rs"), pieces: (o) => pieces4(o, "rs") },
  boxer4_t: { ...corps4(true), visage: (o) => visage4(o, "turbo"), pieces: (o) => pieces4(o, "turbo") },
  boxer4_clubt: { ...corps4(true), visage: (o) => visage4(o, "clubt"), pieces: (o) => pieces4(o, "clubt") },
  boxer5_c: { ...corps5(4.43, 1.305, false), visage: (o) => visage5(o, "route"), pieces: (o) => pieces5(o, "route", 4.43) },
  boxer5_club: { ...corps5(4.435, 1.275, false, 2.355), visage: (o) => visage5(o, "club", 2.355), pieces: (o) => pieces5(o, "club", 4.435) },
  boxer5_t: { ...corps5(4.435, 1.295, true), visage: (o) => visage5(o, "turbo"), pieces: (o) => pieces5(o, "turbo", 4.435) },
  boxer5_clubt: { ...corps5(4.45, 1.275, true, 2.355), visage: (o) => visage5(o, "clubt", 2.355), pieces: (o) => pieces5(o, "clubt", 4.45) },
  boxer6_c: { ...corps6(4.427, 1.31, false), visage: (o) => visage6(o, "route"), pieces: (o) => pieces6(o, "route", 4.427) },
  boxer6_s: { ...corps6(4.427, 1.30, false), visage: (o) => visage6(o, "s"), pieces: (o) => pieces6(o, "s", 4.427) },
  boxer6_sa: { ...corps6(4.435, 1.30, false), visage: (o) => visage6(o, "s"), pieces: (o) => pieces6(o, "s", 4.435) },
  boxer6_club: { ...corps6(4.427, 1.28, false, 2.355), visage: (o) => visage6(o, "club", 2.355), pieces: (o) => pieces6(o, "club", 4.427) },
  boxer6_t: { ...corps6(4.45, 1.30, true), visage: (o) => visage6(o, "turbo"), pieces: (o) => pieces6(o, "turbo", 4.45) },
  boxer7_s: { ...corps7(4.491, 1.295, false), visage: (o) => visage7(o, "s", false), pieces: (o) => pieces7(o, "s", 4.491, false) },
  boxer7_sa: { ...corps7(4.491, 1.295, false), visage: (o) => visage7(o, "s", false), pieces: (o) => pieces7(o, "s", 4.491, false) },
  boxer7_s2: { ...corps7(4.499, 1.296, false), visage: (o) => visage7(o, "s", true), pieces: (o) => pieces7(o, "s", 4.499, true) },
  boxer7_club: { ...corps7(4.562, 1.271, true, 2.457), visage: (o) => visage7(o, "club", true, 2.457), pieces: (o) => pieces7(o, "club", 4.562, true) },
  boxer7_clubt: { ...corps7(4.549, 1.297, true, 2.453), visage: (o) => visage7(o, "clubt", true, 2.453), pieces: (o) => pieces7(o, "clubt", 4.549, true) },
  boxer8_c: { ...corps8(4.519, 1.298, false), visage: (o) => visage8(o, "route"), pieces: (o) => pieces8(o, "route", 4.519), sansPoignee: true },
  boxer8_s: { ...corps8(4.519, 1.300, false), visage: (o) => visage8(o, "route"), pieces: (o) => pieces8(o, "route", 4.519), sansPoignee: true },
  boxer8_gts: { ...corps8(4.533, 1.301, false), visage: (o) => visage8(o, "s"), pieces: (o) => pieces8(o, "s", 4.533), sansPoignee: true },
  boxer8_ts: { ...corps8(4.535, 1.303, true), visage: (o) => visage8(o, "turbo"), pieces: (o) => pieces8(o, "turbo", 4.535), sansPoignee: true },
  boxer8_club: { ...corps8(4.573, 1.279, false, 2.457), visage: (o) => visage8(o, "club", 2.457), pieces: (o) => pieces8(o, "club", 4.573), sansPoignee: true },
};
