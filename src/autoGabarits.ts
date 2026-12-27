/**
 * Gabarits de carrosserie : la base commune du catalogue. Chaque type de véhicule a des proportions types relevées sur
 * des voitures réelles et des bornes à ne pas franchir. Un modèle ne donne que son type, ses cotes de fiche et, s'il le
 * faut, quelques écarts de silhouette ; tout ce qui sort des bornes est ramené dedans par `borner` et refusé par les tests.
 *
 * Hauteurs : fractions de la hauteur totale. Longueurs : mètres pour l'empattement type du gabarit, mises à l'échelle.
 *
 * Ajouter une voiture : 1) fiche dans voituresPlus.ts avec les cotes réelles ; 2) type dans `TYPES_MODELES` (sinon déduit
 * de la carrosserie) ; 3) écarts dans `SILHOUETTES` seulement si le profil type ne suffit pas ; 4) style (optiques, feux,
 * calandre, jantes) dans autoStyles.ts ; 5) `npm test`, puis comparer le profil à une vraie photo de côté.
 */
import type { Cotes, Mesures, Trace } from "./autoStyles.ts";

export type TypeCaisse = "citadine" | "cubique" | "compacte" | "berline" | "berlineFuyante" | "break" | "breakCarre" | "monospace" | "suv" | "suvCoupe" | "franchisseur"
  | "pickup" | "pickupMonolithe" | "fourgonnette" | "fourgon" | "coupe" | "muscle" | "moteurArriere" | "supercar" | "cabriolet" | "barquette" | "miniClassique" | "berlinetteClassique" | "coupeCarre";

/** Cotes de profil d'un type ou écarts d'un modèle. */
export type Silhouette = Partial<Omit<Trace, "optique" | "feu" | "calandre" | "jante" | "echappement">>;
type Borne = readonly [number, number];
/** Proportions mesurables d'une voiture finie. */
export interface Proportions {
  /** Empattement / longueur, largeur / hauteur, diamètre de roue / hauteur, part avant des porte-à-faux. */
  empattement: number; assiette: number; roue: number; avant: number;
  /** Base du pare-brise derrière l'essieu avant (part d'empattement) ; inclinaison du pare-brise (degrés). */
  baie: number; pareBrise: number;
  /** Pavillon (haut du pare-brise à la lunette) / empattement ; cellule vitrée (pied de pare-brise à pied de lunette) / longueur ; malle / longueur. */
  pavillon: number; cellule: number; malle: number;
  /** Hauteurs du nez, du pied de pare-brise, de la ceinture avant et arrière, du bout arrière / hauteur. */
  nez: number; capot: number; ceintureAv: number; ceintureAr: number; queue: number;
  /** Gonflement des ailes, en part de largeur. */
  ailes: number;
}
export interface Gabarit { exemple: string; emp: number; portes: readonly (2 | 4)[]; places: Borne; forme: Silhouette; bornes: Record<keyof Proportions, Borne> }

const ROUTE: Silhouette = {
  bombeCapot: 0.012, reculNez: 0.10, reculBas: 0.04, reculQueue: 0.04, reculJupe: 0.05, rentre: 0.06, rBas: 0.05, devers: 0.022, epaule: 0.035, tumble: 0.30,
  cintrePB: 0.15, cintreLun: 0.08, bombeAv: 0.04, bombeToit: 0.05, bombeAr: 0.035, mCapot: 3.4, mToit: 4.2, mMalle: 3.4, aAv: 0.42, nAv: 3.0, aAr: 0.32, nAr: 3.4,
  jeuArche: 0.044, elargAv: 0.014, elargAr: 0.018, evase: 0.012, pince: 0, cadre: 0.042, custode: -0.2, penteCustode: 0.7, releveAv: 0.02, releveAr: 0.06, chuteToit: 0.05,
};
const SPORT: Silhouette = { ...ROUTE, tumble: 0.36, elargAv: 0.028, elargAr: 0.042, evase: 0.016, pince: 0.01, epaule: 0.045, cadre: 0.034, releveAr: 0.10, cintrePB: 0.19 };
const g = (exemple: string, emp: number, portes: (2 | 4)[], places: Borne, forme: Silhouette, bornes: Gabarit["bornes"]): Gabarit => ({ exemple, emp, portes, places, forme, bornes });

export const GABARITS: Record<TypeCaisse, Gabarit> = {
  citadine: g("citadine à hayon de 3,6 à 4,1 m", 2.45, [2, 4], [2, 5],
    { ...ROUTE, corps: "bicorps", paf: 0.55, baie: 0.22, pb: 0.68, sommet: 0.42, lunette: 0.40, nez: 0.475, capot: 0.635, ceintAv: 0.625, ceintAr: 0.665, pied: 0.675, queue: 0.645, caractAv: 0.47, caractAr: 0.54, garde: 0.13, custode: -0.16 },
    { empattement: [0.60, 0.66], assiette: [1.08, 1.24], roue: [0.37, 0.45], avant: [0.48, 0.60], baie: [0.04, 0.22], pareBrise: [30, 48], pavillon: [0.42, 0.75], cellule: [0.56, 0.74], malle: [0.01, 0.06], nez: [0.42, 0.52], capot: [0.60, 0.68], ceintureAv: [0.58, 0.66], ceintureAr: [0.61, 0.70], queue: [0.58, 0.70], ailes: [0, 0.03] }),
  cubique: g("kei-car japonaise haute", 2.45, [4], [3, 4],
    { ...ROUTE, corps: "break", paf: 0.50, baie: -0.04, pb: 0.46, sommet: 0.5, chuteToit: 0.02, lunette: 0.16, nez: 0.49, capot: 0.605, ceintAv: 0.595, ceintAr: 0.62, pied: 0.63, queue: 0.62, caractAv: 0.45, caractAr: 0.50, garde: 0.14, tumble: 0.14, aAv: 0.26, nAv: 3.8, aAr: 0.16, nAr: 4.4, mToit: 5.6, bombeToit: 0.03, reculNez: 0.05, custode: 0.02, penteCustode: 0.3, cintrePB: 0.10, elargAv: 0.006, elargAr: 0.006 },
    { empattement: [0.68, 0.76], assiette: [0.84, 1.0], roue: [0.30, 0.36], avant: [0.45, 0.6], baie: [-0.06, 0.08], pareBrise: [42, 62], pavillon: [0.60, 0.95], cellule: [0.70, 0.90], malle: [0.01, 0.05], nez: [0.44, 0.54], capot: [0.57, 0.65], ceintureAv: [0.56, 0.64], ceintureAr: [0.58, 0.67], queue: [0.56, 0.67], ailes: [0, 0.02] }),
  compacte: g("compacte à hayon de 4,1 à 4,6 m", 2.63, [2, 4], [4, 5],
    { ...ROUTE, corps: "bicorps", portes: 4, paf: 0.54, baie: 0.40, pb: 0.74, sommet: 0.45, lunette: 0.42, nez: 0.49, capot: 0.655, ceintAv: 0.635, ceintAr: 0.67, pied: 0.69, queue: 0.66, caractAv: 0.48, caractAr: 0.56, garde: 0.13, custode: -0.12 },
    { empattement: [0.59, 0.64], assiette: [1.18, 1.36], roue: [0.41, 0.47], avant: [0.48, 0.60], baie: [0.10, 0.20], pareBrise: [28, 42], pavillon: [0.38, 0.70], cellule: [0.52, 0.68], malle: [0.01, 0.06], nez: [0.44, 0.53], capot: [0.62, 0.69], ceintureAv: [0.60, 0.67], ceintureAr: [0.63, 0.71], queue: [0.60, 0.71], ailes: [0, 0.035] }),
  berline: g("berline trois volumes, quatre portes", 2.90, [4], [4, 5],
    { ...ROUTE, corps: "tricorps", portes: 4, paf: 0.44, baie: 0.52, pb: 0.80, sommet: 0.5, finToit: -0.20, chuteToit: 0.055, lunette: 0.62, nez: 0.51, capot: 0.66, ceintAv: 0.635, ceintAr: 0.665, pied: 0.715, queue: 0.705, caractAv: 0.49, caractAr: 0.57, garde: 0.14, custode: 0.34, penteCustode: 1.05, aAr: 0.30, reculQueue: 0.03 },
    { empattement: [0.58, 0.63], assiette: [1.22, 1.36], roue: [0.43, 0.50], avant: [0.38, 0.52], baie: [0.13, 0.24], pareBrise: [26, 38], pavillon: [0.38, 0.52], cellule: [0.48, 0.60], malle: [0.07, 0.17], nez: [0.46, 0.55], capot: [0.62, 0.69], ceintureAv: [0.60, 0.67], ceintureAr: [0.63, 0.70], queue: [0.66, 0.74], ailes: [0, 0.03] }),
  berlineFuyante: g("berline électrique à pavillon fuyant", 2.90, [4], [4, 5],
    { ...ROUTE, corps: "tricorps", portes: 4, paf: 0.46, baie: 0.34, pb: 0.98, sommet: 0.42, finToit: -0.26, chuteToit: 0.06, lunette: 0.88, nez: 0.45, capot: 0.635, ceintAv: 0.615, ceintAr: 0.655, pied: 0.72, queue: 0.695, caractAv: 0.47, caractAr: 0.56, garde: 0.14, custode: 0.50, penteCustode: 1.35, bombeCapot: 0.022, aAv: 0.5, nAv: 2.6, reculNez: 0.12, cintrePB: 0.22, mCapot: 2.8, bombeAv: 0.05 },
    { empattement: [0.58, 0.63], assiette: [1.24, 1.40], roue: [0.44, 0.50], avant: [0.40, 0.52], baie: [0.08, 0.17], pareBrise: [22, 32], pavillon: [0.34, 0.52], cellule: [0.54, 0.70], malle: [0.04, 0.13], nez: [0.40, 0.50], capot: [0.59, 0.67], ceintureAv: [0.58, 0.65], ceintureAr: [0.62, 0.69], queue: [0.64, 0.74], ailes: [0, 0.035] }),
  break: g("break moderne", 2.90, [4], [4, 5],
    { ...ROUTE, corps: "break", portes: 4, paf: 0.45, baie: 0.52, pb: 0.80, sommet: 0.5, chuteToit: 0.07, lunette: 0.36, nez: 0.51, capot: 0.66, ceintAv: 0.635, ceintAr: 0.665, pied: 0.69, queue: 0.67, caractAv: 0.49, caractAr: 0.57, garde: 0.13, custode: 0.10, penteCustode: 0.8, troisGlaces: true },
    { empattement: [0.57, 0.62], assiette: [1.22, 1.36], roue: [0.43, 0.50], avant: [0.40, 0.52], baie: [0.13, 0.24], pareBrise: [26, 38], pavillon: [0.56, 0.80], cellule: [0.62, 0.74], malle: [0.01, 0.05], nez: [0.46, 0.55], capot: [0.62, 0.69], ceintureAv: [0.60, 0.67], ceintureAr: [0.63, 0.70], queue: [0.62, 0.71], ailes: [0, 0.045] }),
  breakCarre: g("break anguleux des années 80", 2.65, [4], [4, 7],
    { ...ROUTE, corps: "break", portes: 4, paf: 0.42, baie: 0.44, pb: 0.52, sommet: 0.35, chuteToit: 0.03, lunette: 0.20, nez: 0.565, capot: 0.655, bombeCapot: 0.008, ceintAv: 0.635, ceintAr: 0.65, pied: 0.66, queue: 0.65, caractAv: 0.51, caractAr: 0.54, garde: 0.17, aAv: 0.12, nAv: 5.5, aAr: 0.10, nAr: 6, reculNez: 0.02, reculBas: 0.03, reculQueue: 0, reculJupe: 0.02, tumble: 0.18, cintrePB: 0.06, cintreLun: 0.03, mCapot: 5.5, mToit: 5.5, mMalle: 6, elargAv: 0.008, elargAr: 0.008, custode: 0.08, penteCustode: 0.2, troisGlaces: true, epaule: 0.025 },
    { empattement: [0.53, 0.58], assiette: [1.12, 1.24], roue: [0.41, 0.46], avant: [0.36, 0.48], baie: [0.13, 0.23], pareBrise: [36, 50], pavillon: [0.80, 1.05], cellule: [0.66, 0.76], malle: [0.01, 0.05], nez: [0.53, 0.60], capot: [0.63, 0.69], ceintureAv: [0.61, 0.66], ceintureAr: [0.62, 0.68], queue: [0.61, 0.68], ailes: [0, 0.02] }),
  monospace: g("monospace compact", 2.80, [4], [5, 7],
    { ...ROUTE, corps: "break", portes: 4, paf: 0.55, baie: 0.10, pb: 0.96, sommet: 0.7, chuteToit: 0.07, lunette: 0.26, nez: 0.48, capot: 0.625, ceintAv: 0.605, ceintAr: 0.645, pied: 0.655, queue: 0.64, caractAv: 0.47, caractAr: 0.54, garde: 0.16, tumble: 0.24, cintrePB: 0.24, custode: 0.06, penteCustode: 0.4, troisGlaces: true },
    { empattement: [0.59, 0.64], assiette: [1.05, 1.20], roue: [0.38, 0.44], avant: [0.48, 0.60], baie: [0.0, 0.12], pareBrise: [26, 38], pavillon: [0.62, 0.85], cellule: [0.72, 0.86], malle: [0.01, 0.05], nez: [0.43, 0.53], capot: [0.59, 0.67], ceintureAv: [0.57, 0.65], ceintureAr: [0.60, 0.69], queue: [0.60, 0.69], ailes: [0, 0.02] }),
  suv: g("SUV familial", 2.70, [4], [4, 7],
    { ...ROUTE, corps: "break", portes: 4, paf: 0.48, baie: 0.34, pb: 0.72, sommet: 0.5, chuteToit: 0.07, lunette: 0.34, nez: 0.56, capot: 0.67, ceintAv: 0.645, ceintAr: 0.68, pied: 0.69, queue: 0.67, caractAv: 0.52, caractAr: 0.58, garde: 0.20, releveAv: 0.04, releveAr: 0.09, tumble: 0.26, custode: 0.08, penteCustode: 0.7, troisGlaces: true, jeuArche: 0.06, elargAv: 0.022, elargAr: 0.024, epaule: 0.04, aAv: 0.34 },
    { empattement: [0.57, 0.63], assiette: [1.05, 1.22], roue: [0.41, 0.47], avant: [0.42, 0.54], baie: [0.08, 0.19], pareBrise: [32, 44], pavillon: [0.55, 0.84], cellule: [0.62, 0.78], malle: [0.01, 0.05], nez: [0.50, 0.60], capot: [0.63, 0.71], ceintureAv: [0.61, 0.68], ceintureAr: [0.65, 0.72], queue: [0.63, 0.72], ailes: [0, 0.04] }),
  suvCoupe: g("SUV à pavillon fuyant", 2.93, [4], [4, 7],
    { ...ROUTE, corps: "break", portes: 4, paf: 0.46, baie: 0.34, pb: 0.90, sommet: 0.5, chuteToit: 0.13, lunette: 0.66, nez: 0.50, capot: 0.655, ceintAv: 0.635, ceintAr: 0.68, pied: 0.72, queue: 0.695, caractAv: 0.50, caractAr: 0.59, garde: 0.18, releveAv: 0.03, releveAr: 0.09, tumble: 0.30, custode: 0.16, penteCustode: 1.0, troisGlaces: false, jeuArche: 0.052, elargAv: 0.022, elargAr: 0.03, cintrePB: 0.20, bombeCapot: 0.022 },
    { empattement: [0.57, 0.63], assiette: [1.12, 1.26], roue: [0.42, 0.48], avant: [0.40, 0.52], baie: [0.08, 0.17], pareBrise: [26, 38], pavillon: [0.42, 0.74], cellule: [0.62, 0.76], malle: [0.01, 0.05], nez: [0.44, 0.58], capot: [0.62, 0.70], ceintureAv: [0.60, 0.68], ceintureAr: [0.65, 0.72], queue: [0.65, 0.74], ailes: [0, 0.045] }),
  franchisseur: g("4×4 à châssis séparé", 2.65, [2, 4], [2, 5],
    { ...ROUTE, corps: "break", paf: 0.42, baie: 0.42, pb: 0.36, sommet: 0.4, chuteToit: 0.02, lunette: 0.12, nez: 0.605, capot: 0.655, bombeCapot: 0.006, ceintAv: 0.63, ceintAr: 0.64, pied: 0.65, queue: 0.64, caractAv: 0.50, caractAr: 0.52, garde: 0.29, releveAv: 0.08, releveAr: 0.10, aAv: 0.14, nAv: 5.5, aAr: 0.10, nAr: 6, reculNez: 0.02, reculBas: 0.05, reculQueue: 0, reculJupe: 0.02, rentre: 0.03, tumble: 0.12, epaule: 0.02, cintrePB: 0.04, cintreLun: 0.02, mCapot: 5.5, mToit: 6, mMalle: 6, bombeToit: 0.03, jeuArche: 0.085, elargAv: 0.05, elargAr: 0.05, evase: 0.03, custode: 0.06, penteCustode: 0.08, troisGlaces: true },
    { empattement: [0.58, 0.66], assiette: [0.92, 1.08], roue: [0.38, 0.46], avant: [0.36, 0.50], baie: [0.12, 0.25], pareBrise: [48, 68], pavillon: [0.62, 1.0], cellule: [0.62, 0.78], malle: [0.01, 0.05], nez: [0.56, 0.64], capot: [0.62, 0.69], ceintureAv: [0.60, 0.67], ceintureAr: [0.61, 0.68], queue: [0.60, 0.68], ailes: [0, 0.075] }),
  pickup: g("pick-up double cabine", 3.22, [4], [4, 5],
    { ...ROUTE, corps: "pickup", portes: 4, paf: 0.42, baie: 0.42, pb: 0.60, sommet: 0.45, finToit: -0.62, chuteToit: 0.03, lunette: 0.12, nez: 0.60, capot: 0.675, bombeCapot: 0.012, ceintAv: 0.645, ceintAr: 0.665, pied: 0.675, queue: 0.665, caractAv: 0.52, caractAr: 0.54, garde: 0.32, releveAv: 0.08, releveAr: 0.10, aAv: 0.22, nAv: 4.6, aAr: 0.12, nAr: 6, reculNez: 0.03, reculBas: 0.07, reculQueue: 0, reculJupe: 0.02, rentre: 0.035, tumble: 0.20, epaule: 0.028, cintrePB: 0.12, cintreLun: 0.03, mCapot: 4.4, mToit: 5, mMalle: 6, bombeAr: 0, jeuArche: 0.10, elargAv: 0.05, elargAr: 0.05, evase: 0.026, custode: 0.02, penteCustode: 0.15, troisGlaces: false },
    { empattement: [0.58, 0.65], assiette: [1.0, 1.12], roue: [0.41, 0.48], avant: [0.36, 0.48], baie: [0.10, 0.24], pareBrise: [36, 52], pavillon: [0.38, 0.52], cellule: [0.38, 0.50], malle: [0.24, 0.40], nez: [0.55, 0.64], capot: [0.64, 0.71], ceintureAv: [0.62, 0.68], ceintureAr: [0.63, 0.70], queue: [0.63, 0.70], ailes: [0, 0.06] }),
  pickupMonolithe: g("pick-up en tôle plane, profil en triangle", 3.64, [4], [4, 5],
    { ...ROUTE, corps: "break", portes: 4, paf: 0.42, baie: 0.02, pb: 1.48, sommet: 0.04, chuteToit: 0.02, lunette: 2.26, nez: 0.56, capot: 0.68, bombeCapot: 0, ceintAv: 0.635, ceintAr: 0.665, pied: 0.70, queue: 0.69, caractAv: 0.55, caractAr: 0.575, garde: 0.28, releveAv: 0.06, releveAr: 0.10, aAv: 0.12, nAv: 6, aAr: 0.08, nAr: 6, reculNez: 0.10, reculBas: 0.10, reculQueue: 0.02, reculJupe: 0.08, rentre: 0.09, rBas: 0.02, devers: 0.0, epaule: 0.02, tumble: 0.42, cintrePB: 0.02, cintreLun: 0.01, bombeAv: 0.012, bombeToit: 0.012, bombeAr: 0.012, mCapot: 7, mToit: 7, mMalle: 7, jeuArche: 0.09, elargAv: 0.012, elargAr: 0.012, evase: 0.01, custode: 0.55, penteCustode: 3.2, cadre: 0.05, troisGlaces: false },
    { empattement: [0.60, 0.66], assiette: [1.06, 1.20], roue: [0.44, 0.52], avant: [0.36, 0.48], baie: [-0.04, 0.10], pareBrise: [16, 26], pavillon: [0.08, 0.28], cellule: [0.68, 0.84], malle: [0.0, 0.05], nez: [0.50, 0.62], capot: [0.63, 0.72], ceintureAv: [0.60, 0.67], ceintureAr: [0.62, 0.70], queue: [0.65, 0.73], ailes: [0, 0.03] }),
  fourgonnette: g("fourgonnette de 4,4 m", 2.72, [2, 4], [2, 5],
    { ...ROUTE, corps: "fourgon", portes: 2, paf: 0.53, baie: 0.12, pb: 0.68, sommet: 0.6, chuteToit: 0.03, lunette: 0.14, nez: 0.49, capot: 0.615, ceintAv: 0.60, ceintAr: 0.615, pied: 0.63, queue: 0.62, caractAv: 0.46, caractAr: 0.49, garde: 0.17, tumble: 0.16, aAv: 0.36, nAv: 3.2, aAr: 0.14, nAr: 5, reculQueue: 0, reculJupe: 0.02, epaule: 0.025, rentre: 0.04, mToit: 5.4, cintrePB: 0.20, cintreLun: 0.03, jeuArche: 0.055, custode: 0.04, penteCustode: 0.12, elargAv: 0.008, elargAr: 0.008 },
    { empattement: [0.59, 0.66], assiette: [0.95, 1.08], roue: [0.33, 0.40], avant: [0.46, 0.58], baie: [0.0, 0.12], pareBrise: [36, 50], pavillon: [0.70, 0.95], cellule: [0.74, 0.88], malle: [0.005, 0.04], nez: [0.43, 0.54], capot: [0.58, 0.66], ceintureAv: [0.56, 0.64], ceintureAr: [0.57, 0.66], queue: [0.57, 0.67], ailes: [0, 0.02] }),
  fourgon: g("grand fourgon tôlé", 3.50, [2], [2, 3],
    { ...ROUTE, corps: "fourgon", portes: 2, paf: 0.44, baie: -0.06, pb: 0.66, sommet: 0.7, chuteToit: 0.02, lunette: 0.05, nez: 0.42, capot: 0.52, ceintAv: 0.505, ceintAr: 0.515, pied: 0.53, queue: 0.52, caractAv: 0.38, caractAr: 0.40, garde: 0.19, tumble: 0.05, aAv: 0.32, nAv: 3.4, aAr: 0.10, nAr: 6, reculQueue: 0, reculJupe: 0.02, epaule: 0.015, devers: 0.008, rentre: 0.03, mToit: 6.5, mMalle: 6, cintrePB: 0.18, cintreLun: 0.02, jeuArche: 0.06, custode: 0.02, penteCustode: 0.05, elargAv: 0.006, elargAr: 0.006 },
    { empattement: [0.58, 0.66], assiette: [0.76, 0.95], roue: [0.26, 0.34], avant: [0.38, 0.52], baie: [-0.06, 0.06], pareBrise: [48, 64], pavillon: [0.85, 1.12], cellule: [0.78, 0.90], malle: [0.003, 0.04], nez: [0.36, 0.48], capot: [0.48, 0.57], ceintureAv: [0.46, 0.55], ceintureAr: [0.47, 0.56], queue: [0.47, 0.57], ailes: [0, 0.015] }),
  coupe: g("coupé à moteur avant", 2.65, [2], [2, 4],
    { ...SPORT, corps: "tricorps", portes: 2, paf: 0.48, baie: 0.56, pb: 0.78, sommet: 0.34, finToit: -0.52, chuteToit: 0.05, lunette: 0.92, nez: 0.47, capot: 0.66, ceintAv: 0.635, ceintAr: 0.685, pied: 0.725, queue: 0.69, caractAv: 0.48, caractAr: 0.57, garde: 0.12, custode: 0.36, penteCustode: 1.2, bombeCapot: 0.018, reculNez: 0.13 },
    { empattement: [0.55, 0.62], assiette: [1.26, 1.56], roue: [0.46, 0.55], avant: [0.42, 0.54], baie: [0.16, 0.29], pareBrise: [24, 36], pavillon: [0.24, 0.40], cellule: [0.46, 0.58], malle: [0.06, 0.15], nez: [0.42, 0.53], capot: [0.63, 0.70], ceintureAv: [0.60, 0.67], ceintureAr: [0.65, 0.72], queue: [0.64, 0.74], ailes: [0, 0.055] }),
  muscle: g("muscle car à long capot", 2.75, [2], [2, 4],
    { ...SPORT, corps: "tricorps", portes: 2, paf: 0.43, baie: 0.70, pb: 0.66, sommet: 0.34, finToit: -0.44, chuteToit: 0.05, lunette: 0.78, nez: 0.535, capot: 0.675, ceintAv: 0.655, ceintAr: 0.695, pied: 0.735, queue: 0.715, caractAv: 0.50, caractAr: 0.58, garde: 0.13, aAv: 0.30, nAv: 4.0, aAr: 0.24, nAr: 4.2, reculNez: 0.05, reculQueue: 0.03, custode: 0.30, penteCustode: 1.1, mCapot: 4.2, bombeCapot: 0.02, tumble: 0.33 },
    { empattement: [0.56, 0.61], assiette: [1.32, 1.44], roue: [0.46, 0.54], avant: [0.38, 0.50], baie: [0.19, 0.30], pareBrise: [28, 44], pavillon: [0.28, 0.44], cellule: [0.42, 0.56], malle: [0.07, 0.17], nez: [0.50, 0.58], capot: [0.64, 0.71], ceintureAv: [0.62, 0.69], ceintureAr: [0.66, 0.73], queue: [0.67, 0.75], ailes: [0, 0.05] }),
  moteurArriere: g("coupé à moteur arrière, dos plongeant", 2.46, [2], [1, 4],
    { ...SPORT, corps: "bicorps", portes: 2, paf: 0.47, baie: 0.32, pb: 0.76, sommet: 0.26, finToit: -0.66, chuteToit: 0.05, lunette: 0.98, nez: 0.50, capot: 0.675, ceintAv: 0.645, ceintAr: 0.69, pied: 0.755, queue: 0.67, caractAv: 0.50, caractAr: 0.58, garde: 0.105, aAv: 0.55, nAv: 2.4, aAr: 0.48, nAr: 2.5, reculNez: 0.18, custode: 0.36, penteCustode: 1.4, bombeAv: 0.075, bombeCapot: 0.02, elargAv: 0.03, elargAr: 0.075, evase: 0.02, mCapot: 2.4, mToit: 3.4, mMalle: 2.6 },
    { empattement: [0.52, 0.57], assiette: [1.40, 1.66], roue: [0.50, 0.57], avant: [0.42, 0.54], baie: [0.10, 0.18], pareBrise: [24, 36], pavillon: [0.24, 0.40], cellule: [0.40, 0.60], malle: [0.07, 0.22], nez: [0.42, 0.55], capot: [0.64, 0.71], ceintureAv: [0.61, 0.68], ceintureAr: [0.65, 0.72], queue: [0.62, 0.73], ailes: [0.02, 0.09] }),
  supercar: g("supercar à moteur central", 2.68, [2], [2, 2],
    { ...SPORT, corps: "bicorps", portes: 2, paf: 0.51, baie: 0.18, pb: 0.92, sommet: 0.22, finToit: -0.84, chuteToit: 0.03, lunette: 1.02, nez: 0.47, capot: 0.675, ceintAv: 0.645, ceintAr: 0.70, pied: 0.765, queue: 0.745, caractAv: 0.49, caractAr: 0.60, garde: 0.105, aAv: 0.52, nAv: 2.8, aAr: 0.30, nAr: 3.4, reculNez: 0.20, reculBas: 0.02, custode: 0.30, penteCustode: 1.3, cintrePB: 0.28, elargAv: 0.035, elargAr: 0.055, evase: 0.018, pince: 0.028, bombeToit: 0.03, tumble: 0.42, cadre: 0.026, releveAr: 0.12, bombeCapot: 0.012 },
    { empattement: [0.55, 0.61], assiette: [1.50, 1.84], roue: [0.55, 0.62], avant: [0.46, 0.56], baie: [0.02, 0.14], pareBrise: [17, 27], pavillon: [0.20, 0.36], cellule: [0.40, 0.60], malle: [0.08, 0.22], nez: [0.40, 0.54], capot: [0.64, 0.73], ceintureAv: [0.61, 0.70], ceintureAr: [0.66, 0.75], queue: [0.68, 0.78], ailes: [0, 0.07] }),
  cabriolet: g("roadster ou cabriolet, capote baissée", 2.35, [2], [2, 4],
    { ...SPORT, corps: "cabriolet", portes: 2, paf: 0.49, baie: 0.50, pb: 0.56, sommet: 0.3, finToit: -0.42, chuteToit: 0.05, lunette: 0.42, nez: 0.49, capot: 0.675, ceintAv: 0.645, ceintAr: 0.69, pied: 0.73, queue: 0.69, caractAv: 0.49, caractAr: 0.57, garde: 0.12, aAv: 0.46, nAv: 2.6, aAr: 0.38, nAr: 2.8, reculNez: 0.13, elargAv: 0.024, elargAr: 0.034, bombeCapot: 0.018 },
    { empattement: [0.56, 0.61], assiette: [1.34, 1.62], roue: [0.44, 0.55], avant: [0.42, 0.54], baie: [0.18, 0.30], pareBrise: [30, 46], pavillon: [0.30, 0.48], cellule: [0.40, 0.56], malle: [0.08, 0.22], nez: [0.44, 0.54], capot: [0.64, 0.71], ceintureAv: [0.61, 0.69], ceintureAr: [0.65, 0.73], queue: [0.65, 0.75], ailes: [0, 0.05] }),
  barquette: g("deux places nue à ailes séparées", 2.23, [2], [2, 2],
    { ...SPORT, corps: "barquette", portes: 2, sommet: 0.3, chuteToit: 0.05, lunette: 0.425, reculBas: 0.07, mCapot: 3.2 },
    { empattement: [0.62, 0.74], assiette: [1.36, 1.66], roue: [0.50, 0.58], avant: [0.28, 0.50], baie: [0.24, 0.42], pareBrise: [40, 70], pavillon: [0.20, 0.50], cellule: [0.25, 0.50], malle: [0.08, 0.35], nez: [0.34, 0.50], capot: [0.50, 0.66], ceintureAv: [0.50, 0.66], ceintureAr: [0.52, 0.68], queue: [0.52, 0.68], ailes: [0, 0.14] }),
  miniClassique: g("mini populaire des années 60", 2.04, [2], [2, 4],
    { ...ROUTE, corps: "bicorps", portes: 2, paf: 0.50, baie: 0.18, pb: 0.36, sommet: 0.35, chuteToit: 0.035, lunette: 0.22, nez: 0.545, capot: 0.635, ceintAv: 0.62, ceintAr: 0.63, pied: 0.65, queue: 0.625, caractAv: 0.46, caractAr: 0.48, garde: 0.15, aAv: 0.20, nAv: 3.6, aAr: 0.16, nAr: 4, reculNez: 0.05, reculQueue: 0.02, reculJupe: 0.03, tumble: 0.22, cintrePB: 0.07, cintreLun: 0.05, elargAv: 0.012, elargAr: 0.012, custode: -0.02, penteCustode: 0.45, mCapot: 3.6, mToit: 4, bombeToit: 0.04, bombeAv: 0.035 },
    { empattement: [0.61, 0.68], assiette: [1.0, 1.12], roue: [0.35, 0.40], avant: [0.44, 0.58], baie: [0.04, 0.15], pareBrise: [48, 62], pavillon: [0.62, 0.88], cellule: [0.60, 0.76], malle: [0.01, 0.06], nez: [0.50, 0.59], capot: [0.60, 0.67], ceintureAv: [0.58, 0.65], ceintureAr: [0.59, 0.67], queue: [0.58, 0.67], ailes: [0, 0.025] }),
  berlinetteClassique: g("berlinette de rallye des années 60", 2.10, [2], [2, 2],
    { ...SPORT, corps: "bicorps", portes: 2, paf: 0.48, baie: 0.34, pb: 0.62, sommet: 0.24, finToit: -0.52, chuteToit: 0.05, lunette: 0.92, nez: 0.50, capot: 0.665, ceintAv: 0.645, ceintAr: 0.68, pied: 0.72, queue: 0.66, caractAv: 0.49, caractAr: 0.56, garde: 0.13, aAv: 0.46, nAv: 2.4, aAr: 0.32, nAr: 2.6, reculNez: 0.14, custode: 0.20, penteCustode: 1.1, bombeAv: 0.06, elargAv: 0.024, elargAr: 0.036, mCapot: 2.6, mToit: 3, mMalle: 2.6 },
    { empattement: [0.53, 0.60], assiette: [1.28, 1.46], roue: [0.48, 0.56], avant: [0.42, 0.56], baie: [0.10, 0.22], pareBrise: [26, 40], pavillon: [0.20, 0.40], cellule: [0.40, 0.59], malle: [0.06, 0.22], nez: [0.44, 0.55], capot: [0.63, 0.71], ceintureAv: [0.61, 0.69], ceintureAr: [0.64, 0.72], queue: [0.60, 0.72], ailes: [0, 0.05] }),
  coupeCarre: g("coupé anguleux à hayon des années 80", 2.40, [2], [2, 4],
    { ...ROUTE, corps: "bicorps", portes: 2, paf: 0.46, baie: 0.44, pb: 0.62, sommet: 0.36, chuteToit: 0.04, lunette: 0.70, nez: 0.52, capot: 0.66, bombeCapot: 0.006, ceintAv: 0.64, ceintAr: 0.67, pied: 0.715, queue: 0.69, caractAv: 0.49, caractAr: 0.54, garde: 0.13, aAv: 0.18, nAv: 4.6, aAr: 0.14, nAr: 5, reculNez: 0.05, reculQueue: 0.02, reculJupe: 0.04, tumble: 0.26, cintrePB: 0.08, cintreLun: 0.04, bombeAv: 0.02, bombeToit: 0.03, bombeAr: 0.02, mCapot: 5.5, mToit: 5.5, mMalle: 5, custode: -0.02, penteCustode: 0.8 },
    { empattement: [0.53, 0.59], assiette: [1.20, 1.38], roue: [0.43, 0.50], avant: [0.40, 0.52], baie: [0.13, 0.24], pareBrise: [30, 44], pavillon: [0.36, 0.80], cellule: [0.54, 0.74], malle: [0.01, 0.06], nez: [0.48, 0.58], capot: [0.63, 0.70], ceintureAv: [0.60, 0.68], ceintureAr: [0.63, 0.71], queue: [0.63, 0.73], ailes: [0, 0.06] }),
};

/** Type par carrosserie (circulation comprise), puis par modèle quand la carrosserie ne suffit pas. */
const TYPES_CARROSSERIE: Record<string, TypeCaisse> = { citadine: "citadine", compacte: "compacte", berline: "berline", coupe: "coupe", muscle: "muscle", rallye: "berline", gt3rs: "moteurArriere", supercar: "supercar", break: "break", suv: "suv", monospace: "monospace", cabriolet: "cabriolet", pickup: "pickup", fourgon: "fourgon", classique: "coupeCarre", "4x4": "franchisseur" };
const TYPES_MODELES: Record<string, TypeCaisse> = {
  puce: "cubique", electrique: "berlineFuyante", eclair_sr: "berlineFuyante", plaid: "berlineFuyante", taxi_elec: "berlineFuyante", fjord: "breakCarre", urus: "suvCoupe", eclair_y: "suvCoupe", foudre_x: "suvCoupe", monolithe: "pickupMonolithe",
  facteur: "fourgonnette", stingray: "supercar", criquet: "barquette", chamois: "miniClassique", berlinette: "berlinetteClassique", hachi: "coupeCarre", groupeb: "coupeCarre",
};
export function typeDe(m: Mesures): TypeCaisse { return TYPES_MODELES[m.signature ?? ""] ?? TYPES_MODELES[m.id] ?? TYPES_CARROSSERIE[m.carrosserie] ?? "compacte"; }

/** Écarts de silhouette relevés sur le modèle d'inspiration (hauteurs en fraction, longueurs en mètres réels). */
export const SILHOUETTES: Record<string, Silhouette> = {
  // Citadines
  colibri: { portes: 2, paf: 0.53, baie: 0.16, pb: 0.66, sommet: 0.40, chuteToit: 0.085, lunette: 0.40, nez: 0.50, capot: 0.63, bombeCapot: 0.03, ceintAv: 0.625, ceintAr: 0.65, pied: 0.66, queue: 0.635, aAv: 0.36, nAv: 2.4, aAr: 0.32, nAr: 2.6, bombeAv: 0.055, bombeToit: 0.07, mCapot: 2.6, mToit: 3.0, elargAv: 0.018, elargAr: 0.022, custode: -0.10, penteCustode: 0.8, tumble: 0.30 },
  libellule: { aAv: 0.26, nAv: 3.6, nez: 0.51, capot: 0.645, lunette: 0.34, elargAv: 0.022, elargAr: 0.026, custode: -0.14 },
  swift: { nez: 0.49, capot: 0.64, pb: 0.62, elargAv: 0.022, elargAr: 0.028 },
  luciole: { nez: 0.485, lunette: 0.44 },
  s16: { portes: 2, paf: 0.56, nez: 0.478, capot: 0.655, bombeCapot: 0.028, baie: 0.54, pb: 0.596, sommet: 0.40, finToit: 0.02, chuteToit: 0.035, lunette: 0.484, pied: 0.672, queue: 0.652, ceintAv: 0.628, ceintAr: 0.655, caractAv: 0.463, caractAr: 0.523, garde: 0.115, aAv: 0.335, nAv: 3.0, aAr: 0.36, nAr: 3.0, reculNez: 0.15, reculBas: 0.06, reculQueue: 0.07, reculJupe: 0.06, rentre: 0.08, rBas: 0.07, devers: 0.028, epaule: 0.045, tumble: 0.27, bombeAv: 0.045, bombeToit: 0.05, bombeAr: 0.04, mCapot: 3.0, mToit: 3.8, mMalle: 3.0, elargAv: 0.035, elargAr: 0.045, evase: 0.026, jeuArche: 0.052, pince: 0.028, custode: -0.13, penteCustode: 0.40 },
  // Compactes
  gti: { nez: 0.505, elargAv: 0.022, elargAr: 0.026, lunette: 0.40 },
  gti7: { nez: 0.505, elargAv: 0.016, elargAr: 0.02, lunette: 0.40 },
  mistral: { nez: 0.505, lunette: 0.40 },
  zephyr_r: { nez: 0.48, lunette: 0.62, elargAv: 0.03, elargAr: 0.034, custode: 0.0, queue: 0.69, pied: 0.70 },
  altair: { elargAv: 0.03, elargAr: 0.03, nez: 0.51 },
  // Berlines
  quadri: { baie: 0.60, pb: 0.76, elargAr: 0.026 },
  berline_l6: { baie: 0.60, pb: 0.76, custode: 0.36 },
  rallye: { baie: 0.42, pb: 0.74, finToit: -0.24, lunette: 0.58, paf: 0.52, elargAv: 0.026, elargAr: 0.026, evase: 0.018, pied: 0.70, queue: 0.69 },
  taxi_elec: { sommet: 0.5, finToit: -0.10, lunette: 0.78, custode: 0.38, capot: 0.64 },
  plaid: { finToit: -0.22, lunette: 0.98, elargAr: 0.028 },
  // Breaks, SUV
  avant_rs: { elargAv: 0.048, elargAr: 0.054, lunette: 0.42, custode: 0.12 },
  urus: { nez: 0.545, capot: 0.665, elargAv: 0.03, elargAr: 0.042, aAv: 0.34, nAv: 3.6, lunette: 0.60 },
  eclair_y: { nez: 0.47, capot: 0.64, chuteToit: 0.12 },
  foudre_x: { nez: 0.48, capot: 0.64, pb: 1.04, baie: 0.30, chuteToit: 0.11, lunette: 0.60 },
  mulet: { portes: 2, baie: 0.40, pb: 0.30, garde: 0.25 },
  // Coupés
  m4: { baie: 0.64, finToit: -0.40, lunette: 0.80, nez: 0.505, capot: 0.665, nAv: 3.6, custode: 0.34 },
  godai: { baie: 0.58, nez: 0.51, nAv: 3.6, aAv: 0.34, custode: 0.26 },
  kitsune_370: { baie: 0.62, pb: 0.70, nez: 0.50, lunette: 1.02, finToit: -0.50, elargAv: 0.035, elargAr: 0.05, queue: 0.66, reculQueue: 0.08, aAr: 0.36 },
  kitsune_240: { baie: 0.68, pb: 0.54, finToit: -0.36, chuteToit: 0.06, lunette: 0.98, nez: 0.50, capot: 0.645, bombeCapot: 0.03, ceintAv: 0.625, ceintAr: 0.655, pied: 0.68, queue: 0.62, elargAv: 0.018, elargAr: 0.022, tumble: 0.32, reculNez: 0.08, aAv: 0.26, aAr: 0.24, garde: 0.14, custode: 0.24 },
  kitsune: { baie: 0.66, pb: 0.72, nez: 0.49, lunette: 0.98 },
  gransport: { baie: 0.76, pb: 0.74, finToit: -0.46, lunette: 0.94, nez: 0.45, pince: 0.02 },
  sterling: { baie: 0.70, pb: 0.74, finToit: -0.50, nez: 0.47, pince: 0.02 },
  bronco68: { baie: 0.70, pb: 0.48, finToit: -0.36, lunette: 0.98, chuteToit: 0.04, nez: 0.56, elargAv: 0.014, elargAr: 0.02, custode: 0.02, aAv: 0.18, nAv: 5, aAr: 0.14, reculNez: 0.0, pied: 0.70, queue: 0.69 },
  vipere: { nez: 0.55, capot: 0.68, aAv: 0.26, nAv: 4.6 },
  groupeb: { lunette: 0.42, elargAv: 0.05, elargAr: 0.05, evase: 0.03, pied: 0.70, queue: 0.67 },
  criquet: { corps: "barquette", paf: 0.40, nez: 0.42, capot: 0.62, bombeCapot: 0.01, baie: 0.86, pb: 0.10, finToit: -0.30, pied: 0.655, queue: 0.645, ceintAv: 0.595, ceintAr: 0.605, caractAv: 0.40, caractAr: 0.40, garde: 0.12, elargAv: 0, elargAr: 0, evase: 0, pince: 0.56, aAv: 0.16, nAv: 2.0, aAr: 0.06, nAr: 4, reculNez: 0.05, rentre: 0.012, devers: 0.006, epaule: 0.012, rBas: 0.03, tumble: 0.12, bombeAv: 0.045, bombeToit: 0.02, bombeAr: 0.02, cintrePB: 0.02, cintreLun: 0, releveAv: 0.03, releveAr: 0.02 },
  // Moteur arrière et central
  // Dos en goutte d'eau : habitacle reculé, lunette jusqu'à la grille moteur, poupe courte, basse et ronde.
  gt3rs: { paf: 0.50, baie: 0.36, pb: 0.74, finToit: -0.50, chuteToit: 0.06, lunette: 1.10, pied: 0.70, queue: 0.60, reculQueue: 0.16, aAr: 0.56, bombeAr: 0.08 },
  endurance: { paf: 0.50, baie: 0.36, pb: 0.74, finToit: -0.50, chuteToit: 0.06, lunette: 1.10, pied: 0.70, queue: 0.60, reculQueue: 0.16, aAr: 0.56, bombeAr: 0.08, elargAr: 0.075 },
  heritage: { paf: 0.46, baie: 0.28, pb: 0.56, finToit: -0.54, chuteToit: 0.06, lunette: 1.02, nez: 0.52, capot: 0.655, ceintAv: 0.645, ceintAr: 0.675, pied: 0.69, queue: 0.60, reculQueue: 0.14, reculNez: 0.13, aAv: 0.44, aAr: 0.50, bombeAv: 0.085, bombeAr: 0.08, elargAv: 0.03, elargAr: 0.06, tumble: 0.34 },
  stingray: { baie: 0.22, pb: 0.90, lunette: 1.0, nez: 0.48 },
  tempete: { nez: 0.45, baie: 0.10, pb: 1.02, nAv: 3.8 },
  // Coin tendu : nez au ras du sol, capot et pare-brise presque dans le même plan, poupe haute et tronquée.
  eclair_r2: { nez: 0.415, capot: 0.655, reculNez: 0.14, aAv: 0.34, nAv: 3.6, bombeCapot: 0.004, baie: 0.10, pb: 1.02, finToit: -0.98, lunette: 1.02, aAr: 0.22, nAr: 4.2, reculQueue: 0.02, elargAv: 0.03, elargAr: 0.05, epaule: 0.06, custode: 0.2, bombeToit: 0.022 },
  absolue: { nez: 0.50, paf: 0.50 },
  // Lignes tendues : nez plongeant et rond, ailes avant plus hautes que le capot, hanches marquées, malle courte.
  brise: { paf: 0.46, nez: 0.455, reculNez: 0.17, capot: 0.665, bombeCapot: 0.026, elargAv: 0.040, elargAr: 0.052, ceintAv: 0.635, ceintAr: 0.70, queue: 0.67, tumble: 0.42, epaule: 0.055, releveAr: 0.11, reculQueue: 0.08 },
  riviera: { paf: 0.43, baie: 0.47, pb: 0.70, finToit: -0.52, lunette: 0.62, nez: 0.51, nAv: 3 },
};

const HAUTEURS = ["nez", "capot", "pied", "queue", "ceintAv", "ceintAr", "caractAv", "caractAr"] as const;
/** Applique le gabarit et les écarts du modèle à une silhouette : hauteurs ramenées en mètres, longueurs à l'échelle de l'empattement. */
export function gabarier(m: Mesures, t: Trace): Trace {
  const G = GABARITS[typeDe(m)], k = m.emp / G.emp, f: Silhouette = { ...G.forme };
  for (const c of ["baie", "pb", "sommet", "finToit", "lunette", "custode"] as const) if (f[c] !== undefined) f[c] = f[c]! * k;
  Object.assign(t, f, SILHOUETTES[m.signature ?? ""] ?? SILHOUETTES[m.id] ?? {});
  for (const c of HAUTEURS) t[c] *= m.h;
  return borner(m, t);
}

const serrer = (x: number, [a, b]: Borne) => Math.min(b, Math.max(a, x));
/** Ramène dans les bornes du type les cotes qui en sortent : un modèle mal décrit reste une voiture plausible. */
export function borner(m: Mesures, t: Trace): Trace {
  const G = GABARITS[typeDe(m)], b = G.bornes;
  if (!G.portes.includes(t.portes)) t.portes = G.portes[0];
  t.paf = serrer(t.paf, b.avant); t.baie = serrer(t.baie, [b.baie[0] * m.emp, b.baie[1] * m.emp]);
  t.nez = serrer(t.nez, [b.nez[0] * m.h, b.nez[1] * m.h]); t.capot = serrer(t.capot, [b.capot[0] * m.h, b.capot[1] * m.h]);
  t.ceintAv = serrer(t.ceintAv, [b.ceintureAv[0] * m.h, b.ceintureAv[1] * m.h]); t.ceintAr = serrer(t.ceintAr, [b.ceintureAr[0] * m.h, b.ceintureAr[1] * m.h]);
  t.queue = serrer(t.queue, [b.queue[0] * m.h, b.queue[1] * m.h]);
  t.elargAv = serrer(t.elargAv, [0, b.ailes[1] * m.l]); t.elargAr = serrer(t.elargAr, [0, b.ailes[1] * m.l]);
  const dy = m.h - 0.03 - t.capot, rad = Math.PI / 180;
  t.pb = serrer(t.pb, [dy / Math.tan(b.pareBrise[1] * rad), dy / Math.tan(b.pareBrise[0] * rad)]);
  return t;
}

/** Proportions d'une voiture tracée. */
export function proportions(m: Mesures, t: Trace, c: Cotes): Proportions {
  return {
    empattement: m.emp / m.L, assiette: m.l / m.h, roue: (2 * m.r) / m.h, avant: (c.zEssAv - c.zAv) / (m.L - m.emp),
    baie: (c.zBaie - c.zEssAv) / m.emp, pareBrise: (Math.atan2(m.h - 0.03 - t.capot, c.zHaut - c.zBaie) * 180) / Math.PI,
    pavillon: (c.zFin - c.zHaut) / m.emp, cellule: (c.zPied - c.zBaie) / m.L, malle: (c.zAr - c.zPied) / m.L,
    nez: t.nez / m.h, capot: t.capot / m.h, ceintureAv: t.ceintAv / m.h, ceintureAr: t.ceintAr / m.h, queue: t.queue / m.h, ailes: Math.max(t.elargAv, t.elargAr) / m.l,
  };
}

/** Contrôle de cohérence : liste, en clair, tout ce qui sort du gabarit. Vide = conforme. */
export function controler(m: Mesures, t: Trace, c: Cotes, places?: number): string[] {
  const type = typeDe(m), G = GABARITS[type], p = proportions(m, t, c), out: string[] = [];
  for (const k of Object.keys(G.bornes) as (keyof Proportions)[]) {
    const [a, b] = G.bornes[k];
    if (p[k] < a - 0.004 * Math.max(1, Math.abs(a)) || p[k] > b + 0.004 * Math.max(1, Math.abs(b))) out.push(`${k} ${p[k].toFixed(3)} hors de [${a} ; ${b}]`);
  }
  if (!G.portes.includes(t.portes)) out.push(`${t.portes} portes pour un type « ${type} »`);
  if (places !== undefined && (places < G.places[0] || places > G.places[1])) out.push(`${places} places pour un type « ${type} » (${G.places[0]} à ${G.places[1]})`);
  if (c.zFin <= c.zHaut || c.zPied <= c.zFin || c.zBaie <= c.zAv) out.push("lignes de profil dans le désordre");
  if (t.ceintAr < t.ceintAv - 0.02) out.push("ceinture qui descend vers l'arrière");
  return out;
}
