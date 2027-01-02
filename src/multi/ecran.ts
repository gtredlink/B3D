// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Multijoueur (bêta) : fenêtre de la partie et tableau des joueurs en conduite. Les noms venus des autres passent toujours par `textContent`. */
import { direCode, lireCode } from "./liaison.ts";
import { tempsCourt, type JeuMulti } from "./jeu.ts";

const el = <K extends keyof HTMLElementTagNameMap>(n: K, t = "", c = "") => { const e = document.createElement(n); e.textContent = t; if (c) e.className = c; return e; };
const bouton = (t: string, f: () => void, c = "") => { const b = el("button", t, c); b.type = "button"; b.onclick = f; return b; };
export interface AccesEcran { /** Code reçu par un lien : proposé, jamais suivi sans un geste. */ invite?: string; circuits: { id: string; nom: string }[]; circuit: string; circulations: { id: string; nom: string }[]; circulation: string; /** Véhicule avec lequel on entrera. */ vehicule: string; choisirVehicule(): void; nom(): string; nommer(n: string): void; creer(circuit: string, circulation: string, memeGomme: boolean): void; rejoindre(code: string): void; quitter(): void; dire(t: string, s?: number): void }

const lien = (code: string) => { const u = new URL(location.href); u.search = ""; u.hash = `multi=${code}`; return u.href; };
/** Code donné par un lien d'invitation, retiré de l'adresse une fois lu. */
export function codeInvite(): string | null { const c = /[#&]multi=([^&]+)/.exec(location.hash); if (!c) return null; history.replaceState(null, "", location.pathname + location.search); try { return lireCode(decodeURIComponent(c[1])); } catch { return null; } /* lien abîmé */ }
export async function inviter(code: string, a: Pick<AccesEcran, "dire">) {
  const url = lien(code); try { if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ title: "B3D", url }); return; } await navigator.clipboard.writeText(url); a.dire("Lien d'invitation copié", 2); } catch (e) { if ((e as Error).name !== "AbortError") a.dire(`Code : ${direCode(code)}`, 5); }
}
/** Ligne d'un joueur : nom, liaison, derniers temps. */
export function lignesJoueurs(m: JeuMulti, a: { nom(): string }): { id: string; nom: string; hote: boolean; liaison: string; meilleur: number; dernier: number; etat: string }[] {
  const p = m.p; if (!p) return []; const l = [{ id: "", nom: a.nom(), hote: p.estHote, liaison: "vous", ...p.mesTemps, etat: "" }, ...[...p.joueurs.values()].filter((j) => j.p).map((j) => ({ id: j.id, nom: j.p!.nom, hote: j.id === p.hote, liaison: m.qualite(j), meilleur: j.meilleur, dernier: j.dernier, etat: j.fiche ? `Pneus ${Math.round(j.fiche.pneus * 100)} % • dégâts ${Math.round(j.fiche.degats * 100)} %` : "" }))];
  return l.sort((x, y) => (x.meilleur || Infinity) - (y.meilleur || Infinity));
}
export function fenetreMulti(m: JeuMulti, a: AccesEcran): HTMLElement[] {
  const avis = el("p", "Fonctionnalité en bêta : bac à sable, sur l'île, sur circuit ou dans un lieu réel ; votre carrière reste où elle en est. Les joueurs se relient directement entre eux, sans serveur : chacun peut donc voir l'adresse IP des autres. N'invitez que des gens que vous connaissez.", "info-discret");
  if (m.phase === "aucune") {
    const nom = el("input"); nom.value = a.nom(); nom.maxLength = 15; nom.placeholder = "Votre nom"; nom.setAttribute("aria-label", "Votre nom"); nom.onchange = () => { a.nommer(nom.value); nom.value = a.nom(); };
    const choix = el("select"); choix.setAttribute("aria-label", "Où rouler"); for (const c of a.circuits) { const o = el("option", c.nom); o.value = c.id; choix.append(o); } if (a.circuits.some((c) => c.id === a.circuit)) choix.value = a.circuit;
    const code = el("input"); code.placeholder = "Code : ABCD-EFGH"; code.maxLength = 11; if (a.invite) code.value = direCode(a.invite); code.autocapitalize = "characters"; code.autocomplete = "off"; code.spellcheck = false; code.setAttribute("aria-label", "Code de la partie");
    const aller = () => { a.nommer(nom.value); const c = lireCode(code.value); if (c) a.rejoindre(c); else a.dire("Ce code n'est pas complet : huit lettres ou chiffres", 3); }; code.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter") aller(); }; nom.onkeydown = (e) => e.stopPropagation();
    const trafic = el("select"); trafic.setAttribute("aria-label", "Circulation"); for (const c of a.circulations) { const o = el("option", c.nom); o.value = c.id; trafic.append(o); } trafic.value = a.circulation;
    const tete = el("label", "Votre nom", "multi-nom"); tete.append(nom); const auto = el("p", "", "multi-auto"); auto.append(el("span", "Votre véhicule"), el("strong", a.vehicule), bouton("Changer", () => { a.nommer(nom.value); a.choisirVehicule(); }));
    const panne = m.panne ? [el("p", m.panne, "multi-panne")] : [], champ = (t: string, e: HTMLElement) => { const l = el("label", t, "multi-nom"); l.append(e); return l; };
    // Invité par un lien : un nom, un bouton. Le véhicule se change aussi une fois en piste.
    if (a.invite) return [...panne, el("p", "Vous êtes invité à rouler avec d'autres joueurs. Tout est prêt : donnez votre nom et rejoignez-les. Véhicule, temps et réglages se changent en roulant, par le bouton Session."), tete, auto, bouton("Rejoindre la partie", aller, "principal"), avis];
    const g = el("div", "", "multi-choix"), un = el("div"), deux = el("div"); const meme = el("input"), ligne = el("label", "", "multi-case"); meme.type = "checkbox"; meme.checked = true; ligne.append(meme, el("span", "Même adhérence des pneus pour tous (Réaliste)"));
    const rue = champ("Circulation", trafic);
    un.append(el("h3", "Créer une partie"), champ("Où rouler", choix), rue, ligne, bouton("Créer", () => { a.nommer(nom.value); a.creer(choix.value, trafic.value, meme.checked); }, "principal")); deux.append(el("h3", "Rejoindre une partie"), champ("Code de la partie", code), bouton("Rejoindre", aller, "principal")); g.append(un, deux);
    return [...panne, tete, auto, g, avis];
  }
  if (m.phase === "recherche") return [el("p", `Recherche de la partie ${direCode(m.code)}…`), bouton("Annuler", () => a.quitter())];
  return []; // en partie, tout se règle au menu de session (`session.ts`)
}
/** Tableau en conduite : meilleur et dernier tour, état de chaque liaison. */
export function tableauMulti(boite: HTMLElement, m: JeuMulti, a: { nom(): string }) {
  const l = lignesJoueurs(m, a), s = JSON.stringify(l); boite.hidden = m.phase !== "partie"; if (boite.hidden || boite.dataset.vu === s) return; boite.dataset.vu = s;
  boite.replaceChildren(...l.map((j) => { const r = el("div"); r.append(el("b", j.nom), el("span", j.liaison), el("span", tempsCourt(j.dernier || j.meilleur)), el("strong", tempsCourt(j.meilleur))); return r; }));
}
