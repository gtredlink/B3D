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
// Lue avant tout dessin ; un second fil la reçoit par message (`usineOuvrier.ts`).
if (typeof document !== "undefined") try { definirCharte(localStorage.getItem(CLE_CHARTE)); } catch { /* stockage refusé */ }
