// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Permis à points, barème des excès de vitesse et boîtier d'alerte du mode carrière. Logique pure.
 * Barème français de 2026 (service-public.gouv.fr, fiche F19460). Les délais suivent le temps passé à rouler : une journée de jeu (30 min) vaut six mois.
 */
import { JOURNEE } from "./assurance.ts";

export interface Permis {
  points: number;
  /** 12, ou 6 tant qu'un permis retrouvé après invalidation est probatoire. */
  max: number;
  /** Points perdus un par un, rendus au bout de six mois sans infraction. */
  petits: number;
  /** Conduite sans perte de points, s ; temps avant de pouvoir refaire un stage, s. */
  sage: number; stage: number;
  /** Temps restant pendant lequel un nouveau grand excès compte comme récidive, s. */
  recidive: number;
  /** Secondes d'auto-école encore à faire : permis invalidé. */
  ecole: number;
  boitier: boolean; abonne: boolean;
  /** Boîtier déjà proposé au premier contrôle croisé, et à la première contravention : une seule fois chacun. */
  proposeVue?: boolean; proposePv?: boolean;
}
export const POINTS = 12, PROBATOIRE = 6, ECOLE = 60;
/** Permis repassé : tests psychotechniques (100 € environ), visite médicale (36 €), examen et leçons à l'auto-école. */
export const PRIX_ECOLE = 490;
export const STAGE = { prix: 220, points: 4, delai: 2 * JOURNEE } as const;
/** Boîtier payé une fois, abonnement prélevé avec l'assurance. */
export const BOITIER = { prix: 90, abonnement: 12 } as const;
export const prixBoitier = (p: Permis) => (p.boitier ? 0 : BOITIER.prix) + BOITIER.abonnement;
/** Vrai une seule fois par occasion, si le boîtier manque et que le compte le permet ; sinon, l'offre attend. */
export function proposerBoitier(p: Permis, occasion: "proposeVue" | "proposePv", credits: number): boolean {
  if (p.abonne || p[occasion] || credits < prixBoitier(p)) return false; p[occasion] = true; return true;
}
export const FOURRIERE = { enlevement: 135, garde: 7.15, jours: 7, expertise: 61 } as const;
export const fraisFourriere = () => Math.round(FOURRIERE.enlevement + FOURRIERE.garde * FOURRIERE.jours + FOURRIERE.expertise);
const TOUT = 6 * JOURNEE, RECIDIVE = 10 * JOURNEE;

export const permisNeuf = (): Permis => ({ points: POINTS, max: POINTS, petits: 0, sage: 0, stage: 0, recidive: 0, ecole: 0, boitier: false, abonne: false });
export function lirePermis(x: unknown): Permis {
  const o = (x && typeof x === "object" ? x : {}) as Partial<Permis>, n = (v: unknown, max: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : d);
  const max = o.max === PROBATOIRE ? PROBATOIRE : POINTS, points = Math.round(n(o.points, max, max)), ecole = n(o.ecole, ECOLE, 0);
  const { proposeVue: _v, proposePv: _p, ...reste } = o; return { ...reste, max, points, petits: Math.round(n(o.petits, POINTS, 0)), sage: n(o.sage, TOUT, 0), stage: n(o.stage, STAGE.delai, 0), recidive: n(o.recidive, RECIDIVE, 0), ecole: points > 0 ? 0 : ecole || ECOLE, boitier: o.boitier === true, abonne: o.boitier === true && o.abonne === true, ...(o.proposeVue === true ? { proposeVue: true } : {}), ...(o.proposePv === true ? { proposePv: true } : {}) };
}

/** Vitesse retenue, km/h : la marge technique retire 5 km/h, ou 5 % au-dessus de 100 ; le double si l'appareil roule. */
export const vitesseRetenue = (mesure: number, roulant = false) => { const m = roulant ? 10 : 5; return Math.floor(mesure <= 100 ? mesure - m : mesure * (1 - m / 100)); };
export interface Sanction { exces: number; amende: number; points: number; /** 50 km/h ou plus : un délit. */ delit: boolean }
/** Sanction pour une vitesse mesurée, ou null si la vitesse retenue respecte la limite. */
export function sanctionner(mesure: number, limite: number, recidive = false, roulant = false): Sanction | null {
  const exces = vitesseRetenue(mesure, roulant) - limite; if (exces < 1) return null;
  const delit = exces >= 50, points = delit ? 6 : exces >= 40 ? 4 : exces >= 30 ? 3 : exces >= 20 ? 2 : exces >= 5 ? 1 : 0;
  // En récidive, l'affaire passe au tribunal (7 500 € au plus) : montant du jeu.
  return { exces, amende: delit ? (recidive ? 1500 : 300) : exces >= 20 || limite <= 50 ? 135 : 68, points, delit };
}
/** Rouler sans assurance : amende forfaitaire délictuelle de 500 €, plus la moitié pour le fonds de garantie ; en récidive, le tribunal (3 750 € au plus). Aucun point (justice.fr). */
export const SANS_ASSURANCE = { amende: 750, recidive: 1500 } as const;
/** Fuir un contrôle : 15 000 € et deux ans de prison au plus, six points. Le jeu s'en tient à une amende lourde. */
export const REFUS = { amende: 1500, points: 6, /** Gros accident provoqué pendant la fuite : forme aggravée. */ aggrave: 3000 } as const;
/** Police semée ou laissée en panne : la plaque suffit, et l'amende arrive majorée de moitié. */
export const MAJOREE = 1.5;
/** Peines d'un contrôle. Refuser d'obtempérer fait confisquer le véhicule dès la première fois (loi du 18 août 2026) ; un grand excès, en récidive. */
export const confisque = (o: { refus: boolean; delit: boolean; recidive: boolean }) => o.refus || (o.delit && o.recidive);

/** Retire les points. Vrai si le permis tombe à zéro : l'auto-école commence. */
export function retirer(p: Permis, points: number, delit = false): boolean {
  if (delit) p.recidive = RECIDIVE;
  if (points <= 0) return false;
  p.sage = 0; if (points === 1) p.petits++;
  p.points = Math.max(0, p.points - points); if (p.points > 0) return false;
  p.ecole = ECOLE; return true;
}
/** Temps de conduite. Rend le nombre de points rendus. */
export function avancerPermis(p: Permis, dt: number): number {
  p.stage = Math.max(0, p.stage - dt); p.recidive = Math.max(0, p.recidive - dt);
  if (p.points <= 0 || (p.points >= p.max && p.max === POINTS)) { p.sage = 0; p.petits = 0; return 0; }
  const avant = p.points; p.sage += dt;
  if (p.sage >= TOUT) { p.max = p.points = POINTS; p.petits = 0; p.sage = 0; }
  else if (p.petits && p.sage >= JOURNEE) { p.points = Math.min(p.max, p.points + p.petits); p.petits = 0; }
  return p.points - avant;
}
/** Une minute d'auto-école ; vrai quand le nouveau permis, probatoire, est délivré. */
export function etudier(p: Permis, dt: number): boolean {
  if (p.ecole <= 0) return false;
  p.ecole = Math.max(0, p.ecole - dt); if (p.ecole > 0) return false;
  Object.assign(p, { points: PROBATOIRE, max: PROBATOIRE, petits: 0, sage: 0 }); return true;
}
export const stagePossible = (p: Permis, credits: number) => p.points > 0 && p.points < p.max && p.stage <= 0 && credits >= STAGE.prix;
export function faireStage(p: Permis) { p.points = Math.min(p.max, p.points + STAGE.points); p.petits = 0; p.stage = STAGE.delai; }
