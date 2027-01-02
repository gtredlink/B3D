// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Gabarit d'une moto : la fiche (style, catégorie, architecture, cotes) traduite en silhouette, mécanique et ergonomie. */
import type { FicheMoto } from "./motos.ts";
import { ALU, CHROME, NOIRMAT, OR, anodise, mat, matiere, peinture, type Matiere, type P3 } from "./motoFormes.ts";
import { portraitMoto, type Jante } from "./motoPortraits.ts";

export type Genre = "naked" | "sport" | "retro" | "scrambler" | "trail" | "sm" | "custom" | "gt";
export type Arch = "mono" | "twin" | "vtwin" | "ltwin" | "triple" | "quatre" | "v4" | "boxer" | "flat6" | "elec";
export type Pot = "ventre" | "court" | "long" | "megaphone" | "custom" | "haut" | "selle" | "double" | "aucun";

export interface Gabarit {
  f: FicheMoto;
  genre: Genre;
  /** Sous-style qui départage les modèles d'un même genre. */
  variante: string;
  arch: Arch;
  air: boolean;
  cyl: number;
  /** 0 (125) à 1 (grosse cylindrée) : volume des habillages. */
  gros: number;
  zAv: number; zAr: number; rAv: number; rAr: number; eps: number;
  hPiv: number; zPiv: number;
  /** Longueur de fourche du pivot à l'axe, écartement des tubes. */
  L: number; xT: number;
  lAv: number; lAr: number;
  /** Hauteur de selle, avant du réservoir, nez de selle, pointe arrière. */
  hs: number; zT: number; zS: number; zQ: number; hQ: number;
  /** Vilebrequin. */
  yC: number; zC: number;
  inv: boolean; rayons: boolean; branches: number; paires: boolean; crampons: boolean;
  disques: number; rDisque: number;
  /** Côté du disque avant quand il est seul (-1 : gauche, par défaut). Frette pleine percée de trous ronds au lieu de branches. */
  coteDisque?: 1 | -1; fretteAjouree?: boolean;
  /** Dessin des bâtons propre au modèle (voir motoPortraits.ts), à la place de `branches` et `paires`. */
  dessinJante?: Jante;
  /** Teintes mécaniques propres au modèle : araignées de disque, étriers, bras oscillant, couronne, platines, fourreaux bas. */
  teintes?: { frette?: Matiere; etrier?: Matiere; bras?: Matiere; couronne?: Matiere; platine?: Matiere; fourreau?: Matiere; lisere?: Matiere };
  /** Jante arrière d'une autre teinte, disque arrière sur une classique, rétroviseurs du guidon (ronds sur tige haute ; hauteur 0 : portés par le carénage), ancrages (y, z) des deux amortisseurs, recul de l'attache avant des platines. */
  janteAr?: Matiere; disqueAr?: boolean; retros?: { rond: boolean; h: number }; amorto?: { haut: [number, number]; bas: [number, number] }; platine?: number;
  /** Machine d'avant-guerre : arrière sans suspension (axe tenu par le cadre), fourche à parallélogramme et freins à tambour. */
  rigide?: boolean; parallelogramme?: boolean;
  /** Maxi-scooter : position assise jambes devant sur marchepieds, sans platines moto ni sélecteur. */
  scooter?: boolean;
  /** Boîte robotisée : ni levier d'embrayage ni sélecteur. */
  robotisee?: boolean;
  /** Monobras à gauche ou à droite, quand le modèle en a un. */
  monobras?: boolean;
  /** Côté forcé ; sans lui, à droite pour les flats à cardan, à gauche pour les autres. */
  monobrasDroite?: boolean;
  cadre: "treillis" | "perimetrique" | "berceau" | "poutre";
  pot: Pot;
  /** Moteur deux temps : chambres de détente. */
  deuxTemps: boolean;
  /** Soufflets de caoutchouc sur la fourche ; arc du garde-boue avant quand il diffère de celui du genre. */
  soufflets: boolean; arcGardeBoue?: [number, number];
  /** Valises et top-case montés. */
  bagages: boolean;
  transmission: "chaine" | "courroie" | "cardan" | "moyeu";
  /** 1 : central ; 2 : paire suivie par le bras ; 0 : dessiné par l'habillage (combiné latéral unique). */
  amortisseurs: 0 | 1 | 2;
  bassin: [number, number]; poignee: P3; pied: P3; reach: number; couche: number;
  C: { corps: Matiere; accent: Matiere; jante: Matiere; cadre: Matiere; moteur: Matiere; carter: Matiere; fourche: Matiere; selle: Matiere; pot: Matiere; collecteur: Matiere; ressort: Matiere };
}

const borne = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const sombre = (c: number) => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11 < 70;

/** Deux-temps carénés des années 90 : sportives quelle que soit leur catégorie au catalogue. */
export const NINETIES = new Set(["martinet125", "colibri125", "crecerelle250"]);

/** Gabarit complet : celui du genre, puis les corrections du portrait. */
export function gabarit(f: FicheMoto): Gabarit {
  const G = gabaritCommun(f);
  portraitMoto(f.id)?.reglage?.(G);
  return G;
}

/** Roadsters des années 2000 : fourche classique, cadre noir ou aluminium. */
const CLASSIQUES_NUS = new Set(["nobushi600", "guepier600", "fauvette650"]);

function gabaritCommun(f: FicheMoto): Gabarit {
  const v = f.visuel, st = v.style, a = f.architecture.toLowerCase(), cat = f.categorie.toLowerCase(), nom = f.nom.toLowerCase();
  const elec = !!f.electrique || a.includes("lectri");
  const cyl = elec ? 0 : Number((/(?<![\w])(\d[\s\u00a0\u202f]\d{3}|\d{3,4})(?!\d)/.exec(f.architecture)?.[1] ?? "600").replace(/\D/g, ""));
  const arch: Arch = elec ? "elec" : a.includes("v4") ? "v4" : a.includes("flat") ? "flat6" : a.includes("boxer") ? "boxer" : a.includes("v-twin") ? (st === "custom" ? "vtwin" : "ltwin")
    : a.includes("mono") ? "mono" : a.includes("twin") ? "twin" : a.includes("3 cyl") ? "triple" : "quatre";

  let genre: Genre = "naked", variante: string = st;
  if (st === "125") { if (cat.includes("sport") || NINETIES.has(f.id)) { genre = "sport"; variante = "petite"; } }
  else if (st === "supermotard") { genre = "sm"; variante = cat.includes("terrain") ? "enduro" : arch === "ltwin" ? "hyper" : "sm"; }
  else if (st === "retro500") { genre = "retro"; variante = cat.includes("caf") ? "cafe" : arch === "twin" ? "twin" : "mono"; }
  else if (st === "roadster") variante = arch === "ltwin" && f.id !== "roadster" ? "italien" : "roadster";
  else if (st === "trail") { if (cat.includes("scrambler")) genre = "scrambler"; else { genre = "trail"; variante = arch === "boxer" ? "gs" : nom.includes("rallye") ? "rallye" : "adv"; } }
  else if (st === "custom") { genre = "custom"; variante = f.masse > 300 ? "tourer" : cyl < 1000 ? "bobber" : "cruiser"; }
  else if (st === "triple") variante = f.id === "guepard" ? "street" : "triple";
  else if (st === "supersport") { genre = "sport"; variante = arch === "triple" ? "trois" : "supersport"; }
  else if (st === "sportive") { genre = "sport"; variante = cat.includes("gt") ? "hyper" : a.includes("compresseur") ? "compresseur" : "sportive"; }
  else if (st === "r1") genre = "sport";
  else if (st === "v4") { if (cat.includes("gt")) { genre = "gt"; variante = "sport-gt"; } else genre = "sport"; }
  else if (st === "gt") { genre = "gt"; variante = arch === "flat6" ? "bagger" : nom.includes("xr") ? "crossover" : "gt"; }
  else if (st === "electrique") { if (f.masse > 240) { genre = "sport"; variante = "elec"; } else variante = f.masse < 160 ? "elec-petite" : "elec"; }
  // Modèles à silhouette spécifique.
  if (f.id === "gerfaut") { genre = "trail"; variante = "multi"; }
  if (f.id === "hibou") { genre = "custom"; variante = "cruiser"; }
  if (f.id === "mammouth") { genre = "custom"; variante = "muscle"; }
  // Scrambler italien : châssis de roadster (treillis, fourche inversée, bâtons), pas la mécanique chromée des classiques.
  if (f.id === "vagabonde") { genre = "naked"; variante = "ducale"; }

  const id = f.id;
  const sport = genre === "sport", zAr = f.cgArriere, zAv = zAr - f.empattement, eps = f.angleColonne;
  const hPiv = st === "supermotard" || st === "trail" ? 0.94 : st === "sportive" || st === "supersport" || st === "r1" || st === "v4" ? 0.83 : st === "custom" ? (f.id === "mammouth" ? 0.9 : 0.88) : 0.88;
  const zPiv = zAv + (hPiv - f.rayonAvant) * Math.tan(eps);
  const gros = borne((f.masse - 125) / 130, 0, 1.25);
  const petite = st === "125" || variante === "elec-petite";

  const lAv = genre === "custom" ? (variante === "muscle" ? 0.115 : variante === "bobber" ? 0.115 : 0.125) : genre === "retro" ? 0.1 : genre === "trail" || genre === "scrambler" ? 0.105 : genre === "sm" ? (variante === "enduro" ? 0.09 : 0.115) : petite ? 0.105 : 0.12;
  const lAr = f.id === "hibou" ? 0.145 : genre === "custom" ? (variante === "tourer" ? 0.22 : variante === "muscle" ? 0.255 : variante === "bobber" ? 0.16 : 0.175) : genre === "retro" ? 0.13 : genre === "scrambler" ? 0.15 : genre === "trail" ? (variante === "gs" ? 0.17 : variante === "multi" ? 0.19 : 0.15)
    : genre === "sm" ? (variante === "enduro" ? 0.12 : variante === "hyper" ? 0.18 : 0.15) : petite ? (id === "crecerelle250" ? 0.15 : 0.135) : sport ? (f.id === "busard" ? 0.2 : f.id === "sportive" ? 0.2 : f.masse < 190 && cyl < 700 ? 0.18 : 0.195) : genre === "gt" ? (f.id === "cigogne" ? 0.22 : 0.19) : 0.18;

  const hs = f.id === "hibou" ? 0.66 : genre === "custom" ? (variante === "muscle" ? 0.66 : variante === "bobber" ? 0.70 : 0.72) : genre === "sm" ? (variante === "enduro" ? 0.94 : variante === "hyper" ? 0.89 : 0.90) : genre === "trail" ? (variante === "rallye" ? 0.90 : variante === "adv" ? 0.845 : f.id === "mouflon" ? 0.87 : f.id === "gerfaut" ? 0.85 : 0.86)
    : genre === "retro" ? (id === "hirondelle" ? 0.805 : id === "alouette350" ? 0.8 : 0.785) : sport ? (variante === "petite" ? 0.79 : f.id === "libellule_400" ? 0.80 : f.id === "busard" ? 0.80 : f.id === "panigale_v4" ? 0.83 : f.id === "r1_cp4" ? 0.835 : f.id === "daytona" ? 0.83 : 0.82)
    : genre === "naked" ? (id === "etincelle" ? 0.77 : id === "electrique" ? 0.79 : id === "grue" ? 0.84 : st === "125" ? 0.8 : variante === "street" ? 0.835 : variante === "italien" ? 0.82 : st === "triple" ? (id === "triple" ? 0.82 : 0.83) : 0.805)
    : id === "cigogne" ? 0.75 : 0.805;
  const inv = id !== "martinet125" && !CLASSIQUES_NUS.has(id) && !(genre === "retro" || genre === "custom" || genre === "scrambler" || st === "mt" || (st === "125" && genre === "naked") || variante === "bagger" || variante === "elec-petite");
  const rayons = (genre === "retro" || genre === "scrambler" || (genre === "sm" && variante !== "hyper") || (genre === "trail" && variante !== "adv") || (genre === "custom" && variante !== "tourer")) && f.id !== "gerfaut" && f.id !== "mono500" && f.id !== "alouette350" && f.id !== "fleetway";
  let pot: Pot = elec ? "aucun" : genre === "custom" ? "custom" : genre === "retro" ? "megaphone" : genre === "scrambler" || genre === "trail" ? "haut" : genre === "sm" ? (variante === "hyper" ? "selle" : "haut")
    : genre === "gt" ? "double" : st === "mt" || st === "v4" ? "ventre" : variante === "petite" ? "court" : variante === "trois" ? "selle" : variante === "hyper" ? "double" : st === "roadster" || st === "sportive" ? "long" : "court";
  if (f.id === "sportive") pot = "court";
  if (f.id === "daytona") pot = "ventre";
  if (f.id === "grue") pot = "long";
  if (f.id === "guepier600" || f.id === "primadonna") pot = "selle";
  if (f.id === "vagabonde" || f.id === "aspic") pot = "court";
  const cadre: Gabarit["cadre"] = id === "nobushi600" || id === "guepier600" || genre === "retro" || genre === "custom" || genre === "scrambler" || (genre === "sm" && variante !== "hyper") || (st === "125" && genre === "naked") ? "berceau"
    : sport || genre === "gt" || st === "triple" || (genre === "trail" && variante !== "gs") ? "perimetrique" : "treillis";

  // Ergonomie : bassin (hauteur, z), poignée dans le repère de la fourche, repose-pied dans celui de la caisse.
  const zC = -0.09 - (f.empattement - 1.4) * 0.4 + (arch === "ltwin" ? (f.id === "vagabonde" ? 0.09 : 0.06) : arch === "v4" ? 0.02 : variante === "enduro" ? 0.015 : 0); // cylindre avant couché : bloc reculé pour laisser passer la roue
  const ergo: Record<Genre, { b: [number, number]; p: P3; pied: P3; reach: number; couche: number }> = {
    naked: { b: [hs + 0.115, 0.31], p: [0.335, 0.135, 0.105], pied: [0.2, 0.43, 0.27], reach: 0.555, couche: 0.36 },
    sport: { b: [hs + 0.115, 0.3], p: [0.27, 0.015, 0.1], pied: [0.195, 0.5, 0.35], reach: 0.535, couche: 0.3 },
    retro: { b: [hs + 0.115, 0.3], p: [0.33, 0.16, 0.12], pied: [0.21, 0.38, 0.17], reach: 0.55, couche: 0.3 },
    scrambler: { b: [hs + 0.115, 0.3], p: [0.38, 0.17, 0.1], pied: [0.21, 0.39, 0.18], reach: 0.55, couche: 0.28 },
    trail: { b: [hs + 0.115, 0.3], p: [0.39, 0.16, 0.09], pied: [0.215, 0.41, 0.2], reach: 0.55, couche: 0.24 },
    sm: { b: [hs + 0.115, 0.22], p: [0.39, 0.14, 0.08], pied: [0.2, 0.45, 0.2], reach: 0.54, couche: 0.26 },
    custom: { b: [hs + 0.105, 0.36], p: [0.39, 0.2, 0.26], pied: [0.24, 0.34, zC - 0.26], reach: 0.56, couche: 0.12 },
    gt: { b: [hs + 0.115, 0.32], p: [0.34, 0.19, 0.17], pied: [0.215, 0.41, 0.22], reach: 0.55, couche: 0.22 },
  };
  const e = ergo[genre];
  if (variante === "tourer" || variante === "bagger") e.p = [0.4, 0.2, 0.3];
  if (variante === "cafe") { e.p = [0.27, 0.02, 0.1]; e.pied = [0.2, 0.46, 0.33]; e.reach = 0.535; }
  if (variante === "bagger") { e.b = [hs + 0.105, 0.36]; e.pied = [0.25, 0.3, zC - 0.06]; }
  if (f.id === "coyote") { e.p = [0.35, 0.13, 0.19]; e.pied = [0.21, 0.33, 0.04]; }
  if (f.id === "mammouth") { e.p = [0.37, 0.12, 0.22]; e.pied = [0.25, 0.32, zC - 0.24]; }
  if (f.id === "custom") { e.pied = [0.24, 0.34, zC - 0.2]; }
  if (f.id === "grue" || f.id === "gerfaut") { e.p = [0.35, 0.22, 0.13]; }
  if (variante === "hyper" && sport || variante === "sport-gt") e.p = [0.29, 0.08, 0.12];
  if (variante === "ducale") { e.p = [0.385, 0.17, 0.11]; e.pied = [0.205, 0.4, 0.2]; e.couche = 0.27; }
  if (id === "hirondelle") { e.p = [0.35, 0.19, 0.13]; e.reach = 0.555; }
  else if (id === "alouette350") { e.p = [0.36, 0.15, 0.125]; e.pied = [0.21, 0.39, 0.18]; }
  else if (id === "mono500") { e.p = [0.29, 0.045, 0.1]; e.pied = [0.2, 0.42, 0.27]; e.reach = 0.54; } // bracelets relevés, commandes reculées
  else if (id === "bonneville") e.p = [0.35, 0.145, 0.12];
  else if (id === "fleetway") { e.p = [0.355, 0.11, 0.11]; e.pied = [0.205, 0.41, 0.23]; }
  else if (id === "autour") e.p = [0.34, 0.13, 0.105];
  else if (id === "triple") e.p = [0.35, 0.14, 0.105];
  else if (id === "guepard") e.p = [0.335, 0.115, 0.1];
  else if (id === "bourdon") e.p = [0.35, 0.13, 0.105];
  else if (id === "bouquetin") e.p = [0.39, 0.175, 0.085];

  const cafe500 = id === "mono500" || id === "alouette350"; // café racer moderne : mécanique, jantes et échappement noirs
  const corps = peinture(v.couleur), accent = peinture(v.accent);
  const cadreCoul = id === "fauvette650" ? ALU : CLASSIQUES_NUS.has(id) ? NOIRMAT : variante === "street" ? ALU : st === "mt" || variante === "cafe" ? NOIRMAT : st === "roadster" ? peinture(arch === "ltwin" ? 0xb8141c : 0xc23a2c) : variante === "compresseur" ? peinture(v.accent) : variante === "hyper" && genre === "sm" ? peinture(sombre(v.couleur) ? v.accent : v.couleur)
    : cadre === "perimetrique" ? (st === "r1" || st === "supersport" || variante === "gt" || NINETIES.has(id) ? ALU : NOIRMAT) : variante === "elec" && genre === "naked" ? peinture(v.accent) : NOIRMAT;
  const chromes = genre === "retro" || genre === "custom" || genre === "scrambler";
  return {
    f, genre, variante, arch, air: genre === "retro" || genre === "custom" || genre === "scrambler" || arch === "boxer" || variante === "ducale", cyl, gros,
    zAv, zAr, rAv: f.rayonAvant, rAr: f.rayonArriere, eps, hPiv, zPiv, L: (hPiv - f.rayonAvant) / Math.cos(eps), xT: lAv / 2 + (genre === "custom" ? 0.06 : 0.05), lAv, lAr,
    hs, zT: zPiv + 0.07, zS: genre === "sm" ? 0.0 : 0.1,
    zQ: zAr + (variante === "ducale" ? 0.09 : sport ? (variante === "petite" ? 0.17 : id === "pelerin" ? 0.13 : id === "aspic" ? 0.17 : 0.2) : id === "mono500" ? 0.13 : genre === "retro" || genre === "custom" ? 0.24 : st === "mt" ? 0.12 : st === "triple" ? (id === "triple" ? 0.11 : 0.14) : genre === "sm" ? (variante === "hyper" ? 0.13 : 0.1) : variante === "italien" ? 0.15 : st === "125" ? 0.13 : 0.17),
    // Pointe arrière mesurée sur les vrais modèles : 7 à 12 cm au-dessus de la selle, toujours sous le haut du réservoir.
    hQ: hs + (variante === "ducale" ? 0.03 : sport ? (id === "pelerin" ? 0.135 : variante === "petite" ? 0.1 : 0.12) : genre === "naked" ? (variante === "italien" ? 0.08 : st === "125" ? 0.085 : variante === "street" ? 0.1 : 0.09) : genre === "sm" ? (variante === "enduro" ? 0.06 : variante === "hyper" ? 0.09 : 0.045) : 0.05),
    yC: 0.36, zC,
    inv, rayons, branches: variante === "ducale" ? 10 : id === "alouette350" || id === "fleetway" ? 7 : id === "martinet125" || id === "crecerelle250" ? 3 : f.id === "coyote" ? 9 : f.id === "custom" || f.id === "mammouth" ? 5 : st === "mt" || st === "triple" || st === "r1" || variante === "italien" ? 5 : sport ? (variante === "supersport" ? 6 : 5) : genre === "gt" ? 7 : 6, paires: st === "mt" || st === "triple" || st === "r1" || st === "v4" || variante === "italien", crampons: variante === "enduro" || variante === "rallye",
    disques: genre === "retro" && variante !== "cafe" && id !== "fleetway" || genre === "custom" && variante !== "tourer" || genre === "scrambler" || (genre === "sm" && variante !== "hyper") || petite && id !== "crecerelle250" || variante === "ducale" ? 1 : 2, rDisque: genre === "sm" || sport ? 0.16 : petite || genre === "retro" ? 0.145 : 0.152,
    cadre: variante === "cafe" && arch !== "twin" ? "treillis" : cadre, pot, deuxTemps: /2 temps/.test(a), soufflets: id === "hirondelle" || id === "bonneville" || id === "alouette350" || genre === "scrambler", arcGardeBoue: id === "alouette350" ? [-0.8, 0.52] : undefined, bagages: /bagage|valise/i.test(f.description),
    transmission: f.id === "electrique" || f.id === "etincelle" ? "courroie" : arch === "boxer" || arch === "flat6" || variante === "gt" || variante === "sport-gt" ? "cardan" : genre === "custom" ? "courroie" : "chaine",
    amortisseurs: variante === "ducale" ? 0 : genre === "retro" || genre === "custom" || genre === "scrambler" || variante === "bagger" ? 2 : 1,
    bassin: e.b, poignee: e.p, pied: e.pied, reach: e.reach, couche: e.couche,
    C: {
      corps, accent, jante: cafe500 ? matiere(v.jantes, 0.4, 0.5, 0.5) : variante === "cafe" ? (arch === "twin" ? CHROME : OR) : rayons ? (chromes ? CHROME : matiere(v.jantes, 0.35, 0.8)) : matiere(v.jantes, 0.42, 0.55, 0.6), cadre: cadreCoul,
      moteur: cafe500 ? matiere(0x1e1f22, 0.45, 0.55) : chromes ? (variante === "bobber" ? NOIRMAT : ALU) : st === "125" ? matiere(0x2a2c31, 0.5, 0.55) : arch === "boxer" ? ALU : matiere(0x26282d, 0.5, 0.55),
      carter: cafe500 ? matiere(0x9a9ea5, 0.3, 0.85) : chromes ? (variante === "bobber" ? matiere(0x26272c, 0.4, 0.6) : CHROME) : st === "mt" ? matiere(0x5b5f68, 0.36, 0.8) : st === "125" ? (id === "grillon" ? matiere(0x8a6f45, 0.36, 0.75) : matiere(0x555962, 0.36, 0.8)) : matiere(0x6a6f78, 0.38, 0.8),
      fourche: id === "ouragan" ? anodise(0x1c1d22) : !inv ? CHROME : id === "mono125" ? OR : id === "grillon" ? anodise(0x7a5f3a) : st === "v4" || st === "sportive" || st === "roadster" || st === "triple" || variante === "hyper" || variante === "trois" || f.id === "daytona" ? OR : st === "r1" || variante === "elec" ? anodise(0x2a2c31) : genre === "sm" || genre === "trail" ? anodise(0x9aa1ab) : anodise(0x3a3d44),
      selle: variante === "ducale" ? matiere(0x3d281b, 0.64) : genre === "retro" ? (id === "alouette350" ? matiere(0x232326, 0.66) : cafe500 ? matiere(0x5e3620, 0.6) : id === "hirondelle" ? matiere(0x4a2e1c, 0.62) : mat(0x18181c)) : genre === "scrambler" ? matiere(0x5a3a22, 0.62) : mat(0x18181c),
      pot: cafe500 ? NOIRMAT : chromes ? CHROME : st === "mt" || st === "125" || (genre === "sm" && variante !== "hyper") ? NOIRMAT : genre === "sm" && variante === "hyper" ? matiere(0x3a3c42, 0.32, 0.88) : st === "triple" && (id === "bourdon" || id === "triple") ? matiere(0x2c2e34, 0.36, 0.75) : matiere(0x8f949c, 0.3, 0.9), collecteur: chromes ? CHROME : matiere(0xa89f92, 0.3, 0.95),
      ressort: st === "mt" ? matiere(0xd8d8d2, 0.4, 0.3) : genre === "sm" || genre === "trail" ? matiere(0xe8e8e4, 0.4, 0.3) : cafe500 ? NOIRMAT : chromes ? CHROME : peinture(0xe2b21c),
    },
  };
}
