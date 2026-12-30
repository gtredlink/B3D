/** Averses de la partie normale : rares, courtes et annoncées. Le temps ne compte que pendant le jeu. */
const MIN = 60;
/** Bornes en secondes : temps sec entre deux averses, durée d'une averse, ciel qui se couvre puis premières gouttes avant l'averse. */
export const AVERSES = { sec: [50 * MIN, 110 * MIN], duree: [2.5 * MIN, 5 * MIN], voile: 120, gouttes: 40 } as const;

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

/**
 * Ce qu'on voit et ce que la route offre, de 0 à 1 : nuages, gouttes et eau au sol. Chacun suit la météo à son rythme :
 * le ciel se couvre, les gouttes viennent, la chaussée se mouille en une minute, puis sèche bien après la dernière goutte.
 */
export class Temps {
  ciel = 0; pluie = 0; sol = 0;
  /** Secondes pour aller de 0 à 1, puis de 1 à 0. */
  static readonly DUREES = { ciel: [110, 100], pluie: [50, 40], sol: [70, 240] } as const;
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
