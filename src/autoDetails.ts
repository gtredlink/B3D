/** Faces avant et arrière (optiques, calandre, prises d'air, plaque) creusées dans la tôle, puis accessoires posés sur la surface. */
import * as THREE from "three";
import { M, N, P, Soupe } from "./autoCoque.ts";
import type { Caisse } from "./autoCaisse.ts";
import { hacher } from "./autoStyles.ts";

const NOIR = 0x0b0c0e, BRUT = 0x1a1b1e, CHROME = 0xdfe3e8, LENTILLE = 0xe9f1fa, ROUGE = 0xc4161c, ROUGE_SOMBRE = 0x6e0d12, BLANC = 0xf4f6f8, PLAQUE = 0xe6e7e2;

/** Distance signée à un rectangle arrondi (négative dedans). */
const boite = (x: number, y: number, cx: number, cy: number, hx: number, hy: number, r: number) => {
  const qx = Math.abs(x - cx) - hx + r, qy = Math.abs(y - cy) - hy + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};
const ovale = (x: number, y: number, cx: number, cy: number, a: number, b: number) => (Math.hypot((x - cx) / a, (y - cy) / b) - 1) * Math.min(a, b);

type F2 = (x: number, y: number) => number;

/** Optiques, calandre et prises d'air d'une face (sens = -1 avant, 1 arrière). À appeler avant la symétrie. */
export function faces(ca: Caisse) {
  const { so, t, c, carene, m } = ca, v = () => so.v, W = m.l / 2, h = hacher(m.id);
  const face = (sens: number) => (k: number) => so.n[k] === N.FLANC && so.m[k] !== M.VIDE && sens * (so.v[k * 27 + 2] + so.v[k * 27 + 11] + so.v[k * 27 + 20]) / 3 > sens * (sens < 0 ? c.zAv + t.aAv + 0.5 : c.zAr - t.aAr - 0.5);
  const avant = face(-1), arriere = face(1);
  /** Zone creusée : joint, paroi inclinée, fond. Renvoie le numéro de zone du fond. */
  const creux = (sur: (k: number) => boolean, f: F2, prof: number, mat: number, coul: number, joint: number | null = NOIR, lentille = false, fin = 0): number => {
    const zone = so.zone(), ar = sur === arriere, g = (k: number) => Math.max(f(v()[k], v()[k + 1]), ar ? c.zAr - t.aAr * 1.1 - v()[k + 2] : v()[k + 2] - c.zAv - t.aAv * 1.15), fond: number[] = [];
    so.ouvrant([g], sur, 0.005, (k) => { fond.push(k); }, joint, M.LAQUE);
    if (lentille) for (const k of fond) so.copie(k, M.VERRE, LENTILLE);
    for (const k of fond) { so.m[k] = mat; so.c[k] = coul; so.z[k] = zone; }
    if (prof) so.enfoncer(fond, (k) => prof * Math.min(1, Math.max(0, -g(k) - 0.005) / 0.018));
    // Maillage fin du fond : les projecteurs et liserés y sont plus petits qu'une maille de tôle.
    if (fin) so.raffiner((k) => so.z[k] === zone, () => true, fin);
    return zone;
  };
  /** Sous-zone d'un fond : feu de jour, projecteur, clignotant. */
  const marquer = (zone: number, f: F2, mat: number, coul: number, lisere = 0) => {
    const sur = (k: number) => so.z[k] === zone, g = (k: number) => f(v()[k], v()[k + 1]), fait = (k: number) => { so.m[k] = mat; so.c[k] = coul; so.z[k] = 0; };
    if (lisere) so.ouvrant([g], sur, lisere, fait, NOIR, M.LAQUE); else so.couper(g, sur, fait);
  };

  // ---------- Face avant ----------
  const yN = t.nez - 0.035, yB = t.garde + t.releveAv;
  so.raffiner(avant, (x, y, z) => y > yB - 0.02 && y < t.nez + 0.06 && z < c.zAv + t.aAv + 0.12, 0.11 / carene.p.q);
  // Lame basse : plastique brut sous le bouclier.
  so.couper((k) => v()[k + 1] - (yB + 0.045), avant, (k) => { so.m[k] = M.PLASTIQUE; so.c[k] = BRUT; });
  let xPhare = W * 0.4, yPhare = yN - 0.085, hPhare = 0.05;
  if (t.optique !== "escamotable") {
    const o = t.optique, pente = o === "felin" ? 0.34 : o === "lame" ? 0.1 : o === "amande" ? 0.45 : 0.04;
    const cx = W * (o === "rond" ? 0.66 : o === "carre" ? 0.7 : o === "amande" ? 0.7 : 0.64), cy = yN - (o === "rond" ? 0.095 : o === "carre" ? 0.095 : o === "amande" ? 0.075 : o === "felin" ? 0.065 : 0.065);
    const hx = W * (o === "lame" ? 0.28 : o === "felin" ? 0.3 : o === "double" ? 0.26 : o === "rect" ? 0.22 : o === "carre" ? 0.17 : 0.13), hy = o === "lame" ? 0.05 : o === "felin" ? 0.075 : o === "double" ? 0.062 : o === "rect" ? 0.072 : o === "carre" ? 0.085 : 0.1;
    const f: F2 = o === "rond" ? (x, y) => Math.hypot(x - cx, y - cy) - 0.1
      : o === "amande" ? (x, y) => ovale(x, y - pente * (x - cx), cx, cy, hx, hy * (1.05 - 0.35 * (x - cx) / hx))
      : o === "felin" ? (x, y) => ovale(x, y - pente * (x - cx), cx, cy, hx, hy * Math.max(0.3, 0.62 + 0.5 * (x - cx) / hx))
      : (x, y) => boite(x, y - pente * (x - cx), cx, cy, hx, hy, o === "lame" ? 0.022 : 0.03);
    const fond = creux(avant, f, 0.028, M.LAQUE, 0x202329, NOIR, true, 0.032 / carene.p.q);
    xPhare = cx - hx; yPhare = cy - pente * hx * 0.5; hPhare = hy;
    // Projecteurs, feu de jour et clignotant.
    const yy = (x: number, y: number) => y - pente * (x - cx);
    if (o === "rond") { marquer(fond, (x, y) => Math.hypot(x - cx, y - cy) - 0.072, M.PHARE, BLANC, 0.006); marquer(fond, (x, y) => Math.abs(Math.hypot(x - cx, y - cy) - 0.086) - 0.004, M.CHROME, CHROME); }
    else {
      const rp = Math.min(hy * 0.62, 0.042), n = o === "double" || o === "lame" || o === "felin" ? 2 : 1;
      for (let i = 0; i < n; i++) { const x0 = cx + hx * (n === 1 ? -0.1 : i ? 0.28 : -0.36); marquer(fond, (x, y) => Math.hypot(x - x0, yy(x, y) - cy + (o === "felin" ? 0.01 : 0)) - rp, M.PHARE, BLANC, 0.005); }
      // Signature : liseré de feu de jour sur le bord haut (ou bas) du boîtier.
      const haut = (h >>> 3) % 2 === 0 || o === "felin";
      marquer(fond, (x, y) => Math.max(Math.abs(yy(x, y) - cy - (haut ? 1 : -1) * (hy - 0.016)) - 0.006, Math.abs(x - cx) - hx * 0.86), M.PHARE, 0xfafcff);
      marquer(fond, (x, y) => Math.max(cx + hx * 0.66 - x, Math.abs(yy(x, y) - cy) - hy * 0.5), M.CLIGNO, 0);
    }
  } else if (t.corps !== "barquette") {
    // Veilleuses et clignotants de bouclier pour les voitures à phares escamotables (mx, hachi).
    const fond = creux(avant, (x, y) => boite(x, y, W * 0.62, yB + 0.22, W * 0.14, 0.028, 0.012), 0.02, M.LAQUE, 0x202329, NOIR, true, 0.032 / carene.p.q);
    marquer(fond, (x, y) => Math.max(x - W * 0.64, Math.abs(y - (yB + 0.22)) - 0.02), M.PHARE, BLANC);
    marquer(fond, (x, y) => Math.max(W * 0.65 - x, Math.abs(y - (yB + 0.22)) - 0.02), M.CLIGNO, 0);
  }
  // Calandre et entrées d'air.
  const barres: { x0: number; x1: number; y: number; sens: number; coul: number; mat: number }[] = [];
  const lames = (x1: number, y0: number, y1: number, pas: number, coul = BRUT, mat: number = M.PLASTIQUE) => { for (let y = y0 + pas * 0.6; y < y1 - pas * 0.3; y += pas) barres.push({ x0: 0, x1, y, sens: -1, coul, mat }); };
  const xG = Math.max(0.12, xPhare - 0.05), hautG = yPhare + hPhare * 0.9, basG = yPhare - hPhare * 1.2, yInf0 = yB + 0.075, yInf1 = Math.min(yB + 0.3, basG - 0.08);
  const cal = t.calandre;
  if (cal === "fine" || cal === "nid") { creux(avant, (x, y) => boite(x, y, 0, (hautG + basG) / 2, xG, (hautG - basG) / 2, 0.012), 0.03, M.PLASTIQUE, NOIR); lames(xG - 0.02, basG, hautG, cal === "nid" ? 0.022 : 0.03, cal === "nid" ? BRUT : CHROME, cal === "nid" ? M.PLASTIQUE : M.CHROME); }
  if (cal === "large") { const y0 = Math.max(yInf0 + 0.02, yN - 0.36); creux(avant, (x, y) => boite(x, y, 0, (yN - 0.03 + y0) / 2, W * 0.4 - (yN - y) * 0.12, (yN - 0.03 - y0) / 2, 0.035), 0.04, M.PLASTIQUE, NOIR, CHROME); lames(W * 0.36, y0, yN - 0.03, 0.04); }
  if (cal === "barres") { const y0 = yN - 0.26; creux(avant, (x, y) => boite(x, y, 0, (yN - 0.02 + y0) / 2, W * 0.36, (yN - 0.02 - y0) / 2, 0.02), 0.03, M.PLASTIQUE, NOIR, CHROME); lames(W * 0.34, y0, yN - 0.02, 0.034, CHROME, M.CHROME); }
  if (cal === "double") { const y0 = yN - 0.2; creux(avant, (x, y) => boite(x, y, W * 0.17, (yN - 0.03 + y0) / 2, W * 0.14, (yN - 0.03 - y0) / 2, 0.035), 0.035, M.PLASTIQUE, NOIR, CHROME); }
  if (cal === "v") {
    // Calandre triangulaire (pointe en bas) entourée de chrome + entrées latérales.
    const yTop = yN - 0.02, yBot = Math.max(yB + 0.1, yN - 0.34);
    creux(avant, (x, y) => Math.max(y - yTop, yBot - y, x - (0.04 + 0.19 * Math.max(0, (y - yBot) / (yTop - yBot)))), 0.04, M.PLASTIQUE, NOIR, CHROME);
    creux(avant, (x, y) => boite(x, y, W * 0.56, yInf0 + 0.08, W * 0.28, 0.075, 0.025), 0.045, M.PLASTIQUE, NOIR);
  }
  if (cal === "fer") {
    // Arche verticale en fer à cheval + grandes prises d'air latérales.
    const yTop = yN - 0.02, yBot = Math.max(yB + 0.09, yN - 0.35), cy = (yTop + yBot) / 2, hy = (yTop - yBot) / 2;
    creux(avant, (x, y) => Math.max(yBot - y, ovale(x, y, 0, cy, W * 0.19, hy)), 0.05, M.PLASTIQUE, NOIR, CHROME);
    creux(avant, (x, y) => boite(x, y, W * 0.58, yInf0 + 0.09, W * 0.26, 0.085, 0.03), 0.05, M.PLASTIQUE, NOIR);
  }
  if (cal === "ovale") creux(avant, (x, y) => ovale(x, y, 0, yB + 0.19, W * 0.34, 0.07), 0.05, M.PLASTIQUE, NOIR);
  else if (cal !== "v" && cal !== "fer") {
    // Entrée d'air basse, commune à presque toutes les faces ; elle s'élargit sur les sportives.
    const large = cal === "basse" || cal === "nid" ? 0.62 : cal === "pleine" ? 0.45 : 0.5, y1 = cal === "pleine" ? yInf0 + 0.07 : yInf1;
    if (y1 - yInf0 > 0.05) { creux(avant, (x, y) => boite(x, y, 0, (yInf0 + y1) / 2, W * large - (y - yInf0) * 0.25, (y1 - yInf0) / 2, 0.025), 0.045, M.PLASTIQUE, NOIR); lames(W * large - 0.06, yInf0, y1, cal === "nid" ? 0.024 : 0.05); }
    if (cal === "basse" || cal === "nid" || (h >>> 6) % 3 === 0) creux(avant, (x, y) => boite(x, y, W * 0.8, yInf0 + 0.085, W * 0.1, 0.07, 0.025), 0.04, M.PLASTIQUE, NOIR);
  }
  if (ca.m.signature === "gti7") {
    const y0 = basG + 0.015;
    ruban(so, ca, -1, 0, W * 0.88, y0, 0.013, -0.012, M.LAQUE, 0xd0121f);
  }
  // Plaque avant (sauf barquette).
  if (t.corps !== "barquette") creux(avant, (x, y) => boite(x, y, 0, Math.max(yInf0 + 0.055, Math.min(basG - 0.075, yB + 0.3)), 0.26, 0.055, 0.008), 0, M.PLASTIQUE, PLAQUE);
  // Phares additionnels intérieurs ronds de l'Alpine A110 (berlinette).
  if (m.id === "berlinette") {
    const cxA = W * 0.35, cyA = yN - 0.1;
    const fAdd = creux(avant, (x, y) => Math.hypot(x - cxA, y - cyA) - 0.072, 0.024, M.LAQUE, 0x202329, CHROME, true, 0.028 / carene.p.q);
    marquer(fAdd, (x, y) => Math.hypot(x - cxA, y - cyA) - 0.056, M.PHARE, BLANC, 0.004);
  }

  // ---------- Face arrière ----------
  const yQ = Math.min(t.queue, carene.haut(c.zAr - t.aAr)) - 0.03, yJ = t.garde + t.releveAr, fe = t.feu;
  so.raffiner(arriere, (x, y, z) => y > yJ - 0.02 && y < yQ + 0.1 && z > c.zAr - t.aAr - 0.12, 0.115 / carene.p.q);
  so.couper((k) => v()[k + 1] - (yJ + (t.baroud ? 0.14 : 0.07)) + 0.03 * Math.max(0, v()[k] - W * 0.55), arriere, (k) => { so.m[k] = M.PLASTIQUE; so.c[k] = BRUT; });
  {
    const cy = yQ - (fe === "vertical" ? 0.15 : 0.09), cx = W * (fe === "vertical" ? 0.86 : fe === "rond" ? 0.62 : 0.62);
    const f: F2 = fe === "bandeau" ? (x, y) => boite(x, y, 0, cy, W * 0.93, 0.032, 0.02)
      : fe === "lame" ? (x, y) => boite(x, y - 0.06 * (x - cx), cx, cy, W * 0.33, 0.04, 0.02)
      : fe === "rond" ? (x, y) => Math.min(Math.hypot(x - W * 0.74, y - cy) - 0.07, Math.hypot(x - W * 0.5, y - cy) - 0.07)
      : fe === "ovale" ? (x, y) => ovale(x, y, cx, cy, W * 0.2, 0.065)
      : fe === "triangle" ? (x, y) => Math.max(boite(x, y, cx, cy, W * 0.3, 0.1, 0.02), (cx - W * 0.3 - x) + Math.abs(y - cy - 0.02) * 2.2 + 0.0)
      : fe === "vertical" ? (x, y) => boite(x, y, cx, cy, W * 0.1, 0.17, 0.03)
      : (x, y) => boite(x, y, cx, cy, W * 0.28, 0.07, 0.025);
    const fond = creux(arriere, f, 0.006, M.FEU, ROUGE_SOMBRE, NOIR, false, 0.055 / carene.p.q);
    // Signature lumineuse, clignotant et feu de recul.
    if (fe === "vertical") { marquer(fond, (x, y) => Math.abs(y - cy - 0.07) - 0.055, M.FEU, ROUGE); marquer(fond, (x, y) => Math.abs(y - cy + 0.05) - 0.035, M.CLIGNO, 0); marquer(fond, (x, y) => Math.abs(y - cy + 0.125) - 0.025, M.FEU, 0xd9dde2); }
    else if (fe === "rond") { marquer(fond, (x, y) => Math.abs(Math.hypot(x - W * 0.74, y - cy) - 0.047) - 0.013, M.FEU, ROUGE); marquer(fond, (x, y) => Math.hypot(x - W * 0.5, y - cy) - 0.03, M.CLIGNO, 0); marquer(fond, (x, y) => Math.abs(Math.hypot(x - W * 0.5, y - cy) - 0.052) - 0.01, M.FEU, ROUGE); }
    else {
      marquer(fond, (x, y) => Math.abs(y - cy - (fe === "lame" ? 0.06 * (x - cx) : 0) - 0.012) - (fe === "bandeau" || fe === "lame" ? 0.009 : 0.022), M.FEU, ROUGE);
      marquer(fond, (x, y) => Math.max(W * 0.74 - x, Math.abs(y - cy + 0.02) - 0.016), M.CLIGNO, 0);
      if (fe !== "bandeau") marquer(fond, (x, y) => Math.max(x - cx + W * 0.12, cx - W * 0.24 - x, Math.abs(y - cy + 0.03) - 0.014), M.FEU, 0xd9dde2);
    }
  }
  creux(arriere, (x, y) => boite(x, y, 0, Math.max(yJ + 0.15, Math.min(yQ - 0.3, yJ + 0.34)), 0.27, 0.06, 0.008), 0.012, M.PLASTIQUE, PLAQUE);
  // Diffuseur ou jupe sombre entre les sorties d'échappement.
  if (!t.baroud) creux(arriere, (x, y) => boite(x, y, 0, yJ + 0.075, W * 0.56, 0.05, 0.02), 0.02, M.PLASTIQUE, NOIR, null);
  for (const b of barres) ruban(so, ca, b.sens, b.x0, b.x1, b.y, 0.011, 0.014, b.mat, b.coul);
}

/** Ruban horizontal plaqué sur une face, en retrait de `retrait` : lame de calandre, jonc. */
function ruban(so: Soupe, ca: Caisse, sens: number, x0: number, x1: number, y: number, demi: number, retrait: number, mat: number, coul: number) {
  const n = Math.max(3, Math.round((x1 - x0) / 0.07)), p = new THREE.Vector3(), q = new THREE.Vector3();
  let prec: number[][] | null = null;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    ca.carene.surFace(sens, x, y - demi, p); ca.carene.surFace(sens, x, y + demi, q);
    const cour = [[p.x, p.y, p.z - sens * retrait, 0, 0.3, sens * 0.95, 0, 0, 0], [q.x, q.y, q.z - sens * retrait, 0, 0.3, sens * 0.95, 0, 0, 0]];
    if (prec) { const [a, b] = prec, [d, e] = cour; so.facette(a, b, e, mat, coul); so.facette(a, e, d, mat, coul); }
    prec = cour;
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
          so.geo(new THREE.CylinderGeometry(r, r, 0.11, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(dx, yE, p.z - 0.03)));
          so.geo(new THREE.CircleGeometry(r - 0.002, seg), M.PLASTIQUE, 0x050506, place(new THREE.Vector3(dx, yE, p.z - 0.015)));
        }
      } else if (ech === "central") {
        carene.surFace(1, 0.065, yE, p);
        so.geo(new THREE.CylinderGeometry(0.034, 0.034, 0.11, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(s * 0.065, yE, p.z - 0.03)));
        so.geo(new THREE.CircleGeometry(0.032, seg), M.PLASTIQUE, 0x050506, place(new THREE.Vector3(s * 0.065, yE, p.z - 0.015)));
      } else if (ech === "quad") {
        for (const dx of [0, 0.085]) {
          const xE = (m.l / 2) * 0.52 + dx;
          carene.surFace(1, xE, yE, p);
          so.geo(new THREE.CylinderGeometry(0.03, 0.03, 0.11, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(s * xE, yE, p.z - 0.032)));
          so.geo(new THREE.CircleGeometry(0.028, seg), M.PLASTIQUE, 0x050506, place(new THREE.Vector3(s * xE, yE, p.z - 0.018)));
        }
      } else if (ech === "ovale") {
        const xE = (m.l / 2) * 0.52;
        carene.surFace(1, xE, yE, p);
        so.geo(new THREE.CylinderGeometry(0.038, 0.038, 0.11, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(s * xE, yE, p.z - 0.032), [0, 0, 0], [1.45, 0.85, 1]));
        so.geo(new THREE.CircleGeometry(0.036, seg), M.PLASTIQUE, 0x050506, place(new THREE.Vector3(s * xE, yE, p.z - 0.018), [0, 0, 0], [1.42, 0.82, 1]));
      } else if (ech === "double" || s > 0) {
        const xE = (m.l / 2) * (ech === "double" ? 0.5 : 0.52);
        carene.surFace(1, xE, yE, p);
        so.geo(new THREE.CylinderGeometry(0.034, 0.034, 0.1, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(s * xE, yE, p.z - 0.035)));
        so.geo(new THREE.CircleGeometry(0.032, seg), M.PLASTIQUE, 0x050506, place(new THREE.Vector3(s * xE, yE, p.z - 0.02)));
      }
    }
    // Prises d'air latérales des moteurs centraux (supercar, corsaire, tempete, stingray, absolue, nevada).
    if (["supercar", "corsaire", "tempete", "stingray", "absolue", "nevada"].includes(m.id)) {
      const zO = c.zEssAr - c.arche - 0.14, yO = (t.caractAv + t.caractAr) * 0.5;
      carene.surFlanc(zO, yO, p);
      so.geo(new THREE.BoxGeometry(0.06, 0.24, 0.42), M.PLASTIQUE, NOIR, place(new THREE.Vector3(s * (p.x - 0.015), yO, zO), [0, s * 0.08, 0]));
      so.geo(new THREE.BoxGeometry(0.025, 0.26, 0.05), M.LAQUE, NOIR, place(new THREE.Vector3(s * (p.x + 0.01), yO, zO + 0.19)));
    }
    // Barquette (criquet) : garde-boues cycle sur les roues avant et phares ronds sur pattes.
    if (t.corps === "barquette") {
      const zF = c.zEssAv, xF = m.l / 2 - t.pneu * 0.65;
      const arc = new THREE.CylinderGeometry(m.r + 0.045, m.r + 0.045, t.pneu + 0.04, 16, 1, true, -0.7, 1.5).rotateZ(Math.PI / 2);
      so.geo(arc, M.PEINTURE, couleur, place(new THREE.Vector3(s * xF, m.r, zF), [-0.15, 0, 0]));
      so.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6).rotateZ(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(s * (xF - 0.14), t.nez * 0.82, zF - 0.22)));
      so.geo(new THREE.SphereGeometry(0.075, seg, 10), M.CHROME, CHROME, place(new THREE.Vector3(s * (xF - 0.18), t.nez * 0.92, zF - 0.26), [0, 0, 0], [0.95, 0.95, 0.85]));
      so.geo(new THREE.CircleGeometry(0.068, seg), M.PHARE, BLANC, place(new THREE.Vector3(s * (xF - 0.18), t.nez * 0.92, zF - 0.324), [0, Math.PI, 0]));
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
      // Grand arceau tubulaire de sécurité sur la barquette.
      const zArc = c.zHaut + 0.56, wArc = carene.demi(zArc) - 0.08;
      const arcPts = [new THREE.Vector3(-wArc, t.ceintAr, zArc), new THREE.Vector3(-wArc * 0.88, m.h + 0.08, zArc), new THREE.Vector3(wArc * 0.88, m.h + 0.08, zArc), new THREE.Vector3(wArc, t.ceintAr, zArc)];
      so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), 14, 0.022, 6), M.CHROME, CHROME);
    } else if (m.signature === "mx" || m.id === "brise") {
      // Capote pliée en tissu noir derrière les appuie-têtes.
      const zCap = c.zFin - 0.02; carene.surDessus(zCap, 0, p);
      so.geo(new THREE.BoxGeometry(m.l * 0.72, 0.1, 0.26), M.TISSU, 0x1a1b1f, place(new THREE.Vector3(0, p.y + 0.02, zCap - 0.08), [0.12, 0, 0]));
    }
  }
  // Prise d'air de capot (rallye, groupe B, muscle compresseur).
  if (t.priseCapot) {
    const zP = c.zAv + (c.zBaie - c.zAv) * 0.55; carene.surDessus(zP, 0, p);
    so.geo(new THREE.BoxGeometry(0.42, 0.065, 0.34), M.PEINTURE, couleur, place(new THREE.Vector3(0, p.y + 0.025, zP), [0.06, 0, 0]));
    so.geo(new THREE.BoxGeometry(0.36, 0.04, 0.04), M.PLASTIQUE, NOIR, place(new THREE.Vector3(0, p.y + 0.032, zP - 0.16)));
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
  // Antenne : aileron de requin sur les modernes, fouet sur les anciennes.
  if (!decouvert && t.corps !== "pickup") {
    const z = c.zFin - 0.12; carene.surDessus(z, 0, p);
    if (ancien) so.geo(new THREE.CylinderGeometry(0.002, 0.003, 0.5, 5), M.CHROME, CHROME, place(new THREE.Vector3(0.3, p.y + 0.22, c.zHaut + 0.1), [0.5, 0, 0]));
    else so.geo(new THREE.ConeGeometry(0.03, 0.06, 8), M.LAQUE, (h >>> 5) % 2 ? NOIR : couleur, place(new THREE.Vector3(0, p.y + 0.02, z), [-0.5, 0, 0], [0.6, 1, 2.2]));
  }
  // Becquet de toit des petites sportives.
  if ((t.becquet || (t.corps === "bicorps" && (h >>> 14) % 3 === 0 && m.carrosserie !== "gt3rs" && m.carrosserie !== "supercar")) && c.zPied - c.zFin > 0.12) {
    // Prolonge le pavillon au-dessus de la lunette, dans son alignement.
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
