// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Jeu installé : la partie se recopie toute seule dans un fichier du disque. L'application fait l'écriture (`bureau/sauvegarde.cjs`), la page choisit le moment. */
export interface Pont { chemin(): Promise<string>; ecrire(texte: string): Promise<string>; ecrireVite(texte: string): string; ouvrir(): Promise<void> }
/** Une écriture par minute au plus, s. */
export const RYTHME_COPIE = 60;
export const pont = (): Pont | null => (globalThis as { bureau?: Pont }).bureau ?? null;

export class CopieDisque {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Dernière erreur, vide si tout va bien. */ erreur = ""; /** Heure de la dernière copie réussie, ms. */ faite = 0;
  private attente = RYTHME_COPIE; private derniere = ""; private p: Pont; private texte: () => string; private quand: () => void;
  constructor(p: Pont, texte: () => string, quand: () => void) { this.p = p; this.texte = texte; this.quand = quand; }
  /** La date change à chaque export : seul le contenu compte. */
  private neuf(): string | null { const t = this.texte(), c = t.replace(/"date":"[^"]*"/, ""); if (c === this.derniere) return null; this.derniere = c; return t; }
  private noter(e: string) { this.erreur = e; if (e) this.derniere = ""; else this.faite = Date.now(); this.quand(); }
  avancer(dt: number) { if ((this.attente -= dt) > 0) return; this.attente = RYTHME_COPIE; void this.copier(); }
  async copier() { const t = this.neuf(); if (t) try { this.noter(await this.p.ecrire(t)); } catch (e) { this.noter(String(e)); } }
  fermer() { const t = this.neuf(); if (t) try { this.noter(this.p.ecrireVite(t)); } catch (e) { this.noter(String(e)); } }
}
