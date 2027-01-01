// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Portraits Larkmoor :
 * - fleuret430 : coupé de piste bas à moteur V6 compresseur central arrière (aileron, lame avant, prise d'air de toit profilée, prises d'air latérales, feux ronds LED sur bandeau noir ventilé).
 * - sylphe : petit roadster anglais rond de 1996 (quatre phares ronds, bouche basse souriante, arceau peint galbé, écopes latérales ovales, quatre petits feux ronds).
 * - alcyon : coupé moderne à moteur central arrière (optiques verticales à double lame LED, grands évents de capot sculptés, flancs creusés en boomerang, feux arrière fins en C, double sortie).
 */
import { TROISIEME } from "../autoMatieres.ts";
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Portrait, Pt } from "../autoPortraits.ts";
import { BLANC, CHROME, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

const R = (a0: number, a1: number, b0: number, b1: number): Pt[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
const ORANGE = 0xe8780e, CARBONE = 0x22252b;

export const LARKMOOR: Record<string, Portrait> = {
  fleuret430: {
    // Exige Cup 430 (4.084 × 1.802 × 1.129, emp 2.370, essieu Av à d=0.874, essieu Ar à d=3.244)
    archesPleines: true, sansAntenne: true, pli: 0.016,
    bouclier: [[0.46, 0.40], [0.56, 0.62]],
    creux: [[2.18, 0.44, 0.52, 0.14, 0.052], [2.72, 0.54, 0.30, 0.13, 0.036]],
    ailes: [0.024, 0.09],
    profil: [
      [0.00, 0.38], [0.05, 0.47, 0.03], [0.16, 0.55, 0.07], [0.44, 0.65, 0.16], [0.80, 0.73, 0.18], [1.07, 0.779, 0.05],
      [1.46, 0.96, 0.16], [1.89, 1.105, 0.20], [2.26, 1.129, 0.28], [2.62, 1.095, 0.18], [3.04, 0.955, 0.16],
      [3.44, 0.903, 0.14], [3.86, 0.875, 0.08], [4.02, 0.845, 0.03], [4.084, 0.66],
    ],
    ceinture: [
      [0.00, 0.40], [0.16, 0.56, 0.08], [0.46, 0.69, 0.16], [0.86, 0.74, 0.22], [1.22, 0.73, 0.22],
      [1.82, 0.75, 0.26], [2.42, 0.79, 0.24], [2.88, 0.84, 0.22], [3.34, 0.845, 0.20], [3.92, 0.805, 0.06], [4.084, 0.64],
    ],
    vitres: [
      [1.22, 0.76], [1.62, 0.96], [1.92, 1.055], [2.28, 1.065], [2.56, 1.03],
      [2.64, 0.94], [2.46, 0.83], [1.80, 0.77],
    ],
    montants: [], porte: 2.38, sansPoignee: true,
    // Lunette arrière transformée en capot moteur sombre à persiennes sous la prise d'air de toit.
    lunette: { dessus: [[-0.10, 1.44], [0.42, 1.40], [0.44, 1.08], [0.34, 0.66], [-0.10, 0.64]] },
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      // Évent d'extraction central trapézoïdal effilé sur le capot avant (Exige Cup 430).
      zone(-1, { dessus: [[-0.10, 0.36], [0.22, 0.36], [0.30, 0.80], [0.24, 0.84], [-0.10, 0.84]], face: R(-0.1, 0.42, 0.45, 0.95) }, M.LAQUE, CARBONE);
      zone(-1, { dessus: [[-0.10, 0.40], [0.19, 0.40], [0.26, 0.76], [0.21, 0.79], [-0.10, 0.79]], face: R(-0.1, 0.40, 0.45, 0.95) }, M.PLASTIQUE, NOIR);
      for (const d of [0.49, 0.58, 0.67]) zone(-1, { dessus: [[-0.10, d], [0.23, d], [0.23, d + 0.016], [-0.10, d + 0.016]] }, M.LAQUE, 0x32363d);
      // Optiques avant effilées en amande : fond noir fumé, double projecteur sombre, fin sourcil LED blanc.
      const coteAv: Pt[] = [[-0.1, 0.44], [0.20, 0.45], [0.60, 0.68], [0.54, 0.81], [-0.1, 0.81]];
      zone(-1, { face: [[0.48, 0.495], [0.68, 0.468], [0.87, 0.585], [0.90, 0.680], [0.76, 0.690], [0.505, 0.595]], cote: coteAv }, M.LAQUE, 0x121519);
      rond(-1, 0.630, 0.558, 0.072, 0.054, M.PHARE, 0x3d4450, 14, coteAv);
      rond(-1, 0.630, 0.558, 0.034, 0.026, M.PHARE, BLANC, 12, coteAv);
      rond(-1, 0.748, 0.600, 0.062, 0.046, M.PHARE, 0x343b45, 14, coteAv);
      rond(-1, 0.748, 0.600, 0.028, 0.021, M.CHROME, 0xd8e0ea, 12, coteAv);
      trait(-1, [[0.505, 0.552], [0.68, 0.598], [0.855, 0.658]], 0.018, M.PHARE, BLANC, coteAv);
      zone(-1, { face: [[0.78, 0.625], [0.87, 0.648], [0.86, 0.664], [0.77, 0.642]], cote: coteAv }, M.CLIGNO, ORANGE);
      // Grande bouche avant basse trapézoïdale et écopes latérales acérées.
      zone(-1, { face: [[-0.1, 0.135], [0.50, 0.135], [0.57, 0.25], [0.46, 0.345], [-0.1, 0.355]] }, M.PLASTIQUE, NOIR);
      for (const y of [0.195, 0.255, 0.305]) trait(-1, [[-0.1, y], [0.48, y]], 0.007, M.LAQUE, 0x363b42);
      zone(-1, { face: [[0.60, 0.135], [0.91, 0.17], [0.92, 0.37], [0.65, 0.34]], cote: R(-0.1, 0.34, 0.12, 0.40) }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.04], [0.92, 0.04], [0.92, 0.115], [-0.1, 0.115]] }, M.LAQUE, CARBONE);
      cr.plaque(-1, 0.39, 0.23, 0.046, P.PC_AV);
      // Ouïes d'extraction fines sur le sommet des ailes avant (Cup 380/430), bornées sur le dessus.
      for (const d of [0.65, 0.74, 0.83]) zone(-1, { dessus: [[0.62, d], [0.79, d + 0.032], [0.79, d + 0.056], [0.62, d + 0.024]], cote: R(0.62, 1.05, 0.66, 0.90) }, M.PLASTIQUE, NOIR);
      // Bas de caisse noir carbone, poignée noire affleurante et répétiteur d'aile.
      flanc(-1, [[1.22, 0.05], [2.90, 0.05], [2.90, 0.175], [1.22, 0.165]], M.LAQUE, CARBONE);
      flanc(-1, [[2.08, 0.66], [2.22, 0.66], [2.22, 0.688], [2.08, 0.688]], M.LAQUE, NOIR);
      flanc(-1, [[1.22, 0.50], [1.31, 0.505], [1.31, 0.525], [1.22, 0.52]], M.CLIGNO, ORANGE);
      // Prises d'air latérales profilées en goutte anguleuse derrière les portes.
      flanc(-1, [[2.44, 0.34], [2.62, 0.30], [2.72, 0.56], [2.64, 0.77], [2.47, 0.72]], M.PLASTIQUE, NOIR);
      // Bandeau arrière ventilé noir pleine largeur (signature Exige V6 Cup).
      const cf: Pt[] = [[-0.1, 0.56], [0.22, 0.58], [0.32, 0.70], [0.22, 0.84], [-0.1, 0.84]];
      zone(1, { face: [[0.28, 0.585], [0.89, 0.585], [0.90, 0.785], [0.28, 0.785]], cote: cf }, M.PLASTIQUE, NOIR);
      zone(1, { face: R(-0.1, 0.30, 0.605, 0.765) }, M.LAQUE, 0x171a1f);
      // Troisième feu stop central fin sous le bord supérieur du bandeau.
      zone(1, { face: R(-0.1, 0.16, 0.786, 0.806) }, M.PLASTIQUE, TROISIEME);
      // Deux feux ronds LED par côté, rentrés légèrement pour rester parfaitement circulaires.
      rond(1, 0.695, 0.685, 0.076, 0.076, M.LAQUE, 0x1b0e11, 22, cf);
      rond(1, 0.695, 0.685, 0.068, 0.068, M.FEU, VIF, 22, cf);
      rond(1, 0.695, 0.685, 0.048, 0.048, M.FEU, 0x4b0b10, 20, cf);
      rond(1, 0.695, 0.685, 0.022, 0.022, M.CLIGNO, ORANGE, 14, cf);
      rond(1, 0.505, 0.685, 0.048, 0.048, M.LAQUE, 0x1b0e11, 18, cf);
      rond(1, 0.505, 0.685, 0.042, 0.042, M.FEU, ROUGE, 18, cf);
      rond(1, 0.505, 0.685, 0.022, 0.022, M.CHROME, 0xe8ecf0, 14, cf);
      // Persiennes fines sur le capot moteur plat derrière la prise d'air de toit.
      for (const d of [0.34, 0.44, 0.54, 0.64]) zone(1, { dessus: [[-0.10, d], [0.40, d], [0.40, d + 0.028], [-0.10, d + 0.028]] }, M.PLASTIQUE, NOIR);
      // Grand diffuseur arrière noir à ailettes verticales.
      zone(1, { face: [[-0.1, 0.04], [0.90, 0.04], [0.84, 0.28], [0.58, 0.36], [-0.1, 0.36]], cote: [[-0.1, 0], [0.42, 0], [0.34, 0.34], [-0.1, 0.36]] }, M.PLASTIQUE, GRIS_NOIR);
      for (const x of [0.18, 0.36, 0.54, 0.70]) zone(1, { face: R(x - 0.011, x + 0.011, 0.05, 0.30) }, M.LAQUE, CARBONE);
      cr.plaque(1, 0.47, 0.25, 0.050, P.PC_AR);
    },
    pieces: (o) => {
      const { so, c, carene } = o.ca, pt = new THREE.Vector3();
      // Lame avant carbone prolongée + dérives latérales (canards), ancrées dans le bouclier.
      const lamePts: Pt[] = [];
      for (let i = -8; i <= 8; i++) {
        const x = (i / 8) * 0.90, z = carene.surFace(-1, Math.abs(x), 0.12, pt).z;
        lamePts.push([x, z - 0.045 * (1 - 0.52 * (i / 8) ** 2)]);
      }
      const sh = new THREE.Shape(lamePts.map(([x, z]) => new THREE.Vector2(x, -z)));
      for (let i = 8; i >= -8; i--) { const x = (i / 8) * 0.88, z = carene.surFace(-1, Math.abs(x), 0.12, pt).z; sh.lineTo(x, -(z + 0.16)); }
      sh.closePath();
      so.geo(new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: false }).rotateX(-Math.PI / 2), M.LAQUE, CARBONE, new THREE.Matrix4().makeTranslation(0, 0.092, 0), P.PC_AV);
      for (const s of [-1, 1]) {
        const pf = carene.surFlanc(c.zAv + 0.26, 0.26, pt);
        so.geo(new THREE.BoxGeometry(0.055, 0.014, 0.22), M.LAQUE, CARBONE, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.22, s * -0.18, s * 0.14)).setPosition(s * (pf.x - 0.006), 0.26, c.zAv + 0.24), P.PC_AV);
        const pCoin = carene.surFace(-1, 0.85, 0.155, pt);
        so.geo(new THREE.BoxGeometry(0.018, 0.105, 0.22), M.LAQUE, CARBONE, new THREE.Matrix4().makeTranslation(s * 0.855, 0.148, pCoin.z + 0.09), P.PC_AV);
      }
      // Prise d'air de toit profilée en goutte aérodynamique (extrudée le long de l'arc de pavillon).
      const yT = carene.surDessus(c.zAv + 2.02, 0, pt).y;
      const scoop = new THREE.Shape([
        new THREE.Vector2(1.94, yT - 0.018),
        new THREE.Vector2(1.94, yT + 0.068),
        new THREE.Vector2(2.08, yT + 0.082),
        new THREE.Vector2(2.38, yT + 0.068),
        new THREE.Vector2(2.74, yT - 0.008),
        new THREE.Vector2(3.04, yT - 0.145),
        new THREE.Vector2(3.04, yT - 0.185),
        new THREE.Vector2(2.40, yT - 0.06),
      ]);
      so.geo(new THREE.ExtrudeGeometry(scoop, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.020, bevelSize: 0.018, bevelSegments: 2 }).translate(0, 0, -0.11).rotateY(-Math.PI / 2), M.LAQUE, CARBONE, new THREE.Matrix4().makeTranslation(0, 0, c.zAv), P.AUCUN);
      so.geo(new THREE.BoxGeometry(0.19, 0.056, 0.03), M.PLASTIQUE, NOIR, new THREE.Matrix4().makeTranslation(0, yT + 0.028, c.zAv + 1.945), P.AUCUN);
      // Lames verticales carbone fines devant les prises d'air latérales d'ailes arrière.
      for (const s of [-1, 1]) {
        const ps = carene.surFlanc(c.zAv + 2.52, 0.54, pt);
        so.geo(new THREE.BoxGeometry(0.042, 0.40, 0.10), M.LAQUE, CARBONE, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.22, s * 0.14, 0)).setPosition(s * (ps.x + 0.010), 0.54, c.zAv + 2.56), P.AUCUN);
      }
      // Grand aileron arrière motorsport carbone à deux mâts fins et dérives profilées.
      const plat = (pts: readonly Pt[], x: number, e: number) => so.geo(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), { depth: e, bevelEnabled: false }).translate(0, 0, -e / 2).rotateY(-Math.PI / 2), M.LAQUE, CARBONE, new THREE.Matrix4().makeTranslation(x, 0, c.zAv), P.AILERON);
      o.aile(3.74, 4.02, 1.155, 0.85, 0.020, M.LAQUE, CARBONE, [], 1, 0);
      for (const s of [-1, 1]) {
        plat([[3.72, 0.85], [3.86, 0.85], [3.92, 1.15], [3.78, 1.16]], s * 0.31, 0.016);
        plat([[3.70, 1.01], [3.77, 0.96], [4.04, 1.02], [4.07, 1.195], [3.73, 1.18]], s * 0.855, 0.014);
      }
      // Grosse sortie d'échappement centrale ovale en titane.
      o.sortie(0, 0.255, 0.056, 0.04, 1.48, true);
    },
  },
  sylphe: {
    // Elise S1 1996 (3.726 × 1.701 × 1.148, emp 2.300, essieu Av à d=0.742, essieu Ar à d=3.042)
    archesPleines: true, sansCapote: true, sansAntenne: true, sansPoignee: true, pli: 0.012,
    creux: [[1.96, 0.44, 0.48, 0.12, 0.036]],
    ailes: [0.022, 0.09],
    profil: [
      [0.00, 0.43], [0.06, 0.54, 0.04], [0.18, 0.62, 0.08], [0.46, 0.70, 0.16], [0.84, 0.76, 0.18], [1.18, 0.786, 0.05],
      [1.70, 1.118, 0.02], [1.78, 1.118, 0.02], [1.82, 0.82, 0.02], [2.44, 0.88, 0.08], [2.88, 0.87, 0.20],
      [3.38, 0.845, 0.14], [3.62, 0.815, 0.05], [3.726, 0.64],
    ],
    ceinture: [
      [0.00, 0.46], [0.18, 0.60, 0.10], [0.54, 0.71, 0.20], [1.02, 0.73, 0.22], [1.88, 0.74, 0.26],
      [2.52, 0.80, 0.24], [3.08, 0.825, 0.22], [3.52, 0.80, 0.14], [3.726, 0.64],
    ],
    porte: 2.26,
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      // Quatre optiques rondes iconiques de l'Elise S1 : grands phares ronds extérieurs + feux ronds intérieurs.
      const coteAv: Pt[] = [[-0.1, 0.46], [0.22, 0.48], [0.50, 0.66], [0.46, 0.78], [-0.1, 0.78]];
      rond(-1, 0.615, 0.615, 0.098, 0.080, M.LAQUE, 0x1a1e24, 22, coteAv);
      rond(-1, 0.615, 0.615, 0.088, 0.072, M.PHARE, 0xcad2dc, 22, coteAv);
      rond(-1, 0.615, 0.615, 0.064, 0.052, M.PHARE, BLANC, 20, coteAv);
      rond(-1, 0.615, 0.615, 0.024, 0.020, M.CHROME, 0xd8dfe8, 14, coteAv);
      const nez: Pt[] = R(-0.1, 0.30, 0.40, 0.76);
      rond(-1, 0.395, 0.562, 0.060, 0.054, M.LAQUE, 0x1c2026, 18, nez);
      rond(-1, 0.395, 0.562, 0.052, 0.047, M.PHARE, BLANC, 16, nez);
      rond(-1, 0.502, 0.542, 0.026, 0.024, M.CLIGNO, ORANGE, 14, nez);
      // Petite bouche basse ovale souriante à grille noire (signature S1).
      zone(-1, { face: [[-0.1, 0.175], [0.42, 0.175], [0.54, 0.245], [0.48, 0.325], [0.28, 0.365], [-0.1, 0.37]] }, M.PLASTIQUE, NOIR);
      trait(-1, [[-0.1, 0.27], [0.48, 0.27]], 0.008, M.LAQUE, 0x353940);
      // Deux grands évents courbes symétriques sur le capot avant (au lieu de 4 petits carrés).
      zone(-1, { dessus: [[0.10, 0.54], [0.40, 0.58], [0.36, 0.72], [0.09, 0.67]] }, M.PLASTIQUE, NOIR);
      cr.plaque(-1, 0.41, 0.22, 0.046, P.PC_AV);
      // Écopes latérales ovales douces dans les ailes arrière juste derrière les portes.
      flanc(-1, [[2.35, 0.45], [2.44, 0.43], [2.51, 0.53], [2.49, 0.64], [2.42, 0.71], [2.35, 0.68], [2.33, 0.56]], M.PLASTIQUE, NOIR);
      flanc(-1, [[1.10, 0.52], [1.18, 0.525], [1.18, 0.545], [1.10, 0.54]], M.CLIGNO, ORANGE);
      // Arrière tout en rondeur : deux paires de petits feux ronds S1 bien circulaires.
      const cf: Pt[] = [[-0.1, 0.54], [0.20, 0.56], [0.28, 0.68], [0.20, 0.80], [-0.1, 0.80]];
      for (const [x, r, c1, c2] of [[0.635, 0.068, VIF, ROUGE], [0.475, 0.058, ORANGE, 0xc83e0e]] as const) {
        rond(1, x, 0.645, r + 0.008, r + 0.008, M.LAQUE, 0x1a1c20, 18, cf);
        rond(1, x, 0.645, r, r, M.FEU, c1, 18, cf);
        rond(1, x, 0.645, r * 0.54, r * 0.54, M.FEU, c2, 12, cf);
      }
      // Double grille noire sur le capot moteur arrière.
      zone(1, { dessus: [[0.06, 0.30], [0.44, 0.30], [0.42, 0.70], [0.06, 0.70]] }, M.PLASTIQUE, NOIR);
      // Petit diffuseur arrière noir discret.
      zone(1, { face: [[-0.1, 0.06], [0.68, 0.06], [0.62, 0.24], [-0.1, 0.25]], cote: [[-0.1, 0], [0.30, 0], [0.24, 0.24], [-0.1, 0.25]] }, M.PLASTIQUE, GRIS_NOIR);
      for (const x of [0.18, 0.36]) zone(1, { face: R(x - 0.009, x + 0.009, 0.07, 0.22) }, M.LAQUE, CARBONE);
      cr.plaque(1, 0.43, 0.23, 0.048, P.PC_AR);
    },
    pieces: (o) => {
      const { so, c, carene, couleur } = o.ca, pt = new THREE.Vector3(), z0 = c.zAv + 2.38, z1 = c.zAv + 3.16, n = 10;
      // Arceau Targa galbé teinte caisse + deux courts arcs-boutants (profil signature Elise S1).
      const yPont = (z: number, x: number) => carene.surDessus(z, Math.abs(x), pt).y;
      for (const s of [-1, 1]) {
        const P3 = (i: number, j: number) => {
          const u = i / n, z = z0 + (z1 - z0) * u, xe = carene.vitre(z, carene.haut(z)) - 0.012, X = [xe, xe - 0.065, 0.50 - 0.04 * u, 0.44 - 0.04 * u, 0.40 - 0.04 * u][j];
          const k = Math.pow(1 - u, 1.35), base = yPont(z, X) - 0.005, haut = 1.112, H = [0, 0.30, 0.96, 1, 0][j];
          return new THREE.Vector3(s * X, base + Math.max(0, haut - base) * H * k, z);
        };
        const N3 = (i: number, j: number) => { const a = P3(Math.max(0, i - 1), j), b = P3(Math.min(n, i + 1), j), d = P3(i, Math.max(0, j - 1)), e = P3(i, Math.min(4, j + 1)), v = b.sub(a).cross(e.sub(d)); if (v.y < 0) v.negate(); return v.normalize(); };
        const S = (i: number, j: number) => { const p = P3(i, j), q = N3(i, j); return [p.x, p.y, p.z, q.x, q.y, q.z, 0, 0, 0]; };
        for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const A = S(i, j), B = S(i + 1, j), C = S(i + 1, j + 1), D = S(i, j + 1); so.facette(A, B, C, M.PEINTURE, couleur); so.facette(A, C, D, M.PEINTURE, couleur); }
        const F = (j: number) => { const p = P3(0, j); return [p.x, p.y, p.z, 0, 0, -1, 0, 0, 0]; };
        for (let j = 1; j < 4; j++) so.facette(F(0), F(j), F(j + 1), M.PLASTIQUE, GRIS_NOIR);
      }
      // Pont supérieur cintré et arrondi d'un montant à l'autre, lunette verticale vitrée dessous.
      const arc = (x: number) => 1.092 - 0.018 * Math.pow(Math.abs(x) / 0.44, 2.2), nx = 10;
      for (let i = 0; i < nx; i++) {
        const x0 = -0.44 + (0.88 * i) / nx, x1 = -0.44 + (0.88 * (i + 1)) / nx, xm = (x0 + x1) / 2, ym = arc(xm);
        so.geo(new THREE.BoxGeometry(x1 - x0 + 0.015, 0.062, 0.14), M.PEINTURE, couleur, new THREE.Matrix4().makeTranslation(xm, ym - 0.031, z0 + 0.055), P.AUCUN);
      }
      so.geo(new THREE.BoxGeometry(0.76, 0.24, 0.018), M.VERRE, 0x16222c, new THREE.Matrix4().makeTranslation(0, 0.94, z0 + 0.02), P.AUCUN);
      // Double sortie d'échappement ronde typique S1.
      o.sortie(0.085, 0.205, 0.036, 0.03);
    },
  },
  alcyon: {
    // Emira V6 2022 (4.412 × 1.895 × 1.225, emp 2.575, essieu Av à d=0.937, essieu Ar à d=3.512)
    archesPleines: true, sansAntenne: true, pli: 0.017,
    bouclier: [[0.50, 0.44], [0.58, 0.65]],
    creux: [[2.16, 0.48, 0.56, 0.16, 0.058], [2.90, 0.56, 0.34, 0.14, 0.044]],
    ailes: [0.028, 0.10],
    profil: [
      [0.00, 0.42], [0.05, 0.515, 0.03], [0.18, 0.60, 0.08], [0.50, 0.70, 0.18], [0.92, 0.785, 0.20], [1.18, 0.827, 0.05],
      [1.62, 1.045, 0.16], [2.06, 1.205, 0.20], [2.46, 1.225, 0.30], [2.87, 1.185, 0.22], [3.32, 1.04, 0.20],
      [3.75, 0.98, 0.16], [4.16, 0.945, 0.09], [4.34, 0.905, 0.03], [4.412, 0.72],
    ],
    ceinture: [
      [0.00, 0.45], [0.18, 0.61, 0.10], [0.52, 0.73, 0.20], [0.94, 0.79, 0.24], [1.34, 0.78, 0.26],
      [2.02, 0.795, 0.30], [2.66, 0.84, 0.26], [3.22, 0.905, 0.24], [3.74, 0.91, 0.20], [4.24, 0.86, 0.06], [4.412, 0.68],
    ],
    vitres: [
      [1.36, 0.82], [1.78, 1.04], [2.10, 1.145], [2.48, 1.16], [2.78, 1.12],
      [2.90, 1.02], [2.66, 0.90], [1.96, 0.83],
    ],
    montants: [], porte: 2.58, sansPoignee: true,
    lunette: { dessus: [[-0.10, 1.48], [0.46, 1.42], [0.52, 1.04], [0.40, 0.64], [-0.10, 0.60]] },
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;
      // Pavillon noir laqué façon Emira First Edition.
      zone(-1, { dessus: [[-0.10, 1.98], [0.85, 1.98], [0.85, 3.04], [-0.10, 3.04]], cote: [[1.96, 1.12], [2.46, 1.155], [2.96, 1.10], [3.08, 1.32], [1.96, 1.32]] }, M.LAQUE, NOIR);
      // Deux grands évents de capot sculptés en goutte pointue (signature Emira).
      zone(-1, { dessus: [[0.14, 0.38], [0.30, 0.38], [0.44, 0.56], [0.48, 0.84], [0.28, 0.80], [0.16, 0.58]], face: R(0.10, 0.60, 0.48, 0.95) }, M.PLASTIQUE, NOIR);
      // Optiques verticales fines à double lame LED boomerang.
      const coteAv: Pt[] = [[-0.1, 0.48], [0.22, 0.50], [0.56, 0.72], [0.52, 0.86], [-0.1, 0.86]];
      zone(-1, { face: [[0.62, 0.54], [0.77, 0.54], [0.89, 0.76], [0.76, 0.795], [0.635, 0.68]], cote: coteAv }, M.LAQUE, 0x15181e);
      zone(-1, { face: [[0.635, 0.555], [0.765, 0.555], [0.875, 0.75], [0.765, 0.78], [0.65, 0.675]], cote: coteAv }, M.PHARE, 0x454e5a);
      trait(-1, [[0.66, 0.565], [0.745, 0.675], [0.848, 0.76]], 0.020, M.PHARE, BLANC, coteAv);
      trait(-1, [[0.735, 0.565], [0.805, 0.66], [0.865, 0.735]], 0.017, M.PHARE, BLANC, coteAv);
      rond(-1, 0.740, 0.645, 0.036, 0.036, M.PHARE, 0xd8e0e8, 12, coteAv);
      zone(-1, { face: [[0.79, 0.748], [0.865, 0.76], [0.855, 0.778], [0.78, 0.766]], cote: coteAv }, M.CLIGNO, ORANGE);
      // Grande calandre basse agressive noire et écopes latérales.
      zone(-1, { face: [[-0.1, 0.14], [0.56, 0.14], [0.63, 0.27], [0.52, 0.37], [-0.1, 0.38]] }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[0.66, 0.16], [0.95, 0.19], [0.96, 0.42], [0.72, 0.39]], cote: R(-0.1, 0.32, 0.14, 0.44) }, M.PLASTIQUE, NOIR);
      zone(-1, { face: [[-0.1, 0.04], [0.95, 0.04], [0.95, 0.13], [-0.1, 0.13]] }, M.LAQUE, CARBONE);
      cr.plaque(-1, 0.40, 0.24, 0.050, P.PC_AV);
      // Grande prise d'air latérale sculptée en boomerang derrière la portière.
      flanc(-1, [[2.60, 0.32], [2.80, 0.28], [2.93, 0.56], [2.84, 0.85], [2.66, 0.78], [2.69, 0.56]], M.PLASTIQUE, NOIR);
      flanc(-1, [[1.30, 0.05], [3.10, 0.05], [3.10, 0.18], [1.30, 0.17]], M.LAQUE, CARBONE);
      flanc(-1, [[2.24, 0.71], [2.40, 0.71], [2.40, 0.738], [2.24, 0.738]], M.LAQUE, NOIR);
      flanc(-1, [[1.34, 0.56], [1.43, 0.565], [1.43, 0.585], [1.34, 0.58]], M.CLIGNO, ORANGE);
      // Feux arrière LED ultra-fins en C / boomerang aux angles.
      const cf: Pt[] = [[-0.1, 0.56], [0.22, 0.58], [0.34, 0.72], [0.24, 0.88], [-0.1, 0.88]];
      zone(1, { face: [[0.50, 0.70], [0.90, 0.70], [0.93, 0.82], [0.54, 0.82]], cote: cf }, M.LAQUE, 0x1a0e12);
      zone(1, { face: [[0.52, 0.71], [0.89, 0.71], [0.92, 0.81], [0.55, 0.81]], cote: cf }, M.FEU, 0x581016);
      trait(1, [[0.53, 0.72], [0.87, 0.72], [0.905, 0.76], [0.87, 0.80], [0.56, 0.80]], 0.022, M.FEU, VIF, cf);
      zone(1, { face: [[0.62, 0.753], [0.82, 0.753], [0.82, 0.768], [0.62, 0.768]], cote: cf }, M.CLIGNO, ORANGE);
      // Grilles d'extraction d'air effilées sous chaque feu (boomerang vertical).
      zone(1, { face: [[0.66, 0.36], [0.89, 0.36], [0.87, 0.65], [0.74, 0.65]], cote: R(-0.1, 0.16, 0.34, 0.66) }, M.PLASTIQUE, NOIR);
      // Diffuseur arrière noir à ailettes verticales et plaque centrée.
      zone(1, { face: [[-0.1, 0.05], [0.92, 0.05], [0.88, 0.30], [0.54, 0.37], [-0.1, 0.37]], cote: [[-0.1, 0], [0.40, 0], [0.34, 0.34], [-0.1, 0.37]] }, M.PLASTIQUE, GRIS_NOIR);
      for (const x of [0.16, 0.32, 0.64, 0.78]) zone(1, { face: R(x - 0.011, x + 0.011, 0.06, 0.29) }, M.LAQUE, CARBONE);
      cr.plaque(1, 0.56, 0.25, 0.054, P.PC_AR);
    },
    pieces: (o) => {
      const { so, c, carene } = o.ca, pt = new THREE.Vector3();
      // Lames aérodynamiques fines des prises d'air latérales en boomerang.
      for (const s of [-1, 1]) {
        const ps = carene.surFlanc(c.zAv + 2.74, 0.56, pt);
        so.geo(new THREE.BoxGeometry(0.042, 0.42, 0.10), M.LAQUE, CARBONE, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.24, s * 0.14, 0)).setPosition(s * (ps.x + 0.008), 0.56, c.zAv + 2.76), P.AUCUN);
      }
      // Deux grandes sorties d'échappement rondes écartées.
      o.sortie(0.46, 0.24, 0.050, 0.035);
      // Fin becquet de poupe intégré noir laqué.
      o.visiere(4.14, 4.38, 0.024, 0.018, 0.68, M.LAQUE, NOIR, 14, 0.09);
    },
  },
};
