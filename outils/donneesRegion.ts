// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Données de la région autour du circuit de l'Eifel, livrées avec le jeu : tuiles de l'exploration préparées d'avance et groupées en paquets
 * (`src/carte/region/paquetsTuiles.ts`). Même conversion, mêmes coupures et même relief au bord que la lecture en direct, qui prend la suite.
 *   node outils/donneesRegion.ts <cache> [--rect=e0,n0,e1,n1] [--laser=e0,n0,e1,n1|non] [--sortie=dossier] [--mesure] [--brut]
 *   node outils/donneesRegion.ts <cache> --controle   compare des tuiles du bord à celles que rend la lecture en direct (mêmes sources)
 * `<cache>/osm/*.json` : extraits régionaux (`outils/extraitOsm.ts <pbf> 50.15,6.63,50.58,7.29 <json> highway,building,natural,landuse,place 0.25`).
 * Le relief se télécharge tout seul dans le cache, lentement, une fois. `--mesure` : poids seulement. `--brut` : sans les retouches du circuit.
 * Rectangles en kilomètres Lambert-93, bornes comprises. Dans `--laser`, relief mesuré du Land, fondu sur 1 km vers le relief mondial.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { VERSION_CONVERSION } from "../src/carte/explo/cacheTuiles.ts";
import { convertirTuile } from "../src/carte/explo/convertir.ts";
import { controler } from "../src/carte/explo/controleTuile.ts";
import { decorOsm, ROUTES_OSM, routesOsm } from "../src/carte/explo/osm.ts";
import { versDegres, versLambert } from "../src/carte/explo/projection.ts";
import { lireLot, lireReliefMondial, MARGE, type Lire } from "../src/carte/explo/sourcesReelles.ts";
import type { TuileReelle } from "../src/carte/explo/tuile.ts";
import { PAS_HORIZON } from "../src/carte/explo/tuilesEnDirect.ts";
import type { IndexPaquets } from "../src/carte/region/paquetsTuiles.ts";
import { ajouterDirections, rattacher, type Localite } from "./directionsRegion.ts";
import { decoderPng, grilleMondiale, lireMondial, ReliefLaser, type Grille, type Rect } from "./reliefRegion.ts";

const BLOC = 4, FONDU = 1000, NOMS = 2500, SOURCES = ["© les contributeurs d'OpenStreetMap (ODbL)", "Relief : © GeoBasis-DE / LVermGeoRP 2026, dl-de/by-2-0, www.lvermgeo.rlp.de [données modifiées]", "Relief : données et informations Copernicus financées par l'Union européenne, couches EU-DEM (tuiles Terrarium) [données modifiées]"];
const args = process.argv.slice(2), cache = args.find((a) => !a.startsWith("--")), option = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3); if (!cache) throw new Error("usage : node outils/donneesRegion.ts <cache> [options]");
const rectDe = (t: string): Rect => { const [e0, n0, e1, n1] = t.split(",").map(Number); if (!(e1 >= e0 && n1 >= n0)) throw new Error(`rectangle illisible : ${t}`); return { e0, n0, e1, n1 }; };
const rect = rectDe(option("rect") ?? "962,7017,1001,7056"), sortie = option("sortie") ?? "public/cartes/eifel-region", laser = option("laser") === "non" ? null : rectDe(option("laser") ?? "976,7031,988,7041"), depart = performance.now(), dire = (t: string) => console.log(`${((performance.now() - depart) / 1000).toFixed(0).padStart(5)} s  ${t}`);

// ----- OpenStreetMap : réunion des extraits, sans doublon -----
type Boite = [number, number, number, number];
const UTILE = new RegExp(`^(${ROUTES_OSM})$`), boites = new Map<any, Boite>();
/** Anneaux d'un grand bois ou d'un étang décrit par morceaux. Trous parcourus à la suite du contour : la règle pair-impair de la conversion les vide. */
function contours(o: any): { lat: number; lon: number }[][] {
  const chaines = (role: (r: string) => boolean) => {
    const brins: any[][] = o.members.filter((m: any) => role(m.role) && m.geometry.length > 1 && !m.geometry.includes(null)).map((m: any) => [...m.geometry]), faits: any[][] = [], meme = (a: any, b: any) => a.lat === b.lat && a.lon === b.lon;
    while (brins.length) { const b = brins.pop()!; for (let k = 0; k < brins.length && !meme(b[0], b[b.length - 1]); k++) { const r = brins[k], f = b[b.length - 1]; if (!meme(f, r[0]) && !meme(f, r[r.length - 1])) continue; brins.splice(k, 1); b.push(...(meme(f, r[0]) ? r : r.reverse()).slice(1)); k = -1; } if (b.length > 3 && meme(b[0], b[b.length - 1])) faits.push(b); }
    return faits;
  };
  const dans = (r: any[], q: any) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].lat > q.lat !== r[j].lat > q.lat && q.lon < ((r[j].lon - r[i].lon) * (q.lat - r[i].lat)) / (r[j].lat - r[i].lat) + r[i].lon) d = !d; return d; };
  const trous = chaines((r) => r === "inner"); return chaines((r) => r !== "inner").map((c) => { const p = [...c]; for (const t of trous) if (dans(c, t[0])) p.push(...t, c[0]); return p; });
}
function lireElements(): any[] {
  const vus = new Map<string, any>(); let trouees = 0;
  for (const f of fs.readdirSync(path.join(cache!, "osm")).filter((q) => q.endsWith(".json")).sort()) for (const o of JSON.parse(fs.readFileSync(path.join(cache!, "osm", f), "utf8")).elements) {
    const t = o.tags, place = o.type === "node" && (/^(city|town|village|hamlet|suburb|quarter)$/.test(t.place ?? "") || /^(traffic_signals|stop|give_way)$/.test(t.highway ?? "")), bois = /^(water|wood|scrub)$/.test(t.natural ?? "") || t.landuse === "forest";
    if (o.type === "node" ? !place : o.type === "way" ? !(UTILE.test(t.highway ?? "") || o.id === R?.ACCES || t.building || bois) : !bois) continue;
    const k = o.type + o.id, a = vus.get(k); if (!a || (o.type === "way" && a.geometry.includes(null) && !o.geometry.includes(null))) vus.set(k, o);
  }
  const out: any[] = []; let relations = 0;
  // Un point inconnu (hors des extraits) ferait écarter la voie entière : il y en a au plus loin du rectangle.
  for (const o of vus.values()) { if (o.type === "relation") { contours(o).forEach((geometry, s) => { relations++; out.push({ type: "way", id: o.id * 100 + s, tags: o.tags, geometry }); }); continue; } if (o.type === "way" && o.geometry.includes(null)) { trouees++; continue; } out.push(o); }
  dire(`${out.length} objets, dont ${relations} contours venus de relations ; ${trouees} voies incomplètes écartées`); return out;
}
const boiteDe = (o: any): Boite => { let b = boites.get(o); if (!b) { b = [Infinity, Infinity, -Infinity, -Infinity]; for (const g of o.type === "node" ? [o] : o.geometry) { const [e, n] = versLambert(g.lon, g.lat); b[0] = Math.min(b[0], e); b[1] = Math.min(b[1], n); b[2] = Math.max(b[2], e); b[3] = Math.max(b[3], n); } boites.set(o, b); } return b; };
const touche = (b: Boite, r: Rect, m: number) => b[2] >= r.e0 * 1000 - m && b[0] <= (r.e1 + 1) * 1000 + m && b[3] >= r.n0 * 1000 - m && b[1] <= (r.n1 + 1) * 1000 + m;

// ----- Relief -----
const lisse = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };
/** Part du relief laser : 1 au centre, 0 au bord de son rectangle et dehors. */
const partLaser = (e: number, n: number) => (laser ? lisse(Math.min(e - laser.e0 * 1000, (laser.e1 + 1) * 1000 - e, n - laser.n0 * 1000, (laser.n1 + 1) * 1000 - n) / FONDU) : 0);
async function composer(): Promise<Grille> {
  const g = await grilleMondiale(cache!, rect); dire("relief mondial lu"); if (!laser) return g;
  const l = new ReliefLaser(cache!), dalles = ReliefLaser.dallesDe({ e0: Math.max(laser.e0, rect.e0), n0: Math.max(laser.n0, rect.n0), e1: Math.min(laser.e1, rect.e1), n1: Math.min(laser.n1, rect.n1) }); for (const [e, n] of dalles) await l.charger(e, n);
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) { const e = g.x0 + (i + 0.5) * g.pas, n = g.y1 - (j + 0.5) * g.pas, w = partLaser(e, n); if (!w) continue; const y = l.en(e, n), k = j * g.nx + i; if (!Number.isFinite(y)) throw new Error(`relief laser absent en ${e}, ${n} : réduire --laser`); g.h[k] += (y - g.h[k]) * w; }
  dire(`relief laser posé (${dalles.length} dalles)`); return g;
}
const altitudeDe = (g: Grille) => (e: number, n: number) => {
  const fx = Math.min(g.nx - 1.001, Math.max(0, (e - g.x0) / g.pas - 0.5)), fz = Math.min(g.ny - 1.001, Math.max(0, (g.y1 - n) / g.pas - 0.5)), i = Math.floor(fx), j = Math.floor(fz), t = fx - i, u = fz - j, k = j * g.nx + i;
  return (g.h[k] * (1 - t) + g.h[k + 1] * t) * (1 - u) + (g.h[k + g.nx] * (1 - t) + g.h[k + g.nx + 1] * t) * u;
};
/** Relief lointain, comme `lireHorizon` : 20 km de plus que le rectangle de chaque côté ; sur la région, moyennes du relief des tuiles. */
async function horizon(g: Grille) {
  const P = PAS_HORIZON, x0 = (rect.e0 - 20) * 1000 - P / 2, y0 = (rect.n0 - 20) * 1000 - P / 2, nx = ((rect.e1 - rect.e0 + 41) * 1000) / P, ny = ((rect.n1 - rect.n0 + 41) * 1000) / P, m = await lireReliefMondial(lireMondial(cache!), decoderPng, x0, y0, x0 + nx * P, y0 + ny * P, P, 10), alt = altitudeDe(g), h: number[] = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const e = x0 + (i + 0.5) * P, n = m.y1 - (j + 0.5) * P, bord = Math.min(e - rect.e0 * 1000, (rect.e1 + 1) * 1000 - e, n - rect.n0 * 1000, (rect.n1 + 1) * 1000 - n), w = lisse(bord / FONDU); let y = m.h[j * nx + i];
    if (w) { let s = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) s += alt(e + a * 50, n + b * 50); y += (s / 25 - y) * w; } h.push(Math.round(y));
  }
  return { x0, y1: m.y1, pas: P, nx, ny, h };
}

// ----- Retouches autour du circuit (outil de la région) -----
const brut = args.includes("--brut") || args.includes("--controle"), RETOUCHES = new URL("./regionRetouches.ts", import.meta.url);
const R = brut ? null : fs.existsSync(RETOUCHES) ? await import(RETOUCHES.href) : null; if (!brut && !R) throw new Error("outils/regionRetouches.ts manque ; --brut pour s'en passer");

const elements = lireElements(), grille = await composer();
if (args.includes("--controle")) { await controleDirect(); process.exit(0); }
const osm: any[] = R ? R.retoucherOsm(elements) : elements, alt = R ? R.altitudeRegion(altitudeDe(grille)) : altitudeDe(grille);
const voies = osm.filter((o) => o.type === "way" && UTILE.test(o.tags.highway ?? "")), routes: any[] = routesOsm(voies, alt); if (R) R.tendreSousPiste(routes, alt); dire(`${voies.length} voies, ${routes.length} tronçons`);
const boiteRoute = routes.map((r): Boite => { const c = r.geometry.coordinates as number[][]; return [Math.min(...c.map((q) => q[0])), Math.min(...c.map((q) => q[1])), Math.max(...c.map((q) => q[0])), Math.max(...c.map((q) => q[1]))]; });
/** Tuiles d'un bloc, comme si la lecture en direct l'avait demandé. */
function convertirBloc(b: Rect, defauts: Record<string, number>): Record<string, TuileReelle> {
  const pres = osm.filter((o) => touche(boiteDe(o), b, o.type === "node" && o.tags.place ? NOMS + 100 : 260)), lot = { routes: routes.filter((_, i) => touche(boiteRoute[i], b, 260)), ...decorOsm(pres), osm: pres, approx: true, relief: grille }, out: Record<string, TuileReelle> = {};
  for (let n = b.n0; n <= b.n1; n++) for (let e = b.e0; e <= b.e1; e++) { const r = controler(convertirTuile(lot, e, n)); if (r.repli) throw new Error(`tuile ${e}_${n} : conversion impossible`); for (const [d, v] of Object.entries(r.defauts)) defauts[d] = (defauts[d] ?? 0) + v; out[`${e}_${n}`] = R ? R.nettoyer(r.tuile, e, n) : r.tuile; }
  return out;
}
/** La lecture en direct elle-même (`lireLot`), servie par le cache au lieu du réseau : ses tuiles doivent être identiques, relations à part. */
async function controleDirect() {
  const texte = (o: object) => new TextEncoder().encode(JSON.stringify(o)).buffer as ArrayBuffer, voiesSeules = elements.filter((o) => o.type !== "relation"), mondial = lireMondial(cache!); let ecarts = 0;
  const { e0, n0, e1, n1 } = rect, coins: Rect[] = [[e0, n0], [e1 - 1, n1 - 1], [e0, n1 - 1], [e1 - 1, n0], [(e0 + e1) >> 1, n0], [e0, (n0 + n1) >> 1]].map(([e, n]) => ({ e0: e, n0: n, e1: e + 1, n1: n + 1 }));
  for (const b of coins) {
    const lire: Lire = async (url, corps) => url.includes("/wfs/") ? texte({ features: [] }) : corps ? texte({ elements: reponseOverpass(voiesSeules.filter((o) => !(o.type === "way" && !o.nodes)), b) }) : mondial(url);
    const direct = await lireLot(lire, { e: b.e0, n: b.n0, le: 2, ln: 2 }, lire, decoderPng), pres = voiesSeules.filter((o) => (o.type !== "way" || o.nodes) && touche(boiteDe(o), b, o.type === "node" && o.tags.place ? NOMS + 100 : 260)), lot = { routes: routesOsm(elements.filter((o) => o.type === "way" && UTILE.test(o.tags.highway ?? "")), altitudeDe(grille)), ...decorOsm(pres), osm: pres, approx: true, relief: grille };
    for (let n = b.n0; n <= b.n1; n++) for (let e = b.e0; e <= b.e1; e++) {
      const A = controler(convertirTuile(direct, e, n)).tuile, B = controler(convertirTuile(lot, e, n)).tuile, faux = (["h", "sol", "noeuds", "routes", "bat", "eaux"] as const).filter((k) => JSON.stringify(sansNoms(A, k)) !== JSON.stringify(sansNoms(B, k))); ecarts += faux.length;
      dire(`${e}_${n} : ${A.routes.length} routes, ${A.bat.length / 7} bâtiments ; ${faux.length ? `DIFFÈRE (${faux.join(", ")})` : "identique au direct"}`);
    }
  }
  if (ecarts) { console.error(`${ecarts} différences`); process.exitCode = 1; }
}
/** Les noms de lieux dépendent du rectangle lu en direct : seuls la géométrie et les codes se comparent. */
function sansNoms(t: TuileReelle, k: "h" | "sol" | "noeuds" | "routes" | "bat" | "eaux") { return k === "routes" ? t.routes.map((r) => [...r.slice(0, 12), r[14]]) : k === "noeuds" ? t.noeuds.map((q) => q.filter((_, i) => i !== 7)) : t[k]; }
/** Ce que rend la requête complète de `requeteOsm` : objets du cadre en degrés, puis les voies qui touchent celles du cadre. */
function reponseOverpass(l: any[], b: Rect): any[] {
  const [o, s] = versDegres(b.e0 * 1000 - MARGE, b.n0 * 1000 - MARGE), [e, n] = versDegres((b.e1 + 1) * 1000 + MARGE, (b.n1 + 1) * 1000 + MARGE), mord = (p: any, q: any) => { let a = 0, z = 1; for (const [u, v, c, d] of [[p.lon, q.lon, o, e], [p.lat, q.lat, s, n]]) { const w = v - u; if (!w) { if (u < c || u > d) return false; continue; } a = Math.max(a, Math.min((c - u) / w, (d - u) / w)); z = Math.min(z, Math.max((c - u) / w, (d - u) / w)); } return a <= z; };
  const dedans = new Set(l.filter((q) => (q.type === "node" ? q.lon >= o && q.lon <= e && q.lat >= s && q.lat <= n : q.geometry.some((g: any, i: number) => i > 0 && mord(q.geometry[i - 1], g))))), noeuds = new Set<number>(); for (const q of dedans) if (q.type === "way" && UTILE.test(q.tags.highway ?? "")) for (const k of q.nodes) noeuds.add(k);
  return l.filter((q) => dedans.has(q) || (q.type === "way" && UTILE.test(q.tags.highway ?? "") && q.nodes.some((k: number) => noeuds.has(k))));
}

// ----- Paquets -----
const tampon = `${sortie}.tmp`, mesure = args.includes("--mesure"), defauts: Record<string, number> = {}, poids: number[] = [], parts: Record<string, number> = {}; let nb = 0, clair = 0, km = 0; if (!mesure) { fs.rmSync(tampon, { recursive: true, force: true }); fs.mkdirSync(tampon, { recursive: true }); }
// Toutes les tuiles d'abord : une direction se lit sur la région entière.
const toutes = new Map<string, TuileReelle>(), cles = new Map<string, string[]>();
for (let i = 0; rect.e0 + i * BLOC <= rect.e1; i++) { for (let j = 0; rect.n0 + j * BLOC <= rect.n1; j++) {
  const e0 = rect.e0 + i * BLOC, n0 = rect.n0 + j * BLOC, t = convertirBloc({ e0, n0, e1: Math.min(e0 + BLOC - 1, rect.e1), n1: Math.min(n0 + BLOC - 1, rect.n1) }, defauts); for (const [k, v] of Object.entries(t)) toutes.set(k, v); cles.set(`b${i}_${j}`, Object.keys(t));
} dire(`${toutes.size} tuiles converties`); }
const RANGS: Record<string, 1 | 2 | 3> = { city: 1, town: 1, village: 2 }, lieux = osm.filter((o) => o.type === "node" && o.tags?.place && o.tags.name).map((o): Localite => { const [e, n] = versLambert(o.lon, o.lat); return [String(o.tags.name).replace(/[^\p{L}\p{N} '’.\-]/gu, "").trim(), Math.round(e), Math.round(n), RANGS[o.tags.place] ?? 3]; }).filter(([, e, n]) => e >= rect.e0 * 1000 && e < (rect.e1 + 1) * 1000 && n >= rect.n0 * 1000 && n < (rect.n1 + 1) * 1000);
if (!args.includes("--brut")) dire(`${rattacher(toutes)} bouts de rue rattachés à leur localité`), dire(`directions : ${JSON.stringify(ajouterDirections(toutes, [...lieux, ...(R ? [R.BOUCLE as Localite] : [])]))}`);
for (let i = 0; rect.e0 + i * BLOC <= rect.e1; i++) { for (let j = 0; rect.n0 + j * BLOC <= rect.n1; j++) {
  const t = Object.fromEntries(cles.get(`b${i}_${j}`)!.map((k) => [k, toutes.get(k)!])), texte = JSON.stringify(t), z = zlib.gzipSync(texte, { level: 9 }); nb += Object.keys(t).length; clair += texte.length; poids.push(z.length);
  for (const u of Object.values(t)) for (const r of u.routes) for (let k = 3, vx = 0, vz = 0; k < r[14].length; k += 3) { vx += r[14][k]; vz += r[14][k + 1]; km += Math.hypot(vx, vz) / 1e5; }
  if (mesure) for (const k of ["h", "sol", "noms", "noeuds", "routes", "bat", "eaux", "services"] as const) parts[k] = (parts[k] ?? 0) + zlib.gzipSync(JSON.stringify(Object.values(t).map((u) => u[k])), { level: 9 }).length;
  if (!mesure) fs.writeFileSync(path.join(tampon, `b${i}_${j}.bin`), z);
} dire(`${nb} tuiles`); }
const total = poids.reduce((a, b) => a + b, 0); dire(`${nb} tuiles, ${km.toFixed(0)} km de routes, ${(clair / 1e6).toFixed(1)} Mo en clair, ${(total / 1e6).toFixed(2)} Mo en ${poids.length} paquets (le plus gros ${(Math.max(...poids) / 1e3).toFixed(0)} ko), ${(total / nb / 1e3).toFixed(1)} ko par tuile ; défauts réparés ${JSON.stringify(defauts)}`);
if (mesure) console.log(Object.entries(parts).map(([k, v]) => `${k} ${(v / nb / 1e3).toFixed(1)} ko`).join(", "), `; pour 1600 tuiles : ${((total / nb) * 1600 / 1e6).toFixed(1)} Mo`);
else {
  fs.writeFileSync(path.join(tampon, "horizon.json"), JSON.stringify(await horizon(grille)));
  fs.writeFileSync(path.join(tampon, "index.json"), JSON.stringify({ v: 1, nom: "Eifel et sa région", rect, bloc: BLOC, conversion: VERSION_CONVERSION, lieux, sources: laser ? SOURCES : [SOURCES[0], SOURCES[2]] } satisfies IndexPaquets));
  // Les autres fichiers du dossier restent.
  fs.mkdirSync(sortie, { recursive: true }); for (const f of fs.readdirSync(sortie)) if (/^(b\d+_\d+\.bin|\d+_\d+\.json)$/.test(f)) fs.rmSync(path.join(sortie, f)); for (const f of fs.readdirSync(tampon)) fs.renameSync(path.join(tampon, f), path.join(sortie, f)); fs.rmdirSync(tampon); dire(`écrit dans ${sortie}`);
  if (R && sortie === "public/cartes/eifel-region") await import("./carteRegion.ts"); // la pose du circuit dépend des tuiles
}
