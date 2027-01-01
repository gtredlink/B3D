// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Poste de conduite de la compacte de septième génération, d'après photo : façade centrale tournée vers le conducteur et prise entre deux longerons
 * qui descendent jusqu'à la console, grands aérateurs cerclés, deux compteurs en fûts et afficheur, bandeau laqué à filet chromé côté passager.
 * Trois habillages : `sage` (tissu uni, volant rond), `sport` (rouge, écossais, volant à méplat), `x` (bleu, sièges enveloppants).
 * Appelé par autoHabitacle.ts quand la fiche d'intérieur porte `poste: "tarn"`.
 */
import * as THREE from "three";
import { M, type Soupe } from "./autoCoque.ts";
import { lu, type Outils } from "./habitaclePiste.ts";

export interface StyleTarn {
  finition: "sage" | "sport" | "x";
  /** Boîte à double embrayage : sélecteur, palettes. */
  double: boolean;
  /** Surpiqûres et liserés ; null sur les versions sages. */
  accent: number | null;
  ambiance: number;
  tissu: number; bourrelets: number;
  carreaux?: { base: number; rouge: number; clair: number };
}
export interface CotesTarn { zAv: number; zB: number; yB: number; yPl: number; zOeil: number; demiPlanche: number; xC: number; yCad: number; zCad: number; nx: number }

const MOUSSE = 0x15161a, BAS = 0x1a1c20, NOIR = 0x0d0e10, LAQUE = 0x08090b, FOND = 0x050506, CHROME = 0xd3d7dd, ALU = 0xa9adb4, SATIN = 0x6a6f77, LAME = 0x2b2e34, BLANC = 0xe8edf4, PICTO = 0x9aa2ad;
const PI = Math.PI;
type V2 = [number, number];

/** Contour fermé aux coins arrondis. */
function contour(pts: V2[], r: number, C: typeof THREE.Shape | typeof THREE.Path = THREE.Shape): THREE.Shape {
  const s = new C() as THREE.Shape, n = pts.length, v = pts.map(([x, y]) => new THREE.Vector2(x, y));
  for (let i = 0; i < n; i++) {
    const p = v[i], a = v[(i + n - 1) % n], b = v[(i + 1) % n], ra = Math.min(r, p.distanceTo(a) * 0.45), rb = Math.min(r, p.distanceTo(b) * 0.45);
    const e = p.clone().add(a.clone().sub(p).setLength(ra)), q = p.clone().add(b.clone().sub(p).setLength(rb));
    if (i) s.lineTo(e.x, e.y); else s.moveTo(e.x, e.y);
    s.quadraticCurveTo(p.x, p.y, q.x, q.y);
  }
  s.closePath(); return s;
}
/** Le contour resserré de `e` vers son centre. */
const serrer = (pts: V2[], e: number): V2[] => { const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length; return pts.map(([x, y]) => [x - Math.sign(x - cx) * Math.min(e, Math.abs(x - cx)), y - Math.sign(y - cy) * Math.min(e, Math.abs(y - cy))]); };
export const plaque = (pts: V2[], r: number, ep: number, seg = 2) => new THREE.ExtrudeGeometry(contour(pts, r), { depth: ep, bevelEnabled: false, curveSegments: seg });
/** Cadre : le contour percé de lui-même, resserré de `e`. */
export const cadre = (pts: V2[], r: number, e: number, ep: number, seg = 2) => { const s = contour(pts, r); s.holes.push(contour(serrer(pts, e).reverse(), Math.max(0.001, r - e), THREE.Path)); return new THREE.ExtrudeGeometry(s, { depth: ep, bevelEnabled: false, curveSegments: seg }); };
export const rect = (l: number, h: number): V2[] => [[-l / 2, -h / 2], [l / 2, -h / 2], [l / 2, h / 2], [-l / 2, h / 2]];

/** Barre à section rectangulaire tendue le long d'une ligne ; `l` en x, `h` perpendiculaire à la ligne, vers le conducteur. */
export function longeron(so: Soupe, pts: THREE.Vector3[], l: number, h: number, mat: number, teinte: number) {
  const courbe = new THREE.CatmullRomCurve3(pts, false, "centripetal"), n = 9, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const p = courbe.getPoint(i / n), t = courbe.getTangent(i / n), m = Math.hypot(t.y, t.z) || 1, ny = t.z / m, nz = -t.y / m;
    for (const [dx, k] of [[-0.5, -1], [-0.5, 0.7], [-0.25, 1], [0.25, 1], [0.5, 0.7], [0.5, -1]]) pos.push(p.x + dx * l, p.y + ny * k * h * 0.5, p.z + nz * k * h * 0.5);
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) { const a = i * 6 + k, b = a + 6; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); so.geo(g, mat, teinte);
}

/** Grand aérateur : cerclage, fond noir, trois lames, curseur et molette. `m` : centre de la bouche, face au conducteur. */
export function bouche(o: Outils, m: THREE.Matrix4, pts: V2[], cerclage = CHROME) {
  const { so, place } = o, q = (x: number, y: number, z: number, rx = 0) => m.clone().multiply(place(x, y, z, rx));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), l = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys), cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  so.geo(new THREE.ShapeGeometry(contour(serrer(pts, 0.002), 0.008), 3), M.PLASTIQUE, FOND, q(0, 0, 0.0005));
  so.geo(cadre(pts, 0.01, 0.0045, 0.009, 1), cerclage === CHROME ? M.CHROME : M.PLASTIQUE, cerclage, q(0, 0, 0));
  for (const k of [-0.26, 0, 0.26]) so.geo(new THREE.BoxGeometry(l * (0.86 - Math.abs(k) * 0.12), 0.0026, 0.011), M.PLASTIQUE, LAME, q(cx, cy + k * h, 0.004, 0.3));
  so.geo(new THREE.BoxGeometry(0.026, 0.0052, 0.006), M.ALU, ALU, q(cx, cy, 0.0105));
}

/** Casquette du combiné : une vague qui sort du dessus de planche, culmine au bord et retombe de chaque côté. */
export function casquetteTarn(o: Outils, x: number, y: number, z: number, yB: number, zAv: number, { D, L, H } = { D: 0.176, L: 0.197, H: 0.084 }) {
  const { so, place } = o, n = 16, BAS = -0.075, pos: number[] = [], idx: number[] = [], sol = yB + 0.01 - y, zf = z + 0.024, long = Math.min(1, (zf - zAv - 0.05) / 0.26);
  /** Bord extérieur : cloche aux pieds évasés, prolongée sous l'arête de la planche. */
  const cloche: V2[] = [[-L, BAS], ...Array.from({ length: n + 1 }, (_, i): V2 => { const u = (i / n) * 2 - 1; return [u * L, sol + (H - sol) * (1 - Math.abs(u) ** 3.4) ** 0.9]; }), [L, BAS]], np = cloche.length;
  const ouverture = (l: number, h: number) => Array.from({ length: n + 1 }, (_, i) => { const a = PI * (1 - i / n), cs = Math.cos(a); return new THREE.Vector2(Math.sign(cs) * Math.abs(cs) ** 0.62 * l, BAS + (h - BAS) * Math.sin(a) ** 0.62); });
  [[0, 0], [0.05, 0.05], [0.11, 0.24], [0.18, 0.6], [0.26, 1.06]].forEach(([r, t]) => { const zz = zf - r * long; cloche.forEach(([px, py], i) => { const x1 = x + px * (1 + t * 0.12), y1 = i && i < np - 1 ? py + (sol - py) * t - 0.012 * t : py; pos.push(x1, Math.min(y + y1, o.plafond(zz, Math.abs(x1)) - 0.03), zz); }); });
  for (let j = 0; j < 4; j++) for (let i = 0; i < np - 1; i++) { const a = j * np + i, b = a + np; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const nappe = (p: number[], k: number[], mat: number, teinte: number) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(k); g.computeVertexNormals(); so.geo(g, mat, teinte); };
  nappe(pos, idx, M.PLASTIQUE, MOUSSE);
  // Lèvre, paroi intérieure et fond noir.
  const dedans = ouverture(D - 0.004, H - 0.012), q: number[] = [], k: number[] = [];
  so.geo(new THREE.ShapeGeometry(new THREE.Shape([...cloche.map(([a, b]) => new THREE.Vector2(a, b)), ...dedans.slice().reverse()])), M.PLASTIQUE, 0x202126, place(x, y, zf + 0.0004));
  for (const zz of [zf, z - 0.014]) for (const v of dedans) q.push(x + v.x, y + v.y, zz);
  for (let i = 0; i < n; i++) { const a = i, b = i + n + 1; k.push(a, b, a + 1, b, b + 1, a + 1); }
  nappe(q, k, M.PLASTIQUE, NOIR);
  so.geo(new THREE.ShapeGeometry(new THREE.Shape(ouverture(D - 0.002, H - 0.01))), M.PLASTIQUE, 0x0a0b0d, place(x, y, z - 0.012));
}

/** Planche, façade centrale, console et combiné. `cadran` pose un compteur vivant. */
export function plancheTarn(o: Outils, d: CotesTarn, st: StyleTarn, cadran: (dx: number, r: number, tours: boolean) => void): number[][] {
  const { so, place, galet } = o, { zAv, zB, yB, yPl, zOeil, xC, nx } = d, accent = st.accent;
  const li = d.demiPlanche * 2 - 0.02, creux = (x: number) => { const u = x / (li * 0.5); return 0.045 * u * u + (x > 0.1 ? 0.012 * Math.min(1, (x - 0.1) / 0.1) : 0); };
  const profil: V2[] = [[zAv, 0.02], [(zAv + zB) / 2, 0.036], [zB - 0.1, 0.034], [zB - 0.056, 0.018], [zB - 0.04, -0.004], [zB - 0.014, -0.08], [zB - 0.012, -0.12], [zB - 0.034, -0.132], [zB - 0.04, -0.235], [zB - 0.13, -0.31]];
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
  /** Recul de la façade à la cote v sous l'arête de la planche. */
  const zF = (x: number, v: number) => { let z = profil[np - 1][0]; for (let k = 3; k < np - 1; k++) { const [z0, y0] = profil[k], [z1, y1] = profil[k + 1]; if (v <= y0 && v >= y1) { z = z0 + ((z1 - z0) * (y0 - v)) / (y0 - y1 || 1); break; } } return z - creux(x); };
  const bord = Math.min(li / 2, o.demiInt(zB, yB - 0.06, 0.1)) - 0.012;

  // Aérateurs de rive : trapèzes inclinés avec la planche, plus hauts vers la porte.
  for (const s of [-1, 1]) {
    const x = s * (bord - 0.062), pts: V2[] = s < 0 ? [[-0.054, -0.032], [0.05, -0.032], [0.05, 0.026], [-0.044, 0.032]] : [[-0.05, -0.032], [0.054, -0.032], [0.044, 0.032], [-0.05, 0.026]];
    bouche(o, place(x, yB - 0.04, zF(x, -0.04) + 0.006, -0.27, -s * 0.1), pts);
  }
  // Bandeau laqué côté passager et son filet chromé ; court retour côté porte du conducteur.
  const bande = (x0: number, x1: number, v0: number, v1: number, saillie: number, mat: number, teinte: number, dest = so) => {
    const n = 8, p: number[] = [], pt = (i: number, k: number) => { const x = x0 + ((x1 - x0) * i) / n; p.push(x, yB + (k < 2 ? v1 : v0), zF(x, (v0 + v1) / 2) + (k === 1 || k === 2 ? saillie : -0.012)); };
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) pt(i + a, k + b);
    const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); b.computeVertexNormals(); dest.geo(b, mat, teinte);
  };
  const xP0 = 0.185, xP1 = bord - 0.004;
  bande(xP0, xP1, -0.112, -0.086, 0.006, st.finition === "sage" ? M.ALU : M.LAQUE, st.finition === "sage" ? 0x3a3d43 : LAQUE);
  bande(xP0, xP1, -0.1165, -0.1125, 0.0085, M.CHROME, CHROME);
  if (st.finition !== "sage") bande(xP0, xP1, -0.1195, -0.1172, 0.007, 0, st.ambiance, o.lum);
  // Boîte à gants : joints, poignée en creux.
  {
    const x0 = 0.2, x1 = bord - 0.07, xm = (x0 + x1) / 2;
    for (const [x, l, v, h] of [[xm, x1 - x0, -0.142, 0.0022], [xm, x1 - x0, -0.232, 0.0022], [x0, 0.0022, -0.187, 0.09], [x1, 0.0022, -0.187, 0.09]]) so.geo(new THREE.BoxGeometry(l, h, 0.002), M.PLASTIQUE, FOND, place(x, yB + v, zF(x, v) + 0.001, h > 0.05 ? 0.06 : 0));
    so.geo(plaque(rect(0.088, 0.024), 0.007, 0.003), M.PLASTIQUE, FOND, place(xm - 0.02, yB - 0.165, zF(xm, -0.165))); so.geo(plaque(rect(0.05, 0.013), 0.005, 0.004), M.PLASTIQUE, 0x34373e, place(xm - 0.034, yB - 0.166, zF(xm, -0.166) + 0.002));
  }
  // Commande d'éclairage à gauche du volant.
  {
    const x = -(bord - 0.062), y = yB - 0.112, z = zF(x, -0.112) + 0.004;
    so.geo(plaque(rect(0.098, 0.05), 0.012, 0.005), M.LAQUE, LAQUE, place(x, y, z)); so.geo(new THREE.CylinderGeometry(0.019, 0.02, 0.012, 12).rotateX(PI / 2), M.PLASTIQUE, NOIR, place(x + 0.004, y, z + 0.01)); so.geo(new THREE.RingGeometry(0.0165, 0.019, 14), M.CHROME, CHROME, place(x + 0.004, y, z + 0.0163));
    lu(o, new THREE.PlaneGeometry(0.003, 0.013), BLANC, place(x + 0.004, y + 0.007, z + 0.0165)); for (const dy of [-0.012, 0.012]) lu(o, new THREE.PlaneGeometry(0.008, 0.003), PICTO, place(x - 0.035, y + dy, z + 0.0056));
  }

  // Combiné : visière longue qui fuit vers la façade, deux fûts chromés, afficheur couleur au milieu.
  casquetteTarn(o, xC, d.yCad, d.zCad, yB, zAv);
  const r = 0.053, e = 0.086, { yCad, zCad } = d;
  cadran(-e, r, true); cadran(e, r, false);
  for (const s of [-1, 1]) {
    so.geo(new THREE.CylinderGeometry(r + 0.013, r + 0.004, 0.022, 20, 1, true).rotateX(PI / 2), M.PLASTIQUE, NOIR, place(xC + s * e, yCad, zCad + 0.001)); so.geo(new THREE.RingGeometry(r + 0.001, r + 0.0062, 24), M.CHROME, 0xe2e6ea, place(xC + s * e, yCad, zCad + 0.006));
    // Jauge logée au pied du compteur : température à gauche, carburant à droite.
    for (let k = 0; k < 7; k++) { const a = -PI / 2 + (k - 3) * 0.17; lu(o, new THREE.PlaneGeometry(k % 3 ? 0.003 : 0.0055, 0.0011), (s < 0 && k === 6) || (s > 0 && k === 0) ? 0xff4030 : BLANC, place(xC + s * e + Math.cos(a) * r * 0.82, yCad + Math.sin(a) * r * 0.82, zCad + 0.002, 0, 0, a)); }
    { const a = -PI / 2 + s * 0.1; lu(o, new THREE.PlaneGeometry(0.014, 0.0016), 0xff5a2c, place(xC + s * e + Math.cos(a) * r * 0.68, yCad + Math.sin(a) * r * 0.68, zCad + 0.0024, 0, 0, a)); }
  }
  {
    const p = (dx: number, dy: number, l: number, h: number, jour: number, nuit = jour, k = 0) => lu(o, new THREE.PlaneGeometry(l, h), jour, place(xC + dx, yCad + dy, zCad + 0.0012 + k * 0.0006), nuit);
    so.geo(plaque(rect(0.05, 0.078), 0.004, 0.002), M.LAQUE, FOND, place(xC, yCad, zCad - 0.002)); p(0, 0, 0.044, 0.07, 0x0d1420, 0x0f1c30);
    // La voiture vue de dessus, l'heure, l'autonomie.
    p(0, 0.026, 0.022, 0.0032, BLANC, BLANC, 1); p(0, 0.0195, 0.036, 0.0008, PICTO, PICTO, 1);
    p(0, 0.002, 0.013, 0.025, 0xb9c2cc, 0x9fb0c4, 1); p(0, 0.005, 0.0095, 0.006, 0x1c2734, 0x1c2734, 2); p(0, -0.0065, 0.0095, 0.004, 0x1c2734, 0x1c2734, 2);
    p(0, -0.0165, 0.036, 0.0008, PICTO, PICTO, 1); p(-0.007, -0.0225, 0.02, 0.003, BLANC, BLANC, 1); p(0.013, -0.0225, 0.008, 0.003, st.finition === "x" ? 0x5a93ff : 0xffb347, undefined, 1); p(0, -0.0292, 0.026, 0.0022, PICTO, PICTO, 1);
  }

  // Façade centrale : un seul panneau trapézoïdal tourné vers le conducteur.
  const xK = 0.018, base = place(xK, yB, zB + 0.014, -0.13, -0.12), F = (x: number, v: number, z = 0, rx = 0, rz = 0) => base.clone().multiply(place(x, v, z, rx, 0, rz));
  const demiK = (v: number) => 0.151 + Math.min(0, v + 0.05) * 0.13, bas = -0.335;
  const trap = (v0: number, v1: number, m: number): V2[] => [[-demiK(v0) + m, v0], [demiK(v0) - m, v0], [demiK(v1) - m, v1], [-demiK(v1) + m, v1]];
  so.geo(plaque(trap(bas, 0.018, 0.004), 0.012, 0.09), M.PLASTIQUE, NOIR, F(0, 0, -0.09));
  so.geo(new THREE.ShapeGeometry(contour(trap(-0.236, 0.013, 0.014), 0.012), 3), M.LAQUE, LAQUE, F(0, 0, 0.004));
  // Deux aérateurs jointifs et la touche de détresse au milieu.
  so.geo(cadre(trap(-0.066, 0.01, 0.0165), 0.012, 0.0028, 0.007), M.CHROME, CHROME, F(0, 0, 0.003));
  for (const s of [-1, 1]) { const a = 0.021, b = demiK(-0.03) - 0.023, pts: V2[] = [[a, -0.059], [b - 0.004, -0.059], [b, 0.003], [a, 0.003]]; bouche(o, F(0, 0, 0.0042), s > 0 ? pts : pts.map(([x, y]) => [-x, y] as V2).reverse()); lu(o, new THREE.PlaneGeometry(0.02, 0.0016), PICTO, F(s * 0.078, -0.0705, 0.0046)); }
  so.geo(plaque(rect(0.03, 0.05), 0.005, 0.006), M.PLASTIQUE, NOIR, F(0, -0.028, 0.0035));
  { const t = new THREE.Shape([[-0.0095, -0.007], [0.0095, -0.007], [0, 0.0095]].map(([x, y]) => new THREE.Vector2(x, y))); t.holes.push(new THREE.Path([[-0.0056, -0.0046], [0, 0.0052], [0.0056, -0.0046]].map(([x, y]) => new THREE.Vector2(x, y)))); lu(o, new THREE.ShapeGeometry(t), 0xe8303a, F(0, -0.036, 0.0102)); lu(o, new THREE.PlaneGeometry(0.014, 0.0022), PICTO, F(0, -0.013, 0.0102)); }
  // Écran tactile : verre affleurant, colonnes de touches, deux molettes en bas.
  {
    const vE = -0.153, hE = 0.146, lv = demiK(vE) - 0.017;
    so.geo(cadre(trap(vE - hE / 2, vE + hE / 2, 0.0165), 0.01, 0.0022, 0.0055), M.ALU, SATIN, F(0, 0, 0.0035));
    so.geo(plaque(rect(0.186, 0.13), 0.006, 0.003), M.LAQUE, 0x030406, F(0, vE + 0.001, 0.004));
    const p = (x: number, y: number, l: number, h: number, jour: number, nuit = jour, k = 0, rz = 0) => lu(o, new THREE.PlaneGeometry(l, h), jour, F(x, vE + y, 0.0076 + k * 0.0006, 0, rz), nuit);
    p(0, 0.001, 0.172, 0.112, 0x101a26, 0x101d30);
    // Carte sombre : routes claires, itinéraire bleu, position ; bandeau d'état et raccourcis.
    for (const [x, y, l, h, a] of [[-0.012, 0.012, 0.145, 0.0022, 0.16], [0.01, -0.014, 0.15, 0.0022, -0.1], [-0.042, 0, 0.082, 0.0022, 1.42], [0.046, 0, 0.082, 0.0022, 1.72]]) p(x, y, l, h, 0x4d5f73, 0x46596e, 1, a);
    p(-0.0405, -0.012, 0.045, 0.0036, 0x3a86ff, 0x4f94ff, 2, 1.42); p(0.0, 0.0145, 0.082, 0.0036, 0x3a86ff, 0x4f94ff, 2, 0.16);
    lu(o, new THREE.CircleGeometry(0.0052, 12), BLANC, F(-0.043, vE - 0.03, 0.0096)); p(0, 0.05, 0.172, 0.012, 0x1b2838, 0x1a2a40, 2); p(-0.064, 0.05, 0.026, 0.003, BLANC, BLANC, 3); p(0.066, 0.05, 0.018, 0.003, PICTO, PICTO, 3);
    p(0, -0.047, 0.172, 0.0145, 0x1b2838, 0x1a2a40, 2); for (let i = 0; i < 4; i++) p((i - 1.5) * 0.038, -0.047, 0.01, 0.0055, i === 1 ? 0x5fb0ff : PICTO, undefined, 3);
    for (const s of [-1, 1]) {
      const x = s * (0.093 + (lv - 0.093) / 2 + 0.001);
      for (let i = 0; i < 4; i++) { so.geo(new THREE.BoxGeometry(0.019, 0.0125, 0.004), M.PLASTIQUE, 0x17191d, F(x, vE + 0.052 - i * 0.0185, 0.0045)); lu(o, new THREE.PlaneGeometry(0.01, 0.0018), PICTO, F(x, vE + 0.052 - i * 0.0185, 0.0068)); }
      so.geo(new THREE.CylinderGeometry(0.0105, 0.0112, 0.013, 10).rotateX(PI / 2), M.PLASTIQUE, NOIR, F(x, vE - 0.047, 0.009)); so.geo(new THREE.RingGeometry(0.0085, 0.0106, 12), M.CHROME, CHROME, F(x, vE - 0.047, 0.0158)); lu(o, new THREE.CircleGeometry(0.0026, 8), s < 0 ? 0xff5a4a : PICTO, F(x, vE - 0.047, 0.0158));
    }
  }
  // Rangée de touches puis climatisation à trois molettes.
  {
    so.geo(plaque(trap(-0.262, -0.24, 0.016), 0.004, 0.003), M.LAQUE, LAQUE, F(0, 0, 0)); for (let i = 0; i < 7; i++) lu(o, new THREE.PlaneGeometry(0.011, 0.0022), i === 6 ? 0xffb347 : PICTO, F((i - 3) * 0.0295, -0.251, 0.0034));
    so.geo(cadre(trap(-0.33, -0.266, 0.017), 0.01, 0.002, 0.004), M.CHROME, CHROME, F(0, 0, 0)); so.geo(plaque(trap(-0.328, -0.268, 0.019), 0.008, 0.002), M.PLASTIQUE, 0x15161a, F(0, 0, 0));
    for (const i of [-1, 0, 1]) {
      const x = i * 0.071, v = -0.298;
      so.geo(new THREE.CylinderGeometry(0.0195, 0.021, 0.017, 12).rotateX(PI / 2), M.PLASTIQUE, NOIR, F(x, v, 0.009)); so.geo(new THREE.RingGeometry(0.0165, 0.0198, 16), M.CHROME, CHROME, F(x, v, 0.0179)); so.geo(new THREE.CircleGeometry(0.014, 12), M.PLASTIQUE, 0x1f2126, F(x, v, 0.0178));
      lu(o, new THREE.PlaneGeometry(0.0022, 0.008), BLANC, F(x + (i ? -i * 0.004 : 0.005), v + 0.012, 0.0186));
      if (i) for (const [t0, c] of [[PI * 0.55, 0x3a86ff], [PI * 0.1, 0xff4838]] as const) lu(o, new THREE.RingGeometry(0.0232, 0.0246, 8, 1, t0, PI * 0.35), c, F(x, v, 0.0032));
      else for (let k = 0; k < 7; k++) { const a = PI * (0.12 + k * 0.127); lu(o, new THREE.PlaneGeometry(0.0022 + k * 0.0003, 0.0014), PICTO, F(x + Math.cos(a) * 0.0238, v + Math.sin(a) * 0.0238, 0.0032, 0, a)); }
    }
    for (const s of [-1, 1]) for (const dv of [-0.006, 0.0085]) { so.geo(new THREE.BoxGeometry(0.017, 0.0105, 0.004), M.PLASTIQUE, 0x22252a, F(s * 0.0355, -0.307 + dv, 0.004)); lu(o, new THREE.PlaneGeometry(0.008, 0.0016), PICTO, F(s * 0.0355, -0.307 + dv, 0.0063)); }
  }

  // Console : elle prolonge la façade entre deux longerons, descend en pente douce et reste basse entre les sièges.
  const P = (x: number, v: number, z: number) => new THREE.Vector3(x, v, z).applyMatrix4(base), pied = P(0, bas, 0), yC = yPl + 0.268, zPl0 = zOeil - 0.42, zPl1 = zOeil - 0.185, zFinC = zOeil + 0.01, demiC = 0.084;
  const nappe = (lx: number, prof: V2[], mat: number, teinte: number) => { const s = new THREE.Shape(prof.map(([z, y]) => new THREE.Vector2(z, y))); so.geo(new THREE.ExtrudeGeometry(s, { depth: lx, bevelEnabled: false }), mat, teinte, new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)).setPosition(lx / 2, 0, 0)); };
  nappe(demiC * 2, [[pied.z - 0.1, yPl + 0.03], [zOeil + 0.36, yPl + 0.03], [zOeil + 0.36, yC - 0.02], [zFinC, yC - 0.012], [zPl0, yC - 0.004], [pied.z + 0.03, pied.y - 0.075], [pied.z - 0.02, pied.y + 0.02], [pied.z - 0.1, pied.y + 0.02]], M.PLASTIQUE, NOIR);
  for (const s of [-1, 1]) {
    const L = [P(s * (demiK(0) + 0.004), 0.012, -0.012), P(s * (demiK(-0.12) + 0.004), -0.12, -0.004), P(s * (demiK(-0.25) + 0.004), -0.25, -0.002), P(s * (demiK(bas) + 0.002), bas, 0.004)];
    L.push(new THREE.Vector3(xK * 0.4 + s * (demiC + 0.012), (pied.y + yC) / 2 - 0.004, (pied.z + zPl0) / 2 - 0.012), new THREE.Vector3(s * (demiC + 0.008), yC + 0.006, zPl0 + 0.02), new THREE.Vector3(s * (demiC + 0.007), yC + 0.004, zPl1), new THREE.Vector3(s * (demiC + 0.006), yC + 0.001, zFinC + 0.04));
    longeron(so, L, 0.022, 0.05, M.PLASTIQUE, 0x2a2c31);
  }
  // Vide-poches sous la climatisation : casquette, creux sombre à fond de caoutchouc, rebord satiné.
  {
    const a = new THREE.Vector2(pied.z + 0.006, pied.y - 0.01), b = new THREE.Vector2(zPl0 - 0.006, yC + 0.003), l = a.distanceTo(b), R = place(xK * 0.5, (a.y + b.y) / 2 + 0.002, (a.x + b.x) / 2 + 0.002, -Math.atan2(b.x - a.x, a.y - b.y)), r = (y: number, z: number) => R.clone().multiply(place(0, y, z));
    so.geo(plaque(rect(0.17, l), 0.01, 0.003), M.LAQUE, LAQUE, r(0, 0)); so.geo(plaque(rect(0.14, l * 0.62), 0.014, 0.001), M.TISSU, FOND, r(-l * 0.06, 0.003)); so.geo(cadre(rect(0.146, l * 0.66), 0.016, 0.003, 0.003), M.ALU, SATIN, r(-l * 0.06, 0.003)); so.geo(galet(0.15, 0.012, 0.016, 0.004), M.PLASTIQUE, NOIR, r(l * 0.33, 0.008));
    for (const s of [-1, 1]) lu(o, new THREE.PlaneGeometry(0.012, 0.008), PICTO, R.clone().multiply(place(s * 0.03, -l * 0.02, 0.0046)), 0x46596e);
  }
  // Platine du levier : cadre satiné, deux rangées de touches, démarreur.
  const zL = (zPl0 + zPl1) / 2, plat = (x: number, z: number, dy = 0) => place(x, yC + dy, z, -PI / 2);
  so.geo(plaque(rect(0.158, zPl1 - zPl0), 0.012, 0.004), M.LAQUE, st.finition === "sage" ? 0x16181c : LAQUE, plat(0, zL, -0.001));
  so.geo(cadre(rect(0.148, zPl1 - zPl0 - 0.012), 0.014, 0.0045, 0.005), M.CHROME, 0xc6cad0, plat(0, zL, 0.001));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = zL - 0.042 + i * 0.03; so.geo(new THREE.BoxGeometry(0.0165, 0.004, 0.024), M.PLASTIQUE, 0x1b1d21, place(s * 0.0595, yC + 0.0045, z)); lu(o, new THREE.PlaneGeometry(0.008, 0.002), i === 0 && s > 0 ? 0xffb347 : PICTO, plat(s * 0.0595, z, 0.0072)); }
  so.geo(new THREE.CylinderGeometry(0.0125, 0.0135, 0.007, 18), M.CHROME, 0xe4e7ea, place(-0.058, yC + 0.006, zPl0 + 0.022)); so.geo(new THREE.CylinderGeometry(0.0098, 0.0098, 0.0076, 16), M.ALU, 0xcfd3d8, place(-0.058, yC + 0.0066, zPl0 + 0.022));
  const cuir = 0x17181b, fil = accent ?? 0x3a3d43;
  if (st.double) {
    // Sélecteur : soufflet de cuir, col satiné, poignée haute à gâchette.
    so.geo(plaque(rect(0.088, 0.148), 0.012, 0.004), M.PLASTIQUE, FOND, plat(0, zL + 0.004, 0.002)); so.geo(new THREE.CylinderGeometry(0.021, 0.05, 0.062, 4, 2).rotateY(PI / 4).scale(1, 1, 1.35), M.TISSU, cuir, place(0, yC + 0.034, zL + 0.004));
    for (const s of [-1, 1]) so.geo(new THREE.BoxGeometry(0.0022, 0.068, 0.0022), M.TISSU, fil, place(s * 0.025, yC + 0.036, zL + 0.0385, -0.38, 0, s * 0.3));
    so.geo(new THREE.CylinderGeometry(0.0145, 0.0185, 0.022, 14), M.ALU, 0x7a7f87, place(0, yC + 0.074, zL + 0.004)); so.geo(galet(0.038, 0.068, 0.05, 0.015), M.TISSU, cuir, place(0, yC + 0.115, zL + 0.002, -0.14)); so.geo(plaque(rect(0.026, 0.05), 0.008, 0.003), M.ALU, 0xaeb3ba, place(0, yC + 0.117, zL + 0.0265, -0.14));
    so.geo(galet(0.04, 0.012, 0.054, 0.005), M.LAQUE, LAQUE, place(0, yC + 0.15, zL - 0.003, -0.14)); so.geo(new THREE.BoxGeometry(0.006, 0.022, 0.012), M.ALU, ALU, place(-0.021, yC + 0.128, zL - 0.012, -0.14));
    for (let i = 0; i < 4; i++) lu(o, new THREE.PlaneGeometry(0.0045, 0.0045), i === 2 ? 0xff5a4a : PICTO, plat(-0.036, zL - 0.034 + i * 0.022, 0.0068));
  } else {
    // Boîte manuelle : grand soufflet souple, bague satinée, pommeau à grille gravée.
    so.geo(plaque(rect(0.092, 0.152), 0.014, 0.004), M.PLASTIQUE, FOND, plat(0, zL + 0.004, 0.002));
    so.geo(new THREE.CylinderGeometry(0.019, 0.034, 0.05, 10), M.TISSU, cuir, place(0, yC + 0.058, zL)); so.geo(new THREE.CylinderGeometry(0.034, 0.05, 0.034, 10).scale(0.9, 1, 1.3), M.TISSU, cuir, place(0, yC + 0.018, zL + 0.004)); so.geo(new THREE.TorusGeometry(0.035, 0.004, 4, 12).rotateX(PI / 2), M.TISSU, 0x1f2024, place(0, yC + 0.035, zL + 0.002));
    if (accent !== null) for (const s of [-1, 1]) so.geo(new THREE.BoxGeometry(0.0022, 0.05, 0.0022), M.TISSU, fil, place(s * 0.012, yC + 0.058, zL + 0.0255, -0.29, 0, s * 0.12));
    so.geo(new THREE.CylinderGeometry(0.013, 0.017, 0.024, 14), M.ALU, 0x9da2a9, place(0, yC + 0.094, zL)); so.geo(new THREE.SphereGeometry(0.0255, 10, 6).scale(1, 0.92, 1.04), st.finition === "sage" ? M.PLASTIQUE : M.TISSU, NOIR, place(0, yC + 0.125, zL));
    so.geo(new THREE.CylinderGeometry(0.0195, 0.0225, 0.007, 14), M.CHROME, CHROME, place(0, yC + 0.1435, zL + 0.001, 0.12)); so.geo(new THREE.CylinderGeometry(0.0168, 0.0168, 0.0078, 14), M.LAQUE, LAQUE, place(0, yC + 0.144, zL + 0.001, 0.12));
    const G = place(0, yC + 0.1484, zL + 0.0015, 0.12), t = (x: number, z: number, l: number, h: number) => so.geo(new THREE.PlaneGeometry(l, h).rotateX(-PI / 2), M.TISSU, BLANC, G.clone().multiply(place(x, 0, z))); for (const x of [-0.007, 0, 0.007]) t(x, 0, 0.0014, 0.016); t(0, 0, 0.0154, 0.0014);
  }
  // Frein de parking électrique et maintien, vide-poches rainuré, deux porte-gobelets.
  {
    const z0 = zPl1 + 0.008, zm = (z0 + zFinC + 0.045) / 2, l = zFinC + 0.045 - z0; so.geo(plaque(rect(0.158, l), 0.008, 0.003), M.PLASTIQUE, 0x17181c, plat(0, zm, -0.004)); so.geo(plaque(rect(0.05, l - 0.02), 0.006, 0.002), M.LAQUE, LAQUE, plat(-0.046, zm, -0.0005));
    so.geo(galet(0.032, 0.012, 0.036, 0.004), M.ALU, 0xc3c7cd, place(-0.046, yC + 0.004, z0 + 0.038, -0.16)); lu(o, new THREE.PlaneGeometry(0.01, 0.005), 0xe8303a, place(-0.046, yC + 0.0112, z0 + 0.038, -PI / 2 - 0.16)); so.geo(galet(0.032, 0.009, 0.026, 0.003), M.PLASTIQUE, 0x26282d, place(-0.046, yC + 0.003, z0 + 0.076)); lu(o, new THREE.PlaneGeometry(0.012, 0.0022), PICTO, plat(-0.046, z0 + 0.076, 0.0082));
    for (const z of [z0 + 0.046, z0 + 0.122]) { if (z + 0.036 > zFinC + 0.045) continue; so.geo(new THREE.CircleGeometry(0.0335, 14), M.PLASTIQUE, FOND, plat(0.028, z, 0.0006)); so.geo(new THREE.RingGeometry(0.031, 0.036, 16), M.CHROME, 0xa9adb4, plat(0.028, z, 0.001)); }
  }
  // Accoudoir central surpiqué.
  so.geo(galet(0.158, 0.06, 0.29, 0.022), M.TISSU, cuir, place(0, yC + 0.032, zFinC + 0.19)); for (const s of [-1, 1]) so.geo(new THREE.BoxGeometry(0.0022, 0.0022, 0.25), M.TISSU, fil, place(s * 0.054, yC + 0.0622, zFinC + 0.19));
  so.geo(new THREE.BoxGeometry(0.15, 0.09, 0.27), M.PLASTIQUE, NOIR, place(0, yC - 0.03, zFinC + 0.2));
  // Bas de colonne et commodos.
  so.geo(galet(0.13, 0.085, 0.13, 0.022), M.PLASTIQUE, NOIR, place(xC, yB - 0.09, zB + 0.05)); for (const s of [-1, 1]) { so.geo(new THREE.CylinderGeometry(0.0062, 0.0085, 0.13, 8).rotateZ(PI / 2), M.PLASTIQUE, 0x191b1f, place(xC + s * 0.115, yB - 0.092, zB + 0.05, 0, 0, s * 0.12)); so.geo(galet(0.034, 0.017, 0.013, 0.005), M.PLASTIQUE, 0x24262b, place(xC + s * 0.17, yB - 0.0855, zB + 0.05, 0, 0, s * 0.12)); }
  return Array.from({ length: nx + 1 }, (_, i) => pos.slice(i * np * 3, i * np * 3 + 3));
}

/** Volant trois branches gainé de cuir : rond et coussin en écusson sur les sages, méplat, coussin rond et fourche ajourée sur les sportives. Dans son plan, face à +z. */
export function volantTarn(o: Outils, vo: Soupe, R: number, st: StyleTarn) {
  const { place } = o, sport = st.finition !== "sage", k = R * 0.8, n = 30;
  const aplatir = (g: THREE.BufferGeometry, marge = 0) => { if (!sport) return g; const p = g.getAttribute("position"); for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < -k + marge) p.setY(i, -k + marge + (y + k - marge) * 0.22); } g.computeVertexNormals(); return g; };
  // Jante : cuir lisse, légers renflements sous les pouces, couture intérieure.
  const jante = new THREE.TorusGeometry(R, 0.0165, 7, n), q = jante.getAttribute("position"), bosse = (a: number) => (Math.abs(a) < 0.32 ? 0.0024 * Math.cos(a * 4.9) : 0);
  for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getY(i), q.getX(i)), e = 1 - (bosse(a - 0.62) + bosse(a - PI + 0.62)) / Math.hypot(q.getX(i), q.getY(i)); q.setX(i, q.getX(i) * e); q.setY(i, q.getY(i) * e); }
  vo.geo(aplatir(jante), M.TISSU, 0x141518);
  vo.geo(aplatir(new THREE.TorusGeometry(R - 0.0148, 0.0011, 3, n), 0.012), M.TISSU, st.accent !== null ? new THREE.Color(st.accent).multiplyScalar(0.6).getHex() : 0x33363c, place(0, 0, 0.0072));
  for (const s of [-1, 1]) for (const a of [0.34]) vo.geo(new THREE.TorusGeometry(0.0168, 0.0009, 3, 9).rotateY(PI / 2), M.TISSU, 0x050506, place(s * Math.cos(a) * R, Math.sin(a) * R, 0, 0, 0, s > 0 ? a + PI / 2 : PI / 2 - a));
  // Coussin.
  if (sport) { vo.geo(new THREE.CylinderGeometry(0.06, 0.066, 0.018, 22).rotateX(PI / 2), M.PLASTIQUE, 0x1b1c20, place(0, 0, 0.018)); vo.geo(new THREE.SphereGeometry(0.0602, 22, 3, 0, PI * 2, 0, PI / 2).rotateX(PI / 2).scale(1, 1, 0.2), M.PLASTIQUE, 0x1b1c20, place(0, 0, 0.027)); }
  else { const pts: V2[] = [[-0.03, -0.062], [0.03, -0.062], [0.068, 0.012], [0.062, 0.036], [-0.062, 0.036], [-0.068, 0.012]]; vo.geo(plaque(pts, 0.018, 0.03, 3), M.PLASTIQUE, 0x1d1f23, place(0, 0, 0)); vo.geo(new THREE.ExtrudeGeometry(contour(serrer(pts, 0.006), 0.014), { depth: 0.002, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.005, bevelSegments: 1, curveSegments: 3 }), M.PLASTIQUE, 0x1d1f23, place(0, 0, 0.03)); }
  // Écusson uni.
  const zM = sport ? 0.0385 : 0.0362; vo.geo(new THREE.CylinderGeometry(0.0165, 0.0172, 0.003, 12).rotateX(PI / 2), M.CHROME, 0xe2e5e9, place(0, 0, zM)); vo.geo(new THREE.CylinderGeometry(0.0138, 0.0138, 0.0036, 12).rotateX(PI / 2), M.LAQUE, 0x0a0b0e, place(0, 0, zM)); vo.geo(new THREE.CylinderGeometry(0.004, 0.004, 0.0042, 8).rotateX(PI / 2), M.CHROME, 0xe2e5e9, place(0, 0, zM));
  // Branches horizontales : cadre satiné large au moyeu, resserré vers la jante, garni de noir brillant ; un seul bloc de touches par côté.
  for (const s of [-1, 1]) {
    const f = (p: V2[]) => (s > 0 ? p : p.map(([x, y]) => [-x, y] as V2).reverse()), x0 = sport ? 0.05 : 0.056, x1 = R - 0.01, h = sport ? 1 : 0.84;
    const br: V2[] = [[x0, -0.036 * h], [x1, -0.012 * h], [x1, 0.03 * h], [x0, 0.034 * h]];
    vo.geo(plaque(f(br), 0.005, 0.0125), M.PLASTIQUE, 0x15161a, place(0, 0, 0.002)); vo.geo(plaque(f(br), 0.006, 0.002), M.LAQUE, LAQUE, place(0, 0, 0.0145));
    vo.geo(cadre(f(br), 0.007, sport ? 0.0042 : 0.003, 0.0042), sport ? M.CHROME : M.ALU, sport ? CHROME : 0x9fa4ab, place(0, 0, 0.0142));
    // Croix de réglage, puis bascule verticale côté jante.
    const xb = x0 + 0.044, yb0 = 0.004; vo.geo(plaque(rect(0.031, 0.031 * h), 0.004, 0.003), M.PLASTIQUE, 0x24272c, place(s * xb, yb0, 0.0165)); vo.geo(cadre(rect(0.013, 0.013), 0.002, 0.0013, 0.001), M.TISSU, 0xb9c0c8, place(s * xb, yb0, 0.0195));
    for (const [dx, dy] of [[-0.0112, 0], [0.0112, 0], [0, 0.0106 * h], [0, -0.0106 * h]]) vo.geo(new THREE.PlaneGeometry(dx ? 0.0016 : 0.0052, dx ? 0.0052 : 0.0016), M.TISSU, 0xc9d0d8, place(s * (xb + dx), yb0 + dy, 0.0197));
    vo.geo(plaque(rect(0.011, 0.026 * h), 0.003, 0.003), M.PLASTIQUE, 0x24272c, place(s * (xb + 0.0255), yb0 + 0.0015, 0.0165)); for (const dy of [-0.007, 0.007]) vo.geo(new THREE.PlaneGeometry(0.005, 0.0014), M.TISSU, 0xc9d0d8, place(s * (xb + 0.0255), yb0 + 0.0015 + dy, 0.0197));
  }
  // Branche basse : fourche métallique ajourée (sportives), ou deux joncs sur un pied plein.
  const yb = sport ? -k + 0.002 : -R + 0.012;
  if (sport) {
    const fourche: V2[] = [[-0.034, yb], [0.034, yb], [0.046, -0.05], [-0.046, -0.05]]; vo.geo(cadre(fourche, 0.008, 0.0105, 0.012, 3), M.ALU, 0xc9ced4, place(0, 0, 0.005)); vo.geo(plaque([[-0.027, yb + 0.004], [0.027, yb + 0.004], [0.029, yb + 0.02], [-0.029, yb + 0.02]], 0.004, 0.0125), M.LAQUE, LAQUE, place(0, 0, 0.0055));
    if (st.accent !== null) { vo.geo(new THREE.BoxGeometry(0.03, 0.0034, 0.002), M.TISSU, st.accent, place(0, yb + 0.012, 0.0185)); }
  } else {
    vo.geo(plaque([[-0.022, yb], [0.022, yb], [0.03, -0.056], [-0.03, -0.056]], 0.005, 0.012), M.PLASTIQUE, 0x15161a, place(0, 0, 0.003)); vo.geo(cadre([[-0.021, yb + 0.006], [0.021, yb + 0.006], [0.027, -0.062], [-0.027, -0.062]], 0.006, 0.0045, 0.003), M.ALU, 0x9fa4ab, place(0, 0, 0.0145));
  }
  if (st.double && sport) for (const s of [-1, 1]) { vo.geo(new THREE.BoxGeometry(0.036, 0.07, 0.007), M.PLASTIQUE, 0x1d1f23, place(s * 0.118, 0.03, -0.024)); vo.geo(new THREE.BoxGeometry(0.01, 0.002, 0.001), M.TISSU, BLANC, place(s * 0.122, 0.052, -0.0198)); if (s > 0) vo.geo(new THREE.BoxGeometry(0.002, 0.01, 0.001), M.TISSU, BLANC, place(s * 0.122, 0.052, -0.0196)); }
}

/** Siège avant : assise et dossier bombés, bourrelets rapportés, appuie-tête séparé. L'écossais est tissé en vrais fils croisés. */
export function siegeTarn(o: Outils, x: number, z: number, large: number, yA: number, yPl: number, st: StyleTarn, toit: number) {
  const { so, place, galet } = o, incl = 0.24, sage = st.finition === "sage", x1 = st.finition === "x", hd = Math.min(0.6, toit - yA - 0.3), lp = large * (sage ? 0.62 : 0.56);
  const A = place(x, yA, z - 0.06, 0.09), D = place(x, yA + 0.03, z + 0.17, incl), a = (px: number, py: number, pz: number, rx = 0, ry = 0, rz = 0) => A.clone().multiply(place(px, py, pz, rx, ry, rz)), d = (px: number, py: number, pz: number, rx = 0, ry = 0, rz = 0) => D.clone().multiply(place(px, py, pz, rx, ry, rz));
  so.geo(new THREE.BoxGeometry(large * 0.72, Math.max(0.05, yA - 0.05 - yPl), 0.34), M.PLASTIQUE, 0x141518, place(x, (yA - 0.05 + yPl) / 2, z - 0.05));
  so.geo(galet(large * 0.9, 0.1, 0.46, 0.04), M.TISSU, st.bourrelets, a(0, -0.012, 0)); so.geo(new THREE.BoxGeometry(large * 0.84, hd, 0.08), M.TISSU, st.bourrelets, d(0, hd / 2, 0.02));
  so.geo(galet(lp, 0.05, 0.47, 0.022), M.TISSU, st.tissu, a(0, 0.04, -0.006)); so.geo(galet(lp, hd * 0.8, 0.05, 0.022), M.TISSU, st.tissu, d(0, hd * 0.43, -0.03));
  const s1 = sage ? 0.75 : 1; // les sages soutiennent moins
  for (const s of [-1, 1]) {
    so.geo(galet(0.085, 0.085 * s1, 0.42, 0.034), M.TISSU, st.bourrelets, a(s * (lp / 2 + 0.036), 0.05, 0.004, 0, 0, s * 0.35)); so.geo(galet(0.09, hd * 0.66, 0.1 * s1, 0.036), M.TISSU, st.bourrelets, d(s * (lp / 2 + 0.038), hd * 0.4, -0.036, 0, -s * 0.5)); so.geo(galet(0.1, hd * 0.26, 0.075, 0.03), M.TISSU, st.bourrelets, d(s * (lp / 2 + 0.012), hd * 0.83, -0.016, 0, -s * 0.3, s * 0.18));
    // Passepoil entre tissu et bourrelets.
    if (st.accent !== null) { so.geo(new THREE.BoxGeometry(0.0045, 0.0045, 0.4), M.TISSU, st.accent, a(s * (lp / 2 - 0.002), 0.0655, 0)); so.geo(new THREE.BoxGeometry(0.0045, hd * 0.72, 0.0045), M.TISSU, st.accent, d(s * (lp / 2 - 0.002), hd * 0.42, -0.0555)); }
  }
  so.geo(galet(lp * 1.02, hd * 0.17, 0.08, 0.03), M.TISSU, st.bourrelets, d(0, hd * 0.905, -0.008));
  so.geo(galet(0.25, 0.165, 0.09, 0.04), M.TISSU, st.bourrelets, d(0, hd + 0.115, -0.004)); for (const s of [-1, 1]) so.geo(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 5, 1, true), M.CHROME, 0xc3c7cd, d(s * 0.055, hd + 0.02, 0.01));
  /** Trait sur l'assise (`u` en travers, `w` en long) ou sur le dossier. */
  const surA = (u: number, w: number, l: number, h: number, c: number, k: number) => so.geo(new THREE.PlaneGeometry(l, h), M.TISSU, c, a(u, 0.0656 + k * 0.0004, w, -PI / 2)), surD = (u: number, w: number, l: number, h: number, c: number, k: number) => so.geo(new THREE.PlaneGeometry(l, h).rotateY(PI), M.TISSU, c, d(u, w, -0.0556 - k * 0.0004));
  const L = lp - 0.045, pans: [typeof surA, number, number][] = [[surA, 0, 0.42], [surD, hd * 0.43, hd * 0.8 - 0.045]];
  if (st.carreaux) {
    const c = st.carreaux, mi = (p: number, q: number, t = 0.5) => new THREE.Color(p).lerp(new THREE.Color(q), t).getHex(), voile = mi(c.base, c.clair, 0.11), fort = mi(c.base, c.clair, 0.25), filet = mi(c.base, c.clair, 0.45), nuit = mi(c.base, 0x000000, 0.45), pas = L / 3;
    for (const [sur, w0, H] of pans) {
      const nv = 3, nh = Math.max(3, Math.round(H / pas)), ph = H / nh, us = Array.from({ length: nv }, (_, i) => (i - (nv - 1) / 2) * pas), ws = Array.from({ length: nh }, (_, j) => w0 + (j - (nh - 1) / 2) * ph);
      // Larges bandes claires, plus claires où elles se croisent ; filets rouges et blancs par-dessus.
      for (const u of us) { sur(u, w0, pas * 0.44, H, voile, 1); for (const s of [-1, 1]) sur(u + s * pas * 0.09, w0, pas * 0.035, H, filet, 5); sur(u + pas * 0.5 > L / 2 ? u - pas * 0.5 : u + pas * 0.5, w0, pas * 0.07, H, c.rouge, 6); }
      for (const w of ws) { sur(0, w, L, ph * 0.44, voile, 2); for (const s of [-1, 1]) sur(0, w + s * ph * 0.09, L, ph * 0.03, filet, 5.5); for (const u of us) sur(u, w, pas * 0.44, ph * 0.44, fort, 3); if (w !== ws[nh - 1]) { sur(0, w + ph * 0.5, L, ph * 0.06, c.rouge, 6.5); for (let i = 0; i <= nv; i++) sur((i - nv / 2) * pas * (i === 0 || i === nv ? 0.92 : 1), w + ph * 0.5, pas * 0.22, ph * 0.22, nuit, 4); } }
    }
  } else {
    // Tissu uni : larges côtes piquées ; losange gaufré sur la version à grand moteur.
    const creux = new THREE.Color(st.tissu).multiplyScalar(0.7).getHex(); for (const [sur, w0, H] of pans) { for (const u of x1 ? [-0.25, 0.25] : [-0.3, 0, 0.3]) sur(u * L, w0, 0.0032, H, x1 ? st.accent! : creux, 1); for (let j = 1; j < (x1 ? 9 : 5); j++) sur(0, w0 + (j / (x1 ? 9 : 5) - 0.5) * H, x1 ? L * 0.48 : L, 0.0024, creux, 2); }
  }
}

/** Contre-porte : insert, poignée d'ouverture, tirette oblique, platine de vitres, haut-parleur. `x` : face intérieure du panneau. */
export function porteTarn(o: Outils, s: number, x: number, yPl: number, hP: number, z0: number, z1: number, zOeil: number, st: StyleTarn, pan: number) {
  const { so, place, galet } = o, l = z1 - z0, zc = (z0 + z1) / 2, f = (e: number) => s * (x - e), y = (k: number) => yPl + 0.02 + hP * k, sage = st.finition === "sage";
  so.geo(galet(0.024, hP * 0.17, l * 0.97, 0.009), M.PLASTIQUE, MOUSSE, place(f(0.022), y(0.905), zc));
  // Insert tendu vers l'avant, filet chromé, fil de lumière.
  so.geo(new THREE.BoxGeometry(0.014, 0.036, l * 0.7), sage ? M.ALU : M.LAQUE, sage ? 0x3a3d43 : LAQUE, place(f(0.026), y(0.76), zc - l * 0.08)); so.geo(new THREE.BoxGeometry(0.006, 0.0035, l * 0.7), M.CHROME, CHROME, place(f(0.0335), y(0.76) - 0.0205, zc - l * 0.08));
  o.lum.geo(new THREE.BoxGeometry(0.004, 0.0035, l * 0.68), 0, st.ambiance, place(f(0.034), y(0.76) - 0.0245, zc - l * 0.08), pan);
  const zH = Math.max(z0 + 0.2, zOeil - 0.3); so.geo(new THREE.BoxGeometry(0.01, 0.042, 0.13), M.PLASTIQUE, FOND, place(f(0.031), y(0.76) + 0.002, zH)); so.geo(galet(0.014, 0.018, 0.1, 0.005), M.CHROME, CHROME, place(f(0.041), y(0.76) + 0.005, zH + 0.008));
  // Accoudoir et tirette oblique d'une seule courbe.
  const zA = Math.min(z1 - 0.24, zOeil + 0.02); so.geo(galet(0.075, 0.05, l * 0.46, 0.02), M.TISSU, 0x1b1c20, place(f(0.045), y(0.53), zA)); if (st.accent !== null) so.geo(new THREE.BoxGeometry(0.0022, 0.0022, l * 0.4), M.TISSU, st.accent, place(f(0.06), y(0.53) + 0.0256, zA));
  { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(f(0.026), y(0.68), zH - 0.05), new THREE.Vector3(f(0.058), y(0.6), zH + 0.02), new THREE.Vector3(f(0.066), y(0.53), zH + 0.13)]); so.geo(new THREE.TubeGeometry(c, 6, 0.0105, 5), M.ALU, sage ? 0x4a4e55 : 0x8d929a); }
  so.geo(new THREE.BoxGeometry(0.05, 0.006, 0.12), M.LAQUE, LAQUE, place(f(0.05), y(0.53) + 0.0262, zH + 0.19)); for (let i = 0; i < 2; i++) so.geo(new THREE.BoxGeometry(0.017, 0.007, 0.026), M.PLASTIQUE, 0x2b2e34, place(f(0.05), y(0.53) + 0.031, zH + 0.165 + i * 0.045, 0.14));
  // Bac et haut-parleur.
  so.geo(galet(0.05, hP * 0.2, l * 0.62, 0.014), M.PLASTIQUE, NOIR, place(f(0.034), y(0.14), zc + l * 0.02)); const zS = z0 + 0.16; so.geo(new THREE.CylinderGeometry(0.072, 0.076, 0.008, 14).rotateZ(PI / 2), M.PLASTIQUE, 0x0e0f11, place(f(0.0265), y(0.37), zS)); so.geo(new THREE.RingGeometry(0.069, 0.0745, 16).rotateY(-s * PI / 2), M.ALU, SATIN, place(f(0.031), y(0.37), zS));
}
