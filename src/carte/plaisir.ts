// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Départementales de campagne de la grande carte et droites assouplies. Les tracés sont calculés d'avance par `outils/tracerPlaisir.ts`
 * (`plaisirTraces.ts`, `droitesTraces.ts` : vider l'une des listes puis relancer `outils/poserFonds.ts` retire l'un sans l'autre) ; ici on ne fait que les dérouler. Une route est une suite de tangentes : à chaque sommet, un arc de rayon donné,
 * précédé et suivi d'un raccord progressif. Tout s'ajoute après le reste du monde : rien d'existant ne bouge, hors l'intérieur des
 * portions assouplies, qui gardent leurs bouts, leur nombre de points et leurs altitudes.
 */
import { deversAutoroute } from "./courbes.ts";
import type { DonneesMonde, NoeudMonde, PointRoute, TronconRoute } from "./types.ts";

/** Sommet : x, z, rayon de l'arc (m). Les deux bouts ont un rayon nul. */
export type Sommet = readonly [number, number, number];
export interface RoutePlaisir { id: string; nom: string; zone: string; de: number; a: number; sommets: readonly Sommet[]; /** Altitudes tous les `PAS_PROFIL` m environ, d'un bout à l'autre. */ profil: readonly number[] }
/** Portion d'une route existante, du point `i0` au point `i1` exclus : ces deux-là ne bougent pas. */
export interface Assouplie { route: string; i0: number; i1: number; sommets: readonly Sommet[]; /** Légère courbure ajoutée ensuite (`courbesTraces.ts`). `sol` : tronçon et rang de départ avant la découpe des autoroutes, pour façonner le relief. */ legere?: true; sol?: readonly [string, number] }
export const PAS_PROFIL = 40, LARGEUR_PLAISIR = 7, VITESSE_PLAISIR = 90;
/** Chaussée assez large (m) pour passer à 90 une fois ses courbes ouvertes. */
export const LARGEUR_90 = 8.4;
/** Départementale de plaisir : limite à 90, ni radar ni élément tiré au hasard d'avant elle. « courbe- » : celles de Courbelande. */
export const estPlaisir = (id: string) => id.startsWith("plaisir-") || id.startsWith("courbe-");

/** Longueur du raccord progressif d'un virage : un tiers du rayon, 35 à 90 m (davantage dans les très grandes courbes), sans manger plus des deux tiers du virage. */
export const raccordDe = (R: number, angle: number) => Math.min(Math.max(35, Math.min(90, R * 0.36), R > 1000 ? R * 0.1 : 0), R * angle * 0.66);
/** Longueur de tangente prise par un virage de rayon `R` et d'angle `angle` (rad), raccords compris. */
export function tangenteDe(R: number, angle: number): number { const L = raccordDe(R, angle); return (R + (L * L) / (24 * R)) * Math.tan(angle / 2) + L / 2; }

/** Points de l'axe tous les `pas` m environ, courbure comprise. */
export function derouler(S: readonly Sommet[], pas = 4): { x: number; z: number; k: number }[] {
  const out = [{ x: S[0][0], z: S[0][1], k: 0 }];
  const droit = (x: number, z: number) => { const a = out[out.length - 1], l = Math.hypot(x - a.x, z - a.z), n = Math.max(1, Math.round(l / pas)); if (l > 0.01) for (let i = 1; i <= n; i++) out.push({ x: a.x + ((x - a.x) * i) / n, z: a.z + ((z - a.z) * i) / n, k: 0 }); };
  for (let i = 1; i < S.length - 1; i++) {
    const [x, z, R] = S[i], ax = x - S[i - 1][0], az = z - S[i - 1][1], bx = S[i + 1][0] - x, bz = S[i + 1][1] - z, la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    const signe = Math.sign(ax * bz - az * bx) || 1, angle = Math.acos(Math.max(-1, Math.min(1, (ax * bx + az * bz) / (la * lb)))); if (angle < 0.004) continue;
    const T = tangenteDe(R, angle), Lr = raccordDe(R, angle), total = R * angle + Lr, n = Math.max(8, Math.round(total / pas)), h = total / n;
    const x0 = x - (ax / la) * T, z0 = z - (az / la) * T, x1 = x + (bx / lb) * T, z1 = z + (bz / lb) * T; droit(x0, z0);
    // Intégration du cap, puis report de l'écart d'arrondi (quelques centimètres) le long de l'arc
    const kDe = (s: number) => Math.min(1, s / Lr, (total - s) / Lr) / R, pts: { x: number; z: number; k: number }[] = []; let px = x0, pz = z0, c = 0;
    for (let j = 1; j <= n; j++) { for (let q = 0; q < 4; q++) { const s = (j - 1 + (q + 0.5) / 4) * h, d = (kDe(s) * h) / 4, m = signe * (c + d / 2); px += ((ax * Math.cos(m) - az * Math.sin(m)) / la) * (h / 4); pz += ((ax * Math.sin(m) + az * Math.cos(m)) / la) * (h / 4); c += d; } pts.push({ x: px, z: pz, k: signe * kDe(j * h) }); }
    const ex = x1 - px, ez = z1 - pz; pts.forEach((p, j) => out.push({ x: p.x + (ex * (j + 1)) / n, z: p.z + (ez * (j + 1)) / n, k: p.k }));
  }
  const f = S[S.length - 1]; droit(f[0], f[1]); return out;
}

/** Points à intervalles égaux le long d'un axe déroulé : `n` intervalles. */
export function repartirPoints(axe: readonly { x: number; z: number }[], n: number): { pts: { x: number; z: number }[]; longueur: number } {
  const c = [0]; for (let i = 1; i < axe.length; i++) c.push(c[i - 1] + Math.hypot(axe[i].x - axe[i - 1].x, axe[i].z - axe[i - 1].z));
  const longueur = c[c.length - 1], pts: { x: number; z: number }[] = []; let k = 0;
  for (let i = 0; i <= n; i++) { const s = (longueur * i) / n; while (k < c.length - 2 && c[k + 1] < s) k++; const t = Math.min(1, (s - c[k]) / (c[k + 1] - c[k] || 1)); pts.push({ x: axe[k].x + (axe[k + 1].x - axe[k].x) * t, z: axe[k].z + (axe[k + 1].z - axe[k].z) * t }); }
  return { pts, longueur };
}

const lisse = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a || 1))); return t * t * (3 - 2 * t); };
/** Tangentes, courbure et dévers refaits entre deux rangs, comme le fait le générateur pour toute route. */
function finir(P: PointRoute[], i0: number, i1: number, dur: number, max: number, loi = (k: number) => Math.max(-max, Math.min(max, -k * dur))) {
  const n = P.length;
  for (let i = i0; i <= i1; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; P[i].tx = (b.x - a.x) / l; P[i].tz = (b.z - a.z) / l; }
  for (let i = i0; i <= i1; i++) { const a = P[Math.max(0, i - 3)], b = P[Math.min(n - 1, i + 3)]; P[i].courbure = (a.tx * b.tz - a.tz * b.tx) / Math.max(2, b.s - a.s); }
  const brut = P.map((p) => loi(p.courbure));
  for (let i = i0; i <= i1; i++) { let s = 0, c = 0; for (let j = Math.max(0, i - 8); j <= Math.min(n - 1, i + 8); j++) { s += brut[j]; c++; } P[i].devers = s / c; }
}

/** Dévers des départementales : 1 % par 1/700 de courbure, 4,5 % au plus. */
const DEVERS = 7, DEVERS_MAX = 0.045;
type Bout = Pick<NoeudMonde, "x" | "y" | "z" | "rayon">;
/** Tronçon prêt à rejoindre le monde ; les paliers des carrefours restent plats. */
export function tracerPlaisir(r: RoutePlaisir, A: Bout, B: Bout, plateau: number): TronconRoute {
  const rayonA = A.rayon ?? plateau, rayonB = B.rayon ?? plateau, axe = derouler([[A.x, A.z, 0], ...r.sommets.slice(1, -1), [B.x, B.z, 0]]), L = axe.slice(1).reduce((l, p, i) => l + Math.hypot(p.x - axe[i].x, p.z - axe[i].z), 0), n = Math.max(8, Math.round(L / 5.5)), { pts, longueur } = repartirPoints(axe, n), Q = r.profil, m = Q.length - 1;
  const y = (u: number) => { const i = Math.min(m - 1, Math.floor(u)), t = u - i, a = Q[Math.max(0, i - 1)], b = Q[i], c = Q[i + 1], d = Q[Math.min(m, i + 2)], t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b + ((t3 - 2 * t2 + t) * (c - a)) / 2 + (3 * t2 - 2 * t3) * c + ((t3 - t2) * (d - b)) / 2; };
  const P: PointRoute[] = pts.map((p, i) => ({ x: p.x, z: p.z, y: y((m * i) / n), tx: 0, tz: -1, courbure: 0, devers: 0, s: (longueur * i) / n }));
  // Plat sur le carrefour, puis la pente naît peu à peu : aucune marche au bord du plateau
  for (const p of P) { p.y = A.y + (p.y - A.y) * lisse(rayonA + 2, rayonA + 42, p.s); p.y = B.y + (p.y - B.y) * lisse(rayonB + 2, rayonB + 42, longueur - p.s); }
  finir(P, 0, n, DEVERS, DEVERS_MAX); for (const p of P) p.devers *= Math.min(lisse(rayonA, rayonA + 48, p.s), lisse(rayonB, rayonB + 48, longueur - p.s));
  return { id: r.id, nom: r.nom, zone: r.zone, points: P, largeur: LARGEUR_PLAISIR, voies: 2, sensUnique: false, vitesseMax: VITESSE_PLAISIR, surface: "bitume", niveau: 0, importance: 3, noeudDepart: r.de, noeudArrivee: r.a };
}

/** Nouveaux points intérieurs d'une portion : même nombre, mêmes altitudes, mêmes bouts. */
export function pointsAssouplis(a: Assouplie): { x: number; z: number }[] { return repartirPoints(derouler(a.sommets), a.i1 - a.i0).pts; }
/** Applique les portions d'une même route ; les abscisses sont refaites, la route s'allonge de quelques mètres. */
export function assouplir(r: TronconRoute, portions: readonly Assouplie[]) {
  const P = r.points.map((p) => ({ ...p }));
  for (const a of portions) { const N = pointsAssouplis(a); for (let i = a.i0 + 1; i < a.i1; i++) { P[i].x = N[i - a.i0].x; P[i].z = N[i - a.i0].z; } }
  // Abscisses : pas d'origine hors des portions, pas mesuré dedans
  const dans = (i: number) => portions.some((a) => i > a.i0 && i <= a.i1); for (let i = 1; i < P.length; i++) P[i].s = P[i - 1].s + (dans(i) ? Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z) : r.points[i].s - r.points[i - 1].s);
  for (const a of portions) { const d = [a.i0, a.i1].map((i) => r.points[i].devers); finir(P, a.i0 + 1, a.i1 - 1, 5, 0.04, r.autoroute ? deversAutoroute : undefined); for (let k = 1; k < 9 && a.i0 + k < a.i1 - k; k++) { const w = lisse(0, 9, k); P[a.i0 + k].devers = d[0] + (P[a.i0 + k].devers - d[0]) * w; P[a.i1 - k].devers = d[1] + (P[a.i1 - k].devers - d[1]) * w; } }
  r.origine = r.points[r.points.length - 1].s; 
  // Retouche légère : la limite ne change pas, et un radar garde sa place.
  if (portions.every((a) => a.legere)) r.courbee = { s: Float64Array.from(r.points, (p) => p.s), portions: portions.map((a) => [a.i0, a.i1]) };
  else if (r.largeur >= LARGEUR_90 && r.vitesseMax >= 90) r.roulante = true;
  r.points = P;
}

/**
 * Position sauvegardée sur une droite depuis assouplie, et qui n'est plus sur aucune chaussée : la même abscisse, du même côté de la route d'aujourd'hui.
 * `null` si elle n'a pas besoin de bouger. L'altitude ne change pas le long d'une portion.
 */
export function reposer(d: Pick<DonneesMonde, "routes" | "routesAnciennes">, bord: (x: number, z: number) => number, x: number, z: number, cap: number): { x: number; z: number; cap: number } | null {
  if (!d.routesAnciennes || bord(x, z) < -0.5) return null;
  const par = new Map(d.routes.map((r) => [r.id, r]));
  for (const A of d.routesAnciennes) {
    const N = par.get(A.id); if (!N || N.points === A.points) continue;
    for (let i = 0; i < A.points.length; i++) {
      const p = A.points[i], q = N.points[i], e = (x - p.x) * -p.tz + (z - p.z) * p.tx; if (Math.hypot(x - p.x, z - p.z) > A.largeur / 2 + 3 || (p.x === q.x && p.z === q.z)) continue;
      const lat = Math.max(-1, Math.min(1, e / (A.largeur / 4))) * (A.largeur / 4); return { x: q.x - q.tz * lat, z: q.z + q.tx * lat, cap: cap + Math.atan2(q.tz, q.tx) - Math.atan2(p.tz, p.tx) };
    }
  }
  return null;
}
