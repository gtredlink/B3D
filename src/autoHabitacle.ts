/** Habitacle : planche de bord sculptée, combiné, écran, console, volant, sièges galbés, contre-portes et plancher. */
import * as THREE from "three";
import { geometries, type Caisse } from "./autoCaisse.ts";
import { M, Soupe } from "./autoCoque.ts";
import { hacher } from "./autoStyles.ts";

const place = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, ex = 1, ey = 1, ez = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(ex, ey, ez));
/** Boîte à arêtes adoucies, légère : faces planes, chanfreins et coins lissés par les normales (44 triangles). */
function galet(lx: number, ly: number, lz: number, r = 0.03, _seg = 1): THREE.BufferGeometry {
  const h = [lx / 2, ly / 2, lz / 2], c = Math.min(r, Math.min(lx, ly, lz) * 0.45), pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const id = (sx: number, sy: number, sz: number, axe: number) => ((sx > 0 ? 4 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 1 : 0)) * 3 + axe;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (let axe = 0; axe < 3; axe++) {
    const s = [sx, sy, sz];
    pos.push(...s.map((v, k) => v * (k === axe ? h[k] : h[k] - c)));
    nor.push(...s.map((v, k) => (k === axe ? v : 0)));
  }
  const quad = (a: number, b: number, d: number, e: number, n: number[]) => {
    const P = (i: number) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], A = P(a), B = P(b), D = P(d);
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
    const s = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2];
    if (s >= 0) idx.push(a, b, d, a, d, e); else idx.push(a, d, b, a, e, d);
  };
  for (let axe = 0; axe < 3; axe++) {
    const u = (axe + 1) % 3, w = (axe + 2) % 3;
    for (const s of [-1, 1]) {
      const q = (su: number, sw: number) => { const t = [0, 0, 0]; t[axe] = s; t[u] = su; t[w] = sw; return id(t[0], t[1], t[2], axe); }, n = [0, 0, 0]; n[axe] = s;
      quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), n);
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
  const barquette = t.corps === "barquette";
  const tmpV = new THREE.Vector3();
  const zCl = (z: number) => Math.max(c.zAv + 0.06, Math.min(c.zAr - 0.06, z));
  /** Demi-largeur intérieure sûre à la cote z et à la hauteur y (en deçà de la coque et du vitrage). */
  const demiInt = (z: number, y: number, marge = 0.09): number => {
    const zc = zCl(z);
    const f = carene.flanc(zc, Math.min(y, carene.haut(zc)));
    const vt = carene.vitre(zc, y);
    return Math.max(0.14, Math.min(f, vt) - marge);
  };
  /** Hauteur minimale du dessus de la coque sur la largeur |x|.. et à la cote z. */
  const plafond = (z: number, xAbs: number): number => {
    const zc = zCl(z), d = Math.max(0.02, carene.demi(zc) - 0.02);
    return carene.surDessus(zc, Math.min(Math.abs(xAbs), d), tmpV).y;
  };
  /** Minimum du demi-intérieur sur une plage [z0, z1] à une hauteur y. */
  const demiIntPlage = (z0: number, z1: number, y: number, marge = 0.09): number => {
    let min = Infinity;
    for (let i = 0; i <= 4; i++) min = Math.min(min, demiInt(z0 + ((z1 - z0) * i) / 4, y, marge));
    return min;
  };
  /** Minimum du plafond sur un rectangle [xAbsMin..xAbsMax] × [z0..z1]. */
  const plafondBoite = (z0: number, z1: number, xAbs: number): number => {
    let min = Infinity;
    for (let i = 0; i <= 4; i++) {
      const z = z0 + ((z1 - z0) * i) / 4;
      min = Math.min(min, plafond(z, xAbs), plafond(z, xAbs * 0.5), plafond(z, 0));
    }
    return min;
  };

  const yPl = t.garde + 0.07;
  // Les yeux sont 23 cm sous le toit (crâne, garniture et garde), et jamais perchés à plus de 36 cm au-dessus de la ceinture de caisse.
  const yOeil = Math.min(m.h - (barquette ? 0.14 : decouvert ? 0.17 : 0.23), carene.haut(c.zHaut) + 0.36), zOeil = c.zHaut + 0.3;
  const NOIR = 0x121316, GARNI = [0x2a2c31, 0x3a3630, 0x23262d, 0x33302d][h % 4], TAPIS = 0x1a1b1e, CUIR = o.sport ? 0x1d1e22 : [0x4a3b2e, 0x2b2d33, 0x5c5046, 0x26282c][(h >>> 3) % 4], ACCENT = o.sport ? 0xb5121b : 0x8a8f98, ALU = 0xb9bdc4;

  // Planche de bord et casquette bornées derrière la baie pour ne jamais traverser le pare-brise des nez courts.
  const yB0 = Math.min(yOeil - 0.22, carene.haut(c.zBaie + 0.2) + 0.02);
  const zB = Math.max(c.zBaie + 0.26, zOeil - 0.62);
  const zCad = Math.max(c.zBaie + 0.24, zB - 0.035);
  const zAv = Math.min(zB - 0.14, c.zBaie + 0.05);
  const zAr = o.places <= 2 || decouvert ? Math.min(zOeil + 0.55, c.zFin + 0.04) : Math.min(c.zPied - 0.08, zOeil + 1.42);
  const zm = (zAv + zAr) / 2;

  // Largeur utile au niveau des sièges, de la planche et du plancher.
  const zSiege = decouvert ? Math.min(zOeil + 0.04, c.zFin - 0.44) : zOeil + 0.05;
  const demiSiege = demiIntPlage(zSiege - 0.2, zSiege + 0.28, yPl + 0.35, 0.095);
  const demiPlanche = demiIntPlage(zAv, zB + 0.06, Math.max(yPl + 0.2, yB0 - 0.08), 0.1);
  const largSiege = barquette ? Math.min(0.38, Math.max(0.28, demiSiege - 0.08)) : Math.min(0.5, Math.max(0.34, demiSiege - 0.14));
  const xC = -Math.min(0.4, m.l * 0.205, Math.max(0.16, Math.min(demiSiege, demiPlanche) - largSiege * 0.5 - 0.04));
  const yCadMax = Math.min(decouvert ? yOeil - 0.18 : 99, plafondBoite(zCad - 0.04, zCad + 0.04, Math.abs(xC) + 0.16) - 0.105);
  const yCad = Math.max(yPl + 0.28, Math.min(yB0 + 0.055, yCadMax));
  const yB = Math.min(yB0, yCad - 0.058);
  const li = Math.min(m.l - 0.22, demiIntPlage(zAv + 0.08, zAr - 0.08, yPl + 0.06, 0.06) * 2);

  // Plancher, tablier, tunnel (largeurs bornées à chaque zone).
  const wPlancher = Math.max(0.3, Math.min(li, demiIntPlage(zAv, zAr, yPl + 0.04, 0.05) * 2));
  so.geo(new THREE.BoxGeometry(wPlancher, 0.04, Math.max(0.2, zAr - zAv)), M.TISSU, TAPIS, place(0, yPl, zm));
  const wTablier = Math.max(0.3, Math.min(wPlancher, demiIntPlage(zAv, zAv + 0.28, yPl + 0.42, 0.09) * 2));
  const hTablier = Math.max(0.2, Math.min(0.46, plafond(zAv + 0.12, wTablier * 0.5) - yPl - 0.08));
  so.geo(new THREE.BoxGeometry(wTablier, hTablier, 0.04), M.TISSU, TAPIS, place(0, yPl + hTablier * 0.5, zAv + 0.12, 0.45));
  so.geo(galet(Math.min(0.2, wPlancher * 0.26), 0.15, Math.max(0.2, zAr - zAv - 0.35), 0.045, seg), M.PLASTIQUE, NOIR, place(0, yPl + 0.075, zm + 0.08));

  // Planche de bord : volume galbé tendu d'une porte à l'autre, chaque sommet borné sous le pare-brise et dans les flancs.
  {
    const liDash = Math.max(0.36, demiPlanche * 2 - 0.04);
    const profil: [number, number][] = [[zAv, yB + 0.02], [(zAv + zB) / 2, yB + 0.042], [zB - 0.06, yB + 0.028], [zB, yB - 0.02], [zB - 0.01, yB - 0.11], [zB - 0.07, yB - 0.2], [zB - 0.16, yB - 0.34]];
    const nx = o.fin >= 1 ? 14 : 8, pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= nx; i++) {
      const u = (i / nx) * 2 - 1, x0 = u * liDash * 0.5, creux = 0.07 * u * u + (u > 0.15 ? 0.03 * Math.min(1, (u - 0.15) / 0.3) : 0);
      for (const [z0, y0] of profil) {
        const z = z0 - creux * Math.min(1, Math.max(0, (z0 - zAv) / 0.2));
        const maxY = decouvert && z > c.zHaut ? y0 : plafond(z, Math.abs(x0)) - 0.05;
        const y = Math.max(yPl + 0.1, Math.min(y0 - 0.012 * u * u, maxY));
        const limX = Math.max(0.1, demiInt(z, y, 0.095) - 0.02);
        const x = Math.sign(x0) * Math.min(Math.abs(x0), limX);
        pos.push(x, y, z);
      }
    }
    const np = profil.length;
    for (let i = 0; i < nx; i++) for (let j = 0; j < np - 1; j++) { const a = i * np + j, b = a + np; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    so.geo(g, M.PLASTIQUE, GARNI === 0x3a3630 ? 0x2c2a27 : 0x1c1d21);
    // Bandeau décoratif et aérateurs bornés à la largeur réelle de la planche.
    const wBand = Math.max(0.3, Math.min(liDash * 0.92, demiInt(zB + 0.01, yB - 0.065, 0.1) * 2 - 0.04));
    const yBand = Math.min(yB - 0.065, plafond(zB, wBand * 0.5) - 0.06);
    so.geo(new THREE.BoxGeometry(wBand, 0.018, 0.012), o.ancien ? M.TISSU : M.ALU, o.ancien ? 0x6d4526 : ALU, place(0, yBand, zB + 0.004, -0.15));
    const aerX = Math.min(liDash * 0.42, wBand * 0.44);
    for (const x of [-aerX, Math.min(aerX - 0.08, xC + 0.28), aerX]) {
      if (Math.abs(x) + 0.065 > demiInt(zB, yB - 0.035, 0.1)) continue;
      so.geo(galet(0.11, 0.046, 0.02, 0.01, 1), M.PLASTIQUE, 0x08090a, place(x, Math.min(yB - 0.035, plafond(zB - 0.01, Math.abs(x) + 0.05) - 0.05), zB - 0.005 - 0.05 * (x / Math.max(0.2, liDash * 0.5)) ** 2, -0.15));
    }
    const wGant = Math.min(0.34, Math.max(0.14, demiInt(zB - 0.08, yB - 0.2, 0.1) - Math.abs(xC) * 0.5));
    so.geo(galet(wGant, 0.11, 0.03, 0.015, 1), M.PLASTIQUE, NOIR, place(Math.min(demiInt(zB - 0.08, yB - 0.2, 0.1) - wGant * 0.5 - 0.02, -xC), yB - 0.2, zB - 0.085, -0.5));
  }

  // Combiné : casquette, fond, deux cadrans et afficheur numérique central (strictement sous le pare-brise et au-dessus de la planche).
  const cadrans = [new THREE.Vector3(xC - 0.072, yCad, zCad), new THREE.Vector3(xC + 0.072, yCad, zCad)];
  so.geo(new THREE.TorusGeometry(0.165, 0.022, 6, 16, Math.PI).scale(1, 0.58, 1.9), M.PLASTIQUE, 0x17181b, place(xC, yCad - 0.022, zCad - 0.008));
  so.geo(new THREE.BoxGeometry(0.30, 0.125, 0.01), M.PLASTIQUE, 0x050506, place(xC, yCad, zCad - 0.02, -0.12));
  for (const p of cadrans) {
    so.geo(new THREE.CircleGeometry(0.060, 28), M.LAQUE, 0x0b0c0f, place(p.x, p.y, p.z - 0.012));
    so.geo(new THREE.TorusGeometry(0.061, 0.0038, 5, 28), o.ancien ? M.CHROME : M.ALU, o.ancien ? 0xdfe3e8 : 0xb9bdc4, place(p.x, p.y, p.z - 0.01));
    for (let k = 0; k <= 8; k++) {
      const a = 3.93 - (k / 8) * 4.71, rouge = p === cadrans[0] && k >= 7, mat = place(p.x + Math.cos(a) * 0.049, p.y + Math.sin(a) * 0.049, p.z + 0.004, 0, 0, a);
      so.geo(new THREE.BoxGeometry(0.011, 0.0035, 0.002), M.PLASTIQUE, rouge ? 0xff4030 : 0xe8edf4, mat);
      lum.geo(new THREE.BoxGeometry(0.012, 0.004, 0.002), 0, rouge ? 0xff4a36 : 0xdfe9ff, mat.clone().setPosition(p.x + Math.cos(a) * 0.049, p.y + Math.sin(a) * 0.049, p.z + 0.006));
    }
    lum.geo(new THREE.RingGeometry(0.0595, 0.062, 28), 0, 0x3f7dff, place(p.x, p.y, p.z + 0.005));
  }
  so.geo(new THREE.BoxGeometry(0.026, 0.040, 0.004), M.PLASTIQUE, 0x2f5a78, place(xC, yCad, zCad - 0.008));
  lum.geo(new THREE.BoxGeometry(0.024, 0.038, 0.001), 0, 0x2b7fae, place(xC, yCad, zCad - 0.004));

  // Écran central et console.
  const xE = barquette ? 0 : 0.02, zE = Math.max(c.zBaie + 0.22, zB - 0.02);
  const yE = Math.min(yB + (o.ancien ? -0.09 : 0.03), plafond(zE - 0.02, 0.14) - 0.13);
  if (!o.ancien && !barquette) {
    so.geo(galet(0.24, 0.14, 0.018, 0.012, 1), M.LAQUE, 0x050506, place(xE, yE, zE, -0.18, 0.12, 0));
    lum.geo(new THREE.PlaneGeometry(0.215, 0.118), 0, 0x16345f, place(xE + 0.0012, yE, zE + 0.0096, -0.18, 0.12, 0));
    for (let i = 0; i < 3; i++) lum.geo(new THREE.PlaneGeometry(0.055, 0.012), 0, [0x6fd3ff, 0xffffff, 0xffb347][i], place(xE - 0.065 + i * 0.065, yE - 0.036, zE + 0.0102 + 0.007, -0.18, 0.12, 0));
  }
  so.geo(galet(Math.min(0.19, wPlancher * 0.24), 0.19, 0.32, 0.04, seg), M.PLASTIQUE, 0x1a1b1f, place(0, yPl + 0.19, zB + 0.1, -0.5));
  for (const x of [-0.045, 0.045]) { so.geo(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 14), M.ALU, ALU, place(x, yB - 0.2, zB - 0.02, 1.2)); lum.geo(new THREE.RingGeometry(0.02, 0.023, 14), 0, 0xff9a3d, place(x, yB - 0.197, zB - 0.014, 1.2 - Math.PI / 2, 0, 0)); }
  if (!o.electrique) { so.geo(new THREE.CylinderGeometry(0.008, 0.01, 0.14, 8), M.ALU, ALU, place(0.0, yPl + 0.3, zOeil - 0.2, -0.2)); so.geo(new THREE.SphereGeometry(0.026, 12, 8), M.LAQUE, 0x0c0d0f, place(0, yPl + 0.375, zOeil - 0.215)); }
  else so.geo(new THREE.CylinderGeometry(0.035, 0.04, 0.03, 16), M.ALU, ALU, place(0, yPl + 0.3, zOeil - 0.15));
  so.geo(galet(Math.min(0.15, wPlancher * 0.2), 0.06, 0.28, 0.025, seg), M.TISSU, CUIR, place(0, yPl + 0.26, zOeil + 0.12));
  // Console entre les sièges : elle porte le levier et l'accoudoir.
  so.geo(new THREE.BoxGeometry(Math.min(0.12, wPlancher * 0.17), 0.12, 0.26), M.PLASTIQUE, NOIR, place(0, yPl + 0.18, zOeil + 0.12)); so.geo(new THREE.BoxGeometry(Math.min(0.11, wPlancher * 0.16), 0.17, 0.14), M.PLASTIQUE, NOIR, place(0, yPl + 0.17, zOeil - 0.18));

  // Sièges : assise, dossier galbé à bourrelets, appuie-tête — strictement bornés sous le pavillon/lunette et dans les flancs.
  const siege = (x: number, z: number, large: number, banquette = false) => {
    const yA = Math.max(yPl + 0.12, yOeil - (banquette ? 0.78 : 0.74)), incl = banquette ? 0.28 : 0.24;
    const xEdge = Math.abs(x) + large * 0.5;
    let hd = Math.min(banquette ? 0.48 : 0.58, Math.max(0.32, m.h - yA - 0.44));
    // Plafond réel à l'arrière du haut du dossier et au sommet de l'appuie-tête.
    const zTopDe = (hD: number) => z + 0.2 + Math.sin(incl) * hD;
    const limTop = (hD: number, extraH: number, extraZ: number) => {
      if (decouvert) return 99;
      return plafondBoite(z + 0.12, zTopDe(hD) + extraZ, xEdge) - 0.06 - extraH;
    };
    if (!decouvert) {
      const cap = limTop(hd, 0.21, 0.08);
      if (yA + hd > cap) hd = Math.min(hd, Math.max(0.28, cap - yA));
    }
    // Sur les véhicules découverts, borner aussi sous la ceinture arrière si le dossier recule près de zFin.
    if (decouvert && zTopDe(hd) > c.zFin - 0.08) {
      const yDeck = Math.min(m.h - 0.14, t.pied - 0.02);
      hd = Math.min(hd, Math.max(0.30, yDeck - yA));
    }
    const yAssMax = decouvert ? 99 : plafondBoite(z - 0.28, z + 0.18, xEdge) - 0.14;
    const yAss = Math.min(yA, yAssMax);
    const largeSur = Math.max(0.24, Math.min(large, (demiIntPlage(z - 0.26, z + 0.26, yAss + 0.18, 0.095) - Math.abs(x)) * 2));

    so.geo(galet(largeSur, 0.12, 0.46, 0.05, seg), M.TISSU, CUIR, place(x, yAss, z - 0.06, 0.08));
    // Socle et glissières : l'assise repose sur le plancher.
    if (yAss - 0.05 - yPl > 0.03) so.geo(new THREE.BoxGeometry(largeSur * 0.72, yAss - 0.04 - yPl, 0.34), M.PLASTIQUE, 0x141518, place(x, (yAss - 0.04 + yPl) / 2, z - 0.05));
    so.geo(galet(largeSur * 0.96, hd, 0.12, 0.05, seg), M.TISSU, CUIR, place(x, yAss + 0.04 + hd * 0.5, z + 0.18 + Math.sin(incl) * hd * 0.5, incl));
    if (!banquette) for (const sx of [-1, 1]) {
      const xB = x + sx * (largeSur * 0.5 - 0.02);
      so.geo(galet(0.065, 0.1, 0.4, 0.03, seg), M.TISSU, o.sport ? 0x101114 : CUIR, place(xB, yAss + 0.03, z - 0.06, 0.08));
      so.geo(galet(0.065, hd * 0.78, 0.11, 0.03, seg), M.TISSU, o.sport ? 0x101114 : CUIR, place(xB, yAss + 0.04 + hd * 0.44, z + 0.15 + Math.sin(incl) * hd * 0.44, incl));
    }
    const nb = banquette ? Math.max(2, Math.round(largeSur / 0.48)) : 1;
    const hTete = banquette ? 0.13 : 0.16;
    const yTete = yAss + hd + 0.12;
    const zTete = z + 0.20 + Math.sin(incl) * (hd + 0.1);
    for (let i = 0; i < nb; i++) {
      const xt = x + (nb === 1 ? 0 : ((i + 0.5) / nb - 0.5) * largeSur * 0.85);
      // Appuie-tête posé seulement s'il tient entièrement sous le pavillon / la lunette arrière.
      if (!decouvert && yTete + hTete * 0.55 > plafondBoite(zTete - 0.06, zTete + 0.08, Math.abs(xt) + 0.13) - 0.045) continue;
      so.geo(galet(0.22, hTete, 0.095, 0.04, seg), M.TISSU, CUIR, place(xt, yTete, zTete, incl));
      for (const sx of [-0.045, 0.045]) so.geo(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 6), M.ALU, ALU, place(xt + sx, yTete - 0.1, zTete - Math.sin(incl) * 0.1, incl));
    }
    if (o.ecossais && !banquette) for (let i = -2; i <= 2; i++) so.geo(new THREE.BoxGeometry(0.012, hd * 0.68, 0.004), M.TISSU, i % 2 ? 0xb5121b : 0xd9dadc, place(x + i * 0.045, yAss + 0.04 + hd * 0.45, z + 0.115 + Math.sin(incl) * hd * 0.45, incl));
    if (o.sport && !banquette) so.geo(new THREE.BoxGeometry(largeSur * 0.48, 0.02, 0.004), M.TISSU, ACCENT, place(x, yAss + hd * 0.86, z + 0.11 + Math.sin(incl) * hd * 0.86, incl));
  };
  siege(xC, zSiege, largSiege);
  siege(-xC, zSiege, largSiege);

  // Banquette arrière : uniquement sur caisses fermées >= 3 places, placée SOUS le pavillon (jamais dans la lunette fastback).
  if (o.places > 2 && !decouvert) {
    const zBanq = Math.min(c.zFin - 0.24, Math.min(zAr - 0.42, zSiege + 0.78));
    if (zBanq - zSiege >= 0.50) {
      const zHautDoss = zBanq + 0.2 + 0.28 * 0.44;
      const yA = Math.max(yPl + 0.12, yOeil - 0.78);
      const yCap = plafondBoite(zBanq + 0.05, zHautDoss + 0.1, 0.52) - 0.06;
      if (yCap - yA > 0.36) {
        const demiBanq = Math.max(0.32, Math.min(demiIntPlage(zBanq - 0.15, zHautDoss + 0.06, yA + 0.28, 0.095) - 0.02, li * 0.46));
        siege(0, zBanq, demiBanq * 2, true);
      }
    }
  }

  // Contre-portes : panneau, accoudoir et poignée, strictement à l'intérieur des flancs sur toute leur longueur.
  for (const s of [-1, 1]) {
    const z0 = zAv + 0.12, z1 = Math.max(z0 + 0.3, Math.min(zAr - 0.06, ca.zPorteAr + 0.22)), zc = (z0 + z1) / 2;
    const hMax = Math.min(carene.haut(zc) - 0.04, plafondBoite(z0, z1, demiIntPlage(z0, z1, yPl + 0.3, 0.095)) - 0.05);
    const hP = Math.max(0.22, hMax - yPl - 0.04);
    const xP = Math.max(0.22, demiIntPlage(z0, z1, yPl + hP * 0.5, 0.095) - 0.025);
    so.geo(galet(0.045, hP, z1 - z0, 0.02, 1), M.TISSU, GARNI, place(s * xP, yPl + hP * 0.5 + 0.02, zc));
    so.geo(galet(0.08, 0.045, (z1 - z0) * 0.52, 0.02, 1), M.TISSU, CUIR, place(s * (xP - 0.035), yPl + hP * 0.56, Math.min(z1 - 0.2, zOeil + 0.05)));
    so.geo(new THREE.BoxGeometry(0.012, 0.02, 0.085), M.ALU, ALU, place(s * (xP - 0.028), yPl + hP * 0.72, Math.max(z0 + 0.15, zOeil - 0.18)));
    lum.geo(new THREE.BoxGeometry(0.004, 0.006, (z1 - z0) * 0.55), 0, 0x3f7dff, place(s * (xP - 0.026), yPl + hP * 0.78, zc));
  }

  // Rétroviseur intérieur central collé en haut du pare-brise (strictement sous le pavillon).
  if (!barquette) {
    const zR = decouvert ? c.zHaut + 0.035 : c.zHaut + 0.07;
    const yR = decouvert ? m.h - 0.03 - 0.075 : Math.min(plafond(zR - 0.02, 0.12) - 0.095, yOeil + 0.12);
    const tige = decouvert ? 0.05 : Math.max(0.05, plafond(zR, 0) - 0.02 - yR - 0.01); so.geo(new THREE.BoxGeometry(0.018, tige, 0.018), M.PLASTIQUE, NOIR, place(0, yR + 0.01 + tige / 2, zR));
    so.geo(galet(0.21, 0.06, 0.024, 0.01, 1), M.LAQUE, NOIR, place(0, yR, zR));
    so.geo(new THREE.BoxGeometry(0.19, 0.048, 0.004), M.CHROME, 0x8fa0b0, place(0, yR, zR + 0.013));
  }

  // Tablette arrière et cloison arrière (bornées sous le pavillon/lunette et dans les flancs).
  if (t.corps === "tricorps" && o.places > 2 && c.zPied - zAr > 0.08) {
    const zTab = (zAr + c.zPied) / 2, yTab = Math.min(carene.haut(c.zPied) - 0.07, plafondBoite(zAr, c.zPied, 0.45) - 0.06);
    const wTab = Math.max(0.3, demiIntPlage(zAr, c.zPied, yTab, 0.1) * 2 - 0.08);
    if (yTab > yPl + 0.2) so.geo(new THREE.BoxGeometry(wTab, 0.02, Math.max(0.05, c.zPied - zAr)), M.TISSU, GARNI, place(0, yTab, zTab));
  }
  {
    const wCl = Math.max(0.3, demiInt(zAr + 0.02, yPl + 0.3, 0.1) * 2 - 0.06);
    const yClTop = Math.min(carene.haut(zAr) - 0.06, plafond(zAr + 0.04, wCl * 0.48) - 0.06);
    const hCl = Math.max(0.18, yClTop - yPl - 0.02);
    so.geo(new THREE.BoxGeometry(wCl, hCl, 0.04), M.TISSU, TAPIS, place(0, yPl + hCl * 0.5 + 0.01, zAr + 0.01));
  }

  // Pédalier.
  for (const [dx, ht] of (o.electrique ? [[0.06, 0.1], [0.16, 0.12]] : [[-0.09, 0.08], [0.03, 0.08], [0.15, 0.12]]) as [number, number][]) {
    if (Math.abs(xC + dx) < demiInt(zB - 0.02, yPl + 0.17, 0.1)) {
      so.geo(new THREE.BoxGeometry(0.055, ht, 0.015), M.ALU, 0x8a8f98, place(xC + dx, yPl + 0.17, zB - 0.02, -0.5));
      const bas = yPl + 0.16, top = Math.max(bas + 0.06, yB - 0.12), dz = 0.05, lt = Math.hypot(top - bas, dz);
      so.geo(new THREE.BoxGeometry(0.014, lt, 0.012), M.LAQUE, NOIR, place(xC + dx, (bas + top) / 2, zB - 0.035 - dz / 2, -Math.atan2(dz, top - bas)));
    }
  }

  // Volant : jante, moyeu, trois branches ; méplat en bas sur les sportives. Aligné sur la visée œil → cadrans.
  const vo = new Soupe(), R = o.ancien ? 0.185 : 0.178, inclVolant = 0.36;
  const jante = new THREE.TorusGeometry(R, o.ancien ? 0.011 : 0.016, 8, o.fin >= 1 ? 32 : 18);
  if (o.meplat) { const p = jante.getAttribute("position"); for (let i = 0; i < p.count; i++) if (p.getY(i) < -R * 0.78) p.setY(i, -R * 0.78 + (p.getY(i) + R * 0.78) * 0.25); jante.computeVertexNormals(); }
  vo.geo(jante, M.TISSU, o.ancien ? 0x5a3a22 : 0x101114);
  vo.geo(galet(0.1, 0.075, 0.035, 0.025, 2), M.PLASTIQUE, 0x17181b, place(0, -0.005, 0.012));
  for (const a of o.ancien ? [0, 2.094, 4.189] : [0.12, Math.PI - 0.12, -Math.PI / 2]) vo.geo(new THREE.BoxGeometry(R - 0.04, o.ancien ? 0.012 : 0.03, 0.012), o.ancien ? M.CHROME : M.PLASTIQUE, o.ancien ? 0xdfe3e8 : 0x1b1c20, place(Math.cos(a) * (R / 2 + 0.01), Math.sin(a) * (R / 2 + 0.01), 0.008, 0, 0, a));
  if (o.sport) vo.geo(new THREE.BoxGeometry(0.014, 0.03, 0.004), M.TISSU, 0xb5121b, place(0, R, 0.016));
  const ai = new Soupe();
  ai.geo(new THREE.BoxGeometry(0.047, 0.004, 0.003), M.PLASTIQUE, 0xff5a2c, place(0.018, 0, 0));
  ai.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 12).rotateX(Math.PI / 2), M.PLASTIQUE, 0x0a0a0c);
  const zVol = Math.max(zCad + 0.16, zOeil - 0.42);
  const tVis = (zVol - zOeil) / Math.min(-0.08, zCad - zOeil);
  const yRay = yOeil + (yCad - yOeil) * tVis;
  const yVol = Math.max(yPl + 0.24, yRay - 0.095);
  // Colonne de direction : du moyeu jusque dans la planche.
  { const a = new THREE.Vector3(xC, yVol, zVol), b = new THREE.Vector3(xC, Math.min(yVol - 0.04, yB - 0.06), zB - 0.06), l = a.distanceTo(b); so.geo(new THREE.CylinderGeometry(0.026, 0.034, l, 8), M.PLASTIQUE, NOIR, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b).normalize()), new THREE.Vector3(1, 1, 1))); }
  return {
    fixe: geometries(so).opaque, volant: geometries(vo).opaque, posVolant: new THREE.Vector3(xC, yVol, zVol), inclVolant,
    aiguille: geometries(ai).opaque, cadrans, nuit: geometries(lum).opaque, oeil: [xC, yOeil, zOeil],
  };
}
