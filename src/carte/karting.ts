// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Abords d'une piste de karting : surfaces annexes et obstacles (barrières, pneus, bâtiments). Sans DOM ni hasard. */
import type { Obstacle } from "../chocs.ts";
import type { PointsCircuit } from "./circuit.ts";
import type { AbordsCircuit, AmenagementKarting, GenreSol } from "./tuileReelle.ts";

type Genre = GenreSol;
const DUR = new Set<Genre>(["asphalte", "beton", "dalle"]);
export const estDur = (g: Genre) => DUR.has(g);
/** Contour fermé, x et z à la suite en 1/10 m : ce point est-il dedans ? */
export function dansNappe(l: readonly number[], x: number, z: number): boolean {
  const u = x * 10, w = z * 10, n = l.length; let d = false;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) if (l[i + 1] > w !== l[j + 1] > w && u < ((l[j] - l[i]) * (w - l[i + 1])) / (l[j + 1] - l[i + 1]) + l[i]) d = !d;
  return d;
}
const CASE = 12;
/** Circuits auto-moto : une bande d'herbe d'un mètre sépare toujours le gravier du bord de piste. */
export const GARDE_GRAVIER = 1;
export class SolKarting {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly obstacles: Obstacle[] = [];
  private cases = new Map<number, { g: Genre; r2: number; x0: number; z0: number; dx: number; dz: number; l2: number }[]>();
  private nappes = new Map<number, { g: Genre; l: readonly number[] }[]>();
  constructor(k: Pick<AbordsCircuit, "pneus" | "annexes" | "boites" | "barrieres"> & Partial<Pick<AbordsCircuit, "paille" | "nappes" | "clotures" | "haies">>) {
    // Un pan de barrière tous les six mètres au plus : assez pour suivre les courbes, sans alourdir les chocs.
    for (const [lignes, nom, r] of [[k.barrieres ?? [], "la barrière", 0.24], [k.pneus, k.paille ? "les bottes de paille" : "les pneus", 0.42], [k.clotures ?? [], "la clôture", 0.12], [k.haies ?? [], "la haie", 0.6]] as const) for (const l of lignes) {
      const n = l.length / 2, en = (i: number) => [l[i * 2] / 10, l[i * 2 + 1] / 10] as const;
      for (let i = 0; i < n - 1;) { const [x1, z1] = en(i); let j = i + 1; while (j < n - 1 && j - i < 3) { const [a, b] = en(j + 1), [mx, mz] = en(j), L = Math.hypot(a - x1, b - z1) || 1; if (Math.abs((mx - x1) * (b - z1) - (mz - z1) * (a - x1)) / L > 0.08) break; j++; } const [x2, z2] = en(j); this.obstacles.push({ forme: "segment", x1, z1, x2, z2, r, nom }); i = j; }
    }
    for (const [g, x, z, cap, l, p] of k.boites) if (g !== "tente" && g !== "auvent") this.obstacles.push({ forme: "boite", x, z, cap: (cap * Math.PI) / 180, dl: l / 2, dL: p / 2, nom: g === "pylone" ? "le pylône" : "le bâtiment" });
    for (const [g, larg, l] of k.annexes) for (let i = 0; i + 3 < l.length; i += 2) {
      const [x0, z0, x1, z1] = l.slice(i, i + 4).map((v) => v / 10), r = larg / 2, s = { g, r2: r * r, x0, z0, dx: x1 - x0, dz: z1 - z0, l2: (x1 - x0) ** 2 + (z1 - z0) ** 2 || 1 };
      for (let a = Math.floor((Math.min(x0, x1) - r) / CASE); a <= Math.floor((Math.max(x0, x1) + r) / CASE); a++) for (let b = Math.floor((Math.min(z0, z1) - r) / CASE); b <= Math.floor((Math.max(z0, z1) + r) / CASE); b++) { const c = (a + 500) * 1000 + b + 500, q = this.cases.get(c); if (q) q.push(s); else this.cases.set(c, [s]); }
    }
    for (const [g, l] of k.nappes ?? []) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < l.length; i += 2) { x0 = Math.min(x0, l[i] / 10); x1 = Math.max(x1, l[i] / 10); z0 = Math.min(z0, l[i + 1] / 10); z1 = Math.max(z1, l[i + 1] / 10); }
      for (let a = Math.floor(x0 / CASE); a <= Math.floor(x1 / CASE); a++) for (let b = Math.floor(z0 / CASE); b <= Math.floor(z1 / CASE); b++) { const c = (a + 500) * 1000 + b + 500, q = this.nappes.get(c), s = { g, l }; if (q) q.push(s); else this.nappes.set(c, [s]); }
    }
  }
  /** Surface sous ce point : l'enrobé passe avant la peinture et le gravier. */
  annexeEn(x: number, z: number): Genre | null {
    let g: Genre | null = null; const cle = (Math.floor(x / CASE) + 500) * 1000 + Math.floor(z / CASE) + 500;
    for (const s of this.nappes.get(cle) ?? []) if (dansNappe(s.l, x, z)) { if (DUR.has(s.g)) return s.g; g = s.g; }
    for (const s of this.cases.get(cle) ?? []) { const t = Math.min(1, Math.max(0, ((x - s.x0) * s.dx + (z - s.z0) * s.dz) / s.l2)); if ((x - s.x0 - s.dx * t) ** 2 + (z - s.z0 - s.dz * t) ** 2 < s.r2) { if (DUR.has(s.g)) return s.g; if (g !== "peint") g = s.g; } }
    return g;
  }
}

/** Place sur la grille : recul derrière la ligne et écart à l'axe. */
export function placeGrille(c: PointsCircuit, ligne: number, [recul, ecart]: readonly [number, number]): { x: number; z: number; cap: number } {
  const n = c.points.length, p = c.points[(ligne - Math.round(recul / c.pas) + 2 * n) % n]; return { x: p.x - p.tz * ecart, z: p.z + p.tx * ecart, cap: Math.atan2(p.tx, -p.tz) };
}
