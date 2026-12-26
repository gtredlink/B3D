/**
 * Générateur procédural de la Grande Île d'Azur (~11 × 11 km, ~100 km de routes) :
 * Port-Azur, Autodrome d'Azur, autoroute A1, Grand Viaduc, col alpin,
 * canyon ocre, spéciale gravier, piste terre, stations, garages et points relais.
 */
import { centreObstacle, type Obstacle } from "../chocs.ts";
import { obstaclesGarage, type Garage } from "../garage.ts";
import type { PointRelais } from "../livraisons.ts";
import { borne, lisse, melange } from "../physique/maths.ts";
import type { Sol } from "../physique/vehicule.ts";
import { obstaclesStation, type Station } from "../stations.ts";
import type { BatimentMonde, Biome, Carte, DonneesMonde, NoeudMonde, PointDepart, PointRoute, SurfaceRoute, TronconRoute } from "./types.ts";

export interface PresetMonde {
  id: string;
  nom: string;
  graine: number;
}

export const MONDES_PRETS: readonly PresetMonde[] = [
  { id: "azur", nom: "Grande Île d'Azur", graine: 42 },
  { id: "cretes", nom: "Archipel des Cimes", graine: 137 },
  { id: "sauvage", nom: "Côte Sauvage", graine: 777 },
];

export const RAYON_MONDE = 5500;
export const ALTITUDE_VILLE = 20.0;

/** Emprise rectangulaire de l'esplanade urbaine de Port-Azur (en coordonnées monde, centrée sur la grille). */
export interface ZoneRect {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

export function empriseVille(donnees: Pick<DonneesMonde, "noeuds">): ZoneRect {
  const n0 = donnees.noeuds[0];
  const n8 = donnees.noeuds[8];
  if (!n0 || !n8) return { xMin: -660, xMax: 660, zMin: 560, zMax: 1840 };
  const marge = 95;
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

function catmull(a: number, b: number, c: number, d: number, t: number) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
}

/** Crée le relief multi-biomes continu de l'île (~121 km²) avec plateau plat urbain, Autodrome et baie du Viaduc. */
function creerRelief(graine: number) {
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
    const pics = 0.68 + 0.56 * Math.abs(fbm(x * 0.00095 - offZ, z * 0.00095 + offX, 4));
    const mont = envMont * 490 * pics;

    // Plateau canyon ocre au Nord-Ouest (140..220 m)
    const dCan = Math.hypot(x + 2650, z + 1650);
    const envCan = 1 - lisse(420, 2050, dCan + warp * 0.30);
    const brutCan = 148 + 56 * fbm(x * 0.0012 + 3, z * 0.0012 - 2, 3);
    const canyon = envCan * (brutCan + Math.sin(brutCan * 0.14) * 5);

    // Collines boisées à l'Est (75..150 m)
    const dFor = Math.hypot(x - 3100, z + 150);
    const envFor = 1 - lisse(350, 2100, dFor);
    const foret = envFor * (92 + 48 * bruit2(x * 0.0011 + 5, z * 0.0011 + 1));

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
    h = melange(h, 24 + 9 * bruit2(x * 0.0018, z * 0.0018), envCirc * 0.90);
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

  return { hauteurNaturelle, lireBiome };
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
}

/** Rééchantillonne une polyline Catmull-Rom, verrouille strictement les extrémités et supprime toute marche. */
function construireTroncon(
  spec: SpecRoute,
  nA: NoeudMonde,
  nB: NoeudMonde,
  hauteurMnt: (x: number, z: number) => number,
  pas = 5.5,
): TronconRoute {
  const ptsCtrl: [number, number][] = [[nA.x, nA.z], ...spec.controle, [nB.x, nB.z]];
  const fin: [number, number][] = [];
  const kMax = ptsCtrl.length - 1;
  for (let i = 0; i < kMax; i++) {
    const p0 = ptsCtrl[Math.max(0, i - 1)];
    const p1 = ptsCtrl[i];
    const p2 = ptsCtrl[i + 1];
    const p3 = ptsCtrl[Math.min(kMax, i + 2)];
    const dist = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const sub = Math.max(8, Math.ceil(dist / 14));
    for (let j = 0; j < sub; j++) {
      const t = j / sub;
      fin.push([catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t)]);
    }
  }
  fin.push([nB.x, nB.z]);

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

  if (estVille) {
    ys.fill(ALTITUDE_VILLE);
  } else if (niveau > 0) {
    const hMil = spec.hauteurViaduc ?? 30;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const lin = melange(nA.y, nB.y, t);
      ys[i] = lin + Math.sin(t * Math.PI) * Math.max(0, hMil - lin);
    }
  } else if (niveau < 0) {
    for (let i = 0; i < n; i++) ys[i] = melange(nA.y, nB.y, i / (n - 1));
  } else {
    ys[0] = nA.y;
    ys[n - 1] = nB.y;
    const depVille = nA.id <= 8;
    const arrVille = nB.id <= 8;
    for (let i = 1; i < n - 1; i++) {
      const mnt = Math.max(5.5, hauteurMnt(pts[i].x, pts[i].z));
      const tA = depVille ? lisse(105, 220, pts[i].s) : lisse(16, 130, pts[i].s);
      const tB = arrVille ? lisse(105, 220, total - pts[i].s) : lisse(16, 130, total - pts[i].s);
      const lin = melange(nA.y, nB.y, i / (n - 1));
      ys[i] = melange(lin, mnt, Math.min(tA, tB));
    }

    // Pente maximale garantie faisable entre nA et nB
    const maxPente = Math.max(0.105, (Math.abs(nB.y - nA.y) / Math.max(1, total)) * 1.35);
    const maxDy = step * maxPente;
    for (let pass = 0; pass < 6; pass++) {
      ys[0] = nA.y;
      for (let i = 1; i < n - 1; i++) {
        if (ys[i] > ys[i - 1] + maxDy) ys[i] = ys[i - 1] + maxDy;
        if (ys[i] < ys[i - 1] - maxDy) ys[i] = ys[i - 1] - maxDy;
      }
      ys[n - 1] = nB.y;
      for (let i = n - 2; i >= 1; i--) {
        if (ys[i] > ys[i + 1] + maxDy) ys[i] = ys[i + 1] + maxDy;
        if (ys[i] < ys[i + 1] - maxDy) ys[i] = ys[i + 1] - maxDy;
      }
    }

    const tmp = new Float64Array(n);
    for (let pass = 0; pass < 10; pass++) {
      tmp.set(ys);
      for (let i = 1; i < n - 1; i++) {
        const y0 = tmp[Math.max(0, i - 2)];
        const y1 = tmp[i - 1];
        const y2 = tmp[i];
        const y3 = tmp[i + 1];
        const y4 = tmp[Math.min(n - 1, i + 2)];
        ys[i] = (y0 + 4 * y1 + 6 * y2 + 4 * y3 + y4) / 16;
      }
      ys[0] = nA.y;
      ys[n - 1] = nB.y;
    }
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

  if (estVille) {
    for (let i = 0; i < n; i++) pts[i].devers = 0;
  } else {
    const brutDev = pts.map((p) => borne(-p.courbure * 2.2, -0.045, 0.045));
    for (let i = 0; i < n; i++) {
      let sum = 0, c = 0;
      for (let j = -8; j <= 8; j++) {
        const idx = i + j;
        if (idx >= 0 && idx < n) { sum += brutDev[idx]; c++; }
      }
      const fondu = Math.min(lisse(0, 48, pts[i].s), lisse(0, 48, total - pts[i].s));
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
    sensUnique: false,
    vitesseMax: spec.vmax,
    surface: spec.surface,
    niveau,
    importance: spec.importance,
    noeudDepart: spec.noeudDepart,
    noeudArrivee: spec.noeudArrivee,
  };
}

/**
 * Génère une grande île ouverte cohérente (~121 km², ~100 km de routes, 31 carrefours planaires) :
 * Port-Azur (plateau urbain plat 3×3), Autodrome d'Azur (circuit permanent ~4,6 km),
 * couronne autoroute A1 2×2 voies (~29 km + ligne droite ~3 km), Grand Viaduc, galerie alpine,
 * Col des Cimes (10 lacets), Canyon Ocre, Spéciale Rallye gravier, Piste 4×4/Trail.
 */
export function genererMonde(graine: number, id = `ile-${graine}`, nom = `Île #${graine}`): DonneesMonde {
  const rng = mulberry32(graine + 101);
  const j = (amp: number) => (rng() - 0.5) * 2 * amp;
  const { hauteurNaturelle, lireBiome } = creerRelief(graine);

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

    // N9..N11 : Autodrome d'Azur (circuit permanent intégré ~4,6 km)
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

  const noeuds: NoeudMonde[] = rawNodes.map(([n, x, z], i) => {
    let y = Math.max(7.0, hauteurNaturelle(x, z));
    if (i <= 8) y = ALTITUDE_VILLE;
    else if (i >= 9 && i <= 11) y = melange(25, y, 0.45);
    else if (i >= 12 && i <= 21) y = Math.max(10, Math.min(28, y));
    else if (i === 22 || i === 23) y = 24;
    else if (i === 27) y = borne(y, 380, 465);
    return { id: i, x, z, y, nom: n };
  });

  // Lissage cohérent des portails de la galerie alpine (N28 -> N29)
  const yGal = noeuds[27].y * 0.58 + noeuds[30].y * 0.42;
  noeuds[28].y = yGal + 18;
  noeuds[29].y = yGal - 10;

  const N = noeuds;

  const creerLacets = (a: NoeudMonde, b: NoeudMonde, nb: number, ampBase: number): [number, number][] => {
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
    const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
    const pts: [number, number][] = [];
    for (let i = 1; i <= nb; i++) {
      const t = i / (nb + 1);
      const cote = i % 2 === 0 ? 1 : -1;
      const amp = (ampBase + j(24)) * Math.sin(t * Math.PI);
      pts.push([a.x + ux * len * t + nx * cote * amp, a.z + uz * len * t + nz * cote * amp]);
    }
    return pts;
  };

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
    [2680 + j(20), 620 + j(20)],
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
    { id: "autodrome-sud", nom: "Route du Sud (Circuit)", zone: "Sud Autodrome", noeudDepart: 11, noeudArrivee: 13, controle: [[1350, 3260]], largeur: 9.2, voies: 2, vmax: 100, surface: "bitume", importance: 2 },
    { id: "autodrome-plage", nom: "Route de la Plage", zone: "Plage Sud-Est", noeudDepart: 11, noeudArrivee: 14, controle: [[2820, 3220]], largeur: 9.2, voies: 2, vmax: 100, surface: "bitume", importance: 2 },
    { id: "autodrome-dunes", nom: "Route des Dunes", zone: "Cap des Dunes", noeudDepart: 10, noeudArrivee: 15, controle: [[3480, 1720]], largeur: 9.2, voies: 2, vmax: 100, surface: "bitume", importance: 2 },
    { id: "valpin-autodrome", nom: "Nationale des Pins", zone: "Forêt des Pins", noeudDepart: 30, noeudArrivee: 10, controle: [[2880, 1120]], largeur: 9.4, voies: 2, vmax: 100, surface: "bitume", importance: 2 },

    // ===== 5. OUEST & CANYON OCRE =====
    { id: "bretelle-ouest", nom: "Chemin des Oliviers", zone: "Collines Ouest", noeudDepart: 3, noeudArrivee: 24, controle: [[-1250, 1180 + j(25)]], largeur: 9.0, voies: 2, vmax: 90, surface: "bitume", importance: 2 },
    { id: "corniche-phare", nom: "Corniche du Phare", zone: "Cap du Phare", noeudDepart: 24, noeudArrivee: 21, controle: [[-2720, 1520 + j(25)]], largeur: 8.8, voies: 2, vmax: 90, surface: "bitume", importance: 2 },
    { id: "collines-ouest", nom: "Route de l'Ouest", zone: "Collines Ouest", noeudDepart: 24, noeudArrivee: 20, controle: [[-3050, 350 + j(25)]], largeur: 8.6, voies: 2, vmax: 90, surface: "bitume", importance: 3 },
    { id: "route-canyon-est", nom: "Route du Canyon", zone: "Canyon Ocre", noeudDepart: 24, noeudArrivee: 25, controle: [[-2280 + j(25), -150 + j(25)]], largeur: 8.8, voies: 2, vmax: 90, surface: "bitume", importance: 2 },
    { id: "canyon-ouest", nom: "Gorges de Roc-Rouge", zone: "Canyon Ocre", noeudDepart: 25, noeudArrivee: 20, controle: [[-3400, -1020 + j(25)]], largeur: 8.4, voies: 2, vmax: 85, surface: "bitume", importance: 3 },
    { id: "canyon-nord", nom: "Route du Plateau Ocre", zone: "Canyon Ocre", noeudDepart: 25, noeudArrivee: 19, controle: [[-2620 + j(25), -2480 + j(25)]], largeur: 8.8, voies: 2, vmax: 90, surface: "bitume", importance: 2 },
    { id: "coteaux-no", nom: "Route des Coteaux", zone: "Coteaux Nord-Ouest", noeudDepart: 0, noeudArrivee: 25, controle: [[-1550 + j(25), -350 + j(25)]], largeur: 8.4, voies: 2, vmax: 90, surface: "bitume", importance: 3 },
    { id: "liaison-canyon-col", nom: "Route des Crêtes Ouest", zone: "Canyon Ocre", noeudDepart: 25, noeudArrivee: 26, controle: [[-1520 + j(30), -1680 + j(25)]], largeur: 9.2, voies: 2, vmax: 100, surface: "bitume", importance: 2 },
    { id: "vallee-no-a1", nom: "Route du Belvédère Ouest", zone: "Massif Nord-Ouest", noeudDepart: 26, noeudArrivee: 19, controle: [[-1380 + j(30), -2650 + j(25)]], largeur: 8.8, voies: 2, vmax: 90, surface: "bitume", importance: 3 },

    // ===== 6. NORD, GRAND COL ALPIN (10 LACETS) & GALERIE =====
    { id: "vallee-nord", nom: "Nationale du Nord", zone: "Vallée du Nord", noeudDepart: 1, noeudArrivee: 26, controle: [[-180 + j(25), -520]], largeur: 9.6, voies: 2, vmax: 100, surface: "bitume", importance: 2 },
    { id: "vallee-verte", nom: "Route de la Vallée Verte", zone: "Vallée Verte", noeudDepart: 2, noeudArrivee: 26, controle: [[400 + j(25), -450]], largeur: 8.8, voies: 2, vmax: 90, surface: "bitume", importance: 3 },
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

  const routes = specs.map((sp) => construireTroncon(sp, N[sp.noeudDepart], N[sp.noeudArrivee], hauteurNaturelle));
  const longueurTotale = routes.reduce((acc, r) => acc + r.points[r.points.length - 1].s, 0);

  // Grille spatiale locale O(1) pour placer les bâtiments proprement sans jamais empiéter sur une route
  const cellDist = 60;
  const grilleDist = new Map<string, { x: number; z: number; demi: number }[]>();
  for (const r of routes) {
    const demi = r.largeur / 2;
    for (let i = 0; i < r.points.length; i += 2) {
      const p = r.points[i];
      const k = `${Math.floor(p.x / cellDist)},${Math.floor(p.z / cellDist)}`;
      const l = grilleDist.get(k);
      if (l) l.push({ x: p.x, z: p.z, demi });
      else grilleDist.set(k, [{ x: p.x, z: p.z, demi }]);
    }
  }
  const distRouteMin = (x: number, z: number): number => {
    const cx = Math.floor(x / cellDist), cz = Math.floor(z / cellDist);
    let best = Infinity;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const l = grilleDist.get(`${cx + dx},${cz + dz}`);
      if (!l) continue;
      for (const p of l) {
        const d = Math.hypot(x - p.x, z - p.z) - p.demi;
        if (d < best) best = d;
      }
    }
    return best;
  };

  // 10 stations-service stratégiquement réparties partout sur l'île
  const placerStation = (idS: string, nomS: string, routeId: string, frac: number, prix: number, cote: 1 | -1 = 1): Station => {
    const r = routes.find((rt) => rt.id === routeId) ?? routes[0];
    const p = r.points[Math.floor(r.points.length * frac)];
    const dec = r.largeur / 2 + 6.4;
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
    placerStation("st-ville", "Station Port-Azur", "ville-m1", 0.55, 1.84, 1),
    placerStation("st-auto", "Station Paddock Autodrome", "acces-autodrome", 0.72, 1.94, 1),
    placerStation("st-droite", "Aire A1 Ligne Droite", "a1-droite", 0.50, 1.98, 1),
    placerStation("st-port", "Relais du Port", "bretelle-port", 0.58, 1.87, 1),
    placerStation("st-phare", "Aire du Phare", "a1-phare", 0.52, 1.93, 1),
    placerStation("st-canyon", "Station Roc-Rouge", "a1-canyon", 0.50, 1.96, 1),
    placerStation("st-belv", "Aire du Belvédère", "a1-nord-ouest", 0.45, 2.01, -1),
    placerStation("st-col", "Relais du Col", "col-alpin", 0.88, 2.06, 1),
    placerStation("st-glaciers", "Aire des Glaciers", "a1-glaciers", 0.48, 2.02, -1),
    placerStation("st-foret", "Relais de Val-Pin", "valpin-autodrome", 0.35, 1.91, -1),
  ];

  // 5 garages / ateliers de préparation
  const placerGarage = (idG: string, nomG: string, routeId: string, frac: number, specialite: string, cote: 1 | -1 = -1): Garage => {
    const r = routes.find((rt) => rt.id === routeId) ?? routes[0];
    const p = r.points[Math.floor(r.points.length * frac)];
    const dec = r.largeur / 2 + 6.8;
    return {
      id: idG, nom: nomG, specialite,
      x: p.x - p.tz * dec * cote,
      z: p.z + p.tx * dec * cote,
      cap: Math.atan2(p.tx, -p.tz),
    };
  };

  const garages: Garage[] = [
    placerGarage("gar-ville", "Atelier Port-Azur", "ville-s1", 0.48, "Ville & Sport", -1),
    placerGarage("gar-auto", "Box Prépa Autodrome", "circuit-stands", 0.25, "Circuit & Chrono", 1),
    placerGarage("gar-port", "Garage du Port & A1", "bretelle-sud", 0.48, "Vitesse & Turbo", -1),
    placerGarage("gar-canyon", "Atelier Roc-Rouge", "route-canyon-est", 0.55, "Raid & 4×4", 1),
    placerGarage("gar-cimes", "Atelier des Cimes", "vallee-nord", 0.65, "Col & Rallye", -1),
  ];

  // 12 points relais colis bien répartis
  const placerRelais = (idR: string, nomR: string, routeId: string, frac: number, difficulte: number, cote: 1 | -1 = 1): PointRelais => {
    const r = routes.find((rt) => rt.id === routeId) ?? routes[0];
    const p = r.points[Math.floor(r.points.length * frac)];
    const dec = r.largeur / 2 + 3.4;
    return {
      id: idR, nom: nomR, zone: r.zone,
      x: p.x - p.tz * dec * cote,
      z: p.z + p.tx * dec * cote,
      cap: Math.atan2(p.tx, -p.tz),
      difficulte,
    };
  };

  const relais: PointRelais[] = [
    placerRelais("rel-ville", "Dépôt Port-Azur", "ville-n1", 0.55, 1.0, -1),
    placerRelais("rel-port", "Entrepôt du Port", "bretelle-port", 0.30, 1.0, -1),
    placerRelais("rel-auto", "Logistique Autodrome", "acces-autodrome", 0.45, 1.05, -1),
    placerRelais("rel-a1", "Hub A1 Sud", "a1-port", 0.55, 1.0, -1),
    placerRelais("rel-plage", "Relais Plage Sud-Est", "a1-est-sud", 0.45, 1.1, 1),
    placerRelais("rel-dunes", "Comptoir des Dunes", "a1-est", 0.55, 1.15, -1),
    placerRelais("rel-phare", "Comptoir du Phare", "corniche-phare", 0.72, 1.15, -1),
    placerRelais("rel-canyon", "Relais Roc-Rouge", "route-canyon-est", 0.30, 1.25, -1),
    placerRelais("rel-belv", "Relais du Belvédère", "a1-nord-est", 0.55, 1.3, 1),
    placerRelais("rel-foret", "Scierie de la Forêt", "rallye-gravier", 0.52, 1.35, -1),
    placerRelais("rel-col", "Refuge du Col", "col-alpin", 0.80, 1.45, -1),
    placerRelais("rel-glaciers", "Base des Glaciers", "a1-glaciers", 0.72, 1.4, 1),
  ];

  // Bâtiments urbains ALIGNÉS strictement en front de rue + zones thématiques cohérentes
  const batiments: BatimentMonde[] = [];
  const murMaison = [0xe9dcc2, 0xdccbb0, 0xd2d7da, 0xe8d5b8, 0xdfc4a8];
  const murImm = [0xdde1e6, 0xcfd5dc, 0xe4ddd1, 0xc8cfd8, 0xdad0c5];
  const toitPalette = [0xb5533c, 0x9c4a38, 0x566474, 0x7a4e3b];

  const libreBatiment = (x: number, z: number, demi: number, margeRoute = 7.5) => {
    if (distRouteMin(x, z) < demi + margeRoute) return false;
    if (stations.some((s) => Math.hypot(x - s.x, z - s.z) < demi + 16)) return false;
    if (garages.some((g) => Math.hypot(x - g.x, z - g.z) < demi + 18)) return false;
    if (relais.some((r) => Math.hypot(x - r.x, z - r.z) < demi + 13)) return false;
    if (batiments.some((b) => Math.hypot(x - b.x, z - b.z) < demi + Math.hypot(b.largeur, b.profondeur) / 2 + 4.5)) return false;
    if (hauteurNaturelle(x, z) < 3.0) return false;
    return true;
  };

  // Port-Azur : les 4 grands îlots intérieurs bordés d'immeubles et maisons strictement alignés
  const ilots: [number, number][] = [
    [(N[0].x + N[4].x) / 2, (N[0].z + N[4].z) / 2],
    [(N[1].x + N[5].x) / 2, (N[1].z + N[5].z) / 2],
    [(N[3].x + N[7].x) / 2, (N[3].z + N[7].z) / 2],
    [(N[4].x + N[8].x) / 2, (N[4].z + N[8].z) / 2],
  ];
  for (const [ix, iz] of ilots) {
    // Couronne alignée (pas de 58 m) autour de chaque îlot carré (~460 × 440 m utilisables)
    for (let dx = -200; dx <= 200; dx += 58) {
      for (let dz = -190; dz <= 190; dz += 58) {
        const estBord = Math.abs(dx) >= 170 || Math.abs(dz) >= 160;
        const x = ix + dx, z = iz + dz;
        const dCentre = Math.hypot(x - N[4].x, z - N[4].z);
        const estImm = dCentre < 420 && (estBord || rng() < 0.72);
        if (!estBord && rng() < 0.25) continue; // cours & places intérieures aérées
        const l = estImm ? 24 + rng() * 10 : 14 + rng() * 6;
        const p = estImm ? 18 + rng() * 8 : 13 + rng() * 5;
        const cap = Math.abs(dx) >= 170 && Math.abs(dz) < 160 ? Math.PI / 2 : 0;
        const demi = Math.hypot(l, p) / 2;
        if (!libreBatiment(x, z, demi, 9.5)) continue;
        batiments.push({
          x, z, cap,
          largeur: l, profondeur: p,
          hauteur: estImm ? 13 + rng() * 18 : 5.2 + rng() * 3.8,
          mur: estImm ? murImm[Math.floor(rng() * murImm.length)] : murMaison[Math.floor(rng() * murMaison.length)],
          toit: estImm ? 0x475261 : toitPalette[Math.floor(rng() * toitPalette.length)],
          style: estImm ? "immeuble" : "maison",
        });
      }
    }
  }

  // Clocher emblématique sur la Place de la Mairie
  if (libreBatiment(N[1].x + 38, N[1].z - 38, 6, 8)) {
    batiments.push({ x: N[1].x + 38, z: N[1].z - 38, cap: 0, largeur: 9, profondeur: 9, hauteur: 22, mur: 0xebe0ca, toit: 0x4b5868, style: "clocher" });
  }

  const semerQuartier = (cx: number, cz: number, rayonQ: number, nb: number, style: BatimentMonde["style"], aligne = false) => {
    let reste = nb;
    for (let i = 0; i < nb * 8 && reste > 0; i++) {
      const a = rng() * Math.PI * 2;
      const d = 32 + rng() * rayonQ;
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const l = style === "hangar" ? 16 + rng() * 10 : 9 + rng() * 5;
      const p = style === "hangar" ? 22 + rng() * 12 : 10 + rng() * 5;
      if (!libreBatiment(x, z, Math.hypot(l, p) / 2, 8.5)) continue;
      batiments.push({
        x, z, cap: aligne ? (Math.floor(rng() * 2) * Math.PI) / 2 : rng() * Math.PI * 2,
        largeur: l, profondeur: p,
        hauteur: style === "hangar" ? 7.5 : 4.5 + rng() * 3.8,
        mur: style === "hangar" ? 0xcfd6d8 : murMaison[Math.floor(rng() * murMaison.length)],
        toit: style === "hangar" ? 0x566474 : toitPalette[Math.floor(rng() * toitPalette.length)],
        style,
      });
      reste--;
    }
  };
  semerQuartier(N[12].x, N[12].z - 120, 260, 10, "hangar", true); // Zone Portuaire
  semerQuartier(N[9].x + 120, N[9].z + 180, 220, 6, "hangar", true); // Stands Autodrome
  semerQuartier(N[25].x, N[25].z, 260, 10, "maison", false); // Hameau Roc-Rouge
  semerQuartier(N[30].x, N[30].z, 260, 10, "maison", false); // Village Val-Pin

  // Phare iconique sur le Cap Ouest
  batiments.push({ x: N[21].x - 105, z: N[21].z + 90, cap: 0, largeur: 6, profondeur: 6, hauteur: 28, mur: 0xf4efe2, toit: 0xd8372f, style: "phare" });
  // Refuge alpin au sommet du Col des Cimes
  if (libreBatiment(N[27].x - 42, N[27].z - 32, 9, 8)) {
    batiments.push({ x: N[27].x - 42, z: N[27].z - 32, cap: 0.35, largeur: 14, profondeur: 10, hauteur: 5.8, mur: 0x9c7f5e, toit: 0x4b535e, style: "refuge" });
  }

  // 9 points de départ rapide variés
  const pointDepart = (idD: string, nomD: string, routeId: string, frac: number, zone: string): PointDepart => {
    const r = routes.find((rt) => rt.id === routeId) ?? routes[0];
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

  return {
    id, nom, graine, rayon: RAYON_MONDE, altitudeBase: 0,
    routes, batiments, stations, garages, relais, departs, noeuds, longueurTotale,
    hauteurNaturelle, lireBiome,
  };
}

interface SegIndex { rIdx: number; sIdx: number }

const ADHERENCE_SURFACE: Record<SurfaceRoute, { sec: number; pluie: number; roul: number }> = {
  bitume: { sec: 1.0, pluie: 0.65, roul: 0.015 },
  paves: { sec: 0.88, pluie: 0.56, roul: 0.020 },
  gravier: { sec: 0.72, pluie: 0.50, roul: 0.036 },
  terre: { sec: 0.58, pluie: 0.38, roul: 0.052 },
};

export function construireCarteMonde(donnees: DonneesMonde, estMouille: () => boolean = () => false): Carte {
  const cellRoute = 45;
  const grilleRoutes = new Map<string, SegIndex[]>();
  donnees.routes.forEach((r, rIdx) => {
    for (let sIdx = 0; sIdx < r.points.length - 1; sIdx++) {
      const a = r.points[sIdx], b = r.points[sIdx + 1];
      const x0 = Math.floor(Math.min(a.x, b.x) / cellRoute), x1 = Math.floor(Math.max(a.x, b.x) / cellRoute);
      const z0 = Math.floor(Math.min(a.z, b.z) / cellRoute), z1 = Math.floor(Math.max(a.z, b.z) / cellRoute);
      for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
        const k = `${cx},${cz}`;
        const l = grilleRoutes.get(k); if (l) l.push({ rIdx, sIdx }); else grilleRoutes.set(k, [{ rIdx, sIdx }]);
      }
    }
  });

  const obstacles: Obstacle[] = [];
  for (const r of donnees.routes) {
    const demi = r.largeur / 2;
    if (r.niveau > 0) {
      for (let i = 0; i < r.points.length - 1; i += 2) {
        const a = r.points[i], b = r.points[Math.min(r.points.length - 1, i + 2)];
        for (const c of [-1, 1]) {
          obstacles.push({
            forme: "segment",
            x1: a.x - a.tz * (demi + 0.5) * c, z1: a.z + a.tx * (demi + 0.5) * c,
            x2: b.x - b.tz * (demi + 0.5) * c, z2: b.z + b.tx * (demi + 0.5) * c,
            r: 0.28, nom: "le parapet du viaduc",
          });
        }
      }
    } else if (r.surface === "bitume" && !r.id.startsWith("ville-")) {
      const seuil = r.id.startsWith("circuit-") ? 0.0065 : 0.011;
      const dRail = r.id.startsWith("circuit-") ? demi + 4.2 : demi + 2.1;
      for (let i = 0; i < r.points.length - 3; i += 3) {
        const p = r.points[i], q = r.points[i + 3];
        if (Math.abs(p.courbure) < seuil) continue;
        const cote = p.courbure > 0 ? -1 : 1;
        obstacles.push({
          forme: "segment",
          x1: p.x - p.tz * dRail * cote, z1: p.z + p.tx * dRail * cote,
          x2: q.x - q.tz * dRail * cote, z2: q.z + q.tx * dRail * cote,
          r: 0.22, nom: "le rail de sécurité",
        });
      }
    }
  }
  for (const b of donnees.batiments) {
    obstacles.push({
      forme: "boite", x: b.x, z: b.z, cap: b.cap,
      dl: b.largeur / 2, dL: b.profondeur / 2,
      nom: b.style === "phare" ? "le phare" : b.style === "refuge" ? "le refuge" : b.style === "immeuble" ? "un immeuble" : "un bâtiment",
    });
  }
  for (const s of donnees.stations) obstacles.push(...obstaclesStation(s));
  for (const g of donnees.garages) obstacles.push(...obstaclesGarage(g));

  const cellObs = 24;
  const grilleObs = new Map<string, Obstacle[]>();
  for (const o of obstacles) {
    const { x, z, demi } = centreObstacle(o);
    const x0 = Math.floor((x - demi) / cellObs), x1 = Math.floor((x + demi) / cellObs);
    const z0 = Math.floor((z - demi) / cellObs), z1 = Math.floor((z + demi) / cellObs);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const k = `${cx},${cz}`;
      const l = grilleObs.get(k); if (l) l.push(o); else grilleObs.set(k, [o]);
    }
  }

  interface Hit { route: TronconRoute; d: number; y: number; devers: number; tx: number; tz: number; distBord: number }

  const projeterTout = (x: number, z: number): { best: Hit | null; near: Hit[] } => {
    const cx = Math.floor(x / cellRoute), cz = Math.floor(z / cellRoute);
    const bestParRoute = new Map<number, Hit>();
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
      const l = grilleRoutes.get(`${i},${j}`);
      if (!l) continue;
      for (const { rIdx, sIdx } of l) {
        const r = donnees.routes[rIdx], a = r.points[sIdx], b = r.points[sIdx + 1];
        const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
        const t = borne(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1);
        const px = a.x + dx * t, pz = a.z + dz * t;
        const dist = Math.hypot(x - px, z - pz);
        const distBord = dist - r.largeur / 2;
        const cur = bestParRoute.get(rIdx);
        if (!cur || distBord < cur.distBord) {
          const tx = melange(a.tx, b.tx, t), tz = melange(a.tz, b.tz, t), len = Math.hypot(tx, tz) || 1;
          const d = ((x - px) * -tz + (z - pz) * tx) / len;
          bestParRoute.set(rIdx, {
            route: r, d, distBord,
            y: melange(a.y, b.y, t),
            devers: melange(a.devers, b.devers, t),
            tx: tx / len, tz: tz / len,
          });
        }
      }
    }
    const near: Hit[] = [];
    let best: Hit | null = null;
    for (const h of bestParRoute.values()) {
      if (h.distBord < 24) near.push(h);
      if (!best || h.distBord < best.distBord) best = h;
    }
    return { best, near };
  };

  const stationHit = (x: number, z: number): { s: Station; blend: number; y: number } | null => {
    for (const s of donnees.stations) {
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < 16) {
        const y = projeterTout(s.x, s.z).best?.y ?? donnees.hauteurNaturelle(s.x, s.z);
        return { s, blend: 1 - lisse(7.5, 16, d), y };
      }
    }
    return null;
  };

  const garageHit = (x: number, z: number): { g: Garage; blend: number; y: number } | null => {
    for (const g of donnees.garages) {
      const d = Math.hypot(x - g.x, z - g.z);
      if (d < 18) {
        const y = projeterTout(g.x, g.z).best?.y ?? donnees.hauteurNaturelle(g.x, g.z);
        return { g, blend: 1 - lisse(9.0, 18, d), y };
      }
    }
    return null;
  };

  const zoneVille = empriseVille(donnees);
  const dansVille = (x: number, z: number) =>
    x >= zoneVille.xMin && x <= zoneVille.xMax && z >= zoneVille.zMin && z <= zoneVille.zMax;
  const fonduVille = (x: number, z: number): number => {
    const dx = Math.max(zoneVille.xMin - x, 0, x - zoneVille.xMax);
    const dz = Math.max(zoneVille.zMin - z, 0, z - zoneVille.zMax);
    return 1 - lisse(0, 30, Math.hypot(dx, dz));
  };

  const hauteurSol = (x: number, z: number, res = projeterTout(x, z)): number => {
    const hNat = donnees.hauteurNaturelle(x, z);
    const hNatVille = melange(hNat, ALTITUDE_VILLE, fonduVille(x, z));
    const { best, near } = res;
    if (!best) return hNatVille;

    if (best.route.niveau > 0 && Math.abs(best.d) <= best.route.largeur / 2 + 1.4) {
      return best.y + best.devers * borne(best.d, -best.route.largeur / 2, best.route.largeur / 2);
    }

    let sumW = 0, sumY = 0;
    let minBord = Infinity;
    for (const h of near) {
      if (h.route.niveau > 0) continue;
      if (h.distBord < minBord) minBord = h.distBord;
      const w = 1 / Math.max(0.25, h.distBord + h.route.largeur / 2 + 0.5) ** 3;
      const ry = h.y + h.devers * borne(h.d, -h.route.largeur / 2, h.route.largeur / 2);
      sumW += w;
      sumY += w * ry;
    }
    if (sumW === 0) return hNatVille;
    const routeY = sumY / sumW;
    let out = minBord <= 4.0 ? routeY : melange(routeY, hNatVille, lisse(4.0, 24, minBord));

    const st = stationHit(x, z);
    if (st) out = melange(out, st.y, st.blend * 0.88);
    const gh = garageHit(x, z);
    if (gh) out = melange(out, gh.y, gh.blend * 0.90);
    return out;
  };

  const lireSol = (x: number, z: number): Sol => {
    const res = projeterTout(x, z);
    const pluie = estMouille();
    const h = hauteurSol(x, z, res);
    const best = res.best;

    if (best && Math.abs(best.d) <= best.route.largeur / 2) {
      const surf = ADHERENCE_SURFACE[best.route.surface];
      const grain = best.route.surface === "bitume"
        ? 0.001 * Math.sin(x * 1.9 + z * 1.3)
        : best.route.surface === "paves"
          ? 0.002 * Math.sin(x * 2.2) * Math.cos(z * 2.2)
          : 0.009 * Math.sin(x * 2.4) * Math.cos(z * 2.1);
      return { hauteur: h + grain, mu: pluie ? surf.pluie : surf.sec, roulement: surf.roul };
    }
    const st = stationHit(x, z);
    if (st && Math.hypot(x - st.s.x, z - st.s.z) < 8.5) {
      return { hauteur: h, mu: pluie ? 0.65 : 1.0, roulement: 0.015 };
    }
    const gh = garageHit(x, z);
    if (gh && Math.hypot(x - gh.g.x, z - gh.g.z) < 9.8) {
      return { hauteur: h, mu: pluie ? 0.65 : 1.0, roulement: 0.015 };
    }
    if (dansVille(x, z)) {
      return { hauteur: h, mu: pluie ? 0.62 : 0.90, roulement: 0.019 };
    }
    if (best && best.distBord <= 2.4 && best.route.niveau === 0) {
      return { hauteur: h, mu: pluie ? 0.50 : 0.72, roulement: 0.032 };
    }
    const biome = donnees.lireBiome(x, z, h);
    if (biome === "neige") return { hauteur: h, mu: 0.34, roulement: 0.09 };
    if (biome === "cote") return { hauteur: h, mu: 0.46, roulement: 0.11 };
    if (biome === "canyon" || biome === "montagne") return { hauteur: h, mu: pluie ? 0.42 : 0.60, roulement: 0.065 };
    return { hauteur: h, mu: pluie ? 0.35 : 0.52, roulement: 0.075 };
  };

  const estDansEau = (x: number, z: number): boolean => {
    const res = projeterTout(x, z);
    if (res.best && res.best.route.niveau > 0 && res.best.distBord < 1.2) return false;
    return hauteurSol(x, z, res) < -0.3;
  };

  const zoneEn = (x: number, z: number): string => {
    const res = projeterTout(x, z);
    if (res.best && res.best.distBord < 20) return res.best.route.zone;
    if (dansVille(x, z)) return "Port-Azur";
    const b = donnees.lireBiome(x, z);
    const noms: Record<Biome, string> = {
      mer: "Large / Mer", cote: "Littoral", plaine: "Vallée", foret: "Forêt des Pins",
      canyon: "Canyon Ocre", montagne: "Massif Alpin", neige: "Sommets Enneigés",
    };
    return noms[b];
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
    return out;
  };

  return {
    id: donnees.id,
    nom: donnees.nom,
    rayon: donnees.rayon,
    altitudeBase: donnees.altitudeBase,
    longueurTotale: donnees.longueurTotale,
    estPiste: false,
    stations: donnees.stations,
    garages: donnees.garages,
    relais: donnees.relais,
    routes: donnees.routes,
    departs: donnees.departs,
    noeuds: donnees.noeuds,
    hauteurSol: (x, z) => hauteurSol(x, z),
    lireSol,
    depart: () => donnees.departs[0],
    recaler: (x, z) => {
      const p = projeterTout(x, z).best;
      if (!p) return donnees.departs[0];
      const dec = p.route.voies >= 4 ? 3.4 : p.route.voies > 1 ? Math.min(2.4, p.route.largeur * 0.24) : 0;
      const d = p.d >= 0 ? dec : -dec;
      const rx = x + (p.tx * 0 - p.tz * (d - p.d));
      const rz = z + (p.tz * 0 + p.tx * (d - p.d));
      return { x: rx, z: rz, cap: Math.atan2(p.tx, -p.tz) };
    },
    autour: around,
    zoneEn,
    estDansEau,
    lireBiome: (x, z) => donnees.lireBiome(x, z),
  };
}
