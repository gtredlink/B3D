/** Multijoueur (bêta) : fenêtre de la partie et tableau des joueurs en conduite. Les noms venus des autres passent toujours par `textContent`. */
import { direCode, lireCode } from "./liaison.ts";
import { JOUEURS_MAX } from "./partie.ts";
import { tempsCourt, type JeuMulti } from "./jeu.ts";

const el = <K extends keyof HTMLElementTagNameMap>(n: K, t = "", c = "") => { const e = document.createElement(n); e.textContent = t; if (c) e.className = c; return e; };
const bouton = (t: string, f: () => void, c = "") => { const b = el("button", t, c); b.type = "button"; b.onclick = f; return b; };
export interface AccesEcran { /** Code reçu par un lien : proposé, jamais suivi sans un geste. */ invite?: string; circuits: { id: string; nom: string }[]; circuit: string; nom(): string; nommer(n: string): void; creer(circuit: string): void; rejoindre(code: string): void; changer(circuit: string): void; quitter(): void; dire(t: string, s?: number): void }

const lien = (code: string) => { const u = new URL(location.href); u.search = ""; u.hash = `multi=${code}`; return u.href; };
/** Code donné par un lien d'invitation, retiré de l'adresse une fois lu. */
export function codeInvite(): string | null { const c = /[#&]multi=([^&]+)/.exec(location.hash); if (!c) return null; history.replaceState(null, "", location.pathname + location.search); try { return lireCode(decodeURIComponent(c[1])); } catch { return null; } /* lien abîmé */ }
async function inviter(code: string, a: AccesEcran) {
  const url = lien(code); try { if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ title: "B3D", url }); return; } await navigator.clipboard.writeText(url); a.dire("Lien d'invitation copié", 2); } catch (e) { if ((e as Error).name !== "AbortError") a.dire(`Code : ${direCode(code)}`, 5); }
}
/** Ligne d'un joueur : nom, liaison, derniers temps. */
export function lignesJoueurs(m: JeuMulti, a: { nom(): string }): { id: string; nom: string; hote: boolean; liaison: string; meilleur: number; dernier: number; etat: string }[] {
  const p = m.p; if (!p) return []; const l = [{ id: "", nom: a.nom(), hote: p.estHote, liaison: "vous", ...p.mesTemps, etat: "" }, ...[...p.joueurs.values()].filter((j) => j.p).map((j) => ({ id: j.id, nom: j.p!.nom, hote: j.id === p.hote, liaison: m.qualite(j), meilleur: j.meilleur, dernier: j.dernier, etat: j.fiche ? `Pneus ${Math.round(j.fiche.pneus * 100)} % • dégâts ${Math.round(j.fiche.degats * 100)} %` : "" }))];
  return l.sort((x, y) => (x.meilleur || Infinity) - (y.meilleur || Infinity));
}
export function fenetreMulti(m: JeuMulti, a: AccesEcran): HTMLElement[] {
  const avis = el("p", "Fonctionnalité en bêta : bac à sable, sur circuit, sans circulation. Les joueurs se relient directement entre eux, sans serveur : chacun peut donc voir l'adresse IP des autres. N'invitez que des gens que vous connaissez.", "info-discret");
  if (m.phase === "aucune") {
    const nom = el("input"); nom.value = a.nom(); nom.maxLength = 15; nom.placeholder = "Votre nom"; nom.setAttribute("aria-label", "Votre nom"); nom.onchange = () => { a.nommer(nom.value); nom.value = a.nom(); };
    const choix = el("select"); choix.setAttribute("aria-label", "Circuit"); for (const c of a.circuits) { const o = el("option", c.nom); o.value = c.id; choix.append(o); } if (a.circuits.some((c) => c.id === a.circuit)) choix.value = a.circuit;
    const code = el("input"); code.placeholder = "Code : ABCD-EFGH"; code.maxLength = 11; if (a.invite) code.value = direCode(a.invite); code.autocapitalize = "characters"; code.autocomplete = "off"; code.spellcheck = false; code.setAttribute("aria-label", "Code de la partie");
    const aller = () => { a.nommer(nom.value); const c = lireCode(code.value); if (c) a.rejoindre(c); else a.dire("Ce code n'est pas complet : huit lettres ou chiffres", 3); }; code.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter") aller(); }; nom.onkeydown = (e) => e.stopPropagation();
    const g = el("div", "", "multi-choix"), un = el("div"), deux = el("div"); un.append(el("h3", "Créer une partie"), choix, bouton("Créer", () => { a.nommer(nom.value); a.creer(choix.value); }, "principal")); deux.append(el("h3", "Rejoindre une partie"), code, bouton("Rejoindre", aller, "principal")); g.append(...(a.invite ? [deux, un] : [un, deux]));
    const tete = el("label", "Votre nom", "multi-nom"); tete.append(nom); return [...(m.panne ? [el("p", m.panne, "multi-panne")] : []), tete, g, avis];
  }
  if (m.phase === "recherche") return [el("p", `Recherche de la partie ${direCode(m.code)}…`), bouton("Annuler", () => a.quitter())];
  const t = el("table", "", "multi-joueurs"), h = el("tr"); for (const c of ["Joueur", "Liaison", "Dernier", "Meilleur"]) h.append(el("th", c)); t.append(h);
  for (const j of lignesJoueurs(m, a)) { const r = el("tr"); const qui = el("td", j.hote ? `${j.nom} ★` : j.nom); if (j.etat) qui.append(el("small", j.etat)); if (j.id) { const b = bouton("Ignorer", () => m.exclure(j.id), "multi-ignorer"); b.title = "Ne plus voir ce joueur chez vous"; qui.append(b); } r.append(qui, el("td", j.liaison), el("td", tempsCourt(j.dernier)), el("td", tempsCourt(j.meilleur))); t.append(r); }
  const c = el("div", "", "multi-code"); c.append(el("span", "Code de la partie"), el("strong", direCode(m.code)), bouton("Inviter", () => void inviter(m.code, a)));
  const pied: HTMLElement[] = []; if (m.estHote) { const d = el("div", "", "choix"); for (const q of a.circuits) { const b = bouton(q.nom, () => { if (q.id !== m.p?.salle?.monde) a.changer(q.id); }); b.setAttribute("aria-pressed", String(q.id === m.p?.salle?.monde)); d.append(b); } pied.push(el("h3", "Circuit pour tous"), d); }
  return [c, t, el("p", `${JOUEURS_MAX} joueurs au plus. ★ : l'hôte, qui choisit le circuit, l'heure et la météo. S'il part, un autre prend la suite.`, "info-discret"), ...pied, bouton("Quitter la partie", () => a.quitter()), avis];
}
/** Tableau en conduite : meilleur et dernier tour, état de chaque liaison. */
export function tableauMulti(boite: HTMLElement, m: JeuMulti, a: { nom(): string }) {
  const l = lignesJoueurs(m, a), s = JSON.stringify(l); boite.hidden = m.phase !== "partie"; if (boite.hidden || boite.dataset.vu === s) return; boite.dataset.vu = s;
  boite.replaceChildren(...l.map((j) => { const r = el("div"); r.append(el("b", j.nom), el("span", j.liaison), el("span", tempsCourt(j.dernier || j.meilleur)), el("strong", tempsCourt(j.meilleur))); return r; }));
}
