// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Courbelande : île au nord-ouest de la Grande Île d'Azur, faite de départementales à 90. Un tour côtier prioritaire, des traversées par les
 * collines et deux ponts vers le cap Gris. Ici : relief, carrefours et équipements ; les tracés sont calculés d'avance par `outils/tracerIle.ts`
 * (`ileTraces.ts`) et déroulés comme les autres départementales (`plaisir.ts`). Tout s'ajoute après le reste du monde : rien d'existant ne bouge.
 */
import { lisse, melange } from "../physique/maths.ts";
import type { PoseBorne } from "./bornes.ts";
import { ALTITUDES_ILE, ROUTES_ILE } from "./ileTraces.ts";
import { type Sommet, tracerPlaisir } from "./plaisir.ts";
import type { GenreLieu } from "../lieux.ts";
import type { Biome, NoeudMonde, TronconRoute } from "./types.ts";

export const NOM_ILE = "Courbelande";
/** Demi-côté du monde avec l'île, et coin au-delà duquel rien d'autre n'existe. */
export const RAYON_ILE = 13_300;
const CX = -9250, CZ = -10350, RX = 3850, RZ = 2550;
/** Boîte de l'île, rivages compris. */
export const BOITE_ILE = { x0: CX - RX * 1.1, x1: CX + RX * 1.1, z0: CZ - RZ * 1.1, z1: CZ + RZ * 1.1 } as const;

/** Collines : centre, hauteur et rayon (m). */
const COLLINES = [[-11150, -10950, 92, 950], [-7350, -11150, 74, 900], [-9950, -9000, 46, 620], [-9500, -11650, 40, 650], [-6650, -9900, 34, 520]] as const;
/** Lac intérieur : centre et rayons du fond et de la rive. */
const LAC = [-8430, -10780, 190, 450] as const;
/** Assise du bourg. */
const BOURG = [-9420, -10080, 200, 620, 27] as const;

/** Relief de l'île : -16 au large. */
export function creerIle(fbm: (x: number, z: number, o?: number) => number, bruit2: (x: number, z: number) => number) {
  const dedans = (x: number, z: number) => x > BOITE_ILE.x0 && x < BOITE_ILE.x1 && z > BOITE_ILE.z0 && z < BOITE_ILE.z1;
  /** 0 au centre, 1 au large : un ovale aux coins pleins, à la côte découpée. */
  const rang = (x: number, z: number) => (Math.abs((x - CX) / RX) ** 2.5 + Math.abs((z - CZ) / RZ) ** 2.5) ** 0.4 + 0.075 * bruit2(x * 0.0011 + 17, z * 0.0011 - 5) + 0.02 * bruit2(x * 0.0041 - 3, z * 0.0041 + 9);
  const hauteur = (x: number, z: number): number => {
    if (!dedans(x, z)) return -16;
    const q = rang(x, z); if (q >= 1) return -16;
    let b = 27 + 13 * fbm(x * 0.0009 - 41, z * 0.0009 + 29, 3);
    for (const [a, c, h, r] of COLLINES) b += h * Math.exp(-(((x - a) ** 2 + (z - c) ** 2) / (r * r)));
    const dB = Math.hypot(x - BOURG[0], z - BOURG[1]); if (dB < BOURG[3]) b = melange(b, BOURG[4], 0.95 * (1 - lisse(BOURG[2], BOURG[3], dB)));
    const dL = Math.hypot(x - LAC[0], (z - LAC[1]) * 1.25); if (dL < LAC[3]) b -= (1 - lisse(LAC[2], LAC[3], dL)) * (b + 5);
    return melange(-16, b, 1 - lisse(0.84, 1, q));
  };
  return { hauteur, biome: (x: number, z: number, y: number): Biome | null => (dedans(x, z) && rang(x, z) < 1 ? (y > 58 ? "foret" : "plaine") : null), nom: (x: number, z: number): string | null => (dedans(x, z) && rang(x, z) < 1.06 ? NOM_ILE : null) };
}

/** Carrefours : nom, x, z, et cap de la route prioritaire (ou de la route unique) qui le traverse tout droit. */
export interface NoeudIle { nom: string; x: number; z: number; cap: readonly [number, number]; /** Altitude imposée, sinon celle du relief alentour. */ y?: number }
const N = (nom: string, x: number, z: number, cx: number, cz: number, y?: number): NoeudIle => { const l = Math.hypot(cx, cz); return { nom, x, z, cap: [cx / l, cz / l], ...(y ? { y } : {}) }; };
export const NOEUDS_ILE: readonly NoeudIle[] = [
  N("Porte du Midi", -8420, -8420, 1, -0.05), N("Croix des Genêts", -7480, -8700, 1, -0.35), N("Porte du Levant", -6560, -9180, 0.6, -0.8), N("Pointe de l'Aube", -5930, -10560, 0, -1),
  N("Anse Blanche", -8050, -12320, -1, 0.05), N("Combe du Nord", -9420, -12330, -1, 0), N("Les Fougères", -10850, -12260, -1, 0.1), N("Cap du Ponant", -12330, -10650, 0.05, 1), N("Les Tamaris", -10550, -8440, 1, 0.1),
  N("Le Bourg", -9650, -10130, 1, 0.12), N("Le Bourg (est)", -9250, -10070, 1, 0.12), N("Croisée du Lac", -7620, -10300, 1, 0.1), N("Col des Vallons", -10950, -10000, -1, 0),
  N("Culée des Terrasses", -8000, -6632, 0, -1, 29.5), N("Culée du Midi", -8380, -8140, 0, -1), N("Culée de la Magnanerie", -6692, -6985, 0.3, -0.95, 21.5), N("Culée du Levant", -6430, -8900, -0.25, -0.97),
  N("Les Bruyères", -12130, -9420, 0.3, 1), N("Croix du Sud", -10200, -9330, -0.35, 1),
];
/** Carrefours existants où s'accrochent les deux ponts. */
export const ATTACHES = { terrasses: "Les Terrasses", magnanerie: "La Magnanerie" } as const;
/** Carrefours de village à quatre bras ou plus, et rayon plat des autres. */
export const RAYON_NOEUD_ILE = 12, GIRATOIRES_ILE: ReadonlySet<number> = new Set([9]);
/** Bout d'un tronçon : rang dans `NOEUDS_ILE`, ou nom d'un carrefour existant. */
export type BoutIle = number | string;
export interface RouteIle { id: string; nom: string; zone: string; de: BoutIle; a: BoutIle; pont?: true; rue?: true; sommets: readonly Sommet[]; profil: readonly number[] }
const VILLAGE = "village-courbelande";
export const estIle = (id: string) => id.startsWith("courbe-") || id === VILLAGE;

/**
 * Routes de l'île, prêtes à façonner le relief, et `greffer` : numérote leurs carrefours à la suite des autres. Les échangeurs ajoutent les
 * leurs entre les deux, et gardent ainsi leurs numéros.
 */
export function tracerCourbelande(N: NoeudMonde[]): { routes: TronconRoute[]; greffer: () => NoeudMonde[] } {
  const miens = NOEUDS_ILE.map((n, i): NoeudMonde => ({ id: -1, x: n.x, z: n.z, y: ALTITUDES_ILE[i], nom: n.nom, rayon: RAYON_NOEUD_ILE, ...(GIRATOIRES_ILE.has(i) ? { giratoire: { rIlot: 7, rExt: 14.5 }, rayon: 22 } : {}) }));
  const noeud = (b: BoutIle) => { const n = typeof b === "number" ? miens[b] : N.find((q) => q.nom === b); if (!n) throw new Error(`carrefour inconnu : ${b}`); return n; };
  const routes = ROUTES_ILE.map((q) => {
    const r = tracerPlaisir({ ...q, de: -1, a: -1 }, noeud(q.de), noeud(q.a), RAYON_NOEUD_ILE);
    if (q.pont) Object.assign(r, { niveau: 1, largeur: 8.4, importance: 2 }); else if (q.rue) Object.assign(r, { largeur: 8, vitesseMax: 50 }); else if (q.id.startsWith("courbe-tour-") || q.id.startsWith("courbe-acces-")) r.importance = 2; // le tour est prioritaire d'un bout à l'autre
    return r;
  });
  return { routes, greffer: () => { for (const n of miens) { n.id = N.length; N.push(n); } ROUTES_ILE.forEach((q, i) => { routes[i].noeudDepart = noeud(q.de).id; routes[i].noeudArrivee = noeud(q.a).id; }); return miens; } };
}

type Cote = 1 | -1;
/** Équipements : tronçon, position (0 à 1), prix ou difficulté, côté. */
export const EQUIPEMENTS_ILE = {
  stations: [["st-courbelande", "Station de Courbelande", "courbe-tour-midi", 0.5, 1.94, 1]] as [string, string, string, number, number, Cote][],
  relais: [["rel-fougeres", "Scierie des Fougères", "courbe-tour-septentrion", 0.5, 1.6, 1], ["rel-tamaris", "Pépinière des Tamaris", "courbe-tour-sud", 0.45, 1.5, -1]] as [string, string, string, number, number, Cote][],
  garages: [["gar-ile-ad", "ad", "Courbelande", "courbe-vallons", 0.3, 1], ["gar-ile-aube", "ad", "Pointe de l'Aube", "courbe-balcon", 0.72, 1], ["gar-ile-moto", "moto", "Courbelande", "courbe-genets", 0.2, -1]] as [string, "ad" | "moto", string, string, number, Cote][],
  lieux: [
    ["panorama", "courbe-puy", "Belvédère du Puy Vert", 1.6, true, [["courbe-sommets", 0.45], ["courbe-sommets", 0.6], ["courbe-puy", 0.5]]], ["panorama", "courbe-ponant", "Balcon du Ponant", 1.6, true, [["courbe-tour-ponant", 0.6], ["courbe-tour-couchant", 0.5]]],
    ["restaurant", "courbe-lac", "Auberge du Lac Clair", 1.55, false, [["courbe-lac", 0.5], ["courbe-lac", 0.75]]], ["quartier", "courbe-bourg", "Hameau des Tamaris", 1.5, false, [["courbe-tamaris-sud", 0.6], ["courbe-tamaris", 0.5]]],
  ] as [GenreLieu, string, string, number, boolean, [string, number, Cote?][]][],
  departs: [["courbelande", "Courbelande — Tour de l'île", "courbe-tour-midi", 0.15, "Courbelande — Tour de l'île"], ["courbelande-bourg", "Courbelande — Le Bourg", "courbe-lac", 0.08, "Courbelande — Lac Clair"]] as [string, string, string, number, string][],
  /** Réseau, suite de l'identifiant, nom du site, tronçon, position, côté, nombre de places. */
  bornes: [["marque", "bourg", "Courbelande", "courbe-lac", 0.25, 1, 6], ["rapide", "midi", "Porte du Midi", "courbe-tour-sud", 0.8, 1, 4], ["marque", "ponant", "Cap du Ponant", "courbe-tour-couchant", 0.25, -1, 6], ["rapide", "fougeres", "Les Fougères", "courbe-tour-ponant", 0.2, -1, 4], ["marque", "aube", "Pointe de l'Aube", "courbe-tour-nord-est", 0.4, -1, 6]] as [PoseBorne[0], string, string, string, number, Cote, number][],
  villages: [VILLAGE],
  /** Maisons éparses : rang du carrefour, décalage, rayon, nombre. */
  semis: [[9, 40, 110, 190, 9], [10, 60, -120, 170, 7], [8, -60, 120, 190, 7], [6, 0, 110, 180, 6], [4, 30, 120, 170, 5]] as [number, number, number, number, number][],
  phares: [[7, -150, 40], [3, 130, -60]] as [number, number, number][],
};
