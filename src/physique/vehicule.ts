// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Ce que le jeu attend d'un véhicule, à deux ou à quatre roues. */
import type { Lest } from "./chargement.ts";
import type { Famille } from "../familles.ts";
import type { Entretien } from "../usure.ts";
import type { Ennuis } from "../pannes.ts";
import type { Energie } from "./energie.ts";
import type { Aides } from "./aides.ts";
import type { DepartCanon } from "./departCanon.ts";
import type { Electronique } from "./equipements.ts";
import type { Effort } from "./pneu.ts";

export interface Sol {
  hauteur: number;
  /** Adhérence relative : 1 = bitume sec. */
  mu: number;
  /** Résistance au roulement. */
  roulement: number;
  /** Terre détrempée : la roue glisse dessus au lieu de s'y enfoncer, elle freine donc moins que sur le sec. */
  gras?: boolean;
  /** Bac à gravier (0 à 1) : la roue lancée laboure des graviers profonds, bien plus freinants que la terre. */
  profond?: number;
  /** Chemin ou accotement de gravier : les pneus y crépitent. */
  gravier?: boolean;
  /** Nappe d'huile ou d'autre fluide sous la roue : adhérence gardée (déjà comptée dans `mu`). */
  fluide?: number;
  /** Saleté portée par le pneu (0 à 1), déjà comptée dans `mu`, et s'il s'agit d'huile (`pneuSale.ts`). */
  sali?: number; huile?: boolean;
  /** Revêtement dur couvert d'eau : la gomme, la largeur du pneu et la vitesse comptent (`tenueMouillee`, pneu.ts). */
  eau?: boolean;
  /** Champ cultivé : terre brune, quel que soit le biome. */
  champ?: boolean;
  /**
   * Arête franche la plus proche (bordure de trottoir, îlot). `d` : distance signée, positive côté bas ;
   * `h` : hauteur de la marche ; (nx, nz) : direction unitaire vers le côté haut.
   * `hauteur` compte déjà la marche quand on est du côté haut (d <= 0).
   */
  arete?: { d: number; h: number; nx: number; nz: number };
}
/** Roue contre une bordure : rang de la roue, vitesse du véhicule, part de cette vitesse droit sur l'arête (m/s) et hauteur de la marche. */
export interface ToucheBordure { roue: number; vitesse: number; face: number; h: number }
export type LecteurSol = (x: number, z: number) => Sol;

export interface Commandes {
  gaz: number;           // 0 à 1
  freinAvant: number;    // moto : levier ; voiture : pédale
  freinArriere: number;
  freinMain: number;     // voiture
  embrayage: number;     // 1 = débrayé
  direction: number;     // -1 à 1
  poids: number;         // moto : -1 = vers l'arrière, 1 = vers l'avant
  leve?: number;         // moto : coup d'embrayage et traction sur le guidon pour lever la roue avant (0 à 1)
}
export const COMMANDES_NEUTRES: Commandes = { gaz: 0, freinAvant: 0, freinArriere: 0, freinMain: 0, embrayage: 0, direction: 0, poids: 0 };
export const PAS = 0.001;

/** Point de contact d'une roue, pour la fumée et les traces. */
export interface Contact { id: number; x: number; z: number; usage: number; sol: Sol; arriere: boolean }

export type TypeSonMoteur = "mono" | "twin" | "vtwin" | "triple" | "i4" | "cp4" | "v4" | "boxer" | "l6" | "flat6" | "v8" | "v8turbo" | "v10" | "elec" | "v6" | "v6etroit" | "l5" | "v12" | "w16" | "diesel" | "boxer2" | "ltwin" | "v8plat" | "mono2t" | "vtwin2t";
/**
 * Sans antiblocage : part du couple de frein à cette pédale, quand la pédale à fond doit en donner `reste`. Le début de course mord comme avant, seule la fin s'adoucit :
 * la voiture freine franchement, et il reste de la course à doser près du blocage.
 */
export const adoucirFin = (pedale: number, reste: number) => reste >= 1 ? 1 : 1 - (1 - reste) * Math.max(0, pedale) ** Math.min(3, (0.75 * reste) / (1 - reste));
export interface SpecTurbo { boost: number; tempsReponse: number; seuilRpm: number
  /** Présence sonore : 1 pour un turbo moderne étouffé ; au-delà de 2, gros turbo d'époque qui souffle, siffle et refoule. */
  voix?: number;
  /** Filet de sifflement aigu ajouté par-dessus, très faible (gain). */
  aigu?: number;
}

export interface Vehicule {
  readonly genre: "moto" | "voiture";
  aides: Aides;
  /** Équipement d'origine du modèle, et aides qui agissent vraiment en ce moment. */
  readonly electronique: Electronique;
  readonly abs: boolean; readonly tc: boolean; readonly esp?: boolean;
  /** Part de la pédale (ou des leviers) qui freine au plus fort sans bloquer, sur ce sol et à cet instant : [avant, arrière]. */
  readonly freinTenable: readonly [number, number];
  vent: { x: number; z: number };
  chocSol: number;                 // m/s, chute la plus forte de la caisse au sol ; à remettre à zéro après lecture
  chocBord: number;                // m/s, montée la plus forte d'une roue contre une bordure ; idem
  /** Roues qui viennent de toucher une bordure : à vider après lecture. */
  bordures: ToucheBordure[];
  altitudeBase: number;
  x: number; y: number; z: number; cap: number;
  u: number; v: number; vy: number; lacet: number;
  roulis: number; tangage: number; penteLong: number; devers: number;
  rapport: number;                 // 0 = point mort, -1 = marche arrière
  /** Frein de stationnement serré, boîte au point mort (`stationnement.ts`) ; moto poussée au pied en marche arrière. */
  parking?: boolean; recul?: boolean;
  chute: boolean; raisonChute: string;
  effortAv: Effort; effortAr: Effort;
  tempAv: number; tempAr: number;
  chargeAv: number; chargeAr: number;
  accelLong: number; accelLat: number;
  absActif: number; tcActif: number; frottement: number;
  /** Voiture : force de l'intervention de l'antidérapage, 0 à 1. */
  stabActive?: number;
  burn: boolean;
  /** Départ canon : au repos pour toujours si le modèle n'en a pas. */
  readonly canon: DepartCanon;
  carburant: number;               // L ou kWh si électrique
  readonly capaciteReservoir: number; // L ou kWh
  consoInst: number;               // L/100 km ou kWh/100 km
  /** Effets d'un entretien en retard. */
  entretien: Entretien;
  /** Pannes et ratés du moment. */
  ennuis: Readonly<Ennuis>;
  /** Énergie prise au réservoir et à la batterie depuis le départ, litres d'équivalent essence : la récupération s'en déduit, le réglage de consommation du jeu n'y change rien. */
  depense: number;
  consoHeure: number;              // L/h ou kW
  consoFacteur: number;            // 0 = infini, 1 = réaliste
  readonly panneSeche: boolean;
  readonly pressionTurbo: number;  // 0 à 1
  readonly electrique: boolean;
  /** Modes, récupération et une pédale ; nul si le modèle ne les propose pas. */
  readonly energie: Energie | null;
  readonly tours: number;
  readonly vitesse: number;
  readonly masse: number;
  masseCargaison: number;
  /** Part de la cargaison assise sur les sièges, kg (`chargement.ts`). */
  masseAssise: number;
  readonly lest: Lest;
  readonly fiche: {
    id: string; nom: string; categorie: string; architecture: string; description: string;
    masse: number; cgHauteur: number; rupteur: number; ralenti: number; zoneRouge?: number; famille?: Famille;
    typeSon: TypeSonMoteur; electrique?: boolean; turbo?: SpecTurbo; couple: readonly (readonly [number, number])[];
  };
  /** Encombrement au sol et inertie, pour les chocs. */
  readonly gabarit: { demiLargeur: number; demiLongueur: number; inertie: number; coin?: readonly [number, number] };
  placer(x: number, z: number, cap: number, sol: LecteurSol, vitesse?: number): void;
  pas(cmd: Commandes, sol: LecteurSol, dt?: number): void;
  changerRapport(sens: 1 | -1): void;
  tomber(raison: string): void;
  remplir(litres: number): number;
  subirChoc(du: number, dv: number, dw: number, intensite: number): void;
  contacts(): Contact[];
}
