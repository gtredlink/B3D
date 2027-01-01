// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Lecture des données publiques d'un rectangle de tuiles de 1 km, depuis un navigateur ou depuis Node (même code). Une requête à la fois.
 * - France : IGN Géoplateforme (data.geopf.fr), WFS BD TOPO, relief RGE ALTI, géocodage des communes. Licence Ouverte 2.0.
 * - OpenStreetMap par Overpass (ODbL) : serveur bénévole, une seule requête par rectangle. En France elle est légère et facultative
 *   (limitations, pavés, feux, stops, pistes) ; là où l'IGN n'a rien, elle fournit routes, bâtiments, eaux et bois.
 * - Hors de France, relief « Terrarium » (jeu public elevation-tiles-prod, sources SRTM, EU-DEM... ) : approximatif, lissé ici.
 * - Recherche d'un nom hors des communes françaises : Nominatim, une requête par appui sur le bouton, jamais pendant la frappe.
 * Rien d'autre que le rectangle demandé ou le texte cherché n'est envoyé.
 */
import type { Brut } from "./convertir.ts";
import { versDegres, versLambert } from "./projection.ts";
import { decorOsm, MAX_ELEMENTS, ROUTES_OSM, routesOsm, type Altitude } from "./osm.ts";

export interface Rectangle { e: number; n: number; le: number; ln: number }
/** Données brutes d'un rectangle, avant découpe par tuile. `osm` null : non reçu. */
export type Lot = Omit<Brut, "zone" | "osm" | "habitations" | "communes"> & { osm: any[] | null; habitations: any[]; /** Emprises des gares de péage (IGN). */ peages?: any[]; /** Hors des données IGN : relief approximatif. */ approx?: boolean };
/** Décodage d'une image PNG en RGBA (navigateur ; les essais en fournissent un autre). */
export type Decoder = (png: ArrayBuffer) => Promise<{ data: Uint8ClampedArray; width: number; height: number }>;
export type Lire = (url: string, corps?: string, delai?: number) => Promise<ArrayBuffer>;

export const MARGE = 150, PAS_RELIEF = 12.5, MARGE_NOMS = 2500;
const WFS = "https://data.geopf.fr/wfs/ows", RELIEF = "https://data.geopf.fr/wms-r/wms", GEOCODEUR = "https://data.geopf.fr/geocodage/search";
const OVERPASS = "https://overpass-api.de/api/interpreter", NOMINATIM = "https://nominatim.openstreetmap.org/search", TERRARIUM = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";
/** Aucune réponse plus grosse n'est lue : une tuile de ville pèse quelques mégaoctets. */
export const TAILLE_MAX = 60_000_000;
/** Zone d'exploration admise : l'Europe de l'Ouest, où la projection Lambert-93 reste juste à quelques pour cent. */
export const admis = (lat: number, lon: number) => lat >= 36 && lat <= 60 && lon >= -11 && lon <= 20;
const COUCHES = {
  troncon_de_route: "cleabs,nature,importance,fictif,position_par_rapport_au_sol,etat_de_l_objet,nombre_de_voies,largeur_de_chaussee,sens_de_circulation,vitesse_moyenne_vl,acces_vehicule_leger,nom_voie_ban_gauche,nom_voie_ban_droite,cpx_numero,geometrie",
  batiment: "cleabs,nature,usage_1,etat_de_l_objet,hauteur,geometrie",
  surface_hydrographique: "cleabs,nature,persistance,position_par_rapport_au_sol,geometrie",
  zone_de_vegetation: "cleabs,nature,geometrie",
  zone_d_habitation: "cleabs,nature,toponyme,importance,geometrie",
  equipement_de_transport: "cleabs,nature,geometrie",
} as const;

export const dormir = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** Lecture avec délai maximal et reprises espacées (1 s, 3 s, 8 s ; ou ce que demande le serveur). */
export function lecteur(essais = 3, chercher: typeof fetch = (...a) => fetch(...a), pause = dormir): Lire {
  return async (url, corps, delai = 25_000) => {
    const hote = new URL(url).host, benevole = hote.endsWith("openstreetmap.org") || hote === "overpass-api.de";
    for (let k = 0; ; k++) {
      // Serveurs bénévoles : quinze secondes au moins après un refus (recommandation d'Overpass), puis le double.
      let attente = benevole ? 15_000 * 2 ** k : [1000, 3000, 8000][Math.min(k, 2)];
      try {
        // Nominatim demande qu'on puisse identifier l'application : l'origine de la page, sans chemin, suffit.
        const r = await chercher(url, { method: corps ? "POST" : "GET", body: corps, signal: AbortSignal.timeout(delai), referrerPolicy: hote === "nominatim.openstreetmap.org" ? "strict-origin-when-cross-origin" : "no-referrer", credentials: "omit", headers: corps ? { "Content-Type": "application/x-www-form-urlencoded" } : undefined });
        if (r.ok) { if (Number(r.headers.get("content-length")) > TAILLE_MAX) throw Object.assign(new Error(`[explo] taille ${hote}`), { definitif: true }); const b = await r.arrayBuffer(); if (b.byteLength > TAILLE_MAX) throw Object.assign(new Error(`[explo] taille ${hote}`), { definitif: true }); return b; }
        if (r.status !== 429 && r.status < 500) throw Object.assign(new Error(`${r.status} ${hote}`), { definitif: true });
        attente = Math.max(attente, Math.min(120, Number(r.headers.get("retry-after")) || 0) * 1000);
        if (k >= essais - 1) throw new Error(`${r.status} ${hote}`);
      } catch (e) { if (k >= essais - 1 || (e as { definitif?: boolean }).definitif) throw e; }
      await pause(attente);
    }
  };
}
const json = (b: ArrayBuffer) => JSON.parse(new TextDecoder().decode(b));
const bornes = (r: Rectangle, m: number) => [r.e * 1000 - m, r.n * 1000 - m, (r.e + r.le) * 1000 + m, (r.n + r.ln) * 1000 + m];

async function wfs(lire: Lire, couche: keyof typeof COUCHES, r: Rectangle, marge = MARGE, filtre = "") {
  const objets: any[] = [];
  for (let debut = 0; debut < 100_000; debut += 5000) {
    const p = new URLSearchParams({ SERVICE: "WFS", VERSION: "2.0.0", REQUEST: "GetFeature", TYPENAMES: `BDTOPO_V3:${couche}`, OUTPUTFORMAT: "application/json", SRSNAME: "EPSG:2154", COUNT: "5000", STARTINDEX: String(debut), SORTBY: "cleabs", PROPERTYNAME: COUCHES[couche], CQL_FILTER: `BBOX(geometrie,${bornes(r, marge)},'EPSG:2154')${filtre}` });
    const l = json(await lire(`${WFS}?${p}`)).features; if (!Array.isArray(l)) throw new Error("WFS");
    objets.push(...l); if (l.length < 5000) break;
  }
  return objets;
}
/** Relief, ligne par ligne du nord au sud. Les hors-données (mer, étranger) valent 0. */
export async function lireRelief(lire: Lire, x0: number, y0: number, x1: number, y1: number, pas: number) {
  const nx = Math.round((x1 - x0) / pas), ny = Math.round((y1 - y0) / pas);
  const b = await lire(`${RELIEF}?${new URLSearchParams({ SERVICE: "WMS", VERSION: "1.3.0", REQUEST: "GetMap", LAYERS: "ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES", STYLES: "", CRS: "EPSG:2154", BBOX: `${x0},${y0},${x1},${y1}`, WIDTH: String(nx), HEIGHT: String(ny), FORMAT: "image/x-bil;bits=32" })}`);
  if (b.byteLength < nx * ny * 4) throw new Error("relief illisible");
  const h = new Float32Array(b, 0, nx * ny); for (let i = 0; i < h.length; i++) if (!(h[i] > -100 && h[i] < 5000)) h[i] = 0;
  return { x0, y1, pas, nx, ny, h };
}
// ----- Relief mondial : images où la hauteur est codée dans les couleurs -----
export const decoderImage: Decoder = async (png) => {
  const img = await createImageBitmap(new Blob([png], { type: "image/png" }), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const c = new OffscreenCanvas(img.width, img.height), x = c.getContext("2d")!; x.drawImage(img, 0, 0); img.close();
  return x.getImageData(0, 0, c.width, c.height);
};
const images = new Map<string, Float32Array>();
async function carreRelief(lire: Lire, decoder: Decoder, z: number, x: number, y: number) {
  const k = `${z}/${x}/${y}`; let h = images.get(k); if (h) return h;
  const p = await decoder(await lire(`${TERRARIUM}/${k}.png`)); if (p.width !== 256 || p.height !== 256) throw new Error("relief illisible");
  h = new Float32Array(65536); for (let i = 0; i < 65536; i++) { const v = p.data[4 * i] * 256 + p.data[4 * i + 1] + p.data[4 * i + 2] / 256 - 32768; h[i] = v > -500 && v < 5000 ? v : 0; }
  images.set(k, h); if (images.size > 24) images.delete(images.keys().next().value!);
  return h;
}
/** Même forme que le relief IGN. Lissé (noyau d'environ 25 m) : la source, au pas d'une trentaine de mètres, ferait des marches. */
export async function lireReliefMondial(lire: Lire, decoder: Decoder, x0: number, y0: number, x1: number, y1: number, pas: number, z = 13) {
  const nx = Math.round((x1 - x0) / pas), ny = Math.round((y1 - y0) / pas), N = 256 * 2 ** z, M = 3, W = nx + 2 * M, H = ny + 2 * M, brut = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const [lon, lat] = versDegres(x0 + (i - M + 0.5) * pas, y1 - (j - M + 0.5) * pas), la = (lat * Math.PI) / 180;
    const px = ((lon + 180) / 360) * N - 0.5, py = ((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2) * N - 0.5, a = Math.floor(px), b = Math.floor(py), t = px - a, u = py - b;
    const lu = async (q: number, r: number) => { const tx = q >> 8, ty = r >> 8, c = images.get(`${z}/${tx}/${ty}`) ?? (await carreRelief(lire, decoder, z, tx, ty)); return c[(r & 255) * 256 + (q & 255)]; };
    brut[j * W + i] = ((await lu(a, b)) * (1 - t) + (await lu(a + 1, b)) * t) * (1 - u) + ((await lu(a, b + 1)) * (1 - t) + (await lu(a + 1, b + 1)) * t) * u;
  }
  const g = [0.14, 0.24, 0.3, 0.24, 0.14].map((v) => v / 1.06), flou = (src: Float32Array, d: number) => src.map((v, k) => { let s = 0; for (let q = -2; q <= 2; q++) s += g[q + 2] * (src[k + q * d] ?? v); return s; });
  const lisse = flou(flou(brut, 1), W), h = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) h.set(lisse.subarray((j + M) * W + M, (j + M) * W + M + nx), j * nx);
  return { x0, y1, pas, nx, ny, h };
}

/** Requête Overpass du rectangle : légère là où l'IGN fournit la géométrie, complète ailleurs. */
export function requeteOsm(r: Rectangle, complet: boolean): string {
  const [x0, y0, x1, y1] = bornes(r, MARGE), [o, s] = versDegres(x0, y0), [e, n] = versDegres(x1, y1), bb = `${s.toFixed(4)},${o.toFixed(4)},${n.toFixed(4)},${e.toFixed(4)}`, noeuds = `node["highway"~"^(traffic_signals|stop|give_way)$"](${bb});`, peages = `node["barrier"="toll_booth"](${bb});`;
  // Complet : les voies du rectangle, puis toutes celles qui les touchent, pour que les coupures aux carrefours soient les mêmes d'une lecture à l'autre.
  if (complet) return `[out:json][timeout:40][maxsize:134217728];way["highway"~"^(${ROUTES_OSM})$"](${bb});node(w);way(bn)["highway"~"^(${ROUTES_OSM})$"];out body geom qt;(way["building"](${bb});way["natural"~"^(water|wood|scrub)$"](${bb});way["landuse"="forest"](${bb});node["place"~"^(city|town|village|hamlet|suburb|quarter)$"](${bb});${peages}${noeuds});out body geom qt;`;
  return `[out:json][timeout:20][maxsize:33554432];(way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street)$"][~"^(maxspeed|surface)$"~"."](${bb});way["highway"="living_street"](${bb});way["highway"="raceway"](${bb});${noeuds});out body geom qt;`;
}
let reposOverpass = 0;
async function lireOsm(lire: Lire, r: Rectangle, complet: boolean): Promise<any[] | null> {
  if (!complet && Date.now() < reposOverpass) return null;
  try { const l = json(await lire(OVERPASS, "data=" + encodeURIComponent(requeteOsm(r, complet)), complet ? 60_000 : 8_000)).elements; if (!Array.isArray(l) || l.length > MAX_ELEMENTS) throw new Error("réponse Overpass illisible"); return l; }
  catch (e) { reposOverpass = Date.now() + 60_000; if (complet) throw e; return null; /* facultatif : après un refus, on le laisse tranquille une minute */ }
}
const altitudeDe = (g: { x0: number; y1: number; pas: number; nx: number; ny: number; h: Float32Array }): Altitude => (e, n) => {
  const fx = Math.min(g.nx - 1.001, Math.max(0, (e - g.x0) / g.pas - 0.5)), fz = Math.min(g.ny - 1.001, Math.max(0, (g.y1 - n) / g.pas - 0.5)), i = Math.floor(fx), j = Math.floor(fz), t = fx - i, u = fz - j, k = j * g.nx + i;
  return (g.h[k] * (1 - t) + g.h[k + 1] * t) * (1 - u) + (g.h[k + g.nx] * (1 - t) + g.h[k + g.nx + 1] * t) * u;
};

/** Tout ce qu'il faut pour convertir les tuiles d'un rectangle, une requête à la fois. */
export async function lireLot(lire: Lire, r: Rectangle, lireBenevole: Lire = lire, decoder: Decoder = decoderImage, suivi: (etape: string) => void = () => {}): Promise<Lot> {
  const [x0, y0, x1, y1] = bornes(r, MARGE);
  suivi("routes");
  let routes = await wfs(lire, "troncon_de_route", r);
  suivi("relief");
  let relief = routes.length ? await lireRelief(lire, x0, y0, x1, y1, PAS_RELIEF) : null;
  const approx = !routes.length;
  if (approx) relief = await lireReliefMondial(lire, decoder, x0, y0, x1, y1, PAS_RELIEF);
  let batiments: any[] = [], habitations: any[] = [], peages: any[] = [], eaux: any[] = [], vegetation: any[] = [];
  if (!approx) {
    suivi("bâtiments");
    batiments = await wfs(lire, "batiment", r);
    habitations = await wfs(lire, "zone_d_habitation", r, MARGE_NOMS, " AND importance IN ('1','2','3','4')");
    // Gares de péage : demandées seulement là où une route est payante, ou sur une autoroute (certaines sections gratuites ont leur barrière).
    if (routes.some((f) => f.properties?.acces_vehicule_leger === "A péage" || f.properties?.nature === "Type autoroutier")) peages = await wfs(lire, "equipement_de_transport", r, MARGE, " AND nature='Péage'");
    suivi("paysage");
    eaux = await wfs(lire, "surface_hydrographique", r); vegetation = await wfs(lire, "zone_de_vegetation", r);
  }
  suivi("OpenStreetMap");
  const osm = await lireOsm(lireBenevole, r, approx), alt = altitudeDe(relief!);
  if (approx) ({ batiments, eaux, vegetation, habitations } = decorOsm(osm!));
  // Pistes de vitesse (et, hors de France, toutes les voies) : mêmes chaussées que les autres.
  routes = routes.concat(routesOsm((osm ?? []).filter((o) => approx || o?.tags?.highway === "raceway"), alt));
  return { routes, batiments, eaux, vegetation, habitations, peages, osm, relief: relief!, approx };
}

export interface LieuTrouve { nom: string; contexte: string; lon: number; lat: number }
/** « 45,9 6,12 » ou « 45.9, 6.12 » : latitude puis longitude. */
export function lireCoordonnees(t: string): { lat: number; lon: number } | null {
  const m = t.trim().match(/^(-?\d{1,2}(?:\.\d+|,\d+)?)\s*[°,; ]\s*(-?\d{1,2}(?:\.\d+|,\d+)?)°?$/); if (!m) return null;
  const lat = Number(m[1].replace(",", ".")), lon = Number(m[2].replace(",", ".")); return admis(lat, lon) ? { lat, lon } : null;
}
const simple = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const propre = (t: unknown, n: number) => String(t ?? "").replace(/[^\p{L}\p{N} '’,.()\-]/gu, "").slice(0, n);
const dejaCherche = new Map<string, LieuTrouve[]>();
let dernierNominatim = 0;
/** Coordonnées, sinon communes françaises (IGN), sinon tout lieu (Nominatim). Résultats gardés : jamais deux fois la même question. */
export async function chercherLieu(lire: Lire, texte: string, pause = dormir): Promise<LieuTrouve[]> {
  const c = lireCoordonnees(texte); if (c) return [{ nom: `${c.lat.toFixed(4)}, ${c.lon.toFixed(4)}`, contexte: "coordonnées", ...c }];
  const q = texte.trim().slice(0, 80); if (q.length < 3) return [];
  const connu = dejaCherche.get(simple(q)); if (connu) return connu;
  const garder = (l: LieuTrouve[]) => l.filter((o) => o.nom && admis(o.lat, o.lon));
  const f = json(await lire(`${GEOCODEUR}?${new URLSearchParams({ q, index: "address", type: "municipality", limit: "6" })}`)).features;
  let l = garder((Array.isArray(f) ? f : []).map((o: any) => ({ nom: propre(o.properties?.name, 60), contexte: propre(o.properties?.context, 80), lon: Number(o.geometry?.coordinates?.[0]), lat: Number(o.geometry?.coordinates?.[1]) })));
  if (!l.some((o) => simple(o.nom) === simple(q))) {
    await pause(Math.max(0, dernierNominatim + 1100 - Date.now())); dernierNominatim = Date.now();
    const m = json(await lire(`${NOMINATIM}?${new URLSearchParams({ q, format: "jsonv2", limit: "5" })}`));
    const autres = garder((Array.isArray(m) ? m : []).map((o: any) => ({ nom: propre(o.name || String(o.display_name ?? "").split(",")[0], 60), contexte: propre(o.display_name, 80), lon: Number(o.lon), lat: Number(o.lat) })));
    if (autres.length) l = autres.concat(l).slice(0, 6);
  }
  dejaCherche.set(simple(q), l);
  return l;
}
