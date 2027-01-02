// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Flotte des services de secours : quel véhicule vient selon la gravité. Grosse intervention : le camion, tout de suite. Petite : un véhicule léger peut suffire.
 * Fiches tirées du catalogue ; livrées génériques, aucun insigne réel.
 */
import { VOITURES_SECOURS } from "./voituresSecours.ts";
import { fichePolice, parcPolice } from "./voituresPolice.ts";
import { type FicheVoiture, voitureParId } from "./voitures.ts";

export type ServiceBleu = "police" | "pompiers" | "ambulance";
const leger = (id: string, nom: string, base: string, service: "pompier" | "ambulance", couleur: number): FicheVoiture => {
  const f = voitureParId(base); return { ...f, id, nom, visuel: { ...f.visuel, couleur, jantes: 0x9aa2ab, service, signature: f.visuel.signature ?? base } };
};
const ROUGE = 0xb8141c, BLANC = 0xf2f4f5;
const batir = () => {
  const ambulance = VOITURES_SECOURS.find((f) => f.id === "ambulance")!;
  return [
    { ...ambulance, id: "secours_vsav", nom: "Ambulance des pompiers", visuel: { ...ambulance.visuel, couleur: ROUGE } },
    leger("secours_citadine", "Citadine des pompiers", "luciole", "pompier", ROUGE), leger("secours_fourgonnette", "Fourgonnette des pompiers", "facteur", "pompier", ROUGE), leger("secours_tout_chemin", "Tout-chemin des pompiers", "plai", "pompier", ROUGE),
    leger("secours_medecin", "Voiture du médecin", "versant", "ambulance", BLANC), leger("secours_medecin_suv", "Voiture du médecin", "massif", "ambulance", BLANC),
  ];
};
let flotte: FicheVoiture[] | null = null;
export const flotteSecours = (): readonly FicheVoiture[] => (flotte ??= batir());
export const ficheSecours = (id: string): FicheVoiture | undefined => (id.startsWith("secours_") ? flotteSecours().find((f) => f.id === id) : id.startsWith("police_") ? fichePolice(id) : VOITURES_SECOURS.find((f) => f.id === id));

type Tirage = readonly (readonly [string, number])[];
/** Parts de chaque modèle, sur 1. */
const POLICE: Tirage = [["police_suv", 0.28], ["police_compact", 0.24], ["police_berline", 0.2], ["police_citadine", 0.14], ["police_fourgonnette", 0.14]];
const GENDARMERIE: Tirage = [["police_suv_gend", 0.3], ["police_tout_chemin", 0.3], ["police_berline_gend", 0.2], ["police_fourgonnette_gend", 0.2]];
const POMPIERS: Tirage = [["secours_vsav", 0.6], ["secours_fourgonnette", 0.16], ["secours_tout_chemin", 0.12], ["secours_citadine", 0.12]];
const MEDECINS: Tirage = [["ambulance", 0.65], ["secours_medecin", 0.2], ["secours_medecin_suv", 0.15]];
const choisir = (t: Tirage, x: number) => { let c = 0; for (const [id, p] of t) if (x < (c += p)) return id; return t[t.length - 1][0]; };
/** Le véhicule envoyé. `gros` : feu, plusieurs voitures violemment touchées ou carambolage. `x` : tirage entre 0 et 1, lié à l'accident, pour ne rien changer au reste du hasard. */
export function enginPour(q: ServiceBleu, o: { gros: boolean; gendarmerie?: boolean }, x: number): string {
  if (q === "police") return choisir(o.gendarmerie ? GENDARMERIE : POLICE, x);
  if (o.gros) return q === "pompiers" ? "fpt" : "ambulance";
  return choisir(q === "pompiers" ? POMPIERS : MEDECINS, x);
}
/** Véhicule léger : ni brancard ni lance, l'équipe soigne sur place. */
export const estLeger = (id: string) => id.startsWith("secours_") && id !== "secours_vsav";
/** Cotes de l'engin : nom lu par le joueur qui le percute, gabarit, masse armée, allure par rapport au flot. */
export function cotesDe(id: string): { nom: string; L: number; l: number; m: number; vite: number } {
  const f = ficheSecours(id) ?? parcPolice().suv, police = id.startsWith("police_"), lourd = f.masse > 2500;
  const nom = police ? (/_gend$|tout_chemin/.test(id) ? "une voiture de gendarmerie" : "une voiture de police") : id === "fpt" ? "un camion de pompiers" : id === "ambulance" ? "une ambulance" : id === "secours_vsav" ? "une ambulance des pompiers" : id.startsWith("secours_medecin") ? "la voiture du médecin" : "un véhicule des pompiers";
  return { nom, L: f.longueur, l: f.largeur, m: f.masse + (lourd ? 0 : 200), vite: police ? 1.25 : id === "fpt" ? 1.05 : lourd ? 1.15 : 1.2 };
}
