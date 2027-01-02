// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Données brutes IGN + OpenStreetMap -> tuiles de 1 km (format : `src/carte/tuile.ts`). Aucun accès réseau ni disque :
 * le même code sert à l'outil hors ligne (`preparer`, toute une zone) et au jeu en direct (`convertirTuile`, une tuile seule).
 * Étapes : filtrer, fondre anneaux et chaussées doubles, réunir les nœuds trop proches, élaguer, lisser, niveler, découper.
 */
import { gareDePolygone, garesOsm, passagesPayants, type Gare } from "./peages.ts";
import { largeurPourVoies, VOIE_ACCES_MIN, voiesSelonLargeur } from "../largeurs.ts";
import { objetSain, osmSain } from "./assainir.ts";
import { enLocalite, limiteBalisee, limiteParDefaut, paysDe } from "./pays.ts";
import { versDegres, versLambert } from "./projection.ts";
import { codes, SURFACES, TAILLE_TUILE, type IndexReel, type TuileReelle } from "./tuile.ts";

export interface Brut {
  zone: { id: string; nom: string; e: number; n: number; cote: number; /** Une seule tuile, à coudre avec ses voisines converties à part. */ tuile?: boolean };
  routes: any[]; batiments: any[]; eaux: any[]; vegetation: any[]; habitations: any[]; communes: any[]; peages?: any[]; osm: any[] | null; approx?: boolean;
  relief: { x0: number; y1: number; pas: number; nx: number; ny: number; h: Float32Array };
}
type P = [number, number];
interface Noeud { x: number; z: number; y: number; anneau?: number; bord?: boolean; mort?: boolean; rayon: number; feux?: boolean; pont?: number; /** Couture entre deux tuiles : identifiant et altitude imposés. */ cle?: string; yb?: number; pb?: [number, number]; /** Couture : direction commune aux deux tuiles, et longueur sur laquelle le tracé la prend. */ tb?: [number, number, number]; /** Pente du plan tangent aux routes, selon x et z. */ px?: number; pz?: number; /** Carrefour porté par un ouvrage : pas de plateau, le sol dessous est à une autre route. */ haut?: boolean }
interface Passage { s0: number; s1: number; v: number; ici: boolean }
interface Arc { /** Hors de France : limitation affichée, et passages où elle change, d'une abscisse à l'autre ; `ici` : en localité. */ loi?: number; passages?: Passage[]; /** « Bretelle » pour le relevé officiel. */ br?: boolean; /** Écart relevé avec la chaussée opposée, m. */ sep?: number; devine?: boolean; /** Traversée d'esplanade, sans chaussée relevée. */ relais?: boolean; a: number; b: number; pts: [number, number, number][]; larg: number; voies: number; uni: boolean; niv: number; imp: number; double: boolean; surf: number; nom: string; ref: string; v: number; cle: string; mort?: boolean; ville?: boolean; terrePlein?: boolean; anneau?: boolean; fin?: [number, number, number][]; piste?: boolean }

const borne = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), lisse = (a: number, b: number, v: number) => { const t = borne((v - a) / (b - a || 1), 0, 1); return t * t * (3 - 2 * t); };
const dist = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const longueur = (p: readonly (readonly number[])[]) => { let l = 0; for (let i = 1; i < p.length; i++) l += dist(p[i], p[i - 1]); return l; };
/** Texte venu des données : lettres, chiffres et ponctuation simple seulement. */
const propre = (t: unknown) => String(t ?? "").replace(/[^\p{L}\p{N} '’.\-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 46);

/** Limite la plus haute d'une route, lue de point en point (pas constant), et les passages qui en ont une plus basse. Un passage de moins de 60 m suit son voisin. */
export function suivreLimites(pts: readonly { v: number; ici: boolean }[], L: number): [number, Passage[]] {
  const pas = L / (pts.length - 1), l: (Passage & { n: number })[] = []; pts.forEach((q, i) => { const d = l[l.length - 1], s0 = Math.max(0, (i - 0.5) * pas), s1 = Math.min(L, (i + 0.5) * pas); if (d?.v === q.v) { d.s1 = s1; d.n += +q.ici; } else l.push({ s0, s1, v: q.v, ici: false, n: +q.ici }); });
  while (l.length > 1) { let k = 0; l.forEach((q, i) => { if (q.s1 - q.s0 < l[k].s1 - l[k].s0) k = i; }); if (l[k].s1 - l[k].s0 >= 60) break; const a = l[k - 1], b = l[k + 1], g = !b || (a && a.s1 - a.s0 > b.s1 - b.s0) ? a : b; if (g === a) a.s1 = l[k].s1; else b.s0 = l[k].s0; l.splice(k, 1); if (a && b && a.v === b.v) { a.s1 = b.s1; a.n += b.n; l.splice(l.indexOf(b), 1); } }
  const haut = Math.max(...l.map((q) => q.v)); return [haut, l.filter((q) => q.v < haut).map(({ s0, s1, v, n }) => ({ s0, s1, v, ici: v <= 50 && n * pas > (s1 - s0) * 0.4 }))];
}

/** Plan y + a·x + b·z le plus proche de points (x, z, hauteur, poids) ; pente bornée, nulle là où rien ne la dit. */
export function plan(S: readonly number[][], axe?: readonly number[]): [number, number, number] {
  // Une seule route : la pente se lit le long d'elle, jamais en travers.
  if (axe) { const l = Math.hypot(axe[0], axe[1]) || 1, u = axe[0] / l, v = axe[1] / l, [y, m] = plan(S.map(([a, b, h, p]) => [a * u + b * v, 0, h, p])); return [y, m * u, m * v]; }
  let w = 0, x = 0, z = 0, y = 0; for (const [a, b, h, p] of S) { w += p; x += a * p; z += b * p; y += h * p; } if (!w) return [0, 0, 0]; x /= w; z /= w; y /= w;
  let xx = w * 0.5, zz = w * 0.5, xz = 0, xy = 0, zy = 0; for (const [a, b, h, p] of S) { const u = a - x, v = b - z, t = h - y; xx += p * u * u; zz += p * v * v; xz += p * u * v; xy += p * u * t; zy += p * v * t; }
  const d = xx * zz - xz * xz || 1; let a = (xy * zz - zy * xz) / d, b = (zy * xx - xy * xz) / d; const m = Math.hypot(a, b), M = 0.14; if (m > M) { a *= M / m; b *= M / m; }
  return [y - a * x - b * z, a, b];
}
export function reechantillonner<T extends number[]>(p: T[], nb: number): T[] {
  const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + dist(p[i], p[i - 1]));
  const L = s[s.length - 1], out: T[] = []; let k = 0;
  for (let i = 0; i <= nb; i++) { const c = (L * i) / nb; while (k < p.length - 2 && s[k + 1] < c) k++; const t = borne((c - s[k]) / (s[k + 1] - s[k] || 1), 0, 1); out.push(p[k].map((v, j) => v + (p[k + 1][j] - v) * t) as T); }
  return out;
}
/** Moyenne glissante gaussienne à bouts fixes : la fenêtre reste symétrique, donc se resserre près des extrémités. */
/** Pente qu'un profil évite, et pente moyenne admise d'un carrefour au suivant : celles des routes de moyenne montagne. */
const PENTE_VOULUE = 0.15, PENTE_NOEUDS = 0.09;
/** Courbe la plus proche des hauteurs visées (poids w) dont la courbure coûte k : système à cinq diagonales, résolu exactement. */
export function profilTendu(vise: readonly number[], w: readonly number[], k: number): number[] {
  const n = vise.length; if (n < 4) return [...vise];
  const d = w.slice(), a = new Array<number>(n).fill(0), b = new Array<number>(n).fill(0), y = vise.map((v, i) => v * w[i]);
  for (let i = 1; i < n - 1; i++) { d[i - 1] += k; d[i] += 4 * k; d[i + 1] += k; a[i - 1] -= 2 * k; a[i] -= 2 * k; b[i - 1] += k; }
  for (let i = 0; i < n; i++) {
    if (i + 1 < n) { const f = a[i] / d[i]; d[i + 1] -= f * a[i]; if (i + 2 < n) a[i + 1] -= f * b[i]; y[i + 1] -= f * y[i]; }
    if (i + 2 < n) { const f = b[i] / d[i]; d[i + 2] -= f * b[i]; y[i + 2] -= f * y[i]; }
  }
  for (let i = n - 1; i >= 0; i--) y[i] = (y[i] - (i + 1 < n ? a[i] * y[i + 1] : 0) - (i + 2 < n ? b[i] * y[i + 2] : 0)) / d[i];
  return y;
}
function adoucir(v: number[][], sigma: number): number[][] {
  const n = v.length, K = Math.ceil(sigma * 2.5);
  return v.map((q, i) => { const k = Math.min(K, i, n - 1 - i); if (!k) return q; const s = q.map(() => 0); let w = 0; for (let j = -k; j <= k; j++) { const g = Math.exp((-j * j) / (2 * sigma * sigma)); w += g; for (let c = 0; c < s.length; c++) s[c] += g * v[i + j][c]; } return s.map((c) => c / w); });
}
function projeter(p: readonly (readonly number[])[], x: number, z: number) {
  let d = Infinity, i = 0, t = 0;
  for (let k = 0; k < p.length - 1; k++) { const ax = p[k][0], az = p[k][1], dx = p[k + 1][0] - ax, dz = p[k + 1][1] - az, u = borne(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), e = Math.hypot(ax + dx * u - x, az + dz * u - z); if (e < d) { d = e; i = k; t = u; } }
  const q = p[i].map((v, j) => v + (p[i + 1][j] - v) * t); return { d, i, t, q, s: longueur(p.slice(0, i + 1)) + dist(p[i], q), tx: p[i + 1][0] - p[i][0], tz: p[i + 1][1] - p[i][1] };
}
const dansPoly = (r: readonly (readonly number[])[], x: number, z: number) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
class Grille<T> {
  private m = new Map<number, Set<T>>(); private c: number; private lim: number;
  /** `lim` : demi-côté couvert. Rien n'est rangé ni cherché au-delà, et un nombre infini ou absent est refusé. */
  constructor(c: number, lim = 25_000) { this.c = c; this.lim = lim; }
  private borner(v: number) { return Math.min(this.lim, Math.max(-this.lim, v)); }
  private k(i: number, j: number) { return (i + 5000) * 10000 + j + 5000; }
  mettre(o: T, x0: number, z0: number, x1: number, z1: number) { if (![x0, z0, x1, z1].every(Number.isFinite) || x1 < -this.lim || x0 > this.lim || z1 < -this.lim || z0 > this.lim) return; x0 = this.borner(x0); x1 = this.borner(x1); z0 = this.borner(z0); z1 = this.borner(z1); for (let i = Math.floor(x0 / this.c); i <= Math.floor(x1 / this.c); i++) for (let j = Math.floor(z0 / this.c); j <= Math.floor(z1 / this.c); j++) { const k = this.k(i, j), s = this.m.get(k); if (s) s.add(o); else this.m.set(k, new Set([o])); } }
  pres(x: number, z: number, r: number): Set<T> { const s = new Set<T>(); if (!Number.isFinite(x + z + r)) return s; x = this.borner(x); z = this.borner(z); r = Math.min(r, this.lim); for (let i = Math.floor((x - r) / this.c); i <= Math.floor((x + r) / this.c); i++) for (let j = Math.floor((z - r) / this.c); j <= Math.floor((z + r) / this.c); j++) for (const o of this.m.get(this.k(i, j)) ?? []) s.add(o); return s; }
}

/** Tuile « est_nord » d'un point Lambert-93. */
export const cleTuile = (e: number, n: number) => `${Math.floor(e / TAILLE_TUILE)}_${Math.floor(n / TAILLE_TUILE)}`;
const hacher = (...v: number[]) => { let h = 2166136261; for (const x of v) { h ^= x | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15; } return (h >>> 0) / 4294967296; };

interface Couture { s: number; de: string; vers: string; e: number; n: number; y: number; /** Pente selon l'est et le nord. */ p: [number, number]; /** Direction de la chaussée (est, nord) et longueur du raccord. */ t: [number, number, number] }
interface Bout { cle: string; y: number; p: [number, number]; t: [number, number, number] }
interface Piece { f: any; tuile: string; pts: [number, number, number][]; a?: Bout; b?: Bout }
const NATURES = new Set(["Route à 1 chaussée", "Route à 2 chaussées", "Rond-point", "Type autoroutier", "Bretelle", "Route empierrée"]);
/** Continuité d'une voie rapide là où le relevé ne dessine pas de chaussée : esplanade d'un péage, le plus souvent. Sans elle, l'autoroute s'arrête net. */
const relais = (p: any) => Boolean(p.fictif) && (p.nature === "Type autoroutier" || p.nature === "Bretelle");
const roulable = (p: any) => NATURES.has(p.nature) && p.etat_de_l_objet === "En service" && (!p.fictif || relais(p) || (p.acces_vehicule_leger === "A péage" && +p.importance <= 3)) && +p.importance <= 5 && ["Libre", "A péage"].includes(p.acces_vehicule_leger) && p.sens_de_circulation !== "Sans objet";
/** Chaussée d'autoroute à elle seule, à sens unique ; plus étroite, c'est une bretelle. */
const chaussee = (e: Arc) => e.imp === 1 && e.uni && e.voies >= 2 && e.larg >= 6;
/** Deux chaussées opposées à moins de cette distance (m, d'axe à axe) sont la même voie rapide. */
const ECART_JUMELLES = 32;
/** Sur l'esplanade d'un péage, les deux sens s'écartent bien davantage : c'est la même plateforme. */
const ECART_ESPLANADE = 96;
const estDouble = (p: any) => p.nature === "Route à 2 chaussées" || p.nature === "Type autoroutier";
/**
 * Partage des tronçons entre tuiles, en coordonnées absolues. Un carrefour appartient à la tuile qui le contient, un rond-point à celle
 * de son centre ; un tronçon entre deux tuiles est coupé une fois, à la limite mais à 40 m au moins de ses carrefours. La coupe ne dépend
 * que du tronçon lui-même (et, pour une 2×2 voies, de sa jumelle) : deux tuiles converties séparément trouvent exactement la même.
 */
export function partager(routes: readonly any[]): Piece[] {
  const cm = (v: number) => Math.round(v * 100) / 100, cleP = (q: readonly number[]) => `${Math.round(q[0] * 2)},${Math.round(q[1] * 2)}`, proprio = new Map<string, string>();
  const T = routes.map((f) => { const pts = f.geometry.coordinates.map((c: number[]) => [c[0], c[1], c[2] ?? 0]) as [number, number, number][]; if (f.properties.sens_de_circulation === "Sens inverse") pts.reverse(); return { f, pts, L: longueur(pts), coupes: [] as Couture[] }; });
  // Ronds-points : union des arcs qui se touchent.
  const pere = new Map<string, string>(), tete = (k: string): string => { let q = k; while (pere.get(q) !== q) q = pere.get(q)!; return q; }, ronds = T.filter((t) => t.f.properties.nature === "Rond-point"), par = new Map<string, typeof ronds>();
  for (const t of ronds) { const a = cleP(t.pts[0]), c = cleP(t.pts[t.pts.length - 1]); for (const k of [a, c]) if (!pere.has(k)) pere.set(k, k); pere.set(tete(a), tete(c)); }
  for (const t of ronds) { const k = tete(cleP(t.pts[0])), l = par.get(k); if (l) l.push(t); else par.set(k, [t]); }
  for (const l of par.values()) { const xs = l.flatMap((t) => t.pts.map((q) => q[0])), ys = l.flatMap((t) => t.pts.map((q) => q[1])), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); if (Math.max(x1 - x0, y1 - y0) > 120) continue; const c = cleTuile((x0 + x1) / 2, (y0 + y1) / 2); for (const t of l) for (const q of [t.pts[0], t.pts[t.pts.length - 1]]) proprio.set(cleP(q), c); }
  // 2×2 voies : les deux chaussées se partagent entre tuiles selon leur axe commun. Chacune jugée pour elle-même, elles passeraient parfois de part et d'autre
  // d'un coin de tuile, et la voie rapide se couperait en deux routes sans lien.
  const doubles = T.filter((t) => estDouble(t.f.properties) && t.f.properties.sens_de_circulation !== "Double sens").sort((p, q) => (p.f.properties.cleabs < q.f.properties.cleabs ? -1 : 1)), axes = new Map<(typeof T)[number], [number, number, number][]>();
  const cadre = new Map(doubles.map((t) => [t, [Math.min(...t.pts.map((q) => q[0])), Math.min(...t.pts.map((q) => q[1])), Math.max(...t.pts.map((q) => q[0])), Math.max(...t.pts.map((q) => q[1]))]]));
  const ecart = (t: (typeof T)[number], o: (typeof T)[number]) => (relais(t.f.properties) && relais(o.f.properties) ? ECART_ESPLANADE : ECART_JUMELLES);
  /** Chaussée opposée la plus proche d'un point. */
  const enFace = (t: (typeof T)[number], x: number, y: number, tx: number, ty: number) => { let m: { o: (typeof T)[number]; k: ReturnType<typeof projeter> } | null = null; for (const o of doubles) { const c = cadre.get(o)!, M = ecart(t, o); if (o === t || x < c[0] - M || x > c[2] + M || y < c[1] - M || y > c[3] + M || o.f.properties.position_par_rapport_au_sol !== t.f.properties.position_par_rapport_au_sol) continue; const k = projeter(o.pts, x, y); if (k.d > M || (m && m.k.d <= k.d) || (k.tx * tx + k.tz * ty) / (Math.hypot(k.tx, k.tz) * Math.hypot(tx, ty) || 1) > -0.8) continue; m = { o, k }; } return m; };
  for (const t of doubles) {
    const nb = Math.max(1, Math.ceil(t.L / 25)), q = reechantillonner(t.pts, nb), l = q.map((v, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(nb, i + 1)], m = enFace(t, v[0], v[1], b[0] - a[0], b[1] - a[1]); return [m ? (v[0] + m.k.q[0]) / 2 : v[0], m ? (v[1] + m.k.q[1]) / 2 : v[1], (i * t.L) / nb] as [number, number, number]; }); axes.set(t, l);
    for (const [v, w] of [[t.pts[0], l[0]], [t.pts[t.pts.length - 1], l[nb]]]) if (!proprio.has(cleP(v))) proprio.set(cleP(v), cleTuile(w[0], w[1]));
  }
  const en = (t: (typeof T)[number], s: number) => { let l = 0, i = 0; while (i < t.pts.length - 2 && l + dist(t.pts[i], t.pts[i + 1]) < s) { l += dist(t.pts[i], t.pts[i + 1]); i++; } const u = borne((s - l) / (dist(t.pts[i], t.pts[i + 1]) || 1), 0, 1); return t.pts[i].map((v, k) => v + (t.pts[i + 1][k] - v) * u); };
  // Altitude, pente et direction à la coupe : lues sur le tronçon entier, donc les mêmes dans les deux tuiles.
  const lireCoupe = (t: (typeof T)[number], s: number, de: string, vers: string): Couture => {
    const q = en(t, s), R = Math.min(+t.f.properties.importance === 1 ? 90 : 30, Math.max(8, s), Math.max(8, t.L - s)), S: number[][] = []; for (let k = -10; k <= 10; k++) { const v = en(t, borne(s + (k * R) / 10, 0, t.L)); S.push([v[0] - q[0], v[1] - q[1], v[2], 1]); } const pl = plan(S, [S[20][0] - S[0][0], S[20][1] - S[0][1]]);
    const w = Math.min(estDouble(t.f.properties) ? 45 : 11, s, t.L - s), u = en(t, s - w), v = en(t, s + w), l = dist(u, v) || 1;
    return { s, de, vers, e: cm(q[0]), n: cm(q[1]), y: pl[0], p: [pl[1], pl[2]], t: [(v[0] - u[0]) / l, (v[1] - u[1]) / l, estDouble(t.f.properties) ? 90 : 24] };
  };
  for (const t of T) {
    const a = t.pts[0], b = t.pts[t.pts.length - 1], A = proprio.get(cleP(a)) ?? cleTuile(a[0], a[1]), B = proprio.get(cleP(b)) ?? cleTuile(b[0], b[1]);
    // Suite des tuiles traversées, avec l'abscisse d'entrée dans chacune. Un sommet posé pile sur la limite compte comme un franchissement, sinon la tuile serait sautée.
    const suite: { k: string; s: number }[] = [{ k: A, s: 0 }], axe = axes.get(t) ?? t.pts; let l = 0;
    for (let i = 1; i < axe.length; i++) {
      const u = axe[i - 1], v = axe[i], d = axes.has(t) ? v[2] - u[2] : dist(u, v), f: number[] = []; for (const c of [0, 1]) { const m = Math.min(u[c], v[c]), M = Math.max(u[c], v[c]); for (let g = Math.floor(m / TAILLE_TUILE) + 1; g * TAILLE_TUILE <= M; g++) f.push((g * TAILLE_TUILE - u[c]) / (v[c] - u[c])); }
      f.sort((p, q) => p - q); f.forEach((x, j) => { const m = (x + (f[j + 1] ?? 1)) / 2; suite.push({ k: cleTuile(u[0] + (v[0] - u[0]) * m, u[1] + (v[1] - u[1]) * m), s: l + d * x }); }); l += d;
    }
    suite.push({ k: B, s: t.L });
    // Les incursions de moins de 80 m sont ignorées, sauf aux deux bouts.
    const garde = suite.filter((q, i) => i === 0 || i === suite.length - 1 || suite[i + 1].s - q.s >= 80), marge = Math.min(40, t.L / 2);
    for (let i = 1; i < garde.length; i++) if (garde[i].k !== garde[i - 1].k) {
      const fin = i === garde.length - 1, s = borne(fin && suite.length > 2 ? Math.min(garde[i].s, suite[suite.length - 2].s > garde[i - 1].s ? suite[suite.length - 2].s : garde[i].s) : fin ? t.L / 2 : garde[i].s, marge, t.L - marge), av = t.coupes[t.coupes.length - 1];
      if (av && s < av.s + 20) { av.vers = garde[i].k; if (av.vers === av.de) t.coupes.pop(); continue; }
      t.coupes.push(lireCoupe(t, s, garde[i - 1].k, garde[i].k));
    }
  }
  // 2×2 voies : les deux chaussées opposées sont cousues au même point, au milieu. La coupe glisse au besoin le long de l'axe, loin des bouts de tronçon des deux côtés.
  const paire = (c: Couture) => (c.de < c.vers ? c.de + c.vers : c.vers + c.de), prises = new Set<Couture>(), large = new Set<Couture>();
  for (const t of doubles) for (const c of t.coupes) {
    if (prises.has(c)) continue; let mieux: { o: (typeof T)[number]; d: Couture; k: ReturnType<typeof projeter>; s: number; note: number } | null = null;
    for (const o of doubles) if (o !== t && o.f.properties.position_par_rapport_au_sol === t.f.properties.position_par_rapport_au_sol) for (const d of o.coupes) {
      if (prises.has(d) || paire(d) !== paire(c)) continue;
      for (let g = -24; g <= 24; g++) {
        const s = c.s + g * 5; if (s < 12 || s > t.L - 12 || t.coupes.some((x) => x !== c && Math.abs(x.s - s) < 20)) continue; const q = en(t, s), u = en(t, s - 1), v = en(t, s + 1), k = projeter(o.pts, q[0], q[1]);
        if (k.d > ecart(t, o) || k.s < 12 || k.s > o.L - 12 || o.coupes.some((x) => x !== d && Math.abs(x.s - k.s) < 20) || (k.tx * (v[0] - u[0]) + k.tz * (v[1] - u[1])) / (Math.hypot(k.tx, k.tz) * Math.hypot(v[0] - u[0], v[1] - u[1]) || 1) > -0.8) continue;
        const note = Math.abs(g) * 5 + Math.abs(d.s - k.s) + k.d + [s, t.L - s, k.s, o.L - k.s].reduce((w, m) => w + Math.max(0, 40 - m), 0); if (!mieux || note < mieux.note) mieux = { o, d, k, s, note };
      }
    }
    if (!mieux) continue; const { o, d, k, s } = mieux, A = lireCoupe(t, s, c.de, c.vers), B = lireCoupe(o, k.s, d.de, d.vers), tx = A.t[0] - B.t[0], ty = A.t[1] - B.t[1], lt = Math.hypot(tx, ty) || 1;
    if (k.d > ECART_JUMELLES) large.add(c).add(d); prises.add(c); prises.add(d); Object.assign(c, A); Object.assign(d, B); c.e = d.e = cm((A.e + k.q[0]) / 2); c.n = d.n = cm((A.n + k.q[1]) / 2); c.y = d.y = (A.y + B.y) / 2; c.p = d.p = [(A.p[0] + B.p[0]) / 2, (A.p[1] + B.p[1]) / 2]; c.t = d.t = [tx / lt, ty / lt, 90];
  }
  const out: Piece[] = [];
  for (const t of T) {
    const bout = (c?: Couture): Bout | undefined => c && { cle: `${Math.round(c.e * 100)}_${Math.round(c.n * 100)}c`, y: c.y, p: c.p, t: c.t }, S = [0]; for (let i = 1; i < t.pts.length; i++) S.push(S[i - 1] + dist(t.pts[i], t.pts[i - 1]));
    for (let i = 0; i <= t.coupes.length; i++) {
      const a = t.coupes[i - 1], b = t.coupes[i], s0 = a?.s ?? 0, s1 = b?.s ?? t.L, pts = t.pts.filter((_, k) => (a ? S[k] > s0 + (large.has(a) ? 12 : 0.5) : true) && (b ? S[k] < s1 - (large.has(b) ? 12 : 0.5) : true)); 
      // Chaussées très écartées (esplanade) : chacune garde sa place jusqu'à 12 m de la couture, sinon un long biais fausse le vis-à-vis.
      const propre = (s: number) => (s > s0 + 2 && s < s1 - 2 && S.every((v) => Math.abs(v - s) > 1) ? [en(t, s) as [number, number, number]] : []);
      if (a) pts.unshift([a.e, a.n, a.y], ...(large.has(a) ? propre(s0 + 12) : [])); if (b) pts.push(...(large.has(b) ? propre(s1 - 12) : []), [b.e, b.n, b.y]); const p = t.pts[0]; out.push({ f: t.f, tuile: a?.vers ?? b?.de ?? proprio.get(cleP(p)) ?? cleTuile(p[0], p[1]), pts, a: bout(a), b: bout(b) }); }
  }
  return out;
}

/** Plus court, un passage inférieur reste une route sous un pont. */
const TUNNEL_MIN = 60, SUR_TUNNEL = 6.7;
/** Tronçons que les données disent souterrains (niveau négatif), quand la suite qu'ils forment est assez longue pour un vrai tunnel. */
function reconnaitreTunnels(l: readonly any[]): Set<any> {
  const sous = l.filter((f) => Number(f.properties.position_par_rapport_au_sol) < 0), long = new Map<any, number>(), bouts = new Map<string, any[]>(), cle = (q: number[]) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`;
  for (const f of sous) { const c = f.geometry.coordinates as number[][]; long.set(f, longueur(c as [number, number, number][])); for (const q of [c[0], c[c.length - 1]]) { const k = cle(q), m = bouts.get(k); if (m) m.push(f); else bouts.set(k, [f]); } }
  return new Set(sous.filter((f) => { const c = f.geometry.coordinates as number[][]; let L = long.get(f)!; for (const q of [c[0], c[c.length - 1]]) L += Math.max(0, ...bouts.get(cle(q))!.filter((g) => g !== f).map((g) => long.get(g)!)); return L >= TUNNEL_MIN; }));
}

export function preparer(b: Brut) {
  const seule = Boolean(b.zone.tuile), cleSeule = `${b.zone.e}_${b.zone.n}`;
  const origine = { e: b.zone.e * 1000 + b.zone.cote * 500, n: b.zone.n * 1000 + b.zone.cote * 500 }, D = b.zone.cote * 500;
  const X = (e: number) => e - origine.e, Z = (n: number) => origine.n - n, rapport: Record<string, unknown> = {};
  const { relief } = b, hBrut = (x: number, z: number) => {
    const fx = borne((x + origine.e - relief.x0) / relief.pas - 0.5, 0, relief.nx - 1.001), fz = borne((relief.y1 - (origine.n - z)) / relief.pas - 0.5, 0, relief.ny - 1.001), i = Math.floor(fx), j = Math.floor(fz), t = fx - i, u = fz - j, h = relief.h, k = j * relief.nx + i;
    return (h[k] * (1 - t) + h[k + 1] * t) * (1 - u) + (h[k + relief.nx] * (1 - t) + h[k + relief.nx + 1] * t) * u;
  };

  // ===== 1. Tronçons retenus, coupés au bord de la zone =====
  const N: Noeud[] = [], E: Arc[] = [], parCle = new Map<string, number>();
  const noeud = (x: number, z: number, bord = false) => { const k = `${Math.round(x * 2)},${Math.round(z * 2)}`; let i = parCle.get(k); if (i === undefined) { i = N.push({ x, z, y: 0, rayon: 0 }) - 1; parCle.set(k, i); } if (bord) N[i].bord = true; return i; };
  const retenus = b.routes.filter((f) => roulable(f.properties)), enTunnel = reconnaitreTunnels(retenus);
  const poser = (f: any, pts: [number, number, number][], A?: Bout, B?: Bout) => {
    if (pts.length < 2 || longueur(pts) < 0.5) return;
    const p = f.properties, empierree = p.nature === "Route empierrée", uni = p.sens_de_circulation !== "Double sens", imp = +p.importance;
    const larg = Math.max(Number(p.largeur_de_chaussee) || (relais(p) && imp === 1 && estDouble(p) ? 13.5 : 5), empierree ? 4 : uni ? 4.5 : imp <= 3 ? 6.5 : 5.5), surBord = (q: number[]) => !seule && Math.max(Math.abs(q[0]), Math.abs(q[1])) > D - 0.01;
    const couture = (q: number[], c?: Bout) => { if (!c) return noeud(q[0], q[1], surBord(q)); let i = parCle.get(c.cle); if (i === undefined) { i = N.push({ x: q[0], z: q[1], y: 0, rayon: 0, bord: true, cle: c.cle, yb: c.y, pb: [c.p[0], -c.p[1]], tb: [c.t[0], -c.t[1], c.t[2]] }) - 1; parCle.set(c.cle, i); } return i; };
    E.push({ a: couture(pts[0], A), b: couture(pts[pts.length - 1], B), pts, larg, voies: Number(p.nombre_de_voies) || voiesSelonLargeur(larg, uni, imp === 1 && estDouble(p)), devine: !Number(p.nombre_de_voies), uni, niv: enTunnel.has(f) ? -1 : Math.max(0, Number(p.position_par_rapport_au_sol) || 0), imp, double: estDouble(p), surf: empierree ? 2 : 0, nom: propre(p.nom_voie_ban_gauche ?? p.nom_voie_ban_droite), ref: propre(p.cpx_numero), v: 0, cle: String(+String(p.cleabs).replace(/\D/g, "")), relais: relais(p), anneau: p.nature === "Rond-point", piste: p.piste === true, br: p.nature === "Bretelle" });
  };
  const voisines: Arc[] = [];
  if (seule) for (const m of partager(retenus.slice().sort((p, q) => (p.properties.cleabs < q.properties.cleabs ? -1 : 1)))) {
    const pts = m.pts.map((c) => [X(c[0]), Z(c[1]), c[2]] as [number, number, number]);
    if (m.tuile === cleSeule) poser(m.f, pts, m.a, m.b);
    // Chaussées des tuiles d'à côté : seulement pour en écarter les bâtiments.
    else if (!(Number(m.f.properties.position_par_rapport_au_sol) > 0) && !enTunnel.has(m.f)) voisines.push({ fin: pts, larg: Math.max(6, Number(m.f.properties.largeur_de_chaussee) || 5) + 1, niv: 0 } as Arc);
  }
  else for (const f of retenus) {
    const pts = f.geometry.coordinates.map((c: number[]) => [X(c[0]), Z(c[1]), c[2]] as [number, number, number]); if (f.properties.sens_de_circulation === "Sens inverse") pts.reverse();
    // Morceaux intérieurs, bouts posés exactement sur le bord.
    const dedans = (q: number[]) => Math.abs(q[0]) <= D && Math.abs(q[1]) <= D, morceaux: [number, number, number][][] = []; let c: [number, number, number][] = [];
    const croise = (u: number[], v: number[]) => { let t = 1; for (const k of [0, 1]) if (Math.abs(v[k]) > D) t = Math.min(t, (Math.sign(v[k]) * D - u[k]) / (v[k] - u[k])); return u.map((q, k) => q + (v[k] - q) * t) as [number, number, number]; };
    pts.forEach((q: [number, number, number], i: number) => { const av = pts[i - 1]; if (dedans(q)) { if (av && !dedans(av)) c.push(croise(q, av)); c.push(q); } else if (av && dedans(av)) { c.push(croise(av, q)); morceaux.push(c); c = []; } });
    if (c.length) morceaux.push(c);
    for (const m of morceaux) poser(f, m);
  }
  rapport.troncons = E.length;
  const vifs = () => E.filter((e) => !e.mort);
  const incidents = () => { const m: Arc[][] = N.map(() => []); for (const e of E) if (!e.mort) { m[e.a].push(e); if (e.b !== e.a) m[e.b].push(e); } return m; };

  // Réunion de nœuds : union-find, puis arcs recollés.
  let parent: number[] = [];
  const racine = (i: number): number => { while (parent[i] !== undefined && parent[i] !== i) i = parent[i]; return i; };
  const unir = (i: number, j: number) => { i = racine(i); j = racine(j); if (i === j) return; if (N[j].anneau || (N[j].bord && !N[i].anneau)) [i, j] = [j, i]; if (N[i].anneau && N[j].anneau) return; if (N[i].bord && N[j].bord) return; parent[j] = i; };
  const recoller = () => {
    const groupes = new Map<number, number[]>(); N.forEach((n, i) => { if (!n.mort) { const r = racine(i), g = groupes.get(r); if (g) g.push(i); else groupes.set(r, [i]); } });
    for (const [r, g] of groupes) if (g.length > 1) {
      const n = N[r]; if (!n.anneau && !n.bord) { n.x = g.reduce((s, i) => s + N[i].x, 0) / g.length; n.z = g.reduce((s, i) => s + N[i].z, 0) / g.length; }
      for (const i of g) if (i !== r) { N[i].mort = true; if (N[i].feux) n.feux = true; }
    }
    for (const e of E) if (!e.mort) {
      e.a = racine(e.a); e.b = racine(e.b);
      if (e.a === e.b && longueur(e.pts) < 70) { e.mort = true; continue; }
      e.pts[0] = [N[e.a].x, N[e.a].z, e.pts[0][2]]; e.pts[e.pts.length - 1] = [N[e.b].x, N[e.b].z, e.pts[e.pts.length - 1][2]];
    }
    parent = [];
  };
  /** Coupe un arc en deux à l'abscisse s ; rend le nœud créé. */
  const couper = (e: Arc, s: number): number => {
    let l = 0, i = 0; while (i < e.pts.length - 2 && l + dist(e.pts[i], e.pts[i + 1]) < s) { l += dist(e.pts[i], e.pts[i + 1]); i++; }
    const t = borne((s - l) / (dist(e.pts[i], e.pts[i + 1]) || 1), 0, 1), q = e.pts[i].map((v, j) => v + (e.pts[i + 1][j] - v) * t) as [number, number, number], n = N.push({ x: q[0], z: q[1], y: 0, rayon: 0 }) - 1;
    E.push({ ...e, a: n, pts: [q, ...e.pts.slice(i + 1).map((p) => [...p] as [number, number, number])], cle: e.cle + "b" }); e.b = n; e.pts = [...e.pts.slice(0, i + 1), [...q]]; return n;
  };
  /** Deux chaussées opposées d'une même route : leurs demi-largeurs et un terre-plein ordinaire les séparent, davantage à trois voies qu'à deux. */
  const ecartMax = (e: Arc, f: Arc) => (e.relais && f.relais ? ECART_ESPLANADE : Math.max(19, (e.larg + f.larg) / 2 + 9));
  /** Double sens à partir de deux sens uniques opposés entre les mêmes nœuds, ou doublon supprimé. */
  const fusionner = (sepMax: number) => {
    const m = new Map<string, Arc[]>(); for (const e of vifs()) { const k = Math.min(e.a, e.b) + "," + Math.max(e.a, e.b), l = m.get(k); if (l) l.push(e); else m.set(k, [e]); }
    let nb = 0;
    for (const l of m.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const e = l[i], f = l[j]; if (e.mort || f.mort || e.niv !== f.niv) continue;
      const A = reechantillonner(e.pts, 24), F = reechantillonner(f.a === e.a ? f.pts : [...f.pts].reverse(), 24); let sep = 0, moy = 0; A.forEach((q, k) => { const d = Math.min(projeter(F, q[0], q[1]).d, dist(q, F[k])); sep = Math.max(sep, d); moy += d / 25; });
      const petit = Math.max(longueur(e.pts), longueur(f.pts)) < 70; if (sep > (e.double && f.double ? Math.max(sepMax, ecartMax(e, f) + 3) : petit ? 17 : 11)) continue;
      nb++; f.mort = true;
      if (e.uni && f.uni && f.a !== e.a) {
        const large = Math.min(e.voies, f.voies) >= 2 || Math.min(e.larg, f.larg) >= 6.9;
        e.pts = A.map((q, k) => q.map((v, c) => (v + F[k][c]) / 2) as [number, number, number]); e.uni = false; const file = Math.max(2, Math.min(4, Math.round((e.voies + f.voies) / 2))); e.voies = e.double && large ? 2 * file : 2; e.devine = Boolean(e.devine && f.devine);
        e.larg = e.voies >= 4 ? Math.max(e.imp === 1 ? 7 * file + 5 : 14, e.larg + f.larg + borne(moy - (e.larg + f.larg) / 2, 0, 3)) : borne(e.larg + f.larg, 6.5, 9); if (e.voies >= 4 && (e.imp === 1 || moy > 9 || (e.double && f.double && e.imp <= 2 && Math.max(moy, e.sep ?? 0, f.sep ?? 0) > 7.5))) e.terrePlein = true; // autoroute : toujours, même là où les deux tracés se pincent sur un nœud
        e.nom ||= f.nom; e.cle = [e.cle, f.cle].sort()[0];
      } else { e.uni = e.uni && f.uni; e.larg = Math.max(e.larg, f.larg); if (!e.uni) e.voies = Math.max(2, e.voies); }
    }
    return nb;
  };

  // ===== 2. Anneaux -> un nœud giratoire =====
  {
    const l = vifs().filter((e) => e.anneau), g = new Map<number, Arc[]>(); for (const e of l) unirBrut(e.a, e.b);
    for (const e of l) { const r = racine(e.a), q = g.get(r); if (q) q.push(e); else g.set(r, [e]); }
    parent = []; let nb = 0, laisses = 0;
    for (const arcs of g.values()) {
      const pts = arcs.flatMap((e) => reechantillonner(e.pts, Math.max(2, Math.round(longueur(e.pts) / 1.5))).slice(1)), xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, R = pts.reduce((s, p) => s + dist(p, [cx, cz]), 0) / pts.length, ec = Math.sqrt(pts.reduce((s, p) => s + (dist(p, [cx, cz]) - R) ** 2, 0) / pts.length);
      if (R > 52 || ec / R > 0.4 || pts.length < 8 || arcs.some((e) => N[e.a].bord || N[e.b].bord)) { laisses++; for (const e of arcs) e.anneau = false; continue; }
      const c = N.push({ x: cx, z: cz, y: 0, rayon: 0, anneau: borne(R, 6.5, 50) }) - 1; for (const e of arcs) { unir(c, e.a); unir(c, e.b); e.mort = true; } nb++;
    }
    recoller(); rapport.giratoires = `${nb} fondus, ${laisses} grands ou ovales laissés en rues`;
  }
  function unirBrut(i: number, j: number) { i = racine(i); j = racine(j); if (i !== j) parent[j] = i; }

  /** Point d'une chaussée en face d'un autre. Sur une esplanade, le bout dévié vers le point de couture ne compte pas. */
  const vis = (f: Arc, x: number, z: number) => { const i = f.relais && N[f.a].bord && f.pts.length > 2 ? 1 : 0, j = f.relais && N[f.b].bord && f.pts.length - i > 2 ? 1 : 0; if (!seule || !(i + j)) return projeter(f.pts, x, z); const q = projeter(f.pts.slice(i, f.pts.length - j), x, z); if (i) q.s += dist(f.pts[0], f.pts[1]); return q; };
  // ===== 3. Chaussées doubles : chaque nœud d'un côté trouve son vis-à-vis de l'autre =====
  // Écart relevé entre deux chaussées opposées, avant que les nœuds réunis ne les pincent : lui seul dit s'il y a un terre-plein.
  { const dbl = vifs().filter((e) => e.double && e.uni && e.imp > 1), cad = dbl.map((e) => { const x = e.pts.map((q) => q[0]), z = e.pts.map((q) => q[1]); return [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)]; });
    dbl.forEach((e, i) => { const l = [0.2, 0.35, 0.5, 0.65, 0.8].map((u) => { const q = reechantillonner(e.pts, 20), a = q[Math.round(u * 20)], b = q[Math.round(u * 20) - 1]; let m = Infinity; dbl.forEach((f, j) => { const c = cad[j]; if (i === j || a[0] < c[0] - 25 || a[0] > c[2] + 25 || a[1] < c[1] - 25 || a[1] > c[3] + 25) return; const k = projeter(f.pts, a[0], a[1]); if (k.d < m && (k.tx * (a[0] - b[0]) + k.tz * (a[1] - b[1])) / (Math.hypot(k.tx, k.tz) * dist(a, b) || 1) < -0.8) m = k.d; }); return m; }).filter((v) => v < 25).sort((p, q) => p - q); if (l.length) e.sep = l[l.length >> 1]; }); }
  for (let tour = 0; tour < 3; tour++) {
    const inc = incidents(), dbl = vifs().filter((e) => e.double && e.uni), liens: [number, number][] = [];
    const bouts = new Set(dbl.flatMap((e) => [e.a, e.b]));
    for (const n of bouts) {
      const P = N[n]; if (P.mort || (seule && P.bord)) continue; const miens = inc[n].filter((e) => e.double && e.uni); if (!miens.length || miens.some((e) => vifs().some((f) => f !== e && f.a === e.b && f.b === e.a && f.uni))) continue;
      const m = miens[0];
      // Cap de chaque bras : près d'une couture, un bras est dévié vers le point commun et ne dit plus le vrai cap.
      const caps = miens.map((e) => { const [q, o] = e.a === n ? [e.pts[1], e.pts[0]] : [e.pts[e.pts.length - 1], e.pts[e.pts.length - 2]], x = q[0] - o[0], z = q[1] - o[1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
      let mieux: { e: Arc; s: number; d: number } | null = null;
      for (const f of dbl) { if (f.mort || f.a === n || f.b === n || f.niv !== m.niv) continue; const q = vis(f, P.x, P.z); if (q.d > ecartMax(m, f) || Math.min(...caps.map(([x, z]) => q.tx * x + q.tz * z)) / Math.hypot(q.tx, q.tz) > -0.8) continue; if (!mieux || q.d < mieux.d) mieux = { e: f, s: q.s, d: q.d }; }
      if (!mieux) continue; const L = longueur(mieux.e.pts); if (seule && N[mieux.s < 9 ? mieux.e.a : L - mieux.s < 9 ? mieux.e.b : n].bord) continue;
      if (mieux.s < 9) liens.push([n, mieux.e.a]); else if (L - mieux.s < 9) liens.push([n, mieux.e.b]); else liens.push([n, couper(mieux.e, mieux.s)]);
    }
    for (const [i, j] of liens) unir(i, j);
    recoller(); fusionner(21);
  }

  // ===== 4. Nœuds trop proches, impasses, nœuds de passage =====
  const absorberAnneaux = () => { for (const e of vifs()) { const A = N[e.a], B = N[e.b], R = A.anneau ?? B.anneau; if (R && !(A.anneau && B.anneau) && !(A.bord || B.bord) && e.niv === 0 && dist([A.x, A.z], [B.x, B.z]) < R + 15) unir(e.a, e.b); } recoller(); fusionner(21); };
  const courts = (min: number) => { for (const e of vifs()) if (e.niv === 0 && longueur(e.pts) < min && !(N[e.a].pont && N[e.b].pont) && !(seule && (N[e.a].bord || N[e.b].bord))) unir(e.a, e.b); recoller(); fusionner(21); };
  const elaguer = (min: number) => { for (let t = 0; t < 4; t++) { const inc = incidents(); let nb = 0; for (const e of vifs()) { const bout = [e.a, e.b].some((n) => inc[n].length === 1 && !N[n].bord) && !(seule && (N[e.a].bord || N[e.b].bord)); if (bout && longueur(e.pts) < (e.surf === 2 ? 250 : min)) { e.mort = true; nb++; } } if (!nb) break; } };
  const joindre = () => {
    const inc = incidents();
    for (let n = 0; n < N.length; n++) {
      if (N[n].mort || N[n].bord || N[n].anneau || inc[n].length !== 2) continue; const [e, f] = inc[n]; if (e === f || e.mort || f.mort || e.niv !== f.niv || e.surf !== f.surf || e.uni !== f.uni || e.piste !== f.piste || (e.voies >= 4) !== (f.voies >= 4) || Math.abs(e.larg - f.larg) > 2.2) continue;
      if (e.uni && (e.a === n) === (f.a === n)) continue; if (e.a === e.b || f.a === f.b) continue;
      const [p, s] = e.b === n && (!e.uni || f.a === n) ? [e, f] : f.b === n ? [f, e] : [e, f], P = p.b === n ? p.pts : [...p.pts].reverse(), S = s.a === n ? s.pts : [...s.pts].reverse(), a = p.b === n ? p.a : p.b, z = s.a === n ? s.b : s.a, lp = longueur(P), ls = longueur(S), gros = lp >= ls ? p : s;
      if (a === z && lp + ls < 90) continue;
      e.mort = f.mort = true; N[n].mort = true;
      const u: Arc = { ...gros, mort: false, a, b: z, pts: [...P, ...S.slice(1)], larg: (p.larg * lp + s.larg * ls) / (lp + ls), imp: Math.min(p.imp, s.imp), nom: gros.nom || p.nom || s.nom, ref: gros.ref || p.ref || s.ref, cle: [p.cle, s.cle].sort()[0], double: p.double && s.double, relais: p.relais && s.relais, terrePlein: (p.terrePlein ? lp : 0) + (s.terrePlein ? ls : 0) > (lp + ls) / 2 };
      E.push(u); for (const k of [a, z]) { inc[k] = inc[k].filter((q) => q !== e && q !== f); inc[k].push(u); }
      if (N[n].feux) N[a].feux = N[a].feux || inc[a].length > 2;
    }
  };
  const marquerPonts = () => { for (const n of N) n.pont = undefined; for (const e of vifs()) if (e.niv > 0) { N[e.a].pont = e.pts[0][2]; N[e.b].pont = e.pts[e.pts.length - 1][2]; } };
  marquerPonts(); absorberAnneaux(); courts(13); elaguer(75); joindre(); marquerPonts();
  /** Direction d'un bras à une quinzaine de mètres du nœud, ou à `R` mètres. */
  const direction = (e: Arc, n: number, R = 15): P => { const p = e.a === n ? e.pts : [...e.pts].reverse(), c = N[n]; let q = p[p.length - 1]; for (let i = 1; i < p.length; i++) if (dist(p[i], [c.x, c.z]) > R) { const u = p[i - 1], d0 = dist(u, [c.x, c.z]), d1 = dist(p[i], [c.x, c.z]), t = borne((R - d0) / (d1 - d0 || 1), 0, 1); q = [u[0] + (p[i][0] - u[0]) * t, u[1] + (p[i][1] - u[1]) * t, 0]; break; } const l = dist(q, [c.x, c.z]) || 1; return [(q[0] - c.x) / l, (q[1] - c.z) / l]; };
  /**
   * Pleine voie : l'axe rapide (à terre-plein, ou une chaussée d'autoroute à part) file tout droit, le reste n'est que bretelles à sens unique,
   * ou n'importe quoi sur une autoroute à terre-plein. Ni plateau, ni coupure.
   */
  const pleineVoie = (i: number, bras: readonly Arc[], rapide: (e: Arc) => boolean) => {
    if (N[i].anneau || bras.length < 3) return false;
    // Échangeur : deux chaussées séparées que seules des bretelles quittent ou rejoignent, sur une nationale comme sur une autoroute.
    { const T = bras.filter((e) => e.terrePlein && e.double), autres = bras.filter((e) => !T.includes(e)); if (T.length === 2 && autres.every((e) => e.br && e.uni)) { const u = direction(T[0], i, 80), v = direction(T[1], i, 80); if (u[0] * v[0] + u[1] * v[1] < -0.85) return true; } }
    const axe = bras.filter((e) => (e.terrePlein && rapide(e)) || chaussee(e)), tp = axe.filter((e) => e.terrePlein);
    if (!axe.some((e) => axe.some((f) => { const u = direction(e, i, 80), v = direction(f, i, 80); return e !== f && u[0] * v[0] + u[1] * v[1] < -0.85; }))) return false;
    return bras.every((e) => axe.includes(e) || e.uni || (tp.length === 2 && tp.every((a) => a.imp === 1)));
  };
  const rayons = () => {
    const inc = incidents();
    N.forEach((n, i) => {
      if (n.mort) return; if ((seule && n.bord) || n.haut || inc[i].some((e) => e.niv < 0) || pleineVoie(i, inc[i], (e) => e.imp === 1)) { n.rayon = 0; return; } const bras = inc[i].map((e) => ({ e, d: direction(e, i) })), nb = bras.length;
      if (nb < 3 && !n.anneau) { n.rayon = 0; return; }
      let r = 0;
      for (let k = 0; k < nb; k++) for (let j = 0; j < nb; j++) if (j !== k) { const A = bras[k], B = bras[j], c = A.d[0] * B.d[0] + A.d[1] * B.d[1], s = Math.sqrt(Math.max(0, 1 - c * c)); if (c > -0.5) r = Math.max(r, ((A.e.larg / 2) * c + B.e.larg / 2) / Math.max(0.12, s)); r = Math.max(r, B.e.larg / 2); }
      if (n.anneau) { const ext = n.anneau + 4; n.rayon = borne(r + 3, ext + 6, ext + 13); } else n.rayon = borne(r + 3, 6, 21);
    });
    if (seule) for (const e of vifs()) for (const [p, q] of [[e.a, e.b], [e.b, e.a]]) if (N[p].bord) N[q].rayon = Math.min(N[q].rayon, Math.max(2.5, longueur(e.pts) * 0.8));
  };
  for (let t = 0; t < 6; t++) {
    rayons(); let nb = 0;
    for (const e of vifs()) { const A = N[e.a], B = N[e.b], L = longueur(e.pts), corde = dist([A.x, A.z], [B.x, B.z]); if (e.niv || e.a === e.b || (A.anneau && B.anneau) || (A.pont && B.pont) || !A.rayon || !B.rayon) continue; if (corde < 34 && L < 45 && L < A.rayon + B.rayon + 5) { unir(e.a, e.b); nb++; } }
    recoller(); fusionner(21); absorberAnneaux(); elaguer(75); joindre(); if (!nb) break;
  }
  // Boucles (deux bouts sur le même nœud) et paires jumelles : un nœud de passage au milieu.
  for (const e of vifs()) if (e.a === e.b) couper(e, longueur(e.pts) / 2);
  // Composantes : le réseau principal, plus l'autoroute qui traverse sans accès.
  {
    const inc = incidents(), vu = new Int32Array(N.length).fill(-1), comp: { n: number[]; l: number }[] = [];
    N.forEach((n, i) => { if (n.mort || vu[i] >= 0 || !inc[i].length) return; const c = { n: [i], l: 0 }, k = comp.push(c) - 1; vu[i] = k; for (let q = 0; q < c.n.length; q++) for (const e of inc[c.n[q]]) { c.l += longueur(e.pts) / 2; for (const m of [e.a, e.b]) if (vu[m] < 0) { vu[m] = k; c.n.push(m); } } });
    const ordre = comp.map((c, i) => ({ i, l: c.l })).sort((p, q) => q.l - p.l), garde = new Set(ordre.slice(0, 1).map((o) => o.i)); let autres = 0;
    // Une tuile seule ne sait pas ce que ses voisines raccordent : tout ce qui atteint une couture reste.
    if (seule) { const cousues = comp.map((c, i) => ({ c, i })).filter(({ c }) => c.n.some((n) => N[n].bord)); if (cousues.length) garde.clear(); for (const { i } of cousues) garde.add(i); }
    for (const e of vifs()) if (e.imp === 1) garde.add(vu[e.a]);
    for (const e of vifs()) if (!garde.has(vu[e.a])) { e.mort = true; autres += longueur(e.pts); }
    rapport.composantes = `${comp.length}, écartées ${(autres / 1000).toFixed(1)} km`;
    // Sens uniques qui mènent à un piège (bord de zone, rue réservée au bout) : rendus à double sens.
    let rendus = 0;
    for (let tour = 0; tour < 30 && vifs().length; tour++) {
      const suit = new Map<number, number[]>(), vient = new Map<number, number[]>(), mettre = (m: Map<number, number[]>, k: number, v: number) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
      for (const e of vifs()) { mettre(suit, e.a, e.b); mettre(vient, e.b, e.a); if (!e.uni) { mettre(suit, e.b, e.a); mettre(vient, e.a, e.b); } }
      const depuis = (m: Map<number, number[]>, d: number) => { const s = new Set([d]), f = [d]; for (const n of f) for (const v of m.get(n) ?? []) if (!s.has(v)) { s.add(v); f.push(v); } return s; };
      // Tuile seule : on suppose qu'on peut entrer et sortir par toute couture.
      const dehors = -1, principal = (e: Arc) => seule || vu[e.a] === ordre[0].i; if (seule) for (const n of new Set(vifs().flatMap((e) => [e.a, e.b]))) if (N[n].bord) for (const m of [suit, vient]) { mettre(m, n, dehors); mettre(m, dehors, n); }
      const centre = suit.has(dehors) ? dehors : (vifs().filter((e) => principal(e) && !e.uni).sort((p, q) => p.imp - q.imp)[0] ?? vifs()[0]).a, S = depuis(suit, centre), V = depuis(vient, centre); let nb = 0;
      for (const e of vifs()) if (e.uni && !e.piste && !chaussee(e) && !(seule && (N[e.a].bord || N[e.b].bord)) && principal(e) && !(S.has(e.a) && V.has(e.a) && S.has(e.b) && V.has(e.b))) { e.uni = false; e.voies = Math.max(2, e.voies); e.larg = Math.max(5.5, e.larg); nb++; }
      rendus += nb; if (!nb) break;
    }
    rapport.sensUniquesOuverts = rendus;
  }
  joindre(); for (const e of vifs()) if (e.a === e.b) couper(e, longueur(e.pts) / 2);
  // Un tunnel ne débouche pas au milieu d'un carrefour : il s'ouvre quelques mètres avant.
  for (const e of vifs()) if (e.niv < 0) for (const deA of [true, false]) {
    const n = deA ? e.a : e.b, libres = incidents()[n].filter((q) => q.niv >= 0); if (e.niv >= 0 || N[n].bord || !(N[n].anneau || libres.length > 1)) continue; const L = longueur(e.pts), s = (N[n].anneau ?? 0) + 14 + e.larg / 2; if (L < s + 30) { e.niv = 0; continue; }
    if (deA) { const k = E.length; couper(e, s); e.niv = 0; E[k].niv = -1; } else { const k = E.length; couper(e, L - s); E[k].niv = 0; }
  }
  // Deux routes qui se coupent sans carrefour : l'une passe au-dessus. La fusion des chaussées déplace les axes, et le tablier d'origine ne couvre plus toujours la route du dessous.
  const dessous: Arc[] = [];
  const etager = () => {
    const pontsBruts = b.routes.filter((f) => Number(f.properties.position_par_rapport_au_sol) > 0).map((f) => ({ p: f.geometry.coordinates.map((c: number[]) => [X(c[0]), Z(c[1])] as P), imp: +f.properties.importance }));
    const surPont = (e: Arc, x: number, z: number, tx: number, tz: number) => pontsBruts.some((o) => { const k = projeter(o.p, x, z); return k.d < 12 + e.larg / 2 && Math.abs(k.tx * tx + k.tz * tz) / (Math.hypot(k.tx, k.tz) || 1) > 0.94; });
    const l = vifs().filter((e) => !e.anneau), bt = l.map((e) => { const xs = e.pts.map((q) => q[0]), zs = e.pts.map((q) => q[1]); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; }), croix: { haut: Arc; bas: Arc; x: number; z: number; sin: number; cos: number }[] = [];
    for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) {
      const A = bt[i], B = bt[j]; if (A[0] > B[2] || B[0] > A[2] || A[1] > B[3] || B[1] > A[3]) continue; const e = l[i], f = l[j], communs = [e.a, e.b].filter((n) => n === f.a || n === f.b);
      for (let u = 1; u < e.pts.length; u++) for (let v = 1; v < f.pts.length; v++) {
        const a = e.pts[u - 1], c = f.pts[v - 1], dx = e.pts[u][0] - a[0], dz = e.pts[u][1] - a[1], ex = f.pts[v][0] - c[0], ez = f.pts[v][1] - c[1], det = dx * ez - dz * ex, le = Math.hypot(dx, dz), lf = Math.hypot(ex, ez), sin = Math.abs(det) / (le * lf || 1); if (sin < 0.2) continue;
        const t = ((c[0] - a[0]) * ez - (c[1] - a[1]) * ex) / det, w = ((c[0] - a[0]) * dz - (c[1] - a[1]) * dx) / det; if (t < 0 || t >= 1 || w < 0 || w >= 1) continue;
        const x = a[0] + dx * t, z = a[1] + dz * t; if (communs.some((n) => dist([N[n].x, N[n].z], [x, z]) < 12)) continue;
        const pe = e.niv || (surPont(e, x, z, dx / le, dz / le) ? 0.5 : 0), pf = f.niv || (surPont(f, x, z, ex / lf, ez / lf) ? 0.5 : 0); if ((e.niv && f.niv) || e.niv < 0 || f.niv < 0) continue;
        // Rien ne le dit : la plus grande route passe au-dessus.
        const eHaut = pe !== pf ? pe > pf : e.imp !== f.imp ? e.imp < f.imp : e.larg >= f.larg; croix.push({ haut: eHaut ? e : f, bas: eHaut ? f : e, x, z, sin, cos: Math.sqrt(1 - sin * sin) });
      }
    }
    for (const c of croix) {
      const { bas } = c; if (!dessous.includes(bas)) dessous.push(bas); const trace = [...bas.pts], portee = 26 + (bas.larg + c.haut.larg) / c.sin;
      // Toute chaussée du dessus, tant qu'elle surplombe la route du dessous : le tablier, puis ce qui le prolonge.
      const file = E.filter((e) => !e.mort && (e === c.haut || (e.cle.startsWith(c.haut.cle) && e.nom === c.haut.nom))), vus = new Set<Arc>([bas]);
      for (let e = file.shift(); e; e = file.shift()) {
        if (vus.has(e) || e.mort) continue; vus.add(e); const L = longueur(e.pts), pas = 1.5; let s0 = -1, s1 = -1;
        if (e.a === bas.a || e.a === bas.b || e.b === bas.a || e.b === bas.b) { if (e !== c.haut) continue; }
        const nb = Math.ceil(L / pas), q = reechantillonner(e.pts, nb); q.forEach((m, i) => { if (dist(m, [c.x, c.z]) < portee && projeter(trace, m[0], m[1]).d < bas.larg / 2 + 4 + (e!.larg / 2) * c.cos) { const s = (i * L) / nb; if (s0 < 0) s0 = s; s1 = s; } });
        if (s0 < 0) continue; const parA = s0 < 6, parB = s1 > L - 6;
        for (const [oui, n] of [[parA, e.a], [parB, e.b]] as const) if (oui && !N[n].bord) { N[n].haut = true; for (const g of E) if (!g.mort && !vus.has(g) && (g.a === n || g.b === n)) file.push(g); }
        if (e.niv) continue; let m = e;
        if (!parB) couper(m, s1 + 1); if (!parA) { const avant = E.length; couper(m, s0 - 1); m = E[avant]; vus.add(m); } m.niv = 1;
      }
    }
    // Un plateau de carrefour ne déborde pas sur une route qui passe dessous.
    marquerPonts(); rayons(); const inc = incidents();
    N.forEach((n, i) => { if (n.mort || !n.rayon || n.anneau || n.pont === undefined && !inc[i].some((e) => e.niv > 0)) return; for (const e of dessous) if (!e.mort && !inc[i].includes(e)) { const d = projeter(e.pts, n.x, n.z).d - e.larg / 2 - 9; if (d < n.rayon) n.rayon = d < 5 ? 0 : d; } });
  };
  etager();

  // ===== 5. Emprise bâtie, OpenStreetMap =====
  const empreintes: { r: P[]; trous: P[][]; aire: number; h: number; usage: string; nature: string; cx: number; cz: number; dehors: boolean }[] = [];
  for (const f of b.batiments) {
    const p = f.properties; if (p.etat_de_l_objet !== "En service") continue;
    for (const po of f.geometry.coordinates) { const r: P[] = po[0].map((c: number[]) => [X(c[0]), Z(c[1])]); r.pop(); let a = 0, cx = 0, cz = 0; r.forEach((q, i) => { const s = r[(i + 1) % r.length], c = q[0] * s[1] - s[0] * q[1]; a += c; cx += (q[0] + s[0]) * c; cz += (q[1] + s[1]) * c; }); if (Math.abs(a) < 1) continue; cx /= 3 * a; cz /= 3 * a; a = Math.abs(a / 2); const dehors = cx < -D || cx >= D || cz <= -D || cz > D; if (dehors && (!seule || Math.max(Math.abs(cx), Math.abs(cz)) > D + 90)) continue; const trous: P[][] = po.slice(1).map((t: number[][]) => t.slice(0, -1).map((c) => [X(c[0]), Z(c[1])] as P)); empreintes.push({ r, trous, aire: a, h: Number(p.hauteur) || (a < 60 ? 3 : 6), usage: p.usage_1 ?? "", nature: p.nature ?? "", cx, cz, dehors }); }
  }
  const gBat = new Grille<(typeof empreintes)[number]>(40, D + 600); for (const q of empreintes) if (q.aire > 40) gBat.mettre(q, q.cx, q.cz, q.cx, q.cz);
  const gOsm = new Grille<{ a: P; b: P; t: any }>(30, D + 600), feux: P[] = [], lieux: { nom: string; x: number; z: number; rang: number }[] = [];
  const enMetres = (o: { lon: number; lat: number }): P => { const [e, n] = versLambert(o.lon, o.lat); return [X(e), Z(n)]; };
  for (const o of b.osm ?? []) {
    if (o.type === "node") { const q = enMetres(o); if (o.tags?.highway === "traffic_signals") feux.push(q); if (o.tags?.place && Math.abs(q[0]) < D + 600 && Math.abs(q[1]) < D + 600) lieux.push({ nom: propre(o.tags.name), x: q[0], z: q[1], rang: { city: 1, town: 1, village: 1, suburb: 2, quarter: 2, hamlet: 2 }[String(o.tags.place)] ?? 2 }); continue; }
    if (!o.geometry || o.tags?.highway === "service") continue; const g = o.geometry.map(enMetres);
    for (let i = 1; i < g.length; i++) gOsm.mettre({ a: g[i - 1], b: g[i], t: o.tags }, Math.min(g[i][0], g[i - 1][0]), Math.min(g[i][1], g[i - 1][1]), Math.max(g[i][0], g[i - 1][0]), Math.max(g[i][1], g[i - 1][1]));
  }
  if (seule || !lieux.length) for (const h of b.habitations) { const p = h.properties, r = h.geometry.coordinates[0][0] as number[][], n = r.length - 1 || 1, nom = propre(p.toponyme), g = /Lieu-dit habité|Quartier/.exec(p.nature); if (nom && g) lieux.push({ nom: nom[0].toUpperCase() + nom.slice(1), x: X(r.slice(0, n).reduce((s, q) => s + q[0], 0) / n), z: Z(r.slice(0, n).reduce((s, q) => s + q[1], 0) / n), rang: g[0] !== "Quartier" && +p.importance <= 2 ? 1 : 2 }); }
  const pays = b.approx && seule ? paysDe(...(([lon, lat]) => [lat, lon] as const)(versDegres(origine.e, origine.n))) : undefined;
  let lies = 0, total = 0; const incV = incidents();
  for (const e of vifs()) {
    const L = longueur(e.pts), nb = Math.max(2, Math.round(L / 12)), p = reechantillonner(e.pts, nb), v: Record<string, number> = {}, s: Record<string, number> = {}, noms: Record<string, number> = {}, files: Record<string, number> = {}, lus: number[] = [], tenus: boolean[] = [], batis: boolean[] = [], dedans: Record<string, number> = {}; let bat = 0, vus = 0;
    for (let i = 0; i <= nb; i++) {
      const q = p[i], w = p[Math.min(nb, i + 1)], u = p[Math.max(0, i - 1)], tx = w[0] - u[0], tz = w[1] - u[1], lt = Math.hypot(tx, tz) || 1;
      if ([...gBat.pres(q[0], q[1], 34)].some((h) => dist([h.cx, h.cz], q) < 34)) { bat++; batis[i] = true; }
      let m: any = null, d = e.larg / 2 + 6.5; for (const g of gOsm.pres(q[0], q[1], 14)) { const k = projeter([g.a, g.b], q[0], q[1]); if (k.d < d && Math.abs(k.tx * tx + k.tz * tz) / (Math.hypot(k.tx, k.tz) * lt || 1) > 0.88) { d = k.d; m = g.t; } }
      if (m) { vus++; if (pays) { const l = limiteBalisee(m), d = enLocalite(m); if (l) lus[i] = l; if (d !== undefined) { tenus[i] = d; dedans[String(d)] = (dedans[String(d)] ?? 0) + 1; } } if (/^\d+$/.test(m.maxspeed ?? "")) v[m.maxspeed] = (v[m.maxspeed] ?? 0) + 1; if (m.highway === "living_street") v[20] = (v[20] ?? 0) + 1; if (m.surface) s[m.surface] = (s[m.surface] ?? 0) + 1; if (/^[1-8]$/.test(m.lanes ?? "")) files[m.lanes] = (files[m.lanes] ?? 0) + 1; if (m.name) noms[m.name] = (noms[m.name] ?? 0) + 1; }
    }
    const tete = (o: Record<string, number>) => Object.entries(o).sort((a, q) => q[1] - a[1])[0]?.[0];
    total += L; if (vus > nb * 0.6) lies += L; e.ville = !e.piste && e.surf === 0 && e.imp > 1 && bat / (nb + 1) > 0.3; if (pays) { const v = Object.entries(dedans).sort((a, q) => q[1] - a[1])[0]; if (v && v[1] > vus * 0.5 && !e.piste && e.surf === 0 && e.imp > 1) e.ville = v[0] === "true"; }
    e.v = Number(tete(v)) || (e.imp === 1 ? 130 : e.surf === 2 ? 50 : e.ville ? 50 : seule && e.voies >= 4 ? 110 : 80); if (pays) { const defaut = limiteParDefaut(Boolean(e.ville), e.imp === 1 && Boolean(e.uni || e.terrePlein), e.surf === 2); [e.loi, e.passages] = suivreLimites(p.map((_, i) => ({ v: lus[i] ?? defaut, ici: tenus[i] ?? Boolean(batis[i]) })), L); }
    // Nombre de voies absent du relevé officiel : celui de la carte libre, sinon la largeur a déjà tranché.
    if (e.devine && !e.relais && Number(tete(files)) && (e.uni || e.terrePlein)) { const k = Number(tete(files)); e.voies = e.terrePlein ? 2 * borne(k, 2, 4) : k; e.larg = Math.max(e.larg, e.voies * 3.5 + (e.imp === 1 ? (e.terrePlein ? 5 : 2.5) : 0)); }
    if (["sett", "paving_stones", "unhewn_cobblestone"].includes(tete(s) ?? "") && e.surf === 0) e.surf = 1;
    e.nom ||= propre(tete(noms)); e.nom = pays && !e.nom && e.ref ? e.ref : (e.nom || (e.surf === 2 ? "Chemin rural" : e.ville ? "Voie communale" : "Route de campagne")) + (e.ref && e.imp <= (pays ? 4 : 3) ? ` (${e.ref})` : ""); if (e.imp === 1) e.nom = `Autoroute ${e.ref || (seule ? "" : "A2")}`.trim();
    // Sous terre : ni rue ni trottoir ; deux chaussées réunies gardent une cloison entre elles.
    if (e.niv < 0) { e.ville = false; if (e.double && !e.uni && e.voies >= 4) e.terrePlein = true; }
    // Une voie rapide reste à chaussées séparées en traversant la ville : elle roule à 70 ou plus, ou n'a que des bretelles pour accès.
    if (e.ville && e.terrePlein && e.double && e.voies >= 4 && e.imp <= 2 && (e.v >= 70 || [e.a, e.b].some((n) => { const l = incV[n]; return l.length > 2 && pleineVoie(n, l, () => false); }))) e.ville = false;
    if (e.ville) e.terrePlein = false;
  }
  // Stop et cédez-le-passage relevés : la branche qui en porte un devient secondaire, et les règles de la carte font le reste.
  for (const o of b.osm ?? []) {
    if (o.type !== "node" || !/^(stop|give_way)$/.test(o.tags?.highway ?? "")) continue; const q = enMetres(o);
    let m: Arc | null = null, d = 4, bout = 0; for (const e of vifs()) { const k = projeter(e.pts, q[0], q[1]); if (k.d < d) { const L = longueur(e.pts); if (Math.min(k.s, L - k.s) < 30) { d = k.d; m = e; bout = k.s < L / 2 ? e.a : e.b; } } }
    if (m && !m.anneau) { const autres = vifs().filter((e) => e !== m && (e.a === bout || e.b === bout)); if (autres.length > 1) m.imp = Math.min(5, Math.max(m.imp, Math.min(...autres.map((e) => e.imp)) + 1)); }
  }
  rapport.associationOsm = `${((100 * lies) / total).toFixed(1)} % du linéaire`;

  // Deux demi-chaussées restées seules entre deux morceaux à terre-plein (sous un pont, à un péage) : elles se chevaucheraient au milieu de la voie rapide. Elles n'en font qu'une, comme leurs voisines.
  {
    const inc = incidents();
    for (const e of vifs()) {
      if (!e.uni || e.anneau || e.imp > 2 || longueur(e.pts) > 400) continue; const f = inc[e.a].find((q) => !q.mort && q !== e && q.uni && q.a === e.b && q.b === e.a), A = inc[e.a].find((q) => q.terrePlein), B = inc[e.b].find((q) => q.terrePlein); if (!f || !A || !B || A === B) continue;
      const P = reechantillonner(e.pts, 24), F = reechantillonner([...f.pts].reverse(), 24); if (P.some((q, k) => dist(q, F[k]) > ecartMax(e, f) + 3)) continue;
      f.mort = true; e.pts = P.map((q, k) => q.map((v, c) => (v + F[k][c]) / 2) as [number, number, number]); e.uni = false; e.double = true; e.voies = Math.min(A.voies, B.voies); e.terrePlein = true; e.larg = (A.larg + B.larg) / 2; e.niv = Math.max(e.niv, f.niv); e.cle = [e.cle, f.cle].sort()[0];
    }
  }
  // Une 2×2 voies garde son terre-plein : un morceau douteux entre deux morceaux qui en ont un, dans le même axe, en a un aussi.
  {
    const inc = incidents(), suite = (e: Arc, n: number) => { const d = direction(e, n); return inc[n].find((f) => { if (f === e || !f.terrePlein) return false; const g = direction(f, n); return d[0] * g[0] + d[1] * g[1] < -0.85; }); };
    for (let t = 0; t < 4; t++) { let nb = 0; for (const e of vifs()) { if (e.terrePlein || e.uni || e.voies < 4 || !e.double || e.anneau || longueur(e.pts) > 500) continue; const A = suite(e, e.a), B = suite(e, e.b); if ((A && B) || (A && seule && N[e.b].bord) || (B && seule && N[e.a].bord)) { e.terrePlein = true; e.ville = false; nb++; } } if (!nb) break; }
    N.forEach((n, i) => { if (!n.mort && n.rayon && pleineVoie(i, inc[i], (e) => e.imp === 1 || e.v >= 70)) n.rayon = 0; });
  }
  // Deux chaussées moyennées morceau par morceau : leur axe commun fait de petits crochets aux nœuds. L'axe entier est lissé d'un seul tenant,
  // chaque point ne dépendant que des 200 m qui l'entourent (même résultat d'une tuile à l'autre) ; les bretelles suivent leur nœud.
  {
    const inc = incidents(), bras = (n: number) => inc[n].filter((e) => e.terrePlein), franc = (n: number) => !N[n].mort && !N[n].bord && !N[n].rayon && !N[n].anneau && N[n].yb === undefined && bras(n).length === 2;
    const vus = new Set<Arc>(), bouge = new Map<number, P>();
    for (const e0 of vifs()) {
      if (!e0.terrePlein || vus.has(e0) || e0.a === e0.b) continue; vus.add(e0); const file: { e: Arc; sens: boolean }[] = [{ e: e0, sens: true }];
      for (const avant of [true, false]) for (;;) { const m = avant ? file[file.length - 1] : file[0], n = m.sens === avant ? m.e.b : m.e.a; if (!franc(n)) break; const f = bras(n).find((q) => q !== m.e); if (!f || vus.has(f)) break; vus.add(f); if (avant) file.push({ e: f, sens: f.a === n }); else file.unshift({ e: f, sens: f.b === n }); }
      if (file.length < 2) continue;
      // Un court morceau noté autrement que ses deux voisins, eux d'accord : même nombre de voies qu'eux.
      for (let k = 1; k + 1 < file.length; k++) { const a = file[k - 1].e, m = file[k].e, b = file[k + 1].e; if (a.voies === b.voies && m.voies !== a.voies && longueur(m.pts) < 300) { m.voies = a.voies; m.larg = Math.max(m.larg, Math.min(a.larg, b.larg)); } }
      const pts = file.flatMap(({ e, sens }, k) => (sens ? e.pts : [...e.pts].reverse()).slice(k ? 1 : 0)), cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i], pts[i - 1])); const S = cum[cum.length - 1];
      const en = (s: number): [number, number, number] => { let a = 0, b = cum.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (cum[m] <= s) a = m; else b = m; } const t = (s - cum[a]) / (cum[b] - cum[a] || 1); return [0, 1, 2].map((c) => pts[a][c] + (pts[b][c] - pts[a][c]) * t) as [number, number, number]; };
      const loin = (s: number) => { const b = s < 0 ? 0 : S, q = en(Math.min(S, Math.max(0, 2 * b - s))), o = en(b); return [2 * o[0] - q[0], 2 * o[1] - q[1]]; }; // au-delà d'un bout imposé : l'axe, retourné autour de lui
      const doux = (s: number): [number, number, number] => { const o = en(s), r = 200; let x = 0, z = 0, w = 0; for (let k = -30; k <= 30; k++) { const u = s + (k * r) / 30, q = u < 0 || u > S ? loin(u) : en(u), g = Math.exp(-((k / 30) ** 2) * 4.5); x += q[0] * g; z += q[1] * g; w += g; } return [x / w, z / w, o[2]]; };
      let s = 0; for (const { e, sens } of file) { const L = longueur(e.pts), nb = Math.max(2, Math.round(L / 10)), q = Array.from({ length: nb + 1 }, (_, i) => doux(s + (sens ? i : nb - i) * (L / nb))); s += L; e.pts = q; for (const [n, p] of [[e.a, q[0]], [e.b, q[nb]]] as const) if (franc(n)) bouge.set(n, [p[0], p[1]]); }
    }
    for (const [n, [x, z]] of bouge) { N[n].x = x; N[n].z = z; for (const e of inc[n]) for (const i of [e.a === n ? 0 : -1, e.b === n ? e.pts.length - 1 : -1]) if (i >= 0) e.pts[i] = [x, z, e.pts[i][2]]; }
  }

  // La chaussée contient ses voies (les 2,7 m du terre-plein s'ajoutent à la lecture de la tuile, comme dans donneesTuile.ts).
  for (const e of vifs()) if (e.terrePlein) e.larg = Math.max(e.larg, largeurPourVoies(e.voies) - 2.7);

  // ===== 6. Tracés finaux : lissés, pas constant, nombre pair de travées =====
  // Bout dont la place et la direction sont imposées : à une couture, celles que la tuile d'à côté prend aussi ; là où deux chaussées séparées n'en font plus qu'une,
  // chacune arrive dans sa moitié, dans l'axe de la suivante, au lieu de converger vers le milieu.
  const incT = incidents(), impose = (e: Arc, n: number): { x: number; z: number; dx: number; dz: number; D: number; libre: number } | null => {
    if (e.a === e.b) return null; const c = N[n], d = direction(e, n), vers = (x: number, z: number): P => { const l = (Math.hypot(x, z) || 1) * (x * d[0] + z * d[1] < 0 ? -1 : 1); return [x / l, z / l]; };
    if (chaussee(e) && !c.rayon) {
      const tp = incT[n].find((f) => f.terrePlein), jumelle = incT[n].find((f) => { if (f === e || !chaussee(f) || (f.a === n) === (e.a === n)) return false; const g = direction(f, n); return d[0] * g[0] + d[1] * g[1] > 0.5; });
      if (tp || jumelle) {
        const g = direction(tp ?? jumelle!, n), u = c.tb ? vers(c.tb[0], c.tb[1]) : tp ? vers(g[0], g[1]) : vers(d[0] + g[0], d[1] + g[1]), sens = e.a === n ? 1 : -1, dec = tp ? 0.75 + (tp.larg + 2.7) / 4 : 1.5 + e.larg / 2;
        return { x: c.x - u[1] * sens * dec, z: c.z + u[0] * sens * dec, dx: u[0], dz: u[1], D: 110, libre: 45 };
      }
    }
    // Bretelle : elle quitte ou rejoint la voie de droite de son côté, en la longeant ; jamais l'axe du terre-plein.
    const tps = incT[n].filter((f) => f.terrePlein);
    if (!c.rayon && !e.terrePlein && tps.length === 2) {
      const g = direction(tps[0], n), h = direction(tps[1], n), ax = vers(g[0] - h[0], g[1] - h[1]), loin = reechantillonner(e.a === n ? e.pts : [...e.pts].reverse(), 20).find((q) => dist(q, [c.x, c.z]) > 45) ?? (e.a === n ? e.pts[e.pts.length - 1] : e.pts[0]), lat = (loin[0] - c.x) * -ax[1] + (loin[1] - c.z) * ax[0], cote = Math.sign(lat) || 1;
      // Sens de la chaussée qui a cette bretelle à sa droite ; la bretelle part avec elle, ou en arrive.
      const sens = e.uni ? (e.a === n ? cote : -cote) : 1, u: P = [ax[0] * sens, ax[1] * sens], 
        // Elle part de la voie de décélération, ou finit dans la voie d'insertion, là où la chaussée a la place d'en porter une.
        porte = e.uni && tps.find((f) => (direction(f, n)[0] * u[0] + direction(f, n)[1] * u[1]) * (e.a === n ? -1 : 1) > 0), dec = (1.5 + 3.5 * borne((porte || tps[0]).voies >> 1, 2, 4) - 1.75 + (porte && porteVoie(porte, n) ? 3.5 : 0)) * cote;
      return { x: c.x - ax[1] * dec, z: c.z + ax[0] * dec, dx: u[0], dz: u[1], D: 80, libre: 35 };
    }
    // Deux tronçons qui se suivent sans carrefour : même direction au nœud, le virage s'arrondit de part et d'autre.
    if (!c.tb && !c.rayon && !c.bord && incT[n].length === 2) { const f = incT[n].find((q) => q !== e)!, g = direction(f, n), x = d[0] - g[0], z = d[1] - g[1], tourne = Math.acos(borne(-(d[0] * g[0] + d[1] * g[1]), -1, 1)); if (f.a === f.b || tourne < 0.02 || tourne > 2.4) return null; const u = vers(x, z); return { x: c.x, z: c.z, dx: u[0], dz: u[1], D: borne(tourne * 22, e.imp === 1 ? 40 : 12, e.imp === 1 ? 90 : 34), libre: 0.5 }; }
    if (!c.tb) return null; const u = vers(c.tb[0], c.tb[1]); return { x: c.x, z: c.z, dx: u[0], dz: u[1], D: c.tb[2], libre: 0.5 };
  };
  /** La chaussée à terre-plein qui part de ce nœud a la longueur d'une voie d'accès, au besoin sur plusieurs tronçons de suite. */
  const porteVoie = (e: Arc, n: number) => { let L = 0; const vus = new Set<Arc>(); for (let q: Arc | undefined = e; q && !q.niv && !vus.has(q); ) { vus.add(q); if ((L += longueur(q.pts)) > VOIE_ACCES_MIN + 2) return true; n = q.a === n ? q.b : q.a; const t: Arc[] = incT[n].filter((f) => f.terrePlein); q = !N[n].rayon && !N[n].bord && t.length === 2 ? t.find((f) => f !== q) : undefined; } return false; };
  for (const e of vifs()) {
    const iA = impose(e, e.a), iB = impose(e, e.b), fixe = (q: [number, number, number], i: ReturnType<typeof impose>): [number, number, number] => (i ? [i.x, i.z, q[2]] : q); e.pts[0] = fixe(e.pts[0], iA); e.pts[e.pts.length - 1] = fixe(e.pts[e.pts.length - 1], iB);
    const A = N[e.a], B = N[e.b], L0 = longueur(e.pts), rA = iA && iA.libre > 1 ? Math.min(iA.libre, L0 * 0.3) : seule && A.bord ? 0.5 : Math.min(Math.max(A.rayon, 5), L0 * 0.3), rB = iB && iB.libre > 1 ? Math.min(iB.libre, L0 * 0.3) : seule && B.bord ? 0.5 : Math.min(Math.max(B.rayon, 5), L0 * 0.3), n = e.pts.length;
    const p = e.pts.filter((q, i) => i === 0 || i === n - 1 || (dist(q, [A.x, A.z]) > rA && dist(q, [B.x, B.z]) > rB)), L = longueur(p), nb = Math.max(4, Math.round(L / 2));
    const sig = e.imp === 1 ? 20 : e.ville ? 3.2 : 6; let q = adoucir(reechantillonner(p, nb), sig) as [number, number, number][];
    for (const [im, deA] of [[iA, true], [iB, false]] as const) if (im) { const M = longueur(q), D = Math.min(im.D, M * 0.45); let l = 0; const S = q.map((v, i) => (l += i ? dist(v, q[i - 1]) : 0)); q = q.map((v, i) => { const u = deA ? S[i] : M - S[i], w = 1 - lisse(0, D, u); return [v[0] + (im.x + im.dx * u - v[0]) * w, v[1] + (im.z + im.dz * u - v[1]) * w, v[2]]; }); }
    let cMax = 0; const c = reechantillonner(q, Math.max(4, Math.round(L / 4))); for (let i = 2; i < c.length - 2; i++) { const a1 = Math.atan2(c[i][0] - c[i - 2][0], c[i][1] - c[i - 2][1]), a2 = Math.atan2(c[i + 2][0] - c[i][0], c[i + 2][1] - c[i][1]); cMax = Math.max(cMax, Math.abs(Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1))) / 8); }
    const L2 = longueur(q), pas = cMax > 0.035 ? 2.5 : 5; e.fin = reechantillonner(q, Math.max(8, 2 * Math.round(L2 / pas / 2)));
  }
  // Altitudes : celles que les données donnent à la chaussée elle-même (sur un pont, le tablier ; dessous, la route du dessous). Le relief n'est lu que là où elles manquent.
  const moyenne = (x: number, z: number, r: number) => { let s = hBrut(x, z); for (let k = 0; k < 8; k++) s += hBrut(x + Math.cos(k * 0.785) * r, z + Math.sin(k * 0.785) * r); return s / 9; };
  const inc = incidents(); let ecartPont = 0;
  // L'autoroute ne se plie à rien : le plateau d'un carrefour voisin s'arrête avant elle.
  const reine = (e: Arc) => (e.imp === 1 && (!e.uni || chaussee(e))) || (e.double && e.voies >= 4 && (e.v >= 90 || (e.terrePlein && e.v >= 70)));
  N.forEach((n, i) => { if (n.mort || !n.rayon || n.anneau || inc[i].some(reine)) return; for (const e of vifs()) if (reine(e) && !e.niv) { const d = projeter(e.fin!, n.x, n.z).d - e.larg / 2 - 8.5; if (d < n.rayon) n.rayon = d < 4 ? 0 : d; } });
  const releve = new Map<Arc, number[]>(); for (const e of vifs()) releve.set(e, e.fin!.map((q) => { const h = moyenne(q[0], q[1], 6); return q[2] > -90 && q[2] !== 0 && Math.abs(q[2] - h) < (e.niv < 0 ? 2500 : e.niv ? 60 : 25) ? q[2] : h; }));
  // Chaque nœud prend le plan qui passe au mieux par les chaussées qui s'y rejoignent : une route en pente le traverse sans cassure.
  const grande = (l: readonly Arc[]) => l.some(reine), hPlan = (n: Noeud, x: number, z: number) => n.y + (n.px ?? 0) * (x - n.x) + (n.pz ?? 0) * (z - n.z);
  N.forEach((n, i) => {
    if (n.mort || !inc[i].length) return; if (n.cle && n.yb !== undefined) { n.y = n.yb; [n.px, n.pz] = n.pb!; return; }
    const auto = grande(inc[i]), S: number[][] = [];
    for (const e of inc[i]) for (const deA of e.a === e.b ? [true, false] : [e.a === i]) {
      const p = e.fin!, y = releve.get(e)!, pas = longueur(p) / (p.length - 1), R = auto && reine(e) ? 90 : n.rayon + 25, nb = Math.min(p.length - 1, Math.max(2, Math.ceil(R / pas)));
      for (let k = 0; k <= nb; k++) { const j = deA ? k : p.length - 1 - k; S.push([p[j][0] - n.x, p[j][1] - n.z, y[j], (auto && !reine(e) ? 0.01 : 1) * pas * (1.05 - k / (nb + 1))]); }
    }
    // Pleine voie, ou deux chaussées qui n'en font plus qu'une : la pente suit l'axe commun.
    const fortes = auto ? inc[i].filter(reine) : inc[i]; let axe: number[] | undefined;
    if (auto || inc[i].length === 2) { axe = [0, 0]; for (const e of fortes) { let [dx, dz] = direction(e, i); if (dx * axe[0] + dz * axe[1] < 0) { dx = -dx; dz = -dz; } axe[0] += dx; axe[1] += dz; } }
    const [y, px, pz] = plan(S, axe); n.y = y; [n.px, n.pz] = n.anneau ? [0, 0] : [px, pz]; if (n.anneau) n.y = S.reduce((s, q) => s + q[2] * q[3], 0) / S.reduce((s, q) => s + q[3], 0);
    if (n.pont) ecartPont = Math.max(ecartPont, Math.abs(n.pont - moyenne(n.x, n.z, 8)));
  });
  // Carrefours qui se touchent : une seule hauteur, sinon le sol ferait une marche de l'un à l'autre.
  const proches: [Noeud, Noeud, number][] = []; N.forEach((A, i) => { if (A.mort || !inc[i].length) return; for (let k = 0; k < i; k++) { const B = N[k]; if (B.mort || !(A.rayon || B.rayon) || !inc[k].length) continue; const libre = dist([A.x, A.z], [B.x, B.z]) - A.rayon - B.rayon; if (libre < 40) proches.push([A, B, Math.max(0, libre - 6) * PENTE_VOULUE]); } });
  const rapprocher = () => { for (const [A, B, admis] of proches) { const de = A.y - B.y, dx = B.x - A.x, dz = B.z - A.z, trop = Math.abs(de) - admis - Math.max(Math.abs((A.px ?? 0) * dx + (A.pz ?? 0) * dz), Math.abs((B.px ?? 0) * dx + (B.pz ?? 0) * dz)); if (trop > 0) { const s = Math.sign(de) * trop, fA = seule && A.bord ? 0 : A.pont !== undefined ? 0.1 : 1, fB = seule && B.bord ? 0 : B.pont !== undefined ? 0.1 : 1; if (!(fA + fB)) continue; A.y -= (s * fA) / (fA + fB); B.y += (s * fB) / (fA + fB); } } };
  for (let t = 0; t < 200; t++, rapprocher()) for (const e of vifs()) { const A = N[e.a], B = N[e.b], L = Math.max(4, longueur(e.fin!) - A.rayon - B.rayon), trop = Math.abs(A.y - B.y) - L * (b.approx ? PENTE_NOEUDS : PENTE_VOULUE); if (trop > 0) { const s = Math.sign(A.y - B.y), fA = seule && A.bord ? 0 : A.pont !== undefined ? 0.1 : 1, fB = seule && B.bord ? 0 : B.pont !== undefined ? 0.1 : 1; if (!(fA + fB)) continue; A.y -= (s * trop * 0.5 * fA) / (fA + fB); B.y += (s * trop * 0.5 * fB) / (fA + fB); } }
  let penteMax = 0;
  const commun = new Map<Arc, (number | undefined)[]>();
  const niveler = (e: Arc) => {
    const p = e.fin!, n = p.length, L = longueur(p), pas = L / (n - 1), A = N[e.a], B = N[e.b];
    const plat = (n: Noeud, i: number) => n.rayon || (inc[i].length === 1 && !n.bord ? 7 : 0), RA = plat(A, e.a), RB = plat(B, e.b), tassement = Math.min(1, Math.max(L * 0.6, L - 20) / (RA + RB + 2)), rA = (RA + 1) * tassement, rB = (RB + 1) * tassement;
    const brut = releve.get(e)!, raideur = ((reine(e) ? 45 : e.voies >= 4 || e.niv ? 22 : 14) / pas) ** 4, cA = A.y - brut[0], cB = B.y - brut[n - 1], port = Math.min(L * 0.5, 30 + 14 * Math.max(Math.abs(cA), Math.abs(cB)));
    const vise = brut.map((v, i) => v + cA * (1 - lisse(0, port, i * pas)) + cB * (1 - lisse(0, port, L - i * pas))), poids = vise.map(() => 1), tenu = vise.map(() => 0);
    const fixer = (i: number, y: number, w: number) => { if (w > tenu[i]) { tenu[i] = w; vise[i] = y; } };
    // Plateau d'un carrefour voisin que la chaussée traverse ou longe : le sol y est à sa hauteur, la chaussée aussi.
    if (!e.niv && !reine(e)) N.forEach((o, k) => { if (o.mort || o === A || o === B || !o.rayon || !inc[k].length) return; p.forEach((q, i) => { const d = dist(q as unknown as P, [o.x, o.z]) - o.rayon; if (d < 8) fixer(i, hPlan(o, q[0], q[1]), 1e4 * (1 - lisse(0, 8, d)) ** 2); }); });
    // Bouts : à plat sur un carrefour ; ailleurs la pente se prolonge d'un tronçon à l'autre.
    const bout = (o: Noeud, k: number, R: number, r: number, i0: number, i1: number) => {
      fixer(i0, o.y, 1e7); if (R > 0) { p.forEach((q, i) => { const s = Math.abs(i - i0) * pas; if (s <= r || (s <= r * 1.6 && dist(q as unknown as P, [o.x, o.z]) <= r)) fixer(i, hPlan(o, q[0], q[1]), 1e7); }); return; }
      const dx = p[i1][0] - p[i0][0], dz = p[i1][1] - p[i0][1], px = o.px ?? 0, pz = o.pz ?? 0;
      if (n > 6) fixer(i1, o.y + Math.hypot(px, pz) * pas * (inc[k].length < 3 || reine(e) ? Math.sign(px * dx + pz * dz) : (px * dx + pz * dz) / (Math.hypot(px, pz) * pas || 1)), 1e6);
    };
    bout(A, e.a, RA, rA, 0, 1); bout(B, e.b, RB, rB, n - 1, n - 2);
    commun.get(e)?.forEach((v, i) => { if (v !== undefined) fixer(i, v, 300); });
    // Profil en long : au plus près du terrain, avec des raccords arrondis. Trop raide, il s'en écarte.
    let y = profilTendu(vise, poids.map((v, i) => Math.max(v, tenu[i])), raideur);
    for (let t = 0; t < 10; t++) { let raide = false; for (let i = 1; i < n; i++) if (Math.abs(y[i] - y[i - 1]) > PENTE_VOULUE * pas) { raide = true; for (let k = Math.max(0, i - Math.ceil(25 / pas)); k < Math.min(n, i + Math.ceil(25 / pas)); k++) poids[k] = Math.max(1e-5, poids[k] * 0.9 ** (8 / Math.max(1, pas))); } if (!raide) break; y = profilTendu(vise, poids.map((v, i) => Math.max(v, tenu[i])), raideur); }
    p.forEach((q, i) => { q[2] = y[i]; if (i) penteMax = Math.max(penteMax, Math.abs(y[i] - y[i - 1]) / pas); });
  };
  for (const e of vifs()) niveler(e);
  // Chaussées qui se longent ou se fondent (voie des stands, bretelle, contre-allée) : le sol est commun, elles prennent la même hauteur.
  for (let t = 0; t < 3; t++) {
    const CASE = 12, grille = new Map<number, [Arc, number][]>(), cle = (x: number, z: number) => (Math.floor(x / CASE) + 2000) * 5000 + Math.floor(z / CASE) + 2000, touches = new Set<Arc>(); commun.clear();
    for (const e of vifs()) e.fin!.forEach((q, i) => { const k = cle(q[0], q[1]), l = grille.get(k); if (l) l.push([e, i]); else grille.set(k, [[e, i]]); });
    for (const e of vifs()) { const l = e.fin!.map((q): number | undefined => {
      let s = q[2], w = 1, ecart = 0; const vus = new Map<Arc, [number, number]>();
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [f, i] of grille.get(cle(q[0] + a * CASE, q[1] + b * CASE)) ?? []) { if (f === e || Math.sign(f.niv) !== Math.sign(e.niv)) continue; const d = dist(q, f.fin![i]), m = vus.get(f); if (!m || d < m[0]) vus.set(f, [d, i]); }
      for (const [f, [, i]] of vus) { let d = Infinity, y = 0; for (const k of [i - 1, i]) { const u = f.fin![k], v = f.fin![k + 1]; if (!u || !v) continue; const L2 = dist(u, v) ** 2 || 1, h = borne(((q[0] - u[0]) * (v[0] - u[0]) + (q[1] - u[1]) * (v[1] - u[1])) / L2, 0, 1), g = Math.hypot(q[0] - u[0] - (v[0] - u[0]) * h, q[1] - u[1] - (v[1] - u[1]) * h); if (g < d) { d = g; y = u[2] + (v[2] - u[2]) * h; } }
        const c = 1 - lisse(0, 3, d - (e.larg + f.larg) / 2); if (c > 0 && Math.abs(y - q[2]) < 3) { if (reine(e) && !reine(f)) continue; const g = c * (reine(f) && !reine(e) ? 60 : f.imp < e.imp ? 4 : f.imp > e.imp ? 0.1 : 1); s += g * y; w += g; ecart = Math.max(ecart, c * Math.abs(y - q[2])); } }
      return ecart > 0.04 ? s / w : undefined; });
      if (l.some((v) => v !== undefined)) { commun.set(e, l); touches.add(e); } }
    if (!touches.size) break; for (const e of touches) niveler(e);
  }
  // Gabarit sous les ponts : 4,4 m d'une chaussée à l'autre, 5,6 m au-dessus d'une voie rapide (le tablier fait 1,2 m). La route du dessous se creuse ; si c'est une voie rapide, le pont monte, quelle que soit la route qu'il porte. Deux chaussées presque à la même hauteur se rejoignent, elles ne se croisent pas.
  // Un pont qui monte entraîne la route qui le porte : 4 % de pente au plus de part et d'autre, d'un tronçon à l'autre.
  const monter = (e: Arc, h: number, sauf: Set<Arc>) => {
    const hausse = new Map<number, number>([[e.a, h], [e.b, h]]), file = [e.a, e.b], touches = new Set<Arc>([e]);
    for (let n = file.shift(); n !== undefined; n = file.shift()) for (const g of inc[n]) { if (sauf.has(g)) continue; touches.add(g); const o = g.a === n ? g.b : g.a, v = hausse.get(n)! - 0.04 * longueur(g.fin!); if (v > 0.05 && v > (hausse.get(o) ?? 0)) { hausse.set(o, v); file.push(o); } }
    for (const [n, v] of hausse) if (!(seule && N[n].bord)) N[n].y += v; for (const g of touches) niveler(g);
  };
  /** Les deux routes se croisent pour de bon : elles ne se longent pas. */
  const travers = (k: { tx: number; tz: number }, f: Arc, i: number) => { const p = f.fin!, a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], dx = c[0] - a[0], dz = c[1] - a[1]; return Math.abs(k.tx * dx + k.tz * dz) / ((Math.hypot(k.tx, k.tz) * Math.hypot(dx, dz)) || 1) < 0.93; };
  /** Sous le tablier lui-même, pas au-delà d'une culée où les deux routes se rejoignent à niveau. */
  const dedans = (e: Arc, k: { i: number; t: number }) => (k.i > 0 || k.t > 0) && (k.i < e.fin!.length - 2 || k.t < 1);
  const gabarit = (f: Arc) => (reine(f) ? 5.6 : 4.4);
  /** Où un pont touche le sol : ses deux bouts, et ceux du bout de tablier de quelques mètres qui le suit. La route qui part de là le continue, elle ne passe pas dessous. */
  const culeesDe = (e: Arc) => { const l = new Set([e.a, e.b]); for (const n of [e.a, e.b]) for (const g of inc[n]) if (g !== e && g.niv > 0 && longueur(g.fin!) < 12) l.add(g.a === n ? g.b : g.a); return l; };
  const manqueSous = (e: Arc, f: Arc) => { let m = 0; f.fin!.forEach((q, i) => { const k = projeter(e.fin!, q[0], q[1]); if (k.d < e.larg / 2 && k.q[2] - q[2] < gabarit(f) && travers(k, f, i)) m = Math.max(m, gabarit(f) - (k.q[2] - q[2])); }); return m; };
  // Trois passes au plus : un pont voisin ou une rampe relevée peut reprendre ce qu'un premier pont avait obtenu.
  for (let passe = 0, encore = true; passe < 3 && encore; passe++) { encore = false; for (const e of vifs()) if (e.niv > 0) { let manque = 0; const sous = new Set<Arc>(), culees = culeesDe(e); for (const f of vifs()) if (!f.niv && !culees.has(f.a) && !culees.has(f.b)) {
    const creux: (number | undefined)[] = []; let k0 = 0; f.fin!.forEach((q, i) => { const k = projeter(e.fin!, q[0], q[1]), libre = k.q[2] - q[2]; if (k.d < e.larg / 2 + 4 && (libre > 2.2 || b.approx || (libre > -6 && (dessous.length || dedans(e, k)) && travers(k, f, i))) && libre < gabarit(f)) { creux[i] = gabarit(f) - libre; k0 = Math.max(k0, gabarit(f) - libre); } }); if (k0 < (passe ? 0.3 : 0.001)) continue; encore = true;
    if (reine(f)) manque = Math.max(manque, k0); else {
      // La descente s'étale à 7 % de part et d'autre : pas de cuvette sous le tablier.
      const pas = longueur(f.fin!) / Math.max(1, f.fin!.length - 1), rampe = (i: number, j: number) => { const v = (creux[i - j] ?? 0) - 0.07 * pas; if (v > (creux[i] ?? 0)) creux[i] = v; };
      for (let i = 1; i < f.fin!.length; i++) rampe(i, 1); for (let i = f.fin!.length - 2; i >= 0; i--) rampe(i, -1);
      const deja = commun.get(f); commun.set(f, f.fin!.map((q, i) => (creux[i] === undefined ? deja?.[i] : q[2] - creux[i]!))); niveler(f); // deux ponts de suite : le creux du premier reste
      const reste = manqueSous(e, f); if (reste > 0.5) { manque = Math.max(manque, Math.min(6, reste)); sous.add(f); }
    }
  } if (manque > 0) monter(e, manque, sous); } }
  // Au-dessus d'un tunnel : la dalle et un peu de terre tiennent sous la rue qui le croise. C'est le tunnel qui s'enfonce.
  for (const f of vifs()) if (f.niv < 0) for (const e of vifs()) {
    if (e.niv !== 0 || [e.a, e.b].some((n) => n === f.a || n === f.b)) continue; const creux: (number | undefined)[] = []; let k0 = 0;
    f.fin!.forEach((q, i) => { const k = projeter(e.fin!, q[0], q[1]), libre = k.q[2] - q[2]; if (k.d < (e.larg + f.larg) / 2 + 3 && libre < SUR_TUNNEL && (libre > 2.5 || (libre > -3 && dedans(e, k) && travers(k, f, i)))) { creux[i] = SUR_TUNNEL - libre; k0 = Math.max(k0, SUR_TUNNEL - libre); } }); if (k0 < 0.05) continue;
    const pas = longueur(f.fin!) / Math.max(1, f.fin!.length - 1), rampe = (i: number, j: number) => { const v = (creux[i - j] ?? 0) - 0.06 * pas; if (v > (creux[i] ?? 0)) creux[i] = v; }; for (let i = 1; i < f.fin!.length; i++) rampe(i, 1); for (let i = f.fin!.length - 2; i >= 0; i--) rampe(i, -1);
    const deja = commun.get(f); commun.set(f, f.fin!.map((q, i) => (creux[i] === undefined ? deja?.[i] : q[2] - creux[i]!))); niveler(f);
  }
  let sousPonts = 0, libreMin = Infinity;
  for (const e of vifs()) if (e.niv > 0) for (const f of vifs()) { if (f.niv || f.a === e.a || f.b === e.b || f.a === e.b || f.b === e.a) continue; for (const q of f.fin!) { const k = projeter(e.fin!, q[0], q[1]); if (k.d < 3) { const lib = k.q[2] - q[2]; libreMin = Math.min(libreMin, lib); sousPonts++; } } }
  rapport.ponts = `${vifs().filter((e) => e.niv > 0).length}, écart IGN/relief max ${ecartPont.toFixed(1)} m, points dessous ${sousPonts}, hauteur libre min ${libreMin.toFixed(1)} m`; rapport.penteMax = penteMax.toFixed(3);

  // Feux : le carrefour le plus proche ; un nœud à moins de trois bras n'en porte pas.
  for (const q of feux) { let m = -1, d = 38; N.forEach((n, i) => { if (n.mort || n.anneau || inc[i].length < 3) return; const e = Math.max(0, dist([n.x, n.z], q) - n.rayon * 0.5); if (e < d) { d = e; m = i; } }); if (m >= 0) N[m].feux = true; }

  // ===== 7. Bâtiments en boîtes =====
  const gRoute = new Grille<{ e: Arc; i: number }>(30, D + 3000); for (const e of vifs()) e.fin!.forEach((q, i) => { if (i) { const u = e.fin![i - 1]; gRoute.mettre({ e, i }, Math.min(u[0], q[0]), Math.min(u[1], q[1]), Math.max(u[0], q[0]), Math.max(u[1], q[1])); } });
  for (const e of voisines) e.fin!.forEach((q, i) => { if (i) { const u = e.fin![i - 1]; if (Math.min(Math.abs(u[0]), Math.abs(q[0])) < D + 70 && Math.min(Math.abs(u[1]), Math.abs(q[1])) < D + 70) gRoute.mettre({ e, i }, Math.min(u[0], q[0]), Math.min(u[1], q[1]), Math.max(u[0], q[0]), Math.max(u[1], q[1])); } });
  const gAnneau = N.map((n, i) => ({ n, i })).filter((o) => !o.n.mort && o.n.anneau && inc[o.i].length);
  /** Distance au bord de la chaussée la plus proche, avec la direction de cette chaussée. */
  const bord = (x: number, z: number, r = 40) => { let d = Infinity, tx = 1, tz = 0, px = 0, pz = 0; for (const { e, i } of gRoute.pres(x, z, r)) { if (e.niv) continue; const k = projeter([e.fin![i - 1], e.fin![i]], x, z), v = k.d - e.larg / 2; if (v < d) { d = v; tx = k.tx; tz = k.tz; px = k.q[0]; pz = k.q[1]; } } for (const { n } of gAnneau) { const v = dist([n.x, n.z], [x, z]) - (n.anneau! + 5); if (v < d) { d = v; px = n.x; pz = n.z; tx = -(z - n.z); tz = x - n.x; } } return { d, tx, tz, px, pz }; };
  interface Boite { x: number; z: number; cap: number; l: number; p: number; h: number; style: number; aire: number }
  const boites: Boite[] = []; let rognes = 0, retires = 0;
  const rectangle = (r: P[]) => { let m = { aire: Infinity, cap: 0, x: 0, z: 0, l: 0, p: 0 }; for (let i = 0; i < r.length; i++) { const q = r[(i + 1) % r.length], l = dist(r[i], q); if (l < 1.2) continue; const ux = (q[0] - r[i][0]) / l, uz = (q[1] - r[i][1]) / l; let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity; for (const s of r) { const a = s[0] * ux + s[1] * uz, c = -s[0] * uz + s[1] * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, c); b1 = Math.max(b1, c); } const aire = (a1 - a0) * (b1 - b0); if (aire < m.aire) { const a = (a0 + a1) / 2, c = (b0 + b1) / 2; m = { aire, cap: Math.atan2(uz, ux), x: a * ux - c * uz, z: a * uz + c * ux, l: a1 - a0, p: b1 - b0 }; } } return m; };
  const aireDe = (r: P[]) => Math.abs(r.reduce((s, q, i) => { const t = r[(i + 1) % r.length]; return s + q[0] * t[1] - t[0] * q[1]; }, 0) / 2);
  const demiPlan = (r: P[], px: number, pz: number, nx: number, nz: number): P[] => { const out: P[] = []; r.forEach((q, i) => { const t = r[(i + 1) % r.length], a = (q[0] - px) * nx + (q[1] - pz) * nz, c = (t[0] - px) * nx + (t[1] - pz) * nz; if (a >= 0) out.push(q); if (a >= 0 !== c >= 0) { const u = a / (a - c); out.push([q[0] + (t[0] - q[0]) * u, q[1] + (t[1] - q[1]) * u]); } }); return out; };
  const enBoites = (r: P[], prof: number, trous: P[][] = []): ReturnType<typeof rectangle>[] => {
    if (r.length < 3) return [];
    // Cour intérieure : quatre ailes autour du rectangle de la cour.
    if (trous.length && prof < 4) {
      const [t, ...reste] = trous, c = rectangle(t); if (!Number.isFinite(c.aire)) return enBoites(r, prof, reste); const ux = Math.cos(c.cap), uz = Math.sin(c.cap), out: ReturnType<typeof rectangle>[] = [], milieu = (q: P[]): P => [q.reduce((s, v) => s + v[0], 0) / q.length, q.reduce((s, v) => s + v[1], 0) / q.length]; let corps = r;
      for (const [nx, nz, l] of [[ux, uz, c.l], [-ux, -uz, c.l], [-uz, ux, c.p], [uz, -ux, c.p]]) { const px = c.x + (nx * l) / 2, pz = c.z + (nz * l) / 2; out.push(...enBoites(demiPlan(corps, px, pz, nx, nz), prof + 1, reste.filter((q) => { const m = milieu(q); return (m[0] - px) * nx + (m[1] - pz) * nz > 0; }))); corps = demiPlan(corps, px, pz, -nx, -nz); if (corps.length < 3) break; }
      return out;
    } const m = rectangle(r), a = aireDe(r); if (!Number.isFinite(m.aire) || a < 9) return [];
    if (a / m.aire > 0.8 || prof >= 4 || m.aire < 70) { const k = Math.sqrt(Math.max(0.6, a / m.aire)); return [{ ...m, l: m.l * k, p: m.p * k }]; }
    // Coupe en deux, là où le total des rectangles est le plus petit.
    let mieux: P[][] = [], bA = m.aire * 0.97; const cx = Math.cos(m.cap), cz = Math.sin(m.cap);
    for (const [ux, uz, l] of [[cx, cz, m.l], [-cz, cx, m.p]]) for (const f of [-0.3, -0.18, 0, 0.18, 0.3]) { const px = m.x + ux * l * f, pz = m.z + uz * l * f, A = demiPlan(r, px, pz, ux, uz), B = demiPlan(r, px, pz, -ux, -uz); if (A.length < 3 || B.length < 3) continue; const t = rectangle(A).aire + rectangle(B).aire; if (t < bA) { bA = t; mieux = [A, B]; } }
    return mieux.length ? mieux.flatMap((q) => enBoites(q, prof + 1)) : [{ ...m, l: m.l * 0.9, p: m.p * 0.9 }];
  };
  const coins = (q: { x: number; z: number; cap: number; l: number; p: number }): P[] => { const c = Math.cos(q.cap), s = Math.sin(q.cap), out: P[] = []; for (const [a, d] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]) out.push([q.x + (c * a * q.l) / 2 - (s * d * q.p) / 2, q.z + (s * a * q.l) / 2 + (c * d * q.p) / 2]); return out; };
  for (const e of empreintes) {
    if (e.aire < 36 || e.dehors) continue;
    for (const m of enBoites(e.r, 0, e.trous.filter((t) => aireDe(t) > 60).sort((p, q) => aireDe(q) - aireDe(p)).slice(0, 3))) {
      let q = { x: m.x, z: m.z, cap: m.cap, l: m.l, p: m.p };
      const v = bord(q.x, q.z, 45); // largeur le long de la rue, façade vers elle
      if (v.d < 45) { const al = Math.atan2(v.tz, v.tx), ec = Math.abs(Math.sin(al - q.cap)); if (ec > 0.707) q = { ...q, cap: q.cap + Math.PI / 2, l: q.p, p: q.l }; }
      // Rien sur la chaussée : le côté trop proche recule.
      const seuil = 1.7; let ok = true;
      for (let t = 0; t < 9; t++) {
        let pire: { d: number; k: number } | null = null; const c = coins(q), tout = [...c, ...(q.l > 14 || q.p > 14 ? [0.25, 0.75].flatMap((f) => [0, 2, 4, 6].map((i) => { const u = c[i], w = c[(i + 2) % 8]; return [u[0] + (w[0] - u[0]) * f, u[1] + (w[1] - u[1]) * f] as P; })) : [])];
        for (const [px, pz] of tout) { const w = bord(px, pz, 16); if (w.d < seuil && (!pire || w.d < pire.d)) pire = { d: w.d, k: 0 }; }
        if (!pire) break; ok = false; if (t === 8 || Math.min(q.l, q.p) < 3) break;
        const o = bord(q.x, q.z, 60), dx = o.px - q.x, dz = o.pz - q.z, cs = Math.cos(q.cap), sn = Math.sin(q.cap), a = dx * cs + dz * sn, d = -dx * sn + dz * cs, r = Math.min(4, seuil - pire.d + 0.1);
        if (Math.abs(d) / q.p >= Math.abs(a) / q.l) { const s = -Math.sign(d) || 1; q.p -= r; q.x += (-sn * s * r) / 2; q.z += (cs * s * r) / 2; } else { const s = -Math.sign(a) || 1; q.l -= r; q.x += (cs * s * r) / 2; q.z += (sn * s * r) / 2; }
        ok = true; rognes++;
        if (t === 7) ok = false;
      }
      if (!ok || q.l * q.p < 20 || q.l < 3 || q.p < 3 || coins(q).some(([x, z]) => bord(x, z, 12).d < seuil - 0.05)) { retires++; continue; }
      const eg = /Eglise|Chapelle/.test(e.nature), style = eg ? 4 : e.nature === "Tour, donjon" ? 3 : /Industriel|Serre|Tribune/.test(e.nature) || e.aire > 700 && e.h < 9 ? 2 : e.h > 10.5 || (e.usage === "Commercial et services" && e.h > 6) ? 1 : 0;
      boites.push({ x: q.x, z: q.z, cap: q.cap, l: q.l, p: q.p, h: borne(e.h, 2.6, 60), style, aire: q.l * q.p });
    }
  }
  rapport.batiments = `${boites.length} boîtes pour ${empreintes.filter((e) => e.aire >= 36).length} emprises (${empreintes.length} au total), rognages ${rognes}, retirés ${retires}`;

  // ===== 8. Occupation du sol : cases de 10 m =====
  const C = 10, nc = (2 * D) / C, occ = new Uint8Array(nc * nc), cn = (v: number) => Math.floor((v + D) / C);
  const remplir = (r: readonly (readonly number[])[], code: number) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const q of r) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } for (let j = Math.max(0, cn(z0)); j <= Math.min(nc - 1, cn(z1)); j++) for (let i = Math.max(0, cn(x0)); i <= Math.min(nc - 1, cn(x1)); i++) if (dansPoly(r, -D + (i + 0.5) * C, -D + (j + 0.5) * C)) occ[j * nc + i] = code; };
  const K = 6, nb8 = nc + 2 * K, bati = new Float32Array(nb8 * nb8), noterBati = (x: number, z: number, aire: number) => { const i = cn(x) + K, j = cn(z) + K; if (i >= 0 && j >= 0 && i < nb8 && j < nb8) bati[j * nb8 + i] += aire; };
  // Densité lue sur les emprises d'origine quand la tuile est seule : la même des deux côtés d'une couture.
  if (seule) { for (const q of empreintes) if (q.aire >= 36) noterBati(q.cx, q.cz, q.aire); } else for (const q of boites) noterBati(q.x, q.z, q.aire);
  for (let j = 0; j < nc; j++) for (let i = 0; i < nc; i++) { let s = 0; for (let a = -4; a <= 4; a++) for (let c = -4; c <= 4; c++) { const x = i + a, z = j + c; s += bati[(z + K) * nb8 + x + K]; } const t = s / (81 * C * C); occ[j * nc + i] = t > 0.36 ? codes.dense : t > 0.05 ? codes.jardin : codes.champ; }
  for (const f of b.vegetation) { const code = /Haie|Lande/.test(f.properties.nature) ? codes.haie : codes.bois; for (const po of f.geometry.coordinates) remplir(po[0].map((c: number[]) => [X(c[0]), Z(c[1])]), code); }
  const eaux: { r: P[]; y: number }[] = [];
  for (const f of b.eaux) { if (f.properties.persistance === "Intermittent" || Number(f.properties.position_par_rapport_au_sol) < 0) continue; for (const po of f.geometry.coordinates) { let r: P[] = po[0].map((c: number[]) => [X(c[0]), Z(c[1])]); r.pop(); r = r.filter((q, i) => !i || dist(q, r[i - 1]) > 1.5); const hs = po[0].map((c: number[]) => hBrut(X(c[0]), Z(c[1]))).sort((a: number, c: number) => a - c), zs = po[0].map((c: number[]) => c[2] ?? 0).sort((a: number, c: number) => a - c), plan = zs[Math.floor(zs.length * 0.9)] - zs[Math.floor(zs.length * 0.1)] < 1.5 && zs[0] > -50 && zs[0] !== 0, y = seule && plan ? zs[Math.floor(zs.length * 0.2)] : hs[Math.floor(hs.length * 0.2)]; if (r.length > 2) { eaux.push({ r, y }); remplir(r, codes.eau); } } }

  // ===== 9. Services du jeu =====
  const nomLieu = (x: number, z: number) => { if (!lieux.length) return "Campagne"; let v = lieux[0], q = lieux[0], dv = Infinity, dq = 650; for (const l of lieux) { const d = Math.hypot(l.x - x, l.z - z); if (l.rang === 1 && d * (l.nom === b.zone.nom ? 0.6 : 1) < dv) { dv = d * (l.nom === b.zone.nom ? 0.6 : 1); v = l; } if (l.rang === 2 && d < dq) { dq = d; q = l; } } return dq < 650 ? (q.nom === v.nom ? v.nom : `${v.nom} – ${q.nom}`) : v.nom; };
  const services: { genre: 0 | 1 | 2; e: Arc; i: number; cote: 1 | -1; nom: string; x: number; z: number; extra: string }[] = [], pris = new Set<string>();
  const cibler = (genre: 0 | 1 | 2, demi: number, prof: number, nom: string, extra: string, cible?: P) => {
    let mieux: { e: Arc; i: number; cote: 1 | -1; note: number; x: number; z: number } | null = null;
    for (const e of vifs()) {
      if (e.niv || e.surf || e.uni || e.voies >= 4 || (genre < 2 && e.imp > 4)) continue; const p = e.fin!, pas = longueur(p) / (p.length - 1), k = Math.ceil((demi + 6) / pas), mA = Math.ceil((N[e.a].rayon + 8) / pas), mB = Math.ceil((N[e.b].rayon + 8) / pas);
      for (let i = k + mA; i < p.length - k - mB; i += Math.max(2, Math.round(20 / pas))) for (const cote of [1, -1] as const) {
        if (pris.has(e.cle + e.a)) continue; const q = p[i], u = p[i - 1], w = p[i + 1], l = dist(u, w), tx = (w[0] - u[0]) / l, tz = (w[1] - u[1]) / l, a = p[i - k], z = p[i + k], droit = dist(a, z) / (2 * k * pas), pente = Math.abs(a[2] - z[2]) / (2 * k * pas); if (droit < 0.992 || pente > 0.025) continue;
        const pt = (long: number, d: number): P => [q[0] + tx * long - tz * d * cote, q[1] + tz * long + tx * d * cote], c = pt(0, e.larg / 2 + 7.5); let bon = true, gene = 0;
        for (const f of [-1, 0, 1]) for (const d of [e.larg / 2 + 3, e.larg / 2 + prof * 0.6, e.larg / 2 + prof + 4]) { const [x, z2] = pt(f * demi, d); if (Math.abs(x) > D - 30 || Math.abs(z2) > D - 30) { bon = false; break; } const v = bord(x, z2, 30).d; if (v < Math.min(d - e.larg / 2, 7) - 0.8) bon = false; const o = occ[cn(z2) * nc + cn(x)]; if (o === codes.eau) bon = false; if (o === codes.bois) gene++; }
        if (!bon) continue; for (const t of gBat.pres(c[0], c[1], demi + 12)) if (dist([t.cx, t.cz], c) < demi + prof * 0.35) gene += t.aire / 60; if (gene > 7) continue;
        const loin = Math.min(3000, ...services.filter((s) => s.genre === genre).map((s) => dist([s.x, s.z], c))), tout = Math.min(400, ...services.map((s) => dist([s.x, s.z], c))); if (tout < 130) continue;
        const note = (cible ? -dist(c, cible) * 1.5 : loin) - gene * 60 - (e.ville ? 0 : 150); if (!mieux || note > mieux.note) mieux = { e, i, cote, note, x: c[0], z: c[1] };
      }
    }
    if (!mieux) return; pris.add(mieux.e.cle + mieux.e.a); services.push({ genre, ...mieux, nom: nom.replace("%", nomLieu(mieux.x, mieux.z).replace(/^.* – /, "")), extra });
    for (let i = boites.length - 1; i >= 0; i--) if (dist([boites[i].x, boites[i].z], [mieux.x, mieux.z]) < (genre === 2 ? 11 : 18) + Math.hypot(boites[i].l, boites[i].p) / 2) boites.splice(i, 1);
  };
  if (seule) {
    // Lieux du jeu : chaque bloc géographique de 3 × 3 km partage ses rôles entre ses tuiles selon leurs seules coordonnées.
    const e0 = Math.floor(b.zone.e / 3) * 3, n0 = Math.floor(b.zone.n / 3) * 3, cases = Array.from({ length: 9 }, (_, i) => [e0 + (i % 3), n0 + Math.floor(i / 3)]).sort((p, q) => hacher(p[0], p[1], 7) - hacher(q[0], q[1], 7)), rang = cases.findIndex(([e, n]) => e === b.zone.e && n === b.zone.n), h = hacher(b.zone.e, b.zone.n, 3), depots = ["Dépôt %", "Entrepôt %", "Halle %", "Comptoir %", "Relais %", "Atelier %", "Coopérative %", "Messagerie %"];
    if (rang === 0) cibler(1, 19, 11.4, "Garage BD %", "ad"); else if (rang === 1) cibler(0, 22, 12.5, "Station %", (1.79 + Math.floor(h * 13) / 100).toFixed(2)); else if (rang === 2) cibler(1, 19, 11.4, "%", h < 0.6 ? "moto" : h < 0.8 ? "boulon" : "virage"); else if (rang < 8) cibler(2, 9, 5.6, depots[Math.floor(h * depots.length)], (1 + h * 0.4).toFixed(2));
  } else {
  cibler(1, 19, 11.4, "Garage BD %", "ad", [500, 700]); cibler(1, 19, 11.4, "%", "moto", [-600, 300]); cibler(1, 19, 11.4, "%", "boulon"); cibler(1, 19, 11.4, "Garage BD %", "ad"); cibler(1, 19, 11.4, "%", "moto"); cibler(1, 19, 11.4, "%", "virage");
  cibler(0, 22, 12.5, "Station %", "1.86", [-300, -300]); for (const p of ["1.79", "1.91", "1.88", "1.83"]) cibler(0, 22, 12.5, "Station %", p);
  ["Dépôt %", "Entrepôt %", "Halle %", "Comptoir %", "Relais %", "Atelier %", "Coopérative %", "Messagerie %", "Relais %", "Dépôt %"].forEach((n, i) => cibler(2, 9, 5.6, n, String(1 + i * 0.04)));
  }
  rapport.services = [0, 1, 2].map((g) => services.filter((s) => s.genre === g).length).join(" stations, ") + " relais (garages au milieu)";

  // ===== 10. Tuiles : un carrefour dans une seule tuile, une route coupée à ses propres points =====
  const tuiles = new Map<string, TuileReelle>(), kE = b.zone.e, kN = b.zone.n, cote = b.zone.cote;
  const cleDe = (x: number, z: number) => `${borne(Math.floor((x + origine.e) / TAILLE_TUILE), kE, kE + cote - 1)}_${borne(Math.floor((origine.n - z) / TAILLE_TUILE), kN, kN + cote - 1)}`;
  const coin = (cle: string) => { const [e, n] = cle.split("_").map(Number); return { x: e * TAILLE_TUILE - origine.e, z: origine.n - (n + 1) * TAILLE_TUILE }; };
  const PAS_H = 20, nh = TAILLE_TUILE / PAS_H + 1;
  for (let i = 0; i < cote; i++) for (let j = 0; j < cote; j++) {
    const cle = `${kE + i}_${kN + j}`, o = coin(cle), h: number[] = []; let av = 0;
    for (let c = 0; c < nh; c++) for (let a = 0; a < nh; a++) { const v = Math.round(moyenne(o.x + a * PAS_H, o.z + c * PAS_H, 7) * 20); h.push(v - av); av = v; }
    let sol = "", code = -1, nb = 0; const T = TAILLE_TUILE / C, i0 = cn(o.x + 1), j0 = cn(o.z + 1); for (let q = 0; q <= T * T; q++) { const v = q < T * T ? occ[(j0 + Math.floor(q / T)) * nc + i0 + (q % T)] : -1; if (v === code) nb++; else { if (nb) sol += (nb > 1 ? nb : "") + String.fromCharCode(97 + code); code = v; nb = 1; } }
    tuiles.set(cle, { v: 1, h, sol, noms: [], noeuds: [], routes: [], bat: [], eaux: [], services: [] });
  }
  const nomDans = (t: TuileReelle, n: string) => { let i = t.noms.indexOf(n); if (i < 0) i = t.noms.push(n) - 1; return i; };
  const idN = new Map<number, string>(), usagesN = new Set<string>();
  N.forEach((n, i) => { if (n.mort || !inc[i].length) return; let k = n.cle ?? `${Math.round(n.x + origine.e)}_${Math.round(origine.n - n.z)}`; while (usagesN.has(k)) k += "b"; usagesN.add(k); idN.set(i, k); const t = tuiles.get(cleDe(n.x, n.z))!, o = coin(cleDe(n.x, n.z)); const grand = inc[i].slice().sort((p, q) => p.imp - q.imp)[0]; t.noeuds.push([k, Math.round((n.x - o.x) * 100), Math.round((n.z - o.z) * 100), Math.round(n.y * 100), Math.round(n.rayon * 10), n.anneau ? Math.round(n.anneau * 10) : 0, n.feux && !n.anneau && inc[i].length > 2 ? 1 : 0, nomDans(t, n.anneau ? `Giratoire ${grand.nom.replace(/ \(.*/, "")}` : grand.nom.replace(/ \(.*/, "")), n.cle ? 2 : inc[i].length, ...(n.rayon && !n.anneau && (n.px || n.pz) ? [Math.round(n.px! * 1e4) + 0, Math.round(n.pz! * 1e4) + 0] as [number, number] : [])] as TuileReelle["noeuds"][number]); });
  const usagesR = new Set<string>(), idR = new Map<Arc, string>(); let km = 0; const parSurf = [0, 0, 0, 0];
  const prefixe = seule ? `${cleSeule}-` : "";
  for (const e of vifs()) {
    const k0 = (e.piste ? "circuit-" : e.ville ? "ville-" : "r-") + prefixe + e.cle.replace(/b+$/, ""); let k = k0; for (let s = 97; usagesR.has(k); s++) k = k0 + String.fromCharCode(s); usagesR.add(k); idR.set(e, k);
    const p = e.fin!; km += longueur(p); parSurf[e.surf] += longueur(p); const cles = p.map((q) => cleDe(q[0], q[1])), bouts: [number, number][] = []; let d = 0; for (let i = 1; i < p.length; i++) if (cles[i] !== cles[i - 1]) { bouts.push([d, i]); d = i; } bouts.push([d, p.length - 1]);
    // Le point de coupure est écrit des deux côtés, en centimètres absolus : raccord exact.
    bouts.filter(([i0, i1]) => i1 > i0).forEach(([i0, i1], f, l) => {
      const cle = cles[i0], t = tuiles.get(cle)!, o = coin(cle), pts: number[] = []; let ax = 0, az = 0, ay = 0, vx = 0, vz = 0, vy = 0; for (let i = i0; i <= i1; i++) { const x = Math.round((p[i][0] - o.x) * 100), z = Math.round((p[i][1] - o.z) * 100), y = Math.round(p[i][2] * 100); pts.push(x - ax - vx, z - az - vz, y - ay - vy); if (i > i0) { vx = x - ax; vz = z - az; vy = y - ay; } ax = x; az = z; ay = y; }
      const m = p[Math.floor(p.length / 2)];
      t.routes.push([k, idN.get(e.a)!, idN.get(e.b)!, f, l.length, Math.round(e.larg * 10), e.voies, (e.uni ? 1 : 0) + (e.terrePlein ? 2 : 0), e.loi ?? e.v, e.surf, e.niv, Math.min(5, e.imp), nomDans(t, e.nom), nomDans(t, nomLieu(m[0], m[1])), pts]);
      if (e.passages?.length) { const k1 = longueur(p) / longueur(e.pts), a = longueur(p.slice(0, i0 + 1)), z = a + longueur(p.slice(i0, i1 + 1)); for (const q of e.passages) { const s0 = Math.max(a, q.s0 * k1) - a, s1 = Math.min(z, q.s1 * k1) - a; if (s1 - s0 > 20) (t.passages ??= []).push([k, f, Math.round(s0), Math.round(s1), q.v, q.ici ? nomDans(t, nomLieu(...(reechantillonner(p, 20)[borne(Math.round(((a + (s0 + s1) / 2) / longueur(p)) * 20), 0, 20)].slice(0, 2) as [number, number])).split(" – ")[0]) : -1]); } }
    });
  }
  for (const q of boites) { const cle = cleDe(q.x, q.z), o = coin(cle); tuiles.get(cle)!.bat.push(Math.round((q.x - o.x) * 10), Math.round((q.z - o.z) * 10), ((Math.round((q.cap * 180) / Math.PI) % 180) + 180) % 180, Math.round(q.l * 10), Math.round(q.p * 10), Math.round(q.h * 10), q.style); }
  for (const w of eaux) for (const [cle, t] of tuiles) { const o = coin(cle); let r = w.r; for (const [px, pz, nx, nz] of [[o.x, 0, 1, 0], [o.x + TAILLE_TUILE, 0, -1, 0], [0, o.z, 0, 1], [0, o.z + TAILLE_TUILE, 0, -1]]) r = r.length > 2 ? demiPlan(r, px, pz, nx, nz) : []; if (r.length > 2 && aireDe(r) > 20) t.eaux.push([Math.round(w.y * 100), ...r.flatMap((q) => [Math.round((q[0] - o.x) * 10), Math.round((q[1] - o.z) * 10)])]); }
  for (const s of services) { const t = tuiles.get(cleDe(s.x, s.z))!; t.services.push([s.genre, idR.get(s.e)!, s.i, s.cote, s.nom, s.extra]); }
  if (seule) { const t = tuiles.get(cleSeule)!; t.osm = b.osm ? 1 : 0; if (b.approx) t.approx = 1; if (pays) t.pays = pays; t.lieux = lieux.filter((l) => l.nom && Math.abs(l.x) <= D && Math.abs(l.z) <= D).map((l) => [l.nom, Math.round(l.x + D), Math.round(l.z + D), l.rang]); return { tuiles, index: null, rapport }; }
  // Départs : au bord des grands lieux, sur la voie de droite.
  const depart = (nom: string, x: number, z: number, filtre: (e: Arc) => boolean = () => true) => { let m: { e: Arc; k: ReturnType<typeof projeter> } | null = null; for (const e of vifs()) { if (e.niv || e.surf === 2 || !filtre(e) || longueur(e.fin!) < 70) continue; const k = projeter(e.fin!, x, z); if (!m || k.d < m.k.d) m = { e, k }; } const { e, k } = m!, L = longueur(e.fin!), s = borne(k.s, N[e.a].rayon + 14, L - N[e.b].rayon - 14), q = reechantillonner(e.fin!, 200), i = borne(Math.round((s / L) * 200), 1, 199), tx = q[i + 1][0] - q[i - 1][0], tz = q[i + 1][1] - q[i - 1][1], l = Math.hypot(tx, tz), d = e.uni ? 0 : e.voies >= 4 ? e.larg * 0.365 : borne(e.larg * 0.24, 1.4, 2.6); return { id: nom.toLowerCase().normalize("NFD").replace(/[^a-z]+/g, "-"), nom, zone: nomLieu(q[i][0], q[i][1]), x: +(q[i][0] - (tz / l) * d).toFixed(2), z: +(q[i][1] + (tx / l) * d).toFixed(2), cap: +Math.atan2(tx, -tz).toFixed(4) }; };
  const im = (px: number, py: number): P => [(px / 1932) * 2 * D - D, (py / 1932) * 2 * D - D]; // repères lus sur le plan de contrôle (1932 px pour la zone)
  const departs = [
    depart("Centre-ville", ...im(1000, 905)), depart("Boulevards sud", ...im(860, 1050), (e) => e.voies >= 4), depart("Boulevard est", ...im(1180, 870), (e) => e.imp <= 2), depart("Porte de Paris", ...im(960, 1200), (e) => e.imp <= 3), depart("Rives du canal", ...im(800, 720)),
    depart("Entrée ouest", ...im(200, 905), (e) => e.imp <= 2), depart("Proville", ...im(330, 1450)), depart("Campagne sud", ...im(1000, 1800)), depart("Campagne nord", ...im(1000, 200)), depart("Autoroute A2", ...im(150, 170), (e) => e.imp === 1),
  ];
  const index: IndexReel = { v: 1, id: b.zone.id, nom: b.zone.nom, origine, cote: b.zone.cote, tuiles: [...tuiles.keys()], departs, lieux: lieux.map((l) => ({ ...l, x: Math.round(l.x), z: Math.round(l.z) })), sources: ["© les contributeurs d'OpenStreetMap (ODbL)", "IGN – BD TOPO®, RGE ALTI® (Licence Ouverte 2.0), données lues le 27/12/2026"] };
  rapport.routes = `${vifs().length} routes, ${(km / 1000).toFixed(1)} km (bitume, pavés, gravier : ${parSurf.map((v) => (v / 1000).toFixed(1)).join(" ")})`; const deg: Record<number, number> = {}; for (const l of inc) if (l.length) deg[l.length] = (deg[l.length] ?? 0) + 1; rapport.noeuds = `${idN.size}, par nombre de bras ${JSON.stringify(deg)}, feux ${N.filter((n, i) => !n.mort && n.feux && !n.anneau && inc[i].length > 2).length}`;
  const poids = [...tuiles.values()].map((t) => JSON.stringify(t).length); rapport.poids = `total ${(poids.reduce((a, c) => a + c, 0) / 1e6).toFixed(2)} Mo, moyen ${Math.round(poids.reduce((a, c) => a + c, 0) / poids.length / 1000)} ko, max ${Math.round(Math.max(...poids) / 1000)} ko`;
  return { tuiles, index, rapport };
}

/** Boîte englobante d'un objet GeoJSON. */
const boite = (g: any): number[] => { const b = [Infinity, Infinity, -Infinity, -Infinity], voir = (c: any) => { if (typeof c[0] === "number") { if (c[0] < b[0]) b[0] = c[0]; if (c[1] < b[1]) b[1] = c[1]; if (c[0] > b[2]) b[2] = c[0]; if (c[1] > b[3]) b[3] = c[1]; } else for (const q of c) voir(q); }; voir(g.coordinates); return b; };
const MARGE_TUILE = 150;
/**
 * Convertit une tuile à partir d'un lot qui la contient, marges comprises. Le résultat ne dépend que des données voisines de la tuile,
 * jamais du rectangle demandé ni de l'ordre des réponses.
 */
/** Altitude absente des données (-1000, ou 0 au milieu de hauteurs réelles) : lue entre les points voisins du tronçon, sinon sur le relief. */
function altitudesManquantes(routes: readonly any[], r: Brut["relief"]) {
  /** Un point relevé à plus de 30 m du terrain qui l'entoure, sur une route au sol, est une erreur de saisie. */
  const loin = (q: number[]) => { const u = Math.floor((q[0] - r.x0) / r.pas), v = Math.floor((r.y1 - q[1]) / r.pas); if (u < 1 || v < 1 || u >= r.nx - 1 || v >= r.ny - 1) return false; let a = Infinity, b = -Infinity; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const h = r.h[(v + j) * r.nx + u + i]; a = Math.min(a, h); b = Math.max(b, h); } return q[2] < a - 30 || q[2] > b + 30; };
  for (const f of routes) {
    if (f.hauteurs) continue; f.hauteurs = true; const c = f.geometry.coordinates as number[][], bon = (q: number[]) => Number.isFinite(q[2]) && q[2] > -90 && q[2] < 5000 && (q[2] !== 0 || c.every((o) => !(o[2] > 8))) && !(Number(f.properties?.position_par_rapport_au_sol) === 0 && loin(q)); if (c.every(bon)) continue;
    const su = c.map(bon), S = [0]; for (let i = 1; i < c.length; i++) S.push(S[i - 1] + dist(c[i], c[i - 1]));
    c.forEach((q, i) => { if (su[i]) return; let a = i, b = i; while (a >= 0 && !su[a]) a--; while (b < c.length && !su[b]) b++;
      if (a >= 0 && b < c.length) q[2] = c[a][2] + ((c[b][2] - c[a][2]) * (S[i] - S[a])) / (S[b] - S[a] || 1); else if (a >= 0 && S[i] - S[a] < 60) q[2] = c[a][2]; else if (b < c.length && S[b] - S[i] < 60) q[2] = c[b][2];
      else { const u = borne(Math.floor((q[0] - r.x0) / r.pas), 0, r.nx - 1), v = borne(Math.floor((r.y1 - q[1]) / r.pas), 0, r.ny - 1); q[2] = r.h[v * r.nx + u]; } });
  }
}
export function convertirTuile(lot: Omit<Brut, "zone" | "communes">, e: number, n: number): TuileReelle {
  const X0 = e * TAILLE_TUILE, Y0 = n * TAILLE_TUILE, pres = (l: any[], m: number) => l.filter((f) => { if (!objetSain(f, X0, Y0)) return false; const b = (f.boite ??= boite(f.geometry)); return b[2] >= X0 - m && b[0] <= X0 + TAILLE_TUILE + m && b[3] >= Y0 - m && b[1] <= Y0 + TAILLE_TUILE + m; });
  altitudesManquantes(pres(lot.routes, MARGE_TUILE), lot.relief);
  const degres = (g: { lon: number; lat: number }) => versLambert(g.lon, g.lat), dansOsm = (o: any) => { const b = (o.boite ??= boite({ coordinates: (o.type === "node" ? [o] : o.geometry ?? []).map(degres) })); return b[2] >= X0 - 60 && b[0] <= X0 + TAILLE_TUILE + 60 && b[3] >= Y0 - 60 && b[1] <= Y0 + TAILLE_TUILE + 60; };
  // Relief : la même fenêtre pour tous, quel que soit le rectangle lu.
  const r = lot.relief, i0 = Math.round((X0 - MARGE_TUILE - r.x0) / r.pas), j0 = Math.round((r.y1 - (Y0 + TAILLE_TUILE + MARGE_TUILE)) / r.pas), nx = Math.round((TAILLE_TUILE + 2 * MARGE_TUILE) / r.pas), h = new Float32Array(nx * nx); for (let j = 0; j < nx; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = r.h[(j + j0) * r.nx + i + i0];
  const tri = (l: any[]) => l.sort((p, q) => (p.properties.cleabs < q.properties.cleabs ? -1 : 1));
  const { tuiles } = preparer({ zone: { id: "", nom: "", e, n, cote: 1, tuile: true }, routes: pres(lot.routes, MARGE_TUILE), batiments: tri(pres(lot.batiments, MARGE_TUILE)), eaux: tri(pres(lot.eaux, 0)), vegetation: tri(pres(lot.vegetation, 0)), habitations: tri(pres(lot.habitations, 2500)), communes: [], approx: lot.approx, osm: lot.osm && osmSain(lot.osm, X0, Y0, TAILLE_TUILE).filter(dansOsm), relief: { x0: X0 - MARGE_TUILE, y1: Y0 + TAILLE_TUILE + MARGE_TUILE, pas: r.pas, nx, ny: nx, h } });
  const tuile = tuiles.get(`${e}_${n}`)!, gares = [...(lot.peages ?? []).filter((f) => objetSain(f, X0, Y0)).flatMap((f) => (f.geometry?.type === "MultiPolygon" ? f.geometry.coordinates.map((p: any) => p[0]) : f.geometry?.type === "Polygon" ? [f.geometry.coordinates[0]] : [])).map((p: number[][]) => { const g = gareDePolygone(p); if (g) g.passages = passagesPayants(g, lot.routes); return g; }), ...(lot.approx && lot.osm ? garesOsm(lot.osm, degres) : [])]
    .filter((g): g is Gare => Boolean(g) && g!.e >= X0 && g!.e < X0 + TAILLE_TUILE && g!.n >= Y0 && g!.n < Y0 + TAILLE_TUILE).map((g) => [Math.round((g.e - X0) * 100), Math.round((Y0 + TAILLE_TUILE - g.n) * 100), Math.round(Math.atan2(g.ux, g.uy) * 1e4), Math.round(g.avant * 10), Math.round(g.arriere * 10), Math.round(g.large * 10), ...g.passages.map((d) => Math.round(d * 10))]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (gares.length) tuile.peages = gares; return tuile;
}
