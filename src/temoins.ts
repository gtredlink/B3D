/**
 * Témoins des aides à la conduite, dans l'esprit d'un combiné : pictogramme lumineux et couleur du code usuel (rouge : agir tout de suite,
 * orange : une aide s'efface ou demande quelque chose, vert : elle est en service, blanc : simple information). Dessins faits pour le jeu.
 */
import type { Vehicule } from "./physique/vehicule.ts";

export type Temoin = "choc" | "volant" | "voie" | "regulateur";
export type Niveau = "rouge" | "orange" | "vert" | "blanc";
const AUTO = '<path d="M5 19v-5l2-5h10l2 5v5z"/><path d="M6.5 14h11M7.5 16.7h1.5M15 16.7h1.5M6.5 19v1.6M17.5 19v1.6"/>';
const DESSINS: Record<Temoin, string> = {
  choc: `${AUTO}<path d="M12 6.4V2.2M7.6 6.4 5.4 3M16.4 6.4 18.6 3"/>`,
  volant: '<circle cx="12" cy="11" r="7.6"/><circle cx="12" cy="11" r="1.9"/><path d="M4.6 10.2h5.6M13.8 10.2h5.6M12 13v5.4"/><path d="M2.6 21.4c-.6-3 .2-6 1.6-8M21.4 21.4c.6-3-.2-6-1.6-8" stroke-width="2.6"/>',
  voie: '<path d="M4.4 3 1.6 21M19.6 3l2.8 18" stroke-dasharray="4.2 2.6"/><path d="M7.4 18v-4l1.5-4h6.2l1.5 4v4z"/><path d="M8.6 14h6.8"/>',
  regulateur: '<path d="M4.2 18.4a9 9 0 1 1 15.6 0"/><path d="m12 14 4.4-4.6"/><path d="M6 13H4.6M7.8 8.4l-1-1M12 6.6V5.2M19.4 13H18"/><path d="m21.8 4.2-3 .2 1.6 2.6z" fill="currentColor"/>',
};
export const TEMOINS = Object.keys(DESSINS) as Temoin[];
export const svgTemoin = (t: Temoin) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${DESSINS[t]}</svg>`;

/** Écrit le message, avec son témoin s'il vient d'une aide à la conduite. */
export function ecrireMessage(m: HTMLElement, texte: string, temoin?: Temoin, niveau: Niveau = "blanc") {
  m.className = m.classList.contains("vu") ? "vu" : "";
  if (!temoin) { m.textContent = texte; return; }
  m.classList.add("temoin", niveau); m.innerHTML = svgTemoin(temoin);
  const s = document.createElement("span"); s.textContent = texte; m.append(s);
}

export interface TemoinAide { nom: "ABS" | "ESP" | "TC"; etat: "agit" | "veille" | "coupe" | "absent"; allume: boolean }
type Aidee = Pick<Vehicule, "genre" | "abs" | "tc" | "esp" | "absActif" | "tcActif" | "stabActive" | "aides" | "electronique">;
const vus = { ABS: -1e9, ESP: -1e9, TC: -1e9 }; let dernier: unknown = null;
/** État des témoins ABS, ESP et TC. Une intervention, même très brève, fait clignoter le sien au moins une demi-seconde. */
export function temoinsAides(m: Aidee, ms: number): TemoinAide[] {
  if (dernier !== m) { dernier = m; vus.ABS = vus.ESP = vus.TC = -1e9; }
  const l: [TemoinAide["nom"], boolean, boolean, boolean, boolean][] = [["ABS", m.abs, m.absActif > 0.05, m.aides.abs, m.electronique.abs]];
  if (m.genre === "voiture") l.push(["ESP", Boolean(m.esp), (m.stabActive ?? 0) > 0.08, m.aides.stabilite, m.electronique.esp]);
  l.push(["TC", m.tc, m.tcActif > 0.08, m.aides.antipatinage, m.electronique.tc]);
  return l.map(([nom, marche, agit, voulu, monte]) => {
    if (agit) vus[nom] = ms;
    const etat = m.aides.origine && !monte ? "absent" : !voulu ? "coupe" : ms - vus[nom] < 500 && (marche || agit) ? "agit" : marche ? "veille" : "coupe";
    return { nom, etat, allume: etat === "agit" && Math.floor(ms / 110) % 2 === 0 };
  });
}
