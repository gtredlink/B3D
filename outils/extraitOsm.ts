// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Extrait un rectangle d'un fichier OpenStreetMap `.osm.pbf` (extraits régionaux publics), au format JSON d'Overpass (`out geom`).
 *   node outils/extraitOsm.ts <fichier.osm.pbf> <sud,ouest,nord,est> <sortie.json> [clé,clé…] [marge]
 * Clés données : seuls les objets qui en portent une sont écrits. Marge (degrés, 0,05) : au-delà du cadre, où
 * les points des voies qui en sortent restent connus.
 * Un seul téléchargement de l'extrait régional remplace toute requête aux serveurs d'OpenStreetMap.
 */
import fs from "node:fs";
import zlib from "node:zlib";

type Champ = [number, number | Uint8Array];
/** Champs d'un message protobuf : numéro, puis entier ou octets. */
function* champs(b: Uint8Array): Generator<Champ> {
  let i = 0; const entier = () => { let v = 0, m = 1; for (;;) { const o = b[i++]; v += (o & 127) * m; if (o < 128) return v; m *= 128; } };
  while (i < b.length) { const t = entier(), g = t & 7, n = Math.floor(t / 8); if (g === 0) yield [n, entier()]; else if (g === 2) { const l = entier(); yield [n, b.subarray(i, i + l)]; i += l; } else i += g === 1 ? 8 : 4; }
}
const entiers = (b: Uint8Array): number[] => { const l: number[] = []; let v = 0, m = 1; for (const o of b) { v += (o & 127) * m; if (o < 128) { l.push(v); v = 0; m = 1; } else m *= 128; } return l; };
const signe = (v: number) => (v % 2 ? -(v + 1) / 2 : v / 2), cumul = (l: number[]) => { let s = 0; return l.map((v) => (s += signe(v))); };

const [fichier, cadre, sortie, cles, marge = "0.05"] = process.argv.slice(2); if (!fichier || !cadre || !sortie) throw new Error("usage : node outils/extraitOsm.ts <fichier.osm.pbf> <sud,ouest,nord,est> <sortie.json> [clé,clé…] [marge]");
const [S, O, N, E] = cadre.split(",").map(Number), M = Number(marge), seules = cles?.split(","), utile = (t: Record<string, string>) => !seules || seules.some((k) => k in t), fd = fs.openSync(fichier, "r"), taille = fs.fstatSync(fd).size, lire = (p: number, n: number) => { const b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, p); return b; };
type Pt = { lat: number; lon: number }; const noeuds = new Map<number, Pt>(), chemins = new Map<number, { nds: number[]; tags: Record<string, string>; pres: boolean }>(), sortieEl: unknown[] = [];
const dedans = (p?: Pt) => p !== undefined && p.lat >= S && p.lat <= N && p.lon >= O && p.lon <= E, geo = (nds: number[]) => nds.map((n) => noeuds.get(n) ?? null);

for (let p = 0; p < taille; ) {
  const lh = lire(p, 4).readUInt32BE(0); let type = "", ld = 0; for (const [n, v] of champs(lire(p + 4, lh))) { if (n === 1) type = Buffer.from(v as Uint8Array).toString(); if (n === 3) ld = v as number; }
  const d = p + 4 + lh; p = d + ld; if (type !== "OSMData") continue;
  let bloc: Uint8Array | null = null; for (const [n, v] of champs(lire(d, ld))) { if (n === 1) bloc = v as Uint8Array; if (n === 3) bloc = zlib.inflateSync(v as Uint8Array); } if (!bloc) throw new Error("compression inconnue");
  let textes: string[] = [], pas = 100, lat0 = 0, lon0 = 0; const groupes: Uint8Array[] = [];
  for (const [n, v] of champs(bloc)) { if (n === 1) textes = [...champs(v as Uint8Array)].map(([, t]) => Buffer.from(t as Uint8Array).toString()); if (n === 2) groupes.push(v as Uint8Array); if (n === 17) pas = v as number; if (n === 19) lat0 = v as number; if (n === 20) lon0 = v as number; }
  const deg = (o: number, v: number) => (o + pas * v) * 1e-9, etiquettes = (k: number[], v: number[]) => Object.fromEntries(k.map((q, i) => [textes[q], textes[v[i]]]));
  for (const g of groupes) for (const [n, m] of champs(g)) {
    if (n === 2) { // nœuds denses
      const c = new Map(champs(m as Uint8Array)), ids = cumul(entiers(c.get(1) as Uint8Array)), la = cumul(entiers(c.get(8) as Uint8Array)), lo = cumul(entiers(c.get(9) as Uint8Array)), kv = c.has(10) ? entiers(c.get(10) as Uint8Array) : []; let q = 0;
      for (let i = 0; i < ids.length; i++) {
        const d = q; while (q < kv.length && kv[q] !== 0) q += 2; const f = q++, lat = deg(lat0, la[i]), lon = deg(lon0, lo[i]); if (lat < S - M || lat > N + M || lon < O - M || lon > E + M) continue;
        const pt = { lat: +lat.toFixed(7), lon: +lon.toFixed(7) }; noeuds.set(ids[i], pt); if (f > d && dedans(pt)) { const tags: Record<string, string> = {}; for (let k = d; k < f; k += 2) tags[textes[kv[k]]] = textes[kv[k + 1]]; if (utile(tags)) sortieEl.push({ type: "node", id: ids[i], ...pt, tags }); }
      }
    } else if (n === 3) {
      const c = new Map(champs(m as Uint8Array)), nds = c.has(8) ? cumul(entiers(c.get(8) as Uint8Array)) : []; if (!nds.some((q) => noeuds.has(q))) continue;
      chemins.set(c.get(1) as number, { nds, tags: c.has(2) ? etiquettes(entiers(c.get(2) as Uint8Array), entiers(c.get(3) as Uint8Array)) : {}, pres: nds.some((q) => dedans(noeuds.get(q))) });
    } else if (n === 4) {
      const c = new Map(champs(m as Uint8Array)); if (!c.has(9)) continue; const mem = cumul(entiers(c.get(9) as Uint8Array)), roles = entiers(c.get(8) as Uint8Array), types = entiers(c.get(10) as Uint8Array); if (!mem.some((q, i) => types[i] === 1 && chemins.get(q)?.pres)) continue;
      const tags = c.has(2) ? etiquettes(entiers(c.get(2) as Uint8Array), entiers(c.get(3) as Uint8Array)) : {}; if (!utile(tags)) continue;
      sortieEl.push({ type: "relation", id: c.get(1), tags, members: mem.flatMap((ref, i) => (types[i] === 1 && chemins.has(ref) ? [{ type: "way", ref, role: textes[roles[i]], geometry: geo(chemins.get(ref)!.nds) }] : [])) });
    }
  }
}
for (const [id, c] of chemins) if (c.pres && Object.keys(c.tags).length && utile(c.tags)) sortieEl.push({ type: "way", id, tags: c.tags, nodes: c.nds, geometry: geo(c.nds) });
fs.writeFileSync(sortie, JSON.stringify({ elements: sortieEl })); console.log(`${sortieEl.length} objets, ${(fs.statSync(sortie).size / 1e6).toFixed(1)} Mo`);
