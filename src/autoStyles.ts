// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Lignes de style par carrosserie : chaque silhouette est un jeu de cotes, décliné par modèle. */
import { ligne, lisse, type Plan } from "./autoCoque.ts";
import { gabarier } from "./autoGabarits.ts";
import { portraitDe } from "./autoPortraits.ts";

export type Corps = "bicorps" | "tricorps" | "break" | "pickup" | "cabriolet" | "fourgon" | "barquette";
export type Optique = "lame" | "rect" | "rond" | "felin" | "amande" | "double" | "escamotable" | "carre" | "tribar" | "quad_rond" | "oval911" | "y_led" | "quad_led" | "c_clamp" | "ange" | "c8";
export type FeuAr = "rect" | "bandeau" | "rond" | "triangle" | "vertical" | "ovale" | "lame" | "tribar" | "racetrack" | "quad_rond" | "y_led" | "c8";
export type Calandre = "fine" | "large" | "nid" | "barres" | "ovale" | "pleine" | "double" | "basse" | "v" | "fer";
export type Jante = "cinq" | "cinqDouble" | "multi" | "turbine" | "tole" | "trous" | "hublots" | "six" | "etoile" | "pleine" | "evasee" | "croisillon" | "ramure" | "fourche" | "tirets" | "sept" | "eclats" | "vedette" | "muscle60" | "boulonnee" | "rayons" | "bicolore" | "vrille" | "crampons" | "octave" | "galbee" | "helice" | "lucarnes";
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
/** Style de base par carrosserie (la silhouette vient du gabarit). */
const CORPS: Record<string, Part> = {
  citadine: { optique: "rect", feu: "vertical", calandre: "fine", jante: "cinq", pneu: 0.195, echappement: "simple", becquet: false },
  compacte: { optique: "lame", feu: "rect", calandre: "fine" },
  berline: { optique: "double", feu: "lame", calandre: "double", jante: "multi" },
  coupe: { optique: "lame", feu: "bandeau", calandre: "basse", jante: "cinqDouble", pneu: 0.235, echappement: "double" },
  muscle: { optique: "carre", feu: "bandeau", calandre: "large", jante: "cinq", pneu: 0.255, echappement: "double" },
  rallye: { optique: "felin", feu: "rect", calandre: "nid", jante: "multi", pneu: 0.235, echappement: "double" },
  gt3rs: { optique: "rond", feu: "bandeau", calandre: "basse", jante: "multi", pneu: 0.285, echappement: "central" },
  supercar: { optique: "lame", feu: "lame", calandre: "basse", jante: "cinqDouble", pneu: 0.295, echappement: "double" },
  break: { optique: "double", feu: "lame", calandre: "double", jante: "multi" },
  suv: { optique: "lame", feu: "lame", calandre: "large", jante: "cinqDouble", baroud: true, pneu: 0.245 },
  monospace: { optique: "amande", feu: "vertical", calandre: "fine", jante: "multi" },
  cabriolet: { optique: "amande", feu: "ovale", calandre: "ovale", jante: "multi", pneu: 0.215 },
  pickup: { optique: "carre", feu: "vertical", calandre: "large", jante: "six", baroud: true, pneu: 0.285 },
  fourgon: { optique: "amande", feu: "vertical", calandre: "basse", jante: "tole", pneu: 0.215 },
  classique: { optique: "rond", feu: "rond", calandre: "barres", jante: "tole", pneu: 0.175 },
  "4x4": { optique: "rond", feu: "vertical", calandre: "barres", jante: "six", baroud: true, pneu: 0.275, roueSecours: true },
};

/** Style par modèle : optiques, feux, calandre, jantes. Les proportions viennent du gabarit (autoGabarits.ts). */
const MODELES: Record<string, Part> = {
  coupe: { optique: "lame", feu: "lame", calandre: "basse", jante: "multi", pneu: 0.235, echappement: "double", becquet: false },
  gti7: { optique: "lame", feu: "rect", calandre: "nid", jante: "evasee", pneu: 0.225, becquet: true, echappement: "double" },
  tarn7: { optique: "lame", feu: "rect", calandre: "barres", jante: "cinq", pneu: 0.195 },
  tarn7sw: { optique: "lame", feu: "rect", calandre: "barres", jante: "cinq", pneu: 0.195 },
  tarn7x: { optique: "lame", feu: "rect", calandre: "nid", jante: "cinqDouble", pneu: 0.225, becquet: true, echappement: "double" },
  tarn7xsw: { optique: "lame", feu: "rect", calandre: "nid", jante: "cinqDouble", pneu: 0.225, becquet: true, echappement: "double" },
  s16: { pneu: 0.205, optique: "felin", feu: "triangle", calandre: "fine", jante: "galbee", becquet: false, echappement: "simple" },
  // Famille de la 2.0 16S : roues en tôle à l'entrée de gamme, alliage au-dessus, 17 pouces sur la 177 ch.
  griffe2: { pneu: 0.175, optique: "felin", feu: "triangle", calandre: "fine", jante: "tole", becquet: false, echappement: "simple" },
  griffe2t: { pneu: 0.175, optique: "felin", feu: "triangle", calandre: "fine", jante: "tole", becquet: false, echappement: "simple" },
  griffe2sw: { pneu: 0.175, optique: "felin", feu: "triangle", calandre: "fine", jante: "tole", becquet: false, echappement: "simple" },
  griffe2cc: { pneu: 0.185, optique: "felin", feu: "triangle", calandre: "fine", jante: "cinq", becquet: false, echappement: "simple" },
  griffe2rc: { pneu: 0.205, optique: "felin", feu: "triangle", calandre: "fine", jante: "cinqDouble", becquet: false, echappement: "double" },
  griffe2_14v: { jante: "cinq", pneu: 0.185 }, griffe2_16: { jante: "cinq", pneu: 0.185 }, griffe2_16a: { jante: "cinq", pneu: 0.185 }, griffe2_16d: { jante: "cinq", pneu: 0.185 },
  griffe2_sw16: { jante: "cinq", pneu: 0.185 }, griffe2_cc20: { jante: "multi" },
  swift: { optique: "felin", feu: "lame", calandre: "nid", jante: "multi", pneu: 0.195, montantNoir: true, becquet: true, echappement: "double" },
  mx: { optique: "escamotable", feu: "ovale", calandre: "ovale", jante: "multi", pneu: 0.195, echappement: "simple" },
  brise: { optique: "lame", feu: "rond", calandre: "ovale", jante: "octave", pneu: 0.205, echappement: "double", becquet: false },
  brise_rf: { optique: "lame", feu: "rond", calandre: "ovale", jante: "octave", pneu: 0.205, echappement: "double", becquet: false },
  sorano2000: { optique: "amande", feu: "rond", calandre: "basse", jante: "cinq", pneu: 0.215, echappement: "double", becquet: false },
  riviera: { optique: "lame", feu: "lame", calandre: "large", jante: "multi", pneu: 0.255, echappement: "quad" },
  criquet: { optique: "escamotable", feu: "rond", calandre: "ovale", jante: "multi", pneu: 0.19, echappement: "lateral" },
  citadine: { optique: "rect", feu: "vertical", calandre: "fine", jante: "fourche", pneu: 0.195, echappement: "simple", becquet: false },
  puce: { optique: "rond", feu: "vertical", calandre: "fine", jante: "tole", pneu: 0.155, echappement: "simple", becquet: false },
  colibri: { optique: "rond", feu: "vertical", calandre: "basse", jante: "multi", pneu: 0.205, echappement: "double", becquet: false },
  libellule: { optique: "carre", feu: "vertical", calandre: "pleine", jante: "tirets", pneu: 0.205, echappement: "simple", becquet: false },
  mirabelle: { optique: "felin", feu: "triangle", calandre: "fine", jante: "cinqDouble", pneu: 0.195, echappement: "simple" },
  pastille: { optique: "rond", feu: "rond", calandre: "fine", jante: "cinq", pneu: 0.205, echappement: "simple", montantNoir: true },
  codru: { optique: "lame", feu: "vertical", calandre: "barres", jante: "turbine", pneu: 0.185, echappement: "simple" },
  estuaire: { optique: "lame", feu: "triangle", calandre: "fine", jante: "cinqDouble", pneu: 0.205, echappement: "simple" },
  estu2: { optique: "lame", feu: "triangle", calandre: "fine", jante: "cinqDouble", pneu: 0.205, echappement: "simple" },
  estu2sw: { optique: "lame", feu: "triangle", calandre: "fine", jante: "multi", pneu: 0.225, echappement: "simple" },
  estu2_12: { jante: "cinq" }, estu2_12a: { jante: "multi", pneu: 0.225 }, estu2_15d: { jante: "turbine", pneu: 0.225 }, estu2_thp: { jante: "etoile", pneu: 0.225 }, estu2_gtd: { jante: "etoile", pneu: 0.225 },
  estu2_s250: { jante: "cinqDouble", pneu: 0.225 }, estu2_s270: { jante: "bicolore", pneu: 0.235 }, estu2_s263: { jante: "bicolore", pneu: 0.235 },
  estu3: { optique: "lame", feu: "triangle", calandre: "nid", jante: "turbine", pneu: 0.225, echappement: "simple", montantNoir: true },
  estu3sw: { optique: "lame", feu: "triangle", calandre: "nid", jante: "multi", pneu: 0.225, echappement: "simple", montantNoir: true },
  estu3_15d: { jante: "cinqDouble" }, estu3_hr180: { jante: "bicolore" }, estu3_hr225: { jante: "helice" }, estu3_elec: { jante: "eclats" },
  arceau: { optique: "felin", feu: "triangle", calandre: "nid", jante: "fourche", pneu: 0.235, echappement: "double", becquet: false },
  arceau_200: { jante: "cinqDouble" },
  belvedere: { optique: "felin", feu: "triangle", calandre: "nid", jante: "cinqDouble", pneu: 0.215, echappement: "simple", baroud: true, montantNoir: true },
  versant: { optique: "felin", feu: "bandeau", calandre: "nid", jante: "bicolore", pneu: 0.225, echappement: "double", baroud: true, montantNoir: true },
  versant7: { optique: "felin", feu: "bandeau", calandre: "nid", jante: "bicolore", pneu: 0.225, echappement: "double", baroud: true, montantNoir: true },
  plai: { optique: "rect", feu: "rect", calandre: "barres", jante: "cinqDouble", pneu: 0.215, echappement: "simple", baroud: true },
  biglia: { optique: "rond", feu: "vertical", calandre: "ovale", jante: "hublots", pneu: 0.175, echappement: "simple", becquet: false },
  rainette: { optique: "rond", feu: "rect", calandre: "pleine", jante: "tole", pneu: 0.145, echappement: "simple", becquet: false },
  noisette: { optique: "amande", feu: "vertical", calandre: "basse", jante: "tole", pneu: 0.155, echappement: "simple", becquet: false },
  luciole: { optique: "felin", feu: "triangle", calandre: "fine", jante: "cinqDouble", pneu: 0.205, echappement: "simple", becquet: true },
  zephyr_r: { optique: "lame", feu: "lame", calandre: "nid", jante: "etoile", pneu: 0.245, echappement: "triple", becquet: false },
  altair: { optique: "lame", feu: "lame", calandre: "nid", jante: "cinqDouble", pneu: 0.235, becquet: false, echappement: "ovale" },
  gti: { optique: "lame", feu: "rect", calandre: "nid", jante: "croisillon", pneu: 0.235, becquet: true, echappement: "quad" },
  chamois: { optique: "rond", feu: "vertical", calandre: "barres", jante: "tole", pneu: 0.16, echappement: "simple", montantNoir: false },
  berlinette: { optique: "quad_rond", feu: "rect", calandre: "basse", jante: "six", pneu: 0.175, echappement: "simple", becquet: false },
  berlinette250: { optique: "quad_rond", feu: "lame", calandre: "basse", jante: "fourche", pneu: 0.220, echappement: "central", becquet: false },
  berl2: { optique: "quad_rond", feu: "lame", calandre: "basse", jante: "fourche", pneu: 0.220, echappement: "central", becquet: false },
  berl2_252l: { jante: "cinqDouble" }, berl2_252v: { jante: "multi" }, berl2_292: { jante: "ramure", pneu: 0.235 }, berl2_292v: { jante: "turbine" }, berl2_300v: { jante: "multi" }, berl2_300: { jante: "ramure", pneu: 0.235 }, berl2_300a: { jante: "ramure", pneu: 0.235 }, berl2_300s: { jante: "ramure", pneu: 0.235 }, berl2_300p: { jante: "lucarnes", pneu: 0.235 }, berl2_300c: { jante: "ramure", pneu: 0.235 }, berl2_300e: { jante: "lucarnes", pneu: 0.235 }, berl2_345: { jante: "cinqDouble", pneu: 0.235 }, berl2_270k: { jante: "sept", pneu: 0.235 }, berl2_350k: { jante: "sept", pneu: 0.235 },
  fleuret430: { optique: "felin", feu: "rond", calandre: "basse", jante: "cinqDouble", pneu: 0.265, echappement: "central", becquet: false },
  sylphe: { optique: "rond", feu: "quad_rond", calandre: "ovale", jante: "cinq", pneu: 0.200, echappement: "double", becquet: false },
  alcyon: { optique: "lame", feu: "lame", calandre: "basse", jante: "etoile", pneu: 0.285, echappement: "double", becquet: false },
  embrun: { optique: "lame", feu: "lame", calandre: "pleine", jante: "turbine", pneu: 0.235, echappement: "simple", becquet: false, baroud: true },
  dorade: { optique: "felin", feu: "vertical", calandre: "pleine", jante: "tirets", pneu: 0.185, echappement: "simple", becquet: false },
  otarie: { optique: "lame", feu: "bandeau", calandre: "pleine", jante: "turbine", pneu: 0.235, echappement: "simple", becquet: false },
  comete: { optique: "lame", feu: "bandeau", calandre: "pleine", jante: "eclats", pneu: 0.215, echappement: "simple", becquet: false },
  iris: { optique: "carre", feu: "rect", calandre: "pleine", jante: "octave", pneu: 0.235, echappement: "simple", becquet: false },
  esker: { optique: "carre", feu: "vertical", calandre: "pleine", jante: "boulonnee", pneu: 0.215, echappement: "simple", becquet: false, baroud: true },
  braise: { optique: "carre", feu: "vertical", calandre: "pleine", jante: "eclats", pneu: 0.225, echappement: "simple", becquet: true },
  clairiere: { optique: "lame", feu: "bandeau", calandre: "pleine", jante: "eclats", pneu: 0.235, echappement: "simple", becquet: true },
  grelot: { optique: "rond", feu: "rond", calandre: "pleine", jante: "turbine", pneu: 0.195, echappement: "simple", becquet: false },
  genette: { optique: "rect", feu: "vertical", calandre: "pleine", jante: "cinqDouble", pneu: 0.205, echappement: "simple", becquet: true },
  lucane: { optique: "felin", feu: "bandeau", calandre: "nid", jante: "etoile", pneu: 0.205, echappement: "simple", becquet: true },
  mugur: { optique: "lame", feu: "vertical", calandre: "pleine", jante: "tole", pneu: 0.165, echappement: "simple", becquet: false, baroud: true },
  tison: { optique: "carre", feu: "vertical", calandre: "pleine", jante: "cinqDouble", pneu: 0.195, echappement: "simple", becquet: true },
  bronco68: { optique: "rond", feu: "tribar", calandre: "large", jante: "muscle60", pneu: 0.225, echappement: "double", becquet: false },
  griffe19: { optique: "rect", feu: "rect", calandre: "barres", jante: "hublots", pneu: 0.185, echappement: "double", becquet: true },
  tarn1800: { optique: "rond", feu: "rect", calandre: "barres", jante: "multi", pneu: 0.185, echappement: "simple", becquet: false },
  tarn16s: { optique: "quad_rond", feu: "rect", calandre: "barres", jante: "croisillon", pneu: 0.185, echappement: "double", becquet: true },
  tarn28: { optique: "amande", feu: "rect", calandre: "barres", jante: "croisillon", pneu: 0.205, echappement: "double", becquet: true },
  tarn32: { optique: "double", feu: "rect", calandre: "barres", jante: "multi", pneu: 0.225, echappement: "double", becquet: true },
  grenadine16: { optique: "rect", feu: "rect", calandre: "fine", jante: "multi", pneu: 0.185, echappement: "simple", becquet: true },
  isar23: { optique: "double", feu: "rect", calandre: "double", jante: "croisillon", pneu: 0.225, echappement: "double" },
  isar321: { optique: "rect", feu: "rect", calandre: "double", jante: "cinqDouble", pneu: 0.235, echappement: "double" },
  isar343: { optique: "ange", feu: "lame", calandre: "double", jante: "ramure", pneu: 0.245, echappement: "quad" },
  kaminari: { optique: "felin", feu: "quad_rond", calandre: "basse", jante: "cinq", pneu: 0.245, echappement: "simple" },
  godai34: { optique: "lame", feu: "quad_rond", calandre: "large", jante: "six", pneu: 0.245, echappement: "simple" },
  saetta: { optique: "rond", feu: "rect", calandre: "nid", jante: "cinq", pneu: 0.205, echappement: "simple" },
  shizuku: { optique: "felin", feu: "bandeau", calandre: "basse", jante: "eclats", pneu: 0.195, echappement: "simple", becquet: true, baroud: false },
  shizuku_r: { optique: "felin", feu: "bandeau", calandre: "basse", jante: "eclats", pneu: 0.195, echappement: "simple", becquet: true, baroud: false },
  shizuku2: { optique: "felin", feu: "vertical", calandre: "basse", jante: "sept", pneu: 0.185, echappement: "simple", becquet: true, baroud: false },
  shizuku3: { optique: "felin", feu: "vertical", calandre: "basse", jante: "cinq", pneu: 0.195, echappement: "simple", becquet: true, baroud: false },
  farallon: { optique: "lame", feu: "bandeau", calandre: "nid", jante: "cinqDouble", pneu: 0.245, echappement: "simple", becquet: true, montantNoir: true },
  farallonhr: { optique: "lame", feu: "bandeau", calandre: "nid", jante: "croisillon", pneu: 0.245, echappement: "double", becquet: true, montantNoir: true },
  farallonx: { optique: "lame", feu: "bandeau", calandre: "nid", jante: "helice", pneu: 0.245, echappement: "quad", becquet: true, montantNoir: true },
  farallonc: { optique: "lame", feu: "bandeau", calandre: "nid", jante: "helice", pneu: 0.255, echappement: "quad", becquet: true, montantNoir: true },
  yamaneko: { optique: "felin", feu: "triangle", calandre: "nid", jante: "cinqDouble", pneu: 0.225, echappement: "simple", becquet: true, baroud: true, montantNoir: true },
  kotori: { optique: "felin", feu: "triangle", calandre: "basse", jante: "bicolore", pneu: 0.215, echappement: "simple", becquet: true },
  minato: { optique: "lame", feu: "lame", calandre: "basse", jante: "multi", pneu: 0.205, echappement: "simple", becquet: true },
  hayama: { optique: "lame", feu: "lame", calandre: "large", jante: "cinqDouble", pneu: 0.225, echappement: "simple", becquet: true, baroud: true },
  kazoku: { optique: "felin", feu: "vertical", calandre: "fine", jante: "turbine", pneu: 0.205, echappement: "simple", becquet: true },
  raiden: { optique: "escamotable", feu: "bandeau", calandre: "basse", jante: "cinq", pneu: 0.225, echappement: "double" },
  hachi: { optique: "escamotable", feu: "rect", calandre: "fine", jante: "six", pneu: 0.185, panda: false, echappement: "simple", becquet: false },
  groupeb: { optique: "carre", feu: "rect", calandre: "barres", jante: "multi", pneu: 0.245, echappement: "simple", becquet: false },
  rallye: { pneu: 0.25, priseCapot: true, optique: "felin", feu: "rect", calandre: "nid", jante: "multi", echappement: "quad" },
  onyx: { pneu: 0.24, optique: "felin", feu: "lame", calandre: "basse", jante: "multi", becquet: true, echappement: "double" },
  kitsune_370: { optique: "felin", feu: "triangle", calandre: "large", jante: "cinq", pneu: 0.265, echappement: "double" },
  kitsune_240: { optique: "rond", feu: "rect", calandre: "fine", jante: "multi", pneu: 0.195, echappement: "simple" },
  kitsune: { montantNoir: true, optique: "amande", feu: "rect", calandre: "large", jante: "cinqDouble", pneu: 0.255, echappement: "double" },
  m4: { optique: "ange", feu: "lame", calandre: "double", jante: "croisillon", pneu: 0.275, echappement: "quad" },
  godai: { pneu: 0.285, montantNoir: true, optique: "felin", feu: "quad_rond", calandre: "large", jante: "multi", echappement: "quad" },
  gransport: { pneu: 0.285, optique: "felin", feu: "quad_rond", calandre: "basse", jante: "vedette", echappement: "quad" },
  sterling: { pneu: 0.285, optique: "lame", feu: "bandeau", calandre: "ovale", jante: "multi", echappement: "quad" },
  bramwell_s: { pneu: 0.305, optique: "lame", feu: "bandeau", calandre: "large", jante: "fourche", echappement: "quad", becquet: true },
  belgrave: { pneu: 0.305, optique: "lame", feu: "lame", calandre: "large", jante: "etoile", echappement: "double", becquet: false },
  tirreno_s: { pneu: 0.265, optique: "felin", feu: "triangle", calandre: "ovale", jante: "fourche", echappement: "double", becquet: false },
  muscle_v8: { pneu: 0.275, jante: "croisillon", echappement: "quad", calandre: "nid", feu: "tribar", optique: "tribar", priseCapot: false, becquet: true },
  vipere: { pneu: 0.305, priseCapot: true, optique: "quad_rond", feu: "racetrack", calandre: "large", jante: "cinqDouble", echappement: "quad" },
  stingray: { pneu: 0.295, optique: "c8", feu: "c8", calandre: "basse", jante: "vedette", echappement: "central", becquet: true },
  gt3rs: { pneu: 0.305, optique: "oval911", feu: "bandeau", calandre: "basse", jante: "croisillon", echappement: "central" },
  endurance: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "turbine", pneu: 0.30, echappement: "quad" },
  heritage: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "cinq", pneu: 0.265, echappement: "double" },
  supercar: { optique: "y_led", feu: "y_led", calandre: "basse", jante: "croisillon", pneu: 0.295, echappement: "double" },
  sirio_v6: { optique: "lame", feu: "lame", calandre: "basse", jante: "fourche", pneu: 0.275, echappement: "double", becquet: false },
  corsaire: { optique: "felin", feu: "quad_rond", calandre: "basse", jante: "vedette", pneu: 0.295, echappement: "double" },
  maelstrom: { optique: "escamotable", feu: "rect", calandre: "ovale", jante: "lucarnes", pneu: 0.30, echappement: "double", becquet: false },
  quaranta: { optique: "escamotable", feu: "quad_rond", calandre: "basse", jante: "boulonnee", pneu: 0.305, echappement: "central" },
  quaranta_lm: { optique: "lame", feu: "quad_rond", calandre: "basse", jante: "boulonnee", pneu: 0.345, echappement: "central", becquet: false },
  belcanto: { optique: "escamotable", feu: "quad_rond", calandre: "basse", jante: "cinq", pneu: 0.255, echappement: "quad" },
  selkie_r: { pneu: 0.275, optique: "lame", feu: "lame", calandre: "large", jante: "fourche", echappement: "quad", becquet: false },
  ravenscar: { pneu: 0.260, optique: "amande", feu: "triangle", calandre: "ovale", jante: "multi", echappement: "quad", becquet: false },
  selkie42: { optique: "rond", feu: "lame", calandre: "ovale", jante: "rayons", pneu: 0.185, echappement: "double", becquet: false },
  cantata: { optique: "rond", feu: "rond", calandre: "ovale", jante: "rayons", pneu: 0.195, echappement: "quad", becquet: false },
  tempete: { optique: "y_led", feu: "y_led", calandre: "basse", jante: "croisillon", pneu: 0.305, echappement: "central" },
  absolue: { optique: "quad_led", feu: "bandeau", calandre: "fer", jante: "croisillon", pneu: 0.305, echappement: "central" },
  eclair_r2: { optique: "lame", feu: "bandeau", calandre: "pleine", jante: "cinqDouble", pneu: 0.305, echappement: "simple" },
  nevada: { optique: "lame", feu: "bandeau", calandre: "pleine", jante: "turbine", pneu: 0.305, echappement: "simple" },
  berline_l6: { optique: "ange", feu: "lame", calandre: "double", jante: "etoile", pneu: 0.235, echappement: "double" },
  ambassade: { optique: "rect", feu: "lame", calandre: "barres", jante: "multi", pneu: 0.235, echappement: "double" },
  eclair_sr: { optique: "lame", feu: "bandeau", calandre: "pleine", jante: "turbine", pneu: 0.235 },
  arc_perf: { optique: "lame", feu: "bandeau", calandre: "pleine", jante: "vrille", pneu: 0.235, becquet: false },
  eclair_y: { optique: "lame", feu: "bandeau", calandre: "pleine", jante: "turbine", pneu: 0.255, baroud: true },
  foudre_x: { optique: "lame", feu: "bandeau", calandre: "pleine", jante: "turbine", pneu: 0.275, baroud: false, becquet: true },
  monolithe: { optique: "lame", feu: "bandeau", calandre: "pleine", jante: "etoile", pneu: 0.285, baroud: true },
  eclair_roadster: { optique: "felin", feu: "rond", calandre: "basse", jante: "sept", pneu: 0.225 },
  taxi_diesel: { optique: "rect", feu: "lame", calandre: "barres", jante: "multi", pneu: 0.235, echappement: "double" },
  quadri: { optique: "felin", feu: "lame", calandre: "v", jante: "fourche", pneu: 0.245, echappement: "quad" },
  electrique: { optique: "lame", feu: "bandeau", calandre: "pleine", jante: "turbine", pneu: 0.235 },
  plaid: { optique: "lame", feu: "bandeau", calandre: "pleine", jante: "turbine", pneu: 0.265, becquet: true },
  taxi_elec: { optique: "lame", feu: "bandeau", calandre: "pleine", jante: "turbine", pneu: 0.235 },
  fjord: { optique: "carre", feu: "vertical", calandre: "barres", jante: "tole", pneu: 0.185, echappement: "simple" },
  abisko: { optique: "rect", feu: "vertical", calandre: "barres", jante: "cinq", pneu: 0.205, echappement: "simple", becquet: true },
  solvik: { optique: "rond", feu: "vertical", calandre: "ovale", jante: "hublots", pneu: 0.165, echappement: "simple", becquet: false },
  nordmark: { optique: "lame", feu: "vertical", calandre: "barres", jante: "cinqDouble", pneu: 0.235, echappement: "double", becquet: true, baroud: false },
  avant_rs: { optique: "lame", feu: "bandeau", calandre: "nid", jante: "etoile", pneu: 0.275, echappement: "ovale", becquet: true },
  tribu: { optique: "lame", feu: "vertical", calandre: "barres", jante: "multi", pneu: 0.205, becquet: true },
  massif: { optique: "lame", feu: "lame", calandre: "barres", jante: "cinqDouble", pneu: 0.235, baroud: false, echappement: "double", becquet: true },
  urus: { optique: "y_led", feu: "y_led", calandre: "nid", jante: "multi", pneu: 0.295, baroud: false, echappement: "quad", becquet: true },
  mulet: { optique: "rond", feu: "vertical", calandre: "barres", jante: "fourche", pneu: 0.195, baroud: true, roueSecours: true },
  colosse: { optique: "c_clamp", feu: "vertical", calandre: "large", jante: "six", pneu: 0.315, baroud: false, echappement: "double" },
  baroudeur: { optique: "c_clamp", feu: "vertical", calandre: "large", jante: "crampons", pneu: 0.285, baroud: false, echappement: "double" },
  facteur: { optique: "lame", feu: "vertical", calandre: "barres", jante: "tole", pneu: 0.205, echappement: "simple" },
  emissaire: { optique: "lame", feu: "vertical", calandre: "large", jante: "tole", pneu: 0.215, echappement: "simple" },
  emissaire_elec: { optique: "lame", feu: "vertical", calandre: "pleine", jante: "tole", pneu: 0.215 },
  musette: { optique: "rect", feu: "vertical", calandre: "barres", jante: "tole", pneu: 0.155, echappement: "simple" },
  atelier: { optique: "rect", feu: "vertical", calandre: "large", jante: "tole", pneu: 0.225, echappement: "simple" },
  crotale1: { optique: "amande", feu: "rond", calandre: "basse", jante: "etoile", pneu: 0.3, echappement: "double", becquet: false },
  crotale2: { optique: "amande", feu: "rond", calandre: "basse", jante: "cinq", pneu: 0.31, echappement: "double", becquet: false },
  crotale3: { optique: "lame", feu: "lame", calandre: "basse", jante: "cinq", pneu: 0.31, echappement: "double", becquet: false },
  crotale4: { optique: "lame", feu: "lame", calandre: "basse", jante: "multi", pneu: 0.31, echappement: "double", becquet: false },
  crotale4_piste: { optique: "lame", feu: "lame", calandre: "basse", jante: "cinqDouble", pneu: 0.33, echappement: "double", becquet: false },
  crotale5: { optique: "lame", feu: "lame", calandre: "basse", jante: "turbine", pneu: 0.32, echappement: "double", becquet: false },
  crotale5_piste: { optique: "lame", feu: "lame", calandre: "basse", jante: "multi", pneu: 0.34, echappement: "double", becquet: false },
  kanade: { optique: "lame", feu: "lame", calandre: "basse", jante: "cinqDouble", pneu: 0.285, echappement: "double", becquet: false },
  kanade_piste: { optique: "lame", feu: "lame", calandre: "basse", jante: "multi", pneu: 0.29, echappement: "double", becquet: false },
  boxer1_t: { optique: "rond", feu: "rect", calandre: "basse", jante: "cinq", pneu: 0.185, echappement: "simple", becquet: false }, boxer1_s: { optique: "rond", feu: "rect", calandre: "basse", jante: "cinq", pneu: 0.185, echappement: "simple", becquet: false }, boxer1_rs: { optique: "rond", feu: "rect", calandre: "basse", jante: "cinq", pneu: 0.20, echappement: "simple", becquet: false },
  boxer2_30: { optique: "rond", feu: "bandeau", calandre: "basse", jante: "cinq", pneu: 0.2, echappement: "simple", becquet: false }, boxer2_32: { optique: "rond", feu: "bandeau", calandre: "basse", jante: "cinq", pneu: 0.205, echappement: "simple", becquet: false }, boxer2_t: { optique: "rond", feu: "bandeau", calandre: "basse", jante: "cinq", pneu: 0.225, echappement: "simple", becquet: false }, boxer3_c: { optique: "rond", feu: "bandeau", calandre: "basse", jante: "cinq", pneu: 0.215, echappement: "simple", becquet: false }, boxer3_rs: { optique: "rond", feu: "bandeau", calandre: "basse", jante: "cinq", pneu: 0.23, echappement: "simple", becquet: false }, boxer3_t: { optique: "rond", feu: "bandeau", calandre: "basse", jante: "cinq", pneu: 0.245, echappement: "double", becquet: false }, boxer4_c: { optique: "rond", feu: "bandeau", calandre: "basse", jante: "cinq", pneu: 0.23, echappement: "double", becquet: false }, boxer4_rs: { optique: "rond", feu: "bandeau", calandre: "basse", jante: "cinq", pneu: 0.24, echappement: "double", becquet: false }, boxer4_t: { optique: "rond", feu: "bandeau", calandre: "basse", jante: "cinq", pneu: 0.255, echappement: "double", becquet: false }, boxer4_clubt: { optique: "rond", feu: "bandeau", calandre: "basse", jante: "cinq", pneu: 0.27, echappement: "double", becquet: false },
  boxer5_c: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "multi", pneu: 0.235, echappement: "double", becquet: false }, boxer5_club: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "cinqDouble", pneu: 0.26, echappement: "central", becquet: false }, boxer5_t: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "vrille", pneu: 0.275, echappement: "quad", becquet: false }, boxer5_clubt: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "cinqDouble", pneu: 0.28, echappement: "quad", becquet: false }, boxer6_c: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "cinqDouble", pneu: 0.25, echappement: "double", becquet: false }, boxer6_s: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "cinq", pneu: 0.265, echappement: "quad", becquet: false }, boxer6_sa: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "cinqDouble", pneu: 0.265, echappement: "quad", becquet: false }, boxer6_club: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "cinqDouble", pneu: 0.27, echappement: "central", becquet: false }, boxer6_t: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "cinqDouble", pneu: 0.27, echappement: "double", becquet: false }, boxer7_s: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "cinqDouble", pneu: 0.27, echappement: "quad", becquet: false }, boxer7_sa: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "cinqDouble", pneu: 0.27, echappement: "quad", becquet: false }, boxer7_s2: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "cinqDouble", pneu: 0.275, echappement: "central", becquet: false }, boxer7_club: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "croisillon", pneu: 0.275, echappement: "central", becquet: false }, boxer7_clubt: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "cinqDouble", pneu: 0.295, echappement: "double", becquet: false }, boxer8_c: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "cinqDouble", pneu: 0.265, echappement: "quad", becquet: false }, boxer8_s: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "croisillon", pneu: 0.275, echappement: "quad", becquet: false }, boxer8_gts: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "turbine", pneu: 0.275, echappement: "central", becquet: false }, boxer8_club: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "croisillon", pneu: 0.285, echappement: "central", becquet: false }, boxer8_ts: { optique: "oval911", feu: "bandeau", calandre: "basse", jante: "turbine", pneu: 0.285, echappement: "quad", becquet: false },
};

/** Hachage stable d'un identifiant : sert à varier les détails entre modèles d'une même famille. */
export function hacher(id: string) { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return h >>> 0; }

const OPTIQUES: Record<string, Optique[]> = { citadine: ["amande", "rond", "rect"], compacte: ["lame", "rect", "felin"], berline: ["double", "lame", "rect"], coupe: ["lame", "felin", "double"], muscle: ["carre", "double", "rond"], supercar: ["lame", "felin"], break: ["double", "rect"], suv: ["lame", "rect"], cabriolet: ["amande", "rond", "lame"] };
const FEUX: Record<string, FeuAr[]> = { citadine: ["vertical", "rond", "rect"], compacte: ["rect", "lame", "triangle"], berline: ["lame", "rect", "bandeau"], coupe: ["bandeau", "rond", "lame"], muscle: ["bandeau", "vertical", "rect"], supercar: ["lame", "rond", "bandeau"], break: ["lame", "rect"], suv: ["lame", "vertical"], cabriolet: ["ovale", "rond", "lame"] };
const CALANDRES: Record<string, Calandre[]> = { citadine: ["basse", "fine", "ovale"], compacte: ["fine", "nid", "large"], berline: ["double", "large", "barres"], coupe: ["basse", "large", "nid"], muscle: ["large", "barres"], supercar: ["basse"], break: ["double", "large"], suv: ["large", "barres", "nid"], cabriolet: ["ovale", "basse", "large"] };
const JANTES: Record<string, Jante[]> = { citadine: ["cinq", "multi", "trous", "pleine"], compacte: ["cinqDouble", "multi", "turbine", "cinq"], berline: ["multi", "turbine", "cinqDouble"], coupe: ["cinqDouble", "etoile", "multi"], muscle: ["cinq", "etoile", "six"], supercar: ["cinqDouble", "etoile", "turbine"], break: ["multi", "cinqDouble"], suv: ["cinqDouble", "six", "turbine"], cabriolet: ["multi", "cinq", "etoile"] };

/** La famille de la petite 2.0 16S : même avant et même capot, quelle que soit la caisse. */
export const griffe2 = (m: { signature?: string }) => m.signature === "s16" || Boolean(m.signature?.startsWith("griffe2"));
export interface Mesures { id: string; carrosserie: string; signature?: string; L: number; l: number; h: number; emp: number; r: number; electrique?: boolean;
  /** Architecture du moteur : s'il est donné, le bloc est posé sous le capot (voiture du joueur). */
  moteur?: string }

/** Silhouette complète d'un modèle : base de la carrosserie, variations tirées de l'identifiant, puis retouches du modèle. */
export function tracer(m: Mesures): Trace {
  const t: Trace = { ...BASE, ...(CORPS[m.carrosserie] ?? {}) }, h = hacher(m.id), choix = <T>(l: T[] | undefined, d: T, dec: number) => (l ? l[(h >>> dec) % l.length] : d);
  t.optique = choix(OPTIQUES[m.carrosserie], t.optique, 0); t.feu = choix(FEUX[m.carrosserie], t.feu, 4); t.calandre = choix(CALANDRES[m.carrosserie], t.calandre, 8); t.jante = choix(JANTES[m.carrosserie], t.jante, 12);
  if (m.electrique) t.calandre = "pleine";
  Object.assign(t, MODELES[m.signature ?? m.id] ?? MODELES[m.id] ?? {});
  if (griffe2(m) || m.signature === "berl2" || /^(estu|arceau)/.test(m.signature ?? "")) Object.assign(t, MODELES[m.id] ?? {}); // les finitions de la famille choisissent leurs jantes
  gabarier(m, t);
  // Le capot ne passe jamais sous le haut des roues (+ marge anti-traversée de la coquille d'arche sur les supercars).
  // La ceinture des portières reste basse pour préserver de vraies vitres latérales sur les sportives.
  const serre = t.jeuArche < 0.05 || ["supercar", "corsaire", "tempete", "absolue", "nevada", "eclair_r2"].includes(m.id);
  const mini = 2 * m.r + (serre ? t.jeuArche + 0.045 : 0.14);
  if (t.corps !== "barquette" && t.capot < mini + 0.02) { const d = mini + 0.02 - t.capot; t.capot += d; t.nez += d * 0.5; }
  t.ceintAv = Math.max(t.ceintAv, t.garde + 0.42);
  t.ceintAr = Math.max(t.ceintAr, t.ceintAv + 0.03);
  t.pied = Math.max(t.pied, t.ceintAr - 0.02); t.queue = Math.max(t.queue, Math.min(t.pied, mini - 0.02));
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
/** Largeur de la caisse d'une barquette (roues dehors), en part de la largeur hors tout. */
export const LARGEUR_BARQUETTE = 0.64;
export function planDe(m: Mesures, t: Trace, c: Cotes, q: number): Plan {
  const hPB = m.h - 0.03, zCap = c.zAv + 0.5 * (c.zBaie - c.zAv);
  const decouvert = t.corps === "cabriolet" || t.corps === "barquette";
  const s16 = griffe2(m);
  // 206 S16 : capot court et bas, bombé modéré et régulièrement tombant vers le nez (pas de bosse centrale).
  const crete = t.corps === "bicorps" && m.h < 1.28 ? 0.3 : 0.2, part = t.nAv > 4.2 ? 0.45 : 0.5, Lc = c.zBaie - c.zAv;
  const capot: [number, number, number?][] = s16
    ? [[c.zAv, t.nez], [zCap, t.nez + (t.capot - t.nez) * 0.54 + t.bombeCapot, Lc * 0.5], [c.zBaie, t.capot, 0.06]]
    // Le nez monte vite jusqu'à la crête du capot, puis la pente s'adoucit jusqu'au pare-brise.
    : [[c.zAv, t.nez], [c.zAv + Lc * crete, t.nez + (t.capot - t.nez) * part + t.bombeCapot, Lc * 0.18], [c.zBaie, t.capot, 0.05]];
  const portrait = portraitDe(m), releve = (pts: readonly [number, number, number?][]) => ligne(pts.map(([d, y, r]) => [c.zAv + d, y, r]));
  const toit = portrait?.profil ? releve(portrait.profil) : decouvert
    ? ligne([...capot, [c.zHaut, hPB, 0.015], [c.zHaut + 0.12, hPB, 0.01], [c.zHaut + 0.16, Math.max(t.ceintAv, t.capot - t.bombeAv) + t.bombeToit + 0.022, 0.01], [c.zFin, Math.max(t.pied + 0.01, t.ceintAr + t.bombeToit + 0.02), 0.2], [c.zPied, t.pied, 0.2], [c.zAr, t.queue]])
    : m.id === "gt3rs" || m.id === "endurance" || m.id === "heritage"
      // Fastback 911 : arche de pavillon régulière qui descend sans cassure jusqu'au capot moteur.
      ? ligne([...capot, [c.zHaut, hPB, 0.2], [c.zSommet, m.h, 0.38], [c.zSommet + (c.zFin - c.zSommet) * 0.5, m.h - t.chuteToit * 0.38, 0.35], [c.zFin, m.h - t.chuteToit, 0.22], [c.zPied, t.pied, 0.08], [c.zAr, t.queue]])
      : ligne([...capot, [c.zHaut, hPB, 0.2], [c.zSommet, m.h, 0.45], [c.zFin, m.h - t.chuteToit, t.corps === "tricorps" ? 0.3 : 0.14], [c.zPied, t.pied, 0.07], [c.zAr, t.queue]]);
  const chuteType = ligne([[c.zAv, t.bombeAv], [c.zBaie - 0.05, t.bombeAv, 0.1], [c.zHaut, t.bombeToit, 0.2], [c.zFin, t.bombeToit, 0.2], [c.zPied, t.bombeAr, 0.1], [c.zAr, t.bombeAr]]);
  // Arcs-boutants : la rive suit sa propre ligne, au-dessus de l'axe.
  const arcs = portrait?.arcs && releve(portrait.arcs), zArcs = c.zAv + (portrait?.arcs?.[0][0] ?? 0);
  const chute = arcs ? (z: number) => { const u = Math.min(1, Math.max(0, (z - zArcs) / 0.12)); return chuteType(z) * (1 - u) + (toit(z) - arcs(z)) * u; } : chuteType;
  const miniAile = t.corps === "barquette" ? m.r * 1.95 : 2 * m.r + (t.jeuArche < 0.05 ? t.jeuArche + 0.03 : 0.10);
  const aileAv = Math.max(t.ceintAv, miniAile), aileAr = Math.max(t.ceintAr, miniAile + 0.02);
  const zAileAv = Math.min(c.zBaie + 0.02, c.zEssAv + c.arche * 0.65);
  const zPorteAv = Math.max(zAileAv + 0.06, c.zBaie + 0.10);
  const ceinture = portrait?.ceinture ? releve(portrait.ceinture) : aileAv > t.ceintAv + 0.015
    ? ligne([[c.zAv, aileAv], [zAileAv, aileAv, 0.12], [zPorteAv, t.ceintAv, 0.12], [(zPorteAv + c.zPied) / 2, (t.ceintAv + t.ceintAr) / 2 - 0.006, 0.5], [Math.min(c.zPied, c.zEssAr - c.arche * 0.85), t.ceintAr, 0.16], [c.zAr, aileAr]])
    : ligne([[c.zAv, t.ceintAv], [(c.zAv + c.zAr) / 2, (t.ceintAv + t.ceintAr) / 2, 0.5], [c.zAr, t.ceintAr]]);
  const bas = ligne([[c.zAv, t.garde + t.releveAv], [c.zEssAv - c.arche, t.garde, 0.2], [c.zEssAr + c.arche, t.garde, 0.2], [c.zAr, t.garde + t.releveAr]]);
  const caractere = portrait?.caractere ? releve(portrait.caractere) : ligne([[c.zAv, t.caractAv - 0.03], [c.zEssAv, t.caractAv, 0.5], [c.zEssAr, t.caractAr, 0.5], [c.zAr, t.caractAr + 0.02]]);
  let mD = ligne([[c.zAv, t.mCapot], [c.zBaie, t.mCapot, 0.1], [c.zHaut, t.mToit, 0.2], [c.zFin, t.mToit, 0.2], [c.zPied, t.mMalle, 0.1], [c.zAr, t.mMalle]]);
  if (arcs) { const m0 = mD; mD = (z) => { const u = lisse(zArcs + 0.1, zArcs + 0.4, z); return m0(z) * (1 - u) + 8 * u; }; }
  const cintre = ligne([[c.zBaie - 0.5, 0], [c.zBaie - 0.1, portrait?.cintre?.[0] ?? t.cintrePB, 0.2], [c.zHaut, portrait?.cintre?.[1] ?? t.cintrePB * 0.9, 0.2], [c.zHaut + 0.5, 0, 0.2], [c.zFin - 0.5, 0, 0.2], [c.zFin, -t.cintreLun, 0.2], [c.zPied, -t.cintreLun, 0.15], [Math.max(c.zPied + 0.01, Math.min(c.zAr, c.zPied + 0.45)), 0]]);
  const pince = t.corps === "barquette"
    // Caisse étroite entre les roues, qui s'effile tout droit de la baie jusqu'au nez.
    ? (s: number) => t.pince * Math.min(1, Math.max(0, (c.zBaie + 0.06 - s) / (c.zBaie - c.zAv)))
    : t.pince > 0 ? (s: number) => t.pince * Math.exp(-(((s - (c.zEssAv + c.zEssAr) / 2) / (m.emp * 0.3)) ** 2)) : () => 0;
  return {
    zAv: c.zAv, zAr: c.zAr, l: t.corps === "barquette" ? m.l * LARGEUR_BARQUETTE : m.l, toit, chute, ceinture, bas, caractere,
    aAv: t.aAv, nAv: t.nAv, aAr: t.aAr, nAr: t.nAr,
    inclAv: ligne([[t.garde, t.reculBas], [t.garde + 0.14, 0, 0.06], [t.nez * 0.72, 0.01, 0.1], [t.nez, t.reculNez * 0.75, 0.05], [t.nez + 0.12, t.reculNez]]),
    inclAr: portrait?.poupe ? ligne(portrait.poupe.map(([y, d]) => [y, d, 0.03])) : ligne([[t.garde, t.reculJupe], [t.garde + 0.2, 0, 0.08], [t.queue * 0.8, 0.005, 0.1], [t.queue, t.reculQueue * 0.8], [t.queue + 0.4, t.reculQueue * 1.6]]),
    torpilles: portrait?.torpilles && { y: releve(portrait.torpilles.crete), x: releve(portrait.torpilles.ecart), pied: portrait.torpilles.pied, retombee: portrait.torpilles.retombee, bandes: portrait.torpilles.bandes, part: (s: number) => 1 - lisse(c.zBaie - 0.10, c.zBaie + 0.03, s) },
    rentre: t.rentre, rBas: t.rBas, devers: t.devers, epaule: t.epaule, pli: portrait?.pli, ailes: portrait?.ailes, dome: portrait?.dome && ((s: number, x: number) => { const b = portrait.dome!, e = s - c.zAv; return b.haut * lisse(b.d[0], b.d[1], e) * (1 - lisse(b.d[2], b.d[3], e)) * (1 - lisse(b.dedans, b.dehors, x)); }), creux: portrait?.creux?.map(([d, y, rd, ry, p]) => [c.zAv + d, y, rd, ry, p] as const), tumble: t.tumble, cintre, mDessus: mD, pince,
    roues: [{ z: c.zEssAv, r: m.r, arche: c.arche, elarg: t.elargAv }, { z: c.zEssAr, r: m.r, arche: c.arche, elarg: t.elargAr }],
    evase: t.evase, q,
  };
}
