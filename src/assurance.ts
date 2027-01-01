// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Contrat d'assurance du mode carrière : cotisation à chaque journée de conduite, bonus sans accident, malus à chaque sinistre. */
import { ASSURANCES, DIFFICULTES, type Assurance, type Difficulte, type Facture } from "./valeur.ts";

export interface Police {
  formule: Assurance;
  /** Formule choisie pour la prochaine journée : on ne change pas de contrat juste avant de déclarer un accident. */
  prochaine: Assurance;
  /** Coefficient de la cotisation : 1 au départ, moins avec du bonus, plus avec du malus. */
  coef: number;
  /** Temps passé à rouler dans la journée, s. */
  temps: number;
  metres: number;
  /** Accidents pris en charge dans la journée. */
  sinistres: number;
  /** Contrat résilié : trop de malus, plus aucun assureur n'en veut pour l'instant. */
  refus: boolean;
}

/** Une journée d'assurance : trente minutes passées à rouler, quelle que soit la vitesse du cycle jour-nuit. */
export const JOURNEE = 1800;
/** En dessous de cette distance, la journée ne donne pas de bonus. */
export const METRES_BONUS = 3000;
export const COEF = { min: 0.5, max: 2.5, bonus: 0.95, malus: 1.25 };
/** Résilié, chaque journée sans accident rassure les assureurs ; ils reviennent sous ce coefficient. */
export const REPRISE = { baisse: 0.9, seuil: 2 };
/** Part de l'assureur à partir de laquelle un accident compte comme sinistre : une rayure ne donne pas de malus. */
export const SEUIL_SINISTRE = 150;

const nombre = (x: unknown, min: number, max: number, defaut: number) => (typeof x === "number" && Number.isFinite(x) ? Math.max(min, Math.min(max, x)) : defaut);
/** Une ancienne partie en formule « gratuite » passe à la formule par défaut. */
const formule = (x: unknown, defaut: Assurance): Assurance => (typeof x === "string" && Object.hasOwn(ASSURANCES, x) ? (x as Assurance) : defaut);
/** Relit un contrat enregistré, même abîmé ou absent. */
export function lirePolice(p: unknown, defaut: Assurance = "franchise"): Police {
  const q = (p && typeof p === "object" ? p : {}) as Partial<Police>, f = formule(q.formule, defaut);
  if (q.refus === true && estAssure(f)) return lirePolice({ ...q, formule: "aucune", prochaine: "aucune" }, "aucune");
  return { ...q, formule: f, prochaine: formule(q.prochaine, f), coef: nombre(q.coef, COEF.min, COEF.max, 1), temps: nombre(q.temps, 0, JOURNEE, 0), metres: nombre(q.metres, 0, 1e9, 0), sinistres: Math.floor(nombre(q.sinistres, 0, 1e6, 0)), refus: q.refus === true };
}
export const estAssure = (a: Assurance) => ASSURANCES[a].prime > 0;

/** Cotisation d'une journée : valeur du véhicule, formule, bonus-malus et difficulté ; jamais plus qu'une part du portefeuille. */
export function cotisation(a: Assurance, prix: number, coef: number, d: Difficulte, credits = Infinity): number {
  if (!estAssure(a)) return 0;
  const { casse, plafond } = DIFFICULTES[d];
  return Math.max(0, Math.floor(Math.min((8 + prix * ASSURANCES[a].prime) * coef * casse, credits * plafond)));
}

/** Choix du joueur, à la prochaine journée. */
export function choisirFormule(p: Police, a: Assurance): boolean {
  if (p.refus && estAssure(a)) return false;
  p.prochaine = a;
  return true;
}

/** Accident facturé : rend vrai si l'assureur a payé assez pour que le malus monte. */
export function declarer(p: Police, f: Pick<Facture, "total" | "aPayer" | "tiers">, resiliable = true): boolean {
  // Ce que paie l'assureur d'en face ne compte ni pour le malus ni comme accident.
  const total = f.total - (f.tiers ?? 0);
  if (p.refus && total >= SEUIL_SINISTRE) { p.sinistres++; return false; }
  if (!estAssure(p.formule) || total - f.aPayer < SEUIL_SINISTRE) return false;
  p.sinistres++; p.coef = Math.min(COEF.max, p.coef * COEF.malus);
  // Malus au plafond : cet accident est encore couvert, puis le contrat est résilié.
  if (resiliable && p.coef >= COEF.max) { p.refus = true; p.formule = p.prochaine = "aucune"; }
  return true;
}

/** Ce que deviendrait le contrat si cet accident était déclaré ; `null` si rien ne change (petite réparation, sous la franchise). */
export function siDeclare(p: Police, f: Pick<Facture, "total" | "aPayer" | "tiers">, resiliable = true): { coef: number; resilie: boolean } | null {
  const q = { ...p };
  return declarer(q, f, resiliable) ? { coef: q.coef, resilie: q.refus } : null;
}

/** Fait avancer la journée ; rend vrai quand une nouvelle commence : la cotisation est alors due. À l'arrêt, le temps ne compte pas. */
export function avancerPolice(p: Police, dt: number, metres: number): boolean {
  if (metres < dt) return false;
  p.temps += dt; p.metres += metres;
  if (p.temps < JOURNEE) return false;
  if (estAssure(p.formule) && !p.sinistres && p.metres >= METRES_BONUS) p.coef = Math.max(COEF.min, p.coef * COEF.bonus);
  if (p.refus && !p.sinistres && p.metres >= METRES_BONUS) { p.coef *= REPRISE.baisse; if (p.coef <= REPRISE.seuil) p.refus = false; }
  Object.assign(p, { formule: p.prochaine, temps: 0, metres: 0, sinistres: 0 });
  return true;
}

export const virguleCoef = (c: number) => `×${c.toFixed(2).replace(".", ",")}`;
export const texteCoef = (c: number) => (c < 0.995 ? `Bonus ${virguleCoef(c)}` : c > 1.005 ? `Malus ${virguleCoef(c)}` : "Tarif normal");
