import type { FichePneu } from "./physique/pneu.ts";
import type { TypeSonMoteur } from "./physique/vehicule.ts";

export type StyleMoto = "125" | "supermotard" | "retro500" | "roadster" | "trail" | "custom" | "triple" | "sportive" | "gt" | "electrique";

export interface VisuelMoto {
  style: StyleMoto;
  couleur: number;
  accent: number;
  jantes: number;
  piloteCouleur?: number;
}

export interface FicheMoto {
  id: string;
  nom: string;
  categorie: string;
  architecture: string;
  description: string;
  typeSon: TypeSonMoteur;
  freinMoteur: number;    // multiplicateur de frein moteur (1 = roadster)
  appuiAero?: number;     // S.Cz vertical (sportive à ailerons)
  adherenceTerre?: number; // 0..1 : bonus relatif hors bitume (tétines/mixtes)
  electrique?: boolean;
  visuel: VisuelMoto;
  masse: number;          // kg, pleins faits
  pilote: number;         // kg, équipé
  empattement: number;    // m
  cgHauteur: number;      // m, moto + pilote
  cgArriere: number;      // m, distance du centre de gravité à la roue arrière
  inertieRoulis: number;  // kg.m²
  inertieTangage: number;
  inertieLacet: number;
  angleColonne: number;   // rad
  chasse: number;         // m
  inertieDirection: number;
  rayonAvant: number;     // m
  rayonArriere: number;
  inertieRoueAvant: number;
  inertieRoueArriere: number;
  arrondiPneu: number;    // m, rayon du profil du pneu
  angleMax: number;       // rad, garde au sol
  raideurAvant: number;   // N/m
  raideurArriere: number;
  amortAvant: number;     // N.s/m
  amortArriere: number;
  scx: number;            // m²
  couple: readonly (readonly [number, number])[]; // tr/min, N.m au vilebrequin
  ralenti: number;
  rupteur: number;
  inertieMoteur: number;
  primaire: number;
  rapports: readonly number[];
  finale: number;
  freinAvant: number;     // N.m à fond
  freinArriere: number;
  coupleEmbrayage: number;
  reservoir: number;      // L (ou kWh si électrique)
  consoSpecifique: number; // g/kWh
  pneuAvant: FichePneu;
  pneuArriere: FichePneu;
}

/** 1. Monocylindre 125 cm³ : légère, maniable et économe. */
export const MONO125: FicheMoto = {
  id: "mono125", nom: "Mésange 125", categorie: "125", architecture: "Mono 125 cm³",
  description: "Ultra-légère et rassurante, idéale pour apprendre les trajectoires et la ville.",
  typeSon: "mono", freinMoteur: 0.65,
  visuel: { style: "125", couleur: 0x3b8ea5, accent: 0xf4efe2, jantes: 0x2b2f3a, piloteCouleur: 0x3a4a5e },
  masse: 128, pilote: 80,
  empattement: 1.34, cgHauteur: 0.59, cgArriere: 0.66,
  inertieRoulis: 17, inertieTangage: 29, inertieLacet: 32,
  angleColonne: 0.42, chasse: 0.092, inertieDirection: 0.28,
  rayonAvant: 0.295, rayonArriere: 0.30,
  inertieRoueAvant: 0.26, inertieRoueArriere: 0.34,
  arrondiPneu: 0.055, angleMax: 0.85,
  raideurAvant: 15500, raideurArriere: 19500,
  amortAvant: 1200, amortArriere: 1500,
  scx: 0.42,
  couple: [[0, 6], [1500, 9.5], [3500, 11.5], [5500, 12.2], [7500, 12.6], [8500, 12.1], [9500, 10.2], [10200, 6]],
  ralenti: 1400, rupteur: 9800, inertieMoteur: 0.011,
  primaire: 3.1, rapports: [2.85, 1.94, 1.45, 1.18, 1.0, 0.88], finale: 3.2,
  freinAvant: 650, freinArriere: 300, coupleEmbrayage: 60,
  reservoir: 11, consoSpecifique: 250,
  pneuAvant: { mu: 1.12, derive: 16, carrossage: 0.9, glissement: 15, relaxation: 0.09, chargeRef: 1000 },
  pneuArriere: { mu: 1.10, derive: 22, carrossage: 0.95, glissement: 16, relaxation: 0.11, chargeRef: 1050 },
};

/** 2. Supermotard mono 450 cm³ : plume, hargneuse, gros frein moteur et débattements souples. */
export const SUPERMOTARD: FicheMoto = {
  id: "supermotard", nom: "Faucon 450 SM", categorie: "Supermotard", architecture: "Mono 450 cm³",
  description: "Poids plume, gros frein moteur et wheelings faciles. Redoutable dans les épingles.",
  typeSon: "mono", freinMoteur: 1.55, adherenceTerre: 0.35,
  visuel: { style: "supermotard", couleur: 0xf07a24, accent: 0x1d2028, jantes: 0x1d2028, piloteCouleur: 0x262934 },
  masse: 118, pilote: 80,
  empattement: 1.44, cgHauteur: 0.68, cgArriere: 0.71,
  inertieRoulis: 18, inertieTangage: 31, inertieLacet: 34,
  angleColonne: 0.45, chasse: 0.105, inertieDirection: 0.30,
  rayonAvant: 0.305, rayonArriere: 0.312,
  inertieRoueAvant: 0.28, inertieRoueArriere: 0.38,
  arrondiPneu: 0.062, angleMax: 0.95,
  raideurAvant: 14000, raideurArriere: 17500,
  amortAvant: 1180, amortArriere: 1450,
  scx: 0.46,
  couple: [[0, 18], [1500, 32], [3500, 44], [5500, 50], [7000, 51], [8200, 47], [9200, 39], [10000, 24]],
  ralenti: 1650, rupteur: 9500, inertieMoteur: 0.015,
  primaire: 2.35, rapports: [2.42, 1.85, 1.47, 1.21, 1.02], finale: 3.0,
  freinAvant: 920, freinArriere: 390, coupleEmbrayage: 110,
  reservoir: 9, consoSpecifique: 280,
  pneuAvant: { mu: 1.24, derive: 17, carrossage: 0.95, glissement: 16, relaxation: 0.09, chargeRef: 1000 },
  pneuArriere: { mu: 1.22, derive: 23, carrossage: 1.0, glissement: 18, relaxation: 0.10, chargeRef: 1050 },
};

/** 3. Mono 500 cm³ longue course classique : couple bas, volant lourd, gros frein moteur. */
export const MONO500: FicheMoto = {
  id: "mono500", nom: "Alouette 500", categorie: "Classique", architecture: "Mono 500 cm³",
  description: "Gros mono longue course : couple bas, volant lourd, gros frein moteur et caractère à chaque coup de piston.",
  typeSon: "mono", freinMoteur: 1.6, adherenceTerre: 0.25,
  visuel: { style: "retro500", couleur: 0x7c2929, accent: 0xf4efe2, jantes: 0xc8ced6, piloteCouleur: 0x3b3532 },
  masse: 162, pilote: 80,
  empattement: 1.41, cgHauteur: 0.60, cgArriere: 0.69,
  inertieRoulis: 21, inertieTangage: 37, inertieLacet: 41,
  angleColonne: 0.455, chasse: 0.108, inertieDirection: 0.35,
  rayonAvant: 0.31, rayonArriere: 0.31,
  inertieRoueAvant: 0.34, inertieRoueArriere: 0.44,
  arrondiPneu: 0.062, angleMax: 0.84,
  raideurAvant: 16500, raideurArriere: 20500,
  amortAvant: 1350, amortArriere: 1700,
  scx: 0.44,
  couple: [[0, 22], [1200, 34], [2500, 41], [4000, 44], [5200, 43], [6200, 38], [7200, 30], [7800, 18]],
  ralenti: 1150, rupteur: 7400, inertieMoteur: 0.034,
  primaire: 2.15, rapports: [2.55, 1.82, 1.38, 1.12, 0.94], finale: 2.75,
  freinAvant: 880, freinArriere: 380, coupleEmbrayage: 130,
  reservoir: 14, consoSpecifique: 255,
  pneuAvant: { mu: 1.14, derive: 16.5, carrossage: 0.92, glissement: 15.5, relaxation: 0.095, chargeRef: 1200 },
  pneuArriere: { mu: 1.14, derive: 23, carrossage: 0.96, glissement: 17, relaxation: 0.11, chargeRef: 1250 },
};

/** 4. Roadster bicylindre (référence d'origine, paramètres physiques inchangés). */
export const ROADSTER: FicheMoto = {
  id: "roadster", nom: "Vireo 750 R", categorie: "Roadster", architecture: "Twin 750 cm³",
  description: "L'équilibre parfait entre agilité, couple à mi-régime et stabilité à haute vitesse.",
  typeSon: "twin", freinMoteur: 1.0,
  visuel: { style: "roadster", couleur: 0xd8372f, accent: 0xe4e8ee, jantes: 0xd59a35, piloteCouleur: 0x2d4f7f },
  masse: 192, pilote: 80,
  empattement: 1.42, cgHauteur: 0.62, cgArriere: 0.70,
  inertieRoulis: 24, inertieTangage: 42, inertieLacet: 46,
  angleColonne: 0.436, chasse: 0.1, inertieDirection: 0.36,
  rayonAvant: 0.30, rayonArriere: 0.317,
  inertieRoueAvant: 0.36, inertieRoueArriere: 0.5,
  arrondiPneu: 0.07, angleMax: 0.93,
  raideurAvant: 19000, raideurArriere: 24000,
  amortAvant: 1500, amortArriere: 1900,
  scx: 0.40,
  couple: [[0, 30], [1500, 50], [3000, 63], [5000, 72], [7000, 80], [8500, 82], [10000, 77], [11000, 66], [12000, 45]],
  ralenti: 1300, rupteur: 11500, inertieMoteur: 0.022,
  primaire: 1.75, rapports: [2.85, 2.05, 1.62, 1.35, 1.17, 1.04], finale: 2.75,
  freinAvant: 1050, freinArriere: 420, coupleEmbrayage: 150,
  reservoir: 15, consoSpecifique: 265,
  pneuAvant: { mu: 1.24, derive: 17, carrossage: 0.95, glissement: 16, relaxation: 0.09, chargeRef: 1400 },
  pneuArriere: { mu: 1.2, derive: 24, carrossage: 1.0, glissement: 18, relaxation: 0.11, chargeRef: 1400 },
};

/** 4. Trail aventurier bicylindre 900 cm³ : haute sur pattes, souple, grande autonomie, bonne hors-route. */
export const TRAIL: FicheMoto = {
  id: "trail", nom: "Gypaète 900 T", categorie: "Trail", architecture: "Twin 900 cm³",
  description: "Suspensions longues, roue avant de 21\" et excellente motricité sur gravier ou terre.",
  typeSon: "twin", freinMoteur: 1.05, adherenceTerre: 0.55,
  visuel: { style: "trail", couleur: 0x4e7a52, accent: 0xf4efe2, jantes: 0xc29b45, piloteCouleur: 0x4a4d42 },
  masse: 218, pilote: 80,
  empattement: 1.53, cgHauteur: 0.69, cgArriere: 0.75,
  inertieRoulis: 30, inertieTangage: 54, inertieLacet: 58,
  angleColonne: 0.46, chasse: 0.115, inertieDirection: 0.41,
  rayonAvant: 0.34, rayonArriere: 0.325,
  inertieRoueAvant: 0.44, inertieRoueArriere: 0.54,
  arrondiPneu: 0.065, angleMax: 0.84,
  raideurAvant: 15500, raideurArriere: 19500,
  amortAvant: 1350, amortArriere: 1700,
  scx: 0.47,
  couple: [[0, 36], [1500, 62], [3500, 82], [5500, 92], [7000, 94], [8500, 84], [9500, 68], [10300, 46]],
  ralenti: 1200, rupteur: 9800, inertieMoteur: 0.026,
  primaire: 1.75, rapports: [2.75, 1.98, 1.56, 1.30, 1.12, 0.96], finale: 2.75,
  freinAvant: 1000, freinArriere: 440, coupleEmbrayage: 170,
  reservoir: 22, consoSpecifique: 260,
  pneuAvant: { mu: 1.12, derive: 16.5, carrossage: 0.92, glissement: 15, relaxation: 0.10, chargeRef: 1500 },
  pneuArriere: { mu: 1.12, derive: 23, carrossage: 0.96, glissement: 17, relaxation: 0.11, chargeRef: 1550 },
};

/** 5. Custom V-Twin 1200 cm³ : basse, lourde, empattement long, couple gras sans effet dragster, angle limité. */
export const CUSTOM: FicheMoto = {
  id: "custom", nom: "Bison 1200 V", categorie: "Custom", architecture: "V-Twin 1 200 cm³",
  description: "V-Twin 45° coupleux et posé, assise basse, commandes avancées et gros grondement grave.",
  typeSon: "vtwin", freinMoteur: 1.45,
  visuel: { style: "custom", couleur: 0x262934, accent: 0xb4bcc8, jantes: 0xc2c8d2, piloteCouleur: 0x3b3532 },
  masse: 282, pilote: 80,
  empattement: 1.60, cgHauteur: 0.54, cgArriere: 0.72,
  inertieRoulis: 34, inertieTangage: 66, inertieLacet: 74,
  angleColonne: 0.54, chasse: 0.13, inertieDirection: 0.48,
  rayonAvant: 0.32, rayonArriere: 0.32,
  inertieRoueAvant: 0.48, inertieRoueArriere: 0.64,
  arrondiPneu: 0.068, angleMax: 0.66, // 38° : frotte tôt en virage
  raideurAvant: 17500, raideurArriere: 22000,
  amortAvant: 1450, amortArriere: 1850,
  scx: 0.52,
  couple: [[0, 48], [900, 76], [2000, 96], [3200, 102], [4200, 94], [5000, 78], [5800, 56], [6200, 32]],
  ralenti: 820, rupteur: 5800, inertieMoteur: 0.068,
  primaire: 1.50, rapports: [2.35, 1.68, 1.30, 1.08, 0.90], finale: 2.18,
  freinAvant: 920, freinArriere: 480, coupleEmbrayage: 200,
  reservoir: 17, consoSpecifique: 275,
  pneuAvant: { mu: 1.08, derive: 16.5, carrossage: 0.9, glissement: 15, relaxation: 0.10, chargeRef: 1750 },
  pneuArriere: { mu: 1.10, derive: 24, carrossage: 0.95, glissement: 17, relaxation: 0.12, chargeRef: 1900 },
};

/** 6. Roadster 3 cylindres 900 cm³ : hargneux en haut, plein en bas, sonorité feutrée. */
export const TRIPLE: FicheMoto = {
  id: "triple", nom: "Guêpe 900 RS", categorie: "Roadster+", architecture: "3 cyl 900 cm³",
  description: "Le meilleur des deux mondes : le couple du twin et l'allonge du 4 cylindres.",
  typeSon: "triple", freinMoteur: 0.90,
  visuel: { style: "triple", couleur: 0x3b8c5e, accent: 0xf2b53c, jantes: 0x1d2028, piloteCouleur: 0x262934 },
  masse: 184, pilote: 80,
  empattement: 1.41, cgHauteur: 0.61, cgArriere: 0.69,
  inertieRoulis: 23, inertieTangage: 40, inertieLacet: 44,
  angleColonne: 0.415, chasse: 0.095, inertieDirection: 0.34,
  rayonAvant: 0.30, rayonArriere: 0.318,
  inertieRoueAvant: 0.35, inertieRoueArriere: 0.48,
  arrondiPneu: 0.072, angleMax: 0.95,
  raideurAvant: 21000, raideurArriere: 26500,
  amortAvant: 1650, amortArriere: 2050,
  scx: 0.38,
  couple: [[0, 35], [1500, 62], [3500, 82], [6000, 94], [8500, 98], [10000, 92], [11200, 78], [12200, 52]],
  ralenti: 1250, rupteur: 11800, inertieMoteur: 0.020,
  primaire: 1.68, rapports: [2.75, 2.02, 1.60, 1.32, 1.15, 1.02], finale: 2.75,
  freinAvant: 1120, freinArriere: 430, coupleEmbrayage: 170,
  reservoir: 15, consoSpecifique: 262,
  pneuAvant: { mu: 1.28, derive: 17.5, carrossage: 0.96, glissement: 16.5, relaxation: 0.09, chargeRef: 1380 },
  pneuArriere: { mu: 1.25, derive: 24.5, carrossage: 1.0, glissement: 18.5, relaxation: 0.11, chargeRef: 1400 },
};

/** 7. Hypersportive 4 cylindres 1000 cm³ : 200 ch, 14 500 tr/min, appui aéro et freins carbone. */
export const SPORTIVE: FicheMoto = {
  id: "sportive", nom: "Fauvette 1000 RR", categorie: "Sportive", architecture: "4 cyl 1 000 cm³",
  description: "200 ch dans les tours, châssis acéré, ailerons et gommes hypersport. Exigeante à la limite.",
  typeSon: "i4", freinMoteur: 0.75, appuiAero: 0.12,
  visuel: { style: "sportive", couleur: 0x2557a7, accent: 0xf4efe2, jantes: 0xd8372f, piloteCouleur: 0xd8372f },
  masse: 198, pilote: 80,
  empattement: 1.44, cgHauteur: 0.59, cgArriere: 0.69,
  inertieRoulis: 23, inertieTangage: 43, inertieLacet: 47,
  angleColonne: 0.415, chasse: 0.096, inertieDirection: 0.36,
  rayonAvant: 0.30, rayonArriere: 0.322,
  inertieRoueAvant: 0.34, inertieRoueArriere: 0.49,
  arrondiPneu: 0.075, angleMax: 0.99,
  raideurAvant: 25500, raideurArriere: 31000,
  amortAvant: 1950, amortArriere: 2350,
  scx: 0.31,
  couple: [[0, 26], [2500, 48], [5000, 70], [7500, 92], [10000, 110], [11500, 115], [13000, 110], [14200, 96], [15000, 62]],
  ralenti: 1450, rupteur: 14500, inertieMoteur: 0.017,
  primaire: 1.62, rapports: [2.60, 2.02, 1.68, 1.44, 1.28, 1.15], finale: 2.55,
  freinAvant: 1220, freinArriere: 410, coupleEmbrayage: 190,
  reservoir: 16, consoSpecifique: 270,
  pneuAvant: { mu: 1.32, derive: 18, carrossage: 0.98, glissement: 17, relaxation: 0.085, chargeRef: 1450 },
  pneuArriere: { mu: 1.30, derive: 25, carrossage: 1.02, glissement: 19, relaxation: 0.10, chargeRef: 1500 },
};

/** 8. Grande Routière GT 4 cylindres 1300 cm³ : confort, protection, gros réservoir, stabilité impériale. */
export const GT: FicheMoto = {
  id: "gt", nom: "Albatros 1300 GT", categorie: "Routière", architecture: "4 cyl 1 300 cm³",
  description: "Impériale sur les longs trajets, très stable à haute vitesse avec 24 L d'autonomie.",
  typeSon: "i4", freinMoteur: 0.80,
  visuel: { style: "gt", couleur: 0x5c6678, accent: 0xd59a35, jantes: 0x8a92a0, piloteCouleur: 0x2b2f3a },
  masse: 275, pilote: 80,
  empattement: 1.54, cgHauteur: 0.60, cgArriere: 0.74,
  inertieRoulis: 36, inertieTangage: 68, inertieLacet: 75,
  angleColonne: 0.455, chasse: 0.112, inertieDirection: 0.44,
  rayonAvant: 0.305, rayonArriere: 0.32,
  inertieRoueAvant: 0.42, inertieRoueArriere: 0.58,
  arrondiPneu: 0.068, angleMax: 0.84,
  raideurAvant: 22000, raideurArriere: 28000,
  amortAvant: 1750, amortArriere: 2250,
  scx: 0.36,
  couple: [[0, 48], [1500, 78], [3500, 108], [5500, 126], [7000, 132], [8500, 122], [9800, 104], [10600, 70]],
  ralenti: 1100, rupteur: 10200, inertieMoteur: 0.030,
  primaire: 1.56, rapports: [2.52, 1.85, 1.44, 1.18, 0.99, 0.86], finale: 2.68,
  freinAvant: 1140, freinArriere: 500, coupleEmbrayage: 210,
  reservoir: 24, consoSpecifique: 252,
  pneuAvant: { mu: 1.18, derive: 17.5, carrossage: 0.95, glissement: 16, relaxation: 0.095, chargeRef: 1850 },
  pneuArriere: { mu: 1.18, derive: 24.5, carrossage: 0.98, glissement: 18, relaxation: 0.11, chargeRef: 1950 },
};

/** 9. Moto électrique prise directe : couple instantané, zéro boîte, zéro perte en altitude. */
export const MOTO_ELEC: FicheMoto = {
  id: "electrique", nom: "Voltige E-R", categorie: "Électrique", architecture: "Électrique direct",
  description: "Couple instantané sans boîte de vitesses, silence de sifflement et 100 % de puissance au col.",
  typeSon: "elec", freinMoteur: 1.2, electrique: true,
  visuel: { style: "electrique", couleur: 0xe8edf2, accent: 0x3ec4c4, jantes: 0x1d2028, piloteCouleur: 0x1d2030 },
  masse: 212, pilote: 80,
  empattement: 1.43, cgHauteur: 0.59, cgArriere: 0.70,
  inertieRoulis: 26, inertieTangage: 46, inertieLacet: 50,
  angleColonne: 0.43, chasse: 0.10, inertieDirection: 0.36,
  rayonAvant: 0.30, rayonArriere: 0.317,
  inertieRoueAvant: 0.36, inertieRoueArriere: 0.52,
  arrondiPneu: 0.07, angleMax: 0.92,
  raideurAvant: 20500, raideurArriere: 25500,
  amortAvant: 1600, amortArriere: 2000,
  scx: 0.38,
  couple: [[0, 118], [2500, 118], [5000, 112], [7500, 96], [10000, 72], [12500, 50], [13500, 35]],
  ralenti: 0, rupteur: 13000, inertieMoteur: 0.028,
  primaire: 1.0, rapports: [1.0], finale: 5.8,
  freinAvant: 1080, freinArriere: 440, coupleEmbrayage: 260,
  reservoir: 14, consoSpecifique: 0,
  pneuAvant: { mu: 1.22, derive: 17, carrossage: 0.95, glissement: 16, relaxation: 0.09, chargeRef: 1500 },
  pneuArriere: { mu: 1.20, derive: 24, carrossage: 1.0, glissement: 18, relaxation: 0.11, chargeRef: 1550 },
};

export const MOTOS: readonly FicheMoto[] = [
  MONO125, SUPERMOTARD, MONO500, ROADSTER, TRAIL, CUSTOM, TRIPLE, SPORTIVE, GT, MOTO_ELEC,
];

export const motoParId = (id: string): FicheMoto => MOTOS.find((m) => m.id === id) ?? ROADSTER;
