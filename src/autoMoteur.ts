// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Moteur sous le capot : bloc dessiné d'après l'architecture écrite dans la fiche (« V8 4.0 biturbo • Propulsion »), posé à l'avant,
 * au centre ou à l'arrière selon le type de caisse, et mis à l'échelle pour tenir sous la tôle. Il forme la pièce détachable « moteur ».
 */
import * as THREE from "three";
import type { Caisse } from "./autoCaisse.ts";
import { M, P } from "./autoCoque.ts";
import { typeDe } from "./autoGabarits.ts";

const NOIR = 0x101114, FONTE = 0x4a4d53, ALU = 0xa9aeb5, DURITE = 0x16171a, ORANGE = 0xf07a18;
export type Disposition = "ligne" | "v" | "plat" | "electrique";
export interface Bloc { disposition: Disposition; cylindres: number; turbos: number; compresseur: boolean; travers: boolean; place: "avant" | "central" | "arriere" }

/** Lit l'architecture : une seule source pour le texte, le son et le bloc dessiné. */
export function blocDe(architecture: string, type: string): Bloc {
  const a = architecture.toLowerCase(), v = /\b[vw](\d+)/.exec(a), n = /(\d+) ?cyl/.exec(a), plat = /(?:boxer|flat)[ -]?(\d+)/.exec(a);
  const electrique = /[ée]lectrique|moteurs?\b.*ch\b/.test(a) && !v && !n && !plat;
  const disposition: Disposition = electrique ? "electrique" : v ? "v" : plat ? "plat" : "ligne", cylindres = electrique ? 0 : +(v?.[1] ?? plat?.[1] ?? n?.[1] ?? 4);
  return {
    disposition, cylindres, turbos: /quadriturbo/.test(a) ? 4 : /biturbo/.test(a) ? 2 : /turbo/.test(a) ? 1 : 0, compresseur: /compresseur/.test(a),
    // Traction à moteur en ligne (ou central arrière transversal) : le bloc est posé en travers.
    travers: disposition === "ligne" && cylindres <= 5 && (!/propulsion/.test(a) || /central/.test(a)),
    place: type === "supercar" || /central/.test(a) ? "central" : type.startsWith("moteurArriere") || /arrière/.test(a) ? "arriere" : "avant",
  };
}

export function poserMoteur(ca: Caisse, architecture: string) {
  const { so, carene, c, t, m } = ca, b = blocDe(architecture, typeDe(m)), p = new THREE.Vector3();
  const barquette = t.corps === "barquette", yB = t.garde + 0.05;
  const dessus = (z: number, x: number) => carene.surDessus(z, x, p).y;
  // Baie disponible, entre les passages de roue et sous la tôle.
  const [z0, z1] = b.place === "avant" ? [c.zAv + Math.min(0.30, (c.zBaie - c.zAv) * 0.28), c.zBaie - 0.03] : b.place === "central" ? [c.zEssAr - 0.62, Math.min(c.zEssAr + 0.32, c.zAr - 0.24)] : [c.zEssAr + 0.02, c.zAr - 0.16];
  let demi = Infinity;
  for (let i = 0; i <= 6; i++) { const z = z0 + ((z1 - z0) * i) / 6; demi = Math.min(demi, carene.flanc(z, yB + 0.2) - 0.05, barquette ? 9 : Math.max(0.14, carene.demi(c.zEssAv) - 0.46), barquette ? 9 : Math.max(0.14, carene.demi(c.zEssAr) - 0.46)); }
  demi = Math.max(0.12, demi);
  const baie = (g: THREE.BufferGeometry, mat: number, coul: number, x: number, y: number, z: number) => so.geo(g, mat, coul, new THREE.Matrix4().makeTranslation(x, y, z));
  // Cuve sombre : fond, tablier et joues, pour qu'un capot ouvert ne donne pas sur le vide.
  const L = z1 - z0, haut = Math.max(0.12, Math.min(dessus(z0, demi), dessus(z1, demi), dessus((z0 + z1) / 2, demi)) - yB - 0.07);
  baie(new THREE.BoxGeometry(demi * 2, 0.02, L), M.PLASTIQUE, NOIR, 0, yB, (z0 + z1) / 2);
  for (const s of [-1, 1]) baie(new THREE.BoxGeometry(0.015, haut, L), M.PLASTIQUE, 0x1b1c20, s * demi, yB + haut / 2, (z0 + z1) / 2);
// Tablier : il monte jusqu'à la tôle sur toute la largeur, sinon on verrait la planche de bord par-dessous.
  const zT = b.place === "avant" ? c.zBaie - 0.022 : z0, sensT = b.place === "avant" ? -1 : 1, wT = carene.flanc(zT, carene.haut(zT)) - 0.03, S9 = (x: number, y: number) => [x, y, zT, 0, 0, sensT, 0, 0, 0];
  // Moteur central : le tablier passe entre les montants, il doit rester en deçà des vitres qui rentrent vers le pavillon.
  const crete = (x: number) => { const toit = dessus(zT, x) - 0.014, ceinture = carene.haut(zT); let y = toit; while (y > ceinture && carene.vitre(zT, y) - 0.03 < Math.abs(x)) y -= 0.01; return Math.min(toit, Math.max(y, Math.min(toit, ceinture - 0.02))); };
  for (let i = 0; i < 24; i++) { const x0 = -wT + (wT * i) / 12, x1 = x0 + wT / 12, h0 = crete(x0), h1 = crete(x1); so.facette(S9(x0, yB), S9(x1, yB), S9(x1, h1), M.PLASTIQUE, 0x1b1c20); so.facette(S9(x0, yB), S9(x1, h1), S9(x0, h0), M.PLASTIQUE, 0x1b1c20); }

  // Bloc dans son repère : vilebrequin selon z, avant du moteur vers -z, carter au sol.
  const pieces: { g: THREE.BufferGeometry; mat: number; coul: number }[] = [], M4 = new THREE.Matrix4(), E = new THREE.Euler();
  const mettre = (g: THREE.BufferGeometry, mat: number, coul: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { g.applyMatrix4(M4.makeRotationFromEuler(E.set(rx, ry, rz)).setPosition(x, y, z)); pieces.push({ g, mat, coul }); };
  const boite = (l: number, h: number, pr: number) => new THREE.BoxGeometry(l, h, pr), rond = (r: number, h: number, n = 10) => new THREE.CylinderGeometry(r, r, h, n);
  // Dès huit cylindres les tuyaux se comptent par dizaines : section plus simple, à quelques centimètres de rayon cela ne se voit pas.
  const gros = b.cylindres >= 8, tores: [number, number] = b.turbos > 2 ? [5, 9] : [7, 12];
  const tuyau = (pts: [number, number, number][], r: number, mat: number, coul: number) => pieces.push({ g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), gros ? pts.length + 1 : pts.length * 2, r, gros ? 4 : 6), mat, coul });
  const teinte = [0x17181b, 0x9c1f1c, 0x2a2c31, 0x1d3f77][[...m.id].reduce((s, x) => s + x.charCodeAt(0), 0) % 4];
  const turbo = (x: number, y: number, z: number) => { mettre(new THREE.TorusGeometry(0.052, 0.03, ...tores), M.FONTE, FONTE, x, y, z); mettre(new THREE.TorusGeometry(0.046, 0.026, ...tores), M.ALU, ALU, x, y, z - 0.09); mettre(rond(0.03, 0.12), M.FONTE, FONTE, x, y, z - 0.04, Math.PI / 2); mettre(rond(0.034, 0.05), M.ALU, ALU, x, y, z - 0.13, Math.PI / 2); };
  if (b.disposition === "electrique") {
    mettre(rond(0.15, 0.34, 16), M.ALU, ALU, 0, 0.17, 0, 0, 0, Math.PI / 2);
    for (let i = -3; i <= 3; i++) mettre(rond(0.158, 0.012, 16), M.ALU, 0x8d9299, i * 0.045, 0.17, 0, 0, 0, Math.PI / 2);
    mettre(boite(0.2, 0.24, 0.3), M.ALU, 0x8d9299, 0.27, 0.16, 0.02);
    mettre(boite(0.52, 0.09, 0.36), M.ALU, 0xc3c7cc, 0.02, 0.38, 0); mettre(boite(0.36, 0.02, 0.24), M.PLASTIQUE, NOIR, 0.02, 0.435, 0);
    for (const x of [-0.14, -0.07, 0]) tuyau([[x, 0.38, -0.17], [x - 0.02, 0.36, -0.24], [x - 0.05, 0.22, -0.2], [x - 0.05, 0.17, -0.12]], 0.013, M.PLASTIQUE, ORANGE);
  } else {
    const rangs = b.disposition === "ligne" ? b.cylindres : Math.ceil(b.cylindres / 2), pas = b.cylindres >= 12 ? 0.082 : 0.098, Lb = rangs * pas + 0.07, za = -Lb / 2;
    const angle = b.disposition === "v" ? Math.PI / 4 : b.disposition === "plat" ? Math.PI / 2 : 0, bancs = angle ? [-1, 1] : [0], plat = b.disposition === "plat";
    const yV = plat ? 0.2 : 0.17;
    mettre(boite(0.2, 0.10, Lb * 0.9), M.LAQUE, NOIR, 0, 0.05, 0);
    mettre(boite(plat ? 0.24 : 0.26, 0.17, Lb), M.FONTE, FONTE, 0, yV, 0);
    for (const s of bancs) {
      // Chaque banc : fût, culasse alu, cache-culbuteurs, puits de bobines, collecteur d'échappement.
      const an = -s * angle, le = plat ? 0.12 : 0.19, dir = (d: number, lat = 0): [number, number] => [-Math.sin(an) * d + Math.cos(an) * lat, yV + Math.cos(an) * d + Math.sin(an) * lat];
      const poser = (l: number, h: number, pr: number, d: number, mat: number, coul: number) => { const [x, y] = dir(d); mettre(boite(l, h, pr), mat, coul, x, y, 0, 0, 0, an); };
      poser(0.17, le, Lb, 0.07 + le / 2, M.FONTE, FONTE); poser(0.18, 0.09, Lb, 0.115 + le, M.ALU, ALU); poser(0.155, 0.05, Lb * 0.96, 0.185 + le, M.LAQUE, teinte);
      const cote = s || 1;
      for (let i = 0; i < rangs; i++) {
        const z = za + 0.035 + pas * (i + 0.5), [bx, by] = dir(0.22 + le);
        mettre(boite(0.045, 0.022, 0.04), M.PLASTIQUE, 0x2b2d32, bx, by, z, 0, 0, an);
        const [ex, ey] = dir(0.11 + le, plat ? -cote * 0.09 : cote * 0.09), bas = plat ? 0.05 : 0.14;
        tuyau([[ex, ey, z], [ex + cote * 0.07, ey - 0.03, z], [ex + cote * 0.075, bas + 0.08, z * 0.8 + 0.04], [ex + cote * 0.05, bas, z * 0.45 + Lb * 0.3]], 0.018, M.FONTE, 0x8a7d70);
      }
      if (b.turbos && (b.turbos > 1 || cote > 0)) for (let k = 0; k < Math.max(1, b.turbos / 2); k++) { const [tx, ty] = dir(0.05 + le, cote * 0.18); turbo(plat ? s * 0.24 : tx, plat ? 0.42 : ty, za + 0.16 + k * 0.24); }
    }
    // Admission : plénum au milieu du V (ou sur le côté d'un ligne) et ses pipes.
    if (b.compresseur) { mettre(boite(0.22, 0.13, Lb * 0.9), M.ALU, ALU, 0, 0.46, 0); for (let i = -3; i <= 3; i++) mettre(boite(0.2, 0.02, 0.018), M.ALU, 0xd0d4d9, 0, 0.532, i * Lb * 0.11); mettre(rond(0.06, 0.05, 14), M.LAQUE, NOIR, 0, 0.45, za - 0.02, Math.PI / 2); }
    else if (angle) { mettre(boite(plat ? 0.3 : 0.2, 0.07, Lb * 0.85), M.PLASTIQUE, 0x1d1e22, 0, plat ? 0.42 : 0.47, 0); for (let i = 0; i < rangs; i++) for (const s of [-1, 1]) tuyau([[s * 0.08, plat ? 0.42 : 0.46, za + 0.035 + pas * (i + 0.5)], [s * 0.13, plat ? 0.4 : 0.45, za + 0.035 + pas * (i + 0.5)], [s * (plat ? 0.2 : 0.14), plat ? 0.28 : 0.4, za + 0.035 + pas * (i + 0.5)]], 0.02, M.ALU, ALU); }
    else { mettre(rond(0.05, Lb * 0.9, 12), M.PLASTIQUE, 0x1d1e22, -0.23, 0.4, 0, Math.PI / 2); for (let i = 0; i < rangs; i++) { const z = za + 0.035 + pas * (i + 0.5); tuyau([[-0.22, 0.4, z], [-0.17, 0.45, z], [-0.08, 0.42, z]], 0.02, M.ALU, ALU); } }
    // Distribution : poulies, courroie, alternateur ; cloche et boîte à l'arrière.
    mettre(rond(0.075, 0.03, 16), M.LAQUE, NOIR, 0, 0.13, za - 0.025, Math.PI / 2); mettre(rond(0.045, 0.03, 14), M.ALU, ALU, 0.12, 0.26, za - 0.025, Math.PI / 2); mettre(rond(0.055, 0.1, 12), M.ALU, 0xb9bdc3, -0.15, 0.24, za + 0.03, Math.PI / 2);
    tuyau([[0.075, 0.13, za - 0.025], [0.16, 0.27, za - 0.025], [0, 0.31, za - 0.025], [-0.19, 0.25, za - 0.025], [-0.075, 0.12, za - 0.025]], 0.007, M.GOMME, DURITE);
    mettre(new THREE.CylinderGeometry(0.1, 0.16, 0.16, 12), M.ALU, 0x9a9fa6, 0, 0.17, -za + 0.08, Math.PI / 2);
    tuyau([[-0.1, 0.36, za + 0.02], [-0.12, 0.38, za - 0.05], [-0.05, 0.36, za - 0.09]], 0.02, M.GOMME, DURITE);
  }
  if (b.travers) { const r = new THREE.Matrix4().makeRotationY(Math.PI / 2); for (const q of pieces) q.g.applyMatrix4(r); }
  const boiteTot = new THREE.Box3(), bt = new THREE.Box3();
  for (const q of pieces) { q.g.computeBoundingBox(); boiteTot.union(bt.copy(q.g.boundingBox!)); }
  const T = boiteTot.getSize(new THREE.Vector3()), C = boiteTot.getCenter(new THREE.Vector3());
  // Échelle : largeur et longueur de la baie, puis hauteur sous la tôle à l'endroit où le bloc se trouve.
  let e = Math.min(1, (demi * 2 - 0.03) / T.x, (L - 0.03) / T.z), zc = 0;
  for (let i = 0; i < 4; i++) {
    zc = b.place === "avant" ? Math.max((z0 + z1) / 2, z1 - 0.03 - (T.z * e) / 2) : b.place === "central" ? (z0 + z1) / 2 : z0 + 0.03 + (T.z * e) / 2;
    let libre = Infinity;
    for (const dz of [-0.5, 0, 0.5]) for (const x of [0, 0.5]) libre = Math.min(libre, dessus(zc + dz * T.z * e, x * T.x * e) - yB - 0.055);
    e = Math.min(e, libre / T.y);
  }
  e = Math.max(0.3, e);
  const pose = new THREE.Matrix4().makeScale(e, e, e).setPosition(-C.x * e, yB + 0.012 - boiteTot.min.y * e, zc - C.z * e);
  for (const q of pieces) so.geo(q.g, q.mat, q.coul, pose, P.MOTEUR);

  // Radiateur, batterie et bocaux autour du bloc.
  if (b.place === "avant" && L > 0.5) {
    const zR = z0 + 0.03, hR = Math.min(0.36, dessus(zR, demi * 0.8) - yB - 0.06), place = zc - (T.z * e) / 2 - zR;
    if (hR > 0.15 && place > 0.06) { baie(new THREE.BoxGeometry(demi * 1.7, hR, 0.035), M.ALU, 0x3b3e44, 0, yB + hR / 2, zR); baie(new THREE.CylinderGeometry(hR * 0.4, hR * 0.4, 0.02, 16).rotateX(Math.PI / 2), M.PLASTIQUE, NOIR, 0, yB + hR / 2, zR + 0.026); }
    const xL = demi - 0.09, libreX = xL - 0.075 - (T.x * e) / 2;
    if (libreX > 0) for (const [s, l, coul] of [[-1, 0.2, 0x202227], [1, 0.14, 0xd9dcd6]] as const) { const zz = z1 - 0.16, hh = Math.min(0.2, haut - 0.06); if (hh > 0.08) baie(new THREE.BoxGeometry(0.14, hh, l), M.PLASTIQUE, coul, s * xL, yB + haut - hh / 2 - 0.03, zz); }
  }
}
