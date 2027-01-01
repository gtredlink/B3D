// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Chocs dans le plan du sol : boîtes orientées, segments de rail, obstacles ronds, échange de quantité de mouvement. */
import type { Vehicule } from "./vehicule.ts";

export interface Corps { x: number; z: number; cap: number; vx: number; vz: number; w: number; m: number; I: number; dl: number; dL: number;
  /** Coins rabattus : retrait en largeur puis en longueur, m. Une carrosserie n'est pas une caisse, et une moto finit en pointe. */
  coin?: readonly [number, number] }
/** Mesurés sur les modèles : `.reprise/boites-usagers.mts`. */
export const COIN_AUTO = [0.3, 0.2] as const, COIN_MOTO = [0.26, 0.6] as const, COIN_CARRE = [0.1, 0.08] as const, COIN_KART = [0.16, 0.16] as const;
/** Normale dirigée de l'obstacle vers le corps. */
export interface Contact2D { nx: number; nz: number; prof: number; px: number; pz: number }

export function corpsDe(v: Vehicule): Corps {
  const s = Math.sin(v.cap), c = Math.cos(v.cap), g = v.gabarit;
  return { x: v.x, z: v.z, cap: v.cap, vx: v.u * s + v.v * c, vz: -v.u * c + v.v * s, w: v.lacet, m: v.masse, I: g.inertie, dl: g.demiLargeur, dL: g.demiLongueur, coin: g.coin };
}
export function rendre(v: Vehicule, k: Corps) {
  const s = Math.sin(v.cap), c = Math.cos(v.cap);
  v.x = k.x; v.z = k.z; v.u = k.vx * s - k.vz * c; v.v = k.vx * c + k.vz * s; v.lacet = k.w;
}

const coins = (k: Corps): [number, number][] => {
  const s = Math.sin(k.cap), c = Math.cos(k.cap);
  const en = (a: number, l: number): [number, number] => [k.x + s * a + c * l, k.z - c * a + s * l], [r, R] = k.coin ?? [0, 0], { dL, dl } = k;
  if (!k.coin) return [en(dL, dl), en(dL, -dl), en(-dL, -dl), en(-dL, dl)];
  return [en(dL - R, dl), en(dL, dl - r), en(dL, r - dl), en(dL - R, -dl), en(R - dL, -dl), en(-dL, r - dl), en(-dL, dl - r), en(R - dL, dl)];
};
const dedans = (k: Corps, x: number, z: number) => {
  const s = Math.sin(k.cap), c = Math.cos(k.cap), dx = x - k.x, dz = z - k.z;
  const lo = Math.abs(dx * s - dz * c), la = Math.abs(dx * c + dz * s);
  if (lo > k.dL + 0.02 || la > k.dl + 0.02) return false;
  return !k.coin || (lo - k.dL + k.coin[1]) / k.coin[1] + (la - k.dl + k.coin[0]) / k.coin[0] <= 1.04;
};

function intersecterSegments(
  ax: number, az: number, bx: number, bz: number,
  cx: number, cz: number, dx: number, dz: number,
): [number, number] | null {
  const r1x = bx - ax, r1z = bz - az, r2x = dx - cx, r2z = dz - cz;
  const denom = r1x * r2z - r1z * r2x;
  if (Math.abs(denom) < 1e-9) return null;
  const qpx = cx - ax, qpz = cz - az;
  const t = (qpx * r2z - qpz * r2x) / denom;
  const u = (qpx * r1z - qpz * r1x) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return [ax + t * r1x, az + t * r1z];
  return null;
}

export function contactBoites(a: Corps, b: Corps): Contact2D | null {
  const dx = a.x - b.x, dz = a.z - b.z, portee = Math.hypot(a.dl, a.dL) + Math.hypot(b.dl, b.dL);
  if (dx * dx + dz * dz > portee * portee) return null;
  let prof = Infinity, nx = 0, nz = 0;
  // Faces, puis pans coupés des coins : deux corps qui se frôlent par l'angle ne se touchent pas.
  const axes = [a.cap, a.cap + Math.PI / 2, b.cap, b.cap + Math.PI / 2];
  for (const k of [a, b]) if (k.coin) { const t = Math.atan2(k.coin[1], k.coin[0]); axes.push(k.cap + t, k.cap - t); }
  for (const cap of axes) {
    const ex = Math.sin(cap), ez = -Math.cos(cap);
    const r = (k: Corps) => {
      const l = Math.abs(Math.sin(k.cap) * ex - Math.cos(k.cap) * ez), t = Math.abs(Math.cos(k.cap) * ex + Math.sin(k.cap) * ez);
      return k.coin ? Math.max(k.dL * l + (k.dl - k.coin[0]) * t, (k.dL - k.coin[1]) * l + k.dl * t) : k.dL * l + k.dl * t;
    };
    const d = dx * ex + dz * ez, p = r(a) + r(b) - Math.abs(d);
    if (p <= 0) return null;
    if (p < prof) { prof = p; const s = d < 0 ? -1 : 1; nx = ex * s; nz = ez * s; }
  }
  const ca = coins(a), cb = coins(b);
  const pts: [number, number][] = [...ca.filter(([x, z]) => dedans(b, x, z)), ...cb.filter(([x, z]) => dedans(a, x, z))];
  if (pts.length === 0) {
    // Cas T-bone / croisement : intersections arête-arête.
    for (let i = 0; i < ca.length; i++) {
      const [ax1, az1] = ca[i], [ax2, az2] = ca[(i + 1) % ca.length];
      for (let j = 0; j < cb.length; j++) {
        const [bx1, bz1] = cb[j], [bx2, bz2] = cb[(j + 1) % cb.length];
        const hit = intersecterSegments(ax1, az1, ax2, az2, bx1, bz1, bx2, bz2);
        if (hit) pts.push(hit);
      }
    }
  }
  const n = pts.length || 1;
  const px = pts.length ? pts.reduce((t, p) => t + p[0], 0) / n : (a.x + b.x) / 2;
  const pz = pts.length ? pts.reduce((t, p) => t + p[1], 0) / n : (a.z + b.z) / 2;
  return { nx, nz, prof, px, pz };
}

export function contactBoiteFixe(a: Corps, x: number, z: number, cap: number, dl: number, dL: number): Contact2D | null {
  return contactBoites(a, { x, z, cap, vx: 0, vz: 0, w: 0, m: 1e9, I: 1e12, dl, dL });
}

export function contactRond(a: Corps, x: number, z: number, r: number): Contact2D | null {
  const s = Math.sin(a.cap), c = Math.cos(a.cap), dx = x - a.x, dz = z - a.z, lo = dx * s - dz * c, la = dx * c + dz * s;
  const qo = Math.max(-a.dL, Math.min(a.dL, lo)), qa = Math.max(-a.dl, Math.min(a.dl, la)), px = a.x + s * qo + c * qa, pz = a.z - c * qo + s * qa;
  const ex = px - x, ez = pz - z, d = Math.hypot(ex, ez);
  if (d > r) return null;
  if (d < 1e-6) { const l = Math.hypot(dx, dz) || 1; return { nx: -dx / l, nz: -dz / l, prof: r + a.dl, px, pz }; }
  return { nx: ex / d, nz: ez / d, prof: r - d, px, pz };
}

/** Collision entre un corps orienté et un segment de rail (capsule de rayon r). */
export function contactSegment(a: Corps, x1: number, z1: number, x2: number, z2: number, r: number): Contact2D | null {
  const s = Math.sin(a.cap), c = Math.cos(a.cap);
  // Transformation dans le repère local de a : lo = avant, la = droite.
  const toLocal = (x: number, z: number): [number, number] => {
    const dx = x - a.x, dz = z - a.z;
    return [dx * s - dz * c, dx * c + dz * s];
  };
  const toWorld = (lo: number, la: number): [number, number] => [a.x + s * lo + c * la, a.z - c * lo + s * la];
  const vecWorld = (lo: number, la: number): [number, number] => [s * lo + c * la, -c * lo + s * la];

  const [p1o, p1a] = toLocal(x1, z1), [p2o, p2a] = toLocal(x2, z2);
  const do_ = p2o - p1o, da = p2a - p1a;
  const segL2 = do_ * do_ + da * da;
  if (segL2 < 1e-9) return contactRond(a, x1, z1, r);

  // Clipping Liang-Barsky contre [-dL, dL] × [-dl, dl].
  let t0 = 0, t1 = 1;
  const clip = (p: number, q: number) => {
    if (Math.abs(p) < 1e-9) return q >= 0;
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else { if (t < t0) return false; if (t < t1) t1 = t; }
    return true;
  };
  const traverse = clip(-do_, p1o + a.dL) && clip(do_, a.dL - p1o) && clip(-da, p1a + a.dl) && clip(da, a.dl - p1a);

  if (traverse) {
    const segL = Math.sqrt(segL2);
    // Normale unitaire du segment orientée vers le centre (0, 0) de la boîte.
    let no = -da / segL, na = do_ / segL;
    let dist = -(p1o * no + p1a * na);
    if (dist < 0) { no = -no; na = -na; dist = -dist; }
    const prof = r + a.dL * Math.abs(no) + a.dl * Math.abs(na) - dist;
    const tProj = Math.max(0, Math.min(1, -(p1o * do_ + p1a * da) / segL2));
    const [nx, nz] = vecWorld(no, na);
    const [px, pz] = toWorld(p1o + tProj * do_, p1a + tProj * da);
    return { nx, nz, prof, px, pz };
  }

  // Sinon, paire de points la plus proche entre la boîte et le segment.
  let bestD2 = Infinity, bLo = 0, bLa = 0, sLo = 0, sLa = 0;
  const tester = (po: number, pa: number, qo: number, qa: number) => {
    const d2 = (po - qo) ** 2 + (pa - qa) ** 2;
    if (d2 < bestD2) { bestD2 = d2; bLo = po; bLa = pa; sLo = qo; sLa = qa; }
  };
  // Extrémités du segment clampées à la boîte
  for (const [qo, qa] of [[p1o, p1a], [p2o, p2a]] as const) {
    tester(Math.max(-a.dL, Math.min(a.dL, qo)), Math.max(-a.dl, Math.min(a.dl, qa)), qo, qa);
  }
  // Coins de la boîte projetés sur le segment
  for (const [po, pa] of [[a.dL, a.dl], [a.dL, -a.dl], [-a.dL, -a.dl], [-a.dL, a.dl]] as const) {
    const t = Math.max(0, Math.min(1, ((po - p1o) * do_ + (pa - p1a) * da) / segL2));
    tester(po, pa, p1o + t * do_, p1a + t * da);
  }
  // Arêtes de la boîte face au segment : déjà couvertes quand les extrémités sont à l'intérieur ou par les coins.
  const d = Math.sqrt(bestD2);
  if (d > r) return null;
  let no = bLo - sLo, na = bLa - sLa;
  if (d < 1e-6) {
    const segL = Math.sqrt(segL2);
    no = -da / segL; na = do_ / segL;
    if (-(p1o * no + p1a * na) < 0) { no = -no; na = -na; }
  } else { no /= d; na /= d; }
  const [nx, nz] = vecWorld(no, na);
  const [px, pz] = toWorld(bLo, bLa);
  return { nx, nz, prof: r - d, px, pz };
}

/**
 * Part du choc encaissée par un corps, selon les masses : racine de l'énergie dissipée par kilo, rapportée à un mur.
 * 1 contre un mur, 0,71 entre deux voitures égales, 0,95 contre un bus, 0,38 pour la voiture qu'une moto percute.
 */
export const partChoc = (m: number, autre = Infinity) => (autre === Infinity ? 1 : Math.sqrt(autre / (m + autre)));

/** Écarte les corps et échange les vitesses. Rend la vitesse de rapprochement au point de contact. */
export function heurter(a: Corps, b: Corps | null, k: Contact2D, rebond = 0.2, frott = 0.35): number {
  const ia = 1 / a.m, ib = b ? 1 / b.m : 0;
  // Bras de levier calculés avant la séparation positionnelle.
  const ax = k.px - a.x, az = k.pz - a.z, bx = b ? k.px - b.x : 0, bz = b ? k.pz - b.z : 0;
  const pa = b ? ia / (ia + ib) : 1; a.x += k.nx * k.prof * pa; a.z += k.nz * k.prof * pa;
  if (b) { b.x -= k.nx * k.prof * (1 - pa); b.z -= k.nz * k.prof * (1 - pa); }
  const vx = a.vx - a.w * az - (b ? b.vx - b.w * bz : 0), vz = a.vz + a.w * ax - (b ? b.vz + b.w * bx : 0);
  const vn = vx * k.nx + vz * k.nz;
  if (vn >= 0) return 0;
  const e = vn > -0.5 ? 0 : vn < -7 ? Math.min(rebond, 0.06) : rebond;
  const masse = (nx: number, nz: number) => 1 / (ia + ib + (ax * nz - az * nx) ** 2 / a.I + (b ? (bx * nz - bz * nx) ** 2 / b.I : 0));
  const pousser = (jx: number, jz: number) => {
    a.vx += jx * ia; a.vz += jz * ia; a.w += (ax * jz - az * jx) / a.I;
    if (b) { b.vx -= jx * ib; b.vz -= jz * ib; b.w -= (bx * jz - bz * jx) / b.I; }
  };
  const j = -(1 + e) * vn * masse(k.nx, k.nz); pousser(j * k.nx, j * k.nz);
  const tx = -k.nz, tz = k.nx, vt = vx * tx + vz * tz, jt = Math.max(-frott * j, Math.min(frott * j, -vt * masse(tx, tz))); pousser(jt * tx, jt * tz);
  return -vn;
}
