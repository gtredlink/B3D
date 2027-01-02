// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Retours de flamme, autos et motos. Du mélange imbrûlé arrive dans un échappement brûlant et s'y allume. Trois occasions, et rien d'autre :
 * - le lever de pied à haut régime, après avoir vraiment tiré sur le moteur (moteurs qui ne coupent pas l'essence papillon fermé) ;
 * - le passage de rapport à pleine charge, quand l'allumage est coupé un instant ;
 * - le rupteur tenu plus d'une seconde, dont les ratés envoient du mélange cru dans la ligne.
 * Au ralenti, à froid ou en roulant doucement : rien. La plupart des détonations s'entendent sans se voir.
 */
export interface SpecPetarades {
  /** Violence des détonations et des flammes, 1 pour une voiture de course. */
  force: number;
  /** Part des levers de pied francs, échappement brûlant et haut régime, qui en donnent. */
  chance: number;
  /** Détonations au plus par lever de pied. */
  coups: number;
  /** Chance d'un coup isolé quand un rapport monte à pleine charge (allumage coupé un instant). */
  passage: number;
  /** Silence (s) après une salve : ces moteurs toussent parfois, ils ne pétaradent pas sans arrêt. */
  repos: number;
  /** Détonations par seconde, en moyenne, une fois le rupteur tenu plus d'une seconde. */
  rupteur: number;
  /** Part des détonations dont la flamme atteint le bout du tube et se voit. */
  flamme: number;
  /** Secondes de pleine charge qui amènent l'échappement froid à sa température de flamme, et secondes pour qu'il refroidisse. */
  chauffe: number; froid: number;
}

/**
 * Tempéraments tirés de la mécanique, et non d'une cartographie « pop and bang » :
 * - vieux turbo : injection sans coupure, mélange très riche en charge, échappement brûlant ;
 * - carburateurs ou première injection : le papillon fermé tire un mélange bancal qui s'allume parfois plus loin, un ou deux coups sourds ;
 * - turbo moderne : l'essence est coupée au lever de pied, il ne reste presque que le passage de rapport à pleine charge ;
 * - atmosphérique pointu : mélange enrichi à haut régime et collecteurs courts, une flamme rare au lever de pied ou au rupteur ;
 * - moto sportive : la commande de boîte coupe l'allumage, donc surtout au passage de rapport et au rupteur ;
 * - gros mono ou bicylindre : de l'air frais entre dans la ligne au lever de gaz, un ou deux « poc » qu'on voit rarement.
 */
const COURSE: SpecPetarades = { force: 1, chance: 1, coups: 99, passage: 0, repos: 0, rupteur: 0, flamme: 1, chauffe: 0.59, froid: 2.86 };
const ROUTE = { chauffe: 3.5, froid: 14 };
const VIEUX_TURBO: SpecPetarades = { ...ROUTE, force: 0.62, chance: 0.5, coups: 3, passage: 0.18, repos: 5, rupteur: 1.1, flamme: 0.8 };
const CARBURATEURS: SpecPetarades = { ...ROUTE, force: 0.4, chance: 0.35, coups: 2, passage: 0.05, repos: 8, rupteur: 0.35, flamme: 0.5 };
const MODERNE: SpecPetarades = { ...ROUTE, force: 0.36, chance: 0.1, coups: 1, passage: 0.2, repos: 9, rupteur: 0.4, flamme: 0.5 };
const ATMO: SpecPetarades = { ...ROUTE, force: 0.38, chance: 0.16, coups: 2, passage: 0.07, repos: 9, rupteur: 0.6, flamme: 0.6 };
const SPORTIVE: SpecPetarades = { ...ROUTE, force: 0.34, chance: 0.14, coups: 2, passage: 0.1, repos: 8, rupteur: 0.8, flamme: 0.55 };
const GROS_COUPS: SpecPetarades = { ...ROUTE, force: 0.32, chance: 0.3, coups: 2, passage: 0.04, repos: 8, rupteur: 0.35, flamme: 0.3 };
const TEMPERAMENTS: Record<string, SpecPetarades> = {
  maelstrom: { ...VIEUX_TURBO, chauffe: 1.3, force: 0.7, chance: 0.45, flamme: 0.7 }, quaranta: COURSE, quaranta_lm: COURSE, groupeb: { ...VIEUX_TURBO, chauffe: 1.5, force: 0.95, chance: 0.9, coups: 7, repos: 2, rupteur: 2.5, flamme: 1 },
  kaminari: VIEUX_TURBO, godai34: VIEUX_TURBO, saetta: VIEUX_TURBO, rallye: { ...VIEUX_TURBO, chance: 0.4 }, abisko: { ...VIEUX_TURBO, force: 0.48, chance: 0.25, coups: 2, passage: 0.14, repos: 7, flamme: 0.45 },
  estu2_thp: SPORTIVE, estu2_s250: SPORTIVE, estu2_s270: SPORTIVE, estu2_s263: MODERNE, arceau_200: SPORTIVE, arceau_r: SPORTIVE,
  berlinette250: MODERNE, berl2_252l: MODERNE, berl2_252v: MODERNE, berl2_292: MODERNE, berl2_292v: MODERNE, berl2_300v: MODERNE, berl2_300: MODERNE, berl2_300a: MODERNE, berl2_300s: MODERNE, berl2_300p: MODERNE, berl2_300c: MODERNE, berl2_300e: MODERNE, berl2_345: MODERNE, berl2_270k: MODERNE, berl2_350k: MODERNE, alcyon: { ...MODERNE, chance: 0.14, coups: 1, passage: 0.12, flamme: 0.45 }, fleuret430: { ...ATMO, force: 0.44, chance: 0.22, coups: 2, passage: 0.14, flamme: 0.65 }, sylphe: { ...ATMO, force: 0.28, chance: 0.12, coups: 1, passage: 0.04, flamme: 0.35 }, cantata: { ...CARBURATEURS, force: 0.42, chance: 0.4, coups: 2 }, berlinette: CARBURATEURS, selkie42: { ...CARBURATEURS, force: 0.44, chance: 0.32, coups: 2, flamme: 0.4 }, solvik: { ...CARBURATEURS, force: 0.34, chance: 0.25, coups: 1, flamme: 0.35 }, bronco68: { ...CARBURATEURS, force: 0.5 }, kitsune_240: CARBURATEURS, tarn1800: CARBURATEURS, chamois: { ...CARBURATEURS, chance: 0.25, coups: 1 },
  hachi: { ...CARBURATEURS, chance: 0.25 }, griffe19: { ...CARBURATEURS, chance: 0.22 }, tarn16s: { ...CARBURATEURS, chance: 0.22 }, isar23: { ...CARBURATEURS, chance: 0.25 }, heritage: ATMO,
  boxer1_t: CARBURATEURS, boxer1_s: CARBURATEURS, boxer1_rs: CARBURATEURS,
  boxer2_30: CARBURATEURS, boxer2_32: CARBURATEURS, boxer2_t: { ...VIEUX_TURBO, chance: 0.45 },
  boxer3_c: ATMO, boxer3_rs: ATMO, boxer3_t: { ...VIEUX_TURBO, force: 0.52, chance: 0.32, coups: 2 },
  boxer4_c: ATMO, boxer4_rs: ATMO, boxer4_t: { ...MODERNE, force: 0.42, chance: 0.2, coups: 2 }, boxer4_clubt: { ...MODERNE, force: 0.48, chance: 0.28, coups: 2 },
  crotale1: ATMO, crotale2: ATMO, crotale3: ATMO, crotale4: ATMO, crotale4_piste: ATMO, crotale5: ATMO, crotale5_piste: ATMO, kanade: ATMO, kanade_piste: ATMO,
  boxer5_c: ATMO, boxer5_club: ATMO, boxer5_t: MODERNE, boxer5_clubt: { ...MODERNE, force: 0.46, chance: 0.22, coups: 2 },
  boxer6_c: ATMO, boxer6_s: ATMO, boxer6_sa: ATMO, boxer6_club: ATMO, boxer6_t: MODERNE,
  boxer7_s: ATMO, boxer7_sa: ATMO, boxer7_s2: MODERNE, boxer7_club: ATMO, boxer7_clubt: { ...MODERNE, force: 0.52, chance: 0.26, coups: 2, flamme: 0.6 },
  boxer8_c: MODERNE, boxer8_s: MODERNE, boxer8_gts: { ...MODERNE, chance: 0.16 }, boxer8_club: ATMO, boxer8_ts: MODERNE,
  zephyr_r: MODERNE, farallon_x: MODERNE, farallon_c: MODERNE, tarn7_x: MODERNE, tarn7_xa: MODERNE, tarn7_xsw: MODERNE, altair: MODERNE, gti: MODERNE, m4: MODERNE, kitsune: MODERNE, godai: MODERNE, quadri: MODERNE, avant_rs: MODERNE, corsaire: MODERNE, sterling: MODERNE, bramwell_s: { ...MODERNE, force: 0.52, chance: 0.35, coups: 3, passage: 0.28, repos: 5.5, flamme: 0.45 }, belgrave: { ...MODERNE, force: 0.42, chance: 0.20, coups: 2, passage: 0.22, repos: 7, flamme: 0.35 }, sirio_v6: { ...MODERNE, force: 0.48, chance: 0.28, coups: 2, passage: 0.26, repos: 6, flamme: 0.42 }, endurance: MODERNE, urus: MODERNE, vipere: MODERNE,
  isar321: { ...ATMO, chance: 0.2 }, isar343: ATMO, gt3rs: ATMO, supercar: ATMO, gransport: ATMO, tempete: ATMO, belcanto: ATMO, stingray: ATMO, muscle_v8: ATMO, tirreno_s: { ...ATMO, force: 0.52, chance: 0.34, coups: 3, passage: 0.22, repos: 6, flamme: 0.50 }, kitsune_370: { ...ATMO, chance: 0.1 }, tarn28: { ...ATMO, chance: 0.12 }, tarn32: ATMO, brise: { ...ATMO, force: 0.30, chance: 0.10, coups: 1, passage: 0.05 }, brise_rf: { ...ATMO, force: 0.28, chance: 0.08, coups: 1, passage: 0.05 }, sorano2000: { ...ATMO, force: 0.34, chance: 0.12, coups: 1, passage: 0.06, flamme: 0.45 },
};
/** Motos : carburateurs d'époque, sportives, gros monos et bicylindres. Les petites cylindrées, les routières et les deux-temps restent sages. */
const MOTOS_A_FLAMMES: Record<string, SpecPetarades> = {};
for (const id of ["quatuor750", "goeland900", "caravane750", "guepier600", "primadonna", "cormoran750", "albatros1100"]) MOTOS_A_FLAMMES[id] = CARBURATEURS;
for (const id of ["sportive", "r1_cp4", "panigale_v4", "pelerin", "gypaete", "hobereau", "circaete", "aspic", "supersport600", "daytona", "hayase900", "cuiniao675r", "cuiniao675n", "kongque450r", "triple", "guepard", "bourdon", "milan900", "tiercelet650", "tiercelet650_24"]) MOTOS_A_FLAMMES[id] = SPORTIVE;
MOTOS_A_FLAMMES.ouragan = { ...SPORTIVE, force: 0.5, chance: 0.22, passage: 0.18, flamme: 0.8 };
for (const id of ["supermotard", "chacal", "loup1290", "gipfel990", "hyper950", "mono500", "butor500", "roadster", "autour", "merle", "vagabonde", "trail", "brightway", "fleetway", "coyote", "custom", "mammouth", "goliath", "luchs1200", "burle_rs", "burle_cr", "burle_sc", "burle_ss", "burle_mn", "burle_gn"]) MOTOS_A_FLAMMES[id] = GROS_COUPS;
const TEMPERAMENTS_SPORT: Record<string, SpecPetarades> = {
  bramwell_s: { ...MODERNE, force: 0.68, chance: 0.72, coups: 4, passage: 0.35, repos: 2.5, flamme: 0.55 },
  belgrave: { ...MODERNE, force: 0.50, chance: 0.36, coups: 3, passage: 0.26, repos: 4.5, flamme: 0.40 },
  selkie_r: { ...MODERNE, force: 0.78, chance: 0.85, coups: 5, passage: 0.42, repos: 2.2, flamme: 0.5 },
  ravenscar: { ...MODERNE, force: 0.55, chance: 0.42, coups: 3, passage: 0.28, repos: 4, flamme: 0.35 },
  tirreno_s: { ...ATMO, force: 0.64, chance: 0.62, coups: 4, passage: 0.30, repos: 3.0, flamme: 0.55 },
  sirio_v6: { ...MODERNE, force: 0.60, chance: 0.52, coups: 3, passage: 0.32, repos: 3.5, flamme: 0.50 },
};
export const petaradesDe = (id: string, sport = false): SpecPetarades | null => (sport ? TEMPERAMENTS_SPORT[id] : undefined) ?? TEMPERAMENTS[id] ?? MOTOS_A_FLAMMES[id] ?? null;
export const VOITURES_A_FLAMMES = Object.keys(TEMPERAMENTS), MOTOS_FLAMMES = Object.keys(MOTOS_A_FLAMMES);

/** Motos à commande de boîte assistée : on monte les rapports gaz ouverts, l'allumage coupé quelques centièmes. Les autos à double embrayage au tempérament vif le font aussi ; les autres gardent leur seul « prrout » (`petDsg`, son.ts). */
const SHIFTERS = new Set(["sportive", "r1_cp4", "panigale_v4", "triple", "guepard", "hyper950", "chacal", "loup1290", "autour", "bourdon", "epervier", "mouflon", "grue", "gypaete", "circaete", "aspic", "ouragan", "busard", "goliath", "hayase700", "hayase900", "cuiniao675r", "cuiniao675n", "kongque450r", "libellule_400", "mesange_mt25a", "tiercelet650_24"]);
export const aShifter = (f: { id: string; doubleEmbrayage?: boolean }) => SHIFTERS.has(f.id) || Boolean(f.doubleEmbrayage && TEMPERAMENTS[f.id]);
/** Claquement de la coupure d'allumage au passage du rapport supérieur, 0 à 1 : rien sur un filet de gaz, sec à pleine charge près du rupteur. */
export function claquementShifter(gaz: number, regime: number, alea = 0.5): number {
  const g = Math.min(1, Math.max(0, (gaz - 0.2) / 0.8)), r = Math.min(1, Math.max(0, (regime - 0.25) / 0.7));
  return g <= 0 || r <= 0 ? 0 : Math.min(1, (0.1 + 0.9 * g * r ** 1.4) * (0.85 + 0.3 * alea));
}
/** Une flamme accompagne parfois un passage franc, échappement brûlant. */
export const flammeShifter = (force: number, chaleur: number, alea: number) => force > 0.55 && chaleur > 0.6 && alea < 0.14;

/** Régimes, en part du rupteur : armement en charge, lever de pied qui déclenche, fin de salve. */
export const SEUILS_PETARADES = { charge: 0.55, lever: 0.5, fin: 0.36, butee: 0.975 } as const;

export class Petarades {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Chaleur de l'échappement, 0 à 1. */
  chaleur = 0;
  /** La dernière détonation se voit-elle au bout du tube ? */
  visible = true;
  /** Temps passé contre le rupteur, gaz ouverts (s). */
  private butee = 0;
  private salve = 0; private attente = 0; private ouvert = false; private reste = 0; private repos = 0; private readonly alea: () => number;
  constructor(alea: () => number = Math.random) { this.alea = alea; }
  /** Autre véhicule : échappement froid. */
  refroidir() { this.salve = this.chaleur = this.repos = this.butee = 0; this.ouvert = false; }

  /** Force de la détonation qui part maintenant (0 : aucune), déjà dosée selon le véhicule. `gaz` 0 à 1, `regime` en part du rupteur, `monte` : un rapport vient de monter. */
  suivre(dt: number, gaz: number, regime: number, actif = true, T: SpecPetarades = COURSE, monte = false): number {
    const f = this.tirer(dt, gaz, regime, actif, T, monte);
    if (f > 0) this.visible = T.flamme >= 1 || this.alea() < T.flamme;
    return f;
  }

  private tirer(dt: number, gaz: number, regime: number, actif: boolean, T: SpecPetarades, monte: boolean): number {
    const S = SEUILS_PETARADES;
    if (!actif) { this.refroidir(); return 0; }
    this.repos = Math.max(0, this.repos - dt);
    if (monte && gaz > 0.8 && this.chaleur > 0.6 && this.repos <= 0 && this.alea() < T.passage) { this.repos = T.repos; return T.force * (0.5 + 0.4 * this.alea()); }
    if (gaz > 0.5 && regime > S.charge * 0.8) this.chaleur = Math.min(1, this.chaleur + dt / T.chauffe);
    else this.chaleur = Math.max(0, this.chaleur - dt / T.froid);
    // Rupteur : le régime rebondit juste sous la coupure, on compte donc le temps passé tout près.
    this.butee = gaz > 0.7 && regime > S.butee ? this.butee + dt : Math.max(0, this.butee - dt * 4);
    if (this.butee > 1 && this.chaleur > 0.6 && this.alea() < T.rupteur * dt) return T.force * (0.45 + 0.45 * this.alea());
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
