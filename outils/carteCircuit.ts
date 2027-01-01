// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Construit une carte de circuit réel : tracé et abords OpenStreetMap, relief laser public au pas de 1 m.
 *   node outils/extraitOsm.ts <extrait régional.osm.pbf> <sud,ouest,nord,est> <cache>/osm.json
 *   node outils/carteCircuit.ts [--profil=eifel|vermandois|tardenois|vesle|rouvraie] [--telecharger] <cache> [dossier de sortie]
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
