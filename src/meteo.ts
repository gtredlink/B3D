// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Averses du mode carrière : rares et courtes au départ, annoncées ; le joueur règle leur fréquence. Le temps ne compte que pendant le jeu. */
const MIN = 60;
/** Bornes en secondes : temps sec entre deux averses, durée d'une averse, ciel qui se couvre puis premières gouttes avant l'averse. */
export const AVERSES = { sec: [50 * MIN, 110 * MIN], duree: [2.5 * MIN, 5 * MIN], voile: 120, gouttes: 40 } as const;

/** Part du temps sous la pluie : 5 % au départ. À 0 jamais, à 1 toujours. */
export const PLUIE_DEPART = 0.05;
export const lirePluie = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : PLUIE_DEPART);
/** Plus il pleut souvent, plus les averses durent et moins on attend la suivante. */
const allonge = (p: number) => 1 + 4 * Math.max(0, p - PLUIE_DEPART);
const attente = (p: number) => (allonge(p) * ((1 - p) / Math.max(p, 0.01))) / ((1 - PLUIE_DEPART) / PLUIE_DEPART);

export type Bulletin = "gouttes" | "debut" | "fin" | null;

export class Meteo {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Temps restant avant le prochain changement, s. */
  reste: number;
  averse = false;
  private prevenu = false;
  private hasard: () => number;
  private part: number;

  /** `reste` : attente enregistrée à la session précédente, pour que des parties courtes voient aussi la pluie. */
  constructor(reste?: unknown, hasard: () => number = Math.random, part = PLUIE_DEPART) {
    this.hasard = hasard; this.part = part;
    // Première partie : l'averse peut venir un peu plus tôt, mais jamais au démarrage.
    this.reste = typeof reste === "number" && Number.isFinite(reste) ? Math.max(2 * MIN, Math.min(AVERSES.sec[1] * attente(part), reste)) : this.tirer([15 * MIN, AVERSES.sec[1]]) * Math.min(1, attente(part));
  }
  /** Nouvelle fréquence choisie par le joueur : l'attente en cours suit. */
  regler(part: number) { if (!this.averse) this.reste = part >= 1 ? AVERSES.voile : Math.max(AVERSES.voile, this.reste * (attente(part) / Math.max(attente(this.part), 1e-3))); this.part = part; }

  private tirer([a, b]: readonly [number, number]) { return a + (b - a) * this.hasard(); }

  pas(dt: number): Bulletin {
    this.reste -= dt;
    if (this.averse) { if (this.reste <= 0 && this.part >= 1) this.reste = AVERSES.duree[1]; return this.reste > 0 ? null : this.arreter(); }
    if (this.reste <= 0) { this.averse = true; this.reste = this.tirer(AVERSES.duree) * allonge(this.part); return "debut"; }
    if (this.reste <= AVERSES.gouttes && !this.prevenu) { this.prevenu = true; return "gouttes"; }
    return null;
  }

  /** Fin de l'averse en cours, naturelle ou décidée par le joueur. */
  arreter(): "fin" { this.averse = this.prevenu = false; this.reste = Math.max(AVERSES.gouttes, this.tirer(AVERSES.sec) * attente(this.part)); return "fin"; }

  /** Attente à enregistrer. */
  get attente() { return this.averse ? Math.round(AVERSES.sec[0] * attente(this.part)) : Math.round(this.reste); }
}

/**
 * Ce qu'on voit et ce que la route offre, de 0 à 1 : nuages, gouttes et eau au sol. Chacun suit la météo à son rythme :
 * le ciel se couvre, les gouttes viennent, la chaussée se mouille en une minute, puis sèche en une minute et demie après la dernière goutte : on roule plus vite qu'une journée ne passe.
 */
export class Temps {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  ciel = 0; pluie = 0; sol = 0;
  /** Secondes pour aller de 0 à 1, puis de 1 à 0. */
  static readonly DUREES = { ciel: [110, 100], pluie: [50, 40], sol: [70, 100] } as const;
  /** `vite` : changement demandé par le joueur, qui n'attend pas deux minutes. */
  pas(dt: number, ciel: number, pluie: number, vite = false) {
    const D = Temps.DUREES, k = vite ? 12 : 1, vers = (x: number, but: number, [monte, descend]: readonly [number, number]) => (but > x ? Math.min(but, x + (dt * k) / monte) : Math.max(but, x - (dt * k) / descend));
    this.ciel = vers(this.ciel, ciel, D.ciel); this.pluie = vers(this.pluie, Math.min(pluie, vite ? 1 : this.ciel * 1.5), D.pluie);
    this.sol = this.pluie > 0.15 ? vers(this.sol, 1, [D.sol[0] / Math.max(0.3, this.pluie), D.sol[1]]) : pluie > 0 ? this.sol : vers(this.sol, 0, D.sol);
  }
  poser(pluie: boolean) { this.ciel = this.pluie = this.sol = pluie ? 1 : 0; }
  /** Assez d'eau au sol pour parler de route mouillée : circulation, limites et projections changent là, avec un peu de marge au retour. */
  mouille(avant: boolean) { return this.sol > (avant ? 0.3 : 0.45); }
}
/** Ce que la météo prépare : le ciel se couvre avant l'averse, qui commence et finit par quelques gouttes. */
export function viseeMeteo(m: Pick<Meteo, "averse" | "reste">): { ciel: number; pluie: number } {
  return m.averse ? { ciel: 1, pluie: m.reste < 40 ? 0.25 : 1 } : { ciel: m.reste <= AVERSES.voile ? 1 : 0, pluie: m.reste <= AVERSES.gouttes ? 0.2 : 0 };
}
/** Adhérence sur une route qui se mouille ou qui sèche : `mu` lu route mouillée, `humide` de 0 à 1. */
export const tenueHumide = (mu: number, humide: number) => mu * (1 + 0.52 * (1 - Math.min(1, Math.max(0, humide))));
