// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Un carrefour tel qu'on le voit, face à ce que lisent les roues : hauteur des chaussées dessinées, hauteur du sol, marches et terrain.
 * Sert au test `carrefoursPente` et à l'outil `outils/carrefours.ts`.
 */
import { brasA } from "../carrefours.ts";
import * as THREE from "three";
import type { Carte, DonneesMonde, NoeudMonde, TronconRoute } from "../types.ts";
import { SolTuile } from "./solTuile.ts";

export interface EtatCarrefour { nd: NoeudMonde; /** Plus forte pente d'une branche, sur 20 m au-delà du plateau. */ pente: number; /** Chaussée dessinée moins sol lu, en valeur absolue (m). */ ecart: number; /** Plus haute marche sur 25 cm, le long des mouvements (m). */ marche: number; /** Terrain maillé au-dessus de la chaussée (m, négatif dessous). */ terrain: number; ou: Record<"ecart" | "marche" | "terrain", [number, number]> }

/** Triangles d'un décor bâti, rangés par cases de 2 m : hauteur du plus haut au-dessus d'un point. */
export class Dessus {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private cases = new Map<number, number[][]>();
  private cle(i: number, j: number) { return (i + 50000) * 100000 + j + 50000; }
  /** `p` : sommets (x, y, z) à la suite, trois par triangle. */
  ajouter(p: ArrayLike<number>) {
    for (let k = 0; k + 8 < p.length; k += 9) {
      const t = Array.from({ length: 9 }, (_, q) => p[k + q]), X = [t[0], t[3], t[6]], Z = [t[2], t[5], t[8]]; if (Math.abs((X[1] - X[0]) * (Z[2] - Z[0]) - (X[2] - X[0]) * (Z[1] - Z[0])) < 1e-5) continue;
      for (let i = Math.floor(Math.min(...X) / 2); i <= Math.floor(Math.max(...X) / 2); i++) for (let j = Math.floor(Math.min(...Z) / 2); j <= Math.floor(Math.max(...Z) / 2); j++) { const c = this.cle(i, j), l = this.cases.get(c); if (l) l.push(t); else this.cases.set(c, [t]); }
    }
  }
  /** Plus haut triangle sous `max` ; null si rien. */
  en(x: number, z: number, max = Infinity): number | null {
    let m: number | null = null; for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of this.cases.get(this.cle(Math.floor(x / 2), Math.floor(z / 2))) ?? []) { const d = (bx - ax) * (cz - az) - (cx - ax) * (bz - az), u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / d, v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / d; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const y = ay + (by - ay) * u + (cy - ay) * v; if (y < max && (m === null || y > m)) m = y; } return m;
  }
}
/** Terrain d'une tuile tel qu'il est dessiné près du joueur : les vrais triangles de `SolTuile`, carré par carré, à la demande. `lu` : triangles bâtis jusqu'ici. */
export class TerrainVu {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  lu = 0; private groupe = new THREE.Group(); private faits = new Map<number, Dessus>(); private sol: SolTuile; private t: NonNullable<DonneesMonde["tuile"]>;
  constructor(donnees: DonneesMonde, carte: Carte) { this.t = donnees.tuile!; this.sol = new SolTuile(donnees, carte, null as unknown as THREE.Material, this.groupe); }
  /** Hauteur dessinée en un point ; null hors de la tuile. */
  en(x: number, z: number): number | null {
    const C = this.t.cote / 4, i = Math.floor((x - this.t.x) / C), j = Math.floor((z - this.t.z) / C); if (i < 0 || j < 0 || i > 3 || j > 3) return null; const k = j * 4 + i; let d = this.faits.get(k);
    if (!d) { const e = this.sol.carre(k, true); while (!e.next().done); const g = (this.groupe.children[0] as THREE.Mesh).geometry, n = g.toNonIndexed(); this.lu += g.index!.count / 3; d = new Dessus(); d.ajouter(n.getAttribute("position").array); n.dispose(); g.dispose(); this.groupe.clear(); this.faits.set(k, d); }
    return d.en(x, z);
  }
}
/** La chaussée est dessinée 2 à 4 cm au-dessus du sol des roues : milieu de cet intervalle. */
const LEVEE = 0.03;
/** Le ras du bord, où commence la bordure du trottoir, ne compte pas. */
const BORD = 0.2;
/** `bitume` : chaussées dessinées ; `lire` : hauteur du sol sous les roues ; `herbe` : plus haut point de terrain ou de talus dessiné là, sous la hauteur donnée. */
export function controlerCarrefour(nd: NoeudMonde, routes: readonly TronconRoute[], bitume: Dessus, lire: (x: number, z: number, y: number) => number, herbe?: (x: number, z: number, max: number) => number): EtatCarrefour {
  const R = nd.rayon ?? 0, loin = R + 14, bras = (n: NoeudMonde) => routes.filter((r) => r.noeudDepart === n.id || r.noeudArrivee === n.id), miens = bras(nd);
  const ilot = nd.giratoire ? nd.giratoire.rIlot + 0.7 : 0, vue = (x: number, z: number): number | null => { if (Math.hypot(x - nd.x, z - nd.z) < ilot) return null; const max = nd.y + loin * 0.3 + 2, y = bitume.en(x, z, max); if (y === null) return null; for (const [a, b] of [[BORD, 0], [-BORD, 0], [0, BORD], [0, -BORD]]) if (bitume.en(x + a, z + b, max) === null) return null; return y - LEVEE; };
  const e: EtatCarrefour = { nd, pente: 0, ecart: 0, marche: 0, terrain: -Infinity, ou: { ecart: [0, 0], marche: [0, 0], terrain: [0, 0] } }, noter = (k: "ecart" | "marche" | "terrain", v: number, x: number, z: number) => { if (v > e[k]) { e[k] = v; e.ou[k] = [x, z]; } };
  for (const r of miens) { const a = brasA(nd, r, R), b = brasA(nd, r, R + 20), l = Math.hypot(a.x - b.x, a.z - b.z); if (l > 3) e.pente = Math.max(e.pente, Math.abs(a.y - b.y) / l); } if (nd.pente) e.pente = Math.max(e.pente, Math.hypot(...nd.pente));
  for (let x = -loin; x <= loin; x += 0.8) for (let z = -loin; z <= loin; z += 0.8) { if (x * x + z * z > loin * loin) continue; const X = nd.x + x, Z = nd.z + z, v = vue(X, Z); if (v === null) continue; const h = lire(X, Z, v + 0.5); noter("ecart", Math.abs(h - v), X, Z); if (herbe) noter("terrain", herbe(X, Z, v + 1.5) - v - LEVEE, X, Z); }
  // Chaque mouvement : d'une branche à l'autre, sur l'axe et à 1,2 m de part et d'autre (les roues), par une courbe qui passe par le carrefour.
  for (const a of miens) for (const b of miens) {
    if (a === b) continue; const B = brasA(nd, b, loin - 2), a0 = brasA(nd, a, R), b0 = brasA(nd, b, R), ligne: [number, number][] = [];
    const seg = (p: { x: number; z: number }, q: { x: number; z: number }) => { const n = Math.ceil(Math.hypot(p.x - q.x, p.z - q.z) / 0.25); for (let i = 0; i < n; i++) ligne.push([p.x + ((q.x - p.x) * i) / n, p.z + ((q.z - p.z) * i) / n]); };
    const axe = (r: TronconRoute, d0: number, d1: number) => { for (let d = d0; d0 < d1 ? d < d1 : d > d1; d += d0 < d1 ? 2 : -2) seg(brasA(nd, r, d), brasA(nd, r, d0 < d1 ? Math.min(d1, d + 2) : Math.max(d1, d - 2))); };
    axe(a, loin - 2, R); const n = Math.ceil((Math.hypot(a0.x - nd.x, a0.z - nd.z) + Math.hypot(b0.x - nd.x, b0.z - nd.z)) / 0.25) || 1; for (let i = 0; i < n; i++) { const t = i / n, q = (1 - t) ** 2, s = 2 * t * (1 - t), w = t * t; ligne.push([q * a0.x + s * nd.x + w * b0.x, q * a0.z + s * nd.z + w * b0.z]); } axe(b, R, loin - 2); ligne.push([B.x, B.z]);
    for (const u of [-1.2, 0, 1.2]) { let h1: number | null = null, h2: number | null = null; ligne.forEach(([x, z], i) => { const p = ligne[Math.max(0, i - 2)], q = ligne[Math.min(ligne.length - 1, i + 2)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, X = x - ((q[1] - p[1]) / l) * u, Z = z + ((q[0] - p[0]) / l) * u, v = vue(X, Z), h = v === null ? null : lire(X, Z, v + 0.5); if (h !== null && h1 !== null && h2 !== null) noter("marche", Math.abs(h - 2 * h1 + h2), X, Z); h2 = h1; h1 = h; }); }
  }
  return e;
}
/** Au-delà, le carrefour est fautif : on s'enfonce, on bute ou l'herbe perce. */
export const fautif = (e: EtatCarrefour) => e.ecart >= 0.03 || e.marche > 0.03 || e.terrain > 0;
