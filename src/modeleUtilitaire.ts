/** Camion porteur, camping-car et grand fourgon du trafic : peaux galbées d'un seul tenant, vrais passages de roue, cabine vitrée et habitée. */
import * as THREE from "three";
import { teteTrafic } from "./autoConducteur.ts";
import { M, Soupe } from "./autoCoque.ts";

const NOIR = 0x0c0e11, BRUT = 0x1b1d21, ROUGE = 0xc4161c, ALU = 0xc3c8ce, VERRE_PHARE = 0xdde4ea;
const place = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);

export interface CoteLourd { L: number; l: number; h: number }
export interface Essieux { av: number; ar: number; r: number }

/** Anneau horizontal : hauteur, retrait du flanc, recul du nez, retrait de la poupe. */
export type Anneau = [y: number, dx: number, zn: number, zp: number];
export type Zone = "face" | "coinAv" | "flanc" | "coinAr" | "dos";
export interface Peau {
  z0: number; z1: number; w: number; A: Anneau[];
  /** Rayons des angles avant et arrière. */
  rav: number; rar: number;
  /** Lignes verticales franches : portes, vitres, joints. */
  zs?: number[];
  arches?: number[]; R?: number; r?: number; ceinture?: number;
  toit: [number, number]; fond?: [number, number];
  /** `u` : sur une face, 0 au milieu et 1 à l'angle. */
  matiere(y: number, z: number, zone: Zone, s: number, u: number): [number, number];
}

/** Empile les anneaux du bas de caisse au toit. Une colonne de flanc reste à sa place et s'arrête au montant de pare-brise. */
export function peau(so: Soupe, p: Peau) {
  const { z0, z1, w, A, rav, rar } = p, NC = 5, NF = 8, zs = new Set<number>();
  const ajoute = (z: number) => { if (z > z0 + rav && z < z1 - rar) zs.add(+z.toFixed(3)); };
  for (let k = 0; k <= 12; k++) ajoute(z0 + rav + 1e-3 + (z1 - rar - z0 - rav - 2e-3) * (k / 12));
  for (const a of p.arches ?? []) for (let k = 0; k <= 14; k++) ajoute(a - p.R! * Math.cos((Math.PI * k) / 14));
  for (const z of p.zs ?? []) ajoute(z);
  const Z = [z0 + rav, ...[...zs].sort((a, b) => a - b), z1 - rar];
  const contour = ([, dx, zn, zp]: Anneau) => {
    const pts: [number, number][] = [], X = w - dx, a0 = z0 + zn, a1 = z1 - zp, b = 0.05;
    for (let i = 0; i < NF; i++) { const u = i / NF; pts.push([(X - rav) * u, a0 + b * u * u]); }
    for (let k = 0; k < NC; k++) { const a = (Math.PI / 2) * (k / NC); pts.push([X - rav + rav * Math.sin(a), a0 + b + (rav - b) * (1 - Math.cos(a))]); }
    for (const z of Z) pts.push([X, Math.min(a1 - rar, Math.max(a0 + rav, z))]);
    for (let k = 1; k <= NC; k++) { const a = (Math.PI / 2) * (k / NC); pts.push([X - rar + rar * Math.cos(a), a1 - rar + rar * Math.sin(a)]); }
    for (let i = 1; i <= NF; i++) pts.push([(X - rar) * (1 - i / NF), a1]);
    return pts;
  };
  const C = A.map(contour), n = C[0].length, i0 = NF + NC, i1 = i0 + Z.length - 1, bas = A[0][0], ceint = p.ceinture ?? 0;
  const arche = (z: number) => { let y = 0; for (const a of p.arches ?? []) { const d = p.R! ** 2 - (z - a) ** 2; if (d > 1e-6) y = Math.max(y, p.r! + Math.sqrt(d)); } return y; };
  const P = A.map((a, j) => C[j].map(([x, z], i) => {
    const g = i >= i0 && i <= i1 ? arche(z) : 0;
    return [x, a[0] < ceint && g > bas ? ceint - ((ceint - a[0]) * (ceint - g)) / (ceint - bas) : a[0], z];
  }));
  const nor = P.map((_, j) => P[j].map((_, i) => {
    let g = i - 1, d = i + 1; // colonnes confondues au montant : on prend le voisin suivant
    while (g > 0 && Math.hypot(P[j][g][0] - P[j][i][0], P[j][g][2] - P[j][i][2]) < 1e-4) g--;
    while (d < n - 1 && Math.hypot(P[j][d][0] - P[j][i][0], P[j][d][2] - P[j][i][2]) < 1e-4) d++;
    const a = P[j][Math.max(0, g)], b = P[j][Math.min(n - 1, d)], c = P[Math.max(0, j - 1)][i], e = P[Math.min(A.length - 1, j + 1)][i];
    const t = [b[0] - a[0], 0, b[2] - a[2]], v = [e[0] - c[0], Math.max(0.01, e[1] - c[1]), e[2] - c[2]];
    const N = [t[1] * v[2] - t[2] * v[1], t[2] * v[0] - t[0] * v[2], t[0] * v[1] - t[1] * v[0]], k = Math.hypot(...N) || 1;
    return N.map((q) => -q / k);
  }));
  const sommet = (j: number, i: number, s: number) => { const q = P[j][i], m = nor[j][i]; return [s * q[0], q[1], q[2], s * m[0], m[1], m[2], 0, 0, 0]; };
  for (const s of [-1, 1]) for (let j = 0; j < A.length - 1; j++) for (let i = 0; i < n - 1; i++) {
    const zone: Zone = i < NF ? "face" : i < i0 ? "coinAv" : i < i1 ? "flanc" : i < i1 + NC ? "coinAr" : "dos";
    const z = zone === "flanc" ? (Z[i - i0] + Z[i - i0 + 1]) / 2 : 0, u = zone === "face" ? (i + 0.5) / NF : zone === "dos" ? 1 - (i - i1 - NC + 0.5) / NF : (zone === "coinAv" ? i - NF : i1 + NC - i) / NC;
    const [m, c] = p.matiere((A[j][0] + A[j + 1][0]) / 2, z, zone, s, u), a = sommet(j, i, s), b = sommet(j, i + 1, s), d = sommet(j + 1, i, s), e = sommet(j + 1, i + 1, s);
    so.facette(a, b, e, m, c); so.facette(a, e, d, m, c);
  }
  const plat = (j: number, ny: number, [m, c]: [number, number]) => {
    const v = (i: number, s: number) => [s * P[j][i][0], P[j][i][1], P[j][i][2], 0, ny, 0, 0, 0, 0];
    for (let i = 0; i < n - 1; i++) { so.facette(v(i, -1), v(i, 1), v(i + 1, 1), m, c); so.facette(v(i, -1), v(i + 1, 1), v(i + 1, -1), m, c); }
  };
  plat(A.length - 1, 1, p.toit);
  if (p.fond) plat(0, -1, p.fond);
  /** Retrait du flanc et recul du nez à une hauteur donnée. */
  const lire = (y: number, q: 1 | 2 | 3) => { let k = 0; while (k < A.length - 2 && A[k + 1][0] < y) k++; const t = Math.min(1, Math.max(0, (y - A[k][0]) / (A[k + 1][0] - A[k][0]))); return A[k][q] + (A[k + 1][q] - A[k][q]) * t; };
  return { x: (y: number) => w - lire(y, 1), nez: (y: number) => z0 + lire(y, 2), dos: (y: number) => z1 - lire(y, 3) };
}

export const outils = (so: Soupe) => ({
  boite: (sx: number, sy: number, sz: number, x: number, y: number, z: number, m: number, c: number, rx = 0, ry = 0, rz = 0) => so.geo(new THREE.BoxGeometry(sx, sy, sz), m, c, place(x, y, z, rx, ry, rz)),
  /** Cylindre couché selon x (roue, réservoir : « z » pour le coucher en long). */
  tube: (rayon: number, long: number, x: number, y: number, z: number, m: number, c: number, sens: "x" | "z" = "x", n = 18) => so.geo(new THREE.CylinderGeometry(rayon, rayon, long, n), m, c, place(x, y, z, sens === "z" ? Math.PI / 2 : 0, 0, sens === "x" ? Math.PI / 2 : 0)),
  galbe: (rayon: number, long: number, x: number, y: number, z: number, m: number, c: number, rx = 0, rz = 0) => so.geo(new THREE.CapsuleGeometry(rayon, long, 4, 12), m, c, place(x, y, z, rx, 0, rz)),
});

/** Conducteur, volant, tableau de bord et deux sièges. `y` : assise, `z` : dossier. */
function poste(so: Soupe, larg: number, y: number, z: number, avant: number, veste: number) {
  const { boite, galbe } = outils(so), x = -larg * 0.25;
  for (const s of [-1, 1]) { boite(0.5, 0.14, 0.5, s * larg * 0.25, y - 0.05, z - 0.25, M.TISSU, BRUT); boite(0.48, 0.66, 0.12, s * larg * 0.25, y + 0.3, z + 0.02, M.TISSU, BRUT, 0.14); boite(0.26, 0.18, 0.09, s * larg * 0.25, y + 0.74, z + 0.09, M.TISSU, BRUT, 0.14); }
  galbe(0.17, 0.26, x, y + 0.28, z - 0.17, M.TISSU, veste, 0.1);
  for (const s of [-1, 1]) galbe(0.052, 0.42, x + s * 0.2, y + 0.32, z - 0.38, M.TISSU, veste, 1.25);
  teteTrafic(so, x, y + 0.72, z - 0.2, veste >> 3);
  so.geo(new THREE.TorusGeometry(0.21, 0.018, 6, 20), M.PLASTIQUE, NOIR, place(x, y + 0.26, z - 0.64, -0.75, 0, 0));
  boite(larg - 0.24, 0.24, 0.36, 0, y + 0.1, (avant + z - 0.72) / 2, M.PLASTIQUE, BRUT);
}

export function passageRoue(so: Soupe, w: number, z: number, r: number, R: number, jonc = BRUT) {
  for (const s of [-1, 1]) {
    so.geo(new THREE.CylinderGeometry(R, R, 0.4, 18, 1, true, 0, Math.PI), M.PLASTIQUE, NOIR, place(s * (w - 0.21), r, z, 0, 0, Math.PI / 2));
    so.geo(new THREE.BoxGeometry(0.02, R + r - 0.36, 2 * R), M.PLASTIQUE, NOIR, place(s * (w - 0.41), (R + r + 0.36) / 2, z));
    so.geo(new THREE.TorusGeometry(R + 0.01, 0.02, 5, 20, Math.PI), M.PLASTIQUE, jonc, place(s * (w - 0.006), r, z, 0, Math.PI / 2, 0));
  }
}

/**
 * Plateaux tournés vers le sol, cachés dans la caisse : l'ombre portée ne retient que l'envers des faces, et une caisse sans fond laisserait passer le soleil.
 * De dessus, on ne les voit pas. `z0`, `z1` : bouts ; `ys` : hauteurs.
 */
export function fondsOmbre(so: Soupe, larg: number, z0: number, z1: number, ...ys: number[]) {
  for (const y of ys) so.geo(new THREE.PlaneGeometry(larg, z1 - z0), M.PLASTIQUE, NOIR, place(0, y, (z0 + z1) / 2, Math.PI / 2));
}

export const entre = (v: number, a: number, b: number) => v > a && v < b;

export function construireUtilitaire(so: Soupe, modele: "porteur" | "campingcar" | "fourgon", c: CoteLourd, teinte: number): Essieux {
  const { L, l, h } = c, D = L / 2;
  if (modele === "porteur") fondsOmbre(so, l - 0.1, -D + 0.12, D - 0.06, 1.0, h * 0.5); else if (modele === "fourgon") { fondsOmbre(so, l - 0.12, -D + 0.12, D - 0.06, 0.55); fondsOmbre(so, l - 0.3, -D + 1.5, D - 0.1, h - 0.2); }
  else { fondsOmbre(so, l - 0.14, -D + 0.14, D - 0.06, 0.55); fondsOmbre(so, l - 0.16, -D + 2.2, D - 0.1, h * 0.5, h - 0.3); }
  return modele === "porteur" ? porteur(so, c, teinte) : modele === "campingcar" ? campingcar(so, c, teinte) : fourgon(so, c, teinte);
}

/** Porteur de livraison urbaine : cabine avancée galbée, déflecteur, châssis visible, caisse à profils d'aluminium et portes battantes. */
function porteur(so: Soupe, { L, l, h }: CoteLourd, coul: number): Essieux {
  const { boite, tube, galbe } = outils(so), D = L / 2, w = l / 2, r = 0.48, R = r + 0.1, av = -D + 1.3, ar = D - 1.75, zc = -D + 2.0;
  const p0 = av + 0.02, vit: [number, number] = [-D + 0.5, -D + 1.52], wc = w - 0.03;
  // Cabine.
  const cab = peau(so, {
    z0: -D, z1: zc, w: wc, rav: 0.3, rar: 0.12, arches: [av], R, r, ceinture: 1.2, zs: [...vit, -D + 0.36, -D + 0.374, -D + 1.6, -D + 1.614, p0],
    A: [[0.4, 0.05, 0.07, 0.04], [0.48, 0.01, 0.015, 0], [0.7, 0, 0, 0], [0.71, 0, 0.004, 0], [0.93, 0, 0.006, 0], [0.94, 0, 0.01, 0], [1.2, 0, 0.016, 0], [1.42, 0.004, 0.034, 0], [1.47, 0.008, 0.045, 0], [1.8, 0.03, 0.11, 0.006], [2.22, 0.066, 0.2, 0.012], [2.27, 0.07, 0.215, 0.014], [2.42, 0.095, 0.28, 0.03], [2.52, 0.15, 0.38, 0.08], [2.57, 0.25, 0.54, 0.18], [2.585, 0.4, 0.75, 0.32]],
    toit: [M.PEINTURE, coul],
    matiere: (y, z, zone, _s, u) => {
      if (y < 0.7) return zone === "face" || zone === "coinAv" ? [M.PLASTIQUE, BRUT] : [M.PLASTIQUE, NOIR];
      if ((zone === "face" && u > 0.72 || zone === "coinAv" && u < 0.62) && entre(y, 0.71, 0.93)) return zone === "coinAv" && u > 0.35 ? [M.CLIGNO, 0] : [M.PHARE, VERRE_PHARE];
      if (zone === "face" && entre(y, 0.93, 1.2) && u < 0.72 || zone === "face" && entre(y, 0.71, 0.93)) return [M.LAQUE, NOIR];
      if (zone === "face" && entre(y, 1.47, 2.22)) return [M.VERRE, 0];
      if (zone === "face" && y > 1.42 && y < 2.3) return [M.LAQUE, NOIR];
      if (zone === "coinAv" && entre(y, 1.47, 2.22)) return [M.LAQUE, NOIR];
      if (zone === "flanc") {
        if (y < 2.3 && y > 0.7 && (entre(z, -D + 0.36, -D + 0.374) || entre(z, -D + 1.6, -D + 1.614))) return [M.LAQUE, NOIR];
        if (entre(z, ...vit)) { if (entre(y, 1.47, 2.22)) return [M.VERRE, 0]; if (entre(y, 1.42, 2.27)) return [M.LAQUE, NOIR]; }
      }
      return [M.PEINTURE, coul];
    },
  });
  passageRoue(so, wc, av, r, R);
  poste(so, 2 * wc, 1.32, -D + 1.42, -D + 0.18, 0x274b6d);
  boite(2 * wc - 0.2, 0.05, 1.75, 0, 1.08, -D + 1.05, M.PLASTIQUE, NOIR);
  // Calandre à lames, plaque, essuie-glaces, marchepied, poignée, rétroviseurs en deux miroirs.
  for (let k = 0; k < 3; k++) boite(1.36, 0.028, 0.03, 0, 1.0 + k * 0.065, -D + 0.012, M.ALU, 0x8d949c);
  boite(0.52, 0.11, 0.02, 0, 0.58, -D - 0.002, M.PLASTIQUE, 0xf2f2ee);
  for (const x of [-0.62, 0.12]) boite(0.72, 0.016, 0.02, x + 0.1, 1.54, cab.nez(1.54) - 0.004, M.PLASTIQUE, NOIR, 0, 0, 0.12);
  for (const s of [-1, 1]) {
    boite(0.2, 0.05, 0.48, s * (wc - 0.1), 0.56, -D + 0.52, M.ALU, 0x7d848c);
    boite(0.03, 0.035, 0.17, s * (wc + 0.008), 1.3, -D + 1.44, M.PLASTIQUE, NOIR);
    for (const y of [1.72, 2.24]) so.geo(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 6), M.PLASTIQUE, NOIR, place(s * (wc + 0.1), y, -D + 0.24, 0, 0, Math.PI / 2 + s * 0.15));
    galbe(0.09, 0.34, s * (wc + 0.21), 2.0, -D + 0.24, M.PLASTIQUE, NOIR);
    boite(0.13, 0.4, 0.012, s * (wc + 0.21), 2.0, -D + 0.335, M.ALU, 0xaab4bd);
    boite(0.12, 0.04, 0.03, s * 0.75, 2.5, cab.nez(2.5) - 0.02, M.PHARE, 0xffd9a0);
  }
  // Déflecteur de toit.
  peau(so, {
    z0: -D + 0.5, z1: zc - 0.02, w: wc - 0.17, rav: 0.26, rar: 0.06, A: [[2.54, 0, 0, 0], [2.7, 0.01, 0.2, 0], [2.88, 0.03, 0.5, 0], [2.98, 0.08, 0.76, 0], [3.02, 0.2, 0.95, 0.03]],
    toit: [M.PEINTURE, coul], matiere: () => [M.PEINTURE, coul],
  });
  // Châssis : longerons, essieu, réservoir, batterie, barres latérales, bavettes.
  for (const s of [-1, 1]) boite(0.09, 0.2, L - 2.3, s * 0.42, 0.82, 1.0, M.PLASTIQUE, BRUT);
  tube(0.055, l - 0.5, 0, r, ar, M.PLASTIQUE, NOIR); tube(0.17, 0.34, 0, r, ar, M.PLASTIQUE, NOIR, "z");
  for (const s of [-1, 1]) tube(r - 0.005, 0.22, s * (w - 0.5), r, ar, M.PLASTIQUE, 0x141518, "x", 24); // roue jumelée intérieure
  tube(0.27, 0.95, w - 0.34, 0.68, -0.72, M.ALU, ALU, "z", 20); for (const z of [-1.0, -0.44]) tube(0.276, 0.04, w - 0.34, 0.68, z, M.PLASTIQUE, NOIR, "z", 20);
  boite(0.44, 0.44, 0.6, -w + 0.34, 0.7, -0.85, M.PLASTIQUE, BRUT);
  for (const s of [-1, 1]) {
    for (const y of [0.52, 0.78]) boite(0.03, 0.1, ar - R - 0.1 - 0.05 - (s > 0 ? -0.1 : -0.4), s * (w - 0.05), y, ((ar - R - 0.1) + (s > 0 ? -0.1 : -0.4)) / 2, M.ALU, 0x9aa1a8);
    boite(0.38, 0.4, 0.02, s * (w - 0.3), 0.52, ar + R + 0.06, M.PLASTIQUE, NOIR);
    // Garde-boue arrière cintré.
    so.geo(new THREE.CylinderGeometry(R - 0.03, R - 0.03, 0.5, 18, 1, true, Math.PI * 0.1, Math.PI * 0.8), M.PLASTIQUE, BRUT, place(s * (w - 0.3), r, ar, 0, 0, Math.PI / 2));
  }
  // Caisse : panneaux blancs, cadre d'aluminium, livrée à la couleur de la cabine.
  const b0 = zc + 0.1, b1 = D - 0.03, y0 = 1.09, lg = b1 - b0, zm = (b0 + b1) / 2, H = h - y0;
  boite(l, 0.1, lg, 0, y0 - 0.03, zm, M.ALU, 0x8a9199);
  boite(l - 0.02, H, lg - 0.02, 0, y0 + H / 2, zm, M.LAQUE, 0xeceef0);
  for (const s of [-1, 1]) {
    tube(0.045, lg, s * (w - 0.03), h - 0.02, zm, M.ALU, ALU, "z", 10);
    for (const z of [b0 + 0.02, b1 - 0.02]) so.geo(new THREE.CylinderGeometry(0.045, 0.045, H, 10), M.ALU, ALU, place(s * (w - 0.03), y0 + H / 2, z));
    // Bande oblique et filet sur le flanc.
    const x = s * (w - 0.005), n = s;
    const quad = (q: [number, number][], c: number) => { const v = q.map(([z, y]) => [x, y, z, n, 0, 0, 0, 0, 0]); so.facette(v[0], v[1], v[2], M.LAQUE, c); so.facette(v[0], v[2], v[3], M.LAQUE, c); };
    quad([[b0 + 0.06, y0 + 0.08], [b0 + 1.0, y0 + 0.08], [b0 + 1.95, h - 0.08], [b0 + 0.06, h - 0.08]], coul);
    quad([[b0 + 1.12, y0 + 0.08], [b0 + 1.24, y0 + 0.08], [b0 + 2.19, h - 0.08], [b0 + 2.07, h - 0.08]], coul);
    for (let z = b0 + 0.5; z < b1 - 0.3; z += 0.95) boite(0.012, 0.045, 0.1, s * (w + 0.004), y0 - 0.03, z, M.CLIGNO, 0); // réflecteurs latéraux
  }
  tube(0.045, l - 0.06, 0, h - 0.02, b0 + 0.02, M.ALU, ALU, "x", 10); tube(0.045, l - 0.06, 0, h - 0.02, b1 - 0.02, M.ALU, ALU, "x", 10);
  // Portes battantes à quatre barres de verrouillage.
  boite(0.014, H - 0.12, 0.012, 0, y0 + H / 2, D - 0.03, M.PLASTIQUE, NOIR);
  for (const x of [-0.78, -0.26, 0.26, 0.78]) {
    so.geo(new THREE.CylinderGeometry(0.018, 0.018, H - 0.08, 8), M.ALU, 0xaeb5bc, place(x, y0 + H / 2, D - 0.012));
    boite(0.24, 0.03, 0.03, x + (x < 0 ? 0.1 : -0.1), y0 + 0.72, D + 0.004, M.ALU, 0x9098a0);
  }
  for (const s of [-1, 1]) for (const y of [0.25, 0.95, 1.65]) boite(0.13, 0.05, 0.03, s * (w - 0.09), y0 + y, D - 0.014, M.ALU, 0x8d949c);
  // Barre anti-encastrement, feux, plaque, gabarits hauts.
  boite(l - 0.24, 0.13, 0.07, 0, 0.56, D - 0.12, M.PLASTIQUE, BRUT); boite(l - 0.2, 0.17, 0.05, 0, 0.88, D - 0.06, M.PLASTIQUE, NOIR);
  for (const s of [-1, 1]) {
    boite(0.08, 0.36, 0.06, s * 0.42, 0.7, D - 0.14, M.PLASTIQUE, BRUT);
    boite(0.2, 0.12, 0.03, s * (w - 0.24), 0.88, D - 0.03, M.FEU, ROUGE); boite(0.12, 0.12, 0.03, s * (w - 0.42), 0.88, D - 0.03, M.CLIGNO, 0); boite(0.08, 0.12, 0.03, s * (w - 0.53), 0.88, D - 0.03, M.PLASTIQUE, 0xe9ebee);
    boite(0.12, 0.035, 0.02, s * (w - 0.18), h - 0.05, D - 0.002, M.FEU, ROUGE);
  }
  boite(0.52, 0.11, 0.02, 0, 0.88, D - 0.028, M.PLASTIQUE, 0xf2f2ee);
  return { av, ar, r };
}

/** Nez de grand fourgon européen : bouclier, capot court plongeant, pare-brise très incliné. `k` : hauteur du toit de cabine. */
export const nezFourgon = (toit: number, poupe = 0): Anneau[] => [
  [0.3, 0.05, 0.09, 0.05], [0.38, 0.01, 0.02, 0.01], [0.6, 0, 0, 0], [0.61, 0, 0.004, 0], [0.8, 0, 0.02, 0], [0.81, 0, 0.024, 0], [1.03, 0.004, 0.09, 0], [1.08, 0.008, 0.13, 0], [1.13, 0.012, 0.2, 0], [1.22, 0.014, 0.48, 0], [1.29, 0.016, 0.78, 0.002], [1.32, 0.018, 0.86, 0.004],
  [1.6, 0.034, 1.08, 0.012 + poupe], [toit - 0.36, 0.062, 1.5 * ((toit - 0.36 - 1.32) / 0.75) * 0.44 + 0.86, 0.03 + poupe], [toit - 0.31, 0.066, 1.56 * ((toit - 0.36 - 1.32) / 0.75) * 0.44 + 0.86, 0.033 + poupe],
];

/** Matière du nez, commune au fourgon et au camping-car. */
export function matiereNez(coul: number, hautVitre: number) {
  return (y: number, zone: Zone, u: number): [number, number] | null => {
    const devant = zone === "face" || zone === "coinAv";
    if (y < 0.6) return devant ? [M.PLASTIQUE, BRUT] : null;
    if (!devant) return null;
    if (entre(y, 0.81, 1.08) && (zone === "face" ? u > 0.76 : u < 0.78)) return zone === "coinAv" && u > 0.55 ? [M.CLIGNO, 0] : [M.PHARE, VERRE_PHARE];
    if (zone === "face" && entre(y, 0.61, 0.8) && u < 0.86) return [M.LAQUE, NOIR];
    if (y > 1.32 && y < hautVitre) return zone === "face" ? [M.VERRE, 0] : u < 0.5 ? [M.LAQUE, NOIR] : [M.PEINTURE, coul];
    if (entre(y, 1.29, 1.33)) return [M.PLASTIQUE, NOIR];
    return null;
  };
}

export function detailsNez(so: Soupe, D: number, w: number, nez: (y: number) => number, zMir: number) {
  const { boite, galbe } = outils(so);
  boite(0.52, 0.11, 0.02, 0, 0.48, -D + 0.004, M.PLASTIQUE, 0xf2f2ee);
  for (let k = 0; k < 2; k++) boite(w * 1.3, 0.022, 0.02, 0, 0.67 + k * 0.07, -D + 0.006, M.ALU, 0x9299a1);
  boite(w * 1.25, 0.03, 0.03, 0, 0.88, -D + 0.05, M.PLASTIQUE, NOIR);
  for (const x of [-0.5, 0.14]) boite(0.66, 0.016, 0.02, x + 0.1, 1.38, nez(1.38) - 0.006, M.PLASTIQUE, NOIR, 0, 0, 0.1);
  for (const s of [-1, 1]) {
    boite(0.16, 0.05, 0.06, s * (w + 0.05), 1.4, zMir, M.PLASTIQUE, NOIR);
    galbe(0.095, 0.2, s * (w + 0.15), 1.55, zMir, M.PLASTIQUE, NOIR); boite(0.14, 0.28, 0.012, s * (w + 0.15), 1.55, zMir + 0.095, M.ALU, 0xaab4bd);
    boite(0.02, 0.04, 0.12, s * (w - 0.002), 1.05, -D + 1.02, M.CLIGNO, 0);
  }
}

/** Grand fourgon tôlé : toit haut, porte latérale à rail, deux portes arrière, feux verticaux dans les angles. */
function fourgon(so: Soupe, { L, l, h }: CoteLourd, coul: number): Essieux {
  const { boite } = outils(so), D = L / 2, w = l / 2, r = 0.35, R = r + 0.075, av = -D + 0.98, ar = D - 1.0, hv = h - 0.36;
  const porte: [number, number] = [-D + 1.32, -D + 2.28], coul0: [number, number] = [porte[1] + 0.06, porte[1] + 1.2], nez = matiereNez(coul, hv), A = nezFourgon(h);
  const rec = A[A.length - 1][2];
  const joints = [porte[0], porte[1], coul0[1]], vit: [number, number] = [-D + 1.38, porte[1] - 0.08];
  const c = peau(so, {
    z0: -D, z1: D, w, rav: 0.28, rar: 0.12, arches: [av, ar], R, r, ceinture: 1.03, zs: [...joints.flatMap((z) => [z, z + 0.012]), ...vit, ...Array.from({ length: 9 }, (_, k) => -D + 1.1 + k * 0.1)],
    A: [...A, [h - 0.2, 0.085, rec + 0.16, 0.05], [h - 0.08, 0.13, rec + 0.4, 0.08], [h - 0.02, 0.24, rec + 0.68, 0.17], [h, 0.42, rec + 1.0, 0.35]],
    toit: [M.PEINTURE, coul],
    matiere: (y, z, zone, s, u) => {
      const q = nez(y, zone, u); if (q) return q;
      if (y < 0.6) return [M.PLASTIQUE, zone === "flanc" && y > 0.38 ? BRUT : NOIR];
      if (zone === "flanc") {
        if (entre(z, porte[0], porte[1] - 0.08) && entre(y, 1.32, hv)) return [M.VERRE, 0];
        if (y < hv + 0.05 && (entre(z, porte[1], porte[1] + 0.012) || entre(z, porte[0], porte[0] + 0.012) && y < 1.32 || s > 0 && entre(z, coul0[1], coul0[1] + 0.012))) return [M.LAQUE, NOIR];
        if (z < porte[0] && entre(y, 1.32, hv)) return [M.LAQUE, NOIR];
      }
      if (zone === "coinAr") { if (entre(y, 0.8, 1.1)) return [M.FEU, ROUGE]; if (entre(y, 1.1, 1.3)) return [M.CLIGNO, 0]; if (entre(y, 1.3, 1.62)) return [M.FEU, ROUGE]; }
      return [M.PEINTURE, coul];
    },
  });
  for (const a of [av, ar]) passageRoue(so, w, a, r, R);
  detailsNez(so, D, w, c.nez, porte[0] + 0.08);
  poste(so, l, 1.02, porte[1] - 0.18, c.nez(1.32) + 0.1, 0x6b3a2a);
  boite(l - 0.16, h - 0.62, 0.03, 0, 0.3 + (h - 0.5) / 2, porte[1] + 0.05, M.PLASTIQUE, 0x2a2d32); boite(l - 0.12, 0.06, L - 0.3, 0, 0.36, 0, M.PLASTIQUE, NOIR);
  for (const s of [-1, 1]) {
    boite(0.024, 0.036, 0.16, s * (w + 0.004), 1.14, porte[1] - 0.14, M.PLASTIQUE, NOIR);
    boite(0.03, 0.07, ar - av - 2 * R - 0.12, s * (c.x(0.72) + 0.004), 0.7, (av + ar) / 2, M.PLASTIQUE, BRUT); // baguette de protection
    boite(0.03, 0.03, 0.1, s * (w - 0.004), 1.75, D - 0.2, M.PLASTIQUE, NOIR);
  }
  boite(0.02, 0.05, 1.35, c.x(1.45) + 0.004, 1.45, coul0[1] + 0.72, M.PLASTIQUE, NOIR); boite(0.024, 0.036, 0.16, w + 0.002, 1.14, coul0[0] + 0.14, M.PLASTIQUE, NOIR);
  // Portes arrière.
  boite(0.012, h - 0.85, 0.012, 0, 0.62 + (h - 0.85) / 2, D - 0.004, M.LAQUE, NOIR, -0.012); boite(0.05, 0.2, 0.03, 0.07, 1.16, D + 0.006, M.PLASTIQUE, NOIR); boite(0.52, 0.11, 0.02, -0.42, 0.98, D + 0.006, M.PLASTIQUE, 0xf2f2ee);
  for (const s of [-1, 1]) for (const y of [0.85, 1.5, 2.0]) boite(0.09, 0.06, 0.03, s * (w - 0.2), y, c.dos(y) + 0.006, M.PLASTIQUE, NOIR);
  boite(l - 0.1, 0.16, 0.1, 0, 0.5, D - 0.02, M.PLASTIQUE, BRUT); boite(0.3, 0.03, 0.02, 0, h - 0.17, D - 0.04, M.FEU, ROUGE);
  return { av, ar, r };
}

/** Camping-car à capucine : cabine de fourgon, cellule aux angles ronds, baies affleurantes, lanterneaux et store. */
function campingcar(so: Soupe, { L, l, h }: CoteLourd, coul: number): Essieux {
  const { boite, tube } = outils(so), D = L / 2, w = l / 2, wc = w - 0.1, r = 0.35, R = r + 0.075, av = -D + 0.98, ar = D - 1.55, CEL = 0xf1f0ea, clair = (coul >> 16) + ((coul >> 8) & 255) + (coul & 255) > 560;
  const cab = 0xf4f4f1, deco = clair ? 0x3a5f86 : coul, zCel = -D + 2.12, hv = 1.98, nez = matiereNez(cab, hv), A = nezFourgon(hv + 0.36), porte: [number, number] = [-D + 1.3, -D + 2.06];
  const c = peau(so, {
    z0: -D, z1: zCel + 0.3, w: wc, rav: 0.28, rar: 0.06, arches: [av], R, r, ceinture: 1.03, zs: [porte[0], porte[0] + 0.012, porte[1], porte[1] - 0.06, ...Array.from({ length: 9 }, (_, k) => -D + 1.1 + k * 0.1)],
    A, toit: [M.PEINTURE, cab],
    matiere: (y, z, zone, _s, u) => {
      const q = nez(y, zone, u); if (q) return q;
      if (y < 0.6) return [M.PLASTIQUE, BRUT];
      if (zone === "flanc") {
        if (entre(z, porte[0], porte[1] - 0.06) && entre(y, 1.32, hv)) return [M.VERRE, 0];
        if (entre(z, porte[0], porte[0] + 0.012) && y < 1.32 || z < porte[0] && entre(y, 1.32, hv)) return [M.LAQUE, NOIR];
      }
      return [M.PEINTURE, cab];
    },
  });
  passageRoue(so, wc, av, r, R);
  detailsNez(so, D, wc, c.nez, porte[0] + 0.08);
  poste(so, 2 * wc, 1.0, porte[1] - 0.14, c.nez(1.32) + 0.1, 0x3c6b52);
  for (const s of [-1, 1]) boite(0.024, 0.036, 0.15, s * (wc + 0.004), 1.14, porte[1] - 0.14, M.PLASTIQUE, NOIR);
  // Cellule.
  const baies: [number, number][] = [[zCel + 0.42, zCel + 1.42], [D - 1.5, D - 0.62]], pc: [number, number] = [zCel + 1.75, zCel + 2.4], yb: [number, number] = [1.62, 2.14];
  const cel = peau(so, {
    z0: zCel, z1: D, w, rav: 0.1, rar: 0.2, arches: [ar], R, r, ceinture: 0.98,
    zs: [...baies.flatMap(([a, b]) => [a, a + 0.04, b - 0.04, b]), pc[0], pc[0] + 0.012, pc[1], pc[1] - 0.012],
    A: [[0.36, 0.03, 0, 0.05], [0.44, 0, 0, 0.01], [0.62, 0, 0, 0], [0.63, 0, 0, 0], [0.98, 0, 0, 0], [1.12, 0, 0, 0], [1.2, 0, 0, 0], [1.26, 0, 0, 0], [yb[0] - 0.04, 0, 0, 0.004], [yb[0], 0, 0, 0.005], [yb[1], 0.004, 0, 0.012], [yb[1] + 0.04, 0.005, 0, 0.014], [h - 0.16, 0.012, 0, 0.03], [h - 0.06, 0.05, 0, 0.08], [h - 0.015, 0.13, 0, 0.18], [h, 0.24, 0, 0.3]],
    toit: [M.PEINTURE, CEL],
    matiere: (y, z, zone, s, u) => {
      if (y < 0.62) return [M.PLASTIQUE, 0x9da3a8];
      if (zone === "flanc") {
        if (s > 0 && y < 2.3 && (entre(z, pc[0], pc[0] + 0.012) || entre(z, pc[1] - 0.012, pc[1]))) return [M.LAQUE, 0x8d9399];
        for (const [a, b] of baies) if (entre(z, a, b) && entre(y, yb[0] - 0.04, yb[1] + 0.04)) return entre(z, a + 0.04, b - 0.04) && entre(y, ...yb) ? [M.LAQUE, 0x1a2329] : [M.PLASTIQUE, NOIR];
      }
      if (zone === "dos" && u < 0.62 && entre(y, yb[0] - 0.04, yb[1] + 0.04)) return entre(y, ...yb) && u < 0.55 ? [M.LAQUE, 0x1a2329] : [M.PLASTIQUE, NOIR];
      if (zone === "coinAr" || zone === "dos" && u > 0.9) { if (entre(y, 0.63, 0.98)) return [M.FEU, ROUGE]; if (entre(y, 0.98, 1.12)) return [M.CLIGNO, 0]; }
      if (zone === "face") return [M.PEINTURE, CEL];
      if (entre(y, 1.12, 1.2)) return [M.LAQUE, deco]; if (entre(y, 1.2, 1.26)) return [M.LAQUE, 0xb9bec4];
      return [M.PEINTURE, CEL];
    },
  });
  passageRoue(so, w, ar, r, R, 0x9da3a8);
  // Capucine : elle surplombe le pare-brise et rejoint la cellule d'un seul galbe.
  peau(so, {
    z0: -D + 0.72, z1: zCel + 0.3, w: w - 0.004, rav: 0.36, rar: 0.04, zs: [-D + 1.35, -D + 1.39, -D + 1.86, -D + 1.9],
    A: [[2.0, 0.09, 0.62, 0], [2.04, 0.02, 0.36, 0], [2.14, 0, 0.12, 0], [2.26, 0, 0.02, 0], [2.3, 0, 0.01, 0], [2.52, 0.004, 0.02, 0], [2.56, 0.006, 0.03, 0], [h - 0.16, 0.012, 0.1, 0], [h - 0.06, 0.05, 0.22, 0], [h - 0.015, 0.13, 0.38, 0], [h, 0.24, 0.6, 0]],
    toit: [M.PEINTURE, CEL], fond: [M.PEINTURE, 0xc9c9c4],
    matiere: (y, z, zone) => (zone === "flanc" && entre(y, 2.26, 2.56) && entre(z, -D + 1.35, -D + 1.9) ? (entre(y, 2.3, 2.52) && entre(z, -D + 1.39, -D + 1.86) ? [M.LAQUE, 0x1a2329] : [M.PLASTIQUE, NOIR]) : zone !== "dos" && entre(y, 2.04, 2.14) ? [M.LAQUE, deco] : [M.PEINTURE, CEL]),
  });
  // Porte de cellule, store, soute, échelle, lanterneaux, antenne.
  boite(0.02, 0.05, 0.13, w + 0.004, 1.34, pc[0] + 0.12, M.PLASTIQUE, NOIR); boite(0.012, 0.36, 0.36, w + 0.001, 1.92, (pc[0] + pc[1]) / 2, M.LAQUE, 0x1a2329);
  tube(0.06, 2.6, w + 0.02, h - 0.24, zCel + 1.75, M.PLASTIQUE, 0xe4e5e2, "z", 12); boite(0.3, 0.05, 0.5, w - 0.1, 0.36, (pc[0] + pc[1]) / 2, M.PLASTIQUE, BRUT);
  boite(0.012, 0.34, 0.6, -w - 0.001, 0.82, zCel + 0.9, M.PLASTIQUE, 0xd9dad6);
  for (const x of [0.62, 0.92]) so.geo(new THREE.CylinderGeometry(0.016, 0.016, 1.5, 8), M.ALU, ALU, place(-x, 2.05, D + 0.06)); for (let k = 0; k < 6; k++) tube(0.013, 0.3, -0.77, 1.4 + k * 0.26, D + 0.06, M.ALU, ALU, "x", 8);
  for (const y of [1.36, 2.7]) for (const x of [0.62, 0.92]) boite(0.03, 0.03, 0.12, -x, y, D + 0.01, M.ALU, ALU);
  for (const [z, q] of [[-D + 1.7, 0.5], [zCel + 1.5, 0.62], [D - 1.1, 0.42]]) { boite(q, 0.07, q, 0, h + 0.03, z, M.PLASTIQUE, 0x3a3f45); boite(q - 0.08, 0.03, q - 0.08, 0, h + 0.075, z, M.LAQUE, 0x59626a); }
  boite(0.95, 0.03, 1.3, 0.35, h + 0.03, zCel + 2.7, M.LAQUE, 0x16223a);
  boite(0.52, 0.11, 0.02, 0, 0.82, cel.dos(0.82) + 0.008, M.PLASTIQUE, 0xf2f2ee); boite(l - 0.16, 0.18, 0.08, 0, 0.48, D, M.PLASTIQUE, 0x9da3a8); boite(0.34, 0.03, 0.02, 0, h - 0.2, D - 0.02, M.FEU, ROUGE);
  boite(l - 0.4, 0.1, L - 1.6, 0, 0.42, 0.4, M.PLASTIQUE, NOIR);
  return { av, ar, r };
}
