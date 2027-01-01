// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits des berlinettes italiennes des années 80 et 90 : voir le mode d'emploi en tête d'autoPortraits.ts. */
import * as THREE from "three";
import { Bouche } from "../flammes.ts";
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { CHROME, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

const ORANGE = 0xe8780e;
export const rect = (a0: number, a1: number, b0: number, b1: number): Pt[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
export const cercle = (a: number, b: number, r: number, n = 14): Pt[] => Array.from({ length: n }, (_, i) => [a + r * Math.cos((i * 2 * Math.PI) / n), b + r * Math.sin((i * 2 * Math.PI) / n)] as Pt);
export const sombre = (coul: number, k: number) => new THREE.Color(coul).multiplyScalar(k).getHex();
/** Ruban collé 3 mm devant la tôle (côté x ≥ 0, avant la symétrie) : un joint long y coûte dix fois moins de triangles qu'une découpe. */
export function ruban(o: Outils, pts: readonly Pt[], e: number, coul: number, pas: number, point: (a: number, b: number, p: THREE.Vector3) => THREE.Vector3, nor: (a: number, b: number) => [number, number, number]) {
  const { so, zPorte, zMontant } = o.ca, p = new THREE.Vector3(), S = (a: number, b: number) => { point(a, b, p); const n = nor(a, b); return [p.x + n[0] * 0.003, p.y + n[1] * 0.003, p.z + n[2] * 0.003, ...n, 0, 0, 0]; };
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = (-dy / l) * e / 2, ny = (dx / l) * e / 2, n = Math.ceil(l / pas);
    const q = (k: number, s: number) => S(a[0] + (dx * k) / n + s * nx, a[1] + (dy * k) / n + s * ny);
    for (let k = 0; k < n; k++) {
      const A = q(k, -1), B = q(k + 1, -1), C = q(k + 1, 1), D = q(k, 1), z = (A[2] + B[2]) / 2, porte = A[3] > 0.8 && z > zPorte && z < zMontant ? P.PORTE : 0;
      so.facette(A, B, C, M.PLASTIQUE, coul, porte); so.facette(A, C, D, M.PLASTIQUE, coul, porte);
    }
  }
}
/** Joint sur le dessus, en [x, d]. */
export function filet(o: Outils, pts: readonly Pt[], e: number, coul: number) {
  const { c, carene } = o.ca; ruban(o, pts, e, coul, 0.09, (x, d, p) => carene.surDessus(c.zAv + d, Math.max(0, x), p), () => [0, 1, 0]);
}
/** Joint du flanc, en [d, y]. */
export function filetFlanc(o: Outils, pts: readonly Pt[], e: number, coul: number) {
  const { c, carene } = o.ca; ruban(o, pts, e, coul, 0.12, (d, y, p) => carene.surFlanc(c.zAv + d, y, p), () => [1, 0, 0]);
}
/** Joint ou lame d'une face, en [x, y]. */
export function filetFace(o: Outils, sens: number, pts: readonly Pt[], e: number, coul: number) {
  const { carene } = o.ca, p0 = new THREE.Vector3(), z = (x: number, y: number) => carene.surFace(sens, Math.max(0, x), y, p0).z;
  ruban(o, pts, e, coul, 0.05, (x, y, p) => carene.surFace(sens, Math.max(0, x), y, p), (x, y) => { const h = 0.01, nx = -sens * (z(x + h, y) - z(Math.max(0, x - h), y)) / (2 * h), l = Math.hypot(nx, 1); return [nx / l, 0, sens / l]; });
}
/** Joint d'ouvrant d'une face, en [x, y] : taillé dans la tôle même, il ne peut donc ni flotter ni dépasser de la silhouette. */
export function jointFace(o: Outils, sens: number, pts: readonly Pt[], e: number, coul: number) {
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], l = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / l * e / 2, uy = (y1 - y0) / l * e / 2, a = i > 1 || x0 <= 0 ? 1 : 0, b = i < pts.length - 1 ? 1 : 0;
    o.zone(sens, { face: [[x0 - ux * a + uy, y0 - uy * a - ux], [x1 + ux * b + uy, y1 + uy * b - ux], [x1 + ux * b - uy, y1 + uy * b + ux], [x0 - ux * a - uy, y0 - uy * a + ux]] }, M.PLASTIQUE, coul);
  }
}
/** Lame posée sur le dessus, de x0 à x1 des deux côtés, bord arrière relevé de `leve`. */
export function lame(o: Outils, d0: number, d1: number, x0: number, x1: number, dep: number, leve: number, mat: number, coul: number, n = 5) {
  const { so, c, carene } = o.ca, p = new THREE.Vector3();
  const S = (x: number, d: number, h: number) => { carene.surDessus(c.zAv + d, Math.abs(x), p); return [x, p.y + h, c.zAv + d, 0, 1, 0, 0, 0, 0]; };
  for (const s of x0 > 0 ? [-1, 1] : [0]) for (let i = 0; i < n; i++) {
    const f = (u: number) => (s ? s * (x0 + (x1 - x0) * u) : -x1 + 2 * x1 * u), a = f(i / n), b = f((i + 1) / n);
    const A = S(a, d0, dep), B = S(b, d0, dep), C = S(b, d1, dep + leve), D = S(a, d1, dep + leve);
    so.facette(A, B, C, mat, coul); so.facette(A, C, D, mat, coul);
    if (leve > 0.006) { const E = S(a, d1, -0.01), F = S(b, d1, -0.01); for (const q of [C, D, E, F]) { q[4] = 0; q[5] = 1; } so.facette(D, C, F, M.PLASTIQUE, NOIR); so.facette(D, F, E, M.PLASTIQUE, NOIR); }
  }
}
/** Dérive découpée [d, y] qui prolonge le flanc : `x0` à la hauteur `y0`, rentrée de `pente` par mètre de hauteur. */
export function derive(o: Outils, pts: readonly Pt[], x0: number, y0: number, pente: number, ep: number, mat: number, coul: number) {
  const { so, c } = o.ca;
  for (const s of [-1, 1]) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([d, y]) => new THREE.Vector2(-d, y))), { depth: ep, bevelEnabled: false }).rotateY(Math.PI / 2), v = g.getAttribute("position");
    for (let i = 0; i < v.count; i++) v.setX(i, s * (x0 - ep + v.getX(i)) - s * (v.getY(i) - y0) * pente);
    if (s < 0) for (let i = 0; i < v.count; i += 3) for (const k of ["X", "Y", "Z"] as const) { const a = v[`get${k}`](i + 1), b = v[`get${k}`](i + 2); v[`set${k}`](i + 1, b); v[`set${k}`](i + 2, a); }
    g.computeVertexNormals(); so.geo(g, mat, coul, new THREE.Matrix4().makeTranslation(0, 0, c.zAv), P.AILERON);
  }
}
/** Feu rond en relief : cuvelage, verre, centre. */
export function feuRond(o: Outils, x: number, y: number, r: number, verre: number, mat: number, centre: number) {
  const fin: Pt[] = rect(-0.1, 0.42, 0.4, 1);
  o.rond(1, x, y, r * 1.14, r * 1.14, M.LAQUE, 0x101114, 14, fin); o.rond(1, x, y, r, r, mat, verre, 14, fin);
  o.rond(1, x, y, r * 0.52, r * 0.52, M.LAQUE, sombre(verre, 0.45), 10, fin); o.rond(1, x, y, r * 0.42, r * 0.42, M.LAQUE, centre, 10, fin);
}
/** Tube d'échappement rond, couché vers l'arrière. */
export function tube(o: Outils, x: number, y: number, r: number, saillie: number, cotes: readonly number[]) {
  const { so, carene } = o.ca, z = carene.surFace(1, Math.abs(x), y, new THREE.Vector3()).z;
  for (const s of cotes) {
    (o.ca.bouches ??= []).push(new Bouche(s * x, y, z + saillie, r * 0.84));
    const T = (dz: number) => new THREE.Matrix4().makeTranslation(s * x, y, z + dz);
    so.geo(new THREE.CylinderGeometry(r, r, 0.14, 16, 1, true).rotateX(Math.PI / 2), M.CHROME, 0xb9bec5, T(saillie - 0.07));
    so.geo(new THREE.RingGeometry(r * 0.82, r, 16), M.CHROME, CHROME, T(saillie)); so.geo(new THREE.CircleGeometry(r * 0.84, 16), M.PLASTIQUE, 0x050506, T(saillie - 0.006));
  }
}

/** Berlinette de 1987 : la caisse, commune à la route et à la course. */
const QUARANTA: Omit<Portrait, "visage" | "pieces"> = {
  archesPleines: true, sansAntenne: true,
  // Coin bas à grand capot plongeant, feux vitrés, filet noir qui fait le tour de la caisse, lunette fendue, aileron porté par les ailes.
  profil: [[0, 0.330], [0.03, 0.385, 0.02], [0.20, 0.470, 0.1], [0.42, 0.558, 0.2], [0.72, 0.655, 0.25], [1.02, 0.738, 0.25], [1.354, 0.822, 0.05], [2.03, 1.080, 0.16], [2.36, 1.122, 0.25], [2.64, 1.120, 0.2], [2.94, 1.080, 0.12], [3.97, 0.840, 0.05], [4.20, 0.815, 0.05], [4.32, 0.805, 0.02], [4.358, 0.74]],
  ceinture: [[0, 0.345], [0.20, 0.460, 0.1], [0.44, 0.565, 0.2], [0.72, 0.682, 0.25], [1.02, 0.752, 0.25], [1.32, 0.768, 0.2], [1.60, 0.748, 0.2], [2.05, 0.752, 0.3], [2.66, 0.795, 0.3], [3.10, 0.822, 0.3], [3.50, 0.832, 0.3], [4.20, 0.810, 0.1], [4.358, 0.73]],
  vitres: [[1.585, 0.765], [2.04, 1.026], [2.30, 1.050], [2.66, 1.042], [2.74, 1.015], [3.065, 0.858], [3.085, 0.832], [2.61, 0.802], [1.92, 0.762]],
  montants: [[2.602, 2.690, 0.018], [1.905, 2.150, 0.010]], porte: 2.60, sansPoignee: true, bouclier: [[0.405, 0.352], [0.448, 0.448]], trappes: [0.55, 0.86, 0.60, 0.865],
  lunette: { dessus: [[-0.1, 1.40], [0.55, 1.36], [0.63, 0.90], [0.60, 0.44], [0.46, 0.40], [-0.1, 0.385]] },
};
/** Proue de course : verrière lisse et deux projecteurs ronds à la place des trappes, prise au milieu du capot, deux évents creusés devant le pare-brise. */
function proueCourse(o: Outils) {
  const { zone } = o, caisse = o.ca.couleur, haut: Pt[] = rect(0, 0.8, 0.440, 0.80), verre = (pts: Pt[], mat: number, coul: number) => zone(-1, { dessus: pts, cote: haut }, mat, coul);
  const vitre: Pt[] = [[0.600, 0.190], [0.700, 0.204], [0.806, 0.240], [0.862, 0.310], [0.884, 0.655], [0.560, 0.610]];
  // Cuvette peinte sous la vitre, fond noir autour des projecteurs.
  verre(vitre, M.LAQUE, sombre(caisse, 0.48));
  verre([[0.572, 0.440], [0.873, 0.470], [0.882, 0.640], [0.566, 0.597]], M.LAQUE, 0x17181b);
  for (const x of [0.650, 0.795]) for (const [k, mat, teinte] of [[1, M.PHARE, 0x8f98a2], [0.88, M.PHARE, 0xc3ccd5], [0.52, M.PHARE, 0xf1f4f7]] as const)
    verre(cercle(0, 0, 1, 16).map(([a, b]) => [x + a * 0.068 * k, 0.500 + (x - 0.650) * 0.13 + b * 0.098 * k] as Pt), mat, teinte);
  filet(o, [vitre[0], vitre[5], vitre[4]], 0.008, NOIR); // le bord extérieur tombe dans le flanc : pas de filet, il flotterait
  zone(-1, { dessus: [[-0.1, 0.375], [0.012, 0.375], [0.050, 0.475], [-0.1, 0.475]] }, M.PLASTIQUE, NOIR);
  // Évents : paroi dans l'ombre, puis ouverture noire ; le panneau du milieu reste à fleur de capot.
  zone(-1, { dessus: [[0.215, 0.790], [0.335, 0.790], [0.455, 1.140], [0.130, 1.140]] }, M.PEINTURE, sombre(caisse, 0.42));
  zone(-1, { dessus: [[0.235, 0.890], [0.345, 0.890], [0.430, 1.140], [0.155, 1.140]] }, M.PLASTIQUE, 0x08090a);
}
/** Ce que la course ajoute : lame avant tenue par deux câbles, aileron noir réglable au-dessus des dérives, lames sous la poupe. `x0` : pied de la dérive. */
function equiperCourse(o: Outils, x0: number) {
  const { so, c, carene } = o.ca, p = new THREE.Vector3(), NOIRCI = 0x17181b, T = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
  // Lame : elle suit le nez en vue de dessus, puis l'aile jusqu'à l'arche.
  const Y = 0.088, tour: [number, number][] = [];
  for (let i = 0; i <= 8; i++) { const x = 0.80 * i / 8; tour.push([x, carene.surFace(-1, x, 0.20, p).z]); }
  const zFin = c.zEssAv - c.arche - 0.02, z0 = tour[8][1]; for (let i = 1; i <= 4; i++) { const z = z0 + (zFin - z0) * i / 4; tour.push([Math.max(tour[8][0], carene.surFlanc(z, 0.20, p).x), z]); }
  const dehors = tour.map(([x, z], i) => { const a = tour[Math.max(0, i - 1)], b = tour[Math.min(tour.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), e = i < 9 ? 0.078 : 0.078 - 0.038 * (i - 8) / 4; return [i ? x + (b[1] - a[1]) / l * e : 0, z - (i ? (b[0] - a[0]) / l : 1) * e] as [number, number]; });
  const dedans = tour.map(([x, z], i) => [Math.max(0, x - (i < 8 ? 0 : 0.10)), z + (i < 8 ? 0.12 : 0.04)] as [number, number]), cote = (l: [number, number][], s: number) => l.map(([x, z]) => new THREE.Vector2(s * x, -z));
  const contour = [...cote(dehors, -1).reverse(), ...cote(dehors, 1).slice(1), ...cote(dedans, 1).reverse(), ...cote(dedans, -1).slice(1)];
  so.geo(new THREE.ExtrudeGeometry(new THREE.Shape(contour), { depth: 0.030, bevelEnabled: false }).rotateX(-Math.PI / 2), M.PLASTIQUE, NOIRCI, T(0, Y, 0), P.PC_AV);
  for (const s of [-1, 1]) {
    const a = new THREE.Vector3(s * 0.50, 0.335, carene.surFace(-1, 0.50, 0.335, p).z), b = new THREE.Vector3(s * 0.52, Y + 0.025, carene.surFace(-1, 0.52, 0.20, p).z - 0.060), d = b.clone().sub(a);
    so.geo(new THREE.CylinderGeometry(0.004, 0.004, d.length(), 5), M.ALU, 0x8e959e, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(1, 1, 1)), P.PC_AV);
  }
  // Aileron : planche large à bord de fuite relevé, joues de bout qui descendent sur les dérives.
  const demi = x0 - 0.33 * 0.20 + 0.012, plan: Pt[] = [[4.020, 1.118], [4.060, 1.132], [4.250, 1.140], [4.395, 1.168], [4.400, 1.146], [4.250, 1.116], [4.060, 1.106]];
  const extrude = (pts: readonly Pt[], e: number) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([d, y]) => new THREE.Vector2(-d, y))), { depth: e, bevelEnabled: false }).rotateY(Math.PI / 2);
  so.geo(extrude(plan, demi * 2), M.LAQUE, NOIRCI, T(-demi, 0, c.zAv), P.AILERON);
  for (const s of [-1, 1]) so.geo(extrude([[3.985, 1.120], [4.060, 1.150], [4.405, 1.185], [4.405, 1.080], [4.330, 1.000], [4.200, 1.010]], 0.012), M.LAQUE, NOIRCI, T(s * (demi + 0.004) - 0.006, 0, c.zAv), P.AILERON);
  // Trois lames par côté sous le bouclier arrière.
  for (const s of [-1, 1]) for (const x of [0.20, 0.42, 0.60]) so.geo(extrude([[3.90, 0.225], [4.330, 0.225], [4.345, 0.115], [4.200, 0.092]], 0.010), M.PLASTIQUE, NOIRCI, T(s * x - 0.005, 0, c.zAv), P.PC_AR);
}
/** Faces de la berlinette ; `course` : optiques fixes sous vitre, capot à deux évents, poupe grillagée sans plaque. */
function visageQuaranta(o: Outils, course: boolean) {
  const { zone, flanc, cr } = o, caisse = o.ca.couleur;
  if (course) proueCourse(o);
  else {
    // Feux vitrés sur la pente du capot : fond fumé, projecteur carré dedans, clignotant orange dehors.
    const haut: Pt[] = rect(0, 0.8, 0.440, 0.75), verre = (pts: Pt[], mat: number, coul: number) => zone(-1, { dessus: pts, cote: haut }, mat, coul);
    verre([[0.575, 0.198], [0.695, 0.208], [0.803, 0.241], [0.856, 0.306], [0.866, 0.483], [0.612, 0.442]], M.PHARE, 0x59616c);
    verre([[0.594, 0.300], [0.696, 0.312], [0.708, 0.400], [0.604, 0.388]], M.PHARE, 0xeef2f6);
    verre([[0.716, 0.318], [0.848, 0.336], [0.850, 0.420], [0.724, 0.402]], M.CLIGNO, ORANGE);
    filet(o, [[0.575, 0.198], [0.612, 0.442], [0.866, 0.483], [0.858, 0.320]], 0.014, NOIR);
    // Trappes des phares, capot et prises d'air en triangle.
    const joint = sombre(caisse, 0.30);
    filet(o, [[0.605, 0.560], [0.600, 0.860], [0.865, 0.875], [0.880, 0.575], [0.605, 0.560]], 0.007, joint);
    filet(o, [[0.52, 0.14], [0.545, 0.50], [0.565, 1.28]], 0.005, joint);
    zone(-1, { dessus: [[0.298, 1.045], [0.304, 1.045], [0.360, 1.125], [0.240, 1.125]] }, M.PLASTIQUE, NOIR);
  }
  // Filet noir entre capot et bouclier, puis tout autour de la caisse.
  filetFace(o, -1, [[0, 0.355], [0.735, 0.362]], 0.014, NOIR);
  filetFlanc(o, [[1.38, 0.447], [3.08, 0.447]], 0.014, NOIR);
  filetFace(o, 1, [[0, 0.449], [0.80, 0.449]], 0.014, NOIR);
  // Bouche large et fine, deux prises de frein.
  const bouche: Pt[] = [[-0.1, 0.212], [0.44, 0.216], [0.515, 0.250], [0.540, 0.312], [0.36, 0.304], [-0.1, 0.302]];
  zone(-1, { face: bouche }, M.PLASTIQUE, NOIR);
  for (const y of [0.238, 0.258, 0.280]) filetFace(o, -1, [[0, y], [0.48, y + 0.003]], 0.004, 0x3a3f47);
  zone(-1, { face: [[0.665, 0.222], [0.835, 0.226], [0.850, 0.312], [0.670, 0.316]], cote: rect(-0.1, 0.40, 0.1, 0.5) }, M.PLASTIQUE, NOIR);
  zone(-1, { cote: rect(-0.1, 0.62, 0.02, 0.138) }, M.PLASTIQUE, GRIS_NOIR);
  if (!course) cr.plaque(-1, 0.176, 0.26, 0.036, P.PC_AV);
  // Flanc : prise haute au bout du creux de porte, prise basse devant la roue, ouïes de l'aile arrière.
  flanc(-1, [[1.95, 0.690], [2.585, 0.580], [2.585, 0.725]], M.PEINTURE, sombre(caisse, 0.60));
  flanc(-1, [[2.600, 0.575], [2.690, 0.565], [2.745, 0.590], [2.750, 0.740], [2.600, 0.742]], M.PLASTIQUE, NOIR);
  flanc(-1, [[2.48, 0.262], [2.860, 0.300], [2.860, 0.408], [2.58, 0.415]], M.PEINTURE, sombre(caisse, 0.62));
  flanc(-1, [[2.790, 0.262], [2.885, 0.258], [2.900, 0.412], [2.800, 0.412]], M.PLASTIQUE, NOIR);
  for (let i = 0; i < 5; i++) filetFlanc(o, [[3.988 + i * 0.045, 0.512], [3.984 + i * 0.045, 0.722]], 0.025, NOIR);
  filetFlanc(o, [[1.375, 0.440], [1.375, 0.545]], 0.018, NOIR);
  flanc(-1, cercle(0.605, 0.485, 0.014, 10), M.CLIGNO, ORANGE);
  // Tour noir de la lunette ; fentes de la malle.
  zone(1, { dessus: [[-0.1, 1.44], [0.58, 1.40], [0.66, 0.90], [0.63, 0.42], [0.47, 0.375], [-0.1, 0.36]] }, M.LAQUE, NOIR);
  for (const d of [0.20, 0.25]) filet(o, [[0.22, 4.347 - d], [0.62, 4.347 - d]], 0.022, NOIR);
  // Panneau arrière en grillage noir, quatre feux ronds : clignotant dehors, stop dedans.
  const fin: Pt[] = rect(-0.1, 0.30, 0.4, 0.9);
  zone(1, { face: [[-0.1, 0.470], [0.905, 0.470], [0.900, 0.735], [-0.1, 0.735]], cote: fin }, M.PLASTIQUE, 0x101114);
  for (const y of [0.500, 0.700]) filetFace(o, 1, [[0, y], [0.86, y]], 0.005, 0x30343b);
  const rf = course ? 0.087 : 0.082; feuRond(o, 0.560, 0.605, rf, VIF, M.FEU, 0xb8242e); feuRond(o, 0.765, 0.605, rf, ORANGE, M.CLIGNO, 0xe9e6e0);
  if (!course) cr.plaque(1, 0.600, 0.26, 0.056, P.PC_AR);
  else {
    // Montant qui partage le grillage en deux, lèvre noire rivetée sur le bord de la malle.
    zone(1, { face: [[-0.1, 0.470], [0.022, 0.470], [0.022, 0.735], [-0.1, 0.735]] }, M.PEINTURE, caisse);
    filetFace(o, 1, [[0, 0.752], [0.90, 0.752]], 0.034, NOIR);
  }
  // Bouclier rouge à découpe centrale, logement des trois sorties, catadioptres.
  zone(1, { face: [[-0.1, 0.05], [0.52, 0.05], [0.47, 0.205], [-0.1, 0.205]] }, M.PLASTIQUE, NOIR);
  zone(1, { face: [[-0.1, 0.232], [0.150, 0.232], [0.178, 0.262], [0.178, 0.302], [0.150, 0.330], [-0.1, 0.330]] }, M.PLASTIQUE, 0x08090a);
  if (!course) zone(1, { face: rect(0.67, 0.81, 0.328, 0.368) }, M.FEU, ROUGE);
}
function piecesQuaranta(o: Outils, course: boolean) {
  const { so, c, carene, couleur } = o.ca;
  // Lunette de plexiglas : cinq rangs de fentes de part et d'autre de l'arête.
  for (let i = 0; i < (course ? 2 : 5); i++) { const d = 3.07 + i * 0.155; lame(o, d, d + 0.085, 0.085, 0.42 + i * 0.022, 0.004, 0.020, M.LAQUE, 0x3a3e45, 5); }
  // Aileron : dérives dans le plan des ailes, plan horizontal épais.
  const x0 = carene.surFlanc(c.zAv + 4.06, 0.79, new THREE.Vector3()).x + 0.004;
  derive(o, [[3.74, 0.800], [3.86, 0.880], [3.955, 1.085], [3.985, 1.116], [4.285, 1.078], [4.315, 0.80], [4.30, 0.74], [3.76, 0.74]], x0, 0.79, 0.20, 0.050, M.PEINTURE, couleur);
  if (!course) {
    const demi = x0 - 0.31 * 0.20 - 0.01, prof: Pt[] = [[3.955, 1.082], [3.985, 1.114], [4.285, 1.076], [4.290, 1.030], [4.20, 1.040], [4.02, 1.072]];
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(prof.map(([d, y]) => new THREE.Vector2(-d, y))), { depth: demi * 2, bevelEnabled: false }).rotateY(Math.PI / 2);
    so.geo(g, M.PEINTURE, couleur, new THREE.Matrix4().makeTranslation(-demi, 0, c.zAv), P.AILERON);
  }
  if (course) equiperCourse(o, x0);
  // Trois sorties serrées au milieu.
  tube(o, 0, 0.281, 0.040, 0.035, [1]); tube(o, 0.088, 0.281, 0.040, 0.035, [-1, 1]);
}

export const ITALIENNES: Record<string, Portrait> = {
  quaranta: { ...QUARANTA, visage: (o) => visageQuaranta(o, false), pieces: (o) => piecesQuaranta(o, false) },
  quaranta_lm: { ...QUARANTA, visage: (o) => visageQuaranta(o, true), pieces: (o) => piecesQuaranta(o, true) },
  belcanto: { archesPleines: true, sansAntenne: true,
    // Berlinette fluide à toit amovible : flanc creusé d'une longue prise d'air, lunette droite entre deux arcs-boutants, capot moteur à persiennes.
    profil: [[0, 0.500], [0.03, 0.560, 0.02], [0.12, 0.605, 0.06], [0.36, 0.690, 0.2], [0.68, 0.782, 0.25], [1.00, 0.848, 0.2], [1.25, 0.890, 0.05], [1.90, 1.140, 0.14], [2.24, 1.168, 0.2], [2.60, 1.165, 0.15], [2.78, 1.140, 0.04], [3.14, 0.895, 0.05], [3.45, 0.872, 0.2], [3.98, 0.848, 0.06], [4.15, 0.872, 0.03], [4.20, 0.850, 0.02], [4.25, 0.72]],
    ceinture: [[0, 0.515], [0.24, 0.610, 0.1], [0.50, 0.712, 0.2], [0.78, 0.792, 0.25], [1.03, 0.828, 0.25], [1.32, 0.832, 0.25], [1.60, 0.800, 0.2], [2.05, 0.792, 0.3], [2.65, 0.822, 0.3], [3.10, 0.850, 0.3], [3.52, 0.870, 0.3], [3.92, 0.850, 0.2], [4.15, 0.810, 0.05], [4.25, 0.71]],
    arcs: [[2.60, 1.112], [2.80, 1.080, 0.1], [3.10, 1.030, 0.2], [3.52, 0.938, 0.2], [3.88, 0.885, 0.15], [4.12, 0.870, 0.05], [4.25, 0.71]],
    vitres: [[1.575, 0.818], [2.05, 1.072], [2.30, 1.095], [2.62, 1.088], [2.80, 1.032], [3.115, 0.880], [3.135, 0.858], [2.65, 0.836], [1.90, 0.806]],
    montants: [[2.660, 2.600, 0.034]], porte: 2.755, sansPoignee: true, bouclier: [[0.552, 0.538], [0.560, 0.582]], trappes: [0.15, 0.42, 0.37, 0.69],
    lunette: { dessus: [[-0.1, 1.45], [0.49, 1.43], [0.56, 1.14], [-0.1, 1.12]] },
    visage: (o) => {
      const { zone, rond, flanc, cr } = o, caisse = o.ca.couleur, joint = sombre(caisse, 0.28);
      // Joint du bouclier, qui se prolonge en baguette sur tout le flanc.
      jointFace(o, -1, [[0, 0.537], [0.72, 0.542]], 0.008, joint);
      filetFlanc(o, [[1.38, 0.550], [3.08, 0.553]], 0.010, joint);
      // Trappes des phares, capot avant, fente d'aération au pied du pare-brise.
      filet(o, [[0.370, 0.155], [0.372, 0.425], [0.700, 0.440], [0.690, 0.190]], 0.007, joint);
      filet(o, [[0.372, 0.425], [0.480, 1.02], [0, 1.06]], 0.006, joint);
      zone(-1, { dessus: [[-0.1, 1.075], [0.44, 1.050], [0.45, 1.082], [-0.1, 1.108]] }, M.PLASTIQUE, NOIR);
      // Calandre fine à lames claires, bloc de feux allongé, antibrouillard rond.
      zone(-1, { face: [[-0.1, 0.345], [0.40, 0.345], [0.455, 0.375], [0.485, 0.482], [0.24, 0.478], [-0.1, 0.476]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.372, 0.398, 0.424, 0.450]) filetFace(o, -1, [[0, y], [0.445, y + 0.001]], 0.005, 0x7d848d);
      const coin: Pt[] = rect(-0.1, 0.50, 0.3, 0.6);
      zone(-1, { face: [[0.545, 0.405], [0.86, 0.412], [0.88, 0.450], [0.86, 0.494], [0.555, 0.488], [0.535, 0.445]], cote: coin }, M.LAQUE, 0x2c3036);
      zone(-1, { face: [[0.552, 0.413], [0.74, 0.417], [0.74, 0.484], [0.560, 0.480], [0.545, 0.446]], cote: coin }, M.PHARE, 0xe6e9ec);
      zone(-1, { face: [[0.746, 0.417], [0.852, 0.420], [0.868, 0.450], [0.852, 0.486], [0.746, 0.484]], cote: coin }, M.CLIGNO, 0xe9b98a);
      rond(-1, 0.525, 0.335, 0.050, 0.050, M.LAQUE, 0x22252a, 16); rond(-1, 0.525, 0.335, 0.041, 0.041, M.PHARE, 0xc9d0d8, 14);
      // Entrée d'air basse entre les deux lèvres couleur caisse.
      zone(-1, { face: [[-0.1, 0.205], [0.40, 0.205], [0.47, 0.265], [-0.1, 0.265]] }, M.PLASTIQUE, NOIR);
      jointFace(o, -1, [[0.50, 0.268], [0.80, 0.278]], 0.008, joint);
      cr.plaque(-1, 0.300, 0.26, 0.048, P.PC_AV);
      // Flanc creusé : le creux part de l'avant de la porte et finit sur la prise d'air à ailettes.
      flanc(-1, [[1.50, 0.330], [2.00, 0.308], [2.42, 0.300], [2.58, 0.330], [2.665, 0.400], [2.680, 0.470], [2.640, 0.508], [1.90, 0.500]], M.PEINTURE, sombre(caisse, 0.55));
      flanc(-1, [[2.30, 0.312], [2.48, 0.322], [2.585, 0.352], [2.648, 0.415], [2.655, 0.470], [2.620, 0.498], [2.36, 0.496], [2.40, 0.420]], M.PLASTIQUE, NOIR);
      for (const y of [0.368, 0.415, 0.458]) filetFlanc(o, [[2.42, y], [2.60 + (y - 0.368) * 0.4, y]], 0.008, 0x3a3e45);
      flanc(-1, [[1.95, 0.176], [2.52, 0.176], [2.590, 0.205], [2.590, 0.236], [2.38, 0.228]], M.PEINTURE, sombre(caisse, 0.62));
      flanc(-1, [[2.40, 0.182], [2.52, 0.182], [2.578, 0.206], [2.578, 0.230], [2.46, 0.226]], M.PLASTIQUE, NOIR);
      filetFlanc(o, [[1.42, 0.254], [3.02, 0.240]], 0.008, joint);
      flanc(-1, cercle(2.565, 0.640, 0.016, 10), M.LAQUE, 0x15171a);
      flanc(-1, cercle(1.365, 0.640, 0.016, 10), M.CLIGNO, ORANGE);
      for (const [r, m, k] of [[0.066, M.PLASTIQUE, joint], [0.061, M.PEINTURE, caisse]] as const) flanc(-1, cercle(3.17, 0.795, r, 20), m, k);
      // Panneau de toit noir amovible et arceau, joints transversaux.
      const toit: Pt[] = rect(1.90, 2.68, 1.03, 1.3);
      zone(-1, { dessus: rect(-0.1, 0.9, 2.015, 2.665), cote: toit }, M.LAQUE, 0x101114);
      for (const d of [2.05, 2.575]) filet(o, [[0, d], [0.50, d]], 0.007, 0x3a3f47);
      // Tour de lunette, persiennes noires du capot moteur.
      zone(1, { dessus: [[-0.1, 1.48], [0.52, 1.46], [0.59, 1.125], [-0.1, 1.105]] }, M.LAQUE, NOIR);
      for (let i = 0; i < 9; i++) { const d = 1.035 - i * 0.075, x = 0.545 - i * 0.002; zone(1, { dessus: [[i > 1 && i < 6 ? 0.21 : -0.1, d], [x, d], [x - 0.012, d + 0.036], [i > 1 && i < 6 ? 0.21 : -0.1, d + 0.036]] }, M.PLASTIQUE, NOIR); }
      // Quatre feux ronds dans la tôle, bandeau ajouré sous le becquet.
      const fin: Pt[] = rect(-0.1, 0.34, 0.4, 0.95);
      zone(1, { face: [[-0.1, 0.788], [0.66, 0.788], [0.66, 0.826], [-0.1, 0.832]] }, M.PLASTIQUE, NOIR); zone(1, { face: rect(-0.1, 0.13, 0.800, 0.820) }, M.FEU, ROUGE);
      feuRond(o, 0.590, 0.690, 0.074, VIF, M.FEU, 0xe2a9ac); feuRond(o, 0.768, 0.690, 0.074, VIF, M.FEU, 0xe2a9ac);
      jointFace(o, 1, [[0, 0.582], [0.74, 0.582]], 0.008, joint);
      // Bouclier : creux de plaque, fente basse, jupe.
      zone(1, { face: [[-0.1, 0.330], [0.70, 0.330], [0.66, 0.352], [0.26, 0.356], [0.275, 0.470], [-0.1, 0.470]] }, M.PLASTIQUE, NOIR);
      cr.plaque(1, 0.412, 0.255, 0.052, P.PC_AR);
      zone(1, { face: [[-0.1, 0.05], [0.66, 0.05], [0.64, 0.252], [0.34, 0.252], [0.31, 0.215], [-0.1, 0.215]] }, M.PLASTIQUE, NOIR);
    },
    pieces: (o) => {
      const { couleur } = o.ca;
      // Écope centrale du capot moteur et becquet relevé d'une aile à l'autre.
      lame(o, 3.42, 3.70, 0, 0.19, 0.012, 0.026, M.PEINTURE, couleur, 8);
      o.visiere(3.98, 4.225, 0.018, 0.026, 0.70, M.PEINTURE, couleur, 18, 0.10);
      tube(o, 0.435, 0.236, 0.036, 0.055, [-1, 1]); tube(o, 0.525, 0.236, 0.036, 0.055, [-1, 1]);
    },
  },
  cantata: { archesPleines: true, sansAntenne: true, jonc: 0xc9d0d6, bouclier: [[0.01, 0.01], [0.01, 0.01]],
    // Berlinette de 1962 : très long capot bas, ailes avant bombées plus hautes que le capot, habitacle reculé, arrière tronqué (kammback) sans couture de pare-chocs.
    profil: [[0, 0.47], [0.05, 0.525, 0.03], [0.20, 0.590, 0.09], [0.50, 0.678, 0.22], [0.92, 0.742, 0.3], [1.40, 0.778, 0.3], [1.82, 0.802, 0.06], [2.32, 1.186, 0.12], [2.68, 1.220, 0.26], [3.14, 1.158, 0.26], [3.58, 1.038, 0.24], [4.00, 0.895, 0.14], [4.26, 0.848, 0.05], [4.325, 0.822]],
    ceinture: [[0, 0.480], [0.20, 0.610, 0.1], [0.56, 0.750, 0.25], [0.90, 0.790, 0.3], [1.35, 0.775, 0.28], [1.85, 0.770, 0.3], [2.60, 0.795, 0.3], [3.15, 0.835, 0.3], [3.62, 0.845, 0.25], [4.06, 0.830, 0.14], [4.325, 0.795]],
    vitres: [[1.86, 0.798], [2.32, 1.125], [2.48, 1.155], [2.78, 1.148], [2.98, 1.095], [3.08, 0.865], [3.02, 0.828], [2.38, 0.806]],
    montants: [[2.58, 2.60, 0.014]], porte: 2.62, sansPoignee: true, retro: [0.052, 0.04],
    lunette: { dessus: [[-0.1, 1.08], [0.46, 1.06], [0.50, 0.56], [0.40, 0.38], [-0.1, 0.36]] },
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, caisse = o.ca.couleur, clair = 0xd2d7dd, joint = sombre(caisse, 0.30);
      // Petite calandre ovale cerclée de chrome et grille noire fine.
      rond(-1, 0, 0.345, 0.295, 0.088, M.CHROME, clair, 26);
      rond(-1, 0, 0.345, 0.272, 0.072, M.PLASTIQUE, 0x0b0c0e, 26);
      for (const y of [0.312, 0.345, 0.378]) trait(-1, [[-0.02, y], [0.255, y]], 0.004, M.CHROME, 0x3b4048);
      // Trois petites prises d'air en demi-lune au bout du nez (bord inférieur plat, dôme arrondi).
      const demiLune = (cx: number, yb: number, rx: number, ry: number): Pt[] =>
        Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [cx + Math.cos(a) * rx, yb + Math.sin(a) * ry] as Pt; });
      zone(-1, { face: demiLune(0, 0.462, 0.084, 0.046) }, M.LAQUE, joint);
      zone(-1, { face: demiLune(0, 0.465, 0.072, 0.036) }, M.PLASTIQUE, NOIR);
      zone(-1, { face: demiLune(0.228, 0.460, 0.076, 0.042) }, M.LAQUE, joint);
      zone(-1, { face: demiLune(0.228, 0.463, 0.064, 0.032) }, M.PLASTIQUE, NOIR);
      // Feux additionnels de part et d'autre de la calandre, écopes rondes de frein et clignotants orange.
      zone(-1, { face: [[0.335, 0.305], [0.435, 0.305], [0.435, 0.375], [0.335, 0.375]] }, M.CHROME, clair);
      zone(-1, { face: [[0.344, 0.314], [0.426, 0.314], [0.426, 0.366], [0.344, 0.366]] }, M.PHARE, 0xe8edf2);
      rond(-1, 0.505, 0.315, 0.038, 0.034, M.PLASTIQUE, 0x0b0c0e, 14);
      rond(-1, 0.625, 0.395, 0.028, 0.026, M.CHROME, clair, 14);
      rond(-1, 0.625, 0.395, 0.021, 0.020, M.CLIGNO, ORANGE, 14);
      // Phares carénés en goutte d'eau sur le haut des ailes (bord chrome fin, cuvelage peint).
      const bulle: Pt[] = [[0.20, 0.515], [0.68, 0.535], [0.68, 0.86], [0.20, 0.86]];
      const coqueD: Pt[] = Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), effile = 1 - 0.12 * (1 + s);
        return [0.578 + c * 0.088 * effile, 0.405 + s * 0.145] as Pt;
      });
      const coqueIn = coqueD.map(([x, d]) => [0.578 + (x - 0.578) * 0.87, 0.405 + (d - 0.405) * 0.87] as Pt);
      zone(-1, { dessus: coqueD, cote: bulle }, M.CHROME, clair);
      zone(-1, { dessus: coqueIn, cote: bulle }, M.PEINTURE, sombre(caisse, 0.72));
      rond(-1, 0.578, 0.585, 0.072, 0.066, M.CHROME, clair, 20, bulle);
      rond(-1, 0.578, 0.585, 0.059, 0.054, M.PHARE, 0xedf1f6, 20, bulle);
      // Découpe fine du long capot avant et bossage d'admission des six carburateurs.
      filet(o, [[0.0, 0.64], [0.34, 0.70], [0.38, 1.72], [0.0, 1.75]], 0.005, joint);
      filet(o, [[0.0, 0.74], [0.17, 0.78], [0.20, 1.48], [0.0, 1.52]], 0.004, sombre(caisse, 0.65));
      // Trois ouïes obliques derrière les roues avant.
      for (let i = 0; i < 3; i++) {
        const d0 = 1.30 + i * 0.088;
        flanc(-1, [[d0, 0.36], [d0 + 0.036, 0.366], [d0 + 0.082, 0.600], [d0 + 0.044, 0.594]], M.PLASTIQUE, NOIR);
        filetFlanc(o, [[d0 + 0.036, 0.366], [d0 + 0.082, 0.600]], 0.005, sombre(caisse, 0.42));
      }
      // Deux fines ouïes verticales sur le montant arrière.
      for (const d0 of [3.12, 3.165]) flanc(-1, [[d0, 0.90], [d0 + 0.022, 0.905], [d0 + 0.014, 1.035], [d0 - 0.008, 1.030]], M.PLASTIQUE, NOIR);
      // Écope basse en croissant derrière la roue arrière.
      const ecopeExt: Pt[] = [[3.64, 0.49], [3.71, 0.47], [3.78, 0.41], [3.84, 0.34], [3.89, 0.28], [3.81, 0.27], [3.73, 0.29], [3.68, 0.34], [3.645, 0.41]];
      const ecopeIn = ecopeExt.map(([d, y]) => [3.73 + (d - 3.73) * 0.86, 0.365 + (y - 0.365) * 0.86] as Pt);
      flanc(-1, ecopeExt, M.PEINTURE, sombre(caisse, 0.42));
      flanc(-1, ecopeIn, M.PLASTIQUE, 0x101114);
      // Poignée affleurante et trappe à essence ronde chromée sur le pont arrière.
      flanc(-1, cercle(2.50, 0.685, 0.018, 12), M.CHROME, clair);
      flanc(-1, cercle(3.60, 0.775, 0.028, 14), M.CHROME, clair);
      flanc(-1, cercle(1.24, 0.585, 0.013, 10), M.CLIGNO, ORANGE);
      // Panneau arrière vertical tronqué (kammback) : feux ronds superposés (orange en haut, rouge dessous, catadioptre en bas).
      const finAr: Pt[] = rect(-0.1, 0.25, 0.32, 0.85);
      rond(1, 0.585, 0.658, 0.052, 0.052, M.CHROME, clair, 16, finAr);
      rond(1, 0.585, 0.658, 0.044, 0.044, M.CLIGNO, ORANGE, 16, finAr);
      rond(1, 0.585, 0.525, 0.070, 0.070, M.CHROME, clair, 18, finAr);
      rond(1, 0.585, 0.525, 0.064, 0.064, M.FEU, VIF, 18, finAr);
      zone(1, { face: [[0.531, 0.376], [0.639, 0.376], [0.639, 0.446], [0.531, 0.446]], cote: finAr }, M.CHROME, clair);
      zone(1, { face: [[0.537, 0.382], [0.633, 0.382], [0.633, 0.440], [0.537, 0.440]], cote: finAr }, M.FEU, ROUGE);
      zone(1, { face: [[-0.1, 0.08], [0.56, 0.08], [0.52, 0.19], [-0.1, 0.19]], cote: finAr }, M.PLASTIQUE, 0x101114);
      cr.plaque(1, 0.520, 0.20, 0.044, P.PC_AR);
    },
    pieces: (o) => {
      const { couleur } = o.ca;
      // Petit becquet intégré et courbé dans le prolongement du kammback.
      o.visiere(4.14, 4.325, 0.042, 0.056, 0.66, M.PEINTURE, couleur, 18, 0.08);
      // Quatre sorties d'échappement rondes chromées groupées par paires sous les angles arrière.
      tube(o, 0.39, 0.220, 0.027, 0.080, [-1, 1]);
      tube(o, 0.47, 0.220, 0.027, 0.080, [-1, 1]);
    },
  },
};
