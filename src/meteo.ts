/** Averses de la partie normale : rares, courtes et annoncées. Le temps ne compte que pendant le jeu. */
const MIN = 60;
/** Bornes en secondes : temps sec entre deux averses, durée d'une averse, premières gouttes avant que la route soit mouillée. */
export const AVERSES = { sec: [50 * MIN, 110 * MIN], duree: [2.5 * MIN, 5 * MIN], gouttes: 12 } as const;

export type Bulletin = "gouttes" | "debut" | "fin" | null;

export class Meteo {
  /** Temps restant avant le prochain changement, s. */
  reste: number;
  averse = false;
  private prevenu = false;
  private hasard: () => number;

  /** `reste` : attente enregistrée à la session précédente, pour que des parties courtes voient aussi la pluie. */
  constructor(reste?: unknown, hasard: () => number = Math.random) {
    this.hasard = hasard;
    // Première partie : l'averse peut venir un peu plus tôt, mais jamais au démarrage.
    this.reste = typeof reste === "number" && Number.isFinite(reste) ? Math.max(2 * MIN, Math.min(AVERSES.sec[1], reste)) : this.tirer([15 * MIN, AVERSES.sec[1]]);
  }

  private tirer([a, b]: readonly [number, number]) { return a + (b - a) * this.hasard(); }

  pas(dt: number): Bulletin {
    this.reste -= dt;
    if (this.averse) return this.reste > 0 ? null : this.arreter();
    if (this.reste <= 0) { this.averse = true; this.reste = this.tirer(AVERSES.duree); return "debut"; }
    if (this.reste <= AVERSES.gouttes && !this.prevenu) { this.prevenu = true; return "gouttes"; }
    return null;
  }

  /** Fin de l'averse en cours, naturelle ou décidée par le joueur. */
  arreter(): "fin" { this.averse = this.prevenu = false; this.reste = this.tirer(AVERSES.sec); return "fin"; }

  /** Attente à enregistrer. */
  get attente() { return this.averse ? AVERSES.sec[0] : Math.round(this.reste); }
}
