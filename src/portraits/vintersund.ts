// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits Vintersund : break carré 5 cyl turbo (1995), coupé 2+2 chromé à ailerons fins (années 60), SUV familial à feux en T couché. */
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Outils, Portrait, Pt } from "../autoPortraits.ts";
import { BLANC, CHROME, GRENAT, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const R = (a0: number, a1: number, b0: number, b1: number): Pt[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
const AMBRE = 0xe8780e, ALU_CLAIR = 0xc9cfd6, SOMBRE_GRIS = 0x26292e;
const fonce = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex();

/** Boîte symétrique (`x = 0` : centrale). */
function boite(o: Outils, x: number, y: number, d: number, lx: number, ly: number, lz: number, mat: number, coul: number, piece = 0, rot: readonly [number, number, number] = [0, 0, 0]) {
  const { so, c } = o.ca;
  const g = () => new THREE.BoxGeometry(lx, ly, lz);
  for (const s of x ? [-1, 1] : [1]) so.geo(g(), mat, coul, new THREE.Matrix4().compose(V(s * x, y, c.zAv + d), new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], s * rot[1], s * rot[2])), V(1, 1, 1)), piece);
}

/** Pavé arrondi (superellipsoïde) symétrique. */
function pave(o: Outils, x: number, y: number, d: number, lx: number, ly: number, lz: number, mat: number, coul: number, piece = 0, rot: readonly [number, number, number] = [0, 0, 0], e = 0.32, n = 8, nh = 6) {
  const { so, c } = o.ca, g = new THREE.SphereGeometry(1, n, nh), p = g.getAttribute("position"), puis = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let i = 0; i < p.count; i++) p.setXYZ(i, (puis(p.getX(i)) * lx) / 2, (puis(p.getY(i)) * ly) / 2, (puis(p.getZ(i)) * lz) / 2);
  g.computeVertexNormals();
  for (const s of x ? [-1, 1] : [1]) so.geo(g.clone(), mat, coul, new THREE.Matrix4().compose(V(s * x, y, c.zAv + d), new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], s * rot[1], s * rot[2])), V(1, 1, 1)), piece);
}

/** Rétroviseur ancré sur la porte via `carene.surFlanc` (glace dégagée de la coquille bombée). */
function retro(o: Outils, d: number, y: number, lx: number, ly: number, lz: number, mat: number, coul: number, bras = 0.048, dy = 0.025) {
  const { carene, c } = o.ca, x = carene.surFlanc(c.zAv + d, y, V(0, 0, 0)).x;
  boite(o, x + bras / 2, y + dy * 0.4, d, bras + 0.05, 0.028, 0.05, M.PLASTIQUE, NOIR, P.RETRO);
  pave(o, x + bras + lx / 2 - 0.01, y + dy + ly * 0.28, d, lx, ly, lz, mat, coul, P.RETRO, [0, 0.14, 0], 0.38);
  boite(o, x + bras + lx / 2 - 0.008, y + dy + ly * 0.28, d + lz / 2 + 0.002, lx * 0.80, ly * 0.74, 0.006, M.CHROME, 0x7b8998, P.RETRO, [0, 0.14, 0]);
}

/** Poignée de porte ancrée sur le flanc. */
function poignee(o: Outils, d: number, y: number, lg = 0.16, ht = 0.026, mat: number = M.PEINTURE, coul = o.ca.couleur, ep = 0.022) {
  const { carene, c } = o.ca, x = carene.surFlanc(c.zAv + d, y, V(0, 0, 0)).x;
  boite(o, x + 0.001, y, d, 0.008, ht + 0.018, lg + 0.02, M.PLASTIQUE, NOIR, P.PORTE);
  pave(o, x + ep / 2, y + 0.003, d, ep, ht, lg, mat, coul, P.PORTE, [0, 0, 0], 0.4, 8, 4);
}

/** Baguette profilée suivie sur `carene.surFlanc`. */
function baguette(o: Outils, pts: readonly Pt[], ht: number, ep: number, mat: number, coul: number, pas = 0.28) {
  const { so, c, carene } = o.ca, L: Pt[] = [], p = V(0, 0, 0);
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / pas));
    for (let k = i ? 1 : 0; k <= n; k++) L.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  for (const s of [-1, 1]) {
    let prec: number[][] | null = null;
    for (const [d, y] of L) {
      const z = c.zAv + d, hB = carene.surFlanc(z, y - ht / 2, p).x, hH = carene.surFlanc(z, y + ht / 2, p).x;
      const S = (x: number, yy: number, nx: number, ny: number) => [s * x, yy, z, s * nx, ny, 0, 0, 0, 0];
      const cur = [S(hB - 0.008, y - ht / 2, 0, -1), S(hB + ep, y - ht / 2, 0, -1), S(hB + ep, y - ht / 2, 1, 0), S(hH + ep, y + ht / 2, 1, 0), S(hH + ep, y + ht / 2, 0, 1), S(hH - 0.008, y + ht / 2, 0, 1)];
      if (prec) for (const k of [0, 2, 4]) { so.facette(prec[k], cur[k], cur[k + 1], mat, coul); so.facette(prec[k], cur[k + 1], prec[k + 1], mat, coul); }
      prec = cur;
    }
  }
}

/** Pare-chocs rapporté épousant le profil horizontal via `carene.surFace` / `surFlanc`. */
function parechoc(o: Outils, sens: number, section: readonly Pt[], cote: number, mat: number, coul: number, x0 = 0, x1 = 0, piece?: number) {
  const { so, c, carene } = o.ca, ym = section.reduce((s, p) => s + p[1], 0) / section.length, z0 = sens < 0 ? c.zAv : c.zAr, pc = piece ?? (sens < 0 ? P.PC_AV : P.PC_AR);
  const pts: THREE.Vector3[] = [], xm = x1 || Math.min(carene.surFlanc(z0 - sens * cote, ym, V(0, 0, 0)).x, carene.demi(z0 - sens * 0.10)) * 0.985;
  const ns = x1 ? 5 : 8;
  for (let i = 0; i <= ns; i++) pts.push(carene.surFace(sens, x0 + (xm - x0) * (i / ns), ym, V(0, 0, 0)));
  if (!x1 && cote > 0) { const zb = pts[ns].z; for (let i = 1; i <= 3; i++) pts.push(carene.surFlanc(zb + (z0 - sens * cote - zb) * (i / 3), ym, V(0, 0, 0))); }
  const nor = pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], v = V(-sens * (b.z - a.z), 0, sens * (b.x - a.x)).normalize();
    if (i === 0 && !x0) v.set(0, 0, sens);
    return v;
  });
  const fermee = [[-0.032, section[0][1]] as Pt, ...section, [-0.032, section[section.length - 1][1]] as Pt];
  const S = (s: number, i: number, k: number, nx: number, ny: number, nz: number) => { const [e, y] = fermee[k]; return [s * (pts[i].x + nor[i].x * e), y, pts[i].z + nor[i].z * e, s * nx, ny, nz, 0, 0, 0]; };
  for (const s of [-1, 1]) {
    for (let k = 0; k + 1 < fermee.length; k++) {
      const de = fermee[k + 1][0] - fermee[k][0], dy = fermee[k + 1][1] - fermee[k][1], l = Math.hypot(de, dy) || 1, ne = -dy / l, ny = de / l;
      for (let i = 0; i + 1 < pts.length; i++) {
        const n = (j: number) => [nor[j].x * ne, ny, nor[j].z * ne] as const;
        const A = S(s, i, k, ...n(i)), B = S(s, i + 1, k, ...n(i + 1)), C = S(s, i + 1, k + 1, ...n(i + 1)), D = S(s, i, k + 1, ...n(i));
        so.facette(A, B, C, mat, coul, pc); so.facette(A, C, D, mat, coul, pc);
      }
    }
    for (const i of x0 ? [0, pts.length - 1] : [pts.length - 1]) {
      const j = i ? i - 1 : 1, v = pts[i].clone().sub(pts[j]).normalize();
      for (let k = 1; k + 1 < fermee.length; k++) so.facette(S(s, i, 0, v.x, 0, v.z), S(s, i, k, v.x, 0, v.z), S(s, i, k + 1, v.x, 0, v.z), mat, coul, pc);
    }
  }
}

/** Lamelles de calandre posées devant la face (bien moins coûteuses en triangles qu'une découpe `zone`). */
function lamesFace(o: Outils, sens: number, xs: readonly (readonly [number, number, number, number])[], y0: number, y1: number, av: number, mat: number, coul: number, double = true) {
  const { so, carene } = o.ca, p = V(0, 0, 0);
  const zDe = (x: number, y: number) => carene.surFace(sens, Math.max(0, Math.abs(x)), y, p).z + sens * av;
  for (const s of double ? [-1, 1] : [1]) for (const [a, b, e, f] of xs) {
    const A = [s * a, y0, zDe(a, y0), 0, 0, sens, 0, 0, 0];
    const B = [s * b, y0, zDe(b, y0), 0, 0, sens, 0, 0, 0];
    const C = [s * e, y1, zDe(e, y1), 0, 0, sens, 0, 0, 0];
    const D = [s * f, y1, zDe(f, y1), 0, 0, sens, 0, 0, 0];
    so.facette(A, B, C, mat, coul); so.facette(A, C, D, mat, coul);
  }
}

/** Plaque vissée au milieu d'un pare-chocs ou d'un hayon, une seule bande bleue à gauche. */
function plaqueSurFace(o: Outils, sens: number, av: number, y: number, piece: number, hw = 0.25, hh = 0.054) {
  const { so, carene } = o.ca, z = carene.surFace(sens, 0, y, V(0, 0, 0)).z + sens * av;
  so.geo(new THREE.BoxGeometry(hw * 2 + 0.02, hh * 2 + 0.016, 0.036), M.PLASTIQUE, NOIR, new THREE.Matrix4().makeTranslation(0, y, z - sens * 0.015), piece);
  so.geo(new THREE.BoxGeometry(hw * 2, hh * 2, 0.010), M.PLASTIQUE, 0xf0f0ea, new THREE.Matrix4().makeTranslation(0, y, z + sens * 0.003), piece);
  so.geo(new THREE.BoxGeometry(0.040, hh * 2 - 0.006, 0.010), M.PLASTIQUE, 0x1d3f94, new THREE.Matrix4().makeTranslation(sens < 0 ? hw - 0.022 : -(hw - 0.022), y, z + sens * 0.005), piece);
}

/** Plaque vissée à la cote `d` du bout avant (pour un hayon en retrait derrière le pare-chocs). */
function plaqueAD(o: Outils, sens: number, d: number, y: number, piece: number, hw = 0.25, hh = 0.054) {
  const { so, c } = o.ca, z = c.zAv + d;
  so.geo(new THREE.BoxGeometry(hw * 2 + 0.02, hh * 2 + 0.016, 0.022), M.PLASTIQUE, NOIR, new THREE.Matrix4().makeTranslation(0, y, z - sens * 0.005), piece);
  so.geo(new THREE.BoxGeometry(hw * 2, hh * 2, 0.010), M.PLASTIQUE, 0xf0f0ea, new THREE.Matrix4().makeTranslation(0, y, z + sens * 0.004), piece);
  so.geo(new THREE.BoxGeometry(0.040, hh * 2 - 0.006, 0.010), M.PLASTIQUE, 0x1d3f94, new THREE.Matrix4().makeTranslation(sens < 0 ? hw - 0.022 : -(hw - 0.022), y, z + sens * 0.006), piece);
}

/** Barre de toit basse ancrée au pavillon via `carene.surDessus`. */
function barreToit(o: Outils, d0: number, d1: number, mat: number, coul: number) {
  const { so, c, carene } = o.ca, p = V(0, 0, 0), n = 10;
  for (const s of [-1, 1]) {
    let prec: THREE.Vector3[] | null = null;
    for (let i = 0; i <= n; i++) {
      const d = d0 + ((d1 - d0) * i) / n, z = c.zAv + d, x = carene.vitre(z, carene.haut(z)) * 0.90;
      const ySol = carene.surDessus(z, x, p).y, bout = i === 0 || i === n, h = bout ? 0.006 : 0.032, w = 0.015, ep = 0.019;
      const ring = [
        V(s * (x - w), ySol + h - ep, z),
        V(s * (x + w), ySol + h - ep, z),
        V(s * (x + w), ySol + h, z),
        V(s * (x - w), ySol + h, z),
      ];
      const S = (q: THREE.Vector3, nx: number, ny: number) => [q.x, q.y, q.z, s * nx, ny, 0, 0, 0, 0];
      if (prec) for (let k = 0; k < 4; k++) {
        const k2 = (k + 1) % 4, nx = k === 1 ? 1 : k === 3 ? -1 : 0, ny = k === 2 ? 1 : k === 0 ? -1 : 0;
        so.facette(S(prec[k], nx, ny), S(ring[k], nx, ny), S(ring[k2], nx, ny), mat, coul);
        so.facette(S(prec[k], nx, ny), S(ring[k2], nx, ny), S(prec[k2], nx, ny), mat, coul);
      }
      if (i === 2 || i === 5 || i === 8) {
        so.geo(new THREE.BoxGeometry(0.022, 0.030, 0.052), M.PLASTIQUE, NOIR, new THREE.Matrix4().makeTranslation(s * x, ySol + 0.008, z));
      }
      prec = ring;
    }
  }
}

export const VINTERSUND: Record<string, Portrait> = {
  // 1) Break carré 5 cylindres turbo (1995) : jaune pâle, jupe sport, calandre à barre diagonale, feux colonnes.
  abisko: {
    profil: [
      [0, 0.44], [0.06, 0.48, 0.015], [0.10, 0.74, 0.025], [0.55, 0.815, 0.16], [1.05, 0.895, 0.24], [1.438, 0.937, 0.04],
      [2.018, 1.385, 0.06], [2.42, 1.425, 0.25], [3.40, 1.430, 0.30], [4.34, 1.400, 0.04], [4.59, 0.955, 0.04], [4.65, 0.50, 0.015], [4.71, 0.46],
    ],
    ceinture: [
      [0, 0.45], [0.10, 0.73, 0.03], [0.55, 0.805, 0.16], [1.44, 0.908, 0.22], [3.40, 0.928, 0.25], [4.58, 0.935, 0.1], [4.71, 0.88],
    ],
    vitres: [
      [1.62, 0.945], [2.04, 1.320], [2.10, 1.335], [4.31, 1.325], [4.34, 1.305], [4.46, 0.995], [4.44, 0.960], [2.60, 0.945],
    ],
    montants: [[2.44, 2.46, 0.044], [3.40, 3.36, 0.048]], jonc: 0x1c1e22, ouvertures: [1.50, 2.45, 3.38], nu: true, archesPleines: true,
    lunette: { face: [[-0.1, 0.975], [0.64, 0.975], [0.66, 1.005], [0.61, 1.325], [0.58, 1.345], [-0.1, 1.350]] },
    visage: (o) => {
      const { zone, trait, flanc } = o, caisse = o.ca.couleur;
      const cf: Pt[] = R(-0.1, 0.34, 0.42, 0.85), cr: Pt[] = R(-0.1, 0.26, 0.42, 1.36);
      // Calandre rectangulaire chromée à fond sombre (barre diagonale posée en volume dans pieces).
      zone(-1, { face: R(-0.1, 0.295, 0.548, 0.742) }, M.CHROME, ALU_CLAIR);
      zone(-1, { face: R(-0.1, 0.274, 0.566, 0.724) }, M.PLASTIQUE, NOIR);
      // Grands phares rectangulaires horizontaux à double optique avec séparateur sombre.
      zone(-1, { face: R(0.315, 0.695, 0.556, 0.732), cote: cf }, M.LAQUE, 0x2a2f36);
      zone(-1, { face: R(0.332, 0.502, 0.572, 0.716), cote: cf }, M.PHARE, 0xcad3dc);
      zone(-1, { face: R(0.354, 0.486, 0.590, 0.698), cote: cf }, M.PHARE, BLANC);
      zone(-1, { face: R(0.516, 0.678, 0.572, 0.716), cote: cf }, M.PHARE, 0xd4dce4);
      zone(-1, { face: R(0.534, 0.660, 0.590, 0.698), cote: cf }, M.PHARE, 0xf2f5f8);
      // Clignotant de coin clair avec cœur ambre discret (fidèle au break 1995).
      zone(-1, { face: R(0.700, 1.05, 0.558, 0.730), cote: R(-0.1, 0.30, 0.52, 0.78) }, M.CHROME, 0xc8ced4);
      zone(-1, { face: R(0.712, 1.05, 0.572, 0.716), cote: R(-0.1, 0.285, 0.54, 0.76) }, M.PHARE, 0xe8eaec);
      zone(-1, { face: R(0.724, 1.05, 0.595, 0.672), cote: R(-0.1, 0.265, 0.58, 0.69) }, M.CLIGNO, AMBRE);
      // Bouclier sport : large jupe peinte jaune pâle + prise centrale trapézoïdale + antibrouillards.
      zone(-1, { face: [[-0.1, 0.19], [0.46, 0.19], [0.51, 0.35], [-0.1, 0.355]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: R(0.55, 0.72, 0.215, 0.285), cote: R(-0.1, 0.24, 0.18, 0.32) }, M.LAQUE, NOIR);
      zone(-1, { face: R(0.568, 0.702, 0.228, 0.272), cote: R(-0.1, 0.22, 0.20, 0.30) }, M.PHARE, 0xe8edf2);
      // Lèvre basse noire discrète sous le bouclier sport.
      zone(-1, { face: R(-0.1, 1.05, 0.05, 0.165), cote: R(-0.1, 0.52, 0.05, 0.17) }, M.PLASTIQUE, 0x1c1f24);
      // Feux arrière verticaux en colonnes le long des montants D (segments jointifs sans trait noir parasite).
      zone(1, { face: R(0.662, 1.05, 0.555, 1.330), cote: R(-0.1, 0.24, 0.54, 1.35) }, M.LAQUE, 0x261215);
      zone(1, { face: R(0.678, 1.05, 0.892, 1.318), cote: cr }, M.FEU, GRENAT);
      zone(1, { face: R(0.692, 1.05, 0.920, 1.292), cote: cr }, M.FEU, ROUGE);
      zone(1, { face: R(0.678, 1.05, 0.800, 0.892), cote: cr }, M.CHROME, 0xe2e5e8);
      zone(1, { face: R(0.678, 1.05, 0.708, 0.800), cote: cr }, M.CLIGNO, AMBRE);
      zone(1, { face: R(0.678, 1.05, 0.568, 0.708), cote: cr }, M.FEU, VIF);
      // Hayon carré : fente de séparation, niche de plaque assombrie et bas de bouclier noir.
      trait(1, [[0.648, 0.545], [0.648, 0.97], [0.625, 1.35]], 0.008, M.PLASTIQUE, NOIR);
      zone(1, { face: R(-0.1, 0.34, 0.655, 0.835) }, M.PEINTURE, fonce(caisse, 0.80));
      zone(1, { face: R(-0.1, 1.05, 0.05, 0.175), cote: R(-0.1, 0.55, 0.05, 0.18) }, M.PLASTIQUE, 0x1e2024);
      // Répétiteur latéral d'aile avant.
      flanc(-1, R(1.30, 1.375, 0.615, 0.642), M.CLIGNO, AMBRE);
    },
    pieces: (o) => {
      const caisse = o.ca.couleur;
      // Lamelles verticales de calandre + barre diagonale chromée (sans logo).
      const xs = Array.from({ length: 8 }, (_, i) => { const x = 0.015 + i * 0.032; return [x - 0.004, x + 0.004, x + 0.004, x - 0.004] as const; });
      lamesFace(o, -1, xs, 0.570, 0.720, 0.010, M.PLASTIQUE, 0x3b4048);
      lamesFace(o, -1, [[0.180, 0.212, -0.180, -0.212]], 0.572, 0.718, 0.016, M.CHROME, ALU_CLAIR, false);
      // Bandeau de pare-chocs noir fin avant et arrière (épousant la caisse) + plaques vissées à une seule bande bleue.
      parechoc(o, -1, [[0.012, 0.512], [0.026, 0.495], [0.026, 0.445], [0.010, 0.435]], 0.48, M.PLASTIQUE, SOMBRE_GRIS);
      parechoc(o, 1, [[0.012, 0.512], [0.026, 0.495], [0.026, 0.445], [0.010, 0.435]], 0.58, M.PLASTIQUE, SOMBRE_GRIS);
      plaqueSurFace(o, -1, 0.016, 0.388, P.PC_AV, 0.25, 0.052);
      plaqueAD(o, 1, 4.614, 0.745, P.COFFRE, 0.25, 0.054);
      // Baguettes latérales de protection noires continues à mi-hauteur (s'arrêtent proprement avant les arches et le bouclier).
      baguette(o, [[0.46, 0.495], [0.58, 0.495]], 0.036, 0.012, M.PLASTIQUE, SOMBRE_GRIS);
      baguette(o, [[1.26, 0.498], [3.22, 0.506]], 0.044, 0.014, M.PLASTIQUE, SOMBRE_GRIS);
      baguette(o, [[3.95, 0.495], [4.15, 0.492]], 0.036, 0.012, M.PLASTIQUE, SOMBRE_GRIS);
      // Rétroviseurs peints jaune pâle, poignées noires, becquet de hayon sport.
      retro(o, 1.66, 0.96, 0.175, 0.105, 0.085, M.PEINTURE, caisse);
      poignee(o, 2.26, 0.855, 0.145, 0.028, M.PLASTIQUE, 0x1b1e22);
      poignee(o, 3.16, 0.865, 0.145, 0.028, M.PLASTIQUE, 0x1b1e22);
      o.visiere(4.30, 4.50, 0.014, 0.028, -0.04, M.PEINTURE, caisse, 12, 0.04);
      // Essuie-glace arrière discret et sortie d'échappement sport.
      boite(o, 0.02, 1.00, 4.61, 0.34, 0.012, 0.014, M.PLASTIQUE, NOIR);
      o.sortie(-0.48, 0.22, 0.038, 0.025, 1.25, true);
    },
  },

  // 2) Petit coupé 2+2 classique (années 60): long capot, chromes, calandre ovale, baguette en crosse, ailerons arrière fins.
  solvik: {
    profil: [
      [0, 0.50], [0.05, 0.59, 0.03], [0.18, 0.68, 0.08], [0.55, 0.78, 0.18], [1.10, 0.85, 0.25], [1.778, 0.880, 0.05],
      [2.298, 1.268, 0.16], [2.68, 1.285, 0.30], [3.08, 1.272, 0.28], [3.26, 1.240, 0.22], [3.62, 1.07, 0.22], [3.928, 0.912, 0.06], [4.26, 0.875, 0.06], [4.40, 0.835],
    ],
    ceinture: [
      [0, 0.50], [0.16, 0.68, 0.08], [0.60, 0.80, 0.22], [1.20, 0.835, 0.28], [1.80, 0.848, 0.28],
      [2.80, 0.875, 0.28], [3.40, 0.895, 0.25], [4.25, 0.890, 0.08], [4.40, 0.82],
    ],
    vitres: [
      [1.86, 0.875], [2.26, 1.205], [2.52, 1.228], [2.94, 1.215], [3.18, 1.155], [3.46, 0.955], [3.40, 0.905], [2.60, 0.885],
    ],
    montants: [[2.96, 2.98, 0.018]], jonc: 0xd4dae0, ouvertures: [1.82, 2.96, 3.44], nu: true, archesPleines: true, sansAntenne: true,
    lunette: { dessus: [[-0.1, 1.24], [0.56, 1.20], [0.54, 0.50], [-0.1, 0.46]] },
    visage: (o) => {
      const { zone, rond, flanc } = o;
      const cf: Pt[] = R(-0.1, 0.34, 0.35, 0.92), ar: Pt[] = R(-0.1, 0.28, 0.45, 0.96);
      // Calandre ovale chromée centrée (signature).
      rond(-1, 0, 0.495, 0.365, 0.105, M.CHROME, 0xd8dee6, 24);
      rond(-1, 0, 0.495, 0.330, 0.078, M.PLASTIQUE, 0x16181c, 22);
      // Grands phares ronds cerclés de chrome avec cuvelage sombre profond et optique claire.
      rond(-1, 0.61, 0.655, 0.120, 0.120, M.CHROME, 0xd8dee6, 22, cf);
      rond(-1, 0.61, 0.655, 0.098, 0.098, M.LAQUE, 0x2a313a, 20, cf);
      rond(-1, 0.61, 0.655, 0.088, 0.088, M.PHARE, 0x7e8894, 18, cf);
      rond(-1, 0.61, 0.655, 0.068, 0.068, M.PHARE, 0xcad3dc, 16, cf);
      rond(-1, 0.61, 0.655, 0.036, 0.036, M.PHARE, BLANC, 12, cf);
      // Petits feux de position / clignotants ronds chromés bien dégagés entre phare et pare-chocs.
      rond(-1, 0.60, 0.502, 0.036, 0.036, M.CHROME, 0xd8dee6, 14, cf);
      rond(-1, 0.60, 0.502, 0.025, 0.025, M.CLIGNO, AMBRE, 12, cf);
      // Petite entrée d'air basse sous la plaque.
      zone(-1, { face: R(-0.1, 0.24, 0.21, 0.265) }, M.PLASTIQUE, NOIR);
      // Feux arrière verticaux chromés en bout d'ailerons fins.
      zone(1, { face: R(0.648, 0.782, 0.555, 0.860), cote: ar }, M.CHROME, 0xd4dae2);
      zone(1, { face: R(0.664, 0.766, 0.728, 0.848), cote: ar }, M.FEU, ROUGE);
      zone(1, { face: R(0.664, 0.766, 0.678, 0.722), cote: ar }, M.CLIGNO, AMBRE);
      zone(1, { face: R(0.664, 0.766, 0.570, 0.672), cote: ar }, M.FEU, VIF);
      // Répétiteur latéral fin sur l'aile avant.
      flanc(-1, R(1.32, 1.38, 0.565, 0.592), M.CHROME, 0xd0d6de);
    },
    pieces: (o) => {
      const { so, c, carene } = o.ca, caisse = o.ca.couleur, p = V(0, 0, 0);
      // Barre horizontale chromée au cœur de la calandre ovale.
      lamesFace(o, -1, [[0, 0.328, 0, 0.328]], 0.486, 0.504, 0.016, M.CHROME, 0xd8dee6);
      // Pare-chocs avant chromé en deux demi-lames (« cornes de vache ») sous les clignotants + butoirs verticaux.
      parechoc(o, -1, [[0.018, 0.432], [0.056, 0.422], [0.062, 0.378], [0.025, 0.355]], 0, M.CHROME, 0xd4dae2, 0.35, 0.78);
      for (const s of [-1, 1]) {
        const z = carene.surFace(-1, 0.37, 0.395, p).z - 0.060;
        so.geo(new THREE.BoxGeometry(0.036, 0.125, 0.052), M.CHROME, 0xd8dee6, new THREE.Matrix4().makeTranslation(s * 0.37, 0.395, z), P.PC_AV);
      }
      // Pare-chocs arrière chromé enveloppant + butoirs verticaux.
      parechoc(o, 1, [[0.018, 0.458], [0.056, 0.445], [0.060, 0.394], [0.025, 0.368]], 0.42, M.CHROME, 0xd4dae2);
      for (const s of [-1, 1]) {
        const z = carene.surFace(1, 0.38, 0.415, p).z + 0.058;
        so.geo(new THREE.BoxGeometry(0.036, 0.125, 0.050), M.CHROME, 0xd8dee6, new THREE.Matrix4().makeTranslation(s * 0.38, 0.415, z), P.PC_AR);
      }
      plaqueSurFace(o, -1, 0.020, 0.312, P.PC_AV, 0.24, 0.050);
      plaqueSurFace(o, 1, 0.008, 0.615, P.COFFRE, 0.25, 0.054);
      // Baguette chromée latérale caractéristique (au-dessus de l'arche avant, décroché en « crosse » devant la porte jusqu'à l'aileron).
      baguette(o, [[0.62, 0.705], [1.46, 0.710], [1.78, 0.805], [3.26, 0.818], [4.26, 0.835]], 0.020, 0.014, M.CHROME, 0xd8dee6, 0.20);
      baguette(o, [[1.30, 0.24], [2.90, 0.245]], 0.020, 0.010, M.CHROME, 0xc9cfd6);
      // Ailerons arrière fins, discrets et effilés, alignés sur la ligne de l'aile arrière.
      for (const s of [-1, 1]) {
        const fin: Pt[] = [[3.32, 0.865], [3.70, 0.888], [4.08, 0.910], [4.26, 0.916], [4.26, 0.862]];
        const g = new THREE.ExtrudeGeometry(new THREE.Shape(fin.map(([d, y]) => new THREE.Vector2(-d, y))), { depth: 0.022, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 }).rotateY(Math.PI / 2);
        const pos = g.getAttribute("position"), xA = carene.surDessus(c.zAv + 3.92, 0.66, p).x, xFin = Math.min(xA + 0.075, 0.712);
        for (let i = 0; i < pos.count; i++) pos.setX(i, s * (xFin - 0.011 + pos.getX(i)));
        if (s < 0) for (let i = 0; i < pos.count; i += 3) for (const k of ["X", "Y", "Z"] as const) { const a = pos[`get${k}`](i + 1), b = pos[`get${k}`](i + 2); pos[`set${k}`](i + 1, b); pos[`set${k}`](i + 2, a); }
        g.computeVertexNormals();
        so.geo(g, M.PEINTURE, caisse, new THREE.Matrix4().makeTranslation(0, 0, c.zAv));
        // Fin liseré chromé le long de l'arête supérieure de l'aileron.
        so.geo(new THREE.BoxGeometry(0.012, 0.010, 0.58), M.CHROME, 0xd8dee6, new THREE.Matrix4().compose(V(s * xFin, 0.903, c.zAv + 3.98), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.048, 0, 0)), V(1, 1, 1)));
      }
      // Rétroviseur rond chromé et poignées chromées.
      const xR = carene.surFlanc(c.zAv + 1.88, 0.87, p).x;
      boite(o, xR + 0.024, 0.885, 1.88, 0.055, 0.018, 0.024, M.CHROME, 0xd4dae2, P.RETRO);
      for (const s of [-1, 1]) so.geo(new THREE.CylinderGeometry(0.048, 0.042, 0.036, 16).rotateX(Math.PI / 2), M.CHROME, 0xd8dee6, new THREE.Matrix4().makeTranslation(s * (xR + 0.075), 0.925, c.zAv + 1.88), P.RETRO);
      poignee(o, 2.74, 0.775, 0.145, 0.022, M.CHROME, 0xd8dee6, 0.018);
      // Sortie d'échappement ronde chromée fine.
      o.sortie(0.42, 0.25, 0.028, 0.03, 1, true);
    },
  },

  // 3) SUV familial récent: feux de jour en T couché, calandre droite à barre diagonale, feux arrière verticaux en L.
  nordmark: {
    profil: [
      [0, 0.62], [0.04, 0.82, 0.03], [0.16, 0.96, 0.08], [0.46, 1.03, 0.18], [0.95, 1.08, 0.22], [1.306, 1.101, 0.05],
      [2.066, 1.615, 0.16], [2.48, 1.650, 0.30], [3.35, 1.655, 0.30], [4.251, 1.585, 0.06], [4.591, 1.142, 0.05], [4.66, 0.92, 0.04], [4.708, 0.70],
    ],
    ceinture: [
      [0, 0.62], [0.14, 0.88, 0.06], [0.48, 1.01, 0.18], [0.95, 1.055, 0.24], [1.45, 1.067, 0.26],
      [2.50, 1.095, 0.26], [3.55, 1.125, 0.24], [4.42, 1.140, 0.12], [4.708, 1.05],
    ],
    vitres: [
      [1.48, 1.105], [2.04, 1.515], [2.35, 1.545], [3.42, 1.540], [3.95, 1.475], [4.16, 1.365], [4.10, 1.210], [3.85, 1.155], [2.50, 1.120],
    ],
    montants: [[2.42, 2.48, 0.052], [3.44, 3.40, 0.042]], jonc: 0xc8cfd6, ouvertures: [1.42, 2.45, 3.48], nu: true, archesPleines: true, sansAntenne: true,
    lunette: { face: [[-0.1, 1.175], [0.68, 1.175], [0.64, 1.495], [-0.1, 1.505]] },
    visage: (o) => {
      const { zone, trait, flanc } = o, caisse = o.ca.couleur;
      const cf: Pt[] = R(-0.1, 0.34, 0.66, 1.02), ar: Pt[] = R(-0.1, 0.28, 0.84, 1.46);
      // Calandre droite rectangulaire chromée à fond sombre (barre diagonale posée en volume dans pieces).
      zone(-1, { face: [[-0.1, 0.62], [0.40, 0.62], [0.43, 0.80], [0.40, 0.935], [-0.1, 0.945]] }, M.CHROME, ALU_CLAIR);
      zone(-1, { face: [[-0.1, 0.646], [0.376, 0.646], [0.402, 0.798], [0.376, 0.912], [-0.1, 0.922]] }, M.PLASTIQUE, 0x181b20);
      // Optiques modernes sombres ajustées contre la calandre + feux de jour LED blancs en T couché.
      zone(-1, { face: [[0.432, 0.785], [0.455, 0.758], [0.92, 0.782], [0.96, 0.885], [0.88, 0.925], [0.432, 0.905]], cote: cf }, M.LAQUE, 0x161a20);
      // Corps horizontal du T couché.
      zone(-1, { face: R(0.478, 0.885, 0.822, 0.854), cote: cf }, M.PHARE, BLANC);
      // Tête verticale du T couché côté calandre, intégrée dans le boîtier sombre.
      zone(-1, { face: R(0.458, 0.502, 0.780, 0.892), cote: cf }, M.PHARE, BLANC);
      // Fine barre de clignotant sous le T.
      zone(-1, { face: R(0.54, 0.84, 0.778, 0.794), cote: cf }, M.CLIGNO, AMBRE);
      // Bouche basse et prises d'air latérales à lamelles chromées.
      zone(-1, { face: [[-0.1, 0.28], [0.52, 0.28], [0.56, 0.43], [-0.1, 0.435]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[0.61, 0.30], [0.88, 0.31], [0.90, 0.56], [0.64, 0.55]], cote: R(-0.1, 0.28, 0.28, 0.60) }, M.PLASTIQUE, 0x181b20);
      trait(-1, [[0.62, 0.425], [0.88, 0.435]], 0.014, M.CHROME, ALU_CLAIR, R(-0.1, 0.28, 0.28, 0.60));
      zone(-1, { face: R(-0.1, 0.95, 0.16, 0.25), cote: R(-0.1, 0.50, 0.16, 0.25) }, M.PLASTIQUE, SOMBRE_GRIS);
      // Feux arrière verticaux en L/crochet : montant le long des montants D puis revenant sur le hayon.
      zone(1, { face: [[0.68, 0.89], [0.95, 0.88], [0.93, 1.41], [0.74, 1.43], [0.70, 1.15]], cote: ar }, M.LAQUE, 0x221014);
      zone(1, { face: [[0.42, 0.89], [0.76, 0.89], [0.76, 1.00], [0.42, 0.995]], cote: ar }, M.LAQUE, 0x221014);
      // Signature rouge vif en L.
      zone(1, { face: [[0.735, 0.92], [0.915, 0.915], [0.895, 1.385], [0.785, 1.40], [0.755, 1.14]], cote: ar }, M.FEU, ROUGE);
      zone(1, { face: R(0.79, 0.875, 0.96, 1.37), cote: ar }, M.FEU, VIF);
      zone(1, { face: R(0.45, 0.85, 0.918, 0.976), cote: ar }, M.FEU, VIF);
      zone(1, { face: R(0.50, 0.68, 0.932, 0.962), cote: ar }, M.CHROME, 0xe6eaee);
      zone(1, { face: R(0.75, 0.89, 1.02, 1.050), cote: ar }, M.CLIGNO, AMBRE);
      // Hayon sculpté, niche de plaque sombre et bouclier bas avec insert argenté.
      zone(1, { face: R(-0.1, 0.34, 0.66, 0.84) }, M.PEINTURE, fonce(caisse, 0.84));
      zone(1, { face: R(-0.1, 0.98, 0.21, 0.42), cote: R(-0.1, 0.50, 0.21, 0.42) }, M.PLASTIQUE, 0x1c1f24);
      zone(1, { face: R(-0.1, 0.66, 0.23, 0.31) }, M.CHROME, 0xa8b0b8);
      // Fin jonc de répétiteur d'aile.
      flanc(-1, R(1.30, 1.38, 0.72, 0.745), M.CLIGNO, AMBRE);
    },
    pieces: (o) => {
      const caisse = o.ca.couleur;
      // Lamelles verticales sombres de calandre + barre diagonale chromée (sans logo).
      const xs = Array.from({ length: 10 }, (_, i) => { const x = 0.018 + i * 0.034; return [x - 0.005, x + 0.005, x + 0.005, x - 0.005] as const; });
      lamesFace(o, -1, xs, 0.650, 0.908, 0.012, M.CHROME, 0x5c636c);
      lamesFace(o, -1, [[0.230, 0.266, -0.230, -0.266]], 0.654, 0.906, 0.018, M.CHROME, ALU_CLAIR, false);
      // Plaques avant et arrière à une seule bande bleue.
      plaqueSurFace(o, -1, 0.010, 0.535, P.PC_AV, 0.26, 0.056);
      plaqueSurFace(o, 1, 0.008, 0.75, P.COFFRE, 0.26, 0.056);
      // Jonc chromé sur le bas des portes.
      baguette(o, [[1.36, 0.35], [3.28, 0.38]], 0.022, 0.012, M.CHROME, ALU_CLAIR);
      // Barres de toit basses satinées ancrées au pavillon.
      barreToit(o, 2.24, 4.10, M.CHROME, 0xbec5cc);
      // Rétroviseurs peints posés sur les portes, poignées peintes, becquet de hayon.
      retro(o, 1.68, 1.11, 0.19, 0.115, 0.10, M.PEINTURE, caisse);
      poignee(o, 2.24, 0.985, 0.175, 0.028, M.PEINTURE, caisse);
      poignee(o, 3.24, 1.015, 0.175, 0.028, M.PEINTURE, caisse);
      o.visiere(4.18, 4.40, 0.008, 0.030, -0.04, M.PEINTURE, caisse, 12, 0.04);
      // Doubles sorties d'échappement trapézoïdales chromées intégrées au bouclier arrière.
      o.sortie(0.62, 0.29, 0.042, 0.022, 1.45);
    },
  },
};
