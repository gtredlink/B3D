import type { FichePneu } from "./physique/pneu.ts";
import type { SpecTurbo, TypeSonMoteur } from "./physique/vehicule.ts";

export type StyleCarrosserie = "citadine" | "compacte" | "coupe" | "berline" | "muscle" | "rallye" | "supercar" | "4x4";

export interface VisuelVoiture {
  carrosserie: StyleCarrosserie;
  couleur: number;
  bandes?: number;
  aileron?: boolean;
  jantes: number;
  hauteur: number;
}

export interface FicheVoiture {
  id: string;
  nom: string;
  categorie: string;
  architecture: string;
  description: string;
  typeSon: TypeSonMoteur;
  freinMoteur: number;
  appuiAero?: number;
  adherenceTerre?: number;
  turbo?: SpecTurbo;
  electrique?: boolean;
  visuel: VisuelVoiture;
  masse: number; pilote: number;     // kg
  empattement: number; voie: number; // m
  longueur: number; largeur: number;
  cgHauteur: number; cgArriere: number;
  inertieRoulis: number; inertieTangage: number; inertieLacet: number;
  rayonRoue: number; inertieRoue: number;
  raideurAvant: number; raideurArriere: number; // N/m par roue
  amortAvant: number; amortArriere: number;
  barreAvant: number; barreArriere: number;     // antiroulis, N/m
  scx: number;
  couple: readonly (readonly [number, number])[];
  ralenti: number; rupteur: number; inertieMoteur: number;
  rapports: readonly number[]; marcheArriere: number; finale: number;
  coupleEmbrayage: number;
  freinAvant: number; freinArriere: number; freinMain: number; // N.m par roue
  braquage: number;                  // rad, aux roues
  autobloquant: number;              // N.m par rad/s d'écart entre les roues motrices
  transmission: "propulsion" | "traction" | "integrale";
  reservoir: number;                 // L (ou kWh si électrique)
  consoSpecifique: number;           // g/kWh
  pneuAvant: FichePneu; pneuArriere: FichePneu;
}

/** 1. Citadine 3 cyl Turbo traction : légère, vive, roulis marqué. */
export const CITADINE: FicheVoiture = {
  id: "citadine", nom: "Pivoine 1.0 T", categorie: "Citadine", architecture: "3 cyl Turbo • Traction",
  description: "Compacte légère à 3 cylindres turbo. Souple, joueuse et économique en carburant.",
  typeSon: "triple", freinMoteur: 0.9,
  turbo: { boost: 0.5, tempsReponse: 0.35, seuilRpm: 2200 },
  visuel: { carrosserie: "citadine", couleur: 0xd94c5f, jantes: 0xb4bcc8, hauteur: 1.48 },
  masse: 1010, pilote: 75,
  empattement: 2.46, voie: 1.48, longueur: 3.78, largeur: 1.69,
  cgHauteur: 0.54, cgArriere: 1.42,
  inertieRoulis: 420, inertieTangage: 1380, inertieLacet: 1450,
  rayonRoue: 0.295, inertieRoue: 0.88,
  raideurAvant: 22000, raideurArriere: 20500, amortAvant: 2600, amortArriere: 2450,
  barreAvant: 11000, barreArriere: 5500,
  scx: 0.66,
  couple: [[0, 60], [1000, 100], [1800, 155], [2500, 178], [4000, 175], [5200, 150], [6000, 122], [6500, 80]],
  ralenti: 850, rupteur: 6200, inertieMoteur: 0.10,
  rapports: [3.65, 2.08, 1.38, 1.02, 0.82], marcheArriere: 3.4, finale: 4.05,
  coupleEmbrayage: 320,
  freinAvant: 1400, freinArriere: 640, freinMain: 1350,
  braquage: 0.64, autobloquant: 10,
  transmission: "traction", reservoir: 38, consoSpecifique: 245,
  pneuAvant: { mu: 0.98, derive: 19, carrossage: 0, glissement: 20, relaxation: 0.26, chargeRef: 2700 },
  pneuArriere: { mu: 1.0, derive: 22, carrossage: 0, glissement: 20, relaxation: 0.26, chargeRef: 2600 },
};

/** 2. Compacte sportive 4 cyl Turbo traction avec DGL. */
export const GTI: FicheVoiture = {
  id: "gti", nom: "Braise 260 GTI", categorie: "Compacte", architecture: "4 cyl Turbo • Traction DGL",
  description: "Traction survoltée à autobloquant mécanique. Motricité incisive et léger effet turbo.",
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
  scx: 0.67,
  couple: [[0, 90], [1200, 150], [2200, 260], [3200, 345], [4800, 340], [6000, 305], [6600, 265], [7100, 180]],
  ralenti: 880, rupteur: 6800, inertieMoteur: 0.12,
  rapports: [3.45, 2.15, 1.48, 1.12, 0.90, 0.75], marcheArriere: 3.3, finale: 3.9,
  coupleEmbrayage: 520,
  freinAvant: 1850, freinArriere: 880, freinMain: 1650,
  braquage: 0.60, autobloquant: 90,
  transmission: "traction", reservoir: 48, consoSpecifique: 260,
  pneuAvant: { mu: 1.12, derive: 22, carrossage: 0, glissement: 23, relaxation: 0.24, chargeRef: 3400 },
  pneuArriere: { mu: 1.10, derive: 24, carrossage: 0, glissement: 22, relaxation: 0.25, chargeRef: 3200 },
};

/** 3. Coupé propulsion 4 cyl atmo (référence d'origine, paramètres physiques inchangés). */
export const COUPE: FicheVoiture = {
  id: "coupe", nom: "Solano 200 GT", categorie: "Coupé", architecture: "4 cyl Atmo • Propulsion",
  description: "Équilibre naturel 52/48, direction transparente et dérives progressives à la pédale.",
  typeSon: "i4", freinMoteur: 1.0,
  visuel: { carrosserie: "coupe", couleur: 0xf0a830, bandes: 0x1d2028, aileron: true, jantes: 0xb4bcc8, hauteur: 1.29 },
  masse: 1240, pilote: 75,
  empattement: 2.52, voie: 1.52, longueur: 4.2, largeur: 1.76,
  cgHauteur: 0.47, cgArriere: 1.32,
  inertieRoulis: 480, inertieTangage: 1700, inertieLacet: 1850,
  rayonRoue: 0.315, inertieRoue: 1.1,
  raideurAvant: 32000, raideurArriere: 34000, amortAvant: 3300, amortArriere: 3300,
  barreAvant: 19000, barreArriere: 9000,
  scx: 0.62,
  couple: [[0, 80], [1000, 130], [2500, 185], [4000, 196], [5500, 206], [6600, 205], [7200, 190], [7800, 140]],
  ralenti: 850, rupteur: 7500, inertieMoteur: 0.13,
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
  id: "berline_l6", nom: "Valmont 340i", categorie: "Berline", architecture: "6 cyl ligne • Propulsion",
  description: "Sonorité feutrée du 6 en ligne, empattement long et relances généreuses à tout régime.",
  typeSon: "l6", freinMoteur: 1.0,
  visuel: { carrosserie: "berline", couleur: 0x3f6e59, jantes: 0xc2c8d2, hauteur: 1.41 },
  masse: 1560, pilote: 75,
  empattement: 2.82, voie: 1.60, longueur: 4.68, largeur: 1.84,
  cgHauteur: 0.49, cgArriere: 1.42,
  inertieRoulis: 620, inertieTangage: 2350, inertieLacet: 2550,
  rayonRoue: 0.33, inertieRoue: 1.25,
  raideurAvant: 34000, raideurArriere: 36000, amortAvant: 3600, amortArriere: 3700,
  barreAvant: 20000, barreArriere: 11000,
  scx: 0.65,
  couple: [[0, 140], [1000, 240], [2000, 340], [3500, 410], [5000, 415], [6400, 375], [7000, 330], [7600, 210]],
  ralenti: 750, rupteur: 7200, inertieMoteur: 0.16,
  rapports: [3.85, 2.32, 1.56, 1.20, 0.96, 0.76], marcheArriere: 3.4, finale: 3.25,
  coupleEmbrayage: 620,
  freinAvant: 2150, freinArriere: 1050, freinMain: 1900,
  braquage: 0.58, autobloquant: 75,
  transmission: "propulsion", reservoir: 60, consoSpecifique: 258,
  pneuAvant: { mu: 1.12, derive: 22, carrossage: 0, glissement: 23, relaxation: 0.25, chargeRef: 4000 },
  pneuArriere: { mu: 1.16, derive: 26, carrossage: 0, glissement: 24, relaxation: 0.25, chargeRef: 4100 },
};

/** 5. Muscle Car V8 5.0 atmo propulsion : couple monstrueux, voix grave, drift facile. */
export const MUSCLE_V8: FicheVoiture = {
  id: "muscle_v8", nom: "Tonnerre V8 5.0", categorie: "Muscle", architecture: "V8 5.0 Atmo • Propulsion",
  description: "Couple massif dès le bas régime, gros frein moteur et arrière joueur sur demande.",
  typeSon: "v8", freinMoteur: 1.3,
  visuel: { carrosserie: "muscle", couleur: 0xb82e2a, bandes: 0xf4efe2, jantes: 0x262934, hauteur: 1.36 },
  masse: 1650, pilote: 75,
  empattement: 2.72, voie: 1.64, longueur: 4.74, largeur: 1.90,
  cgHauteur: 0.51, cgArriere: 1.46,
  inertieRoulis: 690, inertieTangage: 2600, inertieLacet: 2800,
  rayonRoue: 0.34, inertieRoue: 1.38,
  raideurAvant: 36000, raideurArriere: 35000, amortAvant: 3600, amortArriere: 3500,
  barreAvant: 21000, barreArriere: 10500,
  scx: 0.72,
  couple: [[0, 210], [1000, 340], [2200, 445], [3800, 515], [5000, 535], [6000, 505], [6600, 455], [7000, 300]],
  ralenti: 700, rupteur: 6600, inertieMoteur: 0.22,
  rapports: [3.25, 2.02, 1.40, 1.06, 0.84, 0.68], marcheArriere: 3.1, finale: 3.55,
  coupleEmbrayage: 740,
  freinAvant: 2250, freinArriere: 1120, freinMain: 2000,
  braquage: 0.58, autobloquant: 110,
  transmission: "propulsion", reservoir: 64, consoSpecifique: 285,
  pneuAvant: { mu: 1.12, derive: 21, carrossage: 0, glissement: 22, relaxation: 0.25, chargeRef: 4200 },
  pneuArriere: { mu: 1.14, derive: 25, carrossage: 0, glissement: 23, relaxation: 0.25, chargeRef: 4200 },
};

/** 6. Rallye 4 cyl Boxer Turbo intégrale : reine des cols mouillés et du gravier. */
export const RALLYE: FicheVoiture = {
  id: "rallye", nom: "Cimes RS4", categorie: "Rallye", architecture: "Boxer 4 Turbo • Intégrale",
  description: "Motricité intégrale impériale sous la pluie et sur gravier, coup de boost franc à 3 000 tr/min.",
  typeSon: "boxer", freinMoteur: 1.1, adherenceTerre: 0.45,
  turbo: { boost: 0.85, tempsReponse: 0.48, seuilRpm: 3000 },
  visuel: { carrosserie: "rallye", couleur: 0x2251a8, bandes: 0xf2b53c, aileron: true, jantes: 0xf2b53c, hauteur: 1.42 },
  masse: 1380, pilote: 75,
  empattement: 2.58, voie: 1.58, longueur: 4.38, largeur: 1.82,
  cgHauteur: 0.50, cgArriere: 1.38,
  inertieRoulis: 520, inertieTangage: 1850, inertieLacet: 2000,
  rayonRoue: 0.32, inertieRoue: 1.12,
  raideurAvant: 30000, raideurArriere: 31000, amortAvant: 3400, amortArriere: 3450,
  barreAvant: 16500, barreArriere: 11500,
  scx: 0.69,
  couple: [[0, 95], [1200, 155], [2200, 235], [3200, 390], [4500, 415], [6000, 370], [7000, 305], [7600, 210]],
  ralenti: 900, rupteur: 7400, inertieMoteur: 0.13,
  rapports: [3.63, 2.32, 1.68, 1.28, 1.00, 0.80], marcheArriere: 3.4, finale: 3.9,
  coupleEmbrayage: 620,
  freinAvant: 2000, freinArriere: 960, freinMain: 1850,
  braquage: 0.62, autobloquant: 85,
  transmission: "integrale", reservoir: 55, consoSpecifique: 278,
  pneuAvant: { mu: 1.14, derive: 22, carrossage: 0, glissement: 23, relaxation: 0.24, chargeRef: 3600 },
  pneuArriere: { mu: 1.14, derive: 25, carrossage: 0, glissement: 23, relaxation: 0.24, chargeRef: 3600 },
};

/** 7. Supercar V10 central arrière : 610 ch, 8 900 tr/min, gros appui aéro. */
export const SUPERCAR: FicheVoiture = {
  id: "supercar", nom: "Vento V10", categorie: "Supercar", architecture: "V10 5.2 • Propulsion",
  description: "Moteur central hurlant jusqu'à 8 900 tr/min, appui aéro massif et plus de 315 km/h.",
  typeSon: "v10", freinMoteur: 0.95, appuiAero: 1.4,
  visuel: { carrosserie: "supercar", couleur: 0xf26419, aileron: true, jantes: 0x1d2028, hauteur: 1.12 },
  masse: 1370, pilote: 75,
  empattement: 2.65, voie: 1.68, longueur: 4.48, largeur: 1.96,
  cgHauteur: 0.38, cgArriere: 1.15,
  inertieRoulis: 440, inertieTangage: 1750, inertieLacet: 1950,
  rayonRoue: 0.335, inertieRoue: 1.25,
  raideurAvant: 52000, raideurArriere: 62000, amortAvant: 4600, amortArriere: 5100,
  barreAvant: 28000, barreArriere: 18000,
  scx: 0.56,
  couple: [[0, 160], [1500, 290], [3500, 440], [5500, 520], [6800, 555], [7800, 540], [8600, 495], [9100, 340]],
  ralenti: 1050, rupteur: 8900, inertieMoteur: 0.10,
  rapports: [3.15, 2.15, 1.56, 1.22, 0.98, 0.80], marcheArriere: 3.1, finale: 3.45,
  coupleEmbrayage: 800,
  freinAvant: 2650, freinArriere: 1450, freinMain: 1900,
  braquage: 0.55, autobloquant: 120,
  transmission: "propulsion", reservoir: 70, consoSpecifique: 295,
  pneuAvant: { mu: 1.24, derive: 24, carrossage: 0, glissement: 25, relaxation: 0.22, chargeRef: 3600 },
  pneuArriere: { mu: 1.28, derive: 28, carrossage: 0, glissement: 26, relaxation: 0.22, chargeRef: 4200 },
};

/** 8. Tout-terrain 4×4 V6 : lourd, haut perché, débattements souples, passe partout. */
export const QUATRE4: FicheVoiture = {
  id: "4x4", nom: "Bivouac 4×4 V6", categorie: "4×4", architecture: "V6 3.5 • Intégrale",
  description: "Garde au sol relevée, pneus tout-terrain et 78 L de réservoir pour explorer hors bitume.",
  typeSon: "l6", freinMoteur: 1.25, adherenceTerre: 0.65,
  visuel: { carrosserie: "4x4", couleur: 0x6b7c54, jantes: 0x39404e, hauteur: 1.86 },
  masse: 2050, pilote: 75,
  empattement: 2.75, voie: 1.66, longueur: 4.58, largeur: 1.90,
  cgHauteur: 0.70, cgArriere: 1.40,
  inertieRoulis: 980, inertieTangage: 3400, inertieLacet: 3600,
  rayonRoue: 0.40, inertieRoue: 1.85,
  raideurAvant: 28000, raideurArriere: 30000, amortAvant: 3400, amortArriere: 3600,
  barreAvant: 12000, barreArriere: 8000,
  scx: 1.08,
  couple: [[0, 140], [1000, 245], [2200, 325], [3800, 355], [5000, 345], [5900, 290], [6400, 200]],
  ralenti: 750, rupteur: 6200, inertieMoteur: 0.20,
  rapports: [3.95, 2.38, 1.56, 1.12, 0.86], marcheArriere: 3.6, finale: 3.9,
  coupleEmbrayage: 620,
  freinAvant: 2300, freinArriere: 1250, freinMain: 2200,
  braquage: 0.62, autobloquant: 100,
  transmission: "integrale", reservoir: 78, consoSpecifique: 270,
  pneuAvant: { mu: 0.98, derive: 18, carrossage: 0, glissement: 19, relaxation: 0.29, chargeRef: 5300 },
  pneuArriere: { mu: 1.00, derive: 21, carrossage: 0, glissement: 19, relaxation: 0.29, chargeRef: 5300 },
};

/** 9. Berline électrique bimoteur intégrale : silence, couple immédiat, zéro perte en altitude. */
export const VOITURE_ELEC: FicheVoiture = {
  id: "electrique", nom: "Éclair EV AWD", categorie: "Électrique", architecture: "Électrique • Intégrale",
  description: "Poussée instantanée sans changement de rapport, centre de gravité bas et 100 % en altitude.",
  typeSon: "elec", freinMoteur: 1.25, electrique: true,
  visuel: { carrosserie: "berline", couleur: 0xe6ebf0, bandes: 0x3ec4c4, jantes: 0x2b2f3a, hauteur: 1.40 },
  masse: 1880, pilote: 75,
  empattement: 2.86, voie: 1.62, longueur: 4.68, largeur: 1.86,
  cgHauteur: 0.44, cgArriere: 1.43,
  inertieRoulis: 690, inertieTangage: 2600, inertieLacet: 2800,
  rayonRoue: 0.33, inertieRoue: 1.28,
  raideurAvant: 40000, raideurArriere: 42000, amortAvant: 4000, amortArriere: 4100,
  barreAvant: 22000, barreArriere: 14000,
  scx: 0.54,
  couple: [[0, 560], [3000, 560], [6000, 505], [9000, 345], [12000, 235], [14000, 175]],
  ralenti: 0, rupteur: 14000, inertieMoteur: 0.16,
  rapports: [1.0], marcheArriere: 1.0, finale: 8.8,
  coupleEmbrayage: 1100,
  freinAvant: 2450, freinArriere: 1300, freinMain: 2000,
  braquage: 0.58, autobloquant: 100,
  transmission: "integrale", reservoir: 75, consoSpecifique: 0,
  pneuAvant: { mu: 1.16, derive: 23, carrossage: 0, glissement: 24, relaxation: 0.24, chargeRef: 4800 },
  pneuArriere: { mu: 1.18, derive: 26, carrossage: 0, glissement: 24, relaxation: 0.24, chargeRef: 4800 },
};

export const VOITURES: readonly FicheVoiture[] = [
  CITADINE, GTI, COUPE, BERLINE_L6, MUSCLE_V8, RALLYE, SUPERCAR, QUATRE4, VOITURE_ELEC,
];

export const voitureParId = (id: string): FicheVoiture => VOITURES.find((v) => v.id === id) ?? COUPE;
