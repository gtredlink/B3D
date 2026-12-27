/** Faces avant et arrière (optiques, calandre, prises d'air, plaques) en patches 3D galbés nets, puis accessoires posés sur la surface. */
import * as THREE from "three";
import { M, N, P, Soupe } from "./autoCoque.ts";
import type { Caisse } from "./autoCaisse.ts";
import { hacher } from "./autoStyles.ts";

const NOIR = 0x0b0c0e, FOND = 0x14161b, BRUT = 0x1a1b1e, CHROME = 0xdfe3e8, ARGENT = 0xbac2cc;
const ROUGE_FOND = 0x7a0c12, ROUGE = 0xb8141c, ROUGE_VIF = 0xe81e28, RECUL = 0xeef3f8;
const BLANC = 0xf4f7fc, DRL = 0xffffff, PLAQUE = 0xe8e9e4, BLEU_EU = 0x1c4da0, ROUGE_GTI = 0xd91420;

const S9 = (p: THREE.Vector3, n: THREE.Vector3) => [p.x, p.y, p.z, n.x, n.y, n.z, 0, 0, 0];

/** Optiques, calandre et prises d'air d'une face (sens = -1 avant, 1 arrière) en maillages 3D galbés. À appeler avant la symétrie. */
export function faces(ca: Caisse) {
  const { so, t, c, carene, m } = ca, v = () => so.v, W = m.l / 2, h = hacher(m.id);
  const face = (sens: number) => (k: number) => so.n[k] === N.FLANC && so.m[k] !== M.VIDE && sens * (so.v[k * 27 + 2] + so.v[k * 27 + 11] + so.v[k * 27 + 20]) / 3 > sens * (sens < 0 ? c.zAv + t.aAv + 0.5 : c.zAr - t.aAr - 0.5);
  const avant = face(-1), arriere = face(1);

  /** Point sur la face avant (-1) ou arrière (1) décalé le long de la vraie normale sortante. */
  const maxXAt = (sens: number, y: number) => {
    const zRef = sens < 0 ? c.zAv + t.aAv * 0.92 : c.zAr - t.aAr * 0.92;
    return Math.max(0.18, carene.flanc(zRef, Math.min(y, carene.haut(zRef) - 0.015)) - 0.015);
  };
  const ptOut = (sens: number, x: number, y: number, dep: number): { p: number[] } => {
    const e = 0.025, lim = maxXAt(sens, y), xc = Math.min(Math.max(0, x), lim);
    const p = carene.surFace(sens, xc, y, new THREE.Vector3());
    const px0 = carene.surFace(sens, Math.max(0, xc - e), y, new THREE.Vector3());
    const px1 = carene.surFace(sens, Math.min(lim + e, xc + e), y, new THREE.Vector3());
    const py0 = carene.surFace(sens, xc, y - e, new THREE.Vector3());
    const py1 = carene.surFace(sens, xc, y + e, new THREE.Vector3());
    const n = new THREE.Vector3().subVectors(px1, px0).cross(new THREE.Vector3().subVectors(py1, py0));
    if (n.lengthSq() < 1e-10) n.set(0, 0.1, sens);
    else n.normalize();
    if (n.z * sens < 0) n.negate();
    if (Math.abs(n.z) < 0.35) { n.z = sens * 0.85; n.x *= 0.4; n.y *= 0.4; n.normalize(); }
    p.addScaledVector(n, dep);
    return { p: S9(p, n) };
  };

  /** Ruban/rectangle galbé sur une face entre x0..x1 et y0(u)..y1(u) (u = 0..1). */
  const patch = (
    sens: number, x0: number, x1: number, y0: number | ((u: number) => number), y1: number | ((u: number) => number),
    dep: number, mat: number, coul: number, piece = 0, nu = 8, nv = 2,
  ) => {
    const f0 = typeof y0 === "number" ? () => y0 : y0, f1 = typeof y1 === "number" ? () => y1 : y1;
    const grid: number[][][] = [];
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, x = x0 + (x1 - x0) * u, ya = f0(u), yb = f1(u);
      const col: number[][] = [];
      for (let j = 0; j <= nv; j++) {
        const w = j / nv;
        col.push(ptOut(sens, x, ya + (yb - ya) * w, dep).p);
      }
      grid.push(col);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const A = grid[i][j], B = grid[i + 1][j], C = grid[i + 1][j + 1], D = grid[i][j + 1];
      so.facette(A, B, C, mat, coul, piece);
      so.facette(A, C, D, mat, coul, piece);
    }
  };

  /** Disque ou ovale galbé sur une face. */
  const disque = (sens: number, cx: number, cy: number, rx: number, ry: number, dep: number, mat: number, coul: number, piece = 0, seg = 16) => {
    const ctr = ptOut(sens, cx, cy, dep).p;
    const ring: number[][] = [];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      ring.push(ptOut(sens, Math.max(0, cx + Math.cos(a) * rx), cy + Math.sin(a) * ry, dep).p);
    }
    for (let i = 0; i < seg; i++) so.facette(ctr, ring[i], ring[(i + 1) % seg], mat, coul, piece);
  };

  /** Anneau creux rond ou ovale (feux ronds GT-R/Ferrari, angel eyes BMW, calandre ovale). */
  const anneau = (sens: number, cx: number, cy: number, rxIn: number, ryIn: number, rxOut: number, ryOut: number, dep: number, mat: number, coul: number, piece = 0, seg = 20) => {
    const ri: number[][] = [], ro: number[][] = [];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a);
      ri.push(ptOut(sens, Math.max(0, cx + cs * rxIn), cy + sn * ryIn, dep).p);
      ro.push(ptOut(sens, Math.max(0, cx + cs * rxOut), cy + sn * ryOut, dep).p);
    }
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      so.facette(ri[i], ro[i], ro[j], mat, coul, piece);
      so.facette(ri[i], ro[j], ri[j], mat, coul, piece);
    }
  };

  /** Segment/barre épaisse galbée entre (x0, y0) et (x1, y1). */
  const barre = (sens: number, x0: number, y0: number, x1: number, y1: number, demi: number, dep: number, mat: number, coul: number, piece = 0, seg = 6) => {
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len * demi, ny = dx / len * demi;
    let prev: number[][] | null = null;
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, x = x0 + dx * u, y = y0 + dy * u;
      const cur = [ptOut(sens, Math.max(0, x - nx), y - ny, dep).p, ptOut(sens, Math.max(0, x + nx), y + ny, dep).p];
      if (prev) { so.facette(prev[0], cur[0], cur[1], mat, coul, piece); so.facette(prev[0], cur[1], prev[1], mat, coul, piece); }
      prev = cur;
    }
  };

  /** Disque ou anneau posé sur le galbe supérieur du capot/aile avant (911 GT3 RS). */
  const surDessusPt = (x: number, z: number, dep: number) => {
    const xc = Math.min(Math.max(0, x), Math.max(0.02, carene.demi(z) - 0.035));
    const e = 0.02, p = carene.surDessus(z, xc, new THREE.Vector3());
    const px0 = carene.surDessus(z, Math.max(0, xc - e), new THREE.Vector3()), px1 = carene.surDessus(z, Math.min(xc + e, Math.max(0.02, carene.demi(z) - 0.02)), new THREE.Vector3());
    const pz0 = carene.surDessus(z - e, xc, new THREE.Vector3()), pz1 = carene.surDessus(z + e, xc, new THREE.Vector3());
    const n = new THREE.Vector3().subVectors(pz1, pz0).cross(new THREE.Vector3().subVectors(px1, px0)).normalize();
    if (n.y < 0) n.negate();
    p.addScaledVector(n, dep);
    return S9(p, n);
  };
  const disqueDessus = (cx: number, cz: number, rx: number, rz: number, dep: number, mat: number, coul: number, seg = 20) => {
    const ctr = surDessusPt(cx, cz, dep), ring: number[][] = [];
    for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; ring.push(surDessusPt(Math.max(0, cx + Math.cos(a) * rx), cz + Math.sin(a) * rz, dep)); }
    for (let i = 0; i < seg; i++) so.facette(ctr, ring[i], ring[(i + 1) % seg], mat, coul);
  };
  const anneauDessus = (cx: number, cz: number, rInX: number, rInZ: number, rOutX: number, rOutZ: number, dep: number, mat: number, coul: number, seg = 20) => {
    const ri: number[][] = [], ro: number[][] = [];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a);
      ri.push(surDessusPt(Math.max(0, cx + cs * rInX), cz + sn * rInZ, dep));
      ro.push(surDessusPt(Math.max(0, cx + cs * rOutX), cz + sn * rOutZ, dep));
    }
    for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; so.facette(ri[i], ro[i], ro[j], mat, coul); so.facette(ri[i], ro[j], ri[j], mat, coul); }
  };

  /** Plaque européenne nette avec bande bleue à gauche (côté x < 0 ajouté après miroir ? Non, bande bleue côté extérieur droit/gauche discrète). */
  const plaque = (sens: number, cy: number, halfW: number, halfH: number, piece: number) => {
    patch(sens, 0, halfW + 0.012, cy - halfH - 0.01, cy + halfH + 0.01, 0.010, M.PLASTIQUE, NOIR, piece, 3, 1);
    patch(sens, 0, halfW, cy - halfH, cy + halfH, 0.015, M.PLASTIQUE, PLAQUE, piece, 3, 1);
    patch(sens, halfW - 0.048, halfW - 0.004, cy - halfH + 0.003, cy + halfH - 0.003, 0.018, M.PLASTIQUE, BLEU_EU, piece, 1, 1);
  };

  // ---------- Face avant ----------
  const yN = t.nez - 0.03, yB = t.garde + t.releveAv;
  // Lame basse en plastique brut découpée proprement dans la tôle.
  so.couper((k) => v()[k + 1] - (yB + 0.045), avant, (k) => { so.m[k] = M.PLASTIQUE; so.c[k] = BRUT; });
  const zH_ref = c.zAv + t.aAv * 0.92;
  const maxYAv = carene.haut(zH_ref) - 0.028;
  const yPhC = Math.min(maxYAv - 0.07, yN - 0.095);
  let xPhIn = W * 0.42, yPhBas = yPhC - 0.06, yPhHaut = yPhC + 0.06;

  if (t.corps !== "barquette") {
    const o = t.optique;
    if (o === "oval911") {
      // Porsche 911 GT3 RS : optiques ovales inclinées posées sur le galbe supérieur des ailes avant.
      const cx = W * 0.66, cz = c.zAv + t.aAv * 0.72;
      disqueDessus(cx, cz, 0.12, 0.175, 0.010, M.LAQUE, FOND, 20);
      anneauDessus(cx, cz, 0.104, 0.155, 0.122, 0.178, 0.014, M.CHROME, CHROME, 20);
      disqueDessus(cx, cz - 0.01, 0.082, 0.122, 0.015, M.PHARE, BLANC, 18);
      for (const [dx, dz] of [[-0.038, -0.05], [0.038, -0.05], [-0.038, 0.042], [0.038, 0.042]]) {
        disqueDessus(cx + dx, cz + dz, 0.019, 0.022, 0.020, M.PHARE, DRL, 10);
      }
      // Petite lame DRL/clignotant dans le bouclier avant.
      patch(-1, W * 0.56, W * 0.80, yB + 0.24, yB + 0.28, 0.012, M.LAQUE, FOND, P.PC_AV, 4, 1);
      patch(-1, W * 0.58, W * 0.72, yB + 0.248, yB + 0.272, 0.017, M.PHARE, DRL, P.PC_AV, 3, 1);
      patch(-1, W * 0.73, W * 0.79, yB + 0.248, yB + 0.272, 0.017, M.CLIGNO, 0, P.PC_AV, 2, 1);
      xPhIn = W * 0.54; yPhBas = yN - 0.16; yPhHaut = yN - 0.04;
    } else if (m.signature === "s16" || m.id === "s16") {
      // Peugeot 206 S16 : grands yeux félins effilés remontants + fine grille haute + grande bouche souriante + antibrouillards ronds.
      const x0 = W * 0.34, x1 = W * 0.90, cy = Math.min(maxYAv - 0.095, yN - 0.085);
      const yBas = (u: number) => cy - 0.052 + u * 0.028 - Math.sin(u * Math.PI) * 0.018;
      const yHaut = (u: number) => cy + 0.044 + u * 0.064;
      patch(-1, x0, x1, yBas, yHaut, 0.009, M.LAQUE, FOND, 0, 10, 2);
      patch(-1, x0 + 0.016, x1 - 0.05, (u) => yBas(u) + 0.010, (u) => yHaut(u) - 0.012, 0.014, M.PHARE, BLANC, 0, 8, 1);
      // Double parabole ronde à l'intérieur du phare cristal.
      disque(-1, x0 + (x1 - x0) * 0.30, cy + 0.005, 0.046, 0.042, 0.019, M.PHARE, DRL, 0, 14);
      disque(-1, x0 + (x1 - x0) * 0.62, cy + 0.028, 0.042, 0.040, 0.019, M.PHARE, DRL, 0, 14);
      patch(-1, x1 - 0.055, x1 - 0.010, (u) => yBas(0.86 + 0.14 * u) + 0.010, (u) => yHaut(0.86 + 0.14 * u) - 0.014, 0.018, M.CLIGNO, 0, 0, 2, 1);
      // Antibrouillards ronds dans les coins de la bouche basse.
      disque(-1, W * 0.72, yB + 0.13, 0.042, 0.042, 0.012, M.LAQUE, NOIR, P.PC_AV, 14);
      disque(-1, W * 0.72, yB + 0.13, 0.028, 0.028, 0.018, M.PHARE, BLANC, P.PC_AV, 14);
      xPhIn = x0 - 0.03; yPhBas = cy - 0.05; yPhHaut = cy + 0.06;
    } else if (o === "escamotable") {
      // Veilleuses et clignotants de bouclier nets et lumineux (MX-5, AE86).
      const y0 = Math.max(yB + 0.18, yN - 0.24), y1 = y0 + 0.072;
      patch(-1, W * 0.48, W * 0.79, y0 - 0.008, y1 + 0.008, 0.009, M.LAQUE, NOIR, P.PC_AV, 5, 1);
      patch(-1, W * 0.50, W * 0.66, y0, y1, 0.015, M.PHARE, BLANC, P.PC_AV, 3, 1);
      patch(-1, W * 0.68, W * 0.77, y0, y1, 0.015, M.CLIGNO, 0, P.PC_AV, 2, 1);
      xPhIn = W * 0.44; yPhBas = y0; yPhHaut = y1;
    } else if (o === "quad_rond") {
      // Double phare rond (Challenger Hellcat, Alpine A110).
      const alpine = m.id === "berlinette";
      const cy = Math.min(maxYAv - 0.1, yN - (alpine ? 0.11 : 0.135));
      if (!alpine) patch(-1, W * 0.34, W * 0.87, cy - 0.105, cy + 0.105, 0.008, M.LAQUE, FOND, 0, 8, 2);
      const r1 = alpine ? 0.095 : 0.076, r2 = alpine ? 0.072 : 0.072;
      const x1 = W * (alpine ? 0.67 : 0.74), x2 = W * (alpine ? 0.36 : 0.51);
      for (const [xx, rr] of [[x1, r1], [x2, r2]] as const) {
        disque(-1, xx, cy, rr + 0.018, rr + 0.018, 0.010, M.LAQUE, NOIR, 0, 18);
        anneau(-1, xx, cy, rr + 0.004, rr + 0.004, rr + 0.018, rr + 0.018, 0.015, alpine ? M.CHROME : M.PHARE, alpine ? CHROME : DRL, 0, 18);
        disque(-1, xx, cy, rr, rr, 0.015, M.PHARE, BLANC, 0, 18);
      }
      patch(-1, W * 0.82, W * 0.88, cy - 0.025, cy + 0.025, 0.016, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x2 - r2 - 0.04; yPhBas = cy - r1; yPhHaut = cy + r1;
    } else if (o === "rond") {
      const cx = W * 0.67, cy = Math.min(maxYAv - 0.12, yN - 0.12), rr = Math.min(0.105, W * 0.13);
      disque(-1, cx, cy, rr + 0.02, rr + 0.02, 0.010, M.LAQUE, NOIR, 0, 20);
      anneau(-1, cx, cy, rr - 0.002, rr - 0.002, rr + 0.016, rr + 0.016, 0.016, M.CHROME, CHROME, 0, 20);
      disque(-1, cx, cy, rr - 0.004, rr - 0.004, 0.015, M.PHARE, BLANC, 0, 20);
      disque(-1, cx + rr * 0.18, cy - rr * 0.04, rr * 0.48, rr * 0.48, 0.019, M.PHARE, DRL, 0, 14);
      patch(-1, cx + rr + 0.01, Math.min(W * 0.9, cx + rr + 0.07), cy - 0.024, cy + 0.024, 0.015, M.CLIGNO, 0, 0, 2, 1);
      // Fiat 500 Abarth (colibri) : seconde paire de petits feux ronds diurnes + moustache chromée sur le nez.
      if (m.id === "colibri") {
        const yD = Math.max(yB + 0.24, cy - rr - 0.08), xD = W * 0.62;
        disque(-1, xD, yD, 0.05, 0.05, 0.010, M.LAQUE, NOIR, 0, 14);
        anneau(-1, xD, yD, 0.038, 0.038, 0.048, 0.048, 0.015, M.CHROME, CHROME, 0, 14);
        disque(-1, xD, yD, 0.036, 0.036, 0.016, M.PHARE, DRL, 0, 14);
        patch(-1, 0, W * 0.46, cy - 0.022, cy - 0.002, 0.016, M.CHROME, CHROME, 0, 5, 1);
      }
      xPhIn = cx - rr - 0.05; yPhBas = cy - rr; yPhHaut = cy + rr;
    } else if (o === "carre") {
      const x0 = W * 0.50, x1 = W * 0.88, cy = Math.min(maxYAv - 0.1, yN - 0.12), hh = Math.min(0.082, (yN - yB) * 0.22);
      patch(-1, x0, x1, cy - hh, cy + hh, 0.009, M.LAQUE, FOND, 0, 6, 2);
      patch(-1, x0 + 0.015, x1 - 0.015, cy - hh + 0.012, cy + hh - 0.012, 0.013, M.CHROME, ARGENT, 0, 5, 1);
      patch(-1, x0 + 0.026, x1 - 0.06, cy - hh + 0.02, cy + hh - 0.02, 0.017, M.PHARE, BLANC, 0, 5, 1);
      patch(-1, x0 + 0.012, x1 - 0.012, cy - hh + 0.004, cy - hh + 0.018, 0.020, M.PHARE, DRL, 0, 5, 1);
      patch(-1, x1 - 0.058, x1 - 0.01, cy - hh + 0.014, cy + hh - 0.014, 0.018, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - hh; yPhHaut = cy + hh;
    } else if (o === "c_clamp") {
      // Pick-up moderne (F-150 Raptor) : grand bloc + C lumineux ambre/blanc.
      const x0 = W * 0.58, x1 = W * 0.90, cy = Math.min(maxYAv - 0.14, yN - 0.16), hh = 0.135;
      patch(-1, x0, x1, cy - hh, cy + hh, 0.009, M.LAQUE, FOND, 0, 6, 2);
      patch(-1, x0 + 0.025, x1 - 0.045, cy - hh + 0.032, cy + hh - 0.032, 0.015, M.PHARE, BLANC, 0, 4, 2);
      // C-clamp LED vertical + retour haut et bas.
      patch(-1, x1 - 0.038, x1 - 0.008, cy - hh + 0.008, cy + hh - 0.008, 0.020, M.PHARE, DRL, 0, 1, 2);
      patch(-1, x0 + 0.01, x1 - 0.008, cy + hh - 0.032, cy + hh - 0.008, 0.020, M.PHARE, DRL, 0, 3, 1);
      patch(-1, x0 + 0.01, x1 - 0.008, cy - hh + 0.008, cy - hh + 0.032, 0.020, M.PHARE, DRL, 0, 3, 1);
      patch(-1, x1 - 0.042, x1 - 0.006, cy - 0.028, cy + 0.028, 0.021, M.CLIGNO, 0, 0, 1, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - hh; yPhHaut = cy + hh;
    } else if (o === "tribar") {
      // Mustang GT 5.0 : optique acérée + 3 barres LED diagonales + projecteur principal.
      const x0 = W * 0.42, x1 = W * 0.90, cy = Math.min(maxYAv - 0.08, yN - 0.105), hh = 0.056;
      const ySl = (u: number) => cy + (u - 0.5) * 0.055;
      patch(-1, x0, x1, (u) => ySl(u) - hh, (u) => ySl(u) + hh, 0.009, M.LAQUE, NOIR, 0, 8, 2);
      patch(-1, x0 + 0.03, x1 - 0.08, (u) => ySl(u) - hh * 0.65, (u) => ySl(u) + hh * 0.65, 0.014, M.PHARE, BLANC, 0, 5, 1);
      for (let i = 0; i < 3; i++) {
        const xb = x0 + 0.04 + i * 0.046;
        barre(-1, xb, ySl((xb - x0) / (x1 - x0)) - hh * 0.72, xb + 0.022, ySl((xb - x0) / (x1 - x0)) + hh * 0.72, 0.009, 0.020, M.PHARE, DRL, 0, 2);
      }
      patch(-1, x1 - 0.068, x1 - 0.012, (u) => ySl(0.88 + 0.12 * u) - hh * 0.65, (u) => ySl(0.88 + 0.12 * u) + hh * 0.65, 0.018, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - hh - 0.02; yPhHaut = cy + hh + 0.02;
    } else if (o === "c8") {
      // Corvette C8 Z06 : optiques effilées remontant vers les ailes, double projecteur LED et signature DRL en boomerang.
      const x0 = W * 0.42, x1 = W * 0.90, cy = Math.min(maxYAv - 0.08, yN - 0.095);
      const yBas = (u: number) => cy - 0.038 + u * 0.036;
      const yHaut = (u: number) => cy + 0.026 + u * 0.056;
      patch(-1, x0, x1, yBas, yHaut, 0.009, M.LAQUE, FOND, 0, 9, 2);
      // Fond réflecteur lumineux effilé + deux lentilles LED compactes.
      patch(-1, x0 + 0.020, x1 - 0.068, (u) => yBas(u) + 0.012, (u) => yHaut(u) - 0.014, 0.014, M.PHARE, BLANC, 0, 6, 1);
      disque(-1, x0 + (x1 - x0) * 0.28, cy + 0.012, 0.042, 0.026, 0.017, M.PHARE, DRL, 0, 12);
      disque(-1, x0 + (x1 - x0) * 0.56, cy + 0.028, 0.038, 0.025, 0.017, M.PHARE, DRL, 0, 12);
      // Boomerang DRL blanc vif sur le bord bas et extérieur.
      barre(-1, x0 + 0.014, yBas(0.05) + 0.007, x1 - 0.058, yBas(0.86) + 0.008, 0.010, 0.021, M.PHARE, DRL, 0, 5);
      barre(-1, x1 - 0.058, yBas(0.86) + 0.008, x1 - 0.016, yHaut(0.96) - 0.010, 0.010, 0.021, M.PHARE, DRL, 0, 3);
      // Clignotant latéral ambre.
      patch(-1, x1 - 0.052, x1 - 0.010, (u) => yBas(0.88 + 0.12 * u) + 0.010, (u) => yHaut(0.88 + 0.12 * u) - 0.010, 0.018, M.CLIGNO, 0, 0, 1, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.04; yPhHaut = cy + 0.068;
    } else if (o === "y_led") {
      // Lamborghini / supercar anguleuse : lame effilée + signature LED en Y.
      const x0 = W * 0.38, x1 = W * 0.89, cy = Math.min(maxYAv - 0.07, yN - 0.085), hh = 0.048;
      const ySl = (u: number) => cy + u * 0.045;
      patch(-1, x0, x1, (u) => ySl(u) - hh * (0.75 + 0.4 * u), (u) => ySl(u) + hh * (0.75 + 0.4 * u), 0.009, M.LAQUE, NOIR, 0, 8, 2);
      patch(-1, x0 + 0.04, x1 - 0.07, (u) => ySl(u) - 0.022, (u) => ySl(u) + 0.022, 0.014, M.PHARE, BLANC, 0, 5, 1);
      // Y horizontal en LED blanche vive.
      barre(-1, x0 + 0.025, ySl(0.05), x0 + 0.18, ySl(0.35), 0.008, 0.020, M.PHARE, DRL, 0, 3);
      barre(-1, x0 + 0.18, ySl(0.35), x1 - 0.06, ySl(0.88) + 0.035, 0.008, 0.020, M.PHARE, DRL, 0, 3);
      barre(-1, x0 + 0.18, ySl(0.35), x1 - 0.06, ySl(0.88) - 0.035, 0.008, 0.020, M.PHARE, DRL, 0, 3);
      patch(-1, x1 - 0.055, x1 - 0.01, (u) => ySl(0.9 + 0.1 * u) - 0.025, (u) => ySl(0.9 + 0.1 * u) + 0.025, 0.018, M.CLIGNO, 0, 0, 1, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - hh; yPhHaut = cy + hh + 0.04;
    } else if (o === "quad_led") {
      // Bugatti Chiron : bandeau noir fin abritant 4 carrés LED nets.
      const x0 = W * 0.42, x1 = W * 0.89, cy = Math.min(maxYAv - 0.07, yN - 0.09), hh = 0.046;
      patch(-1, x0, x1, cy - hh, cy + hh, 0.009, M.LAQUE, NOIR, 0, 8, 2);
      for (let i = 0; i < 4; i++) {
        const xl = x0 + 0.03 + i * ((x1 - x0 - 0.11) / 4);
        patch(-1, xl, xl + 0.055, cy - 0.028, cy + 0.028, 0.019, M.PHARE, DRL, 0, 2, 1);
      }
      patch(-1, x1 - 0.042, x1 - 0.008, cy - 0.026, cy + 0.026, 0.018, M.CLIGNO, 0, 0, 1, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - hh; yPhHaut = cy + hh;
    } else if (o === "ange") {
      // BMW : double anneau "Angel Eyes" dans un boîtier effilé généreux.
      const x0 = W * 0.34, x1 = W * 0.89, cy = Math.min(maxYAv - 0.085, yN - 0.10), hh = 0.064;
      patch(-1, x0, x1, (u) => cy - hh + u * 0.015, (u) => cy + hh + u * 0.025, 0.009, M.LAQUE, FOND, 0, 8, 2);
      for (const xf of [0.28, 0.63]) {
        const cx = x0 + (x1 - x0) * xf, ccy = cy + xf * 0.02;
        anneau(-1, cx, ccy, 0.030, 0.030, 0.049, 0.049, 0.019, M.PHARE, DRL, 0, 16);
        disque(-1, cx, ccy, 0.032, 0.032, 0.016, M.PHARE, BLANC, 0, 12);
      }
      patch(-1, x1 - 0.055, x1 - 0.01, cy - 0.022, cy + 0.038, 0.018, M.CLIGNO, 0, 0, 1, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - hh; yPhHaut = cy + hh + 0.02;
    } else {
      // lames, rect, double, felin, amande : optiques généreuses, chromées et très lisibles.
      const pente = o === "felin" ? 0.09 : o === "amande" ? 0.075 : o === "lame" ? 0.035 : 0.015;
      const x0 = W * (o === "rect" ? 0.48 : o === "amande" ? 0.44 : 0.38), x1 = W * 0.89;
      const hh = o === "lame" ? 0.052 : o === "double" ? 0.062 : o === "rect" ? 0.070 : o === "felin" ? 0.062 : 0.068;
      const cy = Math.min(maxYAv - hh - 0.025, yN - (o === "rect" ? 0.11 : 0.095));
      const ySl = (u: number) => cy + (u - 0.35) * pente;
      patch(-1, x0, x1, (u) => ySl(u) - hh * (o === "felin" ? 0.72 + 0.4 * u : 1), (u) => ySl(u) + hh * (o === "amande" ? 0.82 + 0.28 * u : 1), 0.009, M.LAQUE, FOND, 0, 8, 2);
      // Fond réflecteur chrome/argent pour visibilité immédiate.
      patch(-1, x0 + 0.018, x1 - 0.065, (u) => ySl(u) - hh * 0.68, (u) => ySl(u) + hh * 0.68, 0.014, M.PHARE, BLANC, 0, 6, 1);
      // Deux lentilles nettes + signature DRL.
      const nP = o === "rect" || o === "amande" ? 1 : 2;
      for (let i = 0; i < nP; i++) {
        const u = nP === 1 ? 0.45 : i === 0 ? 0.28 : 0.60;
        disque(-1, x0 + (x1 - x0) * u, ySl(u), Math.min(0.045, hh * 0.75), Math.min(0.042, hh * 0.68), 0.018, M.PHARE, DRL, 0, 14);
      }
      const hautDrl = (h >>> 3) % 2 === 0 || o === "felin";
      barre(-1, x0 + 0.015, ySl(0.05) + (hautDrl ? 1 : -1) * hh * 0.72, x1 - 0.025, ySl(0.95) + (hautDrl ? 1 : -1) * hh * 0.72, 0.008, 0.020, M.PHARE, DRL, 0, 5);
      patch(-1, x1 - 0.062, x1 - 0.01, (u) => ySl(0.85 + 0.15 * u) - hh * 0.62, (u) => ySl(0.85 + 0.15 * u) + hh * 0.62, 0.018, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - hh - 0.01; yPhHaut = cy + hh + pente * 0.5;
    }
  }

  // Calandre et entrées d'air en 3D propre.
  const cal = t.calandre;
  const xG = Math.max(0.14, xPhIn);
  const yInf0 = yB + 0.075, yInf1 = Math.min(yB + 0.30, yPhBas - 0.05);
  if (cal === "fine" || cal === "nid") {
    const mustang = m.id === "muscle_v8";
    const yc = (yPhBas + yPhHaut) * 0.5, hh = mustang ? Math.max(0.08, (yPhHaut - yPhBas) * 0.68) : Math.max(0.045, (yPhHaut - yPhBas) * 0.55);
    const y0 = mustang ? Math.max(yInf0 + 0.06, yPhBas - 0.05) : yc - hh;
    const y1 = mustang ? Math.min(maxYAv - 0.025, yPhHaut + 0.01) : yc + hh;
    if (mustang) patch(-1, 0, xG + 0.015, y0 - 0.012, y1 + 0.012, 0.010, M.LAQUE, NOIR, 0, 6, 2);
    patch(-1, 0, xG, y0, y1, 0.013, M.PLASTIQUE, NOIR, 0, 6, 2);
    const nL = cal === "nid" ? (mustang ? 4 : 3) : 2;
    for (let i = 0; i < nL; i++) {
      const yy = y0 + ((i + 0.5) / nL) * (y1 - y0);
      patch(-1, 0, xG - 0.01, yy - 0.006, yy + 0.006, 0.017, cal === "nid" ? M.PLASTIQUE : M.CHROME, cal === "nid" ? 0x26282e : CHROME, 0, 5, 1);
    }
  } else if (cal === "large") {
    const raptor = m.id === "colosse", gtr = m.id === "godai";
    const wG = W * (raptor ? 0.54 : 0.43);
    const y0 = Math.max(yInf0 + 0.02, yPhBas - 0.18), y1 = Math.min(maxYAv - 0.03, yPhHaut - 0.01);
    patch(-1, 0, wG, y0, y1, 0.008, M.PLASTIQUE, NOIR, 0, 7, 2);
    const cadreCol = raptor || gtr ? NOIR : CHROME;
    const cadreMat = raptor ? M.PLASTIQUE : gtr ? M.LAQUE : M.CHROME;
    patch(-1, 0, wG + 0.008, y1 - 0.014, y1 + 0.006, 0.015, cadreMat, cadreCol, 0, 6, 1);
    patch(-1, 0, wG + 0.008, y0 - 0.006, y0 + 0.014, 0.015, cadreMat, cadreCol, 0, 6, 1);
    for (let i = 1; i <= 3; i++) {
      const yy = y0 + ((y1 - y0) * i) / 4;
      patch(-1, 0, wG - 0.01, yy - 0.007, yy + 0.007, 0.014, M.PLASTIQUE, 0x2d3038, 0, 5, 1);
    }
    // 3 feux de gabarit ambre typiques du F-150 Raptor (colosse) + sabot avant alu.
    if (raptor) {
      for (const xm of [0, W * 0.16]) patch(-1, Math.max(0, xm - 0.032), xm + 0.032, y1 - 0.042, y1 - 0.018, 0.020, M.CLIGNO, 0, 0, 1, 1);
      patch(-1, 0, W * 0.48, yB, yB + 0.10, 0.022, M.ALU, ARGENT, P.PC_AV, 6, 1);
    }
  } else if (cal === "barres") {
    const y0 = Math.max(yInf0 + 0.04, yPhBas - 0.06), y1 = Math.min(maxYAv - 0.03, yPhHaut + 0.01);
    patch(-1, 0, xG, y0, y1, 0.008, M.PLASTIQUE, NOIR, 0, 6, 2);
    patch(-1, 0, xG + 0.008, y1 - 0.012, y1 + 0.004, 0.015, M.CHROME, CHROME, 0, 5, 1);
    patch(-1, 0, xG + 0.008, y0 - 0.004, y0 + 0.012, 0.015, M.CHROME, CHROME, 0, 5, 1);
    if (m.carrosserie === "4x4") {
      // Grille à fentes verticales (7 fentes style Jeep / franchisseur).
      for (const vx of [0.07, 0.16, 0.25]) if (vx < xG - 0.02) patch(-1, vx - 0.014, vx + 0.014, y0 + 0.01, y1 - 0.01, 0.016, M.CHROME, CHROME, 0, 1, 2);
    } else {
      for (let i = 1; i <= 3; i++) {
        const yy = y0 + ((y1 - y0) * i) / 4;
        patch(-1, 0, xG - 0.01, yy - 0.006, yy + 0.006, 0.015, M.CHROME, CHROME, 0, 5, 1);
      }
    }
  } else if (cal === "double") {
    // Haricots BMW.
    const y0 = Math.max(yInf0 + 0.06, yPhBas - 0.12), y1 = Math.min(maxYAv - 0.02, yPhHaut + 0.01);
    const xK0 = 0.022, xK1 = Math.min(W * 0.34, Math.max(0.18, xG - 0.02));
    patch(-1, xK0 - 0.012, xK1 + 0.012, y0 - 0.012, y1 + 0.012, 0.011, M.CHROME, m.id === "m4" ? NOIR : CHROME, 0, 4, 2);
    patch(-1, xK0, xK1, y0, y1, 0.015, M.PLASTIQUE, NOIR, 0, 4, 2);
    const nbB = 5;
    for (let i = 1; i < nbB; i++) {
      const bx = xK0 + ((xK1 - xK0) * i) / nbB;
      patch(-1, bx - 0.005, bx + 0.005, y0 + 0.01, y1 - 0.01, 0.018, M.CHROME, m.id === "m4" ? 0x262930 : CHROME, 0, 1, 1);
    }
  } else if (cal === "v") {
    // Scudetto triangulaire Alfa Romeo (Giulia QV).
    const yTop = Math.min(maxYAv - 0.02, yPhHaut + 0.01), yBot = Math.max(yB + 0.09, yPhBas - 0.22);
    patch(-1, 0, W * 0.22, (u) => yBot + (yTop - yBot) * u * 0.85, () => yTop, 0.010, M.CHROME, CHROME, 0, 4, 2);
    patch(-1, 0, W * 0.19, (u) => yBot + 0.018 + (yTop - yBot - 0.025) * u * 0.85, () => yTop - 0.014, 0.015, M.PLASTIQUE, NOIR, 0, 4, 2);
    patch(-1, W * 0.28, W * 0.84, yB + 0.08, yB + 0.24, 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 5, 2);
  } else if (cal === "fer") {
    // Arche fer à cheval Bugatti Chiron compacte sous la ligne de capot.
    const yTop = Math.min(maxYAv - 0.03, yPhHaut), yBot = Math.max(yB + 0.08, yPhBas - 0.16);
    const hy = Math.min(0.115, Math.max(0.065, (yTop - yBot) * 0.44)), cy = yBot + hy;
    disque(-1, 0, cy, W * 0.175 + 0.016, hy + 0.016, 0.010, M.CHROME, CHROME, 0, 22);
    disque(-1, 0, cy, W * 0.175, hy, 0.015, M.PLASTIQUE, NOIR, 0, 22);
    patch(-1, W * 0.29, W * 0.84, yB + 0.08, yB + 0.24, 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 5, 2);
  } else if (cal === "ovale") {
    const yc = Math.max(yB + 0.18, yN - 0.22);
    disque(-1, 0, yc, W * 0.36, 0.085, 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 20);
    anneau(-1, 0, yc, W * 0.32, 0.068, W * 0.36, 0.088, 0.014, M.CHROME, m.id === "sterling" ? CHROME : 0x262930, P.PC_AV, 20);
  }

  // Entrée d'air basse et écopes latérales (bouclier avant).
  if (m.id === "stingray") {
    // Face avant Z06 en 3 parties : bouche centrale basse sous la plaque + 2 larges écopes latérales inclinées avec ailette.
    const yL0 = yB + 0.045, yL1 = Math.min(yB + 0.225, yPhBas - 0.035);
    const yC1 = Math.min(yL1, yB + 0.155);
    if (yL1 - yL0 > 0.04) {
      patch(-1, 0, W * 0.34, yL0, (u) => yC1 - u * 0.015, 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 6, 2);
      patch(-1, 0, W * 0.32, (yL0 + yC1) * 0.5 - 0.006, (yL0 + yC1) * 0.5 + 0.006, 0.015, M.PLASTIQUE, 0x26282e, P.PC_AV, 5, 1);
      patch(-1, W * 0.44, W * 0.90, yL0, (u) => yL1 - 0.015 + u * 0.032, 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 7, 2);
      const yVane = (u: number) => yL0 + (yL1 - yL0) * (0.48 + 0.06 * u);
      patch(-1, W * 0.45, W * 0.88, (u) => yVane(u) - 0.008, (u) => yVane(u) + 0.008, 0.016, M.LAQUE, 0x20232a, P.PC_AV, 6, 1);
    }
  } else if (m.signature === "s16" || m.id === "s16") {
    // Grande bouche basse souriante nid d'abeille typique de la Peugeot 206 S16.
    patch(-1, 0, W * 0.62, yB + 0.065, yB + 0.225, 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 7, 1);
    for (let i = 1; i <= 2; i++) {
      const yy = yB + 0.065 + (0.16 * i) / 3;
      patch(-1, 0, W * 0.60, yy - 0.006, yy + 0.006, 0.015, M.PLASTIQUE, 0x26282e, P.PC_AV, 6, 1);
    }
  } else if (cal !== "ovale" && cal !== "v" && cal !== "fer" && yInf1 - yInf0 > 0.045) {
    const larg = cal === "basse" || cal === "nid" ? 0.58 : cal === "pleine" ? 0.44 : 0.48;
    const yTop = cal === "pleine" ? yInf0 + 0.07 : yInf1;
    patch(-1, 0, W * larg, yInf0, yTop, 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 6, 1);
    if (cal === "basse" || cal === "nid" || (h >>> 6) % 3 === 0) {
      patch(-1, W * (larg + 0.06), W * 0.88, yInf0, Math.min(yTop, yInf0 + 0.16), 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 3, 1);
    }
  }
  // Liseré rouge signature GTI 7 traversant la calandre jusqu'aux optiques.
  if (ca.m.signature === "gti7") {
    const yL = yPhBas + 0.025;
    patch(-1, 0, W * 0.86, yL - 0.011, yL + 0.011, 0.021, M.LAQUE, ROUGE_GTI, 0, 8, 1);
  }
  // Splitter avant discret sur les sportives, supercars, muscle et piste.
  if (["supercar", "gt3rs", "muscle", "coupe"].includes(m.carrosserie) && t.corps !== "barquette") {
    patch(-1, 0, W * 0.90, yB, yB + 0.032, 0.024, M.LAQUE, NOIR, P.PC_AV, 7, 1);
  }
  // Pare-chocs chromés des classiques.
  if (["chamois", "bronco68", "berlinette"].includes(m.id)) {
    patch(-1, 0, W * 0.86, yB + 0.10, yB + 0.16, 0.026, M.CHROME, CHROME, P.PC_AV, 8, 1);
  }
  // Plaque d'immatriculation avant.
  if (t.corps !== "barquette") {
    const yPlAv = m.id === "stingray" ? yB + 0.235 : Math.max(yB + 0.11, Math.min(yPhBas - 0.075, yB + 0.25));
    plaque(-1, yPlAv, 0.25, m.id === "stingray" ? 0.048 : 0.052, P.PC_AV);
  }

  // ---------- Face arrière ----------
  const yQ = Math.min(t.queue, carene.haut(c.zAr - t.aAr)) - 0.03, yJ = t.garde + t.releveAr, fe = t.feu;
  so.couper((k) => v()[k + 1] - (yJ + (t.baroud ? 0.14 : 0.07)) + 0.03 * Math.max(0, v()[k] - W * 0.55), arriere, (k) => { so.m[k] = M.PLASTIQUE; so.c[k] = BRUT; });
  const zHR = c.zAr - t.aAr * 0.92, maxYR = carene.haut(zHR) - 0.025;
  const cyR = Math.min(maxYR - (fe === "vertical" ? 0.17 : 0.08), yQ - (fe === "vertical" ? 0.16 : 0.095));

  if (fe === "tribar") {
    // Mustang GT 5.0 / 68 Fastback : panneau noir brillant entre les feux + 3 barres verticales rouge vif par côté.
    patch(1, 0, W * 0.92, cyR - 0.095, cyR + 0.095, 0.008, M.LAQUE, NOIR, 0, 10, 2);
    for (let i = 0; i < 3; i++) {
      const xb = W * (0.48 + i * 0.14);
      patch(1, xb - 0.034, xb + 0.034, cyR - 0.078, cyR + 0.078, 0.015, M.FEU, ROUGE_VIF, 0, 2, 1);
      patch(1, xb - 0.012, xb + 0.012, cyR - 0.068, cyR + 0.068, 0.019, M.FEU, 0xff5a5a, 0, 1, 1);
    }
    patch(1, W * 0.86, W * 0.91, cyR - 0.05, cyR + 0.05, 0.016, M.CLIGNO, 0, 0, 1, 1);
  } else if (fe === "racetrack") {
    // Challenger Hellcat : bandeau noir pleine largeur + anneau rectangulaire LED rouge vif par côté.
    patch(1, 0, W * 0.93, cyR - 0.088, cyR + 0.088, 0.008, M.LAQUE, NOIR, 0, 10, 2);
    const rx0 = W * 0.34, rx1 = W * 0.88, ry0 = cyR - 0.064, ry1 = cyR + 0.064;
    patch(1, rx0, rx1, ry0, ry0 + 0.022, 0.017, M.FEU, ROUGE_VIF, 0, 5, 1);
    patch(1, rx0, rx1, ry1 - 0.022, ry1, 0.017, M.FEU, ROUGE_VIF, 0, 5, 1);
    patch(1, rx0, rx0 + 0.028, ry0, ry1, 0.017, M.FEU, ROUGE_VIF, 0, 1, 2);
    patch(1, rx1 - 0.028, rx1, ry0, ry1, 0.017, M.FEU, ROUGE_VIF, 0, 1, 2);
    patch(1, rx0 + 0.04, rx0 + 0.14, cyR - 0.02, cyR + 0.02, 0.015, M.FEU, RECUL, 0, 2, 1);
    patch(1, rx1 - 0.13, rx1 - 0.04, cyR - 0.02, cyR + 0.02, 0.016, M.CLIGNO, 0, 0, 2, 1);
  } else if (fe === "quad_rond") {
    // GT-R R35 / Ferrari : 2 grands anneaux ronds rouge vif par côté.
    const gtr = m.id === "godai";
    const rOut = gtr ? 0.088 : 0.072, rIn = gtr ? 0.070 : 0.072;
    const x1 = W * 0.74, x2 = W * 0.49;
    patch(1, W * 0.38, W * 0.89, cyR - rOut - 0.018, cyR + rOut + 0.018, 0.008, M.LAQUE, FOND, 0, 7, 1);
    for (const [xx, rr] of [[x1, rOut], [x2, rIn]] as const) {
      disque(1, xx, cyR, rr + 0.01, rr + 0.01, 0.011, M.FEU, ROUGE_FOND, 0, 18);
      anneau(1, xx, cyR, rr * 0.56, rr * 0.56, rr, rr, 0.017, M.FEU, ROUGE_VIF, 0, 20);
      disque(1, xx, cyR, rr * 0.42, rr * 0.42, 0.016, xx === x1 ? M.CLIGNO : M.FEU, xx === x1 ? 0 : RECUL, 0, 12);
    }
  } else if (fe === "c8") {
    // Corvette C8 Z06 : doubles feux arrière anguleux en chevron/L dans un boîtier noir fin + extracteurs d'air dessous.
    const x0 = W * 0.36, x1 = W * 0.91, hh = 0.068;
    patch(1, x0, x1, cyR - hh, cyR + hh, 0.009, M.LAQUE, NOIR, 0, 8, 2);
    for (const [xa, xb] of [[W * 0.39, W * 0.61], [W * 0.66, W * 0.89]] as const) {
      const xm = xa + (xb - xa) * 0.62;
      barre(1, xa, cyR + hh * 0.36, xm, cyR + hh * 0.36, 0.013, 0.018, M.FEU, ROUGE_VIF, 0, 3);
      barre(1, xm, cyR + hh * 0.36, xb - 0.012, cyR - hh * 0.48, 0.013, 0.018, M.FEU, ROUGE_VIF, 0, 3);
      barre(1, xa + 0.015, cyR - hh * 0.44, xm + 0.01, cyR - hh * 0.44, 0.010, 0.016, M.FEU, ROUGE, 0, 3);
    }
    patch(1, W * 0.68, W * 0.88, cyR - hh + 0.008, cyR - hh + 0.024, 0.019, M.CLIGNO, 0, 0, 3, 1);
    patch(1, W * 0.42, W * 0.56, cyR - hh + 0.008, cyR - hh + 0.024, 0.018, M.FEU, RECUL, 0, 2, 1);
    // Grilles d'extraction d'air chaud noires sous les feux.
    patch(1, W * 0.56, W * 0.88, cyR - 0.145, cyR - 0.092, 0.009, M.PLASTIQUE, NOIR, P.PC_AR, 5, 1);
    patch(1, W * 0.57, W * 0.87, cyR - 0.123, cyR - 0.114, 0.015, M.PLASTIQUE, 0x26282e, P.PC_AR, 4, 1);
  } else if (fe === "y_led") {
    // Lamborghini / Urus : boîtier anguleux + Y horizontal rouge vif.
    const x0 = W * 0.38, x1 = W * 0.91, hh = 0.068;
    patch(1, x0, x1, cyR - hh, cyR + hh, 0.009, M.LAQUE, NOIR, 0, 8, 2);
    barre(1, x0 + 0.02, cyR, x1 - 0.16, cyR, 0.014, 0.018, M.FEU, ROUGE_VIF, 0, 4);
    barre(1, x1 - 0.16, cyR, x1 - 0.025, cyR + 0.044, 0.012, 0.018, M.FEU, ROUGE_VIF, 0, 2);
    barre(1, x1 - 0.16, cyR, x1 - 0.025, cyR - 0.044, 0.012, 0.018, M.FEU, ROUGE_VIF, 0, 2);
    patch(1, x1 - 0.11, x1 - 0.02, cyR - 0.018, cyR + 0.018, 0.017, M.CLIGNO, 0, 0, 2, 1);
  } else if (fe === "bandeau") {
    // Bandeau lumineux continu (911 GT3 RS, Chiron, Tesla/Éclair, Boréal RS, Vantage).
    patch(1, 0, W * 0.92, cyR - 0.052, cyR + 0.052, 0.009, M.LAQUE, NOIR, 0, 12, 1);
    patch(1, 0, W * 0.90, cyR - 0.026, cyR + 0.026, 0.016, M.FEU, ROUGE_VIF, 0, 12, 1);
    patch(1, W * 0.68, W * 0.87, cyR - 0.040, cyR - 0.016, 0.019, M.CLIGNO, 0, 0, 3, 1);
    patch(1, W * 0.50, W * 0.63, cyR - 0.040, cyR - 0.018, 0.018, M.FEU, RECUL, 0, 2, 1);
  } else if (fe === "vertical") {
    const x0 = W * 0.72, x1 = W * 0.91, hh = Math.min(0.18, (maxYR - yJ) * 0.34);
    patch(1, x0, x1, cyR - hh, cyR + hh, 0.009, M.LAQUE, NOIR, 0, 3, 3);
    patch(1, x0 + 0.012, x1 - 0.012, cyR - hh * 0.2, cyR + hh - 0.012, 0.016, M.FEU, ROUGE_VIF, 0, 2, 2);
    patch(1, x0 + 0.012, x1 - 0.012, cyR - hh * 0.65, cyR - hh * 0.24, 0.016, M.CLIGNO, 0, 0, 2, 1);
    patch(1, x0 + 0.012, x1 - 0.012, cyR - hh + 0.012, cyR - hh * 0.68, 0.016, M.FEU, RECUL, 0, 2, 1);
  } else if (fe === "rond") {
    for (const [xx, rr] of [[W * 0.74, 0.072], [W * 0.52, 0.068]] as const) {
      disque(1, xx, cyR, rr + 0.014, rr + 0.014, 0.009, M.LAQUE, NOIR, 0, 16);
      disque(1, xx, cyR, rr, rr, 0.015, M.FEU, ROUGE, 0, 16);
      anneau(1, xx, cyR, rr * 0.62, rr * 0.62, rr * 0.9, rr * 0.9, 0.018, M.FEU, ROUGE_VIF, 0, 16);
    }
    disque(1, W * 0.52, cyR, 0.032, 0.032, 0.018, M.CLIGNO, 0, 0, 12);
  } else if (fe === "ovale") {
    const cx = W * 0.64, rx = W * 0.22, ry = 0.07;
    disque(1, cx, cyR, rx + 0.012, ry + 0.012, 0.009, M.LAQUE, NOIR, 0, 18);
    disque(1, cx, cyR, rx, ry, 0.014, M.FEU, ROUGE, 0, 18);
    anneau(1, cx, cyR, rx * 0.58, ry * 0.58, rx * 0.88, ry * 0.88, 0.018, M.FEU, ROUGE_VIF, 0, 18);
    disque(1, cx + rx * 0.45, cyR, 0.03, 0.025, 0.018, M.CLIGNO, 0, 0, 10);
  } else if (fe === "triangle") {
    const x0 = W * 0.44, x1 = W * 0.90, hh = 0.095;
    patch(1, x0, x1, (u) => cyR - hh * (0.25 + 0.75 * u), (u) => cyR + hh * (0.4 + 0.6 * u), 0.009, M.LAQUE, NOIR, 0, 6, 2);
    patch(1, x0 + 0.02, x1 - 0.014, (u) => cyR - hh * (0.15 + 0.6 * u), (u) => cyR + hh * (0.3 + 0.55 * u), 0.015, M.FEU, ROUGE_VIF, 0, 5, 1);
    patch(1, x1 - 0.09, x1 - 0.018, cyR - hh * 0.35, cyR + hh * 0.15, 0.018, M.CLIGNO, 0, 0, 2, 1);
  } else {
    // lame, rect : grands blocs rouges francs bien lisibles en plein jour.
    const x0 = W * 0.42, x1 = W * 0.91, hh = fe === "lame" ? 0.056 : 0.075;
    const ySl = (u: number) => cyR + (fe === "lame" ? u * 0.024 : 0);
    patch(1, x0, x1, (u) => ySl(u) - hh, (u) => ySl(u) + hh, 0.009, M.LAQUE, NOIR, 0, 7, 2);
    patch(1, x0 + 0.014, x1 - 0.014, (u) => ySl(u) - hh * 0.8, (u) => ySl(u) + hh * 0.8, 0.014, M.FEU, ROUGE, 0, 6, 1);
    patch(1, x0 + 0.018, x1 - 0.018, (u) => ySl(u) + hh * 0.08, (u) => ySl(u) + hh * 0.66, 0.018, M.FEU, ROUGE_VIF, 0, 6, 1);
    patch(1, x1 - 0.11, x1 - 0.018, (u) => ySl(0.8 + 0.2 * u) - hh * 0.62, (u) => ySl(0.8 + 0.2 * u) - hh * 0.04, 0.018, M.CLIGNO, 0, 0, 2, 1);
    patch(1, x0 + 0.02, x0 + 0.14, (u) => ySl(0.05 + 0.2 * u) - hh * 0.62, (u) => ySl(0.05 + 0.2 * u) - hh * 0.04, 0.018, M.FEU, RECUL, 0, 2, 1);
  }

  // Plaque arrière.
  plaque(1, Math.max(yJ + 0.18, Math.min(cyR - 0.18, yJ + 0.34)), 0.26, 0.056, P.PC_AR);
  // Diffuseur arrière à ailettes (sportives) ou jupe sombre.
  if (!t.baroud) {
    const sport = ["supercar", "gt3rs", "muscle", "coupe", "rallye"].includes(m.carrosserie) || m.id === "gti7" || m.id === "avant_rs" || m.id === "quadri" || m.id === "urus";
    patch(1, 0, W * 0.62, yJ + 0.015, yJ + 0.135, 0.011, M.PLASTIQUE, NOIR, P.PC_AR, 6, 1);
    if (sport) for (const xf of [0.14, 0.28, 0.42]) patch(1, W * xf - 0.012, W * xf + 0.012, yJ + 0.012, yJ + 0.125, 0.026, M.LAQUE, 0x20232a, P.PC_AR, 1, 1);
  }
  if (["chamois", "bronco68", "berlinette"].includes(m.id)) {
    patch(1, 0, W * 0.86, yJ + 0.10, yJ + 0.155, 0.026, M.CHROME, CHROME, P.PC_AR, 8, 1);
  }
}

const place = (p: THREE.Vector3, r: [number, number, number] = [0, 0, 0], e: [number, number, number] = [1, 1, 1]) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...e));

/** Accessoires posés sur la surface, des deux côtés : rétroviseurs, poignées, essuie-glaces, antenne, échappements, barres de toit. */
export function accessoires(ca: Caisse) {
  const { so, t, c, carene, m, couleur } = ca, p = new THREE.Vector3(), h = hacher(m.id), q = carene.p.q, seg = q >= 1 ? 14 : 8;
  const decouvert = t.corps === "cabriolet" || t.corps === "barquette", ancien = m.carrosserie === "classique";
  for (const s of [-1, 1]) {
    // Rétroviseur : pied, coquille galbée et miroir.
    if (t.corps !== "barquette") {
      const z = ca.zPorte + 0.13, y = carene.haut(z) + 0.035;
      carene.surFlanc(z, y - 0.05, p);
      const x = p.x - 0.015, coque = new THREE.SphereGeometry(1, seg, Math.max(6, seg - 4));
      so.geo(new THREE.BoxGeometry(0.07, 0.03, 0.06), M.LAQUE, NOIR, place(new THREE.Vector3(s * (x + 0.03), y - 0.01, z + 0.005), [0, 0, s * 0.15]), P.RETRO);
      so.geo(coque, ancien ? M.CHROME : M.PEINTURE, ancien ? CHROME : (h >>> 9) % 4 === 0 ? NOIR : couleur, place(new THREE.Vector3(s * (x + 0.11), y + 0.028, z - 0.004), [0, s * 0.22, 0], [0.085, 0.058, 0.042]), P.RETRO);
      so.geo(new THREE.CircleGeometry(1, seg), M.CHROME, 0x8fa0b0, place(new THREE.Vector3(s * (x + 0.112), y + 0.028, z + 0.036), [0, s * 0.14, 0], [0.072, 0.046, 1]), P.RETRO);
    }
    // Poignées : affleurantes sur les modernes, palettes chromées sur les anciennes.
    const poignee = (z: number) => {
      const y = carene.haut(z) - 0.085;
      carene.surFlanc(z, y, p);
      so.geo(new THREE.BoxGeometry(0.012, ancien ? 0.02 : 0.028, ancien ? 0.11 : 0.17), ancien ? M.CHROME : M.PEINTURE, ancien ? CHROME : couleur, place(new THREE.Vector3(s * (p.x + (ancien ? 0.012 : 0.004)), y, z)), P.PORTE);
      if (!ancien) so.geo(new THREE.BoxGeometry(0.004, 0.05, 0.2), M.PLASTIQUE, NOIR, place(new THREE.Vector3(s * (p.x - 0.0005), y, z)), P.PORTE);
    };
    if (t.corps !== "barquette") { poignee(ca.zMontant - 0.16); if (t.portes === 4) poignee(ca.zPorteAr - 0.2); }
    // Barres de toit.
    if ((m.carrosserie === "break" || m.carrosserie === "suv" || m.carrosserie === "4x4" || m.carrosserie === "monospace") && q >= 1) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 8; i++) { const z = c.zHaut + 0.12 + ((c.zFin - c.zHaut - 0.22) * i) / 8, x = carene.vitre(z, carene.rive(z)) - 0.055; carene.surDessus(z, x, p); pts.push(new THREE.Vector3(s * x, p.y + (i === 0 || i === 8 ? 0.004 : 0.035), z)); }
      so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.013, 6), M.ALU, m.carrosserie === "4x4" ? NOIR : 0xc8ccd2);
    }
    // Échappements selon l'identité du modèle.
    if (!m.electrique) {
      const ech = t.echappement, yE = t.garde + t.releveAr + 0.07;
      if (ech === "lateral") {
        if (s > 0) {
          const xL = carene.flanc(0, yE + 0.08) + 0.055;
          so.geo(new THREE.CylinderGeometry(0.036, 0.036, 1.35, seg).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(xL, yE + 0.08, 0.15)));
          so.geo(new THREE.CylinderGeometry(0.03, 0.03, 0.2, seg).rotateZ(Math.PI / 2).rotateY(-0.5), M.CHROME, CHROME, place(new THREE.Vector3(xL + 0.04, yE + 0.08, 0.85)));
        }
      } else if (ech === "triple") {
        if (s > 0) for (const [dx, r] of [[-0.085, 0.03], [0, 0.024], [0.085, 0.03]] as const) {
          carene.surFace(1, Math.abs(dx), yE, p);
          so.geo(new THREE.CylinderGeometry(r, r, 0.11, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(dx, yE, p.z - 0.015)));
          so.geo(new THREE.CircleGeometry(r - 0.002, seg), M.PLASTIQUE, 0x050506, place(new THREE.Vector3(dx, yE, p.z + 0.03)));
        }
      } else if (ech === "central") {
        if (m.id === "stingray") {
          // C8 Z06 : 4 sorties centrales rapprochées dans un entourage noir.
          if (s > 0) {
            carene.surFace(1, 0, yE, p);
            so.geo(new THREE.BoxGeometry(0.38, 0.095, 0.06), M.PLASTIQUE, NOIR, place(new THREE.Vector3(0, yE, p.z - 0.025)));
            for (const dx of [-0.125, -0.042, 0.042, 0.125]) {
              carene.surFace(1, Math.abs(dx), yE, p);
              so.geo(new THREE.CylinderGeometry(0.029, 0.029, 0.11, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(dx, yE, p.z - 0.012)));
              so.geo(new THREE.CircleGeometry(0.027, seg), M.PLASTIQUE, 0x050506, place(new THREE.Vector3(dx, yE, p.z + 0.032)));
            }
          }
        } else {
          carene.surFace(1, 0.065, yE, p);
          so.geo(new THREE.CylinderGeometry(0.034, 0.034, 0.11, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(s * 0.065, yE, p.z - 0.015)));
          so.geo(new THREE.CircleGeometry(0.032, seg), M.PLASTIQUE, 0x050506, place(new THREE.Vector3(s * 0.065, yE, p.z + 0.03)));
        }
      } else if (ech === "quad") {
        for (const dx of [0, 0.085]) {
          const xE = (m.l / 2) * 0.48 + dx;
          carene.surFace(1, xE, yE, p);
          so.geo(new THREE.CylinderGeometry(0.032, 0.032, 0.11, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(s * xE, yE, p.z - 0.018)));
          so.geo(new THREE.CircleGeometry(0.029, seg), M.PLASTIQUE, 0x050506, place(new THREE.Vector3(s * xE, yE, p.z + 0.025)));
        }
      } else if (ech === "ovale") {
        const xE = (m.l / 2) * 0.50;
        carene.surFace(1, xE, yE, p);
        so.geo(new THREE.CylinderGeometry(0.038, 0.038, 0.11, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(s * xE, yE, p.z - 0.018), [0, 0, 0], [1.45, 0.85, 1]));
        so.geo(new THREE.CircleGeometry(0.036, seg), M.PLASTIQUE, 0x050506, place(new THREE.Vector3(s * xE, yE, p.z + 0.025), [0, 0, 0], [1.42, 0.82, 1]));
      } else if (ech === "double" || s > 0) {
        const xE = (m.l / 2) * (ech === "double" ? 0.50 : 0.52);
        carene.surFace(1, xE, yE, p);
        so.geo(new THREE.CylinderGeometry(0.034, 0.034, 0.11, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(s * xE, yE, p.z - 0.018)));
        so.geo(new THREE.CircleGeometry(0.032, seg), M.PLASTIQUE, 0x050506, place(new THREE.Vector3(s * xE, yE, p.z + 0.025)));
      }
    }
    // Écopes latérales effilées des moteurs centraux (+ wishbone Z06 sur stingray, + C-line chromée Chiron sur absolue).
    if (["supercar", "corsaire", "tempete", "stingray", "absolue", "nevada"].includes(m.id)) {
      const c8 = m.id === "stingray";
      const zO0 = c8 ? Math.max(ca.zMontant + 0.04, c.zFin + 0.04) : ca.zMontant + 0.08;
      const zO1 = c.zEssAr - c.arche - (c8 ? 0.04 : 0.06);
      const y0 = t.garde + (c8 ? 0.15 : 0.16), y1 = t.ceintAr - (c8 ? 0.04 : 0.06);
      const gE = (z: number, y: number, d: number) => {
        carene.surFlanc(z, y, p);
        return S9(new THREE.Vector3(s * (p.x + d), y, z), new THREE.Vector3(s, 0, 0));
      };
      if (c8) {
        // C8 Z06 : prise d'air latérale boomerang fine et acérée + lame wishbone discrète alignée sur la porte.
        const nSeg = 8;
        const zBack = c.zEssAr - c.arche - 0.035;
        const zAvC = (u: number) => zBack - (0.14 + 0.12 * Math.sin(u * Math.PI) - 0.04 * u);
        const zArC = (u: number) => zBack - 0.025 * Math.pow((u - 0.5) * 2, 2);
        const yB0 = t.garde + 0.18, yB1 = t.ceintAr - 0.07;
        for (let i = 0; i < nSeg; i++) {
          const u0 = i / nSeg, u1 = (i + 1) / nSeg;
          const ya = yB0 + (yB1 - yB0) * u0, yb = yB0 + (yB1 - yB0) * u1;
          so.facette(gE(zAvC(u0), ya, 0.006), gE(zArC(u0), ya, 0.006), gE(zArC(u1), yb, 0.006), M.PLASTIQUE, NOIR);
          so.facette(gE(zAvC(u0), ya, 0.006), gE(zArC(u1), yb, 0.006), gE(zAvC(u1), yb, 0.006), M.PLASTIQUE, NOIR);
          // Lèvre boomerang fine noire laquée épousant exactement le bord avant.
          so.facette(gE(zAvC(u0) - 0.014, ya, 0.012), gE(zAvC(u0) + 0.008, ya, 0.012), gE(zAvC(u1) + 0.008, yb, 0.012), M.LAQUE, NOIR);
          so.facette(gE(zAvC(u0) - 0.014, ya, 0.012), gE(zAvC(u1) + 0.008, yb, 0.012), gE(zAvC(u1) - 0.014, yb, 0.012), M.LAQUE, NOIR);
        }
        // Fine lame wishbone horizontale filant du pli de porte vers la pointe du boomerang.
        const yMid = yB0 + (yB1 - yB0) * 0.56;
        so.facette(gE(zBack - 0.42, yMid - 0.011, 0.012), gE(zBack - 0.14, yMid - 0.012, 0.012), gE(zBack - 0.14, yMid + 0.012, 0.012), M.LAQUE, NOIR);
        so.facette(gE(zBack - 0.42, yMid - 0.011, 0.012), gE(zBack - 0.14, yMid + 0.012, 0.012), gE(zBack - 0.42, yMid + 0.011, 0.012), M.LAQUE, NOIR);
      } else {
        const zAv = (u: number) => zO0 + (zO1 - zO0) * (0.52 - 0.42 * Math.sin(u * Math.PI * 0.85));
        const zAr = (u: number) => zO1 - (zO1 - zO0) * (0.04 + 0.14 * (1 - u));
        // Cavité sombre trapézoïdale / boomerang devant l'aile arrière.
        for (let i = 0; i < 4; i++) {
          const u0 = i / 4, u1 = (i + 1) / 4;
          const ya = y0 + (y1 - y0) * u0, yb = y0 + (y1 - y0) * u1;
          so.facette(gE(zAv(u0), ya, 0.006), gE(zAr(u0), ya, 0.006), gE(zAr(u1), yb, 0.006), M.PLASTIQUE, NOIR);
          so.facette(gE(zAv(u0), ya, 0.006), gE(zAr(u1), yb, 0.006), gE(zAv(u1), yb, 0.006), M.PLASTIQUE, NOIR);
        }
        // Fine ailette horizontale centrée strictement à l'intérieur de l'écope.
        const yMid = (y0 + y1) * 0.5;
        so.facette(gE(zAv(0.5) + 0.025, yMid - 0.012, 0.013), gE(zAr(0.5) - 0.025, yMid - 0.012, 0.013), gE(zAr(0.5) - 0.025, yMid + 0.012, 0.013), M.LAQUE, NOIR);
        so.facette(gE(zAv(0.5) + 0.025, yMid - 0.012, 0.013), gE(zAr(0.5) - 0.025, yMid + 0.012, 0.013), gE(zAv(0.5) + 0.025, yMid + 0.012, 0.013), M.LAQUE, NOIR);
      }
      if (m.id === "absolue") {
        // C-line chromée emblématique de la Chiron : ouverte vers l'avant (-z), plaquée au rail de pavillon jusqu'au bas de caisse.
        const pts: THREE.Vector3[] = [];
        const yBas = t.garde + 0.14;
        for (let i = 0; i <= 16; i++) {
          const u = i / 16, ang = -Math.PI * 0.44 + u * Math.PI * 0.88;
          const z = ca.zMontant + 0.05 + Math.cos(ang) * 0.40;
          const yHautZ = carene.rive(z) - 0.025;
          const yMid = (yBas + yHautZ) * 0.5, ry = (yHautZ - yBas) * 0.5;
          const y = Math.min(yHautZ, yMid + Math.sin(ang) * ry);
          const yLim = carene.haut(z);
          if (y > yLim) {
            const x = Math.max(0.2, carene.vitre(z, Math.min(y, carene.rive(z) - 0.01)) + 0.010);
            pts.push(new THREE.Vector3(s * x, y, z));
          } else {
            carene.surFlanc(z, y, p);
            pts.push(new THREE.Vector3(s * (p.x + 0.010), y, z));
          }
        }
        so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.014, 6), M.CHROME, CHROME);
      }
    }
    // Barquette (criquet) : garde-boues cycle calés sur les roues avant et phares chromés ronds sur pattes propres.
    if (t.corps === "barquette") {
      const zF = c.zEssAv, xF = m.l / 2 - t.pneu * 0.55;
      const arc = new THREE.CylinderGeometry(m.r + 0.055, m.r + 0.055, t.pneu + 0.04, 18, 1, true, -0.85, 1.85).rotateZ(Math.PI / 2);
      so.geo(arc, M.PEINTURE, couleur, place(new THREE.Vector3(s * xF, m.r, zF), [-0.15, 0, 0]));
      so.geo(new THREE.CylinderGeometry(0.009, 0.009, 0.28, 6).rotateZ(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(s * (xF - 0.16), t.nez * 0.85, zF - 0.22)));
      so.geo(new THREE.SphereGeometry(0.095, seg, 10), M.CHROME, CHROME, place(new THREE.Vector3(s * (xF - 0.22), t.nez * 0.96, zF - 0.25), [0, 0, 0], [0.95, 0.95, 0.82]));
      so.geo(new THREE.CircleGeometry(0.088, seg), M.PHARE, BLANC, place(new THREE.Vector3(s * (xF - 0.22), t.nez * 0.96, zF - 0.326), [0, Math.PI, 0]));
    }
    // Cabriolets : montants de pare-brise et arceaux de sécurité derrière les sièges.
    if (decouvert) {
      const a0 = carene.surDessus(c.zBaie + 0.02, carene.vitre(c.zBaie + 0.02, carene.haut(c.zBaie + 0.02)) - 0.02, new THREE.Vector3());
      const xTop = carene.vitre(c.zHaut, m.h - 0.03) - 0.02;
      const b0 = new THREE.Vector3(xTop, m.h - 0.02, c.zHaut);
      so.geo(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(s * a0.x, a0.y, a0.z), new THREE.Vector3(s * b0.x, b0.y, b0.z)), 1, 0.024, 6), M.LAQUE, NOIR);
      if (t.corps === "cabriolet") {
        const zArc = c.zHaut + 0.62;
        so.geo(new THREE.TorusGeometry(0.11, 0.018, 6, 12, Math.PI), M.ALU, 0xc8ccd2, place(new THREE.Vector3(s * 0.36, m.h - 0.14, zArc)));
      }
    }
  }
  // Cabriolets : traverse haute de pare-brise et capote pliée derrière l'habitacle.
  if (decouvert) {
    const xTop = carene.vitre(c.zHaut, m.h - 0.03) - 0.02;
    const pts = [-xTop, 0, xTop].map((x) => new THREE.Vector3(x, m.h - 0.02 - 0.01 * (x === 0 ? -1 : 1), c.zHaut + (x === 0 ? -0.04 : 0)));
    so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.024, 6), M.LAQUE, NOIR);
    if (t.corps === "barquette") {
      const zArc = c.zHaut + 0.56, wArc = carene.demi(zArc) - 0.08;
      const arcPts = [new THREE.Vector3(-wArc, t.ceintAr, zArc), new THREE.Vector3(-wArc * 0.88, m.h + 0.08, zArc), new THREE.Vector3(wArc * 0.88, m.h + 0.08, zArc), new THREE.Vector3(wArc, t.ceintAr, zArc)];
      so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), 14, 0.022, 6), M.CHROME, CHROME);
    } else if (m.signature === "mx" || m.id === "brise") {
      const zCap = c.zFin - 0.02; carene.surDessus(zCap, 0, p);
      so.geo(new THREE.BoxGeometry(m.l * 0.72, 0.1, 0.26), M.TISSU, 0x1a1b1f, place(new THREE.Vector3(0, p.y + 0.02, zCap - 0.08), [0.12, 0, 0]));
    }
  }
  // Prise d'air de capot basse et effilée (rallye, groupe B, Hellcat).
  if (t.priseCapot) {
    const zP = c.zAv + (c.zBaie - c.zAv) * 0.56; carene.surDessus(zP, 0, p);
    const ecope = new THREE.CylinderGeometry(0.16, 0.24, 0.42, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2).scale(1.15, 0.22, 1);
    so.geo(ecope, M.PEINTURE, couleur, place(new THREE.Vector3(0, p.y + 0.012, zP), [0.05, 0, 0]));
    so.geo(new THREE.BoxGeometry(0.28, 0.028, 0.04), M.PLASTIQUE, NOIR, place(new THREE.Vector3(0, p.y + 0.026, zP - 0.19)));
  }
  // Roue de secours sur la porte arrière (4×4, mulet), encastrée au ras du hayon.
  if (t.roueSecours) {
    const yR = (t.garde + t.releveAr + t.queue) * 0.54;
    carene.surFace(1, 0, yR, p);
    so.geo(new THREE.CylinderGeometry(m.r * 0.9, m.r * 0.9, 0.18, Math.max(12, seg)).rotateX(Math.PI / 2), M.GOMME, 0x151518, place(new THREE.Vector3(0, yR, p.z + 0.04)));
    so.geo(new THREE.CylinderGeometry(m.r * 0.54, m.r * 0.54, 0.19, Math.max(10, seg)).rotateX(Math.PI / 2), M.LAQUE, NOIR, place(new THREE.Vector3(0, yR, p.z + 0.04)));
  }
  // Essuie-glaces sur la baie (bornés à la largeur réelle du pare-brise).
  if (t.corps !== "barquette") {
    const demiPB = Math.max(0.45, carene.vitre(c.zBaie + 0.06, t.capot + 0.02) * 0.72);
    for (const [x0, x1] of [[-0.78, -0.04], [0.12, 0.82]] as const) {
      const a = carene.surDessus(c.zBaie + 0.06, x0 * demiPB, new THREE.Vector3()), b = carene.surDessus(c.zBaie + 0.085, x1 * demiPB, new THREE.Vector3());
      a.y += 0.014; b.y += 0.014;
      so.geo(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.0065, 5), M.PLASTIQUE, 0x050506);
    }
  }
  // Antenne : aileron de requin sur les modernes (supprimée sur la Berlinette classique).
  if (!decouvert && t.corps !== "pickup" && m.id !== "berlinette") {
    const z = c.zFin - 0.12; carene.surDessus(z, 0, p);
    if (ancien) so.geo(new THREE.CylinderGeometry(0.002, 0.003, 0.42, 5), M.CHROME, CHROME, place(new THREE.Vector3(0.3, p.y + 0.18, c.zHaut + 0.12), [0.45, 0, 0]));
    else so.geo(new THREE.ConeGeometry(0.03, 0.06, 8), M.LAQUE, (h >>> 5) % 2 ? NOIR : couleur, place(new THREE.Vector3(0, p.y + 0.02, z), [-0.5, 0, 0], [0.6, 1, 2.2]));
  }
  // Becquet de toit des petites sportives, lèvre de coffre (Mustang, coupés) ou becquet bas Z06 (stingray).
  if (t.becquet && m.id === "stingray") {
    const z = c.zAr - 0.13; carene.surDessus(z, 0, p);
    const lg = carene.demi(z) * 1.72, haut = 0.085, y = p.y + haut;
    so.geo(new THREE.BoxGeometry(lg, 0.022, 0.15), M.LAQUE, NOIR, place(new THREE.Vector3(0, y, z + 0.02), [0.16, 0, 0]), P.AILERON);
    for (const s of [-1, 1]) {
      so.geo(new THREE.BoxGeometry(0.022, haut + 0.025, 0.08), M.LAQUE, NOIR, place(new THREE.Vector3(s * lg * 0.34, y - haut / 2, z + 0.01), [-0.1, 0, 0]), P.AILERON);
      so.geo(new THREE.BoxGeometry(0.012, 0.048, 0.17), M.LAQUE, NOIR, place(new THREE.Vector3(s * lg * 0.5, y + 0.008, z + 0.02), [0.16, 0, 0]), P.AILERON);
    }
  } else if (t.becquet && t.corps === "tricorps") {
    const z = c.zAr - 0.12; carene.surDessus(z, 0, p);
    const lg = carene.demi(z) * 1.65;
    so.geo(new THREE.BoxGeometry(lg, 0.038, 0.11), M.LAQUE, NOIR, place(new THREE.Vector3(0, p.y + 0.02, z), [0.22, 0, 0]), P.AILERON);
  } else if ((t.becquet || (t.corps === "bicorps" && (h >>> 14) % 3 === 0 && m.carrosserie !== "gt3rs" && m.carrosserie !== "supercar")) && c.zPied - c.zFin > 0.12) {
    const z = c.zFin - 0.02, xr = carene.vitre(z, carene.rive(z)) - 0.04; carene.surDessus(z, 0, p);
    so.geo(new THREE.BoxGeometry(xr * 2, 0.018, 0.17), M.PEINTURE, couleur, place(new THREE.Vector3(0, p.y - 0.012, z + 0.09), [0.06, 0, 0]));
  }
  // Aileron rapporté : lame profilée sur deux mâts (col-de-cygne haut sur gt3rs), détachable.
  if (ca.o.aileron) {
    const piste = m.carrosserie === "gt3rs" || m.carrosserie === "supercar", hayon = t.corps === "bicorps" || t.corps === "break";
    const z = hayon && !piste ? c.zFin + 0.1 : c.zAr - 0.17; carene.surDessus(Math.min(z, c.zAr - 0.1), 0, p);
    const haut = m.carrosserie === "gt3rs" ? Math.max(0.24, m.h - p.y - 0.05) : piste ? 0.24 : hayon ? 0.07 : 0.13;
    const lg = m.l * (piste ? 0.92 : 0.82), y = p.y + haut;
    so.geo(new THREE.BoxGeometry(lg, 0.022, piste ? 0.24 : 0.18), M.LAQUE, piste ? NOIR : couleur, place(new THREE.Vector3(0, y, z + 0.03), [0.14, 0, 0]), P.AILERON);
    for (const s of [-1, 1]) {
      so.geo(new THREE.BoxGeometry(0.02, haut + 0.03, 0.1), M.LAQUE, NOIR, place(new THREE.Vector3(s * lg * 0.3, y - haut / 2, z + 0.02), [-0.15, 0, 0]), P.AILERON);
      so.geo(new THREE.BoxGeometry(0.012, piste ? 0.12 : 0.06, piste ? 0.28 : 0.19), M.LAQUE, piste ? NOIR : couleur, place(new THREE.Vector3(s * lg * 0.5, y + 0.015, z + 0.03), [0.14, 0, 0]), P.AILERON);
    }
  }
  // Socle du lumineux de taxi.
  if (ca.o.taxi) { carene.surDessus(c.zSommet, 0, p); so.geo(new THREE.BoxGeometry(0.34, 0.018, 0.13), M.LAQUE, NOIR, place(new THREE.Vector3(0, p.y + 0.006, c.zSommet))); }
}

/** Paire de phares escamotables articulés (mx rond, hachi rectangulaire), pivotants autour de l'axe X. */
export function geoEscamotables(ca: Caisse): { groupe: THREE.Group; pivotY: number; pivotZ: number; halos: THREE.Vector3[] } | null {
  const { t, c, m, carene } = ca;
  if (t.optique !== "escamotable" || t.corps === "barquette") return null;
  const zPiv = c.zAv + t.aAv * 0.24 + 0.18, xP = m.l * 0.33;
  const p = carene.surDessus(zPiv, xP, new THREE.Vector3());
  const so = new Soupe(), rond = m.signature === "mx", halos: THREE.Vector3[] = [];
  for (const s of [-1, 1]) {
    if (rond) {
      so.geo(new THREE.BoxGeometry(0.18, 0.12, 0.14), M.PEINTURE, ca.couleur, place(new THREE.Vector3(s * xP, 0.06, -0.05)));
      so.geo(new THREE.CylinderGeometry(0.068, 0.068, 0.02, 16).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(s * xP, 0.06, -0.118)));
      so.geo(new THREE.CircleGeometry(0.06, 16), M.PHARE, BLANC, place(new THREE.Vector3(s * xP, 0.06, -0.13), [0, Math.PI, 0]));
    } else {
      so.geo(new THREE.BoxGeometry(0.2, 0.11, 0.14), M.PEINTURE, ca.couleur, place(new THREE.Vector3(s * xP, 0.055, -0.05)));
      so.geo(new THREE.BoxGeometry(0.16, 0.075, 0.014), M.PHARE, BLANC, place(new THREE.Vector3(s * xP, 0.055, -0.122)));
    }
    halos.push(new THREE.Vector3(s * xP, 0.06, -0.15));
  }
  return { groupe: Object.assign(new THREE.Group(), { userData: { soupe: so } }), pivotY: p.y - 0.02, pivotZ: zPiv, halos };
}
