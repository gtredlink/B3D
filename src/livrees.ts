// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Livrées de service posées à l'atelier : taxi, ambulance, pompiers. Règles pures : quelles voitures y ont droit, prix, teintes et équipement.
 * Croix et bandes sont génériques, sans aucun emblème officiel.
 */
import type { FicheVoiture, StyleCarrosserie } from "./voitures.ts";
import type { Secours } from "./voituresSecours.ts";

export type Service = "taxi" | "ambulance" | "pompier";
export interface LivreeService { nom: string; prix: number; couleur: number; bande: number; filet: number; jantes: number; carrosseries: readonly StyleCarrosserie[]; /** Longueur minimale, m : de quoi asseoir ou allonger quelqu'un. */ long: number }
export const SERVICES: Record<Service, LivreeService> = {
  taxi: { nom: "Taxi", prix: 900, couleur: 0xf0b90b, bande: 0x17181b, filet: 0xf0b90b, jantes: 0xb4bcc8, carrosseries: ["berline", "break", "monospace", "suv", "compacte"], long: 4.2 },
  ambulance: { nom: "Ambulance", prix: 1800, couleur: 0xf2f4f5, bande: 0x1f4fb0, filet: 0xe3dc2a, jantes: 0xb4bcc8, carrosseries: ["fourgon", "break", "monospace"], long: 4.2 },
  pompier: { nom: "Pompiers", prix: 1800, couleur: 0xb8141c, bande: 0xf2f1ea, filet: 0xe3dc2a, jantes: 0xb4bcc8, carrosseries: ["fourgon", "suv", "4x4", "pickup"], long: 3.4 },
};
/** Livrées permises sur cette voiture. Un véhicule de secours ou un taxi d'origine porte déjà la sienne. */
export function servicesDe(f: FicheVoiture): Service[] {
  if (f.secours || f.bus) return [];
  return (Object.keys(SERVICES) as Service[]).filter((s) => {
    const r = SERVICES[s]; if (!r.carrosseries.includes(f.visuel.carrosserie) || f.longueur < r.long) return false;
    return s !== "taxi" || (!f.visuel.taxi && (f.passagers ?? 4) >= 4 && f.categorie !== "Classique");
  });
}
/** Petite réserve d'eau d'un véhicule léger aux couleurs des pompiers : de quoi traiter un feu simple. */
const LEGER: Secours = { role: "urbain", eau: 400, debit: 700, portee: 34 }, SANITAIRE: Secours = { role: "ambulance", eau: 0, debit: 0, portee: 0 };
/** Équipement de secours d'une fiche : celui d'origine, ou celui que donne la livrée. */
export function equipementDe(f: FicheVoiture): Secours | null {
  return f.secours ?? (f.visuel.service === "ambulance" ? SANITAIRE : f.visuel.service === "pompier" ? LEGER : null);
}
/** Cette voiture suffit-elle à l'intervention ? Le véhicule prévu, une ambulance maison, ou un véhicule léger pour un feu simple. */
export function convient(f: FicheVoiture, m: { vehicule: string; niveau: number }): boolean {
  return f.id === m.vehicule || (m.vehicule === "ambulance" ? f.visuel.service === "ambulance" : f.visuel.service === "pompier" && m.niveau === 1);
}
