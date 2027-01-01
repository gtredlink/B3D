// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import { FREINS_MESURES } from "./freinsMotos.ts";
import { apparenter, type Famille } from "./familles.ts";
import type { IdLigne } from "./echappements.ts";
import { baptiser } from "./marques.ts";
import type { FichePneu } from "./physique/pneu.ts";
import { motosDerivees } from "./motosPlus.ts";
import type { TypeSonMoteur } from "./physique/vehicule.ts";

export type StyleMoto = "125" | "supermotard" | "retro500" | "roadster" | "mt" | "trail" | "custom" | "triple" | "supersport" | "sportive" | "r1" | "v4" | "gt" | "electrique";

export interface VisuelMoto {
  style: StyleMoto;
  couleur: number;
  accent: number;
  jantes: number;
  piloteCouleur?: number;
  /** Teinte du casque d’un motard de la circulation ; absent pour le joueur, toujours en intégral blanc à écran bleu irisé. */
  casque?: number;
  /** Tenue de service : la circulation ne retire pas ses couleurs au sort. */
  uniforme?: boolean;
}

export interface FicheMoto {
  /** Version d'un modèle décliné (familles.ts). */
  famille?: Famille;
  /** Marque et modèle affichés, posés par marques.ts ; `nom` devient « marque modèle ». */
  marque?: string;
  modele?: string;
  /** Prix neuf en euros, s'il ne suit pas l'estimation de valeur.ts. */
  prix?: number;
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
  /** Ligne d'accessoiriste montée (echappements.ts) ; absente : ligne de série. `serie` : masse et couple avec celle-ci. */
  echappement?: IdLigne;
  serie?: Pick<FicheMoto, "masse" | "couple">;
  /** Variateur centrifuge : rapport maximal court/long (avec une seule vitesse `rapports: [1.0]`). */
  variateur?: number;
  /** Durée des passages, part de celle d'origine (transmission préparée). */
  passage?: number;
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
  zoneRouge?: number;
  rupteur: number;
  /** Vitesse (km/h) où l'électronique coupe les gaz, quand le constructeur bride la moto. */
  vmaxBride?: number;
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
  id: "mono125", nom: "Sora 125", categorie: "125", architecture: "Mono 125 cm³",
  description: "Légère et rassurante, idéale pour apprendre les trajectoires et la ville.",
  typeSon: "mono", freinMoteur: 0.65,
  visuel: { style: "125", couleur: 0x2b6cb0, accent: 0xe9eef4, jantes: 0x1b1e24, piloteCouleur: 0x3a4a5e },
  masse: 128, pilote: 80,
  empattement: 1.34, cgHauteur: 0.59, cgArriere: 0.66,
  inertieRoulis: 17, inertieTangage: 29, inertieLacet: 32,
  angleColonne: 0.42, chasse: 0.092, inertieDirection: 0.28,
  rayonAvant: 0.295, rayonArriere: 0.30,
  inertieRoueAvant: 0.26, inertieRoueArriere: 0.34,
  arrondiPneu: 0.055, angleMax: 0.92,
  raideurAvant: 15500, raideurArriere: 19500,
  amortAvant: 1200, amortArriere: 1500,
  scx: 0.51,
  couple: [[0, 6], [1500, 9.5], [3500, 11.5], [5500, 12.2], [7500, 12.6], [8500, 12.1], [9500, 10.2], [10200, 6]],
  ralenti: 1400, zoneRouge: 9000, rupteur: 9800, inertieMoteur: 0.006,
  primaire: 3.1, rapports: [2.85, 1.94, 1.45, 1.18, 1.0, 0.88], finale: 3.2,
  freinAvant: 650, freinArriere: 300, coupleEmbrayage: 60,
  reservoir: 11, consoSpecifique: 250,
  pneuAvant: { mu: 1.12, derive: 16, carrossage: 0.9, glissement: 15, relaxation: 0.09, chargeRef: 1000 },
  pneuArriere: { mu: 1.10, derive: 22, carrossage: 0.95, glissement: 16, relaxation: 0.11, chargeRef: 1050 },
};

/** 2. Supermotard mono 450 cm³ : plume, hargneuse, gros frein moteur et débattements souples. */
export const SUPERMOTARD: FicheMoto = {
  id: "supermotard", nom: "Motard 450", categorie: "Supermotard", architecture: "Mono 450 cm³",
  description: "Poids plume, gros frein moteur et wheelings faciles. Vive dans les épingles.",
  typeSon: "mono", freinMoteur: 1.55, adherenceTerre: 0.35,
  visuel: { style: "supermotard", couleur: 0xe8ebef, accent: 0xf2c21c, jantes: 0x1b1e24, piloteCouleur: 0x262934 },
  masse: 118, pilote: 80,
  empattement: 1.44, cgHauteur: 0.68, cgArriere: 0.71,
  inertieRoulis: 18, inertieTangage: 31, inertieLacet: 34,
  angleColonne: 0.45, chasse: 0.105, inertieDirection: 0.30,
  rayonAvant: 0.305, rayonArriere: 0.312,
  inertieRoueAvant: 0.28, inertieRoueArriere: 0.38,
  arrondiPneu: 0.062, angleMax: 0.98,
  raideurAvant: 14000, raideurArriere: 17500,
  amortAvant: 1180, amortArriere: 1450,
  scx: 0.46,
  couple: [[0, 18], [1500, 32], [3500, 46], [5500, 54], [7000, 56], [8500, 51.5], [9300, 43], [10000, 26]],
  ralenti: 1650, zoneRouge: 8800, rupteur: 9500, inertieMoteur: 0.01,
  primaire: 2.35, rapports: [2.42, 1.85, 1.47, 1.21, 1.02], finale: 3.0,
  freinAvant: 920, freinArriere: 390, coupleEmbrayage: 110,
  reservoir: 9, consoSpecifique: 280,
  pneuAvant: { mu: 1.24, derive: 17, carrossage: 0.95, glissement: 16, relaxation: 0.09, chargeRef: 1000 },
  pneuArriere: { mu: 1.22, derive: 23, carrossage: 1.0, glissement: 18, relaxation: 0.10, chargeRef: 1050 },
};

/** Base des classiques dérivées (Hirondelle, Buse) : mono 500 plus vif que celui de l'Alouette, jamais proposé tel quel. */
const RETRO: FicheMoto = {
  id: "mono500", nom: "Alouette 500", categorie: "Néo-rétro", architecture: "Mono 500 cm³",
  description: "Gros mono à air en tenue de café racer : bracelets, selle monoplace à dosseret, moteur et jantes noirs, gros frein moteur et caractère à chaque coup de piston.",
  typeSon: "mono", freinMoteur: 1.6, adherenceTerre: 0.25,
  visuel: { style: "retro500", couleur: 0x35525f, accent: 0xe6dcc3, jantes: 0x17181b, piloteCouleur: 0x3b3532 },
  masse: 162, pilote: 80,
  empattement: 1.41, cgHauteur: 0.60, cgArriere: 0.69,
  inertieRoulis: 21, inertieTangage: 37, inertieLacet: 41,
  angleColonne: 0.455, chasse: 0.108, inertieDirection: 0.35,
  rayonAvant: 0.31, rayonArriere: 0.31,
  inertieRoueAvant: 0.34, inertieRoueArriere: 0.44,
  arrondiPneu: 0.062, angleMax: 0.95,
  raideurAvant: 16500, raideurArriere: 20500,
  amortAvant: 1350, amortArriere: 1700,
  scx: 0.44,
  couple: [[0, 22], [1200, 34], [2500, 41], [4000, 44], [5200, 43], [6200, 38], [7200, 30], [7800, 18]],
  ralenti: 1150, zoneRouge: 6800, rupteur: 7400, inertieMoteur: 0.034,
  primaire: 2.15, rapports: [2.55, 1.82, 1.38, 1.12, 0.94], finale: 2.75,
  freinAvant: 880, freinArriere: 380, coupleEmbrayage: 130,
  reservoir: 14, consoSpecifique: 255,
  pneuAvant: { mu: 1.14, derive: 16.5, carrossage: 0.92, glissement: 15.5, relaxation: 0.095, chargeRef: 1200 },
  pneuArriere: { mu: 1.14, derive: 23, carrossage: 0.96, glissement: 17, relaxation: 0.11, chargeRef: 1250 },
};

/** 3. Mono 500 cm³ longue course : tout le couple dès 2 500 tr/min, volant lourd, régime bas. Même caractère que la 350, un cran au-dessus. */
export const MONO500: FicheMoto = {
  ...RETRO,
  description: "Gros mono longue course en tenue de café racer : 54 N·m dès le bas du compte-tours, volant lourd et un « poum » bien détaché à chaque coup de piston.",
  masse: 189, scx: 0.38,
  inertieRoulis: 23.3, inertieTangage: 41.1, inertieLacet: 45.6,
  raideurAvant: 18300, raideurArriere: 22800, amortAvant: 1500, amortArriere: 1890,
  couple: [[0, 31], [1000, 44], [1800, 50.5], [2700, 53.5], [3500, 54], [4500, 52.4], [5400, 49.4], [5700, 44], [6100, 31], [6500, 14]],
  ralenti: 1000, zoneRouge: 5700, rupteur: 6100, inertieMoteur: 0.042,
  rapports: [2.65, 1.8, 1.34, 1.06, 0.87], finale: 2.2,
  freinAvant: 960, freinArriere: 420,
  pneuAvant: { ...RETRO.pneuAvant, chargeRef: 1330 }, pneuArriere: { ...RETRO.pneuArriere, chargeRef: 1390 },
};

/** 4. Roadster bicylindre (référence d'origine, paramètres physiques inchangés). */
export const ROADSTER: FicheMoto = {
  id: "roadster", nom: "Astore 821", categorie: "Roadster", architecture: "V-Twin 90° 821 cm³",
  description: "Cadre treillis rouge, jantes dorées et bicylindre en L : l'italienne agile, pleine à mi-régime.",
  typeSon: "twin", freinMoteur: 1.0,
  visuel: { style: "roadster", couleur: 0xd8372f, accent: 0xe4e8ee, jantes: 0xd59a35, piloteCouleur: 0x2d4f7f },
  masse: 209, pilote: 80,
  empattement: 1.42, cgHauteur: 0.62, cgArriere: 0.70,
  inertieRoulis: 24, inertieTangage: 42, inertieLacet: 46,
  angleColonne: 0.436, chasse: 0.1, inertieDirection: 0.36,
  rayonAvant: 0.30, rayonArriere: 0.317,
  inertieRoueAvant: 0.36, inertieRoueArriere: 0.5,
  arrondiPneu: 0.07, angleMax: 0.97,
  raideurAvant: 19000, raideurArriere: 24000,
  amortAvant: 1500, amortArriere: 1900,
  scx: 0.465,
  couple: [[0, 32], [1500, 53], [3000, 66], [5000, 75], [6500, 83], [7750, 86], [8500, 84.8], [9250, 82.8], [10200, 73], [11000, 60], [12000, 38]],
  ralenti: 1300, zoneRouge: 10500, rupteur: 11500, inertieMoteur: 0.022,
  primaire: 1.75, rapports: [2.85, 2.05, 1.62, 1.35, 1.17, 1.04], finale: 2.75,
  freinAvant: 1050, freinArriere: 420, coupleEmbrayage: 150,
  reservoir: 15, consoSpecifique: 265,
  pneuAvant: { mu: 1.24, derive: 17, carrossage: 0.95, glissement: 16, relaxation: 0.09, chargeRef: 1400 },
  pneuArriere: { mu: 1.2, derive: 24, carrossage: 1.0, glissement: 18, relaxation: 0.11, chargeRef: 1400 },
};

/** 5. Scrambler 900 bicylindre 270° : couple gras, double pot haut, à l'aise sur terre. */
export const TRAIL: FicheMoto = {
  id: "trail", nom: "Rambler 900", categorie: "Scrambler", architecture: "Twin 900 · 270°",
  description: "Bicylindre 900 calé à 270°, gros couple dès le bas régime, double pot haut et à l'aise sur terre.",
  typeSon: "twin", freinMoteur: 1.45, adherenceTerre: 0.55,
  visuel: { style: "trail", couleur: 0x2f5a3e, accent: 0xd8dce2, jantes: 0x262934, piloteCouleur: 0x4b3d30 },
  masse: 223, pilote: 80,
  empattement: 1.445, cgHauteur: 0.63, cgArriere: 0.71,
  inertieRoulis: 28, inertieTangage: 50, inertieLacet: 54,
  angleColonne: 0.445, chasse: 0.109, inertieDirection: 0.40,
  rayonAvant: 0.325, rayonArriere: 0.315,
  inertieRoueAvant: 0.42, inertieRoueArriere: 0.52,
  arrondiPneu: 0.064, angleMax: 0.95,
  raideurAvant: 16000, raideurArriere: 20000,
  amortAvant: 1380, amortArriere: 1750,
  scx: 0.46,
  couple: [[0, 38], [1100, 62], [2200, 76], [3250, 80], [4500, 77], [5800, 71], [6800, 66], [7250, 63], [7600, 48], [8000, 26]],
  ralenti: 1100, zoneRouge: 7100, rupteur: 7500, inertieMoteur: 0.036,
  primaire: 1.85, rapports: [2.58, 1.84, 1.42, 1.15, 0.96], finale: 2.65,
  freinAvant: 980, freinArriere: 440, coupleEmbrayage: 175,
  reservoir: 12, consoSpecifique: 255,
  pneuAvant: { mu: 1.14, derive: 16.5, carrossage: 0.92, glissement: 15, relaxation: 0.10, chargeRef: 1500 },
  pneuArriere: { mu: 1.14, derive: 23, carrossage: 0.96, glissement: 17, relaxation: 0.11, chargeRef: 1550 },
};

/** 6. Custom V-Twin 1200 cm³ : basse, lourde, empattement long, couple gras sans effet dragster. */
export const CUSTOM: FicheMoto = {
  id: "custom", nom: "Prairie 1200", categorie: "Custom", architecture: "V-Twin 45° 1 200 cm³",
  description: "V-Twin 45° coupleux et posé, assise basse, commandes avancées et gros grondement grave.",
  typeSon: "vtwin", freinMoteur: 1.45,
  visuel: { style: "custom", couleur: 0x262934, accent: 0xb4bcc8, jantes: 0xc2c8d2, piloteCouleur: 0x3b3532 },
  masse: 264, pilote: 80,
  empattement: 1.60, cgHauteur: 0.54, cgArriere: 0.72,
  inertieRoulis: 32.3, inertieTangage: 62.7, inertieLacet: 70.3,
  angleColonne: 0.54, chasse: 0.13, inertieDirection: 0.48,
  rayonAvant: 0.32, rayonArriere: 0.32,
  inertieRoueAvant: 0.48, inertieRoueArriere: 0.64,
  arrondiPneu: 0.068, angleMax: 0.76, // 43° : frotte tôt en virage
  raideurAvant: 16600, raideurArriere: 20900,
  amortAvant: 1380, amortArriere: 1760,
  scx: 0.46,
  couple: [[0, 48], [900, 76], [2000, 94], [3200, 100], [4200, 98], [5000, 91], [5800, 82], [6300, 48]],
  ralenti: 820, zoneRouge: 5700, rupteur: 6000, inertieMoteur: 0.052,
  primaire: 1.50, rapports: [2.35, 1.68, 1.30, 1.08, 0.90], finale: 2.7,
  freinAvant: 920, freinArriere: 480, coupleEmbrayage: 205,
  reservoir: 17, consoSpecifique: 275,
  pneuAvant: { mu: 1.12, derive: 16.5, carrossage: 0.9, glissement: 15, relaxation: 0.10, chargeRef: 1750 },
  pneuArriere: { mu: 1.10, derive: 24, carrossage: 0.95, glissement: 17, relaxation: 0.12, chargeRef: 1900 },
};

/** 7. Roadster 3 cylindres 900 cm³ : hargneux en haut, plein en bas. */
export const TRIPLE: FicheMoto = {
  id: "triple", nom: "Triade 900", categorie: "Roadster+", architecture: "3 cyl 900 cm³",
  description: "Couple généreux dès le bas régime et allonge de 4 cylindres.",
  typeSon: "triple", freinMoteur: 0.90,
  visuel: { style: "triple", couleur: 0x1c3f8f, accent: 0x4fc3e8, jantes: 0x1b1d22, piloteCouleur: 0x262934 },
  masse: 193, pilote: 80,
  empattement: 1.41, cgHauteur: 0.61, cgArriere: 0.69,
  inertieRoulis: 23.8, inertieTangage: 41.4, inertieLacet: 45.5,
  angleColonne: 0.415, chasse: 0.095, inertieDirection: 0.34,
  rayonAvant: 0.30, rayonArriere: 0.318,
  inertieRoueAvant: 0.35, inertieRoueArriere: 0.48,
  arrondiPneu: 0.072, angleMax: 0.98,
  raideurAvant: 21700, raideurArriere: 27400,
  amortAvant: 1710, amortArriere: 2120,
  scx: 0.583,
  couple: [[0, 35], [1500, 60], [3500, 79], [5500, 89], [7000, 93], [8500, 91.5], [10000, 83.6], [10800, 74], [12000, 46]],
  ralenti: 1250, zoneRouge: 10800, rupteur: 11500, inertieMoteur: 0.020,
  primaire: 1.68, rapports: [2.75, 2.02, 1.60, 1.32, 1.15, 1.02], finale: 3.0,
  freinAvant: 1120, freinArriere: 430, coupleEmbrayage: 170,
  reservoir: 15, consoSpecifique: 262,
  pneuAvant: { mu: 1.28, derive: 17.5, carrossage: 0.96, glissement: 16.5, relaxation: 0.09, chargeRef: 1380 },
  pneuArriere: { mu: 1.25, derive: 24.5, carrossage: 1.0, glissement: 18.5, relaxation: 0.11, chargeRef: 1400 },
};

/** 8. Supersport 600 cm³ 4 cylindres : 122 ch, 16 200 tr/min, empattement court et poids plume. */
export const SUPERSPORT600: FicheMoto = {
  id: "supersport600", nom: "Hayase 600", categorie: "Supersport", architecture: "4 cyl 600 · 16 200 tr",
  description: "Quatre-cylindres 600 cm³ prenant 16 200 tr/min, empattement court et poids plume pour les enchaînements.",
  typeSon: "i4", freinMoteur: 0.70, appuiAero: 0.06,
  visuel: { style: "supersport", couleur: 0xf0f2f5, accent: 0xd62828, jantes: 0x1d2028, piloteCouleur: 0x262934 },
  masse: 186, pilote: 80,
  empattement: 1.375, cgHauteur: 0.58, cgArriere: 0.67,
  inertieRoulis: 21, inertieTangage: 38, inertieLacet: 42,
  angleColonne: 0.405, chasse: 0.094, inertieDirection: 0.33,
  rayonAvant: 0.30, rayonArriere: 0.318,
  inertieRoueAvant: 0.32, inertieRoueArriere: 0.45,
  arrondiPneu: 0.073, angleMax: 1.02,
  raideurAvant: 23500, raideurArriere: 28500,
  amortAvant: 1800, amortArriere: 2200,
  scx: 0.325,
  couple: [[0, 22], [3000, 36], [6000, 48], [8500, 58], [10500, 65], [12500, 64], [14500, 59], [15800, 51], [16600, 32]],
  ralenti: 1500, zoneRouge: 15500, rupteur: 16200, inertieMoteur: 0.009,
  primaire: 1.95, rapports: [2.58, 2.00, 1.66, 1.44, 1.28, 1.15], finale: 2.95,
  freinAvant: 1160, freinArriere: 390, coupleEmbrayage: 165,
  reservoir: 17, consoSpecifique: 265,
  pneuAvant: { mu: 1.30, derive: 18, carrossage: 0.97, glissement: 17, relaxation: 0.085, chargeRef: 1380 },
  pneuArriere: { mu: 1.28, derive: 25, carrossage: 1.01, glissement: 18.5, relaxation: 0.10, chargeRef: 1420 },
};

/** 9. Hypersportive 4 cylindres 1000 cm³ : 207 ch, 14 500 tr/min, appui aéro et freins puissants. */
export const SPORTIVE: FicheMoto = {
  id: "sportive", nom: "Falke 1000", categorie: "Sportive", architecture: "4 cyl 1 000 cm³",
  description: "207 ch dans les tours, châssis acéré, ailerons et gommes hypersport. Exigeante à la limite.",
  typeSon: "i4", freinMoteur: 0.75, appuiAero: 0.12,
  visuel: { style: "sportive", couleur: 0x2557a7, accent: 0xf4efe2, jantes: 0xd8372f, piloteCouleur: 0xd8372f },
  masse: 198, pilote: 80,
  empattement: 1.44, cgHauteur: 0.59, cgArriere: 0.69,
  inertieRoulis: 23, inertieTangage: 43, inertieLacet: 47,
  angleColonne: 0.415, chasse: 0.096, inertieDirection: 0.36,
  rayonAvant: 0.30, rayonArriere: 0.322,
  inertieRoueAvant: 0.34, inertieRoueArriere: 0.49,
  arrondiPneu: 0.075, angleMax: 1.02,
  raideurAvant: 25500, raideurArriere: 31000,
  amortAvant: 1950, amortArriere: 2350,
  scx: 0.31,
  couple: [[0, 38], [2500, 62], [5000, 84], [7500, 102], [10000, 114], [11500, 118], [13000, 112], [14200, 98], [15000, 64]],
  ralenti: 1450, zoneRouge: 13500, rupteur: 14500, vmaxBride: 300, inertieMoteur: 0.017,
  primaire: 1.62, rapports: [2.60, 2.02, 1.68, 1.44, 1.28, 1.15], finale: 2.75,
  freinAvant: 1220, freinArriere: 410, coupleEmbrayage: 225,
  reservoir: 16, consoSpecifique: 270,
  pneuAvant: { mu: 1.32, derive: 18, carrossage: 0.98, glissement: 17, relaxation: 0.085, chargeRef: 1450 },
  pneuArriere: { mu: 1.30, derive: 25, carrossage: 1.02, glissement: 19, relaxation: 0.10, chargeRef: 1500 },
};

/** 10. Superbike 4 cylindres Crossplane 998 cm³. */
export const R1_CP4: FicheMoto = {
  id: "r1_cp4", nom: "Hayase 1000", categorie: "Superbike", architecture: "4 cyl Crossplane 998",
  description: "Quatre-cylindres calé en croix au grondement de prototype, empattement court et motricité incisive.",
  typeSon: "cp4", freinMoteur: 0.85, appuiAero: 0.14,
  visuel: { style: "r1", couleur: 0x1b46a8, accent: 0xd8dce2, jantes: 0x1b46a8, piloteCouleur: 0x1b3a7a },
  masse: 201, pilote: 80,
  empattement: 1.405, cgHauteur: 0.59, cgArriere: 0.68,
  inertieRoulis: 23, inertieTangage: 42, inertieLacet: 46,
  angleColonne: 0.418, chasse: 0.102, inertieDirection: 0.35,
  rayonAvant: 0.30, rayonArriere: 0.322,
  inertieRoueAvant: 0.34, inertieRoueArriere: 0.49,
  arrondiPneu: 0.075, angleMax: 1.02,
  raideurAvant: 25500, raideurArriere: 31000,
  amortAvant: 1950, amortArriere: 2350,
  scx: 0.31,
  couple: [[0, 38], [2500, 62], [5000, 82], [7500, 98], [9500, 108], [11500, 113], [13500, 104], [14300, 90], [15000, 58]],
  ralenti: 1350, zoneRouge: 13800, rupteur: 14500, vmaxBride: 300, inertieMoteur: 0.017,
  primaire: 1.63, rapports: [2.57, 1.94, 1.56, 1.32, 1.15, 1.04], finale: 3.0,
  freinAvant: 1260, freinArriere: 420, coupleEmbrayage: 225,
  reservoir: 17, consoSpecifique: 272,
  pneuAvant: { mu: 1.33, derive: 18.2, carrossage: 0.98, glissement: 17.2, relaxation: 0.085, chargeRef: 1450 },
  pneuArriere: { mu: 1.32, derive: 25.5, carrossage: 1.02, glissement: 19, relaxation: 0.10, chargeRef: 1500 },
};

/** 11. Superbike V4 1 103 cm³. */
export const PANIGALE_V4: FicheMoto = {
  id: "panigale_v4", nom: "Corsa V4", categorie: "Superbike", architecture: "V4 90° 1 103 cm³",
  description: "V4 à 90° de 215 ch à allumages groupés, ailerons biplans carbone, freinage puissant et partie-cycle affûtée.",
  typeSon: "v4", freinMoteur: 0.90, appuiAero: 0.09,
  visuel: { style: "v4", couleur: 0xc81c1c, accent: 0x1c1f26, jantes: 0xc99c38, piloteCouleur: 0xb81c1c },
  masse: 195, pilote: 80,
  empattement: 1.469, cgHauteur: 0.58, cgArriere: 0.71,
  inertieRoulis: 23, inertieTangage: 43, inertieLacet: 47,
  angleColonne: 0.422, chasse: 0.100, inertieDirection: 0.36,
  rayonAvant: 0.30, rayonArriere: 0.324,
  inertieRoueAvant: 0.33, inertieRoueArriere: 0.48,
  arrondiPneu: 0.076, angleMax: 1.04,
  raideurAvant: 26500, raideurArriere: 32000,
  amortAvant: 2050, amortArriere: 2450,
  scx: 0.305,
  couple: [[0, 42], [2500, 68], [5000, 90], [7500, 108], [9500, 118], [11250, 124], [13500, 112], [14500, 96], [15200, 62]],
  ralenti: 1450, zoneRouge: 14000, rupteur: 14800, vmaxBride: 300, inertieMoteur: 0.018,
  primaire: 1.80, rapports: [2.53, 1.94, 1.59, 1.38, 1.24, 1.14], finale: 2.58,
  freinAvant: 1320, freinArriere: 430, coupleEmbrayage: 245,
  reservoir: 16, consoSpecifique: 278,
  pneuAvant: { mu: 1.35, derive: 18.5, carrossage: 0.99, glissement: 17.5, relaxation: 0.082, chargeRef: 1450 },
  pneuArriere: { mu: 1.34, derive: 26, carrossage: 1.03, glissement: 19.5, relaxation: 0.098, chargeRef: 1520 },
};

/** 12. Grande Routière GT 4 cylindres 1300 cm³ : confort, protection, gros réservoir. */
export const GT: FicheMoto = {
  id: "gt", nom: "Tabi 1300", categorie: "Routière", architecture: "4 cyl 1 300 cm³",
  description: "Très stable à haute vitesse sur les longs trajets avec 24 L d'autonomie.",
  typeSon: "i4", freinMoteur: 0.80,
  visuel: { style: "gt", couleur: 0x5c6678, accent: 0xd59a35, jantes: 0x8a92a0, piloteCouleur: 0x2b2f3a },
  masse: 289, pilote: 80,
  empattement: 1.54, cgHauteur: 0.60, cgArriere: 0.74,
  inertieRoulis: 37.4, inertieTangage: 70.7, inertieLacet: 78,
  angleColonne: 0.455, chasse: 0.112, inertieDirection: 0.44,
  rayonAvant: 0.305, rayonArriere: 0.32,
  inertieRoueAvant: 0.42, inertieRoueArriere: 0.58,
  arrondiPneu: 0.068, angleMax: 0.95,
  raideurAvant: 22900, raideurArriere: 29100,
  amortAvant: 1820, amortArriere: 2340,
  scx: 0.5,
  couple: [[0, 48], [1500, 78], [3500, 108], [5500, 126], [7000, 132], [8500, 122], [9800, 104], [10600, 70]],
  ralenti: 1100, zoneRouge: 9400, rupteur: 10200, inertieMoteur: 0.030,
  primaire: 1.56, rapports: [2.52, 1.85, 1.44, 1.18, 0.99, 0.86], finale: 3.1,
  freinAvant: 1140, freinArriere: 500, coupleEmbrayage: 215,
  reservoir: 24, consoSpecifique: 252,
  pneuAvant: { mu: 1.25, derive: 17.5, carrossage: 0.95, glissement: 16, relaxation: 0.095, chargeRef: 1850 },
  pneuArriere: { mu: 1.25, derive: 24.5, carrossage: 0.98, glissement: 18, relaxation: 0.11, chargeRef: 1950 },
};

/** 10. Moto électrique prise directe : couple instantané, zéro boîte, aucune perte en altitude. */
export const MOTO_ELEC: FicheMoto = {
  id: "electrique", nom: "Volute", categorie: "Électrique", architecture: "Électrique direct",
  description: "Couple instantané sans boîte de vitesses, sifflement discret et pleine puissance en altitude.",
  typeSon: "elec", freinMoteur: 1.6, electrique: true,
  visuel: { style: "electrique", couleur: 0xe8edf2, accent: 0x3ec4c4, jantes: 0x1d2028, piloteCouleur: 0x1d2030 },
  masse: 231, pilote: 80,
  empattement: 1.43, cgHauteur: 0.59, cgArriere: 0.70,
  inertieRoulis: 27.7, inertieTangage: 49, inertieLacet: 53.3,
  angleColonne: 0.43, chasse: 0.10, inertieDirection: 0.36,
  rayonAvant: 0.30, rayonArriere: 0.317,
  inertieRoueAvant: 0.36, inertieRoueArriere: 0.52,
  arrondiPneu: 0.07, angleMax: 0.97,
  raideurAvant: 21800, raideurArriere: 27200,
  amortAvant: 1700, amortArriere: 2130,
  scx: 0.5,
  couple: [[0, 190], [2500, 190], [3900, 190], [4500, 174], [5200, 150], [6500, 119], [8000, 94], [9000, 70]],
  ralenti: 0, zoneRouge: 8300, rupteur: 8600, vmaxBride: 196, inertieMoteur: 0.04,
  primaire: 1.0, rapports: [1.0], finale: 4.5,
  freinAvant: 1080, freinArriere: 440, coupleEmbrayage: 260,
  reservoir: 12.6, consoSpecifique: 0,
  pneuAvant: { mu: 1.22, derive: 17, carrossage: 0.95, glissement: 16, relaxation: 0.09, chargeRef: 1500 },
  pneuArriere: { mu: 1.20, derive: 24, carrossage: 1.0, glissement: 18, relaxation: 0.11, chargeRef: 1550 },
};

/** Même puissance à un autre régime : couple et démultiplication suivent, allures et reprises ne changent pas. Les dérivées partent de la fiche d'avant, leurs régimes sont les leurs. */
const auRegime = (f: FicheMoto, k: number, rupteur: number): FicheMoto => ({ ...f, couple: f.couple.map(([t, n]) => [Math.round((t * k) / 10) * 10, Math.round((n / k) * 10) / 10] as const), zoneRouge: Math.round((rupteur * 0.94) / 100) * 100, rupteur, finale: Math.round(f.finale * k * 1000) / 1000 });

export const MOTOS: readonly FicheMoto[] = [
  auRegime(MONO125, 1.13, 10900), auRegime(SUPERMOTARD, 1.17, 11200), MONO500, ROADSTER, TRAIL, CUSTOM, TRIPLE, SUPERSPORT600, SPORTIVE, R1_CP4, PANIGALE_V4, auRegime(GT, 0.935, 9400), MOTO_ELEC,
  ...motosDerivees({ MONO125, SUPERMOTARD, MONO500: RETRO, ROADSTER, TRAIL, CUSTOM, TRIPLE, SUPERSPORT600, SPORTIVE, R1_CP4, PANIGALE_V4, GT, MOTO_ELEC }),
];

for (const f of MOTOS) if (FREINS_MESURES[f.id]) (f as { freinAvant: number }).freinAvant = Math.round(f.freinAvant * FREINS_MESURES[f.id]);
baptiser("moto", MOTOS);
apparenter("moto", MOTOS);

export const motoParId = (id: string): FicheMoto => MOTOS.find((m) => m.id === id) ?? ROADSTER;
