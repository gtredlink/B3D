// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Conducteur de la police : il tient le volant et les pédales d'une vraie `Voiture`, ou le guidon d'une vraie `Moto`, avec les limites de sa fiche, et rien d'autre.
 * Il suit la trace du joueur, freine avant les virages, double les usagers quand la place existe, encaisse les chocs et repart s'il roule encore.
 * Repère : `s` le long de la trace, `lat` en mètres à sa droite.
 */
import { voieLente } from "./carte/largeurs.ts";
import { type Obstacle, chocs, type InfoImpact } from "./chocs.ts";
import { appliquerImpactDegats, creerDegats } from "./degats.ts";
import { limitesMoto, limitesVoiture, poussee, type Limites } from "./limitesVehicule.ts";
import { type Aides, NIVEAUX } from "./physique/aides.ts";
import { partChoc } from "./physique/collisions.ts";
import { borne, G } from "./physique/maths.ts";
import type { LecteurVoie } from "./physique/regulateur.ts";
import { Moto } from "./physique/moto.ts";
import { COMMANDES_NEUTRES, type Commandes, PAS, type Sol } from "./physique/vehicule.ts";
import { Voiture } from "./physique/voiture.ts";
import type { Usager } from "./trafic.ts";
import { emprise, estMoto, type FichePolice } from "./voituresPolice.ts";

export interface PointTrace { x: number; y: number; z: number; s: number }
export interface Cible { x: number; y: number; z: number; vitesse: number; gabarit?: { demiLargeur: number; demiLongueur: number } }
/** Le monde vu par le conducteur. */
export interface MondePolice {
  sol(x: number, z: number, y: number): Sol;
  voie: LecteurVoie | null;
  usagers: readonly Usager[];
  obstacles(x: number, z: number): Obstacle[];
  liberer?(o: Usager): void;
  /** Choc de la voiture de police contre un usager ou le décor ; `vn` : part encaissée par elle. */
  choc?(info: InfoImpact, vn: number): void;
  faucher?(o: Obstacle, vx: number, vz: number, vitesse: number): void;
  /** La route devant le joueur, décalée dans sa file ; vide si elle s'arrête ou bifurque. */
  suite?(loin: number): { x: number; y: number; z: number }[];
}
const PAS_TRACE = 2;
/** Passage de la route que le joueur a prise, prolongé au besoin par la route devant lui. */
export class Trace {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  points: PointTrace[] = []; suite: PointTrace[] = []; S = 0;
  vider() { this.points.length = this.suite.length = 0; }
  /** Une marche arrière efface le chemin au lieu d'y ajouter un aller-retour. */
  suivre(x: number, y: number, z: number, garde = -Infinity) {
    const P = this.points; let n = P.at(-1); if (!n) { P.push({ x, y, z, s: this.S }); return; }
    let d = Math.hypot(x - n.x, z - n.z); if (d < PAS_TRACE) return;
    while (P.length > 2) { const a = P[P.length - 2]; n = P[P.length - 1]; if ((x - n.x) * (n.x - a.x) + (z - n.z) * (n.z - a.z) > -0.2 * Math.hypot(x - n.x, z - n.z) * (n.s - a.s)) break; P.pop(); }
    n = P[P.length - 1]; d = Math.hypot(x - n.x, z - n.z); this.S = n.s; if (d < 0.5) return;
    this.S += d; P.push({ x, y, z, s: this.S });
    let k = 0; while (k < P.length - 2 && P[k + 1].s < garde) k++; if (k > 40) P.splice(0, k);
  }
  prolonger(l: readonly { x: number; y: number; z: number }[]) {
    this.suite.length = 0; let a = this.points.at(-1); if (!a) return;
    for (const q of l) { const d = Math.hypot(q.x - a.x, q.z - a.z); if (d < 1) continue; const p: PointTrace = { x: q.x, y: q.y, z: q.z, s: a.s + d }; this.suite.push(p); a = p; }
  }
  get fin() { return this.suite.at(-1)?.s ?? this.S; }
  private point(s: number): [number, number, number] {
    const n = this.points.at(-1)!, L = s > n.s && this.suite.length ? this.suite : this.points; let a = 0, b = L.length - 1; while (a < b) { const m = (a + b) >> 1; if (L[m].s < s) a = m + 1; else b = m; }
    const q = L[a], p = a ? L[a - 1] : L === this.suite ? n : q, u = q.s > p.s ? borne((s - p.s) / (q.s - p.s), 0, 1) : 0; return [p.x + (q.x - p.x) * u, p.y + (q.y - p.y) * u, p.z + (q.z - p.z) * u];
  }
  /** Point lissé et direction : le joueur zigzague, le poursuivant non. */
  en(s: number): { x: number; y: number; z: number; tx: number; tz: number } {
    const a = this.point(s - 3), m = this.point(s), b = this.point(s + 3), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    return { x: (a[0] + 2 * m[0] + b[0]) / 4, y: m[1], z: (a[2] + 2 * m[2] + b[2]) / 4, tx: (b[0] - a[0]) / l, tz: (b[2] - a[2]) / l };
  }
}

/** Part de l'adhérence et du freinage que s'autorise un conducteur entraîné sur route ouverte : tout ce que la voiture sait faire, moins de quoi rattraper une erreur. */
const MARGE = { virage: 0.86, frein: 0.78, /** À moto, il faut en plus le temps de basculer d'un angle à l'autre. */ moto: 0.74 } as const;
/** Mètres gardés derrière le joueur, plus une part de sa vitesse. */
const DERRIERE = 6, SUITE = 0.24, /** Une moto laisse un tiers de seconde de plus : percuter celui qui pile la jetterait à terre. */ A_MOTO = 0.3, V_MAX = 70, RYTHME = 0.05, SUBDIVISION = 0.002, CONTACT = 0.008;
/** À moto : une seule trace. Écart d'arrêt qu'un motard fait à pied plutôt que de reculer sa machine, m. */
const A_PIED = 55;
/** Au-delà, là où ni le joueur ni la circulation ne la voient, la voiture avance le long de la trace à l'allure que sa fiche permet, sans calcul de suspension. */
const LOIN = 720, PRES = 640;
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export type Manoeuvre = "suit" | "elance" | "double" | "coupe";

export class Poursuivant {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly voiture: Voiture | Moto; readonly degats = creerDegats(); readonly limites: Limites; readonly fiche: FichePolice;
  s = 0; manoeuvre: Manoeuvre = "suit"; freine = false; tour = 0;
  /** Ne sait plus se dégager : coincée pour de bon. */ coincee = false;
  /** Autorisé à passer devant le joueur pour l'arrêter. */ intercepter = false;
  /** À l'arrêt complet, frein à main. */ garee = false;
  private lat = 0; private reel = 0; private vise = 0; private tic = 0; private repos = 0; private bute = 0; private recule = 0; private essais = 0; private progres = 0; private sens = 1; private abstrait = false; private revient = false; private leve = 0; private cote = -1; private cmd: Commandes = { ...COMMANDES_NEUTRES };

  /** Demi-largeur et demi-longueur, m. */ private readonly dl: number; private readonly dL: number;
  /** Distance d'où les agents rejoignent à pied un joueur arrêté, m. */ get portee() { return this.voiture.genre === "moto" ? A_PIED + 5 : 24; }

  constructor(fiche: FichePolice, x: number, z: number, y: number, cap: number, monde: MondePolice) {
    const v = (this.voiture = estMoto(fiche) ? new Moto(fiche) : new Voiture(fiche)); this.fiche = fiche; this.limites = estMoto(fiche) ? limitesMoto(fiche) : limitesVoiture(fiche); ({ dl: this.dl, dL: this.dL } = emprise(fiche));
    v.aides = { ...NIVEAUX.sport.aides, modeBoite: "sport", origine: v.genre === "voiture" } as Aides; v.degats = this.degats; v.consoFacteur = 0; // moto de service : freinage et motricité assistés
    v.placer(x, z, cap, (a, b) => monde.sol(a, b, y + 1)); this.progres = 0;
  }
  /** Moteur cassé, roue perdue, retournée : elle ne roule plus. */
  get horsService() { const d = this.degats; return d.moteurCasse || this.voiture.chute || d.roues.some((r) => r >= 0.98) || d.total > 0.9; }
  /** Temps et distance pour atteindre `v` départ arrêté, sur le plat. */
  elan(v: number): { t: number; d: number } { let u = 0, t = 0, d = 0; while (u < v && t < 60) { const a = poussee(this.limites, u) * 0.92; if (a < 0.25) break; u += a * 0.1; d += u * 0.1; t += 0.1; } return { t, d }; }
  get vmax() { let v = 20; while (v < V_MAX && poussee(this.limites, v) > 0.15) v++; return v; }

  /** Se cale sur la trace : au plus près, ou plus loin si le joueur est repassé par ici. */
  situer(T: Trace) {
    const v = this.voiture, P = T.points; let k = this.s, m = Infinity;
    for (const L of [P, T.suite]) for (const p of L) {
      if (Math.abs(p.y - v.y) > 4) continue; const d = Math.hypot(p.x - v.x, p.z - v.z); if (Math.abs(p.s - this.s) < 14 + v.vitesse * 0.3) { if (d < m) { m = d; k = p.s; } }
      // Le joueur a fait demi-tour et repasse ici : inutile d'aller chercher le bout de la boucle.
      else if (L === P && p.s > this.s && d < 3.2) { m = -1; k = p.s; }
    }
    const q = T.en(k), ds = (v.x - q.x) * q.tx + (v.z - q.z) * q.tz; this.s = borne(k + borne(ds, -3, 3), P[0].s, T.fin); const b = T.en(this.s); this.reel = (v.x - b.x) * -b.tz + (v.z - b.z) * b.tx;
  }
  partir(T: Trace, manoeuvre: Manoeuvre = "suit") {
    const v = this.voiture; let m = Infinity; for (const p of [...T.points, ...T.suite]) { const d = Math.hypot(p.x - v.x, p.z - v.z); if (d < m) { m = d; this.s = p.s; } }
    this.manoeuvre = manoeuvre; this.situer(T); this.lat = this.reel; this.progres = this.s;
  }

  private decider(T: Trace, j: Cible, w: MondePolice) {
    this.situer(T); const v = this.voiture, u = Math.max(0, v.u), l = this.limites, moto = v.genre === "moto", mu = borne(v.genre === "moto" ? Math.min(v.solAv.mu, v.solAr.mu) : Math.min(...v.roues.map((r) => (r.charge > 0 ? r.sol.mu : 1))), 0.3, 1), b = l.frein * MARGE.frein * mu, aLat = l.lat * G * (moto ? MARGE.moto : MARGE.virage) * mu, { dl, dL } = this;
    if (this.s > this.progres + 12) { this.progres = this.s; this.essais = 0; }
    const vj = j.vitesse, gj = j.gabarit ?? { demiLargeur: 0.9, demiLongueur: 2.2 }, devant = this.s - T.S;
    // --- Passer devant le joueur et l'arrêter
    this.repos -= RYTHME;
    if (this.manoeuvre === "suit" && this.intercepter && this.repos <= 0 && devant > -(16 + 0.6 * vj) && vj > 3 && this.vmax > vj + 3) { T.prolonger(w.suite?.(borne(9 * vj + 60, 90, 420)) ?? []); if (T.fin - T.S > 6 * vj + 55) this.cote = this.placePour(T, gj, w, vj); else { this.repos = 2; T.suite.length = 0; } }
    else if (this.manoeuvre !== "suit") T.prolonger(w.suite?.(Math.max(120, devant + 60 + 3 * u)) ?? []);
    if (this.manoeuvre === "elance" && devant < -7) { this.manoeuvre = "suit"; T.suite.length = 0; }
    if (this.manoeuvre === "double" && devant > gj.demiLongueur + dL + 2.2) this.manoeuvre = "coupe";
    if ((this.manoeuvre === "double" || this.manoeuvre === "coupe") && ((this.manoeuvre === "coupe" && devant < -1) || devant < -30 - vj || T.fin - this.s < 12 + u * 0.8)) this.renoncer(T);
    // --- Allure permise par les virages, freinages compris
    let vise: number = Math.min(V_MAX, this.vmax); const H = Math.min(T.fin - this.s - 8, (u * u) / (2 * b) + 30); // au bout de la trace, plus de direction à lire
    for (let d = 3; d < H; d += 5) { const p = T.en(this.s + d - 5), q = T.en(this.s + d + 5), k = Math.abs(angle(Math.atan2(q.tx, -q.tz) - Math.atan2(p.tx, -p.tz))) / 10; if (k > 1e-4) vise = Math.min(vise, Math.sqrt(aLat / k + 2 * b * Math.max(0, d - 4))); }
    let voulu = 0;
    if (this.manoeuvre === "suit") { const reste = -devant, garde = DERRIERE + SUITE * vj + (moto ? A_MOTO * vj : 0); vise = Math.min(vise, reste < garde ? Math.max(0, vj - (garde - reste) * 0.9) : Math.sqrt(vj * vj + 1.6 * b * (reste - garde))); }
    // Le joueur tient la file de droite : elle prend de la vitesse sur la bande d'arrêt.
    else if (this.manoeuvre === "elance") { vise = Math.min(vise, Math.max(8, vj - 6)); const q = w.voie?.(j.x, j.z, j.y), p = T.en(T.S), r = q?.trace?.r; if (q && r) { const c = q.tx * p.tx + q.tz * p.tz > 0 ? 1 : -1; const file = r.terrePlein ? voieLente(r) : r.largeur * 0.3; voulu = (Math.abs(file - q.d * c) < 2 ? r.largeur / 2 - dl - 0.35 : file) - q.d * c; } }
    else if (this.manoeuvre === "double") { vise = Math.min(vise, vj + 13); voulu = this.cote * (gj.demiLargeur + dl + 0.9); }
    // Rabattue devant lui, elle ralentit franchement mais sans piler : à lui de s'arrêter derrière.
    else vise = Math.min(vise, Math.abs(this.reel) > 0.9 ? vj + 1 : moto && vj < 4 ? 0 : Math.max(0, u - 4 * 0.6)); // une moto ne recule pas : lui arrêté, elle freine pour de bon
    const loinRecul: readonly [number, number] = moto ? [A_PIED - 10, A_PIED] : [11, 20], c = this.couloir(T, voulu, vise, b, dl, dL, w, this.manoeuvre === "double" ? null : j, gj); vise = c.v;
    // Il s'est arrêté bien avant elle : elle recule jusqu'à lui si personne n'est entre les deux.
    this.revient = this.manoeuvre === "coupe" && vj < 0.6 && v.u < (this.revient ? 1.2 : 0.15) && devant > loinRecul[this.revient ? 0 : 1] && this.voisins(T, w, 90, devant).every((o) => o.ds > 0 || o.ds < -devant || Math.abs(o.lat - this.reel) > dl + o.dl + 0.6); if (this.revient) vise = -Math.min(5.5, 0.8 + Math.sqrt(3 * Math.max(0, devant - loinRecul[0])));
    const pas = Math.min(3.4, 0.4 + 0.28 * u) * RYTHME; this.lat += borne(c.lat - this.lat, -pas, pas); this.vise = vise;
  }
  private renoncer(T: Trace) { this.manoeuvre = "suit"; this.repos = 4; T.suite.length = 0; }
  /** Côté par où passer devant : la gauche d'abord, à condition que rien n'arrive en face ni ne gêne. */
  private placePour(T: Trace, g: { demiLargeur: number }, w: MondePolice, vj: number): number {
    const { dl } = this, e = g.demiLargeur + dl + 0.9, [lo, hi] = this.bornes(T, T.S, dl, w);
    for (const c of [-1, 1]) {
      if (c * e < lo || c * e > hi) continue;
      if (this.voisins(T, w, 9 * vj + 60).every((o) => Math.abs(o.lat - c * e) > dl + o.dl + 0.5 || o.ds < -8 || (o.vo > vj + 5 && o.ds > 12))) { this.manoeuvre = "double"; return c; }
    }
    this.repos = 1.5; T.suite.length = 0; return this.cote;
  }
  /** Place disponible de part et d'autre de la trace à l'abscisse `s`, d'après la chaussée. */
  private bornes(T: Trace, s: number, dl: number, w: MondePolice): [number, number] {
    const p = T.en(s), q = w.voie?.(p.x, p.z, p.y), r = q?.trace?.r; if (!q || !r) return [-0.8, 0.8];
    const c = q.tx * p.tx + q.tz * p.tz > 0 ? 1 : -1, d = q.d * c, h = r.largeur / 2 - dl - 0.3, bas = r.terrePlein && d > 0 ? r.terrePlein.demi + dl + 0.3 : -h; return [Math.min(0, bas - d), Math.max(0, h - d)];
  }
  /** Usagers proches rapportés à la trace : devant, en travers, vitesse le long. */
  private voisins(T: Trace, w: MondePolice, loin: number, derriere = 14) {
    const v = this.voiture, l: { u: Usager; ds: number; lat: number; vo: number; /** Emprise en travers et en long, tourné comme il l'est. */ dl: number; dL: number }[] = [], pres = w.usagers.filter((o) => Math.abs(o.x - v.x) < loin && Math.abs(o.z - v.z) < loin && Math.abs((o.y ?? v.y) - v.y) < 4 + 0.1 * loin); if (!pres.length) return l;
    const P: { d: number; p: ReturnType<Trace["en"]> }[] = []; for (let d = -derriere; d <= Math.min(loin, T.fin - this.s + 12); d += 5) P.push({ d, p: T.en(this.s + d) });
    for (const o of pres) {
      let k = -1, m = Infinity; for (let i = 0; i < P.length; i++) { const e = Math.abs(P[i].p.x - o.x) + Math.abs(P[i].p.z - o.z); if (e < m) { m = e; k = i; } } if (k < 0 || m > 22) continue;
      const { d, p } = P[k], dx = o.x - p.x, dz = o.z - p.z, vx = o.libre ? o.vx : Math.sin(o.cap) * o.vit, vz = o.libre ? o.vz : -Math.cos(o.cap) * o.vit; const ds = d + dx * p.tx + dz * p.tz, lat = dx * -p.tz + dz * p.tx, vo = vx * p.tx + vz * p.tz, vl = vx * -p.tz + vz * p.tx; // il traverse ou se décale : c'est là où il sera qui compte
      const C = Math.abs(Math.sin(o.cap) * p.tx - Math.cos(o.cap) * p.tz), S = Math.sqrt(Math.max(0, 1 - C * C)); l.push({ u: o, dl: o.dl * C + o.dL * S, dL: o.dL * C + o.dl * S, ds, lat: lat + vl * borne((ds - 4) / Math.max(4, v.u - vo), 0, 1.3), vo });
    } return l;
  }
  /** Choisit la bande libre la plus proche de celle voulue, et l'allure qu'elle permet. */
  private couloir(T: Trace, voulu: number, vise: number, b: number, dl: number, dL: number, w: MondePolice, j: Cible | null, gj: { demiLargeur: number; demiLongueur: number }): { lat: number; v: number } {
    const u = Math.max(0, this.voiture.u), [l0, h0] = this.bornes(T, this.s, dl, w), [l1, h1] = this.bornes(T, Math.min(T.fin, this.s + 12 + u), dl, w), lo = Math.max(l0, l1), hi = Math.min(h0, h1), V = this.voisins(T, w, borne(u * 11, 90, 440));
    // Temps passé hors de la file voulue pour doubler ceux qui y roulent : rien ne doit arriver en face d'ici là.
    let depasser = 3.5; for (const o of V) { const jeu = o.ds + dL + o.dL; if (jeu > 0 && o.ds < 30 + 2.5 * u && o.vo > -1 && o.vo < vise - 0.5 && Math.abs(o.lat - voulu) < dl + o.dl + 0.5) depasser = Math.max(depasser, (jeu + 8) / Math.max(3, Math.min(vise, u + 8) - o.vo) + 1.5); }
    depasser = Math.min(depasser, 9);
    let mieux = borne(voulu, lo, hi), note = Infinity; const n = Math.max(1, Math.round((hi - lo) / 0.5));
    for (let i = -2; i <= n; i++) {
      // La chaussée se resserre alors qu'un autre roule à côté : rester là un instant de plus vaut mieux que le serrer.
      const c = i === -2 ? this.reel : i < 0 ? borne(voulu, lo, hi) : lo + ((hi - lo) * i) / n; let k = 5 * Math.max(0, lo - c, c - hi) + 0.5 * Math.abs(c - voulu) + 0.45 * Math.abs(c - this.lat);
      for (const o of V) {
        // Changer de bande en traversant celle d'un autre : seulement s'il est assez loin, devant ou derrière.
        if ((o.lat - this.reel) * (o.lat - c) < 0) { const L = dL + o.dL + 2, tl = Math.abs(c - this.reel) / 2.6; if (o.ds > -L && o.ds < L + Math.max(0, u - o.vo) * tl) k += 95; }
        const e = Math.abs(o.lat - c) - dl - o.dl; if (e > 0.75) continue; const jeu = Math.abs(o.ds) - dL - o.dL, poids = e > 0.3 ? 0.4 : 1;
        if (jeu < 1.5) k += 90 * poids; else if (o.ds < 0) k += o.vo > u + 2 && jeu < (o.vo - u) * 2 ? 30 : 0;
        else if (o.vo < -1) { const t = jeu / (vise - o.vo + 1); if (t < depasser) k += (t < 2.5 ? 110 : 75) * poids; else if (t < depasser + 2) k += 6 * poids; } else if (o.vo < vise - 0.5) { const t = jeu / Math.max(1, vise - o.vo); if (t < 6) k += (t < 2 ? 45 : 14 * (1 - t / 7)) * poids; }
      }
      if (k < note) { note = k; mieux = c; }
    }
    // Derrière ce qui gêne encore : freiner assez pour ne pas le toucher avant de s'être décalé.
    let v = vise; const suivre = (o: { ds: number; lat: number; vo: number }, l: number, L: number) => {
      let jeu = o.ds - dL - L; if (o.ds < 0 || o.vo > vise) return; if (o.vo < -1) jeu *= u / (u - o.vo + 0.1); const dans = (x: number) => Math.abs(o.lat - x) < dl + l + 0.35, va = dans(mieux), est = dans(this.reel); if (!va && !est) return;
      if (!va && jeu / Math.max(0.5, u - o.vo) > Math.abs(mieux - this.reel) / Math.min(3, 0.4 + 0.25 * u) + 0.35) return; v = Math.min(v, Math.sqrt(Math.max(0, o.vo) ** 2 + 1.5 * b * Math.max(0, jeu - 2.5)));
    };
    for (const o of V) {
      suivre(o, o.dl, o.dL);
      // Au ras de plus lents que soi : l'un d'eux peut déboîter, on lève le pied.
      const e = Math.abs(o.lat - mieux) - dl - o.dl, jeu = o.ds - dL - o.dL; if (jeu > -2 && e < 1.6 && o.vo >= -1 && o.vo < vise) v = Math.min(v, Math.sqrt((o.vo + 13 + 9 * Math.max(0, e)) ** 2 + 1.4 * b * Math.max(0, jeu)));
    }
    if (j && this.manoeuvre === "suit" && T.S > this.s) suivre({ ds: T.S - this.s, lat: 0, vo: j.vitesse }, gj.demiLargeur, gj.demiLongueur);
    return { lat: mieux, v };
  }

  private tenir(T: Trace, dt: number): Commandes {
    if (this.voiture.genre === "moto") return this.guider(this.voiture, T, dt);
    const v = this.voiture, f = v.fiche, u = v.u, L = borne(3.5 + 0.42 * Math.abs(u), 5, 26), but = T.en(Math.min(T.fin, this.s + L)), x = but.x - but.tz * this.lat, z = but.z + but.tx * this.lat, dx = x - v.x, dz = z - v.z, d = Math.max(3, Math.hypot(dx, dz)), a = angle(Math.atan2(dx, -dz) - v.cap);
    const proche = T.fin - this.s < 4, courbure = proche ? 0 : (2 * Math.sin(borne(a, -1.5, 1.5))) / d, direction = borne(Math.atan(courbure * (f.empattement + v.sousVirage * u * u)) / Math.max(0.02, v.butee), -1, 1), c: Commandes = { ...COMMANDES_NEUTRES, direction };
    if (this.recule > 0) { this.recule -= dt; c.direction = -this.sens; if (u > 0.5) c.freinAvant = c.freinArriere = 0.8; else c.freinAvant = v.rapport >= 0 && this.recule > 2.2 ? 0 : u < -3 ? 0.1 : 0.7; if (this.recule <= 0) this.bute = 0; return c; }
    if (this.revient) {
      const q = T.en(this.s - 8), s = Math.sin(v.cap), k = Math.cos(v.cap), ex = q.x - q.tz * this.lat - v.x, ez = q.z + q.tx * this.lat - v.z; this.garee = false; this.bute = 0;
      c.direction = borne(Math.atan((2 * (ex * k + ez * s) * f.empattement) / Math.max(9, ex * ex + ez * ez)) / Math.max(0.02, v.butee), -1, 1); // Pédale lâchée un instant à l'arrêt, puis enfoncée : la marche arrière s'enclenche.
      this.leve += dt; c.freinAvant = this.leve < 0.25 ? 0 : u < this.vise ? 0.1 : 0.6; this.freine = false; return c;
    }
    this.leve = 0;
    if (this.vise > 1.5 && !proche) {
      this.bute = Math.abs(u) < 0.5 || (Math.abs(a) > 1.8 && Math.abs(u) < 4) ? this.bute + dt : 0;
      // Nez contre un obstacle, ou dos à la route : marche arrière en braquant de l'autre côté.
      if (this.bute > 1.4) { this.bute = 0; this.recule = 2.6; this.sens = Math.sign(a) || 1; if (++this.essais > 7) this.coincee = true; }
    } else this.bute = 0;
    const e = this.vise - u; this.garee = this.vise < 0.3 && Math.abs(u) < 0.7;
    if (this.garee) c.freinMain = 1; else if (v.rapport < 0) c.gaz = 0.5;
    else if (e > -0.3) c.gaz = borne(0.12 + e * 0.6, 0, Math.abs(a) > 0.5 ? 0.45 : 1);
    else if (e < -0.6) c.freinAvant = c.freinArriere = borne((Math.min(this.limites.frein * 0.95, -e * 2.2 + 0.4) * this.limites.masse * f.rayonRoue) / (2 * (f.freinAvant + f.freinArriere)), 0, 1);
    this.freine = c.freinAvant > 0.04; return c;
  }
  /** Même intention qu'au volant, avec les gestes d'un motard : l'angle fait tourner, le frein se relâche sur l'angle, les gaz se coupent quand la roue avant se lève. */
  private guider(v: Moto, T: Trace, dt: number): Commandes {
    const u = v.u, f = v.fiche, w = Math.max(3, u), c: Commandes = { ...COMMANDES_NEUTRES };
    if (this.recule > 0) { this.recule -= dt; c.direction = -this.sens; c.freinAvant = u > 0.5 || this.recule > 5 ? 0 : 0.8; if (this.recule <= 0) this.bute = 0; return c; } // les pieds au sol
    if (this.revient) { this.garee = this.freine = false; this.bute = 0; this.leve += dt; c.freinAvant = this.leve < 0.25 ? 0 : 0.6; return c; }
    this.leve = 0;
    const q = T.en(this.s), proche = T.fin - this.s < 4, lat = (v.x - q.x) * -q.tz + (v.z - q.z) * q.tx - this.lat, route = angle(v.cap + Math.atan2(v.v, w) - Math.atan2(q.tx, -q.tz)), L = 3.5 + 1.05 * w;
    // Courbure un peu en avance, le temps de basculer ; puis ce qu'il faut pour revenir sur sa ligne.
    const e = 5 + 0.15 * w, d = Math.min(this.s + 0.55 * w, T.fin - 4 - e), A = T.en(d - e), B = T.en(d + e), k = proche || d < this.s - e ? 0 : angle(Math.atan2(B.tx, -B.tz) - Math.atan2(A.tx, -A.tz)) / (2 * e), deja = proche ? 0 : ((G * Math.tan(borne(v.roulis, -0.95, 0.95))) / w - k * w) * 0.45;
    // L'angle déjà pris va encore le faire tourner : en tenir compte évite de zigzaguer.
    const courbe = proche ? 0 : k - (2 * Math.sin(borne(route + borne(deja, -0.5, 0.5), -1.5, 1.5))) / L - borne(lat, -3, 3) / (L * L);
    const mu = Math.min(f.pneuAvant.mu, f.pneuArriere.mu) * borne(Math.min(v.solAv.mu, v.solAr.mu), 0.3, 1.1), max = Math.max(0.05, Math.min(f.angleMax - 0.055, Math.atan(mu * 0.9), Math.atan((w * w) / (G * 2.7)))), x = borne(Math.atan((w * w * courbe) / G) / max, -0.94, 0.94);
    c.direction = Math.sign(x) * (1.25 - Math.sqrt(Math.max(0, 1.5625 - Math.abs(x)))) * 2;
    if (this.vise > 1.5 && !proche) {
      this.bute = Math.abs(u) < 0.5 ? this.bute + dt : 0;
      if (this.bute > 1.4) { this.bute = 0; this.recule = 5.4; this.sens = Math.sign(route) || 1; if (++this.essais > 7) this.coincee = true; }
    } else this.bute = 0;
    // Il élargit sans pouvoir pencher davantage : il coupe et ralentit au lieu de sortir. Sur l'herbe, les gaz se dosent.
    const large = Math.abs(x) > 0.9 && lat * x < -0.6 && u > 6, ecart = large ? -1.2 : this.vise - u, prise = mu < 0.9 ? 0.45 : 1; this.garee = this.vise < 0.3 && Math.abs(u) < 0.7;
    if (this.garee) { c.freinAvant = 0.25; c.freinArriere = 0.8; }
    else if (ecart > -0.3) c.gaz = borne(borne(0.12 + ecart * 0.6, 0, 1) * Math.min(1, 1 - Math.max(0, v.tangage - v.penteLong - 0.02) * 9 - Math.max(0, v.tangageV) * 0.8), 0, Math.min(prise, Math.abs(v.roulis) > 0.45 ? 0.5 : 1));
    else if (ecart < -0.6) {
      const force = Math.min(this.limites.frein * 0.95, -ecart * 2.2 + 0.4) * v.masse * Math.sqrt(Math.max(0.1, 1 - (v.roulis / f.angleMax) ** 2)), [av, ar] = v.freinTenable;
      c.freinAvant = borne((force * 0.75 * f.rayonAvant) / f.freinAvant, 0, av); c.freinArriere = borne((force * 0.25 * f.rayonArriere) / f.freinArriere, 0, ar);
    }
    this.freine = c.freinAvant > 0.04; return c;
  }
  /** Loin des yeux : même allure, sans roues ni ressorts. */
  private filer(T: Trace, dt: number, w: MondePolice) {
    const v = this.voiture, u = v.u, e = this.vise - u; v.u = Math.max(0, u + borne(e * 2, -this.limites.frein * MARGE.frein, Math.max(0, poussee(this.limites, u))) * dt); this.s = Math.min(T.fin, this.s + v.u * dt); this.tour += v.u * dt;
    const p = T.en(this.s); this.reel = this.lat; v.x = p.x - p.tz * this.lat; v.z = p.z + p.tx * this.lat; v.cap = Math.atan2(p.tx, -p.tz); v.y = w.sol(v.x, v.z, p.y + 0.5).hauteur + this.fiche.cgHauteur;
  }

  /** Fait rouler la voiture pendant `dt`. */
  rouler(dt: number, T: Trace, j: Cible, w: MondePolice) {
    if (!T.points.length) return; const v = this.voiture, sol = (x: number, z: number) => w.sol(x, z, v.y + 0.5); let reste = Math.min(dt, 0.4), contact = 0;
    const loin = Math.hypot(j.x - v.x, j.z - v.z);
    if (this.abstrait ? loin < PRES : loin > LOIN && this.manoeuvre === "suit") { this.abstrait = !this.abstrait; if (!this.abstrait) { const u = v.u; v.placer(v.x, v.z, v.cap, sol, u); } this.recule = this.bute = 0; }
    while (reste > 1e-6) {
      const pas = Math.min(CONTACT, reste); reste -= pas; const hs = this.horsService;
      if (!hs && (this.tic -= pas) <= 0) { this.tic = RYTHME; this.decider(T, j, w); }
      if (this.abstrait) { if (!hs) this.filer(T, pas, w); continue; }
      this.cmd = hs ? { ...COMMANDES_NEUTRES, freinMain: 0.6 } : this.tenir(T, pas); const fin = v.genre === "moto" ? PAS : SUBDIVISION; for (let t = pas; t > 1e-6; t -= fin) v.pas(this.cmd, sol, Math.min(fin, t));
      this.s += v.u * pas; this.tour += v.u * pas;
      if ((contact += pas) >= CONTACT - 1e-6) { contact = 0; this.heurter(w); }
    }
  }
  private heurter(w: MondePolice) {
    const v = this.voiture, pres = w.usagers.filter((o) => Math.abs(o.x - v.x) < 16 && Math.abs(o.z - v.z) < 16);
    chocs(v, { usagers: pres, liberer: (o) => w.liberer?.(o) }, w.obstacles, (i) => { const vn = i.vn * partChoc(v.masse, i.usager?.m); this.encaisser(i.px, i.pz, vn); w.choc?.(i, vn); }, w.faucher);
  }
  /** Dégâts subis en (px, pz) ; ils pèsent sur la conduite comme sur celle du joueur. */
  encaisser(px: number, pz: number, vn: number) { const v = this.voiture, s = Math.sin(v.cap), c = Math.cos(v.cap), dx = px - v.x, dz = pz - v.z; appliquerImpactDegats(this.degats, dx * c + dz * s, -(dx * s - dz * c), vn, v.genre === "moto", { annee: 2020 }); if (v.genre === "moto" && vn > v.aides.chocs) v.tomber("percutée"); }
}
