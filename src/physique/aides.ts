import type { ModeBoite } from "./boite.ts";

/**
 * Aides à la conduite. Les lois physiques ne changent jamais : on règle seulement ce que le pilote
 * et l'électronique font à votre place, et la générosité des pneus et des chocs.
 */
export interface Aides {
  equilibre: boolean;      // moto : le pilote tient l'angle demandé
  abs: boolean;
  antipatinage: boolean;   // et anticabrage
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
}

export const NIVEAUX: Record<string, { nom: string; aides: Aides }> = {
  arcade: { nom: "Arcade", aides: { equilibre: true, abs: true, antipatinage: true, stabilite: true, boiteAuto: true, modeBoite: "route", embrayageAuto: true, rattrapage: 1.5, adherence: 1.34, vivacite: 1.25, chocs: 14 } },
  route: { nom: "Accessible", aides: { equilibre: true, abs: true, antipatinage: true, stabilite: true, boiteAuto: true, modeBoite: "route", embrayageAuto: true, rattrapage: 1, adherence: 1.13, vivacite: 1, chocs: 7 } },
  sport: { nom: "Réaliste", aides: { equilibre: true, abs: true, antipatinage: true, stabilite: false, boiteAuto: false, modeBoite: "sport", embrayageAuto: true, rattrapage: 0.4, adherence: 1.04, vivacite: 1, chocs: 4.5 } },
  simulation: { nom: "Simulation pure", aides: { equilibre: false, abs: false, antipatinage: false, stabilite: false, boiteAuto: false, modeBoite: "sport", embrayageAuto: false, rattrapage: 0, adherence: 1, vivacite: 1, chocs: 3.5 } },
};
