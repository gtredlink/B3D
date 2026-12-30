/** Faces avant et arrière (optiques, calandre, prises d'air, plaques) en patches 3D galbés nets, puis accessoires posés sur la surface. */
import * as THREE from "three";
import { Bouche } from "./flammes.ts";
import { M, N, P, Soupe } from "./autoCoque.ts";
import type { Caisse } from "./autoCaisse.ts";
import { rivePareBrise } from "./autoCaisse.ts";
import { hacher } from "./autoStyles.ts";
import { Outils, portraitDe } from "./autoPortraits.ts";

const NOIR = 0x0b0c0e, FOND = 0x14161b, BRUT = 0x1a1b1e, CHROME = 0xdfe3e8, ARGENT = 0xbac2cc;
const ROUGE_FOND = 0x7a0c12, ROUGE = 0xb8141c, ROUGE_VIF = 0xe81e28, RECUL = 0xeef3f8;
const BLANC = 0xf4f7fc, DRL = 0xffffff, PLAQUE = 0xe8e9e4, BLEU_EU = 0x1c4da0, ROUGE_GTI = 0xd91420;

const S9 = (p: THREE.Vector3, n: THREE.Vector3) => [p.x, p.y, p.z, n.x, n.y, n.z, 0, 0, 0];

type Ca = Caisse;
/** Fauve S16 : jonc noir du bouclier avant, bas et haut (m). */
export const yBandeS16 = (t: Ca["t"]): [number, number] => { const y = t.garde + t.releveAv; return [y + 0.318, y + 0.392]; };
/** Optique avant : pointe intérieure en x0, passage sur l'aile en x1 ; bas et haut selon u. */
function phareS16(m: Ca["m"], t: Ca["t"], c: Ca["c"], carene: Ca["carene"]) {
  const W = m.l / 2, x0 = W * 0.36, x1 = W * 0.93, y0 = yBandeS16(t)[1] + 0.046, p = new THREE.Vector3();
  const bas = (u: number) => y0 + 0.026 * u * u;
  const plafond = (u: number) => { const s = carene.surFace(-1, x0 + (x1 - x0) * u, y0 + 0.06, p).z; return carene.haut(Math.max(c.zAv + 0.02, s)) - 0.010; };
  const haut = (u: number) => Math.min(Math.max(bas(u) + 0.02, plafond(u)), bas(u) + 0.024 + 0.138 * Math.pow(Math.sin(Math.min(1, u * 1.04) * Math.PI * 0.5), 0.85));
  return { x0, x1, bas, haut };
}

/** Teinte propre aux joints de bouclier relevés sur un modèle : `jointsBoucliers` les reconnaît. */
export const JOINT_RELEVE = 0x08090c;
/**
 * Joint de bouclier sans relevé (ou dont le relevé finit en pleine tôle) : un trait fin de l'arche au bord de l'optique qui tourne sur l'aile.
 * Une optique qui ne tourne pas sur l'aile n'en reçoit pas : un joint ne s'arrête jamais au milieu de la tôle.
 */
export function jointsBoucliers(ca: Ca) {
  const { so, t, c, carene, m, couleur } = ca, outil = new Outils(ca, null);
  if (t.corps === "barquette") return;
  const releve = !!portraitDe(m)?.bouclier;
  for (const [roue, sens, mat] of [[carene.p.roues[0], -1, M.PHARE], [carene.p.roues[1], 1, M.FEU]] as const) {
    // Point de l'optique le plus proche de la roue, sur l'aile.
    const w = so.v;
    if (releve) { // Le trait relevé reste si une garniture ou une optique en cache le bout ; sinon il est effacé.
      const trait: number[] = []; let xMin = 9;
      for (let k = 0, o = 0; k < so.nt; k++, o += 27) if (so.c[k] === JOINT_RELEVE && so.m[k] === M.PLASTIQUE && sens * w[o + 2] > sens * roue.z) { trait.push(k); xMin = Math.min(xMin, w[o], w[o + 9], w[o + 18]); }
      if (!trait.length || xMin > m.l * 0.385) continue;
      for (const k of trait) { so.m[k] = M.PEINTURE; so.c[k] = couleur; }
    }
    let dz = 1e9, yo = 0;
    for (let k = 0, o = 0; k < so.nt; k++, o += 27) {
      if (so.m[k] !== mat && so.m[k] !== M.CLIGNO) continue;
      for (let s = o; s < o + 27; s += 9) {
        const d = sens * (w[s + 2] - roue.z), y = w[s + 1];
        if (d < dz && d > roue.arche * 0.5 && w[s] > m.l * 0.40 && y > roue.r + roue.arche * 0.4 && y < carene.haut(w[s + 2]) - 0.02) { dz = d; yo = y; }
      }
    }
    if (dz > roue.arche + 0.34) continue;
    // Départ sur l'arche, plus bas que l'optique ou à sa hauteur.
    const a = Math.max(0.35, Math.min(1.05, Math.asin(Math.min(1, (yo - 0.04 - roue.r) / roue.arche)))), d0 = Math.cos(a) * (roue.arche + 0.012), y0 = roue.r + Math.sin(a) * (roue.arche + 0.012);
    if (dz - d0 < 0.03) continue;
    // Taillé dans la tôle : un ruban posé s'y enfoncerait par endroits.
    const l = Math.hypot(dz - d0, yo - y0), ux = (-(yo - y0) / l) * 0.0032, uy = ((dz - d0) / l) * 0.0032, f = dz + 0.01;
    const D = (d: number) => roue.z + sens * d - c.zAv, trait: [number, number][] = [[D(d0 + ux), y0 + uy], [D(f + ux), yo + uy], [D(f - ux), yo - uy], [D(d0 - ux), y0 - uy]];
    outil.flanc(-1, sens < 0 ? trait : trait.reverse(), M.PLASTIQUE, 0x08090b);
  }
}

/** Optiques, calandre et prises d'air d'une face (sens = -1 avant, 1 arrière) en maillages 3D galbés. À appeler avant la symétrie. */
/** Face électrique lisse, sans calandre. */
const NEZ_ELEC = new Set(["electrique", "eclair_sr", "eclair_y", "foudre_x", "plaid", "taxi_elec"]);

export function faces(ca: Caisse) {
  const { so, t, c, carene, m, couleur } = ca, v = () => so.v, W = m.l / 2, h = hacher(m.id), ID = m.id;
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

  /** Trapèze galbé sur une face : largeurs xBot en bas et xTop en haut. */
  const trapeze = (
    sens: number, xBot: number, xTop: number, yBot: number, yTop: number,
    dep: number, mat: number, coul: number, piece = 0, nu = 8, nv = 3,
  ) => {
    const grid: number[][][] = [];
    for (let j = 0; j <= nv; j++) {
      const w = j / nv, y = yBot + (yTop - yBot) * w, xm = xBot + (xTop - xBot) * w, col: number[][] = [];
      for (let i = 0; i <= nu; i++) col.push(ptOut(sens, Math.max(0, xm * (i / nu)), y, dep).p);
      grid.push(col);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const A = grid[j][i], B = grid[j][i + 1], C = grid[j + 1][i + 1], D = grid[j + 1][i];
      so.facette(A, B, C, mat, coul, piece); so.facette(A, C, D, mat, coul, piece);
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

  /** Anneau creux rond ou ovale (feux ronds Godai, Corsaro, angel eyes Brennwald, calandre ovale). */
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

  /** Disque ou anneau posé sur le galbe supérieur du capot/aile avant (Boxer Piste). */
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

  /** Ruban galbé sur le dessus (capot, ailes, capot moteur) entre x0..x1 et z0(u)..z1(u). */
  const patchDessus = (x0: number, x1: number, z0: number | ((u: number) => number), z1: number | ((u: number) => number), dep: number, mat: number, coul: number, piece = 0, nu = 8, nv = 2) => {
    const f0 = typeof z0 === "number" ? () => z0 : z0, f1 = typeof z1 === "number" ? () => z1 : z1;
    const grid: number[][][] = [];
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, x = x0 + (x1 - x0) * u, za = f0(u), zb = f1(u), col: number[][] = [];
      for (let j = 0; j <= nv; j++) col.push(surDessusPt(x, za + (zb - za) * (j / nv), dep));
      grid.push(col);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const A = grid[i][j], B = grid[i + 1][j], C = grid[i + 1][j + 1], D = grid[i][j + 1];
      so.facette(A, B, C, mat, coul, piece); so.facette(A, C, D, mat, coul, piece);
    }
  };
  /** Grille de louvres : n fentes minces sur le dessus, de x0..x1, entre z0 et z1. */
  const louvres = (x0: number, x1: number, z0: number, z1: number, n: number, coul = NOIR, piece = 0, ep = 0.022) => {
    for (let i = 0; i < n; i++) {
      const zc = z0 + ((i + 0.5) * (z1 - z0)) / n;
      patchDessus(x0, x1, zc - ep / 2, zc + ep / 2, 0.010, M.PLASTIQUE, coul, piece, 4, 1);
    }
  };

  /** Cote z de la tôle réellement maillée au point (x, y) d'une face, au plus près de la surface calculée ; NaN hors de toute facette. */
  const toleEn = (sens: number, x: number, y: number) => {
    const w = so.v, z0 = carene.surFace(sens, x, y, new THREE.Vector3()).z;
    let z = NaN;
    for (let t = 0, o = 0; t < so.nt; t++, o += 27) {
      if (so.m[t] === M.VIDE || Math.abs(w[o + 2] - z0) > 0.6) continue;
      const ax = w[o] - x, ay = w[o + 1] - y, bx = w[o + 9] - x, by = w[o + 10] - y, cx = w[o + 18] - x, cy = w[o + 19] - y;
      const a = bx * cy - by * cx, b = cx * ay - cy * ax, c2 = ax * by - ay * bx;
      if ((a < 0 || b < 0 || c2 < 0) && (a > 0 || b > 0 || c2 > 0)) continue;
      const d = a + b + c2; if (Math.abs(d) < 1e-9) continue;
      const q = (a * w[o + 2] + b * w[o + 11] + c2 * w[o + 20]) / d;
      if (Math.abs(q - z0) < 0.09 && !(sens * (q - z) <= 0)) z = q;
    }
    return z;
  };
  /** Plaque européenne posée contre la tôle maillée, tranche fermée jusqu'à elle ; bandes bleues aux deux bouts. */
  const plaque = (sens: number, cy: number, halfW: number, halfH: number, piece: number) => {
    const X = halfW + 0.012, Y = halfH + 0.01, nu = 4, base: [number, number][] = [];
    for (let i = 0; i <= nu; i++) {
      const x = Math.max(0.002, (X * i) / nu), zs = [cy - Y, cy, cy + Y].map((y) => { const z = toleEn(sens, x, y); return Number.isNaN(z) ? carene.surFace(sens, x, y, new THREE.Vector3()).z : z; });
      const creux = Math.max(0, sens * (zs[1] - (zs[0] + zs[2]) / 2)); // tôle bombée : la plaque droite passe devant
      base.push([zs[0] + sens * creux, zs[2] + sens * creux]);
    }
    const pt = (x: number, w: number, dep: number) => {
      const f = Math.min(nu - 1e-6, (x / X) * nu), i = Math.floor(f), u = f - i, k = (w + 1) / 2;
      const zb = base[i][0] + (base[i + 1][0] - base[i][0]) * u, zh = base[i][1] + (base[i + 1][1] - base[i][1]) * u, nx = -sens * ((base[i + 1][0] - base[i][0]) * nu) / X, ny = -sens * (zh - zb) / (2 * Y), l = Math.hypot(nx, ny, 1);
      return [x + (nx / l) * dep * (x > 0 ? 1 : 0), cy + w * Y + (ny / l) * dep, zb + (zh - zb) * k + (sens / l) * dep, nx / l, ny / l, sens / l, 0, 0, 0];
    };
    const pan = (x0: number, x1: number, h: number, dep: number, coul: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n, A = pt(a, -h, dep), B = pt(b, -h, dep), C = pt(b, h, dep), D = pt(a, h, dep);
        so.facette(A, B, C, M.PLASTIQUE, coul, piece); so.facette(A, C, D, M.PLASTIQUE, coul, piece);
      }
    };
    const EP = 0.006, k = halfH / Y;
    pan(0, X, 1, EP, NOIR, nu); pan(0, halfW, k, EP + 0.003, PLAQUE, nu); pan(halfW - 0.048, halfW - 0.004, k * 0.95, EP + 0.0055, BLEU_EU, 1);
    // Tranche du support, jusque sous la tôle.
    const joue = (a: number[], b: number[], c2: number[], d: number[], n: number[]) => { for (const q of [a, b, c2, d]) { q[3] = n[0]; q[4] = n[1]; q[5] = n[2]; } so.facette(a, b, c2, M.PLASTIQUE, NOIR, piece); so.facette(a, c2, d, M.PLASTIQUE, NOIR, piece); };
    for (const h of [-1, 1]) for (let i = 0; i < nu; i++) { const a = (X * i) / nu, b = (X * (i + 1)) / nu; joue(pt(a, h, EP), pt(b, h, EP), pt(b, h, -0.012), pt(a, h, -0.012), [0, h, 0]); }
    joue(pt(X, -1, EP), pt(X, 1, EP), pt(X, 1, -0.012), pt(X, -1, -0.012), [1, 0, 0]);
  };

  // Visage relevé sur la vraie voiture : il remplace toutes les formes génériques.
  const portrait = portraitDe(m);
  if (portrait?.visage) { const outils = new Outils(ca, { patch, disque, anneau, barre, plaque }); portrait.visage(outils); outils.repetiteurs(); outils.doubler(); return; }

  // ---------- Face avant ----------
  const yN = t.nez - 0.03, yB = t.garde + t.releveAv;
  // Lame basse en plastique brut découpée proprement dans la tôle.
  so.couper((k) => v()[k + 1] - (yB + 0.045), avant, (k) => { so.m[k] = M.PLASTIQUE; so.c[k] = BRUT; });
  const zH_ref = c.zAv + t.aAv * 0.92;
  const maxYAv = carene.haut(zH_ref) - 0.028;
  const yPhC = Math.min(maxYAv - 0.07, yN - 0.095);
  let xPhIn = W * 0.42, yPhBas = yPhC - 0.06, yPhHaut = yPhC + 0.06;

  /** Optique moderne fin : boîtier sombre à fleur, fond argent, projecteurs LED et signature lumineuse le long d'un bord. */
  const phareSlim = (x0: number, x1: number, yb0: number, yb1: number, yh0: number, yh1: number, nL: number, drlHaut: boolean) => {
    const yBas = (u: number) => yb0 + (yb1 - yb0) * u, yHaut = (u: number) => yh0 + (yh1 - yh0) * u;
    patch(-1, x0, x1, yBas, yHaut, 0.009, M.LAQUE, FOND, 0, 10, 2);
    patch(-1, x0 + 0.016, x1 - 0.06, (u) => yBas(u) + 0.010, (u) => yHaut(u) - 0.014, 0.014, M.PHARE, ARGENT, 0, 8, 1);
    for (let i = 0; i < nL; i++) {
      const u = nL === 1 ? 0.42 : 0.26 + (0.44 * i) / (nL - 1);
      const xc = x0 + (x1 - x0) * u, yc = (yBas(u) + yHaut(u)) * 0.5 - 0.004 * (i === 0 ? 1 : -1);
      disque(-1, xc, yc, Math.min(0.040, (yHaut(u) - yBas(u)) * 0.60), Math.min(0.036, (yHaut(u) - yBas(u)) * 0.40), 0.017, M.PHARE, DRL, 0, 14);
    }
    const yy = (u: number) => (drlHaut ? yHaut(u) - 0.016 : yBas(u) + 0.016);
    barre(-1, x0 + 0.012, yy(0.02), x1 - 0.018, yy(0.98), 0.008, 0.020, M.PHARE, DRL, 0, 6);
    patch(-1, x1 - 0.052, x1 - 0.010, (u) => yBas(0.86 + 0.14 * u) + 0.008, (u) => yBas(0.86 + 0.14 * u) + Math.min(0.026, (yHaut(0.9) - yBas(0.9)) * 0.36), 0.019, M.CLIGNO, 0, 0, 1, 1);
  };

  if (t.corps !== "barquette") {
    const o = t.optique;
    if (m.id === "monolithe") {
      // Un seul trait de lumière sur toute la largeur du nez, projecteurs cachés dessous.
      const y = Math.min(maxYAv - 0.05, yN - 0.05);
      patch(-1, 0, W * 0.95, y - 0.030, y + 0.024, 0.008, M.LAQUE, 0x111316, 0, 14, 1);
      patch(-1, 0, W * 0.84, y - 0.010, y + 0.016, 0.014, M.PHARE, DRL, 0, 12, 1);
      patch(-1, W * 0.85, W * 0.93, y - 0.010, y + 0.016, 0.014, M.CLIGNO, 0, 0, 2, 1);
      patch(-1, W * 0.62, W * 0.86, yB + 0.20, yB + 0.25, 0.012, M.PHARE, ARGENT, 0, 4, 1);
      xPhIn = W * 0.5; yPhBas = y - 0.05; yPhHaut = y + 0.03;
    } else if (m.id === "berline_l6") {
      // Isar L6 : boîtier effilé sous la ligne d'aile, double anneau « angel eyes » par côté.
      const x0 = W * 0.43, x1 = W * 0.89, cy = Math.min(maxYAv - 0.09, yN - 0.105);
      const yBas = (u: number) => cy - 0.050 + u * 0.012, yHaut = (u: number) => cy + 0.044 + u * 0.030;
      patch(-1, x0, x1, yBas, yHaut, 0.009, M.LAQUE, FOND, 0, 10, 2);
      patch(-1, x0 + 0.02, x1 - 0.065, (u) => yBas(u) + 0.010, (u) => yHaut(u) - 0.012, 0.014, M.PHARE, ARGENT, 0, 8, 1);
      for (const xf of [0.30, 0.64]) {
        const cx = x0 + (x1 - x0) * xf, cc = (yBas(xf) + yHaut(xf)) * 0.5;
        disque(-1, cx, cc, 0.036, 0.036, 0.016, M.LAQUE, FOND, 0, 16);
        anneau(-1, cx, cc, 0.025, 0.025, 0.035, 0.035, 0.020, M.PHARE, DRL, 0, 18);
        disque(-1, cx, cc, 0.022, 0.022, 0.018, M.PHARE, BLANC, 0, 14);
      }
      patch(-1, x1 - 0.050, x1 - 0.008, (u) => yBas(0.86 + 0.14 * u) + 0.008, (u) => yBas(0.86 + 0.14 * u) + 0.030, 0.019, M.CLIGNO, 0, 0, 1, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.05; yPhHaut = cy + 0.075;
    } else if (m.id === "ambassade" || m.id === "taxi_diesel") {
      // Kontor : optique effilé, sourcil LED supérieur, deux projecteurs à LED.
      const x0 = W * 0.47, x1 = W * 0.90, cy = Math.min(maxYAv - 0.085, yN - 0.095);
      const yBas = (u: number) => cy - 0.042 - u * 0.008, yHaut = (u: number) => cy + 0.045 - u * 0.017;
      patch(-1, x0, x1, yBas, yHaut, 0.009, M.LAQUE, FOND, 0, 10, 2);
      patch(-1, x0 + 0.018, x1 - 0.06, (u) => yBas(u) + 0.009, (u) => yHaut(u) - 0.013, 0.014, M.PHARE, ARGENT, 0, 8, 1);
      barre(-1, x0 + 0.012, yHaut(0.02) - 0.014, x1 - 0.016, yHaut(0.98) - 0.014, 0.008, 0.020, M.PHARE, DRL, 0, 6);
      for (const u of [0.32, 0.62]) {
        const xc = x0 + (x1 - x0) * u, yc = (yBas(u) + yHaut(u)) * 0.5 - 0.006;
        disque(-1, xc, yc, 0.034, 0.028, 0.018, M.PHARE, DRL, 0, 14);
      }
      patch(-1, x1 - 0.052, x1 - 0.010, (u) => yBas(0.86 + 0.14 * u) + 0.008, (u) => yBas(0.86 + 0.14 * u) + 0.026, 0.019, M.CLIGNO, 0, 0, 1, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.05; yPhHaut = cy + 0.045;
    } else if (m.id === "quadri") {
      // Alfa Giulia : optique fin et agressif, triple signature LED en U.
      const x0 = W * 0.42, x1 = W * 0.90, cy = Math.min(maxYAv - 0.085, yN - 0.095);
      const yBas = (u: number) => cy - 0.040 + u * 0.018, yHaut = (u: number) => cy + 0.032 + u * 0.026;
      patch(-1, x0, x1, yBas, yHaut, 0.009, M.LAQUE, NOIR, 0, 10, 2);
      patch(-1, x0 + 0.018, x1 - 0.055, (u) => yBas(u) + 0.009, (u) => yHaut(u) - 0.011, 0.014, M.PHARE, ARGENT, 0, 8, 1);
      barre(-1, x0 + 0.014, yBas(0.04) + 0.012, x1 - 0.03, yBas(0.96) + 0.012, 0.007, 0.020, M.PHARE, DRL, 0, 5);
      for (const u of [0.30, 0.48, 0.66]) {
        const xc = x0 + (x1 - x0) * u, yc = (yBas(u) + yHaut(u)) * 0.5;
        anneau(-1, xc, yc, 0.014, 0.014, 0.023, 0.023, 0.018, M.PHARE, DRL, 0, 12);
        disque(-1, xc, yc, 0.014, 0.014, 0.017, M.PHARE, BLANC, 0, 10);
      }
      patch(-1, x1 - 0.050, x1 - 0.008, (u) => yBas(0.86 + 0.14 * u) + 0.008, (u) => yBas(0.86 + 0.14 * u) + 0.026, 0.019, M.CLIGNO, 0, 0, 1, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.04; yPhHaut = cy + 0.06;
    } else if (NEZ_ELEC.has(m.id)) {
      // Berline électrique : optique en amande remontant sur l'aile, bandeau LED en sourcil, calandre pleine.
      const pl = m.id === "plaid" || m.id === "foudre_x";
      const x0 = W * (pl ? 0.45 : 0.43), x1 = W * (pl ? 0.90 : 0.89), cy = Math.min(maxYAv - 0.085, yN - (pl ? 0.085 : 0.095));
      const yBas = (u: number) => cy - 0.040 + u * 0.020, yHaut = (u: number) => cy + 0.024 + u * 0.032;
      patch(-1, x0, x1, yBas, yHaut, 0.009, M.LAQUE, FOND, 0, 10, 2);
      patch(-1, x0 + 0.016, x1 - 0.055, (u) => yBas(u) + 0.009, (u) => yHaut(u) - 0.011, 0.014, M.PHARE, ARGENT, 0, 8, 1);
      barre(-1, x0 + 0.012, yHaut(0.03) - 0.013, x1 - 0.016, yHaut(0.97) - 0.013, 0.007, 0.020, M.PHARE, DRL, 0, 6);
      for (const u of [0.34, 0.62]) {
        const xc = x0 + (x1 - x0) * u, yc = (yBas(u) + yHaut(u)) * 0.5 - 0.005;
        disque(-1, xc, yc, 0.036, 0.024, 0.018, M.PHARE, DRL, 0, 14);
      }
      patch(-1, x1 - 0.050, x1 - 0.008, (u) => yBas(0.86 + 0.14 * u) + 0.008, (u) => yBas(0.86 + 0.14 * u) + 0.024, 0.019, M.CLIGNO, 0, 0, 1, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.04; yPhHaut = cy + 0.055;
    } else if (m.id === "avant_rs") {
      // Basalt : boîtier anguleux, signature LED en segments verticaux.
      const x0 = W * 0.46, x1 = W * 0.90, cy = Math.min(maxYAv - 0.085, yN - 0.09);
      const yBas = (u: number) => cy - 0.044 + u * 0.010, yHaut = (u: number) => cy + 0.038 + u * 0.012;
      patch(-1, x0, x1, yBas, yHaut, 0.009, M.LAQUE, FOND, 0, 10, 2);
      patch(-1, x0 + 0.016, x1 - 0.06, (u) => yBas(u) + 0.010, (u) => yHaut(u) - 0.012, 0.014, M.PHARE, ARGENT, 0, 8, 1);
      for (const u of [0.18, 0.34, 0.50]) {
        const xc = x0 + (x1 - x0) * u;
        barre(-1, xc, yBas(u) + 0.012, xc, yHaut(u) - 0.014, 0.007, 0.020, M.PHARE, DRL, 0, 2);
      }
      disque(-1, x0 + (x1 - x0) * 0.68, cy, 0.036, 0.026, 0.018, M.PHARE, DRL, 0, 14);
      patch(-1, x1 - 0.050, x1 - 0.008, (u) => yBas(0.86 + 0.14 * u) + 0.008, (u) => yBas(0.86 + 0.14 * u) + 0.026, 0.019, M.CLIGNO, 0, 0, 1, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.04; yPhHaut = cy + 0.055;
    } else if (m.id === "fjord") {
      // Fjord : double phare rond dans un boîtier noir rectangulaire, cerclage chrome.
      const cy = Math.min(maxYAv - 0.105, yN - 0.115);
      patch(-1, W * 0.47, W * 0.90, cy - 0.088, cy + 0.088, 0.008, M.PLASTIQUE, NOIR, 0, 6, 2);
      for (const cx of [W * 0.59, W * 0.79] as const) {
        const rr = 0.072;
        disque(-1, cx, cy, rr + 0.012, rr + 0.012, 0.011, M.CHROME, CHROME, 0, 18);
        anneau(-1, cx, cy, rr - 0.006, rr - 0.006, rr + 0.005, rr + 0.005, 0.016, M.CHROME, CHROME, 0, 18);
        disque(-1, cx, cy, rr - 0.006, rr - 0.006, 0.015, M.PHARE, BLANC, 0, 18);
        disque(-1, cx, cy, rr * 0.42, rr * 0.42, 0.019, M.PHARE, DRL, 0, 12);
      }
      patch(-1, W * 0.865, W * 0.895, cy - 0.030, cy + 0.030, 0.017, M.CLIGNO, 0, 0, 1, 2);
      xPhIn = W * 0.47; yPhBas = cy - 0.088; yPhHaut = cy + 0.088;
    } else if (m.id === "4x4" || m.id === "mulet") {
      // Franchisseur : boîtier carré noir, phare rond cerclé, veilleuse et clignotant.
      const rr = m.id === "mulet" ? 0.092 : 0.105, cx = W * 0.68, cy = Math.min(maxYAv - rr - 0.05, yN - rr - 0.055);
      patch(-1, W * 0.46, W * 0.92, cy - rr - 0.045, cy + rr + 0.045, 0.008, M.PLASTIQUE, NOIR, 0, 4, 2);
      disque(-1, cx, cy, rr + 0.016, rr + 0.016, 0.011, M.CHROME, 0x30343c, 0, 20);
      anneau(-1, cx, cy, rr - 0.006, rr - 0.006, rr + 0.008, rr + 0.008, 0.016, M.CHROME, CHROME, 0, 20);
      disque(-1, cx, cy, rr - 0.006, rr - 0.006, 0.015, M.PHARE, BLANC, 0, 20);
      disque(-1, cx, cy, rr * 0.44, rr * 0.44, 0.019, M.PHARE, DRL, 0, 14);
      patch(-1, W * 0.50, W * 0.57, cy - 0.028, cy + 0.028, 0.016, M.CLIGNO, 0, 0, 2, 2);
      patch(-1, W * 0.79, W * 0.86, cy - 0.024, cy + 0.024, 0.016, M.PHARE, DRL, 0, 2, 2);
      xPhIn = W * 0.44; yPhBas = cy - rr; yPhHaut = cy + rr;
    } else if (m.id === "baroudeur" || m.id === "colosse") {
      // Pick-up : grand bloc carré à signature lumineuse en C, projecteur central, clignotant ambre.
      const x0 = W * 0.55, x1 = W * 0.90, cy = Math.min(maxYAv - 0.13, yN - 0.15), hh = m.id === "colosse" ? 0.13 : 0.115;
      patch(-1, x0, x1, cy - hh, cy + hh, 0.009, M.LAQUE, FOND, 0, 8, 2);
      patch(-1, x0 + 0.030, x1 - 0.060, cy - hh + 0.030, cy + hh - 0.030, 0.014, M.PHARE, ARGENT, 0, 6, 2);
      disque(-1, x0 + (x1 - x0) * 0.44, cy, 0.050, 0.048, 0.018, M.PHARE, DRL, 0, 16);
      barre(-1, x1 - 0.045, cy - hh + 0.030, x1 - 0.045, cy + hh - 0.030, 0.012, 0.020, M.PHARE, DRL, 0, 4);
      barre(-1, x0 + 0.035, cy + hh - 0.032, x1 - 0.045, cy + hh - 0.032, 0.011, 0.020, M.PHARE, DRL, 0, 5);
      barre(-1, x0 + 0.035, cy - hh + 0.032, x1 - 0.045, cy - hh + 0.032, 0.011, 0.020, M.PHARE, DRL, 0, 5);
      patch(-1, x1 - 0.075, x1 - 0.030, cy - 0.03, cy + 0.03, 0.020, M.CLIGNO, 0, 0, 1, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - hh; yPhHaut = cy + hh;
    } else if (m.id === "tribu") {
      const cy = Math.min(maxYAv - 0.09, yN - 0.105);
      phareSlim(W * 0.43, W * 0.89, cy - 0.050, cy - 0.038, cy + 0.042, cy + 0.054, 1, true);
      xPhIn = W * 0.40; yPhBas = cy - 0.05; yPhHaut = cy + 0.052;
    } else if (m.id === "massif") {
      const cy = Math.min(maxYAv - 0.09, yN - 0.10);
      phareSlim(W * 0.45, W * 0.90, cy - 0.048, cy - 0.038, cy + 0.042, cy + 0.052, 1, true);
      xPhIn = W * 0.42; yPhBas = cy - 0.048; yPhHaut = cy + 0.05;
    } else if (m.id === "facteur") {
      const cy = Math.min(maxYAv - 0.10, yN - 0.105);
      phareSlim(W * 0.45, W * 0.90, cy - 0.058, cy - 0.045, cy + 0.048, cy + 0.060, 1, true);
      xPhIn = W * 0.42; yPhBas = cy - 0.06; yPhHaut = cy + 0.055;
    } else if (m.id === "atelier") {
      // Grand fourgon : projecteurs rectangulaires verticaux à vasque claire.
      const cy = Math.min(maxYAv - 0.12, yN - 0.12);
      patch(-1, W * 0.48, W * 0.90, cy - 0.082, cy + 0.082, 0.009, M.LAQUE, FOND, 0, 8, 2);
      patch(-1, W * 0.50, W * 0.86, cy - 0.066, cy + 0.066, 0.014, M.PHARE, ARGENT, 0, 6, 2);
      patch(-1, W * 0.52, W * 0.84, cy - 0.048, cy + 0.048, 0.017, M.PHARE, BLANC, 0, 6, 1);
      patch(-1, W * 0.50, W * 0.86, cy + 0.046, cy + 0.064, 0.019, M.PHARE, DRL, 0, 6, 1);
      patch(-1, W * 0.84, W * 0.88, cy - 0.05, cy + 0.05, 0.019, M.CLIGNO, 0, 0, 1, 2);
      xPhIn = W * 0.46; yPhBas = cy - 0.08; yPhHaut = cy + 0.08;
    } else if (ID === "rallye") {
      // Cimes RS4 : optiques « œil de faucon » effilés, projecteur et DRL en C blanc.
      const x0 = W * 0.40, x1 = W * 0.87, cy = Math.min(maxYAv - 0.085, yN - 0.110);
      const yBas = (u: number) => cy - 0.024 + u * 0.022;
      const yHaut = (u: number) => cy + 0.022 + u * 0.044;
      patch(-1, x0, x1, yBas, yHaut, 0.010, M.LAQUE, NOIR, 0, 10, 3);
      patch(-1, x0 + 0.030, x1 - 0.055, (u) => yBas(u) + 0.008, (u) => yHaut(u) - 0.010, 0.014, M.PHARE, ARGENT, 0, 8, 2);
      disque(-1, x0 + (x1 - x0) * 0.50, cy + 0.014, 0.038, 0.028, 0.018, M.PHARE, DRL, 0, 12);
      // C lumineux : bord haut, retour extérieur et bord bas.
      barre(-1, x0 + 0.040, yHaut(0.22) - 0.014, x1 - 0.025, yHaut(0.92) - 0.014, 0.009, 0.019, M.PHARE, DRL, 0, 5);
      barre(-1, x1 - 0.025, yHaut(0.92) - 0.014, x1 - 0.022, yBas(0.94) + 0.012, 0.009, 0.019, M.PHARE, DRL, 0, 3);
      barre(-1, x1 - 0.022, yBas(0.94) + 0.012, x0 + 0.065, yBas(0.24) + 0.012, 0.008, 0.019, M.PHARE, DRL, 0, 5);
      patch(-1, x1 - 0.056, x1 - 0.014, (u) => yBas(0.86 + 0.12 * u) + 0.008, (u) => yHaut(0.86 + 0.12 * u) - 0.008, 0.018, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.035; yPhHaut = cy + 0.070;
    } else if (ID === "godai") {
      // GT-R R35 : optiques anguleuses en amande, projecteur et signature LED en éclair.
      const x0 = W * 0.44, x1 = W * 0.88, cy = Math.min(maxYAv - 0.085, yN - 0.105);
      const yBas = (u: number) => cy - 0.026 + u * 0.018;
      const yHaut = (u: number) => cy + 0.024 + u * 0.042;
      patch(-1, x0, x1, yBas, yHaut, 0.010, M.LAQUE, FOND, 0, 10, 3);
      patch(-1, x0 + 0.028, x1 - 0.050, (u) => yBas(u) + 0.008, (u) => yHaut(u) - 0.010, 0.014, M.PHARE, ARGENT, 0, 8, 2);
      disque(-1, x0 + (x1 - x0) * 0.56, cy + 0.016, 0.038, 0.028, 0.018, M.PHARE, DRL, 0, 12);
      barre(-1, x0 + 0.020, yBas(0.10) + 0.012, x1 - 0.030, yHaut(0.88) - 0.016, 0.010, 0.019, M.PHARE, DRL, 0, 6);
      barre(-1, x1 - 0.030, yHaut(0.88) - 0.016, x1 - 0.070, yHaut(0.94) - 0.014, 0.008, 0.019, M.PHARE, DRL, 0, 3);
      patch(-1, x1 - 0.054, x1 - 0.012, (u) => yBas(0.88 + 0.12 * u) + 0.008, (u) => yHaut(0.88 + 0.12 * u) - 0.008, 0.018, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.035; yPhHaut = cy + 0.072;
    } else if (ID === "gransport") {
      // Aurélia GT V12 : optiques très fines et effilées, remontant vers l'aile, DRL en trait blanc.
      const x0 = W * 0.42, x1 = W * 0.87, cy = Math.min(maxYAv - 0.075, yN - 0.100);
      const yBas = (u: number) => cy - 0.014 + u * 0.018;
      const yHaut = (u: number) => cy + 0.010 + u * 0.040;
      patch(-1, x0, x1, yBas, yHaut, 0.010, M.LAQUE, FOND, 0, 10, 3);
      patch(-1, x0 + 0.030, x1 - 0.055, (u) => yBas(u) + 0.007, (u) => yHaut(u) - 0.007, 0.014, M.PHARE, ARGENT, 0, 8, 2);
      barre(-1, x0 + 0.020, yHaut(0.06) - 0.010, x1 - 0.025, yHaut(0.94) - 0.012, 0.008, 0.019, M.PHARE, DRL, 0, 6);
      barre(-1, x1 - 0.025, yHaut(0.94) - 0.012, x1 - 0.030, yBas(0.96) + 0.010, 0.008, 0.019, M.PHARE, DRL, 0, 3);
      disque(-1, x0 + (x1 - x0) * 0.54, cy + 0.014, 0.032, 0.024, 0.018, M.PHARE, DRL, 0, 12);
      patch(-1, x1 - 0.050, x1 - 0.012, (u) => yBas(0.90 + 0.10 * u) + 0.006, (u) => yHaut(0.90 + 0.10 * u) - 0.008, 0.018, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.03; yPhHaut = cy + 0.065;
    } else if (ID === "sterling") {
      // Sterling Vantage : optiques horizontales très fines, signature LED blanche en ligne.
      const x0 = W * 0.44, x1 = W * 0.88, cy = Math.min(maxYAv - 0.075, yN - 0.105);
      const yBas = (u: number) => cy - 0.016 + u * 0.010;
      const yHaut = (u: number) => cy + 0.016 + u * 0.026;
      patch(-1, x0, x1, yBas, yHaut, 0.010, M.LAQUE, FOND, 0, 10, 3);
      patch(-1, x0 + 0.028, x1 - 0.050, (u) => yBas(u) + 0.007, (u) => yHaut(u) - 0.007, 0.014, M.PHARE, BLANC, 0, 8, 2);
      barre(-1, x0 + 0.020, yBas(0.06) + 0.010, x1 - 0.030, yBas(0.92) + 0.010, 0.007, 0.019, M.PHARE, DRL, 0, 6);
      disque(-1, x0 + (x1 - x0) * 0.58, cy + 0.010, 0.032, 0.023, 0.018, M.PHARE, DRL, 0, 12);
      patch(-1, x1 - 0.050, x1 - 0.012, (u) => yBas(0.90 + 0.10 * u) + 0.006, (u) => yHaut(0.90 + 0.10 * u) - 0.008, 0.018, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.03; yPhHaut = cy + 0.06;
    } else if (ID === "coupe" || ID === "onyx") {
      // Solano 200 GT / Onyx 86 GR : optiques effilées remontant vers l'aile, projecteur et DRL en boomerang.
      const gr86 = ID === "onyx";
      const x0 = W * 0.42, x1 = W * 0.88, cy = Math.min(maxYAv - 0.085, yN - 0.11);
      const yBas = (u: number) => cy - 0.020 + u * 0.022;
      const yHaut = (u: number) => cy + 0.018 + u * 0.048;
      patch(-1, x0, x1, yBas, yHaut, 0.010, M.LAQUE, FOND, 0, 10, 3);
      patch(-1, x0 + 0.025, x1 - 0.055, (u) => yBas(u) + 0.008, (u) => yHaut(u) - 0.010, 0.014, M.PHARE, ARGENT, 0, 8, 2);
      disque(-1, x0 + (x1 - x0) * 0.56, cy + 0.022, 0.040, 0.030, 0.018, M.PHARE, DRL, 0, 12);
      disque(-1, x0 + (x1 - x0) * 0.80, cy + 0.036, 0.030, 0.024, 0.018, M.PHARE, DRL, 0, 12);
      barre(-1, x0 + 0.015, yBas(0.06) + 0.010, x1 - 0.020, yBas(0.88) + 0.014, 0.008, 0.019, M.PHARE, DRL, 0, 6);
      if (gr86) barre(-1, x1 - 0.020, yBas(0.88) + 0.014, x1 - 0.018, yHaut(0.94) - 0.014, 0.008, 0.019, M.PHARE, DRL, 0, 3);
      patch(-1, x1 - 0.056, x1 - 0.012, (u) => yBas(0.88 + 0.12 * u) + 0.008, (u) => yHaut(0.88 + 0.12 * u) - 0.008, 0.018, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.03; yPhHaut = cy + 0.072;
    } else if (ID === "kitsune") {
      // Kitsune : optiques très fins et tendus vers l'aile, signature LED double trait.
      const x0 = W * 0.44, x1 = W * 0.88, cy = Math.min(maxYAv - 0.075, yN - 0.105);
      const yBas = (u: number) => cy - 0.018 + u * 0.012;
      const yHaut = (u: number) => cy + 0.014 + u * 0.034;
      patch(-1, x0, x1, yBas, yHaut, 0.010, M.LAQUE, NOIR, 0, 10, 3);
      patch(-1, x0 + 0.026, x1 - 0.050, (u) => yBas(u) + 0.007, (u) => yHaut(u) - 0.008, 0.014, M.PHARE, BLANC, 0, 8, 2);
      barre(-1, x0 + 0.014, yHaut(0.08) - 0.012, x1 - 0.022, yHaut(0.92) - 0.010, 0.008, 0.019, M.PHARE, DRL, 0, 6);
      disque(-1, x0 + (x1 - x0) * 0.62, cy + 0.014, 0.030, 0.022, 0.018, M.PHARE, DRL, 0, 12);
      patch(-1, x1 - 0.050, x1 - 0.010, (u) => yBas(0.90 + 0.10 * u) + 0.006, (u) => yHaut(0.90 + 0.10 * u) - 0.006, 0.018, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.03; yPhHaut = cy + 0.06;
    } else if (ID === "m4") {
      // M4 : optiques effilées et agressives à double anneau « angel eyes » et sourcil LED.
      const x0 = W * 0.40, x1 = W * 0.87, cy = Math.min(maxYAv - 0.085, yN - 0.105);
      const yBas = (u: number) => cy - 0.028 + u * 0.020;
      const yHaut = (u: number) => cy + 0.030 + u * 0.026;
      patch(-1, x0, x1, yBas, yHaut, 0.010, M.LAQUE, FOND, 0, 10, 3);
      patch(-1, x0 + 0.025, x1 - 0.05, (u) => yBas(u) + 0.008, (u) => yHaut(u) - 0.008, 0.013, M.LAQUE, 0x14161a, 0, 8, 2);
      for (const xf of [0.30, 0.66]) {
        const cx = x0 + (x1 - x0) * xf, ccy = cy + 0.006 + xf * 0.024;
        anneau(-1, cx, ccy, 0.030, 0.030, 0.047, 0.047, 0.019, M.PHARE, DRL, 0, 16);
        disque(-1, cx, ccy, 0.031, 0.031, 0.016, M.PHARE, BLANC, 0, 12);
      }
      barre(-1, x0 + 0.020, yHaut(0.12) - 0.010, x1 - 0.030, yHaut(0.90) - 0.010, 0.007, 0.020, M.PHARE, DRL, 0, 5);
      patch(-1, x1 - 0.055, x1 - 0.012, (u) => yBas(0.88 + 0.12 * u) + 0.006, (u) => yHaut(0.88 + 0.12 * u) - 0.008, 0.018, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.04; yPhHaut = cy + 0.07;
    } else if (ID === "riviera") {
      // Riviera : optiques fines effilées remontant vers l'aile, signature LED en virgule.
      const x0 = W * 0.44, x1 = W * 0.85, cy = Math.min(maxYAv - 0.085, yN - 0.115);
      const yBas = (u: number) => cy - 0.030 + u * 0.028;
      const yHaut = (u: number) => cy + 0.024 + u * 0.046;
      patch(-1, x0, x1, yBas, yHaut, 0.010, M.LAQUE, FOND, 0, 10, 3);
      patch(-1, x0 + 0.035, x1 - 0.055, (u) => yBas(u) + 0.010, (u) => yHaut(u) - 0.012, 0.014, M.PHARE, ARGENT, 0, 8, 2);
      barre(-1, x0 + 0.020, yBas(0.08) + 0.010, x1 - 0.030, yHaut(0.90) - 0.014, 0.010, 0.019, M.PHARE, DRL, 0, 6);
      disque(-1, x0 + (x1 - x0) * 0.42, cy + 0.014, 0.036, 0.026, 0.018, M.PHARE, DRL, 0, 12);
      disque(-1, x0 + (x1 - x0) * 0.68, cy + 0.028, 0.032, 0.023, 0.018, M.PHARE, DRL, 0, 12);
      patch(-1, x1 - 0.060, x1 - 0.012, (u) => yBas(0.86 + 0.14 * u) + 0.008, (u) => yHaut(0.86 + 0.14 * u) - 0.010, 0.018, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.04; yPhHaut = cy + 0.075;
    } else if (ID === "brise") {
      // MX-5 ND : regard bridé, petite optique en amande qui s'ouvre vers l'aile, paupière noire et trait de jour en dessous.
      const x0 = W * 0.47, x1 = W * 0.87, cy = Math.min(maxYAv - 0.07, yN - 0.075);
      const yBas = (u: number) => cy - 0.014 + 0.030 * u - 0.022 * Math.sin(Math.PI * Math.min(1, u * 1.05)), yHaut = (u: number) => cy + 0.004 + 0.052 * u + 0.012 * Math.sin(Math.PI * u);
      patch(-1, x0, x1, yBas, yHaut, 0.010, M.LAQUE, NOIR, 0, 12, 3);
      patch(-1, x0 + 0.045, x1 - 0.030, (u) => yBas(0.12 + 0.8 * u) + 0.008, (u) => yHaut(0.12 + 0.8 * u) - 0.012, 0.014, M.PHARE, ARGENT, 0, 9, 2);
      for (const [q, r] of [[0.50, 0.021], [0.76, 0.023]] as const) disque(-1, x0 + (x1 - x0) * q, (yBas(q) + yHaut(q)) / 2 - 0.001, r * 1.15, r, 0.019, M.PHARE, DRL, 0, 14);
      patch(-1, x0 + 0.020, x1 - 0.020, (u) => yBas(0.05 + 0.9 * u) - 0.001, (u) => yBas(0.05 + 0.9 * u) + 0.007, 0.020, M.PHARE, DRL, 0, 10, 1);
      // Feu de position et clignotant dans l'angle du bouclier, sous l'optique.
      patch(-1, W * 0.80, W * 0.88, yB + 0.135, yB + 0.150, 0.014, M.CLIGNO, 0, 0, 3, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.04; yPhHaut = cy + 0.075;
    } else if (m.id === "supercar" || m.id === "tempete") {
      // Novillo / Burrasca : boîtier effilé et anguleux, signature LED en Y blanche.
      const svj = m.id === "tempete";
      const cy = Math.min(maxYAv - (svj ? 0.075 : 0.068), yN - (svj ? 0.075 : 0.085));
      const x0 = W * (svj ? 0.34 : 0.38), x1 = W * (svj ? 0.92 : 0.90), hh = svj ? 0.054 : 0.044;
      const yA = (u: number) => cy + (svj ? -0.024 + 0.050 * u : 0.028 - 0.028 * u);
      const hH = (u: number) => hh * (0.45 + 0.75 * u), hB = (u: number) => hh * (0.82 - 0.25 * u);
      const yAu = (x: number) => yA(Math.min(1, Math.max(0, (x - x0) / (x1 - x0))));
      patch(-1, x0, x1, (u) => yA(u) - hB(u), (u) => yA(u) + hH(u), 0.009, M.LAQUE, NOIR, 0, 8, 2);
      patch(-1, x0 + 0.035, x1 - 0.055, (u) => yA(u) - hB(u) * 0.55, (u) => yA(u) + hH(u) * 0.62, 0.013, M.PHARE, ARGENT, 0, 6, 1);
      // Signature Y : tige vers le centre, deux branches vers l'extérieur.
      const xb = x0 + (x1 - x0) * 0.30;
      barre(-1, x0 + 0.018, yAu(x0 + 0.018) + 0.002, xb, yAu(xb) + 0.002, 0.009, 0.020, M.PHARE, DRL, 0, 3);
      barre(-1, xb, yAu(xb) + 0.002, x1 - 0.036, yAu(x1 - 0.036) + hH(0.86) * 0.74, 0.009, 0.020, M.PHARE, DRL, 0, 4);
      barre(-1, xb, yAu(xb) + 0.002, x1 - 0.060, yAu(x1 - 0.06) - hB(0.82) * 0.76, 0.009, 0.020, M.PHARE, DRL, 0, 4);
      disque(-1, x0 + (x1 - x0) * 0.46, yAu(x0 + (x1 - x0) * 0.46) - 0.002, 0.026, 0.019, 0.017, M.PHARE, BLANC, 0, 12);
      patch(-1, x1 - 0.085, x1 - 0.012, (u) => yA(0.86 + 0.14 * u) - hB(0.86) * 0.72, (u) => yA(0.86 + 0.14 * u) - hB(0.86) * 0.40, 0.017, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - hh - 0.02; yPhHaut = cy + hh + 0.05;
    } else if (m.id === "corsaire") {
      // Corsaro : optique fine remontant vers l'aile, croc LED et deux projecteurs.
      const x0 = W * 0.42, x1 = W * 0.89, cy = Math.min(maxYAv - 0.075, yN - 0.095);
      const yBas = (u: number) => cy - 0.026 + u * 0.036, yHaut = (u: number) => cy + 0.028 + u * 0.032;
      patch(-1, x0, x1, yBas, yHaut, 0.009, M.LAQUE, NOIR, 0, 9, 2);
      patch(-1, x0 + 0.025, x1 - 0.055, (u) => yBas(u) + 0.010, (u) => yHaut(u) - 0.008, 0.013, M.PHARE, ARGENT, 0, 6, 1);
      disque(-1, x0 + (x1 - x0) * 0.36, cy + 0.006, 0.030, 0.024, 0.017, M.PHARE, DRL, 0, 12);
      disque(-1, x0 + (x1 - x0) * 0.64, cy + 0.014, 0.026, 0.022, 0.017, M.PHARE, BLANC, 0, 12);
      barre(-1, x0 + 0.015, yHaut(0.05) - 0.013, x1 - 0.045, yHaut(0.9) - 0.013, 0.008, 0.020, M.PHARE, DRL, 0, 5);
      barre(-1, x0 + 0.018, yHaut(0.05) - 0.012, x0 + 0.035, yBas(0.10) + 0.012, 0.006, 0.020, M.PHARE, DRL, 0, 2);
      patch(-1, x1 - 0.06, x1 - 0.01, (u) => yBas(0.88 + 0.12 * u) + 0.008, (u) => yBas(0.88 + 0.12 * u) + 0.026, 0.018, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.04; yPhHaut = cy + 0.05;
      // Conduit S sur le capot : écope centrale sombre et deux ouïes d'extraction.
      const zS0 = c.zBaie - 0.58, zS1 = c.zBaie - 0.24;
      patchDessus(0, 0.15, zS0, zS1, 0.008, M.LAQUE, NOIR, P.CAPOT, 6, 2);
      patchDessus(0.21, 0.255, zS1 + 0.03, zS1 + 0.13, 0.009, M.PLASTIQUE, BRUT, P.CAPOT, 3, 1);
      patchDessus(0.31, 0.355, zS1 + 0.03, zS1 + 0.13, 0.009, M.PLASTIQUE, BRUT, P.CAPOT, 3, 1);
    } else if (m.id === "absolue") {
      // Absolue : rangée de 4 diodes carrées par côté sous un fin bandeau chromé.
      const cy = Math.min(maxYAv - 0.062, yN - 0.085), x0 = W * 0.46, x1 = W * 0.91;
      patch(-1, x0, x1, (u) => cy - 0.028 + u * 0.018, (u) => cy + 0.028 + u * 0.018, 0.009, M.LAQUE, NOIR, 0, 8, 2);
      const pas = (x1 - x0 - 0.036) / 4;
      for (let i = 0; i < 4; i++) {
        const xa = x0 + 0.018 + i * pas, xb = xa + pas - 0.012;
        patch(-1, xa, xb, (u) => cy - 0.018 + u * 0.018, (u) => cy + 0.018 + u * 0.018, 0.016, M.PHARE, DRL, 0, 2, 1);
        patch(-1, xa + 0.006, xb - 0.006, (u) => cy - 0.011 + u * 0.018, (u) => cy + 0.011 + u * 0.018, 0.020, M.PHARE, BLANC, 0, 1, 1);
      }
      patch(-1, x0 - 0.01, x1 + 0.01, (u) => cy + 0.030 + u * 0.018, (u) => cy + 0.038 + u * 0.018, 0.014, M.CHROME, CHROME, 0, 8, 1);
      patch(-1, x1 - 0.05, x1 - 0.008, cy - 0.008, cy + 0.032, 0.018, M.CLIGNO, 0, 0, 1, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.03; yPhHaut = cy + 0.04;
    } else if (m.id === "eclair_r2") {
      // Roadster II : projecteurs cachés dans une fente noire sous l'arête du capot, soulignée d'un trait de jour qui file vers l'aile.
      const cy = Math.min(maxYAv - 0.045, yN - 0.055), x0 = W * 0.30, x1 = W * 0.93, yA = (u: number) => cy + 0.020 * u;
      patch(-1, x0, x1, (u) => yA(u) - 0.030 * (0.3 + 0.7 * u), (u) => yA(u) + 0.021, 0.009, M.LAQUE, NOIR, 0, 12, 1);
      patch(-1, x0 + 0.03, x1 - 0.012, (u) => yA(u) - 0.001, (u) => yA(u) + 0.017, 0.015, M.PHARE, DRL, 0, 12, 1);
      for (const q of [0.52, 0.66, 0.80]) disque(-1, x0 + (x1 - x0) * q, yA(q) - 0.012, 0.028, 0.012, 0.016, M.PHARE, BLANC, 0, 8);
      patch(-1, x1 - 0.05, x1 - 0.012, (u) => yA(1) - 0.026 + 0.004 * u, (u) => yA(1) - 0.012 + 0.004 * u, 0.014, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0; yPhBas = cy - 0.03; yPhHaut = cy + 0.03;
    } else if (m.id === "nevada") {
      // Nevada : bandeau LED horizontal effilé et crochet extérieur.
      const cy = Math.min(maxYAv - 0.07, yN - 0.085), x0 = W * 0.44, x1 = W * 0.90;
      const yA = (u: number) => cy + 0.014 - u * 0.022;
      patch(-1, x0, x1, (u) => yA(u) - 0.028, (u) => yA(u) + 0.030, 0.009, M.LAQUE, NOIR, 0, 8, 2);
      patch(-1, x0 + 0.02, x1 - 0.04, (u) => yA(u) - 0.016, (u) => yA(u) + 0.018, 0.014, M.PHARE, ARGENT, 0, 6, 1);
      patch(-1, x0 + 0.015, x1 - 0.02, (u) => yA(u) + 0.004, (u) => yA(u) + 0.020, 0.019, M.PHARE, DRL, 0, 6, 1);
      barre(-1, x1 - 0.045, yA(0.9) + 0.010, x1 - 0.02, yA(0.9) - 0.032, 0.006, 0.019, M.PHARE, DRL, 0, 3);
      disque(-1, x0 + (x1 - x0) * 0.36, yA(0.36) - 0.004, 0.024, 0.016, 0.018, M.PHARE, BLANC, 0, 12);
      patch(-1, x1 - 0.06, x1 - 0.015, yA(0.9) - 0.03, yA(0.9) - 0.01, 0.017, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.04; yPhHaut = cy + 0.04;
    } else if (o === "oval911") {
      // Boxer Piste : optiques ovales inclinées posées sur le galbe supérieur des ailes avant.
      const cx = W * 0.66, cz = c.zAv + t.aAv * 0.72;
      disqueDessus(cx, cz, 0.12, 0.175, 0.010, M.LAQUE, FOND, 20);
      anneauDessus(cx, cz, 0.104, 0.155, 0.122, 0.178, 0.014, M.CHROME, CHROME, 20);
      disqueDessus(cx, cz - 0.01, 0.082, 0.122, 0.015, M.PHARE, BLANC, 18);
      if (m.id === "heritage") {
        // Restauration moderne : un seul gros projecteur rond, clignotant ambre encastré dans le pare-chocs.
        disqueDessus(cx, cz - 0.01, 0.040, 0.058, 0.021, M.PHARE, DRL, 14);
        patch(-1, W * 0.56, W * 0.86, yB + 0.235, yB + 0.285, 0.012, M.CHROME, CHROME, P.PC_AV, 5, 1);
        patch(-1, W * 0.58, W * 0.84, yB + 0.243, yB + 0.277, 0.017, M.CLIGNO, 0, P.PC_AV, 4, 1);
      } else {
        for (const [dx, dz] of [[-0.038, -0.05], [0.038, -0.05], [-0.038, 0.042], [0.038, 0.042]]) {
          disqueDessus(cx + dx, cz + dz, 0.019, 0.022, 0.020, M.PHARE, DRL, 10);
        }
        // Petite lame DRL/clignotant dans le bouclier avant.
        patch(-1, W * 0.56, W * 0.80, yB + 0.24, yB + 0.28, 0.012, M.LAQUE, FOND, P.PC_AV, 4, 1);
        patch(-1, W * 0.58, W * 0.72, yB + 0.248, yB + 0.272, 0.017, M.PHARE, DRL, P.PC_AV, 3, 1);
        patch(-1, W * 0.73, W * 0.79, yB + 0.248, yB + 0.272, 0.017, M.CLIGNO, 0, P.PC_AV, 2, 1);
      }
      xPhIn = W * 0.54; yPhBas = yN - 0.16; yPhHaut = yN - 0.04;
    } else if (m.signature === "s16" || m.id === "s16") {
      // Grands yeux félins : pointe basse près de la calandre, dos bombé qui remonte et file sur l'aile (suite sur le flanc dans `accessoires`).
      const { x0, x1, bas: yBas, haut: yHaut } = phareS16(m, t, c, carene);
      // Verre taillé d'une pièce dans la tôle, de la calandre à la pointe sur l'aile : il suit le galbe et passe l'angle sans raccord.
      const outil = new Outils(ca, { patch, disque, anneau, barre, plaque }), nU = 4;
      const optique = (e: number, mat: number, coul: number) => {
        const face: [number, number][] = [], X = (u: number) => x0 + (x1 - x0) * u + (u === 0 ? -e : 0);
        for (let i = 0; i <= nU; i++) face.push([X(i / nU), yBas(i / nU) - e]);
        face.push([W * 1.1, yBas(1) - e], [W * 1.1, yHaut(1) + 0.16 + e]);
        for (let i = nU; i >= 0; i--) face.push([X(i / nU), yHaut(i / nU) + e]);
        // Vue de côté : le haut longe la ligne d'aile, le bas remonte en courbe jusqu'à la pointe, haute et reculée.
        const b0 = yBas(1), fin = 0.41, ligne = (d: number) => carene.haut(c.zAv + d) - 0.013 + e, cote: [number, number][] = [[-0.1, b0 - 0.12]];
        for (let i = 0; i <= 3; i++) { const u = i / 3, d = 0.13 + (fin - 0.13) * u; cote.push([d + e, b0 - e + (ligne(fin) - 0.008 - b0) * Math.pow(u, 1.45)]); }
        for (const d of [fin, 0.25, 0.14]) cote.push([d, ligne(d)]);
        cote.push([-0.1, ligne(0.14)]);
        outil.zone(-1, { face, cote }, mat, coul);
      };
      optique(0.007, M.LAQUE, FOND); optique(0, M.PHARE, ARGENT); outil.doubler();
      for (const [u, rr] of [[0.40, 0.031], [0.70, 0.044]] as const) {
        const cx = x0 + (x1 - x0) * u, cy = (yBas(u) + yHaut(u)) / 2;
        anneau(-1, cx, cy, rr * 0.86, rr * 0.86, rr + 0.004, rr + 0.004, 0.015, M.CHROME, 0xaab4be, 0, 18);
        disque(-1, cx, cy, rr * 0.84, rr * 0.84, 0.016, M.PHARE, BLANC, 0, 16);
      }
      // Clignotant à ampoule ambre dans la pointe intérieure.
      patch(-1, x0 + (x1 - x0) * 0.14, x0 + (x1 - x0) * 0.24, (u) => yBas(0.14 + 0.10 * u) + 0.012, (u) => yHaut(0.14 + 0.10 * u) - 0.016, 0.015, M.CLIGNO, 0, 0, 4, 1);
      xPhIn = x0 - 0.004; yPhBas = yBas(0.6); yPhHaut = yHaut(0.8);
    } else if (m.id === "luciole") {
      // Citadine féline : optiques effilées remontant vers l'aile, lame LED supérieure, projecteurs ronds cerclés.
      const x0 = W * 0.40, x1 = W * 0.88;
      const yMaxPh = Math.min(maxYAv - 0.018, yN - 0.004);
      const env = (u: number) => Math.pow(Math.max(0, u), 0.40) * Math.sqrt(Math.max(0, 1 - Math.pow(u, 12)));
      const yBase = Math.min(yMaxPh - 0.075, yN - 0.115);
      const axe = (u: number) => yBase + 0.050 * Math.pow(Math.max(0, u), 0.9);
      const hH = (u: number) => 0.070 * env(u) * (0.42 + 0.58 * Math.pow(Math.max(0, u), 0.8));
      const hB = (u: number) => 0.055 * env(u) * (0.55 + 0.45 * u);
      const yHautL = (u: number) => Math.min(yMaxPh, axe(u) + hH(u)), yBasL = (u: number) => axe(u) - hB(u);
      patch(-1, x0 - 0.004, x1 + 0.002, (u) => yBasL(u) - 0.005, (u) => yHautL(u) + 0.005, 0.006, M.LAQUE, FOND, 0, 14, 2);
      patch(-1, x0 + 0.006, x1 - 0.004, (u) => yBasL(u) + 0.006, (u) => Math.min(yHautL(u) - 0.010, axe(u) + hH(u) * 0.55), 0.010, M.PHARE, ARGENT, 0, 12, 2);
      for (const [u, rr] of [[0.34, 0.022], [0.60, 0.030]] as const) {
        const cx = x0 + (x1 - x0) * u, cy = axe(u) - 0.008;
        disque(-1, cx, cy, rr + 0.006, rr + 0.006, 0.011, M.LAQUE, FOND, 0, 14);
        anneau(-1, cx, cy, rr * 0.78, rr * 0.78, rr, rr, 0.013, M.CHROME, CHROME, 0, 14);
        disque(-1, cx, cy, rr * 0.74, rr * 0.74, 0.015, M.PHARE, DRL, 0, 12);
      }
      patch(-1, x0 + (x1 - x0) * 0.10, x0 + (x1 - x0) * 0.94,
        (u) => { const w = 0.10 + 0.84 * u; return yHautL(w) - 0.022; },
        (u) => { const w = 0.10 + 0.84 * u; return yHautL(w) - 0.008; }, 0.013, M.PHARE, DRL, 0, 8, 1);
      patch(-1, x0 + (x1 - x0) * 0.76, x0 + (x1 - x0) * 0.94,
        (u) => { const w = 0.76 + 0.18 * u; return yBasL(w) + 0.006; },
        (u) => { const w = 0.76 + 0.18 * u; return yBasL(w) + (yHautL(w) - yBasL(w)) * 0.26; }, 0.014, M.CLIGNO, 0, 0, 3, 1);
      xPhIn = x0 - 0.004; yPhBas = yBasL(0.6); yPhHaut = yMaxPh;
    } else if (m.id === "libellule") {
      // Électrique rétro-moderne : feux ronds aux angles arrondis cerclés de LED et bandeau lumineux central (sans emblème).
      const cy = Math.min(maxYAv - 0.115, yN - 0.125), rr = Math.min(0.082, W * 0.115), cx = W * 0.66;
      disque(-1, cx, cy, rr + 0.016, rr + 0.016, 0.009, M.LAQUE, NOIR, 0, 20);
      anneau(-1, cx, cy, rr * 0.62, rr * 0.62, rr, rr, 0.014, M.PHARE, DRL, 0, 20);
      disque(-1, cx, cy, rr * 0.60, rr * 0.60, 0.013, M.LAQUE, FOND, 0, 18);
      disque(-1, cx, cy, rr * 0.42, rr * 0.42, 0.017, M.PHARE, BLANC, 0, 16);
      patch(-1, cx - rr - 0.012, cx - rr + 0.012, cy - 0.02, cy + 0.02, 0.017, M.CLIGNO, 0, 0, 1, 1);
      patch(-1, 0, W * 0.56, cy - 0.026, cy + 0.026, 0.010, M.LAQUE, NOIR, 0, 8, 1);
      patch(-1, 0, W * 0.46, cy - 0.010, cy + 0.010, 0.015, M.PHARE, DRL, 0, 8, 1);
      xPhIn = cx - rr - 0.02; yPhBas = cy - rr; yPhHaut = cy + rr;
    } else if (m.signature === "swift") {
      // Petite sportive : optiques remontant franchement vers l'aile, projecteur cerclé et clignotant discret.
      const x0 = W * 0.42, x1 = W * 0.88;
      const yMaxPh = Math.min(maxYAv - 0.018, yN - 0.004);
      const env = (u: number) => Math.pow(Math.max(0, u), 0.40) * Math.sqrt(Math.max(0, 1 - Math.pow(u, 12)));
      const yBase = Math.min(yMaxPh - 0.080, yN - 0.115);
      const axe = (u: number) => yBase + 0.052 * Math.pow(Math.max(0, u), 0.9);
      const hH = (u: number) => 0.074 * env(u) * (0.42 + 0.58 * Math.pow(Math.max(0, u), 0.8));
      const hB = (u: number) => 0.058 * env(u) * (0.55 + 0.45 * u);
      const yHautS = (u: number) => Math.min(yMaxPh, axe(u) + hH(u)), yBasS = (u: number) => axe(u) - hB(u);
      patch(-1, x0 - 0.004, x1 + 0.002, (u) => yBasS(u) - 0.005, (u) => yHautS(u) + 0.005, 0.006, M.LAQUE, FOND, 0, 14, 2);
      patch(-1, x0 + 0.006, x1 - 0.004, (u) => yBasS(u) + 0.006, (u) => Math.min(yHautS(u) - 0.009, axe(u) + hH(u) * 0.50), 0.010, M.PHARE, ARGENT, 0, 12, 2);
      const cx = x0 + (x1 - x0) * 0.58, cy = axe(0.58) - 0.006, rr = 0.032;
      disque(-1, cx, cy, rr + 0.007, rr + 0.007, 0.011, M.LAQUE, FOND, 0, 14);
      anneau(-1, cx, cy, rr * 0.78, rr * 0.78, rr, rr, 0.013, M.CHROME, CHROME, 0, 14);
      disque(-1, cx, cy, rr * 0.74, rr * 0.74, 0.015, M.PHARE, DRL, 0, 12);
      patch(-1, x0 + (x1 - x0) * 0.74, x0 + (x1 - x0) * 0.94,
        (u) => { const w = 0.74 + 0.20 * u; return yBasS(w) + 0.006; },
        (u) => { const w = 0.74 + 0.20 * u; return yBasS(w) + (yHautS(w) - yBasS(w)) * 0.26; }, 0.014, M.CLIGNO, 0, 0, 3, 1);
      xPhIn = x0 - 0.004; yPhBas = yBasS(0.6); yPhHaut = yMaxPh;
    } else if (m.signature === "gti7") {
      // Tarn : optique fine à signature LED en U encadrant le projecteur, liseré rouge en bas.
      const x0 = W * 0.42, x1 = W * 0.88, cy = Math.min(maxYAv - 0.075, yN - 0.095), hh = 0.054;
      patch(-1, x0, x1, cy - hh, cy + hh, 0.008, M.LAQUE, FOND, 0, 8, 2);
      patch(-1, x0 + 0.012, x1 - 0.030, cy - hh + 0.010, cy + hh - 0.010, 0.012, M.PHARE, ARGENT, 0, 7, 2);
      const cx = x0 + (x1 - x0) * 0.46, cyL = cy;
      disque(-1, cx, cyL, 0.035, 0.035, 0.014, M.LAQUE, FOND, 0, 14);
      disque(-1, cx, cyL, 0.026, 0.026, 0.018, M.PHARE, DRL, 0, 14);
      const u0 = 0.24, u1 = 0.68, yB = cy - hh * 0.62, yT = cy + hh * 0.45;
      patch(-1, x0 + (x1 - x0) * u0, x0 + (x1 - x0) * u1, yB, yB + 0.012, 0.017, M.PHARE, DRL, 0, 6, 1);
      patch(-1, x0 + (x1 - x0) * u0, x0 + (x1 - x0) * u0 + 0.012, yB, yT, 0.017, M.PHARE, DRL, 0, 1, 2);
      patch(-1, x0 + (x1 - x0) * u1 - 0.012, x0 + (x1 - x0) * u1, yB, yT, 0.017, M.PHARE, DRL, 0, 1, 2);
      patch(-1, x1 - 0.060, x1 - 0.010, cy - hh + 0.014, cy + hh - 0.014, 0.016, M.CLIGNO, 0, 0, 3, 1);
      xPhIn = x0 - 0.02; yPhBas = cy - hh; yPhHaut = cy + hh;
    } else if (m.id === "gti") {
      // Compacte R : optique basse étirée, double projecteur, sourcil LED prolongé par la barre lumineuse de calandre.
      const x0 = W * 0.40, x1 = W * 0.91, cy = Math.min(maxYAv - 0.070, yN - 0.088);
      const yBas = (u: number) => cy - 0.044 + u * 0.014, yHaut = (u: number) => cy + 0.032 + u * 0.018;
      patch(-1, x0, x1, yBas, yHaut, 0.009, M.LAQUE, FOND, 0, 10, 2);
      patch(-1, x0 + 0.014, x1 - 0.060, (u) => yBas(u) + 0.010, (u) => yHaut(u) - 0.018, 0.013, M.PHARE, ARGENT, 0, 8, 1);
      for (const f of [0.30, 0.56]) disque(-1, x0 + (x1 - x0) * f, cy, 0.026, 0.024, 0.018, M.PHARE, DRL, 0, 14);
      patch(-1, x0, x1 - 0.012, (u) => yHaut(u) - 0.014, (u) => yHaut(u) - 0.003, 0.019, M.PHARE, DRL, 0, 10, 1);
      patch(-1, x1 - 0.054, x1 - 0.010, (u) => yBas(0.88 + 0.12 * u) + 0.008, (u) => yHaut(0.88 + 0.12 * u) - 0.022, 0.018, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.004; yPhBas = cy - 0.034; yPhHaut = cy + 0.034;
    } else if (m.id === "zephyr_r") {
      // Traction radicale : optique effilée et agressive, remontant vers l'aile, signature LED en boomerang.
      const x0 = W * 0.43, x1 = W * 0.90, cy = Math.min(maxYAv - 0.075, yN - 0.085);
      const yBasL = (u: number) => cy - 0.032 + u * 0.020, yHautL = (u: number) => cy + 0.026 + u * 0.036;
      patch(-1, x0, x1, yBasL, yHautL, 0.009, M.LAQUE, FOND, 0, 9, 2);
      patch(-1, x0 + 0.016, x1 - 0.070, (u) => yBasL(u) + 0.008, (u) => yHautL(u) - 0.010, 0.013, M.PHARE, ARGENT, 0, 6, 1);
      // Boomerang LED blanc le long du bord supérieur puis redescendant à l'extérieur.
      barre(-1, x0 + 0.012, yHautL(0.06) - 0.010, x1 - 0.070, yHautL(0.80) - 0.010, 0.008, 0.019, M.PHARE, DRL, 0, 5);
      barre(-1, x1 - 0.070, yHautL(0.80) - 0.010, x1 - 0.020, yBasL(0.96) + 0.008, 0.008, 0.019, M.PHARE, DRL, 0, 3);
      disque(-1, x0 + (x1 - x0) * 0.42, cy + 0.004, 0.030, 0.022, 0.016, M.PHARE, DRL, 0, 12);
      patch(-1, x1 - 0.056, x1 - 0.010, (u) => yBasL(0.88 + 0.12 * u) + 0.006, (u) => yBasL(0.88 + 0.12 * u) + 0.024, 0.018, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - 0.034; yPhHaut = cy + 0.064;
    } else if (m.id === "altair") {
      // Compacte intégrale : optiques fines et anguleuses, projecteur LED net et croc supérieur.
      const x0 = W * 0.42, x1 = W * 0.90, cy = Math.min(maxYAv - 0.07, yN - 0.085), hh = 0.048;
      const ySl = (u: number) => cy + (u - 0.5) * 0.022;
      patch(-1, x0, x1, (u) => ySl(u) - hh * (0.78 + 0.22 * u), (u) => ySl(u) + hh * (0.80 + 0.20 * u), 0.009, M.LAQUE, FOND, 0, 8, 2);
      patch(-1, x0 + 0.018, x1 - 0.070, (u) => ySl(u) - hh * 0.48, (u) => ySl(u) + hh * 0.52, 0.013, M.PHARE, ARGENT, 0, 6, 1);
      disque(-1, x0 + (x1 - x0) * 0.44, cy, 0.030, 0.025, 0.017, M.PHARE, DRL, 0, 12);
      barre(-1, x0 + 0.014, ySl(0.05) + hh * 0.66, x1 - 0.030, ySl(0.95) + hh * 0.62, 0.007, 0.019, M.PHARE, DRL, 0, 5);
      patch(-1, x1 - 0.056, x1 - 0.010, (u) => ySl(0.86 + 0.14 * u) - hh * 0.58, (u) => ySl(0.86 + 0.14 * u) - hh * 0.14, 0.018, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - hh; yPhHaut = cy + hh + 0.012;
    } else if (m.id === "bronco68") {
      // Pony car 1968 : gros phare rond dans son logement, à fleur d'aile, petit clignotant ambre.
      const cx = W * 0.68, cy = Math.min(maxYAv - 0.115, yN - 0.115), rr = Math.min(0.105, W * 0.135);
      disque(-1, cx, cy, rr + 0.016, rr + 0.016, 0.008, M.LAQUE, FOND, 0, 20);
      anneau(-1, cx, cy, rr - 0.010, rr - 0.010, rr + 0.012, rr + 0.012, 0.013, M.CHROME, CHROME, 0, 20);
      disque(-1, cx, cy, rr - 0.012, rr - 0.012, 0.014, M.PHARE, BLANC, 0, 20);
      disque(-1, cx + rr * 0.16, cy - rr * 0.03, rr * 0.50, rr * 0.50, 0.018, M.PHARE, DRL, 0, 14);
      patch(-1, cx + rr + 0.008, Math.min(W * 0.96, cx + rr + 0.060), cy - 0.022, cy + 0.022, 0.014, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = cx - rr - 0.04; yPhBas = cy - rr; yPhHaut = cy + rr;
    } else if (m.id === "groupeb") {
      // Rallye 80's : double optique rectangulaire à fond sombre, encastrée sous l'aile, clignotant ambre sur le coin.
      const x0 = W * 0.56, x1 = W * 0.90, cy = Math.min(maxYAv - 0.085, yN - 0.10), hh = 0.066;
      patch(-1, x0 - 0.012, x1 + 0.006, cy - hh - 0.012, cy + hh + 0.012, 0.008, M.LAQUE, NOIR, 0, 5, 2);
      patch(-1, x0, x0 + (x1 - x0) * 0.50, cy - hh + 0.008, cy + hh - 0.008, 0.012, M.PHARE, ARGENT, 0, 2, 2);
      patch(-1, x0 + (x1 - x0) * 0.54, x1 - 0.040, cy - hh + 0.008, cy + hh - 0.008, 0.012, M.PHARE, BLANC, 0, 2, 2);
      for (const xf of [0.16, 0.42, 0.68]) patch(-1, x0 + (x1 - x0) * xf, x0 + (x1 - x0) * xf + 0.012, cy - hh + 0.016, cy + hh - 0.016, 0.015, M.PHARE, DRL, 0, 1, 1);
      patch(-1, x1 - 0.034, x1 + 0.002, cy - hh + 0.010, cy + hh - 0.010, 0.015, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.02; yPhBas = cy - hh; yPhHaut = cy + hh;
    } else if (o === "escamotable") {
      if (ID === "mx") {
        // MX-5 NA : veilleuses et clignotants rectangulaires à coins blancs et ambre dans le bouclier.
        const yc = Math.max(yB + 0.15, yN - 0.28), hh = 0.036;
        patch(-1, W * 0.50, W * 0.84, yc - hh - 0.008, yc + hh + 0.008, 0.009, M.LAQUE, NOIR, P.PC_AV, 6, 2);
        patch(-1, W * 0.53, W * 0.68, yc - hh, yc + hh, 0.015, M.PHARE, BLANC, P.PC_AV, 4, 1);
        patch(-1, W * 0.70, W * 0.82, yc - hh, yc + hh, 0.015, M.CLIGNO, 0, P.PC_AV, 3, 1);
        xPhIn = W * 0.44; yPhBas = yc - hh; yPhHaut = yc + hh;
      } else {
        // Veilleuses et clignotants de bouclier nets et lumineux (AE86).
        const y0 = Math.max(yB + 0.18, yN - 0.24), y1 = y0 + 0.072;
        patch(-1, W * 0.48, W * 0.79, y0 - 0.008, y1 + 0.008, 0.009, M.LAQUE, NOIR, P.PC_AV, 5, 1);
        patch(-1, W * 0.50, W * 0.66, y0, y1, 0.015, M.PHARE, BLANC, P.PC_AV, 3, 1);
        patch(-1, W * 0.68, W * 0.77, y0, y1, 0.015, M.CLIGNO, 0, P.PC_AV, 2, 1);
        xPhIn = W * 0.44; yPhBas = y0; yPhHaut = y1;
      }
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
      const cx = W * 0.67, cy = Math.min(maxYAv - 0.12, yN - 0.12);
      const rr = Math.min(m.id === "colibri" ? 0.112 : m.id === "chamois" ? 0.102 : 0.105, W * (m.id === "colibri" ? 0.14 : 0.132));
      disque(-1, cx, cy, rr + 0.02, rr + 0.02, 0.010, M.LAQUE, NOIR, 0, 20);
      anneau(-1, cx, cy, rr - 0.002, rr - 0.002, rr + 0.016, rr + 0.016, 0.016, M.CHROME, CHROME, 0, 20);
      disque(-1, cx, cy, rr - 0.004, rr - 0.004, 0.015, M.PHARE, BLANC, 0, 20);
      disque(-1, cx + rr * 0.18, cy - rr * 0.04, rr * 0.48, rr * 0.48, 0.019, M.PHARE, DRL, 0, 14);
      patch(-1, cx + rr + 0.01, Math.min(W * 0.9, cx + rr + 0.07), cy - 0.024, cy + 0.024, 0.015, M.CLIGNO, 0, 0, 2, 1);
      // Fiat 500 Abarth (colibri) : seconde paire de petits feux ronds diurnes + moustache chromée sur le nez.
      if (m.id === "colibri") {
        const yD = Math.max(yB + 0.16, cy - rr - 0.17), xD = W * 0.72;
        disque(-1, xD, yD, 0.048, 0.048, 0.010, M.LAQUE, NOIR, 0, 14);
        anneau(-1, xD, yD, 0.034, 0.034, 0.044, 0.044, 0.015, M.CHROME, CHROME, 0, 14);
        disque(-1, xD, yD, 0.032, 0.032, 0.016, M.PHARE, DRL, 0, 14);
        patch(-1, 0, W * 0.42, cy - 0.026, cy - 0.008, 0.016, M.CHROME, CHROME, 0, 5, 1);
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
      // Palomino V8 : optique effilée, projecteur rond et trois barres LED diagonales caractéristiques.
      const x0 = W * 0.42, x1 = W * 0.88, cy = Math.min(maxYAv - 0.075, yN - 0.105), hh = 0.050;
      const ySl = (u: number) => cy + (u - 0.45) * 0.050;
      patch(-1, x0, x1, (u) => ySl(u) - hh, (u) => ySl(u) + hh, 0.010, M.LAQUE, NOIR, 0, 10, 3);
      patch(-1, x0 + 0.03, x1 - 0.075, (u) => ySl(u) - hh * 0.64, (u) => ySl(u) + hh * 0.64, 0.014, M.PHARE, ARGENT, 0, 6, 2);
      for (let i = 0; i < 3; i++) {
        const xb = x0 + 0.045 + i * 0.048, u = (xb - x0) / (x1 - x0);
        barre(-1, xb, ySl(u) - hh * 0.66, xb + 0.022, ySl(u) + hh * 0.66, 0.008, 0.019, M.PHARE, DRL, 0, 2);
      }
      disque(-1, x0 + (x1 - x0) * 0.72, cy + 0.020, 0.038, 0.030, 0.018, M.PHARE, DRL, 0, 12);
      patch(-1, x1 - 0.060, x1 - 0.012, (u) => ySl(0.88 + 0.12 * u) - hh * 0.64, (u) => ySl(0.88 + 0.12 * u) + hh * 0.64, 0.018, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - hh - 0.01; yPhHaut = cy + hh + 0.03;
    } else if (o === "c8") {
      // Kestrel V8 : optiques effilées remontant vers les ailes, double projecteur LED et signature DRL en boomerang.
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
      // Leonazzi / supercar anguleuse : lame effilée + signature LED en Y.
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
      // Absolue : bandeau noir fin abritant 4 carrés LED nets.
      const x0 = W * 0.42, x1 = W * 0.89, cy = Math.min(maxYAv - 0.07, yN - 0.09), hh = 0.046;
      patch(-1, x0, x1, cy - hh, cy + hh, 0.009, M.LAQUE, NOIR, 0, 8, 2);
      for (let i = 0; i < 4; i++) {
        const xl = x0 + 0.03 + i * ((x1 - x0 - 0.11) / 4);
        patch(-1, xl, xl + 0.055, cy - 0.028, cy + 0.028, 0.019, M.PHARE, DRL, 0, 2, 1);
      }
      patch(-1, x1 - 0.042, x1 - 0.008, cy - 0.026, cy + 0.026, 0.018, M.CLIGNO, 0, 0, 1, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - hh; yPhHaut = cy + hh;
    } else if (o === "ange") {
      // Brennwald : double anneau "Angel Eyes" dans un boîtier effilé généreux.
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
      patch(-1, x1 - 0.055, x1 - 0.01, (u) => ySl(0.85 + 0.15 * u) - hh * 0.60, (u) => ySl(0.85 + 0.15 * u) - hh * 0.16, 0.018, M.CLIGNO, 0, 0, 2, 1);
      xPhIn = x0 - 0.04; yPhBas = cy - hh - 0.01; yPhHaut = cy + hh + pente * 0.5;
    }
  }

  // Calandre et entrées d'air en 3D propre.
  const cal = t.calandre;
  const xG = Math.max(0.14, xPhIn);
  const yInf0 = yB + 0.075, yInf1 = Math.min(yB + 0.30, yPhBas - 0.05);
  const perso = ["berline_l6", "ambassade", "taxi_diesel", "quadri", "electrique", "eclair_sr", "eclair_y", "foudre_x", "monolithe", "plaid", "taxi_elec", "avant_rs", "fjord", "tribu", "massif", "urus", "4x4", "mulet", "baroudeur", "colosse", "facteur", "atelier"].includes(m.id);
  if (m.id === "monolithe") {
    patch(-1, 0, W * 0.90, yB + 0.02, yB + 0.17, 0.008, M.PLASTIQUE, 0x141519, P.PC_AV, 10, 2);
  } else if (m.id === "berline_l6") {
    // Haricots jumeaux Brennwald à cadre chrome et barrettes verticales, prises d'air latérales basses.
    const y0 = Math.max(yInf0 + 0.05, yPhBas - 0.06), y1 = Math.min(maxYAv - 0.012, yPhHaut + 0.035);
    const xK0 = 0.028, xK1 = Math.min(W * 0.32, Math.max(0.20, xPhIn - 0.015));
    patch(-1, xK0 - 0.016, xK1 + 0.014, y0 - 0.016, y1 + 0.016, 0.011, M.CHROME, CHROME, 0, 5, 2);
    patch(-1, xK0, xK1, y0, y1, 0.015, M.PLASTIQUE, NOIR, 0, 5, 2);
    for (let i = 1; i < 6; i++) { const bx = xK0 + ((xK1 - xK0) * i) / 6; patch(-1, bx - 0.005, bx + 0.005, y0 + 0.012, y1 - 0.012, 0.018, M.CHROME, 0x3a3e46, 0, 1, 2); }
    const yL0 = yB + 0.055, yL1 = Math.min(yB + 0.21, yPhBas - 0.035);
    patch(-1, W * 0.55, W * 0.87, yL0, yL1, 0.008, M.PLASTIQUE, 0x0c0d10, P.PC_AV, 7, 2);
    patch(-1, W * 0.56, W * 0.86, yL0 + (yL1 - yL0) * 0.42 - 0.007, yL0 + (yL1 - yL0) * 0.42 + 0.007, 0.014, M.LAQUE, 0x262930, P.PC_AV, 5, 1);
    patch(-1, 0, W * 0.26, yL0, yL0 + 0.075, 0.008, M.PLASTIQUE, 0x0c0d10, P.PC_AV, 4, 1);
  } else if (m.id === "ambassade" || m.id === "taxi_diesel") {
    // Calandre trapézoïdale chromée à deux lames horizontales et filet central vertical (sans emblème).
    const y0 = Math.max(yInf0 + 0.03, yPhBas - 0.085), y1 = Math.min(maxYAv - 0.015, yPhHaut + 0.035);
    const wG = W * 0.40;
    patch(-1, 0, wG + 0.018, y0 - 0.020, y1 + 0.020, 0.010, M.CHROME, CHROME, 0, 6, 2);
    patch(-1, 0, wG, y0, y1, 0.014, M.PLASTIQUE, 0x101114, 0, 6, 2);
    for (const f of [0.30, 0.70]) { const yy = y0 + (y1 - y0) * f; patch(-1, 0, wG - 0.006, yy - 0.013, yy + 0.013, 0.019, M.CHROME, CHROME, 0, 6, 1); }
    patch(-1, 0, 0.011, y0 + 0.01, y1 - 0.01, 0.022, M.CHROME, CHROME, 0, 1, 2);
    // Bouclier : entrée d'air basse large, lames chromées et écopes latérales.
    const yL0 = yB + 0.055, yL1 = Math.min(yB + 0.235, yPhBas - 0.03);
    patch(-1, 0, W * 0.36, yL0, yL1, 0.008, M.PLASTIQUE, 0x0c0d10, P.PC_AV, 8, 2);
    patch(-1, W * 0.52, W * 0.86, yL0 + 0.015, yL1 - 0.01, 0.008, M.PLASTIQUE, 0x0c0d10, P.PC_AV, 6, 2);
    patch(-1, W * 0.53, W * 0.85, yL0 + 0.07, yL0 + 0.085, 0.015, M.CHROME, CHROME, P.PC_AV, 5, 1);
  } else if (m.id === "quadri") {
    // Scudetto triangulaire inversé (cadre chrome, nid sombre) + deux écopes latérales basses.
    const yTop = Math.min(maxYAv - 0.015, yPhHaut + 0.02), yBot = Math.max(yB + 0.115, yPhBas - 0.19);
    patch(-1, 0, W * 0.235, (u) => yBot - 0.015 + (yTop - yBot + 0.03) * u * 0.86, () => yTop + 0.015, 0.010, M.CHROME, CHROME, 0, 6, 2);
    patch(-1, 0, W * 0.205, (u) => yBot + 0.004 + (yTop - yBot - 0.012) * u * 0.86, () => yTop - 0.006, 0.015, M.PLASTIQUE, 0x0c0d10, 0, 6, 2);
    const yI0 = yB + 0.13, yI1 = Math.min(yB + 0.32, yPhBas - 0.02);
    patch(-1, W * 0.30, W * 0.86, yI0, yI1, 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 9, 2);
    patch(-1, W * 0.32, W * 0.84, yI0 + (yI1 - yI0) * 0.46 - 0.007, yI0 + (yI1 - yI0) * 0.46 + 0.007, 0.015, M.LAQUE, 0x22252c, P.PC_AV, 6, 1);
    patch(-1, W * 0.62, W * 0.84, yI0 + 0.02, yI1 - 0.02, 0.013, M.PLASTIQUE, 0x141519, P.PC_AV, 5, 2);
  } else if (NEZ_ELEC.has(m.id)) {
    // Nez lisse sans grille : large bouche basse à lame horizontale.
    const yL0 = yB + 0.06, yL1 = Math.min(yB + 0.20, yPhBas - 0.045);
    patch(-1, 0, W * 0.56, yL0, yL1, 0.008, M.PLASTIQUE, 0x0d0e11, P.PC_AV, 8, 2);
    patch(-1, 0, W * 0.54, (yL0 + yL1) * 0.5 - 0.007, (yL0 + yL1) * 0.5 + 0.007, 0.014, M.PLASTIQUE, 0x24272e, P.PC_AV, 6, 1);
    patch(-1, W * 0.64, W * 0.86, yL0 + 0.035, Math.min(yL1, yL0 + 0.13), 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 4, 1);
  } else if (m.id === "avant_rs") {
    // Singleframe hexagonal noir nid d'abeille + prises d'air latérales verticales, lame alu.
    // Elle descend loin dans le bouclier et se resserre en bas : c'est elle qui fait la face du modèle.
    const y0 = Math.max(yB + 0.075, yPhBas - 0.25), y1 = Math.min(maxYAv - 0.025, yPhHaut + 0.004), wG = W * 0.475;
    const coupe = (u: number) => 0.13 * Math.max(0, (u - 0.62) / 0.38), biseau = (u: number) => 0.035 * Math.max(0, (u - 0.80) / 0.20);
    patch(-1, 0, wG + 0.014, (u) => y0 - 0.014 + coupe(u), (u) => y1 + 0.012 - biseau(u), 0.010, M.LAQUE, 0x16181c, 0, 14, 4);
    patch(-1, 0, wG, (u) => y0 + coupe(u), (u) => y1 - biseau(u), 0.014, M.PLASTIQUE, 0x07080a, 0, 14, 4);
    for (let i = 1; i <= 7; i++) {
      const f = i / 8, yy = y0 + (y1 - y0) * f, large = wG * Math.min(1, 0.62 + (0.38 * (yy - y0)) / 0.13) - 0.022;
      patch(-1, yy < yPhBas - 0.02 ? 0.27 : 0, large, yy - 0.004, yy + 0.004, 0.018, M.PLASTIQUE, 0x30333b, 0, 8, 1); // la plaque coupe les lames basses
    }
    const yL0 = yB + 0.055, yL1 = Math.min(yB + 0.30, yPhBas - 0.03);
    patch(-1, W * 0.56, W * 0.88, yL0, yL1, 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 8, 2);
    patch(-1, W * 0.58, W * 0.86, yL0 + (yL1 - yL0) * 0.45 - 0.008, yL0 + (yL1 - yL0) * 0.45 + 0.008, 0.015, M.LAQUE, 0x24272e, P.PC_AV, 5, 1);
    patch(-1, W * 0.52, W * 0.88, yB, yB + 0.038, 0.020, M.ALU, ARGENT, P.PC_AV, 6, 1);
  } else if (m.id === "fjord") {
    // Fjord : calandre rectangulaire noire à barettes chromées, encadrement chrome, pare-chocs chrome.
    const y0 = Math.max(yInf0 + 0.20, yPhBas - 0.05), y1 = yPhHaut + 0.01;
    patch(-1, 0, W * 0.44, y0 - 0.018, y1 + 0.018, 0.010, M.CHROME, CHROME, 0, 5, 2);
    patch(-1, 0, W * 0.42, y0, y1, 0.014, M.PLASTIQUE, 0x0c0d10, 0, 5, 2);
    for (const f of [0.25, 0.5, 0.75]) { const yy = y0 + (y1 - y0) * f; patch(-1, 0, W * 0.41, yy - 0.009, yy + 0.009, 0.019, M.CHROME, CHROME, 0, 5, 1); }
  } else if (m.id === "tribu" || m.id === "massif") {
    // Grille à barettes chromées reliée aux optiques, large entrée d'air basse.
    const y0 = Math.max(yInf0 + 0.02, yPhBas - 0.06), y1 = Math.min(maxYAv - 0.02, yPhHaut);
    const wG = m.id === "massif" ? W * 0.42 : W * 0.36;
    patch(-1, 0, wG + 0.01, y0 - 0.015, y1 + 0.015, 0.010, M.PLASTIQUE, 0x101114, 0, 6, 2);
    patch(-1, 0, wG, y0, y1, 0.014, M.PLASTIQUE, 0x08090b, 0, 6, 2);
    patch(-1, 0, W * 0.80, y1 - 0.012, y1 + 0.006, 0.018, M.CHROME, CHROME, 0, 8, 1);
    const yy = y0 + (y1 - y0) * 0.42;
    patch(-1, 0, wG - 0.01, yy - 0.008, yy + 0.008, 0.018, M.CHROME, CHROME, 0, 6, 1);
    const yL0 = yB + 0.06, yL1 = Math.min(yB + 0.24, yPhBas - 0.04);
    patch(-1, 0, W * 0.48, yL0, yL1, 0.008, M.PLASTIQUE, 0x0c0d10, P.PC_AV, 8, 2);
    patch(-1, W * 0.62, W * 0.86, yL0 + 0.02, yL1 - 0.02, 0.008, M.PLASTIQUE, 0x0c0d10, P.PC_AV, 4, 2);
    if (m.id === "massif") patch(-1, 0, W * 0.44, yB, yB + 0.075, 0.020, M.ALU, 0xd6dbe1, P.PC_AV, 6, 1);
  } else if (m.id === "urus") {
    // Urus : calandre nid d'abeille basse, immenses écopes latérales, sabot alu.
    const y0 = Math.max(yInf0 + 0.02, yPhBas - 0.15), y1 = Math.min(maxYAv - 0.03, yPhHaut - 0.005);
    const wG = W * 0.34;
    patch(-1, 0, wG + 0.01, y0 - 0.012, y1 + 0.012, 0.010, M.LAQUE, NOIR, 0, 6, 2);
    patch(-1, 0, wG, y0, y1, 0.014, M.PLASTIQUE, 0x0b0c0e, 0, 6, 2);
    for (let i = 1; i <= 3; i++) { const yy = y0 + ((y1 - y0) * i) / 4; patch(-1, 0, wG - 0.012, yy - 0.006, yy + 0.006, 0.018, M.PLASTIQUE, 0x2e3138, 0, 5, 1); }
    for (const xf of [0.48, 0.70]) patch(-1, W * xf, W * (xf + 0.16), yB + 0.055, Math.min(yB + 0.30, yPhBas - 0.04), 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 6, 2);
    for (const xf of [0.51, 0.73]) {
      const x1 = W * (xf + 0.05), x2 = W * (xf + 0.13), ya = yB + 0.075, yb = Math.min(yB + 0.28, yPhBas - 0.05);
      barre(-1, x2, ya, x1 + 0.03, (ya + yb) * 0.5, 0.010, 0.016, M.LAQUE, 0x24272e, P.PC_AV, 3);
      barre(-1, x1 + 0.03, (ya + yb) * 0.5, x2, yb, 0.010, 0.016, M.LAQUE, 0x24272e, P.PC_AV, 3);
    }
    patch(-1, 0, W * 0.40, yB, yB + 0.065, 0.020, M.ALU, 0xc9ced6, P.PC_AV, 6, 1);
  } else if (m.id === "4x4" || m.id === "mulet") {
    // Franchisseur : calandre à fentes verticales, bouclier noir massif, sabot alu et antibrouillards ronds.
    const y0 = Math.max(yInf0 + 0.03, yPhBas - 0.07), y1 = Math.min(maxYAv - 0.02, yPhHaut + 0.01);
    const wG = W * 0.38;
    patch(-1, 0, wG + 0.015, y0 - 0.015, y1 + 0.015, 0.010, M.PLASTIQUE, 0x121316, 0, 5, 2);
    patch(-1, 0, wG, y0, y1, 0.014, M.PLASTIQUE, 0x07080a, 0, 5, 2);
    for (const vx of [0.070, 0.155, 0.240]) if (vx < wG - 0.02) patch(-1, vx - 0.015, vx + 0.015, y0 + 0.008, y1 - 0.008, 0.018, M.PLASTIQUE, 0x1d1f24, 0, 1, 2);
    so.couper((k) => v()[k + 1] - (yB + 0.10), avant, (k) => { so.m[k] = M.PLASTIQUE; so.c[k] = 0x131417; });
    patch(-1, 0, W * 0.32, yB + 0.015, yB + 0.072, 0.020, M.ALU, 0xbfc5cd, P.PC_AV, 5, 1);
    for (const cx of [W * 0.60, W * 0.82]) {
      disque(-1, cx, yB + 0.072, 0.046, 0.046, 0.014, M.PLASTIQUE, NOIR, P.PC_AV, 14);
      anneau(-1, cx, yB + 0.072, 0.026, 0.026, 0.038, 0.038, 0.018, M.CHROME, CHROME, P.PC_AV, 14);
      disque(-1, cx, yB + 0.072, 0.026, 0.026, 0.019, M.PHARE, DRL, P.PC_AV, 12);
    }
  } else if (m.id === "baroudeur" || m.id === "colosse") {
    // Pick-up : grande calandre noire à traverse et barettes, 3 feux de gabarit ambre, sabot alu, bouclier noir.
    const big = m.id === "colosse";
    const wG = W * (big ? 0.52 : 0.44);
    const y0 = Math.max(yInf0 + 0.04, yPhBas - (big ? 0.20 : 0.16)), y1 = Math.min(maxYAv - 0.025, yPhHaut - 0.005);
    patch(-1, 0, wG + 0.012, y0 - 0.014, y1 + 0.014, 0.010, M.PLASTIQUE, 0x131417, 0, 8, 2);
    patch(-1, 0, wG, y0, y1, 0.014, M.PLASTIQUE, 0x060709, 0, 8, 2);
    const ym = (y0 + y1) * 0.5;
    patch(-1, 0, wG - 0.01, ym - 0.020, ym + 0.020, 0.019, M.PLASTIQUE, 0x26282e, 0, 8, 1);
    for (let i = 1; i <= 2; i++) { const yy = y0 + ((y1 - y0) * i) / 3; patch(-1, 0, wG - 0.02, yy - 0.008, yy + 0.008, 0.018, M.PLASTIQUE, 0x1b1d22, 0, 6, 1); }
    for (const xm2 of [0, W * 0.17]) patch(-1, Math.max(0, xm2 - 0.030), xm2 + 0.032, y1 - 0.044, y1 - 0.018, 0.021, M.CLIGNO, 0, 0, 1, 1);
    patch(-1, 0, W * 0.46, yB, yB + 0.10, 0.022, M.ALU, ARGENT, P.PC_AV, 6, 1);
    so.couper((k) => v()[k + 1] - (yB + 0.14), avant, (k) => { so.m[k] = M.PLASTIQUE; so.c[k] = 0x141519; });
    for (const xh of [W * 0.56, W * 0.72]) patch(-1, xh - 0.022, xh + 0.022, yB + 0.03, yB + 0.085, 0.026, M.LAQUE, 0xc23a1e, P.PC_AV, 1, 1);
  } else if (m.id === "facteur") {
    // Fourgonnette : petite grille à deux barettes chromées, bouclier noir, sabot gris.
    const y0 = Math.max(yInf0 + 0.06, yPhBas - 0.05), y1 = Math.min(maxYAv - 0.03, yPhHaut - 0.005);
    patch(-1, 0, W * 0.40, y0 - 0.012, y1 + 0.012, 0.010, M.PLASTIQUE, 0x121316, 0, 5, 2);
    for (const f of [0.33, 0.67]) { const yy = y0 + (y1 - y0) * f; patch(-1, 0, W * 0.39, yy - 0.009, yy + 0.009, 0.018, M.CHROME, CHROME, 0, 5, 1); }
    so.couper((k) => v()[k + 1] - (yB + 0.12), avant, (k) => { so.m[k] = M.PLASTIQUE; so.c[k] = 0x15161a; });
    patch(-1, 0, W * 0.42, yB + 0.01, yB + 0.07, 0.018, M.ALU, 0xb9c0c8, P.PC_AV, 4, 1);
  } else if (m.id === "atelier") {
    // Grand fourgon : large calandre noire à 3 lames, bouclier noir, grand sabot.
    const y0 = Math.max(yInf0 + 0.10, yPhBas - 0.05), y1 = Math.min(maxYAv - 0.02, yPhHaut + 0.005);
    patch(-1, 0, W * 0.42, y0 - 0.015, y1 + 0.015, 0.010, M.PLASTIQUE, 0x121316, 0, 5, 2);
    patch(-1, 0, W * 0.40, y0, y1, 0.014, M.PLASTIQUE, 0x07080a, 0, 5, 2);
    for (const f of [0.3, 0.55, 0.8]) { const yy = y0 + (y1 - y0) * f; patch(-1, 0, W * 0.39, yy - 0.010, yy + 0.010, 0.018, M.PLASTIQUE, 0x2f3239, 0, 5, 1); }
    so.couper((k) => v()[k + 1] - (yB + 0.16), avant, (k) => { so.m[k] = M.PLASTIQUE; so.c[k] = 0x15161a; });
    patch(-1, 0, W * 0.30, yB + 0.015, yB + 0.08, 0.020, M.PLASTIQUE, 0x1a1c20, P.PC_AV, 4, 1);
  } else if (ID === "vipere") {
    // Challenger Hellcat : grille noire pleine largeur entre les 4 optiques ronds + large bouche basse.
    const cy = Math.min(maxYAv - 0.10, yN - 0.135);
    patch(-1, 0, W * 0.38, cy - 0.104, cy + 0.104, 0.008, M.PLASTIQUE, FOND, 0, 8, 2);
    for (const dy of [-0.062, 0, 0.062]) patch(-1, 0.02, W * 0.32, cy + dy - 0.007, cy + dy + 0.007, 0.015, M.PLASTIQUE, 0x272930, 0, 5, 1);
    const yL0 = yB + 0.045, yL1 = Math.min(cy - 0.115, yB + 0.175);
    trapeze(-1, W * 0.26, W * 0.32, yL0, yL1, 0.010, M.PLASTIQUE, NOIR, P.PC_AV, 10, 2);
    for (const f of [0.3, 0.6]) {
      const yy = yL0 + (yL1 - yL0) * f, xw = W * (0.26 + 0.06 * f);
      patch(-1, 0.02, xw - 0.02, yy - 0.006, yy + 0.006, 0.016, M.PLASTIQUE, 0x272930, P.PC_AV, 5, 1);
    }
    xPhIn = Math.max(xPhIn, W * 0.36); yPhBas = yL0;
  } else if (ID === "rallye") {
    // Cimes RS4 : calandre hexagonale noire à entourage sombre, grande bouche basse et écopes à antibrouillards.
    const y0 = yB + 0.145, y1 = Math.min(yN - 0.075, maxYAv - 0.085);
    const w0 = W * 0.28, w1 = W * 0.35;
    trapeze(-1, w0 - 0.014, w1 + 0.014, y0 - 0.012, y1 + 0.012, 0.009, M.CHROME, 0x3a3f46, 0, 8, 3);
    trapeze(-1, w0, w1, y0, y1, 0.013, M.PLASTIQUE, NOIR, 0, 8, 3);
    for (const f of [0.35, 0.68]) {
      const yy = y0 + (y1 - y0) * f, xw = w0 + (w1 - w0) * f;
      patch(-1, 0.02, xw - 0.02, yy - 0.006, yy + 0.006, 0.017, M.PLASTIQUE, 0x2c2e35, 0, 5, 1);
    }
    const yL0 = yB + 0.045, yL1 = Math.min(y0 - 0.035, yB + 0.175);
    trapeze(-1, W * 0.28, W * 0.35, yL0, yL1, 0.010, M.PLASTIQUE, NOIR, P.PC_AV, 9, 2);
    patch(-1, W * 0.58, W * 0.86, yL0 + 0.010, yL1 - 0.005, 0.010, M.PLASTIQUE, NOIR, P.PC_AV, 8, 2);
    disque(-1, W * 0.72, (yL0 + yL1) * 0.5, 0.038, 0.038, 0.015, M.PLASTIQUE, NOIR, P.PC_AV, 14);
    anneau(-1, W * 0.72, (yL0 + yL1) * 0.5, 0.026, 0.026, 0.035, 0.035, 0.017, M.CHROME, 0x8a919b, P.PC_AV, 14);
    disque(-1, W * 0.72, (yL0 + yL1) * 0.5, 0.026, 0.026, 0.019, M.PHARE, BLANC, P.PC_AV, 12);
    xPhIn = Math.max(xPhIn, w1 + 0.015); yPhBas = y0; yPhHaut = y1;
  } else if (ID === "gt3rs") {
    // GT3 RS : bouclier avant à trois entrées d'air (grande radiateur central, écopes latérales à ailettes).
    const y0 = yB + 0.040, y1 = Math.min(yPhBas + 0.010, yB + 0.195);
    patch(-1, 0, W * 0.36, y0, y1, 0.010, M.PLASTIQUE, FOND, P.PC_AV, 8, 2);
    for (const f of [0.28, 0.56, 0.82]) patch(-1, 0.02, W * 0.33, y0 + (y1 - y0) * f - 0.006, y0 + (y1 - y0) * f + 0.006, 0.016, M.PLASTIQUE, 0x26282e, P.PC_AV, 6, 1);
    patch(-1, W * 0.46, W * 0.86, y0 + 0.012, y1 - 0.012, 0.010, M.PLASTIQUE, NOIR, P.PC_AV, 8, 2);
    for (const xf of [0.54, 0.67, 0.79]) patch(-1, W * xf - 0.008, W * xf + 0.008, y0 + 0.018, y1 - 0.018, 0.016, M.LAQUE, 0x20232a, P.PC_AV, 1, 1);
    xPhIn = Math.max(xPhIn, W * 0.36 + 0.02); yPhBas = y0; yPhHaut = y1;
  } else if (ID === "godai") {
    // GT-R R35 : grande grille trapézoïdale noire à barre en V, écopes latérales à signature LED verticale.
    const y0 = yB + 0.065, y1 = Math.min(yPhBas - 0.005, maxYAv - 0.040);
    const w0 = W * 0.30, w1 = W * 0.40;
    trapeze(-1, w0 - 0.014, w1 + 0.014, y0 - 0.012, y1 + 0.012, 0.009, M.LAQUE, 0x181a1f, 0, 10, 4);
    trapeze(-1, w0, w1, y0, y1, 0.013, M.PLASTIQUE, NOIR, 0, 10, 4);
    // Barre en V chromée sombre, de la pointe basse centrale vers les coins hauts.
    barre(-1, 0.015, y0 + 0.022, w1 - 0.030, y1 - 0.020, 0.012, 0.017, M.CHROME, 0x4a5058, 0, 5);
    for (const f of [0.34, 0.66]) {
      const yy = y0 + (y1 - y0) * f, xw = w0 + (w1 - w0) * f;
      patch(-1, 0.02, xw - 0.03, yy - 0.006, yy + 0.006, 0.016, M.PLASTIQUE, 0x2c2e35, 0, 6, 1);
    }
    // Écopes latérales verticales + DRL blanc.
    patch(-1, W * 0.58, W * 0.84, yB + 0.070, y1 - 0.020, 0.010, M.PLASTIQUE, NOIR, P.PC_AV, 8, 2);
    barre(-1, W * 0.72, yB + 0.090, W * 0.72, y1 - 0.045, 0.007, 0.018, M.PHARE, DRL, P.PC_AV, 4);
    xPhIn = Math.max(xPhIn, w1 + 0.015); yPhBas = y0; yPhHaut = y1;
  } else if (ID === "gransport") {
    // Aurélia GT V12 : large bouche basse à deux barres corps, deux grandes écopes latérales à ailettes.
    const y0 = yB + 0.055, y1 = yB + 0.205;
    const w0 = W * 0.27, w1 = W * 0.41;
    trapeze(-1, w0 - 0.014, w1 + 0.014, y0 - 0.010, y1 + 0.010, 0.009, M.LAQUE, 0x1a1c21, P.PC_AV, 10, 4);
    trapeze(-1, w0, w1, y0, y1, 0.013, M.PLASTIQUE, NOIR, P.PC_AV, 10, 4);
    for (const f of [0.36, 0.70]) {
      const yy = y0 + (y1 - y0) * f, xw = w0 + (w1 - w0) * f;
      patch(-1, 0.012, xw - 0.018, yy - 0.007, yy + 0.007, 0.017, M.PEINTURE, couleur, P.PC_AV, 6, 1);
    }
    // Écopes latérales à lamelles.
    patch(-1, W * 0.58, W * 0.86, y0 - 0.005, y1 - 0.015, 0.010, M.PLASTIQUE, NOIR, P.PC_AV, 8, 2);
    for (const f of [0.30, 0.62]) {
      const yy = y0 + (y1 - y0) * f;
      patch(-1, W * 0.60, W * 0.84, yy - 0.006, yy + 0.006, 0.017, M.PEINTURE, couleur, P.PC_AV, 5, 1);
    }
    xPhIn = Math.max(xPhIn, w1 + 0.015); yPhBas = y0; yPhHaut = y1;
  } else if (ID === "coupe" || ID === "onyx") {
    // Solano 200 GT / Onyx 86 GR : grande grille basse trapézoïdale noire, écopes latérales et antibrouillards.
    const yTop = Math.min(yPhBas - 0.015, yB + 0.215), yBot = yB + 0.060;
    const gr86 = ID === "onyx", wTop = W * (gr86 ? 0.44 : 0.40), wBot = W * (gr86 ? 0.35 : 0.33);
    trapeze(-1, wBot - 0.008, wTop + 0.008, yBot - 0.010, yTop + 0.010, 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 10, 4);
    trapeze(-1, wBot, wTop, yBot, yTop, 0.013, M.PLASTIQUE, FOND, P.PC_AV, 10, 4);
    for (const f of [0.30, 0.56, 0.80]) {
      const yy = yBot + (yTop - yBot) * f, xw = wBot + (wTop - wBot) * f;
      patch(-1, 0.02, xw - 0.025, yy - 0.006, yy + 0.006, 0.017, M.PLASTIQUE, 0x2a2c33, P.PC_AV, 5, 1);
    }
    const yPod = Math.max(yB + 0.13, yTop - 0.045);
    patch(-1, W * 0.62, W * 0.86, yPod - 0.052, yPod + 0.042, 0.010, M.PLASTIQUE, NOIR, P.PC_AV, 7, 2);
    patch(-1, W * 0.64, W * 0.84, yPod - 0.030, yPod + 0.030, 0.015, M.PLASTIQUE, 0x24262c, P.PC_AV, 5, 1);
    disque(-1, W * 0.77, yPod - 0.004, 0.030, 0.030, 0.018, M.PHARE, BLANC, P.PC_AV, 12);
    xPhIn = Math.max(xPhIn, wTop + 0.01); yPhBas = Math.min(yPhBas, yBot);
  } else if (ID === "kitsune") {
    // Kitsune : grande bouche rectangulaire à lames horizontales, encadrée de noir brillant.
    const y0 = yB + 0.060, y1 = Math.min(maxYAv - 0.075, yN - 0.075);
    const w0 = W * 0.36, w1 = W * 0.40;
    trapeze(-1, w0 - 0.014, w1 + 0.014, y0 - 0.012, y1 + 0.012, 0.009, M.LAQUE, 0x181a1f, 0, 10, 4);
    trapeze(-1, w0, w1, y0, y1, 0.013, M.PLASTIQUE, NOIR, 0, 10, 4);
    for (const f of [0.20, 0.40, 0.60, 0.80]) {
      const yy = y0 + (y1 - y0) * f, xw = w0 + (w1 - w0) * f;
      patch(-1, 0.015, xw - 0.02, yy - 0.007, yy + 0.007, 0.017, M.PLASTIQUE, 0x2c2f36, 0, 6, 1);
    }
    xPhIn = Math.max(xPhIn, w1 + 0.015); yPhBas = y0; yPhHaut = y1;
  } else if (ID === "m4") {
    // M4 : deux immenses haricots verticaux noirs à lames horizontales, séparés par un fin filet de carrosserie.
    const y0 = yB + 0.070, y1 = Math.min(maxYAv - 0.010, yN + 0.015);
    const xBot = W * 0.285, xTop = W * 0.335;
    trapeze(-1, xBot + 0.004, xTop + 0.016, y0 - 0.016, y1 + 0.014, 0.010, M.LAQUE, 0x14161a, 0, 4, 4);
    trapeze(-1, xBot, xTop, y0, y1, 0.013, M.PLASTIQUE, NOIR, 0, 4, 4);
    for (let i = 1; i < 7; i++) {
      const yy = y0 + ((y1 - y0) * i) / 7, xw = xBot + (xTop - xBot) * (i / 7);
      patch(-1, 0.028, xw - 0.008, yy - 0.006, yy + 0.006, 0.017, M.PLASTIQUE, 0x262930, 0, 4, 1);
    }
    xPhIn = Math.max(xPhIn, xTop + 0.02); yPhBas = y0; yPhHaut = y1;
  } else if (ID === "mx") {
    // MX-5 NA : grande bouche ovale sombre à lames horizontales, cerclée de la teinte caisse.
    const yc = yB + 0.145, rx = W * 0.37, ry = 0.080;
    disque(-1, 0, yc, rx + 0.014, ry + 0.012, 0.009, M.PEINTURE, couleur, P.PC_AV, 22);
    disque(-1, 0, yc, rx, ry, 0.013, M.PLASTIQUE, FOND, P.PC_AV, 22);
    for (const dy of [-0.034, 0, 0.034]) patch(-1, 0.02, W * 0.26, yc + dy - 0.006, yc + dy + 0.006, 0.017, M.PLASTIQUE, 0x2c2e35, P.PC_AV, 5, 1);
    xPhIn = Math.max(xPhIn, W * 0.44);
  } else if (ID === "brise") {
    // MX-5 ND : large bouche basse et souriante, coins hauts pincés, prises verticales aux angles du bouclier.
    const yTop = Math.min(maxYAv - 0.150, yN - 0.150), yBot = yB + 0.055, wTop = W * 0.50, wBot = W * 0.40, sourire = (u: number) => 0.020 * u * u;
    patch(-1, 0, wTop + 0.012, (u) => yBot - 0.010 + sourire(u), (u) => yTop + 0.010 + sourire(u) * 0.6, 0.009, M.LAQUE, 0x1b1c20, P.PC_AV, 10, 4);
    trapeze(-1, wBot, wTop, yBot, yTop, 0.013, M.PLASTIQUE, NOIR, P.PC_AV, 10, 4);
    for (const f of [0.3, 0.7]) { const yy = yBot + (yTop - yBot) * f; patch(-1, 0, wBot + (wTop - wBot) * f - 0.03, yy - 0.005, yy + 0.005, 0.017, M.PLASTIQUE, 0x2a2c33, P.PC_AV, 6, 1); }
    patch(-1, W * 0.74, W * 0.86, (u) => yB + 0.045 + 0.02 * u, (u) => yB + 0.112 - 0.012 * u, 0.012, M.PLASTIQUE, NOIR, P.PC_AV, 4, 2);
    xPhIn = Math.max(xPhIn, wTop + 0.02);
  } else if (ID === "riviera") {
    // Riviera : calandre « Panamericana » large à lames verticales chromées et deux grandes écopes latérales.
    const y0 = yB + 0.155, y1 = Math.min(maxYAv - 0.055, yN - 0.045);
    const w0 = W * 0.30, w1 = W * 0.41;
    trapeze(-1, w0 + 0.016, w1 + 0.016, y0 - 0.016, y1 + 0.016, 0.009, M.CHROME, 0xc4cad2, 0, 10, 4);
    trapeze(-1, w0, w1, y0, y1, 0.013, M.PLASTIQUE, NOIR, 0, 10, 4);
    for (let i = 1; i < 9; i++) { const f = i / 9; barre(-1, w0 * f, y0 + 0.006, w1 * f, y1 - 0.006, 0.0065, 0.017, M.CHROME, 0xd0d5dc, 0, 4); }
    patch(-1, W * 0.56, W * 0.86, yB + 0.075, y1 - 0.020, 0.010, M.PLASTIQUE, NOIR, P.PC_AV, 7, 2);
    patch(-1, W * 0.57, W * 0.85, yB + 0.075 + (y1 - yB - 0.095) * 0.52 - 0.007, yB + 0.075 + (y1 - yB - 0.095) * 0.52 + 0.007, 0.016, M.LAQUE, 0x20232a, P.PC_AV, 5, 1);
    xPhIn = Math.max(xPhIn, w1 + 0.02); yPhBas = y0; yPhHaut = y1;
  } else if (m.id === "absolue") {
    // Absolue : fer à cheval chromé central, large et haut, fond noir et montants plongeant dans le bouclier.
    const yTop = Math.min(maxYAv - 0.022, yN - 0.004), yFer0 = yB + 0.06, hw = W * 0.165, yc = yTop - hw, ep = 0.020;
    patch(-1, 0, hw - ep, yFer0, yc, 0.010, M.PLASTIQUE, NOIR, 0, 4, 5);
    disque(-1, 0, yc, hw - ep, hw - ep, 0.010, M.PLASTIQUE, NOIR, 0, 22);
    const seg = 16, ri: number[][] = [], ro: number[][] = [];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI, cs = Math.cos(a), sn = Math.sin(a);
      ri.push(ptOut(-1, Math.max(0, cs * (hw - ep)), yc + sn * (hw - ep), 0.016).p);
      ro.push(ptOut(-1, Math.max(0, cs * hw), yc + sn * hw, 0.016).p);
    }
    for (let i = 0; i < seg; i++) { so.facette(ri[i], ro[i], ro[i + 1], M.CHROME, CHROME, 0); so.facette(ri[i], ro[i + 1], ri[i + 1], M.CHROME, CHROME, 0); }
    patch(-1, hw - ep, hw, yFer0, yc, 0.016, M.CHROME, CHROME, 0, 1, 4);
    // Barrettes horizontales sombres dans la bouche.
    for (const yy of [yFer0 + 0.06, yFer0 + 0.11]) patch(-1, 0, hw - ep - 0.008, yy - 0.006, yy + 0.006, 0.014, M.PLASTIQUE, 0x26282e, 0, 4, 1);
  } else if (m.id === "nevada" || m.id === "eclair_r2") {
    // Nevada et Roadster II : nez fermé lisse (pas de calandre), entrées d'air traitées en bouclier bas.
  } else if (m.id === "corsaire" || m.id === "endurance" || m.id === "heritage") {
    // F8 / 911 : pas de grille haute, grandes prises d'air basses.
  } else if (m.signature === "s16" || m.id === "s16") {
    // Fente de calandre au bord du capot, entre les pointes des optiques. Le jonc noir du bouclier est taillé dans la caisse (autoCaisse).
    const ys = yBandeS16(t)[1] + 0.052;
    patch(-1, 0, xPhIn + 0.004, (u) => ys - 0.022 + 0.008 * u, (u) => ys + 0.022 - 0.022 * u * u, 0.008, M.PLASTIQUE, 0x0c0d10, P.PC_AV, 10, 1);
    for (const dy of [-0.007, 0.008]) patch(-1, 0, xPhIn * 0.86, ys + dy - 0.003, ys + dy + 0.003, 0.013, M.PLASTIQUE, 0x2a2c32, P.PC_AV, 8, 1);
  } else if (m.id === "luciole") {
    // Citadine moderne : grille haute flottante en nid sombre cerclée de chrome, entre les optiques.
    const y0 = Math.max(yInf0 + 0.02, yPhBas - 0.09), y1 = Math.min(yPhHaut + 0.01, yPhBas + 0.055);
    patch(-1, 0, xPhIn + 0.04, y0 - 0.009, y1 + 0.009, 0.010, M.CHROME, CHROME, 0, 8, 2);
    patch(-1, 0, xPhIn + 0.03, y0, y1, 0.013, M.PLASTIQUE, 0x17191e, 0, 8, 2);
    for (let i = 1; i <= 2; i++) {
      const yy = y0 + ((y1 - y0) * i) / 3;
      patch(-1, 0, xPhIn + 0.02, yy - 0.004, yy + 0.004, 0.016, M.CHROME, 0x30343c, 0, 6, 1);
    }
  } else if (m.signature === "swift") {
    // Bouche trapézoïdale large en nid sombre, entre les optiques, avec barrette chromée.
    const y1 = Math.min(maxYAv - 0.03, yPhBas + 0.030), y0 = Math.max(yInf0 + 0.02, y1 - 0.115);
    const xG = W * 0.36;
    patch(-1, 0, xG + 0.02, (u) => y0 + 0.012 * u, (u) => y1 - 0.010 * u, 0.010, M.LAQUE, NOIR, 0, 8, 2);
    patch(-1, 0, xG, (u) => y0 + 0.02 + 0.012 * u, (u) => y1 - 0.008 * u, 0.014, M.PLASTIQUE, 0x20232a, 0, 7, 2);
    for (let i = 1; i <= 3; i++) {
      const yy = y0 + 0.02 + ((y1 - y0 - 0.03) * i) / 4;
      patch(-1, 0, xG - 0.01, yy - 0.005, yy + 0.005, 0.018, M.PLASTIQUE, 0x343842, 0, 5, 1);
    }
    patch(-1, 0, xG * 0.86, y1 - 0.005, y1 + 0.006, 0.017, M.CHROME, CHROME, 0, 5, 1);
  } else if (m.id === "chamois") {
    // Calandre ovale chromée à grille en nid, entre les deux gros phares ronds.
    const y0 = Math.max(yB + 0.15, yPhBas - 0.01), y1 = Math.min(maxYAv - 0.02, yPhHaut + 0.01), xG = W * 0.44;
    patch(-1, 0, xG + 0.014, y0 - 0.014, y1 + 0.014, 0.010, M.CHROME, CHROME, 0, 8, 2);
    patch(-1, 0, xG, y0, y1, 0.013, M.PLASTIQUE, 0x16181c, 0, 8, 2);
    for (let i = 1; i <= 3; i++) { const yy = y0 + ((y1 - y0) * i) / 4; patch(-1, 0, xG - 0.008, yy - 0.005, yy + 0.005, 0.016, M.CHROME, CHROME, 0, 6, 1); }
    for (let i = 1; i <= 3; i++) { const xx = xG * (i / 4); patch(-1, xx - 0.004, xx + 0.004, y0 + 0.006, y1 - 0.006, 0.015, M.CHROME, 0x9aa2ac, 0, 1, 2); }
  } else if (m.id === "zephyr_r") {
    // Grande grille haute noire entre les optiques, à lamelles sombres.
    const y1 = Math.min(maxYAv - 0.025, yPhHaut - 0.010), y0 = Math.max(yInf0 + 0.04, yPhBas - 0.055), xG = Math.max(0.18, xPhIn + 0.04);
    patch(-1, 0, xG, y0 - 0.008, y1 + 0.008, 0.009, M.LAQUE, NOIR, 0, 8, 2);
    patch(-1, 0, xG - 0.01, y0, y1, 0.013, M.PLASTIQUE, 0x17191e, 0, 8, 2);
    for (let i = 1; i <= 3; i++) { const yy = y0 + ((y1 - y0) * i) / 4; patch(-1, 0, xG - 0.02, yy - 0.005, yy + 0.005, 0.016, M.PLASTIQUE, 0x2e323b, 0, 5, 1); }
  } else if (m.id === "altair") {
    // Grande calandre singleframe noire en nid, encadrée d'anthracite satiné.
    const y1 = Math.min(maxYAv - 0.02, yPhHaut + 0.005), y0 = Math.max(yInf0 + 0.01, yPhBas - 0.135), xG = W * 0.38;
    patch(-1, 0, xG + 0.014, y0 - 0.012, y1 + 0.012, 0.009, M.LAQUE, 0x262930, 0, 8, 2);
    patch(-1, 0, xG, y0, y1, 0.013, M.PLASTIQUE, 0x101216, 0, 8, 2);
    for (let i = 1; i <= 4; i++) { const yy = y0 + ((y1 - y0) * i) / 5; patch(-1, 0, xG - 0.012, yy - 0.004, yy + 0.004, 0.016, M.PLASTIQUE, 0x2c3038, 0, 6, 1); }
    for (let i = 1; i <= 3; i++) { const xx = xG * (i / 4); patch(-1, xx - 0.004, xx + 0.004, y0 + 0.01, y1 - 0.01, 0.015, M.PLASTIQUE, 0x2c3038, 0, 1, 2); }
  } else if (m.id === "groupeb") {
    // Calandre rectangulaire noire à lamelles grises (style berline sportive des années 80).
    const y1 = Math.min(maxYAv - 0.025, yPhHaut + 0.012), y0 = Math.max(yInf0 + 0.035, yPhBas - 0.07), xG = W * 0.45;
    patch(-1, 0, xG + 0.012, y0 - 0.011, y1 + 0.011, 0.009, M.LAQUE, NOIR, 0, 6, 2);
    patch(-1, 0, xG, y0, y1, 0.013, M.PLASTIQUE, 0x15171b, 0, 6, 2);
    for (let i = 1; i <= 4; i++) { const yy = y0 + ((y1 - y0) * i) / 5; patch(-1, 0, xG - 0.012, yy - 0.006, yy + 0.006, 0.016, M.PLASTIQUE, 0x3a3e47, 0, 5, 1); }
  } else if (m.id === "bronco68") {
    // Large grille horizontale noire cerclée de chrome, tendue entre les deux phares ronds.
    const wG = W * 0.50, y0 = Math.max(yInf0 + 0.04, yPhBas - 0.05), y1 = Math.min(maxYAv - 0.02, yPhHaut + 0.01);
    patch(-1, 0, wG + 0.010, y0 - 0.010, y1 + 0.010, 0.009, M.CHROME, CHROME, 0, 8, 2);
    patch(-1, 0, wG, y0, y1, 0.012, M.PLASTIQUE, 0x111317, 0, 8, 2);
    for (let i = 1; i <= 3; i++) { const yy = y0 + ((y1 - y0) * i) / 4; patch(-1, 0, wG - 0.010, yy - 0.008, yy + 0.008, 0.015, M.CHROME, 0x9aa2ac, 0, 7, 1); }
  } else if (cal === "fine" || cal === "nid") {
    const mustang = m.id === "muscle_v8";
    if (mustang) {
      // Palomino V8 : grande grille hexagonale noire à nid d'abeille, entrée basse large et écopes latérales.
      const yTop = Math.min(yPhBas - 0.020, yN - 0.020), yBot = yB + 0.185;
      const wTop = W * 0.46, wBot = W * 0.40;
      trapeze(-1, wBot - 0.014, wTop + 0.014, yBot - 0.012, yTop + 0.012, 0.009, M.LAQUE, 0x181a1f, 0, 8, 3);
      trapeze(-1, wBot, wTop, yBot, yTop, 0.013, M.PLASTIQUE, NOIR, 0, 8, 3);
      for (const f of [0.26, 0.50, 0.74]) {
        const yy = yBot + (yTop - yBot) * f, xw = wBot + (wTop - wBot) * f;
        patch(-1, 0.02, xw - 0.025, yy - 0.006, yy + 0.006, 0.017, M.PLASTIQUE, 0x26282e, 0, 5, 1);
      }
      for (const xf of [0.15, 0.30]) patch(-1, W * xf - 0.004, W * xf + 0.004, yBot + 0.02, yTop - 0.02, 0.016, M.PLASTIQUE, 0x24262c, 0, 1, 2);
      // Entrée d'air basse en trapèze + prises latérales.
      const yL0 = yB + 0.045, yL1 = Math.min(yBot - 0.030, yB + 0.135);
      trapeze(-1, W * 0.32, W * 0.36, yL0, yL1, 0.010, M.PLASTIQUE, NOIR, P.PC_AV, 8, 2);
      patch(-1, W * 0.58, W * 0.84, yL0 + 0.020, yL1, 0.010, M.PLASTIQUE, NOIR, P.PC_AV, 8, 2);
      xPhIn = Math.max(xPhIn, wTop + 0.015); yPhBas = Math.min(yPhBas, yBot); yPhHaut = Math.max(yPhHaut, yTop);
    } else {
      const yc = (yPhBas + yPhHaut) * 0.5, hh = Math.max(0.045, (yPhHaut - yPhBas) * 0.55);
      const y0 = yc - hh, y1 = yc + hh;
      patch(-1, 0, xG, y0, y1, 0.013, M.PLASTIQUE, NOIR, 0, 6, 2);
      const nL = cal === "nid" ? 3 : 2;
      for (let i = 0; i < nL; i++) {
        const yy = y0 + ((i + 0.5) / nL) * (y1 - y0);
        patch(-1, 0, xG - 0.01, yy - 0.006, yy + 0.006, 0.017, cal === "nid" ? M.PLASTIQUE : M.CHROME, cal === "nid" ? 0x26282e : CHROME, 0, 5, 1);
      }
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
    // Haricots Brennwald.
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
    // Arche fer à cheval Absolue compacte sous la ligne de capot.
    const yTop = Math.min(maxYAv - 0.03, yPhHaut), yBot = Math.max(yB + 0.08, yPhBas - 0.16);
    const hy = Math.min(0.115, Math.max(0.065, (yTop - yBot) * 0.44)), cy = yBot + hy;
    disque(-1, 0, cy, W * 0.175 + 0.016, hy + 0.016, 0.010, M.CHROME, CHROME, 0, 22);
    disque(-1, 0, cy, W * 0.175, hy, 0.015, M.PLASTIQUE, NOIR, 0, 22);
    patch(-1, W * 0.29, W * 0.84, yB + 0.08, yB + 0.24, 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 5, 2);
  } else if (cal === "ovale") {
    if (t.corps === "barquette") {
      // Criquet : petite entrée d'air ovale sombre à la pointe du nez, cerclée de sombre.
      const yc = yB + 0.115, rx = W * 0.22, ry = 0.052;
      disque(-1, 0, yc, rx + 0.014, ry + 0.012, 0.014, M.LAQUE, NOIR, 0, 26);
      disque(-1, 0, yc, rx, ry, 0.019, M.PLASTIQUE, FOND, 0, 26);
      patch(-1, 0.01, rx * 0.6, yc - 0.028, yc - 0.020, 0.023, M.PLASTIQUE, 0x2c2e35, 0, 3, 1);
      patch(-1, 0.01, rx * 0.6, yc + 0.020, yc + 0.028, 0.023, M.PLASTIQUE, 0x2c2e35, 0, 3, 1);
    } else if (ID === "sterling") {
      // Sterling Vantage : immense calandre ovale noire à grille horizontale et fin cerclage sombre.
      const yc = yB + 0.170, rx = W * 0.40, ry = 0.105;
      disque(-1, 0, yc, rx + 0.014, ry + 0.012, 0.009, M.CHROME, 0x3a3f46, P.PC_AV, 28);
      disque(-1, 0, yc, rx, ry, 0.013, M.PLASTIQUE, FOND, P.PC_AV, 28);
      for (const f of [-0.45, 0, 0.45]) {
        const dy = ry * f, hw = rx * Math.sqrt(1 - f * f) - 0.035;
        patch(-1, 0.015, Math.max(0.05, hw), yc + dy - 0.007, yc + dy + 0.007, 0.017, M.PLASTIQUE, 0x2c2f36, P.PC_AV, 6, 1);
      }
      xPhIn = Math.max(xPhIn, rx + 0.02); yPhBas = yc - ry; yPhHaut = yc + ry;
    } else {
      const yc = Math.max(yB + 0.18, yN - 0.22);
      disque(-1, 0, yc, W * 0.36, 0.085, 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 20);
      anneau(-1, 0, yc, W * 0.32, 0.068, W * 0.36, 0.088, 0.014, M.CHROME, 0x262930, P.PC_AV, 20);
    }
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
    // Bouche basse large et peu haute, coins arrondis, lèvre peinte dessous ; antibrouillards ovales enfoncés dans les coins.
    const xm = W * 0.63, yMh = yBandeS16(t)[0] - 0.006, yMb = yB + 0.135;
    const bas = (u: number) => yMb + (yMh - yMb) * 0.55 * Math.pow(u, 5), haut = (u: number) => yMh - (yMh - yMb) * 0.12 * Math.pow(u, 8);
    patch(-1, 0, xm, bas, haut, 0.008, M.PLASTIQUE, 0x0c0d10, P.PC_AV, 16, 2);
    for (const f of [0.24, 0.5, 0.76]) patch(-1, 0, xm * 0.94, (u) => bas(u * 0.94) + (haut(u * 0.94) - bas(u * 0.94)) * f - 0.005, (u) => bas(u * 0.94) + (haut(u * 0.94) - bas(u * 0.94)) * f + 0.005, 0.013, M.PLASTIQUE, 0x2a2c32, P.PC_AV, 10, 1);
    const xF = W * 0.80, yF = yB + 0.185;
    disque(-1, xF, yF, 0.060, 0.044, 0.007, M.PLASTIQUE, NOIR, P.PC_AV, 20);
    anneau(-1, xF, yF, 0.040, 0.029, 0.050, 0.036, 0.012, M.CHROME, 0x9aa4ae, P.PC_AV, 20);
    disque(-1, xF, yF, 0.041, 0.030, 0.014, M.PHARE, BLANC, P.PC_AV, 18);
  } else if (m.id === "luciole") {
    // Grand sourire bas trapézoïdal, lame sombre et feux diurnes dans les coins du bouclier.
    const xl = W * 0.66, yTop = yInf1, yBot = Math.max(yB + 0.05, yInf0 - 0.005);
    patch(-1, 0, xl, (u) => yBot + 0.018 * u * u, (u) => yTop - 0.020 * Math.pow(u, 1.6), 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 10, 2);
    patch(-1, 0, xl - 0.03, yB + 0.098, yB + 0.116, 0.014, M.CHROME, 0x2c3038, P.PC_AV, 8, 1);
    patch(-1, W * 0.72, W * 0.88, yBot + 0.02, yBot + 0.12, 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 3, 1);
    patch(-1, W * 0.75, W * 0.85, yBot + 0.06, yBot + 0.10, 0.015, M.PHARE, DRL, P.PC_AV, 2, 1);
  } else if (m.id === "libellule") {
    // Bouclier bas lisse : large prise d'air arrondie et lame claire discrète.
    patch(-1, 0, W * 0.54, yB + 0.065, (u) => yB + 0.155 - 0.03 * u * u, 0.010, M.PLASTIQUE, NOIR, P.PC_AV, 10, 2);
    patch(-1, 0, W * 0.50, yB + 0.072, yB + 0.082, 0.014, M.CHROME, ARGENT, P.PC_AV, 8, 1);
  } else if (m.signature === "swift") {
    // Grande prise d'air basse encadrée de deux écopes latérales et lame avant noire.
    const yTop = yInf1, yBot = Math.max(yB + 0.045, yInf0 - 0.005);
    patch(-1, 0, W * 0.56, (u) => yBot + 0.012 * u * u, (u) => yTop - 0.018 * Math.pow(u, 1.5), 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 10, 2);
    for (const xf of [0.26, 0.50, 0.74]) patch(-1, W * 0.56 * xf - 0.010, W * 0.56 * xf + 0.010, yBot + 0.024, yTop - 0.030, 0.014, M.LAQUE, 0x20232a, P.PC_AV, 1, 1);
    patch(-1, W * 0.68, W * 0.90, yBot + 0.015, yBot + 0.135, 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 4, 1);
    disque(-1, W * 0.79, yBot + 0.075, 0.048, 0.048, 0.010, M.PLASTIQUE, NOIR, P.PC_AV, 12);
    anneau(-1, W * 0.79, yBot + 0.075, 0.030, 0.030, 0.040, 0.040, 0.014, M.CHROME, CHROME, P.PC_AV, 12);
    disque(-1, W * 0.79, yBot + 0.075, 0.029, 0.029, 0.016, M.PHARE, BLANC, P.PC_AV, 10);
  } else if (m.id === "chamois") {
    // Pas de prise d'air basse : bouclier chromé sur tôle peinte.
  } else if (m.id === "colibri") {
    // Bouche basse unique en nid sombre, à lamelles, façon Abarth.
    const yBot = Math.max(yB + 0.045, yInf0 - 0.005), yTop = Math.max(yBot + 0.05, yInf1 - 0.005);
    patch(-1, 0, W * 0.50, (u) => yBot + 0.010 * u * u, (u) => yTop - 0.020 * Math.pow(u, 1.5), 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 10, 2);
    for (const xf of [0.25, 0.50, 0.75]) patch(-1, W * 0.50 * xf - 0.007, W * 0.50 * xf + 0.007, yBot + 0.020, yTop - 0.028, 0.014, M.LAQUE, 0x20232a, P.PC_AV, 1, 1);
  } else if (m.id === "berlinette") {
    // Petite ouverture basse discrète sous la lèvre chromée.
    patch(-1, 0, W * 0.32, yB + 0.040, yB + 0.080, 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 4, 1);
  } else if (m.id === "zephyr_r") {
    // Large bouche basse centrale et deux écopes latérales à ailettes (signature radicale).
    const yTop = yInf1, yBot = Math.max(yB + 0.045, yInf0 - 0.005);
    patch(-1, 0, W * 0.46, (u) => yBot + 0.012 * u * u, (u) => yTop - 0.016 * Math.pow(u, 1.4), 0.009, M.PLASTIQUE, NOIR, P.PC_AV, 10, 2);
    for (const xf of [0.22, 0.44, 0.66]) patch(-1, W * 0.46 * xf - 0.009, W * 0.46 * xf + 0.009, yBot + 0.022, yTop - 0.026, 0.014, M.LAQUE, 0x20232a, P.PC_AV, 1, 1);
    const xA = W * 0.58, xB = W * 0.92;
    patch(-1, xA, xB, yBot + 0.005, yTop - 0.015, 0.009, M.PLASTIQUE, 0x14161a, P.PC_AV, 6, 2);
    for (const yf of [0.30, 0.58]) {
      const yy = yBot + 0.005 + ((yTop - 0.015) - (yBot + 0.005)) * yf;
      patch(-1, xA + 0.012, xB - 0.012, yy - 0.009, yy + 0.009, 0.015, M.LAQUE, 0x23262d, P.PC_AV, 2, 1);
    }
  } else if (m.id === "altair") {
    // Deux grandes prises d'air latérales noires à lame horizontale, de part et d'autre de la calandre.
    const yTop = yPhBas - 0.025, yBot = Math.max(yB + 0.050, yInf0);
    for (const [xa, xb] of [[W * 0.56, W * 0.80], [W * 0.84, W * 0.96]] as const) {
      patch(-1, xa, xb, yBot, yTop, 0.009, M.PLASTIQUE, 0x131519, P.PC_AV, 6, 2);
      patch(-1, xa + 0.010, xb - 0.010, (yBot + yTop) * 0.5 - 0.007, (yBot + yTop) * 0.5 + 0.007, 0.015, M.LAQUE, 0x262930, P.PC_AV, 4, 1);
    }
    patch(-1, 0, W * 0.40, yB + 0.055, (u) => yInf0 + 0.085 + 0.02 * u, 0.010, M.PLASTIQUE, 0x131519, P.PC_AV, 8, 2);
  } else if (m.id === "groupeb") {
    // Bouclier de rallye : large ouverture centrale et deux prises rectangulaires dans les coins.
    const yTop = yInf1 + 0.005, yBot = Math.max(yB + 0.045, yInf0 - 0.005);
    patch(-1, 0, W * 0.42, yBot, yTop, 0.010, M.PLASTIQUE, 0x0c0d10, P.PC_AV, 6, 2);
    patch(-1, W * 0.54, W * 0.80, yBot + 0.012, yTop - 0.018, 0.010, M.PLASTIQUE, 0x0c0d10, P.PC_AV, 4, 1);
    patch(-1, W * 0.84, W * 0.96, yBot + 0.012, yTop - 0.018, 0.010, M.PLASTIQUE, 0x0c0d10, P.PC_AV, 3, 1);
    patch(-1, W * 0.56, W * 0.78, yBot + 0.045, yBot + 0.060, 0.015, M.CLIGNO, 0, P.PC_AV, 2, 1);
  } else if (ID === "m4") {
    // Bouclier M4 : entrée centrale basse + larges écopes latérales à lames verticales.
    patch(-1, 0, W * 0.42, yB + 0.035, yB + 0.115, 0.010, M.PLASTIQUE, NOIR, P.PC_AV, 7, 2);
    patch(-1, W * 0.52, W * 0.84, yB + 0.050, yB + 0.155, 0.010, M.PLASTIQUE, NOIR, P.PC_AV, 8, 2);
    for (const xf of [0.60, 0.74]) patch(-1, W * (xf - 0.008), W * (xf + 0.008), yB + 0.056, yB + 0.150, 0.016, M.LAQUE, 0x20232a, P.PC_AV, 2, 1);
  } else if (m.id === "supercar" || m.id === "tempete") {
    // Leonazzi : deux grandes bouches anguleuses séparées par la lame de nez peinte, + lame centrale basse.
    const yL0 = yB + 0.065, yL1 = Math.min(yPhBas - 0.035, yB + 0.285);
    if (yL1 - yL0 > 0.05) {
      if (m.id === "tempete") {
        patch(-1, W * 0.11, W * 0.68, (u) => yL0 + 0.015 * (1 - u), (u) => yL1 - 0.030 * u, 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 8, 2);
        patch(-1, W * 0.17, W * 0.65, (u) => yL0 + 0.080 + 0.035 * u, (u) => yL0 + 0.094 + 0.035 * u, 0.014, M.PLASTIQUE, 0x26282e, P.PC_AV, 5, 1);
        patch(-1, W * 0.70, W * 0.87, yL0 + 0.02, yL1 - 0.02, 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 3, 2);
        patch(-1, 0, W * 0.085, yL0 + 0.005, yL0 + 0.075, 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 4, 1);
      } else {
        patch(-1, W * 0.12, W * 0.64, (u) => yL0 + 0.02 * u, (u) => yL1 - 0.035 * u, 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 8, 2);
        patch(-1, W * 0.17, W * 0.61, (u) => yL0 + 0.075 + 0.025 * u, (u) => yL0 + 0.088 + 0.025 * u, 0.014, M.PLASTIQUE, 0x26282e, P.PC_AV, 5, 1);
        patch(-1, W * 0.70, W * 0.88, (u) => yL0 + 0.04 - 0.02 * u, (u) => yL1 - 0.02, 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 3, 2);
        patch(-1, 0, W * 0.085, yL0 + 0.005, yL0 + 0.065, 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 4, 1);
      }
      // Ouïes d'extraction des freins sur le capot.
      patchDessus(W * 0.34, W * 0.42, c.zBaie - 0.58, c.zBaie - 0.42, 0.007, M.LAQUE, NOIR, P.CAPOT, 3, 1);
    }
  } else if (m.id === "corsaire") {
    // Corsaro : large bouche centrale en fer à cheval bas + écopes latérales et freins.
    const yL0 = yB + 0.055, yL1 = Math.min(yPhBas - 0.035, yB + 0.30);
    if (yL1 - yL0 > 0.05) {
      patch(-1, 0, W * 0.46, (u) => yL0 + 0.030 * u * u, (u) => yL1 - 0.015 * u * u, 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 8, 2);
      patch(-1, 0, W * 0.42, (u) => yL0 + 0.110, (u) => yL0 + 0.124, 0.014, M.PLASTIQUE, 0x26282e, P.PC_AV, 5, 1);
      patch(-1, W * 0.56, W * 0.88, (u) => yL0 + 0.035 + 0.035 * u, (u) => Math.min(yL1 - 0.015, yL0 + 0.18 + 0.035 * u), 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 5, 2);
    }
  } else if (m.id === "eclair_r2") {
    // Lame basse pleine largeur et deux entrées triangulaires aux angles.
    const yL0 = yB + 0.03;
    patch(-1, 0, W * 0.90, yL0, yL0 + 0.030, 0.012, M.LAQUE, NOIR, P.PC_AV, 12, 1);
    patch(-1, W * 0.46, W * 0.90, (u) => yL0 + 0.045, (u) => yL0 + 0.050 + 0.085 * u, 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 7, 2);
    patch(-1, 0, W * 0.40, yL0 + 0.050, yL0 + 0.072, 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 6, 1);
  } else if (m.id === "nevada") {
    // Nevada : large bouche pleine largeur à deux lames horizontales + entrées d'air verticales aux coins.
    const yL0 = yB + 0.045, yL1 = Math.min(yPhBas - 0.04, yB + 0.285);
    if (yL1 - yL0 > 0.05) {
      patch(-1, 0, W * 0.66, (u) => yL0 + 0.02 * u * u, (u) => yL1 - 0.02 * u * u, 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 9, 2);
      for (const f of [0.36, 0.66]) patch(-1, 0, W * 0.62, yL0 + (yL1 - yL0) * f - 0.007, yL0 + (yL1 - yL0) * f + 0.007, 0.014, M.PLASTIQUE, 0x26282e, P.PC_AV, 5, 1);
      patch(-1, W * 0.72, W * 0.88, (u) => yL0 + 0.07 - 0.02 * u, (u) => yL1 - 0.015, 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 3, 2);
    }
    // Deux prises d'air d'extraction sur le capot.
    for (const [xa, xb] of [[0.12, 0.24], [0.30, 0.40]] as const) patchDessus(W * xa, W * xb, c.zBaie - 0.42, c.zBaie - 0.20, 0.006, M.LAQUE, NOIR, P.CAPOT, 3, 1);
  } else if (m.id === "absolue") {
    // Absolue : deux grandes entrées d'air latérales à double lame chromée de part et d'autre du fer à cheval.
    const yL0 = yB + 0.055, yL1 = Math.min(yPhBas - 0.06, yB + 0.25);
    if (yL1 - yL0 > 0.05) {
      patch(-1, W * 0.30, W * 0.84, (u) => yL0 + 0.015 * u, (u) => yL1 - 0.02 * (1 - u), 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 9, 2);
      for (const f of [0.40, 0.72]) patch(-1, W * 0.33, W * 0.80, yL0 + (yL1 - yL0) * f - 0.007, yL0 + (yL1 - yL0) * f + 0.007, 0.014, M.CHROME, CHROME, P.PC_AV, 5, 1);
    }
    // Arête centrale du capot.
    patchDessus(0, 0.028, c.zAv + t.aAv + 0.12, c.zBaie - 0.10, 0.006, M.LAQUE, 0x101827, P.CAPOT, 8, 1);
  } else if (m.id === "endurance") {
    // Turbo S : deux larges prises latérales à volets, lame centrale étroite, bouclier couleur caisse.
    const yL0 = yB + 0.050;
    patch(-1, 0, W * 0.36, yL0, yL0 + 0.055, 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 8, 1);
    patch(-1, W * 0.44, W * 0.90, (u) => yL0 + 0.010 * u, (u) => yL0 + 0.125 + 0.025 * u, 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 8, 2);
    for (const f of [0.38, 0.70]) patch(-1, W * 0.47, W * 0.87, yL0 + 0.13 * f - 0.006, yL0 + 0.13 * f + 0.006, 0.014, M.LAQUE, 0x2a2d34, P.PC_AV, 6, 1);
  } else if (m.id === "heritage") {
    // Pare-chocs lisse souligné d'un jonc de caoutchouc, petite prise d'air centrale et deux antibrouillards.
    patch(-1, 0, W * 0.93, yB + 0.196, yB + 0.216, 0.016, M.PLASTIQUE, NOIR, P.PC_AV, 14, 1);
    patch(-1, 0, W * 0.44, yB + 0.050, yB + 0.105, 0.008, M.PLASTIQUE, NOIR, P.PC_AV, 8, 1);
    disque(-1, W * 0.66, yB + 0.095, 0.052, 0.040, 0.010, M.CHROME, CHROME, P.PC_AV, 16);
    disque(-1, W * 0.66, yB + 0.095, 0.042, 0.031, 0.015, M.PHARE, BLANC, P.PC_AV, 14);
    // Bouchon de réservoir au milieu du capot.
    disqueDessus(0, c.zBaie - 0.52, 0.055, 0.055, 0.006, M.CHROME, CHROME, 18);
  } else if (!perso && !["riviera", "sterling", "coupe", "onyx", "kitsune", "godai", "gransport", "muscle_v8", "vipere", "rallye", "gt3rs"].includes(m.id) && cal !== "ovale" && cal !== "v" && cal !== "fer" && yInf1 - yInf0 > 0.045) {
    const larg = cal === "basse" || cal === "nid" ? 0.58 : cal === "pleine" ? 0.44 : 0.48;
    const yTop = cal === "pleine" ? yInf0 + 0.07 : yInf1;
    patch(-1, 0, W * larg, yInf0, yTop, 0.010, M.PLASTIQUE, NOIR, P.PC_AV, 12, 3);
    if (cal === "basse" || cal === "nid" || (h >>> 6) % 3 === 0) {
      patch(-1, W * (larg + 0.06), W * 0.88, yInf0, Math.min(yTop, yInf0 + 0.16), 0.010, M.PLASTIQUE, NOIR, P.PC_AV, 6, 2);
    }
  }
  // Compacte R : barre lumineuse et filet bleu au-dessus de la calandre, d'une optique à l'autre.
  if (m.id === "gti") {
    patch(-1, 0, W * 0.40, yPhHaut - 0.016, yPhHaut - 0.004, 0.021, M.PHARE, 0xf4f8ff, 0, 8, 1);
    patch(-1, 0, W * 0.40, yPhHaut - 0.027, yPhHaut - 0.019, 0.021, M.LAQUE, 0x2f7bff, 0, 8, 1);
  }
  // Liseré rouge signature Tarn Sport traversant la calandre jusqu'aux optiques.
  if (ca.m.signature === "gti7") {
    const yL = yPhBas + 0.025;
    patch(-1, 0, W * 0.86, yL - 0.011, yL + 0.011, 0.021, M.LAQUE, ROUGE_GTI, 0, 8, 1);
  }
  // Splitter avant discret sur les sportives, supercars, muscle, piste et compactes sportives.
  if (((m.id !== "kitsune_240" && ["supercar", "gt3rs", "muscle", "coupe"].includes(m.carrosserie)) || ["swift", "gti", "gti7", "gti7_m", "gti7_230", "gti7_230m", "gti7_245", "gti7_245m", "gti7_265", "gti7_265m", "gti7_290", "tarn7_gtd", "tarn7_gtdm", "tarn7_xsw", "tarn7_x", "tarn7_xa", "zephyr_r", "altair", "groupeb"].includes(m.id)) && t.corps !== "barquette") {
    patch(-1, 0, W * (m.id === "groupeb" ? 0.95 : 0.90), yB, yB + (m.id === "groupeb" ? 0.055 : 0.030), 0.028, M.LAQUE, NOIR, P.PC_AV, 7, 1);
    if (m.id === "zephyr_r") patch(-1, 0, W * 0.90, yB + 0.030, yB + 0.042, 0.020, M.LAQUE, ROUGE_GTI, P.PC_AV, 6, 1);
    if (m.id === "groupeb") {
      // Lame de rallye proéminente + dérives latérales.
      patch(-1, 0, W * 0.96, yB - 0.012, yB + 0.030, 0.070, M.LAQUE, NOIR, P.PC_AV, 8, 1);
    }
  }
  // Pare-chocs chromés des classiques.
  if (["chamois", "bronco68", "berlinette", "fjord", "kitsune_240"].includes(m.id)) {
    patch(-1, 0, W * 0.88, yB + 0.10, yB + (m.id === "fjord" ? 0.19 : 0.16), 0.026, M.CHROME, CHROME, P.PC_AV, 8, 1);
  }
  // Plaque d'immatriculation avant (absente sur l'Absolue pour dégager le fer à cheval).
  if (t.corps !== "barquette" && m.id !== "absolue") {
    const yPlAv = m.id === "stingray" ? yB + 0.235
      : ID === "mx" ? yB + 0.285
      : ID === "brise" ? yB + 0.125
      : ID === "riviera" ? yB + 0.175
      : ID === "coupe" || ID === "onyx" ? yB + 0.262
      : ID === "kitsune" ? yB + 0.105
      : ID === "m4" ? yB + 0.145
      : ID === "godai" ? yB + 0.120
      : ID === "gransport" ? yB + 0.130
      : ID === "sterling" ? yB + 0.110
      : ID === "muscle_v8" ? yB + 0.155
      : ID === "vipere" ? yB + 0.090
      : ID === "rallye" ? yB + 0.085
      : ID === "gt3rs" ? yB + 0.150
      : ["chamois", "berlinette"].includes(m.id) ? yB + 0.115
      : (m.signature === "s16" || m.id === "s16") ? yB + 0.100
      : m.id === "berline_l6" ? yB + 0.17 : m.id === "quadri" ? yB + 0.062 : m.id === "facteur" ? yB + 0.085 : m.id === "atelier" ? yB + 0.13
      : ["4x4", "mulet", "baroudeur", "colosse"].includes(m.id) ? Math.max(yB + 0.105, Math.min(yPhBas - 0.10, yB + 0.17))
      : Math.max(yB + 0.11, Math.min(yPhBas - 0.075, yB + 0.25));
    const hPlAv = m.id === "stingray" ? 0.048 : ["quadri", "facteur"].includes(m.id) ? 0.045 : 0.052;
    plaque(-1, yPlAv, 0.25, hPlAv, P.PC_AV);
  }

  // ---------- Face arrière ----------
  const yQ = Math.min(t.queue, carene.haut(c.zAr - t.aAr)) - 0.03, yJ = t.garde + t.releveAr, fe = t.feu;
  so.couper((k) => v()[k + 1] - (yJ + (t.baroud ? 0.14 : m.id === "s16" ? 0.03 : 0.07)) + 0.03 * Math.max(0, v()[k] - W * 0.55), arriere, (k) => { so.m[k] = M.PLASTIQUE; so.c[k] = BRUT; });
  const zHR = c.zAr - t.aAr * 0.92, maxYR = carene.haut(zHR) - 0.025;
  const cyR = Math.min(maxYR - (fe === "vertical" ? 0.17 : 0.08), yQ - (fe === "vertical" ? 0.16 : 0.095));
  const s16Ar = m.signature === "s16" || m.id === "s16";

  // Blocs optiques arrière spécifiques (LED, signatures de marque évoquées sans logo).
  const bandeR = (x0: number, x1: number, y0: number, y1: number, mat: number, coul: number, dep = 0.016, piece = 0) => patch(1, x0, x1, y0, y1, dep, mat, coul, piece, 8, 1);
  if (m.id === "berline_l6") {
    // Brennwald : feu en L rouge vif (barre haute + retour vertical extérieur), recul et clignotant.
    const x0 = W * 0.30, x1 = W * 0.92, hh = 0.068;
    patch(1, x0 - 0.006, x1 + 0.004, cyR - hh - 0.008, cyR + hh + 0.008, 0.008, M.LAQUE, FOND, 0, 10, 2);
    patch(1, x0 + 0.01, x1 - 0.03, cyR - hh + 0.012, cyR + hh - 0.012, 0.013, M.FEU, ROUGE_FOND, 0, 8, 1);
    bandeR(x0 + 0.015, x1 - 0.02, cyR + hh - 0.036, cyR + hh - 0.014, M.FEU, ROUGE_VIF, 0.017);
    patch(1, x1 - 0.052, x1 - 0.018, cyR - hh + 0.016, cyR + hh - 0.016, 0.017, M.FEU, ROUGE_VIF, 0, 2, 1);
    bandeR(x0 + 0.03, x0 + 0.13, cyR - hh + 0.018, cyR + hh - 0.036, M.FEU, RECUL, 0.016);
    bandeR(x0 + 0.16, x0 + 0.24, cyR - hh + 0.018, cyR + hh - 0.036, M.CLIGNO, 0, 0.016);
  } else if (m.id === "ambassade" || m.id === "taxi_diesel") {
    // Markstein : feu fin à double bande LED rouge, recul et clignotant intégrés.
    const x0 = W * 0.34, x1 = W * 0.93, hh = 0.068;
    patch(1, x0, x1, cyR - hh, cyR + hh, 0.008, M.LAQUE, NOIR, 0, 10, 2);
    patch(1, x0 + 0.015, x1 - 0.05, cyR - hh + 0.012, cyR + hh - 0.012, 0.013, M.FEU, ROUGE, 0, 8, 1);
    bandeR(x0 + 0.02, x1 - 0.055, cyR + hh - 0.034, cyR + hh - 0.014, M.FEU, ROUGE_VIF, 0.017);
    bandeR(x0 + 0.02, x1 - 0.055, cyR - hh + 0.014, cyR - hh + 0.032, M.FEU, ROUGE_VIF, 0.017);
    bandeR(x1 - 0.11, x1 - 0.02, cyR - 0.02, cyR + 0.02, M.CLIGNO, 0, 0.017);
    bandeR(x0 + 0.03, x0 + 0.12, cyR - 0.02, cyR + 0.02, M.FEU, RECUL, 0.016);
  } else if (m.id === "quadri") {
    // Alfa Giulia : feu horizontal en L rouge, retour sur l'aile, recul et clignotant.
    const x0 = W * 0.34, x1 = W * 0.93, hh = 0.066;
    patch(1, x0, x1, cyR - hh, cyR + hh, 0.008, M.LAQUE, FOND, 0, 10, 2);
    patch(1, x0 + 0.015, x1 - 0.02, cyR - hh + 0.012, cyR + hh - 0.012, 0.013, M.FEU, ROUGE_FOND, 0, 8, 1);
    bandeR(x0 + 0.015, x1 - 0.02, cyR + hh - 0.034, cyR + hh - 0.014, M.FEU, ROUGE_VIF, 0.017);
    patch(1, x1 - 0.05, x1 - 0.018, cyR - hh + 0.014, cyR + hh - 0.016, 0.017, M.FEU, ROUGE_VIF, 0, 2, 1);
    bandeR(x0 + 0.03, x0 + 0.13, cyR - 0.018, cyR + 0.018, M.CLIGNO, 0, 0.016);
    bandeR(x0 + 0.16, x0 + 0.25, cyR - 0.018, cyR + 0.018, M.FEU, RECUL, 0.016);
  } else if (m.id === "monolithe") {
    // Barre rouge continue d'un bord à l'autre du hayon, sous l'arête.
    const y = cyR + 0.03;
    patch(1, 0, W * 0.93, y - 0.034, y + 0.034, 0.008, M.LAQUE, 0x111316, 0, 14, 1);
    bandeR(0, W * 0.80, y - 0.022, y + 0.022, M.FEU, ROUGE_VIF, 0.014);
    bandeR(W * 0.81, W * 0.91, y - 0.022, y + 0.022, M.CLIGNO, 0, 0.014);
  } else if (NEZ_ELEC.has(m.id) && m.id !== "plaid" && m.id !== "foudre_x") {
    // Électrique : feu en C rouge vif qui enveloppe l'angle, boîtier fumé.
    const x0 = W * 0.40, x1 = W * 0.93, hh = 0.066;
    patch(1, x0, x1, cyR - hh, cyR + hh, 0.008, M.LAQUE, 0x111316, 0, 10, 2);
    bandeR(x0 + 0.02, x1 - 0.016, cyR + hh - 0.042, cyR + hh - 0.016, M.FEU, ROUGE_VIF, 0.016);
    patch(1, x1 - 0.060, x1 - 0.020, cyR - hh + 0.016, cyR + hh - 0.016, 0.017, M.FEU, ROUGE_VIF, 0, 2, 2);
    bandeR(x0 + 0.03, x1 - 0.065, cyR - hh + 0.018, cyR + hh - 0.044, M.FEU, ROUGE, 0.014);
    bandeR(x0 + 0.05, x0 + 0.16, cyR - hh + 0.022, cyR + hh - 0.048, M.FEU, RECUL, 0.016);
    bandeR(x1 - 0.135, x1 - 0.07, cyR - hh + 0.022, cyR + hh - 0.048, M.CLIGNO, 0, 0.016);
  } else if (m.id === "plaid" || m.id === "foudre_x") {
    // Bandeau rouge vif pleine largeur à crochets C aux extrémités.
    const x1 = W * 0.91, hh = 0.048;
    patch(1, 0, x1, cyR - hh, cyR + hh, 0.008, M.LAQUE, 0x111316, 0, 14, 2);
    bandeR(0, x1 - 0.02, cyR + hh - 0.036, cyR + hh - 0.015, M.FEU, ROUGE_VIF, 0.016);
    patch(1, x1 - 0.058, x1 - 0.020, cyR - hh + 0.016, cyR + hh - 0.016, 0.017, M.FEU, ROUGE_VIF, 0, 2, 2);
    bandeR(0, x1 - 0.062, cyR - hh + 0.016, cyR + hh - 0.038, M.FEU, ROUGE_FOND, 0.013);
    bandeR(W * 0.30, W * 0.44, cyR - hh + 0.02, cyR + hh - 0.042, M.FEU, RECUL, 0.016);
    bandeR(x1 - 0.15, x1 - 0.07, cyR - hh + 0.02, cyR + hh - 0.042, M.CLIGNO, 0, 0.016);
  } else if (m.id === "avant_rs") {
    // Basalt : feux fins à segments LED, bandeau rouge continu entre les feux.
    const x0 = W * 0.44, x1 = W * 0.91, hh = 0.052;
    patch(1, 0, x1, cyR - 0.014, cyR + 0.014, 0.008, M.LAQUE, 0x15171b, 0, 12, 1);
    patch(1, x0, x1, cyR - hh, cyR + hh, 0.009, M.LAQUE, 0x0e1013, 0, 8, 2);
    patch(1, x0 + 0.014, x1 - 0.02, cyR - hh + 0.012, cyR + hh - 0.012, 0.014, M.FEU, ROUGE_FOND, 0, 7, 1);
    for (let i = 0; i < 4; i++) { const xa = x0 + 0.03 + i * 0.056; bandeR(xa, xa + 0.036, cyR - hh + 0.018, cyR - hh + 0.036, M.FEU, ROUGE_VIF, 0.017); }
    bandeR(x0 + 0.02, x1 - 0.06, cyR + hh - 0.034, cyR + hh - 0.016, M.FEU, ROUGE_VIF, 0.017);
    bandeR(x1 - 0.09, x1 - 0.02, cyR - 0.018, cyR + 0.018, M.CLIGNO, 0, 0.017);
    bandeR(0, W * 0.90, cyR - 0.006, cyR + 0.006, M.FEU, ROUGE, 0.013);
  } else if (m.id === "fjord") {
    // Fjord : feux verticaux hauts (rouge, ambre, recul), cadre chromé.
    const x0 = W * 0.70, x1 = W * 0.90, y0 = yJ + 0.22, y1 = Math.min(maxYR - 0.03, yQ - 0.04);
    patch(1, x0 - 0.008, x1 + 0.006, y0 - 0.008, y1 + 0.008, 0.008, M.CHROME, 0x9aa2ac, 0, 4, 3);
    patch(1, x0, x1, y0, y1, 0.013, M.FEU, ROUGE, 0, 4, 3);
    patch(1, x0 + 0.01, x1 - 0.01, y0 + (y1 - y0) * 0.45, y0 + (y1 - y0) * 0.80, 0.017, M.FEU, ROUGE_VIF, 0, 3, 2);
    patch(1, x0 + 0.01, x1 - 0.01, y0 + (y1 - y0) * 0.25, y0 + (y1 - y0) * 0.44, 0.017, M.CLIGNO, 0, 0, 3, 1);
    patch(1, x0 + 0.01, x1 - 0.01, y0 + 0.012, y0 + (y1 - y0) * 0.23, 0.017, M.FEU, RECUL, 0, 3, 1);
  } else if (m.id === "tribu" || m.id === "massif") {
    // Familiale / SUV : feux horizontaux en coins, bande LED rouge et recul clair.
    const x0 = W * (m.id === "massif" ? 0.46 : 0.48), x1 = W * 0.91, hh = m.id === "massif" ? 0.062 : 0.085;
    patch(1, x0, x1, cyR - hh, cyR + hh, 0.008, M.LAQUE, 0x121418, 0, 9, 2);
    patch(1, x0 + 0.015, x1 - 0.02, cyR - hh + 0.012, cyR + hh - 0.012, 0.013, M.FEU, ROUGE, 0, 8, 1);
    bandeR(x0 + 0.02, x1 - 0.025, cyR + hh - 0.034, cyR + hh - 0.014, M.FEU, ROUGE_VIF, 0.017);
    bandeR(x0 + 0.03, x0 + 0.12, cyR - 0.02, cyR + 0.02, M.FEU, RECUL, 0.017);
    bandeR(x1 - 0.09, x1 - 0.02, cyR - 0.02, cyR + 0.02, M.CLIGNO, 0, 0.017);
  } else if (m.id === "facteur" || m.id === "atelier") {
    // Fourgons : feux verticaux hauts logés dans les montants arrière.
    const four = m.id === "atelier";
    const x0 = W * (four ? 0.76 : 0.74), x1 = W * 0.92, hh = four ? Math.min(0.24, (maxYR - yJ) * 0.32) : Math.min(0.17, (maxYR - yJ) * 0.30);
    const ycV = four ? Math.min(maxYR - hh - 0.04, yQ - 0.05 - hh) : Math.max(yJ + 0.30, Math.min(cyR + 0.10, maxYR - hh - 0.03));
    patch(1, x0 - 0.006, x1 + 0.004, ycV - hh - 0.006, ycV + hh + 0.006, 0.008, M.LAQUE, NOIR, 0, 3, 3);
    patch(1, x0 + 0.008, x1 - 0.008, ycV - hh * 0.1, ycV + hh - 0.01, 0.014, M.FEU, ROUGE_VIF, 0, 2, 2);
    patch(1, x0 + 0.008, x1 - 0.008, ycV - hh * 0.55, ycV - hh * 0.14, 0.016, M.CLIGNO, 0, 0, 2, 1);
    patch(1, x0 + 0.008, x1 - 0.008, ycV - hh + 0.01, ycV - hh * 0.58, 0.016, M.FEU, RECUL, 0, 2, 1);
  } else if (m.id === "urus" || m.id === "4x4" || m.id === "mulet" || m.id === "baroudeur" || m.id === "colosse") {
    // SUV / 4x4 / pick-up : feux verticaux ou en Y selon le modèle.
    if (m.id === "urus") {
      const x0 = W * 0.38, x1 = W * 0.91, hh = 0.068;
      patch(1, x0, x1, cyR - hh, cyR + hh, 0.009, M.LAQUE, NOIR, 0, 8, 2);
      barre(1, x0 + 0.02, cyR, x1 - 0.16, cyR, 0.014, 0.018, M.FEU, ROUGE_VIF, 0, 4);
      barre(1, x1 - 0.16, cyR, x1 - 0.025, cyR + 0.044, 0.012, 0.018, M.FEU, ROUGE_VIF, 0, 2);
      barre(1, x1 - 0.16, cyR, x1 - 0.025, cyR - 0.044, 0.012, 0.018, M.FEU, ROUGE_VIF, 0, 2);
      patch(1, x1 - 0.11, x1 - 0.02, cyR - 0.018, cyR + 0.018, 0.017, M.CLIGNO, 0, 0, 2, 1);
    } else {
      const x0 = W * 0.72, x1 = W * 0.91, hh = Math.min(0.19, (maxYR - yJ) * 0.34);
      patch(1, x0 - 0.006, x1 + 0.004, cyR - hh - 0.006, cyR + hh + 0.006, 0.009, M.LAQUE, NOIR, 0, 3, 3);
      patch(1, x0 + 0.012, x1 - 0.012, cyR - hh * 0.1, cyR + hh - 0.012, 0.016, M.FEU, ROUGE_VIF, 0, 2, 2);
      patch(1, x0 + 0.012, x1 - 0.012, cyR - hh * 0.62, cyR - hh * 0.14, 0.016, M.CLIGNO, 0, 0, 2, 1);
      patch(1, x0 + 0.012, x1 - 0.012, cyR - hh + 0.012, cyR - hh * 0.65, 0.016, M.FEU, RECUL, 0, 2, 1);
    }
  } else if (ID === "vipere") {
    // Challenger Hellcat : vaste panneau noir et anneau LED rouge continu « racetrack » pleine largeur.
    const x1 = W * 0.86, hh = 0.066, top = cyR + 0.050, bot = cyR - 0.050;
    patch(1, 0, W * 0.94, cyR - 0.102, cyR + 0.102, 0.008, M.LAQUE, NOIR, 0, 12, 2);
    // Boucle lumineuse continue : lèvres haute et basse + retour extérieur.
    patch(1, 0.020, x1 - 0.020, top, top + 0.020, 0.016, M.FEU, ROUGE_VIF, 0, 10, 1);
    patch(1, 0.020, x1 - 0.020, bot - 0.020, bot, 0.016, M.FEU, ROUGE_VIF, 0, 10, 1);
    patch(1, x1 - 0.040, x1, top - 0.006, top + 0.032, 0.016, M.FEU, ROUGE_VIF, 0, 1, 2);
    patch(1, x1 - 0.040, x1, bot - 0.032, bot + 0.006, 0.016, M.FEU, ROUGE_VIF, 0, 1, 2);
    patch(1, 0.025, x1 - 0.045, cyR - 0.008, cyR + 0.008, 0.013, M.FEU, ROUGE, 0, 8, 1);
    // Feu de recul clair et clignotant ambre discrets à l'intérieur de la boucle.
    patch(1, W * 0.44, W * 0.56, cyR - 0.026, cyR + 0.026, 0.017, M.FEU, RECUL, 0, 3, 1);
    patch(1, W * 0.64, W * 0.76, cyR - 0.026, cyR + 0.026, 0.017, M.CLIGNO, 0, 0, 3, 1);
  } else if (ID === "rallye") {
    // Cimes RS4 : feux arrière en C rouge vif, retour clair et clignotant ambre.
    const x0 = W * 0.40, x1 = W * 0.88, hh = 0.062;
    patch(1, x0, x1, cyR - hh - 0.008, cyR + hh + 0.008, 0.009, M.LAQUE, NOIR, 0, 10, 2);
    patch(1, x0 + 0.015, x1 - 0.015, cyR - hh, cyR + hh, 0.013, M.FEU, ROUGE, 0, 8, 1);
    // C lumineux : bord extérieur vertical + retours haut et bas.
    patch(1, x1 - 0.070, x1 - 0.024, cyR - hh * 0.74, cyR + hh * 0.74, 0.017, M.FEU, ROUGE_VIF, 0, 2, 2);
    patch(1, x0 + 0.060, x1 - 0.024, cyR + hh * 0.42, cyR + hh * 0.74, 0.017, M.FEU, ROUGE_VIF, 0, 6, 1);
    patch(1, x0 + 0.060, x1 - 0.024, cyR - hh * 0.74, cyR - hh * 0.42, 0.017, M.FEU, ROUGE_VIF, 0, 6, 1);
    patch(1, x0 + 0.060, x0 + 0.190, cyR - hh * 0.40, cyR + hh * 0.40, 0.018, M.FEU, RECUL, 0, 4, 1);
    patch(1, x1 - 0.180, x1 - 0.080, cyR - hh * 0.34, cyR + hh * 0.34, 0.018, M.CLIGNO, 0, 0, 3, 1);
  } else if (ID === "gransport") {
    // Aurélia GT V12 : double feu rond rouge par côté dans un écrin sombre, style GT italienne.
    const x1 = W * 0.76, x2 = W * 0.535, r1 = 0.068, r2 = 0.062;
    patch(1, W * 0.40, W * 0.90, cyR - 0.092, cyR + 0.092, 0.008, M.LAQUE, 0x15171b, 0, 8, 2);
    for (const [xx, rr] of [[x1, r1], [x2, r2]] as const) {
      disque(1, xx, cyR, rr + 0.012, rr + 0.012, 0.011, M.CHROME, 0x3c4148, 0, 20);
      disque(1, xx, cyR, rr, rr, 0.015, M.FEU, ROUGE, 0, 20);
      anneau(1, xx, cyR, rr * 0.58, rr * 0.58, rr * 0.90, rr * 0.90, 0.018, M.FEU, ROUGE_VIF, 0, 20);
      disque(1, xx, cyR, rr * 0.30, rr * 0.30, 0.017, M.FEU, RECUL, 0, 12);
    }
    patch(1, W * 0.78, W * 0.86, cyR - 0.085, cyR - 0.055, 0.019, M.CLIGNO, 0, 0, 2, 1);
  } else if (ID === "sterling") {
    // Sterling Vantage : bandeau lumineux pleine largeur, effilé et relevé aux extrémités.
    const x1 = W * 0.91, ySl = (u: number) => cyR + 0.006 + 0.026 * u * u;
    patch(1, 0, x1, (u) => ySl(u) - 0.048, (u) => ySl(u) + 0.048, 0.009, M.LAQUE, NOIR, 0, 14, 2);
    patch(1, 0.015, x1 - 0.015, (u) => ySl(u) - 0.017, (u) => ySl(u) + 0.017, 0.013, M.FEU, ROUGE, 0, 14, 1);
    patch(1, 0.02, x1 - 0.025, (u) => ySl(u) - 0.006, (u) => ySl(u) + 0.006, 0.017, M.FEU, ROUGE_VIF, 0, 14, 1);
    patch(1, W * 0.66, W * 0.80, (u) => ySl(0.68 + 0.14 * u) - 0.038, (u) => ySl(0.68 + 0.14 * u) - 0.022, 0.018, M.CLIGNO, 0, 0, 3, 1);
    patch(1, W * 0.42, W * 0.56, (u) => ySl(0.44 + 0.12 * u) - 0.038, (u) => ySl(0.44 + 0.12 * u) - 0.022, 0.018, M.FEU, RECUL, 0, 3, 1);
  } else if (ID === "muscle_v8") {
    // Palomino V8 : panneau noir brillant pleine largeur et trois barres rouges verticales par côté.
    patch(1, 0, W * 0.93, cyR - 0.098, cyR + 0.098, 0.008, M.LAQUE, NOIR, 0, 12, 2);
    for (let i = 0; i < 3; i++) {
      const xb = W * (0.43 + i * 0.145);
      barre(1, xb, cyR - 0.082, xb + 0.016, cyR + 0.082, 0.020, 0.015, M.FEU, ROUGE_VIF, 0, 3);
      barre(1, xb + 0.003, cyR - 0.080, xb + 0.006 + 0.016, cyR + 0.080, 0.006, 0.019, M.FEU, 0xff6666, 0, 3);
    }
    patch(1, W * 0.86, W * 0.92, cyR - 0.055, cyR + 0.055, 0.016, M.CLIGNO, 0, 0, 2, 1);
    patch(1, W * 0.34, W * 0.41, cyR - 0.045, cyR + 0.045, 0.016, M.FEU, RECUL, 0, 2, 1);
  } else if (ID === "coupe" || ID === "onyx") {
    // Solano 200 GT / Onyx 86 GR : feux arrière fins horizontaux, jupe noire à extracteurs et double sortie.
    const gr86 = ID === "onyx", x0 = W * 0.42, x1 = W * 0.88, hh = 0.042;
    patch(1, x0, x1, cyR - hh - 0.008, cyR + hh + 0.008, 0.009, M.LAQUE, NOIR, 0, 10, 2);
    patch(1, x0 + 0.015, x1 - 0.015, cyR - hh, cyR + hh, 0.013, M.FEU, ROUGE, 0, 8, 1);
    patch(1, x0 + 0.020, x1 - 0.050, cyR + hh * 0.14, cyR + hh * 0.66, 0.017, M.FEU, ROUGE_VIF, 0, 6, 1);
    if (gr86) patch(1, x1 - 0.072, x1 - 0.022, cyR - hh * 0.66, cyR + hh * 0.40, 0.017, M.FEU, ROUGE_VIF, 0, 2, 1);
    patch(1, x1 - 0.105, x1 - 0.022, cyR - hh * 0.64, cyR - hh * 0.12, 0.018, M.CLIGNO, 0, 0, 3, 1);
    patch(1, x0 + 0.025, x0 + 0.090, cyR - hh * 0.60, cyR - hh * 0.05, 0.018, M.FEU, RECUL, 0, 3, 1);
    // Jupe arrière noire large avec extracteurs.
    patch(1, 0, W * 0.82, yJ + 0.030, yJ + 0.225, 0.010, M.PLASTIQUE, NOIR, P.PC_AR, 10, 2);
    patch(1, 0, W * 0.78, yJ + 0.040, yJ + 0.085, 0.016, M.LAQUE, 0x1e2128, P.PC_AR, 8, 1);
    for (const xf of [0.30, 0.46, 0.62]) patch(1, W * xf - 0.012, W * xf + 0.012, yJ + 0.095, yJ + 0.21, 0.016, M.LAQUE, 0x20232a, P.PC_AR, 2, 1);
  } else if (ID === "kitsune") {
    // Kitsune : bandeau arrière noir pleine largeur à doubles lames LED rouges horizontales.
    patch(1, 0, W * 0.92, cyR - 0.072, cyR + 0.072, 0.009, M.LAQUE, NOIR, 0, 12, 2);
    for (const dy of [-0.034, 0.006]) patch(1, W * 0.26, W * 0.86, cyR + dy, cyR + dy + 0.020, 0.016, M.FEU, ROUGE_VIF, 0, 8, 1);
    patch(1, W * 0.26, W * 0.86, cyR - 0.010, cyR + 0.004, 0.015, M.FEU, ROUGE, 0, 8, 1);
    patch(1, W * 0.68, W * 0.82, cyR - 0.058, cyR - 0.036, 0.018, M.FEU, RECUL, 0, 3, 1);
    patch(1, W * 0.34, W * 0.46, cyR - 0.058, cyR - 0.036, 0.018, M.CLIGNO, 0, 0, 3, 1);
  } else if (ID === "m4") {
    // M4 : feux arrière fins en L rouge vif et diffuseur noir à ailettes.
    const x0 = W * 0.40, x1 = W * 0.89, hh = 0.040;
    patch(1, x0, x1, cyR - hh - 0.008, cyR + hh + 0.008, 0.009, M.LAQUE, NOIR, 0, 10, 2);
    patch(1, x0 + 0.015, x1 - 0.015, cyR - hh, cyR + hh, 0.013, M.FEU, ROUGE, 0, 8, 1);
    patch(1, x0 + 0.030, x1 - 0.020, cyR + hh * 0.10, cyR + hh * 0.62, 0.017, M.FEU, ROUGE_VIF, 0, 7, 1);
    patch(1, x1 - 0.078, x1 - 0.020, cyR - hh * 0.72, cyR + hh * 0.62, 0.017, M.FEU, ROUGE_VIF, 0, 2, 2);
    patch(1, x0 + 0.030, x0 + 0.100, cyR - hh * 0.62, cyR - hh * 0.10, 0.018, M.FEU, RECUL, 0, 3, 1);
    patch(1, x1 - 0.200, x1 - 0.100, cyR - hh * 0.62, cyR - hh * 0.15, 0.018, M.CLIGNO, 0, 0, 3, 1);
    patch(1, 0, W * 0.80, yJ + 0.020, yJ + 0.150, 0.011, M.PLASTIQUE, NOIR, P.PC_AR, 8, 2);
    for (const xf of [0.20, 0.42, 0.64]) patch(1, W * xf - 0.010, W * xf + 0.010, yJ + 0.030, yJ + 0.062, 0.018, M.LAQUE, 0x20232a, P.PC_AR, 2, 1);
  } else if (ID === "brise") {
    // MX-5 ND : feu rond en anneau logé dans une amande sombre qui file vers l'aile.
    const xc = W * 0.62, x1 = W * 0.90, R = 0.050;
    patch(1, xc - 0.02, x1, (u) => cyR - 0.046 * (1 - u) + 0.012 * u, (u) => cyR + 0.046 * (1 - u) + 0.040 * u, 0.009, M.LAQUE, NOIR, 0, 9, 2);
    disque(1, xc, cyR, R + 0.012, R + 0.012, 0.010, M.LAQUE, NOIR, 0, 22);
    disque(1, xc, cyR, R, R, 0.014, M.FEU, ROUGE, 0, 22);
    anneau(1, xc, cyR, R * 0.60, R * 0.60, R * 0.92, R * 0.92, 0.018, M.FEU, ROUGE_VIF, 0, 22);
    disque(1, xc, cyR, R * 0.36, R * 0.36, 0.018, M.FEU, RECUL, 0, 12);
    patch(1, xc + R + 0.008, x1 - 0.018, (u) => cyR - 0.022 * (1 - u) + 0.016 * u, (u) => cyR + 0.028 * (1 - u) + 0.034 * u, 0.014, M.FEU, ROUGE, 0, 7, 1);
    patch(1, xc + R + 0.012, x1 - 0.03, (u) => cyR + 0.004 + 0.016 * u, (u) => cyR + 0.016 + 0.014 * u, 0.018, M.CLIGNO, 0, 0, 6, 1);
    patch(1, 0, W * 0.62, yJ + 0.02, yJ + 0.105, 0.011, M.PLASTIQUE, NOIR, P.PC_AR, 8, 2);
  } else if (ID === "riviera") {
    // Riviera : feux arrière horizontaux fins et effilés, signature LED en croissant + clignotant ambre.
    const x0 = W * 0.36, x1 = W * 0.89, cyT = cyR + 0.01, hh = 0.042;
    const ySl = (u: number) => cyT + u * 0.026;
    patch(1, x0, x1, (u) => ySl(u) - hh, (u) => ySl(u) + hh, 0.009, M.LAQUE, NOIR, 0, 10, 2);
    patch(1, x0 + 0.018, x1 - 0.018, (u) => ySl(u) - hh * 0.72, (u) => ySl(u) + hh * 0.72, 0.013, M.FEU, ROUGE, 0, 8, 1);
    patch(1, x0 + 0.03, x1 - 0.06, (u) => ySl(u) + hh * 0.20, (u) => ySl(u) + hh * 0.62, 0.017, M.FEU, ROUGE_VIF, 0, 6, 1);
    patch(1, x1 - 0.11, x1 - 0.025, (u) => ySl(0.84 + 0.16 * u) - hh * 0.66, (u) => ySl(0.84 + 0.16 * u) - hh * 0.12, 0.018, M.CLIGNO, 0, 0, 3, 1);
    patch(1, x0 + 0.03, x0 + 0.13, (u) => ySl(0.03 + 0.13 * u) - hh * 0.62, (u) => ySl(0.03 + 0.13 * u) - hh * 0.06, 0.018, M.FEU, RECUL, 0, 3, 1);
  } else if (m.id === "supercar" || m.id === "tempete") {
    // Leonazzi : boîtier anguleux et Y rouge vif ouvert vers l'extérieur.
    const svj = m.id === "tempete", x0 = W * (svj ? 0.38 : 0.42), x1 = W * 0.92, hh = svj ? 0.062 : 0.052;
    const yA = (u: number) => cyR + (svj ? -0.018 + 0.036 * u : 0.010 - 0.012 * u);
    const yAu = (x: number) => yA(Math.min(1, Math.max(0, (x - x0) / (x1 - x0))));
    patch(1, x0, x1, (u) => yA(u) - hh * (1.05 - 0.25 * u), (u) => yA(u) + hh * (0.78 + 0.2 * u), 0.009, M.LAQUE, NOIR, 0, 8, 2);
    const xb = x1 - 0.145;
    barre(1, x0 + 0.025, yAu(x0 + 0.025), xb, yAu(xb), 0.012, 0.018, M.FEU, ROUGE_VIF, 0, 4);
    barre(1, xb, yAu(xb), x1 - 0.028, yAu(x1 - 0.03) + 0.040, 0.011, 0.018, M.FEU, ROUGE_VIF, 0, 2);
    barre(1, xb, yAu(xb), x1 - 0.040, yAu(x1 - 0.04) - 0.038, 0.011, 0.018, M.FEU, ROUGE_VIF, 0, 2);
    barre(1, x0 + 0.03, yAu(x0 + 0.03) + 0.022, xb - 0.02, yAu(xb) + 0.022, 0.006, 0.016, M.FEU, ROUGE, 0, 3);
    patch(1, x1 - 0.095, x1 - 0.02, cyR - 0.016, cyR + 0.016, 0.017, M.CLIGNO, 0, 0, 2, 1);
    patch(1, x0 + 0.06, x0 + 0.17, cyR - 0.036, cyR - 0.016, 0.017, M.FEU, RECUL, 0, 2, 1);
    // Grille centrale noire à lamelles entre les feux + ouïes de capot moteur.
    patch(1, 0, W * 0.46, cyR - 0.062, cyR + 0.050, 0.008, M.PLASTIQUE, NOIR, 0, 6, 2);
    for (let i = 0; i < 3; i++) patch(1, 0, W * 0.43, cyR - 0.048 + i * 0.032, cyR - 0.038 + i * 0.032, 0.013, M.PLASTIQUE, 0x26282e, 0, 5, 1);
    louvres(W * 0.18, W * 0.72, c.zPied + 0.05, c.zAr - 0.13, svj ? 4 : 3, 0x0b0c0e, 0, 0.022);
  } else if (m.id === "corsaire") {
    // Corsaro : panneau arrière sombre, double feu rond rouge vif par côté, grille centrale.
    patch(1, W * 0.30, W * 0.91, cyR - 0.090, cyR + 0.076, 0.008, M.PLASTIQUE, 0x0d0e12, 0, 8, 2);
    patch(1, 0, W * 0.30, cyR - 0.070, cyR + 0.060, 0.008, M.PLASTIQUE, 0x121317, 0, 5, 2);
    for (const [xx, rr] of [[W * 0.76, 0.062], [W * 0.57, 0.055]] as const) {
      disque(1, xx, cyR - 0.004, rr + 0.010, rr + 0.010, 0.011, M.FEU, ROUGE_FOND, 0, 18);
      anneau(1, xx, cyR - 0.004, rr * 0.56, rr * 0.56, rr, rr, 0.017, M.FEU, ROUGE_VIF, 0, 20);
      disque(1, xx, cyR - 0.004, rr * 0.42, rr * 0.42, 0.016, M.FEU, xx > W * 0.7 ? RECUL : ROUGE, 0, 12);
    }
    patch(1, W * 0.80, W * 0.86, cyR - 0.052, cyR - 0.026, 0.018, M.CLIGNO, 0, 0, 2, 1);
    // Grille centrale à lamelles entre les feux.
    for (let i = 0; i < 4; i++) patch(1, 0, W * 0.42, cyR - 0.060 + i * 0.030, cyR - 0.050 + i * 0.030, 0.013, M.PLASTIQUE, 0x26282e, 0, 5, 1);
  } else if (m.id === "heritage") {
    // Bandeau rouge d'une aile à l'autre, bouts ambre, cerclage fin ; jonc de caoutchouc sur le pare-chocs.
    patch(1, 0, W * 0.95, cyR - 0.056, cyR + 0.056, 0.008, M.LAQUE, NOIR, 0, 14, 1);
    patch(1, 0, W * 0.56, cyR - 0.044, cyR + 0.044, 0.014, M.FEU, 0x7d0f16, 0, 8, 1);
    patch(1, W * 0.58, W * 0.80, cyR - 0.044, cyR + 0.044, 0.015, M.FEU, ROUGE_VIF, 0, 4, 1);
    patch(1, W * 0.81, W * 0.93, cyR - 0.044, cyR + 0.044, 0.015, M.CLIGNO, 0, 0, 3, 1);
    patch(1, W * 0.58, W * 0.68, cyR - 0.040, cyR - 0.012, 0.018, M.FEU, RECUL, 0, 2, 1);
    patch(1, 0, W * 0.93, yJ + 0.17, yJ + 0.19, 0.016, M.PLASTIQUE, NOIR, P.PC_AR, 14, 1);
    louvres(0.02, W * 0.40, c.zPied + 0.03, c.zAr - 0.24, 5, 0x0b0c0e, 0, 0.012);
  } else if (m.id === "absolue" || m.id === "nevada" || m.id === "eclair_r2" || m.id === "endurance") {
    if (m.id === "absolue") {
      // Absolue : bandeau LED fin pleine largeur, extrémités arrondies, fond noir laqué.
      patch(1, 0, W * 0.93, cyR - 0.046, cyR + 0.046, 0.008, M.LAQUE, NOIR, 0, 12, 1);
      patch(1, 0, W * 0.90, cyR - 0.012, cyR + 0.012, 0.016, M.FEU, ROUGE_VIF, 0, 12, 1);
      patch(1, 0, W * 0.90, cyR - 0.004, cyR + 0.004, 0.019, M.FEU, 0xff5a5a, 0, 12, 1);
      disque(1, W * 0.88, cyR, 0.018, 0.020, 0.017, M.FEU, ROUGE_VIF, 0, 10);
      patch(1, W * 0.44, W * 0.56, cyR - 0.024, cyR - 0.006, 0.018, M.FEU, RECUL, 0, 2, 1);
      patch(1, W * 0.78, W * 0.86, cyR - 0.028, cyR - 0.010, 0.018, M.CLIGNO, 0, 0, 2, 1);
      // Ouïes du capot moteur et arête centrale (queue sculptée).
      louvres(W * 0.16, W * 0.74, c.zPied + 0.05, c.zAr - 0.12, 4, 0x0b0c0e, 0, 0.022);
      patchDessus(0, 0.022, c.zPied + 0.04, c.zAr - 0.07, 0.010, M.LAQUE, 0x101827, 0, 4, 1);
    } else if (m.id === "eclair_r2") {
      // Barre rouge fine d'une aile à l'autre dans un bandeau noir, panneau sombre et diffuseur dessous.
      patch(1, 0, W * 0.95, cyR - 0.026, cyR + 0.026, 0.008, M.LAQUE, NOIR, 0, 14, 1);
      patch(1, 0, W * 0.94, cyR - 0.011, cyR + 0.011, 0.016, M.FEU, ROUGE_VIF, 0, 14, 1);
      patch(1, W * 0.76, W * 0.90, cyR - 0.022, cyR - 0.011, 0.016, M.CLIGNO, 0, 0, 3, 1);
      patch(1, W * 0.52, W * 0.64, cyR - 0.022, cyR - 0.011, 0.016, M.FEU, RECUL, 0, 2, 1);
      patch(1, 0, W * 0.80, (u) => yJ + 0.05, (u) => yJ + 0.17 - 0.05 * u * u, 0.010, M.LAQUE, NOIR, P.PC_AR, 10, 2);
    } else if (m.id === "nevada") {
      // Nevada : bandeau rouge pleine largeur, grille noire basse et diffuseur à ailettes.
      patch(1, 0, W * 0.92, cyR - 0.040, cyR + 0.040, 0.008, M.LAQUE, NOIR, 0, 12, 1);
      patch(1, 0, W * 0.90, cyR - 0.014, cyR + 0.014, 0.016, M.FEU, ROUGE_VIF, 0, 12, 1);
      patch(1, W * 0.76, W * 0.86, cyR - 0.030, cyR - 0.008, 0.018, M.CLIGNO, 0, 0, 2, 1);
      patch(1, W * 0.50, W * 0.64, cyR - 0.032, cyR - 0.012, 0.018, M.FEU, RECUL, 0, 2, 1);
      patch(1, 0, W * 0.86, cyR - 0.125, cyR - 0.055, 0.009, M.PLASTIQUE, NOIR, 0, 10, 2);
      for (let i = 0; i < 4; i++) patch(1, 0, W * 0.82, cyR - 0.118 + i * 0.015, cyR - 0.111 + i * 0.015, 0.013, M.PLASTIQUE, 0x26282e, 0, 8, 1);
      louvres(W * 0.20, W * 0.66, c.zPied + 0.05, c.zAr - 0.13, 3, 0x0b0c0e, 0, 0.020);
    } else {
      // Turbo S : bandeau lumineux fin pleine largeur, grille moteur et diffuseur massifs.
      patch(1, 0, W * 0.93, cyR - 0.042, cyR + 0.042, 0.008, M.LAQUE, NOIR, 0, 12, 1);
      patch(1, 0, W * 0.91, cyR - 0.011, cyR + 0.011, 0.016, M.FEU, ROUGE_VIF, 0, 12, 1);
      patch(1, W * 0.70, W * 0.86, cyR - 0.030, cyR - 0.010, 0.018, M.CLIGNO, 0, 0, 2, 1);
      patch(1, W * 0.46, W * 0.60, cyR - 0.032, cyR - 0.010, 0.018, M.FEU, RECUL, 0, 2, 1);
      // Grille d'extraction sur le capot moteur.
      louvres(W * 0.10, W * 0.72, c.zPied + 0.02, c.zAr - 0.10, 5, 0x0b0c0e, 0, 0.020);
    }
  } else if (fe === "tribar") {
    // Palomino V8 / 68 Fastback : panneau noir brillant entre les feux + 3 barres verticales rouge vif par côté.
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
    // Godai / Fioravalle : 2 grands anneaux ronds rouge vif par côté.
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
    // Kestrel V8 : doubles feux arrière anguleux en chevron/L dans un boîtier noir fin + extracteurs d'air dessous.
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
    // Novillo / Bisonte : boîtier anguleux + Y horizontal rouge vif.
    const x0 = W * 0.38, x1 = W * 0.91, hh = 0.068;
    patch(1, x0, x1, cyR - hh, cyR + hh, 0.009, M.LAQUE, NOIR, 0, 8, 2);
    barre(1, x0 + 0.02, cyR, x1 - 0.16, cyR, 0.014, 0.018, M.FEU, ROUGE_VIF, 0, 4);
    barre(1, x1 - 0.16, cyR, x1 - 0.025, cyR + 0.044, 0.012, 0.018, M.FEU, ROUGE_VIF, 0, 2);
    barre(1, x1 - 0.16, cyR, x1 - 0.025, cyR - 0.044, 0.012, 0.018, M.FEU, ROUGE_VIF, 0, 2);
    patch(1, x1 - 0.11, x1 - 0.02, cyR - 0.018, cyR + 0.018, 0.017, M.CLIGNO, 0, 0, 2, 1);
  } else if (fe === "bandeau") {
    // Bandeau lumineux continu (Boxer Piste, Absolue, Tamarack, Sterling).
    patch(1, 0, W * 0.92, cyR - 0.052, cyR + 0.052, 0.009, M.LAQUE, NOIR, 0, 12, 1);
    patch(1, 0, W * 0.90, cyR - 0.026, cyR + 0.026, 0.016, M.FEU, ROUGE_VIF, 0, 12, 1);
    patch(1, W * 0.68, W * 0.87, cyR - 0.040, cyR - 0.016, 0.019, M.CLIGNO, 0, 0, 3, 1);
    patch(1, W * 0.50, W * 0.63, cyR - 0.040, cyR - 0.018, 0.018, M.FEU, RECUL, 0, 2, 1);
  } else if (fe === "vertical") {
    if (m.id === "chamois") {
      // Petits feux verticaux d'époque à encadrement chromé sur les coins de malle.
      const x0 = W * 0.64, x1 = W * 0.88, hh = 0.108;
      patch(1, x0 - 0.008, x1 + 0.008, cyR - hh - 0.008, cyR + hh + 0.008, 0.009, M.CHROME, CHROME, 0, 3, 3);
      patch(1, x0, x1, cyR - hh, cyR + hh, 0.012, M.LAQUE, NOIR, 0, 3, 3);
      patch(1, x0 + 0.010, x1 - 0.010, cyR - hh * 0.36, cyR + hh - 0.010, 0.015, M.FEU, ROUGE_VIF, 0, 2, 2);
      patch(1, x0 + 0.010, x1 - 0.010, cyR - hh * 0.72, cyR - hh * 0.36, 0.015, M.CLIGNO, 0, 0, 2, 2);
      patch(1, x0 + 0.010, x1 - 0.010, cyR - hh + 0.010, cyR - hh * 0.74, 0.015, M.FEU, RECUL, 0, 2, 1);
    } else if (m.id === "libellule") {
      // Feux ronds-rectangulaires rétro, bandeau arrière noir et barrette claire entre les optiques.
      const x0 = W * 0.66, x1 = W * 0.89, hh = Math.min(0.16, (maxYR - yJ) * 0.32);
      patch(1, x0, x1, cyR - hh, cyR + hh, 0.009, M.LAQUE, NOIR, 0, 4, 3);
      patch(1, x0 + 0.012, x1 - 0.012, cyR - hh + 0.014, cyR + hh - 0.014, 0.014, M.FEU, ROUGE, 0, 3, 3);
      patch(1, x0 + 0.020, x1 - 0.020, cyR + hh * 0.28, cyR + hh - 0.026, 0.017, M.FEU, ROUGE_VIF, 0, 2, 2);
      patch(1, x0 + 0.018, x1 - 0.018, cyR - hh + 0.022, cyR - hh * 0.28, 0.017, M.FEU, RECUL, 0, 2, 1);
      patch(1, x0 + 0.014, x1 - 0.014, cyR - hh * 0.22, cyR + hh * 0.22, 0.018, M.CLIGNO, 0, 0, 2, 1);
      patch(1, 0, x0 + 0.008, cyR - 0.036, cyR + 0.036, 0.007, M.LAQUE, NOIR, 0, 8, 1);
      patch(1, 0, x0 - 0.012, cyR - 0.008, cyR + 0.008, 0.012, M.CHROME, ARGENT, 0, 6, 1);
    } else {
      const x0 = W * 0.72, x1 = W * 0.91, hh = Math.min(0.18, (maxYR - yJ) * 0.34);
      patch(1, x0, x1, cyR - hh, cyR + hh, 0.009, M.LAQUE, NOIR, 0, 3, 3);
      patch(1, x0 + 0.012, x1 - 0.012, cyR - hh * 0.2, cyR + hh - 0.012, 0.016, M.FEU, ROUGE_VIF, 0, 2, 2);
      patch(1, x0 + 0.012, x1 - 0.012, cyR - hh * 0.65, cyR - hh * 0.24, 0.016, M.CLIGNO, 0, 0, 2, 1);
      patch(1, x0 + 0.012, x1 - 0.012, cyR - hh + 0.012, cyR - hh * 0.68, 0.016, M.FEU, RECUL, 0, 2, 1);
    }
  } else if (fe === "rond") {
    const seul = t.corps === "barquette", dp = seul ? 0.4 : 1, xF = seul ? (carene.demi(c.zAr - 0.15) * 0.74) / W : 0.52;
    for (const [xx, rr] of (seul ? [[W * xF, 0.086]] : [[W * 0.74, 0.072], [W * xF, 0.068]]) as [number, number][]) {
      disque(1, xx, cyR, rr + 0.014, rr + 0.014, 0.009 * dp, M.LAQUE, NOIR, 0, 16);
      disque(1, xx, cyR, rr, rr, 0.015 * dp, M.FEU, ROUGE, 0, 16);
      anneau(1, xx, cyR, rr * 0.62, rr * 0.62, rr * 0.9, rr * 0.9, 0.018 * dp, M.FEU, ROUGE_VIF, 0, 16);
    }
    disque(1, W * xF, cyR, 0.032, 0.032, 0.022 * dp, M.CLIGNO, 0, 0, 12);
  } else if (fe === "ovale") {
    const cx = W * 0.64, rx = W * 0.22, ry = 0.07;
    disque(1, cx, cyR, rx + 0.012, ry + 0.012, 0.009, M.LAQUE, NOIR, 0, 18);
    disque(1, cx, cyR, rx, ry, 0.014, M.FEU, ROUGE, 0, 18);
    anneau(1, cx, cyR, rx * 0.58, ry * 0.58, rx * 0.88, ry * 0.88, 0.018, M.FEU, ROUGE_VIF, 0, 18);
    disque(1, cx + rx * 0.45, cyR, 0.03, 0.025, 0.018, M.CLIGNO, 0, 0, 10);
  } else if (fe === "triangle") {
    if (m.signature === "s16" || m.id === "s16") {
      // Feu en amande taillé d'une pièce dans la tôle : gros bout rond côté hayon, pointe haute qui file sur l'aile.
      const outil = new Outils(ca, { patch, disque, anneau, barre, plaque }), cote: [number, number][] = [[-0.1, 0.72], [0.11, 0.748], [0.30, 0.782], [0.43, 0.846], [0.505, 0.902], [0.485, 0.930], [0.30, 0.936], [-0.1, 0.936]];
      const feu = (e: number): [number, number][] => [[0.548 - e, 0.842], [0.556 - e, 0.796 - e], [0.600, 0.760 - e], [0.680, 0.746 - e], [1.1, 0.746 - e], [1.1, 0.96 + e], [0.690, 0.924 + e], [0.605, 0.905 + e], [0.562 - e, 0.880 + e]];
      outil.zone(1, { face: feu(0.007), cote: cote.map(([d, y], i): [number, number] => [d + (i > 2 && i < 6 ? 0.007 : 0), y + (i < 4 ? -0.007 : 0.007)]) }, M.LAQUE, FOND);
      outil.zone(1, { face: feu(0), cote }, M.FEU, ROUGE);
      outil.zone(1, { face: [[0.575, 0.846], [0.70, 0.850], [1.1, 0.862], [1.1, 0.95], [0.690, 0.912], [0.610, 0.894]], cote }, M.FEU, ROUGE_VIF);
      outil.zone(1, { face: [[0.580, 0.800], [0.660, 0.775], [0.670, 0.826], [0.575, 0.826]], cote }, M.FEU, RECUL);
      outil.zone(1, { face: [[0.690, 0.778], [0.790, 0.786], [0.790, 0.826], [0.695, 0.826]], cote }, M.CLIGNO, 0);
      outil.doubler();
      // Baguette de hayon au-dessus de la plaque, et feu de brouillard dans le bouclier.
      patch(1, 0, W * 0.40, (u) => 0.836 - 0.006 * u, (u) => 0.862 - 0.012 * u, 0.020, M.LAQUE, NOIR, 0, 6, 1);
      patch(1, 0, 0.062, (u) => yJ + 0.118 + 0.010 * u, (u) => yJ + 0.156 - 0.010 * u, 0.012, M.FEU, 0xb01820, P.PC_AR, 4, 1);
    } else if (m.id === "luciole") {
      // Feux arrière en boomerang : trois griffes rouges verticales dans un boîtier noir prolongé par un bandeau.
      const x0 = W * 0.40, x1 = W * 0.90, cyT = cyR + 0.012;
      const env = (u: number) => Math.pow(Math.max(0, u), 0.42) * Math.sqrt(Math.max(0, 1 - Math.pow(u, 12)));
      const axe = (u: number) => cyT + 0.016 * u;
      const hH = (u: number) => 0.080 * env(u) * (0.50 + 0.50 * u), hB = (u: number) => 0.070 * env(u) * (0.50 + 0.50 * u);
      const yH = (u: number) => axe(u) + hH(u), yB2 = (u: number) => axe(u) - hB(u);
      patch(1, x0 - 0.006, x1 + 0.002, (u) => yB2(u) - 0.006, (u) => yH(u) + 0.006, 0.008, M.LAQUE, NOIR, 0, 14, 2);
      patch(1, x0 + 0.004, x1 - 0.002, (u) => yB2(u) + 0.004, (u) => yH(u) - 0.004, 0.012, M.FEU, ROUGE_FOND, 0, 12, 2);
      for (const [ua, ub] of [[0.36, 0.46], [0.58, 0.68], [0.80, 0.90]] as const) {
        patch(1, x0 + (x1 - x0) * ua, x0 + (x1 - x0) * ub,
          (u) => { const w = ua + (ub - ua) * u; return yB2(w) + 0.012; },
          (u) => { const w = ua + (ub - ua) * u; return yH(w) - 0.014; }, 0.016, M.FEU, ROUGE_VIF, 0, 2, 2);
      }
      disque(1, x0 + (x1 - x0) * 0.30, axe(0.30) - 0.012, 0.024, 0.014, 0.018, M.FEU, RECUL, 0, 10);
      patch(1, x0 + (x1 - x0) * 0.70, x0 + (x1 - x0) * 0.92,
        (u) => { const w = 0.70 + 0.22 * u; return yB2(w) + 0.006; },
        (u) => { const w = 0.70 + 0.22 * u; return yB2(w) + 0.022; }, 0.018, M.CLIGNO, 0, 0, 3, 1);
      patch(1, 0, x0 + 0.01, cyT - 0.022, cyT + 0.018, 0.007, M.LAQUE, NOIR, 0, 6, 1);
    } else {
      const x0 = W * 0.44, x1 = W * 0.90, hh = 0.095;
      patch(1, x0, x1, (u) => cyR - hh * (0.25 + 0.75 * u), (u) => cyR + hh * (0.4 + 0.6 * u), 0.009, M.LAQUE, NOIR, 0, 6, 2);
      patch(1, x0 + 0.02, x1 - 0.014, (u) => cyR - hh * (0.15 + 0.6 * u), (u) => cyR + hh * (0.3 + 0.55 * u), 0.015, M.FEU, ROUGE_VIF, 0, 5, 1);
      patch(1, x1 - 0.09, x1 - 0.018, cyR - hh * 0.35, cyR + hh * 0.15, 0.018, M.CLIGNO, 0, 0, 2, 1);
    }
  } else if (m.id === "zephyr_r") {
    // Feux arrière en C rouge vif dans un bandeau noir, reliés sous la lunette.
    const x0 = W * 0.34, x1 = W * 0.91, hh = 0.082, gR = x0 + (x1 - x0) * 0.46;
    patch(1, 0, x1 + 0.004, cyR - hh - 0.010, cyR + hh + 0.010, 0.008, M.LAQUE, NOIR, 0, 10, 2);
    patch(1, gR, x1 - 0.020, cyR + hh * 0.34, cyR + hh * 0.78, 0.015, M.FEU, ROUGE_VIF, 0, 5, 1);
    patch(1, gR, x1 - 0.020, cyR - hh * 0.78, cyR - hh * 0.34, 0.015, M.FEU, ROUGE_VIF, 0, 5, 1);
    patch(1, x1 - 0.090, x1 - 0.020, cyR - hh * 0.72, cyR + hh * 0.72, 0.016, M.FEU, ROUGE_VIF, 0, 2, 2);
    patch(1, gR - 0.060, gR + 0.020, cyR - hh * 0.22, cyR + hh * 0.22, 0.015, M.FEU, ROUGE, 0, 2, 1);
    patch(1, gR - 0.050, gR + 0.010, cyR - hh * 0.50, cyR - hh * 0.26, 0.017, M.FEU, RECUL, 0, 2, 1);
    patch(1, gR - 0.050, gR + 0.010, cyR + hh * 0.26, cyR + hh * 0.50, 0.017, M.CLIGNO, 0, 0, 2, 1);
  } else if (m.id === "altair") {
    // Feux arrière fins et tendus, double signature rouge et clignotant ambre vers l'extérieur.
    const x0 = W * 0.42, x1 = W * 0.91, hh = 0.052;
    patch(1, x0, x1, (u) => cyR - hh * (0.75 + 0.25 * u), (u) => cyR + hh * (0.80 + 0.20 * u), 0.009, M.LAQUE, NOIR, 0, 8, 2);
    patch(1, x0 + 0.020, x1 - 0.020, cyR - hh * 0.42, cyR + hh * 0.30, 0.013, M.FEU, ROUGE, 0, 6, 1);
    patch(1, x0 + 0.020, x1 - 0.020, cyR + hh * 0.38, cyR + hh * 0.68, 0.016, M.FEU, ROUGE_VIF, 0, 6, 1);
    patch(1, x1 - 0.100, x1 - 0.015, cyR - hh * 0.16, cyR + hh * 0.16, 0.018, M.CLIGNO, 0, 0, 2, 1);
    patch(1, x0 + 0.020, x0 + 0.120, cyR - hh * 0.65, cyR - hh * 0.22, 0.017, M.FEU, RECUL, 0, 2, 1);
  } else if (m.id === "groupeb") {
    // Feux rectangulaires d'époque rouge/ambre/clair dans un bandeau noir, entre les ailes larges.
    const x0 = W * 0.52, x1 = W * 0.91, hh = 0.070;
    patch(1, 0, x1 + 0.01, cyR - hh - 0.010, cyR + hh + 0.010, 0.008, M.LAQUE, NOIR, 0, 6, 2);
    patch(1, x0 + 0.012, x0 + (x1 - x0) * 0.62, cyR - hh + 0.012, cyR + hh - 0.012, 0.014, M.FEU, ROUGE, 0, 3, 2);
    patch(1, x0 + 0.012, x0 + (x1 - x0) * 0.62, cyR + hh * 0.30, cyR + hh - 0.018, 0.017, M.FEU, ROUGE_VIF, 0, 3, 1);
    patch(1, x0 + (x1 - x0) * 0.66, x0 + (x1 - x0) * 0.86, cyR - hh + 0.012, cyR + hh - 0.012, 0.014, M.CLIGNO, 0, 0, 1, 2);
    patch(1, x0 + (x1 - x0) * 0.88, x1 - 0.010, cyR - hh + 0.012, cyR + hh - 0.012, 0.014, M.FEU, RECUL, 0, 1, 2);
  } else if (m.id === "hachi") {
    // Feux rectangulaires 80's à trois zones (ambre intérieur, recul bas, rouge vif extérieur) et bandeau noir central.
    const x0 = W * 0.42, x1 = W * 0.90, hh = 0.074;
    patch(1, 0, x1 + 0.01, cyR - hh - 0.012, cyR + hh + 0.012, 0.008, M.LAQUE, NOIR, 0, 8, 2);
    patch(1, x0 + 0.012, x1 - 0.012, cyR - hh + 0.010, cyR + hh - 0.010, 0.013, M.FEU, ROUGE, 0, 6, 2);
    patch(1, x0 + 0.020, x0 + 0.095, cyR - hh + 0.016, cyR + hh - 0.016, 0.017, M.CLIGNO, 0, 0, 2, 2);
    patch(1, x0 + 0.105, x1 - 0.020, cyR + hh * 0.10, cyR + hh - 0.018, 0.016, M.FEU, ROUGE_VIF, 0, 4, 1);
    patch(1, x0 + 0.105, x1 - 0.060, cyR - hh + 0.018, cyR - hh * 0.30, 0.016, M.FEU, RECUL, 0, 4, 1);
    patch(1, 0, x0 + 0.004, cyR - 0.030, cyR + 0.030, 0.007, M.LAQUE, NOIR, 0, 6, 1);
  } else if (m.id === "berlinette") {
    // Petits feux rectangulaires d'époque rouge/ambre/clair aux coins de la poupe.
    const x0 = W * 0.60, x1 = W * 0.90, hh = 0.072;
    patch(1, x0, x1, cyR - hh, cyR + hh, 0.009, M.LAQUE, NOIR, 0, 4, 2);
    patch(1, x0 + 0.010, x0 + (x1 - x0) * 0.64, cyR - hh + 0.010, cyR + hh - 0.010, 0.013, M.FEU, ROUGE, 0, 3, 1);
    patch(1, x0 + 0.012, x0 + (x1 - x0) * 0.64, cyR + hh * 0.18, cyR + hh - 0.014, 0.016, M.FEU, ROUGE_VIF, 0, 3, 1);
    patch(1, x0 + (x1 - x0) * 0.68, x1 - 0.010, cyR - hh + 0.012, cyR + hh - 0.012, 0.014, M.CLIGNO, 0, 0, 2, 1);
    patch(1, x0 + (x1 - x0) * 0.68, x1 - 0.010, cyR - hh + 0.012, cyR - hh * 0.25, 0.016, M.FEU, RECUL, 0, 2, 1);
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

  // Pick-up : bandeau de hayon noir et poignée centrale (sans lettrage).
  if (t.corps === "pickup") {
    const yT0 = Math.min(yQ - 0.02, cyR + 0.085), yT1 = Math.min(yQ + 0.05, yT0 + 0.085);
    if (yT1 > yT0 + 0.02) {
      patch(1, 0, W * (m.id === "colosse" ? 0.88 : 0.76), yT0, yT1, 0.010, M.PLASTIQUE, 0x121317, 0, 8, 2);
      patch(1, 0, W * 0.18, yT0 + 0.026, yT1 - 0.026, 0.018, M.PLASTIQUE, 0x060607, 0, 5, 1);
    }
  }
  // Plaque arrière.
  plaque(1, s16Ar ? 0.755 : Math.max(yJ + 0.18, Math.min(cyR - 0.18, yJ + 0.34)), 0.26, 0.056, P.PC_AR);
  // Diffuseur arrière à ailettes (sportives) ou jupe sombre.
  if (!t.baroud) {
    const sport = (!["heritage", "kitsune_240"].includes(m.id) && ["supercar", "gt3rs", "muscle", "coupe", "rallye"].includes(m.carrosserie)) || ["gti7", "gti7_m", "gti7_230", "gti7_230m", "gti7_245", "gti7_245m", "gti7_265", "gti7_265m", "gti7_290", "tarn7_gtd", "tarn7_gtdm", "tarn7_xsw", "tarn7_x", "tarn7_xa", "gti", "swift", "zephyr_r", "altair", "groupeb", "avant_rs", "quadri", "urus"].includes(m.id);
    if (!s16Ar && !["coupe", "onyx", "kitsune", "m4", "brise", "riviera"].includes(m.id)) {
      const large = ["supercar", "corsaire", "tempete", "absolue", "nevada", "eclair_r2"].includes(m.id);
      const wDif = W * (large ? 0.80 : 0.62), hDif = large ? 0.165 : 0.135;
      patch(1, 0, wDif, yJ + 0.015, yJ + (large ? 0.150 : 0.135), 0.011, M.PLASTIQUE, NOIR, P.PC_AR, 8, 1);
      if (sport) for (const xf of large ? [0.10, 0.24, 0.38, 0.52, 0.66] : [0.14, 0.28, 0.42]) patch(1, W * xf - 0.011, W * xf + 0.011, yJ + 0.012, yJ + hDif, 0.027, M.LAQUE, 0x20232a, P.PC_AR, 1, 1);
    }
  }
  if (["chamois", "bronco68", "berlinette", "fjord", "kitsune_240"].includes(m.id)) {
    patch(1, 0, W * 0.88, yJ + 0.10, yJ + (m.id === "fjord" ? 0.19 : 0.155), 0.026, M.CHROME, CHROME, P.PC_AR, 8, 1);
  }
}

const place = (p: THREE.Vector3, r: [number, number, number] = [0, 0, 0], e: [number, number, number] = [1, 1, 1]) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...e));

/**
 * Voitures découvertes : tout s'appuie sur la coque réelle (bord du verre, ceinture, pont arrière), jamais sur des cotes libres,
 * pour qu'aucun tube ne flotte quand les proportions changent.
 */
function equiperDecouvert(ca: Caisse) {
  const { so, carene, t, c, m, couleur } = ca, V3 = THREE.Vector3;
  const tube = (pts: THREE.Vector3[], r: number, mat: number, coul: number, n = pts.length * 2, tension = 0.5) => so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", tension), n, r, 7), mat, coul);
  const verre = (sc: number, q: number) => { const r = rivePareBrise(carene, sc, q); return new V3(r.x, r.y, r.z); };
  const z0 = c.zBaie + 0.0, z1 = c.zHaut - 0.016, Q = 0.985, pb: THREE.Vector3[] = [];
  for (let i = 0; i <= 8; i++) pb.push(verre(z0 + ((z1 - z0) * i) / 8, Q));
  for (let i = 1; i <= 7; i++) pb.push(verre(z1, Q * (1 - i / 7)));
  const cadre = [...pb, ...pb.slice(0, -1).reverse().map((v) => new V3(-v.x, v.y, v.z))];
  tube(cadre, t.corps === "barquette" ? 0.013 : 0.017, M.LAQUE, NOIR, 56, 0.15);
  // Appuis de porte : boudin noir posé sur la ceinture, du pied de pare-brise au pont arrière.
  for (const s of [-1, 1]) {
    const pts: THREE.Vector3[] = [], n = 22;
    let prec: number[][] | null = null;
    for (let i = 0; i <= n; i++) {
      const z = c.zBaie - 0.01 + ((c.zFin + 0.03 - c.zBaie + 0.01) * i) / n, y = carene.haut(z), x = carene.flanc(z, y);
      // Dessus de porte arrondi couleur caisse, puis boudin de garniture à l'intérieur.
      const S = (d: number, dy: number, nx: number, ny: number) => [s * (x - d), y + dy, z, s * nx, ny, 0, 0, 0, 0], cour = [S(-0.001, -0.006, 1, 0.2), S(0.008, 0.008, 0.6, 0.8), S(0.028, 0.012, 0, 1), S(0.055, 0.008, 0, 1)];
      if (prec) for (let j = 0; j < 3; j++) { so.facette(prec[j], prec[j + 1], cour[j + 1], M.PEINTURE, couleur); so.facette(prec[j], cour[j + 1], cour[j], M.PEINTURE, couleur); }
      prec = cour;
      pts.push(new V3(s * (x - 0.060), y - 0.004, z));
    }
    tube(pts, 0.021, M.TISSU, 0x17181c);
  }
  const pont = (z: number, x: number) => carene.surDessus(z, Math.abs(x), new V3()).y;
  if (t.corps === "barquette") { equiperBarquette(ca, tube, pont); return; }
  if (portraitDe(m)?.sansCapote) return;
  // Arceaux : deux U dont les pieds entrent dans le pont, juste derrière les appuie-tête.
  const zA = c.zFin + 0.035, xA = m.l * 0.205, wA = 0.115;
  if (m.id !== "mx") for (const s of [-1, 1]) {
    const y0 = Math.min(pont(zA, xA - wA), pont(zA, xA + wA)) - 0.02, y1 = Math.min(m.h - 0.10, y0 + 0.25);
    const pts = [[-wA, y0], [-wA, y0 + (y1 - y0) * 0.6], [-wA * 0.62, y1 - 0.012], [0, y1], [wA * 0.62, y1 - 0.012], [wA, y0 + (y1 - y0) * 0.6], [wA, y0]].map(([x, y]) => new V3(s * xA + x, y, zA));
    tube(pts, m.id === "brise" ? 0.021 : 0.016, m.id === "brise" ? M.LAQUE : M.ALU, m.id === "brise" ? 0x131417 : 0xc8ccd2, 22);
  }
  // Capote pliée : couvre-capote souple moulé sur le pont, entre les arceaux et la malle.
  const large = carene.demi(zA) * 0.80, zC0 = zA + 0.035, zC1 = Math.min(zA + 0.30, c.zPied + 0.02), ni = 8, nj = 12;
  const g = (i: number, j: number) => {
    const u = -1 + (2 * j) / nj, v = i / ni, x = large * u, z = zC0 + (zC1 - zC0) * v;
    const h = 0.052 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 6)), 0.5) * Math.pow(Math.sin(Math.PI * Math.min(0.999, Math.max(0.001, v))), 0.45);
    return [x, pont(z, x) + h - 0.004, z, 0, 1, 0, 0, 0, 0];
  };
  for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) { const A = g(i, j), B = g(i + 1, j), C = g(i + 1, j + 1), D = g(i, j + 1); so.facette(A, B, C, M.TISSU, 0x1f2024); so.facette(A, C, D, M.TISSU, 0x1f2024); }
}

/** Sept : ailes cycle à l'avant, ailes enveloppantes à l'arrière, triangles de suspension, phares sur barre, arceau et pot latéral. */
function equiperBarquette(ca: Caisse, tube: (pts: THREE.Vector3[], r: number, mat: number, coul: number, n?: number, tension?: number) => unknown, pont: (z: number, x: number) => number) {
  const { so, carene, t, c, m, couleur } = ca, V3 = THREE.Vector3, xR = m.l / 2 - t.pneu * 0.5, S9 = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => [x, y, z, nx, ny, nz, 0, 0, 0];
  // Aile : bande bombée autour de la roue, de l'angle a0 à a1 (0 = vers l'avant, 90° = dessus), de x0 à x1.
  const aile = (s: number, zR: number, jeu: number, a0: number, a1: number, x0: number, x1: number, joue: boolean) => {
    const n = 18, nx = 6, R = m.r + jeu;
    const g = (i: number, j: number) => { const a = a0 + ((a1 - a0) * i) / n, u = j / nx, r = R - 0.028 * Math.pow(Math.abs(2 * u - 1), 3) * (joue && u < 0.5 ? 0 : 1), cy = Math.sin(a), cz = -Math.cos(a); return S9(s * (x0 + (x1 - x0) * u), m.r + cy * r, zR + cz * r, 0, cy, cz); };
    for (let i = 0; i < n; i++) for (let j = 0; j < nx; j++) { const A = g(i, j), B = g(i + 1, j), C = g(i + 1, j + 1), D = g(i, j + 1); so.facette(A, B, C, M.PEINTURE, couleur); so.facette(A, C, D, M.PEINTURE, couleur); }
    // Bord extérieur retombant.
    const b = (i: number, d: number) => { const a = a0 + ((a1 - a0) * i) / n, r = R - 0.028 - d; return S9(s * (x1 + (d ? 0.002 : 0)), m.r + Math.sin(a) * r, zR - Math.cos(a) * r, s, 0, 0); };
    for (let i = 0; i < n; i++) { so.facette(b(i, 0), b(i + 1, 0), b(i + 1, 0.022), M.PEINTURE, couleur); so.facette(b(i, 0), b(i + 1, 0.022), b(i, 0.022), M.PEINTURE, couleur); }
  };
  const xC = (z: number, y: number) => carene.flanc(z, Math.min(y, carene.haut(z) - 0.01)) - 0.012;
  for (const s of [-1, 1]) {
    aile(s, c.zEssAv, 0.045, 0.62, 2.75, xR - t.pneu / 2 - 0.012, xR + t.pneu / 2 + 0.012, false);
    aile(s, c.zEssAr, 0.055, 0.12, 2.95, xC(c.zEssAr, 0.5), xR + t.pneu / 2 + 0.02, true);
    // Joue avant de l'aile arrière : relie l'aile à la caisse.
    // Triangles de suspension, amortisseur et supports d'aile.
    const xM = xR - t.pneu / 2 - 0.004;
    for (const [y0, y1] of [[0.20, 0.19], [0.36, 0.40]]) for (const dz of [-0.17, 0.15]) tube([new V3(s * (xC(c.zEssAv + dz, y0) - 0.01), y0, c.zEssAv + dz), new V3(s * xM, y1, c.zEssAv)], 0.010, M.LAQUE, NOIR, 1);
    tube([new V3(s * (xC(c.zEssAv, 0.42) - 0.01), 0.44, c.zEssAv + 0.02), new V3(s * (xM - 0.05), 0.21, c.zEssAv + 0.01)], 0.020, M.ALU, 0xc8a23a, 1);
    so.geo(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 10).rotateZ(Math.PI / 2), M.FONTE, 0x3a3c42, new THREE.Matrix4().makeTranslation(s * (xM + 0.01), m.r, c.zEssAv));
    for (const a of [1.05, 2.2]) tube([new V3(s * xM, m.r, c.zEssAv), new V3(s * (xM - 0.012), m.r + Math.sin(a) * m.r * 0.9, c.zEssAv - Math.cos(a) * m.r * 0.9), new V3(s * (xM + 0.03), m.r + Math.sin(a) * (m.r + 0.040), c.zEssAv - Math.cos(a) * (m.r + 0.040))], 0.008, M.LAQUE, NOIR, 6);
    // Phare rond sur barre, planté dans le nez.
    const zP = c.zEssAv - 0.02, yP = carene.haut(zP) + 0.035, xP = carene.demi(zP) + 0.085;
    tube([new V3(s * (carene.demi(zP) - 0.03), yP - 0.09, zP + 0.02), new V3(s * xP, yP - 0.05, zP + 0.02)], 0.011, M.LAQUE, NOIR, 1);
    so.geo(new THREE.SphereGeometry(0.078, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 1.15), M.CHROME, CHROME, new THREE.Matrix4().makeTranslation(s * xP, yP, zP));
    so.geo(new THREE.CylinderGeometry(0.081, 0.081, 0.018, 16).rotateX(Math.PI / 2), M.CHROME, CHROME, new THREE.Matrix4().makeTranslation(s * xP, yP, zP - 0.004));
    so.geo(new THREE.CircleGeometry(0.072, 16).rotateY(Math.PI), M.PHARE, 0xf4f6f8, new THREE.Matrix4().makeTranslation(s * xP, yP, zP - 0.0145));
  }
  // Arceau : un seul U derrière les sièges, contrefiché vers l'arrière.
  const zA = c.zFin + 0.03, wA = carene.demi(zA) * 0.80, y0 = pont(zA, wA) - 0.02, y1 = m.h + 0.03;
  tube([new V3(-wA, y0, zA), new V3(-wA * 0.99, y0 + (y1 - y0) * 0.55, zA), new V3(-wA * 0.80, y1 - 0.03, zA), new V3(-wA * 0.4, y1, zA), new V3(wA * 0.4, y1, zA), new V3(wA * 0.80, y1 - 0.03, zA), new V3(wA * 0.99, y0 + (y1 - y0) * 0.55, zA), new V3(wA, y0, zA)], 0.019, M.LAQUE, NOIR, 36);
  const zB = Math.min(c.zAr - 0.10, zA + 0.42);
  for (const s of [-1, 1]) tube([new V3(s * wA * 0.86, y1 - 0.055, zA), new V3(s * wA * 0.80, pont(zB, wA * 0.8) - 0.015, zB)], 0.014, M.LAQUE, NOIR, 1);
  // Collecteur et silencieux latéral droit, sous la porte.
  const yE = t.garde + 0.115, zE0 = c.zEssAv + m.r + 0.16, xE = (z: number) => carene.demi(z) + 0.05;
  tube([new V3(xC(zE0 - 0.06, 0.40), 0.42, zE0 - 0.06), new V3(xE(zE0) - 0.005, 0.38, zE0), new V3(xE(zE0 + 0.12), yE + 0.03, zE0 + 0.12), new V3(xE(zE0 + 0.26), yE, zE0 + 0.26)], 0.024, M.CHROME, CHROME, 12);
  tube([new V3(xE(zE0 + 0.24), yE, zE0 + 0.24), new V3(xE(zE0 + 0.9), yE, zE0 + 0.9)], 0.045, M.CHROME, CHROME, 1);
  tube([new V3(xE(zE0 + 0.88), yE, zE0 + 0.88), new V3(xE(zE0 + 1.06), yE, zE0 + 1.06)], 0.026, M.CHROME, CHROME, 1);
}

/** Accessoires posés sur la surface, des deux côtés : rétroviseurs, poignées, essuie-glaces, antenne, échappements, barres de toit. */
export function accessoires(ca: Caisse) {
  const { so, t, c, carene, m, couleur } = ca, p = new THREE.Vector3(), h = hacher(m.id), q = carene.p.q, seg = q >= 1 ? 14 : 8, W = m.l / 2;
  const portrait = portraitDe(m);
  const decouvert = t.corps === "cabriolet" || t.corps === "barquette", ancien = m.carrosserie === "classique" || ["bronco68", "heritage", "kitsune_240", "cantata"].includes(m.id);
  /** Lèvre ou spatule galbée posée sur le dessus (capot, malle) en suivant le galbe transversal. */
  const lameSurface = (z0: number, z1: number, hauteur: number, epais: number, chute: number, halfW: number, coul: number, mat: number, piece = 0) => {
    const nx = 12, T = (x: number, y: number, z: number, ny: number, nz: number) => S9(new THREE.Vector3(x, y, z), new THREE.Vector3(0, ny, nz));
    const base = (x: number) => { carene.surDessus(z0, Math.abs(x), p); return p.y; };
    for (let i = 0; i < nx; i++) {
      const xa = -halfW + (2 * halfW * i) / nx, xb = -halfW + (2 * halfW * (i + 1)) / nx;
      const ya = base(xa), yb = base(xb), yfA = ya + hauteur, yfB = yb + hauteur, yrA = yfA - chute, yrB = yfB - chute, brA = yrA - epais, brB = yrB - epais;
      so.facette(T(xa, yfA, z0, 1, 0), T(xb, yrB, z1, 1, 0), T(xb, yfB, z0, 1, 0), mat, coul, piece);
      so.facette(T(xa, yfA, z0, 1, 0), T(xa, yrA, z1, 1, 0), T(xb, yrB, z1, 1, 0), mat, coul, piece);
      so.facette(T(xa, yrA, z1, 0, 1), T(xb, brB, z1, 0, 1), T(xb, yrB, z1, 0, 1), mat, coul, piece);
      so.facette(T(xa, yrA, z1, 0, 1), T(xa, brA, z1, 0, 1), T(xb, brB, z1, 0, 1), mat, coul, piece);
      so.facette(T(xa, ya - 0.002, z0, -1, 0), T(xb, brB, z1, -1, 0), T(xb, yb - 0.002, z0, -1, 0), mat, coul, piece);
      so.facette(T(xa, ya - 0.002, z0, -1, 0), T(xa, brA, z1, -1, 0), T(xb, brB, z1, -1, 0), mat, coul, piece);
    }
  };
  /** Ouïe / écope noire posée à fleur sur le dessus (capot). */
  const ouieCapot = (xc: number, zc: number, hw: number, hl: number, mat: number, coul: number) => {
    let prev: number[][] | null = null;
    for (let i = 0; i <= 6; i++) {
      const u = i / 6, z = zc - hl + 2 * hl * u;
      const w = hw * Math.sqrt(Math.max(0.04, 1 - Math.pow(Math.abs(2 * u - 1), 5)));
      const a = carene.surDessus(z, xc - w, new THREE.Vector3()), b = carene.surDessus(z, xc + w, new THREE.Vector3());
      const A = [a.x, a.y + 0.006, a.z, 0, 1, 0, 0, 0, 0], B = [b.x, b.y + 0.006, b.z, 0, 1, 0, 0, 0, 0];
      if (prev) { so.facette(prev[0], A, B, mat, coul); so.facette(prev[0], B, prev[1], mat, coul); }
      prev = [A, B];
    }
  };
  /** Ouïes / extracteurs de capot posés à fleur, symétriques. */
  const ventCapot = (xc: number, zc: number, hw: number, hl: number, coul = NOIR, mat = M.PLASTIQUE) => {
    for (const sg of [-1, 1]) {
      const x = sg * xc; let prev: number[][] | null = null;
      for (let i = 0; i <= 6; i++) {
        const u = i / 6, z = zc - hl + 2 * hl * u, w = hw * Math.sqrt(Math.max(0.04, 1 - Math.pow(2 * u - 1, 6)));
        const a = carene.surDessus(z, Math.max(0, x - w), new THREE.Vector3()), b = carene.surDessus(z, Math.max(0, x + w), new THREE.Vector3());
        const A = [a.x, a.y + 0.006, a.z, 0, 1, 0, 0, 0, 0], B = [b.x, b.y + 0.006, b.z, 0, 1, 0, 0, 0, 0];
        if (prev) { so.facette(prev[0], A, B, mat, coul); so.facette(prev[0], B, prev[1], mat, coul); }
        prev = [A, B];
      }
    }
  };
  /** Prise d'air de capot en volume (écope), à fleur de capot, ouverture noire vers l'avant. */
  const scoopCapot = (zc: number, lg: number, w: number, H: number, coul: number) => {
    const z0 = zc - lg / 2, z1 = zc + lg / 2, nz = 6, nx = 8;
    const P3 = (x: number, y: number, z: number, nx3: number, ny: number, nz3: number) => S9(new THREE.Vector3(x, y, z), new THREE.Vector3(nx3, ny, nz3));
    const hz = (z: number) => { const t = (z - z0) / (z1 - z0); return t < 0.72 ? 1 - 0.10 * t : Math.max(0, (1 - t) / 0.28) * 0.928; };
    const hx = (x: number) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / w, 4)), 0.5);
    const base = (x: number, z: number) => carene.surDessus(z, Math.abs(x), p).y;
    const top = (x: number, z: number) => base(x, z) + H * hz(z) * hx(x);
    // Normale prise sur la forme : à la verticale partout, l'écope renvoyait un seul reflet et paraissait plate.
    const sur = (x: number, z: number) => { const e = 0.012, zm = Math.min(z1 - e, Math.max(z0 + e, z)), n = new THREE.Vector3(top(x - e, zm) - top(x + e, zm), 2 * e, top(x, zm - e) - top(x, zm + e)).normalize(); return P3(x, top(x, z), z, n.x, n.y, n.z); };
    for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) {
      const za = z0 + ((z1 - z0) * i) / nz, zb = z0 + ((z1 - z0) * (i + 1)) / nz;
      const xa = -w + (2 * w * j) / nx, xb = -w + (2 * w * (j + 1)) / nx;
      so.facette(sur(xa, za), sur(xb, zb), sur(xb, za), M.PEINTURE, coul);
      so.facette(sur(xa, za), sur(xa, zb), sur(xb, zb), M.PEINTURE, coul);
    }
    // Ouverture avant noire (plan z0).
    for (let j = 0; j < nx; j++) {
      const xa = -w * 0.92 + (2 * w * 0.92 * j) / nx, xb = -w * 0.92 + (2 * w * 0.92 * (j + 1)) / nx;
      const ya = base(xa, z0) + 0.004, yb = base(xb, z0) + 0.004, ta = Math.max(ya + 0.012, top(xa, z0) - 0.006), tb = Math.max(yb + 0.012, top(xb, z0) - 0.006);
      so.facette(P3(xa, ya, z0 - 0.002, 0, 0, -1), P3(xb, yb, z0 - 0.002, 0, 0, -1), P3(xb, tb, z0 - 0.002, 0, 0, -1), M.PLASTIQUE, NOIR);
      so.facette(P3(xa, ya, z0 - 0.002, 0, 0, -1), P3(xb, tb, z0 - 0.002, 0, 0, -1), P3(xa, ta, z0 - 0.002, 0, 0, -1), M.PLASTIQUE, NOIR);
    }
  };
  for (const s of portrait?.nu ? [] : [-1, 1]) {
    // Rétroviseur : pied, coquille galbée et miroir.
    if (t.corps !== "barquette") {
      const z = ca.zPorte + (portrait?.retro?.[1] ?? 0.13), y = carene.haut(z) + 0.035;
      carene.surFlanc(z, y - 0.05, p);
      const x = p.x - 0.015, coque = new THREE.SphereGeometry(1, seg, Math.max(6, seg - 4));
      const s16 = m.signature === "s16" || m.id === "s16";
      const grosRetro = ["facteur", "atelier", "baroudeur", "colosse"].includes(m.id) ? 1.32 : ["4x4", "mulet"].includes(m.id) ? 1.15 : portrait?.retro?.[0] ?? 1;
      const retroNoir = ["4x4", "mulet", "baroudeur", "colosse", "facteur", "atelier", "quadri", "avant_rs", "gti7", "gti7_m", "gti7_230", "gti7_230m", "gti7_245", "gti7_245m", "gti7_265", "gti7_265m", "gti7_290", "tarn7_gtd", "tarn7_gtdm", "tarn7_xsw", "tarn7_x", "tarn7_xa", "zephyr_r", "gti", "altair", "m4", "vipere", "rallye", "citadine", "libellule", "luciole"].includes(m.id) || Boolean(portrait?.retro);
      const fin = ["supercar", "corsaire", "tempete", "absolue", "nevada", "eclair_r2"].includes(m.id);
      so.geo(new THREE.BoxGeometry(0.062, 0.026, 0.05), M.LAQUE, NOIR, place(new THREE.Vector3(s * (x + 0.03), y - 0.01, z + 0.005), [0, 0, s * 0.15]), P.RETRO);
      so.geo(coque, ancien ? M.CHROME : M.PEINTURE, ancien ? CHROME : s16 || retroNoir || (h >>> 9) % 4 === 0 ? NOIR : couleur, place(new THREE.Vector3(s * (x + (s16 ? 0.095 : fin ? 0.10 : 0.11 * grosRetro)), y + 0.028, z - 0.004), [0, s * 0.22, 0], s16 ? [0.07, 0.048, 0.055] : fin ? [0.072, 0.046, 0.040] : [0.085 * grosRetro, 0.058 * grosRetro, 0.042 * grosRetro]), P.RETRO);
      so.geo(new THREE.CircleGeometry(1, seg), M.CHROME, 0x8fa0b0, place(new THREE.Vector3(s * (x + (fin ? 0.101 : 0.112 * grosRetro)), y + 0.028, z + (fin ? 0.040 : 0.044 * grosRetro)), [0, s * 0.14, 0], fin ? [0.060, 0.038, 1] : [0.072 * grosRetro, 0.046 * grosRetro, 1]), P.RETRO);
    }
    // Poignées : affleurantes sur les modernes, palettes chromées sur les anciennes.
    const poignee = (z: number) => {
      const y = carene.haut(z) - 0.085;
      carene.surFlanc(z, y, p);
      if (m.id === "s16") {
        // Cuvette ronde et palette bombée, peintes.
        so.geo(new THREE.SphereGeometry(1, 16, 10), M.PLASTIQUE, 0x24282e, place(new THREE.Vector3(s * (p.x - 0.003), y - 0.014, z), [0, 0, 0], [0.007, 0.030, 0.045]), P.PORTE);
        so.geo(new THREE.SphereGeometry(1, 16, 10), M.PEINTURE, couleur, place(new THREE.Vector3(s * (p.x + 0.006), y + 0.002, z), [0, 0, 0], [0.013, 0.017, 0.056]), P.PORTE);
        return;
      }
      so.geo(new THREE.BoxGeometry(0.012, ancien ? 0.02 : 0.028, ancien ? 0.11 : 0.17), ancien ? M.CHROME : M.PEINTURE, ancien ? CHROME : couleur, place(new THREE.Vector3(s * (p.x + (ancien ? 0.012 : 0.004)), y, z)), P.PORTE);
      if (!ancien) so.geo(new THREE.BoxGeometry(0.004, 0.05, 0.2), M.PLASTIQUE, NOIR, place(new THREE.Vector3(s * (p.x - 0.0005), y, z)), P.PORTE);
    };
    if (t.corps !== "barquette" && !portrait?.sansPoignee) { poignee(ca.zMontant - 0.16); if (t.portes === 4 && portrait?.sansPoignee !== "arriere") poignee(ca.zPorteAr - 0.2); }
    // Ouïes / écopes latérales d'aile avant sur les coupés et GT.
    if (portrait?.pieces) { /* ouïes dessinées par le portrait */
    } else if (m.id === "sterling") {
      // Lame latérale chromée signature derrière le passage de roue avant.
      const z0 = c.zEssAv + c.arche + 0.045, z1 = z0 + 0.30, yc = t.caractAv + 0.085;
      const gS2 = (z: number, y: number, d: number) => { carene.surFlanc(z, y, p); return S9(new THREE.Vector3(s * (p.x + d), y, z), new THREE.Vector3(s, 0, 0)); };
      for (const zz of [[z0, (z0 + z1) / 2], [(z0 + z1) / 2, z1]]) {
        const za = zz[0], zb = zz[1];
        so.facette(gS2(za, yc - 0.012, 0.010), gS2(zb, yc - 0.012, 0.010), gS2(zb, yc + 0.012, 0.010), M.CHROME, 0x9aa2ac);
        so.facette(gS2(za, yc - 0.012, 0.010), gS2(zb, yc + 0.012, 0.010), gS2(za, yc + 0.012, 0.010), M.CHROME, 0x9aa2ac);
      }
    } else if (m.id === "godai" || m.id === "gransport" || m.id === "gt3rs") {
      const gt3 = m.id === "gt3rs";
      const z0 = gt3 ? c.zEssAr - c.arche - 0.155 : c.zEssAv + c.arche + 0.035, z1 = z0 + (gt3 ? 0.115 : 0.075);
      const yc = gt3 ? t.caractAr + 0.055 : t.caractAv + (m.id === "godai" ? 0.10 : 0.075), hh = gt3 ? 0.080 : m.id === "godai" ? 0.065 : 0.045;
      const gF = (z: number, y: number, d: number) => { carene.surFlanc(z, y, p); return S9(new THREE.Vector3(s * (p.x + d), y, z), new THREE.Vector3(s, 0, 0)); };
      for (const zz of [[z0, (z0 + z1) / 2], [(z0 + z1) / 2, z1]]) {
        const za = zz[0], zb = zz[1];
        so.facette(gF(za, yc - hh, 0.007), gF(zb, yc - hh, 0.007), gF(zb, yc + hh, 0.007), M.LAQUE, NOIR);
        so.facette(gF(za, yc - hh, 0.007), gF(zb, yc + hh, 0.007), gF(za, yc + hh, 0.007), M.LAQUE, NOIR);
      }
    } else if (["m4", "coupe", "onyx", "kitsune"].includes(m.id)) {
      const gr86 = m.id === "coupe" || m.id === "onyx";
      const z0 = c.zEssAv + c.arche + (m.id === "m4" ? 0.025 : 0.040), z1 = z0 + (m.id === "m4" ? 0.085 : 0.11);
      const yc = t.caractAv + (m.id === "m4" ? 0.045 : 0.065), hh = m.id === "m4" ? 0.048 : 0.030;
      const gF = (z: number, y: number, d: number) => { carene.surFlanc(z, y, p); return S9(new THREE.Vector3(s * (p.x + d), y, z), new THREE.Vector3(s, 0, 0)); };
      const coulF = m.id === "m4" ? NOIR : gr86 ? 0x14161a : 0x1c1f26;
      // Deux bandes pour épouser la courbure du flanc.
      for (const zz of [[z0, (z0 + z1) / 2], [(z0 + z1) / 2, z1]]) {
        const za = zz[0], zb = zz[1];
        so.facette(gF(za, yc - hh, 0.007), gF(zb, yc - hh, 0.007), gF(zb, yc + hh, 0.007), M.LAQUE, coulF);
        so.facette(gF(za, yc - hh, 0.007), gF(zb, yc + hh, 0.007), gF(za, yc + hh, 0.007), M.LAQUE, coulF);
      }
      if (m.id === "m4") {
        const yl = yc;
        so.facette(gF(z0 + 0.012, yl - hh * 0.55, 0.012), gF(z1 - 0.012, yl - hh * 0.55, 0.012), gF(z1 - 0.012, yl + hh * 0.55, 0.012), M.CHROME, 0x8a919b);
        so.facette(gF(z0 + 0.012, yl - hh * 0.55, 0.012), gF(z1 - 0.012, yl + hh * 0.55, 0.012), gF(z0 + 0.012, yl + hh * 0.55, 0.012), M.CHROME, 0x8a919b);
      }
    }
    // Griffe 16S : répétiteur rond, trappe à essence ronde en alu à droite.
    if (m.signature === "s16" || m.id === "s16") {
      const e = 0.02, q0 = new THREE.Vector3(), q1 = new THREE.Vector3(), q2 = new THREE.Vector3(), q3 = new THREE.Vector3();
      // Décalage le long de la vraie normale : dans le coin, la tôle fuit vite.
      const gS = (z: number, y: number, d: number) => {
        carene.surFlanc(z, y, p); carene.surFlanc(z - e, y, q0); carene.surFlanc(z + e, y, q1); carene.surFlanc(z, y - e, q2); carene.surFlanc(z, y + e, q3);
        const nz = -(q1.x - q0.x) / (2 * e), ny = -(q3.x - q2.x) / (2 * e), l = Math.hypot(1, nz, ny);
        return S9(new THREE.Vector3(s * (p.x + d / l), y + (d * ny) / l, z + (d * nz) / l), new THREE.Vector3(s / l, ny / l, nz / l));
      };
      const bande = (z0: number, z1: number, bas: (u: number) => number, haut: (u: number) => number, dep: number, mat: number, coul: number, n = 12) => {
        for (let i = 0; i < n; i++) {
          const u0 = i / n, u1 = (i + 1) / n, za = z0 + (z1 - z0) * u0, zb = z0 + (z1 - z0) * u1;
          const A = gS(za, bas(u0), dep), B = gS(zb, bas(u1), dep), C = gS(zb, haut(u1), dep), D = gS(za, haut(u0), dep);
          if (s * (zb - za) < 0) { so.facette(A, B, C, mat, coul); so.facette(A, C, D, mat, coul); } else { so.facette(A, C, B, mat, coul); so.facette(A, D, C, mat, coul); }
        }
      };
      const zRep = c.zAv + 1.0, yRep = 0.63; carene.surFlanc(zRep, yRep, p);
      so.geo(new THREE.SphereGeometry(1, 12, 8), M.CLIGNO, 0, place(new THREE.Vector3(s * (p.x + 0.001), yRep, zRep), [0, 0, 0], [0.008, 0.017, 0.022]));
      if (s > 0) {
        const zT = c.zAv + 3.13, yT = 0.898, n = 24;
        for (const [r0, r1, dep, coul] of [[0, 0.046, 0.007, 0xb9c0c8], [0.046, 0.060, 0.010, 0xd9dee4]] as const) for (let i = 0; i < n; i++) {
          const q = (r: number, a: number) => gS(zT - Math.cos(a) * r, yT + Math.sin(a) * r, dep), a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
          so.facette(q(r0, a), q(r1, a), q(r1, b), M.ALU, coul); if (r0 > 0) so.facette(q(r0, a), q(r1, b), q(r0, b), M.ALU, coul);
        }
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; carene.surFlanc(zT - Math.cos(a) * 0.034, yT + Math.sin(a) * 0.034, p); so.geo(new THREE.CylinderGeometry(0.0045, 0.0045, 0.004, 6), M.PLASTIQUE, NOIR, place(new THREE.Vector3(p.x + 0.008, p.y, p.z), [0, 0, Math.PI / 2])); }
      }
    }
    // Répétiteur de clignotant ovale discret sur l'aile avant des modernes.
    if (!portrait?.pieces && ["swift", "gti", "gti7", "gti7_m", "gti7_230", "gti7_230m", "gti7_245", "gti7_245m", "gti7_265", "gti7_265m", "gti7_290", "tarn7_gtd", "tarn7_gtdm", "tarn7_xsw", "tarn7_x", "tarn7_xa", "altair", "zephyr_r", "luciole", "citadine", "colibri", "libellule"].includes(m.id)) {
      const zRep = c.zEssAv + c.arche + 0.065, yRep = t.garde + 0.36;
      carene.surFlanc(zRep, Math.min(yRep, carene.haut(zRep) - 0.06), p);
      so.geo(new THREE.CircleGeometry(1, 10), M.CLIGNO, 0, place(new THREE.Vector3(s * (p.x + 0.006), Math.min(yRep, carene.haut(zRep) - 0.06), zRep), [0, s * Math.PI / 2, 0], [0.028, 0.013, 1]));
    }
    // Barres de toit.
    if ((m.carrosserie === "break" || m.carrosserie === "suv" || m.carrosserie === "4x4" || m.carrosserie === "monospace") && q >= 1 && m.id !== "fjord" && m.id !== "urus" && m.id !== "puce" && m.id !== "eclair_y" && m.id !== "foudre_x") {
      const zR0 = Math.max(c.zHaut + 0.16, c.zSommet), zR1 = c.zFin - 0.14, pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 8; i++) { const z = zR0 + ((zR1 - zR0) * i) / 8, x = carene.vitre(z, carene.rive(z)) - 0.050; carene.surDessus(z, x, p); pts.push(new THREE.Vector3(s * x, p.y + (i === 0 || i === 8 ? 0.002 : 0.014), z)); }
      so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.011, 6), M.ALU, m.carrosserie === "4x4" || m.id === "avant_rs" ? NOIR : 0xc8ccd2);
    }
    // Marchepieds noirs des 4×4 et pick-ups.
    if (["4x4", "mulet", "baroudeur", "colosse"].includes(m.id)) {
      const z0 = c.zEssAv + c.arche * 0.70, z1 = c.zEssAr - c.arche * 0.55;
      const xS = carene.flanc((z0 + z1) / 2, t.garde + 0.09) + 0.030;
      so.geo(new THREE.BoxGeometry(0.11, 0.042, z1 - z0), M.PLASTIQUE, 0x17181c, place(new THREE.Vector3(s * (xS + 0.01), t.garde + 0.055, (z0 + z1) / 2)));
      for (const zP of [z0 + 0.25, (z0 + z1) / 2, z1 - 0.25]) {
        carene.surFlanc(zP, t.garde + 0.12, p);
        so.geo(new THREE.BoxGeometry(0.07, 0.08, 0.06), M.PLASTIQUE, 0x101114, place(new THREE.Vector3(s * (p.x + 0.005), t.garde + 0.09, zP)));
      }
    }
    // Échappements selon l'identité du modèle.
    if (!m.electrique && !portrait?.pieces) {
      const bouche = (v: THREE.Vector3, r: number) => { (ca.bouches ??= []).push(new Bouche(v.x, v.y, v.z, r)); return v; }, ech = t.echappement, yE = t.garde + t.releveAr + 0.07;
      if (ech === "lateral") { /* dessiné par equiperBarquette */
      } else if (ech === "triple") {
        if (s > 0) for (const [dx, r] of [[-0.085, 0.03], [0, 0.024], [0.085, 0.03]] as const) {
          carene.surFace(1, Math.abs(dx), yE, p);
          so.geo(new THREE.CylinderGeometry(r, r, 0.11, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(dx, yE, p.z - 0.015)));
          so.geo(new THREE.CircleGeometry(r - 0.002, seg), M.PLASTIQUE, 0x050506, place(bouche(new THREE.Vector3(dx, yE, p.z + 0.03), r - 0.002)));
        }
      } else if (ech === "central") {
        if (m.id === "tempete") {
          // Aventador SVJ : sortie centrale unique, large et haute dans le bouclier.
          if (s > 0) {
            carene.surFace(1, 0, yE + 0.035, p);
            so.geo(new THREE.BoxGeometry(0.21, 0.14, 0.07), M.PLASTIQUE, NOIR, place(new THREE.Vector3(0, yE + 0.035, p.z - 0.03)));
            so.geo(new THREE.CylinderGeometry(0.054, 0.054, 0.13, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(0, yE + 0.035, p.z - 0.012)));
            so.geo(new THREE.CircleGeometry(0.050, seg), M.PLASTIQUE, 0x050506, place(bouche(new THREE.Vector3(0, yE + 0.035, p.z + 0.036), 0.050)));
            so.geo(new THREE.CylinderGeometry(0.026, 0.026, 0.135, seg, 1, true).rotateX(Math.PI / 2), M.PLASTIQUE, 0x26282e, place(new THREE.Vector3(0, yE + 0.035, p.z - 0.010)));
          }
        } else if (m.id === "absolue") {
          // Chiron : double sortie centrale large, entourée d'un masque carbone.
          if (s > 0) {
            carene.surFace(1, 0, yE + 0.02, p);
            so.geo(new THREE.BoxGeometry(0.34, 0.15, 0.07), M.PLASTIQUE, NOIR, place(new THREE.Vector3(0, yE + 0.02, p.z - 0.03)));
          }
          carene.surFace(1, 0.075, yE + 0.02, p);
          so.geo(new THREE.CylinderGeometry(0.046, 0.046, 0.12, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(s * 0.075, yE + 0.02, p.z - 0.015)));
          so.geo(new THREE.CircleGeometry(0.043, seg), M.PLASTIQUE, 0x050506, place(bouche(new THREE.Vector3(s * 0.075, yE + 0.02, p.z + 0.032), 0.043)));
        } else if (m.id === "stingray") {
          // C8 Z06 : 4 sorties centrales rapprochées dans un entourage noir.
          if (s > 0) {
            carene.surFace(1, 0, yE, p);
            so.geo(new THREE.BoxGeometry(0.38, 0.095, 0.06), M.PLASTIQUE, NOIR, place(new THREE.Vector3(0, yE, p.z - 0.025)));
            for (const dx of [-0.125, -0.042, 0.042, 0.125]) {
              carene.surFace(1, Math.abs(dx), yE, p);
              so.geo(new THREE.CylinderGeometry(0.029, 0.029, 0.11, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(dx, yE, p.z - 0.012)));
              so.geo(new THREE.CircleGeometry(0.027, seg), M.PLASTIQUE, 0x050506, place(bouche(new THREE.Vector3(dx, yE, p.z + 0.032), 0.027)));
            }
          }
        } else {
          carene.surFace(1, 0.065, yE, p);
          so.geo(new THREE.CylinderGeometry(0.034, 0.034, 0.11, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(s * 0.065, yE, p.z - 0.015)));
          so.geo(new THREE.CircleGeometry(0.032, seg), M.PLASTIQUE, 0x050506, place(bouche(new THREE.Vector3(s * 0.065, yE, p.z + 0.03), 0.032)));
        }
      } else if (ech === "quad") {
        for (const dx of [0, 0.085]) {
          const xE = (m.l / 2) * 0.48 + dx;
          carene.surFace(1, xE, yE, p);
          so.geo(new THREE.CylinderGeometry(0.032, 0.032, 0.11, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(s * xE, yE, p.z - 0.018)));
          so.geo(new THREE.CircleGeometry(0.029, seg), M.PLASTIQUE, 0x050506, place(bouche(new THREE.Vector3(s * xE, yE, p.z + 0.025), 0.029)));
        }
      } else if (ech === "ovale") {
        const xE = (m.l / 2) * 0.50;
        carene.surFace(1, xE, yE, p);
        so.geo(new THREE.CylinderGeometry(0.052, 0.052, 0.12, 20, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(s * xE, yE, p.z - 0.018), [0, 0, 0], [1.5, 0.95, 1]));
        so.geo(new THREE.CircleGeometry(0.048, 20), M.PLASTIQUE, 0x050506, place(bouche(new THREE.Vector3(s * xE, yE, p.z + 0.025), 0.048), [0, 0, 0], [1.5, 0.95, 1]));
      } else if (ech === "double" || s > 0) {
        const cor = m.id === "corsaire", sup = m.id === "supercar";
        const xE = (m.l / 2) * (ech === "double" ? (cor ? 0.56 : 0.50) : 0.52);
        const rE = cor ? 0.042 : sup ? 0.040 : 0.034, yP = cor ? yE + 0.025 : yE;
        carene.surFace(1, xE, yP, p);
        so.geo(new THREE.CylinderGeometry(rE, rE, 0.11, seg, 1, true).rotateX(Math.PI / 2), M.CHROME, CHROME, place(new THREE.Vector3(s * xE, yP, p.z - 0.018)));
        so.geo(new THREE.CircleGeometry(rE - 0.002, seg), M.PLASTIQUE, 0x050506, place(bouche(new THREE.Vector3(s * xE, yP, p.z + 0.025), rE - 0.002)));
      }
    }
    // Écopes latérales effilées des moteurs centraux (+ wishbone Z06 sur stingray, + C-line chromée Chiron sur absolue).
    if ((!portrait?.pieces || m.id === "absolue") && ["supercar", "corsaire", "tempete", "stingray", "absolue", "nevada", "endurance"].includes(m.id)) {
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
        const zArch = c.zEssAr - c.arche;
        // Écope effilée commune : bord avant incliné (avancé en bas, reculé en haut) et ailettes intérieures.
        const scoop = (zFb: number, zFt: number, zB: number, yb0: number, yb1: number, fins: { f: number; mat: number; coul: number }[], n = 5) => {
          const zF = (u: number) => zFb + (zFt - zFb) * u, zR = (u: number) => zB - 0.018 * Math.sin(u * Math.PI);
          for (let i = 0; i < n; i++) {
            const u0 = i / n, u1 = (i + 1) / n, ya = yb0 + (yb1 - yb0) * u0, yb = yb0 + (yb1 - yb0) * u1;
            so.facette(gE(zF(u0), ya, 0.006), gE(zR(u0), ya, 0.006), gE(zR(u1), yb, 0.006), M.PLASTIQUE, NOIR);
            so.facette(gE(zF(u0), ya, 0.006), gE(zR(u1), yb, 0.006), gE(zF(u1), yb, 0.006), M.PLASTIQUE, NOIR);
          }
          for (const fi of fins) {
            const ym = yb0 + (yb1 - yb0) * fi.f;
            so.facette(gE(zF(fi.f) + 0.022, ym - 0.012, 0.014), gE(zR(fi.f) - 0.020, ym - 0.012, 0.014), gE(zR(fi.f) - 0.020, ym + 0.012, 0.014), fi.mat, fi.coul);
            so.facette(gE(zF(fi.f) + 0.022, ym - 0.012, 0.014), gE(zR(fi.f) - 0.020, ym + 0.012, 0.014), gE(zF(fi.f) + 0.022, ym + 0.012, 0.014), fi.mat, fi.coul);
          }
        };
        if (m.id === "supercar") {
          scoop(zArch - 0.56, zArch - 0.34, zArch - 0.06, t.garde + 0.18, t.ceintAr - 0.20, [{ f: 0.52, mat: M.PEINTURE, coul: couleur }, { f: 0.24, mat: M.LAQUE, coul: NOIR }]);
        } else if (m.id === "corsaire") {
          scoop(zArch - 0.46, zArch - 0.30, zArch - 0.055, t.garde + 0.17, t.ceintAr - 0.21, [{ f: 0.50, mat: M.PEINTURE, coul: couleur }]);
        } else if (m.id === "tempete") {
          scoop(zArch - 0.58, zArch - 0.38, zArch - 0.06, t.garde + 0.17, t.ceintAr - 0.18, [{ f: 0.62, mat: M.PEINTURE, coul: couleur }, { f: 0.34, mat: M.LAQUE, coul: NOIR }]);
        } else if (m.id === "absolue" && !portrait?.pieces) {
          // Chiron : écope en C épousant la C-line, séparée par une large lame couleur carrosserie.
          scoop(zArch - 0.50, zArch - 0.30, zArch - 0.07, t.garde + 0.17, t.ceintAr - 0.20, [{ f: 0.54, mat: M.PEINTURE, coul: couleur }, { f: 0.26, mat: M.LAQUE, coul: NOIR }]);
        } else if (m.id === "endurance") {
          // Prise d'air verticale dans l'aile arrière élargie, à deux lames : la signature des Turbo.
          scoop(zArch - 0.15, zArch - 0.11, zArch - 0.02, t.caractAr - 0.07, t.caractAr + 0.13, [{ f: 0.36, mat: M.PEINTURE, coul: couleur }, { f: 0.68, mat: M.PEINTURE, coul: couleur }]);
        } else if (m.id === "nevada") {
          // Nevera : canal bas discret et ouïe verticale fine devant l'arche arrière.
          scoop(zArch - 0.40, zArch - 0.34, zArch - 0.075, t.garde + 0.13, t.garde + 0.27, [{ f: 0.5, mat: M.LAQUE, coul: 0x1a1d24 }]);
          const zG = zArch - 0.075;
          scoop(zG - 0.075, zG - 0.050, zG, t.garde + 0.30, t.ceintAr - 0.22, [{ f: 0.5, mat: M.PEINTURE, coul: couleur }], 4);
        }
      }
      if (m.id === "absolue") {
        // C-line chromée de la Chiron : grand C ouvert vers l'avant qui encadre la vitre et la porte.
        const ptC = (z: number, y: number) => {
          const yc = Math.min(y, carene.rive(z) - 0.014);
          if (yc > carene.haut(z)) return new THREE.Vector3(s * (carene.vitre(z, yc) + 0.008), yc, z);
          return new THREE.Vector3(s * (carene.flanc(z, yc) + 0.010), yc, z);
        };
        // Arc rond derrière la porte (même ellipse que le portrait), puis le long de la gouttière jusqu'au pied du pare-brise.
        const pts: THREE.Vector3[] = [ptC(c.zAv + 1.62, 0.172), ptC(c.zAv + 2.10, 0.164)];
        for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * 2.35; pts.push(ptC(c.zAv + 2.55 + 0.67 * Math.cos(a), 0.62 + (a < 0 ? 0.46 : 0.50) * Math.sin(a))); }
        for (const d of [2.72, 2.35, 2.05]) pts.push(ptC(c.zAv + d, carene.rive(c.zAv + d) - 0.014));
        pts.push(ptC(c.zBaie + 0.26, carene.haut(c.zBaie + 0.26) + 0.02));
        so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.013, 4), M.CHROME, CHROME);
      }
    }
  }
  // 206 S16 : deux petites ouïes d'aération noires sur le capot côté conducteur, et essuie-glace de lunette arrière.
  if (m.signature === "s16" || m.id === "s16") {
    if (!decouvert) {
      const ouie = (xc: number, zc: number, hw: number, hl: number) => {
        let prev: number[][] | null = null;
        for (let i = 0; i <= 6; i++) {
          const u = i / 6, z = zc - hl + 2 * hl * u;
          const w = hw * Math.sqrt(Math.max(0.04, 1 - Math.pow(2 * u - 1, 6)));
          const a = carene.surDessus(z, xc - w, new THREE.Vector3()), b = carene.surDessus(z, xc + w, new THREE.Vector3());
          const A = [a.x, a.y + 0.006, a.z, 0, 1, 0, 0, 0, 0], B = [b.x, b.y + 0.006, b.z, 0, 1, 0, 0, 0, 0];
          if (prev) { so.facette(prev[0], A, B, M.PLASTIQUE, NOIR); so.facette(prev[0], B, prev[1], M.PLASTIQUE, NOIR); }
          prev = [A, B];
        }
      };
      ouie(0.255, c.zBaie - 0.19, 0.038, 0.105);
      ouie(0.345, c.zBaie - 0.19, 0.038, 0.105);
      // 206 S16 : essuie-glace de lunette au repos, pivot en bas à droite et lame couchée le long du bord inférieur.
      const zPivR = c.zPied - 0.105, xPivR = -0.17;
      carene.surDessus(zPivR, Math.abs(xPivR), p);
      so.geo(new THREE.CylinderGeometry(0.024, 0.028, 0.016, 10), M.PLASTIQUE, NOIR, place(new THREE.Vector3(xPivR, p.y + 0.010, zPivR), [0.68, 0, 0]));
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 8, x = xPivR + 0.42 * u, z = zPivR - 0.012 * Math.sin(Math.PI * u);
        carene.surDessus(z, Math.abs(x), p);
        pts.push(new THREE.Vector3(x, p.y + 0.030, z));
      }
      so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.0065, 5), M.PLASTIQUE, NOIR);
    }
  }
  // --- Détails de carrosserie propres à certains modèles.
  if (m.id === "bronco68" && !portrait?.nu) {
    // Écope latérale creusée sur le quartier arrière, ouverte vers l'avant, et becquet-spatule sur la malle.
    for (const s of [-1, 1]) {
      const z0 = c.zEssAr - c.arche - 0.36, z1 = c.zEssAr - c.arche - 0.08, yc = t.ceintAr - 0.13;
      const gS = (z: number, y: number, d: number) => { carene.surFlanc(z, y, p); return S9(new THREE.Vector3(s * (p.x + d), y, z), new THREE.Vector3(s, 0, 0)); };
      let prev: number[][] | null = null;
      for (let i = 0; i <= 6; i++) {
        const u = i / 6, z = z0 + (z1 - z0) * u, hh = 0.048 * Math.pow(u, 0.55) + 0.005, y = yc + 0.02 * u;
        const top = gS(z, y + hh, 0.006), bot = gS(z, y - hh, 0.006);
        if (prev) { so.facette(prev[0], top, bot, M.PLASTIQUE, NOIR); so.facette(prev[0], bot, prev[1], M.PLASTIQUE, NOIR); }
        prev = [top, bot];
      }
      // Lèvre couleur caisse soulignant le bord supérieur de l'écope.
      let prevL: number[][] | null = null;
      for (let i = 0; i <= 6; i++) {
        const u = i / 6, z = z0 + (z1 - z0) * u, hh = 0.048 * Math.pow(u, 0.55) + 0.006, y = yc + 0.02 * u + hh;
        const top = gS(z, y + 0.014, 0.010), bot = gS(z, y, 0.010);
        if (prevL) { so.facette(prevL[0], top, bot, M.PEINTURE, couleur); so.facette(prevL[0], bot, prevL[1], M.PEINTURE, couleur); }
        prevL = [top, bot];
      }
    }
    lameSurface(c.zAr - 0.42, c.zAr - 0.27, 0.036, 0.022, 0.014, carene.demi(c.zAr - 0.42) * 0.76, couleur, M.PEINTURE, P.COFFRE);
  }
  if (m.id === "berlinette" && !portrait?.pieces) {
    // Grilles d'aération noires sur le capot moteur arrière.
    const T = (x: number, y: number, z: number) => [x, y, z, 0, 1, 0, 0, 0, 0];
    for (let i = 0; i < 5; i++) {
      const z = c.zPied + 0.045 + i * 0.040, hw = Math.min(0.23, carene.demi(z) * 0.58), A: number[][] = [], B: number[][] = [];
      for (let j = 0; j <= 4; j++) { const x = -hw + (2 * hw * j) / 4; carene.surDessus(z, Math.abs(x), p); A.push(T(x, p.y + 0.005, z)); }
      for (let j = 0; j <= 4; j++) { const x = -hw + (2 * hw * j) / 4; carene.surDessus(z + 0.020, Math.abs(x), p); B.push(T(x, p.y + 0.005, z + 0.020)); }
      for (let j = 0; j < 4; j++) { so.facette(A[j], B[j + 1], B[j], M.PLASTIQUE, NOIR); so.facette(A[j], A[j + 1], B[j + 1], M.PLASTIQUE, NOIR); }
    }
  }
  if (m.id === "groupeb" && !portrait?.pieces) {
    // Ouïes d'aération noires sur le capot et fentes verticales derrière les ailes avant.
    for (const sx of [-1, 1]) {
      ouieCapot(sx * 0.30, c.zBaie - 0.34, 0.055, 0.12, M.PLASTIQUE, NOIR);
      ouieCapot(sx * 0.30, c.zBaie - 0.52, 0.055, 0.12, M.PLASTIQUE, NOIR);
    }
    for (const s of [-1, 1]) {
      const gS = (z: number, y: number, d: number) => { carene.surFlanc(z, y, p); return S9(new THREE.Vector3(s * (p.x + d), y, z), new THREE.Vector3(s, 0, 0)); };
      for (let i = 0; i < 4; i++) {
        const z0 = c.zEssAv + c.arche + 0.06 + i * 0.045, y0 = t.garde + 0.30, y1 = t.ceintAv - 0.07;
        const A = gS(z0, y0, 0.007), B = gS(z0 + 0.022, y0, 0.007), C = gS(z0 + 0.022, y1, 0.007), D = gS(z0, y1, 0.007);
        so.facette(A, B, C, M.PLASTIQUE, NOIR); so.facette(A, C, D, M.PLASTIQUE, NOIR);
      }
    }
  }
  if (m.id === "zephyr_r" && !portrait) ouieCapot(0, c.zBaie - 0.40, 0.135, 0.15, M.PLASTIQUE, 0x14161a);
  if (decouvert) equiperDecouvert(ca);
  // Prise d'air de capot : grosse écope STI, écope Hellcat ou écope effilée générique (rallye, groupe B, Hellcat).
  if (t.priseCapot && !portrait?.nu) {
    if (m.id === "rallye") scoopCapot(c.zAv + (c.zBaie - c.zAv) * 0.46, 0.64, 0.31, 0.078, couleur);
    else if (m.id === "vipere") scoopCapot(c.zAv + (c.zBaie - c.zAv) * 0.50, 0.56, 0.33, 0.050, couleur);
    else {
      const zP = c.zAv + (c.zBaie - c.zAv) * 0.56; carene.surDessus(zP, 0, p);
      const ecope = new THREE.CylinderGeometry(0.16, 0.24, 0.42, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2).scale(1.15, 0.22, 1);
      so.geo(ecope, M.PEINTURE, couleur, place(new THREE.Vector3(0, p.y + 0.012, zP), [0.05, 0, 0]));
      so.geo(new THREE.BoxGeometry(0.28, 0.028, 0.04), M.PLASTIQUE, NOIR, place(new THREE.Vector3(0, p.y + 0.026, zP - 0.19)));
    }
  }
  // Roue de secours sur la porte arrière (4×4, mulet), encastrée au ras du hayon.
  if (t.roueSecours && !portrait?.nu) {
    const yR = (t.garde + t.releveAr + t.queue) * 0.54;
    carene.surFace(1, 0, yR, p);
    so.geo(new THREE.CylinderGeometry(m.r * 0.9, m.r * 0.9, 0.15, Math.max(12, seg)).rotateX(Math.PI / 2), M.GOMME, 0x151518, place(new THREE.Vector3(0, yR, p.z + 0.005)));
    so.geo(new THREE.CylinderGeometry(m.r * 0.54, m.r * 0.54, 0.16, Math.max(10, seg)).rotateX(Math.PI / 2), M.LAQUE, NOIR, place(new THREE.Vector3(0, yR, p.z + 0.005)));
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
  // Extracteurs / ouïes de capot par modèle.
  if (portrait?.nu) { /* dessinées par le portrait */ }
  else if (m.id === "muscle_v8") { ventCapot(0.34, c.zBaie - 0.30, 0.055, 0.150); ventCapot(0.50, c.zBaie - 0.30, 0.040, 0.120); }
  else if (m.id === "gransport" && !portrait?.pieces) { ventCapot(0.17, c.zBaie - 0.16, 0.038, 0.105, NOIR); ventCapot(0.28, c.zBaie - 0.16, 0.030, 0.100, NOIR); }
  else if (m.id === "godai" && !portrait?.visage) { ventCapot(0.22, c.zBaie - 0.26, 0.045, 0.115, NOIR); }
  else if (m.id === "gt3rs" && !portrait?.visage) {
    // Ailettes noires sur le sommet des ailes avant (992 GT3 RS) et grilles de capot moteur.
    ventCapot(W * 0.64, c.zEssAv - 0.02, 0.032, 0.115, NOIR);
    ventCapot(W * 0.74, c.zEssAv + 0.03, 0.026, 0.090, NOIR);
    ventCapot(0.19, c.zPied + 0.24, 0.050, 0.090, NOIR);
  }
  /** Dérive d'extrémité : petite plaque effilée vers l'avant, au ras de la lame (jamais un panneau vertical). */
  const derive = (x: number, y: number, z: number, corde: number, ht: number, mat: number, coul: number) => {
    const f = new THREE.Shape([[-corde * 0.5, -ht * 0.35], [-corde * 0.42, ht * 0.2], [corde * 0.34, ht * 0.65], [corde * 0.5, ht * 0.6], [corde * 0.5, -ht * 0.35]].map(([a, b]) => new THREE.Vector2(a, b)));
    const g = new THREE.ExtrudeGeometry(f, { depth: 0.012, bevelEnabled: false }).translate(0, 0, -0.006).rotateY(-Math.PI / 2);
    so.geo(g, mat, coul, place(new THREE.Vector3(x, y, z)), P.AILERON);
  };
  // Antenne : aileron de requin sur les modernes (supprimée sur la Berlinette classique).
  if (m.id === "s16") {
    // Brin souple au bord arrière du pavillon.
    const z = c.zFin - 0.16; carene.surDessus(z, 0, p);
    so.geo(new THREE.CylinderGeometry(0.014, 0.022, 0.026, 10), M.PLASTIQUE, NOIR, place(new THREE.Vector3(0, p.y + 0.010, z), [0.5, 0, 0]));
    so.geo(new THREE.CylinderGeometry(0.0018, 0.004, 0.36, 6), M.PLASTIQUE, NOIR, place(new THREE.Vector3(0, p.y + 0.150, z + 0.115), [0.68, 0, 0]));
  } else if (!decouvert && t.corps !== "pickup" && m.id !== "berlinette" && !portrait?.nu && !portrait?.sansAntenne) {
    const z = c.zFin - 0.12; carene.surDessus(z, 0, p);
    if (ancien) so.geo(new THREE.CylinderGeometry(0.002, 0.003, 0.42, 5), M.CHROME, CHROME, place(new THREE.Vector3(0.3, p.y + 0.18, c.zHaut + 0.12), [0.45, 0, 0]));
    else so.geo(new THREE.ConeGeometry(0.03, 0.06, 8), M.LAQUE, m.id === "kitsune" || (h >>> 5) % 2 ? NOIR : couleur, place(new THREE.Vector3(0, p.y + 0.02, z), [-0.5, 0, 0], [0.6, 1, 2.2]));
  }
  /** Becquet de pavillon galbé suivant la courbure du toit (prolonge le toit au-dessus de la lunette, sans flotter). */
  const becquetPavillon = (z0: number, z1: number, hauteur: number, epais: number, chute: number, coul: number, mat: number, wFact = 1, piece = P.AILERON) => {
    const zRef = Math.min(c.zFin - 0.02, z0 + 0.02);
    carene.surDessus(zRef, 0, p);
    const wB = Math.max(0.25, carene.vitre(zRef, Math.min(carene.rive(zRef) - 0.005, p.y + 0.01)) * wFact);
    const nx = 14, T = (x: number, y: number, z: number, ny: number, nz: number) => S9(new THREE.Vector3(x, y, z), new THREE.Vector3(0, ny, nz));
    const y0 = (x: number) => { carene.surDessus(z0, Math.abs(x), p); return p.y; };
    for (let i = 0; i < nx; i++) {
      const xa = -wB + (2 * wB * i) / nx, xb = -wB + (2 * wB * (i + 1)) / nx;
      const ya = y0(xa), yb = y0(xb), yfA = ya + hauteur, yfB = yb + hauteur, yrA = yfA - chute, yrB = yfB - chute, brA = yrA - epais, brB = yrB - epais;
      so.facette(T(xa, yfA, z0, 1, 0), T(xb, yrB, z1, 1, 0), T(xb, yfB, z0, 1, 0), mat, coul, piece);
      so.facette(T(xa, yfA, z0, 1, 0), T(xa, yrA, z1, 1, 0), T(xb, yrB, z1, 1, 0), mat, coul, piece);
      so.facette(T(xa, yrA, z1, 0, 1), T(xb, brB, z1, 0, 1), T(xb, yrB, z1, 0, 1), mat, coul, piece);
      so.facette(T(xa, yrA, z1, 0, 1), T(xa, brA, z1, 0, 1), T(xb, brB, z1, 0, 1), mat, coul, piece);
      so.facette(T(xa, ya - 0.002, z0, -1, 0), T(xb, brB, z1, -1, 0), T(xb, yb - 0.002, z0, -1, 0), mat, coul, piece);
      so.facette(T(xa, ya - 0.002, z0, -1, 0), T(xa, brA, z1, -1, 0), T(xb, brB, z1, -1, 0), mat, coul, piece);
    }
  };
  // Lèvre / becquet de malle épousant le galbe du coffre, sans jour avec la tôle.
  const poseLip = (z0: number, z1: number, wFrac: number, rise: number, mat: number, coul: number) => {
    const wLip = carene.demi(z1) * wFrac, nL = 12;
    const P3 = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => S9(new THREE.Vector3(x, y, z), new THREE.Vector3(nx, ny, nz));
    const yD = (x: number, z: number) => carene.surDessus(z, Math.abs(x), p).y;
    for (let i = 0; i < nL; i++) {
      const xa = -wLip + (2 * wLip * i) / nL, xb = -wLip + (2 * wLip * (i + 1)) / nL;
      const ya0 = yD(xa, z0) + 0.004, yb0 = yD(xb, z0) + 0.004, ya1 = yD(xa, z1) + rise, yb1 = yD(xb, z1) + rise;
      so.facette(P3(xa, ya0, z0, 0, 1, 0), P3(xb, yb1, z1, 0, 1, 0), P3(xb, yb0, z0, 0, 1, 0), mat, coul, P.AILERON);
      so.facette(P3(xa, ya0, z0, 0, 1, 0), P3(xa, ya1, z1, 0, 1, 0), P3(xb, yb1, z1, 0, 1, 0), mat, coul, P.AILERON);
      const yaB = yD(xa, z1) + 0.002, ybB = yD(xb, z1) + 0.002;
      so.facette(P3(xa, ya1, z1, 0, 0, 1), P3(xb, ybB, z1, 0, 0, 1), P3(xb, yb1, z1, 0, 0, 1), mat, coul, P.AILERON);
      so.facette(P3(xa, ya1, z1, 0, 0, 1), P3(xa, yaB, z1, 0, 0, 1), P3(xb, ybB, z1, 0, 0, 1), mat, coul, P.AILERON);
    }
    for (const sg of [-1, 1]) {
      const xb = sg * wLip, nx = sg;
      so.facette(P3(xb, yD(xb, z0) + 0.004, z0, nx, 0, 0), P3(xb, yD(xb, z1) + rise, z1, nx, 0, 0), P3(xb, yD(xb, z1) + 0.002, z1, nx, 0, 0), mat, coul, P.AILERON);
      so.facette(P3(xb, yD(xb, z0) + 0.004, z0, nx, 0, 0), P3(xb, yD(xb, z1) + 0.002, z1, nx, 0, 0), P3(xb, yD(xb, z0) + 0.002, z0, nx, 0, 0), mat, coul, P.AILERON);
    }
  };
  // Becquet de toit des petites sportives, lèvre de coffre (Palomino, coupés), becquet bas (stingray) ou lèvre intégrée.
  // Portrait : becquet, échappement et ouïes propres au modèle, rien de générique.
  if (portrait?.pieces) { portrait.pieces(new Outils(ca, null)); return; }
  if (m.id === "corsaire" || m.id === "absolue") {
    // Lèvre arrière intégrée au capot moteur (F8 / Chiron), sans aileron rapporté.
    const zL = c.zAr - 0.115; carene.surDessus(zL, 0, p);
    const lg = carene.demi(zL) * 1.86, ep = m.id === "absolue" ? 0.030 : 0.042;
    const coulL = m.id === "absolue" ? 0x101827 : couleur;
    so.geo(new THREE.BoxGeometry(lg, ep, 0.15), M.LAQUE, coulL, place(new THREE.Vector3(0, p.y + ep * 0.45, zL + 0.01), [-0.12, 0, 0]), P.AILERON);
    so.geo(new THREE.BoxGeometry(lg * 0.96, 0.014, 0.06), M.PLASTIQUE, NOIR, place(new THREE.Vector3(0, p.y - 0.004, zL - 0.04), [-0.12, 0, 0]), P.AILERON);
  } else if (t.becquet && m.id === "stingray") {
    const z = c.zAr - 0.13; carene.surDessus(z, 0, p);
    const lg = carene.demi(z) * 1.55, haut = 0.06, y = p.y + haut;
    so.geo(new THREE.BoxGeometry(lg, 0.022, 0.15), M.LAQUE, NOIR, place(new THREE.Vector3(0, y, z + 0.02), [0.16, 0, 0]), P.AILERON);
    for (const s of [-1, 1]) {
      so.geo(new THREE.BoxGeometry(0.022, haut + 0.025, 0.08), M.LAQUE, NOIR, place(new THREE.Vector3(s * lg * 0.34, y - haut / 2, z + 0.01), [-0.1, 0, 0]), P.AILERON);
      derive(s * lg * 0.5, y, z + 0.02, 0.16, 0.035, M.LAQUE, NOIR);
    }
  } else if ((t.becquet && m.id === "muscle_v8") || m.id === "sterling") {
    poseLip(c.zPied - 0.055, c.zAr - 0.040, 0.80, m.id === "sterling" ? 0.052 : 0.040, M.PEINTURE, couleur);
  } else if (t.becquet && (m.signature === "s16" || m.id === "s16")) {
    // 206 S16 : becquet de toit galbé qui suit le pavillon et déborde légèrement sur la lunette.
    const z0 = c.zFin - 0.065, z1 = c.zFin + 0.085, zRef = c.zFin - 0.02;
    carene.surDessus(zRef, 0, p);
    const wB = carene.vitre(zRef, Math.min(carene.rive(zRef) - 0.005, p.y + 0.01));
    const nx = 14, epais = 0.024, haut = 0.010, chute = 0.020;
    const y0 = (x: number) => { carene.surDessus(z0, Math.abs(x), p); return p.y; };
    const P3 = (x: number, y: number, z: number, nx3: number, ny: number, nz: number) => S9(new THREE.Vector3(x, y, z), new THREE.Vector3(nx3, ny, nz));
    for (let i = 0; i < nx; i++) {
      const xa = -wB + (2 * wB * i) / nx, xb = -wB + (2 * wB * (i + 1)) / nx;
      const yfA = y0(xa) + haut, yfB = y0(xb) + haut, yrA = y0(xa) + haut - chute, yrB = y0(xb) + haut - chute;
      // dessus
      so.facette(P3(xa, yfA, z0, 0, 1, 0), P3(xb, yrB, z1, 0, 1, 0), P3(xb, yfB, z0, 0, 1, 0), M.PEINTURE, couleur, P.AILERON);
      so.facette(P3(xa, yfA, z0, 0, 1, 0), P3(xa, yrA, z1, 0, 1, 0), P3(xb, yrB, z1, 0, 1, 0), M.PEINTURE, couleur, P.AILERON);
      // tranche arrière
      const brA = yrA - epais, brB = yrB - epais;
      so.facette(P3(xa, yrA, z1, 0, 0, 1), P3(xb, brB, z1, 0, 0, 1), P3(xb, yrB, z1, 0, 0, 1), M.PEINTURE, couleur, P.AILERON);
      so.facette(P3(xa, yrA, z1, 0, 0, 1), P3(xa, brA, z1, 0, 0, 1), P3(xb, brB, z1, 0, 0, 1), M.PEINTURE, couleur, P.AILERON);
      // dessous (part du pavillon vers la tranche)
      const ybA = y0(xa) - 0.002, ybB = y0(xb) - 0.002;
      so.facette(P3(xa, ybA, z0, 0, -1, 0), P3(xb, brB, z1, 0, -1, 0), P3(xb, ybB, z0, 0, -1, 0), M.PEINTURE, couleur, P.AILERON);
      so.facette(P3(xa, ybA, z0, 0, -1, 0), P3(xa, brA, z1, 0, -1, 0), P3(xb, brB, z1, 0, -1, 0), M.PEINTURE, couleur, P.AILERON);
    }
  } else if (t.becquet && m.id === "plaid") {
    // Model S Plaid : fine lèvre de coffre carbone prolongeant la lunette.
    const z = c.zAr - 0.085; carene.surDessus(z, 0, p);
    const lg = carene.demi(z) * 1.62;
    so.geo(new THREE.BoxGeometry(lg, 0.018, 0.10), M.LAQUE, 0x17191d, place(new THREE.Vector3(0, p.y + 0.004, z), [0.20, 0, 0]), P.AILERON);
  } else if (t.becquet && t.corps === "tricorps") {
    const z = c.zAr - 0.12; carene.surDessus(z, 0, p);
    const lg = carene.demi(z) * 1.65;
    so.geo(new THREE.BoxGeometry(lg, 0.038, 0.11), M.LAQUE, NOIR, place(new THREE.Vector3(0, p.y + 0.02, z), [0.22, 0, 0]), P.AILERON);
  } else if ((t.becquet || (t.corps === "bicorps" && (h >>> 14) % 3 === 0 && !["hachi"].includes(m.id) && m.carrosserie !== "gt3rs" && m.carrosserie !== "supercar" && !["taxi_elec"].includes(m.id))) && c.zPied - c.zFin > 0.12) {
    const z = c.zFin - 0.02, xr = carene.vitre(z, carene.rive(z)) - 0.04; carene.surDessus(z, 0, p);
    so.geo(new THREE.BoxGeometry(xr * 2, 0.018, 0.17), M.PEINTURE, couleur, place(new THREE.Vector3(0, p.y - 0.012, z + 0.09), [0.06, 0, 0]));
  }
  const profils: Record<string, { haut: number; corde: number; envergure: number; mat: number; coul: number; cols: number; f: number; colH: number; colC: number; aile: number; colMat: number; colCoul: number }> = {
    supercar: { haut: 0.055, corde: 0.15, envergure: 0.74, mat: M.LAQUE, coul: couleur, cols: 0.28, f: 0.035, colH: 0.05, colC: 0.13, aile: -0.16, colMat: M.LAQUE, colCoul: NOIR },
    tempete: { haut: 0.20, corde: 0.22, envergure: 0.80, mat: M.LAQUE, coul: NOIR, cols: 0.17, f: 0.07, colH: 0.34, colC: 0.46, aile: -0.14, colMat: M.LAQUE, colCoul: NOIR },
    nevada: { haut: 0.05, corde: 0.17, envergure: 0.76, mat: M.LAQUE, coul: couleur, cols: 0.27, f: 0.035, colH: 0.08, colC: 0.15, aile: -0.15, colMat: M.LAQUE, colCoul: 0x16181d },
  };
  if (m.id === "eclair_r2") {
    // Aile active repliée : une simple arête noire au bord de la poupe.
    poseLip(c.zAr - 0.17, c.zAr - 0.03, 0.88, 0.030, M.LAQUE, NOIR);
  }
  // Turbo S : aile fixe basse posée au bord de la poupe ; Héritage : queue de canard moulée dans le capot moteur.
  if (m.id === "endurance") poseLip(c.zAr - 0.30, c.zAr - 0.09, 0.90, 0.050, M.PEINTURE, couleur);
  if (m.id === "heritage") poseLip(c.zAr - 0.40, c.zAr - 0.13, 0.74, 0.095, M.PEINTURE, couleur);
  // Aileron rapporté : lame profilée sur deux mâts (col-de-cygne haut sur gt3rs), détachable.
  if (ca.o.aileron && m.id === "colibri") {
    // Abarth : becquet de pavillon intégré qui prolonge le toit au-dessus de la lunette (pas d'aileron sur mâts).
    becquetPavillon(c.zFin - 0.085, c.zFin + 0.085, 0.052, 0.026, 0.018, couleur, M.PEINTURE, 0.94);
  } else if (ca.o.aileron && (m.id === "gti" || m.id === "altair")) {
    // Compactes sportives : becquet de pavillon bas intégré, couleur caisse.
    becquetPavillon(c.zFin - 0.075, c.zFin + 0.075, 0.042, 0.022, 0.012, couleur, M.PEINTURE, m.id === "altair" ? 0.95 : 0.92);
  } else if (ca.o.aileron && m.id === "zephyr_r") {
    // Grande aile arrière noire sur deux mâts, avec dérives d'extrémité, au-dessus du hayon.
    const zg = c.zFin + 0.02, lg = m.l * 0.72, haut = 0.085;
    carene.surDessus(Math.min(c.zFin - 0.03, zg), 0, p);
    const y = p.y + haut;
    so.geo(new THREE.BoxGeometry(lg, 0.024, 0.17), M.LAQUE, NOIR, place(new THREE.Vector3(0, y, zg + 0.02), [0.14, 0, 0]), P.AILERON);
    for (const s of [-1, 1]) {
      const px = Math.abs(s * lg * 0.30);
      carene.surDessus(Math.min(c.zFin - 0.03, zg), Math.min(px, carene.demi(zg) - 0.02), p);
      const yb = p.y, hm = Math.max(0.05, y - yb + 0.03);
      so.geo(new THREE.BoxGeometry(0.030, hm, 0.09), M.PLASTIQUE, NOIR, place(new THREE.Vector3(s * lg * 0.30, yb + hm * 0.5 - 0.015, zg), [-0.12, 0, 0]), P.AILERON);
      derive(s * lg * 0.5, y - 0.004, zg + 0.02, 0.19, 0.055, M.LAQUE, NOIR);
    }
  } else if (ca.o.aileron && m.id === "groupeb") {
    // Aile de rallye haute, large et à dérives, sur mâts noirs ancrés au pavillon.
    const zg = c.zFin - 0.02, lg = m.l * 0.74, haut = 0.10;
    carene.surDessus(Math.min(c.zFin - 0.03, zg), 0, p);
    const y = p.y + haut;
    so.geo(new THREE.BoxGeometry(lg, 0.028, 0.21), M.PEINTURE, couleur, place(new THREE.Vector3(0, y, zg + 0.08), [0.12, 0, 0]), P.AILERON);
    for (const s of [-1, 1]) {
      const px = Math.abs(s * lg * 0.26);
      carene.surDessus(Math.min(c.zFin - 0.03, zg), Math.min(px, carene.demi(zg) - 0.02), p);
      const yb = p.y, hm = Math.max(0.06, y - yb + 0.03);
      so.geo(new THREE.BoxGeometry(0.030, hm, 0.12), M.PLASTIQUE, NOIR, place(new THREE.Vector3(s * lg * 0.26, yb + hm * 0.5 - 0.015, zg + 0.04), [-0.1, 0, 0]), P.AILERON);
      derive(s * lg * 0.5, y, zg + 0.08, 0.23, 0.07, M.PEINTURE, couleur);
    }
  } else if (ca.o.aileron && ["coupe", "onyx", "m4", "vipere"].includes(m.id)) {
    // Becquet intégré (86/GR86, lèvre carbone M4, becquet Challenger) : épouse le galbe de la malle, sans jour.
    const carbon = m.id === "m4", rise = m.id === "onyx" ? 0.060 : m.id === "coupe" ? 0.044 : m.id === "m4" ? 0.052 : 0.046;
    poseLip(c.zPied - 0.075, c.zAr - 0.045, carbon ? 0.86 : 0.80, rise, carbon ? M.LAQUE : M.PEINTURE, carbon ? NOIR : couleur);
  } else if (ca.o.aileron && m.id === "rallye") {
    // Cimes RS4 : grand aileron STI sur deux mâts, dérives latérales couleur caisse.
    const z = c.zAr - 0.17; carene.surDessus(Math.min(z, c.zAr - 0.1), 0, p);
    const haut = 0.15, lg = m.l * 0.74, y = p.y + haut;
    so.geo(new THREE.BoxGeometry(lg, 0.024, 0.20), M.PEINTURE, couleur, place(new THREE.Vector3(0, y, z + 0.02), [0.10, 0, 0]), P.AILERON);
    for (const sg of [-1, 1]) {
      so.geo(new THREE.BoxGeometry(0.032, haut + 0.01, 0.12), M.PEINTURE, couleur, place(new THREE.Vector3(sg * lg * 0.30, y - haut / 2, z + 0.015), [-0.06, 0, 0]), P.AILERON);
      derive(sg * lg * 0.5, y, z + 0.02, 0.22, 0.075, M.PEINTURE, couleur);
    }
  } else if (ca.o.aileron && m.id === "gt3rs") {
    // GT3 RS : large plan carbone sur cols-de-cygne (mâts passant au-dessus de la lame) et dérives hautes.
    const z = c.zAr - 0.20; carene.surDessus(Math.min(z, c.zAr - 0.1), 0, p);
    const haut = Math.min(0.24, Math.max(0.2, m.h - p.y - 0.08)), lg = m.l * 0.84, y = p.y + haut;
    so.geo(new THREE.BoxGeometry(lg, 0.022, 0.26), M.LAQUE, NOIR, place(new THREE.Vector3(0, y, z + 0.05), [0.13, 0, 0]), P.AILERON);
    so.geo(new THREE.BoxGeometry(lg * 0.94, 0.014, 0.075), M.LAQUE, NOIR, place(new THREE.Vector3(0, y + 0.028, z + 0.175), [0.42, 0, 0]), P.AILERON);
    for (const sg of [-1, 1]) {
      derive(sg * lg * 0.5, y - 0.005, z + 0.06, 0.30, 0.12, M.LAQUE, NOIR);
      const x = sg * lg * 0.30;
      const dz = Math.min(z + 0.17, c.zAr - 0.09);
      carene.surDessus(dz, Math.abs(x), p);
      const yD = p.y;
      const pts = [new THREE.Vector3(x, yD - 0.01, dz), new THREE.Vector3(x, yD + haut * 0.55, dz + 0.01), new THREE.Vector3(x, y + 0.105, z + 0.12), new THREE.Vector3(x, y + 0.052, z + 0.06), new THREE.Vector3(x, y + 0.040, z - 0.01)];
      so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.016, 6), M.LAQUE, NOIR, undefined, P.AILERON);
    }
  } else if (ca.o.aileron && m.id === "godai") {
    // GT-R : aileron large sur deux mâts courts, dérives aux extrémités.
    const z = c.zAr - 0.16; carene.surDessus(Math.min(z, c.zAr - 0.1), 0, p);
    const haut = 0.115, lg = m.l * 0.76, y = p.y + haut;
    so.geo(new THREE.BoxGeometry(lg, 0.024, 0.16), M.PEINTURE, couleur, place(new THREE.Vector3(0, y, z + 0.02), [0.12, 0, 0]), P.AILERON);
    for (const sg of [-1, 1]) {
      so.geo(new THREE.BoxGeometry(0.03, haut + 0.02, 0.12), M.PEINTURE, couleur, place(new THREE.Vector3(sg * lg * 0.30, y - haut / 2, z + 0.01), [-0.08, 0, 0]), P.AILERON);
      derive(sg * lg * 0.5, y, z + 0.02, 0.175, 0.05, M.PEINTURE, couleur);
    }
  } else if (ca.o.aileron && profils[m.id]) {
    const wp = profils[m.id];
      const z = c.zAr - 0.17; carene.surDessus(Math.min(z, c.zAr - 0.1), 0, p);
      const haut = m.carrosserie === "gt3rs" ? Math.max(0.24, m.h - p.y - 0.05) : wp.haut;
      const lg = m.l * wp.envergure, y = p.y + haut;
      // Lame principale profilée.
      so.geo(new THREE.BoxGeometry(lg, 0.022, wp.corde), wp.mat, wp.coul, place(new THREE.Vector3(0, y, z + 0.03), [wp.aile, 0, 0]), P.AILERON);
      for (const s of [-1, 1]) {
        // Mâts : col-de-cygne cintré (tube) pour les ailerons hauts, pattes courtes sinon.
        if (wp.haut >= 0.20) {
          const xm = s * lg * wp.cols;
          const pts: THREE.Vector3[] = [], q = new THREE.Vector3(); carene.surDessus(z + 0.12, Math.abs(xm), q);
          const pied = Math.min(p.y, q.y) - 0.012;
          for (let i = 0; i <= 6; i++) {
            const u = i / 6, zz = z + 0.16 - 0.20 * u - 0.05 * Math.sin(u * Math.PI);
            pts.push(new THREE.Vector3(xm, pied + (y - 0.012 - pied) * Math.pow(u, 0.9), zz));
          }
          so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.022, 6), wp.colMat, wp.colCoul, undefined, P.AILERON);
        } else {
          so.geo(new THREE.BoxGeometry(0.024, haut + 0.02, wp.colC), wp.colMat, wp.colCoul, place(new THREE.Vector3(s * lg * wp.cols, y - haut / 2 + 0.01, z + 0.02), [-0.12, 0, 0]), P.AILERON);
        }
        // Dérives d'extrémité verticales effilées.
        derive(s * lg * 0.5, y, z + 0.03, wp.corde + 0.02, wp.f, wp.mat, wp.coul);
      }
  } else if (ca.o.aileron) {
    const piste = m.carrosserie === "gt3rs" || m.carrosserie === "supercar", hayon = t.corps === "bicorps" || t.corps === "break";
    const z = hayon && !piste ? c.zFin + 0.1 : c.zAr - 0.17; carene.surDessus(Math.min(z, c.zAr - 0.1), 0, p);
    const haut = m.carrosserie === "gt3rs" ? Math.max(0.24, m.h - p.y - 0.05) : piste ? 0.17 : hayon ? 0.05 : 0.09;
    const lg = m.l * (piste ? 0.8 : 0.72), y = p.y + haut;
    so.geo(new THREE.BoxGeometry(lg, 0.022, piste ? 0.24 : 0.18), M.LAQUE, piste ? NOIR : couleur, place(new THREE.Vector3(0, y, z + 0.03), [0.14, 0, 0]), P.AILERON);
    for (const s of [-1, 1]) {
      so.geo(new THREE.BoxGeometry(0.02, haut + 0.03, 0.1), M.LAQUE, NOIR, place(new THREE.Vector3(s * lg * 0.3, y - haut / 2, z + 0.02), [-0.15, 0, 0]), P.AILERON);
      derive(s * lg * 0.5, y, z + 0.03, piste ? 0.25 : 0.19, piste ? 0.08 : 0.04, M.LAQUE, piste ? NOIR : couleur);
    }
  }
  // Pick-up : pare-chocs arrière à marche noir et crochet d'attelage.
  if (t.corps === "pickup") {
    so.geo(new THREE.BoxGeometry(m.l * 0.84, 0.11, 0.14), M.PLASTIQUE, 0x1a1b1f, place(new THREE.Vector3(0, t.garde + 0.15, c.zAr - 0.075)));
    so.geo(new THREE.BoxGeometry(m.l * 0.36, 0.035, 0.16), M.ALU, 0xb8bec6, place(new THREE.Vector3(0, t.garde + 0.205, c.zAr - 0.085)));
    so.geo(new THREE.BoxGeometry(0.07, 0.07, 0.12), M.FONTE, 0x2b2d32, place(new THREE.Vector3(0, t.garde + 0.09, c.zAr - 0.04)));
  }
  // Socle du lumineux de taxi.
  if (ca.o.taxi) { carene.surDessus(c.zSommet, 0, p); so.geo(new THREE.BoxGeometry(0.34, 0.018, 0.13), M.LAQUE, NOIR, place(new THREE.Vector3(0, p.y + 0.006, c.zSommet))); }
}

/** Paire de phares escamotables articulés (mx rond, hachi rectangulaire), pivotants autour de l'axe X. */
export function geoEscamotables(ca: Caisse): { groupe: THREE.Group; pivotY: number; pivotZ: number; halos: THREE.Vector3[] } | null {
  const { t, c, m, carene } = ca;
  if (t.optique !== "escamotable" || t.corps === "barquette") return null;
  const tr = portraitDe(m)?.trappes, zPiv = c.zAv + (tr ? tr[1] - 0.05 : t.aAv * 0.24 + 0.18), xP = tr ? (tr[2] + tr[3]) / 2 : m.l * 0.33;
  const p = carene.surDessus(zPiv, xP, new THREE.Vector3());
  const so = new Soupe(), rond = m.id === "mx" || m.signature === "mx", halos: THREE.Vector3[] = [];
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
