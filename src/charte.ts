// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Charte du premier réseau de garages : BD (Bielles & Distribution) par défaut, ou AD, gardée en réserve. Le code et les textes sont écrits pour BD ; `reseau` les convertit. */
export type Charte = "bd" | "ad";
export const CLE_CHARTE = "b3d.charte";
let active: Charte = "bd";
export const charte = (): Charte => active;
export const definirCharte = (c: unknown) => { active = c === "ad" ? "ad" : "bd"; };
/** Texte écrit pour BD, rendu au nom du réseau affiché. */
export const reseau = (s: string) => (active === "ad" ? s.replace(/(?<!\p{L})BD(?!\p{L})/gu, "AD") : s);
export const DEVISES: Record<Charte, string> = { bd: "C'est carré !", ad: "C'est sûr" };
/** Véhicules aux couleurs du réseau : leur photo dépend de la charte. */
const HABILLES = new Set(["emissaire", "emissaire_elec", "musette"]);
export const cheminMiniature = (genre: string, id: string) => `miniatures/${genre}/${active === "ad" && HABILLES.has(id) ? "ad/" : ""}${id}.webp`;
/** Appuis sur « BD » qui font apparaître l'autre charte, et délai entre deux (ms). */
const APPUIS = 7, DELAI = 1500;
export class AppuisSecrets { private n = 0; private t = -Infinity; appuyer(t: number): boolean { this.n = t - this.t < DELAI ? this.n + 1 : 1; this.t = t; return this.n >= APPUIS; } }
interface Stockage { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
/** Le choix ne vaut que pour le rechargement qui suit : au lancement d'après, le jeu est de nouveau en BD. */
export const demanderCharte = (s: Stockage, c: Charte) => s.setItem(CLE_CHARTE, c);
export function reprendreCharte(s: Stockage) { definirCharte(s.getItem(CLE_CHARTE)); s.removeItem(CLE_CHARTE); }
// Lue avant tout dessin ; un second fil la reçoit par message (`usineOuvrier.ts`).
if (typeof document !== "undefined") try { reprendreCharte(sessionStorage); localStorage.removeItem(CLE_CHARTE); } catch { /* stockage refusé */ }
