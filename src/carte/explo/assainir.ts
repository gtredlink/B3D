// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Contrôle des données reçues avant conversion : aucune boucle de la conversion ne doit dépendre d'une valeur aberrante.
 * Objets géographiques : nombres finis, étendue et nombre de points bornés, proches de la tuile. Voies OpenStreetMap : découpées
 * à la tuile et sa marge, segment par segment, si bien qu'une longue route qui la traverse reste.
 */
import { versLambert } from "./projection.ts";

/** Au-delà, un objet est écarté (m). Les tronçons réels ne mesurent que quelques kilomètres. */
export const ETENDUE_MAX = 30_000, POINTS_MAX = 20_000;
const ELOIGNE = 40_000, MARGE_OSM = 200;

export function objetSain(f: any, cx: number, cy: number): boolean {
  if (!f?.properties || !Array.isArray(f.geometry?.coordinates)) return false;
  let n = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const voir = (c: any, prof: number): boolean => {
    if (!Array.isArray(c) || prof > 4) return false;
    if (typeof c[0] === "number") {
      const [x, y, z = 0] = c; if (++n > POINTS_MAX || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || Math.abs(x - cx) > ELOIGNE || Math.abs(y - cy) > ELOIGNE) return false;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); return true;
    }
    return c.length <= POINTS_MAX && c.every((q) => voir(q, prof + 1));
  };
  return voir(f.geometry.coordinates, 0) && n > 0 && x1 - x0 <= ETENDUE_MAX && y1 - y0 <= ETENDUE_MAX;
}

const lisible = (g: any) => Number.isFinite(g?.lat) && Number.isFinite(g?.lon) && Math.abs(g.lat) <= 85 && Math.abs(g.lon) <= 180;
/** Nœuds et voies utiles à une tuile dont le coin sud-ouest est (x0, y0). */
export function osmSain(elements: readonly any[], x0: number, y0: number, cote: number): any[] {
  const bas = [x0 - MARGE_OSM, y0 - MARGE_OSM], haut = [x0 + cote + MARGE_OSM, y0 + cote + MARGE_OSM], out: any[] = [];
  for (const o of elements) {
    if (!o?.tags || typeof o.tags !== "object") continue;
    // Les lieux habités comptent un peu plus loin que la tuile : la conversion les trie elle-même.
    if (o.type === "node") { if (lisible(o)) out.push(o); continue; }
    if (!Array.isArray(o.geometry) || o.geometry.length > POINTS_MAX) continue;
    let morceau: { lat: number; lon: number }[] = [], a: any = null, A: number[] = [];
    const clore = () => { if (morceau.length > 1) out.push({ type: "way", tags: o.tags, geometry: morceau }); morceau = []; };
    for (const b of o.geometry) {
      if (!lisible(b)) { clore(); a = null; continue; }
      const B = versLambert(b.lon, b.lat);
      if (a) {
        // Liang-Barsky : la part [t0, t1] du segment qui tombe dans la fenêtre.
        let t0 = 0, t1 = 1;
        for (const k of [0, 1]) { const d = B[k] - A[k]; if (!d) { if (A[k] < bas[k] || A[k] > haut[k]) t1 = -1; continue; } const u = (bas[k] - A[k]) / d, v = (haut[k] - A[k]) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
        if (t0 <= t1) {
          const en = (t: number) => ({ lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t });
          if (!morceau.length || t0 > 0) { clore(); morceau.push(t0 > 0 ? en(t0) : a); }
          morceau.push(t1 < 1 ? en(t1) : b);
          if (t1 < 1) clore();
        } else clore();
      }
      a = b; A = B;
    }
    clore();
  }
  return out;
}
