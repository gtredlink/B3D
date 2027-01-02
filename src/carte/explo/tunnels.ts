// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Tunnels et tranchées couvertes d'un lieu réel : toute route de niveau négatif. Le terrain, les rues et les maisons restent au-dessus ;
 * la route passe dans un tube (chaussée, deux banquettes, parois, dalle). Fonctions pures : la physique, le terrain et le rendu lisent le même tube.
 */
import { borne } from "../../physique/maths.ts";
import type { Obstacle } from "../../chocs.ts";
import type { PointRoute, TronconRoute } from "../types.ts";

/** Hauteur libre, épaisseur de la dalle, largeur d'une banquette le long de la paroi, m. */
/** Devant une entrée, le talus s'efface sur cette longueur au droit de la chaussée, m. */
export const DEVANT = 14;
export const HAUT_TUBE = 5.2, DALLE = 0.7, BANQUETTE = 0.9;
/** Terre au-dessus de la dalle, et pente du remblai qui la couvre quand le tunnel est à fleur de sol. */
const TERRE = 0.35, TALUS = 0.5, PLAT_DESSUS = 6;

export interface Tube { r: TronconRoute; i: number; t: number; lat: number; demi: number; y: number; s: number; /** Hauteur libre ici : moins sous une rue qui passe juste au-dessus. */ haut: number }
/** Au-dessus du sol du tunnel, jusqu'où l'on est encore dedans : sous une rue basse, qui y roule n'est pas dans le tunnel. */
export const sommet = (haut: number) => haut - (haut < HAUT_TUBE ? 0 : 0.4);
export const demiTube = (r: TronconRoute) => r.largeur / 2 + BANQUETTE;
/** Une tête à l'air libre du tunnel : son plan, tourné vers l'extérieur. */
export interface Tete { x: number; z: number; y: number; /** Vers l'intérieur. */ tx: number; tz: number; demi: number; r: TronconRoute; debut: boolean }

/** Rencontre de tunnels sous terre : un fond rond couvre le coin entre leurs tubes ; `ouverte` à une fourche ou un angle, où les parois laissent place à un mur rond. */
export interface Salle { x: number; z: number; y: number; rayon: number; ouverte: boolean }

export class Tunnels {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly routes: readonly TronconRoute[]; readonly tetes: Tete[] = [];
  private cases = new Map<number, [number, number][]>();
  /** Hauteur libre à chaque point : la rue relevée au-dessus passe parfois plus bas que notre dalle, le tube s'arrête alors sous elle. */
  private hauts: number[][] = [];
  private rang = new Map<TronconRoute, number>();
  readonly salles = new Map<number, Salle>();
  constructor(routes: readonly TronconRoute[]) {
    this.routes = routes.filter((r) => r.niveau < 0);
    this.routes.forEach((r, k) => r.points.forEach((p, i) => { if (i === r.points.length - 1) return; const q = r.points[i + 1], m = r.largeur / 2 + 30; for (let a = Math.floor((Math.min(p.x, q.x) - m) / 32); a <= Math.floor((Math.max(p.x, q.x) + m) / 32); a++) for (let b = Math.floor((Math.min(p.z, q.z) - m) / 32); b <= Math.floor((Math.max(p.z, q.z) + m) / 32); b++) { const c = this.cle(a, b), l = this.cases.get(c); if (l) l.push([k, i]); else this.cases.set(c, [[k, i]]); } }));
    for (const r of this.routes) for (const debut of [true, false]) { // un bout sans nœud est une limite de tuile : le tunnel continue
      const n = debut ? r.noeudDepart : r.noeudArrivee; if (n === undefined || !routes.some((q) => q.niveau >= 0 && (q.noeudDepart === n || q.noeudArrivee === n))) continue;
      const p = r.points[debut ? 0 : r.points.length - 1], k = debut ? 1 : -1; this.tetes.push({ x: p.x, z: p.z, y: p.y, tx: p.tx * k, tz: p.tz * k, demi: demiTube(r), r, debut });
    }
    this.routes.forEach((r, k) => this.rang.set(r, k)); this.hauts = this.routes.map((r) => new Array<number>(r.points.length).fill(HAUT_TUBE)); if (!this.routes.length) return;
    const dehors = new Set<number>(), bouts = new Map<number, { r: TronconRoute; p: PointRoute; k: number }[]>();
    for (const r of routes) for (const debut of [true, false]) { const n = debut ? r.noeudDepart : r.noeudArrivee; if (n === undefined) continue; if (r.niveau >= 0) { dehors.add(n); continue; } const b = { r, p: r.points[debut ? 0 : r.points.length - 1], k: debut ? 1 : -1 }, l = bouts.get(n); if (l) l.push(b); else bouts.set(n, [b]); }
    for (const [n, l] of bouts) {
      if (l.length < 2 || dehors.has(n)) continue; const [a, b] = l, droit = l.length === 2 && (a.p.tx * b.p.tx + a.p.tz * b.p.tz) * a.k * b.k < -0.94, demi = Math.max(...l.map((q) => demiTube(q.r)));
      this.salles.set(n, { x: a.p.x, z: a.p.z, y: a.p.y, rayon: droit ? demi : demi + 2, ouverte: !droit });
    }
    for (const r of routes) if (r.niveau >= 0) for (let i = 0; i < r.points.length - 1; i++) {
      const a = r.points[i], b = r.points[i + 1], nb = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2)), m = r.largeur / 2 + 1; if (!this.cases.has(this.cle(Math.floor(a.x / 32), Math.floor(a.z / 32))) && !this.cases.has(this.cle(Math.floor(b.x / 32), Math.floor(b.z / 32)))) continue;
      for (let k = 0; k < nb; k++) { const x = a.x + ((b.x - a.x) * k) / nb, z = a.z + ((b.z - a.z) * k) / nb, y = a.y + ((b.y - a.y) * k) / nb; this.parcourir(x, z, (t) => {
        const e = y - t.y; if (Math.abs(t.lat) > t.demi + m || e < 1.5 || e > HAUT_TUBE + 0.3) return; const q = this.rang.get(t.r)!, h = this.hauts[q], P = t.r.points, S = t.s, D = t.demi + m; // en biais, la rue couvre le tube plus longtemps
        for (let j = 0; j < P.length; j++) if (Math.hypot(P[j].x - x, P[j].z - z) < D || Math.abs(P[j].s - S) < m + 1 || j === t.i || j === t.i + 1) h[j] = Math.min(h[j], Math.max(1.5, y - Math.max(P[j].y, t.y) - 0.3));
      }); }
    }
  }
  private cle(a: number, b: number) { return (a + 4096) * 8192 + b + 4096; }

  /** Tube dont l'emprise, élargie de `marge`, couvre (x, z) ; le plus bas quand deux tunnels se croisent n'est pas distingué : le plus proche de l'axe l'emporte. */
  en(x: number, z: number, marge = 0, sauf?: TronconRoute, coins = true): Tube | null { let m: Tube | null = null; this.parcourir(x, z, (t) => { if (t.r !== sauf && Math.abs(t.lat) <= t.demi + marge && (!m || Math.abs(t.lat) < Math.abs(m.lat))) m = t; }, coins); return m; }
  private parcourir(x: number, z: number, f: (t: Tube) => void, coins = false) {
    const l = this.cases.get(this.cle(Math.floor(x / 32), Math.floor(z / 32))); if (!l) return; let k0 = -1, d0 = Infinity, m: Tube | null = null;
    const clore = () => { if (m) f(m); m = null; d0 = Infinity; };
    for (const [k, i] of l) {
      if (k !== k0) { clore(); k0 = k; } const r = this.routes[k], a = r.points[i], b = r.points[i + 1], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1, brut = ((x - a.x) * dx + (z - a.z) * dz) / L2;
      const t = borne(brut, 0, 1), ex = x - a.x - dx * t, ez = z - a.z - dz * t, d = Math.hypot(ex, ez); if (d >= d0) continue; const L = Math.sqrt(L2);
      // Au-delà du premier ou du dernier point, ce n'est plus le tunnel.
      if ((brut < -0.05 / L && i === 0) || (brut > 1 + 0.05 / L && i === r.points.length - 2)) { const n = i === 0 && brut < 0 ? r.noeudDepart : r.noeudArrivee; d0 = d; const sa = coins && n !== undefined ? this.salles.get(n) : undefined; m = sa && d <= sa.rayon ? { r, i, t, lat: d, demi: sa.rayon, y: a.y + (b.y - a.y) * t, s: a.s + (b.s - a.s) * t, haut: this.hauts[k]?.[i + t] ?? HAUT_TUBE } : null; continue; }
      d0 = d; m = { r, i, t, lat: d * Math.sign(-ex * dz + ez * dx || 1), demi: demiTube(r), y: a.y + (b.y - a.y) * t, s: a.s + (b.s - a.s) * t, haut: HAUT_TUBE }; if (this.hauts.length) m.haut = Math.min(this.hauts[k][i], this.hauts[k][i + 1]);
    }
    clore();
  }
  /** Altitude que le terrain doit au moins avoir ici pour couvrir la dalle ; -Infinity loin de tout tunnel. `maille` : pas du terrain affiché. */
  dessus(x: number, z: number, maille = 0): number { let h = -Infinity; if (this.routes.length) this.parcourir(x, z, (t) => { h = Math.max(h, t.y + (t.haut < HAUT_TUBE ? t.haut + 0.2 : HAUT_TUBE + DALLE + TERRE) - TALUS * Math.max(0, Math.abs(t.lat) - t.demi - Math.max(PLAT_DESSUS, maille))); }); return h; }
  /** Le tube où se trouve qui est à l'altitude `y` ; null quand il est au-dessus, ou quand on ne sait pas. */
  dedans(x: number, z: number, y?: number, marge = 0): Tube | null { if (y === undefined || !this.routes.length) return null; const t = this.en(x, z, marge); return t && y > t.y - 6 && y < t.y + sommet(t.haut) ? t : null; }
  /** Vrai si ce point est dans le vide d'un tube : le terrain affiché n'y passe pas. */
  creux(x: number, z: number, y: number): boolean { const t = this.en(x, z, 0.5); return (t !== null && y > t.y - 0.1 && y < t.y + t.haut) || this.tetes.some((q) => { const dx = x - q.x, dz = z - q.z, a = dx * q.tx + dz * q.tz; return a <= 0 && a > -DEVANT && Math.abs(dz * q.tx - dx * q.tz) < q.demi && y > q.y + 0.4; }); }
  /** Assez près d'un tube ou d'une entrée pour que le terrain affiché puisse la boucher. */
  presque(x: number, z: number): boolean { return this.en(x, z, 6) !== null || this.tetes.some((q) => Math.hypot(x - q.x, z - q.z) < q.demi + DEVANT + 6); }

  /** Hauteur libre d'une travée. */
  hautDe(r: TronconRoute, i: number): number { const h = this.hauts[this.rang.get(r)!]; return Math.min(h[i], h[Math.min(h.length - 1, i + 1)]); }
  /** Paroi d'une travée : les parts à construire, de 0 à 1 ; ouverte là où un autre tunnel la rejoint ou passe trop près en hauteur pour un mur entre eux, au mètre près. */
  paroi(r: TronconRoute, i: number, c: 1 | -1): [number, number][] {
    const p = r.points[i], q = r.points[Math.min(r.points.length - 1, i + 1)], d = demiTube(r) * c, nb = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z))), out: [number, number][] = [];
    for (let k = 0; k < nb; k++) {
      const t = (k + 0.5) / nb, x = p.x - p.tz * d + (q.x - q.tz * d - p.x + p.tz * d) * t, z = p.z + p.tx * d + (q.z + q.tx * d - p.z - p.tx * d) * t, o = this.en(x, z, 0.3, r, false); if ((o && Math.abs(o.y - (p.y + (q.y - p.y) * t)) < 4) || [r.noeudDepart, r.noeudArrivee].some((e) => { const sa = e === undefined ? undefined : this.salles.get(e); return sa?.ouverte && Math.hypot(x - sa.x, z - sa.z) < sa.rayon; })) continue;
      const f = out[out.length - 1]; if (f && Math.abs(f[1] - k / nb) < 1e-6) f[1] = (k + 1) / nb; else out.push([k / nb, (k + 1) / nb]);
    }
    return out;
  }
  /** Mur rond d'une salle ouverte, corde par corde, là où aucun tube n'arrive. */
  murs(sa: Salle): [number, number, number, number][] {
    const nb = 32, out: [number, number, number, number][] = [], en = (k: number) => [sa.x + Math.cos((2 * Math.PI * k) / nb) * sa.rayon, sa.z + Math.sin((2 * Math.PI * k) / nb) * sa.rayon]; if (!sa.ouverte) return out;
    for (let k = 0; k < nb; k++) { const [a, b] = en(k), [c, d] = en(k + 1), m = this.en((a + c) / 2, (b + d) / 2, 0, undefined, false); if (!m || Math.abs(m.y - sa.y) > 2.5) out.push([a, b, c, d]); } return out;
  }
  /** Parois, et cloison entre les deux sens. */
  obstacles(): Obstacle[] {
    const out: Obstacle[] = [], pt = (p: PointRoute, d: number) => [p.x - p.tz * d, p.z + p.tx * d] as const;
    for (const r of this.routes) if (!r.voisine) for (let i = 0; i < r.points.length - 1; i++) for (const c of [1, -1] as const) {
      const a = r.points[i], b = r.points[i + 1], d = (demiTube(r) + 0.15) * c, [x1, z1] = pt(a, d), [x2, z2] = pt(b, d);
      for (const [u, v] of this.paroi(r, i, c)) out.push({ forme: "segment", x1: x1 + (x2 - x1) * u, z1: z1 + (z2 - z1) * u, x2: x1 + (x2 - x1) * v, z2: z1 + (z2 - z1) * v, r: 0.2, nom: "la paroi du tunnel", yMin: Math.min(a.y, b.y) - 2, yMax: Math.min(a.y, b.y) + this.hautDe(r, i) - 0.5 });
    }
    for (const r of this.routes) if (!r.voisine && r.terrePlein) for (let i = 0; i < r.points.length - 1; i++) { const a = r.points[i], b = r.points[i + 1]; out.push({ forme: "segment", x1: a.x, z1: a.z, x2: b.x, z2: b.z, r: 0.3, nom: "la cloison du tunnel", yMin: Math.min(a.y, b.y) - 2, yMax: Math.min(a.y, b.y) + this.hautDe(r, i) - 0.5 }); }
    for (const sa of this.salles.values()) for (const [x1, z1, x2, z2] of this.murs(sa)) out.push({ forme: "segment", x1, z1, x2, z2, r: 0.2, nom: "la paroi du tunnel", yMin: sa.y - 2, yMax: sa.y + HAUT_TUBE - 0.5 });
    return out;
  }
}
