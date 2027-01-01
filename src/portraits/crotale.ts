// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Grandes sportives à dix cylindres : un long capot, des ailes en bosse, le poste reculé sur l'essieu arrière. Trois dessins (rond, à arêtes,
 * tendu) pour sept fiches ; les coupés ont un pavillon à double bosse, les versions de circuit une lame, des ailettes et un grand aileron.
 */
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import { Bouche } from "../flammes.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { cercle, joue, jupe, rect, sombre } from "./sportives.ts";
import { BLANC, CHROME, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

type Ligne = readonly [number, number, number?][];
const AMBRE = 0xe8780e;

/** Deux bosses au pavillon, une au-dessus de chaque siège : la tôle et le verre du toit montent de `haut` autour de l'écart `x0`, entre `d0` et `d1`. */
function doubleBosse(o: Outils, d0: number, d1: number, x0: number, demi: number, haut: number) {
  const { so, c, m } = o.ca;
  for (let i = 0; i < so.nt * 27; i += 9) {
    const y = so.v[i + 1]; if (y < m.h - 0.17 || so.v[i + 4] < 0.4) continue;
    const u = (Math.abs(so.v[i]) - x0) / demi, w = (so.v[i + 2] - c.zAv - (d0 + d1) / 2) / ((d1 - d0) / 2);
    if (Math.abs(u) >= 1 || Math.abs(w) >= 1) continue;
    const creux = 1 - Math.max(0, 1 - Math.abs(so.v[i]) / (x0 * 0.6)) ** 2;
    so.v[i + 1] += haut * Math.cos((u * Math.PI) / 2) ** 1.4 * Math.cos((w * Math.PI) / 2) * creux;
    // La normale suit la pente de la bosse, sans quoi elle ne se voit pas à la lumière.
    const nx = so.v[i + 3] + Math.sign(so.v[i]) * haut * 5 * Math.sin((u * Math.PI) / 2), ny = so.v[i + 4], nz = so.v[i + 5], l = Math.hypot(nx, ny, nz) || 1;
    so.v[i + 3] = nx / l; so.v[i + 4] = ny / l; so.v[i + 5] = nz / l;
  }
}
/** Pots latéraux sous les portes : un fourreau noir de l'aile avant à l'aile arrière et deux sorties avant la roue arrière. */
function potsLateraux(o: Outils, d0: number, d1: number, y: number, mat: number = M.PLASTIQUE, coul = GRIS_NOIR) {
  const { so, c, carene } = o.ca, p = new THREE.Vector3(), L = d1 - d0;
  for (const s of [-1, 1]) {
    const x = carene.surFlanc(c.zAv + (d0 + d1) / 2, y + 0.12, p).x - 0.015;
    so.geo(new THREE.CapsuleGeometry(0.062, L - 0.12, 3, 10).rotateX(Math.PI / 2), mat, coul, new THREE.Matrix4().makeTranslation(s * x, y, c.zAv + d0 + L / 2));
    for (let i = 0; i < 5; i++) so.geo(new THREE.BoxGeometry(0.012, 0.022, L * 0.55), M.ALU, 0x9aa0a8, new THREE.Matrix4().makeTranslation(s * (x + 0.061), y - 0.03 + i * 0.016, c.zAv + d0 + L * 0.48));
    for (const e of [0.10, 0.22]) {
      so.geo(new THREE.CylinderGeometry(0.036, 0.036, 0.05, 14).rotateZ(Math.PI / 2), M.CHROME, CHROME, new THREE.Matrix4().makeTranslation(s * (x + 0.05), y, c.zAv + d1 - e));
      so.geo(new THREE.CylinderGeometry(0.028, 0.028, 0.055, 14).rotateZ(Math.PI / 2), M.PLASTIQUE, 0x050506, new THREE.Matrix4().makeTranslation(s * (x + 0.052), y, c.zAv + d1 - e));
      (o.ca.bouches ??= []).push(new Bouche(s * (x + 0.078), y, c.zAv + d1 - e, 0.032, new THREE.Vector3(s, 0, 0)));
    }
  }
}
/** Lame avant noire débordante, qui suit le bouclier sur `demi` de part et d'autre. */
export function lame(o: Outils, demi: number, y: number, avance: number) {
  const { so, c, carene } = o.ca, p = new THREE.Vector3(), bord: THREE.Vector2[] = [], z = (x: number) => carene.surFace(-1, Math.abs(x), y + 0.06, p).z;
  for (let i = -8; i <= 8; i++) { const x = (i / 8) * demi; bord.push(new THREE.Vector2(x, -(z(x * 0.96) - avance * (1 - 0.35 * (i / 8) ** 2)))); }
  for (let i = 8; i >= -8; i--) { const x = (i / 8) * demi * 0.94; bord.push(new THREE.Vector2(x, -(z(x) + 0.16))); }
  so.geo(new THREE.ExtrudeGeometry(new THREE.Shape(bord), { depth: 0.022, bevelEnabled: false }).rotateX(-Math.PI / 2), M.PLASTIQUE, 0x17181b, new THREE.Matrix4().makeTranslation(0, y, 0), P.PC_AV);
  for (const s of [-1, 1]) so.geo(new THREE.BoxGeometry(0.018, 0.12, 0.26), M.PLASTIQUE, 0x17181b, new THREE.Matrix4().makeTranslation(s * demi, y + 0.06, z(demi * 0.9) + 0.06), P.PC_AV);
}
/** Ailettes d'angle du bouclier, deux par côté. */
export function ailettes(o: Outils, x: number, y: number, d: number) {
  const { so, c, carene } = o.ca, p = new THREE.Vector3();
  for (const s of [-1, 1]) for (const dy of [0, 0.12]) {
    const f = carene.surFlanc(c.zAv + d + dy * 0.6, y + dy, p).x;
    so.geo(new THREE.BoxGeometry(0.13, 0.012, 0.24), M.PLASTIQUE, 0x17181b, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.22, s * -0.22, 0)).setPosition(s * Math.min(x, f + 0.04), y + dy, c.zAv + d + dy * 0.6), P.PC_AV);
  }
}
/** Grand aileron sur deux mâts, dérives aux bouts. */
export function grandAileron(o: Outils, d0: number, d1: number, y: number, demi: number, pied: number) {
  const { so, c, carene } = o.ca, p = new THREE.Vector3();
  o.aile(d0, d1, y, demi, 0.026, M.PLASTIQUE, 0x141518, [], 1, 0.004);
  for (const s of [-1, 1]) {
    const bas = carene.surDessus(c.zAv + d0 - 0.02, pied, p).y;
    so.geo(new THREE.BoxGeometry(0.026, y - bas + 0.02, 0.13), M.PLASTIQUE, 0x141518, new THREE.Matrix4().makeRotationX(0.38).setPosition(s * pied, (y + bas) / 2, c.zAv + d0 + 0.04), P.AILERON);
    so.geo(new THREE.BoxGeometry(0.018, 0.17, d1 - d0 + 0.05), M.PLASTIQUE, 0x141518, new THREE.Matrix4().makeTranslation(s * demi, y - 0.02, c.zAv + (d0 + d1) / 2), P.AILERON);
  }
}
/** Diffuseur à lames sous le bouclier arrière. */
function diffuseur(o: Outils, y: number, demi: number) {
  o.zone(1, { face: [[-0.1, 0.05], [demi, 0.05], [demi * 0.92, y], [-0.1, y]] }, M.PLASTIQUE, NOIR);
  for (const x of [0.16, 0.34, 0.52]) o.trait(1, [[x, 0.08], [x, y - 0.02]], 0.016, M.LAQUE, 0x3a3f47);
}
/** Ouïes en biais derrière la roue avant. */
function ouies(o: Outils, d: number, y0: number, y1: number, n: number, pas = 0.12) {
  for (let i = 0; i < n; i++) { const a = d + i * pas; o.flanc(-1, [[a, y0], [a + 0.065, y0], [a + 0.175, y1], [a + 0.11, y1]], M.PLASTIQUE, NOIR); }
}
/** Évents du capot : fentes noires vues de dessus, [x dedans, x dehors, d avant, d arrière, recul du coin extérieur]. */
const event = (o: Outils, x0: number, x1: number, d0: number, d1: number, biais = 0.10) => o.zone(-1, { dessus: [[x0, d0], [x1, d0 + biais], [x1, d1 + biais], [x0, d1]] }, M.PLASTIQUE, NOIR);
const LUNETTE_LONGUE = { dessus: [[-0.1, 1.46], [0.46, 1.40], [0.40, 0.62], [-0.1, 0.56]] } as const;

/* ---------- I et II : formes rondes, ailes en bulle ---------- */
const RONDE = { archesPleines: true, sansAntenne: true, pli: 0.004, ailes: [0.024, 0.12] } as const;
const NEZ1: Ligne = [[0, 0.40], [0.04, 0.505, 0.03], [0.28, 0.600, 0.1], [0.75, 0.700, 0.2], [1.35, 0.785, 0.25]];
const AILES1: Portrait["torpilles"] = { crete: [[0, 0.44], [0.25, 0.630, 0.08], [0.62, 0.815, 0.15], [0.98, 0.865, 0.2], [1.45, 0.825, 0.25], [2.10, 0.850]], ecart: [[0, 0.52], [0.9, 0.66, 0.3], [2.1, 0.70]], pied: 0.20, retombee: 0.11 };
const roadster: Omit<Portrait, "visage" | "pieces"> = {
  ...RONDE, torpilles: AILES1, sansCapote: true, porte: 3.02, sansPoignee: true,
  profil: [...NEZ1, [2.05, 0.845, 0.05], [2.50, 1.105, 0.03], [2.58, 1.115, 0.02], [2.62, 0.800, 0.01], [3.10, 0.835, 0.2], [3.70, 0.885, 0.2], [4.22, 0.865, 0.12], [4.40, 0.775, 0.04], [4.449, 0.60]],
  ceinture: [[0, 0.42], [0.25, 0.610, 0.1], [0.62, 0.780, 0.2], [0.95, 0.825, 0.25], [1.40, 0.765, 0.25], [1.95, 0.750, 0.3], [2.75, 0.765, 0.3], [3.15, 0.885, 0.3], [3.45, 0.935, 0.25], [3.90, 0.885, 0.3], [4.35, 0.770, 0.1], [4.449, 0.60]],
};
const gts: Omit<Portrait, "visage" | "pieces"> = {
  ...RONDE, torpilles: AILES1, sansPoignee: true,
  profil: [[0, 0.40], [0.04, 0.510, 0.03], [0.28, 0.605, 0.1], [0.75, 0.705, 0.2], [1.35, 0.790, 0.25], [2.00, 0.860, 0.05], [2.48, 1.125, 0.15], [2.85, 1.170, 0.35], [3.20, 1.150, 0.3], [3.65, 1.055, 0.25], [4.02, 0.965, 0.12], [4.30, 0.955, 0.05], [4.41, 0.980, 0.02], [4.488, 0.72]],
  ceinture: [[0, 0.42], [0.28, 0.620, 0.1], [0.65, 0.785, 0.2], [0.98, 0.830, 0.25], [1.42, 0.780, 0.25], [2.20, 0.800, 0.3], [2.90, 0.835, 0.3], [3.40, 0.965, 0.25], [3.90, 0.930, 0.3], [4.38, 0.890, 0.1], [4.488, 0.70]],
  vitres: [[2.20, 0.850], [2.54, 1.050], [2.80, 1.095], [3.08, 1.095], [3.32, 1.050], [3.45, 0.975], [3.38, 0.900], [2.30, 0.845]],
  montants: [[3.06, 3.02, 0.022]], porte: 3.08, cintre: [0.26, 0.10], lunette: LUNETTE_LONGUE,
};
/** Face ronde : phares en amande sur les ailes, grande bouche ovale, deux écopes de freins. */
function faceRonde(o: Outils) {
  const { zone, trait, cr } = o, lit = rect(-0.1, 0.72, 0.42, 0.95), caisse = o.ca.couleur;
  zone(-1, { face: [[0.425, 0.545], [0.470, 0.625], [0.610, 0.700], [0.820, 0.722], [0.880, 0.680], [0.800, 0.580], [0.580, 0.522]], cote: lit }, M.LAQUE, 0x2a3038);
  zone(-1, { face: [[0.448, 0.552], [0.488, 0.620], [0.618, 0.682], [0.805, 0.702], [0.852, 0.672], [0.785, 0.598], [0.590, 0.542]], cote: lit }, M.PHARE, 0xbcc6d0);
  for (const [x, y, r] of [[0.61, 0.612, 0.050], [0.735, 0.645, 0.044]] as const) { zone(-1, { face: cercle(x, y, r, 16), cote: lit }, M.PHARE, 0x8f9aa6); zone(-1, { face: cercle(x, y, r * 0.55, 10), cote: lit }, M.PHARE, 0xeef3f8); }
  zone(-1, { face: [[-0.1, 0.180], [0.30, 0.182], [0.44, 0.225], [0.47, 0.300], [0.38, 0.375], [0.18, 0.405], [-0.1, 0.410]] }, M.PLASTIQUE, NOIR);
  for (const y of [0.245, 0.305]) trait(-1, [[-0.1, y], [0.43, y]], 0.008, M.LAQUE, 0x33373d);
  zone(-1, { face: [[0.590, 0.230], [0.800, 0.250], [0.820, 0.340], [0.620, 0.345]] }, M.PLASTIQUE, NOIR);
  zone(-1, { face: rect(0.56, 0.78, 0.420, 0.462), cote: lit }, M.CLIGNO, AMBRE);
  zone(-1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.125], [-0.1, 0.150]] }, M.PLASTIQUE, NOIR);
  cr.plaque(-1, 0.470, 0.26, 0.050, P.PC_AV);
  zone(-1, { dessus: [[0.07, 0.035], [0.12, 0.035], [0.12, 0.075], [0.07, 0.075]] }, M.CHROME, CHROME);
  zone(-1, { dessus: [[0.515, 0.20], [0.522, 0.20], [0.672, 2.02], [0.665, 2.02]] }, M.PLASTIQUE, sombre(caisse, 0.35));
}
function visage1(o: Outils) {
  faceRonde(o);
  event(o, 0.24, 0.44, 1.12, 1.30, 0.06);
  ouies(o, 1.44, 0.360, 0.700, 1);
  o.flanc(-1, [[1.53, 0.400], [1.62, 0.390], [1.80, 0.690], [1.70, 0.695]], M.PEINTURE, sombre(o.ca.couleur, 0.4));
  jupe(o, 1.32, 2.98, 0.195, M.PLASTIQUE, NOIR);
  // Feux ronds dans un bandeau arrondi, bouclier plein.
  const fin = rect(-0.1, 0.40, 0.3, 0.9);
  o.zone(1, { face: [[0.340, 0.600], [0.420, 0.560], [0.780, 0.575], [0.850, 0.640], [0.780, 0.715], [0.420, 0.700], [0.340, 0.660]], cote: fin }, M.LAQUE, 0x2a0a0c);
  o.zone(1, { face: cercle(0.48, 0.636, 0.056, 18), cote: fin }, M.FEU, ROUGE); o.zone(1, { face: cercle(0.62, 0.640, 0.056, 18), cote: fin }, M.FEU, ROUGE); o.zone(1, { face: cercle(0.75, 0.645, 0.050, 18), cote: fin }, M.CLIGNO, AMBRE);
  o.zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.230], [-0.1, 0.255]] }, M.PLASTIQUE, NOIR);
  o.cr.plaque(1, 0.520, 0.26, 0.052, P.PC_AR);
}
/** Arceau large derrière les sièges, capote rangée dessous. */
function pieces1(o: Outils) {
  const { so, c } = o.ca;
  potsLateraux(o, 1.40, 2.90, 0.235);
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.64, 0.80], [-0.60, 1.03], [-0.40, 1.105], [0, 1.115], [0.40, 1.105], [0.60, 1.03], [0.64, 0.80]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "centripetal"), 24, 0.045, 8);
  so.geo(g, M.PEINTURE, o.ca.couleur, new THREE.Matrix4().makeTranslation(0, 0, c.zAv + 3.30));
  for (const s of [-1, 1]) so.geo(new THREE.CapsuleGeometry(0.075, 0.24, 3, 10).rotateX(Math.PI / 2 + 0.16), M.PEINTURE, o.ca.couleur, new THREE.Matrix4().makeTranslation(s * 0.32, 0.875, c.zAv + 3.50));
}
function visage2(o: Outils) {
  faceRonde(o);
  // Écope centrale et deux évents sur le capot, ouïe sur l'aile, trappe à essence chromée sur le montant.
  o.zone(-1, { dessus: [[-0.1, 1.05], [0.10, 1.05], [0.15, 1.28], [-0.1, 1.28]] }, M.PLASTIQUE, NOIR);
  event(o, 0.30, 0.46, 1.20, 1.46, 0.08);
  ouies(o, 1.45, 0.370, 0.700, 1);
  o.flanc(-1, [[1.54, 0.400], [1.64, 0.390], [1.81, 0.690], [1.71, 0.695]], M.PEINTURE, sombre(o.ca.couleur, 0.4));
  o.flanc(-1, cercle(3.62, 0.915, 0.066, 16), M.CHROME, CHROME); o.flanc(-1, cercle(3.62, 0.915, 0.042, 12), M.ALU, 0x8a9099);
  jupe(o, 1.34, 3.02, 0.200, M.PLASTIQUE, NOIR);
  const fin = rect(-0.1, 0.35, 0.5, 1.1);
  o.zone(1, { face: [[0.360, 0.755], [0.830, 0.765], [0.880, 0.830], [0.820, 0.885], [0.380, 0.870]], cote: fin }, M.LAQUE, NOIR);
  o.zone(1, { face: cercle(0.49, 0.815, 0.048, 16), cote: fin }, M.FEU, ROUGE); o.zone(1, { face: cercle(0.62, 0.818, 0.048, 16), cote: fin }, M.FEU, ROUGE); o.zone(1, { face: cercle(0.75, 0.822, 0.046, 16), cote: fin }, M.CLIGNO, AMBRE);
  o.zone(1, { face: rect(-0.1, 0.14, 0.915, 0.940) }, M.FEU, VIF);
  o.zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.250], [0.62, 0.330], [-0.1, 0.330]] }, M.PLASTIQUE, GRIS_NOIR);
  o.cr.plaque(1, 0.560, 0.26, 0.052, P.PC_AR);
}
function pieces2(o: Outils) {
  doubleBosse(o, 2.35, 3.70, 0.30, 0.26, 0.045);
  jupe(o, 1.34, 3.02, 0.17, M.PLASTIQUE, NOIR);
  o.sortie(0.105, 0.255, 0.056, 0.03);
}

/* ---------- III et IV : arêtes tendues, phares en lame ---------- */
const VIVE = { archesPleines: true, sansAntenne: true, pli: 0.012, ailes: [0.022, 0.07] } as const;
const AILES3: Portrait["torpilles"] = { crete: [[0, 0.46], [0.22, 0.660, 0.04], [0.70, 0.835, 0.08], [1.05, 0.880, 0.12], [1.55, 0.860, 0.2], [2.00, 0.875]], ecart: [[0, 0.56], [0.9, 0.68, 0.2], [2.0, 0.71]], pied: 0.14, retombee: 0.085 };
const NEZ3: Ligne = [[0, 0.40], [0.05, 0.530, 0.02], [0.30, 0.630, 0.06], [0.90, 0.745, 0.2]];
const COTE3: Ligne = [[0, 0.44], [0.24, 0.655, 0.05], [0.70, 0.800, 0.15], [1.00, 0.840, 0.15], [1.45, 0.790, 0.2]];
const spider: Omit<Portrait, "visage" | "pieces"> = {
  ...VIVE, torpilles: AILES3, porte: 2.98, sansPoignee: true,
  profil: [...NEZ3, [1.90, 0.865, 0.04], [2.43, 1.195, 0.03], [2.52, 1.205, 0.02], [2.57, 0.845, 0.01], [3.20, 0.900, 0.2], [3.90, 0.940, 0.12], [4.33, 0.925, 0.03], [4.42, 0.800, 0.02], [4.46, 0.55]],
  ceinture: [...COTE3, [2.00, 0.800, 0.25], [2.75, 0.815, 0.25], [3.15, 0.920, 0.2], [3.55, 0.985, 0.2], [4.00, 0.935, 0.2], [4.40, 0.860, 0.05], [4.46, 0.55]],
};
const coupe4: Omit<Portrait, "visage" | "pieces"> = {
  ...VIVE, torpilles: AILES3, sansPoignee: true,
  profil: [...NEZ3, [1.90, 0.865, 0.04], [2.42, 1.145, 0.1], [2.82, 1.185, 0.35], [3.22, 1.150, 0.3], [3.70, 1.030, 0.2], [4.14, 0.950, 0.1], [4.34, 0.965, 0.02], [4.459, 0.70]],
  ceinture: [...COTE3, [2.10, 0.805, 0.25], [2.85, 0.840, 0.25], [3.35, 0.985, 0.2], [3.90, 0.950, 0.25], [4.38, 0.900, 0.05], [4.459, 0.68]],
  vitres: [[2.16, 0.865], [2.50, 1.060], [2.78, 1.110], [3.05, 1.110], [3.30, 1.062], [3.44, 0.985], [3.34, 0.915], [2.28, 0.855]],
  montants: [[3.04, 3.00, 0.022]], porte: 3.06, cintre: [0.26, 0.10], lunette: LUNETTE_LONGUE,
};
function visageVif(o: Outils, coupe: boolean, piste: boolean) {
  const { zone, trait, cr } = o, lit = rect(-0.1, 0.80, 0.42, 0.95), caisse = o.ca.couleur;
  // Lame d'optique qui remonte sur l'aile, deux projecteurs.
  zone(-1, { face: [[0.430, 0.552], [0.520, 0.640], [0.880, 0.735], [0.920, 0.700], [0.760, 0.600], [0.520, 0.535]], cote: lit }, M.LAQUE, 0x23272d);
  zone(-1, { face: [[0.455, 0.558], [0.530, 0.628], [0.862, 0.718], [0.890, 0.698], [0.752, 0.615], [0.530, 0.552]], cote: lit }, M.PHARE, 0xaeb8c2);
  for (const [x, y] of [[0.585, 0.600], [0.715, 0.650]] as const) zone(-1, { face: cercle(x, y, 0.036, 12), cote: lit }, M.PHARE, 0xeef3f8);
  zone(-1, { face: [[-0.1, 0.185], [0.40, 0.185], [0.52, 0.245], [0.44, 0.385], [-0.1, 0.395]] }, M.PLASTIQUE, NOIR);
  trait(-1, [[-0.1, 0.390], [0.44, 0.385]], 0.014, M.PEINTURE, sombre(caisse, 0.6));
  for (const y of [0.250, 0.315]) trait(-1, [[-0.1, y], [0.46, y]], 0.008, M.LAQUE, 0x33373d);
  zone(-1, { face: [[0.600, 0.215], [0.850, 0.250], [0.880, 0.400], [0.700, 0.375]] }, M.PLASTIQUE, NOIR);
  zone(-1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.130], [-0.1, 0.155]] }, M.PLASTIQUE, NOIR);
  cr.plaque(-1, 0.465, 0.26, 0.048, P.PC_AV);
  // Deux grandes ouvertures au capot ; la version fermée de la deuxième série en a quatre.
  event(o, 0.25, 0.47, 1.05, 1.42, 0.12);
  if (coupe) event(o, 0.10, 0.20, 1.50, 1.68, 0.04);
  trait(-1, [[-0.1, 0.50], [0.30, 0.505]], 0.006, M.PLASTIQUE, sombre(caisse, 0.4), rect(-0.1, 0.25, 0.3, 0.7));
  ouies(o, 1.38, 0.420, 0.720, coupe ? 3 : 2, 0.11);
  jupe(o, 1.34, 3.02, 0.200, M.PLASTIQUE, NOIR);
  const y = coupe ? 0.785 : 0.735, fin: Pt[] = rect(-0.1, 0.36, 0.5, 1.1);
  o.zone(1, { face: [[0.300, y - 0.035], [0.860, y - 0.015], [0.930, y + 0.070], [0.340, y + 0.050]], cote: fin }, M.LAQUE, NOIR);
  o.zone(1, { face: [[0.325, y - 0.022], [0.845, y - 0.002], [0.895, y + 0.055], [0.355, y + 0.037]], cote: fin }, M.FEU, ROUGE);
  o.trait(1, [[0.38, y + 0.008], [0.86, y + 0.028]], 0.012, M.FEU, VIF, fin);
  o.zone(1, { face: rect(-0.1, 0.16, y + 0.085, y + 0.108) }, M.FEU, VIF);
  if (piste) diffuseur(o, 0.33, 0.80);
  else o.zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.240], [0.62, 0.320], [-0.1, 0.320]] }, M.PLASTIQUE, GRIS_NOIR);
  o.cr.plaque(1, 0.535, 0.26, 0.052, P.PC_AR);
}
function pieces4(o: Outils, piste: boolean) {
  doubleBosse(o, 2.30, 3.70, 0.30, 0.26, 0.048);
  potsLateraux(o, 1.40, 2.94, 0.230);
  if (!piste) return;
  lame(o, 0.90, 0.100, 0.085); ailettes(o, 1.00, 0.330, 0.34);
  grandAileron(o, 4.20, 4.50, 1.245, 0.90, 0.46);
}

/* ---------- V : capot coquille à larges évents, optiques en crochet, hanches hautes ---------- */
const AILES5: Portrait["torpilles"] = { crete: [[0, 0.46], [0.22, 0.650, 0.05], [0.65, 0.850, 0.1], [1.05, 0.910, 0.15], [1.55, 0.875, 0.2], [2.05, 0.900]], ecart: [[0, 0.56], [0.9, 0.70, 0.25], [2.05, 0.72]], pied: 0.16, retombee: 0.11 };
const coupe5: Omit<Portrait, "visage" | "pieces"> = {
  ...VIVE, pli: 0.016, torpilles: AILES5, sansPoignee: true,
  profil: [[0, 0.40], [0.05, 0.520, 0.02], [0.32, 0.655, 0.1], [0.95, 0.780, 0.2], [1.94, 0.895, 0.05], [2.48, 1.185, 0.12], [2.86, 1.230, 0.35], [3.24, 1.190, 0.3], [3.74, 1.060, 0.22], [4.14, 0.985, 0.08], [4.35, 1.010, 0.02], [4.463, 0.74]],
  ceinture: [[0, 0.44], [0.25, 0.650, 0.06], [0.68, 0.820, 0.15], [1.00, 0.865, 0.15], [1.45, 0.800, 0.2], [2.15, 0.820, 0.25], [2.90, 0.860, 0.25], [3.40, 1.015, 0.2], [3.95, 0.985, 0.25], [4.38, 0.930, 0.05], [4.463, 0.72]],
  creux: [[2.55, 0.52, 0.55, 0.12, 0.035]],
  vitres: [[2.20, 0.895], [2.54, 1.095], [2.82, 1.148], [3.08, 1.145], [3.32, 1.098], [3.48, 1.020], [3.36, 0.945], [2.32, 0.882]],
  montants: [[3.07, 3.03, 0.022]], porte: 3.08, cintre: [0.28, 0.10], lunette: LUNETTE_LONGUE,
};
function visage5(o: Outils, piste: boolean) {
  const { zone, trait, cr } = o, lit = rect(-0.1, 0.80, 0.42, 0.98), caisse = o.ca.couleur;
  // Regard en crochet : bloc noir étroit, trois projecteurs et sourcil de jour.
  zone(-1, { face: [[0.420, 0.555], [0.500, 0.640], [0.660, 0.690], [0.915, 0.765], [0.945, 0.690], [0.820, 0.600], [0.560, 0.530]], cote: lit }, M.LAQUE, NOIR);
  for (const [x, y] of [[0.545, 0.592], [0.635, 0.628], [0.725, 0.660]] as const) zone(-1, { face: cercle(x, y, 0.032, 12), cote: lit }, M.PHARE, 0xe6edf4);
  trait(-1, [[0.440, 0.560], [0.545, 0.648], [0.905, 0.745]], 0.014, M.PHARE, BLANC, lit);
  zone(-1, { face: [[-0.1, 0.170], [0.50, 0.170], [0.62, 0.270], [0.40, 0.420], [-0.1, 0.440]] }, M.PLASTIQUE, NOIR);
  for (const y of [0.235, 0.300, 0.365]) trait(-1, [[-0.1, y], [0.50, y]], 0.008, M.LAQUE, 0x33373d);
  zone(-1, { face: [[0.660, 0.230], [0.920, 0.260], [0.940, 0.440], [0.800, 0.430]] }, M.PLASTIQUE, NOIR);
  zone(-1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.125], [-0.1, 0.145]] }, M.PLASTIQUE, NOIR);
  cr.plaque(-1, 0.495, 0.26, 0.046, P.PC_AV);
  event(o, 0.20, 0.50, 1.05, 1.34, 0.18);
  event(o, 0.08, 0.18, 0.50, 0.68, 0.04);
  zone(-1, { dessus: [[0.535, 0.40], [0.546, 0.40], [0.700, 1.90], [0.689, 1.90]] }, M.PLASTIQUE, sombre(caisse, 0.35));
  ouies(o, 1.40, 0.440, 0.740, 2, 0.13);
  o.flanc(-1, [[1.36, 0.745], [2.10, 0.620], [2.90, 0.660], [2.90, 0.680], [2.12, 0.650], [1.37, 0.775]], M.PEINTURE, sombre(caisse, 0.5));
  jupe(o, 1.34, 3.02, 0.200, M.PLASTIQUE, NOIR);
  const fin: Pt[] = rect(-0.1, 0.36, 0.5, 1.1);
  o.zone(1, { face: [[0.230, 0.800], [0.880, 0.815], [0.940, 0.905], [0.260, 0.870]], cote: fin }, M.LAQUE, NOIR);
  for (const x of [0.30, 0.44, 0.58, 0.72]) o.zone(1, { face: [[x, 0.815], [x + 0.11, 0.818], [x + 0.13, 0.860], [x + 0.02, 0.856]], cote: fin }, M.FEU, ROUGE);
  o.trait(1, [[0.28, 0.858], [0.90, 0.886]], 0.012, M.FEU, VIF, fin);
  o.zone(1, { face: rect(0.30, 0.86, 0.640, 0.715), cote: rect(-0.1, 0.38, 0.4, 1.0) }, M.PLASTIQUE, NOIR);
  if (piste) diffuseur(o, 0.37, 0.84);
  else o.zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.260], [0.62, 0.340], [-0.1, 0.340]] }, M.PLASTIQUE, GRIS_NOIR);
  o.cr.plaque(1, 0.515, 0.26, 0.052, P.PC_AR);
}
function pieces5(o: Outils, piste: boolean) {
  doubleBosse(o, 2.35, 3.75, 0.30, 0.26, 0.048);
  potsLateraux(o, 1.40, 2.96, 0.230);
  if (!piste) return;
  lame(o, 0.94, 0.095, 0.085); ailettes(o, 1.04, 0.320, 0.32);
  grandAileron(o, 4.13, 4.49, 1.300, 0.975, 0.48);
  joue(o, 0.66, [[4.18, 0.30], [4.52, 0.34], [4.52, 0.10], [4.14, 0.10]], 0.018, M.PLASTIQUE, 0x141518);
}

export const CROTALE: Record<string, Portrait> = {
  crotale1: { ...roadster, visage: visage1, pieces: pieces1 },
  crotale2: { ...gts, visage: visage2, pieces: pieces2 },
  crotale3: { ...spider, visage: (o) => visageVif(o, false, false), pieces: (o) => potsLateraux(o, 1.40, 2.94, 0.230) },
  crotale4: { ...coupe4, visage: (o) => visageVif(o, true, false), pieces: (o) => pieces4(o, false) },
  crotale4_piste: { ...coupe4, visage: (o) => visageVif(o, true, true), pieces: (o) => pieces4(o, true) },
  crotale5: { ...coupe5, visage: (o) => visage5(o, false), pieces: (o) => pieces5(o, false) },
  crotale5_piste: { ...coupe5, visage: (o) => visage5(o, true), pieces: (o) => pieces5(o, true) },
};
