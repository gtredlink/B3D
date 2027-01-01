// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Exploration : là où deux chaussées réelles se recouvrent (bretelle qui longe l'autoroute, voies qui se rejoignent), seule la principale garde ses lignes. */
import type { TronconRoute } from "../types.ts";

export interface Bande { s0: number; s1: number; lat: number; lat1?: number; larg: number }
type Point = { r: TronconRoute; i: number };
const MAILLE = 40, PAS = 2, MARGE = 0.35;
const rang = (r: TronconRoute) => (r.terrePlein ? 0 : 100) + (r.bretelle ? 50 : 0) + r.importance * 5 - Math.min(4, r.largeur / 8);
/** Vrai si `q` passe avant `r` : ordre complet, le même quelle que soit la tuile. */
export const prioritaire = (q: TronconRoute, r: TronconRoute) => { const d = rang(q) - rang(r); return d < 0 || (d === 0 && q.id < r.id); };

export class MarquesNettes {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private grille = new Map<number, Point[]>();
  private cle(x: number, z: number) { return (Math.floor(x / MAILLE) + 5000) * 10_000 + Math.floor(z / MAILLE) + 5000; }
  constructor(routes: readonly TronconRoute[]) { for (const r of routes) r.points.forEach((p, i) => { const k = this.cle(p.x, p.z), l = this.grille.get(k); if (l) l.push({ r, i }); else this.grille.set(k, [{ r, i }]); }); }
  /** Vrai si une autre chaussée, à la même hauteur, passe par ce point. */
  autre(x: number, z: number, y: number, r: TronconRoute, marge = 0): boolean {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of this.grille.get(this.cle(x + a * MAILLE, z + b * MAILLE)) ?? []) {
      if (q.r === r) continue; const p = q.r.points[q.i], dx = x - p.x, dz = z - p.z;
      if (Math.abs(p.y - y) < 1.4 && Math.abs(dx * p.tx + dz * p.tz) < 3 && Math.abs(dz * p.tx - dx * p.tz) < q.r.largeur / 2 + marge) return true;
    }
    return false;
  }
  /** Parapets d'un pont : ouverts là où une autre voie le rejoint ou en part, sinon un mur barre la route. */
  ouvrirParapets(r: TronconRoute) {
    const P = r.points, demi = r.largeur / 2 + 0.65; let l: Set<number> | undefined;
    for (let i = 0; i < P.length - 1; i += 2) for (const c of [-1, 1]) for (const k of [i, i + 1, Math.min(P.length - 1, i + 2)]) { const p = P[Math.min(k, P.length - 1)]; if (this.autre(p.x - p.tz * demi * c, p.z + p.tx * demi * c, p.y, r, 0.5)) { (l ??= new Set()).add(i * 2 + (c > 0 ? 1 : 0)); break; } }
    if (l) r.parapetOuvert = l;
  }
  /** Chaussée plus importante qui couvre ce point, à la même hauteur. */
  couvert(x: number, z: number, y: number, r: TronconRoute): TronconRoute | null {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of this.grille.get(this.cle(x + a * MAILLE, z + b * MAILLE)) ?? []) {
      if (q.r === r || !prioritaire(q.r, r)) continue; const p = q.r.points[q.i], dx = x - p.x, dz = z - p.z;
      if (Math.abs(dx * p.tx + dz * p.tz) < 3 && Math.abs(dz * p.tx - dx * p.tz) < q.r.largeur / 2 - MARGE && Math.abs(p.y - y) < 2.5) return q.r;
    }
    return null;
  }
  /** Mêmes bandes, sans leurs morceaux peints sur une chaussée plus importante. */
  nettoyer<B extends Bande>(r: TronconRoute, bandes: B[]): B[] {
    const P = r.points, pas = P[P.length - 1].s / (P.length - 1), sortie: B[] = [];
    for (const b of bandes) {
      const L = b.s1 - b.s0, nb = Math.max(1, Math.ceil(L / PAS)), lat = (t: number) => b.lat + ((b.lat1 ?? b.lat) - b.lat) * t; let debut = -1;
      const clore = (k: number) => { if (debut < 0) return; if (debut === 0 && k === nb) sortie.push(b); else sortie.push({ ...b, s0: b.s0 + (L * debut) / nb, s1: b.s0 + (L * k) / nb, lat: lat(debut / nb), ...(b.lat1 !== undefined && { lat1: lat(k / nb) }) }); debut = -1; };
      for (let k = 0; k < nb; k++) { const t = (k + 0.5) / nb, p = P[Math.min(P.length - 1, Math.round((b.s0 + L * t) / pas))], l = lat(t); if (this.couvert(p.x - p.tz * l, p.z + p.tx * l, p.y, r)) clore(k); else if (debut < 0) debut = k; }
      clore(nb);
    }
    return sortie;
  }
}
