// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Recherche d'un bruit signalé par le client : essai sur route, écoute et compression. Chaque bruit qu'on entend (`audio/usure.ts`) a sa cause et son travail. Logique pure ; l'affichage est dans `main.ts`. */
import type { Fatigue } from "./audio/usure.ts";
import type { LigneDevis } from "./devis.ts";
import { causePrincipale, usureMoteur, VIE_MOTEUR } from "./surregime.ts";
import { ageMoteur, type Carnet, kmMoteur } from "./usure.ts";

export interface Constat { bruit: string; cause: string; cle: LigneDevis["cle"] }
/** Sous ce niveau, personne n'entend rien. */
export const AUDIBLE = 0.03;
/** Écart entre l'usure du moteur et son âge au-delà duquel l'atelier le dit. */
const ECART = 0.12;
const milliers = (n: number) => n.toLocaleString("fr-FR");

/** Un moteur plus usé que son compteur ne le dit se voit à la compression : l'atelier donne le kilométrage auquel il ressemble. */
export function ageReel(c: Carnet, genre: "voiture" | "moto"): number | null {
  const m = usureMoteur(c), km = kmMoteur(c); if (m - ageMoteur(km, genre) < ECART) return null;
  return Math.max(10_000, Math.round(((m / 0.6) * VIE_MOTEUR[genre]) / 10_000) * 10_000);
}
export function chercherBruits(c: Carnet, genre: "voiture" | "moto", f: Fatigue, tole: Pick<Fatigue, "frotte" | "tole" | "fuite">): Constat[] {
  const l: Constat[] = [], dire = (niveau: number, bruit: string, cause: string, cle: Constat["cle"]) => { if (niveau >= AUDIBLE) l.push({ bruit, cause, cle }); };
  const reel = ageReel(c, genre), motif = causePrincipale(c), age = reel ? `Moteur usé comme à ${milliers(reel)} km, pour ${milliers(Math.round(kmMoteur(c)))} km parcourus` : "", sale = c.use.revision > 1.7 && usureMoteur(c) < 0.55;
  dire(f.bielle, "Cognement sourd à l'accélération", sale ? "Huile à bout : la vidange d'abord" : age || "Bielles fatiguées", sale ? "revision" : "moteur");
  dire(f.moteur, "Cliquetis au ralenti", (f.bielle >= AUDIBLE && !sale ? "Jeu aux soupapes" : age) || (c.use.revision > 1 ? "Jeu aux soupapes, huile trop vieille" : "Jeu aux soupapes, normal à cet âge"), "poussoirs");
  if (l.length && motif && reel) l[0].cause += ` (${motif})`;
  dire(Math.max(f.temoin, f.ferraille), "Crissement au freinage", "Plaquettes finies", "freins");
  dire(f.cloc, "« Cloc » sur les bosses", "Rotules et silentblocs usés", "suspension");
  dire(f.roulement, "Ronronnement qui monte avec la vitesse", "Roulement de roue fatigué", "suspension");
  dire(f.cardan, genre === "moto" ? "Claquement à bas régime" : "Claquement roues braquées", genre === "moto" ? "Chaîne détendue" : "Cardan usé", "transmission");
  dire(f.boite, "Chant qui monte sous les gaz", "Engrenages fatigués", "transmission");
  dire(f.courroie, "Couinement au démarrage", "Courroie détendue", "revision");
  dire(tole.fuite >= AUDIBLE ? 0 : f.fuite, "Souffle haché à l'accélération", "Échappement percé par l'âge", "silencieux");
  dire(f.pneus, "Grondement régulier en roulant", "Pneus usés en dents de scie", "pneus");
  dire(Math.max(tole.frotte, tole.tole, tole.fuite), "Tôle qui bat, frotte ou souffle", "Suite d'un choc", "choc");
  return l;
}
