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
  /** 1 = pneus réels. */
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
/** Adhérence affichée à 100 % dans le jeu, rapportée à celle des pneus mesurés sur route : voulue par l'utilisateur depuis la 0.1.77. En virage, au freinage et à l'accélération. Les fiches des pneus restent aux chiffres réels. */
export const GRIP = 1.6;
export const NIVEAUX: Record<string, { nom: string; aides: Aides }> = {
  arcade: { nom: "Arcade", aides: { origine: false, equilibre: true, abs: true, antipatinage: true, cabrage: true, stabilite: true, boiteAuto: true, modeBoite: "route", embrayageAuto: true, rattrapage: 1.5, adherence: 1.34 * GRIP, vivacite: 1.25, chocs: 14 } },
  route: { nom: "Accessible", aides: { origine: false, equilibre: true, abs: true, antipatinage: true, cabrage: true, stabilite: true, boiteAuto: true, modeBoite: "route", embrayageAuto: true, rattrapage: 1, adherence: 1.13 * GRIP, vivacite: 1, chocs: 7 } },
  sport: { nom: "Réaliste", aides: { origine: true, equilibre: true, abs: true, antipatinage: true, cabrage: true, stabilite: true, boiteAuto: true, modeBoite: "route", embrayageAuto: true, rattrapage: 0.4, adherence: 1.04 * GRIP, vivacite: 1, chocs: 4.5 } },
  simulation: { nom: "Simulation pure", aides: { origine: false, equilibre: false, abs: false, antipatinage: false, cabrage: false, stabilite: false, boiteAuto: false, modeBoite: "sport", embrayageAuto: false, rattrapage: 0, adherence: GRIP, vivacite: 1, chocs: 3.5 } },
};

/** Aides qui dépendent d'un équipement, et le modèle qui les porte. Une moto n'a jamais d'antidérapage : sa case ne la concerne pas. */
export const AIDES_EQUIPEMENT: Partial<Record<keyof Aides, (v: Vehicule) => boolean>> = {
  abs: (v) => v.electronique.abs, antipatinage: (v) => v.electronique.tc, cabrage: (v) => v.genre === "voiture" || v.electronique.cabrage, stabilite: (v) => v.genre === "moto" || v.electronique.esp,
};

/** Avant la 0.1.54 l'anti-wheeling suivait l'antipatinage. À appeler avant les deux suivantes. */
export function separerCabrage(aides: Aides, lus: Partial<Aides>) { if (typeof lus.cabrage !== "boolean") aides.cabrage = aides.antipatinage; }

/** Réglages d'avant ce surcroît d'adhérence (et d'avant la 0.1.20) : qui jouait avec un niveau tel quel le garde, nouvelle adhérence comprise ; un réglage personnel suit : 150 % d'avant s'affiche 100 %. À appeler avant `adopterOrigine`. */
export function suivreAdherence(aides: Aides) {
  for (const [n, avant] of [["arcade", [1.3, 1.34]], ["route", [1.08, 1.13]], ["sport", [1, 1.04]], ["simulation", [1]]] as const) {
    const p = NIVEAUX[n].aides, libre = (k: keyof Aides) => k === "adherence" || k === "modeBoite" || k === "origine" || k === "boiteAuto" || (n === "sport" && k === "stabilite"); // réaliste : antidérapage depuis la 0.1.21, boîte automatique depuis la 0.1.58
    if ((avant as readonly number[]).includes(aides.adherence) && (Object.keys(p) as (keyof Aides)[]).every((k) => libre(k) || aides[k] === p[k])) { aides.adherence = p.adherence; return; }
  }
  aides.adherence = GRIP * Math.max(0.8, aides.adherence / 1.5);
}

/** Part de l'appel au tonneau que la gomme seule peut atteindre. Mesuré sur tout le parc : rien ne se couche jusqu'à 1,08, les plus hautes à 1,16 (`banc-tonneau.mts`). */
const MARGE_TONNEAU = 1.06;
/**
 * Adhérence réglée, bornée par la stabilité de la caisse : une voiture glisse avant de se coucher sur sa seule gomme, comme les vraies (voie rapportée à deux fois
 * la hauteur du centre de gravité). Bordure, talus ou choc la renversent toujours.
 */
export function adherenceBornee(f: { voie: number; cgHauteur: number; pneuAvant: { mu: number }; pneuArriere: { mu: number } }, A: number): number {
  return A <= 1.2 ? A : Math.max(A / GRIP, Math.min(A, (MARGE_TONNEAU * f.voie) / (2 * f.cgHauteur * Math.max(f.pneuAvant.mu, f.pneuArriere.mu))));
}

/** Pneus aux chiffres mesurés sur route, sans le surcroît du jeu : repère des bancs et des essais comparés au réel. */
export const AIDES_MESURE: Aides = { ...NIVEAUX.route.aides, adherence: 1.13 };

/** À fondre dans un niveau pour un essai comparé au réel : même conduite, gomme mesurée. */
export const GOMME_MESURE = { adherence: 1.04 } as const;

/** Réglages enregistrés avant l'équipement d'origine : qui jouait en Réaliste, avec la boîte de son choix, suit le niveau ; un réglage personnel reste tel quel. */
export function adopterOrigine(aides: Aides, lus: Partial<Aides>) {
  const n = NIVEAUX.sport.aides; if (lus.origine !== undefined) return;
  if ((Object.keys(n) as (keyof Aides)[]).every((k) => ["origine", "stabilite", "boiteAuto", "modeBoite"].includes(k) || aides[k] === n[k]) && !aides.stabilite) { aides.origine = true; aides.stabilite = true; }
}
