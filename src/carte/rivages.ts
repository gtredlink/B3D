// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Plages : le relief descend en pente douce du bord de la route jusqu'à l'eau. Près de la côte, c'est la mer qui entre dans une anse ;
 * loin d'elle, une lagune se creuse derrière le parking. Repère d'une plage : `u` s'éloigne de la route depuis l'arrêt, `w` la longe.
 */
import type { GenreLieu } from "../lieux.ts";

/** `sol` : altitude de l'arrêt ; `eau` : distance de la ligne d'eau ; `niveau` : altitude de l'eau ; `lagune` : bassin fermé, à dessiner. */
export interface Anse { sol: number; eau: number; niveau: number; lagune: boolean }
type Lieu = { x: number; z: number; cap: number; genre: GenreLieu; anse?: Anse };

const lisse = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Haut du sable, pente vers l'eau, et profondeur où l'on ne creuse plus. */
export const HAUT = 20, FOND = 2.6;
/** Plus la route est haute, plus la grève descend, sans dépasser ce qu'on remonte à pied. */
const penteDe = (sol: number) => (sol > 8 ? 0.155 : 0.13);
/** Lagune : centre, demi-axes vers le large et le long de la route. */
export const LAGUNE = { u: 66, a: 38, b: 62, creux: 1.9, niveau: -0.95 };
/** Demi-largeur de la plage : pleine, puis fondue dans la côte. */
const PLEINE = 65, FONDUE = 125;

export function ansePour(sol: number, mer: boolean): Anse {
  return mer ? { sol, eau: HAUT + sol / penteDe(sol), niveau: 0, lagune: false } : { sol, eau: LAGUNE.u - LAGUNE.a * 0.84, niveau: sol + LAGUNE.niveau, lagune: true };
}
const local = (l: Lieu, x: number, z: number) => { const c = Math.cos(l.cap), s = Math.sin(l.cap), dx = x - l.x, dz = z - l.z; return { u: dx * c + dz * s, w: dz * c - dx * s }; };
const ovale = (u: number, w: number) => Math.hypot((u - LAGUNE.u) / LAGUNE.a, w / LAGUNE.b);

/** Relief `h` retouché par les plages. */
export function creuser(plages: readonly Lieu[], x: number, z: number, h: number): number {
  for (const l of plages) {
    const A = l.anse!, dx = x - l.x, dz = z - l.z; if (dx * dx + dz * dz > 90000) continue;
    const { u, w } = local(l, x, z); if (u < 2) continue;
    if (A.lagune) { const r = ovale(u, w), k = (1 - lisse(1.25, 1.9, r)) * lisse(2, 12, u); if (k > 0) h += (A.sol - LAGUNE.creux * (1 - lisse(0.6, 1.05, r)) - h) * k; continue; }
    const v = A.sol - Math.max(0, u - HAUT) * penteDe(A.sol), k = (1 - lisse(PLEINE, FONDUE, Math.abs(w))) * lisse(2, 12, u), cible = Math.max(-FOND, v); if (k > 0 && cible < h) h += (cible - h) * k;
  }
  return h;
}
/** Sable des plages, en lumière linéaire. */
export const BLOND = [0.74, 0.56, 0.27] as const;
/** `marge` : distance (m) en plus tout autour. Part de sable en un point, de 0 à 1 : rien d'autre n'y pousse, et le sol est meuble. */
export function sableEn(plages: readonly Lieu[], x: number, z: number, marge = 0): number {
  let k = 0;
  for (const l of plages) {
    const A = l.anse; if (!A) continue; const dx = x - l.x, dz = z - l.z; if (dx * dx + dz * dz > 90000) continue; const { u, w } = local(l, x, z), bord = Math.sin(w * 0.11) * 2.2 + Math.sin(w * 0.043 + 1) * 3;
    k = Math.max(k, A.lagune ? (1 - lisse(1.16, 1.32, ovale(u, w) - marge / 50 + bord * 0.012)) * lisse(13, 16, u + marge) : lisse(HAUT - 6, HAUT - 2, u + marge + bord * 0.4) * (1 - lisse(PLEINE - 6, PLEINE + 22, Math.abs(w) - marge + bord)) * (1 - lisse(A.eau + 90, A.eau + 130, u)));
  }
  return k;
}
/** Contour de l'eau d'une lagune, un peu sous la rive : (u, w). */
export const contourLagune = (n = 40): [number, number][] => Array.from({ length: n }, (_, i) => [LAGUNE.u + LAGUNE.a * 0.97 * Math.cos((i / n) * Math.PI * 2), LAGUNE.b * 0.97 * Math.sin((i / n) * Math.PI * 2)]);

export type Pose = "assis" | "allonge" | "transat" | "discute";
/** Ce qui est installé entre le haut du sable et l'eau : (u, w) depuis l'arrêt. `qui` : ceux qui l'occupent, tournés vers `vers` (degrés, 0 = le large) ; un enfant y est toujours avec un adulte. */
export interface Coin { u: number; w: number; sorte: "parasol" | "transats" | "serviettes" | "chateau"; teinte: number; qui: { du: number; dw: number; pose: Pose; enfant?: boolean; vers?: number }[] }
/** Ligne d'eau à l'écart `w` de l'arrêt : celle d'une lagune s'arrondit. */
export const riveEau = (A: Anse, w: number) => (A.lagune ? LAGUNE.u - LAGUNE.a * Math.sqrt(Math.max(0, 0.84 ** 2 - (w / LAGUNE.b) ** 2)) : A.eau);
/** Rien ne se pose à moins de 4 m de l'eau ; une lagune monte plus doucement, mais n'a pas de vagues : 3,5 m. */
export const auSec = (A: Anse | undefined, u: number, w: number) => !A || u < riveEau(A, w) - (A.lagune ? 3.5 : 4);
/** Ceux d'un coin : deux serviettes ou deux transats, pas toujours pris ensemble ; deux enfants au château, et l'adulte qui les garde. */
function occupants(sorte: Coin["sorte"], n: number): Coin["qui"] {
  if (sorte === "chateau") return [{ du: -1.6, dw: 1.7, pose: "assis", vers: -50 }, { du: -0.95, dw: 0.2, pose: "assis", enfant: true }, ...(n % 2 ? [{ du: -0.1, dw: -1, pose: "assis" as const, enfant: true, vers: 90 }] : [])];
  if (sorte === "transats") return [{ du: 0, dw: 0.85, pose: "transat" }, ...(n % 3 ? [{ du: 0, dw: -0.85, pose: "transat" as const }] : [])];
  return [{ du: 0, dw: -0.75, pose: n % 2 ? "allonge" : "assis" }, ...(n % 3 ? [{ du: 0, dw: 0.75, pose: n % 2 ? "assis" as const : "allonge" as const }] : [])];
}
/** Bande où l'on s'installe : de 5 à 26 m de l'eau. Autour d'une lagune, l'eau touche le terrain du lieu : on s'installe de part et d'autre (`z0` : son milieu). */
export function coinsDePlage(l: Lieu & { sauvage?: true }, debut: number, z0 = 0): Coin[] {
  const A = l.anse; if (!A) return []; const out: Coin[] = [], large = A.lagune ? 42 : 56, bande = (w: number) => { const e = riveEau(A, w); return A.lagune ? [Math.max(19, e - 17), e - 5] : [Math.max(debut, e - 27), e - 6]; }; if (!A.lagune && bande(0)[1] - bande(0)[0] < 4) return [];
  let g = (Math.abs(Math.round(l.x * 7 + l.z * 13)) % 2147483646) + 1; const h = () => (g = (g * 16807) % 2147483647) / 2147483647, rangs = A.lagune ? 2 : Math.max(1, Math.floor((bande(0)[1] - bande(0)[0]) / 7)); let n = 0;
  for (let r = 0; r < rangs; r++) for (let w = -large + r * 4; w <= large; w += 8.5) {
    if (A.lagune && Math.abs(w - z0) < 26) continue;
    if (h() < 0.22) continue; const [tete, fin] = bande(w), u = tete + ((r + 0.5) * (fin - tete)) / rangs + (h() - 0.5) * 2, sorte = (["transats", "serviettes", "parasol", "serviettes", "chateau"] as const)[n % 5], pris = h() < 0.9;
    out.push({ u, w: w + (h() - 0.5) * 2.4, sorte, teinte: Math.floor(h() * 6), qui: pris ? occupants(sorte, n) : [] }); n++;
  }
  // Plage sauvage : quelques serviettes éparses, rien de loué
  return l.sauvage ? out.filter((c, i) => i % 3 === 0 && (c.sorte === "serviettes" || c.sorte === "parasol")) : out;
}
/** Parasols du haut de la plage, devant la buvette, en repère du plan : ceux que l'eau atteindrait ne sont pas plantés. `x0`, `z0`, `m` : place et sens du plan. */
export const TOILES: readonly (readonly [u: number, w: number])[] = [[17.6, -7.4], [21, -14.4], [22.2, 1.4], [18.6, 2.2], [27.8, -13], [28.2, 3], [21.4, -18], [30.6, -7.6], [17.6, 17.4], [31.6, 17.8]];
export interface Toile { u: number; w: number; rang: number; serviettes: { du: number; dw: number }[]; qui: Coin["qui"] }
export const toilesDe = (A: Anse | undefined, x0: number, z0: number, m: number): Toile[] => TOILES.flatMap(([u, w], i) => (auSec(A, x0 + u + 1.6, z0 + m * w) ? [{ u, w, rang: i, serviettes: (i % 3 ? [-1, 1] : [1]).map((s) => ({ du: 0.5, dw: s * 0.95 })), qui: (i % 3 ? [-1, 1] : [1]).filter((s) => i % 4 !== 2 || s > 0).map((s) => ({ du: 0.5, dw: s * 0.95, pose: (i + s) % 3 ? "assis" as const : "allonge" as const })) }] : []));
