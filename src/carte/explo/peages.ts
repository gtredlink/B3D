// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Gares de péage d'un lieu réel. Deux sources, un seul descriptif :
 * - en France, l'emprise dessinée par l'IGN (un polygone qui comprend talus et bâtiments) : la barrière est à sa section la plus large ;
 * - ailleurs, les cabines d'OpenStreetMap : un point par chaussée, posé sur la ligne de barrière.
 * La plateforme, les couloirs et la circulation s'en déduisent ensuite pour toute gare, petite ou grande (`poserPeages`).
 */
import type { NoeudMonde, TronconRoute } from "../types.ts";

export interface Gare {
  /** Centre de la ligne de barrière, Lambert-93. */ e: number; n: number;
  /** Axe de la route, vecteur unitaire (est, nord). */ ux: number; uy: number;
  /** Longueur d'emprise de part et d'autre de la barrière, selon l'axe puis à l'opposé, m ; 0 = inconnue. */ avant: number; arriere: number;
  /** Largeur d'emprise au droit de la barrière, m ; 0 = inconnue. */ large: number;
  /** Voies payantes : positions en travers de la ligne de barrière (m, positif à droite de l'axe). */ passages: number[];
}

/** Axe, section la plus large et longueur d'une emprise. Ne dépend que du polygone : toutes les tuiles trouvent la même gare. */
export function gareDePolygone(p: readonly (readonly number[])[]): Gare | null {
  const n = p.length - (Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 0.01 ? 1 : 0); if (n < 3) return null;
  // Moments de surface : centre et axe principal.
  const ox = p[0][0], oy = p[0][1]; let A = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0;
  for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], x0 = a[0] - ox, y0 = a[1] - oy, x1 = b[0] - ox, y1 = b[1] - oy, c = x0 * y1 - x1 * y0; A += c / 2; sx += (c * (x0 + x1)) / 6; sy += (c * (y0 + y1)) / 6; xx += (c * (x0 * x0 + x0 * x1 + x1 * x1)) / 12; yy += (c * (y0 * y0 + y0 * y1 + y1 * y1)) / 12; xy += (c * (x0 * y1 + 2 * x0 * y0 + 2 * x1 * y1 + x1 * y0)) / 24; }
  if (Math.abs(A) < 20) return null; const cx = sx / A, cy = sy / A; xx = xx / A - cx * cx; yy = yy / A - cy * cy; xy = xy / A - cx * cy;
  const t = Math.atan2(2 * xy, xx - yy) / 2, ux = Math.cos(t), uy = Math.sin(t);
  const q = Array.from({ length: n }, (_, i) => { const x = p[i][0] - ox - cx, y = p[i][1] - oy - cy; return [x * ux + y * uy, -x * uy + y * ux]; }), a0 = Math.min(...q.map((v) => v[0])), a1 = Math.max(...q.map((v) => v[0]));
  /** Section à l'abscisse `a` : la plus longue bande d'un seul tenant. */
  const coupe = (a: number): [number, number] => { const l: number[] = []; for (let i = 0; i < n; i++) { const [xa, ya] = q[i], [xb, yb] = q[(i + 1) % n]; if (xa > a !== xb > a) l.push(ya + ((yb - ya) * (a - xa)) / (xb - xa)); } l.sort((u, v) => u - v); let m: [number, number] = [0, 0]; for (let i = 0; i + 1 < l.length; i += 2) if (l[i + 1] - l[i] > m[1] - m[0]) m = [l[i], l[i + 1]]; return m; };
  // Milieu de la partie large : un bâtiment ou un talus accolé ne déplace pas la barrière à lui seul.
  const N = 80, S = Array.from({ length: N }, (_, i) => { const a = a0 + ((a1 - a0) * (i + 0.5)) / N; return { a, c: coupe(a) }; }), largeur = (s: (typeof S)[number]) => s.c[1] - s.c[0], W = Math.max(...S.map(largeur));
  let s = 0, a = 0, d = 0; for (const k of S) { const f = Math.max(0, largeur(k) / W - 0.75) ** 2; s += f; a += f * k.a; d += (f * (k.c[0] + k.c[1])) / 2; } a /= s; d /= s;
  return { e: ox + cx + a * ux - d * uy, n: oy + cy + a * uy + d * ux, ux, uy, avant: a1 - a, arriere: a - a0, large: W, passages: [] };
}

/** Où les tronçons « À péage » coupent la ligne de barrière. Une petite emprise, presque carrée, prend d'abord l'axe de la route la plus proche. */
export function passagesPayants(g: Gare, routes: readonly any[]): number[] {
  if (g.avant + g.arriere < 40) { let v = 30; for (const payant of [true, false]) { if (v < 30) break; for (const f of routes) { const c = f.geometry?.coordinates; if (!Array.isArray(c) || (payant && f.properties?.acces_vehicule_leger !== "A péage")) continue; for (let i = 1; i < c.length; i++) { const dx = c[i][0] - c[i - 1][0], dy = c[i][1] - c[i - 1][1], L = Math.hypot(dx, dy); if (L < 0.1) continue; const t = Math.min(1, Math.max(0, ((g.e - c[i - 1][0]) * dx + (g.n - c[i - 1][1]) * dy) / (L * L))), d = Math.hypot(c[i - 1][0] + dx * t - g.e, c[i - 1][1] + dy * t - g.n); if (d < v) { v = d; g.ux = dx / L; g.uy = dy / L; } } } } }
  const l: number[] = []; for (const f of routes) if (f.properties?.acces_vehicule_leger === "A péage" && Array.isArray(f.geometry?.coordinates)) { const c = f.geometry.coordinates; for (let i = 1; i < c.length; i++) { const F = (q: number[]) => (q[0] - g.e) * g.ux + (q[1] - g.n) * g.uy, D = (q: number[]) => (q[0] - g.e) * g.uy - (q[1] - g.n) * g.ux, a = F(c[i - 1]), b = F(c[i]); if (a > 0 === b > 0) continue; const d = D(c[i - 1]) + ((D(c[i]) - D(c[i - 1])) * a) / (a - b); if (Math.abs(d) < g.large / 2 + 15) l.push(d); } }
  return [...new Set(l.map((d) => Math.round(d * 10)))].sort((a, b) => a - b).map((d) => d / 10);
}

/** Gares d'après les cabines d'OpenStreetMap : celles qui s'alignent en travers d'une même route ne font qu'une gare. L'axe est celui de la voie qui porte la cabine. */
export function garesOsm(osm: readonly any[], lambert: (g: { lon: number; lat: number }) => [number, number]): Gare[] {
  const cabines = osm.filter((o) => o?.type === "node" && o.tags?.barrier === "toll_booth" && Number.isFinite(o.lat) && Number.isFinite(o.lon)); if (!cabines.length) return [];
  const parPoint = new Map<string, number>(), cle = (q: { lat: number; lon: number }) => `${q.lat.toFixed(7)},${q.lon.toFixed(7)}`, l: { e: number; n: number; ux: number; uy: number }[] = []; cabines.forEach((c, i) => parPoint.set(cle(c), i)); const fait = new Set<number>();
  for (const w of osm) if (w?.type === "way" && w.tags?.highway && Array.isArray(w.geometry)) w.geometry.forEach((q: any, k: number) => { const i = q && parPoint.get(cle(q)); if (i === undefined || i === null || fait.has(i)) return; const a = w.geometry[Math.max(0, k - 1)], b = w.geometry[Math.min(w.geometry.length - 1, k + 1)]; if (!a || !b) return; const [x0, y0] = lambert(a), [x1, y1] = lambert(b), L = Math.hypot(x1 - x0, y1 - y0), [e, n] = lambert(q); if (L < 0.1) return; fait.add(i); l.push({ e, n, ux: (x1 - x0) / L, uy: (y1 - y0) / L }); });
  l.sort((a, b) => a.e - b.e || a.n - b.n); const pris = new Set<number>(), out: Gare[] = [];
  l.forEach((c, i) => {
    if (pris.has(i)) return; const g = [i]; pris.add(i);
    for (let k = 0; k < g.length; k++) l.forEach((d, j) => { const a = l[g[k]]; if (pris.has(j)) return; const x = d.e - a.e, y = d.n - a.n; if (Math.hypot(x, y) < 110 && Math.abs(x * c.ux + y * c.uy) < 45 && Math.abs(d.ux * c.ux + d.uy * c.uy) > 0.85) { pris.add(j); g.push(j); } });
    let ux = 0, uy = 0, e = 0, n = 0; for (const j of g) { const q = l[j], s = q.ux * c.ux + q.uy * c.uy < 0 ? -1 : 1; ux += q.ux * s; uy += q.uy * s; e += q.e / g.length; n += q.n / g.length; } const L = Math.hypot(ux, uy); out.push({ e, n, ux: ux / L, uy: uy / L, avant: 0, arriere: 0, large: 0, passages: g.map((j) => Math.round(((l[j].e - e) * uy - (l[j].n - n) * ux) / L * 10) / 10).sort((a, b) => a - b) });
  });
  return out;
}

// ----- Plateformes et couloirs -----
/** Largeur d'un couloir, îlot compris ; passage libre entre deux îlots ; allure à la barrière, m/s. */
export const PAS_COULOIR = 5, DEMI_ILOT = 0.8, ALLURE_BARRIERE = 30 / 3.6;
const AXE_TP = 0.7, MAX_COULOIRS = 10;
/** Barrière posée : ce que dessinent le modèle et les collisions. Repère : x, z, y au sol et cap du sens de circulation. */
export interface BarrierePosee { x: number; z: number; y: number; cap: number }
export interface GarePosee { cle: string; x: number; z: number; y: number; couloirs: BarrierePosee[]; ilots: BarrierePosee[]; /** Auvents : milieu, cap et largeur. */ auvents: (BarrierePosee & { large: number })[]; /** Annonces au bord de la route, à l'entrée de l'esplanade. */ panneaux: BarrierePosee[]; grande: boolean }
/** Longueur d'un îlot, m. */
export const longIlot = (g: GarePosee) => (g.grande ? 16 : 10);
/** Gare en coordonnées du jeu. */
export interface GareLue { cle: string; x: number; z: number; ux: number; uz: number; avant: number; arriere: number; large: number; passages: number[] }

const borne = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), lisse = (v: number) => { const t = borne(v, 0, 1); return t * t * (3 - 2 * t); };
/** Part de la pleine largeur à la distance `a` de la barrière (positive après elle, dans le sens du tracé). */
export const partPlateforme = (q: NonNullable<TronconRoute["peage"]>, a: number, cote: 1 | -1 = 1) => { const d = Math.abs(a) - q.plat, b = (cote < 0 && q.gauche) || q, l = a < 0 ? b.avant : b.apres; return d <= 0 ? 1 : l <= 0 ? 0 : 1 - lisse(d / l); };
type Bout = { r: TronconRoute; /** Le tracé va dans le sens de la route de la barrière. */ droit: boolean; /** Distance parcourue depuis la barrière à l'entrée du tronçon. */ de: number; /** Avant la barrière. */ avant: boolean };

/** Point d'une route le plus proche : indice, part jusqu'au suivant, distance en travers signée (à droite). */
function surRoute(r: TronconRoute, x: number, z: number) { let m: { i: number; t: number; d: number; a: number } | null = null; const P = r.points; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1, t = borne(((x - a.x) * dx + (z - a.z) * dz) / L2, 0, 1), ex = x - a.x - dx * t, ez = z - a.z - dz * t, d = Math.hypot(ex, ez); if (!m || d < m.a) m = { i, t, a: d, d: Math.sign(-ex * dz + ez * dx) * d }; } return m; }
const entre = (l: ArrayLike<number> | undefined, m: { i: number; t: number }) => (l ? l[m.i - 1] + (l[m.i] - l[m.i - 1]) * m.t : 0);
function hauteurSur(routes: readonly TronconRoute[], x: number, z: number): number | null { let v = Infinity, y: number | null = null; for (const r of routes) { if (!r.peage || Math.abs(r.points[0].x - x) > 1500) continue; const m = surRoute(r, x, z); if (m && m.a < v) { v = m.a; y = r.points[m.i - 1].y + (r.points[m.i].y - r.points[m.i - 1].y) * m.t; } } return y; }
/**
 * Une seule esplanade, une seule altitude : les routes qui longent la grande plateforme prennent sa hauteur, puis retrouvent la leur en s'en écartant.
 * La correction ne dépend que de la position, donc les bouts de routes et leur carrefour restent ensemble.
 */
function nivelerEsplanade(axe: readonly TronconRoute[], routes: readonly TronconRoute[], noeuds: readonly NoeudMonde[]) {
  const corriger = (q: { x: number; y: number; z: number }) => {
    let v = Infinity, y = 0, large = 0; for (const r of axe) { if (Math.abs(r.points[0].x - q.x) + Math.abs(r.points[0].z - q.z) > 3000) continue; const m = surRoute(r, q.x, q.z); if (!m) continue; const e = entre(m.d > 0 ? r.surLargeurD : r.surLargeurG, m), g = m.a - r.largeur / 2 - e; if (g < v) { v = g; large = e; y = r.points[m.i - 1].y + (r.points[m.i].y - r.points[m.i - 1].y) * m.t; } }
    const w = lisse(1 - (v - 12) / 20) * lisse(large / 6) * lisse((3.5 - Math.abs(y - q.y)) / 1.5); return w > 0 ? q.y + (y - q.y) * w : q.y;
  };
  const bouts = new Set<number | undefined>(axe.flatMap((r) => [r.noeudDepart, r.noeudArrivee])), vus = new Map<number, number>();
  for (const r of routes) if (!r.niveau && !axe.includes(r)) { const y = r.points.map(corriger); r.points.forEach((p, i) => { p.y = y[i]; }); for (const n of [r.noeudDepart, r.noeudArrivee]) if (n !== undefined && !bouts.has(n) && !vus.has(n) && noeuds[n]) vus.set(n, corriger(noeuds[n])); }
  for (const [n, y] of vus) noeuds[n].y = y;
}

/**
 * Élargit chaque route payante en plateforme, pose ses couloirs, et rend les gares à dessiner. La largeur vient de l'emprise, sans dépasser la moitié de l'écart
 * avec la route voisine ; le biseau suit la route d'un tronçon à l'autre et s'achève avant tout carrefour.
 */
export function poserPeages(gares: readonly GareLue[], routes: readonly TronconRoute[], noeuds: readonly NoeudMonde[]): GarePosee[] {
  const out: GarePosee[] = [], parNoeud = new Map<number, TronconRoute[]>(); for (const r of routes) for (const n of new Set([r.noeudDepart, r.noeudArrivee])) if (n !== undefined) { const l = parNoeud.get(n); if (l) l.push(r); else parNoeud.set(n, [r]); }
  const poids = (r: TronconRoute) => (r.terrePlein ? r.voies / 2 : Math.max(1, Math.min(r.voies, r.largeur / 3.5))), genre = (r: TronconRoute) => (r.terrePlein ? 2 : r.sensUnique ? 1 : 0), long = (r: TronconRoute) => r.points[r.points.length - 1].s;
  for (const g of gares) {
    const croise: { r: TronconRoute; s: number; d: number; sens: 1 | -1; biais: number }[] = [], portee = g.large ? Math.max(25, g.large / 2 + 15) : 70;
    for (const r of routes) { if (r.niveau || r.peage) continue; for (let i = 1; i < r.points.length; i++) {
      const p = r.points[i - 1], q = r.points[i], f = (o: { x: number; z: number }) => (o.x - g.x) * g.ux + (o.z - g.z) * g.uz, a = f(p), b = f(q); if (a > 0 === b > 0) continue; const t = a / (a - b), D = (o: { x: number; z: number }) => -(o.x - g.x) * g.uz + (o.z - g.z) * g.ux, d = D(p) + (D(q) - D(p)) * t, c = p.tx * g.ux + p.tz * g.uz;
      if (Math.abs(d) <= portee && Math.abs(c) > 0.8) { croise.push({ r, s: p.s + (q.s - p.s) * t, d, sens: c > 0 ? 1 : -1, biais: Math.abs(c) }); break; } } }
    croise.sort((a, b) => a.d - b.d); if (!croise.length) continue;
    const payantes = new Set<(typeof croise)[number]>(); for (const d of g.passages) { let m: (typeof croise)[number] | null = null, v = 60; for (const c of croise) { const e = Math.max(0, Math.abs(c.d - d) - c.r.largeur / 2) + (genre(c.r) ? 0 : 6); if (e < v) { v = e; m = c; } } if (m) payantes.add(m); }
    // Les voies à sens unique de l'emprise ont aussi leurs cabines ; les chemins de service à double sens, jamais.
    for (const c of croise) if (genre(c.r) === 1 && Math.abs(c.d) < (g.large || 60) / 2 && (g.passages.length < 1 || g.large > 30)) payantes.add(c);
    if (!payantes.size) for (const c of croise) if (genre(c.r)) payantes.add(c);
    if (!payantes.size) payantes.add(croise.reduce((a, b) => (Math.abs(b.d) < Math.abs(a.d) ? b : a)));
    const gare: GarePosee = { cle: g.cle, x: g.x, z: g.z, y: 0, couloirs: [], ilots: [], auvents: [], panneaux: [], grande: false };
    let axe: TronconRoute[] = [], force = 0;
    for (const c of payantes) {
      const { r } = c, k = croise.indexOf(c), demi = r.largeur / 2, G = genre(r), bord = g.large ? g.large / 2 - 5 : Infinity;
      // Place libre à gauche puis à droite de l'axe, dans le repère de la gare.
      const place = [-1, 1].map((s) => { const v = croise[k + s], libre = v ? (Math.abs(v.d - c.d) - demi - v.r.largeur / 2) * (poids(r) / (poids(r) + poids(v.r))) - 1.5 : Infinity; return Math.max(demi, demi + Math.max(0, Math.min(libre, bord - Math.abs(c.d) * Math.sign(s * c.d || 1) - demi, 60))); }), gauche = c.sens > 0 ? place[0] : place[1], droite = c.sens > 0 ? place[1] : place[0];
      // Couloirs : trois fois les voies qui arrivent, selon la place.
      const voies = G === 1 ? Math.max(1, Math.min(r.voies, Math.floor(r.largeur / 3))) : Math.max(1, r.voies >> 1), sensG = c.sens > 0, rapide = r.importance === 1, voulus = Math.min(MAX_COULOIRS, 3 * voies + (voies > 1 ? 1 : 0));
      let couloirs: number[] = [], dG = 0, dD = 0, plat = 16, voulu = 25, av = { l: [] as Bout[], fin: 0 }, ap = av;
      const ranger = (maxD: number, maxG: number) => {
        couloirs = [];
        if (G === 1) { const n = Math.max(1, Math.min(maxD, Math.floor((gauche + droite - 2 * DEMI_ILOT) / PAS_COULOIR))), w = (n * PAS_COULOIR) / 2, m = borne(0, w + DEMI_ILOT - gauche, droite - w - DEMI_ILOT) || 0; for (let i = 0; i < n; i++) couloirs.push(m + w - PAS_COULOIR * (i + 0.5)); dD = m + w + DEMI_ILOT - demi; dG = w - m + DEMI_ILOT - demi; }
        else for (const cote of [1, -1]) { const axe = r.terrePlein ? r.terrePlein.demi + AXE_TP : DEMI_ILOT, n = Math.max(1, Math.min(cote > 0 ? maxD : maxG, Math.floor(((cote > 0 ? droite : gauche) - axe - DEMI_ILOT) / PAS_COULOIR))); for (let i = 0; i < n; i++) couloirs.push(cote * (axe + PAS_COULOIR * (i + 0.5))); const e = axe + PAS_COULOIR * n + DEMI_ILOT - demi; if (cote > 0) dD = e; else dG = e; }
        dD = Math.max(0, dD); dG = Math.max(0, dG); plat = couloirs.length > 6 ? 40 : couloirs.length > 2 ? 25 : 16; voulu = Math.max(rapide ? 60 : 25, Math.max(dD, dG) * 8);
      };
      // Suite de la route de part et d'autre, tant qu'elle file droit sans carrefour.
      const suite = (vers: 1 | -1, portee = plat + voulu + 5): { l: Bout[]; fin: number } => { const l: Bout[] = []; let q = r, droit = true, d = vers > 0 ? long(r) - c.s : c.s; for (let t = 0; t < 12 && d < portee; t++) {
        const n: number | undefined = (vers > 0) === droit ? q.noeudArrivee : q.noeudDepart, nd: NoeudMonde | undefined = noeuds[n ?? -1]; if (n === undefined || !nd || nd.rayon) { d -= nd?.rayon ?? 0; break; }
        const fin = (vers > 0) === droit ? q.points[q.points.length - 1] : q.points[0], tx = fin.tx * (droit ? 1 : -1) * vers, tz = fin.tz * (droit ? 1 : -1) * vers; let m: Bout | null = null, v = 0.9;
        for (const o of parNoeud.get(n) ?? []) { if (o === q || genre(o) !== G || o.niveau || o.peage) continue; const part: boolean = o.noeudDepart === n, p = part ? o.points[0] : o.points[o.points.length - 1], cs = (p.tx * tx + p.tz * tz) * (part ? 1 : -1); if (cs > v && !(G === 1 && part !== (vers > 0))) { v = cs; m = { r: o, droit: part === (vers > 0), de: d, avant: vers < 0 }; } }
        if (!m) break; l.push(m); q = m.r; droit = m.droit; d += long(q); } return { l, fin: d }; };
      // Barrière au ras d'un carrefour : elle recule le long de sa route, pour que chacun ait le temps de gagner son couloir.
      const avC = suite(-1, 60).fin, apC = suite(1, 60).fin, MIN = 42; if (avC < MIN && apC > MIN) c.s = Math.min(c.s + Math.min(MIN - avC, apC - MIN), Math.max(c.s, long(r) - 1)); else if (apC < MIN && avC > MIN) c.s = Math.max(c.s - Math.min(MIN - apC, avC - MIN), Math.min(c.s, 1));
      // Une bretelle qui converge borne l'esplanade : elle garde sa chaussée à elle jusqu'à la jonction. [distance à la barrière, côté, place au-delà du bord]
      const genes: [number, number, number][] = [], chaine = [...suite(-1, 340).l, ...suite(1, 340).l], autour = routes.filter((o) => o !== r && !o.niveau && !chaine.some((b) => b.r === o)).flatMap((o) => o.points.filter((p) => Math.abs(p.x - g.x) < 480 && Math.abs(p.z - g.z) < 480).map((p) => [p.x, p.z, o.largeur / 2 + 1] as const));
      const noter = (o: TronconRoute, droit: boolean, a0: number) => { for (let i = 0; i < o.points.length; i += 2) { const p = o.points[i], a = a0 + (droit ? p.s : long(o) - p.s), k = droit ? 1 : -1; if (Math.abs(a) > 360) continue; let D = Infinity, E = Infinity; for (const [x, z, w] of autour) { const dx = x - p.x, dz = z - p.z; if (Math.abs(dx * p.tx + dz * p.tz) > 6) continue; const d = (-dx * p.tz + dz * p.tx) * k, e = Math.abs(d) - w - o.largeur / 2; if (d > 0) D = Math.min(D, e); else E = Math.min(E, e); } if (D < 60) genes.push([a, 1, D]); if (E < 60) genes.push([a, -1, E]); } };
      noter(r, true, -c.s); for (const b of chaine) noter(b.r, b.droit, b.avant ? -b.de - long(b.r) : b.de);
      // Biseau le plus long de chaque côté ; si la place manque, ce côté perd un couloir, jusqu'à un évasement de 1 pour 2 au plus.
      type Biseaux = { avant: number; apres: number }; let bD: Biseaux = { avant: 0, apres: 0 }, bG = bD;
      const mesurer = (W: number, cotes: readonly number[]): Biseaux => { const l = ([-1, 1] as const).map((vers) => { const emprise = (vers > 0) === sensG ? g.avant : g.arriere, but = Math.max(rapide ? 60 : 25, W * 8), fin = (vers > 0 ? ap : av).fin; let b = Math.max(0, Math.min(but, emprise > plat + 30 ? Math.max(but * 0.6, emprise - plat) : but, fin - plat - 3)); for (; b > 0; b -= 8) if (!genes.some(([a, k, e]) => { const d = a * vers - plat; return cotes.includes(k) && d > 0 && d < b && W * (1 - lisse(d / b)) > Math.max(0, e) + 0.6; })) break; return Math.max(0, b); }); return { avant: l[0], apres: l[1] }; };
      for (let mD = voulus, mG = voulus; ;) {
        ranger(mD, mG); av = suite(-1); ap = suite(1); plat = Math.max(Math.min(plat, 7), Math.min(plat, Math.min(av.fin, ap.fin) - 3 - Math.max(dD, dG) * 3.6));
        bD = mesurer(G === 1 ? Math.max(dD, dG) : dD, G === 1 ? [1, -1] : [1]); bG = G === 1 ? bD : mesurer(dG, [-1]); const kD = Math.min(bD.avant, bD.apres) / ((G === 1 ? Math.max(dD, dG) : dD) * 3.6 || 1), kG = G === 1 ? kD : Math.min(bG.avant, bG.apres) / (dG * 3.6 || 1);
        const moinsD = kD < 1 && mD > 1, moinsG = kG < 1 && mG > 1; if (moinsD) mD--; if (moinsG) mG--; if (moinsD || moinsG) continue;
        // Même un seul couloir ne tient pas : il revient sur la chaussée, à mesure que l'élargissement manque.
        if (kD < 1) dD *= kD; if (kG < 1) dG *= kG; couloirs = couloirs.map((d) => { const k = Math.min(1, d > 0 ? kD : kG), file = G === 1 ? 0 : Math.sign(d) * (r.largeur / 4); return r.terrePlein ? d : file + (d - file) * k; }); break;
      }
      const q0 = { gare: g.cle, s: c.s, plat, ...bD, ...(G === 1 ? {} : { gauche: bG }), couloirs }, envers = { ...q0, avant: bG.apres, apres: bG.avant, ...(G === 1 ? {} : { gauche: { avant: bD.apres, apres: bD.avant } }), couloirs: couloirs.map((d) => -d) }, portee = plat + Math.max(bD.avant, bD.apres, bG.avant, bG.apres);
      const poser = (o: TronconRoute, s: number, droit: boolean) => {
        const q = { ...(droit ? q0 : envers), s }, n = o.points.length, D = new Float32Array(n), E = new Float32Array(n); if (s + portee <= 0 || s - portee >= long(o)) return; o.peage = q;
        o.points.forEach((p, i) => { const w = partPlateforme(q, p.s - s), v = partPlateforme(q, p.s - s, -1); const ecart = (r.largeur - o.largeur) / 2, a = o.surLargeurD?.[i] ?? 0, b = o.surLargeurG?.[i] ?? 0; D[i] = a + w * Math.max(0, (droit ? dD : dG) + ecart - a); E[i] = b + v * Math.max(0, (droit ? dG : dD) + ecart - b); p.devers *= 1 - Math.max(w, v); }); o.surLargeurD = D; o.surLargeurG = E; faits.push(o); annoncer(o, q);
      }, faits: TronconRoute[] = [];
      /** Limites qui descendent vers la barrière, et panneau d'annonce à l'entrée de l'esplanade, pour chaque sens. */
      const annoncer = (o: TronconRoute, q: NonNullable<TronconRoute["peage"]>) => {
        const L = long(o); for (const sens of o.sensUnique ? [1] as const : [1, -1] as const) {
          const fond = q.plat + (sens > 0 ? q.avant : (q.gauche ?? q).apres); let de = 0; for (const [limite, a] of [[50, 110], [70, 200], [90, 320]] as const) { const b = a > fond - 40 ? fond : a; if (b - de < 15) break; const s0 = borne(sens > 0 ? q.s - b : q.s + de, 0, L), s1 = borne(sens > 0 ? q.s - de : q.s + b, 0, L); if (limite < o.vitesseMax && s1 - s0 > 15) (o.approches ??= []).push({ limite, sens, s0, s1 }); de = b; }
          const s = q.s - sens * (fond + 4); if (fond < 90 || s < 2 || s > L - 2) continue; let i = 1; while (i < o.points.length - 1 && o.points[i].s < s) i++; const p = o.points[i], d = o.largeur / 2 + 2.6; gare.panneaux.push({ x: p.x - p.tz * d * sens, z: p.z + p.tx * d * sens, y: p.y, cap: Math.atan2(p.tx * sens, -p.tz * sens) });
        }
      };
      poser(r, c.s, true); for (const b of ap.l) poser(b.r, b.droit ? -b.de : long(b.r) + b.de, b.droit); for (const b of av.l) poser(b.r, b.droit ? long(b.r) + b.de : -b.de, b.droit);
      if (couloirs.length + G / 4 > force) { force = couloirs.length + G / 4; axe = faits; }
      // Ce qui se dresse : un îlot de chaque côté de chaque couloir, un auvent par route.
      let i = 1; while (i < r.points.length - 1 && r.points[i].s < c.s) i++; const A = r.points[i - 1], B = r.points[i], t = borne((c.s - A.s) / (B.s - A.s || 1), 0, 1), X = A.x + (B.x - A.x) * t, Z = A.z + (B.z - A.z) * t, Y = A.y + (B.y - A.y) * t, h = Math.hypot(A.tx + B.tx, A.tz + B.tz), tx = (A.tx + B.tx) / h, tz = (A.tz + B.tz) / h, avant = Math.atan2(tx, -tz);
      const en = (d: number, sens = 1): BarrierePosee => ({ x: X - tz * d, z: Z + tx * d, y: Y, cap: sens > 0 ? avant : avant + Math.PI }), sens = (d: number) => (G === 1 || d > 0 ? 1 : -1);
      for (const d of couloirs) gare.couloirs.push(en(d, sens(d)));
      const ilots = new Map<number, number>(); for (const d of couloirs) for (const e of [-1, 1]) ilots.set(Math.round((d + (e * PAS_COULOIR) / 2) * 10), sens(d)); for (const [d, s] of ilots) if (!r.terrePlein || Math.abs(d / 10) > r.terrePlein.demi) gare.ilots.push(en(d / 10, s));
      const d0 = Math.min(...couloirs) - PAS_COULOIR / 2 - 1.2, d1 = Math.max(...couloirs) + PAS_COULOIR / 2 + 1.2; gare.auvents.push({ ...en((d0 + d1) / 2), large: d1 - d0 }); gare.y = Y; gare.grande ||= couloirs.length > 6;
    }
    nivelerEsplanade(axe, routes, noeuds); for (const l of [gare.couloirs, gare.ilots, gare.auvents]) for (const b of l) b.y = hauteurSur(routes, b.x, b.z) ?? b.y;
    gare.y = gare.auvents[0]?.y ?? gare.y; out.push(gare);
  }
  return out;
}
