// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Circulation sur le circuit : autos et motos du catalogue à sens unique, pilotées par le cœur commun (`pilotes.ts`).
 * Chacun suit la trajectoire de course à une part de ce que SON véhicule permet (`limitesVehicule.ts`).
 * Repère : `s` le long du tour, `d` en mètres à droite de l'axe. Aucun klaxon sur circuit.
 */
import type { PointsCircuit } from "./carte/circuit.ts";
import { MURET, PEAGE, VOIE_TOURISTE } from "./carte/touriste.ts";
import { testerObstacle, type Obstacle } from "./chocs.ts";
import { allures, appuiEn, tracer, type Trajectoire } from "./carte/trajectoire.ts";
import { projeterCircuit } from "./chrono.ts";
import { heurter } from "./physique/collisions.ts";
import { limitesMoto, limitesVoiture, poussee, type Limites } from "./limitesVehicule.ts";
import { MOTOS } from "./motos.ts";
import { borne, G, lisse } from "./physique/maths.ts";
import type { Vehicule } from "./physique/vehicule.ts";
import {
  creerEtatPilote, deciderPilote, DUREE_VIRGULE, estGrave, FACTEUR_FAUTES, lacetVirgule, niveauDe, reactionDe, drapeauBleuDe, drapeauJauneDe, ecartBoucle,
  niveauPilote, PARAMS_CIRCUIT, styleLigne, tirerTemperament,
  type DangerPiste, type DecisionPilote, type EtatPilote, type GenreErreur,
  type ModeCircuit, type MoiPiste, type Temperament, type VoisinPiste,
} from "./pilotes.ts";
import { type CallbackChocUsagers, dureeEpave, EPAVE_MAX, heurterUsagers, NB_TEINTES, rattraper, TYPES, type Usager, volerUsager, tientDebout } from "./trafic.ts";
import { voitureParId } from "./voitures.ts";

/** Présence de chaque véhicule : surtout des sportives, quelques autos de tous les jours, une familiale égarée. */
export const PLATEAU: Readonly<Record<string, number>> = {
  gti: 8, gti7: 6, zephyr_r: 7, gt3rs: 8, m4: 6, isar321: 3, selkie_r: 3, isar343: 5, mx: 5, coupe: 5, rallye: 4, brise: 3, brise_rf: 2, heritage: 3, avant_rs: 3, quadri: 3, altair: 3, stingray: 2, supercar: 2, belcanto: 1, kitsune_370: 2, kaminari: 2, godai34: 1, s16: 2, griffe19: 2, swift: 2,
  crotale5_piste: 2,
  boxer3_rs: 2,
  boxer4_rs: 2,
  boxer5_c: 2, boxer5_club: 3, boxer5_t: 2,
  boxer6_c: 2, boxer6_s: 2, boxer6_sa: 2, boxer6_club: 3, boxer6_t: 2,
  boxer7_s: 2, boxer7_sa: 2, boxer7_s2: 2, boxer7_club: 4, boxer7_clubt: 2,
  boxer8_c: 2, boxer8_s: 2, boxer8_gts: 2, boxer8_club: 4, boxer8_ts: 2,
  berline_l6: 2, citadine: 2, fjord: 1, eclair_sr: 1, arc_perf: 1, tribu: 1,
  supersport600: 4, sportive: 4, triple: 3, panigale_v4: 2, roadster: 2, hayase900: 2, gt: 1, hyper950: 1,
};
/** Autos ordinaires : leurs conducteurs découvrent le circuit. */
const PROMENEURS = new Set(["berline_l6", "citadine", "fjord", "eclair_sr", "tribu", "gt"]);
const CHOIX = Object.entries(PLATEAU).map(([id, part]) => ({ type: TYPES.findIndex((g) => g.fiche === id && !g.taxi), part })), TOTAL = CHOIX.reduce((s, q) => s + q.part, 0);

export interface Pilote extends Temperament {}
interface AllureCache { /** Part du poids sur les roues motrices, négative quand ce sont celles de devant. */ motrices: number; l: Limites; ligne: Float32Array; axe: Float32Array }
interface Etat { /** Couloir choisi au péage, le temps d'y passer. */ couloir?: number; /** Couloir suivi par sa trajectoire : celui du premier choix. */ trace?: number; /** Change de file ou contourne, au pas. */ file?: boolean;
  i: number; pilote: Pilote; rythme: number;
  /** Écart à la trajectoire et sa vitesse. */
  e: number; ev: number;
  /** Miroirs rapides de `ia` pour compatibilité avec les tests et inspecteurs. */
  cede: number; double: number; cote: -1 | 1; envie: number;
  faute: GenreErreur | null; fauteT: number; virage: boolean; tic: number; vise: number; plafond: number; hors: boolean;
  tenu: number | null;
  /** Secondes passées à l'arrêt, et passage au pas le long d'un accident. */ fige?: number; perce?: number;
  multFrein: number;
  /** Côté du virage où l'arrière a décroché. */
  sens?: number;
  ia: EtatPilote;
  /** La voiture suit sa vitesse et non plus sa trajectoire, jusqu'à ce que l'adhérence la rende. */
  emporte?: boolean;
  /** Nez en travers (rad) et sa vitesse : arrière parti, puis contre-braquage. */
  angle: number; rot: number; w0: number; /** Vitesse avant contact. */ vx0: number; vz0: number;
  /** Depuis quand il attend un trou pour revenir. */
  patient?: number;
  /** Parti en tête-à-queue sans gros choc : il repart. */
  seul?: boolean; parcours: number; dehors?: boolean;
  all?: AllureCache;
  allPluie?: boolean;
}
export interface EntreeCircuit {
  points: PointsCircuit; mouille: () => boolean;
  /** Tour touriste : piste barrée, la file passe par la voie du parking et le péage. */
  cones?: () => boolean;
  /** Le bras de ce couloir est levé (0 : le plus près de la piste). */
  passage?: (couloir: number) => boolean;
  mode?: ModeCircuit;
  /** Rails, murs et arbres autour d'un point : ce que heurte un pilote sorti de la piste. */
  decor?: (x: number, z: number) => readonly Obstacle[];
}

const AVANT = 1300, ARRIERE = 850, DECISION = 0.1;
/** En dessous de cette vitesse de choc, deux autos se touchent et continuent, m/s. */
const TOUCHETTE = 3.5;
/** Variation de vitesse qu'un pilote encaisse d'un autre véhicule sans s'arrêter, m/s : environ 13 km/h d'écart entre deux voitures de même masse. Au-delà, la voiture est touchée pour de bon. */
const SUBIE = 2.2;
/** Entre deux erreurs graves : secondes partout, puis mètres et secondes autour du même endroit. */
const REPIT = 12, LOIN = 700, OUBLI = 180;
/** À cette distance, un pilote tient compagnie à un joueur, m. */
const ENTOURAGE = 950;
/** Ce qu'un pilote au pas prend sur l'herbe pour contourner une épave, m. */
const DEBORDE = 1.5;
/** Tour touriste : la file quitte la piste, passe la voie du parking puis le péage, et revient. Hors de là, la trajectoire normale reprend. */
const PASSAGE = VOIE_TOURISTE, [ZONE0, ZONE1] = [PASSAGE[0][0], PASSAGE[PASSAGE.length - 1][0]];
/** Entre ces deux abscisses, la file roule hors de la piste. */
const [HORS0, HORS1] = [19160, 19432], BARRE = PEAGE.s - 1.6;
/** Péage : la file s'ouvre vers les trois couloirs après le totem, puis se referme avant de rejoindre la piste. Au-delà du bras, chacun son tour. */
const RABAT0 = 19060, EVENTAIL = [19303, 19340, 19364, 19391] as const, CHOIX_COULOIR = 19296, MELE = [PEAGE.s + 1, 19408] as const;
const decalage = (couloir: number, s: number) => (couloir ? (PEAGE.couloirs[couloir] - PEAGE.couloirs[0]) * lisse(EVENTAIL[0], EVENTAIL[1], s) * (1 - lisse(EVENTAIL[2], EVENTAIL[3], s)) : 0);
const tronconDe = (s: number) => { let k = 0; while (k < PASSAGE.length - 2 && PASSAGE[k + 1][0] < s) k++; return k; };
/** Allure de la file à l'abscisse `s`, freinage doux compris. */
const allureZone = (s: number) => { const k = tronconDe(s), a = PASSAGE[k], b = PASSAGE[k + 1], u = borne((s - a[0]) / (b[0] - a[0]), 0, 1); return Math.sqrt(a[2] ** 2 + (b[2] ** 2 - a[2] ** 2) * u); };

export class TraficCircuit {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  usagers: Usager[] = [];
  /** Réglage des conducteurs : 0 sans aucune erreur (essais), 1/3 prudents, 1 réalistes, 3 imprudents. */
  erreurs = 0; mode: ModeCircuit;
  /** Le joueur fait des appels de phares ou roule pleins phares. */
  appel = false;
  /** Secours réels en service : les épaves restent jusqu'à la dépanneuse, et un peloton arrêté derrière elles passe au pas par le côté libre. */
  secours = false;
  /** Endroits où l'on agite le drapeau jaune : véhicule arrêté ou accidenté sur la piste ou au bord. */
  dangers: DangerPiste[] = [];
  /** À plusieurs (`multi/convoi.ts`) : circulation posée par le réseau, et joueurs qui comptent tous autant pour placer les pilotes. */
  miroir = false; partage = false;
  private foyers: { s: number; v: number; x: number; z: number; cap: number }[] = []; private compter = 0; private rangs: number[] = []; private loins: { x: number; z: number; libre: number }[] = [];
  readonly etats: Etat[] = []; readonly longueur: number; private trace?: Trajectoire;
  private readonly courte: boolean;
  /** Calculée à la première demande : sans circulation, elle ne coûte rien. */
  get trajectoire(): Trajectoire { return (this.trace ??= tracer(this.c)); }
  private c: PointsCircuit; private o: EntreeCircuit; private n: number; private graine = 77;
  private vitesses = new Map<number, AllureCache>();
  private joueur: VoisinPiste = { s: 0, d: 99, v: 0, dl: 0.9, dL: 2.2, qui: -1, lent: false, double: false, estJoueur: true };
  private rangJ = -1; private capJ = 0; private xJ = 0; private zJ = 0; private arretJ = 0;
  /** Tampons réutilisés pour éviter les allocations par pas. */
  private _voisins: VoisinPiste[] = [];
  private _extVoisins: VoisinPiste[] = [];
  private _moi: MoiPiste = { s: 0, d: 0, v: 0, dl: 0.9, dL: 2.2 };
  private _dec: DecisionPilote = { viseEcart: 0, tenu: null, plafond: 99, multFrein: 1, clignotant: 0, detresse: false, deport: false, aspiration: 0, bloqueDevant: false, pris: false };
  private readonly _alea = () => this.alea();
  private _qui = 0;
  private readonly _ligneEn = (s: number) => this.ligne(this.rang(s)) + this.decale(this._qui, s);

  constructor(o: EntreeCircuit) {
    this.o = o; this.c = o.points; this.n = o.points.points.length;
    this.longueur = this.n * o.points.pas;
    this.courte = this.longueur <= 7000;
    this.mode = o.mode ?? "libre";
  }
  private alea() { this.graine = (this.graine * 16807) % 2147483647; return this.graine / 2147483647; }
  private rang(s: number) { return ((Math.floor(s / this.c.pas) % this.n) + this.n) % this.n; }
  private ecart(a: number, b: number) { return ecartBoucle(a, b, this.longueur); }

  /** Limites et allures d'un type, calculées une fois par état de la route. */
  allure(type: number): AllureCache {
    const pluie = this.o.mouille(), cle = type * 2 + (pluie ? 1 : 0);
    let q = this.vitesses.get(cle);
    if (!q) {
      const g = TYPES[type];
      const l = g.deux ? limitesMoto(MOTOS.find((m) => m.id === g.fiche)!, pluie) : limitesVoiture(voitureParId(g.fiche!), pluie);
      const t = this.trajectoire;
      const tr = g.deux ? "propulsion" : voitureParId(g.fiche!).transmission;
      q = { motrices: tr === "propulsion" ? 0.55 : tr === "traction" ? -0.6 : 1, l, ligne: allures(this.c, t, l, t.k), axe: allures(this.c, t, l, t.axe) };
      this.vitesses.set(cle, q);
    }
    return q;
  }
  private allureEtat(k: number): AllureCache {
    const st = this.etats[k], pluie = this.o.mouille();
    if (!st.all || st.allPluie !== pluie) { st.all = this.allure(this.usagers[k].type); st.allPluie = pluie; }
    return st.all;
  }

  changerMode(mode: ModeCircuit) { this.mode = mode; }
  changerErreurs(e: number) {
    if (e === this.erreurs) return;
    this.erreurs = e;
    for (let i = 0; i < this.etats.length; i++) {
      const st = this.etats[i];
      st.pilote = this.tirer(this.usagers[i].type, st.pilote.niveau);
    }
  }
  private tirer(type: number, niveau?: number): Pilote {
    return tirerTemperament(this._alea, {
      conduite: this.erreurs,
      niveau,
      promeneur: PROMENEURS.has(TYPES[type].fiche!),
    });
  }
  private syncEtat(st: Etat) {
    const ia = st.ia;
    st.rythme = ia.rythme; st.cede = ia.cede; st.double = ia.double; st.cote = ia.cote;
    st.envie = ia.envie; st.faute = ia.faute; st.fauteT = ia.fauteT; st.virage = ia.virage; st.hors = ia.hors;
  }

  private creer(type: number, teinte: number) {
    const g = TYPES[type];
    this.usagers.push({ type, teinte, sens: 1, s: 0, d: 0, vit: 0, freine: false, klaxon: 0, bloque: 0, deport: false, libre: 0, tour: 0, biais: 0, clignotant: 0, x: 0, z: 0, cap: 0, vx: 0, vz: 0, w: 0, m: g.m, I: (g.m * (g.L ** 2 + g.l ** 2)) / 12, dl: g.l / 2, dL: g.L / 2 });
    this.etats.push({ i: 0, pilote: this.tirer(type), rythme: 1, e: 0, ev: 0, cede: 0, double: 0, cote: -1, envie: 0, faute: null, fauteT: 0, virage: false, tic: this.alea() * DECISION, vise: 0, plafond: 99, hors: false, tenu: null, multFrein: 1, angle: 0, rot: 0, w0: 0, vx0: 0, vz0: 0, parcours: 0, ia: creerEtatPilote() });
  }
  admet(type: number) { return TYPES[type]?.fiche !== undefined; }
  refleter(l: readonly { type: number; teinte: number }[]): boolean {
    if (l.length === this.usagers.length && l.every((q, k) => q.type === this.usagers[k].type && q.teinte === this.usagers[k].teinte)) return false;
    this.usagers = []; this.etats.length = 0; for (const q of l) this.creer(q.type, q.teinte); return true;
  }
  reprendre() {
    this.miroir = false;
    this.usagers.forEach((o, k) => {
      const st = this.etats[k], p = projeterCircuit(this.c, o.x, o.z), q = this.c.points[p.i], v = Math.hypot(o.vx, o.vz); st.i = p.i; o.s = p.s; o.d = (o.x - q.x) * -q.tz + (o.z - q.z) * q.tx;
      // Repris au milieu du péage : il garde le couloir où il se trouve.
      st.couloir = undefined; if (this.o.cones?.() && o.s > EVENTAIL[0] + 12 && o.s < EVENTAIL[3]) { let m = Infinity; for (let c = 0; c < 3; c++) { const e = Math.abs(this.ligne(st.i) + decalage(c, o.s) - o.d); if (e < m) { m = e; st.couloir = c; } } }
      st.ia = creerEtatPilote(); st.ia.virage = true; this.syncEtat(st); Object.assign(st, { plafond: 99, vise: 0, tenu: null, multFrein: 1, all: undefined }); o.lacet = 0; o.glisse = 0; o.bloque = 0;
      if (o.libre > 0 || Math.abs(o.d) > this.demi(p.i) + 1.5) { this.liberer(o); return; }
      const L0 = this.ligneDe(k, p.i), pente = (this.ligneDe(k, p.i + 1) - L0) / this.c.pas; o.vit = v; st.e = o.d - L0; st.ev = borne(o.vx * -q.tz + o.vz * q.tx - pente * v, -0.16 * v, 0.16 * v);
    });
  }
  regler(nombre: number, x: number, z: number) {
    this.miroir = false; this.usagers = []; this.etats.length = 0; this.dangers = []; this.situerJoueur(x, z);
    const jour: { type: number; teinte: number }[] = [], reste = [...CHOIX]; let total = TOTAL;
    for (let k = 0; k < Math.min(nombre, 16); k++) {
      let r = this.alea() * total, j = 0;
      while (j < reste.length - 1 && (r -= reste[j].part) > 0) j++;
      const [q] = reste.splice(j, 1); total -= q.part;
      jour.push({ type: q.type, teinte: Math.floor(this.alea() * NB_TEINTES) });
    }
    for (let k = 0; k < nombre; k++) {
      const { type, teinte } = jour[k % jour.length]; this.creer(type, teinte);
      const sPos = this.courte
        ? this.joueur.s + 95 + ((this.longueur - 190) * (k + 0.5)) / Math.max(1, nombre)
        : this.joueur.s + (k % 3 === 2 ? -(160 + this.alea() * (ARRIERE - 260)) : 190 + this.alea() * (AVANT - 350));
      this.poser(k, sPos);
    }
  }
  /** Pose un pilote lancé à son allure ; décale tant que la place est prise. */
  poser(k: number, s: number) {
    const o = this.usagers[k], st = this.etats[k], L = this.longueur;
    for (let t = 0; t < 40; t++) {
      let ok = true;
      for (let j = 0; j < this.usagers.length; j++) {
        const a = this.usagers[j];
        if (j !== k && a.vit && Math.abs(this.ecart(a.s, s)) <= 30) { ok = false; break; }
      }
      if (ok) break;
      s += 37;
    }
    o.s = ((s % L) + L) % L; st.i = this.rang(o.s);
    st.ia = creerEtatPilote(); st.ia.virage = true;
    this.syncEtat(st);
    st.couloir = undefined; st.fige = st.perce = 0; st.e = 0; st.ev = 0; st.plafond = 99; st.vise = 0; st.tenu = null; st.multFrein = 1; st.all = undefined; this.calmer(st); st.parcours = 0;
    Object.assign(o, { libre: 0, ecart: undefined, suivi: undefined, choc: undefined, blessure: undefined, porte: undefined, cabosse: undefined, immobile: undefined, epave: undefined, vol: undefined, detresse: false, clignotant: 0, freine: false, klaxon: 0, w: 0 });
    o.vit = Math.min(this.voulue(k), 38); this.situer(k);
  }
  private repositionner(k: number) {
    const st = this.etats[k];
    if (this.courte) {
      st.pilote = this.tirer(this.usagers[k].type, st.pilote.niveau);
      this.poser(k, this.joueur.s + this.longueur * 0.5 + (this.alea() - 0.5) * this.longueur * 0.3);
      return;
    }
    const F = this.foyer(), devant = F.v > 12 ? this.alea() < 0.62 : this.alea() < 0.3, p = this.tirer(this.usagers[k].type);
    const autre = niveauPilote(this._alea, PROMENEURS.has(TYPES[this.usagers[k].type].fiche!)); p.niveau = devant ? Math.min(p.niveau, autre) : Math.max(p.niveau, autre);
    st.pilote = this.tirer(this.usagers[k].type, p.niveau);
    this.poser(k, F.s + (devant ? 850 + this.alea() * 380 : -(450 + this.alea() * 340)));
  }
  /**
   * Le joueur est reposé ici : chacun garde son tour. Qui occupe sa place avance ou recule un peu sur sa trajectoire ; qui arrive derrière dans sa file
   * lève le pied assez pour l'éviter. Repris ailleurs seulement si rien n'est libre tout près.
   */
  fairePlace(x: number, z: number, cap: number) {
    this.situerJoueur(x, z); const sn = Math.sin(cap), cs = Math.cos(cap);
    for (let k = 0; k < this.usagers.length; k++) {
      const o = this.usagers[k], st = this.etats[k], garde = o.dL + 3.5, large = o.dl + 1.5; if (Math.hypot(o.x - x, o.z - z) > 120) continue;
      if (o.libre) { if (Math.hypot(o.x - x, o.z - z) < 8) this.repositionner(k); continue; }
      const vu = () => { const dx = o.x - x, dz = o.z - z; return { av: dx * sn - dz * cs, lat: Math.abs(dx * cs + dz * sn) }; }, gene = () => { const q = vu(); return Math.abs(q.av) < garde && q.lat < large; };
      if (gene()) {
        const s0 = o.s, { av } = vu(), dos = av >= 0 ? 1 : -1, base = garde + 1 - Math.abs(av); let mieux = false;
        for (const ds of [base * dos, (base + 7) * dos, (base + 14) * dos, -(2 * garde - base + 2) * dos, -(2 * garde - base + 10) * dos]) {
          o.s = (s0 + ds + this.longueur) % this.longueur; st.i = this.rang(o.s); this.situer(k);
          if (!gene() && !this.foyers.some((f) => Math.hypot(f.x - o.x, f.z - o.z) < o.dL + 4) && !this.usagers.some((a, j) => j !== k && Math.hypot(a.x - o.x, a.z - o.z) < a.dL + o.dL + 1.5 && Math.abs((a.x - o.x) * Math.cos(o.cap) + (a.z - o.z) * Math.sin(o.cap)) < a.dl + o.dl + 0.4)) { mieux = true; break; }
        }
        if (!mieux) { this.repositionner(k); continue; }
      }
      const q = vu(); if (q.av < 0 && q.lat < large + 0.6) { o.vit = Math.min(o.vit, Math.sqrt(12 * Math.max(0, -q.av - garde))); this.situer(k); }
    }
  }
  degager(x: number, z: number) {
    this.situerJoueur(x, z);
    for (let k = 0; k < this.usagers.length; k++) {
      const o = this.usagers[k];
      if (Math.hypot(o.x - x, o.z - z) < (o.libre ? 8 : 45)) this.repositionner(k);
    }
  }
  liberer(o: Usager) { const st = this.etats[this.usagers.indexOf(o)]; if (st) st.seul = false; if (!o.libre) this.sinistres.push({ t: this.temps, s: o.s }); o.epave = o.libre > 1 ? EPAVE_MAX : o.epave ?? dureeEpave(this.alea()); if (!o.libre) o.libre = 1e-3; }
  /** Secours réels : petit accrochage, il rejoint sa trajectoire d'où il s'est rangé. */
  repartirDe(o: Usager) {
    const k = this.usagers.indexOf(o), st = this.etats[k]; if (!st) return; const p = projeterCircuit(this.c, o.x, o.z, st.i), q = this.c.points[p.i];
    Object.assign(o, { libre: 0, suivi: undefined, choc: undefined, blessure: undefined, epave: undefined, vol: undefined, immobile: undefined, detresse: false, clignotant: 0, freine: false, w: 0, vit: 3, cabosse: true });
    st.i = p.i; o.s = p.s; o.d = (o.x - q.x) * -q.tz + (o.z - q.z) * q.tx; st.ia = creerEtatPilote(); st.ia.virage = true; this.syncEtat(st); Object.assign(st, { couloir: undefined, trace: undefined, file: false, fige: 0, plafond: 99, vise: 0, tenu: null, multFrein: 1, all: undefined, ev: 0 }); this.calmer(st); st.e = o.d - this.ligneDe(k, p.i); this.situer(k);
  }
  /** Le joueur l'effleure : il encaisse et continue. Faux si le choc est assez fort pour l'arrêter. */
  toucher(o: Usager, vn: number): boolean {
    const k = this.usagers.indexOf(o); if (k < 0 || o.libre || (TYPES[o.type].deux ? vn > 1.2 && !tientDebout(o, vn, this.miroir ? () => 0.999 : undefined) : Math.hypot(o.vx - this.etats[k].vx0, o.vz - this.etats[k].vz0) > SUBIE)) return false;
    if (!this.miroir) this.encaisser(k); return true;
  }
  retirer(o: Usager) { const k = this.usagers.indexOf(o); if (k >= 0) this.repositionner(k); }
  private emprise: [number, number, number, number] | null = null;
  /** Faux loin du circuit : inutile alors de chercher son point le plus proche. */
  private abords(x: number, z: number): boolean {
    if (!this.emprise) {
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity, m = 0; for (const p of this.c.points) { a = Math.min(a, p.x); b = Math.min(b, p.z); c = Math.max(c, p.x); d = Math.max(d, p.z); } for (const l of this.c.demi) m = Math.max(m, l);
      m += 40; this.emprise = [a - m, b - m, c + m, d + m];
    }
    const E = this.emprise; return x > E[0] && x < E[2] && z > E[1] && z < E[3];
  }
  private situerJoueur(x: number, z: number) {
    const p = projeterCircuit(this.c, x, z, this.rangJ), q = this.c.points[p.i];
    this.rangJ = p.i; this.joueur.s = p.s;
    this.joueur.d = (x - q.x) * -q.tz + (z - q.z) * q.tx;
    this.xJ = x; this.zJ = z;
  }

  // --- Trajectoire suivie, passage entre les cônes compris
  /** Demi-largeur roulable : dans la voie du parking, la file sort de la piste. */
  private demi(i: number) { const s = i * this.c.pas; return this.o.cones?.() && s > HORS0 && s < HORS1 ? 21 : this.c.demi[i]; }
  private enZone(s: number) { return Boolean(this.o.cones?.()) && s > ZONE0 && s < ZONE1; }
  private decale(k: number, s: number) { const c = this.etats[k].trace; return c && this.o.cones?.() ? decalage(c, s) : 0; }
  /** Couloir du péage : au hasard parmi les files les plus courtes, choisi une fois par passage. */
  private choisirCouloir(k: number) {
    const o = this.usagers[k], st = this.etats[k]; if (!this.o.cones?.() || o.s < CHOIX_COULOIR - 60 || o.s > EVENTAIL[3] + 30) { st.couloir = st.trace = undefined; return; }
    if (st.couloir !== undefined || o.s < CHOIX_COULOIR) return;
    const gene = this.fixes(k), files = [0, 1, 2].map((c) => (this.barre(k, c, gene) ? 50 : 0)), compte = (s: number, d: number) => { if (s < EVENTAIL[0] || s > PEAGE.s + 4) return; const c = PEAGE.couloirs.findIndex((x) => Math.abs(x - d) < 1.85); if (c >= 0) files[c]++; };
    this.usagers.forEach((a, q) => { if (q === k || a.s < CHOIX_COULOIR || a.s > PEAGE.s + 4) return; const c = this.etats[q].couloir; if (c === undefined || a.libre) compte(a.s, a.d); else files[c]++; });
    compte(this.joueur.s, this.joueur.d); for (const a of this._extVoisins) compte(a.s, a.d);
    const m = Math.min(...files), l = [0, 1, 2].filter((c) => files[c] === m); st.couloir = l[Math.floor(this.alea() * l.length)];
    st.trace = o.s < EVENTAIL[0] + 2 ? st.couloir : 0; // choisi plus loin, il y va au volant au lieu de changer de ligne d'un coup
  }
  private enFile(s: number) { return Boolean(this.o.cones?.()) && s > ZONE0 + 20 && s < ZONE1; }
  /** Chaussée permise à cette abscisse dans la voie du parking et au péage, puis sur la piste. */
  private bords(s: number): readonly [number, number] { return s < MURET[0][0] ? [this.ligne(this.rang(s)) - 2, Math.min(14.2, this.ligne(this.rang(s)) + 2.9)] : s < 19305 ? [MURET[0][1] + 0.3, 14.2] : s < MURET[1][0] ? [MURET[0][1] + 0.3, 20.1] : s < HORS1 ? [this.ligne(this.rang(s)) - 3, this.ligne(this.rang(s)) + 3] : [-this.c.demi[this.rang(s)], this.c.demi[this.rang(s)]]; }
  /** Place tenue en travers de la voie, nez de biais compris. */
  private tient(a: VoisinPiste): { dl: number; dL: number } {
    const q = a.qui ?? -1, u = a !== this.joueur && q >= 0 && q < 1000 && !this.usagers[q].libre ? this.usagers[q] : null; if (!u && (a !== this.joueur || this.rangJ < 0)) return a;
    const p = this.c.points[u ? this.etats[q].i : this.rangJ], b = (u ? u.cap : this.capJ) - Math.atan2(p.tx, -p.tz), c = Math.abs(Math.cos(b)), n = Math.abs(Math.sin(b)); return { dl: a.dl * c + a.dL * n, dL: a.dL * c + a.dl * n };
  }
  /** Ce qui ne repartira pas tout seul : une épave, ou un joueur arrêté pour de bon. Une file à l'arrêt n'en est pas. */
  private fixes(k: number): VoisinPiste[] { const st = this.etats[k]; return this.remplirVoisins(k).filter((a) => a.v < 0.5 && Math.abs(a.d) < 24 && (a.qui !== undefined && a.qui >= 0 && a.qui < 1000 ? Boolean(this.usagers[a.qui]?.libre) : (a === this.joueur && this.arretJ > 6) || (st.fige ?? 0) > 6)); }
  /** Où il sera à l'abscisse `s` s'il gagne `but(s)` depuis sa place, en biaisant au plus d'un mètre pour trois. */
  private passe(o: Usager, but: number, s: number) { const m = 0.33 * Math.max(0, s - o.s - o.dL * 0.8); return borne(but, o.d - m, o.d + m); }
  /** Un obstacle se tient sur le chemin de ce couloir, d'ici la sortie du péage. */
  private barre(k: number, c: number, gene: readonly VoisinPiste[]): boolean {
    const o = this.usagers[k];
    return gene.some((a) => { const t = this.tient(a), s = a.s - t.dL; return a.s + t.dL > o.s && a.s < PEAGE.s + 12 && Math.abs(a.d - this.passe(o, this.ligne(this.rang(s)) + decalage(c, a.s), s)) < t.dl + o.dl + 0.15; });
  }
  /** File au pas, hors de la piste : chacun garde sa voie, s'arrête derrière celui qui précède, et ne s'écarte que pour contourner ce qui ne bougera plus. Entre les îlots, tout droit. */
  private filer(k: number) {
    const o = this.usagers[k], st = this.etats[k], gene = this.fixes(k), V = this._voisins, nez = o.s + o.dL, ilots = PEAGE.s - PEAGE.long / 2, pris = nez > ilots && o.s - o.dL < ilots + PEAGE.long + 1; // entre les îlots
    st.fige = o.vit < 0.5 ? (st.fige ?? 0) + DECISION : 0; st.vise = 0; st.tenu = null; st.perce = 0; st.file = false; o.deport = false; o.clignotant = 0;
    const voie = (c: number, s: number) => this.ligne(this.rang(s)) + decalage(c, s), loin = o.s + 3 + o.vit * 0.8;
    if (st.couloir !== undefined && !pris && nez < ilots && gene.length && this.barre(k, st.couloir, gene)) {
      const l = [0, 1, 2].filter((c) => Math.abs(voie(c, ilots) - o.d) < 0.28 * (ilots - nez) + 0.3 && !this.barre(k, c, gene)).sort((a, b) => Math.abs(voie(a, ilots) - o.d) - Math.abs(voie(b, ilots) - o.d)); if (l.length) st.couloir = l[0];
    }
    // Trop tard pour rejoindre le couloir voulu : celui d'en face, sans jamais couper un îlot.
    if (st.couloir !== undefined && o.s - o.dL < ilots + PEAGE.long + 1 && (pris || nez > ilots - 14)) {
      const tard = (c: number) => Math.abs(voie(c, ilots) - o.d) > 0.33 * Math.max(0, ilots - nez) + 0.5; if (tard(st.couloir)) { const p = [0, 1, 2].sort((a, b) => Math.abs(voie(a, ilots) - o.d) - Math.abs(voie(b, ilots) - o.d))[0]; if (pris || !tard(p)) st.couloir = p; }
    }
    let but = voie(st.couloir ?? 0, loin);
    if (st.couloir !== undefined && st.couloir !== st.trace && Math.abs(decalage(st.couloir, o.s) - decalage(st.trace ?? 0, o.s)) + Math.abs(but - voie(st.trace ?? 0, loin)) > 0.02) st.file = true;
    if (Math.abs(voie(st.trace ?? 0, o.s) - o.d) > 0.5) st.file = true; // écarté : il se rabat en regardant
    // Avant l'éventail et après le péage : le passage libre le plus proche de sa voie, un peu à l'écart des bords car le nez balaie plus large que la caisse.
    if (!pris && (nez < EVENTAIL[1] || o.s > ilots)) {
      const devant = gene.filter((a) => a.s + this.tient(a).dL > o.s - o.dL && a.s < o.s + 45 && (nez > ilots || a.s < ilots)), [g, r] = this.bords(Math.min(nez, ZONE1 - 1)), libre = (d: number, marge: number) => !devant.some((a) => { const t = this.tient(a), s = a.s - t.dL; return Math.abs(a.d - this.passe(o, d, s)) < t.dl + o.dl + marge || Math.abs(a.d - d) < t.dl + o.dl + marge; });
      const sien = (a: VoisinPiste) => { const t = this.tient(a); return Math.abs(a.d - voie(st.couloir ?? 0, a.s)) < t.dl + o.dl + 0.15 || (Math.abs(a.s - o.s) < t.dL + o.dL + 1 && Math.abs(a.d - but) < t.dl + o.dl + 0.15); };
      if (devant.some(sien)) { let note = Infinity, mieux = NaN; for (let d = g + o.dl; d <= r - o.dl; d += 0.2) { if (!libre(d, 0.2)) continue; const n = Math.abs(d - but) + 0.3 * Math.abs(d - o.d) + 6 * Math.max(0, 0.4 - Math.min(d - o.dl - g, r - o.dl - d)); if (n < note) { note = n; mieux = d; } } if (!Number.isNaN(mieux)) { but = mieux; st.file = true; } }
    }
    let v = 99, retenu = false; const va = but - o.d;
    for (const a of V) {
      const e = this.ecart(a.s, o.s); if (e < -9 || e > 90) continue; const t = this.tient(a), L = t.dL + o.dL, l = t.dl + o.dl, arret = gene.includes(a), autre = a.qui !== undefined && a.qui >= 0 && a.qui < 1000 ? this.etats[a.qui] : null, d = a === this.joueur ? a.d + borne(this.glisseJ * 1.2, -4, 4) : autre?.file && autre.tenu !== null && !arret ? a.d + borne(autre.tenu - a.d, -1.5, 1.5) : a.d;
      const chemin = st.file ? this.passe(o, but, a.s - t.dL) : voie(st.couloir ?? 0, a.s) + (o.d - voie(st.trace ?? 0, o.s)) * Math.max(0, 1 - e / 15), dans = (x: number) => Math.min(a.d, d) - l - 0.15 < x && x < Math.max(a.d, d) + l + 0.15;
      // Côte à côte : on ne se rabat pas sur lui ; celui de derrière laisse passer.
      if (Math.abs(e) < L + 0.5 && Math.abs(a.d - o.d) >= l - 0.1) { if (st.file && (a.d - o.d) * va > 0 && Math.abs(a.d - o.d) < l + Math.min(Math.abs(va), 1)) { but = o.d; retenu = true; if (e > 0) v = Math.min(v, a.v * 0.7 + (arret ? 1 : 0)); } if (!(e > 0 && dans(chemin))) continue; }
      if (e <= 0 || (!dans(chemin) && !(dans(o.d) && e - L < 5))) continue;
      const reste = e - L - (arret ? 1 : 1.3); v = Math.min(v, dans(chemin) || !st.file ? (reste < 0 ? 0 : Math.sqrt(a.v * a.v * 0.8 + 4 * reste)) : reste < -0.4 ? 0 : 1 + Math.max(0, reste) * 0.8);
    }
    // Jamais entre les îlots sans être dans l'axe du couloir : retenu par un voisin, il attend avant.
    if (!pris && nez < ilots && st.couloir !== undefined) { const manque = Math.abs(voie(st.couloir, ilots) - o.d) - 0.3; if (manque > 0 && st.file) { const reste = ilots - nez - manque / 0.3; v = Math.min(v, retenu ? Math.sqrt(2 * Math.max(0, reste)) : Math.max(1.2, Math.sqrt(3 * Math.max(0, reste)))); } }
    if (st.file) { st.tenu = but; v = Math.min(v, Math.abs(but - o.d) > 0.4 ? 4 : 8); if (Math.abs(but - o.d) > 0.6) o.clignotant = but > o.d ? 1 : -1; }
    st.plafond = v; st.multFrein = 1;
  }
  /** Sortie du péage : trois couloirs pour une seule voie. Le premier passé garde la tête, les suivants laissent la place d'une voiture. */
  private meler(k: number, v: number): number {
    const o = this.usagers[k]; if (o.s < PEAGE.s - 12 || o.s > MELE[1]) return v;
    const suivre = (s: number, dL: number, va: number, avant: boolean) => { const e = s - o.s; if (s < MELE[0] || s > MELE[1] + 12 || e < 0 || (e === 0 && !avant)) return; const libre = e - dL - o.dL; v = Math.min(v, libre < 1 ? va * 0.55 : Math.sqrt(va * va * 0.8 + 3 * Math.max(0, libre - 2))); };
    this.usagers.forEach((a, q) => { if (q !== k && !a.libre && (this.etats[q].fige ?? 0) < 4) suivre(a.s, a.dL, a.vit, q < k); });
    for (const a of [this.joueur, ...this._extVoisins]) if (a.d > 2 && a.d < 21 && a.v > 0.3) suivre(a.s, a.dL, a.v, true);
    return v;
  }
  /** Trajectoire idéale vue par ce pilote : les moins habiles coupent moins et se placent trop tôt ou trop tard. */
  private ligneDe(k: number, i: number): number {
    const d = this.ligne(i) + this.decale(k, (i % this.n) * this.c.pas), { ampleur, avance } = styleLigne(this.etats[k].pilote.trajectoire, k); if (ampleur > 0.995) return d;
    let f = 1;
    if (this.o.cones?.()) { const s = (i % this.n) * this.c.pas; f = lisse(0, 250, Math.max(ZONE0 - s, s - ZONE1)); if (f <= 0) return d; }
    const u = i + avance / this.c.pas, a = Math.floor(u), T = this.trajectoire.d, n = this.n, d0 = T[(a + n) % n], sienne = (d0 + (T[(a + 1 + n) % n] - d0) * (u - a)) * ampleur;
    return d + (sienne - d) * f;
  }
  /** Courbure de sa ligne à lui : qui utilise moins de largeur tourne plus serré, et cela se paie en adhérence. */
  private courbureDe(k: number, i: number): number {
    const { ampleur } = styleLigne(this.etats[k].pilote.trajectoire, k), c = this.c.points[i].courbure, t = this.trajectoire.k[i]; return ampleur > 0.995 ? t : c + (t - c) * ampleur;
  }
  private ligne(i: number): number {
    const idx = i % this.n, d = this.trajectoire.d[idx];
    if (!this.o.cones?.()) return d;
    const s = idx * this.c.pas; if (s <= ZONE0 || s >= ZONE1) return d;
    const k = tronconDe(s), d0 = k ? PASSAGE[k][1] : this.trajectoire.d[this.rang(ZONE0)], s0 = PASSAGE[k][0], s1 = PASSAGE[k + 1][0];
    const d1 = k + 2 < PASSAGE.length ? PASSAGE[k + 1][1] : this.trajectoire.d[this.rang(ZONE1)];
    return d0 + (d1 - d0) * lisse(s0, s1, s);
  }
  /** Vitesse que ce pilote vise ici : virage et freinages de son véhicule, à sa mesure. */
  voulue(k: number): number {
    const o = this.usagers[k], st = this.etats[k], p = st.pilote, a = this.allureEtat(k);
    const ant = Math.max(0.05, 0.12 * (1 - st.ia.decalFrein * 3) / Math.max(0.8, st.multFrein));
    // Freinage trop tardif : il roule comme s'il était encore quelques mètres plus tôt.
    const tard = st.ia.faute === "bloque" ? 9 + 18 * st.ia.gravite : 0, i = (st.i + Math.round((o.vit * ant - tard) / this.c.pas) + this.n) % this.n;
    // Moins de largeur utilisée, virage plus serré, donc passé moins vite.
    const { ampleur } = styleLigne(p.trajectoire, k); let v = a.ligne[i]; if (ampleur < 0.995) v = Math.min(v, a.axe[i] + (v - a.axe[i]) * ampleur);
    if (Math.abs(st.e) > 0.5 || st.tenu !== null) v = Math.min(v, a.axe[i] * (Math.abs(st.e) > 2 ? 0.96 : 1));
    v *= Math.min(1, p.part * st.ia.rythme * (p.tard ? 1.02 : 1) * (st.ia.revanche > 0 && st.ia.double > 0 ? 1 + 0.04 * p.agressivite : 1) * (1 + 0.012 * st.ia.adrenaline + (st.ia.revanche > 0 ? 0.015 : 0) + (st.ia.elan > 0 ? 0.01 : 0))); // à l'attaque, il va chercher ce qui lui restait
    if (this.o.cones?.()) {
      const reste = ZONE0 - o.s, nez = BARRE - o.s - o.dL;
      if (this.enZone(o.s)) v = Math.min(v, allureZone(o.s));
      else if (reste > -1 && reste < 700) v = Math.min(v, Math.sqrt(PASSAGE[0][2] ** 2 + 2 * 3.2 * Math.max(0, reste)));
      // Bras baissé : arrêt devant, sans jamais le toucher.
      if (nez > -0.5 && nez < 40 && this.o.passage?.(st.couloir ?? 0) === false) v = Math.min(v, Math.sqrt(2 * 1.5 * Math.max(0, nez - 0.6)));
      v = this.meler(k, v);
    }
    return v;
  }

  /** Allure la plus basse qui l'attend d'ici quatre secondes, à trois repères. */
  private loin(k: number): number {
    const o = this.usagers[k], st = this.etats[k], l = this.allureEtat(k).ligne, u = o.vit / this.c.pas, n = this.n;
    return Math.min(l[(st.i + Math.round(u * 1.3)) % n], l[(st.i + Math.round(u * 2.6)) % n], l[(st.i + Math.round(u * 4)) % n]) * Math.min(1, st.pilote.part);
  }

  // --- Décisions, dix fois par seconde
  private remplirVoisins(k: number) {
    const o = this.usagers[k], out = this._voisins; out.length = 0;
    const j = this.joueur, large = this.rangJ < 0 ? 4 : this.demi(this.rangJ);
    j.phares = this.appel;
    if (Math.abs(j.d) < large + 1.2 && Math.abs(this.ecart(j.s, o.s)) < 320) out.push(j);
    const us = this.usagers, et = this.etats;
    for (let q = 0; q < us.length; q++) {
      if (q === k) continue;
      const a = us[q];
      if (Math.abs(this.ecart(a.s, o.s)) >= 320) continue;
      if (a.porte) continue;
      // Secours réels : une épave en travers garde sa vraie largeur, on la contourne large du premier coup.
      let dl = a.dl, dL = a.dL; if ((this.secours || this.enFile(a.s)) && a.libre) { const p = this.c.points[et[q].i], b = a.cap - Math.atan2(p.tx, -p.tz), c = Math.abs(Math.cos(b)), n = Math.abs(Math.sin(b)); dl = a.dl * c + a.dL * n; dL = a.dL * c + a.dl * n; }
      out.push({ s: a.s, d: a.d, v: a.libre ? Math.hypot(a.vx, a.vz) : a.vit, dl, dL, qui: q, lent: et[q].ia.cede > 0, double: et[q].ia.double > 0 });
    }
    for (let q = 0; q < this._extVoisins.length; q++) {
      const a = this._extVoisins[q];
      if (Math.abs(this.ecart(a.s, o.s)) < 320) out.push(a);
    }
    return out;
  }
  private decider(k: number) {
    this.choisirCouloir(k); this._qui = k;
    const o = this.usagers[k], st = this.etats[k], t = this.trajectoire, i = st.i;
    const moi = this._moi; moi.s = o.s; moi.d = o.d; moi.v = o.vit; moi.dl = o.dl; moi.dL = o.dL;
    const iAvant = this.rang(o.s + o.vit * 0.8);
    const aveugle = t.aveugle[i] === 1 || t.aveugle[this.rang(o.s + o.vit * 1.5)] === 1;
    const grave = estGrave(st.ia.faute), dec = deciderPilote({
      moi,
      temp: st.pilote,
      st: st.ia,
      voisins: this.remplirVoisins(k),
      dangers: this.dangers,
      params: PARAMS_CIRCUIT,
      longueur: this.longueur,
      demi: this.demi(i),
      ligneIci: this.ligneDe(k, i),
      kIci: t.k[i],
      kAvant: t.k[iAvant],
      kAxe: t.axe[i],
      aveugle,
      vLibre: this.voulue(k),
      freinMax: this.allureEtat(k).l.frein,
      mode: this.mode,
      dt: DECISION,
      zoneCones: this.enZone(o.s) || this.enZone(o.s + 180),
      alea: this._alea,
      vLoin: this.loin(k),
      risque: this.erreurs > 0 ? FACTEUR_FAUTES[niveauDe(this.erreurs)] * (this.mode === "course" ? 1.3 : 1) * (this.o.mouille() ? 1.6 : 1) * (1 + 0.5 * Math.min(1, st.parcours / 60000)) : 0,
      ligneEn: this.o.cones?.() ? this._ligneEn : undefined,
    }, this._dec);
    if (estGrave(st.ia.faute) && !grave && !this.sage(o.s)) st.ia.faute = null;
    st.plafond = dec.plafond;
    st.vise = dec.viseEcart;
    st.tenu = dec.tenu;
    st.multFrein = dec.multFrein;
    o.bloque = dec.bloqueDevant ? o.bloque + DECISION : 0;
    o.clignotant = dec.clignotant;
    o.detresse = dec.detresse;
    o.deport = dec.deport;
    o.klaxon = 0;
    if (this.enFile(o.s)) this.filer(k); else { st.file = false; this.percer(k); }
    this.syncEtat(st);
  }

  /** Arrêté depuis quelques secondes derrière un accident : il cherche un couloir libre sur quarante mètres et s'y glisse au pas, sinon il attend son tour. */
  private percer(k: number) {
    const o = this.usagers[k], st = this.etats[k], V = this._voisins; st.fige = o.vit < 0.5 ? (st.fige ?? 0) + DECISION : Math.max(0, (st.fige ?? 0) - DECISION / 2);
    if (st.ia.faute || st.ia.hors || (!st.perce && st.fige < 3)) { st.perce = 0; return; }
    const piste = this.demi(st.i) - o.dl - 0.1, large = piste + DEBORDE, devant: { e: number; d: number; l: number; L: number; v: number }[] = []; let gene = false;
    for (const a of V) {
      const e = this.ecart(a.s, o.s); if (e < -12 || e > 40) continue; if (Math.abs(a.d) > this.demi(st.i) + a.dl) continue; devant.push({ e, d: a.d, l: a.dl + o.dl + 0.3, L: a.dL + o.dL, v: a.v }); if (e > -2 && a.v < 1) gene = true;
    }
    if (!gene) { st.perce = 0; return; }
    let but = NaN, note = Infinity; for (let d = -large; d <= large; d += 0.4) { if (devant.some((a) => a.v < 1 && a.e > a.L * 0.6 && Math.abs(a.d - d) < a.l)) continue; const n = Math.abs(d - o.d) + 3 * Math.max(0, Math.abs(d) - piste); if (n < note) { note = n; but = d; } }
    if (Number.isNaN(but)) { if (st.perce) st.plafond = 0; return; }
    st.perce = 1; st.tenu = but; st.vise = 0; let v = 4;
    for (const a of devant) {
      const libre = a.e - a.L; if (a.e > 0 && Math.abs(a.d - o.d) < a.l - 0.1) v = Math.min(v, Math.max(0, libre - 0.8) * 0.8 + (a.v > 1 ? a.v : 0)); // juste devant
      if (Math.abs(a.e) < a.L + 0.4 && (a.d - o.d) * (but - o.d) > 0 && Math.abs(a.d - o.d) < a.l + 0.3) st.tenu = o.d; // à côté : tout droit d'abord
    }
    st.plafond = v; st.multFrein = 1;
  }

  // --- Mouvement
  private avancer(k: number, dt: number) {
    const o = this.usagers[k], st = this.etats[k], ia = st.ia, c = this.c, t = this.trajectoire, i = st.i, { l } = this.allureEtat(k), P = c.points[i], v = o.vit;
    if (ia.faute) {
      ia.fauteT -= dt;
      if (ia.faute === "sortie" && v < 6.5 && ia.fauteT < 0) { ia.faute = this.alea() < 0.45 ? "arret" : null; ia.fauteT = 35 + this.alea() * 40; }
      else if (ia.fauteT < 0) { if (ia.faute !== "arret") ia.rattrapage = 1.2; ia.faute = null; }
      if (!ia.faute && ia.hors) { if (this.voieLibre(k)) ia.hors = false; else { ia.faute = "arret"; ia.fauteT = 0.5; } }
      st.faute = ia.faute; st.fauteT = ia.fauteT; st.hors = ia.hors;
    }
    // Appui latéral déjà pris par le virage ; le reste sert à freiner ou à pousser.
    const herbe = Math.abs(o.d) > this.demi(i) + 0.2, kL = this.courbureDe(k, i), k0 = Math.abs(st.e) > 1 ? t.axe[i] : kL, N = appuiEn(l, t.bosse[i], v * v), adh = l.lat * N * (herbe ? 0.42 : 1), lat = Math.abs(v * v * k0 + G * P.devers), q = Math.sqrt(Math.max(0.04, 1 - Math.min(1, lat / adh) ** 2));
    const sorti = st.emporte ? Math.abs(o.d) - this.demi(i) : -9, vise = Math.min(this.voulue(k), st.plafond, sorti > o.dl ? 5 : sorti > 0 && st.ev * o.d > 0 ? v * 0.95 : 99), pente = G * c.pentes[i], moteur = poussee(l, v), roule = l.air * v * v + 0.015 * G, long = l.lat * N * (herbe ? 0.42 : 1) * q;
    const aspi = ia.aspiration, piedEff = Math.min(1, st.pilote.pied + 0.18 * aspi + (ia.revanche > 0 ? 0.12 : 0));
    const pousseEff = ia.cede > 0 ? moteur * 0.5 : Math.min(moteur + 0.12, moteur * piedEff + aspi * l.air * v * v);
    const maxi = Math.min(pousseEff, long - roule) - pente, mini = -Math.min(l.frein * (N / G) * q * (herbe ? 0.4 : 1), Infinity) - l.air * v * v - pente, a = borne((vise - v) / 0.25, Math.min(mini, maxi), maxi);
    const grave = estGrave(ia.faute), lache = grave || Boolean(st.emporte);
    if (grave) st.emporte = true;
    o.freine = a < -roule - pente - 0.6 || v < 0.3; o.vit = Math.max(0, v + a * dt); o.klaxon = 0;
    // Glissement d'un côté à l'autre : souple, et borné par ce qui reste d'adhérence.
    // S'il file vers l'extérieur de la piste, il se rattrape plus fermement, toujours dans la limite des pneus.
    const large = ia.hors ? this.demi(i) + 1.15 : Math.max(0.1, this.demi(i) - o.dl - 0.12 + (st.perce ? DEBORDE : 0)), L0 = this.ligneDe(k, i), but = borne(st.tenu ?? L0 + st.vise, -large, large) - L0, L1 = this.ligneDe(k, i + 1), tenu = st.tenu !== null, glisse = tenu ? (-(L1 - L0) / c.pas) * v : 0, ramene = tenu ? (-(L1 - 2 * L0 + this.ligneDe(k, i + this.n - 1)) / c.pas ** 2) * v * v : 0, file = !ia.hors && st.ev * (o.d + st.ev * 1.5) > 0 && Math.abs(o.d + st.ev * 1.5) > this.demi(i), reste = file ? Math.max(4, adh * 0.6) : Math.max(0.5, Math.min(2.8, Math.sqrt(Math.max(0, adh * adh - lat * lat)) * 0.45)), w = st.file ? 2.2 : v < 4 ? 0.6 : tenu ? 1.9 : 1.5, pris = v * v * kL + G * P.devers, appui = lache ? Math.sqrt(Math.max(0.04 * adh * adh, adh * adh - Math.min(Math.abs(a), adh) ** 2)) : adh, perte = lache || st.angle || st.rot ? 1 - this.decrocher(k, dt, adh, pris) : 1, veut = w * w * (but - st.e) - 2 * w * (st.ev - glisse),
      // Emporté, il n'obtient que ce que les pneus donnent encore : au-delà, la voiture élargit.
      fa = lache ? borne(ramene + veut, -appui * perte - pris, appui * perte - pris) : borne(ramene + borne(veut, -reste, reste), Math.min(0, -adh - pris), Math.max(0, adh - pris));
    const biais = st.perce || st.file ? 0.42 : lache ? 0.35 : 0.16; st.ev = v < 0.4 && !st.perce ? 0 : borne(st.ev + fa * dt, (st.file ? glisse : 0) - biais * v, (st.file ? glisse : 0) + biais * v); st.e += st.ev * dt;
    // Écarté de sa trajectoire quand celle-ci change de bord : il longe le vibreur au lieu de finir dans l'herbe.
    if (!ia.faute && !ia.hors && !lache) { const bord = this.demi(i) + 1.1; const d = L0 + st.e; if (Math.abs(d) > bord) st.e -= Math.sign(d) * Math.min(Math.abs(d) - bord, 0.16 * v * dt); }
    const moyen = (v + o.vit) / 2, s = o.s + (Math.sqrt(Math.max(0, moyen * moyen - st.ev * st.ev)) * dt) / Math.max(0.5, 1 - P.courbure * o.d);
    o.s = s >= this.longueur ? s - this.longueur : s; st.i = this.rang(o.s); st.parcours += moyen * dt; this.situer(k, dt);
    if (lache || st.angle || st.dehors) this.suivreSortie(k);
  }
  // --- Erreurs graves : la suite ne dépend que de l'adhérence
  private temps = 0; private glisseJ = 0; private sinistres: { t: number; s: number }[] = [];
  /** Une erreur grave n'arrive jamais près d'un accident en cours ou récent : ni suraccident, ni piste bouchée. */
  private sage(s: number): boolean {
    this.sinistres = this.sinistres.filter((a) => this.temps - a.t < OUBLI);
    return !this.sinistres.some((a) => this.temps - a.t < REPIT || Math.abs(this.ecart(a.s, s)) < Math.min(LOIN, this.longueur * 0.12)) && !this.dangers.some((a) => Math.abs(this.ecart(a.s, s)) < Math.min(AVANT, this.longueur * 0.25));
  }
  private calmer(st: Etat) { st.emporte = st.seul = st.dehors = false; st.angle = st.rot = 0; st.patient = undefined; }
  /** Arrière qui décroche quand la poussée prend aux pneus moteurs ce que le virage leur demande ; contre-braquage après le temps de réaction. Rend la part d'appui latéral perdue devant. */
  private decrocher(k: number, dt: number, adh: number, pris: number): number {
    const st = this.etats[k], ia = st.ia, o = this.usagers[k], a = this.allureEtat(k), p = st.pilote, plein = ia.faute === "gaz" && ia.fauteT > 2 - reactionDe(p) * (1 + ia.gravite);
    const demande = plein ? Math.min(1.05, poussee(a.l, o.vit) * (1.1 + 0.5 * ia.gravite) / (adh * Math.abs(a.motrices))) : 0, manque = borne(Math.min(1, Math.abs(pris) / adh) - Math.sqrt(Math.max(0, 1 - demande ** 2)), 0, 0.3); // un pneu qui patine guide encore un peu
    if (a.motrices > 0) st.rot += Math.sign(pris) * manque * 8 * dt;
    if (!plein) { const force = (5 + 4 * p.niveau) * Math.min(1, adh / 9); st.rot -= borne(16 * st.angle + 7 * st.rot, -force, force) * dt; }
    st.angle += st.rot * dt; o.vit = Math.max(0, o.vit - adh * 0.5 * Math.abs(Math.sin(st.angle)) * dt);
    if (Math.abs(st.angle) < 0.01 && Math.abs(st.rot) < 0.05 && !plein) st.angle = st.rot = 0;
    return a.motrices < 0 ? manque : 0;
  }
  /** Ce qu'un pilote sorti rencontre : rail, mur ou arbre. */
  private butter(o: Usager): number {
    if (!this.o.decor) return 0; let fort = 0;
    if (!o.libre) o.w = 0; // au volant, il suit la courbe : ce n'est pas une toupie, et cela gonflait le choc
    for (const b of this.o.decor(o.x, o.z)) { if ("casse" in b && b.casse) continue; const q = testerObstacle(o, b, o.y); if (q) fort = Math.max(fort, heurter(o, null, q)); }
    return fort;
  }
  private suivreSortie(k: number) {
    const o = this.usagers[k], st = this.etats[k], ia = st.ia, demi = this.demi(st.i), loin = Math.abs(o.d) - demi;
    if (Math.abs(st.angle) > (TYPES[o.type].deux ? 0.6 : 0.85)) { this.situer(k); o.w = st.rot; this.liberer(o); st.seul = !TYPES[o.type].deux; return; }
    if (loin > 0.3 && !st.dehors) { st.dehors = true; this.sinistres.push({ t: this.temps, s: o.s }); } else if (loin < -o.dl) st.dehors = false;
    if (loin > 0) { const v = this.butter(o); if (v > TOUCHETTE) { this.liberer(o); return; } if (v > 0) this.encaisser(k); }
    // Entièrement dans l'herbe et presque arrêté : il attend que la voie soit libre avant de revenir.
    if (st.emporte && loin > o.dl && o.vit < 7 && !ia.hors) { ia.hors = true; ia.cote = o.d > 0 ? 1 : -1; ia.faute = "arret"; ia.fauteT = 1.5 + 3 * this.alea(); st.emporte = false; }
    if (!estGrave(ia.faute) && loin < -o.dl && Math.abs(st.ev) < 0.8) st.emporte = false;
  }
  /** Vitesse, écart et lacet repris d'un choc léger : au pilote et à ses pneus de s'en sortir. */
  private encaisser(k: number) {
    const o = this.usagers[k], st = this.etats[k], c = o.cap - (o.lacet ?? 0), sx = Math.sin(c), cz = -Math.cos(c), dl = o.vx * sx + o.vz * cz - o.vit, dt = o.vx * -cz + o.vz * sx;
    o.vit = Math.max(0, o.vit + dl); st.ev += borne(dt, -3, 3); if (o.vit > 6) st.rot += borne((o.w - st.w0) * 0.6, -1.4, 1.4);
    if (Math.abs(dt) > 0.8) st.emporte = true; o.vx = sx * o.vit; o.vz = cz * o.vit; o.w = st.w0;
  }
  private situer(k: number, dt = 0) {
    const o = this.usagers[k], st = this.etats[k], c = this.c, i = st.i, p = c.points[i], b = c.points[(i + 1) % this.n], t = borne((o.s - p.s) / c.pas, 0, 1), L0 = this.ligneDe(k, i), L1 = this.ligneDe(k, i + 1);
    let tx = p.tx + (b.tx - p.tx) * t, tz = p.tz + (b.tz - p.tz) * t; const h = Math.hypot(tx, tz); tx /= h; tz /= h;
    o.d = L0 + (L1 - L0) * t + st.e; o.x = p.x + (b.x - p.x) * t - tz * o.d; o.z = p.z + (b.z - p.z) * t + tx * o.d; o.y = p.y + (b.y - p.y) * t;
    // L'angle pris en changeant de ligne s'efface peu à peu avant l'arrêt : coupé net, le nez pivotait de dix degrés d'une image à l'autre.
    const pente = ((L1 - this.ligneDe(k, i + this.n - 1)) * (1 - t) + (this.ligneDe(k, i + 2) - L0) * t) / (2 * c.pas), derive = Math.atan(pente / Math.max(0.5, 1 - p.courbure * o.d) + (st.ev / Math.max(o.vit, 0.4)) * borne((o.vit - 0.4) / 2.6, 0, 1)), cap = Math.atan2(tx, -tz) + derive, avant = o.lacet ?? 0;
    this.glissade(k);
    if (dt > 0) o.w += Math.min(1, dt / 0.15) * (borne(Math.atan2(Math.sin(cap - o.cap + avant), Math.cos(cap - o.cap + avant)) / dt, -2, 2) - o.w); // un choc change la route d'un coup : sa dérivée n'est pas une rotation
    o.biais = derive; o.cap = cap + o.lacet!; o.vx = Math.sin(cap) * o.vit; o.vz = -Math.cos(cap) * o.vit; st.w0 = o.w; st.vx0 = o.vx; st.vz0 = o.vz;
    o.tour += (o.vit * dt) / 0.32; o.braquage = borne(Math.atan(this.trajectoire.k[i] * o.dL * 1.25) - o.lacet! * 1.3, -0.5, 0.5);
  }
  /** Erreurs qui se voient : arrière qui part puis contre-braquage, ou roues bloquées au freinage raté. */
  private glissade(k: number) {
    const o = this.usagers[k], ia = this.etats[k].ia, moto = Boolean(TYPES[o.type].deux), vif = lisse(8, 18, o.vit);
    o.lacet = 0; o.glisse = 0;
    if (ia.faute === "virgule") {
      const f = lacetVirgule(ia.fauteT); // un pilote sûr de lui rattrape plus tôt
      o.lacet = this.sensVirgule(k) * f * (moto ? 0.1 : 0.34 - 0.12 * this.etats[k].pilote.niveau) * vif; o.glisse = Math.min(1, Math.abs(f) * 1.4) * vif;
    } else if (this.etats[k].angle) { const a = this.etats[k].angle; o.lacet = a; o.glisse = Math.min(1, Math.abs(a) * 3) * vif; }
    else if (ia.faute === "bloque" && o.freine) o.glisse = 0.8 * vif;
    else if (ia.faute === "freinTard" && o.freine) o.glisse = 0.7 * vif;
  }
  /** Après un tête-à-queue sans choc : il remet sa voiture dans le sens de la marche au pas, dès que la voie est libre. */
  private retourner(k: number, dt: number): boolean {
    const o = this.usagers[k], st = this.etats[k], p = this.c.points[st.i], r = Math.atan2(p.tx, -p.tz) - o.cap, reste = Math.atan2(Math.sin(r), Math.cos(r));
    if (o.vol || o.immobile || !this.voieLibre(k)) return false;
    if (Math.abs(reste) < 0.08) { this.repartirDe(o); return true; }
    o.cap += borne(reste, -0.6 * dt, 0.6 * dt); o.x += Math.sin(o.cap) * 2.4 * dt; o.z -= Math.cos(o.cap) * 2.4 * dt; const q = projeterCircuit(this.c, o.x, o.z, st.i), a = this.c.points[q.i]; st.i = q.i; o.s = q.s; o.d = (o.x - a.x) * -a.tz + (o.z - a.z) * a.tx;
    return true;
  }
  private sensVirgule(k: number) { const st = this.etats[k]; if (st.ia.fauteT > DUREE_VIRGULE - 0.1 || !st.sens) st.sens = Math.sign(this.trajectoire.axe[st.i]) || 1; return st.sens; }
  /** Personne n'arrive dans les six secondes : on peut revenir sur la piste. Après une longue attente, un trou plus court suffit, sinon il resterait là sur un circuit chargé. */
  private voieLibre(k: number) {
    const o = this.usagers[k], st = this.etats[k], V = this.remplirVoisins(k), trou = Math.max(2.5, 6 - Math.max(0, this.temps - (st.patient ??= this.temps) - 8) * 0.15);
    for (let q = 0; q < V.length; q++) {
      const a = V[q], e = this.ecart(o.s, a.s);
      if (e >= -8 && a.v >= 1 && e / a.v <= trou) return false;
    }
    st.patient = undefined; return true;
  }
  private enVue(o: Usager) { return this.voit(o, this.xJ, this.zJ, this.capJ) || (this.partage && this.foyers.some((f) => this.voit(o, f.x, f.z, f.cap))); }
  private voit(o: Usager, x: number, z: number, cap: number) { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz); return d < 90 || (d < 420 && dx * Math.sin(cap) - dz * Math.cos(cap) > d * 0.4); }
  /** Écart au joueur le plus proche le long du tour. */
  private ecartJoueur(s: number): number { let e = this.ecart(s, this.joueur.s); if (this.partage) for (const f of this.foyers) { const g = this.ecart(s, f.s); if (Math.abs(g) < Math.abs(e)) e = g; } return e; }
  /** Joueur le moins entouré : c'est autour de lui que le prochain pilote se pose. */
  private foyer(): { s: number; v: number } { let r: { s: number; v: number } = this.joueur; if (!this.partage || !this.foyers.length) return r; let m = Infinity; for (const f of [this.joueur, ...this.foyers]) { const n = this.autour(f.s); if (n < m) { m = n; r = f; } } return r; }
  private autour(s: number) { let n = 0; for (const o of this.usagers) if (Math.abs(this.ecart(o.s, s)) < ENTOURAGE) n++; return n; }
  /** Joueurs dispersés : une fois par seconde, un pilote que personne ne voit rejoint le plus seul. */
  private repartir(dt: number) {
    if (!this.partage || !this.foyers.length || this.courte || (this.compter += dt) < 1) return; this.compter = 0;
    const l = [this.joueur, ...this.foyers].map((f) => ({ f, n: this.autour(f.s) })).sort((a, b) => a.n - b.n), seul = l[0], plein = l.at(-1)!; if (plein.n - seul.n < 3) return;
    const k = this.usagers.findIndex((o) => !o.libre && Math.abs(this.ecart(o.s, plein.f.s)) < AVANT && Math.abs(this.ecart(o.s, seul.f.s)) > AVANT && !this.enVue(o)); if (k >= 0) this.repositionner(k);
  }

  pas(dt: number, j: Vehicule, onChocUsagers?: CallbackChocUsagers, externes?: readonly Usager[]) {
    if (!this.usagers.length) return;
    const d0 = this.joueur.d; this.capJ = j.cap; this.situerJoueur(j.x, j.z); if (dt > 0) this.glisseJ += Math.min(1, dt * 8) * (borne((this.joueur.d - d0) / dt, -8, 8) - this.glisseJ); this.joueur.v = j.vitesse; this.joueur.dl = j.gabarit.demiLargeur; this.joueur.dL = j.gabarit.demiLongueur; this.arretJ = j.chute || j.vitesse < 2 ? this.arretJ + dt : 0;
    this.temps += dt; this.dangers.length = 0; rattraper(this.usagers, dt);
    if (this.miroir) { for (const o of this.usagers) if (o.libre > 0 || o.vit < 1) { const p = projeterCircuit(this.c, o.x, o.z), q = this.c.points[p.i]; o.s = p.s; o.d = (o.x - q.x) * -q.tz + (o.z - q.z) * q.tx; this.dangers.push({ s: o.s, d: o.d }); } this.reperer(dt); return; }
    for (let k = 0; k < this.usagers.length; k++) {
      const o = this.usagers[k], ia = this.etats[k].ia;
      if (o.porte) continue;
      if (o.libre > 0.6 || ia.faute === "arret" || (ia.hors && o.vit < 8)) this.dangers.push({ s: o.s, d: o.d });
    }
    if (this.arretJ > 1.5 && Math.abs(this.joueur.d) < this.c.demi[this.rangJ] + 1.5 && !this.enZone(this.joueur.s)) this.dangers.push({ s: this.joueur.s, d: this.joueur.d });
    this._extVoisins.length = 0; this.foyers.length = 0;
    if (externes && externes.length) {
      for (let q = 0; q < externes.length; q++) {
        const a = externes[q];
        if (!a || !this.abords(a.x, a.z)) continue;
        const w = this.loins[q]; if (!this.partage && w && Math.hypot(a.x - w.x, a.z - w.z) < w.libre) continue; // vu loin de la piste, pas assez déplacé pour y être
        const p = projeterCircuit(this.c, a.x, a.z, this.rangs[q] ?? -1), proche = this.c.points[p.i]; this.rangs[q] = p.i; this.loins[q] = { x: a.x, z: a.z, libre: Math.hypot(a.x - proche.x, a.z - proche.z) - 30 };
        if (this.partage) this.foyers.push({ s: p.s, v: Math.hypot(a.vx, a.vz), x: a.x, z: a.z, cap: a.cap });
        if (p.bord > 2) continue;
        const pt = this.c.points[p.i];
        const d = (a.x - pt.x) * -pt.tz + (a.z - pt.z) * pt.tx;
        if (a.secours) this.dangers.push({ s: p.s, d });
        this._extVoisins.push({ s: p.s, d, v: a.libre || this.partage ? Math.hypot(a.vx, a.vz) : a.vit, dl: a.dl, dL: a.dL, qui: 1000 + q, lent: false, double: false, estJoueur: this.partage });
      }
    }
    // Passage ouvert ou fermé en cours de route (départ choisi, arrivée dans une partie) : personne ne reste derrière les barrières de chantier, ni ne glisse d'une voie à l'autre.
    const ferme = Boolean(this.o.cones?.()); if (ferme !== this.ferme) { this.ferme = ferme; this.usagers.forEach((o, k) => { if (o.s > RABAT0 && o.s < ZONE1) this.repositionner(k); }); }
    this.repartir(dt);
    for (let k = 0; k < this.usagers.length; k++) {
      const o = this.usagers[k], st = this.etats[k];
      if (o.libre > 0) {
        if (o.porte) continue;
        volerUsager(o, dt); o.libre += dt; o.freine = true; o.clignotant = 0; o.klaxon = 0;
        const v = Math.hypot(o.vx, o.vz), f = Math.min(v, 0.62 * G * dt);
        if (v > 1e-6) { o.vx -= (o.vx / v) * f; o.vz -= (o.vz / v) * f; }
        o.w -= borne(o.w, -4 * dt, 4 * dt); o.x += o.vx * dt; o.z += o.vz * dt; o.cap += o.w * dt; o.vit = 0;
        if (v > 0.5 && Math.abs(o.d) > this.demi(st.i) - 1) { const fort = this.butter(o); if (fort > TOUCHETTE) st.seul = false; }
        if (v > 0.2) { const p = projeterCircuit(this.c, o.x, o.z, st.i), q = this.c.points[p.i]; st.i = p.i; o.s = p.s; o.d = (o.x - q.x) * -q.tz + (o.z - q.z) * q.tx; }
        // Voie du parking et péage : les commissaires la poussent à l'écart sans attendre ; la dépanneuse ne sert que là où il reste un couloir.
        if (this.enFile(o.s) && o.libre > 20 && v < 0.5 && (!o.suivi || o.s < EVENTAIL[0] || o.s > EVENTAIL[3]) && (!this.enVue(o) || o.libre > 27)) { this.repositionner(k); continue; }
        if (o.suivi) continue;
        if (st.seul && !this.secours && o.libre > 5 && v < 0.5 && this.retourner(k, dt)) continue;
        o.epave = (o.epave ?? dureeEpave(this.alea())) - dt;
        const e = this.ecartJoueur(o.s);
        if (Math.abs(e) > 900 || (o.epave < 0 && (!this.enVue(o) || o.epave < -30))) this.repositionner(k);
        continue;
      }
      const e = this.ecartJoueur(o.s);
      if ((!this.courte && (e > AVANT || e < -ARRIERE) || (o.bloque > 25 && !this.enVue(o))) && !this.enVue(o)) { this.repositionner(k); continue; }
      if ((st.tic -= dt) <= 0) { st.tic += DECISION; if (st.tic < 0) st.tic = 0; this.decider(k); }
      this.avancer(k, dt);
    }
    heurterUsagers(this.usagers, (o) => this.liberer(o), onChocUsagers, undefined, (a, b) => this.froler(a, b, dt), SUBIE);
  }
  /** Copie : l'abscisse des pilotes, dont les drapeaux et la mini-carte ont besoin, se relit quelques-uns par image. */
  private relu = 0; private ferme = false;
  private reperer(dt: number) { if (dt <= 0) return; for (let q = 0; q < 2 && this.usagers.length; q++) { const k = this.relu++ % this.usagers.length, o = this.usagers[k], p = projeterCircuit(this.c, o.x, o.z), a = this.c.points[p.i]; o.s = p.s; o.d = (o.x - a.x) * -a.tz + (o.z - a.z) * a.tx; } }
  /** Portières qui se frottent : chacun s'écarte, celui de derrière lève le pied. */
  private froler(a: number, b: number, dt: number) {
    const p = this.usagers[a], q = this.usagers[b], s = Math.sign(p.d - q.d) || 1;
    if (!p.libre) { this.encaisser(a); this.etats[a].ev += s * 5 * dt; } if (!q.libre) { this.encaisser(b); this.etats[b].ev -= s * 5 * dt; }
    const r = this.ecart(p.s, q.s) < 0 ? a : b;
    this.etats[r].plafond = Math.min(this.etats[r].plafond, Math.max(0, this.usagers[r].vit - 2));
  }
  /** Danger devant le joueur, à portée de drapeau jaune : distance (m), ou null. */
  jaune(): { s: number; reste: number } | null { return drapeauJauneDe(this.dangers, this.joueur.s, this.longueur); }
  /** Pilote plus rapide derrière le joueur, à portée de drapeau bleu : distance (m), ou null. */
  bleu(toursJoueur = 0): { s: number; reste: number } | null {
    if (!this.usagers.length) return null;
    const moi: MoiPiste = { s: this.joueur.s, d: this.joueur.d, v: this.joueur.v, dl: this.joueur.dl, dL: this.joueur.dL, tours: toursJoueur };
    const v = this._voisins; v.length = 0;
    for (let k = 0; k < this.usagers.length; k++) {
      const a = this.usagers[k];
      if (!a.libre) v.push({ s: a.s, d: a.d, v: a.vit, dl: a.dl, dL: a.dL, qui: k, lent: false, double: false });
    }
    return drapeauBleuDe(v, moi, this.longueur, this.mode);
  }
}
