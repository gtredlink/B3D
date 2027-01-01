// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Rayon pneus de l'atelier : type, gamme, notes comparées à la monte actuelle, prix des quatre pneus posés, et jeux gardés au râtelier. */
import type { FicheVoiture } from "./voitures.ts";
import { bilanDe, gammesDe, GAMMES_PNEUS, type GammePneu, type JeuPneus, type Monte, MONTAGE, monteOrigine, RATELIER, prixTrain, type TypePneu, TYPES_PNEUS, typesPour } from "./pneumatiques.ts";

export interface Rayon {
  /** Fiche d'usine, sans préparation. */
  fiche: FicheVoiture; monte?: Monte; use: number; jeux: readonly JeuPneus[]; /** Ancienne préparation des pneus, 0 à 3. */ prepares: number;
  gratuit: boolean; prix(plein: number): number; acheter(m: Monte): void; remonter(i: number): void; jeter(i: number): void;
}
const balise = <K extends keyof HTMLElementTagNameMap>(n: K, texte = "", classe = "") => { const e = document.createElement(n); e.textContent = texte; if (classe) e.className = classe; return e; };
/** Type puis gamme, chacun dans sa balise : la traduction se fait texte par texte. */
const nomMonte = (m: Monte) => [balise("strong", TYPES_PNEUS[m.type].nom), ...(TYPES_PNEUS[m.type].piste ? [] : [balise("span", GAMMES_PNEUS[m.gamme].nom)])];
/** Notes sur 100 : de quoi comparer deux pneus d'un coup d'œil. */
export function notes(m: Monte): [string, number][] {
  const b = bilanDe(m), n = (x: number, bas: number, haut: number) => Math.round(8 + 92 * Math.max(0, Math.min(1, (x - bas) / (haut - bas))));
  return [["Sec", n(b.sec, 0.8, 1.45)], ["Pluie", n(b.mouille * (0.6 + 0.4 * b.eau), 0.3, 1.32)], ["À froid", n(TYPES_PNEUS[m.type].gomme[0], 0.5, 1)], ["Économie", n(-b.roule, -12, -6.2)], ["Durée", n(Math.log(b.duree), Math.log(250), Math.log(56_000))]];
}
let choix: { id: string; m: Monte } | null = null;
export function rendrePneus(zone: HTMLElement, r: Rayon) {
  const types = typesPour(r.fiche); zone.hidden = !types.length; if (!types.length) return;
  const origine = monteOrigine(r.fiche), actuelle = r.monte ?? origine; if (choix?.id !== r.fiche.id) choix = { id: r.fiche.id, m: { ...actuelle } };
  const m = choix.m; if (!types.includes(m.type)) m.type = types[0]; if (!gammesDe(m.type).includes(m.gamme)) m.gamme = "milieu";
  const refaire = () => rendrePneus(zone, r), T = TYPES_PNEUS[m.type];
  const usure = (u: number) => (u >= 1 ? "à changer" : u < 0.02 ? "neufs" : `usé à ${Math.round(u * 100)} %`);
  const puces = <C extends string>(l: readonly C[], nom: (c: C) => string, est: C, mettre: (c: C) => void) => { const d = balise("div", "", "pneus-choix"); d.append(...l.map((c) => { const b = balise("button", nom(c), "pastille-texte"); b.type = "button"; b.setAttribute("aria-pressed", String(c === est)); b.onclick = () => { mettre(c); refaire(); }; return b; })); return d; };
  const detail = balise("div", "", "piece-carte pneus-detail"), avant = notes(actuelle);
  detail.append(balise("strong", T.nom), balise("p", T.dire), ...(T.piste ? [] : [balise("p", GAMMES_PNEUS[m.gamme].dire)]));
  for (const [i, [nom, n]] of notes(m).entries()) {
    const l = balise("div", "", "pneus-note"), barre = balise("i"), plein = balise("b"), repere = balise("u"); plein.style.width = `${n}%`; repere.style.left = `${avant[i][1]}%`; barre.append(plein, repere);
    const e = n - avant[i][1]; l.append(balise("span", nom), barre, balise("em", Math.abs(e) < 2 ? "=" : e > 0 ? "▲" : "▼", Math.abs(e) < 2 ? "" : e > 0 ? "mieux" : "moins")); detail.append(l);
  }
  const plein = prixTrain(r.fiche, m), prix = r.gratuit ? 0 : r.prix(plein), oui = balise("button", r.gratuit ? "Monter ces pneus" : `Monter les quatre : ${prix.toLocaleString("fr-FR")} €`, "principal-petit"); oui.type = "button"; oui.onclick = () => r.acheter({ ...m });
  detail.append(balise("small", `Durée prévue : ${(Math.round(bilanDe(m).duree / 100) * 100).toLocaleString("fr-FR")} km`), balise("small", "Repère noir : vos pneus actuels"), oui);
  const montes = balise("p", "", "pneus-actuels"); montes.append(balise("span", r.monte ? "Montés" : r.prepares ? "Pneus de préparation" : "Pneus d'origine"), ...(r.prepares && !r.monte ? [] : nomMonte(actuelle)), balise("span", usure(r.use)));
  const ratelier = r.jeux.map((j, i) => { const b = balise("button", "", "pneus-jeu"); b.type = "button"; b.append(...(j.monte ? nomMonte(j.monte) : [balise("strong", "Pneus d'origine")]), balise("span", usure(j.use)), balise("em", r.gratuit ? "Remonter" : `Remonter : ${4 * MONTAGE} €`)); b.onclick = () => r.remonter(i);
    const d = balise("div", "", "pneus-ligne"), x = balise("button", "Jeter", "pneus-jeter"); x.type = "button"; x.onclick = () => { if (x.dataset.sur) { r.jeter(i); return; } x.dataset.sur = "1"; x.textContent = "Confirmer"; }; d.append(b, x); return d; });
  zone.replaceChildren(balise("h3", "Pneus"), montes, puces<TypePneu>(types, (t) => TYPES_PNEUS[t].nom, m.type, (t) => { m.type = t; }), ...(T.piste ? [] : [puces<GammePneu>(gammesDe(m.type), (g) => GAMMES_PNEUS[g].nom, m.gamme, (g) => { m.gamme = g; })]), detail, ...(ratelier.length ? [balise("h3", `Au râtelier : ${r.jeux.length} sur ${RATELIER}`), ...ratelier, ...(r.jeux.length >= RATELIER ? [balise("small", "Râtelier plein : jetez un jeu pour garder les pneus que l'on démonte", "info-discret")] : [])] : []));
}
