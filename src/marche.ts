// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Ce qu'on peut acheter d'un modèle et à quel prix. Encore au catalogue : neuf ou d'occasion. Plus produit : d'occasion seulement, dans quatre états,
 * jusqu'au « restauré à neuf » (compteur à zéro, aucune panne ; l'usure revient ensuite comme sur les autres).
 */
import { COTES, type Cote } from "./cotes.ts";
import { facteurAge, reperesDe, tirerAnnee } from "./courbeCote.ts";
import { graineDe, tirages } from "./concessions.ts";
import { carnetNeuf, ageMoteur, carnetOccasion, ELECS, LISTE_ELECS, type Carnet } from "./usure.ts";

type Genre = "voiture" | "moto";
export type Etat = "neuf" | "restaure" | "belle" | "correcte" | "fatiguee";
export interface Offre { id: string; etat: Etat; prix: number; /** Absent : neuf. */ carnet?: Carnet }
export const ETATS: Record<Etat, { nom: string; dire: string }> = {
  neuf: { nom: "Neuf", dire: "Compteur à zéro, mais environ 20 % de valeur en moins dès la sortie du garage" },
  restaure: { nom: "Restaurée à neuf", dire: "Tout refait, compteur remis à zéro, aucune panne en vue" },
  belle: { nom: "Très belle", dire: "Suivie, peu roulé, rien à prévoir" },
  correcte: { nom: "Correcte", dire: "Kilométrage normal, un peu d'entretien à venir" },
  fatiguee: { nom: "Fatiguée", dire: "Roulante mais usée, révisions à faire" },
};
/** Une restauration complète coûte plus que la plus belle des occasions. */
const RESTAURATION = 1.25;
/** Et jamais plus que cette part de la plus belle occasion : personne ne remet au prix du neuf une vieille voiture qui n'a pas de cote. */
const REFAIT_MAX = 1.6;
const rond = (p: number) => { const n = p < 10_000 ? 50 : p < 100_000 ? 100 : p < 1_000_000 ? 1000 : 10_000; return Math.round(p / n) * n; };

export const coteDe = (genre: Genre, id: string): Cote | undefined => COTES[genre][id];
/** Années de production du modèle dont le véhicule s'inspire ; vide sans cote. */
export function anneesDe(genre: Genre, id: string): string {
  const c = coteDe(genre, id);
  return !c ? "" : c.fin === null ? `Depuis ${c.debut}` : c.fin === c.debut ? `${c.debut}` : `${c.debut} – ${c.fin}`;
}
/** Prix d'un exemplaire sans défaut, compteur à zéro : neuf, ou remis à neuf s'il n'est plus produit (son prix catalogue d'époque quand il est connu et que la cote ne s'est pas envolée). Base des réparations, de l'assurance et de la reprise. */
export const prixDeBase = (c: Cote) => c.neuf ?? (c.origine && !c.collection ? rond(Math.max(Math.min(c.origine, c.haut * REFAIT_MAX), c.haut * 1.06)) : rond(c.haut * RESTAURATION));
/** Encore vendu neuf. Sans cote connue, on le suppose. */
export const auCatalogue = (genre: Genre, id: string) => { const c = coteDe(genre, id); return !c || c.neuf !== null; };

/** Offres d'un modèle, de la moins chère à la plus chère. `base` : `prixVehicule`. `t` : les annonces se renouvellent toutes les demi-heures. */
export function offresDe(genre: Genre, id: string, base: number, t: number): Offre[] {
  const graine = graineDe(`marche:${id}`, t);
  const c = reperesDe(genre, id, base), auNeuf = auCatalogue(genre, id);
  const occasion = (etat: Etat, prix: number, km: number, fatigue: number, k: number): Offre => {
    const h = tirages((graine ^ Math.imul(k, 0x9e3779b1)) >>> 0), jeu = 0.94 + 0.12 * h(), carnet = carnetOccasion(genre, h, fatigue);
    const exces = carnet.moteur! - ageMoteur(carnet.km, genre); carnet.km = Math.round(km * (2 - jeu)); carnet.moteur = ageMoteur(carnet.km, genre) + exces; for (const e of LISTE_ELECS) carnet.elec[e].use = Math.min(1.4, (carnet.km / ELECS[e][genre]) * (0.9 + 0.3 * h()));
    // Prix bas, passé parfois rude : un moteur maltraité s'entend, et la recherche de bruit au garage le dit.
    if (etat === "fatiguee" && h() < 0.22) { const mal = 0.2 + 0.16 * h(); carnet.moteur = Math.min(0.78, carnet.moteur + mal); carnet.causes = { ancien: mal }; }
    if (etat === "belle") for (const o of Object.keys(carnet.use) as (keyof Carnet["use"])[]) carnet.use[o] *= 0.6;
    carnet.annee = tirerAnnee(genre, id, carnet.km);
    const p = rond(prix * jeu * facteurAge(genre, id, carnet.annee, carnet.km)); carnet.plafond = plafondDe(p, base);
    return { id, etat, prix: p, carnet };
  };
  const l = [occasion("fatiguee", c.bas, c.kmBas, 1, 1), occasion("correcte", c.moyen, Math.sqrt(c.kmBas * Math.max(1, c.kmHaut)), 0.25, 2)];
  if (auNeuf) return ranger([...l, { id, etat: "neuf", prix: base }], base);
  const refait = carnetNeuf(); refait.plafond = plafondDe(base, base);
  return ranger([...l, occasion("belle", c.haut, c.kmHaut, 0, 3), { id, etat: "restaure", prix: base, carnet: refait }], base);
}
/** L'âge tiré au hasard ne renverse pas l'ordre des états : chacun reste moins cher que le suivant. */
function ranger(l: Offre[], base: number): Offre[] {
  for (let i = l.length - 2; i >= 0; i--) if (l[i].prix > l[i + 1].prix * 0.97) { l[i].prix = rond(l[i + 1].prix * 0.95); if (l[i].carnet) l[i].carnet!.plafond = plafondDe(l[i].prix, base); }
  return l;
}
/** Ni la reprise (65 %) ni le remboursement après une perte (70 %) ne dépassent ce qu'on a payé. */
const plafondDe = (prix: number, base: number) => Math.min(1, (0.95 * prix) / (0.7 * base));
