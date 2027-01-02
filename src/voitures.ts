// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import { angleDe, diametreBraquage } from "./braquages.ts";
import { VOITURES_BUS } from "./voituresBus.ts";
import { VOITURES_SECOURS, type Secours } from "./voituresSecours.ts";
import { baptiser } from "./marques.ts";
import type { FichePneu } from "./physique/pneu.ts";
import { AUTO_DORIGINE } from "./boiteOrigine.ts";
import { PNEUS } from "./pneusVoitures.ts";
import type { SpecTurbo, TypeSonMoteur } from "./physique/vehicule.ts";
import { voituresDerivees } from "./voituresPlus.ts";
import type { Service } from "./livrees.ts";
import { apparenter, type Famille } from "./familles.ts";
import { KARTS } from "./karts.ts";
import { REGLAGES, regler } from "./voituresReglages.ts";

export type StyleCarrosserie = "citadine" | "compacte" | "coupe" | "berline" | "muscle" | "rallye" | "supercar" | "gt3rs" | "4x4"
  | "break" | "suv" | "monospace" | "cabriolet" | "pickup" | "fourgon" | "classique";

export interface VisuelVoiture {
  carrosserie: StyleCarrosserie;
  couleur: number;
  bandes?: number;
  aileron?: boolean;
  /** Silhouette et signature lumineuse particulières, dessinées par modeleVoiture.ts. */
  signature?: "gti7" | "tarn7" | "tarn7x" | "tarn7sw" | "tarn7xsw" | "estu2" | "estu2sw" | "estu3" | "estu3sw" | "arceau" | "s16" | "griffe2" | "griffe2sw" | "griffe2cc" | "griffe2rc" | "griffe2t" | "mx" | "swift" | "farallon" | "farallonhr" | "farallonx" | "farallonc" | "berl2" | (string & {});
  /** Livrée de service posée à l'atelier (voir livrees.ts). */
  service?: Service;
  /** Lumineux de toit et filets de portière. */
  taxi?: boolean;
  jantes: number;
  hauteur: number;
}

export interface Hybride {
  kW: number; thermiqueKW: number;  // moteur électrique et moteur à essence
  coupleNm: number;                 // couple maximal à l'arbre, avant la réduction
  reduction: number;                // rapport fixe entre cet arbre et les roues
  batterieWh: number;               // capacité
  batterieKW: number;               // ce que la batterie fournit ou accepte : puissance du système moins celle de l'essence
  seuilVe: number;                  // km/h : au-delà, le thermique entraîne dès qu'on accélère
  boutonVe: number;                 // km/h : limite du mode électrique choisi au bouton
  /** Hybride rechargeable. Charges de 0 à 1 ; en hybride, elle vit autour de la charge à tenir comme une petite batterie de `tamponWh`. */
  prise?: {
    kW: number; recupKW: number;    // batterie seule : ce qu'elle fournit, ce qu'elle accepte
    appelKW: number;                // en hybride, puissance de batterie qui sert à décider du réveil de l'essence
    reserve: number;                // en dessous, plus de mode électrique : la voiture roule en hybride
    reprise: number;                // rechargée jusque-là, elle repasse en électrique
    jusqua: number;                 // fin de la recharge en roulant
    chargeKW: number;               // puissance de cette recharge
    tamponWh: number;
  };
}

/** Châssis de kart : ce qui le distingue d'une voiture dans le calcul. */
export interface Kart {
  /** Charge (N) qu'un radian de braquage retire à la roue arrière intérieure : l'essieu rigide ne tourne bien qu'une roue levée. */
  delestage: number;
  /** Régimes (tr/min) où l'embrayage centrifuge commence à mordre, puis tient sans glisser. */
  embrayage: readonly [number, number];
}

export interface FicheVoiture {
  /** Marque et modèle affichés, posés par marques.ts ; `nom` devient « marque modèle ». */
  marque?: string;
  modele?: string;
  /** Version d'un modèle décliné (familles.ts). */
  famille?: Famille;
  /** Prix neuf en euros, s'il ne suit pas l'estimation de valeur.ts. */
  prix?: number;
  id: string;
  nom: string;
  categorie: string;
  architecture: string;
  description: string;
  typeSon: TypeSonMoteur;
  freinMoteur: number;
  /** Appui aérodynamique, S.Cz en m². Chiffre annoncé en kg à une vitesse donnée : kg × 9,81 / (0,6 × (km/h ÷ 3,6)²). 2,15 = 860 kg à 285 km/h. */
  appuiAero?: number;
  adherenceTerre?: number;
  turbo?: SpecTurbo;
  electrique?: boolean;
  /** Hybride à variation continue : `couple` est alors celui des deux moteurs réunis (voir physique/voiture.ts). */
  hybride?: Hybride;
  visuel: VisuelVoiture;
  /** Volume de chargement et places passagers, si différents de la règle générale. */
  emport?: { tailleMax: "S" | "M" | "L" | "XL"; emplacements: number; poidsMaxKg: number };
  passagers?: number;
  /** Véhicule de secours : rôle, équipement et citerne (voir secours.ts). */
  secours?: Secours;
  /** Transport de voyageurs : places assises et debout (voir lignesBus.ts). */
  bus?: { places: number };
  masse: number; pilote: number;     // kg
  empattement: number; voie: number; // m
  longueur: number; largeur: number;
  cgHauteur: number; cgArriere: number;
  inertieRoulis: number; inertieTangage: number; inertieLacet: number;
  rayonRoue: number; inertieRoue: number;
  raideurAvant: number; raideurArriere: number; // N/m par roue
  /** Part gardée des raideurs d'origine. Posée d'office : le carrossage perdu dans le roulis reste celui d'un train bien guidé. */
  souple?: number;
  amortAvant: number; amortArriere: number;
  barreAvant: number; barreArriere: number;     // antiroulis, N/m
  scx: number;
  couple: readonly (readonly [number, number])[];
  ralenti: number; zoneRouge?: number; rupteur: number; inertieMoteur: number;
  rapports: readonly number[]; marcheArriere: number; finale: number;
  /** Part de la puissance annoncée qui arrive vraiment aux roues, rapportée à une transmission ordinaire (1). */
  rendement?: number;
  coupleEmbrayage: number;
  freinAvant: number; freinArriere: number; freinMain: number; // N.m par roue
  braquage: number;                  // rad, aux roues
  /** Contre-braquage possible une fois l'arrière parti (rad) : réglage de glisse validé, indépendant du diamètre de la fiche technique. */ contreBraquage?: number;
  /** Train arrière qui pivote au lever de pied en courbe, de 0 (absent : il suit) à 1 (il passe devant si on lâche tout à la limite). */
  trainMobile?: number;
  autobloquant: number;              // N.m par rad/s d'écart entre les roues motrices
  transmission: "propulsion" | "traction" | "integrale";
  reservoir: number;                 // L (ou kWh si électrique)
  consoSpecifique: number;           // g/kWh
  /** Limiteur électronique de vitesse, km/h. Une préparation du moteur le lève. */
  bride?: number;
  /** Kart : essieu arrière d'une pièce, embrayage centrifuge, sans suspension ; valeurs propres à ce châssis (voir physique/voiture.ts). */
  kart?: Kart;
  /** Durée des passages, part de celle d'origine (transmission préparée). */
  passage?: number;
  ethanol?: boolean;                 // boîtier éthanol monté au garage
  /** Aucune pédale d'embrayage : double embrayage ou automatique d'origine. Posé d'office. */
  sansPedale?: boolean;
  doubleEmbrayage?: boolean;         // passages quasi sans coupure, et petit pet d'échappement à la montée
  pneuAvant: FichePneu; pneuArriere: FichePneu;
  /** Pneus de la boutique : roulement ajouté à celui de la monte d'origine, durée rapportée à la sienne, interdits sur route ouverte. */
  roulementPneus?: number; dureePneus?: number; horsRoute?: true;
}

/** 1. Citadine 3 cyl Turbo traction : légère, vive, roulis marqué. */
export const CITADINE: FicheVoiture = {
  id: "citadine", nom: "Piko 1.0", categorie: "Citadine", architecture: "3 cyl 1.0 Turbo • Traction",
  description: "Compacte légère à 3 cylindres turbo. Souple, joueuse et économique en carburant.",
  typeSon: "triple", freinMoteur: 0.9,
  turbo: { boost: 0.5, tempsReponse: 0.35, seuilRpm: 2200 },
  visuel: { carrosserie: "citadine", couleur: 0xd94c5f, jantes: 0xb4bcc8, hauteur: 1.478 },
  masse: 1010, pilote: 75,
  empattement: 2.407, voie: 1.441, longueur: 3.6, largeur: 1.645,
  cgHauteur: 0.54, cgArriere: 1.389,
  inertieRoulis: 398, inertieTangage: 1321, inertieLacet: 1388,
  rayonRoue: 0.295, inertieRoue: 0.88,
  raideurAvant: 22000, raideurArriere: 20500, amortAvant: 2600, amortArriere: 2450,
  barreAvant: 11000, barreArriere: 5500,
  scx: 0.642,
  couple: [[0, 60], [1000, 100], [1800, 155], [2500, 178], [4000, 175], [5200, 150], [6000, 122], [6500, 80]],
  ralenti: 850, zoneRouge: 5800, rupteur: 6200, inertieMoteur: 0.10,
  rapports: [3.65, 2.08, 1.38, 1.02, 0.82], marcheArriere: 3.4, finale: 4.05,
  coupleEmbrayage: 320,
  freinAvant: 1400, freinArriere: 640, freinMain: 1350,
  braquage: 0.64, autobloquant: 10,
  transmission: "traction", reservoir: 38, consoSpecifique: 245,
  pneuAvant: { mu: 0.98, derive: 19, carrossage: 0, glissement: 20, relaxation: 0.26, chargeRef: 2700 },
  pneuArriere: { mu: 1.0, derive: 22, carrossage: 0, glissement: 20, relaxation: 0.26, chargeRef: 2600 },
};

/** 2. Châssis de référence des tractions : sert de base aux modèles dérivés et aux tests, n'est plus au catalogue (l'id "gti" y désigne la Braise R). */
export const GTI: FicheVoiture = {
  id: "gti", nom: "Tarn 8 X 320", categorie: "Compacte", architecture: "4 cyl Turbo • Traction DGL",
  description: "Traction survoltée à autobloquant mécanique. Double embrayage qui claque et pète à chaque montée de rapport.",
  doubleEmbrayage: true,
  typeSon: "i4", freinMoteur: 1.0,
  turbo: { boost: 0.7, tempsReponse: 0.40, seuilRpm: 2600 },
  visuel: { carrosserie: "compacte", couleur: 0x3b6cb8, bandes: 0xf4efe2, aileron: true, jantes: 0x2b2f3a, hauteur: 1.43 },
  masse: 1280, pilote: 75,
  empattement: 2.58, voie: 1.56, longueur: 4.18, largeur: 1.80,
  cgHauteur: 0.50, cgArriere: 1.52,
  inertieRoulis: 480, inertieTangage: 1680, inertieLacet: 1800,
  rayonRoue: 0.315, inertieRoue: 1.05,
  raideurAvant: 35000, raideurArriere: 32000, amortAvant: 3500, amortArriere: 3300,
  barreAvant: 18000, barreArriere: 12000,
  scx: 0.64,
  couple: [[0, 90], [1200, 150], [2200, 260], [3200, 345], [4800, 340], [6000, 305], [6600, 265], [7100, 180]],
  ralenti: 880, zoneRouge: 6400, rupteur: 6800, inertieMoteur: 0.12,
  rapports: [3.45, 2.15, 1.48, 1.12, 0.90, 0.75], marcheArriere: 3.3, finale: 3.9,
  coupleEmbrayage: 520,
  freinAvant: 1850, freinArriere: 880, freinMain: 1650,
  braquage: 0.60, autobloquant: 90,
  transmission: "traction", reservoir: 48, consoSpecifique: 260,
  pneuAvant: { mu: 1.12, derive: 22, carrossage: 0, glissement: 23, relaxation: 0.24, chargeRef: 3400 },
  pneuArriere: { mu: 1.10, derive: 24, carrossage: 0, glissement: 22, relaxation: 0.25, chargeRef: 3200 },
};

/** 3. Coupé propulsion à quatre cylindres à plat atmosphérique (référence d'origine, paramètres physiques inchangés). */
export const COUPE: FicheVoiture = {
  id: "coupe", nom: "Kumo 2.0", categorie: "Coupé", architecture: "Boxer 4 2.0 Atmo • Propulsion",
  description: "Équilibre naturel 52/48, direction transparente et dérives progressives à la pédale.",
  typeSon: "boxer", freinMoteur: 1.0,
  visuel: { carrosserie: "coupe", couleur: 0xf0a830, aileron: true, jantes: 0xb4bcc8, hauteur: 1.285 },
  masse: 1240, pilote: 75,
  empattement: 2.57, voie: 1.533, longueur: 4.24, largeur: 1.775,
  cgHauteur: 0.47, cgArriere: 1.346,
  inertieRoulis: 480, inertieTangage: 1700, inertieLacet: 1850,
  rayonRoue: 0.315, inertieRoue: 1.1,
  raideurAvant: 32000, raideurArriere: 34000, amortAvant: 3300, amortArriere: 3300,
  barreAvant: 19000, barreArriere: 9000,
  scx: 0.62,
  couple: [[0, 80], [1000, 130], [2500, 185], [4000, 196], [5500, 206], [6600, 205], [7200, 190], [7800, 140]],
  ralenti: 850, zoneRouge: 7000, rupteur: 7500, inertieMoteur: 0.13,
  rapports: [3.63, 2.19, 1.54, 1.21, 1.0, 0.77], marcheArriere: 3.4, finale: 4.1,
  coupleEmbrayage: 420,
  freinAvant: 1750, freinArriere: 820, freinMain: 1700,
  braquage: 0.6, autobloquant: 45,
  transmission: "propulsion", reservoir: 50, consoSpecifique: 255,
  pneuAvant: { mu: 1.06, derive: 21, carrossage: 0, glissement: 22, relaxation: 0.25, chargeRef: 3300 },
  pneuArriere: { mu: 1.1, derive: 25, carrossage: 0, glissement: 22, relaxation: 0.25, chargeRef: 3300 },
};

/** 4. Berline rapide 6 cyl en ligne propulsion : allonge veloutée et grande stabilité. */
export const BERLINE_L6: FicheVoiture = {
  id: "berline_l6", nom: "Isar L6", categorie: "Berline", architecture: "6 cyl ligne 3.0 Turbo • Propulsion",
  description: "Sonorité feutrée du 6 en ligne, empattement long et relances généreuses à tout régime.",
  typeSon: "l6", freinMoteur: 1.0,
  turbo: { boost: 0.7, tempsReponse: 0.32, seuilRpm: 2300 },
  visuel: { carrosserie: "berline", couleur: 0x3f6e59, jantes: 0xc2c8d2, hauteur: 1.435 },
  masse: 1560, pilote: 75,
  empattement: 2.851, voie: 1.589, longueur: 4.709, largeur: 1.827,
  cgHauteur: 0.495, cgArriere: 1.436,
  inertieRoulis: 611, inertieTangage: 2402, inertieLacet: 2606,
  rayonRoue: 0.33, inertieRoue: 1.25,
  raideurAvant: 34000, raideurArriere: 36000, amortAvant: 3600, amortArriere: 3700,
  barreAvant: 20000, barreArriere: 11000,
  scx: 0.657,
  couple: [[0, 140], [1000, 240], [2000, 340], [3500, 410], [5000, 415], [6400, 375], [7000, 330], [7600, 210]],
  ralenti: 750, zoneRouge: 6700, rupteur: 7200, inertieMoteur: 0.16,
  rapports: [3.85, 2.32, 1.56, 1.20, 0.96, 0.76], marcheArriere: 3.4, finale: 3.65,
  coupleEmbrayage: 620,
  freinAvant: 2150, freinArriere: 1050, freinMain: 1900,
  braquage: 0.58, autobloquant: 75,
  transmission: "propulsion", reservoir: 60, consoSpecifique: 258,
  pneuAvant: { mu: 1.12, derive: 22, carrossage: 0, glissement: 23, relaxation: 0.25, chargeRef: 4000 },
  pneuArriere: { mu: 1.16, derive: 26, carrossage: 0, glissement: 24, relaxation: 0.25, chargeRef: 4100 },
};

/** 5. Muscle Car V8 5.0 atmo propulsion : couple massif, voix grave, allonge jusqu'à 7 200 tr/min. */
export const MUSCLE_V8: FicheVoiture = {
  id: "muscle_v8", nom: "Palomino V8", categorie: "Muscle", architecture: "V8 5.0 Atmo • Propulsion",
  description: "Couple massif dès le bas régime, gros frein moteur et arrière joueur sur demande.",
  typeSon: "v8", freinMoteur: 1.3,
  visuel: { carrosserie: "muscle", couleur: 0xb82e2a, jantes: 0x262934, hauteur: 1.381 },
  masse: 1650, pilote: 75,
  empattement: 2.72, voie: 1.64, longueur: 4.784, largeur: 1.916,
  cgHauteur: 0.51, cgArriere: 1.46,
  inertieRoulis: 690, inertieTangage: 2600, inertieLacet: 2800,
  rayonRoue: 0.34, inertieRoue: 1.38,
  raideurAvant: 36000, raideurArriere: 35000, amortAvant: 3600, amortArriere: 3500,
  barreAvant: 21000, barreArriere: 10500,
  scx: 0.72,
  couple: [[0, 220], [1000, 355], [2200, 455], [3800, 520], [5000, 535], [6000, 505], [6500, 486], [7200, 410], [7600, 260]],
  ralenti: 700, zoneRouge: 6800, rupteur: 7200, inertieMoteur: 0.21,
  rapports: [3.25, 2.02, 1.40, 1.06, 0.84, 0.68], marcheArriere: 3.1, finale: 3.73,
  coupleEmbrayage: 760,
  freinAvant: 2250, freinArriere: 1120, freinMain: 2000,
  braquage: 0.58, autobloquant: 110,
  transmission: "propulsion", reservoir: 64, consoSpecifique: 285,
  pneuAvant: { mu: 1.12, derive: 21, carrossage: 0, glissement: 22, relaxation: 0.25, chargeRef: 4200 },
  pneuArriere: { mu: 1.14, derive: 25, carrossage: 0, glissement: 23, relaxation: 0.25, chargeRef: 4200 },
};

/** 6. Rallye 4 cyl Boxer Turbo intégrale : reine des cols mouillés et du gravier. */
export const RALLYE: FicheVoiture = {
  id: "rallye", nom: "Arashi Turbo", categorie: "Rallye", architecture: "Boxer 4 2.5 Turbo • Intégrale",
  description: "Motricité intégrale sous la pluie et sur gravier, boost franc dès 2 500 tr/min.",
  typeSon: "boxer", freinMoteur: 1.1, adherenceTerre: 0.45,
  turbo: { boost: 0.85, tempsReponse: 0.38, seuilRpm: 2500 },
  visuel: { carrosserie: "rallye", couleur: 0x2251a8, aileron: true, jantes: 0xf2b53c, hauteur: 1.475 },
  masse: 1380, pilote: 75,
  empattement: 2.65, voie: 1.558, longueur: 4.595, largeur: 1.795,
  cgHauteur: 0.512, cgArriere: 1.417,
  inertieRoulis: 506, inertieTangage: 1952, inertieLacet: 2110,
  rayonRoue: 0.32, inertieRoue: 1.12,
  raideurAvant: 30000, raideurArriere: 31000, amortAvant: 3400, amortArriere: 3450,
  barreAvant: 16500, barreArriere: 11500,
  scx: 0.707,
  couple: [[0, 120], [1200, 185], [2200, 275], [3200, 405], [4500, 420], [6000, 375], [7000, 315], [7500, 255], [7800, 170]],
  ralenti: 900, zoneRouge: 6800, rupteur: 7500, inertieMoteur: 0.13,
  rapports: [3.63, 2.32, 1.68, 1.28, 1.00, 0.80], marcheArriere: 3.4, finale: 3.9,
  coupleEmbrayage: 640,
  freinAvant: 2000, freinArriere: 960, freinMain: 1850,
  braquage: 0.62, autobloquant: 85,
  transmission: "integrale", reservoir: 55, consoSpecifique: 278,
  pneuAvant: { mu: 1.14, derive: 22, carrossage: 0, glissement: 23, relaxation: 0.24, chargeRef: 3600 },
  pneuArriere: { mu: 1.14, derive: 25, carrossage: 0, glissement: 23, relaxation: 0.24, chargeRef: 3600 },
};

/** 7. Track car Flat-6 4.0 atmo moteur arrière (type Boxer Piste). */
export const GT3_RS: FicheVoiture = {
  id: "gt3rs", nom: "Boxer Piste 4.0", categorie: "Piste", architecture: "Flat-6 4.0 Atmo • Propulsion",
  description: "Flat-6 atmosphérique hurlant à 9 000 tr/min, moteur arrière, appui DRS massif et train avant chirurgical.",
  typeSon: "flat6", freinMoteur: 1.15, appuiAero: 2.15,
  visuel: { carrosserie: "gt3rs", couleur: 0xeef1f5, aileron: true, jantes: 0xc99c38, hauteur: 1.322 },
  passagers: 1,
  masse: 1450, pilote: 75,
  empattement: 2.457, voie: 1.64, longueur: 4.572, largeur: 1.9,
  cgHauteur: 0.40, cgArriere: 0.959,
  inertieRoulis: 450, inertieTangage: 1680, inertieLacet: 1880,
  rayonRoue: 0.34, inertieRoue: 1.22,
  raideurAvant: 58000, raideurArriere: 68000, amortAvant: 5000, amortArriere: 5600,
  barreAvant: 30000, barreArriere: 20000,
  scx: 0.78,
  couple: [[0, 175], [1500, 290], [3000, 370], [4500, 425], [6300, 465], [7500, 455], [8500, 434], [9000, 380], [9300, 230]],
  ralenti: 950, zoneRouge: 8800, rupteur: 9000, inertieMoteur: 0.085,
  rapports: [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84], marcheArriere: 3.5, finale: 3.96,
  coupleEmbrayage: 760,
  freinAvant: 2900, freinArriere: 1650, freinMain: 1950,
  braquage: 0.57, autobloquant: 140,
  transmission: "propulsion", reservoir: 64, consoSpecifique: 282,
  pneuAvant: { mu: 1.28, derive: 25, carrossage: 0, glissement: 26, relaxation: 0.21, chargeRef: 3800 },
  pneuArriere: { mu: 1.32, derive: 29, carrossage: 0, glissement: 27, relaxation: 0.21, chargeRef: 4700 },
};

/** 8. Supercar V10 central arrière : 606 ch, 8 900 tr/min, gros appui aéro. */
export const SUPERCAR: FicheVoiture = {
  id: "supercar", nom: "Novillo V10", categorie: "Supercar", architecture: "V10 5.2 • Propulsion",
  description: "Moteur central hurlant jusqu'à 8 900 tr/min, appui aéro massif et plus de 325 km/h.",
  typeSon: "v10", freinMoteur: 0.95, appuiAero: 0.8,
  visuel: { carrosserie: "supercar", couleur: 0xf26419, aileron: true, jantes: 0x1d2028, hauteur: 1.165 },
  passagers: 1,
  masse: 1370, pilote: 75,
  empattement: 2.62, voie: 1.657, longueur: 4.52, largeur: 1.933,
  cgHauteur: 0.38, cgArriere: 1.137,
  inertieRoulis: 440, inertieTangage: 1750, inertieLacet: 1950,
  rayonRoue: 0.335, inertieRoue: 1.25,
  raideurAvant: 52000, raideurArriere: 62000, amortAvant: 4600, amortArriere: 5100,
  barreAvant: 28000, barreArriere: 18000,
  scx: 0.66,
  couple: [[0, 210], [1500, 340], [3500, 460], [5500, 530], [6800, 555], [7800, 540], [8600, 495], [9100, 340]],
  ralenti: 1050, zoneRouge: 8500, rupteur: 8900, inertieMoteur: 0.10,
  rapports: [3.15, 2.15, 1.56, 1.22, 0.98, 0.80], marcheArriere: 3.1, finale: 3.85,
  coupleEmbrayage: 860,
  freinAvant: 2650, freinArriere: 1450, freinMain: 1900,
  braquage: 0.55, autobloquant: 120,
  transmission: "propulsion", reservoir: 70, consoSpecifique: 295,
  pneuAvant: { mu: 1.24, derive: 24, carrossage: 0, glissement: 25, relaxation: 0.22, chargeRef: 3600 },
  pneuArriere: { mu: 1.28, derive: 28, carrossage: 0, glissement: 26, relaxation: 0.22, chargeRef: 4200 },
};

/** 9. Tout-terrain 4×4 V6 : lourd, haut perché, débattements souples, passe partout. */
export const QUATRE4: FicheVoiture = {
  id: "4x4", nom: "Ridge V6", categorie: "4×4", architecture: "V6 3.6 • Intégrale",
  description: "Garde au sol relevée, pneus tout-terrain et 78 L de réservoir pour explorer hors bitume.",
  typeSon: "v6", freinMoteur: 1.25, adherenceTerre: 0.65,
  visuel: { carrosserie: "4x4", couleur: 0x6b7c54, jantes: 0x39404e, hauteur: 1.84 },
  masse: 2050, pilote: 75,
  empattement: 2.947, voie: 1.66, longueur: 4.75, largeur: 1.877,
  cgHauteur: 0.70, cgArriere: 1.40,
  inertieRoulis: 980, inertieTangage: 3400, inertieLacet: 3600,
  rayonRoue: 0.40, inertieRoue: 1.85,
  raideurAvant: 35000, raideurArriere: 37000, amortAvant: 5400, amortArriere: 5700,
  barreAvant: 21000, barreArriere: 13000,
  scx: 1.08,
  couple: [[0, 160], [1000, 260], [2200, 335], [3800, 360], [5000, 345], [5900, 290], [6400, 200]],
  ralenti: 750, zoneRouge: 5800, rupteur: 6200, inertieMoteur: 0.20,
  rapports: [3.95, 2.38, 1.56, 1.12, 0.86], marcheArriere: 3.6, finale: 4.25,
  coupleEmbrayage: 640,
  freinAvant: 2300, freinArriere: 1250, freinMain: 2200,
  braquage: 0.62, autobloquant: 100,
  transmission: "integrale", reservoir: 78, consoSpecifique: 270,
  pneuAvant: { mu: 0.98, derive: 18, carrossage: 0, glissement: 19, relaxation: 0.29, chargeRef: 5300 },
  pneuArriere: { mu: 1.00, derive: 21, carrossage: 0, glissement: 19, relaxation: 0.29, chargeRef: 5300 },
};

/** 10. Berline électrique bimoteur intégrale : silence, couple immédiat, zéro perte en altitude. */
export const VOITURE_ELEC: FicheVoiture = {
  id: "electrique", nom: "Volute", categorie: "Électrique", architecture: "Électrique • Intégrale",
  description: "Poussée instantanée sans changement de rapport, centre de gravité bas et 100 % en altitude.",
  typeSon: "elec", freinMoteur: 1.25, electrique: true,
  visuel: { carrosserie: "berline", couleur: 0xe6ebf0, jantes: 0x2b2f3a, hauteur: 1.44 },
  masse: 1880, pilote: 75,
  empattement: 2.875, voie: 1.62, longueur: 4.72, largeur: 1.86,
  cgHauteur: 0.44, cgArriere: 1.43,
  inertieRoulis: 690, inertieTangage: 2600, inertieLacet: 2800,
  rayonRoue: 0.33, inertieRoue: 1.28,
  raideurAvant: 40000, raideurArriere: 42000, amortAvant: 4000, amortArriere: 4100,
  barreAvant: 22000, barreArriere: 14000,
  scx: 0.54,
  couple: [[0, 640], [3500, 630], [6000, 520], [9000, 365], [12000, 250], [14000, 195], [14500, 90]],
  ralenti: 0, zoneRouge: 13500, rupteur: 14000, inertieMoteur: 0.16,
  rapports: [1.0], marcheArriere: 1.0, finale: 7.0,
  coupleEmbrayage: 1200,
  freinAvant: 2450, freinArriere: 1300, freinMain: 2000,
  braquage: 0.58, autobloquant: 100,
  transmission: "integrale", reservoir: 75, consoSpecifique: 0,
  pneuAvant: { mu: 1.16, derive: 23, carrossage: 0, glissement: 24, relaxation: 0.24, chargeRef: 4800 },
  pneuArriere: { mu: 1.18, derive: 26, carrossage: 0, glissement: 24, relaxation: 0.24, chargeRef: 4800 },
};

export const VOITURES: readonly FicheVoiture[] = [
  CITADINE, COUPE, BERLINE_L6, MUSCLE_V8, RALLYE, GT3_RS, SUPERCAR, QUATRE4, VOITURE_ELEC,
  ...voituresDerivees({ CITADINE, GTI, COUPE, BERLINE_L6, MUSCLE_V8, RALLYE, GT3_RS, SUPERCAR, QUATRE4, VOITURE_ELEC }),
  ...VOITURES_SECOURS,
  ...VOITURES_BUS,
];

/** Ce que vendent et exposent les concessions : les véhicules de secours et les autobus se prennent au garage, jamais en vitrine. */
export const VOITURES_EN_VENTE: readonly FicheVoiture[] = VOITURES.filter((f) => !f.secours && !f.bus);

/**
 * Les inerties des fiches venaient d'une règle trop légère : 0,84 m·a·b en lacet, quand les mesures publiées (Heydinger et al., SAE 1999-01-1336, moyennes par
 * catégorie) donnent 1,03 à 1,05 en comptant toute la masse. Même correction pour toutes ; autobus et camions, calculés à part, sont déjà dans les mesures.
 */
/**
 * Caisse plus libre que les fiches d'origine, trop fermes (2,9 °/g pour une compacte sportive) : ressorts, barres et amortisseurs cèdent ensemble, donc la charge se répartit
 * entre les roues comme avant et la tenue ne change pas ; seuls le roulis, la plongée et le cabrage grandissent. Une monte de piste reste plus tenue. Mesure : `banc-transfert.mts`.
 */
const SOUPLE = { route: 0.7, piste: 0.82 };
const INERTIE = { lacet: 1.18, tangage: 1.18, roulis: 1.08 };
for (const f of VOITURES) {
  regler(f, REGLAGES[f.id]);
  if (f.doubleEmbrayage || AUTO_DORIGINE.has(f.id)) f.sansPedale = true;
  if (f.masse <= 3600) { f.inertieLacet = Math.round(f.inertieLacet * INERTIE.lacet); f.inertieTangage = Math.round(f.inertieTangage * INERTIE.tangage); f.inertieRoulis = Math.round(f.inertieRoulis * INERTIE.roulis); }
  const p = PNEUS[f.id]; if (p) { f.pneuAvant = { ...f.pneuAvant, largeur: p[0], gomme: p[2] }; f.pneuArriere = { ...f.pneuArriere, largeur: p[1], gomme: p[2] }; }
  if (!f.kart && !f.bus && !f.secours) {
    const k = f.souple = f.pneuAvant.gomme === "semi" ? SOUPLE.piste : SOUPLE.route, a = Math.sqrt(k);
    for (const c of ["raideurAvant", "raideurArriere", "barreAvant", "barreArriere"] as const) f[c] = Math.round(f[c] * k);
    f.amortAvant = Math.round(f.amortAvant * a); f.amortArriere = Math.round(f.amortArriere * a);
  }
  // Une propulsion se règle avec la barre arrière : l'avant intérieur reste posé et le train avant mord mieux. Franchement sur des pneus de piste, à peine ailleurs.
  if (f.transmission === "propulsion" && !f.kart && !f.bus && !f.secours) { const k = f.pneuAvant.gomme === "semi" ? 0.5 : 0.2; f.barreAvant = Math.round(f.barreAvant * (1 - k)); f.barreArriere = Math.round(f.barreArriere * (1 + k)); }
}

for (const f of VOITURES) { const d = diametreBraquage(f.id); if (d !== null) { const a = angleDe(d, f.empattement, f.voie); f.contreBraquage = Math.max(a, f.braquage); f.braquage = a; } }
baptiser("voiture", VOITURES);
apparenter("voiture", VOITURES);

export const voitureParId = (id: string): FicheVoiture => VOITURES.find((v) => v.id === id) ?? KARTS.find((k) => k.id === id) ?? COUPE;
