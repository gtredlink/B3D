// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Format des cartes réelles : `index.json`, une tuile `est_nord.json` par kilomètre (coin sud-ouest, en km, UTM 32 nord) et le tracé
 * `circuit.json`. Repère du jeu : x = est − origine.e, z = origine.n − nord, en mètres ; l'origine est au centre du cadre carré.
 */
export const TAILLE_TUILE = 1000;
export const codes = { champ: 0, pre: 1, dense: 2, bois: 3, haie: 4 } as const;
export interface TuileReelle {
  v: 1;
  /** Relief tous les 20 m, bords compris (51 × 51), en 1/20 m, écarts successifs, du nord au sud. */
  h: number[];
  /** Occupation du sol, cases de 10 m (100 × 100), codée par répétitions : « 12a » = douze cases de code 0. */
  sol: string;
  /** Par bâtiment : x, z depuis le coin nord-ouest (dm), cap (°), largeur, profondeur, hauteur (dm), style (0 maison, 1 immeuble, 2 hangar, 3 clocher). */
  bat: number[];
}
export interface IndexReel {
  v: 1; id: string; nom: string; origine: { e: number; n: number }; cote: number; tuiles: string[]; sources: string[];
  /** Relief grossier (m) de tout le cadre, du nord au sud : l'horizon au-delà des tuiles. */
  loin: { pas: number; h: number[] };
}
/** Tracé fermé d'un circuit, à pas constant, dans le sens de la course ; le dernier point précède le premier. */
export interface TraceCircuit {
  v: 1;
  /** x, z, y en mm : premier point, puis écarts, puis écarts d'écarts. */
  pts: number[];
  /** Dévers (‰, positif si la droite est plus haute) et demi-largeur (cm), par point, en écarts successifs. */
  devers: number[]; demi: number[];
  /** Virages en cuvette : points i0..i1, côté du creux (1 droite), pente ajoutée (‰) entre d0 et d1 mètres de l'axe. */
  cuvettes: { i0: number; i1: number; cote: 1 | -1; d0: number; d1: number; pente: number[] }[];
  /** Portions nommées : premier point, nom, vitesse indicative (km/h). */
  portions: [number, string, number][];
  /** Ligne de départ et d'arrivée, puis fins de secteur (points). */
  ligne: number; secteurs: number[];
  aires: { genre: "station" | "garage"; i: number; cote: 1 | -1; nom: string }[];
  /** Passerelles au-dessus de la piste : x, z, cap (rad), longueur, largeur, altitude du tablier. */
  ponts: [number, number, number, number, number, number][];
  /** Piste de karting : étroite, vibreurs courts, barrières basses et stands à la place des glissières routières. */
  karting?: AmenagementKarting;
  /** Petits circuits auto-moto : bacs à gravier, piles de pneus, voie des stands, paddock et bâtiments proches. */
  abords?: AbordsCircuit;
  /** Voies d'accès des secours : axes de la piste vers l'extérieur, x, z à la suite en 1/10 m. La glissière s'ouvre à leur passage. */
  acces?: number[][];
  /** Bâtiments remarquables : forme, x, z (m), cap (°, sens de la longueur), longueur, largeur, hauteur (m). */
  monuments?: [FormeMonument, number, number, number, number, number, number][];
  /** Virages où le public se masse, derrière une clôture : abscisse (m), nombre de personnes. */
  publics?: [number, number][];
}
export type FormeMonument = "donjon" | "tourelle" | "courtine" | "tribune" | "stands" | "vigie" | "hangar";
export type GenreBoite = "accueil" | "local" | "paddock" | "tente" | "auvent" | "hangar" | "boxes" | "pylone" | "stand" | "tribune";
/** Revêtement hors piste : `dalle` est un béton clair de stationnement, posé sur l'enrobé. */
export type GenreSol = "asphalte" | "gravier" | "peint" | "beton" | "dalle";
/** Abords d'un petit circuit, relevés un par un. Lignes brisées et contours : x, z à la suite, en 1/10 m. */
export interface AbordsCircuit {
  pneus: number[][];
  barrieres?: number[][];
  annexes: [GenreSol, number, number[]][];
  /** Surfaces dont on connaît le contour : bacs à gravier, dalles, anciennes pistes. */
  nappes: [GenreSol, number[]][];
  /** Glissières métalliques, clôtures grillagées et haies : seulement là où elles existent. */
  rails: number[][]; clotures: number[][]; haies: number[][];
  /** Axe de la voie des stands : de la piste au paddock, puis du départ des stands à la piste. */
  entree: number[]; sortie: number[];
  /** Pompe avec borne et atelier, sur le parking : x, z (m) et cap de la voie. */
  services?: { station: [number, number, number]; garage: [number, number, number]; /** Première place de recharge ; les suivantes à sa droite. Cherchée par outils/bornesCircuits.ts. */ bornes?: [number, number, number] };
  /** Blocs verts et blancs au lieu de rouges et blancs. */
  vert?: boolean;
  /** Bottes de paille au lieu des piles de pneus. */
  paille?: boolean;
  boites: [GenreBoite, number, number, number, number, number, number][];
  stands: [number, number, number];
}
/** Aménagements d'une piste de karting, lignes brisées x, z à la suite, en 1/10 m. */
export interface AmenagementKarting {
  /** Blocs plastiques de la clôture et des séparateurs, puis piles de pneus à l'extérieur des virages. */
  barrieres: number[][]; pneus: number[][];
  /** Surfaces hors tracé : voies fermées ou d'accès, bacs à gravier, zones peintes ; largeur (m) et axe. */
  annexes: ["asphalte" | "gravier" | "peint", number, number[]][];
  /** Bâtiments : genre, x, z (m), cap (°), largeur, profondeur, hauteur (m). */
  boites: [GenreBoite, number, number, number, number, number, number][];
  /** Emplacement des karts au repos devant les stands : x, z (m), cap (rad). */
  stands: [number, number, number];
  /** Places de la grille, de la première à la dernière : recul sur la ligne (m), écart à l'axe (m). */
  grille: [number, number][];
}
