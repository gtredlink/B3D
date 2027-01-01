// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Aides à la conduite sans passer par le menu : un petit bouton sous la mini-carte qui se déplie en une rangée d'interrupteurs.
 * Il lit et écrit les mêmes réglages que le menu (`Aides`), et se referme seul.
 */
import { AIDES_EQUIPEMENT, type Aides } from "./physique/aides.ts";
import { type AideCran, direCran } from "./physique/crans.ts";
import { t } from "./langues.ts";
import type { Vehicule } from "./physique/vehicule.ts";

export type AidePanneau = "abs" | "antipatinage" | "cabrage" | "stabilite";
/** Sans appui pendant ce temps, le panneau se referme (ms). */
export const FERMETURE_AIDES = 6000;

/** Ce que le panneau montre pour ce véhicule : chaque aide, coupée ou non, et absente du modèle quand l'équipement d'origine est demandé. */
export function etatAides(v: Vehicule, aides: Aides): { aide: AidePanneau; active: boolean; absente: boolean; cran: string }[] {
  const liste: AidePanneau[] = v.genre === "moto" ? ["abs", "antipatinage", "cabrage"] : ["abs", "antipatinage", "stabilite"];
  return liste.map((aide) => { const absente = aides.origine && !AIDES_EQUIPEMENT[aide]!(v); const active = aides[aide] && !absente; return { aide, absente, active, cran: active && aide !== "abs" ? direCran(aides, aide as AideCran, v.genre, v.fiche.id) : "" }; });
}

const svg = (dessin: string) => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${dessin}</svg>`;
const BOUCLIER = svg('<path d="M12 3l8 3v6c0 4.500-3.500 7.500-8 9-4.500-1.500-8-4.500-8-9V6z"/><path d="M8.5 12l2.500 2.500 4.500-5"/>');
const BOUTONS: Record<AidePanneau, { mot: string; dessin: string }> = {
  abs: { mot: "ABS", dessin: svg('<circle cx="12" cy="12" r="6.500"/><circle cx="12" cy="12" r="1.500"/><path d="M4 5a10 10 0 0 0 0 14M20 5a10 10 0 0 1 0 14"/>') },
  antipatinage: { mot: "Antipatinage", dessin: svg('<circle cx="15" cy="10" r="6.500"/><circle cx="15" cy="10" r="1.500"/><path d="M2 20h13M3 15.500h4M2 11h3"/>') },
  cabrage: { mot: "Anti-wheeling", dessin: svg('<circle cx="6.500" cy="17" r="3.500"/><circle cx="17" cy="9.500" r="3.500"/><path d="M6.500 17l5-7 5.500-.5M2 21.500h20M21 14.500v4M19.500 17l1.500 1.500 1.500-1.500"/>') },
  stabilite: { mot: "Antidérapage", dessin: svg('<path d="M6 11l2-5h8l2 5v4H6z"/><path d="M8 15v2M16 15v2M6 19c2 1.500-1 2.500 1 3M16 19c2 1.500-1 2.500 1 3"/>') },
};

export class PanneauAides {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private el: HTMLElement;
  private tete: HTMLButtonElement;
  private boutons = {} as Record<AidePanneau, HTMLButtonElement>;
  private ouvert = false;
  private echeance = 0;
  private etat = "";
  private place = 0;

  /** `appui` : aide touchée (absente ou non). `placer` : remet le panneau et les messages à leur place sous la mini-carte. */
  private placer: () => void;

  constructor(parent: HTMLElement, appui: (a: AidePanneau) => void, placer: () => void) {
    this.placer = placer;
    this.el = document.createElement("div"); this.el.id = "panneau-aides"; this.el.hidden = true;
    const creer = (dedans: string, f: () => void) => {
      const x = document.createElement("button"); x.type = "button"; x.innerHTML = dedans; let traite = false;
      const agir = () => { this.echeance = performance.now() + FERMETURE_AIDES; f(); };
      // Au doigt posé, comme le reste des commandes ; le clic sert au clavier.
      x.addEventListener("pointerdown", (e) => { e.preventDefault(); traite = true; agir(); });
      x.addEventListener("click", () => { if (traite) traite = false; else agir(); });
      // Entrée et Espace restent au bouton : la conduite ne les reçoit pas.
      x.addEventListener("keydown", (e) => { if (e.code === "Enter" || e.code === "Space") e.stopPropagation(); });
      this.el.append(x); return x;
    };
    this.tete = creer(`${BOUCLIER}<i aria-hidden="true"></i>`, () => this.ouvrir(!this.ouvert));
    this.tete.className = "aides-tete"; this.tete.setAttribute("aria-label", "Aides à la conduite"); this.tete.title = "Aides à la conduite"; this.tete.setAttribute("aria-expanded", "false");
    for (const a of Object.keys(BOUTONS) as AidePanneau[]) this.boutons[a] = creer(`${BOUTONS[a].dessin}<span>${BOUTONS[a].mot}</span>`, () => appui(a));
    parent.append(this.el);
  }

  private ouvrir(oui: boolean) {
    this.ouvert = oui; this.etat = ""; this.tete.setAttribute("aria-expanded", String(oui)); this.el.classList.toggle("ouvert", oui);
    if (!oui && this.el.contains(document.activeElement) && document.activeElement !== this.tete) this.tete.focus();
  }

  /** À chaque image ; la page n'est touchée que si quelque chose a changé. `cache` : menu, grande carte ou vue libre. */
  suivre(v: Vehicule, aides: Aides, cache: boolean) {
    const ici = performance.now();
    if (this.ouvert && (cache || ici > this.echeance)) this.ouvrir(false);
    const liste = etatAides(v, aides);
    const etat = cache ? "-" : `${this.ouvert}|${liste.map((a) => `${a.aide}${+a.active}${+a.absente}${a.cran}`).join()}`;
    if (etat !== this.etat) {
      this.etat = etat; this.place = 0; this.el.hidden = cache;
      this.el.classList.toggle("coupee", liste.some((a) => !a.active && !a.absente));
      for (const [nom, b] of Object.entries(this.boutons)) {
        const a = liste.find((x) => x.aide === nom); b.hidden = !this.ouvert || !a; if (!a) continue;
        b.classList.toggle("absente", a.absente); b.querySelector("span")!.textContent = `${t(BOUTONS[a.aide].mot)}${a.cran ? ` ${t(a.cran)}` : ""}`; b.setAttribute("aria-pressed", String(a.active)); b.setAttribute("aria-disabled", String(a.absente));
      }
    }
    // La mini-carte et les lignes dessous changent sans prévenir : la place est revue deux fois par seconde.
    if (ici > this.place) { this.place = ici + 500; this.placer(); }
  }
}
