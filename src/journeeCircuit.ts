// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Journée au circuit avec son propre véhicule, en mode carrière : assurance à la journée, frais de piste après un accident, ateliers du paddock.
 * L'assurance de la route ne vaut jamais sur un circuit. Logique pure ; l'affichage est dans `main.ts`.
 *
 * Repères : barème relevé pour une grande boucle publique (déplacement 150 €, glissière 60,69 € le mètre, support 79 €, voiture de sécurité 82 € par
 * demi-heure, hors TVA à 19 %) ; assurance à la journée dès 45 € pour les tiers et 80 € pour les dommages, 250 à 500 € pour une sportive, franchise
 * de 8 à 15 % de la valeur, plafond de 10 000 € par accident pour les installations. Entre participants, le droit commun s'applique : le fautif paie.
 */
import type { IdEnseigne } from "./enseignes.ts";
import type { Garantie } from "./valeur.ts";

export type Couverture = "aucune" | "tiers" | "dommages";
export const COUVERTURES: Record<Couverture, { nom: string; dire: readonly string[] }> = {
  aucune: { nom: "Sans assurance", dire: ["Glissières, autres véhicules, le vôtre : tout est à votre charge"] },
  tiers: { nom: "Responsabilité", dire: ["Glissières et dégâts aux autres couverts jusqu'à 10 000 € par accident", "Votre véhicule reste à votre charge"] },
  dommages: { nom: "Tous dommages", dire: ["Glissières, autres véhicules et dépannage compris", "Votre véhicule aussi, avec une franchise"] },
};
export const LISTE_COUVERTURES = Object.keys(COUVERTURES) as Couverture[];
export const estCouverture = (x: unknown): x is Couverture => typeof x === "string" && Object.hasOwn(COUVERTURES, x);
/** Plafond par accident pour ce qui est dû aux autres et au circuit. */
export const PLAFOND_TIERS = 10_000;
const cinq = (x: number) => Math.round(x / 5) * 5;
/** Prix de la journée selon la valeur du véhicule. */
export const prixCouverture = (c: Couverture, valeur: number) => (c === "aucune" ? 0 : c === "tiers" ? 45 : cinq(Math.min(1200, 80 + valeur * 0.004)));

/** Tour de la grande boucle publique, €, relevé pour 2027 : du lundi au jeudi, puis du vendredi au dimanche. Le jour est celui du joueur. */
export const PRIX_TOUR = { semaine: 30, weekend: 40 } as const;
export const prixTour = (j: Date) => (j.getDay() === 0 || j.getDay() >= 5 ? PRIX_TOUR.weekend : PRIX_TOUR.semaine);

const RIEN: Garantie = { fixe: 0, part: 0, reste: 1 };
/** Ce qui reste à payer sur les réparations de son propre véhicule. */
export const garantieCircuit = (c: Couverture): Garantie => (c === "dommages" ? { fixe: 500, part: 0.08, reste: 0 } : RIEN);
export const franchiseCircuit = (valeur: number) => Math.round((500 + valeur * 0.08) / 10) * 10;

/** Barème du circuit, hors TVA. */
export const FRAIS = { deplacement: 150, metre: 60.69, support: 79, securite: 82, tva: 1.19 } as const;
/** Longueur d'un élément de glissière, m : on remplace des éléments entiers. */
export const ELEMENT = 4;
/** En dessous de cette vitesse d'impact (m/s), la glissière est rayée, pas pliée. */
export const PLIE = 4;
/** Un accident est clos quand plus rien n'a été touché pendant ce temps, s. */
export const CLOTURE = 6;

export interface FactureCircuit { metres: number; glissieres: number; autrui: number; total: number; aPayer: number }
/** Accident en cours : éléments de glissière pliés et dégâts causés aux autres, facturés ensemble une fois terminé. */
export class AccidentPiste {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private elements = new Set<string>(); private autres = new Map<unknown, number>(); private t = 0;
  get ouvert() { return this.elements.size > 0 || this.autres.size > 0; }
  /** Choc contre une glissière : l'élément touché, et ses voisins si l'on tape fort. */
  glissiere(x: number, z: number, vn: number, tx = 1, tz = 0) {
    if (vn < PLIE) return; this.t = 0; const n = vn < 12 ? 0 : vn < 20 ? 1 : 2;
    for (let k = -n; k <= n; k++) this.elements.add(`${Math.round((x + tx * k * ELEMENT) / ELEMENT)},${Math.round((z + tz * k * ELEMENT) / ELEMENT)}`);
  }
  /** Dégâts d'un autre véhicule, déjà réduits à la part du joueur ; les chocs suivants du même accident ne s'ajoutent pas. */
  autrui(qui: unknown, cout: number) { if (cout <= 0) return; this.t = 0; this.autres.set(qui, Math.max(this.autres.get(qui) ?? 0, cout)); }
  oublier() { this.elements.clear(); this.autres.clear(); this.t = 0; }
  /** Facture de l'accident en cours, sans le clore. */
  apercu(c: Couverture): FactureCircuit | null { return this.ouvert ? facturer(this.elements.size, [...this.autres.values()].reduce((a, b) => a + b, 0), c) : null; }
  /** Rend la facture quand l'accident est clos. */
  suivre(dt: number, c: Couverture): FactureCircuit | null {
    if (!this.ouvert || (this.t += dt) < CLOTURE) return null;
    const f = this.apercu(c); this.oublier(); return f;
  }
}
export function facturer(elements: number, autrui: number, c: Couverture): FactureCircuit {
  const metres = elements * ELEMENT, glissieres = elements ? Math.round((FRAIS.deplacement + metres * FRAIS.metre + elements * FRAIS.support + FRAIS.securite) * FRAIS.tva) : 0, total = glissieres + Math.round(autrui);
  return { metres, glissieres, autrui: Math.round(autrui), total, aPayer: c === "aucune" ? total : Math.max(0, total - PLAFOND_TIERS) };
}

/** Sur place, sans réparer : moins cher que sur la route, la dépanneuse attend au bord de la piste. */
export const DEPANNAGE_CIRCUIT = { piste: 40, stands: 120 } as const;
/** Carburant et recharge au paddock, un peu plus chers qu'en ville. */
export const PLEIN_PADDOCK = 1.1;
/** Ateliers présents au paddock ; jamais le premier réseau, absent des circuits. */
export const ATELIERS_PADDOCK: Record<"voiture" | "moto", readonly { id: IdEnseigne; role: string }[]> = {
  voiture: [{ id: "virage", role: "Trains roulants, freins et pneus de piste" }, { id: "boulon", role: "Mécanique et carrosserie" }, { id: "bielle", role: "Anciennes et modernes" }],
  moto: [{ id: "moto", role: "Motos de toutes marques" }, { id: "stands", role: "Mécanique et carrosserie" }],
};
