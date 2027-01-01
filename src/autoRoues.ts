// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Roues : pneu à flancs et bande de roulement, jante à branches selon le style, disque de frein et étrier. */
import * as THREE from "three";
import { geometries } from "./autoCaisse.ts";
import { M, Soupe } from "./autoCoque.ts";
import type { Jante } from "./autoStyles.ts";

/** Surface de révolution autour de l'axe X : profil [rayon, x]. Préserve les arêtes vives (> 45°) tout en lissant la révolution. */
function tour(profil: [number, number][], seg: number, dehors = true): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], n = profil.length;
  // Normale 2D (nr, nx) de chaque segment du profil.
  const segN: [number, number][] = [];
  for (let j = 0; j < n - 1; j++) {
    const dr = profil[j + 1][0] - profil[j][0], dx = profil[j + 1][1] - profil[j][1];
    const l = Math.hypot(dr, dx) || 1;
    // Sens "dehors" vérifié pour matcher le winding (a, b, a+1) de la boucle d'origine.
    segN.push(dehors ? [dx / l, -dr / l] : [-dx / l, dr / l]);
  }
  const cosSeuil = Math.cos(Math.PI / 4); // ~45°
  const pushVert = (r: number, x: number, nr: number, nx: number, ca: number, sa: number) => {
    pos.push(x, r * ca, r * sa);
    nor.push(nx, nr * ca, nr * sa);
  };
  for (let j = 0; j < n - 1; j++) {
    const [r0, x0] = profil[j], [r1, x1] = profil[j + 1];
    const [nrS, nxS] = segN[j];
    // Lisse avec le segment voisin uniquement si l'angle est doux (<= 45°).
    let nr0 = nrS, nx0 = nxS;
    if (j > 0 && segN[j - 1][0] * nrS + segN[j - 1][1] * nxS > cosSeuil) {
      const mx = nxS + segN[j - 1][1], mr = nrS + segN[j - 1][0], l = Math.hypot(mr, mx) || 1;
      nr0 = mr / l; nx0 = mx / l;
    }
    let nr1 = nrS, nx1 = nxS;
    if (j < n - 2 && segN[j + 1][0] * nrS + segN[j + 1][1] * nxS > cosSeuil) {
      const mx = nxS + segN[j + 1][1], mr = nrS + segN[j + 1][0], l = Math.hypot(mr, mx) || 1;
      nr1 = mr / l; nx1 = mx / l;
    }
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      if (dehors) {
        pushVert(r0, x0, nr0, nx0, c0, s0); pushVert(r0, x0, nr0, nx0, c1, s1); pushVert(r1, x1, nr1, nx1, c0, s0);
        pushVert(r0, x0, nr0, nx0, c1, s1); pushVert(r1, x1, nr1, nx1, c1, s1); pushVert(r1, x1, nr1, nx1, c0, s0);
      } else {
        pushVert(r0, x0, nr0, nx0, c0, s0); pushVert(r1, x1, nr1, nx1, c0, s0); pushVert(r0, x0, nr0, nx0, c1, s1);
        pushVert(r0, x0, nr0, nx0, c1, s1); pushVert(r1, x1, nr1, nx1, c0, s0); pushVert(r1, x1, nr1, nx1, c1, s1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Branche : prisme effilé du moyeu à la jante, face visible vers +x. Sections [rayon, demi-largeur, x de la face, angle]. */
function branche(sections: [number, number, number, number][], ep: number, face = false): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  sections.forEach(([r, w, x, a]) => {
    const c = Math.cos(a), s = Math.sin(a);
    // Quatre sommets par section : face avant gauche/droite (chanfreinée), dos gauche/droite.
    for (const [dw, dx] of [[-w * 0.72, 0], [w * 0.72, 0], [-w, -ep], [w, -ep]]) pos.push(x + dx, r * c - dw * s, r * s + dw * c);
  });
  for (let i = 0; i < sections.length - 1; i++) {
    const a = i * 4, b = a + 4;
    idx.push(a, b + 1, a + 1, a, b, b + 1); if (face) continue; // simple face usinée posée sur une branche : ni chants ni dos
    idx.push(a + 2, b, a, a + 2, b + 2, b, a + 1, b + 3, a + 3, a + 1, b + 1, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const plat = g.toNonIndexed(); plat.computeVertexNormals();
  return plat;
}

const cache = new Map<string, THREE.BufferGeometry>(), cleRoue = (r: number, l: number, style: Jante, couleur: number, fin: number, ancien: boolean) => `${r.toFixed(3)}|${l.toFixed(3)}|${style}|${couleur}|${fin}|${ancien}`;
/** Range une roue bâtie ailleurs (`usine.ts`). */
export function rangerRoue(g: THREE.BufferGeometry, r: number, l: number, style: Jante, couleur: number, fin = 1, ancien = false) { const c = cleRoue(r, l, style, couleur, fin, ancien); if (!cache.has(c)) cache.set(c, g); }

/** Part de la jante dans la roue : un pneu large de sportive a le flanc mince, celui d'une citadine reste haut. */
const jantePart = (l: number) => Math.min(0.76, Math.max(0.66, 0.67 + (l - 0.195) * 1.4));
/** Roue complète d'axe X, face visible vers +x. `fin` : 1 pour le joueur, moins pour la circulation. */
export function geoRoue(r: number, l: number, style: Jante, couleur: number, fin = 1, ancien = false): THREE.BufferGeometry {
  const cle = cleRoue(r, l, style, couleur, fin, ancien), deja = cache.get(cle);
  if (deja) return deja;
  const so = new Soupe(), seg = fin >= 1 ? 32 : 16, d = l / 2, rj = r * (ancien || style === "tole" || style === "six" || style === "crampons" ? 0.62 : style === "eclats" || style === "vrille" || style === "octave" ? 0.76 : jantePart(l)), GOMME = 0x131315;
  // Pneu : flanc intérieur, épaule, bande de roulement rainurée, épaule, flanc extérieur bombé.
  const e = Math.min(0.03, (r - rj) * 0.35);
  const bande: [number, number][] = fin >= 1
    ? [[r - e * 0.55, -d + e * 0.4], [r, -d + e], [r, -d * 0.4], [r - 0.007, -d * 0.33], [r, -d * 0.26], [r, d * 0.26], [r - 0.007, d * 0.33], [r, d * 0.4], [r, d - e], [r - e * 0.55, d - e * 0.4]]
    : [[r - e * 0.55, -d + e * 0.4], [r, -d + e], [r, d - e], [r - e * 0.55, d - e * 0.4]];
  so.geo(tour([[rj, -d * 0.86], [rj + (r - rj) * 0.5, -d], ...bande, [rj + (r - rj) * 0.5, d + 0.004], [rj + 0.004, d * 0.9], [rj, d * 0.84]], seg), M.GOMME, GOMME);
  // Jante : rebord, puits et fond.
  const fonce = new THREE.Color(couleur).multiplyScalar(0.55).getHex();
  so.geo(tour([[rj, d * 0.84], [rj + 0.004, d * 0.9], [rj - 0.012, d * 0.9], [rj - 0.02, d * 0.7]], seg), M.ALU, couleur);
  so.geo(tour([[rj - 0.02, d * 0.7], [rj - 0.035, -d * 0.6], [r * 0.2, -d * 0.6]], seg), M.ALU, fonce);
  // Disque de frein derrière les branches.
  if (fin >= 1 && style !== "eclats") so.geo(tour([[r * 0.2, d * 0.12], [rj * 0.8, d * 0.12], [rj * 0.8, d * 0.02]], 28, false), M.FONTE, 0x8d9197);
  const xf = d * 0.8, r0 = r * 0.13, r1 = rj - 0.012, ep = Math.max(0.02, l * 0.12), TAU = Math.PI * 2;
  const rayons = (n: number, w0: number, w1: number, creux: number, vrille = 0, dec = 0) => {
    for (let i = 0; i < n; i++) {
      const a = dec + (i / n) * TAU;
      so.geo(branche([[r0, w0, xf - creux, a], [(r0 + r1) / 2, (w0 + w1) / 2, xf - creux * 0.45, a + vrille * 0.5], [r1, w1, xf, a + vrille]], ep), M.ALU, couleur);
    }
  };
  if (style === "tole") {
    // Roue en tôle : voile embouti et enjoliveur chromé.
    so.geo(tour([[r1 + 0.012, xf - 0.012], [r1 * 0.8, xf - 0.03], [r1 * 0.55, xf - 0.012], [r * 0.2, xf - 0.02]], seg), M.FONTE, couleur);
    so.geo(tour([[r * 0.3, xf - 0.012], [r * 0.24, xf + 0.012], [0.001, xf + 0.02]], Math.min(seg, 20)), M.CHROME, 0xd9dde2);
  } else if (style === "pleine") {
    so.geo(tour([[r1 + 0.012, xf], [r1 * 0.6, xf - 0.012], [r0, xf - 0.004]], seg), M.ALU, couleur);
    rayons(7, r * 0.03, r * 0.05, 0.004, 0.35);
  } else if (style === "trous") {
    // Cinq trous diamantés (façon Tarn Sport) : anneau usiné et 5 larges pétales propres sans chevauchement.
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      so.geo(branche([[r0 * 1.45, r * 0.08, xf - 0.014, a], [r1 * 0.62, r * 0.145, xf - 0.008, a + 0.05], [r1 * 0.96, r * 0.165, xf + 0.001, a + 0.1]], ep * 0.85), M.ALU, couleur);
      so.geo(branche([[r0 * 1.5, r * 0.032, xf - 0.008, a + 0.01], [r1 * 0.65, r * 0.058, xf - 0.001, a + 0.05], [r1 * 0.96, r * 0.052, xf + 0.004, a + 0.09]], ep * 0.35), M.CHROME, 0xe4e8ed);
    }
  } else if (style === "hublots") {
    // Voile plein percé de huit trous ronds contre le rebord (15 pouces des petites sportives d'époque).
    const n = fin >= 1 ? 10 : 6, voile = new THREE.Shape().absarc(0, 0, r1 + 0.004, 0, TAU, false), rt = r1 * 0.165;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, d0 = r1 * 0.775, trou = new THREE.Path(), pt = (k: number) => { const b = (k / n) * TAU, u = d0 + Math.cos(b) * rt * 1.08, w = Math.sin(b) * rt * 0.98; return new THREE.Vector2(u * Math.cos(a) - w * Math.sin(a), u * Math.sin(a) + w * Math.cos(a)); }; trou.setFromPoints(Array.from({ length: n }, (_, k) => pt(k))); voile.holes.push(trou); }
    so.geo(new THREE.ExtrudeGeometry(voile, { depth: 0.016, bevelEnabled: false, curveSegments: seg / 2 }).rotateY(Math.PI / 2).translate(xf - 0.026, 0, 0), M.ALU, couleur);
    so.geo(tour([[r1, xf - 0.032], [r0, xf - 0.034]], seg), M.PLASTIQUE, 0x0b0c0e);
    so.geo(tour([[r1 + 0.006, xf - 0.010], [r1 * 0.985, xf - 0.002], [r1 * 0.955, xf - 0.010]], seg), M.ALU, 0xc3c8ce);
    so.geo(tour([[r1 * 0.46, xf - 0.0095], [r0 * 1.75, xf - 0.002], [r0 * 1.5, xf - 0.010]], seg), M.ALU, couleur);
  } else if (style === "lucarnes") {
    // Voile plein en carbone, neuf lucarnes en trapèze contre le rebord et moyeu nu.
    const voile = new THREE.Shape().absarc(0, 0, r1 + 0.004, 0, TAU, false), n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, p = new THREE.Path(), pt = (u: number, b: number) => new THREE.Vector2(Math.cos(a + b) * u, Math.sin(a + b) * u);
      p.setFromPoints([pt(r1 * 0.64, -0.12), pt(r1 * 0.9, -0.2), pt(r1 * 0.92, 0), pt(r1 * 0.9, 0.2), pt(r1 * 0.64, 0.12)]); p.closePath(); voile.holes.push(p);
    }
    so.geo(new THREE.ExtrudeGeometry(voile, { depth: 0.014, bevelEnabled: false, curveSegments: seg / 2 }).rotateY(Math.PI / 2).translate(xf - 0.024, 0, 0), M.LAQUE, couleur);
    so.geo(tour([[r1 + 0.006, xf - 0.006], [r1 * 0.97, xf + 0.002], [r1 * 0.94, xf - 0.010]], seg), M.LAQUE, new THREE.Color(couleur).lerp(new THREE.Color(0xffffff), 0.12).getHex());
  } else if (style === "evasee") {
    // Cinq branches diamantées qui s'évasent vers le bord, flancs sombres.
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      so.geo(branche([[r0, r * 0.085, xf - 0.026, a], [r1 * 0.6, r * 0.085, xf - 0.010, a], [r1, r * 0.165, xf - 0.001, a]], ep), M.LAQUE, 0x1b1d22);
      so.geo(branche([[r0, r * 0.085, xf - 0.022, a], [r1 * 0.6, r * 0.085, xf - 0.006, a], [r1, r * 0.165, xf + 0.003, a]], 0.003), M.ALU, 0xd3d7dc);
    }
  } else if (style === "helice") {
    // Cinq pales doubles et vrillées : fond noir, une arête à la teinte de la jante.
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) {
      const a = (i / 5) * TAU, sec = (d: number, w: number): [number, number, number, number][] => [[r0, r * 0.05 * w, xf - 0.026 + d, a + k * 0.12], [r1 * 0.55, r * 0.05 * w, xf - 0.012 + d, a + k * 0.14 + 0.14], [r1, r * 0.062 * w, xf - 0.001 + d, a + k * 0.22 + 0.34]];
      so.geo(branche(sec(0, 1), ep), M.LAQUE, 0x15171b); so.geo(branche(sec(0.004, 0.4), 0.003, true), M.ALU, couleur);
    }
  } else if (style === "croisillon") {
    // Cinq branches en Y : pied unique, deux doigts diamantés jusqu'au bord.
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) {
      const a = (i / 5) * TAU, sec = (d: number): [number, number, number, number][] => [[r0, r * 0.045, xf - 0.026 + d, a + k * 0.10], [r1 * 0.5, r * 0.034, xf - 0.012 + d, a + k * 0.10], [r1, r * 0.034, xf - 0.001 + d, a + k * 0.36]];
      so.geo(branche(sec(0), ep), M.LAQUE, 0x15171b); so.geo(branche(sec(0.004), 0.003), M.ALU, 0xd3d7dc);
    }
  } else if (style === "ramure") {
    // Dix fins rayons argentés qui se dédoublent à mi-hauteur et rejoignent le bord.
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU, m = r0 + (r1 - r0) * 0.46;
      so.geo(branche([[r0, r * 0.034, xf - 0.030, a], [m, r * 0.027, xf - 0.012, a]], ep), M.ALU, couleur);
      for (const k of [-1, 1]) so.geo(branche([[m - r * 0.03, r * 0.017, xf - 0.0125, a + k * 0.03], [r1, r * 0.019, xf - 0.001, a + k * 0.165]], ep), M.ALU, couleur);
    }
  } else if (style === "bicolore") {
    // Cinq branches doubles noires à face usinée étroite, sur fond noir : la jante alu à deux tons des citadines.
    so.geo(tour([[r1 + 0.01, xf - 0.040], [r0, xf - 0.056]], Math.min(seg, 20)), M.PLASTIQUE, 0x0d0e10);
    so.geo(tour([[r1 + 0.008, xf + 0.004], [r1 * 0.95, xf - 0.004]], seg), M.ALU, 0xd3d7dc);
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) {
      const a = (i / 5) * TAU, sec = (dx: number, w: number): [number, number, number, number][] => [[r0, r * 0.046 * w, xf - 0.022 + dx, a + k * 0.14], [r1 * 0.55, r * 0.038 * w, xf - 0.010 + dx, a + k * 0.17], [r1, r * 0.050 * w, xf - 0.001 + dx, a + k * 0.27]];
      so.geo(branche(sec(0, 1.45), ep), M.LAQUE, 0x15171b); so.geo(branche(sec(0.004, 0.36), 0, true), M.ALU, 0xe6e9ed);
    }
  } else if (style === "vedette") {
    // Étoile : cinq paires de bras qui partent écartés du moyeu et se rejoignent au bord.
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) {
      const a = (i / 5) * TAU;
      so.geo(branche([[r0 * 1.1, r * 0.050, xf - 0.032, a + k * 0.62], [r1 * 0.48, r * 0.042, xf - 0.012, a + k * 0.40], [r1, r * 0.040, xf, a + k * 0.075]], ep), M.ALU, couleur);
    }
  } else if (style === "fourche") {
    // Branches fourchues de la teinte de jante, face éclaircie : pied court puis deux doigts qui rejoignent ceux des voisines.
    const clair = new THREE.Color(couleur).lerp(new THREE.Color(0xd3d7dc), 0.45).getHex();
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) {
      const a = (i / 5) * TAU, sec = (d: number): [number, number, number, number][] => [[r0, r * 0.040, xf - 0.026 + d, a + k * 0.12], [r1 * 0.5, r * 0.030, xf - 0.012 + d, a + k * 0.07], [r1, r * 0.026, xf - 0.001 + d, a + k * 0.30]];
      so.geo(branche(sec(0), ep), M.ALU, couleur); so.geo(branche(sec(0.003), 0.003), M.ALU, clair);
    }
  } else if (style === "tirets") {
    // Voile noir ajouré, dix tirets clairs près du bord.
    so.geo(tour([[r1 + 0.012, xf - 0.010], [r1 * 0.94, xf - 0.004], [r0, xf - 0.020]], seg), M.LAQUE, 0x15171b);
    for (let i = 0; i < 10; i++) so.geo(branche([[r1 * 0.60, r * 0.018, xf + 0.002, (i / 10) * TAU], [r1 * 0.90, r * 0.018, xf + 0.006, (i / 10) * TAU]], 0.008), M.ALU, 0xe6e9ed);
  } else if (style === "eclats") {
    // Grandes roues à flanc bas : dix lames noires brisées près du bord, une sur deux plus large, face usinée ; fond noir plein, qui cache le disque.
    so.geo(tour([[r1 + 0.01, xf - 0.040], [r0, xf - 0.056]], Math.min(seg, 20)), M.PLASTIQUE, 0x0d0e10);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU, k = i % 2 ? 0.6 : 1, sec = (dx: number, w: number): [number, number, number, number][] => [[r0, r * 0.036 * w, xf - 0.026 + dx, a], [r1 * 0.62, r * 0.046 * w, xf - 0.012 + dx, a + 0.02], [r1, r * 0.066 * w, xf - 0.001 + dx, a + 0.13]];
      so.geo(branche(sec(0, 1.25), ep), M.LAQUE, 0x15171b); so.geo(branche(sec(0.003, k), 0, true), M.ALU, 0xd3d7dc);
    }
  } else if (style === "vrille") {
    // Cinq paires de lames vrillées, noires, à arête usinée étroite, sur fond sombre.
    so.geo(tour([[r1 + 0.01, xf - 0.040], [r0, xf - 0.056]], Math.min(seg, 20)), M.PLASTIQUE, 0x0d0e10);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + (i % 2 ? -0.16 : 0), w = i % 2 ? 0.7 : 1, sec = (dx: number, k: number): [number, number, number, number][] => [[r0, r * 0.045 * w * k, xf - 0.026 + dx, a], [r1 * 0.55, r * 0.042 * w * k, xf - 0.010 + dx, a + 0.12], [r1 * 0.80, r * 0.038 * w * k, xf - 0.004 + dx, a + 0.30], [r1, r * 0.034 * w * k, xf - 0.001 + dx, a + 0.56]];
      so.geo(branche(sec(0, 1), ep), M.LAQUE, couleur); if (i % 2 === 0) so.geo(branche(sec(0.003, 0.36), 0, true), M.ALU, 0x9aa2ad);
    }
    so.geo(tour([[r1 + 0.012, xf + 0.004], [r1 * 0.95, xf - 0.006]], seg), M.LAQUE, couleur);
  } else if (style === "crampons") {
    // Tout-terrain : six branches doubles noires, large rebord, et des pavés saillants sur les épaules du pneu.
    so.geo(tour([[r1 + 0.012, xf + 0.004], [r1 * 0.90, xf - 0.006], [r1 * 0.84, xf - 0.040]], seg), M.ALU, couleur);
    for (let i = 0; i < 6; i++) for (const k of [-1, 1]) {
      const a = (i / 6) * TAU;
      so.geo(branche([[r0, r * 0.050, xf - 0.040, a + k * 0.14], [r1 * 0.9, r * 0.050, xf - 0.010, a + k * 0.17]], ep), M.ALU, couleur);
    }
    const n = fin >= 1 ? 15 : 10;
    for (const s of [1]) for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, h = i % 2 ? 0.062 : 0.045;
      so.geo(new THREE.BoxGeometry(0.030, h, (TAU * r * 0.55) / n).translate(0, r - h / 2 - 0.002, 0).rotateX(a).translate(s * (d - 0.008), 0, 0), M.GOMME, 0x1d1d20);
    }
  } else if (style === "sept") rayons(7, r * 0.062, r * 0.052, 0.030);
  else if (style === "muscle60") {
    // Années 60 : cinq branches grises galbées, large bord poli et cabochon chromé.
    for (let i = 0; i < 5; i++) so.geo(branche([[r0, r * 0.105, xf - 0.020, (i / 5) * TAU], [r1 * 0.55, r * 0.062, xf - 0.030, (i / 5) * TAU], [r1 * 0.86, r * 0.075, xf - 0.048, (i / 5) * TAU]], ep), M.ALU, 0x6d737b);
    so.geo(tour([[r1 + 0.012, xf + 0.004], [r1 * 0.93, xf - 0.006], [r1 * 0.84, xf - 0.052]], seg), M.CHROME, 0xd9dde2);
    so.geo(tour([[r * 0.15, xf - 0.022], [r * 0.12, xf + 0.010], [0.001, xf + 0.018]], Math.min(seg, 18)), M.CHROME, 0xd9dde2);
  } else if (style === "boulonnee") {
    // Jante de course en deux pièces : étoile à cinq bras plats, large bord poli cerclé de vis, écrou central.
    for (let i = 0; i < 5; i++) so.geo(branche([[r0, r * 0.100, xf - 0.040, (i / 5) * TAU], [r1 * 0.55, r * 0.086, xf - 0.034, (i / 5) * TAU], [r1 * 0.84, r * 0.120, xf - 0.034, (i / 5) * TAU]], ep), M.ALU, couleur);
    so.geo(tour([[r1 + 0.012, xf + 0.004], [r1 * 0.95, xf - 0.004], [r1 * 0.88, xf - 0.032], [r1 * 0.78, xf - 0.036]], seg), M.CHROME, 0xd9dde2);
    if (fin >= 1) for (let i = 0; i < 10; i++) so.geo(new THREE.BoxGeometry(0.008, 0.008, 0.008).translate(xf - 0.034, Math.cos((i / 10) * TAU) * r1 * 0.83, Math.sin((i / 10) * TAU) * r1 * 0.83), M.FONTE, 0x6d737b);
  } else if (style === "rayons") {
    // Jante à rayons d'époque : voile chromé profond, double nappe croisée de fins rayons et écrou central à trois ailettes.
    so.geo(tour([[r1 + 0.012, xf + 0.008], [r1 * 0.96, xf + 0.002], [r1 * 0.89, xf - 0.024], [r1 * 0.81, xf - 0.032]], seg), M.CHROME, 0xdce0e6);
    const nRay = fin >= 1 ? 14 : 8, wRay = r * 0.011;
    for (let i = 0; i < nRay; i++) {
      const a = (i / nRay) * TAU;
      so.geo(branche([[r0 * 1.15, wRay, xf - 0.008, a], [r1 * 0.93, wRay * 0.9, xf - 0.002, a + 0.46]], 0.006), M.CHROME, 0xdce0e6);
      so.geo(branche([[r0 * 1.25, wRay, xf - 0.044, a + Math.PI / nRay], [r1 * 0.92, wRay * 0.9, xf - 0.018, a + Math.PI / nRay - 0.46]], 0.006), M.CHROME, 0xc3c8ce);
    }
    so.geo(tour([[r0 * 1.5, xf - 0.046], [r0 * 1.3, xf + 0.002], [r0 * 0.72, xf + 0.010], [0.001, xf + 0.014]], Math.min(seg, 18)), M.CHROME, 0xe2e6eb);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      so.geo(branche([[r0 * 0.35, r * 0.022, xf + 0.010, a], [r0 * 1.95, r * 0.016, xf + 0.016, a]], 0.010), M.CHROME, 0xe2e6eb);
    }
  } else if (style === "octave") {
    // Huit branches fines à arête, larges au moyeu et effilées, sur un rebord à double filet.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      so.geo(branche([[r0 * 0.9, r * 0.058, xf - 0.036, a], [r1 * 0.55, r * 0.040, xf - 0.018, a], [r1, r * 0.034, xf - 0.001, a]], ep), M.ALU, couleur);
      so.geo(branche([[r0, r * 0.016, xf - 0.030, a], [r1 * 0.55, r * 0.012, xf - 0.012, a], [r1 * 0.98, r * 0.012, xf + 0.004, a]], 0.004), M.CHROME, 0xaab0b8);
    }
    so.geo(tour([[r1 + 0.004, xf + 0.002], [r1 * 0.965, xf - 0.006], [r1 * 0.94, xf - 0.004]], seg), M.ALU, couleur);
  } else if (style === "galbee") {
    // Cinq larges branches bombées, pincées au milieu et fondues dans le rebord (15 pouces des petites sportives de 1999).
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.31; so.geo(branche([[r0 * 0.9, r * 0.125, xf - 0.026, a], [r1 * 0.58, r * 0.100, xf - 0.008, a], [r1 * 0.84, r * 0.125, xf - 0.002, a], [r1 + 0.003, r * 0.215, xf - 0.003, a]], ep), M.ALU, couleur); }
    so.geo(tour([[r1 + 0.006, xf + 0.002], [r1 * 0.97, xf - 0.004], [r1 * 0.93, xf - 0.008]], seg), M.ALU, couleur);
  } else if (style === "cinq") rayons(5, r * 0.12, r * 0.1, 0.035);
  else if (style === "six") rayons(6, r * 0.13, r * 0.12, 0.02);
  else if (style === "cinqDouble") { rayons(5, r * 0.038, r * 0.034, 0.035, 0.12, -0.13); rayons(5, r * 0.038, r * 0.034, 0.035, -0.12, 0.13); }
  else if (style === "multi") rayons(fin >= 1 ? 12 : 8, r * 0.028, r * 0.03, 0.03);
  else if (style === "turbine") rayons(fin >= 1 ? 9 : 7, r * 0.05, r * 0.07, 0.03, 0.42);
  else { rayons(6, r * 0.045, r * 0.03, 0.035, 0.2, -0.05); rayons(6, r * 0.045, r * 0.03, 0.035, -0.2, 0.05); }
  if (style !== "tole" && style !== "rayons") {
    // Moyeu, cache central et 5 écrous chromés.
    so.geo(tour([[r0 * 1.7, xf - 0.06], [r0 * 1.55, xf - 0.036], [r0 * 0.8, xf - 0.03], [0.001, xf - 0.03]], Math.min(seg, 18)), M.ALU, couleur);
    so.geo(tour([[r0 * 0.78, xf - 0.03], [r0 * 0.7, xf - 0.024], [0.001, xf - 0.023]], Math.min(seg, 14)), M.LAQUE, 0x17181b);
    if (fin >= 1) {
      const nEcrous = style === "six" ? 6 : style === "hublots" ? 4 : 5, rEcrou = r0 * 1.24;
      for (let i = 0; i < nEcrous; i++) {
        const a = (i / nEcrous) * TAU;
        so.geo(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 6).rotateZ(Math.PI / 2).translate(xf - 0.031, Math.cos(a) * rEcrou, Math.sin(a) * rEcrou), M.CHROME, 0xd9dde2);
      }
    }
  }
  const g = geometries(so).opaque;
  g.userData.partage = true;
  cache.set(cle, g);
  return g;
}

/** Étrier de frein, fixe : placé à l'avant ou à l'arrière du disque. */
export function geoEtrier(r: number, l: number, sportif: boolean, sens: number, teinte = sportif ? 0xc8161c : 0x3a3d44): THREE.BufferGeometry {
  const cle = `e${r.toFixed(3)}|${l.toFixed(3)}|${teinte}|${sens}`, deja = cache.get(cle);
  if (deja) return deja;
  const so = new Soupe(), rj = r * jantePart(l);
  const g0 = new THREE.BoxGeometry(0.05, rj * 0.62, rj * 0.3).translate(l * 0.1, 0, sens * rj * 0.66);
  so.geo(g0, M.LAQUE, teinte);
  const g = geometries(so).opaque;
  g.userData.partage = true;
  cache.set(cle, g);
  return g;
}
