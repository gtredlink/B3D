// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Multijoueur : horloge commune. Une erreur de 5 ms déplace une voiture de 20 cm à 145 km/h, c'est elle qui fait la précision.
 * Le joueur de référence donne son heure ; on garde les échanges les plus rapides, les seuls dont le trajet est presque symétrique.
 */
/** Vitesse à laquelle l'heure commune se corrige (ms par ms) : 3 ms par seconde, soit 17 cm/s à 200 km/h. */
const GLISSE = 0.003;
interface Mesure { ecart: number; allerRetour: number; quand: number }
export class HorlogeCommune {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private mesures: Mesure[] = []; private ecart = 0; private cale = false; /** Écart visé et dernier pas vers lui : l'heure y glisse, trop lentement pour qu'on le voie. */ private but = 0; private vu = 0;
  private locale: () => number;
  constructor(locale: () => number = () => performance.now()) { this.locale = locale; }
  /** Heure commune (ms). */
  maintenant(): number { return this.locale() + this.glisser(); }
  private glisser(): number { const t = this.locale(), pas = Math.max(0, t - this.vu) * GLISSE; this.vu = t; this.ecart += Math.max(-pas, Math.min(pas, this.but - this.ecart)); return this.ecart; }
  /** Heure commune d'un instant local (ms), celui de l'image par exemple. */
  a(local: number): number { return local + this.glisser(); }
  get reglee() { return this.cale; }
  /** Aller-retour du meilleur échange récent (ms), 0 pour le joueur de référence. */
  get allerRetour() { return this.mesures.length ? Math.min(...this.mesures.map((m) => m.allerRetour)) : 0; }
  /** Réponse reçue : `envoi` à l'heure locale, `distante` l'heure de référence à son passage. */
  repondre(envoi: number, distante: number) {
    const recu = this.locale(), allerRetour = recu - envoi; if (!(Math.abs(distante) <= 1e12) || !(allerRetour >= 0 && allerRetour <= 3000)) return; // écrit ainsi, un NaN est refusé
    this.mesures.push({ ecart: distante + allerRetour / 2 - recu, allerRetour, quand: recu });
    this.mesures = this.mesures.filter((m) => recu - m.quand < 20_000).slice(-240);
    const tri = [...this.mesures].sort((a, b) => a.allerRetour - b.allerRetour), bons = tri.slice(0, Math.max(1, Math.min(6, Math.ceil(tri.length / 4)))), vise = bons.reduce((s, m) => s + m.ecart, 0) / bons.length, saut = vise - this.ecart;
    // Premier calage ou grand écart : d'un coup. Ensuite l'heure glisse sans marche : 1,5 ms d'un coup, c'était 8 cm de saut à 200 km/h, pour toutes les voitures à la fois.
    this.but = vise; if (!this.cale || Math.abs(saut) > 60) { this.ecart = vise; this.vu = recu; }
    this.cale = true;
  }
  /** On devient la référence : l'heure commune continue sans saut. */
  devenirReference() { this.mesures = []; this.but = this.ecart; this.cale = true; }
  /** Nouvelle référence : les anciens échanges ne valent plus, l'heure courante reste en attendant les nouveaux. */
  changerReference() { this.mesures = []; this.but = this.ecart; }
}
