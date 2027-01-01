// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Poste de conduite d'une sportive de piste à moteur arrière, des années 2020 : grand compte-tours central entre deux écrans plats, casquette fine,
 * planche basse et horizontale, écran central affleurant, montre chronomètre, volant à quatre molettes, baquets carbone d'une pièce et arceau.
 * Appelé par autoHabitacle.ts quand la fiche d'intérieur porte `poste: "piste"`.
 */
import * as THREE from "three";
import { M, type Soupe } from "./autoCoque.ts";

export interface Outils {
  so: Soupe; lum: Soupe;
  place(x: number, y: number, z: number, rx?: number, ry?: number, rz?: number, ex?: number, ey?: number, ez?: number): THREE.Matrix4;
  galet(lx: number, ly: number, lz: number, r?: number): THREE.BufferGeometry;
  nombre(x: number, y: number, z: number, n: number, haut: number, teinte: number): void;
  demiInt(z: number, y: number, marge?: number): number;
  plafond(z: number, x: number): number;
  plafondBoite(z0: number, z1: number, x: number): number;
}

const RACE = 0x121316, CUIR = 0x1d1e22, CARBONE = 0x23262c, TRAME = 0x3b404a, ROUGE = 0xb5121b, COUTURE = 0x6e1016, SANGLE = 0xc4141c, GARNI_ROUGE = 0x4c1219, JAUNE = 0xe6b422, BLANC = 0xe8edf4, VERRE_NOIR = 0x05070b, ALU = 0xa9adb4;
const PI = Math.PI;

/** Trait lisible de jour comme de nuit. */
export const lu = (o: Outils, g: THREE.BufferGeometry, teinte: number, m: THREE.Matrix4, nuit = teinte) => { o.lum.geo(g.clone(), 0, nuit, o.place(0, 0, 0.0018).multiply(m)); o.so.geo(g, M.TISSU, teinte, m); };
/** Tige ronde de `a` à `b`. */
const tige = (so: Soupe, a: THREE.Vector3, b: THREE.Vector3, r: number, mat: number, teinte: number, n = 6) => so.geo(new THREE.CylinderGeometry(r, r, a.distanceTo(b), n, 1, true), mat, teinte,
  new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1)));
/** Plaque de carbone : fond sombre semé de la trame, dans un plan face au conducteur. */
function carbone(o: Outils, x0: number, x1: number, y: number, h: number, z: (x: number) => number) {
  const n = Math.max(1, Math.round((x1 - x0) / 0.04)), pas = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * pas, zi = z(x);
    o.so.geo(new THREE.PlaneGeometry(pas + 0.001, h), M.LAQUE, CARBONE, o.place(x, y, zi + 0.004));
    for (const [dx, dy] of [[-0.25, 0.22], [0.25, -0.22]]) o.so.geo(new THREE.PlaneGeometry(pas * 0.45, h * 0.4), M.LAQUE, TRAME, o.place(x + dx * pas, y + dy * h, zi + 0.0043));
  }
}

/** Bandeau du combiné : le compte-tours analogique au milieu, deux écrans plats qui affichent quatre cadrans. Pose les deux cadrans vivants. */
export function combinePiste(o: Outils, cadrans: THREE.Vector3[], x: number, y: number, z: number) {
  const { so, place } = o;
  const arc = (l: number, h: number, bas: number) => Array.from({ length: 17 }, (_, i) => { const a = PI * (1 - i / 16), cs = Math.cos(a); return new THREE.Vector2(Math.sign(cs) * Math.abs(cs) ** 0.55 * l, bas + (h - bas) * Math.sin(a) ** 0.55); });
  // Casquette mince d'une seule courbe, surpiquée, et son fond.
  so.geo(new THREE.ExtrudeGeometry(new THREE.Shape([...arc(0.224, 0.083, -0.062), ...arc(0.212, 0.07, -0.062).reverse()]), { depth: 0.072, bevelEnabled: false }), M.TISSU, RACE, place(x, y, z - 0.042));
  so.geo(new THREE.ShapeGeometry(new THREE.Shape(arc(0.213, 0.071, -0.062))), M.PLASTIQUE, 0x08090a, place(x, y, z - 0.014));
  so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arc(0.218, 0.076, -0.05).map((p) => new THREE.Vector3(p.x, p.y, 0))), 24, 0.0011, 3), M.TISSU, COUTURE, place(x, y, z + 0.0305));
  // Les deux écrans.
  for (const s of [-1, 1]) {
    so.geo(o.galet(0.138, 0.104, 0.006, 0.01), M.LAQUE, VERRE_NOIR, place(x + s * 0.136, y - 0.001, z - 0.007));
    const xe = x + s * 0.176;
    // Petit cadran extérieur, à demi caché par la jante comme sur l'original.
    lu(o, new THREE.RingGeometry(0.0215, 0.023, 20), 0x8b929c, place(xe, y - 0.004, z - 0.002));
    lu(o, new THREE.RingGeometry(0.0175, 0.0205, 14, 1, 0.3, s < 0 ? 2.6 : 3.6), s < 0 ? 0x2f7fe0 : JAUNE, place(xe, y - 0.004, z - 0.0018));
    o.nombre(xe, y - 0.004, z - 0.002, s < 0 ? 90 : 24, 0.0075, BLANC);
  }
  /** Couronne graduée d'un cadran : `n` pas sur 270°, un grand trait tous les deux. */
  const graduations = (cx: number, cy: number, cz: number, r: number, n: number, chiffre: (k: number) => number | null, haut: number, rouge: number) => {
    for (let k = 0; k <= n; k++) {
      const f = k / n, a = 3.93 - f * 4.71, grand = k % 2 === 0, l = r * (grand ? 0.16 : 0.09), d = r * 0.91 - l / 2, teinte = f >= rouge ? 0xff4030 : BLANC;
      lu(o, new THREE.PlaneGeometry(l, grand ? 0.0022 : 0.0012), teinte, place(cx + Math.cos(a) * d, cy + Math.sin(a) * d, cz, 0, 0, a));
      const q = grand ? chiffre(k) : null;
      if (q !== null) o.nombre(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62, cz, q, haut, teinte);
    }
  };
  // Compte-tours : fût en saillie, couronne jaune, chiffré de 0 à 10, zone rouge à 9.
  const zt = z + 0.009, yt = y + 0.004, r = 0.064;
  so.geo(new THREE.CylinderGeometry(r + 0.005, r + 0.007, 0.03, 24, 1, true).rotateX(PI / 2), M.PLASTIQUE, 0x141518, place(x, yt, zt - 0.017));
  so.geo(new THREE.TorusGeometry(r + 0.0035, 0.0042, 3, 22), M.ALU, 0x4a4e56, place(x, yt, zt - 0.003));
  so.geo(new THREE.CircleGeometry(r + 0.001, 24), M.LAQUE, 0x08090b, place(x, yt, zt - 0.004));
  lu(o, new THREE.RingGeometry(r * 0.93, r * 0.975, 27, 1, 3.93 - 0.9 * 4.71, 0.9 * 4.71), 0xc89a14, place(x, yt, zt - 0.0025));
  lu(o, new THREE.RingGeometry(r * 0.9, r * 0.975, 6, 1, 3.93 - 4.71, 0.1 * 4.71), 0xd8261c, place(x, yt, zt - 0.0024));
  graduations(x, yt, zt - 0.001, r, 20, (k) => k / 2, 0.0088, 0.9);
  so.geo(new THREE.RingGeometry(r * 0.4, r * 0.43, 24), M.ALU, 0x3a3e46, place(x, yt, zt - 0.0022));
  // Fenêtre numérique sous le moyeu de l'aiguille.
  so.geo(new THREE.PlaneGeometry(0.03, 0.011), M.LAQUE, 0x0f1c31, place(x, yt - 0.033, zt - 0.001));
  lu(o, new THREE.PlaneGeometry(0.017, 0.0028), 0xaecbff, place(x, yt - 0.033, zt));
  cadrans.push(new THREE.Vector3(x, yt, zt));
  // Écran de gauche : tachymètre virtuel à aiguille.
  const xv = x - 0.109, yv = y - 0.002, zv = z - 0.001;
  lu(o, new THREE.RingGeometry(0.0445, 0.0462, 28, 1, 3.93 - 4.71, 4.71), 0x9fb4d8, place(xv, yv, zv - 0.002));
  graduations(xv, yv, zv - 0.001, 0.046, 16, (k) => (k % 4 === 0 ? k * 20 : null), 0.0058, 2);
  cadrans.push(new THREE.Vector3(xv, yv, zv - 0.002));
  // Écran de droite : température et pression.
  const xd = x + 0.109;
  lu(o, new THREE.RingGeometry(0.0445, 0.0462, 28, 1, 3.93 - 4.71, 4.71), 0x9fb4d8, place(xd, yv, zv - 0.002));
  lu(o, new THREE.RingGeometry(0.036, 0.042, 18, 1, 0.9, 2.6), 0x2f7fe0, place(xd, yv, zv - 0.0019));
  graduations(xd, yv, zv - 0.001, 0.046, 8, () => null, 0, 0.85);
  o.nombre(xd, yv - 0.013, zv, 92, 0.011, BLANC);
  lu(o, new THREE.PlaneGeometry(0.026, 0.0026), 0x4fd08a, place(xd, yv + 0.012, zv));
  lu(o, new THREE.PlaneGeometry(0.035, 0.0026), 0xff8a2c, place(xd, yv - 0.029, zv));
}

/** Planche basse et horizontale, écran affleurant, carbone, basculeurs, aérateurs, chronomètre, console et sélecteur. */
export function planchePiste(o: Outils, d: { zAv: number; zB: number; yB: number; yPl: number; zOeil: number; demiPlanche: number; xC: number; nx: number }) {
  const { so, place, galet } = o, { zAv, zB, yB, yPl, zOeil, xC, nx } = d;
  const li = Math.max(0.36, d.demiPlanche * 2 - 0.04);
  const creux = (x: number) => { const u = x / (li * 0.5); return 0.035 * u * u; };
  const profil: [number, number][] = [[zAv, yB + 0.012], [zB - 0.1, yB + 0.02], [zB - 0.014, yB + 0.016], [zB, yB - 0.004], [zB - 0.006, yB - 0.175], [zB - 0.085, yB - 0.215], [zB - 0.17, yB - 0.32]];
  const pos: number[] = [], idx: number[] = [], np = profil.length;
  for (let i = 0; i <= nx; i++) {
    const x0 = (i / nx - 0.5) * li;
    for (const [z0, y0] of profil) {
      const z = z0 - creux(x0) * Math.min(1, Math.max(0, (z0 - zAv) / 0.2)), y = Math.max(yPl + 0.1, Math.min(y0, o.plafond(z, Math.abs(x0)) - 0.05));
      pos.push(Math.sign(x0) * Math.min(Math.abs(x0), Math.max(0.1, o.demiInt(z, y, 0.095) - 0.02)), y, z);
    }
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < np - 1; j++) { const a = i * np + j, b = a + np; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // Dessus mat sans reflet, façade de cuir.
  for (const haut of [true, false]) { const part = g.clone(); part.setIndex(idx.filter((_, k) => (Math.floor(k / 6) % (np - 1) < 3) === haut)); so.geo(part, M.TISSU, haut ? RACE : CUIR); }
  const zF = (x: number) => zB - creux(x) + 0.001;
  const wB = Math.min(li * 0.94, o.demiInt(zB, yB - 0.1, 0.1) * 2 - 0.04), bord = wB / 2;
  // Surpiqûre rouge sur la lèvre, d'une porte à l'autre.
  for (let i = 0; i < 10; i++) { const x = ((i + 0.5) / 10 - 0.5) * wB; so.geo(new THREE.BoxGeometry(wB / 10 - 0.006, 0.0022, 0.002), M.TISSU, COUTURE, place(x, yB - 0.012, zF(x) + 0.001)); }
  /** Aérateur à deux lames et son entourage. */
  const aerateur = (x: number, y: number, l: number, h: number) => {
    so.geo(new THREE.BoxGeometry(l + 0.01, h + 0.01, 0.014), M.ALU, 0x50555d, place(x, y, zF(x) - 0.002));
    so.geo(new THREE.BoxGeometry(l, h, 0.014), M.PLASTIQUE, 0x050506, place(x, y, zF(x)));
    for (const dy of [-h * 0.2, h * 0.2]) so.geo(new THREE.BoxGeometry(l * 0.92, 0.0035, 0.004), M.PLASTIQUE, 0x3a3e45, place(x, y + dy, zF(x) + 0.0085));
    so.geo(new THREE.BoxGeometry(0.008, 0.012, 0.006), M.ALU, ALU, place(x, y - h * 0.2, zF(x) + 0.011));
  };
  for (const s of [-1, 1]) aerateur(s * (bord - 0.05), yB - 0.052, 0.082, 0.046);
  // Écran central large, affleurant : verre noir, carte, volet de la voiture et raccourcis.
  const xE = 0.008, yE = yB - 0.052, lE = 0.29;
  so.geo(galet(lE, 0.08, 0.012, 0.006), M.LAQUE, VERRE_NOIR, place(xE, yE, zF(xE) + 0.002));
  const page = (px: number, py: number, l: number, h: number, jour: number, nuit: number, k = 0) => lu(o, new THREE.PlaneGeometry(l, h), jour, place(xE + px, yE + py, zF(xE) + 0.0085 + k * 0.0007), nuit);
  page(-0.03, 0.002, 0.17, 0.064, 0x172534, 0x14263c);
  for (const [u, v, l, h, a] of [[-0.03, 0.012, 0.17, 0.003, 0.18], [-0.05, -0.012, 0.13, 0.002, -0.12], [-0.065, 0, 0.003, 0.064, 0.3]]) { const m = place(xE + u, yE + v, zF(xE) + 0.0093, 0, 0, a); lu(o, new THREE.PlaneGeometry(l, h * 0.9), 0x52606e, m); }
  page(-0.02, 0.008, 0.075, 0.004, 0x3a7bff, 0x4f8cff, 2);
  page(0.095, 0.014, 0.07, 0.03, 0x222b36, 0x1c2838);
  page(0.095, -0.018, 0.07, 0.022, 0x2b2f37, 0x202632);
  for (let i = 0; i < 4; i++) page(0.07 + i * 0.017, -0.018, 0.009, 0.009, [BLANC, 0x4fd08a, 0xffb347, BLANC][i], [BLANC, 0x4fd08a, 0xffb347, BLANC][i], 1);
  // Bandeau de carbone, côté passager, puis les basculeurs.
  carbone(o, -0.14, bord - 0.005, yB - 0.108, 0.02, zF);
  so.geo(galet(0.17, 0.028, 0.012, 0.005), M.LAQUE, 0x0b0c0f, place(0, yB - 0.135, zF(0) + 0.001));
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.028; so.geo(new THREE.BoxGeometry(0.019, 0.013, 0.02), M.ALU, 0xc3c7ce, place(x, yB - 0.136, zF(x) + 0.009, -0.25)); lu(o, new THREE.PlaneGeometry(0.009, 0.0025), 0x8fb6ff, place(x, yB - 0.1245, zF(x) + 0.0075)); }
  for (const s of [-1, 1]) aerateur(s * 0.052, yB - 0.166, 0.085, 0.026);
  // Boîte à gants : un simple joint et son bouton.
  { const x = Math.min(0.34, bord - 0.12); so.geo(new THREE.BoxGeometry(0.2, 0.0025, 0.002), M.PLASTIQUE, 0x050506, place(x, yB - 0.13, zF(x))); so.geo(galet(0.035, 0.012, 0.008, 0.003), M.ALU, 0x50555d, place(x, yB - 0.147, zF(x))); }
  // Bouches de dégivrage.
  for (const x of [-0.1, 0.1]) for (let i = 0; i < 3; i++) { const z = zB - 0.11 - i * 0.016; so.geo(new THREE.BoxGeometry(0.075 - i * 0.008, 0.004, 0.007), M.PLASTIQUE, 0x2a2d33, place(x, Math.min(yB + 0.021, o.plafond(z, 0.14) - 0.05), z)); }
  // Montre chronomètre au milieu du dessus, tournée vers le conducteur.
  {
    const z = zB - 0.055, r = 0.028, y = Math.min(yB + 0.054, o.plafondBoite(z - 0.04, z + 0.02, 0.05) - r - 0.06), base = place(0, y, z, -0.06, -0.38);
    const q = (px: number, py: number, pz: number, rz = 0) => base.clone().multiply(place(px, py, pz, 0, 0, rz));
    so.geo(new THREE.CylinderGeometry(0.018, 0.03, 0.032, 12), M.TISSU, RACE, place(0, yB + 0.028, z - 0.014));
    so.geo(new THREE.CylinderGeometry(r + 0.004, r - 0.004, 0.036, 18).rotateX(PI / 2), M.PLASTIQUE, 0x17181b, q(0, 0, -0.019));
    so.geo(new THREE.TorusGeometry(r, 0.0032, 4, 18), M.ALU, 0xd3d7dd, q(0, 0, 0));
    so.geo(new THREE.CircleGeometry(r, 18), M.LAQUE, 0x07080a, q(0, 0, 0.0008));
    for (let k = 0; k < 12; k++) { const a = (k * PI) / 6; lu(o, new THREE.PlaneGeometry(r * (k % 3 ? 0.14 : 0.24), 0.0018), BLANC, q(Math.cos(a) * r * 0.76, Math.sin(a) * r * 0.76, 0.0022, a)); }
    lu(o, new THREE.PlaneGeometry(r * 0.72, 0.0026), BLANC, q(Math.cos(2.3) * r * 0.3, Math.sin(2.3) * r * 0.3, 0.003, 2.3));
    lu(o, new THREE.PlaneGeometry(r * 0.5, 0.003), BLANC, q(Math.cos(0.5) * r * 0.2, Math.sin(0.5) * r * 0.2, 0.0032, 0.5));
    lu(o, new THREE.PlaneGeometry(r * 0.9, 0.0016), JAUNE, q(0, r * 0.3, 0.0036, PI / 2));
    so.geo(new THREE.CircleGeometry(0.0038, 10), M.ALU, ALU, q(0, 0, 0.0042));
  }
  // Console : façade inclinée qui descend de la planche, puis tunnel bas entre les sièges.
  const haut = new THREE.Vector2(zB - 0.03, yB - 0.19), bas = new THREE.Vector2(zOeil - 0.3, yPl + 0.245), l = haut.distanceTo(bas), incl = Math.atan2(haut.y - bas.y, bas.x - haut.x);
  const pont = place(0, (haut.y + bas.y) / 2, (haut.x + bas.x) / 2, incl);
  so.geo(galet(0.17, 0.03, l, 0.008), M.LAQUE, 0x0b0c0f, pont.clone().multiply(place(0, -0.015, 0)));
  for (const s of [-1, 1]) so.geo(new THREE.BoxGeometry(0.014, 0.008, l * 0.96), M.LAQUE, CARBONE, pont.clone().multiply(place(s * 0.088, -0.004, 0)));
  // Sur la façade : les deux températures de la climatisation, leurs touches et un vide-poches.
  const facade = (x: number, v: number) => pont.clone().multiply(place(x, 0.0008, v, -PI / 2));
  for (const s of [-1, 1]) lu(o, new THREE.PlaneGeometry(0.022, 0.006), 0xaecbff, facade(s * 0.042, -l * 0.28));
  for (let i = 0; i < 4; i++) so.geo(new THREE.PlaneGeometry(0.02, 0.009), M.ALU, 0x50555d, facade((i - 1.5) * 0.028, -l * 0.14));
  so.geo(new THREE.PlaneGeometry(0.12, l * 0.34), M.TISSU, 0x08090a, facade(0, l * 0.2));
  const zL = zOeil - 0.19, yT = yPl + 0.25;
  so.geo(galet(0.18, 0.1, 0.42, 0.014), M.PLASTIQUE, RACE, place(0, yT - 0.052, zL));
  so.geo(new THREE.BoxGeometry(0.135, 0.006, 0.34), M.LAQUE, 0x08090b, place(0, yT, zL - 0.02));
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) so.geo(new THREE.BoxGeometry(0.018, 0.003, 0.055), M.LAQUE, i % 2 ? CARBONE : TRAME, place(s * 0.079, yT, zL - 0.165 + i * 0.058));
  // Sélecteur de la boîte à double embrayage : soufflet piqué, col, pommeau trapu.
  so.geo(new THREE.CylinderGeometry(0.019, 0.05, 0.05, 4).rotateY(PI / 4), M.TISSU, RACE, place(0, yT + 0.028, zL + 0.01));
  for (const s of [-1, 1]) { so.geo(new THREE.BoxGeometry(0.0018, 0.002, 0.066), M.TISSU, ROUGE, place(s * 0.0375, yT + 0.0045, zL + 0.01)); so.geo(new THREE.BoxGeometry(0.076, 0.002, 0.0018), M.TISSU, ROUGE, place(0, yT + 0.0045, zL + 0.01 + s * 0.033)); }
  so.geo(new THREE.CylinderGeometry(0.013, 0.015, 0.035, 10), M.ALU, 0x3a3e45, place(0, yT + 0.065, zL + 0.01));
  so.geo(new THREE.SphereGeometry(0.026, 10, 6).scale(1, 1.12, 1), M.TISSU, RACE, place(0, yT + 0.1, zL + 0.014));
  so.geo(new THREE.CylinderGeometry(0.0165, 0.018, 0.008, 14), M.LAQUE, 0x08090b, place(0, yT + 0.128, zL + 0.014));
  lu(o, new THREE.PlaneGeometry(0.012, 0.0025), JAUNE, place(0, yT + 0.1323, zL + 0.014, -PI / 2));
  for (let i = -1; i <= 1; i++) so.geo(new THREE.BoxGeometry(0.018, 0.018, 0.01), M.ALU, 0xc3c7ce, place(i * 0.026, yT + 0.008, zL - 0.085, -0.4));
  for (const s of [-1, 1]) { so.geo(new THREE.CylinderGeometry(0.012, 0.013, 0.014, 12), M.ALU, ALU, place(s * 0.052, yT + 0.008, zL - 0.075)); lu(o, new THREE.PlaneGeometry(0.0025, 0.01), BLANC, place(s * 0.052, yT + 0.0153, zL - 0.079, -PI / 2)); }
  // Accoudoir surpiqué.
  so.geo(galet(0.16, 0.055, 0.25, 0.022), M.TISSU, CUIR, place(0, yT + 0.022, zOeil + 0.14));
  for (const s of [-1, 1]) so.geo(new THREE.BoxGeometry(0.002, 0.002, 0.22), M.TISSU, ROUGE, place(s * 0.055, yT + 0.0505, zOeil + 0.14));
  so.geo(new THREE.BoxGeometry(0.12, Math.max(0.06, yT - 0.02 - yPl), 0.3), M.PLASTIQUE, RACE, place(0, (yT - 0.02 + yPl) / 2, zOeil + 0.1));
  // Cache de colonne sous le combiné.
  so.geo(galet(0.13, 0.085, 0.07, 0.02), M.PLASTIQUE, RACE, place(xC, yB - 0.14, zB + 0.012));
}

/** Volant rond gainé de daim noir : repère jaune à midi, trois branches fines, moyeu rond, quatre molettes et palettes. Dans son plan, face à +z. */
export function volantPiste(o: Outils, vo: Soupe, R: number) {
  const { place, galet } = o;
  vo.geo(new THREE.TorusGeometry(R, 0.0168, 6, 24), M.TISSU, RACE);
  // Mêmes facettes que la jante : elle ne perce pas le repère.
  vo.geo(new THREE.TorusGeometry(R, 0.0186, 6, 2, 0.13), M.TISSU, JAUNE, place(0, 0, 0, 0, 0, PI / 2 - 0.065));
  vo.geo(new THREE.TorusGeometry(R - 0.015, 0.001, 3, 24), M.TISSU, COUTURE, place(0, 0, 0.0085));
  for (const s of [-1, 1]) {
    // Palettes derrière la jante, au-dessus des branches.
    vo.geo(new THREE.BoxGeometry(0.044, 0.026, 0.007), M.ALU, 0x4a4f58, place(s * (R - 0.07), 0.031, -0.026, 0, 0, s * 0.35));
    vo.geo(new THREE.BoxGeometry(0.06, 0.008, 0.006), M.PLASTIQUE, 0x17181b, place(s * 0.066, 0.026, -0.022, 0, 0, s * 0.12));
    const f = new THREE.Shape([[0.035, -0.012], [R - 0.01, -0.002], [R - 0.01, 0.026], [0.09, 0.024], [0.035, 0.034]].map(([x, y]) => new THREE.Vector2(x * s, y)));
    vo.geo(new THREE.ExtrudeGeometry(f, { depth: 0.012, bevelEnabled: true, bevelSize: 0.0025, bevelThickness: 0.0025, bevelSegments: 1 }), M.PLASTIQUE, 0x212329, place(0, 0, -0.001));
    vo.geo(galet(0.052, 0.022, 0.006, 0.003), M.LAQUE, 0x08090b, place(s * 0.095, 0.012, 0.0135));
    for (let i = 0; i < 3; i++) vo.geo(new THREE.BoxGeometry(0.01, 0.0065, 0.003), M.ALU, 0x9aa0a8, place(s * (0.08 + i * 0.015), 0.012 + (i === 1 ? 0.005 : -0.003) * 0.8, 0.0175));
  }
  // Branche basse ajourée : deux lames et leur traverse.
  const bas = -R + 0.008;
  for (const s of [-1, 1]) vo.geo(new THREE.BoxGeometry(0.0095, -0.04 - bas, 0.011), M.PLASTIQUE, 0x2a2d34, place(s * 0.0145, (-0.04 + bas) / 2, 0.004));
  vo.geo(galet(0.044, 0.022, 0.012, 0.004), M.PLASTIQUE, 0x212329, place(0, bas + 0.012, 0.004));
  // Molettes : amortisseurs, contrôle de stabilité, différentiel, mode de conduite.
  for (const [x, y, teinte] of [[-0.087, -0.031, ROUGE], [-0.064, -0.064, ALU], [0.083, -0.028, ALU], [0.061, -0.064, JAUNE]] as const) {
    const u = Math.hypot(x, y), a = Math.atan2(y, x);
    vo.geo(new THREE.BoxGeometry(u - 0.02, 0.017, 0.009), M.PLASTIQUE, 0x1b1d22, place((x + Math.cos(a) * 0.02) / 2, (y + Math.sin(a) * 0.02) / 2, 0.004, 0, 0, a));
    vo.geo(new THREE.CylinderGeometry(0.0125, 0.0135, 0.02, 10).rotateX(PI / 2), M.PLASTIQUE, 0x131417, place(x, y, 0.014));
    vo.geo(new THREE.TorusGeometry(0.0115, 0.0016, 3, 8), M.ALU, teinte, place(x, y, 0.0243));
    vo.geo(new THREE.CircleGeometry(0.01, 10), M.LAQUE, 0x08090b, place(x, y, 0.0243));
    vo.geo(new THREE.PlaneGeometry(0.0022, 0.007), M.TISSU, BLANC, place(x, y + 0.0055, 0.0247));
  }
  // Moyeu rond, sans écusson.
  vo.geo(new THREE.CylinderGeometry(0.046, 0.053, 0.032, 18).rotateX(PI / 2), M.PLASTIQUE, 0x17181b, place(0, -0.002, 0.012));
  vo.geo(new THREE.TorusGeometry(0.044, 0.0024, 3, 18), M.ALU, 0x50555d, place(0, -0.002, 0.028));
  vo.geo(new THREE.CircleGeometry(0.03, 14), M.TISSU, CUIR, place(0, -0.002, 0.0285));
}

/** Baquet carbone à dossier d'une pièce, appuie-tête intégré et passages de harnais, sangles rouges. */
export function baquetPiste(o: Outils, x: number, z: number, large: number, yA: number, garni = GARNI_ROUGE) {
  const { so, place, galet } = o, incl = 0.22, w = large * 0.5;
  const y0 = yA - 0.005, z0 = z + 0.15, zHaut = z0 + Math.sin(incl) * 0.78;
  const H = Math.max(0.56, Math.min(0.77, (o.plafondBoite(z0, zHaut + 0.06, Math.abs(x) + 0.13) - 0.075 - y0) / Math.cos(incl)));
  const dos = place(x, y0, z0, incl), sur = (px: number, py: number, pz: number, rz = 0) => dos.clone().multiply(place(px, py, pz, 0, 0, rz));
  const contour: [number, number][] = [[w * 0.78, 0], [w * 0.9, 0.16], [w * 0.78, H * 0.42], [w * 1.02, H * 0.62], [w * 0.9, H * 0.72], [0.105, H * 0.8], [0.105, H * 0.95], [0.07, H]];
  const forme = new THREE.Shape([...contour, ...contour.slice().reverse().map(([a, b]) => [-a, b] as [number, number])].map(([a, b]) => new THREE.Vector2(a, b)));
  for (const s of [-1, 1]) forme.holes.push(new THREE.Path([[0.028, H * 0.665], [0.1, H * 0.675], [0.09, H * 0.745], [0.035, H * 0.75]].map(([a, b]) => new THREE.Vector2(a * s, b))));
  so.geo(new THREE.ExtrudeGeometry(forme, { depth: 0.04, bevelEnabled: false }), M.LAQUE, CARBONE, dos);
  // Garnissage : panneau perforé rouge sombre au milieu, joues de cuir noir surpiquées, coussin de tête.
  so.geo(galet(w * 0.95, H * 0.54, 0.028, 0.012), M.TISSU, garni, sur(0, H * 0.34, -0.012));
  for (let i = 0; i < 3; i++) so.geo(new THREE.BoxGeometry(w * 0.9, 0.003, 0.002), M.TISSU, 0x1a0a0d, sur(0, H * (0.2 + i * 0.13), -0.0272));
  for (const s of [-1, 1]) {
    so.geo(galet(0.06, H * 0.44, 0.075, 0.028), M.TISSU, CUIR, sur(s * w * 0.68, H * 0.27, -0.03));
    so.geo(galet(0.055, H * 0.22, 0.06, 0.025), M.TISSU, CUIR, sur(s * w * 0.76, H * 0.56, -0.02, s * 0.35));
    so.geo(new THREE.BoxGeometry(0.0022, H * 0.4, 0.002), M.TISSU, ROUGE, sur(s * (w * 0.68 - 0.022), H * 0.27, -0.069));
    // Harnais : il sort du dossier et descend le long du buste.
    so.geo(new THREE.BoxGeometry(0.042, H * 0.57, 0.004), M.TISSU, SANGLE, sur(s * 0.064, H * 0.415, -0.031, -s * 0.04));
    so.geo(new THREE.BoxGeometry(0.05, 0.035, 0.012), M.ALU, 0x50555d, sur(s * 0.058, H * 0.35, -0.034));
  }
  so.geo(galet(0.17, H * 0.17, 0.045, 0.018), M.TISSU, CUIR, sur(0, H * 0.87, -0.022));
  so.geo(new THREE.BoxGeometry(0.11, 0.004, 0.002), M.TISSU, ROUGE, sur(0, H * 0.87, -0.0455));
  // Assise, joues et coque.
  so.geo(galet(w * 1.3, 0.07, 0.4, 0.028), M.TISSU, garni, place(x, yA - 0.02, z - 0.06, 0.09));
  for (const s of [-1, 1]) {
    so.geo(galet(0.075, 0.1, 0.43, 0.032), M.TISSU, CUIR, place(x + s * w * 0.76, yA + 0.008, z - 0.05, 0.09));
    so.geo(new THREE.BoxGeometry(0.0025, 0.002, 0.38), M.TISSU, ROUGE, place(x + s * (w * 0.76 - 0.026), yA + 0.058, z - 0.055, 0.09));
    so.geo(new THREE.BoxGeometry(0.042, 0.006, 0.2), M.TISSU, SANGLE, place(x + s * w * 0.42, yA + 0.02, z + 0.02, 0.09, s * 0.35));
  }
  so.geo(new THREE.BoxGeometry(w * 1.75, 0.075, 0.46), M.LAQUE, CARBONE, place(x, yA - 0.075, z - 0.04, 0.09));
}

/** Arceau derrière les sièges : cintre, croix, traverse de harnais et jambes de force vers l'arrière. */
export function arceauPiste(o: Outils, d: { z: number; zFin: number; yPl: number }) {
  const { so, place } = o, { z, yPl } = d;
  const bord = (y: number, q = z) => o.demiInt(q, y, 0.125);
  const yH = o.plafondBoite(z - 0.04, z + 0.04, bord(1.05) - 0.05) - 0.065, yM = yPl + (yH - yPl) * 0.6;
  const V = (x: number, y: number, q = z) => new THREE.Vector3(x, y, q), R = 0.022;
  const xB = bord(yPl + 0.3), xM = Math.min(bord(yM), xB), xH = Math.min(bord(yH), xM) - 0.05;
  const t = (a: THREE.Vector3, b: THREE.Vector3, r = R) => tige(so, a, b, r, M.LAQUE, CARBONE, 7);
  /** Manchon aux nœuds du cintre. */
  const noeud = (p: THREE.Vector3) => so.geo(new THREE.SphereGeometry(R * 1.12, 7, 4), M.LAQUE, CARBONE, place(p.x, p.y, p.z));
  t(V(-xH, yH), V(xH, yH));
  for (const s of [-1, 1]) {
    noeud(V(s * xH, yH)); noeud(V(s * xM, yM));
    t(V(s * xH, yH), V(s * xM, yM)); t(V(s * xM, yM), V(s * xB, yPl + 0.03));
    const q = Math.min(d.zFin - 0.12, z + 0.45), y = Math.min(yH - 0.2, o.plafond(q, xM * 0.7) - 0.09);
    t(V(s * xH, yH), V(s * Math.min(xH, bord(y, q)) * 0.9, y, q), 0.019);
  }
  t(V(-xH, yH), V(xB * 0.95, yPl + 0.05, z + 0.012), 0.017); t(V(xH, yH), V(-xB * 0.95, yPl + 0.05, z + 0.012), 0.017);
  t(V(-xM, yM), V(xM, yM), 0.019);
}

/** Contre-porte : sangle d'ouverture en tissu, panneau perforé, surpiqûre et carbone. `x` : face intérieure du panneau. */
export function portePiste(o: Outils, s: number, x: number, yPl: number, hP: number, z0: number, z1: number, zOeil: number) {
  const { so, place, galet } = o, l = z1 - z0, zc = (z0 + z1) / 2, face = (e: number) => s * (x - e);
  so.geo(new THREE.BoxGeometry(0.003, hP * 0.36, l * 0.5), M.TISSU, GARNI_ROUGE, place(face(0.0235), yPl + hP * 0.34, zc));
  so.geo(new THREE.BoxGeometry(0.002, 0.003, l * 0.82), M.TISSU, ROUGE, place(face(0.0245), yPl + hP * 0.93, zc));
  so.geo(galet(0.014, 0.028, l * 0.66, 0.004), M.LAQUE, CARBONE, place(face(0.024), yPl + hP * 0.83, zc));
  so.geo(galet(0.08, 0.045, l * 0.5, 0.02), M.TISSU, RACE, place(face(0.035), yPl + hP * 0.56, Math.min(z1 - 0.2, zOeil + 0.05)));
  const y = yPl + hP * 0.73, z = Math.max(z0 + 0.17, zOeil - 0.2);
  // La sangle part d'une patte vissée au panneau et pend en boucle plate, repliée sur elle-même.
  so.geo(galet(0.016, 0.04, 0.034, 0.005), M.PLASTIQUE, 0x2a2d33, place(face(0.028), y, z - 0.052));
  for (const [e, dy] of [[0.033, 0.009], [0.039, -0.009]]) so.geo(new THREE.BoxGeometry(0.004, 0.015, 0.09), M.TISSU, SANGLE, place(face(e), y + dy, z, dy * 6));
  so.geo(new THREE.BoxGeometry(0.01, 0.034, 0.01), M.TISSU, SANGLE, place(face(0.036), y - 0.003, z + 0.047));
}
