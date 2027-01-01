// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Bêtes et oiseaux dessinés par pièces instanciées : quatre appels de dessin par espèce présente, deux pour tous les oiseaux. Avant = −z. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { type Animal, type Bete, CARRURE, type Oiseau, type SorteOiseau } from "./animaux.ts";
import { toon } from "./formes.ts";
import { ombresSolMobiles, placerOmbre } from "./ombres.ts";

/** Volume tendu entre des anneaux : [z, y, demi-largeur, demi-hauteur], à `n` pans, normales lisses, bouts fermés. */
function corps(anneaux: readonly (readonly [number, number, number, number])[], n = 8, teinte: (x: number, y: number, z: number) => number = () => 0xffffff): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [], col: number[] = [], c = new THREE.Color(), m = anneaux.length;
  const pt = (x: number, y: number, z: number) => { pos.push(x, y, z); c.setHex(teinte(x, y, z)); col.push(c.r, c.g, c.b); };
  for (const [z, y, w, h] of anneaux) for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * 6.2832; pt(Math.cos(a) * w, y + Math.sin(a) * h, z); }
  for (let k = 0; k < m - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + ((i + 1) % n); idx.push(a, a + n, b, b, a + n, b + n); }
  for (const k of [0, m - 1]) { const o = pos.length / 3; pt(0, anneaux[k][1], anneaux[k][0]); for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + ((i + 1) % n); if (k) idx.push(o, b, a); else idx.push(o, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (g.index) { /* sens des faces contrôlé : normales vers l'extérieur */ const P = g.getAttribute("position"), N = g.getAttribute("normal"); let s = 0; const q = anneaux[m >> 1]; for (let i = 0; i < n; i++) { const o = (m >> 1) * n + i; s += P.getX(o) * N.getX(o) + (P.getY(o) - q[1]) * N.getY(o); } if (s < 0) { const I = g.index; for (let i = 0; i < I.count; i += 3) { const a = I.getX(i); I.setX(i, I.getX(i + 1)); I.setX(i + 1, a); } g.computeVertexNormals(); } }
  return g;
}
const uni = (c: number) => () => c;
/** Même volume, posé, tourné. */
const mis = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
const petit = (w: number, h: number, L: number, c: number, n = 5) => corps([[-L / 2, 0, w * 0.5, h * 0.5], [0, 0, w, h], [L / 2, 0, w * 0.55, h * 0.55]], n, uni(c));
const fondre = (...g: THREE.BufferGeometry[]) => { const r = mergeGeometries(g)!; g.forEach((q) => q.dispose()); return r; };
/** Membre pendant de y = 0 à −L ; bout de couleur propre (sabot). */
const patte = (r0: number, r1: number, L: number, bout: number) => { const g = corps([[-0.08 * L, 0, r0 * 0.3, r0 * 0.5], [0.05 * L, 0, r0 * 0.8, r0 * 1.2], [L * 0.42, 0, r1 * 1.15, r1 * 1.2], [L * 0.5, 0, r1 * 1.05, r1 * 1.1], [L * 0.9, 0, r1, r1], [L * 0.9 + 0.001, 0, r1 * 1.2, r1 * 1.25], [L, 0, r1 * 1.3, r1 * 1.4]], 6, (_x, _y, z) => (z > L * 0.89 ? bout : z > L * 0.45 ? 0xe4ddd2 : 0xffffff)); return g.rotateX(Math.PI / 2); };

/** Articulations : épaule (tête) en y et z, hanche en y, pattes à ±x, avant et arrière, longueur de patte, angle de tête basse. */
interface Squelette { cou: readonly [number, number]; hanche: number; x: number; av: number; ar: number; L: number; brout: number; geos(): { corps: THREE.BufferGeometry; tete: THREE.BufferGeometry; patte: THREE.BufferGeometry } }
const taches = (x: number, y: number, z: number) => (Math.sin(z * 5.1 + (x > 0 ? 1.3 : 4.1)) + Math.sin(y * 6.3 + z * 2.2 + (x > 0 ? 0 : 2.6)) > 0.35 ? 0x3a322e : 0xffffff);
const BETES: Record<Animal, Squelette> = {
  vache: { cou: [1.2, -0.72], hanche: 0.78, x: 0.19, av: -0.6, ar: 0.62, L: 0.78, brout: 1.1, geos: () => ({
    corps: fondre(corps([[-0.86, 1.1, 0.13, 0.2], [-0.72, 1.04, 0.27, 0.36], [-0.4, 1.02, 0.33, 0.39], [-0.05, 0.99, 0.37, 0.42], [0.4, 1.0, 0.36, 0.41], [0.7, 1.08, 0.31, 0.33], [0.86, 1.14, 0.2, 0.22]], 10, taches), mis(petit(0.15, 0.11, 0.3, 0xe9b7ab), 0, 0.6, 0.46), mis(petit(0.022, 0.022, 0.72, 0xd8cfc4), 0, 0.92, 0.91, Math.PI / 2 - 0.08), mis(petit(0.05, 0.05, 0.2, 0x4a3e36), 0, 0.54, 0.94, Math.PI / 2)),
    tete: fondre(corps([[0.12, -0.04, 0.13, 0.24], [-0.2, 0.05, 0.12, 0.18], [-0.4, 0.12, 0.13, 0.14], [-0.54, 0.09, 0.125, 0.13], [-0.66, 0.04, 0.1, 0.112], [-0.77, 0.01, 0.105, 0.1], [-0.81, 0.01, 0.075, 0.07]], 8, (x, _y, z) => (z < -0.7 ? 0xd9a698 : z < -0.35 && Math.abs(x) < 0.07 ? 0xffffff : z < -0.3 ? 0x6b5a50 : 0xffffff)), ...[-1, 1].flatMap((s) => [mis(petit(0.09, 0.03, 0.13, 0x6b5a50), s * 0.19, 0.17, -0.42, 0, 0, s * 0.3), mis(corps([[0, 0, 0.026, 0.026], [0.2, 0, 0.006, 0.006]], 5, uni(0xe8dfc8)), s * 0.1, 0.22, -0.43, -0.9, s * 0.8), mis(petit(0.02, 0.022, 0.035, 0x14110f, 4), s * 0.115, 0.14, -0.55)])),
    patte: patte(0.115, 0.052, 0.78, 0x2f2824) }) },
  cheval: { cou: [1.34, -0.66], hanche: 0.98, x: 0.16, av: -0.58, ar: 0.62, L: 0.98, brout: 1.5, geos: () => ({
    corps: fondre(corps([[-0.82, 1.24, 0.14, 0.22], [-0.66, 1.2, 0.24, 0.32], [-0.3, 1.18, 0.29, 0.33], [0.1, 1.17, 0.31, 0.34], [0.45, 1.22, 0.31, 0.34], [0.72, 1.26, 0.26, 0.29], [0.86, 1.26, 0.13, 0.17]], 10), mis(corps([[0, 0, 0.05, 0.05], [0.3, 0, 0.09, 0.075], [0.72, 0, 0.03, 0.03]], 6, uni(0x3a2c24)), 0, 1.36, 0.84, 1.25)),
    tete: fondre(corps([[0.1, -0.1, 0.13, 0.26], [-0.16, 0.12, 0.105, 0.2], [-0.4, 0.4, 0.085, 0.145], [-0.52, 0.52, 0.085, 0.12]], 8), mis(corps([[0.14, 0, 0.075, 0.09], [-0.02, 0, 0.09, 0.125], [-0.24, -0.02, 0.068, 0.085], [-0.42, -0.03, 0.06, 0.068], [-0.48, -0.03, 0.045, 0.05]], 8, (_x, _y, z) => (z < -0.36 ? 0x5a4a42 : 0xffffff)), 0, 0.52, -0.52, -0.75),
      mis(corps([[0, 0, 0.022, 0.05], [0.34, 0, 0.026, 0.09], [0.7, 0, 0.02, 0.05]], 5, uni(0x3a2c24)), 0, 0.68, -0.5, 0.86), ...[-1, 1].flatMap((s) => [mis(corps([[0, 0, 0.03, 0.022], [0.13, 0, 0.006, 0.006]], 5), s * 0.05, 0.62, -0.5, -1.35), mis(petit(0.015, 0.02, 0.035, 0x14110f, 4), s * 0.086, 0.5, -0.58)])),
    patte: patte(0.125, 0.05, 0.98, 0x2c2622) }) },
  mouton: { cou: [0.66, -0.36], hanche: 0.4, x: 0.13, av: -0.28, ar: 0.3, L: 0.4, brout: 1.05, geos: () => ({
    corps: fondre(corps([[-0.5, 0.62, 0.12, 0.13], [-0.4, 0.6, 0.23, 0.24], [-0.14, 0.59, 0.28, 0.27], [0.16, 0.59, 0.29, 0.28], [0.42, 0.61, 0.24, 0.24], [0.54, 0.62, 0.12, 0.13]], 9), mis(petit(0.05, 0.05, 0.16, 0xf0ece0), 0, 0.6, 0.56, 1.1)),
    tete: fondre(corps([[0.08, 0, 0.13, 0.15], [-0.1, 0.08, 0.11, 0.12], [-0.18, 0.1, 0.085, 0.095]], 7), corps([[-0.12, 0.11, 0.075, 0.09], [-0.24, 0.09, 0.068, 0.078], [-0.38, 0.03, 0.045, 0.05]], 7, uni(0x4a423d)), ...[-1, 1].map((s) => mis(petit(0.055, 0.02, 0.07, 0x4a423d, 4), s * 0.115, 0.13, -0.2, 0, 0, -s * 0.35))),
    patte: patte(0.05, 0.028, 0.4, 0x3a332f) }) },
  chevreuil: { cou: [0.78, -0.36], hanche: 0.56, x: 0.09, av: -0.3, ar: 0.33, L: 0.56, brout: 1.45, geos: () => ({
    corps: corps([[-0.45, 0.74, 0.07, 0.1], [-0.34, 0.71, 0.13, 0.17], [-0.05, 0.7, 0.15, 0.17], [0.25, 0.73, 0.15, 0.17], [0.42, 0.76, 0.11, 0.13], [0.5, 0.77, 0.06, 0.08]], 8, (_x, y, z) => (z > 0.48 ? 0xfff6e8 : y < 0.6 ? 0xeadcc8 : 0xffffff)),
    tete: fondre(corps([[0.06, -0.05, 0.07, 0.13], [-0.1, 0.12, 0.055, 0.09], [-0.2, 0.28, 0.05, 0.07]], 7), corps([[-0.12, 0.33, 0.045, 0.05], [-0.22, 0.32, 0.055, 0.062], [-0.36, 0.27, 0.032, 0.036], [-0.41, 0.26, 0.022, 0.025]], 7, (_x, _y, z) => (z < -0.37 ? 0x1c1613 : 0xffffff)), ...[-1, 1].flatMap((s) => [mis(corps([[0, 0, 0.03, 0.016], [0.08, 0, 0.034, 0.016], [0.17, 0, 0.006, 0.006]], 5), s * 0.045, 0.36, -0.15, -1.1, s * 0.7), mis(corps([[0, 0, 0.012, 0.012], [0.17, 0, 0.005, 0.005]], 4, uni(0x5a4636)), s * 0.025, 0.37, -0.19, -1.4, s * 0.15)])),
    patte: patte(0.055, 0.02, 0.56, 0x221b17) }) },
  lapin: { cou: [0.17, -0.09], hanche: 0.09, x: 0.045, av: -0.08, ar: 0.09, L: 0.09, brout: 0.7, geos: () => ({
    corps: fondre(corps([[-0.14, 0.13, 0.05, 0.055], [-0.03, 0.14, 0.07, 0.075], [0.09, 0.13, 0.085, 0.09], [0.17, 0.11, 0.05, 0.055]], 7), mis(petit(0.03, 0.03, 0.05, 0xffffff, 5), 0, 0.14, 0.19)),
    tete: fondre(corps([[0.03, 0.02, 0.045, 0.045], [-0.04, 0.05, 0.05, 0.052], [-0.11, 0.035, 0.026, 0.028]], 6), ...[-1, 1].map((s) => mis(corps([[0, 0, 0.014, 0.008], [0.06, 0, 0.018, 0.008], [0.12, 0, 0.005, 0.004]], 4), s * 0.022, 0.09, -0.02, -1.25, s * 0.25))),
    patte: patte(0.03, 0.016, 0.09, 0xe4ddd2) }) },
  // Biche : plus grande et plus haute que le chevreuil, long cou, grandes oreilles, miroir clair à la croupe, sans bois
  biche: { cou: [1.2, -0.55], hanche: 0.84, x: 0.13, av: -0.46, ar: 0.5, L: 0.84, brout: 1.6, geos: () => ({
    corps: fondre(corps([[-0.7, 1.08, 0.1, 0.16], [-0.54, 1.05, 0.2, 0.27], [-0.12, 1.03, 0.22, 0.26], [0.34, 1.09, 0.22, 0.26], [0.6, 1.14, 0.18, 0.22], [0.72, 1.13, 0.09, 0.14]], 9, (_x, y, z) => (z > 0.66 ? 0xfff0d8 : y < 0.86 ? 0xeadcc8 : 0xffffff)), mis(petit(0.035, 0.03, 0.13, 0xfff6e8), 0, 1.12, 0.77, 1.2)),
    tete: fondre(corps([[0.08, -0.08, 0.11, 0.18], [-0.12, 0.14, 0.075, 0.13], [-0.27, 0.36, 0.062, 0.09]], 8), corps([[-0.18, 0.42, 0.06, 0.068], [-0.3, 0.41, 0.074, 0.08], [-0.48, 0.34, 0.042, 0.047], [-0.56, 0.32, 0.028, 0.032]], 8, (_x, _y, z) => (z < -0.51 ? 0x1c1613 : z < -0.45 ? 0xf1e4cd : 0xffffff)),
      ...[-1, 1].flatMap((s) => [mis(corps([[0, 0, 0.035, 0.018], [0.11, 0, 0.05, 0.018], [0.23, 0, 0.006, 0.006]], 5, uni(0xd8c4a8)), s * 0.06, 0.47, -0.22, -1.15, s * 0.75), mis(petit(0.014, 0.016, 0.022, 0x14110f, 4), s * 0.07, 0.43, -0.34)])),
    patte: patte(0.078, 0.027, 0.84, 0x221b17) }) },
  // Sanglier : trapu, épaules hautes, hure longue au groin plat, crête de soies, pattes courtes
  sanglier: { cou: [0.66, -0.42], hanche: 0.4, x: 0.15, av: -0.3, ar: 0.36, L: 0.4, brout: 0.6, geos: () => ({
    corps: fondre(corps([[-0.55, 0.68, 0.17, 0.2], [-0.4, 0.69, 0.27, 0.32], [-0.14, 0.66, 0.28, 0.33], [0.18, 0.6, 0.25, 0.27], [0.46, 0.58, 0.21, 0.23], [0.6, 0.58, 0.09, 0.11]], 9, (_x, y) => (y > 0.8 ? 0xb9b0a6 : y < 0.45 ? 0x8a8078 : 0xffffff)),
      mis(corps([[-0.45, 0, 0.012, 0.02], [-0.2, 0.05, 0.035, 0.09], [0.2, 0, 0.025, 0.06], [0.45, -0.07, 0.008, 0.015]], 5, uni(0x2a221d)), 0, 0.96, -0.05, 0.08), mis(corps([[0, 0, 0.022, 0.022], [0.22, 0, 0.008, 0.008]], 4, uni(0x2a221d)), 0, 0.68, 0.57, 1.0)),
    tete: fondre(corps([[0.1, 0, 0.21, 0.25], [-0.1, 0.02, 0.17, 0.21], [-0.28, -0.04, 0.11, 0.13], [-0.46, -0.1, 0.065, 0.072], [-0.5, -0.11, 0.062, 0.066]], 8, (_x, _y, z) => (z < -0.3 ? 0x8f847a : 0xffffff)), corps([[-0.49, -0.11, 0.07, 0.066], [-0.53, -0.11, 0.07, 0.066]], 8, uni(0x6d5752)),
      ...[-1, 1].flatMap((s) => [mis(corps([[0, 0, 0.05, 0.022], [0.07, 0, 0.038, 0.016], [0.13, 0, 0.005, 0.004]], 4, uni(0x4a3d34)), s * 0.12, 0.17, -0.04, -1.3, s * 0.55), mis(petit(0.013, 0.013, 0.018, 0x0c0a09, 4), s * 0.12, 0.08, -0.22), mis(corps([[0, 0, 0.012, 0.012], [0.07, 0, 0.003, 0.003]], 4, uni(0xe8dfc8)), s * 0.072, -0.13, -0.4, -1.1, s * 0.6)])),
    patte: patte(0.085, 0.035, 0.4, 0x14100e) }) },
};
const ROBES: Record<Animal, readonly number[]> = { vache: [0xf4efe6, 0xf4efe6, 0xa8683c, 0xc98e55, 0xe6d3b0, 0x4a3830], cheval: [0x7a4a2c, 0x9a6236, 0x4b3326, 0xcfc8bd, 0xb58a56, 0x2f2825], mouton: [0xeee8da, 0xe4dcca, 0xf3efe5, 0xd8cdb8], chevreuil: [0xa9713f, 0x9a6638, 0xb27c49], lapin: [0x9b8468, 0x86725c, 0xb29a7c], biche: [0x6e4526, 0x65472f, 0x77502f], sanglier: [0x1f1916, 0x191615, 0x261d18] };
const TEINTES: Record<SorteOiseau, number> = { mouette: 0xf4f5f6, corbeau: 0x1d1e24, passereau: 0x4a4038, rapace: 0x6e4e34 }, TAILLES: Record<SorteOiseau, number> = { mouette: 1.05, corbeau: 0.86, passereau: 0.42, rapace: 1.5 };

type Lot = Record<"corps" | "tete" | "patte", THREE.InstancedMesh>;
export class ModeleAnimaux {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly racine = new THREE.Group(); private lots: Partial<Record<Animal, Lot>> = {}; private oiseau: THREE.InstancedMesh; private aile: THREE.InstancedMesh; private ombres: THREE.InstancedMesh;
  private mat = toon({ vertexColors: true, roughness: 0.86, metalness: 0 }); private matAile = toon({ vertexColors: true, roughness: 0.8, metalness: 0, side: THREE.DoubleSide });
  private c = new THREE.Color(); private o = new THREE.Object3D(); private A = new THREE.Matrix4(); private B = new THREE.Matrix4();
  private max: number;
  constructor(max = 70, oiseaux = 80) {
    this.max = max; const pose = (m: THREE.InstancedMesh) => { m.setColorAt(0, this.c); m.count = 0; m.visible = false; m.frustumCulled = false; this.racine.add(m); return m; };
    this.oiseau = pose(new THREE.InstancedMesh(fondre(corps([[-0.24, 0.02, 0.012, 0.012], [-0.17, 0.02, 0.035, 0.035], [-0.06, 0, 0.055, 0.055], [0.08, 0, 0.05, 0.045], [0.2, 0.01, 0.03, 0.014], [0.32, 0.01, 0.06, 0.006]], 6, (_x, _y, z) => (z < -0.2 ? 0xd9a03a : 0xffffff))), this.mat, oiseaux));
    // Aile droite : bras puis main, attachée en x = 0 ; la gauche est son miroir
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.1, 0, 0, 0.1, 0.3, 0.03, 0.09, 0.3, 0.03, -0.13, 0.62, 0, 0.06, 0.66, 0, 0.02], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5]); const k = [1, 1, 0.88, 0.95, 0.35, 0.3]; g.setAttribute("color", new THREE.Float32BufferAttribute(k.flatMap((v) => [v, v, v]), 3)); g.computeVertexNormals();
    this.aile = pose(new THREE.InstancedMesh(g, this.matAile, oiseaux * 2)); this.ombres = ombresSolMobiles(max); this.racine.add(this.ombres);
  }
  private lot(e: Animal): Lot {
    let l = this.lots[e]; if (l) return l; const g = BETES[e].geos(), faire = (q: THREE.BufferGeometry, n: number) => { const m = new THREE.InstancedMesh(q, this.mat, n); m.setColorAt(0, this.c); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.racine.add(m); return m; };
    return (this.lots[e] = l = { corps: faire(g.corps, this.max), tete: faire(g.tete, this.max), patte: faire(g.patte, this.max * 4) });
  }
  private mettre(m: THREE.InstancedMesh, M: THREE.Matrix4) { if (m.count >= m.instanceMatrix.count) return; m.setMatrixAt(m.count, M); m.setColorAt(m.count++, this.c); }
  suivre(betes: readonly Bete[], oiseaux: readonly Oiseau[]) {
    for (const k in this.lots) { const l = this.lots[k as Animal]!; l.corps.count = l.tete.count = l.patte.count = 0; } this.oiseau.count = this.aile.count = this.ombres.count = 0;
    for (const b of betes) this.bete(b); for (const o of oiseaux) this.voler(o);
    for (const k in this.lots) { const l = this.lots[k as Animal]!; this.finir(l.corps); this.finir(l.tete); this.finir(l.patte); } this.finir(this.oiseau); this.finir(this.aile); this.finir(this.ombres);
  }
  private finir(m: THREE.InstancedMesh) { m.visible = m.count > 0; if (!m.visible) return; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) { m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, m.count * 3); m.instanceColor.needsUpdate = true; } }
  private bete(b: Bete) {
    const S = BETES[b.espece], l = this.lot(b.espece), o = this.o, R = ROBES[b.espece], galop = b.vit > 2.2, ample = Math.min(1, b.vit / 0.5) * (galop ? 1.35 : 0.8), saut = galop ? Math.abs(Math.sin(b.phase)) * (b.espece === "vache" ? 0.06 : 0.13) * (S.hanche / 0.6) : b.espece === "lapin" && b.vit > 0.2 ? Math.abs(Math.sin(b.phase)) * 0.06 : 0;
    this.c.setHex(R[Math.floor(b.robe * R.length) % R.length]);
    const affaisse = b.couche * S.L * 0.74, souffle = 1 + 0.008 * Math.sin(b.tic * 1.7 + b.vif * 6);
    if (this.ombres.count < this.max) placerOmbre(this.ombres, this.ombres.count++, b.x, b.y, b.z, CARRURE[b.espece].L * 0.95 * b.e, CARRURE[b.espece].l * 1.5 * b.e, b.cap, b.pente);
    o.rotation.set(b.pente + (galop ? 0.07 * Math.sin(b.phase + 0.8) : 0), -b.cap, b.couche * 0.09 * (b.vif > 0.5 ? 1 : -1), "YXZ"); o.position.set(b.x, b.y + (saut - affaisse) * b.e, b.z); o.scale.set(b.e * souffle, b.e, b.e); o.updateMatrix(); this.A.copy(o.matrix); this.mettre(l.corps, this.A);
    const M = this.A, B = this.B; o.scale.set(1, 1, 1);
    // Tête : baissée depuis l'épaule, tournée vers ce qu'elle regarde ; elle dodeline au pas
    o.position.set(0, S.cou[0], S.cou[1]); o.rotation.set(-b.bas * S.brout * (1 - b.couche * 0.6) + 0.05 * Math.sin(b.phase * 2) * Math.min(1, b.vit), -b.tete * (1 - 0.45 * Math.max(0, b.bas)), 0, "YXZ"); o.updateMatrix(); this.mettre(l.tete, B.multiplyMatrices(M, o.matrix));
    for (let i = 0; i < 4; i++) {
      const c = i % 2 ? 1 : -1, av = i < 2, f = b.phase + (galop ? (av ? 0 : 2.4) + c * 0.3 : (av ? 0 : Math.PI / 2) + (c > 0 ? 0 : Math.PI)); o.position.set(c * S.x, S.hanche + 0.03, av ? S.av : S.ar);
      // Couchée : pattes repliées sous le corps
      const plie = b.couche * (av ? 1.35 : -1.35); o.rotation.set(0.42 * Math.sin(f) * ample * (1 - b.couche) - b.pente * 0.7 + plie, 0, 0, "YXZ"); o.scale.set(1, 1 - 0.45 * b.couche - (galop ? 0.16 * Math.max(0, Math.cos(f)) : 0.07 * Math.max(0, Math.cos(f)) * ample), 1); o.updateMatrix(); this.mettre(l.patte, B.multiplyMatrices(M, o.matrix));
    }
    o.scale.set(1, 1, 1);
  }
  private voler(q: Oiseau) {
    const o = this.o, e = q.e * TAILLES[q.sorte], M = this.A, B = this.B; this.c.setHex(TEINTES[q.sorte]); o.position.set(q.x, q.y + (1 - q.ouvert) * 0.09 * e, q.z); o.rotation.set(-q.pique + Math.max(-0.4, Math.min(0.5, q.vy * 0.09)) * q.ouvert + (1 - q.ouvert) * 0.25, -q.cap, -q.roulis, "YXZ"); o.scale.setScalar(e); o.updateMatrix(); M.copy(o.matrix); this.mettre(this.oiseau, M);
    if (q.sorte === "mouette") this.c.setHex(0xc4cad0);
    for (const s of [-1, 1]) { o.position.set(s * 0.03, 0.03, -0.02); o.rotation.set(0, s * (1 - q.ouvert) * -1.35, s * (q.aile * q.ouvert - (1 - q.ouvert) * 0.35), "YXZ"); o.scale.set(s * (0.45 + 0.55 * q.ouvert), 1, 1); o.updateMatrix(); this.mettre(this.aile, B.multiplyMatrices(M, o.matrix)); }
    o.scale.set(1, 1, 1);
  }
}

/** Yeux d'une bête qui renvoient les phares : points d'une taille fixe à l'écran, visibles de très loin, hors brouillard. */
export class YeuxGibier {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly points: THREE.Points; private l: number[] = [];
  constructor(max = 12) {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(max * 3), 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd8ffb0, size: 2.5, sizeAttenuation: false, fog: false, toneMapped: false })); this.points.frustumCulled = false; this.points.visible = false;
  }
  /** `lire` remplit [x, y, z, …] ; `null` sans phares ou de jour. */
  suivre(lire: ((out: number[]) => number[]) | null) {
    const a = this.points.geometry.getAttribute("position") as THREE.BufferAttribute, l = lire ? lire(this.l) : [], n = Math.min(a.count, l.length / 3);
    this.points.visible = n > 0; if (!n) return;
    for (let i = 0; i < n * 3; i++) (a.array as Float32Array)[i] = l[i];
    a.needsUpdate = true; this.points.geometry.setDrawRange(0, n);
  }
}
