/** Portraits des américaines, 4×4, pick-ups, familiales et utilitaires : voir le mode d'emploi en tête d'autoPortraits.ts. */
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { BLANC, CHROME, GRENAT, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), AMBRE = 0xe8780e, BRUT = 0x1d1e21, PLAQUE = 0xf0f0ea;
/** Rectangle [x ou d, y]. */
const rect = (a: number, b: number, c: number, d: number): Pt[] => [[a, c], [b, c], [b, d], [a, d]];
const fonce = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex();

/** Pavé à arêtes rondes (superellipsoïde) posé des deux côtés ; `x` = 0 : une seule pièce au milieu. Rotations en radians, côté droit. */
function pave(o: Outils, x: number, y: number, d: number, lx: number, ly: number, lz: number, mat: number, coul: number, piece = 0, rot: readonly [number, number, number] = [0, 0, 0], e = 0.28, n = 8, nh = 6) {
  const { so, c } = o.ca, g = new THREE.SphereGeometry(1, n, nh), p = g.getAttribute("position"), puis = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let i = 0; i < p.count; i++) p.setXYZ(i, (puis(p.getX(i)) * lx) / 2, (puis(p.getY(i)) * ly) / 2, (puis(p.getZ(i)) * lz) / 2);
  g.computeVertexNormals();
  for (const s of x ? [-1, 1] : [1]) so.geo(g.clone(), mat, coul, new THREE.Matrix4().compose(V(s * x, y, c.zAv + d), new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], s * rot[1], s * rot[2])), V(1, 1, 1)), piece);
}
/** Boîte à arêtes vives, des deux côtés. */
function boite(o: Outils, x: number, y: number, d: number, lx: number, ly: number, lz: number, mat: number, coul: number, piece = 0, rot: readonly [number, number, number] = [0, 0, 0]) {
  const { so, c } = o.ca;
  // Un feu rapporté n'a que sa vitre : ses tranches ne regardent aucune tôle.
  const g = () => mat === M.FEU ? new THREE.PlaneGeometry(lx, ly).translate(0, 0, lz / 2) : new THREE.BoxGeometry(lx, ly, lz);
  for (const s of x ? [-1, 1] : [1]) so.geo(g(), mat, coul, new THREE.Matrix4().compose(V(s * x, y, c.zAv + d), new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], s * rot[1], s * rot[2])), V(1, 1, 1)), piece);
}
/** Rétroviseur rectangulaire : pied, coquille et glace. `d`, `y` : pied sur la porte. */
function retro(o: Outils, d: number, y: number, lx: number, ly: number, lz: number, mat: number, coul: number, bras = 0.05, dy = 0.03) {
  const { carene, c } = o.ca, x = carene.surFlanc(c.zAv + d, y, V(0, 0, 0)).x;
  boite(o, x + bras / 2, y + dy * 0.4, d, bras + 0.05, 0.030, 0.055, M.PLASTIQUE, NOIR, P.RETRO);
  pave(o, x + bras + lx / 2 - 0.01, y + dy + ly * 0.3, d, lx, ly, lz, mat, coul, P.RETRO, [0, 0.12, 0], 0.38);
  boite(o, x + bras + lx / 2 - 0.008, y + dy + ly * 0.3, d + lz / 2 - 0.004, lx * 0.84, ly * 0.78, 0.006, M.CHROME, 0x8fa0b0, P.RETRO, [0, 0.12, 0]);
}
/** Poignée posée sur le flanc. */
function poignee(o: Outils, d: number, y: number, lg = 0.17, ht = 0.026, mat: number = M.PEINTURE, coul = o.ca.couleur, ep = 0.022) {
  const { carene, c } = o.ca, x = carene.surFlanc(c.zAv + d, y, V(0, 0, 0)).x;
  boite(o, x + 0.001, y, d, 0.006, ht + 0.022, lg + 0.02, M.PLASTIQUE, NOIR, P.PORTE); pave(o, x + ep / 2, y + 0.004, d, ep, ht, lg, mat, coul, P.PORTE, [0, 0, 0], 0.4, 8, 4);
}
/**
 * Pare-chocs en volume qui suit la caisse vue de dessus : section [avancée, y] de haut en bas, `cote` = retour sur l'aile (d).
 * `x0`, `x1` bornent la face (x1 donné : pas de retour sur le côté). La section donne l'avancée hors de la tôle.
 */
function parechoc(o: Outils, sens: number, section: readonly Pt[], cote: number, mat: number, coul: number, x0 = 0, x1 = 0, piece?: number) {
  const { so, c, carene } = o.ca, ym = section.reduce((s, p) => s + p[1], 0) / section.length, z0 = sens < 0 ? c.zAv : c.zAr, pc = piece ?? (sens < 0 ? P.PC_AV : P.PC_AR);
  const pts: THREE.Vector3[] = [], xm = x1 || Math.min(carene.surFlanc(z0 - sens * cote, ym, V(0, 0, 0)).x, carene.demi(z0 - sens * 0.10)) * 0.985;
  const ns = x1 ? 3 : 7;
  for (let i = 0; i <= ns; i++) pts.push(carene.surFace(sens, x0 + (xm - x0) * (i / ns), ym, V(0, 0, 0)));
  if (!x1) { const zb = pts[ns].z; for (let i = 1; i <= 3; i++) pts.push(carene.surFlanc(zb + (z0 - sens * cote - zb) * (i / 3), ym, V(0, 0, 0))); }
  const nor = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], v = V(-sens * (b.z - a.z), 0, sens * (b.x - a.x)).normalize(); if (i === 0 && !x0) v.set(0, 0, sens); return v; });
  const fermee = [[-0.03, section[0][1]] as Pt, ...section, [-0.03, section[section.length - 1][1]] as Pt];
  const S = (s: number, i: number, k: number, nx: number, ny: number, nz: number) => { const [e, y] = fermee[k]; return [s * (pts[i].x + nor[i].x * e), y, pts[i].z + nor[i].z * e, s * nx, ny, nz, 0, 0, 0]; };
  const verre = mat === M.PHARE ? 1 : 0; // un feu n'a que sa face avant, sans retours vers la tôle
  for (const s of [-1, 1]) {
    for (let k = verre; k + 1 + verre < fermee.length; k++) {
      const de = fermee[k + 1][0] - fermee[k][0], dy = fermee[k + 1][1] - fermee[k][1], l = Math.hypot(de, dy) || 1, ne = -dy / l, ny = de / l;
      for (let i = 0; i + 1 < pts.length; i++) {
        const n = (j: number) => [nor[j].x * ne, ny, nor[j].z * ne] as const, A = S(s, i, k, ...n(i)), B = S(s, i + 1, k, ...n(i + 1)), C = S(s, i + 1, k + 1, ...n(i + 1)), D = S(s, i, k + 1, ...n(i));
        so.facette(A, B, C, mat, coul, pc); so.facette(A, C, D, mat, coul, pc);
      }
    }
    if (!verre) for (const i of x0 ? [0, pts.length - 1] : [pts.length - 1]) {
      const j = i ? i - 1 : 1, v = pts[i].clone().sub(pts[j]).normalize();
      for (let k = 1; k + 1 < fermee.length; k++) so.facette(S(s, i, 0, v.x, 0, v.z), S(s, i, k, v.x, 0, v.z), S(s, i, k + 1, v.x, 0, v.z), mat, coul, pc);
    }
  }
}
/** Verre de phare rond, plat, tourné vers l'avant, posé à la profondeur `d`. */
const oeil = (o: Outils, x: number, y: number, d: number, r: number, piece = 0) => { for (const s of [-1, 1]) o.ca.so.geo(new THREE.CircleGeometry(r, 14).rotateY(Math.PI), M.PHARE, BLANC, new THREE.Matrix4().makeTranslation(s * x, y, o.ca.c.zAv + d), piece); };
/** Quadrilatères plans d'une face : [x bas gauche, x bas droit, x haut droit, x haut gauche], entre y0 (à la cote d0) et y1 (d1) comptées du bout. Bien moins de triangles qu'une zone. */
function lames(o: Outils, sens: number, xs: readonly (readonly [number, number, number, number])[], y0: number, y1: number, d0: number, d1: number, mat: number, coul: number, piece = 0, double = true) {
  const { so, c } = o.ca, z0 = sens < 0 ? c.zAv : c.zAr, z = (d: number) => z0 - sens * d;
  for (const s of double ? [-1, 1] : [1]) for (const [a, b, e, f] of xs) {
    const A = [s * a, y0, z(d0), 0, 0, sens, 0, 0, 0], B = [s * b, y0, z(d0), 0, 0, sens, 0, 0, 0], C = [s * e, y1, z(d1), 0, 0, sens, 0, 0, 0], D = [s * f, y1, z(d1), 0, 0, sens, 0, 0, 0];
    so.facette(A, B, C, mat, coul, piece); so.facette(A, C, D, mat, coul, piece);
  }
}
/** Baguette rapportée sur le flanc, le long d'une ligne [d, y], de hauteur `ht` et d'épaisseur `ep`. */
function baguette(o: Outils, pts: readonly Pt[], ht: number, ep: number, mat: number, coul: number, pas = 0.35) {
  const { so, c, carene } = o.ca, L: Pt[] = [], p = V(0, 0, 0);
  for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / pas)); for (let k = i ? 1 : 0; k <= n; k++) L.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }
  for (const s of [-1, 1]) {
    let prec: number[][] | null = null;
    for (const [d, y] of L) {
      const z = c.zAv + d, hB = carene.surFlanc(z, y - ht / 2, p).x, hH = carene.surFlanc(z, y + ht / 2, p).x, S = (x: number, yy: number, nx: number, ny: number) => [s * x, yy, z, s * nx, ny, 0, 0, 0, 0];
      const cur = [S(hB - 0.006, y - ht / 2, 0, -1), S(hB + ep, y - ht / 2, 0, -1), S(hB + ep, y - ht / 2, 1, 0), S(hH + ep, y + ht / 2, 1, 0), S(hH + ep, y + ht / 2, 0, 1), S(hH - 0.006, y + ht / 2, 0, 1)];
      if (prec) for (const k of [0, 2, 4]) { so.facette(prec[k], cur[k], cur[k + 1], mat, coul); so.facette(prec[k], cur[k + 1], prec[k + 1], mat, coul); }
      prec = cur;
    }
  }
}
/** Plaque peinte dans la tôle, là où la face n'est pas une simple paroi. */
function plaque(o: Outils, sens: number, y: number, w = 0.26, h = 0.056) {
  o.zone(sens, { face: rect(-0.1, w + 0.010, y - h - 0.009, y + h + 0.009) }, M.PLASTIQUE, NOIR);
  o.zone(sens, { face: rect(-0.1, w, y - h, y + h) }, M.PLASTIQUE, PLAQUE);
  o.zone(sens, { face: rect(w - 0.045, w, y - h, y + h) }, M.PLASTIQUE, 0x1d3f94);
}
/** Plaque rapportée, verticale, à la cote `d` du bout avant. */
function plaqueVissee(o: Outils, sens: number, d: number, y: number, piece: number, w = 0.26, h = 0.056) {
  boite(o, 0, y, d, w * 2 + 0.02, h * 2 + 0.018, 0.012, M.PLASTIQUE, NOIR, piece);
  boite(o, 0, y, d + sens * 0.005, w * 2, h * 2, 0.010, M.PLASTIQUE, PLAQUE, piece); boite(o, w - 0.024, y, d + sens * 0.007, 0.040, h * 2 - 0.006, 0.010, M.PLASTIQUE, 0x1d3f94, piece);
}
/** Élargisseur d'aile en volume : ligne [d, y] du bord de l'arche, de l'avant vers l'arrière ; `haut` = hauteur de la bande, `ep` = débord. */
function elargisseur(o: Outils, pts: readonly Pt[], haut: number, ep: number, mat: number, coul: number, pente = 0.35) {
  const { so, c, carene } = o.ca, p = V(0, 0, 0), n = pts.length, X = pts.map(([d, y]) => carene.surFlanc(c.zAv + d, y, p).x), hors = Math.max(...X) + ep;
  const N = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  for (const s of [-1, 1]) for (let i = 0; i + 1 < n; i++) {
    const P = (j: number, x: number, h: number, nx: number, k: number) => [s * x, pts[j][1] + N[j][1] * h, c.zAv + pts[j][0] + N[j][0] * h, s * nx, N[j][1] * k, N[j][0] * k, 0, 0, 0];
    const h1 = haut * (1 - pente);
    for (const [x0, hh0, x1, hh1, nx, k] of [[X[i] - 0.03, haut, hors - 0.012, h1, 0.35, 0.94], [hors - 0.012, h1, hors, h1 - 0.02, 0.8, 0.6], [hors, h1 - 0.02, hors, 0, 1, 0], [hors, 0, X[i] - 0.05, 0, 0, -1]] as const) {
      const A = P(i, x0, hh0, nx, k), B = P(i + 1, x0, hh0, nx, k), C = P(i + 1, x1, hh1, nx, k), D = P(i, x1, hh1, nx, k);
      so.facette(A, B, C, mat, coul); so.facette(A, C, D, mat, coul);
    }
  }
}
/** Arc de l'arche d'une roue (rang 0 ou 1), de y = `bas` à y = `bas`, rayon augmenté de `dr`. */
function arc(o: Outils, i: number, bas: number, dr = 0, n = 12, bas2 = bas): Pt[] {
  const { c, m } = o.ca, r = c.arche + dr, z = (i ? c.zEssAr : c.zEssAv) - c.zAv, a0 = Math.asin((bas - m.r) / r), a1 = Math.PI - Math.asin((bas2 - m.r) / r);
  return Array.from({ length: n + 1 }, (_, k) => { const a = a0 + ((a1 - a0) * k) / n; return [z - Math.cos(a) * r, m.r + Math.sin(a) * r] as Pt; });
}
/** Marchepied entre les roues, sur équerres. */
function marchepied(o: Outils, d0: number, d1: number, y: number, large: number, ht: number, mat: number, coul: number) {
  const { c, carene } = o.ca, x = carene.surFlanc(c.zAv + (d0 + d1) / 2, y + 0.12, V(0, 0, 0)).x;
  pave(o, x + large / 2 - 0.03, y, (d0 + d1) / 2, large, ht, d1 - d0, mat, coul, 0, [0, 0, 0], 0.2);
  for (const u of [0.15, 0.85]) boite(o, x - 0.05, y + 0.05, d0 + (d1 - d0) * u, 0.09, 0.08, 0.05, M.PLASTIQUE, NOIR);
}
/** Roue de secours pendue au hayon : pneu galbé, jante ou housse. `d` : plan d'appui. */
function secours(o: Outils, x: number, y: number, d: number, r: number, large: number, housse: boolean, coul: number) {
  const { so, c } = o.ca, k = r - 0.045, L = [[0, 0.02], [0, k * 0.72], [0.02, k], [0.045, r], [large - 0.045, r], [large - 0.015, k], [large, k * 0.74]].map(([z, q]) => new THREE.Vector2(q, z));
  const m = (z: number) => new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, c.zAv + d + z);
  so.geo(new THREE.LatheGeometry(L, 18), M.GOMME, housse ? 0x1b1c1f : 0x141517, m(0), P.COFFRE);
  if (housse) so.geo(new THREE.CylinderGeometry(k * 0.76, k * 0.76, 0.012, 18), M.PLASTIQUE, coul, m(large), P.COFFRE);
  else { so.geo(new THREE.CylinderGeometry(k * 0.74, k * 0.62, 0.05, 16), M.PLASTIQUE, 0x0c0d0f, m(large - 0.045), P.COFFRE); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + Math.PI / 2; so.geo(new THREE.BoxGeometry(0.075, k * 0.70, 0.03), M.ALU, coul, new THREE.Matrix4().makeRotationZ(a - Math.PI / 2).setPosition(x + Math.cos(a) * k * 0.37, y + Math.sin(a) * k * 0.37, c.zAv + d + large - 0.012), P.COFFRE); } so.geo(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10), M.ALU, coul, m(large), P.COFFRE); }
}
/** Barres de toit entre deux abscisses. */
function barresToit(o: Outils, d0: number, d1: number, coul: number, mat: number, haut = 0.030, r = 0.013, retrait = 0.055) {
  const { so, c, carene } = o.ca, p = V(0, 0, 0);
  for (const s of [-1, 1]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 6; i++) { const u = i / 6, z = c.zAv + d0 + (d1 - d0) * u, x = carene.vitre(z, carene.rive(z)) - retrait; carene.surDessus(z, x, p); pts.push(V(s * x, p.y + haut * Math.min(1, 6 * Math.min(u, 1 - u)), z)); }
    so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, r, 5), mat, coul);
  }
}

export const ROBUSTES: Record<string, Portrait> = {
  muscle_v8: {
    // Fastback moderne : museau haut en requin, calandre hexagonale en nid d'abeille, trois griffes dans chaque optique, trois lames derrière.
    profil: [[0, 0.690], [0.05, 0.745, 0.03], [0.17, 0.800, 0.08], [0.50, 0.875, 0.2], [0.90, 0.925, 0.3], [1.30, 0.955, 0.3], [1.62, 0.975, 0.04], [2.24, 1.290, 0.22], [2.58, 1.360, 0.3], [2.95, 1.338, 0.3], [3.40, 1.225, 0.3], [4.12, 1.020, 0.10], [4.50, 0.990, 0.12], [4.62, 0.985, 0.03], [4.70, 0.800, 0.05], [4.74, 0.66]],
    ceinture: [[0, 0.70], [0.17, 0.785, 0.1], [0.50, 0.855, 0.2], [0.87, 0.895, 0.3], [1.65, 0.930, 0.4], [2.85, 0.945, 0.3], [3.35, 0.985, 0.3], [3.85, 0.985, 0.4], [4.74, 0.93]],
    vitres: [[1.78, 0.962], [2.32, 1.232], [2.52, 1.272], [2.75, 1.272], [3.02, 1.232], [3.28, 1.145], [3.475, 1.055], [3.475, 1.040], [3.36, 1.008], [2.90, 0.968]],
    montants: [[2.89, 2.96, 0.030]], ouvertures: [1.50, 2.93, 2.93], nu: true, archesPleines: true,
    visage: (o) => {
      const { zone, trait, rond } = o, gris = 0x3a3e45;
      // Calandre à six pans, fond en retrait et nid d'abeille, deux joues sombres.
      zone(-1, { face: [[-0.1, 0.475], [0.52, 0.488], [0.655, 0.525], [0.665, 0.550], [0.585, 0.672], [0.54, 0.690], [-0.1, 0.705]] }, M.LAQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.512], [0.44, 0.520], [0.50, 0.660], [-0.1, 0.682]] }, M.PLASTIQUE, 0x15171a);
      for (const y of [0.545, 0.580, 0.615, 0.650]) trait(-1, [[-0.1, y], [0.47, y]], 0.006, M.LAQUE, gris);
      // Optiques : lame étirée sur l'aile, projecteur au coin, trois griffes de jour inclinées.
      const cote: Pt[] = [[-0.1, 0.60], [0.20, 0.64], [0.40, 0.725], [0.40, 0.765], [0.24, 0.775], [-0.1, 0.80]], phare: Pt[] = [[0.60, 0.655], [0.72, 0.622], [1.1, 0.640], [1.1, 0.80], [0.86, 0.775], [0.66, 0.700]];
      zone(-1, { face: phare, cote }, M.LAQUE, 0x101216);
      for (const x of [0.655, 0.712, 0.769]) zone(-1, { face: [[x - 0.006, 0.650], [x + 0.032, 0.644], [x + 0.056, 0.706 + (x - 0.655) * 0.35], [x + 0.022, 0.700 + (x - 0.655) * 0.35]], cote }, M.PHARE, BLANC);
      zone(-1, { face: [[0.825, 0.652], [1.1, 0.660], [1.1, 0.748], [0.845, 0.740]], cote: [[-0.1, 0.6], [0.25, 0.6], [0.31, 0.745], [-0.1, 0.80]] }, M.CHROME, 0x6d7681); rond(-1, 0.862, 0.696, 0.026, 0.028, M.PHARE, BLANC, 10, cote);
      zone(-1, { face: rect(0.6, 1.1, 0.6, 0.8), cote: [[0.285, 0.692], [0.365, 0.726], [0.35, 0.737], [0.285, 0.737]] }, M.CLIGNO, AMBRE);
      // Bouche basse, antibrouillards de coin sous leur barrette de clignotant, lame.
      zone(-1, { face: [[-0.1, 0.262], [0.44, 0.275], [0.545, 0.350], [0.52, 0.362], [-0.1, 0.352]] }, M.PLASTIQUE, NOIR);
      const coin: Pt[] = rect(-0.1, 0.34, 0.2, 0.6);
      zone(-1, { face: [[0.70, 0.345], [0.80, 0.305], [1.1, 0.315], [1.1, 0.470], [0.70, 0.445]], cote: coin }, M.PLASTIQUE, NOIR); zone(-1, { face: [[0.705, 0.440], [1.1, 0.455], [1.1, 0.482], [0.705, 0.462]], cote: coin }, M.CHROME, 0xd8cdbd);
      rond(-1, 0.80, 0.380, 0.040, 0.040, M.CHROME, 0xb9c0c8, 10, coin); rond(-1, 0.80, 0.380, 0.031, 0.031, M.PHARE, BLANC, 8, coin);
      zone(-1, { cote: rect(-0.1, 0.52, 0.05, 0.205) }, M.PLASTIQUE, GRIS_NOIR); zone(-1, { cote: rect(1.20, 3.24, 0.05, 0.205) }, M.PLASTIQUE, GRIS_NOIR);
      o.cr.plaque(-1, 0.415, 0.26, 0.056, P.PC_AV);
      // Panneau arrière noir laqué, trois lames verticales par feu.
      const ar: Pt[] = rect(-0.1, 0.17, 0.5, 1.0);
      zone(1, { face: [[-0.1, 0.690], [0.52, 0.690], [0.88, 0.715], [1.1, 0.735], [1.1, 0.915], [0.88, 0.935], [-0.1, 0.945]], cote: ar }, M.LAQUE, NOIR);
      for (const x of [0.530, 0.655, 0.780]) {
        zone(1, { face: [[x, 0.708], [x + 0.092, 0.713], [x + 0.110, 0.920], [x + 0.018, 0.925]], cote: ar }, M.FEU, 0x8a0c14);
        zone(1, { face: [[x + 0.022, 0.722], [x + 0.066, 0.725], [x + 0.082, 0.908], [x + 0.038, 0.912]], cote: ar }, M.FEU, VIF);
      }
      trait(1, [[-0.1, 0.960], [0.72, 0.957]], 0.007, M.PLASTIQUE, NOIR);
      zone(1, { face: [[0.70, 0.385], [1.1, 0.40], [1.1, 0.420], [0.74, 0.412]], cote: [[0.18, 0.2], [0.40, 0.2], [0.40, 0.6], [0.18, 0.6]] }, M.FEU, 0x9a1018);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.270], [0.88, 0.335], [0.48, 0.300], [-0.1, 0.300]], cote: rect(-0.1, 0.62, 0, 0.6) }, M.PLASTIQUE, GRIS_NOIR);
      zone(1, { face: [[-0.1, 0.205], [0.24, 0.205], [0.42, 0.275], [0.40, 0.290], [0.22, 0.230], [-0.1, 0.230]] }, M.PEINTURE, o.ca.couleur);
      o.cr.plaque(1, 0.475, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => {
      o.visiere(4.42, 4.66, 0.030, 0.022, 0.66, M.PEINTURE, o.ca.couleur, 12, 0.05);
      o.sortie(0.665, 0.250, 0.050, 0.03);
      retro(o, 1.80, 0.955, 0.19, 0.105, 0.11, M.PEINTURE, o.ca.couleur, 0.055); poignee(o, 2.70, 0.805, 0.20, 0.030);
      // Extracteurs de capot en creux, arête centrale.
      for (const [x, d] of [[0.40, 1.02], [0.40, 1.10]] as const) { const p = o.ca.carene.surDessus(o.ca.c.zAv + d, x, V(0, 0, 0)); boite(o, x, p.y + 0.001, d, 0.17, 0.008, 0.045, M.PLASTIQUE, NOIR, P.CAPOT, [0.09, 0, -0.03]); }
      const q = o.ca.carene.surDessus(o.ca.c.zAv + 2.98, 0, V(0, 0, 0)); pave(o, 0, q.y + 0.006, 2.98, 0.06, 0.03, 0.14, M.PEINTURE, o.ca.couleur, 0, [0.15, 0, 0], 0.7);
    },
  },
  vipere: {
    // Pony car géante : capot plat, « bouteille de Coca » sur l'aile arrière, bandeau noir à quatre phares ronds, barre rouge derrière.
    profil: [[0, 0.690], [0.03, 0.800, 0.03], [0.12, 0.865, 0.06], [0.35, 0.930, 0.15], [0.70, 0.985, 0.3], [1.10, 1.020, 0.3], [1.55, 1.045, 0.04], [2.20, 1.385, 0.18], [2.60, 1.450, 0.3], [3.00, 1.460, 0.3], [3.48, 1.430, 0.10], [4.06, 1.165, 0.08], [4.55, 1.125, 0.15], [4.86, 1.115, 0.03], [4.90, 0.950, 0.02], [4.96, 0.790, 0.03], [5.02, 0.740]],
    ceinture: [[0, 0.70], [0.12, 0.845, 0.08], [0.60, 0.930, 0.3], [1.55, 0.985, 0.4], [2.95, 1.015, 0.25], [3.50, 1.085, 0.3], [4.10, 1.090, 0.4], [5.02, 1.020]],
    vitres: [[1.80, 1.015], [2.29, 1.325], [2.45, 1.360], [3.00, 1.368], [3.17, 1.340], [3.42, 1.175], [3.415, 1.155], [3.34, 1.130], [2.96, 1.045]],
    montants: [[2.99, 2.90, 0.026]], ouvertures: [1.58, 2.98, 2.98], jonc: 0x9ba2aa, nu: true, archesPleines: true,
    visage: (o) => {
      const { zone, trait, rond } = o, cote: Pt[] = rect(-0.1, 0.12, 0.4, 0.9);
      // Bandeau noir en retrait, quatre phares ronds, calandre basse au nid d'abeille.
      zone(-1, { face: [[-0.1, 0.600], [0.40, 0.605], [0.86, 0.625], [0.91, 0.650], [0.91, 0.765], [0.87, 0.785], [-0.1, 0.795]], cote }, M.PLASTIQUE, 0x08090b);
      zone(-1, { face: [[-0.1, 0.632], [0.45, 0.638], [0.462, 0.760], [-0.1, 0.768]] }, M.LAQUE, 0x4a5058); zone(-1, { face: [[-0.1, 0.641], [0.441, 0.647], [0.452, 0.751], [-0.1, 0.759]] }, M.PLASTIQUE, 0x101214);
      for (const y of [0.670, 0.700, 0.730]) trait(-1, [[-0.1, y], [0.445, y]], 0.005, M.LAQUE, 0x33373d);
      for (const [x, y, r] of [[0.555, 0.703, 0.074], [0.765, 0.706, 0.074]] as const) {
        rond(-1, x, y, r, r, M.CHROME, 0xc3c9d0, 16, cote); rond(-1, x, y, r - 0.010, r - 0.010, M.CHROME, 0x5a626b, 14, cote);
        rond(-1, x, y, r * 0.65, r * 0.65, M.PHARE, BLANC, 12, cote);
      }
      // Bouche basse, projecteurs ronds, lame noire ; feux de gabarit.
      zone(-1, { face: [[-0.1, 0.265], [0.60, 0.285], [0.70, 0.330], [0.68, 0.405], [0.58, 0.395], [-0.1, 0.385]] }, M.PLASTIQUE, NOIR);
      rond(-1, 0.735, 0.335, 0.045, 0.045, M.CHROME, 0xaab1b9, 12, cote); rond(-1, 0.735, 0.335, 0.032, 0.032, M.PHARE, BLANC, 10, cote);
      zone(-1, { face: rect(-0.1, 1.1, 0.05, 0.215), cote: rect(-0.1, 0.60, 0.05, 0.215) }, M.PLASTIQUE, GRIS_NOIR); zone(-1, { cote: rect(0.30, 0.44, 0.375, 0.415) }, M.CLIGNO, AMBRE);
      zone(-1, { cote: rect(1.30, 3.50, 0.05, 0.205) }, M.PLASTIQUE, NOIR);
      o.cr.plaque(-1, 0.475, 0.26, 0.056, P.PC_AV);
      // Barre rouge pleine largeur dans son creux noir, plaque claire au centre.
      const ar: Pt[] = rect(-0.1, 0.17, 0.4, 1.2);
      zone(1, { face: [[-0.1, 0.790], [0.88, 0.800], [0.93, 0.835], [0.93, 0.960], [0.88, 1.010], [-0.1, 1.020]], cote: ar }, M.PLASTIQUE, 0x0a0a0c);
      zone(1, { face: [[-0.1, 0.850], [0.86, 0.858], [0.89, 0.880], [0.89, 0.945], [0.86, 0.970], [-0.1, 0.975]], cote: ar }, M.FEU, ROUGE);
      zone(1, { face: [[0.26, 0.872], [0.84, 0.878], [0.84, 0.950], [0.26, 0.952]], cote: ar }, M.FEU, VIF);
      for (const x of [0.555]) zone(1, { face: rect(x, x + 0.014, 0.845, 0.98), cote: ar }, M.PLASTIQUE, NOIR);
      zone(1, { face: rect(-0.1, 0.235, 0.880, 0.945) }, M.CHROME, 0x8a8f96);
      trait(1, [[-0.1, 1.035], [0.80, 1.030]], 0.007, M.PLASTIQUE, NOIR); trait(1, [[-0.1, 0.585], [0.80, 0.590]], 0.006, M.PLASTIQUE, NOIR);
      zone(1, { cote: rect(0.20, 0.36, 0.555, 0.590) }, M.FEU, 0x9a1018);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.230], [0.80, 0.245], [0.40, 0.315], [-0.1, 0.315]], cote: rect(-0.1, 0.72, 0, 0.225) }, M.PLASTIQUE, GRIS_NOIR);
      o.cr.plaque(1, 0.455, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => {
      const noir = 0x16171a, { carene, c } = o.ca;
o.aile(4.66, 4.93, 1.165, 0.86, 0.030, M.PLASTIQUE, noir, [0.55], 0.90);
      o.sortie(0.60, 0.245, 0.044, 0.02, 1.9);
      retro(o, 1.86, 1.005, 0.17, 0.115, 0.11, M.PEINTURE, o.ca.couleur, 0.06, 0.05); poignee(o, 2.82, 0.930, 0.17, 0.030);
      // Trois prises de capot, trappe à essence ronde chromée.
      for (const [x, d, w] of [[0, 0.78, 0.36], [0.42, 1.05, 0.16]] as const) { const p = carene.surDessus(c.zAv + d, x, V(0, 0, 0)); boite(o, x, p.y + 0.004, d, w, 0.020, x ? 0.14 : 0.05, M.PLASTIQUE, NOIR, P.CAPOT, [0.10, 0, 0]); if (!x) pave(o, 0, p.y + 0.022, d + 0.17, 0.44, 0.055, 0.36, M.PEINTURE, o.ca.couleur, P.CAPOT, [0.09, 0, 0], 0.5, 10); }
      const x = carene.surFlanc(c.zAv + 4.02, 1.005, V(0, 0, 0)).x; for (const s of [1]) for (const [r, k, col] of [[0.075, 0, 0xb9bfc6], [0.050, 0.004, 0x3a3d42]] as const) o.ca.so.geo(new THREE.CylinderGeometry(r, r, 0.016, 16), M.CHROME, col, new THREE.Matrix4().makeRotationZ(Math.PI / 2 - 0.16).setPosition(-s * (x - 0.004 + k), 1.005, c.zAv + 4.02));
    },
  },
  bronco68: {
    // Fastback 1968 : long capot, calandre en trapèze avec ses deux antibrouillards, ouïes de custode, creux de flanc, trois feux par côté.
    profil: [[0, 0.555], [0.050, 0.565, 0.01], [0.060, 0.800, 0.02], [0.10, 0.870, 0.04], [0.35, 0.915, 0.2], [0.90, 0.975, 0.3], [1.44, 1.020, 0.03], [1.97, 1.270, 0.08], [2.20, 1.312, 0.2], [2.52, 1.320, 0.3], [2.90, 1.275, 0.3], [3.35, 1.150, 0.3], [4.02, 0.945, 0.12], [4.32, 0.895, 0.1], [4.585, 0.890, 0.02], [4.615, 0.860, 0.01], [4.655, 0.560, 0.01], [4.72, 0.55]],
    ceinture: [[0, 0.560], [0.10, 0.845, 0.05], [0.60, 0.890, 0.3], [1.44, 0.930, 0.3], [2.60, 0.915, 0.3], [3.10, 0.945, 0.3], [3.80, 0.920, 0.3], [4.72, 0.865]],
    vitres: [[1.70, 0.945], [2.11, 1.195], [2.24, 1.232], [2.62, 1.235], [2.79, 1.205], [2.855, 1.130], [2.875, 0.990], [2.84, 0.935], [2.60, 0.930]],
    montants: [[1.955, 1.985, 0.010]], jonc: 0xc9ced4, ouvertures: [1.60, 2.90, 2.90], nu: true, archesPleines: true,
    visage: (o) => {
      const { zone, trait, rond } = o, ch = 0xc9ced4, cp = o.ca.couleur, creux = fonce(cp, 0.62), cl = rect(-0.1, 0.20, 0.5, 1);
      // Bouche en trapèze cerclée de chrome, phares ronds au fond de leur puits.
      zone(-1, { face: [[-0.1, 0.578], [0.545, 0.578], [0.575, 0.600], [0.525, 0.812], [0.50, 0.825], [-0.1, 0.832]] }, M.CHROME, ch); zone(-1, { face: [[-0.1, 0.594], [0.535, 0.594], [0.555, 0.610], [0.510, 0.800], [0.49, 0.810], [-0.1, 0.816]] }, M.PLASTIQUE, 0x08090a);
      rond(-1, 0.735, 0.695, 0.108, 0.108, M.PEINTURE, creux, 18, cl); rond(-1, 0.735, 0.693, 0.094, 0.094, M.CHROME, ch, 18, cl); rond(-1, 0.735, 0.693, 0.082, 0.082, M.CHROME, 0x9aa3ac, 16, cl); rond(-1, 0.735, 0.693, 0.060, 0.060, M.PHARE, BLANC, 14, cl);
      zone(-1, { face: [[0.62, 0.395], [0.78, 0.395], [0.80, 0.420], [0.78, 0.445], [0.62, 0.445], [0.60, 0.420]], cote: rect(-0.1, 0.2, 0.3, 0.5) }, M.CHROME, ch); zone(-1, { face: rect(0.64, 0.76, 0.406, 0.434), cote: rect(-0.1, 0.2, 0.3, 0.5) }, M.CLIGNO, 0xe8a04c);
      zone(-1, { cote: rect(0.27, 0.40, 0.375, 0.415) }, M.CLIGNO, AMBRE);
      // Façade arrière creusée, trois barrettes verticales chromées par feu, bouchon rond.
      zone(1, { face: [[-0.1, 0.585], [0.86, 0.585], [0.85, 0.845], [-0.1, 0.850]] }, M.PEINTURE, fonce(cp, 0.82));
      for (const x of [0.535, 0.640, 0.745]) { zone(1, { face: [[x, 0.622], [x + 0.082, 0.622], [x + 0.074, 0.812], [x - 0.008, 0.812]] }, M.CHROME, ch); zone(1, { face: [[x + 0.014, 0.636], [x + 0.068, 0.636], [x + 0.060, 0.798], [x + 0.006, 0.798]] }, M.FEU, ROUGE); }
      zone(1, { cote: rect(0.20, 0.38, 0.590, 0.630) }, M.FEU, 0x9a1018); trait(1, [[-0.1, 0.868], [0.80, 0.862]], 0.006, M.PLASTIQUE, NOIR);
      // Creux de flanc en C et ouïes de custode.
      zone(-1, { cote: [[0.95, 0.742], [2.93, 0.742], [2.93, 0.752], [0.95, 0.752]], face: rect(0.45, 1.4, 0, 2) }, M.PEINTURE, creux); zone(-1, { cote: [[2.90, 0.500], [3.02, 0.500], [3.09, 0.752], [2.97, 0.752]], face: rect(0.45, 1.4, 0, 2) }, M.PEINTURE, creux);
    },
    pieces: (o) => {
      const { so, c, carene } = o.ca, ch = 0xc9ced4, p = V(0, 0, 0);
      parechoc(o, -1, [[0.006, 0.572], [0.050, 0.560], [0.058, 0.520], [0.040, 0.480], [0.0, 0.474]], 0.42, M.CHROME, ch); parechoc(o, 1, [[0.006, 0.572], [0.040, 0.560], [0.046, 0.515], [0.030, 0.470], [0.0, 0.464]], 0.36, M.CHROME, ch);
      for (const y of [0.640, 0.685, 0.730, 0.775]) lames(o, -1, [[0, 0.525 - (y - 0.61) * 0.21, 0.524 - (y - 0.61) * 0.21, 0]], y, y + 0.006, 0.046, 0.046, M.CHROME, 0x5d646c);
      for (const s of [-1, 1]) so.geo(new THREE.CylinderGeometry(0.062, 0.062, 0.03, 16).rotateX(Math.PI / 2), M.CHROME, ch, new THREE.Matrix4().makeTranslation(s * 0.405, 0.705, c.zAv + 0.030)); oeil(o, 0.405, 0.705, 0.012, 0.050);
      so.geo(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 18).rotateX(Math.PI / 2), M.CHROME, ch, new THREE.Matrix4().makeTranslation(0, 0.725, c.zAv + 4.645), P.COFFRE); so.geo(new THREE.CylinderGeometry(0.045, 0.045, 0.034, 14).rotateX(Math.PI / 2), M.PLASTIQUE, 0x1a1b1e, new THREE.Matrix4().makeTranslation(0, 0.725, c.zAv + 4.645), P.COFFRE);
      plaqueVissee(o, -1, 0.020, 0.400, P.PC_AV); plaqueVissee(o, 1, 4.700, 0.390, P.PC_AR);
      baguette(o, [[1.27, 0.245], [3.25, 0.245]], 0.040, 0.012, M.CHROME, ch, 0.5);
      for (let i = 0; i < 7; i++) { const d = 3.035 + i * 0.052, y = 1.085 - i * 0.011; carene.surFlanc(c.zAv + d, y, p); boite(o, p.x + 0.002, y, d, 0.014, 0.150 - i * 0.008, 0.022, M.PEINTURE, fonce(o.ca.couleur, 0.55), 0, [0.10, 0, 0.42]); }
      retro(o, 1.88, 0.935, 0.085, 0.085, 0.10, M.CHROME, ch, 0.09, 0.05); poignee(o, 2.74, 0.850, 0.15, 0.022, M.CHROME, ch); o.sortie(0.52, 0.235, 0.040, 0.05); o.sortie(0.62, 0.235, 0.040, 0.05);
      for (const x of [0.36]) { const q = carene.surDessus(c.zAv + 0.98, x, p); boite(o, x, q.y + 0.004, 0.98, 0.20, 0.014, 0.34, M.PEINTURE, fonce(o.ca.couleur, 0.8), P.CAPOT, [0.09, 0, -0.03]); }
    },
  },
  "4x4": {
    // La Jeep : sept fentes, deux phares ronds, ailes plates détachées, toit dur à montants, roue sur le hayon.
    profil: [[0, 0.690], [0.185, 0.700, 0.01], [0.205, 1.065, 0.03], [0.27, 1.105, 0.05], [0.85, 1.165, 0.3], [1.33, 1.200, 0.02], [1.68, 1.735, 0.03], [1.78, 1.785, 0.05], [2.60, 1.845, 0.4], [4.24, 1.860, 0.3], [4.315, 1.835, 0.03], [4.365, 0.770, 0.01], [4.58, 0.76]],
    ceinture: [[0, 0.690], [0.22, 1.055, 0.03], [0.85, 1.105, 0.2], [1.33, 1.140, 0.1], [4.58, 1.160]],
    vitres: [[1.49, 1.235], [1.735, 1.645], [1.79, 1.675], [4.10, 1.725], [4.14, 1.690], [4.14, 1.275], [4.10, 1.235]],
    montants: [[2.245, 2.245, 0.080], [3.10, 3.10, 0.100]], ouvertures: [1.37, 2.235, 3.06], nu: true,
    lunette: { face: [[-0.1, 1.250], [0.60, 1.250], [0.63, 1.280], [0.61, 1.690], [0.58, 1.715], [-0.1, 1.720]] },
    visage: (o) => {
      const { zone, rond } = o, cl = rect(-0.1, 0.34, 0.6, 1.2);
      zone(-1, { face: rect(0.625, 1.1, 0.690, 0.985), cote: rect(-0.1, 0.66, 0.6, 0.985) }, M.PLASTIQUE, 0x121315); zone(-1, { face: rect(0.612, 0.630, 0.690, 1.075) }, M.PLASTIQUE, NOIR);
      rond(-1, 0.495, 0.945, 0.098, 0.098, M.PLASTIQUE, NOIR, 18, cl); rond(-1, 0.495, 0.945, 0.090, 0.090, M.CHROME, 0xc3c9cf, 18, cl); rond(-1, 0.495, 0.945, 0.064, 0.064, M.PHARE, BLANC, 14, cl); rond(-1, 0.500, 0.795, 0.038, 0.038, M.CLIGNO, AMBRE, 12, cl);
      zone(-1, { cote: rect(-0.1, 0.50, 0.05, 0.700) }, M.PLASTIQUE, BRUT); zone(1, { cote: rect(-0.1, 0.62, 0.05, 0.765) }, M.PLASTIQUE, BRUT);
      zone(1, { face: rect(-0.1, 0.0045, 0.8, 0.81) }, M.PLASTIQUE, NOIR); zone(1, { face: rect(0.665, 0.673, 0.775, 1.235) }, M.PLASTIQUE, NOIR);
      o.flanc(-1, rect(3.06, 4.30, 1.176, 1.184), M.PLASTIQUE, NOIR);
    },
    pieces: (o) => {
      const { c, carene } = o.ca, brut = 0x232528, p = V(0, 0, 0);
      for (const x of [0, 0.096, 0.192, 0.288]) { const w = 0.029; lames(o, -1, [[x - w, x + w, x + w, x - w]], 0.755, 1.015, 0.184, 0.198, M.PLASTIQUE, 0x050506, 0, x > 0); lames(o, -1, [[x - w + 0.012, x + w - 0.012, x + w - 0.012, x - w + 0.012]], 1.015, 1.028, 0.198, 0.199, M.PLASTIQUE, 0x050506, 0, x > 0); lames(o, -1, [[x - w + 0.012, x + w - 0.012, x + w - 0.012, x - w + 0.012]], 0.742, 0.755, 0.183, 0.184, M.PLASTIQUE, 0x050506, 0, x > 0); }
      parechoc(o, -1, [[0.004, 0.715], [0.030, 0.700], [0.036, 0.560], [0.010, 0.500]], 0.26, M.PLASTIQUE, brut); parechoc(o, -1, [[0.038, 0.720], [0.054, 0.700], [0.050, 0.575], [0.02, 0.535]], 0, M.PLASTIQUE, 0x2b2d31, 0, 0.55);
      oeil(o, 0.70, 0.625, -0.044, 0.045, P.PC_AV);
      plaqueVissee(o, -1, -0.058, 0.640, P.PC_AV);
      parechoc(o, 1, [[0.002, 0.775], [0.016, 0.765], [0.020, 0.600], [0.006, 0.560]], 0.42, M.PLASTIQUE, brut, 0.02); boite(o, 0.70, 0.690, 4.600, 0.16, 0.075, 0.012, M.FEU, 0xa01018, P.PC_AR); plaqueVissee(o, 1, 4.604, 0.590, P.PC_AR);
      // Ailes plates rapportées, marchepied, charnières, feux en saillie.
      const av: Pt[] = [[0.15, 0.700], [0.20, 0.880], [0.32, 0.920], [0.92, 0.920], [1.03, 0.860], [1.20, 0.500]], ar: Pt[] = [[2.93, 0.500], [3.10, 0.860], [3.22, 0.920], [3.60, 0.920], [3.74, 0.860], [3.86, 0.640]];
      elargisseur(o, av, 0.105, 0.060, M.PLASTIQUE, brut, 0.2); elargisseur(o, ar, 0.115, 0.060, M.PLASTIQUE, brut, 0.2); marchepied(o, 1.20, 3.02, 0.44, 0.17, 0.05, M.PLASTIQUE, 0x1b1c1f);
      for (const d of [1.40, 2.27]) for (const y of [0.64, 0.88]) { carene.surFlanc(c.zAv + d, y, p); boite(o, p.x + 0.012, y, d, 0.020, 0.045, 0.11, M.PEINTURE, o.ca.couleur, P.PORTE); }
      boite(o, 0.835, 1.040, 4.375, 0.13, 0.22, 0.06, M.PLASTIQUE, NOIR); boite(o, 0.835, 1.085, 4.403, 0.10, 0.10, 0.012, M.FEU, VIF); boite(o, 0.835, 0.995, 4.403, 0.10, 0.055, 0.012, M.CHROME, 0xd8d4d0); boite(o, 0.835, 0.950, 4.403, 0.10, 0.025, 0.012, M.FEU, 0xa01018);
      for (const y of [0.88, 1.14]) boite(o, 0, y, 4.372, 1.30, 0.045, 0.030, M.PLASTIQUE, NOIR, P.COFFRE);
      secours(o, 0.03, 1.020, 4.378, 0.385, 0.205, false, 0x9aa0a7);
      retro(o, 1.55, 1.200, 0.16, 0.19, 0.10, M.PLASTIQUE, 0x202225, 0.10, 0.03); poignee(o, 2.10, 1.105, 0.16, 0.036, M.PLASTIQUE, NOIR); poignee(o, 2.92, 1.105, 0.16, 0.036, M.PLASTIQUE, NOIR);
      for (const x of [0.52]) { const q = carene.surDessus(c.zAv + 0.30, x, p); boite(o, x, q.y + 0.010, 0.30, 0.05, 0.05, 0.05, M.PLASTIQUE, NOIR, P.CAPOT); }
      o.sortie(0.42, 0.42, 0.028, 0.02);
    },
  },
  mulet: {
    // Petit cube : bandeau de calandre gris à cinq fentes, phares ronds, toit noir, élargisseurs bruts, feux dans le bouclier.
    profil: [[0, 0.690], [0.065, 0.700, 0.01], [0.085, 1.005, 0.02], [0.13, 1.045, 0.03], [0.60, 1.105, 0.3], [1.02, 1.160, 0.02], [1.25, 1.615, 0.03], [1.34, 1.680, 0.05], [1.90, 1.712, 0.4], [3.15, 1.720, 0.3], [3.25, 1.695, 0.03], [3.345, 1.050, 0.03], [3.365, 0.700, 0.01], [3.55, 0.69]],
    ceinture: [[0, 0.690], [0.10, 0.995, 0.02], [0.60, 1.055, 0.2], [1.02, 1.095, 0.1], [3.55, 1.105]],
    vitres: [[1.17, 1.150], [1.37, 1.545], [1.43, 1.580], [3.03, 1.600], [3.08, 1.560], [3.09, 1.220], [3.04, 1.170]],
    montants: [[2.185, 2.185, 0.120, true]], ouvertures: [0.985, 2.135, 2.135], nu: true,
    lunette: { face: [[-0.1, 1.180], [0.55, 1.180], [0.58, 1.210], [0.555, 1.570], [0.53, 1.590], [-0.1, 1.595]] },
    visage: (o) => {
      const { zone, rond } = o, cl = rect(-0.1, 0.22, 0.6, 1.1), gris = 0x36393d;
      zone(-1, { face: [[-0.1, 0.735], [0.70, 0.735], [0.745, 0.765], [0.745, 0.955], [0.70, 0.980], [-0.1, 0.980]], cote: cl }, M.PLASTIQUE, gris);
      rond(-1, 0.500, 0.858, 0.090, 0.090, M.PLASTIQUE, NOIR, 18, cl); rond(-1, 0.500, 0.858, 0.082, 0.082, M.CHROME, 0xc3c9cf, 18, cl); rond(-1, 0.500, 0.858, 0.058, 0.058, M.PHARE, BLANC, 14, cl); rond(-1, 0.660, 0.895, 0.034, 0.034, M.CLIGNO, AMBRE, 12, cl);
      zone(-1, { cote: rect(-0.1, 0.34, 0.05, 0.700) }, M.PLASTIQUE, BRUT); zone(1, { cote: rect(-0.1, 0.36, 0.05, 0.700) }, M.PLASTIQUE, BRUT);
      zone(-1, { cote: [[1.10, 1.640], [3.6, 1.655], [3.6, 1.9], [1.10, 1.9]] }, M.LAQUE, NOIR); zone(1, { face: rect(0.600, 0.608, 0.70, 1.62) }, M.PLASTIQUE, NOIR);
      o.flanc(-1, rect(0.80, 0.87, 0.880, 0.915), M.CLIGNO, AMBRE);
    },
    pieces: (o) => {
      const { c } = o.ca, brut = 0x26282b;
      for (const x of [0, 0.115, 0.230]) { const w = 0.036; lames(o, -1, [[x - w, x + w, x + w, x - w]], 0.780, 0.935, 0.063, 0.075, M.PLASTIQUE, 0x060607, 0, x > 0); for (const y of [0.82, 0.86, 0.90]) lames(o, -1, [[x - w, x + w, x + w, x - w]], y, y + 0.006, 0.061, 0.062, M.PLASTIQUE, 0x2a2c30, 0, x > 0); }
      parechoc(o, -1, [[0.004, 0.705], [0.040, 0.690], [0.048, 0.560], [0.030, 0.470], [0.0, 0.420]], 0.24, M.PLASTIQUE, brut); parechoc(o, -1, [[0.052, 0.660], [0.051, 0.565]], 0, M.PLASTIQUE, 0x060607, 0, 0.36); parechoc(o, -1, [[0.056, 0.545], [0.070, 0.520], [0.040, 0.430]], 0, M.PLASTIQUE, 0x3a3d41, 0, 0.46);
      for (const s of [-1, 1]) o.ca.so.geo(new THREE.CylinderGeometry(0.048, 0.048, 0.02, 14).rotateX(Math.PI / 2), M.CHROME, 0x8b929a, new THREE.Matrix4().makeTranslation(s * 0.585, 0.600, c.zAv - 0.036), P.PC_AV); oeil(o, 0.585, 0.600, -0.050, 0.034, P.PC_AV);
      plaqueVissee(o, -1, -0.076, 0.485, P.PC_AV);
      parechoc(o, 1, [[0.004, 0.715], [0.034, 0.705], [0.040, 0.520], [0.0, 0.460]], 0.40, M.PLASTIQUE, brut, 0.02); for (const [x, w, m, k] of [[0.435, 0.07, M.FEU, 0xa01018], [0.515, 0.08, M.CHROME, 0xdcd8d4], [0.625, 0.13, M.FEU, VIF]] as const) boite(o, x, 0.615, 3.590, w, 0.086, 0.014, m, k, P.PC_AR); plaqueVissee(o, 1, 3.592, 0.605, P.PC_AR, 0.24);
      for (const i of [0, 1]) elargisseur(o, arc(o, i, i ? 0.40 : 0.62, 0.005, 9, i ? 0.62 : 0.40), 0.110, 0.050, M.PLASTIQUE, brut, 0.25); boite(o, o.ca.m.l / 2 - 0.055, 0.345, 1.62, 0.12, 0.07, 1.36, M.PLASTIQUE, 0x1b1c1f);
      secours(o, 0, 0.985, 3.375, 0.335, 0.185, true, 0x24262a);
      retro(o, 1.25, 1.130, 0.15, 0.17, 0.10, M.PLASTIQUE, 0x18191c, 0.07, 0.03); poignee(o, 1.94, 0.985, 0.15, 0.034); o.sortie(-0.40, 0.38, 0.024, 0.02);
    },
  },
  chamois: {
    // La petite anglaise : boîte ronde aux roues d'angle, moustache chromée, gros yeux, joints de tôle apparents.
    profil: [[0, 0.505], [0.040, 0.515, 0.01], [0.055, 0.700, 0.03], [0.11, 0.790, 0.05], [0.35, 0.855, 0.15], [0.80, 0.905, 0.03], [1.09, 1.275, 0.05], [1.28, 1.332, 0.15], [1.70, 1.350, 0.3], [2.30, 1.330, 0.3], [2.57, 1.280, 0.05], [2.88, 0.900, 0.05], [3.02, 0.800, 0.08], [3.09, 0.660, 0.05], [3.13, 0.505, 0.01], [3.18, 0.50]],
    ceinture: [[0, 0.510], [0.11, 0.760, 0.05], [0.40, 0.820, 0.2], [0.80, 0.850, 0.2], [2.60, 0.855, 0.3], [3.18, 0.790]],
    vitres: [[0.945, 0.905], [1.135, 1.195], [1.19, 1.225], [2.42, 1.218], [2.49, 1.185], [2.625, 0.955], [2.61, 0.905], [2.56, 0.885], [1.00, 0.885]],
    montants: [[1.815, 1.815, 0.045, true]], jonc: 0xc9ced4, ouvertures: [0.875, 1.795, 1.795], nu: true, archesPleines: true,
    lunette: { face: [[-0.1, 0.945], [0.44, 0.945], [0.475, 0.975], [0.445, 1.175], [0.41, 1.200], [-0.1, 1.205]] },
    visage: (o) => {
      const { zone, rond, trait } = o, ch = 0xc9ced4, cl = rect(-0.1, 0.30, 0.3, 0.9);
      // Calandre en moustache et phares ronds saillants.
      zone(-1, { face: [[-0.1, 0.505], [0.36, 0.505], [0.425, 0.525], [0.415, 0.580], [0.365, 0.680], [0.29, 0.722], [-0.1, 0.740]] }, M.CHROME, ch); zone(-1, { face: [[-0.1, 0.522], [0.355, 0.522], [0.400, 0.535], [0.392, 0.578], [0.345, 0.670], [0.28, 0.704], [-0.1, 0.721]] }, M.PLASTIQUE, 0x0b0c0e);
      rond(-1, 0.525, 0.665, 0.102, 0.102, M.CHROME, ch, 18, cl); rond(-1, 0.525, 0.665, 0.088, 0.088, M.CHROME, 0x99a2ab, 16, cl); rond(-1, 0.525, 0.665, 0.068, 0.068, M.PHARE, BLANC, 14, cl); rond(-1, 0.525, 0.520, 0.036, 0.036, M.CHROME, ch, 12, cl); rond(-1, 0.525, 0.520, 0.027, 0.027, M.CLIGNO, 0xe8a04c, 10, cl);
      // Feux en goutte, porte de coffre, joints extérieurs des ailes.
      const ar = rect(-0.1, 0.30, 0.3, 0.9);
      zone(1, { face: [[0.545, 0.500], [0.660, 0.500], [0.660, 0.725], [0.62, 0.755], [0.565, 0.740]], cote: ar }, M.CHROME, ch); zone(1, { face: [[0.550, 0.507], [0.655, 0.507], [0.655, 0.668], [0.555, 0.668]], cote: ar }, M.FEU, ROUGE); zone(1, { face: [[0.562, 0.676], [0.650, 0.676], [0.650, 0.720], [0.62, 0.740], [0.575, 0.728]], cote: ar }, M.CLIGNO, AMBRE);
      trait(1, [[-0.1, 0.545], [0.40, 0.545], [0.44, 0.60], [0.44, 0.80], [0.40, 0.855], [-0.1, 0.870]], 0.007, M.PLASTIQUE, NOIR);
      o.flanc(-1, rect(1.06, 2.66, 1.243, 1.45), M.PEINTURE, 0xf2efe6);
      o.flanc(-1, rect(0.88, 2.30, 0.05, 0.190), M.PLASTIQUE, NOIR);
    },
    pieces: (o) => {
      const { so, c, carene } = o.ca, ch = 0xc9ced4, p = V(0, 0, 0);
      for (const [y, b] of [[0.532, 0.385], [0.559, 0.385], [0.586, 0.375], [0.613, 0.362], [0.640, 0.350], [0.667, 0.330], [0.692, 0.285]]) lames(o, -1, [[0, b, b, 0]], y, y + 0.017, 0.022, 0.030, M.PLASTIQUE, 0xd4d8dc);
      parechoc(o, -1, [[0.006, 0.478], [0.036, 0.468], [0.040, 0.430], [0.012, 0.405]], 0.20, M.CHROME, ch); parechoc(o, 1, [[0.006, 0.488], [0.036, 0.478], [0.040, 0.440], [0.012, 0.415]], 0.18, M.CHROME, ch);
      for (const d of [-0.034, 3.214]) pave(o, 0.30, 0.455, d, 0.045, 0.14, 0.04, M.CHROME, ch, d < 1 ? P.PC_AV : P.PC_AR, [0, 0, 0], 0.5);
      plaqueVissee(o, -1, -0.046, 0.350, P.PC_AV, 0.24); plaqueVissee(o, 1, 3.090, 0.650, P.COFFRE, 0.24);
      // Gouttière chromée et joints verticaux à lèvre.
      baguette(o, [[0.89, 0.845], [2.72, 0.845]], 0.016, 0.006, M.CHROME, ch, 0.4);
      for (const [d, y0, y1] of [[0.835, 0.42, 0.80], [2.66, 0.52, 0.80]] as const) for (let i = 0; i < 4; i++) { const y = y0 + ((y1 - y0) * (i + 0.5)) / 4; carene.surFlanc(c.zAv + d, y, p); boite(o, p.x + 0.008, y, d, 0.014, (y1 - y0) / 4 + 0.004, 0.012, M.PEINTURE, fonce(o.ca.couleur, 0.85)); }
      for (const i of [0, 1]) elargisseur(o, arc(o, i, 0.20, 0, 10), 0.020, 0.020, M.CHROME, ch, 0.2);
      retro(o, 0.98, 0.880, 0.09, 0.075, 0.05, M.CHROME, ch, 0.07, 0.05); poignee(o, 1.70, 0.770, 0.11, 0.020, M.CHROME, ch); o.sortie(0.055, 0.215, 0.022, 0.04);
      for (const x of [0.30]) { carene.surDessus(c.zAv + 0.16, x, p); boite(o, x, p.y + 0.006, 0.16, 0.030, 0.012, 0.11, M.CHROME, ch, P.CAPOT, [0.30, 0, 0]); }
      so.geo(new THREE.CylinderGeometry(0.034, 0.034, 0.05, 12).rotateZ(Math.PI / 2), M.CHROME, ch, new THREE.Matrix4().makeTranslation(carene.surFlanc(c.zAv + 2.80, 0.735, p).x + 0.012, 0.735, c.zAv + 2.80));
    },
  },
  atelier: {
    // Grand fourgon allemand : capot court en pente, calandre à trois lames, phares hauts, toit surélevé et portes battantes.
    profil: [[0, 0.600], [0.035, 0.830, 0.04], [0.09, 0.985, 0.05], [0.30, 1.105, 0.10], [0.92, 1.290, 0.06], [1.62, 2.080, 0.12], [1.95, 2.235, 0.3], [2.50, 2.300, 0.4], [5.20, 2.290, 0.3], [5.47, 2.250, 0.05], [5.545, 1.400, 0.1], [5.560, 0.590, 0.02], [5.60, 0.57]],
    ceinture: [[0, 0.620], [0.09, 0.950, 0.06], [0.45, 1.080, 0.2], [0.92, 1.160, 0.3], [5.60, 1.180]],
    vitres: [[1.17, 1.265], [1.66, 1.840], [1.76, 1.900], [2.13, 1.905], [2.17, 1.865], [2.17, 1.225], [2.13, 1.190], [1.36, 1.190]],
    montants: [[1.43, 1.43, 0.018]], ouvertures: [1.06, 2.25, 2.25], nu: true, archesPleines: true,
    lunette: { face: [[0.085, 1.330], [0.70, 1.330], [0.735, 1.365], [0.720, 1.830], [0.69, 1.860], [0.085, 1.865]] },
    visage: (o) => {
      const { zone, trait, rond } = o, brut = 0x2a2c30, cl: Pt[] = [[-0.1, 0.74], [0.22, 0.78], [0.44, 1.02], [0.44, 1.10], [0.22, 1.06], [-0.1, 1.00]], F = rect(0.45, 1.4, 0, 2.4);
      zone(-1, { face: rect(-0.1, 1.1, 0.05, 0.640), cote: rect(-0.1, 0.62, 0.05, 0.640) }, M.PLASTIQUE, brut);
      // Calandre en trapèze plus large en haut, trois lames grises ; phares triangulaires en amande, courts.
      zone(-1, { face: [[-0.1, 0.735], [0.33, 0.740], [0.42, 0.775], [0.525, 0.920], [0.500, 0.960], [-0.1, 0.985]] }, M.PLASTIQUE, 0x101113);
      for (const [y, x] of [[0.790, 0.41], [0.855, 0.455], [0.920, 0.50]]) trait(-1, [[-0.1, y], [x, y]], 0.018, M.PLASTIQUE, 0x5a5f66);
      zone(-1, { face: [[0.590, 0.850], [0.655, 0.775], [0.760, 0.765], [0.880, 0.830], [1.1, 0.930], [1.1, 1.055], [0.85, 1.020], [0.635, 0.930]], cote: cl }, M.CHROME, 0xb9c1c9);
      rond(-1, 0.705, 0.850, 0.062, 0.060, M.CHROME, 0x77808a, 12, cl); rond(-1, 0.705, 0.850, 0.052, 0.050, M.PHARE, BLANC, 12, cl); rond(-1, 0.822, 0.908, 0.043, 0.040, M.PHARE, 0xdfe5ea, 10, cl);
      zone(-1, { face: [[-0.1, 0.400], [0.50, 0.415], [0.57, 0.480], [-0.1, 0.470]] }, M.PLASTIQUE, 0x08090a); zone(-1, { face: [[0.70, 0.430], [0.84, 0.445], [0.84, 0.490], [0.72, 0.480]], cote: rect(-0.1, 0.4, 0.3, 0.6) }, M.PLASTIQUE, 0x101113);
      o.cr.plaque(-1, 0.550, 0.26, 0.056, P.PC_AV);
      const ar = rect(-0.1, 0.16, 0.5, 2.3);
      zone(1, { face: rect(0.860, 1.1, 0.780, 1.200), cote: ar }, M.FEU, 0x8c0f18); zone(1, { face: rect(0.875, 1.1, 1.095, 1.185), cote: ar }, M.FEU, VIF); zone(1, { face: rect(0.875, 1.1, 0.990, 1.080), cote: ar }, M.CLIGNO, AMBRE); zone(1, { face: rect(0.875, 1.1, 0.900, 0.975), cote: ar }, M.CHROME, 0xd8d4d0);
      zone(1, { face: rect(-0.1, 0.005, 0.560, 2.180) }, M.PLASTIQUE, NOIR); zone(1, { face: rect(0.838, 0.846, 0.560, 2.180) }, M.PLASTIQUE, NOIR); zone(1, { face: rect(-0.1, 1.1, 0.05, 0.560), cote: rect(-0.1, 0.62, 0.05, 0.560) }, M.PLASTIQUE, brut);
      zone(1, { face: rect(0.04, 0.10, 0.960, 1.110) }, M.PLASTIQUE, NOIR); for (const y of [0.70, 1.25, 1.95]) zone(1, { face: rect(0.80, 0.875, y, y + 0.045) }, M.PLASTIQUE, 0x8b9199);
      zone(1, { face: rect(-0.1, 0.12, 2.195, 2.225) }, M.FEU, 0x9a1018);
      // Flanc tôlé : porte coulissante, rail, panneaux.
      const joint = (d: number, y0: number, y1: number, e = 0.004) => zone(-1, { cote: [[d - e, y0], [d + e, y0], [d + e, y1], [d - e, y1]], face: F }, M.PLASTIQUE, NOIR), creux = fonce(o.ca.couleur, 0.80);
      joint(2.34, 0.40, 2.08); joint(3.50, 0.40, 2.08); o.flanc(-1, rect(3.52, 4.85, 1.165, 1.200), M.PLASTIQUE, NOIR); o.flanc(-1, rect(2.34, 3.50, 2.070, 2.078), M.PLASTIQUE, NOIR);
      for (const [a, b] of [[3.70, 5.20]] as const) for (const y of [1.930]) zone(-1, { cote: rect(a, b, y, y + 0.010), face: F }, M.PEINTURE, creux);
    },
    pieces: (o) => {
      const brut = 0x2a2c30;
      for (const [a, b] of [[1.40, 2.235], [2.265, 3.485], [3.515, 3.99], [4.82, 5.42]]) baguette(o, [[a, 0.565], [b, 0.565]], 0.150, 0.014, M.PLASTIQUE, brut, 0.6);
      retro(o, 1.30, 1.265, 0.20, 0.33, 0.12, M.PLASTIQUE, 0x202225, 0.09, 0.02); poignee(o, 2.12, 1.035, 0.17, 0.036, M.PLASTIQUE, NOIR); poignee(o, 2.48, 1.035, 0.17, 0.036, M.PLASTIQUE, NOIR);
      for (const [d, x] of [[0.76, 0.42]]) { const q = o.ca.carene.surDessus(o.ca.c.zAv + d, x, V(0, 0, 0)); boite(o, x, q.y + 0.004, d, 0.36, 0.010, 0.10, M.PLASTIQUE, 0x141518, P.CAPOT, [0.29, 0, 0]); }
      for (const d of [2.18, 3.44, 5.30]) { const q = o.ca.carene.surFlanc(o.ca.c.zAv + d, 0.565, V(0, 0, 0)); boite(o, q.x + 0.012, 0.565, d, 0.012, 0.045, 0.045, M.CLIGNO, AMBRE); }
      plaqueVissee(o, 1, 5.566, 0.720, P.COFFRE); boite(o, 0, 0.515, 5.60, 1.30, 0.045, 0.10, M.PLASTIQUE, 0x1b1c1f, P.PC_AR); o.sortie(-0.55, 0.26, 0.028, -0.02);
    },
  },
  baroudeur: {
    // Pick-up de rallye : face haute, grosse calandre noire à barre centrale, bouclier brut à sabot gris, ailes élargies.
    profil: [[0, 0.755], [0.075, 0.765, 0.01], [0.115, 1.075, 0.03], [0.22, 1.150, 0.07], [0.70, 1.205, 0.3], [1.36, 1.262, 0.04], [2.12, 1.745, 0.08], [2.50, 1.822, 0.3], [2.95, 1.840, 0.3], [3.60, 1.800, 0.05], [3.73, 1.265, 0.012], [3.76, 1.245, 0.01], [5.20, 1.245, 0.02], [5.245, 1.220, 0.01], [5.265, 0.690, 0.01], [5.36, 0.68]],
    ceinture: [[0, 0.755], [0.13, 1.06, 0.03], [0.70, 1.145, 0.2], [1.36, 1.185, 0.3], [5.36, 1.200]],
    vitres: [[1.63, 1.225], [2.20, 1.655], [2.42, 1.715], [3.46, 1.700], [3.52, 1.670], [3.55, 1.235]],
    montants: [[2.60, 2.62, 0.045]], ouvertures: [1.47, 2.60, 3.62], nu: true,
    visage: (o) => {
      const { zone, trait } = o, gris = 0x34373c, cl = rect(-0.1, 0.40, 0.7, 1.3);
      // Calandre à six pans, cadre gris, barre centrale à créneaux ; phares en biseau.
      zone(-1, { face: [[-0.1, 0.770], [0.42, 0.770], [0.56, 0.880], [0.525, 1.060], [0.46, 1.112], [-0.1, 1.118]] }, M.PLASTIQUE, gris);
      zone(-1, { face: [[-0.1, 0.800], [0.40, 0.800], [0.515, 0.890], [0.485, 1.045], [0.44, 1.085], [-0.1, 1.090]] }, M.PLASTIQUE, 0x08090a);
      zone(-1, { face: [[0.555, 0.890], [0.72, 0.875], [1.1, 0.895], [1.1, 1.085], [0.80, 1.075], [0.545, 1.040]], cote: cl }, M.LAQUE, 0x14161a);
      zone(-1, { face: [[0.575, 1.012], [0.93, 1.040], [0.93, 1.058], [0.575, 1.030]], cote: rect(-0.1, 0.24, 0.7, 1.3) }, M.PHARE, BLANC); o.rond(-1, 0.735, 0.955, 0.048, 0.044, M.CHROME, 0xa8b0b9, 12, cl); o.rond(-1, 0.735, 0.955, 0.034, 0.031, M.PHARE, BLANC, 10, cl);
      zone(-1, { face: rect(0.60, 0.68, 0.915, 0.990), cote: cl }, M.CHROME, 0x6e7680); zone(-1, { face: rect(0.6, 1.1, 0.915, 1.030), cote: rect(0.30, 0.375, 0.930, 1.000) }, M.CLIGNO, AMBRE);
      zone(-1, { cote: rect(-0.1, 0.44, 0.05, 0.765) }, M.PLASTIQUE, BRUT);
      // Feux en colonne, hayon à poignée noire.
      const ar = rect(-0.1, 0.33, 0.6, 1.3), feu = (a: number, b: number, y0: number, y1: number, m: number, k: number, d = 0.27) => zone(1, { face: rect(a, b, y0, y1), cote: rect(-0.1, d, 0.6, 1.3) }, m, k);
      zone(1, { face: [[0.725, 0.780], [1.1, 0.700], [1.1, 1.170], [0.725, 1.170]], cote: rect(-0.1, 0.125, 0.6, 1.3) }, M.FEU, 0x7a0a12); zone(1, { face: [[0.870, 0.749], [1.1, 0.700], [1.1, 1.170], [0.870, 1.170]], cote: rect(0.125, 0.33, 0.6, 1.3) }, M.FEU, 0x7a0a12);
      feu(0.775, 0.875, 0.905, 0.965, M.FEU, VIF, 0.125); feu(0.775, 0.875, 0.795, 0.895, M.CHROME, 0xc8c4c0, 0.125);
      zone(1, { face: rect(-0.1, 0.085, 1.075, 1.130) }, M.PLASTIQUE, NOIR);
      trait(1, [[-0.1, 0.870], [0.71, 0.870]], 0.006, M.PLASTIQUE, fonce(o.ca.couleur, 0.7));
      zone(1, { cote: rect(-0.1, 0.30, 0.05, 0.690) }, M.PLASTIQUE, BRUT);
    },
    pieces: (o) => {
      const { ca } = o, { c, carene } = ca, gris = 0x8d9298, f = (y: number) => 0.077 + (y - 0.765) * 0.12, L = (a: number, b: number, y0: number, y1: number, e: number, m: number, k: number) => lames(o, -1, [[a, b, b, a]], y0, y1, f(y0) - e, f(y1) - e, m, k);
      L(0, 0.492, 0.890, 0.985, 0.022, M.PLASTIQUE, 0x3b3e43); L(0, 0.492, 0.985, 0.992, 0.012, M.PLASTIQUE, 0x55595f); for (const x of [0.03, 0.145, 0.26, 0.375]) L(x, x + 0.075, 0.912, 0.962, 0.024, M.PLASTIQUE, 0x0a0b0c);
      for (const y of [0.825, 0.855, 1.015, 1.045]) L(0, 0.46, y, y + 0.012, 0.006, M.PLASTIQUE, 0x33363b);
      parechoc(o, -1, [[0.004, 0.765], [0.045, 0.735], [0.060, 0.660], [0.050, 0.560], [0.010, 0.470]], 0.47, M.PLASTIQUE, 0x24262a);
      parechoc(o, -1, [[0.030, 0.505], [0.066, 0.490], [0.050, 0.425], [-0.02, 0.385]], 0, M.ALU, gris, 0, 0.58);
      parechoc(o, -1, [[0.062, 0.605], [0.062, 0.525]], 0, M.PLASTIQUE, 0x050506, 0, 0.42); parechoc(o, -1, [[0.066, 0.640], [0.064, 0.545]], 0, M.PLASTIQUE, 0x08090a, 0.62, 0.86); parechoc(o, -1, [[0.070, 0.605], [0.069, 0.572]], 0, M.PHARE, BLANC, 0.68, 0.78);
      plaqueVissee(o, -1, -0.066, 0.690, P.PC_AV);
      parechoc(o, 1, [[0.004, 0.665], [0.040, 0.655], [0.045, 0.520], [0.0, 0.500]], 0.36, M.PLASTIQUE, 0x1d1f22, 0.34); boite(o, 0, 0.560, 5.300, 0.80, 0.15, 0.06, M.PLASTIQUE, 0x141518, P.PC_AR); plaqueVissee(o, 1, 5.335, 0.575, P.PC_AR);
      for (const i of [0, 1]) elargisseur(o, arc(o, i, i ? 0.55 : 0.60, 0, 8, i ? 0.60 : 0.45), 0.105, 0.050, M.PLASTIQUE, 0x1f2124);
      marchepied(o, 1.43, 3.60, 0.42, 0.17, 0.045, M.PLASTIQUE, 0x1b1c1f);
      retro(o, 1.76, 1.225, 0.21, 0.165, 0.11, M.PLASTIQUE, 0x202226, 0.075, 0.035); poignee(o, 2.42, 1.085, 0.17, 0.034, M.PLASTIQUE, NOIR); poignee(o, 3.42, 1.085, 0.17, 0.034, M.PLASTIQUE, NOIR);
      // Arceau de benne en biais, ouïe d'aile.
      const A = [[3.52, 1.775], [3.64, 1.775], [3.70, 1.70], [4.46, 1.262], [4.46, 1.240], [3.76, 1.240]] as const, xA = [0.055, 0.055, 0.045, 0.02, 0.02, 0.02].map((e, i) => carene.surFlanc(c.zAv + A[i][0], Math.min(A[i][1], 1.20), V(0, 0, 0)).x * (A[i][1] > 1.5 ? 0.80 : 0.965) - e);
      const forme = THREE.ShapeUtils.triangulateShape(A.map(([d, y]) => new THREE.Vector2(d, y)), []), q = (s: number, i: number, e: number, nx: number, ny: number, nz: number) => [s * (xA[i] - e), A[i][1], c.zAv + A[i][0], s * nx, ny, nz, 0, 0, 0];
      for (const s of [-1, 1]) { for (const e of [0, 0.07]) for (const [a, b, d] of forme) ca.so.facette(q(s, a, e, e ? -1 : 1, 0.2, 0), q(s, b, e, e ? -1 : 1, 0.2, 0), q(s, d, e, e ? -1 : 1, 0.2, 0), M.PLASTIQUE, 0x26282c); for (const [a, b] of [[1, 2], [2, 3]]) { ca.so.facette(q(s, a, 0, 0, 0.6, 0.8), q(s, b, 0, 0, 0.6, 0.8), q(s, b, 0.07, 0, 0.6, 0.8), M.PLASTIQUE, 0x26282c); ca.so.facette(q(s, a, 0, 0, 0.6, 0.8), q(s, b, 0.07, 0, 0.6, 0.8), q(s, a, 0.07, 0, 0.6, 0.8), M.PLASTIQUE, 0x26282c); } }
      const xo = carene.surFlanc(c.zAv + 1.40, 1.10, V(0, 0, 0)).x; boite(o, xo, 1.105, 1.405, 0.012, 0.055, 0.13, M.PLASTIQUE, NOIR, 0, [0.55, 0, 0]);
      o.sortie(0.66, 0.42, 0.040, 0.05);
    },
  },
  colosse: {
    // Très large et très haut : bandeau noir qui porte calandre et phares en C, écope de capot, bouclier d'acier, sabot gris.
    profil: [[0, 0.840], [0.080, 0.850, 0.01], [0.105, 1.290, 0.03], [0.20, 1.355, 0.06], [0.80, 1.410, 0.3], [1.55, 1.440, 0.04], [2.28, 1.900, 0.08], [2.65, 1.968, 0.3], [3.10, 1.980, 0.3], [4.00, 1.945, 0.05], [4.13, 1.440, 0.012], [4.16, 1.420, 0.01], [5.72, 1.420, 0.02], [5.765, 1.400, 0.01], [5.785, 0.790, 0.01], [5.90, 0.78]],
    ceinture: [[0, 0.840], [0.12, 1.270, 0.03], [0.80, 1.350, 0.2], [1.55, 1.375, 0.3], [5.90, 1.375]],
    vitres: [[1.80, 1.415], [2.36, 1.815], [2.56, 1.868], [3.84, 1.855], [3.89, 1.830], [3.92, 1.425]],
    montants: [[2.86, 2.88, 0.045]], ouvertures: [1.62, 2.86, 3.98], nu: true,
    visage: (o) => {
      const { zone, trait } = o, cl = rect(-0.1, 0.30, 0.8, 1.4);
      zone(-1, { face: [[-0.1, 0.880], [0.92, 0.900], [0.97, 0.930], [0.97, 1.275], [0.93, 1.292], [-0.1, 1.300]], cote: cl }, M.PLASTIQUE, 0x0b0c0e);
      // Barre centrale crénelée sur nid d'abeille, trois feux de gabarit en haut.
      // Phares : pavé noir cerné d'un C blanc ouvert vers l'intérieur.
      zone(-1, { face: rect(0.905, 0.945, 0.950, 1.265), cote: cl }, M.PHARE, BLANC); zone(-1, { face: rect(0.70, 0.945, 1.242, 1.268), cote: cl }, M.PHARE, BLANC); zone(-1, { face: rect(0.70, 0.945, 0.945, 0.970), cote: cl }, M.PHARE, BLANC);
      for (const y of [0.990, 1.110]) { zone(-1, { face: rect(0.715, 0.885, y, y + 0.105), cote: cl }, M.CHROME, 0x5f666f); zone(-1, { face: rect(0.735, 0.865, y + 0.025, y + 0.080), cote: cl }, M.PHARE, BLANC); }
      zone(-1, { cote: rect(-0.1, 0.46, 0.05, 0.850) }, M.PLASTIQUE, BRUT);
      const ar = rect(-0.1, 0.36, 0.7, 1.5);
      for (const [x, a, b] of [[0.815, -0.1, 0.125], [0.960, 0.125, 0.36]]) { zone(1, { face: rect(x, 1.2, 0.900, 1.300), cote: rect(a, b, 0.7, 1.5) }, M.FEU, 0x7a0a12); zone(1, { face: rect(Math.max(x, 0.845), 1.2, 1.170, 1.275), cote: rect(a, Math.min(b, 0.33), 0.7, 1.5) }, M.FEU, VIF); } zone(1, { face: rect(0.845, 0.955, 1.020, 1.150), cote: rect(-0.1, 0.2, 0.7, 1.5) }, M.CHROME, 0xd2cdc8);
      zone(1, { face: rect(-0.1, 0.800, 0.950, 1.260) }, M.PLASTIQUE, 0x26282c); 
      zone(1, { face: rect(-0.1, 0.11, 1.320, 1.365) }, M.PLASTIQUE, NOIR);
      zone(1, { cote: rect(-0.1, 0.30, 0.05, 0.790) }, M.PLASTIQUE, BRUT);
    },
    pieces: (o) => {
      const { c, carene } = o.ca, f = (y: number) => 0.080 + (y - 0.85) * 0.057, L = (a: number, b: number, y0: number, y1: number, e: number, m: number, k: number) => lames(o, -1, [[a, b, b, a]], y0, y1, f(y0) - e, f(y1) - e, m, k);
      L(0, 0.655, 1.035, 1.165, 0.022, M.PLASTIQUE, 0x3f4247); L(0, 0.655, 1.165, 1.172, 0.012, M.PLASTIQUE, 0x55595f); for (const x of [0.04, 0.19, 0.34, 0.49]) L(x, x + 0.095, 1.070, 1.132, 0.024, M.PLASTIQUE, 0x0a0b0c);
      for (const y of [0.915, 0.955, 0.995, 1.195, 1.230]) L(0, 0.65, y, y + 0.012, 0.006, M.PLASTIQUE, 0x33363b);
      L(0, 0.030, 1.255, 1.275, 0.008, M.CLIGNO, AMBRE); L(0.20, 0.26, 1.255, 1.275, 0.008, M.CLIGNO, AMBRE);
      parechoc(o, -1, [[0.004, 0.850], [0.045, 0.820], [0.060, 0.740], [0.045, 0.620], [0.005, 0.550]], 0.42, M.PLASTIQUE, 0x2c2e32);
      parechoc(o, -1, [[0.045, 0.640], [0.075, 0.620], [0.060, 0.550], [-0.03, 0.500]], 0, M.ALU, 0x8d9298, 0, 0.70);
      parechoc(o, -1, [[0.063, 0.775], [0.063, 0.675]], 0, M.PLASTIQUE, 0x050506, 0, 0.36); parechoc(o, -1, [[0.067, 0.780], [0.064, 0.680]], 0, M.PLASTIQUE, 0x0c0d0f, 0.40, 0.60); parechoc(o, -1, [[0.066, 0.780], [0.064, 0.720]], 0, M.PLASTIQUE, 0x08090a, 0.76, 0.96); parechoc(o, -1, [[0.069, 0.768], [0.068, 0.733]], 0, M.PHARE, BLANC, 0.79, 0.93);
      plaqueVissee(o, -1, -0.070, 0.725, P.PC_AV);
      parechoc(o, 1, [[0.004, 0.775], [0.045, 0.760], [0.050, 0.620], [0.0, 0.590]], 0.42, M.PLASTIQUE, 0x26282c, 0.36); boite(o, 0, 0.665, 5.835, 0.84, 0.17, 0.07, M.PLASTIQUE, 0x1a1b1e, P.PC_AR); plaqueVissee(o, 1, 5.874, 0.680, P.PC_AR);
      for (const i of [0, 1]) { elargisseur(o, arc(o, i, i ? 0.62 : 0.72, 0, 8, i ? 0.72 : 0.50), 0.125, 0.055, M.PLASTIQUE, 0x2a2c30); }
      marchepied(o, 1.62, 4.02, 0.50, 0.17, 0.055, M.PLASTIQUE, 0x1b1c1f);
      retro(o, 1.98, 1.425, 0.22, 0.22, 0.12, M.PEINTURE, o.ca.couleur, 0.095, 0.05); poignee(o, 2.66, 1.255, 0.19, 0.040); poignee(o, 3.78, 1.255, 0.19, 0.040);
      // Écope centrale du capot et ouïes d'aile noires.
      const y = (d: number, x = 0) => carene.surDessus(c.zAv + d, x, V(0, 0, 0)).y;
      pave(o, 0, y(1.05) + 0.012, 1.05, 0.86, 0.060, 0.62, M.PLASTIQUE, 0x17181b, P.CAPOT, [0.03, 0, 0], 0.35, 10); boite(o, 0, y(0.76) + 0.022, 0.745, 0.74, 0.030, 0.02, M.PLASTIQUE, 0x030303, P.CAPOT);
      const xo = carene.surFlanc(c.zAv + 1.52, 1.30, V(0, 0, 0)).x; boite(o, xo, 1.30, 1.52, 0.014, 0.060, 0.22, M.PLASTIQUE, NOIR, 0, [0.5, 0, 0]);
      for (const dx of [0.45]) boite(o, dx, y(3.6, dx) + 0.018, 3.6, 0.10, 0.035, 0.12, M.PLASTIQUE, NOIR);
      o.sortie(0.74, 0.50, 0.062, 0.07);
    },
  },
  massif: {
    // SUV allemand sage : calandre basse à deux joncs reliée aux phares, protections noires, feux en L.
    profil: [[0, 0.640], [0.03, 0.780, 0.03], [0.09, 0.890, 0.05], [0.30, 0.985, 0.12], [0.75, 1.050, 0.3], [1.30, 1.105, 0.04], [2.12, 1.590, 0.10], [2.50, 1.665, 0.3], [2.95, 1.680, 0.3], [3.70, 1.655, 0.3], [4.20, 1.605, 0.05], [4.27, 1.580, 0.02], [4.45, 1.110, 0.05], [4.545, 1.050, 0.03], [4.575, 0.860, 0.03], [4.60, 0.640, 0.03], [4.62, 0.60]],
    ceinture: [[0, 0.660], [0.10, 0.860, 0.06], [0.75, 0.960, 0.3], [1.30, 1.010, 0.3], [3.50, 1.060, 0.4], [4.62, 1.060]],
    vitres: [[1.53, 1.050], [2.19, 1.500], [2.44, 1.555], [3.70, 1.540], [3.92, 1.490], [4.06, 1.230], [4.04, 1.160], [3.95, 1.112]],
    montants: [[2.42, 2.47, 0.042], [3.44, 3.36, 0.045]], jonc: 0xc6ccd2, ouvertures: [1.36, 2.44, 3.46], nu: true,
    lunette: { face: [[-0.1, 1.120], [0.70, 1.120], [0.735, 1.150], [0.63, 1.530], [0.60, 1.550], [-0.1, 1.555]] },
    visage: (o) => {
      const { zone, trait, rond } = o, ch = 0xc6ccd2, cl: Pt[] = [[-0.1, 0.6], [0.28, 0.66], [0.46, 0.80], [0.46, 0.93], [-0.1, 0.93]];
      zone(-1, { face: [[-0.1, 0.715], [0.40, 0.722], [0.48, 0.845], [-0.1, 0.872]] }, M.LAQUE, NOIR);
      zone(-1, { face: [[0.395, 0.710], [0.62, 0.690], [1.1, 0.712], [1.1, 0.905], [0.455, 0.852]], cote: cl }, M.LAQUE, 0x14171b);
      for (const y of [0.725, 0.790, 0.848]) trait(-1, [[-0.1, y], [0.45, y - 0.004]], 0.013, M.CHROME, ch);
      zone(-1, { face: [[0.41, 0.706], [1.1, 0.716], [1.1, 0.736], [0.42, 0.726]], cote: cl }, M.PHARE, BLANC);
      for (const x of [0.555, 0.715]) { zone(-1, { face: rect(x - 0.060, x + 0.060, 0.755, 0.850), cote: cl }, M.CHROME, 0x89929c); zone(-1, { face: rect(x - 0.040, x + 0.040, 0.770, 0.835), cote: cl }, M.PHARE, BLANC); }
      // Prise d'air, ouïes en coin, base noire et antibrouillards.
      zone(-1, { face: rect(-0.1, 1.1, 0.05, 0.345), cote: rect(-0.1, 0.50, 0.05, 0.42) }, M.PLASTIQUE, BRUT); zone(-1, { face: [[-0.1, 0.30], [0.58, 0.30], [0.50, 0.480], [-0.1, 0.490]] }, M.PLASTIQUE, 0x0b0c0e);
      for (const y of [0.36, 0.42]) trait(-1, [[-0.1, y], [0.52, y]], 0.010, M.PLASTIQUE, 0x2a2d31);
      zone(-1, { face: [[0.56, 0.455], [0.78, 0.470], [0.86, 0.560], [0.62, 0.535]], cote: rect(-0.1, 0.3, 0.4, 0.6) }, M.PLASTIQUE, 0x101114);
      zone(-1, { face: rect(0.62, 0.82, 0.345, 0.405), cote: rect(-0.1, 0.3, 0.3, 0.5) }, M.CHROME, 0xb7bec6); rond(-1, 0.70, 0.375, 0.022, 0.022, M.PHARE, BLANC, 8); zone(-1, { cote: rect(0.30, 0.38, 0.800, 0.830), face: rect(0.6, 1.1, 0.7, 0.9) }, M.CLIGNO, AMBRE);
      o.cr.plaque(-1, 0.560, 0.26, 0.056, P.PC_AV);
      // Feux en deux morceaux, le L brillant à l'intérieur ; bouclier noir ourlé de catadioptres.
      const ar: Pt[] = [[-0.1, 0.8], [0.20, 0.84], [0.34, 0.90], [0.34, 1.05], [-0.1, 1.05]];
      zone(1, { face: [[0.40, 0.975], [0.60, 0.850], [1.1, 0.830], [1.1, 1.050], [0.44, 1.050]], cote: ar }, M.FEU, 0x74090f);
      zone(1, { face: [[0.47, 0.985], [0.625, 0.985], [0.625, 1.030], [0.47, 1.030]] }, M.FEU, VIF); zone(1, { face: [[0.66, 0.875], [0.70, 0.870], [0.70, 1.030], [0.66, 1.030]] }, M.FEU, VIF); zone(1, { face: rect(0.70, 1.1, 0.868, 0.905), cote: ar }, M.FEU, VIF); 
      trait(1, [[0.645, 0.62], [0.645, 1.050], [0.70, 1.10]], 0.007, M.PLASTIQUE, NOIR); trait(1, [[-0.1, 0.620], [0.645, 0.620]], 0.007, M.PLASTIQUE, NOIR);
      zone(1, { face: rect(-0.1, 1.1, 0.05, 0.480), cote: rect(-0.1, 0.60, 0.05, 0.480) }, M.PLASTIQUE, BRUT); zone(1, { face: rect(0.52, 0.80, 0.445, 0.470), cote: rect(-0.1, 0.4, 0.4, 0.5) }, M.FEU, 0x9a1018); zone(1, { face: rect(-0.1, 0.42, 0.235, 0.270) }, M.CHROME, 0x9aa1a9);
      o.cr.plaque(1, 0.800, 0.26, 0.056, P.COFFRE);
    },
    pieces: (o) => {
      for (const i of [0, 1]) elargisseur(o, arc(o, i, i ? 0.26 : 0.40, 0, 9, i ? 0.40 : 0.26), 0.058, 0.010, M.PLASTIQUE, 0x1f2124, 0.1); for (const y of [0.240, 0.312]) baguette(o, [[1.36, y], [3.12, y]], 0.076, 0.014, M.PLASTIQUE, 0x1f2124, 0.6);
      o.visiere(4.12, 4.33, -0.004, 0.030, 0.62, M.PEINTURE, o.ca.couleur, 6, 0.05); barresToit(o, 2.45, 4.05, 0xc6ccd2, M.ALU, 0.030, 0.014, 0.060);
      retro(o, 1.72, 1.045, 0.19, 0.14, 0.12, M.PEINTURE, o.ca.couleur, 0.06, 0.04); poignee(o, 2.26, 0.945, 0.19, 0.032); poignee(o, 3.28, 0.955, 0.19, 0.032); o.sortie(0.60, 0.255, 0.030, 0.0, 1.4); baguette(o, [[1.40, 0.364], [3.34, 0.364]], 0.018, 0.006, M.CHROME, 0xc6ccd2, 0.5);
    },
  },
  urus: {
    // Coin italien surélevé : capot plongeant, phares en lame à Y, écopes d'angle à trois lames, hexagones partout, bandeau arrière noir.
    profil: [[0, 0.640], [0.04, 0.740, 0.03], [0.15, 0.830, 0.08], [0.45, 0.935, 0.2], [0.95, 1.025, 0.3], [1.45, 1.080, 0.04], [2.36, 1.560, 0.12], [2.72, 1.645, 0.3], [3.10, 1.660, 0.3], [3.65, 1.610, 0.3], [4.20, 1.490, 0.10], [4.33, 1.450, 0.02], [4.72, 1.185, 0.04], [4.93, 1.130, 0.02], [4.965, 0.950, 0.02], [5.05, 0.760, 0.03], [5.10, 0.60]],
    ceinture: [[0, 0.660], [0.15, 0.805, 0.08], [0.95, 0.955, 0.3], [1.45, 1.005, 0.3], [3.30, 1.090, 0.4], [4.20, 1.150, 0.3], [5.10, 1.090]],
    vitres: [[1.70, 1.058], [2.42, 1.475], [2.68, 1.535], [3.10, 1.540], [3.70, 1.460], [4.10, 1.305], [4.17, 1.245], [4.08, 1.190], [3.10, 1.100]],
    montants: [[2.67, 2.75, 0.036], [3.70, 3.64, 0.026]], ouvertures: [1.52, 2.69, 3.76], nu: true,
    lunette: { face: [[-0.1, 1.215], [0.70, 1.220], [0.735, 1.245], [0.66, 1.420], [0.62, 1.435], [-0.1, 1.440]] },
    visage: (o) => {
      const { zone, trait } = o, noir = 0x0b0c0e, coin = rect(-0.1, 0.36, 0.2, 0.75), cp = o.ca.couleur;
      // Calandre basse en trapèze, V de tôle, écopes d'angle barrées de deux lames peintes, bouche inférieure à croisillons.
      zone(-1, { face: [[-0.1, 0.560], [0.36, 0.585], [0.52, 0.655], [0.47, 0.705], [-0.1, 0.735]] }, M.PLASTIQUE, noir);
      zone(-1, { face: [[0.55, 0.645], [1.1, 0.640], [1.1, 0.330], [0.82, 0.330], [0.63, 0.420]], cote: coin }, M.PLASTIQUE, noir);
      zone(-1, { face: [[-0.1, 0.230], [0.62, 0.230], [0.50, 0.420], [0.40, 0.500], [-0.1, 0.480]] }, M.PLASTIQUE, noir);
      zone(-1, { face: rect(-0.1, 1.1, 0.05, 0.245), cote: rect(-0.1, 0.56, 0.05, 0.245) }, M.PLASTIQUE, BRUT);
      // Phares en lame, Y lumineux couché.
      const cl: Pt[] = [[-0.1, 0.70], [0.36, 0.745], [0.56, 0.855], [0.52, 0.865], [-0.1, 0.86]];
      zone(-1, { face: [[0.47, 0.735], [0.62, 0.725], [1.1, 0.745], [1.1, 0.880], [0.80, 0.858], [0.52, 0.795]], cote: cl }, M.LAQUE, 0x15181c);
      zone(-1, { face: [[0.52, 0.750], [0.90, 0.760], [0.90, 0.786], [0.525, 0.775]] }, M.PHARE, BLANC);  zone(-1, { face: [[0.69, 0.764], [0.735, 0.758], [0.895, 0.838], [0.85, 0.844]], cote: cl }, M.PHARE, BLANC); zone(-1, { cote: rect(0.30, 0.37, 0.795, 0.820), face: rect(0.6, 1.1, 0.7, 0.9) }, M.CLIGNO, AMBRE);
      o.cr.plaque(-1, 0.435, 0.26, 0.056, P.PC_AV);
      // Bandeau noir, Y rouges ; ouïes d'angle, diffuseur gris.
      const ar: Pt[] = [[-0.1, 0.85], [0.22, 0.89], [0.42, 1.00], [0.36, 1.05], [-0.1, 1.08]];
      zone(1, { face: [[-0.1, 0.965], [0.40, 0.955], [1.1, 0.905], [1.1, 1.060], [-0.1, 1.065]], cote: ar }, M.LAQUE, NOIR);
      zone(1, { face: [[0.44, 1.000], [0.70, 0.998], [0.70, 1.024], [0.44, 1.026]], cote: ar }, M.FEU, VIF); zone(1, { face: [[0.69, 1.000], [1.1, 1.018], [1.1, 1.042], [0.69, 1.024]], cote: ar }, M.FEU, VIF); zone(1, { face: [[0.68, 1.012], [0.70, 0.998], [0.92, 0.925], [0.92, 0.950]], cote: ar }, M.FEU, VIF);
      zone(1, { face: [[0.84, 0.560], [0.90, 0.565], [0.96, 0.760], [0.93, 0.790]], cote: rect(-0.1, 0.5, 0.5, 0.85) }, M.PLASTIQUE, noir);
      trait(1, [[-0.1, 0.650], [0.62, 0.650], [0.74, 0.900]], 0.007, M.PLASTIQUE, NOIR);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.520], [0.62, 0.520], [0.50, 0.560], [-0.1, 0.560]], cote: rect(-0.1, 0.72, 0.05, 0.6) }, M.PLASTIQUE, BRUT);
      zone(1, { face: rect(0.58, 0.80, 0.470, 0.492) }, M.FEU, 0xa01018);
      zone(1, { face: [[-0.1, 0.240], [0.46, 0.240], [0.62, 0.440], [0.55, 0.470], [-0.1, 0.470]] }, M.ALU, 0x7c828a); zone(1, { face: rect(-0.1, 0.50, 0.410, 0.450) }, M.PLASTIQUE, noir);
      o.cr.plaque(1, 0.800, 0.26, 0.056, P.COFFRE);
      // Ouïe triangulaire derrière la roue avant.
      o.flanc(-1, [[1.43, 0.780], [1.50, 0.960], [1.36, 0.880]], M.LAQUE, NOIR);
    },
    pieces: (o) => {
      const f = (sens: number, x: number, y: number) => { const z = o.ca.carene.surFace(sens, x, y, V(0, 0, 0)).z; return (sens < 0 ? z - o.ca.c.zAv : o.ca.c.zAr - z) - 0.012; };
      for (const x of [0.10, 0.24, 0.38]) { lames(o, -1, [[x - 0.054, x - 0.046, x + 0.004, x - 0.004]], 0.60, 0.655, f(-1, x, 0.60), f(-1, x, 0.655), M.PLASTIQUE, 0x3a3e44); lames(o, -1, [[x - 0.004, x + 0.004, x - 0.046, x - 0.054]], 0.655, 0.705, f(-1, x, 0.655), f(-1, x, 0.705), M.PLASTIQUE, 0x3a3e44); }
      lames(o, -1, [[0.66, 0.73, 0.43, 0.37]], 0.235, 0.530, f(-1, 0.70, 0.24) - 0.012, f(-1, 0.40, 0.53) - 0.006, M.LAQUE, 0x2c2f34, P.PC_AV); for (const x of [0.12, 0.30]) lames(o, -1, [[x, x + 0.055, x + 0.035, x]], 0.235, 0.335, f(-1, x, 0.24), f(-1, x, 0.33), M.PEINTURE, o.ca.couleur, P.PC_AV);
      for (const x of [0.13, 0.32]) boite(o, x, 0.325, o.ca.m.L - f(1, x, 0.32) - 0.02, 0.018, 0.16, 0.05, M.PLASTIQUE, 0x2c2f34, P.PC_AR);
      parechoc(o, -1, [[0.010, 0.305], [0.014, 0.225]], 0.48, M.PLASTIQUE, 0x141518);
      for (const y of [0.455, 0.545]) parechoc(o, -1, [[0.006, y + 0.013], [0.012, y - 0.011]], 0.30, M.PEINTURE, o.ca.couleur, 0.63, 0, P.PC_AV);
      for (const i of [0, 1]) elargisseur(o, arc(o, i, i ? 0.26 : 0.40, 0, 7, i ? 0.40 : 0.26), 0.058, 0.010, M.PLASTIQUE, 0x1f2124, 0.1); for (const y of [0.245, 0.335]) baguette(o, [[1.50, y], [3.50, y]], 0.094, 0.014, M.PLASTIQUE, 0x1f2124, 0.6);
      o.visiere(4.24, 4.44, 0.000, 0.030, 0.60, M.LAQUE, NOIR, 6, 0.05); o.sortie(0.62, 0.265, 0.050, 0.03); o.sortie(0.755, 0.275, 0.050, 0.02);
      retro(o, 1.90, 1.075, 0.20, 0.115, 0.12, M.LAQUE, NOIR, 0.07, 0.05); poignee(o, 2.52, 0.985, 0.18, 0.030); poignee(o, 3.55, 1.020, 0.18, 0.030);
    },
  },
  tribu: {
    // Monospace au nez court, pare-brise avancé avec petite vitre de custode avant, longue ligne de vitres chromée.
    profil: [[0, 0.620], [0.03, 0.760, 0.03], [0.09, 0.850, 0.05], [0.30, 0.955, 0.12], [0.68, 1.030, 0.3], [1.10, 1.085, 0.04], [2.02, 1.570, 0.10], [2.40, 1.645, 0.3], [2.85, 1.660, 0.3], [3.75, 1.640, 0.3], [4.24, 1.590, 0.05], [4.32, 1.565, 0.02], [4.455, 1.130, 0.05], [4.53, 1.040, 0.03], [4.555, 0.850, 0.03], [4.58, 0.620, 0.03], [4.60, 0.58]],
    ceinture: [[0, 0.640], [0.09, 0.825, 0.06], [0.68, 0.940, 0.3], [1.10, 0.985, 0.3], [4.60, 1.035]],
    vitres: [[1.36, 1.020], [2.08, 1.475], [2.34, 1.535], [3.88, 1.525], [4.10, 1.500], [4.20, 1.380], [4.245, 1.180], [4.19, 1.095], [4.06, 1.062]],
    montants: [[1.72, 1.74, 0.020], [2.36, 2.44, 0.042], [3.36, 3.38, 0.045]], jonc: 0xc6ccd2, ouvertures: [1.26, 2.38, 3.40], nu: true,
    lunette: { face: [[-0.1, 1.110], [0.70, 1.110], [0.73, 1.135], [0.655, 1.520], [0.63, 1.540], [-0.1, 1.545]] },
    visage: (o) => {
      const { zone, trait, rond } = o, ch = 0xc6ccd2, cl: Pt[] = [[-0.1, 0.66], [0.26, 0.70], [0.50, 0.84], [0.50, 0.92], [-0.1, 0.93]];
      zone(-1, { face: [[-0.1, 0.735], [0.39, 0.738], [0.44, 0.835], [-0.1, 0.838]] }, M.LAQUE, NOIR);
      zone(-1, { face: [[0.36, 0.725], [0.62, 0.690], [1.1, 0.716], [1.1, 0.905], [0.42, 0.842]], cote: cl }, M.LAQUE, 0x15181c);
      for (const y of [0.755, 0.812]) trait(-1, [[-0.1, y], [0.43, y]], 0.014, M.CHROME, ch);
      zone(-1, { face: [[0.39, 0.716], [1.1, 0.722], [1.1, 0.743], [0.40, 0.736]], cote: cl }, M.PHARE, BLANC);
      for (const x of [0.575, 0.725]) { rond(-1, x, 0.800, 0.052, 0.045, M.CHROME, 0x8b949e, 12, cl); rond(-1, x, 0.800, 0.036, 0.031, M.PHARE, BLANC, 10, cl); }
      zone(-1, { cote: [[0.33, 0.810], [0.42, 0.835], [0.42, 0.866], [0.33, 0.858]], face: rect(0.6, 1.1, 0.7, 0.9) }, M.CLIGNO, AMBRE);
      zone(-1, { face: [[-0.1, 0.355], [0.58, 0.375], [0.64, 0.500], [-0.1, 0.515]] }, M.PLASTIQUE, 0x0b0c0e); for (const y of [0.405, 0.455]) trait(-1, [[-0.1, y], [0.58, y]], 0.010, M.PLASTIQUE, 0x30343a);
      zone(-1, { face: [[0.70, 0.415], [0.86, 0.425], [0.86, 0.500], [0.72, 0.485]], cote: rect(-0.1, 0.3, 0.3, 0.6) }, M.CHROME, 0x9aa2ab); rond(-1, 0.78, 0.455, 0.022, 0.022, M.PHARE, BLANC, 8, rect(-0.1, 0.3, 0.3, 0.6));
      zone(-1, { face: rect(-0.1, 1.1, 0.05, 0.262), cote: rect(-0.1, 0.52, 0.05, 0.22) }, M.PLASTIQUE, GRIS_NOIR);
      o.cr.plaque(-1, 0.600, 0.26, 0.056, P.PC_AV);
      const ar: Pt[] = [[-0.1, 0.86], [0.24, 0.90], [0.42, 0.98], [0.40, 1.06], [-0.1, 1.06]];
      zone(1, { face: [[0.40, 1.005], [0.56, 0.910], [1.1, 0.890], [1.1, 1.070], [0.44, 1.065]], cote: ar }, M.FEU, 0x86101a);
      zone(1, { face: [[0.48, 0.985], [0.62, 0.985], [0.62, 1.045], [0.45, 1.045]] }, M.FEU, VIF); zone(1, { face: rect(0.69, 1.1, 0.995, 1.045), cote: ar }, M.FEU, VIF); zone(1, { face: [[0.60, 0.925], [1.1, 0.905], [1.1, 0.940], [0.57, 0.950]], cote: ar }, M.CHROME, 0xd9c9c6);
      trait(1, [[0.655, 0.60], [0.655, 1.065], [0.71, 1.11]], 0.007, M.PLASTIQUE, NOIR); trait(1, [[-0.1, 0.600], [0.655, 0.600]], 0.007, M.PLASTIQUE, NOIR);
      zone(1, { face: [[0.58, 0.370], [0.86, 0.390], [0.86, 0.430], [0.64, 0.415]], cote: rect(-0.1, 0.4, 0.3, 0.5) }, M.FEU, 0xa01018); zone(1, { face: rect(-0.1, 1.1, 0.05, 0.275), cote: rect(-0.1, 0.60, 0.05, 0.22) }, M.PLASTIQUE, GRIS_NOIR);
      o.cr.plaque(1, 0.790, 0.26, 0.056, P.COFFRE);

    },
    pieces: (o) => {
      o.visiere(4.18, 4.40, -0.004, 0.028, 0.63, M.PEINTURE, o.ca.couleur, 6, 0.05); barresToit(o, 2.35, 4.05, 0xc6ccd2, M.ALU, 0.030, 0.014, 0.060);
      retro(o, 1.62, 1.010, 0.18, 0.135, 0.12, M.PEINTURE, o.ca.couleur, 0.06, 0.05); poignee(o, 2.20, 0.925, 0.19, 0.032); poignee(o, 3.22, 0.940, 0.19, 0.032); o.sortie(0.62, 0.245, 0.028, 0.01); baguette(o, [[1.28, 0.222], [3.38, 0.222]], 0.014, 0.006, M.CHROME, 0xc6ccd2, 0.5);
    },
  },
  facteur: {
    // Fourgonnette ronde : gros phares en amande, bouclier brut à centre peint, flancs tôlés, rail et portes battantes.
    profil: [[0, 0.560], [0.03, 0.720, 0.04], [0.09, 0.830, 0.06], [0.30, 0.950, 0.14], [0.60, 1.035, 0.2], [0.92, 1.100, 0.05], [1.76, 1.620, 0.16], [2.15, 1.745, 0.3], [2.65, 1.795, 0.4], [3.20, 1.800, 0.4], [4.05, 1.780, 0.3], [4.24, 1.750, 0.05], [4.345, 1.080, 0.08], [4.365, 0.540, 0.02], [4.40, 0.52]],
    ceinture: [[0, 0.580], [0.09, 0.800, 0.06], [0.60, 0.955, 0.3], [0.92, 1.000, 0.3], [4.40, 1.070]],
    vitres: [[1.17, 1.045], [1.72, 1.400], [1.90, 1.500], [2.12, 1.555], [2.32, 1.565], [2.36, 1.530], [2.36, 1.085], [2.32, 1.060]],
    montants: [[1.42, 1.44, 0.016]], ouvertures: [1.10, 2.44, 3.32], nu: true, archesPleines: true,
    lunette: { face: [[0.065, 1.130], [0.62, 1.130], [0.645, 1.155], [0.59, 1.545], [0.56, 1.565], [0.065, 1.570]] },
    visage: (o) => {
      const { zone, trait, rond } = o, brut = 0x26282b, cp = o.ca.couleur, cl: Pt[] = [[-0.1, 0.66], [0.22, 0.70], [0.56, 0.90], [0.58, 0.965], [0.30, 0.935], [-0.1, 0.84]], creux = fonce(cp, 0.72);
      zone(-1, { face: rect(-0.1, 1.1, 0.05, 0.640), cote: [[-0.1, 0.05], [0.60, 0.05], [0.60, 0.640], [0.30, 0.660], [-0.1, 0.660]] }, M.PLASTIQUE, brut);
      zone(-1, { face: [[-0.1, 0.300], [0.52, 0.300], [0.60, 0.380], [0.56, 0.590], [-0.1, 0.610]] }, M.PEINTURE, cp); zone(-1, { face: [[-0.1, 0.355], [0.46, 0.365], [0.48, 0.465], [-0.1, 0.475]] }, M.PLASTIQUE, 0x0b0c0e); trait(-1, [[-0.1, 0.415], [0.46, 0.415]], 0.010, M.PLASTIQUE, 0x33363b);
      // Fente de calandre en aile et phares en amande qui montent sur l'aile.
      zone(-1, { face: [[-0.1, 0.665], [0.10, 0.670], [0.46, 0.755], [0.44, 0.800], [-0.1, 0.815]] }, M.PLASTIQUE, 0x101113); zone(-1, { face: [[-0.1, 0.715], [0.08, 0.720], [0.44, 0.772], [0.44, 0.788], [0.08, 0.745], [-0.1, 0.742]] }, M.CHROME, 0xb9bfc6);
      zone(-1, { face: [[0.46, 0.700], [0.62, 0.665], [1.1, 0.690], [1.1, 0.970], [0.72, 0.900], [0.48, 0.800]], cote: cl }, M.CHROME, 0xc2c9d0);
      zone(-1, { face: [[0.62, 0.800], [1.1, 0.840], [1.1, 0.970], [0.70, 0.895]], cote: cl }, M.LAQUE, 0x1b1e22); rond(-1, 0.625, 0.750, 0.068, 0.065, M.CHROME, 0x8d96a0, 12, cl); rond(-1, 0.625, 0.750, 0.057, 0.054, M.PHARE, BLANC, 10, cl); zone(-1, { face: rect(0.73, 0.82, 0.715, 0.755), cote: cl }, M.CLIGNO, 0xe0913c);
      rond(-1, 0.70, 0.385, 0.045, 0.045, M.PLASTIQUE, 0x0b0c0e, 12, rect(-0.1, 0.4, 0.2, 0.6)); rond(-1, 0.70, 0.385, 0.037, 0.037, M.PHARE, BLANC, 10, rect(-0.1, 0.4, 0.2, 0.6));
      o.cr.plaque(-1, 0.530, 0.26, 0.056, P.PC_AV);
      // Portes battantes, feux étroits en colonne d'angle, bouclier brut.
      const ar = rect(-0.1, 0.20, 0.4, 1.8);
      zone(1, { face: rect(0.735, 1.1, 0.500, 1.640), cote: ar }, M.PLASTIQUE, 0x141518); zone(1, { face: [[0.750, 0.850], [1.1, 0.900], [1.1, 1.330], [0.735, 1.330]], cote: ar }, M.CHROME, 0xd8d3cf);
      zone(1, { face: [[0.750, 1.075], [1.1, 1.075], [1.1, 1.240], [0.750, 1.240]], cote: ar }, M.FEU, ROUGE); zone(1, { face: [[0.750, 0.860], [1.1, 0.905], [1.1, 0.975], [0.750, 0.945]], cote: ar }, M.FEU, 0xa01018); zone(1, { face: rect(0.745, 0.835, 0.515, 0.625), cote: ar }, M.FEU, 0xa01018);
      zone(1, { face: rect(-0.1, 0.0045, 0.500, 1.720) }, M.PLASTIQUE, NOIR); zone(1, { face: rect(-0.1, 1.1, 0.05, 0.500), cote: rect(-0.1, 0.56, 0.05, 0.500) }, M.PLASTIQUE, brut);
      zone(1, { face: rect(-0.1, 0.09, 1.655, 1.690) }, M.FEU, 0x9a1018); zone(1, { face: rect(0.03, 0.19, 0.845, 0.880) }, M.PLASTIQUE, NOIR); for (const y of [0.66, 1.02, 1.42]) zone(1, { face: rect(0.70, 0.745, y, y + 0.03) }, M.PLASTIQUE, 0x8b9199);
      // Rail de porte coulissante, baguette, panneaux emboutis.
      o.flanc(-1, rect(3.34, 4.22, 0.985, 1.025), M.PLASTIQUE, NOIR); zone(-1, { cote: [[3.316, 0.66], [3.324, 0.66], [3.324, 1.62], [3.316, 1.62]], face: rect(0.45, 1.4, 0, 2) }, M.PLASTIQUE, NOIR); for (const [a, b] of [[2.56, 3.22], [3.42, 4.12]] as const) { for (const [y0, y1] of [[1.110, 1.118], [1.540, 1.548]]) o.flanc(-1, rect(a + 0.03, b - 0.03, y0, y1), M.PEINTURE, creux); }
      for (const d of [2.56, 3.22, 3.42, 4.12]) zone(-1, { cote: [[d - 0.004, 1.118], [d + 0.004, 1.118], [d + 0.004, 1.540], [d - 0.004, 1.540]], face: rect(0.45, 1.4, 0, 2) }, M.PEINTURE, creux);
    },
    pieces: (o) => {
      baguette(o, [[1.22, 0.620], [2.40, 0.640]], 0.060, 0.016, M.PLASTIQUE, 0x202225); baguette(o, [[2.47, 0.641], [3.28, 0.655]], 0.060, 0.016, M.PLASTIQUE, 0x202225);
      retro(o, 1.46, 1.060, 0.17, 0.21, 0.12, M.PLASTIQUE, 0x202225, 0.06, 0.03); poignee(o, 2.28, 0.930, 0.18, 0.034, M.PLASTIQUE, NOIR); poignee(o, 2.58, 0.930, 0.18, 0.034, M.PLASTIQUE, NOIR);
      plaqueVissee(o, 1, 4.366, 0.700, P.COFFRE); o.sortie(-0.50, 0.215, 0.024, -0.01);
    },
  },
  fjord: {
    // La brique suédoise : tout est droit, gros boucliers noirs en saillie, calandre à lames barrée en diagonale, feux en colonne.
    profil: [[0, 0.500], [0.165, 0.505, 0.01], [0.215, 0.800, 0.02], [0.60, 0.865, 0.2], [1.10, 0.940, 0.3], [1.47, 0.985, 0.03], [2.03, 1.415, 0.05], [2.35, 1.450, 0.2], [3.00, 1.460, 0.4], [4.10, 1.450, 0.3], [4.36, 1.425, 0.04], [4.645, 0.930, 0.03], [4.690, 0.520, 0.01], [4.79, 0.505]],
    ceinture: [[0, 0.500], [0.20, 0.790, 0.02], [0.60, 0.845, 0.2], [1.47, 0.955, 0.2], [4.79, 0.965]],
    vitres: [[1.70, 0.985], [2.04, 1.340], [2.08, 1.352], [4.33, 1.345], [4.36, 1.330], [4.515, 1.020], [4.500, 0.990], [4.47, 0.982]],
    montants: [[2.475, 2.475, 0.045], [3.275, 3.170, 0.050]], jonc: 0xc9ced4, ouvertures: [1.545, 2.475, 3.32], nu: true, archesPleines: true,
    lunette: { face: [[-0.1, 1.005], [0.61, 1.005], [0.635, 1.03], [0.585, 1.350], [0.565, 1.365], [-0.1, 1.370]] },
    visage: (o) => {
      const { zone, trait, flanc } = o, clair = 0xc9ced4, cf: Pt[] = rect(-0.1, 0.42, 0.4, 0.9);
      // Calandre à lames verticales, cadre chromé, barrette en diagonale ; grands phares carrés et clignotants de coin.
      zone(-1, { face: rect(-0.1, 1.1, 0.545, 0.785), cote: rect(-0.1, 0.345, 0.4, 0.9) }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: rect(-0.1, 0.290, 0.560, 0.790) }, M.CHROME, clair); zone(-1, { face: rect(-0.1, 0.275, 0.575, 0.776) }, M.PLASTIQUE, NOIR);
      zone(-1, { face: rect(0.305, 0.615, 0.565, 0.780), cote: cf }, M.CHROME, clair); zone(-1, { face: rect(0.315, 0.605, 0.575, 0.770), cote: cf }, M.CHROME, 0xaab2ba);
      zone(-1, { face: rect(0.350, 0.570, 0.600, 0.745), cote: cf }, M.CHROME, 0xc6ccd2); o.rond(-1, 0.46, 0.672, 0.072, 0.066, M.PHARE, 0xeef2f5, 10, cf);
      zone(-1, { face: rect(0.625, 1.1, 0.565, 0.780), cote: rect(-0.1, 0.335, 0.5, 0.9) }, M.CHROME, clair); zone(-1, { face: rect(0.635, 1.1, 0.575, 0.770), cote: rect(-0.1, 0.325, 0.5, 0.9) }, M.CHROME, 0xd3d6d6); zone(-1, { face: rect(0.650, 1.1, 0.585, 0.672), cote: rect(-0.1, 0.310, 0.5, 0.9) }, M.CLIGNO, AMBRE);
      zone(-1, { cote: rect(-0.1, 0.52, 0.05, 0.335) }, M.PLASTIQUE, GRIS_NOIR);
      // Feux en colonne : rouge, orange, blanc, rouge ; hayon et sa niche de plaque.
      const ar: Pt[] = rect(-0.1, 0.235, 0.5, 1.0), feu = (y0: number, y1: number, m: number, c: number) => zone(1, { face: rect(0.665, 1.1, y0, y1), cote: ar }, m, c);
      zone(1, { face: rect(0.645, 1.1, 0.555, 0.945), cote: rect(-0.1, 0.245, 0.5, 1.0) }, M.LAQUE, NOIR);
      feu(0.845, 0.935, M.FEU, GRENAT); feu(0.755, 0.838, M.CLIGNO, AMBRE); feu(0.690, 0.748, M.CHROME, 0xe4e2dc); feu(0.565, 0.683, M.FEU, ROUGE);
      trait(1, [[0.632, 0.555], [0.632, 0.985], [0.590, 1.395]], 0.008, M.PLASTIQUE, NOIR);
      zone(1, { face: rect(-0.1, 0.335, 0.690, 0.870) }, M.PEINTURE, fonce(o.ca.couleur, 0.72)); plaque(o, 1, 0.780);
      
      zone(1, { cote: rect(-0.1, 0.62, 0.05, 0.355) }, M.PLASTIQUE, GRIS_NOIR);
      // Baguette chromée d'un bout à l'autre, bas de caisse gris, bavettes.
      flanc(-1, rect(1.24, 3.20, 0.05, 0.285), M.PLASTIQUE, 0x3a3d41);
    },
    pieces: (o) => {
      const clair = 0xc9ced4, g = (x: number, w: number) => [x - w, x + w, x + w, x - w] as const;
      lames(o, -1, Array.from({ length: 10 }, (_, i) => g(0.013 + i * 0.027, 0.005)), 0.578, 0.774, 0.172, 0.206, M.CHROME, 0x6d737b);
      lames(o, -1, [[0.170, 0.205, -0.170, -0.205]], 0.578, 0.774, 0.168, 0.202, M.CHROME, clair, 0, false);
      baguette(o, [[0.36, 0.755], [0.60, 0.792], [1.10, 0.815], [4.62, 0.815]], 0.040, 0.010, M.PLASTIQUE, NOIR); baguette(o, [[0.36, 0.758], [0.60, 0.795], [1.10, 0.818], [4.62, 0.818]], 0.016, 0.014, M.CHROME, clair);
      for (const [s, ret] of [[-1, 0.52], [1, 0.60]] as const) {
        parechoc(o, s, [[0.012, 0.520], [0.030, 0.500], [0.034, 0.445], [0.034, 0.375], [0.020, 0.335]], ret, M.PLASTIQUE, 0x202226);
        parechoc(o, s, [[0.037, 0.452], [0.037, 0.440]], ret - 0.01, M.PLASTIQUE, 0x3b3e44);
      }
      plaqueVissee(o, -1, -0.040, 0.405, P.PC_AV);
      retro(o, 1.76, 0.985, 0.17, 0.105, 0.075, M.PLASTIQUE, NOIR); poignee(o, 2.335, 0.885, 0.13, 0.028, M.CHROME, clair, 0.012); poignee(o, 3.155, 0.885, 0.13, 0.028, M.CHROME, clair, 0.012);
      for (const d of [1.30, 3.98]) boite(o, 0.74, 0.18, d, 0.20, 0.19, 0.008, M.GOMME, 0x17181a, 0, [0.12, 0, 0]);
      boite(o, 0.02, 1.02, 4.625, 0.36, 0.012, 0.014, M.PLASTIQUE, NOIR); o.sortie(-0.52, 0.26, 0.024, -0.02);
    },
  },
};
