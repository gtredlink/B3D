// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Jeu installé : il se met à jour tout seul. L'application télécharge et contrôle (`bureau/miseajour.cjs`) ; la page dit que c'est prêt et propose de relancer. */
export interface EtatMaj { /** « prete » : au prochain lancement ; « application » : à télécharger à la main. */ genre: "" | "recherche" | "prete" | "application"; version: string }
/** Absent des applications d'avant la 0.1.83. */
export interface PontMaj { demarree?(): Promise<void>; chercher?(): Promise<EtatMaj>; relancer?(): Promise<void> }
/** Première recherche une fois le jeu lancé, puis toutes les deux heures, s. */
export const PREMIERE = 15, RYTHME_MAJ = 7200;

export class SuiviMaj {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  etat: EtatMaj = { genre: "", version: "" };
  private attente = PREMIERE; private p: PontMaj; private quand: (e: EtatMaj) => void;
  constructor(p: PontMaj, quand: (e: EtatMaj) => void) { this.p = p; this.quand = quand; }
  avancer(dt: number) { if ((this.attente -= dt) > 0) return; this.attente = RYTHME_MAJ; void this.chercher(); }
  async chercher(): Promise<EtatMaj> {
    try {
      const e = await this.p.chercher?.(); if (!e) return this.etat; const neuf = e.version !== this.etat.version || e.genre !== this.etat.genre;
      this.etat = e; if (neuf && (e.genre === "prete" || e.genre === "application")) this.quand(e);
    } catch { /* sans réseau : on réessaiera */ }
    return this.etat;
  }
}
