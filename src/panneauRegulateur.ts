/**
 * Boutons du régulateur, à droite, juste au-dessus de ceux de l'énergie. Éteint : un seul bouton, et la vitesse à reprendre s'il y en a une.
 * Actif : la consigne, moins, plus et, pour l'adaptatif, la distance. Rien du tout sur un véhicule qui n'en a pas.
 */
import type { EtatVoie } from "./physique/maintienVoie.ts";
import { ECARTS, type Regulateur } from "./physique/regulateur.ts";

export type BoutonRegul = "regul" | "moins" | "plus" | "reprise" | "ecart" | "voie";
const LIGNES = `<svg viewBox="0 0 26 16" width="26" height="16" aria-hidden="true"><path class="g" d="M7 1L2 15"/><path class="d" d="M19 1l5 14"/><path d="M10 12V9l1.5-3h3L16 9v3z"/></svg>`;
const CADRAN = `<svg viewBox="0 0 22 16" width="22" height="16" aria-hidden="true"><path d="M3 14a8 8 0 1 1 16 0"/><path d="M11 13l4-5"/><path d="M1.5 3.5l3 1.5-1 -3"/></svg>`;
const DISTANCE = `<svg viewBox="0 0 30 16" width="30" height="16" aria-hidden="true"><path class="auto" d="M2 12V8l2-4h6l2 4v4z"/><path class="t1" d="M16 5v7"/><path class="t2" d="M21 5v7"/><path class="t3" d="M26 5v7"/></svg>`;

export class PanneauRegulateur {
  private sens = 0; private bref = 0;
  /** Bouton + ou − tenu sous le doigt : 1, −1 ou 0. Un appui plus court qu'une image compte quand même. */
  lireSens() { const s = this.sens || this.bref; this.bref = 0; return s; }
  private el: HTMLElement;
  private boutons: Record<BoutonRegul, HTMLButtonElement>;
  private nombre: HTMLElement;
  private etat = "";
  private touches: Record<BoutonRegul, string> = { regul: "", moins: "", plus: "", reprise: "", ecart: "", voie: "" };

  constructor(parent: HTMLElement, appui: (b: "regul" | "reprise" | "ecart" | "voie") => void) {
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
    this.boutons = { voie: creer("voie", LIGNES), ecart: creer("ecart", DISTANCE), reprise: creer("reprise", ""), moins: creer("moins", "−"), plus: creer("plus", "+"), regul: creer("regul", `${CADRAN}<b></b>`) };
    this.nombre = this.boutons.regul.querySelector("b")!;
    parent.append(this.el);
  }
  nommerTouches(t: Record<BoutonRegul, string>) { this.touches = t; this.etat = ""; }

  /** À chaque image ; la page n'est touchée que si quelque chose a changé. */
  suivre(r: Regulateur, moto: boolean, voie: EtatVoie = "absent", mains = false) {
    const etat = r.present ? `${voie}${mains}${moto}${r.actif}${r.consigne}${r.ecart}${Boolean(r.devant)}${r.alerte}${r.arrete}${r.adaptatif}` : "-";
    if (etat === this.etat) return;
    this.etat = etat; this.el.hidden = !r.present; if (!r.present) { this.sens = 0; return; }
    this.el.className = `${moto ? "moto" : "voiture"}${r.actif ? " actif" : ""}${r.devant ? " suit" : ""}${r.alerte ? " alerte" : ""}`; this.el.dataset.ecart = String(r.ecart + 1); this.el.dataset.voie = mains ? "mains" : voie;
    const poser = (b: BoutonRegul, montre: boolean, titre: string) => {
      const x = this.boutons[b]; x.hidden = !montre; x.title = this.touches[b] ? `${titre} (${this.touches[b]})` : titre; x.setAttribute("aria-label", titre);
      if (!montre && (b === "plus" || b === "moins")) this.sens = 0;
    };
    poser("regul", true, r.actif ? "Couper le régulateur" : "Tenir cette allure");
    poser("moins", r.actif, "Consigne plus basse"); poser("plus", r.actif, "Consigne plus haute");
    poser("reprise", r.arrete || (!r.actif && r.consigne > 0), "Reprendre la vitesse");
    poser("ecart", r.actif && r.adaptatif, ECARTS[r.ecart].nom);
    poser("voie", voie !== "absent", voie === "coupe" ? "Activer le maintien de voie" : "Couper le maintien de voie"); this.boutons.voie.setAttribute("aria-pressed", String(voie !== "coupe"));
    this.nombre.textContent = r.actif ? String(r.consigne) : ""; this.boutons.reprise.textContent = r.arrete ? "GO" : `↺ ${r.consigne}`;
  }
}
