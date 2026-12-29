import type { Garage } from "./garage.ts";

/** Réseaux de garages. AD (voitures) : tarifs réseau et promotions ; les autres enseignes sont inventées et au plein tarif. Les motos vont dans leurs propres concessions, multimarques. */
export type IdEnseigne = "ad" | "boulon" | "virage" | "douze" | "bielle" | "moto" | "fracas";
export interface Tarifs { reparation: number; remorquage: number; entretien: number; pieces: number }
export interface Enseigne {
  nom: string; devise: string; tarifs: Tarifs;
  /** Façade : murs, auvent, bandeau, portes. */
  murs: number; auvent: number; bandeau: number; portes: number;
}
const PLEIN: Tarifs = { reparation: 1, remorquage: 1, entretien: 1, pieces: 1 };
export const ENSEIGNES: Record<IdEnseigne, Enseigne> = {
  ad: { nom: "Garage AD", devise: "C'est sûr", tarifs: { reparation: 0.8, remorquage: 0.6, entretien: 0.85, pieces: 0.9 }, murs: 0xeef0f2, auvent: 0x2b2e33, bandeau: 0xd9000d, portes: 0x3a3e45 },
  boulon: { nom: "Boulon & Fils", devise: "Mécanique depuis toujours", tarifs: PLEIN, murs: 0xe6d9bd, auvent: 0x2f5a43, bandeau: 0xe0b04a, portes: 0x3f6b52 },
  virage: { nom: "L'Atelier du Virage", devise: "On vous remet d'aplomb", tarifs: PLEIN, murs: 0xd3dbe0, auvent: 0x24505f, bandeau: 0xf08a3c, portes: 0x31697b },
  douze: { nom: "La Clé de Douze", devise: "Toutes pannes, toutes heures", tarifs: PLEIN, murs: 0xf0d272, auvent: 0x26282d, bandeau: 0xf4f1e6, portes: 0x4a4d55 },
  bielle: { nom: "Bielle Époque", devise: "Anciennes et modernes", tarifs: PLEIN, murs: 0xe9dfe0, auvent: 0x5b2333, bandeau: 0xd9b36c, portes: 0x74384a },
  moto: { nom: "Bielles & Béquilles", devise: "Concession moto multimarque", tarifs: PLEIN, murs: 0x3b4048, auvent: 0x191b20, bandeau: 0xff8a1f, portes: 0x5a616c },
  fracas: { nom: "La Boîte à Fracas", devise: "Préparation autos et motos", tarifs: PLEIN, murs: 0x2a2440, auvent: 0x15121f, bandeau: 0xb6ff3a, portes: 0x5b3fa6 },
};

/** Donne à chaque garage son enseigne et son nom ; dans le bac à sable, tous les garages auto sont au réseau AD. */
export function habillerGarages(garages: readonly Garage[], bac: boolean) {
  for (const g of garages) { if (!g.propre) continue; g.enseigne = bac && g.propre !== "moto" && g.propre !== "fracas" ? "ad" : g.propre; g.nom = `${ENSEIGNES[g.enseigne].nom} ${g.lieu ?? ""}`.trim(); }
}
export const enseigneDe = (g: Garage | null | undefined): IdEnseigne => g?.enseigne ?? "ad";

/** Garages qui prennent ce genre de véhicule. Là où il n'y a aucune concession moto, l'atelier du coin dépanne tout le monde. */
export function garagesPour(garages: readonly Garage[], genre: "moto" | "voiture"): readonly Garage[] {
  const reparent = garages.filter((g) => !estTuning(g)), l = reparent.filter((g) => (enseigneDe(g) === "moto") === (genre === "moto"));
  return l.length ? l : reparent.length ? reparent : garages;
}
/** La Boîte à Fracas prépare autos et motos ; elle n'entretient ni ne répare. */
export const estTuning = (g: Garage | null | undefined) => enseigneDe(g) === "fracas";
/** Tous les ateliers où ce véhicule peut entrer : entretien d'un côté, préparation de l'autre. */
export const ateliersPour = (garages: readonly Garage[], genre: "moto" | "voiture"): readonly Garage[] => [...garagesPour(garages, genre), ...garages.filter((g) => estTuning(g))].filter((g, i, l) => l.indexOf(g) === i);
/** Préparer ici ? Partout au bac à sable, et sur une carte sans préparateur (la piste d'essai) ; ailleurs, seulement chez un préparateur. */
export const preparationIci = (g: Garage | null | undefined, garages: readonly Garage[], bac: boolean) => bac || estTuning(g) || !garages.some(estTuning);
/** Entretenir et réparer ici ? Partout, sauf chez un préparateur en partie normale. */
export const entretienIci = (g: Garage | null | undefined, bac: boolean) => bac || !estTuning(g);

export interface Promotion { texte: string; sur: Partial<Tarifs> }
const PROMOTIONS: Promotion[] = [
  { texte: "−25 % sur les réparations", sur: { reparation: 0.75 } },
  { texte: "−15 % sur les réparations et l'entretien", sur: { reparation: 0.85, entretien: 0.85 } },
  { texte: "−30 % sur l'entretien", sur: { entretien: 0.7 } },
  { texte: "remorquage offert", sur: { remorquage: 0 } },
  { texte: "−20 % sur tout l'atelier", sur: { reparation: 0.8, entretien: 0.8 } },
];
/** Durée d'un créneau : environ deux créneaux sur cinq portent une promotion. */
export const CRENEAU_PROMO = 20 * 60_000;
export function promotionAd(t: number): { promo: Promotion; reste: number } | null {
  const n = Math.floor(t / CRENEAU_PROMO); let h = Math.imul(n ^ 0x5bd1e995, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13;
  const u = h >>> 0;
  return u % 5 < 2 ? { promo: PROMOTIONS[(u >>> 8) % PROMOTIONS.length], reste: (n + 1) * CRENEAU_PROMO - t } : null;
}
/** Coefficients de prix d'une enseigne à l'instant `t` : tarif du réseau, puis promotion du moment (réseau AD seulement). */
export function tarifsDe(e: IdEnseigne, t: number): Tarifs {
  const b = ENSEIGNES[e].tarifs, p = e === "ad" ? promotionAd(t)?.promo.sur ?? {} : {};
  return { reparation: b.reparation * (p.reparation ?? 1), remorquage: b.remorquage * (p.remorquage ?? 1), entretien: b.entretien * (p.entretien ?? 1), pieces: b.pieces * (p.pieces ?? 1) };
}
/** Arrondi à la dizaine d'euros, pour des prix lisibles. */
export const remiser = (prix: number, k: number) => (k === 1 ? prix : Math.round((prix * k) / 10) * 10);
