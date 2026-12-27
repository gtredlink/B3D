/** Lignes de style par carrosserie : chaque silhouette est un jeu de cotes, décliné par modèle. */
import { ligne, type Plan } from "./autoCoque.ts";

export type Corps = "bicorps" | "tricorps" | "break" | "pickup" | "cabriolet" | "fourgon" | "barquette";
export type Optique = "lame" | "rect" | "rond" | "felin" | "amande" | "double" | "escamotable" | "carre" | "tribar" | "quad_rond" | "oval911" | "y_led" | "quad_led" | "c_clamp" | "ange" | "c8";
export type FeuAr = "rect" | "bandeau" | "rond" | "triangle" | "vertical" | "ovale" | "lame" | "tribar" | "racetrack" | "quad_rond" | "y_led" | "c8";
export type Calandre = "fine" | "large" | "nid" | "barres" | "ovale" | "pleine" | "double" | "basse" | "v" | "fer";
export type Jante = "cinq" | "cinqDouble" | "multi" | "turbine" | "tole" | "trous" | "six" | "etoile" | "pleine";
export type Echappement = "simple" | "double" | "quad" | "central" | "triple" | "ovale" | "lateral";

/** Cotes d'une silhouette. Hauteurs en mètres depuis le sol ; les abscisses se comptent depuis les essieux. */
export interface Trace {
  corps: Corps; portes: 2 | 4;
  /** Part du porte-à-faux total placée à l'avant. */
  paf: number;
  nez: number; capot: number; bombeCapot: number;
  /** Base du pare-brise derrière l'essieu avant, longueur du pare-brise à l'horizontale. */
  baie: number; pb: number;
  /** Point haut du pavillon derrière le haut du pare-brise ; fin du pavillon par rapport à l'essieu arrière ; chute du pavillon à cet endroit. */
  sommet: number; finToit: number; chuteToit: number;
  /** Longueur horizontale de la lunette, hauteur de son pied, hauteur du bout arrière. */
  lunette: number; pied: number; queue: number;
  ceintAv: number; ceintAr: number; caractAv: number; caractAr: number;
  garde: number; releveAv: number; releveAr: number;
  aAv: number; nAv: number; aAr: number; nAr: number;
  /** Recul du haut de la face avant, du bas ; avancée du haut de la face arrière, du bas. */
  reculNez: number; reculBas: number; reculQueue: number; reculJupe: number;
  rentre: number; rBas: number; devers: number; epaule: number; tumble: number;
  cintrePB: number; cintreLun: number;
  bombeAv: number; bombeToit: number; bombeAr: number; mCapot: number; mToit: number; mMalle: number;
  jeuArche: number; elargAv: number; elargAr: number; evase: number; pince: number;
  /** Épaisseur du cadre de vitre, recul du bas de custode, inclinaison de la custode. */
  cadre: number; custode: number; penteCustode: number;
  /** Troisième vitre latérale (break, monospace, SUV). */
  troisGlaces: boolean;
  optique: Optique; feu: FeuAr; calandre: Calandre; jante: Jante;
  /** Protections de bas de caisse et d'arches en plastique brut. */
  baroud: boolean;
  /** Largeur du pneu. */
  pneu: number;
  /** Détails distinctifs d'identité. */
  montantNoir: boolean;
  priseCapot: boolean;
  roueSecours: boolean;
  panda: boolean;
  echappement: Echappement;
  becquet: boolean;
}

const BASE: Trace = {
  corps: "bicorps", portes: 4, paf: 0.53, nez: 0.70, capot: 0.97, bombeCapot: 0.035, baie: 0.34, pb: 0.74, sommet: 0.55, finToit: 0.30, chuteToit: 0.07,
  lunette: 0.34, pied: 1.0, queue: 0.97, ceintAv: 0.93, ceintAr: 0.99, caractAv: 0.74, caractAr: 0.82, garde: 0.17, releveAv: 0.03, releveAr: 0.11,
  aAv: 0.5, nAv: 2.9, aAr: 0.38, nAr: 3.6, reculNez: 0.13, reculBas: 0.07, reculQueue: 0.05, reculJupe: 0.09,
  rentre: 0.075, rBas: 0.06, devers: 0.02, epaule: 0.05, tumble: 0.33, cintrePB: 0.14, cintreLun: 0.08,
  bombeAv: 0.045, bombeToit: 0.06, bombeAr: 0.045, mCapot: 3.2, mToit: 4.2, mMalle: 3.2,
  jeuArche: 0.055, elargAv: 0.025, elargAr: 0.025, evase: 0.014, pince: 0,
  cadre: 0.05, custode: 0.12, penteCustode: 0.5, troisGlaces: false,
  optique: "lame", feu: "rect", calandre: "fine", jante: "cinq", baroud: false, pneu: 0.215,
  montantNoir: false, priseCapot: false, roueSecours: false, panda: false, echappement: "simple", becquet: false,
};

type Part = Partial<Trace>;
/** Silhouettes de base. */
const CORPS: Record<string, Part> = {
  citadine: { paf: 0.54, nez: 0.72, capot: 0.98, baie: 0.22, pb: 0.66, sommet: 0.5, finToit: 0.18, chuteToit: 0.05, lunette: 0.26, pied: 1.04, queue: 1.0, ceintAv: 0.95, ceintAr: 1.03, aAv: 0.42, nAv: 2.6, aAr: 0.3, nAr: 3.4, reculNez: 0.15, tumble: 0.3, optique: "amande", feu: "vertical", calandre: "basse", pneu: 0.195 },
  compacte: { sommet: 0.75, chuteToit: 0.045, aAr: 0.3, nAr: 4.6, optique: "lame", feu: "rect", calandre: "fine" },
  berline: { corps: "tricorps", paf: 0.47, nez: 0.71, capot: 0.96, baie: 0.42, pb: 0.8, sommet: 0.5, finToit: -0.28, chuteToit: 0.06, lunette: 0.62, pied: 1.03, queue: 0.99, ceintAv: 0.92, ceintAr: 0.99, aAv: 0.5, aAr: 0.42, nAr: 3.2, reculQueue: 0.04, custode: 0.3, optique: "double", feu: "lame", calandre: "double", jante: "multi" },
  coupe: { corps: "tricorps", portes: 2, paf: 0.47, nez: 0.66, capot: 0.9, baie: 0.5, pb: 0.78, sommet: 0.35, finToit: -0.5, chuteToit: 0.07, lunette: 0.78, pied: 0.95, queue: 0.9, ceintAv: 0.87, ceintAr: 0.95, caractAv: 0.68, caractAr: 0.78, garde: 0.15, aAv: 0.55, nAv: 2.6, tumble: 0.4, elargAv: 0.035, elargAr: 0.05, custode: 0.36, penteCustode: 0.9, optique: "lame", feu: "bandeau", calandre: "basse", jante: "cinqDouble", pneu: 0.235, echappement: "double" },
  muscle: { corps: "tricorps", portes: 2, paf: 0.44, nez: 0.74, capot: 0.95, bombeCapot: 0.02, baie: 0.62, pb: 0.66, sommet: 0.3, finToit: -0.42, chuteToit: 0.06, lunette: 0.8, pied: 0.98, queue: 0.94, ceintAv: 0.93, ceintAr: 1.0, aAv: 0.4, nAv: 4.2, aAr: 0.36, nAr: 4.2, reculNez: 0.04, reculBas: 0.1, tumble: 0.38, elargAv: 0.03, elargAr: 0.055, custode: 0.4, penteCustode: 1.0, mCapot: 3.6, optique: "carre", feu: "bandeau", calandre: "large", jante: "cinq", pneu: 0.255, echappement: "double" },
  rallye: { corps: "tricorps", paf: 0.48, nez: 0.71, capot: 0.96, baie: 0.4, pb: 0.76, finToit: -0.2, lunette: 0.56, pied: 1.04, queue: 1.01, custode: 0.26, elargAv: 0.05, elargAr: 0.05, evase: 0.02, optique: "felin", feu: "rect", calandre: "nid", jante: "multi", pneu: 0.235, echappement: "double" },
  gt3rs: { corps: "bicorps", portes: 2, paf: 0.5, nez: 0.6, capot: 0.82, bombeCapot: 0.05, baie: 0.36, pb: 0.72, sommet: 0.3, finToit: -0.56, chuteToit: 0.04, lunette: 0.92, pied: 0.9, queue: 0.82, ceintAv: 0.76, ceintAr: 0.84, caractAv: 0.62, caractAr: 0.7, garde: 0.12, aAv: 0.62, nAv: 2.3, aAr: 0.5, nAr: 2.6, reculNez: 0.2, tumble: 0.42, elargAv: 0.04, elargAr: 0.095, bombeAv: 0.095, bombeToit: 0.04, mCapot: 2.2, cadre: 0.034, custode: 0.48, penteCustode: 0.92, optique: "rond", feu: "bandeau", calandre: "basse", jante: "multi", pneu: 0.285, echappement: "central" },
  supercar: { corps: "bicorps", portes: 2, paf: 0.56, nez: 0.52, capot: 0.74, bombeCapot: 0.03, baie: 0.2, pb: 0.74, sommet: 0.30, finToit: -0.68, chuteToit: 0.03, lunette: 0.88, pied: 0.9, queue: 0.86, ceintAv: 0.72, ceintAr: 0.81, caractAv: 0.55, caractAr: 0.68, garde: 0.11, releveAr: 0.16, aAv: 0.6, nAv: 2.3, aAr: 0.34, nAr: 3.8, reculNez: 0.22, reculBas: 0.02, tumble: 0.42, elargAv: 0.045, elargAr: 0.07, bombeToit: 0.035, pince: 0.035, cadre: 0.03, custode: 0.46, penteCustode: 0.85, cintrePB: 0.3, optique: "lame", feu: "lame", calandre: "basse", jante: "cinqDouble", pneu: 0.295, echappement: "double" },
  break: { corps: "break", paf: 0.46, nez: 0.71, capot: 0.96, baie: 0.42, pb: 0.8, finToit: 0.62, chuteToit: 0.07, lunette: 0.3, pied: 1.01, queue: 0.98, ceintAv: 0.92, ceintAr: 0.99, aAr: 0.34, nAr: 3.8, troisGlaces: true, custode: 0.05, penteCustode: 0.5, optique: "double", feu: "lame", calandre: "double", jante: "multi" },
  suv: { corps: "break", paf: 0.5, nez: 0.92, capot: 1.16, baie: 0.3, pb: 0.66, finToit: 0.55, chuteToit: 0.08, lunette: 0.28, pied: 1.2, queue: 1.16, ceintAv: 1.1, ceintAr: 1.17, caractAv: 0.9, caractAr: 0.98, garde: 0.26, releveAv: 0.06, releveAr: 0.14, aAv: 0.42, nAv: 3.4, aAr: 0.32, nAr: 4, reculNez: 0.08, tumble: 0.28, jeuArche: 0.075, elargAv: 0.035, elargAr: 0.035, evase: 0.018, troisGlaces: true, custode: 0.05, optique: "lame", feu: "lame", calandre: "large", jante: "cinqDouble", baroud: true, pneu: 0.245 },
  monospace: { corps: "break", paf: 0.54, nez: 0.8, capot: 1.08, bombeCapot: 0.05, baie: -0.05, pb: 0.92, sommet: 0.7, finToit: 0.6, chuteToit: 0.06, lunette: 0.22, pied: 1.14, queue: 1.1, ceintAv: 1.03, ceintAr: 1.1, caractAv: 0.84, caractAr: 0.92, aAv: 0.4, nAv: 3, aAr: 0.28, nAr: 4.4, reculNez: 0.2, tumble: 0.24, troisGlaces: true, custode: 0.03, cintrePB: 0.26, optique: "amande", feu: "vertical", calandre: "fine", jante: "multi" },
  cabriolet: { corps: "cabriolet", portes: 2, paf: 0.47, nez: 0.64, capot: 0.86, baie: 0.56, pb: 0.6, sommet: 0.3, finToit: -0.55, chuteToit: 0.05, lunette: 0.5, pied: 0.9, queue: 0.84, ceintAv: 0.84, ceintAr: 0.9, caractAv: 0.64, caractAr: 0.72, garde: 0.14, aAv: 0.5, nAv: 2.5, aAr: 0.4, nAr: 2.8, tumble: 0.36, elargAv: 0.03, elargAr: 0.04, optique: "amande", feu: "ovale", calandre: "ovale", jante: "multi", pneu: 0.215 },
  pickup: { corps: "pickup", paf: 0.42, nez: 1.0, capot: 1.2, bombeCapot: 0.02, baie: 0.3, pb: 0.5, sommet: 0.4, finToit: -0.25, chuteToit: 0.03, lunette: 0.12, pied: 1.22, queue: 1.2, ceintAv: 1.16, ceintAr: 1.2, caractAv: 0.92, caractAr: 0.96, garde: 0.32, releveAv: 0.08, releveAr: 0.1, aAv: 0.34, nAv: 4.4, aAr: 0.2, nAr: 6, reculNez: 0.04, reculBas: 0.1, reculQueue: 0, reculJupe: 0.03, tumble: 0.22, jeuArche: 0.1, elargAv: 0.05, elargAr: 0.05, evase: 0.022, mCapot: 4, mToit: 5, mMalle: 6, bombeAr: 0.0, optique: "carre", feu: "vertical", calandre: "large", jante: "six", baroud: true, pneu: 0.285 },
  fourgon: { corps: "fourgon", portes: 2, paf: 0.56, nez: 0.86, capot: 1.14, bombeCapot: 0.04, baie: -0.20, pb: 0.44, sommet: 0.5, finToit: 0.78, chuteToit: 0.02, lunette: 0.06, pied: 1.2, queue: 1.18, ceintAv: 1.12, ceintAr: 1.12, caractAv: 0.86, caractAr: 0.86, garde: 0.22, aAv: 0.36, nAv: 3.2, aAr: 0.16, nAr: 7, reculNez: 0.16, reculQueue: 0, reculJupe: 0.02, tumble: 0.1, rentre: 0.04, epaule: 0.02, mToit: 6, bombeToit: 0.05, jeuArche: 0.07, optique: "amande", feu: "vertical", calandre: "basse", jante: "tole", pneu: 0.215 },
  classique: { corps: "tricorps", portes: 2, paf: 0.46, nez: 0.66, capot: 0.86, bombeCapot: 0.05, baie: 0.42, pb: 0.5, sommet: 0.4, finToit: -0.3, chuteToit: 0.06, lunette: 0.5, pied: 0.92, queue: 0.82, ceintAv: 0.84, ceintAr: 0.88, caractAv: 0.66, caractAr: 0.7, garde: 0.16, aAv: 0.36, nAv: 2.6, aAr: 0.34, nAr: 2.6, reculNez: 0.1, tumble: 0.3, rentre: 0.09, devers: 0.035, epaule: 0.03, bombeAv: 0.07, bombeToit: 0.09, mCapot: 2.3, mToit: 3, cadre: 0.04, custode: 0.2, optique: "rond", feu: "rond", calandre: "barres", jante: "tole", pneu: 0.175, evase: 0.01 },
  "4x4": { corps: "break", portes: 4, paf: 0.46, nez: 1.02, capot: 1.2, bombeCapot: 0.02, baie: 0.34, pb: 0.4, sommet: 0.5, finToit: 0.72, chuteToit: 0.02, lunette: 0.1, pied: 1.24, queue: 1.22, ceintAv: 1.18, ceintAr: 1.2, caractAv: 0.96, caractAr: 0.98, garde: 0.32, releveAv: 0.1, releveAr: 0.12, aAv: 0.26, nAv: 5, aAr: 0.2, nAr: 6, reculNez: 0.03, reculBas: 0.1, reculQueue: 0.0, reculJupe: 0.04, tumble: 0.14, rentre: 0.04, epaule: 0.025, jeuArche: 0.11, elargAv: 0.06, elargAr: 0.06, evase: 0.03, mCapot: 4.5, mToit: 5.5, bombeToit: 0.04, troisGlaces: true, custode: 0.04, optique: "rond", feu: "vertical", calandre: "barres", jante: "six", baroud: true, pneu: 0.275, cintrePB: 0.06, roueSecours: true },
};

/** Déclinaisons par modèle : ce qui donne à chaque voiture ses vraies proportions et son identité. */
const MODELES: Record<string, Part> = {
  // --- Petites sportives (proportions hayon court fidèles aux vraies compactes)
  gti7: { portes: 4, paf: 0.54, nez: 0.70, capot: 0.95, baie: 0.34, pb: 0.72, finToit: 0.05, chuteToit: 0.055, lunette: 0.34, custode: 0.16, penteCustode: 0.28, aAv: 0.42, nAv: 3.4, nAr: 4.0, optique: "lame", feu: "rect", calandre: "nid", jante: "trous", becquet: true, echappement: "double" },
  s16: { portes: 2, paf: 0.54, nez: 0.63, capot: 0.90, bombeCapot: 0.04, baie: 0.20, pb: 0.68, finToit: 0.02, chuteToit: 0.07, lunette: 0.38, pied: 0.96, queue: 0.90, ceintAv: 0.89, ceintAr: 0.95, aAv: 0.44, nAv: 2.5, aAr: 0.32, nAr: 2.8, reculNez: 0.14, bombeAv: 0.06, bombeToit: 0.075, mToit: 3.4, optique: "felin", feu: "triangle", calandre: "fine", jante: "cinqDouble", becquet: true, echappement: "simple" },
  swift: { portes: 4, paf: 0.54, nez: 0.68, capot: 0.93, baie: 0.20, pb: 0.60, finToit: 0.04, chuteToit: 0.06, lunette: 0.30, ceintAv: 0.91, ceintAr: 0.96, aAv: 0.38, nAv: 2.9, tumble: 0.27, optique: "amande", feu: "vertical", calandre: "nid", jante: "cinqDouble", montantNoir: true, becquet: true, echappement: "double" },
  mx: { nez: 0.60, capot: 0.79, baie: 0.60, pb: 0.50, finToit: -0.52, aAv: 0.48, nAv: 2.3, aAr: 0.44, nAr: 2.4, bombeAv: 0.06, optique: "escamotable", feu: "ovale", calandre: "ovale", jante: "multi", pneu: 0.185, echappement: "simple" },
  // --- Cabriolets & barquette
  brise: { nez: 0.56, capot: 0.80, baie: 0.58, pb: 0.54, finToit: -0.50, elargAv: 0.035, elargAr: 0.055, reculNez: 0.18, optique: "lame", feu: "lame", calandre: "ovale", jante: "cinqDouble", echappement: "double" },
  riviera: { paf: 0.45, nez: 0.66, capot: 0.88, baie: 0.68, pb: 0.64, finToit: -0.60, elargAr: 0.045, reculNez: 0.10, optique: "lame", feu: "lame", calandre: "large", jante: "multi", echappement: "quad" },
  criquet: { corps: "barquette", paf: 0.40, nez: 0.48, capot: 0.68, bombeCapot: 0.04, baie: 0.72, pb: 0.28, finToit: -0.45, pied: 0.72, queue: 0.68, ceintAv: 0.68, ceintAr: 0.72, caractAv: 0.48, caractAr: 0.52, garde: 0.11, elargAv: 0.0, elargAr: 0.26, evase: 0.02, pince: 0.18, aAv: 0.44, nAv: 2.1, aAr: 0.28, nAr: 2.6, optique: "escamotable", feu: "rond", calandre: "ovale", jante: "multi", pneu: 0.195, echappement: "lateral" },
  // --- Citadines & compactes
  puce: { corps: "break", paf: 0.50, baie: -0.04, pb: 0.46, finToit: 0.62, chuteToit: 0.01, lunette: 0.08, mToit: 5.8, nAv: 4.5, nAr: 5.2, tumble: 0.12, rentre: 0.03, reculNez: 0.06, optique: "carre", feu: "vertical", calandre: "fine", jante: "tole", pneu: 0.155 },
  colibri: { paf: 0.52, baie: 0.18, pb: 0.54, nez: 0.68, capot: 0.92, finToit: 0.0, chuteToit: 0.10, lunette: 0.46, bombeToit: 0.11, mToit: 2.5, nAv: 2.2, nAr: 2.3, reculNez: 0.18, optique: "rond", feu: "rect", calandre: "basse", jante: "multi", becquet: true, echappement: "double" },
  libellule: { nAv: 3.8, nAr: 4.4, chuteToit: 0.03, finToit: 0.28, lunette: 0.22, reculNez: 0.10, optique: "carre", feu: "vertical", calandre: "pleine", jante: "pleine" },
  luciole: { optique: "felin", feu: "lame", calandre: "fine", jante: "cinq" },
  zephyr_r: { finToit: -0.15, lunette: 0.65, nez: 0.64, reculNez: 0.18, elargAv: 0.045, elargAr: 0.05, optique: "lame", feu: "bandeau", calandre: "nid", jante: "etoile", echappement: "triple" },
  altair: { elargAv: 0.045, elargAr: 0.05, optique: "lame", feu: "lame", calandre: "nid", jante: "cinqDouble", echappement: "ovale", becquet: true },
  gti: { calandre: "nid", optique: "lame", feu: "rect", echappement: "double", becquet: true },
  // --- Classiques
  chamois: { corps: "bicorps", paf: 0.52, nez: 0.68, capot: 0.84, bombeCapot: 0.04, baie: 0.22, pb: 0.46, finToit: 0.35, chuteToit: 0.02, lunette: 0.18, pied: 0.90, queue: 0.86, ceintAv: 0.82, ceintAr: 0.86, mToit: 4.5, nAv: 2.8, nAr: 3.2, tumble: 0.18, optique: "rond", feu: "vertical", calandre: "barres", jante: "tole", pneu: 0.165, echappement: "central" },
  berlinette: { corps: "bicorps", paf: 0.48, nez: 0.50, capot: 0.70, bombeCapot: 0.05, baie: 0.32, pb: 0.68, sommet: 0.25, finToit: -0.50, chuteToit: 0.05, lunette: 0.92, pied: 0.82, queue: 0.74, ceintAv: 0.70, ceintAr: 0.76, bombeAv: 0.08, bombeToit: 0.04, nAv: 2.1, aAv: 0.55, elargAr: 0.05, cadre: 0.032, custode: 0.34, penteCustode: 0.72, optique: "quad_rond", feu: "rect", calandre: "basse", jante: "multi", echappement: "simple" },
  bronco68: { paf: 0.44, baie: 0.68, pb: 0.56, finToit: -0.62, lunette: 0.96, pied: 0.92, queue: 0.88, reculNez: 0.02, nAv: 4.2, nAr: 4.0, optique: "rond", feu: "tribar", calandre: "large", jante: "cinq", echappement: "double" },
  hachi: { corps: "bicorps", paf: 0.46, baie: 0.44, pb: 0.64, finToit: -0.25, lunette: 0.65, pied: 0.94, queue: 0.88, nAv: 4.6, nAr: 4.8, mCapot: 4.5, mToit: 4.8, mMalle: 4.5, bombeAv: 0.02, reculNez: 0.06, optique: "escamotable", feu: "rect", calandre: "fine", jante: "cinq", panda: true, echappement: "simple" },
  groupeb: { elargAv: 0.08, elargAr: 0.08, nAv: 5.0, nAr: 5.0, evase: 0.03, mCapot: 4.4, mToit: 4.8, reculNez: 0.05, priseCapot: true, optique: "carre", feu: "bandeau", calandre: "barres", jante: "multi", echappement: "double" },
  // --- Rallye, Coupés, GT, Muscle
  rallye: { elargAv: 0.055, elargAr: 0.055, priseCapot: true, optique: "felin", feu: "rect", calandre: "nid", jante: "multi", echappement: "quad" },
  onyx: { optique: "felin", feu: "lame", calandre: "basse", jante: "cinqDouble", becquet: true, echappement: "double" },
  kitsune: { baie: 0.62, finToit: -0.58, lunette: 0.86, reculNez: 0.14, optique: "amande", feu: "rect", calandre: "large", jante: "cinqDouble", echappement: "double" },
  m4: { optique: "ange", feu: "lame", calandre: "double", jante: "etoile", echappement: "quad" },
  godai: { nAv: 4.0, nAr: 4.4, reculNez: 0.08, finToit: -0.35, lunette: 0.62, optique: "felin", feu: "quad_rond", calandre: "large", jante: "six", echappement: "quad" },
  gransport: { paf: 0.44, baie: 0.78, pb: 0.68, finToit: -0.62, lunette: 0.86, elargAr: 0.06, optique: "felin", feu: "quad_rond", calandre: "basse", jante: "etoile", echappement: "quad" },
  sterling: { elargAr: 0.065, pince: 0.025, reculNez: 0.16, optique: "lame", feu: "bandeau", calandre: "ovale", jante: "multi", echappement: "double" },
  muscle_v8: { echappement: "quad", calandre: "nid", feu: "tribar", optique: "tribar", priseCapot: false, bombeCapot: 0.045, reculNez: 0.09, becquet: true },
  vipere: { nAv: 4.8, nAr: 5.0, reculNez: 0.02, finToit: -0.35, lunette: 0.56, mCapot: 4.2, priseCapot: true, optique: "quad_rond", feu: "racetrack", calandre: "large", jante: "cinqDouble", echappement: "quad" },
  stingray: {
    corps: "bicorps", paf: 0.54,
    garde: 0.11, releveAv: 0.02, releveAr: 0.14, caractAv: 0.54, caractAr: 0.66,
    pneu: 0.295, elargAv: 0.04, elargAr: 0.075, pince: 0.03,
    aAv: 0.56, nAv: 2.6, aAr: 0.34, nAr: 3.8, reculNez: 0.22, reculBas: 0.02,
    nez: 0.54, capot: 0.77, bombeCapot: 0.04, bombeAv: 0.032, jeuArche: 0.044,
    baie: 0.18, pb: 0.74, sommet: 0.26, finToit: -0.68, chuteToit: 0.035, lunette: 0.96, pied: 0.87, queue: 0.84,
    ceintAv: 0.76, ceintAr: 0.82, bombeToit: 0.028, tumble: 0.36, cadre: 0.026, custode: 0.24, penteCustode: 0.88,
    optique: "c8", feu: "c8", calandre: "basse", jante: "etoile", echappement: "central", becquet: true,
  },
  // --- Supercars, Hypercars, Piste
  gt3rs: { elargAr: 0.095, nez: 0.56, finToit: -0.58, lunette: 0.94, bombeAv: 0.095, optique: "oval911", feu: "bandeau", calandre: "basse", jante: "multi", echappement: "central" },
  endurance: { elargAr: 0.10, nez: 0.56, finToit: -0.58, lunette: 0.94, bombeAv: 0.095, optique: "oval911", feu: "bandeau", calandre: "basse", jante: "multi", echappement: "central" },
  supercar: { optique: "y_led", feu: "lame", calandre: "basse" },
  corsaire: { nAv: 2.2, bombeAv: 0.065, optique: "felin", feu: "quad_rond", calandre: "basse", jante: "etoile", echappement: "double" },
  tempete: { nAv: 3.6, nAr: 4.6, nez: 0.48, reculNez: 0.25, elargAr: 0.08, optique: "y_led", feu: "y_led", calandre: "basse", jante: "etoile", echappement: "central" },
  absolue: { nAv: 2.3, nAr: 2.5, bombeAv: 0.07, elargAr: 0.08, optique: "quad_led", feu: "bandeau", calandre: "fer", jante: "turbine", echappement: "quad" },
  nevada: { optique: "lame", feu: "lame", calandre: "pleine", jante: "turbine" },
  // --- Berlines, Taxis, Breaks, SUV, 4×4, Utilitaires
  berline_l6: { optique: "ange", feu: "lame", calandre: "double", echappement: "double" },
  ambassade: { optique: "rect", feu: "lame", calandre: "barres", jante: "multi" },
  taxi_diesel: { optique: "rect", feu: "lame", calandre: "barres", jante: "multi" },
  quadri: { optique: "felin", feu: "lame", calandre: "v", jante: "trous", echappement: "quad" },
  electrique: { reculNez: 0.19, finToit: -0.45, lunette: 0.85, optique: "lame", feu: "bandeau", calandre: "pleine", jante: "turbine" },
  plaid: { reculNez: 0.19, finToit: -0.45, lunette: 0.85, optique: "lame", feu: "bandeau", calandre: "pleine", jante: "turbine" },
  taxi_elec: { reculNez: 0.19, finToit: -0.35, lunette: 0.72, optique: "lame", feu: "bandeau", calandre: "pleine", jante: "turbine" },
  fjord: { bombeCapot: 0.008, pb: 0.50, finToit: 0.6, chuteToit: 0.015, lunette: 0.22, reculNez: 0.02, reculQueue: 0.01, nAv: 5.2, nAr: 5.5, mToit: 5.8, tumble: 0.16, optique: "carre", feu: "vertical", calandre: "barres", jante: "tole" },
  avant_rs: { elargAv: 0.055, elargAr: 0.06, lunette: 0.42, optique: "lame", feu: "bandeau", calandre: "nid", jante: "etoile", echappement: "ovale" },
  urus: { nez: 0.86, capot: 1.12, ceintAv: 1.08, ceintAr: 1.16, chuteToit: 0.13, finToit: 0.15, lunette: 0.50, garde: 0.21, baroud: false, optique: "y_led", feu: "y_led", calandre: "nid", jante: "etoile", echappement: "quad" },
  mulet: { portes: 2, nAv: 5.5, nAr: 6.0, roueSecours: true, optique: "rond", feu: "vertical", calandre: "barres", jante: "cinq" },
  colosse: { elargAv: 0.085, elargAr: 0.085, pneu: 0.315, optique: "c_clamp", feu: "vertical", calandre: "large", jante: "six", echappement: "double" },
  baroudeur: { optique: "c_clamp", feu: "vertical", calandre: "large", jante: "six" },
  atelier: { baie: -0.22, pb: 0.56, finToit: 0.88, lunette: 0.04, mToit: 6.5, tumble: 0.08, optique: "rect", feu: "vertical", calandre: "large", jante: "tole" },
};

/** Hachage stable d'un identifiant : sert à varier les détails entre modèles d'une même famille. */
export function hacher(id: string) { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return h >>> 0; }

const OPTIQUES: Record<string, Optique[]> = { citadine: ["amande", "rond", "rect"], compacte: ["lame", "rect", "felin"], berline: ["double", "lame", "rect"], coupe: ["lame", "felin", "double"], muscle: ["carre", "double", "rond"], supercar: ["lame", "felin"], break: ["double", "rect"], suv: ["lame", "rect"], cabriolet: ["amande", "rond", "lame"] };
const FEUX: Record<string, FeuAr[]> = { citadine: ["vertical", "rond", "rect"], compacte: ["rect", "lame", "triangle"], berline: ["lame", "rect", "bandeau"], coupe: ["bandeau", "rond", "lame"], muscle: ["bandeau", "vertical", "rect"], supercar: ["lame", "rond", "bandeau"], break: ["lame", "rect"], suv: ["lame", "vertical"], cabriolet: ["ovale", "rond", "lame"] };
const CALANDRES: Record<string, Calandre[]> = { citadine: ["basse", "fine", "ovale"], compacte: ["fine", "nid", "large"], berline: ["double", "large", "barres"], coupe: ["basse", "large", "nid"], muscle: ["large", "barres"], supercar: ["basse"], break: ["double", "large"], suv: ["large", "barres", "nid"], cabriolet: ["ovale", "basse", "large"] };
const JANTES: Record<string, Jante[]> = { citadine: ["cinq", "multi", "trous", "pleine"], compacte: ["cinqDouble", "multi", "turbine", "cinq"], berline: ["multi", "turbine", "cinqDouble"], coupe: ["cinqDouble", "etoile", "multi"], muscle: ["cinq", "etoile", "six"], supercar: ["cinqDouble", "etoile", "turbine"], break: ["multi", "cinqDouble"], suv: ["cinqDouble", "six", "turbine"], cabriolet: ["multi", "cinq", "etoile"] };

export interface Mesures { id: string; carrosserie: string; signature?: string; L: number; l: number; h: number; emp: number; r: number; electrique?: boolean }

/** Silhouette complète d'un modèle : base de la carrosserie, variations tirées de l'identifiant, puis retouches du modèle. */
export function tracer(m: Mesures): Trace {
  const t: Trace = { ...BASE, ...(CORPS[m.carrosserie] ?? {}) }, h = hacher(m.id), choix = <T>(l: T[] | undefined, d: T, dec: number) => (l ? l[(h >>> dec) % l.length] : d);
  t.optique = choix(OPTIQUES[m.carrosserie], t.optique, 0); t.feu = choix(FEUX[m.carrosserie], t.feu, 4); t.calandre = choix(CALANDRES[m.carrosserie], t.calandre, 8); t.jante = choix(JANTES[m.carrosserie], t.jante, 12);
  if (m.electrique) t.calandre = "pleine";
  Object.assign(t, MODELES[m.signature ?? m.id] ?? MODELES[m.id] ?? {});
  // Les hauteurs de référence valent pour une caisse type : on les ramène à la hauteur réelle au-dessus de la garde au sol.
  const ref = ({ citadine: 1.5, suv: 1.66, monospace: 1.66, pickup: 1.85, fourgon: 1.95, "4x4": 1.85, coupe: 1.33, muscle: 1.38, gt3rs: 1.28, supercar: 1.18, cabriolet: 1.25, classique: 1.3 } as Record<string, number>)[m.carrosserie] ?? 1.45;
  const k = (m.h - t.garde) / (ref - t.garde), e = (y: number) => t.garde + (y - t.garde) * (0.35 + 0.65 * k);
  for (const c of ["nez", "capot", "pied", "queue", "ceintAv", "ceintAr", "caractAv", "caractAr"] as const) t[c] = e(t[c]);
  // Le capot ne passe jamais sous le haut des roues (+ marge anti-traversée de la coquille d'arche sur les supercars).
  // La ceinture des portières reste basse pour préserver de vraies vitres latérales sur les sportives.
  const mini = 2 * m.r + (t.jeuArche < 0.05 ? t.jeuArche + 0.045 : 0.14);
  if (t.corps !== "barquette" && t.capot < mini + 0.02) { const d = mini + 0.02 - t.capot; t.capot += d; t.nez += d * 0.5; }
  t.ceintAv = Math.max(t.ceintAv, t.garde + 0.42);
  t.ceintAr = Math.max(t.ceintAr, t.ceintAv + 0.03);
  t.pied = Math.max(t.pied, t.ceintAr - 0.02); t.queue = Math.max(t.queue, Math.min(t.pied, mini - 0.02));
  // Petites caisses : les longueurs de pare-brise et de coins suivent l'empattement.
  const kl = Math.min(1.15, Math.max(0.8, m.emp / 2.62));
  t.pb *= kl; t.aAv *= kl; t.lunette *= kl;
  return t;
}

/** Cotes dérivées, en abscisses réelles (caisse centrée sur le milieu de l'empattement). */
export interface Cotes { zAv: number; zAr: number; zEssAv: number; zEssAr: number; zBaie: number; zHaut: number; zSommet: number; zFin: number; zPied: number; h: number; l: number; r: number; arche: number }

export function coter(m: Mesures, t: Trace): Cotes {
  const zEssAv = -m.emp / 2, zEssAr = m.emp / 2, zAv = zEssAv - t.paf * (m.L - m.emp), zAr = zAv + m.L;
  const zBaie = zEssAv + t.baie, zHaut = zBaie + t.pb;
  const hayon = (t.corps === "bicorps" && t.finToit >= -0.08) || t.corps === "break" || t.corps === "fourgon";
  let zFin: number, zPied: number;
  if (hayon) {
    const margeAr = t.corps === "fourgon" ? 0.05 : t.corps === "break" ? 0.08 : 0.10;
    zPied = zAr - margeAr;
    zFin = Math.max(zHaut + 0.32, Math.min(zPied - 0.20, zPied - Math.max(0.20, t.lunette)));
  } else {
    zFin = Math.min(zAr - 0.1, Math.max(zHaut + 0.3, zEssAr + t.finToit));
    zPied = Math.min(zAr - 0.03, zFin + t.lunette);
  }
  const zSommet = Math.min(zHaut + t.sommet, zFin - 0.12);
  return { zAv, zAr, zEssAv, zEssAr, zBaie, zHaut, zSommet, zFin, zPied, h: m.h, l: m.l, r: m.r, arche: m.r + t.jeuArche };
}

/** Lignes de style prêtes à mailler. */
export function planDe(m: Mesures, t: Trace, c: Cotes, q: number): Plan {
  const hPB = m.h - 0.03, zCap = c.zAv + 0.5 * (c.zBaie - c.zAv);
  const decouvert = t.corps === "cabriolet" || t.corps === "barquette";
  const capot: [number, number, number?][] = [[c.zAv, t.nez], [zCap, t.nez + (t.capot - t.nez) * 0.62 + t.bombeCapot, (c.zBaie - c.zAv) * 0.45], [c.zBaie, t.capot, 0.05]];
  const toit = decouvert
    ? ligne([...capot, [c.zHaut, hPB, 0.015], [c.zHaut + 0.03, hPB, 0.01], [c.zHaut + 0.06, t.ceintAv + 0.01, 0.01], [c.zFin, t.pied + 0.01, 0.2], [c.zPied, t.pied, 0.2], [c.zAr, t.queue]])
    : ligne([...capot, [c.zHaut, hPB, 0.2], [c.zSommet, m.h, 0.45], [c.zFin, m.h - t.chuteToit, t.corps === "tricorps" ? 0.3 : 0.14], [c.zPied, t.pied, 0.07], [c.zAr, t.queue]]);
  const chute = ligne([[c.zAv, t.bombeAv], [c.zBaie - 0.05, t.bombeAv, 0.1], [c.zHaut, t.bombeToit, 0.2], [c.zFin, t.bombeToit, 0.2], [c.zPied, t.bombeAr, 0.1], [c.zAr, t.bombeAr]]);
  const miniAile = t.corps === "barquette" ? m.r * 1.95 : 2 * m.r + (t.jeuArche < 0.05 ? t.jeuArche + 0.03 : 0.10);
  const aileAv = Math.max(t.ceintAv, miniAile), aileAr = Math.max(t.ceintAr, miniAile + 0.02);
  const zAileAv = Math.min(c.zBaie + 0.02, c.zEssAv + c.arche * 0.65);
  const zPorteAv = Math.max(zAileAv + 0.06, c.zBaie + 0.10);
  const ceinture = aileAv > t.ceintAv + 0.015
    ? ligne([[c.zAv, aileAv], [zAileAv, aileAv, 0.12], [zPorteAv, t.ceintAv, 0.12], [(zPorteAv + c.zPied) / 2, (t.ceintAv + t.ceintAr) / 2 - 0.006, 0.5], [Math.min(c.zPied, c.zEssAr - c.arche * 0.85), t.ceintAr, 0.16], [c.zAr, aileAr]])
    : ligne([[c.zAv, t.ceintAv], [(c.zAv + c.zAr) / 2, (t.ceintAv + t.ceintAr) / 2, 0.5], [c.zAr, t.ceintAr]]);
  const bas = ligne([[c.zAv, t.garde + t.releveAv], [c.zEssAv - c.arche, t.garde, 0.2], [c.zEssAr + c.arche, t.garde, 0.2], [c.zAr, t.garde + t.releveAr]]);
  const caractere = ligne([[c.zAv, t.caractAv - 0.03], [c.zEssAv, t.caractAv, 0.5], [c.zEssAr, t.caractAr, 0.5], [c.zAr, t.caractAr + 0.02]]);
  const mD = ligne([[c.zAv, t.mCapot], [c.zBaie, t.mCapot, 0.1], [c.zHaut, t.mToit, 0.2], [c.zFin, t.mToit, 0.2], [c.zPied, t.mMalle, 0.1], [c.zAr, t.mMalle]]);
  const cintre = ligne([[c.zBaie - 0.5, 0], [c.zBaie - 0.1, t.cintrePB, 0.2], [c.zHaut, t.cintrePB * 0.9, 0.2], [c.zHaut + 0.5, 0, 0.2], [c.zFin - 0.5, 0, 0.2], [c.zFin, -t.cintreLun, 0.2], [c.zPied, -t.cintreLun, 0.15], [Math.max(c.zPied + 0.01, Math.min(c.zAr, c.zPied + 0.45)), 0]]);
  const pince = t.corps === "barquette"
    ? (s: number) => t.pince * (1 - Math.exp(-(((s - c.zEssAr) / (c.arche * 1.6)) ** 2)) * 0.85)
    : t.pince > 0 ? (s: number) => t.pince * Math.exp(-(((s - (c.zEssAv + c.zEssAr) / 2) / (m.emp * 0.3)) ** 2)) : () => 0;
  return {
    zAv: c.zAv, zAr: c.zAr, l: m.l, toit, chute, ceinture, bas, caractere,
    aAv: t.aAv, nAv: t.nAv, aAr: t.aAr, nAr: t.nAr,
    inclAv: ligne([[t.garde, t.reculBas], [t.garde + 0.14, 0, 0.06], [t.nez * 0.72, 0.01, 0.1], [t.nez, t.reculNez * 0.75, 0.05], [t.nez + 0.12, t.reculNez]]),
    inclAr: ligne([[t.garde, t.reculJupe], [t.garde + 0.2, 0, 0.08], [t.queue * 0.8, 0.005, 0.1], [t.queue, t.reculQueue * 0.8], [t.queue + 0.4, t.reculQueue * 1.6]]),
    rentre: t.rentre, rBas: t.rBas, devers: t.devers, epaule: t.epaule, tumble: t.tumble, cintre, mDessus: mD, pince,
    roues: [{ z: c.zEssAv, r: m.r, arche: c.arche, elarg: t.elargAv }, { z: c.zEssAr, r: m.r, arche: c.arche, elarg: t.elargAr }],
    evase: t.evase, q,
  };
}
