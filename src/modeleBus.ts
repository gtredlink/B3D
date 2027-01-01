// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Autobus urbain à plancher bas du trafic : coque arrondie d'une seule peau, vrais passages de roue, vitrage continu et habitacle visible. */
import * as THREE from "three";
import { M, Soupe } from "./autoCoque.ts";
import { LETTRES } from "./modeleSecours.ts";

const NOIR = 0x0c0e11, BRUT = 0x1b1d21, BLANC = 0xeef0f1, ROUGE = 0xc4161c, AMBRE = 0xffa928;
const place = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);

/** Chiffres et lettres 5 × 7 de la girouette, une ligne de bits par rangée. */
const POLICE: Record<string, number[]> = {
  "1": [4, 12, 4, 4, 4, 4, 14], "2": [14, 17, 1, 6, 8, 16, 31], C: [14, 17, 16, 16, 16, 17, 14], E: [31, 16, 16, 30, 16, 16, 31], N: [17, 25, 21, 19, 17, 17, 17],
  T: [31, 4, 4, 4, 4, 4, 4], R: [30, 17, 17, 30, 20, 18, 17],
};

export interface CoteBus { L: number; l: number; h: number; av: number; ar: number; r: number }

/** Ce qui change d'un bus à l'autre ; sans style : le bus de la circulation. Le conduisible a son propre poste (`modeleSecours.ts`). */
export interface StyleBus { texte: string; portes: [number, number][]; montants: number[]; /** Début du compartiment moteur. */ moteur: number; sieges: number[]; barres: number[]; /** Bas des vitres latérales et haut du vitrage. */ ceinture: number; haut: number; poste: boolean; clim: [number, number] }

export function construireBus(so: Soupe, { L, l, h, av, ar, r }: CoteBus, teinte: number, style?: StyleBus) {
  const D = L / 2, w = l / 2, clair = (teinte >> 16) + ((teinte >> 8) & 255) + (teinte & 255) > 560;
  const livree = clair ? 0x1f7a6d : teinte; // une livrée blanche garde un bas de caisse coloré
  const boite = (sx: number, sy: number, sz: number, x: number, y: number, z: number, m: number, c: number, rx = 0) => so.geo(new THREE.BoxGeometry(sx, sy, sz, 1, 1, Math.max(1, Math.ceil(sz / 3))), m, c, place(x, y, z, rx));
  const BAS = 0.3, NEZ = 1.1, CEINT = style?.ceinture ?? NEZ, HAUT = style?.haut ?? 2.42, R = r + 0.09, SOL = CEINT - 0.1, montee = (y: number) => CEINT + 0.05 + ((y - 1.15) * (HAUT - CEINT - 0.05)) / 1.27;

  // --- Peau : des anneaux horizontaux (rectangles aux coins arrondis) empilés du bas de caisse au toit.
  // [hauteur, retrait latéral, avancée du nez vers l'arrière, retrait de la poupe]
  const A: [number, number, number, number][] = [
    [BAS, 0.03, 0.05, 0.05], [0.4, 0, 0.01, 0.01], [0.62, 0, 0, 0], [0.86, 0, 0, 0], ...(CEINT > NEZ ? [[NEZ, 0, 0.008, 0], [NEZ + 0.05, 0, 0.012, 0]] as [number, number, number, number][] : []), [CEINT, 0, 0.012, 0], [CEINT + 0.05, 0.004, 0.018, 0.004], [montee(1.55), 0.01, 0.05, 0.012],
    [montee(2.0), 0.02, 0.1, 0.024], [HAUT, 0.032, 0.16, 0.036], [HAUT + 0.06, 0.034, 0.17, 0.038], [HAUT + 0.32, 0.045, 0.2, 0.05], [h - 0.15, 0.065, 0.225, 0.07], [h - 0.06, 0.13, 0.28, 0.13], [h - 0.012, 0.25, 0.4, 0.25], [h, 0.42, 0.6, 0.42],
  ];
  // Abscisses des flancs : arcs de roue finement découpés, montants de baies et portes sur des colonnes exactes.
  const portes: [number, number][] = style?.portes ?? [[-D + 0.42, -D + 1.6], [-0.75, 0.6]], RC = 0.34;
  const zs = new Set<number>();
  for (const a of [av, ar]) for (let k = 0; k <= 14; k++) zs.add(+(a - R * Math.cos((Math.PI * k) / 14)).toFixed(3));
  for (const [a, b] of portes) for (const z of [a, a + 0.05, (a + b) / 2 - 0.025, (a + b) / 2 + 0.025, b - 0.05, b]) zs.add(+z.toFixed(3));
  const FIN = style?.moteur ?? 3.75, montants = (style?.montants ?? [-D + 1.68, -2.35, -0.83, 0.68, 2.2, 3.75]).map((z) => +z.toFixed(3));
  for (const z of montants) { zs.add(z); zs.add(+(z + 0.07).toFixed(3)); }
  for (const z of [-D + RC, D - RC]) zs.add(+z.toFixed(3));
  const Z = [...zs].sort((a, b) => a - b).filter((z) => z >= -D + RC - 1e-6 && z <= D - RC + 1e-6);
  const NC = 5, NF = 6;
  /** Contour à droite, du milieu du nez au milieu de la poupe, pour un anneau. */
  const contour = ([, dx, zn, zp]: [number, number, number, number]) => {
    const pts: [number, number][] = [], X = w - dx, z0 = -D + zn, z1 = D - zp;
    for (let i = 0; i < NF; i++) { const u = i / NF; pts.push([(X - RC) * u, z0 + 0.05 * u * u]); } // nez légèrement bombé
    for (let k = 0; k < NC; k++) { const a = (Math.PI / 2) * (k / NC); pts.push([X - RC + RC * Math.sin(a), z0 + 0.05 + (RC - 0.05) * (1 - Math.cos(a))]); }
    const za = z0 + RC, zb = z1 - RC, Z0 = -D + RC, Z1 = D - RC;
    for (const z of Z) pts.push([X, za + ((z - Z0) / (Z1 - Z0)) * (zb - za)]);
    for (let k = 1; k <= NC; k++) { const a = (Math.PI / 2) * (k / NC); pts.push([X - RC + RC * Math.cos(a), zb + RC * Math.sin(a)]); }
    for (let i = 1; i <= NF; i++) pts.push([(X - RC) * (1 - i / NF), z1]);
    return pts;
  };
  const C = A.map(contour), n = C[0].length, i0 = NF + NC, i1 = i0 + Z.length - 1;
  const arche = (z: number) => { let y = 0; for (const a of [av, ar]) { const d = R * R - (z - a) ** 2; if (d > 1e-6) y = Math.max(y, r + Math.sqrt(d)); } return y; };
  const P = A.map((a, j) => C[j].map(([x, z]) => {
    const g = arche(z), y = a[0] < CEINT && g > BAS && Math.abs(z) < D - RC ? CEINT - ((CEINT - a[0]) * (CEINT - Math.max(g, BAS))) / (CEINT - BAS) : a[0];
    return [x, y, z];
  }));
  const normale = (j: number, i: number) => {
    const a = P[j][Math.max(0, i - 1)], b = P[j][Math.min(n - 1, i + 1)], c = P[Math.max(0, j - 1)][i], d = P[Math.min(A.length - 1, j + 1)][i];
    const t = [b[0] - a[0], 0, b[2] - a[2]], v = [d[0] - c[0], Math.max(0.01, d[1] - c[1]), d[2] - c[2]];
    const N = [t[1] * v[2] - t[2] * v[1], t[2] * v[0] - t[0] * v[2], t[0] * v[1] - t[1] * v[0]], k = Math.hypot(...N) || 1;
    return j === A.length - 1 ? [0, 1, 0] : N.map((q) => -q / k);
  };
  const nor = P.map((_, j) => P[j].map((_, i) => normale(j, i)));
  const dans = (z: number, a: number, b: number) => z > a - 1e-4 && z < b + 1e-4;
  /** Matière d'une maille : flanc droit s = 1 (portes côté trottoir), gauche s = -1. */
  const matiere = (j: number, i: number, s: number): [number, number] => {
    const y = (A[j][0] + A[j + 1][0]) / 2, z = i >= i0 && i < i1 ? (Z[i - i0] + Z[i - i0 + 1]) / 2 : 0, flanc = i >= i0 && i < i1;
    const vitre = y > CEINT + 0.05 && y < HAUT, face = i < i0 - 2, dos = i >= i1 + 2;
    if (y < 0.4) return [M.PLASTIQUE, BRUT];
    if (flanc && s > 0) for (const [a, b] of portes) if (dans(z, a, b)) {
      const cadre = z < a + 0.05 || z > b - 0.05 || Math.abs(z - (a + b) / 2) < 0.026;
      if (y < HAUT + 0.06) return cadre || y < 0.62 || (y > CEINT && y < CEINT + 0.05) || y > HAUT ? [M.LAQUE, NOIR] : [M.VERRE, 0];
    }
    if (face) return y > NEZ && y < HAUT ? [M.VERRE, 0] : y > HAUT && y < h - 0.15 ? [M.LAQUE, NOIR] : y > h - 0.15 ? [M.PEINTURE, BLANC] : [M.PEINTURE, livree];
    if (dos) return y > montee(1.5) && y < HAUT ? [M.LAQUE, NOIR] : [M.PEINTURE, livree];
    if (i < i0) return y > NEZ && y < HAUT + 0.3 ? [M.LAQUE, NOIR] : y > HAUT ? [M.PEINTURE, BLANC] : [M.PEINTURE, livree]; // montants d'angle avant
    if (i >= i1) return [M.PEINTURE, livree];
    if (z > FIN) return [M.PEINTURE, livree]; // compartiment moteur
    if (y > CEINT && y < CEINT + 0.05 || y > HAUT && y < HAUT + 0.06) return [M.LAQUE, NOIR];
    if (vitre) return montants.some((q) => dans(z, q, q + 0.07)) ? [M.LAQUE, NOIR] : [M.VERRE, 0];
    return y > HAUT ? [M.PEINTURE, BLANC] : [M.PEINTURE, livree];
  };
  const sommet = (j: number, i: number, s: number) => { const p = P[j][i], q = nor[j][i]; return [s * p[0], p[1], p[2], s * q[0], q[1], q[2], 0, 0, 0]; };
  for (const s of [-1, 1]) for (let j = 0; j < A.length - 1; j++) for (let i = 0; i < n - 1; i++) {
    const [m, c] = matiere(j, i, s), a = sommet(j, i, s), b = sommet(j, i + 1, s), d = sommet(j + 1, i, s), e = sommet(j + 1, i + 1, s);
    so.facette(a, b, e, m, c); so.facette(a, e, d, m, c);
  }
  // Toit plat, entre les deux bords arrondis.
  const J = A.length - 1;
  for (let i = 0; i < n - 1; i++) { const a = sommet(J, i, -1), b = sommet(J, i, 1), c = sommet(J, i + 1, 1), d = sommet(J, i + 1, -1); so.facette(a, b, c, M.PEINTURE, BLANC); so.facette(a, c, d, M.PEINTURE, BLANC); }

  // --- Passages de roue, plancher, habitacle
  for (const a of [av, ar]) for (const s of [-1, 1]) {
    so.geo(new THREE.CylinderGeometry(R, R, 0.42, 18, 1, true, 0, Math.PI), M.PLASTIQUE, NOIR, place(s * (w - 0.22), r, a, 0, 0, Math.PI / 2).multiply(new THREE.Matrix4().makeRotationY(0)));
    const hp = Math.max(0.85, SOL - 0.24); boite(0.02, hp, 2 * R, s * (w - 0.43), 0.255 + hp / 2, a, M.PLASTIQUE, NOIR);
    so.geo(new THREE.TorusGeometry(R + 0.012, 0.02, 5, 20, Math.PI), M.PLASTIQUE, BRUT, place(s * (w - 0.004), r, a, 0, Math.PI / 2, 0)); // jonc d'aile
  }
  boite(l - 0.92, 0.12, L - 0.5, 0, 0.36, 0, M.PLASTIQUE, BRUT); boite(style ? l - 0.03 : l - 0.2, 0.05, L - 2, 0, SOL, 0.6, M.PLASTIQUE, 0x30343a);
  boite(style ? l - 0.08 : l - 0.3, 0.03, L - 1.2, 0, HAUT + 0.08, 0.2, M.PLASTIQUE, 0xd9dcdf);
  const siege = (x: number, z: number, c: number) => { boite(0.42, 0.1, 0.4, x, SOL + 0.12, z, M.TISSU, c); boite(0.3, 0.09, 0.3, x, SOL + 0.05, z, M.PLASTIQUE, BRUT); boite(0.42, 0.62, 0.08, x, SOL + 0.42, z + 0.2, M.TISSU, c, 0.12); };
  for (const z of style?.sieges ?? [-2.9, -2.05, -1.2, 1.0, 1.85, 2.7, 3.45]) for (const s of [-1, 1]) { siege(s * (w - 0.38), z, livree); siege(s * (w - 0.83), z, livree); }
  for (const z of style?.barres ?? [-3.3, -0.8, 0.65]) for (const s of [-1, 1]) so.geo(new THREE.CylinderGeometry(0.018, 0.018, HAUT - SOL, 6), M.LAQUE, 0xf0b429, place(s * 0.4, SOL + (HAUT - SOL) / 2, z));
  // Poste de conduite, à gauche.
  if (style?.poste !== false) {
    siege(-w + 0.62, -D + 1.15, BRUT); boite(l - 0.4, 0.22, 0.42, 0, 1.06, -D + 0.42, M.PLASTIQUE, BRUT);
  so.geo(new THREE.TorusGeometry(0.22, 0.018, 6, 18), M.PLASTIQUE, NOIR, place(-w + 0.62, 1.3, -D + 0.68, -0.9, 0, 0));
  }

  // --- Nez : girouette, essuie-glaces, optiques, calandre, rétroviseurs en antenne
  const zN = (y: number) => { let k = 0; while (k < A.length - 2 && A[k + 1][0] < y) k++; const t = (y - A[k][0]) / (A[k + 1][0] - A[k][0]); return -D + A[k][2] + (A[k + 1][2] - A[k][2]) * t; };
  const texte = style?.texte ?? "12 CENTRE", pas = 0.026, larg = texte.length * 6 * pas;
  [...texte].forEach((c, q) => (POLICE[c] ?? LETTRES[c])?.forEach((bits, ry) => { for (let b = 0; b < 5; b++) if (bits & (16 >> b)) {
    const x = larg / 2 - (q * 6 + b) * pas, y = HAUT + 0.28 - ry * pas, z = zN(y) - 0.012, u = 0.011, nn = [0, 0, -1, 0, 0, 0], v = (dx: number, dy: number) => [x + dx * u, y + dy * u, z, ...nn];
    so.facette(v(1, -1), v(-1, -1), v(-1, 1), M.PHARE, AMBRE); so.facette(v(1, -1), v(-1, 1), v(1, 1), M.PHARE, AMBRE);
  } }));
  for (const s of [-1, 1]) boite(0.02, 0.95, 0.02, s * 0.3, 1.62, zN(1.62) - 0.02, M.PLASTIQUE, NOIR, 0.09);
  boite(l * 0.6, 0.12, 0.03, 0, 1.0, -D + 0.012, M.LAQUE, NOIR); // bandeau sous pare-brise
  boite(l * 0.5, 0.14, 0.03, 0, 0.5, -D + 0.012, M.PLASTIQUE, NOIR); boite(0.5, 0.11, 0.02, 0, 0.7, -D - 0.005, M.PLASTIQUE, 0xf2f2ee);
  for (const s of [-1, 1]) {
    // Bloc optique noir : deux projecteurs ronds, feu de jour et clignotant.
    const x = s * (w - 0.42), rot = s * -0.12;
    so.geo(new THREE.BoxGeometry(0.52, 0.24, 0.06), M.LAQUE, NOIR, place(x, 0.76, -D + 0.055, 0, rot, 0));
    for (const dx of [-0.13, 0.05]) so.geo(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 16), M.PHARE, 0xf4f6f8, place(x + s * dx, 0.77, -D + 0.02 + (s * dx > 0 === s > 0 ? 0.012 : 0), Math.PI / 2, 0, 0));
    so.geo(new THREE.BoxGeometry(0.1, 0.12, 0.03), M.CLIGNO, 0, place(x + s * 0.19, 0.77, -D + 0.045, 0, rot * 2, 0));
    so.geo(new THREE.BoxGeometry(0.44, 0.016, 0.03), M.PHARE, 0xffffff, place(x, 0.655, -D + 0.022, 0, rot, 0));
    // Rétroviseur suspendu au bout d'un bras cintré.
    so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(s * (w - 0.14), 2.56, -D + 0.32), new THREE.Vector3(s * (w + 0.06), 2.58, -D + 0.05), new THREE.Vector3(s * (w + 0.12), 2.34, -D - 0.08)]), 8, 0.024, 6), M.PLASTIQUE, NOIR);
    so.geo(new THREE.CapsuleGeometry(0.095, 0.24, 3, 10), M.PLASTIQUE, NOIR, place(s * (w + 0.12), 2.12, -D - 0.08));
    so.geo(new THREE.BoxGeometry(0.15, 0.32, 0.006), M.CHROME, 0x8fa0b0, place(s * (w + 0.12), 2.12, -D + 0.014));
    // Poupe : feux ronds empilés dans une colonne noire.
    const xa = s * (w - 0.3);
    boite(0.17, 0.72, 0.03, xa, 1.12, D + 0.002, M.LAQUE, NOIR);
    for (const [y, m, c] of [[1.38, M.CLIGNO, 0], [1.2, M.FEU, ROUGE], [1.02, M.FEU, ROUGE], [0.86, M.PLASTIQUE, 0xe9ebee]] as const) so.geo(new THREE.CylinderGeometry(0.066, 0.066, 0.03, 16), m, c, place(xa, y, D + 0.018, Math.PI / 2, 0, 0));
    boite(0.12, 0.05, 0.02, s * (w - 0.3), 2.62, D - 0.03, M.FEU, ROUGE);
  }
  // Trappe moteur à persiennes, plaque, pare-chocs.
  for (let k = 0; k < 6; k++) boite(l - 1.0, 0.035, 0.03, 0, 0.72 + k * 0.075, D + 0.004, M.PLASTIQUE, NOIR);
  boite(0.5, 0.11, 0.02, 0, 1.28, D + 0.01, M.PLASTIQUE, 0xf2f2ee); boite(l - 0.3, 0.16, 0.05, 0, 0.47, D - 0.005, M.PLASTIQUE, BRUT);
  // Toit : climatisation et réservoirs sous capots carénés, bien plus étroits que le pavillon.
  const capot = (z: number, lg: number, lt: number, ht: number) => { const g = new THREE.CylinderGeometry(0.5, 0.62, 1, 4, 1).rotateY(Math.PI / 4).scale(lt * 1.14, ht, lg * 1.14).toNonIndexed(); g.computeVertexNormals(); so.geo(g, M.PEINTURE, BLANC, place(0, h + ht / 2 - 0.01, z)); };
  const [c0, c1] = style?.clim ?? [-1.9, 2.2]; capot(c0, 2.2, 1.6, 0.2); capot(c1, 2.6, 1.5, 0.16);
  for (const x of [-0.35, 0.35]) so.geo(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 18), M.PLASTIQUE, BRUT, place(x, h + 0.2, c0));
}
