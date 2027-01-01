// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Courbes d'autoroute : le tracé en plan s'élargit jusqu'au rayon qu'une section à 130 km/h demande, sans quitter ses carrefours.
 *
 * Règle française des autoroutes de liaison (catégorie L1, 130 km/h) : rayon de 600 m au moins, dévers croissant quand le rayon diminue.
 */
import type { PointRoute, TronconRoute } from "./types.ts";

/** Rayon minimal d'une autoroute à 130 km/h et d'une section à 110 km/h, m. */
export const RAYON_130 = 600, RAYON_110 = 400;
/** Marge du tracé calculé sur le rayon minimal : la courbure se relève ensuite sur des points plus espacés. */
const RAYON_VISE = 640;
/** Pas du calcul, m, et étendue où l'on libère le tracé autour d'une courbe trop serrée, en pas. */
const PAS = 14, ETENDUE = 9;

/** Dévers d'une autoroute (m/m, signe opposé à la courbure) : nul en ligne droite, 5 % à partir du rayon minimal. */
export const DEVERS_MAX = 0.05;
export const deversAutoroute = (courbure: number) => Math.max(-DEVERS_MAX, Math.min(DEVERS_MAX, -courbure * DEVERS_MAX * RAYON_130));

/** Résout (raideur · D²ᵀD² + rappel) p = rappel · p0, en x et en z d'un coup, points `fixe` imposés : matrice à cinq diagonales, élimination directe. */
function flechir(p0: Float64Array, q0: Float64Array, rappel: Float64Array, fixe: Uint8Array): [Float64Array, Float64Array] {
  const n = p0.length, a = new Float64Array(n * 5), b = new Float64Array(n), e = new Float64Array(n); // a[i*5 + 2 + (j - i)]
  for (let i = 0; i < n; i++) {
    b[i] = rappel[i] * p0[i]; e[i] = rappel[i] * q0[i];
    const g = i >= 2 ? 1 : 0, c = i >= 1 && i < n - 1 ? 1 : 0, d = i < n - 2 ? 1 : 0; // différences secondes centrées avant, sur et après le point
    a[i * 5] = g; a[i * 5 + 1] = -2 * (g + c); a[i * 5 + 2] = rappel[i] + g + 4 * c + d; a[i * 5 + 3] = -2 * (c + d); a[i * 5 + 4] = d;
  }
  for (let i = 0; i < n; i++) if (fixe[i]) { for (let d = 0; d < 5; d++) a[i * 5 + d] = 0; a[i * 5 + 2] = 1; b[i] = p0[i]; e[i] = q0[i]; }
  for (let i = 0; i < n; i++) for (let j = i + 1; j <= Math.min(n - 1, i + 2); j++) {
    const f = a[j * 5 + 2 + i - j] / a[i * 5 + 2]; if (!f) continue;
    for (let c = i; c <= Math.min(n - 1, i + 2); c++) a[j * 5 + 2 + c - j] -= f * a[i * 5 + 2 + c - i];
    b[j] -= f * b[i]; e[j] -= f * e[i];
  }
  for (let i = n - 1; i >= 0; i--) { let s = b[i], t = e[i]; for (let j = i + 1; j <= Math.min(n - 1, i + 2); j++) { const f = a[i * 5 + 2 + j - i]; s -= f * b[j]; t -= f * e[j]; } b[i] = s / a[i * 5 + 2]; e[i] = t / a[i * 5 + 2]; }
  return [b, e];
}

type Plan = [number, number][];
/** Rééchantillonne une ligne en `n` segments égaux. */
function repartir(l: Plan, n: number): Plan {
  const c = [0]; for (let i = 1; i < l.length; i++) c.push(c[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]));
  const out: Plan = []; let k = 0;
  for (let i = 0; i <= n; i++) { const s = (c[c.length - 1] * i) / n; while (k < c.length - 2 && c[k + 1] < s) k++; const t = Math.min(1, (s - c[k]) / (c[k + 1] - c[k] || 1)); out.push([l[k][0] + (l[k + 1][0] - l[k][0]) * t, l[k][1] + (l[k + 1][1] - l[k][1]) * t]); }
  return out;
}

/**
 * Adoucit une suite de tronçons bout à bout. Les extrémités de chaque tronçon ne bougent pas ; le reste ne s'écarte de son tracé que
 * là où la courbe est plus serrée que voulu. `boucle` : le dernier tronçon rejoint le premier.
 */
export function adoucirAxe(troncons: readonly Plan[], boucle: boolean, rayons: readonly (number | undefined)[] = []): Plan[] {
  const m = troncons.map((t) => { let l = 0; for (let i = 1; i < t.length; i++) l += Math.hypot(t[i][0] - t[i - 1][0], t[i][1] - t[i - 1][1]); return repartir(t, Math.max(6, Math.round(l / PAS))); });
  // Une boucle se calcule avec ses deux tronçons voisins repris à chaque bout, pour que le raccord soit aussi doux que le reste
  const suite = boucle ? [m[m.length - 2], m[m.length - 1], ...m, m[0], m[1]] : m, decal = boucle ? 2 : 0;
  const pts: Plan = [], debuts: number[] = []; for (const t of suite) { debuts.push(Math.max(0, pts.length - 1)); pts.push(...(pts.length ? t.slice(1) : t)); }
  const n = pts.length, fixe = new Uint8Array(n), rappel = new Float64Array(n).fill(1), x0 = Float64Array.from(pts, (p) => p[0]), z0 = Float64Array.from(pts, (p) => p[1]);
  for (const d of debuts) fixe[d] = 1; fixe[n - 1] = 1;
  const rangs = boucle ? [m.length - 2, m.length - 1, ...m.keys(), 0, 1] : [...m.keys()], vise = new Float64Array(n);
  for (let i = 0, k = 0; i < n; i++) { while (k < debuts.length - 1 && i >= debuts[k + 1]) k++; vise[i] = rayons[rangs[k]] ?? RAYON_VISE; }
  let x: Float64Array = x0, z: Float64Array = z0;
  for (let tour = 0; tour < 160; tour++) {
    const trop = new Uint8Array(n); let reste = 0;
    for (let i = 2; i < n - 2; i++) {
      const ax = x[i] - x[i - 2], az = z[i] - z[i - 2], bx = x[i + 2] - x[i], bz = z[i + 2] - z[i], la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
      if (Math.abs(ax * bz - az * bx) / (la * lb * (la + lb) * 0.5) > 1 / vise[i]) { reste++; for (let j = Math.max(0, i - ETENDUE); j <= Math.min(n - 1, i + ETENDUE); j++) trop[j] = 1; }
    }
    if (!reste) break;
    for (let i = 0; i < n; i++) if (trop[i]) rappel[i] *= 0.72;
    // La raideur ne change pas d'un coup : le rappel varie au plus d'un tiers par pas
    for (let i = 1; i < n; i++) rappel[i] = Math.min(rappel[i], rappel[i - 1] * 1.45); for (let i = n - 2; i >= 0; i--) rappel[i] = Math.min(rappel[i], rappel[i + 1] * 1.45);
    [x, z] = flechir(x0, z0, rappel, fixe);
  }
  return troncons.map((_, k) => { const a = debuts[k + decal], b = debuts[k + decal + 1] ?? n - 1, out: Plan = []; for (let i = a; i <= b; i++) out.push([x[i], z[i]]); return out; });
}

/** Rayon minimal du profil en long, m : à 130 km/h, une bosse de 1200 m allège la voiture de 11 %. Bretelles, prises à 70 ou 90 : 450 m. */
export const RAYON_BOSSE = 1200, RAYON_BOSSE_BRETELLE = 450;
/**
 * Arrondit un profil en long : aucune bosse ni aucun creux plus serré que `rayon`, aucune pente au-delà de `pente`. Chaque point se déplace
 * au plus juste ; les points `fixe` et les profils déjà doux ne bougent pas. Rend faux si la place manque.
 */
export function arrondirProfil(s: ArrayLike<number>, y: Float64Array | number[], fixe: (i: number) => boolean, rayon: number, pente = 1, finesse = 4): boolean {
  const n = y.length, m = Array.from({ length: n }, (_, i) => (i === 0 || i === n - 1 || fixe(i) ? 0 : 1)), k = 0.96 / rayon;
  // D'abord à gros pas : une longue rampe se règle en quelques passages au lieu de milliers
  if (finesse > 1 && n > 12) {
    const l: number[] = []; for (let i = 0; i < n; i++) if (i % finesse === 0 || i === n - 1 || m[i] !== m[i - 1] || (i < n - 1 && m[i] !== m[i + 1])) l.push(i);
    const Y = l.map((i) => y[i]), avant = [...Y]; arrondirProfil(l.map((i) => s[i]), Y, (q) => !m[l[q]], rayon, pente, finesse / 2);
    for (let q = 1; q < l.length; q++) { const a = l[q - 1], b = l[q], da = Y[q - 1] - avant[q - 1], db = Y[q] - avant[q]; for (let i = a + 1; i <= b; i++) if (m[i]) y[i] += da + ((db - da) * (s[i] - s[a])) / (s[b] - s[a]); }
  }
  // Seuls les points qui viennent de bouger, et leurs voisins, sont revus
  let vif = new Uint8Array(n).fill(1), suite = new Uint8Array(n), i0 = 1, i1 = n - 1;
  const inv = new Float64Array(n), mi = new Float64Array(n); for (let i = 1; i < n; i++) { inv[i] = 1 / (s[i] - s[i - 1]); if (i < n - 1) mi[i] = (s[i + 1] - s[i - 1]) / 2; }
  for (let t = 0; t < 1200; t++) {
    let bas = n, haut = 0; const pas = t % 2 ? -1 : 1;
    // Un point marqué pendant le passage n'est revu qu'au suivant
    for (let i = pas > 0 ? i0 : i1; i >= i0 && i <= i1; i += pas) {
      if (!vif[i]) continue;
      const a = inv[i], dp = y[i] - y[i - 1], raide = Math.abs(dp) - pente / a, w = m[i] + m[i - 1]; let bouge = false;
      if (raide > 2e-3 / a && w) { const d = (Math.sign(dp) * raide) / w; y[i] -= d * m[i]; y[i - 1] += d * m[i - 1]; bouge = true; }
      if (i < n - 1) {
        const b = inv[i + 1], c = mi[i], e = (y[i + 1] - y[i]) * b - (y[i] - y[i - 1]) * a, trop = Math.abs(e) - k * c;
        if (trop > 0.03 * k * c) {
          const u = a * a * m[i - 1] + (a + b) ** 2 * m[i] + b * b * m[i + 1];
          if (u) { const l = (-Math.sign(e) * trop * 1.5) / u; y[i - 1] += l * a * m[i - 1]; y[i] -= l * (a + b) * m[i]; y[i + 1] += l * b * m[i + 1]; bouge = true; }
        }
      }
      if (bouge) { const j0 = Math.max(1, i - 3), j1 = Math.min(n - 1, i + 3); for (let j = j0; j <= j1; j++) suite[j] = 1; if (j0 < bas) bas = j0; if (j1 > haut) haut = j1; }
    }
    if (!haut) return true;
    vif.fill(0, i0, i1 + 1); [vif, suite] = [suite, vif]; i0 = bas; i1 = haut;
  }
  return false;
}

/** Vitesse que permet une courbure, km/h : 130 à partir de 600 m de rayon, 110 à partir de 400 m, 90 en dessous. */
const permise = (courbure: number) => { const R = 1.04 / Math.max(1e-6, Math.abs(courbure)); // 4 % : bruit du relevé sur des points espacés de 5,5 m
  return R >= RAYON_130 ? 130 : R >= RAYON_110 ? 110 : 90; };
/** Le panneau précède la courbe de cette distance ; entre 130 et 90, une section à 110 laisse le temps de ralentir. */
const AVANCE = 190, PALIER = 330, COURTE = 150;
export interface Zone { s0: number; s1: number; limite: number }
/**
 * Limites le long de chaque tronçon d'autoroute, d'après ses courbes et celles des tronçons voisins. Rend, par tronçon, des zones
 * jointives ; un tronçon sans courbe serrée n'en a qu'une, à 130.
 */
export function zonesDeVitesse(routes: readonly TronconRoute[]): Map<TronconRoute, Zone[]> {
  const serres: { x: number; z: number; v: number }[] = [], autos = routes.filter((r) => r.autoroute), out = new Map<TronconRoute, Zone[]>();
  for (const r of autos) for (const p of r.points) { const v = permise(p.courbure); if (v < 130) serres.push({ x: p.x, z: p.z, v }); }
  for (const r of autos) {
    const L = r.points[r.points.length - 1].s, zones: Zone[] = [];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; const loin = AVANCE + PALIER;
    for (const p of r.points) { x0 = Math.min(x0, p.x - loin); x1 = Math.max(x1, p.x + loin); z0 = Math.min(z0, p.z - loin); z1 = Math.max(z1, p.z + loin); }
    const pres = serres.filter((q) => q.x > x0 && q.x < x1 && q.z > z0 && q.z < z1);
    const limite = (p: PointRoute) => { let l = 130; for (const q of pres) { const dx = q.x - p.x, dz = q.z - p.z, d = dx * dx + dz * dz; if (d < AVANCE * AVANCE) l = Math.min(l, q.v); else if (d < loin * loin && q.v < 110) l = Math.min(l, 110); if (l <= 90) break; } return l; };
    for (const p of r.points) { const l = limite(p), z = zones[zones.length - 1]; if (z?.limite === l) z.s1 = p.s; else zones.push({ s0: z ? z.s1 : 0, s1: p.s, limite: l }); }
    // Une zone trop courte pour son panneau se fond dans la voisine si la courbe le permet, sinon elle s'allonge
    for (let i = 0; zones.length > 1 && i < zones.length; ) {
      const z = zones[i], a = zones[i - 1], b = zones[i + 1]; if (z.s1 - z.s0 >= COURTE) { i++; continue; }
      const v = r.points.reduce((m, p) => (p.s >= z.s0 && p.s <= z.s1 ? Math.min(m, permise(p.courbure)) : m), 130);
      const c = [a, b].filter((q) => q && q.limite <= v).sort((p, q) => q.limite - p.limite)[0];
      if (c) { c.s0 = Math.min(c.s0, z.s0); c.s1 = Math.max(c.s1, z.s1); zones.splice(i, 1); i = 0; }
      else if (b && b.s1 - b.s0 > 2 * COURTE) { z.s1 = b.s0 = z.s0 + COURTE; i++; } else if (a && a.s1 - a.s0 > 2 * COURTE) { z.s0 = a.s1 = z.s1 - COURTE; i++; }
      else i++;
      for (let k = 1; k < zones.length; ) if (zones[k].limite === zones[k - 1].limite) { zones[k - 1].s1 = zones[k].s1; zones.splice(k, 1); } else k++;
    }
    zones[zones.length - 1].s1 = L; out.set(r, zones);
  }
  return out;
}
