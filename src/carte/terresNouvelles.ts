// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Terres lointaines de la Grande Île d'Azur, au-delà des terres de l'Est, du massif du Nord et de l'île aux Mouettes :
 * Grand Sud (Belrive), Salines, Mesas, Landes du Couchant (Montorage) et Bois-Noir, reliés par les autoroutes A2 et A3.
 * Ici : le relief, le tracé du réseau et la liste des équipements ; `mondeProcedural.ts` les construit après tout le reste,
 * donc sans rien déplacer de ce qui existait.
 */
import { lisse, melange } from "../physique/maths.ts";
import type { Biome, NoeudMonde, SurfaceRoute } from "./types.ts";

type Bruit = (x: number, z: number) => number;
interface Terre {
  nom: string; cx: number; cz: number; rx: number; rz: number;
  /** Altitude avant le fondu vers la mer. */
  relief: (x: number, z: number) => number;
  /** Paysage au-dessus de 16 m ; en dessous, c'est la côte. */
  biome: (x: number, z: number, y: number) => Biome;
}

/** Rien ne dépasse de ces rayons : hors d'eux, la mer. */
export const DEMI_TERRES_NOUVELLES = 11_700;

/** Relief et paysages des terres lointaines. `hauteur` rend -16 au large. */
export function creerTerresNouvelles(fbm: (x: number, z: number, o?: number) => number, bruit2: Bruit) {
  const cloche = (d: number, l: number) => Math.exp(-((d / l) ** 2));
  /** Ramène `b` vers `y` autour d'un point : assise d'une ville. */
  const plat = (b: number, d: number, r0: number, r1: number, y: number) => (d >= r1 ? b : melange(b, y, 0.985 * (1 - lisse(r0, r1, d))));
  const creuser = (b: number, d: number, r0: number, r1: number) => (d >= r1 ? b : b - (1 - lisse(r0, r1, d)) * (b + 5));

  const landes = (x: number, z: number) => {
    let b = 33 + 20 * fbm(x * 0.0009 + 31, z * 0.0009 - 12, 3);
    const crete = -9780 + 260 * Math.sin(z * 0.0011), env = lisse(-5300, -4000, z) * (1 - lisse(500, 2000, z));
    if (env > 0) b += cloche(x - crete, 640) * env * (0.5 + 0.5 * lisse(150, 1500, Math.abs(z + 1450))) * (235 + 190 * Math.abs(fbm(x * 0.0011 + 9, z * 0.0011 + 4, 3)));
    return plat(b, Math.hypot(x + 8200, z + 700), 430, 800, 42);
  };
  const paysLandes = (_x: number, z: number, y: number): Biome => (y > 290 ? "neige" : y > 235 ? "montagne" : y > 78 || (z < -2300 && y > 34) ? "foret" : "plaine");

  const terres: Terre[] = [
    {
      nom: "Grand Sud", cx: 1200, cz: 8600, rx: 5600, rz: 2700,
      relief: (x, z) => {
        let b = 25 + 15 * fbm(x * 0.0008 + 12, z * 0.0008 + 5, 3);
        const dC = Math.hypot(x - 4750, (z - 8750) * 1.15);
        b += (1 - lisse(150, 1500, dC)) * (105 + 60 * fbm(x * 0.0013 - 3, z * 0.0013 + 8, 3)); // coteaux de l'Est
        b = plat(b, Math.hypot((x - 1400) * 0.8, z - 9300), 480, 860, 18);
        return creuser(b, Math.hypot(x + 1350, z - 9450), 280, 600); // étang des Aigrettes
      },
      biome: (_x, _z, y) => (y > 74 ? "foret" : "plaine"),
    },
    { nom: "Landes du Couchant", cx: -9000, cz: -1400, rx: 2600, rz: 4700, relief: landes, biome: paysLandes },
    { nom: "Landes du Couchant", cx: -6950, cz: -5900, rx: 1500, rz: 1250, relief: landes, biome: paysLandes }, // Cap Gris
    {
      nom: "Bois-Noir", cx: 7000, cz: -8200, rx: 3200, rz: 2500,
      relief: (x, z) => {
        let b = 27 + 17 * fbm(x * 0.0009 - 17, z * 0.0009 + 23, 3);
        const d = Math.hypot(x - 7500, z + 8480), env = (1 - lisse(150, 2050, d)) ** 1.35;
        b += env * 420 * (0.7 + 0.52 * Math.abs(fbm(x * 0.001 + 14, z * 0.001 - 9, 4)));
        return creuser(b, Math.hypot(x - 5450, z + 8650), 190, 470); // lac Noir
      },
      biome: (_x, _z, y) => (y > 335 ? "neige" : y > 215 ? "montagne" : y > 27 ? "foret" : "plaine"),
    },
    {
      nom: "Salines", cx: 9000, cz: 6500, rx: 2350, rz: 2150,
      relief: (x, z) => {
        let b = 10.5 + 5 * fbm(x * 0.0012 + 40, z * 0.0012 - 8, 3) + 14 * cloche(Math.hypot(x - 8900, z - 5950), 420);
        for (const [px, pz, r] of [[8250, 6450, 430], [8500, 7350, 420], [9850, 6950, 470], [9450, 5450, 330]]) b = creuser(b, Math.hypot(x - px, z - pz), r * 0.5, r);
        return b;
      },
      biome: () => "plaine",
    },
    {
      nom: "Mesas", cx: -7700, cz: 7300, rx: 2450, rz: 2250,
      relief: (x, z) => {
        const m = fbm(x * 0.0012 - 21, z * 0.0012 + 17, 3);
        const b = 33 + 14 * fbm(x * 0.001 + 2, z * 0.001 + 6, 3) + 62 * lisse(0.03, 0.2, m) + 48 * lisse(0.26, 0.42, m);
        return plat(b, Math.hypot(x + 6650, z - 8480), 180, 800, 36); // échangeur au pied des tables
      },
      // Pays vert : la roche ocre n'affleure qu'au sommet des tables, au-dessus des bois et des prés.
      biome: (_x, _z, y) => (y > 112 ? "canyon" : y > 62 ? "foret" : "plaine"),
    },
  ];
  /** Position relative dans une terre : 0 au centre, 1 au large. */
  const rang = (t: Terre, x: number, z: number) => Math.hypot((x - t.cx) / t.rx, (z - t.cz) / t.rz);
  const hauteur = (x: number, z: number): number => {
    let h = -16;
    for (const t of terres) {
      const q0 = rang(t, x, z); if (q0 >= 1.07) continue;
      const q = q0 + 0.065 * bruit2(x * 0.0018 + t.cx * 0.01, z * 0.0018 - t.cz * 0.01); if (q >= 1) continue;
      h = Math.max(h, melange(-14, t.relief(x, z), 1 - lisse(0.77, 1, q)));
    }
    return h;
  };
  const terreEn = (x: number, z: number): Terre | null => {
    let mieux: Terre | null = null, d = 1.07;
    for (const t of terres) { const q = rang(t, x, z); if (q < d) { d = q; mieux = t; } }
    return mieux;
  };
  return { hauteur, biome: (x: number, z: number, y: number): Biome | null => terreEn(x, z)?.biome(x, z, y) ?? null, nom: (x: number, z: number): string | null => terreEn(x, z)?.nom ?? null };
}

/** Ce que le tracé demande au générateur : les nœuds et tronçons s'ajoutent après ceux qui existent. */
export interface Traceur {
  N: NoeudMonde[];
  noeud: (nom: string, x: number, z: number, y?: number) => number;
  route: (id: string, nom: string, zone: string, de: number, a: number, controle?: [number, number][], extra?: { rayonVise?: number; largeur?: number; voies?: number; vmax?: number; surface?: SurfaceRoute; importance?: number; niveau?: number; bosseHorsPalier?: boolean; hauteurViaduc?: number; profil?: { palierA: number; palierB: number } }) => void;
  relief: (x: number, z: number) => number;
  reliefLisse: (x: number, z: number) => number;
  lacets: (a: NoeudMonde, b: NoeudMonde, nb: number, amp: number) => [number, number][];
}
export interface TraceLointain {
  /** Suites de tronçons d'une même autoroute : tangente commune à chaque carrefour. */
  axes: string[][];
  /** Croisements de ville réglés par des feux. */
  feux: number[];
  villes: { xs: readonly number[]; zs: readonly number[]; prefixe: string; nom: string; haut: number; /** Dernier rang en front de mer : rien de bâti au-delà. */ mer?: true; murs?: readonly number[] }[];
  villages: string[];
  semis: { x: number; z: number; r: number; n: number; style: "maison" | "hangar" }[];
  phares: { x: number; z: number }[];
}

export function tracerTerresNouvelles(t: Traceur): TraceLointain {
  const { N, noeud, route } = t;
  const parNom = (nom: string) => { const n = N.find((q) => q.nom === nom); if (!n) throw new Error(`carrefour inconnu : ${nom}`); return n.id; };
  const R = { largeur: 9.2, vmax: 90 }, PETITE = { largeur: 8.4, vmax: 80, importance: 3 }, RUE = { largeur: 8, vmax: 50, importance: 3 }, A = { largeur: 14.8, voies: 4, vmax: 130, importance: 1 };
  /** Culée : dernier point de terre ferme en allant de `de` vers (x, z), avec 70 m de recul, à 240 m au moins du carrefour. */
  const culee = (nom: string, de: { x: number; z: number }, vers: { x: number; z: number }): number => {
    const l = Math.hypot(vers.x - de.x, vers.z - de.z), ux = (vers.x - de.x) / l, uz = (vers.z - de.z) / l;
    let s = 0; while (s < l && t.relief(de.x + ux * s, de.z + uz * s) > 8) s += 10;
    s = Math.max(240, s - 70); // au moins une digue d'approche
    const x = de.x + ux * s, z = de.z + uz * s;
    return noeud(nom, x, z, Math.max(9, t.reliefLisse(x, z)));
  };
  /** Pont : flèche latérale de 4 % de la portée, tablier 13 m au-dessus du milieu des deux culées. */
  const pont = (id: string, nom: string, de: number, a: number, cote: 1 | -1, auto = false) => {
    const P = N[de], Q = N[a];
    route(id, nom, nom, de, a, [0.33, 0.67].map((k): [number, number] => [melange(P.x, Q.x, k) - (Q.z - P.z) * 0.04 * cote, melange(P.z, Q.z, k) + (Q.x - P.x) * 0.04 * cote]),
      { ...(auto ? A : { largeur: 9.6, vmax: 90, importance: 1 }), niveau: 1, bosseHorsPalier: true, hauteurViaduc: Math.max((P.y + Q.y) / 2 + 13, 22) });
  };
  const village = (id: string, nom: string, rue: string, zone: string, a: [number, number], b: [number, number]): [number, number] => {
    const p = noeud(nom, ...a), q = noeud(`${nom} (bas)`, ...b, N[p].y + Math.max(-11, Math.min(11, t.reliefLisse(...b) - N[p].y)));
    route(id, rue, zone, p, q, [], RUE); villages.push(id); return [p, q];
  };
  const villages: string[] = [], feux: number[] = [], villes: TraceLointain["villes"] = [];
  /** Ville en damier sur un plateau : rues nommées d'ouest en est puis du nord au sud. */
  const damier = (prefixe: string, nom: string, xs: number[], zs: number[], est: string[], sud: string[], haut: number, axes: [number, number]): number[][] => {
    const y = Math.max(9, t.reliefLisse(xs[xs.length >> 1], zs[zs.length >> 1]));
    const g = xs.map((x, i) => zs.map((z, k) => noeud(`${nom} — ${sud[i]} / ${est[k]}`, x, z, y)));
    const rue = (principale: boolean) => ({ largeur: principale ? 11 : 9.6, vmax: 50, importance: 2, profil: { palierA: 0, palierB: 0 } });
    for (let k = 0; k < zs.length; k++) for (let i = 1; i < xs.length; i++) route(`${prefixe}e${k}${i}`, est[k], nom, g[i - 1][k], g[i][k], [], rue(k === axes[1]));
    for (let i = 0; i < xs.length; i++) for (let k = 1; k < zs.length; k++) route(`${prefixe}s${i}${k}`, sud[i], nom, g[i][k - 1], g[i][k], [], rue(i === axes[0]));
    villes.push({ xs, zs, prefixe, nom, haut });
    return g;
  };

  // ===== Grand Sud : A2 en boucle entre l'Échangeur Port et la Plage Sud-Est, Belrive, étang des Aigrettes, coteaux =====
  const s1 = noeud("Échangeur de l'Étang (A2)", -950, 7750), s2 = noeud("Échangeur de Belrive (A2)", 1400, 7950), s3 = noeud("Échangeur des Coteaux (A2)", 3750, 7500);
  const c1 = culee("Culée de la Rade", N[12], N[s1]), c2 = culee("Culée du Grand Sud", N[s1], N[12]);
  const c3 = culee("Culée des Coteaux", N[s3], N[14]), c4 = culee("Culée de la Plage", N[14], N[s3]);
  route("a2-rade", "Autoroute A2 (La Rade)", "Autoroute A2", 12, c1, [], A);
  pont("a2-pont-rade", "Viaduc de la Rade (A2)", c1, c2, 1, true);
  // Trois échangeurs dans un angle : la place manque pour 600 m de rayon sans déplacer le carrefour, la vitesse y baisse (`zonesDeVitesse`).
  route("a2-etang", "Autoroute A2 (Étang)", "Autoroute A2 — Grand Sud", c2, s1, [], { ...A, rayonVise: 290 });
  route("a2-plaine", "Autoroute A2 (Plaine)", "Autoroute A2 — Grand Sud", s1, s2, [[200, 7640]], { ...A, rayonVise: 290 });
  route("a2-coteaux", "Autoroute A2 (Coteaux)", "Autoroute A2 — Grand Sud", s2, s3, [[2650, 7960]], { ...A, rayonVise: 450 });
  route("a2-est", "Autoroute A2 (Côte Est)", "Autoroute A2 — Grand Sud", s3, c3, [], { ...A, rayonVise: 450 });
  pont("a2-pont-plage", "Viaduc de la Plage (A2)", c3, c4, 1, true);
  route("a2-plage", "Autoroute A2 (Plage)", "Autoroute A2", c4, 14, [], A);

  const B = damier("ville3-", "Belrive", [920, 1240, 1560, 1880], [9000, 9300, 9600], ["Rue des Filatures", "Grande Avenue", "Rue des Embruns"], ["Rue du Lavoir", "Cours des Arcades", "Avenue du Théâtre", "Rue du Verger"], 13, [1, 1]);
  feux.push(B[1][1], B[2][1]);
  route("belrive-rocade", "Avenue du Grand Sud", "Belrive — Entrée nord", s2, B[1][0], [[1330, 8450]], { largeur: 10.6, vmax: 80 });
  const [gpE, gpO] = village("village-grandpre", "Grand-Pré", "Rue de Grand-Pré", "Grand-Pré", [1750, 6880], [1370, 6820]);
  route("route-grandpre", "Route de Grand-Pré", "Grand Sud — Plaine", s2, gpE, [[1640, 7400]], PETITE);
  route("plaine-ouest", "Route des Grandes Plaines", "Grand Sud — Plaine", gpO, s1, [[600, 6900], [-150, 7100]], R);
  route("plaine-est", "Route des Blés", "Grand Sud — Plaine", gpE, s3, [[2500, 6900], [3180, 7000]], R);
  route("etang-est", "Route de l'Étang", "Étang des Aigrettes", s1, B[0][1], [[-880, 8200], [-560, 8750], [-300, 9200], [300, 9330]], R);
  const s0 = noeud("Échangeur des Moulins (A3)", -2650, 7550);
  const [mo1, mo2] = village("village-moulins", "Les Moulins", "Rue des Moulins", "Les Moulins", [-2620, 8230], [-2580, 8600]);
  route("route-moulins", "Route des Moulins", "Grand Sud — Étang", s0, mo1, [[-2680, 7900]], PETITE);
  const [ga1, ga2] = village("village-galet", "Port-Galet", "Quai de Port-Galet", "Port-Galet", [-900, 10420], [-520, 10500]);
  route("etang-ouest", "Route des Aigrettes", "Étang des Aigrettes", mo2, ga1, [[-2520, 9200], [-2230, 9900], [-1600, 10320]], R);
  route("littoral-galet", "Corniche de Port-Galet", "Grand Sud — Littoral", ga2, B[1][2], [[150, 10450], [850, 10230]], R);
  const du = noeud("Les Dunes d'Ambre", 3050, 10280), cap = noeud("Cap d'Ambre", 5250, 9560), amb = noeud("Anse d'Ambre", 5450, 8250), som = noeud("Belvédère des Coteaux", 4650, 8700);
  route("littoral-dunes", "Route des Dunes d'Ambre", "Grand Sud — Littoral", B[3][2], du, [[2300, 10050]], R);
  route("littoral-ambre", "Corniche d'Ambre", "Grand Sud — Littoral", du, cap, [[3800, 10330], [4600, 10080]], R);
  const [vi1, vi2] = village("village-vigneraie", "La Vigneraie", "Rue du Pressoir", "La Vigneraie", [3420, 9330], [3760, 9180]);
  route("route-vigneraie", "Route de la Vigneraie", "Grand Sud — Coteaux", B[3][1], vi1, [[2600, 9440]], R);
  route("dunes-vigneraie", "Chemin des Dunes", "Grand Sud — Coteaux", du, vi1, [[3130, 9800]], PETITE);
  route("coteaux-montee", "Route des Coteaux d'Ambre", "Grand Sud — Coteaux", vi2, som, t.lacets(N[vi2], N[som], 4, 120), { ...PETITE, importance: 2 });
  route("coteaux-nord", "Descente des Coteaux", "Grand Sud — Coteaux", som, s3, t.lacets(N[som], N[s3], 4, 130), { ...PETITE, importance: 2 });
  route("coteaux-ambre", "Route du Cap d'Ambre", "Grand Sud — Coteaux", som, cap, t.lacets(N[som], N[cap], 3, 110), PETITE);
  route("cap-anse", "Corniche de l'Anse", "Grand Sud — Littoral", cap, amb, [[5720, 8950]], R);
  route("speciale-coteaux", "Spéciale des Coteaux", "Spéciale des Coteaux (Gravier)", vi2, B[3][0], [[3600, 8790], [3150, 8500], [2900, 8870], [2480, 8560], [2200, 8900]], { largeur: 7, vmax: 90, surface: "gravier", importance: 4 });

  // ===== Salines : marais plats, digues droites, étangs =====
  const saN = noeud("Porte des Salines", 8180, 5320), saO = noeud("Vannes de l'Ouest", 7500, 6900), saE = noeud("Phare des Salines", 10480, 6420), saS = noeud("Les Mulons", 9230, 7930);
  const quai = parNom("Port-Saint-Clair"), d1 = culee("Culée du Quai", { x: 6940, z: 3000 }, N[saN]), d2 = culee("Culée des Salines", N[saN], N[d1]);
  route("quai-sud", "Route du Môle", "Port-Saint-Clair", quai, d1, [[7060, 2640], [6930, 2900]], PETITE);
  pont("pont-salines", "Pont des Salines", d1, d2, -1);
  route("salines-entree", "Route des Salines", "Salines", d2, saN, [], R);
  const [sa1, sa2] = village("village-salin", "Port-Salin", "Rue des Paludiers", "Port-Salin", [8720, 5880], [9080, 6010]);
  route("salines-nord", "Route de Port-Salin", "Salines", saN, sa1, [], R);
  route("salines-est", "Route du Phare", "Salines", sa2, saE, [[9750, 6080]], R);
  route("salines-sud", "Digue du Large", "Salines", saE, saS, [[10560, 7150], [10020, 7820]], R);
  route("salines-levee", "Levée des Salines", "Salines", sa2, saS, [[9130, 6640], [9180, 7300]], R);
  route("salines-mulons", "Route des Mulons", "Salines", saS, saO, [[8650, 7960], [7930, 7700]], R);
  route("salines-ouest", "Digue de l'Ouest", "Salines", saO, saN, [[7480, 6050]], R);
  const d3 = culee("Culée d'Ambre", N[amb], N[saO]), d4 = culee("Culée des Vannes", N[saO], N[amb]);
  route("anse-pont", "Route de l'Anse", "Grand Sud — Littoral", amb, d3, [], R);
  pont("pont-ambre", "Pont d'Ambre", d3, d4, 1);
  route("vannes-pont", "Route des Vannes", "Salines", d4, saO, [], R);
  route("coteaux-anse", "Route de l'Anse d'Ambre", "Grand Sud — Coteaux", s3, amb, [[4500, 7700]], PETITE);

  // ===== Landes du Couchant : Montorage, Col des Vents, côte de l'Ouest, Cap Gris ; A3 du nord au sud =====
  const w1 = noeud("Échangeur de Montorage (A3)", -7250, -560), w2 = noeud("Échangeur des Landes (A3)", -7720, 1350);
  const k1 = culee("Culée de la Porte Ouest", N[20], N[w1]), k2 = culee("Culée du Couchant", N[w1], N[20]);
  const x1 = noeud("Échangeur d'Ocrelune (A3)", -8420, 6420), x2 = noeud("Échangeur des Mesas (A3)", -6650, 8480);
  const k3 = culee("Culée des Landes", N[w2], N[x1]), k4 = culee("Culée d'Ocrelune", N[x1], N[w2]);
  const k5 = culee("Culée des Mesas", N[x2], N[s0]), k6 = culee("Culée des Moulins", N[s0], N[x2]);
  route("a3-porte", "Autoroute A3 (Porte Ouest)", "Autoroute A3", 20, k1, [], A);
  pont("a3-pont-couchant", "Viaduc du Couchant (A3)", k1, k2, -1, true);
  route("a3-montorage", "Autoroute A3 (Montorage)", "Autoroute A3 — Landes", k2, w1, [], { ...A, rayonVise: 260 });
  route("a3-landes", "Autoroute A3 (Landes)", "Autoroute A3 — Landes", w1, w2, [[-7330, 420]], { ...A, rayonVise: 260 });
  route("a3-sud-landes", "Autoroute A3 (Landes Sud)", "Autoroute A3 — Landes", w2, k3, [], A);
  pont("a3-pont-mesas", "Grand Pont des Mesas (A3)", k3, k4, 1, true);
  route("a3-ocrelune", "Autoroute A3 (Ocrelune)", "Autoroute A3 — Mesas", k4, x1, [], A);
  route("a3-mesas", "Autoroute A3 (Mesas)", "Autoroute A3 — Mesas", x1, x2, [[-8420, 7450], [-7650, 8330]], A);
  route("a3-sud-mesas", "Autoroute A3 (Mesas Sud)", "Autoroute A3 — Mesas", x2, k5, [], A);
  pont("a3-pont-moulins", "Viaduc des Moulins (A3)", k5, k6, 1, true);
  route("a3-moulins", "Autoroute A3 (Moulins)", "Autoroute A3 — Grand Sud", k6, s0, [], A);
  route("a3-etang", "Autoroute A3 (Étang)", "Autoroute A3 — Grand Sud", s0, s1, [[-1800, 7500]], A);

  const M = damier("ville4-", "Montorage", [-8480, -8200, -7920], [-980, -700, -420], ["Rue des Ardoises", "Grand-Rue", "Rue des Tisserands"], ["Rue Haute", "Cours du Beffroi", "Rue Basse"], 8, [1, 1]);
  feux.push(M[1][1]);
  route("montorage-est", "Avenue de Montorage", "Montorage — Entrée est", w1, M[2][1], [[-7560, -640]], { largeur: 10.2, vmax: 70 });
  route("montorage-sud", "Route des Bruyères", "Landes du Couchant", M[1][2], w2, [[-8280, 200], [-8160, 900]], R);
  const colV = noeud("Col des Vents", -9760, -1450);
  route("col-vents-est", "Montée du Col des Vents", "Col des Vents", M[0][1], colV, t.lacets(N[M[0][1]], N[colV], 6, 170), { ...PETITE, importance: 2 });
  const [gr1, gr2] = village("village-grisaille", "Port-Grisaille", "Rue du Ressac", "Port-Grisaille", [-10900, -1050], [-10960, -680]);
  route("col-vents-ouest", "Descente de Port-Grisaille", "Col des Vents", colV, gr1, t.lacets(N[colV], N[gr1], 4, 130), { ...PETITE, importance: 2 });
  const [to1, to2] = village("village-tourbieres", "Les Tourbières", "Rue des Tourbières", "Les Tourbières", [-7850, -2900], [-7760, -3270]);
  route("landes-nord", "Route des Tourbières", "Landes du Couchant", M[1][0], to1, [[-8160, -1600], [-7960, -2250]], R);
  const nw = noeud("Pointe des Embruns", -9500, -4720), cg = noeud("Cap Gris", -6950, -5750);
  route("landes-embruns", "Route de la Pointe", "Landes du Couchant", to2, nw, [[-8250, -3800], [-8850, -4450]], R);
  route("landes-cap", "Route du Cap Gris", "Cap Gris", to2, cg, [[-7450, -4000], [-7250, -4900]], R);
  route("corniche-couchant", "Corniche du Couchant", "Corniche du Couchant", nw, gr1, [[-10350, -4250], [-10780, -3300], [-10980, -2150]], R);
  route("corniche-landes", "Route des Falaises", "Corniche du Couchant", gr2, w2, [[-10900, 150], [-10450, 1150], [-9500, 1750], [-8500, 1600]], R);
  route("piste-couchant", "Piste des Crêtes du Couchant", "Piste du Couchant (Terre)", nw, colV, [[-9750, -4000], [-9350, -3500], [-9800, -3050], [-9400, -2550], [-9850, -2150]], { largeur: 6, voies: 1, vmax: 65, surface: "terre", importance: 5 });
  const rg = parNom("Roche-Grise (ouest)"), k7 = culee("Culée du Cap Gris", N[cg], N[rg]), k8 = culee("Culée de Roche-Grise Ouest", N[rg], N[cg]);
  route("cap-gris-pont", "Route du Détroit", "Cap Gris", cg, k7, [], PETITE);
  pont("pont-detroit", "Pont du Détroit", k7, k8, 1);
  route("roche-grise-ouest", "Route du Détroit (est)", "Massif du Nord", k8, rg, [], PETITE);

  // ===== Mesas : Ocrelune, tables boisées à tête ocre =====
  const e0 = noeud("Porte Rouge", -6850, 6080), anse = parNom("Anse des Mouettes"), k9 = culee("Culée des Mouettes", { x: N[anse].x - 330, z: N[anse].z + 20 }, N[e0]), k10 = culee("Culée de la Porte Rouge", N[e0], N[k9]);
  route("mouettes-pont", "Route du Bac", "Île aux Mouettes", anse, k9, [[N[anse].x - 170, N[anse].z - 90], [N[anse].x - 330, N[anse].z + 10]], { ...PETITE, largeur: 8 });
  pont("pont-mouettes", "Pont des Mouettes", k9, k10, -1);
  route("porte-rouge", "Route de la Porte Rouge", "Mesas", k10, e0, [], R);
  const [oc1, oc2] = village("village-ocrelune", "Ocrelune", "Rue des Ocres", "Ocrelune", [-7260, 6850], [-7600, 7010]);
  route("mesas-nord", "Route d'Ocrelune", "Mesas", e0, oc1, [[-6950, 6480]], R);
  route("mesas-ouest", "Défilé d'Ocrelune", "Mesas", oc2, x1, [[-8020, 6850]], R);
  route("mesas-est", "Route des Mesas", "Mesas", oc1, x2, [[-6780, 7350], [-6550, 7900]], R);
  route("mesas-falaises", "Corniche Rouge", "Mesas — Littoral", x1, x2, [[-9250, 6750], [-9480, 7500], [-9050, 8350], [-8200, 8980], [-7250, 9080]], R);
  route("piste-mesas", "Piste des Mesas", "Piste des Mesas (Terre)", oc2, x2, [[-7800, 7480], [-7380, 7680], [-7520, 8000], [-7050, 8080]], { largeur: 6, voies: 1, vmax: 65, surface: "terre", importance: 5 });

  // ===== Bois-Noir : tour du massif, col des Aiguilles, lac Noir =====
  const n0 = noeud("Porte du Bois-Noir", 7060, -6420), nO = noeud("Rive du Lac Noir", 4720, -7800), nN = noeud("Anse du Nord", 6400, -10060), nE = noeud("Pointe des Brumes", 9420, -8520);
  const pointe = parNom("Pointe du Lac"), j1 = culee("Culée de la Pointe", N[pointe], N[n0]), j2 = culee("Culée du Bois-Noir", N[n0], N[pointe]);
  route("pointe-nord", "Route du Passage", "Lac Bleu", pointe, j1, [], PETITE);
  pont("pont-bois-noir", "Pont du Bois-Noir", j1, j2, 1);
  route("bois-noir-entree", "Route du Bois-Noir", "Bois-Noir", j2, n0, [], R);
  const [bn1, bn2] = village("village-boisnoir", "Sombreval", "Rue des Scieurs", "Sombreval", [6480, -6880], [6130, -7010]);
  route("bois-noir-sud", "Route de Sombreval", "Bois-Noir", n0, bn1, [], R);
  route("lac-noir", "Route du Lac Noir", "Lac Noir", bn2, nO, [[5450, -7250]], R);
  route("bois-noir-ouest", "Tour du Lac Noir", "Lac Noir", nO, nN, [[4650, -8650], [5000, -9450], [5650, -9900]], R);
  route("bois-noir-nord", "Corniche des Brumes", "Bois-Noir", nN, nE, [[7300, -10190], [8300, -9900], [9100, -9250]], R);
  route("bois-noir-est", "Route des Brumes", "Bois-Noir", nE, n0, [[9350, -7700], [8750, -6900], [7900, -6450]], R);
  const colA = noeud("Col des Aiguilles", 7050, -8560);
  route("aiguilles-sud", "Montée des Aiguilles", "Col des Aiguilles", bn1, colA, t.lacets(N[bn1], N[colA], 8, 230), { ...PETITE, importance: 2 });
  route("aiguilles-nord", "Descente des Aiguilles", "Col des Aiguilles", colA, nN, t.lacets(N[colA], N[nN], 6, 200), { ...PETITE, importance: 2 });
  route("speciale-aiguilles", "Spéciale des Brumes", "Spéciale des Brumes (Gravier)", nE, colA, t.lacets(N[nE], N[colA], 9, 210), { largeur: 7, vmax: 90, surface: "gravier", importance: 4 });
  const nl = parNom("Culée du Massif Nord"), j3 = culee("Culée des Crêtes", { x: N[nl].x + 900, z: -6500 }, N[nO]), j4 = culee("Culée du Lac Noir", N[nO], N[j3]);
  route("massif-est", "Route des Alpages", "Massif du Nord", nl, j3, [[N[nl].x + 500, -6200], [N[nl].x + 1200, -6420]], R);
  pont("pont-lac-noir", "Pont des Alpages", j3, j4, 1);
  route("lac-noir-pont", "Route de la Rive", "Lac Noir", j4, nO, [], R);

  return {
    axes: [
      ["a2-rade", "a2-pont-rade", "a2-etang", "a2-plaine", "a2-coteaux", "a2-est", "a2-pont-plage", "a2-plage"],
      ["a3-porte", "a3-pont-couchant", "a3-montorage", "a3-landes", "a3-sud-landes", "a3-pont-mesas", "a3-ocrelune", "a3-mesas", "a3-sud-mesas", "a3-pont-moulins", "a3-moulins", "a3-etang"],
    ],
    feux, villes, villages,
    semis: [
      { x: N[s2].x + 260, z: N[s2].z + 330, r: 260, n: 9, style: "hangar" }, { x: N[w1].x + 180, z: N[w1].z + 330, r: 230, n: 7, style: "hangar" }, { x: N[sa1].x + 40, z: N[sa1].z - 160, r: 170, n: 6, style: "hangar" },
      { x: N[ga2].x + 60, z: N[ga2].z - 90, r: 200, n: 8, style: "maison" }, { x: N[gr1].x + 150, z: N[gr1].z, r: 210, n: 8, style: "maison" }, { x: N[oc1].x + 90, z: N[oc1].z + 60, r: 220, n: 8, style: "maison" },
      { x: N[vi1].x, z: N[vi1].z - 60, r: 210, n: 7, style: "maison" }, { x: N[bn1].x, z: N[bn1].z + 80, r: 220, n: 8, style: "maison" }, { x: N[nN].x, z: N[nN].z, r: 200, n: 6, style: "maison" },
      { x: N[amb].x - 60, z: N[amb].z, r: 200, n: 6, style: "maison" }, { x: N[cg].x, z: N[cg].z, r: 220, n: 6, style: "maison" }, { x: N[saS].x, z: N[saS].z, r: 200, n: 6, style: "maison" }, { x: N[du].x, z: N[du].z, r: 190, n: 6, style: "maison" },
    ],
    phares: [{ x: N[saE].x + 85, z: N[saE].z + 30 }, { x: N[cap].x + 80, z: N[cap].z + 50 }, { x: N[nw].x - 70, z: N[nw].z - 75 }],
  };
}

type Cote = 1 | -1;
/** Équipements : tronçon, position le long du tronçon (0 à 1), côté. */
export const EQUIPEMENTS_LOINTAINS = {
  stations: [
    ["st-belrive", "Station de Belrive", "belrive-rocade", 0.5, 1.83, 1], ["st-moulins", "Aire de l'Étang (A3)", "a3-etang", 0.5, 1.9, 1], ["st-coteaux", "Aire des Coteaux (A2)", "a2-coteaux", 0.5, 1.92, -1],
    ["st-salines", "Station des Salines", "salines-est", 0.5, 1.88, 1], ["st-montorage", "Station de Montorage", "montorage-est", 0.5, 1.86, -1], ["st-landes", "Aire des Landes (A3)", "a3-landes", 0.45, 1.93, 1],
    ["st-couchant", "Relais du Couchant", "corniche-couchant", 0.6, 2.0, 1], ["st-mesas", "Station d'Ocrelune", "mesas-est", 0.4, 1.89, -1], ["st-boisnoir", "Relais du Bois-Noir", "bois-noir-est", 0.8, 1.95, 1], ["st-lacnoir", "Station du Lac Noir", "bois-noir-ouest", 0.3, 1.97, -1],
  ] as [string, string, string, number, number, Cote][],
  relais: [
    ["rel-belrive", "Halle de Belrive", "belrive-rocade", 0.72, 1.25, -1], ["rel-galet", "Criée de Port-Galet", "littoral-galet", 0.2, 1.35, 1], ["rel-moulins", "Minoterie des Moulins", "etang-ouest", 0.12, 1.35, -1],
    ["rel-ble", "Silos de Grand-Pré", "plaine-est", 0.4, 1.3, 1], ["rel-vigne", "Caves de la Vigneraie", "route-vigneraie", 0.7, 1.4, -1], ["rel-salin", "Magasin à Sel", "salines-nord", 0.5, 1.45, 1], ["rel-mulons", "Cabane des Mulons", "salines-mulons", 0.4, 1.5, -1],
    ["rel-montorage", "Dépôt de Montorage", "montorage-sud", 0.4, 1.45, 1], ["rel-tourbe", "Tourbière du Couchant", "landes-embruns", 0.4, 1.55, -1], ["rel-grisaille", "Conserverie de Port-Grisaille", "corniche-landes", 0.15, 1.6, 1], ["rel-capgris", "Sémaphore du Cap Gris", "landes-cap", 0.8, 1.6, 1],
    ["rel-ocre", "Moulin à Ocre", "mesas-nord", 0.5, 1.5, -1], ["rel-rouge", "Bivouac de la Corniche Rouge", "mesas-falaises", 0.5, 1.6, 1], ["rel-scierie", "Scierie de Sombreval", "lac-noir", 0.35, 1.55, -1], ["rel-brumes", "Refuge des Brumes", "bois-noir-nord", 0.6, 1.65, 1], ["rel-aiguilles", "Chalet des Aiguilles", "aiguilles-sud", 0.8, 1.7, 1],
  ] as [string, string, string, number, number, Cote][],
  /** Enseignes ouvertes hors du réseau BD, qui complète seul les vides ensuite. */
  garages: ["moto", "boulon", "moto", "virage", "moto", "douze", "moto", "bielle"] as const,
  /** Genre, identifiant, nom, difficulté, aire stabilisée, tronçons essayés dans l'ordre. Côté imposé en ville : le terrain derrière reste libre pour le bâtiment. */
  lieux: [
    ["gare", "gare-belrive", "Gare de Belrive", 1.25, false, [["ville3-e01", 0.5, -1]]], ["mairie", "mairie-belrive", "Hôtel de ville de Belrive", 1.25, false, [["ville3-e03", 0.5, -1]]],
    ["hopital", "hopital-belrive", "Clinique des Arcades", 1.25, false, [["ville3-s32", 0.5, -1]]], ["cinema", "cinema-belrive", "Théâtre des Arcades", 1.25, false, [["ville3-s21", 0.5], ["ville3-s22", 0.5]]], ["marche", "marche-belrive", "Marché du Lavoir", 1.25, false, [["ville3-s31", 0.5]]],
    ["hotel", "hotel-belrive", "Hôtel des Embruns", 1.25, false, [["ville3-e22", 0.5], ["ville3-e21", 0.5]]], ["supermarche", "supermarche-belrive", "Supermarché du Grand Sud", 1.3, false, [["etang-est", 0.85], ["route-vigneraie", 0.3]]],
    ["port", "port-galet", "Port de Port-Galet", 1.35, false, [["littoral-galet", 0.35], ["etang-ouest", 0.9]]], ["quartier", "grandpre", "Hameau de Grand-Pré", 1.3, false, [["plaine-ouest", 0.25], ["plaine-est", 0.2]]], ["restaurant", "vigneraie", "Table de la Vigneraie", 1.4, false, [["route-vigneraie", 0.85], ["dunes-vigneraie", 0.6]]],
    ["plage", "ambre", "Plage d'Ambre", 1.4, true, [["littoral-ambre", 0.4], ["littoral-dunes", 0.7]]], ["panorama", "coteaux", "Balcon des Coteaux", 1.45, true, [["cap-anse", 0.4], ["coteaux-anse", 0.6]]],
    ["phare", "salines", "Phare des Salines", 1.5, true, [["salines-est", 0.85], ["salines-sud", 0.2]]], ["plage", "large", "Plage du Large", 1.5, true, [["salines-sud", 0.32, -1], ["salines-ouest", 0.5]]],
    ["gare", "gare-montorage", "Gare de Montorage", 1.4, false, [["ville4-e02", 0.5, -1]]], ["mairie", "mairie-montorage", "Mairie de Montorage", 1.4, false, [["ville4-e22", 0.5, 1]]], ["ecole", "ecole-montorage", "École des Tisserands", 1.4, false, [["ville4-e21", 0.5, 1]]],
    ["pharmacie", "pharmacie-montorage", "Pharmacie du Beffroi", 1.4, false, [["ville4-s01", 0.5], ["ville4-s02", 0.5]]], ["refuge", "vents", "Refuge du Col des Vents", 1.6, true, [["col-vents-est", 0.85], ["col-vents-ouest", 0.2], ["col-vents-ouest", 0.6]]],
    ["port", "grisaille", "Port de Port-Grisaille", 1.6, false, [["corniche-landes", 0.08], ["corniche-couchant", 0.92]]], ["panorama", "falaises", "Belvédère des Falaises", 1.6, true, [["corniche-couchant", 0.4], ["corniche-landes", 0.5]]],
    ["quartier", "ocrelune", "Hameau d'Ocrelune", 1.5, false, [["mesas-ouest", 0.4], ["mesas-nord", 0.7]]], ["panorama", "mesas", "Balcon des Mesas", 1.55, true, [["mesas-falaises", 0.3], ["mesas-falaises", 0.7]]],
    ["hotel", "lacnoir", "Auberge du Lac Noir", 1.55, false, [["lac-noir", 0.75], ["bois-noir-ouest", 0.15]]], ["refuge", "aiguilles", "Refuge des Aiguilles", 1.7, true, [["aiguilles-nord", 0.2], ["aiguilles-sud", 0.6], ["aiguilles-nord", 0.7]]], ["plage", "brumes", "Grève des Brumes", 1.65, true, [["landes-cap", 0.59, 1], ["bois-noir-nord", 0.3]]],
  ] as [string, string, string, number, boolean, [string, number, (1 | -1)?][]][],
  departs: [
    ["belrive", "Belrive", "ville3-e12", 0.3, "Belrive"], ["a2", "Autoroute A2", "a2-plaine", 0.15, "Autoroute A2 — Grand Sud"], ["a3", "Autoroute A3", "a3-landes", 0.15, "Autoroute A3 — Landes"], ["salines", "Levée des Salines", "salines-levee", 0.2, "Salines"], ["coteaux", "Spéciale des Coteaux", "speciale-coteaux", 0.1, "Spéciale des Coteaux (Gravier)"],
    ["montorage", "Montorage", "ville4-e12", 0.3, "Montorage"], ["col-vents", "Col des Vents", "col-vents-est", 0.1, "Col des Vents"], ["corniche-couchant", "Corniche du Couchant", "corniche-couchant", 0.3, "Corniche du Couchant"], ["mesas", "Corniche Rouge", "mesas-falaises", 0.2, "Mesas — Littoral"], ["aiguilles", "Col des Aiguilles", "aiguilles-sud", 0.1, "Col des Aiguilles"], ["lac-noir", "Lac Noir", "bois-noir-ouest", 0.2, "Lac Noir"],
  ] as [string, string, string, number, string][],
};
