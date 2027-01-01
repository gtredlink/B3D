// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Conduite autonome supervisée, en option sur quelques électriques. La voiture suit le guidage (repère ou mission), sinon la route, dans la file
 * de droite, et obéit aux mêmes règles que la circulation (`TraficReseau` : tracés des carrefours, feux, priorités, giratoires, insertions).
 * Elle ne fait que tenir les commandes (volant, accélérateur, frein) : la physique reste la même que pour le joueur, qui doit la surveiller.
 */
import { ALLURE_BARRIERE } from "../carte/explo/peages.ts";
import { limiteEn } from "../carte/limites.ts";
import { Guide, type Etape } from "../itineraire.ts";
import type { Invite, Passage, TraficReseau, Usager } from "../trafic.ts";
import { BoiteAuto } from "./boite.ts";
import { borne } from "./maths.ts";
import { adherence, autoriteFrein, Regulateur, type LecteurVoie } from "./regulateur.ts";
import type { Commandes, Vehicule } from "./vehicule.ts";

export const NOM_CONDUITE_AUTO = "Conduite autonome supervisée";
/** Modèles qui la proposent, en option au garage. */
export const MODELES_AUTONOMES: ReadonlySet<string> = new Set(["electrique", "arc_perf", "plaid", "foudre_x", "monolithe", "eclair_sr", "eclair_y", "eclair_r2"]);

export const SUPERVISION = {
  /** Secondes de route sans geste avant le rappel, puis avant l'alerte, puis avant le ralentissement. */
  rappel: 30, reponse: 8, alerte: 6,
  /** Volant : au-delà de `geste` autour de sa position, le conducteur répond ; au-delà de `franc`, il reprend la main ; au toucher, après `prise` secondes. */
  geste: 0.1, franc: 0.55, prise: 0.3,
  /** Frein : au-delà de `franc` tout de suite, au-delà de `leger` s'il est tenu. */
  frein: { leger: 0.12, franc: 0.3, tenue: 0.18 },
} as const;

/** Au plus fort en conduite ordinaire, puis en urgence, m/s². */
const FREIN_DOUX = 2.8, FREIN_URGENCE = 8.5;

/**
 * Allures au choix du conducteur, de la plus posée à la plus pressée : elles règlent la vitesse, le confort et l'envie de doubler,
 * jamais les priorités, les feux ni le freinage d'urgence.
 */
export interface AllureAuto {
  id: string; nom: string; court: string;
  /** Écart à la limitation, km/h, et au plus en part de celle-ci. */
  ecart: number; part?: number;
  /** Accélérations, m/s² : en virage, au freinage prévu. */
  lateral: number; prevu: number;
  /** Temps gardé derrière qui précède, s. */
  temps: number;
  /** Double qui roule `gene` m/s moins vite que voulu, après `patience` secondes ; reste `gauche` secondes sur la file de gauche une fois dégagée. */
  gene: number; patience: number; gauche: number;
  /** Accélération voulue en relançant, m/s² : ressentis d'essais, aucun constructeur ne la publie. */
  elan: number;
}
export const ALLURES: readonly AllureAuto[] = [
  { id: "prudente", nom: "Allure prudente", court: "PRUD", ecart: -8, lateral: 1.6, prevu: 1.2, temps: 1.8, gene: 8, patience: 4, gauche: 0.8, elan: 0.9 },
  { id: "douce", nom: "Allure douce", court: "DOUCE", ecart: -4, lateral: 1.85, prevu: 1.3, temps: 1.5, gene: 5, patience: 2.5, gauche: 1, elan: 1.3 },
  { id: "normale", nom: "Allure normale", court: "NORM", ecart: -2, lateral: 2.1, prevu: 1.4, temps: 1.25, gene: 3, patience: 1.2, gauche: 1.5, elan: 1.9 },
  { id: "vive", nom: "Allure vive", court: "VIVE", ecart: 5, lateral: 2.5, prevu: 1.7, temps: 1.1, gene: 2, patience: 0.8, gauche: 2.5, elan: 2.7 },
  { id: "pressee", nom: "Allure pressée", court: "PRESS", ecart: 15, part: 0.15, lateral: 2.9, prevu: 2, temps: 1, gene: 1.2, patience: 0.5, gauche: 4, elan: 3.6 },
];
const PAS_TRACE = 2.5, AVANCE = 450, PAQUET = 12;

export interface ContexteAuto {
  trafic: TraficReseau;
  usagers: readonly Usager[];
  destination: { x: number; z: number } | null;
  pluie: boolean;
  /** Place en travers de la route, pour suivre qui précède. */
  voie: LecteurVoie | null;
}
export type EtatAuto = "coupee" | "active" | "rappel" | "alerte" | "arret" | "arrive";
export interface AvisAuto { texte: string; duree: number; niveau: "blanc" | "vert" | "orange" | "rouge" }

/** Point de la trajectoire : `s` distance cumulée, `v` allure à ne pas dépasser ici (m/s). */
interface Point { x: number; z: number; s: number; v: number; route: number; carrefour: boolean }
/** Carrefour sur le chemin : `s` à la ligne, `sFin` à la sortie. */
interface Croisement {
  s: number; sFin: number; noeud: number; route: number; sens: 1 | -1; suite: { route: number; sens: 1 | -1 }; passage: Passage;
  /** Divergence ou insertion d'autoroute : ni ligne ni priorité. */
  pleineVoie: boolean; insertion: boolean; tourne: -1 | 0 | 1; giratoire: boolean; engage: boolean; accorde: boolean; attente: number;
}

const tourner = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class ConduiteAuto {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  etat: EtatAuto = "coupee";
  /** Messages à montrer ; à vider après lecture. */
  avis: AvisAuto[] = [];
  /** Trajectoire suivie, pour l'afficher. */
  get trace(): readonly { x: number; z: number }[] { return this.points; }
  /** Ce que le pilote vise en ce moment (m/s) et la place visée en travers de la route. */
  vise = 0;
  /** Allure choisie : rang dans `ALLURES`, normale à la livraison. */
  allure = 2;
  private get mode(): AllureAuto { return ALLURES[this.allure] ?? ALLURES[2]; }
  /** Allure voisine, ou la suivante en boucle avec `pas` nul. La trajectoire est refaite au pas suivant : ses vitesses en dépendent. */
  changerAllure(pas = 0): string {
    const n = ALLURES.length; this.allure = pas ? borne(this.allure + pas, 0, n - 1) : (this.allure + 1) % n; this.refaire = true; return this.mode.nom;
  }
  private refaire = false;
  private points: Point[] = [];
  private croisements: Croisement[] = [];
  private ici = 0;
  private fin: { s: number; texte: string } | null = null;
  private route = 0; private sens: 1 | -1 = 1;
  private etapes: Etape[] | null = null;
  private but: { x: number; z: number } | null = null;
  private decale = 0;
  private trafic: TraficReseau | null = null;
  /** Guidage sur les seules routes ouvertes : ni piste, ni gravier, ni circuit. */
  private guide: Guide | null = null; private guideDe: TraficReseau | null = null;
  private regul = new Regulateur({ regulateur: "adaptatif", annee: 0, min: 0, max: 250, coupure: 0, arret: true });
  private gestes = 0; private base = 0; private appui = 0; private frein = 0; private pedale = 0; private accel = 0; private integre = 0; private arrete = 0;
  /** Filet de gaz au démarrage, qui monte doucement. */
  private decolle = 0;
  private xAvant = 0; private zAvant = 0; private uAvant = 0;

  get active() { return this.etat !== "coupee"; }
  /** Place libre jusqu'au premier véhicule sur la trajectoire (m). */
  private precede = Infinity;
  /** Qui l'on suit : le plus proche sur la trajectoire, et son allure (m/s). */
  private meneur: Usager | null = null; private vMeneur = 0;
  /** Écart visé avec la file de droite : 0 pour y rester ou y revenir, négatif à gauche pour dépasser ou contourner. */
  private ecartVise = 0; private derriere = 0; private contourne: Usager | null = null; private double: Usager | null = null; private aGauche = 0;
  /** -1 à gauche, 1 à droite, 0 éteint. */
  clignotant: -1 | 0 | 1 = 0;
  private abandon = false;
  /** Arrêt faute de réponse du conducteur : feux de détresse jusqu'à ce qu'il reprenne la main. */
  get detresse() { return this.abandon && this.active; }

  private dire(texte: string, niveau: AvisAuto["niveau"] = "blanc", duree = 2.5) { this.avis.push({ texte, niveau, duree }); }

  /** La route ouverte où roule le véhicule, dans son sens ; sinon la raison du refus. */
  private accrocher(v: Vehicule, t: TraficReseau): { route: number; sens: 1 | -1; s: number; d: number } | string {
    let mieux: { route: number; sens: 1 | -1; s: number; d: number } | null = null, d2 = Infinity, contresens = false;
    const sc = Math.sin(v.cap), cc = Math.cos(v.cap);
    for (let route = 0; route < t.nbRoutes; route++) {
      const r = t.troncon(route), P = r.points;
      for (let k = 0; k < P.length; k++) {
        const p = P[k], e = (p.x - v.x) ** 2 + (p.z - v.z) ** 2;
        if (e > 900 || Math.abs(p.y - v.y) > 4) continue;
        const l = Math.hypot(p.tx, p.tz) || 1, long = ((v.x - p.x) * p.tx + (v.z - p.z) * p.tz) / l, travers = ((v.z - p.z) * p.tx - (v.x - p.x) * p.tz) / l;
        if (Math.abs(long) > 8 || Math.abs(travers) > r.largeur / 2 + 1) continue;
        const aligne = (sc * p.tx - cc * p.tz) / l, sens = aligne >= 0 ? 1 : -1;
        if (Math.abs(aligne) < 0.8) continue;
        // Chaussées à sens unique et terre-pleins : un seul sens est bon.
        if ((r.sensUnique && sens < 0) || (r.terrePlein && travers * sens < -0.5)) { contresens = true; continue; }
        // À égalité, la route dont on suit le mieux l'axe l'emporte.
        const note = travers * travers + long * long * 0.05 + (1 - Math.abs(aligne)) * 60;
        if (note < d2) { const a = p.s - P[0].s + long, L = P[P.length - 1].s - P[0].s; d2 = note; mieux = { route, sens, s: borne(sens > 0 ? a : L - a, 0, L), d: travers * sens }; }
      }
    }
    return mieux ?? (contresens ? "à contresens" : "hors d'une route ouverte");
  }

  /** Met la conduite en marche. Rend la raison du refus, ou une chaîne vide. */
  engager(v: Vehicule, ctx: ContexteAuto, volant = 0): string {
    this.abandon = false;
    if (v.ennuis?.camera) return "caméra en panne";
    if (v.chute || v.panneSeche) return "véhicule immobilisé";
    if (v.rapport < 0) return "en marche arrière";
    this.trafic = ctx.trafic; this.but = ctx.destination ? { x: ctx.destination.x, z: ctx.destination.z } : null;
    const r = this.planifier(v, ctx); if (r) return r;
    this.etat = "active"; this.gestes = 0; this.base = volant; this.appui = 0; this.frein = 0; this.pedale = 0; this.accel = 0; this.integre = 0; this.arrete = 0; this.avis = []; this.rentrer(); this.clignotant = 0;
    this.xAvant = v.x; this.zAvant = v.z; this.uAvant = v.u; this.regul.arreter(); this.regul.ecart = 2;
    return "";
  }

  couper(raison = "") {
    if (!this.active) return;
    this.etat = "coupee"; this.points = []; this.croisements = []; this.fin = null; this.clignotant = 0; this.rentrer(); this.regul.arreter(); this.trafic?.reserver(null);
    if (raison) this.dire(`Conduite autonome coupée : ${raison}. Reprenez la main`, "orange", 3.5);
  }

  private rentrer() { this.ecartVise = 0; this.derriere = 0; this.contourne = null; this.double = null; this.aGauche = 0; }

  /**
   * Dépassement sur une route à plusieurs files, et contournement d'un véhicule immobilisé ailleurs. Tourne après `obstacles`, qui dit qui l'on suit.
   * On n'engage rien près d'un carrefour ou d'une sortie, ni sans place à gauche : à la moindre gêne, on reste derrière.
   */
  private doubler(v: Vehicule, usagers: readonly Usager[], sIci: number, dt: number) {
    const P = this.points[this.ici], t = this.trafic!, r = t.troncon(P.route), demi = v.gabarit.demiLongueur, files = !!r.terrePlein || (r.voies >= 4 && !r.sensUnique);
    // Prochain endroit où il faut être à droite : ligne, sortie ou arrivée. Les raccords d'autoroute sans bifurcation n'en sont pas.
    const suivant = this.croisements.find((c) => c.sFin > sIci && (!c.pleineVoie || !!t.troncon(c.suite.route).bretelle || !t.troncon(c.suite.route).terrePlein));
    const reste = Math.min(suivant ? suivant.s - sIci : Infinity, this.fin ? this.fin.s - sIci : Infinity), u = v.u;
    /** Place d'un usager par rapport à nous : devant (m), et en travers depuis notre file de droite (m). */
    const place = (o: Usager) => {
      const lo = (o.x - v.x) * Math.sin(v.cap) - (o.z - v.z) * Math.cos(v.cap), q = this.en(sIci + lo), base = (o.z - q.z) * Math.sin(q.cap) + (o.x - q.x) * Math.cos(q.cap) + this.decale;
      return { lo, la: base, vo: o.vx * Math.sin(q.cap) - o.vz * Math.cos(q.cap) };
    };
    const voisins = usagers.filter((o) => Math.abs((o.y ?? v.y) - v.y) < 4 && Math.abs(o.x - v.x) < 180 && Math.abs(o.z - v.z) < 180);
    /** Rien dans la bande qui commence à `lat`, ni devant, ni à côté, ni qui arrive de derrière. */
    const libre = (lat: number, devant: number, sauf?: Usager) => !voisins.some((o) => {
      if (o === sauf) return false;
      const e = place(o); if (Math.abs(e.la - lat) > v.gabarit.demiLargeur + o.dl + 0.7) return false;
      const jeu = Math.abs(e.lo) - demi - o.dL;
      return e.lo > 0 ? jeu < devant && e.vo < u + 1 : jeu < 6 + Math.max(0, e.vo - u) * 4.5;
    });
    const limite = this.limiteDe(P.route, this.sensDe(P.route), 0, false);
    if (this.ecartVise < 0) {
      if (this.contourne) {
        const o = this.contourne, e = place(o);
        // Passé, reparti ou enlevé : on se rabat.
        if (!usagers.includes(o) || e.lo < -(demi + o.dL + 2.5) || Math.abs(e.vo) > 2) this.rentrer();
        return;
      }
      // Quelqu'un surgit à gauche alors qu'on n'a pas encore franchi la ligne : on renonce.
      if (this.decale > -1.3 && !libre(this.ecartVise, 5)) { this.rentrer(); return; }
      const lent = voisins.some((o) => { const e = place(o); return Math.abs(e.la) < 1.8 && e.lo > -(demi + o.dL + 4 + u * 0.4) && e.lo < 60 + u * 3.2 && e.vo < Math.min(P.v, limite) - 2; });
      // Une fois à gauche on y reste un moment : pas d'aller-retour pour un trou de quelques secondes.
      this.aGauche = lent ? 0 : this.aGauche + dt;
      if (!files || reste < 260 + u * 6 || this.aGauche > this.mode.gauche) this.rentrer();
      return;
    }
    const o = this.meneur; if (!o || this.etat === "arret" || Math.abs(this.decale) > 0.3) { this.derriere = 0; return; }
    if (files) {
      const gene = this.vMeneur < Math.min(P.v, limite) - this.mode.gene && this.precede < 40 + u * 3;
      this.derriere = gene ? this.derriere + dt : 0;
      const gauche = r.terrePlein ? -3.5 : -0.24 * r.largeur;
      if (this.derriere > this.mode.patience && reste > 500 + u * 8 && libre(gauche, Math.max(40, this.precede + 20))) { this.ecartVise = gauche; this.aGauche = 0; this.double = o; if (u < 3 && this.vMeneur < 0.5) this.contourne = o; }
      return;
    }
    // Immobilisé depuis un moment, et pas dans la file d'un feu ou d'un carrefour.
    this.derriere = this.vMeneur < 0.3 && u < 0.6 && this.precede < 10 ? this.derriere + dt : 0;
    const file = voisins.some((q) => { if (q === o) return false; const e = place(q); return Math.abs(e.la) < 1.6 && e.lo > 0 && e.lo < 30; });
    if (this.derriere < 5 || r.sensUnique || file || reste < 45) return;
    const e = place(o), ecart = e.la - o.dl - v.gabarit.demiLargeur - 0.7, enFace = voisins.some((q) => { if (q === o) return false; const f = place(q); return f.lo > -4 && f.lo < 150 && f.la < -0.5 && f.vo < 1; });
    // La chaussée doit être assez large pour passer sans mordre le bas-côté d'en face.
    if (ecart > -0.2 || t.voieDroite(P.route) + ecart - v.gabarit.demiLargeur < -r.largeur / 2 + 0.2 || enFace || !libre(ecart, 25, o)) return;
    this.ecartVise = ecart; this.contourne = o; this.dire("Véhicule arrêté : la voiture le contourne", "blanc", 2.5);
  }
  private sensDe(route: number): 1 | -1 { return this.croisements.find((c) => c.route === route)?.sens ?? this.sens; }

  /** Repart de la place actuelle : itinéraire vers la destination s'il y en a une, sinon la route. */
  private planifier(v: Vehicule, ctx: ContexteAuto): string {
    const t = ctx.trafic, a = this.accrocher(v, t);
    if (typeof a === "string") return a;
    this.route = a.route; this.sens = a.sens; this.decale = a.d - t.voieDroite(a.route);
    this.etapes = null; this.fin = null; this.points = []; this.croisements = []; this.ici = 0;
    if (this.but) {
      if (this.guideDe !== t) { this.guideDe = t; this.guide = new Guide(Array.from({ length: t.nbRoutes }, (_, i) => t.troncon(i))); }
      const it = this.guide!.tracer(v.x, v.z, this.but.x, this.but.z, { route: t.troncon(a.route).id, sens: a.sens });
      if (it?.etapes) this.etapes = it.etapes;
      else this.dire("Pas d'itinéraire : la voiture suit la route", "orange");
    }
    this.ajouterRoute(a.s, ctx);
    this.prolonger(ctx);
    return "";
  }

  private ajouter(x: number, z: number, v: number, carrefour: boolean) {
    const P = this.points, p = P[P.length - 1], s = p ? p.s + Math.hypot(x - p.x, z - p.z) : 0;
    if (p && s - p.s < 0.3) return;
    P.push({ x, z, s, v, route: this.route, carrefour });
    // Courbure sur une dizaine de mètres : un angle isolé du tracé ne compte pas pour un virage.
    const n = P.length - 1, k = n - 2; if (k < 2) return;
    const a = P[k - 2], b = P[k], c = P[n], l = (b.s - a.s + (c.s - b.s)) / 2;
    const vire = Math.abs(tourner(Math.atan2(c.x - b.x, -(c.z - b.z)) - Math.atan2(b.x - a.x, -(b.z - a.z))));
    // Dans un virage serré, le volant arrive toujours un peu tard : on y va d'autant plus doucement.
    if (vire > 0.02 && l > 1) b.v = Math.min(b.v, Math.sqrt(((l / vire < 25 ? Math.min(1.5, this.mode.lateral) : this.mode.lateral) * l) / vire));
  }

  private limiteDe(route: number, sens: 1 | -1, s: number, pluie: boolean): number {
    const r = this.trafic!.troncon(route), P = r.points, L = P[P.length - 1].s - P[0].s;
    const l = limiteEn(r, P[0].s + (sens > 0 ? s : L - s), pluie, sens) ?? r.vitesseMax;
    const v = (l + Math.min(this.mode.ecart, l * (this.mode.part ?? 0.1))) / 3.6, q = r.peage; return q && Math.abs(P[0].s + (sens > 0 ? s : L - s) - q.s) < 10 ? Math.min(v, ALLURE_BARRIERE) : v;
  }

  /** La route en cours, de `de` jusqu'à la ligne d'arrêt, ou jusqu'à la destination si elle y est. */
  private ajouterRoute(de: number, ctx: ContexteAuto) {
    const t = this.trafic!, { ligne, L } = t.bornesDe(this.route, this.sens), d = t.voieDroite(this.route);
    let jusque = ligne, arrivee = false;
    const derniere = this.etapes !== null && this.etapes.length === 1;
    if (derniere) {
      // La destination, ramenée au droit de la route.
      let mieux = Infinity, s = 0;
      for (let q = 0; q <= L; q += 2) { const p = t.placeEn(this.route, this.sens, q, d), e = Math.hypot(p.x - this.but!.x, p.z - this.but!.z); if (e < mieux) { mieux = e; s = q; } }
      if (s >= de - 4) { jusque = Math.max(de, s); arrivee = true; }
    }
    const fin = arrivee ? Math.min(L, jusque + 40) : jusque, base = this.points.length ? this.points[this.points.length - 1].s : 0;
    for (let s = de; ; s = Math.min(fin, s + PAS_TRACE)) {
      const p = t.placeEn(this.route, this.sens, s, t.placeVoulue(this.route, this.sens, s));
      this.ajouter(p.x, p.z, this.limiteDe(this.route, this.sens, s, ctx.pluie), false);
      if (arrivee && !this.fin && s >= jusque - 0.01) this.fin = { s: this.points[this.points.length - 1].s, texte: "Destination atteinte : reprenez la main" };
      if (s >= fin) break;
    }
    if (arrivee && !this.fin) this.fin = { s: base + jusque - de, texte: "Destination atteinte : reprenez la main" };
  }

  /** La route qui suit : celle de l'itinéraire, sinon la plus droite. */
  private choisir(): { route: number; sens: 1 | -1 } | null {
    const t = this.trafic!, suites = t.suitesDe(this.route, this.sens);
    if (this.etapes) {
      const e = this.etapes[1], s = e && suites.find((q) => t.troncon(q.route).id === e.route && q.sens === e.sens);
      if (e && !s) { const route = t.indexRoute(e.route); return route >= 0 && t.noeudAuBout(this.route, this.sens) ? { route, sens: e.sens } : null; }
      return s || null;
    }
    const note = (q: { route: number; angle: number }) => Math.abs(q.angle) + t.troncon(q.route).importance * 0.25 + (t.troncon(q.route).bretelle ? 1.2 : 0);
    return suites.sort((a, b) => note(a) - note(b))[0] ?? null;
  }

  private prolonger(ctx: ContexteAuto) {
    const t = this.trafic!;
    for (let tour = 0; tour < 20 && !this.fin; tour++) {
      const dernier = this.points[this.points.length - 1], ici = this.points[this.ici]?.s ?? 0;
      if (dernier.s - ici > AVANCE) return;
      const suite = this.choisir(), noeud = t.noeudAuBout(this.route, this.sens);
      if (!suite || !noeud) { this.fin = { s: dernier.s, texte: this.etapes ? "La suite de l'itinéraire n'est pas praticable : reprenez la main" : "Fin de la route : reprenez la main" }; return; }
      const passage = t.trajet(this.route, this.sens, suite), pleineVoie = noeud.voie !== undefined, r = t.troncon(this.route);
      const c: Croisement = { s: dernier.s, sFin: 0, noeud: noeud.id, route: this.route, sens: this.sens, suite, passage, pleineVoie, insertion: pleineVoie && r.bretelle === "entree" && !r.acces, engage: false, accorde: false, attente: 0, tourne: 0, giratoire: !!noeud.giratoire };
      const n0 = passage.x.length - 1, a0 = Math.atan2(passage.x[1] - passage.x[0], -(passage.z[1] - passage.z[0])), a1 = Math.atan2(passage.x[n0] - passage.x[n0 - 1], -(passage.z[n0] - passage.z[n0 - 1])), vire = tourner(a1 - a0);
      c.tourne = pleineVoie ? (t.troncon(suite.route).bretelle && !r.bretelle ? 1 : r.bretelle === "entree" ? -1 : 0) : Math.abs(vire) > 0.6 ? (vire > 0 ? 1 : -1) : 0;
      const v = Math.min(passage.vmax, this.limiteDe(this.route, this.sens, t.bornesDe(this.route, this.sens).ligne, ctx.pluie), this.limiteDe(suite.route, suite.sens, t.bornesDe(suite.route, suite.sens).debut, ctx.pluie));
      for (let i = 1; i < passage.x.length; i++) {
        const n = Math.max(1, Math.ceil((passage.s[i] - passage.s[i - 1]) / PAS_TRACE));
        for (let k = 1; k <= n; k++) this.ajouter(passage.x[i - 1] + ((passage.x[i] - passage.x[i - 1]) * k) / n, passage.z[i - 1] + ((passage.z[i] - passage.z[i - 1]) * k) / n, pleineVoie ? Math.max(v, 14) : v, !pleineVoie);
      }
      c.sFin = this.points[this.points.length - 1].s;
      this.croisements.push(c);
      this.route = suite.route; this.sens = suite.sens; this.etapes?.shift();
      this.ajouterRoute(t.bornesDe(suite.route, suite.sens).debut, ctx);
    }
  }

  /** Avance le repère au point de la trajectoire le plus proche. Rend l'écart. */
  private situer(v: Vehicule): number {
    const P = this.points; let k = this.ici, d = Infinity;
    for (let i = Math.max(0, this.ici - 2); i < Math.min(P.length, this.ici + 12); i++) {
      const p = P[i], e = Math.hypot(p.x - v.x, p.z - v.z);
      if (e < d) { d = e; k = i; }
    }
    this.ici = k;
    if (k > 300) { this.points.splice(0, k - 40); this.ici = 40; this.croisements = this.croisements.filter((c) => c.sFin > this.points[0].s); }
    const a = this.points[this.ici], b = this.points[this.ici + 1] ?? a, z = this.points[this.ici - 1] ?? a;
    const tx = b.x - z.x, tz = b.z - z.z, l = Math.hypot(tx, tz) || 1;
    return Math.abs(((v.z - a.z) * tx - (v.x - a.x) * tz) / l - this.decale);
  }

  /** Abscisse du véhicule sur la trajectoire, au mètre près. */
  private abscisse(v: Vehicule): number {
    const a = this.points[this.ici], b = this.points[this.ici + 1] ?? a, z = this.points[this.ici - 1] ?? a, tx = b.x - z.x, tz = b.z - z.z, l = Math.hypot(tx, tz) || 1;
    return a.s + ((v.x - a.x) * tx + (v.z - a.z) * tz) / l;
  }

  /** Point à l'abscisse `s`, décalé comme on roule, et cap de la trajectoire. */
  private en(s: number): { x: number; z: number; cap: number } {
    const P = this.points; let i = Math.max(0, this.ici - 3); while (i > 0 && P[i].s > s) i--;
    while (i < P.length - 2 && P[i + 1].s < s) i++;
    const a = P[i], b = P[i + 1] ?? a, t = (s - a.s) / Math.max(0.1, b.s - a.s), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / l, uz = (b.z - a.z) / l;
    const k = borne(t, 0, 1.5);
    return { x: a.x + (b.x - a.x) * k - uz * this.decale, z: a.z + (b.z - a.z) * k + ux * this.decale, cap: Math.atan2(ux, -uz) };
  }

  /** Allure permise par ce qui se trouve sur la trajectoire, et freinage qu'il faudrait pour ne pas le toucher. */
  private obstacles(v: Vehicule, usagers: readonly Usager[], sIci: number): { v: number; besoin: number } {
    const P = this.points, demi = v.gabarit.demiLongueur, portee = 40 + v.u * 2 + (v.u * v.u) / 2.5;
    let vMax = Infinity, besoin = 0, n = this.ici;
    while (n < P.length - 1 && P[n].s < sIci + portee) n++;
    // Rectangles englobants, par paquets de segments : la plupart des véhicules sont loin de la trajectoire, inutile de la relire pour eux.
    const premier = Math.max(0, this.ici - 1), boites: number[] = [];
    for (let i = premier; i < n; i += PAQUET) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let k = i; k <= Math.min(n, i + PAQUET); k++) { const p = P[k]; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
      boites.push(x0, x1, z0, z1);
    }
    const surTrace = (x: number, z: number, bande: number): { s: number; tx: number; tz: number; carrefour: boolean } | null => {
      const marge = bande + Math.abs(this.decale) + 1;
      for (let i = premier, q = 0; i < n; i++) {
        if ((i - premier) % PAQUET === 0) {
          q = ((i - premier) / PAQUET) * 4;
          if (x < boites[q] - marge || x > boites[q + 1] + marge || z < boites[q + 2] - marge || z > boites[q + 3] + marge) { i += PAQUET - 1; continue; }
        }
        const a = P[i], b = P[i + 1], tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1, lo = ((x - a.x) * tx + (z - a.z) * tz) / l;
        if (lo < -0.5 || lo > l + 0.5) continue;
        if (Math.abs(((z - a.z) * tx - (x - a.x) * tz) / l - this.decale) < bande) return { s: a.s + lo, tx: tx / l, tz: tz / l, carrefour: b.carrefour };
      }
      return null;
    };
    const retenir = (gap: number, vo: number) => {
      // Trois mètres à l'arrêt, puis un temps et quart derrière celui qui roule ; moins pendant qu'on déboîte, la file de gauche étant libre.
      const libre = gap - 3 - (this.double && this.decale - this.ecartVise > 0.5 ? 0.4 : this.mode.temps) * vo;
      vMax = Math.min(vMax, libre > 0 ? Math.sqrt(vo * vo + 2 * this.mode.prevu * libre) : Math.max(0, vo + libre * 0.35));
      if (v.u > vo + 0.5) besoin = Math.max(besoin, (v.u - vo) ** 2 / (2 * Math.max(0.4, gap - 1.5)));
    };
    for (const o of usagers) {
      const dx = o.x - v.x, dz = o.z - v.z;
      if (Math.abs(dx) > portee + 20 || Math.abs(dz) > portee + 20 || Math.abs((o.y ?? v.y) - v.y) > 4 + Math.hypot(dx, dz) * 0.1) continue;
      // Nez, milieu et queue : un car qui tourne dépasse de la file bien avant que son milieu n'y soit.
      // Un véhicule en panne ou accidenté : on s'arrête plus loin, pour pouvoir le contourner.
      const recul = o.libre > 0 || o.detresse ? 2.5 : 0;
      const bout = Math.max(0, o.dL - o.dl), so = Math.sin(o.cap), co = -Math.cos(o.cap);
      for (const k of bout > 0.3 ? [-1, 0, 1] : [0]) {
        const q = surTrace(o.x + so * bout * k, o.z + co * bout * k, v.gabarit.demiLargeur + o.dl + 0.3);
        if (q && q.s > sIci + 0.5 && q.s - sIci - demi - o.dl < this.precede) { this.precede = q.s - sIci - demi - o.dl; this.meneur = o; this.vMeneur = o.vx * q.tx + o.vz * q.tz; }
        if (q && q.s > sIci + 0.5) retenir(q.s - sIci - demi - o.dl - recul, Math.max(0, o.vx * q.tx + o.vz * q.tz));
      }
      // Celui qui traverse à un carrefour : là où il sera quand on y passera. Ailleurs, sa ligne droite ne dit rien de la route qu'il suit.
      const vit = Math.hypot(o.vx, o.vz);
      if (vit < 1.5) continue;
      for (let dt = 0.4; dt <= 3.2; dt += 0.4) {
        const c = surTrace(o.x + o.vx * dt, o.z + o.vz * dt, v.gabarit.demiLargeur + o.dl + 0.6);
        if (!c || !c.carrefour || Math.abs(o.vx * -c.tz + o.vz * c.tx) < vit * 0.7) continue;
        const D = c.s - sIci - demi - o.dl - 1.5;
        // On ne cède que si l'on y serait à peu près en même temps : passé bien avant lui, on ne pile pas au milieu du carrefour.
        const nous = D / Math.max(2.5, v.u);
        if (D > 0 && Math.abs(nous - dt) < 1.4) retenir(D + 1.5, 0);
        break;
      }
    }
    return { v: vMax, besoin };
  }

  /** Allure permise au carrefour qui vient : feux, priorités, insertion. */
  private carrefours(v: Vehicule, ctx: ContexteAuto, sIci: number, dt: number): number {
    let vMax = Infinity;
    const demi = v.gabarit.demiLongueur;
    for (const c of this.croisements) {
      if (c.sFin < sIci - demi || c.engage) continue;
      const D = c.s - sIci - demi;
      if (D > 300) break;
      const inv: Invite = { route: c.route, sens: c.sens, attente: c.attente, suite: c.suite, passage: c.passage, x: v.x, z: v.z, y: v.y, cap: v.cap, vit: v.u, dl: v.gabarit.demiLargeur, dL: demi };
      // Visée un bon mètre avant la ligne : la voiture finit toujours par glisser un peu au-delà.
      const arret = Math.sqrt(2 * this.mode.prevu * Math.max(0, D - 2));
      if (c.pleineVoie) {
        if (c.insertion && D < 150) {
          const avis = ctx.trafic.creneauPour(inv, c.noeud, D);
          if (avis === "attendre") vMax = Math.min(vMax, Math.sqrt(9 ** 2 + 2 * 1.3 * Math.max(0, D - 30)));
          if (avis !== "libre" && D < 45 && v.u < 14) vMax = Math.min(vMax, arret);
          if (avis === "libre" && D < 12) c.engage = true;
        } else if (D < 3) c.engage = true;
        continue;
      }
      // Quelqu'un attend devant à la même ligne : le passage est à lui. Le demander à sa place le bloquerait, et nous derrière.
      if (this.precede < D) { c.accorde = false; vMax = Math.min(vMax, arret); break; }
      const feu = ctx.trafic.feuPour(c.route, c.noeud), decide = Math.max(22, (v.u * v.u) / (2 * this.mode.prevu) + 8);
      // Au rouge, jamais ; à l'orange, seulement si l'on ne pourrait plus s'arrêter sans piler.
      const barre = feu !== null && feu !== "vert" && (D > (v.u * v.u) / 5.6 || (feu === "rouge" && !c.accorde));
      if (barre) c.accorde = false;
      else if (D < decide) {
        const oui = ctx.trafic.accorder(inv, c.noeud, false, feu !== null) || (!feu && c.attente > 8 && ctx.trafic.accorder(inv, c.noeud, true, false));
        // Accordé, il ne se dédit plus une fois trop près pour s'arrêter en douceur.
        c.accorde = oui || (c.accorde && D < (v.u * v.u) / 5);
      }
      // Un carrefour sans feu s'aborde au ralenti, prêt à s'arrêter.
      if (!feu) vMax = Math.min(vMax, Math.sqrt(7.5 ** 2 + 2 * this.mode.prevu * Math.max(0, D)));
      if (barre || !c.accorde) {
        vMax = Math.min(vMax, D > -1.5 ? arret : Infinity);
        if (v.u < 0.5 && D < 6) c.attente += dt;
      }
      if (D < 1.5 && c.accorde && !barre) c.engage = true;
      else if (D < -1.5) c.engage = true;
      break;
    }
    return vMax;
  }

  /** Doigt posé sur la direction tactile : il répond au rappel, même sans tourner. */
  touche = false; private braque = 0;
  /** Commandes appliquées au véhicule. `cmd` : celles du conducteur, qui garde toujours le dernier mot. À appeler une fois par image. */
  conduire(cmd: Commandes, v: Vehicule, dt: number, ctx: ContexteAuto): Commandes {
    if (!this.active || dt <= 0) return cmd;
    const saut = Math.hypot(v.x - this.xAvant, v.z - this.zAvant) > 8 + Math.abs(v.u) * dt * 2, choc = Math.abs(v.u - this.uAvant) > 1.2 + 14 * dt;
    this.accel += ((v.u - this.uAvant) / dt - this.accel) * Math.min(1, dt / 0.15);
    this.xAvant = v.x; this.zAvant = v.z; this.uAvant = v.u;
    const F = SUPERVISION.frein, pied = Math.max(cmd.freinAvant, cmd.freinArriere, cmd.freinMain);
    this.appui = pied > F.leger ? this.appui + dt : 0;
    const geste = this.touche || Math.abs(cmd.direction - this.base) > SUPERVISION.geste;
    // Poser le doigt n'importe où sur la direction répond sans reprendre la main : il faut braquer franchement et le tenir un instant.
    this.braque = Math.abs(cmd.direction) > SUPERVISION.franc ? this.braque + dt : 0;
    const repris = this.braque > (this.touche ? SUPERVISION.prise : 0); this.touche = false;
    this.base += (cmd.direction - this.base) * Math.min(1, dt / 2);
    const raison = saut ? "véhicule déplacé" : v.chute || choc ? "choc" : v.ennuis?.camera ? "caméra en panne" : v.panneSeche ? "batterie vide" : pied > F.franc || this.appui > F.tenue ? "freinage" : repris ? "volant repris" : v.rapport < 0 ? "marche arrière" : ctx.trafic !== this.trafic ? "carte changée" : "";
    if (raison) { this.couper(raison); return cmd; }

    // La destination a changé : on repart. Effacée à l'approche (arrivée au repère), elle reste.
    const b = ctx.destination;
    if (this.refaire || (b ? !this.but || Math.hypot(b.x - this.but.x, b.z - this.but.z) > 3 : this.but !== null && Math.hypot(this.but.x - v.x, this.but.z - v.z) > 80)) {
      this.refaire = false;
      this.but = b ? { x: b.x, z: b.z } : null;
      const r = this.planifier(v, ctx);
      if (r) { this.couper(r); return cmd; }
      if (this.etat === "arrive") this.etat = "active";
    }

    const ecart = this.situer(v);
    if (ecart > 4.5) { this.couper("sortie de la trajectoire"); return cmd; }
    this.prolonger(ctx);
    const sIci = this.abscisse(v), P = this.points;

    // Attention du conducteur, comptée en roulant.
    if (geste) { this.gestes = 0; if (this.etat !== "arret") this.abandon = false; if (this.etat === "rappel" || this.etat === "alerte") this.etat = "active"; }
    if (this.etat === "arrive") {
      ctx.trafic.reserver(null);
      if (cmd.gaz > 0.1 || geste) { this.etat = "coupee"; this.points = []; return cmd; }
      return { ...cmd, gaz: 0, freinAvant: 0, freinArriere: 0, freinMain: 1, direction: cmd.direction };
    }
    if (v.u > 1) this.gestes += dt;
    const S = SUPERVISION;
    if (this.etat === "active" && this.gestes > S.rappel) { this.etat = "rappel"; this.dire("Gardez l'attention sur la route", "orange", S.reponse); }
    else if (this.etat === "rappel" && this.gestes > S.rappel + S.reponse) { this.etat = "alerte"; this.dire("Touchez la direction : la voiture va s'arrêter", "rouge", S.alerte); }
    else if (this.etat === "alerte" && this.gestes > S.rappel + S.reponse + S.alerte) { this.etat = "arret"; this.abandon = true; this.dire("Sans réponse : la voiture s'arrête", "rouge", 5); }

    // Allure : la plus basse de tout ce qui l'impose, en freinant d'avance.
    let vise = Infinity;
    const loin = sIci + 60 + (v.u * v.u) / this.mode.prevu;
    for (let i = this.ici; i < P.length && P[i].s < loin; i++) vise = Math.min(vise, Math.sqrt(P[i].v ** 2 + 2 * this.mode.prevu * Math.max(0, P[i].s - sIci - 1)));
    if (this.fin) vise = Math.min(vise, Math.sqrt(2 * 1.2 * Math.max(0, this.fin.s - sIci)));
    this.precede = Infinity; this.meneur = null;
    const obs = this.obstacles(v, ctx.usagers, sIci);
    this.doubler(v, ctx.usagers, sIci, dt);
    vise = Math.min(vise, obs.v, this.carrefours(v, ctx, sIci, dt));
    // Le carrefour accordé, ou en cours de traversée, est annoncé à la circulation.
    const pris = this.croisements.find((c) => !c.pleineVoie && c.sFin > sIci - v.gabarit.demiLongueur && (c.engage || c.accorde) && c.s - sIci < 25);
    ctx.trafic.reserver(pris ? { noeud: pris.noeud, passage: pris.passage, s: Math.max(0, sIci - pris.s) } : null);
    if (this.etat === "arret") vise = Math.min(vise, Math.max(0, v.u - 1.5));
    if (vise < 0.4) vise = 0;

    // Volant : on vise un point devant soi ; une voiture restée sur la file de gauche n'en revient que si la droite est libre.
    const vers = this.ecartVise - this.decale;
    if (vers !== 0 && (v.u > 3 || this.contourne) && !this.points[this.ici].carrefour) {
      const sc = Math.sin(v.cap), cc = Math.cos(v.cap), loinDevant = 12 + v.u * 0.6;
      const genant = vers > 0 && ctx.usagers.some((o) => { const dx = o.x - v.x, dz = o.z - v.z, lo = dx * sc - dz * cc, la = dx * cc + dz * sc; return o !== this.contourne && lo > -(v.gabarit.demiLongueur + o.dL + 4) && lo < loinDevant && la > 0.8 && Math.abs(la - vers) < 2.2; });
      const pas = (this.contourne ? 2.5 : 0.9) * dt; if (!genant) this.decale += borne(vers, -pas, pas);
    }
    const virage = this.croisements.find((c) => c.sFin > sIci && (c.tourne || c.giratoire) && c.s - sIci < (c.pleineVoie ? 160 : 45));
    this.clignotant = Math.abs(vers) > 0.6 ? (vers < 0 ? -1 : 1) : virage ? (virage.giratoire ? (virage.engage && sIci > (virage.s + virage.sFin) / 2 ? 1 : virage.tourne) : virage.tourne) : 0;
    const pres = this.en(sIci), aPrendre = this.contourne ? Math.abs((v.z - pres.z) * Math.sin(pres.cap) + (v.x - pres.x) * Math.cos(pres.cap)) : 0;
    // Contournement : volant à fond et au pas tant que l'écart n'est pas pris.
    if (this.contourne) vise = Math.min(vise, aPrendre > 0.7 ? 1.6 : 5);
    const avance = aPrendre > 0.7 ? 2.6 : borne(3 + 0.55 * v.u, 4.5, 26), but = this.en(sIci + avance);
    const dx = but.x - v.x, dz = but.z - v.z, angle = Math.atan2(dx * Math.cos(v.cap) + dz * Math.sin(v.cap), dx * Math.sin(v.cap) - dz * Math.cos(v.cap));
    const travers = (v.z - pres.z) * Math.sin(pres.cap) + (v.x - pres.x) * Math.cos(pres.cap);
    if (v.u > 3) this.integre = borne(this.integre - travers * dt * 0.0012, -0.012, 0.012);
    const courbure = (2 * Math.sin(angle)) / Math.max(aPrendre > 0.7 ? 1 : 3, Math.hypot(dx, dz)) + this.integre;
    const fiche = v.fiche as unknown as { empattement: number; braquage: number }, butee = (v as unknown as { butee?: number }).butee ?? fiche.braquage;
    const direction = borne(Math.atan(courbure * (fiche.empattement + ((v as unknown as { sousVirage?: number }).sousVirage ?? 0.0035) * v.u * v.u)) / Math.max(0.02, butee), -1, 1);

    // Volant très braqué : on ne relance pas avant la sortie du virage.
    if (Math.abs(courbure) > 0.02) vise = Math.min(vise, Math.sqrt((this.mode.lateral + 0.2) / Math.abs(courbure)));
    this.vise = vise;

    // Pédales : la distance derrière qui précède est tenue par l'adaptatif, les virages et les lignes par le freinage prévu.
    if (vise === 0 && v.u < 0.35) {
      this.regul.arreter(); this.frein = 0; this.pedale = 0; this.arrete += dt;
      if (this.fin && this.fin.s - sIci < 6 && this.arrete > 0.4) { this.etat = "arrive"; this.dire(this.fin.texte, "vert", 4); }
      else if (this.etat === "arret" && this.arrete > 0.4) { this.etat = "arrive"; this.dire("Conduite autonome arrêtée : reprenez la main", "rouge", 6); }
      // Les derniers centimètres se finissent au pied, sans à-coup ; le frein de parking prend la suite une fois arrêté.
      const pied = Math.min(0.12, 1 / autoriteFrein(v)); this.decolle = 0;
      return { ...cmd, gaz: 0, freinAvant: pied, freinArriere: pied, freinMain: borne((this.arrete - 0.4) * 1.5, 0, 1), direction };
    }
    this.arrete = 0;
    this.regul.consigne = Math.max(1, vise * 3.6); this.regul.elan = Math.min(this.mode.elan, adherence(v) * 0.42);
    const neutre = { ...cmd, gaz: 0, freinAvant: 0, freinArriere: 0, freinMain: 0, embrayage: 0, direction };
    if (!this.regul.actif && !this.regul.enUrgence) { if (!this.regul.reprendre(v, 0)) this.regul.couper(); }
    const r = this.regul.conduire(neutre, v, dt, this.contourne || this.double ? ctx.usagers.filter((o) => o !== this.contourne && o !== this.double) : ctx.usagers, ctx.voie);
    this.regul.avis = "";
    const trop = v.u - vise;
    let decel = trop > 0.25 ? Math.min(FREIN_DOUX, (trop > 0.8 ? this.mode.prevu * 0.7 : 0) + trop * 0.8) : 0;
    const urgent = obs.besoin > FREIN_DOUX;
    if (urgent) decel = Math.min(FREIN_URGENCE, obs.besoin + 1.2);
    else if (obs.besoin > 1.6) decel = Math.max(decel, obs.besoin);
    this.frein = urgent ? decel : Math.min(FREIN_DOUX, this.frein) + borne(decel - Math.min(FREIN_DOUX, this.frein), -8 * dt, 3 * dt);
    // La pédale est réglée sur le ralentissement mesuré : la récupération d'une électrique freine déjà, sa part varie d'un modèle à l'autre.
    const autorite = autoriteFrein(v);
    if (this.frein < 0.05) this.pedale = 0;
    else this.pedale = borne(this.pedale + ((this.frein + this.accel) * 2.5 * dt) / autorite, 0, (this.frein * 1.2) / autorite);
    const freinage = Math.max(urgent ? borne(this.frein / autorite, 0, 1) : this.pedale, r.freinAvant);
    v.energie?.moderer(Math.max(2.2, this.frein));
    let gaz = r.gaz;
    if (freinage > 0.005 || trop > 0.4) { gaz = 0; this.regul.ceder(dt); }
    // Depuis l'arrêt, un filet de gaz pour décoller.
    if (freinage <= 0.005 && v.u < 2 && vise > 1) gaz = Math.max(gaz, this.decolle = Math.min(0.12, this.decolle + 0.25 * dt));
    if (v.aides.boiteAuto) gaz = BoiteAuto.enfoncement(gaz, v.aides.modeBoite);
    // L'accélérateur du conducteur passe devant, sauf quand la voiture doit ralentir.
    if (cmd.gaz > gaz && freinage <= 0.005 && trop < 1 && this.etat !== "arret") gaz = cmd.gaz;
    return { ...neutre, gaz, freinAvant: freinage, freinArriere: freinage };
  }
}
