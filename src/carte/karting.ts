/** Abords d'une piste de karting : surfaces annexes et obstacles (barrières, pneus, bâtiments). Sans DOM ni hasard. */
import type { Obstacle } from "../chocs.ts";
import type { PointsCircuit } from "./circuit.ts";
import type { AmenagementKarting } from "./tuileReelle.ts";

type Genre = AmenagementKarting["annexes"][number][0];
const CASE = 12;
/** Circuits auto-moto : une bande d'herbe d'un mètre sépare toujours le gravier du bord de piste. */
export const GARDE_GRAVIER = 1;
export class SolKarting {
  readonly obstacles: Obstacle[] = [];
  private cases = new Map<number, { g: Genre; r2: number; x0: number; z0: number; dx: number; dz: number; l2: number }[]>();
  constructor(k: Pick<AmenagementKarting, "pneus" | "annexes" | "boites"> & { barrieres?: number[][] }) {
    // Un pan de barrière tous les six mètres au plus : assez pour suivre les courbes, sans alourdir les chocs.
    for (const [lignes, nom, r] of [[k.barrieres ?? [], "la barrière", 0.24], [k.pneus, "les pneus", 0.42]] as const) for (const l of lignes) {
      const n = l.length / 2, en = (i: number) => [l[i * 2] / 10, l[i * 2 + 1] / 10] as const;
      for (let i = 0; i < n - 1;) { const [x1, z1] = en(i); let j = i + 1; while (j < n - 1 && j - i < 3) { const [a, b] = en(j + 1), [mx, mz] = en(j), L = Math.hypot(a - x1, b - z1) || 1; if (Math.abs((mx - x1) * (b - z1) - (mz - z1) * (a - x1)) / L > 0.08) break; j++; } const [x2, z2] = en(j); this.obstacles.push({ forme: "segment", x1, z1, x2, z2, r, nom }); i = j; }
    }
    for (const [g, x, z, cap, l, p] of k.boites) if (g !== "tente" && g !== "auvent") this.obstacles.push({ forme: "boite", x, z, cap: (cap * Math.PI) / 180, dl: l / 2, dL: p / 2, nom: g === "pylone" ? "le pylône" : "le bâtiment" });
    for (const [g, larg, l] of k.annexes) for (let i = 0; i + 3 < l.length; i += 2) {
      const [x0, z0, x1, z1] = l.slice(i, i + 4).map((v) => v / 10), r = larg / 2, s = { g, r2: r * r, x0, z0, dx: x1 - x0, dz: z1 - z0, l2: (x1 - x0) ** 2 + (z1 - z0) ** 2 || 1 };
      for (let a = Math.floor((Math.min(x0, x1) - r) / CASE); a <= Math.floor((Math.max(x0, x1) + r) / CASE); a++) for (let b = Math.floor((Math.min(z0, z1) - r) / CASE); b <= Math.floor((Math.max(z0, z1) + r) / CASE); b++) { const c = (a + 500) * 1000 + b + 500, q = this.cases.get(c); if (q) q.push(s); else this.cases.set(c, [s]); }
    }
  }
  /** Surface sous ce point : l'enrobé passe avant la peinture et le gravier. */
  annexeEn(x: number, z: number): Genre | null {
    let g: Genre | null = null;
    for (const s of this.cases.get((Math.floor(x / CASE) + 500) * 1000 + Math.floor(z / CASE) + 500) ?? []) { const t = Math.min(1, Math.max(0, ((x - s.x0) * s.dx + (z - s.z0) * s.dz) / s.l2)); if ((x - s.x0 - s.dx * t) ** 2 + (z - s.z0 - s.dz * t) ** 2 < s.r2) { if (s.g === "asphalte") return s.g; if (g !== "peint") g = s.g; } }
    return g;
  }
}

/** Place sur la grille : recul derrière la ligne et écart à l'axe. */
export function placeGrille(c: PointsCircuit, ligne: number, [recul, ecart]: readonly [number, number]): { x: number; z: number; cap: number } {
  const n = c.points.length, p = c.points[(ligne - Math.round(recul / c.pas) + 2 * n) % n]; return { x: p.x - p.tz * ecart, z: p.z + p.tx * ecart, cap: Math.atan2(p.tx, -p.tz) };
}
