// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Petits chemins de terre : ils relient chaque habitation isolée à la route la plus proche, et quelques-unes entre elles.
 * Données pures. Le tracé suit le relief sur une maille de 5 m : la pente et une légère ondulation du coût le font tourner.
 */
import { EMPRISES_CAMPAGNE } from "./carte/reperesCampagne.ts";
import type { Obstacle } from "./chocs.ts";
import type { Carte, DonneesMonde, TronconRoute } from "./carte/types.ts";
import { facettes, localDe, type Rect, type Repere } from "./fondLieux.ts";

export interface Chemin {
  /** De l'habitation vers la route (ou vers le chemin rejoint) : axe et demi-largeur, tous les 2,5 m environ. */
  pts: { x: number; z: number; e: number }[];
  matiere: "terre" | "bitume";
  /** Ce que l'on rejoint au bout : route, ou autre chemin. */
  vers: "route" | "chemin"; route: string | null;
  x: number; z: number; r: number;
}
export const DEMI_CHEMIN = 1.5, PENTE_CHEMIN = 0.3;
/** Terre battue : [sec, pluie, roulement], comme les pistes de terre de l'île. */
export const TERRE_BATTUE = [0.58, 0.38, 0.052] as const, IMPASSE = [1, 0.65, 0.015] as const;

export interface Depart { x: number; z: number; nx: number; nz: number }
/** Résultat d'une recherche : départ (contrôle), rang du départ choisi, première maille, pas de maille en maille (0 à 8), sortie sur une route [id, bord x, z, normale x, z]. */
export type Trouve = readonly [x: number, z: number, depart: number, i: number, j: number, pas: string, sortie: readonly [string, number, number, number, number] | null];

/** Terrain pris, en repère : bâtiment, enclos, jardin… */
export interface Pris { l: Repere; rect: Rect }
interface Bouche { x: number; z: number; bx: number; bz: number; nx: number; nz: number; id: string; y: number; bonne?: boolean }

/** Côté de la fenêtre de recherche (mailles), centrée sur le départ ; pages du terrain de 64 × 64 mailles. */
const COTE = 361, INCONNU = -1e9;
/** Ondulation du coût, tabulée : elle fait serpenter le chemin sur terrain plat. */
const SIN = Float32Array.from({ length: 256 }, (_, i) => Math.sin((i * Math.PI) / 128)), ONDE = Int32Array.from({ length: 256 }, (_, j) => Math.round(26 * SIN[(j * 7) & 255]));
const MAILLE = 5, cle = (i: number, j: number) => (i + 4096) * 8192 + j + 4096;
const aDouble = (r: TronconRoute) => r.niveau === 0 && !r.sensUnique && !r.terrePlein && !r.bretelle && r.autoroute === undefined && r.voies < 4 && !r.id.startsWith("circuit-");

/** Distance signée au bord d'un rectangle (négative dedans). */
const horsRect = (p: Pris, x: number, z: number) => { const q = localDe(p.l, x, z), dx = Math.max(p.rect[0] - q.x, q.x - p.rect[1]), dz = Math.max(p.rect[2] - q.z, q.z - p.rect[3]); return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz); };

export class Reseau {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly chemins: Chemin[] = [];
  private pris = new Map<number, Pris[]>(); private ronds = new Map<number, { x: number; z: number; r: number }[]>(); private routes = new Map<number, { x: number; z: number; r: number }[]>();
  private bouches = new Map<number, Bouche[]>(); private pages = new Map<number, Float32Array>(); private cout = new Float32Array(COTE * COTE); private de = new Int32Array(COTE * COTE); private marque = new Int32Array(COTE * COTE); private tour = 0; private page: Float32Array | null = null; private numero = NaN; private segs = new Map<number, { a: Chemin["pts"][0]; b: Chemin["pts"][0]; c: Chemin }[]>(); private rejoints = new Set<number>();
  private carte: Carte; private facette: (x: number, z: number) => number;

  constructor(carte: Carte, d: DonneesMonde, facette = facettes(carte)) {
    this.carte = carte; this.facette = facette;
    for (const r of d.routes) {
      const P = r.points, L = P[P.length - 1].s, bon = aDouble(r), rA = (d.noeuds[r.noeudDepart ?? -1]?.rayon ?? 12) + 14, rB = (d.noeuds[r.noeudArrivee ?? -1]?.rayon ?? 12) + 14;
      for (let i = 0; i < P.length; i++) {
        const p = P[i], sD = r.surLargeurD?.[i] ?? 0, sG = r.surLargeurG?.[i] ?? 0; this.ranger(this.routes, { x: p.x, z: p.z, r: r.largeur / 2 + Math.max(sD, sG) + (r.niveau === 0 ? 4.2 : 22) }, 32);
        if (!bon || i % 2 || p.s < rA || L - p.s < rB) continue;
        for (const c of [-1, 1]) {
          if ((c > 0 ? sD : sG) > 0) continue; const nx = -p.tz * c, nz = p.tx * c, e = r.largeur / 2, b: Bouche = { bx: p.x + nx * e, bz: p.z + nz * e, x: p.x + nx * (e + 7), z: p.z + nz * (e + 7), nx, nz, id: r.id, y: p.y };
          const k = cle(Math.round(b.x / MAILLE), Math.round(b.z / MAILLE)), l = this.bouches.get(k); if (l) l.push(b); else this.bouches.set(k, [b]);
        }
      }
    }
  }
  private ranger<T extends { x: number; z: number; r: number }>(m: Map<number, T[]>, o: T, pas: number) { for (let i = Math.floor((o.x - o.r) / pas); i <= Math.floor((o.x + o.r) / pas); i++) for (let j = Math.floor((o.z - o.r) / pas); j <= Math.floor((o.z + o.r) / pas); j++) { const k = cle(i, j), l = m.get(k); if (l) l.push(o); else m.set(k, [o]); } }
  /** Terrains à contourner ; à annoncer avant de tracer. */
  occuper(p: Pris) { const [a, b, c, e] = p.rect, u = (a + b) / 2, w = (c + e) / 2, s = Math.sin(p.l.cap), k = Math.cos(p.l.cap); this.ranger(this.pris as Map<number, never[]>, Object.assign(p, { x: p.l.x + k * u - s * w, z: p.l.z + s * u + k * w, r: Math.hypot(b - a, e - c) / 2 + 4 }) as never, 32); this.oublierMailles(p as never); }
  private oublierMailles(o: { x: number; z: number; r: number }) { for (let i = Math.floor((o.x - o.r) / MAILLE); i <= Math.ceil((o.x + o.r) / MAILLE); i++) for (let j = Math.floor((o.z - o.r) / MAILLE); j <= Math.ceil((o.z + o.r) / MAILLE); j++) { const q = this.pages.get(cle(i >> 6, j >> 6)); if (q) q[(i & 63) * 64 + (j & 63)] = INCONNU; } }
  /** Terrain finalement laissé libre. */
  oublier(p: Pris) { for (const [k, q] of this.pris) if (q.includes(p)) this.pris.set(k, q.filter((o) => o !== p)); this.oublierMailles(p as never); }
  occuperRond(o: { x: number; z: number; r: number }) { this.ranger(this.ronds, o, 32); }

  /** Rien à moins de `marge` du point : bâtiment, jardin, enclos, équipement. */
  degage(x: number, z: number, marge: number) {
    const k = cle(Math.floor(x / 32), Math.floor(z / 32));
    for (const p of this.pris.get(k) ?? []) if (horsRect(p, x, z) < marge) return false;
    for (const o of this.ronds.get(k) ?? []) if (Math.hypot(o.x - x, o.z - z) < o.r + marge) return false;
    return true;
  }
  presRoute(x: number, z: number) { for (const o of this.routes.get(cle(Math.floor(x / 32), Math.floor(z / 32))) ?? []) if ((o.x - x) ** 2 + (o.z - z) ** 2 < o.r * o.r) return true; return false; }
  /** Altitude de la maille, ou NaN si l'on ne peut pas y passer. */
  private etat(i: number, j: number): number {
    const n = cle(i >> 6, j >> 6); if (n !== this.numero) { let q = this.pages.get(n); if (!q) this.pages.set(n, (q = new Float32Array(4096).fill(INCONNU))); this.page = q; this.numero = n; }
    const q = this.page!, k = (i & 63) * 64 + (j & 63), d = q[k]; if (d !== INCONNU) return d;
    const x = i * MAILLE, z = j * MAILLE; let y = this.facette(x, z); if (y < 3.4 || this.presRoute(x, z) || !this.degage(x, z, 2.3)) y = NaN;
    return (q[k] = y);
  }
  /** Sortie sur la route : ni glissière, ni panneau, ni marche. */
  private bonne(b: Bouche): boolean {
    if (b.bonne !== undefined) return b.bonne;
    let ok = Math.abs(this.facette(b.x, b.z) - b.y) < 1.7 && this.facette(b.x, b.z) > 3.2 && this.degage(b.x, b.z, 2) && this.degage((b.x + b.bx) / 2, (b.z + b.bz) / 2, 2);
    for (const t of [0.6, 3.5, 7]) if (ok) { const x = b.bx + b.nx * t, z = b.bz + b.nz * t; if ((this.carte.bordRoute!(x, z)) < t * 0.8 - 0.2 || !libreDeSolide(this.carte.autour(x, z), x, z, 2.6)) ok = false; }
    return (b.bonne = ok);
  }

  /** Recherches faites, dans l'ordre, et celles rangées d'avance pour cette île (`outils/poserFonds.ts`). */
  readonly trouves: (Trouve | null)[] = []; private ranges: readonly (Trouve | null)[] | null = null; private rang = 0;
  /** Le tracé rangé a servi jusqu'au bout. */
  get rejoue() { return this.ranges !== null && this.rang === this.ranges.length; }
  utiliser(l: readonly (Trouve | null)[] | null) { this.ranges = l; }
  /**
   * Trace et garde un chemin depuis l'un des `departs` (points, avec la direction de sortie). `but` : habitation à rejoindre ;
   * sinon la route ou le chemin le plus proche. `portee` : coût maximal, en mètres de plat.
   */
  tracer(departs: readonly Depart[], portee: number, but: { x: number; z: number } | null = null): Chemin | null {
    // Un seul départ différent de celui rangé : l'île a changé, on cherche pour de bon à partir de là
    const x0 = Math.round(departs[0].x), z0 = Math.round(departs[0].z); let t: Trouve | null | undefined;
    if (this.ranges) { t = this.ranges[this.rang++]; if (t === undefined || (t && (t[0] !== x0 || t[1] !== z0))) { this.ranges = null; t = undefined; } }
    if (t === undefined) t = this.chercher(departs, portee, but, x0, z0); this.trouves.push(t); if (!t) return null;
    const [, , quel, i0, j0, pas, sortie] = t, q = departs[quel], mailles = [{ x: i0 * MAILLE, z: j0 * MAILLE }]; let i = i0, j = j0; for (const c of pas) { const n = +c; i += Math.floor(n / 3) - 1; j += (n % 3) - 1; mailles.push({ x: i * MAILLE, z: j * MAILLE }); }
    const brut = [{ x: q.x, z: q.z }, { x: q.x + q.nx * 2.5, z: q.z + q.nz * 2.5 }, ...(mailles.length > 2 ? mailles.slice(1, -1) : [])];
    if (sortie) { const [, bx, bz, nx, nz] = sortie; brut.push({ x: bx + nx * 7, z: bz + nz * 7 }, { x: bx + nx * 3, z: bz + nz * 3 }, { x: bx + nx * 0.05, z: bz + nz * 0.05 }); } else { const m = mailles[mailles.length - 1]; brut.push(this.surChemin(m.x, m.z, 9) ?? m); }
    let pts = brut; for (const tours of [3, 2, 1, 0]) { pts = arrondir(brut, tours); if (this.passe(pts)) break; if (!tours) return null; }
    return this.garder(pts, "terre", sortie ? "route" : "chemin", sortie?.[0] ?? null, sortie !== null);
  }
  /** Maison tout près de la route, trop serrée pour la recherche : allée droite jusqu'à une sortie libre. */
  direct(departs: readonly Depart[]): Chemin | null {
    let m: { D: number; P: { x: number; z: number }[]; id: string } | null = null;
    for (const q of departs) for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) for (const b of this.bouches.get(cle(Math.round(q.x / MAILLE) + i, Math.round(q.z / MAILLE) + j)) ?? []) {
      const D = Math.hypot(b.bx - q.x, b.bz - q.z); if (D > (m?.D ?? 30) || (b.bx - q.x) * q.nx + (b.bz - q.z) * q.nz < 2 || (q.x - b.bx) * b.nx + (q.z - b.bz) * b.nz < D * 0.6) continue;
      let ok = true; for (const t of [1, 3.5, D - 2]) if (!libreDeSolide(this.carte.autour(b.bx + ((q.x - b.bx) * t) / D, b.bz + ((q.z - b.bz) * t) / D), b.bx + ((q.x - b.bx) * t) / D, b.bz + ((q.z - b.bz) * t) / D, 1.7)) ok = false;
      const P = arrondir([{ x: q.x, z: q.z }, { x: (q.x * 2 + b.bx) / 3, z: (q.z * 2 + b.bz) / 3 }, { x: (q.x + 2 * b.bx) / 3, z: (q.z + 2 * b.bz) / 3 }, { x: b.bx + b.nx * 0.05, z: b.bz + b.nz * 0.05 }], 0); if (ok && P.every((p, k) => this.degage(p.x, p.z, k < 3 ? -0.3 : 1.7))) m = { D, P, id: b.id };
    }
    return m && this.garder(m.P, "terre", "route", m.id, true);
  }
  private chercher(departs: readonly Depart[], portee: number, but: { x: number; z: number } | null, x0: number, z0: number): Trouve | null {
    const { cout, de, marque } = this, tour = (this.tour += 2), tas = new Tas(), D = new Map<number, Depart>(), I0 = Math.round(departs[0].x / MAILLE) - (COTE >> 1), J0 = Math.round(departs[0].z / MAILLE) - (COTE >> 1);
    const reste = (i: number, j: number) => (but ? Math.hypot(i * MAILLE - but.x, j * MAILLE - but.z) : 0);
    // marque : `tour` = maille vue, `tour + 1` = maille réglée
    for (const q of departs) {
      const x = q.x + q.nx * 3.5, z = q.z + q.nz * 3.5; if (this.facette(x, z) < 3.2) continue;
      for (let i = Math.floor(x / MAILLE); i <= Math.ceil(x / MAILLE); i++) for (let j = Math.floor(z / MAILLE); j <= Math.ceil(z / MAILLE); j++) {
        if (Number.isNaN(this.etat(i, j)) || (i * MAILLE - q.x) * q.nx + (j * MAILLE - q.z) * q.nz < 1) continue; const k = (i - I0) * COTE + j - J0, c = Math.hypot(i * MAILLE - x, j * MAILLE - z); if (marque[k] !== tour || c < cout[k]) { marque[k] = tour; cout[k] = c; D.set(k, q); de[k] = -1; tas.mettre(k, c + reste(i, j)); }
      }
    }
    // Vers une habitation : pas de détour inutile, la recherche reste dans un fuseau
    const lim = but ? Math.min(portee, 1.75 * Math.hypot(departs[0].x - but.x, departs[0].z - but.z) + 40) : portee;
    let fin = -1, sortie: Bouche | null = null;
    for (let k = tas.oter(); k >= 0; k = tas.oter()) {
      if (marque[k] === tour + 1) continue; marque[k] = tour + 1; const c = cout[k], i = Math.floor(k / COTE) + I0, j = (k % COTE) + J0, K = cle(i, j); if (c + reste(i, j) > lim) break;
      if (this.rejoints.has(K) && (!but || reste(i, j) < 26)) { fin = k; break; }
      if (!but) { const b = this.bouches.get(K)?.find((q) => this.bonne(q)); if (b) { fin = k; sortie = b; break; } }
      if (i - I0 < 1 || j - J0 < 1 || i - I0 > COTE - 2 || j - J0 > COTE - 2) continue; const y = this.etat(i, j);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        if (!a && !b) continue; const n = k + a * COTE + b; if (marque[n] === tour + 1) continue; const v = this.etat(i + a, j + b); if (Number.isNaN(v)) continue;
        if (a && b && (Number.isNaN(this.etat(i + a, j)) || Number.isNaN(this.etat(i, j + b)))) continue;
        const L = a && b ? MAILLE * Math.SQRT2 : MAILLE, p = Math.abs(v - y) / L; if (p > PENTE_CHEMIN) continue;
        const g = c + L * (1 + (p * 7) ** 2 + 0.45 * (1 + (SIN[(((i + a) * 5 + ONDE[(j + b) & 255]) & 255)]) * SIN[((j + b) * 9) & 255]));
        if (marque[n] !== tour || g < cout[n]) { marque[n] = tour; cout[n] = g; de[n] = k; tas.mettre(n, g + reste(i + a, j + b)); }
      }
    }
    if (fin < 0) return null;
    let pas = "", k = fin; for (; de[k] >= 0; k = de[k]) { const p = de[k], a = Math.floor(k / COTE) - Math.floor(p / COTE), b = (k % COTE) - (p % COTE); pas = String((a + 1) * 3 + b + 1) + pas; }
    const c = (v: number) => Math.round(v * 1000) / 1000;
    return [x0, z0, departs.indexOf(D.get(k)!), Math.floor(k / COTE) + I0, (k % COTE) + J0, pas, sortie && [sortie.id, c(sortie.bx), c(sortie.bz), c(sortie.nx), c(sortie.nz)]];
  }
  /** Le tracé arrondi ne mord sur rien ; il part de la porte même. */
  private passe(P: readonly { x: number; z: number }[]) { for (let i = 0; i < P.length; i++) if (!this.degage(P[i].x, P[i].z, Math.min(DEMI_CHEMIN + 0.35, 0.7 * Math.hypot(P[i].x - P[0].x, P[i].z - P[0].z) - 0.1))) return false; return true; }
  garder(P: readonly { x: number; z: number }[], matiere: Chemin["matiere"], vers: Chemin["vers"], route: string | null, evase: boolean, demi = DEMI_CHEMIN, plus: (s: number) => number = () => 0): Chemin {
    const n = P.length; let L = 0; const s = P.map((p, i) => (L += i ? Math.hypot(p.x - P[i - 1].x, p.z - P[i - 1].z) : 0));
    // Raccord évasé au bord de la route
    const pts = P.map((p, i) => ({ x: p.x, z: p.z, e: demi + plus(s[i]) + (evase ? 1.3 * Math.max(0, 1 - (L - s[i]) / 5) ** 2 : 0) }));
    const x = (Math.min(...P.map((p) => p.x)) + Math.max(...P.map((p) => p.x))) / 2, z = (Math.min(...P.map((p) => p.z)) + Math.max(...P.map((p) => p.z))) / 2;
    const c: Chemin = { pts, matiere, vers, route, x, z, r: Math.max(...P.map((p) => Math.hypot(p.x - x, p.z - z))) }; this.chemins.push(c);
    for (let i = 1; i < n; i++) { const a = pts[i - 1], b = pts[i], o = { a, b, c, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, r: Math.hypot(a.x - b.x, a.z - b.z) / 2 + 7 }; this.ranger(this.segs as Map<number, never[]>, o as never, 16); }
    if (matiere === "terre") for (let i = 2; i < n - 5; i++) this.rejoints.add(cle(Math.round(pts[i].x / MAILLE), Math.round(pts[i].z / MAILLE)));
    return c;
  }
  private surChemin(x: number, z: number, max: number) { let m: { x: number; z: number } | null = null, d = max; for (const { pts } of this.chemins) for (const p of pts) { const e = Math.hypot(p.x - x, p.z - z); if (e < d) { d = e; m = p; } } return m; }
  /** Un chemin traverse-t-il ce terrain ? */
  traverse({ l, rect: [x0, x1, z0, z1] }: Pris): boolean {
    const s = Math.sin(l.cap), c = Math.cos(l.cap), n = Math.ceil((x1 - x0) / 4), m = Math.ceil((z1 - z0) / 4);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = x0 + ((x1 - x0) * i) / n, w = z0 + ((z1 - z0) * j) / m, p = this.pres(l.x + c * u - s * w, l.z + s * u + c * w); if (p && p.hors < 2.5) return true; }
    return false;
  }
  /** Distance au bord du chemin le plus proche (positive dehors) ; `null` à plus de 6 m. */
  pres(x: number, z: number): { hors: number; d: number; c: Chemin } | null {
    const l = this.segs.get(cle(Math.floor(x / 16), Math.floor(z / 16))); if (!l) return null; let m: { hors: number; d: number; c: Chemin } | null = null;
    for (const { a, b, c } of l) { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(a.x + dx * t - x, a.z + dz * t - z), hors = d - a.e - (b.e - a.e) * t; if (hors < 6 && (!m || hors < m.hors)) m = { hors, d, c }; }
    return m;
  }
}

/** Aucun obstacle fixe à moins de `r` : les plantes semées sont ignorées, elles s'écartent des chemins. */
export function libreDeSolide(l: readonly Obstacle[], x: number, z: number, r: number): boolean {
  if (EMPRISES_CAMPAGNE.some(([px, pz, pr]) => Math.hypot(px - x, pz - z) < r + pr)) return false;
  for (const o of l) {
    if ("mobilier" in o && o.mobilier?.famille === "panneau") continue;
    if (o.forme === "segment") { const dx = o.x2 - o.x1, dz = o.z2 - o.z1, t = Math.max(0, Math.min(1, ((x - o.x1) * dx + (z - o.z1) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(o.x1 + dx * t - x, o.z1 + dz * t - z) < r + o.r) return false; }
    else if (o.forme === "boite") { const s = Math.sin(o.cap), c = Math.cos(o.cap), dx = o.x - x, dz = o.z - z; if (Math.hypot(Math.max(0, Math.abs(dx * c + dz * s) - o.dl), Math.max(0, Math.abs(dx * s - dz * c) - o.dL)) < r) return false; }
    else if (o.nom !== "un arbre" && o.nom !== "un rocher" && Math.hypot(o.x - x, o.z - z) < r + o.r) return false;
  }
  return true;
}

/** Coins arrondis (Chaikin), extrémités gardées, puis points tous les 2,5 m environ. */
function arrondir(P: readonly { x: number; z: number }[], tours: number): { x: number; z: number }[] {
  // Un point sur deux suffit au tracé : les marches de la maille disparaissent
  let Q = P.filter((_, i) => i < 2 || i > P.length - 4 || i % 2 === 0 || tours === 0) as { x: number; z: number }[];
  for (let t = 0; t < tours; t++) { const R = [Q[0]]; for (let i = 0; i < Q.length - 1; i++) { const a = Q[i], b = Q[i + 1]; if (i) R.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 }); if (i < Q.length - 2) R.push({ x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 }); } R.push(Q[Q.length - 1]); Q = R; }
  const out = [Q[0]]; for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], b = Q[i], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2.5); for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n }); }
  return out.filter((p, i) => i === 0 || i === out.length - 1 || Math.hypot(p.x - out[i - 1].x, p.z - out[i - 1].z) > 0.4);
}

/** Tas binaire (coût croissant). */
class Tas {
  private k: number[] = []; private c: number[] = [];
  mettre(k: number, c: number) { let i = this.k.length; this.k.push(k); this.c.push(c); while (i) { const p = (i - 1) >> 1; if (this.c[p] <= c) break; this.k[i] = this.k[p]; this.c[i] = this.c[p]; i = p; } this.k[i] = k; this.c[i] = c; }
  oter(): number { const n = this.k.length; if (!n) return -1; const r = this.k[0], k = this.k.pop()!, c = this.c.pop()!; if (n > 1) { let i = 0; for (;;) { let f = 2 * i + 1; if (f >= n - 1) break; if (f + 1 < n - 1 && this.c[f + 1] < this.c[f]) f++; if (this.c[f] >= c) break; this.k[i] = this.k[f]; this.c[i] = this.c[f]; i = f; } this.k[i] = k; this.c[i] = c; } return r; }
}

/** Carte avec ses chemins : sol roulable, plus aucune plante dessus. Les chaussées ne changent pas. */
export function avecChemins(carte: Carte, R: Reseau, facette: (x: number, z: number) => number, pluie: () => boolean): Carte {
  if (!R.chemins.length) return carte;
  /** Part de chemin en un point : 1 sur la bande, 0 au bord et au ras de la chaussée. */
  const sur = (x: number, z: number) => { const p = R.pres(x, z); if (!p || p.hors >= 0) return null; const b = carte.bordRoute!(x, z); return b < 0 ? null : { p, k: Math.min(1, -p.hors / 0.5, b / 0.8) }; };
  const dessus = (x: number, z: number, h: number, k: number) => h + (Math.max(h, facette(x, z)) - h + 0.04) * k;
  const gene = (o: Obstacle) => { if (o.forme !== undefined || (o.nom !== "un arbre" && o.nom !== "un rocher")) return false; const p = R.pres(o.x, o.z); return p !== null && p.hors < 1.2 + o.r; };
  return {
    ...carte,
    hauteurSol: (x, z, y) => { const h = carte.hauteurSol(x, z, y), s = sur(x, z); return s ? dessus(x, z, h, s.k) : h; },
    lireSol: (x, z, y) => {
      const sol = carte.lireSol(x, z, y), s = sur(x, z); if (!s) return sol; const h = carte.hauteurSol(x, z, y), [sec, humide, roulement] = s.p.c.matiere === "terre" ? TERRE_BATTUE : IMPASSE;
      // Deux ornières à peine creusées, l'herbe au milieu
      const creux = s.p.c.matiere === "terre" ? -0.025 * Math.max(0, 1 - Math.abs(s.p.d - 0.78) / 0.35) : 0;
      return { ...sol, hauteur: dessus(x, z, h, s.k) + creux * s.k, mu: pluie() ? humide : sec, roulement, gras: s.p.c.matiere === "terre" && pluie() };
    },
    autour: (x, z) => { const l = carte.autour(x, z); return R.pres(x, z) || l.some(gene) ? l.filter((o) => !gene(o)) : l; },
    plante: carte.plante && ((ix, iz) => { const p = carte.plante!(ix, iz), q = p && R.pres(p.x, p.z); return q && q.hors < 1.8 ? null : p; }),
  };
}
