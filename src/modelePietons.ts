// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { facetter, toon } from "./formes.ts";
import { OMBRE_SEULE } from "./ombres.ts";
import type { Pieton } from "./pietons.ts";

/**
 * Passants dessinés par pièces instanciées : une vingtaine d'appels de dessin pour toute la foule. Cotes pour 1,75 m, avant = −z.
 * Chaque pièce porte jusqu'à trois teintes par personne (`zone` 0, 1, 2) : manche courte et bras nu, chaussure et semelle, rayures…
 * sortent ainsi du même maillage.
 */
const HANCHE = 0.9, CUISSE = 0.42, TIBIA = 0.4, PIED = 0.08, EPAULE = 1.375, BRAS = 0.28, COU = 1.47;

/** Anneau d'une forme : hauteur, demi-largeur, demi-profondeur, recul, carré (2 = ellipse), zone de la bande au-dessus. */
type Anneau = [y: number, x: number, z: number, c?: number, n?: number, zone?: number];
/** Peau tendue sur des anneaux, de bas en haut. `arc` : ouverture devant (rad) ; `relief` : retouche d'un point (angle depuis l'avant). */
function tendre(A: Anneau[], seg: number, o: { arc?: number; relief?: (p: THREE.Vector3, angle: number) => void } = {}) {
  const N = A.length, arc = o.arc ?? 0, G = A.map(([y, x, z, c = 0, n = 2]) => Array.from({ length: seg + 1 }, (_, j) => {
    const a = arc / 2 + (j / seg) * (Math.PI * 2 - arc), s = Math.sin(a), k = Math.cos(a), f = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / n), p = new THREE.Vector3(-x * f(s), y, c - z * f(k));
    o.relief?.(p, Math.min(a, Math.PI * 2 - a)); return p;
  }));
  const pos: number[] = [], nor: number[] = [], zone: number[] = [], idx: number[] = [], u = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3();
  const rang = (i: number, z: number) => {
    const d = pos.length / 3;
    for (let j = 0; j <= seg; j++) {
      u.subVectors(G[i][arc ? Math.min(seg, j + 1) : (j + 1) % seg || (j === seg ? 1 : seg)], G[i][arc ? Math.max(0, j - 1) : (j || seg) - 1]); v.set(0, 0, 0); if (i < N - 1) v.add(w.subVectors(G[i + 1][j], G[i][j]).normalize()); if (i) v.add(w.subVectors(G[i][j], G[i - 1][j]).normalize());
      u.cross(v).normalize(); const p = G[i][j]; pos.push(p.x, p.y, p.z); nor.push(u.x, u.y, u.z); zone.push(z);
    }
    return d;
  };
  let bas = -1;
  for (let i = 0; i < N - 1; i++) {
    const z = A[i][5] ?? 0; if (bas < 0 || z !== (A[i - 1][5] ?? 0)) bas = rang(i, z); const haut = rang(i + 1, z);
    for (let j = 0; j < seg; j++) { const a = bas + j, b = haut + j; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    bas = haut;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("zone", new THREE.Float32BufferAttribute(zone, 1)); g.setIndex(idx); return g;
}
const boule = (rx: number, ry: number, rz: number, x = 0, y = 0, z = 0, w = 8, h = 6, ...reste: number[]) => new THREE.SphereGeometry(1, w, h, ...reste).scale(rx, ry, rz).translate(x, y, z);
const pave = (a: number, b: number, c: number, x: number, y: number, z: number) => new THREE.BoxGeometry(a, b, c).translate(x, y, z);
/** Fusion : nuance propre à chaque morceau (1 = teinte pleine, 0 = noir) et zone de teinte, si le morceau n'a pas les siennes. */
function unir(...p: [g: THREE.BufferGeometry, nuance?: number, zone?: number][]) {
  const g = mergeGeometries(p.map(([o, t = 1, z = 0]) => {
    const n = o.getAttribute("position").count; o.deleteAttribute("uv"); o.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3).fill(t), 3));
    if (!o.getAttribute("zone")) o.setAttribute("zone", new THREE.BufferAttribute(new Float32Array(n).fill(z), 1)); return o;
  }))!;
  p.forEach(([o]) => o.dispose()); return g;
}
/** Coupe un buste en bandes : encolure (zone 1) et rayures (zone 2), sans changer sa forme. */
function rayer(A: Anneau[]): Anneau[] {
  const coupes: [number, number][] = [[0, 0]]; for (let y = 0.945; y < 1.3; y += 0.058) coupes.push([y, 2], [y + 0.022, 0]); coupes.push([1.438, 1]);
  const zone = (y: number) => coupes.filter(([c]) => c <= y + 1e-6).at(-1)![1], y1 = A[A.length - 1][0];
  const ys = [...new Set([...A.map((a) => a[0]), ...coupes.map((c) => c[0]).filter((y) => y > A[0][0] && y < y1)])].sort((a, b) => a - b).filter((y, i, t) => !i || y - t[i - 1] > 0.004 || coupes.some((c) => c[0] === y));
  return ys.map((y) => { const i = Math.max(0, A.findIndex((a) => a[0] >= y) - 1), a = A[i], b = A[i + 1], f = (y - a[0]) / (b[0] - a[0]), av = A[i - 1] ?? a, ap = A[i + 2] ?? b, L = b[0] - a[0];
    // Courbe lissée : une bande de plus ne fait pas de pli.
    const m = (k: number, d = 0) => { const v = (q: Anneau) => (q[k] ?? d) as number, p0 = ((v(b) - v(av)) / (b[0] - av[0])) * L, p1 = ((v(ap) - v(a)) / (ap[0] - a[0])) * L, f2 = f * f, f3 = f2 * f; return v(a) * (2 * f3 - 3 * f2 + 1) + p0 * (f3 - 2 * f2 + f) + v(b) * (3 * f2 - 2 * f3) + p1 * (f3 - f2); };
    return [y, m(1), m(2), m(3), m(4, 2), zone(y)]; });
}
const BUSTE_H: Anneau[] = [[0.845, 0.162, 0.144, 0, 2.5], [0.95, 0.15, 0.108, 0, 2.3], [1.07, 0.15, 0.103, 0, 2.3], [1.2, 0.167, 0.112, -0.003, 2.4], [1.31, 0.182, 0.108, 0, 2.4], [1.375, 0.176, 0.092, 0.004, 2.2], [1.415, 0.142, 0.078, 0.007, 2.1], [1.446, 0.084, 0.065, 0.008], [1.466, 0.058, 0.056, 0.008]];
const BUSTE_F: Anneau[] = [[0.845, 0.165, 0.143, 0, 2.4], [0.95, 0.15, 0.112, 0, 2.2], [1.08, 0.123, 0.09, 0, 2.2], [1.19, 0.137, 0.094, 0, 2.2], [1.26, 0.148, 0.098, 0, 2.2], [1.32, 0.155, 0.095, 0.002, 2.3], [1.375, 0.150, 0.083, 0.005, 2.2], [1.415, 0.120, 0.07, 0.007, 2.1], [1.446, 0.073, 0.06, 0.008], [1.466, 0.053, 0.053, 0.008]];
const poitrine = (p: THREE.Vector3, a: number) => { if (a < 1.35) p.z -= 0.034 * Math.exp(-(((p.y - 1.255) / 0.062) ** 2)) * Math.cos(a / 0.86) ** 0.6 * (1 - 0.3 * Math.exp(-((a / 0.3) ** 2))); };
/** Chaussure ou pied nu (zone 1), semelle et lanière (zone 2). */
const soulier = (): [THREE.BufferGeometry, number, number][] => [
  [tendre([[-0.462, 0.043, 0.122, -0.044, 2.4], [-0.44, 0.041, 0.112, -0.038, 2.3], [-0.415, 0.036, 0.075, -0.012], [-0.385, 0.033, 0.042, 0.004], [-0.37, 0.028, 0.034, 0.004]], 10), 1, 1],
  [tendre([[-0.4801, 0.002, 0.005, -0.044], [-0.48, 0.045, 0.126, -0.044, 2.5], [-0.46, 0.046, 0.127, -0.044, 2.5], [-0.459, 0.03, 0.09, -0.044, 2.4]], 10), 0.9, 2],
  [new THREE.CylinderGeometry(1, 1, 0.024, 10).rotateX(Math.PI / 2).scale(0.044, 0.05, 1).translate(0, -0.456, -0.082), 1, 2]].map(([g, n, z]) => { const G = g as THREE.BufferGeometry; G.deleteAttribute("zone"); return [G, n as number, z as number]; });

const bustier = (A: Anneau[]) => unir([tendre(A.flatMap(([y, x, z, c, n]): Anneau[] => { const a: Anneau = [y, x, z, c, n, y >= 1.319 ? 1 : 0]; return y === 1.08 ? [[1.045, 0.129, 0.094, 0, 2.2, 2], [1.085, 0.123, 0.09, 0, 2.2]] : [a]; }), 12, { relief: poitrine })],
  ...[-1, 1].flatMap((c) => [[-0.1, 1.31, -0.06, 1.425], [-0.06, 1.425, 0.07, 1.41], [0.07, 1.41, 0.102, 1.31]].map(([z0, y0, z1, y1]) => [new THREE.BoxGeometry(0.02, Math.hypot(y1 - y0, z1 - z0) + 0.012, 0.012).rotateX(Math.atan2(z1 - z0, y1 - y0)).translate(c * 0.078, (y0 + y1) / 2, (z0 + z1) / 2), 1, 0] as [THREE.BufferGeometry, number, number])));

const GEOS = {
  // Zone 1 : sourcils ; zone 2 : barbe, ou la peau.
  tete: () => {
    const crane = (k: number, ...reste: number[]) => {
      const g = boule(0.077 * k, 0.115 * k, 0.094 * k, 0, 1.615, 0, 10, ...(reste as [number])), P = g.getAttribute("position");
      for (let i = 0; i < P.count; i++) { const b = Math.max(0, 1.6 - P.getY(i)) / 0.1; P.setX(i, P.getX(i) * (1 - 0.24 * b * b)); if (P.getZ(i) > 0) P.setZ(i, P.getZ(i) * (1 - 0.35 * b)); }
      return g;
    };
    return unir([crane(1, 7)], [tendre([[1.405, 0.074, 0.06, 0.01], [1.44, 0.054, 0.052, 0.01], [1.48, 0.046, 0.048, 0.01], [1.56, 0.047, 0.05, 0.008]], 9), 0.95], [boule(0.012, 0.022, 0.017, 0, 1.598, -0.093, 6, 4), 0.97],
      [boule(0.01, 0.008, 0.006, -0.03, 1.626, -0.085, 6, 4), 0.06], [boule(0.01, 0.008, 0.006, 0.03, 1.626, -0.085, 6, 4), 0.06], [boule(0.017, 0.004, 0.006, -0.031, 1.646, -0.084, 5, 3), 0.9, 1], [boule(0.017, 0.004, 0.006, 0.031, 1.646, -0.084, 5, 3), 0.9, 1],
      [boule(0.021, 0.005, 0.006, 0, 1.558, -0.085, 6, 3), 0.62], [boule(0.011, 0.024, 0.015, -0.077, 1.61, 0.008, 5, 4), 0.93], [boule(0.011, 0.024, 0.015, 0.077, 1.61, 0.008, 5, 4), 0.93],
      [crane(1.035, 4, 0, Math.PI * 2, 1.93, 1.2), 1, 2]);
  },
  // Pattes sur les tempes, front dégagé, un peu de volume devant.
  court: () => {
    const g = boule(0.087, 0.112, 0.105, 0, 0, 0, 11, 6, 0, 6.2832, 0, 1.6).rotateX(0.5).translate(0, 1.636, 0.01), P = g.getAttribute("position");
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (y > 1.69 && z < 0.02) P.setY(i, y + 0.012 * Math.min(1, (0.02 - z) / 0.06));
      if (i >= P.count - 12) P.setY(i, y + (Math.abs(x) > 0.055 && z < 0.03 ? -0.03 : z < -0.05 ? 0.008 * Math.sin(x * 90) : 0));
    }
    g.computeVertexNormals(); return unir([g]);
  },
  long: () => unir([tendre([[1.39, 0.05, 0.02, 0.065], [1.43, 0.082, 0.034, 0.062], [1.53, 0.093, 0.052, 0.05], [1.62, 0.092, 0.06, 0.042], [1.7, 0.06, 0.05, 0.035]], 10), 0.96]),
  /** Chignon, queue de cheval ou volume bouclé selon l'échelle. */
  meche: () => unir([boule(1, 1, 1, 0, 0, 0, 9, 7), 0.97]),
  casquette: () => unir([boule(0.091, 0.1, 0.105, 0, 1.652, 0.006, 12, 6, 0, 6.2832, 0, 1.57)], [boule(0.066, 0.008, 0.07, 0, 1.657, -0.118, 10, 4), 0.9, 1]),
  chapeau: () => unir([tendre([[1.671, 0.09, 0.1, 0.005], [1.662, 0.165, 0.178, 0.005], [1.67, 0.166, 0.179, 0.005], [1.682, 0.092, 0.102, 0.005, 2, 1], [1.712, 0.09, 0.1, 0.005], [1.765, 0.078, 0.088, 0.005], [1.782, 0.05, 0.06, 0.005], [1.78, 0.002, 0.002, 0.005]], 14)]),
  lunettes: () => unir([boule(0.024, 0.017, 0.007, -0.03, 1.626, -0.092, 8, 4)], [boule(0.024, 0.017, 0.007, 0.03, 1.626, -0.092, 8, 4)], [pave(0.13, 0.006, 0.005, 0, 1.632, -0.08)], [pave(0.005, 0.006, 0.09, -0.077, 1.632, -0.043)], [pave(0.005, 0.006, 0.09, 0.077, 1.632, -0.043)]),
  busteH: () => unir([tendre(rayer(BUSTE_H), 10)]),
  busteF: () => unir([tendre(rayer(BUSTE_F), 12, { relief: poitrine })]),
  /** Haut à fines bretelles (robe d'été, débardeur, maillot) : épaules nues (zone 1), taille marquée d'une ceinture (zone 2). */
  /** Haut à fines bretelles (robe d'été, débardeur) : épaules nues (zone 1), ceinture à la taille (zone 2). */
  bretelles: () => bustier(BUSTE_F),
  /** Maillot une pièce : le même haut, fermé sur les hanches. */
  maillot: () => bustier([[0.79, 0.04, 0.05], [0.86, 0.13, 0.112, 0, 2.3], [0.91, 0.158, 0.118, 0, 2.3], ...BUSTE_F.slice(1)]),
  /** Torse nu : rentre dans la ceinture du short. */
  torse: () => unir([tendre([[0.9, 0.13, 0.09], ...BUSTE_H.slice(1)], 10)]),
  // Chemise ou blouson ouvert : pans séparés devant ; zone 1 : bandes des gilets.
  veste: () => unir([tendre([[0.8, 0.184, 0.162, 0, 2.5], [0.87, 0.178, 0.151, 0, 2.5], [0.98, 0.168, 0.128, 0, 2.3, 1], [1.02, 0.166, 0.126, 0, 2.3], [1.08, 0.165, 0.126, -0.002, 2.3], [1.2, 0.18, 0.136, -0.006, 2.4, 1], [1.24, 0.186, 0.134, -0.006, 2.4], [1.32, 0.193, 0.124, 0, 2.5], [1.385, 0.178, 0.106, 0.005, 2.4], [1.435, 0.125, 0.085, 0.01, 2.2], [1.475, 0.072, 0.068, 0.012]], 16, { arc: 0.62 })]),
  bassin: () => unir([boule(0.152, 0.1, 0.112, 0, 0.9, 0, 10, 6)]),
  jupe: () => unir([tendre([[0.52, 0.225, 0.205, 0, 2, 1], [0.555, 0.221, 0.2], [0.74, 0.197, 0.172], [0.9, 0.175, 0.146], [0.965, 0.16, 0.124], [0.985, 0.156, 0.117]], 20, { relief: (p) => { const k = 1 + 0.05 * Math.cos(Math.atan2(p.x, p.z) * 10) * Math.min(1, (0.98 - p.y) * 2.6); p.x *= k; p.z *= k; } })]),
  cuisse: () => unir([tendre([[-0.455, 0.03, 0.03], [-0.42, 0.058, 0.06], [-0.2, 0.068, 0.072], [-0.05, 0.079, 0.086], [0.03, 0.066, 0.072], [0.06, 0.02, 0.02]], 9)]),
  // Jambe de short, ample, et genou nu (zone 1).
  bermuda: () => unir([tendre([[-0.455, 0.03, 0.03, 0, 2, 1], [-0.42, 0.054, 0.056, 0, 2, 1], [-0.315, 0.06, 0.063, 0, 2, 1], [-0.312, 0.08, 0.084], [-0.05, 0.081, 0.088], [0.03, 0.066, 0.072], [0.06, 0.02, 0.02]], 9)]),
  jambe: () => unir([tendre([[-0.425, 0.05, 0.055, -0.002], [-0.3, 0.05, 0.053], [-0.12, 0.055, 0.058, 0.002], [0, 0.057, 0.06], [0.035, 0.04, 0.042], [0.05, 0.01, 0.01]], 9)], ...soulier()),
  mollet: () => unir([tendre([[-0.4, 0.033, 0.036, 0.004], [-0.34, 0.034, 0.037, 0.004], [-0.23, 0.043, 0.048, 0.008], [-0.12, 0.05, 0.056, 0.01], [-0.03, 0.048, 0.051], [0.03, 0.036, 0.04], [0.045, 0.01, 0.01]], 9)], ...soulier()),
  // Manche courte, puis bras (zone 1).
  bras: () => unir([tendre([[-0.305, 0.025, 0.025, 0, 2, 1], [-0.28, 0.038, 0.039, 0, 2, 1], [-0.172, 0.042, 0.044, 0, 2, 1], [-0.17, 0.049, 0.052], [-0.055, 0.052, 0.058], [0.004, 0.046, 0.053], [0.034, 0.022, 0.030]], 9)]),
  avant: () => unir([tendre([[-0.245, 0.024, 0.027], [-0.2, 0.027, 0.03], [-0.07, 0.037, 0.039], [0, 0.036, 0.037], [0.025, 0.02, 0.02]], 8)],
    [tendre([[-0.362, 0.005, 0.01, -0.012, 2, 1], [-0.352, 0.011, 0.024, -0.01, 2, 1], [-0.31, 0.015, 0.034, -0.004, 2.4, 1], [-0.275, 0.017, 0.036, 0, 2.4, 1], [-0.235, 0.019, 0.024, 0, 2, 1]], 8)], [boule(0.011, 0.03, 0.012, 0, -0.282, -0.038, 5, 4).rotateX(0.06), 0.97, 1]),
  dos: () => unir([tendre([[1.0, 0.07, 0.03, 0.165, 3], [1.02, 0.12, 0.062, 0.165, 3.4], [1.3, 0.12, 0.062, 0.165, 3.4], [1.38, 0.085, 0.045, 0.155, 2.6], [1.4, 0.01, 0.01, 0.15]], 12)], [tendre([[1.03, 0.08, 0.02, 0.225, 3], [1.16, 0.08, 0.022, 0.225, 3], [1.18, 0.05, 0.005, 0.22]], 8), 0.82],
    ...[-1, 1].flatMap((c) => ([[1.12, -0.112, 1.33, -0.112], [1.33, -0.112, 1.435, -0.03], [1.435, -0.03, 1.4, 0.11]].map(([y0, z0, y1, z1]) => [new THREE.BoxGeometry(0.03, Math.hypot(y1 - y0, z1 - z0) + 0.006, 0.01).rotateX(Math.atan2(z1 - z0, y1 - y0)).translate(c * 0.092, (y0 + y1) / 2, (z0 + z1) / 2), 0.8] as [THREE.BufferGeometry, number])))),
  cabas: () => unir([tendre([[-0.64, 0.002, 0.002, 0], [-0.638, 0.038, 0.115, 0, 5], [-0.43, 0.045, 0.15, 0, 5], [-0.428, 0.01, 0.12, 0, 5]], 12)], [new THREE.TorusGeometry(0.075, 0.008, 4, 9, Math.PI).rotateY(Math.PI / 2).translate(0, -0.43, 0), 0.7]),
  /** Cornet tenu en main : boule (zone 0) et gaufre (zone 1). */
  glace: () => unir([boule(0.036, 0.04, 0.036, 0, 0.05, 0, 7, 5)], [new THREE.ConeGeometry(0.03, 0.12, 7).rotateX(Math.PI).translate(0, -0.03, 0), 1, 1]),
  /** Tige d'un mètre vers le bas : canne ; aplatie, téléphone. */
  barre: () => unir([pave(0.02, 1, 0.02, 0, -0.5, 0)]),
  parapluie: () => unir([tendre([[0.64, 0.5, 0.5], [0.75, 0.36, 0.36], [0.83, 0.16, 0.16], [0.85, 0.004, 0.004]], 8)], [pave(0.014, 0.94, 0.014, 0, 0.4, 0), 0.25]),
};
/** Silhouette d'ombre : dix fois moins de triangles que le passant, mais ses bras et ses jambes bougent. `membre` : tige d'un mètre vers le bas, étirée pour chaque segment. */
const SILHOUETTES = {
  tronc: () => unir([tendre([[0.845, 0.158, 0.135], [0.95, 0.15, 0.108], [1.2, 0.167, 0.112], [1.37, 0.176, 0.1], [1.43, 0.06, 0.055], [1.52, 0.047, 0.05]], 7)], [boule(0.086, 0.123, 0.105, 0, 1.63, 0.006, 7, 5)]),
  membre: () => unir([new THREE.CylinderGeometry(1, 0.8, 1, 6, 1, true).translate(0, -0.5, 0)]),
  pied: () => unir([pave(0.085, 0.075, 0.24, 0, -0.442, -0.045)]),
  jupe: () => unir([tendre([[0.52, 0.225, 0.205], [0.985, 0.156, 0.117]], 9)]),
  parapluie: () => unir([tendre([[0.64, 0.5, 0.5], [0.75, 0.36, 0.36], [0.83, 0.16, 0.16], [0.85, 0.004, 0.004]], 8)]),
};
type Silhouettes = Record<keyof typeof SILHOUETTES, THREE.InstancedMesh>;
/** En deçà, l'ombre a toutes les pièces du passant, chapeau et sac compris (m de la caméra). */
const OMBRE_FINE = 14;
export type Piece = keyof typeof GEOS;
export const PIECES = Object.keys(GEOS) as Piece[];
export const geometriePiece = (nom: Piece): THREE.BufferGeometry => GEOS[nom]();
const DOUBLES = new Set<Piece>(["cuisse", "bermuda", "jambe", "mollet", "bras", "avant"]), OUVERTES = new Set<Piece>(["veste", "jupe", "parapluie"]), SANS_OMBRE = new Set<Piece>(["lunettes", "barre", "meche", "glace"]);
/** Deux teintes de plus par personne, choisies par la `zone` du sommet. */
function matiere(o: THREE.MeshStandardMaterialParameters = {}) {
  const m = toon({ vertexColors: true, roughness: 0.86, metalness: 0, ...o });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float zone; attribute vec3 teinteB; attribute vec3 teinteC;").replace("#include <color_vertex>", "vColor = vec4( color * ( zone < 0.5 ? instanceColor.rgb : zone < 1.5 ? teinteB : teinteC ), 1.0 );"); };
  return facetter(m);
}

/** Installé par terre ou sur un transat ; s'il doit filer, il est debout. */
const auSol = (p: Pieton) => p.vit < 0.3 && (p.pose === "assis" || p.pose === "allonge" || p.pose === "transat" || p.pose === "attable");

/** Où tombe l'ombre d'un passant (`Monde.ombresFoule`) : tuile proche, tuile lointaine, et sa distance à la caméra. */
export interface OmbresFoule { lire(x: number, y: number, z: number): { proche: boolean; loin: boolean; d: number } }

export class ModelePietons {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly racine = new THREE.Group();
  private pieces = {} as Record<Piece, THREE.InstancedMesh>;
  private mat = matiere();
  private matTissu = matiere({ side: THREE.DoubleSide, shadowSide: THREE.BackSide });
  private c = new THREE.Color(); private lin = new Map<number, THREE.Color>(); private corps = new THREE.Matrix4(); private tronc = new THREE.Matrix4(); private a = new THREE.Matrix4(); private b = new THREE.Matrix4(); private d = new THREE.Matrix4(); private v = new THREE.Vector3(); private o = new THREE.Object3D();

  /** Inscriptions dorsales, une par mot : construites au premier porteur. */
  private mots = new Map<string, THREE.InstancedMesh>();
  private inscrire(mot: string, M: THREE.Matrix4) {
    let m = this.mots.get(mot);
    if (!m) {
      // Panneau courbé comme le haut du dos du gilet, entre les deux bandes réfléchissantes et les épaules.
      const g = new THREE.PlaneGeometry(0.29, 0.105, 10, 2), P = g.getAttribute("position"); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = 1.305 + P.getY(i); P.setXYZ(i, x, y, 0.014 + (0.132 - 0.1 * Math.max(0, y - 1.27)) * (1 - Math.abs(x / 0.19) ** 2.5) ** 0.4); } g.computeVertexNormals();
      const e = document.createElement("canvas"); e.width = 256; e.height = 92; const c = e.getContext("2d")!; c.fillStyle = "#16233c"; c.fillRect(0, 0, 256, 92); c.fillStyle = "#f4f6f8"; c.font = "800 62px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(mot, 128, 49, 240);
      const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }), 6); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; this.mots.set(mot, m); this.racine.add(m);
    }
    if (m.count < m.instanceMatrix.count) { m.setMatrixAt(m.count++, M); m.instanceMatrix.needsUpdate = true; }
  }

  /** Jumeaux des pièces, dessinés dans la seule ombre proche, et silhouettes de chaque tuile ; `vers` : celles où va le passant en cours. */
  private ombres: Partial<Record<Piece, THREE.InstancedMesh>> = {}; private silhouettes: Silhouettes[] = []; private vers: Silhouettes[] = [];

  /** `tri` : ombres partagées entre la tuile proche et la lointaine (`parTuile`, `ombres.ts`), pour une foule. */
  constructor(max = 80, tri = false) {
    const ombre = (g: THREE.BufferGeometry, mat: THREE.Material, n: number, tuile: number) => { const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.castShadow = true; m.layers.set(OMBRE_SEULE); m.userData.tuile = tuile; this.racine.add(m); return m; };
    if (tri) { const G = Object.fromEntries(Object.entries(SILHOUETTES).map(([nom, f]) => [nom, f()])), n = { membre: max * 8, pied: max * 2 } as Record<string, number>; for (const i of [0, 1]) this.silhouettes.push(Object.fromEntries(Object.entries(G).map(([nom, g]) => [nom, ombre(g, this.matTissu, n[nom] ?? max, i)])) as Silhouettes); }
    for (const nom of PIECES) {
      const n = max * (DOUBLES.has(nom) ? 2 : 1), g = geometriePiece(nom), m = new THREE.InstancedMesh(g, OUVERTES.has(nom) ? this.matTissu : this.mat, n);
      g.setAttribute("teinteB", new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("teinteC", new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
      m.setColorAt(0, this.c); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = !tri && !SANS_OMBRE.has(nom); m.receiveShadow = true;
      if (tri && !SANS_OMBRE.has(nom)) { const o = (this.ombres[nom] = ombre(g, m.material as THREE.Material, 1, 0)); o.instanceMatrix = m.instanceMatrix; }
      this.pieces[nom] = m; this.racine.add(m);
    }
  }
  /** Teinte en lumière linéaire, convertie une seule fois. */
  private teinte(n: number) { let c = this.lin.get(n); if (!c) this.lin.set(n, (c = new THREE.Color(n))); return c; }
  private mettre(nom: Piece, m: THREE.Matrix4, A: number, B = A, C = A) {
    const p = this.pieces[nom], i = p.count; if (i >= p.instanceMatrix.count) return; p.count++;
    m.toArray(p.instanceMatrix.array, i * 16); this.teinte(A).toArray(p.instanceColor!.array, i * 3); this.teinte(B).toArray(p.geometry.attributes.teinteB.array, i * 3); this.teinte(C).toArray(p.geometry.attributes.teinteC.array, i * 3);
  }
  /** Articulation : pièce posée en (x, y, z) du parent, tournée de `rx` (vers l'avant) et `rz`. */
  private articuler(parent: THREE.Matrix4, sortie: THREE.Matrix4, x: number, y: number, z: number, rx: number, rz = 0) {
    this.o.position.set(x, y, z); this.o.rotation.set(rx, 0, rz); this.o.updateMatrix(); return sortie.multiplyMatrices(parent, this.o.matrix);
  }
  /** Même repère, étiré autour de la hauteur `y`, et décalé. */
  private etirer(parent: THREE.Matrix4, sx: number, sy: number, sz: number, y = 0, dy = 0, dz = 0) {
    const o = this.o; o.position.set(0, y - y * sy + dy, dz); o.rotation.set(0, 0, 0); o.scale.set(sx, sy, sz); o.updateMatrix(); o.scale.set(1, 1, 1); return this.d.multiplyMatrices(parent, o.matrix);
  }

  /** @param pluie parapluies ouverts et coupe-vent enfilés.
   *  @param champ ce que la caméra peut voir : les autres passants vivent leur vie sans être dessinés. */
  suivre(gens: readonly Pieton[], temps: number, pluie = false, champ?: { proche: number; voit(x: number, z: number, r: number, pres?: number): boolean }, ombre?: OmbresFoule) {
    const S = this.silhouettes, plats = S.flatMap((j) => Object.values(j)); this.vers = []; for (const p of [...Object.values(this.pieces), ...this.mots.values(), ...plats]) p.count = 0;
    const la = gens.filter((p) => p.actif && !(pluie && auSol(p)) && (!champ || champ.voit(p.x, p.z, 4))); // sous la pluie, plus personne sur les serviettes
    // Les plus proches d'abord : ils occupent les premières places de chaque pièce, celles que l'ombre fine dessine.
    const autres: [Pieton, Silhouettes[]][] = [];
    for (const p of la) {
      const o = ombre?.lire(p.x, p.y, p.z), fine = !o || (o.proche && o.d < OMBRE_FINE), vers = o ? [...(o.proche && !fine ? [S[0]] : []), ...(o.loin ? [S[1]] : [])] : [];
      if (fine) { this.vers = vers; this.dessiner(p, temps, pluie); } else autres.push([p, vers]);
    }
    for (const [nom, o] of Object.entries(this.ombres)) { o.count = this.pieces[nom as Piece].count; o.visible = o.count > 0; }
    // Les autres n'ont de détail que s'ils peuvent être à l'image ; derrière, seule leur ombre le peut.
    for (const [p, vers] of autres) { this.vers = vers; if (!champ || champ.voit(p.x, p.z, 4, champ.proche)) this.dessiner(p, temps, pluie); else if (vers.length) this.projeter(p, pluie); }
    for (const m of plats) { m.visible = m.count > 0; if (m.visible) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true; } }
    for (const p of Object.values(this.pieces)) { p.visible = p.count > 0; // Seules les places occupées partent vers la carte graphique.
      if (p.visible) for (const a of [p.instanceMatrix, p.instanceColor!, p.geometry.attributes.teinteB as THREE.InstancedBufferAttribute, p.geometry.attributes.teinteC as THREE.InstancedBufferAttribute]) { a.clearUpdateRanges(); a.addUpdateRange(0, p.count * a.itemSize); a.needsUpdate = true; } }
  }

  /** Pièce de silhouette dans l'ombre où va le passant ; `r` et `l` étirent un membre en grosseur et en longueur. */
  private ombrer(nom: keyof Silhouettes, M: THREE.Matrix4, r = 1, l = 1) {
    for (const j of this.vers) { const m = j[nom], i = m.count * 16, t = m.instanceMatrix.array, e = M.elements; if (m.count >= m.instanceMatrix.count) continue; m.count++; for (let k = 0; k < 16; k++) t[i + k] = e[k] * (k < 4 || (k > 7 && k < 11) ? r : k > 3 && k < 8 ? l : 1); }
  }
  /** L'ombre seule d'un passant hors de l'image : bras le long du corps. */
  private projeter(p: Pieton, pluie: boolean) {
    const t = p.tenue, { J, court, jupe, pose, e } = this.camper(p), M = this.corps, gx = 1 + 0.12 * t.ventre, gz = 1 + 0.36 * t.ventre;
    this.ombrer("tronc", this.etirer(M, gx, 1, gz)); if (jupe) this.ombrer("jupe", this.etirer(M, gx, t.ourlet, 1 + 0.2 * t.ventre, 0.985));
    [-1, 1].forEach((c, i) => {
      const A = this.articuler(M, this.a, c * 0.08 * gx, HANCHE, 0, J[i].h); this.ombrer("membre", A, 0.076, CUISSE); const B = this.articuler(A, this.b, 0, -CUISSE, 0, J[i].g); this.ombrer("membre", B, 0.057, TIBIA); this.ombrer("pied", B);
      this.ombrer("membre", this.articuler(M, this.a, c * 0.155 * gx, EPAULE, 0, -J[i].h * 0.7, c * 0.09), 0.048, 0.6);
    });
    if (pluie && t.averse === "parapluie" && !court && p.main !== -1 && !pose) { this.o.position.set(-0.17, 1.1, -0.26).applyMatrix4(M); this.o.rotation.set(0, -p.cap, 0); this.o.scale.set(e, e, e); this.o.updateMatrix(); this.o.scale.set(1, 1, 1); this.ombrer("parapluie", this.o.matrix); }
  }

  /** Place le corps (`corps`) et règle les jambes, d'après l'allure ou la pose. */
  private camper(p: Pieton) {
    const t = p.tenue, court = p.vit > 2.4, aine = t.age === "aine", enfant = t.age === "enfant", brut = Math.min(1, p.vit / 1.2) * (court ? 1.7 : 1), ample = brut * (court ? 1 : 0.86 + 0.28 * p.vif) * (aine ? 0.74 : enfant ? 1.08 : 1), e = t.taille / 1.75, robe = t.jambes === "robe", jupe = t.jambes === "jupe" || robe;
    const jambe = (c: number) => { const f = p.phase + (c > 0 ? 0 : Math.PI), h = 0.4 * Math.sin(f) * ample * (jupe && !court ? 0.6 : 1); return { h: h + (court ? 0.12 : aine ? 0.07 : 0.03), g: -((aine ? 0.13 : 0.07) + Math.max(0, Math.cos(f)) * (court ? 0.95 : 0.72) * Math.min(1, ample)) }; };
    const pose = auSol(p) ? p.pose : null, plie = pose === "allonge" ? [[0.05, -0.02], [0.75, -1.35]] : pose === "transat" ? [[1.5, -0.06], [1.95, -1.05]] : pose === "attable" ? [[1.52, 0.06], [1.46, -0.12]] : [[1.42, -0.12], [1.95, -1.25]], cote = p.decale % 2 > 1 ? 1 : 0;
    const J = pose ? [0, 1].map((i) => ({ h: plie[(i + cote) % 2][0], g: plie[(i + cote) % 2][1] })) : [jambe(-1), jambe(1)], appui = Math.max(...J.map(({ h, g }) => CUISSE * Math.cos(h) + TIBIA * Math.cos(h + g))) + PIED;
    this.o.position.set(p.x, p.y + (appui - HANCHE) * e, p.z);
    // Debout, le poids passe d'une jambe à l'autre ; en marche, le corps balance et les épaules contrent le bassin.
    const repos = 1 - Math.min(1, p.vit), pas = Math.sin(p.phase) * brut, berce = 0.022 * Math.sin(p.tic * (0.42 + 0.25 * p.vif) + p.decale) * repos + (0.018 + 0.016 * t.ventre + (aine ? 0.012 : 0)) * pas; this.o.rotation.set(0, -p.cap - 0.05 * pas, berce); this.o.scale.set(e * t.carrure, e, e * t.carrure); this.o.updateMatrix(); this.corps.copy(this.o.matrix); this.o.scale.set(1, 1, 1);
    if (pose) { // Bassin posé, ou corps à plat dos.
      this.o.position.set(p.x, p.y + (pose === "assis" ? 0.13 - HANCHE * e : pose === "transat" ? 0.42 - HANCHE * e : pose === "attable" ? 0.55 - HANCHE * e : 0.16), p.z); this.o.rotation.set((pose === "allonge" ? Math.PI / 2 : 0) - (p.pente ?? 0), -p.cap, 0, "YXZ"); this.o.updateMatrix(); this.corps.copy(this.o.matrix); this.o.scale.set(1, 1, 1); this.o.rotation.order = "XYZ"; if (pose === "allonge") { this.o.position.set(0, -HANCHE, 0); this.o.rotation.set(0, 0, 0); this.o.updateMatrix(); this.corps.multiply(this.o.matrix); }
    }
    return { court, aine, enfant, brut, ample, e, robe, jupe, pose, cote, J, pas };
  }

  private dessiner(p: Pieton, temps: number, pluie: boolean) {
    const t = p.tenue, { court, aine, enfant, brut, ample, e, robe, jupe, pose, cote, J, pas } = this.camper(p);
    const abri = pluie && t.averse === "parapluie" && !court && p.main !== -1, capuche = pluie && t.averse === "coupevent", dessus = capuche ? t.teinteAverse : t.dessus, couvert = dessus !== null && (capuche || t.dessusManches);
    const M = this.corps, gx = 1 + 0.12 * t.ventre, gz = 1 + 0.36 * t.ventre, nu = jupe || t.jambes === "short" || t.jambes === "maillot", bas = robe ? t.haut : t.bas;
    this.mettre("bassin", this.etirer(M, gx, 1, gz), bas);
    if (jupe) { this.mettre("jupe", this.etirer(M, gx, t.ourlet, 1 + 0.2 * t.ventre, 0.985), bas, t.lisere); this.ombrer("jupe", this.d); }
    [-1, 1].forEach((c, i) => {
      const A = this.articuler(M, this.a, c * 0.08 * gx, HANCHE, 0, J[i].h);
      if (t.jambes === "short") this.mettre("bermuda", A, t.bas, t.peau); else this.mettre("cuisse", A, jupe || t.jambes === "maillot" ? t.peau : t.bas);
      this.ombrer("membre", A, 0.076, CUISSE); const B = this.articuler(A, this.b, 0, -CUISSE, 0, J[i].g); this.ombrer("membre", B, 0.057, TIBIA); this.ombrer("pied", B);
      this.mettre(nu ? "mollet" : "jambe", B, t.pieds === "bottes" ? t.chaussures : nu ? t.peau : t.bas, t.chaussures, t.semelle);
    });
    // Le bassin garde l'aplomb, le buste penche quand on court ou que l'âge pèse.
    const penche = pose ? (pose === "assis" ? (enfant ? 0.12 : -0.42) : pose === "transat" ? -0.72 : pose === "attable" ? 0.08 + 0.03 * Math.sin(p.tic * 0.5 + p.decale) : 0) : court ? 0.16 : aine ? (0.05 + 0.07 * p.vif) * (jupe ? 0.6 : 1) : 0; if (penche) { this.articuler(M, this.b, 0, HANCHE, 0, -penche); this.o.position.set(0, -HANCHE, 0); this.o.rotation.set(0, 0, 0); this.o.updateMatrix(); M.copy(this.b).multiply(this.o.matrix); }
    this.o.position.set(0, 0, 0); this.o.rotation.set(0, 0.11 * pas, 0); this.o.updateMatrix(); M.multiply(this.o.matrix);
    // Une jupe se porte par-dessus le haut : le buste s'affine pour y entrer.
    this.tronc.copy(this.etirer(M, gx, 1, gz * (jupe ? 0.93 : 1))); this.ombrer("tronc", this.tronc); const forme = t.femme && !enfant;
    if (!t.femme && t.haut === t.peau) this.mettre("torse", this.tronc, t.peau); else if (t.bretelles && forme) this.mettre(t.jambes === "maillot" ? "maillot" : "bretelles", this.tronc, t.haut, t.peau, t.ceinture ?? t.haut); else this.mettre(forme ? "busteF" : "busteH", this.tronc, t.haut, t.col, t.rayures ?? t.haut);
    if (dessus !== null) this.mettre("veste", jupe ? this.etirer(M, gx * 1.03, 0.85, gz * 1.1, 1.475) : forme ? this.etirer(M, gx * 0.94, 1, gz * 1.05) : this.tronc, dessus, capuche ? dessus : t.bande ?? dessus);
    const glace = t.glace !== null && p.pose !== "telephone" && p.pose !== "hele" && !court && !pose && !pluie && p.main !== 1, auTel = !pose && !glace && (p.pose === "telephone" || p.geste === "telephone"), parle = p.pose === "discute" && Math.sin(p.tic * 0.31 + (p.sens > 0 ? 0 : Math.PI)) > 0;
    // Tête tournée vers ce qu'on regarde, baissée sur le téléphone, qui acquiesce en écoutant ; plus grosse, à proportion, chez l'enfant.
    const k = enfant ? 1 + (1.75 - t.taille) * 0.46 : 1, R = this.o.rotation.set((auTel ? -0.42 : p.pose === "discute" && !parle ? -0.05 - 0.05 * Math.max(0, Math.sin(p.tic * 2.3)) : 0) + penche * 0.7, -(p.pose === "discute" ? p.tete * 0.35 : p.tete) - 0.06 * pas, 0, "YXZ");
    this.o.scale.set(k / t.carrure ** 0.7, k, k / t.carrure ** 0.7); this.o.position.set(0, -COU * k, 0).applyEuler(R); this.o.position.y += COU; this.o.updateMatrix(); this.o.scale.set(1, 1, 1); this.o.rotation.order = "XYZ"; const T = this.b.multiplyMatrices(M, this.o.matrix);
    this.mettre("tete", T, t.peau, t.coiffure === "chauve" && !t.barbe ? t.peau : t.cheveux, t.barbe ? t.cheveux : t.peau);
    const coiffe = t.couvre !== "aucun" && pose !== "allonge", C = t.coiffure;
    if (coiffe && t.couvre === "bonnet") this.mettre("court", this.etirer(T, 1.07, 1.1, 1.07, 1.62), t.teinteCouvre); else if (C !== "chauve") this.mettre("court", coiffe ? this.etirer(T, 0.96, 0.9, 0.93, 1.6) : T, t.cheveux);
    if (C === "long") this.mettre("long", T, t.cheveux); else if (C === "carre") this.mettre("long", this.etirer(T, 1.03, 0.66, 1.1, 1.69), t.cheveux);
    else if (C === "chignon") this.mettre("meche", this.etirer(T, 0.042, 0.04, 0.04, 0, 1.655, 0.125), t.cheveux);
    else if (C === "queue") this.mettre("meche", this.etirer(T, 0.03, 0.105, 0.032, 0, 1.565, 0.122), t.cheveux);
    else if (C === "boucles") this.mettre("meche", coiffe ? this.etirer(T, 0.108, 0.075, 0.085, 0, 1.6, 0.045) : this.etirer(T, 0.112, 0.105, 0.108, 0, 1.672, 0.034), t.cheveux);
    if (coiffe && t.couvre === "casquette") this.mettre("casquette", T, t.teinteCouvre); else if (coiffe && t.couvre !== "bonnet") this.mettre("chapeau", t.couvre === "bob" ? this.etirer(T, 0.84, 0.84, 0.84, 1.655) : T, t.teinteCouvre, t.couvre === "bob" ? t.teinteCouvre : t.haut);
    if (t.lunettes && !pluie) this.mettre("lunettes", T, 0x17181c);
    if (t.dos) this.inscrire(t.dos, this.tronc);
    if (t.sac === "dos" && !pose) this.mettre("dos", this.etirer(M, forme ? 0.9 : 1, 1, gz * (dessus === null ? 1 : 1.2)), t.teinteSac);
    const xE = (forme ? 0.138 : 0.160) * gx, manche = couvert ? dessus! : t.manches === "aucune" ? t.peau : t.haut, long = couvert || t.manches === "longues" ? manche : t.peau;
    [-1, 1].forEach((c, i) => {
      let h = -J[i].h * (court ? 0.75 : 0.45 + 0.5 * p.vif) * (aine ? 0.7 : 1), g = court ? 1.45 : 0.18 + 0.1 * p.vif + 0.12 * ample, ecart = c * (0.075 + 0.1 * t.ventre);
      if (auTel && c > 0) { h = 0.45; g = 1.35; ecart = -0.1; }
      if (p.pose === "discute" && (c > 0) === (p.sens > 0)) { const vie = parle ? 1 : 0.12; h = 0.12 + 0.13 * vie + 0.18 * vie * Math.sin(p.tic * 1.7 + p.decale); g = 0.45 + 0.55 * vie + 0.35 * vie * Math.sin(p.tic * 2.6 + p.decale); }
      if (p.pose === "vise") { h = 1.45; g = 0.12; ecart = -c * 0.13; } // bras tendus, mains jointes
      if (p.pose === "hele" && c > 0) { h = 2.75 + 0.12 * Math.sin(temps * 3.2 + p.s); g = 0.25 + 0.2 * Math.sin(temps * 3.2 + p.s); ecart = 0.2; }
      if (pose) { const chateau = pose === "assis" && enfant; h = chateau ? 0.75 + 0.18 * Math.sin(p.tic * 1.9 + c) : pose === "assis" ? -0.62 : pose === "transat" ? 0.5 : cote ? 0.08 : 2.75; g = chateau ? 0.5 : pose === "allonge" && !cote ? 1.9 : 0.12; ecart = c * (pose === "assis" ? 0.24 : pose === "allonge" && !cote ? 0.55 : 0.2); }
      if (pose === "attable") { const vie = Math.max(0, Math.sin(p.tic * 0.6 + p.decale + c)); h = 0.42 + 0.1 * vie; g = 1.05 + 0.75 * vie * vie; ecart = -c * 0.06; } // mange, boit, parle avec les mains
      else if (glace && !pose && c > 0) { h = 0.34 + 0.12 * Math.sin(p.tic * 0.7); g = 1.72; ecart = -0.12; }
      const porte = !pose && (t.sac === "main" || t.sac === "plage") && c < 0 && p.main !== c && p.pose !== "discute", appuie = !pose && t.canne && c < 0 && p.main !== c && !court; if (porte) { h *= 0.3; g = 0.1; ecart = c * 0.14; }
      if (appuie) { h = 0.16 + 0.5 * (h - 0.1) * brut; g = 0.42; ecart = c * 0.14; }
      if (abri && c < 0) { h = 0.3; g = 1.75; ecart = 0.06; }
      // Main dans la main : l'enfant lève le bras vers l'adulte, qui garde le sien tranquille.
      if (p.main === c && !court && !pose) { if (enfant) { h = 0.12 + 0.05 * pas; g = 0.15; ecart = c * 0.62; } else { h *= 0.25; g = 0.12; ecart = c * 0.24; } }
      const A = this.articuler(M, this.a, c * xE, EPAULE, 0, h, ecart); this.mettre("bras", A, manche, long); this.ombrer("membre", A, 0.052, BRAS);
      const B = this.articuler(A, this.b, 0, -BRAS, 0, g); this.mettre("avant", B, long, t.peau); this.ombrer("membre", B, 0.037, 0.34);
      if (porte) this.mettre("cabas", t.sac === "plage" ? this.etirer(B, 1.5, 1.12, 1.3, -0.35) : B, t.teinteSac);
      if (glace && c > 0) { this.o.position.set(0, -0.325, -0.045); this.o.rotation.set(-h - g, 0, 0); this.o.updateMatrix(); this.mettre("glace", this.d.multiplyMatrices(B, this.o.matrix), t.glace!, 0xd9a45c); }
      if (auTel && c > 0) { this.o.position.set(0, -0.32, -0.02); this.o.rotation.set(0, 0, 0); this.o.scale.set(3.5, 0.014, 7); this.o.updateMatrix(); this.o.scale.set(1, 1, 1); this.mettre("barre", this.d.multiplyMatrices(B, this.o.matrix), 0x15171c); }
      if (appuie || (abri && c < 0)) {
        // Tenus d'aplomb, quelle que soit la main.
        const m = this.v.set(0, -0.3, appuie ? -0.01 : 0).applyMatrix4(B); this.o.position.copy(m); this.o.rotation.set(0, -p.cap, 0); this.o.scale.set(e, appuie ? Math.max(0.1, m.y - p.y) : e, e); this.o.updateMatrix(); this.o.scale.set(1, 1, 1);
        if (!appuie) this.ombrer("parapluie", this.o.matrix); this.mettre(appuie ? "barre" : "parapluie", this.o.matrix, appuie ? 0x5b3a24 : t.teinteAverse);
      }
    });
  }
  dispose() { for (const p of Object.values(this.pieces)) { p.geometry.dispose(); p.dispose(); } for (const m of this.mots.values()) { m.geometry.dispose(); (m.material as THREE.MeshStandardMaterial).map?.dispose(); (m.material as THREE.Material).dispose(); m.dispose(); } this.mat.dispose(); this.matTissu.dispose(); }
}
