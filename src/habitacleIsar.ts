// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Poste de conduite du coupé six cylindres du début des années 2000 : quatre cadrans sous une même casquette (carburant, vitesse, compte-tours,
 * température d'huile), façade tournée vers le conducteur, filets de titane satiné, volant épais à moyeu rond, levier court et frein à main.
 * Appelé par autoHabitacle.ts quand la fiche d'intérieur porte `poste: "isar"`.
 */
import * as THREE from "three";
import { M, type Soupe } from "./autoCoque.ts";
import { lu, type Outils } from "./habitaclePiste.ts";
import { bouche, cadre, casquetteTarn, longeron, plaque, rect, type CotesTarn } from "./habitacleTarn.ts";

const MOUSSE = 0x16171a, BAS = 0x1b1c20, NOIR = 0x0e0f11, FOND = 0x050506, TITANE = 0x9196a0, ALU = 0xb4b8bf, CUIR = 0x17181b, TOUCHE = 0x24262b, BLANC = 0xe8edf4, PICTO = 0xa3a9b2, AMBRE = 0xff9a3c, FIL = 0x4a4f58;
const PI = Math.PI;
type V2 = [number, number];

/** Planche, combiné, façade et console. `cadran` pose un compteur vivant, `jauge` un petit cadran à aiguille fixe (écarts au centre du combiné). */
export function plancheIsar(o: Outils, d: CotesTarn, cadran: (dx: number, r: number, tours: boolean) => void, jauge: (dx: number, dy: number, r: number, angle: number) => void, sobre = false): number[][] {
  const DECOR = sobre ? M.PLASTIQUE : M.ALU, TEINTE = sobre ? 0x202126 : TITANE;
  const { so, place, galet } = o, { zAv, zB, yB, yPl, zOeil, xC, yCad, zCad, nx } = d;
  const li = d.demiPlanche * 2 - 0.02, creux = (x: number) => 0.05 * (x / (li * 0.5)) ** 2;
  const profil: V2[] = [[zAv, 0.02], [(zAv + zB) / 2, 0.034], [zB - 0.09, 0.03], [zB - 0.048, 0.016], [zB - 0.03, -0.006], [zB - 0.022, -0.058], [zB - 0.02, -0.104], [zB - 0.034, -0.122], [zB - 0.04, -0.23], [zB - 0.13, -0.31]];
  const pos: number[] = [], idx: number[] = [], np = profil.length;
  for (let i = 0; i <= nx; i++) {
    const x0 = (i / nx - 0.5) * li;
    for (const [z0, y0] of profil) {
      const z = z0 - creux(x0) * Math.min(1, Math.max(0, (z0 - zAv) / 0.2)), y = Math.max(yPl + 0.1, Math.min(yB + y0, o.plafond(z, Math.abs(x0)) - 0.05));
      pos.push(Math.sign(x0) * Math.min(Math.abs(x0), Math.max(0.1, o.demiInt(z, y, 0.095) - 0.015)), y, z);
    }
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < np - 1; j++) { const a = i * np + j, b = a + np; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  for (const haut of [true, false]) { const part = g.clone(); part.setIndex(idx.filter((_, k) => (Math.floor(k / 6) % (np - 1) < 5) === haut)); so.geo(part, M.PLASTIQUE, haut ? MOUSSE : BAS); }
  /** Recul de la planche à la cote v sous son arête. */
  const zF = (x: number, v: number) => { let z = profil[np - 1][0]; for (let k = 3; k < np - 1; k++) { const [z0, y0] = profil[k], [z1, y1] = profil[k + 1]; if (v <= y0 && v >= y1) { z = z0 + ((z1 - z0) * (y0 - v)) / (y0 - y1 || 1); break; } } return z - creux(x); };
  const bord = Math.min(li / 2, o.demiInt(zB, yB - 0.06, 0.1)) - 0.012;

  // Aérateurs de rive rectangulaires, puis filet de titane d'un bord à l'autre.
  for (const s of [-1, 1]) bouche(o, place(s * (bord - 0.062), yB - 0.034, zF(bord - 0.062, -0.034) + 0.006, -0.12, -s * 0.12), rect(0.104, 0.052), NOIR);
  const bande = (x0: number, x1: number, v0: number, v1: number, saillie: number, mat: number, teinte: number) => {
    const n = 8, p: number[] = [], pt = (i: number, k: number) => { const x = x0 + ((x1 - x0) * i) / n; p.push(x, yB + (k < 2 ? v1 : v0), zF(x, (v0 + v1) / 2) + (k === 1 || k === 2 ? saillie : -0.012)); };
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) pt(i + a, k + b);
    const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); b.computeVertexNormals(); so.geo(b, mat, teinte);
  };
  bande(0.176, bord - 0.004, -0.099, -0.069, 0.007, DECOR, TEINTE); bande(-bord + 0.004, xC - 0.17, -0.099, -0.069, 0.007, DECOR, TEINTE);
  // Boîte à gants.
  {
    const x0 = 0.2, x1 = bord - 0.07, xm = (x0 + x1) / 2;
    for (const [x, l, v, h] of [[xm, x1 - x0, -0.13, 0.0022], [xm, x1 - x0, -0.226, 0.0022], [x0, 0.0022, -0.178, 0.096], [x1, 0.0022, -0.178, 0.096]]) so.geo(new THREE.BoxGeometry(l, h, 0.002), M.PLASTIQUE, FOND, place(x, yB + v, zF(x, v) + 0.001, h > 0.05 ? 0.06 : 0));
    so.geo(plaque(rect(0.1, 0.022), 0.007, 0.003), M.PLASTIQUE, FOND, place(xm, yB - 0.15, zF(xm, -0.15))); so.geo(plaque(rect(0.09, 0.012), 0.004, 0.005), M.PLASTIQUE, 0x2c2e33, place(xm, yB - 0.148, zF(xm, -0.148) + 0.001));
  }
  // Commande d'éclairage.
  {
    const x = -(bord - 0.066), y = yB - 0.128, z = zF(x, -0.128) + 0.004;
    so.geo(plaque(rect(0.1, 0.046), 0.008, 0.005), M.PLASTIQUE, NOIR, place(x, y, z)); so.geo(new THREE.CylinderGeometry(0.0165, 0.018, 0.014, 12).rotateX(PI / 2), M.PLASTIQUE, TOUCHE, place(x + 0.012, y, z + 0.011));
    lu(o, new THREE.PlaneGeometry(0.0022, 0.012), BLANC, place(x + 0.012, y + 0.007, z + 0.0184), AMBRE); for (const dy of [-0.01, 0.01]) lu(o, new THREE.PlaneGeometry(0.008, 0.003), PICTO, place(x - 0.028, y + dy, z + 0.0056), AMBRE);
  }

  // Combiné : une seule casquette, deux grands cadrans, deux jauges sur les côtés.
  casquetteTarn(o, xC, yCad, zCad, yB, zAv, { D: 0.19, L: 0.21, H: 0.077 });
  cadran(0.0635, 0.0535, true); cadran(-0.0635, 0.0535, false);
  jauge(-0.1535, -0.018, 0.0265, 0.75); jauge(0.1535, -0.018, 0.0265, 1.9);
  {
    const p = (dx: number, dy: number, l: number, h: number, c: number, nuit = c, z = 0.001, rz = 0) => lu(o, new THREE.PlaneGeometry(l, h), c, place(xC + dx, yCad + dy, zCad + z, 0, 0, rz), nuit);
    // Totalisateur sous le tachymètre, voyant et montre sous le compte-tours.
    for (const s of [-1, 1]) { p(s * 0.0635, -0.0345, 0.032, 0.0095, 0x0b0905, 0x170c02, -0.0015); for (let i = 0; i < 5; i++) p(s * 0.0635 + (i - 2) * 0.0054, -0.0345, 0.0032, 0.0052, 0xd98836, AMBRE, 0.0002); }
    // Couronne de diodes de montée en température, au bord du compte-tours.
    for (let i = 0; i < 7; i++) { const a = 3.93 - ((5 + i * 0.5) / 9) * 4.71; p(0.0635 + Math.cos(a) * 0.0418, Math.sin(a) * 0.0418, 0.0024, 0.0024, i < 4 ? 0x7a4a12 : 0x74201a, i < 4 ? 0x9a5a14 : 0x8a231b, 0.001, a); }
    for (const [dx, c] of [[-0.03, 0x4a4d53], [-0.018, 0x4a4d53], [0.018, 0x4a4d53], [0.03, 0x4a4d53]]) p(dx, -0.058, 0.006, 0.0036, c, 0x2c2e33);
  }

  // Façade centrale tournée vers le conducteur.
  const xK = 0.012, base = place(xK, yB, zB + 0.012, -0.12, -0.19), F = (x: number, v: number, z = 0, rx = 0, rz = 0) => base.clone().multiply(place(x, v, z, rx, 0, rz)), bas = -0.326;
  const demiK = (v: number) => 0.134 + Math.min(0, v + 0.06) * 0.08, trap = (v0: number, v1: number, m: number): V2[] => [[-demiK(v0) + m, v0], [demiK(v0) - m, v0], [demiK(v1) - m, v1], [-demiK(v1) + m, v1]];
  so.geo(plaque(trap(bas, 0.02, 0), 0.014, 0.1), M.PLASTIQUE, 0x17181c, F(0, 0, -0.1));
  // Deux bouches carrées et la touche de détresse entre elles.
  for (const s of [-1, 1]) bouche(o, F(s * 0.068, -0.03, 0.001), rect(0.098, 0.07), NOIR);
  so.geo(plaque(rect(0.024, 0.026), 0.003, 0.006), M.PLASTIQUE, NOIR, F(0, -0.022, 0)); { const t = new THREE.Shape([[-0.0075, -0.0055], [0.0075, -0.0055], [0, 0.0075]].map(([x, y]) => new THREE.Vector2(x, y))); lu(o, new THREE.ShapeGeometry(t), 0xd8303a, F(0, -0.023, 0.0066)); }
  so.geo(plaque(rect(0.024, 0.02), 0.003, 0.005), M.PLASTIQUE, NOIR, F(0, -0.05, 0)); lu(o, new THREE.PlaneGeometry(0.011, 0.0022), PICTO, F(0, -0.05, 0.0056), AMBRE);
  /** Rangée de touches grises à repère clair, ambré la nuit. */
  const touches = (n: number, x0: number, x1: number, v: number, h: number) => {
    const l = (x1 - x0) / n; so.geo(new THREE.BoxGeometry(x1 - x0 - 0.0022, h, 0.005), M.PLASTIQUE, TOUCHE, F((x0 + x1) / 2, v, 0.0035));
    for (let i = 0; i < n; i++) { const x = x0 + l * (i + 0.5); if (i) so.geo(new THREE.PlaneGeometry(0.0022, h), M.PLASTIQUE, FOND, F(x - l / 2, v, 0.0067)); lu(o, new THREE.PlaneGeometry(Math.min(0.009, l * 0.45), 0.002), PICTO, F(x, v, 0.0066), AMBRE); }
  };
  const molette = (x: number, v: number, r: number) => { so.geo(new THREE.CylinderGeometry(r * 0.92, r, 0.014, 14).rotateX(PI / 2), M.PLASTIQUE, 0x1c1e22, F(x, v, 0.009)); so.geo(new THREE.RingGeometry(r * 0.74, r * 0.93, 16), M.ALU, 0x7d828b, F(x, v, 0.0163)); lu(o, new THREE.PlaneGeometry(0.0018, r * 0.5), BLANC, F(x, v + r * 0.5, 0.0167), AMBRE); };
  /** Afficheur ambré : segments sur fond sombre. */
  const afficheur = (x: number, v: number, l: number, h: number, seg: number) => { lu(o, new THREE.PlaneGeometry(l, h), 0x120b05, F(x, v, 0.0046), 0x1c0f03); for (let i = 0; i < seg; i++) lu(o, new THREE.PlaneGeometry((l * 0.8) / seg - 0.0028, h * 0.42), 0xd98836, F(x + ((i - (seg - 1) / 2) * l * 0.8) / seg, v, 0.0054), AMBRE); };
  // Autoradio.
  so.geo(plaque(trap(-0.1565, -0.0765, 0.008), 0.004, 0.003), M.PLASTIQUE, NOIR, F(0, 0, 0)); so.geo(cadre(trap(-0.158, -0.075, 0.006), 0.005, 0.0024, 0.005), M.ALU, 0x6d727b, F(0, 0, 0.0006));
  afficheur(0, -0.092, 0.142, 0.018, 9); so.geo(new THREE.BoxGeometry(0.13, 0.0035, 0.002), M.PLASTIQUE, FOND, F(0, -0.1085, 0.0036)); touches(6, -0.074, 0.074, -0.1225, 0.0125); touches(6, -0.074, 0.074, -0.1415, 0.0125);
  for (const s of [-1, 1]) { molette(s * 0.1, -0.128, 0.0135); so.geo(new THREE.BoxGeometry(0.026, 0.0105, 0.005), M.PLASTIQUE, TOUCHE, F(s * 0.1, -0.093, 0.0035)); }
  // Climatisation automatique.
  so.geo(plaque(trap(-0.222, -0.165, 0.008), 0.004, 0.003), M.PLASTIQUE, NOIR, F(0, 0, 0));
  afficheur(0, -0.18, 0.066, 0.016, 5); molette(-0.092, -0.1935, 0.0165); molette(0.092, -0.1935, 0.0165); touches(3, -0.07, -0.036, -0.18, 0.013); touches(3, 0.036, 0.07, -0.18, 0.013); touches(6, -0.07, 0.07, -0.2065, 0.013);
  // Rangée d'interrupteurs, puis cendrier à volet.
  touches(7, -0.104, 0.104, -0.239, 0.017);
  so.geo(plaque(trap(-0.318, -0.257, 0.012), 0.008, 0.005), M.PLASTIQUE, 0x202227, F(0, 0, 0)); so.geo(new THREE.BoxGeometry(0.07, 0.004, 0.004), M.ALU, 0x7d828b, F(0, -0.269, 0.007));

  // Console : elle descend de la façade, reste basse entre les sièges, bordée de deux flancs de mousse.
  const P = (x: number, v: number, z: number) => new THREE.Vector3(x, v, z).applyMatrix4(base), pied = P(0, bas, 0), yC = yPl + 0.25, zPl0 = zOeil - 0.43, zPl1 = zOeil - 0.2, zFinC = zOeil + 0.2, demiC = 0.082;
  const profilC: V2[] = [[pied.z - 0.1, yPl + 0.03], [zOeil + 0.32, yPl + 0.03], [zOeil + 0.32, yC - 0.03], [zFinC, yC - 0.014], [zPl0, yC - 0.004], [pied.z + 0.024, pied.y - 0.03], [pied.z - 0.02, pied.y + 0.02], [pied.z - 0.1, pied.y + 0.02]];
  so.geo(new THREE.ExtrudeGeometry(new THREE.Shape(profilC.map(([z, y]) => new THREE.Vector2(z, y))), { depth: demiC * 2, bevelEnabled: false }), M.PLASTIQUE, 0x141518, new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)).setPosition(demiC, 0, 0));
  for (const s of [-1, 1]) longeron(so, [P(s * (demiK(bas) - 0.004), bas + 0.03, -0.008), new THREE.Vector3(s * (demiC + 0.008), (pied.y + yC) / 2, (pied.z + zPl0) / 2), new THREE.Vector3(s * (demiC + 0.004), yC + 0.002, zPl0 + 0.03), new THREE.Vector3(s * (demiC + 0.003), yC, zPl1), new THREE.Vector3(s * (demiC + 0.002), yC - 0.008, zFinC + 0.08)], 0.02, 0.046, M.PLASTIQUE, BAS);
  // Platine de titane, soufflet plissé, levier court à pommeau de cuir et calotte satinée.
  const zL = (zPl0 + zPl1) / 2, plat = (x: number, z: number, dy = 0) => place(x, yC + dy, z, -PI / 2);
  so.geo(plaque(rect(0.148, zPl1 - zPl0), 0.012, 0.005), DECOR, TEINTE, plat(0, zL, -0.001)); so.geo(plaque(rect(0.098, 0.158), 0.016, 0.0015), M.PLASTIQUE, FOND, plat(0, zL - 0.018, 0.004));
  for (const [r0, r1, y, h] of [[0.036, 0.05, 0.02, 0.028], [0.026, 0.038, 0.045, 0.022], [0.0145, 0.027, 0.069, 0.026]]) so.geo(new THREE.CylinderGeometry(r0, r1, h, 12).scale(0.92, 1, 1.3), M.TISSU, CUIR, place(0, yC + y, zL - 0.018));
  for (const s of [-1, 1]) so.geo(new THREE.BoxGeometry(0.0018, 0.07, 0.0018), M.TISSU, FIL, place(s * 0.014, yC + 0.046, zL + 0.0215, -0.5, 0, s * 0.12));
  so.geo(new THREE.CylinderGeometry(0.0115, 0.0155, 0.022, 12), M.ALU, ALU, place(0, yC + 0.088, zL - 0.019)); so.geo(new THREE.SphereGeometry(0.0245, 12, 8).scale(0.96, 1.12, 1.05), M.TISSU, CUIR, place(0, yC + 0.121, zL - 0.02));
  so.geo(new THREE.CylinderGeometry(0.0155, 0.0195, 0.006, 16), M.ALU, 0xc6cad0, place(0, yC + 0.1445, zL - 0.0195, 0.12));
  { const G = place(0, yC + 0.1482, zL - 0.019, 0.12), t = (x: number, z: number, l: number, h: number) => so.geo(new THREE.PlaneGeometry(l, h).rotateX(-PI / 2), M.TISSU, 0x17181b, G.clone().multiply(place(x, 0, z))); for (const x of [-0.006, 0, 0.006]) t(x, 0, 0.0013, 0.014); t(0, 0, 0.0133, 0.0013); }
  // Lève-vitres de part et d'autre, touches de conduite derrière le levier.
  for (const s of [-1, 1]) for (const dz of [-0.05, 0.004]) { so.geo(new THREE.BoxGeometry(0.0175, 0.007, 0.036), M.PLASTIQUE, TOUCHE, place(s * 0.0615, yC + 0.0065, zL + dz, 0.1)); lu(o, new THREE.PlaneGeometry(0.007, 0.0022), PICTO, plat(s * 0.0615, zL + dz - 0.006, 0.0112), AMBRE); }
  for (let i = -1; i <= 1; i++) { so.geo(new THREE.BoxGeometry(0.032, 0.006, 0.022), M.PLASTIQUE, TOUCHE, place(i * 0.037, yC + 0.006, zPl1 - 0.018)); lu(o, new THREE.PlaneGeometry(0.011, 0.0024), PICTO, plat(i * 0.037, zPl1 - 0.018, 0.0096), AMBRE); }
  // Frein à main gainé sur son soufflet, vide-poches à côté.
  {
    const z0 = zPl1 + 0.03, z1 = zPl1 + 0.25; so.geo(plaque(rect(0.056, 0.23), 0.014, 0.0015), M.PLASTIQUE, FOND, plat(0.036, zPl1 + 0.13, 0)); so.geo(new THREE.CylinderGeometry(0.02, 0.033, 0.045, 8).scale(0.8, 1, 1.5), M.TISSU, CUIR, place(0.036, yC + 0.016, z1 - 0.045));
    const levier = new THREE.CatmullRomCurve3([new THREE.Vector3(0.036, yC + 0.012, z1 - 0.03), new THREE.Vector3(0.036, yC + 0.046, z1 - 0.09), new THREE.Vector3(0.036, yC + 0.062, z0 + 0.006)]); so.geo(new THREE.TubeGeometry(levier, 7, 0.0135, 8), M.TISSU, CUIR);
    so.geo(new THREE.SphereGeometry(0.0138, 8, 6), M.TISSU, CUIR, place(0.036, yC + 0.062, z0 + 0.006)); so.geo(new THREE.CylinderGeometry(0.0062, 0.0062, 0.014, 10).rotateX(PI / 2), M.ALU, 0xc6cad0, place(0.036, yC + 0.063, z0 - 0.012));
    so.geo(plaque(rect(0.056, 0.2), 0.01, 0.0015), M.TISSU, FOND, plat(-0.038, zPl1 + 0.12, 0)); so.geo(cadre(rect(0.062, 0.206), 0.012, 0.003, 0.003), M.ALU, 0x6d727b, plat(-0.038, zPl1 + 0.12, 0));
  }
  so.geo(galet(0.15, 0.055, 0.2, 0.02), M.TISSU, CUIR, place(0, yC + 0.022, zFinC + 0.13));
  // Colonne et commodos.
  so.geo(galet(0.12, 0.08, 0.13, 0.022), M.PLASTIQUE, NOIR, place(xC, yB - 0.092, zB + 0.05)); for (const s of [-1, 1]) { so.geo(new THREE.CylinderGeometry(0.006, 0.008, 0.13, 8).rotateZ(PI / 2), M.PLASTIQUE, 0x191b1f, place(xC + s * 0.112, yB - 0.092, zB + 0.05, 0, 0, s * 0.12)); so.geo(galet(0.036, 0.016, 0.013, 0.005), M.PLASTIQUE, TOUCHE, place(xC + s * 0.168, yB - 0.0855, zB + 0.05, 0, 0, s * 0.12)); }
  return Array.from({ length: nx + 1 }, (_, i) => pos.slice(i * np * 3, i * np * 3 + 3));
}

/** Volant épais gainé de cuir : coussin rond bombé, deux branches à touches, branche basse satinée fendue. Dans son plan, face à +z. */
export function volantIsar(o: Outils, vo: Soupe, R: number, sobre = false) {
  const { place } = o, jante = new THREE.TorusGeometry(R, 0.0178, 7, 28), q = jante.getAttribute("position");
  // Appuis de pouce au-dessus des branches.
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), a = Math.atan2(y, x), b = Math.max(0, 1 - Math.abs(Math.abs(a - PI / 2) - 1.13) / 0.3), e = 1 - (0.004 * b * b * (3 - 2 * b)) / Math.hypot(x, y); q.setXY(i, x * e, y * e); }
  jante.computeVertexNormals(); vo.geo(jante, M.TISSU, 0x131417);
  vo.geo(new THREE.TorusGeometry(R - 0.0156, 0.0011, 3, 28), M.TISSU, FIL, place(0, 0, 0.0082));
  for (const a of [0.24, PI - 0.24, -PI / 2 - 0.22, -PI / 2 + 0.22]) vo.geo(new THREE.TorusGeometry(0.0181, 0.0009, 3, 10).rotateY(PI / 2), M.TISSU, FOND, place(Math.cos(a) * R, Math.sin(a) * R, 0, 0, 0, a + PI / 2));
  // Coussin rond, joint et écusson uni.
  vo.geo(new THREE.CylinderGeometry(0.064, 0.07, 0.02, 24).rotateX(PI / 2), M.PLASTIQUE, 0x17181b, place(0, 0, 0.016)); vo.geo(new THREE.SphereGeometry(0.0625, 24, 4, 0, PI * 2, 0, PI / 2).rotateX(PI / 2).scale(1, 1, 0.24), M.PLASTIQUE, 0x1d1e22, place(0, 0, 0.0262));
  vo.geo(new THREE.CylinderGeometry(0.0165, 0.0172, 0.003, 14).rotateX(PI / 2), M.ALU, 0x9a9fa7, place(0, 0, 0.0408)); vo.geo(new THREE.CylinderGeometry(0.0138, 0.0138, 0.0036, 14).rotateX(PI / 2), M.PLASTIQUE, 0x14161a, place(0, 0, 0.0416));
  for (const s of [-1, 1]) {
    const f = (p: V2[]) => (s > 0 ? p : p.map(([x, y]) => [-x, y] as V2).reverse()), x1 = R - 0.008;
    vo.geo(plaque(f([[0.052, -0.036], [x1, -0.014], [x1, 0.026], [0.052, 0.022]]), 0.008, 0.013, 3), M.PLASTIQUE, 0x17181b, place(0, 0, 0.002));
    // Pavé de touches cerclé de satin ; aucune touche au volant avant la fin des années 90.
    if (!sobre) {
    const pave: V2[] = [[0.078, -0.0195], [x1 - 0.022, -0.0075], [x1 - 0.022, 0.0185], [0.078, 0.0165]]; vo.geo(plaque(f(pave), 0.006, 0.003), M.PLASTIQUE, 0x24262b, place(0, 0, 0.0145)); vo.geo(cadre(f(pave), 0.006, 0.0022, 0.0036), M.ALU, 0x868b94, place(0, 0, 0.0151));
    for (const [x, y] of [[0.0955, 0.0065], [0.0955, -0.0055], [0.1205, 0.008], [0.1205, -0.0025]]) vo.geo(new THREE.PlaneGeometry(0.0085, 0.0018), M.TISSU, 0xc3c9d1, place(s * x, y, 0.0181));
    }
    // Branche basse : deux lames satinées et leur jour.
    vo.geo(plaque(f([[0.0075, -R + 0.01], [0.03, -R + 0.013], [0.036, -0.05], [0.0095, -0.058]]), 0.004, 0.012), sobre ? M.PLASTIQUE : M.ALU, sobre ? 0x17181b : 0x777c85, place(0, 0, 0.004));
  }
  vo.geo(plaque([[-0.012, -R + 0.01], [0.012, -R + 0.01], [0.013, -0.056], [-0.013, -0.056]], 0.002, 0.006), M.PLASTIQUE, NOIR, place(0, 0, 0.003));
}

/** Contre-porte : bandeau de titane, accoudoir tendu d'une seule courbe avec sa poignée de tirage, bac et haut-parleurs. `x` : face intérieure du panneau. */
export function porteIsar(o: Outils, s: number, x: number, yPl: number, hP: number, z0: number, z1: number, zOeil: number, sobre = false) {
  const DECOR = sobre ? M.PLASTIQUE : M.ALU, TEINTE = sobre ? 0x202126 : TITANE;
  const { so, place, galet } = o, l = z1 - z0, zc = (z0 + z1) / 2, f = (e: number) => s * (x - e), y = (k: number) => yPl + 0.02 + hP * k, zH = Math.max(z0 + 0.2, zOeil - 0.34);
  so.geo(galet(0.026, hP * 0.2, l * 0.98, 0.01), M.PLASTIQUE, MOUSSE, place(f(0.022), y(0.89), zc));
  so.geo(new THREE.BoxGeometry(0.012, 0.028, l * 0.84), DECOR, TEINTE, place(f(0.027), y(0.735), zc)); so.geo(new THREE.BoxGeometry(0.004, 0.0022, l * 0.84), M.PLASTIQUE, FOND, place(f(0.0325), y(0.735) - 0.0165, zc));
  // Palette d'ouverture dans sa cuvette.
  so.geo(new THREE.BoxGeometry(0.012, 0.04, 0.125), M.PLASTIQUE, FOND, place(f(0.029), y(0.735) + 0.001, zH)); so.geo(galet(0.013, 0.017, 0.096, 0.005), M.ALU, 0xc6cad0, place(f(0.0395), y(0.735) + 0.004, zH + 0.006));
  // Panneau de cuir, accoudoir et tirette courbe.
  so.geo(galet(0.018, hP * 0.2, l * 0.8, 0.007), M.TISSU, 0x1e2024, place(f(0.024), y(0.585), zc + l * 0.05));
  const c = new THREE.CatmullRomCurve3([[0.03, 0.69, 0.03], [0.058, 0.62, 0.1], [0.066, 0.52, 0.22], [0.062, 0.49, 0.4], [0.034, 0.48, 0.58]].map(([e, k, dz]) => new THREE.Vector3(f(e), y(k), Math.min(z1 - 0.03, zH + dz)))); so.geo(new THREE.TubeGeometry(c, 9, 0.021, 6), M.TISSU, CUIR);
  so.geo(new THREE.BoxGeometry(0.0018, 0.0018, 0.3), M.TISSU, FIL, place(f(0.0635), y(0.5) + 0.0212, zH + 0.33));
  // Bac et haut-parleurs cerclés.
  so.geo(galet(0.052, hP * 0.2, l * 0.6, 0.014), M.PLASTIQUE, NOIR, place(f(0.034), y(0.14), zc + l * 0.02));
  for (const [z, k, r] of [[z0 + 0.15, 0.34, 0.07]]) { so.geo(new THREE.CylinderGeometry(r, r + 0.004, 0.008, 16).rotateZ(PI / 2), M.PLASTIQUE, 0x0e0f11, place(f(0.0275), y(k), z)); so.geo(new THREE.RingGeometry(r * 0.94, r + 0.003, 16).rotateY(-s * PI / 2), M.ALU, 0x6d727b, place(f(0.0325), y(k), z)); }
}
