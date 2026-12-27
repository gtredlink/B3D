/**
 * Fiche d'intérieur de chaque voiture : quelques choix visibles du siège (combiné, écran, volant, aérateurs, matières),
 * tirés de la famille du modèle puis surchargés là où il a une signature forte. Le dessin est fait par autoHabitacle.ts.
 */

/**
 * - `deux` : deux cadrans sous une casquette ronde ; `tunnels` : deux puits séparés ; `bloc` : casquette rectangulaire des années 80 ;
 * - `trois` : grand compte-tours central entre deux cadrans ; `cinq` : le même, encadré de quatre cadrans qui se chevauchent ;
 * - `dalle` : écran numérique plat ; `central` : tachymètre au milieu de la planche, compte-tours sur la colonne ;
 * - `ecran` : rien derrière le volant, les cadrans s'affichent dans l'écran central (qui doit être `horizontal` ou `vertical`).
 */
export type Combine = "deux" | "tunnels" | "bloc" | "trois" | "cinq" | "dalle" | "central" | "ecran";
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
  volant: Volant; meplat: boolean; rayonVolant: number;
  /** Repère de couleur en haut de la jante (voitures de course). */
  repere: number | null;
  aerateurs: "ronds" | "rect" | "fente";
  levier: "manuel" | "selecteur" | "rien";
  decor: Decor; teinteDecor: number; hautDecor: number;
  /** Dessus et bas de planche, contre-portes, sièges, bourrelets des sièges. */
  planche: number; bas: number; portes: number; sellerie: number; bourrelets: number;
  /** Surpiqûres (planche et sièges). */
  piqure: number | null;
  /** Fond des cadrans, couronne colorée du compte-tours, éclairage de nuit. */
  fond: number; couronne: number | null; lueur: number;
  /** Abaissement de la planche par rapport au combiné, en mètres. */
  abaisse: number;
}

const NOIR = 0x1c1d21, ANTHRACITE = 0x2a2c31, GRIS = 0x4a4d53, GRIS_CLAIR = 0x8b8d8f, BEIGE = 0x9c8462, SABLE = 0xb7a88c, FAUVE = 0x8a4b22, COGNAC = 0x6e3a1c, BLANC = 0xd8d8d4, ROUGE = 0x8e1420, BRUN = 0x4a3426;
const BLEU_NUIT = 0x3f7dff, AMBRE = 0xff8a2c, ROUGE_NUIT = 0xff3a30, VERT_NUIT = 0x4fd08a, BLANC_NUIT = 0xcfe0ff;
const TEINTES: Record<Decor, number> = { alu: 0xb9bdc4, bois: 0x6d4526, carbone: 0x3a3e46, caisse: 0, noir: 0x0b0c0f };

type Part = Partial<Interieur>;

const BASE: Omit<Interieur, "teinteDecor"> = {
  combine: "deux", ecran: "integre", autoradio: true, auxiliaires: 0, volant: "trois", meplat: false, rayonVolant: 0.178, repere: null,
  aerateurs: "rect", levier: "manuel", decor: "alu", hautDecor: 0.018,
  planche: NOIR, bas: ANTHRACITE, portes: ANTHRACITE, sellerie: ANTHRACITE, bourrelets: ANTHRACITE, piqure: null,
  fond: 0x0b0c0f, couronne: null, lueur: BLEU_NUIT, abaisse: 0,
};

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

const MODELES: Record<string, Part> = {
  // Citadines
  puce: { ecran: "aucun", decor: "caisse", hautDecor: 0.055, planche: 0x3a3630, bas: SABLE, portes: SABLE, sellerie: SABLE, bourrelets: BEIGE, volant: "deux", lueur: AMBRE },
  luciole: { combine: "dalle", decor: "carbone", hautDecor: 0.034, rayonVolant: 0.165, volant: "aplati", piqure: 0xc6d63a, lueur: BLANC_NUIT },
  libellule: { combine: "dalle", ecran: "continu", volant: "deux", aerateurs: "fente", decor: "bois", teinteDecor: 0x9a7448, hautDecor: 0.05, bas: GRIS_CLAIR, portes: GRIS_CLAIR, sellerie: GRIS_CLAIR, bourrelets: GRIS_CLAIR, levier: "rien" },
  colibri: { combine: "deux", auxiliaires: 1, ecran: "integre", decor: "caisse", hautDecor: 0.09, aerateurs: "ronds", meplat: true, sellerie: ROUGE, bourrelets: NOIR, piqure: 0xb5121b, lueur: BLANC_NUIT },
  s16: { ecran: "aucun", aerateurs: "ronds", decor: "alu", hautDecor: 0.03, fond: 0xdcdcd6, sellerie: ANTHRACITE, bourrelets: ROUGE, lueur: AMBRE },
  swift: { combine: "tunnels", ecran: "integre", meplat: true, aerateurs: "ronds", decor: "noir", hautDecor: 0.03, piqure: 0xb5121b, couronne: 0xa31621, sellerie: ANTHRACITE, bourrelets: NOIR, lueur: ROUGE_NUIT },
  // Compactes
  mistral: { bas: GRIS, portes: GRIS, sellerie: GRIS, hautDecor: 0.024 },
  gti7: { meplat: true, decor: "noir", hautDecor: 0.034, piqure: 0xb5121b, sellerie: GRIS, bourrelets: NOIR, levier: "selecteur" },
  gti: { combine: "dalle", ecran: "continu", meplat: true, aerateurs: "fente", decor: "carbone", hautDecor: 0.034, piqure: 0x2f7fe0, bourrelets: NOIR, levier: "rien" },
  zephyr_r: { ecran: "tablette", aerateurs: "fente", decor: "alu", hautDecor: 0.024, piqure: 0xb5121b, sellerie: ROUGE, bourrelets: ROUGE, couronne: 0xb5121b, lueur: ROUGE_NUIT },
  altair: { combine: "dalle", ecran: "integre", volant: "aplati", decor: "carbone", hautDecor: 0.034, piqure: 0x7fb23a, bourrelets: NOIR, levier: "selecteur" },
  // Anciennes
  chamois: { combine: "central", decor: "bois", hautDecor: 0.045, planche: 0x17181b, bas: 0x2b2522, sellerie: 0x5a1a1c, bourrelets: 0x5a1a1c, portes: 0x5a1a1c },
  berlinette: { decor: "noir", hautDecor: 0.06, volant: "bois", rayonVolant: 0.175, sellerie: 0x17181b, bourrelets: 0x17181b, portes: 0x17181b, bas: 0x202125 },
  bronco68: { combine: "tunnels", ecran: "aucun", volant: "bois", aerateurs: "ronds", decor: "alu", hautDecor: 0.05, sellerie: 0x17181b, bourrelets: 0x17181b, lueur: VERT_NUIT },
  hachi: { combine: "bloc", ecran: "aucun", auxiliaires: 3, decor: "noir", hautDecor: 0.024, planche: 0x232327, bas: 0x3a2c28, portes: 0x5a2a28, sellerie: 0x5a2a28, bourrelets: 0x232327, piqure: null, lueur: AMBRE },
  groupeb: { combine: "bloc", ecran: "aucun", auxiliaires: 3, decor: "alu", hautDecor: 0.06, planche: 0x232327, sellerie: BRUN, bourrelets: NOIR, piqure: null, lueur: ROUGE_NUIT },
  kitsune_240: { combine: "tunnels", auxiliaires: 3, ecran: "aucun", volant: "bois", rayonVolant: 0.185, aerateurs: "rect", decor: "noir", hautDecor: 0.024, piqure: null, sellerie: 0x17181b, bourrelets: 0x17181b, lueur: VERT_NUIT },
  // Cabriolets
  mx: { ecran: "aucun", decor: "noir", hautDecor: 0.024, sellerie: 0x232327, bourrelets: 0x232327, lueur: VERT_NUIT },
  brise: { combine: "trois", ecran: "tablette", decor: "caisse", hautDecor: 0.024, sellerie: FAUVE, bourrelets: FAUVE, piqure: 0xb5121b, lueur: BLANC_NUIT },
  riviera: { combine: "dalle", ecran: "vertical", decor: "alu", hautDecor: 0.034, meplat: true, bas: SABLE, portes: SABLE, sellerie: SABLE, bourrelets: SABLE, levier: "rien", piqure: 0xd9dadc },
  criquet: { combine: "deux", ecran: "aucun", decor: "carbone", hautDecor: 0.06, rayonVolant: 0.14, repere: 0xf26419, sellerie: 0x17181b, bourrelets: 0x17181b, piqure: 0xf26419, lueur: ROUGE_NUIT },
  eclair_roadster: { combine: "deux", ecran: "aucun", decor: "carbone", hautDecor: 0.045, rayonVolant: 0.165, levier: "selecteur", sellerie: 0x17181b, bourrelets: ROUGE },
  // Coupés et GT
  coupe: { decor: "alu", hautDecor: 0.024, piqure: 0xf0a830, combine: "trois", lueur: BLANC_NUIT },
  onyx: { combine: "trois", aerateurs: "ronds", hautDecor: 0.024, bourrelets: ROUGE, lueur: ROUGE_NUIT },
  kitsune: { combine: "dalle", auxiliaires: 3, piqure: 0xe6b422, meplat: true, lueur: BLANC_NUIT },
  kitsune_370: { combine: "trois", auxiliaires: 3, aerateurs: "ronds", sellerie: FAUVE, bourrelets: FAUVE, portes: FAUVE, piqure: 0xd9641e, lueur: AMBRE },
  m4: { combine: "dalle", ecran: "continu", decor: "carbone", hautDecor: 0.045, repere: 0xb5121b, piqure: 0x2f7fe0, bourrelets: 0x31557e, levier: "selecteur" },
  godai: { combine: "trois", meplat: true, aerateurs: "ronds", decor: "alu", levier: "selecteur", hautDecor: 0.024, bourrelets: GRIS },
  gransport: { combine: "trois", ecran: "aucun", autoradio: false, couronne: 0xe6b422, meplat: true, aerateurs: "ronds", decor: "carbone", hautDecor: 0.045, bas: FAUVE, portes: FAUVE, sellerie: FAUVE, bourrelets: FAUVE, piqure: 0xe6d9b8, levier: "rien", lueur: BLANC_NUIT },
  sterling: { combine: "dalle", meplat: true, decor: "bois", teinteDecor: 0x3f2a1c, hautDecor: 0.045, bas: COGNAC, portes: COGNAC, sellerie: COGNAC, bourrelets: COGNAC, piqure: 0xe6d9b8, levier: "rien" },
  // Américaines
  muscle_v8: { sellerie: ANTHRACITE, bourrelets: ANTHRACITE, piqure: 0xd9dadc },
  vipere: { aerateurs: "rect", decor: "carbone", hautDecor: 0.04, meplat: true, sellerie: ROUGE, bourrelets: ROUGE, portes: 0x4a1218, lueur: ROUGE_NUIT, couronne: 0xdcdcd6, levier: "selecteur" },
  stingray: { combine: "dalle", volant: "aplati", aerateurs: "fente", decor: "carbone", hautDecor: 0.034, sellerie: 0x17181b, bourrelets: 0xb8901c, piqure: 0xe6b422, levier: "rien" },
  // Moteur arrière et supersportives
  gt3rs: { ecran: "integre", decor: "carbone", repere: 0xe6b422, piqure: 0xb5121b, bourrelets: ROUGE, levier: "selecteur" },
  endurance: { ecran: "integre", decor: "alu", hautDecor: 0.024, meplat: false, bas: COGNAC, portes: COGNAC, sellerie: COGNAC, bourrelets: COGNAC, piqure: 0xd9dadc, levier: "selecteur" },
  heritage: { ecran: "aucun", volant: "trois", rayonVolant: 0.182, aerateurs: "rect", decor: "alu", hautDecor: 0.018, bas: FAUVE, portes: FAUVE, sellerie: FAUVE, bourrelets: FAUVE, piqure: 0xe6d9b8, couronne: null, lueur: VERT_NUIT },
  supercar: { ecran: "vertical", piqure: 0xf26419, bourrelets: 0xb04a14 },
  tempete: { ecran: "integre", volant: "aplati", piqure: 0x7fb23a, repere: 0x7fb23a, bourrelets: 0x4d6f24 },
  corsaire: { combine: "trois", ecran: "aucun", autoradio: false, couronne: 0xe6b422, aerateurs: "ronds", sellerie: ROUGE, bourrelets: NOIR, piqure: 0xb5121b },
  absolue: { combine: "trois", ecran: "aucun", autoradio: false, decor: "alu", hautDecor: 0.03, aerateurs: "fente", bas: 0x1f3c70, portes: 0x1f3c70, sellerie: 0x1f3c70, bourrelets: 0x1f3c70, piqure: 0xd9dadc, lueur: BLANC_NUIT },
  nevada: { ecran: "vertical", aerateurs: "fente", decor: "alu", hautDecor: 0.024, bas: 0x1d4a50, sellerie: 0x1d4a50, bourrelets: NOIR, piqure: 0x35c4cc },
  eclair_r2: { ...EPURE, ecran: "vertical", volant: "demi", decor: "carbone", teinteDecor: undefined, bas: BLANC, portes: BLANC, sellerie: BLANC, bourrelets: NOIR },
  // Berlines et taxis
  berline_l6: { ecran: "tablette", aerateurs: "rect", sellerie: BRUN, bourrelets: BRUN, lueur: AMBRE, levier: "manuel", decor: "alu", hautDecor: 0.03, portes: ANTHRACITE },
  ambassade: { combine: "dalle", ecran: "continu", aerateurs: "ronds", teinteDecor: 0x4b2f1f, hautDecor: 0.05, sellerie: SABLE, bourrelets: SABLE, portes: 0x5c4c3a, levier: "rien" },
  taxi_diesel: { combine: "bloc", ecran: "tablette", aerateurs: "ronds", decor: "noir", hautDecor: 0.034, sellerie: 0x17181b, bourrelets: 0x17181b, portes: ANTHRACITE, levier: "selecteur" },
  taxi_elec: { combine: "dalle", ecran: "continu", aerateurs: "fente", decor: "alu", hautDecor: 0.024, sellerie: 0x17181b, bourrelets: 0x17181b, portes: ANTHRACITE, levier: "rien", abaisse: 0.015 },
  quadri: { combine: "tunnels", decor: "carbone", hautDecor: 0.045, meplat: true, sellerie: 0x17181b, bourrelets: ROUGE, portes: ANTHRACITE, piqure: 0xb5121b, repere: null, lueur: ROUGE_NUIT },
  // Électriques
  electrique: { ...EPURE, bas: BLANC, portes: BLANC, sellerie: BLANC, bourrelets: BLANC },
  eclair_sr: { ...EPURE, bas: ANTHRACITE, portes: ANTHRACITE, sellerie: 0x17181b, bourrelets: 0x17181b },
  eclair_y: { ...EPURE, teinteDecor: 0x5b4634, portes: GRIS, sellerie: GRIS, bourrelets: GRIS },
  plaid: { ...EPURE, combine: "dalle", volant: "demi", decor: "carbone", teinteDecor: undefined, hautDecor: 0.034, portes: ANTHRACITE, sellerie: 0x17181b, bourrelets: 0x17181b },
  foudre_x: { ...EPURE, combine: "dalle", volant: "aplati", teinteDecor: 0x4b2f1f, hautDecor: 0.034, bas: SABLE, portes: SABLE, sellerie: SABLE, bourrelets: SABLE },
  monolithe: { ...EPURE, volant: "aplati", decor: "noir", teinteDecor: 0x6f7277, hautDecor: 0.05, planche: 0x3a3c40, bas: GRIS, portes: GRIS, sellerie: GRIS, bourrelets: NOIR },
  // Familiales, SUV, utilitaires
  avant_rs: { combine: "dalle", ecran: "integre", aerateurs: "fente", decor: "carbone", hautDecor: 0.045, meplat: true, sellerie: 0x17181b, bourrelets: 0x17181b, piqure: 0xb5121b, levier: "selecteur" },
  fjord: { combine: "bloc", ecran: "aucun", volant: "deux", rayonVolant: 0.19, decor: "noir", hautDecor: 0.024, planche: 0x2c2a27, bas: BRUN, portes: BRUN, sellerie: 0x7a5a3c, bourrelets: 0x7a5a3c, lueur: VERT_NUIT },
  massif: { decor: "bois", teinteDecor: 0x5b4634, sellerie: BEIGE, bourrelets: BEIGE },
  urus: { combine: "dalle", ecran: "integre", meplat: true, decor: "carbone", hautDecor: 0.045, sellerie: 0x17181b, bourrelets: 0xb8901c, piqure: 0xe6b422 },
  mulet: { combine: "bloc", ecran: "integre", decor: "noir", aerateurs: "ronds", hautDecor: 0.034, levier: "manuel" },
  "4x4": { decor: "caisse", sellerie: BRUN, bourrelets: BRUN },
  baroudeur: { ecran: "vertical", decor: "noir" },
  colosse: { combine: "dalle", piqure: 0xf26419, bourrelets: 0xb04a14, repere: 0xf26419 },
};

export function interieurDe(m: { id: string; carrosserie: string }, o: { electrique: boolean; meplat: boolean }, couleurCaisse: number): Interieur {
  const f: Part = { ...BASE, ...(FAMILLES[m.carrosserie] ?? {}), ...(o.meplat ? { meplat: true } : {}), ...(o.electrique ? { levier: "rien" as const } : {}), ...(MODELES[m.id] ?? {}) };
  const decor = f.decor ?? "alu", i = { ...f, teinteDecor: decor === "caisse" ? couleurCaisse : f.teinteDecor ?? TEINTES[decor] } as Interieur;
  // Les cadrans affichés à l'écran ont besoin d'un grand écran.
  if (i.combine === "ecran" && i.ecran !== "vertical") i.ecran = "horizontal";
  if (i.ecran === "continu" && i.combine !== "dalle") i.combine = "dalle";
  return i;
}
