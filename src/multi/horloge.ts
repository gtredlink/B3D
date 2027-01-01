// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Multijoueur : horloge commune. Une erreur de 5 ms déplace une voiture de 20 cm à 145 km/h, c'est elle qui fait la précision.
 * Le joueur de référence donne son heure ; on garde les échanges les plus rapides, les seuls dont le trajet est presque symétrique.
 */
interface Mesure { ecart: number; allerRetour: number; quand: number }
export class HorlogeCommune {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private mesures: Mesure[] = []; private ecart = 0; private cale = false;
  private locale: () => number;
  constructor(locale: () => number = () => performance.now()) { this.locale = locale; }
  /** Heure commune (ms). */
  maintenant(): number { return this.locale() + this.ecart; }
  /** Heure commune d'un instant local (ms), celui de l'image par exemple. */
  a(local: number): number { return local + this.ecart; }
  get reglee() { return this.cale; }
  /** Aller-retour du meilleur échange récent (ms), 0 pour le joueur de référence. */
  get allerRetour() { return this.mesures.length ? Math.min(...this.mesures.map((m) => m.allerRetour)) : 0; }
  /** Réponse reçue : `envoi` à l'heure locale, `distante` l'heure de référence à son passage. */
  repondre(envoi: number, distante: number) {
    const recu = this.locale(), allerRetour = recu - envoi; if (!(Math.abs(distante) <= 1e12) || !(allerRetour >= 0 && allerRetour <= 3000)) return; // écrit ainsi, un NaN est refusé
    this.mesures.push({ ecart: distante + allerRetour / 2 - recu, allerRetour, quand: recu });
    this.mesures = this.mesures.filter((m) => recu - m.quand < 20_000).slice(-240);
    const tri = [...this.mesures].sort((a, b) => a.allerRetour - b.allerRetour), bons = tri.slice(0, Math.max(1, Math.min(6, Math.ceil(tri.length / 4)))), vise = bons.reduce((s, m) => s + m.ecart, 0) / bons.length, saut = vise - this.ecart;
    // Premier calage ou grand écart : d'un coup. Ensuite par petites touches, pour que les voitures ne sautent pas.
    if (!this.cale || Math.abs(saut) > 60) this.ecart = vise; else this.ecart += Math.max(-1.5, Math.min(1.5, saut * 0.1));
    this.cale = true;
  }
  /** On devient la référence : l'heure commune continue sans saut. */
  devenirReference() { this.mesures = []; this.cale = true; }
  /** Nouvelle référence : les anciens échanges ne valent plus, l'heure courante reste en attendant les nouveaux. */
  changerReference() { this.mesures = []; }
}
