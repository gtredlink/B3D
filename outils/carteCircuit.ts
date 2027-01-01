// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Construit une carte de circuit réel : tracé et abords OpenStreetMap, relief laser public au pas de 1 m.
 *   node outils/extraitOsm.ts <extrait régional.osm.pbf> <sud,ouest,nord,est> <cache>/osm.json
 *   node outils/carteCircuit.ts [--profil=eifel|vermandois|tardenois|vesle|rouvraie|genevriers] [--telecharger] <cache> [dossier de sortie]
 *   node outils/carteCircuit.ts --batiments [--profil=...] <osm.json> [dossier de sortie]   (bâtiments seuls)
 *   node outils/carteCircuit.ts --overpass [--profil=...] [dossier de sortie]
 *   node outils/carteCircuit.ts --abords --profil=... [dossier]   (ligne, secteurs, bacs, pneus, enrobés, bâtiments et bois du profil, seuls)
 * `<cache>/dgm/` : dalles de relief de 1 km (GeoTIFF `.tif` pour l'Eifel, float32 brut `.bil` IGN WMS-R pour l'Aisne).
 */
import fs from "node:fs";
import path from "node:path";
import { lireBil, lireDalle, utm, type Dalle } from "./reliefTiff.ts";
import { lireTrace, reculRails, type PointsCircuit } from "../src/carte/circuit.ts";
import { telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { AireTouriste } from "../src/carte/touriste.ts";
import { codes, TAILLE_TUILE, type AbordsCircuit, type GenreSol, type IndexReel, type TraceCircuit, type TuileReelle } from "../src/carte/tuileReelle.ts";

type Pt = { lat: number; lon: number };
type Objet = { type: string; id: number; tags: Record<string, string>; nodes?: number[]; geometry?: (Pt | null)[]; members?: { ref: number; role: string; geometry: (Pt | null)[] }[] };
type Brut = { x: number; z: number; l: number; pont: boolean };
type LigneAbord = [number, number][];
type AnnexeDef = [GenreSol, number, LigneAbord];
type NappeDef = [GenreSol, LigneAbord];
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
  /** Voies d'accès des secours, relevées dans OpenStreetMap : de la piste vers l'extérieur. */
  acces?: LigneAbord[];
  /** Bâtiments remarquables, puis murs d'enceinte (une courtine par côté, hauteur en mètres). */
  monuments?: NonNullable<TraceCircuit["monuments"]>; remparts?: { h: number; pts: LigneAbord };
  /** Virages où le public se masse : abscisse (m), nombre de personnes. */
  publics?: [number, number][];
  /** Circuit d'autrefois : champs tout autour, ni grand hangar ni passerelle d'aujourd'hui, dévers de route de campagne. */
  ancien?: boolean;
  surfacesPlus?: { c: number; pts: [number, number][] }[];
  abords?: {
    pneus: LigneAbord[]; barrieres: LigneAbord[]; rails: LigneAbord[]; clotures: LigneAbord[]; haies: LigneAbord[];
    annexes: AnnexeDef[]; nappes: NappeDef[]; entree: LigneAbord; sortie: LigneAbord; vert?: boolean; paille?: boolean; boites: BoiteDef[];
    /** Protections qui suivent la piste : début et fin (m), distance au bord (m, négatif à gauche). */
    lelong?: [number, number, number][];
    stands: [number, number, number];
    services?: AbordsCircuit["services"];
  };
}

const lisse = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const enBrut = (pts: [number, number][], l = 9, pont = false): Brut[] => pts.map(([x, z]) => ({ x, z, l, pont }));
/** Coins coupés trois fois de suite : des courbes continues entre les points relevés (est, nord), sans mordre sur les longues lignes droites. */
function arrondir(p: readonly [number, number][]): [number, number][] {
  let l = p.flatMap(([e, n], i): [number, number][] => { const [f, m] = p[(i + 1) % p.length], L = Math.hypot(f - e, m - n), u = (d: number): [number, number] => [e + ((f - e) * d) / L, n + ((m - n) * d) / L]; return L > 130 ? [[e, n], u(45), u(L - 45)] : [[e, n]]; });
  for (let k = 0; k < 3; k++) l = l.flatMap((q, i): [number, number][] => { const r = l[(i + 1) % l.length]; return [[q[0] * 0.75 + r[0] * 0.25, q[1] * 0.75 + r[1] * 0.25], [q[0] * 0.25 + r[0] * 0.75, q[1] * 0.25 + r[1] * 0.75]]; });
  return l;
}
/** Courbe qui passe par tous les points relevés (Catmull-Rom centripète, un point tous les 3 m environ) : des virages ronds sans rogner la corde. */
function passerPar(p: readonly [number, number][]): [number, number][] {
  const n = p.length;
  return p.flatMap((b, i): [number, number][] => {
    const a = p[(i + n - 1) % n], c = p[(i + 1) % n], d = p[(i + 2) % n], t = (u: number[], v: number[]) => Math.sqrt(Math.hypot(v[0] - u[0], v[1] - u[1])) || 1e-3;
    const t1 = t(a, b), t2 = t1 + t(b, c), t3 = t2 + t(c, d), m = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 3));
    const entre = (u: readonly number[], v: readonly number[], q0: number, q1: number, q: number) => [u[0] + ((v[0] - u[0]) * (q - q0)) / (q1 - q0), u[1] + ((v[1] - u[1]) * (q - q0)) / (q1 - q0)];
    return Array.from({ length: m }, (_, k): [number, number] => {
      const q = t1 + ((t2 - t1) * k) / m, x = entre(a, b, 0, t1, q), y = entre(b, c, t1, t2, q), z = entre(c, d, t2, t3, q), [u, v] = entre(entre(x, y, 0, t2, q), entre(y, z, t1, t3, q), t1, t2, q);
      return [u, v];
    });
  });
}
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
    aires: [], // la pompe et l'atelier sont au parking (`touriste.ts`)
    // Chemins de service qui rejoignent réellement la piste (OpenStreetMap), prolongés jusque derrière la glissière.
    acces: [
      [[-625.7, 2736.0], [-622.7, 2732.0], [-619.7, 2728.0], [-616.7, 2724.0], [-613.7, 2720.1], [-610.7, 2716.1], [-607.1, 2712.9], [-603.3, 2711.0], [-598.8, 2710.4], [-595.0, 2710.4]],
      [[-2378.2, 2131.1], [-2373.6, 2132.7], [-2369.4, 2133.4], [-2365.0, 2134.2], [-2360.3, 2135.1], [-2356.3, 2135.8]],
      [[-2482.9, 1316.1], [-2480.5, 1320.4], [-2478.4, 1324.7], [-2476.5, 1329.1], [-2474.4, 1333.2], [-2472.1, 1337.2], [-2469.9, 1341.3], [-2467.8, 1345.8], [-2466.6, 1348.6]],
      [[-2749.7, 650.9], [-2745.1, 652.5], [-2740.5, 654.2], [-2736.0, 655.9], [-2731.9, 657.9], [-2728.0, 660.8], [-2724.2, 663.9], [-2720.4, 667.1], [-2716.5, 670.2], [-2712.7, 673.4], [-2708.8, 676.6], [-2705.0, 679.8], [-2702.6, 681.7]],
      [[-2220.8, -109.1], [-2224.9, -106.8], [-2228.9, -104.3], [-2232.9, -101.7], [-2236.9, -99.1], [-2241.1, -96.4], [-2242.0, -95.9]],
      [[-1774.6, -800.1], [-1779.3, -799.9], [-1784.1, -799.6], [-1789.0, -799.4], [-1794.0, -799.1], [-1797.0, -799.0]],
      [[-724.8, -1635.9], [-722.0, -1631.9], [-719.3, -1627.9], [-716.6, -1623.9], [-713.8, -1620.1], [-711.0, -1616.6]],
      [[42.2, -1673.9], [39.9, -1678.2], [37.8, -1682.6], [37.2, -1687.1], [36.5, -1691.9], [35.8, -1696.8], [35.1, -1701.8], [34.4, -1706.7], [33.6, -1711.7], [32.9, -1716.6], [32.6, -1718.6]],
      [[865.8, -1206.8], [863.4, -1210.9], [860.0, -1213.9], [856.5, -1216.9], [852.8, -1219.7], [849.1, -1222.5], [845.2, -1225.5]],
      [[2377.9, -1375.6], [2377.5, -1370.7], [2377.1, -1365.7], [2376.7, -1360.8], [2376.4, -1355.8], [2376.0, -1350.9], [2375.9, -1348.9]],
      [[3096.6, -533.8], [3101.0, -536.1], [3105.3, -538.3], [3109.7, -540.6], [3114.0, -542.9], [3118.4, -545.1], [3122.8, -547.4], [3127.3, -549.7], [3131.7, -552.0], [3136.2, -554.3], [3140.6, -556.6], [3145.0, -558.9]],
      [[2599.9, 98.2], [2604.4, 100.1], [2608.8, 102.1], [2613.3, 104.0], [2617.7, 106.0], [2622.2, 108.0]],
      [[1634.5, 537.6], [1636.0, 542.3], [1637.9, 546.8], [1640.1, 551.2], [1642.3, 555.6], [1644.5, 560.1], [1646.8, 564.6], [1648.1, 567.2]],
      [[1529.7, 1204.0], [1528.9, 1199.4], [1527.7, 1194.9], [1525.7, 1190.5]],
    ],
    // Emprises relevées dans OpenStreetMap : ruine du château sur sa colline, tribune, bâtiment des stands, vigie, hangars du départ.
    monuments: [
      ["donjon", -607, 1826, 65, 9.5, 9.5, 20], ["tourelle", -613, 1791, 45, 6.3, 6, 11], ["tourelle", -615, 1837, 45, 6.3, 6, 9], ["tourelle", -579, 1807, 45, 4, 4, 10], ["tourelle", -566, 1849, 28, 4, 4, 8], ["tourelle", -649, 1792, 81, 4, 4, 7],
      ["tribune", -1186, 3225, 137, 300, 23, 14], ["stands", -1194, 3138, 136, 300, 30, 10], ["vigie", -1072, 3020, 136, 16, 14, 28], ["hangar", -833, 2897, 136, 64, 28, 9], ["hangar", -810, 2935, 136, 84, 52, 11],
    ],
    publics: [[2000, 5], [7750, 5], [12120, 7], [14960, 5], [16900, 5]],
    remparts: { h: 5, pts: [[-634, 1782], [-613, 1791], [-579, 1807], [-555, 1820], [-568, 1849], [-591, 1839], [-616, 1836], [-650, 1809], [-649, 1791], [-634, 1782]] },
  },
  // Circuit du Vermandois (tracé de 2 400 m, celui des journées de roulage : tout droit au Pif Paf, sans la partie sinueuse ; sens horaire)
  vermandois: {
    id: "vermandois", nom: "Circuit du Vermandois", sortie: "public/cartes/vermandois", zone: 31, e0: 513, n0: 5509, cote: 4, marge: 800, sigma: 5,
    sources: SOURCES_IGN,
    bbox: [49.736, 3.184, 49.764, 3.228], dalles: [513, 516, 5509, 5512],
    assembler: (_osm, voies, enXZ) => {
      const wM = voies.get(157894444)!, wL = voies.get(454727244)!;
      const i0 = wM.nodes!.indexOf(wL.nodes![0]), i1 = wM.nodes!.indexOf(wL.nodes!.at(-1)!); if (i0 < 0 || i1 < i0) throw new Error(`raccords introuvables ${i0} ${i1}`);
      const geo = [...wM.geometry!.slice(0, i0), ...wL.geometry!.slice(0, -1), ...wM.geometry!.slice(i1, -1)];
      return enBrut(enXZ(geo), 9);
    },
    demi: (k) => 4.5 + 0.5 * lisse(0.006, 0.02, Math.abs(k)),
    portions: [[0, "Virage de la Plaine", 110], [290, "Chicane de l'Est", 85], [470, "Virage des Stands", 95], [640, "Épingle du Sud", 60], [835, "Montée du Bois", 130], [1160, "Crochet Intérieur", 70], [1480, "Descente du Hangar", 125], [1860, "Grande Épingle Ouest", 65], [2110, "Ligne de l'Aérodrome", 190]],
    ligne: 612, secteurs: [1480, 2330], cuvettes: [], aires: [],
    // Ligne juste après la sortie des stands, comme sur le plan public du site. Colline boisée centrale visible sur BD ORTHO (absente d'OSM)
    surfacesPlus: [{ c: codes.bois, pts: [[-77.5, 12.5], [-50, 20], [-15, 55], [-2.5, 80], [-5, 130], [-32.5, 205], [-55, 255], [-70, 310], [-100, 345], [-170, 390], [-240, 415], [-295, 380], [-360, 370], [-285, 275], [-230, 195], [-140, 90]] },
      // Bandes d'arbres et de broussailles derrière les clôtures du nord-ouest et de l'est
      { c: codes.haie, pts: [[-575, 190], [-540, 150], [-330, -110], [-160, -310], [-132, -302], [-335, -70], [-487, 105], [-562, 195]] },
      { c: codes.haie, pts: [[172, -20], [190, -12], [235, 60], [247, 180], [262, 175], [250, 90], [222, 30], [190, -30]] }],
    abords: {
      // Relevé sur la BD ORTHO à 20 cm et sur le plan public du site (drapeau à damier, bacs, éléments de sécurité).
      // Aucune glissière au bord de la piste : la clôture la plus proche est à huit mètres, derrière l'herbe.
      entree: [[210, 114], [211.5, 124], [209, 132], [200, 137.5], [185, 144.5], [174.5, 150.5], [169.5, 158], [169, 168], [170, 180], [176, 189.5], [186, 196], [205, 199]],
      sortie: [[206, 203.5], [190, 203.5], [180, 202], [170, 196], [163, 188.5], [156, 181], [148, 173.5], [142, 168.5], [133, 165]],
      annexes: [
        // Voie d'accélération, le long de la piste
        ["asphalte", 4.5, [[143, 168.5], [125, 168.8], [100, 169.2], [87, 169.8]]],
        // Raccords des tracés courts
        ["asphalte", 8, [[-331, -14], [-322, -3], [-308, 4], [-290, 5.5], [-268, 3], [-240, -8], [-228, -14]]],
        ["asphalte", 8, [[-90, -30], [-110, -8], [-130, 15], [-150, 37], [-175, 53], [-215, 75], [-232, 86]]],
        // Ancienne piste qui traverse le circuit
        ["asphalte", 9, [[-74, -2], [-40, -40], [-2, -75]]],
        ["beton", 6, [[-7, -92], [9, -111]]],
        ["asphalte", 20, [[25, -117], [115, -215], [205, -316]]],
        ["beton", 16, [[-102, 28], [-79, 2]]],
        ["beton", 5, [[-372, 350], [-355, 330], [-240, 200], [-130, 70], [-106, 36]]],
        // Voies du paddock
        ["asphalte", 6, [[170, 232], [180, 243], [212, 245], [232, 247]]],
        ["asphalte", 7, [[232, 284], [241, 303], [270, 305], [330, 301]]],
      ],
      nappes: [
        // Bacs à gravier
        ["gravier", [[-97.4, -280.9], [-89.9, -280.9], [-88.4, -277.1], [-85.6, -272.6], [-80.4, -267.4], [-79.6, -264.9], [-77.9, -262.9], [-75.4, -254.6], [-75.6, -245.6], [-77.4, -240.6], [-83.6, -227.4], [-93.6, -216.6], [-102.1, -211.4], [-113.9, -207.4], [-123.1, -205.6], [-127.4, -205.9], [-130.4, -206.4], [-138.1, -210.9], [-145.6, -213.9], [-159.4, -215.4], [-159.6, -217.6], [-156.4, -222.6], [-118.1, -265.1], [-116.9, -268.1], [-107.6, -276.4], [-106.4, -278.4], [-104.1, -278.4]]],
        ["gravier", [[-182.6, -155.4], [-179.9, -155.4], [-173.4, -152.6], [-171.9, -149.9], [-167.4, -147.6], [-164.4, -143.4], [-160.9, -141.4], [-159.4, -139.4], [-176.9, -136.1], [-180.9, -134.4], [-184.6, -131.4], [-192.9, -123.9], [-196.1, -123.6], [-196.6, -126.1], [-199.4, -126.4], [-200.4, -129.4], [-204.6, -131.6], [-204.9, -136.1], [-201.6, -142.1], [-198.1, -145.9], [-187.1, -153.4]]],
        ["gravier", [[-104.4, -90.6], [-91.6, -83.9], [-59.4, -59.9], [-59.6, -55.1], [-62.6, -54.1], [-67.9, -51.4], [-73.9, -51.1], [-76.1, -49.9], [-82.9, -43.1], [-85.9, -42.6], [-94.9, -50.6], [-102.1, -60.6], [-116.1, -83.1], [-115.4, -85.9], [-110.4, -86.1], [-108.4, -88.9], [-105.9, -89.1]]],
        ["gravier", [[-18.1, -42.6], [-15.1, -42.6], [-5.9, -36.6], [4.1, -28.1], [16.4, -19.6], [30.9, -1.6], [35.1, 5.6], [39.4, 16.4], [39.9, 28.1], [38.9, 32.9], [36.6, 32.6], [36.1, 30.4], [31.9, 23.4], [28.1, 19.1], [11.4, 5.9], [-28.4, -28.6], [-29.4, -32.4], [-24.6, -36.1], [-21.9, -40.1]]],
        ["gravier", [[140.1, 27.6], [142.6, 27.6], [149.9, 37.6], [152.1, 43.4], [161.9, 59.6], [168.1, 74.6], [176.1, 89.4], [176.1, 91.9], [174.1, 93.6], [173.6, 96.6], [171.1, 98.9], [169.9, 102.1], [163.1, 103.1], [161.6, 101.6], [131.4, 63.1], [116.6, 41.9], [116.6, 39.6], [122.1, 38.1]]],
        ["gravier", [[217.6, 136.6], [219.9, 136.6], [220.4, 145.4], [222.6, 155.1], [221.6, 162.1], [218.9, 166.1], [214.4, 170.1], [204.6, 173.1], [201.4, 172.9], [197.9, 171.4], [195.1, 168.1], [190.6, 158.4], [190.1, 153.1], [197.4, 147.9], [202.1, 145.9]]],
        ["gravier", [[48.6, 167.1], [57.1, 167.9], [59.1, 174.4], [55.6, 186.6], [47.9, 202.4], [45.9, 204.6], [43.1, 204.6], [41.6, 201.9], [39.9, 190.4], [39.9, 182.4], [41.4, 174.6]]],
        ["gravier", [[-347.6, 287.4], [-347.4, 294.9], [-361.9, 329.9], [-365.6, 336.1], [-376.6, 347.4], [-384.4, 349.6], [-404.9, 350.6], [-409.1, 349.9], [-413.9, 347.6], [-419.9, 347.4], [-420.6, 343.1], [-423.1, 340.6], [-434.1, 327.4], [-433.1, 320.4], [-431.6, 318.9], [-432.1, 313.9], [-421.1, 315.1], [-403.6, 315.6], [-382.6, 311.6], [-372.4, 307.1], [-359.9, 299.6]]],
        // Ancienne piste d'aviation, sa suite en enrobé et les abords du sud-ouest
        ["beton", [[-560, 206], [-166, -240], [-159, -230], [-549, 217]]],
        ["asphalte", [[-166, -240], [-154, -227], [-120, -265], [-105, -280], [-80, -283], [-60, -310], [-110, -320]]],
        ["beton", [[-499, 278], [-484, 305], [-415, 365], [-402, 362], [-470, 298]]],
        // Aires de béton des stands
        ["beton", [[158, 178], [168, 181], [170, 226], [170, 248], [180, 268], [165, 292], [150, 330], [131, 330], [147, 281], [150, 255], [156, 235], [157, 190]]],
        ["beton", [[168, 181], [175, 190], [186, 197], [206, 197], [206, 212], [186, 212.5], [176, 218], [170, 226]]],
        ["beton", [[238.0, 205.0], [236.3, 212.4], [231.6, 218.3], [224.8, 221.6], [217.2, 221.6], [210.4, 218.3], [205.7, 212.4], [204.0, 205.0], [205.7, 197.6], [210.4, 191.7], [217.2, 188.4], [224.8, 188.4], [231.6, 191.7], [236.3, 197.6]]],
        ["beton", [[121.5, 246.0], [119.8, 253.6], [114.9, 259.7], [107.9, 263.1], [100.1, 263.1], [93.1, 259.7], [88.2, 253.6], [86.5, 246.0], [88.2, 238.4], [93.1, 232.3], [100.1, 228.9], [107.9, 228.9], [114.9, 232.3], [119.8, 238.4]]],
        ["beton", [[119, 238], [138, 246], [157, 235], [150, 256], [133, 262], [119, 258]]],
        ["beton", [[180, 267], [205, 273], [214, 267], [226, 273], [230, 286], [222, 299], [205, 303], [197, 290], [178, 283], [163, 293]]],
        // Paddock : enrobé et cinq dalles claires
        ["asphalte", [[252, 212], [306, 219], [322, 224], [330, 290], [330, 300], [258, 302], [232, 285], [236, 262], [244, 250], [240, 222]]],
        ["dalle", [[255, 220], [315, 228], [314, 239], [253, 232]]],
        ["dalle", [[253, 236], [322, 245], [321, 256], [252, 247]]],
        ["dalle", [[251, 252], [320, 261], [319, 272], [249, 263]]],
        ["dalle", [[249, 268], [318, 277], [317, 288], [248, 279]]],
        ["dalle", [[247, 284], [316, 293], [316, 299], [246, 290]]],
      ],
      pneus: [
        // Mur des stands, puis protections derrière les bacs
        [[188, 141.5], [178, 146], [169, 151.5], [165.2, 157], [165.2, 165], [165, 173], [160, 175.5], [154, 175], [146.5, 170]],
        [[45, 167], [40.5, 173], [38.5, 180], [38.3, 190], [39.5, 199]],
        [[-191.9, -152.6], [-185, -156], [-179, -159.2]],
        [[23, -13.5], [33, -3], [45, 12], [54.5, 23]],
        [[19, -136.5], [33, -124.5]],
        [[20, -119.5], [34, -108.5], [46, -106.5]],
        [[-84.5, -279], [-84.5, -274.5], [-76, -266]],
        [[184, 11], [205, 39], [212, 56], [219, 79]],
      ],
      barrieres: [
        [[-127, -279], [-117, -270.5]],
      ],
      rails: [
        [[-540, 227], [-536, 235], [-513, 257], [-502, 270], [-502, 288], [-496, 298], [-484, 306], [-440, 345]],
      ],
      clotures: [
        [[161, -17], [184, 11]],
        [[219, 79], [228.7, 107], [229.7, 118], [228, 145], [224, 163], [222, 170], [217, 173.5], [186, 179]],
        [[-130, -297], [-160, -255], [-200, -212], [-241, -163]],
        [[-250, -152], [-330, -58], [-482, 113], [-566, 207], [-540, 227]],
      ],
      haies: [],
      boites: [
        // Hangar, sanitaires, briefing et accueil à bardage damier ; la tour domine l'accueil
        ["paddock", 245.7, 208, 9, 10, 23, 4.6],
        ["paddock", 241, 244.5, 8, 7, 15, 3.6],
        ["paddock", 237, 274, 10, 7.5, 21, 3.6],
        ["paddock", 218, 249.5, 5, 13, 12, 3.6],
        ["paddock", 210.5, 286.5, 10, 10, 12, 3.8],
        ["paddock", 212.5, 276, 10, 8, 7, 8.6],
        ["tente", 179.5, 294, 10, 5, 11, 3],
        // Postes de commissaires et sonomètre
        ["local", 151, 183, 0, 3.2, 3, 2.6],
        ["local", 108, -20, 0, 2.2, 2.2, 2.4],
        ["local", -246, -157, 0, 3, 3, 2.6],
        ["local", -66, 1, 0, 3, 3, 2.6],
        ["local", -378, 357, 0, 3, 3, 2.6],
      ],
      stands: [206, 203.5, -Math.PI / 2], services: { station: [285, 226, 1.703], garage: [285, 284, 1.703] },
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
      // Relevé sur la BD ORTHO à 20 cm : ni rail ni pneu au bord de la piste, de l'herbe puis des bacs posés loin des virages.
      vert: true,
      entree: [[-396, 126.5], [-412, 128.5], [-432, 139], [-447, 148], [-460, 155.5], [-468, 155], [-500, 137], [-530, 119.5], [-538, 112], [-541, 100], [-541, 83], [-537, 71], [-525, 56.5], [-511.5, 35]],
      sortie: [[-511.5, 35], [-497, 9.5], [-486, -10], [-479, -24], [-471, -34], [-455, -51], [-436, -71], [-424, -87], [-413, -104], [-407, -118]],
      annexes: [
        // Aire de repli du nord et raccords des tracés courts
        ["asphalte", 5, [[-369, -318], [-378, -335], [-390, -352], [-397, -363], [-396, -380], [-391, -404], [-384, -410], [-360, -416], [-338, -425]]],
        ["asphalte", 9, [[-374, -246], [-366, -236], [-355, -230.5], [-342, -229], [-330, -234], [-326, -240]]],
        ["asphalte", 9, [[-392, -160], [-383, -172], [-370, -178], [-352, -180], [-332, -178]]],
        ["asphalte", 9, [[-196, -290], [-187, -275], [-185, -258], [-192, -238], [-205, -222], [-216, -213]]],
        ["beton", 3, [[-420, -190], [-400, -184.5]]],
      ],
      nappes: [
        // Bacs à gravier
        ["gravier", [[-331.4, -507.4], [-328.1, -507.4], [-293.9, -500.9], [-293.6, -498.6], [-296.9, -482.4], [-303.1, -482.9], [-334.6, -489.1], [-334.6, -493.4]]],
        ["gravier", [[57.1, -307.9], [59.6, -307.9], [61.1, -304.4], [66.1, -280.1], [67.1, -271.4], [64.9, -269.6], [51.1, -266.6], [48.6, -267.1], [41.6, -304.1]]],
        ["gravier", [[-16.9, -160.6], [-14.1, -160.6], [-8.1, -157.4], [-0.1, -154.9], [-0.4, -151.9], [-5.1, -141.4], [-10.6, -125.1], [-13.6, -120.1], [-26.9, -123.1], [-29.9, -125.4], [-29.9, -127.9], [-25.4, -140.6]]],
        ["gravier", [[-108.6, -164.1], [-98.6, -163.4], [-95.9, -162.4], [-98.6, -139.1], [-99.4, -136.9], [-101.1, -135.6], [-105.9, -135.6], [-113.1, -137.4]]],
        ["gravier", [[-396.6, -86.1], [-388.9, -85.6], [-383.4, -83.6], [-385.4, -70.4], [-389.1, -56.6], [-401.9, -58.4]]],
        ["gravier", [[-200.9, 72.6], [-197.4, 73.4], [-178.9, 84.1], [-171.1, 90.9], [-165.4, 102.9], [-162.4, 112.9], [-158.9, 118.6], [-158.9, 120.9], [-163.6, 121.9], [-168.6, 121.1], [-171.9, 107.6], [-178.9, 97.1], [-182.6, 93.4], [-190.9, 87.9], [-205.4, 81.9], [-205.4, 79.4]]],
        ["gravier", [[-377, 96.5], [-338.3, 89], [-338.3, 103.3], [-377, 100.7]]],
        // Paddock, puis aire de repli du nord
        ["asphalte", [[-512, -50], [-505, -48], [-480, -42], [-468, -36], [-472, -25], [-497, 16], [-538, 84], [-546, 83], [-560, 100], [-573, 112], [-571, 104], [-552, 80], [-545, 58], [-540, 40], [-540, 8], [-548, 4]]],
        ["asphalte", [[-410, -369], [-400, -362], [-391, -360], [-383, -408], [-401, -410]]],
      ],
      pneus: [
        // Rangée posée au milieu du bac du sud
        [[-378, 98], [-337, 98]],
      ],
      barrieres: [
        // Couloir des stands : blocs verts et blancs des deux côtés
        [[-530, 63.5], [-497.5, 4]],
        [[-521, 58.5], [-498, 15.5]],
        [[-323, -392], [-323, -371]],
        [[-196, 69], [-176, 80], [-166, 90], [-158, 106], [-155, 119]],
      ],
      rails: [],
      clotures: [],
      haies: [
        [[-262, -331], [-238, -329], [-202, -325]],
        [[-113, -317], [-90, -316], [-60, -313]],
        [[-392, -338], [-398, -290], [-407, -250]],
        [[-335, -514], [-60, -478]],
      ],
      boites: [
        // Accueil et restauration du paddock, toits rouges
        ["local", -552, 37, 122.6, 12, 30, 3.8],
        ["local", -551.5, 13.5, 32, 9, 14, 3.4],
      ],
      stands: [-511.5, 35, Math.atan2(14.5, 25.5)], services: { station: [-510, -15, 0.547], garage: [-524, 12, 0.547 + Math.PI] },
    },
  },
  // Ancien circuit routier en triangle, tel qu'il était dans les années 1950 (sens horaire) : trois routes de campagne et deux épingles.
  // Tracé relevé sur la photo aérienne IGN de 1950-1965 ; les deux grandes lignes droites suivent les routes d'aujourd'hui.
  vesle: {
    id: "vesle", nom: "Triangle de la Vesle", sortie: "public/cartes/vesle", zone: 31, e0: 565, n0: 5455, cote: 5, marge: 800, sigma: 7,
    sources: ["© les contributeurs d'OpenStreetMap (ODbL)", "photographies aériennes anciennes et relief © IGN, BD ORTHO Historique et RGE ALTI, Licence Ouverte 2.0 [données modifiées]"],
    dalles: [565, 569, 5455, 5459], ancien: true,
    assembler: () => {
      const p: [number, number][] = [
        [568400, 5456427], [568000, 5456235.5], [567555, 5456022], [567345, 5455921],
        [567290, 5455899], [567240, 5455887], [567180, 5455880], [567100, 5455880], [567020, 5455889], [566950, 5455905], [566870, 5455938], [566800, 5455978], [566700, 5456045], [566600, 5456127],
        [566220, 5456480], [566165, 5456537], [566125, 5456590], [566095, 5456645], [566078, 5456700], [566071, 5456760], [566073, 5456820], [566083, 5456885], [566100, 5456950],
        [566170, 5457270], [566190, 5457360], [566201, 5457430], [566200, 5457495], [566182, 5457558], [566145, 5457617], [566040, 5457728], [565985, 5457790],
        [565962, 5457820], [565953, 5457844], [565957, 5457867], [565975, 5457882], [566002, 5457883], [566060, 5457866],
        [566331, 5457798], [566948, 5457655.5], [567073, 5457621], [567160, 5457592], [567492, 5457474], [568314, 5457154], [568988, 5456891],
        [569104, 5456846], [569132, 5456832], [569143, 5456813], [569138, 5456792], [569118, 5456777], [569066, 5456757], [569000, 5456723], [568928, 5456681.4],
      ];
      const l = arrondir(p);
      // Le passage sous la voie rapide et le giratoire d'aujourd'hui n'existaient pas : l'altitude y est tirée d'un bout à l'autre.
      const recent = [[566955, 5457654, 60], [569110, 5456815, 75]];
      return l.map(([e, n]) => ({ x: e - 567500, z: 5457500 - n, l: 8, pont: recent.some(([a, b, r]) => Math.hypot(a - e, b - n) < r) }));
    },
    demi: (k) => 4.2 + 1.3 * lisse(0.006, 0.03, Math.abs(k)),
    portions: [[0, "Descente des Tribunes", 200], [1120, "Virage du Clocher", 130], [1560, "Ligne des Vignes", 190], [2380, "Courbe du Vallon", 120], [2980, "Descente de la Vesle", 180], [3920, "Épingle de l'Ouest", 45], [4130, "Longue Ligne de l'Est", 210], [7330, "Épingle de la Nationale", 45], [7520, "Retour aux Stands", 180]],
    ligne: 772, secteurs: [3400, 6050], cuvettes: [], aires: [],
    abords: (() => {
      // Repère de la ligne droite des stands : distance depuis le début du tour, écart à l'axe (positif à droite).
      const L = (s: number, d: number): [number, number] => [900 - 0.9018 * s - 0.4322 * d, 1073 + 0.4322 * s - 0.9018 * d], bo = (g: BoiteDef[0], s: number, d: number, l: number, p: number, h: number, face: 1 | -1): BoiteDef => { const [x, z] = L(s, d); return [g, Math.round(x * 10) / 10, Math.round(z * 10) / 10, face > 0 ? 154.4 : -25.6, l, p, h]; };
      return {
        paille: true,
        entree: [L(505, 2.5), L(530, 4.5), L(560, 8), L(600, 9.5), L(690, 9.5)], sortie: [L(690, 9.5), L(718, 9), L(738, 6), L(756, 2.5)],
        annexes: [
          ["asphalte", 7, [[-1545, -372], [-1590, -384], [-1690, -407]]], // ancienne nationale, tout droit après les deux épingles
          ["asphalte", 7, [[1640, 660], [1700, 684], [1830, 735]]],
        ],
        nappes: [["asphalte", [L(530, 4), L(545, 12.5), L(745, 12.5), L(752, 4)]], ["asphalte", [L(705, 11), L(705, 41), L(753, 41), L(753, 12.5), L(745, 11)]]],
        pneus: [], lelong: [[1240, 1500, -6], [2600, 2800, -6], [3985, 4030, -6], [4060, 4100, -6], [7395, 7425, -6], [7450, 7480, -6]],
        barrieres: [], rails: [], clotures: [[L(500, -11), L(860, -11)]], haies: [],
        boites: [bo("stand", 650, 16, 98, 5, 3.6, 1), bo("local", 583, 24, 14, 7, 6, 1), bo("tribune", 775, -21, 128, 9, 7, -1), bo("tribune", 688, -21, 21, 8, 6, -1), bo("tribune", 915, -20, 130, 7, 3.6, -1)],
        stands: [...L(690, 9.5), Math.atan2(-0.9018, -0.4322)],
        // Parking à la sortie des stands : on y entre de la voie, on traverse la pompe ou l'atelier, on revient par le fond.
        services: { station: [...L(717, 25), Math.atan2(-0.9018, -0.4322) + Math.PI / 2], garage: [...L(737, 25), Math.atan2(-0.9018, -0.4322) + Math.PI / 2] },
      };
    })(),
  },
  // Ancien circuit routier de forêt, tel qu'il était dans la seconde moitié des années 1950 (sens horaire) : descente rapide, épingle pavée au fond du vallon, remontée dans les bois.
  // Tracé relevé sur la photo aérienne IGN de 1950-1965 ; les départementales de la descente et de la remontée suivent encore la même assiette.
  rouvraie: {
    id: "rouvraie", nom: "Circuit de la Rouvraie", sortie: "public/cartes/rouvraie", zone: 31, e0: 353, n0: 5464, cote: 5, marge: 800, sigma: 7,
    sources: ["© les contributeurs d'OpenStreetMap (ODbL)", "photographies aériennes anciennes et relief © IGN, BD ORTHO Historique et RGE ALTI, Licence Ouverte 2.0 [données modifiées]"],
    dalles: [353, 357, 5464, 5468], ancien: true,
    assembler: () => {
      const p: [number, number][] = [
        [355764, 5466995], [355742, 5466951], [355696.3, 5466864], [355623.9, 5466706.8], [355558.7, 5466559.1], [355477.4, 5466381.7], [355452.2, 5466324.5], [355423.1, 5466262.6], [355408, 5466234.4], [355402.4, 5466225.6], [355390.3, 5466209.9],
        [355378.3, 5466197], [355360.8, 5466181.1], [355329.6, 5466161.1], [355012.9, 5465988.4], [354989.6, 5465973.3], [354979, 5465964.2], [354952, 5465935], [354941.8, 5465921], [354933.6, 5465907], [354923.4, 5465883.7], [354914.8, 5465854],
        [354905.6, 5465808.5], [354880.4, 5465668.7], [354877.5, 5465657.2], [354868.1, 5465629.8], [354862.7, 5465618.8], [354848, 5465594.7], [354837.3, 5465581.2], [354822.5, 5465565.6], [354809.9, 5465555.1], [354798.4, 5465546.4], [354786.1, 5465539],
        [354551.7, 5465427.7], [354492, 5465398], [354470, 5465385.8], [354451.6, 5465372.5], [354439.5, 5465361.4], [354424.6, 5465345.9], [354411.9, 5465329], [354404.5, 5465318], [354394, 5465297.7], [354377, 5465256], [354373, 5465248.5],
        [354366, 5465245], [354358, 5465246.5], [354353.5, 5465253], [354351.9, 5465270.2], [354360.1, 5465314.8], [354370.1, 5465350.7], [354377.3, 5465370.5], [354388.1, 5465390.3], [354399.9, 5465408.4], [354418.6, 5465429.5], [354438.4, 5465446.7],
        [354470, 5465469.9], [354514.6, 5465495.5], [354601.9, 5465541.6], [354724, 5465618.9], [354736.1, 5465629.8], [354745.5, 5465641.6], [354755.8, 5465662.7], [354760.3, 5465681.9], [354760.2, 5465696.1], [354753.8, 5465809.9], [354755.6, 5465840.6],
        [354759.3, 5465867.2], [354779.1, 5465946.8], [354802.9, 5466027.6], [354803, 5466041.7], [354799.4, 5466052.6], [354793.1, 5466060.4], [354782.9, 5466065.9], [354768.6, 5466069.8], [354689.6, 5466078.4], [354669.2, 5466082.6], [354639.4, 5466092.3],
        [354629.7, 5466098.6], [354619.8, 5466106.7], [354611.3, 5466116.1], [354554.3, 5466197.1], [354525.5, 5466241.2], [354511.5, 5466265.2], [354501.2, 5466291.4], [354497.3, 5466315.8], [354496.1, 5466340.1], [354505, 5467020], [354511, 5467058],
        [354518, 5467092], [354532.8, 5467142.9], [354552.8, 5467192.9], [354580, 5467240], [354614.3, 5467281.4], [354655, 5467317], [354705, 5467345], [354765, 5467369], [355500, 5467612], [355655, 5467661], [355678, 5467661],
        [355690, 5467650], [355695.5, 5467630], [355721, 5467486], [355775, 5467157], [355781, 5467115], [355783, 5467085], [355781, 5467055], [355774, 5467022],
      ];
      // Une buse et l'échangeur d'aujourd'hui n'existaient pas : l'altitude y est tirée d'un bout à l'autre.
      const recent = [[355583, 5466615, 28], [355779, 5467040, 90]];
      return arrondir(p).map(([e, n]) => ({ x: e - 355500, z: 5466500 - n, l: 8, pont: recent.some(([a, b, r]) => Math.hypot(a - e, b - n) < r) }));
    },
    demi: (k) => 4.2 + 1.3 * lisse(0.006, 0.03, Math.abs(k)),
    portions: [[0, "Descente des Stands", 200], [910, "Virage du Grand Chêne", 90], [1430, "Courbe de la Cavée", 90], [1760, "Grande Courbe du Vallon", 110], [2365, "Épingle du Vieux Pavé", 45], [2550, "Montée des Charbonniers", 120], [2980, "Courbe du Talus", 80], [3395, "Virage du Garde", 60], [3580, "Courbe du Sous-Bois", 90], [4150, "Ligne des Hêtres", 180], [4740, "Courbe des Bûcherons", 130], [5400, "Grande Ligne de la Forêt", 200], [5960, "Virage de la Clairière", 50], [6250, "Ligne des Champs", 120], [6560, "Le Décroché", 60]],
    ligne: 738, secteurs: [2365, 4600], cuvettes: [], aires: [],
    abords: (() => {
      // Même repère que ci-dessus : distance depuis le début du tour, écart à l'axe (positif à droite).
      const L = (s: number, d: number): [number, number] => [259.6 - 0.4167 * s - 0.9093 * d, -497.4 + 0.9093 * s - 0.4167 * d], bo = (g: BoiteDef[0], s: number, d: number, l: number, p: number, h: number, face: 1 | -1): BoiteDef => { const [x, z] = L(s, d); return [g, Math.round(x * 10) / 10, Math.round(z * 10) / 10, face > 0 ? 114.6 : -65.4, l, p, h]; };
      return {
        paille: true,
        entree: [L(470, 2.5), L(495, 4.5), L(525, 8), L(565, 9.5), L(655, 9.5)], sortie: [L(655, 9.5), L(683, 9), L(703, 6), L(721, 2.5)],
        annexes: [
          ["asphalte", 7, [[-1140, 1264], [-1160, 1318], [-1185, 1380]]], // la route du village, tout droit après l'épingle
          ["asphalte", 5, [[-988, 145], [-900, 103], [-720, 17]]], // petite route forestière
          ["asphalte", 7, [[-852, -833], [-980, -789], [-1115, -748]]], ["asphalte", 7, [[198, -1172], [300, -1207], [420, -1262]]], // l'ancienne nationale, de part et d'autre
          ["asphalte", 6, [[305, -590], [345, -680], [393, -786]]],
        ],
        nappes: [["asphalte", [L(495, 4), L(510, 12.5), L(710, 12.5), L(717, 4)]], ["asphalte", [L(670, 11), L(670, 35), L(718, 35), L(718, 12.5), L(710, 11)]]],
        pneus: [], lelong: [[860, 960, -6], [1360, 1480, 6], [1700, 1830, -6], [2200, 2290, 6], [2325, 2352, -6], [2372, 2400, -6], [2480, 2620, -6], [2940, 3020, 6], [3340, 3430, 6], [3555, 3605, -6], [3690, 3860, -6], [4560, 4900, -6], [5915, 5990, -6], [6500, 6620, -6]],
        barrieres: [], rails: [], clotures: [[L(490, -11), L(800, -11)]], haies: [],
        boites: [bo("stand", 615, 16, 98, 5, 3.6, 1), bo("local", 548, 24, 14, 7, 6, 1), bo("tribune", 660, -21, 90, 9, 7, -1), bo("tribune", 575, -21, 50, 8, 6, -1), bo("tribune", 745, -20, 50, 7, 3.6, -1)],
        stands: [...L(655, 9.5), Math.atan2(-0.4167, -0.9093)],
        // Parking à la sortie des stands : on y entre de la voie, on traverse la pompe ou l'atelier, on revient par le fond.
        services: { station: [...L(682, 22.5), Math.atan2(-0.4167, -0.9093) + Math.PI / 2], garage: [...L(702, 22.5), Math.atan2(-0.4167, -0.9093) + Math.PI / 2] },
      };
    })(),
  },
  // Circuit permanent vallonné en forêt (sens horaire) : très longue ligne droite des stands, bacs clairs tout autour. Tracé OpenStreetMap, abords relevés sur la BD ORTHO.
  genevriers: {
    id: "genevriers", nom: "Circuit des Genévriers", sortie: "public/cartes/genevriers", zone: 31, e0: 641, n0: 5245, cote: 4, marge: 800, sigma: 5,
    sources: SOURCES_IGN,
    bbox: [47.350, 4.880, 47.376, 4.920], dalles: [641, 644, 5245, 5248],
    assembler: (_osm, voies, enXZ) => {
      // Un passage souterrain manque au relief : l'altitude y est tirée d'un bout à l'autre.
      return enBrut(passerPar([242987766, 29699123, 242987768, 242987765, 242987767, 1272266643, 1272266642, 242987764, 242987769, 242987763].flatMap((id) => enXZ(voies.get(id)!.geometry!.slice(0, -1)))), 12).map((p) => ({ ...p, pont: Math.hypot(p.x - 474, p.z + 487) < 40 }));
    },
    demi: () => 6,
    portions: [[0, "Grande Ligne des Genévriers", 200], [1110, "Virage du Belvédère", 80], [1440, "Enfilade des Buis", 140], [1930, "Crochet du Chêne", 55], [2090, "Courbe de la Lisière", 130], [2300, "Épingle des Noisetiers", 60], [2660, "Esses de la Clairière", 55], [3040, "Courbe de la Carrière", 95], [3400, "Grande Courbe de l'Ouest", 120]],
    ligne: 945, secteurs: [2150, 3430], cuvettes: [], aires: [],
    abords: (() => {
      // Repère de la ligne droite des stands : distance depuis le début du tour, écart à l'axe (positif à droite).
      const L = (s: number, d: number): [number, number] => [-48 + 0.6886 * s + 0.7252 * d, 63 - 0.7252 * s + 0.6886 * d], bo = (g: BoiteDef[0], s: number, d: number, l: number, p: number, h: number, face: 1 | -1): BoiteDef => { const [x, z] = L(s, d); return [g, Math.round(x * 10) / 10, Math.round(z * 10) / 10, face > 0 ? -46.5 : 133.5, l, p, h]; };
      return {
        // Relevé sur la BD ORTHO à 50 cm : bacs clairs, glissières derrière eux, pneus devant les glissières des grands bacs.
        vert: true,
        entree: [L(40, 2.5), L(85, 5.5), L(135, 8.5), L(300, 9), L(390, 10), L(405, 18), L(420, 22), L(450, 18.5), L(520, 16.5), L(680, 15.7)], sortie: [L(680, 15.7), L(700, 15.5), L(722, 12.5), L(742, 9.5), L(820, 9), L(875, 5.5), L(900, 3)],
        annexes: [
          ["asphalte", 7, [[590,-710.1],[559.2,-678.6],[504.1,-622],[498.2,-617.8],[492.3,-616.4],[485.7,-617.4],[479.9,-620.3],[475.2,-624.9],[472.7,-630.2],[471.8,-635.5],[474.1,-706.8],[474.8,-710.8],[493.7,-708.1],[497.2,-705.7],[501.7,-705.6],[508.8,-711.9],[516.9,-711.9],[520.2,-708.5],[521.2,-703.5],[520.5,-699.4],[502.9,-681],[496.1,-674.8],[494.9,-668.9],[495.4,-664.1],[497.9,-660.7],[506.3,-658.5],[510.5,-660],[541.1,-690.6],[547.9,-697.7],[550.4,-702.8],[551.3,-707.4],[551.1,-713.3],[550.2,-719.1],[548.4,-723.5],[545.7,-728.3],[541.7,-732.3],[530.7,-735.6],[509.4,-737.3],[496.4,-739],[491.3,-741.3],[486.5,-744.6],[483.6,-747.6],[479.9,-751.8],[477.9,-756],[476.4,-762],[473.8,-801.3],[484.1,-812.9],[487.7,-811.1],[490.9,-808.3],[508,-762.9],[511,-758.3],[551.2,-754.2],[557.7,-755.4],[562.6,-760.4],[563.5,-765.2],[568.2,-771.8],[647.8,-824.3],[655.4,-828.9],[663.2,-831.1],[669.2,-831.1],[674.4,-828.4],[677.8,-823],[678.9,-817.8],[678.5,-812.7],[676.9,-808],[673.6,-804.9],[613.4,-770.3],[608.6,-766.8],[606.6,-763.1],[608.4,-752.3],[611.8,-745.7],[614,-741.8],[612.9,-735],[590,-710.1]]], // piste de karting voisine
        ],
        nappes: [
          ["gravier", [[492,-279],[500,-276],[486,-263],[458,-226],[452,-226],[452,-248],[457,-263],[469,-274]]],
          ["gravier", [[793,-840],[819,-836],[839,-828],[841,-783],[850,-763],[873,-737],[884,-717],[896,-679],[898,-639],[890,-600],[876,-570],[863,-552],[817,-505],[797,-468],[799,-465],[803,-468],[806,-462],[797,-455],[779,-339],[765,-299],[752,-276],[754,-271],[735,-252],[722,-244],[694,-236],[635,-228],[588,-231],[577,-228],[547,-238],[515,-241],[513,-245],[527,-257],[540,-262],[558,-263],[563,-270],[628,-274],[675,-286],[696,-296],[722,-315],[748,-345],[767,-384],[783.4,-479.9],[793.4,-501.7],[848,-562],[870,-597],[880,-630],[881,-667],[873,-700],[854,-735],[828,-760],[798,-779],[775,-785],[743,-786],[753,-799],[753,-805],[778,-823]]],
          ["gravier", [[587,-111],[653,-40],[694,-2],[718,25],[722,31],[721.5,34.5],[681,-9],[675,-11],[668,-21],[648,-37],[626,-65],[585,-107]]],
          ["gravier", [[342,-106],[349,-101],[313,-65],[299,-46],[288,-38],[275,-12],[259,44],[256,69],[256.6,112],[254,114],[253,110],[242,81],[239,46],[261,-33],[282,-67],[307,-95]]],
          ["gravier", [[341,-29],[350,-26],[349,-18],[352,-15],[372,-7],[378,0],[399,9],[404,15],[414,17],[423,25],[418,28],[414,24],[412,20],[406,21],[402,16],[399,18],[377,5],[363,4],[360,-2],[354,0],[349,-9],[333,-20]]],
          ["gravier", [[-63,22],[-45,38],[-58,51],[-91,97],[-106,128],[-117,167],[-118,212],[-108,252],[-87,290],[-48,326],[-25,338],[5,347],[61,351],[52,358],[25,368],[-15,366],[-40,357],[-47,354],[-47,360],[-53,361],[-59,356],[-55,351],[-57,347],[-69,347],[-87,336],[-104,319],[-110,324],[-116,319],[-122,309],[-115,304],[-133,276],[-138,242],[-141,240],[-145,244],[-148,239],[-144,233],[-144,164],[-133,128],[-135,124],[-139,127],[-143,120],[-134,106],[-128,87],[-109,59],[-106,57],[-104,62],[-121,84],[-118,87],[-84,41]]],
          ["gravier", [[710,35],[716,39],[729,71],[706,99],[695,88],[702,53],[694,42]]],
          // Enrobé du paddock, puis esplanade de béton de l'autre côté de la ligne droite
          ["asphalte", [L(380, 12), L(700, 13), L(700, 30), L(455, 30), L(455, 60), L(700, 63), L(700, 88), L(470, 95), L(385, 80), L(372, 45)]],
          ["beton", [L(260, -24), L(530, -25), L(560, -48), L(270, -50)]],
        ],
        pneus: [[[743.2,-789.4],[749.7,-797.4],[756.8,-806.2],[765,-815.6],[774.9,-823.1],[786,-828.5],[796.9,-831.6],[807.1,-833],[816.9,-831.2],[825.7,-825.2],[833.3,-815.7],[839.7,-804.4],[842.6,-788.9],[845.9,-778.1],[849.5,-769.9],[853.1,-762.9],[857.3,-756.9],[861.8,-751.4],[866.4,-746],[871,-740.2],[875.7,-733.8],[880,-726.7],[883.3,-719.5],[885.8,-712.9],[888,-706.7],[890.2,-700.4],[892.3,-693.7],[894.3,-687],[895.7,-680.1],[896.9,-673.3],[897.6,-666.5],[898,-659.7],[898.5,-652.4],[898.5,-644.6],[898,-636.9],[897.1,-629.7],[895.9,-622.8],[894.3,-615.6],[892.5,-608.3],[890.3,-601.3],[887.9,-594.6],[885.3,-587.8],[882.2,-581.2],[878.9,-574.9],[875.5,-569],[872,-563.2],[868,-557.9],[864,-552.6],[859.6,-547.6],[855,-542.5],[850,-537.4],[845,-532.5],[840.4,-527.9],[836.1,-523.5],[832.1,-519.3],[828.3,-515.5],[824.7,-511.7],[821.1,-507.7],[817.9,-503.7],[815.1,-499.7],[812.6,-495.6],[810.5,-491.5],[808.2,-487.5],[806,-483.6],[803.9,-479.7],[803.2,-475],[801.7,-470.7],[802.3,-465.9],[801.4,-461.3],[800.8,-456.2],[798.8,-451],[796.7,-445.5],[795.5,-439.7],[794.5,-433.6],[793.6,-427.4],[792.5,-421.1],[791.5,-414.8],[790.6,-408.4],[789.6,-402],[788.6,-395.5],[787.7,-389],[786.7,-382],[785.6,-374.3],[784.3,-366.5],[782.9,-359.5],[782.2,-353.1],[781.2,-346.2],[779.3,-338.1],[776.4,-329.1],[773.5,-320.9],[771.1,-313.6],[768.4,-306.2],[765.3,-298.7],[761.7,-291.4],[758.1,-283.4],[754,-275.8],[749.4,-268.5],[744.1,-261.3],[737.6,-254.2],[729.8,-248.6],[721.9,-244.4],[714.1,-241.1],[705.9,-238.4],[698.1,-236.6],[691,-235.3],[683.5,-233.8],[674.8,-232.2],[665.6,-230.9],[657.1,-229.8],[649.6,-229],[642.8,-228.5],[636.1,-228.1],[629.3,-227.8],[622.2,-227.9],[615.2,-228.2],[608.3,-228.6],[601.4,-229.1],[594.9,-229.3],[588.7,-229],[582.5,-229.1],[576.5,-229.4],[570.5,-230.2],[564.5,-231.5],[558.6,-233.4],[552.9,-235.1],[547.5,-236.3],[543.7,-237],[543,-237.9],[542.3,-238.9],[539,-238.8],[534.6,-238.5],[530.5,-239.4],[525.7,-240.3],[521,-240.2]],[[659,-35.6],[663.5,-31.4],[668.1,-27.1],[672.7,-23],[677.2,-18.8],[681.5,-14.7],[686,-10.6],[690.5,-6.4],[695.3,-1.7],[700.7,3.7],[706.7,10.1],[710.7,18.3],[714.8,26.4],[715.3,35.8],[721.8,45.2],[723.6,57],[723.8,69.6],[721.4,79.6],[714.3,85.8],[705.5,91.2]],[[424.1,20.7],[416.8,21.2],[409.1,22.1],[403.5,19.8],[398.1,17.1],[392.6,14.6],[387.2,12],[381.8,9.3],[376,7.1],[370.6,4.6],[364.8,2.6],[359.1,0],[354.1,-4.1],[350.7,-10.1],[348.7,-16.1],[347.3,-22.4],[347.4,-29.2],[347.7,-29.7],[349.3,-29.7],[349.5,-28],[348.4,-23.1],[343.5,-22.7],[337.8,-22.1]],[[52.9,357.6],[46.6,360.3],[40.2,363.5],[33.2,365.6],[25.5,367.3],[17.5,368],[9.9,368.3],[2.5,368],[-4.6,367.4],[-11.9,366.3],[-19.6,364.8],[-27.2,362.7],[-35.1,361.4],[-42.2,359],[-49.4,356.9],[-56.3,354.4],[-61.8,349.6],[-69.3,347.8],[-75.9,343.2],[-84,338.5],[-92.1,332.1],[-100.3,326.4],[-105.9,321.3],[-110.5,317.3],[-114.8,312],[-118.3,304.1],[-123.4,296.4],[-126.5,288],[-129.9,281.1],[-132.4,274.5],[-134.5,267.6],[-136.2,259.8],[-138.9,251.9],[-140.4,243.6],[-142.9,236],[-144.5,228.7],[-145.7,221.5],[-145.2,214],[-145.3,206.3],[-145.2,198.6],[-145.2,190.9],[-145.3,183.2],[-145,175.1],[-144.3,166.8],[-142.9,158.6],[-141,151.1],[-138.8,143.8],[-137.8,135.9],[-136,128],[-137.4,119.7],[-136.9,113],[-136.5,106.4],[-133.8,100.4],[-131,94.2],[-128,87.5],[-124.2,80.3],[-119.8,72.6],[-113.4,66.9],[-107.7,62.3],[-100.7,59.2],[-96.7,53.9],[-91.3,50.2],[-87.5,45.6],[-80.1,36.8]],[[488.8,-279.7],[479.1,-276.6],[468.8,-271.2],[460.4,-263.2],[455,-254.7],[452.1,-245.5],[454.8,-235.1],[458.6,-225.8]],[[343.5,-93.4],[328.5,-96.8],[316.2,-98.7],[309.3,-94.7],[303.5,-90.8],[298.3,-86.6],[294.1,-81.7],[290.3,-76.4],[284.2,-69.9],[275.6,-60.6],[269.2,-51],[265.2,-42.7],[261.5,-34.6],[258.5,-26.7],[256.3,-19.6],[254.7,-13.2],[253,-7.3],[251.2,-1.3],[249.5,5],[247.4,11.5],[245.6,18.3],[243.8,25],[242,31.5],[240.5,37.9],[239.7,44.2],[239.1,50.7],[239.1,57.3],[239.5,64.1],[240.2,70.9],[241.4,77.5]]],
        barrieres: [],
        rails: [
          [L(445, 9), L(695, 9)], // muret des stands
          [[-81,36],[-75.9,31],[-68,29.4],[-60.2,28.1],[-47.6,31.3],[-43.5,26.9],[-38,23.8],[-33.9,19.3],[-29.9,14.9],[-25.8,10.5],[-21.7,6],[-17.7,1.6],[-13.6,-2.8],[-9.5,-7.2],[-5.4,-11.6],[-1.3,-16],[2.8,-20.4],[6.8,-24.8],[10.9,-29.2],[15,-33.6],[19.1,-38],[23.2,-42.4],[27.3,-46.8],[31.4,-51.2],[35.5,-55.6],[39.6,-60],[43.7,-64.4],[47.8,-68.7],[52,-73.1],[56.1,-77.5],[60.2,-81.9],[64.3,-86.2],[68.4,-90.6],[72.6,-95],[76.7,-99.3],[80.8,-103.7],[85,-108.1],[89.1,-112.4],[93.2,-116.8],[97.4,-121.1],[101.5,-125.5],[105.6,-129.8],[109.8,-134.2],[113.9,-138.5],[118,-142.9],[122.2,-147.2],[126.3,-151.6],[130.4,-155.9],[134.6,-160.3],[138.7,-164.6],[142.8,-169],[147,-173.3],[151.1,-177.6],[155.3,-182],[159.4,-186.3],[163.5,-190.7],[167.7,-195],[171.8,-199.4],[176,-203.7],[180.1,-208.1],[184.3,-212.4],[188.4,-216.7],[192.6,-221.1],[196.7,-225.4],[200.9,-229.7],[205,-234.1],[209.2,-238.4],[213.3,-242.7],[217.5,-247.1],[221.6,-251.4],[225.7,-255.7],[229.9,-260.1],[234.1,-264.4],[238.2,-268.7],[242.4,-273.1],[246.5,-277.4],[250.7,-281.7],[254.8,-286.1],[259,-290.4],[263.1,-294.7],[267.3,-299],[271.4,-303.4],[275.6,-307.7],[279.7,-312],[283.9,-316.4],[288,-320.7],[292.2,-325],[296.3,-329.4],[300.5,-333.7],[304.6,-338],[308.8,-342.4],[312.9,-346.7],[317.1,-351],[321.2,-355.3],[325.4,-359.7],[329.5,-364],[333.6,-368.3],[337.8,-372.7],[341.9,-377],[346.1,-381.3],[350.2,-385.7],[354.4,-390],[358.5,-394.3],[362.7,-398.7],[366.8,-403],[371,-407.3],[375.1,-411.7],[379.2,-416],[383.4,-420.3],[387.5,-424.7],[391.7,-429],[395.8,-433.3],[399.9,-437.7],[404.1,-442],[408.2,-446.4],[412.3,-450.7],[416.5,-455],[420.6,-459.4],[424.7,-463.7],[428.8,-468.1],[433,-472.4],[437.1,-476.8],[441.2,-481.1],[445.3,-485.5],[449.4,-489.8],[453.5,-494.2],[457.6,-498.5],[461.7,-502.9],[465.8,-507.2],[470,-511.6],[474.1,-516],[478.2,-520.4],[482.3,-524.7],[486.4,-529.1],[490.4,-533.5],[494.5,-537.8],[498.6,-542.2],[502.7,-546.6],[506.8,-551],[510.9,-555.4],[515,-559.7],[519.1,-564.1],[523.2,-568.5],[527.3,-572.9],[531.4,-577.3],[535.5,-581.6],[539.6,-586],[543.7,-590.4],[547.9,-594.8],[552,-599.2],[556.1,-603.5],[560.2,-607.9],[564.3,-612.3],[568.5,-616.7],[572.6,-621],[576.7,-625.4],[580.9,-629.8],[585.1,-634.1],[589.2,-638.5],[593.4,-642.9],[597.7,-647.2],[601.9,-651.6],[606.1,-655.9],[610.4,-660.2],[614.6,-664.5],[618.9,-668.7],[623.1,-673],[627.3,-677.2],[631.5,-681.4],[635.6,-685.7],[639.7,-689.9],[643.8,-694.1],[647.8,-698.4],[651.9,-702.7],[655.9,-707.1],[660,-711.4],[664,-715.8],[668.1,-720.3],[672.2,-724.7],[676.4,-729.1],[680.6,-733.6],[684.8,-738],[689.1,-742.4],[693.5,-746.9],[698.2,-751.4],[703,-755.8],[707.9,-760.1],[713.3,-764.4],[719,-768.6],[725.2,-772.4],[730.9,-777.2],[737.7,-780.8],[742.9,-790.6],[749.5,-798.6],[756.6,-807.4],[764.9,-816.8],[774.9,-824.3],[786.1,-829.7],[797.1,-832.8],[807.4,-834.1],[817.2,-832.4],[826.1,-826.3],[833.8,-816.8],[840.3,-805.4],[843.2,-789.9],[846.7,-779],[850.2,-770.8],[854,-763.8],[858.2,-757.8],[862.7,-752.2],[867.4,-746.8],[872,-740.9],[876.7,-734.4],[881,-727.2],[884.4,-719.9],[887,-713.3],[889.2,-707.1],[891.3,-700.7],[893.5,-694.1],[895.4,-687.2],[896.9,-680.3],[898.1,-673.5],[898.8,-666.7],[899.2,-659.8],[899.7,-652.5],[899.7,-644.6],[899.2,-636.7],[898.3,-629.5],[897.1,-622.5],[895.5,-615.3],[893.7,-607.9],[891.5,-600.8],[889,-594.1],[886.4,-587.3],[883.3,-580.6],[879.9,-574.3],[876.5,-568.3],[873,-562.6],[869,-557.2],[864.9,-551.9],[860.6,-546.8],[855.9,-541.7],[850.9,-536.6],[845.9,-531.6],[841.2,-527],[836.9,-522.6],[832.9,-518.5],[829.2,-514.7],[825.6,-510.9],[822,-507],[818.9,-502.9],[816,-499],[813.6,-494.9],[811.5,-490.9],[809.3,-487],[807.1,-483.1],[805,-479.2],[804.4,-474.6],[802.8,-470.4],[803.5,-465.7],[802.6,-461],[801.9,-456.1],[800,-450.9],[797.9,-445.3],[796.6,-439.5],[795.7,-433.5],[794.8,-427.3],[793.7,-420.9],[792.7,-414.6],[791.8,-408.2],[790.8,-401.7],[789.8,-395.3],[788.9,-388.7],[787.9,-381.7],[786.7,-373.9],[785.4,-366],[784,-359],[783.3,-352.6],[782.3,-345.7],[780.3,-337.5],[777.4,-328.5],[774.4,-320.2],[772.1,-312.8],[769.3,-305.4],[766.2,-297.9],[762.5,-290.5],[759,-282.5],[754.8,-274.9],[750.2,-267.6],[744.8,-260.3],[738.2,-253.2],[730.4,-247.6],[722.5,-243.4],[714.6,-240],[706.4,-237.3],[698.5,-235.5],[691.4,-234.2],[683.9,-232.7],[675.1,-231],[665.9,-229.7],[657.3,-228.6],[649.8,-227.9],[643,-227.3],[636.3,-226.9],[629.4,-226.6],[622.3,-226.7],[615.3,-227],[608.4,-227.4],[601.5,-227.9],[595,-228.1],[588.7,-227.8],[582.6,-227.9],[576.5,-228.3],[570.5,-229],[564.5,-230.3],[558.6,-232.2],[553,-233.9],[547.6,-235.1],[543.8,-235.8],[539.6,-237.7],[535.2,-237.5],[531.3,-238.4],[526.5,-239.5],[521.9,-239.5],[516.6,-239.9],[514.4,-237.4],[511.6,-234.1],[510.3,-230],[509.4,-225.9],[508.9,-221.5],[508.7,-216.9],[508.8,-212.1],[509.2,-207.2],[509.8,-202.9],[510.8,-199.1],[512.4,-194.7],[514.3,-190],[516.4,-185.9],[518.7,-181.8],[521.6,-177.7],[524.7,-173.5],[527.9,-169.5],[531.3,-165.7],[535,-161.9],[539,-158],[543.2,-154.1],[547.5,-150.1],[551.9,-146.1],[556.3,-142.1],[560.7,-138],[565.2,-134],[569.7,-129.8],[574.2,-125.7],[578.6,-121.6],[582.9,-117.4],[587.3,-113.1],[591.7,-108.6],[596.1,-104.2],[600.4,-99.6],[604.6,-95.2],[608.9,-90.7],[613,-86.2],[617.1,-81.7],[621.2,-77.2],[625.3,-72.7],[629.5,-68.2],[633.8,-63.6],[638.1,-59],[642.4,-54.3],[646.8,-49.7],[651,-45.1],[655.5,-40.7],[660,-36.3],[664.5,-32.1],[669,-27.8],[673.7,-23.7],[678.1,-19.5],[682.5,-15.4],[686.9,-11.3],[691.5,-7.1],[696.3,-2.3],[701.7,3.1],[707.8,9.6],[711.9,17.8],[715.9,26],[716.4,35.6],[723,45.1],[724.8,57],[725,69.9],[722.5,80],[715.4,86.2],[706.6,91.7],[691.2,94.8],[685.1,102.6],[677.2,107],[670.5,111.7],[663.5,115.5],[656.1,118.6],[648.5,120.9],[640.6,122.4],[632.2,123],[623.8,122.5],[615.7,121],[607.9,118.6],[600.8,115.6],[594.6,112.4],[589,109.3],[583.6,106.2],[578.3,103],[573.1,99.9],[567.9,96.8],[562.7,93.6],[557.6,90.4],[552.5,87.3],[547.3,84.1],[542.2,81],[537.1,77.8],[532,74.6],[527,71.5],[521.9,68.4],[516.8,65.2],[511.7,62.1],[506.5,58.9],[501.4,55.8],[496.3,52.6],[491.2,49.5],[486.1,46.3],[481,43.1],[475.9,39.9],[470.8,36.8],[465.7,33.6],[460.6,30.4],[455.5,27.2],[450.4,24],[445.3,20.9],[439.1,19.4],[434.1,16.2],[423.5,21.7],[416.1,22.2],[408.4,23.2],[402.8,20.8],[397.4,18.1],[391.9,15.6],[386.5,13],[381.1,10.3],[375.4,8.1],[369.9,5.6],[364.1,3.7],[358.5,1.1],[353.4,-3.1],[350.1,-9.1],[348.1,-15.1],[346.8,-21.4],[346.9,-28.1],[349.8,-26.9],[348.9,-22],[344,-21.6],[338.4,-21],[328.7,-27.4],[323.4,-24.7],[317,-23.7],[312.8,-21.5],[308.6,-17.8],[306.1,-14.5],[303.9,-10.9],[301.9,-7],[299.9,-2.3],[297.9,2.9],[295.9,8.5],[293.9,13.9],[292.1,19.2],[290.5,24.4],[289,29.4],[287.8,34.6],[286.7,40],[285.8,45.5],[284.8,51.2],[284,56.7],[283.4,62.3],[282.8,67.7],[282.5,73.1],[282.3,78.6],[282.2,84.4],[282.1,90.3],[282,96.1],[282.1,101.5],[282.4,106.7],[282.9,112],[283.6,117.4],[284.4,123],[285.3,128.5],[286.3,133.7],[287.5,138.5],[289,143.5],[290.8,148.8],[292.7,154.3],[294.7,159.9],[296.7,165.5],[298.8,171.2],[300.8,177.1],[302.9,183.6],[304.8,190.7],[306.1,198.3],[306.7,205.7],[306.9,212.6],[306.7,219.8],[306,226.9],[305,233.9],[303.5,241],[301.3,248.3],[298.8,254.9],[296.3,260.9],[293.5,267.1],[289.9,273.8],[285.4,280.5],[280.5,286.3],[275.8,291.3],[271,296],[265.9,300.6],[260.5,305],[254.8,309.2],[248.8,313],[242.6,316.5],[236.3,319.6],[229.9,322.3],[223.4,324.8],[216.8,326.8],[210.4,328.5],[204.2,330.1],[198.1,331.4],[192,332.7],[186,333.9],[180.1,335.1],[174.1,336.3],[168.1,337.4],[162.2,338.5],[156.2,339.6],[150.3,340.7],[144.3,341.7],[138.3,342.7],[132.4,343.8],[126.4,344.7],[120.4,345.7],[114.4,346.7],[108.4,347.6],[102.4,348.5],[96.4,349.4],[90.3,350.3],[84.2,351.1],[78.1,351.9],[71.8,352.7],[65.6,354.4],[59.3,356.2],[52.9,358.8],[46.6,361.5],[40.2,364.7],[33.2,366.8],[25.4,368.5],[17.4,369.2],[9.7,369.4],[2.3,369.2],[-4.9,368.6],[-12.2,367.5],[-19.9,366],[-27.7,363.8],[-35.6,362.5],[-42.7,360.1],[-49.9,358],[-56.9,355.4],[-62.4,350.6],[-69.9,348.8],[-76.6,344.2],[-84.8,339.5],[-93,333],[-101.2,327.2],[-106.8,322.1],[-111.4,318],[-115.7,312.8],[-119.2,304.8],[-124.5,297],[-127.5,288.6],[-130.9,281.6],[-133.5,275],[-135.6,268.1],[-137.4,260.3],[-140.1,252.2],[-141.6,243.9],[-144.1,236.3],[-145.7,228.9],[-146.9,221.7],[-146.4,214.1],[-146.4,206.4],[-146.4,198.6],[-146.4,190.9],[-146.5,183.1],[-146.2,175],[-145.5,166.6],[-144,158.4],[-142.1,150.8],[-140,143.5],[-139,135.5],[-137.2,127.6],[-138.5,119.2],[-138,112.5],[-137.6,105.9],[-134.9,99.9],[-132.1,93.7],[-129.1,87],[-125.3,79.7],[-120.8,72],[-114.4,66.2],[-108.7,61.6],[-101.7,58.5],[-97.7,53.2],[-92.3,49.4],[-88.5,44.8],[-81,36]],
          [[654.3,-650.5],[658.5,-654.8],[662.8,-659.1],[667,-663.5],[671.3,-667.9],[675.5,-672.4],[679.6,-676.8],[683.8,-681.2],[687.9,-685.6],[691.9,-690],[696,-694.4],[700.1,-698.8],[704.1,-703.1],[708.1,-707.4],[712.2,-711.7],[716.2,-715.8],[720.3,-719.9],[724.2,-723.7],[728.3,-727.4],[732.4,-731],[736.4,-734.2],[740.3,-737.1],[744.4,-739.6],[748.5,-741.8],[752.6,-743.7],[756.7,-745.1],[761.1,-746.3],[765.7,-747.1],[770.3,-747.7],[774.8,-747.8],[779.2,-747.7],[783.9,-747.1],[788.7,-746.2],[793.5,-745],[798.1,-743.6],[802.5,-742],[806.6,-740.1],[810.3,-738],[814,-735.4],[817.9,-732.3],[821.7,-729],[825.4,-725.4],[829,-721.6],[832.4,-717.7],[835.4,-713.8],[838,-710.1],[840.1,-706.4],[842,-702.2],[843.9,-697.3],[845.8,-692.1],[847.5,-686.9],[849,-681.8],[850.3,-676.8],[851.4,-671.6],[852.3,-666.4],[853.1,-661],[853.7,-655.6],[854,-650.6],[854,-646],[853.7,-641.3],[853.1,-636.3],[852.2,-631.1],[851.1,-626.2],[849.8,-621.5],[848.2,-616.8],[846.3,-612],[844.2,-607.3],[842,-602.8],[839.4,-598.3],[836.5,-593.7],[833.5,-589.1],[830.4,-584.5],[827.1,-580],[823.8,-575.6],[820.4,-571.5],[817,-567.6],[813.4,-563.7],[809.4,-559.8],[805.1,-555.7],[800.7,-551.4],[796.1,-546.9],[791.6,-542.1],[787.3,-537.3],[783.1,-532.3],[778.8,-526.9],[774.8,-521.3],[771.1,-515.4],[767.6,-509.4],[764.4,-503],[761.6,-496.5],[759.2,-490],[757.1,-483.3],[755.4,-476.5],[754,-469.8],[753,-463.3],[752.1,-457],[751.4,-450.9],[750.7,-444.9],[750,-439],[749.3,-433.2],[748.5,-427.6],[747.6,-422],[746.6,-416.4],[745.6,-410.8],[744.4,-405.4],[743.1,-399.9],[741.8,-394.8],[740.3,-390.1],[738.6,-385.6],[736.4,-380.6],[733.9,-375.3],[731.6,-370.1],[729.3,-365.8],[727,-361.9],[724.1,-358],[720.8,-353.6],[717.4,-349.4],[713.9,-345.4],[710.2,-341.5],[706.5,-337.9],[702.6,-334.3],[698.5,-330.9],[694.4,-327.7],[690.4,-324.8],[686.1,-322.1],[681.6,-319.6],[676.9,-317.2],[672.2,-315],[667.2,-312.9],[661.9,-310.8],[656.7,-308.9],[651.9,-307.3],[647.1,-305.9],[642,-304.8],[636.6,-303.8],[631,-302.9],[625.3,-302],[619.6,-301.2],[614,-300.5],[608.4,-300],[602.7,-299.5],[597,-299.1],[591.2,-298.7],[585.3,-298.4],[579.4,-298.2],[573.4,-297.9],[567.4,-297.6],[561.4,-297.3],[555.3,-297],[549.1,-296.7],[542.8,-296.3],[535.8,-295.5],[527.4,-293.9],[519.1,-290.8],[512.4,-287.4],[505.4,-285.1],[498.6,-281],[488,-280.5],[478.1,-277.4],[467.8,-271.8],[459.4,-263.7],[453.8,-255.1],[450.9,-245.8],[453.6,-235.3],[457.4,-225.9],[468.7,-217.3],[468.8,-210],[471.4,-203.1],[472.5,-195.5],[474.5,-187.7],[477,-180.8],[479.7,-174.4],[482.9,-167.8],[486.7,-161.5],[490.5,-155.7],[494.6,-150.3],[498.9,-144.9],[503.5,-139.7],[508.1,-135],[512.8,-130.5],[517.3,-126.2],[521.8,-122.1],[526.3,-118],[530.8,-113.9],[535.2,-109.9],[539.6,-105.9],[543.9,-101.9],[548.2,-97.9],[552.6,-93.8],[557,-89.8],[561.2,-85.7],[565.3,-81.7],[569.4,-77.7],[573.4,-73.6],[577.4,-69.4],[581.4,-65.1],[585.4,-60.8],[589.4,-56.5],[593.4,-52.1],[597.3,-47.7],[601.2,-43.3],[604.9,-39],[608.6,-34.6],[612.1,-30.2],[615.6,-25.7],[619.1,-21.1],[622.6,-16.5],[626.1,-11.7],[629.5,-6.9],[633,-2.1],[636.4,2.7],[639.9,7.6],[643.4,12.6],[646.9,17.5],[650.4,22.3],[653.7,26.9],[656.5,31.2],[658.8,35.2],[660.6,39.1],[662.1,43.2],[663.2,47.3],[663.8,51],[663.9,54.3],[663.6,57.3],[662.5,61.2],[660.9,65.9],[659.1,70.3],[657.7,73],[653.7,77.2],[650.5,79.3],[647,81.3],[643.3,82.8],[639.4,84],[635.5,84.7],[632,85],[628.4,84.8],[624.7,84.1],[621.1,83],[617.2,81.3],[612.7,79],[607.8,76.3],[602.8,73.4],[597.8,70.4],[592.7,67.4],[587.7,64.3],[582.6,61.2],[577.5,58.1],[572.4,54.9],[567.3,51.8],[562.2,48.6],[557.1,45.5],[552,42.3],[546.9,39.2],[541.8,36],[536.6,32.9],[531.5,29.7],[526.5,26.6],[521.4,23.5],[516.3,20.3],[511.2,17.2],[506.1,14],[501,10.8],[495.9,7.7],[490.9,4.5],[485.8,1.3],[480.7,-1.8],[475.6,-5],[470.5,-8.2],[465.4,-11.4],[460.4,-14.5],[455.3,-17.7],[450.2,-20.9],[445.1,-24.1],[440,-27.3],[435,-30.4],[429.9,-33.6],[424.8,-36.8],[419.7,-40],[414.6,-43.2],[409.5,-46.4],[404.4,-49.6],[399.3,-52.7],[394.3,-55.9],[389.4,-59],[384.4,-62.3],[378.9,-65.7],[373,-69.2],[366.7,-74.5],[356.6,-77.6]],
          [[343.4,-94.6],[328.2,-97.9],[315.8,-99.8],[308.8,-95.8],[303,-91.8],[297.8,-87.6],[293.6,-82.7],[289.8,-77.5],[283.6,-71],[274.8,-61.6],[268.3,-51.8],[264.2,-43.4],[260.5,-35.2],[257.4,-27.2],[255.2,-20],[253.6,-13.6],[251.9,-7.7],[250.1,-1.7],[248.3,4.7],[246.3,11.2],[244.4,18],[242.6,24.8],[240.9,31.3],[239.3,37.7],[238.5,44],[238,50.5],[237.9,57.2],[238.3,64],[239,70.9],[240.2,77.5],[241.7,83.8],[243.6,89.9],[245.7,96.1],[246.6,102.6],[249,109.1],[247.3,115.9],[247.2,122.4],[246.8,128.9],[247.9,135.2],[249.2,141.8],[250.9,148.6],[252.8,155.1],[254.8,161.2],[256.9,167],[258.9,172.7],[261,178.4],[263,184],[264.9,189.4],[266.5,194.4],[267.6,198.8],[268.4,203],[268.8,207.7],[268.9,212.7],[268.8,217.5],[268.3,222.3],[267.6,227.2],[266.6,231.8],[265.4,236],[263.6,240.7],[261.5,245.8],[259.3,250.5],[257.3,254.3],[255.1,257.5],[252.3,260.9],[248.8,264.6],[244.9,268.4],[241.2,271.8],[237.3,274.9],[233.3,277.8],[229.2,280.5],[224.9,282.8],[220.4,285.1],[215.8,287.1],[211.1,288.8],[206.2,290.3],[201,291.7],[195.6,293],[190,294.3],[184.3,295.5],[178.6,296.7],[172.8,297.8],[167,298.9],[161.1,300],[155.3,301.1],[149.5,302.2],[143.6,303.2],[137.8,304.3],[131.9,305.3],[126,306.3],[120.2,307.3],[114.3,308.2],[108.5,309.2],[102.6,310.1],[96.8,311],[90.9,311.8],[85.1,312.6],[79.3,313.4],[73.6,314.1],[67.9,314.8],[62.3,315.3],[56.7,315.8],[51.1,316],[45.4,316.2],[39.7,316.4],[34.4,316.3],[29.4,316.1],[24.5,315.6],[19.4,314.8],[14.1,313.8],[8.9,312.6],[3.7,311.2],[-1.2,309.7],[-6,308],[-10.8,306],[-15.6,303.8],[-20.4,301.3],[-25.2,298.7],[-30,296],[-34.6,293.2],[-38.9,290.3],[-42.6,287.5],[-45.8,284.7],[-48.9,281.4],[-52.4,277.3],[-56.2,272.7],[-59.8,268.2],[-62.9,264.2],[-65.5,260.3],[-68,256],[-70.4,251.3],[-72.9,246.3],[-75.2,241.3],[-77.2,236.4],[-78.9,231.8],[-80.4,227],[-81.6,222],[-82.7,216.8],[-83.6,211.4],[-84.4,206.1],[-85,200.9],[-85.4,195.7],[-85.5,190.5],[-85.4,185.3],[-85.1,180.2],[-84.6,175.4],[-83.7,170.5],[-82.6,165.4],[-81.3,160.3],[-79.7,155.4],[-78,150.6],[-75.9,145.5],[-73.6,140.2],[-71.3,134.7],[-68.9,129.4],[-66.6,124.2],[-64.2,119.3],[-61.8,114.7],[-59.3,110.4],[-56.4,106.1],[-53.2,101.5],[-49.8,96.9],[-46.4,92.3],[-42.8,87.6],[-39.1,82.8]],
        ],
        clotures: [], haies: [],
        boites: [bo("stand", 582, 38, 232, 14, 7, 1), bo("tribune", 690, -37, 84, 9, 6, -1), bo("tribune", 560, -36, 110, 7, 4, -1), bo("local", 455, -14.5, 5, 3, 3, -1), bo("local", 760, -14.5, 3, 3, 3, -1)],
        stands: [...L(680, 15.7), Math.atan2(0.6886, 0.7252)],
        // Paddock derrière le début des stands : on y entre de la voie, on traverse la pompe ou l'atelier.
        services: { station: [...L(400, 45), Math.atan2(0.6886, 0.7252) + Math.PI / 2], garage: [...L(426, 45), Math.atan2(0.6886, 0.7252) + Math.PI / 2] },
      };
    })(),
  },
};

const arr4 = (v: number) => Math.round(v * 1e4) / 1e4;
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
  const longer = (s0: number, s1: number, d: number): LigneAbord => { const n = points.length, l: LigneAbord = []; for (let s = s0; s <= s1; s += 4) { const i = Math.round(s / 2) % n, p = points[i], q = points[(i + 1) % n], L = Math.hypot(q.x - p.x, q.z - p.z), e = d + Math.sign(d) * demi[i]; l.push([p.x - ((q.z - p.z) / L) * e, p.z + ((q.x - p.x) / L) * e]); } return l; };
  const plat = (l: LigneAbord) => l.flatMap(([x, z]) => [Math.round(x * 10), Math.round(z * 10)]);
  return {
    pneus: [...a.pneus, ...(a.lelong ?? []).map(([s0, s1, d]) => longer(s0, s1, d))].map((l) => ecarter(l, 4)), barrieres: a.barrieres.map((l) => ecarter(l, 4)), rails: a.rails.map(plat), clotures: a.clotures.map(plat), haies: a.haies.map(plat),
    annexes: [["asphalte", 6, plat(a.sortie)], ["asphalte", 6, plat(a.entree)], ...a.annexes.map(([g, la, l]): AbordsCircuit["annexes"][number] => [g, la, plat(l)])],
    nappes: a.nappes.map(([g, l]) => [g, plat(l)]), entree: plat(a.entree), sortie: plat(a.sortie), ...(a.vert ? { vert: true } : {}), ...(a.paille ? { paille: true } : {}),
    ...(a.services ? { services: { station: a.services.station.map(arr4), garage: a.services.garage.map(arr4) } as AbordsCircuit["services"] } : {}),
    boites: a.boites, stands: a.stands.map((v) => Math.round(v * 1e4) / 1e4) as AbordsCircuit["stands"],
  };
}

/** Voies d'accès et bâtiments remarquables d'un profil, au format du tracé. */
function composerLieux(profil: Profil): Pick<TraceCircuit, "acces" | "monuments" | "publics"> {
  const acces = profil.acces?.map((l) => l.flatMap(([x, z]) => [Math.round(x * 10), Math.round(z * 10)])), m = [...(profil.monuments ?? [])], r = profil.remparts;
  if (r) for (let i = 1; i < r.pts.length; i++) { const [[ax, az], [bx, bz]] = [r.pts[i - 1], r.pts[i]]; m.push(["courtine", (ax + bx) / 2, (az + bz) / 2, Math.round((Math.atan2(bz - az, bx - ax) * 180) / Math.PI), arr4(Math.hypot(bx - ax, bz - az)), 1.8, r.h]); }
  return { ...(acces ? { acces } : {}), ...(m.length ? { monuments: m } : {}), ...(profil.publics ? { publics: profil.publics } : {}) };
}

/** Reporte les abords et les bois ajoutés d'un profil dans la carte déjà construite, sans extrait ni relief. */
function majAbords(profil: Profil, sortie: string) {
  const lire = <T>(f: string) => JSON.parse(fs.readFileSync(path.join(sortie, f), "utf8")) as T;
  const index = lire<IndexReel>("index.json"), trace = lire<TraceCircuit>("circuit.json"), c = lireTrace(trace), { e: OE, n: ON } = index.origine;
  const abords = composerAbords(profil, c.points, c.demi); if (abords) trace.abords = abords;
  Object.assign(trace, composerLieux(profil));
  const iDe = (m: number) => Math.round(m / c.pas) % c.points.length; trace.ligne = iDe(profil.ligne); trace.secteurs = profil.secteurs.map(iDe);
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
const mesure = [...ys]; ys = fin(ys, 8); ds = gauss(ds.map((d) => borne(d, P.ancien ? -0.045 : -0.17, P.ancien ? 0.045 : 0.17)), 9);
const rms = Math.sqrt(ys.reduce((s, y, i) => s + (pont[i] ? 0 : (y - mesure[i]) ** 2), 0) / N);
for (const c of cuv) {
  const v = Array.from({ length: c.i1 - c.i0 + 1 }, (_, k) => { const i = c.i0 + k; let a = 0, b = 0; for (let d = c.d0; d <= c.d1; d += 0.3) { const q = d - c.d0, y = sol(X[i] - T[i][1] * d * c.cote, Z[i] + T[i][0] * d * c.cote) - ys[i] - ds[i] * d * c.cote; a += q * q; b -= q * y; } return borne(b / a, 0, 0.4); }), n = v.length;
  c.pente = v.map((_, k) => { let s = 0, p = 0; for (let j = -6; j <= 6; j++) { const w = Math.exp(-(j * j) / 8); s += w * (v[borne(k + j, 0, n - 1)]); p += w; } return Math.round((s / p) * Math.min(1, k / 8, (n - 1 - k) / 8) * 1000); });
}

// ----- Occupation du sol, bâtiments, passerelles -----
const tuiles = new Set<string>(); for (let i = 0; i < N; i += 20) for (let a = -P.marge; a <= P.marge; a += 200) for (let b = -P.marge; b <= P.marge; b += 200) if (Math.hypot(a, b) <= P.marge) tuiles.add(`${Math.floor((X[i] + a + OE) / 1000)}_${Math.floor((ON - Z[i] - b) / 1000)}`);
const NC = P.cote * 100, raster = new Uint8Array(NC * NC).fill(P.ancien ? codes.champ : codes.pre), D = (P.cote * 1000) / 2;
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
  const c = Math.cos(cap), s = Math.sin(cap), u = p.map(([x, z]) => x * c + z * s), v = p.map(([x, z]) => -x * s + z * c), u0 = Math.min(...u), u1 = Math.max(...u), v0 = Math.min(...v), v1 = Math.max(...v), l = u1 - u0, q = v1 - v0; if (l * q < 45 || l > 120 || (P.ancien && l * q > 420)) continue;
  const um = (u0 + u1) / 2, vm = (v0 + v1) / 2, x = um * c - vm * s, z = um * s + vm * c, g = pres(x, z, 420); if (g.i < 0 || g.d < demi[g.i] + 7 + Math.hypot(l, q) / 2) continue;
  const grand = l * q > 420, etages = Number(e.tags["building:levels"]) || 0, style = grand || /industrial|warehouse|farm|barn|garage|hangar/.test(e.tags.building) ? 2 : etages > 3 ? 1 : 0, h = Number.parseFloat(e.tags.height) || (etages ? etages * 2.8 + 0.4 : style === 2 ? 6.5 : 5.6);
  const E = Math.floor((x + OE) / 1000), n = Math.floor((ON - z) / 1000), k = `${E}_${n}`; if (!tuiles.has(k)) continue; let t = batis.get(k); if (!t) batis.set(k, (t = [])); t.push(Math.round((x + OE - E * 1000) * 10), Math.round((z + n * 1000 + 1000 - ON) * 10), Math.round((cap * 180) / Math.PI), Math.round(l * 10), Math.round(q * 10), Math.round(borne(h, 3, 20) * 10), style); nbBat++;
}
const ponts: TraceCircuit["ponts"] = [];
for (const e of osm) if (!P.ancien && e.type === "way" && e.tags.bridge && e.tags.highway && e.tags.highway !== "raceway") { const p = enXZ(e.geometry!); for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), m = Math.max(1, Math.round(l)); let fait = false; for (let k = 0; k <= m && !fait; k++) { const x = p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * k) / m, z = p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * k) / m, g = pres(x, z, 1.2); if (g.i >= 0 && !pont[g.i]) { ponts.push([+X[g.i].toFixed(1), +Z[g.i].toFixed(1), +Math.atan2(p[i][0] - p[i - 1][0], -(p[i][1] - p[i - 1][1])).toFixed(3), Math.round(demi[g.i] * 2 + 16), /path|foot|track/.test(e.tags.highway) ? 3 : 8, +(ys[g.i] + 6.2).toFixed(1)]); fait = true; } } if (fait) break; } }

const abords = composerAbords(P, X.map((x, i) => ({ x, z: Z[i] })), demi);

// ----- Écriture -----
const ecarts = (v: number[]) => v.map((q, i) => (i ? q - v[i - 1] : q)), mm = [X, Z, ys].map((v) => v.map((q) => Math.round(q * 1000))), dd = mm.map((v) => v.map((q, i) => (i === 0 ? q : i === 1 ? q - v[0] : q - 2 * v[i - 1] + v[i - 2])));
const trace: TraceCircuit = {
  v: 1, pts: Array.from({ length: N * 3 }, (_, k) => dd[k % 3][Math.floor(k / 3)]), devers: ecarts(ds.map((d) => Math.round(d * 1000))), demi: ecarts(demi.map((d) => Math.round(d * 100))),
  cuvettes: cuv.map(({ i0, i1, cote, d0, d1, pente }) => ({ i0, i1, cote, d0, d1, pente })), portions: P.portions.map(([s, nom, v]) => [iDe(s), nom, v]), ligne: iDe(P.ligne), secteurs: P.secteurs.map(iDe),
  aires: P.aires.map(({ genre, s, cote, nom }) => ({ genre, i: iDe(s), cote, nom })), ponts, ...(abords ? { abords } : {}), ...composerLieux(P),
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
