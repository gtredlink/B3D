// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Circuit fermé : tracé (`circuit.json`) -> tronçons à largeur variable, glissières, arbres et repères. Sans DOM ni hasard. */
import { lisse, melange } from "../physique/maths.ts";
import type { TraceCircuit } from "./tuileReelle.ts";
import type { NoeudMonde, PisteRoute, PointRoute, SegmentRail, TronconRoute } from "./types.ts";

/** Largeur de référence d'un tronçon : le reste de la chaussée est une surlargeur, variable point par point. */
export const LARGEUR_BASE = 6.4;
/** Courbure à partir de laquelle un virage reçoit des vibreurs (rayon de 170 m). */
export const COURBURE_VIBREUR = 1 / 170;
export const LARGEUR_VIBREUR = 0.95;
/** Karting : seuls les vrais virages en ont, et ils sont étroits. */
export const VIBREURS_KART = { courbure: 1 / 32, largeur: 0.6 };
/** Petits circuits auto-moto : vibreurs marqués sur les virages serrés seulement. */
export const VIBREURS_PETIT_CIRCUIT = { courbure: 1 / 120, largeur: 0.95 };

const cumuler = (v: readonly number[]) => { let s = 0; return v.map((q) => (s += q)); };
const flou = (v: ArrayLike<number>, k: number) => { const n = v.length, o = new Float32Array(n); let s = 0; for (let j = -k; j <= k; j++) s += v[(j + n) % n]; for (let i = 0; i < n; i++) { o[i] = s / (2 * k + 1); s += v[(i + k + 1) % n] - v[(i - k + n) % n]; } return o; };

export interface PointsCircuit { points: PointRoute[]; demi: Float32Array; pentes: Float32Array; pas: number }
/** Points du tour complet, sans raccord privilégié : tangentes, courbures et pentes sont prises sur la boucle fermée. */
export function lireTrace(t: TraceCircuit): PointsCircuit {
  const n = t.pts.length / 3, a = [0, 1, 2].map((c) => { const o = new Float64Array(n); let v = 0, e = 0; for (let i = 0; i < n; i++) { const q = t.pts[i * 3 + c]; if (i === 0) v = q; else v += e = i === 1 ? q : e + q; o[i] = v / 1000; } return o; }), [X, Z, Y] = a;
  const dv = cumuler(t.devers), dm = cumuler(t.demi), points: PointRoute[] = []; let s = 0;
  for (let i = 0; i < n; i++) { const p = (i + n - 1) % n, q = (i + 1) % n, l = Math.hypot(X[q] - X[p], Z[q] - Z[p]); points.push({ x: X[i], z: Z[i], y: Y[i], tx: (X[q] - X[p]) / l, tz: (Z[q] - Z[p]) / l, courbure: 0, devers: dv[i] / 1000, s }); s += Math.hypot(X[q] - X[i], Z[q] - Z[i]); }
  const pas = s / n; for (let i = 0; i < n; i++) { const p = points[(i + n - 3) % n], q = points[(i + 3) % n]; points[i].courbure = (p.tx * q.tz - p.tz * q.tx) / (6 * pas); }
  return { points, pas, demi: Float32Array.from(dm, (v) => v / 100), pentes: Float32Array.from(points, (_, i) => (Y[(i + 1) % n] - Y[(i + n - 1) % n]) / (2 * pas)) };
}

/** Construit un `PointsCircuit` uniforme depuis une boucle de tronçons (ex. Autodrome d'Azur). */
export function pointsCircuitBoucle(routes: readonly TronconRoute[], pas = 2): PointsCircuit | null {
  if (!routes.length) return null;
  const bruts: { x: number; z: number; y: number; devers: number; demi: number }[] = [];
  for (const r of routes) {
    const pts = r.points, demi = r.largeur / 2;
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i];
      if (bruts.length && Math.hypot(p.x - bruts[bruts.length - 1].x, p.z - bruts[bruts.length - 1].z) < 0.05) continue;
      bruts.push({ x: p.x, z: p.z, y: p.y, devers: p.devers, demi });
    }
  }
  const m = bruts.length; if (m < 8) return null;
  const cumul = new Float64Array(m + 1);
  for (let i = 0; i < m; i++) { const a = bruts[i], b = bruts[(i + 1) % m]; cumul[i + 1] = cumul[i] + Math.hypot(b.x - a.x, b.z - a.z); }
  const total = cumul[m], n = Math.max(12, Math.round(total / pas)), h = total / n;
  const points: PointRoute[] = [], demi = new Float32Array(n), pentes = new Float32Array(n);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const s = i * h; while (k < m - 1 && cumul[k + 1] < s) k++;
    const a = bruts[k], b = bruts[(k + 1) % m], seg = Math.max(1e-6, cumul[k + 1] - cumul[k]), t = (s - cumul[k]) / seg;
    points.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t, tx: 0, tz: 0, courbure: 0, devers: a.devers + (b.devers - a.devers) * t, s });
    demi[i] = a.demi + (b.demi - a.demi) * t;
  }
  for (let i = 0; i < n; i++) {
    const p = points[(i + n - 1) % n], q = points[(i + 1) % n], l = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    points[i].tx = (q.x - p.x) / l; points[i].tz = (q.z - p.z) / l;
    pentes[i] = (q.y - p.y) / (2 * h);
  }
  for (let i = 0; i < n; i++) { const p = points[(i + n - 3) % n], q = points[(i + 3) % n]; points[i].courbure = (p.tx * q.tz - p.tz * q.tx) / (6 * h); }
  return { points, demi, pentes, pas: h };
}

/** Enveloppe une boucle déjà échantillonnée uniformément (ex. piste d'essai) en `PointsCircuit`. */
export function pointsCircuitPiste(pts: readonly PointRoute[], largeur: number): PointsCircuit {
  const n = pts.length, pas = n > 1 ? pts[1].s - pts[0].s : 2;
  const points = pts.map((p): PointRoute => ({ ...p }));
  const demi = new Float32Array(n); demi.fill(largeur / 2);
  const pentes = new Float32Array(n);
  for (let i = 0; i < n; i++) pentes[i] = (points[(i + 1) % n].y - points[(i + n - 1) % n].y) / (2 * pas);
  return { points, demi, pentes, pas };
}

/** Tronçons du circuit, un par portion nommée ; le dernier rejoint le premier. */
export function tronconsCircuit(t: TraceCircuit, c = lireTrace(t)): { routes: TronconRoute[]; noeuds: NoeudMonde[] } {
  const n = c.points.length, routes: TronconRoute[] = [], noeuds: NoeudMonde[] = t.portions.map(([i, nom], id) => ({ id, x: c.points[i].x, z: c.points[i].z, y: c.points[i].y, nom, rayon: 0, voie: "passage" }));
  t.portions.forEach(([i0, nom, v], k) => {
    const suite = (k + 1) % t.portions.length, i1 = suite ? t.portions[suite][0] : n, l = i1 - i0 + 1, de = (i: number) => (i0 + i) % n, s0 = c.points[i0].s;
    const points = Array.from({ length: l }, (_, i): PointRoute => ({ ...c.points[de(i)], s: i * c.pas })), demi = Float32Array.from({ length: l }, (_, i) => c.demi[de(i)]), creux = t.cuvettes.find((q) => q.i0 <= i1 && q.i1 >= i0);
    const piste: PisteRoute = { i0, s0, demi, pentes: Float32Array.from({ length: l }, (_, i) => c.pentes[de(i)]), ...(t.karting ? { vibreurs: VIBREURS_KART } : t.abords ? { vibreurs: VIBREURS_PETIT_CIRCUIT } : {}) };
    if (creux) piste.cuvette = { cote: creux.cote, d0: creux.d0, d1: creux.d1, pente: Float32Array.from({ length: l }, (_, i) => (creux.pente[i0 + i - creux.i0] ?? 0) / 1000) };
    const sur = () => Float32Array.from(demi, (d) => d - LARGEUR_BASE / 2);
    routes.push({ id: `circuit-${k}`, nom, zone: nom, points, largeur: LARGEUR_BASE, voies: 1, sensUnique: true, vitesseMax: v, surface: "bitume", niveau: 0, importance: 1, noeudDepart: k, noeudArrivee: suite, surLargeurD: sur(), surLargeurG: sur(), piste });
  });
  return { routes, noeuds };
}

/** Creux (m, négatif) ajouté au dévers à `d` mètres de l'axe : la bande de béton relevée d'un virage en cuvette. */
export const creuxPiste = (p: PisteRoute, i: number, t: number, d: number): number => {
  const c = p.cuvette; if (!c || d * c.cote <= c.d0) return 0;
  return -melange(c.pente[i], c.pente[i + 1], t) * (Math.min(d * c.cote, c.d1) - c.d0);
};
/** Altitude de l'axe entre deux points : courbe cubique, donc une pente continue sous les roues. */
export const altitudePiste = (r: TronconRoute, i: number, t: number): number => {
  const a = r.points[i], b = r.points[i + 1], h = b.s - a.s, m0 = r.piste!.pentes[i] * h, m1 = r.piste!.pentes[i + 1] * h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a.y + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b.y + (t3 - t2) * m1;
};

/** Écart (m) du bord de piste à la glissière, par point et par côté : une bande d'herbe étroite, plus large à l'extérieur des virages serrés. */
export function reculRails(c: PointsCircuit, cote: 1 | -1): Float32Array {
  const ext = c.points.map((p) => { const k = -p.courbure * cote; return 2.6 + 4.2 * lisse(0.004, 0.02, k); }), n = ext.length;
  // Le virage se dégage avant et après sa partie serrée : maximum glissant, puis fondu.
  const large = ext.map((_, i) => { let m = 0; for (let j = -8; j <= 12; j += 2) m = Math.max(m, ext[(i + j + n) % n]); return m; }); return flou(large, 10);
}

/** Demi-largeur (m) d'une voie d'accès des secours, et jeu gardé entre elle et le bout d'une glissière. */
export const DEMI_ACCES = 2.25, JEU_ACCES = 1.35;
/** Teste si (x, z) est à moins de `m` mètres de l'axe d'une voie d'accès (lignes x, z à la suite, en 1/10 m). */
export function surAcces(lignes: readonly (readonly number[])[]): (x: number, z: number, m: number) => boolean {
  const l = lignes.map((v) => { const p = v.map((q) => q / 10), xs = p.filter((_, i) => !(i % 2)), zs = p.filter((_, i) => i % 2); return { p, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; });
  return (x, z, m) => l.some(({ p, x0, x1, z0, z1 }) => {
    if (x < x0 - m || x > x1 + m || z < z0 - m || z > z1 + m) return false;
    for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], t = Math.min(1, Math.max(0, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - p[i] - dx * t, z - p[i + 1] - dz * t) < m) return true; }
    return false;
  });
}
/** Portail d'une voie d'accès : en retrait, 4,5 m derrière la ligne des glissières. Milieu, direction de la voie et abscisse sur la piste. */
export function portailAcces(c: PointsCircuit, ligne: readonly number[]): { x: number; z: number; tx: number; tz: number; s: number } {
  const R = [reculRails(c, -1), reculRails(c, 1)]; let dernier = { x: ligne[0] / 10, z: ligne[1] / 10, tx: 1, tz: 0, s: 0 };
  for (let i = 0; i + 3 < ligne.length; i += 2) {
    const ax = ligne[i] / 10, az = ligne[i + 1] / 10, dx = ligne[i + 2] / 10 - ax, dz = ligne[i + 3] / 10 - az, L = Math.hypot(dx, dz) || 1;
    for (let u = 0; u <= L; u += 0.5) {
      const x = ax + (dx * u) / L, z = az + (dz * u) / L; let m = Infinity, k = 0; for (let q = 0; q < c.points.length; q += 2) { const d = (c.points[q].x - x) ** 2 + (c.points[q].z - z) ** 2; if (d < m) { m = d; k = q; } }
      const p = c.points[k], lat = (x - p.x) * -p.tz + (z - p.z) * p.tx; dernier = { x, z, tx: dx / L, tz: dz / L, s: p.s };
      if (Math.abs(lat) >= c.demi[k] + R[lat > 0 ? 1 : 0][k] + 4.5) return dernier;
    }
  }
  return dernier;
}

/** Glissières continues des deux côtés, ouvertes au droit des aires et des voies d'accès. Un pan recule jusqu'à la piste voisine : il est retiré. */
export function railsCircuit(c: PointsCircuit, routes: readonly TronconRoute[], sol: (x: number, z: number) => number, bord: (x: number, z: number) => number, acces: readonly (readonly number[])[] = []): SegmentRail[] {
  const barre = surAcces(acces), large = DEMI_ACCES + JEU_ACCES;
  const out: SegmentRail[] = [], n = c.points.length, PAS = 2, sur = [new Float32Array(n), new Float32Array(n)];
  for (const r of routes) if (r.piste) for (let i = 0; i < r.points.length - 1; i++) { sur[0][r.piste.i0 + i] = r.surLargeurG![i] + LARGEUR_BASE / 2 - r.piste.demi[i]; sur[1][r.piste.i0 + i] = r.surLargeurD![i] + LARGEUR_BASE / 2 - r.piste.demi[i]; }
  for (const cote of [-1, 1] as const) {
    const recul = reculRails(c, cote), aire = sur[cote > 0 ? 1 : 0], en = (i: number) => { const p = c.points[i], d = (c.demi[i] + recul[i]) * cote; return [p.x - p.tz * d, p.z + p.tx * d] as const; };
    const ok = Array.from({ length: Math.floor(n / PAS) }, (_, k) => { const i = k * PAS, j = (i + PAS) % n; const [a, b] = [en(i), en(j)]; return aire[i] <= 0.01 && aire[j] <= 0.01 && [i, j].every((q) => bord(...en(q)) > recul[q] - 0.5) && ![0, 0.5, 1].some((t) => barre(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, large)); });
    // Aucun bout isolé entre deux ouvertures.
    if (acces.length) ok.forEach((v, k) => { if (v && !ok[(k + ok.length - 1) % ok.length] && !ok[(k + 1) % ok.length]) ok[k] = false; });
    ok.forEach((v, k) => {
      if (!v) return; const i = k * PAS, j = (i + PAS) % n, p = c.points[i], q = c.points[j], [x1, z1] = en(i), [x2, z2] = en(j), m = ok.length;
      out.push({ x1, z1, y1: sol(x1, z1), x2, z2, y2: sol(x2, z2), n1: [p.tz * cote, -p.tx * cote], n2: [q.tz * cote, -q.tx * cote], deb: !ok[(k + m - 1) % m], fin: !ok[(k + 1) % m], tx: p.tx, tz: p.tz, cote, chevron: -p.courbure * cote > 0.0095 && k % 4 === 0 });
    });
  }
  return out;
}

/** Glissières d'un petit circuit : seulement les lignes relevées sur le terrain, tournées vers la piste la plus proche. */
export function railsPoses(lignes: readonly (readonly number[])[], c: PointsCircuit, sol: (x: number, z: number) => number): SegmentRail[] {
  const out: SegmentRail[] = [];
  for (const l of lignes) {
    const p: [number, number][] = [];
    for (let i = 0; i + 3 < l.length; i += 2) { const [a, b, x, z] = [l[i] / 10, l[i + 1] / 10, l[i + 2] / 10, l[i + 3] / 10], m = Math.max(1, Math.round(Math.hypot(x - a, z - b) / 4)); for (let k = i ? 1 : 0; k <= m; k++) p.push([a + ((x - a) * k) / m, b + ((z - b) * k) / m]); }
    for (let i = 0; i + 1 < p.length; i++) {
      const [x1, z1] = p[i], [x2, z2] = p[i + 1], L = Math.hypot(x2 - x1, z2 - z1) || 1, tx = (x2 - x1) / L, tz = (z2 - z1) / L; let m = Infinity, q = c.points[0]; for (const o of c.points) { const d = (o.x - x1) ** 2 + (o.z - z1) ** 2; if (d < m) { m = d; q = o; } }
      const cote = (q.x - x1) * tz - (q.z - z1) * tx >= 0 ? 1 : -1, n: [number, number] = [tz * cote, -tx * cote];
      out.push({ x1, z1, y1: sol(x1, z1), x2, z2, y2: sol(x2, z2), n1: n, n2: n, deb: i === 0, fin: i + 2 === p.length, tx, tz, cote, chevron: false });
    }
  }
  return out;
}

/** Entrées des virages serrés abordés vite : trois panneaux à 150, 100 et 50 m, à l'extérieur. */
export function balisesFreinage(c: PointsCircuit): { i: number; cote: 1 | -1; rang: 1 | 2 | 3 }[] {
  const out: { i: number; cote: 1 | -1; rang: 1 | 2 | 3 }[] = [], n = c.points.length, serre = (i: number) => Math.abs(c.points[(i + n) % n].courbure) > 1 / 75, k = (m: number) => Math.round(m / c.pas);
  for (let i = 0; i < n; i++) {
    if (!serre(i) || serre(i - 1)) continue; let droit = true; for (let j = k(15); j < k(160); j += 3) if (Math.abs(c.points[(i - j + n) % n].courbure) > 1 / 130) { droit = false; break; }
    if (droit) for (const rang of [1, 2, 3] as const) out.push({ i: (i - k(rang * 50) + n) % n, cote: c.points[i].courbure > 0 ? -1 : 1, rang });
  }
  return out;
}

export interface ArbreMonde { x: number; z: number; e: number; pin?: boolean }
/** Lisière : des arbres un par un derrière les glissières, serrés au premier rang ; au-delà, le massif est rendu d'un bloc. */
export function lisiere(c: PointsCircuit, bois: (x: number, z: number) => boolean, libre: (x: number, z: number) => boolean, hash: (x: number, z: number) => number): ArbreMonde[] {
  const out: ArbreMonde[] = [], n = c.points.length, vus = new Set<number>(), R = [reculRails(c, -1), reculRails(c, 1)], CASE = 4.2, proche = new Map<number, number[]>(), cle = (x: number, z: number) => Math.floor(x / 30 + 4000) * 8000 + Math.floor(z / 30 + 4000);
  c.points.forEach((p, i) => { const k = cle(p.x, p.z), l = proche.get(k); if (l) l.push(i); else proche.set(k, [i]); });
  for (let i = 0; i < n; i += 2) for (const cote of [-1, 1] as const) for (const [rang, chance] of [[1.8, 0.62], [6, 0.5], [11, 0.42], [17, 0.34], [24, 0.3]] as const) {
    const p = c.points[i], h = hash(i * 1.7 + rang, cote * 3.1 + rang * 0.7); if (h > chance) continue;
    const d = (c.demi[i] + R[cote > 0 ? 1 : 0][i] + rang + hash(i, rang * cote) * 4) * cote, le = (hash(rang, i) - 0.5) * 4, x = p.x - p.tz * d + p.tx * le, z = p.z + p.tx * d + p.tz * le, k = Math.floor(x / CASE + 9000) * 20000 + Math.floor(z / CASE + 9000);
    if (vus.has(k) || !bois(x, z) || !libre(x, z)) continue;
    const pin = hash(Math.floor(x / 90), Math.floor(z / 90)) > 0.45, e = (pin ? 1.25 : 1.75) + hash(x, z) * (pin ? 0.7 : 0.9), garde = pin ? 2.1 * e : 1.4;
    // Une épingle ramène la piste derrière le rail : ni tronc ni branches basses dans les glissières d'aucun passage voisin.
    let bon = true; for (let a = -1; a <= 1 && bon; a++) for (let b = -1; b <= 1 && bon; b++) for (const q of proche.get(cle(x + a * 30, z + b * 30)) ?? []) { const o = c.points[q], lat = (x - o.x) * -o.tz + (z - o.z) * o.tx; if (Math.hypot(x - o.x, z - o.z) < c.demi[q] + R[lat > 0 ? 1 : 0][q] + garde) { bon = false; break; } }
    if (!bon) continue; vus.add(k); out.push({ x, z, e, pin });
  }
  return out;
}
