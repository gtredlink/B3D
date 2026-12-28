/**
 * Retours de flamme des vieux moteurs suralimentés, au lever de pied seulement. Ces moteurs ne coupent pas l'essence papillon fermé :
 * le mélange imbrûlé s'enflamme dans l'échappement encore brûlant. Il faut donc avoir tiré sur le moteur, puis relâcher à haut régime ;
 * la salve s'éteint quand le régime tombe. Au ralenti ou en roulant doucement, rien.
 */
export interface SpecPetarades {
  /** Violence des détonations et des flammes, 1 pour une voiture de course. */
  force: number;
  /** Part des levers de pied francs, à chaud et à haut régime, qui en donnent. */
  chance: number;
  /** Détonations au plus par lever de pied. */
  coups: number;
  /** Chance d'un coup isolé quand un rapport monte à pleine charge (allumage coupé un instant). */
  passage: number;
  /** Silence (s) après une salve : ces voitures toussent parfois, elles ne pétaradent pas sans arrêt. */
  repos: number;
}

/**
 * Trois tempéraments, tirés de la mécanique et non d'une cartographie « pop and bang » :
 * - vieux turbo : injection sans coupure, mélange très riche en charge, échappement brûlant ;
 * - carburateurs ou première injection : le papillon fermé tire un mélange bancal qui s'allume parfois plus loin, un ou deux coups sourds ;
 * - turbo moderne : l'essence est coupée au lever de pied, il ne reste presque que le passage de rapport à pleine charge.
 */
const COURSE: SpecPetarades = { force: 1, chance: 1, coups: 99, passage: 0, repos: 0 };
const VIEUX_TURBO: SpecPetarades = { force: 0.62, chance: 0.5, coups: 3, passage: 0.18, repos: 5 };
const CARBURATEURS: SpecPetarades = { force: 0.4, chance: 0.35, coups: 2, passage: 0.05, repos: 8 };
const MODERNE: SpecPetarades = { force: 0.36, chance: 0.1, coups: 1, passage: 0.2, repos: 9 };
const TEMPERAMENTS: Record<string, SpecPetarades> = {
  quaranta: COURSE, groupeb: { ...VIEUX_TURBO, force: 0.95, chance: 0.9, coups: 7, repos: 2 },
  kaminari: VIEUX_TURBO, godai34: VIEUX_TURBO, saetta: VIEUX_TURBO, rallye: { ...VIEUX_TURBO, chance: 0.4 },
  berlinette: CARBURATEURS, bronco68: { ...CARBURATEURS, force: 0.5 }, kitsune_240: CARBURATEURS, tarn1800: CARBURATEURS, chamois: { ...CARBURATEURS, chance: 0.25, coups: 1 },
  hachi: { ...CARBURATEURS, chance: 0.25 }, griffe19: { ...CARBURATEURS, chance: 0.22 }, isar23: { ...CARBURATEURS, chance: 0.25 }, heritage: { ...CARBURATEURS, chance: 0.3 },
  zephyr_r: MODERNE, altair: MODERNE, gti: MODERNE, m4: MODERNE, kitsune: MODERNE, godai: MODERNE, quadri: MODERNE, avant_rs: MODERNE, corsaire: MODERNE, sterling: MODERNE, endurance: MODERNE, urus: MODERNE, vipere: MODERNE,
};
export const petaradesDe = (id: string): SpecPetarades | null => TEMPERAMENTS[id] ?? null;
export const VOITURES_A_FLAMMES = Object.keys(TEMPERAMENTS);

/** Régimes, en part du rupteur : armement en charge, lever de pied qui déclenche, fin de salve. */
export const SEUILS_PETARADES = { charge: 0.55, lever: 0.5, fin: 0.36 } as const;

export class Petarades {
  /** Chaleur de l'échappement, 0 à 1 : il faut une bonne demi-seconde de charge pour l'amener à bonne température. */
  chaleur = 0;
  private salve = 0; private attente = 0; private ouvert = false; private reste = 0; private repos = 0; private readonly alea: () => number;
  constructor(alea: () => number = Math.random) { this.alea = alea; }
  /** Autre voiture : échappement froid. */
  refroidir() { this.salve = this.chaleur = this.repos = 0; this.ouvert = false; }

  /** Force de la détonation qui part maintenant (0 : aucune), déjà dosée selon la voiture. `gaz` 0 à 1, `regime` en part du rupteur, `monte` : un rapport vient de monter. */
  suivre(dt: number, gaz: number, regime: number, actif = true, T: SpecPetarades = COURSE, monte = false): number {
    const S = SEUILS_PETARADES;
    if (!actif) { this.refroidir(); return 0; }
    this.repos = Math.max(0, this.repos - dt);
    if (monte && gaz > 0.8 && this.chaleur > 0.6 && this.repos <= 0 && this.alea() < T.passage) { this.repos = T.repos; return T.force * (0.5 + 0.4 * this.alea()); }
    if (gaz > 0.5 && regime > S.charge * 0.8) this.chaleur = Math.min(1, this.chaleur + dt * 1.7);
    else this.chaleur = Math.max(0, this.chaleur - dt * 0.35);
    if (gaz > 0.35) { this.ouvert = regime > S.charge * 0.8; this.salve = 0; return 0; }
    if (gaz > 0.08) return 0;
    if (this.ouvert) {
      this.ouvert = false;
      if (regime > S.lever && this.chaleur > 0.4 && this.repos <= 0 && this.alea() < T.chance) { this.repos = T.repos; this.reste = T.coups > 20 ? T.coups : 1 + Math.floor(this.alea() * T.coups); this.salve = 1 + 1.1 * this.chaleur * regime; this.attente = 0.18 + this.alea() * 0.12; }
    }
    if (this.salve <= 0 || this.reste <= 0) return 0;
    this.salve -= dt; this.attente -= dt;
    if (regime < S.fin) { this.salve = 0; return 0; }
    if (this.attente > 0) return 0;
    // Détonations par grappes irrégulières, de plus en plus espacées.
    this.attente = (this.alea() < 0.55 ? 0.055 + this.alea() * 0.06 : 0.17 + this.alea() * 0.24) * (1.5 - 0.5 * Math.min(1, this.salve));
    this.reste--;
    return T.force * Math.min(1, (0.35 + 0.65 * this.alea()) * (0.55 + 0.45 * this.chaleur) * (0.6 + 0.5 * regime));
  }
}
