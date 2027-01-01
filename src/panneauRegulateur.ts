// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Boutons du régulateur, à droite, juste au-dessus de ceux de l'énergie. Éteint : un seul bouton, et la vitesse à reprendre s'il y en a une.
 * Actif : la consigne, moins, plus et, pour l'adaptatif, la distance. Rien du tout sur un véhicule qui n'en a pas.
 */
import type { EtatVoie } from "./physique/maintienVoie.ts";
import { ECARTS, type Regulateur } from "./physique/regulateur.ts";

export type BoutonRegul = "regul" | "moins" | "plus" | "reprise" | "ecart" | "voie" | "autonome" | "allure";
/** Conduite autonome : pas d'option, à l'arrêt, en marche, ou qui réclame l'attention. */
export type EtatBoutonAuto = "absent" | "eteint" | "actif" | "alerte";
const VOLANT = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="8"/><circle cx="10" cy="10" r="1.8"/><path d="M2.2 9.2c2.5-1.2 4.5-1.4 6-.4M17.8 9.2c-2.5-1.2-4.5-1.4-6-.4M10 12v6"/></svg>`;
const LIGNES = `<svg viewBox="0 0 26 16" width="26" height="16" aria-hidden="true"><path class="g" d="M7 1L2 15"/><path class="d" d="M19 1l5 14"/><path d="M10 12V9l1.5-3h3L16 9v3z"/></svg>`;
const CADRAN = `<svg viewBox="0 0 22 16" width="22" height="16" aria-hidden="true"><path d="M3 14a8 8 0 1 1 16 0"/><path d="M11 13l4-5"/><path d="M1.5 3.5l3 1.5-1 -3"/></svg>`;
const DISTANCE = `<svg viewBox="0 0 30 16" width="30" height="16" aria-hidden="true"><path class="auto" d="M2 12V8l2-4h6l2 4v4z"/><path class="t1" d="M16 5v7"/><path class="t2" d="M21 5v7"/><path class="t3" d="M26 5v7"/></svg>`;

export class PanneauRegulateur {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private sens = 0; private bref = 0;
  /** Bouton + ou − tenu sous le doigt : 1, −1 ou 0. Un appui plus court qu'une image compte quand même. */
  lireSens() { const s = this.sens || this.bref; this.bref = 0; return s; }
  private el: HTMLElement;
  private boutons: Record<BoutonRegul, HTMLButtonElement>;
  private nombre: HTMLElement;
  private etat = "";
  private touches: Record<BoutonRegul, string> = { regul: "", moins: "", plus: "", reprise: "", ecart: "", voie: "", autonome: "", allure: "" };

  constructor(parent: HTMLElement, appui: (b: "regul" | "reprise" | "ecart" | "voie" | "autonome" | "allure") => void) {
    this.el = document.createElement("div"); this.el.id = "regul"; this.el.hidden = true;
    const creer = (b: BoutonRegul, html: string) => {
      const x = document.createElement("button"); x.type = "button"; x.dataset.b = b; x.innerHTML = html; let traite = false;
      if (b === "plus" || b === "moins") {
        const s = b === "plus" ? 1 : -1, fin = () => { if (this.sens === s) this.sens = 0; };
        x.addEventListener("pointerdown", (e) => { e.preventDefault(); x.setPointerCapture?.(e.pointerId); this.sens = this.bref = s; });
        for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) x.addEventListener(n, fin);
      } else {
        x.addEventListener("pointerdown", (e) => { e.preventDefault(); traite = true; appui(b); });
        x.addEventListener("click", () => { if (traite) traite = false; else appui(b); });
      }
      this.el.append(x); return x;
    };
    this.boutons = { voie: creer("voie", LIGNES), ecart: creer("ecart", DISTANCE), reprise: creer("reprise", ""), moins: creer("moins", "−"), plus: creer("plus", "+"), regul: creer("regul", `${CADRAN}<b></b>`), allure: creer("allure", ""), autonome: creer("autonome", VOLANT) };
    this.nombre = this.boutons.regul.querySelector("b")!;
    parent.append(this.el);
  }
  nommerTouches(t: Record<BoutonRegul, string>) { this.touches = t; this.etat = ""; }

  /** À chaque image ; la page n'est touchée que si quelque chose a changé. */
  suivre(r: Regulateur, moto: boolean, voie: EtatVoie = "absent", mains = false, auto: EtatBoutonAuto = "absent", allure = { nom: "", court: "" }) {
    const etat = auto + allure.court + (r.present ? `${voie}${mains}${moto}${r.actif}${r.consigne}${r.ecart}${Boolean(r.devant)}${r.alerte}${r.arrete}${r.adaptatif}` : "-");
    if (etat === this.etat) return;
    this.etat = etat; this.el.hidden = !r.present && auto === "absent"; if (this.el.hidden) { this.sens = 0; return; }
    // En conduite autonome, le volant est seul : les autres aides attendent leur tour.
    const seul = auto === "actif" || auto === "alerte";
    this.el.className = `${moto ? "moto" : "voiture"}${r.actif && !seul ? " actif" : ""}${r.devant ? " suit" : ""}${r.alerte && !seul ? " alerte" : ""}`; this.el.dataset.ecart = String(r.ecart + 1); this.el.dataset.voie = mains ? "mains" : voie; this.el.dataset.auto = auto;
    const poser = (b: BoutonRegul, montre: boolean, titre: string) => {
      const x = this.boutons[b]; x.hidden = !montre; x.title = this.touches[b] ? `${titre} (${this.touches[b]})` : titre; x.setAttribute("aria-label", titre);
      if (!montre && (b === "plus" || b === "moins")) this.sens = 0;
    };
    poser("regul", r.present && !seul, r.actif ? "Couper le régulateur" : "Tenir cette allure");
    poser("autonome", auto !== "absent", seul ? "Couper la conduite autonome" : "Conduite autonome supervisée"); this.boutons.autonome.setAttribute("aria-pressed", String(seul));
    poser("moins", r.actif && !seul, "Consigne plus basse"); poser("plus", r.actif && !seul, "Consigne plus haute");
    poser("reprise", !seul && (r.arrete || (!r.actif && r.consigne > 0)), "Reprendre la vitesse");
    poser("ecart", !seul && r.actif && r.adaptatif, ECARTS[r.ecart].nom);
    poser("voie", !seul && voie !== "absent", voie === "coupe" ? "Activer le maintien de voie" : "Couper le maintien de voie"); this.boutons.voie.setAttribute("aria-pressed", String(voie !== "coupe"));
    poser("allure", auto !== "absent" && allure.court !== "" && seul, "Changer d'allure"); this.boutons.allure.textContent = allure.court;
    this.nombre.textContent = r.actif ? String(r.consigne) : ""; this.boutons.reprise.textContent = r.arrete ? "GO" : `↺ ${r.consigne}`;
  }
}
