// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Patrouille de police : postée au bord de la route, elle intercepte un excès de vitesse au volant d'une vraie voiture (`poursuivant.ts`).
 * Sur autoroute, la gendarmerie et deux équipes : l'une mesure, l'autre attend à l'aire suivante et s'élance pour arriver à la hauteur du joueur. Logique pure, sans rendu.
 */
import type { Poste } from "./carte/radars.ts";
import { franchit } from "./carte/radars.ts";
import type { Faute } from "./codeRoute.ts";
import { sanctionner, vitesseRetenue } from "./permis.ts";
import { type MondePolice, Poursuivant, Trace } from "./poursuivant.ts";
import { type FichePolice, intercepteur, patrouilleur, type Service, serviceDe } from "./voituresPolice.ts";

export type EtatPatrouille = "loin" | "poste" | "guet" | "poursuite" | "controle" | "attente" | "repart" | "epave";
export type EvenementPolice = "ordre" | "refus" | "perdu" | "fenetre" | "bouge" | "panne" | "releve";
export interface Joueur { x: number; z: number; y: number; /** m/s */ vitesse: number; gabarit?: { demiLargeur: number; demiLongueur: number } }
/** Contrôle à deux équipes : celle qui mesure, et la place d'où part l'autre, plus loin. */
export interface Embuscade { mesure: Poste; aire: Poste }
/** Seuil d'interception, km/h retenus : les agents laissent passer les petits écarts, que les radars relèvent. */
export const SEUIL = 10;
/** Semée : à plus de 5 km, et hors de vue. */
export const SEMEE = 5000;
const LAISSER = 30, VUE = 110;
/** Secondes roulées après l'ordre d'arrêt : au-delà, une police perdue ou en panne a été fuie. En deçà, le joueur n'a pas eu le temps d'obéir. */
const FUIT = 10;
/** Temps perdu à décoller du bas-côté et à s'insérer, s. */
const REACTION = 3;
const place = (p: Poste) => ({ x: p.px, y: p.py, z: p.pz, cap: Math.atan2(p.tx, -p.tz) });

export class Patrouille {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  etat: EtatPatrouille = "loin"; poste: Poste | null = null;
  x = 0; y = 0; z = 0; cap = 0; vit = 0; tour = 0; freine = false;
  /** Voiture de l'équipe d'interception, à l'aire puis en chasse ; et celle qui la conduit. */
  fiche: FichePolice | null = null; /** Gardé après la chasse : le courrier et les messages disent qui a relevé la plaque. */ service: Service = "police"; auto: Poursuivant | null = null;
  /** La dernière voiture lancée, gardée après la chasse pour en chiffrer les dégâts. */ chasse: Poursuivant | null = null;
  /** Le joueur en fuite a causé un gros accident. */ danger = false;
  /** Secondes de fuite depuis le refus. */ duree = 0;
  /** Équipe de mesure restée en arrière. */ mesureurs: Poste | null = null; private aire: Poste | null = null; /** L'équipe de l'aire, moteur tournant : bâtie une fois. */ private pret: Poursuivant | null = null;
  /** Vitesse relevée et limite du lieu, km/h. */
  mesure = 0; limite = 0; refus = false;
  /** Fautes vues par les agents, en plus de la vitesse. */
  fautes: Faute[] = [];
  /** Mètres à rouler avant qu'un nouveau contrôle s'installe. */
  avant: number;
  evenements: EvenementPolice[] = [];
  readonly trace = new Trace();
  /** Où le joueur s'est arrêté, et sa vitesse : le contrôle ne se fait que véhicule immobile. */
  private ax = 0; private az = 0; private vj = 0; private arrete = false;
  private ordre = -1; private t = 0; private immobile = 0; private px = NaN; private pz = 0; private proche = Infinity; private guette = 0;
  private alea: () => number;
  /** Fréquence des contrôles : 1 d'origine, 2 deux fois plus souvent. */
  frequence = 1;
  constructor(alea: () => number = Math.random) { this.alea = alea; this.avant = 1500 + 3000 * alea(); }

  get visible() { return this.etat !== "loin"; }
  /** Contrôle en cours : le véhicule reste freiné tant que le joueur n'accélère pas franchement. */
  get retient() { return this.etat === "controle" || this.etat === "attente"; }
  get gyro() { return this.etat === "poursuite" || this.etat === "controle" || this.etat === "attente" || this.etat === "epave"; }
  get sirene() { return this.etat === "poursuite" && this.vit > 6; }
  /** Sur la chaussée ou tout près : la circulation doit la voir. */
  get surRoute() { return this.visible && this.etat !== "poste" && this.etat !== "guet"; }
  /** Le joueur a reçu l'ordre de s'arrêter. */
  get somme() { return this.ordre >= 0 && (this.etat === "poursuite" || this.retient); }
  /** Les agents s'occupent du joueur, ordre déjà donné ou non : ni la dépanneuse ni un saut à l'autre bout de l'île ne l'en sortent. */
  get engagee() { return this.etat === "poursuite" || this.retient; }
  /** Il a refusé de s'arrêter et la chasse continue. Police semée ou hors d'usage : c'est fini. */
  get enFuite() { return this.refus && this.engagee; }
  private finir() { this.etat = "loin"; this.poste = this.mesureurs = this.aire = null; this.auto = null; this.vit = 0; this.avant = 4000 + 5000 * this.alea(); this.trace.vider(); }
  /** Téléportation, changement de monde, option coupée : plus de patrouille. */
  annuler() { if (this.visible) this.finir(); this.px = NaN; this.evenements.length = 0; }
  poser(p: Poste, fiche: FichePolice = patrouilleur(this.alea)) {
    this.etat = "poste"; this.poste = p; this.fiche = fiche; this.service = serviceDe(fiche); this.auto = this.pret = null; this.mesureurs = this.aire = null; Object.assign(this, place(p)); this.vit = 0; this.refus = this.danger = false; this.duree = 0; this.chasse = null; this.fautes = []; this.ordre = -1; this.freine = this.arrete = false; this.trace.vider();
  }
  poserEmbuscade(e: Embuscade, fiche: FichePolice = intercepteur(this.alea)) { this.poser(e.mesure, fiche); this.mesureurs = e.mesure; this.aire = e.aire; Object.assign(this, place(e.aire)); }
  /** Où sont les yeux : l'équipe de mesure tant que la chasse n'a pas commencé. */
  private get guetteurs(): { x: number; y: number; z: number; cap: number } { return this.mesureurs && this.etat !== "poursuite" ? place(this.mesureurs) : this; }
  /** Une faute commise à portée de vue des agents. Déjà passés devant eux, ils partent aussitôt ; sinon ils attendent que le joueur arrive. */
  temoin(f: Faute, j: Joueur, w?: MondePolice): boolean {
    const g = this.guetteurs; if ((this.etat !== "poste" && this.etat !== "poursuite") || Math.hypot(j.x - g.x, j.z - g.z) > VUE || this.fautes.includes(f)) return false;
    this.fautes.push(f); const p = this.poste!;
    if (this.etat === "poste" && (j.x - p.x) * p.tx + (j.z - p.z) * p.tz > 0) {
      if (!this.trace.points.some((q) => Math.hypot(q.x - g.x, q.z - g.z) < 14)) { this.fautes.pop(); return false; }
      this.mesure = 0; this.lancer(w);
    }
    return true;
  }
  /** Faute constatée : la voiture démarre, ou l'équipe de l'aire est prévenue. */
  private lancer(w?: MondePolice) {
    this.t = this.immobile = 0; this.proche = Infinity; this.guette = 0; if (this.aire) { this.etat = "guet"; return; } this.etat = "poursuite"; if (w) this.demarrer(w);
  }
  private demarrer(w: MondePolice) { this.auto = this.chasse = new Poursuivant(this.fiche!, this.x, this.z, this.y, this.cap, w); this.auto.partir(this.trace); }
  /** Fin de la verbalisation : les agents remontent en voiture. */
  conclure() { if (this.etat === "attente") { this.etat = "repart"; this.t = 0; } }
  /** Les agents arrivent vers un joueur immobilisé : on les laisse se garer et marcher jusqu'à lui, un quart de minute au plus. */
  enApproche(j: Joueur): boolean { return this.engagee && (this.etat === "poursuite" ? this.auto !== null && this.immobile < 15 && Math.hypot(j.x - this.x, j.z - this.z) < 600 : this.etat === "controle" && this.t < 15); }
  /** Le joueur accidenté ne repartira pas : les agents sont déjà là. Vrai si un contrôle s'ouvre. */
  interpeller(j: Joueur): boolean { if (!this.engagee || this.etat === "attente" || Math.hypot(j.x - this.x, j.z - this.z) > 600) return false; this.etat = "attente"; this.t = 0; this.ax = j.x; this.az = j.z; this.evenements.push("fenetre"); return true; }

  /** @param limite limite du lieu, km/h, selon la météo ; @param cache rien ne permet de voir ce point depuis la voiture. */
  pas(dt: number, j: Joueur, limite: (p: Poste) => number, chercher: () => Poste | Embuscade | null, w?: MondePolice, cache: (a: Joueur, x: number, z: number, y: number) => boolean = () => true) {
    const ax = Number.isNaN(this.px) ? j.x : this.px, az = Number.isNaN(this.px) ? j.z : this.pz, d = Math.hypot(j.x - ax, j.z - az); this.px = j.x; this.pz = j.z; this.vj = j.vitesse;
    // Le joueur a changé d'endroit. Sa plaque, elle, reste relevée.
    if (d > 25) { if (this.engagee) { const e = this.refus ? "perdu" : "releve"; this.finir(); this.evenements.push(e); } else this.annuler(); return; }
    if (this.etat === "loin") {
      if ((this.avant -= d * this.frequence) > 0) return;
      const p = chercher(); if (!p) this.avant = 400; else if ("aire" in p) this.poserEmbuscade(p); else this.poser(p);
      return;
    }
    const a = this.auto; if (a) { const v = a.voiture; this.x = v.x; this.y = v.y; this.z = v.z; this.cap = v.cap; this.vit = v.vitesse; this.tour = a.tour; this.freine = a.freine; }
    const g = this.guetteurs, loin = Math.hypot(j.x - this.x, j.z - this.z);
    if (this.etat === "poste") {
      const p = this.poste!;
      if (Math.hypot(j.x - g.x, j.z - g.z) > 1500) { this.finir(); return; }
      this.trace.suivre(j.x, j.y, j.z, this.trace.S - VUE - 20);
      // Mesuré à l'approche, et retenu au plus fort ; intercepté au passage devant la voiture.
      const le = (j.x - p.x) * p.tx + (j.z - p.z) * p.tz, la = Math.abs((j.z - p.z) * p.tx - (j.x - p.x) * p.tz), k = j.vitesse * 3.6;
      // Jugé sur la limite de l'endroit où il roule, pas sur celle, parfois plus basse, qui commence avant la voiture.
      if (le < -160 || le > 5 || la > p.demi) this.mesure = 0; else { const l = limite({ ...p, s: p.s + le * p.sens }); if (!this.mesure || k - l > this.mesure - this.limite) { this.mesure = k; this.limite = l; } }
      const vite = Boolean(sanctionner(this.mesure, this.limite)) && vitesseRetenue(this.mesure) - this.limite >= SEUIL;
      if (!franchit(p, ax, az, j.x, j.z, j.y) || (!vite && !this.fautes.length)) return;
      if (!vite) this.mesure = 0;
      this.lancer(w); return;
    }
    if (this.etat === "guet") {
      // Prévenue par radio, l'équipe de l'aire part assez tôt pour rouler à l'allure du joueur quand il arrive à sa hauteur.
      this.t += dt; this.trace.suivre(j.x, j.y, j.z, this.trace.S - 60); this.proche = Math.min(this.proche, loin); if (this.t > 240 || loin > this.proche + 350) { this.finir(); return; }
      if (!w || (this.guette -= dt) > 0) return; this.guette = 0.2; const p = (this.pret ??= new Poursuivant(this.fiche!, this.x, this.z, this.y, this.cap, w)), e = p.elan(Math.min(j.vitesse, p.vmax * 0.9)), marge = 25 + j.vitesse * 0.4;
      const s = Math.sin(this.cap), c = Math.cos(this.cap), avant = (this.x - j.x) * s - (this.z - j.z) * c; if (avant < 0) { if (loin > 60) this.finir(); return; }
      if (loin < Math.max(70, j.vitesse * (e.t + REACTION) - e.d - marge)) { this.trace.prolonger(w.suite?.(loin + 200) ?? []); if (this.trace.fin - this.trace.S < loin * 0.9) return; this.etat = "poursuite"; this.t = 0; this.auto = this.chasse = p; p.partir(this.trace, "elance"); }
      return;
    }
    if (this.etat === "repart") { this.t += dt; if (loin > 130 || this.t > 90) this.finir(); return; }
    if (this.etat === "epave") { this.t += dt; if (loin > 400) this.finir(); return; }
    if (this.enFuite) this.duree += dt;
    this.trace.suivre(j.x, j.y, j.z, (a?.s ?? this.trace.S) - 30);
    if (this.etat === "controle" || this.etat === "attente") {
      this.t += dt;
      // Bouger interrompt le contrôle : il reprend du début à l'arrêt suivant. Partir pour de bon, c'est refuser d'obtempérer.
      if (Math.hypot(j.x - this.ax, j.z - this.az) > 2 || j.vitesse > 1.5) { this.etat = "poursuite"; this.immobile = 0; this.arrete = true; this.evenements.push("bouge"); }
      return;
    }
    if (!a) { if (w) this.demarrer(w); return; }
    const reste = Math.abs(this.trace.S - a.s), elance = a.manoeuvre === "elance";
    if (this.ordre < 0) { if (!elance) this.t += dt; if (!elance && ((Math.min(reste, loin) < 55 && this.vit > 8) || this.t > 6)) { this.ordre = 0; this.evenements.push("ordre"); } }
    else if (this.vj > 8) this.ordre += dt;
    if (!this.refus && (this.ordre > LAISSER || (this.arrete && Math.hypot(j.x - this.ax, j.z - this.az) > 26))) { this.refus = true; this.evenements.push("refus"); }
    a.intercepter = this.refus && loin < 120;
    // Accidentée, elle continue tant qu'elle roule. Hors service ou coincée, la plaque est relevée.
    if (a.horsService || a.coincee) { this.refus ||= this.ordre > FUIT; this.etat = "epave"; this.t = 0; this.evenements.push("panne"); return; }
    if (loin > SEMEE && cache(j, this.x, this.z, this.y)) { this.refus ||= this.ordre > FUIT; this.evenements.push("perdu"); this.finir(); return; }
    this.immobile = this.vj < 0.6 ? this.immobile + dt : 0;
    if (this.ordre >= 0 && this.immobile > 0.8 && this.vit < 0.5 && loin < a.portee) { this.etat = "controle"; this.t = 0; this.ax = j.x; this.az = j.z; }
  }
  /** Fait rouler la voiture ; à appeler aussi souvent que la circulation. */
  rouler(dt: number, j: Joueur, w: MondePolice) { const a = this.auto; if (a && (this.etat === "poursuite" || a.voiture.vitesse > 0.3 || a.voiture.chute)) a.rouler(dt, this.trace, j, w); }
  /** L'agent est à la portière : la fenêtre s'ouvre. */
  arriver() { if (this.etat === "controle" && this.vj < 0.6) { this.etat = "attente"; this.evenements.push("fenetre"); } }
}
