/**
 * Construit une carte de circuit réel : tracé et abords OpenStreetMap, relief laser public au pas de 1 m.
 *   node outils/extraitOsm.ts <extrait régional.osm.pbf> <sud,ouest,nord,est> <cache>/osm.json
 *   node outils/carteCircuit.ts <cache> [dossier de sortie]
 * `<cache>/dgm/est_nord.tif` : dalles de relief de 1 km (adresse et licence : README, « Boucle de l'Eifel »).
 */
import fs from "node:fs";
import path from "node:path";
import { lireDalle, utm32 } from "./reliefTiff.ts";
import { codes, TAILLE_TUILE, type IndexReel, type TraceCircuit, type TuileReelle } from "../src/carte/tuileReelle.ts";

const E0 = 350, N0 = 5576, COTE = 10, PAS = 2, RELATION = 38566, DEPART = "T13", MARGE = 800;
const PORTIONS: [number, string, number][] = [[0, "Ligne droite du Départ", 180], [228, "Esses de la Haute Forêt", 120], [1403, "Les Grands Chênes", 120], [1997, "Crête de l'Envol", 180], [3028, "La Croix Blanche", 200], [3784, "Virage du Comte", 100], [4167, "La Plongée", 200], [5028, "La Forêt Basse", 110], [5530, "Le Pré aux Merles", 150], [6239, "Descente du Moulin", 100], [7677, "Le Pont du Village", 140], [8568, "La Vieille Mine", 130], [9330, "Le Grand Chaudron", 190], [11159, "Montée du Cloître", 120], [12041, "La Cuvette", 70], [12193, "Le Haut Sommet", 110], [13311, "Côte aux Genêts", 130], [14204, "Virages de la Fontaine", 120], [14877, "Le Jardin des Bosses", 160], [15903, "Les Grands S", 180], [16337, "Queue d'Aronde", 110], [16828, "La Petite Cuvette", 80], [17208, "Virage des Trois Croix", 140], [17897, "La Grande Ligne Droite", 260], [20062, "La Compression", 200], [20352, "Chicane du Retour", 90]];
const SECTEURS = [5028, 9330, 14204], LIGNE = 125;
const CUVETTES = [{ s0: 12035, s1: 12215, cote: -1 as const, d0: 1.5, d1: 5.2 }, { s0: 16985, s1: 17078, cote: -1 as const, d0: 1.5, d1: 4 }];

const [cache, sortie = "public/cartes/eifel"] = process.argv.slice(2); if (!cache) throw new Error("usage : node outils/carteCircuit.ts <cache> [sortie]");
const OE = (E0 + COTE / 2) * 1000, ON = (N0 + COTE / 2) * 1000, borne = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// ----- Relief : lecture bilinéaire des dalles de 1 m -----
const dalles = new Map<number, Float32Array>(); for (const f of fs.readdirSync(path.join(cache, "dgm"))) { const d = lireDalle(path.join(cache, "dgm", f)); dalles.set(Math.round(d.e / 1000) * 10000 + Math.round(d.n / 1000) - 1, d.h); }
const px = (i: number, j: number) => { const d = dalles.get(Math.floor(i / 1000) * 10000 + Math.floor(j / 1000)), v = d ? d[(999 - (j % 1000)) * 1000 + (i % 1000)] : NaN; return v > -1000 ? v : NaN; };
const sol = (x: number, z: number) => { const e = OE + x - 0.5, n = ON - z - 0.5, i = Math.floor(e), j = Math.floor(n), a = e - i, b = n - j; return (px(i, j) * (1 - a) + px(i + 1, j) * a) * (1 - b) + (px(i, j + 1) * (1 - a) + px(i + 1, j + 1) * a) * b; };

// ----- Tracé : les tronçons à sens unique de la relation, enchaînés, puis rééchantillonnés et lissés -----
type Objet = { type: string; id: number; tags: Record<string, string>; nodes?: number[]; geometry?: ({ lat: number; lon: number } | null)[]; members?: { ref: number; role: string; geometry: ({ lat: number; lon: number } | null)[] }[] };
const osm = (JSON.parse(fs.readFileSync(path.join(cache, "osm.json"), "utf8")) as { elements: Objet[] }).elements, voies = new Map(osm.filter((e) => e.type === "way").map((e) => [e.id, e]));
const enXZ = (g: ({ lat: number; lon: number } | null)[]): [number, number][] => g.flatMap((p) => { if (!p) return []; const [e, n] = utm32(p.lat, p.lon); return [[e - OE, ON - n] as [number, number]]; });
const membres = osm.find((e) => e.type === "relation" && e.id === RELATION)!.members!.map((m) => voies.get(m.ref)!), parDebut = new Map(membres.map((m) => [m.nodes![0], m]));
const brut: { x: number; z: number; l: number; pont: boolean }[] = [], premier = membres.find((m) => m.tags.name === DEPART)!; let voie = premier;
do { brut.push(...enXZ(voie.geometry!.slice(0, -1)).map(([x, z]) => ({ x, z, l: Number(voie.tags.width) || 8, pont: Boolean(voie.tags.bridge) }))); voie = parDebut.get(voie.nodes!.at(-1)!)!; } while (voie && voie !== premier);
if (!voie) throw new Error("tracé non fermé");
const cumul = [0]; brut.forEach((p, i) => { const q = brut[(i + 1) % brut.length]; cumul.push(cumul[i] + Math.hypot(q.x - p.x, q.z - p.z)); });
const gauss = (v: ArrayLike<number>, sigma: number): number[] => { const k = Math.ceil((sigma * 3) / PAS), w = Array.from({ length: 2 * k + 1 }, (_, i) => Math.exp(-(((i - k) * PAS) ** 2) / (2 * sigma * sigma))), S = w.reduce((a, b) => a + b), n = v.length; return Array.from({ length: n }, (_, i) => { let s = 0; for (let j = 0; j <= 2 * k; j++) s += w[j] * v[(i + j - k + n) % n]; return s / S; }); };
/** Lissage sans rétrécissement des courbes (la seconde passe rend ce que la première a mangé). */
const fin = (v: ArrayLike<number>, s: number) => { const a = gauss(v, s), b = gauss(a, s); return a.map((q, i) => 2 * q - b[i]); };
const couper = (P: { x: number; z: number }[], c: number[], N: number) => { const L = c[c.length - 1], l: [number, number, number][] = []; for (let k = 0, i = 0; k < N; k++) { const s = (k * L) / N; while (c[i + 1] < s) i++; const a = P[i], b = P[(i + 1) % P.length], t = (s - c[i]) / (c[i + 1] - c[i]); l.push([a.x + t * (b.x - a.x), a.z + t * (b.z - a.z), i]); } return l; };
const N = Math.round(cumul[brut.length] / PAS), r0 = couper(brut, cumul, N), lx = fin(r0.map((p) => p[0]), 6), lz = fin(r0.map((p) => p[1]), 6);
const lisse0 = lx.map((x, i) => ({ x, z: lz[i] })), c2 = [0]; lisse0.forEach((p, i) => { const q = lisse0[(i + 1) % N]; c2.push(c2[i] + Math.hypot(q.x - p.x, q.z - p.z)); });
const r1 = couper(lisse0, c2, N), X = r1.map((p) => p[0]), Z = r1.map((p) => p[1]), pas = c2[N] / N, iDe = (s: number) => Math.round(s / pas) % N;
const T = X.map((_, i) => { const a = (i + N - 1) % N, b = (i + 1) % N, l = Math.hypot(X[b] - X[a], Z[b] - Z[a]); return [(X[b] - X[a]) / l, (Z[b] - Z[a]) / l]; });
const demi = gauss(r0.map((p) => brut[p[2]].l / 2), 12);
const cuv = CUVETTES.map((c) => ({ ...c, i0: iDe(c.s0), i1: iDe(c.s1), pente: [] as number[] })), dansCuv = (i: number) => cuv.find((c) => i >= c.i0 && i <= c.i1);

// ----- Altitude et dévers : droite ajustée sur la chaussée mesurée ; sous nos propres ponts le relief manque, on interpole -----
const pont = new Uint8Array(N); r0.forEach((p, i) => { if (brut[p[2]].pont) for (let k = -7; k <= 7; k++) pont[(i + k + N) % N] = 1; });
let ys = new Array<number>(N), ds = new Array<number>(N);
for (let i = 0; i < N; i++) {
  const c = dansCuv(i), m = demi[i] - 0.8, a = c && c.cote < 0 ? -0.8 : -m, b = c && c.cote > 0 ? 0.8 : m; let n = 0, sd = 0, sy = 0, sdd = 0, sdy = 0;
  for (let d = a; d <= b; d += 0.4) { const y = sol(X[i] - T[i][1] * d, Z[i] + T[i][0] * d); n++; sd += d; sy += y; sdd += d * d; sdy += d * y; }
  ds[i] = (n * sdy - sd * sy) / (n * sdd - sd * sd); ys[i] = (sy - ds[i] * sd) / n;
}
for (let i = 0; i < N; i++) if (pont[i] && !pont[(i + N - 1) % N]) { let f = i; while (pont[f % N]) f++; const a = (i + N - 1) % N, b = f % N, n = f - i + 1; for (let k = i; k < f; k++) { const t = (k - i + 1) / n; ys[k % N] = ys[a] + t * (ys[b] - ys[a]); ds[k % N] = ds[a] + t * (ds[b] - ds[a]); } }
const mesure = [...ys]; ys = fin(ys, 8); ds = gauss(ds.map((d) => borne(d, -0.17, 0.17)), 9);
const rms = Math.sqrt(ys.reduce((s, y, i) => s + (pont[i] ? 0 : (y - mesure[i]) ** 2), 0) / N);
for (const c of cuv) {
  const v = Array.from({ length: c.i1 - c.i0 + 1 }, (_, k) => { const i = c.i0 + k; let a = 0, b = 0; for (let d = c.d0; d <= c.d1; d += 0.3) { const q = d - c.d0, y = sol(X[i] - T[i][1] * d * c.cote, Z[i] + T[i][0] * d * c.cote) - ys[i] - ds[i] * d * c.cote; a += q * q; b -= q * y; } return borne(b / a, 0, 0.4); }), n = v.length;
  c.pente = v.map((_, k) => { let s = 0, p = 0; for (let j = -6; j <= 6; j++) { const w = Math.exp(-(j * j) / 8); s += w * (v[borne(k + j, 0, n - 1)]); p += w; } return Math.round((s / p) * Math.min(1, k / 8, (n - 1 - k) / 8) * 1000); });
}

// ----- Occupation du sol, bâtiments, passerelles -----
const tuiles = new Set<string>(); for (let i = 0; i < N; i += 20) for (let a = -MARGE; a <= MARGE; a += 200) for (let b = -MARGE; b <= MARGE; b += 200) if (Math.hypot(a, b) <= MARGE) tuiles.add(`${Math.floor((X[i] + a + OE) / 1000)}_${Math.floor((ON - Z[i] - b) / 1000)}`);
const NC = COTE * 100, raster = new Uint8Array(NC * NC).fill(codes.pre), D = COTE * 1000 / 2;
const remplir = (anneaux: [number, number][][], code: number) => { let z0 = Infinity, z1 = -Infinity; for (const a of anneaux) for (const p of a) { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } for (let j = Math.max(0, Math.floor((z0 + D) / 10)); j <= Math.min(NC - 1, Math.floor((z1 + D) / 10)); j++) { const z = j * 10 + 5 - D, xs: number[] = []; for (const a of anneaux) for (let i = 0, k = a.length - 1; i < a.length; k = i++) if (a[i][1] > z !== a[k][1] > z) xs.push(((a[k][0] - a[i][0]) * (z - a[i][1])) / (a[k][1] - a[i][1]) + a[i][0]); xs.sort((p, q) => p - q); for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] + D) / 10 - 0.5)); i <= Math.min(NC - 1, Math.floor((xs[k + 1] + D) / 10 - 0.5)); i++) raster[j * NC + i] = code; } };
const CODE = (t: Record<string, string>) => (t.landuse === "forest" || t.natural === "wood" ? codes.bois : t.natural === "scrub" ? codes.haie : t.landuse === "farmland" ? codes.champ : t.landuse === "residential" || t.landuse === "commercial" || t.landuse === "industrial" ? codes.dense : -1);
const surfaces = osm.flatMap((e) => { const c = CODE(e.tags); if (c < 0 || e.type === "node") return []; if (e.type === "way") return [{ c, a: [enXZ(e.geometry!)] }]; const brins = e.members!.map((m) => enXZ(m.geometry)).filter((b) => b.length > 1), a: [number, number][][] = []; while (brins.length) { const b = brins.pop()!; for (let k = 0; k < brins.length; k++) { const q = b.at(-1)!, r = brins[k], mm = (u: [number, number], v: [number, number]) => Math.hypot(u[0] - v[0], u[1] - v[1]) < 0.5; if (mm(q, r[0])) b.push(...brins.splice(k, 1)[0].slice(1)); else if (mm(q, r.at(-1)!)) b.push(...brins.splice(k, 1)[0].reverse().slice(1)); else continue; k = -1; } a.push(b); } return [{ c, a }]; });
for (const c of [codes.dense, codes.champ, codes.haie, codes.bois]) for (const s of surfaces) if (s.c === c) remplir(s.a, c);
for (const e of osm) if (e.type === "way" && (e.tags.landuse === "meadow" || e.tags.landuse === "grass" || e.tags.natural === "grassland")) remplir([enXZ(e.geometry!)], codes.pre);
const grille = new Map<number, number[]>(), cle = (x: number, z: number) => Math.floor((x + D) / 50) * 1000 + Math.floor((z + D) / 50); X.forEach((x, i) => { const k = cle(x, Z[i]), l = grille.get(k); if (l) l.push(i); else grille.set(k, [i]); });
/** Point de la piste le plus proche, à moins de `R` mètres. */
const pres = (x: number, z: number, R: number) => { let m = R, i = -1; const q = Math.ceil(R / 50); for (let a = -q; a <= q; a++) for (let b = -q; b <= q; b++) for (const k of grille.get(cle(x + a * 50, z + b * 50)) ?? []) { const d = Math.hypot(X[k] - x, Z[k] - z); if (d < m) { m = d; i = k; } } return { d: m, i }; };
const batis = new Map<string, number[]>(); let nbBat = 0;
for (const e of osm) if (e.type === "way" && e.tags.building && e.tags.building !== "roof") {
  const p = enXZ(e.geometry!); if (p.length < 4) continue; let cap = 0, long = 0; for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (l > long) { long = l; cap = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]); } }
  const c = Math.cos(cap), s = Math.sin(cap), u = p.map(([x, z]) => x * c + z * s), v = p.map(([x, z]) => -x * s + z * c), u0 = Math.min(...u), u1 = Math.max(...u), v0 = Math.min(...v), v1 = Math.max(...v), l = u1 - u0, q = v1 - v0; if (l * q < 45 || l > 120) continue;
  const um = (u0 + u1) / 2, vm = (v0 + v1) / 2, x = um * c - vm * s, z = um * s + vm * c, g = pres(x, z, 420); if (g.i < 0 || g.d < demi[g.i] + 7 + Math.hypot(l, q) / 2) continue;
  const grand = l * q > 420, etages = Number(e.tags["building:levels"]) || 0, style = grand || /industrial|warehouse|farm|barn|garage|hangar/.test(e.tags.building) ? 2 : etages > 3 ? 1 : 0, h = Number.parseFloat(e.tags.height) || (etages ? etages * 2.8 + 0.4 : style === 2 ? 6.5 : 5.6);
  const E = Math.floor((x + OE) / 1000), n = Math.floor((ON - z) / 1000), k = `${E}_${n}`; if (!tuiles.has(k)) continue; let t = batis.get(k); if (!t) batis.set(k, (t = [])); t.push(Math.round((x + OE - E * 1000) * 10), Math.round((z + n * 1000 + 1000 - ON) * 10), Math.round((cap * 180) / Math.PI), Math.round(l * 10), Math.round(q * 10), Math.round(borne(h, 3, 20) * 10), style); nbBat++;
}
const ponts: TraceCircuit["ponts"] = [];
for (const e of osm) if (e.type === "way" && e.tags.bridge && e.tags.highway && e.tags.highway !== "raceway") { const p = enXZ(e.geometry!); for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), m = Math.max(1, Math.round(l)); let fait = false; for (let k = 0; k <= m && !fait; k++) { const x = p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * k) / m, z = p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * k) / m, g = pres(x, z, 1.2); if (g.i >= 0 && !pont[g.i]) { ponts.push([+X[g.i].toFixed(1), +Z[g.i].toFixed(1), +Math.atan2(p[i][0] - p[i - 1][0], -(p[i][1] - p[i - 1][1])).toFixed(3), Math.round(demi[g.i] * 2 + 16), /path|foot|track/.test(e.tags.highway) ? 3 : 8, +(ys[g.i] + 6.2).toFixed(1)]); fait = true; } } if (fait) break; } }

// ----- Écriture -----
const ecarts = (v: number[]) => v.map((q, i) => (i ? q - v[i - 1] : q)), mm = [X, Z, ys].map((v) => v.map((q) => Math.round(q * 1000))), dd = mm.map((v) => v.map((q, i) => (i === 0 ? q : i === 1 ? q - v[0] : q - 2 * v[i - 1] + v[i - 2])));
const trace: TraceCircuit = {
  v: 1, pts: Array.from({ length: N * 3 }, (_, k) => dd[k % 3][Math.floor(k / 3)]), devers: ecarts(ds.map((d) => Math.round(d * 1000))), demi: ecarts(demi.map((d) => Math.round(d * 100))),
  cuvettes: cuv.map(({ i0, i1, cote, d0, d1, pente }) => ({ i0, i1, cote, d0, d1, pente })), portions: PORTIONS.map(([s, nom, v]) => [iDe(s), nom, v]), ligne: iDe(LIGNE), secteurs: SECTEURS.map(iDe),
  aires: [{ genre: "station", i: iDe(18978), cote: 1, nom: "Station de la Sortie" }, { genre: "garage", i: iDe(19085), cote: 1, nom: "Garage AD de la Boucle" }], ponts,
};
/** Relief adouci sur 10 m : les talus nets sont repris par les accotements de la piste. */
const doux = (x: number, z: number) => { let s = 0, n = 0; for (let a = -4; a <= 4; a += 4) for (let b = -4; b <= 4; b += 4) { const y = sol(x + a, z + b); if (y === y) { s += y; n++; } } return n ? s / n : NaN; };
fs.rmSync(sortie, { recursive: true, force: true }); fs.mkdirSync(sortie, { recursive: true }); let octets = 0; const ecrire = (nom: string, o: unknown) => { const t = JSON.stringify(o); octets += t.length; fs.writeFileSync(path.join(sortie, nom), t); };
for (const k of [...tuiles].sort()) {
  const [e, n] = k.split("_").map(Number), x0 = e * 1000 - OE, z0 = ON - (n + 1) * 1000, h: number[] = []; for (let j = 0; j <= 50; j++) for (let i = 0; i <= 50; i++) h.push(Math.round(doux(x0 + i * 20, z0 + j * 20) * 20)); if (h.some(Number.isNaN)) throw new Error(`relief incomplet dans ${k}`);
  let s = ""; const j0 = Math.round((z0 + D) / 10), i0 = Math.round((x0 + D) / 10); for (let q = 0, d = 0; q <= 10000; q++) { const v = (p: number) => raster[(j0 + Math.floor(p / 100)) * NC + i0 + (p % 100)]; if (q === 10000 || v(q) !== v(d)) { s += (q - d > 1 ? q - d : "") + String.fromCharCode(97 + v(d)); d = q; } }
  ecrire(`${k}.json`, { v: 1, h: ecarts(h), sol: s, bat: batis.get(k) ?? [] } satisfies TuileReelle);
}
const PL = 250, nl = (COTE * 1000) / PL + 1, loin: number[] = []; for (let j = 0; j < nl; j++) for (let i = 0; i < nl; i++) loin.push(Math.round(doux(borne(i * PL - D, 6 - D, D - 6), borne(j * PL - D, 6 - D, D - 6)))); if (loin.some(Number.isNaN)) throw new Error("relief lointain incomplet");
ecrire("circuit.json", trace);
ecrire("index.json", { v: 1, id: "eifel", nom: "Boucle de l'Eifel", origine: { e: OE, n: ON }, cote: COTE, tuiles: [...tuiles].sort(), sources: ["© les contributeurs d'OpenStreetMap (ODbL)", "Relief : © GeoBasis-DE / LVermGeoRP 2026, dl-de/by-2-0, www.lvermgeo.rlp.de [données modifiées]"], loin: { pas: PL, h: loin } } satisfies IndexReel);
const pentes = ys.map((y, i) => (ys[(i + 10) % N] - y) / (10 * pas));
console.log(`${(N * pas / 1000).toFixed(3)} km, ${N} points, altitude ${Math.min(...ys).toFixed(0)} à ${Math.max(...ys).toFixed(0)} m, pentes ${(Math.min(...pentes) * 100).toFixed(1)} à ${(Math.max(...pentes) * 100).toFixed(1)} %, dévers ${(Math.min(...ds) * 100).toFixed(1)} à ${(Math.max(...ds) * 100).toFixed(1)} %, écart au relevé ${(rms * 100).toFixed(1)} cm ; cuvettes ${cuv.map((c) => Math.max(...c.pente) / 10 + " %").join(", ")}`);
console.log(`${tuiles.size} tuiles, ${nbBat} bâtiments, ${ponts.length} passerelles, ${(octets / 1e6).toFixed(2)} Mo`);
