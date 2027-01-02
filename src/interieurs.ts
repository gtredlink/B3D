// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Fiche d'intérieur de chaque voiture : quelques choix visibles du siège (combiné, écran, volant, aérateurs, matières),
 * tirés de la famille du modèle puis surchargés là où il a une signature forte. Le dessin est fait par autoHabitacle.ts.
 */

/**
 * - `deux` : deux cadrans sous une casquette ronde ; `tunnels` : deux puits séparés ; `bloc` : casquette rectangulaire des années 80 ;
 * - `trois` : grand compte-tours central entre deux cadrans ; `cinq` : le même, encadré de quatre cadrans qui se chevauchent ;
 * - `dalle` : écran numérique plat ; `central` : tachymètre au milieu de la planche, compte-tours sur la colonne ;
 * - `bandeau` : rien derrière le volant, bandeau numérique loin au milieu, au pied du pare-brise ;
 * - `feutre` : poste de course tendu de feutre : casquette galbée, tachymètre à gauche et compte-tours à droite encadrés de la température d'eau
 *   et de la pression de turbo, trois cadrans encastrés, aérateurs suspendus sous la planche, grille de vitesses, contre-portes nues à cordelette ;
 * - `ecran` : rien derrière le volant, les cadrans s'affichent dans l'écran central (qui doit être `horizontal` ou `vertical`).
 */
export type Combine = "deux" | "tunnels" | "bloc" | "trois" | "cinq" | "dalle" | "central" | "bandeau" | "feutre" | "ecran" | "arc";
/** `continu` prolonge la dalle du combiné jusqu'au milieu de la planche. */
export type Ecran = "aucun" | "tablette" | "horizontal" | "vertical" | "integre" | "continu";
/** `aplati` : méplat en haut et en bas ; `demi` : demi-volant ouvert sur le dessus. */
export type Volant = "trois" | "deux" | "bois" | "aplati" | "demi";
export type Decor = "alu" | "bois" | "carbone" | "caisse" | "noir";

export interface Interieur {
  combine: Combine; ecran: Ecran;
  /** Sans écran : autoradio au milieu de la planche, ou façade nue. */
  autoradio: boolean;
  /** Petits cadrans posés sur le haut de la planche. */
  auxiliaires: 0 | 1 | 3;
  volant: Volant; /** Volant dessiné à part (volants.ts). */ dessinVolant?: "ecusson"; meplat: boolean; rayonVolant: number;
  /** Cadrans qui se chevauchent exprès, comme sur l'original : un seul devant, les autres en retrait. */
  imbrique?: boolean;
  /** Repère de couleur en haut de la jante (voitures de course). */
  repere: number | null;
  aerateurs: "ronds" | "rect" | "fente";
  levier: "manuel" | "selecteur" | "planche" | "pont" | "rien";
  decor: Decor; teinteDecor: number; hautDecor: number;
  /** Dessus et bas de planche, contre-portes, sièges, bourrelets des sièges. */
  planche: number; bas: number; portes: number; sellerie: number; bourrelets: number;
  /** Appuie-tête d'une autre teinte que l'assise. */
  tetes?: number;
  /** Moquette, liseré des sièges et des contre-portes, appuie-tête à l'arrière (faux : aucun, comme sur les anciennes). */
  tapis: number; lisere?: number; tetesAr?: boolean;
  /** Faux : caisse de course vidée derrière les sièges. */
  banquette?: false;
  /** Surpiqûres (planche et sièges). */
  piqure: number | null;
  /** Fond des cadrans, couronne colorée du compte-tours, éclairage de nuit. */
  fond: number; couronne: number | null; lueur: number;
  /** Abaissement de la planche par rapport au combiné, en mètres. */
  abaisse: number;
  /** Yeux relevés pour dégager cette plongée sur le capot, en degrés (8 par défaut) : ailes bombées visibles d'un bout à l'autre. */
  degage?: number;
  /** Façade centrale laquée sous la planche : aérateurs au-dessus ou au-dessous de l'écran, ou second écran. */
  centre?: "haut" | "bas" | "ecran";
  /** Élargissement de l'écran central (1 par défaut), branches de volant habillées de métal. */
  largeEcran?: number; branches?: boolean;
  /** Poste dépouillé des électriques : grand écran mince à carte claire, planche nue, contre-portes entre les roues. */
  epure?: boolean;
  /** Poste `feutre` : afficheur numérique de course à la place des cadrans. */
  afficheur?: boolean;
  /** Baquets à harnais et arceau derrière les sièges, quelle que soit la planche. */
  harnais?: boolean;
  /** Poste dessiné à part : course (habitaclePiste.ts), coupés six cylindres (habitacleIsar.ts ; `decor: "noir"` : génération d'avant, sans titane ni touches au volant). */
  poste?: "piste" | "isar";
  /** Poste de la compacte de septième génération (habitacleTarn.ts), et son habillage. */
  tarn?: "sage" | "sport" | "x";
  /** Carreaux croisés (assise et dossier) : remplace les simples bandes verticales. */
  carreaux?: { base: number; rouge: number; clair: number };
  /** Façade centrale orientée vers le conducteur. */
  oriente?: boolean;
  /** Teinte d'éclairage d'ambiance (portes, bandeau), distincte des cadrans. */
  ambiance?: number;
  /** Forme du moyeu de volant : coussin rond cerclé ou bol profond des anciennes. */
  moyeu?: "rond" | "bol";
  /** Filet coloré sur la branche basse et le haut de jante du volant. */
  liseretVolant?: number;
  /** Palettes de changement de rapport derrière les branches horizontales. */
  palettes?: boolean;
  /** Style de levier / sélecteur de boîte. */
  pommeau?: "balle" | "double" | "bascule" | "sport" | "tringlerie";
  /** Habillage spécifique de génération (sans effet sur les autres voitures). */
  facade?: "g1" | "g2" | "g3" | "g4" | "g7" | "g8" | "cloison" | "basculeurs" | "franchisseur" | "sorano" | "soyo" | "couture" | "s16";
}

const NOIR = 0x1c1d21, ANTHRACITE = 0x2a2c31, GRIS = 0x4a4d53, GRIS_CLAIR = 0x8b8d8f, BEIGE = 0x9c8462, SABLE = 0xb7a88c, FAUVE = 0x8a4b22, COGNAC = 0x6e3a1c, BLANC = 0xd8d8d4, ROUGE = 0x8e1420, BRUN = 0x4a3426;
const BLEU_NUIT = 0x3f7dff, AMBRE = 0xff8a2c, ROUGE_NUIT = 0xff3a30, VERT_NUIT = 0x4fd08a, BLANC_NUIT = 0xcfe0ff;
const TEINTES: Record<Decor, number> = { alu: 0xb9bdc4, bois: 0x6d4526, carbone: 0x3a3e46, caisse: 0, noir: 0x0b0c0f };

type Part = Partial<Interieur>;

const BASE: Omit<Interieur, "teinteDecor"> = {
  combine: "deux", ecran: "integre", autoradio: true, auxiliaires: 0, volant: "trois", meplat: false, rayonVolant: 0.178, repere: null,
  aerateurs: "rect", levier: "manuel", decor: "alu", hautDecor: 0.018,
  planche: NOIR, bas: ANTHRACITE, portes: ANTHRACITE, sellerie: ANTHRACITE, bourrelets: ANTHRACITE, tapis: 0x1a1b1e, piqure: null,
  fond: 0x0b0c0f, couronne: null, lueur: BLEU_NUIT, abaisse: 0,
};

/** Poste de la famille Griffe II : la planche de la 2.0 16S, volant et commandes plus simples en entrée de gamme. */
const GRIFFE2_16S: Part = { facade: "s16", dessinVolant: "ecusson", pommeau: "sport", ecran: "aucun", aerateurs: "ronds", decor: "alu", hautDecor: 0.03, fond: 0xdcdcd6, sellerie: ANTHRACITE, bourrelets: ROUGE, lueur: AMBRE };
const GRIFFE2_BASE: Part = { ...GRIFFE2_16S, dessinVolant: undefined, volant: "trois", pommeau: undefined, decor: "noir", fond: 0x0b0c0f, sellerie: 0x4a4d53, bourrelets: 0x2a2c31 };
const GRIFFE2_CHIC: Part = { ...GRIFFE2_BASE, decor: "alu", sellerie: 0x2a2c31, bourrelets: 0x4a5470 };

const FAMILLES: Record<string, Part> = {
  citadine: { ecran: "tablette", decor: "caisse", hautDecor: 0.04, sellerie: GRIS, bourrelets: ANTHRACITE },
  compacte: { lueur: BLANC_NUIT },
  berline: { decor: "bois", hautDecor: 0.034, sellerie: BEIGE, bourrelets: BEIGE, portes: BRUN, levier: "selecteur" },
  break: { decor: "bois", hautDecor: 0.034, sellerie: GRIS },
  monospace: { sellerie: GRIS, bas: GRIS, portes: GRIS },
  suv: { ecran: "tablette", hautDecor: 0.028, sellerie: GRIS, levier: "selecteur" },
  coupe: { decor: "noir", hautDecor: 0.034, piqure: 0xb5121b },
  muscle: { combine: "tunnels", aerateurs: "ronds", hautDecor: 0.05, lueur: BLANC_NUIT },
  rallye: { decor: "carbone", hautDecor: 0.034, piqure: 0xb5121b, repere: 0xb5121b, lueur: ROUGE_NUIT },
  supercar: { combine: "dalle", decor: "carbone", hautDecor: 0.045, meplat: true, levier: "rien", piqure: 0xd9dadc },
  gt3rs: { combine: "cinq", meplat: false, hautDecor: 0.034, decor: "noir", lueur: BLANC_NUIT },
  cabriolet: { sellerie: COGNAC, bourrelets: COGNAC, aerateurs: "ronds" },
  pickup: { hautDecor: 0.03, sellerie: GRIS, aerateurs: "rect" },
  fourgon: { ecran: "aucun", decor: "noir", hautDecor: 0.05, planche: 0x33363b, bas: GRIS, portes: GRIS, sellerie: 0x35506b, bourrelets: GRIS, rayonVolant: 0.19, lueur: AMBRE },
  "4x4": { aerateurs: "ronds", hautDecor: 0.05, sellerie: GRIS, lueur: AMBRE },
  classique: { ecran: "aucun", volant: "bois", rayonVolant: 0.185, aerateurs: "ronds", decor: "bois", hautDecor: 0.04, sellerie: COGNAC, bourrelets: COGNAC, lueur: VERT_NUIT },
};

/** Berline électrique dépouillée : planche basse, fente d'air continue et grand écran central seul. */
const EPURE: Part = { combine: "ecran", ecran: "horizontal", aerateurs: "fente", decor: "bois", teinteDecor: 0x8a6a48, hautDecor: 0.026, abaisse: 0.025, levier: "rien", piqure: null, lueur: BLANC_NUIT };
const NU: Part = { ...EPURE, epure: true };

/** Les Tarn 7 courantes et l'intégrale : même planche que la sportive, sans son rouge ni son écossais. */
const TARN7_SAGE: Part = { tarn: "sage", facade: "g7", combine: "deux", ecran: "integre", centre: "haut", oriente: true, moyeu: "rond", branches: true, decor: "noir", hautDecor: 0.026, sellerie: 0x22252b, bourrelets: NOIR, lueur: BLANC_NUIT, ambiance: 0xd6e4ff, pommeau: "balle" };
/** Coupé haut espagnol : combiné numérique, grande tablette, planche sobre et touches cuivre. */
const FARALLON: Part = { combine: "dalle", ecran: "tablette", volant: "aplati", aerateurs: "fente", decor: "alu", teinteDecor: 0x8a5a36, hautDecor: 0.024, sellerie: 0x23252a, bourrelets: NOIR, piqure: 0xb8763f, lueur: 0xffa45a, ambiance: 0xd0844a, levier: "manuel" };
const FARALLON_SPORT: Part = { ...FARALLON, meplat: true, palettes: true, liseretVolant: 0xb8763f, levier: "selecteur" };
const TARN7_X: Part = { ...TARN7_SAGE, tarn: "x", meplat: true, palettes: false, liseretVolant: 0x2f6fe0, piqure: 0x2f6fe0, sellerie: 0x23262d, lueur: 0x3b82ff, ambiance: 0x2b6bff, pommeau: "sport", hautDecor: 0.030 };

const TARN_GT: Part = { tarn: "sport", facade: "g7", combine: "deux", ecran: "integre", centre: "haut", oriente: true, meplat: true, moyeu: "rond", branches: true, liseretVolant: 0xd0161e, palettes: true, decor: "noir", hautDecor: 0.030, piqure: 0xc8141c, sellerie: 0x45484f, bourrelets: NOIR, carreaux: { base: 0x24262a, rouge: 0x96121a, clair: 0xd0d2d6 }, levier: "selecteur", pommeau: "double", lueur: BLANC_NUIT, ambiance: ROUGE_NUIT };
const TARN_GT_M: Part = { tarn: "sport", facade: "g7", combine: "deux", ecran: "integre", centre: "haut", oriente: true, meplat: true, moyeu: "rond", branches: true, liseretVolant: 0xd0161e, decor: "noir", hautDecor: 0.030, piqure: 0xc8141c, sellerie: 0x45484f, bourrelets: NOIR, carreaux: { base: 0x24262a, rouge: 0x96121a, clair: 0xd0d2d6 }, pommeau: "sport", lueur: BLANC_NUIT, ambiance: ROUGE_NUIT };

/** Poste de la berlinette moderne : dalle numérique et tablette ; les versions changent de sellerie et de piqûre. */
const BERLINETTE2: Part = { combine: "dalle", ecran: "tablette", meplat: true, repere: 0x1f6feb, aerateurs: "rect", decor: "carbone", hautDecor: 0.036, sellerie: 0x17181b, bourrelets: 0x17181b, portes: NOIR, piqure: 0x1f6feb, levier: "rien", lueur: BLEU_NUIT, banquette: false };
/** Boxer refroidies par air : planche droite, cinq cadrans ronds, aucun écran. Refroidies par eau : mêmes cinq cadrans, écran au centre. Les récentes : dalle. */
const BOXER_AIR: Part = { combine: "cinq", degage: 12.2, ecran: "aucun", autoradio: true, volant: "trois", meplat: false, rayonVolant: 0.188, aerateurs: "rect", levier: "manuel", decor: "noir", hautDecor: 0.018, planche: 0x18181a, bas: 0x1d1e21, portes: 0x1d1e21, sellerie: 0x1d1e21, bourrelets: 0x1d1e21, tapis: 0x17171a, piqure: null, couronne: null, lueur: VERT_NUIT, tetesAr: false };
const BOXER_EAU: Part = { combine: "cinq", ecran: "integre", volant: "trois", meplat: false, rayonVolant: 0.182, aerateurs: "rect", levier: "manuel", decor: "noir", hautDecor: 0.026, planche: 0x1a1b1e, bas: 0x1d1e21, portes: 0x1d1e21, sellerie: 0x1f2024, bourrelets: 0x1f2024, piqure: null, couronne: null, lueur: BLANC_NUIT };
const BOXER_DALLE: Part = { combine: "dalle", ecran: "integre", volant: "trois", meplat: false, rayonVolant: 0.180, decor: "alu", hautDecor: 0.024, bas: 0x1d1e21, portes: 0x1d1e21, sellerie: 0x1f2024, bourrelets: 0x1f2024, piqure: 0x6f7378, levier: "selecteur" };
/** Grandes sportives à dix cylindres : six cadrans, planche haute, levier au tunnel large, ni écran ni fioriture au début. */
const CROTALE: Part = { combine: "cinq", ecran: "aucun", autoradio: true, volant: "trois", meplat: false, rayonVolant: 0.184, aerateurs: "ronds", levier: "manuel", decor: "noir", hautDecor: 0.035, planche: 0x1a1b1e, bas: 0x1d1e21, portes: 0x1d1e21, sellerie: 0x232427, bourrelets: 0x232427, piqure: null, banquette: false, fond: 0xe6e6e0, lueur: AMBRE };
const KANADE: Part = { combine: "trois", ecran: "integre", volant: "aplati", meplat: true, rayonVolant: 0.180, aerateurs: "rect", levier: "selecteur", decor: "carbone", hautDecor: 0.030, planche: 0x17181b, bas: 0x1b1c1f, portes: 0x1b1c1f, sellerie: ROUGE, bourrelets: 0x1d1e21, piqure: 0xd9dadc, banquette: false, lueur: BLANC_NUIT };
/** Estuaire II : petit volant aplati sous les compteurs et écran au centre ; la sportive a des baquets et des piqûres rouges. */
const ESTU2: Part = { combine: "deux", ecran: "integre", aerateurs: "rect", decor: "noir", hautDecor: 0.022, rayonVolant: 0.166, volant: "aplati", sellerie: GRIS, bourrelets: NOIR, piqure: 0xb9c0c8, lueur: BLANC_NUIT };
const ESTU2_GT: Part = { ...ESTU2, decor: "alu", sellerie: ANTHRACITE, piqure: 0xd0d4da };
const ESTU2_SPORT: Part = { ...ESTU2, decor: "carbone", sellerie: ANTHRACITE, bourrelets: 0x8c1218, piqure: 0xd0202a, lisere: 0xd0202a, couronne: 0xd0202a };
/** Estuaire III : combiné numérique, grand écran et levier réduit à un curseur. */
const ESTU3: Part = { combine: "dalle", ecran: "tablette", largeEcran: 1.1, aerateurs: "fente", decor: "noir", hautDecor: 0.028, rayonVolant: 0.163, volant: "aplati", levier: "selecteur", sellerie: GRIS, bourrelets: NOIR, piqure: 0x9fc23a, lueur: BLANC_NUIT };
const ARCEAU: Part = { combine: "deux", ecran: "integre", aerateurs: "ronds", decor: "alu", hautDecor: 0.026, rayonVolant: 0.176, volant: "trois", sellerie: NOIR, bourrelets: ANTHRACITE, piqure: 0xb9c0c8, tetesAr: false, lueur: BLANC_NUIT };
const MODELES: Record<string, Part> = {
  crotale1: { ...CROTALE, sellerie: 0x8d8f92, bourrelets: 0x232427 }, crotale2: { ...CROTALE, fond: 0xd9d9d4, bourrelets: 0x3a3c41 }, crotale3: { ...CROTALE, fond: 0x101216, volant: "trois", piqure: 0x8b8d8f }, crotale4: { ...CROTALE, fond: 0xd9d9d4, decor: "alu" }, crotale4_piste: { ...CROTALE, fond: 0xd9d9d4, decor: "carbone", piqure: ROUGE, repere: 0xb5121b },
  crotale5: { ...CROTALE, combine: "dalle", ecran: "horizontal", autoradio: false, decor: "carbone", sellerie: 0x6e1a1e, piqure: 0xc4121a, levier: "manuel" }, crotale5_piste: { ...CROTALE, combine: "dalle", ecran: "horizontal", autoradio: false, decor: "carbone", piqure: 0xe6c21a, repere: 0xe6c21a, lueur: BLANC_NUIT },
  kanade: KANADE, kanade_piste: { ...KANADE, sellerie: 0x232427, piqure: 0xe8691c, repere: 0xe8691c },
  estu2_12: { ...ESTU2, levier: "manuel" }, estu2_12a: { ...ESTU2, levier: "selecteur" }, estu2_15d: { ...ESTU2, levier: "selecteur" }, estu2_sw: { ...ESTU2, levier: "selecteur" },
  estu2_thp: { ...ESTU2_GT, levier: "manuel" }, estu2_gtd: { ...ESTU2_GT, levier: "selecteur" },
  estu2_s250: { ...ESTU2_SPORT, levier: "manuel" }, estu2_s270: { ...ESTU2_SPORT, levier: "manuel" }, estu2_s263: { ...ESTU2_SPORT, levier: "manuel" },
  estu3_12: ESTU3, estu3_15d: ESTU3, estu3_sw: ESTU3, estu3_hr180: ESTU3, estu3_hr225: ESTU3, estu3_elec: ESTU3,
  arceau_200: { ...ARCEAU, levier: "manuel" }, arceau_r: { ...ARCEAU, levier: "manuel", piqure: 0xd0202a, couronne: 0xd0202a },
  // Citadines
  puce: { ecran: "aucun", decor: "caisse", hautDecor: 0.055, planche: 0x3a3630, bas: SABLE, portes: SABLE, sellerie: SABLE, bourrelets: BEIGE, volant: "deux", lueur: AMBRE },
  citadine: { ecran: "integre", meplat: true, hautDecor: 0.065, piqure: 0xb5121b, sellerie: GRIS, bourrelets: NOIR, lueur: BLANC_NUIT },
  mirabelle: { combine: "deux", ecran: "integre", aerateurs: "ronds", decor: "noir", hautDecor: 0.040, sellerie: GRIS, bourrelets: NOIR, meplat: true, piqure: 0xb9c0c8, lueur: BLANC_NUIT },
  pastille: { combine: "deux", ecran: "integre", centre: "haut", largeEcran: 1.1, branches: true, meplat: true, moyeu: "rond", aerateurs: "rect", decor: "caisse", hautDecor: 0.055, sellerie: GRIS_CLAIR, bourrelets: GRIS, piqure: 0xb5533a, lueur: BLANC_NUIT },
  codru: { combine: "deux", ecran: "aucun", autoradio: true, aerateurs: "ronds", decor: "noir", hautDecor: 0.030, planche: 0x34363b, bas: 0x4a4c51, portes: 0x44464b, sellerie: 0x3c3f45, bourrelets: 0x2b2d31, lueur: AMBRE },
  estuaire: { combine: "deux", ecran: "integre", aerateurs: "rect", decor: "noir", hautDecor: 0.022, rayonVolant: 0.166, volant: "aplati", sellerie: GRIS, bourrelets: NOIR, piqure: 0xb9c0c8, lueur: BLANC_NUIT },
  belvedere: { combine: "dalle", ecran: "tablette", aerateurs: "fente", decor: "carbone", hautDecor: 0.034, rayonVolant: 0.165, volant: "aplati", sellerie: ANTHRACITE, bourrelets: NOIR, piqure: 0x7fc4e8, lueur: BLANC_NUIT },
  versant: { combine: "dalle", ecran: "tablette", largeEcran: 1.15, volant: "aplati", rayonVolant: 0.162, aerateurs: "rect", decor: "alu", teinteDecor: 0x9aa0a8, hautDecor: 0.032, levier: "manuel", planche: 0x222429, bas: 0x2f3238, portes: 0x3b3f47, sellerie: 0x3a3e46, bourrelets: 0x1c1e22, piqure: 0x9ca4b0, lueur: BLANC_NUIT, ambiance: 0x4a8eff },
  plai: { combine: "deux", ecran: "integre", aerateurs: "ronds", decor: "alu", teinteDecor: 0x7b8088, hautDecor: 0.024, levier: "manuel", rayonVolant: 0.182, planche: 0x2b2d32, bas: 0x3e4046, portes: 0x393b40, sellerie: 0x34373d, bourrelets: 0x24262b, piqure: 0xc26e2d, lueur: BLANC_NUIT },
  biglia: { combine: "deux", ecran: "aucun", autoradio: true, aerateurs: "ronds", volant: "trois", rayonVolant: 0.175, levier: "planche", decor: "caisse", hautDecor: 0.095, planche: 0x2a2b30, bas: 0xe3dfd3, portes: 0xd9d4c6, sellerie: 0x9c2e30, bourrelets: 0xdad5c7, tetes: 0xe3dfd3, fond: 0xe6e4dc, lueur: AMBRE },
  rainette: { combine: "bandeau", ecran: "aucun", autoradio: true, aerateurs: "ronds", volant: "deux", rayonVolant: 0.180, decor: "caisse", hautDecor: 0.028, planche: 0x5c6066, bas: 0x767a80, portes: 0x6f747a, sellerie: 0x3b6e68, bourrelets: 0x50555c, tetesAr: false, lueur: VERT_NUIT },
  noisette: { combine: "deux", ecran: "aucun", autoradio: true, aerateurs: "ronds", decor: "caisse", hautDecor: 0.045, volant: "trois", rayonVolant: 0.172, planche: 0x3a3d42, bas: 0x4e5258, portes: 0x52565c, sellerie: 0x394452, bourrelets: 0x2c3036, fond: 0xd8dce0, tetesAr: false, lueur: AMBRE },
  luciole: { combine: "dalle", decor: "carbone", hautDecor: 0.034, largeEcran: 1.12, sellerie: GRIS_CLAIR, bourrelets: NOIR, rayonVolant: 0.165, volant: "aplati", piqure: 0xc6d63a, lueur: BLANC_NUIT },
  libellule: { combine: "dalle", ecran: "continu", volant: "deux", aerateurs: "fente", decor: "bois", teinteDecor: 0x9a7448, hautDecor: 0.05, bas: GRIS_CLAIR, portes: GRIS_CLAIR, sellerie: GRIS_CLAIR, bourrelets: GRIS_CLAIR, levier: "rien" },
  braise: { combine: "dalle", ecran: "continu", meplat: true, repere: 0x2f7fe0, aerateurs: "fente", decor: "alu", teinteDecor: 0x3b4048, hautDecor: 0.032, sellerie: 0x1e2c48, bourrelets: NOIR, piqure: 0x2f7fe0, levier: "rien", lueur: BLEU_NUIT },
  embrun: { combine: "dalle", ecran: "tablette", largeEcran: 1.15, aerateurs: "rect", decor: "noir", hautDecor: 0.035, sellerie: 0x34373d, bourrelets: 0x25272c, piqure: 0x8fb8a4, levier: "rien", lueur: BLANC_NUIT },
  dorade: { combine: "dalle", ecran: "tablette", aerateurs: "ronds", decor: "caisse", hautDecor: 0.045, sellerie: 0x2a2c31, bourrelets: NOIR, piqure: 0xc4d94a, levier: "rien", lueur: BLANC_NUIT },
  otarie: { combine: "dalle", ecran: "tablette", largeEcran: 1.2, aerateurs: "fente", decor: "alu", teinteDecor: 0x8b929b, hautDecor: 0.035, sellerie: 0x2b2e36, bourrelets: NOIR, piqure: 0x7fc4e8, levier: "rien", lueur: BLEU_NUIT },
  comete: { combine: "dalle", ecran: "tablette", aerateurs: "rect", decor: "noir", hautDecor: 0.03, sellerie: 0x2c2e33, bourrelets: NOIR, piqure: 0xe0702a, levier: "rien", lueur: BLANC_NUIT },
  iris: { combine: "dalle", ecran: "continu", volant: "deux", aerateurs: "fente", decor: "alu", teinteDecor: 0xb8b4aa, hautDecor: 0.03, bas: GRIS_CLAIR, portes: GRIS_CLAIR, sellerie: GRIS_CLAIR, bourrelets: GRIS_CLAIR, levier: "rien", lueur: BLANC_NUIT },
  esker: { combine: "dalle", ecran: "continu", aerateurs: "rect", decor: "noir", hautDecor: 0.035, sellerie: 0x4a5058, bourrelets: 0x2b2e33, piqure: 0x8aa27c, levier: "rien", lueur: BLANC_NUIT },
  colibri: { combine: "deux", auxiliaires: 1, ecran: "integre", decor: "caisse", hautDecor: 0.09, aerateurs: "ronds", meplat: true, sellerie: ROUGE, bourrelets: NOIR, piqure: 0xb5121b, lueur: BLANC_NUIT },
  s16: GRIFFE2_16S,
  griffe2_11: GRIFFE2_BASE, griffe2_14: GRIFFE2_BASE, griffe2_14d: GRIFFE2_BASE, griffe2_20d: GRIFFE2_BASE, griffe2_sw14: GRIFFE2_BASE, griffe2_sw20d: GRIFFE2_BASE,
  griffe2_14v: GRIFFE2_CHIC, griffe2_16: GRIFFE2_CHIC, griffe2_16d: GRIFFE2_CHIC, griffe2_sw16: GRIFFE2_CHIC, griffe2_16a: { ...GRIFFE2_CHIC, levier: "selecteur" },
  griffe2_cc16: { ...GRIFFE2_CHIC, fond: 0xdcdcd6, sellerie: 0x26282d, bourrelets: 0x6e3a1c }, griffe2_cc16a: { ...GRIFFE2_CHIC, fond: 0xdcdcd6, sellerie: 0x26282d, bourrelets: 0x6e3a1c, levier: "selecteur" },
  griffe2_cc20: { ...GRIFFE2_16S, sellerie: 0x26282d, bourrelets: 0x8e1420 }, griffe2_cc16d: { ...GRIFFE2_CHIC, fond: 0xdcdcd6 },
  griffe2_rc: { ...GRIFFE2_16S, piqure: 0xb5121b, bourrelets: 0x8e1420 },
  farallon: FARALLON,
  farallon_a: { ...FARALLON, levier: "selecteur" },
  farallon_hr: { ...FARALLON, levier: "selecteur", palettes: true, meplat: true },
  farallon_x: { ...FARALLON_SPORT }, farallon_c: { ...FARALLON_SPORT, decor: "carbone" },
  swift: { combine: "tunnels", ecran: "integre", centre: "haut", branches: true, meplat: true, aerateurs: "ronds", decor: "noir", hautDecor: 0.03, piqure: 0xb5121b, couronne: 0xa31621, sellerie: ANTHRACITE, bourrelets: NOIR, lueur: ROUGE_NUIT },
  // Compactes
  mistral: { tarn: "sage", facade: "g7", combine: "deux", ecran: "integre", centre: "haut", oriente: true, meplat: true, moyeu: "rond", branches: true, pommeau: "sport", decor: "alu", teinteDecor: 0x5c616a, hautDecor: 0.024, sellerie: 0x32353c, bourrelets: 0x222429, lueur: BLANC_NUIT, ambiance: 0xd6e4ff },
  tarn7_15sw: { ...TARN7_SAGE, levier: "selecteur" },
  tarn7_15a: { ...TARN7_SAGE, levier: "selecteur" },
  tarn32: { facade: "g4", combine: "tunnels", ecran: "aucun", autoradio: true, auxiliaires: 0, decor: "alu", teinteDecor: 0xb6bcc4, hautDecor: 0.026, planche: 0x1a1c21, bas: 0x17181d, portes: 0x1b1d22, moyeu: "rond", branches: true, pommeau: "sport", sellerie: 0x22252b, bourrelets: 0x14161a, piqure: 0x3b6fd8, lueur: 0x2b6bff, ambiance: 0x2b6bff },
  gti7: TARN_GT,
  tarn7_gtd: { ...TARN_GT, liseretVolant: 0xaab1ba, piqure: 0x9aa2ac, carreaux: { base: 0x24262a, rouge: 0x7e858e, clair: 0xd0d2d6 }, ambiance: 0xd6e4ff },
  gti7_m: TARN_GT_M,
  tarn7_gtdm: { ...TARN_GT_M, liseretVolant: 0xaab1ba, piqure: 0x9aa2ac, carreaux: { base: 0x24262a, rouge: 0x7e858e, clair: 0xd0d2d6 }, ambiance: 0xd6e4ff },
  gti7_230: TARN_GT, gti7_265: TARN_GT,
  gti7_230m: TARN_GT_M, gti7_265m: TARN_GT_M,
  gti7_245: TARN_GT, gti7_290: TARN_GT,
  gti7_245m: TARN_GT_M,
  tarn7_10: TARN7_SAGE,
  tarn7_10a: { ...TARN7_SAGE, levier: "selecteur" },
  clairiere: { combine: "dalle", ecran: "tablette", largeEcran: 1.15, volant: "aplati", aerateurs: "fente", decor: "alu", teinteDecor: 0x6a6f77, hautDecor: 0.032, levier: "rien", sellerie: 0x4a4d53, bourrelets: NOIR, piqure: 0xd9b26a, lueur: BLEU_NUIT },
  grelot: { combine: "deux", ecran: "tablette", aerateurs: "ronds", decor: "caisse", hautDecor: 0.06, levier: "rien", sellerie: 0x45484f, bourrelets: 0x2a2c31, piqure: 0xd8402a, lueur: BLANC_NUIT },
  genette: { combine: "dalle", ecran: "tablette", aerateurs: "rect", decor: "noir", hautDecor: 0.04, meplat: true, levier: "rien", sellerie: 0x6b6258, bourrelets: GRIS, piqure: 0xb8a27a, lueur: BLANC_NUIT },
  lucane: { combine: "dalle", ecran: "tablette", volant: "aplati", rayonVolant: 0.152, meplat: true, aerateurs: "fente", decor: "carbone", hautDecor: 0.036, levier: "rien", sellerie: 0x2a2c31, bourrelets: NOIR, piqure: 0xc6c72f, lueur: VERT_NUIT },
  mugur: { combine: "deux", ecran: "integre", aerateurs: "rect", decor: "noir", hautDecor: 0.03, levier: "planche", planche: 0x34363b, sellerie: 0x3c3f45, bourrelets: 0x2b2d31, lueur: BLANC_NUIT },
  tison: { combine: "dalle", ecran: "continu", aerateurs: "rect", decor: "noir", hautDecor: 0.04, levier: "rien", sellerie: 0x4a4d53, bourrelets: 0x2a2c31, piqure: 0xd8c42a, lueur: BLANC_NUIT },
  tarn7_elec: { ...TARN7_SAGE, levier: "selecteur", piqure: 0x3f8fd8, ambiance: 0x3f8fd8 },
  tarn7_16d: TARN7_SAGE,
  tarn7_16da: { ...TARN7_SAGE, levier: "selecteur" },
  tarn7_20d: TARN7_SAGE,
  tarn7_20da: { ...TARN7_SAGE, levier: "selecteur" }, tarn7_20sw: { ...TARN7_SAGE, levier: "selecteur" },
  tarn7_x: TARN7_X,
  tarn7_xa: { ...TARN7_X, palettes: true, levier: "selecteur" }, tarn7_xsw: { ...TARN7_X, palettes: true, levier: "selecteur" },
  gti: { facade: "g8", combine: "dalle", ecran: "continu", oriente: true, meplat: true, moyeu: "rond", branches: true, liseretVolant: 0x2f7fe0, palettes: true, aerateurs: "fente", decor: "carbone", hautDecor: 0.030, sellerie: 0x202228, bourrelets: 0x141519, piqure: 0x2f7fe0, levier: "rien", pommeau: "bascule", lueur: 0x3d8bff, ambiance: 0x2f7fe0 },
  zephyr_r: { combine: "dalle", ecran: "tablette", portes: NOIR, aerateurs: "fente", decor: "alu", hautDecor: 0.024, piqure: 0xb5121b, sellerie: ROUGE, bourrelets: ROUGE, lueur: ROUGE_NUIT },
  altair: { combine: "dalle", ecran: "integre", volant: "aplati", decor: "carbone", hautDecor: 0.034, piqure: 0x7fb23a, bourrelets: NOIR, levier: "selecteur" },
  // Anciennes
  chamois: { tetesAr: false, combine: "central", ecran: "aucun", volant: "deux", decor: "noir", hautDecor: 0.03, planche: 0x17181b, bas: 0x2b2522, sellerie: 0x5a1a1c, bourrelets: 0x5a1a1c, portes: 0x5a1a1c },
  berlinette: { decor: "noir", hautDecor: 0.06, volant: "bois", rayonVolant: 0.175, sellerie: 0x17181b, bourrelets: 0x17181b, portes: 0x17181b, bas: 0x202125 },
  bronco68: { tetesAr: false, combine: "tunnels", ecran: "aucun", volant: "bois", aerateurs: "ronds", decor: "alu", teinteDecor: 0x8e9298, hautDecor: 0.05, planche: 0x151619, bas: 0x1b1c1f, portes: 0x1b1c1f, sellerie: 0x17181b, bourrelets: 0x17181b, lueur: VERT_NUIT },
  griffe19: { combine: "bloc", ecran: "aucun", auxiliaires: 0, decor: "noir", planche: 0x232327, lueur: AMBRE, sellerie: 0x55585e, bourrelets: 0x1d1e21, tetes: 0x1d1e21, tetesAr: false, tapis: 0x72161b, lisere: 0xc8141c }, tarn1800: { facade: "g1", combine: "bloc", ecran: "aucun", auxiliaires: 0, decor: "noir", planche: 0x1d1e22, bas: 0x1a1b1e, portes: 0x1d1e22, lueur: VERT_NUIT, sellerie: 0x3b3e44, bourrelets: 0x18191d, carreaux: { base: 0x3b3e44, rouge: 0xc8161e, clair: 0xd8dadf }, lisere: 0xc8161e, moyeu: "bol", pommeau: "balle", tetesAr: false }, tarn16s: { facade: "g2", combine: "bloc", ecran: "aucun", auxiliaires: 0, decor: "noir", planche: 0x1c1d22, bas: 0x18191d, portes: 0x1d1e23, lueur: VERT_NUIT, sellerie: 0x353840, bourrelets: 0x18191e, carreaux: { base: 0x353840, rouge: 0xc41820, clair: 0xd0d4da }, moyeu: "bol", pommeau: "balle", tetesAr: false }, tarn28: { facade: "g3", combine: "deux", ecran: "aucun", autoradio: true, auxiliaires: 0, decor: "noir", hautDecor: 0.024, planche: 0x1d1e23, bas: 0x191a1e, portes: 0x1d1e23, fond: 0xd0d4da, lueur: VERT_NUIT, sellerie: 0x2a2d33, bourrelets: 0x18191e, pommeau: "sport" }, grenadine16: { combine: "bloc", ecran: "aucun", auxiliaires: 0, decor: "noir", planche: 0x232327, lueur: AMBRE, sellerie: 0x26304a, couronne: null, fond: 0x1a2f6b, tetesAr: false },
  isar23: { combine: "deux", ecran: "aucun", auxiliaires: 0, decor: "noir", lueur: AMBRE, sellerie: ANTHRACITE }, isar321: { poste: "isar", combine: "deux", ecran: "aucun", auxiliaires: 0, oriente: true, decor: "noir", planche: 0x1e1f23, fond: 0x0b0c0f, lueur: AMBRE, sellerie: 0x303238, bourrelets: 0x1b1c20, piqure: null }, isar343: { poste: "isar", combine: "deux", ecran: "aucun", decor: "alu", fond: 0x1d1f24, lueur: AMBRE, sellerie: 0x26282d, bourrelets: 0x1a1b1f, piqure: null },
  kaminari: { combine: "trois", ecran: "aucun", decor: "noir", lueur: AMBRE, sellerie: NOIR }, godai34: { combine: "trois", ecran: "tablette", decor: "noir", lueur: ROUGE_NUIT, sellerie: ANTHRACITE },
  saetta: { combine: "bloc", ecran: "aucun", auxiliaires: 3, decor: "noir", planche: 0x232327, lueur: AMBRE, sellerie: SABLE }, raiden: { combine: "trois", ecran: "aucun", decor: "noir", lueur: AMBRE, sellerie: NOIR },
  hachi: { tetesAr: false, combine: "bloc", ecran: "aucun", auxiliaires: 0, decor: "noir", hautDecor: 0.024, planche: 0x232327, bas: 0x3a2c28, portes: 0x5a2a28, sellerie: 0x5a2a28, bourrelets: 0x232327, piqure: null, lueur: AMBRE },
  groupeb: { banquette: false, combine: "bloc", ecran: "aucun", auxiliaires: 3, decor: "alu", hautDecor: 0.06, planche: 0x232327, sellerie: BRUN, bourrelets: NOIR, piqure: null, lueur: ROUGE_NUIT },
  kitsune_240: { combine: "tunnels", auxiliaires: 3, ecran: "aucun", volant: "bois", rayonVolant: 0.185, aerateurs: "rect", decor: "noir", hautDecor: 0.024, piqure: null, sellerie: 0x17181b, bourrelets: 0x17181b, lueur: VERT_NUIT },
  // Cabriolets
  mx: { ecran: "aucun", decor: "noir", hautDecor: 0.024, sellerie: 0x232327, bourrelets: 0x232327, lueur: VERT_NUIT },
  brise: { combine: "trois", facade: "soyo", ecran: "tablette", largeEcran: 0.80, volant: "trois", meplat: false, rayonVolant: 0.172, moyeu: "rond", branches: true, aerateurs: "ronds", levier: "manuel", decor: "caisse", hautDecor: 0.050, planche: 0x17181b, bas: 0x1d1e22, portes: 0x1c1d21, tapis: 0x131417, banquette: false, sellerie: 0x1f2024, bourrelets: 0x1b1c20, piqure: 0xb5121b, lueur: BLANC_NUIT },
  brise_rf: { combine: "trois", facade: "soyo", ecran: "tablette", largeEcran: 0.80, volant: "trois", meplat: false, rayonVolant: 0.172, moyeu: "rond", branches: true, aerateurs: "ronds", levier: "manuel", decor: "caisse", hautDecor: 0.050, planche: 0x17181b, bas: 0x1d1e22, portes: 0x1c1d21, tapis: 0x131417, banquette: false, sellerie: 0x7a3420, bourrelets: 0x7a3420, piqure: 0x9a5a3c, lueur: BLANC_NUIT },
  sorano2000: { combine: "arc", facade: "sorano", ecran: "aucun", autoradio: false, auxiliaires: 0, volant: "trois", meplat: false, rayonVolant: 0.168, aerateurs: "rect", levier: "manuel", pommeau: "sport", decor: "alu", teinteDecor: 0xb0b5bd, hautDecor: 0.024, planche: 0x16171a, bas: 0x1b1d21, portes: 0x1a1c20, sellerie: 0x1b1c20, bourrelets: 0x141518, tapis: 0x141518, banquette: false, piqure: null, lueur: 0xff6a1a },
  riviera: { combine: "dalle", ecran: "tablette", decor: "alu", hautDecor: 0.034, meplat: true, bas: SABLE, portes: SABLE, sellerie: SABLE, bourrelets: SABLE, levier: "rien", piqure: 0xd9dadc },
  criquet: { combine: "deux", ecran: "aucun", decor: "carbone", hautDecor: 0.06, rayonVolant: 0.14, repere: 0xf26419, sellerie: 0x17181b, bourrelets: 0x17181b, piqure: 0xf26419, lueur: ROUGE_NUIT },
  sylphe: { combine: "deux", ecran: "aucun", autoradio: false, auxiliaires: 0, volant: "trois", meplat: false, rayonVolant: 0.160, aerateurs: "ronds", levier: "manuel", pommeau: "sport", decor: "alu", teinteDecor: 0xb6bcc4, hautDecor: 0.045, planche: 0x1b1c20, bas: 0x9ca2aa, portes: 0x9ca2aa, sellerie: 0x1c1d21, bourrelets: 0x1c1d21, tapis: 0x8f959d, banquette: false, piqure: null, lueur: VERT_NUIT },
  fleuret430: { combine: "deux", ecran: "aucun", autoradio: false, auxiliaires: 0, volant: "trois", meplat: true, rayonVolant: 0.162, repere: 0xefd044, aerateurs: "ronds", levier: "manuel", pommeau: "tringlerie", decor: "alu", teinteDecor: 0x9aa0a8, hautDecor: 0.032, planche: 0x16171a, bas: 0x26282e, portes: 0x202227, sellerie: 0x17181b, bourrelets: 0x17181b, tapis: 0x6f757d, banquette: false, piqure: 0xefd044, lueur: 0xff5a2c },
  alcyon: { combine: "dalle", ecran: "tablette", volant: "trois", meplat: true, rayonVolant: 0.168, repere: 0xe6b422, aerateurs: "fente", levier: "manuel", pommeau: "tringlerie", decor: "alu", teinteDecor: 0x4a4f57, hautDecor: 0.026, planche: 0x18191d, bas: 0x24262c, portes: 0x22242a, sellerie: 0x1b1c20, bourrelets: 0x18191d, banquette: false, piqure: 0xe6b422, lueur: BLANC_NUIT },
  eclair_roadster: { combine: "deux", ecran: "aucun", decor: "carbone", hautDecor: 0.045, rayonVolant: 0.165, levier: "selecteur", portes: ROUGE, sellerie: ROUGE, bourrelets: 0x17181b, tetes: 0x17181b, lueur: BLANC_NUIT },
  // Coupés et GT
  coupe: { decor: "alu", aerateurs: "ronds", hautDecor: 0.024, piqure: 0xf0a830, combine: "trois", lueur: BLANC_NUIT },
  berlinette250: BERLINETTE2,
  berl2_252l: BERLINETTE2,
  berl2_252v: { ...BERLINETTE2, sellerie: 0x5a3a26, bourrelets: 0x4a2f1f },
  berl2_292: { ...BERLINETTE2, piqure: 0xe8661c, repere: 0xe8661c },
  berl2_292v: { ...BERLINETTE2, sellerie: 0x7a5230, bourrelets: 0x6a4628, piqure: 0xb9bdc2 },
  berl2_300v: { ...BERLINETTE2, piqure: 0x9aa0a8 },
  berl2_300: { ...BERLINETTE2, piqure: 0xe8661c, repere: 0xe8661c },
  berl2_300a: { ...BERLINETTE2, piqure: 0xe8661c, repere: 0xe8661c },
  berl2_300s: { ...BERLINETTE2, sellerie: 0x5b5e63, bourrelets: 0x3d4045 },
  berl2_300p: BERLINETTE2,
  berl2_300c: BERLINETTE2,
  berl2_300e: BERLINETTE2,
  berl2_345: BERLINETTE2,
  berl2_270k: { ...BERLINETTE2, decor: "carbone", repere: 0xe8661c, piqure: 0x5b5e63 },
  berl2_350k: { ...BERLINETTE2, repere: 0xe8661c, piqure: 0xe8661c },
  onyx: { combine: "trois", aerateurs: "ronds", hautDecor: 0.024, sellerie: 0x1d1e22, bourrelets: 0x1d1e22, piqure: 0xd9dadc, lueur: ROUGE_NUIT },
  rallye: { meplat: true, sellerie: 0x17181b, bourrelets: ROUGE },
  kitsune: { combine: "dalle", auxiliaires: 3, aerateurs: "ronds", repere: 0xb5121b, piqure: 0xe6b422, meplat: true, lueur: BLANC_NUIT },
  kitsune_370: { combine: "trois", auxiliaires: 3, aerateurs: "ronds", sellerie: FAUVE, bourrelets: FAUVE, portes: FAUVE, piqure: 0xd9641e, lueur: AMBRE },
  m4: { combine: "dalle", ecran: "continu", decor: "carbone", hautDecor: 0.045, repere: 0xb5121b, piqure: 0x2f7fe0, bourrelets: 0x31557e, levier: "selecteur" },
  godai: { combine: "trois", ecran: "tablette", meplat: true, aerateurs: "ronds", decor: "alu", levier: "selecteur", hautDecor: 0.024, bourrelets: GRIS },
  gransport: { combine: "trois", ecran: "aucun", autoradio: false, couronne: 0xe6b422, meplat: true, aerateurs: "ronds", decor: "carbone", hautDecor: 0.045, bas: FAUVE, portes: FAUVE, sellerie: FAUVE, bourrelets: FAUVE, piqure: 0xe6d9b8, levier: "rien", lueur: BLANC_NUIT },
  sterling: { combine: "dalle", meplat: true, decor: "noir", hautDecor: 0.045, bas: COGNAC, portes: COGNAC, sellerie: COGNAC, bourrelets: COGNAC, piqure: 0xe6d9b8, levier: "rien" },
  bramwell_s: { combine: "dalle", ecran: "integre", centre: "bas", meplat: true, branches: true, palettes: true, repere: 0xc81e24, aerateurs: "rect", decor: "carbone", hautDecor: 0.042, planche: 0x16171b, bas: 0x1b1d22, portes: 0x1d1f24, sellerie: 0x202228, bourrelets: 0x14161a, piqure: 0xc81e24, levier: "rien", banquette: false, lueur: BLANC_NUIT },
  belgrave: { combine: "dalle", ecran: "integre", centre: "bas", meplat: false, branches: true, palettes: true, aerateurs: "rect", decor: "bois", teinteDecor: 0x3b2618, hautDecor: 0.036, planche: 0x261d17, bas: 0x9b6b43, portes: 0x8f603a, sellerie: 0xa67449, bourrelets: 0x8a5b35, tapis: 0x2c221b, piqure: 0xeadcc4, levier: "selecteur", lueur: BLANC_NUIT, ambiance: 0xf0c98a },
  tirreno_s: { combine: "deux", ecran: "integre", centre: "bas", auxiliaires: 1, volant: "trois", meplat: false, branches: true, palettes: true, aerateurs: "rect", decor: "noir", hautDecor: 0.036, planche: 0x1b1c20, bas: 0x8a572c, portes: 0x7e4f28, sellerie: 0x945e31, bourrelets: 0x724624, tapis: 0x1b1918, piqure: 0xeadbc2, levier: "selecteur", fond: 0x0f2546, lueur: BLANC_NUIT },
  // Américaines
  muscle_v8: { facade: "basculeurs", combine: "tunnels", ecran: "integre", aerateurs: "ronds", decor: "alu", hautDecor: 0.062, moyeu: "rond", pommeau: "balle", sellerie: 0x2a2b30, bourrelets: 0x111214, piqure: 0xd9dadc, lisere: 0xb9bdc4, levier: "manuel", lueur: 0x3f9bff, ambiance: 0x3f9bff },
  vipere: { combine: "deux", ecran: "integre", aerateurs: "rect", decor: "noir", hautDecor: 0.03, meplat: true, planche: 0x1a1b1e, sellerie: 0x1b1c1f, bourrelets: 0x1b1c1f, portes: 0x1b1c1f, piqure: 0xb9bdc4, fond: 0xd6d6d0, lueur: ROUGE_NUIT, couronne: null, levier: "selecteur" },
  stingray: { facade: "cloison", combine: "dalle", ecran: "tablette", oriente: true, volant: "aplati", meplat: true, moyeu: "rond", palettes: true, rayonVolant: 0.170, repere: null, aerateurs: "fente", decor: "carbone", hautDecor: 0.034, sellerie: 0x8a1c20, bourrelets: 0x17181b, portes: 0x2a1416, bas: 0x17181b, piqure: 0xe6b422, levier: "rien", banquette: false, lueur: 0xff5a3c },
  // Moteur arrière et supersportives
  gt3rs: { imbrique: true, poste: "piste", rayonVolant: 0.176, ecran: "integre", decor: "carbone", repere: 0xe6b422, piqure: 0xb5121b, bourrelets: ROUGE, levier: "selecteur" },
  endurance: { combine: "dalle", ecran: "integre", decor: "alu", hautDecor: 0.024, meplat: false, bas: COGNAC, portes: COGNAC, sellerie: COGNAC, bourrelets: COGNAC, piqure: 0xd9dadc, levier: "selecteur" },
  heritage: { facade: "couture", combine: "cinq", degage: 12.2, ecran: "aucun", volant: "trois", rayonVolant: 0.182, aerateurs: "rect", levier: "manuel", decor: "noir", hautDecor: 0.018, planche: 0x1b1a1a, bas: 0x8f4d22, portes: 0x8f4d22, sellerie: 0x9a5426, bourrelets: 0x9a5426, tapis: 0x2a1d16, piqure: 0xe6d9b8, couronne: null, lueur: VERT_NUIT, tetesAr: false },
  boxer1_t: { ...BOXER_AIR, bas: 0x1d1e21, portes: 0x1d1e21, sellerie: 0x8a5a34, bourrelets: 0x8a5a34, piqure: 0xe6d9b8 }, boxer1_s: { ...BOXER_AIR, bas: 0x1d1e21, portes: 0x1d1e21, sellerie: 0x1d1e21, bourrelets: 0x1d1e21, piqure: null }, boxer1_rs: { ...BOXER_AIR, banquette: false },
  boxer2_30: { ...BOXER_AIR, bas: 0x8a5a34, portes: 0x8a5a34, sellerie: 0x8a5a34, bourrelets: 0x8a5a34, piqure: 0xe6d9b8 }, boxer2_32: { ...BOXER_AIR, bas: 0x1d1e21, portes: 0x1d1e21, sellerie: 0x6b2a26, bourrelets: 0x6b2a26, piqure: null }, boxer2_t: { ...BOXER_AIR, bas: 0x1d1e21, portes: 0x1d1e21, sellerie: 0x1d1e21, bourrelets: 0x1d1e21, piqure: 0xb9bdc2 },
  boxer3_c: { ...BOXER_AIR, bas: 0x55585d, portes: 0x55585d, sellerie: 0x55585d, bourrelets: 0x55585d, piqure: null }, boxer3_rs: { ...BOXER_AIR, banquette: false, bourrelets: 0x7a1c22 }, boxer3_t: { ...BOXER_AIR, bas: 0x1d1e21, portes: 0x1d1e21, sellerie: 0x1d1e21, bourrelets: 0x1d1e21, piqure: null },
  boxer4_c: { ...BOXER_AIR, bas: 0x3a4356, portes: 0x3a4356, sellerie: 0x3a4356, bourrelets: 0x3a4356, piqure: null }, boxer4_rs: { ...BOXER_AIR, banquette: false }, boxer4_t: { ...BOXER_AIR, bas: 0x1d1e21, portes: 0x1d1e21, sellerie: 0x55585d, bourrelets: 0x55585d, piqure: 0xb9bdc2 }, boxer4_clubt: { ...BOXER_AIR, banquette: false, bourrelets: 0x24406e },
  boxer5_c: { ...BOXER_EAU, sellerie: 0x55585d, bourrelets: 0x55585d, portes: 0x55585d }, boxer5_club: { ...BOXER_EAU, banquette: false }, boxer5_t: BOXER_EAU, boxer5_clubt: { ...BOXER_EAU, banquette: false, decor: "carbone" },
  boxer6_c: { ...BOXER_EAU, sellerie: 0xa8977e, bourrelets: 0xa8977e, portes: 0xa8977e, bas: 0xa8977e }, boxer6_s: { ...BOXER_EAU, decor: "alu" }, boxer6_sa: { ...BOXER_EAU, decor: "alu", levier: "selecteur" }, boxer6_club: { ...BOXER_EAU, banquette: false, piqure: 0xe06a1c }, boxer6_t: { ...BOXER_EAU, sellerie: 0x6b2a26, bourrelets: 0x6b2a26 },
  boxer7_s: { ...BOXER_EAU, decor: "alu" }, boxer7_sa: { ...BOXER_EAU, decor: "alu", levier: "selecteur" }, boxer7_s2: { ...BOXER_EAU, decor: "alu", levier: "selecteur", repere: null }, boxer7_club: { ...BOXER_EAU, banquette: false, decor: "carbone", levier: "selecteur", repere: 0xe6b422 }, boxer7_clubt: { ...BOXER_EAU, banquette: false, decor: "carbone", levier: "selecteur", repere: 0xb5121b, bourrelets: ROUGE },
  boxer8_c: BOXER_DALLE, boxer8_s: { ...BOXER_DALLE, sellerie: 0x7a5230, bourrelets: 0x7a5230, portes: 0x7a5230 }, boxer8_gts: { ...BOXER_DALLE, decor: "carbone", piqure: 0xb5121b }, boxer8_ts: { ...BOXER_DALLE, decor: "carbone", piqure: 0xb9bdc2 }, boxer8_club: { ...BOXER_DALLE, banquette: false, decor: "carbone", repere: 0xe6b422 },
  supercar: { ecran: "vertical", piqure: 0xf26419, bourrelets: 0xb04a14 },
  sirio_v6: { combine: "dalle", ecran: "horizontal", volant: "trois", meplat: true, branches: true, palettes: true, repere: 0x2b68db, aerateurs: "fente", decor: "carbone", hautDecor: 0.045, planche: 0x15171c, bas: 0x191b21, portes: 0x1a1c22, sellerie: 0x1f2229, bourrelets: 0x14161b, tapis: 0x141519, piqure: 0x3b78f0, levier: "rien", banquette: false, lueur: BLANC_NUIT },
  tempete: { ecran: "integre", volant: "aplati", piqure: 0x7fb23a, repere: 0x7fb23a, bourrelets: 0x4d6f24 },
  corsaire: { combine: "trois", ecran: "aucun", autoradio: false, couronne: 0xe6b422, aerateurs: "ronds", sellerie: ROUGE, bourrelets: NOIR, piqure: 0xb5121b },
  maelstrom: { combine: "cinq", ecran: "aucun", autoradio: true, auxiliaires: 0, volant: "trois", meplat: false, rayonVolant: 0.185, aerateurs: "rect", levier: "manuel", decor: "noir", hautDecor: 0.018, oriente: true, planche: 0x3a3733, bas: 0x92969d, portes: 0x92969d, sellerie: 0x9da1a8, bourrelets: 0x9da1a8, tapis: 0x7c7f84, piqure: null, banquette: false, lueur: AMBRE },
  quaranta: { combine: "feutre", ecran: "aucun", autoradio: false, auxiliaires: 0, meplat: false, rayonVolant: 0.175, aerateurs: "ronds", levier: "manuel", decor: "noir", hautDecor: 0.018, planche: 0x5e606d, bas: 0x545661, portes: 0x2c2d25, sellerie: 0xb3151d, bourrelets: 0xb3151d, piqure: null, lueur: AMBRE },
  quaranta_lm: { combine: "feutre", afficheur: true, harnais: true, banquette: false, ecran: "aucun", autoradio: false, auxiliaires: 0, meplat: false, rayonVolant: 0.178, aerateurs: "ronds", levier: "manuel", decor: "noir", hautDecor: 0.018, planche: 0x3a3b41, bas: 0x303136, portes: 0x26272b, sellerie: 0xb3151d, bourrelets: 0xb3151d, piqure: null, lueur: AMBRE },
  belcanto: { combine: "trois", ecran: "aucun", autoradio: true, auxiliaires: 3, meplat: false, rayonVolant: 0.185, aerateurs: "rect", levier: "manuel", decor: "noir", hautDecor: 0.018, bas: 0xa9703a, portes: 0xa9703a, sellerie: 0xb57a40, bourrelets: 0xb57a40, piqure: 0x8a5528, lueur: AMBRE },
  selkie_r: { combine: "deux", ecran: "integre", centre: "haut", volant: "trois", meplat: true, branches: true, palettes: true, aerateurs: "rect", decor: "alu", teinteDecor: 0x8a9099, hautDecor: 0.036, oriente: true, planche: 0x17181b, bas: 0x1c1e22, portes: 0x1c1e22, sellerie: 0x1f2125, bourrelets: 0x15171a, piqure: 0xc4511a, levier: "selecteur", banquette: false, lueur: BLANC_NUIT, ambiance: 0xff7a33 },
  ravenscar: { combine: "deux", ecran: "integre", centre: "haut", volant: "trois", meplat: false, branches: true, palettes: true, aerateurs: "rect", decor: "alu", teinteDecor: 0x6f757d, hautDecor: 0.040, planche: 0x3a2f27, bas: 0xb89468, portes: 0xb08c62, sellerie: 0xbf9b70, bourrelets: 0xa98559, tapis: 0x6d5538, piqure: 0x5a4632, levier: "selecteur", lueur: BLANC_NUIT, ambiance: 0x8fd0ff },
  selkie42: { combine: "deux", ecran: "aucun", autoradio: false, auxiliaires: 3, volant: "bois", meplat: false, branches: true, rayonVolant: 0.2, aerateurs: "ronds", levier: "manuel", decor: "noir", hautDecor: 0.05, planche: 0x17181b, bas: 0x202226, portes: 0x8c6a46, sellerie: 0xa27a50, bourrelets: 0xa27a50, tapis: 0x4b3826, banquette: false, tetesAr: false, piqure: null, lueur: VERT_NUIT },
  cantata: { combine: "trois", ecran: "aucun", autoradio: false, auxiliaires: 3, volant: "bois", meplat: false, rayonVolant: 0.19, aerateurs: "ronds", levier: "manuel", decor: "noir", hautDecor: 0.016, planche: 0x1a1b1f, bas: 0x26282e, portes: 0x2a2c32, sellerie: 0x233352, bourrelets: 0x233352, tapis: 0x3b3e45, banquette: false, tetesAr: false, piqure: null, lueur: AMBRE },
  absolue: { combine: "trois", meplat: true, ecran: "aucun", autoradio: false, decor: "alu", hautDecor: 0.03, aerateurs: "fente", bas: 0x1f3c70, portes: 0x1f3c70, sellerie: 0x1f3c70, bourrelets: 0x1f3c70, piqure: 0xd9dadc, lueur: BLANC_NUIT },
  nevada: { ecran: "vertical", volant: "aplati", aerateurs: "fente", decor: "alu", hautDecor: 0.024, bas: 0x1d4a50, sellerie: 0x1d4a50, bourrelets: NOIR, piqure: 0x35c4cc },
  eclair_r2: { ...NU, ecran: "vertical", volant: "demi", decor: "carbone", teinteDecor: undefined, bas: BLANC, portes: BLANC, sellerie: BLANC, bourrelets: NOIR },
  // Berlines et taxis
  berline_l6: { combine: "dalle", ecran: "tablette", largeEcran: 1.3, centre: "bas", branches: true, aerateurs: "rect", bas: 0x846f56, portes: 0x846f56, sellerie: 0x9a8264, bourrelets: 0x9a8264, lueur: AMBRE, decor: "alu", hautDecor: 0.026 },
  ambassade: { combine: "dalle", ecran: "continu", aerateurs: "ronds", teinteDecor: 0x3a2519, hautDecor: 0.05, bas: SABLE, portes: 0xb3a288, sellerie: SABLE, bourrelets: SABLE, levier: "rien", centre: "bas", branches: true, lueur: 0x8f7bff },
  taxi_diesel: { combine: "bloc", ecran: "tablette", aerateurs: "ronds", decor: "noir", hautDecor: 0.034, sellerie: 0x17181b, bourrelets: 0x17181b, portes: ANTHRACITE, levier: "selecteur" },
  taxi_elec: { ...NU, decor: "alu", teinteDecor: 0x4b4f56, bas: ANTHRACITE, portes: ANTHRACITE, sellerie: 0x17181b, bourrelets: 0x17181b },
  quadri: { combine: "tunnels", decor: "carbone", hautDecor: 0.045, meplat: true, sellerie: 0x17181b, bourrelets: ROUGE, portes: ANTHRACITE, piqure: 0xb5121b, repere: null, lueur: ROUGE_NUIT },
  // Électriques
  electrique: { ...NU, bas: BLANC, portes: BLANC, sellerie: BLANC, bourrelets: BLANC },
  eclair_sr: { ...NU, bas: ANTHRACITE, portes: ANTHRACITE, sellerie: 0x17181b, bourrelets: 0x17181b },
  arc_perf: { ...NU, decor: "carbone", teinteDecor: undefined, bas: ANTHRACITE, portes: ANTHRACITE, sellerie: 0x17181b, bourrelets: 0x17181b, piqure: 0xb5121b, ambiance: 0xd8232c },
  eclair_y: { ...NU, teinteDecor: 0x5b4634, portes: GRIS, sellerie: GRIS, bourrelets: GRIS },
  plaid: { ...NU, combine: "dalle", volant: "demi", decor: "carbone", teinteDecor: undefined, hautDecor: 0.034, portes: ANTHRACITE, sellerie: 0x17181b, bourrelets: 0x17181b },
  foudre_x: { ...NU, combine: "dalle", volant: "aplati", teinteDecor: 0x4b2f1f, hautDecor: 0.034, bas: SABLE, portes: SABLE, sellerie: SABLE, bourrelets: SABLE },
  monolithe: { ...EPURE, volant: "aplati", decor: "noir", teinteDecor: 0x6f7277, hautDecor: 0.05, planche: 0x3a3c40, bas: GRIS, portes: GRIS, sellerie: GRIS, bourrelets: NOIR },
  // Hybrides : petit combiné numérique, grande tablette, sélecteur
  shizuku: { combine: "dalle", ecran: "tablette", volant: "aplati", aerateurs: "fente", decor: "noir", hautDecor: 0.024, levier: "selecteur", sellerie: 0x232428, bourrelets: GRIS, piqure: 0x35c4cc, lueur: BLANC_NUIT },
  shizuku_r: { combine: "dalle", ecran: "tablette", volant: "aplati", aerateurs: "fente", decor: "noir", hautDecor: 0.024, levier: "selecteur", sellerie: 0x232428, bourrelets: GRIS, piqure: 0x35c4cc, lueur: BLANC_NUIT },
  shizuku2: { combine: "bandeau", ecran: "integre", volant: "trois", aerateurs: "rect", decor: "noir", teinteDecor: 0x6f7378, hautDecor: 0.02, levier: "planche", planche: 0x55585c, bas: 0x8c8b84, portes: 0x8c8b84, sellerie: 0x8c8b84, bourrelets: 0x7b7a74, lueur: VERT_NUIT },
  shizuku3: { combine: "bandeau", ecran: "integre", volant: "trois", aerateurs: "rect", decor: "noir", teinteDecor: 0x5b5f65, hautDecor: 0.024, levier: "pont", planche: 0x26282c, bas: 0x3d4046, portes: 0x3d4046, sellerie: 0x4a4d53, bourrelets: 0x3d4046, lueur: 0x6fd3ff },
  yamaneko: { combine: "deux", ecran: "tablette", aerateurs: "rect", decor: "noir", hautDecor: 0.034, levier: "selecteur", sellerie: ANTHRACITE, bourrelets: NOIR, piqure: 0x35c4cc, lueur: BLEU_NUIT },
  kotori: { combine: "deux", ecran: "tablette", aerateurs: "ronds", decor: "noir", hautDecor: 0.028, levier: "selecteur", sellerie: 0x232428, bourrelets: GRIS, piqure: 0x35c4cc, lueur: BLEU_NUIT },
  minato: { combine: "dalle", ecran: "tablette", aerateurs: "fente", decor: "noir", hautDecor: 0.024, levier: "selecteur", sellerie: 0x232428, bourrelets: NOIR, lueur: BLANC_NUIT },
  hayama: { combine: "dalle", ecran: "tablette", aerateurs: "rect", decor: "alu", teinteDecor: 0x4b4f56, hautDecor: 0.03, levier: "selecteur", sellerie: ANTHRACITE, bourrelets: NOIR, piqure: 0x35c4cc, lueur: BLANC_NUIT },
  kazoku: { combine: "deux", ecran: "integre", aerateurs: "rect", decor: "noir", hautDecor: 0.034, levier: "selecteur", sellerie: 0x4a4c51, bourrelets: GRIS, lueur: BLEU_NUIT },
  // Familiales, SUV, utilitaires
  avant_rs: { combine: "dalle", ecran: "integre", largeEcran: 1.2, centre: "ecran", branches: true, aerateurs: "fente", decor: "noir", hautDecor: 0.06, meplat: true, sellerie: 0x17181b, bourrelets: 0x17181b, piqure: 0xb5121b, levier: "selecteur" },
  fjord: { combine: "bloc", ecran: "aucun", volant: "trois", rayonVolant: 0.19, decor: "bois", teinteDecor: 0xa8713c, hautDecor: 0.018, planche: 0x1d1e21, bas: 0x222327, portes: 0x222327, sellerie: 0x1b1b1d, bourrelets: 0x1b1b1d, lueur: VERT_NUIT },
  abisko: { combine: "bloc", ecran: "aucun", autoradio: true, volant: "trois", rayonVolant: 0.182, aerateurs: "rect", levier: "manuel", decor: "bois", teinteDecor: 0x3b2a1e, hautDecor: 0.026, planche: 0x1e2024, bas: 0x25272c, portes: 0x282a30, sellerie: 0x32343a, bourrelets: 0x1b1c20, oriente: true, lueur: VERT_NUIT },
  solvik: { combine: "deux", ecran: "aucun", autoradio: true, auxiliaires: 3, volant: "trois", moyeu: "bol", branches: true, rayonVolant: 0.192, aerateurs: "ronds", levier: "manuel", decor: "alu", teinteDecor: 0xbec4cc, hautDecor: 0.045, planche: 0x1b1c1f, bas: 0x26282e, portes: 0x8f5b34, sellerie: 0x9c6236, bourrelets: 0x8f5b34, tetesAr: false, lueur: VERT_NUIT },
  nordmark: { combine: "dalle", ecran: "vertical", aerateurs: "rect", levier: "selecteur", decor: "bois", teinteDecor: 0xb89e7c, hautDecor: 0.036, planche: 0x202226, bas: 0xd6cfc2, portes: 0xcbc3b4, sellerie: 0xd4cdc0, bourrelets: 0xcbc3b4, branches: true, lueur: BLANC_NUIT },
  massif: { combine: "deux", ecran: "integre", aerateurs: "rect", decor: "alu", teinteDecor: 0x7d8188, hautDecor: 0.024, sellerie: BEIGE, bourrelets: BEIGE, lueur: BLANC_NUIT },
  urus: { combine: "dalle", ecran: "vertical", meplat: true, aerateurs: "rect", decor: "carbone", hautDecor: 0.045, sellerie: 0x17181b, bourrelets: 0xb8901c, piqure: 0xe6b422 },
  mulet: { combine: "bloc", ecran: "tablette", decor: "noir", aerateurs: "ronds", hautDecor: 0.034, planche: 0x1d1e21, bas: 0x232428, portes: 0x232428, sellerie: 0x3a3b3f, bourrelets: 0x2a2b2f, lueur: AMBRE, levier: "manuel" },
  "4x4": { combine: "deux", ecran: "integre", aerateurs: "ronds", decor: "alu", teinteDecor: 0x6f747b, hautDecor: 0.024, sellerie: 0x26272a, bourrelets: 0x1d1e21, lueur: VERT_NUIT },
  baroudeur: { facade: "franchisseur", combine: "deux", ecran: "integre", aerateurs: "rect", decor: "alu", teinteDecor: 0x55595f, hautDecor: 0.05, moyeu: "rond", branches: true, palettes: true, sellerie: 0x26282d, bourrelets: 0x3c4048, piqure: 0x4f7fd0, lisere: 0x4f7fd0, repere: 0xb5121b, levier: "selecteur" },
  colosse: { combine: "dalle", piqure: 0xf26419, bourrelets: 0xb04a14, repere: 0xf26419 },
  tribu: { combine: "deux", ecran: "integre", aerateurs: "rect", decor: "alu", teinteDecor: 0x6b6470, hautDecor: 0.04, planche: NOIR, bas: ANTHRACITE, portes: ANTHRACITE, sellerie: 0x6a5f57, bourrelets: 0x1f2023, lueur: BLANC_NUIT },
  facteur: { combine: "deux", ecran: "aucun", aerateurs: "ronds", decor: "alu", teinteDecor: 0xa9adb2, hautDecor: 0.034, planche: 0x3b3d42, bas: 0x6c6d70, portes: 0x5b5c60, sellerie: 0x77756f, bourrelets: 0x5f5e5a, lueur: AMBRE },
  emissaire: { combine: "deux", ecran: "tablette", aerateurs: "rect", decor: "noir", hautDecor: 0.045, planche: 0x2b2e33, bas: 0x3d4046, portes: 0x3d4046, sellerie: 0x2f343b, bourrelets: 0x262a2f, lueur: BLANC_NUIT },
  emissaire_elec: { combine: "dalle", ecran: "tablette", aerateurs: "rect", decor: "noir", hautDecor: 0.045, planche: 0x2b2e33, bas: 0x3d4046, portes: 0x3d4046, sellerie: 0x2f343b, bourrelets: 0x262a2f, levier: "rien", lueur: BLANC_NUIT },
  musette: { combine: "deux", ecran: "aucun", aerateurs: "rect", decor: "noir", hautDecor: 0.03, planche: 0x3a3a3c, bas: 0x5f5d58, portes: 0x6d6a63, sellerie: 0x7a6a55, bourrelets: 0x6a5c4a, rayonVolant: 0.19, volant: "deux", lueur: AMBRE },
  atelier: { combine: "deux", ecran: "aucun", aerateurs: "rect", decor: "noir", hautDecor: 0.05, planche: 0x2f3237, bas: 0x43464b, portes: 0x43464b, sellerie: 0x33383f, bourrelets: 0x2a2d32, lueur: AMBRE },
};

export function interieurDe(m: { id: string; carrosserie: string }, o: { electrique: boolean; meplat: boolean }, couleurCaisse: number): Interieur {
  const f: Part = { ...BASE, ...(FAMILLES[m.carrosserie] ?? {}), ...(o.meplat ? { meplat: true } : {}), ...(o.electrique ? { levier: "rien" as const } : {}), ...(MODELES[m.id] ?? {}) };
  const decor = f.decor ?? "alu", i = { ...f, teinteDecor: decor === "caisse" ? couleurCaisse : f.teinteDecor ?? TEINTES[decor] } as Interieur;
  // Les cadrans affichés à l'écran ont besoin d'un grand écran.
  if (i.combine === "ecran" && i.ecran !== "vertical") i.ecran = "horizontal";
  if (i.ecran === "continu" && i.combine !== "dalle") i.combine = "dalle";
  return i;
}
