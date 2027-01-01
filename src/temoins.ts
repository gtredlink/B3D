// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Témoins des aides à la conduite, dans l'esprit d'un combiné : pictogramme lumineux et couleur du code usuel (rouge : agir tout de suite,
 * orange : une aide s'efface ou demande quelque chose, vert : elle est en service, blanc : simple information). Dessins faits pour le jeu.
 */
import type { Voyant } from "./pannes.ts";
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
export const svgTemoin = (t: Temoin) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${DESSINS[t]}</svg>`;

/** Voyants de panne, sous la mini-carte : dessins du jeu, dans les codes usuels. */
const PANNES: Record<Voyant, string> = {
  moteur: '<path d="M6 10h2.5l1.6-2.4h5.4V10h2.2l1.3 1.6v5.2h-2.4l-1.4 1.8H9.4L7.4 16.4H6z"/><path d="M12.6 7.6V5.4M10.2 5.4H15M3.6 10.4v5.4M3.6 13.2H6M21 11.4v5.4"/>',
  freins: '<circle cx="12" cy="12" r="6.2"/><path d="M4.6 5.6a9.8 9.8 0 0 0 0 12.8M19.4 5.6a9.8 9.8 0 0 1 0 12.8M12 8.6v4.2M12 15.4v.1"/>',
  pneus: '<path d="M7.4 4.6c-3.4 3.6-3.4 9.8 0 13.4h9.2c3.4-3.6 3.4-9.8 0-13.4"/><path d="M8.6 18v2M12 18v2M15.4 18v2M12 7.4v5M12 15v.1"/>',
  abs: '<circle cx="12" cy="12" r="6.6"/><path d="M4 5.4a10.4 10.4 0 0 0 0 13.2M20 5.4a10.4 10.4 0 0 1 0 13.2"/><text x="12" y="14.2" text-anchor="middle" font-size="6" font-weight="800" fill="currentColor" stroke="none">ABS</text>',
  motricite: '<path d="M7 11.6V9l1.4-3.4h7.2L17 9v2.6z"/><path d="M8.6 11.6v1.6M15.4 11.6v1.6M8 15c2.6 1.4-2.4 3 0 5.4M16 15c2.6 1.4-2.4 3 0 5.4"/>',
  entretien: '<path d="M20.4 6.6a5.2 5.2 0 0 1-6.9 6.5l-6.7 6.8a2.1 2.1 0 0 1-3-3l6.8-6.7a5.2 5.2 0 0 1 6.5-6.9l-3 3 .5 2.8 2.8.5z" fill="currentColor" stroke-width="1"/>',
  regulateur: DESSINS.regulateur, camera: DESSINS.voie,
};
export const svgVoyant = (k: Voyant) => svgTemoin("choc").replace(DESSINS.choc, PANNES[k]);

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
