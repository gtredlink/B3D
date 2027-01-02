// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Générateur procédural de la Grande Île d'Azur (24 × 24 km, plus de 300 km de routes ; autres mondes ~11 × 11 km, ~100 km) :
 * Port-Azur, Autodrome d'Azur, autoroute A1, Grand Viaduc, col alpin,
 * canyon ocre, spéciale gravier, piste terre, stations, garages et points relais.
 */
import { type Assouplie, assouplir, estPlaisir, pointsAssouplis, tracerPlaisir } from "./plaisir.ts";
import { ASSOUPLIES } from "./droitesTraces.ts";
import { COURBES } from "./courbesTraces.ts";
import { ouvrirParapets } from "./parapets.ts";
import { ROUTES_PLAISIR } from "./plaisirTraces.ts";
import { coupesLisses, pointLisse } from "./arrondi.ts";
import { COURONNE, type Pelouse, pelouseDe } from "./pelouse.ts";
import { habillerGarages, type IdEnseigne } from "../enseignes.ts";
import { GARDE_GRAVIER, placeGrille, SolKarting } from "./karting.ts";
import { altitudePiste, COURBURE_VIBREUR, creuxPiste, DEMI_ACCES, JEU_ACCES, LARGEUR_VIBREUR, portailAcces, railsCircuit, railsPoses, surAcces } from "./circuit.ts";
import { brasA, estRevetu, hauteurPlateau, trianglesCarrefour } from "./carrefours.ts";
import { RECUL_LIGNE } from "./feux.ts";
import { centreObstacle, testerObstacle, type Obstacle } from "../chocs.ts";
import { obstaclesParc, type Parc } from "../parcs.ts";
import { obstaclesConcession, succursales, type Vendeur, vendeursPour } from "../concessions.ts";
import { marquerAnciennes } from "../fourgonsAd.ts";
import { obstaclesGarage, type Garage } from "../garage.ts";
import { MOTOS } from "../motos.ts";
import { VOITURES_EN_VENTE } from "../voitures.ts";
import { tenue, terrainDe } from "../physique/terrains.ts";
import { ansePour, creuser, sableEn } from "./rivages.ts";
import { equilibrer, implanter, implanterTardifs } from "./implantations.ts";
import { PLAGES_SAUVAGES, EQUIPEMENTS_LITTORAL, PORT_MIMOSA, tracerLittoral } from "./littoral.ts";
import { creerIle, EQUIPEMENTS_ILE, estIle, RAYON_ILE, tracerCourbelande } from "./ileDepartementale.ts";
import { creerTerresNouvelles, DEMI_TERRES_NOUVELLES, EQUIPEMENTS_LOINTAINS, tracerTerresNouvelles, type TraceLointain, type Traceur } from "./terresNouvelles.ts";
import { EMPRISE_LIEU, type GenreLieu, type LieuTaxi, obstaclesLieu } from "../lieux.ts";
import { filesSeules, estRueUrbaine, riveDe, voieLente, voiesParSens } from "./largeurs.ts";
import { type AireAutoroute, amenagerAires, poserSeparations, type Separations } from "./aires.ts";
import { amenagerAutoroutes, RIVE_AUTOROUTE, SURLARGEUR } from "./autoroutes.ts";
import { RAYON_BOSSE, adoucirAxe, arrondirProfil, deversAutoroute } from "./courbes.ts";
import { DEMI_ILOT, longIlot } from "./explo/peages.ts";
import { demiTube, HAUT_TUBE, sommet } from "./explo/tunnels.ts";
import { auNoeud, limiteLegale, qualifierRoutes, remonterAutoroute } from "./limites.ts";
import { brasPays, localiteDevant, posesPays } from "./panneauxPays.ts";
import { brasCedants, creerMasque, distancesRoutieres, gabaritPanneau, nomTechnique } from "./signalisation.ts";
import { GENRES_MAILLAGE, MAILLAGE, type Maillage } from "./maillage.ts";
import type { PointRelais } from "../livraisons.ts";
import { borne, lisse, melange } from "../physique/maths.ts";
import type { Sol } from "../physique/vehicule.ts";
import { obstaclesStation, type Station } from "../stations.ts";
import { type Borne, obstaclesBorne, RESEAUX } from "../recharge.ts";
import { implanterBornes, type PoseBorne, relireBornes } from "./bornes.ts";
import { BORNES_POSEES } from "./bornesPosees.ts";
import type { BatimentMonde, Biome, Carte, DecorRoutier, DonneesMonde, NoeudMonde, PlanteMonde, PointDepart, PointRoute, SurfaceRoute, SegmentRail, SchemaCarrefour, TronconRoute, TypePanneau } from "./types.ts";
import { RAILS_POSES } from "./railsPoses.ts";
import { ecartMats } from "./types.ts";

export interface PresetMonde {
  id: string;
  nom: string;
  graine: number;
}

/** Courbure (1/m) à partir de laquelle un virage est annoncé : rayon de 110 m. */
const COURBURE_ANNONCEE = 1 / 110;

/** Une seule grande carte, qu'on agrandit ; le générateur reste capable d'autres graines, ce que les tests vérifient. */
export const MONDES_PRETS: readonly PresetMonde[] = [
  { id: "azur", nom: "Grande Île d'Azur", graine: 42 },
];

export const RAYON_MONDE = 5500;
/** Croisements de Port-Azur réglés par des feux : Ouest, Centre-Ville, Avenue des Pins, Boulevard Maritime. */
const CARREFOURS_A_FEUX = new Set([3, 4, 5, 7]);
/**
 * Demi-côté du monde étendu (24 × 24 km) : île d'origine au centre, terres de l'Est et du Nord (dans un premier carré de
 * 18,8 km), puis terres lointaines (`terresNouvelles.ts`), le tout relié par des ponts.
 */
export const RAYON_ETENDU = 12_000;
const RAYON_PROCHE = 9400;
/** Jusqu'où le monde est construit. Chaque étape garde la précédente à l'identique : 0 île d'origine, 1 terres proches, 2 terres lointaines, 3 île des départementales. */
type Etape = 0 | 1 | 2 | 3;
/** Rue de ville (Port-Azur « ville- », Saint-Clair « ville2- ») : trottoirs, lampadaires, arbres, passages piétons. */
export { estRueUrbaine };
export const ALTITUDE_VILLE = 20.0;

/** Emprise rectangulaire de l'esplanade urbaine de Port-Azur (en coordonnées monde, centrée sur la grille). */
export interface ZoneRect {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

export function empriseVille(donnees: Pick<DonneesMonde, "noeuds" | "reel" | "explo">): ZoneRect {
  if (donnees.reel || donnees.explo) return { xMin: 1e7, xMax: 1e7, zMin: 1e7, zMax: 1e7 }; // pas d'esplanade
  const n0 = donnees.noeuds[0];
  const n8 = donnees.noeuds[8];
  if (!n0 || !n8) return { xMin: -660, xMax: 660, zMin: 560, zMax: 1840 };
  const marge = COURONNE;
  return {
    xMin: Math.min(n0.x, n8.x) - marge,
    xMax: Math.max(n0.x, n8.x) + marge,
    zMin: Math.min(n0.z, n8.z) - marge,
    zMax: Math.max(n0.z, n8.z) + marge,
  };
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function creerBruit(seed: number) {
  const rng = mulberry32(seed);
  const perm = new Uint8Array(512);
  const vals = new Float32Array(256);
  for (let i = 0; i < 256; i++) { perm[i] = i; vals[i] = rng() * 2 - 1; }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = perm[i]; perm[i] = perm[j]; perm[j] = tmp;
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];

  const hash = (ix: number, iz: number) => vals[perm[(perm[ix & 255] + (iz & 255)) & 255]];
  const bruit2 = (x: number, z: number) => {
    const ix = Math.floor(x), iz = Math.floor(z);
    let fx = x - ix, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx);
    fz = fz * fz * (3 - 2 * fz);
    const a = hash(ix, iz), b = hash(ix + 1, iz);
    const c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
    return melange(melange(a, b, fx), melange(c, d, fx), fz);
  };
  const fbm = (x: number, z: number, octaves = 4) => {
    let s = 0, amp = 0.5, freq = 1, norm = 0;
    for (let i = 0; i < octaves; i++) {
      s += amp * bruit2(x * freq, z * freq);
      norm += amp;
      amp *= 0.5;
      freq *= 2.02;
    }
    return s / norm;
  };
  return { fbm, bruit2 };
}

/** Crée le relief multi-biomes continu de l'île (~121 km²) avec plateau plat urbain, Autodrome et baie du Viaduc. */
function creerRelief(graine: number, etape: Etape = 0) {
  const { fbm, bruit2 } = creerBruit(graine);
  const offX = (graine % 17) * 1.3;
  const offZ = ((graine * 7) % 19) * 1.1;

  const baieX = -1900, baieZ = 2850;

  const hauteurNaturelle = (x: number, z: number): number => {
    const r = Math.hypot(x, z);
    const warp = fbm(x * 0.00032 + offX, z * 0.00032 + offZ, 3) * 440;
    const cote = 1 - lisse(4450, 5150, r + warp);
    if (cote <= 0) return -16;

    const base = 24 + 28 * fbm(x * 0.00055 + offX, z * 0.00055 - offZ, 4);

    // Massif alpin au Nord-Est (pics jusqu'à ~520 m, neige > 375 m)
    const dMont = Math.hypot(x - 2200, z + 2550);
    const envMont = (1 - lisse(380, 2750, dMont + warp * 0.35)) ** 1.35;
    const mont = envMont > 0 ? envMont * 490 * (0.68 + 0.56 * Math.abs(fbm(x * 0.00095 - offZ, z * 0.00095 + offX, 4))) : 0; // hors du massif, aucun bruit à calculer

    // Plateau canyon ocre au Nord-Ouest (140..220 m)
    const dCan = Math.hypot(x + 2650, z + 1650);
    const envCan = 1 - lisse(420, 2050, dCan + warp * 0.30);
    const brutCan = envCan > 0 ? 148 + 56 * fbm(x * 0.0012 + 3, z * 0.0012 - 2, 3) : 0;
    const canyon = envCan * (brutCan + Math.sin(brutCan * 0.14) * 5);

    // Collines boisées à l'Est (75..150 m)
    const dFor = Math.hypot(x - 3100, z + 150);
    const envFor = 1 - lisse(350, 2100, dFor);
    const foret = envFor > 0 ? envFor * (92 + 48 * bruit2(x * 0.0011 + 5, z * 0.0011 + 1)) : 0;

    // Plateau urbain parfaitement plat pour Port-Azur (centré en 0, 1200)
    const dVille = Math.hypot(x * 0.92, (z - 1200) * 0.95);
    const envVille = 1 - lisse(820, 1450, dVille);

    // Plateau vallonné doux pour l'Autodrome d'Azur (centré en 2150, 2350)
    const dCirc = Math.hypot((x - 2150) * 0.9, (z - 2350) * 1.1);
    const envCirc = 1 - lisse(620, 1050, dCirc);

    // Baie côtière au Sud-Ouest (creusée sous la mer pour le Grand Viaduc)
    const dBaie = Math.hypot((x - baieX) * 0.85, (z - baieZ) * 1.15);
    const envBaie = 1 - lisse(320, 920, dBaie);

    let h = base + mont + canyon + foret * (1 - envMont * 0.52);
    if (envCirc > 0) h = melange(h, 24 + 9 * bruit2(x * 0.0018, z * 0.0018), envCirc * 0.90);
    h = melange(h, ALTITUDE_VILLE, envVille * 0.98);
    h = melange(-14, h, cote);
    h -= envBaie * (h + 12.0);
    return h;
  };

  const lireBiome = (x: number, z: number, y = hauteurNaturelle(x, z)): Biome => {
    if (y <= 0.4) return "mer";
    if (y < 16) return "cote";
    if (y > 375) return "neige";
    if (y > 230) return "montagne";
    if (x < -900 && z < 450 && y > 85) return "canyon";
    if (x > 950 && y > 48) return "foret";
    return "plaine";
  };

  if (!etape) return { hauteurNaturelle, lireBiome };

  // ===== Terres nouvelles, au-delà de 5,6 km du centre : l'île d'origine est strictement inchangée en deçà =====
  const terres = (x: number, z: number): number => {
    const garde = lisse(5600, 5900, Math.hypot(x, z));
    let h = -16;
    // Terres de l'Est : plaine de Saint-Clair, vallée des Vergers, lac Bleu, collines de la corniche
    {
      const q = Math.hypot((x - 7400) / 1900, (z + 500) / 4300) + 0.07 * bruit2(x * 0.002 + 9, z * 0.002 - 4);
      if (q < 1) {
        const e = (1 - lisse(0.74, 1, q)) * garde;
        let b = 33 + 22 * fbm(x * 0.0009 + offX + 20, z * 0.0009 - offZ, 3) + 80 * Math.max(0, fbm(x * 0.0006 - 7, z * 0.0006 + 3, 3)) * lisse(7700, 8700, x)
          + 66 * Math.exp(-(((x - 8480) / 430) ** 2)) * (1 - lisse(700, 1700, z)) * lisse(-3700, -2700, z); // falaise de la corniche
        b = melange(b, 19 + 1.5 * bruit2(x * 0.004, z * 0.004), 0.92 * (1 - lisse(650, 1150, Math.hypot(x - 7350, z - 900))));
        b = melange(b, 21 + 2 * bruit2(x * 0.004 + 3, z * 0.004), 0.8 * (1 - lisse(350, 750, Math.hypot(x - 7450, (z + 450) * 0.6))));
        b -= (1 - lisse(250, 520, Math.hypot(x - 7800, z + 2150))) * (b + 5);
        h = Math.max(h, melange(-14, b, e));
      }
    }
    // Massif du Nord : crête est-ouest, selle du Col du Nord
    {
      const nx = (x + 1200) / 4300, q = Math.hypot(nx, (z + 7200) / 1900) + 0.06 * bruit2(x * 0.0017 - 5, z * 0.0017 + 8);
      if (q < 1) {
        const e = (1 - lisse(0.74, 1, q)) * garde;
        const crete = Math.exp(-(((z + 7450) / 560) ** 2)), selle = 0.55 + 0.45 * lisse(150, 1700, Math.abs(x + 1500));
        const b = 28 + 16 * fbm(x * 0.0009 - offX, z * 0.0009 + 11, 3)
          + 300 * crete * selle * (1 - lisse(0.45, 0.95, Math.abs(nx))) * (0.72 + 0.5 * Math.abs(fbm(x * 0.0011 + 3, z * 0.0011 - 6, 3)));
        h = Math.max(h, melange(-14, b, e));
      }
    }
    // Île aux Mouettes, au sud-ouest
    {
      const q = Math.hypot(x + 5350, z - 3900) / 900 + 0.08 * bruit2(x * 0.003 + 1, z * 0.003 + 6);
      if (q < 1) {
        const e = (1 - lisse(0.72, 1, q)) * garde;
        h = Math.max(h, melange(-14, 20 + 42 * Math.max(0, 1 - q * 1.25) + 8 * fbm(x * 0.0015, z * 0.0015 + 2, 3), e));
      }
    }
    return h;
  };
  const loin = etape > 1 ? creerTerresNouvelles(fbm, bruit2) : null, courbes = etape > 2 ? creerIle(fbm, bruit2) : null;
  const hauteurEtendue = (x: number, z: number): number => {
    if (x * x + z * z < 5600 * 5600) return hauteurNaturelle(x, z);
    const h = x > -6500 && x < 9500 && z > -9300 && z < 5000 ? terres(x, z) : -16; // boîte des terres proches
    const g = loin && h < 0 && x * x + z * z > 5900 * 5900 ? Math.max(h, loin.hauteur(x, z)) : h;
    return courbes && g < 0 ? Math.max(g, courbes.hauteur(x, z)) : g;
  };
  const lireBiomeEtendu = (x: number, z: number, y = hauteurEtendue(x, z)): Biome => {
    if (y < 5 || x * x + z * z < 5600 * 5600) return lireBiome(x, z, y);
    const c = courbes?.biome(x, z, y); if (c) return c;
    // Terres lointaines : la campagne descend jusqu'à la plage, même dans les pays bas.
    const b = loin && terres(x, z) < 0 ? loin.biome(x, z, y) : null; if (b) return b;
    if (y < 16) return lireBiome(x, z, y);
    if (z < -5000) return y > 285 ? "neige" : y > 185 ? "montagne" : y > 44 ? "foret" : "plaine"; // massif du Nord
    return y > (x > 0 ? 47 : 34) ? "foret" : "plaine";
  };
  return { hauteurNaturelle: hauteurEtendue, lireBiome: lireBiomeEtendu, nomTerre: (x: number, z: number) => courbes?.nom(x, z) ?? (loin && terres(x, z) < 0 ? loin.nom(x, z) : null) };
}

interface SpecRoute {
  id: string;
  nom: string;
  zone: string;
  noeudDepart: number;
  noeudArrivee: number;
  controle: [number, number][];
  largeur: number;
  voies: number;
  vmax: number;
  surface: SurfaceRoute;
  importance: number;
  niveau?: number;
  hauteurViaduc?: number;
  /** Le tablier ne monte qu'après le palier de carrefour (ponts des terres nouvelles). */
  bosseHorsPalier?: boolean;
  sensUnique?: boolean;
  /** Profil en long imposé entre les altitudes des deux nœuds (paliers en mètres à chaque bout), sans suivre le relief. */
  profil?: { palierA: number; palierB: number };
  /** Points fantômes avant le départ et après l'arrivée : tangente commune avec le tronçon voisin d'un même axe. */
  avant?: [number, number];
  apres?: [number, number];
  /** Autoroute : rayon visé (m) quand la place manque pour celui du 130, puis tracé en plan déjà adouci. */
  rayonVise?: number;
  trace?: [number, number][];
}

/** Pente longitudinale maximale visée selon le type de voie. */
export function penteMaxRoute(r: { id: string; voies: number; surface: SurfaceRoute; niveau?: number }): number {
  if (r.id.startsWith("ville-")) return 0.001;
  if (r.id.startsWith("circuit-")) return 0.06;
  if ((r.niveau ?? 0) !== 0) return 0.085;
  if (r.voies >= 4) return 0.08;
  if (r.surface === "terre") return 0.14;
  return 0.125;
}

/** Polyline Catmull-Rom fine passant par les nœuds et les points de contrôle. */
function tracerPlan(spec: SpecRoute, nA: NoeudMonde, nB: NoeudMonde): [number, number][] {
  if (spec.trace) return spec.trace;
  const ptsCtrl: [number, number][] = [[nA.x, nA.z], ...spec.controle, [nB.x, nB.z]];
  const fin: [number, number][] = [];
  const kMax = ptsCtrl.length - 1;
  for (let i = 0; i < kMax; i++) {
    const p1 = ptsCtrl[i];
    const p2 = ptsCtrl[i + 1];
    const p0 = i === 0 ? (spec.avant ?? p1) : ptsCtrl[i - 1];
    const p3 = i + 2 > kMax ? (spec.apres ?? p2) : ptsCtrl[i + 2];
    const dist = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const sub = Math.max(8, Math.ceil(dist / 14));
    // Tangentes de Catmull-Rom bornées à la longueur du segment : aucun rebroussement entre points de contrôle inégalement espacés
    let m1x = (p2[0] - p0[0]) / 2, m1z = (p2[1] - p0[1]) / 2, m2x = (p3[0] - p1[0]) / 2, m2z = (p3[1] - p1[1]) / 2;
    const l1 = Math.hypot(m1x, m1z), l2 = Math.hypot(m2x, m2z);
    if (l1 > dist) { m1x *= dist / l1; m1z *= dist / l1; }
    if (l2 > dist) { m2x *= dist / l2; m2z *= dist / l2; }
    for (let j = 0; j < sub; j++) {
      const t = j / sub, t2 = t * t, t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
      fin.push([h00 * p1[0] + h10 * m1x + h01 * p2[0] + h11 * m2x, h00 * p1[1] + h10 * m1z + h01 * p2[1] + h11 * m2z]);
    }
  }
  fin.push([nB.x, nB.z]);
  return fin;
}

function longueurPlan(fin: [number, number][]): number {
  let l = 0;
  for (let i = 1; i < fin.length; i++) l += Math.hypot(fin[i][0] - fin[i - 1][0], fin[i][1] - fin[i - 1][1]);
  return l;
}

/** Lacets réguliers entre deux nœuds, d'amplitude nulle aux extrémités. */
function lacetsEntre(a: NoeudMonde, b: NoeudMonde, nb: number, amp: number, gigue?: () => number): [number, number][] {
  const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
  const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
  const pts: [number, number][] = [];
  for (let i = 1; i <= nb; i++) {
    const t = i / (nb + 1);
    const cote = i % 2 === 0 ? 1 : -1;
    const am = (amp + (gigue ? gigue() : 0)) * Math.sin(t * Math.PI) ** 0.7;
    pts.push([a.x + ux * len * t + nx * cote * am, a.z + uz * len * t + nz * cote * am]);
  }
  return pts;
}

const RAYON_PLATEAU_DEFAUT = 12;

/**
 * Rééchantillonne le tracé en plan puis calcule le profil en long : palier horizontal sur le rayon de chaque
 * carrefour, relief lissé le long de l'axe, pente plafonnée (raccordée progressivement après le palier).
 */
function construireTroncon(
  spec: SpecRoute,
  nA: NoeudMonde,
  nB: NoeudMonde,
  hauteurMnt: (x: number, z: number) => number,
  pas = 5.5,
  larges = true,
): TronconRoute {
  const fin = tracerPlan(spec, nA, nB);
  const cumul = [0];
  for (let i = 1; i < fin.length; i++) {
    cumul.push(cumul[i - 1] + Math.hypot(fin[i][0] - fin[i - 1][0], fin[i][1] - fin[i - 1][1]));
  }
  const total = cumul[cumul.length - 1];
  const nb = Math.max(8, Math.round(total / pas));
  const step = total / nb;
  const pts: PointRoute[] = [];
  let k = 0;
  for (let i = 0; i <= nb; i++) {
    const s = i * step;
    while (k < cumul.length - 2 && cumul[k + 1] < s) k++;
    const seg = cumul[k + 1] - cumul[k] || 1;
    const t = borne((s - cumul[k]) / seg, 0, 1);
    const x = melange(fin[k][0], fin[k + 1][0], t);
    const z = melange(fin[k][1], fin[k + 1][1], t);
    pts.push({ x, z, y: 0, tx: 0, tz: -1, courbure: 0, devers: 0, s });
  }

  const n = pts.length;
  const ys = new Float64Array(n);
  const niveau = spec.niveau ?? 0;
  const estVille = spec.id.startsWith("ville-");
  const rpA = Math.min(nA.rayon ?? RAYON_PLATEAU_DEFAUT, total * 0.3);
  const rpB = Math.min(nB.rayon ?? RAYON_PLATEAU_DEFAUT, total * 0.3);

  if (estVille) {
    ys.fill(ALTITUDE_VILLE);
  } else if (niveau > 0) {
    const hMil = spec.hauteurViaduc ?? 30;
    for (let i = 0; i < n; i++) {
      const t = spec.bosseHorsPalier ? borne((pts[i].s - rpA) / (total - rpA - rpB), 0, 1) : i / (n - 1);
      const lin = melange(nA.y, nB.y, lisse(rpA, total - rpB, pts[i].s));
      ys[i] = lin + Math.sin(t * Math.PI) ** 2 * Math.max(0, hMil - lin);
    }
  } else if (niveau < 0) {
    for (let i = 0; i < n; i++) ys[i] = melange(nA.y, nB.y, lisse(rpA, total - rpB, pts[i].s));
  } else if (spec.profil) {
    const dA = Math.max(rpA, spec.profil.palierA), dB = Math.max(rpB, spec.profil.palierB);
    for (let i = 0; i < n; i++) ys[i] = melange(nA.y, nB.y, lisse(dA, total - dB, pts[i].s));
  } else {
    // Relief moyen le long de l'axe : la route suit le terrain sans en épouser chaque bosse
    const brut = new Float64Array(n);
    for (let i = 0; i < n; i++) brut[i] = Math.max(5.5, hauteurMnt(pts[i].x, pts[i].z));
    const demiFen = Math.max(2, Math.round((spec.voies >= 4 ? 120 : 60) / step));
    const tmp = new Float64Array(n);
    let src = brut, dst = tmp;
    for (let pass = 0; pass < 2; pass++) {
      const cum = new Float64Array(n + 1);
      for (let i = 0; i < n; i++) cum[i + 1] = cum[i] + src[i];
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - demiFen), b = Math.min(n - 1, i + demiFen);
        dst[i] = (cum[b + 1] - cum[a]) / (b - a + 1);
      }
      src = dst;
      dst = new Float64Array(n);
    }
    ys.set(src);

    // Pente plafonnée : nulle sur les paliers de carrefour, raccordée sur ~35 m, puis limite du type de voie
    const cap = penteMaxRoute(spec);
    const maxDy = new Float64Array(n);
    for (let i = 1; i < n; i++) {
      const sm = (pts[i].s + pts[i - 1].s) / 2;
      const fA = lisse(rpA - 1, rpA + 36, sm), fB = lisse(rpB - 1, rpB + 36, total - sm);
      maxDy[i] = step * cap * Math.min(fA, fB);
    }
    const plafonner = () => {
      ys[0] = nA.y;
      for (let i = 1; i < n; i++) {
        if (ys[i] > ys[i - 1] + maxDy[i]) ys[i] = ys[i - 1] + maxDy[i];
        if (ys[i] < ys[i - 1] - maxDy[i]) ys[i] = ys[i - 1] - maxDy[i];
      }
      ys[n - 1] = nB.y;
      for (let i = n - 2; i >= 0; i--) {
        if (ys[i] > ys[i + 1] + maxDy[i + 1]) ys[i] = ys[i + 1] + maxDy[i + 1];
        if (ys[i] < ys[i + 1] - maxDy[i + 1]) ys[i] = ys[i + 1] - maxDy[i + 1];
      }
    };
    for (let pass = 0; pass < 6; pass++) plafonner();
    const liss = new Float64Array(n);
    for (let pass = 0; pass < 8; pass++) {
      liss.set(ys);
      for (let i = 1; i < n - 1; i++) {
        const y0 = liss[Math.max(0, i - 2)], y1 = liss[i - 1], y2 = liss[i], y3 = liss[i + 1], y4 = liss[Math.min(n - 1, i + 2)];
        ys[i] = (y0 + 4 * y1 + 6 * y2 + 4 * y3 + y4) / 16;
      }
    }
    for (let pass = 0; pass < 3; pass++) plafonner();
  }

  for (let i = 0; i < n; i++) {
    pts[i].y = ys[i];
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    pts[i].tx = dx / l;
    pts[i].tz = dz / l;
  }
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 3)], b = pts[Math.min(n - 1, i + 3)];
    const ds = Math.max(2, b.s - a.s);
    pts[i].courbure = (a.tx * b.tz - a.tz * b.tx) / ds;
  }

  if (!estRueUrbaine(spec.id)) { // rues à trottoirs : chaussée sans dévers
    const brutDev = pts.map((p) => (spec.voies >= 4 && larges ? deversAutoroute(p.courbure) : borne(-p.courbure * 2.2, -0.045, 0.045)));
    for (let i = 0; i < n; i++) {
      let sum = 0, c = 0;
      for (let j = -8; j <= 8; j++) {
        const idx = i + j;
        if (idx >= 0 && idx < n) { sum += brutDev[idx]; c++; }
      }
      const fondu = Math.min(lisse(rpA, rpA + 48, pts[i].s), lisse(rpB, rpB + 48, total - pts[i].s));
      pts[i].devers = (sum / c) * fondu;
    }
  }

  return {
    id: spec.id,
    nom: spec.nom,
    zone: spec.zone,
    points: pts,
    largeur: spec.largeur,
    voies: spec.voies,
    sensUnique: Boolean(spec.sensUnique),
    vitesseMax: spec.vmax,
    surface: spec.surface,
    niveau,
    importance: spec.importance,
    noeudDepart: spec.noeudDepart,
    noeudArrivee: spec.noeudArrivee,
  };
}

/** Champ de terrassement : rapproche le relief de l'altitude des routes voisines (vallées et remblais larges). */
const PAS_TERRASSE = 32;
/** Demi-côté de la grille à chaque étape : toujours 5792 m plus un nombre entier de mailles, donc mêmes sommets au centre. */
const DEMI_ORIGINE = 5792, DEMI_TERRASSES = [DEMI_ORIGINE, 9024, DEMI_ORIGINE + Math.ceil((DEMI_TERRES_NOUVELLES - DEMI_ORIGINE) / PAS_TERRASSE) * PAS_TERRASSE, DEMI_ORIGINE + Math.ceil((RAYON_ILE - DEMI_ORIGINE) / PAS_TERRASSE) * PAS_TERRASSE] as const;
const PORTEE_TERRASSE = 210;

function creerTerrassement(routes: TronconRoute[], hauteurBrute: (x: number, z: number) => number, DEMI_TERRASSE = DEMI_ORIGINE) {
  const N = Math.round((DEMI_TERRASSE * 2) / PAS_TERRASSE) + 1;
  // Pavés de 16 × 16 mailles, créés sous les routes seulement et calculés à la première lecture : ni le temps ni la
  // mémoire ne suivent la surface du monde, et un coin jamais visité ne coûte presque rien.
  const P = 16, NP = Math.ceil(N / P);
  interface Pave { sommeK: Float32Array; sommeKY: Float32Array; poids: Float32Array; plafond: Float32Array }
  const bruts: (Pave | null)[] = new Array(NP * NP).fill(null), deltas: (Float32Array | null)[] = new Array(NP * NP).fill(null);
  const pave = (a: number, b: number): Pave => {
    const k = (b >> 4) * NP + (a >> 4);
    return bruts[k] ??= { sommeK: new Float32Array(P * P), sommeKY: new Float32Array(P * P), poids: new Float32Array(P * P), plafond: new Float32Array(P * P).fill(Infinity) };
  };
  const rayonCell = Math.ceil(PORTEE_TERRASSE / PAS_TERRASSE);
  /** `avant` : anciennes altitudes d'une route déjà comptée ; seul l'écart est ajouté, là où elle a bougé. */
  const ajouter = (r: TronconRoute, avant?: Float64Array) => {
    const demi = r.largeur / 2;
    if (r.niveau > 0) {
      // Sous un ouvrage, le sol ne doit jamais atteindre le tablier
      for (const p of r.points) {
        const cx = Math.round((p.x + DEMI_TERRASSE) / PAS_TERRASSE), cz = Math.round((p.z + DEMI_TERRASSE) / PAS_TERRASSE);
        for (let a = cx - 2; a <= cx + 2; a++) for (let b = cz - 2; b <= cz + 2; b++) {
          if (a < 0 || b < 0 || a >= N || b >= N) continue;
          const { plafond } = pave(a, b), k = (b & 15) * P + (a & 15);
          if (p.y - 3.2 < plafond[k]) plafond[k] = p.y - 3.2;
        }
      }
      return;
    }
    const plein = demi + 30;
    for (let i = 0; i < r.points.length; i += 4) {
      const p = r.points[i], y = avant ? p.y - avant[i] : p.y; if (avant && y === 0) continue;
      const cx = Math.round((p.x + DEMI_TERRASSE) / PAS_TERRASSE), cz = Math.round((p.z + DEMI_TERRASSE) / PAS_TERRASSE);
      for (let b = Math.max(0, cz - rayonCell); b <= Math.min(N - 1, cz + rayonCell); b++) {
        const dz = b * PAS_TERRASSE - DEMI_TERRASSE - p.z, corde2 = PORTEE_TERRASSE * PORTEE_TERRASSE - dz * dz;
        if (corde2 <= 0) continue;
        const demiCorde = Math.sqrt(corde2), a1 = Math.min(N - 1, cx + rayonCell, Math.floor((p.x + demiCorde + DEMI_TERRASSE) / PAS_TERRASSE));
        let t: Pave | null = null, colonne = -1;
        for (let a = Math.max(0, cx - rayonCell, Math.ceil((p.x - demiCorde + DEMI_TERRASSE) / PAS_TERRASSE)); a <= a1; a++) {
          const dx = a * PAS_TERRASSE - DEMI_TERRASSE - p.x;
          const d2 = dx * dx + dz * dz;
          if (d2 >= PORTEE_TERRASSE * PORTEE_TERRASSE) continue;
          const d = Math.sqrt(d2);
          let w = 1;
          if (d > plein) { const u = (d - plein) / (PORTEE_TERRASSE - plein); w = 1 - u * u * (3 - 2 * u); }
          if (!t || a >> 4 !== colonne) { colonne = a >> 4; t = pave(a, b); deltas[(b >> 4) * NP + colonne] = null; }
          const kk = (w * w) / ((d + 6) * (d + 6)), k = (b & 15) * P + (a & 15);
          if (!avant) t.sommeK[k] += kk;
          t.sommeKY[k] += kk * y;
          if (w > t.poids[k]) t.poids[k] = w;
        }
      }
    }
  };
  for (const r of routes) ajouter(r);
  let ouvert = true;
  const calculer = (ip: number, t: Pave): Float32Array => {
    const delta = new Float32Array(P * P), a0 = (ip % NP) * P, b0 = Math.floor(ip / NP) * P;
    for (let k = 0; k < P * P; k++) {
      if (t.poids[k] <= 0 && t.plafond[k] === Infinity) continue;
      const h = hauteurBrute((a0 + (k & 15)) * PAS_TERRASSE - DEMI_TERRASSE, (b0 + (k >> 4)) * PAS_TERRASSE - DEMI_TERRASSE);
      let cible = t.poids[k] > 0 ? h + (t.sommeKY[k] / t.sommeK[k] - h) * t.poids[k] : h;
      if (cible > t.plafond[k]) cible = t.plafond[k];
      delta[k] = cible - h;
    }
    if (!ouvert) bruts[ip] = null;
    deltas[ip] = delta;
    return delta;
  };
  const lire = (a: number, b: number): number => {
    const ip = (b >> 4) * NP + (a >> 4), t = bruts[ip], d = deltas[ip] ?? (t ? calculer(ip, t) : null);
    return d ? d[(b & 15) * P + (a & 15)] : 0;
  };
  const hauteur = (x: number, z: number): number => {
    const fx = (x + DEMI_TERRASSE) / PAS_TERRASSE, fz = (z + DEMI_TERRASSE) / PAS_TERRASSE;
    const a = Math.floor(fx), b = Math.floor(fz);
    if (a < 0 || b < 0 || a >= N - 1 || b >= N - 1) return 0;
    const tx = fx - a, tz = fz - b;
    return melange(melange(lire(a, b), lire(a + 1, b), tx), melange(lire(a, b + 1), lire(a + 1, b + 1), tx), tz);
  };
  /** Ajoute les routes neuves et les retouches d'altitude sans refaire le reste, puis libère les sommes de travail. */
  const completer = (neuves: readonly TronconRoute[], retouches: ReadonlyMap<TronconRoute, Float64Array>) => {
    for (const [r, avant] of retouches) ajouter(r, avant);
    for (const r of neuves) ajouter(r);
    ouvert = false; for (let ip = 0; ip < bruts.length; ip++) if (deltas[ip]) bruts[ip] = null;
  };
  return { hauteur, completer };
}

/**
 * Génère une grande île ouverte cohérente (île d'origine : ~121 km² mer comprise, ~100 km de routes, 31 carrefours planaires) :
 * Port-Azur (plateau urbain plat 3×3), Autodrome d'Azur (circuit permanent), couronne autoroute A1 2×2 voies
 * posée sur le littoral, Grand Viaduc, galerie alpine, Col des Cimes en lacets, Canyon Ocre, spéciale gravier,
 * piste 4×4. Les nœuds sont posés sur le relief, les pentes sont plafonnées et le terrain est terrassé le long des routes.
 */
export interface OptionsMonde {
  /** Terre-plein central sur les 2×2 voies (chaussées élargies de 2,7 m, séparateur et coupures de demi-tour). */
  terrePlein?: boolean;
  /** `false` : autoroutes à chaussée unique et carrefours à niveau, comme avant les échangeurs (tests de comparaison). */
  autoroutes?: boolean;
  /** Aires d'autoroute à l'écart de la chaussée ; `false` : stations au bord, pour comparer. */
  aires?: boolean;
  /** Préparateurs et vendeurs d'occasion, posés en tout dernier ; `false` : le monde d'avant, pour comparer. */
  tardifs?: boolean;
  /** Bornes de recharge en bord de route ; `false` : aucune, pour comparer ; `eviter` : cherche les sites à l'écart de ces points au lieu de relire ceux rangés d'avance. */
  bornes?: false | { eviter: readonly { x: number; z: number; r: number }[]; poses: PoseBorne[] };
  /** Échangeur dénivelé à l'Échangeur Sud (N13) : l'A1 passe sur un pont, quatre bretelles à sens unique rejoignent un giratoire au sol. */
  echangeurs?: boolean;
  /** Terres nouvelles autour de l'île d'origine (défaut : le seul monde « azur »). `false` ne génère que l'île d'origine, « proche » s'arrête aux terres de l'Est et du Nord : à chaque fois à l'identique, ce que vérifient les tests. */
  etendue?: boolean | "proche";
  /** Petites routes de liaison des terres lointaines (défaut : celles de `maillageTraces.ts`). `false` : aucune. */
  maillage?: Maillage | false;
  /** Routes, station balnéaire et plages du littoral, posées après le maillage ; `false` : le monde d'avant, pour comparer. */
  littoral?: false;
  /** Départementales de campagne (« neuves ») et droites assouplies (« droites »), en tout dernier (`plaisir.ts`) ; `false` : le monde d'avant, pour comparer. */
  plaisir?: false | "neuves" | "droites";
  /** Légères courbures données aux longues droites et aux autoroutes ; `false` : le monde d'avant, pour comparer. */
  courbes?: false;
  /** Courbelande, l'île des départementales (`ileDepartementale.ts`) ; `false` : le monde d'avant, pour comparer. Absente aussi sans `plaisir`. */
  ile?: false | "relief";
}

/** Demi-largeur du terre-plein central et longueur d'une coupure de demi-tour. */
export const DEMI_TERRE_PLEIN = 1.5;
export const LONGUEUR_COUPURE = 14;

export function genererMonde(graine: number, id = `ile-${graine}`, nom = `Île #${graine}`, options: OptionsMonde = {}): DonneesMonde {
  const rng = mulberry32(graine + 101);
  const j = (amp: number) => (rng() - 0.5) * 2 * amp;
  const rngTerres = mulberry32(graine * 17 + 4409); // décor des terres nouvelles, sans toucher aux tirages de l'île d'origine
  const rngTerresLoin = mulberry32(graine * 23 + 7919); // décor des terres lointaines
  const voulue = options.etendue ?? id === "azur", fournie = MONDES_PRETS.some((m) => m.id === id && m.graine === graine);
  /** L'île des départementales et les routes de plaisir se posent sur le monde fourni, complet : leurs tracés ne valent que pour lui. */
  const complet = fournie && voulue === true && options.plaisir !== false && options.littoral !== false && !options.maillage && options.maillage !== false;
  const etape: Etape = voulue === "proche" ? 1 : voulue ? (complet && options.ile !== false ? 3 : 2) : 0, etendue = etape > 0;
  const { hauteurNaturelle: hauteurBrute, lireBiome: biomeBrut, nomTerre } = creerRelief(graine, etape);

  /** Relief moyen dans un rayon de ~140 m : altitude d'assise d'un carrefour. */
  const reliefLisse = (x: number, z: number): number => {
    let s = hauteurBrute(x, z) * 2, c = 2;
    for (const r of [70, 140]) for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + r;
      s += hauteurBrute(x + Math.cos(a) * r, z + Math.sin(a) * r);
      c++;
    }
    return s / c;
  };
  /** Glisse un point de l'A1 le long de son rayon jusqu'à la bande littorale basse (10..45 m). */
  const versLittoral = (x: number, z: number): [number, number] => {
    const r0 = Math.hypot(x, z) || 1, ux = x / r0, uz = z / r0;
    let best: [number, number] = [x, z], bestE = Infinity;
    for (let dr = -500; dr <= 500; dr += 50) {
      const px = ux * (r0 + dr), pz = uz * (r0 + dr);
      const h = (hauteurBrute(px, pz) * 2 + hauteurBrute(px + 90, pz) + hauteurBrute(px - 90, pz) + hauteurBrute(px, pz + 90) + hauteurBrute(px, pz - 90)) / 6;
      const e = (h < 10 ? (10 - h) * 4 : h > 45 ? h - 45 : 0) + Math.abs(dr) * 0.02;
      if (e < bestE) { bestE = e; best = [px, pz]; }
    }
    return best;
  };

  const vx = j(35), vz = j(35);

  // Graphe strictement planaire de 31 carrefours (N0..N30)
  const rawNodes: [string, number, number][] = [
    // N0..N8 : Port-Azur (grille urbaine 3×3 parfaitement plane à y = 20 m)
    ["Quartier Nord-Ouest", -560 + vx, 660 + vz],       // N0
    ["Place de la Mairie", 0 + vx, 660 + vz],           // N1
    ["Quartier Nord-Est", 560 + vx, 660 + vz],          // N2
    ["Carrefour de l'Ouest", -560 + vx, 1200 + vz],     // N3
    ["Centre-Ville (Port-Azur)", 0 + vx, 1200 + vz],    // N4
    ["Avenue des Pins", 560 + vx, 1200 + vz],           // N5
    ["Porte du Port", -560 + vx, 1740 + vz],            // N6
    ["Boulevard Maritime", 0 + vx, 1740 + vz],          // N7
    ["Porte de l'Autodrome", 560 + vx, 1740 + vz],      // N8

    // N9..N11 : Autodrome d'Azur (circuit permanent intégré)
    ["Paddock Autodrome", 1550 + j(25), 2100 + j(25)],  // N9
    ["Virage Est (Autodrome)", 2750 + j(25), 2050 + j(25)], // N10
    ["Épingle Sud (Autodrome)", 2250 + j(25), 2950 + j(25)], // N11

    // N12..N23 : Couronne Autoroute A1 Côtière (2×2 voies)
    ["Échangeur Port", -650 + j(40), 3150 + j(35)],     // N12
    ["Échangeur Sud A1", 450 + j(40), 3500 + j(35)],    // N13
    ["Plage Sud-Est (A1)", 3350 + j(40), 3450 + j(35)], // N14
    ["Cap des Dunes (A1)", 4150 + j(45), 1350 + j(40)], // N15
    ["Corniche des Sapins (A1)", 4050 + j(45), -1050 + j(45)], // N16
    ["Cap des Glaciers (A1)", 3500 + j(45), -3100 + j(40)], // N17
    ["Belvédère Nord (A1)", 650 + j(45), -3800 + j(40)], // N18
    ["Canyon Nord (A1)", -2450 + j(45), -3450 + j(40)], // N19
    ["Porte Ouest (A1)", -4050 + j(45), -550 + j(45)],  // N20
    ["Cap du Phare (A1)", -3450 + j(45), 1950 + j(40)], // N21
    ["Culée Viaduc Ouest", -2550 + j(20), 2750 + j(20)], // N22
    ["Culée Viaduc Est", -1250 + j(20), 3050 + j(20)],  // N23

    // N24..N30 : Grands carrefours régionaux, Col Alpin & Galerie
    ["Collines Ouest", -1950 + j(45), 1150 + j(45)],    // N24
    ["Roc-Rouge (Canyon)", -2650 + j(45), -1450 + j(45)], // N25
    ["Pied du Col", -350 + j(45), -1750 + j(45)],       // N26
    ["Col des Cimes", 2100 + j(40), -2350 + j(40)],     // N27
    ["Entrée Galerie", 2650 + j(20), -1500 + j(20)],    // N28
    ["Sortie Galerie", 2800 + j(20), -900 + j(20)],     // N29
    ["Clairière de Val-Pin", 2950 + j(40), 150 + j(40)], // N30
  ];
  // L'A1 longe réellement la côte : ses carrefours exposés (N14..N21) glissent vers la bande littorale basse
  for (let i = 14; i <= 21; i++) {
    const [px, pz] = versLittoral(rawNodes[i][1], rawNodes[i][2]);
    rawNodes[i][1] = px;
    rawNodes[i][2] = pz;
  }

  const noeuds: NoeudMonde[] = rawNodes.map(([n, x, z], i) => {
    let y = Math.max(7.0, reliefLisse(x, z));
    if (i <= 8) y = ALTITUDE_VILLE;
    else if (i === 22 || i === 23) y = 24;
    return { id: i, x, z, y, nom: n };
  });

  // Galerie alpine (N28 -> N29) : pente moyenne limitée, les deux portails se rapprochent en altitude
  {
    const dGal = Math.hypot(noeuds[28].x - noeuds[29].x, noeuds[28].z - noeuds[29].z);
    const dyMax = dGal * 0.05, dy = noeuds[28].y - noeuds[29].y;
    if (Math.abs(dy) > dyMax) {
      const mil = (noeuds[28].y + noeuds[29].y) / 2, s = Math.sign(dy);
      noeuds[28].y = mil + (s * dyMax) / 2;
      noeuds[29].y = mil - (s * dyMax) / 2;
    }
  }

  const N = noeuds;

  const creerLacets = (a: NoeudMonde, b: NoeudMonde, nb: number, ampBase: number): [number, number][] =>
    lacetsEntre(a, b, nb, ampBase, () => j(24));

  // 10 lacets pour la grande montée du Col des Cimes (N26 -> N27)
  const lacetsCol = creerLacets(N[26], N[27], 10, 260);
  // 4 lacets pour la descente vers le Cap des Glaciers (N27 -> N17)
  const lacetsEst = creerLacets(N[27], N[17], 4, 150);

  // Spéciale Rallye Gravier sinueuse entre Port-Azur et Val-Pin (N5 -> N30)
  const rallyePts: [number, number][] = [
    [1050 + j(25), 1350 + j(25)],
    [1480 + j(25), 820 + j(25)],
    [1920 + j(25), 1320 + j(25)],
    [2320 + j(25), 760 + j(25)],
    [2520 + j(20), 470 + j(20)],
  ];

  // Piste terre 4×4/trail (N30 -> N27) : couloir dégagé à l'ouest de N28/N29
  const lacetsTerre: [number, number][] = [
    [2450 + j(20), -100 + j(20)],
    [1850 + j(20), -400 + j(20)],
    [2250 + j(20), -800 + j(20)],
    [1680 + j(20), -1200 + j(20)],
    [2180 + j(20), -1600 + j(20)],
    [1820 + j(20), -1820 + j(20)],
    [2080 + j(18), -2150 + j(18)],
  ];

  const specs: SpecRoute[] = [
    // ===== 1. PORT-AZUR (grille urbaine 3×3 parfaitement plane) =====
    { id: "ville-n1", nom: "Boulevard du Nord", zone: "Port-Azur — Nord", noeudDepart: 0, noeudArrivee: 1, controle: [], largeur: 11.0, voies: 2, vmax: 70, surface: "bitume", importance: 2 },
    { id: "ville-n2", nom: "Boulevard du Nord", zone: "Port-Azur — Nord", noeudDepart: 1, noeudArrivee: 2, controle: [], largeur: 11.0, voies: 2, vmax: 70, surface: "bitume", importance: 2 },
    { id: "ville-c1", nom: "Rue de la Mairie", zone: "Vieux Port-Azur (Dalles)", noeudDepart: 3, noeudArrivee: 4, controle: [], largeur: 8.8, voies: 2, vmax: 50, surface: "paves", importance: 3 },
    { id: "ville-c2", nom: "Rue de l'Église", zone: "Vieux Port-Azur (Dalles)", noeudDepart: 4, noeudArrivee: 5, controle: [], largeur: 8.8, voies: 2, vmax: 50, surface: "paves", importance: 3 },
    { id: "ville-s1", nom: "Avenue Maritime", zone: "Port-Azur — Front de mer", noeudDepart: 6, noeudArrivee: 7, controle: [], largeur: 11.4, voies: 2, vmax: 70, surface: "bitume", importance: 2 },
    { id: "ville-s2", nom: "Avenue Maritime", zone: "Port-Azur — Front de mer", noeudDepart: 7, noeudArrivee: 8, controle: [], largeur: 11.4, voies: 2, vmax: 70, surface: "bitume", importance: 2 },

    { id: "ville-o1", nom: "Avenue de l'Ouest", zone: "Port-Azur — Ouest", noeudDepart: 0, noeudArrivee: 3, controle: [], largeur: 10.4, voies: 2, vmax: 60, surface: "bitume", importance: 2 },
    { id: "ville-o2", nom: "Avenue de l'Ouest", zone: "Port-Azur — Ouest", noeudDepart: 3, noeudArrivee: 6, controle: [], largeur: 10.4, voies: 2, vmax: 60, surface: "bitume", importance: 2 },
    { id: "ville-m1", nom: "Cours Central", zone: "Centre-Ville (Port-Azur)", noeudDepart: 1, noeudArrivee: 4, controle: [], largeur: 11.0, voies: 2, vmax: 60, surface: "bitume", importance: 2 },
    { id: "ville-m2", nom: "Cours Central (Dalles)", zone: "Vieux Port-Azur (Dalles)", noeudDepart: 4, noeudArrivee: 7, controle: [], largeur: 9.0, voies: 2, vmax: 50, surface: "paves", importance: 3 },
    { id: "ville-e1", nom: "Avenue des Pins", zone: "Port-Azur — Est", noeudDepart: 2, noeudArrivee: 5, controle: [], largeur: 10.4, voies: 2, vmax: 60, surface: "bitume", importance: 2 },
    { id: "ville-e2", nom: "Avenue des Pins", zone: "Port-Azur — Est", noeudDepart: 5, noeudArrivee: 8, controle: [], largeur: 10.4, voies: 2, vmax: 60, surface: "bitume", importance: 2 },

    // ===== 2. AUTODROME D'AZUR (circuit permanent ~4,6 km avec vibreurs) =====
    { id: "circuit-stands", nom: "Ligne droite des Stands", zone: "Autodrome d'Azur (Circuit)", noeudDepart: 9, noeudArrivee: 10, controle: [[2150 + j(15), 1920 + j(15)]], largeur: 11.5, voies: 2, vmax: 220, surface: "bitume", importance: 1 },
    { id: "circuit-esses", nom: "S Rapides de l'Est", zone: "Autodrome d'Azur (Circuit)", noeudDepart: 10, noeudArrivee: 11, controle: [[2980 + j(15), 2450 + j(15)], [2680 + j(15), 2820 + j(15)]], largeur: 11.5, voies: 2, vmax: 220, surface: "bitume", importance: 1 },
    { id: "circuit-chicane", nom: "Chicane du Paddock", zone: "Autodrome d'Azur (Circuit)", noeudDepart: 11, noeudArrivee: 9, controle: [[1750 + j(15), 2920 + j(15)], [1500 + j(15), 2550 + j(15)]], largeur: 11.5, voies: 2, vmax: 220, surface: "bitume", importance: 1 },

    // ===== 3. COURONNE AUTOROUTE A1 (2×2 voies, 14,8 m, 130 km/h) + GRAND VIADUC =====
    { id: "a1-port", nom: "Autoroute A1 (Port)", zone: "Autoroute A1", noeudDepart: 12, noeudArrivee: 13, controle: [[-100, 3420 + j(25)]], largeur: 14.8, voies: 4, vmax: 130, surface: "bitume", importance: 1 },
    { id: "a1-droite", nom: "Autoroute A1 (Ligne Droite)", zone: "Autoroute A1 — Ligne Droite", noeudDepart: 13, noeudArrivee: 14, controle: [], largeur: 14.8, voies: 4, vmax: 130, surface: "bitume", importance: 1 },
    { id: "a1-est-sud", nom: "Autoroute A1 (Plage Est)", zone: "Autoroute A1 — Littoral", noeudDepart: 14, noeudArrivee: 15, controle: [[3980 + j(30), 2520 + j(30)]], largeur: 14.8, voies: 4, vmax: 130, surface: "bitume", importance: 1 },
    { id: "a1-est", nom: "Autoroute A1 (Côte Est)", zone: "Autoroute A1 — Forêt", noeudDepart: 15, noeudArrivee: 16, controle: [[4320 + j(30), 180 + j(30)]], largeur: 14.8, voies: 4, vmax: 130, surface: "bitume", importance: 1 },
    { id: "a1-glaciers", nom: "Autoroute A1 (Glaciers)", zone: "Autoroute A1 — Nord-Est", noeudDepart: 16, noeudArrivee: 17, controle: [[3980 + j(30), -2180 + j(30)]], largeur: 14.8, voies: 4, vmax: 130, surface: "bitume", importance: 1 },
    { id: "a1-nord-est", nom: "Autoroute A1 (Belvédère)", zone: "Autoroute A1 — Nord", noeudDepart: 17, noeudArrivee: 18, controle: [[2280 + j(30), -3680 + j(30)]], largeur: 14.8, voies: 4, vmax: 130, surface: "bitume", importance: 1 },
    { id: "a1-nord-ouest", nom: "Autoroute A1 (Canyon Nord)", zone: "Autoroute A1 — Canyon", noeudDepart: 18, noeudArrivee: 19, controle: [[-920 + j(30), -3820 + j(30)]], largeur: 14.8, voies: 4, vmax: 130, surface: "bitume", importance: 1 },
    { id: "a1-canyon", nom: "Autoroute A1 (Rocade Ouest)", zone: "Autoroute A1 — Canyon", noeudDepart: 19, noeudArrivee: 20, controle: [[-3620 + j(35), -2250 + j(35)]], largeur: 14.8, voies: 4, vmax: 130, surface: "bitume", importance: 1 },
    { id: "a1-phare", nom: "Autoroute A1 (Cap du Phare)", zone: "Autoroute A1 — Cap", noeudDepart: 20, noeudArrivee: 21, controle: [[-3980 + j(30), 820 + j(30)]], largeur: 14.8, voies: 4, vmax: 130, surface: "bitume", importance: 1 },
    { id: "a1-viaduc-o", nom: "Autoroute A1 (Accès Viaduc O)", zone: "Cap du Phare", noeudDepart: 21, noeudArrivee: 22, controle: [], largeur: 14.2, voies: 4, vmax: 120, surface: "bitume", importance: 1 },
    {
      id: "grand-viaduc", nom: "Grand Viaduc de la Baie", zone: "Grand Viaduc (A1)",
      noeudDepart: 22, noeudArrivee: 23,
      controle: [
        [melange(N[22].x, N[23].x, 0.35), melange(N[22].z, N[23].z, 0.35) + 55],
        [melange(N[22].x, N[23].x, 0.65), melange(N[22].z, N[23].z, 0.65) + 45],
      ],
      largeur: 13.8, voies: 4, vmax: 130, surface: "bitume", importance: 1, niveau: 1, hauteurViaduc: 30,
    },
    { id: "a1-viaduc-e", nom: "Autoroute A1 (Accès Viaduc E)", zone: "Échangeur Port", noeudDepart: 23, noeudArrivee: 12, controle: [], largeur: 14.2, voies: 4, vmax: 120, surface: "bitume", importance: 1 },

    // ===== 4. LIAISONS SUD & AUTODROME =====
    { id: "bretelle-port", nom: "Voie Express du Port", zone: "Échangeur Port", noeudDepart: 6, noeudArrivee: 12, controle: [[-640, 2450]], largeur: 10.6, voies: 2, vmax: 100, surface: "bitume", importance: 1 },
    { id: "bretelle-sud", nom: "Avenue de l'Échangeur Sud", zone: "Échangeur Sud A1", noeudDepart: 7, noeudArrivee: 13, controle: [[220, 2600]], largeur: 10.6, voies: 2, vmax: 100, surface: "bitume", importance: 1 },
    { id: "acces-autodrome", nom: "Avenue de l'Autodrome", zone: "Accès Autodrome", noeudDepart: 8, noeudArrivee: 9, controle: [[1050, 1920]], largeur: 10.2, voies: 2, vmax: 100, surface: "bitume", importance: 2 },
    { id: "autodrome-sud", nom: "Route du Sud (Circuit)", zone: "Sud Autodrome", noeudDepart: 11, noeudArrivee: 13, controle: [[2050, 3250], [1150, 3050]], largeur: 9.2, voies: 2, vmax: 100, surface: "bitume", importance: 2 },
    { id: "autodrome-plage", nom: "Route de la Plage", zone: "Plage Sud-Est", noeudDepart: 11, noeudArrivee: 14, controle: [[2500, 3250], [3000, 3150]], largeur: 9.2, voies: 2, vmax: 100, surface: "bitume", importance: 2 },
    { id: "autodrome-dunes", nom: "Route des Dunes", zone: "Cap des Dunes", noeudDepart: 10, noeudArrivee: 15, controle: [[3480, 1720]], largeur: 9.2, voies: 2, vmax: 100, surface: "bitume", importance: 2 },
    { id: "valpin-autodrome", nom: "Nationale des Pins", zone: "Forêt des Pins", noeudDepart: 30, noeudArrivee: 10, controle: [[2880, 1120]], largeur: 9.4, voies: 2, vmax: 100, surface: "bitume", importance: 2 },

    // ===== 5. OUEST & CANYON OCRE =====
    { id: "bretelle-ouest", nom: "Chemin des Oliviers", zone: "Collines Ouest", noeudDepart: 3, noeudArrivee: 24, controle: [[-1250, 1180 + j(25)]], largeur: 9.0, voies: 2, vmax: 90, surface: "bitume", importance: 2 },
    { id: "corniche-phare", nom: "Corniche du Phare", zone: "Cap du Phare", noeudDepart: 24, noeudArrivee: 21, controle: [[-2720, 1520 + j(25)]], largeur: 8.8, voies: 2, vmax: 90, surface: "bitume", importance: 2 },
    { id: "collines-ouest", nom: "Route de l'Ouest", zone: "Collines Ouest", noeudDepart: 24, noeudArrivee: 20, controle: [[-3050, 350 + j(25)]], largeur: 8.6, voies: 2, vmax: 90, surface: "bitume", importance: 3 },
    { id: "route-canyon-est", nom: "Route du Canyon", zone: "Canyon Ocre", noeudDepart: 24, noeudArrivee: 25, controle: [[-2280 + j(25), -150 + j(25)]], largeur: 8.8, voies: 2, vmax: 90, surface: "bitume", importance: 2 },
    { id: "canyon-ouest", nom: "Gorges de Roc-Rouge", zone: "Canyon Ocre", noeudDepart: 25, noeudArrivee: 20, controle: [[-3400, -1020 + j(25)]], largeur: 8.4, voies: 2, vmax: 85, surface: "bitume", importance: 3 },
    { id: "canyon-nord", nom: "Route du Plateau Ocre", zone: "Canyon Ocre", noeudDepart: 25, noeudArrivee: 19, controle: [[-2620 + j(25), -2480 + j(25)]], largeur: 8.8, voies: 2, vmax: 90, surface: "bitume", importance: 2 },
    { id: "coteaux-no", nom: "Route des Coteaux", zone: "Coteaux Nord-Ouest", noeudDepart: 0, noeudArrivee: 25, controle: [[-1500 + j(25), -550 + j(25)]], largeur: 8.4, voies: 2, vmax: 90, surface: "bitume", importance: 3 },
    { id: "liaison-canyon-col", nom: "Route des Crêtes Ouest", zone: "Canyon Ocre", noeudDepart: 25, noeudArrivee: 26, controle: [[-1520 + j(30), -1680 + j(25)]], largeur: 9.2, voies: 2, vmax: 100, surface: "bitume", importance: 2 },
    { id: "vallee-no-a1", nom: "Route du Belvédère Ouest", zone: "Massif Nord-Ouest", noeudDepart: 26, noeudArrivee: 19, controle: [[-1380 + j(30), -2650 + j(25)]], largeur: 8.8, voies: 2, vmax: 90, surface: "bitume", importance: 3 },

    // ===== 6. NORD, GRAND COL ALPIN (10 LACETS) & GALERIE =====
    { id: "vallee-nord", nom: "Nationale du Nord", zone: "Vallée du Nord", noeudDepart: 1, noeudArrivee: 26, controle: [[-180 + j(25), -520]], largeur: 9.6, voies: 2, vmax: 100, surface: "bitume", importance: 2 },
    { id: "vallee-verte", nom: "Route de la Vallée Verte", zone: "Vallée Verte", noeudDepart: 2, noeudArrivee: 26, controle: [[400 + j(25), -450], [250, -1500]], largeur: 8.8, voies: 2, vmax: 90, surface: "bitume", importance: 3 },
    { id: "acces-belvedere", nom: "Route du Belvédère", zone: "Vallée du Nord", noeudDepart: 26, noeudArrivee: 18, controle: [[160 + j(25), -2780]], largeur: 9.2, voies: 2, vmax: 100, surface: "bitume", importance: 2 },
    { id: "col-alpin", nom: "Col des Cimes (10 Lacets)", zone: "Col des Cimes", noeudDepart: 26, noeudArrivee: 27, controle: lacetsCol, largeur: 8.4, voies: 2, vmax: 80, surface: "bitume", importance: 2 },
    { id: "crete-nord", nom: "Route des Sommets Nord", zone: "Massif Alpin", noeudDepart: 27, noeudArrivee: 18, controle: [[1380 + j(25), -3120 + j(25)]], largeur: 8.6, voies: 2, vmax: 85, surface: "bitume", importance: 3 },
    { id: "descente-glaciers", nom: "Lacets des Glaciers", zone: "Massif Alpin", noeudDepart: 27, noeudArrivee: 17, controle: lacetsEst, largeur: 8.4, voies: 2, vmax: 80, surface: "bitume", importance: 2 },
    { id: "col-est-haut", nom: "Balcon des Cimes", zone: "Massif Alpin", noeudDepart: 27, noeudArrivee: 28, controle: [[melange(N[27].x, N[28].x, 0.5) + 45, melange(N[27].z, N[28].z, 0.5)]], largeur: 8.6, voies: 2, vmax: 90, surface: "bitume", importance: 2 },
    { id: "galerie-alps", nom: "Galerie des Roches", zone: "Galerie des Roches", noeudDepart: 28, noeudArrivee: 29, controle: [[melange(N[28].x, N[29].x, 0.5) + 18, melange(N[28].z, N[29].z, 0.5)]], largeur: 8.6, voies: 2, vmax: 80, surface: "bitume", importance: 2, niveau: -1 },
    { id: "descente-foret", nom: "Descente des Sapins", zone: "Forêt des Pins", noeudDepart: 29, noeudArrivee: 30, controle: [[2920 + j(20), -380]], largeur: 9.0, voies: 2, vmax: 90, surface: "bitume", importance: 2 },
    { id: "corniche-est", nom: "Route des Sapins Est", zone: "Forêt des Pins", noeudDepart: 29, noeudArrivee: 16, controle: [[3460 + j(20), -980 + j(20)]], largeur: 8.8, voies: 2, vmax: 95, surface: "bitume", importance: 2 },

    // ===== 7. FORÊT, SPÉCIALE RALLYE GRAVIER & PISTE TERRE 4×4 =====
    { id: "route-valpin", nom: "Route de Val-Pin", zone: "Vallée des Pins", noeudDepart: 2, noeudArrivee: 30, controle: [[1400 + j(25), 320 + j(25)], [2200 + j(25), 220 + j(25)]], largeur: 9.0, voies: 2, vmax: 95, surface: "bitume", importance: 2 },
    { id: "valpin-dunes", nom: "Traversée des Dunes", zone: "Forêt — Littoral", noeudDepart: 30, noeudArrivee: 15, controle: [[3580 + j(25), 760 + j(25)]], largeur: 9.0, voies: 2, vmax: 95, surface: "bitume", importance: 2 },
    { id: "rallye-gravier", nom: "Spéciale Rallye Forêt", zone: "Spéciale Rallye (Gravier)", noeudDepart: 5, noeudArrivee: 30, controle: rallyePts, largeur: 7.0, voies: 2, vmax: 90, surface: "gravier", importance: 4 },
    { id: "piste-terre", nom: "Piste des Crêtes 4×4", zone: "Piste Tout-Terrain (Terre)", noeudDepart: 30, noeudArrivee: 27, controle: lacetsTerre, largeur: 6.0, voies: 1, vmax: 65, surface: "terre", importance: 5 },
  ];


  // ===== Terres nouvelles : nœuds et tronçons ajoutés après ceux de l'île d'origine, qui restent identiques =====
  if (etendue) {
    const rngX = mulberry32(graine * 31 + 977);
    const jx = (amp: number) => (rngX() - 0.5) * 2 * amp;
    const noeud = (nomN: string, x: number, z: number, y?: number): number => {
      N.push({ id: N.length, x, z, y: y ?? Math.max(7.0, reliefLisse(x, z)), nom: nomN });
      return N.length - 1;
    };
    /** Digue d'approche : 260 m vers le large depuis un carrefour côtier de l'île d'origine, en pente douce. */
    const digue = (nomN: string, de: number, biais = 0): number => {
      const cap = Math.atan2(N[de].z, N[de].x) + biais, x = N[de].x + Math.cos(cap) * 260, z = N[de].z + Math.sin(cap) * 260;
      return noeud(nomN, x, z, Math.max(9, reliefLisse(x, z), N[de].y - 11));
    };
    const route = (idR: string, nomR: string, zone: string, de: number, a: number, controle: [number, number][], extra: Partial<SpecRoute> = {}) =>
      specs.push({ id: idR, nom: nomR, zone, noeudDepart: de, noeudArrivee: a, controle, largeur: 8.8, voies: 2, vmax: 90, surface: "bitume", importance: 2, ...extra });
    /** Pont en courbe douce : flèche latérale de 5 % de la portée. */
    const pont = (idR: string, nomR: string, de: number, a: number, cote = 1) =>
      route(idR, nomR, nomR, de, a, [0.33, 0.67].map((t): [number, number] => [melange(N[de].x, N[a].x, t) - (N[a].z - N[de].z) * 0.05 * cote, melange(N[de].z, N[a].z, t) + (N[a].x - N[de].x) * 0.05 * cote]), { niveau: 1, bosseHorsPalier: true, hauteurViaduc: Math.max(N[de].y, N[a].y) + 13, largeur: 9.6, vmax: 90, importance: 1 });

    // --- Terres de l'Est : Saint-Clair (plan en étoile), Vergers, lac Bleu, corniche, port ---
    const e0 = digue("Digue des Dunes", 15), e1 = noeud("Culée de l'Est", 6050 + jx(15), 1500 + jx(15), 13);
    const ySC = Math.max(9, reliefLisse(7350, 900));
    const sc0 = noeud("Place de Saint-Clair", 7350, 900, ySC), scN = noeud("Saint-Clair — Porte des Vergers", 7350, 560, ySC), scE = noeud("Saint-Clair — Porte de la Corniche", 7690, 900, ySC);
    const scS = noeud("Saint-Clair — Porte du Port", 7350, 1240, ySC), scO = noeud("Saint-Clair — Porte de l'Ouest", 7010, 900, ySC);
    const ps1 = noeud("Port-Saint-Clair", 7310 + jx(15), 2650 + jx(15)), ps2 = noeud("Quai de Saint-Clair", 7240 + jx(10), 3060 + jx(10));
    const v1 = noeud("Les Vergers", 7450 + jx(15), -250 + jx(15)), v2 = noeud("Les Vergers (haut)", 7500 + jx(15), -620 + jx(15));
    const l1 = noeud("Lac-Bleu", 7020 + jx(15), -2800 + jx(15)), l2 = noeud("Lac-Bleu (nord)", 6960 + jx(15), -3150 + jx(15));
    const en = noeud("Pointe du Lac", 7080 + jx(15), -3620 + jx(15));
    const bel = noeud("Belvédère de la Corniche", 8380 + jx(15), 380 + jx(15)), bal = noeud("Balcon des Vergers", 8620 + jx(15), -1150 + jx(15));
    const g0 = digue("Digue des Sapins", 16), ec = noeud("Culée des Sapins", 6000 + jx(15), -900 + jx(15), 14);
    route("digue-est", "Digue des Dunes", "Pont de l'Est", 15, e0, []);
    pont("pont-est", "Pont de l'Est", e0, e1);
    route("est-acces", "Route de Saint-Clair", "Terres de l'Est", e1, scO, [[6520, 1260 + jx(20)]], { largeur: 9.2 });
    const rue = { largeur: 10.4, vmax: 50, importance: 2, profil: { palierA: 0, palierB: 0 } };
    route("ville2-o", "Cours de l'Ouest", "Saint-Clair", scO, sc0, [], rue);
    route("ville2-e", "Cours de la Corniche", "Saint-Clair", sc0, scE, [], rue);
    route("ville2-n", "Cours des Vergers", "Saint-Clair", scN, sc0, [], rue);
    route("ville2-s", "Cours du Port", "Saint-Clair", sc0, scS, [], rue);
    const arc = (idR: string, de: number, a: number, cx: number, cz: number) => route(idR, "Boulevard de Ceinture", "Saint-Clair — Ceinture", de, a, [[cx, cz]], { ...rue, largeur: 9.6 });
    arc("ville2-c1", scN, scE, 7590, 660);
    arc("ville2-c2", scE, scS, 7590, 1140);
    arc("ville2-c3", scS, scO, 7110, 1140);
    arc("ville2-c4", scO, scN, 7110, 660);
    route("route-plage", "Route du Port", "Terres de l'Est — Littoral", scS, ps1, [[7420 + jx(20), 1900 + jx(20)]]);
    route("village-port", "Rue du Quai", "Port-Saint-Clair", ps1, ps2, [], { largeur: 8, vmax: 50, importance: 3 });
    route("route-vergers", "Route des Vergers", "Vallée des Vergers", scN, v1, [[7300 + jx(20), 150 + jx(20)]]);
    route("village-vergers", "Grand-Rue des Vergers", "Les Vergers", v1, v2, [], { largeur: 8, vmax: 50, importance: 3 });
    route("tour-du-lac", "Route du Lac", "Lac Bleu", v2, l1, [[7250 + jx(20), -1500 + jx(20)], [7180 + jx(20), -2250 + jx(20)]]);
    route("village-lac", "Rue du Lac", "Lac-Bleu", l1, l2, [], { largeur: 8, vmax: 50, importance: 3 });
    route("route-pointe", "Route de la Pointe", "Lac Bleu", l2, en, [[6960 + jx(15), -3420 + jx(15)]], { importance: 3 });
    route("corniche-saint-clair", "Route de la Corniche", "Corniche de l'Est", scE, bel, [[8020 + jx(15), 720 + jx(15)]]);
    route("corniche-est-terres", "Grande Corniche de l'Est", "Corniche de l'Est", bel, bal, [[8590 + jx(15), -380 + jx(15)]]);
    route("corniche-lac", "Corniche du Lac", "Corniche de l'Est", bal, en, [[8640 + jx(15), -1850 + jx(15)], [8480 + jx(20), -2650 + jx(20)], [7820 + jx(20), -3500]]);
    route("littoral-est", "Boucle du Littoral", "Terres de l'Est — Littoral", ps2, bel, [[7690 + jx(15), 2790 + jx(15)], [8060 + jx(15), 2130 + jx(15)], [8390 + jx(15), 1250 + jx(15)]], { importance: 3 });
    route("speciale-vergers", "Spéciale des Vergers", "Spéciale des Vergers (Gravier)", v2, bal, [[7790 + jx(12), -330 + jx(12)], [8010 + jx(12), -760 + jx(12)], [8230 + jx(12), -430 + jx(12)], [8390 + jx(12), -930 + jx(12)]], { largeur: 7, vmax: 90, surface: "gravier", importance: 4 });
    route("digue-sapins", "Digue des Sapins", "Pont des Sapins", 16, g0, []);
    pont("pont-sapins", "Pont des Sapins", g0, ec);
    route("vergers-ouest", "Route des Sapins aux Vergers", "Vallée des Vergers", ec, v2, [[6700 + jx(20), -820 + jx(20)]]);

    // --- Massif du Nord : Col du Nord, Roche-Grise ---
    const h0 = digue("Digue du Belvédère", 18), nl0 = noeud("Culée du Massif Nord", 500 + jx(15), -6050 + jx(15));
    const colN = noeud("Col du Nord", -1500 + jx(20), -7430 + jx(15));
    const rg1 = noeud("Roche-Grise", -3300 + jx(15), -7330 + jx(15)), rg2 = noeud("Roche-Grise (ouest)", -3680 + jx(15), -7230 + jx(15), N[rg1].y - 13);
    const j0 = digue("Digue du Canyon", 19), cw = noeud("Culée de Roche-Grise", -3050 + jx(15), -5900 + jx(15), 16);
    route("digue-nord", "Digue du Belvédère", "Pont du Nord", 18, h0, []);
    pont("pont-nord", "Pont du Nord", h0, nl0);
    route("col-nord-est", "Montée du Col du Nord", "Col du Nord", nl0, colN, lacetsEntre(N[nl0], N[colN], 7, 190, () => jx(20)), { largeur: 8.4, vmax: 80 });
    route("col-nord-ouest", "Descente de Roche-Grise", "Col du Nord", colN, rg1, lacetsEntre(N[colN], N[rg1], 4, 120, () => jx(15)), { largeur: 8.4, vmax: 80 });
    route("village-roche", "Rue de la Roche", "Roche-Grise", rg1, rg2, [], { largeur: 8, vmax: 50, importance: 3 });
    route("route-roche-grise", "Route de Roche-Grise", "Massif du Nord", rg2, cw, [[-3900 + jx(20), -6750 + jx(20)], [-3450 + jx(20), -6250 + jx(20)]], { importance: 3 });
    route("piste-nord", "Piste des Crêtes du Nord", "Piste des Crêtes du Nord (Terre)", colN, nl0, [[-950 + jx(15), -7690 + jx(15)], [-330 + jx(15), -7430 + jx(15)], [220 + jx(15), -7640 + jx(15)], [820 + jx(15), -7270 + jx(15)], [460 + jx(15), -6910 + jx(15)], [960 + jx(15), -6560 + jx(15)]], { largeur: 6, voies: 1, vmax: 65, surface: "terre", importance: 5 });
    route("digue-canyon", "Digue du Canyon", "Pont du Canyon", 19, j0, []);
    pont("pont-canyon", "Pont du Canyon", j0, cw);

    // --- Île aux Mouettes ---
    const k0 = digue("Digue du Phare", 21, -0.6), is0 = noeud("Port-Mouette", -4850 + jx(10), 3400 + jx(10)), isW = noeud("Anse des Mouettes", -5950 + jx(10), 4050 + jx(10));
    route("digue-phare", "Digue du Phare", "Pont de l'Île", 21, k0, []);
    pont("pont-ile", "Pont de l'Île", k0, is0);
    route("ile-nord", "Tour de l'Île (nord)", "Île aux Mouettes", is0, isW, [[-5520 + jx(15), 3320 + jx(15)]], { largeur: 8, vmax: 70, importance: 3 });
    route("ile-sud", "Tour de l'Île (sud)", "Île aux Mouettes", isW, is0, [[-5600 + jx(15), 4520 + jx(15)], [-5050 + jx(15), 4150 + jx(15)]], { largeur: 8, vmax: 70, importance: 3 });
  }

  // ===== Terres lointaines : elles s'accrochent aux carrefours existants sans rien y changer =====
  const nbN = N.length, nbS = specs.length;
  let lointain: TraceLointain | null = null;
  const traceur: Traceur = {
    N, relief: hauteurBrute, reliefLisse, lacets: (a, b, nb, amp) => lacetsEntre(a, b, nb, amp),
    noeud: (nomN, x, z, y) => N.push({ id: N.length, x, z, y: y ?? Math.max(7.0, reliefLisse(x, z)), nom: nomN }) - 1,
    route: (idR, nomR, zone, noeudDepart, noeudArrivee, controle = [], extra = {}) => specs.push({ id: idR, nom: nomR, zone, noeudDepart, noeudArrivee, controle, largeur: 8.8, voies: 2, vmax: 90, surface: "bitume", importance: 2, ...extra }),
  };
  if (etape > 1) lointain = tracerTerresNouvelles(traceur);
  // ===== Maillage : petites routes de liaison, tracées d'avance (`outils/tracerMaillage.ts`), en fin de liste =====
  const nbNL = N.length, nbSL = specs.length, maille = etape > 1 ? options.maillage ?? MAILLAGE : null;
  /** Carrefours en T posés au milieu d'une route déjà tracée : elle n'est coupée qu'à la toute fin, équipements placés. */
  const piquages = new Map<number, { id: string; i: number }>();
  if (maille) {
    for (const [nomN, x, z, surRoute, index] of maille.noeuds) if (surRoute !== undefined) piquages.set(N.length, { id: surRoute, i: index! }), N.push({ id: N.length, x, z, y: Math.max(5.5, reliefLisse(x, z)), nom: nomN }); else N.push({ id: N.length, x, z, y: Math.max(7, reliefLisse(x, z)), nom: nomN });
    for (const [idR, nomR, zone, de, a, controle, genre] of maille.routes) specs.push({ id: idR, nom: nomR, zone, noeudDepart: de, noeudArrivee: a, controle: controle.map(([x, z]) => [x, z]), ...GENRES_MAILLAGE[genre] });
  }
  const nbSM = specs.length, nbNM = N.length, cote = maille && options.littoral !== false ? tracerLittoral(traceur) : null;
  /** Vague d'arrivée d'un tronçon ou d'un carrefour : 0 anciennes terres, 1 terres lointaines, 2 maillage. */
  const vagues = new Map(specs.map((sp, i) => [sp, i < nbS ? 0 : i < nbSL ? 1 : 2])), vagueDe = (sp: SpecRoute) => vagues.get(sp) ?? 0, vagueN = (nid: number) => (nid < nbN ? 0 : nid < nbNL ? 1 : 2);
  /** Tronçons qui façonnent un carrefour : là où une route plus récente s'accroche, seuls les tronçons déjà là comptent. */
  const brasDe = (nid: number, tous = false) => specs.filter((sp) => (sp.noeudDepart === nid || sp.noeudArrivee === nid) && (tous || vagueDe(sp) <= vagueN(nid)));

  // ===== Échangeur dénivelé de l'Échangeur Sud (N13) =====
  // L'A1 ne s'arrête plus : N13 devient le giratoire de la voirie secondaire, au sol ; l'A1 l'enjambe par un pont.
  // Quatre nœuds de pleine voie (divergence / insertion) et deux culées (passage) coupent l'A1 en tronçons continus.
  let axeEchangeur: string[] | null = null;
  const voiesAux: { routeId: string; cote: 1 | -1; profil: (s: number, total: number) => number }[] = [];
  if (options.echangeurs) {
    const port = specs.find((sp) => sp.id === "a1-port")!, droite = specs.find((sp) => sp.id === "a1-droite")!;
    const c = N[13];
    const lu = Math.hypot(N[14].x - c.x, N[14].z - c.z) || 1;
    const ux = (N[14].x - c.x) / lu, uz = (N[14].z - c.z) / lu, vx = -uz, vz = ux; // u : sens des s croissants ; v : à droite
    const en = (lo: number, la: number): [number, number] => [c.x + ux * lo + vx * la, c.z + uz * lo + vz * la];
    const sites = [-430, -300, -60, 60, 300, 430].map((lo) => en(lo, 0));
    if (sites.every(([x, z]) => hauteurBrute(x, z) > 6 && Math.abs(hauteurBrute(x, z) - c.y) < 14)) {
      const noms: [string, NoeudMonde["voie"]][] = [["Sortie Échangeur Sud (vers l'est)", "divergence"], ["Entrée A1 (vers l'ouest)", "insertion"], ["Culée Ouest", "passage"], ["Culée Est", "passage"], ["Entrée A1 (vers l'est)", "insertion"], ["Sortie Échangeur Sud (vers l'ouest)", "divergence"]];
      const id0 = N.length;
      sites.forEach(([x, z], k) => N.push({ id: id0 + k, x, z, y: k === 2 || k === 3 ? c.y + 6.2 : c.y, nom: noms[k][0], voie: noms[k][1], rayon: 0 }));
      const [DE, IO, C1, C2, IE, DO] = [0, 1, 2, 3, 4, 5].map((k) => id0 + k);
      c.nom = "Giratoire de l'Échangeur Sud";
      port.noeudArrivee = DE;
      port.controle.push(en(-640, 0)); // l'A1 est alignée sur l'axe de l'échangeur avant le divergent
      droite.noeudDepart = DO;
      // La voirie secondaire arrive par le nord, entre les deux bretelles
      const autoSud = specs.find((sp) => sp.id === "autodrome-sud");
      if (autoSud) autoSud.controle.push(en(60, -135));
      const a1 = (idR: string, nomR: string, de: number, a: number, extra: Partial<SpecRoute> = {}): SpecRoute => ({
        id: idR, nom: nomR, zone: "Échangeur Sud A1", noeudDepart: de, noeudArrivee: a, controle: [], largeur: port.largeur, voies: 4, vmax: 130, surface: "bitume", importance: 1, ...extra,
      });
      const bretelle = (idR: string, nomR: string, de: number, a: number, controle: [number, number][], extra: Partial<SpecRoute>): SpecRoute => ({
        id: idR, nom: nomR, zone: "Échangeur Sud A1", noeudDepart: de, noeudArrivee: a, controle, largeur: 5.6, voies: 1, vmax: 70, surface: "bitume", importance: 2, sensUnique: true, profil: { palierA: 0, palierB: 0 }, ...extra,
      });
      specs.push(
        a1("a1-ech13-1", "Autoroute A1 (Échangeur Sud)", DE, IO, { profil: { palierA: 0, palierB: 0 } }),
        a1("a1-ech13-2", "Autoroute A1 (Échangeur Sud)", IO, C1, { profil: { palierA: 95, palierB: 0 } }),
        a1("a1-pont13", "Pont de l'Échangeur Sud", C1, C2, { niveau: 1, hauteurViaduc: c.y + 6.6, zone: "Pont de l'Échangeur Sud" }),
        a1("a1-ech13-3", "Autoroute A1 (Échangeur Sud)", C2, IE, { profil: { palierA: 0, palierB: 95 } }),
        a1("a1-ech13-4", "Autoroute A1 (Échangeur Sud)", IE, DO, { profil: { palierA: 0, palierB: 0 } }),
        // Sens des s croissants = sens de circulation. Côté sud (v > 0) pour le sens est, côté nord pour le sens ouest.
        bretelle("ech13-sortie-e", "Sortie Échangeur Sud", DE, 13, [en(-350, 5), en(-270, 26), en(-150, 38), en(-60, 36)], { avant: en(-530, 0) }),
        bretelle("ech13-entree-e", "Entrée A1 vers l'est", 13, IE, [en(60, 36), en(150, 38), en(235, 20)], { apres: en(400, 0) }),
        bretelle("ech13-sortie-o", "Sortie Échangeur Sud", DO, 13, [en(350, -5), en(270, -26), en(150, -38), en(60, -36)], { avant: en(530, 0) }),
        bretelle("ech13-entree-o", "Entrée A1 vers l'ouest", 13, IO, [en(-60, -36), en(-150, -38), en(-235, -20)], { apres: en(-400, 0) }),
      );
      axeEchangeur = ["a1-port", "a1-ech13-1", "a1-ech13-2", "a1-pont13", "a1-ech13-3", "a1-ech13-4", "a1-droite"];
      // Voies de décélération (avant une sortie) et d'insertion (après une entrée) : surlargeur de 3,5 m biseautée
      voiesAux.push(
        { routeId: "a1-port", cote: 1, profil: (sv, t) => lisse(t - 190, t - 120, sv) },
        { routeId: "a1-ech13-1", cote: -1, profil: (sv, t) => lisse(0, t * 0.6, sv) },
        { routeId: "a1-ech13-4", cote: 1, profil: (sv, t) => 1 - lisse(t * 0.4, t, sv) },
        { routeId: "a1-droite", cote: -1, profil: (sv) => 1 - lisse(120, 190, sv) },
      );
    }
  }

  const specPar = new Map(specs.map((s) => [s.id, s]));
  const pointApres = (sp: SpecRoute, nid: number): [number, number] => {
    // Premier point du tracé en quittant le nœud nid
    if (sp.noeudDepart === nid) return sp.controle[0] ?? [N[sp.noeudArrivee].x, N[sp.noeudArrivee].z];
    return sp.controle[sp.controle.length - 1] ?? [N[sp.noeudDepart].x, N[sp.noeudDepart].z];
  };

  // A1 littorale : points de passage tous les ~650 m, chacun ramené sur la bande côtière basse
  for (const idA of ["a1-est-sud", "a1-est", "a1-glaciers", "a1-nord-est", "a1-nord-ouest", "a1-canyon", "a1-phare"]) {
    const sp = specPar.get(idA)!;
    let poly: [number, number][] = [[N[sp.noeudDepart].x, N[sp.noeudDepart].z], ...sp.controle, [N[sp.noeudArrivee].x, N[sp.noeudArrivee].z]];
    for (let pass = 0; pass < 3; pass++) {
      const out: [number, number][] = [poly[0]];
      for (let i = 1; i < poly.length; i++) {
        const a = poly[i - 1], b = poly[i];
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 650) out.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
        out.push(b);
      }
      poly = out;
    }
    sp.controle = poly.slice(1, -1).map(([x, z]) => versLittoral(x, z));
  }
  // Tronçons rectilignes d'un axe continu : deux points d'appui pour garder la ligne droite entre deux raccords courbes
  for (const idA of ["a1-droite", "a1-viaduc-o", "a1-viaduc-e"]) {
    const sp = specPar.get(idA)!, a = N[sp.noeudDepart], b = N[sp.noeudArrivee];
    sp.controle = [[melange(a.x, b.x, 0.2), melange(a.z, b.z, 0.2)], [melange(a.x, b.x, 0.8), melange(a.z, b.z, 0.8)]];
  }
  // Tracés trop courts pour leur dénivelé : lacets réguliers jusqu'à tenir la pente maximale du type de voie
  for (const sp of specs) {
    if ((sp.niveau ?? 0) !== 0 || estRueUrbaine(sp.id) || sp.id.startsWith("circuit-") || sp.voies >= 4 || sp.profil) continue;
    const a = N[sp.noeudDepart], b = N[sp.noeudArrivee];
    const besoin = Math.abs(b.y - a.y) / (penteMaxRoute(sp) * 0.86) + 110;
    if (longueurPlan(tracerPlan(sp, a, b)) >= besoin) continue;
    const corde = Math.hypot(b.x - a.x, b.z - a.z);
    const nbL = borne(Math.round(corde / 190), 3, 12);
    let lo = 10, hi = 520;
    for (let it = 0; it < 14; it++) {
      const mid = (lo + hi) / 2;
      sp.controle = lacetsEntre(a, b, nbL, mid);
      if (longueurPlan(tracerPlan(sp, a, b)) < besoin) lo = mid; else hi = mid;
    }
    sp.controle = lacetsEntre(a, b, nbL, hi);
  }

  // Écart angulaire minimal entre bras voisins d'un même carrefour : les approches trop serrées sont déviées
  // sur leurs ~95 derniers mètres par un point de passage (« porte ») placé sur un cap corrigé.
  // Second passage aux carrefours où s'accroche une route lointaine : elle seule s'écarte.
  for (const [nd, tous] of [...N.map((n) => [n, false] as const), ...(lointain ? N.slice(0, nbNL).filter((n) => brasDe(n.id, true).length > brasDe(n.id).length).map((n) => [n, true] as const) : [])]) {
    const bras = brasDe(nd.id, tous).map((sp) => {
      const p = pointApres(sp, nd.id);
      const cap = Math.atan2(p[0] - nd.x, p[1] - nd.z);
      return { sp, cap, cap0: cap, fixe: (tous && vagueDe(sp) <= vagueN(nd.id)) || sp.voies >= 4 || estRueUrbaine(sp.id) || sp.id.startsWith("circuit-") || (sp.niveau ?? 0) !== 0 };
    });
    if (bras.length < 3 || nd.id === 4 || nd.voie) continue;
    const ecartMin = (bras.length >= 4 || bras.some((b) => b.sp.voies >= 4) || nd.id <= 8 ? 41 : 34) * Math.PI / 180;
    const norm = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    for (let it = 0; it < 80; it++) {
      bras.sort((a, b) => a.cap - b.cap);
      let bouge = false;
      for (let a = 0; a < bras.length; a++) {
        const u = bras[a], v = bras[(a + 1) % bras.length];
        const ecart = (v.cap - u.cap + 2 * Math.PI) % (2 * Math.PI);
        if (ecart >= ecartMin || (u.fixe && v.fixe)) continue;
        const manque = (ecartMin - ecart) * 0.52;
        if (u.fixe) v.cap = norm(v.cap + manque * 2);
        else if (v.fixe) u.cap = norm(u.cap - manque * 2);
        else { u.cap = norm(u.cap - manque); v.cap = norm(v.cap + manque); }
        bouge = true;
      }
      if (!bouge) break;
    }
    for (const b of bras) {
      if (Math.abs(norm(b.cap - b.cap0)) < 0.01) continue;
      const porte: [number, number] = [nd.x + Math.sin(b.cap) * 95, nd.z + Math.cos(b.cap) * 95];
      // Le point de contrôle voisin, s'il est plus près que la porte, serait rebroussé : on le retire
      const voisin = pointApres(b.sp, nd.id);
      const proche = b.sp.controle.length > 0 && Math.hypot(voisin[0] - nd.x, voisin[1] - nd.z) < 190;
      if (b.sp.noeudDepart === nd.id) { if (proche) b.sp.controle.shift(); b.sp.controle.unshift(porte); }
      else { if (proche) b.sp.controle.pop(); b.sp.controle.push(porte); }
    }
  }

  // Tangente commune le long des axes continus (couronne A1 et circuit) : plus de cassure de cap aux carrefours
  for (const axe of [
    [...(axeEchangeur ?? ["a1-port", "a1-droite"]), "a1-est-sud", "a1-est", "a1-glaciers", "a1-nord-est", "a1-nord-ouest", "a1-canyon", "a1-phare", "a1-viaduc-o", "grand-viaduc", "a1-viaduc-e"],
    ["circuit-stands", "circuit-esses", "circuit-chicane"],
  ]) {
    for (let i = 0; i < axe.length; i++) {
      const a = specPar.get(axe[i])!, b = specPar.get(axe[(i + 1) % axe.length])!;
      const nid = a.noeudArrivee;
      a.apres = pointApres(b, nid);
      b.avant = pointApres(a, nid);
    }
  }

  for (const axe of lointain?.axes ?? []) for (let i = 1; i < axe.length; i++) {
    const a = specPar.get(axe[i - 1])!, b = specPar.get(axe[i])!;
    a.apres = pointApres(b, a.noeudArrivee); b.avant = pointApres(a, a.noeudArrivee);
  }

  // Autoroutes : une fois les tangentes communes posées, chaque axe s'élargit jusqu'au rayon qu'autorise sa vitesse. Les carrefours ne bougent pas.
  const axesAutoroute = [[[...(axeEchangeur ?? ["a1-port", "a1-droite"]), "a1-est-sud", "a1-est", "a1-glaciers", "a1-nord-est", "a1-nord-ouest", "a1-canyon", "a1-phare", "a1-viaduc-o", "grand-viaduc", "a1-viaduc-e"], true], ...(lointain?.axes ?? []).map((l) => [l, false] as const)] as const;
  for (const [axe, boucle] of axesAutoroute) {
    const troncons = axe.map((idA) => specPar.get(idA)!);
    adoucirAxe(troncons.map((sp) => tracerPlan(sp, N[sp.noeudDepart], N[sp.noeudArrivee])), boucle, troncons.map((sp) => sp.rayonVise)).forEach((t, i) => { troncons[i].trace = t; });
  }

  // Terres nouvelles : tangente commune à chaque nœud de passage à deux branches (digue, pont, culée, village)
  if (etendue) for (const nd of N.slice(31)) {
    const bras = brasDe(nd.id);
    if (bras.length !== 2 || nd.voie) continue;
    const [p, q] = bras.map((sp) => pointApres(sp, nd.id));
    bras.forEach((sp, i) => { const voisin = i ? p : q; if (sp.noeudDepart === nd.id) sp.avant = voisin; else sp.apres = voisin; });
  }

  // Portail de la galerie (N28) : le Balcon des Cimes et la galerie partagent leur tangente
  {
    const a = specPar.get("col-est-haut")!, b = specPar.get("galerie-alps")!;
    a.apres = pointApres(b, 28);
    b.avant = pointApres(a, 28);
  }

  // Plateaux de carrefour et giratoires
  const aFeux = new Set([...CARREFOURS_A_FEUX, ...(lointain?.feux ?? [])]);
  for (const nd of N) {
    if (nd.voie) { nd.rayon = 0; continue; }
    const bras = brasDe(nd.id).map((sp) => {
      const p = pointApres(sp, nd.id);
      return { sp, cap: Math.atan2(p[0] - nd.x, p[1] - nd.z) };
    });
    const piquee = piquages.get(nd.id), demiMax = Math.max(piquee ? specPar.get(piquee.id)!.largeur : 0, ...bras.map((b) => b.sp.largeur)) / 2;
    // Deux bras à angle fermé se recouvrent plus loin : le plateau s'étend d'autant
    let recouvrement = 0;
    for (let a = 0; a < bras.length; a++) for (let b = a + 1; b < bras.length; b++) {
      let ang = Math.abs(bras[a].cap - bras[b].cap);
      if (ang > Math.PI) ang = 2 * Math.PI - ang;
      const demiP = Math.max(bras[a].sp.largeur, bras[b].sp.largeur) / 2;
      recouvrement = Math.max(recouvrement, demiP / Math.max(0.2, Math.sin(ang / 2)));
    }
    const surA1 = bras.some((b) => b.sp.voies >= 4);
    const lateral = bras.some((b) => b.sp.voies < 4 && (b.sp.niveau ?? 0) === 0);
    const enVille = nd.id <= 8;
    const exclu = nd.id === 4 || (nd.id >= 9 && nd.id <= 11) || bras.some((b) => (b.sp.niveau ?? 0) !== 0);
    const estGiratoire = !exclu && !aFeux.has(nd.id) && (bras.length >= 4 || (surA1 && lateral) || (enVille && bras.length >= 3));
    if (estGiratoire) {
      const rIlot = surA1 ? 11 : 7;
      const rExt = rIlot + Math.max(7.5, demiMax * 1.2);
      nd.giratoire = { rIlot, rExt };
      nd.rayon = Math.min(rExt + 16, Math.max(rExt + 7, recouvrement + 3));
    } else {
      nd.rayon = Math.min(30, Math.max(Math.hypot(demiMax + 5, demiMax) + 2.5, recouvrement + 3));
    }
  }

  if (options.terrePlein) for (const sp of specs) if (sp.voies >= 4) sp.largeur += 2.7;
  const tracer = (sp: SpecRoute) => construireTroncon(sp, N[sp.noeudDepart], N[sp.noeudArrivee], hauteurBrute, undefined, options.autoroutes !== false);
  const routes = specs.slice(0, nbSL).map(tracer);
  // Profil en long des autoroutes : bosses et creux arrondis d'un tronçon à l'autre, les carrefours gardent leur hauteur
  for (const [axe] of options.autoroutes === false ? [] : axesAutoroute) {
    const suite = axe.map((idA) => routes.find((r) => r.id === idA)!).filter(Boolean), pts = suite.flatMap((r) => r.points), bouts = suite.flatMap((r) => { const L = r.points[r.points.length - 1].s; return r.points.map((p) => ({ n: p.s < L / 2 ? N[r.noeudDepart!] : N[r.noeudArrivee!], d: Math.min(p.s, L - p.s) })); });
    const passages = new Map<NoeudMonde, boolean>(), passage = (n: NoeudMonde) => { let q = passages.get(n); if (q === undefined) { const b = brasDe(n.id); passages.set(n, (q = b.length === 2 && b.every((sp) => sp.voies >= 4))); } return q; };
    // Les deux points confondus d'un raccord n'en font qu'un
    const garde = pts.map((p, i) => i === 0 || Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) > 0.5), rang: number[] = []; let c = -1; garde.forEach((g) => rang.push(g ? ++c : c));
    const s = [0], y: number[] = [], fixes: boolean[] = [];
    pts.forEach((p, i) => { if (!garde[i]) return; const k = rang[i]; if (k) s[k] = s[k - 1] + Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z); y[k] = p.y; fixes[k] = !passage(bouts[i].n) && bouts[i].d <= (bouts[i].n.rayon ?? 0); });
    arrondirProfil(s, y, (i) => fixes[i], RAYON_BOSSE, 0.08);
    pts.forEach((p, i) => { p.y = y[rang[i]]; if (bouts[i].d < 0.5) bouts[i].n.y = p.y; });
  }
  for (const r of routes) {
    if (r.niveau <= 0) continue;
    const carrefour = (n: number | undefined) => specs.filter((sp) => sp.noeudDepart === n || sp.noeudArrivee === n).length > 2 ? (N[n!].rayon ?? 0) : 0;
    const a = carrefour(r.noeudDepart), b = carrefour(r.noeudArrivee);
    if (a || b) r.parapet = { s0: a, s1: r.points[r.points.length - 1].s - b };
  }
  // Feux tricolores : les deux bras les plus alignés passent ensemble, les autres après.
  for (const nd of N) {
    if (!aFeux.has(nd.id)) continue;
    const bras = routes.filter((r) => r.noeudDepart === nd.id || r.noeudArrivee === nd.id).map((r) => {
      const l = r.points, tot = l[l.length - 1].s, dep = r.noeudDepart === nd.id, p = l.reduce((m, q) => (Math.abs((dep ? q.s : tot - q.s) - 25) < Math.abs((dep ? m.s : tot - m.s) - 25) ? q : m));
      return { id: r.id, cap: Math.atan2(p.x - nd.x, nd.z - p.z) };
    });
    let axe = 0, pire = 2;
    for (const a of bras) for (const b of bras) { const c = Math.cos(a.cap - b.cap); if (c < pire) { pire = c; axe = a.cap; } }
    nd.feux = { decalage: nd.id * 11.3, groupes: Object.fromEntries(bras.map((b) => [b.id, Math.abs(Math.cos(b.cap - axe)) > 0.7 ? 0 : 1])) };
  }
  let longueurTotale = routes.reduce((acc, r) => acc + r.points[r.points.length - 1].s, 0);
  const longueurAvant = routes.slice(0, nbS).reduce((acc, r) => acc + r.points[r.points.length - 1].s, 0);
  /** Routes déjà là avant les terres lointaines : leurs équipements se posent d'abord, comme si elles étaient seules. */
  const routesAvant = lointain ? routes.slice(0, nbS) : routes, routesLoin = lointain ? routes.slice(nbS, nbSL) : [];
  const longueurLoin = longueurAvant + routesLoin.reduce((acc, r) => acc + r.points[r.points.length - 1].s, 0);
  const routePar = new Map(routes.map((r) => [r.id, r]));

  // Relief terrassé le long des routes : c'est lui que voient la physique, le rendu, les biomes et le décor
  const terrassement = creerTerrassement(routes, hauteurBrute, DEMI_TERRASSES[etape]);
  const plages: LieuTaxi[] = [];
  const hauteurNaturelle = (x: number, z: number): number => { const h = hauteurBrute(x, z) + terrassement.hauteur(x, z); return plages.length ? creuser(plages, x, z, h) : h; };
  const lireBiome = (x: number, z: number, y = hauteurNaturelle(x, z)): Biome => biomeBrut(x, z, y);

  // Aires de service : surlargeur revêtue d'un seul côté de la chaussée, avec biseaux d'entrée et de sortie
  const occupe = new Map<string, Uint8Array>();
  for (const va of voiesAux) {
    const r = routePar.get(va.routeId);
    if (!r) continue;
    const n = r.points.length, total = r.points[n - 1].s;
    const tab = new Float32Array(n), occ = new Uint8Array(n);
    for (let k = 0; k < n; k++) { tab[k] = 3.5 * va.profil(r.points[k].s, total); if (tab[k] > 0) occ[k] = 1; }
    if (va.cote > 0) r.surLargeurD = tab; else r.surLargeurG = tab;
    r.surLargeurStabilisee = new Uint8Array(n);
    occupe.set(r.id, occ);
  }
  const reserverAire = (routeId: string, frac: number, cote: 1 | -1, profondeur: number, plat: number, biseau: number, stabilise = false, essai = false) => {
    const r = routePar.get(routeId) ?? routes[0];
    const pts = r.points, n = pts.length, total = pts[n - 1].s, pasR = total / (n - 1);
    const occ = occupe.get(r.id) ?? new Uint8Array(n);
    occupe.set(r.id, occ);
    const demiLong = Math.ceil((plat / 2 + biseau) / pasR);
    const i0 = borne(Math.floor(n * frac), demiLong + 2, n - demiLong - 3);
    const fen = Math.round(70 / pasR);
    const rA = (N[r.noeudDepart ?? 0].rayon ?? RAYON_PLATEAU_DEFAUT) + 75, rB = (N[r.noeudArrivee ?? 0].rayon ?? RAYON_PLATEAU_DEFAUT) + 75;
    let best = i0, bestScore = Infinity;
    for (let i = i0 - fen; i <= i0 + fen; i++) {
      if (i - demiLong < 1 || i + demiLong > n - 2) continue;
      if (pts[i - demiLong].s < rA || total - pts[i + demiLong].s < rB) continue;
      let libre = true, courb = 0;
      for (let k = i - demiLong; k <= i + demiLong; k++) { if (occ[k]) libre = false; courb = Math.max(courb, Math.abs(pts[k].courbure)); }
      if (!libre) continue;
      const pente = Math.abs(pts[i + demiLong].y - pts[i - demiLong].y) / (pts[i + demiLong].s - pts[i - demiLong].s);
      const score = pente * 60 + courb * 900 + Math.abs(i - i0) * 0.01;
      if (score < bestScore) { bestScore = score; best = i; }
    }
    if (essai) return { r, p: pts[best], ok: bestScore < Infinity };
    elargir(r, best, cote, demiLong, profondeur, plat, biseau, stabilise);
    return { r, p: pts[best], ok: true };
  };
  const elargir = (r: TronconRoute, best: number, cote: 1 | -1, demiLong: number, profondeur: number, plat: number, biseau: number, stabilise: boolean) => {
    const pts = r.points, n = pts.length, occ = occupe.get(r.id)!;
    const tab = (cote > 0 ? r.surLargeurD : r.surLargeurG) as Float32Array | undefined ?? new Float32Array(n);
    if (cote > 0) r.surLargeurD = tab; else r.surLargeurG = tab;
    const stab = (r.surLargeurStabilisee as Uint8Array | undefined) ?? new Uint8Array(n);
    r.surLargeurStabilisee = stab;
    const sC = pts[best].s;
    for (let k = Math.max(0, best - demiLong - 1); k <= Math.min(n - 1, best + demiLong + 1); k++) {
      const e = profondeur * (1 - lisse(plat / 2, plat / 2 + biseau, Math.abs(pts[k].s - sC)));
      if (e > tab[k]) tab[k] = e;
      if (e > 0) { occ[k] = 1; stab[k] = stabilise ? 1 : 0; }
    }
    for (let k = Math.max(0, best - demiLong - 4); k <= Math.min(n - 1, best + demiLong + 4); k++) occ[k] = 1;
  };

  // Grille spatiale locale O(1) pour placer les bâtiments proprement sans jamais empiéter sur une route ou une aire
  const cellDist = 60;
  const grilleDist = new Map<number, { x: number; z: number; demi: number }[]>();
  const cleDist = (cx: number, cz: number) => (cx + 1024) * 4096 + (cz + 1024);
  const indexerDistances = () => {
    grilleDist.clear();
    for (const r of routes) {
      for (let i = 0; i < r.points.length; i += 2) {
        const p = r.points[i];
        const demi = r.largeur / 2 + Math.max(r.surLargeurD?.[i] ?? 0, r.surLargeurG?.[i] ?? 0);
        const k = cleDist(Math.floor(p.x / cellDist), Math.floor(p.z / cellDist));
        const l = grilleDist.get(k);
        if (l) l.push({ x: p.x, z: p.z, demi });
        else grilleDist.set(k, [{ x: p.x, z: p.z, demi }]);
      }
    }
  };
  const distRouteMin = (x: number, z: number): number => {
    const cx = Math.floor(x / cellDist), cz = Math.floor(z / cellDist);
    let best = Infinity;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const l = grilleDist.get(cleDist(cx + dx, cz + dz));
      if (!l) continue;
      for (const p of l) {
        const ex = x - p.x, ez = z - p.z;
        const d = Math.sqrt(ex * ex + ez * ez) - p.demi;
        if (d < best) best = d;
      }
    }
    return best;
  };

  // Tous les points de toutes les routes, par cases de 60 m : « une autre route passe-t-elle à moins de tant ? »
  const casesPoints = new Map<number, { p: PointRoute; r: TronconRoute }[]>();
  const indexerPoints = () => { for (const r of routes) for (const p of r.points) {
    const k = cleDist(Math.floor(p.x / cellDist), Math.floor(p.z / cellDist)), l = casesPoints.get(k);
    if (l) l.push({ p, r }); else casesPoints.set(k, [{ p, r }]);
  } };
  indexerPoints();
  const autreRoutePres = (de: TronconRoute, x: number, z: number, limite: (q: TronconRoute) => number): boolean => {
    const cx = Math.floor(x / cellDist), cz = Math.floor(z / cellDist);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of casesPoints.get(cleDist(cx + a, cz + b)) ?? []) if (q.r !== de && Math.hypot(q.p.x - x, q.p.z - z) < limite(q.r)) return true;
    return false;
  };

  // 10 stations-service : voie de ravitaillement posée sur une bretelle bitumée longeant la chaussée
  const placerStation = (idS: string, nomS: string, routeId: string, frac: number, prix: number, cote: 1 | -1 = 1): Station => {
    const { r, p } = reserverAire(routeId, frac, cote, 12.5, 22, 18);
    const dec = r.largeur / 2 + 7.5;
    return {
      id: idS, nom: nomS,
      x: p.x - p.tz * dec * cote,
      z: p.z + p.tx * dec * cote,
      cap: Math.atan2(p.tx, -p.tz),
      marque: "Relais",
      prixEssence: prix,
    };
  };

  const stations: Station[] = [
    placerStation("st-ville", "Station Port-Azur", "ville-m1", 0.55, 1.77, 1),
    placerStation("st-auto", "Station Paddock Autodrome", "acces-autodrome", 0.72, 1.87, 1),
    placerStation("st-droite", "Aire A1 Ligne Droite", "a1-droite", 0.50, 1.91, 1),
    placerStation("st-port", "Relais du Port", "bretelle-port", 0.58, 1.80, 1),
    placerStation("st-phare", "Aire du Phare", "a1-phare", 0.52, 1.86, 1),
    placerStation("st-canyon", "Station Roc-Rouge", "a1-canyon", 0.50, 1.89, 1),
    placerStation("st-belv", "Aire du Belvédère", "a1-nord-ouest", 0.45, 1.94, -1),
    placerStation("st-col", "Relais du Col", "col-alpin", 0.88, 1.99, 1),
    placerStation("st-glaciers", "Aire des Glaciers", "a1-glaciers", 0.48, 1.95, -1),
    placerStation("st-foret", "Relais de Val-Pin", "valpin-autodrome", 0.35, 1.84, -1),
  ];
  if (etendue) stations.push(
    placerStation("st-est", "Station de Saint-Clair", "est-acces", 0.5, 1.85, 1),
    placerStation("st-vergers", "Relais des Vergers", "route-vergers", 0.5, 1.82, -1),
    placerStation("st-corniche", "Aire de la Corniche", "corniche-est-terres", 0.5, 1.97, 1),
    placerStation("st-nord", "Relais du Col du Nord", "col-nord-est", 0.3, 2.01, 1),
    placerStation("st-ile", "Station de l'Île", "ile-nord", 0.5, 2.03, -1),
  );

  // 5 garages BD : baie d'accueil sur la bretelle, atelier toujours du côté opposé à la chaussée
  const placerGarage = (idG: string, nomG: string, routeId: string, frac: number, specialite: string, cote: 1 | -1 = -1): Garage => {
    const { r, p } = reserverAire(routeId, frac, cote, 11.4, 20, 18);
    const dec = r.largeur / 2 + 8.0;
    return {
      id: idG, nom: nomG, specialite,
      x: p.x - p.tz * dec * cote,
      z: p.z + p.tx * dec * cote,
      cap: Math.atan2(p.tx, -p.tz) + (cote > 0 ? 0 : Math.PI),
    };
  };

  const garages: Garage[] = [
    placerGarage("gar-ville", "Garage BD Port-Azur", "ville-s1", 0.48, "Ville & Sport", -1),
    placerGarage("gar-auto", "Garage BD Autodrome", "circuit-stands", 0.25, "Circuit & Chrono", 1),
    placerGarage("gar-port", "Garage BD du Port", "bretelle-sud", 0.48, "Vitesse & Turbo", -1),
    placerGarage("gar-canyon", "Garage BD Roc-Rouge", "route-canyon-est", 0.55, "Raid & 4×4", 1),
    placerGarage("gar-cimes", "Garage BD des Cimes", "vallee-nord", 0.65, "Col & Rallye", -1),
  ];
  if (etendue) garages.push(
    placerGarage("gar-stclair", "Garage BD Saint-Clair", "est-acces", 0.82, "Ville & Grand Tourisme", -1),
    placerGarage("gar-portsc", "Garage BD du Quai", "route-plage", 0.6, "Corniche & Cabriolets", 1),
    placerGarage("gar-nord", "Garage BD de Roche-Grise", "route-roche-grise", 0.5, "Montagne & Rallye", -1),
  );

  // 12 points relais colis, chacun sur une petite aire stabilisée ; jamais au bord d'une autoroute, où l'on ne s'arrête que sur une aire
  const placerRelais = (idR: string, nomR: string, routeId: string, frac: number, difficulte: number, cote: 1 | -1 = 1): PointRelais => {
    const { r, p } = reserverAire(routeId, frac, cote, 5.6, 12, 9, true);
    const dec = r.largeur / 2 + 3.4;
    return {
      id: idR, nom: nomR, zone: r.zone,
      x: p.x - p.tz * dec * cote,
      z: p.z + p.tx * dec * cote,
      cap: Math.atan2(p.tx, -p.tz) + (cote > 0 ? 0 : Math.PI),
      difficulte,
    };
  };

  const relais: PointRelais[] = [
    placerRelais("rel-ville", "Dépôt Port-Azur", "ville-n1", 0.55, 1.0, -1),
    placerRelais("rel-port", "Entrepôt du Port", "bretelle-port", 0.30, 1.0, -1),
    placerRelais("rel-auto", "Logistique Autodrome", "acces-autodrome", 0.45, 1.05, -1),
    placerRelais("rel-a1", "Hub A1 Sud", "bretelle-sud", 0.76, 1.0, 1),
    placerRelais("rel-plage", "Relais Plage Sud-Est", "autodrome-plage", 0.84, 1.1, 1),
    placerRelais("rel-dunes", "Comptoir des Dunes", "valpin-dunes", 0.82, 1.15, -1),
    placerRelais("rel-phare", "Comptoir du Phare", "corniche-phare", 0.72, 1.15, -1),
    placerRelais("rel-canyon", "Relais Roc-Rouge", "route-canyon-est", 0.30, 1.25, -1),
    placerRelais("rel-belv", "Relais du Belvédère", "crete-nord", 0.5, 1.3, 1),
    placerRelais("rel-foret", "Scierie de la Forêt", "rallye-gravier", 0.52, 1.35, -1),
    placerRelais("rel-col", "Refuge du Col", "col-alpin", 0.80, 1.45, -1),
    placerRelais("rel-glaciers", "Base des Glaciers", "descente-glaciers", 0.84, 1.4, 1),
  ];
  if (etendue) relais.push(
    placerRelais("rel-stclair", "Halle de Saint-Clair", "est-acces", 0.25, 1.2, 1),
    placerRelais("rel-plagesc", "Criée du Port", "route-plage", 0.85, 1.25, -1),
    placerRelais("rel-vergers", "Coopérative des Vergers", "tour-du-lac", 0.15, 1.3, 1),
    placerRelais("rel-lac", "Auberge du Lac", "route-pointe", 0.5, 1.4, -1),
    placerRelais("rel-corniche", "Belvédère de la Corniche", "corniche-lac", 0.35, 1.45, -1),
    placerRelais("rel-colnord", "Chalet du Col du Nord", "col-nord-ouest", 0.25, 1.55, 1),
    placerRelais("rel-roche", "Carrière de Roche-Grise", "route-roche-grise", 0.3, 1.5, -1),
    placerRelais("rel-ile", "Comptoir des Mouettes", "ile-sud", 0.5, 1.6, -1),
  );
  // Autres garages du monde agrandi : répartis au plus loin les uns des autres sur les routes libres, réseau BD majoritaire
  const repartir = (suite: readonly IdEnseigne[], ici: TronconRoute[]) => {
    const candidats = ici.filter((r) => r.surface === "bitume" && r.niveau === 0 && r.voies < 4 && !r.sensUnique && !estRueUrbaine(r.id) && !r.id.startsWith("circuit-") && r.points[r.points.length - 1].s > 420)
      .flatMap((r) => [0.3, 0.5, 0.7].flatMap((frac) => ([1, -1] as const).map((cote) => ({ r, frac, cote })))), noms = new Set<string>(), exclus = new Set<object>(), vus = new Set<object>();
    for (const enseigne of suite) {
      // La première concession moto se place près de Port-Azur ; ensuite chaque enseigne s'éloigne au plus des siennes.
      const siens = garages.filter((g) => (g.propre === "moto") === (enseigne === "moto")), pres = enseigne === "moto" && !siens.length;
      let mieux: (typeof candidats)[number] | null = null, loin = pres ? -Infinity : 900;
      for (const q of candidats) {
        const p = q.r.points[Math.floor(q.r.points.length * q.frac)], tout = Math.min(...garages.map((g) => Math.hypot(g.x - p.x, g.z - p.z)));
        if (tout < 380) continue;
        const d = pres ? -Math.hypot(p.x, p.z - 1700) : Math.min(...siens.map((g) => Math.hypot(g.x - p.x, g.z - p.z)), tout * 2);
        if (d <= loin || exclus.has(q)) continue;
        const a = reserverAire(q.r.id, q.frac, q.cote, 11.4, 20, 18, false, true); if (!a.ok) continue;
        // L'atelier tient sur la terre ferme, sans talus ni autre route au fond de la parcelle.
        const dec = q.r.largeur / 2 + 8, fond = [6, 12, 18].map((e) => hauteurBrute(a.p.x - a.p.tz * (dec + e) * q.cote, a.p.z + a.p.tx * (dec + e) * q.cote));
        if (fond.some((y) => y < 1.5 || Math.abs(y - a.p.y) > 5)) { exclus.add(q); continue; }
        const cx = a.p.x - a.p.tz * dec * q.cote, cz = a.p.z + a.p.tx * dec * q.cote;
        if (!vus.has(q)) {
          vus.add(q);
          if (autreRoutePres(q.r, cx, cz, () => 45)) { exclus.add(q); continue; }
        }
        loin = d; mieux = q;
      }
      if (!mieux) continue;
      const base = mieux.r.nom.replace(/^(Route|Rue|Avenue|Voie|Chemin|Boulevard|Bretelle) (de la |de l'|des |du |de |d')?/i, ""), titre = (base.charAt(0).toUpperCase() + base.slice(1)).replace(/ *\(.*\)/, "");
      let lieu = titre; for (let k = 2; noms.has(lieu); k++) lieu = `${titre} ${["Nord", "Sud", "Est", "Ouest"][k % 4]}`;
      noms.add(lieu);
      garages.push({ ...placerGarage(`gar-r${garages.length}`, "", mieux.r.id, mieux.frac, enseigne === "moto" ? "Motos toutes marques" : "Toutes marques", mieux.cote), propre: enseigne, lieu });
    }
  };
  if (etendue) repartir(["moto", "ad", "boulon", "moto", "ad", "virage", "ad", "moto", "douze", "ad", "moto", "ad", "bielle", "ad", "moto", "ad", "moto", "ad", "ad", "ad", "ad", "ad"], routesAvant);
  // Sur les autres îles, deux des cinq garages sont des concessions moto.
  if (!etendue) garages[2].propre = garages[4].propre = "moto";
  for (const g of garages) { g.propre ??= "ad"; g.lieu ??= g.nom.replace(/^Garage BD /, ""); }
  habillerGarages(garages, false);
  // Terre-plein central des 2×2 voies : 3 ou 4 coupures de demi-tour par grande ligne, en alignement droit,
  // loin des carrefours et hors des aires de service
  if (options.terrePlein) for (const r of routes) {
    if (r.voies < 4) continue;
    const pts = r.points, n = pts.length, total = pts[n - 1].s, pasR = total / (n - 1);
    const coupures: { s0: number; s1: number }[] = [];
    if (r.niveau === 0 && total > 1500) {
      const nbC = total > 2600 ? 4 : 3, fen = Math.round(110 / pasR), marge = Math.round(40 / pasR);
      for (let k = 1; k <= nbC; k++) {
        const i0 = Math.round(((n - 1) * k) / (nbC + 1));
        let best = -1, bestC = Infinity;
        for (let i = i0 - fen; i <= i0 + fen; i++) {
          if (i < marge || i > n - 1 - marge || pts[i].s < 320 || total - pts[i].s < 320) continue;
          let c = 0, occupee = false;
          for (let q = i - marge; q <= i + marge; q++) {
            c = Math.max(c, Math.abs(pts[q].courbure));
            if ((r.surLargeurD && r.surLargeurD[q] > 0) || (r.surLargeurG && r.surLargeurG[q] > 0)) occupee = true;
          }
          if (!occupee && c + Math.abs(i - i0) * 1e-6 < bestC) { bestC = c + Math.abs(i - i0) * 1e-6; best = i; }
        }
        if (best >= 0) coupures.push({ s0: pts[best].s - LONGUEUR_COUPURE / 2, s1: pts[best].s + LONGUEUR_COUPURE / 2 });
      }
    }
    r.terrePlein = { demi: DEMI_TERRE_PLEIN, coupures };
  }
  if (lointain) {
    stations.push(...EQUIPEMENTS_LOINTAINS.stations.map((q) => placerStation(...q)));
    relais.push(...EQUIPEMENTS_LOINTAINS.relais.map((q) => placerRelais(...q)));
  }
  indexerDistances();

  // ===== Bâtiments =====
  const batiments: BatimentMonde[] = [];
  const arbres: { x: number; z: number; e: number; palmier?: true }[] = [];
  const murMaison = [0xe9dcc2, 0xdccbb0, 0xd2d7da, 0xe8d5b8, 0xdfc4a8];
  const murImm = [0xdde1e6, 0xcfd5dc, 0xe4ddd1, 0xc8cfd8, 0xdad0c5, 0xe6d3bd, 0xd8c7b4, 0xc9d3cf];
  const toitPalette = [0xb5533c, 0x9c4a38, 0x566474, 0x7a4e3b];
  const choisir = (l: number[]) => l[Math.floor(rng() * l.length)];

  const libreService = (x: number, z: number, demi: number) => {
    if (stations.some((s) => Math.hypot(x - s.x, z - s.z) < demi + 17)) return false;
    if (garages.some((g) => Math.hypot(x - g.x, z - g.z) < demi + 20)) return false;
    if (relais.some((r) => Math.hypot(x - r.x, z - r.z) < demi + 13)) return false;
    return true;
  };
  const anciens = N.slice(0, nbNL);
  const libreCarrefour = (x: number, z: number, demi: number) =>
    anciens.every((nd) => Math.abs(x - nd.x) > 90 || Math.abs(z - nd.z) > 90 || Math.hypot(x - nd.x, z - nd.z) > (nd.rayon ?? RAYON_PLATEAU_DEFAUT) + demi + 3);
  const libreBatiment = (x: number, z: number, demi: number, margeRoute = 7.5) => {
    if (distRouteMin(x, z) < demi + margeRoute) return false;
    if (!libreService(x, z, demi) || !libreCarrefour(x, z, demi)) return false;
    if (batiments.some((b) => Math.abs(x - b.x) < 90 && Math.abs(z - b.z) < 90 && Math.hypot(x - b.x, z - b.z) < demi + Math.hypot(b.largeur, b.profondeur) / 2 + 4.5)) return false;
    if (hauteurNaturelle(x, z) < 3.0) return false;
    return true;
  };

  // ----- Port-Azur : fronts de rue continus, cœurs d'îlot bâtis, placettes arborées et repères -----
  const RECUL_FACADE = 10.2; // axe de rue -> façade : demi-chaussée + trottoir 2,6 m + marge
  /** Emprise rectangulaire libre : ni chaussée, ni trottoir, ni aire, ni plateau de carrefour. */
  const emprisePossible = (x: number, z: number, l: number, p: number) => {
    const hl = l / 2, hp = p / 2;
    // Loin de toute rue (cœur d'îlot) : inutile d'examiner le contour
    if (distRouteMin(x, z) > Math.hypot(hl, hp) + 12 && libreCarrefour(x, z, Math.hypot(hl, hp))) return libreService(x, z, Math.hypot(hl, hp));
    for (const [ox, oz] of [[-hl, -hp], [hl, -hp], [-hl, hp], [hl, hp], [0, -hp], [0, hp], [-hl, 0], [hl, 0]]) {
      if (distRouteMin(x + ox, z + oz) < 3.7) return false;
      for (let ni = 0; ni <= 8; ni++) { const nd = N[ni]; if (Math.hypot(x + ox - nd.x, z + oz - nd.z) < (nd.rayon ?? RAYON_PLATEAU_DEFAUT) + 2.5) return false; }
    }
    return libreService(x, z, Math.hypot(hl, hp));
  };
  const batir = (x: number, z: number, l: number, p: number, ilot: number, immeuble: boolean, dCentre: number) => {
    if (!emprisePossible(x, z, l, p)) return false;
    batiments.push({
      x, z, cap: 0, largeur: l, profondeur: p, ilot,
      hauteur: immeuble ? 9.5 + rng() * 9 + Math.max(0, (520 - dCentre) / 520) * 12 : 5.6 + rng() * 3.2,
      mur: immeuble ? choisir(murImm) : choisir(murMaison),
      toit: immeuble ? 0x475261 : choisir(toitPalette),
      style: immeuble ? "immeuble" : "maison",
    });
    return true;
  };
  const xsV = [N[0].x, N[1].x, N[2].x], zsV = [N[0].z, N[3].z, N[6].z];
  const reperes: { style: BatimentMonde["style"]; l: number; p: number; h: number; mur: number; toit: number }[] = [
    { style: "immeuble", l: 38, p: 22, h: 16, mur: 0xefe6d2, toit: 0x8a3b2e }, // mairie
    { style: "maison", l: 16, p: 34, h: 11, mur: 0xe6dcc6, toit: 0x6a4a3a },    // nef de l'église
    { style: "hangar", l: 40, p: 26, h: 8, mur: 0xcdbfa6, toit: 0x7a4e3b },     // halle du marché
    { style: "immeuble", l: 30, p: 30, h: 22, mur: 0xd5dde4, toit: 0x3f4a58 },  // tour de bureaux
  ];
  for (let bi = 0; bi < 2; bi++) for (let bj = 0; bj < 2; bj++) {
    const ilot = bi * 2 + bj;
    const x0 = xsV[bi] + RECUL_FACADE, x1 = xsV[bi + 1] - RECUL_FACADE;
    const z0 = zsV[bj] + RECUL_FACADE, z1 = zsV[bj + 1] - RECUL_FACADE;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const dC = (x: number, z: number) => Math.hypot(x - N[4].x, z - N[4].z);
    // Fronts nord et sud (immeubles mitoyens le long des rues est-ouest)
    for (const [zF, sens] of [[z0, 1], [z1, -1]] as const) {
      let x = x0;
      while (x < x1 - 14) {
        const l = Math.min(x1 - x, 17 + rng() * 13), p = 14 + rng() * 6;
        if (rng() < 0.1) { x += 9; continue; } // passage vers le cœur d'îlot
        batir(x + l / 2, zF + (sens * p) / 2, l, p, ilot, dC(x, zF) < 640 || rng() < 0.4, dC(x + l / 2, zF));
        x += l;
      }
    }
    // Fronts ouest et est, entre les deux fronts précédents
    for (const [xF, sens] of [[x0, 1], [x1, -1]] as const) {
      let z = z0 + 21.5;
      while (z < z1 - 21.5 - 14) {
        const l = Math.min(z1 - 21.5 - z, 17 + rng() * 13), p = 14 + rng() * 6;
        if (rng() < 0.1) { z += 9; continue; }
        batir(xF + (sens * p) / 2, z + l / 2, p, l, ilot, dC(xF, z) < 640 || rng() < 0.4, dC(xF, z + l / 2));
        z += l;
      }
    }
    // Cœur d'îlot : immeubles et maisons de ville en quinconce, placette centrale arborée avec son repère
    for (let gx = x0 + 52; gx < x1 - 40; gx += 47) for (let gz = z0 + 50; gz < z1 - 40; gz += 45) {
      const dPl = Math.hypot(gx - cx, gz - cz);
      if (dPl < 78) continue;
      if (rng() < 0.22) { arbres.push({ x: gx + j(6), z: gz + j(6), e: 0.9 + rng() * 0.5 }); continue; }
      const l = 20 + rng() * 10, p = 15 + rng() * 8;
      batir(gx + j(3), gz + j(3), l, p, ilot, dC(gx, gz) < 430 && rng() < 0.75, dC(gx, gz) + 160);
    }
    const rep = reperes[ilot];
    batiments.push({ x: cx, z: cz, cap: 0, largeur: rep.l, profondeur: rep.p, hauteur: rep.h, mur: rep.mur, toit: rep.toit, style: rep.style, ilot });
    if (ilot === 1) batiments.push({ x: cx + 14, z: cz - 22, cap: 0, largeur: 8, profondeur: 8, hauteur: 21, mur: 0xebe0ca, toit: 0x4b5868, style: "clocher" });
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      arbres.push({ x: cx + Math.cos(a) * 58, z: cz + Math.sin(a) * 58, e: 1.0 + rng() * 0.4 });
    }
  }
  // Maisons de faubourg sur le pourtour extérieur de la grille
  {
    const ext = RECUL_FACADE + 3;
    const rangee = (horizontal: boolean, fixe: number, de: number, a: number, sens: number) => {
      let t = de + 30;
      while (t < a - 44) {
        const l = 11 + rng() * 6, p = 9.5 + rng() * 3;
        const x = horizontal ? t + l / 2 : fixe + (sens * p) / 2, z = horizontal ? fixe + (sens * p) / 2 : t + l / 2;
        if (hauteurNaturelle(x, z) > 3) batir(x, z, horizontal ? l : p, horizontal ? p : l, 4, false, 9999);
        t += l + 5 + rng() * 7;
      }
    };
    rangee(true, zsV[0] - ext, xsV[0], xsV[2], -1);
    rangee(true, zsV[2] + ext, xsV[0], xsV[2], 1);
    rangee(false, xsV[0] - ext, zsV[0], zsV[2], -1);
    rangee(false, xsV[2] + ext, zsV[0], zsV[2], 1);
  }
  // Arbres d'alignement sur les trottoirs (entre deux lampadaires), hors carrefours et bretelles
  for (const r of routes) {
    if (!estRueUrbaine(r.id)) continue;
    const tirage = r.id.startsWith("ville-") ? rng : r.id.startsWith("ville2-") ? rngTerres : rngTerresLoin; // Port-Azur garde sa suite de tirages, donc ses bâtiments
    const demi = r.largeur / 2, total = r.points[r.points.length - 1].s;
    const rA = (N[r.noeudDepart ?? 0].rayon ?? RAYON_PLATEAU_DEFAUT) + 6, rB = (N[r.noeudArrivee ?? 0].rayon ?? RAYON_PLATEAU_DEFAUT) + 6;
    for (let i = 4; i < r.points.length - 4; i += 3) {
      if (i % 9 === 0) continue;
      const p = r.points[i];
      if (p.s < rA || total - p.s < rB) continue;
      for (const c of [-1, 1]) {
        const sur = c > 0 ? r.surLargeurD : r.surLargeurG;
        if (sur && (sur[i] > 0 || sur[Math.max(0, i - 3)] > 0 || sur[Math.min(r.points.length - 1, i + 3)] > 0)) continue;
        arbres.push({ x: p.x - p.tz * (demi + 1.9) * c, z: p.z + p.tx * (demi + 1.9) * c, e: 0.62 + tirage() * 0.2 });
      }
    }
  }

  const semerQuartier = (cx: number, cz: number, rayonQ: number, nb: number, style: BatimentMonde["style"], aligne = false, tirage = rng) => {
    let reste = nb;
    for (let i = 0; i < nb * 8 && reste > 0; i++) {
      const a = tirage() * Math.PI * 2;
      const d = 32 + tirage() * rayonQ;
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const l = style === "hangar" ? 16 + tirage() * 10 : 9 + tirage() * 5;
      const p = style === "hangar" ? 22 + tirage() * 12 : 10 + tirage() * 5;
      if (!libreBatiment(x, z, Math.hypot(l, p) / 2, 8.5)) continue;
      batiments.push({
        x, z, cap: aligne ? (Math.floor(tirage() * 2) * Math.PI) / 2 : tirage() * Math.PI * 2,
        largeur: l, profondeur: p,
        hauteur: style === "hangar" ? 7.5 : 4.5 + tirage() * 3.8,
        mur: style === "hangar" ? 0xcfd6d8 : murMaison[Math.floor(tirage() * murMaison.length)],
        toit: style === "hangar" ? 0x566474 : toitPalette[Math.floor(tirage() * toitPalette.length)],
        style,
      });
      reste--;
    }
  };
  semerQuartier(N[12].x, N[12].z - 120, 260, 10, "hangar", true); // Zone Portuaire
  semerQuartier(N[9].x + 120, N[9].z + 180, 220, 6, "hangar", true); // Stands Autodrome
  semerQuartier(N[25].x, N[25].z, 260, 10, "maison", false); // Hameau Roc-Rouge
  semerQuartier(N[30].x, N[30].z, 260, 10, "maison", false); // Village Val-Pin

  // ----- Terres nouvelles : Saint-Clair (fronts de cours), villages-rues, port, hameau de l'île -----
  if (etendue) {
    const choisirT = (l: number[]) => l[Math.floor(rngTerres() * l.length)];
    const centreSC = N.find((nd) => nd.nom === "Place de Saint-Clair")!;
    // Emprise axe-alignée libre : loin de toute chaussée, de tout plateau et de tout équipement
    const libreSC = (x: number, z: number, l: number, p: number) => {
      const hl = l / 2, hp = p / 2;
      for (const [ox, oz] of [[-hl, -hp], [hl, -hp], [-hl, hp], [hl, hp], [0, -hp], [0, hp], [-hl, 0], [hl, 0]]) if (distRouteMin(x + ox, z + oz) < 3.7) return false;
      return libreService(x, z, Math.hypot(hl, hp)) && libreCarrefour(x, z, Math.hypot(hl, hp) - 1);
    };
    const poser = (x: number, z: number, l: number, p: number, immeuble: boolean, ilot: number) => {
      if (!libreSC(x, z, l, p) || hauteurNaturelle(x, z) < 3) return;
      batiments.push({
        x, z, cap: 0, largeur: l, profondeur: p, ilot,
        hauteur: immeuble ? 9.5 + rngTerres() * 8 : 5.6 + rngTerres() * 3.2,
        mur: immeuble ? choisirT(murImm) : choisirT(murMaison), toit: immeuble ? 0x475261 : choisirT(toitPalette), style: immeuble ? "immeuble" : "maison",
      });
    };
    // Les quatre cours rayonnants : immeubles mitoyens des deux côtés, plus bas vers les portes
    const recul = 5.2 + 2.6 + 1.2;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (const cote of [-1, 1]) {
        let t = 26;
        while (t < 300) {
          const l = 16 + rngTerres() * 12, p = 13 + rngTerres() * 6;
          const xc = centreSC.x + dx * (t + l / 2) + (dx === 0 ? cote * (recul + p / 2) : 0);
          const zc = centreSC.z + dz * (t + l / 2) + (dz === 0 ? cote * (recul + p / 2) : 0);
          if (rngTerres() > 0.08) poser(xc, zc, dx === 0 ? p : l, dx === 0 ? l : p, t < 210 || rngTerres() < 0.35, 5);
          t += l;
        }
      }
    }
    // Quartiers entre les cours : maisons en quinconce et jardins arborés
    for (let gx = -280; gx <= 280; gx += 46) for (let gz = -280; gz <= 280; gz += 44) {
      const d = Math.hypot(gx, gz);
      if (d < 70 || d > 300 || Math.abs(gx) < 40 || Math.abs(gz) < 40) continue;
      const x = centreSC.x + gx + (rngTerres() - 0.5) * 8, z = centreSC.z + gz + (rngTerres() - 0.5) * 8;
      if (rngTerres() < 0.3) { if (distRouteMin(x, z) > 6) arbres.push({ x, z, e: 0.9 + rngTerres() * 0.5 }); continue; }
      poser(x, z, 13 + rngTerres() * 7, 11 + rngTerres() * 5, d < 170 && rngTerres() < 0.5, 6);
    }
    // Villages-rues : maisons alignées sur la rue principale, tournées vers elle
    for (const idV of ["village-vergers", "village-lac", "village-roche", "village-port"]) {
      const r = routePar.get(idV);
      if (!r) continue;
      for (let i = 4; i < r.points.length - 4; i += 3) for (const cote of [-1, 1]) {
        if (rngTerres() < 0.18) continue;
        const pt = r.points[i], l = 10 + rngTerres() * 5, p = 9 + rngTerres() * 4, dec = r.largeur / 2 + 5.5 + p / 2;
        const x = pt.x - pt.tz * dec * cote, z = pt.z + pt.tx * dec * cote;
        if (!libreBatiment(x, z, Math.hypot(l, p) / 2, 1.2)) continue;
        batiments.push({ x, z, cap: Math.atan2(pt.tx, -pt.tz), largeur: l, profondeur: p, hauteur: 5 + rngTerres() * 3, mur: choisirT(murMaison), toit: choisirT(toitPalette), style: "maison" });
      }
    }
    // Vergers : parcelles d'arbres fruitiers en rangs, de part et d'autre de la route
    for (const [cx, cz] of [[7560, 60], [7180, -120], [7640, -190], [7230, -480], [7330, -960]]) {
      for (let a = -5; a <= 5; a++) for (let b = -3; b <= 3; b++) {
        const x = cx + a * 9, z = cz + b * 11;
        if (distRouteMin(x, z) < 6 || !libreService(x, z, 2) || !libreCarrefour(x, z, 2) || batiments.some((q) => Math.abs(q.x - x) < 12 && Math.abs(q.z - z) < 12)) continue;
        arbres.push({ x, z, e: 0.72 + rngTerres() * 0.18 });
      }
    }
    const quai = N.find((nd) => nd.nom === "Quai de Saint-Clair"), ile = N.find((nd) => nd.nom === "Anse des Mouettes"), pointe = N.find((nd) => nd.nom === "Pointe du Lac");
    if (quai) semerQuartier(quai.x + 40, quai.z + 30, 170, 7, "hangar", true, rngTerres); // entrepôts du port
    if (ile) semerQuartier(ile.x + 90, ile.z - 40, 190, 8, "maison", false, rngTerres); // hameau de l'île
    if (pointe && libreBatiment(pointe.x + 60, pointe.z - 70, 5, 8)) batiments.push({ x: pointe.x + 60, z: pointe.z - 70, cap: 0, largeur: 6, profondeur: 6, hauteur: 24, mur: 0xf4efe2, toit: 0x2f5f9c, style: "phare" });
  }

  /** Villes en damier, villages-rues, hameaux et phares des terres lointaines. */
  const batirLointain = (t: TraceLointain, L: { lieux: readonly (readonly [string, string, string, number, boolean, [string, number, (1 | -1)?][]])[] } = EQUIPEMENTS_LOINTAINS, rngLoin = rngTerresLoin) => {
    const tirer = (l: number[]) => l[Math.floor(rngLoin() * l.length)];
    let ilot = 10;
    // Terrain des grands équipements (gare, mairie, marché) : 50 m derrière le milieu de leur rue, du côté imposé
    const reserves = L.lieux.flatMap(([, , , , , voies]) => voies).flatMap(([idR, f, cote]) => {
      const pts = cote && estRueUrbaine(idR) ? routePar.get(idR)?.points : undefined; if (!pts) return [];
      const p = pts[Math.round((pts.length - 1) * f)]; return [{ x: p.x - p.tz * 50 * cote!, z: p.z + p.tx * 50 * cote! }];
    });
    for (const v of t.villes) {
      const mx = v.xs[v.xs.length >> 1], mz = v.zs[v.zs.length >> 1], portee = Math.hypot(v.xs[0] - mx, v.zs[0] - mz);
      const libre = (x: number, z: number, l: number, p: number) => {
        const hl = l / 2, hp = p / 2;
        if (reserves.some((q) => Math.hypot(q.x - x, q.z - z) < 50 + Math.max(hl, hp))) return false;
        for (const [ox, oz] of [[-hl, -hp], [hl, -hp], [-hl, hp], [hl, hp], [0, -hp], [0, hp], [-hl, 0], [hl, 0]]) if (distRouteMin(x + ox, z + oz) < 3.7) return false;
        return libreService(x, z, Math.hypot(hl, hp)) && libreCarrefour(x, z, Math.hypot(hl, hp) - 1) && hauteurNaturelle(x, z) > 3;
      };
      const poser = (x: number, z: number, l: number, p: number, k: number, haut: boolean) => {
        if (!libre(x, z, l, p)) return;
        batiments.push({ x, z, cap: 0, largeur: l, profondeur: p, ilot: k, hauteur: haut ? 8.5 + rngLoin() * v.haut * (1.25 - Math.min(1, Math.hypot(x - mx, z - mz) / portee) * 0.8) : 5.4 + rngLoin() * 3, mur: tirer(v.murs ? [...v.murs] : haut ? murImm : murMaison), toit: haut && !v.murs ? 0x475261 : tirer(toitPalette), style: haut ? "immeuble" : "maison" });
      };
      const RECUL = 9.6;
      for (let i = 1; i < v.xs.length; i++) for (let k = 1; k < v.zs.length; k++, ilot++) {
        const x0 = v.xs[i - 1] + RECUL, x1 = v.xs[i] - RECUL, z0 = v.zs[k - 1] + RECUL, z1 = v.zs[k] - RECUL, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, dense = 1 - Math.hypot(cx - mx, cz - mz) / portee > 0.25;
        for (const [zF, s] of [[z0, 1], [z1, -1]] as const) for (let x = x0; x < x1 - 14;) {
          const l = Math.min(x1 - x, 15 + rngLoin() * 12), p = 12 + rngLoin() * 6; if (rngLoin() > 0.09) poser(x + l / 2, zF + (s * p) / 2, l, p, ilot, dense || rngLoin() < 0.45); x += l;
        }
        for (const [xF, s] of [[x0, 1], [x1, -1]] as const) for (let z = z0 + 19; z < z1 - 33;) {
          const l = Math.min(z1 - 19 - z, 15 + rngLoin() * 12), p = 12 + rngLoin() * 6; if (rngLoin() > 0.09) poser(xF + (s * p) / 2, z + l / 2, p, l, ilot, dense || rngLoin() < 0.45); z += l;
        }
        // Cœur d'îlot : un square planté sur deux, des maisons sur jardin ailleurs ; clocher ou halle au centre
        const square = (i + k) % 2 === 0;
        for (let gx = x0 + 44; gx < x1 - 34; gx += 34) for (let gz = z0 + 42; gz < z1 - 34; gz += 32) {
          const d = Math.hypot(gx - cx, gz - cz); if (d < 34) continue;
          if (square || rngLoin() < 0.3) arbres.push({ x: gx + (rngLoin() - 0.5) * 10, z: gz + (rngLoin() - 0.5) * 10, e: 0.85 + rngLoin() * 0.5 }); else poser(gx, gz, 12 + rngLoin() * 6, 10 + rngLoin() * 5, ilot, false);
        }
        if (square) batiments.push({ x: cx, z: cz, cap: 0, largeur: 30, profondeur: 18, hauteur: 11, mur: 0xe6dcc6, toit: 0x6a4a3a, style: "maison", ilot });
        if (square && i === 1) batiments.push({ x: cx + 24, z: cz, cap: 0, largeur: 7.5, profondeur: 7.5, hauteur: 22, mur: 0xebe0ca, toit: 0x4b5868, style: "clocher" });
      }
      // Faubourgs : maisons sur le pourtour
      for (const [horizontal, fixe, de, a, s] of [[true, v.zs[0], v.xs[0], v.xs[v.xs.length - 1], -1], ...(v.mer ? [] : [[true, v.zs[v.zs.length - 1], v.xs[0], v.xs[v.xs.length - 1], 1]] as const), [false, v.xs[0], v.zs[0], v.zs[v.zs.length - 1], -1], [false, v.xs[v.xs.length - 1], v.zs[0], v.zs[v.zs.length - 1], 1]] as const) for (const rang of [0, 1]) for (let q = de + 24; q < a - 36;) {
        const l = 11 + rngLoin() * 6, p = 9.5 + rngLoin() * 3, f = fixe + s * (12.6 + p / 2 + rang * 30); if (rngLoin() > 0.15 + rang * 0.25) { if (horizontal) poser(q + l / 2, f, l, p, ilot, false); else poser(f, q + l / 2, p, l, ilot, false); } q += l + 5 + rngLoin() * 8;
      }
      ilot++;
    }
    for (const idV of t.villages) {
      const r = routePar.get(idV)!;
      for (let i = 4; i < r.points.length - 4; i += 3) for (const cote of [-1, 1]) {
        if (rngLoin() < 0.16) continue;
        const pt = r.points[i], l = 10 + rngLoin() * 5, p = 9 + rngLoin() * 4, dec = r.largeur / 2 + 5.5 + p / 2, x = pt.x - pt.tz * dec * cote, z = pt.z + pt.tx * dec * cote;
        if (libreBatiment(x, z, Math.hypot(l, p) / 2, 1.2)) batiments.push({ x, z, cap: Math.atan2(pt.tx, -pt.tz), largeur: l, profondeur: p, hauteur: 5 + rngLoin() * 3, mur: tirer(murMaison), toit: tirer(toitPalette), style: "maison" });
      }
    }
    for (const q of t.semis) semerQuartier(q.x, q.z, q.r, q.n, q.style, q.style === "hangar", rngLoin);
    for (const q of t.phares) if (libreBatiment(q.x, q.z, 5, 8)) batiments.push({ x: q.x, z: q.z, cap: 0, largeur: 6, profondeur: 6, hauteur: 25, mur: 0xf4efe2, toit: 0x2f5f9c, style: "phare" });
  };

  // Phare iconique sur le Cap Ouest
  {
    const d21 = Math.hypot(N[21].x, N[21].z) || 1;
    batiments.push({ x: N[21].x + (N[21].x / d21) * 110 , z: N[21].z + (N[21].z / d21) * 110, cap: 0, largeur: 6, profondeur: 6, hauteur: 28, mur: 0xf4efe2, toit: 0xd8372f, style: "phare" });
  }
  // Refuge alpin au sommet du Col des Cimes : premier emplacement dégagé autour du carrefour
  for (const [ox, oz] of [[-78, -62], [74, -70], [-84, 72], [88, 66], [-118, -14], [0, 122], [126, 8], [0, -128]]) {
    if (!libreBatiment(N[27].x + ox, N[27].z + oz, 9, 8)) continue;
    batiments.push({ x: N[27].x + ox, z: N[27].z + oz, cap: 0.35, largeur: 14, profondeur: 10, hauteur: 5.8, mur: 0x9c7f5e, toit: 0x4b535e, style: "refuge" });
    break;
  }

  if (lointain) batirLointain(lointain);

  // ===== Lieux du taxi : placés après tout le reste, sans aléa ni recul de façade, donc sans rien déplacer =====
  const lieux: LieuTaxi[] = [];
  /** `voies` : routes essayées dans l'ordre, avec la fraction visée et, au besoin, le côté imposé. */
  const placerLieu = (genre: GenreLieu, idL: string, nomL: string, difficulte: number, stabilise: boolean, ...voies: [string, number, (1 | -1)?][]) => {
    for (const [routeId, frac, impose] of voies) {
      const r = routePar.get(routeId);
      if (!r) continue;
      // En ville, une simple encoche au ras du trottoir ; ailleurs, la même aire que les relais
      const rue = estRueUrbaine(r.id), prof = rue ? 3.2 : 5.6, plat = rue ? 11 : 12, biseau = rue ? 6 : 9, axe = r.largeur / 2 + (rue ? 1.7 : 3.4), rive = r.largeur / 2 + prof;
      const pts = r.points, n = pts.length, total = pts[n - 1].s, pasR = total / (n - 1), demiLong = Math.ceil((plat / 2 + biseau) / pasR), i0 = Math.round((n - 1) * frac), fen = Math.round(260 / pasR);
      const occ = occupe.get(r.id) ?? new Uint8Array(n); occupe.set(r.id, occ);
      const rA = (N[r.noeudDepart ?? 0].rayon ?? RAYON_PLATEAU_DEFAUT) + 45, rB = (N[r.noeudArrivee ?? 0].rayon ?? RAYON_PLATEAU_DEFAUT) + 45;
      const essais: { i: number; cote: 1 | -1; score: number }[] = [];
      for (let i = Math.max(demiLong + 1, i0 - fen); i <= Math.min(n - 2 - demiLong, i0 + fen); i += 2) {
        if (pts[i - demiLong].s < rA || total - pts[i + demiLong].s < rB) continue;
        let libre = true, courb = 0;
        for (let k = i - demiLong; k <= i + demiLong; k++) { if (occ[k]) libre = false; courb = Math.max(courb, Math.abs(pts[k].courbure)); }
        if (!libre || courb > 0.02) continue;
        const score = (Math.abs(pts[i + demiLong].y - pts[i - demiLong].y) / (pts[i + demiLong].s - pts[i - demiLong].s)) * 60 + courb * 900 + Math.abs(i - i0) * pasR * 0.01;
        for (const cote of [1, -1] as const) if (!impose || impose === cote) essais.push({ i, cote, score });
      }
      for (const { i, cote } of essais.sort((a, b) => a.score - b.score)) {
        const p = pts[i], en = (lo: number, la: number) => ({ x: p.x + p.tx * lo - p.tz * la * cote, z: p.z + p.tz * lo + p.tx * la * cote }), c = en(0, axe), fond = rive + EMPRISE_LIEU.profondeur;
        // Une petite route du maillage peut couper celle-ci en son milieu : jamais d'arrêt à ce carrefour, qu'il soit déjà tracé ou non
        if (MAILLAGE.noeuds.some(([, x, z]) => Math.hypot(x - c.x, z - c.z) < RAYON_PLATEAU_DEFAUT + 34)) continue;
        if ([...stations, ...garages].some((q) => Math.hypot(q.x - c.x, q.z - c.z) < 60) || relais.some((q) => Math.hypot(q.x - c.x, q.z - c.z) < 45) || lieux.some((q) => Math.hypot(q.x - c.x, q.z - c.z) < 150)) continue;
        // L'aire et son décor, points tous les mètres : ni bâtiment, ni eau, ni forte pente derrière
        const semis: { x: number; z: number }[] = [];
        for (let lo = -plat / 2 - biseau; lo <= plat / 2 + biseau; lo += 1) for (let la = r.largeur / 2 + 0.5; la <= (Math.abs(lo) <= EMPRISE_LIEU.demi + 0.5 ? fond : rive); la += 0.8) semis.push(en(lo, la));
        const pres = batiments.filter((b) => Math.abs(b.x - c.x) < 90 && Math.abs(b.z - c.z) < 90 && Math.hypot(b.x - c.x, b.z - c.z) < 24 + Math.hypot(b.largeur, b.profondeur) / 2);
        if (pres.some((b) => { const s = Math.sin(b.cap), k = Math.cos(b.cap); return semis.some((q) => { const dx = q.x - b.x, dz = q.z - b.z; return Math.abs(dx * k + dz * s) < b.largeur / 2 + 0.25 && Math.abs(dx * s - dz * k) < b.profondeur / 2 + 0.25; }); })) continue;
        const bas = en(0, fond + 3), yBas = hauteurNaturelle(bas.x, bas.z);
        if (yBas < 1.5 || (!rue && Math.abs(yBas - p.y) > 4)) continue;
        if (autreRoutePres(r, c.x, c.z, (q) => q.largeur / 2 + 24)) continue;
        elargir(r, i, cote, demiLong, prof, plat, biseau, stabilise);
        // Les arbres d'alignement cèdent la place
        for (let k = arbres.length - 1; k >= 0; k--) {
          const dx = arbres[k].x - p.x, dz = arbres[k].z - p.z, lo = Math.abs(dx * p.tx + dz * p.tz), la = (dz * p.tx - dx * p.tz) * cote;
          if (la > 0 && la < fond + 1.5 && lo < (la < rive + 0.6 ? plat / 2 + biseau : EMPRISE_LIEU.demi + 1)) arbres.splice(k, 1);
        }
        lieux.push({ id: `lieu-${idL}`, nom: nomL, zone: r.zone, x: c.x, z: c.z, cap: Math.atan2(p.tx, -p.tz) + (cote > 0 ? 0 : Math.PI), difficulte, genre, bord: rive - axe, ...(PLAGES_SAUVAGES.has(idL) ? { sauvage: true as const } : {}) });
        if (genre === "plage") {
          const l = lieux[lieux.length - 1]; l.anse = ansePour(p.y, idL !== "dunes"); plages.push(l);
          // Rien de bâti ni de planté sur le sable
          for (let k = batiments.length - 1; k >= 0; k--) if (sableEn(plages, batiments[k].x, batiments[k].z, 12) > 0) batiments.splice(k, 1);
          for (let k = arbres.length - 1; k >= 0; k--) if (sableEn(plages, arbres[k].x, arbres[k].z) > 0) arbres.splice(k, 1);
        }
        return;
      }
    }
  };
  placerLieu("gare", "gare", "Gare de Port-Azur", 1, false, ["ville-n2", 0.5], ["ville-n1", 0.5]);
  placerLieu("hopital", "hopital", "Hôpital des Embruns", 1, false, ["ville-e1", 0.4], ["ville-e2", 0.5]);
  placerLieu("medecin", "medecin", "Cabinet des Tilleuls", 1, false, ["ville-o1", 0.5], ["ville-o2", 0.5]);
  placerLieu("marche", "marche", "Marché des Dalles", 1, false, ["ville-c2", 0.5], ["ville-c1", 0.5], ["ville-m2", 0.5]);
  placerLieu("hotel", "hotel", "Hôtel de la Rade", 1, false, ["ville-s2", 0.5], ["ville-s1", 0.5]);
  placerLieu("supermarche", "supermarche", "Supermarché du Grand Large", 1, false, ["bretelle-ouest", 0.25], ["bretelle-port", 0.8]);
  placerLieu("quartier", "oliviers", "Résidence des Oliviers", 1.05, false, ["collines-ouest", 0.35], ["bretelle-ouest", 0.7]);
  placerLieu("stade", "autodrome", "Tribunes de l'Autodrome", 1.05, false, ["acces-autodrome", 0.6], ["autodrome-sud", 0.3]);
  placerLieu("plage", "dunes", "Plage des Dunes", 1.1, true, ["autodrome-dunes", 0.5], ["autodrome-plage", 0.4]);
  placerLieu("phare", "phare", "Phare du Cap", 1.15, true, ["corniche-phare", 0.9], ["corniche-phare", 0.5]);
  placerLieu("panorama", "gorges", "Belvédère des Gorges", 1.25, true, ["canyon-ouest", 0.35], ["canyon-nord", 0.5]);
  placerLieu("refuge", "neves", "Refuge des Névés", 1.45, true, ["crete-nord", 0.35], ["col-est-haut", 0.5], ["descente-glaciers", 0.4]);
  placerLieu("restaurant", "pins", "Auberge de Val-Pin", 1.15, false, ["route-valpin", 0.6], ["valpin-autodrome", 0.6]);
  placerLieu("ecole", "ecole", "École des Pins", 1, false, ["ville-e2", 0.5], ["ville-n1", 0.5]);
  placerLieu("bureaux", "bureaux", "Bureaux de l'Ouest", 1, false, ["ville-o2", 0.5], ["ville-s1", 0.4]);
  placerLieu("musee", "musee", "Musée du Vieux Port", 1, false, ["ville-c1", 0.5], ["ville-m2", 0.5], ["ville-s1", 0.5]);
  if (etendue) {
    placerLieu("cinema", "cinema", "Cinéma des Cours", 1.2, false, ["ville2-o", 0.5], ["ville2-e", 0.5], ["ville2-s", 0.5]);
    placerLieu("mairie", "mairie", "Mairie de Saint-Clair", 1.2, false, ["ville2-n", 0.5], ["ville2-e", 0.5], ["ville2-s", 0.5]);
    placerLieu("pharmacie", "pharmacie", "Pharmacie de la Ceinture", 1.2, false, ["ville2-c1", 0.5], ["ville2-c2", 0.5]);
    placerLieu("port", "port", "Embarcadère de Saint-Clair", 1.25, false, ["village-port", 0.5], ["route-plage", 0.95]);
    placerLieu("quartier", "vergers", "Hameau des Vergers", 1.3, false, ["village-vergers", 0.5], ["vergers-ouest", 0.7]);
    placerLieu("hotel", "lac", "Hôtel du Lac Bleu", 1.4, false, ["village-lac", 0.5], ["tour-du-lac", 0.8]);
    placerLieu("panorama", "corniche", "Balcon de la Corniche", 1.4, true, ["corniche-est-terres", 0.2], ["corniche-lac", 0.6]);
    placerLieu("plage", "littoral", "Plage du Levant", 1.3, true, ["littoral-est", 0.04, 1], ["littoral-est", 0.3]);
    placerLieu("refuge", "colnord", "Refuge du Col du Nord", 1.55, true, ["col-nord-est", 0.85], ["col-nord-ouest", 0.6]);
    placerLieu("restaurant", "mouettes", "Table des Mouettes", 1.55, false, ["ile-sud", 0.25], ["ile-nord", 0.7]);
  }

  // 9 points de départ rapide variés
  const pointDepart = (idD: string, nomD: string, routeId: string, frac: number, zone: string): PointDepart => {
    const r = routePar.get(routeId) ?? routes[0];
    const p = r.points[Math.floor(r.points.length * frac)];
    const dec = r.voies >= 4 ? 3.4 : r.voies > 1 ? Math.min(2.4, r.largeur * 0.24) : 0;
    return {
      id: idD, nom: nomD, zone,
      x: p.x - p.tz * dec,
      z: p.z + p.tx * dec,
      cap: Math.atan2(p.tx, -p.tz),
    };
  };

  const departs: PointDepart[] = [
    pointDepart("ville", "Port-Azur (Centre)", "ville-m1", 0.72, "Centre-Ville (Port-Azur)"),
    pointDepart("autodrome", "Autodrome (Circuit)", "circuit-stands", 0.12, "Autodrome d'Azur (Circuit)"),
    pointDepart("autoroute", "Ligne droite A1", "a1-droite", 0.10, "Autoroute A1 — Ligne Droite"),
    pointDepart("viaduc", "Grand Viaduc", "grand-viaduc", 0.12, "Grand Viaduc (A1)"),
    pointDepart("col", "Col des Cimes", "col-alpin", 0.08, "Col des Cimes"),
    pointDepart("canyon", "Canyon Roc-Rouge", "a1-canyon", 0.45, "Autoroute A1 — Canyon"),
    pointDepart("foret", "Forêt Val-Pin", "descente-foret", 0.70, "Forêt des Pins"),
    pointDepart("rallye", "Spéciale Rallye", "rallye-gravier", 0.08, "Spéciale Rallye (Gravier)"),
    pointDepart("terre", "Piste 4×4 / Trail", "piste-terre", 0.08, "Piste Tout-Terrain (Terre)"),
  ];
  if (etendue) departs.push(
    pointDepart("saint-clair", "Saint-Clair", "ville2-o", 0.4, "Saint-Clair"),
    pointDepart("corniche-est", "Grande Corniche de l'Est", "corniche-est-terres", 0.3, "Corniche de l'Est"),
    pointDepart("lac", "Lac Bleu", "tour-du-lac", 0.6, "Lac Bleu"),
    pointDepart("vergers", "Spéciale des Vergers", "speciale-vergers", 0.1, "Spéciale des Vergers (Gravier)"),
    pointDepart("piste-nord", "Piste des Crêtes du Nord", "piste-nord", 0.08, "Piste des Crêtes du Nord (Terre)"),
    pointDepart("col-nord", "Col du Nord", "col-nord-est", 0.55, "Col du Nord"),
    pointDepart("ile", "Île aux Mouettes", "ile-nord", 0.3, "Île aux Mouettes"),
  );
  if (lointain) departs.push(...EQUIPEMENTS_LOINTAINS.departs.map((q) => pointDepart(...q)));

  /** Palmiers des rues de la station : serrés sur le front de mer, un sur deux ailleurs. */
  const planterPalmiers = (rues: TronconRoute[]) => {
    for (const r of rues) {
      if (!estRueUrbaine(r.id)) continue;
      const pts = r.points, total = pts[pts.length - 1].s, front = r.largeur > 10, pas = front ? 13 : 24, rA = (N[r.noeudDepart!].rayon ?? 0) + 22, rB = (N[r.noeudArrivee!].rayon ?? 0) + 22; // les panneaux du carrefour restent visibles
      for (let s = rA, i = 0; s < total - rB; s += pas) for (const c of [-1, 1]) {
        while (i < pts.length - 1 && pts[i].s < s) i++;
        const p = pts[i], k = Math.sin(p.x * 12.9 + p.z * 78.2 + c) * 43758.5; arbres.push({ x: p.x - p.tz * (r.largeur / 2 + 1.9) * c, z: p.z + p.tx * (r.largeur / 2 + 1.9) * c, e: 0.85 + (k - Math.floor(k)) * 0.35, palmier: true });
      }
    }
  };
  /** Bord de mer : mêmes règles que les terres lointaines, une fois les routes coupées à leurs carrefours. */
  const equiperLittoral = (t: TraceLointain) => {
    const E = EQUIPEMENTS_LITTORAL, miennes = specs.slice(nbSM).map((sp) => routes.find((r) => r.id === sp.id)!);
    routePar.clear(); occupe.clear(); casesPoints.clear(); anciens.push(...N.slice(nbNM));
    for (const r of routes) { routePar.set(r.id, r); const D = r.surLargeurD, G = r.surLargeurG, o = new Uint8Array(r.points.length); if (D || G) for (let i = 0; i < o.length; i++) if ((D?.[i] ?? 0) > 0 || (G?.[i] ?? 0) > 0) o[i] = 1; occupe.set(r.id, o); }
    indexerPoints();
    stations.push(...E.stations.map((q) => placerStation(...q))); relais.push(...E.relais.map((q) => placerRelais(...q))); indexerDistances();
    batirLointain(t, E, mulberry32(graine * 29 + 5051)); planterPalmiers(miennes);
    for (const [genre, idL, nomL, diff, stab, voies] of E.lieux) placerLieu(genre, `mer-${idL}-${genre}`, nomL, diff, stab, ...voies);
    // Le décor d'un lieu de la station demande sa largeur entière : les palmiers s'y écartent.
    for (const l of lieux) if (l.id.startsWith("lieu-mer-")) for (let k = arbres.length - 1; k >= 0; k--) if (arbres[k].palmier && Math.hypot(arbres[k].x - l.x, arbres[k].z - l.z) < 24 && (arbres[k].x - l.x) * Math.cos(l.cap) + (arbres[k].z - l.z) * Math.sin(l.cap) > -3) arbres.splice(k, 1);
    repartir(E.garages, miennes); departs.push(...E.departs.map((q) => pointDepart(...q)));
  };
  /** Courbelande : mêmes règles que le bord de mer, tirages à part, en tout dernier. */
  const equiperCourbelande = (miens: readonly NoeudMonde[]) => {
    const E = EQUIPEMENTS_ILE, ici = routes.filter((r) => estIle(r.id));
    avantIle = { batiments: batiments.length, stations: stations.length, bornes: bornes.length, garages: garages.length, relais: relais.length, lieux: lieux.length, departs: departs.length };
    routePar.clear(); casesPoints.clear(); anciens.push(...miens); for (const r of routes) routePar.set(r.id, r); for (const r of ici) occupe.set(r.id, new Uint8Array(r.points.length));
    indexerPoints(); stations.push(...E.stations.map((q) => placerStation(...q))); relais.push(...E.relais.map((q) => placerRelais(...q)));
    for (const [idG, propre, lieu, route, frac, c] of E.garages) garages.push({ ...placerGarage(idG, "", route, frac, propre === "moto" ? "Motos toutes marques" : "Toutes marques", c), propre, lieu });
    habillerGarages(garages, false); indexerDistances();
    for (const [genre, idL, nomL, diff, stab, voies] of E.lieux) placerLieu(genre, `${idL}-${genre}`, nomL, diff, stab, ...voies);
    const pose = ([reseau, idB, lieu, route, frac, c, n]: (typeof E.bornes)[number]): PoseBorne => [reseau, `bor-ile-${idB}`, `${RESEAUX[reseau].nom} ${lieu}`, route, Math.round((routePar.get(route)!.points.length - 1) * frac), c, n];
    bornes.push(...(options.bornes === false ? [] : relireBornes({ routes, ici, noeuds: N, stations, garages, relais, lieux, batiments, arbres, occupe, rueUrbaine: estRueUrbaine, relief: hauteurNaturelle, elargir }, E.bornes.map(pose)) ?? []));
    const pris = [...lieux.slice(-E.lieux.length).map((q) => ({ x: q.x, z: q.z, r: 45 })), ...bornes.slice(-E.bornes.length).map((q) => ({ x: q.x, z: q.z, r: 45 }))], nb = batiments.length; indexerDistances();
    batirLointain({ axes: [], feux: [], villes: [], villages: E.villages, semis: E.semis.map(([n, x, z, r, nbM]) => ({ x: miens[n].x + x, z: miens[n].z + z, r, n: nbM, style: "maison" as const })), phares: E.phares.map(([n, x, z]) => ({ x: miens[n].x + x, z: miens[n].z + z })) }, { lieux: [] }, mulberry32(graine * 37 + 6073));
    for (let k = batiments.length - 1; k >= nb; k--) if (pris.some((q) => Math.hypot(q.x - batiments[k].x, q.z - batiments[k].z) < q.r + Math.hypot(batiments[k].largeur, batiments[k].profondeur) / 2)) batiments.splice(k, 1);
    departs.push(...E.departs.map((q) => pointDepart(...q)));
  };
  // Tout le reste est posé : garages BD supplémentaires et concessions prennent les emplacements encore libres.
  const vendeurs = vendeursPour(longueurAvant / 1000, { voiture: VOITURES_EN_VENTE, moto: MOTOS });
  // Le maillage vient après, sur des tracés fixes : ce qui se pose ici n'a pas le droit d'être sur leur passage, quel que soit le nombre de marques.
  const prevu = etape > 0 ? options.maillage || MAILLAGE : null, base = prevu ? 1 + Math.max(...prevu.routes.flatMap((q) => [q[3], q[4]])) - prevu.noeuds.length : 0;
  /** Même sans maillage ni terres lointaines : l'existant ne dépend pas d'eux. Un carrefour absent de cette version de l'île est loin de ce qui s'y pose. */
  const bout = (n: number): [number, number][] => { if (n >= base) { const [, x, z] = prevu!.noeuds[n - base]; return [[x, z]]; } return N[n] && n < nbNL ? [[N[n].x, N[n].z]] : []; };
  const promises = (prevu ? prevu.routes : []).flatMap(([, , , de, a, milieu, genre]) => { const pts = [...bout(de), ...milieu, ...bout(a)]; return pts.slice(1).flatMap(([x, z], i) => { const [x0, z0] = pts[i], n = Math.ceil(Math.hypot(x - x0, z - z0) / 12); return Array.from({ length: n + 1 }, (_, k) => ({ x: x0 + ((x - x0) * k) / n, z: z0 + ((z - z0) * k) / n, demi: GENRES_MAILLAGE[genre].largeur / 2 })); }); });
  const implanterSur = (ici: TronconRoute[], l: readonly Vendeur[], km: number) => implanter({ routes, ici, noeuds: anciens, stations, garages, relais, lieux, batiments, arbres, occupe, promises, rueUrbaine: estRueUrbaine, relief: hauteurNaturelle, elargir }, l, km);
  const concessions = implanterSur(routesAvant, vendeurs, longueurAvant / 1000);
  if (lointain) {
    // Les équipements des terres lointaines viennent après tout le reste : rien d'existant ne bouge.
    for (const [genre, idL, nomL, diff, stab, voies] of EQUIPEMENTS_LOINTAINS.lieux) placerLieu(genre as GenreLieu, idL, nomL, diff, stab, ...voies);
    repartir(EQUIPEMENTS_LOINTAINS.garages, routesLoin);
    for (const g of garages) g.propre ??= "ad";
    concessions.push(...implanterSur(routesLoin, succursales(vendeurs), longueurLoin / 1000));
  }
  equilibrer(garages, [...routesAvant, ...(lointain ? routesLoin : [])]);
  habillerGarages(garages, false);
  let ile: ReturnType<typeof tracerCourbelande> | null = null, avantIle: DonneesMonde["avantIle"];
  const champetres: TronconRoute[] = [], portions = new Map<string, Assouplie[]>();
  // Le monde existant est complet : les petites routes s'y greffent sans rien pouvoir déplacer.
  if (maille) {
    const tracees = new Map(routes.map((r) => [r.id, r]));
    const avant = new Map([...new Set([...piquages.values()].map((q) => tracees.get(q.id)!))].map((r) => [r, Float64Array.from(r.points, (p) => p.y)]));
    for (const [n, q] of piquages) amenagerPiquage(tracees.get(q.id)!, q.i, N[n]);
    const neuves = specs.slice(nbSL).map(tracer); routes.push(...neuves);
    longueurTotale += neuves.reduce((acc, r) => acc + r.points[r.points.length - 1].s, 0);
    couperAuxPiquages(routes, piquages);
    // Le relief n'est façonné qu'une fois : il compte déjà les départementales et les droites assouplies, qui n'entrent dans le monde qu'à la fin.
    if (complet) {
      if (options.plaisir !== "droites") champetres.push(...ROUTES_PLAISIR.map((q) => tracerPlaisir(q, N[q.de], N[q.a], RAYON_PLATEAU_DEFAUT)));
      if (options.plaisir !== "neuves") for (const a of ASSOUPLIES) { const r = routes.find((q) => q.id === a.route); if (!r) continue; const l = portions.get(r.id); if (l) l.push(a); else portions.set(r.id, [a]); }
      if (options.plaisir === undefined && options.courbes !== false) for (const c of COURBES) {
        // Autoroutes laissées d'un seul tenant : mêmes courbes, comptées sur le tronçon d'origine.
        const a = options.autoroutes === false && c.sol ? { ...c, route: c.sol[0], i0: c.sol[1], i1: c.sol[1] + c.i1 - c.i0 } : c, l = portions.get(a.route); if (l) l.push(a); else portions.set(a.route, [a]); }
      if (etape > 2 && options.ile !== "relief") { ile = tracerCourbelande(N); champetres.push(...ile.routes); }
    }
    terrassement.completer([...neuves, ...champetres, ...[...portions].flatMap(([, l]) => l.map((a) => { const [idR, k] = a.sol ?? [a.route, a.i0], r = routes.find((q) => q.id === idR)!, P = pointsAssouplis(a); return { ...r, points: r.points.slice(k, k + a.i1 - a.i0 + 1).map((p, i) => ({ ...p, x: P[i].x, z: P[i].z })) }; }))], avant);
    if (cote) equiperLittoral(cote);
  }
  else terrassement.completer([], new Map());
  // Les autoroutes prennent leur forme définitive en dernier : chaussées séparées, un échangeur à chaque carrefour.
  let aires: AireAutoroute[] = [], separations: Separations | null = null;
  const evites = () => [...batiments.map((b) => ({ x: b.x, z: b.z, r: Math.hypot(b.largeur, b.profondeur) / 2 + 6 })), ...[...garages, ...relais].map((q) => ({ x: q.x, z: q.z, r: 26 })), ...lieux.map((q) => ({ x: q.x, z: q.z, r: 48 })), ...concessions.map((q) => ({ x: q.x, z: q.z, r: 48 })), ...departs.map((q) => ({ x: q.x, z: q.z, r: 10 })), ...arbres.map((q) => ({ x: q.x, z: q.z, r: 3 }))];
  const echangeurs = etape > 1 && options.autoroutes !== false ? amenagerAutoroutes(routes, N, options.aires === false ? undefined : () => { const a = amenagerAires(routes, N, { stations, evites: evites(), relief: hauteurNaturelle, arbres }); aires = a.aires; separations = a.separations; }) : [];
  if (separations) poserSeparations(routes, separations);
  // Préparateurs et vendeurs d'occasion : derniers posés, sur les routes telles qu'elles seront. Les parcelles déjà ouvertes se lisent sur les surlargeurs.
  const parcs: Parc[] = [], bornes: Borne[] = [];
  if (options.tardifs !== false) {
    occupe.clear(); for (const r of routes) { const o = new Uint8Array(r.points.length), D = r.surLargeurD, G = r.surLargeurG; if (D || G) for (let i = 0; i < o.length; i++) if ((D?.[i] ?? 0) > 0 || (G?.[i] ?? 0) > 0) o[i] = 1; occupe.set(r.id, o); }
    parcs.push(...implanterTardifs({ routes, ici: routes, noeuds: N, stations, garages, relais, lieux, batiments, arbres, occupe, rueUrbaine: estRueUrbaine, relief: hauteurNaturelle, elargir }, concessions, longueurTotale / 1000));
    if (options.bornes !== false) {
      const chantier = { routes, ici: routes, noeuds: N, stations, garages, relais, lieux, batiments, arbres, occupe, rueUrbaine: estRueUrbaine, relief: hauteurNaturelle, elargir }, B = options.bornes;
      bornes.push(...((!B && MONDES_PRETS.some((m) => m.id === id && m.graine === graine) && BORNES_POSEES[id] ? relireBornes(chantier, BORNES_POSEES[id]) : null) ?? implanterBornes(chantier, [...concessions, ...parcs, ...departs, ...(B ? B.eviter : [])], B?.poses)));
    }
  }
  habillerGarages(garages, false); marquerAnciennes(garages, batiments);
  // Tout est posé : les portions assouplies prennent leur forme, puis les départementales s'ajoutent en fin de liste.
  const droites = new Map<string, TronconRoute["points"]>(), nbAvant = routes.length;
  for (const r of routes) { const l = portions.get(r.id); if (!l) continue; const L = r.points[r.points.length - 1].s; droites.set(r.id, r.points); assouplir(r, l); longueurTotale += r.points[r.points.length - 1].s - L; }
  for (const r of champetres) { routes.push(r); longueurTotale += r.points[r.points.length - 1].s; }
  if (ile) equiperCourbelande(ile.greffer());
  qualifierRoutes(routes, lieux, (n) => Boolean(noeuds[n]?.giratoire));
  // Tous les points sous la même forme : la carte les lit des millions de fois, et un mélange de formes la ralentit de moitié.
  for (const r of routes) r.points = r.points.map((p) => ({ x: p.x, z: p.z, y: p.y, tx: p.tx, tz: p.tz, courbure: p.courbure, devers: p.devers, s: p.s }));
  ouvrirParapets(routes);
  // La campagne (fermes, maisons, forêts) se tire au hasard le long des routes : elle lit celles d'avant, sinon tout changerait de place.
  const routesAnciennes = champetres.length || droites.size ? routes.slice(0, nbAvant).map((r) => (droites.has(r.id) ? { ...r, points: droites.get(r.id)! } : r)) : undefined;

  // Côté et bord de la chaussée vus de chaque station, une fois les routes élargies : totem côté route, boutique en face.
  for (const s of stations) {
    let m = Infinity; for (const r of routes) for (const p of r.points) { const d = (p.x - s.x) ** 2 + (p.z - s.z) ** 2; if (d < m) { m = d; const la = (p.x - s.x) * Math.cos(s.cap) + (p.z - s.z) * Math.sin(s.cap); s.bord = Math.sign(la) * (Math.abs(la) - r.largeur / 2); } }
  }
  return {
    id, nom, graine, rayon: [RAYON_MONDE, RAYON_PROCHE, RAYON_ETENDU, RAYON_ILE][etape], altitudeBase: 0,
    routes, routesAnciennes, avantIle, batiments, arbres, stations, bornes, garages, concessions, parcs, relais, lieux, departs, noeuds, longueurTotale, echangeurs, aires,
    hauteurNaturelle, lireBiome, nomTerre,
  };
}

/** Palier d'un carrefour en T sur une route déjà tracée : plat sur le plateau, raccordé au profil d'origine en 50 m. */
function amenagerPiquage(r: TronconRoute, i: number, n: NoeudMonde) {
  const c = r.points[i], R = (n.rayon ?? RAYON_PLATEAU_DEFAUT) + 1;
  n.x = c.x; n.z = c.z; n.y = c.y;
  for (const p of r.points) { const w = 1 - lisse(R, R + 50, Math.abs(p.s - c.s)); if (w <= 0) continue; p.y += (n.y - p.y) * w; p.devers *= 1 - w; }
}

/** Coupe les routes à leurs carrefours en T : le premier morceau garde sa place et son identifiant, les suivants vont en fin de liste. */
function couperAuxPiquages(routes: TronconRoute[], piquages: ReadonlyMap<number, { id: string; i: number }>) {
  const par = new Map<string, { n: number; i: number }[]>();
  for (const [n, q] of piquages) { const l = par.get(q.id); if (l) l.push({ n, i: q.i }); else par.set(q.id, [{ n, i: q.i }]); }
  for (const [id, coupes] of par) {
    const k = routes.findIndex((r) => r.id === id), r = routes[k], bornes = [{ n: r.noeudDepart!, i: 0 }, ...coupes.sort((a, b) => a.i - b.i), { n: r.noeudArrivee!, i: r.points.length - 1 }];
    for (let m = 1; m < bornes.length; m++) {
      const a = bornes[m - 1], b = bornes[m], s0 = r.points[a.i].s, part = (t: ArrayLike<number> | undefined) => (t ? Array.prototype.slice.call(t, a.i, b.i + 1) as number[] : undefined);
      const q: TronconRoute = { ...r, id: m > 1 ? `${id}~${m}` : id, points: r.points.slice(a.i, b.i + 1).map((p) => ({ ...p, s: p.s - s0 })), noeudDepart: a.n, noeudArrivee: b.n };
      if (r.surLargeurD) q.surLargeurD = part(r.surLargeurD); if (r.surLargeurG) q.surLargeurG = part(r.surLargeurG); if (r.surLargeurStabilisee) q.surLargeurStabilisee = part(r.surLargeurStabilisee);
      if (m > 1) routes.push(q); else routes[k] = q;
    }
  }
}

interface SegIndex { rIdx: number; sIdx: number }

const ADHERENCE_SURFACE: Record<SurfaceRoute, { sec: number; pluie: number; roul: number }> = {
  bitume: { sec: 1.0, pluie: 0.65, roul: 0.015 },
  paves: { sec: 0.88, pluie: 0.56, roul: 0.020 },
  gravier: { sec: 0.72, pluie: 0.50, roul: 0.036 },
  terre: { sec: 0.58, pluie: 0.38, roul: 0.052 },
};

/** Abaissement du terrain rendu sous les chaussées (le ruban, l'accotement et le talus le recouvrent). */
export const CREUX_TERRAIN = 0.45, CREUX_REEL = 0.5;
/** Trottoirs de Port-Azur : largeur et hauteur de bordure, identiques au rendu et à la physique. */
export const LARGEUR_TROTTOIR = 2.6;
export const HAUTEUR_TROTTOIR = 0.13;
/** Couronne franchissable (bordure basse) autour du massif central d'un giratoire. */
export const COURONNE_GIRATOIRE = 1.3;
/** Dôme gazonné au centre d'un giratoire, praticable : on le franchit secoué, ou on y décolle. `d` = distance au centre. */
export function domeGiratoire(rIlot: number, d: number): number {
  const r = rIlot - COURONNE_GIRATOIRE;
  return d >= r ? 0 : r * 0.062 * (1 + Math.cos((Math.PI * d) / r));
}
/** Distance à l'axe (m) en deçà de laquelle on projette selon les normales de la route : chaussée, bas-côtés et aires. */
const PRES_ROUTE = 16;
/** Autour d'une culée d'autoroute, étendue des remblais que le rendu suit de près (m). */
const REMBLAI = 620;
const BANDE_CREUX = 14.5; // > diagonale d'une maille de terrain de 10 m

export function construireCarteMonde(donnees: DonneesMonde, estMouille: () => boolean = () => false): Carte {
  const g = etapesCarteMonde(donnees, estMouille); for (;;) { const r = g.next(); if (r.done) return r.value; }
}
/** La même construction, par petites étapes : la zone glissante en fait quelques-unes par image, sans figer l'écran. */
export function* etapesCarteMonde(donnees: DonneesMonde, estMouille: () => boolean = () => false): Generator<void, Carte> {
  const explo = donnees.explo;
  const cellRoute = 45, reel = donnees.reel, estKart = Boolean(reel?.trace.karting), amg = reel?.trace.karting ?? reel?.trace.abords, karting = amg ? new SolKarting(amg) : null, aire = reel?.touriste, surVoie = reel?.trace.acces ? surAcces(reel.trace.acces) : null;
  // Carte réelle : relief déjà conforme aux routes et terrain à mailles de 5 m, donc raccords courts et creux minime.
  const serre = Boolean(reel || explo), PLAT = serre ? 1.6 : 4, RACCORD = serre ? 9 : 24, RACCORD_MAX = explo ? 20 : serre ? 9 : 24, CREUX_BASE = serre ? CREUX_REEL : CREUX_TERRAIN, bandeBase = serre ? 9.6 : BANDE_CREUX;
  const tunnels = explo?.tunnels?.routes.length ? explo.tunnels : null, bouchesTunnel = tunnels && new Set(tunnels.tetes.map((t) => (t.debut ? t.r.noeudDepart : t.r.noeudArrivee)!));
  const grilleRoutes = new Map<number, SegIndex[]>(), cleRoute = (cx: number, cz: number) => (cx + 4096) * 8192 + cz + 4096;
  const profonde = (r: TronconRoute, i: number) => { for (const t of [r.surLargeurD, r.surLargeurG]) if (t) for (let k = Math.max(0, i - 14); k <= i + 14 && k < t.length; k++) if (t[k] > 14) return true; return false; };
  donnees.routes.forEach((r, rIdx) => {
    for (let sIdx = 0; sIdx < r.points.length - 1; sIdx++) {
      const a = r.points[sIdx], b = r.points[sIdx + 1];
      // Près d'une parcelle profonde (concession), la route compte plus loin : son raccord au relief dépasse les cellules voisines.
      const marge = profonde(r, sIdx) ? 1 : 0;
      const x0 = Math.floor(Math.min(a.x, b.x) / cellRoute) - marge, x1 = Math.floor(Math.max(a.x, b.x) / cellRoute) + marge;
      const z0 = Math.floor(Math.min(a.z, b.z) / cellRoute) - marge, z1 = Math.floor(Math.max(a.z, b.z) / cellRoute) + marge;
      for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
        const k = cleRoute(cx, cz);
        const l = grilleRoutes.get(k); if (l) l.push({ rIdx, sIdx }); else grilleRoutes.set(k, [{ rIdx, sIdx }]);
      }
    }
  });

  // Plateaux de carrefour : index spatial (cellules de 64 m)
  const cellNoeud = 64;
  const grilleNoeuds = new Map<number, NoeudMonde[]>();
  const cleNoeud = (cx: number, cz: number) => (cx + 512) * 2048 + (cz + 512);
  const FONDU_PLATEAU = 8;
  for (const nd of donnees.noeuds) {
    const r = (nd.rayon ?? 0) + FONDU_PLATEAU;
    if (r <= FONDU_PLATEAU) continue;
    for (let cx = Math.floor((nd.x - r) / cellNoeud); cx <= Math.floor((nd.x + r) / cellNoeud); cx++) {
      for (let cz = Math.floor((nd.z - r) / cellNoeud); cz <= Math.floor((nd.z + r) / cellNoeud); cz++) {
        const k = cleNoeud(cx, cz);
        const l = grilleNoeuds.get(k); if (l) l.push(nd); else grilleNoeuds.set(k, [nd]);
      }
    }
  }
  /** Plateau le plus influent en (x, z) : poids 1 dans le rayon, fondu sur 8 m au-delà. */
  const plateauEn = (x: number, z: number): { nd: NoeudMonde; poids: number; dist: number } | null => {
    const l = grilleNoeuds.get(cleNoeud(Math.floor(x / cellNoeud), Math.floor(z / cellNoeud)));
    if (!l) return null;
    let best: { nd: NoeudMonde; poids: number; dist: number } | null = null;
    for (const nd of l) {
      const dist = Math.hypot(x - nd.x, z - nd.z), r = nd.rayon ?? 0;
      if (dist >= r + FONDU_PLATEAU) continue;
      const poids = 1 - lisse(r, r + FONDU_PLATEAU, dist);
      if (!best || poids > best.poids) best = { nd, poids, dist };
    }
    return best;
  };

  /** Lieu réel : hauteur commune de deux plateaux voisins, passée de l'un à l'autre sans marche. */
  const hauteurPlateaux = (x: number, z: number): number | null => {
    let w = 0, s = 0, nb = 0; for (const nd of grilleNoeuds.get(cleNoeud(Math.floor(x / cellNoeud), Math.floor(z / cellNoeud))) ?? []) { const r = nd.rayon ?? 0, d = Math.hypot(x - nd.x, z - nd.z); if (d >= r + FONDU_PLATEAU) continue; const p = (1 - lisse(r, r + FONDU_PLATEAU, d)) ** 2 + 1e-6; w += p; s += p * hauteurPlateau(nd, x, z); nb++; }
    return nb > 1 ? s / w : null;
  };
  const pavages = new Map<number, ReturnType<typeof trianglesCarrefour>>();
  /** Vrai sur la partie bitumée d'un plateau, et partout en ville. */
  const revetu = (nd: NoeudMonde, x: number, z: number) => {
    let t = pavages.get(nd.id);
    if (!t) { const l = donnees.routes.filter((r) => r.noeudDepart === nd.id || r.noeudArrivee === nd.id); pavages.set(nd.id, (t = l.length < 3 || l.some((r) => estRueUrbaine(r.id)) ? [] : trianglesCarrefour(nd, l))); }
    return t.length === 0 || estRevetu(nd, t, x, z);
  };

  interface Hit { route: TronconRoute; d: number; dist: number; y: number; devers: number; tx: number; tz: number; distBord: number; demiG: number; demiD: number; stabilise: boolean; sIdx: number; t: number }

  interface Projection { best: Hit | null; near: Hit[]; tous: Map<number, Hit>; pont: Hit | null; /** Lieu réel : tous les tabliers empilés ici, s'il y en a plusieurs. */ ponts?: Hit[]; sol: Hit | null; /** Lieu réel : chaussée d'un tunnel sous ce point. */ sous?: Hit | null }
  // Segments des 9 cellules autour d'un point, groupés par route : la physique relit la même cellule des milliers de fois.
  const voisinages = new Map<number, { rIdx: number; segs: number[] }[]>();
  // Un segment à cheval sur plusieurs cellules n'est compté qu'une fois : il porte le numéro de la dernière recherche qui l'a vu.
  const departSeg: number[] = []; let nbSeg = 0, numero = 0;
  for (const r of donnees.routes) { departSeg.push(nbSeg); nbSeg += r.points.length; }
  const vuSeg = new Uint32Array(nbSeg);
  const voisinage = (cx: number, cz: number) => {
    const k = cleRoute(cx, cz);
    let v = voisinages.get(k);
    if (v) return v;
    v = [];
    numero++;
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
      const l = grilleRoutes.get(cleRoute(i, j)); if (!l) continue;
      for (const { rIdx, sIdx } of l) {
        const m = departSeg[rIdx] + sIdx; if (vuSeg[m] === numero) continue;
        vuSeg[m] = numero;
        let q = v.find((o) => o.rIdx === rIdx); if (!q) v.push(q = { rIdx, segs: [] });
        q.segs.push(sIdx);
      }
    }
    if (voisinages.size > 12000) voisinages.clear();
    voisinages.set(k, v);
    return v;
  };

  // Une image pose dix fois la même question au même point (sol, zone, voie, limite) : les dernières réponses sont gardées. Ne jamais modifier une réponse.
  const MEMO = 256, memoX = new Float64Array(MEMO).fill(NaN), memoZ = new Float64Array(MEMO), memo: Projection[] = [];
  let pieds: Set<number> | null = null; const piedsDePont = () => { if (!pieds) { pieds = new Set(); for (const r of donnees.routes) if (r.niveau > 0) for (const n of [r.noeudDepart, r.noeudArrivee]) if (n !== undefined) pieds.add(n); } return pieds; };
  // Lieu réel : un tablier et la route qui le continue laissent, en courbe, un coin vide à l'extérieur de leur jointure ; là, le tablier déborde un peu.
  const suivis = new Set<number | undefined>(); if (explo) for (const r of donnees.routes) if (r.niveau > 0) for (const n of [r.noeudDepart, r.noeudArrivee]) if (n !== undefined && donnees.routes.some((q) => q !== r && (q.noeudDepart === n || q.noeudArrivee === n))) suivis.add(n);
  const projeterTout = (x: number, z: number): Projection => {
    const k = (Math.imul((x * 1024) | 0, 73856093) ^ Math.imul((z * 1024) | 0, 19349663)) >>> 24;
    if (memoX[k] === x && memoZ[k] === z) return memo[k];
    const r = projeter(x, z); memoX[k] = x; memoZ[k] = z; memo[k] = r; return r;
  };
  const projeter = (x: number, z: number): Projection => {
    const bestParRoute = new Map<number, Hit>(), lacets: Hit[] = [];
    for (const { rIdx, segs } of voisinage(Math.floor(x / cellRoute), Math.floor(z / cellRoute))) {
      const r = donnees.routes[rIdx], pts = r.points;
      let sIdx = -1, min = Infinity, t = 0;
      for (const s of segs) {
        const a = pts[s], b = pts[s + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
        const u = borne(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1), ex = x - a.x - dx * u, ez = z - a.z - dz * u, q = ex * ex + ez * ez;
        if (q < min) { min = q; sIdx = s; t = u; }
      }
      if (sIdx < 0) continue;
      const situer = (sIdx: number, t: number, min: number): Hit | null => {
      // Projection selon des normales qui tournent sans à-coup (celles du maillage affiché) : au plus court, l'altitude
      // saute à chaque point dans l'intérieur des virages, jusqu'à 11 cm tous les cinq mètres dans les lacets.
      if (r.piste || min < PRES_ROUTE * PRES_ROUTE) {
        // Un seul tronçon répond de part et d'autre d'un raccord : pas de moyenne qui creuserait la chaussée.
        const av = (k: number) => (x - pts[k].x) * pts[k].tx + (z - pts[k].z) * pts[k].tz; let k = sIdx, fa = av(k), fb = av(k + 1), reste = 12;
        while (reste-- && (fa < 0 || fb >= 0)) { k += fa < 0 ? -1 : 1; if (k < 0 || k > pts.length - 2) break; fa = av(k); fb = av(k + 1); }
        const dehors = k < 0 || k > pts.length - 2;
        if (dehors && r.piste) return null;
        if (!dehors && fa >= 0 && fb < 0) { sIdx = k; t = fa / (fa - fb); }
      }
      const a = pts[sIdx], b = pts[sIdx + 1], px = a.x + (b.x - a.x) * t, pz = a.z + (b.z - a.z) * t;
      const dist = Math.hypot(x - px, z - pz);
      const tx = melange(a.tx, b.tx, t), tz = melange(a.tz, b.tz, t), len = Math.hypot(tx, tz) || 1;
      const d = ((x - px) * -tz + (z - pz) * tx) / len;
      const demi = r.largeur / 2, sD = r.surLargeurD, sG = r.surLargeurG;
      const demiD = sD ? demi + melange(sD[sIdx], sD[sIdx + 1], t) : demi;
      const demiG = sG ? demi + melange(sG[sIdx], sG[sIdx + 1], t) : demi;
      // Au pied d'un pont, la route s'arrête net à son dernier point : sa largeur ne déborde pas en arrondi sur celle qui passe dessous.
      let bout = -Infinity; if (explo && r.niveau <= 0 && (sIdx === 0 || sIdx === r.points.length - 2)) { const au = Math.sqrt(Math.max(0, dist * dist - d * d)), n = sIdx === 0 && t < 0.01 ? r.noeudDepart : t > 0.99 ? r.noeudArrivee : undefined; if (au > 0.3 && n !== undefined && piedsDePont().has(n)) bout = au; else if (r.peage) bout = au - demi; } // l'arrondi du bout garde la largeur de la route, jamais celle de l'esplanade
      return {
        route: r, d, dist, distBord: Math.max(dist - (d >= 0 ? demiD : demiG), bout), demiG, demiD, sIdx, t,
        stabilise: Boolean(r.surLargeurStabilisee && r.surLargeurStabilisee[sIdx]),
        y: r.piste ? altitudePiste(r, sIdx, t) : melange(a.y, b.y, t),
        devers: melange(a.devers, b.devers, t),
        tx: tx / len, tz: tz / len,
      };
      };
      const h = situer(sIdx, t, min); if (!h) continue; bestParRoute.set(rIdx, h);
      // Lieu réel : une route en lacets passe deux fois ici, à deux hauteurs ; le talus doit connaître les deux branches, sinon il saute à mi-chemin.
      if (explo && r.niveau === 0) {
        // Seul un vrai second pied compte : un point où la distance à la route passe de nouveau par un minimum.
        const part = (s: number) => { const a = pts[s], b = pts[s + 1], dx = b.x - a.x, dz = b.z - a.z; return ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1); };
        const s0 = pts[sIdx].s; let k2 = -1, m2 = (24 + r.largeur / 2) ** 2, t2 = 0;
        for (const s of segs) { const a = pts[s], b = pts[s + 1]; if (Math.abs(a.s - s0) < 8) continue; const brut = part(s); if (brut < 0 || (brut > 1 && (s + 2 >= pts.length || part(s + 1) >= 0))) continue; const u = Math.min(1, brut), q = (x - a.x - (b.x - a.x) * u) ** 2 + (z - a.z - (b.z - a.z) * u) ** 2; if (q < m2) { m2 = q; k2 = s; t2 = u; } }
        if (k2 >= 0) { const l = situer(k2, t2, m2); if (l && l.distBord < 24) lacets.push(l); }
      }
    }
    // Lieu réel : ce qui passe en tunnel ne compte pas pour le sol, et la route à l'air libre s'arrête net à l'entrée.
    let sous: Hit | null = null; if (tunnels) for (const [k, h] of bestParRoute) { const r = h.route, au2 = h.dist * h.dist - h.d * h.d; if (r.niveau < 0) { bestParRoute.delete(k); if ((au2 < 0.25 ? Math.abs(h.d) <= demiTube(r) + 0.3 : (h.sIdx === 0 || h.sIdx === r.points.length - 2) && h.dist <= (tunnels.salles.get((h.t < 0.5 ? r.noeudDepart : r.noeudArrivee) ?? -1)?.rayon ?? -1)) && (!sous || h.dist < sous.dist)) sous = h; } else if (au2 > 0.02 && (h.sIdx === 0 ? h.t < 0.01 && bouchesTunnel!.has(r.noeudDepart!) : h.sIdx === r.points.length - 2 && h.t > 0.99 && bouchesTunnel!.has(r.noeudArrivee!))) bestParRoute.delete(k); }
    const near: Hit[] = [];
    let best: Hit | null = null, pont: Hit | null = null, sol: Hit | null = null, ponts: Hit[] | null = null; const tabliers: Hit[] = [];
    for (const h of bestParRoute.values()) {
      if (h.distBord < 24) near.push(h);
      if (!best || h.distBord < best.distBord) best = h;
      // Deux niveaux : le tablier d'un ouvrage qui couvre le point, et la meilleure route au sol
      if (h.route.niveau > 0) { if (Math.abs(h.d) <= h.route.largeur / 2 + 1.4 && h.dist * h.dist - h.d * h.d < (suivis.has(h.t < 0.5 ? h.route.noeudDepart : h.route.noeudArrivee) ? 0.5 + 0.5 * Math.abs(h.d) : 0.5) ** 2) { tabliers.push(h); if (!pont || h.dist < pont.dist) pont = h; } } // au droit du tablier, pas au-delà de ses abouts
      else if (!sol || h.distBord < sol.distBord) sol = h;
    }
    near.push(...lacets);
    if (explo && pont) {
      const garder = (h: Hit): Hit | null => {
        const au2 = h.dist * h.dist - h.d * h.d; let p = h;
        // Dans ce débord, le tablier garde sa pente.
        if (h.t <= 0 || h.t >= 1) { const a = h.route.points[h.sIdx], b = h.route.points[h.sIdx + 1], q = h.t <= 0 ? a : b; p = { ...h, y: h.y + (((x - q.x) * h.tx + (z - q.z) * h.tz) * (b.y - a.y)) / (b.s - a.s || 1) }; }
        // Le débord ne comble qu'un vide : toute chaussée au sol l'emporte sur lui. Une bretelle qui quitte un pont à sa hauteur l'emporte aussi sur la bordure du tablier.
        return sol && sol.distBord <= 0 && (au2 > 0.25 || (h.distBord > 0 && Math.abs(surfaceDe(p) - surfaceDe(sol)) < 0.6)) ? null : p;
      };
      if (tabliers.length > 1) { const k = tabliers.indexOf(pont), l = tabliers.map(garder); pont = l[k]; ponts = l.filter((h) => h !== null); } else pont = garder(pont);
    }
    return { best, near, tous: bestParRoute, pont, ...(ponts && { ponts }), sol, sous };
  };
  /** Hauteur du trottoir sous la projection h (0 sur la chaussée et au-delà du trottoir). */
  const hauteurTrottoir = (h: Hit): number => {
    if (h.distBord <= 0 || h.distBord > LARGEUR_TROTTOIR) return 0;
    const tab = h.d >= 0 ? h.route.trottoirD : h.route.trottoirG;
    return tab ? melange(tab[h.sIdx], tab[h.sIdx + 1], h.t) : 0;
  };
  const surfaceDe = (h: Hit) => { const d = borne(h.d, -h.demiG, h.demiD); return h.y + h.devers * d + (h.route.piste ? creuxPiste(h.route.piste, h.sIdx, h.t, d) : 0); };

  const zoneVille = empriseVille(donnees);
  const dansVille = (x: number, z: number, marge = 0) =>
    x >= zoneVille.xMin - marge && x <= zoneVille.xMax + marge && z >= zoneVille.zMin - marge && z <= zoneVille.zMax + marge;
  const fonduVille = (x: number, z: number): number => {
    const dx = Math.max(zoneVille.xMin - x, 0, x - zoneVille.xMax);
    const dz = Math.max(zoneVille.zMin - z, 0, z - zoneVille.zMax);
    return 1 - lisse(0, 30, Math.hypot(dx, dz));
  };

  /** Profil en travers unique (physique et rendu) : chaussée, plat jusqu'à 4 m du bord, puis raccord au relief à 24 m. */
  /** Vrai si l'appelant (altitude yRef, ou inconnue) est sur le tablier plutôt que dessous. */
  const surTablier = (pont: Hit | null, yRef?: number): pont is Hit => pont !== null && (yRef === undefined || yRef > surfaceDe(pont) - (donnees.explo ? 1.3 : 2.2)); // lieu réel : même sous un pont trop bas, on reste sur la route du dessous

  /** Le tablier qui porte l'appelant : avec plusieurs ponts empilés ou qui se séparent, celui dans l'axe duquel il est parmi ceux à sa hauteur (chaussée avant bordure), sinon le plus haut sous lui ; jamais celui qui passe au-dessus de sa tête. */
  const tablierDe = (res: Projection, yRef?: number): Hit | null => {
    if (yRef === undefined || !res.ponts) return surTablier(res.pont, yRef) ? res.pont : null;
    let p: Hit | null = null; const rang = (h: Hit) => { const e = surfaceDe(h) - yRef; return e > -2 ? h.dist + (h.distBord > 0 ? 500 : 0) : 1000 - e; }; for (const h of res.ponts) if (surTablier(h, yRef) && (!p || rang(h) < rang(p))) p = h;
    // Deux ponts partis du même point se recouvrent encore un peu quand ils se séparent à des hauteurs différentes : d'un tablier à l'autre, le sol passe en pente et non par une marche.
    if (!p || res.ponts.length > 2) return p; const q: Hit = p, a = q.route, lie = (r: TronconRoute) => [r.noeudDepart, r.noeudArrivee].some((n) => n !== undefined && (n === a.noeudDepart || n === a.noeudArrivee)), y0 = surfaceDe(q);
    // Le mélange s'éteint à l'autre bout de chacun des deux, là où sa route le continue seule.
    const loin = (h: Hit, o: TronconRoute) => { const P = h.route.points, s = melange(P[h.sIdx].s, P[h.sIdx + 1].s, h.t), L = P[P.length - 1].s, pris = (n?: number) => n !== undefined && (n === o.noeudDepart || n === o.noeudArrivee); return (pris(h.route.noeudDepart) ? 1 : lisse(0, Math.min(14, L * 0.35), s)) * (pris(h.route.noeudArrivee) ? 1 : lisse(0, Math.min(14, L * 0.35), L - s)); };
    let w = 0, dy = 0; for (const h of res.ponts) if (h === q || lie(h.route)) { const e = surfaceDe(h) - y0, u = Math.max(0, 1.4 - h.distBord) ** 3 * (h === q ? 1 : lisse(0.6, 1, Math.abs(e)) * loin(q, h.route) * loin(h, a)); w += u; dy += u * e; }
    return w && Math.abs(dy) > 1e-6 ? { ...q, y: q.y + dy / w } : q;
  };

  // Échangeurs : autoroute en remblai et bretelles au sol se longent à quelques mètres, avec jusqu'à 7 m d'écart. Chaque chaussée
  // garde son altitude exacte ; le talus ne commence qu'à son bord.
  const autoroutier = (r: TronconRoute) => r.bretelle !== undefined || r.autoroute !== undefined;
  const culees = new Set<number>(); for (const r of donnees.routes) if (r.niveau > 0) for (const k of [r.noeudDepart, r.noeudArrivee]) if (k !== undefined) culees.add(k);
  const part = (h: Hit, best: Hit | null): number => {
    let w = 1;
    if (best && best !== h) { const m = Math.max(0, best.distBord); w = 1 - (1 - lisse(3, PLAT + 12, m)) * lisse(0.3, 4, h.distBord - m); }
    // Au-delà de son dernier point, un tronçon laisse la place à celui qui le continue
    const n = h.sIdx < 2 ? h.route.noeudDepart : h.sIdx > h.route.points.length - 4 ? h.route.noeudArrivee : undefined;
    if (n !== undefined && autoroutier(h.route) && donnees.noeuds[n]?.voie && !culees.has(n)) w *= 1 - lisse(0.05, 1, Math.sqrt(Math.max(0, h.dist * h.dist - h.d * h.d)));
    return w;
  };
  /** Vrai si l'appelant roule dans le tunnel qui passe sous ce point. */
  const dansTube = (h: Hit | null | undefined, yRef?: number): h is Hit => h != null && yRef !== undefined && yRef > h.y - 6 && yRef < h.y + (tunnels ? sommet(tunnels.hautDe(h.route, h.sIdx)) : HAUT_TUBE);
  /** Vrai si ce pont finit à ce carrefour, ou à un tronçon au sol qui y mène : tous deux suivent alors le même plateau. */
  const menePar = new Map<TronconRoute, Set<number>>(); const aboutit = (r: TronconRoute, noeud: number): boolean => {
    let s = menePar.get(r); if (!s) { menePar.set(r, (s = new Set())); for (const n of [r.noeudDepart, r.noeudArrivee]) if (n !== undefined) { s.add(n); for (const q of donnees.routes) if (q.niveau === 0) { if (q.noeudDepart === n && q.noeudArrivee !== undefined) s.add(q.noeudArrivee); else if (q.noeudArrivee === n && q.noeudDepart !== undefined) s.add(q.noeudDepart); } } }
    return s.has(noeud);
  };
  const hauteurSol = (x: number, z: number, res = projeterTout(x, z), yRef?: number): number => {
    if (dansTube(res.sous, yRef)) return res.sous.y;
    const tablier = tablierDe(res, yRef);
    if (tablier) {
      const y = surfaceDe(tablier), pl = explo ? plateauEn(x, z) : null; if (!pl) return y;
      const q = hauteurPlateaux(x, z) ?? hauteurPlateau(pl.nd, x, z); const tient = aboutit(tablier.route, pl.nd.id), e = Math.abs(q - y); return melange(y, q, pl.poids * (1 - (tient ? lisse(1, 2, e) : lisse(0.1, 0.6, e)))); // un pont qui finit contre un carrefour s'y raccorde comme la route au sol
    }
    const hNat = donnees.hauteurNaturelle(x, z);
    const hNatVille = melange(hNat, ALTITUDE_VILLE, fonduVille(x, z));
    const { near } = res, best = res.sol;
    if (!best) { const q = aire?.sol(x, z); return q ? melange(hNatVille, q.y, q.poids) : hNatVille; }

    let out = hNatVille;
    let sumW = 0, sumY = 0;
    let minBord = Infinity;
    // Lieu réel : une bretelle part de l'axe ; tant qu'elle est sur la grande route, c'est la chaussée de celle-ci qui fait le sol.
    let dessus = 0; if (explo) for (const h of near) if (h.route.terrePlein && !h.route.niveau) dessus = Math.max(dessus, lisse(0, 2, -h.distBord));
    for (const h of near) {
      if (h.route.niveau > 0) continue;
      if (h.distBord < minBord) minBord = h.distBord;
      const w = 1 / Math.max(0.25, h.distBord + h.route.largeur / 2 + 0.5) ** 6 * (explo || autoroutier(h.route) || (best && autoroutier(best.route)) ? part(h, best) : 1) * (dessus && h.route.bretelle ? 1 - dessus : 1) * (explo && best !== h && best.distBord < 0.8 && h.distBord > best.distBord ? 1 - lisse(0.8, 2, Math.abs(surfaceDe(h) - surfaceDe(best))) * (1 - lisse(-0.2, 0.8, best.distBord)) : 1); // la chaussée où l'on est garde sa hauteur, même au pied d'un remblai
      sumW += w;
      sumY += w * surfaceDe(h);
    }
    if (sumW > 0) {
      const routeY = sumY / sumW;
      // Lieu réel : plus la route est loin du terrain naturel, plus le talus s'étale, pour garder une pente plausible ; derrière un trottoir, il commence après lui.
      const tab = explo ? (best.d >= 0 ? best.route.trottoirD : best.route.trottoirG) : undefined, plat = tab ? PLAT + 1.2 * borne(melange(tab[best.sIdx], tab[best.sIdx + 1], best.t) / 0.1, 0, 1) : PLAT;
      out = minBord <= plat ? routeY : melange(routeY, hNatVille, lisse(plat, explo ? borne(plat + 1.7 * Math.abs(routeY - hNatVille), RACCORD, RACCORD_MAX) : RACCORD, minBord));
    }
    const pl = plateauEn(x, z);
    if (pl) {
      // Lieu réel : une route qui passe au-dessus ou au-dessous sans toucher ce carrefour garde sa hauteur.
      const ailleurs = explo && best.distBord < 1.5 && best.route.noeudDepart !== pl.nd.id && best.route.noeudArrivee !== pl.nd.id && Math.abs(surfaceDe(best) - hauteurPlateau(pl.nd, x, z)) > 1;
      out = melange(out, (explo ? hauteurPlateaux(x, z) : null) ?? hauteurPlateau(pl.nd, x, z), ailleurs ? pl.poids * lisse(0, 1.5, best.distBord) : pl.poids);
      if (pl.nd.giratoire && pl.dist <= pl.nd.giratoire.rIlot) out += HAUTEUR_TROTTOIR + domeGiratoire(pl.nd.giratoire.rIlot, pl.dist);
    }
    const q = aire?.sol(x, z); if (q) out = melange(out, q.y, q.poids);
    return out + hauteurTrottoir(best);
  };

  const lireSol = (x: number, z: number, yRef?: number): Sol => {
    const res = projeterTout(x, z);
    const pluie = estMouille();
    const h = hauteurSol(x, z, res, yRef);
    const tube = dansTube(res.sous, yRef), best = tube ? res.sous! : tablierDe(res, yRef) ?? res.sol;
    if (tube && best && best.distBord > 0) return { hauteur: h, mu: 0.85, roulement: 0.02 }; // banquette, au sec

    if (best && best.distBord <= 0) {
      const horsChaussee = Math.abs(best.d) > best.route.largeur / 2;
      const surface: SurfaceRoute = horsChaussee ? (best.stabilise ? "gravier" : "bitume") : best.route.surface;
      const surf = ADHERENCE_SURFACE[surface];
      const grain = surface === "bitume"
        ? 0.001 * Math.sin(x * 1.9 + z * 1.3)
        : surface === "paves"
          ? 0.002 * Math.sin(x * 2.2) * Math.cos(z * 2.2)
          : 0.009 * Math.sin(x * 2.4) * Math.cos(z * 2.1);
      const tp = best.route.terrePlein;
      if (tp && Math.abs(best.d) < tp.demi) {
        // Terre-plein central : bande stabilisée, sauf dans les coupures bitumées et sur les plateaux de carrefour
        const pA = best.route.points[best.sIdx], sIci = melange(pA.s, best.route.points[best.sIdx + 1].s, best.t);
        const plTp = tube ? null : plateauEn(x, z);
        if (!(plTp && plTp.poids >= 1) && !tp.coupures.some((c) => sIci >= c.s0 && sIci <= c.s1)) {
          return { hauteur: h + 0.006 * Math.sin(x * 2.3) * Math.sin(z * 2.1), mu: pluie ? 0.50 : 0.72, roulement: 0.034, gravier: true };
        }
      }
      const sol: Sol = { hauteur: h + grain, mu: pluie && !tube ? surf.pluie : surf.sec, roulement: surf.roul, eau: pluie && !tube && surf.roul < 0.025 }; if (surface === "gravier") sol.gravier = true;
      if (best.distBord > -0.6 && !horsChaussee) {
        // Bordure de trottoir toute proche : arête franche, côté bas sur la chaussée
        const tab = best.d >= 0 ? best.route.trottoirD : best.route.trottoirG;
        const ht = tab ? melange(tab[best.sIdx], tab[best.sIdx + 1], best.t) : 0;
        if (ht > 0.02) { const c = best.d >= 0 ? 1 : -1; sol.arete = { d: -best.distBord, h: ht, nx: -best.tz * c, nz: best.tx * c }; }
      }
      if (best.route.id.startsWith("circuit-") || best.route.niveau > 0 || tube) return sol;
      const plR = plateauEn(x, z);
      if (plR?.nd.giratoire) {
        // Bordure basse de la couronne du giratoire
        const dA = plR.dist - plR.nd.giratoire.rIlot;
        if (Math.abs(dA) < 0.6 && plR.dist > 0.01) sol.arete = { d: dA, h: HAUTEUR_TROTTOIR, nx: (plR.nd.x - x) / plR.dist, nz: (plR.nd.z - z) / plR.dist };
      }
      return sol;
    }
    if (aire && aire.bord(x, z) <= 0) { const surf = ADHERENCE_SURFACE.bitume; return { hauteur: h + 0.001 * Math.sin(x * 1.9 + z * 1.3), mu: pluie ? surf.pluie : surf.sec, roulement: surf.roul, eau: pluie }; }
    const pl = plateauEn(x, z);
    if (pl && pl.poids >= 1) {
      const sol: Sol = { hauteur: h, mu: pluie ? 0.65 : 1.0, roulement: 0.015, eau: pluie };
      // Abords non revêtus : herbe ou terre à la campagne, dalle en ville.
      if (!revetu(pl.nd, x, z)) { sol.mu = pluie ? 0.4 : 0.62; sol.roulement = 0.05; sol.eau = false; }
      if (pl.nd.giratoire && pl.dist < pl.nd.giratoire.rIlot - COURONNE_GIRATOIRE) { sol.mu = pluie ? 0.4 : 0.6; sol.roulement = 0.1; sol.eau = false; }
      if (pl.nd.giratoire) {
        const dA = pl.dist - pl.nd.giratoire.rIlot;
        if (Math.abs(dA) < 0.6 && pl.dist > 0.01) sol.arete = { d: dA, h: HAUTEUR_TROTTOIR, nx: (pl.nd.x - x) / pl.dist, nz: (pl.nd.z - z) / pl.dist };
      }
      return sol;
    }
    if (best) {
      const ht = hauteurTrottoir(best);
      if (ht > 0) {
        // Sur le trottoir : dalle, avec l'arête de bordure (côté rue) ou de rive (côté façades) si elle est proche
        const sol: Sol = { hauteur: h, mu: pluie ? 0.60 : 0.88, roulement: 0.02, eau: pluie };
        const c = best.d >= 0 ? 1 : -1;
        if (ht > 0.02 && best.distBord < 0.6) sol.arete = { d: -best.distBord, h: ht, nx: -best.tz * c, nz: best.tx * c };
        else if (ht > 0.02 && best.distBord > LARGEUR_TROTTOIR - 0.6) sol.arete = { d: best.distBord - LARGEUR_TROTTOIR, h: ht, nx: best.tz * c, nz: -best.tx * c };
        return sol;
      }
      if (best.distBord > LARGEUR_TROTTOIR && best.distBord < LARGEUR_TROTTOIR + 0.6) {
        const tab = best.d >= 0 ? best.route.trottoirD : best.route.trottoirG;
        const hr = tab ? melange(tab[best.sIdx], tab[best.sIdx + 1], best.t) : 0;
        if (hr > 0.02) {
          const c = best.d >= 0 ? 1 : -1;
          return { hauteur: h, mu: pluie ? 0.62 : 0.90, roulement: 0.019, eau: pluie, arete: { d: best.distBord - LARGEUR_TROTTOIR, h: hr, nx: best.tz * c, nz: -best.tx * c } };
        }
      }
      // Vibreurs de l'Autodrome : petites dents de ~2 cm au bord extérieur de la chaussée, en virage
      if (best.route.id.startsWith("circuit-") && best.distBord <= (best.route.piste?.vibreurs?.largeur ?? LARGEUR_VIBREUR) && Math.abs(best.route.points[best.sIdx].courbure) > (best.route.piste ? best.route.piste.vibreurs?.courbure ?? COURBURE_VIBREUR : 0.005) && !pl) {
        return { hauteur: h + 0.02 * (0.5 + 0.5 * Math.sin((x + z) * 2.6)), mu: pluie ? 0.56 : 0.9, roulement: 0.02, eau: pluie };
      }
    }
    if (dansVille(x, z) && !pelouseVille().en(x, z)) {
      return { hauteur: h, mu: pluie ? 0.62 : 0.90, roulement: 0.019, eau: pluie };
    }
    if (surVoie?.(x, z, DEMI_ACCES) && (!best || best.distBord > 0)) return { hauteur: h, mu: pluie ? 0.6 : 0.95, roulement: 0.015, eau: pluie };
    const annexe = karting?.annexeEn(x, z);
    const bac = annexe === "gravier" && !estKart && (!best || best.distBord > GARDE_GRAVIER);
    if (annexe && !bac && (!best || best.distBord > (annexe === "gravier" && !estKart ? GARDE_GRAVIER : 0))) return annexe === "gravier" ? { hauteur: h, mu: 0.6, roulement: 0.11, gravier: true } : { hauteur: h, mu: pluie ? 0.6 : 0.95, roulement: 0.015, eau: pluie };
    if (best && !bac && best.distBord <= 2.4 && best.route.niveau === 0) {
      return { hauteur: h, mu: pluie ? 0.50 : 0.72, roulement: 0.032, gravier: true };
    }
    const biome = donnees.lireBiome(x, z, h);
    // Relief fin hors route (herbe, sable, neige, pierraille) : 1 à 2 cm, longueurs d'onde de 2 à 5 m, nul au bord des chaussées
    const fin = (best ? lisse(2.4, 7, best.distBord) : 1) * (pl ? 1 - pl.poids : 1);
    const micro = fin * (0.011 * Math.sin(x * 1.9 + z * 0.7) * Math.sin(z * 2.3 - x * 0.5) + 0.007 * Math.sin(x * 1.21 - z * 1.37));
    // Le bac garde les ondulations de l'herbe voisine : aucune marche à son bord.
    if (bac) return { hauteur: h + micro, ...tenue("gravier", pluie) };
    const t = sableEn(donnees.lieux, x, z) > 0.5 ? "sable" : terrainDe(biome, h);
    return { hauteur: h + (t === "rocaille" || t === "ocre" ? micro * 1.4 : micro), ...tenue(t, pluie) };
  };

  const bordRoute = (x: number, z: number, sauf?: string | ((id: string) => boolean)): number => {
    let best = Infinity;
    for (const h of projeterTout(x, z).tous.values()) {
      if (h.route.niveau > 0 || (typeof sauf === "function" ? sauf(h.route.id) : h.route.id === sauf)) continue;
      if (h.distBord < best) best = h.distBord;
    }
    return aire ? Math.min(best, aire.bord(x, z)) : best;
  };

  // Trottoirs : une travée (2 points) porte un trottoir si elle est hors plateau, hors bretelle et loin de toute autre chaussée
  for (const r of donnees.routes) {
    yield;
    if (r.voisine || !estRueUrbaine(r.id) || r.niveau !== 0) continue;
    const n = r.points.length, total = r.points[n - 1].s, demi = r.largeur / 2;
    const rA = (donnees.noeuds[r.noeudDepart ?? -1]?.rayon ?? 0) + 0.5, rB = (donnees.noeuds[r.noeudArrivee ?? -1]?.rayon ?? 0) + 0.5;
    for (const c of [-1, 1]) {
      const sur = c > 0 ? r.surLargeurD : r.surLargeurG;
      const h = new Float32Array(n);
      let debut = -1;
      const clore = (fin: number) => {
        // Travées debut..fin : pleine hauteur à l'intérieur, fondu linéaire sur la première et la dernière travée
        for (let k = debut + 2; k <= fin - 2; k++) h[k] = HAUTEUR_TROTTOIR;
        if (fin - debut >= 4) { h[debut + 1] = HAUTEUR_TROTTOIR / 2; h[fin - 1] = HAUTEUR_TROTTOIR / 2; }
        debut = -1;
      };
      for (let i = 0; i < n - 1; i += 2) {
        if (i % 24 === 22) yield;
        const j = Math.min(n - 1, i + 2), a = r.points[i], b = r.points[j];
        const mx = (a.x + b.x) / 2 - a.tz * (demi + LARGEUR_TROTTOIR / 2) * c, mz = (a.z + b.z) / 2 + a.tx * (demi + LARGEUR_TROTTOIR / 2) * c;
        const ok = a.s >= rA && total - b.s >= rB && !(sur && (sur[i] > 0 || sur[j] > 0)) && j === i + 2
          && bordRoute(mx, mz, r.id) > 1.6;
        if (ok && debut < 0) debut = i;
        if (!ok && debut >= 0) clore(i);
      }
      if (debut >= 0) clore(n - 1 - ((n - 1) % 2));
      if (c > 0) r.trottoirD = h; else r.trottoirG = h;
    }
  }

  const remblais = donnees.noeuds.filter((n) => culees.has(n.id) && donnees.routes.some((r) => r.terrePlein && r.niveau === 0 && (r.noeudDepart === n.id || r.noeudArrivee === n.id))).map((n) => ({ x: n.x, z: n.z }));
  const enRemblai = (x: number, z: number, marge = 0) => remblais.some((n) => Math.abs(n.x - x) < REMBLAI + marge && Math.abs(n.z - z) < REMBLAI + marge);
  /** Sommet du terrain rendu : sol physique, abaissé partout où une maille peut passer sous une chaussée. */
  let pelouse: Pelouse | null = null;
  const pelouseVille = () => (pelouse ??= pelouseDe(donnees, zoneVille, bordRoute));

  /** Lieu réel, terrain proche : le sol même où passent les roues, retenu juste ce qu'il faut sous ce qui est posé dessus (chaussée, accotement, trottoir). Aucun creux autour des routes, donc aucun jour à couvrir. */
  const brasNoeud = new Map<number, number>(); if (explo) for (const r of donnees.routes) for (const n of [r.noeudDepart, r.noeudArrivee]) if (n !== undefined) brasNoeud.set(n, (brasNoeud.get(n) ?? 0) + 1);
  const SOUS_ROUTE = 0.2, SOUS_BORD = 0.09;
  let couvert = 0; // de combien le terrain peut monter au dernier point demandé sans percer ce qui le couvre
  const terrainCousu = (x: number, z: number, res: Projection): number => {
    let c = 0, pave = 0; const pl = plateauEn(x, z);
    for (const h of res.near) {
      if (h.route.niveau > 0) continue; const d = h.distBord; if (h.dist * h.dist - h.d * h.d > 0.01) continue; // passé le bout d'une impasse, plus de chaussée à loger
      c = Math.max(c, SOUS_ROUTE * (1 - lisse(-1.2, -0.05, d))); if (d > LARGEUR_TROTTOIR) continue;
      const tab = h.d >= 0 ? h.route.trottoirD : h.route.trottoirG, t = tab ? borne(melange(tab[h.sIdx], tab[h.sIdx + 1], h.t) / 0.1, 0, 1) : 0;
      // L'accotement s'effile à l'approche d'un carrefour, comme au rendu.
      const P = h.route.points, s = melange(P[h.sIdx].s, P[h.sIdx + 1].s, h.t), rA = donnees.noeuds[h.route.noeudDepart ?? -1]?.rayon ?? 0, rB = donnees.noeuds[h.route.noeudArrivee ?? -1]?.rayon ?? 0, w = Math.min(1, rA ? Math.max(0, s - rA - 0.5) / 8 : 1, rB ? Math.max(0, P[P.length - 1].s - rB - 0.5 - s) / 8 : 1);
      const u = estRueUrbaine(h.route.id) ? LARGEUR_TROTTOIR * t : (h.route.surface === "bitume" ? 1.5 : 0.9) * w; if (t > 0.9 && d > 0.3 && d < u - 0.15) { c = SOUS_ROUTE; pave = HAUTEUR_TROTTOIR - 0.03; } else if (u > 0.2) c = Math.max(c, SOUS_BORD * Math.min(1, u) * (1 - lisse(u - 0.7, u - 0.05, d)));
    }
    // Un carrefour n'est revêtu qu'entre ses branches : dans les coins laissés en herbe, le terrain reste au niveau du sol.
    if (pl && pl.dist < (pl.nd.rayon ?? 0) && (brasNoeud.get(pl.nd.id) ?? 0) > 2 && [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([a, b]) => revetu(pl.nd, x + a, z + b))) c = Math.max(c, SOUS_ROUTE * (1 - lisse(-1.2, -0.05, pl.dist - (pl.nd.rayon ?? 0))));
    const q = aire?.sol(x, z); if (q) c = Math.max(c, SOUS_ROUTE * (1 - lisse(-1.2, -0.05, q.dist)));
    // Au pied d'un pont, le remblai passe sous le tablier, jamais au travers.
    const y = hauteurSol(x, z, res, -Infinity) - (res.sol ? hauteurTrottoir(res.sol) : 0) - c, plafond = res.pont ? surfaceDe(res.pont) - 0.12 : Infinity; couvert = y > plafond ? 0.06 : c > 0.05 ? c - 0.05 + pave : 0;
    // Au-dessus d'un tunnel, le terrain couvre toujours la dalle.
    const dalle = tunnels && (c === 0 || res.sous) ? tunnels.dessus(x, z) - 0.1 : -Infinity; if (dalle > Math.min(y, plafond)) { couvert = 0; return dalle; } return Math.min(y, plafond);
  };
  /** Maille de terrain de 5 m centrée là : 2 si la rive d'une route, d'un carrefour ou d'un parking la traverse, 1 si elle n'en a que le talus, 0 si rien ne la touche. */
  const mailleFine = (x: number, z: number): number => {
    const res = projeterTout(x, z), DEMI = 3.6, touche = (d: number, u: number) => d > -1.2 - DEMI && d < u + DEMI; let m = 0;
    for (const h of res.near) if (h.route.niveau <= 0) { if (touche(h.distBord, LARGEUR_TROTTOIR)) return 2; if (h.distBord < RACCORD_MAX + DEMI) m = 1; }
    const pl = plateauEn(x, z); if (pl) return touche(pl.dist - (pl.nd.rayon ?? 0), 0.5) ? 2 : 1;
    const q = aire?.sol(x, z); return q ? (touche(q.dist, 0.5) ? 2 : 1) : m;
  };
  /** Combien le terrain pourrait monter sans percer la chaussée, l'accotement ou le trottoir qui le couvre, au dernier point demandé à `hauteurTerrainRendu` ; 0 s'il est visible. */
  const couverture = (): number => couvert;

  const hauteurTerrainRendu = (x: number, z: number, maille = 0): number => {
    couvert = 0;
    if (explo && !maille) { const res = projeterTout(x, z); let creuse = false; for (const h of res.tous.values()) if (h.route.niveau <= 0 && h.distBord < bandeBase && profonde(h.route, h.sIdx)) creuse = true; if (!creuse) return terrainCousu(x, z, res); }
    // Mailles lâches (terrain lointain des tuiles) : le creux s'élargit d'autant.
    const res = projeterTout(x, z), bandeCreux = maille ? Math.max(bandeBase, maille * 1.42) : bandeBase, CREUX = maille ? Math.max(CREUX_BASE, maille * 0.03) : CREUX_BASE;
    const sol = hauteurSol(x, z, res, -Infinity); // toujours le sol, jamais le tablier d'un ouvrage
    let y = sol, plafond = Infinity;
    for (const h of maille > 15 ? res.tous.values() : res.near) {
      if (h.route.niveau > 0 || h.distBord >= bandeCreux) continue;
      const s = surfaceDe(h);
      if (s < plafond) plafond = s;
    }
    // Parcelle profonde : son biseau est si raide que l'écart mesuré en travers trompe ; on lit la profondeur des points voisins.
    for (const h of res.tous.values()) {
      if (h.route.niveau > 0 || !profonde(h.route, h.sIdx)) continue;
      const tab = h.d >= 0 ? h.route.surLargeurD : h.route.surLargeurG, demi = h.route.largeur / 2, pas = Math.max(1, h.route.points[1].s - h.route.points[0].s), n = Math.ceil(bandeCreux / pas); if (!tab) continue;
      let e = 0; for (let k = Math.max(0, h.sIdx - n); k <= h.sIdx + n + 1 && k < tab.length; k++) e = Math.max(e, tab[k]);
      if (h.dist - demi - e < bandeCreux) plafond = Math.min(plafond, h.y + h.devers * borne(h.d, -demi - e, demi + e));
    }
    const q = aire?.sol(x, z); if (q && q.dist < bandeCreux) plafond = Math.min(plafond, q.y);
    const pl = plateauEn(x, z);
    if (pl && pl.dist < (pl.nd.rayon ?? 0) + bandeCreux) plafond = Math.min(plafond, hauteurPlateau(pl.nd, x, z));
    // Pied de remblai : une maille de 10 m coupe le creux de son profil. Elle reste dessous, et les nappes du rendu portent le sol visible.
    if (res.sol && res.sol.distBord < RACCORD && enRemblai(x, z)) {
      const hNat = donnees.hauteurNaturelle(x, z), sBest = surfaceDe(res.sol); let haut = Math.abs(sBest - hNat);
      for (const h of res.near) if (h.route.niveau <= 0) haut = Math.max(haut, Math.abs(surfaceDe(h) - hNat), Math.abs(surfaceDe(h) - sBest));
      y = Math.min(y, sol) - Math.min(3, 0.37 * haut) - (plafond === Infinity ? 0.1 : 0);
    }
    if (plafond < Infinity) y = Math.min(y, plafond) - CREUX;
    if (dansVille(x, z, -2)) y = Math.min(y, sol - 0.65);
    if (tunnels && (plafond === Infinity || res.sous)) y = Math.max(y, tunnels.dessus(x, z, maille) - 0.1);
    return y;
  };

  let horizon: { n: number; taille: number; ys: Float32Array; loin: Float32Array } | null = null;
  /** Relief lointain. `ys` : 12 m sous le relief, et sous toute chaussée dans les mailles qu'elle traverse ou longe, pour ne jamais percer le sol détaillé.
   *  `loin` : le relief à sa vraie hauteur, là où aucun sol détaillé n'est affiché ; sinon les routes de montagne flotteraient dans le ciel. */
  const grilleHorizon = () => {
    if (horizon) return horizon;
    // Maille de ~140 m sur tout le monde, quelle que soit sa taille (97 × 97 sur l'île d'origine)
    const TAILLE_HORIZON = donnees.rayon * 2 + 2500, n = Math.round(TAILLE_HORIZON / 140.625) + 1, pas = TAILLE_HORIZON / (n - 1), ys = new Float32Array(n * n), loin = new Float32Array(n * n);
    for (let jz = 0; jz < n; jz++) for (let ix = 0; ix < n; ix++) {
      const x = -TAILLE_HORIZON / 2 + ix * pas, z = -TAILLE_HORIZON / 2 + jz * pas;
      const h = donnees.hauteurNaturelle(x, z), res = projeterTout(x, z);
      const bas = res.best || dansVille(x, z, 30) ? Math.min(h, hauteurSol(x, z, res)) : h; loin[jz * n + ix] = bas - 1.5;
      ys[jz * n + ix] = bas - (serre ? 4 : 12); // loin de tout, le relief seul
    }
    // Là où l'interpolation à 140 m passerait à moins de 8 m sous une chaussée, on abaisse les 4 sommets de la seule
    // maille concernée, et seulement de ce qui manque : le relief lointain reste en place partout ailleurs.
    const sousRuban = (x: number, z: number, y: number) => {
      const lx = (x + TAILLE_HORIZON / 2) / pas, lz = (z + TAILLE_HORIZON / 2) / pas;
      const ix = Math.floor(lx), jz = Math.floor(lz);
      if (ix < 0 || jz < 0 || ix >= n - 1 || jz >= n - 1) return;
      const fx = lx - ix, fz = lz - jz, k = jz * n + ix;
      const a = ys[k], b = ys[k + 1], c = ys[k + n], e = ys[k + n + 1];
      const h = fx + fz <= 1 ? a + fx * (b - a) + fz * (c - a) : e + (1 - fx) * (c - e) + (1 - fz) * (b - e);
      const trop = h - (y - (serre ? 3 : 8));
      if (trop > 0) { ys[k] -= trop; ys[k + 1] -= trop; ys[k + n] -= trop; ys[k + n + 1] -= trop; }
    };
    for (let passe = 0; passe < 3; passe++) {
      for (const r of donnees.routes) {
        const demi = r.largeur / 2;
        for (let i = 0; i < r.points.length; i++) {
          const p = r.points[i];
          const lD = demi + (r.surLargeurD ? r.surLargeurD[i] : 0), lG = demi + (r.surLargeurG ? r.surLargeurG[i] : 0);
          sousRuban(p.x, p.z, p.y);
          sousRuban(p.x - p.tz * lD, p.z + p.tx * lD, p.y + p.devers * lD);
          sousRuban(p.x + p.tz * lG, p.z - p.tx * lG, p.y - p.devers * lG);
        }
      }
      for (const nd of donnees.noeuds) for (let q = 0; q < 8; q++) {
        const a = (q / 8) * Math.PI * 2, rr = nd.rayon ?? 0;
        sousRuban(nd.x + Math.cos(a) * rr, nd.z + Math.sin(a) * rr, nd.y);
      }
    }
    horizon = { n, taille: TAILLE_HORIZON, ys, loin };
    return horizon;
  };

  // ===== Mobilier routier solide : une seule liste pour le rendu et pour les collisions =====
  const dansPlateau = (x: number, z: number, marge: number) => {
    const pl = plateauEn(x, z);
    return pl !== null && pl.dist < (pl.nd.rayon ?? 0) + marge;
  };
  // Devant ces lieux, jamais de glissière : on doit pouvoir y entrer
  const acces = [
    ...donnees.stations.map((q) => ({ x: q.x, z: q.z, r: 34 })), ...donnees.garages.map((q) => ({ x: q.x, z: q.z, r: 30 })),
    ...[...(donnees.concessions ?? []), ...(donnees.parcs ?? [])].map((q) => ({ x: q.x, z: q.z, r: 46 })),
    ...donnees.relais.map((q) => ({ x: q.x, z: q.z, r: 22 })), ...donnees.lieux.map((q) => ({ x: q.x, z: q.z, r: 22 })), ...(serre ? [] : donnees.batiments.map((q) => ({ x: q.x, z: q.z, r: 16, bati: Math.hypot(q.largeur, q.profondeur) / 2 + 1 }))),
  ] as { x: number; z: number; r: number; bati?: number }[];
  // Rangés par cases de 40 m : les glissières interrogent ces milliers de lieux à chaque travée.
  const casesAcces = new Map<number, typeof acces>(), caseDe = (ix: number, iz: number) => ix * 65536 + iz;
  for (const q of acces) for (let ix = Math.floor((q.x - q.r) / 40); ix <= Math.floor((q.x + q.r) / 40); ix++) for (let iz = Math.floor((q.z - q.r) / 40); iz <= Math.floor((q.z + q.r) / 40); iz++) {
    const l = casesAcces.get(caseDe(ix, iz)); if (l) l.push(q); else casesAcces.set(caseDe(ix, iz), [q]);
  }
  const devantAcces = (x: number, z: number) => casesAcces.get(caseDe(Math.floor(x / 40), Math.floor(z / 40)))?.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < q.r * q.r) ?? false;
  // Un panneau, lui, se plante au bord du terrain : les entrées revêtues sont déjà des surlargeurs, seuls le bâtiment et le cœur d'un équipement lui sont fermés
  const devantEntree = (x: number, z: number) => casesAcces.get(caseDe(Math.floor(x / 40), Math.floor(z / 40)))?.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < (q.bati ?? q.r / 2) ** 2) ?? false;
  const empreinte = empreinteRails(donnees), ranges = RAILS_POSES[donnees.id]?.empreinte === empreinte ? RAILS_POSES[donnees.id].plages : undefined, plagesRails: Record<string, PlagesRails> = {};
  const decor: DecorRoutier = { bornes: [], lampadaires: [], piliers: [], piles: [], panneaux: [], feux: [], separateurs: [], zebras: [], rails: [], glissieres: [], railsPoses: { empreinte, plages: ranges ?? plagesRails, rejoue: ranges !== undefined } };
  const bouts = donnees.noeuds.map(() => [] as TronconRoute[]);
  for (const r of donnees.routes) for (const k of [r.noeudDepart, r.noeudArrivee]) if (k !== undefined) bouts[k]?.push(r);
  const masque = creerMasque(donnees.arbres ?? [], donnees.batiments);
  type Plaque = Parameters<typeof gabaritPanneau>[0] & { x: number; y: number; z: number; cap: number };
  /** Vrai si la plaque `o` coupe le regard qui va de (ex, ey, ez) à (x, cy, z). */
  const coupeVue = (o: Plaque, ex: number, ey: number, ez: number, x: number, cy: number, z: number) => {
    const nx = Math.sin(o.cap), nz = -Math.cos(o.cap), den = (x - ex) * nx + (z - ez) * nz, u = Math.abs(den) < 1e-6 ? -1 : ((o.x - ex) * nx + (o.z - ez) * nz) / den;
    if (u <= 0.05 || u >= 0.985) return false;
    const mx = ex + (x - ex) * u, mz = ez + (z - ez) * u, h = ey + (cy - ey) * u, g = gabaritPanneau(o);
    return Math.abs((mx - o.x) * Math.cos(o.cap) + (mz - o.z) * Math.sin(o.cap)) < g.l && h > o.y + g.y0 && h < o.y + g.y1;
  };
  /** Vrai si la plaque `p` se voit du volant à 40 m (25 m en ville) sur la route `r`, sens `c`, depuis l'abscisse `s`, malgré `autres`. */
  const enVue = (r: TronconRoute, c: number, s: number, p: Plaque, autres: readonly Plaque[] = decor.panneaux) => {
    const loin = r.agglo ? 25 : 40, n = r.points.length, total = r.points[n - 1].s, se = s - c * loin, q = r.points[borne(Math.round(se / (total / (n - 1))), 0, n - 1)], hors = se - borne(se, 0, total);
    const lat = (r.terrePlein ? voieLente(r) : r.sensUnique ? 0 : r.largeur / 4) * c, ex = q.x + q.tx * hors - q.tz * lat, ez = q.z + q.tz * hors + q.tx * lat, ey = q.y + 1.2, g = gabaritPanneau(p), cy = p.y + (g.y0 + g.y1) / 2;
    return !masque(ex, ez, ey, p.x, p.z, cy, p.y) && !autres.some((o) => o !== p && Math.hypot(o.x - p.x, o.z - p.z) <= loin && coupeVue(o, ex, ey, ez, p.x, cy, p.z));
  };
  /** Vrai si la plaque d'un panneau posé là, large de 2 × `demi`, entre dans le feuillage d'un arbre planté. */
  const dansArbre = (x: number, z: number, cap: number, demi: number) => {
    const c = Math.cos(cap), sn = Math.sin(cap);
    return [-demi, 0, demi].some((k) => masque.arbresPres(x + c * k, z + sn * k).some((a) => { const u = borne((a.x - x) * c + (a.z - z) * sn, -demi, demi); return Math.hypot(a.x - x - c * u, a.z - z - sn * u) < 1.3 * a.e; }));
  };
  type Pose = { type: TypePanneau; valeur?: number; lignes?: string[]; fond?: "agglo" | "finAgglo"; pays?: "DE"; /** Distance voulue depuis le nœud, m. */ a?: number };
  /** À l'entrée d'un tronçon, dans chaque sens permis : ce qui change par rapport aux routes d'où l'on vient, et le rappel après un carrefour. */
  const signalerLimites = (r: TronconRoute, rA: number, rB: number) => {
    const limite = limiteLegale(r) ?? (r.libre ? Infinity : null); if (limite === null || r.piste) return;
    const n = r.points.length, total = r.points[n - 1].s, demi = r.largeur / 2;
    for (const c of r.sensUnique ? [1] : [1, -1]) {
      const k = (c > 0 ? r.noeudDepart : r.noeudArrivee) ?? -1, nd = donnees.noeuds[k], ro = c > 0 ? rA : rB;
      const avant = (bouts[k] ?? []).filter((q) => q !== r && !(q.sensUnique && q.noeudArrivee !== k) && !(r.bretelle === "sortie" && !q.terrePlein) && !(r.terrePlein && q.bretelle === "sortie") && limiteLegale(q) !== null);
      const change = avant.some((q) => limiteLegale(q) !== limite), noms = new Set(avant.map((q) => q.agglo)), quitte = [...noms].find((a) => a && a !== r.agglo);
      const poses: Pose[] = [], B14: Pose = { type: "B14", valeur: limite };
      if (r.pays) poses.push(...posesPays(r, c as 1 | -1, (bouts[k] ?? []).filter((q) => q !== r && !(q.sensUnique && q.noeudArrivee !== k)), k, (bouts[k]?.length ?? 0) > 2, (nom) => localiteDevant(r, c as 1 | -1, nom, bouts, donnees.directions))); else {
      // Une autoroute qui ralentit aussitôt après le nœud n'y rappelle pas sa limite : le panneau suivant dirait autre chose.
      const bientot = r.autoroute && (r.approches ?? []).some((a) => !a.nom && (a.sens ?? c) === c && (c > 0 ? a.s0 : total - a.s1) < 100);
      if (r.agglo) {
        if (avant.length === 0 || avant.some((q) => auNoeud(q, k).agglo !== r.agglo)) poses.push({ type: "D", lignes: [r.agglo], fond: "agglo" });
        if (r.zone30) { if (avant.some((q) => !q.zone30)) poses.push({ type: "B30", valeur: 30 }); } else if (avant.some((q) => q.zone30)) poses.push({ type: "B51", valeur: 50 });
      } else {
        if (quitte) { const e = r.approches?.find((a) => a.nom === quitte && (c > 0 ? a.s0 === 0 : a.s1 === total)); poses.push({ type: "D", lignes: [quitte], fond: "finAgglo", ...(e ? { a: e.s1 - e.s0 } : {}) }); }
        if (r.bretelle === "entree") poses.push(...(r.acces && !r.aire ? [{ type: "C207" as const, valeur: limite }] : []), B14);
        else if (r.autoroute === false && avant.some((q) => q.autoroute)) poses.push({ type: "C208" }, B14);
        else if (r.autoroute) { if (avant.some((q) => q.autoroute === false)) poses.push({ type: "C207", valeur: limite }); else if ((nd?.voie !== "passage" && !(bouts[k] ?? []).some((q) => q.aire)) || change) { if (!bientot) poses.push(B14); } }
        else {
          // Sortie d'agglomération : le 80 revient de lui-même. Après une section limitée : fin de limitation. Sinon, rappel sur les vraies routes.
          const autres = new Set(avant.filter((q) => !q.agglo && !q.bretelle).map((q) => limiteLegale(q)!)), une = autres.size === 1 ? [...autres][0] : 0;
          if (limite === 80 && !quitte && [50, 70, 90, 110].includes(une)) poses.push({ type: "B33", valeur: une });
          else if (limite !== 80 ? change || r.importance <= 3 : (change && !quitte) || (!quitte && avant.length > 1 && r.surface === "bitume" && r.importance <= 3 && total > 320)) poses.push(B14);
        }
      }
      // Abords de ville et de giratoire, du plus lointain au plus proche dans le sens de la marche : 70, puis la plaque.
      for (const a of (r.approches ?? []).filter((q) => (q.sens ?? c) === c && (q.nom ? (c > 0 ? q.s1 === total : q.s0 === 0) : true)).sort((p, q) => (p.s0 - q.s0) * c)) {
        const loin = c > 0 ? a.s0 : total - a.s1; poses.push(a.nom ? { type: "D", lignes: [a.nom], fond: "agglo", a: loin } : { type: "B14", valeur: a.limite, a: loin });
      }
      }
      // Le premier au plus près, les suivants 35 m plus loin ; on cherche une place libre au bord.
      let s0 = r.agglo || quitte ? 16 : Math.min(75, total * 0.22);
      for (const { a: voulu, ...pose } of poses) {
        // Un panneau à place imposée se cherche au plus près d'elle, d'un côté puis de l'autre : la limite commence à son pied.
        const places: number[] = [], fond = total - rA - rB - 4;
        if (voulu !== undefined) for (let k = 0; k < 24; k++) { const e = voulu - ro + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 5; if (e >= Math.min(s0, 16) && e < fond) places.push(e); }
        else for (let e = s0; e < Math.min(total - rA - rB, 420); e += 6) places.push(e);
        // La première place libre d'où il se voit ; à défaut, la première place libre.
        let cache: { e: number; p: (typeof decor.panneaux)[number] } | null = null, mis: number | null = null;
        // En ville, la plaque peut se serrer un peu vers la bordure ou le fond du trottoir pour passer entre deux arbres
        const retraits = r.agglo && pose.type === "D" ? [1.9, 1.35, 2.4] : [r.agglo ? 0.95 : pose.type === "D" ? 2.6 : 2.7];
        for (const e of places) if (mis === null && !(cache && Math.abs(e - cache.e) > 90)) for (const retrait of retraits) {
          const s = c > 0 ? ro + e : total - ro - e, i = borne(Math.round(s / (total / (n - 1))), 0, n - 1), p = r.points[i], sur = c > 0 ? r.surLargeurD : r.surLargeurG, cap0 = Math.atan2(p.tx, -p.tz) + (c > 0 ? 0 : Math.PI);
          // À place imposée : ni devant ni derrière un panneau déjà posé dans le même sens
          if (voulu !== undefined && decor.panneaux.some((q) => Math.cos(q.cap - cap0) > 0.8 && Math.hypot(q.x - p.x, q.z - p.z) < 27)) continue;
          // Sur un ouvrage : contre le parapet ; en ville : au bord du trottoir
          const lat = (demi + (sur ? sur[i] : 0) + (r.niveau > 0 ? 0.3 : retrait)) * c, x = p.x - p.tz * lat, z = p.z + p.tx * lat;
          if (dansPlateau(x, z, 0.6) || (sur && sur[i] > 8) || (r.niveau === 0 && bordRoute(x, z) < (r.agglo ? 0.5 : 0.9)) || (pose.type === "D" && r.agglo && [-0.8, 0.8].some((k) => bordRoute(x + Math.cos(Math.atan2(p.tx, -p.tz)) * k, z + Math.sin(Math.atan2(p.tx, -p.tz)) * k) < 0.3)) || decor.panneaux.some((q) => Math.hypot(q.x - x, q.z - z) < 5) || decor.lampadaires.some((q) => Math.hypot(q.x - x, q.z - z) < 1.5)) continue;
          if (pose.type === "D" && devantEntree(x, z) && e < 60) continue;
          const y = r.niveau > 0 ? p.y : hauteurSol(x, z, undefined, p.y + 0.5), pan = { x, y, z, cap: Math.atan2(p.tx, -p.tz) + (c > 0 ? 0 : Math.PI), route: r.id, ...pose };
          if (dansArbre(x, z, pan.cap, gabaritPanneau(pose).l)) continue;
          if (enVue(r, c, p.s, pan)) { decor.panneaux.push(pan); mis = e; break; }
          cache ??= { e, p: pan };
        }
        if (mis === null && cache) { decor.panneaux.push(cache.p); mis = cache.e; }
        if (mis !== null && !(voulu! > 400)) s0 = mis + (r.agglo ? 14 : 35);
      }
    }
    // Sens interdit : aux deux bords, en haut de la bretelle de sortie, vu de qui voudrait y entrer
    if (r.bretelle === "sortie") for (const c of [1, -1]) for (let recul = 5; recul < 45; recul += 4) {
      const p = r.points[borne(Math.round((total - rB - recul) / (total / (n - 1))), 0, n - 1)], x = p.x - p.tz * (demi + 1) * c, z = p.z + p.tx * (demi + 1) * c;
      if (dansPlateau(x, z, 0.6) || bordRoute(x, z) < 0.85) continue;
      decor.panneaux.push({ x, y: hauteurSol(x, z, undefined, p.y + 0.5), z, cap: Math.atan2(p.tx, -p.tz) + Math.PI, type: "B1", route: r.id });
      break;
    }
  };
  // Cédez-le-passage à la ligne, posé avant tout le reste : giratoires, et routes secondaires là où la peinture les fait céder
  if (!reel) for (const nd of donnees.noeuds) { if (nd.id % 10 === 9) yield; for (const r of nd.giratoire ? bouts[nd.id].filter((q) => !q.sensUnique || q.noeudArrivee === nd.id) : brasCedants(nd, bouts[nd.id])) {
    const n = r.points.length, total = r.points[n - 1].s, c = r.noeudArrivee === nd.id ? 1 : -1;
    if (r.surface !== "bitume" || r.piste || r.id.startsWith("circuit-") || total < 40) continue;
    for (const recul of [3, 5, 1, 8, 12, 16, 22, 28, 36]) {
      const s = c > 0 ? total - (nd.rayon ?? 0) - recul : (nd.rayon ?? 0) + recul, i = borne(Math.round(s / (total / (n - 1))), 0, n - 1), p = r.points[i], sur = (c > 0 ? r.surLargeurD : r.surLargeurG)?.[i] ?? 0;
      const lat = (r.largeur / 2 + sur + (r.niveau > 0 ? 0.3 : r.agglo ? 0.9 : 1.6)) * c, x = p.x - p.tz * lat, z = p.z + p.tx * lat;
      if (sur > 8 || (r.niveau === 0 && bordRoute(x, z) < 0.5) || decor.panneaux.some((q) => Math.hypot(q.x - x, q.z - z) < 4)) continue;
      decor.panneaux.push({ x, y: r.niveau > 0 ? p.y : hauteurSol(x, z, undefined, p.y + 0.5), z, cap: Math.atan2(p.tx, -p.tz) + (c > 0 ? 0 : Math.PI), type: "AB3a", route: r.id });
      break;
    }
  } }
  for (const r of donnees.routes) {
    if (r.voisine) continue;
    yield;
    const demi = r.largeur / 2, n = r.points.length, total = r.points[n - 1].s;
    const rA = (donnees.noeuds[r.noeudDepart ?? -1]?.rayon ?? 0) + 0.5, rB = (donnees.noeuds[r.noeudArrivee ?? -1]?.rayon ?? 0) + 0.5;
    const estVille = estRueUrbaine(r.id), largAcc = r.id.startsWith("circuit-") ? 2.2 : r.surface === "bitume" ? 1.5 : 0.9;
    for (let i = 0; i < n - 1; i += 2) {
      if (i % 24 === 22) yield;
      const j = Math.min(n - 1, i + 2), a = r.points[i], b = r.points[j];
      if (!(a.s >= rA && total - a.s >= rB && b.s >= rA && total - b.s >= rB)) continue;
      const cap = Math.atan2(b.x - a.x, -(b.z - a.z));
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, midY = (a.y + b.y) / 2;
      const elargi = (c: number) => { const sur = c > 0 ? r.surLargeurD : r.surLargeurG; return sur ? Math.max(sur[i], sur[j]) > 0 : false; };
      if (r.niveau > 0) {
        if (i % 12 === 0) {
          const yBas = Math.min(-12, donnees.hauteurNaturelle(mx, mz) - 4);
          for (const c of [-1, 1]) {
            const px = mx - a.tz * demi * 0.68 * c, pz = mz + a.tx * demi * 0.68 * c;
            // Jamais de pile sur une chaussée ou un giratoire franchis par l'ouvrage
            if (dansPlateau(px, pz, 3) || bordRoute(px, pz) < 2) continue;
            decor.piles.push({ x: px, z: pz, yBas: Math.min(yBas, hauteurSol(px, pz, undefined, -Infinity) - 2), yHaut: midY - 1.2, cap });
          }
        }
      } else if (r.niveau < 0 && explo) { // tunnel : ses parois sont dans `tunnels.ts`
      } else if (r.niveau < 0) {
        if (i % 4 === 0) for (const c of [-1, 1]) decor.piliers.push({ x: a.x - a.tz * (demi + 1.3) * c, y: a.y, z: a.z + a.tx * (demi + 1.3) * c, cap });
      } else if (estVille) {
        if (i > 4 && i < n - 5 && i % 9 === 0) for (const c of [-1, 1]) {
          if (elargi(c)) continue;
          const x = a.x - a.tz * (demi + 1.8) * c, z = a.z + a.tx * (demi + 1.8) * c;
          if (bordRoute(x, z, r.id) < 1.0) continue;
          decor.lampadaires.push({ x, y: hauteurSol(x, z), z, cap, c, tx: a.tx, tz: a.tz });
        }
      } else if (r.surface === "bitume" && i % 10 === 0 && !r.piste) {
        for (const c of [-1, 1]) {
          if (elargi(c)) continue;
          const x = a.x - a.tz * (demi + largAcc + 0.3) * c, z = a.z + a.tx * (demi + largAcc + 0.3) * c;
          if (bordRoute(x, z) < 0.5) continue;
          decor.bornes.push({ x, y: a.y, z, cap });
        }
      }
    }
    // Panneaux : limitation après chaque carrefour, annonce de giratoire puis cédez-le-passage à l'approche
    if (r.niveau === 0 && !estVille && r.surface === "bitume" && !r.id.startsWith("circuit-") && total > 200) {
      const poser = (sDepuisNoeud: number, versFin: boolean, type: "AB25" | "A1a" | "A1b"): boolean => {
        // versFin : usagers roulant dans le sens des s croissants (panneau à leur droite, côté d > 0)
        if (r.sensUnique && !versFin) return false;
        const s = versFin ? sDepuisNoeud : total - sDepuisNoeud;
        const p = r.points[borne(Math.round(s / (total / (n - 1))), 0, n - 1)];
        const c = versFin ? 1 : -1;
        const sur = c > 0 ? r.surLargeurD : r.surLargeurG;
        const i = r.points.indexOf(p);
        // Au bout d'une autoroute, la bande d'arrêt élargit la chaussée : le panneau se plante derrière elle
        const bande = r.terrePlein && sur ? sur[i] : 0; if (sur && sur[i] > 0 && (!r.terrePlein || bande > 8)) return false;
        const lat = (demi + largAcc + bande + 1.2) * c;
        const x = p.x - p.tz * lat, z = p.z + p.tx * lat;
        if (dansPlateau(x, z, 1) || bordRoute(x, z) < 0.9) return false;
        if ((devantEntree(x, z) || decor.panneaux.some((q) => Math.hypot(q.x - x, q.z - z) < 9))) return false;
        decor.panneaux.push({ x, y: hauteurSol(x, z), z, cap: Math.atan2(p.tx, -p.tz) + (versFin ? 0 : Math.PI), type, route: r.id });
        return true;
      };
      // Hors agglomération, un danger s'annonce à 150 m environ, plus près si la place manque
      const annonces = [150, 135, 165, 120, 105, 90, 75, 60, 180, 195, 50].filter((e) => e < total * 0.6);
      const ndA = donnees.noeuds[r.noeudDepart ?? -1], ndB = donnees.noeuds[r.noeudArrivee ?? -1];
      if (ndB?.giratoire) annonces.some((e) => poser(total - rB - e, true, "AB25"));
      if (ndA?.giratoire) annonces.some((e) => poser(total - rA - e, false, "AB25"));
      // Virages serrés : triangle « virage à droite » ou « à gauche » dans chaque sens ; la glissière porte déjà les chevrons
      if (total > 320 && (limiteLegale(r) ?? 0) >= 70) {
        const virages: { s0: number; s1: number; droite: boolean }[] = [];
        for (let i = 0, k = -1; i < n; i++) {
          const serre = Math.abs(r.points[i].courbure) > COURBURE_ANNONCEE && i < n - 1;
          if (serre && k < 0) k = i;
          else if (!serre && k >= 0) { if (r.points[i].s - r.points[k].s > 12) virages.push({ s0: r.points[k].s, s1: r.points[i].s, droite: r.points[(i + k) >> 1].courbure > 0 }); k = -1; }
        }
        for (const versFin of [true, false]) {
          let dernier = -Infinity, libre = 0;
          for (const w of versFin ? virages : [...virages].reverse()) {
            const entree = versFin ? w.s0 : total - w.s1, depuis = libre;
            libre = versFin ? w.s1 : total - w.s0;
            if (entree - dernier < 150) continue; // une suite de virages ne s'annonce qu'une fois
            // Entre le panneau et le virage qu'il annonce, aucun autre virage
            if ([150, 135, 165, 120, 110, 95, 80, 65, 50].some((e) => entree - e > Math.max(depuis, (versFin ? rA : rB) + 20) && poser(entree - e, versFin, w.droite === versFin ? "A1a" : "A1b"))) dernier = entree;
          }
        }
      }
    }
    if (!reel) signalerLimites(r, rA, rB);
    for (const noeud of [r.noeudDepart, r.noeudArrivee]) {
      const nd = noeud === undefined ? undefined : donnees.noeuds[noeud], groupe = nd?.feux?.groupes[r.id];
      if (!nd || groupe === undefined) continue;
      // À droite de qui arrive, sur le trottoir, à hauteur de la ligne d'arrêt.
      const b = brasA(nd, r, (nd.rayon ?? 12) + RECUL_LIGNE), lat = b.demi + 0.75, x = b.x + b.ez * lat, z = b.z - b.ex * lat;
      decor.feux.push({ x, y: hauteurSol(x, z), z, cap: Math.atan2(-b.ex, b.ez), noeud: nd.id, groupe });
    }
    // Séparateur central : continu le long de l'axe, interrompu sur les coupures (marge de 1 m) et près des carrefours
    if (r.terrePlein) {
      const tp = r.terrePlein, file = (k: number | undefined) => { const nd = donnees.noeuds[k ?? -1]; return Boolean(nd?.voie && !nd.rayon); }, sDeb = file(r.noeudDepart) ? 0 : rA + 4, sFin = file(r.noeudArrivee) ? total : total - rB - 4; // pleine voie : aucune interruption
      const libreEn = (s: number) => s >= sDeb && s <= sFin && !tp.coupures.some((c) => s > c.s0 - 1 && s < c.s1 + 1);
      for (let i = 0; i < n - 1; ) {
        const pas4 = Math.abs(r.points[i].courbure) < 0.004 && i + 4 <= n - 1 ? 4 : 2;
        const j = Math.min(n - 1, i + pas4), a = r.points[i], b = r.points[j];
        let ok = true;
        for (let q = i; q <= j; q++) if (!libreEn(r.points[q].s)) ok = false;
        if (ok) decor.separateurs.push({ x1: a.x, z1: a.z, y1: a.y, x2: b.x, z2: b.z, y2: b.y });
        i = ok ? j : i + 1;
      }
      // Balises de tête d'îlot de part et d'autre de chaque coupure
      for (const c of tp.coupures) for (const s of [c.s0 - 1.6, c.s1 + 1.6]) {
        const p = r.points[borne(Math.round(s / (total / (n - 1))), 0, n - 1)];
        decor.bornes.push({ x: p.x, y: p.y, z: p.z, cap: Math.atan2(p.tx, -p.tz) });
      }
    }
    yield; const barre = (x: number, z: number) => dansPlateau(x, z, 6) || bordRoute(x, z) < 1.2;
    if (!r.piste) decor.rails.push(...railsDeRoute(r, (x, z) => hauteurSol(x, z), (x, z, separe) => (!separe && devantAcces(x, z)) || barre(x, z), ranges && (ranges[r.id] ?? [[], []]), ranges ? undefined : (p) => { if (p[0].length + p[1].length) plagesRails[r.id] = p; }));
  }

  // École : « endroit fréquenté par les enfants » 50 m avant, dans les deux sens
  if (!reel) for (const ecole of donnees.lieux.filter((l) => l.genre === "ecole")) {
    let r: TronconRoute | null = null, k = 0, dm = 20;
    for (const q of donnees.routes) q.points.forEach((p, i) => { const d = Math.hypot(p.x - ecole.x, p.z - ecole.z); if (d < dm && q.niveau === 0) { r = q; k = i; dm = d; } });
    if (!r) continue;
    const route = r as TronconRoute, n = route.points.length, total = route.points[n - 1].s;
    for (const c of route.sensUnique ? [1] : [1, -1]) for (const avant of [50, 60, 42, 70, 34, 80]) {
      const s = route.points[k].s - c * avant; if (s < 0 || s > total) continue;
      const i = borne(Math.round(s / (total / (n - 1))), 0, n - 1), p = route.points[i], lat = (route.largeur / 2 + (route.agglo ? 0.95 : 2.2)) * c, x = p.x - p.tz * lat, z = p.z + p.tx * lat;
      if (dansPlateau(x, z, 0.6) || bordRoute(x, z) < 0.5 || decor.panneaux.some((q) => Math.hypot(q.x - x, q.z - z) < 5) || decor.lampadaires.some((q) => Math.hypot(q.x - x, q.z - z) < 1.5) || !enVue(route, c, p.s, { type: "A13a", x, z, y: hauteurSol(x, z, undefined, p.y + 0.5), cap: Math.atan2(p.tx, -p.tz) + (c > 0 ? 0 : Math.PI) })) continue;
      decor.panneaux.push({ x, y: hauteurSol(x, z, undefined, p.y + 0.5), z, cap: Math.atan2(p.tx, -p.tz) + (c > 0 ? 0 : Math.PI), type: "A13a", route: route.id });
      break;
    }
  }

  if (reel && !estKart) decor.glissieres = reel.trace.abords ? railsPoses(reel.trace.abords.rails, reel.circuit, (x, z) => hauteurSol(x, z)) : railsCircuit(reel.circuit, donnees.routes, (x, z) => hauteurSol(x, z), bordRoute, reel.trace.acces);

  // ===== Signalisation de direction, balises de divergent et zébras =====
  if (donnees.noeuds.length) {
    const court = (nom: string) => nom.replace(/\s*\(.*\)\s*/g, "").trim();
    const km = (m: number) => (m < 950 ? `${Math.max(100, Math.round(m / 100) * 100)} m` : `${(m / 1000).toFixed(m < 9500 ? 1 : 0).replace(".", ",")} km`);
    const centre = reel?.centre ?? explo?.centre ?? donnees.noeuds[4], ville = reel?.centre.nom ?? explo?.centre.nom ?? "Port-Azur";
    // Bras à prendre, à chaque carrefour, pour rejoindre la ville : plus court chemin depuis elle
    const bras = donnees.noeuds.map(() => [] as { r: TronconRoute; depart: boolean; vers: number; l: number }[]);
    for (const r of donnees.routes) {
      const a = r.noeudDepart ?? -1, b = r.noeudArrivee ?? -1, l = r.points[r.points.length - 1].s; if (!bras[a] || !bras[b] || (r.aire && r.bretelle)) continue; // une aire ne mène nulle part
      bras[a].push({ r, depart: true, vers: b, l }); bras[b].push({ r, depart: false, vers: a, l });
    }
    const versVille = new Map<number, string>(), loin = donnees.noeuds.map(() => Infinity);
    {
      let c0 = 0; for (const q of donnees.noeuds) if (Math.hypot(q.x - centre.x, q.z - centre.z) < Math.hypot(donnees.noeuds[c0].x - centre.x, donnees.noeuds[c0].z - centre.z)) c0 = q.id;
      loin[c0] = 0;
      for (let file = [c0]; file.length;) { const suite: number[] = []; for (const u of file) for (const b of bras[u]) if (loin[u] + b.l < loin[b.vers] - 0.01) { loin[b.vers] = loin[u] + b.l; versVille.set(b.vers, b.r.id); suite.push(b.vers); } file = suite; }
    }
    const nomCourt = (nom: string) => court(nom).replace(/^.* — /, "").replace(/^Giratoire (de |des |du )?(l'|la |le )?/, "").replace(/^Avenue\b/, "Av.").replace(/^Boulevard\b/, "Bd").replace(/^Rue (de la |de l'|des |du |de )?/, "");
    /** Destination d'un bras : l'agglomération où il mène, sinon le prochain lieu qui porte un vrai nom, en allant tout droit ; l'autoroute pour une bretelle. */
    const destination = (nd: NoeudMonde, premier: (typeof bras)[number][number]): string => {
      let b = premier, de = nd.id;
      for (let k = 0; k < 24; k++) {
        if (b.r.bretelle || b.r.terrePlein) return `Autoroute ${/\b[Aa](\d)/.exec(b.r.bretelle ? b.r.nom : b.r.id)?.[0].toUpperCase() ?? "A1"}`;
        // La ville elle-même n'est donnée qu'au bras le plus court (`versVille`) : ses autres rues se nomment par le quartier
        if (b.r.agglo && b.r.agglo !== ville) return b.r.agglo;
        const but = donnees.noeuds[b.vers];
        if (!nomTechnique(but.nom) && (bras[b.vers].length !== 2 || /^[^:]+$/.test(but.nom) && !but.voie)) return nomCourt(but.nom);
        const suite = bras[b.vers].filter((q) => q.r !== b.r && !(q.r.sensUnique && !q.depart));
        if (!suite.length || b.vers === nd.id) break;
        const ux = but.x - donnees.noeuds[de].x, uz = but.z - donnees.noeuds[de].z, droit = (q: (typeof suite)[number]) => { const v = donnees.noeuds[q.vers]; return ((v.x - but.x) * ux + (v.z - but.z) * uz) / (Math.hypot(v.x - but.x, v.z - but.z) || 1); };
        de = b.vers; b = suite.reduce((m, q) => (droit(q) > droit(m) ? q : m));
      }
      return ville;
    };
    /** Schéma du carrefour vu de qui arrive par `r` ; null s'il n'y a rien à choisir. */
    const schemaDe = (nd: NoeudMonde, r: TronconRoute): SchemaCarrefour | null => {
      const tous = bras[nd.id] ?? [], cap = (b: (typeof tous)[number]) => {
        const pts = b.r.points, pas = b.l / (pts.length - 1), k = Math.min(pts.length - 1, Math.ceil(((nd.rayon ?? 8) + 25) / pas)), p = pts[b.depart ? k : pts.length - 1 - k];
        return Math.atan2(p.x - nd.x, -(p.z - nd.z));
      };
      const ici = tous.find((b) => b.r === r); if (!ici) return null;
      const arrivee = cap(ici) + Math.PI, out: SchemaCarrefour["bras"] = [];
      for (const b of tous) {
        if (b === ici || (b.r.sensUnique && !b.depart)) continue;
        const e = cap(b) - arrivee;
        // La ville ne s'indique que par un bras : les autres qui y ramènent aussi sont pour « Autres directions »
        if (b.r.pays) { const q = brasPays(nd, b.r, donnees.directions, tous.length > 3); if (q) out.push({ angle: Math.atan2(Math.sin(e), Math.cos(e)), ...q }); continue; }
        const vers = versVille.get(nd.id) === b.r.id, but = vers ? ville : destination(nd, b);
        out.push({ angle: Math.atan2(Math.sin(e), Math.cos(e)), nom: !vers && but === ville && versVille.has(nd.id) ? "Autres directions" : but });
      }
      return out.length >= (nd.giratoire ? 1 : 2) && out.length <= 5 ? { giratoire: Boolean(nd.giratoire), bras: out.sort((a, b) => a.angle - b.angle) } : null;
    };
    const entrees = new Map<string, number[]>([[ville, [(centre as NoeudMonde).id]]]);
    for (const r of donnees.routes) if (r.agglo && r.agglo !== ville) entrees.set(r.agglo, [...(entrees.get(r.agglo) ?? []), r.noeudDepart!, r.noeudArrivee!]);
    const depuis = distancesRoutieres(donnees.routes.filter((r) => !r.aire || !r.bretelle));
    /** Distance par la route d'un nœud à une agglomération (au centre pour la ville), m. */
    const parRoute = (n: number, nom: string): number => {
      const d = depuis(n), l = Math.min(...(entrees.get(nom) ?? []).map((q) => d.get(q) ?? Infinity));
      return Number.isFinite(l) ? l : Math.hypot(centre.x - donnees.noeuds[n].x, centre.z - donnees.noeuds[n].z);
    };
    /** Agglomérations les plus proches d'un échangeur par les petites routes : deux au plus, avec leur distance. */
    const destinations = (n: number, sauf: string[]): string[] => {
      const d = new Map([[n, 0]]), file = [n], vues: string[] = [];
      while (file.length && vues.length < 2) {
        file.sort((a, b) => d.get(b)! - d.get(a)!); const u = file.pop()!; if (d.get(u)! > 9000) break;
        const a = bras[u].map((b) => b.r.agglo).find((q) => q); if (a && !vues.includes(a)) vues.push(a);
        for (const b of bras[u]) { const t = d.get(u)! + b.l; if (!b.r.terrePlein && !b.r.bretelle && !sauf.includes(b.r.id) && t < (d.get(b.vers) ?? Infinity)) { d.set(b.vers, t); if (!file.includes(b.vers)) file.push(b.vers); } }
      }
      return vues.length ? vues : [ville];
    };
    // Une autoroute qui finit sur un giratoire l'annonce de loin : schéma des directions vers 480 m, puis triangle et distance à 300 m
    if (!reel) for (const f of donnees.routes) if (f.autoroute === false && f.terrePlein) for (const bout of [true, false]) {
      const nd = donnees.noeuds[(bout ? f.noeudArrivee : f.noeudDepart) ?? -1]; if (!nd?.giratoire) continue;
      const chaine = remonterAutoroute(donnees.routes, f, bout, 700), schema = schemaDe(nd, f);
      const planter = (type: "AB25" | "D", places: readonly number[], retrait: number) => {
        for (const e of places) {
          const a = e + (nd.rayon ?? 0), q = chaine.find((o) => a >= o.a && a < o.a + o.L); if (!q || (type === "D" && q.r.niveau !== 0)) continue;
          const r = q.r, c = q.fin ? 1 : -1, s = q.fin ? q.L - (a - q.a) : a - q.a, i = borne(Math.round((s / q.L) * (r.points.length - 1)), 0, r.points.length - 1), p = r.points[i], sur = (c > 0 ? r.surLargeurD : r.surLargeurG)?.[i] ?? 0;
          const lat = (r.largeur / 2 + sur + (r.niveau > 0 ? 0.3 : retrait)) * c, x = p.x - p.tz * lat, z = p.z + p.tx * lat, cap = Math.atan2(p.tx, -p.tz) + (c > 0 ? 0 : Math.PI);
          if (sur > 8 || dansPlateau(x, z, 1) || (r.niveau === 0 && bordRoute(x, z) < (type === "D" ? 2.2 : 0.9)) || decor.panneaux.some((o) => Math.hypot(o.x - x, o.z - z) < 24)) continue;
          const neuf = { x, z, y: r.niveau > 0 ? p.y : hauteurSol(x, z, undefined, p.y + 0.5), cap, route: r.id, type, ...(type === "D" ? { fond: "bleu" as const, schema: schema!, lignes: [`${nomCourt(nd.nom)}  ${km(a)}`] } : { valeur: 300 }) };
          if (dansArbre(x, z, cap, gabaritPanneau(neuf).l) || !enVue(r, c, p.s, neuf)) continue;
          if (decor.panneaux.some((o) => o.route === r.id && Math.hypot(o.x - x, o.z - z) < 45 && Math.cos(o.cap - cap) > 0.8 && !enVue(r, c, r.points.reduce((m, k) => (Math.hypot(k.x - o.x, k.z - o.z) < Math.hypot(m.x - o.x, m.z - o.z) ? k : m)).s, o, [neuf]))) continue;
          decor.panneaux.push(neuf); return;
        }
      };
      planter("AB25", [300, 310, 290, 320, 280, 330, 270, 340], 1.6);
      if (schema) planter("D", [480, 500, 460, 520, 440, 420, 540, 400, 380, 560, 360], 4.4);
    }
    for (const r of donnees.routes) {
      yield; if (r.voisine || r.niveau !== 0 || r.surface !== "bitume" || estRueUrbaine(r.id) || r.id.startsWith("circuit-") || r.sensUnique) continue;
      const n = r.points.length, total = r.points[n - 1].s, pasR = total / (n - 1), demi = r.largeur / 2;
      const mini = r.pays ? 170 : 320; if (total < mini && !r.terrePlein) continue;
      const fond = r.pays ? (r.importance === 1 && (r.terrePlein || r.libre) ? ("bleu" as const) : ("jaune" as const)) : r.voies >= 4 ? ("bleu" as const) : r.importance <= 2 ? ("vert" as const) : ("blanc" as const);
      for (const versFin of [true, false]) {
        const nd = donnees.noeuds[(versFin ? r.noeudArrivee : r.noeudDepart) ?? -1];
        if (!nd || nd.voie === "insertion" || nd.voie === "passage" || (total < mini && nd.voie !== "divergence")) continue;
        // Section coupée par un changement de limite : aucun autre panneau à ménager à l'autre bout
        const amont = donnees.noeuds[(versFin ? r.noeudDepart : r.noeudArrivee) ?? -1]?.voie === "passage" ? total - 25 : total * 0.62;
        // Un divergent ne concerne que le sens qui arrive par le tronçon amont (celui qui n'est pas une bretelle)
        const schema = nd.voie ? null : schemaDe(nd, r), c = versFin ? 1 : -1, sur = c > 0 ? r.surLargeurD : r.surLargeurG;
        if (total < 520 && !schema && nd.voie !== "divergence") continue;
        // Grand panneau à 170 m du carrefour ; un peu plus loin ou plus près si un accès, une route ou un autre panneau gêne
        type Emplacement = { x: number; z: number; p: PointRoute; sAvant: number };
        let place = null as Emplacement | null, cachee = null as Emplacement | null;
        for (const e of nd.voie ? [0, 30, -30, 60, -60, -90, -120, 90, 120, 160, 200, -140, -160, -180] : [0, 15, -15, 30, -30, 45, -45, 60, -60, -75, 75, -90, 90]) {
          const sAvant = (nd.rayon ?? 0) + (nd.voie ? 230 : Math.min(170, total * 0.42)) + e; if (sAvant > amont) continue;
          const i = borne(Math.round((versFin ? total - sAvant : sAvant) / pasR), 0, n - 1), p = r.points[i], lat = (demi + (sur ? sur[i] : 0) + 4.4) * c, x = p.x - p.tz * lat, z = p.z + p.tx * lat;
          if (sur && sur[i] > 14) continue; // derrière une concession, personne ne le lirait
          if (dansPlateau(x, z, 2) || bordRoute(x, z) < 2.2 || (!nd.voie && (devantEntree(x, z) || decor.panneaux.some((q) => Math.hypot(q.x - x, q.z - z) < 9)))) continue;
          const neuf = { type: "D" as const, fond, ...(schema ? { schema } : {}), x, z, y: hauteurSol(x, z, undefined, p.y + 0.5), cap: Math.atan2(p.tx, -p.tz) + (versFin ? 0 : Math.PI) };
          // Ni caché, ni cachant : les panneaux déjà posés sur cette route dans le même sens restent visibles
          const gene = decor.panneaux.some((o) => o.route === r.id && Math.hypot(o.x - x, o.z - z) < 40 && Math.cos(o.cap - neuf.cap) > 0.8 && !enVue(r, c, r.points.reduce((m, q) => (Math.hypot(q.x - o.x, q.z - o.z) < Math.hypot(m.x - o.x, m.z - o.z) ? q : m)).s, o, [neuf]));
          if (!gene && enVue(r, c, p.s, neuf)) { place = { x, z, p, sAvant }; break; }
          cachee ??= { x, z, p, sAvant };
        }
        place ??= cachee;
        if (!place) continue;
        const { x, z, p, sAvant } = place;
        let lignes: string[];
        if (nd.voie === "divergence") {
          const sortie = donnees.routes.find((q) => q.sensUnique && q.noeudDepart === nd.id);
          const cible = sortie ? donnees.noeuds[sortie.noeudArrivee ?? -1] : undefined, numero = donnees.echangeurs?.find((e) => e.noeud === cible?.id)?.numero;
          if (!sortie || !cible) continue;
          // Le sens concerné est celui pour lequel la bretelle part vers l'avant
          const pS = sortie.points[Math.min(sortie.points.length - 1, 6)];
          if ((pS.x - nd.x) * p.tx * c + (pS.z - nd.z) * p.tz * c < 0) continue;
          const jusqua = (a: string) => `${a}  ` + km(sAvant + parRoute(nd.id, a));
          if (r.pays) { const q = brasPays(nd, sortie, donnees.directions, false), c = brasPays(cible, sortie, donnees.directions, false) ?? q; lignes = ["Ausfahrt", ...(q ?? c)?.lignes ?? []].slice(0, 4); if (lignes.length < 2) continue; }
          else if (sortie.aire) lignes = [cible.nom.split(" : ")[0], `Station-service  ${km(sAvant)}`];
          else if (numero) lignes = [`SORTIE ${numero}`, nomCourt(cible.nom).slice(0, 26), ...destinations(cible.id, [r.id]).map(jusqua)];
          else lignes = ["SORTIE", court(cible.nom).replace(/^Giratoire de l'/, ""), jusqua(ville)];
        } else {
          if (r.pays && !schema) continue;
          // Seul un lieu qui a un nom s'annonce ; les raccords du tracé n'en ont pas
          lignes = r.pays || nomTechnique(nd.nom) || nd.nom.includes(" / ") ? [] : [nomCourt(nd.nom) + "  " + km(sAvant)];
          if (nd.id > 8 && !r.pays) lignes.push(`${ville}  ` + km(sAvant + parRoute(nd.id, ville)));
          if (!lignes.length && !schema) continue;
        }
        decor.panneaux.push({ x, y: hauteurSol(x, z), z, cap: Math.atan2(p.tx, -p.tz) + (versFin ? 0 : Math.PI), type: "D", route: r.id, lignes, fond, ...(r.pays && { pays: r.pays }), ...(schema ? { schema } : {}) });
      }
    }
    // Bretelles : zébra dans le nez entre la section courante et la bretelle, balise J5 à la pointe
    for (const r of donnees.routes) {
      if (!r.sensUnique || reel || (explo && (!r.bretelle || r.voisine))) continue; yield;
      for (const auDepart of [true, false]) {
        const nd = donnees.noeuds[(auDepart ? r.noeudDepart : r.noeudArrivee) ?? -1];
        if (!nd?.voie || (r.aire && nd.voie === "passage")) continue;
        const pts = auDepart ? r.points : [...r.points].reverse();
        let pose = false;
        for (let i = 2; i < pts.length && i < 40; i++) {
          const p = pts[i];
          let meilleur: Hit | null = null;
          for (const h of projeterTout(p.x, p.z).tous.values()) if (h.route.voies >= 4 && h.route.niveau === 0 && (!meilleur || h.dist < meilleur.dist)) meilleur = h;
          if (!meilleur) break;
          const cote = meilleur.d >= 0 ? 1 : -1, bordA1 = cote > 0 ? meilleur.demiD : meilleur.demiG;
          const vide = Math.abs(meilleur.d) - bordA1 - r.largeur / 2;
          // Zébra du musoir : seulement là où l'enrobé est continu, de la rive de l'autoroute à celle de la bretelle
          const auto = meilleur.route.autoroute, rive = auto ? RIVE_AUTOROUTE : bordA1 - 0.15, nez = Math.abs(meilleur.d) - rive - (r.largeur / 2 - 0.2);
          if (nez > (auto ? 0.7 : 0.4) && vide < (auto ? 0.3 : 2)) {
            const y = surfaceDe(meilleur) + 0.035, vx = (cote * meilleur.tz), vz = (-cote * meilleur.tx), av = (p.tx * meilleur.tx + p.tz * meilleur.tz) >= 0 ? 1 : -1;
            const vers = auDepart === (r.bretelle === "sortie") ? av : -av;
            for (const t of [0, 2.75]) {
              const o = Math.abs(meilleur.d) - rive - 0.2, q = r.largeur / 2 + 0.05, X = (l: number, m: number) => [p.x + vx * l + meilleur!.tx * m * vers, p.z + vz * l + meilleur!.tz * m * vers] as const, inc = (o - q) * 0.9;
              const [ax, az] = X(o, t), [bx, bz] = X(q, t + inc), [cx, cz] = X(q, t + inc + 0.6), [dx, dz] = X(o, t + 0.6);
              decor.zebras.push([ax, y, az, bx, y, bz, cx, y, cz, dx, y, dz]);
            }
          }
          if (vide < 0.25) continue;
          if (vide > 5.5) {
            if (!pose) { pose = true; const dn = r.largeur / 2 + vide / 2, jx = p.x + (meilleur.d >= 0 ? meilleur.tz : -meilleur.tz) * dn, jz = p.z - (meilleur.d >= 0 ? meilleur.tx : -meilleur.tx) * dn; decor.panneaux.push({ x: jx, y: hauteurSol(jx, jz), z: jz, cap: Math.atan2(meilleur.tx, -meilleur.tz) + (auDepart === (cote > 0) ? 0 : Math.PI), type: "J5", route: r.id }); }
            break;
          }
        }
      }
    }
  }

  // Lieu réel : une glissière ne traverse jamais une chaussée voisine à la même hauteur.
  if (explo) decor.rails = decor.rails.filter((g) => ![0, 0.5, 1].some((t) => { const x = melange(g.x1, g.x2, t), z = melange(g.z1, g.z2, t); for (const h of projeterTout(x, z).tous.values()) if (h.distBord < -0.3 && Math.abs(surfaceDe(h) - g.y1) < 1.4 && h.dist * h.dist - h.d * h.d < 0.25) return true; return false; }));
  // Un panneau tombé sur une glissière passe derrière elle ; la borne qui gêne un mât s'efface
  const mats = (p: (typeof decor.panneaux)[number]) => (p.type === "D" ? [-ecartMats(p.fond), ecartMats(p.fond)] : [0]).map((k) => ({ x: p.x + Math.cos(p.cap) * k, z: p.z + Math.sin(p.cap) * k }));
  const casesRails = new Map<string, SegmentRail[]>(), caseR = (x: number, z: number) => `${Math.floor(x / 40)},${Math.floor(z / 40)}`;
  for (const g of decor.rails) { const k = caseR(g.x1, g.z1), l = casesRails.get(k); if (l) l.push(g); else casesRails.set(k, [g]); }
  const dansRail = (x: number, z: number) => [-40, 0, 40].some((a) => [-40, 0, 40].some((b) => casesRails.get(caseR(x + a, z + b))?.some((g) => { const ux = g.x2 - g.x1, uz = g.z2 - g.z1, t = borne(((x - g.x1) * ux + (z - g.z1) * uz) / (ux * ux + uz * uz || 1), 0, 1); return Math.hypot(x - g.x1 - ux * t, z - g.z1 - uz * t) < 0.3; }) ?? false));
  if (!reel) for (const p of decor.panneaux) for (let k = 0; k < 2 && mats(p).some((m) => dansRail(m.x, m.z)); k++) {
    // Vers la droite de qui le lit, c'est-à-dire loin de la chaussée
    p.x += Math.cos(p.cap) * 0.6; p.z += Math.sin(p.cap) * 0.6; p.y = hauteurSol(p.x, p.z, undefined, p.y + 0.5);
  }
  // Panneau d'une route en tunnel : au mur, à la hauteur de la chaussée, jamais planté dans l'herbe au-dessus. Trop grand ou sous un plafond trop bas, il n'existe pas.
  if (tunnels) decor.panneaux = decor.panneaux.filter((p) => {
    const r = tunnels.routes.find((q) => q.id === p.route); if (!r) return true; const t = tunnels.en(p.x, p.z, 4); if (p.type === "D" || !t || t.r !== r || t.haut < 3.4) return false;
    const a = r.points[t.i], d = (r.largeur / 2 + 0.5) * Math.sign(t.lat) - t.lat; p.x -= a.tz * d; p.z += a.tx * d; p.y = t.y; return true;
  });
  const casesMats = new Map<number, { x: number; z: number }[]>(), caseM = (i: number, j: number) => i * 65536 + j;
  for (const p of decor.panneaux) for (const m of mats(p)) { const k = caseM(Math.floor(m.x), Math.floor(m.z)), l = casesMats.get(k); if (l) l.push(m); else casesMats.set(k, [m]); }
  decor.bornes = decor.bornes.filter((b) => { const x = Math.floor(b.x), z = Math.floor(b.z); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (casesMats.get(caseM(x + i, z + j))?.some((m) => Math.hypot(m.x - b.x, m.z - b.z) < 0.6)) return false; return true; });

  // ===== Obstacles fixes =====
  const obstacles: Obstacle[] = [];
  for (const r of donnees.routes) {
    if (r.niveau <= 0 || r.voisine) continue;
    const demi = r.largeur / 2;
    for (let i = 0; i < r.points.length - 1; i += 2) {
      const a = r.points[i], b = r.points[Math.min(r.points.length - 1, i + 2)];
      if (r.parapet && (a.s < r.parapet.s0 || b.s > r.parapet.s1)) continue;
      for (const c of [-1, 1]) {
        if (r.parapetOuvert?.has(i * 2 + (c > 0 ? 1 : 0))) continue;
        obstacles.push({
          forme: "segment",
          x1: a.x - a.tz * (demi + 0.65) * c, z1: a.z + a.tx * (demi + 0.65) * c,
          x2: b.x - b.tz * (demi + 0.65) * c, z2: b.z + b.tx * (demi + 0.65) * c,
          r: 0.26, nom: "le parapet du viaduc", yMin: Math.min(a.y, b.y) - 1.2,
        });
      }
    }
  }
  // Mobilier cassable : il cède sous le choc (énergie en J, masse en kg, hauteur en m) et DecorProcedural sait l'abattre
  decor.bornes.forEach((b, i) => obstacles.push({ x: b.x, z: b.z, pose: b.y, r: 0.09, nom: "une borne", casse: { energie: 400, masse: 3, hauteur: 1.0 }, mobilier: { famille: "borne", i } }));
  decor.lampadaires.forEach((l, i) => obstacles.push({ x: l.x, z: l.z, pose: l.y, r: 0.14, nom: "un lampadaire", casse: { energie: 14000, masse: 120, hauteur: 6.2 }, mobilier: { famille: "lampadaire", i } }));
  decor.panneaux.forEach((p, i) => {
    if (p.type === "J5") { obstacles.push({ x: p.x, z: p.z, pose: p.y, r: 0.3, nom: "une balise", casse: { energie: 1000, masse: 10, hauteur: 1.45 }, mobilier: { famille: "panneau", i } }); return; }
    if (p.type !== "D") { obstacles.push({ x: p.x, z: p.z, pose: p.y, r: 0.07, nom: "un panneau", casse: { energie: 6000, masse: 25, hauteur: 2.6 }, mobilier: { famille: "panneau", i } }); return; }
    // Panneau de direction : deux mâts écartés de 1,5 m de part et d'autre du centre ; l'ensemble tombe d'un bloc
    const cx = Math.cos(p.cap) * ecartMats(p.fond), cz = Math.sin(p.cap) * ecartMats(p.fond);
    for (const k of [1, -1]) obstacles.push({ x: p.x + cx * k, z: p.z + cz * k, pose: p.y, r: 0.09, nom: "un panneau", casse: { energie: 12000, masse: 60, hauteur: 4.2 }, mobilier: { famille: "panneau", i } });
  });
  for (const f of decor.feux) obstacles.push({ x: f.x, z: f.z, r: 0.1, nom: "un feu tricolore" });
  for (const g of decor.separateurs) obstacles.push({ forme: "segment", x1: g.x1, z1: g.z1, x2: g.x2, z2: g.z2, r: 0.32, nom: "le séparateur central", pose: Math.min(g.y1, g.y2), haut: Math.max(g.y1, g.y2) });
  for (const p of decor.piliers) obstacles.push({ x: p.x, z: p.z, r: 0.75, nom: "un pilier de la galerie" });
  for (const p of decor.piles) obstacles.push({ x: p.x, z: p.z, r: 1.4, nom: "une pile du viaduc", yMax: p.yHaut });
  for (const s of [...decor.rails, ...decor.glissieres]) {
    obstacles.push({ forme: "segment", x1: s.x1, z1: s.z1, x2: s.x2, z2: s.z2, r: 0.22, nom: "le rail de sécurité", pose: s.y1 });
    if (s.chevron) obstacles.push({ x: (s.x1 + s.x2) / 2 - s.tz * s.cote * 0.7, z: (s.z1 + s.z2) / 2 + s.tx * s.cote * 0.7, r: 0.09, nom: "un panneau" });
  }
  if (karting) obstacles.push(...karting.obstacles);
  if (tunnels) obstacles.push(...tunnels.obstacles());
  // Barrière basse des voies d'accès : visible (`renduCircuit.ts`), en retrait des glissières.
  for (const l of reel?.trace.acces ?? []) { const q = portailAcces(reel!.circuit, l), e = DEMI_ACCES + JEU_ACCES; obstacles.push({ forme: "segment", x1: q.x - q.tz * e, z1: q.z + q.tx * e, x2: q.x + q.tz * e, z2: q.z - q.tx * e, r: 0.15, nom: "la barrière" }); }
  for (const rl of donnees.relais) {
    // Palette, caisses et mât du point relais (modeleRelais : à droite de la zone de chargement)
    const sin = Math.sin(rl.cap), cos = Math.cos(rl.cap);
    obstacles.push({ forme: "boite", x: rl.x + sin * 0.3 + cos * 3.3, z: rl.z - cos * 0.3 + sin * 3.3, cap: rl.cap, dl: 0.95, dL: 1.7, nom: "les caisses du relais" });
  }
  for (const l of donnees.lieux) obstacles.push(...obstaclesLieu(l));
  for (const b of donnees.batiments) {
    obstacles.push({
      forme: "boite", x: b.x, z: b.z, cap: b.cap,
      dl: b.largeur / 2, dL: b.profondeur / 2,
      nom: b.style === "phare" ? "le phare" : b.style === "refuge" ? "le refuge" : b.style === "immeuble" ? "un immeuble" : "un bâtiment",
    });
  }
  // Péage : on passe entre les îlots ; les bras, eux, se lèvent toujours et n'arrêtent personne.
  for (const g of donnees.peages ?? []) { for (const q of g.ilots) obstacles.push({ forme: "boite", x: q.x, z: q.z, cap: q.cap, dl: DEMI_ILOT - 0.1, dL: longIlot(g) / 2 + 0.4, nom: "un îlot du péage" }); for (const q of g.panneaux) for (const k of [-0.55, 0.55]) obstacles.push({ x: q.x + Math.cos(q.cap) * k, z: q.z + Math.sin(q.cap) * k, r: 0.08, nom: "un panneau" }); }
  if (aire) obstacles.push(...aire.obstacles);
  for (const a of donnees.aires ?? []) {
    for (const g of a.garees) obstacles.push({ forme: "boite", x: g.x, z: g.z, cap: g.cap, dl: g.l / 2, dL: g.L / 2, nom: "une voiture garée" });
    // Lignes des places : un trait entre deux, un à chaque bout
    const n = a.places.length; for (let i = 0; i <= n; i++) {
      const p = a.places[Math.min(i, n - 1)], q = a.places[i < n - 1 ? i + 1 : n - 2], e = i < n ? (i < n - 1 ? -0.5 : 0.5) : -0.5, mx = p.x + (q.x - p.x) * e, mz = p.z + (q.z - p.z) * e, s = Math.sin(p.cap), c = Math.cos(p.cap);
      const coin = (lo: number, la: number) => { const x = mx + s * lo + c * la, z = mz - c * lo + s * la; return [x, hauteurSol(x, z) + 0.035, z]; };
      decor.zebras.push([...coin(-2.5, -0.06), ...coin(-2.5, 0.06), ...coin(2.5, 0.06), ...coin(2.5, -0.06)]);
    }
  }
  for (const a of donnees.arbres ?? []) obstacles.push({ x: a.x, z: a.z, r: 0.2, nom: "un arbre" });
  for (const s of donnees.stations) obstacles.push(...obstaclesStation(s));
  for (const b of donnees.bornes ?? []) obstacles.push(...obstaclesBorne(b));
  for (const g of donnees.garages) obstacles.push(...obstaclesGarage(g));
  for (const c of donnees.concessions ?? []) obstacles.push(...obstaclesConcession(c));
  for (const p of donnees.parcs ?? []) obstacles.push(...obstaclesParc(p));

  // Sous un ouvrage, les obstacles du sol ne concernent pas les usagers du tablier
  let vus = 0; for (const o of obstacles) {
    if (o.yMin !== undefined || o.yMax !== undefined) continue;
    if (++vus % 60 === 0) yield;
    // Un mur ou une glissière passe sous le pont par un bout sans y avoir son milieu : on le suit sur toute sa longueur.
    const c = centreObstacle(o), nb = o.forme === "segment" ? Math.max(1, Math.ceil(Math.hypot(o.x2 - o.x1, o.z2 - o.z1) / 4)) : 0; let pont = projeterTout(c.x, c.z).pont;
    if (!pont && o.forme === "segment") for (let k = 0; k <= nb && !pont; k++) pont = projeterTout(o.x1 + ((o.x2 - o.x1) * k) / nb, o.z1 + ((o.z2 - o.z1) * k) / nb).pont;
    if (tunnels && !pont) { let t = tunnels.en(c.x, c.z, c.demi); if (!t && o.forme === "boite") { const m = Math.ceil(Math.max(o.dl, o.dL) / 4), [ux, uz] = o.dL > o.dl ? [Math.sin(o.cap), -Math.cos(o.cap)] : [Math.cos(o.cap), Math.sin(o.cap)], l = Math.max(o.dl, o.dL); for (let k = -m; k <= m; k++) { const q = tunnels.en(o.x + (ux * l * k) / m, o.z + (uz * l * k) / m, Math.min(o.dl, o.dL)); if (q && (!t || q.y > t.y)) t = q; } } const dedans = t && o.pose !== undefined && o.pose < t.y + 3 && !(o.forme === "boite" ? Math.abs(t.lat) < Math.min(o.dl, o.dL) + t.demi : o.forme === "segment" && Array.from({ length: nb + 1 }, (_, k) => tunnels.en(o.x1 + ((o.x2 - o.x1) * k) / nb, o.z1 + ((o.z2 - o.z1) * k) / nb, -0.5)).some((q) => { const p = q?.r.points[q.i]; return p && Math.abs((o.x2 - o.x1) * p.tx + (o.z2 - o.z1) * p.tz) < 0.8 * Math.hypot(o.x2 - o.x1, o.z2 - o.z1); })); if (t) { if (dedans) o.yMax = t.y + t.haut; else o.yMin = t.y + sommet(t.haut); } } // au-dessus d'un tunnel, ou dedans ; une maison ou un mur en travers est toujours au-dessus, même en contrebas
    if (!pont) continue;
    // Posé sur le tablier même (séparateur, borne, lampadaire, panneau) : il ne gêne que ceux qui passent dessus
    if (o.pose !== undefined && Math.max(o.pose, o.forme === "segment" ? o.haut ?? o.pose : o.pose) > surfaceDe(pont) - 1) o.yMin = o.pose - 1.2; else o.yMax = surfaceDe(pont) - 1.5;
  }

  const cellObs = 24;
  const grilleObs = new Map<string, Obstacle[]>();
  let tour = 0;
  for (const o of obstacles) {
    if (++tour % 200 === 0) yield;
    const { x, z, demi } = centreObstacle(o);
    const x0 = Math.floor((x - demi) / cellObs), x1 = Math.floor((x + demi) / cellObs);
    const z0 = Math.floor((z - demi) / cellObs), z1 = Math.floor((z + demi) / cellObs);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const k = `${cx},${cz}`;
      const l = grilleObs.get(k); if (l) l.push(o); else grilleObs.set(k, [o]);
    }
  }

  const estDansEau = (x: number, z: number): boolean => {
    const res = projeterTout(x, z);
    if (res.pont) return false;
    if (reel) return false;
    return hauteurSol(x, z, res) < -0.3;
  };

  const zoneEn = (x: number, z: number): string => {
    if (aire?.dedans(x, z)) return "Parking de l'Entrée";
    const res = projeterTout(x, z);
    if (res.best && res.best.distBord < 20) return res.best.route.zone;
    if (reel) return reel.zoneEn(x, z);
    if (explo) return explo.zoneEn(x, z);
    if (dansVille(x, z)) return "Port-Azur";
    const b = donnees.lireBiome(x, z);
    if (x * x + z * z > 5600 * 5600 && donnees.rayon > RAYON_MONDE) {
      if (b === "mer") return Math.hypot(x - 7800, z + 2150) < 560 ? "Lac Bleu" : "Large / Mer";
      const loin = donnees.nomTerre?.(x, z); if (loin) return loin;
      return z < -5000 ? "Massif du Nord" : x > 0 ? "Terres de l'Est" : "Île aux Mouettes";
    }
    const noms: Record<Biome, string> = {
      mer: "Large / Mer", cote: "Littoral", plaine: "Vallée", foret: "Forêt des Pins",
      canyon: "Canyon Ocre", montagne: "Massif Alpin", neige: "Sommets Enneigés",
    };
    return noms[b];
  };

  // ===== Végétation : semis déterministe par cellule de 48 m, partagé par le rendu et les collisions =====
  const grilleObjets = new Map<string, { x: number; z: number; r: number }[]>();
  const addObj = (x: number, z: number, r: number) => {
    const k = `${Math.floor(x / 80)},${Math.floor(z / 80)}`;
    const l = grilleObjets.get(k);
    if (l) l.push({ x, z, r }); else grilleObjets.set(k, [{ x, z, r }]);
  };
  for (const s of donnees.stations) addObj(s.x, s.z, 20);
  for (const b of donnees.bornes ?? []) addObj(b.places[b.places.length >> 1].x, b.places[b.places.length >> 1].z, 20);
  for (const g of donnees.garages) addObj(g.x, g.z, 22);
  for (const r of donnees.relais) addObj(r.x, r.z, 15);
  for (const l of donnees.lieux) addObj(l.x, l.z, 15);
  for (const b of donnees.batiments) addObj(b.x, b.z, Math.hypot(b.largeur, b.profondeur) / 2 + 8);
  const procheObjet = (x: number, z: number): boolean => {
    const cx = Math.floor(x / 80), cz = Math.floor(z / 80);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const l = grilleObjets.get(`${cx + dx},${cz + dz}`);
      if (!l) continue;
      for (const o of l) if (Math.hypot(x - o.x, z - o.z) < o.r) return true;
    }
    return false;
  };
  const hash2 = (x: number, z: number) => {
    const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };
  const PAS_VEG = 48, MAX_PLANTES = 6000;
  const cachePlantes = new Map<number, { p: PlanteMonde | null; o: Obstacle | null }>();
  const cellulePlante = (ix: number, iz: number): { p: PlanteMonde | null; o: Obstacle | null } => {
    const cle = (ix + 4096) * 8192 + (iz + 4096);
    const c = cachePlantes.get(cle);
    if (c) return c;
    const semer = (): PlanteMonde | null => {
      if (serre) return null; // arbres déjà posés un par un
      const bx = ix * PAS_VEG + 24, bz = iz * PAS_VEG + 24;
      const x = bx + (hash2(bx, bz) - 0.5) * PAS_VEG * 0.8;
      const z = bz + (hash2(bz + 17, bx - 13) - 0.5) * PAS_VEG * 0.8;
      if (dansVille(x, z, 18) || sableEn(donnees.lieux, x, z) > 0) return null;
      const yNat = donnees.hauteurNaturelle(x, z);
      if (yNat < 3.8) return null;
      if (bordRoute(x, z) < 10.5 || dansPlateau(x, z, 5) || procheObjet(x, z)) return null;
      for (const h of projeterTout(x, z).tous.values()) if (h.route.niveau > 0 && h.dist < h.route.largeur / 2 + 6) return null; // pas d'arbre à travers un pont
      const b = donnees.lireBiome(x, z, yNat);
      const h = hash2(x * 0.71, z * 0.71);
      let genre: PlanteMonde["genre"] | null = null;
      if (b === "foret") genre = h > 0.25 ? "pin" : "arbre";
      else if (b === "plaine") genre = h > 0.64 ? "arbre" : h > 0.46 ? "cypres" : null;
      else if (b === "canyon" || b === "montagne") genre = h > 0.58 ? "roc" : b === "montagne" && yNat < 310 && h < 0.28 ? "pin" : null;
      else if (b === "cote") genre = h > 0.6 ? "arbre" : h > 0.44 ? "pin" : null;
      else if (b === "neige") genre = h > 0.74 ? "roc" : null;
      if (!genre) return null;
      const e = 0.78 + h * 0.78;
      const r = genre === "roc" ? 2.0 * e : genre === "arbre" ? 0.3 * e : genre === "pin" ? 0.26 * e : 0.22 * e;
      return { genre, x, z, y: hauteurSol(x, z) - 0.25, e, rot: h * Math.PI * 2, r };
    };
    const p = semer();
    const ent = { p, o: p ? { x: p.x, z: p.z, r: p.r, nom: p.genre === "roc" ? "un rocher" : "un arbre" } as Obstacle : null };
    if (cachePlantes.size >= MAX_PLANTES) cachePlantes.clear();
    cachePlantes.set(cle, ent);
    return ent;
  };

  const around = (x: number, z: number): Obstacle[] => {
    const cx = Math.floor(x / cellObs), cz = Math.floor(z / cellObs);
    const vus = new Set<Obstacle>(), out: Obstacle[] = [];
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
      const l = grilleObs.get(`${i},${j}`);
      if (!l) continue;
      for (const o of l) {
        if (vus.has(o)) continue;
        vus.add(o);
        const { x: ox, z: oz, demi } = centreObstacle(o);
        if (Math.hypot(ox - x, oz - z) < demi + 6) out.push(o);
      }
    }
    if (aire) for (const o of aire.fermes()) { const c = centreObstacle(o); if (Math.hypot(c.x - x, c.z - z) < c.demi + 6) out.push(o); }
    // Plantes et rochers des cellules voisines (au plus 9 lectures de cache)
    const px = Math.floor(x / PAS_VEG), pz = Math.floor(z / PAS_VEG);
    for (let i = px - 1; i <= px + 1; i++) for (let j = pz - 1; j <= pz + 1; j++) {
      const o = cellulePlante(i, j).o;
      if (o && o.forme === undefined && Math.hypot(o.x - x, o.z - z) < o.r + 6) out.push(o);
    }
    return out;
  };

  /** Route au sol la plus proche, où qu'on soit sur l'île (recherche exhaustive seulement loin de tout tracé). */
  const routeLaPlusProche = (x: number, z: number): Hit | null => {
    const local = projeterTout(x, z).best;
    if (local) return local;
    let bx = 0, bz = 0, bd = Infinity;
    for (const r of donnees.routes) for (let i = 0; i < r.points.length; i += 3) {
      const p = r.points[i], d2 = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
      if (d2 < bd) { bd = d2; bx = p.x; bz = p.z; }
    }
    return bd < Infinity ? projeterTout(bx, bz).best : null;
  };

  return {
    id: donnees.id,
    nom: donnees.nom,
    rayon: donnees.rayon,
    altitudeBase: donnees.altitudeBase,
    longueurTotale: donnees.longueurTotale,
    estPiste: false,
    stations: donnees.stations,
    bornes: donnees.bornes,
    garages: donnees.garages, aires: donnees.aires,
    concessions: donnees.concessions ?? [],
    parcs: donnees.parcs ?? [],
    relais: donnees.relais,
    lieux: donnees.lieux,
    routes: donnees.routes,
    departs: donnees.departs,
    noeuds: donnees.noeuds,
    hauteurSol: (x, z, y) => hauteurSol(x, z, undefined, y),
    lireSol,
    ...(tunnels && { tunnelEn: (x: number, z: number, y: number, marge = 0) => { const t = tunnels.dedans(x, z, y, marge), p = t && t.r.points[t.i]; return p ? { y: t.y, haut: t.haut, lat: t.lat, demi: t.demi, tx: p.tx, tz: p.tz, cloison: Boolean(t.r.terrePlein) } : null; } }),
    depart: () => donnees.departs[0],
    surPlace: (x, z, y, cap) => {
      const libre = (q: { x: number; z: number; cap: number; y: number }) => !around(q.x, q.z).some((o) => testerObstacle({ x: q.x, z: q.z, cap: q.cap, vx: 0, vz: 0, w: 0, m: 1400, I: 2000, dl: 1.1, dL: 2.6 }, o, q.y + 0.5));
      if (aire?.dedans(x, z)) { const q = { x, z, cap, y: hauteurSol(x, z, undefined, y + 0.5) }; return libre(q) ? q : null; }
      const vers = (tx: number, tz: number) => Math.atan2(tx, -tz), face = (tx: number, tz: number) => (tx * Math.sin(cap) - tz * Math.cos(cap) >= 0 ? 1 : -1);
      // Giratoire : même angle, au milieu de l'anneau, dans le sens de rotation.
      for (const g of donnees.noeuds) {
        if (!g.giratoire || Math.abs(g.y - y) > 3) continue; const d = Math.hypot(x - g.x, z - g.z); if (d > g.giratoire.rExt + 1) continue;
        const R = borne(d, g.giratoire.rIlot + 2.2, g.giratoire.rExt - 2.2), t0 = d < 0.1 ? 0 : Math.atan2(z - g.z, x - g.x);
        for (let k = 0; k < 12; k++) { const t = t0 - (k * 5) / R, q = { x: g.x + Math.cos(t) * R, z: g.z + Math.sin(t) * R, cap: vers(Math.sin(t), -Math.cos(t)), y: g.y }; if (libre(q)) return q; }
      }
      const ici = projeterTout(x, z), p = (dansTube(ici.sous, y) ? ici.sous : tablierDe(ici, y) ?? (ici.pont ? ici.sol : null)) ?? routeLaPlusProche(x, z); if (!p) return null;
      const r = p.route, P = r.points, a = P[p.sIdx], b = P[p.sIdx + 1], dx = b.x - a.x, dz = b.z - a.z, t = borne(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), s0 = melange(a.s, b.s, t);
      if (Math.abs(p.d) > r.largeur / 2 + 30) return null;
      const sens = r.piste || r.sensUnique ? 1 : r.terrePlein ? (p.d >= 0 ? 1 : -1) : face(p.tx, p.tz), marge = Math.max(0, r.largeur / 2 - 1.7);
      // Bretelle : on garde son écart à l'axe. Circuit : au bord droit. Ailleurs, la voie de droite du sens où l'on roulait.
      const dec = r.piste || r.sensUnique ? borne(p.d, -marge, marge) : (r.voies >= 4 ? (r.terrePlein ? voieLente(r) : r.largeur * 0.365) : r.voies > 1 ? Math.min(2.4, r.largeur * 0.24) : 0) * sens, bord = r.piste ? marge : r.sensUnique || r.terrePlein || r.voies < 2 ? dec : Math.max(Math.abs(dec), r.largeur / 2 - 1.3) * sens; // serré à droite : la circulation passe à côté
      const L = P[P.length - 1].s;
      for (let k = 0; k < 13; k++) {
        const s = borne(s0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 5, 0, L); let i = Math.min(p.sIdx, P.length - 2); while (i > 0 && P[i].s > s) i--; while (i < P.length - 2 && P[i + 1].s < s) i++;
        const m = P[i], n = P[i + 1], u = borne((s - m.s) / (n.s - m.s || 1), 0, 1), tx = melange(m.tx, n.tx, u), tz = melange(m.tz, n.tz, u), q = { x: melange(m.x, n.x, u) - tz * bord, z: melange(m.z, n.z, u) + tx * bord, cap: vers(tx * sens, tz * sens), y: melange(m.y, n.y, u) };
        if (libre(q)) return q;
      }
      return null;
    },
    recaler: (x, z, yRef) => {
      if (aire?.dedans(x, z)) return aire.depart();
      const ici = projeterTout(x, z), p = (dansTube(ici.sous, yRef) ? ici.sous : tablierDe(ici, yRef) ?? (yRef !== undefined && ici.pont ? ici.sol : null)) ?? routeLaPlusProche(x, z);
      if (!p) return donnees.departs[0];
      const r = p.route, a = r.points[p.sIdx], b = r.points[p.sIdx + 1];
      // Point de l'axe le plus proche, puis voie de droite du sens de circulation du côté où l'on se trouvait
      const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
      const t = borne(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1);
      let ax = a.x + dx * t, az = a.z + dz * t;
      // Jamais au milieu d'un plateau de carrefour ou d'un giratoire : on recule sur le bras
      const total = r.points[r.points.length - 1].s, sIci = melange(a.s, b.s, t);
      const rA = (donnees.noeuds[r.noeudDepart ?? -1]?.rayon ?? 0) + 8, rB = (donnees.noeuds[r.noeudArrivee ?? -1]?.rayon ?? 0) + 8;
      const sCible = borne(sIci, Math.min(rA, total / 2), Math.max(total - rB, total / 2));
      let q = a;
      if (sCible !== sIci) {
        q = r.points.reduce((m, c) => (Math.abs(c.s - sCible) < Math.abs(m.s - sCible) ? c : m));
        ax = q.x; az = q.z;
      }
      const tx = sCible !== sIci ? q.tx : p.tx, tz = sCible !== sIci ? q.tz : p.tz;
      const dec = r.voies >= 4 ? (r.terrePlein ? voieLente(r) : r.largeur * 0.365) : r.voies > 1 ? Math.min(2.4, r.largeur * 0.24) : 0;
      const sens = p.d >= 0 || r.piste || r.sensUnique ? 1 : -1; // un circuit et une bretelle ne se prennent que dans un sens
      const pose = { x: ax - tz * dec * sens, z: az + tx * dec * sens, cap: sens > 0 ? Math.atan2(tx, -tz) : Math.atan2(-tx, tz), y: sCible !== sIci ? q.y : melange(a.y, b.y, t), separee: Boolean(r.terrePlein || r.sensUnique) && Math.abs(p.d) < r.largeur / 2 + 0.5 };
      const couvert = (px: number, pz: number) => { const h = projeterTout(px, pz).pont; return h !== null && h.route !== r; };
      if (r.niveau > 0 || ![0, 6, -6].some((e) => couvert(pose.x + tx * e, pose.z + tz * e))) return pose;
      // Sous un pont, la caméra et le joueur n'y voient rien : on se pose un peu plus loin, à découvert, sur la même chaussée.
      const libres = r.points.filter((c) => Math.abs(c.s - sCible) < 160 && c.s > Math.min(rA, total / 2) && c.s < Math.max(total - rB, total / 2)).sort((m, c) => Math.abs(m.s - sCible) - Math.abs(c.s - sCible));
      for (const c of libres) {
        const px = c.x - c.tz * dec * sens, pz = c.z + c.tx * dec * sens;
        if (![0, 9, -9].some((e) => couvert(px + c.tx * e, pz + c.tz * e))) return { ...pose, x: px, z: pz, y: c.y, cap: sens > 0 ? Math.atan2(c.tx, -c.tz) : Math.atan2(-c.tx, c.tz) };
      }
      return pose;
    },
    autour: around,
    zoneEn,
    estDansEau,
    circuit: reel ? { points: reel.circuit, ligne: reel.circuit.points[reel.trace.ligne].s, secteurs: reel.trace.secteurs.map((i) => reel.circuit.points[i].s), karting: reel.trace.karting && { grille: reel.trace.karting.grille.map((g) => placeGrille(reel.circuit, reel.trace.ligne, g)) } } : undefined,
    acces: reel?.trace.acces?.map((l) => portailAcces(reel.circuit, l)), touriste: aire, mention: (reel ?? explo)?.sources.join(" · "), horsZone: reel?.dehors, superficie: reel?.superficie,
    lireBiome: (x, z) => donnees.lireBiome(x, z),
    bordRoute,
    hauteurTerrainRendu, ...(explo && { mailleFine, couverture }), surPont: (x, z, y) => tablierDe(projeterTout(x, z), y) !== null, ...(!explo && { enRemblai }), surPlateauVille: (x, z) => dansVille(x, z), pelouseVille,
    grilleHorizon,
    plante: (ix, iz) => cellulePlante(ix, iz).p,
    decor,
    lampadaires: decor.lampadaires.map((l): { x: number; y: number; z: number; eteint?: boolean } => ({ x: l.x + l.tz * 1.1 * l.c, y: l.y + 6.06, z: l.z - l.tx * 1.1 * l.c })),
  };
}

/** Plages d'un tronçon qui portent une glissière, à gauche puis à droite : début et fin de chacune, en pas de deux points. */
export type PlagesRails = readonly [readonly number[], readonly number[]];
/** Plages rangées d'avance pour une île (`railsPoses.ts`) : les chercher demande des dizaines de milliers de lectures du relief. */
export interface RailsPoses { empreinte: string; plages: Readonly<Record<string, PlagesRails>> }
/** Tout ce dont les glissières dépendent : tracés, carrefours, accès et relief. S'il change, on les recalcule. */
export function empreinteRails(d: DonneesMonde): string {
  let h = 17; const n = (v: number) => { h = (Math.imul(h, 31) + Math.round(v * 10)) | 0; };
  for (const r of d.routes) { n(r.largeur); for (const p of r.points) { n(p.x); n(p.z); n(p.y); } for (const t of [r.surLargeurD, r.surLargeurG]) if (t) for (let i = 0; i < t.length; i++) n(t[i]); const m = r.points[r.points.length >> 1]; n(d.hauteurNaturelle(m.x + 20, m.z + 20)); }
  for (const r of d.routes) if (r.separation) { n(r.separation.i0); n(r.separation.i1); }
  for (const l of [d.noeuds, d.garages, d.concessions ?? [], d.stations, d.relais, d.lieux] as readonly (readonly { x: number; z: number }[])[]) for (const q of l) { n(q.x); n(q.z); }
  return `${d.routes.length}:${h >>> 0}`;
}
/**
 * Glissières de sécurité d'un tronçon : même liste pour la collision et pour le rendu.
 * Il y en a du côté du vide (dévers du terrain), en ligne droite comme en virage, et à l'extérieur des virages
 * serrés ; jamais contre un flanc qui monte. `barre` interdit un point (carrefour, autre route, accès).
 */
export function railsDeRoute(r: TronconRoute, sol: (x: number, z: number) => number, barre: (x: number, z: number, separe?: boolean) => boolean = () => false, rangees?: PlagesRails, noter?: (p: PlagesRails) => void): SegmentRail[] {
  const out: SegmentRail[] = [], trouvees: [number[], number[]] = [[], []];
  if (r.niveau !== 0 || r.surface !== "bitume" || estRueUrbaine(r.id)) return out;
  const PAS = 2, demi = r.largeur / 2, circuit = r.id.startsWith("circuit-"), pts = r.points;
  const dRail = circuit ? demi + 4.2 : demi + 2.1, seuil = circuit ? 0.0065 : 0.011;
  const nb = Math.floor((pts.length - 1) / PAS);
  for (const cote of [-1, 1]) {
    const sur = cote > 0 ? r.surLargeurD : r.surLargeurG;
    const en = (p: PointRoute, d: number): [number, number] => [p.x - p.tz * d * cote, p.z + p.tx * d * cote];
    const libre: boolean[] = [], voulu: boolean[] = [], rang = cote > 0 ? 1 : 0;
    /** Le long d'une aire d'autoroute, la glissière ne s'interrompt pas. */
    const sep = r.separation?.cote === cote ? r.separation : null, separe = (k: number) => sep !== null && k * PAS >= sep.i0 && (k + 1) * PAS <= sep.i1;
    if (!rangees) for (let k = 0; k < nb; k++) {
      const p = pts[k * PAS], q = pts[(k + 1) * PAS], m = pts[k * PAS + 1];
      libre.push(!(sur && (sur[k * PAS] > 0 || sur[k * PAS + 1] > 0 || sur[(k + 1) * PAS] > 0)) && ![p, m, q].some((c) => barre(...en(c, dRail), separe(k))));
      const exterieur = Math.abs(m.courbure) >= seuil && (m.courbure > 0 ? -1 : 1) === cote;
      if (!libre[k] || circuit) { voulu.push(libre[k] && exterieur); continue; }
      if (separe(k)) { voulu.push(true); continue; }
      // Les abords sont adoucis sur une vingtaine de mètres : le vide se lit plus loin. En côte, on protège plus tôt.
      const chute = (d: number) => m.y - sol(...en(m, dRail + d)), f = Math.abs(q.y - p.y) / Math.max(1, q.s - p.s) > 0.035 ? 0.6 : 1, c16 = chute(16);
      if (c16 > 1.5 * f) { voulu.push(true); continue; }
      const c25 = chute(25), flanc = c16 < -0.8 || c25 < -1.6;
      voulu.push(c25 > 2.6 * f || (exterieur && !flanc) || chute(40) > 4.4 * f);
    }
    // Continuité : les trous de moins de 45 m sont comblés, les bouts de moins de 22 m supprimés
    const plages = (v: boolean[], val: boolean) => {
      const l: [number, number][] = [];
      for (let k = 0; k < nb; k++) if (v[k] === val) { const d = k; while (k < nb && v[k] === val) k++; l.push([d, k]); }
      return l;
    };
    if (!rangees) for (const [a, b] of plages(voulu, false)) {
      if (a > 0 && b < nb && b - a <= 8 && libre.slice(a, b).every(Boolean)) voulu.fill(true, a, b);
    }
    if (!rangees) for (const [a, b] of plages(voulu, true)) if (b - a >= 4) trouvees[rang].push(a, b);
    const l = (rangees ?? trouvees)[rang];
    for (let i = 0; i < l.length; i += 2) {
      const a = l[i], b = l[i + 1];
      for (let k = a; k < b; k++) {
        // La glissière suit le virage comme la chaussée, pour l'œil et pour le choc ; un seul chevron par travée.
        const i0 = k * PAS, coupes = coupesLisses(pts, i0, i0 + PAS), n = coupes.length - 1, chevron = Math.abs(pts[i0].courbure) > 0.009 && (pts[i0].courbure > 0 ? -1 : 1) === cote && k % 4 === 0;
        for (let c = 0; c < n; c++) {
          const p = pointLisse(pts, coupes[c]), q = pointLisse(pts, coupes[c + 1]), [x1, z1] = en(p, dRail), [x2, z2] = en(q, dRail);
          out.push({
            x1, z1, y1: sol(x1, z1), x2, z2, y2: sol(x2, z2),
            n1: [p.tz * cote, -p.tx * cote], n2: [q.tz * cote, -q.tx * cote],
            deb: k === a && c === 0, fin: k === b - 1 && c === n - 1, tx: p.tx, tz: p.tz, cote, chevron: chevron && c === n >> 1,
          });
        }
      }
    }
  }
  noter?.(trouvees);
  return out;
}

/** Bande de peinture au sol : de s0 à s1 le long du tracé, centrée à `lat` mètres à droite de l'axe, large de `larg` ; `lat1` et `larg1` à l'autre bout si elle est oblique ou en pointe. */
export interface MarquageRoute { s0: number; s1: number; lat: number; larg: number; lat1?: number; larg1?: number }

/** Voie d'accès le long de l'autoroute : largeur de peinture à peinture, et biseau au-delà duquel elle n'est plus une voie. */
const VOIE_ACCES = 3.5;
/**
 * Voies de décélération et d'insertion d'un côté de l'autoroute (`c`), telles qu'elles sont peintes en France : séparation T2 large (5u, 3 m / 3,5 m)
 * à la place de la rive, continue au droit du musoir, rive continue qui suit le biseau, flèches de rabattement avant la fin de la voie
 * d'insertion et flèches de sortie dans la voie de décélération. Rend les plages où la rive ordinaire s'interrompt.
 */
function voiesAcces(r: TronconRoute, c: number, sMin: number, sMax: number, poser: (m: MarquageRoute) => void): [number, number][] {
  const sur = c > 0 ? r.surLargeurD : r.surLargeurG, P = r.points, n = P.length, u = 0.075, plages: [number, number][] = [];
  if (!sur || !r.terrePlein || (!r.autoroute && !r.voieAcces) || r.peage) return plages; const plein = r.voieAcces ?? SURLARGEUR;
  const f = (i: number) => (r.surLargeurStabilisee?.[i] ? 0 : Math.min(1, sur[i] / plein)), rampe = /-rampe-/.test(r.id) || Boolean(r.aire), rive = r.terrePlein.demi + 3.5 * voiesParSens(r);
  for (let i = 0; i < n; i++) {
    if (f(i) < 0.05) continue;
    let j = i; while (j + 1 < n && f(j + 1) >= 0.05) j++;
    let a = i, b = j; while (a < j && f(a) < 0.97) a++; while (b > a && f(b) < 0.97) b--;
    const pleinA = P[a].s, pleinB = P[b].s, bordA = i === 0, bordB = j === n - 1;
    if (pleinB - pleinA > 30) {
      // Un bout qui n'est ni un biseau ni la fin du tronçon est le musoir : la bretelle prend le relais, sa rive aussi.
      const biseauA = !bordA && !rampe, biseauB = !bordB && !rampe, de = Math.max(sMin, biseauA ? P[i].s : pleinA), fin = Math.min(sMax, biseauB ? P[j].s : pleinB);
      plages.push([Math.max(sMin, pleinA - (biseauA ? 25 : 0)), Math.min(sMax, pleinB + (biseauB ? 25 : 0))]);
      const [ta, tb] = plages[plages.length - 1], large = (k: number) => sur[k] > plein * 1.15; // une aire : la limite n'est plus une rive
      const contA = rampe && !bordA ? 22 : 0, contB = rampe && !bordB ? 22 : 0;
      if (contA) poser({ s0: ta, s1: ta + contA, lat: c * rive, larg: 5 * u });
      if (contB) poser({ s0: tb - contB, s1: tb, lat: c * rive, larg: 5 * u });
      for (let s = ta + contA + (contA ? 3.5 : 0); s + 3 <= tb - contB; s += 6.5) poser({ s0: s, s1: s + 3, lat: c * rive, larg: 5 * u });
      const lat = (k: number) => c * (rive + VOIE_ACCES * f(k));
      for (let k = i; k < j; k++) {
        if (large(k) || large(k + 1)) continue;
        const s0 = Math.max(de, P[k].s), s1 = Math.min(fin, P[k + 1].s); if (s1 - s0 < 0.3) continue;
        poser({ s0, s1, lat: lat(k), lat1: lat(k + 1), larg: 3 * u });
      }
      // Flèches, dans le sens de la marche : `m` = avancée depuis le début de la flèche
      const milieu = rive + VOIE_ACCES / 2, trait = (o: number, m0: number, m1: number, l0: number, l1: number, e0: number, e1 = e0) => {
        if (Math.min(o + c * m0, o + c * m1) < sMin || Math.max(o + c * m0, o + c * m1) > sMax) return;
        poser(c > 0 ? { s0: o + m0, s1: o + m1, lat: l0, lat1: l1, larg: e0, larg1: e1 } : { s0: o - m1, s1: o - m0, lat: -l1, lat1: -l0, larg: e1, larg1: e0 });
      };
      const fleche = (o: number, vers: number) => { trait(o, 0, 3.4, milieu - vers * 0.7, milieu - vers * 0.7, 0.3); trait(o, 3.4, 6.6, milieu - vers * 0.7, milieu + vers * 0.5, 0.32); trait(o, 6.4, 9, milieu + vers * 0.44, milieu + vers * 1.1, 1.35, 0.02); };
      const libre = (s: number) => { const k = Math.round((s / P[n - 1].s) * (n - 1)); return k >= a && k <= b && !large(k); };
      if (c > 0 ? biseauB : biseauA) { const o = c > 0 ? pleinB : pleinA; for (const recul of [8, 34, 64]) if (libre(o - c * recul)) fleche(o - c * recul, -1); }
      if (c > 0 ? biseauA : biseauB) { const o = c > 0 ? pleinA : pleinB; for (const suite of [6, 44]) if (libre(o + c * (suite + 9))) fleche(o + c * suite, 1); }
    }
    i = j;
  }
  return plages;
}

/**
 * Marquage horizontal d'un tronçon selon les modulations françaises : axe T1 (3 m / 10 m), ligne d'avertissement T3
 * (3 m / 1,33 m) puis ligne continue avant un carrefour et en virage serré, rives T2 (3 m / 3,5 m), T4 (39 m / 13 m)
 * le long de la voie de droite des 2×2 voies, T'1 (1,5 m / 5 m) en ville. Largeur unitaire u : 7,5 cm sur 2×2 voies,
 * 6 cm sur les grands axes, 5 cm ailleurs ; axe = 2u, rive = 3u. Rien dans les plateaux de carrefour.
 */
export function marquagesDeRoute(r: TronconRoute, noeuds: readonly NoeudMonde[]): MarquageRoute[] {
  const l = marquagesCourants(r, noeuds); return r.peage ? marquagesPeage(r, l, noeuds) : l;
}
/** Esplanade d'un péage : les files de la route s'arrêtent à l'évasement, la rive suit le bord, et des lignes continues guident vers chaque couloir. */
function marquagesPeage(r: TronconRoute, base: readonly MarquageRoute[], noeuds: readonly NoeudMonde[]): MarquageRoute[] {
  const q = r.peage!, P = r.points, total = P[P.length - 1].s, G = q.gauche ?? q, a = q.s - q.plat - Math.max(q.avant, G.avant), b = q.s + q.plat + Math.max(q.apres, G.apres), tp = r.terrePlein?.demi ?? -1, out: MarquageRoute[] = [], demi = r.largeur / 2;
  for (const m of base) {
    if (m.s1 <= a || m.s0 >= b || (tp >= 0 && Math.abs(Math.abs(m.lat) - tp - 0.2) < 0.05)) { out.push(m); continue; }
    if (m.lat1 !== undefined) continue; if (a - m.s0 > 0.5) out.push({ ...m, s1: a }); if (m.s1 - b > 0.5) out.push({ ...m, s0: b });
  }
  const sMin = Math.max(a, (noeuds[r.noeudDepart ?? -1]?.rayon ?? 0) + 1.5), sMax = Math.min(b, total - (noeuds[r.noeudArrivee ?? -1]?.rayon ?? 0) - 1.5), pas = total / (P.length - 1);
  for (const c of [-1, 1]) { const sur = c > 0 ? r.surLargeurD : r.surLargeurG, lat = (s: number) => { const k = borne(s / pas, 0, P.length - 1.001), i = Math.floor(k); return c * (demi - 0.35 + (sur ? melange(sur[i], sur[i + 1], k - i) : 0)); }; for (let s = sMin; s < sMax - 0.5; s += 6) { const e = Math.min(sMax, s + 6); out.push({ s0: s, s1: e, lat: lat(s), lat1: lat(e), larg: 0.225 }); } }
  // Entre deux couloirs du même sens : tirets à l'approche, trait plein le long des îlots.
  const d = [...q.couloirs].sort((x, y) => x - y); for (let i = 1; i < d.length; i++) { const m = (d[i] + d[i - 1]) / 2; if (d[i] - d[i - 1] > 6 || (tp >= 0 && Math.abs(m) < tp + 1)) continue;
    const L = Math.min(q.plat + 25, q.plat + Math.min(q.avant, q.apres, G.avant, G.apres) * 0.25), trait = (x: number, y: number) => { const u = Math.max(sMin, x), v = Math.min(sMax, y); if (v - u > 0.5) out.push({ s0: u, s1: v, lat: m, larg: 0.15 }); };
    for (const k of [-1, 1]) { trait(...((k < 0 ? [q.s - 26, q.s - 11] : [q.s + 11, q.s + 26]) as [number, number])); for (let x = 29; x + 3 < L; x += 6.5) trait(q.s + (k < 0 ? -x - 3 : x), q.s + (k < 0 ? -x : x + 3)); } }
  return out;
}
function marquagesCourants(r: TronconRoute, noeuds: readonly NoeudMonde[]): MarquageRoute[] {
  const out: MarquageRoute[] = [];
  if (r.surface !== "bitume" || r.piste) return out;
  const n = r.points.length, total = r.points[n - 1].s, pasR = total / (n - 1), demi = r.largeur / 2;
  const sMin = (noeuds[r.noeudDepart ?? -1]?.rayon ?? 0) + 1.5, sMax = total - (noeuds[r.noeudArrivee ?? -1]?.rayon ?? 0) - 1.5;
  if (sMax - sMin < 12) return out;
  const tirets = (trait: number, vide: number, lat: number, larg: number, de = sMin, a = sMax) => {
    for (let s = de; s + trait <= a; s += trait + vide) out.push({ s0: s, s1: s + trait, lat, larg });
  };
  const ligne = (lat: number, larg: number, de = sMin, a = sMax) => { if (a - de > 0.5) out.push({ s0: de, s1: a, lat, larg }); };

  if (r.id.startsWith("circuit-")) {
    ligne(demi - 0.2, 0.15);
    ligne(-(demi - 0.2), 0.15);
    return out;
  }
  if (r.voies >= 4) {
    const u = 0.075;
    const tp = r.terrePlein;
    if (!tp) {
      ligne(0.25, 2 * u);
      ligne(-0.25, 2 * u);
      tirets(3, 10, demi / 2, 2 * u);
      tirets(3, 10, -demi / 2, 2 * u);
      tirets(39, 13, demi - 0.45, 3 * u);
      tirets(39, 13, -(demi - 0.45), 3 * u);
      return out;
    }
    // Chaussées séparées : rive gauche continue le long du terre-plein (discontinue au droit des coupures),
    // séparation des deux voies T1, rive droite T4
    const bornesS = [sMin, ...tp.coupures.flatMap((c) => [c.s0 - 1, c.s1 + 1]), sMax];
    for (const c of [-1, 1]) {
      for (let k = 0; k + 1 < bornesS.length; k += 2) ligne(c * (tp.demi + 0.2), 3 * u, bornesS[k], bornesS[k + 1]);
      for (const cp of tp.coupures) tirets(3, 3.5, c * (tp.demi + 0.2), 3 * u, cp.s0 - 1, cp.s1 + 1);
      for (let k = 1; k < voiesParSens(r); k++) tirets(3, 10, c * (tp.demi + 3.5 * k), 2 * u);
      // La rive s'efface devant la séparation d'une voie d'accès
      let de = sMin; const rive = c * Math.min(demi - 0.15, tp.demi + 3.5 * voiesParSens(r));
      for (const [a, b] of voiesAcces(r, c, sMin, sMax, (m) => out.push(m)).sort((x, y) => x[0] - y[0])) { tirets(39, 13, rive, 3 * u, de, a); de = b; }
      tirets(39, 13, rive, 3 * u, de);
    }
    return out;
  }
  if (r.bretelle && !r.acces && noeuds[(r.bretelle === "sortie" ? r.noeudDepart : r.noeudArrivee) ?? -1]?.voie) {
    // Au musoir, la bretelle recouvre l'autoroute : sa rive gauche ne commence qu'une fois sortie de la voie lente, sa rive droite prolonge celle de la voie d'accès.
    const pas = 4, sortie = r.bretelle === "sortie", c0 = sortie ? sMin : sMax, sens = sortie ? 1 : -1, NEZ = 24;
    const droite = (x: number) => melange(VOIE_ACCES / 2, demi - 0.2, lisse(0, NEZ, x));
    for (let x = 0; x < NEZ; x += pas) { const a = c0 + sens * x, b = c0 + sens * (x + pas); out.push(sortie ? { s0: a, s1: b, lat: droite(x), lat1: droite(x + pas), larg: 0.225 } : { s0: b, s1: a, lat: droite(x + pas), lat1: droite(x), larg: 0.225 }); }
    ligne(demi - 0.2, 0.225, sortie ? sMin + NEZ : sMin, sortie ? sMax : sMax - NEZ);
    ligne(-(demi - 0.2), 0.225, sortie ? sMin + NEZ : sMin, sortie ? sMax : sMax - NEZ);
    return out;
  }
  const seules = filesSeules(r);
  if (seules) { // rive gauche continue, séparations de voies T1, rive droite T4, comme sur une chaussée à terre-plein
    const { centres, demi: d } = seules; ligne(centres[centres.length - 1] - d - 0.05, 0.225); tirets(39, 13, centres[0] + d + 0.05, 0.225);
    for (const c of centres.slice(1)) tirets(3, 10, c + d, 0.15);
    return out;
  }
  if (r.sensUnique || r.voies <= 1) {
    if (r.aire) tirets(3, 3.5, demi - 0.2, 0.15); else // devant la station et les places, on franchit la rive
    ligne(demi - 0.2, 0.15);
    ligne(-(demi - 0.2), 0.15);
    return out;
  }
  if (r.largeur < 6.4) return out; // petite route de campagne : aucun marquage
  const ville = estRueUrbaine(r.id);
  const u = ville ? 0.05 : r.importance <= 2 ? 0.06 : 0.05;
  const virage = (s: number) => {
    const i = borne(Math.round(s / pasR), 0, n - 1);
    return Math.abs(r.points[i].courbure) > 0.012 || Math.abs(r.points[Math.max(0, i - 2)].courbure) > 0.012 || Math.abs(r.points[Math.min(n - 1, i + 2)].courbure) > 0.012;
  };
  // Routes de campagne à 90 : on y double vite. Trait plein là où l'on ne voit pas assez loin, dans un virage moyen ou derrière une bosse.
  const rapide = estPlaisir(r.id) || Boolean(r.roulante), LOIN = 150, masque = rapide ? Uint8Array.from(r.points, (p, i) => {
    if (Math.abs(p.courbure) > 1 / 210) return 1;
    for (const c of [-1, 1]) { const j = i + c * Math.round(LOIN / pasR), q = r.points[j]; if (q) for (let k = i + 2 * c; k !== j; k += c) if (r.points[k].y > p.y + 1.1 + ((q.y - p.y) * (k - i)) / (j - i)) return 1; }
    return 0;
  }) : null;
  const cache = (s: number): boolean => {
    if (!masque) return virage(s); const i = borne(Math.round(s / pasR), 0, n - 1); return masque[i] + masque[Math.max(0, i - 2)] + masque[Math.min(n - 1, i + 2)] > 0;
  };
  const avant = ville ? 14 : 40; // ligne continue à l'approche d'un carrefour
  const mode = (s: number): 0 | 1 | 2 => {
    if (s < sMin + avant || s > sMax - avant || (!ville && cache(s))) return 2;
    if (!ville && (s < sMin + avant + 39 || s > sMax - avant - 39 || cache(s + 30) || cache(s - 30) || (masque && (cache(s + 75) || cache(s - 75))))) return 1;
    return 0;
  };
  let s = sMin;
  while (s < sMax - 1) {
    const m = mode(s);
    if (m === 2) {
      let fin = s;
      while (fin < sMax && mode(fin) === 2) fin += 2.75;
      ligne(0, 2 * u, s, Math.min(fin, sMax));
      s = fin;
    } else {
      const trait = ville ? 1.5 : 3, vide = m === 1 ? 1.33 : ville ? 5 : 10;
      out.push({ s0: s, s1: Math.min(s + trait, sMax), lat: 0, larg: 2 * u });
      s += trait + vide;
    }
  }
  if (!ville) {
    tirets(3, 3.5, riveDe(r), 3 * u);
    tirets(3, 3.5, -riveDe(r), 3 * u);
  }
  return out;
}
