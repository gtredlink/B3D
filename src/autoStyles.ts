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
  citadine: { corps: "bicorps", portes: 4, paf: 0.55, nez: 0.70, capot: 0.96, bombeCapot: 0.025, baie: 0.22, pb: 0.68, sommet: 0.34, finToit: 0.02, chuteToit: 0.05, lunette: 0.36, pied: 0.99, queue: 0.95, ceintAv: 0.95, ceintAr: 1.00, caractAv: 0.70, caractAr: 0.78, garde: 0.13, releveAv: 0.02, releveAr: 0.08, aAv: 0.28, nAv: 3.6, aAr: 0.22, nAr: 3.8, reculNez: 0.05, reculBas: 0.025, reculQueue: 0.015, reculJupe: 0.04, rentre: 0.06, rBas: 0.05, devers: 0.018, epaule: 0.042, tumble: 0.25, cintrePB: 0.10, cintreLun: 0.06, bombeAv: 0.03, bombeToit: 0.04, bombeAr: 0.025, mCapot: 4.2, mToit: 4.6, mMalle: 4.2, jeuArche: 0.040, elargAv: 0.032, elargAr: 0.032, evase: 0.018, pince: 0, cadre: 0.042, custode: -0.16, penteCustode: 0.6, optique: "rect", feu: "vertical", calandre: "fine", jante: "cinq", pneu: 0.195, echappement: "simple", becquet: false },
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
  // --- Coupés sportifs japonais et allemands
  coupe: { paf: 0.48, nez: 0.60, capot: 0.85, bombeCapot: 0.028, baie: 0.50, pb: 0.76, sommet: 0.30, finToit: -0.50, chuteToit: 0.055, lunette: 0.98, pied: 0.92, queue: 0.86, ceintAv: 0.82, ceintAr: 0.90, caractAv: 0.65, caractAr: 0.74, garde: 0.115, releveAr: 0.12, aAv: 0.46, nAv: 2.6, aAr: 0.36, nAr: 3.0, reculNez: 0.16, reculBas: 0.05, reculQueue: 0.05, reculJupe: 0.08, elargAv: 0.045, elargAr: 0.075, evase: 0.022, pince: 0.02, jeuArche: 0.048, tumble: 0.38, cintrePB: 0.18, cintreLun: 0.10, mCapot: 3.0, mToit: 4.0, mMalle: 3.0, optique: "lame", feu: "lame", calandre: "basse", jante: "multi", pneu: 0.235, echappement: "double", becquet: false },
  // --- Petites sportives (proportions hayon court fidèles aux vraies compactes)
  gti7: { corps: "bicorps", portes: 4, paf: 0.55, nez: 0.68, capot: 0.94, bombeCapot: 0.025, baie: 0.32, pb: 0.72, sommet: 0.36, finToit: 0.02, chuteToit: 0.07, lunette: 0.46, pied: 0.99, queue: 0.95, ceintAv: 0.94, ceintAr: 0.99, caractAv: 0.68, caractAr: 0.80, garde: 0.115, releveAv: 0.02, releveAr: 0.08, aAv: 0.32, nAv: 3.0, aAr: 0.24, nAr: 3.4, reculNez: 0.08, reculBas: 0.03, reculQueue: 0.03, reculJupe: 0.06, rentre: 0.075, rBas: 0.055, devers: 0.022, epaule: 0.044, tumble: 0.27, cintrePB: 0.12, cintreLun: 0.07, bombeAv: 0.04, bombeToit: 0.045, bombeAr: 0.03, mCapot: 3.8, mToit: 4.6, mMalle: 4.0, jeuArche: 0.042, elargAv: 0.042, elargAr: 0.048, evase: 0.03, pince: 0.012, cadre: 0.04, custode: -0.24, penteCustode: 0.8, optique: "lame", feu: "rect", calandre: "nid", jante: "trous", pneu: 0.225, becquet: true, echappement: "double" },
  mistral: { corps: "bicorps", portes: 4, paf: 0.55, nez: 0.69, capot: 0.95, bombeCapot: 0.02, baie: 0.32, pb: 0.72, sommet: 0.36, finToit: 0.02, chuteToit: 0.065, lunette: 0.46, pied: 1.00, queue: 0.96, ceintAv: 0.93, ceintAr: 0.99, caractAv: 0.68, caractAr: 0.78, garde: 0.125, releveAv: 0.02, releveAr: 0.08, aAv: 0.32, nAv: 3.0, aAr: 0.24, nAr: 3.4, reculNez: 0.07, reculBas: 0.03, reculQueue: 0.03, reculJupe: 0.06, rentre: 0.07, rBas: 0.055, devers: 0.02, epaule: 0.042, tumble: 0.26, cintrePB: 0.12, cintreLun: 0.07, bombeAv: 0.035, bombeToit: 0.04, bombeAr: 0.028, mCapot: 4.0, mToit: 4.8, mMalle: 4.2, jeuArche: 0.042, elargAv: 0.035, elargAr: 0.038, evase: 0.022, pince: 0.008, cadre: 0.042, custode: -0.24, penteCustode: 0.8, optique: "rect", feu: "rect", calandre: "fine", jante: "cinq", pneu: 0.205, becquet: true, echappement: "simple" },
  s16: { portes: 2, paf: 0.56, nez: 0.66, capot: 0.96, bombeCapot: 0.02, baie: 0.54, pb: 0.64, sommet: 0.40, finToit: 0.02, chuteToit: 0.035, lunette: 0.52, pied: 0.99, queue: 0.96, ceintAv: 0.925, ceintAr: 0.965, caractAv: 0.68, caractAr: 0.77, garde: 0.115, aAv: 0.36, nAv: 3.0, aAr: 0.36, nAr: 3.0, reculNez: 0.15, reculBas: 0.06, reculQueue: 0.07, reculJupe: 0.06, rentre: 0.08, rBas: 0.07, devers: 0.028, epaule: 0.045, tumble: 0.27, bombeAv: 0.045, bombeToit: 0.05, bombeAr: 0.04, mCapot: 3.0, mToit: 3.8, mMalle: 3.0, elargAv: 0.06, elargAr: 0.075, evase: 0.052, jeuArche: 0.052, pince: 0.028, custode: -0.24, penteCustode: 0.85, pneu: 0.205, optique: "felin", feu: "triangle", calandre: "fine", jante: "cinq", becquet: true, echappement: "simple" },
  swift: { corps: "bicorps", portes: 4, paf: 0.55, nez: 0.67, capot: 0.94, bombeCapot: 0.035, baie: 0.20, pb: 0.64, sommet: 0.34, finToit: 0.02, chuteToit: 0.075, lunette: 0.46, pied: 0.98, queue: 0.94, ceintAv: 0.94, ceintAr: 1.00, caractAv: 0.70, caractAr: 0.81, garde: 0.125, releveAv: 0.02, releveAr: 0.08, aAv: 0.32, nAv: 3.0, aAr: 0.24, nAr: 3.4, reculNez: 0.10, reculBas: 0.04, reculQueue: 0.035, reculJupe: 0.07, rentre: 0.075, rBas: 0.055, devers: 0.024, epaule: 0.046, tumble: 0.28, cintrePB: 0.14, cintreLun: 0.07, bombeAv: 0.04, bombeToit: 0.055, bombeAr: 0.035, mCapot: 3.0, mToit: 3.4, mMalle: 3.4, jeuArche: 0.042, elargAv: 0.055, elargAr: 0.058, evase: 0.038, pince: 0.015, cadre: 0.040, custode: -0.26, penteCustode: 0.85, optique: "felin", feu: "lame", calandre: "nid", jante: "cinqDouble", pneu: 0.195, montantNoir: true, becquet: true, echappement: "double" },
  mx: { paf: 0.50, nez: 0.58, capot: 0.77, bombeCapot: 0.045, bombeAv: 0.06, baie: 0.58, pb: 0.50, finToit: -0.52, ceintAv: 0.80, ceintAr: 0.86, caractAv: 0.62, caractAr: 0.72, garde: 0.115, aAv: 0.48, nAv: 2.3, aAr: 0.44, nAr: 2.4, elargAv: 0.04, elargAr: 0.045, jeuArche: 0.052, evase: 0.016, tumble: 0.32, optique: "escamotable", feu: "ovale", calandre: "ovale", jante: "multi", pneu: 0.195, echappement: "simple" },
  // --- Cabriolets & barquette
  brise: { paf: 0.50, nez: 0.55, capot: 0.78, bombeCapot: 0.04, baie: 0.56, pb: 0.54, finToit: -0.50, ceintAv: 0.80, ceintAr: 0.86, caractAv: 0.62, caractAr: 0.72, garde: 0.115, elargAv: 0.04, elargAr: 0.055, jeuArche: 0.048, evase: 0.016, reculNez: 0.18, optique: "lame", feu: "lame", calandre: "ovale", jante: "cinqDouble", pneu: 0.215, echappement: "double" },
  riviera: { paf: 0.45, nez: 0.64, capot: 0.86, bombeCapot: 0.04, baie: 0.68, pb: 0.62, finToit: -0.60, ceintAv: 0.84, ceintAr: 0.90, caractAv: 0.64, caractAr: 0.74, garde: 0.12, elargAv: 0.05, elargAr: 0.075, jeuArche: 0.05, evase: 0.024, reculNez: 0.10, optique: "lame", feu: "lame", calandre: "large", jante: "multi", pneu: 0.255, echappement: "quad" },
  criquet: { corps: "barquette", paf: 0.34, nez: 0.42, capot: 0.60, bombeCapot: 0.035, baie: 0.70, pb: 0.26, finToit: -0.42, pied: 0.66, queue: 0.64, ceintAv: 0.60, ceintAr: 0.64, caractAv: 0.46, caractAr: 0.50, garde: 0.10, elargAv: 0.0, elargAr: 0.20, evase: 0.018, pince: 0.20, aAv: 0.40, nAv: 2.1, aAr: 0.28, nAr: 2.6, reculNez: 0.08, optique: "escamotable", feu: "rond", calandre: "ovale", jante: "multi", pneu: 0.19, echappement: "lateral" },
  // --- Citadines & compactes
  citadine: { corps: "bicorps", portes: 4, paf: 0.55, nez: 0.70, capot: 0.96, bombeCapot: 0.025, baie: 0.22, pb: 0.68, sommet: 0.46, finToit: 0.02, chuteToit: 0.035, lunette: 0.40, pied: 0.99, queue: 0.95, ceintAv: 0.95, ceintAr: 1.00, caractAv: 0.70, caractAr: 0.78, garde: 0.13, releveAv: 0.02, releveAr: 0.08, aAv: 0.26, nAv: 4.4, aAr: 0.20, nAr: 4.8, reculNez: 0.05, reculBas: 0.025, reculQueue: 0.015, reculJupe: 0.04, rentre: 0.06, rBas: 0.05, devers: 0.018, epaule: 0.042, tumble: 0.25, cintrePB: 0.10, cintreLun: 0.06, bombeAv: 0.03, bombeToit: 0.04, bombeAr: 0.025, mCapot: 4.4, mToit: 5.0, mMalle: 4.4, jeuArche: 0.040, elargAv: 0.030, elargAr: 0.030, evase: 0.016, pince: 0, cadre: 0.042, custode: -0.10, penteCustode: 0.55, optique: "rect", feu: "vertical", calandre: "fine", jante: "cinq", pneu: 0.195, echappement: "simple", becquet: false },
  puce: { corps: "break", portes: 4, paf: 0.48, nez: 0.78, capot: 1.04, bombeCapot: 0.02, baie: 0.04, pb: 0.48, sommet: 0.42, finToit: 0.0, chuteToit: 0.02, lunette: 0.24, pied: 1.10, queue: 1.06, ceintAv: 0.99, ceintAr: 1.05, caractAv: 0.74, caractAr: 0.82, garde: 0.14, releveAv: 0.02, releveAr: 0.06, aAv: 0.24, nAv: 3.8, aAr: 0.16, nAr: 4.2, reculNez: 0.05, reculBas: 0.025, reculQueue: 0.015, reculJupe: 0.03, rentre: 0.05, rBas: 0.045, devers: 0.015, epaule: 0.035, tumble: 0.18, cintrePB: 0.12, cintreLun: 0.05, bombeAv: 0.02, bombeToit: 0.03, bombeAr: 0.025, mCapot: 4.6, mToit: 5.4, mMalle: 5.0, jeuArche: 0.038, elargAv: 0.038, elargAr: 0.038, evase: 0.02, pince: 0, cadre: 0.05, custode: -0.04, penteCustode: 0.5, optique: "rond", feu: "vertical", calandre: "fine", jante: "tole", pneu: 0.155, echappement: "simple", becquet: false },
  colibri: { corps: "bicorps", portes: 2, paf: 0.48, nez: 0.66, capot: 0.92, bombeCapot: 0.055, baie: 0.12, pb: 0.54, sommet: 0.34, finToit: 0.02, chuteToit: 0.09, lunette: 0.30, pied: 0.98, queue: 0.92, ceintAv: 0.93, ceintAr: 0.99, caractAv: 0.71, caractAr: 0.80, garde: 0.115, releveAv: 0.02, releveAr: 0.08, aAv: 0.28, nAv: 2.8, aAr: 0.22, nAr: 3.0, reculNez: 0.14, reculBas: 0.05, reculQueue: 0.05, reculJupe: 0.09, rentre: 0.08, rBas: 0.06, devers: 0.028, epaule: 0.055, tumble: 0.27, cintrePB: 0.17, cintreLun: 0.08, bombeAv: 0.07, bombeToit: 0.10, bombeAr: 0.055, mCapot: 2.2, mToit: 2.4, mMalle: 2.6, jeuArche: 0.042, elargAv: 0.07, elargAr: 0.075, evase: 0.052, pince: 0.025, cadre: 0.038, custode: -0.22, penteCustode: 0.85, optique: "rond", feu: "vertical", calandre: "basse", jante: "multi", pneu: 0.205, echappement: "double", becquet: false },
  libellule: { corps: "bicorps", portes: 4, paf: 0.51, nez: 0.68, capot: 0.94, bombeCapot: 0.035, baie: 0.20, pb: 0.64, sommet: 0.36, finToit: 0.02, chuteToit: 0.06, lunette: 0.42, pied: 1.02, queue: 0.96, ceintAv: 0.95, ceintAr: 1.02, caractAv: 0.72, caractAr: 0.82, garde: 0.125, releveAv: 0.02, releveAr: 0.07, aAv: 0.36, nAv: 2.6, aAr: 0.28, nAr: 2.8, reculNez: 0.14, reculBas: 0.05, reculQueue: 0.07, reculJupe: 0.08, rentre: 0.075, rBas: 0.06, devers: 0.026, epaule: 0.055, tumble: 0.27, cintrePB: 0.18, cintreLun: 0.08, bombeAv: 0.06, bombeToit: 0.055, bombeAr: 0.05, mCapot: 2.4, mToit: 3.0, mMalle: 2.6, jeuArche: 0.046, elargAv: 0.06, elargAr: 0.062, evase: 0.042, pince: 0.018, cadre: 0.036, custode: -0.24, penteCustode: 0.75, optique: "carre", feu: "vertical", calandre: "pleine", jante: "pleine", pneu: 0.205, echappement: "simple", becquet: false },
  luciole: { corps: "bicorps", portes: 4, paf: 0.57, nez: 0.66, capot: 0.93, bombeCapot: 0.03, baie: 0.20, pb: 0.72, sommet: 0.34, finToit: 0.02, chuteToit: 0.07, lunette: 0.50, pied: 0.99, queue: 0.95, ceintAv: 0.93, ceintAr: 1.01, caractAv: 0.69, caractAr: 0.84, garde: 0.115, releveAv: 0.02, releveAr: 0.07, aAv: 0.34, nAv: 2.8, aAr: 0.26, nAr: 3.0, reculNez: 0.11, reculBas: 0.035, reculQueue: 0.04, reculJupe: 0.07, rentre: 0.075, rBas: 0.06, devers: 0.026, epaule: 0.05, tumble: 0.28, cintrePB: 0.14, cintreLun: 0.07, bombeAv: 0.045, bombeToit: 0.06, bombeAr: 0.04, mCapot: 2.8, mToit: 3.2, mMalle: 2.8, jeuArche: 0.042, elargAv: 0.055, elargAr: 0.06, evase: 0.04, pince: 0.015, cadre: 0.042, custode: -0.26, penteCustode: 0.85, optique: "felin", feu: "triangle", calandre: "fine", jante: "cinq", pneu: 0.205, echappement: "simple", becquet: true },
  zephyr_r: { corps: "bicorps", portes: 4, paf: 0.55, nez: 0.62, capot: 0.91, bombeCapot: 0.03, baie: 0.24, pb: 0.70, sommet: 0.34, finToit: 0.0, chuteToit: 0.085, lunette: 0.62, pied: 0.96, queue: 0.92, ceintAv: 0.90, ceintAr: 0.97, caractAv: 0.66, caractAr: 0.80, garde: 0.105, releveAv: 0.015, releveAr: 0.07, aAv: 0.32, nAv: 2.8, aAr: 0.24, nAr: 3.2, reculNez: 0.11, reculBas: 0.04, reculQueue: 0.035, reculJupe: 0.06, rentre: 0.075, rBas: 0.06, devers: 0.028, epaule: 0.05, tumble: 0.28, cintrePB: 0.14, cintreLun: 0.09, bombeAv: 0.045, bombeToit: 0.055, bombeAr: 0.04, mCapot: 3.2, mToit: 3.8, mMalle: 3.2, jeuArche: 0.044, elargAv: 0.075, elargAr: 0.085, evase: 0.05, pince: 0.025, cadre: 0.036, custode: -0.28, penteCustode: 0.85, optique: "lame", feu: "lame", calandre: "nid", jante: "etoile", pneu: 0.245, echappement: "triple", becquet: false },
  altair: { corps: "bicorps", portes: 4, paf: 0.55, nez: 0.66, capot: 0.93, bombeCapot: 0.025, baie: 0.28, pb: 0.70, sommet: 0.36, finToit: 0.0, chuteToit: 0.075, lunette: 0.52, pied: 0.98, queue: 0.94, ceintAv: 0.92, ceintAr: 0.98, caractAv: 0.68, caractAr: 0.80, garde: 0.115, releveAv: 0.02, releveAr: 0.08, aAv: 0.32, nAv: 3.0, aAr: 0.24, nAr: 3.4, reculNez: 0.08, reculBas: 0.03, reculQueue: 0.03, reculJupe: 0.06, rentre: 0.075, rBas: 0.055, devers: 0.024, epaule: 0.046, tumble: 0.27, cintrePB: 0.12, cintreLun: 0.07, bombeAv: 0.04, bombeToit: 0.045, bombeAr: 0.03, mCapot: 4.0, mToit: 4.6, mMalle: 4.2, jeuArche: 0.042, elargAv: 0.065, elargAr: 0.07, evase: 0.045, pince: 0.02, cadre: 0.036, custode: -0.28, penteCustode: 0.85, optique: "lame", feu: "lame", calandre: "nid", jante: "cinqDouble", pneu: 0.235, becquet: false, echappement: "ovale" },
  gti: { corps: "bicorps", portes: 4, paf: 0.55, nez: 0.66, capot: 0.93, bombeCapot: 0.03, baie: 0.26, pb: 0.68, sommet: 0.34, finToit: 0.02, chuteToit: 0.07, lunette: 0.48, pied: 0.98, queue: 0.94, ceintAv: 0.93, ceintAr: 0.98, caractAv: 0.68, caractAr: 0.80, garde: 0.115, releveAv: 0.02, releveAr: 0.08, aAv: 0.32, nAv: 2.8, aAr: 0.24, nAr: 3.2, reculNez: 0.10, reculBas: 0.04, reculQueue: 0.035, reculJupe: 0.07, rentre: 0.075, rBas: 0.06, devers: 0.026, epaule: 0.048, tumble: 0.28, cintrePB: 0.14, cintreLun: 0.08, bombeAv: 0.045, bombeToit: 0.055, bombeAr: 0.04, mCapot: 3.2, mToit: 3.8, mMalle: 3.4, jeuArche: 0.044, elargAv: 0.06, elargAr: 0.065, evase: 0.042, pince: 0.02, cadre: 0.040, custode: -0.28, penteCustode: 0.85, optique: "lame", feu: "rect", calandre: "nid", jante: "cinqDouble", pneu: 0.235, becquet: false, echappement: "double" },
  // --- Classiques
  chamois: { corps: "bicorps", portes: 2, paf: 0.53, nez: 0.70, capot: 0.88, bombeCapot: 0.03, baie: 0.18, pb: 0.44, sommet: 0.36, finToit: 0.06, chuteToit: 0.035, lunette: 0.18, pied: 0.94, queue: 0.90, ceintAv: 0.83, ceintAr: 0.88, caractAv: 0.66, caractAr: 0.72, garde: 0.15, releveAv: 0.02, releveAr: 0.06, aAv: 0.22, nAv: 4.5, aAr: 0.16, nAr: 5.0, reculNez: 0.04, reculBas: 0.02, reculQueue: 0.015, reculJupe: 0.03, rentre: 0.07, rBas: 0.045, devers: 0.012, epaule: 0.03, tumble: 0.16, cintrePB: 0.08, cintreLun: 0.04, bombeAv: 0.03, bombeToit: 0.035, bombeAr: 0.03, mCapot: 4.5, mToit: 5.0, mMalle: 4.5, jeuArche: 0.035, elargAv: 0.038, elargAr: 0.038, evase: 0.018, pince: 0, cadre: 0.035, custode: -0.12, penteCustode: 0.55, optique: "rond", feu: "vertical", calandre: "barres", jante: "tole", pneu: 0.16, echappement: "central", montantNoir: false },
  berlinette: { corps: "bicorps", portes: 2, paf: 0.45, nez: 0.50, capot: 0.70, bombeCapot: 0.05, baie: 0.32, pb: 0.64, sommet: 0.25, finToit: -0.15, chuteToit: 0.10, lunette: 0.95, pied: 0.86, queue: 0.80, ceintAv: 0.68, ceintAr: 0.74, caractAv: 0.56, caractAr: 0.64, garde: 0.12, releveAv: 0.02, releveAr: 0.07, aAv: 0.44, nAv: 2.4, aAr: 0.28, nAr: 2.6, reculNez: 0.16, reculBas: 0.06, reculQueue: 0.08, reculJupe: 0.10, rentre: 0.09, rBas: 0.06, devers: 0.035, epaule: 0.045, tumble: 0.30, cintrePB: 0.16, cintreLun: 0.10, bombeAv: 0.07, bombeToit: 0.09, bombeAr: 0.07, mCapot: 2.2, mToit: 2.6, mMalle: 2.4, jeuArche: 0.045, elargAv: 0.045, elargAr: 0.055, evase: 0.022, pince: 0.012, cadre: 0.032, custode: -0.30, penteCustode: 0.85, optique: "quad_rond", feu: "rect", calandre: "basse", jante: "tole", pneu: 0.175, echappement: "simple", becquet: false },
  bronco68: { corps: "tricorps", portes: 2, paf: 0.45, nez: 0.74, capot: 0.95, bombeCapot: 0.02, baie: 0.58, pb: 0.42, sommet: 0.40, finToit: -0.42, chuteToit: 0.05, lunette: 0.80, pied: 0.95, queue: 0.88, ceintAv: 0.91, ceintAr: 0.97, caractAv: 0.70, caractAr: 0.80, garde: 0.15, releveAv: 0.03, releveAr: 0.09, aAv: 0.24, nAv: 4.2, aAr: 0.20, nAr: 4.6, reculNez: 0.035, reculBas: 0.08, reculQueue: 0.02, reculJupe: 0.08, rentre: 0.085, rBas: 0.05, devers: 0.028, epaule: 0.035, tumble: 0.30, cintrePB: 0.10, cintreLun: 0.07, bombeAv: 0.035, bombeToit: 0.03, bombeAr: 0.03, mCapot: 5.0, mToit: 5.5, mMalle: 5.0, jeuArche: 0.048, elargAv: 0.035, elargAr: 0.05, evase: 0.02, pince: 0.012, cadre: 0.038, custode: -0.18, penteCustode: 0.65, optique: "rond", feu: "tribar", calandre: "large", jante: "cinq", pneu: 0.225, echappement: "double", becquet: false },
  hachi: { corps: "bicorps", portes: 2, paf: 0.45, nez: 0.63, capot: 0.89, bombeCapot: 0.018, baie: 0.46, pb: 0.60, sommet: 0.36, finToit: 0.02, chuteToit: 0.035, lunette: 0.78, pied: 0.96, queue: 0.91, ceintAv: 0.86, ceintAr: 0.92, caractAv: 0.64, caractAr: 0.72, garde: 0.12, releveAv: 0.02, releveAr: 0.07, aAv: 0.24, nAv: 5.0, aAr: 0.18, nAr: 5.0, reculNez: 0.04, reculBas: 0.03, reculQueue: 0.02, reculJupe: 0.04, rentre: 0.05, rBas: 0.045, devers: 0.018, epaule: 0.035, tumble: 0.22, cintrePB: 0.08, cintreLun: 0.05, bombeAv: 0.018, bombeToit: 0.025, bombeAr: 0.018, mCapot: 5.5, mToit: 5.8, mMalle: 5.0, jeuArche: 0.035, elargAv: 0.045, elargAr: 0.055, evase: 0.028, pince: 0.008, cadre: 0.038, custode: -0.10, penteCustode: 0.6, optique: "escamotable", feu: "rect", calandre: "fine", jante: "cinq", pneu: 0.185, panda: true, echappement: "simple", becquet: false },
  groupeb: { corps: "bicorps", portes: 2, paf: 0.48, nez: 0.72, capot: 0.96, bombeCapot: 0.02, baie: 0.34, pb: 0.58, sommet: 0.36, finToit: 0.0, chuteToit: 0.04, lunette: 0.40, pied: 1.03, queue: 0.97, ceintAv: 0.90, ceintAr: 0.96, caractAv: 0.66, caractAr: 0.74, garde: 0.13, releveAv: 0.02, releveAr: 0.05, aAv: 0.20, nAv: 5.5, aAr: 0.18, nAr: 5.0, reculNez: 0.03, reculBas: 0.02, reculQueue: 0.015, reculJupe: 0.02, rentre: 0.05, rBas: 0.04, devers: 0.018, epaule: 0.035, tumble: 0.20, cintrePB: 0.08, cintreLun: 0.05, bombeAv: 0.02, bombeToit: 0.025, bombeAr: 0.02, mCapot: 5.5, mToit: 6.0, mMalle: 5.0, jeuArche: 0.055, elargAv: 0.105, elargAr: 0.105, evase: 0.045, pince: 0.015, cadre: 0.038, custode: -0.16, penteCustode: 0.55, optique: "carre", feu: "rect", calandre: "barres", jante: "multi", pneu: 0.245, echappement: "double", becquet: false },
  // --- Rallye, Coupés, GT, Muscle
  rallye: { paf: 0.48, nez: 0.68, capot: 0.91, bombeCapot: 0.035, baie: 0.42, pb: 0.72, sommet: 0.30, finToit: -0.28, chuteToit: 0.045, lunette: 0.74, pied: 1.00, queue: 0.96, ceintAv: 0.86, ceintAr: 0.93, caractAv: 0.68, caractAr: 0.78, garde: 0.125, releveAr: 0.12, aAv: 0.42, nAv: 3.2, aAr: 0.36, nAr: 3.2, reculNez: 0.08, reculBas: 0.05, reculQueue: 0.04, reculJupe: 0.08, elargAv: 0.075, elargAr: 0.075, evase: 0.038, pince: 0.015, jeuArche: 0.05, pneu: 0.25, tumble: 0.32, cintrePB: 0.16, cintreLun: 0.09, custode: 0.26, penteCustode: 0.6, mCapot: 3.6, mToit: 4.0, mMalle: 3.2, priseCapot: true, optique: "felin", feu: "rect", calandre: "nid", jante: "multi", echappement: "quad" },
  onyx: { paf: 0.48, nez: 0.59, capot: 0.84, bombeCapot: 0.025, baie: 0.51, pb: 0.75, sommet: 0.30, finToit: -0.49, chuteToit: 0.055, lunette: 1.00, pied: 0.91, queue: 0.85, ceintAv: 0.81, ceintAr: 0.89, caractAv: 0.64, caractAr: 0.73, garde: 0.12, releveAr: 0.12, aAv: 0.46, nAv: 2.6, aAr: 0.35, nAr: 2.8, reculNez: 0.17, reculBas: 0.05, reculQueue: 0.05, reculJupe: 0.08, elargAv: 0.048, elargAr: 0.08, evase: 0.024, pince: 0.022, jeuArche: 0.048, pneu: 0.24, tumble: 0.38, cintrePB: 0.18, cintreLun: 0.10, mCapot: 3.0, mToit: 4.0, mMalle: 3.0, optique: "felin", feu: "lame", calandre: "basse", jante: "cinqDouble", becquet: true, echappement: "double" },
  kitsune: { paf: 0.50, nez: 0.60, capot: 0.84, bombeCapot: 0.03, baie: 0.64, pb: 0.72, sommet: 0.28, finToit: -0.50, chuteToit: 0.045, lunette: 1.02, pied: 0.91, queue: 0.86, ceintAv: 0.82, ceintAr: 0.90, caractAv: 0.62, caractAr: 0.73, garde: 0.115, releveAr: 0.12, aAv: 0.46, nAv: 2.8, aAr: 0.34, nAr: 2.4, reculNez: 0.12, reculBas: 0.05, reculQueue: 0.04, reculJupe: 0.07, elargAv: 0.045, elargAr: 0.085, evase: 0.026, pince: 0.025, jeuArche: 0.05, tumble: 0.36, cintrePB: 0.18, cintreLun: 0.10, custode: 0.30, penteCustode: 0.9, mCapot: 3.4, mToit: 4.2, mMalle: 3.0, optique: "amande", feu: "rect", calandre: "large", jante: "cinqDouble", pneu: 0.255, echappement: "double" },
  m4: { paf: 0.48, nez: 0.60, capot: 0.85, bombeCapot: 0.034, baie: 0.56, pb: 0.68, sommet: 0.30, finToit: -0.55, chuteToit: 0.05, lunette: 0.95, pied: 0.92, queue: 0.87, ceintAv: 0.83, ceintAr: 0.92, caractAv: 0.64, caractAr: 0.76, garde: 0.115, releveAr: 0.12, aAv: 0.42, nAv: 3.4, aAr: 0.36, nAr: 3.2, reculNez: 0.07, reculBas: 0.05, reculQueue: 0.05, reculJupe: 0.08, elargAv: 0.05, elargAr: 0.085, evase: 0.027, pince: 0.025, jeuArche: 0.052, tumble: 0.36, cintrePB: 0.18, cintreLun: 0.10, custode: 0.38, penteCustode: 1.0, mCapot: 3.6, mToit: 4.2, mMalle: 3.2, optique: "ange", feu: "lame", calandre: "double", jante: "etoile", pneu: 0.275, echappement: "quad" },
  godai: { paf: 0.48, nez: 0.62, capot: 0.85, bombeCapot: 0.03, baie: 0.54, pb: 0.70, sommet: 0.28, finToit: -0.56, chuteToit: 0.05, lunette: 0.96, pied: 0.92, queue: 0.86, ceintAv: 0.82, ceintAr: 0.90, caractAv: 0.64, caractAr: 0.75, garde: 0.115, releveAr: 0.12, aAv: 0.40, nAv: 3.6, aAr: 0.34, nAr: 3.4, reculNez: 0.055, reculBas: 0.04, reculQueue: 0.05, reculJupe: 0.08, elargAv: 0.06, elargAr: 0.08, evase: 0.026, pince: 0.02, jeuArche: 0.05, pneu: 0.285, tumble: 0.35, cintrePB: 0.18, cintreLun: 0.10, custode: 0.34, penteCustode: 0.95, mCapot: 3.6, mToit: 4.2, mMalle: 3.2, montantNoir: true, optique: "felin", feu: "quad_rond", calandre: "large", jante: "six", echappement: "quad" },
  gransport: { paf: 0.47, nez: 0.57, capot: 0.84, bombeCapot: 0.03, baie: 0.72, pb: 0.62, sommet: 0.26, finToit: -0.52, chuteToit: 0.04, lunette: 1.04, pied: 0.90, queue: 0.84, ceintAv: 0.80, ceintAr: 0.88, caractAv: 0.62, caractAr: 0.72, garde: 0.115, releveAr: 0.12, aAv: 0.42, nAv: 2.8, aAr: 0.34, nAr: 2.6, reculNez: 0.16, reculBas: 0.05, reculQueue: 0.05, reculJupe: 0.08, elargAv: 0.05, elargAr: 0.09, evase: 0.03, pince: 0.03, jeuArche: 0.05, pneu: 0.285, tumble: 0.38, cintrePB: 0.18, cintreLun: 0.10, custode: 0.32, penteCustode: 0.9, mCapot: 3.4, mToit: 4.2, mMalle: 3.0, optique: "felin", feu: "quad_rond", calandre: "basse", jante: "etoile", echappement: "quad" },
  sterling: { paf: 0.47, nez: 0.58, capot: 0.83, bombeCapot: 0.03, baie: 0.60, pb: 0.64, sommet: 0.28, finToit: -0.50, chuteToit: 0.045, lunette: 0.98, pied: 0.91, queue: 0.85, ceintAv: 0.80, ceintAr: 0.89, caractAv: 0.62, caractAr: 0.73, garde: 0.115, releveAr: 0.12, aAv: 0.42, nAv: 2.6, aAr: 0.34, nAr: 2.6, reculNez: 0.10, reculBas: 0.05, reculQueue: 0.05, reculJupe: 0.08, elargAv: 0.05, elargAr: 0.09, evase: 0.03, pince: 0.03, jeuArche: 0.05, pneu: 0.285, tumble: 0.36, cintrePB: 0.18, cintreLun: 0.10, custode: 0.36, penteCustode: 1.0, mCapot: 3.4, mToit: 4.2, mMalle: 3.0, optique: "lame", feu: "bandeau", calandre: "ovale", jante: "multi", echappement: "quad" },
  muscle_v8: { paf: 0.47, nez: 0.68, capot: 0.90, bombeCapot: 0.04, baie: 0.62, pb: 0.64, sommet: 0.28, finToit: -0.56, chuteToit: 0.05, lunette: 1.06, pied: 0.92, queue: 0.88, ceintAv: 0.86, ceintAr: 0.94, caractAv: 0.68, caractAr: 0.78, garde: 0.125, releveAr: 0.12, aAv: 0.36, nAv: 3.8, aAr: 0.32, nAr: 3.4, reculNez: 0.08, reculBas: 0.05, reculQueue: 0.04, reculJupe: 0.08, elargAv: 0.045, elargAr: 0.085, evase: 0.028, pince: 0.025, jeuArche: 0.052, pneu: 0.275, tumble: 0.36, cintrePB: 0.18, cintreLun: 0.10, custode: 0.42, penteCustode: 1.0, mCapot: 3.8, mToit: 4.4, mMalle: 3.2, echappement: "quad", calandre: "nid", feu: "tribar", optique: "tribar", priseCapot: false, becquet: true },
  vipere: { paf: 0.47, nez: 0.74, capot: 0.97, bombeCapot: 0.035, baie: 0.66, pb: 0.60, sommet: 0.26, finToit: -0.48, chuteToit: 0.05, lunette: 0.80, pied: 0.95, queue: 0.92, ceintAv: 0.92, ceintAr: 0.99, caractAv: 0.72, caractAr: 0.82, garde: 0.135, releveAr: 0.12, aAv: 0.36, nAv: 4.6, aAr: 0.30, nAr: 3.8, reculNez: 0.03, reculBas: 0.05, reculQueue: 0.02, reculJupe: 0.07, elargAv: 0.05, elargAr: 0.085, evase: 0.026, pince: 0.02, jeuArche: 0.055, pneu: 0.305, tumble: 0.34, cintrePB: 0.16, cintreLun: 0.09, custode: 0.48, penteCustode: 0.9, mCapot: 4.2, mToit: 4.8, mMalle: 4.2, priseCapot: true, optique: "quad_rond", feu: "racetrack", calandre: "large", jante: "cinqDouble", echappement: "quad" },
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
  gt3rs: { paf: 0.48, garde: 0.11, releveAr: 0.15, elargAv: 0.06, elargAr: 0.105, nez: 0.56, capot: 0.82, finToit: -0.58, lunette: 0.94, queue: 0.82, pied: 0.89, ceintAv: 0.75, ceintAr: 0.82, caractAv: 0.60, caractAr: 0.70, bombeAv: 0.095, jeuArche: 0.046, pneu: 0.305, optique: "oval911", feu: "bandeau", calandre: "basse", jante: "multi", echappement: "central" },
  // Porsche 911 GT3 R : fastback 911 (pavillon qui descend en continu jusqu'à la queue), cabine avancée, ailes arrière larges.
  endurance: { corps: "bicorps", portes: 2, paf: 0.49, nez: 0.60, capot: 0.87, bombeCapot: 0.045, baie: 0.28, pb: 0.62, sommet: 0.30, finToit: -0.34, chuteToit: 0.17, lunette: 0.98, pied: 0.94, queue: 0.90, ceintAv: 0.86, ceintAr: 0.89, caractAv: 0.66, caractAr: 0.78, garde: 0.115, releveAv: 0.025, releveAr: 0.10, aAv: 0.62, nAv: 2.3, aAr: 0.55, nAr: 2.4, reculNez: 0.20, reculBas: 0.04, reculQueue: 0.03, reculJupe: 0.04, rentre: 0.08, rBas: 0.07, devers: 0.026, epaule: 0.055, tumble: 0.40, cintrePB: 0.24, cintreLun: 0.10, bombeAv: -0.028, bombeToit: 0.04, bombeAr: 0.055, mCapot: 2.4, mToit: 3.2, mMalle: 2.6, jeuArche: 0.044, elargAv: 0.055, elargAr: 0.115, evase: 0.042, pince: 0.02, cadre: 0.03, custode: 0.12, penteCustode: 0.9, optique: "oval911", feu: "bandeau", calandre: "basse", jante: "multi", pneu: 0.30, echappement: "central" },
  // Lamborghini Huracán Propulsion : coin anguleux, cabine très avancée, verrière basse et longue queue moteur.
  supercar: { paf: 0.53, nez: 0.62, capot: 0.86, bombeCapot: 0.015, baie: 0.34, pb: 0.62, sommet: 0.24, finToit: -0.62, chuteToit: 0.025, lunette: 0.78, pied: 0.90, queue: 0.88, ceintAv: 0.84, ceintAr: 0.88, caractAv: 0.60, caractAr: 0.72, garde: 0.115, releveAv: 0.015, releveAr: 0.13, aAv: 0.50, nAv: 3.4, aAr: 0.44, nAr: 3.2, reculNez: 0.20, reculBas: 0.02, reculQueue: 0.10, reculJupe: 0.06, rentre: 0.075, rBas: 0.06, devers: 0.03, epaule: 0.05, tumble: 0.42, cintrePB: 0.30, cintreLun: 0.10, bombeAv: -0.022, bombeToit: 0.03, bombeAr: 0.05, mCapot: 3.4, mToit: 4.2, mMalle: 3.2, jeuArche: 0.048, elargAv: 0.05, elargAr: 0.095, evase: 0.03, pince: 0.035, cadre: 0.026, custode: 0.28, penteCustode: 0.9, optique: "y_led", feu: "y_led", calandre: "basse", jante: "cinqDouble", pneu: 0.295, echappement: "double" },
  // Ferrari F8 Tributo : nez plongeant arrondi, cabine avancée, arrière sculpté et feux ronds jumelés.
  corsaire: { paf: 0.52, nez: 0.60, capot: 0.85, bombeCapot: 0.025, baie: 0.36, pb: 0.62, sommet: 0.26, finToit: -0.62, chuteToit: 0.03, lunette: 0.80, pied: 0.90, queue: 0.87, ceintAv: 0.83, ceintAr: 0.88, caractAv: 0.62, caractAr: 0.73, garde: 0.115, releveAv: 0.015, releveAr: 0.12, aAv: 0.56, nAv: 2.4, aAr: 0.48, nAr: 2.6, reculNez: 0.22, reculBas: 0.02, reculQueue: 0.06, reculJupe: 0.05, rentre: 0.075, rBas: 0.06, devers: 0.03, epaule: 0.055, tumble: 0.40, cintrePB: 0.30, cintreLun: 0.09, bombeAv: -0.02, bombeToit: 0.035, bombeAr: 0.045, mCapot: 3.0, mToit: 4.2, mMalle: 3.0, jeuArche: 0.048, elargAv: 0.05, elargAr: 0.095, evase: 0.032, pince: 0.035, cadre: 0.026, custode: 0.10, penteCustode: 0.9, optique: "felin", feu: "quad_rond", calandre: "basse", jante: "etoile", pneu: 0.295, echappement: "double" },
  // Lamborghini Aventador SVJ : coin très anguleux, lignes tendues, V12, aéro massive.
  tempete: { paf: 0.525, nez: 0.58, capot: 0.83, bombeCapot: 0.012, baie: 0.32, pb: 0.64, sommet: 0.24, finToit: -0.64, chuteToit: 0.025, lunette: 0.82, pied: 0.88, queue: 0.86, ceintAv: 0.82, ceintAr: 0.87, caractAv: 0.58, caractAr: 0.70, garde: 0.115, releveAv: 0.015, releveAr: 0.14, aAv: 0.58, nAv: 3.8, aAr: 0.45, nAr: 3.6, reculNez: 0.24, reculBas: 0.015, reculQueue: 0.08, reculJupe: 0.04, rentre: 0.075, rBas: 0.055, devers: 0.025, epaule: 0.05, tumble: 0.44, cintrePB: 0.30, cintreLun: 0.10, bombeAv: -0.018, bombeToit: 0.025, bombeAr: 0.04, mCapot: 4.2, mToit: 4.5, mMalle: 4.0, jeuArche: 0.048, elargAv: 0.055, elargAr: 0.105, evase: 0.032, pince: 0.04, cadre: 0.026, custode: 0.10, penteCustode: 1.0, optique: "y_led", feu: "y_led", calandre: "basse", jante: "etoile", pneu: 0.305, echappement: "central" },
  // Bugatti Chiron : caisse large et basse, taille de guêpe marquée, fer à cheval, quad-LED, deux tons et C-line.
  absolue: { paf: 0.52, nez: 0.64, capot: 0.88, bombeCapot: 0.03, baie: 0.34, pb: 0.66, sommet: 0.26, finToit: -0.64, chuteToit: 0.035, lunette: 0.84, pied: 0.92, queue: 0.90, ceintAv: 0.86, ceintAr: 0.90, caractAv: 0.64, caractAr: 0.76, garde: 0.115, releveAv: 0.015, releveAr: 0.13, aAv: 0.56, nAv: 3.0, aAr: 0.50, nAr: 3.0, reculNez: 0.18, reculBas: 0.03, reculQueue: 0.06, reculJupe: 0.05, rentre: 0.075, rBas: 0.06, devers: 0.03, epaule: 0.055, tumble: 0.38, cintrePB: 0.28, cintreLun: 0.10, bombeAv: -0.02, bombeToit: 0.04, bombeAr: 0.05, mCapot: 3.0, mToit: 3.8, mMalle: 3.0, jeuArche: 0.048, elargAv: 0.05, elargAr: 0.095, evase: 0.03, pince: 0.045, cadre: 0.028, custode: 0.10, penteCustode: 0.9, optique: "quad_led", feu: "bandeau", calandre: "fer", jante: "turbine", pneu: 0.305, echappement: "central" },
  // Rimac Nevera : hypercar électrique lisse et large, cabine avancée, bandeaux LED, aéro active.
  nevada: { paf: 0.52, nez: 0.60, capot: 0.86, bombeCapot: 0.022, baie: 0.36, pb: 0.68, sommet: 0.27, finToit: -0.66, chuteToit: 0.035, lunette: 0.86, pied: 0.92, queue: 0.89, ceintAv: 0.85, ceintAr: 0.89, caractAv: 0.64, caractAr: 0.74, garde: 0.115, releveAv: 0.015, releveAr: 0.12, aAv: 0.60, nAv: 2.2, aAr: 0.52, nAr: 2.6, reculNez: 0.16, reculBas: 0.03, reculQueue: 0.06, reculJupe: 0.04, rentre: 0.075, rBas: 0.06, devers: 0.032, epaule: 0.05, tumble: 0.40, cintrePB: 0.28, cintreLun: 0.10, bombeAv: -0.02, bombeToit: 0.035, bombeAr: 0.045, mCapot: 2.8, mToit: 3.8, mMalle: 2.8, jeuArche: 0.048, elargAv: 0.045, elargAr: 0.09, evase: 0.03, pince: 0.04, cadre: 0.026, custode: 0.10, penteCustode: 0.9, optique: "lame", feu: "bandeau", calandre: "pleine", jante: "turbine", pneu: 0.305, echappement: "simple" },
  // --- Berlines, Taxis, Breaks, SUV, 4×4, Utilitaires
  berline_l6: {
    paf: 0.49, nez: 0.72, capot: 0.96, bombeCapot: 0.03, baie: 0.82, pb: 0.66, sommet: 0.34, finToit: -0.30, chuteToit: 0.055, lunette: 0.68, pied: 1.0, queue: 0.98,
    ceintAv: 0.94, ceintAr: 0.99, caractAv: 0.72, caractAr: 0.83, garde: 0.14, releveAv: 0.03, releveAr: 0.07,
    aAv: 0.46, nAv: 3.0, aAr: 0.38, nAr: 3.4, reculNez: 0.15, reculBas: 0.05, reculQueue: 0.05, reculJupe: 0.08,
    rentre: 0.07, rBas: 0.055, devers: 0.022, epaule: 0.045, tumble: 0.31, cintrePB: 0.16, cintreLun: 0.10,
    bombeAv: 0.035, bombeToit: 0.055, bombeAr: 0.04, mCapot: 3.0, mToit: 4.2, mMalle: 3.2,
    jeuArche: 0.048, elargAv: 0.03, elargAr: 0.04, evase: 0.02, pince: 0.012, cadre: 0.05, custode: 0.28, penteCustode: 0.8,
    optique: "ange", feu: "lame", calandre: "double", jante: "etoile", pneu: 0.235, echappement: "double",
  },
  ambassade: {
    paf: 0.46, nez: 0.70, capot: 0.97, bombeCapot: 0.03, baie: 0.84, pb: 0.68, sommet: 0.36, finToit: -0.28, chuteToit: 0.06, lunette: 0.68, pied: 1.01, queue: 0.99,
    ceintAv: 0.94, ceintAr: 1.0, caractAv: 0.72, caractAr: 0.84, garde: 0.14, releveAv: 0.03, releveAr: 0.07,
    aAv: 0.48, nAv: 3.0, aAr: 0.40, nAr: 3.6, reculNez: 0.16, reculBas: 0.05, reculQueue: 0.06, reculJupe: 0.09,
    rentre: 0.075, rBas: 0.055, devers: 0.02, epaule: 0.05, tumble: 0.31, cintrePB: 0.17, cintreLun: 0.10,
    bombeAv: 0.04, bombeToit: 0.055, bombeAr: 0.045, mCapot: 3.4, mToit: 4.4, mMalle: 3.2,
    jeuArche: 0.048, elargAv: 0.028, elargAr: 0.032, evase: 0.016, pince: 0.008, cadre: 0.048, custode: 0.26, penteCustode: 0.78,
    optique: "rect", feu: "lame", calandre: "barres", jante: "multi", pneu: 0.235, echappement: "double",
  },
  taxi_diesel: {
    paf: 0.46, nez: 0.70, capot: 0.97, bombeCapot: 0.03, baie: 0.84, pb: 0.68, sommet: 0.36, finToit: -0.28, chuteToit: 0.06, lunette: 0.68, pied: 1.01, queue: 0.99,
    ceintAv: 0.94, ceintAr: 1.0, caractAv: 0.72, caractAr: 0.84, garde: 0.14, releveAv: 0.03, releveAr: 0.07,
    aAv: 0.48, nAv: 3.0, aAr: 0.40, nAr: 3.6, reculNez: 0.16, reculBas: 0.05, reculQueue: 0.06, reculJupe: 0.09,
    rentre: 0.075, rBas: 0.055, devers: 0.02, epaule: 0.05, tumble: 0.31, cintrePB: 0.17, cintreLun: 0.10,
    bombeAv: 0.04, bombeToit: 0.055, bombeAr: 0.045, mCapot: 3.4, mToit: 4.4, mMalle: 3.2,
    jeuArche: 0.048, elargAv: 0.028, elargAr: 0.032, evase: 0.016, pince: 0.008, cadre: 0.048, custode: 0.26, penteCustode: 0.78,
    optique: "rect", feu: "lame", calandre: "barres", jante: "multi", pneu: 0.235, echappement: "double",
  },
  quadri: {
    paf: 0.46, nez: 0.67, capot: 0.93, bombeCapot: 0.028, baie: 0.88, pb: 0.60, sommet: 0.34, finToit: -0.24, chuteToit: 0.055, lunette: 0.60, pied: 1.0, queue: 0.96,
    ceintAv: 0.92, ceintAr: 0.985, caractAv: 0.70, caractAr: 0.84, garde: 0.135, releveAv: 0.03, releveAr: 0.07,
    aAv: 0.42, nAv: 3.2, aAr: 0.34, nAr: 3.8, reculNez: 0.17, reculBas: 0.04, reculQueue: 0.05, reculJupe: 0.08,
    rentre: 0.08, rBas: 0.06, devers: 0.024, epaule: 0.05, tumble: 0.34, cintrePB: 0.16, cintreLun: 0.10,
    bombeAv: 0.035, bombeToit: 0.05, bombeAr: 0.05, mCapot: 2.8, mToit: 4.0, mMalle: 3.0,
    jeuArche: 0.048, elargAv: 0.035, elargAr: 0.068, evase: 0.03, pince: 0.022, cadre: 0.045, custode: 0.28, penteCustode: 0.8,
    optique: "felin", feu: "lame", calandre: "v", jante: "trous", pneu: 0.245, echappement: "quad",
  },
  electrique: {
    paf: 0.48, nez: 0.66, capot: 0.90, bombeCapot: 0.02, baie: 0.72, pb: 0.70, sommet: 0.36, finToit: -0.28, chuteToit: 0.055, lunette: 0.66, pied: 0.99, queue: 0.95,
    ceintAv: 0.89, ceintAr: 0.95, caractAv: 0.68, caractAr: 0.80, garde: 0.13, releveAv: 0.025, releveAr: 0.08,
    aAv: 0.44, nAv: 3.2, aAr: 0.34, nAr: 3.8, reculNez: 0.22, reculBas: 0.03, reculQueue: 0.06, reculJupe: 0.09,
    rentre: 0.075, rBas: 0.06, devers: 0.02, epaule: 0.045, tumble: 0.36, cintrePB: 0.22, cintreLun: 0.11,
    bombeAv: 0.03, bombeToit: 0.05, bombeAr: 0.04, mCapot: 2.6, mToit: 4.5, mMalle: 3.0,
    jeuArche: 0.045, elargAv: 0.03, elargAr: 0.04, evase: 0.018, pince: 0.01, cadre: 0.042, custode: 0.22, penteCustode: 0.85,
    optique: "lame", feu: "bandeau", calandre: "pleine", jante: "turbine", pneu: 0.235,
  },
  plaid: {
    corps: "tricorps", paf: 0.47, nez: 0.63, capot: 0.87, bombeCapot: 0.025, baie: 0.84, pb: 0.68, sommet: 0.34, finToit: -0.18, chuteToit: 0.05, lunette: 1.0, pied: 0.97, queue: 0.91,
    ceintAv: 0.88, ceintAr: 0.95, caractAv: 0.68, caractAr: 0.80, garde: 0.13, releveAv: 0.025, releveAr: 0.09,
    aAv: 0.44, nAv: 3.0, aAr: 0.32, nAr: 4.0, reculNez: 0.21, reculBas: 0.03, reculQueue: 0.04, reculJupe: 0.09,
    rentre: 0.078, rBas: 0.06, devers: 0.022, epaule: 0.048, tumble: 0.34, cintrePB: 0.26, cintreLun: 0.12,
    bombeAv: 0.03, bombeToit: 0.045, bombeAr: 0.04, mCapot: 2.4, mToit: 4.6, mMalle: 3.5,
    jeuArche: 0.044, elargAv: 0.045, elargAr: 0.065, evase: 0.025, pince: 0.018, cadre: 0.04, custode: 0.20, penteCustode: 0.9,
    optique: "lame", feu: "bandeau", calandre: "pleine", jante: "turbine", pneu: 0.265, becquet: true,
  },
  taxi_elec: {
    corps: "bicorps", portes: 4, paf: 0.48, nez: 0.70, capot: 0.98, bombeCapot: 0.03, baie: 0.72, pb: 0.72, sommet: 0.42, finToit: -0.04, chuteToit: 0.06, lunette: 0.44, pied: 1.03, queue: 1.0,
    ceintAv: 0.98, ceintAr: 1.04, caractAv: 0.74, caractAr: 0.86, garde: 0.15, releveAv: 0.03, releveAr: 0.08,
    aAv: 0.44, nAv: 3.2, aAr: 0.34, nAr: 3.8, reculNez: 0.21, reculBas: 0.03, reculQueue: 0.06, reculJupe: 0.09,
    rentre: 0.075, rBas: 0.06, devers: 0.02, epaule: 0.045, tumble: 0.32, cintrePB: 0.22, cintreLun: 0.08,
    bombeAv: 0.03, bombeToit: 0.055, bombeAr: 0.045, mCapot: 2.8, mToit: 4.6, mMalle: 3.2,
    jeuArche: 0.055, elargAv: 0.028, elargAr: 0.036, evase: 0.016, pince: 0.008, cadre: 0.045, custode: 0.24, penteCustode: 0.8,
    optique: "lame", feu: "bandeau", calandre: "pleine", jante: "turbine", pneu: 0.235,
  },
  fjord: {
    corps: "break", portes: 4, paf: 0.41, nez: 0.86, capot: 1.02, bombeCapot: 0.012, baie: 0.54, pb: 0.50, sommet: 0.30, finToit: 0.6, chuteToit: 0.035, lunette: 0.14, pied: 1.035, queue: 1.02,
    ceintAv: 1.0, ceintAr: 1.035, caractAv: 0.78, caractAr: 0.86, garde: 0.19, releveAv: 0.03, releveAr: 0.05,
    aAv: 0.10, nAv: 5.5, aAr: 0.10, nAr: 6, reculNez: 0.02, reculBas: 0.03, reculQueue: 0.0, reculJupe: 0.03,
    rentre: 0.03, rBas: 0.04, devers: 0.015, epaule: 0.035, tumble: 0.13, cintrePB: 0.06, cintreLun: 0.03,
    bombeAv: 0.03, bombeToit: 0.035, bombeAr: 0.025, mCapot: 5.5, mToit: 6, mMalle: 6,
    jeuArche: 0.075, elargAv: 0.02, elargAr: 0.025, evase: 0.012, pince: 0, cadre: 0.045, custode: 0.04, penteCustode: 0.15, troisGlaces: true,
    optique: "carre", feu: "vertical", calandre: "barres", jante: "tole", pneu: 0.185, echappement: "simple",
  },
  avant_rs: {
    corps: "break", portes: 4, paf: 0.47, nez: 0.72, capot: 0.96, bombeCapot: 0.03, baie: 0.86, pb: 0.66, sommet: 0.36, finToit: 0.55, chuteToit: 0.09, lunette: 0.34, pied: 1.0, queue: 0.98,
    ceintAv: 0.94, ceintAr: 0.99, caractAv: 0.72, caractAr: 0.82, garde: 0.13, releveAv: 0.03, releveAr: 0.08,
    aAv: 0.46, nAv: 3.0, aAr: 0.36, nAr: 3.6, reculNez: 0.14, reculBas: 0.04, reculQueue: 0.03, reculJupe: 0.07,
    rentre: 0.075, rBas: 0.055, devers: 0.02, epaule: 0.048, tumble: 0.30, cintrePB: 0.18, cintreLun: 0.07,
    bombeAv: 0.035, bombeToit: 0.055, bombeAr: 0.045, mCapot: 3.4, mToit: 4.8, mMalle: 3.6,
    jeuArche: 0.048, elargAv: 0.06, elargAr: 0.07, evase: 0.03, pince: 0.014, cadre: 0.045, custode: 0.05, penteCustode: 0.45, troisGlaces: true,
    optique: "lame", feu: "bandeau", calandre: "nid", jante: "etoile", pneu: 0.275, echappement: "ovale", becquet: true,
  },
  tribu: {
    corps: "break", portes: 4, paf: 0.53, nez: 0.82, capot: 1.08, bombeCapot: 0.05, baie: 0.10, pb: 0.82, sommet: 0.72, finToit: 0.6, chuteToit: 0.07, lunette: 0.20, pied: 1.14, queue: 1.10,
    ceintAv: 1.03, ceintAr: 1.10, caractAv: 0.84, caractAr: 0.94, garde: 0.17, releveAv: 0.04, releveAr: 0.09,
    aAv: 0.38, nAv: 3.2, aAr: 0.26, nAr: 4.6, reculNez: 0.22, reculBas: 0.05, reculQueue: 0.02, reculJupe: 0.05,
    rentre: 0.05, rBas: 0.06, devers: 0.016, epaule: 0.035, tumble: 0.22, cintrePB: 0.28, cintreLun: 0.06,
    bombeAv: 0.045, bombeToit: 0.05, bombeAr: 0.04, mCapot: 3.4, mToit: 5.2, mMalle: 4.0,
    jeuArche: 0.06, elargAv: 0.022, elargAr: 0.022, evase: 0.012, pince: 0, cadre: 0.05, custode: 0.04, penteCustode: 0.22, troisGlaces: true,
    optique: "lame", feu: "vertical", calandre: "barres", jante: "multi", pneu: 0.205, becquet: true,
  },
  massif: {
    corps: "break", portes: 4, paf: 0.50, nez: 0.92, capot: 1.15, bombeCapot: 0.035, baie: 0.22, pb: 0.74, sommet: 0.64, finToit: 0.55, chuteToit: 0.08, lunette: 0.30, pied: 1.16, queue: 1.14,
    ceintAv: 1.07, ceintAr: 1.15, caractAv: 0.86, caractAr: 0.96, garde: 0.245, releveAv: 0.06, releveAr: 0.11,
    aAv: 0.38, nAv: 3.4, aAr: 0.28, nAr: 4.6, reculNez: 0.12, reculBas: 0.06, reculQueue: 0.02, reculJupe: 0.06,
    rentre: 0.05, rBas: 0.06, devers: 0.016, epaule: 0.04, tumble: 0.25, cintrePB: 0.24, cintreLun: 0.08,
    bombeAv: 0.04, bombeToit: 0.055, bombeAr: 0.04, mCapot: 3.6, mToit: 5.0, mMalle: 4.2,
    jeuArche: 0.07, elargAv: 0.035, elargAr: 0.04, evase: 0.022, pince: 0.008, cadre: 0.05, custode: 0.06, penteCustode: 0.22, troisGlaces: true,
    optique: "lame", feu: "lame", calandre: "barres", jante: "cinqDouble", pneu: 0.235, baroud: true, echappement: "double", becquet: true,
  },
  urus: {
    corps: "break", portes: 4, paf: 0.46, nez: 0.88, capot: 1.12, bombeCapot: 0.035, baie: 0.30, pb: 0.76, sommet: 0.50, finToit: 0.15, chuteToit: 0.16, lunette: 0.60, pied: 1.06, queue: 1.08,
    ceintAv: 1.07, ceintAr: 1.15, caractAv: 0.88, caractAr: 1.0, garde: 0.20, releveAv: 0.05, releveAr: 0.12,
    aAv: 0.42, nAv: 3.8, aAr: 0.32, nAr: 4.2, reculNez: 0.15, reculBas: 0.05, reculQueue: 0.03, reculJupe: 0.07,
    rentre: 0.05, rBas: 0.06, devers: 0.018, epaule: 0.045, tumble: 0.33, cintrePB: 0.26, cintreLun: 0.12,
    bombeAv: 0.04, bombeToit: 0.05, bombeAr: 0.05, mCapot: 2.8, mToit: 4.0, mMalle: 3.6,
    jeuArche: 0.06, elargAv: 0.05, elargAr: 0.065, evase: 0.03, pince: 0.02, cadre: 0.045, custode: 0.20, penteCustode: 0.85, troisGlaces: false,
    optique: "y_led", feu: "y_led", calandre: "nid", jante: "etoile", pneu: 0.295, baroud: true, echappement: "quad", becquet: true,
  },
  mulet: {
    corps: "break", portes: 2, paf: 0.44, nez: 1.04, capot: 1.22, bombeCapot: 0.012, baie: 0.50, pb: 0.44, sommet: 0.42, finToit: 0.6, chuteToit: 0.025, lunette: 0.09, pied: 1.18, queue: 1.17,
    ceintAv: 1.15, ceintAr: 1.18, caractAv: 0.93, caractAr: 0.97, garde: 0.27, releveAv: 0.10, releveAr: 0.12,
    aAv: 0.12, nAv: 5.5, aAr: 0.10, nAr: 6, reculNez: 0.02, reculBas: 0.04, reculQueue: 0.0, reculJupe: 0.03,
    rentre: 0.03, rBas: 0.04, devers: 0.012, epaule: 0.02, tumble: 0.10, cintrePB: 0.03, cintreLun: 0.02,
    bombeAv: 0.035, bombeToit: 0.035, bombeAr: 0.025, mCapot: 5.5, mToit: 6, mMalle: 6,
    jeuArche: 0.09, elargAv: 0.055, elargAr: 0.06, evase: 0.035, pince: 0, cadre: 0.045, custode: 0.04, penteCustode: 0.10, troisGlaces: true,
    optique: "rond", feu: "vertical", calandre: "barres", jante: "cinq", pneu: 0.195, baroud: true, roueSecours: true,
  },
  colosse: {
    corps: "pickup", portes: 4, paf: 0.43, nez: 1.10, capot: 1.32, bombeCapot: 0.025, baie: 0.80, pb: 0.64, sommet: 0.48, finToit: -0.57, chuteToit: 0.035, lunette: 0.10, pied: 1.30, queue: 1.28,
    ceintAv: 1.26, ceintAr: 1.32, caractAv: 1.02, caractAr: 1.08, garde: 0.36, releveAv: 0.08, releveAr: 0.10,
    aAv: 0.28, nAv: 4.6, aAr: 0.14, nAr: 6, reculNez: 0.04, reculBas: 0.08, reculQueue: 0.0, reculJupe: 0.02,
    rentre: 0.04, rBas: 0.055, devers: 0.016, epaule: 0.03, tumble: 0.16, cintrePB: 0.20, cintreLun: 0.04,
    bombeAv: 0.035, bombeToit: 0.045, bombeAr: 0.0, mCapot: 4.6, mToit: 5.5, mMalle: 6,
    jeuArche: 0.15, elargAv: 0.085, elargAr: 0.085, evase: 0.035, pince: 0, cadre: 0.05, custode: 0.04, penteCustode: 0.15, troisGlaces: true,
    optique: "c_clamp", feu: "vertical", calandre: "large", jante: "six", pneu: 0.315, baroud: true, echappement: "double",
  },
  baroudeur: {
    corps: "pickup", portes: 4, paf: 0.44, nez: 1.04, capot: 1.24, bombeCapot: 0.025, baie: 0.36, pb: 0.54, sommet: 0.44, finToit: -0.58, chuteToit: 0.04, lunette: 0.10, pied: 1.24, queue: 1.22,
    ceintAv: 1.17, ceintAr: 1.22, caractAv: 0.94, caractAr: 1.0, garde: 0.33, releveAv: 0.08, releveAr: 0.10,
    aAv: 0.32, nAv: 4.4, aAr: 0.16, nAr: 6, reculNez: 0.05, reculBas: 0.08, reculQueue: 0.0, reculJupe: 0.02,
    rentre: 0.04, rBas: 0.055, devers: 0.016, epaule: 0.03, tumble: 0.18, cintrePB: 0.18, cintreLun: 0.04,
    bombeAv: 0.035, bombeToit: 0.045, bombeAr: 0.0, mCapot: 4.2, mToit: 5.0, mMalle: 6,
    jeuArche: 0.13, elargAv: 0.075, elargAr: 0.075, evase: 0.03, pince: 0, cadre: 0.05, custode: 0.04, penteCustode: 0.15, troisGlaces: true,
    optique: "c_clamp", feu: "vertical", calandre: "large", jante: "six", pneu: 0.285, baroud: true, echappement: "double",
  },
  facteur: {
    corps: "fourgon", portes: 2, paf: 0.51, nez: 0.88, capot: 1.06, bombeCapot: 0.05, baie: 0.08, pb: 0.58, sommet: 0.55, finToit: 0.78, chuteToit: 0.05, lunette: 0.22, pied: 1.14, queue: 1.10,
    ceintAv: 1.03, ceintAr: 1.08, caractAv: 0.82, caractAr: 0.90, garde: 0.19, releveAv: 0.04, releveAr: 0.07,
    aAv: 0.34, nAv: 3.4, aAr: 0.18, nAr: 5, reculNez: 0.14, reculBas: 0.05, reculQueue: 0.0, reculJupe: 0.02,
    rentre: 0.035, rBas: 0.05, devers: 0.016, epaule: 0.025, tumble: 0.15, cintrePB: 0.24, cintreLun: 0.04,
    bombeAv: 0.045, bombeToit: 0.055, bombeAr: 0.035, mCapot: 3.4, mToit: 5.5, mMalle: 5,
    jeuArche: 0.065, elargAv: 0.025, elargAr: 0.025, evase: 0.014, pince: 0, cadre: 0.05, custode: 0.14, penteCustode: 0.12, troisGlaces: true,
    optique: "lame", feu: "vertical", calandre: "barres", jante: "tole", pneu: 0.205, echappement: "simple",
  },
  atelier: {
    corps: "fourgon", portes: 2, paf: 0.46, nez: 1.0, capot: 1.30, bombeCapot: 0.05, baie: 0.12, pb: 0.44, sommet: 0.62, finToit: 0.88, chuteToit: 0.045, lunette: 0.04, pied: 1.28, queue: 1.24,
    ceintAv: 1.22, ceintAr: 1.26, caractAv: 0.90, caractAr: 0.95, garde: 0.21, releveAv: 0.05, releveAr: 0.06,
    aAv: 0.34, nAv: 3.6, aAr: 0.14, nAr: 6, reculNez: 0.12, reculBas: 0.06, reculQueue: 0.0, reculJupe: 0.02,
    rentre: 0.03, rBas: 0.05, devers: 0.012, epaule: 0.02, tumble: 0.07, cintrePB: 0.20, cintreLun: 0.02,
    bombeAv: 0.045, bombeToit: 0.05, bombeAr: 0.025, mCapot: 4.0, mToit: 6.5, mMalle: 6,
    jeuArche: 0.07, elargAv: 0.02, elargAr: 0.02, evase: 0.012, pince: 0, cadre: 0.05, custode: 0.02, penteCustode: 0.05, troisGlaces: false,
    optique: "rect", feu: "vertical", calandre: "large", jante: "tole", pneu: 0.225, echappement: "simple",
  },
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
  const serre = t.jeuArche < 0.05 || ["supercar", "corsaire", "tempete", "absolue", "nevada", "endurance"].includes(m.id);
  const mini = 2 * m.r + (serre ? t.jeuArche + 0.045 : 0.14);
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
  // 206 S16 : capot court et bas, bombé modéré et régulièrement tombant vers le nez (pas de bosse centrale).
  const capot: [number, number, number?][] = m.signature === "s16" || m.id === "s16"
    ? [[c.zAv, t.nez], [zCap, t.nez + (t.capot - t.nez) * 0.54 + t.bombeCapot, (c.zBaie - c.zAv) * 0.5], [c.zBaie, t.capot, 0.06]]
    : [[c.zAv, t.nez], [zCap, t.nez + (t.capot - t.nez) * 0.62 + t.bombeCapot, (c.zBaie - c.zAv) * 0.45], [c.zBaie, t.capot, 0.05]];
  const toit = decouvert
    ? ligne([...capot, [c.zHaut, hPB, 0.015], [c.zHaut + 0.03, hPB, 0.01], [c.zHaut + 0.06, t.ceintAv + 0.01, 0.01], [c.zFin, t.pied + 0.01, 0.2], [c.zPied, t.pied, 0.2], [c.zAr, t.queue]])
    : m.id === "endurance"
      // Fastback 911 : arche de pavillon régulière qui descend sans cassure jusqu'au capot moteur.
      ? ligne([...capot, [c.zHaut, hPB, 0.2], [c.zSommet, m.h, 0.38], [c.zSommet + (c.zFin - c.zSommet) * 0.5, m.h - t.chuteToit * 0.38, 0.35], [c.zFin, m.h - t.chuteToit, 0.22], [c.zPied, t.pied, 0.08], [c.zAr, t.queue]])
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
