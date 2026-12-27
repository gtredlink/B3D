/** Portraits des sportives, supersportives et petites classiques : voir le mode d'emploi en tête d'autoPortraits.ts. */
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { COUPES, optique992 } from "./coupes.ts";
import { BLANC, CHROME, GRENAT, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

const rect = (a0: number, a1: number, b0: number, b1: number): Pt[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
const cercle = (a: number, b: number, r: number, n = 14): Pt[] => Array.from({ length: n }, (_, i) => [a + r * Math.cos((i * 2 * Math.PI) / n), b + r * Math.sin((i * 2 * Math.PI) / n)] as Pt);
const sombre = (coul: number, k: number) => new THREE.Color(coul).multiplyScalar(k).getHex();
/** Bandeau posé sur le dessus (pièces), de l'abscisse x0 à x1 des deux côtés ; d'un seul tenant si x0 = 0. */
function bande(o: Outils, d0: number, d1: number, x0: number, x1: number, dep: number, mat: number, coul: number, biais = 0, n = 6) {
  const { so, c, carene } = o.ca, p = new THREE.Vector3(), S = (x: number, d: number) => { carene.surDessus(c.zAv + d, Math.abs(x), p); return [x, p.y + dep, c.zAv + d, 0, 1, 0, 0, 0, 0]; };
  for (const s of x0 > 0 ? [-1, 1] : [0]) for (let i = 0; i < n; i++) {
    const f = (u: number) => (s ? s * (x0 + (x1 - x0) * u) : -x1 + 2 * x1 * u), a = f(i / n), b = f((i + 1) / n), da = biais * Math.abs(a), db = biais * Math.abs(b);
    const A = S(a, d0 + da), B = S(b, d0 + db), C = S(b, d1 + db), D = S(a, d1 + da);
    so.facette(A, B, C, mat, coul); so.facette(A, C, D, mat, coul);
  }
}
/** Bas de caisse d'un essieu à l'autre. */
const jupe = (o: Outils, d0: number, d1: number, y: number, mat: number = M.LAQUE, coul = GRIS_NOIR) => o.flanc(-1, [[d0, 0.02], [d1, 0.02], [d1, y], [d0, y]], mat, coul);

/** Phare rond dressé au bout de l'aile : verre et cercle inclinés de `t`, aile couleur caisse qui monte sans bosse jusqu'à la hauteur `crete`, `L` plus loin. */
function pharePot(o: Outils, x: number, y: number, d: number, r: number, t: number, L: number, crete: number) {
  const { so, c, couleur } = o.ca;
  for (const s of [-1, 1]) {
    const pose = new THREE.Matrix4().makeTranslation(s * x, y, c.zAv + d).multiply(new THREE.Matrix4().makeRotationY(-s * 0.12)).multiply(new THREE.Matrix4().makeRotationX(t));
    const g = new THREE.CylinderGeometry(1, 1, 1, 20, 6, true), v = g.getAttribute("position"), q = new THREE.Vector3();
    for (let i = 0; i < v.count; i++) { const u = 0.5 - v.getY(i), k = r * 1.08 * Math.sqrt(Math.max(0, 1 - u * u)); q.set(v.getX(i) * k, v.getZ(i) * k, 0).applyMatrix4(pose); const h0 = y + r * 1.08 * Math.cos(t); v.setXYZ(i, q.x, q.y + (h0 - y) - k * Math.cos(t) + (crete - h0) * u * (2 - u), q.z + L * u); }
    g.computeVertexNormals(); so.geo(g, M.PEINTURE, couleur, new THREE.Matrix4());
    const poser = (h: THREE.BufferGeometry, mat: number, coul: number, dz: number) => so.geo(h, mat, coul, pose.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, dz)));
    poser(new THREE.TorusGeometry(r, r * 0.085, 6, 22), M.CHROME, CHROME, 0);
    poser(new THREE.CircleGeometry(r * 0.95, 20).rotateY(Math.PI), M.CHROME, 0x9aa5b2, -0.004); poser(new THREE.CircleGeometry(r * 0.74, 18).rotateY(Math.PI), M.PHARE, 0xdfe6ee, -0.007); poser(new THREE.CircleGeometry(r * 0.26, 12).rotateY(Math.PI), M.CHROME, 0xb8c1cc, -0.010);
  }
}
/** Arête du nez : la tôle avance de `a` sur l'axe à la hauteur `y0`, et la ligne remonte en V de `pente` par mètre vers les phares. */
function areteNez(o: Outils, a: number, y0: number, pente: number, demi: number, haut: number) {
  const { so, c } = o.ca;
  for (let i = 0; i < so.nt * 27; i += 9) {
    const x = so.v[i], y = so.v[i + 1], u = 1 - Math.abs(x) / demi, e = (y - y0 - pente * Math.abs(x)) / haut, w = 1 - Math.abs(e);
    if (so.v[i + 2] > c.zAv + 0.6 || u <= 0 || w <= 0) continue;
    const k = Math.floor(i / 27) * 27, cy = (so.v[k + 1] + so.v[k + 10] + so.v[k + 19]) / 3, cx = Math.abs(so.v[k] + so.v[k + 9] + so.v[k + 18]) / 3;
    const sx = Math.sign(so.v[k] + so.v[k + 9] + so.v[k + 18]), sy = Math.sign(cy - y0 - pente * cx);
    const hy = (a * u * sy) / haut, hx = (a * w * sx) / demi - hy * pente * sx, nz = so.v[i + 5], nx = so.v[i + 3] - hx * nz, ny = so.v[i + 4] - hy * nz, l = Math.hypot(nx, ny, nz) || 1;
    so.v[i + 2] -= a * u * w; so.v[i + 3] = nx / l; so.v[i + 4] = ny / l; so.v[i + 5] = nz / l;
  }
}
/** Projecteur rapporté : bol noir, cercle et verre, face à la route, en avant de la caisse. */
function projecteur(o: Outils, x: number, y: number, d: number, r: number, prof = 0.09) {
  const { so, c } = o.ca;
  for (const s of [-1, 1]) {
    const poser = (g: THREE.BufferGeometry, mat: number, coul: number, dz: number) => so.geo(g, mat, coul, new THREE.Matrix4().makeTranslation(s * x, y, c.zAv + d + dz));
    poser(new THREE.CylinderGeometry(r * 0.6, r, prof, 16).rotateX(Math.PI / 2).rotateY(Math.PI), M.LAQUE, NOIR, prof / 2);
    poser(new THREE.TorusGeometry(r * 0.96, r * 0.07, 5, 18), M.CHROME, CHROME, 0);
    poser(new THREE.CircleGeometry(r * 0.92, 18).rotateY(Math.PI), M.PHARE, 0xe6ebf1, -0.004);
  }
}
/** Pavé droit symétrique ou central (pièces), incliné de `rx` : aileron et ses joues. */
function pave(o: Outils, x: number, y: number, d: number, lx: number, ly: number, lz: number, mat: number, coul: number, rx = 0) {
  const { so, c } = o.ca;
  for (const s of x ? [-1, 1] : [1]) so.geo(new THREE.BoxGeometry(lx, ly, lz), mat, coul, new THREE.Matrix4().makeTranslation(s * x, y, c.zAv + d).multiply(new THREE.Matrix4().makeRotationX(rx)));
}

/** Joue verticale découpée [d, y], des deux côtés. */
function joue(o: Outils, x: number, pts: readonly Pt[], ep: number, mat: number, coul: number) {
  const { so, c } = o.ca, g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([d, y]) => new THREE.Vector2(-d, y))), { depth: ep, bevelEnabled: false }).rotateY(Math.PI / 2);
  for (const s of [-1, 1]) so.geo(g.clone(), mat, coul, new THREE.Matrix4().makeTranslation(s * x - ep / 2, 0, c.zAv));
}

/** Coupé 2+2 compact à moteur à plat : silhouette commune aux deux générations, à l'échelle de la fiche. */
const coupe86 = (kd: number, ky: number): Omit<Portrait, "visage" | "pieces"> => {
  type L = [number, number, number?][];
  const e = (l: L) => l.map(([d, y, r]) => (r === undefined ? [d * kd, y * ky] : [d * kd, y * ky, r]) as L[number]);
  return {
    archesPleines: true, porte: 2.75 * kd,
    profil: e([[0, 0.530], [0.05, 0.590, 0.03], [0.20, 0.660, 0.1], [0.44, 0.740, 0.2], [0.80, 0.800, 0.2], [1.44, 0.865, 0.05], [1.75, 1.030, 0.2], [2.04, 1.185, 0.2], [2.30, 1.268, 0.2], [2.60, 1.29, 0.3], [2.98, 1.245, 0.3], [3.40, 1.120, 0.3], [3.72, 1.005, 0.15], [3.90, 0.955, 0.08], [4.13, 0.950, 0.04], [4.20, 0.820]]),
    ceinture: e([[0, 0.555], [0.22, 0.685, 0.1], [0.50, 0.785, 0.2], [0.84, 0.822, 0.3], [1.30, 0.822, 0.3], [1.90, 0.850, 0.3], [2.60, 0.885, 0.3], [3.05, 0.930, 0.3], [3.45, 0.940, 0.3], [3.90, 0.910, 0.3], [4.12, 0.885, 0.05], [4.20, 0.81]]),
    vitres: e([[1.60, 0.868], [1.88, 1.020], [2.12, 1.135], [2.40, 1.185], [2.70, 1.168], [2.95, 1.100], [3.12, 1.018], [3.05, 0.962], [2.75, 0.905], [2.20, 0.872]]) as unknown as Pt[],
    montants: [[2.72 * kd, 2.66 * kd, 0.045]],
    lunette: { dessus: [[-0.1, 1.40 * kd], [0.50, 1.36 * kd], [0.50, 0.70], [0.42, 0.50], [-0.1, 0.46]] },
  };
};

export const SPORTIVES: Record<string, Portrait> = {
  corsaire: { archesPleines: true,
    // Berlinette galbée : ailes plus hautes que le capot, vitre en goutte d'eau, hanche creusée d'une prise d'air, quatre feux ronds.
    profil: [[0, 0.480], [0.05, 0.545, 0.03], [0.18, 0.615, 0.08], [0.50, 0.705, 0.2], [0.85, 0.800, 0.2], [1.10, 0.880, 0.05], [1.50, 1.030, 0.2], [1.90, 1.145, 0.2], [2.26, 1.19, 0.3], [2.70, 1.135, 0.3], [3.20, 1.030, 0.3], [3.62, 0.962, 0.2], [4.10, 0.950, 0.2], [4.42, 0.905, 0.06], [4.57, 0.780]],
    ceinture: [[0, 0.52], [0.30, 0.68, 0.15], [0.60, 0.765, 0.2], [0.95, 0.795, 0.3], [1.45, 0.762, 0.3], [2.10, 0.800, 0.4], [2.62, 0.845, 0.3], [3.05, 0.905, 0.25], [3.60, 0.930, 0.3], [4.10, 0.900, 0.3], [4.57, 0.76]],
    vitres: [[1.50, 0.782], [1.88, 0.990], [2.05, 1.075], [2.25, 1.098], [2.52, 1.082], [2.75, 1.035], [2.955, 0.968], [2.93, 0.945], [2.57, 0.866], [2.05, 0.812]],
    montants: [[2.565, 2.525, 0.024]], porte: 2.66, sansPoignee: true,
    lunette: { dessus: [[-0.1, 1.84], [0.545, 1.80], [0.50, 1.42], [0.36, 0.86], [-0.1, 0.82]] },
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, caisse = o.ca.couleur;
      // Optique couchée sur l'aile, trait de jour au bord bas, ouïe noire à la pointe.
      const face: Pt[] = [[0.43, 0.45], [0.66, 0.78], [1.1, 0.80], [1.1, 0.45]], cote: Pt[] = [[-0.05, 0.495], [0.10, 0.525], [0.36, 0.632], [0.63, 0.728], [0.52, 0.722], [0.32, 0.688], [0.13, 0.618], [-0.05, 0.555]];
      zone(-1, { face, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face, cote: [[0.02, 0.535], [0.14, 0.560], [0.36, 0.652], [0.42, 0.682], [0.34, 0.678], [0.14, 0.610], [0.02, 0.565]] }, M.PHARE, 0x59616c);
      for (const [d, y] of [[0.115, 0.572], [0.215, 0.612], [0.31, 0.650]] as const) zone(-1, { face, cote: [[d - 0.026, y - 0.016], [d + 0.022, y - 0.004], [d + 0.030, y + 0.020], [d - 0.018, y + 0.008]] }, M.PHARE, BLANC);
      zone(-1, { face, cote: [[-0.05, 0.497], [0.10, 0.527], [0.40, 0.648], [0.40, 0.660], [0.10, 0.541], [-0.05, 0.512]] }, M.PHARE, BLANC);
      zone(-1, { face, cote: [[0.41, 0.654], [0.63, 0.728], [0.52, 0.722], [0.42, 0.702]] }, M.PLASTIQUE, NOIR);
      // Bouche en deux ailes grillagées, conduit central noir, fentes verticales aux coins, lame.
      zone(-1, { face: [[-0.1, 0.165], [0.60, 0.165], [0.745, 0.235], [0.70, 0.290], [0.42, 0.375], [0.24, 0.330], [-0.1, 0.330]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.262]) trait(-1, [[0.28, y], [0.62, y]], 0.006, M.LAQUE, 0x31353c);
      zone(-1, { face: [[0.150, 0.170], [0.290, 0.170], [0.225, 0.250], [0.205, 0.250]] }, M.LAQUE, 0x4a4f57);
      zone(-1, { face: [[0.80, 0.265], [1.1, 0.280], [1.1, 0.420], [0.835, 0.385]], cote: [[0.02, 0.2], [0.30, 0.2], [0.24, 0.45], [0.02, 0.45]] }, M.PLASTIQUE, NOIR);
      zone(-1, { cote: rect(-0.1, 0.62, 0.02, 0.150) }, M.LAQUE, GRIS_NOIR);
      cr.plaque(-1, 0.355, 0.26, 0.052, P.PC_AV);
      // Grande dépression du capot.
      zone(-1, { dessus: [[-0.1, 0.36], [0.20, 0.38], [0.27, 0.50], [0.20, 0.50], [-0.1, 0.455]] }, M.PEINTURE, sombre(caisse, 0.35));
      zone(-1, { dessus: [[0.20, 0.50], [0.27, 0.50], [0.40, 0.98], [0.375, 0.98]] }, M.PEINTURE, sombre(caisse, 0.68));
      // Prise d'air de hanche : gueule noire, aileron couleur caisse au milieu.
      flanc(-1, [[2.77, 0.792], [2.90, 0.858], [3.24, 0.868], [3.17, 0.800], [3.02, 0.715], [2.80, 0.628], [2.86, 0.690], [2.90, 0.755]], M.PLASTIQUE, NOIR);
      flanc(-1, [[2.80, 0.800], [2.93, 0.842], [3.17, 0.850], [3.05, 0.812], [2.92, 0.785]], M.PEINTURE, caisse);
      flanc(-1, [[2.42, 0.603], [2.47, 0.625], [2.56, 0.623], [2.58, 0.592], [2.46, 0.588]], M.LAQUE, 0x24262b);
      flanc(-1, [[2.42, 0.168], [2.95, 0.235], [3.30, 0.17], [3.30, 0.115], [2.62, 0.115]], M.PEINTURE, caisse);
      // Capot moteur : cadre noir autour du verre, joues grillagées.
      zone(1, { dessus: [[-0.1, 1.94], [0.70, 1.88], [0.64, 1.42], [0.42, 0.78], [-0.1, 0.74]] }, M.LAQUE, NOIR);
      // Quatre feux ronds, deux lames noires sous les feux, fente chromée au milieu.
      const fin: Pt[] = rect(-0.1, 0.42, 0.5, 0.95);
      for (const [x, y] of [[0.805, 0.715], [0.630, 0.712]] as const) {
        rond(1, x, y, 0.085, 0.080, M.LAQUE, 0x121317, 16, fin); rond(1, x, y, 0.070, 0.065, M.FEU, VIF, 16, fin); rond(1, x, y, 0.046, 0.043, M.LAQUE, 0x3a090e, 14, fin); rond(1, x, y, 0.020, 0.019, M.CHROME, 0xc8b6b8, 12, fin);
      }
      zone(1, { face: [[0.44, 0.545], [0.72, 0.600], [1.1, 0.700], [1.1, 0.520], [0.86, 0.500]], cote: rect(-0.1, 0.34, 0.3, 0.8) }, M.PLASTIQUE, NOIR);
      zone(1, { face: [[-0.1, 0.690], [0.21, 0.690], [0.24, 0.730], [-0.1, 0.738]] }, M.PLASTIQUE, NOIR); trait(1, [[-0.1, 0.705], [0.19, 0.705]], 0.014, M.CHROME, 0xb9c0c8);
      trait(1, [[-0.1, 0.800], [0.16, 0.800]], 0.014, M.FEU, ROUGE);
      // Diffuseur noir relevé aux ailes, catadioptres.
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.420], [0.72, 0.400], [0.50, 0.310], [-0.1, 0.310]], cote: [[-0.1, 0], [0.50, 0], [0.40, 0.42], [-0.1, 0.42]] }, M.LAQUE, GRIS_NOIR);
      zone(1, { face: [[0.62, 0.372], [0.90, 0.392], [0.90, 0.412], [0.66, 0.394]] }, M.FEU, 0xa3121c);
      for (const x of [0.10, 0.27, 0.62]) zone(1, { face: rect(x - 0.010, x + 0.010, 0.05, 0.27) }, M.LAQUE, 0x3a3f47);
      cr.plaque(1, 0.470, 0.26, 0.056, P.PC_AR);
      // Répétiteur d'aile.
      flanc(-1, [[0.44, 0.470], [0.56, 0.485], [0.56, 0.505], [0.45, 0.492]], M.CLIGNO, 0xe8780e);
    },
    pieces: (o) => {
      // Trois persiennes sur le verre moteur, becquet moulé d'une hanche à l'autre.
      for (const d of [2.98, 3.20, 3.42]) bande(o, d, d + 0.075, 0, 0.36 - (d - 2.98) * 0.18, 0.016, M.LAQUE, NOIR, 0.12, 8);
      o.visiere(4.20, 4.53, 0.018, 0.030, 0.80, M.PEINTURE, o.ca.couleur, 18, 0.16);
      o.sortie(0.43, 0.285, 0.062, 0.05);
    },
  },
  supercar: { archesPleines: true,
    // Coin d'un seul trait du nez au becquet : vitre en flèche, bouches triangulaires, feux en Y au bout de la bande noire.
    profil: [[0, 0.330], [0.05, 0.385, 0.03], [0.22, 0.505, 0.1], [0.50, 0.635, 0.2], [0.80, 0.742, 0.2], [1.02, 0.800, 0.05], [1.35, 0.955, 0.2], [1.75, 1.108, 0.25], [2.25, 1.16, 0.4], [2.72, 1.122, 0.3], [3.25, 1.055, 0.3], [3.75, 0.990, 0.3], [4.30, 0.925, 0.05], [4.48, 0.905]],
    ceinture: [[0, 0.36], [0.25, 0.520, 0.1], [0.55, 0.675, 0.2], [0.93, 0.765, 0.2], [1.20, 0.742, 0.1], [1.40, 0.705, 0.1], [2.45, 0.828, 0.3], [3.10, 0.905, 0.25], [3.60, 0.932, 0.3], [4.48, 0.885]],
    vitres: [[1.13, 0.788], [1.50, 0.955], [1.82, 1.052], [2.20, 1.088], [2.58, 1.072], [2.90, 1.005], [3.13, 0.925], [2.98, 0.904], [2.45, 0.846], [1.42, 0.722], [1.36, 0.722]],
    montants: [[2.50, 2.42, 0.045]], porte: 2.66, sansPoignee: true,
    lunette: { dessus: [[-0.1, 1.66], [0.47, 1.62], [0.40, 0.62], [-0.1, 0.60]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur;
      // Optique en éclat : large dehors, pointe basse dedans, deux Y de lumière.
      const face: Pt[] = [[0.415, 0.475], [0.475, 0.440], [0.77, 0.490], [0.90, 0.565], [0.93, 0.650], [0.80, 0.640]], cote: Pt[] = rect(0, 0.56, 0.3, 0.8);
      zone(-1, { face, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.50, 0.468], [0.76, 0.512], [0.86, 0.572], [0.86, 0.622], [0.79, 0.617]], cote }, M.PHARE, 0x3c424b);
      for (const [x, y] of [[0.585, 0.490], [0.715, 0.530]] as const) { trait(-1, [[x, y - 0.018], [x + 0.045, y + 0.012], [x + 0.020, y + 0.055]], 0.013, M.PHARE, BLANC, cote); trait(-1, [[x + 0.045, y + 0.012], [x + 0.115, y + 0.022]], 0.013, M.PHARE, BLANC, cote); }
      // Bouches : deux triangles grillagés aux coins, fente centrale basse, montants couleur caisse.
      const coin: Pt[] = [[-0.1, 0.1], [0.22, 0.1], [0.30, 0.18], [0.14, 0.40], [-0.1, 0.40]];
      zone(-1, { face: [[0.42, 0.168], [0.80, 0.150], [1.1, 0.160], [1.1, 0.330], [0.84, 0.342], [0.40, 0.262]], cote: coin }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.168], [0.33, 0.168], [0.36, 0.236], [0.29, 0.262], [-0.1, 0.262]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.198, 0.230, 0.262]) trait(-1, [[0.44, y], [0.88, y + 0.012]], 0.005, M.LAQUE, 0x343941, coin);
      for (const y of [0.198, 0.230]) trait(-1, [[-0.1, y], [0.32, y]], 0.005, M.LAQUE, 0x343941);
      zone(-1, { cote: [[-0.1, 0.02], [0.60, 0.02], [0.60, 0.120], [-0.1, 0.132]] }, M.LAQUE, GRIS_NOIR);
      cr.plaque(-1, 0.222, 0.26, 0.050, P.PC_AV);
      // Plis du capot.
      zone(-1, { dessus: [[0.10, 0.06], [0.112, 0.06], [0.63, 1.02], [0.615, 1.02]] }, M.PEINTURE, sombre(caisse, 0.6));
      // Entaille triangulaire au pied de la hanche, prolongée par le pli de bas de caisse.
      flanc(-1, [[2.60, 0.345], [2.70, 0.330], [2.90, 0.245], [2.60, 0.205]], M.PLASTIQUE, NOIR);
      flanc(-1, [[1.36, 0.150], [2.60, 0.205], [2.60, 0.222], [1.36, 0.160]], M.LAQUE, 0x1a1c20);
      flanc(-1, [[2.40, 0.668], [2.62, 0.690], [2.63, 0.725], [2.43, 0.702]], M.PEINTURE, sombre(caisse, 0.55));
      flanc(-1, [[0.44, 0.405], [0.58, 0.430], [0.58, 0.448], [0.46, 0.424]], M.CLIGNO, 0xe8780e);
      // Persiennes du capot moteur.
      zone(1, { dessus: [[-0.1, 1.74], [0.54, 1.70], [0.46, 0.52], [-0.1, 0.50]] }, M.LAQUE, NOIR);
      // Bande noire grillagée d'un feu à l'autre, Y rouges.
      const fin: Pt[] = rect(-0.1, 0.42, 0.4, 0.95);
      zone(1, { face: [[-0.1, 0.640], [0.52, 0.640], [0.70, 0.668], [1.1, 0.700], [1.1, 0.812], [0.50, 0.838], [0.45, 0.760], [-0.1, 0.760]], cote: fin }, M.PLASTIQUE, NOIR);
      for (const y of [0.672, 0.700, 0.728]) trait(1, [[-0.1, y], [0.47, y]], 0.006, M.LAQUE, 0x3a3f47);
      zone(1, { face: [[0.52, 0.752], [0.72, 0.712], [1.1, 0.722], [1.1, 0.800], [0.54, 0.822]], cote: fin }, M.LAQUE, GRENAT);
      zone(1, { face: [[0.54, 0.728], [0.86, 0.722], [0.86, 0.814], [0.54, 0.816]], cote: fin }, M.FEU, 0x3a0a0e);
      for (const x of [0.555, 0.715]) { trait(1, [[x, 0.770], [x + 0.065, 0.770], [x + 0.135, 0.804]], 0.016, M.FEU, VIF, fin); trait(1, [[x + 0.065, 0.770], [x + 0.135, 0.734]], 0.016, M.FEU, VIF, fin); }
      zone(1, { face: [[0.86, 0.735], [1.1, 0.735], [1.1, 0.79], [0.86, 0.79]], cote: rect(0.02, 0.40, 0.6, 0.9) }, M.FEU, ROUGE);
      // Bouclier noir : jupe relevée aux coins, quatre sorties, lames du diffuseur.
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.455], [0.55, 0.430], [0.46, 0.470], [-0.1, 0.470]], cote: [[-0.1, 0], [0.52, 0], [0.42, 0.46], [-0.1, 0.48]] }, M.LAQUE, GRIS_NOIR);
      zone(1, { face: [[0.58, 0.505], [0.86, 0.520], [0.86, 0.538], [0.62, 0.525]] }, M.FEU, 0x9a1018);
      for (const x of [0.16, 0.36]) zone(1, { face: rect(x - 0.012, x + 0.012, 0.05, 0.275) }, M.LAQUE, 0x3a3f47);
      cr.plaque(1, 0.395, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => {
      for (const d of [2.92, 3.14, 3.36, 3.58]) bande(o, d, d + 0.115, 0, 0.45 - (d - 2.92) * 0.09, 0.022, M.PEINTURE, o.ca.couleur, 0.10, 8);
      o.visiere(4.12, 4.33, 0.030, 0.020, 0.74, M.PEINTURE, o.ca.couleur, 14, 0.05);
      o.sortie(0.565, 0.330, 0.047, 0.05, 1.15); o.sortie(0.690, 0.345, 0.047, 0.05, 1.15);
    },
  },
  gransport: { archesPleines: true,
    // Long capot, cabine reculée, hanche tendue : optiques en virgule debout sur l'aile, large bouche, flanc creusé en pli, quatre feux ronds.
    profil: [[0, 0.530], [0.04, 0.575, 0.03], [0.30, 0.755, 0.1], [0.58, 0.842, 0.2], [0.95, 0.893, 0.3], [1.40, 0.908, 0.3], [1.82, 0.925, 0.05], [2.15, 1.085, 0.2], [2.50, 1.235, 0.2], [2.85, 1.28, 0.3], [3.25, 1.235, 0.3], [3.80, 1.115, 0.3], [4.32, 1.010, 0.05], [4.50, 1.012, 0.05], [4.55, 0.900, 0.03], [4.66, 0.640]],
    ceinture: [[0, 0.555], [0.30, 0.735, 0.1], [0.58, 0.820, 0.2], [0.95, 0.865, 0.3], [1.50, 0.862, 0.3], [2.05, 0.875, 0.3], [2.60, 0.905, 0.3], [3.10, 0.955, 0.3], [3.55, 0.985, 0.3], [4.05, 0.985, 0.3], [4.50, 0.970, 0.05], [4.66, 0.64]],
    vitres: [[2.05, 0.892], [2.33, 1.060], [2.55, 1.165], [2.82, 1.213], [3.10, 1.195], [3.35, 1.140], [3.48, 1.095], [3.42, 1.060], [3.10, 0.972], [2.60, 0.918]],
    montants: [[3.10, 3.06, 0.020]], porte: 3.20, sansPoignee: true,
    lunette: { dessus: [[-0.1, 1.36], [0.50, 1.32], [0.46, 0.80], [0.36, 0.40], [-0.1, 0.36]] },
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, caisse = o.ca.couleur;
      // Optique : lame inclinée qui remonte sur l'aile, ouïe noire à son sommet, côté capot.
      const face: Pt[] = [[0.40, 0.50], [0.62, 0.95], [1.1, 0.95], [1.1, 0.50]], cote: Pt[] = [[0.02, 0.575], [0.14, 0.600], [0.40, 0.735], [0.62, 0.825], [0.60, 0.850], [0.38, 0.810], [0.10, 0.665]];
      zone(-1, { face, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face, cote: [[0.09, 0.605], [0.18, 0.632], [0.44, 0.768], [0.42, 0.795], [0.18, 0.690]] }, M.CHROME, 0x767e89);
      for (const [d, y] of [[0.185, 0.660], [0.27, 0.706], [0.355, 0.748]] as const) zone(-1, { face, cote: [[d - 0.030, y - 0.026], [d + 0.022, y - 0.004], [d + 0.034, y + 0.022], [d - 0.018, y + 0.004]] }, M.PHARE, BLANC);
      zone(-1, { face, cote: [[0.05, 0.580], [0.15, 0.604], [0.52, 0.788], [0.52, 0.800], [0.15, 0.618], [0.05, 0.594]] }, M.PHARE, BLANC);
      zone(-1, { face, cote: [[0.46, 0.776], [0.56, 0.808], [0.54, 0.826], [0.46, 0.800]] }, M.CLIGNO, 0xe8780e);
      zone(-1, { dessus: [[0.50, 0.42], [0.545, 0.40], [0.66, 0.72], [0.61, 0.74]] }, M.PLASTIQUE, NOIR);
      // Large bouche grillagée en trapèze, ouïes latérales, lame noire.
      zone(-1, { face: [[-0.1, 0.205], [0.42, 0.205], [0.56, 0.250], [0.66, 0.440], [0.60, 0.462], [0.30, 0.452], [-0.1, 0.450]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[0.55, 0.225], [0.70, 0.255], [0.83, 0.360], [0.82, 0.395], [0.70, 0.440], [0.62, 0.440]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[0.545, 0.235], [0.585, 0.235], [0.675, 0.435], [0.635, 0.448]] }, M.LAQUE, 0x4b5059);
      for (const y of [0.29, 0.37]) trait(-1, [[-0.1, y], [0.54 + (y - 0.25) * 0.4, y]], 0.006, M.LAQUE, 0x363b43);
      zone(-1, { cote: rect(-0.1, 0.55, 0.02, 0.172) }, M.LAQUE, GRIS_NOIR);
      cr.plaque(-1, 0.270, 0.26, 0.052, P.PC_AV);
      flanc(-1, [[0.27, 0.27], [0.36, 0.26], [0.34, 0.44], [0.325, 0.44]], M.PEINTURE, sombre(caisse, 0.35));
      // Flanc : creux profond derrière la roue, bourrelet qui monte vers la hanche.
      flanc(-1, [[1.45, 0.275], [1.92, 0.330], [1.92, 0.560], [1.86, 0.592], [1.66, 0.470]], M.PEINTURE, sombre(caisse, 0.32));
      flanc(-1, [[1.92, 0.330], [2.55, 0.470], [2.30, 0.520], [1.92, 0.560]], M.PEINTURE, sombre(caisse, 0.55));
      flanc(-1, [[3.03, 0.775], [3.13, 0.828], [3.12, 0.765], [3.05, 0.755]], M.PEINTURE, sombre(caisse, 0.30));
      flanc(-1, [[4.10, 0.925], [4.20, 0.985], [4.21, 0.960], [4.16, 0.922]], M.PLASTIQUE, NOIR);
      jupe(o, 1.32, 3.28, 0.205);
      // Quatre feux ronds dans deux creux noirs, face couleur caisse.
      const fin: Pt[] = rect(-0.1, 0.50, 0.5, 1.0);
      zone(1, { face: [[0.40, 0.722], [0.90, 0.712], [1.1, 0.75], [1.1, 0.915], [0.45, 0.915]], cote: fin }, M.PLASTIQUE, NOIR);
      for (const x of [0.760, 0.550]) {
        rond(1, x, 0.812, 0.086, 0.080, M.FEU, VIF, 16, fin); rond(1, x, 0.812, 0.064, 0.059, M.LAQUE, 0x24090d, 16, fin); rond(1, x, 0.812, 0.018, 0.017, M.CHROME, 0xc8b6b8, 10, fin);
      }
      trait(1, [[-0.1, 0.938], [0.18, 0.938]], 0.012, M.FEU, ROUGE);
      // Coins bas noirs autour des sorties, lame centrale couleur caisse, ailettes.
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.505], [0.62, 0.460], [0.50, 0.325], [-0.1, 0.325]], cote: [[-0.1, 0], [0.55, 0], [0.42, 0.50], [-0.1, 0.52]] }, M.LAQUE, GRIS_NOIR);
      zone(1, { face: [[-0.1, 0.255], [0.44, 0.255], [0.48, 0.305], [-0.1, 0.305]] }, M.PEINTURE, caisse);
      for (const x of [0.13, 0.33]) zone(1, { face: rect(x - 0.011, x + 0.011, 0.05, 0.255) }, M.PEINTURE, caisse);
      zone(1, { face: [[0.62, 0.438], [0.90, 0.458], [0.90, 0.476], [0.64, 0.458]] }, M.FEU, 0xa3121c);
      cr.plaque(1, 0.555, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => {
      o.visiere(4.28, 4.60, 0.012, 0.030, 0.80, M.PEINTURE, o.ca.couleur, 18, 0.14);
      for (const x of [0.575, 0.730]) o.sortie(x, 0.350, 0.060, 0.06);
    },
  },
  absolue: { archesPleines: true,
    // Fer à cheval, quatre pavés de lumière, grand C qui encadre la porte, arrière sombre barré d'une ligne rouge.
    profil: [[0, 0.560], [0.03, 0.620, 0.03], [0.22, 0.700, 0.1], [0.55, 0.800, 0.2], [0.95, 0.880, 0.2], [1.22, 0.935, 0.05], [1.62, 1.095, 0.2], [2.00, 1.188, 0.2], [2.35, 1.21, 0.4], [2.90, 1.160, 0.3], [3.40, 1.070, 0.3], [3.90, 0.990, 0.3], [4.45, 0.940, 0.05], [4.60, 0.800]],
    ceinture: [[0, 0.58], [0.25, 0.690, 0.1], [0.60, 0.790, 0.2], [0.97, 0.845, 0.3], [1.45, 0.805, 0.3], [2.10, 0.825, 0.3], [2.75, 0.880, 0.3], [3.25, 0.945, 0.3], [3.70, 0.970, 0.3], [4.20, 0.940, 0.3], [4.60, 0.78]],
    vitres: [[1.52, 0.822], [1.78, 0.985], [2.02, 1.085], [2.32, 1.128], [2.62, 1.105], [2.82, 1.045], [2.94, 0.965], [2.93, 0.915], [2.40, 0.860], [1.90, 0.826]],
    montants: [[2.62, 2.50, 0.060]], porte: 2.66,
    lunette: { dessus: [[0.05, 1.70], [0.40, 1.62], [0.34, 1.00], [0.05, 0.96]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur, NUIT = 0x101827;
      // Deux tons : tout ce qui est au-dessus et en arrière du grand C est bleu nuit.
      // Triangles entiers : la limite est taillée ensuite par l'ellipse, ou cachée sous le jonc chromé.
      const { so, c } = o.ca, moy = (k: number, i: number) => (so.v[k * 27 + i] + so.v[k * 27 + 9 + i] + so.v[k * 27 + 18 + i]) / 3;
      for (let k = 0; k < so.nt; k++) { const d = moy(k, 2) - c.zAv; if (so.m[k] === M.PEINTURE && (d > 2.6 || (d > 1.24 && moy(k, 1) > 0.935))) so.c[k] = NUIT; }
      flanc(-1, [[2.5, 0.16], ...Array.from({ length: 12 }, (_, i) => { const a = -Math.PI / 2 + (i / 11) * 2.35; return [2.55 + 0.67 * Math.cos(a), 0.62 + (a < 0 ? 0.46 : 0.50) * Math.sin(a)] as Pt; }), [2.5, 0.98]], M.PEINTURE, caisse);
      flanc(-1, [[2.38, 0.862], [2.75, 0.900], [2.75, 1.13], [2.38, 1.13]], M.PEINTURE, NUIT);
      // Fer à cheval chromé, grille dedans.
      const arche = (k: number): Pt[] => { const bas = 0.185 - 0.012 * k, r = 0.175 + 0.018 * k; return [[-0.1, bas], [0.100 + 0.014 * k, bas], [0.150 + 0.016 * k, bas + 0.10], [r, 0.42], [r * 0.96, 0.50], [r * 0.78, 0.565 + 0.012 * k], [r * 0.45, 0.600 + 0.015 * k], [-0.1, 0.612 + 0.018 * k]]; };
      zone(-1, { face: arche(1) }, M.CHROME, CHROME); zone(-1, { face: arche(0) }, M.PLASTIQUE, NOIR);
      for (let i = 0; i < 4; i++) trait(-1, [[-0.1, 0.25 + i * 0.09], [0.135, 0.25 + i * 0.09]], 0.006, M.LAQUE, 0x40464f);
      // Optiques : fente horizontale, quatre pavés, enfoncée sous l'arête du capot.
      const fente: Pt[] = [[0.42, 0.560], [0.50, 0.535], [0.90, 0.572], [0.93, 0.640], [0.87, 0.660], [0.47, 0.618]], cote: Pt[] = rect(-0.1, 0.62, 0.4, 0.8);
      zone(-1, { face: fente, cote }, M.LAQUE, NOIR);
      for (let i = 0; i < 4; i++) { const x = 0.500 + i * 0.099, y = 0.552 + i * 0.0115; zone(-1, { face: [[x, y], [x + 0.080, y + 0.009], [x + 0.080, y + 0.062], [x, y + 0.053]], cote }, M.PHARE, 0x5a626d); zone(-1, { face: [[x + 0.008, y + 0.010], [x + 0.072, y + 0.018], [x + 0.072, y + 0.045], [x + 0.008, y + 0.036]], cote }, M.PHARE, BLANC); }
      // Prises d'air longues sous les optiques, baguette d'aluminium, lame sombre.
      zone(-1, { face: [[0.27, 0.295], [0.34, 0.268], [0.93, 0.310], [0.95, 0.395], [0.89, 0.412], [0.31, 0.375]], cote: rect(-0.1, 0.50, 0.1, 0.5) }, M.PLASTIQUE, NOIR);
      trait(-1, [[0.20, 0.236], [0.36, 0.250], [1.1, 0.298]], 0.024, M.CHROME, 0xc3c9d0, rect(-0.1, 0.60, 0.1, 0.5));
      zone(-1, { cote: [[-0.1, 0.02], [0.62, 0.02], [0.62, 0.225], [-0.1, 0.172]] }, M.LAQUE, NUIT);
      flanc(-1, [[0.42, 0.440], [0.56, 0.455], [0.56, 0.475], [0.43, 0.462]], M.CLIGNO, 0xe8780e);
      // Capot moteur : deux baies vitrées cadrées de noir, grille devant l'aileron.
      zone(1, { dessus: [[0.02, 1.78], [0.46, 1.70], [0.38, 0.92], [0.02, 0.88]] }, M.LAQUE, NOIR);
      zone(1, { dessus: [[-0.1, 0.56], [0.40, 0.56], [0.40, 0.36], [-0.1, 0.34]] }, M.PLASTIQUE, NOIR);
      // Dos noir grillagé, ligne rouge continue, blocs rouges aux bouts.
      const fin: Pt[] = rect(-0.1, 0.40, 0.2, 0.95);
      zone(1, { face: [[-0.1, 0.300], [0.80, 0.300], [0.92, 0.380], [0.95, 0.700], [0.88, 0.835], [-0.1, 0.850]], cote: fin }, M.PLASTIQUE, NOIR);
      zone(1, { face: [[-0.1, 0.390], [0.37, 0.390], [0.41, 0.585], [-0.1, 0.585]] }, M.LAQUE, 0x181b21);
      zone(1, { face: [[0.55, 0.672], [0.93, 0.700], [0.93, 0.765], [0.57, 0.752]], cote: fin }, M.FEU, 0xb5141d);
      trait(1, [[-0.1, 0.660], [0.52, 0.660], [0.94, 0.692]], 0.030, M.FEU, VIF, fin);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.330], [-0.1, 0.300]], cote: [[-0.1, 0], [0.55, 0], [0.42, 0.34], [-0.1, 0.34]] }, M.LAQUE, NUIT);
      // Sortie d'échappement trapézoïdale au centre.
      zone(1, { face: [[-0.1, 0.175], [0.20, 0.175], [0.285, 0.300], [-0.1, 0.300]] }, M.CHROME, 0xd6dade);
      zone(1, { face: [[0.022, 0.195], [0.185, 0.195], [0.245, 0.282], [0.022, 0.282]] }, M.LAQUE, 0x0b0c0e);
      cr.plaque(1, 0.485, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => { o.visiere(4.24, 4.60, 0.022, 0.026, 0.84, M.LAQUE, 0x101827, 18, 0.12); },
  },
  tempete: { archesPleines: true,
    // Coin extrême, cabine avancée : nez à deux naseaux, bouches à lames, entaille géante derrière la porte, aileron sur pylônes.
    profil: [[0, 0.340], [0.04, 0.400, 0.03], [0.30, 0.545, 0.1], [0.70, 0.675, 0.2], [1.10, 0.755, 0.2], [1.27, 0.790, 0.05], [1.60, 0.935, 0.2], [2.00, 1.070, 0.25], [2.40, 1.125, 0.3], [2.75, 1.13, 0.3], [3.15, 1.110, 0.3], [3.60, 1.040, 0.3], [4.10, 0.965, 0.3], [4.60, 0.905, 0.05], [4.86, 0.890]],
    ceinture: [[0, 0.37], [0.30, 0.535, 0.1], [0.70, 0.655, 0.2], [1.12, 0.730, 0.2], [1.40, 0.715, 0.1], [1.65, 0.690, 0.2], [2.30, 0.745, 0.3], [2.85, 0.810, 0.2], [3.30, 0.880, 0.3], [3.80, 0.905, 0.3], [4.86, 0.870]],
    vitres: [[1.36, 0.752], [1.70, 0.920], [1.98, 1.010], [2.35, 1.052], [2.72, 1.048], [2.93, 1.000], [3.05, 0.905], [2.90, 0.868], [2.20, 0.762], [1.62, 0.708]],
    montants: [[2.65, 2.60, 0.030]], porte: 2.86, sansPoignee: true,
    lunette: { dessus: [[-0.1, 1.74], [0.36, 1.70], [0.30, 0.66], [-0.1, 0.62]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur;
      // Optiques en flèche, Y de lumière.
      const face: Pt[] = [[0.43, 0.505], [0.50, 0.470], [0.80, 0.500], [0.93, 0.585], [0.95, 0.680], [0.80, 0.640]], cote: Pt[] = rect(0, 0.72, 0.3, 0.8);
      zone(-1, { face, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.52, 0.495], [0.78, 0.522], [0.88, 0.590], [0.88, 0.635], [0.80, 0.620]], cote }, M.PHARE, 0x49505a);
      trait(-1, [[0.58, 0.500], [0.71, 0.545], [0.84, 0.552]], 0.016, M.PHARE, BLANC, cote); trait(-1, [[0.71, 0.545], [0.80, 0.612]], 0.016, M.PHARE, BLANC, cote);
      // Deux naseaux dans le bout du capot.
      zone(-1, { face: [[0.115, 0.462], [0.30, 0.470], [0.36, 0.500], [0.34, 0.518], [0.13, 0.498]] }, M.PLASTIQUE, NOIR);
      // Bouche basse d'un seul tenant, relevée aux coins ; deux joues obliques couleur caisse, lame avancée.
      const coin: Pt[] = [[-0.1, 0.05], [0.34, 0.05], [0.36, 0.20], [0.20, 0.42], [-0.1, 0.42]];
      zone(-1, { face: [[-0.1, 0.135], [0.62, 0.135], [0.80, 0.180], [1.1, 0.260], [1.1, 0.390], [0.80, 0.360], [0.45, 0.285], [-0.1, 0.262]], cote: coin }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[0.40, 0.135], [0.47, 0.135], [0.62, 0.225], [0.86, 0.262], [0.90, 0.295], [0.58, 0.262]], cote: coin }, M.PEINTURE, caisse);
      trait(-1, [[0.55, 0.302], [0.92, 0.338]], 0.014, M.LAQUE, 0x3a3f47, coin);
      zone(-1, { cote: [[-0.1, 0.02], [0.72, 0.02], [0.72, 0.135], [-0.1, 0.125]] }, M.LAQUE, GRIS_NOIR);
      flanc(-1, [[0.58, 0.120], [0.73, 0.120], [0.68, 0.370], [0.56, 0.250]], M.PLASTIQUE, NOIR);
      cr.plaque(-1, 0.190, 0.26, 0.048, P.PC_AV);
      flanc(-1, [[0.58, 0.425], [0.74, 0.448], [0.74, 0.466], [0.60, 0.446]], M.CLIGNO, 0xe8780e);
      // Plis du capot, persiennes d'aile.
      zone(-1, { dessus: [[0.16, 0.10], [0.172, 0.10], [0.66, 1.16], [0.645, 1.16]] }, M.PEINTURE, sombre(caisse, 0.6));
      for (const d of [0.94, 1.03, 1.12]) zone(-1, { dessus: [[0.68, d], [0.86, d + 0.03], [0.86, d + 0.065], [0.68, d + 0.035]] }, M.PLASTIQUE, NOIR);
      // Entaille géante : de l'épaule au bas de caisse, puis l'ouïe devant la roue.
      flanc(-1, [[2.80, 0.755], [2.98, 0.745], [3.10, 0.600], [2.96, 0.420], [2.68, 0.285]], M.PLASTIQUE, NOIR);
      flanc(-1, [[2.80, 0.755], [2.88, 0.700], [2.86, 0.480], [2.68, 0.285]], M.PEINTURE, sombre(caisse, 0.38));
      flanc(-1, [[3.10, 0.600], [3.44, 0.590], [3.34, 0.345], [3.20, 0.460]], M.PLASTIQUE, NOIR);
      flanc(-1, [[3.10, 0.590], [3.42, 0.590], [3.20, 0.505], [2.98, 0.330], [2.68, 0.285], [2.94, 0.420]], M.PEINTURE, caisse);
      flanc(-1, [[1.46, 0.215], [2.68, 0.270], [2.68, 0.288], [1.46, 0.232]], M.LAQUE, 0x1a1c20);
      flanc(-1, [[2.52, 0.690], [2.68, 0.712], [2.66, 0.680], [2.50, 0.662]], M.PEINTURE, sombre(caisse, 0.5));
      // Capot moteur ajouré en Y.
      zone(1, { dessus: [[-0.1, 1.80], [0.44, 1.76], [0.62, 0.95], [0.56, 0.42], [-0.1, 0.42]] }, M.LAQUE, NOIR);
      // Poupe noire : feux en Y dans deux fentes, grille, sorties hautes au centre, diffuseur à lames.
      const fin: Pt[] = rect(-0.1, 0.46, 0.05, 0.95);
      zone(1, { face: [[-0.1, 0.470], [0.40, 0.470], [0.74, 0.560], [1.1, 0.640], [1.1, 0.835], [0.40, 0.830], [-0.1, 0.795]], cote: fin }, M.PLASTIQUE, NOIR);
      zone(1, { face: [[0.40, 0.735], [1.1, 0.755], [1.1, 0.822], [0.42, 0.812]], cote: fin }, M.LAQUE, GRENAT);
      zone(1, { face: [[0.445, 0.735], [0.84, 0.735], [0.84, 0.812], [0.445, 0.808]], cote: fin }, M.FEU, 0x3a0a0e);
      for (const x of [0.46, 0.60, 0.74]) { trait(1, [[x, 0.770], [x + 0.05, 0.772], [x + 0.11, 0.802]], 0.016, M.FEU, VIF, fin); trait(1, [[x + 0.05, 0.772], [x + 0.11, 0.744]], 0.016, M.FEU, VIF, fin); }
      zone(1, { face: [[0.84, 0.765], [1.1, 0.765], [1.1, 0.810], [0.84, 0.808]], cote: rect(0.02, 0.44, 0.6, 0.9) }, M.FEU, ROUGE);
      for (const y of [0.57]) trait(1, [[-0.1, y], [0.44, y]], 0.008, M.LAQUE, 0x3b4048);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.400], [0.62, 0.300], [-0.1, 0.320]], cote: [[-0.1, 0], [0.60, 0], [0.46, 0.40], [-0.1, 0.42]] }, M.LAQUE, GRIS_NOIR);
      for (const x of [0.22, 0.56]) zone(1, { face: rect(x - 0.012, x + 0.012, 0.05, 0.30) }, M.LAQUE, 0x4a5059);
      cr.plaque(1, 0.395, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => {
      const { couleur } = o.ca;
      // Persiennes en chevron, aileron sur deux pylônes, bouts libres.
      for (const d of [3.20, 3.44, 3.68, 3.92]) bande(o, d, d + 0.12, 0.05, 0.38 + (d - 3.2) * 0.14, 0.020, M.PEINTURE, couleur, 0.22, 5);
      o.aile(4.46, 4.80, 1.115, 0.86, 0.024, M.LAQUE, NOIR, [0.36], 1, 0.012);
      o.visiere(4.62, 4.84, 0.018, 0.022, 0.78, M.PEINTURE, couleur, 12, 0.05);
      o.sortie(0.17, 0.640, 0.062, 0.03);
    },
  },
  stingray: { archesPleines: true,
    // Moteur central à l'américaine : nez en V, phares en lame, boomerang noir derrière la porte, feux doubles en crochet, aileron noir.
    profil: [[0, 0.480], [0.05, 0.540, 0.03], [0.25, 0.625, 0.1], [0.60, 0.735, 0.2], [0.95, 0.815, 0.2], [1.22, 0.880, 0.05], [1.60, 1.060, 0.2], [1.95, 1.195, 0.2], [2.25, 1.24, 0.3], [2.65, 1.215, 0.3], [3.15, 1.130, 0.3], [3.70, 1.045, 0.3], [4.15, 1.000, 0.2], [4.38, 0.985, 0.04], [4.50, 0.800]],
    ceinture: [[0, 0.51], [0.28, 0.645, 0.1], [0.62, 0.765, 0.2], [0.93, 0.805, 0.3], [1.30, 0.770, 0.3], [1.70, 0.770, 0.3], [2.40, 0.845, 0.3], [2.95, 0.945, 0.2], [3.40, 0.985, 0.3], [3.90, 0.975, 0.3], [4.38, 0.945, 0.05], [4.50, 0.78]],
    vitres: [[1.42, 0.798], [1.72, 0.985], [1.98, 1.095], [2.24, 1.135], [2.55, 1.118], [2.82, 1.060], [2.98, 0.992], [2.90, 0.955], [2.40, 0.866], [1.75, 0.792]],
    montants: [[2.52, 2.44, 0.050]], porte: 2.60, sansPoignee: true,
    lunette: { dessus: [[-0.1, 1.78], [0.50, 1.72], [0.44, 1.10], [0.28, 0.84], [-0.1, 0.80]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur;
      // Optique : lame étroite dedans, large et relevée dehors, trait de jour au bord haut.
      const face: Pt[] = [[0.40, 0.548], [0.46, 0.530], [0.80, 0.610], [0.95, 0.690], [0.95, 0.775], [0.80, 0.735]], cote: Pt[] = rect(0, 0.66, 0.4, 0.9);
      zone(-1, { face, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.50, 0.548], [0.78, 0.615], [0.90, 0.690], [0.90, 0.735], [0.80, 0.712]], cote }, M.PHARE, 0x555d68);
      trait(-1, [[0.43, 0.552], [0.80, 0.722], [0.94, 0.758]], 0.018, M.PHARE, BLANC, cote);
      for (const [x, y] of [[0.68, 0.618], [0.79, 0.660]] as const) zone(-1, { face: [[x - 0.035, y - 0.020], [x + 0.030, y - 0.006], [x + 0.036, y + 0.024], [x - 0.022, y + 0.010]], cote }, M.PHARE, BLANC);
      // Bouche en trapèze large et deux grandes prises rectangulaires, séparées par des lames obliques.
      const coin: Pt[] = [[-0.1, 0.05], [0.34, 0.05], [0.26, 0.46], [-0.1, 0.46]];
      zone(-1, { face: [[-0.1, 0.200], [0.40, 0.200], [0.55, 0.325], [0.50, 0.345], [-0.1, 0.330]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[0.56, 0.205], [0.84, 0.215], [0.93, 0.250], [0.93, 0.410], [0.70, 0.385], [0.55, 0.352], [0.60, 0.320]], cote: coin }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.330], [0.50, 0.345], [0.93, 0.410], [0.93, 0.428], [0.50, 0.366], [-0.1, 0.348]], cote: coin }, M.LAQUE, NOIR);
      trait(-1, [[0.62, 0.29], [0.90, 0.31]], 0.006, M.LAQUE, 0x3b4048, coin);
      zone(-1, { cote: [[-0.1, 0.02], [0.60, 0.02], [0.60, 0.160], [-0.1, 0.140]] }, M.LAQUE, GRIS_NOIR);
      // Arête du nez en V, d'un phare à l'autre : la tôle est avancée dans `pieces`.
      trait(-1, [[-0.1, 0.470], [0.0, 0.470], [0.44, 0.536]], 0.007, M.PEINTURE, sombre(caisse, 0.6));
      cr.plaque(-1, 0.265, 0.26, 0.050, P.PC_AV);
      flanc(-1, [[0.42, 0.500], [0.54, 0.518], [0.54, 0.538], [0.44, 0.522]], M.CLIGNO, 0xe8780e);
      // Nervures du capot en V, léger creux entre elles.
      zone(-1, { dessus: [[0.14, 0.10], [0.155, 0.10], [0.50, 1.16], [0.48, 1.16]] }, M.PEINTURE, sombre(caisse, 0.6));
      zone(-1, { dessus: [[0.32, 0.62], [0.52, 0.84], [0.52, 0.88], [0.33, 0.70]] }, M.PEINTURE, sombre(caisse, 0.5));
      // Boomerang : branche haute le long de la porte, bouche haute devant la roue, retour vers le bas.
      flanc(-1, [[2.30, 0.795], [2.44, 0.775], [2.86, 0.665], [2.98, 0.700], [2.90, 0.770], [2.60, 0.830]], M.LAQUE, NOIR);
      flanc(-1, [[2.70, 0.720], [2.98, 0.700], [3.16, 0.500], [3.12, 0.440], [2.98, 0.480]], M.LAQUE, NOIR);
      flanc(-1, [[2.72, 0.745], [2.90, 0.752], [3.08, 0.690], [3.18, 0.520], [3.10, 0.480], [2.96, 0.585]], M.PLASTIQUE, NOIR);
      flanc(-1, [[3.12, 0.440], [2.98, 0.480], [2.62, 0.300], [2.60, 0.270]], M.PEINTURE, sombre(caisse, 0.5));
      jupe(o, 1.30, 3.24, 0.165);
      // Lunette moteur cadrée de noir.
      zone(1, { dessus: [[-0.1, 1.86], [0.60, 1.78], [0.53, 1.08], [0.33, 0.76], [-0.1, 0.72]] }, M.LAQUE, NOIR);
      // Feux : deux crochets rouges par côté dans un cadre noir anguleux, prises d'air dessous.
      const fin: Pt[] = rect(-0.1, 0.42, 0.4, 1.0);
      zone(1, { face: [[0.38, 0.770], [0.50, 0.725], [0.86, 0.715], [1.1, 0.745], [1.1, 0.860], [0.86, 0.850], [0.44, 0.845]], cote: fin }, M.LAQUE, NOIR);
      for (const [x, l] of [[0.46, 0.17], [0.67, 0.21]] as const) {
        zone(1, { face: [[x, 0.765], [x + 0.03, 0.742], [x + l, 0.738], [x + l, 0.832], [x + 0.02, 0.828]], cote: fin }, M.FEU, GRENAT);
        trait(1, [[x + 0.015, 0.818], [x + l - 0.012, 0.820], [x + l - 0.012, 0.752], [x + 0.055, 0.754]], 0.018, M.FEU, VIF, fin);
      }
      zone(1, { face: [[0.50, 0.565], [0.86, 0.580], [1.1, 0.600], [1.1, 0.680], [0.86, 0.665], [0.54, 0.650]], cote: rect(-0.1, 0.30, 0.4, 0.8) }, M.PLASTIQUE, NOIR);
      trait(1, [[-0.1, 0.790], [0.30, 0.790]], 0.012, M.PEINTURE, sombre(caisse, 0.45));
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.480], [0.84, 0.430], [0.55, 0.470], [-0.1, 0.455]], cote: [[-0.1, 0], [0.50, 0], [0.36, 0.48], [-0.1, 0.50]] }, M.LAQUE, GRIS_NOIR);
      zone(1, { face: [[-0.1, 0.20], [0.29, 0.20], [0.25, 0.330], [-0.1, 0.330]] }, M.PLASTIQUE, NOIR);
      for (const x of [0.36, 0.52, 0.68]) zone(1, { face: rect(x - 0.012, x + 0.012, 0.05, 0.26) }, M.LAQUE, 0x4a5059);
      zone(1, { face: [[0.62, 0.395], [0.88, 0.405], [0.88, 0.422], [0.64, 0.412]] }, M.FEU, 0xa3121c);
      cr.plaque(1, 0.665, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => {
      areteNez(o, 0.075, 0.470, 0.15, 0.62, 0.115);
      for (const d of [2.92, 3.12, 3.32]) bande(o, d, d + 0.05, 0.02, 0.32, 0.012, M.LAQUE, NOIR, 0.10, 3);
      o.aile(4.18, 4.46, 1.075, 0.88, 0.022, M.LAQUE, NOIR, [0.42], 0.96, 0.004);
      for (const x of [0.075, 0.185]) o.sortie(x, 0.265, 0.050, 0.05);
    },
  },
  sterling: { archesPleines: true,
    // Grand tourisme ramassé : bouche-ventouse noire très basse, petites optiques en amande, ouïe d'aile en flèche, filet rouge ondulé d'une aile à l'autre.
    profil: [[0, 0.560], [0.04, 0.625, 0.03], [0.25, 0.745, 0.1], [0.60, 0.875, 0.2], [1.00, 0.950, 0.2], [1.46, 0.985, 0.05], [1.85, 1.140, 0.2], [2.20, 1.250, 0.2], [2.50, 1.27, 0.3], [2.90, 1.230, 0.3], [3.40, 1.095, 0.3], [3.90, 0.995, 0.3], [4.25, 0.965, 0.1], [4.44, 0.975, 0.04], [4.50, 0.780]],
    ceinture: [[0, 0.59], [0.28, 0.725, 0.1], [0.62, 0.820, 0.2], [1.00, 0.880, 0.3], [1.55, 0.878, 0.3], [2.10, 0.875, 0.3], [2.70, 0.900, 0.3], [3.15, 0.955, 0.3], [3.60, 0.965, 0.3], [4.10, 0.935, 0.3], [4.44, 0.920, 0.05], [4.50, 0.77]],
    vitres: [[1.72, 0.895], [2.00, 1.030], [2.25, 1.130], [2.52, 1.165], [2.80, 1.148], [3.08, 1.090], [3.30, 1.010], [3.18, 0.985], [2.80, 0.922], [2.20, 0.894]],
    montants: [[2.92, 2.98, 0.022]], porte: 2.98,
    lunette: { dessus: [[-0.1, 1.38], [0.50, 1.34], [0.52, 0.84], [0.40, 0.56], [-0.1, 0.50]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur;
      // Amande sombre, deux projecteurs, petit trait de jour en crochet.
      const cote: Pt[] = rect(0, 0.60, 0.5, 0.95), amande: Pt[] = [[0.50, 0.672], [0.58, 0.640], [0.76, 0.655], [0.89, 0.705], [0.90, 0.745], [0.82, 0.768], [0.66, 0.745], [0.54, 0.708]];
      zone(-1, { face: amande, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.56, 0.672], [0.62, 0.655], [0.76, 0.670], [0.86, 0.712], [0.84, 0.745], [0.67, 0.728]], cote }, M.PHARE, 0x4e5661);
      for (const [x, y] of [[0.655, 0.694], [0.765, 0.710]] as const) zone(-1, { face: cercle(x, y, 0.028, 10), cote }, M.PHARE, BLANC);
      trait(-1, [[0.55, 0.678], [0.62, 0.652], [0.76, 0.666], [0.87, 0.712]], 0.012, M.PHARE, BLANC, cote);
      // La grande bouche : bord supérieur haut au centre, s'évase vers le bas, cernée d'une moulure gris foncé ; nid d'abeille.
      const coin: Pt[] = [[-0.1, 0.05], [0.44, 0.05], [0.10, 0.52], [-0.1, 0.52]];
      zone(-1, { face: [[-0.1, 0.140], [0.86, 0.140], [0.93, 0.190], [0.74, 0.355], [0.60, 0.470], [0.50, 0.490], [-0.1, 0.490]], cote: coin }, M.LAQUE, 0x2a2d32);
      zone(-1, { face: [[-0.1, 0.165], [0.76, 0.165], [0.82, 0.195], [0.68, 0.325], [0.565, 0.440], [0.48, 0.462], [-0.1, 0.462]], cote: coin }, M.PLASTIQUE, NOIR);
      for (const y of [0.25, 0.36]) trait(-1, [[-0.1, y], [0.76 - (y - 0.19) * 0.95, y]], 0.006, M.LAQUE, 0x343941, coin);
      zone(-1, { cote: [[-0.1, 0.02], [0.52, 0.02], [0.52, 0.165], [-0.1, 0.155]] }, M.LAQUE, NOIR);
      cr.plaque(-1, 0.300, 0.26, 0.052, P.PC_AV);
      flanc(-1, [[0.34, 0.520], [0.44, 0.535], [0.44, 0.555], [0.35, 0.542]], M.CLIGNO, 0xe8780e);
      // Lignes du grand capot-coquille.
      zone(-1, { dessus: [[0.30, 0.34], [0.312, 0.34], [0.60, 1.42], [0.585, 1.42]] }, M.PEINTURE, sombre(caisse, 0.65));
      // Ouïe d'aile en flèche, son pli qui file dans la porte.
      flanc(-1, [[1.28, 0.655], [1.44, 0.700], [1.62, 0.712], [1.60, 0.520], [1.42, 0.560]], M.PLASTIQUE, NOIR);
      flanc(-1, [[1.36, 0.640], [1.60, 0.655], [1.60, 0.625], [1.42, 0.600]], M.LAQUE, 0x3a3f47);
      flanc(-1, [[1.60, 0.500], [2.40, 0.590], [2.10, 0.500], [1.60, 0.470]], M.PEINTURE, sombre(caisse, 0.62));
      flanc(-1, [[1.24, 0.02], [3.26, 0.02], [3.20, 0.220], [2.60, 0.300], [1.60, 0.225], [1.26, 0.170]], M.LAQUE, GRIS_NOIR);
      zone(1, { dessus: [[-0.1, 1.46], [0.58, 1.40], [0.60, 0.80], [0.46, 0.50], [-0.1, 0.45]] }, M.LAQUE, NOIR);
      // Filet de feux : pend aux ailes, remonte sous le becquet et traverse tout l'arrière.
      const fin: Pt[] = rect(-0.1, 0.50, 0.5, 1.05), fil: Pt[] = [[-0.1, 0.905], [0.36, 0.900], [0.50, 0.862], [0.62, 0.800], [0.80, 0.780], [1.1, 0.792]];
      trait(1, fil, 0.052, M.LAQUE, GRIS_NOIR, fin);
      zone(1, { face: [[0.52, 0.812], [0.64, 0.752], [0.82, 0.738], [1.1, 0.765], [1.1, 0.812], [0.80, 0.812], [0.62, 0.838]], cote: fin }, M.FEU, GRENAT);
      trait(1, fil, 0.022, M.FEU, VIF, fin);
      // Diffuseur noir qui remonte en deux arches autour des sorties, plaque logée au milieu.
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.290], [0.84, 0.500], [0.58, 0.525], [0.40, 0.430], [-0.1, 0.415]], cote: [[-0.1, 0], [0.58, 0], [0.30, 0.52], [-0.1, 0.54]] }, M.LAQUE, GRIS_NOIR);
      zone(1, { face: [[0.48, 0.300], [0.78, 0.300], [0.80, 0.420], [0.70, 0.455], [0.56, 0.450]] }, M.PLASTIQUE, NOIR);
      zone(1, { face: [[0.56, 0.470], [0.76, 0.470], [0.74, 0.490], [0.58, 0.490]] }, M.FEU, 0xa3121c);
      zone(1, { face: rect(-0.1, 0.32, 0.415, 0.590) }, M.LAQUE, 0x1d2025);
      for (const x of [0.12, 0.32]) zone(1, { face: rect(x - 0.012, x + 0.012, 0.05, 0.24) }, M.LAQUE, 0x4a5059);
      cr.plaque(1, 0.500, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => { o.sortie(0.650, 0.360, 0.052, 0.05); },
  },
  rallye: { archesPleines: true,
    // Berline de rallye : calandre hexagonale, regard en crochet, écope de capot, grand aileron en arche, quatre sorties.
    profil: [[0, 0.600], [0.05, 0.690, 0.03], [0.18, 0.775, 0.08], [0.45, 0.860, 0.2], [0.85, 0.925, 0.3], [1.30, 0.985, 0.05], [1.70, 1.200, 0.2], [2.08, 1.360, 0.2], [2.50, 1.42, 0.3], [2.90, 1.410, 0.3], [3.25, 1.345, 0.25], [3.62, 1.205, 0.2], [3.90, 1.060, 0.08], [4.28, 1.025, 0.05], [4.38, 0.900]],
    vitres: [[1.44, 0.915], [1.78, 1.110], [2.08, 1.250], [2.45, 1.318], [2.85, 1.315], [3.18, 1.258], [3.42, 1.155], [3.485, 1.080], [3.42, 0.990], [2.50, 0.945], [1.46, 0.892]],
    montants: [[2.47, 2.44, 0.050], [3.15, 3.17, 0.014]], porte: 2.47,
    visage: (o) => {
      const { zone, trait, flanc, cr } = o;
      // Optiques : lame anguleuse qui monte vers l'aile, trait de jour en crochet carré.
      const cote: Pt[] = [[-0.1, 0.5], [0.30, 0.5], [0.52, 0.80], [-0.1, 0.86]], face: Pt[] = [[0.42, 0.648], [0.54, 0.610], [0.82, 0.632], [1.1, 0.680], [1.1, 0.800], [0.80, 0.768], [0.46, 0.705]];
      zone(-1, { face, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.50, 0.650], [0.80, 0.655], [0.90, 0.690], [0.88, 0.755], [0.78, 0.738], [0.52, 0.692]], cote }, M.CHROME, 0x646c77);
      zone(-1, { face: cercle(0.640, 0.683, 0.032, 10), cote }, M.PHARE, BLANC);
      trait(-1, [[0.56, 0.722], [0.70, 0.744], [0.72, 0.665], [0.88, 0.690]], 0.018, M.PHARE, BLANC, cote);
      zone(-1, { face: [[0.82, 0.710], [1.1, 0.735], [1.1, 0.775], [0.82, 0.752]], cote }, M.CLIGNO, 0xe8780e);
      // Calandre hexagonale, cerclée, maille.
      zone(-1, { face: [[-0.1, 0.540], [0.29, 0.540], [0.385, 0.625], [0.335, 0.712], [-0.1, 0.722]] }, M.CHROME, 0x70767f);
      zone(-1, { face: [[-0.1, 0.560], [0.28, 0.560], [0.360, 0.628], [0.318, 0.695], [-0.1, 0.703]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.59, 0.63, 0.67]) trait(-1, [[-0.1, y], [0.32, y]], 0.006, M.LAQUE, 0x3a3f47);
      // Prise basse, grands triangles d'antibrouillard, lame.
      zone(-1, { face: [[-0.1, 0.215], [0.45, 0.215], [0.50, 0.335], [-0.1, 0.335]] }, M.PLASTIQUE, NOIR);
      const coin: Pt[] = rect(-0.1, 0.40, 0.15, 0.6);
      zone(-1, { face: [[0.56, 0.265], [0.80, 0.265], [0.92, 0.320], [0.90, 0.505], [0.80, 0.490], [0.50, 0.430]], cote: coin }, M.PLASTIQUE, NOIR);
      zone(-1, { face: cercle(0.735, 0.345, 0.044, 12), cote: coin }, M.CHROME, CHROME); zone(-1, { face: cercle(0.735, 0.345, 0.032, 12), cote: coin }, M.PHARE, BLANC);
      zone(-1, { cote: [[-0.1, 0.02], [0.60, 0.02], [0.60, 0.150], [-0.1, 0.190]] }, M.LAQUE, NOIR);
      cr.plaque(-1, 0.440, 0.26, 0.052, P.PC_AV);
      // Ouïe derrière la roue avant, bas de caisse creusé.
      flanc(-1, [[1.24, 0.690], [1.33, 0.780], [1.36, 0.560], [1.31, 0.560]], M.PLASTIQUE, NOIR);
      jupe(o, 1.30, 3.15, 0.185, M.LAQUE, 0x1a1c20);
      // Feux : gros coins en C clair dans le rouge, plaque logée dans la malle.
      const fin: Pt[] = [[-0.1, 0.6], [0.32, 0.6], [0.44, 0.98], [-0.1, 1.02]];
      zone(1, { face: [[0.50, 0.795], [0.60, 0.758], [1.1, 0.770], [1.1, 0.960], [0.78, 0.935], [0.55, 0.875]], cote: fin }, M.FEU, 0xc4141f);
      trait(1, [[0.86, 0.905], [0.62, 0.862], [0.60, 0.800], [0.84, 0.797]], 0.022, M.FEU, 0xff6a5c, fin);
      zone(1, { face: [[0.52, 0.800], [0.58, 0.780], [0.60, 0.850], [0.55, 0.862]], cote: fin }, M.CHROME, 0xd8dbe0);
      zone(1, { face: [[-0.1, 0.660], [0.34, 0.660], [0.38, 0.830], [-0.1, 0.840]] }, M.PEINTURE, sombre(o.ca.couleur, 0.62)); trait(1, [[-0.1, 0.842], [0.38, 0.836]], 0.018, M.CHROME, 0x9aa1aa);
      cr.plaque(1, 0.745, 0.26, 0.058, P.PC_AR);
      trait(1, [[-0.1, 0.620], [0.48, 0.620]], 0.012, M.FEU, 0x9d1019);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.300], [0.74, 0.375], [-0.1, 0.360]], cote: [[-0.1, 0], [0.42, 0], [0.34, 0.36], [-0.1, 0.40]] }, M.PLASTIQUE, NOIR);
      for (const x of [0.16, 0.28, 0.40]) zone(1, { face: rect(x - 0.012, x + 0.012, 0.05, 0.33) }, M.LAQUE, 0x3d424a);
      zone(1, { face: [[-0.1, 0.24], [0.045, 0.24], [0.055, 0.325], [-0.1, 0.325]] }, M.FEU, VIF);
    },
    pieces: (o) => {
      o.aile(4.02, 4.34, 1.335, 0.71, 0.034, M.PEINTURE, o.ca.couleur, [], 0.86, 0.006);
      for (const x of [0.545, 0.665]) o.sortie(x, 0.265, 0.050, 0.05);
    },
  },
  nevada: { archesPleines: true,
    // Hypercar électrique : bouche en écusson, masques noirs d'angle, extracteur de capot, panneau noir derrière la roue avant, feux en ailes.
    profil: [[0, 0.490], [0.04, 0.545, 0.03], [0.25, 0.630, 0.1], [0.60, 0.735, 0.2], [0.95, 0.815, 0.2], [1.12, 0.860, 0.05], [1.55, 1.045, 0.2], [2.00, 1.175, 0.2], [2.38, 1.21, 0.4], [2.90, 1.170, 0.3], [3.40, 1.090, 0.3], [3.95, 1.005, 0.3], [4.55, 0.945, 0.05], [4.75, 0.860]],
    ceinture: [[0, 0.51], [0.28, 0.640, 0.1], [0.62, 0.770, 0.2], [0.95, 0.810, 0.3], [1.35, 0.775, 0.3], [2.00, 0.785, 0.3], [2.70, 0.855, 0.3], [3.20, 0.930, 0.3], [3.70, 0.970, 0.3], [4.20, 0.950, 0.3], [4.75, 0.840]],
    vitres: [[1.40, 0.795], [1.72, 0.970], [2.02, 1.075], [2.36, 1.118], [2.70, 1.098], [2.98, 1.030], [3.12, 0.960], [3.00, 0.920], [2.40, 0.838], [1.80, 0.800]],
    montants: [[2.66, 2.60, 0.045]], porte: 2.74, sansPoignee: true,
    lunette: { dessus: [[-0.1, 1.86], [0.48, 1.80], [0.38, 0.90], [-0.1, 0.86]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur;
      // Optique en goutte couchée sur l'aile, cuve noire, deux lentilles et griffe de jour.
      const cote: Pt[] = [[-0.1, 0.4], [0.40, 0.4], [0.80, 0.80], [-0.1, 0.86]];
      zone(-1, { face: [[0.44, 0.530], [0.56, 0.515], [0.82, 0.585], [1.1, 0.690], [1.1, 0.780], [0.80, 0.735], [0.56, 0.620]], cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.52, 0.545], [0.80, 0.615], [0.90, 0.690], [0.80, 0.700], [0.58, 0.605]], cote }, M.PHARE, 0x5b646f);
      for (const [x, y] of [[0.62, 0.590], [0.74, 0.628]] as const) zone(-1, { face: [[x - 0.045, y - 0.022], [x + 0.040, y - 0.002], [x + 0.045, y + 0.026], [x - 0.036, y + 0.010]], cote }, M.PHARE, BLANC);
      trait(-1, [[0.47, 0.538], [0.57, 0.528], [0.82, 0.598], [0.96, 0.660]], 0.014, M.PHARE, BLANC, cote);
      // Bouche centrale en écusson, masques noirs d'angle jusqu'à la roue, lèvre couleur caisse.
      zone(-1, { face: [[-0.1, 0.200], [0.33, 0.200], [0.43, 0.285], [0.38, 0.395], [-0.1, 0.415]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.25, 0.35]) trait(-1, [[-0.1, y], [0.38, y]], 0.007, M.LAQUE, 0x3a3f47);
      const coin: Pt[] = [[-0.1, 0.05], [0.56, 0.05], [0.52, 0.50], [-0.1, 0.50]];
      zone(-1, { face: [[0.48, 0.175], [1.1, 0.190], [1.1, 0.470], [0.80, 0.440], [0.56, 0.390], [0.50, 0.290]], cote: coin }, M.LAQUE, NOIR);
      cr.plaque(-1, 0.300, 0.26, 0.050, P.PC_AV);
      flanc(-1, [[0.42, 0.425], [0.52, 0.432], [0.52, 0.456], [0.42, 0.448]], M.CLIGNO, 0xe8780e);
      // Extracteur noir au milieu du capot.
      zone(-1, { dessus: [[-0.1, 0.70], [0.22, 0.70], [0.31, 0.95], [-0.1, 0.98]] }, M.PLASTIQUE, NOIR);
      // Verrière arrière noire ; panneau noir derrière la roue avant, lame noire devant la roue arrière.
      zone(1, { dessus: [[-0.1, 2.02], [0.54, 1.96], [0.48, 0.62], [-0.1, 0.58]] }, M.LAQUE, NOIR);
      flanc(-1, [[1.26, 0.660], [1.60, 0.668], [1.52, 0.330], [1.30, 0.235], [1.20, 0.235]], M.LAQUE, NOIR);
      flanc(-1, [[2.66, 0.655], [2.80, 0.690], [3.40, 0.680], [3.40, 0.610], [2.84, 0.600]], M.LAQUE, NOIR);
      flanc(-1, [[4.02, 0.650], [4.30, 0.660], [4.26, 0.585], [4.05, 0.580]], M.PLASTIQUE, NOIR);
      jupe(o, 1.26, 3.32, 0.125);
      flanc(-1, [[2.36, 0.735], [2.58, 0.750], [2.58, 0.724], [2.37, 0.712]], M.PEINTURE, sombre(caisse, 0.5));
      // Poupe : cadre noir, trait rouge plein largeur qui retombe aux bouts, diffuseur profond.
      const fin: Pt[] = rect(-0.1, 0.44, 0.1, 1.0);
      zone(1, { face: [[-0.1, 0.420], [0.58, 0.440], [0.80, 0.560], [1.1, 0.640], [1.1, 0.865], [0.84, 0.862], [-0.1, 0.872]], cote: fin }, M.PLASTIQUE, NOIR);
      zone(1, { face: [[0.34, 0.735], [0.62, 0.715], [1.1, 0.735], [1.1, 0.865], [0.86, 0.862], [0.60, 0.790]], cote: fin }, M.FEU, ROUGE);
      trait(1, [[0.36, 0.742], [0.62, 0.728], [0.88, 0.748], [0.93, 0.850]], 0.026, M.FEU, VIF, fin);
      zone(1, { face: [[0.50, 0.765], [0.66, 0.758], [0.80, 0.775], [0.82, 0.825], [0.66, 0.795]], cote: fin }, M.LAQUE, 0x2a0a0d);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.380], [0.72, 0.330], [0.50, 0.385], [-0.1, 0.385]], cote: [[-0.1, 0], [0.60, 0], [0.40, 0.42], [-0.1, 0.44]] }, M.LAQUE, GRIS_NOIR);
      for (const x of [0.12, 0.30, 0.50]) zone(1, { face: rect(x - 0.013, x + 0.013, 0.05, 0.36) }, M.LAQUE, 0x4a5059);
      cr.plaque(1, 0.590, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => {
      for (const d of [3.10, 3.34, 3.58]) bande(o, d, d + 0.03, 0.03, 0.34, 0.010, M.LAQUE, 0x2a2e35, 0.10, 3);
      o.aile(4.32, 4.62, 1.045, 0.80, 0.022, M.LAQUE, NOIR, [0.40], 1, 0.008);
    },
  },
  endurance: { archesPleines: true,
    // Moteur arrière : ailes hautes, optiques ovales à quatre points, hanches très larges fendues d'une prise, ruban rouge, aileron bas.
    profil: COUPES.gt3rs.profil!.map(([d, y, r]) => [Math.min(4.55, d), d > 4.35 && y < 0.88 ? y + 0.03 : y, r]),
    ceinture: COUPES.gt3rs.ceinture!.map(([d, y, r]) => [Math.min(4.55, d), y, r]),
    vitres: COUPES.gt3rs.vitres,
    montants: COUPES.gt3rs.montants, porte: 2.80, sansPoignee: true, jonc: 0x2a2d32,
    lunette: { dessus: [[-0.1, 1.62], [0.52, 1.58], [0.46, 0.90], [-0.1, 0.86]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur;
      optique992(o);
      // Bouclier : grandes prises latérales à volets, fente centrale, lame noire.
      const coin: Pt[] = [[-0.1, 0.05], [0.50, 0.05], [0.30, 0.52], [-0.1, 0.52]];
      zone(-1, { face: [[0.43, 0.180], [0.84, 0.190], [1.1, 0.230], [1.1, 0.465], [0.84, 0.450], [0.50, 0.400]], cote: coin }, M.PLASTIQUE, NOIR);
      for (const y of [0.245, 0.305, 0.365]) trait(-1, [[0.47, y], [1.0, y + 0.018]], 0.013, M.LAQUE, 0x3a3f47, coin);
      trait(-1, [[0.52, 0.425], [0.84, 0.462], [1.0, 0.474]], 0.012, M.PHARE, BLANC, coin);
      zone(-1, { face: [[-0.1, 0.180], [0.37, 0.180], [0.41, 0.285], [-0.1, 0.275]] }, M.PLASTIQUE, NOIR);
      zone(-1, { cote: [[-0.1, 0.02], [0.66, 0.02], [0.66, 0.135], [-0.1, 0.150]] }, M.LAQUE, GRIS_NOIR);
      cr.plaque(-1, 0.390, 0.26, 0.052, P.PC_AV);
      flanc(-1, [[0.46, 0.560], [0.58, 0.575], [0.58, 0.594], [0.47, 0.580]], M.CLIGNO, 0xe8780e);
      zone(-1, { dessus: [[0.40, 0.18], [0.412, 0.18], [0.60, 1.34], [0.585, 1.34]] }, M.PEINTURE, sombre(caisse, 0.62));
      // Prise de l'aile arrière, coupée d'une lame couleur caisse ; poignée affleurante.
      flanc(-1, [[2.94, 0.800], [3.10, 0.815], [3.12, 0.700], [3.19, 0.560], [3.10, 0.545], [3.00, 0.660]], M.PLASTIQUE, NOIR);
      flanc(-1, [[3.015, 0.806], [3.045, 0.808], [3.060, 0.690], [3.135, 0.552], [3.112, 0.548], [3.030, 0.680]], M.PEINTURE, caisse);
      flanc(-1, [[2.44, 0.765], [2.66, 0.778], [2.66, 0.752], [2.45, 0.740]], M.PEINTURE, sombre(caisse, 0.5));
      jupe(o, 1.40, 3.12, 0.150);
      // Capot moteur : lames noires sous la vitre.
      zone(1, { dessus: [[-0.1, 0.86], [0.46, 0.90], [0.42, 0.52], [-0.1, 0.50]] }, M.PLASTIQUE, NOIR);
      // Ruban de feux d'une aile à l'autre, bouche noire dessous, bouclier à prises d'angle.
      const fin: Pt[] = rect(-0.1, 0.56, 0.4, 0.95);
      zone(1, { face: [[-0.1, 0.672], [0.55, 0.672], [1.1, 0.690], [1.1, 0.768], [0.55, 0.752], [-0.1, 0.752]], cote: fin }, M.LAQUE, NOIR);
      trait(1, [[-0.1, 0.708], [0.50, 0.708], [1.1, 0.716]], 0.020, M.FEU, VIF, fin);
      zone(1, { face: [[0.48, 0.690], [1.1, 0.698], [1.1, 0.726], [0.52, 0.720]], cote: rect(-0.1, 0.42, 0.4, 0.95) }, M.FEU, VIF);
      zone(1, { face: [[0.70, 0.430], [1.1, 0.450], [1.1, 0.540], [0.74, 0.520]], cote: rect(-0.1, 0.50, 0.2, 0.7) }, M.PLASTIQUE, NOIR);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.300], [0.80, 0.385], [-0.1, 0.385]], cote: [[-0.1, 0], [0.56, 0], [0.42, 0.36], [-0.1, 0.40]] }, M.LAQUE, GRIS_NOIR);
      for (const x of [0.12, 0.28]) zone(1, { face: rect(x - 0.012, x + 0.012, 0.05, 0.33) }, M.LAQUE, 0x4a5059);
      cr.plaque(1, 0.520, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => {
      o.aile(4.16, 4.50, 0.945, 0.76, 0.026, M.PEINTURE, o.ca.couleur, [0.50], 0.92, 0.012);
      for (const x of [0.500, 0.625]) o.sortie(x, 0.265, 0.050, 0.05, 1.2);
    },
  },
  heritage: { archesPleines: true,
    // Restauration à l'ancienne : phares ronds debout sur les ailes, pare-chocs fins, clignotants dessous, joncs chromés, poupe fuyante, deux sorties au centre.
    profil: [[0, 0.500], [0.05, 0.560, 0.03], [0.25, 0.600, 0.1], [0.60, 0.672, 0.2], [0.95, 0.755, 0.2], [1.25, 0.850, 0.05], [1.55, 1.115, 0.15], [1.80, 1.240, 0.15], [2.12, 1.28, 0.3], [2.60, 1.225, 0.3], [3.05, 1.075, 0.3], [3.45, 0.920, 0.25], [3.78, 0.808, 0.2], [4.04, 0.710, 0.12], [4.17, 0.640, 0.04], [4.25, 0.600]],
    ceinture: [[0, 0.56], [0.05, 0.620, 0.03], [0.16, 0.700, 0.1], [0.45, 0.790, 0.3], [0.95, 0.850, 0.3], [1.40, 0.842, 0.3], [2.10, 0.845, 0.3], [2.70, 0.866, 0.3], [3.15, 0.862, 0.3], [3.60, 0.780, 0.3], [4.00, 0.690, 0.2], [4.25, 0.59]],
    vitres: [[1.38, 0.864], [1.60, 1.060], [1.80, 1.172], [2.12, 1.212], [2.47, 1.195], [2.78, 1.125], [3.02, 1.010], [3.08, 0.945], [3.00, 0.898], [2.30, 0.868]],
    montants: [[2.36, 2.28, 0.020]], porte: 2.42, jonc: CHROME,
    lunette: { dessus: [[-0.1, 1.80], [0.46, 1.76], [0.50, 1.10], [-0.1, 1.04]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur;
      // Barrette sous les phares : veilleuse blanche, clignotant orange qui tourne sur l'aile.
      const bas: Pt[] = rect(-0.1, 0.30, 0.4, 0.7);
      zone(-1, { face: [[0.36, 0.468], [1.1, 0.468], [1.1, 0.562], [0.36, 0.562]], cote: bas }, M.CHROME, 0xb7bdc5);
      zone(-1, { face: [[0.415, 0.485], [0.565, 0.485], [0.565, 0.550], [0.415, 0.550]], cote: bas }, M.PHARE, BLANC);
      zone(-1, { face: [[0.575, 0.485], [1.1, 0.485], [1.1, 0.550], [0.575, 0.550]], cote: bas }, M.CLIGNO, 0xe8780e);
      // Lame chromée d'une barrette à l'autre, pare-chocs peint à filet noir dessous.
      zone(-1, { face: rect(-0.1, 0.36, 0.500, 0.556), cote: bas }, M.CHROME, 0xd3d8de);
      trait(-1, [[-0.1, 0.448], [1.1, 0.448]], 0.016, M.LAQUE, NOIR, rect(-0.1, 0.58, 0.3, 0.6));
      // Prise fine sous le pare-chocs, antibrouillards, lèvre noire.
      zone(-1, { face: [[-0.1, 0.205], [0.56, 0.205], [0.60, 0.285], [-0.1, 0.285]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[0.64, 0.210], [0.80, 0.220], [0.80, 0.290], [0.66, 0.285]] }, M.PLASTIQUE, NOIR);
      zone(-1, { cote: [[-0.1, 0.02], [0.56, 0.02], [0.56, 0.150], [-0.1, 0.165]] }, M.PLASTIQUE, NOIR);
      cr.plaque(-1, 0.345, 0.26, 0.050, P.PC_AV);
      // Capot : deux arêtes, bouchon de réservoir au milieu, grille d'auvent.
      zone(-1, { dessus: [[0.30, 0.10], [0.312, 0.10], [0.53, 1.20], [0.515, 1.20]] }, M.PEINTURE, sombre(caisse, 0.55));
      zone(-1, { dessus: Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [Math.cos(a) * 0.070, 0.80 + Math.sin(a) * 0.055] as Pt; }) }, M.LAQUE, 0x1a1c20);
      zone(-1, { dessus: [[-0.1, 1.10], [0.24, 1.10], [0.24, 1.14], [-0.1, 1.14]] }, M.PLASTIQUE, NOIR);
      flanc(-1, [[1.26, 0.170], [2.86, 0.170], [2.86, 0.186], [1.26, 0.186]], M.CHROME, 0xb7bdc5); jupe(o, 1.26, 2.86, 0.160, M.PLASTIQUE, NOIR);
      // Grille moteur au pied de la lunette.
      zone(1, { dessus: [[-0.1, 1.00], [0.40, 1.00], [0.38, 0.74], [-0.1, 0.72]] }, M.PLASTIQUE, NOIR);
      for (const d of [0.80, 0.88, 0.95]) zone(1, { dessus: [[-0.1, d], [0.38, d], [0.38, d + 0.014], [-0.1, d + 0.014]] }, M.CHROME, 0x8b929b);
      // Barrettes arrière orange et rouge cerclées de chrome, bandeau sombre, butoirs.
      const fin: Pt[] = rect(-0.1, 0.42, 0.3, 0.8);
      zone(1, { face: [[0.40, 0.480], [1.1, 0.490], [1.1, 0.605], [0.40, 0.600]], cote: fin }, M.CHROME, CHROME);
      zone(1, { face: [[0.415, 0.492], [0.645, 0.494], [0.645, 0.590], [0.415, 0.588]], cote: fin }, M.FEU, ROUGE);
      zone(1, { face: [[0.655, 0.494], [1.1, 0.500], [1.1, 0.595], [0.655, 0.590]], cote: fin }, M.CLIGNO, 0xe8780e);
      zone(1, { face: rect(-0.1, 0.405, 0.492, 0.592) }, M.FEU, 0x8e0f18);
      trait(1, [[-0.1, 0.462], [1.1, 0.466]], 0.012, M.LAQUE, NOIR, rect(-0.1, 0.60, 0.3, 0.6));
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.250], [-0.1, 0.250]], cote: [[-0.1, 0], [0.56, 0], [0.44, 0.25], [-0.1, 0.27]] }, M.PLASTIQUE, NOIR);
      cr.plaque(1, 0.405, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => {
      pharePot(o, 0.645, 0.690, 0.135, 0.110, 0.50, 0.86, 0.855);
      // Butoirs chromés du pare-chocs arrière.
      for (const x of [0.345]) pave(o, x, 0.485, 4.245, 0.050, 0.190, 0.055, M.ALU, 0xd3d8de);
      for (const x of [0.065]) o.sortie(x, 0.235, 0.045, 0.07);
    },
  },
  coupe: { ...coupe86(1, 1),
    // Première génération : bouche en trapèze évasé vers le bas, optiques en flèche, antibrouillards en triangle, feux rond rouge et coin blanc.
    visage: (o) => {
      const { zone, trait, flanc, cr } = o;
      const cote: Pt[] = [[-0.1, 0.4], [0.30, 0.4], [0.50, 0.80], [-0.1, 0.86]];
      zone(-1, { face: [[0.38, 0.560], [0.46, 0.545], [0.74, 0.565], [0.83, 0.620], [1.1, 0.720], [1.1, 0.765], [0.76, 0.735], [0.60, 0.670]], cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.46, 0.565], [0.72, 0.582], [0.79, 0.628], [0.86, 0.705], [0.76, 0.715], [0.62, 0.655]], cote }, M.CHROME, 0x8b939e);
      zone(-1, { face: cercle(0.660, 0.625, 0.045, 14), cote }, M.PHARE, BLANC); zone(-1, { face: cercle(0.758, 0.667, 0.038, 14), cote }, M.PHARE, BLANC);
      for (let i = 0; i < 4; i++) zone(-1, { face: rect(0.50 + i * 0.045, 0.53 + i * 0.045, 0.570 + i * 0.003, 0.582 + i * 0.003), cote }, M.PHARE, BLANC);
      zone(-1, { face: [[0.80, 0.690], [1.1, 0.725], [1.1, 0.758], [0.80, 0.732]], cote }, M.CLIGNO, 0xe8780e);
      // Bouche : étroite en haut, large en bas ; barre et maille ; antibrouillards.
      zone(-1, { face: [[-0.1, 0.185], [0.47, 0.185], [0.53, 0.235], [0.38, 0.395], [-0.1, 0.405]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.24, 0.30]) trait(-1, [[-0.1, y], [0.44, y]], 0.007, M.LAQUE, 0x3b4048);
      const coin: Pt[] = [[-0.1, 0.1], [0.36, 0.1], [0.24, 0.48], [-0.1, 0.48]];
      zone(-1, { face: [[0.58, 0.205], [0.80, 0.215], [0.84, 0.250], [0.80, 0.440], [0.75, 0.435]], cote: coin }, M.PLASTIQUE, NOIR);
      zone(-1, { face: cercle(0.745, 0.270, 0.040, 12), cote: coin }, M.CHROME, CHROME); zone(-1, { face: cercle(0.745, 0.270, 0.028, 12), cote: coin }, M.PHARE, BLANC);
      zone(-1, { cote: [[-0.1, 0.02], [0.50, 0.02], [0.50, 0.135], [-0.1, 0.150]] }, M.LAQUE, NOIR);
      cr.plaque(-1, 0.455, 0.26, 0.052, P.PC_AV);
      // Ouïe effilée au-dessus de l'aile, pli de flanc.
      flanc(-1, [[1.14, 0.735], [1.36, 0.760], [1.40, 0.748], [1.22, 0.708]], M.PLASTIQUE, NOIR);
      jupe(o, 1.18, 3.02, 0.150);
      const fin: Pt[] = [[-0.1, 0.5], [0.40, 0.5], [0.46, 0.92], [-0.1, 0.96]];
      zone(1, { face: [[0.42, 0.745], [0.60, 0.665], [0.76, 0.640], [1.1, 0.690], [1.1, 0.855], [0.76, 0.850], [0.44, 0.815]], cote: fin }, M.LAQUE, 0x24262b);
      zone(1, { face: [[0.44, 0.752], [0.58, 0.690], [0.62, 0.830], [0.455, 0.805]], cote: fin }, M.CHROME, 0xd5d9de);
      zone(1, { face: cercle(0.720, 0.752, 0.098, 18), cote: fin }, M.FEU, 0xb3131d); zone(1, { face: cercle(0.720, 0.752, 0.060, 16), cote: fin }, M.FEU, VIF); zone(1, { face: cercle(0.720, 0.752, 0.030, 12), cote: fin }, M.FEU, 0xffb0a8);
      zone(1, { face: [[-0.1, 0.600], [0.34, 0.600], [0.40, 0.780], [0.30, 0.830], [-0.1, 0.840]] }, M.PEINTURE, sombre(o.ca.couleur, 0.72));
      cr.plaque(1, 0.715, 0.26, 0.058, P.PC_AR);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.215], [0.80, 0.330], [0.44, 0.330], [0.30, 0.290], [-0.1, 0.290]], cote: [[-0.1, 0], [0.42, 0], [0.32, 0.34], [-0.1, 0.36]] }, M.PLASTIQUE, NOIR);
      zone(1, { face: [[-0.1, 0.215], [0.13, 0.225], [0.17, 0.270], [-0.1, 0.270]] }, M.CHROME, 0xd5d9de); zone(1, { face: [[-0.1, 0.200], [0.075, 0.268], [-0.1, 0.268]] }, M.FEU, ROUGE);
    },
    pieces: (o) => { o.aile(3.94, 4.17, 1.015, 0.70, 0.020, M.PEINTURE, o.ca.couleur, [0.42], 0.94, 0.004); o.sortie(0.560, 0.255, 0.058, 0.05); },
  },
  onyx: { ...coupe86(1.0167, 1.0155),
    // Deuxième génération : grande bouche rectangulaire basse, conduits verticaux aux coins, regard en L, feux soudés en C, queue relevée.
    visage: (o) => {
      const { zone, trait, flanc, cr } = o;
      const cote: Pt[] = [[-0.1, 0.4], [0.30, 0.4], [0.52, 0.82], [-0.1, 0.88]];
      zone(-1, { face: [[0.42, 0.590], [0.50, 0.560], [0.76, 0.570], [1.1, 0.640], [1.1, 0.770], [0.80, 0.735], [0.56, 0.670]], cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.52, 0.585], [0.75, 0.592], [0.86, 0.640], [0.86, 0.712], [0.79, 0.710], [0.58, 0.652]], cote }, M.PHARE, 0x5b636e);
      trait(-1, [[0.47, 0.578], [0.76, 0.588], [0.90, 0.640], [0.90, 0.730]], 0.017, M.PHARE, BLANC, cote);
      for (const [x, y] of [[0.64, 0.630], [0.75, 0.655]] as const) zone(-1, { face: rect(x - 0.036, x + 0.036, y - 0.020, y + 0.022), cote }, M.PHARE, BLANC);
      zone(-1, { face: [[0.58, 0.665], [0.80, 0.722], [0.80, 0.734], [0.57, 0.676]], cote }, M.CLIGNO, 0xd9c9a8);
      // Bouche haute aux angles vifs, barre pleine en haut, conduits verticaux.
      zone(-1, { face: [[-0.1, 0.180], [0.46, 0.185], [0.56, 0.270], [0.54, 0.425], [-0.1, 0.440]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.235, 0.285, 0.335]) trait(-1, [[-0.1, y], [0.51, y]], 0.008, M.LAQUE, 0x3b4048);
      const coin: Pt[] = [[-0.1, 0.1], [0.42, 0.1], [0.36, 0.55], [-0.1, 0.55]];
      zone(-1, { face: [[0.63, 0.185], [0.95, 0.200], [0.95, 0.500], [0.72, 0.485], [0.62, 0.435], [0.71, 0.370]], cote: coin }, M.PLASTIQUE, NOIR);
      zone(-1, { cote: [[-0.1, 0.02], [0.50, 0.02], [0.50, 0.135], [-0.1, 0.150]] }, M.LAQUE, NOIR);
      cr.plaque(-1, 0.390, 0.26, 0.052, P.PC_AV);
      // Ouïe derrière la roue, sabot de bas de caisse qui remonte devant l'arche arrière.
      flanc(-1, [[1.18, 0.640], [1.28, 0.700], [1.40, 0.700], [1.34, 0.560], [1.22, 0.520]], M.PLASTIQUE, NOIR);
      flanc(-1, [[1.20, 0.02], [3.08, 0.02], [3.05, 0.300], [2.86, 0.190], [1.20, 0.150]], M.LAQUE, NOIR);
      const fin: Pt[] = [[-0.1, 0.5], [0.40, 0.5], [0.46, 0.94], [-0.1, 0.98]];
      zone(1, { face: [[0.40, 0.755], [0.62, 0.715], [1.1, 0.690], [1.1, 0.880], [0.80, 0.885], [0.42, 0.850]], cote: fin }, M.LAQUE, 0x1b1c20);
      zone(1, { face: [[-0.1, 0.735], [0.42, 0.745], [0.42, 0.845], [-0.1, 0.850]] }, M.LAQUE, 0x1b1c20);
      zone(1, { face: [[0.56, 0.745], [1.1, 0.715], [1.1, 0.860], [0.80, 0.862], [0.58, 0.840]], cote: fin }, M.FEU, ROUGE);
      trait(1, [[0.44, 0.832], [0.80, 0.858], [0.93, 0.850], [0.93, 0.735], [0.62, 0.752]], 0.022, M.FEU, VIF, fin);
      cr.plaque(1, 0.665, 0.26, 0.058, P.PC_AR);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.440], [0.84, 0.470], [0.74, 0.330], [-0.1, 0.330]], cote: [[-0.1, 0], [0.42, 0], [0.26, 0.48], [-0.1, 0.50]] }, M.PLASTIQUE, NOIR);
      for (const x of [0.16, 0.32]) zone(1, { face: rect(x - 0.012, x + 0.012, 0.05, 0.28) }, M.LAQUE, 0x4a5059);
    },
    pieces: (o) => { o.visiere(3.96, 4.25, 0.040, 0.030, 0.74, M.PEINTURE, o.ca.couleur, 16, 0.10); o.sortie(0.560, 0.250, 0.062, 0.05); },
  },
  mx: { archesPleines: true,
    // Petit roadster rond des années 90 : phares escamotables, feux de position en amande, bouche en sourire, feux ovales.
    profil: [[0, 0.500], [0.05, 0.580, 0.03], [0.28, 0.660, 0.1], [0.80, 0.742, 0.3], [1.44, 0.810, 0.04], [1.96, 1.195, 0.02], [2.03, 1.195, 0.01], [2.08, 0.790, 0.01], [2.70, 0.820, 0.2], [3.25, 0.850, 0.3], [3.65, 0.815, 0.2], [3.90, 0.735, 0.04], [3.98, 0.60]],
    ceinture: [[0, 0.520], [0.28, 0.655, 0.12], [0.80, 0.725, 0.3], [1.35, 0.715, 0.3], [2.05, 0.720, 0.3], [2.60, 0.745, 0.3], [3.12, 0.795, 0.3], [3.55, 0.775, 0.2], [3.90, 0.690, 0.05], [3.98, 0.59]],
    porte: 2.62,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      const cote: Pt[] = [[-0.1, 0.4], [0.24, 0.4], [0.34, 0.60], [-0.1, 0.62]];
      // Position et clignotant sous verre, en amande.
      zone(-1, { face: [[0.40, 0.475], [0.45, 0.448], [0.66, 0.455], [0.76, 0.490], [0.72, 0.535], [0.55, 0.540], [0.42, 0.515]], cote }, M.LAQUE, 0x30343a);
      zone(-1, { face: [[0.415, 0.478], [0.455, 0.458], [0.58, 0.462], [0.58, 0.530], [0.43, 0.508]], cote }, M.PHARE, 0xe4e8ec);
      zone(-1, { face: [[0.59, 0.463], [0.66, 0.465], [0.745, 0.492], [0.71, 0.527], [0.59, 0.530]], cote }, M.CLIGNO, 0xf0a050);
      // Trappes des phares.
      const g = 0.006, lisere = sombre(o.ca.couleur, 0.35);
      for (const [a, b] of [[[0.40, 0.20], [0.40, 0.52]], [[0.40, 0.52], [0.70, 0.58]], [[0.70, 0.58], [0.72, 0.30]], [[0.72, 0.30], [0.40, 0.20]]] as const) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = (-dy / l) * g, ny = (dx / l) * g; zone(-1, { dessus: [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]], face: rect(0.3, 1, 0.55, 1) }, M.PLASTIQUE, lisere); }
      // Bouche en sourire, sans grille ; pli de bouclier ; feux de côté.
      zone(-1, { face: [[-0.1, 0.205], [0.24, 0.212], [0.38, 0.250], [0.44, 0.310], [0.40, 0.335], [0.22, 0.312], [-0.1, 0.305]] }, M.PLASTIQUE, NOIR);
      trait(-1, [[0.02, 0.240], [0.34, 0.258]], 0.010, M.LAQUE, 0x33373e);
      trait(-1, [[0.30, 0.405], [0.60, 0.415], [1, 0.445]], 0.005, M.PLASTIQUE, lisere, [[-0.1, 0.3], [0.44, 0.3], [0.44, 0.5], [-0.1, 0.5]]);
      cr.plaque(-1, 0.375, 0.26, 0.052, P.PC_AV);
      flanc(-1, rect(0.30, 0.42, 0.395, 0.425), M.CLIGNO, 0xe8780e);
      flanc(-1, cercle(1.33, 0.52, 0.020, 10), M.CLIGNO, 0xe8780e);
      // Feux ovales : ambre dehors, rouge, recul rond dedans ; plaque en creux entre les deux ; pare-chocs saillant.
      const fin: Pt[] = [[-0.1, 0.4], [0.34, 0.4], [0.34, 0.8], [-0.1, 0.8]];
      zone(1, { face: Array.from({ length: 20 }, (_, i) => { const a = i * Math.PI / 10, c = Math.cos(a), s = Math.sin(a); return [0.60 + 0.215 * Math.sign(c) * Math.abs(c) ** 0.75, 0.605 + 0.082 * Math.sign(s) * Math.abs(s) ** 0.8] as Pt; }), cote: fin }, M.LAQUE, 0x3a1014);
      zone(1, { face: Array.from({ length: 20 }, (_, i) => { const a = i * Math.PI / 10, c = Math.cos(a), s = Math.sin(a); return [0.60 + 0.200 * Math.sign(c) * Math.abs(c) ** 0.75, 0.605 + 0.069 * Math.sign(s) * Math.abs(s) ** 0.8] as Pt; }), cote: fin }, M.FEU, ROUGE);
      zone(1, { face: [[0.70, 0.612], [0.795, 0.608], [0.77, 0.660], [0.70, 0.668]], cote: fin }, M.CLIGNO, 0xe8780e);
      rond(1, 0.475, 0.605, 0.046, 0.046, M.CHROME, 0xdadee3, 14); rond(1, 0.475, 0.605, 0.030, 0.030, M.CHROME, 0xf4f6f8, 12);
      zone(1, { face: rect(-0.1, 0.35, 0.525, 0.690) }, M.PEINTURE, sombre(o.ca.couleur, 0.62));
      cr.plaque(1, 0.605, 0.26, 0.056, P.PC_AR);
      zone(1, { face: rect(-0.1, 0.10, 0.722, 0.740) }, M.FEU, ROUGE);
      zone(1, { face: [[-0.1, 0.488], [1, 0.488], [1, 0.500], [-0.1, 0.500]] }, M.PLASTIQUE, lisere);
      zone(1, { face: [[-0.1, 0.05], [0.60, 0.05], [0.60, 0.215], [-0.1, 0.215]] }, M.PLASTIQUE, NOIR);
    },
    pieces: (o) => {
      const { so, c, m } = o.ca;
      so.geo(new THREE.CylinderGeometry(0.030, 0.030, 0.16, 14, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, new THREE.Matrix4().makeTranslation(0.44, 0.205, c.zAv + m.L - 0.05));
      so.geo(new THREE.CircleGeometry(0.029, 14), M.PLASTIQUE, NOIR, new THREE.Matrix4().makeTranslation(0.44, 0.205, c.zAv + m.L + 0.005));
    },
  },
  brise: { archesPleines: true,
    // Roadster tendu : regard très fin, ailes marquées plus hautes que le capot, bouche basse en sourire, feux ronds coupés d'une pointe.
    profil: [[0, 0.500], [0.05, 0.570, 0.03], [0.26, 0.650, 0.1], [0.70, 0.752, 0.3], [1.20, 0.830, 0.2], [1.43, 0.860, 0.04], [1.97, 1.205, 0.02], [2.04, 1.205, 0.01], [2.09, 0.830, 0.01], [2.60, 0.880, 0.2], [3.05, 0.900, 0.3], [3.50, 0.875, 0.2], [3.80, 0.850, 0.04], [3.87, 0.770, 0.03], [3.92, 0.60]],
    ceinture: [[0, 0.530], [0.26, 0.675, 0.1], [0.72, 0.795, 0.3], [1.20, 0.775, 0.3], [1.90, 0.765, 0.3], [2.50, 0.805, 0.3], [2.98, 0.868, 0.3], [3.45, 0.852, 0.2], [3.80, 0.800, 0.05], [3.92, 0.60]],
    porte: 2.62,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      const cote: Pt[] = [[-0.1, 0.4], [0.24, 0.4], [0.46, 0.74], [-0.1, 0.76]];
      // Fente lumineuse : fond noir, deux lentilles, griffe de jour.
      zone(-1, { face: [[0.44, 0.540], [0.50, 0.515], [0.74, 0.535], [1.1, 0.630], [1.1, 0.700], [0.80, 0.645], [0.56, 0.590]], cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.50, 0.527], [0.73, 0.548], [0.87, 0.598], [0.87, 0.636], [0.58, 0.582]], cote }, M.PHARE, 0x6d7580);
      for (const [x, y] of [[0.605, 0.562], [0.725, 0.584]] as const) zone(-1, { face: rect(x - 0.040, x + 0.040, y - 0.015, y + 0.016), cote }, M.PHARE, BLANC);
      trait(-1, [[0.465, 0.545], [0.51, 0.528], [0.74, 0.552], [0.92, 0.612]], 0.010, M.PHARE, BLANC, cote);
      // Bouche en sourire, coins creux avec feu de jour vertical.
      zone(-1, { face: [[-0.1, 0.195], [0.34, 0.200], [0.48, 0.265], [0.545, 0.350], [0.50, 0.395], [-0.1, 0.425]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.265, 0.325]) trait(-1, [[-0.1, y], [0.46, y]], 0.007, M.LAQUE, 0x343941);
      const coin: Pt[] = [[-0.1, 0.1], [0.34, 0.1], [0.24, 0.48], [-0.1, 0.48]];
      zone(-1, { face: [[0.66, 0.225], [0.84, 0.245], [0.86, 0.400], [0.80, 0.430], [0.70, 0.300]], cote: coin }, M.PLASTIQUE, NOIR);
      trait(-1, [[0.795, 0.270], [0.815, 0.390]], 0.018, M.CLIGNO, 0xffd9a0, coin);
      o.flanc(-1, [[0.36, 0.505], [0.47, 0.520], [0.47, 0.538], [0.37, 0.524]], M.CLIGNO, 0xe8780e);
      zone(-1, { cote: [[-0.1, 0.02], [0.46, 0.02], [0.46, 0.125], [-0.1, 0.145]] }, M.LAQUE, NOIR);
      cr.plaque(-1, 0.440, 0.26, 0.050, P.PC_AV);
      jupe(o, 1.12, 2.78, 0.145);
      // Feux : anneau rouge rond sur fond noir, pointe tendue vers l'aile.
      const fin: Pt[] = [[-0.1, 0.4], [0.40, 0.4], [0.46, 0.84], [-0.1, 0.86]];
      zone(1, { face: [[0.45, 0.700], [0.50, 0.620], [0.60, 0.600], [0.70, 0.640], [1.1, 0.690], [1.1, 0.760], [0.70, 0.772], [0.55, 0.785], [0.47, 0.755]], cote: fin }, M.LAQUE, 0x26090c);
      zone(1, { face: cercle(0.570, 0.695, 0.080, 18), cote: fin }, M.FEU, VIF); zone(1, { face: cercle(0.570, 0.695, 0.056, 16), cote: fin }, M.LAQUE, 0x3a0c10); zone(1, { face: cercle(0.570, 0.695, 0.030, 12), cote: fin }, M.FEU, ROUGE);
      zone(1, { face: [[0.665, 0.668], [1.1, 0.712], [1.1, 0.738], [0.665, 0.735]], cote: fin }, M.FEU, VIF);
      zone(1, { face: [[-0.1, 0.440], [0.33, 0.440], [0.38, 0.590], [-0.1, 0.600]] }, M.PEINTURE, sombre(o.ca.couleur, 0.60));
      cr.plaque(1, 0.520, 0.26, 0.056, P.PC_AR);
      zone(1, { face: [[-0.1, 0.05], [1.1, 0.05], [1.1, 0.200], [0.80, 0.300], [-0.1, 0.300]], cote: [[-0.1, 0], [0.36, 0], [0.26, 0.31], [-0.1, 0.31]] }, M.PLASTIQUE, NOIR);
      zone(1, { face: [[0.70, 0.340], [0.80, 0.345], [0.80, 0.365], [0.70, 0.360]] }, M.FEU, ROUGE);
    },
    pieces: (o) => {
      const { so, c, m } = o.ca;
      for (const x of [0.435, 0.545]) { so.geo(new THREE.CylinderGeometry(0.044, 0.044, 0.14, 16, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, new THREE.Matrix4().makeTranslation(x, 0.225, c.zAv + m.L - 0.05)); so.geo(new THREE.CircleGeometry(0.042, 16), M.PLASTIQUE, NOIR, new THREE.Matrix4().makeTranslation(x, 0.225, c.zAv + m.L - 0.02)); }
    },
  },
  groupeb: { archesPleines: true,
    // Bête de rallye : museau vertical noir derrière un tablier en pente, six projecteurs, ailes en caisson, ouïe noire devant la roue arrière, aileron à étage.
    profil: [[0, 0.235], [0.20, 0.545, 0.02], [0.225, 0.800, 0.02], [0.30, 0.835, 0.04], [0.90, 0.905, 0.2], [1.40, 0.960, 0.03], [1.97, 1.310, 0.06], [2.30, 1.34, 0.2], [2.86, 1.325, 0.06], [3.30, 0.985, 0.04], [3.50, 0.940, 0.05], [4.16, 0.925, 0.03], [4.21, 0.800, 0.02], [4.24, 0.45]],
    ceinture: [[0, 0.235], [0.20, 0.55, 0.02], [0.24, 0.785, 0.03], [0.90, 0.860, 0.2], [1.60, 0.885, 0.3], [2.60, 0.900, 0.3], [3.40, 0.915, 0.2], [4.16, 0.900, 0.03], [4.24, 0.45]],
    vitres: [[1.60, 0.930], [2.03, 1.255], [2.84, 1.270], [3.22, 0.975], [3.20, 0.945], [2.40, 0.930]],
    montants: [[2.62, 2.58, 0.042], [1.80, 1.80, 0.010]], porte: 2.60,
    lunette: { dessus: [[-0.1, 1.33], [0.52, 1.33], [0.56, 0.96], [-0.1, 0.96]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, JAUNE = 0xf2b417, nez: Pt[] = [[-0.1, 0.3], [0.32, 0.3], [0.32, 0.9], [-0.1, 0.9]];
      // Bandeau noir sur toute la largeur : calandre à lamelles, optique carrée, clignotant orange dessous.
      zone(-1, { face: rect(-0.1, 0.74, 0.590, 0.775), cote: nez }, M.PLASTIQUE, NOIR);
      for (let i = 0; i < 3; i++) trait(-1, [[-0.1, 0.630 + i * 0.045], [0.44, 0.630 + i * 0.045]], 0.010, M.LAQUE, 0x3a3e45);
      zone(-1, { face: rect(0.505, 0.705, 0.618, 0.750), cote: nez }, M.CHROME, 0xaab2bc);
      zone(-1, { face: rect(0.520, 0.690, 0.630, 0.738), cote: nez }, M.PHARE, 0xe4e9ef);
      zone(-1, { face: rect(-0.1, 0.76, 0.555, 0.586), cote: nez }, M.LAQUE, JAUNE);
      zone(-1, { face: rect(0.545, 0.735, 0.485, 0.548), cote: nez }, M.CLIGNO, 0xe8780e);
      zone(-1, { face: rect(-0.1, 0.50, 0.470, 0.545) }, M.PLASTIQUE, NOIR);
      cr.plaque(-1, 0.345, 0.26, 0.052, P.PC_AV);
      // Bas du tablier jaune, bandeau haut et bas de caisse jaunes.
      zone(-1, { face: rect(-0.1, 1.1, 0.02, 0.215), cote: rect(-0.1, 0.55, 0.02, 0.215) }, M.LAQUE, JAUNE);
      flanc(-1, [[0.26, 0.650], [1.20, 0.740], [1.20, 0.846], [0.26, 0.760]], M.LAQUE, JAUNE); flanc(-1, [[1.20, 0.740], [4.30, 0.760], [4.30, 0.880], [1.20, 0.846]], M.LAQUE, JAUNE);
      flanc(-1, [[1.20, 0.02], [4.30, 0.02], [4.30, 0.330], [1.20, 0.330]], M.LAQUE, JAUNE);
      flanc(-1, [[2.625, 0.760], [2.76, 0.720], [2.76, 0.220], [2.60, 0.270]], M.PLASTIQUE, NOIR);
            // Capot : deux grilles, extracteurs.
      zone(-1, { dessus: rect(0.10, 0.34, 0.42, 0.56) }, M.PLASTIQUE, NOIR);
      for (const d of [0.90, 1.03]) zone(-1, { dessus: [[0.18, d], [0.52, d + 0.03], [0.52, d + 0.075], [0.18, d + 0.045]] }, M.PLASTIQUE, NOIR);
      // Arrière : deux grandes bouches grillagées, feux noircis aux coins, bouclier gris, bas jaune.
      zone(1, { face: rect(-0.1, 1.1, 0.800, 0.890) }, M.LAQUE, JAUNE);
      zone(1, { face: [[0.03, 0.600], [0.05, 0.580], [0.52, 0.580], [0.54, 0.600], [0.54, 0.760], [0.52, 0.782], [0.05, 0.782], [0.03, 0.760]] }, M.PLASTIQUE, NOIR);
      for (let i = 0; i < 2; i++) trait(1, [[0.05, 0.648 + i * 0.066], [0.52, 0.648 + i * 0.066]], 0.008, M.LAQUE, 0x3f434a);
      zone(1, { face: rect(0.565, 0.80, 0.555, 0.795) }, M.LAQUE, 0x241013);
      zone(1, { face: rect(0.578, 0.788, 0.685, 0.782) }, M.FEU, ROUGE); zone(1, { face: rect(0.578, 0.680, 0.570, 0.672) }, M.CHROME, 0xc9ced4); zone(1, { face: rect(0.692, 0.788, 0.570, 0.672) }, M.CLIGNO, 0xe8780e);
      zone(1, { face: rect(-0.1, 0.60, 0.415, 0.505) }, M.LAQUE, 0x9da3aa);
      zone(1, { face: rect(-0.1, 1.1, 0.02, 0.330) }, M.LAQUE, JAUNE);
      cr.plaque(1, 0.450, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => {
      const blanc = o.ca.couleur;
      projecteur(o, 0.385, 0.705, 0.100, 0.098); projecteur(o, 0.300, 0.500, 0.045, 0.092); projecteur(o, 0.515, 0.500, 0.045, 0.092);
      // Aileron à étage : panneau couché, plan porteur, joues.
      pave(o, 0, 1.055, 4.095, 1.36, 0.300, 0.022, M.PEINTURE, blanc, 0.22);
      pave(o, 0, 1.225, 4.110, 1.66, 0.026, 0.300, M.PEINTURE, blanc, -0.20);
      joue(o, 0.690, [[3.12, 0.94], [4.20, 0.90], [4.24, 1.235], [3.90, 1.200], [3.16, 1.060]], 0.020, M.PEINTURE, blanc); pave(o, 0.825, 1.225, 4.110, 0.020, 0.115, 0.320, M.PEINTURE, blanc, -0.20);
      // Bavettes.
      pave(o, 0.690, 0.185, 3.700, 0.260, 0.230, 0.012, M.PLASTIQUE, NOIR);
      o.sortie(0.36, 0.235, 0.045, 0.03);
    },
  },
  criquet: { archesPleines: true, sansPoignee: true,
    // Deux places nue : large bouche grillagée au bout d'un capot étroit, double bande, ouïes, feux carrés sur les ailes arrière.
    visage: (o) => {
      const { zone, trait, flanc, cr } = o;
      const bouche = (g: number): Pt[] => [[-0.1, 0.225 - g], [0.17 + g, 0.225 - g], [0.245 + g, 0.260 - g], [0.255 + g, 0.330], [0.225 + g, 0.405 + g], [0.14, 0.435 + g], [-0.1, 0.440 + g]];
      const nez: Pt[] = [[-0.1, 0.1], [0.13, 0.1], [0.13, 0.6], [-0.1, 0.6]];
      zone(-1, { face: bouche(0.009), cote: nez }, M.ALU, 0xb9bfc7); zone(-1, { face: bouche(0), cote: nez }, M.PLASTIQUE, NOIR);
      for (let i = 0; i < 5; i++) trait(-1, [[-0.1, 0.260 + i * 0.036], [0.235, 0.260 + i * 0.036]], 0.006, M.LAQUE, 0x4a5059, nez);
      for (let i = 0; i < 4; i++) trait(-1, [[0.03 + i * 0.055, 0.235], [0.03 + i * 0.055, 0.425]], 0.005, M.LAQUE, 0x4a5059, nez);
      cr.plaque(-1, 0.165, 0.22, 0.045, P.PC_AV);
      // Deux bandes noires, joint du nez, évent et attaches de capot.
      zone(-1, { dessus: rect(0.035, 0.115, 0.03, 1.34), face: rect(-0.1, 1, 0.44, 1) }, M.LAQUE, NOIR);
      zone(-1, { dessus: rect(-0.1, 1, 0.470, 0.478) }, M.PLASTIQUE, sombre(o.ca.couleur, 0.35));
      flanc(-1, [[1.10, 0.520], [1.22, 0.560], [1.22, 0.500], [1.16, 0.485]], M.PLASTIQUE, NOIR);
      for (let i = 0; i < 5; i++) flanc(-1, rect(0.72 + i * 0.055, 0.735 + i * 0.055, 0.44, 0.54), M.PLASTIQUE, NOIR);
      flanc(-1, rect(1.05, 2.50, 0.255, 0.300), M.LAQUE, NOIR);
      // Arrière nu : toile noire sur le coffre, plaque.
      zone(1, { dessus: rect(-0.1, 1, -0.02, 0.60), face: rect(-0.1, 1, 0.635, 1) }, M.TISSU, 0x1b1c20);
      cr.plaque(1, 0.420, 0.26, 0.056, P.PC_AR);
      zone(1, { face: rect(-0.1, 1, 0.02, 0.200) }, M.PLASTIQUE, NOIR);
    },
    pieces: (o) => {
      const { so, c, m, carene, t } = o.ca, xR = m.l / 2 - t.pneu / 2, zA = c.zEssAr + (m.r + 0.055) * Math.cos(0.42) - 0.005, y = m.r + (m.r + 0.055) * Math.sin(0.42);
      const pose = (g: THREE.BufferGeometry, mat: number, coul: number, x: number, yy: number, z: number) => so.geo(g, mat, coul, new THREE.Matrix4().makeTranslation(x, yy, z));
      for (const s of [-1, 1]) {
        pose(new THREE.BoxGeometry(0.200, 0.125, 0.07), M.LAQUE, NOIR, s * xR, y, zA + 0.005);
        pose(new THREE.PlaneGeometry(0.138, 0.122, 2, 2), M.FEU, VIF, s * (xR - 0.047), y, zA + 0.042); pose(new THREE.PlaneGeometry(0.066, 0.122, 1, 2), M.CLIGNO, 0xe8780e, s * (xR + 0.058), y, zA + 0.042);
        pose(new THREE.CylinderGeometry(0.032, 0.026, 0.05, 12).rotateX(-Math.PI / 2), M.CLIGNO, 0xe8780e, s * (carene.demi(c.zEssAv) + 0.045), carene.haut(c.zEssAv) - 0.085, c.zEssAv - 0.05);
      }
    },
  },
  berlinette: { archesPleines: true, jonc: CHROME,
    // Berlinette de rallye : nez plongeant, grands phares sous bulle dans les ailes, paire de longue-portée plus bas, lunette enveloppante, croupe tombante.
    profil: [[0, 0.430], [0.04, 0.500, 0.03], [0.22, 0.600, 0.12], [0.60, 0.705, 0.25], [1.20, 0.775, 0.04], [1.50, 0.960, 0.1], [1.74, 1.075, 0.12], [2.02, 1.13, 0.25], [2.34, 1.105, 0.2], [2.70, 0.990, 0.25], [3.24, 0.800, 0.12], [3.55, 0.735, 0.25], [3.84, 0.675, 0.04], [3.90, 0.590, 0.02], [3.92, 0.40]],
    ceinture: [[0, 0.445], [0.22, 0.620, 0.1], [0.50, 0.712, 0.2], [0.82, 0.742, 0.3], [1.25, 0.722, 0.3], [1.90, 0.730, 0.3], [2.60, 0.745, 0.3], [3.00, 0.770, 0.3], [3.45, 0.735, 0.3], [3.84, 0.665, 0.04], [3.92, 0.45]],
    vitres: [[1.40, 0.760], [1.72, 0.985], [1.92, 1.045], [2.36, 1.040], [2.62, 0.960], [2.82, 0.850], [2.78, 0.800], [2.30, 0.762]],
    montants: [[2.34, 2.28, 0.018], [1.62, 1.66, 0.010]], porte: 2.36,
    lunette: { dessus: [[-0.1, 1.54], [0.45, 1.52], [0.54, 1.12], [0.52, 0.84], [0.36, 0.715], [-0.1, 0.70]] },
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, V: Pt[] = [[-0.1, 0.3], [0.60, 0.3], [0.60, 0.9], [-0.1, 0.9]];
      // Bulle en goutte et grand phare rond.
      zone(-1, { face: [[0.425, 0.560], [0.465, 0.490], [0.55, 0.455], [0.645, 0.465], [0.715, 0.520], [0.745, 0.610], [0.730, 0.715], [0.64, 0.715], [0.52, 0.680]], cote: V }, M.CHROME, 0xa9b7c9);
      rond(-1, 0.585, 0.572, 0.118, 0.112, M.CHROME, 0xe2e7ec, 18, V); rond(-1, 0.585, 0.572, 0.100, 0.095, M.PHARE, 0xe8edf2, 16, V); rond(-1, 0.585, 0.572, 0.030, 0.028, M.CHROME, 0xb4bcc6, 10, V);
      zone(-1, { face: rect(0.60, 0.72, 0.418, 0.452), cote: V }, M.CLIGNO, 0xe8780e);
      // Prise d'air centrale noire, joint de capot.
      zone(-1, { face: [[-0.1, 0.290], [0.27, 0.290], [0.25, 0.425], [-0.1, 0.440]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.385, 0.412]) trait(-1, [[-0.1, y], [0.24, y - 0.006]], 0.006, M.LAQUE, 0x4a4f57);
      cr.plaque(-1, 0.265, 0.25, 0.050, P.PC_AV);
      const c0 = sombre(o.ca.couleur, 0.4);
      zone(-1, { dessus: [[-0.1, 0.300], [0.20, 0.306], [0.20, 0.312], [-0.1, 0.306]], face: rect(-0.1, 1, 0.5, 1) }, M.PLASTIQUE, c0);
      zone(-1, { dessus: [[0.20, 0.306], [0.36, 0.42], [0.45, 1.10], [0.443, 1.10], [0.353, 0.424], [0.197, 0.312]], face: rect(-0.1, 1, 0.5, 1) }, M.PLASTIQUE, c0);
      jupe(o, 1.10, 2.68, 0.150, M.PEINTURE, sombre(o.ca.couleur, 0.55));
      flanc(-1, [[1.18, 0.40], [1.195, 0.40], [1.215, 0.56], [1.195, 0.56]], M.PLASTIQUE, c0);
      // Arrière : feux rectangulaires cerclés, rouge et ambre ; ouïes d'aile ; plaque noire en retrait.
      zone(1, { face: rect(0.385, 0.655, 0.478, 0.585) }, M.CHROME, CHROME);
      zone(1, { face: rect(0.385, 0.537, 0.476, 0.594) }, M.FEU, VIF); zone(1, { face: rect(0.543, 0.648, 0.476, 0.594) }, M.CLIGNO, 0xe8780e);
      zone(1, { face: rect(-0.1, 0.29, 0.455, 0.600) }, M.PEINTURE, sombre(o.ca.couleur, 0.6));
      cr.plaque(1, 0.525, 0.24, 0.054, P.PC_AR);
      for (let i = 0; i < 4; i++) zone(1, { dessus: [[0.585 + i * 0.028, 0.54], [0.597 + i * 0.028, 0.54], [0.597 + i * 0.022, 0.74], [0.585 + i * 0.022, 0.74]] }, M.PLASTIQUE, NOIR);
      zone(1, { face: rect(-0.1, 1.1, 0.02, 0.235) }, M.PLASTIQUE, NOIR);
      zone(1, { dessus: [[0.30, 0.10], [0.306, 0.10], [0.416, 0.64], [0.410, 0.64]] }, M.PLASTIQUE, c0); zone(1, { dessus: [[-0.1, 0.095], [0.306, 0.095], [0.306, 0.101], [-0.1, 0.101]] }, M.PLASTIQUE, c0);
    },
    pieces: (o) => {
      const { so, c, m, carene } = o.ca, V3 = THREE.Vector3;
      // Longue-portée du nez, pare-chocs en deux ailes avec butoirs, attaches de capot.
      projecteur(o, 0.375, 0.478, -0.005, 0.070, 0.11);
      const tube = (pts: THREE.Vector3[], r: number, mat: number, coul: number, n = 10) => so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 6), mat, coul, new THREE.Matrix4());
      for (const s of [-1, 1]) {
        const av = (x: number) => new V3(s * x, 0.352, 0), ar = (x: number) => new V3(s * x, 0.365, 0);
        const surZ = (p: THREE.Vector3, sens: number) => { for (let i = 0; i <= 60; i++) { const z = sens < 0 ? c.zAv + i * 0.01 : c.zAv + m.L - i * 0.01; if (carene.flanc(z, p.y) >= Math.abs(p.x)) { p.z = z + sens * 0.022; return p; } } p.z = sens < 0 ? c.zAv + 0.6 : c.zAv + m.L - 0.6; return p; };
        tube([0.27, 0.40, 0.52, 0.62, 0.69].map((x) => surZ(av(x), -1)), 0.027, M.CHROME, CHROME); tube([0, 0.25, 0.45, 0.60, 0.68].map((x) => surZ(ar(x), 1)), 0.027, M.CHROME, CHROME);
        for (const [x, sens] of [[0.285, -1], [0.36, 1]] as const) { const p = surZ(sens < 0 ? av(x) : ar(x), sens); so.geo(new THREE.BoxGeometry(0.045, 0.125, 0.05), M.PLASTIQUE, NOIR, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z + sens * 0.012)); }
      }
      so.geo(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 12).rotateX(Math.PI / 2), M.CHROME, CHROME, new THREE.Matrix4().makeTranslation(-0.30, 0.225, c.zAv + m.L - 0.05));
    },
  },
};
