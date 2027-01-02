// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Bouts de routes de la région, comparés à OpenStreetMap : vraie impasse, suite en chemin ou en voie privée, ou coupure anormale.
 *   node --max-old-space-size=6000 outils/boutsRoutes.ts <cache> [--tout]   `<cache>` : voir `donneesRegion.ts` ; `--tout` : chaque bout, et non les seules coupures
 */
import fs from "node:fs";
import path from "node:path";
import { pointsDe } from "../src/carte/explo/controleTuile.ts";
import { ROUTES_OSM } from "../src/carte/explo/osm.ts";
import { versLambert } from "../src/carte/explo/projection.ts";
import { ouvrirPaquet, type IndexPaquets } from "../src/carte/region/paquetsTuiles.ts";
import { aire, ORIGINE, piste } from "./regionRetouches.ts";

const cache = process.argv[2]; if (!cache) throw new Error("usage : node outils/boutsRoutes.ts <cache> [--tout]");
const DOSSIER = "public/cartes/eifel-region", ix = JSON.parse(fs.readFileSync(path.join(DOSSIER, "index.json"), "utf8")) as IndexPaquets, { rect } = ix, retenue = new RegExp(`^(${ROUTES_OSM.replace("|raceway", "")})$`);
// ----- Réseau du jeu : nombre de bras par nœud, sur toute la région -----
const bras = new Map<string, number>(), lieu = new Map<string, { x: number; z: number; nom: string }>(), faits = new Set<string>();
for (const f of fs.readdirSync(DOSSIER).filter((q) => /^b\d+_\d+\.bin$/.test(q))) for (const [cle, t] of await ouvrirPaquet(new Uint8Array(fs.readFileSync(path.join(DOSSIER, f))))) {
  const [e, n] = cle.split("_").map(Number), X = e * 1000 - ORIGINE.e, Z = ORIGINE.n - (n + 1) * 1000;
  for (const r of t.routes) { const p = pointsDe(r); [[r[1], 0, p[0]], [r[2], r[4] - 1, p[p.length - 1]]].forEach(([k, rang, q]) => { if (r[3] !== rang) return; const id = k as string, c = `${cle} ${r[0]} ${r[3]} ${id} ${rang} ${JSON.stringify(q)}`; if (faits.has(c)) return; faits.add(c); bras.set(id, (bras.get(id) ?? 0) + 1); const v = q as number[]; lieu.set(id, { x: v[0] + X, z: v[1] + Z, nom: t.noms[r[12]] }); }); }
}
// ----- OpenStreetMap : voies retenues, et tout ce qui roule encore au-delà -----
interface Voie { id: number; t: Record<string, string>; n: number[]; p: [number, number][] }
const voies = new Map<number, Voie>();
for (const f of fs.readdirSync(path.join(cache, "osm")).filter((q) => q.endsWith(".json"))) for (const o of JSON.parse(fs.readFileSync(path.join(cache, "osm", f), "utf8")).elements) if (o.type === "way" && o.tags?.highway && !voies.has(o.id) && !o.geometry.includes(null)) voies.set(o.id, { id: o.id, t: o.tags, n: o.nodes, p: o.geometry.map((g: any) => { const [e, n] = versLambert(g.lon, g.lat); return [e - ORIGINE.e, ORIGINE.n - n]; }) });
const publique = (v: Voie) => retenue.test(v.t.highway) && !/^(no|private)$/.test(v.t.access ?? ""), suites = new Map<number, [Voie, number][]>(), cases = new Map<string, { n: number; x: number; z: number }[]>();
for (const v of voies.values()) v.n.forEach((n, i) => { const l = suites.get(n); if (l) l.push([v, i]); else suites.set(n, [[v, i]]); if (publique(v)) { const k = `${Math.floor(v.p[i][0] / 50)},${Math.floor(v.p[i][1] / 50)}`, c = cases.get(k); if (c) c.push({ n, x: v.p[i][0], z: v.p[i][1] }); else cases.set(k, [{ n, x: v.p[i][0], z: v.p[i][1] }]); } });
const voisins = (n: number) => (suites.get(n) ?? []).filter(([v]) => publique(v)).flatMap(([v, i]) => [i - 1, i + 1].filter((k) => k >= 0 && k < v.n.length).map((k) => ({ n: v.n[k], l: Math.hypot(v.p[k][0] - v.p[i][0], v.p[k][1] - v.p[i][1]) })));
/** Jusqu'où mène la route depuis `n` sans repasser par `sauf` (m, au plus court) : une boucle de desserte de 40 m ne mène pas loin. */
const portee = (n: number, sauf: number) => { const d = new Map([[sauf, 0], [n, 0]]), file = [n]; let loin = 0; while (file.length && loin < 400) { file.sort((a, b) => d.get(b)! - d.get(a)!); const a = file.pop()!; for (const b of voisins(a)) { if (b.n === sauf) continue; const s = d.get(a)! + b.l, v = d.get(b.n); if (v === undefined || s < v - 1e-6) { d.set(b.n, s); file.push(b.n); loin = Math.max(loin, s); } } } return loin; };
const comptes: Record<string, number> = {}, lignes: { d: number; t: string }[] = []; let nb = 0;
for (const [id, k] of bras) {
  if (k !== 1 || id.endsWith("c")) continue; const q = lieu.get(id)!, bord = Math.min(q.x + ORIGINE.e - rect.e0 * 1000, (rect.e1 + 1) * 1000 - q.x - ORIGINE.e, ORIGINE.n - q.z - rect.n0 * 1000, (rect.n1 + 1) * 1000 - ORIGINE.n + q.z); if (bord < 30 || aire.bord(q.x, q.z) < 2) continue; nb++;
  let m: { n: number; d: number } | null = null; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const c of cases.get(`${Math.floor(q.x / 50) + a},${Math.floor(q.z / 50) + b}`) ?? []) { const d = Math.hypot(c.x - q.x, c.z - q.z); if (!m || d < m.d) m = { n: c.n, d }; }
  let genre = "sans voie OpenStreetMap", detail = "";
  if (m && m.d < 40) {
    const l = [...new Map(voisins(m.n).map((o) => [o.n, o])).values()], autres = (suites.get(m.n) ?? []).filter(([v]) => !publique(v)).map(([v]) => v), long = l.map((o) => o.l + portee(o.n, m!.n)).sort((a, b) => b - a), reste = long[1] ?? 0;
    if (l.length > 1 && reste > 76) { genre = "coupure anormale"; detail = `${reste >= 400 ? "plus de 400" : reste.toFixed(0)} m de route publique au-delà`; }
    else if (l.length > 1) genre = "impasse, au plus 75 m de desserte au-delà"; else if (autres.length) { genre = autres.some((v) => /^(service|track)$/.test(v.t.highway)) ? "fin de la route publique, chemin ou desserte ensuite" : "fin de la route publique, sentier ensuite"; detail = autres.map((v) => `${v.t.highway}${v.t.access ? ` ${v.t.access}` : ""}${v.t.surface ? ` ${v.t.surface}` : ""}`).join(", "); } else genre = "vraie impasse";
  }
  comptes[genre] = (comptes[genre] ?? 0) + 1; const loin = piste(q.x, q.z, 5000).i >= 0 ? piste(q.x, q.z, 5000).d : Infinity;
  if (genre === "coupure anormale" || genre.startsWith("sans") || process.argv.includes("--tout")) lignes.push({ d: loin, t: `${loin < 5000 ? `${loin.toFixed(0)} m du circuit` : "plus de 5 km"} | ${genre} | ${q.nom} | x ${q.x.toFixed(0)} z ${q.z.toFixed(0)} depuis le portail | ${detail}` });
}
for (const l of lignes.sort((a, b) => a.d - b.d)) console.log(l.t); console.log(`${nb} bouts :`, comptes); if (lignes.some((l) => l.d < 5000 && l.t.includes("coupure anormale"))) process.exitCode = 1;
