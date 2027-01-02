// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Pose du circuit de l'Eifel dans sa région (`public/cartes/eifel-region/pose.json`) : routes proches et passages sous la piste, lus dans les
 * paquets livrés. Appelé par `outils/donneesRegion.ts` après chaque préparation ; seul :
 *   node outils/carteRegion.ts [<cache>]   sans le cache, les noms réservés déjà relevés sont gardés
 */
import fs from "node:fs";
import path from "node:path";
import { pointsDe } from "../src/carte/explo/controleTuile.ts";
import { CASE_APERCU, simplifier, type ApercuRegion } from "../src/carte/region/apercu.ts";
import { empreinte, type NomsReserves } from "../src/carte/region/noms.ts";
import { fichierDe, ouvrirPaquet, type IndexPaquets } from "../src/carte/region/paquetsTuiles.ts";
import type { TuileReelle } from "../src/carte/explo/tuile.ts";
import { DEMI_PASSAGE, type Passage, type PoseRegion } from "../src/carte/region/types.ts";
import { aire, circuit, ORIGINE, piste } from "./regionRetouches.ts";

const SORTIE = "public/cartes/eifel-region", lire = (f: string) => JSON.parse(fs.readFileSync(f, "utf8")), ecrire = (nom: string, o: unknown) => fs.writeFileSync(path.join(SORTIE, nom), JSON.stringify(o)), P = circuit.points;

/** Routes proches et passages sous la piste, lus dans les tuiles livrées : à refaire dès qu'elles changent. */
/** Empreintes des noms de virages ; un vrai village garde le sien, même si un virage le porte. */
function nomsReserves(cache: string | undefined): NomsReserves {
  if (!cache) return (lire(path.join(SORTIE, "pose.json")) as PoseRegion).noms; const pistes = new Set<string>(), villages = new Set<string>();
  for (const f of fs.readdirSync(path.join(cache, "osm")).filter((q) => q.endsWith(".json"))) for (const { tags: t } of lire(path.join(cache, "osm", f)).elements) { if (!t?.name) continue; if (t.highway === "raceway") pistes.add(t.name); else if (/^(village|town)$/.test(t.place ?? "")) villages.add(t.name); }
  if (pistes.size < 20) throw new Error("noms du circuit introuvables dans l'extrait"); return [...pistes].filter((q) => !villages.has(q)).map(empreinte).sort((a, b) => a - b);
}
/** À moins de 45 m du bord de la piste ou du parking. */
const pres = (x: number, z: number, demi: number) => piste(x, z, 51 + demi).i >= 0 || aire.bord(x, z) < 45 + demi;
/** Nature la plus présente de chaque case de l'aperçu. */
function fondDe(t: TuileReelle, x: number, z: number, cote: number, sols: string[]) {
  let s = ""; for (const m of t.sol.matchAll(/(\d*)([a-z])/g)) s += m[2].repeat(Number(m[1] || 1)); const k = CASE_APERCU / 10, n = 1000 / CASE_APERCU;
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const c: Record<string, number> = {}; for (let j = 0; j < k; j++) for (const q of s.slice((b * k + j) * 100 + a * k, (b * k + j) * 100 + a * k + k)) c[q] = (c[q] ?? 0) + 1; sols[(z + b) * cote + x + a] = Object.entries(c).sort((u, v) => v[1] - u[1])[0][0]; }
}
async function poser() {
  type V = [number, number, number]; const ix = lire(path.join(SORTIE, "index.json")) as IndexPaquets, { rect } = ix, lignes: { demi: number; p: V[] }[] = [], axes: number[][] = [], voisines: number[][] = [], plateaux: PoseRegion["plateaux"] = []; let km = 0, nb = 0, octets = 0;
  const fichiers = new Set<string>(); for (let e = rect.e0; e <= rect.e1; e++) for (let n = rect.n0; n <= rect.n1; n++) fichiers.add(fichierDe(ix, `${e}_${n}`)!);
  const pas = 1000 / CASE_APERCU, cote = (rect.e1 - rect.e0 + 1) * pas, sols = new Array<string>(cote * cote).fill("a"), traits: number[][] = []; if (rect.n1 - rect.n0 !== rect.e1 - rect.e0) throw new Error("région non carrée");
  for (const f of fichiers) { const b = fs.readFileSync(path.join(SORTIE, f)); octets += b.length; for (const [cle, t] of await ouvrirPaquet(new Uint8Array(b))) { const [e, n] = cle.split("_").map(Number); nb++; fondDe(t, (e - rect.e0) * pas, (rect.n1 - n) * pas, cote, sols); for (const r of t.routes) if (!r[10]) { const q = simplifier(pointsDe(r).map(([x, z]) => [x + (e - rect.e0) * 1000, z + (rect.n1 - n) * 1000]), 12).map((v) => v.map((w) => Math.round(w / 5))); traits.push([r[11], ...q.flatMap((v, i) => (i ? [v[0] - q[i - 1][0], v[1] - q[i - 1][1]] : v))]); }
    for (const q of t.noeuds) if (q[4]) { const x = q[1] / 100 + e * 1000 - ORIGINE.e, z = q[2] / 100 + ORIGINE.n - (n + 1) * 1000; if (pres(x, z, q[4] / 10)) plateaux.push([+x.toFixed(2), +z.toFixed(2), q[3] / 100, q[4] / 10, (q[9] ?? 0) / 1e4, (q[10] ?? 0) / 1e4]); }
    for (const r of t.routes) if (!r[10]) lignes.push({ demi: r[5] / 20, p: pointsDe(r).map(([x, z, y]): V => [x + e * 1000 - ORIGINE.e, z + ORIGINE.n - (n + 1) * 1000, y]) }); } }
  for (const { demi, p } of lignes) { let l: number[] = []; p.forEach((q, i) => { const la = pres(q[0], q[1], demi); if (la) l.push(...q.map((v) => +v.toFixed(2)), +(demi + aire.evasement(q[0], q[1], demi)).toFixed(2)); if (l.length && (i === p.length - 1 || !la)) { if (l.length > 4) voisines.push(l); l = []; } }); }
  for (const { demi, p } of lignes) {
    let l: number[] = [], d = 0; const clore = () => { if (l.length > 2) axes.push([Math.round(demi * 20), ...l.map((v, i) => (i < 2 ? v : v - l[i - 2]))]); l = []; };
    p.forEach((q, i) => { const pas = i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0; km += pas / 1000; d += pas; if (i && i < p.length - 1 && d < 9) return; d = 0; if (piste(q[0], q[1], 1000).i < 0) return clore(); l.push(Math.round(q[0] * 10), Math.round(q[1] * 10)); }); clore();
  }
  const passages: Passage[] = [], LONG = 30;
  for (const { p, demi } of lignes) for (let i = 1; i < p.length; i++) {
    const g = piste((p[i - 1][0] + p[i][0]) / 2, (p[i - 1][1] + p[i][1]) / 2, 20); if (g.i < 0) continue; const ux = p[i][0] - p[i - 1][0], uz = p[i][1] - p[i - 1][1];
    for (let k = g.i - 12; k <= g.i + 12; k++) {
      const a = P[(k + P.length) % P.length], b = P[(k + 1 + P.length) % P.length], rx = b.x - a.x, rz = b.z - a.z, D = ux * rz - uz * rx, t = ((a.x - p[i - 1][0]) * rz - (a.z - p[i - 1][1]) * rx) / D, v = ((a.x - p[i - 1][0]) * uz - (a.z - p[i - 1][1]) * ux) / D; if (!(t >= 0 && t < 1 && v >= 0 && v < 1)) continue;
      const c: V = [p[i - 1][0] + ux * t, p[i - 1][1] + uz * t, p[i - 1][2] + (p[i][2] - p[i - 1][2]) * t], axe: V[] = [c];
      for (const sens of [-1, 1]) { // l'axe de la route des deux côtés, d'une tuile à l'autre au besoin
        let m: V[] = sens < 0 ? p.slice(0, i).reverse() : p.slice(i), s = 0, bout = c; const vues = new Set<V[]>([p]);
        while (s < LONG) { for (const q of m) { const l = Math.hypot(q[0] - bout[0], q[1] - bout[1]); if (s >= LONG) break; if (l < 0.05) continue; s += l; bout = q; if (sens < 0) axe.unshift(q); else axe.push(q); } const colle = (q: V) => Math.hypot(q[0] - bout[0], q[1] - bout[1]) < 0.3, suite = s < LONG && lignes.find((o) => !vues.has(o.p) && (colle(o.p[0]) || colle(o.p[o.p.length - 1]))); if (!suite) break; vues.add(suite.p); m = colle(suite.p[0]) ? suite.p : [...suite.p].reverse(); }
      }
      const y = a.y + (b.y - a.y) * v, haut = y - c[2]; passages.push({ i: (k + P.length) % P.length, demi: +(demi + DEMI_PASSAGE).toFixed(2), axe: axe.flatMap((q) => q.map((w) => +w.toFixed(2))) }); console.log(`passage à s ${a.s.toFixed(0)} : piste ${y.toFixed(1)} m, route ${c[2].toFixed(1)} m, hauteur ${haut.toFixed(2)} m, ${axe.length} points`); if (haut < 5) throw new Error("passage trop bas");
    }
  }
  traits.sort((a, b) => b[0] - a[0]); ecrire("apercu.json", { v: 1, cote, sol: sols.join("").replace(/(.)\1+/g, (m, c) => m.length + c), routes: traits } satisfies ApercuRegion);
  ecrire("pose.json", { v: 1, axes, passages, voisines, plateaux, noms: nomsReserves(process.argv.slice(2).find((a) => !a.startsWith("--"))) } satisfies PoseRegion); console.log(`${nb} tuiles, ${(octets / 1e6).toFixed(2)} Mo, ${km.toFixed(1)} km de routes publiques, ${passages.length} passages, pose ${(fs.statSync(path.join(SORTIE, "pose.json")).size / 1e3).toFixed(0)} ko`);
}
await poser();
