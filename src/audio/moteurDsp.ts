// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Synthèse moteur 4 temps et 2 temps (calcul DSP et AudioWorklet).
 * Combine impulsions d'allumage aux angles réels (720°), ordres harmoniques,
 * souffle d'échappement, pétarades à la décélération et rupteur.
 */
import type { TypeSonMoteur } from "../physique/vehicule.ts";
import { voixDe } from "./voix.ts";

export interface ProfilMoteur {
  angles: number[];         // angles d'allumage en degrés [0..720)
  poids: number[];          // pondération par cylindre (asymétrie bancs / collecteurs)
  freqDebut: number;        // fréquence d'attaque chaude du pot (Hz)
  freqPot: number;          // résonance grave du silencieux (Hz)
  decay: number;            // amortissement de l'impulsion (1/s) : bas = rond & long ("poum")
  h2: number;               // harmonique 2× de la chambre d'échappement (corps)
  h3: number;               // harmonique 3× modulée par la charge (mordant)
  pulseGain: number;        // niveau de la couche impulsionnelle
  ordres: number[];         // ordres sinusoïdaux continus (par tour de vilebrequin)
  ordresGain: number[];     // niveaux relatifs des ordres
  harmoniqueGain: number;   // niveau global de la couche harmonique
  souffle: number;          // bruit grave doux (< 340 Hz) pour le réalisme d'air
  bodyHz: number;           // formant grave EQ
  bodyDb: number;
  barkHz: number;           // formant médium EQ
  barkDb: number;
  /** Part du niveau gardée au ralenti (1 par défaut), rendue en entier à deux fois ce régime : petits moteurs bien insonorisés. */
  discret?: number;
  cutoffBase: number;       // coupure passe-bas au ralenti (Hz)
  cutoffMax: number;        // coupure passe-bas à pleine charge / haut régime (Hz)
  pop: number;              // pétarades à la décélération (0..1)
  gain: number;             // normalisation de sortie
  /** Claquement d'injection diesel (0 = aucun) : bruit bref à chaque combustion, dominant au ralenti. */
  claque?: number;
  /** Arbre à cames pointu : inégalité des explosions au ralenti, qui s'efface dans les tours (0 = aucune). */
  cames?: number;
  /** Vitesse de chute de la hauteur d'un coup, 1/s (16 par défaut) : rapide = coup sec et rond, « poum ». */
  chute?: number;
  /** Coups détachés : extinction minimale par intervalle entre deux explosions, pour que chaque « poum » reste séparé dans les tours. */
  detache?: number;
  /** Gros V-twin à maneton unique : au ralenti le vilebrequin file entre les deux explosions puis peine avant la suivante (0 à 0,4), « po-ta-to… po-ta-to ». */
  boiterie?: number;
  /** Deux temps : début et fin de l'entrée dans la plage de puissance, en part du rupteur. En dessous le moteur sonne creux, au-dessus il hurle. */
  bande?: [number, number];
  /** Deux temps : part de combustions ratées au ralenti et gaz coupés, le « ring-ding-ding ». */
  rate?: number;
  /** Rugosité des gaz d'échappement : bouffée de bruit (350 à 2 200 Hz environ) à chaque explosion, et fréquence qui flotte. Donne l'air et le mordant (0 = aucune). */
  grain?: number;
  /** Bruit d'admission à l'ouverture des gaz, plus fort dans les tours (0 = aucun). */
  admission?: number;
  /** Admission de carburateurs filtrée dans le médium chaud, non écrasée à haut régime ; atténue les impulsions normales en montant (0 = aucun). */
  carbus?: number;
  /** Timbre métallique : le front raide de chaque onde fait parler les tubes (deux bosses larges autour de `metalHz`). Calé sur le moteur, sans bruit ni note tenue (0 = aucun). */
  metal?: number;
  /** Coup de gaz au rétrogradage, 0 à 1 : le moteur chante en montant au régime du rapport inférieur (`talon.ts`). */
  talon?: number;
  /** Durée du coup de gaz (s) : brève avec un double embrayage, ample au talon-pointe. */
  talonDuree?: number;
  /** Part de la voix gardée gaz coupés, 0 à 1 : au frein moteur, un grand moteur continue de chanter au lieu de s'étouffer. */
  chant?: number;
  metalHz?: number;
  /** Part du rupteur à partir de laquelle l'éclat métallique apparaît progressivement. */
  metalSeuil?: number;
  /** Second profil de cames : part du rupteur où il s'engage gaz ouverts. En dessous le moteur est sage ; au-dessus il respire d'un coup, sa voix s'ouvre et durcit. */
  came?: number;
  electrique?: boolean;
  elecFreq?: number;
  /** Assise vibrante : chaque explosion ébranle une masse accordée sur `basseHz` (30 à 60 Hz). C'est ce qu'on sent dans la selle, et ce que rend un caisson ou un dosseret vibrant. */
  basse?: number;
  basseHz?: number;
  /**
   * Vie de la voix, 0 à 1. Sans elle, chaque cycle répète le précédent dans les tours et le timbre monte d'un bloc avec le régime, comme un orgue. Avec elle :
   *  - le niveau et la phase de chaque ordre, l'éclat et le régime errent lentement, chacun de leur côté (quelques hertz), car deux combustions ne sont jamais pareilles ;
   *  - chaque ordre traverse les résonances de la ligne d'échappement, fixes en hertz (`ligne`) : il gonfle et s'efface à son tour pendant la montée ;
   *  - les ordres des collecteurs se dévoilent avec les gaz : la charge change le timbre, pas seulement le volume.
   * Aucun bruit ajouté. Dosage par architecture : `VIE`. Mesure : `outils/vieSon.ts`.
   */
  vie?: number;
  /* Le joueur entendait le « robot » surtout gaz ouverts : l'onde, toujours identique, y est écrêtée et ses harmoniques se figent à +9 dB. La vie grandit donc avec les gaz. */
  /** Écart entre deux résonances de la ligne d'échappement (Hz), selon sa longueur. */
  ligne?: number;
}

const PROFILS_BASE: Record<TypeSonMoteur, ProfilMoteur> = {
  mono: {
    angles: [0], poids: [1],
    freqDebut: 118, freqPot: 62, decay: 18, h2: 0.24, h3: 0.08, pulseGain: 0.95,
    ordres: [0.5, 1.0, 1.5, 2.0], ordresGain: [0.42, 0.34, 0.14, 0.08], harmoniqueGain: 0.18,
    souffle: 0.08,
    bodyHz: 86, bodyDb: 6.5, barkHz: 320, barkDb: 2.0,
    cutoffBase: 360, cutoffMax: 1250, pop: 0.72, gain: 0.85,
  },
  twin: {
    // Calage à 270° : les deux explosions s'annulent à l'ordre 2, celui d'un 4 cylindres. Le chant continu suit 1 et 1,5, et 2,5 pour le mordant ;
    // une note à l'ordre 2 s'entendrait comme un 4 cylindres posé par-dessus.
    angles: [0, 270], poids: [1.0, 0.94],
    freqDebut: 145, freqPot: 82, decay: 25, h2: 0.26, h3: 0.10, pulseGain: 0.82,
    ordres: [0.5, 1.0, 1.5, 2.5], ordresGain: [0.30, 0.45, 0.20, 0.10], harmoniqueGain: 0.12, detache: 1.6, chute: 34,
    souffle: 0.08,
    bodyHz: 105, bodyDb: 5.5, barkHz: 480, barkDb: 2.5,
    cutoffBase: 440, cutoffMax: 1750, pop: 0.48, gain: 0.82,
  },
  vtwin: {
    angles: [0, 315], poids: [1.08, 0.88],
    freqDebut: 105, freqPot: 56, decay: 20, h2: 0.24, h3: 0.07, pulseGain: 0.98,
    ordres: [0.5, 1.0, 1.5, 2.0], ordresGain: [0.46, 0.38, 0.12, 0.08], harmoniqueGain: 0.20,
    souffle: 0.07,
    bodyHz: 78, bodyDb: 7.5, barkHz: 290, barkDb: 2.0,
    cutoffBase: 340, cutoffMax: 1200, pop: 0.78, gain: 0.86,
  },
  triple: {
    angles: [0, 240, 480], poids: [1.0, 0.97, 1.03],
    freqDebut: 185, freqPot: 108, decay: 30, h2: 0.24, h3: 0.12, pulseGain: 0.68,
    ordres: [1.0, 1.5, 3.0, 4.5], ordresGain: [0.16, 0.48, 0.34, 0.14], harmoniqueGain: 0.34,
    souffle: 0.08,
    bodyHz: 135, bodyDb: 4.0, barkHz: 740, barkDb: 3.5,
    cutoffBase: 540, cutoffMax: 2450, pop: 0.45, gain: 0.76,
  },
  i4: {
    angles: [0, 180, 360, 540], poids: [1.0, 0.97, 1.02, 0.96],
    freqDebut: 195, freqPot: 112, decay: 32, h2: 0.22, h3: 0.12, pulseGain: 0.56,
    ordres: [1.0, 2.0, 4.0, 6.0], ordresGain: [0.14, 0.52, 0.32, 0.12], harmoniqueGain: 0.38,
    souffle: 0.07,
    bodyHz: 145, bodyDb: 3.5, barkHz: 860, barkDb: 3.5,
    cutoffBase: 580, cutoffMax: 2800, pop: 0.30, gain: 0.74,
  },
  cp4: {
    // 4 en ligne crossplane 270°-180°-90°-180°
    angles: [0, 270, 450, 540], poids: [1.14, 0.88, 1.08, 0.92],
    freqDebut: 158, freqPot: 86, decay: 26, h2: 0.30, h3: 0.14, pulseGain: 0.84,
    ordres: [0.5, 1.0, 2.0, 4.0], ordresGain: [0.28, 0.46, 0.34, 0.18], harmoniqueGain: 0.36,
    souffle: 0.08,
    bodyHz: 108, bodyDb: 6.5, barkHz: 780, barkDb: 4.5,
    cutoffBase: 480, cutoffMax: 3150, pop: 0.78, gain: 0.76,
  },
  v4: {
    // V4 90° à allumages groupés
    angles: [0, 90, 290, 380], poids: [1.10, 0.94, 1.08, 0.92],
    freqDebut: 172, freqPot: 96, decay: 29, h2: 0.30, h3: 0.16, pulseGain: 0.78,
    ordres: [1.0, 2.0, 3.0, 4.0], ordresGain: [0.24, 0.54, 0.28, 0.22], harmoniqueGain: 0.44,
    souffle: 0.08,
    bodyHz: 118, bodyDb: 5.5, barkHz: 940, barkDb: 5.0,
    cutoffBase: 520, cutoffMax: 3500, pop: 0.84, gain: 0.74,
  },
  boxer: {
    angles: [0, 165, 360, 525], poids: [1.18, 0.72, 1.12, 0.74],
    freqDebut: 135, freqPot: 72, decay: 24, h2: 0.28, h3: 0.11, pulseGain: 0.84,
    ordres: [0.5, 1.0, 2.0, 3.0], ordresGain: [0.34, 0.44, 0.28, 0.12], harmoniqueGain: 0.26,
    souffle: 0.09,
    bodyHz: 96, bodyDb: 6.5, barkHz: 460, barkDb: 3.0,
    cutoffBase: 420, cutoffMax: 1850, pop: 0.84, gain: 0.78,
  },
  l6: {
    angles: [0, 120, 240, 360, 480, 600], poids: [1.0, 0.99, 1.01, 0.99, 1.01, 0.99],
    // Équilibre parfait : presque pas d'ordre 1,5, un chant lisse sur les ordres 3, 6 et 9 qui s'éclaircit en montant
    freqDebut: 182, freqPot: 108, decay: 34, h2: 0.18, h3: 0.08, pulseGain: 0.44,
    ordres: [1.5, 3.0, 6.0, 9.0], ordresGain: [0.07, 0.60, 0.36, 0.17], harmoniqueGain: 0.47,
    souffle: 0.05,
    bodyHz: 132, bodyDb: 4.0, barkHz: 920, barkDb: 4.0,
    cutoffBase: 540, cutoffMax: 2900, pop: 0.26, gain: 0.72,
  },
  flat6: {
    angles: [0, 120, 240, 360, 480, 600], poids: [1.12, 0.88, 1.09, 0.90, 1.13, 0.87],
    // Deux trois-cylindres opposés à collecteurs courts : râpe métallique (ordres 4,5 et 9), souffle, hurlement dans les tours
    freqDebut: 212, freqPot: 122, decay: 37, h2: 0.30, h3: 0.22, pulseGain: 0.56,
    ordres: [1.5, 3.0, 4.5, 9.0], ordresGain: [0.28, 0.44, 0.44, 0.22], harmoniqueGain: 0.47,
    souffle: 0.12,
    bodyHz: 142, bodyDb: 3.5, barkHz: 1240, barkDb: 6.0,
    cutoffBase: 620, cutoffMax: 3850, pop: 0.68, gain: 0.72,
  },
  v8: {
    // V8 américain : vilebrequin en croix, bancs séparés (G D D G D G G D), gros cylindres et arbre à cames pointu. Glouglou inégal au ralenti, grondement ensuite.
    angles: [0, 90, 180, 270, 360, 450, 540, 630], poids: [1.28, 0.58, 0.64, 1.20, 0.60, 1.26, 1.14, 0.66],
    freqDebut: 104, freqPot: 53, decay: 18, h2: 0.34, h3: 0.10, pulseGain: 0.94,
    ordres: [0.5, 1.5, 2.5, 4.0], ordresGain: [0.40, 0.42, 0.26, 0.20], harmoniqueGain: 0.29,
    souffle: 0.09, cames: 0.30,
    bodyHz: 76, bodyDb: 8.0, barkHz: 310, barkDb: 4.0,
    cutoffBase: 370, cutoffMax: 1700, pop: 0.80, gain: 0.74,
  },
  v8turbo: {
    // V8 allemand : même vilebrequin en croix, mais deux turbos dans le V et des lignes reliées. Basse pleine et régulière, feutrée, puis grognement serré et pétarades.
    angles: [0, 90, 180, 270, 360, 450, 540, 630], poids: [1.10, 0.86, 0.90, 1.08, 0.87, 1.10, 1.06, 0.89],
    freqDebut: 132, freqPot: 70, decay: 28, h2: 0.30, h3: 0.15, pulseGain: 0.72,
    ordres: [1.5, 2.5, 4.0, 8.0], ordresGain: [0.22, 0.20, 0.56, 0.16], harmoniqueGain: 0.40,
    souffle: 0.08,
    bodyHz: 98, bodyDb: 6.0, barkHz: 500, barkDb: 3.5,
    cutoffBase: 420, cutoffMax: 2250, pop: 0.92, gain: 0.74,
  },
  v8plat: {
    // V8 italien, vilebrequin plat : deux 4 cylindres qui hurlent, allumage parfaitement régulier, sans glouglou
    angles: [0, 90, 180, 270, 360, 450, 540, 630], poids: [1.05, 0.95, 1.05, 0.95, 1.05, 0.95, 1.05, 0.95],
    freqDebut: 214, freqPot: 130, decay: 39, h2: 0.26, h3: 0.19, pulseGain: 0.48,
    ordres: [2.0, 4.0, 6.0, 8.0], ordresGain: [0.26, 0.58, 0.30, 0.24], harmoniqueGain: 0.54,
    souffle: 0.08,
    bodyHz: 152, bodyDb: 3.5, barkHz: 1260, barkDb: 6.0,
    cutoffBase: 660, cutoffMax: 3950, pop: 0.78, gain: 0.70,
  },
  v10: {
    angles: [0, 72, 144, 216, 288, 360, 432, 504, 576, 648],
    poids: [1.08, 0.90, 1.05, 0.92, 1.07, 0.91, 1.06, 0.93, 1.04, 0.92],
    freqDebut: 210, freqPot: 135, decay: 38, h2: 0.24, h3: 0.14, pulseGain: 0.50,
    ordres: [2.5, 5.0, 7.5, 10.0], ordresGain: [0.28, 0.52, 0.26, 0.14], harmoniqueGain: 0.48,
    souffle: 0.08,
    bodyHz: 155, bodyDb: 3.5, barkHz: 1220, barkDb: 4.5,
    cutoffBase: 680, cutoffMax: 3600, pop: 0.72, gain: 0.68,
  },
  v6: {
    // Deux bancs de trois : allumage régulier à 120°, mais bancs inégaux ; l'ordre 1,5 domine, d'où un grain rauque et nasillard
    angles: [0, 120, 240, 360, 480, 600], poids: [1.22, 0.74, 1.17, 0.78, 1.20, 0.74],
    freqDebut: 142, freqPot: 82, decay: 26, h2: 0.32, h3: 0.16, pulseGain: 0.68,
    ordres: [1.5, 3.0, 4.5, 7.5], ordresGain: [0.56, 0.34, 0.32, 0.12], harmoniqueGain: 0.37,
    souffle: 0.08,
    bodyHz: 102, bodyDb: 5.5, barkHz: 570, barkDb: 5.0,
    cutoffBase: 460, cutoffMax: 2300, pop: 0.50, gain: 0.74,
  },
  v6etroit: {
    // V6 étroit à 15° : ordre 3 et multiples dominants, légère irrégularité d'angles et de conduits, grave chaud puis chant légèrement métallique.
    angles: [0, 123, 240, 363, 480, 603], poids: [1.11, 0.89, 1.09, 0.91, 1.10, 0.90],
    freqDebut: 158, freqPot: 84, decay: 29, h2: 0.28, h3: 0.14, pulseGain: 0.62,
    ordres: [1.5, 3.0, 4.5, 6.0], ordresGain: [0.22, 0.56, 0.24, 0.30], harmoniqueGain: 0.44,
    souffle: 0.08, grain: 0.38, admission: 0.14, metal: 1.25, metalHz: 1080,
    bodyHz: 112, bodyDb: 5.5, barkHz: 780, barkDb: 4.5,
    cutoffBase: 500, cutoffMax: 2400, pop: 0.34, gain: 0.74,
  },
  l5: {
    // 5 en ligne, un allumage tous les 144° : l'ordre 2,5 et son battement font la voix des groupe B
    angles: [0, 144, 288, 432, 576], poids: [1.10, 0.92, 1.06, 0.88, 1.04],
    freqDebut: 168, freqPot: 98, decay: 27, h2: 0.30, h3: 0.17, pulseGain: 0.70,
    ordres: [0.5, 2.5, 5.0, 7.5], ordresGain: [0.20, 0.60, 0.30, 0.16], harmoniqueGain: 0.44,
    souffle: 0.08,
    bodyHz: 122, bodyDb: 5.0, barkHz: 700, barkDb: 5.5,
    cutoffBase: 500, cutoffMax: 2700, pop: 0.86, gain: 0.72,
  },
  v12: {
    angles: [0, 60, 120, 180, 240, 300, 360, 420, 480, 540, 600, 660],
    poids: [1.03, 0.98, 1.02, 0.97, 1.03, 0.98, 1.02, 0.98, 1.03, 0.97, 1.02, 0.98],
    freqDebut: 238, freqPot: 152, decay: 44, h2: 0.18, h3: 0.10, pulseGain: 0.36,
    ordres: [3.0, 6.0, 9.0, 12.0], ordresGain: [0.40, 0.56, 0.24, 0.14], harmoniqueGain: 0.56,
    souffle: 0.06,
    bodyHz: 172, bodyDb: 3.5, barkHz: 1420, barkDb: 5.0,
    cutoffBase: 720, cutoffMax: 4200, pop: 0.56, gain: 0.66,
  },
  w16: {
    // Seize cylindres et quatre turbos : grondement épais, étouffé, sans éclat
    angles: Array.from({ length: 16 }, (_, i) => i * 45), poids: [1.12, 0.86, 1.0, 0.92, 1.1, 0.84, 1.02, 0.9, 1.12, 0.86, 1.0, 0.92, 1.1, 0.84, 1.02, 0.9],
    freqDebut: 124, freqPot: 70, decay: 34, h2: 0.24, h3: 0.08, pulseGain: 0.56,
    ordres: [1.0, 2.0, 4.0, 8.0], ordresGain: [0.26, 0.34, 0.50, 0.22], harmoniqueGain: 0.42,
    souffle: 0.16,
    bodyHz: 92, bodyDb: 6.5, barkHz: 460, barkDb: 2.5,
    cutoffBase: 420, cutoffMax: 1900, pop: 0.40, gain: 0.72,
  },
  diesel: {
    // Auto-allumage : « tac-tac-tac » sec et inégal au ralenti, grondement plein en charge, régime bas, aucun retour de flamme
    angles: [0, 180, 360, 540], poids: [1.22, 0.80, 1.08, 0.74],
    freqDebut: 168, freqPot: 62, decay: 40, h2: 0.44, h3: 0.34, pulseGain: 0.92,
    ordres: [0.5, 1.0, 2.0, 4.0], ordresGain: [0.20, 0.20, 0.46, 0.20], harmoniqueGain: 0.24,
    souffle: 0.16, claque: 0.85,
    bodyHz: 84, bodyDb: 6.0, barkHz: 900, barkDb: 4.5,
    cutoffBase: 1700, cutoffMax: 2100, pop: 0, gain: 0.72,
  },
  boxer2: {
    // Flat-twin : un allumage par tour, très régulier, souffle sourd
    angles: [0, 360], poids: [1.05, 0.95],
    freqDebut: 128, freqPot: 70, decay: 23, h2: 0.24, h3: 0.09, pulseGain: 0.92,
    ordres: [0.5, 1.0, 2.0, 3.0], ordresGain: [0.14, 0.56, 0.24, 0.10], harmoniqueGain: 0.22,
    souffle: 0.10,
    bodyHz: 94, bodyDb: 6.5, barkHz: 410, barkDb: 2.5,
    cutoffBase: 390, cutoffMax: 1650, pop: 0.44, gain: 0.84,
  },
  ltwin: {
    // V à 90° : allumages à 270° puis 450°, gros pistons et réponse sèche
    angles: [0, 270], poids: [1.12, 0.96],
    freqDebut: 136, freqPot: 74, decay: 27, h2: 0.34, h3: 0.17, pulseGain: 1.0,
    ordres: [0.5, 1.0, 1.5, 2.5], ordresGain: [0.40, 0.42, 0.24, 0.12], harmoniqueGain: 0.14, detache: 1.6, chute: 34,
    souffle: 0.08,
    bodyHz: 98, bodyDb: 7.0, barkHz: 560, barkDb: 4.5,
    cutoffBase: 430, cutoffMax: 2150, pop: 0.82, gain: 0.84,
  },
  mono2t: {
    // Deux temps : une explosion par tour, chambre de détente au timbre nasillard, vide en bas puis d'un coup plein
    angles: [0, 360], poids: [1, 1],
    freqDebut: 370, freqPot: 260, decay: 78, h2: 0.38, h3: 0.08, pulseGain: 0.86,
    // Le fondamental reste discret : une tronçonneuse s'entend par ses harmoniques, un ronflement en dessous ferait croire à un second moteur.
    ordres: [1.0, 2.0, 3.0, 4.0], ordresGain: [0.10, 0.36, 0.34, 0.24], harmoniqueGain: 0.24, metal: 0.4, metalHz: 900,
    souffle: 0.05, claque: 0.16, grain: 1.0, admission: 0.3, bande: [0.58, 0.74], rate: 0.42, chute: 40,
    bodyHz: 330, bodyDb: 2.5, barkHz: 900, barkDb: 2.5,
    cutoffBase: 950, cutoffMax: 3300, pop: 0, gain: 0.72,
  },
  vtwin2t: {
    // V à 90° deux temps : deux explosions rapprochées par tour, plus dense et plus rauque que le mono
    angles: [0, 90, 360, 450], poids: [1.06, 0.94, 1.06, 0.94],
    freqDebut: 340, freqPot: 238, decay: 84, h2: 0.37, h3: 0.09, pulseGain: 0.70,
    ordres: [1.0, 2.0, 4.0, 6.0], ordresGain: [0.14, 0.40, 0.32, 0.14], harmoniqueGain: 0.26, metal: 0.4, metalHz: 880,
    souffle: 0.05, claque: 0.16, grain: 1.0, admission: 0.3, bande: [0.56, 0.72], rate: 0.34, chute: 40,
    bodyHz: 300, bodyDb: 2.5, barkHz: 880, barkDb: 2.5,
    cutoffBase: 950, cutoffMax: 3500, pop: 0, gain: 0.72,
  },
  elec: {
    angles: [], poids: [],
    freqDebut: 0, freqPot: 0, decay: 1, h2: 0, h3: 0, pulseGain: 0,
    ordres: [], ordresGain: [], harmoniqueGain: 0,
    souffle: 0,
    bodyHz: 320, bodyDb: 0, barkHz: 900, barkDb: 0,
    cutoffBase: 1000, cutoffMax: 1900, pop: 0, gain: 0.27,
    electrique: true, elecFreq: 180,
  },
};

export interface FicheSonore { /** Ligne d'échappement d'accessoiriste (moto). */ echappement?: string; architecture: string; categorie: string; rupteur: number; couple?: readonly (readonly [number, number])[] }

/** Cylindrée unitaire de référence de chaque voix, cm³. */
const UNITAIRE: Partial<Record<TypeSonMoteur, number>> = { mono: 400, twin: 400, vtwin: 700, ltwin: 470, boxer2: 620, triple: 320, i4: 420, cp4: 250, v4: 275, boxer: 550, l6: 500, flat6: 650, v6: 560, v6etroit: 465, l5: 500, v8: 650, v8turbo: 500, v8plat: 560, v10: 520, v12: 540, w16: 500, diesel: 480, mono2t: 125, vtwin2t: 125 };

/**
 * Décline une voix pour un modèle précis. Un gros cylindre sonne plus bas et plus long ; un turbo étouffe l'échappement ;
 * une sportive a un pot libre et pétarade ; une routière est feutrée. Un léger écart propre au modèle évite les clones.
 */
function decliner(p: ProfilMoteur, id: string, typeSon: TypeSonMoteur, genre: "moto" | "voiture", f: FicheSonore): ProfilMoteur {
  let h = 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 9973;
  const ecart = ((h % 101) / 100 - 0.5) * 0.15, ecart2 = (((h * 7) % 97) / 96 - 0.5) * 0.18, ecart3 = (((h * 13) % 89) / 88 - 0.5) * 0.2;
  let puissance = 150;
  if (f.couple?.length) {
    puissance = f.couple.reduce((m, [rpm, nm]) => Math.max(m, (nm * rpm) / 7023.5), 0) || 150;
  } else {
    const nombre = /(\d+) ?(ch|kw)/i.exec(f.architecture);
    if (nombre) puissance = Number(nombre[1]) * (nombre[2].toLowerCase() === "kw" ? 1.36 : 1);
  }
  if (p.electrique) return { ...p, elecFreq: Math.round((p.elecFreq ?? 180) * (150 / puissance) ** 0.21 * (1 + ecart * 1.2)), gain: p.gain * 0.92 };
  const voix = voixDe(f.architecture, genre), ref = UNITAIRE[typeSon] ?? 450;
  const unitaire = voix.cylindree ? voix.cylindree / Math.max(1, voix.cylindres) : ref, grave = Math.max(0.68, Math.min(1.5, (ref / unitaire) ** 0.36)) * (1 + ecart);
  const c = f.categorie.toLowerCase();
  let libre = /sport|piste|supercar|hypercar|rallye|muscle|roadster|supermotard|café|scrambler|compétition/.test(c) ? 1
    : /gt|coupé|cabriolet|compacte|classique|custom|trail|tout-terrain/.test(c) ? 0.55 : 0.12;
  if (p.bande) libre = 1; // un deux temps n'a qu'un petit silencieux au bout de sa chambre
  // Les modèles très puissants (RS break, SUV V8, pick-up compresseur, berline V6) gardent un échappement expressif.
  const bonusPuissance = genre === "voiture" ? Math.min(1, Math.max(0, (puissance - 220) / 380)) : Math.min(1, Math.max(0, (puissance - 65) / 85));
  libre = Math.max(libre, bonusPuissance);
  // Seul le turbo étouffe l'échappement ; un compresseur mécanique reste ouvert et sonore.
  const etouffe = voix.suralimente ? 0.85 : 1, franc = 0.78 + 0.34 * libre;
  return {
    ...p,
    freqDebut: p.freqDebut * grave, freqPot: p.freqPot * grave, decay: p.decay * grave ** 0.8 * (1 + ecart2),
    bodyHz: p.bodyHz * grave, barkHz: p.barkHz * (0.5 + 0.5 * grave) * (1 + ecart2) * etouffe, barkDb: p.barkDb * (0.6 + 0.55 * libre),
    cutoffBase: p.cutoffBase * (0.9 + 0.2 * libre), cutoffMax: p.cutoffMax * franc * etouffe * (0.6 + 0.4 * grave) * (1 + ecart3),
    souffle: p.souffle * (voix.suralimente ? 1.5 : 1), pop: typeSon === "diesel" ? 0 : Math.min(1, p.pop * (0.25 + libre)),
    ordresGain: p.ordresGain.map((x, i) => x * (1 + ecart2 * (i % 2 ? 1.6 : -1.6))),
  };
}

/**
 * Rétrogradages des moteurs que l'on écoute pour eux-mêmes : [coup de gaz, voix gardée au frein moteur, durée du coup de gaz (s)]. Rien n'est superposé au moteur, c'est sa
 * propre voix qui se rouvre un instant. `isar343` garde sa voix gaz coupés, validée à l'oreille.
 */
export const TALONS: Readonly<Record<string, readonly [number, number, number]>> = {
  cantata: [0.85, 0.75, 0.42], selkie42: [0.6, 0.35, 0.44], ravenscar: [0.7, 0.35, 0.32], selkie_r: [0.9, 0.5, 0.28], gransport: [1, 0.8, 0.26], tempete: [1, 0.75, 0.24], supercar: [1, 0.75, 0.23],
  belcanto: [1, 0.7, 0.36], quaranta: [0.5, 0.25, 0.4], maelstrom: [0.55, 0.25, 0.34], quaranta_lm: [0.6, 0.3, 0.32], tirreno_s: [1, 0.45, 0.32], bramwell_s: [0.85, 0.45, 0.28], belgrave: [0.65, 0.35, 0.3], muscle_v8: [0.65, 0.3, 0.38], stingray: [0.8, 0.35, 0.25],
  gt3rs: [1, 0.35, 0.21], heritage: [0.85, 0.45, 0.4], isar321: [0.66, 0.15, 0.36], isar343: [0.7, 0, 0.34], kitsune_240: [0.65, 0.35, 0.42], kitsune_370: [0.85, 0.35, 0.34], fleuret430: [0.75, 0.35, 0.36], sirio_v6: [0.65, 0.3, 0.24],
  kanade: [1, 0.7, 0.2], kanade_piste: [1, 0.7, 0.18], crotale1: [0.5, 0.3, 0.42], crotale2: [0.5, 0.3, 0.42], crotale3: [0.5, 0.3, 0.4], crotale4: [0.55, 0.3, 0.38], crotale4_piste: [0.55, 0.3, 0.36], crotale5: [0.6, 0.35, 0.34], crotale5_piste: [0.6, 0.35, 0.34],
  sorano2000: [0.7, 0.35, 0.36], brise: [0.62, 0.32, 0.34], brise_rf: [0.58, 0.30, 0.34],
};
/** À moto, tout le monde relance le moteur au rétrogradage : d'un coup sec sur une sportive, plus ample et plus rond sur une petite ou une ancienne. */
function talonMoto(p: ProfilMoteur, f?: FicheSonore): readonly [number, number, number] | undefined {
  if (p.electrique) return undefined;
  const k = Math.min(1, puissanceDe(f ?? ({} as FicheSonore)) / 170); return [0.6 + 0.35 * k, 0, 0.34 - 0.1 * k];
}
/** Râpe des six cylindres en ligne, validée à l'oreille sur `isar343` puis `kitsune_240` : deux collecteurs de trois inégaux (ordres 1,5 et 4,5), grain et éclat des tubes. */
const RAPE_L6 = { poids: [1.10, 0.92, 1.06, 0.89, 1.08, 0.91], ordres: [1.5, 3.0, 4.5, 6.0], ordresGain: [0.18, 0.56, 0.24, 0.32], h2: 0.30, h3: 0.18, pulseGain: 0.62, harmoniqueGain: 0.38, grain: 0.40, admission: 0.2, metal: 2.3, metalHz: 1240 };
/** La même râpe à douze cylindres : chaque banc de six a son caractère, chaque collecteur de trois sa note. */
const RAPE_V12 = [1.10, 0.96, 1.04, 0.91, 1.08, 0.94, 1.06, 0.92, 1.05, 0.90, 1.09, 0.95];
/** Rugosité d'échappement par architecture : forte sur les gros coups espacés, discrète sur les moteurs lisses. */
const GRAIN: Partial<Record<TypeSonMoteur, number>> = { mono: 0.55, twin: 0.5, vtwin: 0.55, ltwin: 0.55, boxer2: 0.5, triple: 0.4, i4: 0.32, cp4: 0.4, v4: 0.4, boxer: 0.42, l5: 0.36, l6: 0.28, flat6: 0.32, v6: 0.32, v6etroit: 0.38, v8: 0.45, v8turbo: 0.4, v8plat: 0.36, v10: 0.28, v12: 0.2, w16: 0.26, diesel: 0.3 };

/** Éclat métallique par famille. Rien sur les monos et les V8 à vilebrequin plat ou à turbos, réglés à l'oreille sans lui. */
const METAL: Partial<Record<TypeSonMoteur, number>> = { twin: 0.4, ltwin: 0.6, triple: 1.6, i4: 0.7, cp4: 1.0, v4: 1.0, boxer: 0.4, l5: 1.3, l6: 1.3, flat6: 1.3, v6: 0.8, v6etroit: 1.35, v8: 0.4, v10: 1.2, v12: 1.2 };

/** Chant continu des calages particuliers : seuls les ordres que leurs explosions excitent vraiment, sinon on entendrait un autre moteur par-dessus. */
const CALAGES: Record<string, Partial<ProfilMoteur>> = {
  // Bicylindre à 180° : les explosions s'annulent aux ordres 1 et 3
  twin180: { poids: [1, 0.92], ordres: [0.5, 1.5, 2.0, 2.5], ordresGain: [0.28, 0.30, 0.34, 0.12] },
  twin360: { poids: [1, 0.96], ordres: [1.0, 2.0, 3.0, 4.0], ordresGain: [0.50, 0.30, 0.12, 0.06] },
  // V4 étroit à vilebrequin à 180° : ordres 1 et 3 absents, demi-ordres 1,5 et 2,5 rauques autour de l'ordre 2
  v4: { ordres: [0.5, 1.5, 2.0, 2.5], ordresGain: [0.26, 0.40, 0.38, 0.22] },
  // Dix cylindres à allumage par paires : l'ordre 2,5 bat sous l'ordre 5, sans chant dans l'aigu
  v10: { poids: [1.12, 0.90, 1.08, 0.86, 1.14, 0.88, 1.06, 0.92, 1.10, 0.87], ordres: [2.5, 5.0, 7.5, 10.0], ordresGain: [0.52, 0.42, 0.16, 0.08], harmoniqueGain: 0.30, freqDebut: 168, freqPot: 92, decay: 30, h2: 0.30, h3: 0.15, pulseGain: 0.74, grain: 0.42, metal: 0.4, bodyHz: 108, bodyDb: 5.0, barkHz: 720, barkDb: 3.5, cutoffBase: 700, cutoffMax: 2700 },
  // Six-cylindres de poids lourd : une explosion tous les 120°, ordre 3 plein et régulier, claquement d'injection rond et étouffé par le carter
  diesel: { poids: [1.1, 0.94, 1.05, 0.92, 1.07, 0.93], ordres: [0.5, 1.5, 3.0, 6.0], ordresGain: [0.14, 0.24, 0.52, 0.16], harmoniqueGain: 0.14, h3: 0.16, pulseGain: 0.7, claque: 0.38, grain: 0.22, souffle: 0.05, admission: 0.06, barkHz: 620, barkDb: 2, cutoffBase: 800, cutoffMax: 1700 },
};
/** Retouches propres à un modèle, appliquées à la voix de sa famille avant qu'elle ne soit déclinée. */
const REGLAGES_VOIX: Record<string, Partial<ProfilMoteur>> = {
  kart125: { gain: 0.53, cutoffMax: 2900 }, // un seul petit cylindre à 14 000 tours : présent, jamais criard
  kart390: { bodyHz: 205, freqPot: 92, decay: 28, basse: 0.18, barkHz: 430, barkDb: 4.5, cutoffBase: 900, cutoffMax: 2300, h2: 0.3, h3: 0.13, pop: 0.4 }, // petit mono industriel à pot court : rond, un peu râpeux
  // Fourgon à injection moderne, cabine isolée : quatre coups presque égaux, ordre 2 rond, claquement feutré, rien de râpeux dans les tours
  ambulance: { poids: [1.08, 0.93, 1.04, 0.95], freqDebut: 142, freqPot: 56, decay: 30, h2: 0.34, h3: 0.12, pulseGain: 0.74, ordres: [0.5, 1.0, 2.0, 4.0], ordresGain: [0.10, 0.14, 0.52, 0.12], harmoniqueGain: 0.10, claque: 0.34, grain: 0.22, souffle: 0.05, admission: 0.05, bodyHz: 78, barkHz: 560, barkDb: 1.5, cutoffBase: 750, cutoffMax: 1450 },
  // Estuaire GT diesel : un peu plus feutrée que la voisine de même cylindrée.
  estu2_gtd: { bodyHz: 122, freqDebut: 148, gain: 0.7 },
  // Rechargeables : moteur mieux isolé, plus sourd.
  estu3_hr180: { freqDebut: 150, freqPot: 84, gain: 0.68 }, estu3_hr225: { freqDebut: 162, freqPot: 90, gain: 0.7 },
  arceau_r: { freqDebut: 192, freqPot: 101, barkHz: 760 },
  // Tarn 7 : le petit trois-cylindres reste discret et ne claque pas au lever de pied ; l'intégrale est plus grave et plus présente.
  tarn7_10: { pop: 0.1, gain: 0.72 }, tarn7_10a: { pop: 0.1, gain: 0.72 }, tarn7_elec: { pop: 0.1, gain: 0.72 },
  // Dix cylindres à plus de 9 000 tours : l'ordre 10 passe au-dessus de 1 400 Hz, où il ne doit que briller
  kanade: { metal: 1.0, metalHz: 1060, metalSeuil: 0.4, cutoffMax: 3500, ordresGain: [0.20, 0.56, 0.20, 0.06], barkHz: 960, vie: 0.5 }, kanade_piste: { metal: 1.1, metalHz: 1060, metalSeuil: 0.38, cutoffMax: 3600, ordresGain: [0.20, 0.56, 0.20, 0.07], barkHz: 980, vie: 0.5 },
  boxer2_32: { barkHz: 1175 }, boxer4_c: { cutoffMax: 3650 }, boxer3_rs: { barkHz: 1175 }, boxer7_club: { barkHz: 1320 },
  tarn7_x: { freqDebut: 168, freqPot: 92, bodyHz: 112, bodyDb: 6, barkHz: 640, cutoffMax: 2600, basse: 0.21, gain: 0.8, pop: 0.42 },
  tarn7_xa: { freqDebut: 168, freqPot: 92, bodyHz: 112, bodyDb: 6, barkHz: 640, cutoffMax: 2600, basse: 0.21, gain: 0.8, pop: 0.42 }, tarn7_xsw: { freqDebut: 168, freqPot: 92, bodyHz: 112, bodyDb: 6, barkHz: 640, cutoffMax: 2600, basse: 0.21, gain: 0.8, pop: 0.42 },
  // Quatre-cylindres 1.8 16S d'époque : franc, un peu rauque, propre dans les tours sans stridence.
  tarn16s: { freqDebut: 192, freqPot: 102, decay: 30, h2: 0.24, h3: 0.13, pulseGain: 0.62, ordres: [1.0, 2.0, 4.0, 6.0], ordresGain: [0.16, 0.56, 0.30, 0.10], harmoniqueGain: 0.36, grain: 0.38, admission: 0.16, metal: 0.65, metalHz: 980, bodyHz: 138, bodyDb: 4.5, barkHz: 720, barkDb: 3.5, cutoffBase: 560, cutoffMax: 2350, pop: 0.38 },
  // V6 étroit 3.2 : même famille que le 2.8, plus ample, plus grave, admission un peu plus présente.
  tarn32: { freqDebut: 148, freqPot: 78, decay: 28, bodyHz: 102, bodyDb: 6.5, admission: 0.16, ordresGain: [0.20, 0.58, 0.22, 0.32], cutoffMax: 2350 },
};

/** Boxer à collecteurs égaux : les deux bancs arrivent régulièrement au pot, il gronde sans le battement des collecteurs inégaux. */
const BOXER_EGAL: Partial<ProfilMoteur> = { angles: [0, 180, 360, 540], poids: [1.06, 0.92, 1.03, 0.94], ordres: [1.0, 2.0, 3.0, 4.0], ordresGain: [0.22, 0.54, 0.10, 0.12] };

/** Fond commun des V-twins américains à 45°. */
const V45: Partial<ProfilMoteur> = {
  grain: 0.75, admission: 0.12,
  angles: [0, 315], freqDebut: 124, freqPot: 49, decay: 17, detache: 1.5, chute: 36, h2: 0.38, h3: 0.13, pulseGain: 1.48, boiterie: 0.3, cames: 0.2,
  ordresGain: [0.46, 0.34, 0.16, 0.08], harmoniqueGain: 0.08, souffle: 0.06, bodyHz: 68, bodyDb: 9.0, barkHz: 240, barkDb: 3.5, cutoffBase: 1000, cutoffMax: 2600, pop: 1, gain: 0.88,
};

/** Monos et bicylindres de moto : secousse un peu plus marquée sous 60 Hz, pour un siège ou un gilet vibrant. Au-dessus de 90 Hz, rien ne doit changer (`son.test.ts`). */
const SELLE = 1.5;
/** Graves selon la cylindrée d'un cylindre : un gros mono ou un gros twin secoue à chaque explosion, un quatre-cylindres presque pas. */
function asseoirGraves(p: ProfilMoteur, typeSon: TypeSonMoteur, genre: "moto" | "voiture", f?: FicheSonore): ProfilMoteur {
  if (p.electrique || p.bande) return p;
  const voix = f ? voixDe(f.architecture, genre) : null, unitaire = voix?.cylindree ? voix.cylindree / Math.max(1, voix.cylindres) : UNITAIRE[typeSon] ?? 400;
  const gros = Math.max(0, Math.min(1, (unitaire - 150) / 350)), peu = p.angles.length <= 2 ? 1 : p.angles.length === 3 ? 0.4 : genre === "voiture" ? 0.4 : 0.22, basse = 0.42 * gros * peu * (genre === "moto" && p.angles.length <= 2 ? SELLE : 1);
  return basse < 0.02 ? p : { ...p, basse, basseHz: Math.max(33, Math.min(58, 47 * (400 / unitaire) ** 0.3)), bodyDb: p.bodyDb + 1.8 * gros * peu };
}

/**
 * Moteur à cycle Atkinson d'une hybride : soupapes refermées tard, peu de pression à l'échappement, silencieux et capot bien isolés.
 * Un ronron rond et lointain : coups adoucis, aucun éclat métallique, ni admission ni pétarade, aigus coupés tôt même à pleine charge.
 */
function feutrer(p: ProfilMoteur): ProfilMoteur {
  // Coups adoucis et poids égalisés : c'est leur relief qui donnait un air sportif.
  return {
    ...p, poids: p.poids.map((x) => 1 + (x - 1) * 0.5), freqDebut: p.freqDebut * 0.82, freqPot: p.freqPot * 0.85, h2: p.h2 * 0.5, h3: p.h3 * 0.22, pulseGain: p.pulseGain * 0.42,
    ordresGain: p.ordresGain.map((g, i) => g * [0.72, 0.6, 0.3, 0.14][i]), harmoniqueGain: p.harmoniqueGain * 0.3,
    // Un bourdon de moteur courant, un peu mat et irrégulier : trop pur, il chantait comme une voiture de course.
    grain: 0.14, admission: 0.05, metal: 0, souffle: p.souffle * 0.55, pop: 0,
    bodyDb: 1.5, barkHz: p.barkHz * 0.7, barkDb: -5, cutoffBase: 620, cutoffMax: 980, gain: p.gain * 0.56,
  };
}

/**
 * Six à plat refroidi par eau : plus net et plus tendu que l'ancien à air, sans son cliquetis. L'ordre 3 porte la note, les collecteurs de trois (1,5 et 4,5) la râpent, l'ordre 6 l'éclaire ;
 * l'ordre 9, l'éclat des tubes et la bosse du médium tombaient tous vers 1 250 Hz et s'y figeaient en une seule note. L'éclat n'arrive plus qu'à mi-régime, jusqu'au cri du haut.
 * Turbos : les roues hachent l'échappement, voix plus grave et plus sourde, éclat rare.
 */
function boxerEau(d: ProfilMoteur, turbo: boolean): ProfilMoteur {
  const ton = turbo ? { ordresGain: [0.30, 0.52, 0.22, 0.14], h3: 0.15, metal: 0.95, metalHz: 980, metalSeuil: 0.5, barkHz: d.barkHz * 0.74, barkDb: 4.2, cutoffMax: 3050 * (d.cutoffMax / 3900) ** 0.7, admission: 0.16, grain: 0.34 }
    : { ordresGain: [0.27, 0.52, 0.34, 0.24], h3: 0.20, metal: 1.9, metalHz: 1090, metalSeuil: 0.4, barkHz: d.barkHz * 0.78, barkDb: 5, cutoffMax: 4100 * (d.cutoffMax / 4100) ** 0.7, admission: 0.26, grain: 0.34 };
  // L'écart propre au modèle, tiré par `decliner`, reste dans le dosage des ordres.
  return { ...d, ...ton, ordresGain: ton.ordresGain.map((g, i) => (g * d.ordresGain[i]) / PROFILS_BASE.flat6.ordresGain[i]), ordres: [1.5, 3, 4.5, 6], harmoniqueGain: 0.42, souffle: 0.07, cutoffBase: Math.max(780, d.cutoffBase), vie: 0.5 };
}

/**
 * Diesel à injection moderne d'une voiture de tous les jours : la préinjection arrondit le claquement, le capot l'étouffe. Ordre 2 plein, un peu de demi-ordres, timbre qui s'ouvre en charge.
 * L'ancienne voix gardait le claquement gaz coupés, quand l'injection est arrêtée : il restait un chuintement.
 */
function dieselModerne(d: ProfilMoteur): ProfilMoteur {
  return {
    ...d, poids: [1.10, 0.90, 1.06, 0.93], freqDebut: d.freqDebut * 0.9, decay: d.decay * 0.8, h2: 0.38, h3: 0.2, pulseGain: 0.8, ordres: [0.5, 1, 2, 4], ordresGain: [0.14, 0.16, 0.52, 0.2].map((g, i) => g * (d.ordresGain[i] / PROFILS_BASE.diesel.ordresGain[i])),
    harmoniqueGain: 0.26, claque: 0.8, grain: 0.3, admission: 0.14, souffle: d.souffle * 0.4, metal: 0.5, metalHz: 820, metalSeuil: 0.45, barkHz: d.barkHz * 0.74, barkDb: 2.8, cutoffBase: 1000, cutoffMax: Math.max(1500, d.cutoffMax * 1.05), vie: 0.5,
  };
}

/**
 * Ligne d'échappement d'accessoiriste, même règle pour toutes les motos : un silencieux court à passage direct rend le grave et le corps du coup plus présents. Ni souffle ni éclat ajoutés :
 * la voix d'origine, plus pleine.
 */
function ligneLibre(p: ProfilMoteur): ProfilMoteur {
  return { ...p, freqPot: p.freqPot * 0.95, h2: p.h2 * 1.12, pulseGain: p.pulseGain * 1.08, bodyDb: p.bodyDb + 1.5, barkHz: p.barkHz * 0.95, barkDb: p.barkDb + 0.6, souffle: p.souffle * 0.85, cutoffMax: p.cutoffMax * 1.05, pop: Math.min(1, p.pop + 0.12), gain: p.gain * 1.12 };
}

/** Petits moteurs qui montent haut sous la variation continue : ramenés au niveau des autres hybrides. */
const HYBRIDES_SONORES: Record<string, number> = { shizuku2: 0.88, kotori: 0.85, shizuku3: 0.95, hayama: 0.88 };

/** Même moteur, autre génération : la voix de la première fiche inscrite, pour ne pas en inventer une. */
const MEME_MOTEUR: Readonly<Record<string, string>> = { mesange_mt18: "mesange_mt", mesange_mt14: "mesange_mt", mesange_mt25: "mesange_mt", mesange_mt25a: "mesange_mt", tiercelet650_24: "tiercelet650" };
/**
 * Vie de la voix par architecture, pour les voitures : plus les explosions se resserrent, plus le chant tend à se figer. Monos, bicylindres et trois cylindres vivent déjà coup par coup.
 * Un turbo d'époque pousse par vagues : sa voix erre davantage.
 */
const VIE: Partial<Record<TypeSonMoteur, number>> = { i4: 0.35, diesel: 0.35, boxer: 0.35, l5: 0.4, l6: 0.4, v6: 0.4, v6etroit: 0.4, v8: 0.35, v8turbo: 0.4, flat6: 0.45, v8plat: 0.5, v10: 0.5, v12: 0.5, w16: 0.4 };
/** Voix approuvées par le joueur, ou calées sur de vrais enregistrements : rendues à l'échantillon près, sans cette règle. */
export const VOIX_ACQUISES: ReadonlySet<string> = new Set(["boxer1_rs", "belcanto", "tirreno_s", "brise", "brise_rf", "heritage", "kitsune_240", "kitsune_370", "isar343", "cantata"]);
/** Profil acoustique d'un véhicule : réglé à la main pour les modèles de référence, décliné de son architecture pour les autres. */
export function profilPourVehicule(id: string, typeSon: TypeSonMoteur, genre: "moto" | "voiture", fiche?: FicheSonore): ProfilMoteur {
  id = MEME_MOTEUR[id] ?? id;
  let p = voixSans(id, typeSon, genre, fiche); if (fiche?.echappement && !p.electrique) p = ligneLibre(p); const t = genre === "voiture" ? TALONS[id] : talonMoto(p, fiche);
  // Voiture de tous les jours : à l'arrêt, le moteur se fait oublier ; il retrouve sa voix dès qu'il monte.
  if (genre === "voiture" && fiche && p.discret === undefined && !p.electrique && COURANTE.test(fiche.categorie ?? "") && !SPORTIVE.test(fiche.categorie ?? "") && puissanceDe(fiche) <= 160) p = { ...p, discret: 0.72 };
  if (genre === "voiture" && fiche && !p.electrique && !VOIX_ACQUISES.has(id) && !/atkinson/i.test(fiche.architecture)) {
    const vie = p.vie ?? (VIE[typeSon] ?? 0) * (/turbo/i.test(fiche.architecture) && /Supercar/.test(fiche.categorie) ? 1.3 : 1);
    if (vie) p = { ...p, vie, ligne: Math.max(130, Math.min(290, p.freqPot * 1.7)) };
  }
  return t ? { ...p, talon: t[0], chant: t[1], talonDuree: t[2] } : p;
}
/** Puissance tirée de la courbe de couple, ch. */
const puissanceDe = (f: FicheSonore) => f.couple?.reduce((m, [t, nm]) => Math.max(m, (nm * t) / 7023.5), 0) || 150;
const COURANTE = /Citadine|Compacte|Familiale|SUV|Utilitaire|Taxi|Berline|4×4/, SPORTIVE = /sport|GTI/i;
function voixSans(id: string, typeSon: TypeSonMoteur, genre: "moto" | "voiture", fiche?: FicheSonore): ProfilMoteur {
  const p = asseoirGraves(profilDeBase(id, typeSon, genre, fiche), typeSon, genre, fiche);
  if (fiche && /atkinson/i.test(fiche.architecture)) { const q = feutrer(p); if (id === "kotori") { q.barkDb -= 2; q.cutoffMax *= 0.84; } return { ...q, gain: q.gain * (HYBRIDES_SONORES[id] ?? 1) }; }
  // Même cylindrée, même puissance que la compacte sportive japonaise : échappement plus feutré et plus grave.
  if (id === "gti7_290") { p.freqPot *= 0.95; p.cutoffMax *= 0.94; }
  if (p.electrique || p.grain !== undefined) return p;
  // Voix sans réglage de grain propre : dosage selon l'architecture, timbre un peu plus ouvert.
  // Refroidi par air : aucune chemise d'eau pour étouffer la mécanique, dont le grain et un léger cliquetis restent audibles.
  const air = genre === "voiture" && /à air/.test(fiche?.architecture ?? ""), grain = (GRAIN[typeSon] ?? 0.3) * (air ? 1.3 : 1);
  return { ...p, grain, ...(air ? { claque: (p.claque ?? 0) + 0.06 } : {}), admission: 0.1, metal: p.metal ?? METAL[typeSon] ?? 0, metalHz: p.metalHz ?? 1150, harmoniqueGain: p.harmoniqueGain * 0.85, cutoffBase: Math.max(p.cutoffBase, Math.min(900, p.cutoffBase * 1.8)), cutoffMax: p.cutoffMax * 1.35 };
}

function profilDeBase(id: string, typeSon: TypeSonMoteur, genre: "moto" | "voiture", fiche?: FicheSonore): ProfilMoteur {
  const base = PROFILS_BASE[typeSon];
  if (genre === "voiture" && fiche && id !== "heritage") {
    // Règles d'architecture, avant tout réglage propre à un modèle
    const a = fiche.architecture, neuf = (x: ProfilMoteur) => decliner({ ...x, ...REGLAGES_VOIX[id] }, id, typeSon, genre, fiche);
    if (typeSon === "flat6" && !/à air/.test(a)) return boxerEau(neuf(base), /turbo/i.test(a));
    if (typeSon === "diesel" && /^4 cyl.*turbo diesel/i.test(a) && /Citadine|Compacte/.test(fiche.categorie)) return { ...dieselModerne(neuf(base)), ...(id === "estu2_gtd" ? { gain: 0.7 } : {}) };
  }
  const p: ProfilMoteur = {
    ...base,
    angles: [...base.angles],
    poids: [...base.poids],
    ordres: [...base.ordres],
    ordresGain: [...base.ordresGain],
  };
  const calage = fiche && voixDe(fiche.architecture, genre).angles;
  if (calage) Object.assign(p, CALAGES[`${typeSon}${calage.length === 2 ? calage[1] : ""}`], { angles: calage });
  if (genre === "voiture" && REGLAGES_VOIX[id]) Object.assign(p, REGLAGES_VOIX[id]);

  if (genre === "moto") {
    switch (id) {
      case "mono125":
        // Petit mono léger et pétillant
        return { ...p, freqDebut: 210, freqPot: 122, decay: 36, h2: 0.22, h3: 0.10, pulseGain: 0.80, harmoniqueGain: 0.24, bodyHz: 155, bodyDb: 3.5, barkHz: 680, barkDb: 2.5, cutoffBase: 500, cutoffMax: 1850, pop: 0.18, gain: 0.82 };
      case "supermotard":
        // Mono 450 sec et nerveux : "POM-POM" -> "BRAAAP !"
        return { ...p, freqDebut: 155, freqPot: 88, decay: 28, h2: 0.30, h3: 0.14, pulseGain: 0.96, harmoniqueGain: 0.20, bodyHz: 112, bodyDb: 6.0, barkHz: 520, barkDb: 3.5, cutoffBase: 460, cutoffMax: 1800, pop: 0.90, gain: 0.86 };
      case "mono500":
        // Gros mono longue course : vrai "POUM… POUM… POUM…" rond, grave et chaleureux
        return { ...p, freqDebut: 138, freqPot: 50, decay: 19, detache: 2.5, chute: 44, h2: 0.38, h3: 0.13, pulseGain: 1.75, ordresGain: [0.30, 0.40, 0.16, 0.10], harmoniqueGain: 0.07, souffle: 0.05, grain: 0.7, admission: 0.12, bodyHz: 74, bodyDb: 7.5, barkHz: 215, barkDb: 2.5, cutoffBase: 950, cutoffMax: 2500, pop: 1, gain: 0.92 };
      case "alouette350":
        // Même longue course, coups un peu plus légers et plus feutrés : « poum poum poum » paisible
        return { ...p, freqDebut: 146, freqPot: 56, decay: 21, detache: 2.4, chute: 44, h2: 0.34, h3: 0.10, pulseGain: 1.32, ordresGain: [0.30, 0.40, 0.14, 0.08], harmoniqueGain: 0.07, souffle: 0.05, grain: 0.55, admission: 0.1, bodyHz: 80, bodyDb: 7.0, barkHz: 235, barkDb: 1.5, cutoffBase: 850, cutoffMax: 2100, pop: 0.7, gain: 0.88 };
      case "butor500":
        // Très longue course à gros volant, tube long : chaque coup part de bas, s'éteint avant le suivant, culbuterie à peine audible
        return { ...p, freqDebut: 128, freqPot: 50, decay: 14, detache: 2.1, chute: 24, h2: 0.42, h3: 0.17, pulseGain: 1.45, ordresGain: [0.3, 0.38, 0.14, 0.08], harmoniqueGain: 0.09, souffle: 0.05, grain: 0.95, admission: 0.08, claque: 0.16, cames: 0.16, bodyHz: 88, bodyDb: 5.5, barkHz: 210, barkDb: 3.5, cutoffBase: 1300, cutoffMax: 1700, pop: 0.9, gain: 0.92 };
      case "mainate":
        // Mono 450 à eau, double arbre : coups plus secs et plus rapprochés que la longue course, timbre franc à l'accélération
        return { ...p, freqDebut: 150, freqPot: 68, decay: 24, detache: 2.0, chute: 40, h2: 0.34, h3: 0.15, pulseGain: 1.28, ordresGain: [0.30, 0.38, 0.2, 0.13], harmoniqueGain: 0.12, souffle: 0.055, grain: 0.62, admission: 0.16, bodyHz: 94, bodyDb: 6.4, barkHz: 365, barkDb: 3.4, cutoffBase: 900, cutoffMax: 2700, pop: 0.65, gain: 0.88 };
      case "rollier":
        // Twin 650 à air calé à 270° : « pom-pom… pom-pom » rond, plus léger que le 900, deux silencieux longs qui gardent les graves
        return { ...p, poids: [1.1, 0.86], freqDebut: 132, freqPot: 63, decay: 20, detache: 1.8, chute: 41, h2: 0.34, h3: 0.11, pulseGain: 1.16, ordresGain: [0.42, 0.44, 0.2, 0.11], harmoniqueGain: 0.1, souffle: 0.055, grain: 0.6, admission: 0.12, bodyHz: 84, bodyDb: 7.6, barkHz: 300, barkDb: 3.0, cutoffBase: 800, cutoffMax: 2250, pop: 0.5, gain: 0.88 };
      case "roadster":
        // Bicylindre en L (allumages à 270° puis 450°), rauque et joueur
        return { ...p, freqDebut: 148, freqPot: 82, decay: 25, pop: 0.50 };
      case "trail":
        // Scrambler 900 (270°) : grondement chaud et profond, pulsations marquées et pétarades franches
        return {
          ...p,
          angles: [0, 270], poids: [1.08, 0.90],
          freqDebut: 124, freqPot: 64, decay: 19, h2: 0.32, h3: 0.11, pulseGain: 1.04,
          ordres: [0.5, 1.0, 1.5, 2.5], ordresGain: [0.38, 0.48, 0.24, 0.12], harmoniqueGain: 0.14,
          souffle: 0.07, bodyHz: 84, bodyDb: 8.2, barkHz: 390, barkDb: 4.0,
          cutoffBase: 360, cutoffMax: 1580, pop: 0.86, gain: 0.90,
        };
      case "bonneville":
        // Twin 900 longue course calé à 270° : « poum-poum… poum-poum » rond et feutré par deux longs silencieux
        return { ...p, poids: [1.08, 0.88], freqDebut: 126, freqPot: 60, decay: 19, detache: 1.7, chute: 40, h2: 0.33, h3: 0.1, pulseGain: 1.12, ordresGain: [0.4, 0.44, 0.18, 0.1], harmoniqueGain: 0.1, souffle: 0.055, grain: 0.55, admission: 0.1, bodyHz: 80, bodyDb: 7.6, barkHz: 330, barkDb: 2.6, cutoffBase: 760, cutoffMax: 2000, pop: 0.35, gain: 0.88 };
      case "fleetway":
        // 1200, même calage : coups plus lourds, grondement plein et guttural à l'accélération, quelques pétarades
        return { ...p, poids: [1.12, 0.86], freqDebut: 118, freqPot: 53, decay: 17, detache: 1.6, chute: 38, h2: 0.36, h3: 0.13, pulseGain: 1.32, ordresGain: [0.44, 0.46, 0.22, 0.13], harmoniqueGain: 0.12, souffle: 0.055, grain: 0.68, admission: 0.13, bodyHz: 73, bodyDb: 8.2, barkHz: 320, barkDb: 4, cutoffBase: 880, cutoffMax: 2500, pop: 0.7, gain: 0.88 };
      case "brightway":
        // Le même en mégaphones relevés : plus ouvert, plus sec, admission présente et rétrogradages qui claquent
        return { ...p, poids: [1.14, 0.88], freqDebut: 124, freqPot: 57, decay: 19, detache: 1.7, chute: 40, h2: 0.36, h3: 0.16, pulseGain: 1.34, ordresGain: [0.4, 0.46, 0.26, 0.17], harmoniqueGain: 0.14, souffle: 0.06, grain: 0.74, admission: 0.17, bodyHz: 78, bodyDb: 7.6, barkHz: 385, barkDb: 5, cutoffBase: 960, cutoffMax: 2900, pop: 0.95, gain: 0.87 };
      case "primadonna":
        // Superbike des années 90, deux pots sous la selle : plus grave, plus sec et plus ouvert que les V-twins modernes
        return { ...p, poids: [1.18, 0.92], freqDebut: 122, freqPot: 62, decay: 22, detache: 1.8, chute: 38, h2: 0.38, h3: 0.2, pulseGain: 1.3, ordresGain: [0.42, 0.44, 0.24, 0.12], harmoniqueGain: 0.1, souffle: 0.06, grain: 0.7, admission: 0.18, bodyHz: 88, bodyDb: 7.5, barkHz: 480, barkDb: 5.5, cutoffBase: 900, cutoffMax: 2900, pop: 0.95, gain: 0.85 };
      case "loup1290":
        // Gros V-twin 75° 1 301 cm³ (285° / 435°) : coups épais, râpe grave et franche, jamais stridente ni soufflante.
        return { ...p, angles: [0, 285], poids: [1.14, 0.90], freqDebut: 118, freqPot: 58, decay: 21, detache: 1.75, chute: 36, h2: 0.36, h3: 0.17, pulseGain: 1.24, ordres: [0.5, 1.0, 1.5, 2.5], ordresGain: [0.42, 0.44, 0.24, 0.12], harmoniqueGain: 0.12, souffle: 0.055, grain: 0.72, admission: 0.20, bodyHz: 78, bodyDb: 8.2, barkHz: 460, barkDb: 4.8, cutoffBase: 760, cutoffMax: 2450, pop: 0.88, gain: 0.85 };
      case "burle_rs": case "burle_cr": case "burle_sc": case "burle_ss": case "burle_mn": case "burle_gn": {
        // V-twin 72° 996 cm³ à maneton unique (288° / 432°) : coups ronds et pleins, presque pas de râpe ; les gros silencieux sous la selle descendent encore, le scrambler assagi se retient.
        const v = { ...p, angles: [0, 288], poids: [1.10, 0.94], freqDebut: 112, freqPot: 55, decay: 19, detache: 1.6, chute: 34, h2: 0.40, h3: 0.13, pulseGain: 1.22, ordres: [0.5, 1.0, 1.5, 2.5], ordresGain: [0.46, 0.42, 0.22, 0.08], harmoniqueGain: 0.11, souffle: 0.045, grain: 0.5, admission: 0.15, bodyHz: 74, bodyDb: 8.6, barkHz: 370, barkDb: 3.4, cutoffBase: 700, cutoffMax: 2050, pop: 0.72, gain: 0.85 };
        return id === "burle_mn" || id === "burle_gn" ? { ...v, freqPot: 51, bodyHz: 69, bodyDb: 9.2, pop: 0.86 } : id === "burle_sc" ? { ...v, freqPot: 58, bodyHz: 78, cutoffMax: 1900, pop: 0.6 } : v;
      }
      case "gipfel990":
        // V-twin 75° 999 cm³ de trail rallye (285° / 435°) : double pot haut, voix sèche et grave, un peu plus haute que la 1290.
        return { ...p, angles: [0, 285], poids: [1.12, 0.92], freqDebut: 132, freqPot: 68, decay: 24, detache: 1.75, chute: 36, h2: 0.34, h3: 0.15, pulseGain: 1.18, ordres: [0.5, 1.0, 1.5, 2.5], ordresGain: [0.40, 0.44, 0.24, 0.11], harmoniqueGain: 0.12, souffle: 0.055, grain: 0.64, admission: 0.16, bodyHz: 88, bodyDb: 7.4, barkHz: 520, barkDb: 4.2, cutoffBase: 720, cutoffMax: 2350, pop: 0.78, gain: 0.85 };
      case "renard390":
        // Mono 373 cm³ vif et nerveux : coups secs et propres, sans aigu agressif.
        return { ...p, angles: [0], poids: [1], freqDebut: 164, freqPot: 78, decay: 27, detache: 2.0, chute: 40, h2: 0.30, h3: 0.14, pulseGain: 1.18, ordres: [0.5, 1.0, 1.5, 2.0], ordresGain: [0.32, 0.38, 0.18, 0.12], harmoniqueGain: 0.13, souffle: 0.05, grain: 0.58, admission: 0.14, bodyHz: 104, bodyDb: 6.0, barkHz: 430, barkDb: 3.2, cutoffBase: 780, cutoffMax: 2200, pop: 0.42, gain: 0.86 };
      case "custom":
        // V-twin 45° à maneton unique : deux explosions serrées (315°), un vide (405°). Le « po-ta-to » du gros cruiser américain.
        return { ...p, ...V45, poids: [1.18, 0.80] };
      case "coyote":
        // Le petit 883 : même boiterie, plus sec et un peu plus haut
        return { ...p, ...V45, poids: [1.12, 0.84], freqDebut: 138, freqPot: 57, decay: 20, detache: 1.7, h3: 0.15, pulseGain: 1.32, bodyHz: 78, bodyDb: 7.5, barkHz: 275, barkDb: 4.0, cutoffBase: 1150, cutoffMax: 2900 };
      case "hibou":
        // 1800 équilibré, double silencieux mat : coups lourds et ronds, un peu moins traînants que le 1900
        return { ...p, ...V45, poids: [1.2, 0.81], freqDebut: 118, freqPot: 46, decay: 16, detache: 1.45, pulseGain: 1.55, bodyHz: 65, bodyDb: 9.2, barkHz: 225, cutoffBase: 950, cutoffMax: 2400, boiterie: 0.32 };
      case "mammouth":
        // Presque un litre par cylindre : coups énormes, très graves, ralenti traînant
        return { ...p, ...V45, poids: [1.22, 0.82], freqDebut: 112, freqPot: 44, decay: 15, detache: 1.4, pulseGain: 1.62, bodyHz: 62, bodyDb: 9.5, barkHz: 210, cutoffBase: 900, cutoffMax: 2300, boiterie: 0.34 };
      case "triple":
        // 3 cylindres chantant 1.5× / 3×
        return { ...p, freqDebut: 185, freqPot: 108, ordresGain: [0.16, 0.52, 0.36, 0.16], harmoniqueGain: 0.38, barkHz: 840, cutoffMax: 2700, metal: 2.2, metalHz: 1180, pop: 0.58 };
      case "supersport600":
        // 4 en ligne 600 cm³ : l'allumage atteint déjà 540 Hz au rupteur. C'est lui (ordre 2) qui doit hurler, râpeux et plein, pas ses multiples qui sifflent.
        return { ...p, freqDebut: 214, freqPot: 128, decay: 37, h2: 0.27, pulseGain: 0.52, ordres: [1.0, 2.0, 4.0, 6.0], ordresGain: [0.17, 0.56, 0.14, 0.02], harmoniqueGain: 0.42, metal: 0.45, metalHz: 980, bodyHz: 158, bodyDb: 4.5, barkHz: 900, barkDb: 3.5, cutoffBase: 640, cutoffMax: 2900, pop: 0.58, gain: 0.70 };
      case "r1_cp4":
        return p;
      case "panigale_v4":
        return p;
      case "sportive":
        // 4 en ligne hypersport qui hurle proprement à 14 500 tr/min
        return { ...p, freqDebut: 196, freqPot: 116, decay: 35, pulseGain: 0.54, ordresGain: [0.16, 0.54, 0.16, 0.06], harmoniqueGain: 0.42, bodyHz: 145, barkHz: 840, barkDb: 3.5, cutoffBase: 600, cutoffMax: 2800, pop: 0.62, gain: 0.72 };
      case "cigogne":
        // Six à plat de grand tourisme : lisse et profond, deux longs silencieux, ni râpe ni hurlement de sportive
        return { ...p, poids: [1.04, 0.96, 1.03, 0.97, 1.04, 0.96], freqDebut: 172, freqPot: 98, decay: 31, h2: 0.22, h3: 0.1, pulseGain: 0.5, ordres: [1.5, 3.0, 6.0, 9.0], ordresGain: [0.16, 0.56, 0.26, 0.08], harmoniqueGain: 0.38, souffle: 0.05, bodyHz: 118, bodyDb: 4.5, barkHz: 560, barkDb: 2.0, cutoffBase: 460, cutoffMax: 1900, pop: 0.05, gain: 0.72 };
      case "gt":
        // 4 en ligne 1300 rond, grave et feutré
        return { ...p, freqDebut: 155, freqPot: 92, decay: 28, pulseGain: 0.52, ordresGain: [0.18, 0.50, 0.24, 0.08], harmoniqueGain: 0.32, bodyHz: 120, barkHz: 620, barkDb: 2.0, cutoffBase: 460, cutoffMax: 1900, pop: 0.06, gain: 0.70 };
      case "goliath": {
        // V4 70° 1 198 cm³ : grondement lourd façon petit V8 en bas, rugissement grave et plein sans dureté aiguë
        const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
        return { ...d, freqDebut: d.freqDebut * 0.90, freqPot: d.freqPot * 0.88, pulseGain: 0.86, ordresGain: [0.26, 0.46, 0.34, 0.20], harmoniqueGain: 0.35, grain: 0.44, admission: 0.16, bodyHz: d.bodyHz * 0.90, bodyDb: d.bodyDb + 1.4, barkHz: 620, barkDb: 4.4, cutoffBase: Math.max(d.cutoffBase, 640), cutoffMax: 3350, metal: 0.65, metalHz: 1020, pop: 0.80 };
      }
      case "quatuor750": {
        // 4 cyl 736 cm³ (1969), quatre pots : velours mécanique rond et chaleureux, légère admission de carburateurs
        const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
        return { ...d, freqDebut: d.freqDebut * 0.94, freqPot: d.freqPot * 0.92, decay: d.decay * 0.94, pulseGain: 0.56, ordresGain: [0.14, 0.58, 0.28, 0.10], harmoniqueGain: 0.44, grain: 0.28, admission: 0.18, bodyHz: d.bodyHz * 0.94, bodyDb: d.bodyDb + 1.0, barkHz: 840, barkDb: 3.4, cutoffBase: Math.max(d.cutoffBase, 560), cutoffMax: 3400, metal: 0.65, metalHz: 1120, pop: 0.28, gain: d.gain * 1.08 };
      }
      case "electrique":
        return { ...p, elecFreq: 210, gain: 0.38 };
      case "nagare560":
        // Bicylindre horizontal 360° de maxi-scooter : ronronnement régulier, rond et grave dans un silencieux feutré
        return { ...p, angles: [0, 360], poids: [1.03, 0.97], freqDebut: 132, freqPot: 68, decay: 23, detache: 1.4, chute: 32, h2: 0.28, h3: 0.09, pulseGain: 0.96, ordres: [1.0, 2.0, 3.0, 4.0], ordresGain: [0.54, 0.28, 0.10, 0.04], harmoniqueGain: 0.16, grain: 0.42, admission: 0.08, souffle: 0.055, bodyHz: 94, bodyDb: 6.4, barkHz: 410, barkDb: 2.2, cutoffBase: 460, cutoffMax: 1650, pop: 0.08, gain: 0.84 };
      case "milan900":
        // 4 en ligne 948 cm³ coupleux : grosse boîte à air à l'admission, échappement sportif rauque en bas puis chantant sans stridence
        return { ...p, poids: [1.02, 0.97, 1.01, 0.98], freqDebut: 184, freqPot: 102, decay: 31, h2: 0.26, h3: 0.14, pulseGain: 0.60, ordres: [1.0, 2.0, 4.0, 6.0], ordresGain: [0.16, 0.56, 0.26, 0.07], harmoniqueGain: 0.40, grain: 0.36, admission: 0.26, souffle: 0.06, metal: 0.68, metalHz: 1040, metalSeuil: 0.55, bodyHz: 132, bodyDb: 4.8, barkHz: 780, barkDb: 4.0, cutoffBase: 580, cutoffMax: 2700, pop: 0.56, gain: 0.75 };
      case "courlis500":
        // Bicylindre parallèle 180° 471 cm³ : souple, discret, plus grave et rond qu'une petite cylindrée
        return { ...p, angles: [0, 180], poids: [1.04, 0.92], freqDebut: 150, freqPot: 80, decay: 25, detache: 1.5, chute: 34, h2: 0.26, h3: 0.10, pulseGain: 0.84, ordres: [0.5, 1.5, 2.0, 2.5], ordresGain: [0.26, 0.32, 0.36, 0.10], harmoniqueGain: 0.15, grain: 0.44, admission: 0.10, souffle: 0.055, bodyHz: 102, bodyDb: 5.5, barkHz: 480, barkDb: 2.6, cutoffBase: 460, cutoffMax: 1820, pop: 0.12, gain: 0.82 };
      case "luchs1200":
        // Flat-twin air/huile 1 170 cm³ : plus grave, sec et expressif, double mégaphone gauche
        return { ...p, angles: [0, 360], poids: [1.08, 0.92], freqDebut: 118, freqPot: 58, decay: 20, detache: 1.5, chute: 36, h2: 0.32, h3: 0.13, pulseGain: 1.18, ordres: [0.5, 1.0, 2.0, 3.0], ordresGain: [0.18, 0.58, 0.22, 0.08], harmoniqueGain: 0.18, grain: 0.62, admission: 0.16, souffle: 0.06, bodyHz: 82, bodyDb: 7.8, barkHz: 350, barkDb: 3.6, cutoffBase: 520, cutoffMax: 1850, pop: 0.72, gain: 0.86 };
      default:
        return fiche ? decliner(p, id, typeSon, genre, fiche) : p;
    }
  }

  switch (id) {
    case "citadine":
      // 3 cyl turbo discret et doux
      return { ...p, freqDebut: 158, freqPot: 90, decay: 28, pulseGain: 0.56, harmoniqueGain: 0.26, bodyHz: 115, barkHz: 520, barkDb: 2.0, cutoffBase: 400, cutoffMax: 1550, pop: 0.0, gain: 0.68 };
    case "gti":
      // 4 cyl turbo sportif
      return { ...p, freqDebut: 175, freqPot: 100, decay: 30, pulseGain: 0.60, harmoniqueGain: 0.34, bodyHz: 125, barkHz: 720, cutoffBase: 480, cutoffMax: 2250, pop: 0.60, gain: 0.74 };
    case "coupe":
      // Boxer 2,0 atmosphérique à collecteurs égaux
      return { ...p, ...BOXER_EGAL, freqDebut: 185, freqPot: 108, decay: 31, pulseGain: 0.56, harmoniqueGain: 0.36, bodyHz: 135, barkHz: 780, cutoffBase: 520, cutoffMax: 2150, pop: 0.34, gain: 0.74 };
    case "berline_l6":
      // 6 en ligne turbo : la râpe métallique de la famille, en plus feutré
      return { ...p, ...RAPE_L6, grain: 0.34, metal: 1.9, cutoffMax: 3300 };
    case "godai34":
    case "kaminari": {
      // Six en ligne biturbo japonais des années 90 : même râpe, échappement plus libre, sifflement contenu
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, ...RAPE_L6, ordresGain: id === "godai34" ? [0.20, 0.52, 0.30, 0.32] : [0.16, 0.56, 0.24, 0.32], cutoffMax: Math.max(3400, d.cutoffMax) };
    }
    case "gransport":
    case "tempete": {
      // V12 modernes : les deux bancs de six se répondent (ordres 3 et 9) sous l'ordre 6, éclat des collecteurs en montant
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, poids: RAPE_V12, ordres: [3, 4.5, 6, 9], ordresGain: id === "gransport" ? [0.40, 0.13, 0.56, 0.15] : [0.34, 0.16, 0.56, 0.17], grain: 0.3, admission: 0.2, metal: 1.0, metalHz: id === "gransport" ? 1020 : 1100, metalSeuil: 0.42, barkHz: d.barkHz * 0.72, barkDb: 4.5, cutoffMax: Math.min(3900, d.cutoffMax), vie: 0.5 };
    }
    case "muscle_v8":
      // V8 cross-plane glougloutant
      return p;
    case "rallye":
      // Boxer 4 rumble
      return p;
    case "heritage": {
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, grain: 0.36, admission: 0.2, metal: 1.9, metalHz: 1220, cutoffMax: Math.min(4600, d.cutoffMax) };
    }
    case "supercar":
      // V10 aigu et rageur
      return p;
    case "4x4":
      // V6 grave et coupleux
      return { ...p, freqDebut: 128, freqPot: 76, decay: 24, pulseGain: 0.72, ordres: [1.0, 1.5, 3.0, 4.5], ordresGain: [0.24, 0.44, 0.26, 0.10], harmoniqueGain: 0.28, bodyHz: 94, bodyDb: 6.0, barkHz: 420, barkDb: 2.0, cutoffBase: 380, cutoffMax: 1450, pop: 0.04, gain: 0.72 };
    case "electrique":
      return { ...p, elecFreq: 157, gain: 0.36 };
    case "onyx":
      return fiche ? decliner({ ...p, ...BOXER_EGAL, h2: 0.24, pulseGain: 0.66, pop: 0.45 }, id, typeSon, genre, fiche) : { ...p, ...BOXER_EGAL };
    case "emissaire_elec":
      // Utilitaire électrique : souffle rond, un cheveu au-dessus des berlines de même puissance
      return { ...p, elecFreq: 178, gain: 0.34 };
    case "braise":
      return { ...p, elecFreq: 152, gain: 0.36 };
    case "eclair_r2":
      return { ...p, elecFreq: 104, gain: 0.27 };
    case "isar321":
      // Six en ligne 3,2 de la génération d'avant : même famille que `isar343`, plus rond et plus boisé, l'ordre 1,5 des collecteurs plus présent, l'éclat retenu jusqu'à 7 600 tr/min
      return { ...p, poids: [1.12, 0.90, 1.07, 0.88, 1.10, 0.90], freqDebut: 190, freqPot: 108, decay: 32, h2: 0.30, h3: 0.17, pulseGain: 0.66, ordres: [1.5, 3.0, 4.5, 6.0], ordresGain: [0.32, 0.55, 0.25, 0.20], harmoniqueGain: 0.37, souffle: 0.05, grain: 0.38, admission: 0.25, metal: 1.3, metalHz: 1040, bodyHz: 138, bodyDb: 4.2, barkHz: 790, barkDb: 5.0, cutoffBase: 800, cutoffMax: 2600, pop: 0.48, gain: 0.74 };
    case "isar343":
      // Six en ligne 3,2 atmosphérique à six papillons et deux collecteurs de trois : feutré en bas, puis râpe cuivrée (ordres 1,5 et 4,5 entre les ordres 3 et 6) et plainte métallique vers 8 000 tr/min
      return { ...p, poids: [1.08, 0.95, 1.04, 0.92, 1.06, 0.94], freqDebut: 204, freqPot: 116, decay: 33, h2: 0.30, h3: 0.18, pulseGain: 0.66, ordres: [1.5, 3.0, 4.5, 6.0], ordresGain: [0.22, 0.58, 0.19, 0.28], harmoniqueGain: 0.36, souffle: 0.05, grain: 0.36, admission: 0.2, metal: 1.4, metalHz: 1120, bodyHz: 146, bodyDb: 4.5, barkHz: 880, barkDb: 5.0, cutoffBase: 820, cutoffMax: 2700, pop: 0.42, gain: 0.72 };
    case "kitsune_240":
      // Six en ligne 2,4 à carburateurs (1970), deux collecteurs de trois : le grain de `kitsune_370`, apprécié à l'écoute, en plus ancien : l'ordre 1,5 des collecteurs presque aussi fort que l'ordre 3, l'éclat retenu, l'admission rauque. Un ordre 3 seul s'entend comme un quatre cylindres.
      return { ...p, poids: [1.18, 0.80, 1.14, 0.82, 1.17, 0.79], freqDebut: 196, freqPot: 112, decay: 32, h2: 0.30, h3: 0.18, pulseGain: 0.66, ordres: [1.5, 3.0, 4.5, 6.0], ordresGain: [0.46, 0.46, 0.32, 0.16], harmoniqueGain: 0.38, souffle: 0.05, grain: 0.36, admission: 0.26, bodyHz: 140, bodyDb: 3, barkHz: 720, barkDb: 5.2, cutoffBase: 820, cutoffMax: 3000, metal: 1.6, metalHz: 1180, pop: 0.58, gain: 0.8 };
    case "selkie_r":
      // Même V8 5.0 à compresseur que `ravenscar`, échappement à clapets ouvert : coups plus inégaux et plus détachés, médium qui aboie, râle au lever de pied
      return {
        ...p, angles: [0, 90, 180, 270, 360, 450, 540, 630], poids: [1.26, 0.72, 0.76, 1.20, 0.74, 1.24, 1.16, 0.74], cames: 0.28,
        freqDebut: 146, freqPot: 72, decay: 24, chute: 26, h2: 0.38, h3: 0.20, pulseGain: 0.82, ordres: [1.5, 2.0, 2.5, 4.0], ordresGain: [0.34, 0.42, 0.28, 0.46], harmoniqueGain: 0.54,
        grain: 0.48, admission: 0.20, souffle: 0.045, metal: 1.0, metalHz: 1060, metalSeuil: 0.42, bodyHz: 100, bodyDb: 6, barkHz: 640, barkDb: 4.6, cutoffBase: 660, cutoffMax: 3050, pop: 1, gain: 0.68,
      };
    case "ravenscar":
      // V8 5.0 à vilebrequin en croix suralimenté par compresseur : gras et bien rond, plus ouvert qu'un biturbo puisqu'aucune turbine ne hache l'échappement ; les ordres 1,5 et 2,5 battent sous l'ordre 4
      return {
        ...p, angles: [0, 90, 180, 270, 360, 450, 540, 630], poids: [1.20, 0.78, 0.82, 1.15, 0.80, 1.18, 1.12, 0.80], cames: 0.24,
        freqDebut: 138, freqPot: 70, decay: 26, chute: 26, h2: 0.36, h3: 0.18, pulseGain: 0.76, ordres: [1.5, 2.0, 2.5, 4.0], ordresGain: [0.26, 0.38, 0.22, 0.44], harmoniqueGain: 0.50,
        grain: 0.40, admission: 0.20, souffle: 0.045, metal: 0.8, metalHz: 1020, metalSeuil: 0.44, bodyHz: 96, bodyDb: 5.8, barkHz: 580, barkDb: 3.6, cutoffBase: 600, cutoffMax: 2800, pop: 0.7, gain: 0.68,
      };
    case "selkie42":
      // Six en ligne 4,2 à longue course et trois carburateurs (1965) : plus grave et plus plein que `kitsune_240`, l'ordre 3 en tête, l'ordre 1,5 des deux collecteurs pour le grain, peu d'éclat puisqu'il ne dépasse guère 6 000 tr/min
      return { ...p, poids: [1.15, 0.86, 1.10, 0.84, 1.13, 0.85], freqDebut: 158, freqPot: 86, decay: 28, h2: 0.32, h3: 0.17, pulseGain: 0.74, ordres: [1.5, 3.0, 4.5, 6.0], ordresGain: [0.40, 0.54, 0.28, 0.20], harmoniqueGain: 0.38, souffle: 0.04, grain: 0.38, admission: 0.26, bodyHz: 112, bodyDb: 5, barkHz: 620, barkDb: 5, cutoffBase: 760, cutoffMax: 2500, metal: 1.1, metalHz: 1060, pop: 0.56, gain: 0.8 };
    case "brise":
    case "brise_rf": {
      // Quatre cylindres 2.0 atmosphérique qui tourne jusqu'à 7 500 tr/min : grain chaud d'admission dès 3 000 tr/min, montée franche et ronde, échappement d'origine. Le toit rigide feutre un peu le haut du spectre.
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p, ferme = id === "brise_rf";
      return {
        ...d, freqDebut: d.freqDebut * 1.03, freqPot: d.freqPot * 1.02, pulseGain: 0.57, ordres: [2, 4, 6, 1], ordresGain: [0.54, 0.33, 0.15, 0.09], harmoniqueGain: 0.35, poids: [1.06, 0.95, 1.04, 0.95],
        grain: 0.33, admission: 0.21, souffle: 0.04, metal: 0.80, metalHz: 1080, bodyDb: d.bodyDb - 0.4, barkHz: 760, barkDb: 3.2, cutoffBase: Math.max(d.cutoffBase, 600), cutoffMax: ferme ? 2850 : 3050, pop: 0.26,
      };
    }
    case "sorano2000": {
      // Quatre cylindres 2.0 à deux profils de cames : rond et discret jusqu'à 6 000 tr/min, puis un cri plein et tendu jusqu'à 9 000.
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return {
        ...d, freqDebut: d.freqDebut * 1.08, freqPot: d.freqPot * 1.06, pulseGain: 0.52, ordres: [2, 4, 6, 3], ordresGain: [0.50, 0.42, 0.20, 0.10], harmoniqueGain: 0.40, poids: [1.05, 0.94, 1.03, 0.97],
        grain: 0.30, admission: 0.26, souffle: 0.045, metal: 1.15, metalHz: 1120, came: 0.655, bodyDb: d.bodyDb - 1, barkHz: 900, barkDb: 3.4, cutoffBase: Math.max(d.cutoffBase, 620), cutoffMax: 3300, pop: 0.22,
      };
    }
    case "kitsune_370": {
      // V6 3,7 atmo : timbre cuivré en trompette, grave en bas et cri rauque dans les tours
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, ordresGain: [0.52, 0.38, 0.34, 0.08], harmoniqueGain: 0.35, grain: 0.34, admission: 0.20, barkHz: 660, barkDb: 5.5, cutoffBase: Math.max(d.cutoffBase, 720), cutoffMax: 3300, metal: 1.7, metalHz: 1180, pop: 0.50 };
    }
    case "m4": {
      // 6 en ligne 3,0 biturbo sportif : bas-médium épais et rauque, aigus retenus, pétarades franches
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, poids: [1.06, 0.95, 1.04, 0.94, 1.05, 0.96], pulseGain: 0.48, ordresGain: [0.11, 0.58, 0.34, 0.11], harmoniqueGain: 0.42, grain: 0.40, admission: 0.16, bodyDb: d.bodyDb + 0.5, barkHz: 760, barkDb: 4.6, cutoffBase: d.cutoffBase, cutoffMax: 3200, metal: 1.8, metalHz: 1160, pop: 0.85 };
    }
    case "saetta": {
      // 4 cyl 2,0 16S turbo de rallye : bourru et grave en bas, retours sourds au lever de pied
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, poids: [1.08, 0.93, 1.06, 0.92], freqDebut: d.freqDebut * 0.93, freqPot: d.freqPot * 0.92, decay: d.decay * 0.92, pulseGain: 0.62, ordresGain: [0.18, 0.54, 0.26, 0.08], harmoniqueGain: 0.31, grain: 0.42, admission: 0.18, bodyHz: d.bodyHz * 0.94, bodyDb: d.bodyDb + 1.0, barkHz: 680, barkDb: 3.4, cutoffBase: Math.max(d.cutoffBase, 580), cutoffMax: 2650, metal: 0.45, metalHz: 1080, pop: 0.82, gain: d.gain * 0.84 };
    }
    case "raiden": {
      // V6 3,0 atmo central : propre en bas, voix nerveuse et légèrement métallique passé 5 800 tr/min
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, poids: [1.14, 0.84, 1.12, 0.86, 1.13, 0.85], freqDebut: d.freqDebut * 1.12, freqPot: d.freqPot * 1.10, pulseGain: 0.58, ordresGain: [0.32, 0.48, 0.38, 0.10], harmoniqueGain: 0.38, grain: 0.30, admission: 0.22, bodyHz: d.bodyHz * 1.12, barkHz: 860, barkDb: 4.8, cutoffBase: Math.max(d.cutoffBase, 720), cutoffMax: 3850, metal: 1.9, metalHz: 1250, metalSeuil: 0.55, pop: 0.52 };
    }
    case "s16": case "griffe2_cc20": case "griffe2_rc": {
      // 4 cyl 2,0 16S atmo : léger et vif, rond en bas puis alerte et un peu rauque dans les tours
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, pulseGain: 0.58, ordresGain: [0.15, 0.52, 0.34, 0.10], harmoniqueGain: 0.34, grain: 0.36, admission: 0.22, barkHz: 910, barkDb: 3.2, cutoffBase: Math.max(d.cutoffBase, 640), cutoffMax: 3150, metal: 0.65, metalHz: 1180, pop: 0.42 };
    }
    case "griffe19": {
      // 4 cyl 1,9 8S atmo années 80 : plus brut et râpeux, pot court, admission directe légère
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, poids: [1.08, 0.92, 1.06, 0.93], freqDebut: d.freqDebut * 0.96, freqPot: d.freqPot * 0.95, pulseGain: 0.66, ordresGain: [0.20, 0.54, 0.30, 0.09], harmoniqueGain: 0.30, grain: 0.46, admission: 0.24, barkHz: 820, barkDb: 3.8, cutoffBase: Math.max(d.cutoffBase, 560), cutoffMax: 3300, metal: 0.70, metalHz: 1100, pop: 0.68, gain: d.gain * 0.94 };
    }
    case "swift": {
      // Petit 4 cyl 1,6 atmo nerveux : léger en bas, pétillant et vif passé 4 500 tr/min
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, freqDebut: d.freqDebut * 1.06, freqPot: d.freqPot * 1.05, pulseGain: 0.54, ordresGain: [0.13, 0.56, 0.34, 0.11], harmoniqueGain: 0.34, grain: 0.32, admission: 0.24, bodyDb: d.bodyDb - 0.8, barkHz: 980, barkDb: 3.0, cutoffBase: Math.max(d.cutoffBase, 640), cutoffMax: 3450, metal: 0.65, metalHz: 1220, metalSeuil: 0.56, pop: 0.35 };
    }
    case "cantata":
      // V12 3.0 à 60° et six carburateurs double corps. L'ordre 6 porte la note, avec les ordres 9 et 12 au-dessus : c'est leur empilement qui fait entendre douze cylindres.
      // Les ordres 4,5 et 7,5 des collecteurs de trois ne donnent qu'un grain, à −10 dB et au-dessous (relevés au ralenti dans de vrais enregistrements : −6 à −22 dB).
      // Plus forts, l'oreille cale la note sur l'ordre 1,5 et entend un quatre cylindres : contrôle `.reprise/hauteur.mts`, avec `.reprise/timbre.mts` pour l'aigu.
      return {
        ...p,
        poids: [1.11, 0.94, 1.06, 0.89, 1.08, 0.92, 1.09, 0.93, 1.04, 0.88, 1.10, 0.95],
        cames: 0.18,
        freqDebut: 205, freqPot: 122, decay: 40, h2: 0.18, h3: 0.07, pulseGain: 0.30,
        ordres: [3.0, 4.5, 6.0, 7.5, 9.0, 12.0, 18.0], ordresGain: [0.28, 0.18, 0.54, 0.13, 0.31, 0.21, 0.08], harmoniqueGain: 0.62,
        grain: 0.34, admission: 0.26, carbus: 1.1, souffle: 0.035, metal: 0.7, metalHz: 820,
        bodyHz: 230, bodyDb: 5, barkHz: 610, barkDb: 5.5,
        cutoffBase: 620, cutoffMax: 1250, pop: 0.72, gain: 0.54,
      };
    case "fleuret430":
      // V6 3.5 à compresseur central arrière, ligne titane : rauque et plein, aucune stridence.
      return {
        ...p,
        poids: [1.20, 0.76, 1.16, 0.80, 1.18, 0.76],
        freqDebut: 152, freqPot: 84, decay: 27, h2: 0.34, h3: 0.16, pulseGain: 0.74,
        ordres: [1.5, 3.0, 4.5, 7.5], ordresGain: [0.54, 0.42, 0.28, 0.04], harmoniqueGain: 0.38,
        grain: 0.36, admission: 0.22, souffle: 0.065, metal: 0.75, metalHz: 1080, metalSeuil: 0.55,
        bodyHz: 108, bodyDb: 6.2, barkHz: 620, barkDb: 5.2,
        cutoffBase: 640, cutoffMax: 2550, pop: 0.72, gain: 0.76,
      };
    case "alcyon":
      // V6 3.5 à compresseur GT : même famille, un peu plus rond et feutré en bas.
      return {
        ...p,
        poids: [1.16, 0.82, 1.14, 0.84, 1.15, 0.82],
        freqDebut: 144, freqPot: 80, decay: 26, h2: 0.32, h3: 0.14, pulseGain: 0.68,
        ordres: [1.5, 3.0, 4.5, 7.5], ordresGain: [0.50, 0.44, 0.26, 0.04], harmoniqueGain: 0.38,
        grain: 0.30, admission: 0.18, souffle: 0.06, metal: 0.55, metalHz: 1040, metalSeuil: 0.62,
        bodyHz: 100, bodyDb: 6.0, barkHz: 560, barkDb: 4.5,
        cutoffBase: 580, cutoffMax: 2350, pop: 0.48, gain: 0.74,
      };
    case "sylphe":
      // Petit 4 cyl 1.8 atmosphérique léger et vif, métal discret dans les tours.
      return {
        ...p,
        poids: [1.06, 0.94, 1.05, 0.95],
        freqDebut: 204, freqPot: 112, decay: 33, h2: 0.24, h3: 0.13, pulseGain: 0.58,
        ordres: [1.0, 2.0, 4.0, 6.0], ordresGain: [0.16, 0.56, 0.32, 0.08], harmoniqueGain: 0.36,
        grain: 0.34, admission: 0.22, souffle: 0.06, metal: 0.85, metalHz: 1150, metalSeuil: 0.52,
        bodyHz: 148, bodyDb: 4.0, barkHz: 880, barkDb: 3.8,
        cutoffBase: 620, cutoffMax: 2600, pop: 0.40, gain: 0.74,
      };
    case "bramwell_s":
      // V8 4.0 biturbo à vilebrequin en croix (sportive) : grave, gras et claquant, ordres 4 et 2 nourris avec 1,5 et 2,5 en irrégularité, ralenti grondeur, montée chaude et pleine.
      return {
        ...p,
        angles: [0, 90, 180, 270, 360, 450, 540, 630],
        poids: [1.24, 0.72, 0.78, 1.18, 0.74, 1.22, 1.14, 0.76],
        cames: 0.28,
        freqDebut: 128, freqPot: 64, decay: 24, chute: 26, h2: 0.36, h3: 0.17, pulseGain: 0.78,
        ordres: [1.5, 2.0, 2.5, 4.0], ordresGain: [0.24, 0.44, 0.20, 0.64], harmoniqueGain: 0.54,
        grain: 0.42, admission: 0.18, souffle: 0.050, metal: 0.65, metalHz: 980, metalSeuil: 0.44,
        bodyHz: 88, bodyDb: 6.0, barkHz: 540, barkDb: 5.5,
        cutoffBase: 560, cutoffMax: 2850, pop: 1.0, gain: 0.76,
      };
    case "belgrave":
      // V8 4.0 biturbo à vilebrequin en croix (grand tourisme) : plus baryton, velouté et profond, distinct de bramwell_s, sterling et muscle_v8.
      return {
        ...p,
        angles: [0, 90, 180, 270, 360, 450, 540, 630],
        poids: [1.16, 0.80, 0.84, 1.13, 0.81, 1.15, 1.09, 0.84],
        cames: 0.14,
        freqDebut: 114, freqPot: 58, decay: 21, chute: 20, h2: 0.32, h3: 0.13, pulseGain: 0.70,
        ordres: [1.5, 2.0, 2.5, 4.0], ordresGain: [0.18, 0.50, 0.14, 0.58], harmoniqueGain: 0.50,
        grain: 0.28, admission: 0.14, souffle: 0.042, metal: 0.28, metalHz: 860, metalSeuil: 0.52,
        bodyHz: 80, bodyDb: 5.8, barkHz: 440, barkDb: 4.4,
        cutoffBase: 460, cutoffMax: 2350, pop: 0.78, gain: 0.76,
      };
    case "abisko": {
      // 5 cyl 2.3 turbo de 1995 : battement rauque d'ordre 2,5 et touche métallique mesurée sous 1 500 Hz
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, poids: [1.12, 0.90, 1.07, 0.87, 1.04], ordres: [0.5, 2.5, 5.0, 7.5], ordresGain: [0.22, 0.64, 0.30, 0.12], grain: 0.40, admission: 0.16, metal: 1.05, metalHz: 1020, metalSeuil: 0.45, bodyHz: 118, bodyDb: 5.2, barkHz: 680, barkDb: 4.8, souffle: 0.075, cutoffBase: 500, cutoffMax: 2450, pop: 0.55 };
    }
    case "solvik": {
      // 4 cyl 1.8 à deux carburateurs des années 60 : rond, chaleureux, légère aspiration
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, carbus: 0.65, admission: 0.26, grain: 0.34, metal: 0.40, metalHz: 960, souffle: 0.06, cutoffBase: 460, cutoffMax: 2250, pop: 0.32 };
    }
    case "nordmark": {
      // 4 cyl 2.0 turbo micro-hybride récent : feutré et propre, sans pétarade
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, pop: 0, souffle: 0.06, grain: 0.22, metal: 0.25, cutoffBase: 380, cutoffMax: 1850, barkDb: 2.2 };
    }
    case "tirreno_s":
      // V8 4.7 atmosphérique à vilebrequin en croix : grave, charnu et chaleureux en bas, puis chantant et ouvert vers 7 500 tr/min sans stridence ni souffle.
      return {
        ...p,
        angles: [0, 90, 180, 270, 360, 450, 540, 630],
        poids: [1.20, 0.78, 0.82, 1.16, 0.79, 1.19, 1.12, 0.81],
        cames: 0.16,
        freqDebut: 138, freqPot: 72, decay: 25, chute: 24, h2: 0.32, h3: 0.16, pulseGain: 0.72,
        ordres: [1.5, 2.0, 4.0, 6.0], ordresGain: [0.18, 0.36, 0.66, 0.24], harmoniqueGain: 0.56,
        grain: 0.32, admission: 0.24, souffle: 0.045, metal: 1.05, metalHz: 1120, metalSeuil: 0.52,
        bodyHz: 92, bodyDb: 6.2, barkHz: 760, barkDb: 5.4,
        cutoffBase: 540, cutoffMax: 3350, pop: 0.82, gain: 0.75,
      };
    case "maelstrom":
      // V6 3.5 à 90° biturbo venu de la compétition : grave, rocailleux et sourd derrière ses turbines ; ordre 3 plein, ordre 1,5 du vilebrequin bien présent, aigu éteint
      return {
        ...p, angles: [0, 120, 240, 360, 480, 600], poids: [1.24, 0.78, 1.20, 0.76, 1.22, 0.80],
        freqDebut: 138, freqPot: 70, decay: 25, h2: 0.34, h3: 0.17, pulseGain: 0.76, ordres: [1.5, 3.0, 4.5, 6.0], ordresGain: [0.50, 0.58, 0.24, 0.12], harmoniqueGain: 0.48,
        grain: 0.46, admission: 0.16, souffle: 0.05, metal: 0.7, metalHz: 980, metalSeuil: 0.5, bodyHz: 96, bodyDb: 6, barkHz: 600, barkDb: 4.6, cutoffBase: 520, cutoffMax: 2550, pop: 0.8, gain: 0.76,
      };
    case "sirio_v6":
      // V6 3.0 90° biturbo central arrière : tendu, plein et musical jusqu'à 8 000 tr/min, souffle contenu, aucune stridence.
      return {
        ...p,
        angles: [0, 120, 240, 360, 480, 600],
        poids: [1.16, 0.82, 1.14, 0.84, 1.15, 0.83],
        freqDebut: 162, freqPot: 88, decay: 29, h2: 0.30, h3: 0.16, pulseGain: 0.66,
        ordres: [1.5, 3.0, 4.5, 6.0], ordresGain: [0.42, 0.52, 0.28, 0.18], harmoniqueGain: 0.46,
        grain: 0.34, admission: 0.20, souffle: 0.050, metal: 0.85, metalHz: 1140, metalSeuil: 0.56,
        bodyHz: 112, bodyDb: 5.4, barkHz: 720, barkDb: 4.8,
        cutoffBase: 540, cutoffMax: 2950, pop: 0.72, gain: 0.74,
      };
    case "versant": {
      // 4 cyl 1.5 turbo diesel moderne bien isolé : claquement discret, grave rond et feutré
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, freqDebut: 132, freqPot: 58, decay: 29, claque: 0.28, grain: 0.18, souffle: 0.045, bodyHz: 84, barkHz: 510, barkDb: 1.6, cutoffBase: 620, cutoffMax: 1380, pop: 0 };
    }
    case "plai": {
      // 4 cyl 1.5 turbo diesel plus rustique : claquement plus franc, timbre plus mécanique
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, freqDebut: 148, freqPot: 65, decay: 31, claque: 0.42, grain: 0.28, souffle: 0.055, bodyHz: 94, barkHz: 610, barkDb: 2.3, cutoffBase: 720, cutoffMax: 1620, pop: 0 };
    }
    case "biglia": {
      // 4 cyl 1.2 8S atmosphérique doux : rond et alerte sans agressivité
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, freqDebut: 205, freqPot: 118, decay: 33, ordresGain: [0.14, 0.56, 0.28, 0.08], harmoniqueGain: 0.34, grain: 0.22, admission: 0.10, metal: 0.22, metalHz: 920, bodyHz: 150, bodyDb: 3.0, barkHz: 780, barkDb: 2.0, cutoffBase: 480, cutoffMax: 1920, souffle: 0.045, pop: 0 };
    }
    case "rainette": {
      // 4 cyl 1.2 culbuté à chaîne (1993) : timbre léger, granuleux et rétro
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, poids: [1.06, 0.94, 1.05, 0.95], freqDebut: 186, freqPot: 102, decay: 29, ordresGain: [0.18, 0.52, 0.26, 0.09], harmoniqueGain: 0.30, grain: 0.34, admission: 0.14, claque: 0.08, metal: 0.28, metalHz: 880, bodyHz: 136, bodyDb: 3.6, barkHz: 690, barkDb: 2.6, cutoffBase: 510, cutoffMax: 1780, souffle: 0.05, pop: 0.05 };
    }
    case "belvedere":
    case "tarn7_10":
    case "tarn7_10a":
    case "mirabelle":
    case "codru":
    case "luciole":
    case "pastille": {
      // Trois cylindres de grande série : ronronnement sourd derrière un gros silencieux, ni éclat métallique ni râpe
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, pulseGain: 0.5, ordresGain: [0.14, 0.5, 0.12, 0.02], harmoniqueGain: 0.12, grain: 0.14, admission: 0.03, souffle: 0.06, metal: 0.12, barkHz: 380, barkDb: 0, cutoffBase: 380, cutoffMax: 820, pop: 0, gain: 0.5, discret: 0.6 };
    }
    case "noisette": {
      // 3 cyl 1.0 atmosphérique vif : rythme trois cylindres joyeux sans stridence
      const d = fiche ? decliner(p, id, typeSon, genre, fiche) : p;
      return { ...d, freqDebut: 198, freqPot: 114, decay: 32, ordresGain: [0.15, 0.54, 0.32, 0.10], harmoniqueGain: 0.34, grain: 0.28, admission: 0.14, metal: 0.30, metalHz: 980, bodyHz: 144, bodyDb: 3.4, barkHz: 710, barkDb: 2.6, cutoffBase: 520, cutoffMax: 2050, souffle: 0.05, pop: 0 };
    }
    default:
      // Les versions d'une même voiture partagent le timbre du modèle d'origine ; les régimes et la charge, tirés de la fiche, font la différence.
      return fiche ? decliner(p, id.startsWith("berl2_") ? "berlinette250" : id, typeSon, genre, fiche) : p;
  }
}

/** Niveau du moteur selon le régime : un petit moteur discret s'efface au ralenti et retrouve sa voix en montant. */
export function presence(p: ProfilMoteur, tours: number, ralenti: number): number {
  const k = Math.max(0, Math.min(1, tours / Math.max(1, ralenti) - 1)), d = p.discret ?? 1; return d + (1 - d) * k * k * (3 - 2 * k);
}

interface VoixPot {
  env: number;
  phase: number;
  freq: number;
  freqFin: number;
  decay: number;
  /** Part gardée d'un point au suivant, tirée de `decay` une fois par coup. */
  garde: number;
  amp: number;
  /** Montée de l'attaque, 0 à 1 en une milliseconde : le coup est rond, sans claquement. */
  att: number;
}

/** Implémentation DSP pure (utilisée par les tests unitaires Node). */
export class SyntheMoteur {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private sr: number;
  private profil: ProfilMoteur;
  private phase = 0;
  private seed = 2463534242;
  private voix: VoixPot[] = Array.from({ length: 4 }, () => ({ env: 0, phase: 0, freq: 80, freqFin: 60, decay: 20, garde: 0, amp: 0, att: 1 }));
  private nextVoix = 0;
  private ordPhases: number[] = [0, 0, 0, 0, 0, 0, 0, 0];
  private bruitLp1 = 0;
  private bruitLp2 = 0;
  private ruptPhase = 0; private ruptPas = 1; private tubeA = 0; private tubeA2 = 0; private tubeB = 0; private tubeB2 = 0;
  private dcPrevX = 0;
  private dcPrevY = 0;
  private elecPhase = 0;
  private gearPhase = 0;
  private limite = 0; private came = 0; private rondeur = 0; private raideur = 0; private biais = 0; private rude = 1; private rudeCible = 1; private reste = 0; private grainEnv = 0; private grainA = 0; private grainB = 0; private flotte = 0; private flotteCible = 0; private ferme = 0; private ouvre = 0;
  private vieAttend = 0; private vieCible: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0]; private vieVa: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0]; private vieGain: number[] = [0, 0, 0, 0, 0, 0, 0, 0]; private viePhase: number[] = [1, 1, 1, 1, 1, 1, 1, 1]; private vieEclat = 1; private vieRegime = 0; private vieTic = 15;
  private secousse = 0; private sousBas = 0; private sousBande = 0; private claqueEnv = 0; private claqueA = 0; private claqueB = 0; private carbA = 0; private carbB = 0;

  constructor(sampleRate: number, profil: ProfilMoteur) {
    this.sr = sampleRate;
    this.profil = profil;
  }

  changerProfil(p: ProfilMoteur) {
    this.profil = p;
    for (const v of this.voix) v.env = 0;
  }

  declencherPop(force = 0.8) {
    const v = this.voix[this.nextVoix];
    this.nextVoix = (this.nextVoix + 1) & 3;
    v.env = Math.max(v.env * 0.25, force * 0.85);
    v.phase = 0; v.att = 0;
    v.freq = 95 + this.alea() * 38;
    v.freqFin = 52 + this.alea() * 14;
    v.decay = 30 + this.alea() * 10; v.garde = Math.exp(-v.decay / this.sr);
    v.amp = 1;
  }

  private alea(): number {
    let x = this.seed | 0;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.seed = x | 0;
    return ((x >>> 0) % 100000) / 100000;
  }

  echantillon(rpm: number, charge: number, rupteur: number, vitesse: number, decel: number): number {
    const p = this.profil;
    const white = this.alea() * 2 - 1;

    if (p.electrique) {
      if (vitesse < 0.25 && rpm < 20) return 0;
      const fBase = (p.elecFreq ?? 180) + (rpm / Math.max(1, rupteur)) * 460;
      this.elecPhase = (this.elecPhase + fBase / this.sr) % 1;
      this.gearPhase = (this.gearPhase + (fBase * 2.48) / this.sr) % 1;
      const onduleur = Math.sin(this.elecPhase * 6.2831853) * 0.65;
      const reducteur = Math.sin(this.gearPhase * 6.2831853) * 0.08;
      const env = Math.min(1, vitesse / 12) * (0.42 + 0.58 * charge);
      return (onduleur + reducteur) * env * p.gain;
    }

    if (rpm < 40) return 0;

    // Avance de phase sur deux tours (720°) : un cycle 4 temps, deux cycles 2 temps
    const prev = this.phase;
    // Grain : le régime flotte d'un cycle à l'autre, et gaz coupés le moteur s'assourdit au lieu de chanter
    if (p.grain) {
      this.ouvre += (charge - this.ouvre) * (10 / this.sr);
      this.flotte += (this.flotteCible - this.flotte) * (60 / this.sr);
      this.ferme += ((charge < 0.06 && decel > 0.1 ? 1 - (p.chant || 0) : 0) - this.ferme) * (18 / this.sr);
    }
    const pousse = 1 - this.ferme;
    if (p.came) this.came += ((charge > 0.3 && rpm / rupteur > p.came - (this.came > 0.5 ? 0.02 : 0) ? 1 : 0) - this.came) * (22 / this.sr);
    // Vie de la voix, recalculée tous les seize points : rien de tout cela ne bouge plus vite, et le téléphone n'y perd rien.
    const vie = (p.vie || 0) * (0.6 + 0.5 * this.ouvre), nOrdres = p.ordres.length;
    if (vie && (this.vieTic = (this.vieTic + 1) & 15) === 0) {
      if ((this.vieAttend -= 16 / this.sr) <= 0) { this.vieAttend = 0.03 + 0.06 * this.alea(); for (let i = 0; i <= nOrdres; i++) this.vieCible[i] = this.alea() * 2 - 1; }
      for (let i = 0; i <= nOrdres; i++) this.vieVa[i] += (this.vieCible[i] - this.vieVa[i]) * (560 / this.sr);
      for (let i = 0; i < nOrdres; i++) {
        const o = p.ordres[i], h = ((rpm / 60) * o) / (p.ligne || 220);
        const ligne = 1 + vie * (0.33 * Math.sin(h * 6.2831853 + 1.5708) + 0.22 * Math.sin(h * 3.4331 + 2.5708)), collecteur = (o * 2) % p.angles.length ? 0.75 + 0.35 * this.ouvre : 1;
        this.vieGain[i] = (p.ordresGain[i] || 0) * (1 + 0.65 * vie * this.vieVa[i]) * ligne * collecteur; this.viePhase[i] = 1 + vie * 0.12 * this.vieVa[i + 1];
      }
      this.vieEclat = 1 + 0.65 * vie * this.vieVa[nOrdres]; this.vieRegime = vie * 0.012 * this.vieVa[nOrdres >> 1];
    }
    const pas = p.boiterie ? 1 + p.boiterie * Math.max(0, 1 - Math.max(0, rpm - 900) / 1300) * Math.cos((this.phase - 157) * 0.0087266) : 1;
    this.phase = (this.phase + ((rpm / 60) * 360 * pas * (1 + this.flotte + this.vieRegime)) / this.sr) % 720;
    const fracRpm = Math.min(1.15, rpm / Math.max(1, rupteur));
    // Deux temps : entrée dans la plage de puissance (0 = creux, 1 = plein)
    const tb = p.bande ? Math.min(1, Math.max(0, (fracRpm - p.bande[0]) / (p.bande[1] - p.bande[0]))) : 0;
    const plein = tb * tb * (3 - 2 * tb) * (0.2 + 0.8 * charge);
    // Explosions resserrées (0 au ralenti, 1 en plein chant) : les irrégularités, vivantes coup par coup, y deviendraient un grésillement.
    const feux = (rpm * p.angles.length) / 120, serre = (feux * feux) / (feux * feux + 3600), libreJeu = 1 - (0.88 - 0.25 * (p.vie || 0)) * serre;

    // Rupteur réel (~17 Hz de coupure d'allumage franche)
    const auRupteur = rpm >= rupteur * 0.985;
    if (auRupteur) { this.ruptPhase += (15 * this.ruptPas) / this.sr; if (this.ruptPhase >= 1) { this.ruptPhase -= 1; this.ruptPas = 0.7 + 0.6 * this.alea(); } } else this.ruptPhase = 0;
    // Le rupteur coupe l'allumage par paquets (« ta-ta-ta ») d'une durée un peu inégale, sinon on entend un trémolo ; le chant s'efface en douceur.
    const coupe = auRupteur && this.ruptPhase > 0.42;
    this.limite += ((coupe ? 1 : 0) - this.limite) * (160 / this.sr);

    // Déclenchement d'une voix de chambre d'échappement à chaque angle d'allumage
    const angles = p.angles;
    for (let i = 0; i < angles.length; i++) {
      const a = angles[i];
      const passe = this.phase >= prev ? (prev <= a && a < this.phase) : (a >= prev || a < this.phase);
      if (passe && !coupe) {
        if (p.grain) { this.flotteCible = (this.alea() * 2 - 1) * (angles.length > 2 && charge < 0.2 ? 0.026 : 0.014) * libreJeu; this.rudeCible = 1 + (this.alea() - 0.5) * 0.7 * libreJeu; }
        const v = this.voix[this.nextVoix];
        this.nextVoix = (this.nextVoix + 1) & 3;
        const ecart = 0.06 * libreJeu + (p.cames || 0) * Math.max(0, 1 - fracRpm * 2.4), jit = 1 - ecart + this.alea() * 2 * ecart;
        const amp = (p.poids[i] ?? 1) * (p.grain && angles.length > 2 ? 1 + 0.17 * Math.sin(i * 2.4) : 1) * jit * (0.58 + 0.42 * charge) * (p.bande ? 0.6 + 0.55 * plein + 0.5 * Math.max(0, 1 - fracRpm * 2.4) : 1)
          * (p.rate && this.alea() < p.rate * Math.max(charge < 0.06 ? 0.55 : 0, 1 - fracRpm * 2.4 - charge) ? 0.3 : 1);
        // La voix reprise sonne encore dans les tours : ce qu'il en reste s'éteint en une milliseconde, sinon chaque coup claque.
        this.reste += (Math.sin(v.phase) * 0.78 + Math.sin(v.phase * 2) * p.h2 + Math.sin(v.phase * 3) * p.h3 * (0.4 + 0.6 * charge) * (1 + plein)) * v.env * v.att;
        const fondu = p.carbus ? 1 - 0.94 * Math.min(1, Math.max(0, (fracRpm - 0.14) / 0.18)) : 1;
        v.env = amp * fondu * (1 - this.ferme * (0.2 + this.alea() * 0.7));
        if (p.basse) this.secousse += amp * (1 - this.ferme * 0.5);
        if (p.grain) this.grainEnv = this.grainEnv * 0.3 + amp * (1 + (this.alea() - 0.5) * 0.5 * libreJeu) * (0.55 + 0.45 * charge);
        if (p.claque) this.claqueEnv = (p.poids[i] ?? 1) * (0.7 + this.alea() * 0.6) * (1 - 0.45 * charge) * (1 - 0.5 * fracRpm);
        v.phase = 0; v.att = 0;
        // La résonance monte légèrement dans les tours pour garder du mordant
        const lift = 1 + fracRpm * 0.45 + plein * 0.35;
        v.freq = p.freqDebut * lift * (1 + (this.alea() - 0.5) * 0.06 * libreJeu);
        v.freqFin = p.freqPot * (1 + fracRpm * 0.25 + plein * 0.35);
        v.decay = Math.max(p.decay * (1 + fracRpm * 0.55), ((p.detache ?? 0) * rpm * angles.length) / 120); v.garde = Math.exp(-v.decay / this.sr);
        v.amp = v.env;
      }
    }

    // Couche 1 : somme des résonateurs de chambre d'échappement (0 DC offset, pitch drop rond)
    let pulse = this.reste;
    this.reste *= 1 - 1100 / this.sr;
    for (let k = 0; k < 4; k++) {
      const v = this.voix[k];
      if (v.env < 0.001) continue;
      v.freq += (v.freqFin - v.freq) * ((p.chute ?? 16) / this.sr);
      v.phase += (v.freq * 6.2831853) / this.sr;
      const onde = Math.sin(v.phase) * 0.78 + Math.sin(v.phase * 2) * p.h2 + Math.sin(v.phase * 3) * p.h3 * (0.4 + 0.6 * charge) * (1 + plein);
      v.att += (1 - v.att) * (1100 / this.sr);
      pulse += onde * v.env * v.att * (1 - 0.7 * this.limite);
      v.env *= v.garde;
    }

    // Couche 2 : ordres harmoniques sinusoïdaux propres (chant continu dans les tours)
    const revSec = rpm / 60;
    let harm = 0;
    for (let i = 0; i < p.ordres.length; i++) {
      this.ordPhases[i] = (this.ordPhases[i] + (revSec * p.ordres[i] * (1 + this.flotte + this.vieRegime)) / this.sr) % 1;
      harm += vie ? Math.sin((this.ordPhases[i] + this.viePhase[i]) * 6.2831853) * this.vieGain[i] : Math.sin(this.ordPhases[i] * 6.2831853) * (p.ordresGain[i] ?? 0);
    }
    harm *= (0.30 + 0.70 * charge) * (0.45 + 0.55 * fracRpm) * (p.bande ? 0.35 + 1.05 * plein : 1) * (p.came ? 0.80 + 0.45 * this.came : 1) * (1 - 0.84 * this.limite) * (0.12 + 0.88 * pousse);

    // Couche 3 : souffle grave (< 340 Hz)
    this.bruitLp1 += (white - this.bruitLp1) * 0.045;
    this.bruitLp2 += (this.bruitLp1 - this.bruitLp2) * 0.045;
    const airGrave = this.bruitLp2 * p.souffle * (0.4 + 0.6 * charge) * 2.4 * (1 - 0.85 * this.limite);

    // Pétarades graves à la décélération (overrun)
    if (charge < 0.06 && decel > 0.25 && rpm > rupteur * 0.32 && p.pop > 0) {
      const proba = (p.pop * Math.min(1.4, decel)) / (this.sr * 0.22);
      if (this.alea() < proba) this.declencherPop(0.45 + this.alea() * 0.45);
    }

    let claque = 0;
    // Claquement : bruit blanc resserré entre deux passe-bas (environ 500 à 1 700 Hz), éteint en une quinzaine de millisecondes
    if (p.claque) {
      this.claqueA += (white * this.claqueEnv - this.claqueA) * 0.2;
      this.claqueB += (this.claqueA - this.claqueB) * 0.065;
      claque = (this.claqueA - this.claqueB) * p.claque * (p.vie ? 1.5 - 1.3 * this.ferme : 1.5);
      this.claqueEnv *= Math.exp(-170 / this.sr);
    }
    let gaz = 0;
    // Gaz d'échappement : bruit resserré par deux passe-bas, ouvert par chaque explosion, plus le souffle d'admission
    if (p.grain) {
      // Plus les explosions se resserrent, plus leur souffle se fondrait en un bruit continu : il s'efface devant le timbre.
      const calme = 1 / (1 + (rpm * p.angles.length) / 22000 + this.ouvre * 0.4) * (1 - 0.65 * serre);
      const porte = calme * this.grainEnv * p.grain + calme * 0.6 * (p.admission ?? 0) * this.ouvre * (0.15 + 0.85 * fracRpm) * (0.3 + 0.95 * Math.min(1, this.grainEnv)) + this.ferme * p.grain * 0.22 * (0.3 + this.grainEnv);
      this.grainA += (white * porte - this.grainA) * (6000 / this.sr);
      this.grainB += (this.grainA - this.grainB) * (2600 / this.sr);
      gaz = (this.grainA - this.grainB) * 1.9;
      this.grainEnv *= Math.exp(-(45 + 90 * fracRpm) / this.sr);
    }
    // Échappement libre : l'onde de pression se raidit avec les gaz et sort des harmoniques calées sur le moteur, sans bruit ajouté.
    const onde = pulse * p.pulseGain + harm * p.harmoniqueGain, libre = p.grain ? (0.15 + 0.45 * this.ouvre) * (1 - this.ferme * 0.7) * (p.bande ? 0.25 + 0.75 * plein : 1) : 0;
    let corps = onde, eclat = 0;
    if (libre) {
      const raide = Math.tanh((onde + 0.3) * (1.25 + 1.15 * this.ouvre));
      this.raideur += (raide - this.raideur) * (2400 / this.sr);
      this.rondeur += (raide - this.raideur - this.rondeur) * (9000 / this.sr);
      if (p.metal) {
        // Deux filtres à variable d'état peu résonants, nourris par le seul front de l'onde : l'éclat suit les gaz et le régime, et s'arrête avec eux.
        const mReg = p.came ? this.came : p.metalSeuil ? Math.min(1, Math.max(0, (fracRpm - p.metalSeuil) / 0.18)) : Math.min(1, 0.25 + fracRpm) * (1 - 0.45 * Math.max(0, fracRpm - 0.7) / 0.3);
        const front = (raide - this.raideur) * p.metal * this.ouvre * mReg * (1 - 0.8 * this.limite) * this.vieEclat, w = Math.min(0.5, (6.2831853 * (p.metalHz || 1150)) / this.sr), w2 = Math.min(0.8, w * 1.9);
        this.tubeA += w * this.tubeA2; this.tubeA2 += w * (front - this.tubeA - 0.42 * this.tubeA2);
        this.tubeB += w2 * this.tubeB2; this.tubeB2 += w2 * (front - this.tubeB - 0.5 * this.tubeB2);
        eclat = this.tubeA2 * 0.8 + this.tubeB2 * 0.42;
      }
      corps = onde * (1 - libre * 0.25) + this.rondeur * (this.rude += (this.rudeCible - this.rude) * (600 / this.sr)) * libre * 1.7 * (p.bande ? 0.5 + 0.8 * plein : 1);
    }
    let carb = 0;
    if (p.carbus) {
      const mod = 0.38 + 0.62 * Math.max(0, 0.5 * Math.sin(this.ordPhases[0] * 6.2831853) + 0.5 * Math.sin(this.ordPhases[1] * 6.2831853));
      const entree = white * mod * p.carbus * this.ouvre * (0.35 + 0.65 * fracRpm) * (1 - 0.8 * this.limite) * (0.1 + 0.9 * pousse);
      const wC = Math.min(0.4, (6.2831853 * (340 + 480 * fracRpm)) / this.sr);
      this.carbA += wC * this.carbB; this.carbB += wC * (entree - this.carbA - 0.55 * this.carbB);
      carb = this.carbB * 0.65;
    }
    const brut = (claque + gaz + carb + corps + eclat + airGrave) * p.gain;
    // Filtre coupe-continu (garantit une moyenne strictement nulle)
    const dcFree = brut - this.dcPrevX + 0.995 * this.dcPrevY;
    this.dcPrevX = brut;
    this.dcPrevY = dcFree;
    // L'écrêtage d'une onde dissymétrique recrée une petite composante continue : on la retire.
    let sous = 0;
    if (p.basse) {
      // Filtre à variable d'état : une poussée brève à chaque explosion, sans composante continue, donc rien ne force sur la membrane.
      const w = (6.2831853 * (p.basseHz || 45)) / this.sr, pousse2 = this.secousse * (700 / this.sr); this.secousse -= pousse2;
      this.sousBas += w * this.sousBande; this.sousBande += w * (pousse2 * 260 - this.sousBas - 0.9 * this.sousBande);
      sous = this.sousBande * p.basse * (1 - 0.6 * this.limite);
    }
    const ecrete = Math.tanh(dcFree * 0.95 + sous) * 0.96;
    this.biais += (ecrete - this.biais) * (40 / this.sr);
    return (ecrete - this.biais);
  }
}

/** Code du processeur AudioWorklet. */
export const CODE_WORKLET = `
// Sinus lu dans une table : même son à un dix-millionième près, un tiers de calcul en moins, pour les petits processeurs.
const TABLE = new Float64Array(4098); for (let i = 0; i < 4098; i++) TABLE[i] = Math.sin((i / 4096) * Math.PI * 2);
const sinus = (x) => { const t = x * 651.8986469044033, e = Math.floor(t), k = e & 4095; return TABLE[k] + (TABLE[k + 1] - TABLE[k]) * (t - e); };
class B3dMoteurProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.profil = {
      angles: [0, 270], poids: [1, 0.94],
      freqDebut: 148, freqPot: 82, decay: 25, h2: 0.26, h3: 0.10, pulseGain: 0.82,
      ordres: [0.5, 1.0, 1.5, 2.5], ordresGain: [0.30, 0.45, 0.20, 0.10], harmoniqueGain: 0.12,
      souffle: 0.08, pop: 0.48, gain: 0.82, electrique: false, elecFreq: 180
    };
    this.rpm = 1200; this.targetRpm = 1200; this.file = []; this.pops = []; this.ici = -1; this.creux = 1; this.vus = 0; this.allure = 1; this.resteRpm = 0; this.penteRpm = 0;
    this.charge = 0; this.targetCharge = 0;
    this.rupteur = 11500;
    this.vitesse = 0; this.targetVitesse = 0;
    this.decel = 0; this.targetDecel = 0;
    this.phase = 0;
    this.seed = 2463534242;
    this.voix = [
      { env: 0, phase: 0, freq: 80, freqFin: 60, decay: 20, garde: 0, att: 1 },
      { env: 0, phase: 0, freq: 80, freqFin: 60, decay: 20, garde: 0, att: 1 },
      { env: 0, phase: 0, freq: 80, freqFin: 60, decay: 20, garde: 0, att: 1 },
      { env: 0, phase: 0, freq: 80, freqFin: 60, decay: 20, garde: 0, att: 1 }
    ];
    this.nextVoix = 0;
    this.ordPhases = [0, 0, 0, 0, 0, 0, 0, 0];
    this.bruitLp1 = 0;
    this.bruitLp2 = 0;
    this.ruptPhase = 0; this.ruptPas = 1; this.tubeA = this.tubeA2 = this.tubeB = this.tubeB2 = 0;
    this.dcPrevX = 0;
    this.dcPrevY = 0;
    this.elecPhase = 0;
    this.gearPhase = 0;
    this.limite = 0; this.came = 0; this.rondeur = 0; this.raideur = 0; this.biais = 0; this.rude = 1; this.rudeCible = 1; this.reste = 0; this.grainEnv = 0; this.grainA = 0; this.grainB = 0; this.flotte = 0; this.flotteCible = 0; this.ferme = 0; this.ouvre = 0;
    this.vieAttend = 0; this.vieCible = [0, 0, 0, 0, 0, 0, 0, 0, 0]; this.vieVa = [0, 0, 0, 0, 0, 0, 0, 0, 0]; this.vieGain = [0, 0, 0, 0, 0, 0, 0, 0]; this.viePhase = [1, 1, 1, 1, 1, 1, 1, 1]; this.vieEclat = 1; this.vieRegime = 0; this.vieTic = 15;
    this.secousse = 0; this.sousBas = 0; this.sousBande = 0; this.claqueEnv = 0; this.claqueA = 0; this.claqueB = 0; this.carbA = 0; this.carbB = 0;
    this.port.onmessage = (e) => {
      const m = e.data;
      if (m.type === "profil") {
        this.profil = m.profil;
        for (let k = 0; k < 4; k++) this.voix[k].env = 0;
      } else if (m.type === "etat") {
        this.rupteur = m.rupteur;
        // Daté : mis en file et relu à son heure (relire). Sans date : pris tel quel.
        if (m.t !== undefined) { this.file.push(m); if (this.file.length > 240) this.file.splice(0, 120); return; }
        this.targetRpm = m.rpm; this.resteRpm = 0;
        this.targetCharge = m.charge;
        this.targetVitesse = m.vitesse;
        this.targetDecel = m.decel;
      } else if (m.type === "pop") {
        if (m.t !== undefined && this.ici >= 0) this.pops.push(m); else this.declencherPop(m.force || 0.75);
      }
    };
  }
  /**
   * Le navigateur calcule le son par paquets, aussi longs que la réserve demandée (70 à 130 ms) : tous les messages reçus entre deux paquets tombaient d'un coup, et le régime montait par marches.
   * Chaque état porte donc son heure. On les relit dans l'ordre, tirés droit de l'un à l'autre, avec juste le retard d'un paquet ; ce retard se trouve seul, et se résorbe doucement s'il devient trop grand.
   */
  relire(n, duree) {
    const F = this.file; if (!F.length) return; const fin = F[F.length - 1].t;
    if (this.ici < 0 || fin - this.ici > 0.5 || this.ici > fin + 0.5) { this.ici = fin - 0.02; this.creux = 1; this.vus = 0; this.allure = 1; }
    this.ici = Math.min(fin, this.ici + duree * this.allure); this.creux = Math.min(this.creux, fin - this.ici); this.vus += duree;
    if (this.vus > 0.6) { this.allure = this.creux > 0.02 ? 1.04 : 1; this.creux = 1; this.vus = 0; }
    while (F.length > 1 && F[1].t <= this.ici) F.shift();
    const a = F[0], b = F[1] || a, u = b.t > a.t ? Math.max(0, Math.min(1, (this.ici - a.t) / (b.t - a.t))) : 1, entre = (k) => a[k] + (b[k] - a[k]) * u;
    this.resteRpm = n; this.penteRpm = (entre("rpm") - this.targetRpm) / n; this.targetCharge = entre("charge"); this.targetVitesse = entre("vitesse"); this.targetDecel = entre("decel");
    while (this.pops.length && this.pops[0].t <= this.ici) this.declencherPop(this.pops.shift().force || 0.75);
  }
  alea() {
    let x = this.seed | 0;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this.seed = x | 0;
    return ((x >>> 0) % 100000) / 100000;
  }
  declencherPop(force) {
    const v = this.voix[this.nextVoix];
    this.nextVoix = (this.nextVoix + 1) & 3;
    v.env = Math.max(v.env * 0.25, force * 0.85);
    v.phase = 0; v.att = 0;
    v.freq = 95 + this.alea() * 38;
    v.freqFin = 52 + this.alea() * 14;
    v.decay = 30 + this.alea() * 10; v.garde = Math.exp(-v.decay / (this.cadence || sampleRate));
  }
  process(_inputs, outputs) {
    const out = outputs[0][0];
    if (!out) return true;
    const p = this.profil;
    const sr = this.cadence || sampleRate, demi = sampleRate / sr;
    const kSmooth = 0.003;
    const angles = p.angles || [];
    const ordres = p.ordres || [];
    const ordresGain = p.ordresGain || [], nOrdres = ordres.length;
    const kDrop = (p.chute || 16) / sr;
    const TWO_PI = 6.2831853;

    this.relire(out.length, out.length / sr);
    for (let s = 0; s < out.length; s++) {
      if (this.resteRpm > 0) { this.targetRpm += this.penteRpm; this.resteRpm--; }
      this.rpm += (this.targetRpm - this.rpm) * kSmooth;
      this.charge += (this.targetCharge - this.charge) * kSmooth;
      this.vitesse += (this.targetVitesse - this.vitesse) * kSmooth;
      this.decel += (this.targetDecel - this.decel) * kSmooth;

      if (p.electrique) {
        if (this.vitesse < 0.25 && this.rpm < 20) { out[s] = 0; continue; }
        const fBase = (p.elecFreq || 180) + (this.rpm / Math.max(1, this.rupteur)) * 460;
        this.elecPhase = (this.elecPhase + fBase / sr) % 1;
        this.gearPhase = (this.gearPhase + (fBase * 2.48) / sr) % 1;
        const env = Math.min(1, this.vitesse / 12) * (0.28 + 0.72 * this.charge);
        out[s] = (sinus(this.elecPhase * TWO_PI) * 0.65 + sinus(this.gearPhase * TWO_PI) * 0.08) * env * p.gain;
        continue;
      }

      if (this.rpm < 40) { out[s] = 0; continue; }

      const white = this.alea() * 2 - 1;
      const prev = this.phase;
      // Grain : le régime flotte d'un cycle à l'autre, et gaz coupés le moteur s'assourdit au lieu de chanter
      if (p.grain) {
        this.ouvre += (this.charge - this.ouvre) * (10 / sr);
        this.flotte += (this.flotteCible - this.flotte) * (60 / sr);
        this.ferme += ((this.charge < 0.06 && this.decel > 0.1 ? 1 - (p.chant || 0) : 0) - this.ferme) * (18 / sr);
      }
      const pousse = 1 - this.ferme;
      if (p.came) this.came += ((this.charge > 0.3 && this.rpm / this.rupteur > p.came - (this.came > 0.5 ? 0.02 : 0) ? 1 : 0) - this.came) * (22 / sr);
      // Vie de la voix, recalculée tous les seize points : rien de tout cela ne bouge plus vite, et le téléphone n'y perd rien.
      const vie = (p.vie || 0) * (0.6 + 0.5 * this.ouvre);
      if (vie && (this.vieTic = (this.vieTic + 1) & 15) === 0) {
        if ((this.vieAttend -= 16 / sr) <= 0) { this.vieAttend = 0.03 + 0.06 * this.alea(); for (let i = 0; i <= nOrdres; i++) this.vieCible[i] = this.alea() * 2 - 1; }
        for (let i = 0; i <= nOrdres; i++) this.vieVa[i] += (this.vieCible[i] - this.vieVa[i]) * (560 / sr);
        for (let i = 0; i < nOrdres; i++) {
          const o = ordres[i], h = ((this.rpm / 60) * o) / (p.ligne || 220);
          const ligne = 1 + vie * (0.33 * sinus(h * 6.2831853 + 1.5708) + 0.22 * sinus(h * 3.4331 + 2.5708)), collecteur = (o * 2) % p.angles.length ? 0.75 + 0.35 * this.ouvre : 1;
          this.vieGain[i] = (ordresGain[i] || 0) * (1 + 0.65 * vie * this.vieVa[i]) * ligne * collecteur; this.viePhase[i] = 1 + vie * 0.12 * this.vieVa[i + 1];
        }
        this.vieEclat = 1 + 0.65 * vie * this.vieVa[nOrdres]; this.vieRegime = vie * 0.012 * this.vieVa[nOrdres >> 1];
      }
      const pas = p.boiterie ? 1 + p.boiterie * Math.max(0, 1 - Math.max(0, this.rpm - 900) / 1300) * Math.cos((this.phase - 157) * 0.0087266) : 1;
      this.phase = (this.phase + ((this.rpm / 60) * 360 * pas * (1 + this.flotte + this.vieRegime)) / sr) % 720;
      const fracRpm = Math.min(1.15, this.rpm / Math.max(1, this.rupteur));
      // Deux temps : entrée dans la plage de puissance (0 = creux, 1 = plein)
      const tb = p.bande ? Math.min(1, Math.max(0, (fracRpm - p.bande[0]) / (p.bande[1] - p.bande[0]))) : 0;
      const plein = tb * tb * (3 - 2 * tb) * (0.2 + 0.8 * this.charge);
      const feux = (this.rpm * angles.length) / 120, serre = (feux * feux) / (feux * feux + 3600), libreJeu = 1 - (0.88 - 0.25 * (p.vie || 0)) * serre;

      const auRupteur = this.rpm >= this.rupteur * 0.985;
      if (auRupteur) { this.ruptPhase += (15 * this.ruptPas) / sr; if (this.ruptPhase >= 1) { this.ruptPhase -= 1; this.ruptPas = 0.7 + 0.6 * this.alea(); } } else this.ruptPhase = 0;
      const coupe = auRupteur && this.ruptPhase > 0.42;
      this.limite += ((coupe ? 1 : 0) - this.limite) * (160 / sr);

      for (let i = 0; i < angles.length; i++) {
        const a = angles[i];
        const passe = this.phase >= prev ? (prev <= a && a < this.phase) : (a >= prev || a < this.phase);
        if (passe && !coupe) {
          if (p.grain) { this.flotteCible = (this.alea() * 2 - 1) * (angles.length > 2 && this.charge < 0.2 ? 0.026 : 0.014) * libreJeu; this.rudeCible = 1 + (this.alea() - 0.5) * 0.7 * libreJeu; }
          const v = this.voix[this.nextVoix];
          this.nextVoix = (this.nextVoix + 1) & 3;
          const ecart = 0.06 * libreJeu + (p.cames || 0) * Math.max(0, 1 - fracRpm * 2.4), jit = 1 - ecart + this.alea() * 2 * ecart;
          const amp = (p.poids[i] || 1) * (p.grain && angles.length > 2 ? 1 + 0.17 * sinus(i * 2.4) : 1) * jit * (0.58 + 0.42 * this.charge) * (p.bande ? 0.6 + 0.55 * plein + 0.5 * Math.max(0, 1 - fracRpm * 2.4) : 1)
            * (p.rate && this.alea() < p.rate * Math.max(this.charge < 0.06 ? 0.55 : 0, 1 - fracRpm * 2.4 - this.charge) ? 0.3 : 1);
          this.reste += (sinus(v.phase) * 0.78 + sinus(v.phase * 2) * p.h2 + sinus(v.phase * 3) * p.h3 * (0.4 + 0.6 * this.charge) * (1 + plein)) * v.env * v.att;
          const fondu = p.carbus ? 1 - 0.94 * Math.min(1, Math.max(0, (fracRpm - 0.14) / 0.18)) : 1;
          v.env = amp * fondu * (1 - this.ferme * (0.2 + this.alea() * 0.7));
          if (p.basse) this.secousse += amp * (1 - this.ferme * 0.5);
          if (p.grain) this.grainEnv = this.grainEnv * 0.3 + amp * (1 + (this.alea() - 0.5) * 0.5 * libreJeu) * (0.55 + 0.45 * this.charge);
          if (p.claque) this.claqueEnv = (p.poids[i] || 1) * (0.7 + this.alea() * 0.6) * (1 - 0.45 * this.charge) * (1 - 0.5 * fracRpm);
          v.phase = 0; v.att = 0;
          const lift = 1 + fracRpm * 0.45 + plein * 0.35;
          v.freq = p.freqDebut * lift * (1 + (this.alea() - 0.5) * 0.06 * libreJeu);
          v.freqFin = p.freqPot * (1 + fracRpm * 0.25 + plein * 0.35);
          v.decay = Math.max(p.decay * (1 + fracRpm * 0.55), ((p.detache || 0) * this.rpm * angles.length) / 120); v.garde = Math.exp(-v.decay / sr);
        }
      }

      let pulse = this.reste;
      this.reste *= 1 - 1100 / sr;
      for (let k = 0; k < 4; k++) {
        const v = this.voix[k];
        if (v.env < 0.001) continue;
        v.freq += (v.freqFin - v.freq) * kDrop;
        v.phase += (v.freq * TWO_PI) / sr;
        const onde = sinus(v.phase) * 0.78 + sinus(v.phase * 2) * p.h2 + sinus(v.phase * 3) * p.h3 * (0.4 + 0.6 * this.charge) * (1 + plein);
        v.att += (1 - v.att) * (1100 / sr);
      pulse += onde * v.env * v.att * (1 - 0.7 * this.limite);
        v.env *= v.garde;
      }

      const revSec = this.rpm / 60;
      let harm = 0;
      for (let i = 0; i < ordres.length; i++) {
        this.ordPhases[i] = (this.ordPhases[i] + (revSec * ordres[i] * (1 + this.flotte + this.vieRegime)) / sr) % 1;
        harm += vie ? sinus((this.ordPhases[i] + this.viePhase[i]) * TWO_PI) * this.vieGain[i] : sinus(this.ordPhases[i] * TWO_PI) * (ordresGain[i] || 0);
      }
      harm *= (0.30 + 0.70 * this.charge) * (0.45 + 0.55 * fracRpm) * (p.bande ? 0.35 + 1.05 * plein : 1) * (p.came ? 0.80 + 0.45 * this.came : 1) * (1 - 0.84 * this.limite) * (0.12 + 0.88 * pousse);

      this.bruitLp1 += (white - this.bruitLp1) * (0.045 * demi);
      this.bruitLp2 += (this.bruitLp1 - this.bruitLp2) * (0.045 * demi);
      const airGrave = this.bruitLp2 * p.souffle * (0.4 + 0.6 * this.charge) * 2.4 * (1 - 0.85 * this.limite);

      if (this.charge < 0.06 && this.decel > 0.25 && this.rpm > this.rupteur * 0.32 && p.pop > 0) {
        const proba = (p.pop * Math.min(1.4, this.decel)) / (sr * 0.22);
        if (this.alea() < proba) this.declencherPop(0.45 + this.alea() * 0.45);
      }

      let claque = 0;
      // Claquement : bruit blanc resserré entre deux passe-bas (environ 500 à 1 700 Hz), éteint en une quinzaine de millisecondes
      if (p.claque) {
        this.claqueA += (white * this.claqueEnv - this.claqueA) * (0.2 * demi);
        this.claqueB += (this.claqueA - this.claqueB) * (0.065 * demi);
        claque = (this.claqueA - this.claqueB) * p.claque * (vie ? 1.5 - 1.3 * this.ferme : 1.5);
        this.claqueEnv *= Math.exp(-170 / sr);
      }
      let gaz = 0;
      // Gaz d'échappement : bruit resserré par deux passe-bas, ouvert par chaque explosion, plus le souffle d'admission
      if (p.grain) {
        // Plus les explosions se resserrent, plus leur souffle se fondrait en un bruit continu : il s'efface devant le timbre.
      const calme = 1 / (1 + (this.rpm * p.angles.length) / 22000 + this.ouvre * 0.4) * (1 - 0.65 * serre);
      const porte = calme * this.grainEnv * p.grain + calme * 0.6 * (p.admission || 0) * this.ouvre * (0.15 + 0.85 * fracRpm) * (0.3 + 0.95 * Math.min(1, this.grainEnv)) + this.ferme * p.grain * 0.22 * (0.3 + this.grainEnv);
        this.grainA += (white * porte - this.grainA) * (6000 / sr);
        this.grainB += (this.grainA - this.grainB) * (2600 / sr);
        gaz = (this.grainA - this.grainB) * 1.9;
        this.grainEnv *= Math.exp(-(45 + 90 * fracRpm) / sr);
      }
      // Échappement libre : l'onde de pression se raidit avec les gaz et sort des harmoniques calées sur le moteur, sans bruit ajouté.
    const onde = pulse * p.pulseGain + harm * p.harmoniqueGain, libre = p.grain ? (0.15 + 0.45 * this.ouvre) * (1 - this.ferme * 0.7) * (p.bande ? 0.25 + 0.75 * plein : 1) : 0;
    let corps = onde, eclat = 0;
    if (libre) {
      const raide = Math.tanh((onde + 0.3) * (1.25 + 1.15 * this.ouvre));
      this.raideur += (raide - this.raideur) * (2400 / sr);
      this.rondeur += (raide - this.raideur - this.rondeur) * (9000 / sr);
      if (p.metal) {
        // Deux filtres à variable d'état peu résonants, nourris par le seul front de l'onde : l'éclat suit les gaz et le régime, et s'arrête avec eux.
        const mReg = p.came ? this.came : p.metalSeuil ? Math.min(1, Math.max(0, (fracRpm - p.metalSeuil) / 0.18)) : Math.min(1, 0.25 + fracRpm) * (1 - 0.45 * Math.max(0, fracRpm - 0.7) / 0.3);
        const front = (raide - this.raideur) * p.metal * this.ouvre * mReg * (1 - 0.8 * this.limite) * this.vieEclat, w = Math.min(0.5, (6.2831853 * (p.metalHz || 1150)) / sr), w2 = Math.min(0.8, w * 1.9);
        this.tubeA += w * this.tubeA2; this.tubeA2 += w * (front - this.tubeA - 0.42 * this.tubeA2);
        this.tubeB += w2 * this.tubeB2; this.tubeB2 += w2 * (front - this.tubeB - 0.5 * this.tubeB2);
        eclat = this.tubeA2 * 0.8 + this.tubeB2 * 0.42;
      }
      corps = onde * (1 - libre * 0.25) + this.rondeur * (this.rude += (this.rudeCible - this.rude) * (600 / sr)) * libre * 1.7 * (p.bande ? 0.5 + 0.8 * plein : 1);
    }
    let carb = 0;
    if (p.carbus) {
      const mod = 0.38 + 0.62 * Math.max(0, 0.5 * sinus(this.ordPhases[0] * TWO_PI) + 0.5 * sinus(this.ordPhases[1] * TWO_PI));
      const entree = white * mod * p.carbus * this.ouvre * (0.35 + 0.65 * fracRpm) * (1 - 0.8 * this.limite) * (0.1 + 0.9 * pousse);
      const wC = Math.min(0.4, (TWO_PI * (340 + 480 * fracRpm)) / sr);
      this.carbA += wC * this.carbB; this.carbB += wC * (entree - this.carbA - 0.55 * this.carbB);
      carb = this.carbB * 0.65;
    }
    const brut = (claque + gaz + carb + corps + eclat + airGrave) * p.gain;
      const dcFree = brut - this.dcPrevX + 0.995 * this.dcPrevY;
      this.dcPrevX = brut;
      this.dcPrevY = dcFree;
      // L'écrêtage d'une onde dissymétrique recrée une petite composante continue : on la retire.
      let sous = 0;
      if (p.basse) {
        // Filtre à variable d'état : une poussée brève à chaque explosion, sans composante continue, donc rien ne force sur la membrane.
        const w = (6.2831853 * (p.basseHz || 45)) / sr, pousse2 = this.secousse * (700 / sr); this.secousse -= pousse2;
        this.sousBas += w * this.sousBande; this.sousBande += w * (pousse2 * 260 - this.sousBas - 0.9 * this.sousBande);
        sous = this.sousBande * p.basse * (1 - 0.6 * this.limite);
      }
      const ecrete = Math.tanh(dcFree * 0.95 + sous) * 0.96;
      this.biais += (ecrete - this.biais) * (40 / sr);
      out[s] = (ecrete - this.biais);
    }
    return true;
  }
}
registerProcessor("b3d-moteur", B3dMoteurProcessor);
// Moteur d'un autre véhicule (voisins.ts) : même calcul à demi-cadence, points manquants tirés droit ; il dort quand personne ne l'écoute et mesure ce qu'il coûte.
class B3dVoisinProcessor extends B3dMoteurProcessor {
  constructor() {
    super();
    this.cadence = sampleRate / 2; this.demi = [[new Float32Array(64)]]; this.fin = 0; this.dort = true; this.ms = 0; this.blocs = 0;
    const suite = this.port.onmessage; this.port.onmessage = (e) => { if (e.data.type === "dort") { this.dort = e.data.dort; this.ms = this.blocs = 0; } else suite(e); };
  }
  process(entrees, sorties) {
    const out = sorties[0][0]; if (!out || this.dort) return true;
    const t0 = Date.now(), n = out.length >> 1; if (this.demi[0][0].length !== n) this.demi[0][0] = new Float32Array(n);
    super.process(entrees, this.demi); const d = this.demi[0][0]; let a = this.fin;
    for (let i = 0; i < n; i++) { const b = d[i]; out[i * 2] = (a + b) * 0.5; out[i * 2 + 1] = b; a = b; }
    this.fin = a; this.ms += Date.now() - t0;
    if (++this.blocs === 1500) { this.port.postMessage({ cout: this.ms / ((this.blocs * out.length * 1000) / sampleRate) }); this.ms = this.blocs = 0; }
    return true;
  }
}
registerProcessor("b3d-voisin", B3dVoisinProcessor);
`;
