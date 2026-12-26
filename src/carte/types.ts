/** Contrats communs pour la piste d'essai et le grand monde ouvert procédural. */
import type { Obstacle } from "../chocs.ts";
import type { Garage } from "../garage.ts";
import type { PointRelais } from "../livraisons.ts";
import type { Sol } from "../physique/vehicule.ts";
import type { Station } from "../stations.ts";

export type SurfaceRoute = "bitume" | "paves" | "gravier" | "terre";
export type Biome = "mer" | "cote" | "plaine" | "foret" | "canyon" | "montagne" | "neige";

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
  id: string;
  nom: string;
  zone: string;
  points: PointRoute[];
  largeur: number;
  voies: number;
  sensUnique: boolean;
  vitesseMax: number; // km/h
  surface: SurfaceRoute;
  /** 0 = au sol, > 0 = viaduc / pont, < 0 = galerie / tunnel. */
  niveau: number;
  importance: number; // 1 (majeure) à 5 (piste)
  noeudDepart?: number;
  noeudArrivee?: number;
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
  style: "maison" | "hangar" | "phare" | "refuge" | "clocher" | "immeuble";
}

export interface NoeudMonde {
  id: number;
  x: number;
  z: number;
  y: number;
  nom: string;
}

export interface DonneesMonde {
  id: string;
  nom: string;
  graine: number;
  rayon: number;
  altitudeBase: number;
  routes: TronconRoute[];
  batiments: BatimentMonde[];
  stations: Station[];
  garages: Garage[];
  relais: PointRelais[];
  departs: PointDepart[];
  noeuds: NoeudMonde[];
  longueurTotale: number;
  hauteurNaturelle: (x: number, z: number) => number;
  lireBiome: (x: number, z: number, y?: number) => Biome;
}

export interface Carte {
  readonly id: string;
  readonly nom: string;
  readonly rayon: number;
  readonly altitudeBase: number;
  readonly longueurTotale: number;
  readonly estPiste: boolean;
  readonly stations: readonly Station[];
  readonly garages: readonly Garage[];
  readonly relais: readonly PointRelais[];
  readonly routes: readonly TronconRoute[];
  readonly departs: readonly PointDepart[];
  readonly noeuds?: readonly NoeudMonde[];
  hauteurSol(x: number, z: number): number;
  lireSol(x: number, z: number): Sol;
  depart(): { x: number; z: number; cap: number };
  recaler(x: number, z: number): { x: number; z: number; cap: number };
  autour(x: number, z: number): Obstacle[];
  zoneEn(x: number, z: number): string;
  estDansEau?(x: number, z: number): boolean;
  lireBiome?(x: number, z: number): Biome;
}
