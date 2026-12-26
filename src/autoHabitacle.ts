/** Habitacle : planche de bord sculptée, combiné, écran, console, volant, sièges galbés, contre-portes et plancher. */
import * as THREE from "three";
import { geometries, type Caisse } from "./autoCaisse.ts";
import { M, Soupe } from "./autoCoque.ts";
import { hacher } from "./autoStyles.ts";

const place = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, ex = 1, ey = 1, ez = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(ex, ey, ez));
/** Boîte à arêtes adoucies, légère : faces planes, chanfreins et coins lissés par les normales (44 triangles). */
function galet(lx: number, ly: number, lz: number, r = 0.03, _seg = 1): THREE.BufferGeometry {
  const h = [lx / 2, ly / 2, lz / 2], c = Math.min(r, Math.min(lx, ly, lz) * 0.45), pos: number[] = [], nor: number[] = [], idx: number[] = [];
  // Trois sommets par coin : chacun appartient à une face et en porte la normale.
  const id = (sx: number, sy: number, sz: number, axe: number) => ((sx > 0 ? 4 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 1 : 0)) * 3 + axe;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (let axe = 0; axe < 3; axe++) {
    const s = [sx, sy, sz];
    pos.push(...s.map((v, k) => v * (k === axe ? h[k] : h[k] - c)));
    nor.push(...s.map((v, k) => (k === axe ? v : 0)));
  }
  const quad = (a: number, b: number, d: number, e: number, n: number[]) => {
    // Oriente le quadrilatère vers l'extérieur.
    const P = (i: number) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], A = P(a), B = P(b), D = P(d);
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
    const s = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2];
    if (s >= 0) idx.push(a, b, d, a, d, e); else idx.push(a, d, b, a, e, d);
  };
  for (let axe = 0; axe < 3; axe++) {
    const u = (axe + 1) % 3, w = (axe + 2) % 3;
    for (const s of [-1, 1]) {
      // Face principale.
      const q = (su: number, sw: number) => { const t = [0, 0, 0]; t[axe] = s; t[u] = su; t[w] = sw; return id(t[0], t[1], t[2], axe); }, n = [0, 0, 0]; n[axe] = s;
      quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), n);
      // Chanfreins entre cette face et celles de l'axe suivant.
      for (const su of [-1, 1]) {
        const e = (sw: number, a: number) => { const t = [0, 0, 0]; t[axe] = s; t[u] = su; t[w] = sw; return id(t[0], t[1], t[2], a); }, m = [0, 0, 0]; m[axe] = s; m[u] = su;
        quad(e(-1, axe), e(1, axe), e(1, u), e(-1, u), m);
      }
    }
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const a = id(sx, sy, sz, 0), b = a + 1, d = a + 2; if (sx * sy * sz > 0) idx.push(a, b, d); else idx.push(a, d, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}

export interface Habitacle {
  /** Géométrie fixe (matériau opaque à palette). */
  fixe: THREE.BufferGeometry;
  /** Volant, centré sur son moyeu, dans son plan (il tourne autour de z). */
  volant: THREE.BufferGeometry; posVolant: THREE.Vector3; inclVolant: number;
  /** Aiguille, pivot à l'origine, pointe vers +x. */
  aiguille: THREE.BufferGeometry; cadrans: THREE.Vector3[];
  /** Éclairage de nuit : graduations, écran, liserés (matériau lumineux, couleurs de sommet). */
  nuit: THREE.BufferGeometry;
  oeil: [number, number, number];
}

export interface OptionsHabitacle { places: number; sport: boolean; ancien: boolean; electrique: boolean; ecossais: boolean; meplat: boolean; fin: number }

export function habitacle(ca: Caisse, o: OptionsHabitacle): Habitacle {
  const { t, c, m, carene } = ca, so = new Soupe(), lum = new Soupe(), h = hacher(m.id), seg = o.fin >= 1 ? 2 : 1;
  const decouvert = t.corps === "cabriolet" || t.corps === "barquette";
  const li = m.l - 0.22, xC = -Math.min(0.4, m.l * 0.205), yPl = t.garde + 0.07;
  const yOeil = Math.min(m.h - (decouvert ? 0.08 : 0.13), carene.haut(c.zHaut) + 0.42), zOeil = c.zHaut + 0.3;
  const NOIR = 0x121316, GARNI = [0x2a2c31, 0x3a3630, 0x23262d, 0x33302d][h % 4], TAPIS = 0x1a1b1e, CUIR = o.sport ? 0x1d1e22 : [0x4a3b2e, 0x2b2d33, 0x5c5046, 0x26282c][(h >>> 3) % 4], ACCENT = o.sport ? 0xb5121b : 0x8a8f98, ALU = 0xb9bdc4;
  // Planche de bord et casquette bornées derrière la baie pour ne jamais traverser le pare-brise des nez courts.
  const yB = Math.min(yOeil - 0.22, carene.haut(c.zBaie + 0.2) + 0.02), zB = Math.max(c.zBaie + 0.24, zOeil - 0.62);
  const zAv = Math.min(zB - 0.14, c.zBaie + 0.04), zAr = o.places <= 2 ? Math.min(zOeil + 0.55, c.zFin + 0.1) : Math.min(c.zPied - 0.05, zOeil + 1.45), zm = (zAv + zAr) / 2;
  // Plancher, tablier, tunnel.
  so.geo(new THREE.BoxGeometry(li, 0.04, zAr - zAv), M.TISSU, TAPIS, place(0, yPl, zm));
  so.geo(new THREE.BoxGeometry(li, 0.5, 0.04), M.TISSU, TAPIS, place(0, yPl + 0.22, zAv + 0.12, 0.45));
  so.geo(galet(0.2, 0.16, zAr - zAv - 0.35, 0.05, seg), M.PLASTIQUE, NOIR, place(0, yPl + 0.08, zm + 0.1));
  // Planche de bord : volume galbé tendu d'une porte à l'autre, creusé devant le passager.
  {
    const profil: [number, number][] = [[zAv, yB + 0.02], [(zAv + zB) / 2, yB + 0.045], [zB - 0.06, yB + 0.03], [zB, yB - 0.02], [zB - 0.01, yB - 0.11], [zB - 0.07, yB - 0.2], [zB - 0.16, yB - 0.34]];
    const nx = o.fin >= 1 ? 14 : 8, pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= nx; i++) {
      const u = (i / nx) * 2 - 1, x = u * li * 0.5, creux = 0.07 * u * u + (u > 0.15 ? 0.03 * Math.min(1, (u - 0.15) / 0.3) : 0);
      for (const [z, y] of profil) pos.push(x, y - 0.012 * u * u, z - creux * Math.min(1, Math.max(0, (z - zAv) / 0.2)));
    }
    const np = profil.length;
    for (let i = 0; i < nx; i++) for (let j = 0; j < np - 1; j++) { const a = i * np + j, b = a + np; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    so.geo(g, M.PLASTIQUE, GARNI === 0x3a3630 ? 0x2c2a27 : 0x1c1d21);
    // Bandeau décoratif et aérateurs.
    so.geo(new THREE.BoxGeometry(li * 0.94, 0.018, 0.012), o.ancien ? M.TISSU : M.ALU, o.ancien ? 0x6d4526 : ALU, place(0, yB - 0.065, zB + 0.004, -0.15));
    for (const x of [-li * 0.44, xC + 0.3, li * 0.44]) so.geo(galet(0.12, 0.05, 0.02, 0.012, 1), M.PLASTIQUE, 0x08090a, place(x, yB - 0.035, zB - 0.005 - 0.07 * (x / (li * 0.5)) ** 2, -0.15));
    so.geo(galet(0.36, 0.12, 0.03, 0.015, 1), M.PLASTIQUE, NOIR, place(-xC, yB - 0.2, zB - 0.085, -0.5));
  }
  // Combiné : casquette, fond et deux cadrans (ou dalle numérique).
  const yCad = yB + 0.05, zCad = Math.max(c.zBaie + 0.15, zB - 0.075), cadrans = [new THREE.Vector3(xC - 0.078, yCad, zCad), new THREE.Vector3(xC + 0.078, yCad, zCad)];
  so.geo(new THREE.TorusGeometry(0.19, 0.03, 6, 14, Math.PI).scale(1, 0.62, 2.2), M.PLASTIQUE, 0x17181b, place(xC, yCad - 0.045, zCad - 0.03));
  so.geo(new THREE.BoxGeometry(0.34, 0.14, 0.01), M.PLASTIQUE, 0x050506, place(xC, yCad, zCad - 0.022, -0.12));
  for (const p of cadrans) {
    so.geo(new THREE.CircleGeometry(0.066, 28), M.LAQUE, 0x0b0c0f, place(p.x, p.y, p.z - 0.012));
    so.geo(new THREE.TorusGeometry(0.067, 0.0035, 5, 28), o.ancien ? M.CHROME : M.ALU, o.ancien ? 0xdfe3e8 : 0x7d828a, place(p.x, p.y, p.z - 0.01));
    for (let k = 0; k <= 8; k++) {
      const a = 3.93 - (k / 8) * 4.71, rouge = p === cadrans[0] && k >= 7, mat = place(p.x + Math.cos(a) * 0.054, p.y + Math.sin(a) * 0.054, p.z + 0.004, 0, 0, a);
      so.geo(new THREE.BoxGeometry(0.012, 0.0035, 0.002), M.PLASTIQUE, rouge ? 0xd83a2c : 0xcfd4da, mat);
      lum.geo(new THREE.BoxGeometry(0.013, 0.004, 0.002), 0, rouge ? 0xff4a36 : 0xdfe9ff, mat.clone().setPosition(p.x + Math.cos(a) * 0.054, p.y + Math.sin(a) * 0.054, p.z + 0.006));
    }
    lum.geo(new THREE.RingGeometry(0.0655, 0.068, 28), 0, 0x3f7dff, place(p.x, p.y, p.z + 0.005));
  }
  // Écran central et console.
  const xE = 0.02, yE = yB + (o.ancien ? -0.09 : 0.03), zE = zB - 0.02;
  if (!o.ancien) {
    so.geo(galet(0.26, 0.15, 0.018, 0.012, 1), M.LAQUE, 0x050506, place(xE, yE, zE, -0.18, 0.12, 0));
    lum.geo(new THREE.PlaneGeometry(0.235, 0.128), 0, 0x16345f, place(xE + 0.0012, yE, zE + 0.0096, -0.18, 0.12, 0));
    for (let i = 0; i < 3; i++) lum.geo(new THREE.PlaneGeometry(0.06, 0.012), 0, [0x6fd3ff, 0xffffff, 0xffb347][i], place(xE - 0.07 + i * 0.07, yE - 0.04, zE + 0.0102 + 0.007, -0.18, 0.12, 0));
  }
  so.geo(galet(0.2, 0.2, 0.34, 0.04, seg), M.PLASTIQUE, 0x1a1b1f, place(0, yPl + 0.2, zB + 0.1, -0.5));
  for (const x of [-0.05, 0.05]) { so.geo(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 14), M.ALU, ALU, place(x, yB - 0.2, zB - 0.02, 1.2)); lum.geo(new THREE.RingGeometry(0.02, 0.023, 14), 0, 0xff9a3d, place(x, yB - 0.197, zB - 0.014, 1.2 - Math.PI / 2, 0, 0)); }
  if (!o.electrique) { so.geo(new THREE.CylinderGeometry(0.008, 0.01, 0.14, 8), M.ALU, ALU, place(0.0, yPl + 0.3, zOeil - 0.2, -0.2)); so.geo(new THREE.SphereGeometry(0.026, 12, 8), M.LAQUE, 0x0c0d0f, place(0, yPl + 0.375, zOeil - 0.215)); }
  else so.geo(new THREE.CylinderGeometry(0.035, 0.04, 0.03, 16), M.ALU, ALU, place(0, yPl + 0.3, zOeil - 0.15));
  so.geo(galet(0.16, 0.06, 0.3, 0.025, seg), M.TISSU, CUIR, place(0, yPl + 0.27, zOeil + 0.12));
  // Sièges : assise, dossier galbé à bourrelets, appuie-tête.
  const siege = (x: number, z: number, large: number, banquette = false) => {
    const yA = Math.max(yPl + 0.14, yOeil - 0.74), incl = banquette ? 0.32 : 0.26, hd = Math.min(0.6, Math.max(0.42, m.h - yA - 0.42));
    so.geo(galet(large, 0.13, 0.48, 0.055, seg), M.TISSU, CUIR, place(x, yA, z - 0.06, 0.1));
    so.geo(galet(large * 0.96, hd, 0.13, 0.055, seg), M.TISSU, CUIR, place(x, yA + 0.05 + hd / 2, z + 0.2 + Math.sin(incl) * hd / 2, incl));
    if (!banquette) for (const sx of [-1, 1]) {
      so.geo(galet(0.07, 0.11, 0.42, 0.035, seg), M.TISSU, o.sport ? 0x101114 : CUIR, place(x + sx * (large / 2 - 0.02), yA + 0.035, z - 0.06, 0.1));
      so.geo(galet(0.07, hd * 0.8, 0.12, 0.035, seg), M.TISSU, o.sport ? 0x101114 : CUIR, place(x + sx * (large / 2 - 0.02), yA + 0.05 + hd * 0.45, z + 0.17 + Math.sin(incl) * hd * 0.45, incl));
    }
    const nb = banquette ? Math.max(2, Math.round(large / 0.45)) : 1;
    for (let i = 0; i < nb; i++) so.geo(galet(0.24, 0.17, 0.1, 0.045, seg), M.TISSU, CUIR, place(x + (nb === 1 ? 0 : ((i + 0.5) / nb - 0.5) * large), yA + hd + 0.15, z + 0.22 + Math.sin(incl) * (hd + 0.12), incl));
    if (o.ecossais && !banquette) for (let i = -2; i <= 2; i++) so.geo(new THREE.BoxGeometry(0.012, hd * 0.7, 0.004), M.TISSU, i % 2 ? 0xb5121b : 0xd9dadc, place(x + i * 0.05, yA + 0.05 + hd * 0.45, z + 0.135 + Math.sin(incl) * hd * 0.45, incl));
    if (o.sport && !banquette) so.geo(new THREE.BoxGeometry(large * 0.5, 0.02, 0.004), M.TISSU, ACCENT, place(x, yA + hd * 0.9, z + 0.13 + Math.sin(incl) * hd * 0.9, incl));
  };
  const zSiege = zOeil + 0.06;
  siege(xC, zSiege, 0.5); siege(-xC, zSiege, 0.5);
  if (o.places > 2 && zAr - zSiege > 1.0) siege(0, Math.min(zAr - 0.42, zSiege + 0.85), li * 0.92, true);
  // Contre-portes : panneau, accoudoir et poignée, le long de chaque flanc.
  const v = new THREE.Vector3();
  for (const s of [-1, 1]) {
    const z0 = zAv + 0.1, z1 = Math.min(zAr, ca.zPorteAr + 0.3), zc = (z0 + z1) / 2, yc = carene.haut(zc);
    const x = carene.surFlanc(zc, yc - 0.12, v).x - 0.085;
    so.geo(galet(0.05, yc - yPl - 0.03, z1 - z0, 0.02, 1), M.TISSU, GARNI, place(s * x, (yc + yPl) / 2 - 0.01, zc));
    so.geo(galet(0.09, 0.05, (z1 - z0) * 0.55, 0.02, 1), M.TISSU, CUIR, place(s * (x - 0.04), yc - 0.2, zOeil + 0.05));
    so.geo(new THREE.BoxGeometry(0.012, 0.02, 0.09), M.ALU, ALU, place(s * (x - 0.03), yc - 0.1, zOeil - 0.2));
    lum.geo(new THREE.BoxGeometry(0.004, 0.006, (z1 - z0) * 0.6), 0, 0x3f7dff, place(s * (x - 0.027), yc - 0.07, zOeil));
  }
  // Rétroviseur intérieur central collé en haut du pare-brise.
  if (t.corps !== "barquette") {
    const zR = c.zHaut + 0.06, yR = Math.min(m.h - 0.12, yOeil + 0.12);
    so.geo(new THREE.BoxGeometry(0.018, 0.06, 0.018), M.PLASTIQUE, NOIR, place(0, yR + 0.04, zR));
    so.geo(galet(0.22, 0.065, 0.025, 0.01, 1), M.LAQUE, NOIR, place(0, yR, zR));
    so.geo(new THREE.BoxGeometry(0.2, 0.052, 0.004), M.CHROME, 0x8fa0b0, place(0, yR, zR + 0.014));
  }
  // Tablette arrière ou cloison.
  if (t.corps === "tricorps" && o.places > 2) so.geo(new THREE.BoxGeometry(li * 0.9, 0.02, Math.max(0.05, c.zPied - zAr + 0.1)), M.TISSU, GARNI, place(0, carene.haut(c.zPied) - 0.06, (zAr + c.zPied) / 2 + 0.05));
  so.geo(new THREE.BoxGeometry(li, Math.max(0.2, carene.haut(zAr) - yPl - 0.08), 0.04), M.TISSU, TAPIS, place(0, (carene.haut(zAr) + yPl) / 2 - 0.04, zAr + 0.02));
  // Pédalier.
  for (const [dx, ht] of (o.electrique ? [[0.06, 0.1], [0.17, 0.13]] : [[-0.1, 0.08], [0.03, 0.08], [0.16, 0.13]]) as [number, number][]) so.geo(new THREE.BoxGeometry(0.06, ht, 0.015), M.ALU, 0x8a8f98, place(xC + dx, yPl + 0.17, zB - 0.02, -0.5));

  // Volant : jante, moyeu, trois branches ; méplat en bas sur les sportives.
  const vo = new Soupe(), R = o.ancien ? 0.19 : 0.182;
  const jante = new THREE.TorusGeometry(R, o.ancien ? 0.011 : 0.016, 8, o.fin >= 1 ? 32 : 18);
  if (o.meplat) { const p = jante.getAttribute("position"); for (let i = 0; i < p.count; i++) if (p.getY(i) < -R * 0.78) p.setY(i, -R * 0.78 + (p.getY(i) + R * 0.78) * 0.25); jante.computeVertexNormals(); }
  vo.geo(jante, M.TISSU, o.ancien ? 0x5a3a22 : 0x101114);
  vo.geo(galet(0.1, 0.075, 0.035, 0.025, 2), M.PLASTIQUE, 0x17181b, place(0, -0.005, 0.012));
  for (const a of o.ancien ? [0, 2.094, 4.189] : [0.12, Math.PI - 0.12, -Math.PI / 2]) vo.geo(new THREE.BoxGeometry(R - 0.04, o.ancien ? 0.012 : 0.03, 0.012), o.ancien ? M.CHROME : M.PLASTIQUE, o.ancien ? 0xdfe3e8 : 0x1b1c20, place(Math.cos(a) * (R / 2 + 0.01), Math.sin(a) * (R / 2 + 0.01), 0.008, 0, 0, a));
  if (o.sport) vo.geo(new THREE.BoxGeometry(0.014, 0.03, 0.004), M.TISSU, 0xb5121b, place(0, R, 0.016));
  const ai = new Soupe();
  ai.geo(new THREE.BoxGeometry(0.05, 0.004, 0.003), M.PLASTIQUE, 0xff5a2c, place(0.019, 0, 0));
  ai.geo(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 12).rotateX(Math.PI / 2), M.PLASTIQUE, 0x0a0a0c);
  return {
    fixe: geometries(so).opaque, volant: geometries(vo).opaque, posVolant: new THREE.Vector3(xC, yOeil - 0.34, Math.max(zB + 0.12, zOeil - 0.43)), inclVolant: 0.42,
    aiguille: geometries(ai).opaque, cadrans, nuit: geometries(lum).opaque, oeil: [xC, yOeil, zOeil],
  };
}
