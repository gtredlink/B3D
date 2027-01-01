// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Menu de session : sur un circuit, tout ce qu'on change entre deux tours, ouvert en haut de l'écran pendant que le jeu continue.
 * Seul ou à plusieurs : véhicule, retour aux stands, tour à recommencer, joueurs et temps, code de la partie, réglages de l'hôte.
 * Les noms venus des autres joueurs passent toujours par `textContent`.
 */
import { t } from "./langues.ts";

export interface LigneJoueur { id: string; nom: string; hote: boolean; liaison: string; dernier: string; meilleur: string; /** Sa position est connue : on peut aller près de lui. */ present: boolean }
export interface Choix { id: string; nom: string }
/** Ce que le menu montre à cet instant ; il ne se redessine que si quelque chose a changé. */
export interface VueSession {
  titre: string; vehicule: string | null; stands: boolean; /** Faux dans un lieu réel : ni tour ni chrono. */ circuit: boolean;
  /** Partie à plusieurs, ou `null` en solo. */ partie: { code: string; joueurs: LigneJoueur[]; hote: boolean } | null;
  /** Peut-on ouvrir une partie à plusieurs d'ici ? */ inviter: boolean;
  /** Réglages communs, pour qui les choisit, et l'affichage des noms, propre à chacun. */ reglages: { cle: CleSession; nom: string; valeur: string; choix: Choix[] }[];
}
export type CleSession = "circuit" | "circulation" | "heure" | "meteo" | "gomme" | "noms";
export type ActionSession = "vehicule" | "tour" | "stands" | "menu" | "inviter" | "multi" | "quitter";
export interface AccesSession { vue(): VueSession; agir(a: ActionSession): void; exclure(id: string, tous: boolean): void; retrouver(id: string): void; regler(c: CleSession, v: string): void; /** Ouvert ou fermé : les autres éléments de l'écran s'écartent. */ bouge(): void }

const el = <K extends keyof HTMLElementTagNameMap>(n: K, texte = "", c = "") => { const e = document.createElement(n); e.textContent = texte; if (c) e.className = c; return e; };
const bouton = (texte: string, f: () => void, c = "") => { const b = el("button", texte, c); b.type = "button"; b.onclick = f; return b; };

export class MenuSession {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly el: HTMLElement; private a: AccesSession; private vu = ""; private prochain = 0; private aExclure = "";
  constructor(parent: HTMLElement, a: AccesSession) {
    this.a = a; this.el = el("div"); this.el.id = "session"; this.el.hidden = true; this.el.setAttribute("role", "dialog"); this.el.setAttribute("aria-label", "Menu de session");
    // Les touches de conduite restent à la conduite, sauf celles qui servent à un bouton ou à une liste.
    this.el.addEventListener("keydown", (e) => { if (e.target instanceof HTMLSelectElement || e.code === "Enter" || e.code === "Space") e.stopPropagation(); if (e.code === "Escape") { e.stopPropagation(); this.ouvrir(false); } });
    parent.append(this.el);
  }
  get ouvert() { return !this.el.hidden; }
  ouvrir(oui = !this.ouvert) { if (oui === this.ouvert) return; this.el.hidden = !oui; this.vu = this.aExclure = ""; this.prochain = 0; if (oui) this.suivre(false); else if (this.el.contains(document.activeElement)) (document.activeElement as HTMLElement).blur(); this.a.bouge(); }
  /** À chaque image ; relu deux fois par seconde. `cache` : un autre panneau passe devant. */
  suivre(cache: boolean) {
    if (!this.ouvert) return; if (cache) { this.ouvrir(false); return; }
    if (performance.now() < this.prochain) return; this.prochain = performance.now() + 500;
    const v = this.a.vue(), s = JSON.stringify([v, this.aExclure]); if (s === this.vu || document.activeElement instanceof HTMLSelectElement && this.el.contains(document.activeElement)) return; this.vu = s; this.dessiner(v);
  }
  private refaire() { this.prochain = 0; this.vu = ""; this.suivre(false); }
  private dessiner(v: VueSession) {
    const foyer = this.el.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.cle : undefined, marquer = <E extends HTMLElement>(e: E, c: string) => { e.dataset.cle = c; return e; };
    const agir = (a: ActionSession, nom: string, c = "") => marquer(bouton(nom, () => this.a.agir(a), c), a);
    const tete = el("div", "", "session-tete"), fermer = marquer(bouton("✕", () => this.ouvrir(false)), "fermer"); fermer.setAttribute("aria-label", "Fermer"); tete.append(el("strong", v.titre), fermer);
    const actions = el("div", "", "session-actions"); if (v.vehicule !== null) { const b = agir("vehicule", "Changer de véhicule"); b.append(el("small", v.vehicule)); actions.append(b); }
    if (v.circuit) actions.append(agir("tour", "Recommencer le tour")); if (v.stands) actions.append(agir("stands", "Retour aux stands")); actions.append(agir("menu", "Menu principal"));
    const corps: HTMLElement[] = [tete, actions];
    if (v.partie) {
      const q = v.partie, c = el("div", "", "session-code"); c.append(el("span", "Code de la partie"), el("strong", q.code), agir("inviter", "Inviter")); corps.push(c);
      const l = el("div", "", "session-joueurs"); l.append(...["Joueur", "Dernier", "Meilleur", "Liaison", ""].map((x) => el("b", x)));
      for (const j of q.joueurs) {
        const nom = el("span", j.hote ? `${j.nom} ★` : j.nom), fin = el("span", "", "session-gestes"); nom.translate = false;
        if (j.id && j.present) fin.append(marquer(bouton("Le rejoindre", () => { this.ouvrir(false); this.a.retrouver(j.id); }), `pres-${j.id}`));
        if (j.id) { const sur = this.aExclure === j.id; fin.append(marquer(bouton(sur ? "Confirmer" : q.hote ? "Exclure" : "Ignorer", () => { if (sur) { this.aExclure = ""; this.a.exclure(j.id, q.hote); } else this.aExclure = j.id; this.refaire(); }, sur ? "danger" : ""), `ex-${j.id}`)); }
        l.append(nom, el("span", j.dernier), el("strong", j.meilleur), el("small", j.liaison), fin);
      }
      corps.push(l);
    } else if (v.inviter) corps.push(agir("multi", "Jouer à plusieurs (bêta)", "large"));
    if (v.reglages.length) {
      const g = el("div", "", "session-reglages");
      for (const r of v.reglages) { const b = el("label", r.nom), s = marquer(el("select"), r.cle); for (const o of r.choix) { const x = el("option", o.nom); x.value = o.id; s.append(x); } s.value = r.valeur; s.onchange = () => { s.blur(); this.a.regler(r.cle, s.value); this.refaire(); }; b.append(s); g.append(b); }
      corps.push(g);
    }
    if (v.partie) { corps.push(el("p", v.partie.hote ? t("★ Vous êtes l'hôte : circuit, circulation, heure, météo et adhérence valent pour tous.") : t("★ L'hôte choisit le circuit, la circulation, l'heure, la météo et l'adhérence."), "session-note"), agir("quitter", "Quitter la partie", "large")); }
    this.el.replaceChildren(...corps); if (foyer) [...this.el.querySelectorAll<HTMLElement>("[data-cle]")].find((e) => e.dataset.cle === foyer)?.focus();
  }
}
