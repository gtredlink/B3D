// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Contrôle et réparation d'une tuile réelle, après conversion et avant tout affichage. Les données publiques contiennent de tout :
 * chaque défaut a une réparation simple et déterministe, et une tuile irréparable se réduit à son relief. Jamais d'exception.
 * Les routes qui touchent une couture ne sont jamais retirées : la tuile voisine compte dessus.
 */
import { CASES_TUILE, NB_RELIEF, type TuileReelle } from "./tuile.ts";

type Route = TuileReelle["routes"][number];
export type Defaut = "format" | "extremite" | "saut" | "pente" | "doublon" | "isolee" | "batiment sur route" | "service" | "conversion";
export interface Bilan { tuile: TuileReelle; defauts: Partial<Record<Defaut, number>>; /** Réduite à son relief. */ repli: boolean }
export const PENTE_MAX = 0.2;

/** Points absolus d'une route (m, m, m), depuis le coin nord-ouest de la tuile. */
export function pointsDe(r: Route): [number, number, number][] {
  const p = r[14], l: [number, number, number][] = []; let x = 0, z = 0, y = 0, vx = 0, vz = 0, vy = 0;
  for (let i = 0; i < p.length; i += 3) { if (i) { x += vx += p[i]; z += vz += p[i + 1]; y += vy += p[i + 2]; } else { x = p[0]; z = p[1]; y = p[2]; } l.push([x / 100, z / 100, y / 100]); }
  return l;
}
function coder(l: readonly (readonly number[])[]): number[] {
  const pts: number[] = []; let ax = 0, az = 0, ay = 0, vx = 0, vz = 0, vy = 0;
  l.forEach(([a, b, c], i) => { const x = Math.round(a * 100), z = Math.round(b * 100), y = Math.round(c * 100); if (!i) pts.push(x, z, y); else { const dx = x - ax, dz = z - az, dy = y - ay; pts.push(dx - vx, dz - vz, dy - vy); vx = dx; vz = dz; vy = dy; } ax = x; az = z; ay = y; });
  return pts;
}
const couture = (id: string) => id.endsWith("c");
/** Tuile aux valeurs bornées : à vérifier aussi à la relecture du cache, qu'une conversion ancienne ou un stockage abîmé a pu fausser. */
export function saine(t: TuileReelle): boolean {
  const dans = (l: unknown, min: number, max: number) => Array.isArray(l) && l.length <= 400_000 && l.every((v) => typeof v === "number" && v >= min && v <= max);
  if (t?.v !== 1 || !dans(t.h, -2e5, 2e5) || typeof t.sol !== "string" || t.sol.length > 40_000 || !dans(t.bat, -30_000, 100_000)) return false;
  if (![t.noms, t.noeuds, t.routes, t.eaux, t.services].every((l) => Array.isArray(l) && l.length <= 20_000)) return false;
  for (let i = 0; i + 6 < t.bat.length; i += 7) if (t.bat[i + 3] > 5000 || t.bat[i + 4] > 5000) return false;
  if (!t.noeuds.every((n) => dans([n[1], n[2], n[3], n[4]], -1e7, 1e7))) return false;
  if (!t.eaux.every((e) => dans(e, -1e6, 1e6))) return false;
  if (t.peages !== undefined && !(Array.isArray(t.peages) && t.peages.length <= 60 && t.peages.every((p) => dans(p, -1e6, 1e6) && p.length >= 6 && p.length <= 80))) return false;
  return t.routes.every((r) => { const p = r?.[14]; return dans(p, -1e7, 1e7) && p.length <= 60_000 && pointsDe(r).every(([x, z]) => Math.abs(x) < 6000 && Math.abs(z) < 6000); });
}
const fini = (l: readonly unknown[]) => l.every((v) => typeof v === "number" && Number.isFinite(v));
/** Relief et couleurs seuls : on roule dans l'herbe, mais on roule. */
export const depouiller = (t: Partial<TuileReelle> | null | undefined): TuileReelle => ({
  v: 1, h: Array.isArray(t?.h) && t.h.length === NB_RELIEF ** 2 && fini(t.h) ? t.h : new Array(NB_RELIEF ** 2).fill(0), sol: typeof t?.sol === "string" && casesDe(t.sol) === CASES_TUILE ** 2 ? t.sol : `${CASES_TUILE ** 2}a`,
  noms: [""], noeuds: [], routes: [], bat: [], eaux: [], services: [], lieux: Array.isArray(t?.lieux) ? t.lieux : [], osm: t?.osm ?? 0,
});
const casesDe = (sol: string) => { let n = 0; for (const m of sol.matchAll(/(\d*)([a-f])/g)) n += Number(m[1] || 1); return n; };

/** Le rectangle (demi-côtés l, p, cap en degrés) mord-il un disque de rayon r ? */
const mord = (bx: number, bz: number, c: number, s: number, l: number, p: number, x: number, z: number, r: number) => { const dx = x - bx, dz = z - bz, u = Math.max(0, Math.abs(dx * c + dz * s) - l), w = Math.max(0, Math.abs(-dx * s + dz * c) - p); return u * u + w * w < r * r; };

export function controler(brute: TuileReelle): Bilan {
  const defauts: Bilan["defauts"] = {}, noter = (d: Defaut, n = 1) => { defauts[d] = (defauts[d] ?? 0) + n; };
  try {
    if (brute.v !== 1 || brute.h.length !== NB_RELIEF ** 2 || !fini(brute.h) || casesDe(brute.sol) !== CASES_TUILE ** 2 || !fini(brute.bat) || brute.bat.length % 7) { noter("format"); return { tuile: depouiller(brute), defauts, repli: true }; }
    const noeuds = new Map(brute.noeuds.filter((n) => fini([n[1], n[2], n[3], n[4]])).map((n) => [n[0], n]));
    // ----- Routes : chacune saine pour elle-même -----
    let routes: { r: Route; p: [number, number, number][]; change: boolean }[] = [];
    for (const r of brute.routes) {
      const A = noeuds.get(r[1]), B = noeuds.get(r[2]), p = fini(r[14]) ? pointsDe(r) : []; if (!A || !B || p.length < 2 || !(r[5] > 0)) { noter("extremite"); continue; }
      const ecart = (n: typeof A, q: number[]) => Math.hypot(n[1] / 100 - q[0], n[2] / 100 - q[1]); // Chaussée d'autoroute seule, bretelle : elle aboutit dans sa moitié de la voie rapide, à côté du nœud (17 m pour quatre voies par sens).
      const large = A[4] && B[4] ? 1 : 20; if (ecart(A, p[0]) > large || ecart(B, p[p.length - 1]) > large) { noter("extremite"); if (!couture(r[1]) && !couture(r[2])) continue; }
      let saut = false; for (let i = 1; i < p.length; i++) if (Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) > 30) saut = true; if (saut) { noter("saut"); if (!couture(r[1]) && !couture(r[2])) continue; }
      // Pente : les bouts restent, l'intérieur se tend jusqu'à respecter la limite (ou la pente moyenne si elle est déjà plus forte).
      const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const tot = L[L.length - 1], trop = () => p.some((q, i) => i > 0 && Math.abs(q[2] - p[i - 1][2]) > PENTE_MAX * (L[i] - L[i - 1]) + 0.03); let change = false;
      if (trop()) { noter("pente"); change = true; const y0 = p[0][2], y1 = p[p.length - 1][2], droite = (i: number) => y0 + ((y1 - y0) * L[i]) / (tot || 1), pentes = p.map((q, i) => q[2] - droite(i)); for (const f of [0.8, 0.6, 0.4, 0.2, 0]) { p.forEach((q, i) => { q[2] = droite(i) + pentes[i] * f; }); if (!trop()) break; } }
      routes.push({ r, p, change });
    }
    // ----- Doublons : mêmes carrefours, même milieu -----
    const vus = new Map<string, [number, number, number][]>(); routes = routes.filter(({ r, p }) => { const k = [r[1], r[2]].sort().join(), m = p[p.length >> 1], l = vus.get(k); if (l?.some((q) => Math.hypot(q[0] - m[0], q[1] - m[1]) < 4) && !couture(r[1]) && !couture(r[2])) { noter("doublon"); return false; } if (l) l.push(m); else vus.set(k, [m]); return true; });
    // ----- Morceaux de réseau sans lien avec le reste, trop courts pour y rouler -----
    const chef = new Map<string, string>(), racine = (k: string): string => { let c = k; while (chef.get(c) !== undefined && chef.get(c) !== c) c = chef.get(c)!; return c; }; for (const { r } of routes) { const a = racine(r[1]), b = racine(r[2]); if (a !== b) chef.set(a, b); }
    const long = new Map<string, number>(), lie = new Set<string>(); for (const { r, p } of routes) { const k = racine(r[1]); let d = 0; for (let i = 1; i < p.length; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); long.set(k, (long.get(k) ?? 0) + d); if (couture(r[1]) || couture(r[2])) lie.add(k); }
    routes = routes.filter(({ r }) => { const k = racine(r[1]); if (lie.has(k) || long.get(k)! >= 400) return true; noter("isolee"); return false; });
    // ----- Bâtiments : aucun sur une chaussée -----
    const CASE = 40, grille = new Map<number, [number, number, number][]>(), cle = (x: number, z: number) => (Math.floor(x / CASE) + 50) * 1000 + Math.floor(z / CASE) + 50;
    for (const { r, p } of routes) if (r[10] >= 0) p.forEach(([x, z], i) => { const R = r[5] / 20 + 0.3, q = p[i + 1]; for (const f of q && Math.hypot(q[0] - x, q[1] - z) > 3 ? [0, 0.5] : [0]) { const v: [number, number, number] = [f ? (x + q[0]) / 2 : x, f ? (z + q[1]) / 2 : z, R], k = cle(v[0], v[1]), l = grille.get(k); if (l) l.push(v); else grille.set(k, [v]); } });
    for (const n of noeuds.values()) if (n[4] > 0) { const v: [number, number, number] = [n[1] / 100, n[2] / 100, n[4] / 10], k = cle(v[0], v[1]), l = grille.get(k); if (l) l.push(v); else grille.set(k, [v]); }
    const bat: number[] = [], b = brute.bat;
    for (let i = 0; i < b.length; i += 7) {
      const x = b[i] / 10, z = b[i + 1] / 10, a = (b[i + 2] * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), l = b[i + 3] / 20, p = b[i + 4] / 20, R = Math.hypot(l, p) + 25; let touche = false;
      for (let u = Math.floor((x - R) / CASE); !touche && u <= Math.floor((x + R) / CASE); u++) for (let w = Math.floor((z - R) / CASE); !touche && w <= Math.floor((z + R) / CASE); w++) touche = grille.get((u + 50) * 1000 + w + 50)?.some((q) => mord(x, z, c, s, l, p, q[0], q[1], q[2])) ?? false;
      if (touche) noter("batiment sur route"); else bat.push(...b.slice(i, i + 7));
    }
    // ----- Services : sur une route qui existe encore -----
    const parId = new Map(routes.map((q) => [q.r[0], q])), services = brute.services.filter((q) => { const r = parId.get(q[1]); if (r && q[2] > 0 && q[2] < r.p.length - 1) return true; noter("service"); return false; });
    const utiles = new Set(routes.flatMap(({ r }) => [r[1], r[2]])), propres = Object.keys(defauts).length === 0;
    return { tuile: propres ? brute : { ...brute, noeuds: brute.noeuds.filter((n) => utiles.has(n[0])), routes: routes.map(({ r, p, change }) => (change ? ([...r.slice(0, 14), coder(p)] as unknown as Route) : r)), bat, services, eaux: brute.eaux.filter((e) => fini(e) && e.length >= 7) }, defauts, repli: false };
  } catch { noter("conversion"); return { tuile: depouiller(brute), defauts, repli: true }; }
}
