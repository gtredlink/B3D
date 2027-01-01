// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Poste d'une sportive classique refaite à la main (`facade: "couture"`) : planche droite gainée de cuir, panneau tressé côté passager,
 * poste de radio d'époque, levier haut à soufflet, baquets à appuie-tête intégré et milieux tressés, sangles de porte.
 * Appelé par autoHabitacle.ts ; les cinq cadrans séparés viennent du combiné `cinq`.
 */
import * as THREE from "three";
import { M } from "./autoCoque.ts";
import type { Outils } from "./habitaclePiste.ts";
import type { Cotes } from "./habitacleSignatures.ts";

const NICKEL = 0xc9ccd0, NOIR = 0x101114, CREME = 0xe6d9b8;
/** Teinte assombrie ou éclaircie. */
const nuance = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex();

/** Cuir tressé : brins clairs en damier sur les brins sombres du fond. `sur` pose un point (x, y) du panneau dans la voiture. */
export function tresse(o: Outils, sur: (x: number, y: number, dz: number) => THREE.Matrix4, l: number, h: number, pas: number, cuir: number) {
  const nx = Math.max(2, Math.round(l / pas)), ny = Math.max(2, Math.round(h / pas)), px = l / nx, py = h / ny, clair = nuance(cuir, 1.12), sombre = nuance(cuir, 0.72);
  o.so.geo(new THREE.PlaneGeometry(l, h), M.TISSU, sombre, sur(0, 0, 0));
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    if ((i + j) % 2) continue;
    o.so.geo(new THREE.PlaneGeometry(px * 1.02, py * 0.78), M.TISSU, clair, sur((i + 0.5) * px - l / 2, (j + 0.5) * py - h / 2, 0.0014));
  }
}

/** Planche : lame droite gainée d'une portière à l'autre, surpiquée, avec radio, aérateurs, tirettes et boîte à gants tressée. */
export function plancheCouture(o: Outils, c: Cotes, cuir: number) {
  const { so, lum, place, galet } = o, z = c.zB + 0.004, h = 0.098, y = c.yB - 0.024 - h / 2, d = Math.min(o.demiInt(z, y - h / 2, 0.1), o.demiInt(z, y + h / 2, 0.1)) - 0.012;
  so.geo(galet(d * 2, h, 0.05, 0.012), M.TISSU, cuir, place(0, y, z - 0.018));
  const f = z + 0.0072;
  for (const dy of [-1, 1]) so.geo(new THREE.PlaneGeometry(d * 2 - 0.04, 0.0014), M.TISSU, CREME, place(0, y + dy * (h / 2 - 0.0145), f + 0.0004));
  // Jonc nickelé entre le cuir et le dessus noir.
  so.geo(new THREE.BoxGeometry(d * 2 - 0.02, 0.005, 0.006), M.CHROME, NICKEL, place(0, y + h / 2 + 0.001, z + 0.002));
  // Radio d'époque au milieu, deux boutons.
  so.geo(galet(0.17, 0.046, 0.012, 0.004), M.LAQUE, NOIR, place(0.02, y, f));
  so.geo(new THREE.PlaneGeometry(0.084, 0.02), M.LAQUE, 0x1d2a22, place(0.02, y + 0.004, f + 0.0064)); lum.geo(new THREE.PlaneGeometry(0.08, 0.016), 0, 0x4fd08a, place(0.02, y + 0.004, f + 0.0075));
  so.geo(new THREE.PlaneGeometry(0.07, 0.0016), M.TISSU, CREME, place(0.02, y + 0.004, f + 0.0082)); so.geo(new THREE.PlaneGeometry(0.0014, 0.016), M.TISSU, 0xff5a2c, place(0.008, y + 0.004, f + 0.0085));
  for (const s of [-1, 1]) { so.geo(new THREE.CylinderGeometry(0.0125, 0.0135, 0.018, 10, 1, true).rotateX(Math.PI / 2), M.ALU, NICKEL, place(0.02 + s * 0.066, y, f + 0.013)); so.geo(new THREE.CircleGeometry(0.0125, 10), M.LAQUE, NOIR, place(0.02 + s * 0.066, y, f + 0.0221)); }
  // Aérateur fendu à chaque bout et près de la radio ; tirettes nickelées à gauche de la colonne.
  for (const [x, l] of [[-d + 0.062, 0.078], [0.158, 0.07], [d - 0.062, 0.078]]) {
    so.geo(new THREE.BoxGeometry(l, 0.034, 0.008), M.PLASTIQUE, 0x08090a, place(x, y, f)); for (const dy of [-0.008, 0, 0.008]) so.geo(new THREE.PlaneGeometry(l - 0.01, 0.0026), M.ALU, 0x8b9098, place(x, y + dy, f + 0.0055));
  }
  for (const x of [c.xC - 0.075, c.xC + 0.075, c.xC + 0.125]) if (x > -d + 0.12 && x < -0.075) { so.geo(new THREE.CylinderGeometry(0.0105, 0.0095, 0.018, 8, 1, true).rotateX(Math.PI / 2), M.ALU, NICKEL, place(x, y, f + 0.009)); so.geo(new THREE.CircleGeometry(0.0105, 8), M.LAQUE, NOIR, place(x, y, f + 0.0181)); }
  // Panneau tressé devant le passager.
  const x0 = 0.212, x1 = d - 0.115; if (x1 - x0 > 0.12) tresse(o, (x, dy, dz) => place((x0 + x1) / 2 + x, y + dy, f + 0.0012 + dz), x1 - x0, 0.058, 0.0145, cuir);
}

/** Levier de vitesses haut : soufflet de cuir, tige nickelée, boule noire à pastille ; frein à main contre le siège. */
export function levierCouture(o: Outils, c: Cotes, cuir: number) {
  const { so, place } = o, z = c.zOeil - 0.24, y = c.yPl + 0.262;
  so.geo(new THREE.RingGeometry(0.04, 0.051, 16).rotateX(-Math.PI / 2), M.CHROME, NICKEL, place(0, y - 0.002, z));
  for (let i = 0; i < 3; i++) so.geo(new THREE.CylinderGeometry(0.030 - i * 0.008, 0.044 - i * 0.010, 0.028, 9, 1, true), M.TISSU, nuance(cuir, i % 2 ? 0.8 : 0.65), place(0, y + 0.012 + i * 0.024, z - i * 0.002));
  so.geo(new THREE.CylinderGeometry(0.0055, 0.0065, 0.15, 6), M.CHROME, NICKEL, place(0, y + 0.135, z - 0.010, -0.1));
  so.geo(new THREE.SphereGeometry(0.0235, 10, 6), M.LAQUE, NOIR, place(0, y + 0.222, z - 0.019)); so.geo(new THREE.CircleGeometry(0.0105, 14), M.TISSU, 0xe0701c, place(0, y + 0.2457, z - 0.017, -1.45));
  so.geo(new THREE.CylinderGeometry(0.010, 0.012, 0.19, 6).rotateX(Math.PI / 2), M.TISSU, nuance(cuir, 0.7), place(-0.036, y + 0.05, c.zOeil + 0.0, 0.28)); so.geo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.02, 10).rotateX(Math.PI / 2), M.CHROME, NICKEL, place(-0.036, y + 0.079, c.zOeil - 0.1, 0.28));
}

/** Baquet d'une pièce à la mode des années 70 : épaules rondes, appuie-tête dans le dossier, milieux tressés, œillets nickelés. */
export function baquetCouture(o: Outils, x: number, z: number, large: number, yA: number, yPl: number, cuir: number) {
  const { so, place, galet } = o, incl = 0.24, w = large * 0.5, y0 = yA + 0.02, z0 = z + 0.19, fonce = nuance(cuir, 0.82);
  const H = Math.max(0.52, Math.min(0.76, (o.plafondBoite(z0, z0 + Math.sin(incl) * 0.78 + 0.06, Math.abs(x) + 0.13) - 0.075 - y0) / Math.cos(incl)));
  const dos = place(x, y0, z0, incl), sur = (px: number, py: number, pz: number, rz = 0) => dos.clone().multiply(place(px, py, pz, 0, 0, rz));
  // Silhouette : hanches, épaules, puis col qui se resserre vers l'appuie-tête arrondi.
  const demi: [number, number][] = [[w * 0.86, 0], [w * 0.98, H * 0.14], [w * 0.98, H * 0.6], [w * 0.88, H * 0.7], [w * 0.62, H * 0.77], [0.118, H * 0.83], [0.112, H * 0.94], [0.078, H]];
  const forme = new THREE.Shape([...demi, ...demi.slice().reverse().map(([a, b]) => [-a, b] as [number, number])].map(([a, b]) => new THREE.Vector2(a, b)));
  so.geo(new THREE.ExtrudeGeometry(forme, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.014, bevelSegments: 1 }), M.TISSU, cuir, dos);
  tresse(o, (px, py, dz) => sur(px, H * 0.375 + py, -0.0405 - dz).multiply(new THREE.Matrix4().makeRotationY(Math.PI)), w * 0.98, H * 0.54, 0.04, cuir);
  so.geo(new THREE.BoxGeometry(w * 1.06, H * 0.58, 0.028), M.TISSU, fonce, sur(0, H * 0.375, -0.026));
  so.geo(new THREE.BoxGeometry(0.17, H * 0.145, 0.03), M.TISSU, fonce, sur(0, H * 0.905, -0.020));
  for (const s of [-1, 1]) {
    so.geo(galet(w * 0.36, H * 0.56, 0.085, 0.032), M.TISSU, cuir, sur(s * w * 0.76, H * 0.33, -0.032));
    for (let i = 0; i < 2; i++) so.geo(new THREE.RingGeometry(0.0045, 0.0092, 6).rotateY(Math.PI), M.CHROME, NICKEL, sur(s * (0.05 + i * 0.045), H * 0.735, -0.0162));
  }
  // Assise : coussin tressé entre deux joues, socle sombre.
  const as = place(x, yA, z - 0.05, 0.09), sa = (px: number, py: number, pz: number) => as.clone().multiply(place(px, py, pz));
  so.geo(galet(w * 1.9, 0.085, 0.47, 0.035), M.TISSU, cuir, sa(0, -0.022, 0));
  so.geo(new THREE.BoxGeometry(w * 1.06, 0.03, 0.4), M.TISSU, fonce, sa(0, 0.022, 0.004));
  tresse(o, (px, py, dz) => sa(px, 0.0378 + dz, 0.004 - py).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)), w * 0.98, 0.36, 0.04, cuir);
  for (const s of [-1, 1]) so.geo(galet(w * 0.38, 0.1, 0.44, 0.036), M.TISSU, cuir, sa(s * w * 0.76, 0.012, -0.002));
  const hs = Math.max(0.03, yA - 0.05 - yPl); so.geo(new THREE.BoxGeometry(w * 1.4, hs, 0.32), M.PLASTIQUE, 0x141518, place(x, yPl + hs / 2, z - 0.05));
}

/** Contre-porte : panneau tressé, sangle de tirage et manivelle nickelée. */
export function porteCouture(o: Outils, s: number, x: number, yPl: number, hP: number, z0: number, z1: number, zOeil: number, cuir: number) {
  const { so, place } = o, zc = (z0 + z1) / 2, l = (z1 - z0) * 0.72, xF = s * (x - 0.0245);
  tresse(o, (px, py, dz) => place(xF - s * dz, yPl + hP * 0.66 + py, zc + px, 0, -s * Math.PI / 2), l, hP * 0.2, 0.045, cuir);
  for (const dy of [-0.12, 0.12]) so.geo(new THREE.BoxGeometry(0.004, 0.005, l), M.CHROME, NICKEL, place(xF, yPl + hP * (0.66 + dy), zc));
  // Sangle tendue entre deux vis.
  const zS = Math.max(z0 + 0.2, zOeil - 0.2); so.geo(new THREE.BoxGeometry(0.006, 0.026, 0.17), M.TISSU, 0xd8651c, place(s * (x - 0.040), yPl + hP * 0.87, zS));
  for (const dz of [-0.082, 0.082]) so.geo(new THREE.CylinderGeometry(0.010, 0.010, 0.02, 6, 1, true).rotateZ(Math.PI / 2), M.CHROME, NICKEL, place(s * (x - 0.034), yPl + hP * 0.87, zS + dz));
}
