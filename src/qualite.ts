// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Ce que chaque qualité d'image fait calculer. « Fluide » vise les machines modestes : la route, la conduite, les usagers et les lieux restent ;
 * ce qui se voit de loin, la foule et la finesse de l'image passent après. Jamais d'obstacle invisible : un arbre caché est toujours hors de portée.
 */
import type { Qualite } from "./rendu.ts";

export interface Moyens {
  /** Pixels calculés par point d'écran, au plus. */
  finesse: number;
  /** Pixels calculés par point au moins : au-dessus de ce que montre l'écran, l'image est réduite et ses bords plus lisses. Ultra seulement. */
  sur: number;
  /** Part de l'écran calculée au moins : sur un téléphone très défini, `finesse` seule donnerait une image floue. */
  partEcran: number;
  /** Côté de la carte d'ombre autour du véhicule. */
  ombre: number;
  /** Passants visés autour du joueur en pleine journée, et part des promeneurs des plages et des places. */
  passants: number; flaneurs: number;
  /** Part du public ajouté au bord des circuits (commissaires, virages, parking) ; zéro : personne de plus. */
  foule: number;
  /** Usagers au plus sur le monde ouvert, réglage de circulation le plus chargé, cyclistes. */
  usagers: number; circulation: string; cyclistes: number;
  /** Moteurs des autres véhicules entendus avec leur vraie voix, les plus proches d'abord (`audio/voisins.ts`). */
  voix: number;
  /** Fond de la brume par temps clair (m) : au-delà rien n'est dessiné. */
  brume: number;
  /** Arbres dessinés jusque-là (m). */
  arbres: number;
  /** Au-delà, un usager n'est plus que sa silhouette peinte (m), de jour. */
  usagerFin: number;
  /** Ombres portées de tout le décor proche, et pas seulement autour du véhicule. */
  ombresLoin: boolean;
}
const PLEIN = { foule: 1, voix: 12, sur: 0, partEcran: 0, ombre: 2048, flaneurs: 1, usagers: 60, circulation: "ultra", cyclistes: 2, brume: 3600, arbres: Infinity, usagerFin: Infinity, ombresLoin: false } as const;
/** « Fluide » et « HD » sont les réglages voulus par le joueur ; « Moyen » est entre les deux. */
export const MOYENS: Record<Qualite, Moyens> = {
  fluide: { foule: 0, voix: 2, finesse: 0.7, sur: 0, partEcran: 0.45, ombre: 1024, passants: 6, flaneurs: 0.15, usagers: 20, circulation: "normale", cyclistes: 1, brume: 600, arbres: 300, usagerFin: 40, ombresLoin: false },
  moyen: { ...PLEIN, foule: 0.5, voix: 3, finesse: 0.95, partEcran: 0.6, passants: 20, flaneurs: 0.5, usagers: 36, brume: 900, arbres: 700, usagerFin: 160 },
  hd: { ...PLEIN, voix: 4, finesse: 1.5, partEcran: 0.65, passants: 36, usagers: 50, brume: 1200, arbres: 1200 },
  ultra: { ...PLEIN, finesse: 2, partEcran: 0.75, sur: 1.25, passants: 70, ombresLoin: true },
};
/** Ce que le joueur a changé au préréglage. */
export type Graphismes = Partial<Pick<Moyens, "brume" | "arbres" | "passants" | "usagers" | "usagerFin" | "ombresLoin">>;
/** Curseurs de l'onglet Image. `sans` : au bout de la course, plus aucune limite. */
export const CURSEURS_IMAGE: Record<Exclude<keyof Graphismes, "ombresLoin">, { nom: string; aide: string; min: number; max: number; pas: number; unite: string; sans?: string }> = {
  brume: { nom: "Distance d'affichage", aide: "À gauche, brume proche et image plus légère ; à droite, on voit plus loin", min: 400, max: 3600, pas: 100, unite: " m" },
  arbres: { nom: "Arbres visibles jusqu'à", aide: "À gauche, arbres proches seulement ; à droite, jusqu'à l'horizon", min: 150, max: 2000, pas: 50, unite: " m", sans: "Tous" },
  passants: { nom: "Piétons au plus", aide: "À gauche, moins de monde ; à droite, plus de piétons et plus de calcul", min: 0, max: 100, pas: 2, unite: "" },
  usagers: { nom: "Véhicules au plus", aide: "À gauche, routes plus vides ; à droite, plus de circulation et plus de calcul", min: 5, max: 60, pas: 5, unite: "" },
  usagerFin: { nom: "Véhicules détaillés jusqu'à", aide: "À gauche, les véhicules lointains sont simplifiés plus tôt ; à droite, plus tard", min: 40, max: 400, pas: 20, unite: " m", sans: "Tous" },
};
export function lireGraphismes(v: unknown): Graphismes {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>, g: Graphismes = {};
  for (const k of Object.keys(CURSEURS_IMAGE) as (keyof typeof CURSEURS_IMAGE)[]) { const c = CURSEURS_IMAGE[k], x = o[k]; if (typeof x === "number" && x >= c.min && x <= c.max) g[k] = x; }
  if (typeof o.ombresLoin === "boolean") g.ombresLoin = o.ombresLoin; return g;
}
/** Rien ne se voit au-delà de `fond` : un curseur de distance le repousse s'il le faut, et le fond ramène avec lui ce qui le dépassait. Rend les choix à garder. */
export function accorder<T extends object>(change: T, M: Record<string, unknown>, fond: string, suivis: readonly string[]): T {
  const c = change as Record<string, unknown>, r: Record<string, unknown> = { ...c }, f = c[fond];
  if (typeof f === "number") { for (const k of suivis) if (Number.isFinite(M[k]) && (M[k] as number) > f) r[k] = f; }
  else for (const k of suivis) if (typeof c[k] === "number" && (c[k] as number) > (M[fond] as number)) r[fond] = c[k];
  return r as T;
}
/** Le préréglage, corrigé par les choix du joueur. */
export function composer(q: Qualite, g: Graphismes): Moyens {
  const M: Moyens = { ...MOYENS[q], ...g };
  for (const k of Object.keys(CURSEURS_IMAGE) as (keyof typeof CURSEURS_IMAGE)[]) if (CURSEURS_IMAGE[k].sans && g[k] === CURSEURS_IMAGE[k].max) M[k] = Infinity;
  if (g.passants !== undefined) M.flaneurs = Math.min(1, g.passants / MOYENS.hd.passants);
  if (g.passants === 0) M.foule = 0;
  if (g.usagers !== undefined) M.circulation = "ultra"; // le plafond choisi remplace celui du préréglage
  return M;
}
/** Circulation vraiment roulée : le choix du joueur, sans dépasser ce que la qualité permet. `ordre` : du plus vide au plus chargé. */
export function circulationTenue(choix: string, plafond: string, ordre: readonly string[]): string { return ordre[Math.min(ordre.indexOf(choix), ordre.indexOf(plafond))] ?? choix; }

/** Usagers autour du joueur : le réglage donne une heure moyenne, un tiers de plus en pointe, dans la limite de la qualité d'image. */
export const usagersVoulus = (n: number, max: number) => Math.min(max, Math.max(n, Math.min(36, Math.round(n * 1.3))));
/** Pendant une urgence : le cran de circulation au-dessus ; déjà au plus haut, un quart de plus. */
export function usagersUrgence(crans: readonly number[], cran: number, max: number): number {
  const base = usagersVoulus(crans[cran], max), plus = usagersVoulus(crans[Math.min(cran + 1, crans.length - 1)], Math.round(max * 1.25));
  return plus > base ? plus : Math.round(base * 1.25);
}

/** Résolution imposée par le joueur, en part de celle de l'écran (1 : chaque pixel de l'écran est calculé ; 2 : quatre fois plus, puis réduit) ; 0 : automatique. */
export const RESOLUTION = { min: 0.25, max: 2, pas: 0.05 } as const;
export const lireResolution = (v: unknown): number => (typeof v === "number" && v >= RESOLUTION.min && v <= RESOLUTION.max ? v : 0);
/** Part la plus haute offerte sur cet écran : au-delà de la 4K, la mémoire d'un téléphone n'y suffirait plus. Tous les pixels de l'écran restent toujours permis. */
export const resolutionMax = (largeur: number, hauteur: number, ecran: number) => Math.max(1, Math.min(RESOLUTION.max, Math.floor(Math.sqrt(8.3e6 / Math.max(1, largeur * hauteur * ecran * ecran)) / RESOLUTION.pas) * RESOLUTION.pas));
/** Sans choix du joueur, l'image n'est jamais calculée plus grossièrement que cette part de l'écran, même pour tenir la cadence. */
const PLANCHER = 0.4;
/** Pixels calculés par point d'écran. Automatique : selon la qualité, moins la part cédée pour tenir la cadence ; sinon exactement le choix du joueur. */
export const ratioRendu = (ecran: number, q: Qualite, part: number, resolution: number) => (resolution > 0 ? ecran * resolution : Math.max(PLANCHER * ecran, Math.min(Math.max(ecran, MOYENS[q].sur), Math.max(MOYENS[q].finesse, MOYENS[q].partEcran * ecran)) * part));

const CRANS = ["fluide", "moyen", "hd", "ultra"] as const;
/** Jeu installé sur ordinateur (fenêtre de `bureau/`) : toujours en plein écran, et image au plus beau tant que la machine suit. */
/** Le jeu s'est arrêté brusquement en réglage automatique : un cran de moins la fois suivante, sinon il retomberait dans le même arrêt. */
export const apresArret = (q: Qualite): Qualite => CRANS[Math.max(0, CRANS.indexOf(q as "hd") - 1)];
export const surBureau = typeof location !== "undefined" && location.protocol === "b3d:";
/**
 * Réglage automatique : après quelques secondes de route, essaie un cran de plus si tout est fluide, ou descend si l'appareil peine.
 * Un cran raté n'est plus retenté sur cet appareil. Un cran de moins qui n'accélère rien (écran bridé, économie d'énergie) est rendu.
 * Ultra n'est essayé d'office que par le jeu installé ; sur le site, c'est un choix du joueur.
 */
export class QualiteAuto {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Cran le plus haut à essayer. */
  plafond: Qualite;
  private attente = 6; private duree = 0; private temps: number[] = []; private lentes = 0; private vives = 0; private essais = 0;
  private avant: { cran: Qualite; t: number; monte: boolean } | null = null; private fige = false;
  constructor(plafond: Qualite = "hd") { this.plafond = CRANS.includes(plafond) ? plafond : "hd"; }

  /** Durée d'une image roulée (s), qualité en place, part de finesse déjà gardée. Rend la qualité à prendre, ou null. */
  pas(dt: number, q: Qualite, facteur: number): Qualite | null {
    if (!(dt > 0) || dt > 1.5) return null; // au-delà, la page dormait ; en deçà, même très lente, l'image compte
    if (this.attente > 0) { this.attente -= dt; return null; }
    this.temps.push(dt); if ((this.duree += dt) < 2) return null;
    const l = this.temps.sort((a, b) => a - b), t = l[Math.floor(l.length * 0.6)], n = CRANS.indexOf(q as "hd"); this.temps = []; this.duree = 0;
    if (n < 0) return null;
    const A = this.avant;
    if (A && !A.monte) { // le cran de moins a-t-il servi ?
      this.avant = null;
      if (t > A.t * 0.93 && t > 1 / 50) { this.fige = true; return this.changer(A.cran); }
    }
    const penible = t > 1 / 30, lent = penible || (t > 1 / 46 && facteur < 0.8);
    if (lent) {
      this.vives = 0; if (this.fige || ++this.lentes < 2 || !n) return null;
      if (A?.monte) { this.plafond = CRANS[n - 1]; this.avant = null; return this.changer(CRANS[n - 1]); }
      this.plafond = CRANS[n - 1]; this.avant = { cran: q, t, monte: false }; return this.changer(CRANS[n - 1]);
    }
    this.lentes = 0;
    if (t > 1 / 55 || facteur < 1) { this.vives = 0; return null; }
    if (++this.vives < 3 || this.essais >= 2 || n >= CRANS.indexOf(this.plafond as "hd")) return null;
    this.essais++; this.avant = { cran: q, t, monte: true }; return this.changer(CRANS[n + 1]);
  }
  private changer(q: Qualite) { this.attente = 3; this.lentes = this.vives = 0; return q; }
}
/** Première qualité essayée : prudente au doigt et sur les petites machines. */
export const qualiteDepart = (tactile: boolean, coeurs: number, memoire: number, bureau = false): Qualite => (bureau ? "ultra" : tactile || coeurs <= 4 || memoire <= 4 ? "moyen" : "hd");
/**
 * Qualité reprise au lancement. Un arrêt brutal en automatique retire un cran pour de bon.
 * Jeu installé : chaque lancement repart de `depart` (Ultra), une baisse en route ne vaut que pour la partie ; et un choix fait
 * sur un autre appareil, arrivé avec une sauvegarde (`ailleurs`), n'y compte pas.
 */
export function reprendreQualite(lus: { style?: unknown; styleAuto?: unknown; stylePlafond?: unknown; styleAppareil?: unknown }, appareil: string, bureau: boolean, brutal: boolean, premiere: Qualite) {
  const connu = (q: unknown): q is Qualite => CRANS.includes(q as "hd"), ailleurs = bureau && !String(lus.styleAppareil ?? "").includes("×bureau");
  const auto = ailleurs || (typeof lus.styleAuto === "boolean" ? lus.styleAuto : !["fluide", "moyen", "ultra"].includes(lus.style as string)), essaye = auto && !ailleurs && lus.styleAppareil === appareil;
  const prevu = connu(lus.style) && (!auto || essaye) ? lus.style : premiere, style = brutal && auto ? apresArret(prevu) : prevu;
  return { auto, style, ailleurs, depart: style, plafond: brutal && auto ? style : essaye && connu(lus.stylePlafond) ? lus.stylePlafond : bureau ? "ultra" as Qualite : "hd" as Qualite };
}
