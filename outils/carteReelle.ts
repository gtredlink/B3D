/**
 * Préparation hors ligne d'une carte réelle : télécharge une fois l'IGN et OpenStreetMap, puis écrit des tuiles de 1 km.
 *   node outils/carteReelle.ts cambrai <dossier de cache> [dossier de sortie]
 * Les réponses sont gardées dans le cache : relancer l'outil n'interroge plus les serveurs. Ce sont des données non fiables :
 * on n'en retient que des nombres, des énumérations connues et des noms de rues ou de communes nettoyés.
 */
import fs from "node:fs";
import path from "node:path";
import { preparer, type Brut } from "./carteReellePreparer.ts";
import { versLambert } from "../src/carte/projection.ts";

/** Emprise en kilomètres Lambert-93 : coin sud-ouest et côté. */
const ZONES: Record<string, { nom: string; e: number; n: number; cote: number }> = {
  cambrai: { nom: "Cambrai", e: 714, n: 7006, cote: 5 },
};
const AGENT = "carte-jeu/0.1", MARGE = 150;
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function chercher(fichier: string, url: string, corps?: string): Promise<Buffer> {
  if (fs.existsSync(fichier)) return fs.readFileSync(fichier);
  await attendre(1500);
  const r = await fetch(url, { method: corps ? "POST" : "GET", body: corps, headers: { "User-Agent": AGENT, Accept: "*/*", ...(corps ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) } });
  if (!r.ok) throw new Error(`${r.status} sur ${new URL(url).host} : ${(await r.text()).slice(0, 300)}`);
  const b = Buffer.from(await r.arrayBuffer());
  fs.writeFileSync(fichier, b);
  console.log(`téléchargé ${path.basename(fichier)} : ${(b.length / 1e6).toFixed(2)} Mo`);
  return b;
}

const id = process.argv[2] ?? "cambrai", cache = process.argv[3], sortie = process.argv[4] ?? path.join(import.meta.dirname, "..", "public", "cartes", id);
const z = ZONES[id];
if (!z || !cache) throw new Error("usage : node outils/carteReelle.ts <zone> <dossier de cache> [dossier de sortie]");
fs.mkdirSync(cache, { recursive: true });
const x0 = z.e * 1000 - MARGE, y0 = z.n * 1000 - MARGE, x1 = (z.e + z.cote) * 1000 + MARGE, y1 = (z.n + z.cote) * 1000 + MARGE;

const COUCHES: Record<string, string> = {
  troncon_de_route: "cleabs,nature,importance,fictif,position_par_rapport_au_sol,etat_de_l_objet,nombre_de_voies,largeur_de_chaussee,prive,sens_de_circulation,urbain,vitesse_moyenne_vl,acces_vehicule_leger,nom_voie_ban_gauche,nom_voie_ban_droite,cpx_numero,geometrie",
  batiment: "cleabs,nature,usage_1,construction_legere,etat_de_l_objet,hauteur,geometrie",
  surface_hydrographique: "cleabs,nature,persistance,position_par_rapport_au_sol,geometrie",
  zone_de_vegetation: "cleabs,nature,geometrie",
  zone_d_habitation: "cleabs,nature,toponyme,importance,geometrie",
  commune: "cleabs,nom_officiel,geometrie",
};
async function wfs(couche: string) {
  const objets: Brut["routes"] = [];
  for (let debut = 0; ; debut += 5000) {
    const p = new URLSearchParams({ SERVICE: "WFS", VERSION: "2.0.0", REQUEST: "GetFeature", TYPENAMES: `BDTOPO_V3:${couche}`, OUTPUTFORMAT: "application/json", SRSNAME: "EPSG:2154", COUNT: "5000", STARTINDEX: String(debut), SORTBY: "cleabs", PROPERTYNAME: COUCHES[couche], CQL_FILTER: `BBOX(geometrie,${x0},${y0},${x1},${y1},'EPSG:2154')` });
    const l = JSON.parse(String(await chercher(path.join(cache, `${couche}-${debut}.json`), `https://data.geopf.fr/wfs/ows?${p}`))).features;
    objets.push(...l);
    if (l.length < 5000) return objets;
  }
}

/** Relief : une grille de flottants (pas de 5 m du RGE ALTI ramené à 12,5 m), ligne par ligne du nord au sud. */
const PAS_MNT = 12.5, nx = Math.round((x1 - x0) / PAS_MNT), ny = Math.round((y1 - y0) / PAS_MNT);
const mnt = await chercher(path.join(cache, "relief.bil"), `https://data.geopf.fr/wms-r/wms?${new URLSearchParams({ SERVICE: "WMS", VERSION: "1.3.0", REQUEST: "GetMap", LAYERS: "ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES", STYLES: "", CRS: "EPSG:2154", BBOX: `${x0},${y0},${x1},${y1}`, WIDTH: String(nx), HEIGHT: String(ny), FORMAT: "image/x-bil;bits=32" })}`);

/** Coins en degrés, à quelques mètres près : assez pour une emprise de requête. */
const versDegres = (e: number, n: number) => {
  let lon = 3, lat = 46.5;
  for (let k = 0; k < 40; k++) { const [a, b] = versLambert(lon, lat); lat += (n - b) / 111200; lon += (e - a) / (111200 * Math.cos((lat * Math.PI) / 180)); }
  return [lon, lat];
};
const [o, s] = versDegres(x0, y0), [e, n] = versDegres(x1, y1), bb = `${s.toFixed(5)},${o.toFixed(5)},${n.toFixed(5)},${e.toFixed(5)}`;
const osm = await chercher(path.join(cache, "osm.json"), "https://overpass-api.de/api/interpreter", "data=" + encodeURIComponent(
  `[out:json][timeout:60];(way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"](${bb});node["highway"~"^(traffic_signals|stop|give_way|mini_roundabout)$"](${bb});node["place"~"^(city|town|village|suburb|quarter|hamlet)$"](${bb}););out body geom qt;`));

const brut: Brut = {
  zone: { id, ...z }, routes: await wfs("troncon_de_route"), batiments: await wfs("batiment"), eaux: await wfs("surface_hydrographique"),
  vegetation: await wfs("zone_de_vegetation"), habitations: await wfs("zone_d_habitation"), communes: await wfs("commune"), osm: JSON.parse(String(osm)).elements,
  relief: { x0, y1, pas: PAS_MNT, nx, ny, h: new Float32Array(mnt.buffer.slice(mnt.byteOffset, mnt.byteOffset + nx * ny * 4)) },
};
const { tuiles, index, rapport } = preparer(brut);
fs.rmSync(sortie, { recursive: true, force: true }); fs.mkdirSync(sortie, { recursive: true });
for (const [cle, t] of tuiles) fs.writeFileSync(path.join(sortie, `${cle}.json`), JSON.stringify(t));
fs.writeFileSync(path.join(sortie, "index.json"), JSON.stringify(index));
console.log(rapport);
