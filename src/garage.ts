// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Gestion des garages : pièces performance, personnalisation visuelle,
 * application immuable sur FicheMoto / FicheVoiture, crédits et persistance.
 */
import { lireAbonnements } from "./abonnements.ts";
import { type Lettre, lireCourrier } from "./courrier.ts";
import { type Carriere, carriereNeuve, lireCarriere, placesDe } from "./carriere.ts";
import { lirePermis, type Permis, permisNeuf } from "./permis.ts";
import { anneeCourante } from "./courbeCote.ts";
import { peutConvertir, PRIX_ETHANOL } from "./carburants.ts";
import { type Annonce, avancerAnnonce, lireAnnonce, publier } from "./revente.ts";
import { choixUsine, type ChoixUsine } from "./teintesUsine.ts";
import { lirePerte, type Perte } from "./epave.ts";
import { type IdEnseigne, remiser } from "./enseignes.ts";
import { LIGNES, LIGNES_POUR, monterLigne, type Echappement, type IdLigne } from "./echappements.ts";
import { carnetNeuf, lireCarnet, LISTE_ELECS, type Carnet, type Elec, type Organe } from "./usure.ts";
import { DIFFICULTES, type Assurance } from "./valeur.ts";
import { lirePolice, type Police } from "./assurance.ts";
import type { StockageSimple } from "./carte/memoire.ts";
import type { Obstacle } from "./chocs.ts";
import type { EtatDegats } from "./degats.ts";
import { MOTOS, type FicheMoto } from "./motos.ts";
import { VOITURES, type FicheVoiture } from "./voitures.ts";
import { SERVICES, servicesDe, type Service } from "./livrees.ts";
import { MODELES_AUTONOMES } from "./physique/conduiteAuto.ts";

export interface Garage {
  id: string;
  nom: string;
  /** Enseigne affichée, enseigne propre (hors bac à sable) et lieu : voir `habillerGarages`. */
  enseigne?: IdEnseigne;
  propre?: IdEnseigne;
  lieu?: string;
  /** Garage BD resté à l'enseigne d'avant (voir `marquerAnciennes`). */
  epoque?: "ancienne";
  x: number;
  z: number;
  /** Cap (rad) de la baie : avant = (sin cap, -cos cap), droite = (cos cap, sin cap). */
  cap: number;
  specialite?: string;
}

export const RAYON_GARAGE = 6.5;

export function garageProche(
  x: number,
  z: number,
  garages: readonly Garage[],
): { garage: Garage; dist: number; angle: number } | null {
  if (!garages.length) return null;
  let best = garages[0];
  let bestD = Infinity;
  for (const g of garages) {
    const d = Math.hypot(g.x - x, g.z - z);
    if (d < bestD) { bestD = d; best = g; }
  }
  return { garage: best, dist: bestD, angle: Math.atan2(best.x - x, -(best.z - z)) };
}

/**
 * Obstacles solides du garage : atelier fermé à droite de la baie (la = +4.2),
 * deux piliers d'auvent à gauche (la = -3.4) laissant une baie libre de ~5 m centrée sur (g.x, g.z).
 */
export function obstaclesGarage(g: Garage): Obstacle[] {
  const sin = Math.sin(g.cap), cos = Math.cos(g.cap);
  const vers = (lo: number, la: number) => ({ x: g.x + sin * lo + cos * la, z: g.z - cos * lo + sin * la });
  // Atelier, établi, pile de pneus et colonnes de pont adossés à sa façade
  const bloc = vers(0, 4.75);
  const pAv = vers(4.8, -3.4);
  const pAr = vers(-4.8, -3.4);
  return [
    { forme: "boite", x: bloc.x, z: bloc.z, cap: g.cap, dl: 2.35, dL: 5.6, nom: "l'atelier du garage" },
    { forme: "boite", x: pAv.x, z: pAv.z, cap: g.cap, dl: 0.3, dL: 0.3, nom: "le pilier du garage" },
    { forme: "boite", x: pAr.x, z: pAr.z, cap: g.cap, dl: 0.3, dL: 0.3, nom: "le pilier du garage" },
  ];
}

import { chausser, gammesDe, lireJeux, lireMonte, memeMonte, MONTAGE, prixTrain, RATELIER, typesPour, type JeuPneus, type Monte } from "./pneumatiques.ts";
import { pneusAChanger } from "./crevaison.ts";
export type CategoriePiece = "moteur" | "turbo" | "transmission" | "poids" | "pneus" | "freins" | "chassis" | "emport";
export type GenreVehicule = "moto" | "voiture";

export const NOMS_NIVEAUX = ["Origine", "Sport", "Compétition", "Course"] as const;
/** Nom d'un niveau de pièce : la bagagerie se choisit aux kilos qu'elle ajoute, pas à un niveau de course. */
export const nomNiveau = (genre: GenreVehicule, id: string, categorie: CategoriePiece, n: number, emport: (genre: GenreVehicule, id: string, n: number) => { poidsMaxKg: number }) => categorie === "emport" && n > 0 ? `+${emport(genre, id, n).poidsMaxKg - emport(genre, id, 0).poidsMaxKg} kg` : NOMS_NIVEAUX[n];

export interface SpecCategorie {
  id: CategoriePiece;
  nom: string;
  description: string;
  prix: readonly [number, number, number, number];
}

export const CATEGORIES_PIECES: readonly SpecCategorie[] = [
  { id: "moteur", nom: "Moteur / Carto", description: "Couple, puissance & rupteur", prix: [0, 1200, 3200, 7500] },
  { id: "turbo", nom: "Turbo / Admission", description: "Suralimentation & réponse", prix: [0, 1500, 3800, 8500] },
  { id: "transmission", nom: "Transmission", description: "Rapports adaptés au moteur, embrayage & passages", prix: [0, 800, 2100, 4600] },
  { id: "poids", nom: "Allègement", description: "Carbone, titane & inerties", prix: [0, 900, 2400, 5500] },
  { id: "pneus", nom: "Pneus", description: "Grip latéral & motricité", prix: [0, 750, 1900, 4200] },
  { id: "freins", nom: "Freins", description: "Étriers & disques céramique", prix: [0, 700, 1800, 4000] },
  { id: "chassis", nom: "Châssis & Aéro", description: "Suspensions, appui & angle", prix: [0, 850, 2200, 4800] },
  { id: "emport", nom: "Emport / Bagagerie", description: "Sacoches, coffre+, galerie (taille & poids)", prix: [0, 550, 1500, 3400] },
];

export const FACTEUR_PRIX_MOTO = 0.70;
export const PRIX_PEINTURE = 450;
export const PRIX_JANTES = 300;
export const PRIX_ACCENT = 200;
export const PRIX_AILERON = 600;
export const PRIX_CONDUITE_AUTO = 7500;

export const COULEURS_PEINTURE: readonly { nom: string; hex: number }[] = [
  { nom: "Rouge Corsa", hex: 0xc92a2a },
  { nom: "Bleu alpin", hex: 0x1d5bbf },
  { nom: "Vert Anglais", hex: 0x1f5c3e },
  { nom: "Jaune Soleil", hex: 0xe6b422 },
  { nom: "Orange Papaye", hex: 0xf26419 },
  { nom: "Blanc Glacier", hex: 0xf0f4f8 },
  { nom: "Noir Obsidienne", hex: 0x1c2028 },
  { nom: "Gris Nardo", hex: 0x7b838e },
  { nom: "Violet Nuit", hex: 0x583a8a },
  { nom: "Turquoise", hex: 0x1a9fa6 },
  { nom: "Bordeaux", hex: 0x6e1f2f },
  { nom: "Or Champagne", hex: 0xb89c68 },
];

export const COULEURS_JANTES: readonly { nom: string; hex: number }[] = [
  { nom: "Alu clair", hex: 0xc8ced6 },
  { nom: "Anthracite", hex: 0x3b414c },
  { nom: "Noir mat", hex: 0x1c1f26 },
  { nom: "Or racing", hex: 0xd9a12b },
  { nom: "Bronze", hex: 0x8f6b44 },
  { nom: "Rouge", hex: 0xc9322c },
];

export const COULEURS_ACCENT: readonly { nom: string; hex: number }[] = [
  { nom: "Blanc", hex: 0xf4efe2 },
  { nom: "Noir", hex: 0x1c2028 },
  { nom: "Or", hex: 0xf2b53c },
  { nom: "Rouge", hex: 0xd8372f },
  { nom: "Cyan", hex: 0x3ec4c4 },
  { nom: "Bleu", hex: 0x2b6cb0 },
];

/** Livrées complètes de certaines motos : peinture, filets et jantes pensés ensemble, vendues d'un bloc. */
export interface Livree { nom: string; couleur: number; accent: number; jantes: number }
export const PRIX_LIVREE = 700;
export const LIVREES: Record<string, readonly Livree[]> = {
  // Sportive Estuaire en deux teintes : l'avant dans la couleur, l'arrière en noir.
  ...Object.fromEntries(["estu2_s250", "estu2_s270", "estu2_s263"].map((id) => [id, [{ nom: "Deux tons rouge et noir", couleur: 0xb4121b, accent: 0x0b0c0e, jantes: 0x17181b }, { nom: "Deux tons bleu et noir", couleur: 0x2559b8, accent: 0x0b0c0e, jantes: 0x17181b }]])),
  klassiker: [{ nom: "Noir mat", couleur: 0x20262b, accent: 0xb9bfc4, jantes: 0x17181b }, { nom: "Rouge et argent", couleur: 0x9d1b22, accent: 0xd8dce2, jantes: 0x17181b }],
  vidyut: [{ nom: "Blanc et bleu", couleur: 0xd8dde2, accent: 0x1f6fe0, jantes: 0x17181b }, { nom: "Noir mat", couleur: 0x1b1d21, accent: 0x3a3e46, jantes: 0x17181b }],
  shanfeng: [{ nom: "Noir filets or", couleur: 0x1b1d20, accent: 0xd2a23a, jantes: 0x17181b }, { nom: "Rouge et noir", couleur: 0xc4242a, accent: 0x17181c, jantes: 0x17181b }],
  costaud: [{ nom: "Noir mat", couleur: 0x2c2f33, accent: 0xe8541c, jantes: 0x17181b }, { nom: "Bleu et blanc", couleur: 0x1f47a6, accent: 0xeef0f2, jantes: 0x17181b }],
  ovale: [{ nom: "Orange et noir", couleur: 0xd9601c, accent: 0x1a1b1f, jantes: 0x17181b }, { nom: "Noir et rouge", couleur: 0x1a1b1f, accent: 0xc4141b, jantes: 0x1a1b1f }],
  castorel: [{ nom: "Blanc et vert", couleur: 0xe8ecef, accent: 0x1c9e8a, jantes: 0x17181b }, { nom: "Noir et jaune", couleur: 0x1b1c20, accent: 0xf2b417, jantes: 0x1b1d21 }],
  mainate: [{ nom: "Jaune et violet", couleur: 0xf0b51c, accent: 0x4b2f7d, jantes: 0x4b2f7d }, { nom: "Bleu électrique", couleur: 0x1f49b6, accent: 0xe6e8ea, jantes: 0x1a1b1f }, { nom: "Noir et or", couleur: 0x17181b, accent: 0xc9a13b, jantes: 0xb08a35 }, { nom: "Fumée", couleur: 0x8b9095, accent: 0x1c1d21, jantes: 0x1a1b1f }],
  rollier: [{ nom: "Vert anglais", couleur: 0x173f2d, accent: 0xd1a54a, jantes: 0x17181b }, { nom: "Bleu course", couleur: 0x18407e, accent: 0xf1efe8, jantes: 0x17181b }, { nom: "Noir filets or", couleur: 0x15161a, accent: 0xc9a13b, jantes: 0x17181b }],
  triple: [{ nom: "Nuit cyan", couleur: 0x25282d, accent: 0x5fd3dc, jantes: 0x47c3cf }, { nom: "Gris orage", couleur: 0x8d949c, accent: 0xe8432a, jantes: 0xd63a22 }],
  cuiniao675r: [{ nom: "Noir et lagon", couleur: 0x17191e, accent: 0x12b3ad, jantes: 0x18191c }, { nom: "Blanc course", couleur: 0xeceef1, accent: 0x2348b8, jantes: 0x18191c }],
  cuiniao675n: [{ nom: "Blanc et lagon", couleur: 0xd9dde1, accent: 0x12b3ad, jantes: 0x18191c }, { nom: "Noir de nuit", couleur: 0x1c1e23, accent: 0x12b3ad, jantes: 0x18191c }],
  kongque450r: [{ nom: "Rouge vif", couleur: 0xc31622, accent: 0xf2f2f0, jantes: 0x18191c }, { nom: "Noir et rouge", couleur: 0x17181b, accent: 0xc31622, jantes: 0x18191c }],
  kongque450rl: [{ nom: "Blanc rallye", couleur: 0xeef0f2, accent: 0xd3202c, jantes: 0x16171a }, { nom: "Noir désert", couleur: 0x1d1f22, accent: 0xd3202c, jantes: 0x16171a }],
  kongque800: [{ nom: "Blanc et or", couleur: 0xeef0f2, accent: 0xc9252d, jantes: 0xc39a3e }, { nom: "Gris ardoise", couleur: 0x5e646b, accent: 0x16171a, jantes: 0xc39a3e }],
  cuiniao450t: [{ nom: "Bleu brise", couleur: 0x2a4f8f, accent: 0x9fa6ad, jantes: 0x17181b }, { nom: "Noir étoilé", couleur: 0x1b1d22, accent: 0xc9a13b, jantes: 0x17181b }],
  burle_rs: [{ nom: "Argent et noir", couleur: 0xb7bbc0, accent: 0x1a1b1f, jantes: 0xb9bdc2 }, { nom: "Rouge et gris", couleur: 0xa81d22, accent: 0x4a4e55, jantes: 0xb9bdc2 }],
  burle_cr: [{ nom: "Argent", couleur: 0xbfc3c8, accent: 0x17191f, jantes: 0x3a3c42 }, { nom: "Rouge", couleur: 0xb51c20, accent: 0x17191f, jantes: 0x3a3c42 }],
  burle_sc: [{ nom: "Noir", couleur: 0x1a1b1f, accent: 0xc3c7cc, jantes: 0xb9bdc2 }],
  burle_ss: [{ nom: "Noir et gris", couleur: 0x1d1f23, accent: 0x54585f, jantes: 0x17181b }, { nom: "Rouge et noir", couleur: 0xb51c20, accent: 0x17181c, jantes: 0x17181b }],
  burle_mn: [{ nom: "Noir et métal", couleur: 0x1b1c20, accent: 0x17181c, jantes: 0x17181b }],
  mesange_mt18: [{ nom: "Gris et rouge", couleur: 0xb9bdc1, accent: 0x15171b, jantes: 0xe2301c }, { nom: "Noir et jaune", couleur: 0x25272b, accent: 0x15171b, jantes: 0xc6df2a }, { nom: "Bleu course", couleur: 0x1a3fc4, accent: 0x15171b, jantes: 0x1c3fc0 }],
  mesange_mt: [{ nom: "Bleu course", couleur: 0x1a3fa8, accent: 0x15171b, jantes: 0x2456d6 }, { nom: "Gris orage", couleur: 0x8d949c, accent: 0xe8432a, jantes: 0xd63a22 }],
  mesange_mt14: [{ nom: "Blanc", couleur: 0xe6e8ea, accent: 0x15171b, jantes: 0x1b1d21 }, { nom: "Bleu course", couleur: 0x1a3fa8, accent: 0x15171b, jantes: 0x1b1d21 }, { nom: "Rouge", couleur: 0xb3202a, accent: 0x15171b, jantes: 0x1b1d21 }, { nom: "Violet", couleur: 0x54306f, accent: 0x15171b, jantes: 0x1b1d21 }, { nom: "Noir mat", couleur: 0x1b1d21, accent: 0x15171b, jantes: 0x1b1d21 }],
  mesange_mt25: [{ nom: "Blanc glacier", couleur: 0xd9dcdf, accent: 0x24262a, jantes: 0x1f8fe0 }, { nom: "Bleu course", couleur: 0x1d3f9e, accent: 0x24262a, jantes: 0x1f5fe0 }, { nom: "Noir mat", couleur: 0x1c1d20, accent: 0x24262a, jantes: 0x17181b }],
  mesange_mt25a: [{ nom: "Blanc glacier", couleur: 0xd9dcdf, accent: 0x24262a, jantes: 0x1f8fe0 }, { nom: "Bleu course", couleur: 0x1d3f9e, accent: 0x24262a, jantes: 0x1f5fe0 }, { nom: "Noir mat", couleur: 0x1c1d20, accent: 0x24262a, jantes: 0x17181b }],
  supersport600: [{ nom: "Blanc et rouge", couleur: 0xf0f1f3, accent: 0xc8202a, jantes: 0xc9a13b }, { nom: "Noir et or", couleur: 0x15171b, accent: 0xc9a13b, jantes: 0xc9a13b }],
  r1_cp4: [{ nom: "Blanc et rouge", couleur: 0xf0f1f3, accent: 0xc8202a, jantes: 0x17181b }, { nom: "Noir et or", couleur: 0x15171b, accent: 0xc9a13b, jantes: 0xc9a13b }],
  sportive: [{ nom: "Blanc, bleu et or", couleur: 0xf0f1f3, accent: 0x1f4fa0, jantes: 0xc9a13b }, { nom: "Noir mat", couleur: 0x1b1c20, accent: 0xc8202a, jantes: 0xc8202a }],
  panigale_v4: [{ nom: "Blanc, jantes rouges", couleur: 0xeff0f2, accent: 0xc4141b, jantes: 0xc4141b }, { nom: "Noir et rouge", couleur: 0x1a1b1f, accent: 0xc4141b, jantes: 0x1a1b1f }],
  vagabonde: [{ nom: "Rouge et blanc", couleur: 0xb51e23, accent: 0xf1efe8, jantes: 0x1b1d21 }, { nom: "Noir et jaune", couleur: 0x1b1c20, accent: 0xf2b417, jantes: 0x1b1d21 }],
  hirondelle: [{ nom: "Noir filets or", couleur: 0x15161a, accent: 0xc9a13b, jantes: 0xc3c8ce }, { nom: "Vert kaki", couleur: 0x565c40, accent: 0xe9e7dc, jantes: 0x1b1c20 }],
  bonneville: [{ nom: "Rouge et argent", couleur: 0x9d1b22, accent: 0xd8dce2, jantes: 0xc3c8ce }, { nom: "Vert et crème", couleur: 0x1c4a36, accent: 0xf1e9d2, jantes: 0xc3c8ce }],
  custom: [{ nom: "Orange et noir", couleur: 0xc4551b, accent: 0x15161a, jantes: 0x1b1c20 }, { nom: "Bleu et crème", couleur: 0x21406b, accent: 0xf1e9d2, jantes: 0xc3c8ce }],
  nagare560: [{ nom: "Bleu électrique", couleur: 0x1f49a8, accent: 0x181a1f, jantes: 0x1c1e24 }, { nom: "Noir mat", couleur: 0x1a1c20, accent: 0x353840, jantes: 0xc99c38 }, { nom: "Gris glacé", couleur: 0xb6bcc2, accent: 0x1c1e24, jantes: 0x25282e }],
  milan900: [{ nom: "Blanc et vert", couleur: 0xeef1f3, accent: 0x3ea828, jantes: 0x1a1c20 }, { nom: "Rouge et noir", couleur: 0xb81e24, accent: 0x1a1c20, jantes: 0x1a1c20 }],
  courlis500: [{ nom: "Rouge rallye", couleur: 0xb52424, accent: 0x1a1c20, jantes: 0x1c1e22 }, { nom: "Noir mat", couleur: 0x1d1f24, accent: 0x3a3e46, jantes: 0x1c1e22 }],
  luchs1200: [{ nom: "Aluminium brossé", couleur: 0x1a1c20, accent: 0xd0d4da, jantes: 0x1a1c20 }, { nom: "Bleu et blanc", couleur: 0x1c4488, accent: 0xedeef0, jantes: 0x1a1c20 }],
  sapajou125: [{ nom: "Jaune banane", couleur: 0xf2b418, accent: 0xeceae2, jantes: 0x17181b }, { nom: "Rouge et argent", couleur: 0xc0222a, accent: 0xe2e4e6, jantes: 0x17181b }, { nom: "Noir", couleur: 0x17181c, accent: 0xb9bdc2, jantes: 0x17181b }],
  lutin125: [{ nom: "Rouge et noir", couleur: 0xc61f24, accent: 0x17181b, jantes: 0x17181b }, { nom: "Jaune", couleur: 0xf0c21c, accent: 0x17181b, jantes: 0x17181b }, { nom: "Gris mat", couleur: 0x6f747a, accent: 0x17181b, jantes: 0x17181b }],
  cormoran750: [{ nom: "Blanc et bleu", couleur: 0xeef0f2, accent: 0x1d3f9c, jantes: 0x17181b }, { nom: "Rouge et noir", couleur: 0xc4242a, accent: 0x17181c, jantes: 0x17181b }],
  albatros1100: [{ nom: "Bleu et blanc", couleur: 0x1f47a6, accent: 0xeef0f2, jantes: 0x17181b }, { nom: "Noir et rouge", couleur: 0x17181c, accent: 0xc4242a, jantes: 0x17181b }],
  sterne800: [{ nom: "Bleu", couleur: 0x1666c4, accent: 0x16171a, jantes: 0x1a4f9e }, { nom: "Gris ivoire", couleur: 0xd9dad3, accent: 0x16171a, jantes: 0xc99c38 }, { nom: "Noir mat", couleur: 0x1b1d21, accent: 0x3a3e46, jantes: 0x1a1c20 }],
  fulmar800: [{ nom: "Bleu", couleur: 0x1456c8, accent: 0x16171a, jantes: 0xc4c8ce }, { nom: "Jaune pâle", couleur: 0xe6e07a, accent: 0x16171a, jantes: 0x1a1c20 }, { nom: "Noir mat", couleur: 0x1b1d21, accent: 0x3a3e46, jantes: 0x1a1c20 }],
  tiercelet650: [{ nom: "Rouge et noir", couleur: 0xc4161c, accent: 0xe9e9ec, jantes: 0x18191c }, { nom: "Noir mat", couleur: 0x1b1d21, accent: 0xc4161c, jantes: 0x18191c }],
  tiercelet650_24: [{ nom: "Trois couleurs", couleur: 0xc4161c, accent: 0x1d3fa6, jantes: 0x18191c }, { nom: "Noir mat", couleur: 0x1b1d21, accent: 0xc4161c, jantes: 0x18191c }],
};

export interface PreparationVehicule {
  pieces: Record<CategoriePiece, number>;
  /** Niveau max acheté (0..3) par catégorie : redescendre et remonter reste gratuit. */
  debloque: Record<CategoriePiece, number>;
  couleur?: number | null; // null/undefined = origine
  jantes?: number | null;
  accent?: number | "aucun" | null; // "aucun" retire les bandes (voiture)
  aileron?: boolean | null;
  couleursAchetees: number[];
  jantesAchetees: number[];
  accentsAchetes: number[];
  aileronAchete: boolean;
  /** Livrée de service portée, et celles déjà payées (absents des parties d'avant). */
  service?: Service | null;
  servicesAchetes?: Service[];
  /** Option de conduite autonome supervisée, sur les modèles qui la proposent. */
  autonome?: boolean;
  /** Boîtier éthanol monté ; une fois payé, il se démonte et se remonte sans frais. */
  ethanol?: boolean; ethanolAchete?: boolean;
  /** Ligne d'échappement à la place de celle d'origine (motos, `echappements.ts`) ; une fois payée, elle se démonte et se remonte sans frais. */
  echappement?: Echappement; echappementsAchetes?: IdLigne[];
  /** Pneus montés à la place de ceux d'origine, et jeux rangés au garage (voitures, `pneumatiques.ts`). */
  monte?: Monte;
  jeux?: JeuPneus[];
}

export function creerPreparationVide(): PreparationVehicule {
  return {
    pieces: { moteur: 0, turbo: 0, transmission: 0, poids: 0, pneus: 0, freins: 0, chassis: 0, emport: 0 },
    debloque: { moteur: 0, turbo: 0, transmission: 0, poids: 0, pneus: 0, freins: 0, chassis: 0, emport: 0 },
    couleur: null,
    jantes: null,
    accent: null,
    aileron: null,
    couleursAchetees: [],
    jantesAchetees: [],
    accentsAchetes: [],
    aileronAchete: false,
  };
}

/** Parties d'avant la 0.1.63 : la boîte adaptée venait avec le moteur préparé, elle leur reste acquise. */
function avecBoite(x: unknown): unknown {
  const p = x as Partial<PreparationVehicule> | null, q = p?.pieces; if (!q || typeof q !== "object" || q.transmission !== undefined || !((q.moteur ?? 0) > 0 || (q.turbo ?? 0) > 0)) return x;
  return { ...p, pieces: { ...q, transmission: 1 }, debloque: { ...p!.debloque, transmission: 1 } };
}

/** Préparation relue dans une sauvegarde : ce qui manque ou ne se lit pas est d'origine, ce qui est inconnu est gardé. */
export function lirePreparation(x: unknown): PreparationVehicule {
  x = avecBoite(x);
  const v = creerPreparationVide(), p = (x && typeof x === "object" ? x : {}) as Partial<PreparationVehicule>;
  const niveaux = (o: unknown) => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).filter(([, n]) => typeof n === "number" && Number.isFinite(n)));
  const teinte = (c: unknown) => (typeof c === "number" && Number.isFinite(c) ? c : null), teintes = (l: unknown) => (Array.isArray(l) ? l.filter((c): c is number => teinte(c) !== null) : []);
  return {
    ...p, pieces: { ...v.pieces, ...niveaux(p.pieces) }, debloque: { ...v.debloque, ...niveaux(p.debloque) },
    couleur: teinte(p.couleur), jantes: teinte(p.jantes), accent: p.accent === "aucun" ? "aucun" : teinte(p.accent), aileron: typeof p.aileron === "boolean" ? p.aileron : null,
    couleursAchetees: teintes(p.couleursAchetees), jantesAchetees: teintes(p.jantesAchetees), accentsAchetes: teintes(p.accentsAchetes), aileronAchete: p.aileronAchete === true,
    monte: lireMonte(p.monte), jeux: p.jeux === undefined ? undefined : lireJeux(p.jeux),
    ...(p.autonome === undefined ? {} : { autonome: p.autonome === true }),
    ...(p.ethanol === undefined ? {} : { ethanol: p.ethanol === true }), ...(p.ethanolAchete === undefined ? {} : { ethanolAchete: p.ethanolAchete === true }),
    ...(p.echappementsAchetes === undefined ? {} : { echappementsAchetes: Array.isArray(p.echappementsAchetes) ? p.echappementsAchetes : [] }),
    ...(p.servicesAchetes === undefined ? {} : { servicesAchetes: Array.isArray(p.servicesAchetes) ? p.servicesAchetes : [] }),
  };
}

const FAC_MOTEUR = [1, 1.08, 1.17, 1.28] as const;
const FAC_MOTEUR_ELEC = [1, 1.10, 1.20, 1.32] as const;
const ADD_RUPTEUR = [0, 300, 600, 1000] as const;
const ADD_BOOST = [0, 0.25, 0.55, 0.90] as const;
const FAC_ADMISSION = [1, 1.05, 1.11, 1.18] as const;
const FAC_INERTIE_MOT = [1, 0.92, 0.85, 0.78] as const;
/** Transmission : durée des passages et couple que l'embrayage encaisse. */
const FAC_PASSAGE = [1, 0.88, 0.76, 0.64] as const, FAC_EMBRAYAGE = [1, 1.1, 1.25, 1.4] as const;
const FAC_POIDS = [1, 0.94, 0.88, 0.82] as const;
const FAC_MU = [1, 1.05, 1.11, 1.17] as const;
const FAC_DERIVE = [1, 1.04, 1.08, 1.12] as const;
const FAC_FREINS = [1, 1.10, 1.22, 1.35] as const;
const FAC_CHASSIS = [1, 1.10, 1.22, 1.35] as const;
const ADD_APPUI_MOTO = [0, 0.05, 0.12, 0.22] as const;
const ADD_APPUI_VOITURE = [0, 0.25, 0.60, 1.05] as const;
const ADD_ANGLE_MOTO = [0, 0.03, 0.05, 0.07] as const;

const niv = (n: number | undefined) => Math.max(0, Math.min(3, Math.floor(n ?? 0)));

/** Couple gagné par point de suralimentation ajouté. */
const GAIN_BOOST = 0.28;

/**
 * Rapports de boîte d'un moteur préparé. La puissance en plus fait monter la vitesse d'équilibre face à l'air : si le dernier
 * rapport y amenait le moteur au rupteur, la boîte est rallongée, à peine en première et de plus en plus vers la dernière.
 * Seule une transmission préparée le fait, quel que soit son niveau : un moteur poussé seul garde la démultiplication d'origine.
 */
export function etagerBoite(f: { rapports: readonly number[]; finale: number; primaire?: number; rupteur: number; couple: readonly (readonly [number, number])[]; scx: number; masse: number }, rayon: number, gain = 1): number[] {
  const n = f.rapports.length, watts = Math.max(...f.couple.map(([t, nm]) => (t <= f.rupteur ? (nm * t * Math.PI) / 30 : 0))) * 0.94;
  let v = 20; while (v < 160 && 0.6 * f.scx * v ** 3 + 0.015 * (f.masse + 80) * 9.81 * v < watts) v += 0.25;
  const regime = (v / rayon) * (30 / Math.PI) * f.finale * (f.primaire ?? 1) * f.rapports[n - 1], k = Math.min(1, (f.rupteur * 0.94) / regime);
  // Le couple en plus ferait seulement patiner la roue en première : elle est rallongée elle aussi, et l'écart se referme vers la prise directe.
  const court = n > 1 ? Math.max(1, gain) ** -0.75 : 1;
  return f.rapports.map((r, i) => { const p = n > 1 ? i / (n - 1) : 1; return Math.round(r * k ** (p * p) * court ** (1 - p) * 1000) / 1000; });
}

/** Applique une préparation à une fiche moto SANS muter l'objet d'origine. */
export function appliquerPreparationMoto(origine: FicheMoto, prep?: PreparationVehicule): FicheMoto {
  if (!prep) return origine;
  const base = monterLigne(origine, prep.echappement);
  const p = prep.pieces;
  const nMot = niv(p.moteur), nTur = niv(p.turbo), nPoi = niv(p.poids), nTra = niv(p.transmission);
  const nPne = niv(p.pneus), nFre = niv(p.freins), nCha = niv(p.chassis);

  const mulCouple = (base.electrique ? FAC_MOTEUR_ELEC[nMot] : FAC_MOTEUR[nMot]) * FAC_ADMISSION[nTur];
  const dRupt = base.electrique ? 0 : ADD_RUPTEUR[nMot];
  const scaleRpm = base.rupteur > 0 ? (base.rupteur + dRupt) / base.rupteur : 1;
  const couple = base.couple.map(([rpm, nm]) => [Math.round(rpm * scaleRpm), Math.round(nm * mulCouple * 10) / 10] as const);

  const fm = FAC_POIDS[nPoi];
  const fCh = FAC_CHASSIS[nCha];
  const fFr = FAC_FREINS[nFre];
  const fMu = FAC_MU[nPne];
  const fDer = FAC_DERIVE[nPne];

  const rayon = base.rayonArriere, masse = Math.round(base.masse * fm), rapports = nTra ? etagerBoite({ ...base, couple, masse, rupteur: base.rupteur + dRupt }, rayon, mulCouple) : base.rapports;
  return {
    ...base,
    rapports,
    visuel: {
      ...base.visuel,
      couleur: typeof prep.couleur === "number" ? prep.couleur : base.visuel.couleur,
      jantes: typeof prep.jantes === "number" ? prep.jantes : base.visuel.jantes,
      accent: typeof prep.accent === "number" ? prep.accent : typeof prep.couleur === "number" ? accentAssorti(base.visuel, prep.couleur) : base.visuel.accent,
    },
    masse: Math.round(base.masse * fm),
    inertieRoulis: base.inertieRoulis * fm,
    inertieTangage: base.inertieTangage * fm,
    inertieLacet: base.inertieLacet * fm,
    inertieMoteur: base.inertieMoteur * FAC_INERTIE_MOT[nTur],
    rupteur: base.rupteur + dRupt,
    vmaxBride: nMot > 0 ? undefined : base.vmaxBride, // un moteur préparé perd sa bride électronique
    zoneRouge: base.zoneRouge ? Math.round(base.zoneRouge * scaleRpm) : undefined,
    couple,
    coupleEmbrayage: base.coupleEmbrayage * Math.max(1, mulCouple * 1.05) * FAC_EMBRAYAGE[nTra],
    passage: (base.passage ?? 1) * FAC_PASSAGE[nTra],
    freinAvant: base.freinAvant * fFr,
    freinArriere: base.freinArriere * fFr,
    raideurAvant: base.raideurAvant * fCh,
    raideurArriere: base.raideurArriere * fCh,
    amortAvant: base.amortAvant * Math.sqrt(fCh),
    amortArriere: base.amortArriere * Math.sqrt(fCh),
    appuiAero: (base.appuiAero ?? 0) + ADD_APPUI_MOTO[nCha],
    angleMax: Math.min(1.06, base.angleMax + ADD_ANGLE_MOTO[nCha]),
    pneuAvant: { ...base.pneuAvant, mu: base.pneuAvant.mu * fMu, derive: base.pneuAvant.derive * fDer, glissement: base.pneuAvant.glissement * fDer },
    pneuArriere: { ...base.pneuArriere, mu: base.pneuArriere.mu * fMu, derive: base.pneuArriere.derive * fDer, glissement: base.pneuArriere.glissement * fDer },
  };
}

/** Écart visible entre deux teintes, 0 à 1 (la clarté compte le plus). */
export function ecartTeintes(a: number, b: number): number {
  const d = (s: number) => (((a >> s) & 255) - ((b >> s) & 255)) / 255, r = d(16), v = d(8), l = d(0);
  return Math.min(1, Math.hypot(0.62 * r, 0.85 * v, 0.42 * l) + 0.35 * Math.abs(0.3 * r + 0.59 * v + 0.11 * l));
}
const ACCENTS_SECOURS = [0xf1efe8, 0x17191d, 0xc4141b, 0xd1a54a] as const;
/**
 * Décor d'une moto repeinte : la livrée d'origine garde ses filets et ses deux tons. S'ils se confondent avec la nouvelle peinture,
 * ils prennent la teinte qui tranche, au lieu de laisser un réservoir uni. Un modèle uni d'origine le reste.
 */
export function accentAssorti(origine: { couleur: number; accent: number }, couleur: number): number {
  if (origine.accent === origine.couleur) return couleur;
  const requis = Math.min(0.3, 0.8 * ecartTeintes(origine.couleur, origine.accent));
  if (ecartTeintes(couleur, origine.accent) >= requis) return origine.accent;
  // La teinte d'origine du réservoir passe dans les filets si elle tranche : la livrée s'inverse.
  return ecartTeintes(couleur, origine.couleur) > 0.35 ? origine.couleur : ACCENTS_SECOURS.find((c) => ecartTeintes(couleur, c) > 0.45) ?? 0xf1efe8;
}

/** Applique une préparation à une fiche voiture SANS muter l'objet d'origine. */
export function appliquerPreparationVoiture(origine: FicheVoiture, prep?: PreparationVehicule): FicheVoiture {
  if (!prep) return origine;
  const base = chausser(origine, prep.monte);
  const service = prep.service && servicesDe(base).includes(prep.service) ? prep.service : undefined;
  const p = prep.pieces;
  const nMot = niv(p.moteur), nTur = niv(p.turbo), nPoi = niv(p.poids), nTra = niv(p.transmission);
  const nPne = prep.monte ? 0 : niv(p.pneus), nFre = niv(p.freins), nCha = niv(p.chassis);

  const gainTurbo = nTur > 0 ? (base.turbo ? Math.min(2.2, base.turbo.boost + ADD_BOOST[nTur]) - base.turbo.boost : ADD_BOOST[nTur]) : 0;
  const mulCouple = base.electrique ? FAC_MOTEUR_ELEC[nMot] * FAC_ADMISSION[nTur] : FAC_MOTEUR[nMot] * (1 + Math.max(0, gainTurbo) * GAIN_BOOST);
  const dRupt = base.electrique ? 0 : ADD_RUPTEUR[nMot];
  const scaleRpm = base.rupteur > 0 ? (base.rupteur + dRupt) / base.rupteur : 1;
  const couple = base.couple.map(([rpm, nm]) => [Math.round(rpm * scaleRpm), Math.round(nm * mulCouple * 10) / 10] as const);

  let turbo = base.turbo ? { ...base.turbo } : undefined;
  if (!base.electrique && nTur > 0) {
    if (turbo) {
      turbo = {
        ...turbo, boost: Math.min(2.2, turbo.boost + ADD_BOOST[nTur]),
        tempsReponse: Math.max(0.16, turbo.tempsReponse * (1 - 0.14 * nTur)),
        seuilRpm: Math.max(1800, turbo.seuilRpm - 150 * nTur),
      };
    } else {
      turbo = {
        boost: ADD_BOOST[nTur],
        tempsReponse: 0.44 - 0.08 * nTur,
        seuilRpm: 2800 - 200 * nTur,
      };
    }
  }

  const fm = FAC_POIDS[nPoi];
  const fCh = FAC_CHASSIS[nCha];
  const fFr = FAC_FREINS[nFre];
  const fMu = FAC_MU[nPne];
  const fDer = FAC_DERIVE[nPne];
  const mulEmbr = Math.max(1, mulCouple * (turbo ? 1 + turbo.boost * GAIN_BOOST : 1));

  const masse = Math.round(base.masse * fm), rapports = nTra ? etagerBoite({ ...base, couple, masse, rupteur: base.rupteur + dRupt }, base.rayonRoue, mulCouple) : base.rapports;
  return {
    ...base,
    rapports,
    turbo,
    ...(prep.ethanol && { ethanol: true }),
    visuel: {
      ...base.visuel,
      couleur: typeof prep.couleur === "number" ? prep.couleur : base.visuel.couleur,
      jantes: typeof prep.jantes === "number" ? prep.jantes : base.visuel.jantes,
      bandes: prep.accent === "aucun" ? undefined : typeof prep.accent === "number" ? prep.accent : base.visuel.bandes,
      aileron: typeof prep.aileron === "boolean" ? prep.aileron : base.visuel.aileron,
      ...(service && { service, couleur: SERVICES[service].couleur, bandes: undefined, taxi: service === "taxi" || base.visuel.taxi }),
    },
    masse: Math.round(base.masse * fm),
    bride: nMot > 0 ? undefined : base.bride, // une préparation du moteur lève le limiteur de vitesse d'usine
    inertieRoulis: base.inertieRoulis * fm,
    inertieTangage: base.inertieTangage * fm,
    inertieLacet: base.inertieLacet * fm,
    inertieMoteur: base.inertieMoteur * FAC_INERTIE_MOT[nTur],
    rupteur: base.rupteur + dRupt,
    zoneRouge: base.zoneRouge ? Math.round(base.zoneRouge * scaleRpm) : undefined,
    couple,
    coupleEmbrayage: base.coupleEmbrayage * mulEmbr * FAC_EMBRAYAGE[nTra],
    passage: (base.passage ?? 1) * FAC_PASSAGE[nTra],
    freinAvant: base.freinAvant * fFr,
    freinArriere: base.freinArriere * fFr,
    freinMain: base.freinMain * fFr,
    raideurAvant: base.raideurAvant * fCh,
    raideurArriere: base.raideurArriere * fCh,
    amortAvant: base.amortAvant * Math.sqrt(fCh),
    amortArriere: base.amortArriere * Math.sqrt(fCh),
    barreAvant: base.barreAvant * fCh,
    barreArriere: base.barreArriere * fCh,
    appuiAero: (base.appuiAero ?? 0) + ADD_APPUI_VOITURE[nCha],
    pneuAvant: { ...base.pneuAvant, mu: base.pneuAvant.mu * fMu, derive: base.pneuAvant.derive * fDer, glissement: base.pneuAvant.glissement * fDer },
    pneuArriere: { ...base.pneuArriere, mu: base.pneuArriere.mu * fMu, derive: base.pneuArriere.derive * fDer, glissement: base.pneuArriere.glissement * fDer },
  };
}

interface EtatGarageStocke {
  credits: number;
  /** Argent de départ choisi par le joueur. */
  depart?: number;
  preparations: Record<string, PreparationVehicule>;
  /** Véhicules achetés, « genre:id ». Absent : partie d'avant la campagne. */
  possedes?: string[];
  /** Contrat d'assurance, bonus-malus compris. */
  police?: Police;
  /** Kilométrage et usure, « genre:id ». */
  carnets?: Record<string, Carnet>;
  /** Véhicule détruit, pas encore remplacé. */
  perte?: Perte;
  /** Véhicules mis en vente auprès des particuliers, « genre:id ». */
  annonces?: Record<string, Annonce>;
  /** Permis à points et boîtier d'alerte (`permis.ts`). */
  permis?: Permis;
  /** Contraventions reçues ou en route (`courrier.ts`). */
  courrier?: Lettre[];
  /** Avis d'une poursuite ou d'un accident de circuit encore ouverts quand la page se ferme : repris au lancement suivant, effacés si le joueur revient. */
  suspens?: Lettre[];
  /** Objectifs atteints, missions terminées et maisons (`carriere.ts`). */
  carriere?: Carriere;
}

/** Véhicules que cette version sait construire. */
const CONNUS = new Set([...MOTOS.map((m) => `moto:${m.id}`), ...VOITURES.map((v) => `voiture:${v.id}`)]);

export const CLE_GARAGE = "b3d.garage.v1";
export const CREDITS_DEPART: number = DIFFICULTES.moyen.somme;
export const CREDITS_MAX = 100_000_000;

function stockageNavigateur(): StockageSimple | null {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch { /* environnement restreint */ }
  return null;
}

/** Véhicule laissé au vendeur, et la somme qu'il en donne. */
export interface Reprise { genre: GenreVehicule; id: string; prix: number }

export class GestionnaireGarage {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private storage: StockageSimple | null;
  private cle: string;
  private etat: EtatGarageStocke = { credits: CREDITS_DEPART, preparations: {}, possedes: [] };

  /** Bac à sable : tout est offert, rien ne se gagne ni ne se dépense. */
  illimite = false;
  /** Coefficient de prix de l'atelier ouvert (pièces, peinture, jantes) : remises du réseau. */
  tarif = 1;

  constructor(storage: StockageSimple | null = stockageNavigateur(), cle = CLE_GARAGE) {
    this.storage = storage;
    this.cle = cle;
    this.charger();
  }

  /** Passe à un autre atelier (mode carrière ou bac à sable) sans toucher au premier. */
  utiliser(cle: string, illimite: boolean) {
    this.cle = cle; this.illimite = illimite;
    this.etat = { credits: CREDITS_DEPART, preparations: {}, possedes: [] };
    this.charger();
  }

  private charger() {
    if (!this.storage) return;
    try {
      const brut = this.storage.getItem(this.cle);
      if (!brut) return;
      const p = JSON.parse(brut) as Partial<EtatGarageStocke>;
      if (!p || typeof p !== "object") return;
      Object.assign(this.etat, p, { credits: CREDITS_DEPART, depart: undefined, preparations: {}, police: undefined, permis: undefined, carnets: undefined, annonces: undefined, courrier: undefined, suspens: undefined, carriere: undefined });
      if (typeof p.credits === "number" && Number.isFinite(p.credits)) this.etat.credits = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.round(p.credits)));
      if (typeof p.depart === "number" && Number.isFinite(p.depart)) this.etat.depart = Math.max(0, Math.min(CREDITS_MAX, Math.round(p.depart)));
      this.etat.possedes = Array.isArray(p.possedes) ? p.possedes.filter((c): c is string => typeof c === "string") : undefined;
      if (p.carriere) { const c = this.etat.carriere = lireCarriere(p.carriere), a = lireAbonnements(p.carriere.abos, c.jours); if (a.length) c.abos = a; }
      if (p.courrier || p.suspens) this.etat.courrier = [...lireCourrier(p.courrier), ...lireCourrier(p.suspens)];
      if (p.permis) this.etat.permis = lirePermis(p.permis);
      if (p.police) this.etat.police = lirePolice(p.police);
      if (p.annonces && typeof p.annonces === "object") this.etat.annonces = Object.fromEntries(Object.entries(p.annonces).flatMap(([k, a]) => { const l = lireAnnonce(a); return l ? [[k, l]] : []; }));
      if (p.carnets && typeof p.carnets === "object") this.etat.carnets = Object.fromEntries(Object.entries(p.carnets).map(([k, c]) => [k, lireCarnet(c, k.startsWith("moto") ? "moto" : "voiture")]));
      if (p.preparations && typeof p.preparations === "object") this.etat.preparations = Object.fromEntries(Object.entries(p.preparations).map(([k, x]) => [k, lirePreparation(x)]));
      this.etat.perte = lirePerte(p.perte) ?? undefined;
    } catch { /* données invalides : valeurs par défaut */ }
  }

  private sauver() {
    if (!this.storage) return;
    try {
      this.storage.setItem(this.cle, JSON.stringify(this.etat));
    } catch { /* quota plein */ }
  }

  /** La partie vient d'être remplacée sur l'appareil : plus rien ne s'écrit jusqu'au rechargement. */
  geler() { this.storage = null; }

  private cleVeh(genre: GenreVehicule, id: string) {
    return `${genre}:${id}`;
  }

  get credits(): number {
    return this.etat.credits;
  }

  /** Formule reprise d'une partie d'avant les contrats. */
  formuleInitiale: Assurance = "franchise";
  get permis(): Permis { return (this.etat.permis ??= permisNeuf()); }
  /** Note ce qui serait dû si la page ne revenait pas ; une liste vide efface la note. */
  suspendre(l: Lettre[]) { if (this.illimite || (!l.length && !this.etat.suspens)) return; this.etat.suspens = l.length ? l : undefined; this.sauver(); }
  get courrier(): Lettre[] { return (this.etat.courrier ??= []); }
  get carriere(): Carriere { return (this.etat.carriere ??= carriereNeuve()); }
  /** Achète une maison ; refusé au bac à sable, où rien ne se gagne. */
  acheterMaison(l: { id: string; prix: number }): { ok: boolean; raison?: string } {
    const c = this.carriere; if (this.illimite || c.maisons.some((m) => m.id === l.id)) return { ok: false, raison: "Déjà à vous" };
    if (!this.depenser(l.prix)) return { ok: false, raison: `Il manque ${(l.prix - this.etat.credits).toLocaleString("fr-FR")} €` };
    delete c.bail; c.maisons.push({ id: l.id, paye: l.prix }); this.sauver(); return { ok: true };
  }
  /** Places chez soi ; un parc plus grand, constitué avant cette règle, est gardé en entier. */
  get places(): number { return this.illimite ? Infinity : placesDe(this.carriere); }
  get garagePlein(): boolean { return this.parc.length >= this.places; }
  /** Véhicules à vendre avant de pouvoir se passer de cette maison ; 0 si tout tient encore. */
  enTrop(maison: string): number {
    const reste = this.carriere.maisons.filter((m) => m.id !== maison); return this.illimite ? 0 : Math.max(0, this.parc.length - placesDe({ maisons: reste }));
  }
  /** Outil portable, ou matériel scellé dans la maison `maison`. */
  acheterOutil(id: string, prix: number, maison: string | null): boolean {
    const c = this.carriere, m = maison ? c.maisons.find((x) => x.id === maison) : null, l = maison ? m && (m.equipe ??= []) : c.outils;
    if (this.illimite || !l || l.includes(id) || !this.depenser(prix)) return false; l.push(id); this.sauver(); return true;
  }
  /** Rend la somme versée, 0 si la maison n'est pas au joueur. `part` : part du prix payé. */
  vendreMaison(id: string, part: number): number {
    const c = this.carriere, i = c.maisons.findIndex((m) => m.id === id); if (i < 0 || this.enTrop(id) > 0) return 0;
    const [m] = c.maisons.splice(i, 1); if (!c.maisons.length) c.bail = 0; const somme = Math.round(m.paye * part); this.ajouterCredits(somme); this.sauver(); return somme;
  }
  garderPermis() { if (!this.illimite) this.sauver(); }
  get police(): Police { return (this.etat.police ??= lirePolice(null, this.formuleInitiale)); }
  garderPolice() { this.sauver(); }

  get depart(): number { return this.etat.depart ?? CREDITS_DEPART; }
  /** Fixe l'argent de départ et repart de cette somme. Rend la somme retenue. */
  reglerDepart(montant: number): number {
    const m = Number.isFinite(montant) ? Math.max(0, Math.min(CREDITS_MAX, Math.round(montant))) : this.depart;
    this.etat.depart = m; this.etat.credits = m;
    this.etat.police = lirePolice(null, this.police.formule);
    this.sauver();
    return m;
  }

  // --- Campagne : chaque véhicule s'achète. En bac à sable, tout est débloqué.
  /** Vrai pour une sauvegarde d'avant la campagne, quand tout le parc était libre. */
  get ancienne() { return !this.illimite && this.etat.possedes === undefined; }
  /** Garde au joueur d'une ancienne partie ses véhicules du moment et tous ceux qu'il a préparés. */
  convertir(actuels: readonly [GenreVehicule, string][]) {
    const prepares = Object.entries(this.etat.preparations).filter(([, p]) => Object.values(p.debloque ?? {}).some((n) => n > 0) || p.couleursAchetees?.length || p.jantesAchetees?.length || p.accentsAchetes?.length || p.aileronAchete || p.servicesAchetes?.length || p.autonome || p.ethanolAchete || p.echappementsAchetes?.length).map(([c]) => c);
    this.etat.possedes = [...new Set([...actuels.map(([g, id]) => this.cleVeh(g, id)), ...prepares])];
    this.sauver();
  }
  possede(genre: GenreVehicule, id: string) { return this.illimite || (this.etat.possedes ?? []).includes(this.cleVeh(genre, id)); }
  /** Achetés, mais absents de cette version du jeu : gardés dans la sauvegarde, sans être proposés. */
  get inconnus(): string[] { return (this.etat.possedes ?? []).filter((c) => !CONNUS.has(c)); }
  offrir(genre: GenreVehicule, id: string) { if (!this.possede(genre, id)) { (this.etat.possedes ??= []).push(this.cleVeh(genre, id)); this.sauver(); } }
  /** Véhicules achetés, dans l'ordre d'achat. */
  get parc(): { genre: GenreVehicule; id: string }[] {
    return (this.etat.possedes ?? []).filter((c) => CONNUS.has(c)).map((c) => { const i = c.indexOf(":"); return { genre: c.slice(0, i) as GenreVehicule, id: c.slice(i + 1) }; });
  }
  nouvellePartie(montant: number): number {
    this.etat = { credits: 0, preparations: {}, possedes: [] }; this.carriere.bail = 0;
    return this.reglerDepart(montant);
  }
  /** `reprise` : garage plein, ce véhicule est échangé contre le nouveau ; on ne reste jamais à pied.
   *  `usine` : teinte et jantes choisies à l'achat d'un neuf ou d'un restauré, gratuites. Sans elles (occasion), la teinte reste celle du véhicule. */
  acheterVehicule(genre: GenreVehicule, id: string, prix: number, usine?: ChoixUsine, reprise?: Reprise): { ok: boolean; raison?: string } {
    if (this.possede(genre, id)) return { ok: true };
    const rendu = reprise && this.garagePlein && !this.illimite && this.possede(reprise.genre, reprise.id) ? reprise : null, valeur = rendu ? Math.max(0, Math.round(rendu.prix)) : 0;
    if (rendu && this.etat.credits + valeur < prix) return { ok: false, raison: `Il manque ${(prix - valeur - this.etat.credits).toLocaleString("fr-FR")} €` };
    if (rendu) { this.oublier(this.cleVeh(rendu.genre, rendu.id)); this.etat.credits += valeur; }
    else if (this.garagePlein) return { ok: false, raison: "Garage plein : vendez un véhicule ou achetez une maison" };
    if (!this.depenser(prix)) return { ok: false, raison: `Il manque ${(prix - this.etat.credits).toLocaleString("fr-FR")} €` };
    (this.etat.possedes ??= []).push(this.cleVeh(genre, id));
    delete this.etat.carnets?.[this.cleVeh(genre, id)];
    if (!this.illimite) Object.assign(this.carnet(genre, id), { paye: Math.max(0, Math.round(prix)), annee: anneeCourante() });
    this.peindreUsine(genre, id, usine ?? { couleur: null, jantes: null });
    this.sauver();
    return { ok: true };
  }
  /** Pose une teinte et des jantes du nuancier d'usine ; `null` rend celles de la fiche. Les peintures de l'atelier déjà payées restent acquises. */
  private peindreUsine(genre: GenreVehicule, id: string, c: ChoixUsine) {
    const x = choixUsine(genre, id, c), p = this.preparation(genre, id);
    p.couleur = x.couleur; p.jantes = x.jantes;
    if (x.couleur !== null && !p.couleursAchetees.includes(x.couleur)) p.couleursAchetees.push(x.couleur);
    if (x.jantes !== null && !p.jantesAchetees.includes(x.jantes)) p.jantesAchetees.push(x.jantes);
  }
  /** Bac à sable : tout y est offert, la teinte se change à chaque choix. */
  choisirUsine(genre: GenreVehicule, id: string, c: ChoixUsine) { if (!this.illimite) return; this.peindreUsine(genre, id, c); this.sauver(); }
  /** Véhicule détruit et pas encore remplacé : le joueur attend un taxi. */
  get perte(): Perte | null { return (!this.illimite && this.etat.perte) || null; }
  /** Le véhicule détruit quitte le garage avec ses pièces, même si c'est le dernier ; remboursement et frais sont réglés. */
  perdreVehicule(p: Perte): boolean {
    const cle = this.cleVeh(p.genre, p.id), l = this.etat.possedes ?? [];
    if (this.illimite || !l.includes(cle)) return false;
    this.etat.possedes = l.filter((c) => c !== cle);
    delete this.etat.preparations[cle]; delete this.etat.carnets?.[cle];
    this.etat.credits = Math.max(0, this.etat.credits + p.assurance + p.aide - p.enlevement - p.hopital);
    this.etat.perte = p;
    this.sauver();
    return true;
  }
  /** Le joueur a de nouveau un véhicule. */
  oublierPerte() { delete this.etat.perte; this.sauver(); }
  /** Vend un véhicule et ses pièces. Le dernier ne se vend pas : on ne finit jamais à pied. */
  vendreVehicule(genre: GenreVehicule, id: string, prix: number): boolean {
    const cle = this.cleVeh(genre, id), l = this.etat.possedes ?? [];
    if (this.illimite || this.parc.length < 2 || !l.includes(cle)) return false;
    this.oublier(cle);
    this.etat.credits += Math.max(0, Math.round(prix));
    this.sauver();
    return true;
  }
  /** Retire un véhicule, ses pièces, son carnet et son annonce. */
  private oublier(cle: string) {
    this.etat.possedes = (this.etat.possedes ?? []).filter((c) => c !== cle);
    delete this.etat.preparations[cle]; delete this.etat.carnets?.[cle]; delete this.etat.annonces?.[cle];
  }

  annonce(genre: GenreVehicule, id: string): Annonce | undefined { return this.etat.annonces?.[this.cleVeh(genre, id)]; }
  /** Met en vente auprès des particuliers, attend une autre offre, ou retire l'annonce. */
  annoncer(genre: GenreVehicule, id: string, oui: boolean) {
    const cle = this.cleVeh(genre, id);
    if (oui && this.possede(genre, id)) (this.etat.annonces ??= {})[cle] = publier(); else delete this.etat.annonces?.[cle];
    this.sauver();
  }
  /** Temps de conduite qui passe : véhicules pour lesquels une offre vient d'arriver. */
  suivreAnnonces(dt: number): { genre: GenreVehicule; id: string }[] {
    const l = this.etat.annonces; if (!l || this.illimite) return [];
    const neuves = this.parc.filter((p) => { const a = l[this.cleVeh(p.genre, p.id)]; return a && avancerAnnonce(a, dt); });
    if (neuves.length) this.sauver();
    return neuves;
  }
  /** Ce qu'ont coûté les pièces de préparation débloquées, sans remise. */
  valeurPieces(genre: GenreVehicule, id: string): number {
    const d = this.etat.preparations[this.cleVeh(genre, id)]?.debloque ?? {};
    return CATEGORIES_PIECES.reduce((s, c) => { let t = 0; for (let n = 1; n <= (d[c.id] ?? 0); n++) t = Math.max(t, c.prix[n] ?? 0); return s + t; }, 0) * (genre === "moto" ? FACTEUR_PRIX_MOTO : 1);
  }

  /** Carnet du véhicule, modifiable sur place ; `garderCarnets` l'enregistre. */
  carnet(genre: GenreVehicule, id: string): Carnet { return ((this.etat.carnets ??= {})[this.cleVeh(genre, id)] ??= carnetNeuf()); }
  /** Compteur d'un véhicule, sans lui ouvrir de carnet s'il n'a jamais roulé. */
  kilometres(genre: GenreVehicule, id: string): number { return this.etat.carnets?.[this.cleVeh(genre, id)]?.km ?? 0; }
  garderCarnets() { this.sauver(); }
  /** Tout comme neuf, sans facture : organes, pneus, moteur et électronique. Le compteur et l'historique d'achat restent. */
  remettreEtat(genre: GenreVehicule, id: string) {
    const c = this.carnet(genre, id), n = carnetNeuf(); c.use = n.use; c.elec = n.elec;
    delete c.sursis; delete c.cale; delete c.choc; delete c.moteur; delete c.casse; delete c.creve; delete c.causes; delete c.cuve; delete c.refait; delete c.poussoirs; delete c.silencieux; delete c.allumage; this.sauver();
  }
  /** Véhicule remplacé : nouveau carnet, mêmes préparations. */
  remplacerCarnet(genre: GenreVehicule, id: string, c: Carnet) { const a = this.carnet(genre, id); delete a.plafond; delete a.sursis; delete a.cale; delete a.annee; delete a.choc; delete a.moteur; delete a.casse; delete a.creve; delete a.causes; delete a.cuve; delete a.refait; delete a.poussoirs; delete a.silencieux; delete a.allumage; Object.assign(a, c); this.sauver(); }
  /** Paie et remet à neuf un organe ou un élément électronique, et lui seul. */
  entretenir(genre: GenreVehicule, id: string, organe: Organe | Elec | "moteur" | "echange" | "poussoirs" | "silencieux" | "creve" | "meche" | "cuve" | "allumage", prix: number): { ok: boolean; raison?: string } {
    if (!this.depenser(prix)) return { ok: false, raison: `Il manque ${(prix - this.etat.credits).toLocaleString("fr-FR")} €` };
    const c = this.carnet(genre, id), e = LISTE_ELECS.find((k) => k === organe);
    // Moteur remplacé : neuf ; seulement refait, il garde un peu de son âge. L'huile est changée avec.
    if (organe === "moteur" || organe === "echange") { c.moteur = c.casse || organe === "echange" ? 0 : 0.1; c.refait = c.km; delete c.poussoirs; delete c.casse; delete c.causes; delete c.allumage; c.use.revision = 0; delete c.choc?.revision; }
    // Un seul pneu neuf : l'usure moyenne du train baisse d'autant.
    else if (organe === "creve") { delete c.creve; c.use.pneus *= 1 - pneusAChanger(c.use.pneus, genre === "moto") / (genre === "moto" ? 2 : 4); }
    else if (organe === "meche") delete c.creve;
    else if (organe === "cuve") delete c.cuve; else if (organe === "allumage") delete c.allumage; else if (organe === "poussoirs" || organe === "silencieux") c[organe] = c.km;
    else if (e) c.elec[e] = { use: 0, mal: 0 }; else { c.use[organe as Organe] = 0; delete c.choc?.[organe as Organe]; if (organe === "pneus") delete c.creve; }
    if (organe === "revision" || organe === "moteur" || organe === "echange") { delete c.sursis; delete c.cale; }
    if (prix > 0) c.investi = (c.investi ?? 0) + prix;
    delete c.degonfle;
    this.sauver();
    return { ok: true };
  }

  ajouterCredits(montant: number) {
    if (this.illimite || !Number.isFinite(montant) || montant <= 0) return;
    this.etat.credits = Math.round(this.etat.credits + montant);
    this.sauver();
  }

  depenser(montant: number): boolean {
    if (this.illimite) return true;
    const cout = Math.max(0, Math.round(montant));
    if (this.etat.credits < cout) return false;
    this.etat.credits -= cout;
    this.sauver();
    return true;
  }

  preparation(genre: GenreVehicule, id: string): PreparationVehicule {
    const cle = this.cleVeh(genre, id);
    if (!this.etat.preparations[cle]) {
      this.etat.preparations[cle] = creerPreparationVide();
    }
    return this.etat.preparations[cle];
  }

  prixPiece(genre: GenreVehicule, id: string, cat: CategoriePiece, niveau: number): number {
    if (this.illimite) return 0;
    const prep = this.preparation(genre, id);
    const n = niv(niveau);
    if (n <= (prep.debloque[cat] ?? 0)) return 0;
    const spec = CATEGORIES_PIECES.find((c) => c.id === cat);
    if (!spec) return 0;
    const brut = spec.prix[n];
    return remiser(genre === "moto" ? Math.round((brut * FACTEUR_PRIX_MOTO) / 50) * 50 : brut, this.tarif);
  }

  acheterPiece(genre: GenreVehicule, id: string, cat: CategoriePiece, niveau: number): { ok: boolean; raison?: string } {
    const prep = this.preparation(genre, id);
    const n = niv(niveau);
    const cout = this.prixPiece(genre, id, cat, n);
    if (cout > 0 && !this.depenser(cout)) {
      return { ok: false, raison: `Crédits insuffisants (${cout.toLocaleString("fr-FR")} € requis)` };
    }
    prep.pieces[cat] = n;
    if (n > (prep.debloque[cat] ?? 0)) prep.debloque[cat] = n;
    this.sauver();
    return { ok: true };
  }

  /** Achète et monte un train de pneus neufs ; le jeu démonté part au râtelier tant qu'il lui reste de la gomme. */
  acheterPneus(f: FicheVoiture, monte: Monte, tarif = 1): { ok: boolean; raison?: string } {
    if (!typesPour(f).includes(monte.type) || !gammesDe(monte.type).includes(monte.gamme)) return { ok: false, raison: "Pneu indisponible dans cette taille" };
    const cout = this.illimite ? 0 : remiser(prixTrain(f, monte), tarif);
    if (cout > 0 && !this.depenser(cout)) return { ok: false, raison: `Crédits insuffisants (${cout.toLocaleString("fr-FR")} € requis)` };
    this.changerJeu(f.id, { monte: { ...monte }, use: 0 }); return { ok: true };
  }
  /** Remonte un jeu du râtelier (`i`), contre le montage. */
  remonterPneus(f: FicheVoiture, i: number): { ok: boolean; raison?: string } {
    const prep = this.preparation("voiture", f.id), j = prep.jeux?.[i]; if (!j) return { ok: false, raison: "Jeu introuvable" };
    const cout = this.illimite ? 0 : 4 * MONTAGE; if (cout > 0 && !this.depenser(cout)) return { ok: false, raison: `Crédits insuffisants (${cout} € requis)` };
    prep.jeux!.splice(i, 1); this.changerJeu(f.id, j); return { ok: true };
  }
  /** Jette un jeu du râtelier pour faire de la place. */
  jeterPneus(id: string, i: number) { const l = this.preparation("voiture", id).jeux; if (!l?.[i]) return; l.splice(i, 1); this.sauver(); }
  private changerJeu(id: string, j: JeuPneus) {
    const prep = this.preparation("voiture", id), c = this.carnet("voiture", id), jeux = prep.jeux ??= [];
    if (!c.creve && c.use.pneus < 0.9 && (this.illimite ? !jeux.some((k) => memeMonte(k.monte, prep.monte)) : true)) { if (jeux.length < RATELIER) jeux.push({ ...(prep.monte ? { monte: prep.monte } : {}), use: c.use.pneus }); }
    if (j.monte) prep.monte = j.monte; else delete prep.monte;
    prep.pieces.pneus = 0; c.use.pneus = j.use; delete c.creve; this.sauver();
  }

  /** La voiture a-t-elle la conduite autonome ? Achetée, ou offerte en bac à sable. */
  autonomeAcquise(id: string) { return MODELES_AUTONOMES.has(id) && (this.illimite || this.preparation("voiture", id).autonome === true); }
  acheterAutonome(id: string): { ok: boolean; raison?: string } {
    if (!MODELES_AUTONOMES.has(id)) return { ok: false, raison: "Ce véhicule ne propose pas cette option" };
    if (this.autonomeAcquise(id)) return { ok: true };
    const prix = remiser(PRIX_CONDUITE_AUTO, this.tarif);
    if (!this.depenser(prix)) return { ok: false, raison: `Crédits insuffisants (${prix.toLocaleString("fr-FR")} €)` };
    this.preparation("voiture", id).autonome = true; this.sauver();
    return { ok: true };
  }

  ethanolAcquis(id: string) { return this.illimite || this.preparation("voiture", id).ethanolAchete === true; }
  /** Monte le boîtier éthanol, ou le retire sans frais. */
  reglerEthanol(id: string, monter: boolean): { ok: boolean; raison?: string } {
    const f = VOITURES.find((x) => x.id === id)!, p = this.preparation("voiture", id);
    if (monter && !peutConvertir({ genre: "voiture", fiche: f }, this.carnet("voiture", id).annee)) return { ok: false, raison: "Ce véhicule ne peut pas être converti à l'éthanol" };
    if (monter && !this.ethanolAcquis(id)) { const prix = remiser(PRIX_ETHANOL, this.tarif); if (!this.depenser(prix)) return { ok: false, raison: `Crédits insuffisants (${prix.toLocaleString("fr-FR")} €)` }; p.ethanolAchete = true; }
    p.ethanol = monter; this.sauver(); return { ok: true };
  }

  /** Ligne déjà payée, livrée avec la moto, ou de série. */
  ligneAcquise(id: string, l: Echappement | null) { return this.illimite || l === null || l === "serie" || MOTOS.find((m) => m.id === id)?.echappement === l || (this.preparation("moto", id).echappementsAchetes ?? []).includes(l); }
  /** Monte une ligne d'échappement ; `null` rend celle d'origine. Payée une fois, elle se remonte sans frais. */
  reglerEchappement(id: string, l: Echappement | null): { ok: boolean; raison?: string } {
    const p = this.preparation("moto", id);
    if (l !== null && l !== "serie" && !LIGNES_POUR[id]?.includes(l)) return { ok: false, raison: "Cette ligne ne se monte pas sur cette moto" };
    if (l !== null && l !== "serie" && !this.ligneAcquise(id, l)) { const prix = remiser(LIGNES[l].prix, this.tarif); if (!this.depenser(prix)) return { ok: false, raison: `Crédits insuffisants (${prix.toLocaleString("fr-FR")} €)` }; (p.echappementsAchetes ??= []).push(l); }
    if (l === null) delete p.echappement; else p.echappement = l;
    this.sauver(); return { ok: true };
  }

  serviceAcquis(id: string, s: Service) { return this.illimite || (this.preparation("voiture", id).servicesAchetes ?? []).includes(s); }
  /** Pose (et paie la première fois) une livrée de service ; `null` rend la peinture d'avant. */
  poserService(id: string, s: Service | null, fiche: FicheVoiture): { ok: boolean; raison?: string } {
    const p = this.preparation("voiture", id);
    if (s) {
      if (!servicesDe(fiche).includes(s)) return { ok: false, raison: "Livrée réservée à d'autres carrosseries" };
      const prix = remiser(SERVICES[s].prix, this.tarif);
      if (!this.serviceAcquis(id, s)) { if (!this.depenser(prix)) return { ok: false, raison: `Crédits insuffisants (${prix} €)` }; (p.servicesAchetes ??= []).push(s); }
    }
    p.service = s; this.sauver(); return { ok: true };
  }
  /** Le décor complet est-il déjà payé, pièce par pièce ou d'un bloc ? */
  livreeAcquise(genre: GenreVehicule, id: string, l: Livree) {
    const p = this.preparation(genre, id); return p.couleursAchetees.includes(l.couleur) && p.accentsAchetes.includes(l.accent) && p.jantesAchetees.includes(l.jantes);
  }
  acheterLivree(genre: GenreVehicule, id: string, l: Livree): { ok: boolean; raison?: string } {
    const p = this.preparation(genre, id), prix = remiser(PRIX_LIVREE, this.tarif);
    if (!this.livreeAcquise(genre, id, l)) {
      if (!this.depenser(prix)) return { ok: false, raison: `Crédits insuffisants (${prix} €)` };
      for (const [liste, v] of [[p.couleursAchetees, l.couleur], [p.accentsAchetes, l.accent], [p.jantesAchetees, l.jantes]] as const) if (!liste.includes(v)) liste.push(v);
    }
    p.couleur = l.couleur; p.accent = l.accent; p.jantes = l.jantes; this.sauver();
    return { ok: true };
  }

  acheterVisuel(
    genre: GenreVehicule,
    id: string,
    champ: "couleur" | "jantes" | "accent" | "aileron",
    valeur: number | boolean | "aucun" | null,
  ): { ok: boolean; raison?: string } {
    const prep = this.preparation(genre, id);
    if (champ === "couleur") {
      if (valeur === null) { prep.couleur = null; prep.service = null; this.sauver(); return { ok: true }; }
      if (typeof valeur !== "number") return { ok: false, raison: "Couleur invalide" };
      if (!prep.couleursAchetees.includes(valeur)) {
        if (!this.depenser(remiser(PRIX_PEINTURE, this.tarif))) return { ok: false, raison: `Crédits insuffisants (${remiser(PRIX_PEINTURE, this.tarif)} €)` };
        prep.couleursAchetees.push(valeur);
      }
      prep.couleur = valeur; prep.service = null;
    } else if (champ === "jantes") {
      if (valeur === null) { prep.jantes = null; this.sauver(); return { ok: true }; }
      if (typeof valeur !== "number") return { ok: false, raison: "Teinte invalide" };
      if (!prep.jantesAchetees.includes(valeur)) {
        if (!this.depenser(remiser(PRIX_JANTES, this.tarif))) return { ok: false, raison: `Crédits insuffisants (${remiser(PRIX_JANTES, this.tarif)} €)` };
        prep.jantesAchetees.push(valeur);
      }
      prep.jantes = valeur;
    } else if (champ === "accent") {
      if (valeur === null || valeur === "aucun") { prep.accent = valeur; this.sauver(); return { ok: true }; }
      if (typeof valeur !== "number") return { ok: false, raison: "Teinte invalide" };
      if (!prep.accentsAchetes.includes(valeur)) {
        if (!this.depenser(remiser(PRIX_ACCENT, this.tarif))) return { ok: false, raison: `Crédits insuffisants (${remiser(PRIX_ACCENT, this.tarif)} €)` };
        prep.accentsAchetes.push(valeur);
      }
      prep.accent = valeur; prep.service = null;
    } else if (champ === "aileron") {
      if (valeur === true && !prep.aileronAchete) {
        if (!this.depenser(remiser(PRIX_AILERON, this.tarif))) return { ok: false, raison: `Crédits insuffisants (${remiser(PRIX_AILERON, this.tarif)} €)` };
        prep.aileronAchete = true;
      }
      prep.aileron = valeur === null ? null : Boolean(valeur);
    }
    this.sauver();
    return { ok: true };
  }

  reinitialiserVehicule(genre: GenreVehicule, id: string) {
    const prep = this.preparation(genre, id);
    prep.pieces = { moteur: 0, turbo: 0, transmission: 0, poids: 0, pneus: 0, freins: 0, chassis: 0, emport: 0 };
    prep.couleur = null;
    prep.jantes = null;
    prep.accent = null;
    prep.aileron = null;
    this.sauver();
  }
}
