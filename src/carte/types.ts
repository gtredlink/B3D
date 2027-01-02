// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Contrats communs pour la piste d'essai et le grand monde ouvert procédural. */
import type { LecteurVoie } from "../physique/regulateur.ts";
import type { Pelouse } from "./pelouse.ts";
import type { FeuxNoeud } from "./feux.ts";
import type { PointsCircuit } from "./circuit.ts";
import type { ComplementReel } from "./mondeReel.ts";
import type { AireTouriste } from "./touriste.ts";
import type { Obstacle } from "../chocs.ts";
import type { Concession } from "../concessions.ts";
import type { Parc } from "../parcs.ts";
import type { Garage } from "../garage.ts";
import type { LieuTaxi } from "../lieux.ts";
import type { PointRelais } from "../livraisons.ts";
import type { Sol } from "../physique/vehicule.ts";
import type { Station } from "../stations.ts";
import type { Borne } from "../recharge.ts";

export type SurfaceRoute = "bitume" | "paves" | "gravier" | "terre";
export type Biome = "mer" | "cote" | "plaine" | "foret" | "canyon" | "montagne" | "neige";

export interface SegmentRail {
  x1: number; z1: number; y1: number; x2: number; z2: number; y2: number;
  n1: [number, number]; n2: [number, number];
  deb: boolean; fin: boolean; chevron: boolean; tx: number; tz: number; cote: number;
}

export interface PointRoute {
  x: number;
  z: number;
  y: number;
  tx: number;
  tz: number;
  courbure: number;
  devers: number;
  s: number;
}

export interface TronconRoute {
  /** Zone glissante : route d'une tuile voisine, qui compte pour le sol et les raccords ; sa propre tuile la dessine. */
  voisine?: boolean;
  id: string;
  nom: string;
  zone: string;
  points: PointRoute[];
  largeur: number;
  voies: number;
  sensUnique: boolean;
  /** Allure de la circulation, km/h : la limite légale (`limiteLegale`, `limites.ts`), ou moins sur une petite route. */
  vitesseMax: number;
  surface: SurfaceRoute;
  /** 0 = au sol, > 0 = viaduc / pont, < 0 = galerie / tunnel. */
  niveau: number;
  importance: number; // 1 (majeure) à 5 (piste)
  noeudDepart?: number;
  noeudArrivee?: number;
  /** Surlargeur revêtue (m) par point, à droite puis à gauche du sens du tracé : bretelles et aires de service. */
  surLargeurD?: ArrayLike<number>;
  /** Lieu réel : surlargeur d'une voie de décélération ou d'insertion complète, m. */
  voieAcces?: number;
  surLargeurG?: ArrayLike<number>;
  /** Gare de péage sur cette route ou sur sa suite : abscisse de la barrière (hors du tronçon si elle est sur un voisin), demi-longueur du plateau à pleine largeur, biseaux avant et après à droite du tracé (`gauche` : de l'autre côté, s'ils diffèrent), couloirs (position en travers, positif à droite). */
  peage?: { gare: string; s: number; plat: number; avant: number; apres: number; gauche?: { avant: number; apres: number }; couloirs: number[] };
  /** Nature du revêtement de la surlargeur : bitume (station, garage) ou stabilisé (relais). */
  surLargeurStabilisee?: ArrayLike<number>;
  /** Ouvrage qui aboutit à un carrefour d'au moins trois branches : parapets limités à cette plage d'abscisses, le plateau reste ouvert. */
  parapet?: { s0: number; s1: number };
  /** Morceaux de parapet absents : 2 × rang du point (pair), plus 1 du côté droit. */
  parapetOuvert?: Set<number>;
  /** Route légèrement courbée après coup : abscisses d'avant, point par point, et portions déplacées. Les radars y lisent leur ancienne place. */
  courbee?: { s: Float64Array; portions: readonly (readonly [number, number])[] };
  /** Hauteur (m) du trottoir par point, à droite puis à gauche : 0 hors trottoir, fondu linéaire aux extrémités. Rendu et physique lisent ces tableaux. */
  trottoirD?: ArrayLike<number>;
  trottoirG?: ArrayLike<number>;
  /**
   * Terre-plein central d'une 2×2 voies : bande de demi-largeur `demi` autour de l'axe, portant un séparateur continu,
   * interrompu sur les coupures [s0, s1] (bitumées, pour le demi-tour). Les voies sont décalées de `demi` de part et d'autre.
   */
  terrePlein?: { demi: number; coupures: { s0: number; s1: number }[] };
  /** Vrai sur l'autoroute elle-même ; faux sur la voie express qui la termine. Absent ailleurs. */
  autoroute?: boolean;
  /** Bretelle d'échangeur, à sens unique : elle quitte l'autoroute ou y mène. */
  bretelle?: "sortie" | "entree";
  /** Première partie d'une bretelle d'entrée, dans sa courbe : on n'est pas encore à la vitesse de l'autoroute. */
  acces?: boolean;
  /** Aire d'autoroute desservie (identifiant de sa station) : ses bretelles, sa traversée, et le bout d'autoroute qui la longe. */
  aire?: string;
  /** Glissière continue le long d'une aire, d'un rang de point à l'autre. */
  separation?: { cote: 1 | -1; i0: number; i1: number };
  /** Morceau détaché d'une route qui n'en faisait qu'une : son ancien identifiant et l'abscisse où il commence. */
  depuis?: { id: string; s: number };
  /** Autoroute : limite abaissée par une courbe, km/h. */
  limite?: number;
  /** Relevés par `qualifierRoutes` : agglomération traversée, zone 30, route de lacets, bretelle à court rayon. */
  agglo?: string;
  zone30?: boolean;
  sinueuse?: boolean;
  /** Droite assouplie en larges courbes : longueur qu'elle avait avant (la découverte compte encore par elle), et limite remontée à 90 si la chaussée est large. */
  origine?: number;
  roulante?: boolean;
  serree?: boolean;
  /** Lieu réel : limitation relevée, km/h. */
  affichee?: number;
  /** Lieu réel hors de France : pays dont suivre la signalisation ; `libre` : aucune limitation générale. */
  pays?: import("./explo/pays.ts").Pays;
  libre?: boolean;
  /** Hameaux traversés : 50 km/h entre les plaques, d'une abscisse à l'autre (`limiteEn`). */
  hameaux?: { nom: string; s0: number; s1: number }[];
  /** Abords d'une agglomération ou d'un giratoire : limite abaissée d'une abscisse à l'autre, dans un seul sens si `sens` est donné. `nom` : l'agglomération commence là. */
  approches?: { nom?: string; s0: number; s1: number; limite: number; sens?: 1 | -1 }[];
  /** Circuit fermé : ce qui varie point par point, et la place du tronçon dans le tour. */
  piste?: PisteRoute;
}

export interface PisteRoute {
  /** Rang et abscisse du premier point dans le tour. */
  i0: number; s0: number;
  /** Vibreurs propres à ce circuit : courbure à partir de laquelle il y en a, et largeur. Sinon ceux d'un grand circuit. */
  vibreurs?: { courbure: number; largeur: number };
  /** Demi-largeur de la chaussée (m) et pente de l'axe, par point. */
  demi: Float32Array; pentes: Float32Array;
  /** Bande intérieure relevée : pente ajoutée au dévers entre d0 et d1 mètres de l'axe, du côté `cote` (1 droite). */
  cuvette?: { cote: 1 | -1; d0: number; d1: number; pente: Float32Array };
}

export interface PointDepart {
  id: string;
  nom: string;
  x: number;
  z: number;
  cap: number;
  zone: string;
}

export interface BatimentMonde {
  x: number;
  z: number;
  cap: number;
  largeur: number;
  profondeur: number;
  hauteur: number;
  mur: number;
  toit: number;
  /** Habillage régional d'un lieu réel (`explo/architecture.ts`). */
  archi?: import("./explo/architecture.ts").Habit;
  style: "maison" | "hangar" | "phare" | "refuge" | "clocher" | "immeuble";
  /** Îlot urbain de Port-Azur (0..3, 4 = faubourg) : les bâtiments d'un même îlot sont fusionnés au rendu. */
  ilot?: number;
  /** Bâtiment remarquable d'une carte réelle, dessiné à part (`monuments.ts`). */
  forme?: import("./tuileReelle.ts").FormeMonument;
}

export interface NoeudMonde {
  /** Lieu réel : identifiant commun à toutes les tuiles ; `voisin` : carrefour d'une tuile voisine. */
  cle?: string;
  voisin?: boolean;
  /** Exploration : bras de ce carrefour dans la réalité, y compris ceux qui ne sont pas encore chargés. */
  bras?: number;
  id: number;
  x: number;
  z: number;
  y: number;
  nom: string;
  /** Rayon (m) du plateau horizontal commun à tous les bras : chaussée, physique et rendu y sont à l'altitude y. */
  rayon?: number;
  /** Plateau incliné (lieux réels) : pente selon x et selon z, celle des routes qui s'y croisent. Absente : à plat. */
  pente?: [number, number];
  /** Giratoire : anneau roulable entre rIlot et rExt, centré sur le nœud, parcouru en sens antihoraire vu de dessus. */
  giratoire?: { rIlot: number; rExt: number };
  /** Carrefour réglé par des feux tricolores. */
  feux?: FeuxNoeud;
  /**
   * Nœud de pleine voie d'une 2×2 voies, sans plateau, sans giratoire ni marquage d'arrêt : l'axe et le dévers le traversent sans cassure.
   * « divergence » : une bretelle de sortie à sens unique s'en détache ; « insertion » : une bretelle d'entrée le rejoint ;
   * « passage » : simple changement de tronçon (culée d'un pont d'échangeur), rien à décider pour le trafic.
   */
  voie?: "divergence" | "insertion" | "passage";
}

export interface DonneesMonde {
  /** Lieu réel exploré : compléments d'une tuile (absent des autres cartes). */
  explo?: import("./explo/donneesTuile.ts").ComplementExplo;
  /** Où mène chaque bras des carrefours (région préparée) ; clé : `cleDirection`. */
  directions?: import("./panneauxPays.ts").Directions;
  /** Gares de péage dont la barrière est ici (exploration). */
  peages?: import("./explo/peages.ts").GarePosee[];
  /** Une seule tuile d'une zone glissante : coin nord-ouest et côté. */
  tuile?: { x: number; z: number; cote: number };
  id: string;
  nom: string;
  graine: number;
  rayon: number;
  altitudeBase: number;
  routes: TronconRoute[];
  batiments: BatimentMonde[];
  stations: Station[];
  /** Bornes de recharge en bord de route ; absentes des cartes où les stations ont une prise. */
  bornes?: Borne[];
  garages: Garage[];
  /** Aires d'autoroute à l'écart de la chaussée. */
  aires?: import("./aires.ts").AireAutoroute[];
  /** Échangeurs d'autoroute, avec leur numéro de sortie. */
  echangeurs?: { noeud: number; numero: string; bretelles: string[] }[];
  /** Concessions de marque et multimarques ; absentes de la piste et des cartes réelles. */
  concessions?: Concession[];
  /** Vendeurs d'occasion peu regardants. */
  parcs?: Parc[];
  relais: PointRelais[];
  /** Routes telles qu'elles étaient avant les départementales et les droites assouplies : le tirage de la campagne les lit, pour que rien ne change de place. */
  routesAnciennes?: TronconRoute[];
  /** Nombre de choses posées avant Courbelande, par liste : la campagne se tire comme si l'île n'était pas là. */
  avantIle?: Partial<Record<"batiments" | "stations" | "bornes" | "garages" | "relais" | "lieux" | "departs", number>>;
  /** Lieux de prise et de dépose des clients du taxi. */
  lieux: LieuTaxi[];
  departs: PointDepart[];
  noeuds: NoeudMonde[];
  /** Arbres d'alignement et de placette de Port-Azur (e = échelle). */
  arbres?: { x: number; z: number; e: number; pin?: boolean; palmier?: true }[];
  longueurTotale: number;
  hauteurNaturelle: (x: number, z: number) => number;
  lireBiome: (x: number, z: number, y?: number) => Biome;
  /** Nom de la terre lointaine où se trouve le point, s'il y en a une. */
  nomTerre?: (x: number, z: number) => string | null;
  /** Carte réelle : compléments tirés des tuiles relevées. */
  reel?: ComplementReel;
}

/** Plante ou rocher semé dans une cellule de 48 m : même objet pour le rendu et pour la collision. */
export interface PlanteMonde {
  genre: "pin" | "arbre" | "cypres" | "roc";
  x: number;
  z: number;
  /** Altitude du pied (légèrement enfoncé dans le sol). */
  y: number;
  /** Échelle et rotation (rad) du modèle. */
  e: number;
  rot: number;
  /** Rayon de l'obstacle : tronc, ou emprise du rocher. */
  r: number;
}

/** Carrefour annoncé par un panneau à schéma. Angle d'un bras : 0 tout droit, positif à droite (rad), vu de qui arrive. */
export interface SchemaCarrefour { giratoire: boolean; bras: { angle: number; nom: string; /** Texte déjà coupé en lignes. */ lignes?: string[] }[] }

export type TypePanneau = "B14" | "B31" | "B33" | "B30" | "B51" | "C207" | "C208" | "B1" | "AB25" | "AB3a" | "A1a" | "A1b" | "A13a" | "A15b" | "J5" | "D";
/** Du centre d'un panneau à deux mâts à chacun d'eux, m : lu par le rendu et par les collisions. */
export const ecartMats = (fond?: string) => (fond === "agglo" || fond === "finAgglo" ? 0.8 : 1.5);
/** Mobilier routier solide : une seule liste, lue par le rendu et par les collisions. */
export interface DecorRoutier {
  bornes: { x: number; y: number; z: number; cap: number }[];
  lampadaires: { x: number; y: number; z: number; cap: number; c: number; tx: number; tz: number }[];
  /** Poteaux de la galerie de montagne. */
  piliers: { x: number; y: number; z: number; cap: number }[];
  /** Piles du viaduc, du fond (yBas) au dessous du tablier (yHaut). */
  piles: { x: number; z: number; yBas: number; yHaut: number; cap: number }[];
  /**
   * Panneaux de police. Limitations : B14 (valeur en km/h), B33 (fin de limitation), B30 et B51 (entrée et fin de zone 30),
   * C207 et C208 (début et fin d'autoroute) ; B1 : sens interdit ; type D à fond « agglo » ou « finAgglo » : entrée ou sortie d'agglomération. AB25 (giratoire ; `valeur` : distance au panonceau, m), AB3a (cédez le passage), A13a (enfants, près d'une école), A15b (passage d'animaux sauvages). `cap` = sens de marche des usagers qui le lisent. */
  panneaux: { x: number; y: number; z: number; cap: number; type: TypePanneau; valeur?: number; route?: string; lignes?: string[]; fond?: "bleu" | "vert" | "blanc" | "jaune" | "agglo" | "finAgglo"; pays?: "DE"; schema?: SchemaCarrefour }[];
  /** Feux tricolores, à droite de la ligne d'arrêt. `cap` = sens de marche de qui le lit. */
  feux: { x: number; y: number; z: number; cap: number; noeud: number; groupe: 0 | 1 }[];
  /** Zébras des divergents et convergents : quadrilatères de peinture (4 sommets x, y, z à la suite). */
  zebras: number[][];
  /** Séparateur central en béton des 2×2 voies (segments le long de l'axe, hors coupures et carrefours). */
  /** Glissières d'un circuit : mêmes segments que `rails`, dessinées d'un ruban continu. */
  glissieres: SegmentRail[];
  separateurs: { x1: number; z1: number; y1: number; x2: number; z2: number; y2: number }[];
  /** Glissières : un segment entre deux poteaux ; `n1`, `n2` = normales vers la chaussée, `deb` et `fin` = extrémités enterrées. */
  rails: SegmentRail[];
  /** Plages des glissières par tronçon, et si elles viennent de `railsPoses.ts`. */
  railsPoses?: { empreinte: string; plages: Readonly<Record<string, readonly [readonly number[], readonly number[]]>>; rejoue: boolean };
}

/** Carré de `taille` mètres, coin nord-ouest en (x, z), découpé en `cote` cases de côté. */
export interface Apercu { x: number; z: number; taille: number; cote: number; biomes: string[]; routes: { importance: number; points: [number, number][] }[] }
export interface Carte {
  readonly id: string;
  readonly nom: string;
  readonly rayon: number;
  readonly altitudeBase: number;
  readonly longueurTotale: number;
  readonly estPiste: boolean;
  readonly stations: readonly Station[];
  /** Bornes de recharge : bord de route et parkings des lieux. */
  readonly bornes?: readonly Borne[];
  readonly garages: readonly Garage[];
  /** Aires de service d'autoroute : d'où part la patrouille de l'exploitant. */ readonly aires?: readonly { station: string }[];
  readonly concessions?: readonly Concession[];
  readonly parcs?: readonly Parc[];
  readonly relais: readonly PointRelais[];
  /** Lieux du taxi ; vide sur la piste d'essai, où les courses vont d'un relais à l'autre. */
  readonly lieux: readonly LieuTaxi[];
  readonly routes: readonly TronconRoute[];
  /** Localités à nommer sur les cartes : 1 ville, 2 village, 3 hameau ou quartier. */
  readonly localites?: readonly { nom: string; x: number; z: number; rang: 1 | 2 | 3 }[];
  readonly departs: readonly PointDepart[];
  readonly noeuds?: readonly NoeudMonde[];
  /** `y` (facultatif) : altitude approximative de l'appelant, pour choisir entre un pont et la route qui passe dessous. Sans `y` : la surface la plus haute. */
  hauteurSol(x: number, z: number, y?: number): number;
  lireSol(x: number, z: number, y?: number): Sol;
  depart(): { x: number; z: number; cap: number };
  /**
   * Place la plus proche sur une vraie route, dans le sens de circulation. `y` : altitude de cette chaussée, à garder pour s'y poser quand une
   * autre passe dessus. `yRef` : étage où l'on se trouve ; sans lui, la chaussée du dessus l'emporte. `separee` : sens imposé (autoroute, bretelle).
   */
  /** Remise en route au plus près : même endroit sur la chaussée, sens de marche de `cap`, voie de droite. Null quand aucune route n'est proche. */
  surPlace(x: number, z: number, y: number, cap: number): { x: number; z: number; cap: number; y: number } | null;
  recaler(x: number, z: number, yRef?: number): { x: number; z: number; cap: number; y?: number; separee?: boolean };
  autour(x: number, z: number): Obstacle[];
  zoneEn(x: number, z: number): string;
  estDansEau?(x: number, z: number): boolean;
  /** Sources à citer sur la grande carte. */
  readonly mention?: string;
  /** Circuit fermé à parcourir contre la montre, dans un seul sens. */
  readonly circuit?: { points: PointsCircuit; ligne: number; secteurs: readonly number[];
    /** Piste de karting : places de grille (x, z, cap), la première sur la ligne. On y prête un kart. */
    karting?: { grille: readonly { x: number; z: number; cap: number }[] } };
  /** Voies d'accès des secours d'un circuit : portail et abscisse sur la piste. */
  readonly acces?: readonly { x: number; z: number; s: number }[];
  /** Accès des tours touristes : parking, barrières, cônes. */
  readonly touriste?: AireTouriste;
  /** Circuit entouré de routes publiques : sommes-nous sur la piste, ses abords ou son parking ? `avant` : la réponse précédente, pour ne pas hésiter au bord. */
  enceinte?(x: number, z: number, y: number, avant: boolean): boolean;
  /** Surface relevée d'une carte réelle, en km². */
  readonly superficie?: number;
  /** Vrai hors de la zone relevée d'une carte réelle. */
  horsZone?(x: number, z: number): boolean;
  lireBiome?(x: number, z: number): Biome;
  /** Distance (m) au bord revêtu de la route au sol la plus proche, négative sur la chaussée ; Infinity au-delà de ~45 m. */
  bordRoute?(x: number, z: number, sauf?: string | ((id: string) => boolean)): number;
  /** Tunnel où se trouve ce point (`marge` : mètres tolérés hors des parois) : son sol, l'écart à l'axe et la demi-largeur entre parois. */
  tunnelEn?(x: number, z: number, y: number, marge?: number): { y: number; haut: number; lat: number; demi: number; tx: number; tz: number; cloison: boolean } | null;
  /** Vrai sur le plateau de Port-Azur : le terrain rendu y passe sous la dalle, le sol visible est `hauteurSol`. */
  surPlateauVille?(x: number, z: number): boolean;
  /** Herbe du bord de ce plateau. */
  pelouseVille?(): Pelouse;
  /** Route publique le long d'un circuit : ses talus s'arrêtent aux chaussées voisines, comme près d'un carrefour. */
  longeCircuit?(x: number, z: number): boolean;
  /** Vrai sur le tablier d'un pont ; `y` : altitude de qui demande. */
  surPont?(x: number, z: number, y?: number): boolean;
  /** Altitude d'un sommet du terrain rendu : sol physique, abaissé sous les chaussées et l'esplanade. */
  /** Lieu réel : maille de terrain de 5 m centrée là : 2 si une rive la traverse, 1 si elle n'a que le talus, 0 si rien ne la touche. */
  mailleFine?(x: number, z: number): number;
  /** Lieu réel : hauteur dont le terrain peut monter sans percer ce qui le couvre, au dernier point demandé à `hauteurTerrainRendu` ; 0 s'il est visible. */
  couverture?(): number;
  hauteurTerrainRendu?(x: number, z: number, maille?: number): number;
  /** Zone glissante : centre de la grande carte, numéro qui change quand la zone glisse, et suite pas encore là. */
  centre?(): { x: number; z: number };
  /** Fond de toute la zone pour la grande carte, lu à la demande : `null` tant qu'il n'est pas là, `pret` est appelé à son arrivée. */
  apercu?(pret: () => void): Apercu | null;
  readonly version?: number;
  enAttente?(x: number, z: number): boolean;
  /** Place dans la voie, quand le réseau change en roulant : toujours lue sur les routes présentes. */
  readonly lireVoie?: LecteurVoie;
  /** Vrai aux abords d'un échangeur ou d'une culée d'autoroute : remblais hauts, que le rendu suit de près. */
  enRemblai?(x: number, z: number, marge?: number): boolean;
  /** Têtes lumineuses des lampadaires, pour l'éclairage de nuit. */
  lampadaires?: readonly { x: number; y: number; z: number; /** Abattu : n'éclaire plus. */ eteint?: boolean }[];
  /** Grille carrée du relief lointain (n × n sommets sur `taille` mètres, centrée en 0), toujours sous les chaussées. */
  grilleHorizon?(): { n: number; taille: number; ys: Float32Array; loin: Float32Array };
  /** Plante de la cellule (ix, iz) de 48 m, ou null : semis déterministe partagé par le rendu et les obstacles. */
  plante?(ix: number, iz: number): PlanteMonde | null;
  readonly decor?: DecorRoutier;
}
