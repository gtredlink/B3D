// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Circulation : piste d'essai (Trafic) et vraies cartes (TraficReseau). */
import type { Blessure } from "./blessures.ts";
import { ALLURE_BARRIERE, partPlateforme } from "./carte/explo/peages.ts";
import { filesSeules, estRueUrbaine, voieLente, voiesParSens } from "./carte/largeurs.ts";
import { type Obstacle, testerObstacle } from "./chocs.ts";
import { limiteEn, limiteLegale } from "./carte/limites.ts";
import { abscisse, CHERCHE_MAX, chemin, coin, CONSTAT_MAX, DEHORS_MAX, descendra, esquiver, gaucheExposee, lenteurDe, lieu, longer, OUBLI_CONSTAT, palierChoc, perimetre, pivoter, portieres, regard, sensVers, TOUR, vers, versCaisse, versMonde, type Constat, type Dehors, type Menace, type Phase } from "./constatPnj.ts";
import { gravite } from "./secoursReels.ts";
import type { Temoignage } from "./responsabilite.ts";
import { etatFeu, RECUL_LIGNE, type EtatFeu, type FeuxNoeud } from "./carte/feux.ts";
import type { TronconRoute } from "./carte/types.ts";
import { COIN_AUTO, COIN_CARRE, COIN_MOTO, contactBoites, heurter, type Contact2D, type Corps } from "./physique/collisions.ts";

export type CallbackChocUsagers = (a: Usager, b: Usager, c: Contact2D, vn: number) => void;
import { G, borne } from "./physique/maths.ts";
import { equipementDe } from "./physique/regulateur.ts";
import type { Vehicule } from "./physique/vehicule.ts";
import { MOTOS } from "./motos.ts";
import { VOITURES } from "./voitures.ts";
import { LONGUEUR, PISTE, projeter, surPiste } from "./piste.ts";

export interface Gabarit { nom: string; modele: string; part: number; lourd?: boolean; L: number; l: number; h: number; m: number; vmax: number; accel: number;
  /** Véhicule du catalogue repris tel quel : voiture, ou moto si `deux`. */
  fiche?: string; deux?: boolean;
  /** Cycliste : jamais tiré au sort, il a ses propres places (`TraficReseau.cyclistes`). */
  velo?: boolean;
  /** Voiture-radar : jamais tirée au sort, elle a sa propre place (`TraficReseau.voituresRadar`). */
  radar?: boolean;
  /** Puissance maximale, W : elle borne l'accélération dès que l'allure monte, et l'allure des lourds en côte. */
  puissance: number;
  /** Enseigne sur le toit et livrée de taxi. */
  taxi?: boolean;
  /** Toujours à sa couleur de catalogue. */
  livree?: boolean }
/** Puissance maximale d'une fiche, W. */
const watts = (f: { couple: readonly (readonly number[])[] }) => f.couple.reduce((m, [t, n]) => Math.max(m, (n * t * Math.PI) / 30), 0);
/** Voiture du catalogue mise dans la circulation. */
const auto = (id: string, part: number, vmax = 25, accel = 1.9, taxi = false): Gabarit => {
  const f = VOITURES.find((v) => v.id === id)!;
  return { nom: taxi ? "un taxi" : `une ${f.nom}`, modele: f.visuel.carrosserie, taxi, part, L: f.longueur, l: f.largeur, h: f.visuel.hauteur, m: f.masse + 80, vmax, accel, fiche: id, puissance: watts(f) };
};
/** Moto du catalogue et son pilote. */
const deuxRoues = (id: string, part: number, accel = 2.8): Gabarit => {
  const f = MOTOS.find((m) => m.id === id)!;
  return { nom: `une ${f.nom}`, modele: "moto", part, L: +(f.empattement + 0.62).toFixed(2), l: 0.8, h: 1.55, m: f.masse + f.pilote, vmax: 26, accel, fiche: id, deux: true, puissance: watts(f) };
};
export const TYPES: Gabarit[] = [
  // Voitures : toutes viennent du catalogue, telles qu'on peut les conduire. Les courantes d'abord ; anciennes et sportives de loin en loin, exclusives ou très chères : moins d'une sur cent (test « on croise surtout »).
  auto("citadine", 10, 23, 1.6), auto("mistral", 10, 25, 1.8), auto("swift", 7, 23, 1.6), auto("luciole", 7, 23, 1.6), auto("mirabelle", 10, 23, 1.6), auto("estuaire", 9, 25, 1.8), auto("estu2_12", 5, 25, 1.8), auto("estu2_15d", 3, 25, 1.8), auto("estu2_sw", 2, 24, 1.8), auto("estu3_12", 4, 25, 1.8), auto("estu3_15d", 2, 25, 1.8), auto("estu3_sw", 1, 24, 1.8), auto("estu3_hr180", 1, 25, 1.8), auto("estu3_elec", 1, 24, 1.8), auto("estu2_s270", 0.3, 28, 2.6), auto("arceau_200", 0.5, 27, 2.4), auto("belvedere", 8, 25, 1.8), auto("pastille", 8, 23, 1.6), auto("codru", 8, 23, 1.6), auto("versant", 8, 25, 1.7), auto("plai", 8, 24, 1.6), auto("biglia", 7, 22, 1.4), auto("rainette", 5, 21, 1.3), auto("noisette", 6, 22, 1.4), auto("colibri", 4), auto("libellule", 3, 23), auto("puce", 2, 22, 1.4), auto("s16", 1.5), auto("grenadine16", 1), auto("griffe19", 1), auto("tarn1800", 1), auto("tarn16s", 0.8, 25, 2.0), auto("tarn28", 0.7, 26, 2.2), auto("chamois", 0.6, 22, 1.5),
  auto("griffe2_14", 1, 24, 1.6), auto("griffe2_14d", 1, 24, 1.6), auto("tarn7_16d", 2, 25, 1.7), auto("tarn7_10", 1.5, 25, 1.8), auto("tarn7_20da", 0.8, 26, 2.0), auto("gti7", 1, 26, 2.2), auto("tarn7_x", 0.05, 28, 2.7), auto("tarn32", 0.5, 27, 2.5), auto("gti", 0.8, 27, 2.6), auto("shizuku", 1.5), auto("shizuku_r", 0.5), auto("ambassade", 4), auto("berline_l6", 4, 27, 2.2), auto("eclair_sr", 4, 26, 2.4), auto("arc_perf", 0.6, 27, 2.6), auto("quadri", 0.35, 28, 2.6), auto("altair", 0.4, 28, 2.6),
  auto("farallon_a", 1.2, 25, 1.9), auto("farallon", 0.8, 25, 1.9), auto("farallon_hr", 0.6, 26, 2.1),
  auto("boxer1_t", 0.02, 28, 2.6), auto("boxer1_s", 0.01, 28, 2.6), auto("boxer1_rs", 0.01, 28, 2.6),
  auto("boxer2_30", 0.05, 28, 2.6), auto("boxer2_32", 0.05, 28, 2.6), auto("boxer2_t", 0.02, 28, 2.6),
  auto("boxer3_c", 0.04, 28, 2.6), auto("boxer3_rs", 0.01, 28, 2.6), auto("boxer3_t", 0.01, 28, 2.6),
  auto("boxer4_c", 0.04, 28, 2.6), auto("boxer4_rs", 0.01, 28, 2.6), auto("boxer4_t", 0.02, 28, 2.6), auto("boxer4_clubt", 0.01, 28, 2.6),
  auto("boxer5_c", 0.1, 28, 2.6), auto("boxer5_club", 0.02, 28, 2.6), auto("boxer5_t", 0.04, 28, 2.6), auto("boxer5_clubt", 0.01, 28, 2.6),
  auto("boxer6_c", 0.1, 28, 2.6), auto("boxer6_s", 0.08, 28, 2.6), auto("boxer6_sa", 0.08, 28, 2.6), auto("boxer6_club", 0.02, 28, 2.6), auto("boxer6_t", 0.04, 28, 2.6),
  auto("boxer7_s", 0.1, 28, 2.6), auto("boxer7_sa", 0.1, 28, 2.6), auto("boxer7_s2", 0.1, 28, 2.6), auto("boxer7_club", 0.03, 28, 2.6), auto("boxer7_clubt", 0.01, 28, 2.6),
  auto("crotale1", 0.03, 28, 2.6), auto("crotale2", 0.04, 28, 2.6), auto("crotale3", 0.04, 28, 2.6), auto("crotale4", 0.03, 28, 2.6), auto("crotale4_piste", 0.01, 28, 2.6), auto("crotale5", 0.03, 28, 2.6), auto("crotale5_piste", 0.01, 28, 2.6), auto("kanade", 0.01, 28, 2.6), auto("kanade_piste", 0.01, 28, 2.6),
  auto("boxer8_c", 0.1, 28, 2.6), auto("boxer8_s", 0.1, 28, 2.6), auto("boxer8_gts", 0.06, 28, 2.6), auto("boxer8_club", 0.03, 28, 2.6), auto("boxer8_ts", 0.04, 28, 2.6),
  auto("yamaneko", 7), auto("massif", 6), auto("nordmark", 2, 25, 2.0), auto("eclair_y", 4, 26, 2.2), auto("foudre_x", 0.3, 27, 2.4), auto("fjord", 5), auto("abisko", 0.5, 27, 2.4), auto("tribu", 5, 24, 1.5), auto("avant_rs", 0.35, 28, 2.6),
  auto("facteur", 6, 23, 1.4), auto("atelier", 5, 22, 1.3), auto("baroudeur", 1, 25, 2), auto("mulet", 2, 23, 1.4), auto("4x4", 2, 23, 1.6),
  auto("berlinette250", 0.4, 28, 2.7), auto("clairiere", 2, 25, 1.9), auto("grelot", 2, 23, 1.6), auto("genette", 4, 24, 1.6), auto("lucane", 3, 25, 1.9), auto("mugur", 3, 23, 1.5), auto("tison", 4, 25, 1.9), auto("braise", 0.8, 26, 2.3), auto("embrun", 1.6, 25, 1.8), auto("dorade", 0.9, 23, 1.7), auto("otarie", 0.6, 26, 2.2), auto("comete", 1.6, 25, 2.0), auto("iris", 0.8, 25, 2.0), auto("esker", 0.9, 24, 1.8), auto("solvik", 0.35, 24, 1.7), auto("fleuret430", 0.08, 29, 3.0), auto("sylphe", 0.2, 26, 2.3), auto("alcyon", 0.12, 28, 2.8), auto("bramwell_s", 0.08, 29, 2.9), auto("belgrave", 0.1, 28, 2.8), auto("tirreno_s", 0.08, 28, 2.7), auto("sirio_v6", 0.04, 30, 3.0), auto("mx", 2, 26, 2.2), auto("brise", 0.8, 26, 2.2), auto("brise_rf", 0.5, 26, 2.2), auto("sorano2000", 0.08, 28, 2.5), auto("coupe", 2, 27, 2.4), auto("isar343", 0.6, 28, 2.7), auto("isar321", 0.5, 28, 2.6), auto("kitsune_240", 0.15, 26, 2.2), auto("gt3rs", 0.2, 29, 3), auto("heritage", 0.15, 28, 2.8), auto("belcanto", 0.08, 29, 3), auto("cantata", 0.02, 28, 2.7), auto("selkie42", 0.08, 27, 2.5), auto("ravenscar", 0.15, 28, 2.8), auto("selkie_r", 0.2, 29, 2.9), auto("maelstrom", 0.02, 29, 2.8),
  // Hybrides : courantes en ville, et la plupart des taxis.
  auto("kotori", 6, 24, 1.8), auto("hayama", 5), auto("minato", 3), auto("shizuku2", 2, 24, 1.7), auto("shizuku3", 3, 25, 1.8), auto("kazoku", 2, 24, 1.7),
  auto("minato", 2, 25, 1.8, true), auto("shizuku2", 0.8, 24, 1.7, true), auto("shizuku3", 1.4, 25, 1.8, true), auto("shizuku", 0.3, 25, 1.8, true), auto("kazoku", 1, 24, 1.7, true), auto("taxi_diesel", 0.8, 25, 1.9, true), auto("taxi_elec", 0.8, 25, 1.9, true),
  // Utilitaires et lourds, sans équivalent à conduire
  { nom: "un fourgon", modele: "fourgon", part: 5, L: 5.4, l: 1.98, h: 2.4, m: 2300, vmax: 22, accel: 1.2, puissance: 96e3 },
  { nom: "un camion", modele: "porteur", part: 4, L: 7.6, l: 2.35, h: 3.1, m: 8500, vmax: 19, accel: 0.7, puissance: 162e3, lourd: true },
  { nom: "un bus", modele: "bus", part: 3, L: 10.6, l: 2.5, h: 3.05, m: 11500, vmax: 18, accel: 0.8, puissance: 210e3, lourd: true },
  { nom: "un camping-car", modele: "campingcar", part: 2, L: 6.6, l: 2.25, h: 2.9, m: 3400, vmax: 20, accel: 0.9, puissance: 103e3 },
  deuxRoues("mesange_mt", 1.4), deuxRoues("mesange_mt14", 0.9), deuxRoues("mesange_mt25", 0.7), deuxRoues("nagare560", 4, 2.3), deuxRoues("milan900", 3.5, 3.0), deuxRoues("courlis500", 3, 2.2), deuxRoues("luchs1200", 1.5, 2.9), deuxRoues("chamois1200", 3), deuxRoues("mono125", 3, 1.8), deuxRoues("alouette350", 2, 2), deuxRoues("gt", 2), deuxRoues("supersport600", 2, 3.2), deuxRoues("renard390", 1.0, 2.3), deuxRoues("gipfel990", 0.25, 2.8), deuxRoues("loup1290", 0.1, 3.2),
  deuxRoues("tiercelet650", 1.8, 2.9), deuxRoues("tiercelet650_24", 1.2, 2.9), deuxRoues("sterne800", 2, 2.7), deuxRoues("fulmar800", 0.8, 2.7), deuxRoues("lutin125", 0.7, 1.5), deuxRoues("sapajou125", 0.4, 1.4), deuxRoues("cormoran750", 0.05, 3.0), deuxRoues("albatros1100", 0.05, 3.2), deuxRoues("burle_rs", 0.05, 3.0), deuxRoues("burle_ss", 0.05, 2.9),
  // Tournées de livraison du réseau BD : peu courantes, l'ancienne fourgonnette encore moins.
  { ...auto("emissaire", 3, 24, 1.5), nom: "un fourgon BD", livree: true }, { ...auto("emissaire_elec", 2, 24, 1.6), nom: "un fourgon BD électrique", livree: true }, { ...auto("musette", 0.6, 21, 1.1), nom: "une vieille fourgonnette BD", livree: true },
  // Vus seulement sur le circuit (`traficCircuit.ts`) : jamais tirés sur route.
  auto("zephyr_r", 0, 28, 2.8), auto("m4", 0, 28, 2.8), auto("rallye", 0, 28, 2.8), auto("stingray", 0, 28, 2.8), auto("supercar", 0, 28, 2.8), auto("kitsune_370", 0, 28, 2.8), auto("kaminari", 0, 28, 2.8), auto("godai34", 0, 28, 2.8),
  // Voitures-radars : les modèles les plus courants, à deux boîtiers près.
  ...["mistral", "estuaire", "codru", "plai"].map((id) => ({ ...auto(id, 0, 25, 1.7), radar: true })),
  { nom: "un cycliste", modele: "velo", part: 0, L: 1.75, l: 0.55, h: 1.75, m: 84, vmax: 7, accel: 0.9, puissance: 330, deux: true, velo: true },
  deuxRoues("sportive", 0, 3.2), deuxRoues("triple", 0, 3.2), deuxRoues("panigale_v4", 0, 3.2), deuxRoues("roadster", 0, 3.2), deuxRoues("hayase900", 0, 3.2), deuxRoues("hyper950", 0, 3.2),
];
/** Vitesse de pointe hors piste, m/s : chacun suit la limite de la route, sauf les véhicules lourds. */
const VMAX_ROUTE = TYPES.map((g) => (g.velo ? 7 : g.lourd ? 25 : g.modele === "campingcar" ? 30 : Math.min(g.accel >= 2.4 ? 45 : 40, g.vmax * 1.6)));
/** De 0 (familiale, utilitaire) à 1 (sportive) : ce que la voiture dit de son conducteur. */
const SPORT = TYPES.map((g) => (g.lourd || g.velo ? 0 : Math.max(0, Math.min(1, (g.accel - 1.7) / 1.1))));
/** Traînée et roulement, m/s² à l'allure `v`. */
const resistance = (g: Gabarit, v: number) => (0.6 * (g.deux ? 0.6 : g.lourd ? 0.62 * g.l * g.h : 0.32 * g.l * g.h) * v * v) / g.m + 0.1;
/** Un camion roule à vide ou plein : de 6,4 à 11,9 t selon l'usager (`douceur`, tirée au hasard entre 0,8 et 1,25). */
export const chargeUsager = (type: number, douceur: number) => (TYPES[type].modele === "porteur" ? 0.75 + 0.65 * borne((douceur - 0.8) / 0.45, 0, 1) : 1);
/**
 * Accélération dont un usager dispose, m/s² : son véhicule d'abord (puissance, masse, air, pente), son pied ensuite. `douceur` autour de 1 :
 * un conducteur ordinaire n'emploie que la moitié de la puissance sur le plat, un pressé les trois quarts, un poids lourd presque tout.
 */
export function pousse(type: number, v: number, douceur: number, pente: number, charge = 1): number {
  const g = TYPES[type], plein = (0.85 * g.puissance) / (g.m * charge * Math.max(v, 3)), pied = g.lourd ? 0.9 : borne(0.5 * douceur ** 1.7, 0.28, 0.95), perte = resistance(g, v) + G * Math.max(-0.05, pente);
  // En côte, on appuie davantage : le véhicule reste la limite, pas le pied.
  return Math.min(Math.max(plein * pied, Math.min(plein * 0.9, perte + 0.35 * douceur)), plein) - perte;
}
/**
 * Conducteurs de la vraie vie. `hate` : rapport à la limitation ; `distance` : temps gardé derrière le précédent, s ; `nerf` : franchise des
 * accélérations et des freinages ; `double` : à partir de quelle part de son allure il double un plus lent ; `gauche` : part de la vie passée à gauche
 * quand il y a deux files ; `part` : présence, `sport` : attrait des voitures sportives sur ce genre de conducteur.
 */
export const CONDUCTEURS = {
  flaneur: { part: 9, sport: -0.75, hate: [0.72, 0.86], distance: [1.7, 2.6], nerf: [0.7, 0.9], double: 0.6, gauche: 0 },
  tranquille: { part: 26, sport: -0.4, hate: [0.92, 0.99], distance: [1.6, 2.2], nerf: [0.8, 1], double: 0.8, gauche: 0.05 },
  ordinaire: { part: 45, sport: 0, hate: [0.98, 1.05], distance: [1.2, 1.9], nerf: [0.9, 1.15], double: 0.88, gauche: 0.15 },
  presse: { part: 16, sport: 1.6, hate: [1.12, 1.24], distance: [0.75, 1.1], nerf: [1.1, 1.3], double: 0.96, gauche: 0.6 },
  sportif: { part: 4, sport: 7, hate: [1.2, 1.34], distance: [0.8, 1.2], nerf: [1.25, 1.45], double: 0.97, gauche: 0.6 },
} as const;
export type Conducteur = keyof typeof CONDUCTEURS;
/**
 * Voie de gauche : en combien de temps un conducteur remarque le joueur qui arrive derrière lui, s. `dv` : écart de vitesse, m/s ; `rear` : son caractère, de 0 à 1.
 * Un peu plus vite que lui, il prend son temps ; nettement plus vite, il se décide mais oblige souvent à freiner ; bien plus vite, il ne voit rien venir
 * tant qu'on n'a pas ralenti, même en pleins phares. `Infinity` : ne se rangera pas.
 */
export function delaiRetro(dv: number, ecart: number, appel: boolean, rear: number, squatte = false): number {
  if (rear > SOURD || dv < -1.5) return Infinity;
  if (dv > 11) return appel && rear < 0.1 && ecart < 110 ? 1.2 : Infinity;
  const vif = dv > 4; if (ecart > (appel ? 60 : vif ? 55 : 24) || (!appel && rear > TETU)) return Infinity;
  return appel ? (vif ? 1.5 : 2.2) + 3.8 * rear + (squatte ? 0.6 : 0) : ((vif ? 4.5 : 7) + (vif ? 8 : 12) * rear) * (squatte ? 3 : 1);
}
/** Au-delà, il ne se range que si on le lui demande aux phares. */
const TETU = 0.8;
/** Au-delà, dur de la feuille : il reste à gauche quoi qu'on fasse. */
export const SOURD = 0.95;
/** Un appel de phares bref reste en tête quelques secondes. */
const MEMOIRE_APPEL = 2.5;
/** Nombre de teintes proposées par modèle ; la palette est dans modeleVoiture.ts. */
export const NB_TEINTES = 12;
const VELO = TYPES.findIndex((g) => g.velo), RADARS_ROULANTS = TYPES.flatMap((g, i) => (g.radar ? [i] : []));
const CUMUL = (() => { let s = 0; return TYPES.map((g) => (s += g.part)); })();
/** Tire un modèle selon sa présence dans la circulation. */
const tirerType = (a: number) => { const x = a * CUMUL[CUMUL.length - 1], i = CUMUL.findIndex((c) => x < c); return i < 0 ? 0 : i; };
const VOIE = 2.25;

export interface Usager extends Corps {
  type: number; teinte: number;
  /** Nom donné dans les messages, si le véhicule ne vient pas de `TYPES` (kart). */
  nom?: string;
  sens: 1 | -1; s: number; d: number; vit: number;
  freine: boolean; klaxon: number; bloque: number; deport: boolean;
  /** Accidenté qui dégage le carrefour : où il va se ranger, null s'il reste là. */ range?: { x: number; z: number; reste: number } | null;
  /** Trop abîmé pour rouler : il reste où il est jusqu'à son enlèvement. */ immobile?: boolean;
  /** Secours réels (`secoursReels.ts`) : pris en charge, il ne disparaît plus de lui-même ; vitesse encaissée la plus forte (m/s) ; posé sur une dépanneuse, place où le dessiner. */
  suivi?: boolean; choc?: number; /** État de qui conduit après le choc. */ blessure?: Blessure; porte?: { x: number; z: number; cap: number; /** Camion qui la porte, part déjà sur son plateau (0 à 1) et recul derrière son milieu, m. */ sur: Usager; pose: number; recule: number; envers: boolean; h: number; tangage: number };
  /** Accroché puis reparti : il garde ses bosses. */ cabosse?: boolean;
  /** Petit choc en cours de constat (`constatPnj.ts`), et conducteur descendu voir. */ constat?: Constat; dehors?: Dehors;
  /** Véhicule de secours à l'arrêt ou au travail, conduit à part. `cede` : où s'arrête qui vient en face pendant qu'il passe l'accident. */ secours?: boolean; cede?: { x: number; z: number; cap: number };
  /** Secondes depuis un accident ; 0 = roule normalement. */
  libre: number;
  /** Altitude de la chaussée suivie : distingue qui passe sur un pont de qui passe dessous. */
  y?: number;
  /** Roule sur un ouvrage. */
  pont?: boolean;
  /** Secondes avant l'enlèvement de l'épave : une à deux minutes au premier choc, deux minutes pleines à chaque nouveau choc. */
  epave?: number;
  tour: number;
  biais: number; // rad, nez tourné pendant un écart
  /** Pneus qui glissent (0 à 1) : fumée et traces. `lacet` : nez en travers pendant une virgule, rad. */
  glisse?: number; lacet?: number;
  /** Piste : marche arrière en cours pour se donner de quoi braquer, mètres restants. */
  recul?: number;
  /** Roues avant (rad, positif à droite), déduites du virage réellement décrit ; repères de la dernière mesure. */
  braquage?: number; capVu?: number; tourVu?: number;
  /** -1 à gauche, 1 à droite, 0 éteint. */
  clignotant: -1 | 0 | 1;
  /** Deux-roues effleuré qui vacille : depuis quand (s), vitesse du coup (m/s), ampleur (rad). */
  ecart?: { t: number; vn: number; a: number };
  /** Arrêté derrière un obstacle : feux de détresse. */
  detresse?: boolean;
  /** Voiture retournée par un choc violent : angle, vitesse de rotation, hauteur et vitesse verticale. */
  vol?: { roulis: number; w: number; y: number; vy: number; face?: number; coup?: number };
}

/** Il ne repartira pas tout de suite : épave, ou garé après un petit choc. On le contourne. */
const enPanne = (o: Usager) => o.libre > 0 || o.constat?.arrete === true;
/** Écart d'altitude au-delà duquel deux véhicules ne sont pas sur la même chaussée, m. */
export const ETAGE = 2.5;
/** Un deux-roues effleuré vacille mais reste debout : jamais par terre sous 5 km/h d'impact, de plus en plus souvent ensuite, à coup sûr dès 13 km/h. */
export const chanceChute = (vn: number) => borne((vn * 3.6 - 5) / 8, 0, 1);
/** Vrai s'il encaisse ce choc. Un même contact ne se rejoue pas à chaque image : tant qu'il dure, seul un coup plus fort compte. */
export function tientDebout(o: Usager, vn: number, alea: () => number = Math.random): boolean {
  const T = TYPES[o.type]; if (o.nom || (!T?.deux && !T?.velo) || o.libre > 0) return false;
  const e = o.ecart; if (e && e.t < 0.6 && vn <= e.vn) { e.t = Math.min(e.t, 0.3); return true; }
  // Un contact qui forcit ne tire que le risque en plus : sinon les petits coups s'ajoutaient jusqu'à la chute certaine.
  const deja = e && e.t < 0.6 ? chanceChute(e.vn) : 0;
  if (alea() < (deja < 1 ? (chanceChute(vn) - deja) / (1 - deja) : 1)) { o.ecart = undefined; return false; }
  o.ecart = { t: 0, vn, a: borne(0.07 + vn * 0.06, 0, 0.26) * (alea() < 0.5 ? -1 : 1) }; o.vit *= 0.9;
  return true;
}
/** Roulis ajouté par un écart (rad) : deux ou trois balancements, puis il se rattrape. */
export const ballant = (o: Usager) => (o.ecart ? o.ecart.a * Math.sin(7 * o.ecart.t) * Math.exp(-1.8 * o.ecart.t) : 0);
export const rattraper = (usagers: readonly Usager[], dt: number) => { for (const o of usagers) if (o.ecart && (o.ecart.t += dt) > 3) o.ecart = undefined; };

/** Chocs entre usagers : franc, il les envoie en glissade ; au pas, il les arrête. */
export function heurterUsagers(usagers: Usager[], liberer: (o: Usager) => void, onChoc?: CallbackChocUsagers, tolere?: (i: number, k: number) => boolean, froler?: (i: number, k: number) => void, doux = 1.2, /** Route : vrai si celui-ci encaisse et garde le volant. */ encaisse?: (o: Usager, vn: number, c: Contact2D, autre: Usager) => boolean) {
  for (let i = 0; i < usagers.length; i++) for (let k = i + 1; k < usagers.length; k++) {
    const a = usagers[i], b = usagers[k];
    if (Math.hypot(a.x - b.x, a.z - b.z) > a.dL + b.dL + a.dl + b.dl + 0.5 || (!a.pont !== !b.pont && Math.abs((a.y ?? 0) - (b.y ?? 0)) > ETAGE) || tolere?.(i, k)) continue;
    const c = contactBoites(a, b);
    if (!c) continue;
    if (froler) { // circuit : chacun juge ce que lui a subi, une touchette sans gravité n'arrête personne
      const ux = a.vx, uz = a.vz, wx = b.vx, wz = b.vz, vn = heurter(a, b, c), grave = (o: Usager, dv: number) => (TYPES[o.type].deux ? vn > 1.2 && !tientDebout(o, vn) : dv > doux);
      if (!a.libre && grave(a, Math.hypot(a.vx - ux, a.vz - uz))) liberer(a); if (!b.libre && grave(b, Math.hypot(b.vx - wx, b.vz - wz))) liberer(b);
      if (!a.libre || !b.libre) froler(i, k); if (vn > 0.8) onChoc?.(a, b, c, vn); continue;
    }
    const vn = heurter(a, b, c);
    if (vn > 0.4 || a.libre > 0 || b.libre > 0) {
      // Une épave déjà immobile qu'on effleure garde son heure : relibérée à chaque contact, la dépanneuse ne finissait jamais.
      if ((vn > 0.4 || !a.libre) && !encaisse?.(a, vn, c, b) && !tientDebout(a, vn)) liberer(a);
      if ((vn > 0.4 || !b.libre) && !encaisse?.(b, vn, c, a) && !tientDebout(b, vn)) liberer(b);
      if (vn > 0.8) onChoc?.(a, b, c, vn);
    }
    else {
      // Accrochés l'un derrière l'autre : celui de devant se dégage, sinon aucun des deux n'irait se ranger.
      const lo = a.constat || b.constat ? (b.x - a.x) * Math.sin(a.cap) - (b.z - a.z) * Math.cos(a.cap) : 0, file = lo !== 0 && Math.cos(a.cap - b.cap) > 0.8;
      if (!file || lo > 0) a.vit = Math.min(a.vit, 0.4);
      if (!file || lo < 0) b.vit = Math.min(b.vit, 0.4);
    }
  }
}

/**
 * Un accidenté ne suit plus sa route : il descend un talus ou glisse dans une pente. Son altitude est relue sur le terrain, sinon les chocs le croient
 * resté là-haut et on lui passe au travers. Un deux-roues couché tient plus de place que debout. À appeler avant les chocs.
 */
export function poserEpaves(usagers: readonly Usager[], sol: (x: number, z: number, y?: number) => number, x: number, z: number) {
  for (const o of usagers) {
    const T = TYPES[o.type]; if (T?.deux) o.dl = o.libre > 0 ? Math.max(T.l / 2, COUCHE) : T.l / 2;
    if (o.libre > 0 && o.y !== undefined && Math.abs(o.x - x) < 120 && Math.abs(o.z - z) < 120) o.y = sol(o.x, o.z, o.y + 0.5);
  }
}
/** Demi-largeur d'un deux-roues couché, m. */
const COUCHE = 0.55;
/** Demi-hauteur d'une caisse posée au sol selon son roulis : sur ses roues, sur le flanc, sur le toit. */
const portee = (r: number, l: number, h: number) => Math.abs(Math.sin(r)) * l + Math.abs(Math.cos(r)) * h - h;
/** Un usager frappé fort de côté part en tonneau : la tôle accroche, la caisse tourne tant qu'elle glisse en travers. */
export function volerUsager(o: Usager, dt: number) {
  const s = Math.sin(o.cap), c = Math.cos(o.cap), lat = o.vx * c + o.vz * s;
  if (!o.vol) {
    if (o.libre > 0.02 || TYPES[o.type].lourd || TYPES[o.type].deux || Math.abs(lat) < 7.5) return;
    o.immobile = true;
    o.vol = { roulis: 0, w: borne(lat * 0.5, -8, 8), y: 0, vy: Math.min(4, Math.abs(lat) * 0.2) };
  }
  const a = o.vol;
  a.vy -= G * dt; a.y += a.vy * dt; a.roulis += a.w * dt;
  const sol = portee(a.roulis, o.dl, 0.72);
  if (a.y > sol) return;
  // Chaque nouvelle face qui porte sur le sol (flanc, toit) reçoit son coup ; l'affichage le lit puis l'efface.
  const quart = Math.round(a.roulis / (Math.PI / 2));
  if (quart !== a.face && quart % 4 !== 0) a.coup = Math.max(1, -a.vy + Math.abs(a.w) * 0.8);
  a.face = quart;
  a.y = sol; if (a.vy < 0) a.vy *= -0.22;
  // Au sol, la rotation suit la glissade latérale, puis la caisse se couche sur la face la plus proche.
  a.w += borne(lat / 0.95 - a.w, -14 * dt, 14 * dt);
  if (Math.abs(a.w) < 1.6) {
    const face = Math.round(a.roulis / (Math.PI / 2)) * (Math.PI / 2);
    a.roulis += (face - a.roulis) * Math.min(1, 6 * dt); a.w *= Math.exp(-5 * dt);
  }
}

const modulo = (x: number) => ((x % LONGUEUR) + LONGUEUR) % LONGUEUR;
/** Distance vers l'avant, dans le sens de marche. */
const devant = (de: number, a: number, sens: number) => modulo((a - de) * sens);
/** Vitesse de virage confortable, avec anticipation du freinage. Une table par sens. */
const VITESSES = ([1, -1] as const).map((sens) => {
  const n = PISTE.length, v = PISTE.map((p) => Math.sqrt(2.6 / Math.max(1e-4, Math.abs(p.courbure)))), pas = PISTE[1].s;
  for (let t = 0; t < 2 * n; t++) { const i = sens > 0 ? 2 * n - 1 - t : t, a = (i + n) % n, b = (((i + sens) % n) + n) % n; v[a] = Math.min(v[a], Math.sqrt(v[b] ** 2 + 2 * 1.4 * pas)); }
  return v;
});

/** Klaxon : attente avant le premier coup, repos d'un même conducteur, et silence imposé à tous entre deux coups (s). */
/** Avertisseur resté coincé après un choc : durée la plus longue, puis il se tait (s). */
export const KLAXON_COINCE = 30;
const PATIENCE_KLAXON = 7, REPOS_KLAXON = 30, SILENCE_KLAXON = 12;

export const EPAVE_MAX = 120, dureeEpave = (t: number) => 60 + 60 * t;
/** Épaves gardées en même temps au plus : au-delà, les plus anciennes partent dès qu'on ne les voit plus, pour que la circulation continue. */
const EPAVES_MAX = 8;
/**
 * Une voiture accidentée reste sur place une à deux minutes, puis s'en va hors de la vue du joueur (ou devant lui s'il campe à côté).
 * Loin de tout, elle ne sert plus à rien : sa place revient à la circulation.
 */
/** Chocs qui clouent une voiture sur place : radiateur et train avant cèdent les premiers. `z` : point touché, vers l'arrière, en part de demi-longueur. */
export const cloue = (vn: number, z: number) => vn > (z < -0.4 ? 7 : z > 0.7 ? 12 : 9);
function epaveEnlevee(o: Usager, loin: number, vue: boolean, tous: readonly Usager[]): boolean {
  if (loin > 600) return true;
  if (o.epave! < 0) return !vue || o.epave! < -30;
  if (vue || o.libre < 15) return false;
  let n = 0; for (const a of tous) if (a.libre > o.libre) n++;
  let total = 0; for (const a of tous) if (a.libre > 0) total++;
  return total > Math.min(EPAVES_MAX, Math.ceil(tous.length / 3)) && n === 0;
}

export class Trafic {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private silence = 0;
  usagers: Usager[] = [];
  private graine = 11;
  private alea() { this.graine = (this.graine * 16807) % 2147483647; return this.graine / 2147483647; }

  regler(nombre: number, sJoueur: number) {
    this.usagers = [];
    for (let i = 0; i < nombre; i++) {
      const type = tirerType(this.alea()), g = TYPES[type], sens = i % 2 ? -1 : 1;
      const o: Usager = { type, teinte: Math.floor(this.alea() * NB_TEINTES), sens, s: 0, d: VOIE, vit: 0, freine: false, klaxon: 0, bloque: 0, deport: false, libre: 0, tour: 0, biais: 0, clignotant: 0,
        x: 0, z: 0, cap: 0, vx: 0, vz: 0, w: 0, m: g.m, I: (g.m * (g.L ** 2 + g.l ** 2)) / 12, dl: g.l / 2, dL: g.L / 2 };
      this.usagers.push(o); this.poser(o, modulo(sJoueur + 90 + ((i + this.alea() * 0.4) / nombre) * (LONGUEUR - 180)), sJoueur);
    }
  }

  /** Remet un usager sur la route, dans un espace libre et loin du joueur. */
  private poser(o: Usager, s: number, sJoueur: number) {
    for (let k = 0; k < 80; k++) {
      const q = modulo(s + k * 25), ecart = (a: number) => Math.min(modulo(a - q), modulo(q - a));
      if (ecart(sJoueur) > 80 && this.usagers.every((a) => a === o || a.sens !== o.sens || ecart(a.s) > 22)) { s = q; break; }
    }
    Object.assign(o, { s, d: VOIE, ecart: undefined, libre: 0, epave: undefined, immobile: undefined, bloque: 0, deport: false, klaxon: 0, w: 0, biais: 0 });
    o.vit = Math.min(TYPES[o.type].vmax, this.limite(o)) * 0.9; this.situer(o);
  }

  private limite(o: Usager) { return VITESSES[o.sens > 0 ? 0 : 1][Math.floor(o.s / PISTE[1].s) % PISTE.length]; }

  private situer(o: Usager) {
    const p = surPiste(o.s, o.d * o.sens);
    o.x = p.x; o.z = p.z; o.cap = (o.sens > 0 ? p.cap : p.cap + Math.PI) + o.biais; o.vx = Math.sin(o.cap) * o.vit; o.vz = -Math.cos(o.cap) * o.vit; braquer(o);
  }

  /** Dégage la route autour d'un point, avant de replacer le joueur. */
  degager(s: number) {
    for (const o of this.usagers) if (Math.min(modulo(o.s - s), modulo(s - o.s)) < (o.libre ? 7 : 45)) this.poser(o, modulo(s + LONGUEUR / 2), s);
  }

  /** Le joueur est reposé ici : chacun garde sa route, les plus proches se décalent, qui arrive derrière lève le pied. */
  fairePlace(x: number, z: number, cap: number) {
    const sn = Math.sin(cap), cs = Math.cos(cap), sJ = projeter(x, z)?.s ?? 0;
    for (const o of this.usagers) {
      const vu = () => { const dx = o.x - x, dz = o.z - z; return { av: dx * sn - dz * cs, lat: Math.abs(dx * cs + dz * sn), d: Math.hypot(dx, dz) }; }, garde = o.dL + 3.5, large = o.dl + 1.5, gene = () => { const q = vu(); return Math.abs(q.av) < garde && q.lat < large; };
      if (vu().d > 60) continue; if (o.libre) { if (vu().d < 7) this.poser(o, modulo(sJ + LONGUEUR / 2), sJ); continue; }
      if (gene()) {
        const s0 = o.s, { av } = vu(), sens = (av >= 0 ? 1 : -1) * Math.sign(Math.cos(surPiste(s0, 0).cap - cap) || 1), base = garde + 1 - Math.abs(av); let mieux = false;
        for (const ds of [base * sens, (base + 7) * sens, (base + 14) * sens, -(2 * garde - base + 2) * sens, -(2 * garde - base + 10) * sens]) {
          o.s = modulo(s0 + ds); this.situer(o);
          if (!gene() && !this.usagers.some((a) => a !== o && Math.hypot(a.x - o.x, a.z - o.z) < a.dL + o.dL + 1.5 && Math.abs((a.x - o.x) * Math.cos(o.cap) + (a.z - o.z) * Math.sin(o.cap)) < a.dl + o.dl + 0.4)) { mieux = true; break; }
        }
        if (!mieux) { this.poser(o, modulo(sJ + LONGUEUR / 2), sJ); continue; }
      }
      const q = vu(); if (q.av < 0 && q.lat < large && Math.cos(o.cap - cap) > 0.5) o.vit = Math.min(o.vit, Math.sqrt(7 * Math.max(0, -q.av - garde)));
    }
  }
  pas(dt: number, j: Vehicule, onChocUsagers?: CallbackChocUsagers) {
    this.silence -= dt;
    const pj = projeter(j.x, j.z), cj = pj ? surPiste(pj.s, 0).cap : 0, vj = Math.cos(j.cap - cj) * j.u - Math.sin(j.cap - cj) * j.v;
    for (const o of this.usagers) {
      if (o.libre > 0) { this.glisser(o, dt, j, pj?.s ?? 0); continue; }
      const g = TYPES[o.type];
      let ecart = 200, vLead = 40, immobile = false, joueurDevant = false;
      const suivre = (s: number, dRoute: number, demi: number, larg: number, v: number, estJoueur: boolean) => {
        const av = devant(o.s, s, o.sens);
        if (av > 150 || Math.abs(dRoute * o.sens - o.d) > o.dl + larg + 0.3) return;
        const e = av - o.dL - demi;
        if (e < ecart) { ecart = e; vLead = v * o.sens; immobile = Math.abs(v) < 0.8; joueurDevant = estJoueur; }
      };
      if (pj && Math.abs(pj.d) < 7) suivre(pj.s, pj.d, j.gabarit.demiLongueur, j.gabarit.demiLargeur, vj, true);
      for (const a of this.usagers) if (a !== o) suivre(a.s, a.d * a.sens, a.dL, a.dl, a.libre > 0 ? 0 : a.vit * a.sens, false);

      // Suivi à distance de sécurité (modèle du conducteur intelligent), borné par le freinage possible
      const v0 = Math.max(2, Math.min(g.vmax, this.limite(o))), voulu = 3 + Math.max(0, o.vit * 1.4 + (o.vit * (o.vit - vLead)) / (2 * Math.sqrt(g.accel * 2.5)));
      const acc = borne(g.accel * (1 - (o.vit / v0) ** 4 - (voulu / Math.max(0.5, ecart)) ** 2), TYPES[o.type].lourd ? -5.5 : -7.5, g.accel);
      o.freine = acc < -0.7 || (o.vit < 0.3 && ecart < 8);
      o.vit = Math.max(0, o.vit + acc * dt);

      // Bloqué derrière un obstacle arrêté : coup de klaxon, puis contournement si la voie d'en face est vide
      o.bloque = immobile && ecart < 9 && o.vit < 1 ? o.bloque + dt : Math.max(0, o.bloque - dt * 0.5);
      if (o.klaxon > 0) o.klaxon -= dt;
      if (joueurDevant && o.bloque > PATIENCE_KLAXON && o.klaxon <= -REPOS_KLAXON && this.silence <= 0) { o.klaxon = 0.45; this.silence = SILENCE_KLAXON; } else if (o.klaxon <= 0) o.klaxon = Math.max(-REPOS_KLAXON, o.klaxon - dt);
      if (!o.deport && o.bloque > 4.5) o.deport = this.voieVide(o, pj, j);
      if (o.deport) {
        const gene = (s: number, d: number) => { const a = devant(o.s, s, o.sens); return (a < 14 || a > LONGUEUR - 9) && d * o.sens > 0; };
        if (!(pj && Math.abs(pj.d) < 7 && gene(pj.s, pj.d)) && !this.usagers.some((a) => a !== o && gene(a.s, a.d * a.sens))) { o.deport = false; o.bloque = 0; }
        // Au pas tant que l'obstacle est encore devant le capot
        else if (ecart < 9) {
          o.vit = ecart > 0.9 ? 0.6 : 0;
          // Trop près pour braquer : une petite marche arrière, si personne n'attend derrière.
          if (!o.vit && !o.recul && !this.usagers.some((a) => a !== o && a.sens === o.sens && LONGUEUR - devant(o.s, a.s, o.sens) < o.dL + a.dL + 4.5)) o.recul = 3.2;
        } else o.vit = Math.max(o.vit, 0.6);
      }
      if (o.recul) { o.recul = Math.max(0, o.recul - reculer(o, (o.deport ? -1.9 : VOIE) - o.d, Math.min(o.recul, 0.9 * dt))); o.s = modulo(o.s - 0.9 * dt * o.sens); o.vit = 0; }
      o.d += virerVers(o, (o.deport ? -1.9 : VOIE) - o.d, 1.3, false, dt);
      o.s = modulo(o.s + o.vit * Math.cos(o.biais) * o.sens * dt); o.tour += (o.vit / RAYON_ROUE) * dt;
      this.situer(o);
    }
    rattraper(this.usagers, dt); heurterUsagers(this.usagers, (o) => this.liberer(o), onChocUsagers);
  }

  private voieVide(o: Usager, pj: ReturnType<typeof projeter>, j: Vehicule) {
    const libre = (s: number, d: number) => { const a = devant(o.s, s, o.sens); return d * o.sens > 0 || (a > 75 && a < LONGUEUR - 12); };
    return !(pj && Math.abs(pj.d) < 7 && !libre(pj.s, pj.d) && j.vitesse > 1) && this.usagers.every((a) => a === o || libre(a.s, a.d * a.sens));
  }

  liberer(o: Usager) { o.epave = o.libre > 1 ? EPAVE_MAX : o.epave ?? dureeEpave(this.alea()); if (!o.libre) o.libre = 1e-3; }

  /** Après un choc : la voiture glisse, tourne, s'arrête, puis disparaît quand personne ne la regarde. */
  private glisser(o: Usager, dt: number, j: Vehicule, sJ: number) {
    o.libre += dt; o.freine = true; o.klaxon = 0;
    const v = Math.hypot(o.vx, o.vz), f = Math.min(v, 0.62 * G * dt);
    if (v > 1e-6) { o.vx -= (o.vx / v) * f; o.vz -= (o.vz / v) * f; }
    o.w -= borne(o.w, -4 * dt, 4 * dt); o.x += o.vx * dt; o.z += o.vz * dt; o.cap += o.w * dt;
    const p = projeter(o.x, o.z); if (p) { o.s = p.s; o.d = p.d * o.sens; }
    const loin = Math.hypot(o.x - j.x, o.z - j.z);
    o.epave = (o.epave ?? dureeEpave(this.alea())) - dt;
    if (epaveEnlevee(o, loin, loin < 130, this.usagers)) this.poser(o, modulo(sJ + LONGUEUR / 2), sJ);
  }
}

/** Sortie possible d'un carrefour : une route et le sens dans lequel on la prend. */
export interface SortieNoeud { route: number; sens: 1 | -1 }

/** Ce qu'il faut savoir d'un conducteur invité pour lui appliquer les règles des carrefours. */
export interface Invite {
  route: number; sens: 1 | -1; attente: number; suite: SortieNoeud; passage: Passage | null;
  x: number; z: number; y?: number; cap: number; vit: number; dl: number; dL: number;
}

/** Trajectoire à travers un carrefour, de la ligne d'entrée à la voie de sortie. */
export interface Passage {
  x: number[]; z: number[]; cap: number[]; s: number[];
  longueur: number;
  vmax: number;
  /** Angle du virage : positif à droite. Il commande le clignotant. */
  angle: number;
  giratoire: boolean;
  /** Pleine voie : file prise à l'arrivée, et place tenue en y entrant (m, à droite de l'axe). Il rejoint le milieu de sa file en roulant. `de` : file d'où part la trajectoire. */ voie?: number; d?: number; de?: number;
}

/** Part des conducteurs qui grillent le feu rouge qu'ils abordent. */
export const FEU_GRILLE = { realistes: 1 / 500, imprudents: 1 / 80, tresImprudents: 1 / 15 };
/** Très imprudents : part des pressés qui refusent la priorité à un carrefour sans feu. */
export const REFUS_PRIORITE = 0.35;
/** Poids d'une sortie vers une aire d'autoroute, quand continuer tout droit pèse 3 : un usager sur dix s'arrête. */
const PART_AIRE = 0.35;
export type Faute = "distrait" | "priorite" | "ecart" | "vite";

/** Réaction d'humain à ce que fait le joueur : décalage dans la file, allure et coup de frein, le temps du geste. */
interface Geste { nom: "rabat" | "sursaut" | "derive" | "serre" | "accelere" | "tape" | "evite" | "laisse"; t: number; d: number; v: number; frein: number; tetu?: boolean }

/** Voie barrée à l'abscisse `s` : `bouche`, sens de la file arrêtée ; `sens`, celle qui passe ; `reste`, voitures de ce groupe encore à passer. */
interface Alternat { route: number; s: number; bouche: number; sens: number; reste: number; fin: number; vu: number; passes: Set<Usager> }
/** Attente (s) avant de s'entendre, voitures par groupe, durée d'un tour (s), recul de qui attend (m), portée (m), et temps (s) sans personne de bloqué avant d'oublier. */
const ALTERNAT = { attente: 6, groupe: 3, duree: 18, recul: 28, loin: 90, oubli: 4 } as const;
interface EtatReseau {
  /** Couloir de péage choisi : gare, et rang depuis la droite. */
  couloir?: { gare: string; rang: number };
  /** Serré vers le bas-côté derrière un accident : écart à l'axe visé. */
  range?: number;
  /** Marche arrière en cours pour se donner de quoi braquer, mètres restants. */
  recul?: number;
  /** Manœuvre décidée pour se sortir d'un blocage : tant en arrière, puis tant en avant, vers cet écart à l'axe (m). `essais` : celles qui n'ont rien donné. */
  plan?: { recul: number; avance: number; d: number; /** s à rester reculé, le temps que l'autre sorte */ pause?: number }; essais?: number;
  /** Geste en cours ; côté où roule le joueur (0 : pas à côté) ; secondes depuis qu'il l'était ; secondes passées collé derrière. */
  /** Clignotant oublié pour cette manœuvre ; clignotant resté allumé après coup ; dépassement par la voie d'en face (secondes restantes). */
  /** Secondes depuis le dernier changement de file : un geste commencé va au bout, et l'on ne change pas d'avis aussitôt après. */
  file?: number;
  /** Distance où sa file se ferme, s'il l'a vu ; celui qu'il a laissé entrer devant lui. */ ferme?: number; invite?: number; /** Distance de l'accident le plus proche, toutes files. */ accident?: number; /** s avant d'éteindre ses feux de détresse. */ warning?: number;
  oubli?: boolean; reste?: { c: -1 | 1; t: number } | null; double?: number;
  /** Joueur arrivant de face : réaction tirée une fois par rencontre. Moto entre les files : déjà vue. */
  frontal?: "ecarte" | "tard" | "fige" | "panique" | "fait" | null; interfile?: boolean;
  geste?: Geste | null; cote?: number; depuis?: number; colle?: number;
  /** Suivi de près par un plus rapide : il se range, ou finit de doubler sans traîner. */
  presse?: boolean;
  /** Caractère au rétroviseur, de 0 (vif) à 1 (n'y regarde jamais), et part du temps de réaction déjà écoulée. */
  rear?: number; retro?: number;
  /** Reste à gauche sans rien doubler, tant qu'on ne le lui rappelle pas. */
  squatte?: boolean;
  /** Depuis combien de temps le joueur lui fait des appels de phares, s. */
  ebloui?: number;
  /** Conducteur d'en face, bloqué derrière un obstacle, à qui il laisse la place, et jusqu'à quand (s de simulation). */
  cede?: number; cedeFin?: number; cedeRepos?: number;
  /** Passage alterné où il est pris, et vrai passage qu'il laisse aux autres en ce moment. */ tour?: Alternat; patiente?: Alternat;
  route: number;
  /** Distance parcourue depuis le début de la route, dans le sens de marche. */
  s: number;
  /** Trajectoire de carrefour suivie (s est alors mesuré sur elle), ou prévue. */
  passage: Passage | null;
  engage: boolean;
  sortie: SortieNoeud | null;
  /** Le carrefour est réservé : on peut franchir la ligne. */
  autorise: boolean;
  /** Arrêté, ou sur le point de l'être, par un feu : on patiente, sans klaxonner ni contourner la file. */
  rouge?: boolean;
  /** Temps de réaction restant avant de démarrer, s. */
  reveil?: number;
  /** Dernier choc franc : point touché et autre conducteur. */ heurt?: { x: number; z: number }; contre?: Usager; /** Force de ce choc, rapportée aux masses, m/s. */ force?: number;
  /** Poussé de côté par un petit choc : vitesse qui s'éteint, m/s. */ ripe?: number; /** Épave déjà jugée : elle ne repartira pas d'elle-même par ici. */ juge?: boolean;
  /** Carrefour encore occupé par l'arrière du véhicule après la sortie. */
  quitte: number;
  voie: number;          // 0 = file de droite ; 1, 2, 3 vers la gauche, sur les routes à plusieurs files par sens
  acc: number; tic: number;
  /** Cycliste qui vient de finir sa pause : il peut repartir. */ pause?: boolean;
  sommeil: number;       // s avant de retenter une apparition, quand aucune route ouverte n'est proche
  evite: number;         // décalage latéral choisi pour contourner un obstacle
  attente: number;       // secondes à l'arrêt devant une ligne ou un véhicule
  /** Secondes passées en tête, à la ligne, sans que personne ne laisse passer. */ guet?: number;
  /** Écart à sa trajectoire dans un carrefour pour contourner ce qui la barre (m, à droite) : visé, tenu, et abscisse où il se rabat. */ flanc?: { vise: number; d: number; fin: number; /** Simple place tenue dans sa file en pleine voie : rien à contourner. */ file?: true };
  ignore: number; ignoreT: number;
  /** Faute de conduite en cours : inattention, refus de priorité, écart de trajectoire, virage pris trop vite. */
  faute: Faute | null; fauteT: number;
  /** Carrefour dont le feu rouge a déjà fait l'objet d'un tirage, et résultat : ce conducteur le grille. */
  feuVu?: number; /** Dernier carrefour où il a décidé de céder ou non. */ refusVu?: number; brule?: boolean;
  // Tempérament du conducteur
  allure: number; intervalle: number; douceur: number;
  /** Régulateur adaptatif enclenché ; sinon, ampleur des variations de sa distance. */ tenu?: boolean; vague?: number;
  /** Rapport à la limitation : 1 = la respecte, moins = flâneur, plus = pressé. Sert dès que les conducteurs ne sont plus parfaits. */
  hate?: number;
  /** Genre de conducteur ; absent chez les poids lourds et quand tous sont parfaits. */
  genre?: Conducteur;
  /** Deux conducteurs qui se tirent la bourre : mètres restants et adversaire. */
  course?: { reste: number; avec: number } | null;
}

interface Route {
  r: TronconRoute;
  L: number;
  /** Vitesse conseillée en chaque point, freinage avant virage compris, dans les deux sens. */
  allures: [Float32Array, Float32Array];
  /** Limite sous la pluie, m/s. */
  humide: number;
  retrait: [number, number]; // distance entre le nœud et la ligne, au départ et à l'arrivée
}

/** Route fermée au point `s` : on attend à `marge` mètres. `sens` : seul ce sens de marche s'arrête. */
export interface Coupure { route: number; s: number; marge: number; sens?: number }
export interface NoeudTrafic { voie?: string; bras?: number; id: number; x: number; z: number; rayon?: number; giratoire?: { rIlot: number; rExt: number }; feux?: FeuxNoeud }

/** Dérive latérale la plus forte donnée par un petit choc, m/s. */
const FRANC_COTE = 1.8;
/** Attente en tête d'une ligne avant que quelqu'un prenne les devants (s). */
const PATIENCE_LIGNE = 7;
/** Temps passé sur place après un accrochage avant de dégager le carrefour (s). */
const CONSTAT = 9;
/** On voit un accident, et l'on choisit sa file, à cette distance, m. */
const VUE_ACCIDENT = 230;
const DECISION = 0.1;       // s entre deux décisions d'un conducteur
/** Position des usagers en sommeil, hors du monde. */
export const LIMBES = 1e6;
const PORTEE_VIE = 650;     // m, au-delà l'usager est replacé près du joueur
const LATERAL = 2.6;        // m/s², virage confortable
/** Rayon conventionnel de `tour` ; le modèle le ramène au rayon de ses propres roues. */
export const RAYON_ROUE = 0.32;
/** Où prendre la tangente, derrière le centre (m) : à l'essieu arrière. Les longs prennent large : plus près du milieu, pour que l'avant ne balaie pas la file voisine. */
const reculCap = (o: Usager) => (o.dL > 3 ? 0.8 : o.dL * 0.6);
/** Angle des roues avant qui décrit le virage mesuré : tan(angle) = empattement × courbure. À l'arrêt, les roues restent comme elles sont. */
function braquer(o: Usager) {
  const d = o.tour - (o.tourVu ?? o.tour), e = Math.atan2(Math.sin(o.cap - (o.capVu ?? o.cap)), Math.cos(o.cap - (o.capVu ?? o.cap))), m = d * RAYON_ROUE;
  if (o.capVu !== undefined && m > 0 && m < 0.03) return;
  if (m > 0 && m < 3) o.braquage = (o.braquage ?? 0) + (borne(Math.atan((o.dL * 1.2 * e) / m), -0.62, 0.62) - (o.braquage ?? 0)) * (1 - Math.exp(-m / 0.7));
  else if (m) o.braquage = 0;
  o.capVu = o.cap; o.tourVu = o.tour;
}
/** Distance du milieu de la caisse à l'essieu arrière, en part de la demi-longueur. */
const ESSIEU = 0.6;
/**
 * Déplacement latéral obtenu en roulant, jamais en glissant : le nez tourne d'abord, d'autant plus lentement qu'on roule au pas (rayon de braquage), et c'est lui qui emmène la caisse de côté.
 * À l'arrêt, ni l'un ni l'autre ne bouge. Rend les mètres gagnés de côté pendant `dt`.
 */
export function virerVers(o: Pick<Usager, "vit" | "biais" | "dL">, ecart: number, vLat: number, vif: boolean, dt: number, serre = false, vivacite = Infinity): number {
  if (o.vit < 0.02) return 0;
  // Angle voulu : celui qui donne l'allure latérale demandée, plus petit en approchant de la place visée pour s'y poser sans la dépasser.
  const loin = Math.max(o.dL * (o.vit < 3 ? 0.7 : 1.1), o.vit * (vif ? 0.7 : 1.1)), but = borne(Math.atan(ecart / loin), -1, 1) , maxi = Math.asin(Math.min(o.vit < 3 ? 0.82 : 0.6, vLat / o.vit)), voulu = borne(but, -maxi, maxi);
  // Au ras d'un accident, au pas, il braque à fond.
  const braque = Math.min((o.vit * dt * (serre ? 0.95 : 0.62)) / (o.dL * 1.2), (vivacite * dt) / o.vit); // `vivacite` : accélération en travers à ne pas dépasser, m/s²
  const vire = borne((voulu - o.biais) * Math.min(1, (vif ? 6 : 4) * dt), -braque, braque); o.biais += vire;
  // L'essieu arrière suit le cap ; le milieu de la caisse, en avant de lui, est emmené par la rotation.
  return o.vit * Math.sin(o.biais) * dt + o.dL * ESSIEU * vire;
}
/** Marche arrière au pas : roues tournées à l'envers, le nez vient déjà du bon côté. `pas` en mètres ; change `d` et le tour des roues, et rend le chemin fait. */
function reculer(o: Usager, ecart: number, pas: number): number {
  const b = (pas * 0.62) / (o.dL * 1.2);  o.tour -= pas / RAYON_ROUE;
  const vire = borne(borne(ecart, -1, 1) * 0.5 - o.biais, -b, b); o.biais += vire; o.d += o.dL * ESSIEU * vire - pas * Math.sin(o.biais); return pas;
}
/** Vrai si l'un passe sur un pont et l'autre dessous : ils ne se gênent pas. */
interface Etage { x: number; z: number; y?: number }
const autreEtage = (a: Etage, b: Etage) => a.y !== undefined && b.y !== undefined && Math.abs(a.y - b.y) > 4 + 0.12 * Math.hypot(a.x - b.x, a.z - b.z);
const tourner = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Circulation du monde ouvert : chaque conducteur suit sa file, garde ses distances (modèle IDM),
 * freine avant les virages, cède le passage aux carrefours, double sur autoroute et contourne un obstacle arrêté.
 */
export class TraficReseau {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private silence = 0;
  /** Part des usagers réellement en route, selon l'heure (`affluence`, heure.ts). Les autres s'en vont une fois hors de vue. */
  part = 1;
  /** Il pleut : les limites baissent, et chacun ralentit. */
  pluie = false;
  usagers: Usager[] = [];
  private etats: EtatReseau[] = [];
  private routes: Route[] = [];
  private adjacence = new Map<number, SortieNoeud[]>();
  private noeuds = new Map<number, NoeudTrafic>();
  private passages = new Map<string, Passage>();
  private impasses = new Map<string, boolean>();
  private reserves = new Map<number, Set<number>>();
  /** Tempérament général : 0 = conducteurs prudents et parfaits, 1 = réalistes (une faute par minute autour du joueur, la plupart sans suite), 3 = imprudents, 5 = très imprudents. */
  erreurs = 0;
  fautes = 0;
  /** 0 chez les prudents et les réalistes, 1 chez les imprudents. */
  /** De 0 chez les imprudents à 1 chez les très imprudents : excès de vitesse, priorités refusées et feux grillés deviennent courants. */
  private get exces() { return borne((this.erreurs - 3) / 2, 0, 1); }
  private get folie() { return borne((this.erreurs - 1) / 2, 0, 1); }
  private oublie() { return this.erreurs > 0 && this.alea() < 0.12 + 0.4 * this.folie + 0.2 * this.exces; }
  private prochaine = 25;
  private semis: { ri: number; s: number; x: number; z: number }[] = [];
  private capJ: number | null = null;
  private graine = 29;
  private alea() { this.graine = (this.graine * 16807) % 2147483647; return this.graine / 2147483647; }

  private profils = new WeakMap<TronconRoute, [Float32Array, Float32Array]>();

  constructor(routes: readonly TronconRoute[], noeuds: readonly NoeudTrafic[] = []) { this.poser(routes, noeuds); }

  // --- À plusieurs (`multi/convoi.ts`) : circulation posée par l'hôte, et joueurs qui comptent tous autant pour placer les usagers
  miroir = false; partage = false;
  /** Autres joueurs, donnés à chaque pas. */
  joueurs: readonly Usager[] = [];
  /** Distance au joueur le plus proche, quel qu'il soit. */
  private loinDesJoueurs(x: number, z: number, xJ: number, zJ: number): number { let d = Math.hypot(x - xJ, z - zJ); if (this.partage) for (const a of this.joueurs) d = Math.min(d, Math.hypot(x - a.x, z - a.z)); return d; }
  /** Joueur autour duquel il y a le moins de monde, parmi ceux dont les routes sont chargées ici. */
  private foyer(xJ: number, zJ: number): { x: number; z: number } {
    let r = { x: xJ, z: zJ }; if (!this.partage || !this.joueurs.length) return r;
    const autour = (x: number, z: number) => { let n = 0; for (const o of this.usagers) if (Math.hypot(o.x - x, o.z - z) < 500) n++; return n; }; let m = autour(xJ, zJ);
    for (const a of this.joueurs) { if (Math.hypot(a.x - xJ, a.z - zJ) < 200) continue; const n = autour(a.x, a.z); if (n < m && this.semis.some((p) => Math.hypot(p.x - a.x, p.z - a.z) < 300)) { m = n; r = a; } }
    return r;
  }
  private creer(type: number, teinte: number) {
    const g = TYPES[type];
    this.usagers.push({
      type, teinte, sens: 1, s: 0, d: 2, vit: 0,
      freine: false, klaxon: 0, bloque: 0, deport: false, libre: 0, tour: 0, biais: 0, clignotant: 0,
      x: Infinity, z: Infinity, cap: 0, vx: 0, vz: 0, w: 0, m: g.m, I: (g.m * (g.L ** 2 + g.l ** 2)) / 12, dl: g.l / 2, dL: g.L / 2, coin: g.deux ? COIN_MOTO : g.fiche ? COIN_AUTO : COIN_CARRE,
    });
    this.etats.push({
      route: 0, s: 0, passage: null, engage: false, sortie: null, autorise: false, quitte: -1, voie: 0, acc: 0, tic: this.alea() * DECISION, attente: 0, sommeil: 0, evite: 0, ignore: -2, ignoreT: 0, faute: null, fauteT: 0,
      // Du conducteur prudent au pressé ; les camions sont réguliers.
      allure: g.lourd ? 0.9 + this.alea() * 0.08 : 0.84 + this.alea() * 0.28, intervalle: 1 + this.alea() * 1.1, douceur: 0.8 + this.alea() * 0.45,
    });
  }
  admet(type: number) { return TYPES[type] !== undefined; }
  refleter(l: readonly { type: number; teinte: number }[]): boolean {
    if (l.length === this.usagers.length && l.every((q, k) => q.type === this.usagers[k].type && q.teinte === this.usagers[k].teinte)) return false;
    this.usagers = []; this.etats = []; this.reserves.clear(); for (const q of l) this.creer(q.type, q.teinte); this.usagers.forEach((o, i) => this.endormir(o, this.etats[i])); return true;
  }
  /** Chacun reprend le volant là où il est : sa route est celle dont la voie passe sous ses roues, dans son sens. */
  reprendre() {
    this.miroir = false; this.reserves.clear();
    this.usagers.forEach((o, i) => {
      const st = this.etats[i], v = Math.hypot(o.vx, o.vz); this.remettreNeuf(o, st); this.tirerConducteur(i);
      if (Math.abs(o.x) > LIMBES / 2) { this.endormir(o, st); return; }
      if (o.libre > 0) { this.liberer(o); return; }
      let mieux = 9, pris: { route: number; sens: 1 | -1; s: number; d: number } | null = null;
      this.routes.forEach((ro, route) => { const pts = ro.r.points; for (let k = 0; k < pts.length - 1; k++) {
        const a = pts[k], dx = o.x - a.x, dz = o.z - a.z; if (Math.abs(dx) > 40 || Math.abs(dz) > 40) continue;
        const L = pts[k + 1].s - a.s, al = dx * a.tx + dz * a.tz; if (al < -2 || al > L + 2 || (o.y !== undefined && Math.abs(a.y - o.y) > ETAGE)) continue;
        const droit = Math.sin(o.cap) * a.tx - Math.cos(o.cap) * a.tz, sens: 1 | -1 = ro.r.sensUnique || droit > 0 ? 1 : -1; if (droit * sens < 0.6) continue;
        const d = (-dx * a.tz + dz * a.tx) * sens, s = a.s - pts[0].s + al, e = Math.min(...Array.from({ length: this.files(route) }, (_, q) => Math.abs(d - this.decalage(route, q)))) + (1 - droit * sens) * 8;
        if (e < mieux) { mieux = e; pris = { route, sens, s: sens > 0 ? s : ro.L - s, d }; }
      } });
      const q = pris as { route: number; sens: 1 | -1; s: number; d: number } | null; if (!q) { this.endormir(o, st); return; }
      o.sens = q.sens; st.route = q.route; o.d = q.d; st.s = borne(q.s, this.routes[q.route].retrait[q.sens > 0 ? 0 : 1], Math.max(0, this.ligne(q.route, q.sens) - 0.5)); o.vit = v;
      st.voie = 0; for (let f = 1; f < this.files(q.route); f++) if (Math.abs(q.d - this.decalage(q.route, f)) < Math.abs(q.d - this.decalage(q.route, st.voie))) st.voie = f;
      this.choisirSortie(o, st); this.situer(o, st);
    });
  }
  private remettreNeuf(o: Usager, st: EtatReseau) {
    Object.assign(o, { constat: undefined, dehors: undefined, suivi: undefined, porte: undefined, range: undefined, bloque: 0, deport: false, klaxon: 0, biais: 0 });
    Object.assign(st, { cede: undefined, frontal: null, interfile: false, ebloui: 0, presse: false, geste: null, double: 0, reste: null, cote: 0, depuis: 99, colle: 0, passage: null, engage: false, autorise: false, quitte: -1, acc: 0, attente: 0, sommeil: 0, guet: 0, flanc: undefined, evite: 0, ignore: -2, faute: null, fauteT: 0, course: null });
  }

  /**
   * Zone glissante : le réseau change autour du joueur, les usagers restent. Leurs routes se retrouvent par identifiant ;
   * seuls ceux dont la route n'existe plus sont replacés.
   */
  remplacer(routes: readonly TronconRoute[], noeuds: readonly NoeudTrafic[], xJ: number, zJ: number) {
    const avant = this.routes.map((q) => q.r.id);
    this.adjacence.clear(); this.noeuds.clear(); this.passages.clear(); this.impasses.clear(); this.semis = [];
    this.poser(routes, noeuds);
    const rang = new Map(this.routes.map((q, i) => [q.r.id, i]));
    this.etats.forEach((st, i) => {
      const r = rang.get(avant[st.route]), so = st.sortie ? rang.get(avant[st.sortie.route]) : undefined, o = this.usagers[i];
      if (r !== undefined && (!st.sortie || so !== undefined)) { const retour = st.sortie?.route === st.route && !st.engage; st.route = r; if (st.sortie && !retour) st.sortie = { route: so!, sens: st.sortie.sens }; else if (!o.libre && !(st.sommeil > 0)) this.choisirSortie(o, st); return; }
      if (r !== undefined && !st.engage) { st.route = r; this.liberNoeuds(i); this.choisirSortie(o, st); return; }
      st.route = 0; st.sortie = null; st.passage = null; st.engage = false; if (this.routes.length && !o.libre) this.repositionner(i, xJ, zJ);
    });
  }

  private poser(routes: readonly TronconRoute[], noeuds: readonly NoeudTrafic[]) {
    for (const n of noeuds) this.noeuds.set(n.id, n);
    // Ni piste terre, ni spéciale gravier, ni circuit : ce sont des terrains de jeu, pas des routes ouvertes.
    const ouvertes = routes.filter((r) => r.points.length >= 3 && r.largeur >= 4.5 && r.surface !== "terre" && r.surface !== "gravier" && !r.id.startsWith("circuit"));
    const largeurs = new Map<number, number>();
    for (const r of routes) for (const n of [r.noeudDepart, r.noeudArrivee]) if (n !== undefined) largeurs.set(n, Math.max(largeurs.get(n) ?? 0, r.largeur));
    const retrait = (n: number | undefined) => {
      if (n === undefined) return 0;
      const nd = this.noeuds.get(n);
      return nd?.giratoire ? nd.giratoire.rExt + 1.5 : nd?.feux ? (nd.rayon ?? 12) + RECUL_LIGNE : nd?.rayon ?? (largeurs.get(n) ?? 8) * 0.64 + 3;
    };
    this.routes = ouvertes.map((r) => {
      const L = r.points[r.points.length - 1].s - r.points[0].s;
      // Bras court d'un giratoire : la ligne reste hors de l'anneau, quitte à occuper plus de la moitié du bras.
      const rond = (n: number | undefined) => Boolean(this.noeuds.get(n ?? -1)?.giratoire), part = rond(r.noeudDepart) && rond(r.noeudArrivee) ? 0.45 : 0.6;
      const max = (n: number | undefined) => Math.min(L * (rond(n) ? part : 0.3), 60);
      return { r, L, allures: this.profils.get(r) ?? this.profils.set(r, this.profil(r)).get(r)!, humide: (limiteLegale(r, true) ?? r.vitesseMax) / 3.6, retrait: [Math.min(max(r.noeudDepart), retrait(r.noeudDepart)), Math.min(max(r.noeudArrivee), retrait(r.noeudArrivee))] };
    });
    this.ecarterLignes(routes);
    this.routes.forEach(({ r }, route) => {
      const noter = (n: number | undefined, sens: 1 | -1) => {
        if (n === undefined || (sens < 0 && r.sensUnique)) return;
        const l = this.adjacence.get(n);
        if (l) l.push({ route, sens }); else this.adjacence.set(n, [{ route, sens }]);
      };
      noter(r.noeudDepart, 1); noter(r.noeudArrivee, -1);
      let suivant = 25;
      if (!r.aire || !r.bretelle) for (const p of r.points) if (p.s - r.points[0].s >= suivant) { this.semis.push({ ri: route, s: p.s - r.points[0].s, x: p.x, z: p.z }); suivant = p.s - r.points[0].s + 40; }
    });
    this.enchainer();
  }

  /**
   * Allure d'un tronçon au suivant là où rien ne les sépare : on ralentit avant le nœud pour la courbe ou l'impasse qui vient après, même si elle est sur un tronçon court.
   */
  private enchainer() {
    const fins: { ro: Route; k: 0 | 1; suite: { ro: Route; k: 0 | 1 } | null }[] = [];
    this.routes.forEach((ro, i) => { for (const k of [0, 1] as const) {
      if (k && ro.r.sensUnique) continue; const n = k ? ro.r.noeudDepart : ro.r.noeudArrivee, nd = n === undefined ? undefined : this.noeuds.get(n); if (!nd?.voie) continue;
      const autres = this.adjacence.get(n!)?.filter((q) => q.route !== i) ?? [];
      if (autres.length === 1) fins.push({ ro, k, suite: { ro: this.routes[autres[0].route], k: autres[0].sens > 0 ? 0 : 1 } }); else if (!autres.length && nd.rayon && nd.bras === 1) fins.push({ ro, k, suite: null });
    } });
    /** Allure à l'entrée d'un tronçon pour aborder au pas de sa courbe le carrefour qui le termine. */
    const carrefour = (ro: Route, k: 0 | 1) => { const nd = this.noeuds.get((k ? ro.r.noeudDepart : ro.r.noeudArrivee) ?? -1); if (!nd || nd.voie) return Infinity; const fin = nd.giratoire ? Math.sqrt((LATERAL * (nd.giratoire.rIlot + nd.giratoire.rExt)) / 2) : 8; return Math.sqrt(fin ** 2 + 2 * 1.5 * Math.max(0, ro.L - ro.retrait[k ? 0 : 1])); };
    for (let t = 0; t < 4; t++) { let change = false; for (const { ro, k, suite } of fins) {
      const P = ro.r.points, n = P.length, v = ro.allures[k], fin = k ? 0 : n - 1, pas = k ? 1 : -1, but = suite ? Math.min(suite.ro.allures[suite.k][suite.k ? suite.ro.r.points.length - 1 : 0], carrefour(suite.ro, suite.k)) : 3.6; if (v[fin] <= but + 0.2) continue;
      const w = Float32Array.from(v); w[fin] = but; for (let i = fin + pas; i >= 0 && i < n; i += pas) { const m = Math.sqrt(w[i - pas] ** 2 + 2 * 1.5 * Math.abs(P[i].s - P[i - pas].s)); if (w[i] <= m) break; w[i] = m; }
      ro.allures = k ? [ro.allures[0], w] : [w, ro.allures[1]]; change = true;
    } if (!change) break; }
  }

  /** Recule chaque ligne jusqu'au point où les chaussées voisines, en angle aigu, ne se chevauchent plus. */
  private ecarterLignes(toutes: readonly TronconRoute[]) {
    const parNoeud = new Map<number, TronconRoute[]>();
    for (const r of toutes) for (const n of new Set([r.noeudDepart, r.noeudArrivee])) if (n !== undefined) { const l = parNoeud.get(n); if (l) l.push(r); else parNoeud.set(n, [r]); }
    for (const ro of this.routes) for (const bout of [0, 1] as const) {
      const n = bout ? ro.r.noeudArrivee : ro.r.noeudDepart;
      if (n === undefined || !ro.retrait[bout]) continue;
      const nd = ro.r.points[bout ? ro.r.points.length - 1 : 0];
      const voisins = (parNoeud.get(n) ?? []).filter((r) => r !== ro.r)
        .map((r) => ({ demi: (r.largeur + ro.r.largeur) / 2 + 0.6, pts: r.points.filter((p) => Math.hypot(p.x - nd.x, p.z - nd.z) < 130) }));
      const max = Math.min(110, ro.L * 0.35);
      for (; ro.retrait[bout] < max; ro.retrait[bout] += 3) {
        const a = bout ? ro.L - ro.retrait[bout] : ro.retrait[bout], [i, t] = this.indice(ro, 1, a), p = ro.r.points[i], q = ro.r.points[i + 1];
        const x = p.x + (q.x - p.x) * t, z = p.z + (q.z - p.z) * t;
        if (voisins.every((v) => v.pts.every((b) => Math.hypot(b.x - x, b.z - z) >= v.demi))) break;
      }
    }
  }

  private profil(r: TronconRoute): [Float32Array, Float32Array] {
    const n = r.points.length, partiel = Boolean(r.hameaux || r.approches);
    const passe = (pas: 1 | -1) => {
      const v = Float32Array.from(r.points, (p) => Math.min((partiel ? Math.min(r.vitesseMax, limiteEn(r, p.s, false, pas) ?? 999) : r.vitesseMax) / 3.6, Math.sqrt(LATERAL / Math.max(1e-4, Math.abs(p.courbure)))));
      if (r.peage) { const q = r.peage, e = Math.max(8, r.points[1].s - r.points[0].s); r.points.forEach((p, i) => { if (Math.abs(p.s - q.s) < e) v[i] = Math.min(v[i], ALLURE_BARRIERE); }); }
      for (let k = 1; k < n; k++) {
        const i = pas > 0 ? n - 1 - k : k, j = i + pas;
        v[i] = Math.min(v[i], Math.sqrt(v[j] ** 2 + 2 * 1.5 * Math.abs(r.points[j].s - r.points[i].s)));
      }
      return v;
    };
    return [passe(1), passe(-1)];
  }

  // --- Géométrie

  private indice(ro: Route, sens: number, s: number): [number, number] {
    const pts = ro.r.points, a = borne(sens > 0 ? s : ro.L - s, 0, ro.L) + pts[0].s, n = pts.length;
    let i = borne(Math.floor(((a - pts[0].s) / (ro.L || 1)) * (n - 1)), 0, n - 2);
    while (i > 0 && pts[i].s > a) i--;
    while (i < n - 2 && pts[i + 1].s < a) i++;
    return [i, borne((a - pts[i].s) / Math.max(1e-6, pts[i + 1].s - pts[i].s), 0, 1)];
  }

  private surRoute(route: number, sens: number, s: number, d: number): { x: number; z: number; cap: number } {
    const ro = this.routes[route], [i, t] = this.indice(ro, sens, s), a = ro.r.points[i], b = ro.r.points[i + 1];
    const tx = a.tx + (b.tx - a.tx) * t, tz = a.tz + (b.tz - a.tz) * t, l = Math.hypot(tx, tz) || 1, ux = tx / l, uz = tz / l;
    return {
      x: a.x + (b.x - a.x) * t - uz * d * sens,
      z: a.z + (b.z - a.z) * t + ux * d * sens,
      cap: sens > 0 ? Math.atan2(ux, -uz) : Math.atan2(-ux, uz),
    };
  }

  private surPassage(p: Passage, s: number, flanc = 0): { x: number; z: number; cap: number } {
    let i = 0;
    while (i < p.s.length - 2 && p.s[i + 1] < s) i++;
    const t = borne((s - p.s[i]) / Math.max(1e-6, p.s[i + 1] - p.s[i]), 0, 1);
    const cap = p.cap[i] + tourner(p.cap[i + 1] - p.cap[i]) * t;
    return { x: p.x[i] + (p.x[i + 1] - p.x[i]) * t + Math.cos(cap) * flanc, z: p.z[i] + (p.z[i + 1] - p.z[i]) * t + Math.sin(cap) * flanc, cap };
  }

  private files(route: number) { const { r } = this.routes[route]; return r.sensUnique ? filesSeules(r)?.centres.length ?? 1 : r.terrePlein ? voiesParSens(r) : r.voies >= 4 ? 2 : 1; }
  /** Décalage latéral du milieu de la file, à droite de l'axe. */
  private decalage(route: number, voie: number): number {
    const { r } = this.routes[route];
    if (r.sensUnique) return filesSeules(r)?.centres[voie] ?? 0;
    if (r.terrePlein) return voieLente(r) - 3.5 * voie;
    if (r.voies >= 4) return r.largeur * (voie ? 0.125 : 0.365);
    // En campagne, au milieu de la voie marquée ou un peu à droite : un camion tient entre l'axe et la rive.
    return estRueUrbaine(r.id) ? borne(r.largeur * 0.24, 1.4, 2.6) : borne(r.largeur * 0.24, 1.4, 2.05);
  }

  private noeudFin(route: number, sens: number) { const { r } = this.routes[route]; return sens > 0 ? r.noeudArrivee : r.noeudDepart; }
  private ligne(route: number, sens: number) { const ro = this.routes[route]; return ro.L - ro.retrait[sens > 0 ? 1 : 0]; }

  /** Trajectoire d'une file d'entrée vers une file de sortie, calculée une fois. */
  private passageVers(route: number, sens: 1 | -1, voie: number, noeud: number, so: SortieNoeud): Passage {
    const cle = `${route},${sens},${voie},${so.route},${so.sens}`;
    const connu = this.passages.get(cle);
    if (connu) return connu;
    const E = this.surRoute(route, sens, this.ligne(route, sens), this.decalage(route, voie));
    let vS = this.files(route) > 1 ? Math.min(voie, this.files(so.route) - 1) : 0, dS = this.decalage(so.route, vS), tenu = false;
    const sS = this.routes[so.route].retrait[so.sens > 0 ? 0 : 1], rS = this.routes[so.route].r;
    // Pleine voie : la largeur ou le nombre de files change, pas la trajectoire. Il file droit, prend la file la plus proche, et ne se décale qu'en roulant.
    if (this.noeuds.get(noeud)?.voie !== undefined && ((!this.routes[route].r.bretelle && !rS.bretelle) || this.adjacence.get(noeud)!.length < 2 || new Set(this.adjacence.get(noeud)!.map((q) => q.route)).size + (this.adjacence.get(noeud)!.some((q) => q.route === route) ? 0 : 1) === 2)) {
      const a = this.surRoute(so.route, so.sens, sS, 0), long = Math.sin(E.cap) * (a.x - E.x) - Math.cos(E.cap) * (a.z - E.z), droit = (E.x + Math.sin(E.cap) * long - a.x) * Math.cos(a.cap) + (E.z - Math.cos(E.cap) * long - a.z) * Math.sin(a.cap);
      for (let k = 0; k < this.files(so.route); k++) if (Math.abs(this.decalage(so.route, k) - droit) < Math.abs(this.decalage(so.route, vS) - droit) - 0.05) vS = k;
      dS = this.decalage(so.route, vS); const libre = Math.max(0, long) * 0.05, d = borne(dS, droit - libre, droit + libre);
      if (Math.abs(d - dS) > 0.05) dS = d; tenu = true;
    }
    const X = this.surRoute(so.route, so.sens, sS, dS);
    const x: number[] = [], z: number[] = [];
    const courbe = (a: typeof E, b: typeof E, n: number, serre = 0.42) => {
      const k = Math.max(Math.hypot(b.x - a.x, b.z - a.z) * serre, Math.abs(tourner(b.cap - a.cap)) > 2.6 ? 7 : 0);
      const c1x = a.x + Math.sin(a.cap) * k, c1z = a.z - Math.cos(a.cap) * k, c2x = b.x - Math.sin(b.cap) * k, c2z = b.z + Math.cos(b.cap) * k;
      for (let i = x.length ? 1 : 0; i <= n; i++) {
        const t = i / n, u = 1 - t, w0 = u ** 3, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t ** 3;
        x.push(a.x * w0 + c1x * w1 + c2x * w2 + b.x * w3); z.push(a.z * w0 + c1z * w1 + c2z * w2 + b.z * w3);
      }
    };
    const nd = this.noeuds.get(noeud), g = nd?.giratoire;
    let vmax = 60, tourne = false;
    if (nd && g) {
      const r = (g.rIlot + g.rExt) / 2, marge = 0.42;
      const p0 = Math.atan2(E.z - nd.z, E.x - nd.x) - marge, p1 = Math.atan2(X.z - nd.z, X.x - nd.x) + marge;
      // Circulation à droite : l'îlot reste à gauche, l'angle décroît.
      const tour = (((p0 - p1) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      vmax = Math.sqrt(LATERAL * r); tourne = true;
      if (tour > 2 * Math.PI - 2 * marge) courbe(E, X, 12);
      else {
        const anneau = (p: number) => ({ x: nd.x + Math.cos(p) * r, z: nd.z + Math.sin(p) * r, cap: Math.atan2(Math.sin(p), Math.cos(p)) });
        courbe(E, anneau(p0), 6);
        const n = Math.max(1, Math.ceil(tour / 0.2));
        for (let i = 1; i <= n; i++) { const q = anneau(p0 - (tour * i) / n); x.push(q.x); z.push(q.z); }
        courbe(anneau(p0 - tour), X, 6);
      }
    } else if (nd?.voie && nd.rayon && so.route === route) {
      // Bout d'impasse : le demi-tour fait le tour de la raquette, au lieu de pivoter sur place.
      const r = Math.max(2.2, Math.min(nd.rayon - 1.8, 5)), a0 = Math.atan2(E.z - nd.z, E.x - nd.x), rond = (p: number) => ({ x: nd.x + Math.cos(p) * r, z: nd.z + Math.sin(p) * r, cap: Math.atan2(Math.sin(p), Math.cos(p)) });
      courbe(E, rond(a0 - 1.1), 5); for (let i = 1; i <= 20; i++) { const q = rond(a0 - 1.1 - (4.08 * i) / 20); x.push(q.x); z.push(q.z); } courbe(rond(a0 - 5.18), X, 5); vmax = Math.sqrt(LATERAL * r); tourne = true;
    } else courbe(E, X, 14);
    const s = [0], cap: number[] = [];
    for (let i = 1; i < x.length; i++) s.push(s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]));
    for (let i = 0; i < x.length; i++) {
      const a = Math.max(0, i - 1), b = Math.min(x.length - 1, i + 1);
      cap.push(Math.atan2(x[b] - x[a], -(z[b] - z[a])));
    }
    cap[0] = E.cap; cap[cap.length - 1] = X.cap;
    // Nœud sans épaisseur : deux points confondus n'ont pas de direction, on tourne d'un cap à l'autre.
    if (tenu && s[s.length - 1] < 6) for (let i = 1; i < cap.length - 1; i++) cap[i] = E.cap + tourner(X.cap - E.cap) * (i / (cap.length - 1));
    const angle = tourner(X.cap - E.cap), longueur = s[s.length - 1];
    if (!tourne && Math.abs(angle) > 0.3) vmax = Math.max(3.5, Math.sqrt(LATERAL * 0.8 * (longueur / Math.abs(angle))));
    // Petit angle pris trop court : la trajectoire serre plus que son angle ne le dit.
    for (let i = 0, j = 0; i < s.length; i++) { while (j < s.length - 1 && s[j] - s[i] < 3) j++; const c = Math.abs(tourner(cap[j] - cap[i])) / Math.max(3, s[j] - s[i]); if (c * vmax * vmax > 6) vmax = Math.max(3.5, Math.sqrt(6 / c)); }
    const p: Passage = { x, z, cap, s, longueur, vmax, angle, giratoire: !!g, ...(tenu && { voie: vS, d: dS, de: voie }) };
    this.passages.set(cle, p);
    return p;
  }

  // --- Vie des usagers

  /** Places tenues par des cyclistes, 0 par défaut. `sortieVelos` : faux la nuit et sous la pluie, plus personne ne part à vélo. */
  cyclistes = 0; sortieVelos = true;
  /** Fréquence des voitures-radars, 0 (aucune, par défaut) à 2 : une seule à la fois près du joueur, puis une longue pause. */
  voituresRadar = 0;
  private velo(i: number) { return TYPES[this.usagers[i].type].velo === true; }
  /** Espace laissé à un cycliste par l'usager `i`, m : un mètre en agglomération, un mètre cinquante ailleurs. */
  private margeVelo(i: number) { return this.velo(i) ? 0.35 : this.routes[this.etats[i].route].r.agglo ? 0.95 : 1.4; }
  /** Rue ou route où l'on roule à vélo : ni autoroute, ni bretelle, ni 2×2 voies hors de la ville, ni piste. */
  private cyclable(route: number) { const { r } = this.routes[route]; return !r.autoroute && !r.bretelle && !r.terrePlein && !r.piste && r.surface === "bitume" && (r.voies < 4 || Boolean(r.agglo)); }
  /** Réseau secondaire, hors agglomération : c'est là que roulent les voitures-radars. */
  private surveillable(route: number) { const { r } = this.routes[route]; return !r.autoroute && !r.bretelle && !r.acces && !r.agglo && !r.zone30 && !r.piste && r.surface === "bitume"; }
  /** `garder` : les accidentés proches restent où ils sont. Un simple changement de qualité d'image, fréquent juste après un choc, effaçait l'accident avant les secours. */
  regler(nombre: number, xJ: number, zJ: number, garder = false) {
    const restent = garder && nombre > 0 && !this.miroir ? this.usagers.flatMap((o, i) => (enPanne(o) && Math.hypot(o.x - xJ, o.z - zJ) < 1500 ? [{ o, st: this.etats[i] }] : [])).slice(0, nombre) : [];
    this.miroir = false; this.usagers = []; this.etats = []; this.reserves.clear();
    if (!this.routes.length) return;
    for (let i = 0; i < nombre; i++) {
      const tire = tirerType(this.alea()), type = i % 9 === 4 && i < 9 * this.cyclistes ? VELO : i === 2 && this.voituresRadar > 0 ? RADARS_ROULANTS[Math.floor(this.alea() * RADARS_ROULANTS.length)] : tire;
      this.creer(type, Math.floor(this.alea() * NB_TEINTES));
    }
    this.usagers.forEach((o, i) => { const k = chargeUsager(o.type, this.etats[i].douceur); o.m *= k; o.I *= k; });
    restent.forEach(({ o, st }, i) => { if (o.constat) o.constat.autre = undefined; st.contre = undefined; this.usagers[i] = o; this.etats[i] = st; });
    for (let i = restent.length; i < nombre; i++) this.repositionner(i, xJ, zJ);
  }

  /** Vrai si un point est devant le joueur, assez près pour qu'il y voie surgir une voiture. */
  private enVue(x: number, z: number, xJ: number, zJ: number): boolean {
    const dx = x - xJ, dz = z - zJ, d = Math.hypot(dx, dz);
    if (d < 110) return true;
    if (this.partage) for (const a of this.joueurs) { const ax = x - a.x, az = z - a.z, e = Math.hypot(ax, az); if (e < 110 || (e < 380 && ax * Math.sin(a.cap) - az * Math.cos(a.cap) > e * 0.5)) return true; }
    return this.capJ !== null && d < 380 && dx * Math.sin(this.capJ) - dz * Math.cos(this.capJ) > d * 0.5;
  }

  private deTrop(i: number) { return i >= Math.round(this.part * this.usagers.length); }

  private repositionner(i: number, xJ: number, zJ: number) {
    const o = this.usagers[i], st = this.etats[i], f = this.foyer(xJ, zJ);
    this.liberNoeuds(i);
    if (this.deTrop(i)) return this.endormir(o, st);
    const velo = this.velo(i);
    // Rares : après chaque balade, la place reste vide une à quatre minutes.
    if (velo && (!this.sortieVelos || !st.pause)) { st.pause = true; this.endormir(o, st); st.sommeil = this.sortieVelos ? 60 + 180 * this.alea() : 20; return; }
    const radar = TYPES[o.type].radar === true;
    if (radar && !st.pause) { st.pause = true; this.endormir(o, st); st.sommeil = (90 + 240 * this.alea()) / Math.max(0.25, this.voituresRadar); return; }
    st.pause = false;
    const bandes: typeof this.semis[] = [[], []];
    for (const p of this.semis) {
      const d = Math.hypot(p.x - f.x, p.z - f.z);
      if (d < 110 || (this.partage && this.loinDesJoueurs(p.x, p.z, xJ, zJ) < 110) || d > PORTEE_VIE - 40 || (velo && !this.cyclable(p.ri)) || (radar && !this.surveillable(p.ri))) continue;
      bandes[ this.enVue(p.x, p.z, xJ, zJ) ? 1 : 0].push(p);
    }
    const pool = bandes.find((b) => b.length > 3) ?? bandes[0].concat(bandes[1]);
    st.ripe = 0; st.juge = false; st.force = undefined; Object.assign(o, { constat: undefined, dehors: undefined, libre: 0, suivi: undefined, choc: undefined, blessure: undefined, porte: undefined, cabosse: undefined, epave: undefined, range: undefined, immobile: undefined, bloque: 0, deport: false, klaxon: 0, w: 0, biais: 0, clignotant: 0, detresse: false, vol: undefined, freine: false });
    Object.assign(st, { cede: undefined, frontal: null, interfile: false, ebloui: 0, presse: false, geste: null, double: 0, reste: null, cote: 0, depuis: 99, colle: 0, passage: null, engage: false, autorise: false, quitte: -1, acc: 0, attente: 0, sommeil: 0, guet: 0, flanc: undefined, evite: 0, ignore: -2, faute: null, fauteT: 0, course: null, }); this.tirerConducteur(i);
    if (!pool.length) { st.pause = radar; return this.endormir(o, st); }
    // On garde l'emplacement le plus dégagé de quelques tirages : pas d'apparition sous le nez d'un autre.
    let mieux = -1, choix = { route: 0, sens: 1 as 1 | -1, s: 0, voie: 0 };
    for (let essai = 0; essai < 14 && mieux < 90; essai++) {
      const c = pool[Math.floor(this.alea() * pool.length)], ro = this.routes[c.ri];
      o.sens = ro.r.sensUnique || this.alea() < 0.5 ? 1 : -1; if (!ro.r.sensUnique && this.sansIssue(c.ri, o.sens)) o.sens = o.sens > 0 ? -1 : 1;
      st.route = c.ri; st.voie = this.files(c.ri) > 1 && this.alea() < (TYPES[o.type].lourd ? 0 : st.genre ? CONDUCTEURS[st.genre].gauche : 0.25) ? (this.files(c.ri) > 2 && this.alea() < 0.3 ? 2 : 1) : 0;
      st.s = borne(o.sens > 0 ? c.s : ro.L - c.s, ro.retrait[o.sens > 0 ? 0 : 1], this.ligne(c.ri, o.sens) - 5);
      st.couloir = undefined; o.d = this.couloirPeage(st, o.sens as 1 | -1) ?? this.decalage(c.ri, st.voie);
      this.situer(o, st);
      let libre = this.dansCoupure(i, 12) || this.sansIssue(c.ri, o.sens) ? 0 : Infinity;
      // Jamais sous les roues d'une voiture de police lancée.
      if (this.police) libre = Math.min(libre, Math.hypot(o.x - this.police.x, o.z - this.police.z) - 20 - 3 * this.police.vitesse);
      for (const a of this.barrages) libre = Math.min(libre, Math.hypot(o.x - a.x, o.z - a.z) - 30);
      for (let k = 0; k < this.usagers.length; k++) {
        if (k === i) continue;
        // Celui qui arrive lancé par derrière a besoin de place pour freiner.
        const u = this.usagers[k], dx = o.x - u.x, dz = o.z - u.z, d = Math.hypot(dx, dz), vers = d < 90 && dx * Math.sin(u.cap) - dz * Math.cos(u.cap) > d * 0.9;
        libre = Math.min(libre, vers ? d - u.vit * 1.7 : d);
      }
      if (libre > mieux) { mieux = libre; choix = { route: st.route, sens: o.sens as 1 | -1, s: st.s, voie: st.voie }; }
    }
    if (mieux < (this.chausseeSeparee(choix.route) ? 30 : 14)) { st.pause = radar; return this.endormir(o, st); }
    o.sens = choix.sens; st.route = choix.route; st.s = choix.s; st.voie = choix.voie;
    o.d = this.couloirPeage(st, o.sens as 1 | -1) ?? this.decalage(st.route, st.voie);
    const allure = this.vitesseConseillee(i, o, st) * 0.92; this.situer(o, st);
    // Sur autoroute, il apparaît lancé comme les autres : posé au pas au milieu du flot, il ferait piler tout le monde. Ailleurs, la place libre décide.
    o.vit = this.files(st.route) > 1 && this.chausseeSeparee(st.route) ? Math.min(allure, this.allureDuFlot(i)) : Math.min(allure, Math.max(3, mieux * 0.35));
    // Posé devant un feu déjà orange ou rouge : à une allure qui permet de s'arrêter, sinon il le grillerait.
    const n = this.noeudFin(st.route, o.sens), feu = n === undefined ? null : this.feuDevant(o, st, n);
    if (feu && feu !== "vert") o.vit = Math.min(o.vit, Math.sqrt(5 * Math.max(0, this.ligne(st.route, o.sens) - st.s - o.dL)));
    this.choisirSortie(o, st);
    this.situer(o, st);
  }

  private chausseeSeparee(route: number): boolean { const { r } = this.routes[route]; return !r.bretelle && Boolean(r.terrePlein || r.sensUnique); }
  /** Vitesse permise par ceux qui le précèdent dans sa file : il doit pouvoir la ramener à la leur en freinant tranquillement. */
  private allureDuFlot(i: number): number {
    const o = this.usagers[i], s = Math.sin(o.cap), c = Math.cos(o.cap); let v = Infinity;
    this.usagers.forEach((a, k) => {
      const dx = a.x - o.x, dz = a.z - o.z, ecart = dx * s - dz * c - a.dL - o.dL;
      if (k === i || !(ecart > -o.dL && ecart < 220 && Math.abs(dx * c + dz * s) < 2.4 + ecart * 0.02 + (ecart < 60 ? 3 : 0)) || autreEtage(o, a)) return; // un usager pas encore posé n'a pas de place
      v = Math.min(v, Math.max(0, a.vit * Math.cos(a.cap - o.cap)) + Math.sqrt(3 * Math.max(0, ecart - 6 - a.vit * 0.8)));
    });
    return v;
  }

  /** Aucune place près du joueur : l'usager attend hors du monde, sans rien coûter. */
  private endormir(o: Usager, st: EtatReseau) {
    o.klaxon = 0;
    o.x = LIMBES + this.usagers.indexOf(o) * 60; o.z = LIMBES; o.vit = o.vx = o.vz = 0;
    st.sommeil = 0.8 + this.alea() * 0.6;
  }

  /** Pleine voie à terre-plein : on n'en sort et on n'y entre que par la droite. L'autre sens est de l'autre côté du séparateur. */
  private duBonCote(route: number, sens: number, so: SortieNoeud, n: number): boolean {
    const de = this.routes[route].r, vers = this.routes[so.route].r, nd = this.noeuds.get(n); if (!nd?.voie) return true;
    if (Boolean(de.terrePlein) === Boolean(vers.terrePlein)) return true;
    if ((this.adjacence.get(n) ?? []).filter((q) => this.routes[q.route].r.terrePlein).length + (de.terrePlein && de.sensUnique ? 1 : 0) < 2) return true;
    const axe = de.terrePlein ? this.surRoute(route, sens, this.routes[route].L, 0) : this.surRoute(so.route, so.sens, 0, 0), bras = de.terrePlein ? this.surRoute(so.route, so.sens, 40, 0) : this.surRoute(route, sens, this.routes[route].L - 40, 0);
    return (bras.x - axe.x) * Math.cos(axe.cap) + (bras.z - axe.z) * Math.sin(axe.cap) > 0;
  }
  /** Suite qui repart d'où l'on vient. */
  private rebrousse(route: number, sens: number, so: SortieNoeud) { return Math.abs(tourner(this.surRoute(so.route, so.sens, 0, 0).cap - this.surRoute(route, sens, this.routes[route].L, 0).cap)) > 2; }
  /** Sens qui bute sur une voie rapide par le mauvais côté de son terre-plein : aucune suite permise, personne ne s'y engage. */
  private sansIssue(route: number, sens: number): boolean {
    const cle = `${route},${sens}`, su = this.impasses.get(cle); if (su !== undefined) return su; const n = this.noeudFin(route, sens), l = n === undefined ? [] : this.adjacence.get(n) ?? [];
    const nd = this.noeuds.get(n!); this.impasses.set(cle, false);
    // Une impasse dont on ne ressort pas ne vaut pas mieux.
    const v = nd?.voie !== undefined && l.length === 1 && nd.bras === 1 && !this.routes[route].r.sensUnique ? this.sansIssue(route, -sens) : nd?.voie !== undefined && l.some((q) => this.routes[q.route].r.terrePlein) && l.some((q) => q.route !== route) && l.length >= (this.noeuds.get(n!)?.bras ?? 0) && !l.some((q) => q.route !== route && this.duBonCote(route, sens, q, n!) && !this.rebrousse(route, sens, q)); this.impasses.set(cle, v); return v;
  }
  private choisirSortie(o: Usager, st: EtatReseau) {
    st.passage = null; st.autorise = false; st.sortie = null; st.oubli = this.oublie();
    const n = this.noeudFin(st.route, o.sens);
    if (n === undefined) return;
    const toutes = (this.adjacence.get(n) ?? []).filter((s) => this.duBonCote(st.route, o.sens, s, n)), autres = toutes.filter((s) => s.route !== st.route);
    // Sans autre issue, on fait demi-tour. Sinon les grands axes attirent plus de monde.
    const cap = this.surRoute(st.route, o.sens, this.ligne(st.route, o.sens), 0).cap;
    // Chaussée à sens séparés : on ne passe jamais dans l'autre sens. Carrefour dont des bras manquent encore (bord de la zone chargée) : la route continue, on ne fait pas demi-tour non plus.
    const { r } = this.routes[st.route], coupe = r.terrePlein || r.sensUnique || toutes.length < (this.noeuds.get(n)?.bras ?? 0);
    const angle = (r.terrePlein || (r.sensUnique && r.importance === 1)) && !this.noeuds.get(n)?.giratoire ? 1.4 : 2.4, droites = autres.filter((s) => Math.abs(tourner(this.surRoute(s.route, s.sens, this.routes[s.route].retrait[s.sens > 0 ? 0 : 1], 0).cap - cap)) < angle);
    if (coupe && !droites.length) return;
    const tous = droites.length ? droites : autres.length ? autres : toutes, menent = tous.filter((s) => !this.sansIssue(s.route, s.sens)), liste = [...(menent.length ? menent : tous)], imp = this.routes[st.route].r.importance;
    if (this.velo(this.usagers.indexOf(o))) { const l = liste.filter((s) => this.cyclable(s.route)); if (l.length) { liste.length = 0; liste.push(...l); } else { st.sortie = toutes.find((s) => s.route === st.route) ?? null; return; } }
    const poids = liste.map((s) => { const { importance: q, aire, bretelle } = this.routes[s.route].r; return aire && bretelle === "sortie" ? PART_AIRE : q === imp ? 3 : q < imp ? 2 : 1; });
    let t = this.alea() * poids.reduce((a, b) => a + b, 0), k = 0;
    while (k < liste.length - 1 && (t -= poids[k]) > 0) k++;
    // En plein duel, le poursuivant prend la même sortie que l'autre.
    const rival = st.course ? liste.find((s) => s.route === this.etats[st.course!.avec].route) : undefined;
    st.sortie = rival ?? liste[k] ?? null;
  }

  /** Horloge de la circulation, s : les feux tricolores la suivent. */
  temps = 0;
  private forces = new Map<number, number>();
  /** Carrefour où quelqu'un a trop attendu : il prend les devants, ceux qui peuvent encore freiner le laissent passer. */
  private initiatives = new Map<number, { qui: number; fin: number; repos: number }>();
  private liberNoeuds(i: number) { for (const l of this.reserves.values()) l.delete(i); }

  /** Pente de la route dans le sens de la marche. */
  private pente(o: Usager, st: EtatReseau) { const ro = this.routes[st.route], [k] = this.indice(ro, o.sens, st.s), a = ro.r.points[k], b = ro.r.points[k + 1]; return b ? (o.sens * (b.y - a.y)) / Math.max(0.5, b.s - a.s) : 0; }
  private vitesseConseillee(i: number, o: Usager, st: EtatReseau): number {
    const ro = this.routes[st.route], [k, t] = this.indice(ro, o.sens, st.s), v = ro.allures[o.sens > 0 ? 0 : 1];
    return Math.max(3, Math.min(VMAX_ROUTE[o.type], Math.min(v[k] + (v[k + 1] - v[k]) * t, this.pluie ? ro.humide : Infinity) * st.allure * (1 + 0.12 * this.folie) * (st.faute === "vite" ? 1.42 : 1) * this.empressement(i, v[k])) * (st.course ? 1.2 : 1));
  }
  /** Donne à l'usager un conducteur tiré selon sa voiture : beaucoup de bons conducteurs, quelques flâneurs, quelques pressés, plutôt en sportive. */
  private tirerConducteur(i: number) {
    const st = this.etats[i], t = this.usagers[i].type;
    st.genre = undefined; st.tenu = false; st.vague = 0; st.hate = 1; st.retro = 0; st.squatte = false; st.rear = 0;
    // Tirage à part : il ne décale pas la suite des hasards de la circulation.
    let g = Math.imul((i + 1) * 7919 + ++this.tires * 104729, 0x9e3779b1); g = Math.imul(g ^ (g >>> 15), 0x85ebca6b); g = (g ^ (g >>> 13)) >>> 0;
    if (this.erreurs > 0) { st.rear = (g % 1000) / 1000; st.squatte = ((g >>> 10) % 1000) / 1000 < 0.16 + 0.05 * this.folie; }
    if (TYPES[t].velo) { st.allure = 1; st.squatte = false; st.intervalle = 1.2; st.hate = 1; return; }
    // Le chauffeur d'une voiture-radar roule un peu sous la limite, sans jamais s'énerver.
    if (TYPES[t].radar) { st.allure = 0.91; st.squatte = false; st.rear = 0; st.intervalle = 1.9; st.douceur = 0.85; return; }
    if (this.erreurs <= 0 || TYPES[t].lourd) return;
    const noms = Object.keys(CONDUCTEURS) as Conducteur[];
    const poids = noms.map((n) => { const c = CONDUCTEURS[n]; return c.part * Math.max(0.1, 1 + c.sport * SPORT[t]) * (c.hate[0] > 1.1 ? 1 + 4 * this.folie + 3 * this.exces : 1 - (c.hate[0] < 0.95 ? 0.5 : 0.15) * this.folie) * (TYPES[t].modele === "campingcar" && c.hate[0] > 1.1 ? 0.1 : 1); });
    let a = this.alea() * poids.reduce((x, y) => x + y, 0), k = 0;
    while (k < noms.length - 1 && (a -= poids[k]) > 0) k++;
    const c = CONDUCTEURS[(st.genre = noms[k])], entre = ([x, y]: readonly [number, number]) => x + (y - x) * this.alea();
    st.hate = (1 + (entre(c.hate) - 1) * (c.hate[0] > 1.1 ? 0.8 + 0.5 * SPORT[t] : 1)) * (1 + (c.hate[0] > 1.1 ? 0.12 : 0) * (this.folie + this.exces)); st.intervalle = entre(c.distance); st.douceur = entre(c.nerf); st.allure = 1;
    // Distances : régulateur adaptatif enclenché, l'écart est tenu au mètre près ; au pied, il varie sans cesse, et certains collent par habitude, bien plus chez les imprudents.
    const tire = ((g >>> 5) % 997) / 997, dose = ((g >>> 15) % 991) / 991, fiche = TYPES[t].fiche, adapte = fiche !== undefined && equipementDe(TYPES[t].deux ? "moto" : "voiture", fiche).regulateur === "adaptatif";
    st.tenu = adapte && dose < 0.55 - 0.3 * this.folie; st.vague = st.tenu ? 0 : (0.12 + 0.28 * dose) * (1 + 0.5 * this.folie);
    if (st.tenu) st.intervalle = 1.4 + 0.6 * tire; else if (st.genre !== "flaneur" && tire < 0.18 + 0.4 * this.folie + (c.hate[0] > 1.1 ? 0.2 : 0)) st.intervalle = Math.min(st.intervalle, 0.55 + 0.35 * dose);
  }
  /** Temps laissé derrière celui qui précède, s : court au pas, où tout le monde se serre ; régulier au régulateur adaptatif, flottant au pied. */
  private distance(i: number): number {
    const st = this.etats[i], v = this.usagers[i].vit; if (st.tenu && v > 8) return st.intervalle;
    return Math.min(st.intervalle * (1 + (st.vague ?? 0) * Math.sin(this.temps * (0.13 + (i % 5) * 0.03) + i * 2.3)), 0.85 + v * 0.06) * (1 - 0.45 * this.folie) * (st.course ? 0.55 : this.fonceur(i) ? 0.65 : 1);
  }
  /** Pressé ou sportif d'un monde d'imprudents : c'est lui qui colle, zigzague, klaxonne et grille le feu. */
  private fonceur(i: number) { return this.folie > 0 && (this.etats[i].hate ?? 1) > 1.1; }
  /** Change le tempérament général ; les conducteurs déjà sur la route en changent aussi, sans attendre d'être remplacés. */
  changerErreurs(e: number) { if (e === this.erreurs) return; this.erreurs = e; this.prochaine = Math.min(this.prochaine, 6); this.prochainDuel = Math.min(this.prochainDuel, 12); this.usagers.forEach((o, i) => { if (!o.libre) this.tirerConducteur(i); }); }
  /** Écart à la limitation, réservé aux portions rapides : personne ne sort de la route dans une épingle pour gagner deux secondes. */
  private empressement(i: number, v: number) {
    const st = this.etats[i], o = this.usagers[i]; if (this.erreurs <= 0) return 1;
    // Personne ne tient son allure au kilomètre près : elle flotte de quelques pour cent, chacun à son rythme.
    let h = (st.hate ?? 1) * (1 + 0.025 * Math.sin(this.temps * (0.06 + (i % 7) * 0.008) + i * 1.7));
    if (st.course) { const a = this.usagers[st.course.avec], devant = (a.x - o.x) * Math.sin(o.cap) - (a.z - o.z) * Math.cos(o.cap) > 0; h = (devant ? 1.5 : 1.36) / st.allure; }
    return h <= 1 ? h : 1 + (h - 1) * borne((v - 8) / 12, 0.2, 1);
  }
  /** Lance un duel entre deux voitures qui se suivent, pas trop loin du joueur, pour deux à quatre kilomètres. */
  private lancerCourse(j: Vehicule) {
    if (!this.usagers.length) return false; // circuit fermé, ou circulation coupée
    for (let e = 0; e < 14; e++) {
      const i = Math.floor(this.alea() * this.usagers.length), o = this.usagers[i], st = this.etats[i], loin = Math.hypot(o.x - j.x, o.z - j.z);
      if (o.libre || st.sommeil > 0 || st.course || st.engage || TYPES[o.type].lourd || TYPES[o.type].radar || o.vit < 9 || loin < 30 || loin > 420) continue;
      const c = this.chercherDevant(i, o.d, 90, j), q = c ? c.qui : -1;
      if (q < 0 || this.usagers[q].libre || TYPES[this.usagers[q].type].lourd || TYPES[this.usagers[q].type].radar || this.etats[q].course || Math.cos(this.usagers[q].cap - o.cap) < 0.8) continue;
      // Il leur faut de la route : meneur dégagé, pas de carrefour tout proche, ni une rue lente.
      const e2 = this.etats[q], u2 = this.usagers[q];
      if (e2.engage || this.ligne(e2.route, u2.sens) - e2.s < 250 || this.vitesseConseillee(q, u2, e2) < 13 || this.chercherDevant(q, u2.d, 70, j)) continue;
      const reste = 2000 + this.alea() * 2000;
      st.course = { reste, avec: q }; this.etats[q].course = { reste, avec: i }; this.duels++;
      return true;
    }
    return false;
  }
  duels = 0; private prochainDuel = 25;

  private situer(o: Usager, st: EtatReseau) {
    // Une voiture tourne autour de son essieu arrière : sa caisse suit la tangente prise à cet essieu, sinon elle semble déraper.
    const ici = (s: number) => (st.engage && st.passage ? this.surPassage(st.passage, s, st.flanc?.d) : this.surRoute(st.route, o.sens, s, o.d)), p = ici(st.s);
    o.x = p.x; o.z = p.z;
    // Un poids lourd coupe vers l'intérieur : ses deux essieux restent sur la trajectoire, donc son milieu en dedans.
    if (o.dL > 3 && st.engage && st.passage) {
      const b = o.dL * 0.9, w = borne(Math.min(st.s, st.passage.longueur - st.s) / b, 0, 1), a = ici(Math.max(0, st.s - b * w)), q = ici(Math.min(st.passage.longueur, st.s + b * w));
      o.x = (a.x + q.x) / 2; o.z = (a.z + q.z) / 2;
    }
    o.cap = ici(Math.max(0, st.s - reculCap(o))).cap + o.biais; braquer(o);
    o.vx = Math.sin(o.cap) * o.vit; o.vz = -Math.cos(o.cap) * o.vit; o.s = st.s;
  }

  /** Point de la trajectoire prévue, `av` mètres plus loin. */
  private plusLoin(o: Usager, st: EtatReseau, av: number, d: number): { x: number; z: number; cap: number } {
    let s = st.s + av;
    const apres = (reste: number) => {
      const so = st.sortie!, ro = this.routes[so.route];
      return this.surRoute(so.route, so.sens, ro.retrait[so.sens > 0 ? 0 : 1] + reste, this.decalage(so.route, Math.min(st.voie, this.files(so.route) - 1)));
    };
    if (st.engage && st.passage) return s <= st.passage.longueur || !st.sortie ? this.surPassage(st.passage, s, st.flanc?.vise) : apres(s - st.passage.longueur);
    const fin = this.ligne(st.route, o.sens);
    if (s <= fin || !st.passage || !st.sortie) return this.surRoute(st.route, o.sens, s, d);
    s -= fin;
    return s <= st.passage.longueur ? this.surPassage(st.passage, s) : apres(s - st.passage.longueur);
  }

  /**
   * Le joueur est reposé ici : chacun garde son trajet. Qui se trouve à sa place avance ou recule un peu sur sa propre voie ; qui arrive derrière
   * roule assez doucement pour s'arrêter. Seul un véhicule qui n'a nulle part où aller est repris ailleurs.
   */
  fairePlace(xJ: number, zJ: number, capJ: number) {
    this.capJ = null; const s = Math.sin(capJ), c = Math.cos(capJ);
    for (let i = 0; i < this.usagers.length; i++) {
      const o = this.usagers[i], st = this.etats[i]; if (Math.hypot(o.x - xJ, o.z - zJ) > 60) continue;
      const vu = () => { const dx = o.x - xJ, dz = o.z - zJ; return { av: dx * s - dz * c, lat: Math.abs(dx * c + dz * s) }; }, garde = o.dL + 3.5, large = o.dl + 1.5;
      const gene = () => { const q = vu(); return Math.abs(q.av) < garde && q.lat < large + Math.abs(Math.sin(o.cap - capJ)) * o.dL; };
      if (o.libre) { if (Math.hypot(o.x - xJ, o.z - zJ) < 7) this.repositionner(i, xJ, zJ); continue; }
      if (gene()) {
        const s0 = st.s, { av } = vu(), dos = (av >= 0 ? 1 : -1) * (Math.cos(o.cap - capJ) >= 0 ? 1 : -1), base = garde + 1 - Math.abs(av); let mieux = false;
        if (!st.engage) for (const ds of [base * dos, (base + 7) * dos, (base + 14) * dos, -(2 * garde - base + 2) * dos, -(2 * garde - base + 10) * dos]) {
          const t = s0 + ds; if (t < this.routes[st.route].retrait[o.sens > 0 ? 0 : 1] + 1 || t > this.ligne(st.route, o.sens) - 1) continue;
          st.s = t; this.situer(o, st);
          if (!gene() && !this.usagers.some((a) => a !== o && Math.hypot(a.x - o.x, a.z - o.z) < a.dL + o.dL + 1.5 && Math.abs((a.x - o.x) * Math.cos(o.cap) + (a.z - o.z) * Math.sin(o.cap)) < a.dl + o.dl + 0.4)) { mieux = true; break; }
        }
        if (!mieux) { this.repositionner(i, xJ, zJ); continue; }
      }
      const q = vu(); if (q.av < 0 && q.lat < large && Math.cos(o.cap - capJ) > 0.5) o.vit = Math.min(o.vit, Math.sqrt(7 * Math.max(0, -q.av - garde)));
    }
  }
  degager(xJ: number, zJ: number) {
    this.capJ = null;
    for (let i = 0; i < this.usagers.length; i++) {
      // Les épaves restent, sauf celle qui se trouve sous le véhicule replacé.
      if (Math.hypot(this.usagers[i].x - xJ, this.usagers[i].z - zJ) < (this.usagers[i].libre ? 7 : 35)) this.repositionner(i, xJ, zJ);
    }
  }

  // --- Secours réels : place d'un usager sur le réseau, retour dans la circulation ou retrait.

  placeDe(o: Usager): { route: number; sens: 1 | -1; s: number; engage: Passage | null; sortie: SortieNoeud | null } | null { const st = this.etats[this.usagers.indexOf(o)]; return st && st.sommeil <= 0 ? { route: st.route, sens: o.sens, s: st.s, engage: st.engage ? st.passage : null, sortie: st.sortie } : null; }
  pointPassage(p: Passage, s: number) { return this.surPassage(p, s); }
  /** Petit accrochage : il reprend la route d'où il s'est rangé, cabossé mais roulant. */
  relancer(o: Usager, route: number, sens: 1 | -1, s: number, d: number) {
    const i = this.usagers.indexOf(o), st = this.etats[i]; if (!st) return; this.liberNoeuds(i);
    Object.assign(o, { libre: 0, suivi: undefined, choc: undefined, blessure: undefined, epave: undefined, range: undefined, immobile: undefined, bloque: 0, deport: false, klaxon: 0, w: 0, clignotant: 0, detresse: false, vol: undefined, freine: false, vit: 1, cabosse: true });
    Object.assign(st, { frontal: null, interfile: false, presse: false, geste: null, double: 0, passage: null, engage: false, autorise: false, quitte: -1, acc: 0, attente: 0, guet: 0, flanc: undefined, evite: 0, ignore: -2, ignoreT: 0, faute: null, fauteT: 0, course: null, voie: 0, route, s });
    o.sens = sens; o.d = d; o.biais = 0; o.biais = borne(tourner(o.cap - this.surRoute(route, sens, Math.max(0, s - reculCap(o)), d).cap), -0.5, 0.5); this.choisirSortie(o, st); this.situer(o, st);
  }
  /** Épave emportée : sa place revient à la circulation, ailleurs. */
  retirer(o: Usager, j: { x: number; z: number }) { const i = this.usagers.indexOf(o); if (i >= 0) this.repositionner(i, j.x, j.z); }

  // --- Petit choc : il se range, le conducteur descend voir, remonte et repart (`constatPnj.ts`)

  /** Conducteurs descendus de voiture : on lève le pied à leur hauteur, et l'on ne passe jamais dessus. */
  private aPied: readonly Dehors[] = [];
  /** Route à chaussées séparées, bretelle ou route rapide : personne n'y descend, on n'y cherche pas à se garer. */
  private rapide(route: number) { const { r } = this.routes[route]; return r.autoroute !== undefined || r.bretelle !== undefined || r.terrePlein !== undefined || (r.sensUnique && this.files(route) > 1) || r.vitesseMax >= 100; }
  private caractere(i: number) { return this.etats[i].hate ?? 1; }

  /**
   * Choc encaissé par qui roule : vrai s'il garde le volant. Jugé sur ce que sa propre vitesse a subi, pas sur l'allure : effleuré, il lève le pied et continue ;
   * tôle touchée, il ira se ranger ; au-delà, la voiture part en glissade (`liberer`) et `reprendreVolant` juge une fois arrêtée si elle roule encore.
   */
  toucher(o: Usager, vn: number, c?: Contact2D, autre?: Usager): boolean {
    const i = this.usagers.indexOf(o), T = TYPES[o.type]; if (i < 0 || !T || o.libre || o.porte) return false;
    const st = this.etats[i], sn = Math.sin(o.cap), cs = Math.cos(o.cap), dx = o.vx - sn * o.vit, dz = o.vz + cs * o.vit, dv = Math.hypot(dx, dz);
    // Violence rapportée aux masses, comme `partChoc`.
    const force = vn * Math.sqrt(Math.min(1, dv / Math.max(0.1, 1.1 * vn))); st.force = o.constat ? Math.max(st.force ?? 0, force) : force; if (!autre) o.choc = Math.max(o.choc ?? 0, force); // entre usagers, les secours jugent comme avant
    if (T.deux) { if (!tientDebout(o, vn, this.miroir ? () => 0.999 : undefined)) { this.liberer(o); return true; } }
    const sens = versCaisse(o, o.x - dx, o.z - dz), g = Math.min(o.dl / Math.max(1e-3, Math.abs(sens.x)), o.dL / Math.max(1e-3, Math.abs(sens.z))), ou = c ? versCaisse(o, c.px, c.pz) : { x: sens.x * g, z: sens.z * g }, zone = { x: borne(ou.x, -o.dl, o.dl), z: borne(ou.z, -o.dL, o.dL) };
    const p = palierChoc(dv, vn); if (!T.deux && p === "franc") { st.heurt = zone; st.contre = autre; return false; }
    if (p !== "effleure" && (T.lourd || T.radar || o.secours)) return false;
    o.cabosse = true; if (this.miroir) return true;
    o.vit = Math.max(0, Math.min(o.vit + 3, o.vx * sn - o.vz * cs)); if (!st.engage && !T.deux) st.ripe = borne(dx * cs + dz * sn, -FRANC_COTE, FRANC_COTE);
    o.vx = sn * o.vit; o.vz = -cs * o.vit;
    if (p === "effleure" || T.velo || (!st.engage && this.rapide(st.route))) {
      if (!st.geste) st.geste = { nom: "laisse", t: 1.6, d: 0, v: 0.75, frein: 0 };
      if (this.silence <= 0 && o.klaxon <= 0 && this.alea() < 0.35) { o.klaxon = 0.35; this.silence = SILENCE_KLAXON; }
    } else if (!o.constat) this.constater(i, "range", zone, autre);
    else if (!o.dehors && autre === undefined) o.constat.zone = zone;
    return true;
  }
  private constater(i: number, phase: Phase, zone: { x: number; z: number }, autre?: Usager) {
    const o = this.usagers[i], h = this.caractere(i), T = TYPES[o.type];
    o.constat = { phase, t: 0, duree: 1.5 + 1.5 * this.alea(), total: 0, zone, lenteur: lenteurDe(h), descend: !T.deux && descendra(h, this.alea()), arrete: false, parcouru: 0, depuis: 0, autre, u: 0, but: 0, sens: 1, porte: 0 };
    o.cabosse = true;
  }
  /** Parti en glissade, arrêté sans gravité et près de sa voie : il reprend le volant pour aller se ranger. */
  private reprendreVolant(i: number, v: number): boolean {
    const o = this.usagers[i], st = this.etats[i], T = TYPES[o.type]; if (st.juge || o.libre < 1.4 || v > 0.1) return false;
    st.juge = true; const force = Math.max(o.choc ?? 0, st.force ?? 0); if ((o.choc === undefined && st.force === undefined) || o.vol || o.immobile || o.range || T.deux || T.lourd || T.radar || o.secours || this.rapide(st.route)) return false;
    const p = st.engage && st.passage, lire = (s: number) => (p ? this.surPassage(p, s) : this.surRoute(st.route, o.sens, s, 0)), max = p ? p.longueur : this.ligne(st.route, o.sens) - 0.5, min = p ? 0 : this.routes[st.route].retrait[o.sens > 0 ? 0 : 1];
    let s = -1, loin = Infinity; for (let q = Math.max(min, st.s - 12); q <= Math.min(max, st.s + 40); q += 0.5) { const a = lire(q), e = (a.x - o.x) ** 2 + (a.z - o.z) ** 2; if (e < loin) { loin = e; s = q; } }
    if (s < 0) return false; { const a = lire(s); s += (o.x - a.x) * Math.sin(a.cap) - (o.z - a.z) * Math.cos(a.cap); } if (s < min || s > max) return false;
    if (cloue(force, (o.constat?.zone ?? st.heurt ?? { z: 0 }).z / o.dL)) return false;
    const a = lire(s), d = (o.x - a.x) * Math.cos(a.cap) + (o.z - a.z) * Math.sin(a.cap), travers = tourner(o.cap - lire(Math.max(0, s - reculCap(o))).cap), large = this.routes[st.route].r.largeur / 2;
    if (Math.abs(travers) > 0.8 || gravite({ choc: force, immobile: false, renverse: false, deuxRoues: false, travers }) !== "leger" || (p ? Math.abs(d) > 2.5 : d > large + 1.5 || d < -large + o.dl)) return false;
    if (p) { st.flanc = { vise: 0, d, fin: s + 6 }; const n = this.noeudFin(st.route, o.sens); if (n !== undefined) (this.reserves.get(n) ?? this.reserves.set(n, new Set()).get(n)!).add(i); }
    else { o.d = d; st.flanc = undefined; st.autorise = false; st.passage = null; st.voie = 0; for (let f = 1; f < this.files(st.route); f++) if (Math.abs(d - this.decalage(st.route, f)) < Math.abs(d - this.decalage(st.route, st.voie))) st.voie = f; }
    const zone = o.constat?.zone ?? st.heurt ?? { x: 0, z: -o.dL }; Object.assign(o, { libre: 0, epave: undefined, biais: travers, vit: 0, w: 0, vx: 0, vz: 0, bloque: 0, deport: false });
    Object.assign(st, { s, acc: 0, attente: 0, geste: null, double: 0, ripe: 0, faute: null, course: null, recul: 0 }); this.constater(i, "sonne", zone, st.contre?.constat || st.contre?.libre ? st.contre : undefined); st.contre = undefined; return true;
  }
  /** Peut-on s'y garer ? Ni carrefour, ni pont ou galerie, ni virage serré, ni péage. */
  private garable(i: number, s: number): boolean {
    const o = this.usagers[i], st = this.etats[i], ro = this.routes[st.route], [k] = this.indice(ro, o.sens, s);
    return !st.engage && !o.deport && st.voie === 0 && ro.r.niveau === 0 && !this.rapide(st.route) && !ro.r.peage && s > ro.retrait[o.sens > 0 ? 0 : 1] + o.dL + 10 && s < this.ligne(st.route, o.sens) - o.dL - 14 && Math.abs(ro.r.points[k].courbure) < 1 / 45;
  }
  /** Écart à l'axe une fois rangé : deux roues dans l'herbe si rien ne gêne, sinon le long de la rive ou du trottoir. */
  private bord(i: number, av: number): number {
    const o = this.usagers[i], st = this.etats[i], { r } = this.routes[st.route], demi = r.largeur / 2 - o.dl, n = this.decalage(st.route, 0);
    if (!r.agglo && !(o.sens > 0 ? r.trottoirD : r.trottoirG)) for (const e of [0.7, 0.35]) if (this.solLibre(i, demi + o.dl * e, av + o.dL * 2)) return Math.max(n, demi + o.dl * e);
    return Math.max(n, demi - 0.12);
  }
  /** Allure et distance d'arrêt de qui cherche où se ranger, ou reste garé. */
  private chercherPlace(i: number): { v0: number; arret: number } {
    const o = this.usagers[i], st = this.etats[i], k = o.constat!; if (k.phase !== "range") return { v0: 0.5, arret: 0 };
    if (k.stop && k.stop.route !== st.route) k.stop = undefined;
    if (!k.stop) { const av = Math.max(11, (o.vit * o.vit) / 4); if (this.garable(i, st.s + av)) k.stop = { route: st.route, s: st.s + av, d: this.bord(i, av) }; }
    if (!k.stop) return { v0: st.engage ? 7 : 8.5, arret: Infinity };
    const reste = Math.max(0, k.stop.s - st.s); return { v0: Math.min(8.5, 1.2 + Math.sqrt(3 * reste)), arret: reste };
  }
  /** Conducteur à pied tout près : on passe au ralenti. */
  private allurePres(o: Usager): number {
    const s = Math.sin(o.cap), c = Math.cos(o.cap); let v = Infinity;
    for (const p of this.aPied) { const dx = p.x - o.x, dz = p.z - o.z, lo = dx * s - dz * c - o.dL, la = Math.abs(dx * c + dz * s) - o.dl; if (lo > -2 * o.dL - 1 && lo < 70 && la < 2.2) v = Math.min(v, Math.sqrt((4 + 3 * Math.max(0, la)) ** 2 + 3.5 * Math.max(0, lo - 3))); }
    return v;
  }
  /** Feux d'un véhicule en constat : détresse dès qu'il se range, clignotant pour repartir. */
  private signaler(o: Usager, st: EtatReseau) {
    const k = o.constat!; o.detresse = k.phase !== "pret" && (k.stop !== undefined || k.phase === "sonne"); o.clignotant = k.phase === "pret" ? -1 : 0;
    if (k.phase !== "range") { st.acc = Math.min(st.acc, -3); st.reveil = undefined; if (k.arrete) o.freine = k.phase === "pret"; }
  }
  private finirConstat(o: Usager) { o.constat = o.dehors = undefined; o.detresse = false; o.bloque = 0; }
  /** Repartir : personne n'arrive derrière dans la file ; après une longue attente, on se contente d'un créneau plus court. */
  private peutPartir(i: number, j: Vehicule, t: number): boolean {
    const o = this.usagers[i], st = this.etats[i], n = this.decalage(st.route, 0), h = t > 14 ? 1.7 : 3.4; if (!this.fileLibre(i, n, o.dL + 4, o.dL + 4, j) && t < 25) return false;
    return !this.menaces(i, j, 110).some((m) => { const p = versCaisse(o, m.x, m.z), v = m.vx * Math.sin(o.cap) - m.vz * Math.cos(o.cap); return v > 1 && p.x < o.dl + 1 && p.x > -o.dl - m.dl - 3 && p.z > 0 && p.z - o.dL - m.dL < 4 + v * h; });
  }
  private menaces(i: number, j: Vehicule, R: number): Menace[] {
    const o = this.usagers[i], l: Menace[] = [], noter = (a: Menace & { y?: number }) => { if (Math.abs(a.x - o.x) < R && Math.abs(a.z - o.z) < R && !autreEtage(o, a)) l.push(a); };
    for (const v of this.police ? [j, this.police] : [j]) { const s = Math.sin(v.cap), c = Math.cos(v.cap); noter({ x: v.x, z: v.z, y: v.y, cap: v.cap, vx: v.u * s + v.v * c, vz: -v.u * c + v.v * s, dl: v.gabarit.demiLargeur, dL: v.gabarit.demiLongueur }); }
    for (const a of this.usagers) if (a !== o) noter(a); for (const a of this.joueurs) noter(a); for (const a of this.barrages) noter(a); return l;
  }
  private vivreConstat(i: number, dt: number, j: Vehicule) {
    const o = this.usagers[i], st = this.etats[i], k = o.constat!; k.t += dt; k.total += dt; if (k.arrete) k.depuis += dt;
    const passer = (phase: Phase, duree = 0) => { k.phase = phase; k.t = 0; k.duree = duree; };
    if (this.loinDesJoueurs(o.x, o.z, j.x, j.z) > OUBLI_CONSTAT || k.total > CONSTAT_MAX) return this.finirConstat(o);
    if (k.phase === "sonne") { if (k.t > k.duree) passer("range"); return; }
    if (k.phase === "range") {
      k.parcouru += o.vit * dt;
      // Garé ; ou arrêté derrière un autre, déjà au bord : ce sera là.
      const ici = o.vit < 0.15 && !st.rouge && !st.engage && k.stop !== undefined && (k.stop.s - st.s < 2.5 || (st.attente > 1.5 && this.garable(i, st.s)));
      if (ici) { o.vit = 0; k.arrete = true; k.stop = { route: st.route, s: st.s, d: o.d }; passer("arret", 0.8 + 0.8 * this.alea()); }
      else if (k.parcouru > CHERCHE_MAX || k.t > 45) this.finirConstat(o);
      return;
    }
    o.vit = 0; const M = this.menaces(i, j, 60), marche = 1.35 / Math.sqrt(k.lenteur), hate = this.usagers.some((a) => a.bloque > 5 && !a.constat && !a.libre && Math.hypot(a.x - o.x, a.z - o.z) < 45);
    if (k.phase === "pret") { if (k.t > 0.8 && this.peutPartir(i, j, k.t)) this.finirConstat(o); return; }
    if (k.phase === "fenetre") { if (k.t > k.duree) passer("pret"); return; }
    if (k.phase === "arret") {
      if (k.t < k.duree) return;
      const droite = () => [-0.6, 0, 0.6].every((z) => { const p = versMonde(o, o.dl + TOUR, z * o.dL); return !this.decor || !this.decor(p.x, p.z).some((b) => testerObstacle({ x: p.x, z: p.z, cap: 0, dl: 0.28, dL: 0.28 } as Corps, b, o.y)); });
      if (!k.descend || this.usagers.filter((a) => a.dehors).length >= DEHORS_MAX) return passer("fenetre", (3 + 3 * this.alea()) * k.lenteur);
      const [g, d] = portieres(o), porte = !gaucheExposee(o, M, 6) ? g : droite() ? d : -1;
      if (porte < 0) { if (k.t > k.duree + 5) passer("fenetre", 3); return; }
      k.u = k.porte = porte; const p = lieu(o, porte); if (esquiver({ ...p, cap: 0, vit: 0, pose: "marche", tour: 1 }, M, o, dt) !== "libre") return void (k.t > k.duree + 5 && passer("fenetre", 3));
      o.dehors = { ...p, cap: vers(o, p), vit: 0, pose: "marche", tour: k.autre && this.usagers.indexOf(k.autre) < i ? -1 : 1 }; passer("sort", 0.7); return;
    }
    const q = o.dehors; if (!q) return passer("pret");
    const aller = (but: number) => { k.but = but; k.sens = sensVers(o, k.u, but); }, suivre = (pas: number) => { const fini = longer(o, k, pas), p = lieu(o, k.u); return { fini, p }; };
    const rentrer = () => { const [g, d] = portieres(o); k.porte = gaucheExposee(o, M, 5) ? d : g; aller(k.porte); q.pose = "marche"; passer("revient"); };
    let p = { x: q.x, z: q.z }, regarde: { x: number; z: number } | null = null; const avant = { x: q.x, z: q.z }, autre = k.autre, sien = autre?.constat;
    if (k.phase === "sort") { if (k.t > k.duree) { aller(abscisse(o, k.zone.x, k.zone.z)); passer("va"); } }
    else if (k.phase === "va" || k.phase === "revient") {
      // Une voiture vient longer la sienne : il presse le pas.
      const r = suivre((gaucheExposee(o, M, 4) ? 2.2 : 1) * marche * dt); p = r.p;
      if (r.fini) { if (k.phase === "va") { const long = (k.but === k.porte ? 0 : chemin(o, k.porte, k.but, k.sens)) / marche; passer("regarde", autre ? 2.5 : regard(k.lenteur, 2 * long, this.alea())); } else { regarde = o; passer("monte", 0.6); } }
    } else if (k.phase === "regarde") {
      q.pose = k.t % 4.6 > 0.4 && k.t % 4.6 < 3.5 && k.t < k.duree - 0.4 ? "penche" : "marche"; regarde = versMonde(o, k.zone.x * 0.8, k.zone.z * 0.9);
      if (k.t > k.duree || (hate && k.t > 2)) {
        // Deux conducteurs rangés l'un derrière l'autre se retrouvent sur le bas-côté ; de part et d'autre de la route, chacun reste de son côté.
        const ensemble = autre && sien && !hate && Math.cos(autre.cap - o.cap) > 0.8 && Math.hypot(autre.x - o.x, autre.z - o.z) < 22 && (sien.phase !== "fenetre" && sien.phase !== "pret" && sien.phase !== "revient" && sien.phase !== "monte");
        if (ensemble) { if (sien.descend) { q.pose = "marche"; aller(coin(o, versCaisse(o, autre.x, autre.z).z > 0)); passer("rejoint"); } else rentrer(); } else if (!autre || k.t > k.duree + 2 || hate) rentrer();
      }
    } else if (k.phase === "rejoint") {
      const derriere = autre ? versCaisse(o, autre.x, autre.z).z < 0 : false, r = suivre(marche * dt); p = r.p;
      if (!autre?.constat || k.t > 14) rentrer();
      else if (r.fini && derriere) { // celui de derrière marche jusqu'à l'arrière de la voiture de devant
        const c = lieu(autre, coin(autre, true)), b = { x: c.x - Math.sin(autre.cap) * 0.95, z: c.z + Math.cos(autre.cap) * 0.95 }, D = Math.hypot(b.x - avant.x, b.z - avant.z), a = Math.min(1, (marche * dt) / Math.max(1e-3, D)); p = { x: avant.x + (b.x - avant.x) * a, z: avant.z + (b.z - avant.z) * a }; if (D < 0.1) passer("parle", 4 + 2.5 * this.alea());
      } else if (r.fini && autre.constat.phase === "parle" && autre.dehors) passer("parle", autre.constat.duree);
      else if (r.fini && autre.dehors) regarde = autre.dehors;
    } else if (k.phase === "parle") { q.pose = "parle"; if (autre?.dehors) regarde = autre.dehors; if (k.t > k.duree || !autre?.dehors || hate) { q.pose = "marche"; passer("retour"); } }
    else if (k.phase === "retour") { const b = lieu(o, k.u), D = Math.hypot(b.x - q.x, b.z - q.z), a = Math.min(1, (marche * dt) / Math.max(1e-3, D)); p = { x: q.x + (b.x - q.x) * a, z: q.z + (b.z - q.z) * a }; if (D < 0.1) rentrer(); }
    else if (k.phase === "monte") { regarde = o; if (k.t > k.duree) { o.dehors = undefined; return passer("pret"); } }
    // Écarté par un véhicule, il revient à sa place au pas de course, jamais d'un saut.
    const ex = p.x - q.x, ez = p.z - q.z, e = Math.hypot(ex, ez), max = 2.6 * dt; if (e > max) { q.x += (ex / e) * max; q.z += (ez / e) * max; } else { q.x = p.x; q.z = p.z; }
    if (esquiver(q, M, o, dt) === "coince") { o.dehors = undefined; return passer("pret"); } // remonté aussitôt
    const fait = Math.hypot(q.x - avant.x, q.z - avant.z); q.vit += (fait / Math.max(1e-3, dt) - q.vit) * Math.min(1, 10 * dt);
    if (regarde) pivoter(q, vers(q, regarde), dt); else if (fait > 0.2 * dt) pivoter(q, vers(avant, q), dt);
  }

  liberer(o: Usager) {
    o.epave = o.libre > 1 ? EPAVE_MAX : o.epave ?? dureeEpave(this.alea());
    if (o.libre) return;
    o.constat = o.dehors = undefined; { const st = this.etats[this.usagers.indexOf(o)]; if (st) { st.juge = false; st.ripe = 0; } }
    // Il klaxonnait au moment du choc : une fois sur deux, l'avertisseur reste coincé quelque temps.
    if (o.klaxon > 0 && this.alea() < 0.5) o.klaxon = 4 + (KLAXON_COINCE - 4) * this.alea() ** 2;
    o.libre = 1e-3;
    this.liberNoeuds(this.usagers.indexOf(o));
  }
  /** Ce que faisait cet usager à l'instant du choc. `avant` : le joueur une seconde plus tôt, pour savoir par où il est arrivé. */
  temoigner(o: Usager, avant: { x: number; z: number; cap: number }): Temoignage {
    const i = this.usagers.indexOf(o), st = this.etats[i]; if (!st) return { epave: o.libre > 0, faute: null, axe: null, deboite: false, noeud: null };
    const r = this.routes[st.route].r, loinDe = (n: NoeudTrafic, p: { x: number; z: number }) => Math.hypot(n.x - p.x, n.z - p.z);
    let noeud: Temoignage["noeud"] = null;
    for (const id of [this.noeudFin(st.route, o.sens), st.quitte]) {
      const n = id === undefined || id < 0 ? undefined : this.noeuds.get(id); if (!n || n.voie || (!st.engage && loinDe(n, o) > (n.giratoire?.rExt ?? n.rayon ?? 8) + 9)) continue;
      // Par quelle branche le joueur est-il arrivé ? Celle qu'il remontait, à rebours de sa sortie.
      let route = -1, mieux = 0.6;
      for (const so of this.adjacence.get(n.id) ?? []) { const B = this.surRoute(so.route, so.sens, Math.min(this.routes[so.route].L, Math.max(4, loinDe(n, avant))), 0), k = -Math.cos(avant.cap - B.cap) - Math.hypot(B.x - avant.x, B.z - avant.z) / 40; if (k > mieux) { mieux = k; route = so.route; } }
      const rouge = (q: number) => { const g = q < 0 ? undefined : n.feux?.groupes[this.routes[q].r.id]; return n.feux !== undefined && g !== undefined && etatFeu(n.feux, g, this.temps - 1) === "rouge"; };
      noeud = { giratoire: Boolean(n.giratoire), engageO: st.engage, dansAnneauJ: Boolean(n.giratoire) && loinDe(n, avant) < n.giratoire!.rExt + 0.5, feuJ: rouge(route), feuO: rouge(st.route), rangJ: route < 0 ? null : this.routes[route].r.importance, rangO: r.importance, gaucheO: st.engage && (st.passage?.angle ?? 0) < -0.45 };
      break;
    }
    return { epave: o.libre > 0, faute: st.faute, axe: r.bretelle ? null : o.d, deboite: !st.engage && (o.deport || Math.abs(o.d - this.decalage(st.route, st.voie)) > 0.9), noeud };
  }

  // --- Décisions

  /** Premier véhicule sur la trajectoire prévue : son écart pare-chocs à pare-chocs et sa vitesse. */
  private chercherDevant(i: number, d: number, portee: number, j: Vehicule): { ecart: number; v: number; qui: number } | null {
    const o = this.usagers[i], st = this.etats[i];
    const proches: { x: number; z: number; cap: number; dl: number; dL: number; vx: number; vz: number; qui: number }[] = [];
    const sJ = Math.sin(j.cap), cJ = Math.cos(j.cap), gJ = j.gabarit;
    const noter = (x: number, z: number, cap: number, dl: number, dL: number, vx: number, vz: number, qui: number) => {
      if (Math.abs(x - o.x) < portee + 12 && Math.abs(z - o.z) < portee + 12) proches.push({ x, z, cap, dl, dL, vx, vz, qui });
    };
    if (!autreEtage(o, j)) noter(j.x, j.z, j.cap, gJ.demiLargeur, gJ.demiLongueur, j.u * sJ + j.v * cJ, -j.u * cJ + j.v * sJ, -1);
    const q = this.police; if (q && !autreEtage(o, q)) { const s = Math.sin(q.cap), c = Math.cos(q.cap); noter(q.x, q.z, q.cap, q.gabarit.demiLargeur, q.gabarit.demiLongueur, q.u * s + q.v * c, -q.u * c + q.v * s, -3); }
    for (const a of this.joueurs) if (!autreEtage(o, a)) noter(a.x, a.z, a.cap, a.dl, a.dL, a.vx, a.vz, -6);
    for (const a of this.barrages) if (!autreEtage(o, a)) {
      noter(a.x, a.z, a.cap, a.dl, a.dL, a.vx, a.vz, -4);
      // Une dépanneuse va prendre la voie d'en face pour passer l'accident : qui arrive en face s'arrête avant.
      if (a.cede && Math.cos(a.cede.cap - o.cap) < -0.6) noter(a.cede.x, a.cede.z, a.cede.cap, 1.4, 0.4, 0, 0, -5);
    }
    for (const a of this.aPied) noter(a.x, a.z, 0, 0.35, 0.35, 0, 0, -7);
    // Dans un carrefour, celui qui attend derrière sa ligne n'est pas un obstacle : il cède, on passe devant lui.
    const nd = st.engage ? this.noeudFin(st.route, o.sens) : undefined;
    const cede = (k: number) => { const e = this.etats[k], a = this.usagers[k]; return nd !== undefined && !e.engage && !a.libre && !a.deport && a.vit < 1 && this.noeudFin(e.route, a.sens) === nd && this.ligne(e.route, a.sens) - e.s < 40; };
    this.usagers.forEach((a, k) => { if (k !== i && !(st.ignoreT > 0 && st.ignore === k) && !cede(k) && !autreEtage(o, a)) noter(a.x, a.z, a.cap, a.dl, a.dL, a.vx, a.vz, k); });
    if (!proches.length) return null;
    // Coincé en plein contournement, il finit de passer au ras, au pas, au lieu de barrer la route pour toujours.
    // Un cycliste compte avec l'espace qu'on lui doit en le doublant.
    const cote = this.margeVelo(i), pas = 2.5, marge = o.deport && !st.double && o.vit < 3 ? 0.06 : 0.3;
    for (let av = 0; av <= portee + o.dL; av += pas) {
      const p = this.plusLoin(o, st, av, d), s = Math.sin(p.cap), c = Math.cos(p.cap);
      let mieux: { ecart: number; v: number; qui: number } | null = null;
      for (const a of proches) {
        const dx = a.x - p.x, dz = a.z - p.z, lo = dx * s - dz * c, la = Math.abs(dx * c + dz * s);
        const da = a.cap - p.cap, ca = Math.abs(Math.cos(da)), sa = Math.abs(Math.sin(da));
        const demiL = a.dL * ca + a.dl * sa, demil = a.dl * ca + a.dL * sa;
        // Seul compte ce qui touche la bande balayée par ce pas.
        if (lo + demiL < 0 || lo - demiL > pas || la > o.dl + demil + (a.qui >= 0 && cote > marge && this.velo(a.qui) ? cote : marge)) continue;
        if (av === 0 && lo <= 0) continue; // déjà à côté ou derrière
        const ecart = av + lo - demiL - o.dL;
        if (!mieux || ecart < mieux.ecart) mieux = { ecart, v: a.vx * s - a.vz * c, qui: a.qui };
      }
      if (mieux) return mieux;
    }
    return null;
  }

  /** Vrai si la file décalée de `d` est libre entre `ar` mètres derrière et `av` mètres devant. */
  private fileLibre(i: number, d: number, ar: number, av: number, j: Vehicule, serre = 0.35): boolean {
    const o = this.usagers[i], st = this.etats[i], cote = this.margeVelo(i);
    for (let q = -ar; q <= av; q += 4) {
      const s = st.s + q;
      if (s < 0 || s > this.routes[st.route].L) continue;
      const p = this.surRoute(st.route, o.sens, s, d);
      const s1 = Math.sin(p.cap), c1 = Math.cos(p.cap);
      // Emprise réelle de l'autre véhicule, tourné comme il l'est, face à la bande qu'on veut suivre.
      const gene = (x: number, z: number, cap: number, dl: number, dL: number, marge = serre) => {
        const dx = x - p.x, dz = z - p.z;
        if (Math.abs(dx) > 9 || Math.abs(dz) > 9) return false;
        const ca = Math.abs(Math.cos(cap - p.cap)), sa = Math.abs(Math.sin(cap - p.cap));
        return Math.abs(dx * s1 - dz * c1) < dL * ca + dl * sa + 2 && Math.abs(dx * c1 + dz * s1) < dl * ca + dL * sa + o.dl + marge;
      };
      for (const a of this.police ? [j, this.police] : [j]) if (!autreEtage(o, a) && gene(a.x, a.z, a.cap, a.gabarit.demiLargeur, a.gabarit.demiLongueur)) return false;
      if (this.aPied.some((a) => gene(a.x, a.z, 0, 0.35, 0.35))) return false;
      if ([...this.barrages, ...this.joueurs].some((a) => !autreEtage(o, a) && gene(a.x, a.z, a.cap, a.dl, a.dL))) return false;
      if (this.usagers.some((a, k) => k !== i && !autreEtage(o, a) && gene(a.x, a.z, a.cap, a.dl, a.dL, this.velo(k) ? cote : serre))) return false;
    }
    return true;
  }

  /** Ce que porte le sol autour d'un point : on ne contourne pas un accident à travers un arbre ou une glissière. */
  decor: ((x: number, z: number) => Obstacle[]) | null = null;
  /** Vrai si rien de dur ne borde la route sur `av` mètres, à l'écart `d` de l'axe. */
  /** Hauteur du sol hors de la chaussée, si la carte la donne. */ relief: ((x: number, z: number, y: number) => number) | null = null;
  /** Un fossé ou un talus à cet endroit : plus d'un demi-mètre sous la chaussée, ou au-dessus. */
  private talus(p: { x: number; z: number; y?: number }): boolean { return this.relief !== null && p.y !== undefined && Math.abs(this.relief(p.x, p.z, p.y + 0.5) - p.y) > 0.5; }
  private solLibre(i: number, d: number, av: number): boolean {
    const o = this.usagers[i], st = this.etats[i]; if (!this.decor) return true;
    for (let q = 2; q <= av; q += 2.5) { const p = this.surRoute(st.route, o.sens, st.s + q, d); if (this.talus(p)) return false; const k = { x: p.x, z: p.z, cap: p.cap, dl: o.dl + 0.1, dL: 1.4 } as Corps; if (this.decor(p.x, p.z).some((b) => testerObstacle(k, b, o.y))) return false; }
    return true;
  }
  /** Il est lui-même pris dans l'accident et n'arrive pas à s'en sortir : ceux qui le suivent ne l'attendent plus, ils cherchent leur propre passage. */
  private coince(k: number): boolean { const a = this.usagers[k], e = this.etats[k]; return !e.rouge && !e.engage && !a.constat && a.vit < 0.3 && !e.plan && e.attente > 6 && (e.essais ?? 0) > 2; }
  /** Distance de l'avant au bout de tout ce qui est arrêté à la suite dans la file : deux épaves pare-chocs contre pare-chocs se passent d'un coup. */
  private finAmas(i: number, ecart: number, j: Vehicule): number {
    const o = this.usagers[i], st = this.etats[i], n = this.decalage(st.route, st.voie), l: [number, number][] = [];
    const noter = (x: number, z: number, cap: number, dl: number, dL: number) => {
      if (Math.hypot(x - o.x, z - o.z) > 75) return; let mieux = Infinity, lo = 0, la = 0, c = 0;
      for (let q = 0; q < 72; q += 4) { const p = this.surRoute(st.route, o.sens, st.s + q, n), dx = x - p.x, dz = z - p.z, d2 = dx * dx + dz * dz; if (d2 < mieux) { mieux = d2; c = cap - p.cap; lo = q + dx * Math.sin(p.cap) - dz * Math.cos(p.cap); la = Math.abs(dx * Math.cos(p.cap) + dz * Math.sin(p.cap)); } }
      const ca = Math.abs(Math.cos(c)), sa = Math.abs(Math.sin(c)), long = dL * ca + dl * sa; if (lo + long > o.dL && la < o.dl + dl * ca + dL * sa + 0.3) l.push([lo - long - o.dL, lo + long - o.dL]);
    };
    this.usagers.forEach((a, k) => { if (a !== o && (enPanne(a) || (k !== i && this.coince(k))) && !autreEtage(o, a)) noter(a.x, a.z, a.cap, a.dl, a.dL); });
    for (const a of this.barrages) if (a.secours && a.vit < 0.5 && !autreEtage(o, a)) noter(a.x, a.z, a.cap, a.dl, a.dL);
    for (const a of this.police ? [j, this.police] : [j]) if (a.vitesse < 0.3 && !autreEtage(o, a)) noter(a.x, a.z, a.cap, a.gabarit.demiLargeur, a.gabarit.demiLongueur);
    let fin = ecart + 4; for (const [a, b] of l.sort((u, v) => u[0] - v[0])) if (a < fin + o.dL * 2 + 9) fin = Math.max(fin, b);
    return fin;
  }
  /** Route barrée par un accident : le passage le plus proche de sa file, sans gêner personne si possible. Voie d'en face si elle est vide ; sinon le bas-côté, du bon côté d'abord. */
  private contourner(i: number, ecart: number, j: Vehicule): boolean {
    const o = this.usagers[i], st = this.etats[i], T = TYPES[o.type], { r } = this.routes[st.route], normal = this.decalage(st.route, st.voie), fin = this.finAmas(i, ecart, j), presse = o.bloque > 2.5, demi = r.largeur / 2 - o.dl;
    // Plus il attend, plus il ose s'écarter dans l'herbe, toujours sur un sol où l'on roule (`solLibre`) : ni talus raide, ni mur, ni arbre.
    const ose = r.agglo ? 0 : Math.min(1.6, Math.max(0, o.bloque - 4) * 0.4), herbe = r.niveau !== 0 || !presse ? -0.1 : r.agglo ? 1.1 : 1.9 + ose;
    // Comme le veut le code : rester sur la chaussée. À droite s'il y a la place, sinon par la gauche dès que la voie d'en face est libre ; le bas-côté ne sert que si l'on ne peut pas faire autrement.
    const braque = 1.2 + 0.65 * Math.max(0, ecart); // trop près pour braquer autant : il reculera d'abord
    const serres = presse ? [0.35, 0.12] : [0.35], droite = (de: number, a: number) => { for (const serre of serres) for (let d = de; d <= a + 0.01; d += 0.2) if (Math.abs(d - o.d) < braque && this.fileLibre(i, d, 2, fin + o.dL + 1, j, serre) && (this.files(st.route) < 2 || this.voisinage(i, d, j)) && (d <= demi || this.solLibre(i, d, fin + o.dL * 2 + 2))) { o.deport = true; st.evite = d; return true; } return false; };
    if (droite(normal, demi - 0.1) || this.parLaGauche(i, fin, normal, demi, ose, presse, braque, j)) return true;
    return herbe > 0 && o.bloque > (this.files(st.route) > 1 ? 2.5 : 5) && droite(Math.max(normal, demi - 0.1), demi + herbe);
  }
  /** Par la gauche : voie d'en face sur une petite route, file de gauche sur une grande. */
  private parLaGauche(i: number, fin: number, normal: number, demi: number, ose: number, presse: boolean, braque: number, j: Vehicule): boolean {
    const o = this.usagers[i], st = this.etats[i], T = TYPES[o.type], { r } = this.routes[st.route];
    // Par la gauche, il faut une place où se rabattre et personne en face, sinon on boucherait les deux sens.
    const L0 = fin + o.dL + 2.5; if (this.files(st.route) < 2 && (!this.fileLibre(i, normal, -L0, L0 + o.dL * 2 + 5, j) || !this.faceLibre(i, j))) return false;
    // Quelqu'un d'arrêté dans la voie d'en face : on ne se glisse pas de l'autre côté de lui, on attend qu'il soit passé.
    const s = Math.sin(o.cap), c = Math.cos(o.cap); if (this.usagers.some((a, k) => { if (k === i || a.libre || Math.cos(a.cap - o.cap) > -0.5) return false; const dx = a.x - o.x, dz = a.z - o.z, lo = dx * s - dz * c; return lo > -o.dL - a.dL - 6 && lo < Math.max(26, fin + o.dL + 6) + a.dL + 3 && Math.abs(dx * c + dz * s) < 6 && -a.d < normal - 1; })) return false;
    // Quelqu'un passe déjà devant lui : il le suit dans sa trace s'il y tient, et ne cherche pas à le déborder.
    const k = this.usagers.findIndex((a, n) => { if (n === i || a.libre || !a.deport || this.etats[n].route !== st.route || a.sens !== o.sens) return false; const e = this.etats[n].s - st.s; return e > 0 && e < 36 && this.etats[n].evite < normal - 1; });
    if (k >= 0) { const a = this.usagers[k], e = this.etats[k]; if (a.vit < 1.5 || e.s - st.s < o.dL + a.dL + 3 || o.dl > a.dl + 0.15) return false; o.deport = true; st.evite = e.evite; return true; }
    for (const serre of presse && this.files(st.route) < 2 ? [0.35, 0.12] : [0.35]) for (let d = Math.min(normal, 0.6); d >= (this.files(st.route) > 1 ? o.dl - 0.5 : -demi - (T.lourd || r.niveau !== 0 || !presse ? 0 : 1.1 + ose)); d -= 0.3) if (Math.abs(d - o.d) < braque && this.fileLibre(i, d, 6, Math.max(26, fin + o.dL + 6), j, serre) && (d >= -demi || this.solLibre(i, d, fin + o.dL * 2 + 2))) { o.deport = true; st.evite = d; return true; }
    return false;
  }

  /** Passages trouvés devant un accident : où, à quel écart, par qui en dernier. Le premier cherche, les suivants prennent sa trace. */
  private traces: { route: number; sens: number; s: number; d: number; dl: number; quand: number; voie: number }[] = [];
  private noterTrace(o: Usager, st: EtatReseau) {
    const t = this.traces.find((q) => q.route === st.route && q.sens === o.sens && Math.abs(q.s - st.s) < 45);
    if (t) Object.assign(t, { s: st.s, d: st.evite, dl: o.dl, quand: this.temps }); else this.traces.push({ route: st.route, sens: o.sens, s: st.s, d: st.evite, dl: o.dl, quand: this.temps, voie: -1 });
    this.traces = this.traces.filter((q) => this.temps - q.quand < 60);
  }
  /** Prend le passage déjà ouvert, au pas. Deux files s'y engagent une voiture sur deux. */
  private suivreTrace(i: number, chef: { ecart: number }, j: Vehicule): boolean {
    const o = this.usagers[i], st = this.etats[i]; if (o.vit > 3 || TYPES[o.type].velo) return false;
    const t = this.traces.find((q) => q.route === st.route && q.sens === o.sens && this.temps - q.quand < 60 && q.s > st.s && q.s - st.s < 60); if (!t || o.dl > t.dl + 0.2) return false;
    // Par la voie d'en face, ce sont les deux files qui s'entendent (`alterner`).
    const normal = this.decalage(st.route, st.voie); if (this.files(st.route) < 2 && (t.d < normal || (t.d > this.routes[st.route].r.largeur / 2 - o.dl + 0.05 && o.bloque < 5))) return false;
    const devant = (k: number) => this.etats[k].s > st.s && this.etats[k].s < t.s;
    // Seul le premier de sa file s'engage ; celui de l'autre file passe d'abord si c'est son tour.
    if (this.usagers.some((a, k) => k !== i && this.etats[k].route === st.route && a.sens === o.sens && !a.deport && !a.libre && !enPanne(a) && !this.coince(k) && this.etats[k].voie === st.voie && devant(k))) return false;
    if (t.voie === st.voie && this.temps - t.quand < 6 && this.usagers.some((a, k) => this.etats[k].route === st.route && a.sens === o.sens && this.etats[k].voie !== st.voie && !a.deport && !a.libre && !enPanne(a) && a.vit < 2 && Math.abs(this.etats[k].s - st.s) < 16)) return false;
    if (Math.abs(t.d - o.d) > 1.2 + 0.65 * Math.max(0, chef.ecart)) return false;
    if (!this.voisinage(i, t.d, j)) return false;
    if (!this.fileLibre(i, t.d, -1, chef.ecart + o.dL + 4, j, 0.12)) return false;
    o.deport = true; st.evite = t.d; t.voie = st.voie; t.quand = this.temps; return true;
  }
  /** Rien à côté de lui entre sa place et celle qu'il vise : deux voitures de front ne se rabattent pas l'une sur l'autre. */
  private voisinage(i: number, d: number, j: Vehicule): boolean {
    const o = this.usagers[i], pas = Math.sign(d - o.d) * 1.2; if (Math.abs(d - o.d) < 2) return true;
    for (let e = o.d + pas; Math.abs(e - o.d) < Math.abs(d - o.d); e += pas) if (!this.fileLibre(i, e, o.dL + 1, 2, j, 0.12)) return false;
    return true;
  }
  /** Aucune des files de son sens ne passe l'accident : changer de file ne servirait à rien. */
  private toutBarre(i: number, ecart: number, j: Vehicule): boolean {
    const o = this.usagers[i], st = this.etats[i], v = ecart + o.dL + 4;
    for (let n = 0; n < this.files(st.route); n++) if (n !== st.voie && this.fileLibre(i, this.decalage(st.route, n), -ecart, v + 4, j, 0.2)) return false;
    return true;
  }

  /** Vrai si un véhicule accidenté, ou le joueur arrêté, barre la file à moins de 55 m. */
  private barrage(o: Usager, j: Vehicule): boolean {
    const s = Math.sin(o.cap), c = Math.cos(o.cap), devant = (x: number, z: number) => { const dx = x - o.x, dz = z - o.z, lo = dx * s - dz * c; return lo > 0 && lo < 55 && Math.abs(dx * c + dz * s) < 3.2; };
    return (j.vitesse < 0.3 && devant(j.x, j.z)) || (this.police !== null && this.police.vitesse < 0.3 && devant(this.police.x, this.police.z)) || this.barrages.some((a) => devant(a.x, a.z)) || this.joueurs.some((a) => Math.hypot(a.vx, a.vz) < 0.3 && devant(a.x, a.z)) || this.usagers.some((a) => enPanne(a) && devant(a.x, a.z));
  }

  /** Vrai si personne n'arrive en face assez tôt pour nous trouver dans sa voie. */
  private faceLibre(i: number, j: Vehicule, prudence = 0): boolean {
    // Plus il attend, plus il se contente d'un créneau court ; ceux qui lui cèdent la place ne comptent plus.
    const o = this.usagers[i], delai = prudence + Math.max(3, 4.5 - Math.max(0, o.bloque - 6) * 0.1), s = Math.sin(o.cap), c = Math.cos(o.cap);
    const arrive = (x: number, z: number, vx: number, vz: number, dL: number) => {
      const dx = x - o.x, dz = z - o.z, lo = dx * s - dz * c, la = Math.abs(dx * c + dz * s), v = -(vx * s - vz * c);
      return lo > -4 && la < 8 && v > 0.3 && lo - dL < 24 + (v + 4) * delai;
    };
    if (arrive(j.x, j.z, j.u * Math.sin(j.cap), -j.u * Math.cos(j.cap), 2)) return false;
    // Quelqu'un d'en face contourne déjà : chacun son tour. Qui attend le sien ne compte pas.
    const tour = this.etats[i].tour; if (tour && (tour.sens !== o.sens || (tour.reste <= 0 && !tour.passes.has(o)))) return false;
    return !this.usagers.some((a, k) => k !== i && this.etats[k].cede !== i && !(tour && this.etats[k].patiente === tour && (a.vit < 1 || a.freine)) && (arrive(a.x, a.z, a.vx, a.vz, a.dL)
      || (a.deport && Math.cos(a.cap - o.cap) < -0.5 && Math.hypot(a.x - o.x, a.z - o.z) < 60)));
  }

  /** Vrai si personne ne roule vers nous dans la file décalée de `d`, sur `av` mètres. */
  /** Conducteur pressé derrière plus lent que lui, sur une route à une file : il passe dès qu'il a la vue, la longueur et la place devant, et remonte ainsi une file voiture par voiture. */
  private depasse(i: number, chef: { ecart: number; v: number; qui: number }, v0: number, D: number, long: number, j: Vehicule): boolean {
    const o = this.usagers[i], st = this.etats[i], T = TYPES[o.type], r = this.routes[st.route].r;
    if (!this.erreurs || (st.hate ?? 1) <= 1.1 || o.deport || st.geste || st.faute || T.lourd || r.sensUnique || r.agglo || o.vit < 8 || chef.v < 5 || chef.v > v0 * 0.94 || chef.ecart > 6 + o.vit * 1.1) return false;
    if (chef.qui >= 0 && (this.usagers[chef.qui].deport || this.usagers[chef.qui].libre)) return false;
    // Lancé, il gagne au moins 5 m/s sur lui : temps passé à gauche, et chemin qu'il y fait.
    const pointe = Math.min(v0 * 1.25, VMAX_ROUTE[o.type] * 1.1), gain = (pointe - chef.v) * 0.75; if (gain < 3.5) return false;
    const t = (chef.ecart + long + 2 * o.dL + 8) / gain + 1.5, chemin = (chef.v + gain) * t; if (t > 9 || D < chemin + 50) return false;
    // Il voit la route aussi loin que ce qu'il va y faire, lui et celui d'en face : ni virage, ni sommet.
    const vue = chemin + 25 * t, ici = this.surRoute(st.route, o.sens, st.s, o.d);
    for (let q = 20; q <= Math.min(vue, D); q += 20) { const p = this.surRoute(st.route, o.sens, st.s + q, 0); if (Math.abs(tourner(p.cap - ici.cap)) > 0.45) return false; }
    const face = -this.decalage(st.route, 0) * 0.8, apres = chef.ecart + o.dL + long;
    return this.alea() < 0.035 && this.fileLibre(i, this.decalage(st.route, st.voie), -(apres + 2), apres + 2 * o.dL + 8, j) && this.fileLibre(i, face, 8, Math.min(60, chemin), j) && this.voieLibre(i, face, vue, j);
  }
  private voieLibre(i: number, d: number, av: number, j: Vehicule): boolean {
    const o = this.usagers[i], st = this.etats[i], L = this.ligne(st.route, o.sens);
    const autres = [...this.usagers.filter((_, k) => k !== i), j, ...this.joueurs, ...(this.police ? [this.police] : [])].filter((a) => Math.hypot(a.x - o.x, a.z - o.z) < av + 5 && Math.cos(a.cap - o.cap) < 0.3);
    if (autres.length) for (let q = 6; q <= av && st.s + q < L; q += 5) { const p = this.surRoute(st.route, o.sens, st.s + q, d); if (autres.some((a) => Math.hypot(a.x - p.x, a.z - p.z) < 4)) return false; }
    return true;
  }

  /** Le joueur roule en pleins phares, de jour comme de nuit. */
  appel = false;
  private appelT = 0;
  private tires = 0;
  /** Gyrophares et deux-tons du joueur : on l'entend venir, chacun se range et lui laisse le carrefour. */
  sirene = false;
  /** Voiture de police sur la chaussée, conduite à part (`poursuivant.ts`) : on la suit, on la contourne, on ne lui coupe pas la route. `policeSonne` : deux-tons en marche. */
  police: Vehicule | null = null; policeSonne = false;
  /** Voitures d'un barrage de police : on s'arrête derrière. */ barrages: readonly Usager[] = [];
  /** Secours réels en route, sirène en marche (`secoursReels.ts`). */ sirenes: readonly Usager[] = [];
  /** Celui d'entre eux qui arrive sur ce conducteur, de derrière ou d'en face ; une fois les lignes tenues, qui vient d'en face finit de passer sans traîner, et ne serre à droite que tout près. */
  /** Secours tout près, ou ligne qu'ils tiennent sur cette route : on les laisse faire. Plus loin, chacun continue de se débrouiller. */
  private presDesSecours(i: number): boolean {
    const o = this.usagers[i]; return this.sirenes.some((a) => Math.hypot(a.x - o.x, a.z - o.z) < 130) || this.lignesSecours.some((c) => Math.abs(this.versCoupure(i, c)) < 150);
  }
  private sireneVers(o: Usager): Usager | null { return this.sirenes.find((a) => { const dx = o.x - a.x, dz = o.z - a.z; return Math.abs(dx) < 140 && Math.abs(dz) < 140 && dx * Math.sin(a.cap) - dz * Math.cos(a.cap) > -6 && (!this.lignesSecours.length || Math.cos(o.cap - a.cap) > 0 || Math.hypot(dx, dz) < 40) && !autreEtage(o, a); }) ?? null; }
  private get sirenePar(): Vehicule | null { return this.policeSonne ? this.police : null; }
  private get bleus() { return this.sirene || this.gyro || this.sirenePar !== null || this.sirenes.length > 0; }
  /** Gyrophares seuls : bien vus d'en face, tard dans le rétroviseur, et trois sur huit ne les remarquent pas ; le carrefour reste aux autres. */
  gyro = false;
  /** Route coupée (accident) : les deux sens attendent à `marge` mètres du point `s` du tronçon `route`. */
  private coupure: Coupure | null = null;
  /** Barrage tenu par le joueur, gyrophares allumés : un point de la route, ou toutes les entrées d'un carrefour. */
  private barrage_: Coupure[] = [];
  /** Lignes tenues un moment pour laisser passer les secours réels, une par sens. */ lignesSecours: readonly Coupure[] = [];
  get barree() { return this.barrage_.length > 0; }
  /** Ferme la route là où se tient le joueur. Qui est déjà passé, ou trop près pour s'arrêter, dégage. Vrai si une route était à portée. */
  barrer(j: { x: number; z: number } | null, marge = 16): boolean {
    this.barrage_ = []; if (!j) return true;
    for (const n of this.noeuds.values()) {
      const r = Math.max(n.rayon ?? 0, n.giratoire?.rExt ?? 0, 9); if (Math.hypot(n.x - j.x, n.z - j.z) > r) continue;
      // Au carrefour : chaque branche s'arrête avant d'y entrer.
      this.routes.forEach(({ r: q, L }, route) => { if (q.noeudDepart === n.id) this.barrage_.push({ route, s: 0, marge: r + 7, sens: -1 }); if (q.noeudArrivee === n.id) this.barrage_.push({ route, s: L, marge: r + 7, sens: 1 }); });
      if (this.barrage_.length) return true;
    }
    let mieux = Infinity, ou: Coupure | null = null;
    this.routes.forEach(({ r }, route) => { for (const p of r.points) { const d = Math.hypot(p.x - j.x, p.z - j.z); if (d < mieux && d < r.largeur / 2 + 9) { mieux = d; ou = { route, s: p.s, marge, sens: r.terrePlein ? ((j.z - p.z) * p.tx - (j.x - p.x) * p.tz >= 0 ? 1 : -1) : undefined }; } } }); // terre-plein : la chaussée d'en face continue
    if (ou) this.barrage_ = [ou]; return ou !== null;
  }
  get coupee() { return this.coupure !== null; }
  couper(c: { route: string; s: number; marge: number } | null, j?: { x: number; z: number }) {
    const k = c ? this.routes.findIndex((r) => r.r.id === c.route) : -1;
    this.coupure = c && k >= 0 ? { route: k, s: c.s, marge: c.marge } : null;
    if (this.coupure && j) this.usagers.forEach((o, i) => { if (!o.libre && Math.abs(this.versCoupure(i)) < this.coupure!.marge + 4) this.repositionner(i, j.x, j.z); });
  }
  /** Distance (m) de l'usager au point coupé, dans son sens de marche ; Infinity ailleurs. */
  private versCoupure(i: number, c = this.coupure): number {
    const st = this.etats[i]; if (!c || st.route !== c.route || st.engage || st.sommeil > 0) return Infinity;
    return (this.usagers[i].sens > 0 ? c.s : this.routes[c.route].L - c.s) - st.s;
  }
  private dansCoupure(i: number, plus: number): boolean {
    return Boolean(this.coupure && Math.abs(this.versCoupure(i)) < this.coupure.marge + plus) || [...this.barrage_, ...this.lignesSecours].some((c) => (!c.sens || c.sens === this.usagers[i].sens) && Math.abs(this.versCoupure(i, c)) < c.marge + plus);
  }
  /** Distance (m) à la première ligne d'arrêt devant lui, coupure ou barrage ; Infinity s'il n'y en a pas, ou s'il l'a passée. */
  private ligneFermee(i: number): number {
    const l = (c: Coupure) => { const q = !c.sens || c.sens === this.usagers[i].sens ? this.versCoupure(i, c) - c.marge - this.usagers[i].dL : Infinity; return q > -4 ? q : Infinity; };
    let q = this.coupure ? l(this.coupure) : Infinity; for (const c of this.barrage_) q = Math.min(q, l(c)); for (const c of this.lignesSecours) q = Math.min(q, l(c)); return q;
  }
  /** Le joueur, deux-tons en marche, arrive à ce carrefour : seuls ceux qui sont devant lui, dans son sens, dégagent. */
  private urgence(i: number, noeud: number, j: Vehicule): boolean {
    const n = this.noeuds.get(noeud); if (n && i < this.usagers.length && this.sirenes.some((a) => { const o = this.usagers[i], dx = n.x - a.x, dz = n.z - a.z, s = Math.sin(a.cap), c = Math.cos(a.cap); return o.x !== a.x && a.vit > 2 && Math.hypot(dx, dz) < 95 && dx * s - dz * c > -6 && !(Math.cos(o.cap - a.cap) > 0.6 && (o.x - a.x) * s - (o.z - a.z) * c > 0); })) return true; if (this.sirenePar) j = this.sirenePar; else if (!this.sirene) return false; if (!n || j.vitesse < 2) return false;
    const dx = n.x - j.x, dz = n.z - j.z, d = Math.hypot(dx, dz), s = Math.sin(j.cap), c = Math.cos(j.cap), o = this.usagers[i];
    return d < 95 && dx * s - dz * c > -6 && !(Math.cos(o.cap - j.cap) > 0.6 && (o.x - j.x) * s - (o.z - j.z) * c > 0);
  }
  /** Pleins phares du joueur dans le rétroviseur : même le plus têtu finit par comprendre, en deux à cinq secondes. */
  private ebloui(i: number, j: Vehicule): boolean {
    const o = this.usagers[i], st = this.etats[i], s = Math.sin(o.cap), c = Math.cos(o.cap), engin = this.sirenes.length ? this.sireneVers(o) : null, police = engin ? { x: engin.x, z: engin.z, cap: engin.cap, vitesse: engin.vit } : this.sirenePar, deuxTons = this.sirene || police !== null, appel = this.appel && !police, v: { x: number; z: number; cap: number; vitesse: number } = police ?? j;
    const dx = v.x - o.x, dz = v.z - o.z, ecart = -(dx * s - dz * c);
    // Deux-tons : on l'entend de plus loin, en face aussi, et on réagit presque tout de suite.
    const sens = Math.cos(v.cap - o.cap), feux = this.bleus, loin = deuxTons ? 1 : 0.5, distrait = !deuxTons && (i * 7919) % 8 > 4;
    const entendu = feux && !distrait && (deuxTons || v.vitesse > 2) && Math.abs(dx * c + dz * s) < 9 && (sens > 0.7 ? ecart > -6 && ecart < 130 * loin : sens < -0.7 && ecart < 0 && ecart > -110);
    const vu = entendu || (appel && ecart > 0 && ecart < 75 && Math.abs(dx * c + dz * s) < 2.6 && sens > 0.8);
    const seuil = feux && !distrait ? (0.2 + ((i * 7919) % 8) * 0.12) : 2.6 + ((i * 7919) % 8) * 0.5;
    st.ebloui = vu ? Math.min(seuil + 1, (st.ebloui ?? 0) + DECISION) : Math.max(0, (st.ebloui ?? 0) - DECISION * 0.5);
    return st.ebloui > seuil;
  }

  /** Vrai si reprendre la file en `d` couperait la route à un usager plus rapide, trop près derrière pour freiner tranquillement. */
  private surprendrait(i: number, d: number): boolean {
    const o = this.usagers[i], s = Math.sin(o.cap), c = Math.cos(o.cap);
    return this.usagers.some((a, k) => {
      if (k === i || a.libre || a.vit < o.vit + 2 || Math.cos(a.cap - o.cap) < 0.8) return false;
      const dx = a.x - o.x, dz = a.z - o.z, derriere = -(dx * s - dz * c) - o.dL - a.dL;
      return derriere > -1 && derriere < (a.vit - o.vit) * 2.2 && Math.abs(dx * c + dz * s - (d - o.d)) < o.dl + a.dl + 0.4;
    });
  }

  /** Vrai si quelqu'un de plus rapide arrive derrière, dans la même file, et devra bientôt lever le pied. */
  private talonne(i: number, j: Vehicule | null): boolean {
    const o = this.usagers[i], s = Math.sin(o.cap), c = Math.cos(o.cap);
    const arrive = (x: number, z: number, cap: number, v: number, dL: number) => {
      const dx = x - o.x, dz = z - o.z, ecart = -(dx * s - dz * c) - dL - o.dL, dv = v - o.vit;
      return ecart > 0 && ecart < 140 && Math.abs(dx * c + dz * s) < 1.9 && Math.cos(cap - o.cap) > 0.8 && ((dv > 1 && ecart < 12 + dv * 7) || (dv > -1 && ecart < 6 + v * 0.7));
    };
    return (j !== null && arrive(j.x, j.z, j.cap, j.vitesse, j.gabarit.demiLongueur)) || this.usagers.some((a, k) => k !== i && !a.libre && arrive(a.x, a.z, a.cap, a.vit, a.dL));
  }

  /** Le joueur est derrière, dans la même file de gauche : ce conducteur l'a-t-il enfin remarqué ? */
  private remarque(i: number, j: Vehicule): boolean {
    const o = this.usagers[i], st = this.etats[i], s = Math.sin(o.cap), c = Math.cos(o.cap), dx = j.x - o.x, dz = j.z - o.z, ecart = -(dx * s - dz * c) - j.gabarit.demiLongueur - o.dL;
    const derriere = ecart > -1 && Math.abs(dx * c + dz * s) < 2.4 && Math.cos(j.cap - o.cap) > 0.8 && !autreEtage(o, j), t = derriere ? delaiRetro(j.vitesse - o.vit, ecart, this.appelT > 0, st.rear ?? 0, st.squatte) : Infinity;
    // Décidé, il va au bout ; sinon l'attention retombe doucement quand plus rien ne presse.
    st.retro = Math.max(0, Math.min(1.5, (st.retro ?? 0) + (t < Infinity ? DECISION / t : -DECISION * 0.2)));
    return st.retro >= 1;
  }

  /** Vrai si l'on peut se glisser dans la file décalée de `d` sans gêner qui y roule, compte tenu des vitesses. */
  private fileOuverte(i: number, d: number, j: Vehicule, presse = false): boolean {
    const o = this.usagers[i], st = this.etats[i], L = this.routes[st.route].L;
    const autres = [...this.usagers.filter((_, k) => k !== i).map((a) => ({ x: a.x, z: a.z, y: a.y, dL: a.dL, v: a.vit })), ...this.joueurs.map((a) => ({ x: a.x, z: a.z, y: a.y, dL: a.dL, v: Math.hypot(a.vx, a.vz) })), { x: j.x, z: j.z, y: j.y, dL: j.gabarit.demiLongueur, v: j.vitesse }, ...(this.police ? [{ x: this.police.x, z: this.police.z, y: this.police.y, dL: this.police.gabarit.demiLongueur, v: this.police.vitesse }] : [])]
      .filter((a) => Math.hypot(a.x - o.x, a.z - o.z) < 130 && !autreEtage(o, a));
    if (!autres.length) return true;
    for (let q = -120; q <= 120; q += 4) {
      const s = st.s + q;
      // Juste avant ou après le tronçon, la file se prolonge tout droit : qui arrive du tronçon précédent compte aussi.
      const dedans = borne(s, 0, L), p = this.surRoute(st.route, o.sens, dedans, d), hors = s - dedans;
      if (hors) { p.x += Math.sin(p.cap) * hors; p.z -= Math.cos(p.cap) * hors; }
      for (const a of autres) {
        // Avant le début du tronçon, on sort d'un carrefour ou d'une bretelle : la file n'y est pas droite, on cherche plus large.
        if (Math.hypot(a.x - p.x, a.z - p.z) > (hors < 0 ? 4.5 : 2.8)) continue;
        const ecart = Math.abs(q) - 2 - a.dL - o.dL, rattrape = q > 0 ? o.vit - a.v : a.v - o.vit;
        // On ne déboîte pas devant qui arrive bien plus vite sur la file de gauche.
        if (q < 0 && !presse && d < this.decalage(st.route, st.voie) - 1 && ecart < 8 + Math.max(0, rattrape) * 4.5) return false;
        // Il ne se rabat qu'une fois la voiture doublée bien visible dans le rétroviseur, pas sous son nez.
        if (q < 0 && st.voie > 0 && d > this.decalage(st.route, st.voie) + 1 && ecart < 6 + o.vit * (presse ? 0.4 : 0.75)) return false;
        // Celui qui arrive doit pouvoir lever le pied ; après une longue attente, on le force à freiner.
        if (ecart < (presse ? 4 : 6) + Math.max(0, rattrape) ** 2 / (presse ? 9 : 5)) return false;
      }
    }
    return true;
  }

  /** Priorité : on ne s'engage que si aucune trajectoire déjà engagée ne coupe la nôtre. */
  /** `engages` : ne regarde que les véhicules déjà dans le carrefour, pour confirmer un accord au moment d'entrer. */
  private demanderPassage(i: number, noeud: number, p: Passage, j: Vehicule, engages = false, feu = false): boolean {
    if (this.urgence(i, noeud, j)) return false;
    if (this.laissePasser(i, noeud, p)) return false;
    const st = this.etats[i], l = this.reserves.get(noeud) ?? new Set<number>();
    this.reserves.set(noeud, l);
    // Sur un giratoire, seul l'accès à l'anneau est en conflit : ensuite, on se suit.
    // Une branche trop près de sa voisine a sa ligne reculée : sa portée comprend alors toute son approche.
    const anneau = p.giratoire, portee = anneau ? this.entreeAnneau(noeud, p) : p.longueur;
    const gene = (x: number, z: number, r: number, plus = 0) => {
      for (let k = 0; k < p.x.length && p.s[k] <= portee + plus; k++) if (Math.hypot(p.x[k] - x, p.z[k] - z) < r) return true;
      return false;
    };
    for (const k of l) {
      if (k === i) continue;
      const a = this.etats[k], q = a.passage, u = this.usagers[k];
      if (engages && !a.engage && a.quitte !== noeud) continue;
      if (a.quitte === noeud) { if (gene(u.x, u.z, 2.6 + u.dL * 0.6)) return false; continue; }
      if (!q || (!a.engage && a.route === st.route && u.sens === this.usagers[i].sens && a.voie === st.voie)) continue; // même file : on se suit
      // À un giratoire, celui qui approche encore ne réserve rien : le premier à la ligne prend le créneau. La conduite autonome, elle, compte tout le monde pour ne jamais piler.
      if (anneau && i < this.usagers.length && !a.engage && this.ligne(a.route, u.sens) - a.s - u.dL > 5) continue;
      // Un long véhicule qui tourne balaie large de l'avant.
      const balayage = (anneau && i < this.usagers.length ? 2.35 : 2.7) + Math.max(0, u.dL - 2.6) * 0.45;
      const debut = a.engage ? a.s - u.dL - (anneau ? 0.8 : 2) : -1, 
        // Dans l'anneau, on ne cède qu'à celui qui sera là le temps d'entrer ; à celui qui attend encore sur sa ligne, seulement là où il entre.
        fin = !anneau ? Infinity : a.engage ? (i < this.usagers.length ? a.s + u.dL + 1.5 + Math.max(2.5, u.vit) * 2 : a.s + 5 + Math.max(3, u.vit) * 2.8) : this.entreeAnneau(noeud, q) + (i < this.usagers.length ? 4 : 16);
      for (let n = 0; n < q.x.length; n++) if (q.s[n] >= debut && q.s[n] <= fin && gene(q.x[n], q.z[n], balayage)) return false;
    }
    // La conduite autonome est déjà lancée : ne pas entrer juste en amont pour lui passer sous le nez.
    const e = this.engagement;
    if (e && e.noeud === noeud && i < this.usagers.length) for (let n = 0; n < e.passage.x.length; n++) if (e.passage.s[n] >= e.s - 3 && gene(e.passage.x[n], e.passage.z[n], 2.7, anneau ? 16 : 0)) return false;
    // Une dépanneuse traverse : sa trajectoire reste libre jusqu'à ce que sa queue soit sortie.
    if (this.passagesSecours.length) {
      this.passagesSecours = this.passagesSecours.filter((q) => this.barrages.includes(q.corps) && q.corps.s < q.s + q.passage.longueur + q.corps.dL + 2);
      for (const q of this.passagesSecours) if (q.noeud === noeud && i < this.usagers.length) for (let n = 0; n < q.passage.x.length; n++) if (q.passage.s[n] >= q.corps.s - q.s - q.corps.dL - 2 && gene(q.passage.x[n], q.passage.z[n], 3.1)) return false;
    }
    const nd = this.noeuds.get(noeud), dJ = nd ? Math.hypot(j.x - nd.x, j.z - nd.z) : Infinity;
    if (j.vitesse > 1 && dJ < 45 && !autreEtage(this.usagers[i], j)) {
      // Le joueur arrive ou traverse : on le laisse passer s'il coupe la trajectoire dans les 2,5 s.
      const s = Math.sin(j.cap), c = Math.cos(j.cap), o = this.usagers[i];
      const derriere = (o.x - j.x) * s - (o.z - j.z) * c > 0 && Math.cos(o.cap - j.cap) > 0.8;
      if (!derriere) for (let t = 0; t <= 2.5; t += 0.25) if (gene(j.x + (j.u * s + j.v * c) * t, j.z + (-j.u * c + j.v * s) * t, 3)) return false;
    }
    // Courtoisie à un giratoire chargé : on laisse passer celui qui attend depuis longtemps sur une autre branche.
    if (!engages && !feu && p.giratoire && st.attente < 12 && this.etats.some((e, k) => k !== i && e.attente > 22 && !e.engage && e.sommeil <= 0 && !this.usagers[k].libre && e.route !== st.route && this.noeudFin(e.route, this.usagers[k].sens) === noeud && this.ligne(e.route, this.usagers[k].sens) - e.s < 8)) return false;
    if (!this.sortieDegagee(i, noeud)) return false;
    if (feu) { if (!engages && p.angle < -0.45 && this.enFace(i, noeud)) return false; }
    else if (!engages && !p.giratoire && !this.prioritaire(this.usagers[i], st, noeud, p) && this.droiteOccupee(i, noeud)) return false;
    l.add(i);
    return true;
  }

  /** Dans un giratoire, sa caisse va en toucher une autre d'ici une seconde s'il continue : il pile, comme n'importe qui. */
  private vaToucher(i: number): boolean {
    const o = this.usagers[i], st = this.etats[i];
    for (let k = 0; k < this.usagers.length; k++) {
      const a = this.usagers[k], q = this.etats[k]; if (k === i || Math.hypot(a.x - o.x, a.z - o.z) > 11 || contactBoites(o, a)) continue;
      for (const t of [0.35, 0.7]) {
        const moi = this.plusLoin(o, st, o.vit * t - reculCap(o), o.d), nez = this.plusLoin(o, st, o.vit * t, o.d), lui = q.engage && a.vit > 0.4 ? { ...a, ...this.plusLoin(a, q, a.vit * t, a.d), cap: this.plusLoin(a, q, a.vit * t - reculCap(a), a.d).cap } : a;
        const boite = { ...o, x: nez.x, z: nez.z, cap: moi.cap, dl: o.dl + 0.1, dL: o.dL + 0.2 };
        // Celui qui se fait percuter par l'arrière ou le flanc n'a rien à éviter : freine celui dont le nez arrive sur l'autre.
        if (contactBoites(boite, lui) && (lui.x - o.x) * Math.sin(o.cap) - (lui.z - o.z) * Math.cos(o.cap) > 0) return true;
      }
    }
    return false;
  }

  /** Distance (m) jusqu'au bord de l'anneau s'il faut y laisser passer quelqu'un, sinon null. Celui qui tourne déjà passe ; entre deux entrants, le plus avancé. */
  private bordAnneau(i: number): number | null {
    const st = this.etats[i], p = st.passage!, noeud = this.noeudFin(st.route, this.usagers[i].sens)!, entree = this.entreeAnneau(noeud, p), reste = entree - 2 - this.usagers[i].dL - st.s; if (reste < 0) return null; let croise = Infinity;
    for (const k of this.reserves.get(noeud) ?? []) {
      const a = this.etats[k], q = a.passage, u = this.usagers[k]; if (k === i || !q || !a.engage || a.quitte === noeud || a.route === st.route || u.vit < 0.8) continue;
      const ici = this.entreeAnneau(noeud, q) - a.s; if (ici > 0 && (ici > entree - st.s || (ici === entree - st.s && k > i))) continue;
      const fin = a.s + u.dL + 1 + Math.max(2.5, u.vit) * 1.2;
      for (let n = 0; n < q.x.length; n++) if (q.s[n] >= a.s - u.dL && q.s[n] <= fin) for (let m = 0; m < p.x.length && p.s[m] <= entree + 2 && p.s[m] < croise; m++) if (p.s[m] > st.s && Math.hypot(p.x[m] - q.x[n], p.z[m] - q.z[n]) < 2.6) croise = p.s[m];
    }
    if (croise === Infinity) return null; const la = croise - this.usagers[i].dL - 1.2 - st.s; return la < -1.5 ? null : Math.max(0, Math.min(reste, la));
  }

  /** Un autre a pris les devants à ce carrefour, et nos trajectoires se coupent : on lui laisse le passage. */
  private laissePasser(i: number, noeud: number, p: Passage): boolean {
    const a = this.initiatives.get(noeud); if (!a || a.qui === i || this.temps > a.fin) return false;
    const e = this.etats[a.qui], q = e?.passage; if (!q || e.engage || i >= this.usagers.length || this.etats[i].route === e.route) return false;
    const fin = p.giratoire ? this.entreeAnneau(noeud, q) + 4 : q.longueur;
    for (let k = 0; k < p.x.length; k += 2) for (let n = 0; n < q.x.length && q.s[n] <= fin; n += 2) if (Math.hypot(p.x[k] - q.x[n], p.z[k] - q.z[n]) < 2.8) return true;
    return false;
  }
  /** En tête et rien ne bouge : au bout de quelques secondes, selon le caractère, un seul conducteur se lance. */
  private prendreInitiative(i: number, noeud: number, j: Vehicule) {
    const st = this.etats[i], a = this.initiatives.get(noeud), t = (st.guet = (st.guet ?? 0) + DECISION);
    if (t < PATIENCE_LIGNE * (st.genre === "presse" || st.genre === "sportif" ? 0.75 : st.genre === "flaneur" ? 1.3 : 1) * (1 - 0.3 * this.folie) || (a && this.temps < a.repos)) return;
    if (this.urgence(i, noeud, j) || !this.sortieDegagee(i, noeud)) return; // cela ne servirait à rien : un autre peut y aller
    this.initiatives.set(noeud, { qui: i, fin: this.temps + (st.passage?.giratoire ? 3.5 : 7), repos: this.temps + (st.passage?.giratoire ? 5 : 9) });
  }
  /** Dans le carrefour, derrière une épave ou un véhicule planté : il passe à côté, au pas, si la place existe. */
  private contournerEngage(i: number, chef: { ecart: number; v: number; qui: number } | null, j: Vehicule) {
    const o = this.usagers[i], st = this.etats[i], p = st.passage!, f = st.flanc;
    if (f) { if (st.s > f.fin) f.vise = 0; if (st.s > f.fin && Math.abs(f.d) < 0.03) st.flanc = undefined; if (st.attente < 4 || !st.flanc) return; }
    if (!chef || st.attente < 3.5 || Math.abs(chef.v) > 0.4 || chef.ecart < 1.2 || !(chef.qui < 0 || enPanne(this.usagers[chef.qui])) || TYPES[o.type].velo) return;
    const long = 2 * (chef.qui < 0 ? j.gabarit.demiLongueur : this.usagers[chef.qui].dL), g = this.noeuds.get(this.noeudFin(st.route, o.sens)!), r = g?.giratoire;
    // Après une longue attente, deux roues sur le pourtour pavé de l'îlot.
    const pave = st.attente > 8 ? 1.1 : 0;
    for (const d of [1.2, -1.2, 1.8, -1.8, 2.5, -2.5, 3.2, -3.2, 3.8, -3.8]) {
      // Il reste sur l'anneau : ni le massif, ni le trottoir.
      if (r) { let dehors = false; for (let q = 0; q < 14; q += 3) { const m = this.surPassage(p, Math.min(p.longueur, st.s + chef.ecart + q), d), R = Math.hypot(m.x - g.x, m.z - g.z); if (R < r.rIlot + o.dl + 0.2 - pave || (R < r.rExt + 3 && R > r.rExt - o.dl + 0.3)) dehors = true; } if (dehors) continue; }
      st.flanc = { vise: d, d: f?.d ?? 0, fin: st.s + chef.ecart + long + o.dL * 2 + 2 };
      if (!this.chercherDevant(i, o.d, chef.ecart + long + 5, j)) return;
    }
    st.flanc = f && { ...f, vise: f.d };
  }

  /** Accident au milieu d'un carrefour et du monde derrière : constat à l'amiable vite fait, puis le conducteur roule au pas jusqu'au bas-côté. */
  private rangerEpave(i: number, dt: number, j: Vehicule) {
    const o = this.usagers[i], T = TYPES[o.type]; if (o.libre < CONSTAT || o.vol || o.immobile || T.velo || T.deux || Math.hypot(o.vx, o.vz) > 0.05) return;
    if (o.range === undefined) {
      const n = [...this.noeuds.values()].find((q) => Math.hypot(q.x - o.x, q.z - o.z) < (q.giratoire ? q.giratoire.rExt + 6 : (q.rayon ?? 10) + 10)); if (!n) { o.range = null; return; }
      if (!this.usagers.some((a, k) => k !== i && !a.libre && this.etats[k].attente > 4 && Math.hypot(a.x - o.x, a.z - o.z) < 30)) return;
      // Le plus court chemin hors de toute chaussée.
      const pres = this.routes.flatMap((q) => q.r.points.filter((p) => Math.abs(p.x - o.x) < 45 && Math.abs(p.z - o.z) < 45).map((p) => ({ x: p.x, z: p.z, r: q.r.largeur / 2 + 2 })));
      let mieux: { x: number; z: number } | null = null, court = Infinity;
      for (let r = 4; r < 26 && !mieux; r += 2) for (let a = 0; a < 20; a++) {
        const x = o.x + Math.cos(a * 0.314) * r, z = o.z + Math.sin(a * 0.314) * r, R = Math.hypot(x - n.x, z - n.z); if (n.giratoire && R < n.giratoire.rExt + 2) continue;
        if (pres.some((p) => Math.hypot(p.x - x, p.z - z) < p.r)) continue;
        const cout = r + 3 * Math.abs(Math.sin(Math.atan2(x - o.x, -(z - o.z)) - o.cap)); if (cout < court) { court = cout; mieux = { x, z }; }
      }
      o.range = mieux && { ...mieux, reste: court * 1.8 + 6 };
    }
    const c = o.range; if (!c || c.reste <= 0) return;
    const dx = c.x - o.x, dz = c.z - o.z; if (Math.hypot(dx, dz) < 1) { c.reste = 0; return; }
    const vise = Math.atan2(dx, -dz), avant = Math.cos(vise - o.cap) >= 0 ? 1 : -1, pas = 1.1 * dt, s = Math.sin(o.cap) * avant, k = -Math.cos(o.cap) * avant;
    // Quelqu'un sur le chemin : on attend.
    const gene = (x: number, z: number, r: number) => { const ex = x - o.x, ez = z - o.z, lo = ex * s + ez * k; return lo > 0 && lo < o.dL + r + 0.8 && Math.abs(ex * k - ez * s) < o.dl + 0.9; };
    if (gene(j.x, j.z, j.gabarit.demiLongueur) || this.usagers.some((a, q) => q !== i && gene(a.x, a.z, a.dL * 0.8))) { c.reste -= pas * 0.2; return; }
    o.cap += borne(tourner(vise - o.cap - (avant < 0 ? Math.PI : 0)), -0.22 * pas, 0.22 * pas); o.x += Math.sin(o.cap) * avant * pas; o.z -= Math.cos(o.cap) * avant * pas; o.tour += (avant * pas) / RAYON_ROUE; c.reste -= pas;
  }

  /**
   * Celui qui vient se mettre devant nous sans y être encore : il déboîte, se rabat ou arrive par une bretelle. Son clignotant et son mouvement se
   * voient bien avant que sa caisse ne morde notre file ; on lève le pied tout de suite au lieu de piler au dernier moment.
   */
  private seRabatDevant(i: number, d: number, portee: number): { ecart: number; v: number } | null {
    const o = this.usagers[i], st = this.etats[i], s = Math.sin(o.cap), c = Math.cos(o.cap); let pres: { ecart: number; v: number } | null = null;
    this.usagers.forEach((a, k) => {
      const e = this.etats[k]; if (k === i || a.libre || e.sommeil > 0) return;
      const dx = a.x - o.x, dz = a.z - o.z, lo = dx * s - dz * c, la = Math.abs(dx * c + dz * s), ecart = lo - a.dL - o.dL;
      if (lo < 1 || ecart > portee || la > 9 || la < o.dl + a.dl || Math.cos(a.cap - o.cap) < 0.9 || autreEtage(o, a)) return;
      const entre = e.engage && e.sortie !== null && this.routes[e.route].r.bretelle === "entree" && st.voie === 0 && (e.sortie.route === st.route || e.sortie.route === st.sortie?.route);
      // Nous serons passés avant qu'il n'atteigne la file : lever le pied nous mettrait juste à sa hauteur.
      if (entre && lo - (o.vit - a.vit) * Math.max(0, (e.passage?.longueur ?? 70) * 0.6 - e.s) / Math.max(5, a.vit) < -a.dL - o.dL - 1) return;
      if (!entre && !(e.route === st.route && a.sens === o.sens && !e.engage && Math.abs(this.cibleLaterale(a, e) - d) < o.dl + a.dl)) return;
      if (!pres || ecart < pres.ecart) pres = { ecart, v: a.vit };
    });
    return pres;
  }

  /** Entrée sur autoroute : le créneau visé dans la file de droite est-il libre quand on y arrivera ? */
  private creneau(i: number, noeud: number, D: number, j: Vehicule): "libre" | "accelerer" | "attendre" {
    const o = this.usagers[i], so = this.etats[i].sortie; if (!so) return "libre";
    const p = this.etats[i].passage, P = p?.longueur ?? 70, v = Math.max(8, o.vit), t = (D + P * 0.6) / (v + 1.5); // il accélère sur la bretelle
    const B = this.surRoute(so.route, so.sens, 0, this.decalage(so.route, 0)), s = Math.sin(B.cap), c = Math.cos(B.cap), le = (x: number, z: number) => (x - B.x) * s - (z - B.z) * c;
    // Endroit où il entre vraiment dans la file, le long de l'autoroute : toutes les places se mesurent là, sur le terrain.
    const q = p ? Math.max(0, p.s.findIndex((w) => w >= P * 0.6)) : 0, entree = p ? le(p.x[q], p.z[q]) : 0;
    let avis: "libre" | "accelerer" | "attendre" = "libre";
    /** `lo` : place le long de l'autoroute, négative avant la jonction ; `va` : vitesse. Tout se compare à l'instant où l'on change de file. */
    const voir = (lo: number, va: number, dL: number) => {
      if (lo < -330 || lo > 90) return;
      const e = lo + va * t - entree, mini = dL + o.dL + 4;
      if (e > mini + 5 + Math.max(0, v - va) * 2 || e < -mini - Math.max(0, va - v) * 2) return;
      avis = avis === "attendre" || e > -mini * 0.4 ? "attendre" : "accelerer";
    };
    this.usagers.forEach((a, k) => {
      const e = this.etats[k]; if (k === i || a.libre || e.sommeil > 0 || (e.voie > 0 && (e.engage || a.d < this.decalage(e.route, 0) - 2))) return; // file de gauche, une fois qu'il y est vraiment
      if (this.routes[e.route].r.bretelle && !(e.engage && e.sortie?.route === so.route && e.sortie.sens === so.sens)) return;
      if (e.route === so.route ? a.sens === so.sens : this.noeudFin(e.route, a.sens) === noeud) voir(le(a.x, a.z), a.vit, a.dL);
    });
    const lo = le(j.x, j.z), la = (j.x - B.x) * c + (j.z - B.z) * s;
    if (!autreEtage(o, j) && Math.cos(j.cap - B.cap) > 0.6 && Math.abs(la) < 1.9 + lo * lo * 0.0011) voir(lo, j.vitesse, j.gabarit.demiLongueur);
    return avis;
  }

  /** Quelqu'un arrive par la bretelle d'entrée : celui qui roule à droite lui ouvre la file s'il le peut. */
  /**
   * Accident vu de loin sur une route à plusieurs files : distance (m) où chaque file se ferme, Infinity si elle passe ; null s'il n'y a rien à voir.
   * Compte ce qui est arrêté pour de bon : épaves, conducteur descendu, joueur ou police à l'arrêt, secours en place.
   */
  private filesFermees(i: number, j: Vehicule): number[] | null {
    const o = this.usagers[i], st = this.etats[i], n = this.files(st.route); if (n < 2) return null;
    const s = Math.sin(o.cap), c = Math.cos(o.cap); let r: number[] | null = null;
    const noter = (x: number, z: number, y: number | undefined, cap: number, dl: number, dL: number) => {
      const dx = x - o.x, dz = z - o.z, lo = dx * s - dz * c; if (lo < 1 || lo > VUE_ACCIDENT || Math.abs(dx * c + dz * s) > 30 || (y !== undefined && autreEtage(o, { x, z, y }))) return;
      // Ramené à la route : elle peut tourner d'ici là.
      let p = this.surRoute(st.route, o.sens, Math.min(this.routes[st.route].L, st.s + lo), 0), av = lo;
      for (let k = 0; k < 2; k++) { av += (x - p.x) * Math.sin(p.cap) - (z - p.z) * Math.cos(p.cap); p = this.surRoute(st.route, o.sens, borne(st.s + av, 0, this.routes[st.route].L), 0); }
      if (av < 1 || st.s + av > this.routes[st.route].L + 5) return; const e = (x - p.x) * Math.cos(p.cap) + (z - p.z) * Math.sin(p.cap), ca = Math.abs(Math.cos(cap - p.cap)), sa = Math.abs(Math.sin(cap - p.cap));
      for (let f = 0; f < n; f++) if (Math.abs(e - this.decalage(st.route, f)) < o.dl + dl * ca + dL * sa + 0.2) { r ??= Array<number>(n).fill(Infinity); r[f] = Math.min(r[f], av - dL - o.dL); }
    };
    this.usagers.forEach((a) => { if (a !== o && enPanne(a) && Math.hypot(a.vx, a.vz) < 1 && !a.porte) noter(a.x, a.z, a.y, a.cap, a.dl, a.dL); });
    for (const a of this.barrages) if (a.vit < 0.5) noter(a.x, a.z, a.y, a.cap, a.dl, a.dL);
    for (const a of this.joueurs) if (Math.hypot(a.vx, a.vz) < 0.3) noter(a.x, a.z, a.y, a.cap, a.dl, a.dL);
    for (const a of this.police ? [j, this.police] : [j]) if (a.vitesse < 0.3) noter(a.x, a.z, a.y, a.cap, a.gabarit.demiLargeur, a.gabarit.demiLongueur);
    return r;
  }
  /**
   * Feux de détresse : arrêté ou très au-dessous de l'allure du lieu, ou en gros freinage, et dernier de la file (code de la route, R416-18). Éteints dès qu'une autre
   * voiture a ralenti derrière, ou que ça roule. Ni aux feux et aux carrefours, où chacun s'attend à un arrêt, ni au pas en ville.
   */
  private alerter(i: number, chef: { ecart: number; v: number } | null) {
    const o = this.usagers[i], st = this.etats[i]; if (o.constat) return;
    const D = this.ligne(st.route, o.sens) - st.s, normale = this.routes[st.route].r.vitesseMax / 3.6, accident = st.ferme !== undefined || o.bloque > 5;
    const lent = o.vit < normale * 0.45 && (normale > 18 || accident) && (accident || (chef !== null && chef.ecart < 30 && chef.v < normale * 0.5)), pile = st.acc < -4.5 && o.vit > 12;
    let allume = !TYPES[o.type].velo && !st.engage && !st.rouge && (lent || pile) && (accident || D > 90) && !this.suivi(i, normale);
    // Le temps de lever le doigt : pas de feux qui s'allument et s'éteignent à chaque à-coup.
    if (allume) st.warning = 1.5; else if ((st.warning = Math.max(0, (st.warning ?? 0) - DECISION)) > 0 && !st.engage && o.vit < normale * 0.6 && !this.suivi(i, normale)) allume = true;
    o.detresse = allume;
  }
  /** Quelqu'un derrière, dans la même file, a déjà ralenti : c'est à lui de prévenir. */
  private suivi(i: number, normale: number): boolean {
    const o = this.usagers[i], s = Math.sin(o.cap), c = Math.cos(o.cap);
    return this.usagers.some((a, k) => { if (k === i || a.libre || TYPES[a.type].velo) return false; const dx = a.x - o.x, dz = a.z - o.z, lo = -(dx * s - dz * c); return lo > 2 && lo < 32 && Math.abs(dx * c + dz * s) < 2.6 && a.vit < Math.max(3, normale * 0.5) && Math.cos(a.cap - o.cap) > 0.7 && !autreEtage(o, a); });
  }
  /** Secours réels : épave prise en charge ou dépanneuse dans cette file, à moins de `av` mètres devant. */
  private fileBarree(i: number, d: number, av: number): boolean {
    const o = this.usagers[i], st = this.etats[i]; if (!this.secours) return false;
    const la = (a: Usager) => { const p = this.surRoute(st.route, o.sens, Math.min(this.routes[st.route].L, st.s + Math.max(0, (a.x - o.x) * Math.sin(o.cap) - (a.z - o.z) * Math.cos(o.cap))), d); return Math.abs((a.x - p.x) * Math.cos(p.cap) + (a.z - p.z) * Math.sin(p.cap)); };
    return [...this.usagers.filter((a) => a.suivi), ...this.barrages.filter((a) => a.secours)].some((a) => { const lo = (a.x - o.x) * Math.sin(o.cap) - (a.z - o.z) * Math.cos(o.cap); return lo > -o.dL - a.dL && lo < av + a.dL && !autreEtage(o, a) && la(a) < o.dl + a.dL * Math.abs(Math.sin(a.cap - o.cap)) + a.dl * Math.abs(Math.cos(a.cap - o.cap)) + 0.3; });
  }
  /** Fermeture éclair : arrêté devant l'accident, il s'insère quand la place d'à côté est vide et que celui qui la borde est à l'arrêt. */
  private fermeture(i: number, d: number, j: Vehicule): boolean {
    const o = this.usagers[i], s = Math.sin(o.cap), c = Math.cos(o.cap);
    return this.fileLibre(i, d, 0, 9, j) && !this.usagers.some((a, k) => { const dx = a.x - o.x, dz = a.z - o.z, lo = dx * s - dz * c, la = dx * c + dz * s; return k !== i && !a.libre && a.vit > 1.5 && lo < 0 && lo > -14 - 4 * a.vit && Math.abs(la) < 5 && la < 0 && Math.cos(a.cap - o.cap) > 0.7; });
  }
  /** Personne n'arrive derrière, dans cette file, trop vite pour lever le pied à temps. */
  private derriereLibre(i: number, d: number, j: Vehicule): boolean {
    const o = this.usagers[i], s = Math.sin(o.cap), c = Math.cos(o.cap), e = d - o.d;
    const gene = (x: number, z: number, v: number, dL: number) => { const dx = x - o.x, dz = z - o.z, lo = -(dx * s - dz * c), dv = Math.max(0, v - o.vit); return lo > -2 && Math.abs(dx * c + dz * s - e) < 2.6 && lo - dL - o.dL < 2 + dv * 0.9 + (dv * dv) / 5; };
    return !gene(j.x, j.z, j.vitesse, j.gabarit.demiLongueur) && !this.joueurs.some((a) => gene(a.x, a.z, Math.hypot(a.vx, a.vz), a.dL)) && !this.usagers.some((a, k) => k !== i && !a.libre && !autreEtage(o, a) && Math.cos(a.cap - o.cap) > 0.5 && gene(a.x, a.z, a.vit, a.dL));
  }
  private quiInsere(i: number): { ecart: number; v: number } | null {
    const o = this.usagers[i], st = this.etats[i], s = Math.sin(o.cap), c = Math.cos(o.cap); let pris = -1, lo0 = Infinity;
    this.usagers.forEach((a, k) => {
      const e = this.etats[k]; if (k === i || e.ferme === undefined || e.ferme > 90 || a.libre || e.route !== st.route || a.sens !== o.sens || Math.abs(e.voie - st.voie) !== 1 || autreEtage(o, a)) return;
      const dx = a.x - o.x, dz = a.z - o.z, lo = dx * s - dz * c; if (lo < 1.5 || lo > 22 || lo >= lo0 || (st.invite !== undefined && st.invite !== k)) return;
      // Celui de devant le laisse déjà passer : inutile de s'y mettre à deux.
      if (this.etats.some((q, m) => m !== i && q.invite === k && this.usagers[m].vit < 14 && Math.hypot(this.usagers[m].x - a.x, this.usagers[m].z - a.z) < 30)) return;
      pris = k; lo0 = lo;
    });
    if (pris < 0) return null; st.invite = pris; const a = this.usagers[pris]; return { ecart: lo0 - a.dL - o.dL, v: a.vit };
  }
  /** Secours réels en service (`secoursReels.ts`) ; carrefours que leurs véhicules traversent : trajectoire et abscisse d'entrée sur leur chemin. */
  secours = false; passagesSecours: { noeud: number; passage: Passage; corps: Usager; s: number }[] = [];
  private seGlisse(i: number): boolean {
    const o = this.usagers[i], st = this.etats[i], n = this.noeudFin(st.route, o.sens); if (n === undefined || !this.noeuds.get(n)?.voie) return false;
    const D = this.ligne(st.route, o.sens) - st.s; if (D > 420) return false;
    return this.usagers.some((a, k) => { const e = this.etats[k]; return k !== i && !a.libre && e.sommeil <= 0 && this.routes[e.route].r.bretelle === "entree" && this.noeudFin(e.route, a.sens) === n && Math.cos(a.cap - o.cap) > 0.7 && this.ligne(e.route, a.sens) - e.s < 260; });
  }

  /** Celui qui se trompe passe quand même, sauf si le joueur est déjà juste devant. */
  /** Couleur du feu devant ce conducteur, ou null si le carrefour n'en a pas. */
  private feuDevant(o: Usager, st: EtatReseau, noeud: number): EtatFeu | null {
    const f = this.noeuds.get(noeud)?.feux, g = f?.groupes[this.routes[st.route].r.id];
    return f && g !== undefined ? etatFeu(f, g, this.temps) : null;
  }
  /** Au vert, qui tourne à gauche laisse passer ceux d'en face. */
  private enFace(i: number, noeud: number): boolean {
    const o = this.usagers[i];
    return this.usagers.some((a, k) => {
      const e = this.etats[k];
      if (k === i || a.libre || e.engage || e.sommeil > 0 || this.noeudFin(e.route, a.sens) !== noeud || Math.cos(a.cap - o.cap) > -0.7 || (e.passage && e.passage.angle < -0.45)) return false;
      return (a.vit > 0.5 || e.autorise) && this.ligne(e.route, a.sens) - e.s < 8 + a.vit * 3.5;
    });
  }

  /** L'imprudent accélère à l'orange, et passe parfois au rouge s'il arrive lancé. */
  private grille(i: number, feu: string, D: number, noeud: number): boolean {
    const o = this.usagers[i], st = this.etats[i];
    if (st.feuVu !== noeud) { st.brule = false; if (feu !== "rouge") st.feuVu = undefined; }
    // Un tirage par feu rouge abordé en roulant : presque jamais chez les conducteurs réalistes, un peu plus chez les imprudents, jamais chez les prudents.
    if (feu === "rouge" && st.feuVu !== noeud && D < 60) {
      st.feuVu = noeud; if (this.erreurs > 0 && o.vit > 7 && !st.faute && !TYPES[o.type].lourd && this.alea() < FEU_GRILLE.realistes + (FEU_GRILLE.imprudents - FEU_GRILLE.realistes) * this.folie + (FEU_GRILLE.tresImprudents - FEU_GRILLE.imprudents) * this.exces) { st.brule = true; st.faute = "priorite"; st.fauteT = 9; this.fautes++; }
    }
    if (st.brule && st.faute === "priorite") return true;
    if (!this.folie || TYPES[o.type].lourd || o.vit < 5) return false;
    return (feu !== "rouge" && this.fonceur(i) && D < o.vit * 3.2) || (st.faute === "priorite" && D < o.vit * 2.5);
  }
  private force(i: number, noeud: number, D: number): boolean {
    if (this.etats[i].faute !== "priorite" || D - this.usagers[i].dL > Math.max(8, this.exces * this.usagers[i].vit * 1.6)) return false;
    const l = this.reserves.get(noeud) ?? new Set<number>();
    this.reserves.set(noeud, l); l.add(i);
    return true;
  }

  /** Priorité à droite : entre routes de même rang, on laisse passer qui se présente à droite. */
  private droiteOccupee(i: number, noeud: number): boolean {
    const o = this.usagers[i], st = this.etats[i], rang = this.routes[st.route].r.importance;
    if (st.attente > 5) return false; // chacun attend l'autre : le plus ancien se lance
    return this.usagers.some((a, k) => {
      const e = this.etats[k];
      if (k === i || a.libre || e.engage || e.sommeil > 0 || this.noeudFin(e.route, a.sens) !== noeud || this.routes[e.route].r.importance > rang) return false; // rang 1 = route majeure
      const D = this.ligne(e.route, a.sens) - e.s, d = tourner(a.cap - o.cap);
      return D < 4 + a.vit * 2.2 && D - a.dL > -2 && d < -0.7 && d > -2.4 && e.attente < 5;
    });
  }

  /** Distance, depuis la ligne, où l'on est tout à fait inséré dans l'anneau. */
  private entreeAnneau(noeud: number, p: Passage): number {
    const nd = this.noeuds.get(noeud);
    if (!nd?.giratoire) return 13;
    const r = (nd.giratoire.rIlot + nd.giratoire.rExt) / 2 + 0.6;
    for (let k = 0; k < p.x.length; k++) if (Math.hypot(p.x[k] - nd.x, p.z[k] - nd.z) < r) return p.s[k] + 6;
    return 13;
  }

  /** On n'entre pas dans un carrefour dont on ne pourrait pas sortir. */
  private sortieDegagee(i: number, noeud: number): boolean {
    const so = this.etats[i].sortie, long = this.usagers[i].dL * 2 + 3;
    if (!so) return true;
    const debut = this.routes[so.route].retrait[so.sens > 0 ? 0 : 1];
    return !this.usagers.some((u, k) => {
      const e = this.etats[k];
      if (k === i || u.vit > 1.5) return false;
      if (!u.libre && e.route === so.route && u.sens === so.sens && !e.engage) return e.s - u.dL < debut + long && e.s > debut - 6;
      return Boolean(e.engage && e.sortie?.route === so.route && this.noeudFin(e.route, u.sens) === noeud && e.passage && e.s > e.passage.longueur - 8);
    });
  }

  private prioritaire(o: Usager, st: EtatReseau, noeud: number, p: Passage): boolean {
    if (p.giratoire || Math.abs(p.angle) > 0.6) return false;
    const imp = this.routes[st.route].r.importance, bras = this.adjacence.get(noeud) ?? [];
    return bras.filter((b) => this.routes[b.route].r.importance <= imp).length <= 2;
  }

  /**
   * Personne ne conduit parfaitement : de temps en temps, près du joueur, un conducteur regarde ailleurs,
   * force une priorité, mord la ligne ou arrive trop vite. La plupart du temps rien n'arrive ; parfois, c'est l'accident.
   */
  private commettreFaute(j: Vehicule) {
    const candidats: { i: number; faute: Faute }[] = [], secours = this.barrages.filter((a) => a.secours);
    this.usagers.forEach((o, i) => {
      const st = this.etats[i], loin = Math.hypot(o.x - j.x, o.z - j.z);
      if (secours.some((a) => Math.hypot(a.x - o.x, a.z - o.z) < 300)) return; // des gyrophares devant : tout le monde regarde la route
      if (o.libre || st.sommeil > 0 || st.faute || o.deport || TYPES[o.type].radar || o.vit < 4 || loin < 25 || loin > 420 - 170 * this.folie) return; // chez les imprudents, assez près pour que le joueur le voie
      const D = this.ligne(st.route, o.sens) - st.s, noeud = this.noeudFin(st.route, o.sens);
      if (!st.engage && noeud !== undefined && !st.autorise && D > 12 && D < 70) candidats.push({ i, faute: "priorite" }, { i, faute: "priorite" });
      if (st.engage) return;
      const chef = this.chercherDevant(i, o.d, 45, j);
      if (chef && chef.qui >= 0) candidats.push({ i, faute: "distrait" }, { i, faute: "distrait" });
      if (o.vit > 11 && D > 120 && this.files(st.route) < 2) candidats.push({ i, faute: "ecart" });
      if (o.vit > 11 && D > 60) candidats.push({ i, faute: "vite" });
    });
    if (!candidats.length) return false;
    const c = candidats[Math.floor(this.alea() * candidats.length)], st = this.etats[c.i];
    st.faute = c.faute;
    st.fauteT = { distrait: 1.6 + this.alea() * 2.2, priorite: 9, ecart: 1.2 + this.alea() * 1.6, vite: 14 }[c.faute];
    this.fautes++;
    return true;
  }

  /**
   * Un conducteur n'a pas des yeux partout : doublé à droite, il peut ne rien voir et se rabattre, sursauter ou s'écarter.
   * Doublé à gauche, il serre, s'agace ou ne bronche pas ; collé de près, il laisse passer, tape du frein ou accélère.
   */
  private reagirAuJoueur(i: number, j: Vehicule) {
    const o = this.usagers[i], st = this.etats[i];
    st.depuis = (st.depuis ?? 99) + DECISION;
    const g = st.geste;
    if (g && (g.t -= DECISION) <= 0) {
      st.geste = null;
      // Il vient de voir le joueur dans l'angle mort : il se ravise d'un coup, ou force jusqu'au bout.
      if (g.nom === "rabat" && st.cote === 1 && !g.tetu && this.files(st.route) > st.voie + 1) { st.voie++; st.geste = { nom: "sursaut", t: 1.4, d: 0, v: 0.85, frein: 2 }; this.klaxonner(o); }
      else if (g.nom === "derive" && st.cote) st.geste = { nom: "sursaut", t: 1.1, d: -0.6, v: 0.85, frein: 2.5 };
    }
    const s = Math.sin(o.cap), c = Math.cos(o.cap), dx = j.x - o.x, dz = j.z - o.z;
    if (Math.abs(dx) > 40 || Math.abs(dz) > 40 || Math.cos(j.cap - o.cap) < 0.8) { st.cote = 0; st.colle = 0; return; }
    const lo = dx * s - dz * c, la = dx * c + dz * s, L = o.dL + j.gabarit.demiLongueur, l = o.dl + j.gabarit.demiLargeur, dv = j.vitesse - o.vit;
    const aCote = lo > -L - 5 && lo < L && Math.abs(la) > l * 0.8 && Math.abs(la) < 5.2, r = () => this.alea();
    if (st.cote) {
      if (!aCote) {
        // Queue de poisson : le joueur se rabat juste devant.
        if (lo >= L * 0.8 && lo < L + 3 + o.vit * 0.35 && Math.abs(la) < l && o.vit > 6) { st.geste = { nom: "sursaut", t: 0.7, d: 0, v: 0.75, frein: 4.5 }; this.klaxonner(o); st.cote = 0; }
        else if (lo > L + 14 || lo < -L - 9 || Math.abs(la) > 7) st.cote = 0;
      }
      return;
    }
    if (o.vit < 6 || st.geste || st.faute || o.deport) return;
    if (aCote && dv > 1 && st.depuis > 6) {
      st.cote = la > 0 ? 1 : -1; st.depuis = 0;
      const x = r() * (1 - 0.35 * this.folie), D = this.ligne(st.route, o.sens) - st.s;
      if (st.cote > 0) {
        if (this.files(st.route) > 1 && st.voie > 0) {
          // La plupart l'ont vu dans le rétroviseur ; quelques-uns commencent à se rabattre, doucement, et presque tous se ravisent.
          if (x < 0.16 && D > 40 && st.accident === undefined) { st.voie--; st.geste = { nom: "rabat", t: 1.3 + r() * 0.6, d: 0, v: 1, frein: 0, tetu: x < 0.03 }; }
          else if (x < 0.4) { st.geste = { nom: "sursaut", t: 1, d: -0.35, v: 0.9, frein: 1.5 }; this.klaxonner(o); }
        } else if (x < 0.35) st.geste = { nom: "derive", t: 0.8 + r() * 0.4, d: 0.75, v: 1, frein: 0 };
        else if (x < 0.7) { st.geste = { nom: "sursaut", t: 1.2, d: -0.6, v: 0.85, frein: 2.5 }; if (x < 0.5) this.klaxonner(o); }
      } else if (x < 0.1) st.geste = { nom: "serre", t: 2.5, d: 0.35, v: 0.94, frein: 0 };
      else if (x > 0.3 && x < 0.42 && !TYPES[o.type].lourd) st.geste = { nom: "accelere", t: 3, d: 0, v: 1.2, frein: 0 };
      else if (x > 0.42 && x < 0.65 && dv > 12) st.geste = { nom: "sursaut", t: 0.9, d: 0.4, v: 0.9, frein: 2 };
      return;
    }
    // Collé au pare-chocs.
    const colle = lo < -L && lo > -L - 3 - o.vit * 0.3 && Math.abs(la) < 1.3;
    st.colle = colle ? (st.colle ?? 0) + DECISION : Math.max(0, (st.colle ?? 0) - DECISION);
    if (st.colle > 6) {
      st.colle = -10; const x = r() * (1 - 0.2 * this.folie);
      if (x < 0.12) st.geste = { nom: "serre", t: 4, d: 0.4, v: 0.88, frein: 0 };
      else if (x > 0.4 && x < 0.6) st.geste = { nom: "tape", t: 0.4, d: 0, v: 1, frein: 2.5 };
      else if (x >= 0.6 && x < 0.8 && !TYPES[o.type].lourd) st.geste = { nom: "accelere", t: 5, d: 0, v: 1.18, frein: 0 };
    }
  }

  /** Place du joueur qui vient de face, en travers de la route, comptée depuis la nôtre (m, droite positive) ; null s'il n'est pas encore sur cette route. */
  private ecartDeFace(st: EtatReseau, o: Usager, j: Vehicule, lo: number): number | null {
    const L = this.routes[st.route].L; let s = st.s + lo, d = 0;
    for (let k = 0; k < 4; k++) { if (s > L || st.engage) return lo < 30 ? (j.x - o.x) * Math.cos(o.cap) + (j.z - o.z) * Math.sin(o.cap) : null; const p = this.surRoute(st.route, o.sens, Math.max(0, s), 0), sn = Math.sin(p.cap), c = Math.cos(p.cap), dx = j.x - p.x, dz = j.z - p.z; d = dx * c + dz * sn; s += dx * sn - dz * c; }
    return d - o.d;
  }
  /**
   * Le joueur arrive de face dans sa file. La plupart lèvent le pied et serrent à droite ; certains réagissent tard,
   * d'autres se figent, et de rares conducteurs paniquent : coup de volant, puis la voiture part toute seule.
   */
  private croiserJoueur(i: number, j: Vehicule) {
    const o = this.usagers[i], st = this.etats[i], s = Math.sin(o.cap), c = Math.cos(o.cap), dx = j.x - o.x, dz = j.z - o.z;
    const lo = dx * s - dz * c, la = dx * c + dz * s;
    if (lo < 0 || lo > 130 || Math.cos(j.cap - o.cap) > -0.7 || j.vitesse < 4 || Math.abs(la) > 5) { st.frontal = null; return; }
    // Jugé le long de la route, pas tout droit : en virage, qui tient sa voie n'est jamais sur la sienne. Il n'y a danger que si les deux caisses se touchaient.
    const ecart = o.vit < 4 ? null : this.ecartDeFace(st, o, j, lo); if (ecart === null || Math.abs(ecart) > o.dl + j.gabarit.demiLargeur + 0.05) return;
    const reste = (lo - o.dL - j.gabarit.demiLongueur) / (o.vit + j.vitesse);
    if (!st.frontal && reste < 3.4) {
      const [ecarte, tard, fige] = this.erreurs <= 0 ? [0.93, 1, 1] : [0.74 - 0.24 * this.folie, 0.9 - 0.18 * this.folie, 0.97 - 0.09 * this.folie], x = this.alea();
      st.frontal = x < ecarte ? "ecarte" : x < tard ? "tard" : x < fige ? "fige" : "panique";
    }
    // Du côté où il reste de la place : la droite, sauf si le joueur y est déjà.
    const cote = ecart > 0.7 ? -1 : 1;
    if (st.frontal === "ecarte") { st.geste = { nom: "evite", t: 2.6, d: cote * (0.8 + 0.5 * this.alea()), v: 0.6, frein: 1.8 }; if (this.alea() < 0.45 + 0.25 * this.folie) this.protester(o); st.frontal = "fait"; }
    else if (st.frontal === "tard" && reste < 1.7) { st.geste = { nom: "evite", t: 1.8, d: cote * 1.7, v: 0.4, frein: 5.5 }; this.protester(o, true); st.frontal = "fait"; }
    else if (st.frontal === "fige" && reste < 2) { this.protester(o, true); st.frontal = "fait"; }
    else if (st.frontal === "panique" && reste < 1.9 && !TYPES[o.type].lourd) { this.paniques++; this.protester(o, true); o.w = cote * (1 + 0.6 * this.alea()); st.frontal = "fait"; st.geste = null; this.liberer(o); }
  }
  paniques = 0;
  /** Moto du joueur qui remonte entre les files : la plupart de ceux qui la voient dans leur rétroviseur lui ouvrent un peu le passage. */
  private ouvrirPassage(i: number, j: Vehicule) {
    const o = this.usagers[i], st = this.etats[i]; if (j.gabarit.demiLargeur > 0.55) return;
    const s = Math.sin(o.cap), c = Math.cos(o.cap), dx = j.x - o.x, dz = j.z - o.z, lo = dx * s - dz * c, la = dx * c + dz * s;
    if (lo > 3 || lo < -28 || Math.abs(la) > 3 || Math.cos(j.cap - o.cap) < 0.85) { st.interfile = false; return; }
    if (st.interfile || Math.abs(la) < 0.7 || j.vitesse < o.vit + 1.5 || o.vit < 0.8 || st.geste || o.deport) return;
    st.interfile = true;
    if (this.alea() < (this.erreurs <= 0 ? 0.85 : 0.68 - 0.3 * this.folie)) st.geste = { nom: "laisse", t: 2.5 + this.alea() * 1.5, d: -Math.sign(la) * (0.3 + 0.3 * this.alea()), v: 1, frein: 0 };
  }

  /** Face à un joueur à contresens : petit coup sec ou long appui selon la peur et l'humeur. Un premier klaxon n'en empêche pas un second, un peu plus tard. */
  private protester(o: Usager, peur = false) {
    if (this.silence > 4 || o.klaxon > 0) return;
    o.klaxon = (peur ? 0.55 : 0.25) + (peur ? 0.75 : 0.35) * this.alea(); this.silence = 6;
  }
  private klaxonner(o: Usager) { if (this.silence > 0 || o.klaxon > 0) return; o.klaxon = 0.35; this.silence = 6; }

  private decider(i: number, j: Vehicule) {
    const o = this.usagers[i], st = this.etats[i], g = TYPES[o.type];
    const amax = g.accel * 1.15 * st.douceur, confort = 2.2 * st.douceur;
    let v0: number, arret = Infinity;
    if (st.faute && (st.fauteT -= DECISION) <= 0) st.faute = null;
    st.rouge = false;
    o.clignotant = 0;
    if (st.engage && st.passage) {
      v0 = st.passage.vmax * Math.min(1, st.allure);
      if (Math.abs(st.passage.angle) > 0.45) o.clignotant = st.passage.angle > 0 ? 1 : -1;
      if (st.passage.giratoire) o.clignotant = st.s > st.passage.longueur - 16 ? 1 : 0;
      v0 = Math.min(v0, VMAX_ROUTE[o.type]);
    } else {
      v0 = this.vitesseConseillee(i, o, st);
      // Accident en vue : chacun lève le pied et passe à côté à une cinquantaine de km/h.
      if (st.accident !== undefined) v0 = Math.min(v0, Math.sqrt(13 ** 2 + 2 * 1.6 * Math.max(0, st.accident - 25)));
      const noeud = this.noeudFin(st.route, o.sens), D = this.ligne(st.route, o.sens) - st.s;
      if (noeud !== undefined && st.sortie && D < 170) {
        const p = st.autorise && st.passage ? st.passage : this.passageVers(st.route, o.sens, st.voie, noeud, st.sortie);
        st.passage = p;
        v0 = Math.min(v0, Math.sqrt((p.vmax * Math.min(1, st.allure)) ** 2 + 2 * 1.7 * Math.max(0, D)));
        if (D < 50 && Math.abs(p.angle) > 0.45) o.clignotant = p.angle > 0 ? 1 : -1;
        const pleineVoie = this.noeuds.get(noeud)?.voie !== undefined, r0 = this.routes[st.route].r;
        // Fourche en pleine voie : on ralentit avant de prendre la branche la plus lente (bretelle, voie de péage), pas une fois dedans.
        if (pleineVoie) { const but = this.routes[st.sortie.route], k = st.sortie.sens > 0 ? 0 : 1, entree = but.allures[k][k ? but.r.points.length - 1 : 0] * Math.min(1, st.allure); v0 = Math.min(v0, Math.sqrt(entree ** 2 + 2 * 1.7 * Math.max(0, D))); }
        // Échangeur : l'autoroute file sans rien demander ; la bretelle d'entrée ajuste son allure pour trouver un créneau.
        if (pleineVoie) {
          if (r0.bretelle !== "entree" || r0.acces) st.autorise = true;
          else if (D < 150) { const c = this.creneau(i, noeud, D, j); st.autorise = c === "libre"; if (c === "attendre") v0 = Math.min(v0, Math.sqrt(9 ** 2 + 2 * 1.5 * Math.max(0, D - 25))); else if (c === "accelerer") v0 *= 1.12; if (c !== "libre" && D < 45) arret = Math.max(0.5, D - o.dL); }
          if (D < 90 && r0.bretelle === "entree" && !r0.acces) o.clignotant = -1;
        }
        const feu = this.feuDevant(o, st, noeud), prio = feu ? feu !== "rouge" : this.prioritaire(o, st, noeud, p);
        // Orange : on s'arrête si on le peut sans piler ; sinon on dégage. Arrêté le nez sur la ligne, on n'y démarre pas. Rouge : personne ne franchit la ligne.
        const barre = feu !== null && feu !== "vert" && (D - o.dL > (o.vit * o.vit) / 6.4 || ((feu === "rouge" || o.vit < 1) && !st.autorise)) && !this.grille(i, feu, D, noeud);
        st.rouge = barre;
        const tenait = st.autorise;
        // Très imprudents : un tirage par carrefour sans feu, il passe devant qui a la priorité.
        if (this.exces && !feu && !prio && !pleineVoie && D < 45 && st.refusVu !== noeud && !st.faute && this.fonceur(i) && o.vit > 4) {
          st.refusVu = noeud; if (this.alea() < REFUS_PRIORITE * this.exces) { st.faute = "priorite"; st.fauteT = 9; this.fautes++; }
        }
        if (pleineVoie) { /* réglé plus haut */ } else if (barre) { if (st.autorise) { st.autorise = false; this.reserves.get(noeud)?.delete(i); } arret = D - o.dL; }
        else if (!st.autorise && D - o.dL < (prio ? Math.max(20, o.vit * 5) : 24)) st.autorise = this.demanderPassage(i, noeud, p, j, false, feu !== null) || ((!feu || this.folie > 0 || Boolean(st.brule)) && this.force(i, noeud, D));
        if (pleineVoie || barre) { /* on attend le vert, ou un créneau */ } else if (!st.autorise) {
          arret = D - o.dL;
          if (!prio) v0 = Math.min(v0, Math.sqrt(6.5 ** 2 + 2 * 1.7 * Math.max(0, D)));
          // Blocage mutuel : après une longue attente, on s'avance au pas.
          // Un seul à la fois, et jamais en travers d'un véhicule déjà engagé.
          if (!feu && st.attente > 7 && arret < 5 && this.temps - (this.forces.get(noeud) ?? -9) > 2.5 && this.demanderPassage(i, noeud, p, j, true)) { this.forces.set(noeud, this.temps); st.autorise = true; }
          // À un feu, au vert seulement : à l'orange, il partirait pour franchir la ligne au rouge.
          if (!st.autorise && arret < 4 && o.vit < 1 && (!feu || feu === "vert")) {
            this.prendreInitiative(i, noeud, j);
            // C'est son tour : dès que ceux déjà engagés ont dégagé, il y va.
            if (this.initiatives.get(noeud)?.qui === i && this.temps < this.initiatives.get(noeud)!.fin && this.demanderPassage(i, noeud, p, j, true, feu !== null)) st.autorise = true;
          }
        } else if (tenait && o.vit < 0.3 && st.attente > 1.2) {
          // Accord gardé mais file à l'arrêt : on le rend, il a pu devenir faux. Pas celui qu'on vient d'obtenir : arrêté pile sur la ligne, on n'en repartirait jamais.
          st.autorise = false; this.reserves.get(noeud)?.delete(i);
        } else if (D - o.dL > (o.vit * o.vit) / 9 && st.faute !== "priorite" && !this.demanderPassage(i, noeud, p, j, true)) {
          st.autorise = false; this.reserves.get(noeud)?.delete(i); arret = D - o.dL;
        }
      }
    }

    // Route coupée devant : on attend comme à un feu rouge, sans chercher à contourner.
    if (this.coupure || this.barrage_.length || this.lignesSecours.length) { const q = this.ligneFermee(i); if (q < 170) { arret = Math.min(arret, Math.max(0, q)); st.rouge = true; if (o.deport && q < 40) { o.deport = false; st.double = 0; } } }
    if (st.course) { const a = this.usagers[st.course.avec]; if ((st.course.reste -= o.vit * DECISION) <= 0 || a.libre || Math.hypot(a.x - o.x, a.z - o.z) > 350) st.course = null; }
    // Route rétrécie devant : il laisse passer celui d'en face qui attend depuis longtemps, puis reprend son tour.
    arret = Math.min(arret, this.alterner(i, st.engage, j));
    if (st.engage || st.tour) st.cede = undefined;
    else {
      if (st.cede !== undefined) {
        const a = this.usagers[st.cede], lo = (a.x - o.x) * Math.sin(o.cap) - (a.z - o.z) * Math.cos(o.cap);
        if (a.libre || lo < 2 || this.temps > st.cedeFin!) { st.cede = undefined; st.cedeRepos = this.temps + 12 + this.alea() * 10; }
        else if (lo < 75) arret = Math.min(arret, lo - a.dL - o.dL - (a.deport ? 10 : 22));
      } else if (o.vit > 1 && !o.deport && this.temps > (st.cedeRepos ?? 0)) {
        const q = this.usagers.findIndex((a, k) => { if (k === i || a.libre || a.bloque < 5 || Math.cos(a.cap - o.cap) > -0.8) return false; const dx = a.x - o.x, dz = a.z - o.z, lo = dx * Math.sin(o.cap) - dz * Math.cos(o.cap); return lo > 34 + (o.vit * o.vit) / 5 && lo < 95 && Math.abs(dx * Math.cos(o.cap) + dz * Math.sin(o.cap)) < 7; });
        // Deux sur trois sont courtois ; les autres passent sans regarder.
        if (q >= 0) { if (this.alea() < 0.7 && !this.usagers.some((_, k) => this.etats[k].cede === q)) { st.cede = q; st.cedeFin = this.temps + 9; } else st.cedeRepos = this.temps + 6; }
      }
    }
    if (!st.engage) { this.croiserJoueur(i, j); if (o.libre) return; this.ouvrirPassage(i, j); }
    if (this.erreurs > 0) { if (st.engage) st.geste = null; else this.reagirAuJoueur(i, j); }
    else if (st.geste && (st.geste.t -= DECISION) <= 0) st.geste = null;
    if (st.geste) v0 *= st.geste.v;
    if (o.constat) { const q = this.chercherPlace(i); v0 = Math.min(v0, q.v0); arret = Math.min(arret, q.arret); }
    if (this.aPied.length) v0 = Math.min(v0, this.allurePres(o));
    // Pas la place de se ranger : il finit de doubler sans traîner.
    else if (st.presse && st.voie > 0 && !TYPES[o.type].lourd) v0 *= 1.1;
    // Encore du mauvais côté après un contournement : il regagne sa voie avant de reprendre de l'allure.
    // Engagé vers un giratoire mais pas encore sur l'anneau : si un autre y arrive finalement avant lui, il s'arrête au bord au lieu de forcer.
    if (st.engage && st.passage?.giratoire) { const q = this.bordAnneau(i); if (q !== null) arret = Math.min(arret, q); }
    if (!st.engage && !st.double && !o.deport && !this.routes[st.route].r.sensUnique && o.d < 0 && this.cibleLaterale(o, st) > 0.8) v0 = Math.min(v0, 6);
    // Deux roues dans l'herbe : au pas.
    if (o.deport && Math.abs(o.d) + o.dl > this.routes[st.route].r.largeur / 2 + 0.2) v0 = Math.min(v0, 5);
    if (st.double) v0 = Math.min(v0 * 1.25, VMAX_ROUTE[o.type] * 1.1);
    // Joueur arrêté ou au pas juste à côté de la file : on passe, mais d'autant plus lentement que l'espace est mince.
    if (j.vitesse < 4) {
      const s = Math.sin(o.cap), c = Math.cos(o.cap), dx = j.x - o.x, dz = j.z - o.z, av = dx * s - dz * c - o.dL - 2, libre = Math.abs(dx * c + dz * s) - o.dl - j.gabarit.demiLargeur;
      if (av > -o.dL * 2 - 4 && av < 110 && libre > -0.3 && libre < 1) v0 = Math.min(v0, Math.sqrt((8 + 14 * Math.max(0, libre)) ** 2 + 4 * Math.max(0, av)));
    }
    const portee = Math.min(150, 14 + o.vit * 1.6 + (o.vit * o.vit) / 5);
    // En plein contournement, presque à sa place de côté : la caisse finit de pivoter en avançant.
    const reste = o.deport && !st.double && o.vit < 3 ? this.cibleLaterale(o, st) - o.d : 0;
    let chef = this.chercherDevant(i, o.d + (Math.abs(reste) < 0.75 ? reste : 0), portee, j);
    if (st.engage && !st.flanc?.file) { this.contournerEngage(i, chef, j); if (st.flanc) { chef = this.chercherDevant(i, o.d, portee, j); if (Math.abs(st.flanc.vise - st.flanc.d) > 0.3) v0 = Math.min(v0, 2.2); else if (st.flanc.vise) v0 = Math.min(v0, 4); } }
    const cible = st.engage ? o.d : this.cibleLaterale(o, st), decale = Math.abs(cible - o.d) > (o.deport ? 0.08 : 0.4);
    // Obstacle immobile qu'on est en train de contourner : seule compte la file visée.
    const longe = decale && chef !== null && Math.abs(chef.v) < 0.6 && chef.ecart > 0.8 && chef.ecart < 11;
    if (decale) {
      const la = this.chercherDevant(i, cible, portee, j);
      if (la && (!chef || longe || la.ecart < chef.ecart)) chef = la; else if (longe) chef = null;
    }
    // Derrière une épave ou un véhicule garé, on garde de quoi braquer pour le contourner.
    const garde = chef && Math.abs(chef.v) < 0.6 && (chef.qui < 0 || enPanne(this.usagers[chef.qui])) ? 8.8 : st.genre === "flaneur" || st.genre === undefined ? 1.8 : 1.3;
    const idm = (ecart: number, vChef: number) => {
      const voulu = garde + Math.max(0, o.vit * this.distance(i) + (o.vit * (o.vit - vChef)) / (2 * Math.sqrt(amax * confort)));
      return (voulu / Math.max(0.4, ecart)) ** 2;
    };
    let frein = 0;
    if (chef) frein = idm(chef.ecart, chef.v);
    // Freinage franc mais jamais d'urgence : tant qu'il n'est pas dans la file, rien n'est encore perdu.
    if (!st.engage && this.files(st.route) > 1) { const q = this.seRabatDevant(i, cible, portee); if (q) frein = Math.max(frein, Math.min(idm(Math.max(1, q.ecart), q.v), 1 + 4 / amax)); }
    // Fermeture éclair : il laisse entrer devant lui une voiture de la file qui se ferme, une seule.
    if (!st.engage && this.files(st.route) > 1 && st.ferme === undefined && o.vit < 14) { const q = this.quiInsere(i); if (q) frein = Math.max(frein, Math.min(idm(Math.max(1.5, q.ecart), q.v), 1 + 2.5 / amax)); }
    // Regard ailleurs : il ne voit pas que ça freine devant. Jamais au point de foncer sur le joueur arrêté.
    if (st.faute === "distrait" && chef && chef.qui >= 0) { if (st.accident !== undefined || this.usagers[chef.qui].detresse) st.faute = null; else frein = 0; } // des feux de détresse ou un accident le réveillent
    // Il a forcé le passage : il ne réagit qu'au dernier moment.
    if (st.faute === "priorite" && st.engage && chef && chef.qui >= 0 && chef.ecart > 5) frein *= 0.3;
    // Une bête sur la route : vue à portée de phares ou de regard, elle fait freiner fort, sans toujours suffire.
    for (const b of this.betes) {
      const s = Math.sin(o.cap), c = Math.cos(o.cap), dx = b.x - o.x, dz = b.z - o.z, lo = dx * s - dz * c - o.dL - 0.6, la = dx * c + dz * s, va = Math.sin(b.cap - o.cap) * b.vit;
      if (lo < 0 || lo > 60) continue;
      const t = Math.min(2.5, lo / Math.max(3, o.vit)), bande = o.dl + 0.9;
      if (Math.abs(la) < bande || Math.abs(la + va * t) < bande || la * (la + va * t) < 0) arret = Math.min(arret, Math.max(0, lo - 2));
    }
    if (arret < portee) frein = Math.max(frein, (Math.max(0, o.vit * 0.5 + (o.vit * o.vit) / (2 * Math.sqrt(amax * confort)) + 0.6) / Math.max(0.3, arret + 0.4)) ** 2);
    let acc = Math.min(amax * (1 - (o.vit / Math.max(0.5, v0)) ** 4 - frein), pousse(o.type, o.vit, st.douceur, st.engage ? 0 : this.pente(o, st), o.m / TYPES[o.type].m));
    if (o.vit > v0) acc = Math.max(acc, frein > 0.3 ? -8 : -2.4); // lever le pied n'est pas piler
    st.acc = borne(acc, TYPES[o.type].lourd ? -5.5 : -7.5, amax);
    if (st.geste?.frein) st.acc = Math.max(-7.5, Math.min(st.acc, -st.geste.frein));
    o.freine = o.freine ? st.acc < -0.4 || o.vit < 0.2 : st.acc < -0.9;

    // La voie se libère ou le feu passe au vert : le temps de le voir et d'embrayer. Une file s'étire donc voiture après voiture.
    if (o.vit > 0.3 || st.acc < 0.25) st.reveil = undefined;
    else if (this.erreurs > 0 && !st.engage && st.attente > 1.5 && !TYPES[o.type].velo) {
      if (st.reveil === undefined) { const x = this.alea(); st.reveil = this.sirene ? 0.2 : (x > 0.96 && !TYPES[o.type].deux ? 1.8 : 0.3 + 0.7 * x) * (TYPES[o.type].deux ? 0.7 : 1) * (st.genre === "flaneur" ? 1.25 : st.genre === "presse" || st.genre === "sportif" ? 0.6 : 1) * (st.passage?.giratoire ? 0.4 : 1); } // à un giratoire, on guette déjà son créneau
      if ((st.reveil -= DECISION) > 0) st.acc = 0;
    }
    // Trop près de l'obstacle pour braquer : une petite marche arrière, comme tout le monde, si la place derrière est libre.
    if (o.deport && decale && o.vit < 0.15 && !st.recul && !TYPES[o.type].velo) {
      const pres = this.chercherDevant(i, o.d, 6, j);
      if (pres && Math.abs(pres.v) < 0.3 && pres.ecart < 2.2 && st.s > 12) st.recul = [3.2, 1.2].find((m) => this.fileLibre(i, o.d, o.dL + m + 0.4, -1, j)) ?? 0;
    }
    if (longe) st.acc = Math.min(st.acc, borne((1.4 - o.vit) * 3, -5, 1.2)); // au pas, le temps de se décaler
    this.changerDeFile(i, chef, v0, j); this.alerter(i, chef);
    if (st.engage && st.passage?.giratoire && o.vit > 0.4 && st.ignoreT <= 0 && this.vaToucher(i)) st.acc = TYPES[o.type].lourd ? -5.5 : -7.5;
    if (this.erreurs > 0) {
      // Clignotant oublié, ou resté allumé bien après le virage.
      if (st.oubli && !st.passage?.giratoire && !o.deport) o.clignotant = 0;
      if (o.clignotant) { if (st.reste === undefined || st.reste === null) st.reste = { c: o.clignotant, t: this.alea() < 0.08 + 0.1 * this.folie ? 9 : 0 }; else st.reste.c = o.clignotant; }
      else if (st.reste) { if ((st.reste.t -= DECISION) > 0) o.clignotant = st.reste.c; else st.reste = null; }
    }
    if (o.constat) this.signaler(o, st);
    st.attente = o.vit < 0.4 ? st.attente + DECISION : 0;
    if (st.ignoreT > 0) {
      const g2 = this.usagers[st.ignore];
      // Tant que les deux carrosseries se frôlent encore, on finit de se croiser.
      if (!g2 || st.ignoreT > DECISION || Math.hypot(g2.x - o.x, g2.z - o.z) > g2.dL + o.dL + 1) st.ignoreT -= DECISION;
    }
    // Deux voitures qui s'attendent nez à nez : la première de la liste passe.
    if (chef && chef.qui > i && st.attente > 14 && this.usagers[chef.qui].vit < 0.4 && this.usagers[chef.qui].libre === 0 && Math.abs(tourner(this.usagers[chef.qui].cap - o.cap)) > 0.6) { st.ignore = chef.qui; st.ignoreT = 3; }
    if (st.attente < 0.1 && !st.plan && o.vit > 3) st.essais = 0;
    if (o.constat) st.attente = 0; else if (!st.plan && st.attente > 3) this.debloquer(i, chef, j);
  }

  // --- Passage alterné : devant une voie barrée, les deux files s'entendent et passent par petits groupes, sans chef ni règle écrite.
  private alternats: Alternat[] = [];
  /** Distance (m) jusqu'où il doit s'arrêter pour laisser passer l'autre file ; infini s'il peut avancer. */
  private alterner(i: number, engage: boolean, j: Vehicule): number {
    const o = this.usagers[i], st = this.etats[i], { r, L } = this.routes[st.route]; st.tour = st.patiente = undefined;
    if (engage || o.libre || o.constat || o.secours || r.sensUnique || this.files(st.route) > 1 || this.coupure || this.presDesSecours(i)) return Infinity;
    const ou = (a: Usager, e: EtatReseau) => (a.sens > 0 ? e.s : this.routes[e.route].L - e.s), ici = ou(o, st);
    let t = this.alternats.find((q) => q.route === st.route && Math.abs(q.s - ici) < ALTERNAT.loin);
    if (!t) {
      // Le premier de la file bouchée attend depuis un moment, et en face cela ne cesse d'arriver : on passe chacun son tour.
      if (o.bloque < ALTERNAT.attente || o.deport || o.vit > 0.5 || st.rouge || this.usagers.some((a, k) => k !== i && this.etats[k].route === st.route && a.sens === o.sens && Math.abs(ou(a, this.etats[k]) - ici) < 12 && (ou(a, this.etats[k]) - ici) * o.sens > 0 && !enPanne(a))) return Infinity;
      // Déjà emmêlés, nez à nez hors de leur voie : il faut d'abord se dégager.
      if (!this.barrage(o, j) || this.usagers.some((a, k) => a.deport && !a.libre && this.etats[k].route === st.route && Math.abs(ou(a, this.etats[k]) - ici) < 45)) return Infinity;
      t = { route: st.route, s: Math.max(0, Math.min(L, ici + o.sens * (o.dL + 7))), bouche: o.sens, sens: o.sens, reste: ALTERNAT.groupe, fin: this.temps + ALTERNAT.duree, vu: this.temps, passes: new Set() }; this.alternats.push(t);
    }
    st.tour = t; const avant = (t.s - ici) * o.sens;
    if (o.bloque > 0 && o.sens === t.bouche && avant > 0) t.vu = this.temps;
    if (avant < 0) { st.tour = undefined; return Infinity; }
    // Il passe à droite sans gêner personne : plus besoin de s'entendre.
    if (o.deport && o.sens === t.bouche && (st.evite ?? 0) > 0 && (st.evite ?? 0) >= this.decalage(st.route, st.voie) - 0.1) { this.alternats = this.alternats.filter((q) => q !== t); st.tour = undefined; return Infinity; }
    // Compté dès qu'il s'élance : le quatrième attend le tour suivant.
    if (o.sens === t.sens && t.reste > 0 && !t.passes.has(o) && (o.deport || (o.sens !== t.bouche && avant < o.dL + ALTERNAT.recul + 2))) { t.passes.add(o); t.reste--; }
    if (o.sens === t.sens && (t.reste > 0 || t.passes.has(o))) return Infinity;
    // L'autre file passe, ou finit de passer. Trop près pour s'arrêter en douceur : il passe encore.
    const bord = avant - o.dL - ALTERNAT.recul; if (bord < (o.vit * o.vit) / 6 - 0.5 && (o.vit > 1 || bord < -6)) return Infinity;
    st.patiente = t; return o.sens === t.bouche ? Infinity : Math.max(0, bord);
  }
  /** Change de sens quand le groupe est passé, et s'efface quand plus personne n'est bloqué. */
  private suivreAlternats() {
    this.alternats = this.alternats.filter((t) => {
      const la = this.usagers.filter((a, k) => this.etats[k].route === t.route && !a.libre && Math.abs((a.sens > 0 ? this.etats[k].s : this.routes[t.route].L - this.etats[k].s) - t.s) < 45), devant = (a: Usager) => (t.s - (a.sens > 0 ? this.etats[this.usagers.indexOf(a)].s : this.routes[t.route].L - this.etats[this.usagers.indexOf(a)].s)) * a.sens, attend = (sens: number) => la.some((a) => a.sens === sens && !t.passes.has(a) && devant(a) > 0);
      if (this.temps - t.vu > ALTERNAT.oubli || this.coupure || la.some((a) => this.presDesSecours(this.usagers.indexOf(a)))) return false;
      if (t.reste > 0 && this.temps < t.fin && attend(t.sens)) return true;
      t.reste = 0; if (la.some((a) => a.sens === t.sens && (a.deport || (t.passes.has(a) && devant(a) > 0)))) return true; // le dernier regagne d'abord sa voie
      if (attend(-t.sens)) { t.sens = -t.sens; } else if (!attend(t.sens)) return true;
      t.reste = ALTERNAT.groupe; t.fin = this.temps + ALTERNAT.duree; t.passes.clear(); return true;
    });
  }

  // --- Blocage : chacun cherche la petite manœuvre qui le sort de là, comme un vrai conducteur.

  private prochainEssai = 0;
  /** Coincé hors de sa voie, nez à nez, ou derrière quelqu'un qui ne bougera pas : il recule un peu, se décale, mord sur le bas-côté. Une file ordinaire attend son tour. */
  private debloquer(i: number, chef: { ecart: number; v: number; qui: number } | null, j: Vehicule) {
    const o = this.usagers[i], st = this.etats[i], T = TYPES[o.type], { r, L } = this.routes[st.route];
    if (this.temps < this.prochainEssai || st.engage || st.rouge || st.recul || o.constat || o.libre || T.velo || o.secours || r.peage || this.coupure || this.presDesSecours(i)) return;
    const normal = this.decalage(st.route, st.voie), dehors = !st.range && Math.abs(o.d - normal) > 0.6, a = chef && chef.qui >= 0 ? this.usagers[chef.qui] : null;
    const fixe = chef !== null && chef.qui !== -5 && Math.abs(chef.v) < 0.5 && (a ? enPanne(a) || this.coince(chef.qui) || Math.cos(a.cap - o.cap) < 0.8 : true);
    if (!dehors && !fixe) return;
    // Chacun son tour : il garde la place de braquer et attend le sien, sans se coller à l'obstacle.
    if (!dehors && st.tour && (st.tour.sens !== o.sens || o.bloque < 20)) return;
    // Celui qui est chez lui laisse d'abord l'autre se ranger.
    const patience = (dehors ? 3 : this.files(st.route) > 1 ? 5 : 8) * (st.genre === "presse" || st.genre === "sportif" ? 0.8 : st.genre === "flaneur" ? 1.3 : 1) * (1 + 0.5 * Math.min(3, st.essais ?? 0));
    if (st.attente < patience) return;
    this.prochainEssai = this.temps + 0.4;
    const demi = r.largeur / 2 - o.dl, herbe = r.niveau !== 0 || (T.lourd && (st.essais ?? 0) < 2) ? -0.1 : r.agglo ? 1 : (T.lourd ? 1 : 1.8) + Math.min(1.7, 0.4 * (st.essais ?? 0)), places = [normal];
    for (let e = 0.5; e < 8; e += 0.5) for (const d of [normal + e, normal - e]) if (d <= demi + herbe && d >= (this.files(st.route) > 1 ? o.dl - 0.5 : -demi - herbe) && (!r.sensUnique || Math.abs(d) <= demi)) places.push(d);
    let mieux: NonNullable<EtatReseau["plan"]> | null = null, note = 2.5; const D = this.ligne(st.route, o.sens) - st.s, voisins = this.autourDe(i, j, 3), vient = this.faceLibre(i, j) ? 0 : 1;
    for (const recul of [0, 1.2, 2.5, 4.5, 6.5]) for (const d of places) {
      // Par la voie d'en face, seulement si personne n'y roule vers lui ; y rester arrêté ne vaut rien.
      if (vient && d < Math.min(0.4, o.d - 0.1)) continue;
      if (!dehors && Math.abs(d - normal) < 0.3) continue; // tout droit, il irait seulement se coller à l'obstacle
      const prix = 1.5 * recul + 0.9 * Math.abs(d - normal) + (d < 0.4 ? (vient ? 2 : 0) : 0) + (d > demi + 0.05 ? 3 : 0) + (this.files(st.route) > 1 && d < normal - 0.6 ? 3 : 0); if (recul > st.s - o.dL - 1 || 14 - prix <= note) continue;
      const f = this.essayer(o, st, recul, Math.min(14, L - st.s - 1, D - 1), d, voisins); if (!f) continue;
      // Ce qui compte : le chemin gagné, et se retrouver dans sa voie.
      const gain = f.avance - prix + (dehors && Math.abs(f.d - normal) < 0.5 ? 5 : 0); if (f.avance > recul + (!dehors && chef ? (this.files(st.route) > 1 ? chef.ecart + 5.5 : st.tour ? Math.max(1.5, chef.ecart + 2) : 1.5) : 1.5) && gain > note) { note = gain; mieux = { recul, avance: f.avance, d }; }
    }
    // Rien devant : hors de sa voie, il recule pour faire de la place, à condition d'en avoir derrière lui.
    if (!mieux && (dehors || (st.essais ?? 0) > 1)) for (const recul of [6, 4, 2.5, 1.2]) if (recul < st.s - o.dL - 1 && this.essayer(o, st, recul, 0, normal, voisins)) { mieux = { recul, avance: 0, d: normal }; break; }
    const cede = !mieux && this.demanderPlace(i, j);
    st.essais = (st.essais ?? 0) + 1; if (mieux) { st.plan = mieux; o.klaxon = Math.min(o.klaxon, 0); } else st.attente = cede ? patience - 1 : 0.5 * patience; if (cede) st.essais--;
  }
  /** Coincé entre deux pare-chocs : ceux qui le suivent reculent, le dernier de la file d'abord. */
  private demanderPlace(i: number, j: Vehicule, rang = 0): boolean {
    const o = this.usagers[i], st = this.etats[i]; let k = -1, pres = 3.5;
    this.usagers.forEach((a, n) => { const e = this.etats[n], v = st.s - o.dL - e.s - a.dL; if (n !== i && e.route === st.route && !e.engage && a.sens === o.sens && Math.abs(a.d - o.d) < o.dl + a.dl + (o.deport ? 1 : 0) && v > -1 && v < pres) { pres = v; k = n; } });
    if (k < 0 || rang > 7) return false; const a = this.usagers[k], e = this.etats[k]; if (a.vit > 0.15 || a.libre || a.constat || e.plan || e.recul) return false;
    const voisins = this.autourDe(k, j, 3);
    for (const recul of [3, 1.5]) if (recul < e.s - a.dL - 1 && this.essayer(a, e, recul, 0, a.d, voisins)) { e.plan = { recul, avance: 0, d: a.d, pause: 10 }; return true; }
    return this.demanderPlace(k, j, rang + 1);
  }
  /** Tout ce qu'il ne doit pas toucher, à portée de manœuvre ; qui roule compte aussi pour le chemin des `temps` secondes à venir. */
  private autourDe(i: number, j: Vehicule, temps = 0): Corps[] {
    const o = this.usagers[i], l: Corps[] = [], ajoute = (x: number, z: number, cap: number, dl: number, dL: number, y?: number) => { if (Math.hypot(x - o.x, z - o.z) < 26 && !autreEtage(o, { x, z, y })) l.push({ x, z, cap, dl, dL } as Corps); };
    for (const a of this.police ? [j, this.police] : [j]) ajoute(a.x, a.z, a.cap, a.gabarit.demiLargeur, a.gabarit.demiLongueur, a.y);
    for (const a of [...this.joueurs, ...this.barrages]) ajoute(a.x, a.z, a.cap, a.dl, a.dL, a.y);
    for (const a of this.aPied) ajoute(a.x, a.z, 0, 0.35, 0.35);
    this.usagers.forEach((a, k) => { if (k === i) return; const e = (a.vit * temps) / 2; ajoute(a.x + Math.sin(a.cap) * e, a.z - Math.cos(a.cap) * e, a.cap, a.dl, a.dL + e, a.y); }); return l;
  }
  /** Vrai si sa caisse, posée là, ne touche personne ni rien de dur. Ce qu'il frôlait déjà ne compte qu'au contact. */
  private tient(o: Usager, p: { x: number; z: number; cap: number }, voisins: readonly Corps[], marge: number, hors: boolean): boolean {
    const k = { x: p.x, z: p.z, cap: p.cap, dl: o.dl + marge, dL: o.dL + marge * 1.6 } as Corps, R = k.dL + k.dl;
    for (const a of voisins) if (Math.hypot(a.x - k.x, a.z - k.z) < R + a.dL + a.dl && contactBoites(k, a)) return false;
    return !hors || !this.decor || (!this.talus({ ...p, y: o.y }) && !this.decor(p.x, p.z).some((b) => testerObstacle(k, b, o.y)));
  }
  /** Joue la manœuvre sans la faire : chemin gagné en avant et place atteinte, ou rien si l'arrière n'est pas libre. */
  private essayer(o: Usager, st: EtatReseau, recul: number, avance: number, d: number, voisins: readonly Corps[]): { avance: number; d: number } | null {
    const q = { ...o, vit: 1.3 } as Usager, pas = 0.3, bord = this.routes[st.route].r.largeur / 2 - o.dl; let s = st.s;
    const pose = () => { const p = this.surRoute(st.route, o.sens, s, q.d); return { x: p.x, z: p.z, cap: this.surRoute(st.route, o.sens, Math.max(0, s - reculCap(o)), q.d).cap + q.biais }; }, colle = new Set(voisins.filter((a) => !this.tient(o, pose(), [a], 0.15, false)));
    const depart = pose(), libres = voisins.filter((a) => !colle.has(a)), touches = [...colle].filter((a) => !this.tient(o, depart, [a], 0.02, false)), serres = [...colle].filter((a) => !touches.includes(a)), de = (a: Corps, p: { x: number; z: number }) => Math.hypot(a.x - p.x, a.z - p.z);
    // Déjà contre quelqu'un : il peut s'en écarter, pas appuyer.
    const ok = () => { const p = pose(), hors = Math.abs(q.d) > bord; return (this.files(st.route) < 2 || q.d >= Math.min(o.d, o.dl - 0.8) - 0.01) && this.tient(o, p, libres, 0.15, hors) && this.tient(o, p, serres, 0.02, false) && touches.every((a) => de(a, p) > de(a, depart) - 0.02 || this.tient(o, p, [a], 0.02, false)); };
    for (let x = 0; x < recul; x += pas) { s -= pas; reculer(q, d - q.d, pas); if (!ok()) return null; }
    let fait = 0; for (; fait < avance; fait += pas) { s += pas * Math.cos(q.biais); q.d += virerVers(q, d - q.d, 1.5, false, pas / q.vit, true); if (!ok()) break; }
    return { avance: Math.max(0, fait - (fait < avance ? 2 * pas : 0)), d: q.d };
  }
  private manoeuvrer(i: number, dt: number, j: Vehicule) {
    const o = this.usagers[i], st = this.etats[i], p = st.plan!, avant = { s: st.s, d: o.d, biais: o.biais, x: o.x, z: o.z };
    if (p.recul > 0) { const m = Math.min(p.recul, 0.9 * dt); st.s -= m; reculer(o, p.d - o.d, m); p.recul -= m; o.vit = 0; }
    else if (p.pause) { p.pause = p.pause > dt ? p.pause - dt : 0; o.vit = 0; o.clignotant = 0; return; }
    else { o.vit = Math.min(1.3, o.vit + 1.2 * dt); const m = o.vit * dt; st.s += m * Math.cos(o.biais); o.d += virerVers(o, p.d - o.d, 1.5, false, dt, true); o.tour += m / RAYON_ROUE; p.avance -= m; }
    o.freine = false; if (Math.abs(p.d - avant.d) > 0.4) o.clignotant = p.d > avant.d ? 1 : -1;
    // Quelqu'un a bougé entre-temps : il s'arrête là et regardera de nouveau.
    const ici = this.surRoute(st.route, o.sens, st.s, o.d), cap = this.surRoute(st.route, o.sens, Math.max(0, st.s - reculCap(o)), o.d).cap + o.biais, touche = this.autourDe(i, j, 1).some((a) => Math.hypot(a.x - ici.x, a.z - ici.z) < Math.hypot(a.x - avant.x, a.z - avant.z) && !this.tient(o, { ...ici, cap }, [a], 0.02, false));
    if (touche) { st.s = avant.s; o.d = avant.d; o.biais = avant.biais; o.vit = 0; }
    if (!touche && (p.recul > 0 || p.avance > 0)) return;
    st.plan = undefined; st.attente = 0; const normal = this.decalage(st.route, st.voie); o.deport = Math.abs(o.d - normal) > 0.5; if (o.deport) st.evite = o.d; else o.bloque = 0; st.double = 0;
  }

  private changerDeFile(i: number, chef: { ecart: number; v: number; qui: number } | null, v0: number, j: Vehicule) {
    const o = this.usagers[i], st = this.etats[i];
    if (o.klaxon > 0) o.klaxon -= DECISION; else o.klaxon = Math.max(-REPOS_KLAXON, o.klaxon - DECISION);
    if (st.engage || st.geste?.nom === "rabat" || st.geste?.nom === "sursaut") return;
    const D = this.ligne(st.route, o.sens) - st.s, normal = this.decalage(st.route, st.voie);
    /** Longueur de ce qui barre la route : il faut dépasser le tout avant de se rabattre. */
    const long = chef ? 2 * (chef.qui < 0 ? j.gabarit.demiLongueur : this.usagers[chef.qui].dL) : 5;
    const obstacle = !st.rouge && chef && chef.qui !== -5 && Math.abs(chef.v) < 0.6 && chef.ecart < 14 && (chef.qui < 0 || enPanne(this.usagers[chef.qui]) || this.coince(chef.qui));
    // Dans la file d'attente d'un obstacle, on a eu le temps de voir venir : arrivé devant, on ne marque plus d'arrêt.
    const enFile = !obstacle && !st.rouge && o.vit < 2.5 && !o.deport && chef && chef.ecart < 12 && this.barrage(o, j);
    o.bloque = (obstacle && o.vit < 1.5) || enFile ? Math.min(enFile ? 7 : Infinity, o.bloque + DECISION) : Math.max(0, o.bloque - DECISION * 0.5);
    // File derrière un accident : sur une route à plusieurs files, chacun se serre vers son bord en arrivant, et les secours passent au milieu. Sur une petite route, on se range quand on les entend venir.
    const attend = (!obstacle && !o.deport && !st.plan && !st.rouge && o.vit < 11 && chef !== null && chef.v < 2 && chef.ecart < 40 && this.barrage(o, j)) && (this.files(st.route) > 1 || this.sirenes.some((a) => a.vit > 1 && Math.hypot(a.x - o.x, a.z - o.z) < 260));
    st.range = attend ? st.range ?? this.bord(i, 6) : undefined;
    // Un joueur arrêté dans la file, ou à contresens, a droit au klaxon ; pas un véhicule de secours en intervention.
    if (chef?.qui === -1 && !this.sirene && !this.gyro && !st.rouge && o.klaxon <= -REPOS_KLAXON && this.silence <= 0 && (o.bloque > PATIENCE_KLAXON || (chef.v < -4 && chef.ecart < 60))) { o.klaxon = 0.45; this.silence = SILENCE_KLAXON; }

    // Le joueur traîne devant un fonceur : il klaxonne, collé derrière.
    if (chef?.qui === -1 && this.fonceur(i) && !st.rouge && chef.v > 3 && chef.v < v0 * 0.8 && chef.ecart < 6 + o.vit * 0.6 && o.klaxon <= -REPOS_KLAXON && this.silence <= 0) { o.klaxon = 0.4; this.silence = SILENCE_KLAXON; }
    if (o.constat && !o.deport) { if (st.voie > 0 && this.fileOuverte(i, this.decalage(st.route, st.voie - 1), j, true)) st.voie--; return; } // il ne pense qu'à se ranger
    const eblouit = this.ebloui(i, j);
    // Une seule file : il serre à droite et lève un peu le pied pour laisser doubler. Secours tout près : rangé, il s'arrête jusqu'à ce qu'ils soient passés.
    if (eblouit && this.sirenes.length && !this.lignesSecours.length && this.files(st.route) < 2 && !o.deport && !st.engage && D > 8) { const a = this.sireneVers(o); if (a && Math.hypot(a.x - o.x, a.z - o.z) < 60 && (o.vit < 2.5 || o.d - normal > 0.9)) st.acc = Math.min(st.acc, o.vit > 0.1 ? -2.5 : 0); }
    if (eblouit && this.bleus && this.files(st.route) < 2 && !o.deport) { if (o.vit > 1.5) st.geste = { nom: "serre", t: 2.5, d: this.sirenes.length ? 1.8 : 1.3, v: 0.35, frein: 0 }; }
    else if (eblouit && (i * 7919) % 8 < 4 && this.files(st.route) < 2 && !st.geste && !o.deport && o.vit > 6) st.geste = { nom: "serre", t: 5, d: 0.6, v: 0.85, frein: 0 };
    if (this.surEsplanade(o, st)) return; // chacun est dans son couloir
    // Accident devant, dans l'ordre : la trace de celui qui vient de passer, l'autre file si elle avance, puis son propre passage (bande d'arrêt d'urgence, herbe). Le recul vient en dernier (`debloquer`).
    if (!o.deport && !st.rouge && !st.plan && !st.tour && (obstacle || enFile) && this.suivreTrace(i, chef!, j)) { /* il suit */ }
    // Engagé puis arrêté contre quelque chose : il cherche de nouveau, à partir de là.
    else if (o.deport && !st.double && !st.plan && !st.recul && !st.rouge && !st.tour && obstacle && st.attente > 2.5 && this.contourner(i, chef!.ecart, j)) { /* autre passage */ }
    else if (this.files(st.route) > 1 && obstacle && !o.deport && !st.rouge && !st.plan && o.bloque > 1.5 && D > chef!.ecart + 9 && this.toutBarre(i, chef!.ecart, j) && this.contourner(i, chef!.ecart, j)) st.plan = undefined;
    else if (this.files(st.route) > 1 && (!st.autorise || D > 45)) {
      const lent = chef && chef.ecart < 25 + o.vit * 1.6 && chef.v < v0 * (st.genre ? CONDUCTEURS[st.genre].double : 0.88), place = D > 40 + o.vit * 3.5;
      const quitte = st.sortie && this.routes[st.sortie.route].r.bretelle === "sortie", sort = quitte || (st.passage && Math.abs(st.passage.angle) > 0.45);
      // Accident en vue : personne ne part vers une file qui se ferme avant la sienne, et qui s'y trouve la quitte dès qu'il y a la place, sans attendre d'être devant.
      const fermees = this.filesFermees(i, j), ici = fermees?.[st.voie] ?? Infinity, mieux = (f: number) => f >= 0 && f < this.files(st.route) && fermees![f] > ici + 12;
      // Il sort bientôt : file de droite sans tarder ; trop tard, il continue tout droit.
      if (quitte && st.voie > 0 && (!fermees || fermees[st.voie - 1] >= ici) && D < 400 + 300 * st.voie && Math.abs(o.d - normal) < 0.6 && this.fileOuverte(i, this.decalage(st.route, st.voie - 1), j, D < 250)) st.voie--;
      if (quitte && D < 45 && (st.voie > 0 || Math.abs(o.d - normal) > 1)) { const n = this.noeudFin(st.route, o.sens), droit = (this.adjacence.get(n!) ?? []).find((q) => q.route !== st.route && !this.routes[q.route].r.bretelle); if (droit) { st.sortie = droit; st.passage = null; } }
      if (quitte && D < 260 && st.voie === 0) o.clignotant = 1;
      // Un plus rapide arrive derrière : il se range quand il l'a remarqué et qu'il a la place, quitte à suivre un moment la file de droite.
      const vrai = this.erreurs > 0, alerte = this.bleus;
      if (st.voie > 0) st.presse = ((alerte || !vrai) && eblouit) || (vrai ? this.remarque(i, j) || ((st.rear ?? 0) < 0.45 && !st.squatte && this.talonne(i, null)) : this.talonne(i, j));
      else { st.retro = 0; if (Math.abs(o.d - normal) < 0.3) st.presse = false; }
      const avant = st.voie; st.file = (st.file ?? 99) + DECISION;
      // Un changement de file se décide une fois : on le termine, puis on reste un moment dans la file choisie. Seuls un obstacle arrêté et une voiture qui s'insère font exception.
      const pose = Math.abs(o.d - normal) < 0.35, force = o.bloque > 3, entrant = !sort && this.seGlisse(i), gauche = st.voie + 1 < this.files(st.route), adroite = this.decalage(st.route, Math.max(0, st.voie - 1));
      // Se rabattre derrière un plus lent obligerait à redoubler tout de suite.
      const lentADroite = () => { const q = this.chercherDevant(i, adroite, 30 + o.vit * 2.2, j); return q !== null && q.v < v0 * (st.genre ? CONDUCTEURS[st.genre].double : 0.88) + 0.5; };
      st.ferme = fermees && ici < Infinity ? ici : undefined; st.accident = fermees ? Math.min(...fermees) : undefined;
      if (fermees) {
        const vers = ici < Infinity ? [st.voie - 1, st.voie + 1].find(mieux) : st.voie > 0 && fermees.slice(st.voie + 1).every((q) => q < Infinity) && !fermees.slice(0, st.voie).some((q) => q < Infinity) && place && !lent ? st.voie - 1 : undefined;
        if (vers !== undefined && (pose || force) && this.derriereLibre(i, this.decalage(st.route, vers), j) && (this.fileOuverte(i, this.decalage(st.route, vers), j, true) || (o.vit < 4 && this.fermeture(i, this.decalage(st.route, vers), j)))) st.voie = vers;
      }
      else if (st.voie > 0 && !(sort && D < 90) && this.fileBarree(i, adroite, 45)) { /* secours au travail à droite : il reste dans sa file jusqu'à les avoir passés */ }
      else if (st.voie === 0 && o.bloque > 6 && gauche && this.fileBarree(i, normal, 20) && this.fermeture(i, this.decalage(st.route, 1), j)) st.voie = 1;
      else if (st.voie > 0 && entrant && !st.presse) { /* quelqu'un s'insère à droite : il lui laisse la place */ }
      else if (st.voie === 0 && entrant && D > o.vit * 4 && this.fileOuverte(i, this.decalage(st.route, 1), j)) st.voie = 1;
      else if (!pose && !force) { /* geste en cours */ }
      else if (st.voie === 0 && st.file < 7 && !force) { /* il vient de se rabattre */ }
      else if (st.voie > 0 && st.file < (sort || st.presse ? 1.5 : 6)) { /* il vient de déboîter */ }
      else if (gauche && !(st.voie > 0 && TYPES[o.type].lourd) && (lent || (o.bloque > 3 && chef && chef.v < 2)) && ((!sort && D > 220) || (o.bloque > 3 && D > 40)) && this.fileOuverte(i, this.decalage(st.route, st.voie + 1), j, o.bloque > 3)) st.voie++;
      else if (st.voie > 0 && lent && !sort && D > 160 && this.fonceur(i) && this.fileLibre(i, adroite, -7, 26 + o.vit, j)) st.voie--; // il double par la droite
      else if (st.voie > 0 && (place || (st.presse && D > 60)) && (sort || st.presse || (!st.squatte && !lent && !lentADroite())) && this.fileOuverte(i, adroite, j, st.presse)) st.voie--;
      if (st.voie !== avant) st.file = 0;
    } else if (chef && chef.qui >= 0 && !o.deport && !st.engage && !this.velo(i) && this.velo(chef.qui) && chef.ecart < 14 + 2 * o.vit && D > 45 + chef.ecart) {
      // Un cycliste : un mètre en ville, un mètre cinquante ailleurs, et seulement si la place en face est libre assez longtemps.
      const b = this.usagers[chef.qui], { r } = this.routes[st.route], face = Math.min(normal, b.d - b.dl - o.dl - (r.agglo ? 1.05 : 1.55)), vite = Math.max(3, Math.min(v0, 25) - b.vit), t = Math.min(12, (chef.ecart + 2 * o.dL + 14) / vite + 1.5);
      if (this.fileLibre(i, face, 6, chef.ecart + 2 * o.dL + 12, j) && this.voieLibre(i, face, Math.max(60, (v0 + 23) * t), j)) { o.deport = true; st.evite = face; st.double = 11; }
    } else if (chef && this.depasse(i, chef, v0, D, long, j)) {
      o.deport = true; st.evite = -this.decalage(st.route, 0) * 0.8; st.double = 11;
    } else if (this.erreurs > 0 && !o.deport && !st.geste && !st.faute && chef && (chef.qui >= 0 || this.fonceur(i)) && st.genre !== "flaneur" && !TYPES[o.type].lourd && o.vit > 8 && chef.v > 5 && chef.v < v0 * (st.course || this.fonceur(i) ? 0.96 : 0.85) && chef.ecart < 8 + o.vit && D > (this.fonceur(i) ? 190 : 260) && !this.routes[st.route].r.sensUnique
      && this.alea() < (st.course ? 0.08 : (st.hate ?? 1) > 1.1 ? 0.03 : 0.008) + 0.03 * this.folie + (this.fonceur(i) ? 0.12 : 0)) {
      // Il double un plus lent par la voie d'en face. Le réaliste attend qu'elle soit vide ; l'imprudent tente parfois sa chance.
      const face = -this.decalage(st.route, 0) * 0.8;
      if (this.fileLibre(i, face, 8, 60, j) && (this.voieLibre(i, face, Math.max(230, 60 + o.vit * (st.course ? 13 : 9)), j) || (this.fonceur(i) ? this.voieLibre(i, face, 90 + o.vit * 3, j) || this.alea() < 0.12 : this.alea() < 0.3 * this.folie))) { o.deport = true; st.evite = face; st.double = 11; }
    } else if (!o.deport && !st.rouge && !TYPES[o.type].lourd && o.vit > 3 && chef && chef.qui !== -5 && (chef.qui < 0 ? j.vitesse < 0.3 : this.usagers[chef.qui].libre > 2 || this.usagers[chef.qui].constat?.arrete) && Math.abs(chef.v) < 0.3 && chef.ecart > 9 && chef.ecart < 16 + o.vit * 2.2 && D > chef.ecart + 30
      && this.faceLibre(i, j, 2.5) && this.fileLibre(i, -this.decalage(st.route, 0) * 0.8, 6, chef.ecart + long + 21, j)
      // Rien juste derrière l'obstacle : une file arrêtée ne se double pas.
      && this.fileLibre(i, normal, -(chef.ecart + o.dL + long + 2.5), chef.ecart + o.dL * 3 + long + 7.5, j)) {
      // Obstacle vu de loin et personne en face : il ralentit et passe sans s'arrêter.
      o.deport = true; st.evite = -this.decalage(st.route, 0) * 0.8;
    } else if (!o.deport && o.bloque > 2 && D > Math.max(12, (chef?.ecart ?? 0) + 9)) {
      if (obstacle && this.contourner(i, chef!.ecart, j) && st.tour) st.plan = undefined;
    }
    if (o.deport) {
      // On se rabat une fois l'obstacle dépassé.
      if (st.double) st.double = Math.max(0, st.double - DECISION);
      const face = -this.decalage(st.route, 0) * 0.8;
      // Passé par l'accotement d'en face, il retraverse la voie opposée : elle doit être vide elle aussi.
      if (this.fileLibre(i, normal, o.dL + 3, st.double ? 6 : 16, j) && !this.surprendrait(i, normal) && (st.evite > face - 1 || (this.fileLibre(i, face, -8, 14, j) && this.faceLibre(i, j))) && !(st.double && st.double > 9)) { if (!st.double) this.noterTrace(o, st); o.deport = false; o.bloque = 0; st.double = 0; }
      // Quelqu'un en face : il renonce et freine pour se remettre derrière.
      else if (st.double) { if (!this.voieLibre(i, st.evite, 70 + o.vit * 2, j)) st.acc = Math.min(st.acc, -5); }
      else st.acc = Math.min(st.acc, o.vit < 6 ? 1.2 : -1);
    }
    const ecart = this.cibleLaterale(o, st) - o.d;
    if (Math.abs(ecart) > 0.4) o.clignotant = ecart > 0 ? 1 : -1;
  }

  /** Personne ne tient le milieu exact de sa voie : chacun a sa place préférée et s'en écarte lentement. Rien au ras de l'axe ou de la rive, ni à l'approche d'un carrefour. */
  private flottement(o: Usager, st: EtatReseau, d: number) {
    if (this.erreurs <= 0 || st.engage || st.presse) return 0;
    const r = this.routes[st.route].r, place = Math.min(0.2, (r.sensUnique ? r.largeur / 2 : Math.abs(d)) - o.dl - 0.3, r.largeur / 2 - Math.abs(d) - o.dl - 0.25); if (place <= 0.02) return 0;
    const n = (st.rear ?? 0.5) * 40 + o.dL * 7, fin = this.ligne(st.route, o.sens) - st.s, k = Math.min(1, Math.max(0, (Math.min(fin, st.s) - 25) / 40));
    return place * k * (0.5 * Math.sin(n * 2.4) + 0.5 * Math.sin(st.s / (55 + (n % 30)) + n));
  }
  /** Couloirs d'une gare pour un sens de marche, du plus à droite au plus à gauche. */
  private couloirsVers(route: number, sens: 1 | -1) { const { r } = this.routes[route]; return (r.peage?.couloirs ?? []).map((d) => d * sens).filter((d) => r.sensUnique || d > 0).sort((a, b) => b - a); }
  /**
   * Place à tenir sur l'esplanade d'un péage, ou null ailleurs. Chacun choisit une fois son couloir, du côté de sa file : les trajectoires s'ouvrent en éventail
   * puis se referment sans se croiser. `avance` : mètres regardés devant soi.
   */
  private couloirPeage(st: EtatReseau, sens: 1 | -1, avance = 0): number | null {
    const ro = this.routes[st.route], q = ro.r.peage; if (!q || st.engage) { if (!q) st.couloir = undefined; return null; }
    const w = partPlateforme(q, (sens > 0 ? st.s : ro.L - st.s) + ro.r.points[0].s - q.s + avance * sens, sens); if (w <= 0) return null;
    const l = this.couloirsVers(st.route, sens), n = this.files(st.route); if (!l.length) return null;
    if (st.couloir?.gare !== q.gare) {
      // Arrivé tard (carrefour juste avant la barrière) : le couloir le plus proche ; sinon n'importe lequel de son côté.
      const ici = this.decalage(st.route, st.voie), reste = (q.s - ro.r.points[0].s - (sens > 0 ? st.s : ro.L - st.s)) * sens;
      st.couloir = { gare: q.gare, rang: reste < (q.plat + (sens > 0 ? q.avant : (q.gauche ?? q).apres)) * 0.7 ? l.reduce((m, d, k) => (Math.abs(d - ici) < Math.abs(l[m] - ici) ? k : m), 0) : Math.min(l.length - 1, Math.floor(((Math.min(st.voie, n - 1) + Math.min(0.999, this.alea())) / n) * l.length)) };
    }
    const d = this.decalage(st.route, st.voie); return d + (l[Math.min(st.couloir.rang, l.length - 1)] - d) * w;
  }
  private surEsplanade(o: Usager, st: EtatReseau) { const ro = this.routes[st.route], q = ro.r.peage; return q !== undefined && partPlateforme(q, (o.sens > 0 ? st.s : ro.L - st.s) + ro.r.points[0].s - q.s, o.sens as 1 | -1) > 0.02; }
  /** Place d'un conducteur invité (conduite autonome) : sa file, ou un couloir du milieu au péage. */
  placeVoulue(route: number, sens: 1 | -1, s: number): number { const l = this.couloirsVers(route, sens), q = this.routes[route].r.peage; return this.couloirPeage({ route, s, voie: 0, engage: false, couloir: q && { gare: q.gare, rang: Math.floor(l.length / (2 * this.files(route))) } } as EtatReseau, sens) ?? this.decalage(route, 0); }
  private cibleLaterale(o: Usager, st: EtatReseau) {
    if (st.faute === "ecart" && !o.deport) return this.decalage(st.route, st.voie) - 2.1; // il mord sur la voie d'en face
    if (o.deport) return this.files(st.route) > 1 ? Math.max(st.evite, o.dl - 0.5) : st.evite; // sur une grande route, jamais au-delà du milieu
    if (o.constat?.stop?.route === st.route) return o.constat.stop.d;
    const d = this.decalage(st.route, st.voie), peage = this.couloirPeage(st, o.sens as 1 | -1, o.vit * 1.1); if (peage !== null) return peage;
    if (TYPES[o.type].velo) return Math.max(d, this.routes[st.route].r.largeur / 2 - 0.75);
    if (st.range) return st.voie > 0 ? d - 0.5 : Math.max(d, st.range);
    if (!st.geste?.d) return d + this.flottement(o, st, d);
    // Pour éviter un face-à-face, il mord volontiers sur le bas-côté.
    if (st.geste.nom === "evite") return borne(d + st.geste.d, -this.routes[st.route].r.largeur / 2, this.routes[st.route].r.largeur / 2 - o.dl + 0.9);
    return st.geste.d > 0 ? Math.max(d, Math.min(d + st.geste.d, this.routes[st.route].r.largeur / 2 - o.dl + (this.sirenes.length ? 0.8 : this.bleus ? 0.35 : -0.15))) : d + st.geste.d;
  }

  /** Sortie du carrefour : on prend la route choisie. */
  private sortirDuNoeud(o: Usager, st: EtatReseau) {
    const so = st.sortie!, reste = st.s - st.passage!.longueur, noeud = this.noeudFin(st.route, o.sens)!;
    st.voie = st.passage!.voie ?? (this.files(st.route) < 2 ? 0 : Math.min(st.voie, this.files(so.route) - 1));
    st.route = so.route; o.sens = so.sens; st.engage = false; st.quitte = noeud; st.guet = 0; const flanc = st.flanc?.d ?? 0; st.flanc = undefined;
    st.s = this.routes[so.route].retrait[so.sens > 0 ? 0 : 1] + reste;
    o.d = (st.passage!.d ?? this.decalage(st.route, st.voie)) + flanc;
    if (st.passage!.d !== undefined) for (let k = 0; k < this.files(st.route); k++) if (Math.abs(this.decalage(st.route, k) - o.d) < Math.abs(this.decalage(st.route, st.voie) - o.d) - 0.05) st.voie = k;
    // La caisse n'a pas fini de tourner quand l'avant sort du carrefour : l'écart de cap se résorbe en roulant.
    o.biais = 0; const cap = o.cap; o.biais = borne(tourner(cap - this.surRoute(st.route, o.sens, Math.max(0, st.s - reculCap(o)), o.d).cap), -0.5, 0.5);
    this.choisirSortie(o, st);
  }
  private avancer(i: number, dt: number, j: Vehicule) {
    const o = this.usagers[i], st = this.etats[i];
    if (st.plan) { this.manoeuvrer(i, dt, j); return; }
    if (st.recul) {
      st.s -= Math.min(st.recul, 0.9 * dt); st.recul = st.engage ? 0 : Math.max(0, st.recul - reculer(o, this.cibleLaterale(o, st) - o.d, Math.min(st.recul, 0.9 * dt))); o.vit = 0; return;
    }
    o.vit = Math.max(0, o.vit + st.acc * dt);
    o.tour += (o.vit / RAYON_ROUE) * dt;
    if (st.ripe) { const v = st.ripe; o.d += v * dt; st.ripe = Math.sign(v) * Math.max(0, Math.abs(v) - 0.62 * G * dt); } // la gomme ripe, puis tient
    st.s += o.vit * dt * (st.engage ? 1 : Math.cos(o.biais)); // de biais, il avance moins le long de la route
    if (st.engage && st.passage) {
      if (st.engage && st.flanc) { const f = st.flanc, pas = borne(f.vise - f.d, -0.45 * o.vit * dt, 0.45 * o.vit * dt); f.d += pas; const vise = pas ? Math.atan2(pas, Math.max(0.01, o.vit * dt)) : 0; o.biais += (vise - o.biais) * Math.min(1, 4 * dt); }
      else o.biais *= Math.exp(-3 * dt);
      if (st.s < st.passage.longueur) return;
      this.sortirDuNoeud(o, st);
      return;
    }
    if (st.quitte >= 0 && st.s > this.routes[st.route].retrait[o.sens > 0 ? 0 : 1] + o.dL + 2) { this.reserves.get(st.quitte)?.delete(i); st.quitte = -1; }
    // Changement de file ou contournement : jamais en crabe, le nez suit le mouvement.
    const ecart = this.cibleLaterale(o, st) - o.d, vif = st.geste?.nom === "sursaut" || st.geste?.nom === "evite" || st.geste?.nom === "derive";
    // Quatre à cinq secondes pour changer de file, comme sur une vraie route ; l'arrivée dans la file se fait en douceur.
    const vLat = Math.min(vif ? 1.8 : o.deport || st.presse || (o.d < 0.4 && ecart > 0.6 && o.vit < 12) ? 1.5 : 0.9, 0.25 + Math.abs(ecart) * 0.9);
    const eventail = this.surEsplanade(o, st); // vers son couloir de péage, franchement mais sans coup de volant
    o.d += virerVers(o, ecart, eventail ? Math.max(vLat, o.vit * 0.34) : vLat, vif, dt, o.deport && !st.double && o.vit < 2, eventail ? 3.5 : undefined);
    if (st.faute === "vite") {
      // Entré trop vite : l'arrière décroche, la voiture part tout droit hors du virage.
      const ro = this.routes[st.route], [k] = this.indice(ro, o.sens, st.s), courbe = ro.r.points[k].courbure * o.sens;
      if (Math.abs(courbe) * o.vit ** 2 > 4.4 && this.alea() < dt * 0.6) { o.w = Math.sign(courbe) * 1.3; st.faute = null; this.liberer(o); return; }
    }
    const fin = this.ligne(st.route, o.sens);
    if (st.s < fin) return;
    const noeud = this.noeudFin(st.route, o.sens);
    if (st.autorise && st.passage && noeud !== undefined && (o.vit > 3 || this.demanderPassage(i, noeud, st.passage, j, true))) {
      st.engage = true; st.s -= fin;
      // En plein changement de file, ou au bord de la sienne : il traverse le nœud à la place qu'il tient.
      const ecartFile = o.d - this.decalage(st.route, st.passage.de ?? st.voie); if (st.passage.d !== undefined && !st.flanc && Math.abs(ecartFile) > 0.02) st.flanc = { vise: ecartFile, d: ecartFile, fin: Infinity, file: true };
      // Nœud plus court qu'un pas : il en est déjà sorti, sans marquer de temps d'arrêt.
      if (st.passage.d !== undefined && st.s >= st.passage.longueur) this.sortirDuNoeud(o, st);
    }
    else if (!st.sortie) this.repositionner(i, j.x, j.z);
    else { st.s = fin; o.vit = 0; if (st.autorise) { st.autorise = false; if (noeud !== undefined) this.reserves.get(noeud)?.delete(i); } }
  }

  // --- Conducteur invité : la conduite autonome du joueur suit les mêmes tracés et les mêmes règles que les autres (`conduiteAuto.ts`).

  /** Rang d'une route ouverte à la circulation, -1 sinon. */
  indexRoute(id: string) { return this.routes.findIndex((q) => q.r.id === id); }
  troncon(route: number) { return this.routes[route].r; }
  get nbRoutes() { return this.routes.length; }
  /** Milieu de la file de droite, m à droite de l'axe. */
  voieDroite(route: number) { return this.decalage(route, 0); }
  /** Abscisses, dans le sens de marche : sortie du carrefour de départ, ligne d'arrêt du carrefour d'arrivée, longueur. */
  bornesDe(route: number, sens: 1 | -1) { return { debut: this.routes[route].retrait[sens > 0 ? 0 : 1], ligne: this.ligne(route, sens), L: this.routes[route].L }; }
  placeEn(route: number, sens: 1 | -1, s: number, d: number) { return this.surRoute(route, sens, s, d); }
  noeudAuBout(route: number, sens: 1 | -1) { const n = this.noeudFin(route, sens); return n === undefined ? undefined : this.noeuds.get(n); }
  /** Routes qu'on peut prendre au bout de celle-ci sans demi-tour, avec leur écart de cap (positif à droite). */
  suitesDe(route: number, sens: 1 | -1) {
    const n = this.noeudFin(route, sens); if (n === undefined) return [];
    const cap = this.surRoute(route, sens, this.ligne(route, sens), 0).cap;
    return (this.adjacence.get(n) ?? []).filter((s) => s.route !== route)
      .map((s) => ({ route: s.route, sens: s.sens, angle: tourner(this.surRoute(s.route, s.sens, this.routes[s.route].retrait[s.sens > 0 ? 0 : 1], 0).cap - cap) }))
      .filter((s) => Math.abs(s.angle) < 2.4);
  }
  /** Trajectoire à travers le carrefour, file de droite à file de droite. */
  trajet(route: number, sens: 1 | -1, suite: { route: number; sens: 1 | -1 }) { return this.passageVers(route, sens, 0, this.noeudFin(route, sens)!, suite); }
  /** Feu vu depuis une route, par son identifiant. */
  feuDe(route: string, noeud: number): EtatFeu | null { const n = this.noeuds.get(noeud), g = n?.feux?.groupes[route]; return n?.feux && g !== undefined ? etatFeu(n.feux, g, this.temps) : null; }
  feuPour(route: number, noeud: number): EtatFeu | null {
    const f = this.noeuds.get(noeud)?.feux, g = f?.groupes[this.routes[route].r.id];
    return f && g !== undefined ? etatFeu(f, g, this.temps) : null;
  }
  /** Gros gibier en train de traverser. */
  betes: readonly { x: number; z: number; cap: number; vit: number }[] = [];
  /** Prend place un instant parmi les usagers, pour poser la question comme eux, puis s'en retire sans rien réserver. */
  private inviter<T>(inv: Invite, question: (i: number, j: Vehicule) => T): T {
    const i = this.usagers.length;
    this.usagers.push({ x: inv.x, z: inv.z, y: inv.y, cap: inv.cap, vit: inv.vit, sens: inv.sens, dL: inv.dL, dl: inv.dl, libre: 0 } as Usager);
    this.etats.push({ route: inv.route, voie: 0, attente: inv.attente, sortie: inv.suite, passage: inv.passage, engage: false, sommeil: 0, quitte: -1 } as unknown as EtatReseau);
    // Le joueur, c'est lui : personne ne doit l'attendre ici.
    const absent = { x: LIMBES, z: -LIMBES, cap: 0, u: 0, v: 0, vitesse: 0, y: 0, gabarit: { demiLargeur: 1, demiLongueur: 2 } } as unknown as Vehicule;
    const e = this.engagement; this.engagement = null;
    try { return question(i, absent); } finally { this.usagers.pop(); this.etats.pop(); this.engagement = e; }
  }
  /** Carrefour où l'invité s'engage, et où il en est de sa trajectoire : les autres ne la coupent pas. */
  private engagement: { noeud: number; passage: Passage; s: number } | null = null;
  reserver(e: { noeud: number; passage: Passage; s: number } | null) { this.engagement = e; }
  /** Le carrefour est-il à lui ? Feux, priorité à droite, giratoire et sortie dégagée, comme pour les autres. `engages` : après une longue attente. */
  accorder(inv: Invite, noeud: number, engages: boolean, feu: boolean): boolean {
    return this.inviter(inv, (i, j) => { const ok = this.demanderPassage(i, noeud, inv.passage!, j, engages, feu); this.reserves.get(noeud)?.delete(i); return ok; });
  }
  /** Créneau dans la file de droite pour une entrée d'autoroute. */
  creneauPour(inv: Invite, noeud: number, D: number) { return this.inviter(inv, (i, j) => this.creneau(i, noeud, D, j)); }

  pas(dt: number, j: Vehicule, onChocUsagers?: CallbackChocUsagers) {
    this.appelT = this.appel ? MEMOIRE_APPEL : Math.max(0, this.appelT - dt);
    this.suivreAlternats();
    this.silence -= dt;
    this.capJ = j.cap; this.temps += dt;
    if (this.miroir) return;
    for (let i = 0; i < this.usagers.length; i++) {
      const o = this.usagers[i], st = this.etats[i];
      if (st.sommeil > 0) { if ((st.sommeil -= dt) <= 0) this.repositionner(i, j.x, j.z); continue; }
      const loin = this.loinDesJoueurs(o.x, o.z, j.x, j.z);
      if (o.porte) continue;
      if (o.libre > 0) {
        volerUsager(o, dt);
        o.libre += dt; o.freine = true; o.clignotant = 0; o.klaxon = Math.max(0, o.klaxon - dt);
        const v = Math.hypot(o.vx, o.vz), f = Math.min(v, 0.62 * G * dt);
        if (v > 1e-6) { o.vx -= (o.vx / v) * f; o.vz -= (o.vz / v) * f; }
        o.w -= borne(o.w, -4 * dt, 4 * dt); o.x += o.vx * dt; o.z += o.vz * dt; o.cap += o.w * dt;
        if (o.suivi || this.reprendreVolant(i, v)) continue;
        this.rangerEpave(i, dt, j);
        o.epave = (o.epave ?? dureeEpave(this.alea())) - dt;
        if (epaveEnlevee(o, loin, this.enVue(o.x, o.z, j.x, j.z), this.usagers)) this.repositionner(i, j.x, j.z);
        continue;
      }
      if (loin > PORTEE_VIE || (loin > 330 && this.deTrop(i) && !this.enVue(o.x, o.z, j.x, j.z))) { this.repositionner(i, j.x, j.z); continue; }
      // Coincé depuis longtemps hors de la vue du joueur : on libère la place.
      if (st.attente > 30 && !this.enVue(o.x, o.z, j.x, j.z)) { this.repositionner(i, j.x, j.z); continue; }
      if ((st.tic -= dt) <= 0) { st.tic = Math.max(0, st.tic + DECISION); this.decider(i, j); if (st.sommeil > 0) continue; }
      this.avancer(i, dt, j);
      if (!(st.sommeil > 0)) this.situer(o, st); // parti au bout de la route : il attend hors du monde, pas arrêté au milieu de la voie
    }
    for (let i = 0; i < this.usagers.length; i++) if (this.usagers[i].constat) this.vivreConstat(i, dt, j);
    this.aPied = this.usagers.flatMap((o) => (o.dehors ? [o.dehors] : []));
    if (this.erreurs > 0 && (this.prochainDuel -= dt * (0.5 + 0.5 * this.erreurs + 1.5 * this.folie)) <= 0) this.prochainDuel = this.lancerCourse(j) ? 70 + this.alea() * 80 : 4;
    if (this.erreurs > 0 && (this.prochaine -= dt * this.erreurs * (1 + 1.1 * this.folie)) <= 0) this.prochaine = this.commettreFaute(j) ? 30 + this.alea() * 50 : 2;
    this.usagers.forEach((o, i) => {
      const st = this.etats[i]; if (o.libre || st.sommeil > 0) return;
      const ro = this.routes[st.route], yEn = (r: Route, sens: number, s: number) => { const [k, t] = this.indice(r, sens, s), a = r.r.points[k], b = r.r.points[k + 1]; return a.y + (b.y - a.y) * t; };
      if (!st.engage || !st.passage) { o.pont = ro.r.niveau !== 0; o.y = yEn(ro, o.sens, st.s); return; }
      // Dans un carrefour : de l'altitude de sa ligne à celle de la route où il ressort
      const y0 = yEn(ro, o.sens, this.ligne(st.route, o.sens)), so = st.sortie, y1 = so ? yEn(this.routes[so.route], so.sens, this.routes[so.route].retrait[so.sens > 0 ? 0 : 1]) : y0;
      o.pont = ro.r.niveau !== 0 && (!so || this.routes[so.route].r.niveau !== 0); o.y = y0 + (y1 - y0) * borne(st.s / Math.max(1, st.passage.longueur), 0, 1);
    });
    // Deux conducteurs coincés nez à nez finissent par se faufiler, sans tôle froissée.
    rattraper(this.usagers, dt); heurterUsagers(this.usagers, (o) => this.liberer(o), onChocUsagers, (a, b) => {
      const p = this.etats[a], q = this.etats[b];
      return (p.ignoreT > 0 && p.ignore === b) || (q.ignoreT > 0 && q.ignore === a);
    }, undefined, undefined, (o, vn, c, autre) => Math.abs(Math.sin(o.cap - autre.cap)) < 0.5 && this.toucher(o, vn, c, autre)); // en travers l'un de l'autre, ils restent là où le choc les a mis
  }
}
