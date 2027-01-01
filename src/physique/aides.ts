// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import type { ModeBoite } from "./boite.ts";
import type { Vehicule } from "./vehicule.ts";

/**
 * Aides à la conduite. Les lois physiques ne changent jamais : on règle seulement ce que le pilote
 * et l'électronique font à votre place, et la générosité des pneus et des chocs.
 */
export interface Aides {
  /** N'accorder que l'électronique réellement montée sur le modèle (`equipements.ts`). Les cases qui suivent ne servent alors qu'à la couper. */
  origine: boolean;
  equilibre: boolean;      // moto : le pilote tient l'angle demandé
  abs: boolean;
  antipatinage: boolean;
  cabrage: boolean;        // moto : anti-wheeling
  stabilite: boolean;      // voiture : antidérapage
  boiteAuto: boolean;
  /** Caractère de la boîte automatique et réponse de l'accélérateur. */
  modeBoite: ModeBoite;
  embrayageAuto: boolean;
  /** 0 à 1,5 : force avec laquelle le pilote rattrape une glissade. Ajoute une force à la moto. */
  rattrapage: number;
  /** `GRIP` = pneus réels, affichés 100 %. */
  adherence: number;
  /** Rapidité de mise sur l'angle ou de braquage, 1 = normale. */
  vivacite: number;
  /** Vitesse de choc (m/s) encaissée sans tomber. */
  chocs: number;
  /** Crans choisis, par modèle (« voiture/gt3rs ») ; absent : réglage d'usine. Hors des niveaux de difficulté. */
  crans?: Record<string, { antipatinage?: number; stabilite?: number; cabrage?: number }>;
}

/** Niveau d'une première partie ; une partie commencée garde le sien. */
export const NIVEAU_DEPART = "sport";
/**
 * Adhérence affichée à 100 % : la gomme réelle. Facteur commun à tout le parc qui retrouve les relevés de presse, calé sur 186 voitures (`calage-gomme.mts`) :
 * médiane 1,082 sur l'arrêt de 100 à 0, 1,078 sur l'appui latéral. Les niveaux plus faciles en donnent davantage, le curseur monte à 200 %.
 */
export const GRIP = 1.08;
/** Gomme des pilotes virtuels, de la police et des temps de référence : celle du niveau Réaliste, le plus joué. */
export const GRIP_PILOTES = 1.2 * GRIP;
export const NIVEAUX: Record<string, { nom: string; aides: Aides }> = {
  arcade: { nom: "Arcade", aides: { origine: false, equilibre: true, abs: true, antipatinage: true, cabrage: true, stabilite: true, boiteAuto: true, modeBoite: "route", embrayageAuto: true, rattrapage: 1.5, adherence: 1.7 * GRIP, vivacite: 1.25, chocs: 14 } },
  route: { nom: "Accessible", aides: { origine: false, equilibre: true, abs: true, antipatinage: true, cabrage: true, stabilite: true, boiteAuto: true, modeBoite: "route", embrayageAuto: true, rattrapage: 1, adherence: 1.5 * GRIP, vivacite: 1, chocs: 7 } },
  sport: { nom: "Réaliste", aides: { origine: true, equilibre: true, abs: true, antipatinage: true, cabrage: true, stabilite: true, boiteAuto: true, modeBoite: "route", embrayageAuto: true, rattrapage: 0.4, adherence: GRIP_PILOTES, vivacite: 1, chocs: 4.5 } },
  simulation: { nom: "Simulation pure", aides: { origine: false, equilibre: false, abs: false, antipatinage: false, cabrage: false, stabilite: false, boiteAuto: false, modeBoite: "sport", embrayageAuto: false, rattrapage: 0, adherence: GRIP_PILOTES, vivacite: 1, chocs: 3.5 } },
};

/** Aides qui dépendent d'un équipement, et le modèle qui les porte. Une moto n'a jamais d'antidérapage : sa case ne la concerne pas. */
export const AIDES_EQUIPEMENT: Partial<Record<keyof Aides, (v: Vehicule) => boolean>> = {
  abs: (v) => v.electronique.abs, antipatinage: (v) => v.electronique.tc, cabrage: (v) => v.genre === "voiture" || v.electronique.cabrage, stabilite: (v) => v.genre === "moto" || v.electronique.esp,
};

/** Avant la 0.1.54 l'anti-wheeling suivait l'antipatinage. À appeler avant les deux suivantes. */
export function separerCabrage(aides: Aides, lus: Partial<Aides>) { if (typeof lus.cabrage !== "boolean") aides.cabrage = aides.antipatinage; }

/** Repère de l'échelle d'adhérence dans les réglages enregistrés : 2 pour la 0.1.78 (100 % = 1,6), 4 pour la 0.1.79, 5 depuis que la Simulation pure est à 120 %. Sans repère : avant la 0.1.78 (100 % = 1). */
export const VERSION_GRIP = 5;
/** Pourcentages d'avant et d'aujourd'hui : chaque niveau garde son nom, un réglage personnel se place entre les deux plus proches. */
const ECHELLE = [[0, 0], [1, 1], [1.04, 1.2], [1.13, 1.5], [1.34, 1.7], [1.5, 2]] as const;
/** Reprise d'un réglage enregistré avant la 0.1.79. À appeler avant `adopterOrigine`. */
export function suivreAdherence(aides: Aides, repere?: number) {
  if (repere !== 4) depuisAncienne(aides, repere);
  // Simulation pure laissée telle quelle : elle suit son nouveau réglage d'usine. Tout autre choix reste.
  const n = NIVEAUX.simulation.aides; if (Math.abs(aides.adherence - GRIP) < 1e-6 && (Object.keys(n) as (keyof Aides)[]).every((k) => k === "adherence" || k === "boiteAuto" || k === "modeBoite" || aides[k] === n[k])) aides.adherence = n.adherence;
}
function depuisAncienne(aides: Aides, repere?: number) {
  // Avant la 0.1.20, Réaliste était à 100 % ; seule la simulation laisse l'équilibre au joueur.
  const p = repere === undefined && aides.adherence === 1 && aides.equilibre ? 1.04 : aides.adherence / (repere === 2 ? 1.6 : 1), i = Math.max(1, ECHELLE.findIndex(([x]) => p <= x + 1e-6)), [a, A] = ECHELLE[i - 1], [b, B] = ECHELLE[i];
  aides.adherence = p >= 1.5 ? 2 * GRIP : GRIP * Math.max(0.8, Math.round((A + ((p - a) / (b - a)) * (B - A)) * 100) / 100);
}

/** Part de l'appel au tonneau que la gomme seule peut atteindre. Mesuré sur tout le parc : rien ne se couche jusqu'à 1,08, les plus hautes à 1,16 (`banc-tonneau.mts`). */
const MARGE_TONNEAU = 1.06;
/**
 * Adhérence réglée, bornée par la stabilité de la caisse : une voiture glisse avant de se coucher sur sa seule gomme, comme les vraies (voie rapportée à deux fois
 * la hauteur du centre de gravité). Bordure, talus ou choc la renversent toujours.
 */
export function adherenceBornee(f: { voie: number; cgHauteur: number; pneuAvant: { mu: number }; pneuArriere: { mu: number } }, A: number): number {
  return A <= GRIP ? A : Math.max(GRIP, Math.min(A, (MARGE_TONNEAU * f.voie) / (2 * f.cgHauteur * Math.max(f.pneuAvant.mu, f.pneuArriere.mu))));
}

/** Pneus aux chiffres mesurés sur route, sans la marge des niveaux faciles : repère des bancs et des essais comparés au réel. */
export const AIDES_MESURE: Aides = { ...NIVEAUX.route.aides, adherence: GRIP };

/** À fondre dans un niveau pour un essai comparé au réel : même conduite, gomme mesurée. */
export const GOMME_MESURE = { adherence: GRIP } as const;

/** Réglages enregistrés avant l'équipement d'origine : qui jouait en Réaliste, avec la boîte de son choix, suit le niveau ; un réglage personnel reste tel quel. */
export function adopterOrigine(aides: Aides, lus: Partial<Aides>) {
  const n = NIVEAUX.sport.aides; if (lus.origine !== undefined) return;
  if ((Object.keys(n) as (keyof Aides)[]).every((k) => ["origine", "stabilite", "boiteAuto", "modeBoite"].includes(k) || aides[k] === n[k]) && !aides.stabilite) { aides.origine = true; aides.stabilite = true; }
}
