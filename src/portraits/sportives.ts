/** Portraits des sportives, supersportives et petites classiques : voir le mode d'emploi en tête d'autoPortraits.ts. */
import * as THREE from "three";
import { Bouche } from "../flammes.ts";
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { COUPES, optique992 } from "./coupes.ts";
import { tube } from "./italiennes.ts";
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
    // Cerclage chromé fin, réflecteur creux et clair, projecteur au fond, reflet sur le verre.
    const bol = (rayon: number, fond: number, mat: number, coul: number, dz: number) => {
      const b = new THREE.SphereGeometry(1, 16, 3, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(rayon, rayon, fond), ix = b.index!;
      for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, a); }
      const n = b.getAttribute("normal"); for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
      poser(b, mat, coul, dz);
    };
    poser(new THREE.TorusGeometry(r, r * 0.09, 4, 20), M.CHROME, CHROME, 0);
    bol(r * 0.94, r * 0.22, M.CHROME, 0xe4ebf4, -0.006);
    poser(new THREE.TorusGeometry(r * 0.50, r * 0.07, 3, 14), M.CHROME, 0x59636f, 0.002);
    poser(new THREE.SphereGeometry(r * 0.40, 12, 3, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 1, 0.55), M.PHARE, 0x6e95bd, 0.010);
    poser(new THREE.CircleGeometry(r * 0.12, 10).rotateY(Math.PI), M.PHARE, 0xf4f8ff, -0.016);
    poser(new THREE.TorusGeometry(r * 0.72, r * 0.035, 4, 12, Math.PI * 0.45).rotateZ(Math.PI * 0.28), M.CHROME, 0xffffff, -0.012);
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
    creux: [[2.55, 0.70, 0.55, 0.10, 0.045], [1.75, 0.42, 0.60, 0.13, 0.030]],
    // Berlinette galbée : ailes plus hautes que le capot, vitre en goutte d'eau, hanche creusée d'une prise d'air, quatre feux ronds.
    profil: [[0.000, 0.486], [0.051, 0.552, 0.03], [0.184, 0.623, 0.08], [0.511, 0.714, 0.2], [0.868, 0.811, 0.2], [1.121, 0.892, 0.05], [1.521, 1.044, 0.2], [1.921, 1.160, 0.2], [2.281, 1.206, 0.3], [2.721, 1.150, 0.3], [3.221, 1.044, 0.3], [3.641, 0.975, 0.2], [4.131, 0.963, 0.2], [4.458, 0.917, 0.06], [4.611, 0.790]],
    ceinture: [[0.000, 0.527], [0.230, 0.700, 0.15], [0.600, 0.808, 0.2], [0.970, 0.822, 0.3], [1.471, 0.772, 0.3], [2.121, 0.811, 0.4], [2.641, 0.862, 0.3], [3.071, 0.935, 0.25], [3.621, 0.965, 0.3], [4.131, 0.920, 0.3], [4.611, 0.770]],
    vitres: [[1.521, 0.793], [1.901, 1.003], [2.071, 1.089], [2.271, 1.113], [2.541, 1.097], [2.771, 1.049], [2.976, 0.981], [2.951, 0.958], [2.591, 0.878], [2.071, 0.823]],
    montants: [[2.586, 2.546, 0.024]], porte: 2.681, sansPoignee: true,
    lunette: { dessus: [[-0.100, 1.860], [0.545, 1.820], [0.500, 1.440], [0.360, 0.878], [-0.100, 0.838]] },
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, caisse = o.ca.couleur;
      // Optique couchée sur l'aile, trait de jour au bord bas, ouïe noire à la pointe.
      const face: Pt[] = [[0.43, 0.45], [0.66, 0.78], [1.1, 0.80], [1.1, 0.45]], cote: Pt[] = [[-0.05, 0.473], [0.10, 0.503], [0.36, 0.612], [0.63, 0.715], [0.52, 0.706], [0.32, 0.666], [0.13, 0.596], [-0.05, 0.533]];
      zone(-1, { face, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face, cote: [[0.02, 0.513], [0.14, 0.538], [0.36, 0.630], [0.42, 0.660], [0.34, 0.656], [0.14, 0.588], [0.02, 0.543]] }, M.PHARE, 0x59616c);
      for (const [d, y] of [[0.115, 0.550], [0.215, 0.590], [0.31, 0.628]] as const) zone(-1, { face, cote: [[d - 0.026, y - 0.016], [d + 0.022, y - 0.004], [d + 0.030, y + 0.020], [d - 0.018, y + 0.008]] }, M.PHARE, BLANC);
      zone(-1, { face, cote: [[-0.05, 0.475], [0.10, 0.505], [0.40, 0.626], [0.40, 0.638], [0.10, 0.519], [-0.05, 0.490]] }, M.PHARE, BLANC);
      zone(-1, { face, cote: [[0.41, 0.632], [0.63, 0.706], [0.52, 0.700], [0.42, 0.680]] }, M.PLASTIQUE, NOIR);
      // Bouche en deux ailes grillagées, conduit central noir, fentes verticales aux coins, lame.
      zone(-1, { face: [[-0.1, 0.165], [0.60, 0.165], [0.745, 0.235], [0.70, 0.290], [0.42, 0.375], [0.24, 0.330], [-0.1, 0.330]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.262]) trait(-1, [[0.28, y], [0.62, y]], 0.006, M.LAQUE, 0x31353c);
      zone(-1, { face: [[0.150, 0.170], [0.290, 0.170], [0.225, 0.250], [0.205, 0.250]] }, M.LAQUE, 0x4a4f57);
      zone(-1, { face: [[0.80, 0.265], [1.1, 0.280], [1.1, 0.420], [0.835, 0.385]], cote: [[0.02, 0.2], [0.30, 0.2], [0.24, 0.45], [0.02, 0.45]] }, M.PLASTIQUE, NOIR);
      zone(-1, { cote: rect(-0.1, 0.62, 0.02, 0.150) }, M.LAQUE, GRIS_NOIR);
      cr.plaque(-1, 0.355, 0.26, 0.052, P.PC_AV);
      // Grande dépression du capot.
      zone(-1, { dessus: [[-0.100, 0.368], [0.200, 0.388], [0.270, 0.511], [0.200, 0.511], [-0.100, 0.465]] }, M.PEINTURE, sombre(caisse, 0.35));
      zone(-1, { dessus: [[0.200, 0.511], [0.270, 0.511], [0.400, 1.001], [0.375, 1.001]] }, M.PEINTURE, sombre(caisse, 0.68));
      // Prise d'air de hanche : gueule noire, aileron couleur caisse au milieu.
      flanc(-1, [[2.791, 0.792], [2.921, 0.858], [3.261, 0.868], [3.191, 0.800], [3.041, 0.715], [2.821, 0.628], [2.881, 0.690], [2.921, 0.755]], M.PLASTIQUE, NOIR);
      flanc(-1, [[2.821, 0.800], [2.951, 0.842], [3.191, 0.850], [3.071, 0.812], [2.941, 0.785]], M.PEINTURE, caisse);
      flanc(-1, [[2.441, 0.603], [2.491, 0.625], [2.581, 0.623], [2.601, 0.592], [2.481, 0.588]], M.LAQUE, 0x24262b);
      flanc(-1, [[2.441, 0.168], [2.971, 0.235], [3.321, 0.170], [3.321, 0.115], [2.641, 0.115]], M.PEINTURE, caisse);
      // Capot moteur : cadre noir autour du verre, joues grillagées.
      zone(1, { dessus: [[-0.100, 1.960], [0.700, 1.900], [0.640, 1.440], [0.420, 0.797], [-0.100, 0.756]] }, M.LAQUE, NOIR);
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
      flanc(-1, [[0.449, 0.470], [0.572, 0.485], [0.572, 0.505], [0.460, 0.492]], M.CLIGNO, 0xe8780e);
    },
    pieces: (o) => {
      // Trois persiennes sur le verre moteur, becquet moulé d'une hanche à l'autre.
      for (const d of [3.001, 3.221, 3.441]) bande(o, d, d + 0.075, 0, 0.36 - (d - 2.98) * 0.18, 0.016, M.LAQUE, NOIR, 0.12, 8);
      o.visiere(4.20, 4.53, 0.018, 0.030, 0.80, M.PEINTURE, o.ca.couleur, 18, 0.16);
      o.sortie(0.43, 0.285, 0.062, 0.05);
    },
  },
  supercar: { archesPleines: true,
    pli: 0.016,
    creux: [[2.30, 0.52, 0.60, 0.14, 0.042]],
    // Coin d'un seul trait du nez au becquet : vitre en flèche, bouches triangulaires, feux en Y au bout de la bande noire.
    profil: [[0.000, 0.331], [0.052, 0.387, 0.03], [0.228, 0.507, 0.1], [0.519, 0.638, 0.2], [0.831, 0.745, 0.2], [1.055, 0.803, 0.05], [1.381, 0.959, 0.2], [1.776, 1.113, 0.25], [2.271, 1.165, 0.4], [2.735, 1.127, 0.3], [3.259, 1.060, 0.3], [3.762, 0.994, 0.3], [4.333, 0.929, 0.05], [4.520, 0.909]],
    ceinture: [[0.000, 0.362], [0.260, 0.522, 0.1], [0.571, 0.678, 0.2], [0.966, 0.768, 0.2], [1.233, 0.745, 0.1], [1.430, 0.708, 0.1], [2.469, 0.832, 0.3], [3.111, 0.909, 0.25], [3.606, 0.936, 0.3], [4.520, 0.889]],
    vitres: [[1.163, 0.791], [1.529, 0.959], [1.846, 1.057], [2.221, 1.093], [2.597, 1.077], [2.913, 1.009], [3.141, 0.929], [2.993, 0.908], [2.469, 0.850], [1.450, 0.725], [1.391, 0.725]],
    montants: [[2.518, 2.439, 0.045]], porte: 2.676, sansPoignee: true,
    lunette: { dessus: [[-0.100, 1.686], [0.470, 1.646], [0.400, 0.644], [-0.100, 0.623]] },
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
      zone(-1, { dessus: [[0.100, 0.062], [0.112, 0.062], [0.630, 1.055], [0.615, 1.055]] }, M.PEINTURE, sombre(caisse, 0.6));
      // Entaille triangulaire au pied de la hanche, prolongée par le pli de bas de caisse.
      flanc(-1, [[2.617, 0.345], [2.716, 0.330], [2.913, 0.245], [2.617, 0.205]], M.PLASTIQUE, NOIR);
      flanc(-1, [[1.391, 0.150], [2.617, 0.205], [2.617, 0.222], [1.391, 0.160]], M.LAQUE, 0x1a1c20);
      flanc(-1, [[2.419, 0.668], [2.637, 0.690], [2.646, 0.725], [2.449, 0.702]], M.PEINTURE, sombre(caisse, 0.55));
      flanc(-1, [[0.457, 0.405], [0.602, 0.430], [0.602, 0.448], [0.478, 0.424]], M.CLIGNO, 0xe8780e);
      // Persiennes du capot moteur.
      zone(1, { dessus: [[-0.100, 1.765], [0.540, 1.725], [0.460, 0.540], [-0.100, 0.519]] }, M.LAQUE, NOIR);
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
      for (const d of [2.933, 3.151, 3.368, 3.586]) bande(o, d, d + 0.115, 0, 0.45 - (d - 2.92) * 0.09, 0.022, M.PEINTURE, o.ca.couleur, 0.10, 8);
      o.visiere(4.12, 4.33, 0.030, 0.020, 0.74, M.PEINTURE, o.ca.couleur, 14, 0.05);
      o.sortie(0.565, 0.330, 0.047, 0.05, 1.15); o.sortie(0.690, 0.345, 0.047, 0.05, 1.15);
    },
  },
  gransport: { archesPleines: true,
    creux: [[1.75, 0.56, 0.55, 0.13, 0.055], [2.70, 0.66, 0.40, 0.10, 0.020]],
    // Long capot, cabine reculée, hanche tendue : optiques en virgule debout sur l'aile, large bouche, flanc creusé en pli, quatre feux ronds.
    profil: [[0, 0.530], [0.04, 0.575, 0.03], [0.30, 0.755, 0.1], [0.58, 0.842, 0.2], [0.95, 0.893, 0.3], [1.40, 0.908, 0.3], [1.82, 0.925, 0.05], [2.15, 1.085, 0.2], [2.50, 1.235, 0.2], [2.85, 1.28, 0.3], [3.25, 1.235, 0.3], [3.80, 1.115, 0.3], [4.32, 1.010, 0.05], [4.50, 1.012, 0.05], [4.55, 0.900, 0.03], [4.66, 0.640]],
    ceinture: [[0, 0.555], [0.24, 0.735, 0.1], [0.55, 0.850, 0.2], [0.95, 0.895, 0.3], [1.50, 0.872, 0.3], [2.05, 0.875, 0.3], [2.60, 0.905, 0.3], [3.10, 0.965, 0.3], [3.55, 1.000, 0.3], [4.05, 0.995, 0.3], [4.50, 0.970, 0.05], [4.66, 0.64]],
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
    creux: [[2.75, 0.60, 0.40, 0.22, 0.050], [1.65, 0.45, 0.50, 0.16, 0.022]],
    // Fer à cheval, quatre pavés de lumière, grand C qui encadre la porte, arrière sombre barré d'une ligne rouge.
    profil: [[0.000, 0.561], [0.029, 0.621, 0.03], [0.213, 0.701, 0.1], [0.533, 0.801, 0.2], [0.922, 0.881, 0.2], [1.192, 0.937, 0.05], [1.592, 1.097, 0.2], [1.972, 1.190, 0.2], [2.322, 1.212, 0.4], [2.872, 1.162, 0.3], [3.372, 1.072, 0.3], [3.865, 0.992, 0.3], [4.399, 0.942, 0.05], [4.544, 0.801]],
    ceinture: [[0.000, 0.581], [0.242, 0.691, 0.1], [0.582, 0.791, 0.2], [0.942, 0.846, 0.3], [1.422, 0.806, 0.3], [2.072, 0.826, 0.3], [2.722, 0.881, 0.3], [3.222, 0.947, 0.3], [3.671, 0.972, 0.3], [4.156, 0.942, 0.3], [4.544, 0.781]],
    vitres: [[1.492, 0.823], [1.752, 0.987], [1.992, 1.087], [2.292, 1.130], [2.592, 1.107], [2.792, 1.047], [2.912, 0.967], [2.902, 0.917], [2.372, 0.861], [1.872, 0.827]],
    montants: [[2.592, 2.472, 0.060]], porte: 2.632,
    lunette: { dessus: [[0.050, 1.672], [0.400, 1.592], [0.340, 0.972], [0.050, 0.932]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur, NUIT = 0x101827;
      // Deux tons : tout ce qui est au-dessus et en arrière du grand C est bleu nuit.
      // Triangles entiers : la limite est taillée ensuite par l'ellipse, ou cachée sous le jonc chromé.
      const { so, c } = o.ca, moy = (k: number, i: number) => (so.v[k * 27 + i] + so.v[k * 27 + 9 + i] + so.v[k * 27 + 18 + i]) / 3;
      for (let k = 0; k < so.nt; k++) { const d = moy(k, 2) - c.zAv; if (so.m[k] === M.PEINTURE && (d > 2.6 || (d > 1.24 && moy(k, 1) > 0.935))) so.c[k] = NUIT; }
      flanc(-1, [[2.472, 0.160], ...Array.from({ length: 12 }, (_, i) => { const a = -Math.PI / 2 + (i / 11) * 2.35; return [2.55 + 0.67 * Math.cos(a), 0.62 + (a < 0 ? 0.46 : 0.50) * Math.sin(a)] as Pt; }), [2.472, 0.980]], M.PEINTURE, caisse);
      flanc(-1, [[2.352, 0.862], [2.722, 0.900], [2.722, 1.130], [2.352, 1.130]], M.PEINTURE, NUIT);
      // Fer à cheval chromé, grille dedans.
      const arche = (k: number): Pt[] => { const bas = 0.185 - 0.012 * k, r = 0.196 + 0.020 * k; return [[-0.1, bas], [0.100 + 0.014 * k, bas], [0.150 + 0.016 * k, bas + 0.10], [r, 0.42], [r * 0.96, 0.50], [r * 0.78, 0.565 + 0.012 * k], [r * 0.45, 0.612 + 0.015 * k], [-0.1, 0.626 + 0.018 * k]]; };
      zone(-1, { face: arche(1) }, M.CHROME, CHROME); zone(-1, { face: arche(0) }, M.PLASTIQUE, NOIR);
      for (let i = 0; i < 4; i++) trait(-1, [[-0.1, 0.25 + i * 0.09], [0.135, 0.25 + i * 0.09]], 0.006, M.LAQUE, 0x40464f);
      // Optiques : fente horizontale, quatre pavés, enfoncée sous l'arête du capot.
      const fente: Pt[] = [[0.42, 0.584], [0.50, 0.559], [0.90, 0.596], [0.93, 0.664], [0.87, 0.684], [0.47, 0.642]], cote: Pt[] = rect(-0.1, 0.62, 0.4, 0.8);
      zone(-1, { face: fente, cote }, M.LAQUE, NOIR);
      for (let i = 0; i < 4; i++) { const x = 0.500 + i * 0.099, y = 0.576 + i * 0.0115; zone(-1, { face: [[x, y], [x + 0.080, y + 0.009], [x + 0.080, y + 0.062], [x, y + 0.053]], cote }, M.PHARE, 0x5a626d); zone(-1, { face: [[x + 0.008, y + 0.010], [x + 0.072, y + 0.018], [x + 0.072, y + 0.045], [x + 0.008, y + 0.036]], cote }, M.PHARE, BLANC); }
      // Prises d'air longues sous les optiques, baguette d'aluminium, lame sombre.
      zone(-1, { face: [[0.27, 0.295], [0.34, 0.268], [0.93, 0.310], [0.95, 0.395], [0.89, 0.412], [0.31, 0.375]], cote: rect(-0.1, 0.50, 0.1, 0.5) }, M.PLASTIQUE, NOIR);
      trait(-1, [[0.20, 0.236], [0.36, 0.250], [1.1, 0.298]], 0.024, M.CHROME, 0xc3c9d0, rect(-0.1, 0.60, 0.1, 0.5));
      zone(-1, { cote: [[-0.1, 0.02], [0.62, 0.02], [0.62, 0.225], [-0.1, 0.172]] }, M.LAQUE, NUIT);
      flanc(-1, [[0.407, 0.440], [0.543, 0.455], [0.543, 0.475], [0.417, 0.462]], M.CLIGNO, 0xe8780e);
      // Capot moteur : deux baies vitrées cadrées de noir, grille devant l'aileron.
      zone(1, { dessus: [[0.020, 1.752], [0.460, 1.672], [0.380, 0.892], [0.020, 0.853]] }, M.LAQUE, NOIR);
      zone(1, { dessus: [[-0.100, 0.543], [0.400, 0.543], [0.400, 0.349], [-0.100, 0.330]] }, M.PLASTIQUE, NOIR);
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
    pli: 0.016,
    creux: [[2.25, 0.62, 0.60, 0.13, 0.050], [1.55, 0.40, 0.45, 0.12, 0.030]],
    // Coin extrême, cabine avancée : nez à deux naseaux, bouches à lames, entaille géante derrière la porte, aileron sur pylônes.
    profil: [[0.000, 0.342], [0.042, 0.402, 0.03], [0.312, 0.548, 0.1], [0.727, 0.679, 0.2], [1.142, 0.759, 0.2], [1.312, 0.794, 0.05], [1.642, 0.940, 0.2], [2.042, 1.076, 0.25], [2.442, 1.131, 0.3], [2.792, 1.136, 0.3], [3.192, 1.116, 0.3], [3.642, 1.046, 0.3], [4.154, 0.970, 0.3], [4.673, 0.910, 0.05], [4.943, 0.895]],
    ceinture: [[0.000, 0.372], [0.312, 0.538, 0.1], [0.727, 0.658, 0.2], [1.162, 0.734, 0.2], [1.442, 0.719, 0.1], [1.692, 0.694, 0.2], [2.342, 0.749, 0.3], [2.892, 0.814, 0.2], [3.342, 0.885, 0.3], [3.842, 0.910, 0.3], [4.943, 0.875]],
    vitres: [[1.402, 0.756], [1.742, 0.925], [2.022, 1.015], [2.392, 1.058], [2.762, 1.054], [2.972, 1.005], [3.092, 0.910], [2.942, 0.873], [2.242, 0.766], [1.662, 0.712]],
    montants: [[2.692, 2.642, 0.030]], porte: 2.902, sansPoignee: true,
    lunette: { dessus: [[-0.100, 1.781], [0.360, 1.741], [0.300, 0.685], [-0.100, 0.644]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur;
      // Optiques en flèche, Y de lumière.
      const face: Pt[] = [[0.439, 0.505], [0.510, 0.470], [0.816, 0.500], [0.949, 0.585], [0.969, 0.680], [0.816, 0.640]], cote: Pt[] = rect(0, 0.72, 0.3, 0.8);
      zone(-1, { face, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.530, 0.495], [0.796, 0.522], [0.898, 0.590], [0.898, 0.635], [0.816, 0.620]], cote }, M.PHARE, 0x49505a);
      trait(-1, [[0.592, 0.500], [0.724, 0.545], [0.857, 0.552]], 0.016, M.PHARE, BLANC, cote); trait(-1, [[0.724, 0.545], [0.816, 0.612]], 0.016, M.PHARE, BLANC, cote);
      // Deux naseaux dans le bout du capot.
      zone(-1, { face: [[0.117, 0.462], [0.306, 0.470], [0.367, 0.500], [0.347, 0.518], [0.133, 0.498]] }, M.PLASTIQUE, NOIR);
      // Bouche basse d'un seul tenant, relevée aux coins ; deux joues obliques couleur caisse, lame avancée.
      const coin: Pt[] = [[-0.1, 0.05], [0.34, 0.05], [0.36, 0.20], [0.20, 0.42], [-0.1, 0.42]];
      zone(-1, { face: [[-0.100, 0.135], [0.632, 0.135], [0.816, 0.180], [1.100, 0.260], [1.100, 0.390], [0.816, 0.360], [0.459, 0.285], [-0.100, 0.262]], cote: coin }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[0.408, 0.135], [0.479, 0.135], [0.632, 0.225], [0.877, 0.262], [0.918, 0.295], [0.592, 0.262]], cote: coin }, M.PEINTURE, caisse);
      trait(-1, [[0.561, 0.302], [0.938, 0.338]], 0.014, M.LAQUE, 0x3a3f47, coin);
      zone(-1, { cote: [[-0.1, 0.02], [0.72, 0.02], [0.72, 0.135], [-0.1, 0.125]] }, M.LAQUE, GRIS_NOIR);
      flanc(-1, [[0.602, 0.120], [0.758, 0.120], [0.706, 0.370], [0.582, 0.250]], M.PLASTIQUE, NOIR);
      cr.plaque(-1, 0.190, 0.26, 0.048, P.PC_AV);
      flanc(-1, [[0.602, 0.425], [0.768, 0.448], [0.768, 0.466], [0.623, 0.446]], M.CLIGNO, 0xe8780e);
      // Plis du capot, persiennes d'aile.
      zone(-1, { dessus: [[0.163, 0.104], [0.175, 0.104], [0.673, 1.202], [0.658, 1.202]] }, M.PEINTURE, sombre(caisse, 0.6));
      for (const d of [0.94, 1.03, 1.12]) zone(-1, { dessus: [[0.68, d], [0.86, d + 0.03], [0.86, d + 0.065], [0.68, d + 0.035]] }, M.PLASTIQUE, NOIR);
      // Entaille géante : de l'épaule au bas de caisse, puis l'ouïe devant la roue.
      flanc(-1, [[2.842, 0.755], [3.022, 0.745], [3.142, 0.600], [3.002, 0.420], [2.722, 0.285]], M.PLASTIQUE, NOIR);
      flanc(-1, [[2.842, 0.755], [2.922, 0.700], [2.902, 0.480], [2.722, 0.285]], M.PEINTURE, sombre(caisse, 0.38));
      flanc(-1, [[3.142, 0.600], [3.482, 0.590], [3.382, 0.345], [3.242, 0.460]], M.PLASTIQUE, NOIR);
      flanc(-1, [[3.142, 0.590], [3.462, 0.590], [3.242, 0.505], [3.022, 0.330], [2.722, 0.285], [2.982, 0.420]], M.PEINTURE, caisse);
      flanc(-1, [[1.502, 0.215], [2.722, 0.270], [2.722, 0.288], [1.502, 0.232]], M.LAQUE, 0x1a1c20);
      flanc(-1, [[2.562, 0.690], [2.722, 0.712], [2.702, 0.680], [2.542, 0.662]], M.PEINTURE, sombre(caisse, 0.5));
      // Capot moteur ajouré en Y.
      zone(1, { dessus: [[-0.100, 1.841], [0.449, 1.801], [0.632, 0.987], [0.571, 0.436], [-0.100, 0.436]] }, M.LAQUE, NOIR);
      // Poupe noire : feux en Y dans deux fentes, grille, sorties hautes au centre, diffuseur à lames.
      const fin: Pt[] = rect(-0.1, 0.46, 0.05, 0.95);
      zone(1, { face: [[-0.100, 0.470], [0.408, 0.470], [0.755, 0.560], [1.100, 0.640], [1.100, 0.835], [0.408, 0.830], [-0.100, 0.795]], cote: fin }, M.PLASTIQUE, NOIR);
      zone(1, { face: [[0.408, 0.735], [1.100, 0.755], [1.100, 0.822], [0.428, 0.812]], cote: fin }, M.LAQUE, GRENAT);
      zone(1, { face: [[0.454, 0.735], [0.857, 0.735], [0.857, 0.812], [0.454, 0.808]], cote: fin }, M.FEU, 0x3a0a0e);
      for (const x of [0.46, 0.60, 0.74]) { trait(1, [[x, 0.770], [x + 0.05, 0.772], [x + 0.11, 0.802]], 0.016, M.FEU, VIF, fin); trait(1, [[x + 0.05, 0.772], [x + 0.11, 0.744]], 0.016, M.FEU, VIF, fin); }
      zone(1, { face: [[0.857, 0.765], [1.100, 0.765], [1.100, 0.810], [0.857, 0.808]], cote: rect(0.02, 0.44, 0.6, 0.9) }, M.FEU, ROUGE);
      for (const y of [0.57]) trait(1, [[-0.1, y], [0.44, y]], 0.008, M.LAQUE, 0x3b4048);
      zone(1, { face: [[-0.100, 0.050], [1.100, 0.050], [1.100, 0.400], [0.632, 0.300], [-0.100, 0.320]], cote: [[-0.1, 0], [0.60, 0], [0.46, 0.40], [-0.1, 0.42]] }, M.LAQUE, GRIS_NOIR);
      for (const x of [0.22, 0.56]) zone(1, { face: rect(x - 0.012, x + 0.012, 0.05, 0.30) }, M.LAQUE, 0x4a5059);
      cr.plaque(1, 0.395, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => {
      const { couleur } = o.ca;
      // Persiennes en chevron, aileron sur deux pylônes, bouts libres.
      for (const d of [3.242, 3.482, 3.722, 3.967]) bande(o, d, d + 0.12, 0.05, 0.38 + (d - 3.2) * 0.14, 0.020, M.PEINTURE, couleur, 0.22, 5);
      o.aile(4.528, 4.881, 1.035, 0.877, 0.024, M.LAQUE, NOIR, [0.36], 1, 0.012);
      o.visiere(4.62, 4.84, 0.018, 0.022, 0.78, M.PEINTURE, couleur, 12, 0.05);
      o.sortie(0.17, 0.640, 0.062, 0.03);
    },
  },
  stingray: { archesPleines: true,
    // Moteur central à l'américaine : nez en V, phares en lame, boomerang noir derrière la porte, feux doubles en crochet, aileron noir.
    profil: [[0.000, 0.478], [0.055, 0.537, 0.03], [0.275, 0.622, 0.1], [0.659, 0.731, 0.2], [1.040, 0.811, 0.2], [1.312, 0.876, 0.05], [1.694, 1.055, 0.2], [2.045, 1.189, 0.2], [2.347, 1.234, 0.3], [2.749, 1.209, 0.3], [3.251, 1.125, 0.3], [3.811, 1.040, 0.3], [4.305, 0.995, 0.2], [4.558, 0.980, 0.04], [4.690, 0.796]],
    ceinture: [[0.000, 0.508], [0.308, 0.642, 0.1], [0.681, 0.761, 0.2], [1.020, 0.801, 0.3], [1.392, 0.766, 0.3], [1.794, 0.766, 0.3], [2.497, 0.841, 0.3], [3.050, 0.940, 0.2], [3.502, 0.980, 0.3], [4.031, 0.970, 0.3], [4.558, 0.940, 0.05], [4.690, 0.776]],
    vitres: [[1.513, 0.794], [1.814, 0.980], [2.075, 1.090], [2.337, 1.130], [2.648, 1.113], [2.919, 1.055], [3.080, 0.987], [3.000, 0.950], [2.497, 0.862], [1.844, 0.788]],
    montants: [[2.618, 2.538, 0.050]], porte: 2.698, sansPoignee: true,
    lunette: { dessus: [[-0.100, 1.871], [0.500, 1.811], [0.440, 1.188], [0.280, 0.923], [-0.100, 0.879]] },
    // Grande écope creusée derrière la portière, hanches arrière larges.
    ailes: [0.022, 0.09], creux: [[2.96, 0.60, 0.34, 0.17, 0.085], [2.30, 0.50, 0.55, 0.10, 0.030], [3.80, 0.70, 0.40, 0.14, -0.022]], pli: 0.012,
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur;
      // Optique : lame étroite dedans, large et relevée dehors, trait de jour au bord haut.
      const face: Pt[] = [[0.428, 0.548], [0.492, 0.530], [0.856, 0.610], [1.016, 0.690], [1.016, 0.775], [0.856, 0.735]], cote: Pt[] = rect(0, 0.66, 0.4, 0.9);
      zone(-1, { face, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.535, 0.548], [0.835, 0.615], [0.963, 0.690], [0.963, 0.735], [0.856, 0.712]], cote }, M.PHARE, 0x555d68);
      trait(-1, [[0.460, 0.552], [0.856, 0.722], [1.006, 0.758]], 0.018, M.PHARE, BLANC, cote);
      for (const [x, y] of [[0.68, 0.618], [0.79, 0.660]] as const) zone(-1, { face: [[x - 0.035, y - 0.020], [x + 0.030, y - 0.006], [x + 0.036, y + 0.024], [x - 0.022, y + 0.010]], cote }, M.PHARE, BLANC);
      // Face de piste : bouche centrale basse, deux très grandes prises d'angle à lames, joues peintes en biais entre elles.
      const coin: Pt[] = [[-0.1, 0.05], [0.36, 0.05], [0.28, 0.50], [-0.1, 0.50]];
      zone(-1, { face: [[-0.100, 0.175], [0.440, 0.175], [0.560, 0.305], [0.500, 0.350], [-0.100, 0.335]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.225, 0.280]) trait(-1, [[-0.1, y], [0.47, y]], 0.008, M.LAQUE, 0x3b4048);
      zone(-1, { face: [[0.610, 0.180], [0.960, 0.185], [1.060, 0.250], [1.060, 0.455], [0.770, 0.430], [0.575, 0.355], [0.655, 0.300]], cote: coin }, M.PLASTIQUE, NOIR);
      for (const y of [0.245, 0.310, 0.375]) trait(-1, [[0.66, y], [1.04, y + 0.022]], 0.008, M.LAQUE, 0x3b4048, coin);
      zone(-1, { face: [[0.575, 0.375], [0.770, 0.450], [1.060, 0.477], [1.060, 0.497], [0.770, 0.470], [0.560, 0.392]], cote: coin }, M.LAQUE, NOIR);
      zone(-1, { cote: [[-0.1, 0.02], [0.60, 0.02], [0.60, 0.165], [-0.1, 0.145]] }, M.LAQUE, GRIS_NOIR);
      // Arête du nez en V, d'un phare à l'autre : la tôle est avancée dans `pieces`.
      trait(-1, [[-0.100, 0.470], [0.000, 0.470], [0.471, 0.536]], 0.007, M.PEINTURE, sombre(caisse, 0.6));
      cr.plaque(-1, 0.265, 0.26, 0.050, P.PC_AV);
      flanc(-1, [[0.462, 0.500], [0.593, 0.518], [0.593, 0.538], [0.484, 0.522]], M.CLIGNO, 0xe8780e);
      // Nervures du capot en V, léger creux entre elles.
      zone(-1, { dessus: [[0.150, 0.110], [0.166, 0.110], [0.535, 1.251], [0.514, 1.251]] }, M.PEINTURE, sombre(caisse, 0.6));
      zone(-1, { dessus: [[0.342, 0.681], [0.556, 0.923], [0.556, 0.967], [0.353, 0.769]] }, M.PEINTURE, sombre(caisse, 0.5));
      // Boomerang : branche haute le long de la porte, bouche haute devant la roue, retour vers le bas.
      flanc(-1, [[2.397, 0.795], [2.538, 0.775], [2.960, 0.665], [3.080, 0.700], [3.000, 0.770], [2.698, 0.830]], M.LAQUE, NOIR);
      flanc(-1, [[2.799, 0.720], [3.080, 0.700], [3.261, 0.500], [3.221, 0.440], [3.080, 0.480]], M.LAQUE, NOIR);
      flanc(-1, [[2.819, 0.745], [3.000, 0.752], [3.181, 0.690], [3.281, 0.520], [3.201, 0.480], [3.060, 0.585]], M.PLASTIQUE, NOIR);
      flanc(-1, [[3.221, 0.440], [3.080, 0.480], [2.718, 0.300], [2.698, 0.270]], M.PEINTURE, sombre(caisse, 0.5));
      jupe(o, 1.392, 3.341, 0.205);
      // Lunette moteur cadrée de noir.
      zone(1, { dessus: [[-0.100, 1.951], [0.642, 1.871], [0.567, 1.168], [0.353, 0.835], [-0.100, 0.791]] }, M.LAQUE, NOIR);
      // Feux : deux crochets rouges par côté dans un cadre noir anguleux, prises d'air dessous.
      const fin: Pt[] = rect(-0.1, 0.42, 0.4, 1.0);
      zone(1, { face: [[0.407, 0.770], [0.535, 0.725], [0.920, 0.715], [1.100, 0.745], [1.100, 0.860], [0.920, 0.850], [0.471, 0.845]], cote: fin }, M.LAQUE, NOIR);
      for (const [x, l] of [[0.46, 0.17], [0.67, 0.21]] as const) {
        zone(1, { face: [[x, 0.765], [x + 0.03, 0.742], [x + l, 0.738], [x + l, 0.832], [x + 0.02, 0.828]], cote: fin }, M.FEU, GRENAT);
        trait(1, [[x + 0.015, 0.818], [x + l - 0.012, 0.820], [x + l - 0.012, 0.752], [x + 0.055, 0.754]], 0.018, M.FEU, VIF, fin);
      }
      zone(1, { face: [[0.535, 0.565], [0.920, 0.580], [1.100, 0.600], [1.100, 0.680], [0.920, 0.665], [0.578, 0.650]], cote: rect(-0.1, 0.30, 0.4, 0.8) }, M.PLASTIQUE, NOIR);
      trait(1, [[-0.100, 0.790], [0.321, 0.790]], 0.012, M.PEINTURE, sombre(caisse, 0.45));
      zone(1, { face: [[-0.100, 0.050], [1.100, 0.050], [1.100, 0.480], [0.899, 0.430], [0.589, 0.470], [-0.100, 0.455]], cote: [[-0.1, 0], [0.50, 0], [0.36, 0.48], [-0.1, 0.50]] }, M.LAQUE, GRIS_NOIR);
      // Encadrement unique des quatre sorties centrales.
      zone(1, { face: [[-0.100, 0.190], [0.300, 0.190], [0.335, 0.265], [0.290, 0.345], [-0.100, 0.345]] }, M.PLASTIQUE, NOIR);
      for (const x of [0.42, 0.57, 0.72]) zone(1, { face: rect(x - 0.012, x + 0.012, 0.05, 0.26) }, M.LAQUE, 0x4a5059);
      zone(1, { face: [[0.663, 0.395], [0.942, 0.405], [0.942, 0.422], [0.685, 0.412]] }, M.FEU, 0xa3121c);
      cr.plaque(1, 0.665, 0.26, 0.056, P.PC_AR);
    },
    pieces: (o) => {
      const { so, c, carene, couleur } = o.ca, pt = new THREE.Vector3();
      areteNez(o, 0.075, 0.470, 0.15, 0.62, 0.115);
      for (const d of [3.020, 3.221, 3.422]) bande(o, d, d + 0.05, 0.02, 0.32, 0.012, M.LAQUE, NOIR, 0.10, 3);
      // Lame avant noire débordante et ses deux dérives d'angle.
      const bord: THREE.Vector2[] = [];
      for (let i = -8; i <= 8; i++) { const x = (i / 8) * 0.93, z = carene.surFace(-1, Math.abs(x), 0.16, pt).z; bord.push(new THREE.Vector2(x, -(z - 0.045 * (1 - 0.4 * (i / 8) ** 2)))); }
      for (let i = 8; i >= -8; i--) { const x = (i / 8) * 0.90, z = carene.surFace(-1, Math.abs(x), 0.16, pt).z; bord.push(new THREE.Vector2(x, -(z + 0.14))); }
      so.geo(new THREE.ExtrudeGeometry(new THREE.Shape(bord), { depth: 0.022, bevelEnabled: false }).rotateX(-Math.PI / 2), M.PLASTIQUE, 0x17181b, new THREE.Matrix4().makeTranslation(0, 0.108, 0), P.PC_AV);
      for (const s of [-1, 1]) {
        so.geo(new THREE.BoxGeometry(0.018, 0.14, 0.24), M.PLASTIQUE, 0x17181b, new THREE.Matrix4().makeTranslation(s * 0.925, 0.175, carene.surFace(-1, 0.90, 0.17, pt).z + 0.07), P.PC_AV);
        // Lame couleur caisse qui barre l'écope, coiffe noire au-dessus.
        const p = carene.surFlanc(c.zAv + 3.00, 0.60, pt);
        so.geo(new THREE.BoxGeometry(0.050, 0.36, 0.055), M.PEINTURE, couleur, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.55, 0, s * -0.05)).setPosition(s * (p.x + 0.035), 0.60, c.zAv + 2.99), P.AUCUN);
      }
      // Aileron noir mat sur deux jambes, dérives aux extrémités.
      o.aile(4.330, 4.640, 1.110, 0.900, 0.024, M.PLASTIQUE, 0x141518, [], 1, 0.006);
      for (const s of [-1, 1]) {
        const y = carene.surDessus(c.zAv + 4.45, 0.46, pt).y;
        so.geo(new THREE.BoxGeometry(0.030, 1.095 - y, 0.12), M.PLASTIQUE, 0x141518, new THREE.Matrix4().makeRotationX(0.45).setPosition(s * 0.46, (1.095 + y) / 2, c.zAv + 4.45), P.AILERON);
        so.geo(new THREE.BoxGeometry(0.018, 0.105, 0.33), M.PLASTIQUE, 0x141518, new THREE.Matrix4().makeTranslation(s * 0.900, 1.088, c.zAv + 4.49), P.AILERON);
      }
      for (const x of [0.070, 0.190]) o.sortie(x, 0.268, 0.052, 0.05);
    },
  },
  sterling: { archesPleines: true,
    // Grand tourisme ramassé : bouche-ventouse noire très basse, petites optiques en amande, ouïe d'aile en flèche, filet rouge ondulé d'une aile à l'autre.
    profil: [[0.000, 0.561], [0.039, 0.626, 0.03], [0.245, 0.747, 0.1], [0.587, 0.877, 0.2], [0.982, 0.952, 0.2], [1.442, 0.987, 0.05], [1.833, 1.143, 0.2], [2.183, 1.253, 0.2], [2.484, 1.273, 0.3], [2.884, 1.233, 0.3], [3.385, 1.098, 0.3], [3.878, 0.997, 0.3], [4.220, 0.967, 0.1], [4.406, 0.977, 0.04], [4.465, 0.782]],
    ceinture: [[0.000, 0.591], [0.274, 0.727, 0.1], [0.607, 0.822, 0.2], [0.982, 0.882, 0.3], [1.532, 0.880, 0.3], [2.083, 0.877, 0.3], [2.684, 0.902, 0.3], [3.135, 0.957, 0.3], [3.585, 0.967, 0.3], [4.074, 0.937, 0.3], [4.406, 0.922, 0.05], [4.465, 0.772]],
    vitres: [[1.703, 0.897], [1.983, 1.032], [2.233, 1.133], [2.504, 1.168], [2.784, 1.151], [3.065, 1.093], [3.285, 1.012], [3.165, 0.987], [2.784, 0.924], [2.183, 0.896]],
    montants: [[2.904, 2.964, 0.022]], porte: 2.964,
    lunette: { dessus: [[-0.100, 1.360], [0.500, 1.320], [0.520, 0.822], [0.400, 0.548], [-0.100, 0.489]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur;
      // Amande sombre, deux projecteurs, petit trait de jour en crochet.
      const cote: Pt[] = rect(0, 0.60, 0.5, 0.95), amande: Pt[] = [[0.50, 0.642], [0.58, 0.610], [0.76, 0.625], [0.89, 0.675], [0.90, 0.715], [0.82, 0.738], [0.66, 0.715], [0.54, 0.678]];
      zone(-1, { face: amande, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.56, 0.642], [0.62, 0.625], [0.76, 0.640], [0.86, 0.682], [0.84, 0.715], [0.67, 0.698]], cote }, M.PHARE, 0x4e5661);
      for (const [x, y] of [[0.655, 0.664], [0.765, 0.680]] as const) zone(-1, { face: cercle(x, y, 0.028, 10), cote }, M.PHARE, BLANC);
      trait(-1, [[0.55, 0.648], [0.62, 0.622], [0.76, 0.636], [0.87, 0.682]], 0.012, M.PHARE, BLANC, cote);
      // La grande bouche : bord supérieur haut au centre, s'évase vers le bas, cernée d'une moulure gris foncé ; nid d'abeille.
      const coin: Pt[] = [[-0.1, 0.05], [0.44, 0.05], [0.10, 0.52], [-0.1, 0.52]];
      zone(-1, { face: [[-0.1, 0.140], [0.86, 0.140], [0.93, 0.190], [0.74, 0.355], [0.60, 0.470], [0.50, 0.490], [-0.1, 0.490]], cote: coin }, M.LAQUE, 0x2a2d32);
      zone(-1, { face: [[-0.1, 0.165], [0.76, 0.165], [0.82, 0.195], [0.68, 0.325], [0.565, 0.440], [0.48, 0.462], [-0.1, 0.462]], cote: coin }, M.PLASTIQUE, NOIR);
      for (const y of [0.25, 0.36]) trait(-1, [[-0.1, y], [0.76 - (y - 0.19) * 0.95, y]], 0.006, M.LAQUE, 0x343941, coin);
      zone(-1, { cote: [[-0.1, 0.02], [0.52, 0.02], [0.52, 0.165], [-0.1, 0.155]] }, M.LAQUE, NOIR);
      cr.plaque(-1, 0.300, 0.26, 0.052, P.PC_AV);
      flanc(-1, [[0.333, 0.520], [0.430, 0.535], [0.430, 0.555], [0.342, 0.542]], M.CLIGNO, 0xe8780e);
      // Lignes du grand capot-coquille.
      zone(-1, { dessus: [[0.300, 0.333], [0.312, 0.333], [0.600, 1.402], [0.585, 1.402]] }, M.PEINTURE, sombre(caisse, 0.65));
      // Ouïe d'aile en flèche, son pli qui file dans la porte.
      flanc(-1, [[1.262, 0.655], [1.422, 0.700], [1.602, 0.712], [1.582, 0.520], [1.402, 0.560]], M.PLASTIQUE, NOIR);
      flanc(-1, [[1.342, 0.640], [1.582, 0.655], [1.582, 0.625], [1.402, 0.600]], M.LAQUE, 0x3a3f47);
      flanc(-1, [[1.582, 0.500], [2.384, 0.590], [2.083, 0.500], [1.582, 0.470]], M.PEINTURE, sombre(caisse, 0.62));
      flanc(-1, [[1.222, 0.020], [3.245, 0.020], [3.185, 0.220], [2.584, 0.300], [1.582, 0.225], [1.242, 0.170]], M.LAQUE, GRIS_NOIR);
      zone(1, { dessus: [[-0.100, 1.440], [0.580, 1.380], [0.600, 0.783], [0.460, 0.489], [-0.100, 0.440]] }, M.LAQUE, NOIR);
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
    profil: [[0.000, 0.600], [0.051, 0.690, 0.03], [0.183, 0.775, 0.08], [0.458, 0.860, 0.2], [0.865, 0.925, 0.3], [1.327, 0.985, 0.05], [1.738, 1.227, 0.2], [2.128, 1.407, 0.2], [2.559, 1.475, 0.3], [2.970, 1.464, 0.3], [3.330, 1.391, 0.25], [3.722, 1.233, 0.2], [4.044, 1.069, 0.08], [4.480, 1.030, 0.05], [4.595, 0.900]],
    vitres: [[1.471, 0.915], [1.820, 1.126], [2.128, 1.284], [2.508, 1.360], [2.919, 1.357], [3.258, 1.293], [3.504, 1.176], [3.571, 1.092], [3.504, 0.991], [2.559, 0.945], [1.491, 0.892]],
    montants: [[2.529, 2.498, 0.050], [3.227, 3.248, 0.014]], porte: 2.529,
    visage: (o) => {
      const { zone, trait, flanc, cr } = o;
      // Optiques : lame anguleuse qui monte vers l'aile, trait de jour en crochet carré.
      const cote: Pt[] = [[-0.1, 0.5], [0.30, 0.5], [0.52, 0.80], [-0.1, 0.86]], face: Pt[] = [[0.42, 0.648], [0.54, 0.610], [0.82, 0.632], [1.1, 0.680], [1.1, 0.800], [0.80, 0.768], [0.46, 0.705]];
      zone(-1, { face, cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.50, 0.650], [0.80, 0.655], [0.90, 0.690], [0.88, 0.755], [0.78, 0.738], [0.52, 0.692]], cote }, M.CHROME, 0x646c77);
      zone(-1, { face: cercle(0.625, 0.684, 0.038, 12), cote }, M.PHARE, BLANC);
      trait(-1, [[0.56, 0.722], [0.70, 0.744], [0.72, 0.665], [0.90, 0.692]], 0.022, M.PHARE, BLANC, cote);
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
      flanc(-1, [[1.265, 0.690], [1.358, 0.780], [1.389, 0.560], [1.337, 0.560]], M.PLASTIQUE, NOIR);
      jupe(o, 1.327, 3.227, 0.185, M.LAQUE, 0x1a1c20);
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
      o.aile(4.182, 4.549, 1.335, 0.71, 0.034, M.PEINTURE, o.ca.couleur, [], 0.86, 0.006);
      for (const x of [0.545, 0.665]) o.sortie(x, 0.265, 0.050, 0.05);
    },
  },
  nevada: { archesPleines: true,
    creux: [[2.30, 0.66, 0.65, 0.10, 0.045], [1.45, 0.45, 0.35, 0.16, 0.040]],
    // Hypercar électrique : bouche en écusson, masques noirs d'angle, extracteur de capot, panneau noir derrière la roue avant, feux en ailes.
    profil: [[0, 0.490], [0.04, 0.545, 0.03], [0.25, 0.630, 0.1], [0.60, 0.735, 0.2], [0.95, 0.815, 0.2], [1.12, 0.860, 0.05], [1.55, 1.045, 0.2], [2.00, 1.175, 0.2], [2.38, 1.21, 0.4], [2.90, 1.170, 0.3], [3.40, 1.090, 0.3], [3.95, 0.980, 0.3], [4.55, 0.905, 0.05], [4.75, 0.840]],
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
    profil: COUPES.gt3rs.profil!.map(([d, y, r]) => [Math.min(4.55, d), (d > 4.35 && y < 0.88 ? y + 0.03 : y) * 0.985, r]),
    ceinture: COUPES.gt3rs.ceinture!.map(([d, y, r]) => [Math.min(4.55, d), y * 0.985, r]),
    vitres: COUPES.gt3rs.vitres!.map(([d, y]) => [d, y * 0.985]),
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
    pli: 0.006,
    ailes: [0.034, 0.11],
    torpilles: { crete: [[0, 0.48], [0.08, 0.545], [0.17, 0.63, 0.06], [0.30, 0.79, 0.09], [0.45, 0.875, 0.12], [0.75, 0.925, 0.25], [1.10, 0.955, 0.3], [1.55, 0.955]], ecart: [[0, 0.57], [0.6, 0.585, 0.3], [1.55, 0.66]], pied: 0.165, retombee: 0.10 },
    // Restauration à l'ancienne : phares ronds couchés dans le bout des ailes, pare-chocs fins, clignotants dessous, joncs chromés, poupe fuyante, deux sorties au centre.
    profil: [[0, 0.500], [0.04, 0.580, 0.03], [0.15, 0.655, 0.08], [0.55, 0.722, 0.25], [1.05, 0.800, 0.3], [1.476, 0.905, 0.04], [1.947, 1.232, 0.10], [2.28, 1.280, 0.30], [2.60, 1.266, 0.35], [2.90, 1.205, 0.35], [3.15, 1.106, 0.30], [3.36, 1.002, 0.25], [3.60, 0.888, 0.25], [3.83, 0.785, 0.2], [4.02, 0.694, 0.12], [4.14, 0.625, 0.05], [4.21, 0.560, 0.03], [4.25, 0.480]],
    ceinture: [[0, 0.50], [0.10, 0.572, 0.05], [0.285, 0.632, 0.04], [0.350, 0.765, 0.03], [0.42, 0.815, 0.08], [0.75, 0.848, 0.3], [1.18, 0.864, 0.3], [1.75, 0.862, 0.3], [2.40, 0.860, 0.3], [2.95, 0.866, 0.3], [3.35, 0.862, 0.25], [3.65, 0.808, 0.25], [3.95, 0.700, 0.2], [4.14, 0.605, 0.05], [4.25, 0.47]],
    vitres: [[1.720, 0.880], [2.010, 1.168], [2.14, 1.200], [2.45, 1.200], [2.72, 1.172], [2.92, 1.112], [3.09, 1.022], [3.205, 0.935], [3.20, 0.898], [3.12, 0.878]],
    montants: [[2.625, 2.735, 0.024], [1.965, 2.075, 0.008]], porte: 2.62, jonc: CHROME, cintre: [0.25, 0.08],
    lunette: { dessus: [[-0.1, 1.31], [0.44, 1.28], [0.52, 0.86], [0.44, 0.77], [-0.1, 0.74]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur;
      // Barrette sous les phares : veilleuse blanche, clignotant orange qui tourne sur l'aile.
      const bas: Pt[] = rect(-0.1, 0.46, 0.4, 0.7);
      zone(-1, { face: [[0.355, 0.478], [1.1, 0.478], [1.1, 0.592], [0.355, 0.592]], cote: bas }, M.CHROME, 0xb7bdc5);
      zone(-1, { face: [[0.368, 0.490], [0.522, 0.490], [0.522, 0.580], [0.368, 0.580]], cote: bas }, M.PHARE, 0xe4ecf6);
      zone(-1, { face: [[0.534, 0.490], [1.1, 0.490], [1.1, 0.580], [0.534, 0.580]], cote: bas }, M.CLIGNO, 0xe8780e);
      // Strie du verre.
      for (const x of [0.445]) zone(-1, { face: rect(x, x + 0.006, 0.492, 0.578), cote: bas }, M.CHROME, 0xa9b4c2);
      // Nez peint d'une barrette à l'autre, joint de capot, pare-chocs à filet noir dessous.
      trait(-1, [[-0.1, 0.448], [1.1, 0.448]], 0.008, M.PLASTIQUE, sombre(caisse, 0.45), rect(-0.1, 0.58, 0.3, 0.6));
      // Prise fine sous le pare-chocs, antibrouillards, lèvre noire.
      zone(-1, { face: [[-0.1, 0.205], [0.56, 0.205], [0.60, 0.285], [-0.1, 0.285]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[0.64, 0.210], [0.80, 0.220], [0.80, 0.290], [0.66, 0.285]] }, M.PLASTIQUE, NOIR);
      zone(-1, { cote: [[-0.1, 0.02], [0.56, 0.02], [0.56, 0.150], [-0.1, 0.165]] }, M.PLASTIQUE, NOIR);
      cr.plaque(-1, 0.345, 0.26, 0.050, P.PC_AV);
      // Capot : joints du phare au coin du pare-brise, bouchon de réservoir noir au milieu, grille au pied du pare-brise.
      zone(-1, { dessus: [[0.376, 0.14], [0.383, 0.14], [0.462, 1.44], [0.454, 1.44]] }, M.PLASTIQUE, NOIR);
      const bouchon = (r: number) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return [Math.cos(a) * r, 0.95 + Math.sin(a) * r] as Pt; });
      zone(-1, { dessus: bouchon(0.078) }, M.CHROME, 0xd3d8de); zone(-1, { dessus: bouchon(0.060) }, M.PLASTIQUE, 0x050506);
      zone(-1, { dessus: [[-0.1, 1.29], [0.30, 1.29], [0.30, 1.37], [-0.1, 1.37]] }, M.PLASTIQUE, NOIR);
      for (const d of [1.324]) zone(-1, { dessus: [[-0.1, d], [0.28, d], [0.28, d + 0.01], [-0.1, d + 0.01]] }, M.CHROME, 0x8b929b);
      flanc(-1, [[1.26, 0.170], [2.86, 0.170], [2.86, 0.186], [1.26, 0.186]], M.CHROME, 0xb7bdc5); jupe(o, 1.26, 2.86, 0.160, M.PLASTIQUE, NOIR);
      // Grille moteur au pied de la lunette.
      zone(1, { dessus: [[-0.1, 0.65], [0.40, 0.65], [0.38, 0.46], [-0.1, 0.44]] }, M.PLASTIQUE, NOIR);
      for (const d of [0.485, 0.535, 0.585]) zone(1, { dessus: [[-0.1, d], [0.38, d], [0.38, d + 0.014], [-0.1, d + 0.014]] }, M.CHROME, 0x8b929b);
      trait(1, [[-0.1, 0.640], [0.52, 0.640], [0.60, 0.655]], 0.005, M.PLASTIQUE, sombre(caisse, 0.35));
      zone(1, { face: rect(-0.1, 0.17, 0.662, 0.676) }, M.CHROME, 0xd3d8de);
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
      pharePot(o, 0.585, 0.722, 0.200, 0.112, 0.42, 0.26, 0.852);
      // Butoirs chromés du pare-chocs arrière.
      for (const x of [0.345]) pave(o, x, 0.470, 4.205, 0.050, 0.170, 0.055, M.ALU, 0xd3d8de);
      for (const x of [0.065]) o.sortie(x, 0.235, 0.045, 0.07);
    },
  },
  coupe: { ...coupe86(1.0095, 0.996),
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
      zone(-1, { face: [[0.415, 0.530], [0.47, 0.508], [0.72, 0.528], [0.90, 0.580], [1.1, 0.640], [1.1, 0.686], [0.82, 0.634], [0.58, 0.574]], cote }, M.LAQUE, GRIS_NOIR);
      zone(-1, { face: [[0.48, 0.522], [0.72, 0.540], [0.91, 0.594], [0.91, 0.632], [0.80, 0.618], [0.58, 0.569]], cote }, M.PHARE, 0x6d7580);
      for (const [x, y] of [[0.620, 0.552], [0.735, 0.573]] as const) zone(-1, { face: rect(x - 0.036, x + 0.036, y - 0.012, y + 0.013), cote }, M.PHARE, BLANC);
      trait(-1, [[0.435, 0.530], [0.48, 0.517], [0.73, 0.537], [0.95, 0.603]], 0.009, M.PHARE, BLANC, cote);
      // Bouche en sourire, coins creux avec feu de jour vertical.
      zone(-1, { face: [[-0.1, 0.190], [0.30, 0.196], [0.43, 0.232], [0.53, 0.305], [0.575, 0.392], [0.545, 0.412], [0.40, 0.398], [-0.1, 0.402]] }, M.PLASTIQUE, NOIR);
      trait(-1, [[-0.1, 0.424], [0.40, 0.420], [0.60, 0.438]], 0.006, M.PLASTIQUE, sombre(o.ca.couleur, 0.45));
      for (const y of [0.225, 0.255]) trait(-1, [[-0.1, y], [0.46, y]], 0.007, M.LAQUE, 0x343941);
      const coin: Pt[] = [[-0.1, 0.1], [0.34, 0.1], [0.24, 0.48], [-0.1, 0.48]];
      zone(-1, { face: [[0.665, 0.205], [0.86, 0.225], [0.88, 0.400], [0.83, 0.440], [0.765, 0.385], [0.70, 0.290]], cote: coin }, M.PLASTIQUE, NOIR);
      trait(-1, [[0.812, 0.262], [0.838, 0.405]], 0.014, M.CLIGNO, 0xffd9a0, coin);
      o.flanc(-1, [[0.36, 0.505], [0.47, 0.520], [0.47, 0.538], [0.37, 0.524]], M.CLIGNO, 0xe8780e);
      zone(-1, { cote: [[-0.1, 0.02], [0.46, 0.02], [0.46, 0.125], [-0.1, 0.145]] }, M.LAQUE, NOIR);
      cr.plaque(-1, 0.335, 0.26, 0.050, P.PC_AV);
      jupe(o, 1.12, 2.78, 0.145);
      // Feux : anneau rouge rond sur fond noir, pointe tendue vers l'aile.
      const fin: Pt[] = [[-0.1, 0.4], [0.27, 0.4], [0.33, 0.84], [-0.1, 0.86]];
      zone(1, { face: [[0.500, 0.702], [0.525, 0.654], [0.580, 0.637], [0.640, 0.655], [0.72, 0.680], [1.1, 0.712], [1.1, 0.744], [0.72, 0.752], [0.630, 0.762], [0.570, 0.767], [0.515, 0.748]], cote: fin }, M.LAQUE, 0x26090c);
      zone(1, { face: cercle(0.578, 0.702, 0.055, 20), cote: fin }, M.FEU, VIF); zone(1, { face: cercle(0.578, 0.702, 0.040, 18), cote: fin }, M.FEU, 0x4a0a0f); zone(1, { face: cercle(0.578, 0.702, 0.021, 14), cote: fin }, M.FEU, ROUGE);
      zone(1, { face: [[0.645, 0.688], [0.74, 0.698], [1.1, 0.722], [1.1, 0.735], [0.645, 0.726]], cote: fin }, M.FEU, VIF);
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
    profil: [[0.000, 0.236], [0.210, 0.547, 0.02], [0.236, 0.802, 0.02], [0.315, 0.837, 0.04], [0.945, 0.908, 0.2], [1.425, 0.963, 0.03], [1.971, 1.314, 0.06], [2.287, 1.344, 0.2], [2.824, 1.329, 0.06], [3.253, 0.988, 0.04], [3.463, 0.943, 0.05], [4.156, 0.928, 0.03], [4.208, 0.802, 0.02], [4.240, 0.451]],
    ceinture: [[0.000, 0.236], [0.210, 0.552, 0.02], [0.252, 0.787, 0.03], [0.945, 0.863, 0.2], [1.616, 0.888, 0.3], [2.575, 0.903, 0.3], [3.358, 0.918, 0.2], [4.156, 0.903, 0.03], [4.240, 0.451]],
    vitres: [[1.616, 0.933], [2.028, 1.259], [2.805, 1.274], [3.169, 0.978], [3.150, 0.948], [2.383, 0.933]],
    montants: [[2.62, 2.58, 0.042], [1.80, 1.80, 0.010]], porte: 2.575,
    lunette: { dessus: [[-0.100, 1.368], [0.520, 1.368], [0.560, 1.008], [-0.100, 1.008]] },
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
      flanc(-1, [[0.273, 0.650], [1.233, 0.740], [1.233, 0.846], [0.273, 0.760]], M.LAQUE, JAUNE); flanc(-1, [[1.233, 0.740], [4.303, 0.760], [4.303, 0.880], [1.233, 0.846]], M.LAQUE, JAUNE);
      flanc(-1, [[1.233, 0.020], [4.303, 0.020], [4.303, 0.330], [1.233, 0.330]], M.LAQUE, JAUNE);
      flanc(-1, [[2.599, 0.760], [2.728, 0.720], [2.728, 0.220], [2.575, 0.270]], M.PLASTIQUE, NOIR);
            // Capot : deux grilles, extracteurs.
      zone(-1, { dessus: rect(0.10, 0.34, 0.42, 0.56) }, M.PLASTIQUE, NOIR);
      for (const d of [0.90, 1.03]) zone(-1, { dessus: [[0.18, d], [0.52, d + 0.03], [0.52, d + 0.075], [0.18, d + 0.045]] }, M.PLASTIQUE, NOIR);
      // Arrière : deux grandes bouches grillagées, feux noircis aux coins, bouclier gris, bas jaune.
      zone(1, { face: rect(-0.1, 1.1, 0.800, 0.890) }, M.LAQUE, JAUNE);
      zone(1, { face: [[0.031, 0.600], [0.052, 0.580], [0.536, 0.580], [0.556, 0.600], [0.556, 0.760], [0.536, 0.782], [0.052, 0.782], [0.031, 0.760]] }, M.PLASTIQUE, NOIR);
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
      tube(o, 0.360, 0.235, 0.048, 0.050, [-1]);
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
      flanc(-1, [[1.036, 0.520], [1.156, 0.560], [1.156, 0.500], [1.096, 0.485]], M.PLASTIQUE, NOIR);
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
    creux: [[1.75, 0.50, 0.55, 0.16, 0.018]],
    ailes: [0.026, 0.08],
    // Berlinette de rallye : nez plongeant, grands phares sous bulle dans les ailes, paire de longue-portée plus bas, lunette enveloppante, croupe tombante.
    profil: [[0.000, 0.430], [0.041, 0.500, 0.03], [0.224, 0.582, 0.12], [0.610, 0.672, 0.25], [1.195, 0.765, 0.05], [1.481, 0.960, 0.1], [1.710, 1.075, 0.12], [1.977, 1.130, 0.25], [2.283, 1.105, 0.2], [2.626, 0.990, 0.25], [3.158, 0.800, 0.12], [3.474, 0.735, 0.25], [3.769, 0.675, 0.04], [3.830, 0.590, 0.02], [3.850, 0.400]],
    ceinture: [[0.000, 0.445], [0.110, 0.585, 0.06], [0.260, 0.680, 0.12], [0.560, 0.752, 0.25], [0.880, 0.752, 0.3], [1.242, 0.722, 0.3], [1.863, 0.730, 0.3], [2.531, 0.752, 0.3], [2.914, 0.785, 0.3], [3.372, 0.745, 0.3], [3.769, 0.665, 0.04], [3.850, 0.450]],
    vitres: [[1.386, 0.760], [1.691, 0.985], [1.882, 1.045], [2.302, 1.040], [2.550, 0.960], [2.741, 0.850], [2.703, 0.800], [2.245, 0.762]],
    montants: [[2.34, 2.28, 0.018], [1.62, 1.66, 0.010]], porte: 2.302,
    lunette: { dessus: [[-0.100, 1.529], [0.450, 1.510], [0.540, 1.128], [0.520, 0.855], [0.360, 0.727], [-0.100, 0.712]] },
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, V: Pt[] = [[-0.1, 0.3], [0.60, 0.3], [0.60, 0.9], [-0.1, 0.9]];
      // Bulle en goutte et grand phare rond.
      zone(-1, { face: [[0.445, 0.560], [0.480, 0.490], [0.55, 0.455], [0.635, 0.462], [0.695, 0.515], [0.715, 0.600], [0.700, 0.680], [0.62, 0.690], [0.52, 0.665]], cote: V }, M.CHROME, 0xa9b7c9);
      rond(-1, 0.580, 0.580, 0.100, 0.100, M.CHROME, 0xe2e7ec, 18, V); rond(-1, 0.580, 0.580, 0.086, 0.086, M.CHROME, 0xc3ccd6, 16, V); rond(-1, 0.580, 0.580, 0.060, 0.060, M.PHARE, 0xe8edf2, 16, V); rond(-1, 0.585, 0.572, 0.030, 0.028, M.CHROME, 0xb4bcc6, 10, V);
      zone(-1, { face: rect(0.60, 0.72, 0.418, 0.452), cote: V }, M.CLIGNO, 0xe8780e);
      // Prise d'air centrale noire, joint de capot.
      zone(-1, { face: [[-0.1, 0.290], [0.27, 0.290], [0.25, 0.425], [-0.1, 0.440]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.385, 0.412]) trait(-1, [[-0.1, y], [0.24, y - 0.006]], 0.006, M.LAQUE, 0x4a4f57);
      cr.plaque(-1, 0.265, 0.25, 0.050, P.PC_AV);
      const c0 = sombre(o.ca.couleur, 0.4);
      zone(-1, { dessus: [[-0.100, 0.305], [0.200, 0.311], [0.200, 0.317], [-0.100, 0.311]], face: rect(-0.1, 1, 0.5, 1) }, M.PLASTIQUE, c0);
      zone(-1, { dessus: [[0.200, 0.311], [0.360, 0.427], [0.450, 1.099], [0.443, 1.099], [0.353, 0.431], [0.197, 0.317]], face: rect(-0.1, 1, 0.5, 1) }, M.PLASTIQUE, c0);
      jupe(o, 1.099, 2.607, 0.150, M.PEINTURE, sombre(o.ca.couleur, 0.55));
      flanc(-1, [[1.176, 0.400], [1.190, 0.400], [1.209, 0.560], [1.190, 0.560]], M.PLASTIQUE, c0);
      // Arrière : feux rectangulaires cerclés, rouge et ambre ; ouïes d'aile ; plaque noire en retrait.
      zone(1, { face: rect(0.385, 0.655, 0.478, 0.585) }, M.CHROME, CHROME);
      zone(1, { face: rect(0.385, 0.537, 0.476, 0.594) }, M.FEU, VIF); zone(1, { face: rect(0.543, 0.648, 0.476, 0.594) }, M.CLIGNO, 0xe8780e);
      zone(1, { face: rect(-0.1, 0.29, 0.455, 0.600) }, M.PEINTURE, sombre(o.ca.couleur, 0.6));
      cr.plaque(1, 0.525, 0.24, 0.054, P.PC_AR);
      for (let i = 0; i < 4; i++) zone(1, { dessus: [[0.585 + i * 0.028, 0.54], [0.597 + i * 0.028, 0.54], [0.597 + i * 0.022, 0.74], [0.585 + i * 0.022, 0.74]] }, M.PLASTIQUE, NOIR);
      zone(1, { face: rect(-0.1, 1.1, 0.02, 0.235) }, M.PLASTIQUE, NOIR);
      zone(1, { dessus: [[0.300, 0.102], [0.306, 0.102], [0.416, 0.651], [0.410, 0.651]] }, M.PLASTIQUE, c0); zone(1, { dessus: [[-0.100, 0.097], [0.306, 0.097], [0.306, 0.103], [-0.100, 0.103]] }, M.PLASTIQUE, c0);
    },
    pieces: (o) => {
      const { so, c, m, carene } = o.ca, V3 = THREE.Vector3;
      // Longue-portée du nez, pare-chocs en deux ailes avec butoirs, attaches de capot.
      projecteur(o, 0.375, 0.478, 0.030, 0.070, 0.11);
      const tube = (pts: THREE.Vector3[], r: number, mat: number, coul: number, n = 10) => so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 6), mat, coul, new THREE.Matrix4());
      for (const s of [-1, 1]) {
        const av = (x: number) => new V3(s * x, 0.352, 0), ar = (x: number) => new V3(s * x, 0.365, 0);
        const surZ = (p: THREE.Vector3, sens: number) => { for (let i = 0; i <= 60; i++) { const z = sens < 0 ? c.zAv + i * 0.01 : c.zAv + m.L - i * 0.01; if (carene.flanc(z, p.y) >= Math.abs(p.x)) { p.z = z + sens * 0.022; return p; } } p.z = sens < 0 ? c.zAv + 0.6 : c.zAv + m.L - 0.6; return p; };
        tube([0.27, 0.40, 0.52, 0.62, 0.69].map((x) => surZ(av(x), -1)), 0.027, M.CHROME, CHROME); tube([0, 0.25, 0.45, 0.60, 0.68].map((x) => surZ(ar(x), 1)), 0.027, M.CHROME, CHROME);
        for (const [x, sens] of [[0.285, -1], [0.36, 1]] as const) { const p = surZ(sens < 0 ? av(x) : ar(x), sens); so.geo(new THREE.BoxGeometry(0.045, 0.125, 0.05), M.PLASTIQUE, NOIR, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z + sens * 0.012)); }
      }
      o.ca.bouches = [new Bouche(-0.30, 0.225, c.zAv + m.L + 0.03, 0.022)];
      so.geo(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 12).rotateX(Math.PI / 2), M.CHROME, CHROME, new THREE.Matrix4().makeTranslation(-0.30, 0.225, c.zAv + m.L - 0.05));
    },
  },
};
