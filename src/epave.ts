// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Véhicule irréparable en mode carrière : seuil, remboursement, frais et solutions pour repartir. Logique pure ; l'affichage est dans `vueEpave.ts`. */
import { modelesDe, type Concession, type GenreConcession, type Occasion } from "./concessions.ts";
import { ECLATEMENT_MOTO, ROBUSTESSE } from "./degats.ts";
import { ASSURANCES, coutHopital, coutRemorquage, DIFFICULTES, franchiseDe, type Assurance, type Difficulte } from "./valeur.ts";

/** Choc encaissé qui pulvérise le véhicule, m/s : 144 km/h en voiture, 160 à moto. C'est aussi là que le modèle éclate à l'écran. */
export const SEUIL_EPAVE = { voiture: 32 / ROBUSTESSE, moto: ECLATEMENT_MOTO } as const;
/** Un véhicule déjà très abîmé ne résiste pas à un second choc de cette part du seuil (108 et 120 km/h). */
export const DEJA_ABIME = { degats: 0.7, part: 0.75 } as const;
/** `v` : vitesse encaissée, m/s ; `avant` : dégâts d'avant ce choc, 0 à 1. */
export const irreparable = (genre: GenreConcession, v: number, avant: number) => v >= SEUIL_EPAVE[genre] * (avant >= DEJA_ABIME.degats ? DEJA_ABIME.part : 1) - 1e-9;

export interface Situation { illimite: boolean; epreuve: boolean; pret: boolean; service: boolean; bonus: boolean; depannage: boolean; possede: boolean }
/** On ne perd que son propre véhicule, en mode carrière, sur la grande carte, et si les règles prévoient la dépanneuse. */
export const pertePossible = (s: Situation) => !s.illimite && !s.epreuve && !s.pret && !s.service && !s.bonus && s.depannage && s.possede;

/** Compte rendu gardé dans la sauvegarde tant que le joueur n'a pas retrouvé de véhicule. */
export interface Perte {
  genre: GenreConcession; id: string;
  /** `assurance` : tout ce qui est remboursé, dont `tiers` par l'assureur de l'autre conducteur. */
  valeur: number; assurance: number; tiers?: number; aide: number; enlevement: number; hopital: number; missions: number;
  formule: Assurance; difficulte: Difficulte;
  /** Le joueur a quitté le lieu de l'accident. */
  arrive: boolean;
  /** Compte rendu lu : le taxi attend. */
  lu: boolean;
}
const somme = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.max(0, Math.round(x)) : 0);
/** Relit une perte enregistrée ; `null` si elle manque (anciennes sauvegardes) ou si elle est illisible. */
export function lirePerte(x: unknown): Perte | null {
  const q = (x && typeof x === "object" ? x : {}) as Partial<Perte>;
  if ((q.genre !== "voiture" && q.genre !== "moto") || typeof q.id !== "string") return null;
  return {
    genre: q.genre, id: q.id, valeur: somme(q.valeur), assurance: somme(q.assurance), ...(somme(q.tiers) ? { tiers: somme(q.tiers) } : {}), aide: somme(q.aide), enlevement: somme(q.enlevement), hopital: somme(q.hopital), missions: somme(q.missions),
    formule: typeof q.formule === "string" && Object.hasOwn(ASSURANCES, q.formule) ? q.formule : "aucune", difficulte: typeof q.difficulte === "string" && Object.hasOwn(DIFFICULTES, q.difficulte) ? q.difficulte : "moyen",
    arrive: q.arrive === true, lu: q.lu === true,
  };
}

/** Cote d'un exemplaire en ordre, part du prix neuf, moins le kilométrage et les retards d'entretien. Jamais plus que ce qu'on paie en concession : casser ne rapporte rien. */
export const COTE = 0.7;
const dizaine = (x: number) => Math.round(x / 10) * 10;
/** Remboursement et frais. Une difficulté douce prend à sa charge une part de la perte. */
export function reglerPerte(o: { genre: GenreConcession; id: string; prix: number; decote: number; formule: Assurance; difficulte: Difficulte; credits: number; hopital: boolean; missions: number; /** Part des torts de l'autre conducteur : son assureur paie. */ tiers?: number }): Perte {
  const F = ASSURANCES[o.formule], valeur = dizaine(o.prix * COTE * o.decote);
  const t = o.tiers ?? 0, tiers = dizaine(valeur * t), assurance = tiers + dizaine(Math.max(0, valeur - tiers - franchiseDe(o.formule, o.prix)) * (1 - F.reste));
  const aide = dizaine((valeur - assurance) * Math.max(0, 1 - DIFFICULTES[o.difficulte].casse));
  const poche = o.credits + assurance + aide, enlevement = Math.round(coutRemorquage(0, o.formule, poche, o.difficulte) * (1 - t)), hopital = o.hopital ? Math.round(coutHopital(0, poche - enlevement) * (1 - t)) : 0;
  return { genre: o.genre, id: o.id, valeur, assurance, ...(tiers ? { tiers } : {}), aide, enlevement, hopital, missions: o.missions, formule: o.formule, difficulte: o.difficulte, arrive: false, lu: false };
}

/** Course de taxi : prise en charge puis prix au kilomètre, sans jamais dépasser ce qu'il reste en poche. */
export const coutTaxi = (metres: number, credits: number) => Math.max(0, Math.min(credits, Math.round(4 + (metres / 1000) * 2)));

type Vendu = { id: string; marque?: string };
export interface OffreTaxi { c: Concession; metres: number; course: number; /** Modèle neuf le moins cher. */ neuf: number | null; occasion: Occasion | null }
/** Concessions où il restera de quoi acheter quelque chose après la course, de la plus proche à la plus lointaine. */
export function offresTaxi<F extends Vendu>(o: { concessions: readonly Concession[]; genre: GenreConcession; credits: number; fiches: readonly F[]; prix: (f: F) => number; possede: (id: string) => boolean; metres: (c: Concession) => number; occasion: (c: Concession) => Occasion | null }): OffreTaxi[] {
  return o.concessions.filter((c) => c.genre === o.genre).map((c) => {
    const metres = o.metres(c), course = coutTaxi(metres, o.credits), reste = o.credits - course, occ = o.occasion(c);
    const neuf = Math.min(...modelesDe(c, o.fiches).filter((f) => !o.possede(f.id)).map(o.prix));
    return { c, metres, course, neuf: neuf <= reste ? neuf : null, occasion: occ && occ.prix <= reste && !o.possede(occ.id) ? occ : null };
  }).filter((x) => x.neuf !== null || x.occasion).sort((a, b) => a.metres - b.metres);
}

/** Dernier recours : le modèle le moins cher de la famille, fatigué, cédé pour ce que le joueur peut donner. */
export const RECOURS = { part: 0.3, poche: 0.5 } as const;
export function dernierRecours<F extends Vendu>(fiches: readonly F[], prix: (f: F) => number, credits: number): { id: string; prix: number } {
  const f = fiches.reduce((m, x) => (prix(x) < prix(m) ? x : m));
  return { id: f.id, prix: Math.max(0, Math.floor(Math.min(prix(f) * RECOURS.part, credits * RECOURS.poche) / 10) * 10) };
}
/** Il n'apparaît que si le garage est vide et que rien de la même famille n'est à portée. */
export const recoursOuvert = (parc: number, offres: readonly OffreTaxi[]) => parc === 0 && offres.length === 0;
