/**
 * Construit une carte de circuit réel : tracé et abords OpenStreetMap, relief laser public au pas de 1 m.
 *   node outils/extraitOsm.ts <extrait régional.osm.pbf> <sud,ouest,nord,est> <cache>/osm.json
 *   node outils/carteCircuit.ts [--profil=eifel|vermandois|tardenois] [--telecharger] <cache> [dossier de sortie]
 *   node outils/carteCircuit.ts --batiments [--profil=...] <osm.json> [dossier de sortie]   (bâtiments seuls)
 *   node outils/carteCircuit.ts --overpass [--profil=...] [dossier de sortie]
 *   node outils/carteCircuit.ts --abords --profil=... [dossier]   (bacs, pneus, enrobés, bâtiments et bois du profil, seuls)
 * `<cache>/dgm/` : dalles de relief de 1 km (GeoTIFF `.tif` pour l'Eifel, float32 brut `.bil` IGN WMS-R pour l'Aisne).
 */
import fs from "node:fs";
import path from "node:path";
import { lireBil, lireDalle, utm, type Dalle } from "./reliefTiff.ts";
import { lireTrace, reculRails, type PointsCircuit } from "../src/carte/circuit.ts";
import { telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { AireTouriste } from "../src/carte/touriste.ts";
import { codes, TAILLE_TUILE, type AbordsCircuit, type IndexReel, type TraceCircuit, type TuileReelle } from "../src/carte/tuileReelle.ts";

type Pt = { lat: number; lon: number };
type Objet = { type: string; id: number; tags: Record<string, string>; nodes?: number[]; geometry?: (Pt | null)[]; members?: { ref: number; role: string; geometry: (Pt | null)[] }[] };
type Brut = { x: number; z: number; l: number; pont: boolean };
type LigneAbord = [number, number][];
type AnnexeDef = ["asphalte" | "gravier" | "peint", number, LigneAbord];
type BoiteDef = AbordsCircuit["boites"][number];

interface Profil {
  id: string; nom: string; sortie: string; zone: number; e0: number; n0: number; cote: number; marge: number; sigma: number;
  sources: string[];
  bbox?: [number, number, number, number];
  dalles?: [number, number, number, number];
  assembler: (osm: Objet[], voies: Map<number, Objet>, enXZ: (g: (Pt | null)[]) => [number, number][]) => Brut[];
  demi?: (courbure: number, brutL: number) => number;
  portions: [number, string, number][]; ligne: number; secteurs: number[];
  cuvettes: { s0: number; s1: number; cote: 1 | -1; d0: number; d1: number }[];
  aires: { genre: "station" | "garage"; s: number; cote: 1 | -1; nom: string }[];
  surfacesPlus?: { c: number; pts: [number, number][] }[];
  abords?: {
    pneus: LigneAbord[]; barrieres?: LigneAbord[]; annexes: AnnexeDef[]; boites: BoiteDef[];
    stands: [number, number, number]; ouvertures: [number, number, 1 | -1][];
  };
}

const lisse = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const enBrut = (pts: [number, number][], l = 9, pont = false): Brut[] => pts.map(([x, z]) => ({ x, z, l, pont }));
const SOURCES_IGN = ["© les contributeurs d'OpenStreetMap (ODbL)", "orthophotographie et relief © IGN, BD ORTHO et RGE ALTI, Licence Ouverte 2.0 [données modifiées]"];

const PROFILS: Record<string, Profil> = {
  eifel: {
    id: "eifel", nom: "Boucle de l'Eifel", sortie: "public/cartes/eifel", zone: 32, e0: 350, n0: 5576, cote: 10, marge: 800, sigma: 6,
    sources: ["© les contributeurs d'OpenStreetMap (ODbL)", "Relief : © GeoBasis-DE / LVermGeoRP 2026, dl-de/by-2-0, www.lvermgeo.rlp.de [données modifiées]"],
    assembler: (osm, voies, enXZ) => {
      const membres = osm.find((e) => e.type === "relation" && e.id === 38566)!.members!.map((m) => voies.get(m.ref)!), parDebut = new Map(membres.map((m) => [m.nodes![0], m]));
      const brut: Brut[] = [], premier = membres.find((m) => m.tags.name === "T13")!; let voie = premier;
      do { brut.push(...enXZ(voie.geometry!.slice(0, -1)).map(([x, z]) => ({ x, z, l: Number(voie.tags.width) || 8, pont: Boolean(voie.tags.bridge) }))); voie = parDebut.get(voie.nodes!.at(-1)!)!; } while (voie && voie !== premier);
      if (!voie) throw new Error("tracé non fermé");
      return brut;
    },
    portions: [[0, "Ligne droite du Départ", 180], [228, "Esses de la Haute Forêt", 120], [1403, "Les Grands Chênes", 120], [1997, "Crête de l'Envol", 180], [3028, "La Croix Blanche", 200], [3784, "Virage du Comte", 100], [4167, "La Plongée", 200], [5028, "La Forêt Basse", 110], [5530, "Le Pré aux Merles", 150], [6239, "Descente du Moulin", 100], [7677, "Le Pont du Village", 140], [8568, "La Vieille Mine", 130], [9330, "Le Grand Chaudron", 190], [11159, "Montée du Cloître", 120], [12041, "La Cuvette", 70], [12193, "Le Haut Sommet", 110], [13311, "Côte aux Genêts", 130], [14204, "Virages de la Fontaine", 120], [14877, "Le Jardin des Bosses", 160], [15903, "Les Grands S", 180], [16337, "Queue d'Aronde", 110], [16828, "La Petite Cuvette", 80], [17208, "Virage des Trois Croix", 140], [17897, "La Grande Ligne Droite", 260], [20062, "La Compression", 200], [20352, "Chicane du Retour", 90]],
    ligne: 125, secteurs: [5028, 9330, 14204],
    cuvettes: [{ s0: 12035, s1: 12215, cote: -1, d0: 1.5, d1: 5.2 }, { s0: 16985, s1: 17078, cote: -1, d0: 1.5, d1: 4 }],
    aires: [{ genre: "station", s: 18978, cote: 1, nom: "Station de la Sortie" }, { genre: "garage", s: 19085, cote: 1, nom: "Garage AD de la Boucle" }],
  },
  // Circuit du Vermandois (tracé complet 2014 près de Saint-Quentin, sens horaire)
  vermandois: {
    id: "vermandois", nom: "Circuit du Vermandois", sortie: "public/cartes/vermandois", zone: 31, e0: 513, n0: 5509, cote: 4, marge: 800, sigma: 5,
    sources: SOURCES_IGN,
    bbox: [49.736, 3.184, 49.764, 3.228], dalles: [513, 516, 5509, 5512],
    assembler: (_osm, voies, enXZ) => {
      const wM = voies.get(157894444)!, wL = voies.get(454727244)!, wC = voies.get(454727245)!;
      const i84 = wM.nodes!.indexOf(wC.nodes!.at(-1)!), iL2 = wL.nodes!.indexOf(wC.nodes![0]), i93 = wM.nodes!.indexOf(wL.nodes!.at(-1)!);
      const geo = [...wM.geometry!.slice(0, i84), ...[...wC.geometry!].reverse().slice(0, -1), ...wL.geometry!.slice(iL2, -1), ...wM.geometry!.slice(i93, -1)];
      return enBrut(enXZ(geo), 9);
    },
    demi: (k) => 4.5 + 0.5 * lisse(0.006, 0.02, Math.abs(k)),
    portions: [[0, "Virage de la Plaine", 110], [290, "Chicane de l'Est", 85], [470, "Virage des Stands", 95], [640, "Épingle du Sud", 60], [835, "Montée du Bois", 130], [1160, "Crochet Intérieur", 70], [1480, "Descente du Hangar", 125], [1860, "Grande Épingle Ouest", 65], [2110, "Ligne de l'Aérodrome", 190]],
    ligne: 2320, secteurs: [600, 1480], cuvettes: [], aires: [],
    // Colline boisée centrale visible sur BD ORTHO (absente d'OSM)
    surfacesPlus: [{ c: codes.bois, pts: [[-77.5, 12.5], [-50, 20], [-15, 55], [-2.5, 80], [-5, 130], [-32.5, 205], [-55, 255], [-70, 310], [-100, 345], [-170, 390], [-240, 415], [-295, 380], [-360, 370], [-285, 275], [-230, 195], [-140, 90]] }],
    abords: {
      annexes: [
        // Voie des stands (entrée à l'est, sortie à l'ouest), puis liaison avec le paddock
        ["asphalte", 7, [[211, 124], [190, 142.5], [172.5, 155], [163, 170], [145, 167.5], [134, 162]]],
        ["asphalte", 7, [[163, 170], [167.5, 182], [177.5, 196], [200, 201], [230, 205]]],
        ["asphalte", 14, [[230, 205], [240, 236]]],
        // Paddock bitumé principal
        ["asphalte", 64, [[236, 248], [336, 266]]],
        // Anciennes pistes d'aviation qui bordent le circuit au nord-ouest et au nord-est
        ["asphalte", 16, [[-512, 151], [-395, 29], [-270, -111], [-165, -231], [-98, -310]]],
        ["asphalte", 20, [[20, -110], [115, -215], [205, -316]]],
        // Bacs à gravier (relevés BD ORTHO)
        ["gravier", 42, [[-133.5, -230], [-101.5, -255]]],
        ["gravier", 22, [[-189, -135.5], [-175, -145]]],
        ["gravier", 27, [[-97.5, -76], [-80, -59.5]]],
        ["gravier", 22, [[-15, -29.5], [27.5, 17]]],
        ["gravier", 32, [[136, 46], [159, 84]]],
        ["gravier", 22, [[202.5, 159], [211, 149]]],
        ["gravier", 18, [[50, 180], [45, 192.5]]],
        ["gravier", 32, [[-412.5, 327.5], [-365, 307.5]]],
      ],
      pneus: [
        [[-153.5, -242], [-108.5, -277.5]],
        [[-199.5, -143], [-178, -157.5]],
        [[-91.5, -90.5], [-66, -66.5]],
        [[-9, -41], [39.5, 12]],
        [[118, 49.5], [148, 98.5]],
        [[209, 170], [223, 153.5]],
        [[42, 173], [34.5, 192]],
        [[-412, 345.5], [-352.5, 320.5]],
      ],
      boites: [
        // Bâtiment principal accueil/stands (emprise OSM 454725284)
        ["accueil", 210, 283, 12, 16, 10, 8.5],
        // Local technique / boxes paddock ouest
        ["boxes", 236, 271, 12, 10, 22, 4.6],
        ["boxes", 247, 217, 12, 10, 18, 4.4],
        // Quatre ombrières parallèles du paddock est (BD ORTHO)
        ["auvent", 301, 230, 104, 9.5, 55, 4.0],
        ["auvent", 298, 246, 104, 9.5, 55, 4.0],
        ["auvent", 295, 262, 104, 9.5, 55, 4.0],
        ["auvent", 292, 279, 104, 9.5, 55, 4.0],
      ],
      stands: [189, 143.5, Math.atan2(168 - 189, -(162 - 143.5))],
      // Ouvertures de glissière côté gauche (paddock / stands et grands bacs à gravier)
      ouvertures: [[470, 610, -1], [1950, 2120, -1], [2560, 100, -1]],
    },
  },
  // Circuit du Tardenois (tracé complet dans le sud de l'Aisne, sens horaire)
  tardenois: {
    id: "tardenois", nom: "Circuit du Tardenois", sortie: "public/cartes/tardenois", zone: 31, e0: 536, n0: 5438, cote: 3, marge: 800, sigma: 5,
    sources: SOURCES_IGN,
    bbox: [49.095, 3.492, 49.120, 3.524], dalles: [536, 538, 5438, 5440],
    assembler: (_osm, voies, enXZ) => enBrut(enXZ(voies.get(164152811)!.geometry!.slice(0, -1)), 10),
    demi: (k) => 5.0 + 1.0 * lisse(0.006, 0.022, Math.abs(k)),
    portions: [[0, "Virage des Stands", 90], [290, "Ligne Droite Principale", 175], [585, "Virage du Nord", 105], [760, "Descente de l'Est", 145], [1005, "Épingle de l'Est", 65], [1180, "Courbe Rapide", 130], [1395, "Virage du Vallon", 80], [1600, "Entrée de la Parabole", 120], [1855, "La Parabole", 75], [2115, "Grand Droit du Bois", 150], [2425, "Esses du Milieu", 85], [2740, "Épingle du Fond", 70], [2950, "Chicane du Retour", 95], [3120, "Dernier Virage", 85]],
    ligne: 380, secteurs: [1480, 2580], cuvettes: [], aires: [],
    abords: {
      annexes: [
        // Voie des stands (OSM 164152809)
        ["asphalte", 8, [[-392.2, 122.3], [-434.9, 145.7], [-459.4, 157.2], [-468.5, 156.4], [-534.9, 120], [-540.9, 110.1], [-540.7, 85.1], [-536.9, 71.3], [-478.2, -24.9], [-472.1, -31.8], [-436.3, -72.5], [-406.9, -109.4]]],
        // Paddock bitumé principal
        ["asphalte", 28, [[-528, 72], [-476, -18]]],
        // Bacs à gravier (relevés BD ORTHO)
        ["gravier", 22, [[-324, -497], [-305, -494]]],
        ["gravier", 24, [[52.5, -295.5], [55.5, -279.5]]],
        ["gravier", 20, [[-11, -151], [-19, -129]]],
        ["gravier", 14, [[-103, -158], [-106, -142]]],
        ["gravier", 16, [[-392, -79.5], [-394, -63.5]]],
        ["gravier", 11, [[-200, 77.5], [-185, 87.5], [-170, 102.5], [-162.5, 117.5]]],
        ["gravier", 9, [[-370, 97.5], [-342.5, 94]]],
      ],
      pneus: [
        [[-326.5, -509.5], [-299, -505]],
        [[64.5, -302.5], [69, -277]],
        [[0.5, -151], [-10, -121.5]],
        [[-94.5, -159.5], [-98.5, -138]],
        [[-400.5, -84], [-403.5, -61.5]],
        [[-197, 71.5], [-156.5, 114.5]],
        [[-372.5, 92.5], [-341.5, 88.5]],
      ],
      boites: [
        // Bâtiment principal accueil/paddock (sud-ouest, face à l'aire bitumée)
        ["accueil", -557, 33, 28, 12, 30, 6.2],
        // Boxes / hangar technique attenant
        ["boxes", -546, 8, 28, 11, 18, 4.4],
      ],
      stands: [-532, 62, Math.atan2(-478.2 - -532, -(-24.9 - 62))],
      // Ouvertures de glissière côté gauche (entrée/sortie des stands et grands bacs à gravier extérieurs)
      ouvertures: [[3250, 70, -1], [250, 345, -1], [570, 680, -1], [980, 1080, -1]],
    },
  },
};

const IGNORER_BAT = new Set(["roof", "carport", "construction", "ruins"]);

function anneauxOsm(e: Objet, enXZ: (g: (Pt | null)[]) => [number, number][]): [number, number][][] {
  if (e.type === "way" && e.geometry) return [enXZ(e.geometry)];
  if (e.type !== "relation" || !e.members) return [];
  const brins = e.members.filter((m) => (!m.role || m.role === "outer") && m.geometry).map((m) => enXZ(m.geometry)).filter((b) => b.length > 1), a: [number, number][][] = [];
  const mm = (u: [number, number], v: [number, number]) => Math.hypot(u[0] - v[0], u[1] - v[1]) < 0.5;
  while (brins.length) {
    const b = brins.pop()!;
    for (let k = 0; k < brins.length; k++) {
      const q = b.at(-1)!, r = brins[k];
      if (mm(q, r[0])) b.push(...brins.splice(k, 1)[0].slice(1));
      else if (mm(q, r.at(-1)!)) b.push(...brins.splice(k, 1)[0].reverse().slice(1));
      else continue;
      k = -1;
    }
    a.push(b);
  }
  return a;
}

/** Boîte englobante orientée d'aire minimale ; normalise l >= q et cap dans (-pi/2, pi/2]. */
function obbMinimale(pts: readonly [number, number][]): { x: number; z: number; cap: number; l: number; q: number } | null {
  if (pts.length < 3) return null;
  let best: { x: number; z: number; cap: number; l: number; q: number; aire: number } | null = null;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0], dz = pts[i][1] - pts[i - 1][1];
    if (Math.hypot(dx, dz) < 0.2) continue;
    const cap = Math.atan2(dz, dx), c = Math.cos(cap), s = Math.sin(cap);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, z] of pts) {
      const u = x * c + z * s, v = -x * s + z * c;
      if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    const l = u1 - u0, q = v1 - v0, aire = l * q;
    if (!best || aire < best.aire) {
      const um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
      best = { x: um * c - vm * s, z: um * s + vm * c, cap, l, q, aire };
    }
  }
  if (!best) return null;
  if (best.q > best.l) { best.cap += Math.PI / 2; const t = best.l; best.l = best.q; best.q = t; }
  while (best.cap > Math.PI / 2) best.cap -= Math.PI;
  while (best.cap <= -Math.PI / 2) best.cap += Math.PI;
  return { x: best.x, z: best.z, cap: best.cap, l: best.l, q: best.q };
}

interface ContexteBatiments {
  elements: readonly Objet[];
  OE: number; ON: number; demiCote: number;
  circuit: PointsCircuit; trace: TraceCircuit; tuiles: ReadonlySet<string>;
  sol: (x: number, z: number) => number;
  codeSol: (x: number, z: number) => number;
  touriste?: AireTouriste;
  zone: number;
}

/** Extrait les emprises OSM visibles depuis la piste, orientées, à la bonne hauteur et hors tout dégagement. */
export function extraireBatimentsOsm(ctx: ContexteBatiments): { batis: Map<string, number[]>; nbBat: number; rejetesCache: number; rejetesDegagement: number } {
  const { zone, elements, OE, ON, demiCote: D, circuit, trace, tuiles, sol, codeSol, touriste } = ctx, P = circuit.points;
  const R = [reculRails(circuit, -1), reculRails(circuit, 1)];
  const enXZ = (g: (Pt | null)[]): [number, number][] => g.flatMap((p) => { if (!p) return []; const [e, n] = utm(p.lat, p.lon, zone); return [[e - OE, ON - n] as [number, number]]; });
  const grille = new Map<number, number[]>(), cle = (x: number, z: number) => Math.floor((x + D) / 50) * 1000 + Math.floor((z + D) / 50);
  P.forEach((p, i) => { const k = cle(p.x, p.z), l = grille.get(k); if (l) l.push(i); else grille.set(k, [i]); });
  const pres = (x: number, z: number, Rmax: number) => { let m = Rmax, i = -1; const q = Math.ceil(Rmax / 50); for (let a = -q; a <= q; a++) for (let b = -q; b <= q; b++) for (const k of grille.get(cle(x + a * 50, z + b * 50)) ?? []) { const d = Math.hypot(P[k].x - x, P[k].z - z); if (d < m) { m = d; i = k; } } return { d: m, i }; };
  const aires = trace.aires.map(({ genre, i, cote }) => { const p = P[i], d = (circuit.demi[i] + (genre === "station" ? 7.5 : 8)) * cote; return [p.x - p.tz * d, p.z + p.tx * d] as const; });
  const degage = (x: number, z: number, cap: number, l: number, q: number): boolean => {
    const c = Math.cos(cap), s = Math.sin(cap), hl = l / 2, hp = q / 2;
    for (const [u, v] of [[0, 0], [-hl, -hp], [hl, -hp], [hl, hp], [-hl, hp], [-hl, 0], [hl, 0], [0, -hp], [0, hp]] as const) {
      const sx = x + c * u - s * v, sz = z + s * u + c * v;
      if (touriste && touriste.bord(sx, sz) <= 1.5) return false;
      for (const [ax, az] of aires) if (Math.hypot(sx - ax, sz - az) <= 22) return false;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const k of grille.get(cle(sx + a * 50, sz + b * 50)) ?? []) {
        const p = P[k], lat = (sx - p.x) * -p.tz + (sz - p.z) * p.tx;
        if (Math.hypot(sx - p.x, sz - p.z) < circuit.demi[k] + R[lat > 0 ? 1 : 0][k] + 2.0) return false;
      }
    }
    return true;
  };
  const visibleDepuisPiste = (bx: number, bz: number, h: number, style: number, l: number, q: number): boolean => {
    const surToit = style === 3 ? (Math.max(l, q) < 11 ? Math.max(4, l * 1.3) : Math.min(9, q * 0.55)) : style === 2 ? Math.min(2.2, q * 0.11) : style === 1 ? 0 : Math.min(3.6, q * 0.375);
    const yB = sol(bx, bz) + h + surToit;
    if (!Number.isFinite(yB)) return false;
    for (let i = 0; i < P.length; i += 5) {
      const p = P[i], dist = Math.hypot(bx - p.x, bz - p.z);
      if (dist > 420) continue;
      if (dist < 45) return true;
      const y0 = p.y + 1.5, steps = Math.max(4, Math.ceil(dist / 12)), pas = dist / steps;
      let bloque = false, boisM = 0;
      for (let k = 1; k < steps; k++) {
        const t = k / steps, sx = p.x + (bx - p.x) * t, sz = p.z + (bz - p.z) * t, rayY = y0 + (yB - y0) * t, yS = sol(sx, sz);
        if (yS > rayY + 0.5) { bloque = true; break; }
        if (codeSol(sx, sz) === codes.bois && yS + 11 > rayY && (boisM += pas) > 35) { bloque = true; break; }
      }
      if (!bloque) return true;
    }
    return false;
  };
  const batis = new Map<string, number[]>(); let nbBat = 0, rejetesCache = 0, rejetesDegagement = 0;
  for (const e of elements) {
    const typeBat = e.tags?.building; if (!typeBat || IGNORER_BAT.has(typeBat)) continue;
    for (const anneau of anneauxOsm(e, enXZ)) {
      const o = obbMinimale(anneau); if (!o) continue;
      const { x, z, cap, l, q } = o, aire = l * q, g = pres(x, z, 420); if (g.i < 0) continue;
      if (l > 360 || aire < (g.d < 90 ? 14 : 36)) continue;
      if (!degage(x, z, cap, l, q)) { rejetesDegagement++; continue; }
      const levels = Number.parseFloat(e.tags["building:levels"]) || 0, toitOsm = e.tags["roof:shape"] ?? "";
      let style = /church|chapel/.test(typeBat) ? 3
        : /hotel|hospital|school|public/.test(typeBat) || levels >= 3 || (toitOsm === "flat" && aire > 200) || (typeBat === "yes" && aire > 1800) ? 1
        : /industrial|warehouse|farm|barn|garage|hangar|supermarket|retail|commercial|fire_station|grandstand|power/.test(typeBat) || (typeBat === "yes" && aire > 420) ? 2
        : 0;
      if (style !== 3 && /^(gabled|hipped|gambrel|pyramidal)$/.test(toitOsm)) style = 0;
      const hBrut = Number.parseFloat(e.tags.height);
      const h = Number.isFinite(hBrut) && hBrut > 0 ? ((style === 0 || style === 3) && hBrut > 4.5 ? Math.max(2.8, hBrut - 1.5) : hBrut)
        : levels > 0 ? levels * 2.9 + 0.4
        : typeBat === "church" ? 11 : typeBat === "chapel" ? 6.5 : typeBat === "hotel" ? (aire > 1500 ? 13 : 9)
        : /hospital|school|public/.test(typeBat) ? 8.5 : typeBat === "grandstand" ? 10
        : /hut|shed|cabin/.test(typeBat) || (typeBat === "garage" && aire < 45) ? 3.2
        : style === 2 ? 6.2 : style === 1 ? 9.5 : 5.6;
      const hBorne = borne(h, 2.8, 28);
      if (!visibleDepuisPiste(x, z, hBorne, style, l, q)) { rejetesCache++; continue; }
      const E = Math.floor((x + OE) / TAILLE_TUILE), n = Math.floor((ON - z) / TAILLE_TUILE), k = `${E}_${n}`; if (!tuiles.has(k)) continue;
      let t = batis.get(k); if (!t) batis.set(k, (t = []));
      t.push(Math.round((x + OE - E * TAILLE_TUILE) * 10), Math.round((z + n * TAILLE_TUILE + TAILLE_TUILE - ON) * 10), Math.round((cap * 180) / Math.PI), Math.round(l * 10), Math.round(q * 10), Math.round(hBorne * 10), style);
      nbBat++;
    }
  }
  return { batis, nbBat, rejetesCache, rejetesDegagement };
}

function invUtm(E: number, N: number, zone: number, lat0: number, lon0 = zone * 6 - 183): [number, number] {
  let lat = lat0, lon = lon0;
  for (let k = 0; k < 10; k++) {
    const [e, n] = utm(lat, lon, zone), [eLa, nLa] = utm(lat + 1e-5, lon, zone), [eLo, nLo] = utm(lat, lon + 1e-5, zone);
    const de = E - e, dn = N - n, d11 = (eLa - e) / 1e-5, d12 = (eLo - e) / 1e-5, d21 = (nLa - n) / 1e-5, d22 = (nLo - n) / 1e-5, det = d11 * d22 - d12 * d21;
    lat += (de * d22 - dn * d12) / det; lon += (dn * d11 - de * d21) / det;
  }
  return [lat, lon];
}

async function majBatiments(mode: "--batiments" | "--overpass", profil: Profil, args: string[]) {
  const fichierOsm = mode === "--batiments" ? args[0] : "", sortie = (mode === "--batiments" ? args[1] : args[0]) ?? profil.sortie;
  if (mode === "--batiments" && !fichierOsm) throw new Error("usage : node outils/carteCircuit.ts --batiments <osm.json> [sortie]");
  const index = JSON.parse(fs.readFileSync(path.join(sortie, "index.json"), "utf8")) as IndexReel;
  const trace = JSON.parse(fs.readFileSync(path.join(sortie, "circuit.json"), "utf8")) as TraceCircuit;
  const donnees = await telechargerCarteReelle(sortie, async (f) => JSON.parse(fs.readFileSync(f, "utf8")));
  const circuit = donnees.reel!.circuit, { e: OE, n: ON } = index.origine;
  let osmJson: { elements: Objet[] };
  if (mode === "--batiments") osmJson = JSON.parse(fs.readFileSync(fichierOsm, "utf8")) as { elements: Objet[] };
  else {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of circuit.points) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    const lat0 = profil.bbox ? profil.bbox[0] : 50.35, [s, o] = invUtm(OE + x0 - 500, ON - (z1 + 500), profil.zone, lat0), [n, e] = invUtm(OE + x1 + 500, ON - (z0 - 500), profil.zone, lat0);
    const q = `[out:json][timeout:45];(way["building"](${s.toFixed(5)},${o.toFixed(5)},${n.toFixed(5)},${e.toFixed(5)});relation["building"](${s.toFixed(5)},${o.toFixed(5)},${n.toFixed(5)},${e.toFixed(5)}););out geom;`;
    const r = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", headers: { "User-Agent": "OpenStreetMap-CircuitTool/1.0", "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ data: q }) });
    if (!r.ok) throw new Error(`Overpass ${r.status}`);
    osmJson = (await r.json()) as { elements: Objet[] };
  }
  const res = extraireBatimentsOsm({
    zone: profil.zone, elements: osmJson.elements, OE, ON, demiCote: (index.cote * TAILLE_TUILE) / 2, circuit, trace,
    tuiles: new Set(index.tuiles), sol: donnees.hauteurNaturelle, codeSol: donnees.reel!.codeSol, touriste: donnees.reel!.touriste,
  });
  let octets = 0;
  for (const k of index.tuiles) {
    const p = path.join(sortie, `${k}.json`), t = JSON.parse(fs.readFileSync(p, "utf8")) as TuileReelle;
    t.bat = res.batis.get(k) ?? [];
    const txt = JSON.stringify(t); fs.writeFileSync(p, txt); octets += txt.length;
  }
  console.log(`${index.tuiles.length} tuiles mises à jour : ${res.nbBat} bâtiments visibles (${res.rejetesCache} masqués, ${res.rejetesDegagement} écartés), ${(octets / 1e3).toFixed(1)} Ko de tuiles`);
}

// ----- Abords des petits circuits : lignes écartées de la piste pour garantir la garde -----
function composerAbords(profil: Profil, points: readonly { x: number; z: number }[], demi: ArrayLike<number>): AbordsCircuit | undefined {
  const a = profil.abords; if (!a) return undefined;
  const bordPiste = (x: number, z: number) => { let m = 60, q = -1; for (let i = 0; i < points.length; i++) { const d = Math.hypot(points[i].x - x, points[i].z - z); if (d < m) { m = d; q = i; } } if (q < 0) return { m: 60, ux: 0, uz: 0 }; const d = m || 1; return { m: m - demi[q], ux: (x - points[q].x) / d, uz: (z - points[q].z) / d }; };
  const ecarter = (l: LigneAbord, garde: number) => {
    const out: number[] = []; for (let i = 0; i + 1 < l.length; i++) { const [x0, z0] = l[i], [x1, z1] = l[i + 1], m = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2)); for (let k = i ? 1 : 0; k <= m; k++) { let x = x0 + ((x1 - x0) * k) / m, z = z0 + ((z1 - z0) * k) / m; for (let e = 0; e < 6; e++) { const b = bordPiste(x, z); if (b.m >= garde) break; x += b.ux * (garde - b.m + 0.05); z += b.uz * (garde - b.m + 0.05); } out.push(Math.round(x * 10), Math.round(z * 10)); } } return out;
  };
  return {
    pneus: a.pneus.map((l) => ecarter(l, 2.2)),
    ...(a.barrieres ? { barrieres: a.barrieres.map((l) => ecarter(l, 2.2)) } : {}),
    annexes: a.annexes.map(([g, la, l]) => [g, la, l.flatMap(([x, z]) => [Math.round(x * 10), Math.round(z * 10)])]),
    boites: a.boites, stands: a.stands, ouvertures: a.ouvertures,
  };
}

/** Reporte les abords et les bois ajoutés d'un profil dans la carte déjà construite, sans extrait ni relief. */
function majAbords(profil: Profil, sortie: string) {
  const lire = <T>(f: string) => JSON.parse(fs.readFileSync(path.join(sortie, f), "utf8")) as T;
  const index = lire<IndexReel>("index.json"), trace = lire<TraceCircuit>("circuit.json"), c = lireTrace(trace), { e: OE, n: ON } = index.origine;
  const abords = composerAbords(profil, c.points, c.demi); if (abords) trace.abords = abords;
  fs.writeFileSync(path.join(sortie, "circuit.json"), JSON.stringify(trace));
  let cases = 0;
  for (const k of index.tuiles) {
    const t = lire<TuileReelle>(`${k}.json`), [e, n] = k.split("_").map(Number), x0 = e * 1000 - OE, z0 = ON - (n + 1) * 1000, v: string[] = [];
    for (const m of t.sol.matchAll(/(\d*)([a-z])/g)) for (let i = 0; i < Number(m[1] || 1); i++) v.push(m[2]);
    let change = false;
    for (const s of profil.surfacesPlus ?? []) for (let q = 0; q < v.length; q++) {
      const x = x0 + (q % 100) * 10 + 5, z = z0 + Math.floor(q / 100) * 10 + 5; let dedans = false;
      for (let i = 0, j = s.pts.length - 1; i < s.pts.length; j = i++) { const [ax, az] = s.pts[i], [bx, bz] = s.pts[j]; if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) dedans = !dedans; }
      const code = String.fromCharCode(97 + s.c); if (dedans && v[q] !== code) { v[q] = code; change = true; cases++; }
    }
    if (!change) continue;
    let txt = ""; for (let q = 1, d = 0; q <= v.length; q++) if (q === v.length || v[q] !== v[d]) { txt += (q - d > 1 ? q - d : "") + v[d]; d = q; }
    t.sol = txt; fs.writeFileSync(path.join(sortie, `${k}.json`), JSON.stringify(t));
  }
  console.log(`${profil.nom} : abords reportés, ${cases} cases de sol changées`);
}

// ----- Arguments CLI -----
const bruts = process.argv.slice(2), flags = bruts.filter((a) => a.startsWith("--")), pos = bruts.filter((a) => !a.startsWith("--"));
const nomProfil = flags.find((a) => a.startsWith("--profil="))?.slice(9) ?? "eifel", telecharger = flags.includes("--telecharger");
const P = PROFILS[nomProfil]; if (!P) throw new Error(`profil inconnu : ${nomProfil} (${Object.keys(PROFILS).join(", ")})`);
if (flags.includes("--abords")) { majAbords(P, pos[0] ?? P.sortie); process.exit(0); }
const modeBat = flags.includes("--batiments") ? "--batiments" : flags.includes("--overpass") ? "--overpass" : "";
if (modeBat) { await majBatiments(modeBat, P, pos); process.exit(0); }
const [cache, sortie = P.sortie] = pos; if (!cache) throw new Error("usage : node outils/carteCircuit.ts [--profil=...] [--telecharger] <cache> [sortie]");
const OE = (P.e0 + P.cote / 2) * 1000, ON = (P.n0 + P.cote / 2) * 1000, PAS = 2, borne = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// ----- Téléchargement sobre (Overpass + IGN WMS-R) -----
async function assurerDonnees() {
  fs.mkdirSync(path.join(cache, "dgm"), { recursive: true });
  const osmPath = path.join(cache, "osm.json");
  if (!fs.existsSync(osmPath)) {
    if (!P.bbox) throw new Error(`osm.json manquant dans ${cache}`);
    const [S, O, N, E] = P.bbox, q = `[out:json][timeout:30];(way["highway"](${S},${O},${N},${E});way["building"](${S},${O},${N},${E});way["landuse"](${S},${O},${N},${E});way["natural"](${S},${O},${N},${E});way["leisure"](${S},${O},${N},${E});way["amenity"](${S},${O},${N},${E});relation["landuse"](${S},${O},${N},${E});relation["natural"](${S},${O},${N},${E}););out body geom;`;
    let ok = false;
    for (let essai = 0; essai < 3 && !ok; essai++) {
      const r = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", headers: { "User-Agent": "B3D-CircuitBuilder/1.0", "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ data: q }) });
      if (r.ok) { fs.writeFileSync(osmPath, await r.text()); ok = true; }
      else { console.warn(`Overpass HTTP ${r.status}, nouvel essai…`); await new Promise((f) => setTimeout(f, 2500 * (essai + 1))); }
    }
    if (!ok) throw new Error("Overpass inaccessible");
    console.log(`osm.json téléchargé (${(fs.statSync(osmPath).size / 1e6).toFixed(2)} Mo)`);
  }
  if (P.dalles) {
    const [e0, e1, n0, n1] = P.dalles;
    for (let e = e0; e <= e1; e++) for (let n = n0; n <= n1; n++) {
      const p = path.join(cache, "dgm", `${e}_${n}.bil`); if (fs.existsSync(p)) continue;
      const url = `https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES&STYLES=&CRS=EPSG:326${P.zone}&BBOX=${e * 1000},${n * 1000},${(e + 1) * 1000},${(n + 1) * 1000}&WIDTH=1000&HEIGHT=1000&FORMAT=image/x-bil;bits=32`;
      let ok = false;
      for (let essai = 0; essai < 3 && !ok; essai++) {
        try {
          const r = await fetch(url, { headers: { "User-Agent": "B3D-CircuitBuilder/1.0" }, signal: AbortSignal.timeout(20000) });
          if (!r.ok) { console.warn(`IGN WMS HTTP ${r.status} pour ${e}_${n}, essai ${essai + 1}`); await new Promise((f) => setTimeout(f, 1500)); continue; }
          const buf = Buffer.from(await r.arrayBuffer());
          if (buf.length !== 1000 * 1000 * 4) { console.warn(`dalle BIL invalide (${buf.length}) pour ${e}_${n}`); continue; }
          fs.writeFileSync(p, buf); ok = true;
        } catch (err) { console.warn(`IGN WMS timeout/erreur ${e}_${n}, essai ${essai + 1}:`, (err as Error).message); await new Promise((f) => setTimeout(f, 1500)); }
      }
      if (!ok) throw new Error(`dalle IGN indisponible : ${e}_${n}`);
    }
    console.log(`dalles IGN prêtes (${(e1 - e0 + 1) * (n1 - n0 + 1)})`);
  }
}
if (telecharger) await assurerDonnees();

// ----- Relief : lecture bilinéaire des dalles de 1 m (GeoTIFF .tif ou BIL .bil) -----
const dalles = new Map<number, Float32Array>();
for (const f of fs.readdirSync(path.join(cache, "dgm"))) {
  const full = path.join(cache, "dgm", f); let d: Dalle;
  if (f.endsWith(".tif")) d = lireDalle(full);
  else if (f.endsWith(".bil")) { const [e, n] = path.basename(f, ".bil").split("_").map(Number); d = lireBil(full, e * 1000, (n + 1) * 1000); }
  else continue;
  dalles.set(Math.round(d.e / 1000) * 10000 + Math.round(d.n / 1000) - 1, d.h);
}
const px = (i: number, j: number) => { const d = dalles.get(Math.floor(i / 1000) * 10000 + Math.floor(j / 1000)), v = d ? d[(999 - (j % 1000)) * 1000 + (i % 1000)] : NaN; return v > -1000 ? v : NaN; };
const sol = (x: number, z: number) => { const e = OE + x - 0.5, n = ON - z - 0.5, i = Math.floor(e), j = Math.floor(n), a = e - i, b = n - j; return (px(i, j) * (1 - a) + px(i + 1, j) * a) * (1 - b) + (px(i, j + 1) * (1 - a) + px(i + 1, j + 1) * a) * b; };

// ----- Tracé : assemblage, rééchantillonnage et lissage -----
const osm = (JSON.parse(fs.readFileSync(path.join(cache, "osm.json"), "utf8")) as { elements: Objet[] }).elements, voies = new Map(osm.filter((e) => e.type === "way").map((e) => [e.id, e]));
const enXZ = (g: (Pt | null)[]): [number, number][] => g.flatMap((p) => { if (!p) return []; const [e, n] = utm(p.lat, p.lon, P.zone); return [[e - OE, ON - n] as [number, number]]; });
const brut = P.assembler(osm, voies, enXZ);
const cumul = [0]; brut.forEach((p, i) => { const q = brut[(i + 1) % brut.length]; cumul.push(cumul[i] + Math.hypot(q.x - p.x, q.z - p.z)); });
const gauss = (v: ArrayLike<number>, sigma: number): number[] => { const k = Math.ceil((sigma * 3) / PAS), w = Array.from({ length: 2 * k + 1 }, (_, i) => Math.exp(-(((i - k) * PAS) ** 2) / (2 * sigma * sigma))), S = w.reduce((a, b) => a + b), n = v.length; return Array.from({ length: n }, (_, i) => { let s = 0; for (let j = 0; j <= 2 * k; j++) s += w[j] * v[(i + j - k + n) % n]; return s / S; }); };
/** Lissage sans rétrécissement des courbes (la seconde passe rend ce que la première a mangé). */
const fin = (v: ArrayLike<number>, s: number) => { const a = gauss(v, s), b = gauss(a, s); return a.map((q, i) => 2 * q - b[i]); };
const couper = (pts: { x: number; z: number }[], c: number[], N: number) => { const L = c[c.length - 1], l: [number, number, number][] = []; for (let k = 0, i = 0; k < N; k++) { const s = (k * L) / N; while (c[i + 1] < s) i++; const a = pts[i], b = pts[(i + 1) % pts.length], t = (s - c[i]) / (c[i + 1] - c[i]); l.push([a.x + t * (b.x - a.x), a.z + t * (b.z - a.z), i]); } return l; };
const N = Math.round(cumul[brut.length] / PAS), r0 = couper(brut, cumul, N), lx = fin(r0.map((p) => p[0]), P.sigma), lz = fin(r0.map((p) => p[1]), P.sigma);
const lisse0 = lx.map((x, i) => ({ x, z: lz[i] })), c2 = [0]; lisse0.forEach((p, i) => { const q = lisse0[(i + 1) % N]; c2.push(c2[i] + Math.hypot(q.x - p.x, q.z - p.z)); });
const r1 = couper(lisse0, c2, N), X = r1.map((p) => p[0]), Z = r1.map((p) => p[1]), pas = c2[N] / N, iDe = (s: number) => ((Math.round(s / pas) % N) + N) % N;
const T = X.map((_, i) => { const a = (i + N - 1) % N, b = (i + 1) % N, l = Math.hypot(X[b] - X[a], Z[b] - Z[a]); return [(X[b] - X[a]) / l, (Z[b] - Z[a]) / l]; });
const courbure = X.map((_, i) => { const a = (i + N - 3) % N, b = (i + 3) % N; return (T[a][0] * T[b][1] - T[a][1] * T[b][0]) / (6 * pas); });
const demi = gauss(r0.map((p, i) => (P.demi ? P.demi(courbure[i], brut[p[2]].l) : brut[p[2]].l / 2)), 12);
const cuv = P.cuvettes.map((c) => ({ ...c, i0: iDe(c.s0), i1: iDe(c.s1), pente: [] as number[] })), dansCuv = (i: number) => cuv.find((c) => i >= c.i0 && i <= c.i1);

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
const tuiles = new Set<string>(); for (let i = 0; i < N; i += 20) for (let a = -P.marge; a <= P.marge; a += 200) for (let b = -P.marge; b <= P.marge; b += 200) if (Math.hypot(a, b) <= P.marge) tuiles.add(`${Math.floor((X[i] + a + OE) / 1000)}_${Math.floor((ON - Z[i] - b) / 1000)}`);
const NC = P.cote * 100, raster = new Uint8Array(NC * NC).fill(codes.pre), D = (P.cote * 1000) / 2;
const remplir = (anneaux: [number, number][][], code: number) => { let z0 = Infinity, z1 = -Infinity; for (const a of anneaux) for (const p of a) { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } for (let j = Math.max(0, Math.floor((z0 + D) / 10)); j <= Math.min(NC - 1, Math.floor((z1 + D) / 10)); j++) { const z = j * 10 + 5 - D, xs: number[] = []; for (const a of anneaux) for (let i = 0, k = a.length - 1; i < a.length; k = i++) if (a[i][1] > z !== a[k][1] > z) xs.push(((a[k][0] - a[i][0]) * (z - a[i][1])) / (a[k][1] - a[i][1]) + a[i][0]); xs.sort((p, q) => p - q); for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] + D) / 10 - 0.5)); i <= Math.min(NC - 1, Math.floor((xs[k + 1] + D) / 10 - 0.5)); i++) raster[j * NC + i] = code; } };
const CODE = (t: Record<string, string>) => (t.landuse === "forest" || t.natural === "wood" ? codes.bois : t.natural === "scrub" ? codes.haie : t.landuse === "farmland" ? codes.champ : t.landuse === "residential" || t.landuse === "commercial" || t.landuse === "industrial" ? codes.dense : -1);
const surfaces = osm.flatMap((e) => { const c = CODE(e.tags); if (c < 0 || e.type === "node") return []; if (e.type === "way") return [{ c, a: [enXZ(e.geometry!)] }]; const brins = e.members!.map((m) => enXZ(m.geometry)).filter((b) => b.length > 1), a: [number, number][][] = []; while (brins.length) { const b = brins.pop()!; for (let k = 0; k < brins.length; k++) { const q = b.at(-1)!, r = brins[k], mm = (u: [number, number], v: [number, number]) => Math.hypot(u[0] - v[0], u[1] - v[1]) < 0.5; if (mm(q, r[0])) b.push(...brins.splice(k, 1)[0].slice(1)); else if (mm(q, r.at(-1)!)) b.push(...brins.splice(k, 1)[0].reverse().slice(1)); else continue; k = -1; } a.push(b); } return [{ c, a }]; });
for (const c of [codes.dense, codes.champ, codes.haie, codes.bois]) for (const s of surfaces) if (s.c === c) remplir(s.a, c);
for (const e of osm) if (e.type === "way" && (e.tags.landuse === "meadow" || e.tags.landuse === "grass" || e.tags.natural === "grassland")) remplir([enXZ(e.geometry!)], codes.pre);
for (const s of P.surfacesPlus ?? []) remplir([s.pts], s.c);

const grille = new Map<number, number[]>(), cle = (x: number, z: number) => Math.floor((x + D) / 50) * 1000 + Math.floor((z + D) / 50); X.forEach((x, i) => { const k = cle(x, Z[i]), l = grille.get(k); if (l) l.push(i); else grille.set(k, [i]); });
/** Point de la piste le plus proche, à moins de `R` mètres. */
const pres = (x: number, z: number, R: number) => { let m = R, i = -1; const q = Math.ceil(R / 50); for (let a = -q; a <= q; a++) for (let b = -q; b <= q; b++) for (const k of grille.get(cle(x + a * 50, z + b * 50)) ?? []) { const d = Math.hypot(X[k] - x, Z[k] - z); if (d < m) { m = d; i = k; } } return { d: m, i }; };
const batis = new Map<string, number[]>(); let nbBat = 0;
for (const e of osm) if (P.id !== "eifel" && e.type === "way" && e.tags.building && e.tags.building !== "roof") {
  const p = enXZ(e.geometry!); if (p.length < 4) continue; let cap = 0, long = 0; for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (l > long) { long = l; cap = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]); } }
  const c = Math.cos(cap), s = Math.sin(cap), u = p.map(([x, z]) => x * c + z * s), v = p.map(([x, z]) => -x * s + z * c), u0 = Math.min(...u), u1 = Math.max(...u), v0 = Math.min(...v), v1 = Math.max(...v), l = u1 - u0, q = v1 - v0; if (l * q < 45 || l > 120) continue;
  const um = (u0 + u1) / 2, vm = (v0 + v1) / 2, x = um * c - vm * s, z = um * s + vm * c, g = pres(x, z, 420); if (g.i < 0 || g.d < demi[g.i] + 7 + Math.hypot(l, q) / 2) continue;
  const grand = l * q > 420, etages = Number(e.tags["building:levels"]) || 0, style = grand || /industrial|warehouse|farm|barn|garage|hangar/.test(e.tags.building) ? 2 : etages > 3 ? 1 : 0, h = Number.parseFloat(e.tags.height) || (etages ? etages * 2.8 + 0.4 : style === 2 ? 6.5 : 5.6);
  const E = Math.floor((x + OE) / 1000), n = Math.floor((ON - z) / 1000), k = `${E}_${n}`; if (!tuiles.has(k)) continue; let t = batis.get(k); if (!t) batis.set(k, (t = [])); t.push(Math.round((x + OE - E * 1000) * 10), Math.round((z + n * 1000 + 1000 - ON) * 10), Math.round((cap * 180) / Math.PI), Math.round(l * 10), Math.round(q * 10), Math.round(borne(h, 3, 20) * 10), style); nbBat++;
}
const ponts: TraceCircuit["ponts"] = [];
for (const e of osm) if (e.type === "way" && e.tags.bridge && e.tags.highway && e.tags.highway !== "raceway") { const p = enXZ(e.geometry!); for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), m = Math.max(1, Math.round(l)); let fait = false; for (let k = 0; k <= m && !fait; k++) { const x = p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * k) / m, z = p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * k) / m, g = pres(x, z, 1.2); if (g.i >= 0 && !pont[g.i]) { ponts.push([+X[g.i].toFixed(1), +Z[g.i].toFixed(1), +Math.atan2(p[i][0] - p[i - 1][0], -(p[i][1] - p[i - 1][1])).toFixed(3), Math.round(demi[g.i] * 2 + 16), /path|foot|track/.test(e.tags.highway) ? 3 : 8, +(ys[g.i] + 6.2).toFixed(1)]); fait = true; } } if (fait) break; } }

const abords = composerAbords(P, X.map((x, i) => ({ x, z: Z[i] })), demi);

// ----- Écriture -----
const ecarts = (v: number[]) => v.map((q, i) => (i ? q - v[i - 1] : q)), mm = [X, Z, ys].map((v) => v.map((q) => Math.round(q * 1000))), dd = mm.map((v) => v.map((q, i) => (i === 0 ? q : i === 1 ? q - v[0] : q - 2 * v[i - 1] + v[i - 2])));
const trace: TraceCircuit = {
  v: 1, pts: Array.from({ length: N * 3 }, (_, k) => dd[k % 3][Math.floor(k / 3)]), devers: ecarts(ds.map((d) => Math.round(d * 1000))), demi: ecarts(demi.map((d) => Math.round(d * 100))),
  cuvettes: cuv.map(({ i0, i1, cote, d0, d1, pente }) => ({ i0, i1, cote, d0, d1, pente })), portions: P.portions.map(([s, nom, v]) => [iDe(s), nom, v]), ligne: iDe(P.ligne), secteurs: P.secteurs.map(iDe),
  aires: P.aires.map(({ genre, s, cote, nom }) => ({ genre, i: iDe(s), cote, nom })), ponts, ...(abords ? { abords } : {}),
};
// Boucle de l'Eifel : les emprises visibles depuis la piste, au plus juste (voir extraireBatimentsOsm).
if (P.id === "eifel") {
  const circuit = lireTrace(trace), codeSol = (x: number, z: number) => { const i = Math.floor((x + D) / 10), j = Math.floor((z + D) / 10); return i < 0 || j < 0 || i >= NC || j >= NC ? codes.bois : raster[j * NC + i]; };
  const res = extraireBatimentsOsm({ zone: P.zone, elements: osm, OE, ON, demiCote: D, circuit, trace, tuiles, sol, codeSol, touriste: new AireTouriste(circuit) });
  for (const [k, t] of res.batis) batis.set(k, t); nbBat = res.nbBat;
}
/** Relief adouci sur 10 m : les talus nets sont repris par les accotements de la piste. */
const doux = (x: number, z: number) => { let s = 0, n = 0; for (let a = -4; a <= 4; a += 4) for (let b = -4; b <= 4; b += 4) { const y = sol(x + a, z + b); if (y === y) { s += y; n++; } } return n ? s / n : NaN; };
fs.rmSync(sortie, { recursive: true, force: true }); fs.mkdirSync(sortie, { recursive: true }); let octets = 0; const ecrire = (nom: string, o: unknown) => { const t = JSON.stringify(o); octets += t.length; fs.writeFileSync(path.join(sortie, nom), t); };
for (const k of [...tuiles].sort()) {
  const [e, n] = k.split("_").map(Number), x0 = e * 1000 - OE, z0 = ON - (n + 1) * 1000, h: number[] = []; for (let j = 0; j <= 50; j++) for (let i = 0; i <= 50; i++) h.push(Math.round(doux(x0 + i * 20, z0 + j * 20) * 20)); if (h.some(Number.isNaN)) throw new Error(`relief incomplet dans ${k}`);
  let s = ""; const j0 = Math.round((z0 + D) / 10), i0 = Math.round((x0 + D) / 10); for (let q = 0, d = 0; q <= 10000; q++) { const v = (p: number) => raster[(j0 + Math.floor(p / 100)) * NC + i0 + (p % 100)]; if (q === 10000 || v(q) !== v(d)) { s += (q - d > 1 ? q - d : "") + String.fromCharCode(97 + v(d)); d = q; } }
  ecrire(`${k}.json`, { v: 1, h: ecarts(h), sol: s, bat: batis.get(k) ?? [] } satisfies TuileReelle);
}
const PL = 250, nl = (P.cote * 1000) / PL + 1, loin: number[] = []; for (let j = 0; j < nl; j++) for (let i = 0; i < nl; i++) loin.push(Math.round(doux(borne(i * PL - D, 6 - D, D - 6), borne(j * PL - D, 6 - D, D - 6)))); if (loin.some(Number.isNaN)) throw new Error("relief lointain incomplet");
ecrire("circuit.json", trace);
ecrire("index.json", { v: 1, id: P.id, nom: P.nom, origine: { e: OE, n: ON }, cote: P.cote, tuiles: [...tuiles].sort(), sources: P.sources, loin: { pas: PL, h: loin } } satisfies IndexReel);
const pentes = ys.map((y, i) => (ys[(i + 10) % N] - y) / (10 * pas)), aire = X.reduce((s, x, i) => { const j = (i + 1) % N; return s + x * Z[j] - Z[i] * X[j]; }, 0) / 2;
console.log(`${P.nom} : ${(N * pas / 1000).toFixed(3)} km, ${N} points, ${aire > 0 ? "horaire" : "ANTIHORAIRE"}, largeur ${(2 * Math.min(...demi)).toFixed(1)}–${(2 * Math.max(...demi)).toFixed(1)} m, altitude ${Math.min(...ys).toFixed(0)}–${Math.max(...ys).toFixed(0)} m, pentes ${(Math.min(...pentes) * 100).toFixed(1)}–${(Math.max(...pentes) * 100).toFixed(1)} %, dévers ${(Math.min(...ds) * 100).toFixed(1)}–${(Math.max(...ds) * 100).toFixed(1)} %, écart ${(rms * 100).toFixed(1)} cm${cuv.length ? ` ; cuvettes ${cuv.map((c) => Math.max(...c.pente) / 10 + " %").join(", ")}` : ""}`);
console.log(`${tuiles.size} tuiles, ${nbBat} bâtiments, ${ponts.length} passerelles, ${(octets / 1e6).toFixed(2)} Mo`);
