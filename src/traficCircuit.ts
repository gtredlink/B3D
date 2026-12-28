/**
 * Circulation sur le circuit : autos et motos du catalogue qui roulent pour le plaisir ou pour le chrono, à sens unique.
 * Chacun suit la trajectoire de course à une part de ce que SON véhicule permet (`limitesVehicule.ts`) ; la part dépend du pilote.
 * Le plus lent serre à droite, clignotant mis, et le plus rapide passe à gauche ; certains oublient les usages, selon le réglage des conducteurs.
 * Repère : `s` le long du tour, `d` en mètres à droite de l'axe. Une image = accélération et appui bornés par la même ellipse que les pneus.
 */
import type { PointsCircuit } from "./carte/circuit.ts";
import { allures, appuiEn, tracer, type Trajectoire } from "./carte/trajectoire.ts";
import { projeterCircuit } from "./chrono.ts";
import { limitesMoto, limitesVoiture, poussee, type Limites } from "./limitesVehicule.ts";
import { MOTOS } from "./motos.ts";
import { borne, G, lisse } from "./physique/maths.ts";
import type { Vehicule } from "./physique/vehicule.ts";
import { type CallbackChocUsagers, dureeEpave, EPAVE_MAX, heurterUsagers, NB_TEINTES, TYPES, type Usager, volerUsager } from "./trafic.ts";
import { voitureParId } from "./voitures.ts";

/** Présence de chaque véhicule : surtout des sportives, quelques autos de tous les jours, une familiale égarée. */
export const PLATEAU: Readonly<Record<string, number>> = {
  gti: 8, gti7: 6, zephyr_r: 7, gt3rs: 8, m4: 6, isar343: 5, mx: 5, coupe: 5, rallye: 4, brise: 3, heritage: 3, avant_rs: 3, quadri: 3, altair: 3, stingray: 2, supercar: 2, belcanto: 1, kitsune_370: 2, kaminari: 2, godai34: 1, s16: 2, griffe19: 2, swift: 2,
  berline_l6: 2, citadine: 2, fjord: 1, eclair_sr: 1, tribu: 1,
  supersport600: 4, sportive: 4, triple: 3, panigale_v4: 2, roadster: 2, hayase900: 2, gt: 1, hyper950: 1,
};
/** Autos ordinaires : leurs conducteurs découvrent le circuit. */
const PROMENEURS = new Set(["berline_l6", "citadine", "fjord", "eclair_sr", "tribu", "gt"]);
const CHOIX = Object.entries(PLATEAU).map(([id, part]) => ({ type: TYPES.findIndex((g) => g.fiche === id && !g.taxi), part })), TOTAL = CHOIX.reduce((s, q) => s + q.part, 0);

export interface Pilote {
  /** 0 : première visite ; 1 : habitué très rapide. */
  niveau: number;
  /** Part de la vitesse possible en virage, et de la puissance employée. */
  part: number; pied: number;
  /** Secondes gardées derrière un autre. */
  distance: number;
  /** Usages oubliés : ne se range pas, colle, double à droite, freine tard, se rabat court. */
  bouche: boolean; colle: boolean; droite: boolean; tard: boolean; rabat: boolean;
}
type Faute = "large" | "corde" | "sortie" | "arret";
interface Etat {
  i: number; pilote: Pilote; rythme: number;
  /** Écart à la trajectoire et sa vitesse. */
  e: number; ev: number;
  /** Se range pour laisser passer (s restantes) ; double en ce moment ; envie de doubler (s). */
  cede: number; double: number; cote: -1 | 1; envie: number;
  faute: Faute | null; fauteT: number; virage: boolean; tic: number; vise: number; plafond: number; hors: boolean;
  /** Place tenue sur la piste (m à droite de l'axe) quand on ne suit plus sa ligne : on se range, on double, on longe quelqu'un. */
  tenu: number | null;
}
export interface EntreeCircuit { points: PointsCircuit; mouille: () => boolean;
  /** Cônes de l'entrée en place : la file passe au pas entre eux. */
  cones?: () => boolean }
interface Autre { s: number; d: number; v: number; dl: number; dL: number; qui: number; lent: boolean }

const AVANT = 1300, ARRIERE = 850, DECISION = 0.1;
/** Passage entre les cônes de l'entrée : [abscisse, écart à l'axe]. Hors de là, la trajectoire normale reprend. */
const PASSAGE: readonly (readonly [number, number])[] = [[18980, 0], [19070, -0.6], [19130, -1.6], [19215, -2.4], [19400, -1], [19431, 3.2], [19469, -3.2], [19507, 3.2], [19560, 0.5]];
const [ZONE0, ZONE1] = [PASSAGE[0][0], PASSAGE[PASSAGE.length - 1][0]], PAS_ZONE = 12.5;

export class TraficCircuit {
  usagers: Usager[] = []; erreurs = 0;
  /** Endroits où l'on agite le drapeau jaune : véhicule arrêté ou accidenté sur la piste ou au bord. */
  dangers: { s: number; d: number }[] = [];
  readonly etats: Etat[] = []; readonly longueur: number; private trace?: Trajectoire;
  /** Calculée à la première demande : sans circulation, elle ne coûte rien. */
  get trajectoire(): Trajectoire { return (this.trace ??= tracer(this.c)); }
  private c: PointsCircuit; private o: EntreeCircuit; private n: number; private graine = 77; private vitesses = new Map<number, { l: Limites; ligne: Float32Array; axe: Float32Array }>();
  private joueur: Autre = { s: 0, d: 99, v: 0, dl: 0.9, dL: 2.2, qui: -1, lent: false }; private rangJ = -1; private capJ = 0; private xJ = 0; private zJ = 0; private arretJ = 0;

  constructor(o: EntreeCircuit) { this.o = o; this.c = o.points; this.n = o.points.points.length; this.longueur = this.n * o.points.pas; }
  private alea() { this.graine = (this.graine * 16807) % 2147483647; return this.graine / 2147483647; }
  private rang(s: number) { return ((Math.floor(s / this.c.pas) % this.n) + this.n) % this.n; }
  /** Distance signée de `b` à `a` le long du tour, au plus court. */
  private ecart(a: number, b: number) { const L = this.longueur, q = (((a - b) % L) + L) % L; return q > L / 2 ? q - L : q; }
  /** Limites et allures d'un type, calculées une fois par état de la route. */
  allure(type: number) {
    const cle = type * 2 + (this.o.mouille() ? 1 : 0); let q = this.vitesses.get(cle);
    if (!q) { const g = TYPES[type], pluie = this.o.mouille(), l = g.deux ? limitesMoto(MOTOS.find((m) => m.id === g.fiche)!, pluie) : limitesVoiture(voitureParId(g.fiche!), pluie), t = this.trajectoire; this.vitesses.set(cle, (q = { l, ligne: allures(this.c, t, l, t.k), axe: allures(this.c, t, l, t.axe) })); }
    return q;
  }

  changerErreurs(e: number) { if (e === this.erreurs) return; this.erreurs = e; this.etats.forEach((st, i) => { st.pilote = this.tirer(this.usagers[i].type, st.pilote.niveau); }); }
  /** `rapide` : penche pour un habitué (derrière le joueur) ou un débutant (devant lui). */
  private tirer(type: number, niveau?: number): Pilote {
    const h = () => this.alea(), promeneur = PROMENEURS.has(TYPES[type].fiche!), n = niveau ?? borne((promeneur ? 0.05 + 0.4 * h() : 0.12 + 0.88 * h() ** 0.85), 0, 1), galeux = this.erreurs <= 0 ? 0 : this.erreurs < 2 ? 0.09 : 0.42, q = () => h() < galeux;
    return { niveau: n, part: 0.7 + 0.27 * n, pied: 0.62 + 0.38 * lisse(0, 0.75, n), distance: 1.5 - 0.95 * n, bouche: q(), colle: q(), droite: q(), tard: q(), rabat: q() };
  }

  regler(nombre: number, x: number, z: number) {
    this.usagers = []; this.etats.length = 0; this.dangers = []; this.situerJoueur(x, z);
    // Plateau du jour : chaque modèle différent coûte à construire et en mémoire ; au-delà d'une quinzaine, on croise des jumelles.
    const jour: { type: number; teinte: number }[] = [], reste = [...CHOIX]; let total = TOTAL;
    for (let k = 0; k < Math.min(nombre, 16); k++) { let r = this.alea() * total, j = 0; while (j < reste.length - 1 && (r -= reste[j].part) > 0) j++; const [q] = reste.splice(j, 1); total -= q.part; jour.push({ type: q.type, teinte: Math.floor(this.alea() * NB_TEINTES) }); }
    for (let k = 0; k < nombre; k++) {
      const { type, teinte } = jour[k % jour.length], g = TYPES[type];
      this.usagers.push({ type, teinte, sens: 1, s: 0, d: 0, vit: 0, freine: false, klaxon: 0, bloque: 0, deport: false, libre: 0, tour: 0, biais: 0, clignotant: 0, x: 0, z: 0, cap: 0, vx: 0, vz: 0, w: 0, m: g.m, I: (g.m * (g.L ** 2 + g.l ** 2)) / 12, dl: g.l / 2, dL: g.L / 2 });
      this.etats.push({ i: 0, pilote: this.tirer(type), rythme: 1, e: 0, ev: 0, cede: 0, double: 0, cote: -1, envie: 0, faute: null, fauteT: 0, virage: false, tic: this.alea() * DECISION, vise: 0, plafond: 99, hors: false, tenu: null });
      this.poser(k, this.joueur.s + (k % 3 === 2 ? -(160 + this.alea() * (ARRIERE - 260)) : 190 + this.alea() * (AVANT - 350)));
    }
  }
  /** Pose un pilote lancé à son allure ; décale tant que la place est prise. */
  poser(k: number, s: number) {
    const o = this.usagers[k], st = this.etats[k], L = this.longueur; for (let t = 0; t < 40; t++) { if (this.usagers.every((a, j) => j === k || !a.vit || Math.abs(this.ecart(a.s, s)) > 30)) break; s += 37; }
    o.s = ((s % L) + L) % L; st.i = this.rang(o.s); Object.assign(st, { e: 0, ev: 0, cede: 0, double: 0, envie: 0, faute: null, virage: true, plafond: 99, hors: false, vise: 0, tenu: null }); Object.assign(o, { libre: 0, epave: undefined, vol: undefined, detresse: false, clignotant: 0, freine: false, w: 0 });
    // Allure tenable ici, sans prendre pour acquise une pointe que seule la fin de la ligne droite donne.
    o.vit = Math.min(this.voulue(k), 38); this.situer(k);
  }
  private repositionner(k: number) {
    const devant = this.joueur.v > 12 ? this.alea() < 0.62 : this.alea() < 0.3, st = this.etats[k], p = this.tirer(this.usagers[k].type);
    // Devant, plutôt ceux qu'on rattrape ; derrière, plutôt ceux qui rattrapent.
    p.niveau = devant ? Math.min(p.niveau, this.alea()) : Math.max(p.niveau, this.alea()); st.pilote = this.tirer(this.usagers[k].type, p.niveau);
    this.poser(k, this.joueur.s + (devant ? 850 + this.alea() * 380 : -(450 + this.alea() * 340)));
  }
  degager(x: number, z: number) { this.situerJoueur(x, z); this.usagers.forEach((o, k) => { if (Math.hypot(o.x - x, o.z - z) < (o.libre ? 8 : 45)) this.repositionner(k); }); }
  liberer(o: Usager) { o.epave = o.libre > 1 ? EPAVE_MAX : o.epave ?? dureeEpave(this.alea()); if (!o.libre) o.libre = 1e-3; }
  private situerJoueur(x: number, z: number) { const p = projeterCircuit(this.c, x, z, this.rangJ), q = this.c.points[p.i]; this.rangJ = p.i; this.joueur.s = p.s; this.joueur.d = (x - q.x) * -q.tz + (z - q.z) * q.tx; this.xJ = x; this.zJ = z; }

  // --- Trajectoire suivie, passage entre les cônes compris
  private enZone(s: number) { return Boolean(this.o.cones?.()) && s > ZONE0 && s < ZONE1; }
  private ligne(i: number): number {
    const d = this.trajectoire.d[i % this.n]; const s = (i % this.n) * this.c.pas; if (!this.enZone(s)) return d;
    let k = 0; while (PASSAGE[k + 1][0] < s) k++; const [s0, d0] = k ? PASSAGE[k] : [ZONE0, this.trajectoire.d[this.rang(ZONE0)]], [s1, d1] = k + 2 < PASSAGE.length ? PASSAGE[k + 1] : [ZONE1, this.trajectoire.d[this.rang(ZONE1)]]; return d0 + (d1 - d0) * lisse(s0, s1, s);
  }
  /** Vitesse que ce pilote vise ici : virage et freinages de son véhicule, à sa mesure. */
  voulue(k: number): number {
    const o = this.usagers[k], st = this.etats[k], p = st.pilote, a = this.allure(o.type), i = (st.i + Math.round((o.vit * 0.12) / this.c.pas)) % this.n;
    let v = a.ligne[i]; if (Math.abs(st.e) > 0.5 || st.tenu !== null) v = Math.min(v, a.axe[i] * (Math.abs(st.e) > 2 ? 0.96 : 1)); v *= Math.min(1, p.part * st.rythme * (p.tard ? 1.02 : 1));
    if (this.o.cones?.()) { const reste = ZONE0 + 60 - o.s; if (this.enZone(o.s) && reste < 0) v = Math.min(v, PAS_ZONE); else if (reste > -1 && reste < 700) v = Math.min(v, Math.sqrt(PAS_ZONE ** 2 + 2 * 3.2 * Math.max(0, reste))); }
    return v;
  }

  // --- Décisions, dix fois par seconde
  private voisins(k: number): Autre[] {
    const o = this.usagers[k], out: Autre[] = []; const j = this.joueur, large = this.c.demi[this.rangJ] ?? 4; if (Math.abs(j.d) < large + 1.2 && Math.abs(this.ecart(j.s, o.s)) < 320) out.push(j);
    this.usagers.forEach((a, q) => { if (q !== k && Math.abs(this.ecart(a.s, o.s)) < 320) out.push({ s: a.s, d: a.d, v: a.libre ? Math.hypot(a.vx, a.vz) : a.vit, dl: a.dl, dL: a.dL, qui: q, lent: this.etats[q].cede > 0 }); }); return out;
  }
  private decider(k: number) {
    const o = this.usagers[k], st = this.etats[k], p = st.pilote, i = st.i, demi = this.c.demi[i], libre = this.voulue(k), zone = this.enZone(o.s), kv = Math.abs(this.trajectoire.axe[i]), aveugle = this.trajectoire.aveugle[i] === 1 || this.trajectoire.aveugle[this.rang(o.s + o.vit * 1.5)] === 1, V = this.voisins(k);
    const danger = this.dangers.find((q) => { const e = this.ecart(q.s, o.s); return e > -15 && e < 60 + o.vit * 5; }), droite = demi - o.dl - 0.3, gauche = -droite;
    st.plafond = 99; let vise = 0, pris = false;
    // Drapeau jaune : on lève, on ne double plus, on passe loin de l'accident.
    if (danger) { st.plafond = Math.max(9, libre * (p.niveau > 0.9 && p.tard ? 0.75 : 0.55)); if (Math.abs(this.ecart(danger.s, o.s)) < 90) { vise = (danger.d > 0 ? gauche : droite) * 0.9 - this.ligne(i); pris = true; } }

    // Derrière : quelqu'un de plus rapide ? Le joueur compte comme les autres.
    let presse = false; for (const a of V) { const e = this.ecart(o.s, a.s) - o.dL - a.dL; if (e < -o.dL * 2 - 6 || a.v < 4) continue; const temps = e / Math.max(1, a.v); if (a.d > demi + 0.6) continue; const vite = a.v > o.vit + 1.5 && e / Math.max(0.5, a.v - o.vit) < 4.5, colle = e < 6 + 0.7 * a.v && (a.qui < 0 ? a.v > o.vit - 0.7 : this.etats[a.qui].envie > 0.5); if (temps < 5 && (vite || colle)) presse = true; }
    if (presse && !p.bouche && !zone && st.double <= 0 && (kv < 1 / 70 || st.cede > 0)) st.cede = Math.max(st.cede, 1.4);
    if (st.cede > 0 && !pris && !st.faute) { st.cede -= DECISION; vise = droite - this.ligne(i); pris = true; st.plafond = Math.min(st.plafond, Math.max(10, libre * (kv > 1 / 220 ? 0.9 : 0.8), 0)); }

    // Devant : suivre, ou passer à gauche. Hors de cause : qui est à côté maintenant, et le sera encore là où on le rejoindra.
    let mene: Autre | null = null, eMene = Infinity;
    for (const a of V) { const e = this.ecart(a.s, o.s) - o.dL - a.dL; if (e < -1 || e > eMene || e > 30 + o.vit * 4.5) continue; if (Math.abs(a.d - o.d) > a.dl + o.dl + 0.45 && Math.abs(a.d - this.ligne(i) - vise) > a.dl + o.dl + 0.3 && (pris || Math.abs(a.d - this.ligne(this.rang(a.s + a.v * borne(e / Math.max(1, o.vit - a.v), 0, 4)))) > a.dl + o.dl + 0.45)) continue; mene = a; eMene = e; }
    const surplus = mene ? libre - mene.v : 0; st.envie = mene && surplus > 1 && eMene < 12 + 1.3 * o.vit ? st.envie + DECISION : Math.max(0, st.envie - DECISION * 2);
    if (mene && st.double <= 0 && !pris && !zone && surplus > (mene.lent ? 0.5 : 2.5) && eMene < Math.max(9, (o.vit - mene.v) * 2.4 + 4) && (!aveugle || (p.droite && p.tard && mene.v > 5) || mene.v < 5)) {
      const placeG = mene.d - mene.dl + demi, placeD = demi - mene.d - mene.dl, il = 2 * o.dl + 0.75;
      if (placeG > il) { st.double = 9; st.cote = -1; } else if ((p.droite || mene.v < 3) && placeD > il) { st.double = 6; st.cote = 1; }
    }
    if (st.double > 0) {
      st.double -= DECISION; const loin = p.rabat ? 2 : 7; let suivi = false; vise = 0;
      for (const a of V) { const e = this.ecart(a.s, o.s) - a.dL - o.dL; if (e > 14 + o.vit * 1.1 || e < -2 * (a.dL + o.dL) - loin || (a.v > o.vit + 1 && e > 0)) continue; const place = st.cote < 0 ? a.d - a.dl - o.dl - 0.55 : a.d + a.dl + o.dl + 0.55; if (a.qui >= 0 && this.etats[a.qui].double > 0 && e > 0) continue; vise = suivi ? (st.cote < 0 ? Math.min(vise, place) : Math.max(vise, place)) : place; suivi = true; }
      if (!suivi) st.double = 0; else { vise = borne(vise - 0.25 * -st.cote, gauche, droite) - this.ligne(i); pris = true; }
    }
    // Distance de sécurité : on peut toujours s'arrêter derrière celui qui précède.
    if (mene && mene.v < 1 && eMene < 6) o.bloque += DECISION; else o.bloque = 0;
    const b = this.allure(o.type).l.frein * (p.colle ? 0.62 : 0.5), T = p.colle ? 0.22 : p.distance * 0.55;
    for (const a of V) {
      const e = this.ecart(a.s, o.s) - o.dL - a.dL, face = Math.abs(a.d - o.d) < a.dl + o.dl + 0.35; if (a !== mene && (!face || e < -1 || e > 30 + o.vit * 4.5)) continue; if (a === mene && st.double > 0 && !face) continue;
      st.plafond = Math.min(st.plafond, e < 2 ? Math.max(0, a.v - (2 - e) * 1.6) : Math.sqrt(a.v ** 2 + 2 * b * Math.max(0, e - 2 - (st.double > 0 ? 0 : T * o.vit * 0.5))));
    }

    // Petites fautes, à l'entrée d'un virage ; les débutants en font plus.
    const virage = Math.abs(this.trajectoire.k[this.rang(o.s + o.vit * 0.8)]) > 1 / 140;
    if (virage && !st.virage) { st.rythme = 1 + (this.alea() - 0.6) * 0.09 * (1.1 - p.niveau); if (this.erreurs > 0 && !st.faute && !zone && !danger && this.alea() < (0.012 + 0.03 * (1 - p.niveau)) * (0.6 + 0.4 * this.erreurs)) { const h = this.alea(); st.faute = h < 0.07 ? "sortie" : h < 0.6 ? "large" : "corde"; st.fauteT = st.faute === "sortie" ? 5 : 2.6; } }
    st.virage = virage;
    if (st.faute && !(pris && (st.faute === "large" || st.faute === "corde"))) {
      const sens = Math.sign(this.trajectoire.axe[i]) || 1, L = this.ligne(i);
      if (st.faute === "large") { vise = borne(L - sens * 1.6, gauche, droite) - L; st.plafond = Math.min(st.plafond, libre * 0.9); }
      else if (st.faute === "corde") { vise = borne(L - sens * 1.1, gauche, droite) - L; st.plafond = Math.min(st.plafond, libre * 0.96); }
      else { const bas = st.faute === "arret" ? 0 : 6; if (!st.hors) { st.hors = true; st.cote = sens > 0 ? -1 : 1; } vise = st.cote * (demi + 1.05) - L; st.plafond = Math.min(st.plafond, bas); }
    }
    // Personne à côté ne se fait serrer : la place occupée borne l'écart visé.
    const but = this.ligne(i) + vise; let mini = -Infinity, maxi = Infinity; for (const a of V) { const e = this.ecart(a.s, o.s), entre = Math.abs(e) - a.dL - o.dL, ferme = e > 0 ? o.vit - a.v : a.v - o.vit; if (entre > 1.5 + Math.max(0, ferme) * 1.8 || (entre > 0 && Math.abs(a.d - o.d) < (a.dl + o.dl) * 0.7)) continue; if (a.d < o.d) mini = Math.max(mini, a.d + a.dl + o.dl + 0.5); else maxi = Math.min(maxi, a.d - a.dl - o.dl - 0.5); }
    if (mini > maxi && maxi - mini > -0.4) mini = maxi = (mini + maxi) / 2;
    st.vise = (mini > maxi ? o.d : borne(but, mini, maxi)) - this.ligne(i); if (mini > maxi) st.plafond = Math.min(st.plafond, o.vit - 1);
    st.tenu = pris || st.vise !== vise ? this.ligne(i) + st.vise : null;
    o.clignotant = st.cede > 0 && !st.faute ? 1 : st.double > 0 && o.d > -0.5 && p.niveau > 0.25 && !p.rabat ? -1 : 0; o.detresse = st.faute === "arret" || (st.faute === "sortie" && o.vit < 7);
    o.deport = st.double > 0;
  }

  // --- Mouvement
  private avancer(k: number, dt: number) {
    const o = this.usagers[k], st = this.etats[k], c = this.c, t = this.trajectoire, i = st.i, { l } = this.allure(o.type), P = c.points[i], v = o.vit;
    if (st.faute) { st.fauteT -= dt; if (st.faute === "sortie" && v < 6.5 && st.fauteT < 0) { st.faute = this.alea() < 0.45 ? "arret" : null; st.fauteT = 35 + this.alea() * 40; } else if (st.fauteT < 0) st.faute = null; if (!st.faute && st.hors) { if (this.voieLibre(k)) st.hors = false; else { st.faute = "arret"; st.fauteT = 0.5; } } }
    // Appui latéral déjà pris par le virage ; le reste sert à freiner ou à pousser.
    const herbe = Math.abs(o.d) > c.demi[i] + 0.2, k0 = Math.abs(st.e) > 1 ? t.axe[i] : t.k[i], N = appuiEn(l, t.bosse[i], v * v), adh = l.lat * N * (herbe ? 0.42 : 1), lat = Math.abs(v * v * k0 + G * P.devers), q = Math.sqrt(Math.max(0.04, 1 - Math.min(1, lat / adh) ** 2));
    const vise = Math.min(this.voulue(k), st.plafond), pente = G * c.pentes[i], moteur = poussee(l, v), roule = l.air * v * v + 0.015 * G, long = l.lat * N * (herbe ? 0.42 : 1) * q;
    const maxi = Math.min(moteur * (st.cede > 0 ? 0.5 : st.pilote.pied), long - roule) - pente, mini = -Math.min(l.frein * (N / G) * q * (herbe ? 0.4 : 1), Infinity) - l.air * v * v - pente, a = borne((vise - v) / 0.25, Math.min(mini, maxi), maxi); o.freine = a < -roule - pente - 0.6 || v < 0.3; o.vit = Math.max(0, v + a * dt);
    // Glissement d'un côté à l'autre : souple, et borné par ce qui reste d'adhérence.
    const large = st.hors ? c.demi[i] + 1.15 : Math.max(0.1, c.demi[i] - o.dl - 0.12), L0 = this.ligne(i), but = borne(st.tenu ?? L0 + st.vise, -large, large) - L0, L1 = this.ligne(i + 1), tenu = st.tenu !== null, glisse = tenu ? (-(L1 - L0) / c.pas) * v : 0, ramene = tenu ? (-(L1 - 2 * L0 + this.ligne(i + this.n - 1)) / c.pas ** 2) * v * v : 0, reste = Math.max(0.5, Math.min(2.8, Math.sqrt(Math.max(0, adh * adh - lat * lat)) * 0.45)), w = v < 4 ? 0.6 : tenu ? 1.9 : 1.5, pris = v * v * t.k[i] + G * P.devers, fa = borne(ramene + borne(w * w * (but - st.e) - 2 * w * (st.ev - glisse), -reste, reste), Math.min(0, -adh - pris), Math.max(0, adh - pris)); st.ev = v < 0.4 ? 0 : borne(st.ev + fa * dt, -0.16 * v, 0.16 * v); st.e += st.ev * dt;
    const moyen = (v + o.vit) / 2, s = o.s + (Math.sqrt(Math.max(0, moyen * moyen - st.ev * st.ev)) * dt) / Math.max(0.5, 1 - P.courbure * o.d); o.s = s >= this.longueur ? s - this.longueur : s; st.i = this.rang(o.s); this.situer(k, dt);
  }
  private situer(k: number, dt = 0) {
    const o = this.usagers[k], st = this.etats[k], c = this.c, i = st.i, p = c.points[i], b = c.points[(i + 1) % this.n], t = borne((o.s - p.s) / c.pas, 0, 1), L0 = this.ligne(i), L1 = this.ligne(i + 1); let tx = p.tx + (b.tx - p.tx) * t, tz = p.tz + (b.tz - p.tz) * t; const h = Math.hypot(tx, tz); tx /= h; tz /= h;
    o.d = L0 + (L1 - L0) * t + st.e; o.x = p.x + (b.x - p.x) * t - tz * o.d; o.z = p.z + (b.z - p.z) * t + tx * o.d; o.y = p.y + (b.y - p.y) * t;
    // Pente de la ligne, adoucie d'un point au suivant : sinon le cap saute tous les deux mètres.
    const pente = ((L1 - this.ligne(i + this.n - 1)) * (1 - t) + (this.ligne(i + 2) - L0) * t) / (2 * c.pas), derive = Math.atan(pente / Math.max(0.5, 1 - p.courbure * o.d) + (o.vit > 1 ? st.ev / o.vit : 0)), cap = Math.atan2(tx, -tz) + derive; if (dt > 0) o.w = Math.atan2(Math.sin(cap - o.cap), Math.cos(cap - o.cap)) / dt; o.biais = derive; o.cap = cap; o.vx = Math.sin(cap) * o.vit; o.vz = -Math.cos(cap) * o.vit;
    o.tour += (o.vit * dt) / 0.32; o.braquage = borne(Math.atan(this.trajectoire.k[i] * o.dL * 1.25), -0.5, 0.5);
  }
  /** Personne n'arrive dans les six secondes : on peut revenir sur la piste. */
  private voieLibre(k: number) { const o = this.usagers[k]; return this.voisins(k).every((a) => { const e = this.ecart(o.s, a.s); return e < -8 || a.v < 1 || e / a.v > 6; }); }
  private enVue(o: Usager) { const dx = o.x - this.xJ, dz = o.z - this.zJ, d = Math.hypot(dx, dz); return d < 90 || (d < 420 && dx * Math.sin(this.capJ) - dz * Math.cos(this.capJ) > d * 0.4); }

  pas(dt: number, j: Vehicule, onChocUsagers?: CallbackChocUsagers) {
    if (!this.usagers.length) return;
    this.capJ = j.cap; this.situerJoueur(j.x, j.z); this.joueur.v = j.vitesse; this.joueur.dl = j.gabarit.demiLargeur; this.joueur.dL = j.gabarit.demiLongueur; this.arretJ = j.chute || j.vitesse < 2 ? this.arretJ + dt : 0;
    this.dangers.length = 0; this.usagers.forEach((o, k) => { if (o.libre > 0.6 || this.etats[k].faute === "arret" || (this.etats[k].hors && o.vit < 8)) this.dangers.push({ s: o.s, d: o.d }); });
    if (this.arretJ > 1.5 && Math.abs(this.joueur.d) < this.c.demi[this.rangJ] + 1.5 && !this.enZone(this.joueur.s)) this.dangers.push({ s: this.joueur.s, d: this.joueur.d });
    for (let k = 0; k < this.usagers.length; k++) {
      const o = this.usagers[k], st = this.etats[k];
      if (o.libre > 0) {
        volerUsager(o, dt); o.libre += dt; o.freine = true; o.clignotant = 0; const v = Math.hypot(o.vx, o.vz), f = Math.min(v, 0.62 * G * dt); if (v > 1e-6) { o.vx -= (o.vx / v) * f; o.vz -= (o.vz / v) * f; } o.w -= borne(o.w, -4 * dt, 4 * dt); o.x += o.vx * dt; o.z += o.vz * dt; o.cap += o.w * dt; o.vit = 0;
        if (v > 0.2) { const p = projeterCircuit(this.c, o.x, o.z, st.i), q = this.c.points[p.i]; st.i = p.i; o.s = p.s; o.d = (o.x - q.x) * -q.tz + (o.z - q.z) * q.tx; }
        o.epave = (o.epave ?? dureeEpave(this.alea())) - dt; const e = this.ecart(o.s, this.joueur.s); if (Math.abs(e) > 900 || (o.epave < 0 && (!this.enVue(o) || o.epave < -30))) this.repositionner(k); continue;
      }
      const e = this.ecart(o.s, this.joueur.s); if ((e > AVANT || e < -ARRIERE || (o.bloque > 25 && !this.enVue(o))) && !this.enVue(o)) { this.repositionner(k); continue; }
      if ((st.tic -= dt) <= 0) { st.tic += DECISION; if (st.tic < 0) st.tic = 0; this.decider(k); } this.avancer(k, dt);
    }
    heurterUsagers(this.usagers, (o) => this.liberer(o), onChocUsagers, undefined, (a, b) => this.froler(a, b, dt));
  }
  /** Portières qui se frottent : chacun s'écarte, celui de derrière lève le pied. */
  private froler(a: number, b: number, dt: number) { const p = this.usagers[a], q = this.usagers[b], s = Math.sign(p.d - q.d) || 1; this.etats[a].ev += s * 5 * dt; this.etats[b].ev -= s * 5 * dt; const r = this.ecart(p.s, q.s) < 0 ? a : b; this.etats[r].plafond = Math.min(this.etats[r].plafond, Math.max(0, this.usagers[r].vit - 2)); }
  /** Danger devant le joueur, à portée de drapeau : distance (m), ou null. */
  jaune(): { s: number; reste: number } | null { let m: { s: number; reste: number } | null = null; for (const q of this.dangers) { const e = this.ecart(q.s, this.joueur.s); if (e > 25 && e < 420 && (!m || e < m.reste)) m = { s: q.s, reste: e }; } return m; }
}
