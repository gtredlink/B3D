// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import { charte, DEVISES, reseau } from "./charte.ts";
import type { Organe } from "./usure.ts";
import type { Garage } from "./garage.ts";

/** Réseaux de garages. BD (voitures) : tarifs réseau et promotions ; les autres enseignes sont inventées et toujours au plein tarif, sans remise ni promotion (choix voulu). Le remorquage se paie à la distance, au même tarif partout : le plus proche est le moins cher, sauf promotion BD. Les motos vont dans leurs propres concessions, multimarques. */
export type IdEnseigne = "ad" | "boulon" | "virage" | "douze" | "bielle" | "moto" | "fracas" | "stands";
/** `organes` : coefficient propre à une intervention (freins, vidange…), électronique sous `elec`. */
export interface Tarifs { reparation: number; remorquage: number; entretien: number; pieces: number; organes?: Partial<Record<Organe | "elec", number>> }
export interface Enseigne {
  nom: string; devise: string; tarifs: Tarifs;
  /** Façade : murs, auvent, bandeau, portes. */
  murs: number; auvent: number; bandeau: number; portes: number;
}
const PLEIN: Tarifs = { reparation: 1, remorquage: 1, entretien: 1, pieces: 1 };
export const ENSEIGNES: Record<IdEnseigne, Enseigne> = {
  // `ad` : identifiant historique du réseau, gardé pour les parties en cours ; le nom affiché suit la charte.
  ad: { get nom() { return reseau("Garage BD"); }, get devise() { return DEVISES[charte()]; }, tarifs: { reparation: 0.8, remorquage: 1, entretien: 0.85, pieces: 0.9 }, murs: 0xeef0f2, auvent: 0x2b2e33, bandeau: 0xd9000d, portes: 0x3a3e45 },
  boulon: { nom: "Boulon & Fils", devise: "Mécanique depuis toujours", tarifs: PLEIN, murs: 0xe6d9bd, auvent: 0x2f5a43, bandeau: 0xe0b04a, portes: 0x3f6b52 },
  virage: { nom: "L'Atelier du Virage", devise: "On vous remet d'aplomb", tarifs: PLEIN, murs: 0xd3dbe0, auvent: 0x24505f, bandeau: 0xf08a3c, portes: 0x31697b },
  douze: { nom: "La Clé de Douze", devise: "Toutes pannes, toutes heures", tarifs: PLEIN, murs: 0xf0d272, auvent: 0x26282d, bandeau: 0xf4f1e6, portes: 0x4a4d55 },
  bielle: { nom: "Bielle Époque", devise: "Anciennes et modernes", tarifs: PLEIN, murs: 0xe9dfe0, auvent: 0x5b2333, bandeau: 0xd9b36c, portes: 0x74384a },
  moto: { nom: "Bielles & Béquilles", devise: "Concession moto multimarque", tarifs: PLEIN, murs: 0x3b4048, auvent: 0x191b20, bandeau: 0xff8a1f, portes: 0x5a616c },
  fracas: { nom: "La Boîte à Fracas", devise: "Préparation autos et motos", tarifs: PLEIN, murs: 0x2a2440, auvent: 0x15121f, bandeau: 0xb6ff3a, portes: 0x5b3fa6 },
  stands: { nom: "Stands", devise: "Réparation et plein", tarifs: PLEIN, murs: 0xdfe3e6, auvent: 0x27313d, bandeau: 0xffc933, portes: 0x55616e },
};

/** Donne à chaque garage son enseigne et son nom ; dans le bac à sable, tous les garages auto sont au réseau BD, sauf celui des circuits (jamais de réseau BD sur un circuit). */
export function habillerGarages(garages: readonly Garage[], bac: boolean) {
  for (const g of garages) { if (!g.propre) continue; g.enseigne = bac && g.propre !== "moto" && g.propre !== "fracas" && g.propre !== "stands" ? "ad" : g.propre; g.nom = `${ENSEIGNES[g.enseigne].nom} ${g.lieu ?? ""}`.trim(); }
}
export const enseigneDe = (g: Garage | null | undefined): IdEnseigne => g?.enseigne ?? "ad";

/** Garages qui prennent ce genre de véhicule. Là où il n'y a aucune concession moto, l'atelier du coin dépanne tout le monde. */
export function garagesPour(garages: readonly Garage[], genre: "moto" | "voiture"): readonly Garage[] {
  const reparent = garages.filter((g) => !estTuning(g)), l = reparent.filter((g) => (enseigneDe(g) === "moto") === (genre === "moto"));
  return l.length ? l : reparent.length ? reparent : garages;
}
/** Stands de circuit : on y répare et on y fait le plein. */
export const estStands = (g: Garage | null | undefined) => enseigneDe(g) === "stands";
/** La Boîte à Fracas prépare autos et motos ; elle n'entretient ni ne répare. */
export const estTuning = (g: Garage | null | undefined) => enseigneDe(g) === "fracas";
/** Tous les ateliers où ce véhicule peut entrer : entretien d'un côté, préparation de l'autre. */
export const ateliersPour = (garages: readonly Garage[], genre: "moto" | "voiture"): readonly Garage[] => [...garagesPour(garages, genre), ...garages.filter((g) => estTuning(g))].filter((g, i, l) => l.indexOf(g) === i);
/** Préparer ici ? Partout au bac à sable, et sur une carte sans préparateur (la piste d'essai) ; ailleurs, seulement chez un préparateur. */
export const preparationIci = (g: Garage | null | undefined, garages: readonly Garage[], bac: boolean) => bac || estTuning(g) || !garages.some(estTuning);
/** Entretenir et réparer ici ? Partout, sauf chez un préparateur en mode carrière. */
export const entretienIci = (g: Garage | null | undefined, bac: boolean) => bac || !estTuning(g);

/** `mois` : opération de saison (1 à 12), absente le reste de l'année. */
export interface Promotion { texte: string; sur: Partial<Tarifs>; mois?: readonly number[] }
/** Campagnes nationales : les mêmes dans tout le réseau. */
export const CAMPAGNES: readonly Promotion[] = [
  { texte: "−25 % sur les réparations", sur: { reparation: 0.75 } },
  { texte: "−15 % sur les réparations et l'entretien", sur: { reparation: 0.85, entretien: 0.85 } },
  { texte: "−30 % sur la vidange et la révision", sur: { organes: { revision: 0.7 } } },
  { texte: "−30 % sur les freins", sur: { organes: { freins: 0.7 } } },
  { texte: "−25 % sur les pneus", sur: { organes: { pneus: 0.75 } } },
  { texte: "−25 % sur les amortisseurs et l'embrayage", sur: { organes: { suspension: 0.75, transmission: 0.75 } } },
  { texte: "remorquage offert", sur: { remorquage: 0 } },
  { texte: "−20 % sur tout l'atelier", sur: { reparation: 0.8, entretien: 0.8 } },
  { texte: "prêt pour l'hiver, −35 % sur l'entretien", sur: { entretien: 0.65 }, mois: [11, 12, 1, 2] },
  { texte: "révision de printemps, −35 % sur l'entretien", sur: { entretien: 0.65 }, mois: [3, 4, 5] },
  { texte: "départ en vacances, −25 % sur l'entretien et remorquage offert", sur: { entretien: 0.75, remorquage: 0 }, mois: [6, 7, 8] },
  { texte: "rentrée, −25 % sur tout l'atelier", sur: { reparation: 0.75, entretien: 0.75 }, mois: [9, 10] },
];
/** Opérations d'un seul garage. */
export const LOCALES: readonly Promotion[] = [
  { texte: "journée carrosserie, −35 % sur les réparations", sur: { reparation: 0.65 } },
  { texte: "semaine de la vidange, −40 % sur la révision", sur: { organes: { revision: 0.6 } } },
  { texte: "spécial freinage, −40 % sur les freins", sur: { organes: { freins: 0.6 } } },
  { texte: "arrivage de pneus, −35 %", sur: { organes: { pneus: 0.65 } } },
  { texte: "tenue de route, −35 % sur les amortisseurs", sur: { organes: { suspension: 0.65 } } },
  { texte: "embrayage et transmission, −30 %", sur: { organes: { transmission: 0.7 } } },
  { texte: "diagnostic électronique, −40 % sur les capteurs et calculateurs", sur: { organes: { elec: 0.6 } } },
  { texte: "portes ouvertes, −25 % sur tout l'atelier", sur: { reparation: 0.75, entretien: 0.75 } },
  { texte: "anniversaire du garage, −40 % sur l'entretien", sur: { entretien: 0.6 } },
  { texte: "remorquage à moitié prix", sur: { remorquage: 0.5 } },
];
/** Durée d'une campagne ; trois créneaux sur cinq en portent une. Une opération locale dure davantage. */
export const CRENEAU_PROMO = 20 * 60_000, CRENEAU_LOCAL = 35 * 60_000;
const melanger = (n: number) => { let h = Math.imul(n ^ 0x5bd1e995, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); return (h ^ (h >>> 13)) >>> 0; };
const texteEnNombre = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return h >>> 0; };
export interface Offre { promo: Promotion; reste: number }

/** Campagne nationale du moment. Toute la liste passe avant de recommencer, dans un ordre qui change à chaque tour. */
export function campagneAd(t: number): Offre | null {
  const n = Math.floor(t / CRENEAU_PROMO), rang = ((n % 5) + 5) % 5; if (rang === 1 || rang === 4) return null;
  const mois = new Date(n * CRENEAU_PROMO).getUTCMonth() + 1, l = CAMPAGNES.filter((p) => !p.mois || p.mois.includes(mois)), k = Math.floor(n / 5) * 3 + [0, 0, 1, 2, 0][rang];
  const ordre = (tour: number) => l.map((p, i) => ({ p, h: melanger(tour * 31 + i) })).sort((a, b) => a.h - b.h).map((x) => x.p);
  const tour = Math.floor(k / l.length), o = ordre(tour), fin = ordre(tour - 1)[l.length - 1]; if (o[0] === fin) [o[0], o[1]] = [o[1], o[0]];
  return { promo: o[k % l.length], reste: (n + 1) * CRENEAU_PROMO - t };
}
/** Opération propre à un garage : environ un garage sur quatre à la fois, chacun à ses heures. */
export function operationAd(t: number, id: string): Offre | null {
  const h = texteEnNombre(id), u = t + (h % CRENEAU_LOCAL), n = Math.floor(u / CRENEAU_LOCAL), x = melanger(n ^ h);
  return x % 4 === 0 ? { promo: LOCALES[(x >>> 8) % LOCALES.length], reste: (n + 1) * CRENEAU_LOCAL - u } : null;
}
/** Tout ce qu'un garage BD propose à l'instant `t` ; sans `id`, la seule campagne nationale. */
export const offresAd = (t: number, id = ""): Offre[] => [campagneAd(t), id ? operationAd(t, id) : null].filter((o) => o !== null);
/** Coefficients de prix d'une enseigne à l'instant `t` : tarif du réseau, puis la meilleure offre en cours, sans cumul (réseau BD seulement). */
export function tarifsDe(e: IdEnseigne, t: number, id = ""): Tarifs {
  const b = ENSEIGNES[e].tarifs, l = e === "ad" ? offresAd(t, id) : [], k = (c: "reparation" | "remorquage" | "entretien" | "pieces") => b[c] * Math.min(1, ...l.map((o) => o.promo.sur[c] ?? 1));
  const organes: NonNullable<Tarifs["organes"]> = {};
  for (const o of l) for (const [c, x] of Object.entries(o.promo.sur.organes ?? {}) as [Organe | "elec", number][]) organes[c] = Math.min(organes[c] ?? 1, b.entretien * x);
  return { reparation: k("reparation"), remorquage: k("remorquage"), entretien: k("entretien"), pieces: k("pieces"), organes };
}
/** Coefficient d'une intervention : la promotion qui la vise, ou celle de tout l'entretien si elle est meilleure. */
export const tarifOrgane = (t: Pick<Tarifs, "entretien" | "organes">, k: Organe | "elec") => Math.min(t.entretien, t.organes?.[k] ?? 1);
/** Plus forte remise d'une promotion hors remorquage, de 0 à 1. */
export const meilleureRemise = (p: Promotion) => 1 - Math.min(p.sur.reparation ?? 1, p.sur.entretien ?? 1, ...Object.values(p.sur.organes ?? {}));
/** Arrondi à la dizaine d'euros, pour des prix lisibles. */
export const remiser = (prix: number, k: number) => (k === 1 ? prix : Math.round((prix * k) / 10) * 10);
