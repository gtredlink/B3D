// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Postes de commissaires le long d'un circuit : places fixes, calculées une fois, et qui agite quel drapeau. Sans DOM. */
import { type PointsCircuit, reculRails } from "./carte/circuit.ts";
import type { Obstacle } from "./chocs.ts";

export interface Poste { s: number; x: number; y: number; z: number; /** Vers la piste. */ ux: number; uz: number }
export type Couleur = "jaune" | "bleu";
export interface Lieu { hauteurSol(x: number, z: number): number; lireSol(x: number, z: number): { mu: number }; autour(x: number, z: number): readonly Obstacle[] }
/** Jeu (m) entre ce point et un obstacle. */
function jeu(o: Obstacle, x: number, z: number): number {
  if (o.forme === "segment") { const dx = o.x2 - o.x1, dz = o.z2 - o.z1, u = Math.max(0, Math.min(1, ((x - o.x1) * dx + (z - o.z1) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - o.x1 - u * dx, z - o.z1 - u * dz) - o.r; }
  if (o.forme === "boite") { const dx = x - o.x, dz = z - o.z, si = Math.sin(o.cap), co = Math.cos(o.cap); return Math.hypot(Math.max(0, Math.abs(dx * co + dz * si) - o.dl), Math.max(0, Math.abs(dx * si - dz * co) - o.dL)); }
  return Math.hypot(o.x - x, o.z - z) - o.r;
}

/** Un poste tous les 90 à 260 m selon la longueur du tour, derrière la glissière, sur sol plat et libre ; décalé ou changé de côté quand la place est prise. */
export function postesDuCircuit(c: PointsCircuit, lieu: Lieu, kart = false): Poste[] {
  const P = c.points, n = P.length, L = n * c.pas, gap = kart ? 60 : L < 2000 ? 120 : L < 9000 ? 200 : 260, N = Math.max(3, Math.round(L / gap)), R = [reculRails(c, -1), reculRails(c, 1)], out: Poste[] = [];
  const essai = (i: number, cote: 1 | -1): Poste | null => {
    const p = P[i], d = c.demi[i] + (kart ? 2.4 : R[cote > 0 ? 1 : 0][i] + 1.3), x = p.x - p.tz * d * cote, z = p.z + p.tx * d * cote, y = lieu.hauteurSol(x, z);
    if (!(Math.abs(y - p.y) < 1.8) || lieu.lireSol(x, z).mu > 0.85) return null;
    // Une autre partie du tour, qui repasse à côté, ne doit pas se retrouver sous ses pieds.
    for (let k = 0; k < n; k += 2) if (Math.hypot(P[k].x - x, P[k].z - z) < c.demi[k] + (kart ? 1.6 : 2.6)) return null;
    for (const o of lieu.autour(x, z)) if (jeu(o, x, z) < 0.5) return null;
    return { s: i * c.pas, x, y, z, ux: p.tz * cote, uz: -p.tx * cote };
  };
  for (let k = 0; k < N; k++) {
    const i0 = Math.round((k * n) / N), m = Math.floor((gap * 0.4) / c.pas), saut = Math.max(1, Math.round(8 / c.pas));
    boucle: for (let e = 0; e <= m; e += saut) for (const w of e ? [-e, e] : [0]) {
      const i = (i0 + w + n) % n, dehors: 1 | -1 = P[i].courbure > 0 ? -1 : 1; // à l'extérieur du virage, on le voit de plus loin
      const q = essai(i, dehors) ?? essai(i, dehors === 1 ? -1 : 1); if (q) { out.push(q); break boucle; }
    }
  }
  return out;
}

/** Drapeau de chaque poste. Jaune : les deux postes qui précèdent un danger. Bleu : le prochain devant le joueur, `sBleu`. Le jaune l'emporte. */
export function drapeauxDesPostes(postes: readonly Poste[], L: number, dangers: readonly { s: number }[], sBleu: number | null, marge = 40): Map<number, Couleur> {
  const m = new Map<number, Couleur>(), avant = (a: number, b: number) => (((b - a) % L) + L) % L, N = postes.length; if (!N) return m;
  const premier = (de: (p: Poste) => number) => { let k = -1, d = Infinity; postes.forEach((p, i) => { const e = de(p); if (e < d) { d = e; k = i; } }); return k; };
  if (sBleu !== null) m.set(premier((p) => { const e = avant(sBleu, p.s); return e < marge / 2 ? e + L : e; }), "bleu");
  for (const g of dangers) { const k = premier((p) => { const e = avant(p.s, g.s); return e < marge ? e + L : e; }); m.set(k, "jaune"); m.set((k - 1 + N) % N, "jaune"); }
  return m;
}
