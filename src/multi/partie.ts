// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Multijoueur (bêta) : une partie entre quelques joueurs, sans serveur. Chacun est maître de sa voiture ; l'hôte ne tient que l'horloge et les réglages communs.
 * Le rôle d'hôte est un jeton numéroté : le plus grand numéro l'emporte, donc jamais deux hôtes longtemps, même après une coupure.
 */
import { plusRecente } from "../sauvegarde.ts";
import { lireGomme } from "./gomme.ts";
import { DRAPEAUX, ecrireEtat, lireEtat, type EtatVehicule } from "./etat.ts";
import { HorlogeCommune } from "./horloge.ts";
import { VehiculeDistant } from "./distant.ts";
import { COUPS_MAX, PILOTES_MAX, type ChocPilote, type Coup } from "./convoi.ts";
import type { Liaison } from "./liaison.ts";
import type { Corps } from "../physique/collisions.ts";

export const JOUEURS_MAX = 10;
/** Sans nouvelle de l'hôte (ms), un autre prend le jeton ; sans nouvelle d'un joueur, il est retiré. */
export const RELEVE = 1000, RETRAIT = 60_000;
export interface Presentation { nom: string; genre: "voiture" | "moto"; vehicule: string; couleur: number; mobile: boolean }
/** Réglages communs, fixés par l'hôte. */
export interface Salle { /** Circuit du jeu, région (`ID_REGION`), ou lieu réel (`mondeLieu`). */ monde: string; /** Nom du lieu réel. */ lieu?: string; /** Heure du jeu à l'instant `t` commun (ms), et heures écoulées par seconde. */ heure: number; t: number; cadence: number; pluie: boolean; /** Circulation commune et caractère des pilotes : clés des réglages du menu, « aucune » par défaut. */ pilotes?: string; conduite?: string; /** Adhérence des pneus imposée à tous, part de la gomme réelle ; absente : chacun la sienne. */ gomme?: number }
export interface Mobile { x: number; z: number; cap: number; vx: number; vz: number; w: number }
/** Un choc tel qu'il a eu lieu : point, normale vers celui qui l'encaisse, vitesse, et les deux véhicules juste avant. Chaque jeu en calcule l'effet lui-même. */
export interface ChocRecu { px: number; pz: number; nx: number; nz: number; vn: number; /** Instant commun du choc (ms). */ t: number; /** Celui qui annonce. */ lui: Mobile; /** Celui qui reçoit, vu par l'autre. */ moi: Mobile }
/** Ce qui change lentement : envoyé chaque seconde par la voie sûre, loin des positions. `bosses` : combien de chocs sur la carrosserie, pour repérer un manque. */
export interface Fiche { pneus: number; energie: number; degats: number; bosses: number }
export interface Bosse { x: number; z: number; nx: number; nz: number; force: number; vn: number }
export interface Casse { x: number; z: number; vx: number; vz: number; vitesse: number }
export interface Joueur { /** Ce qu'il peut encore envoyer : messages courants, et messages coûteux (véhicule à bâtir, carte à charger). */ jetons: number; lourds: number; compte: number; attente: Map<string, Record<string, unknown>>; id: string; p: Presentation | null; vuP?: Presentation; distant: VehiculeDistant | null; meilleur: number; dernier: number; tours: number; bosses: Bosse[]; vu: number; coupe: boolean; fiche: Fiche | null; ecarts: number }
export interface Reaction {
  gabarit(p: Presentation): Pick<Corps, "m" | "I" | "dl" | "dL" | "coin"> | null;
  salle(s: Salle, premiere: boolean): void;
  change(quoi: "arrivee" | "depart" | "hote" | "vehicule" | "tour" | "echec" | "coupure" | "retour", j: Joueur | null): void;
  choc(j: Joueur, c: ChocRecu): void;
  bosse(j: Joueur, b: Bosse): void; repare(j: Joueur): void; casse(c: Casse): void;
  /** L'hôte nous a sortis de la partie. */ renvoye?(): void;
  /** Versions différentes : la partie ne s'ouvre pas. `moi` : c'est notre jeu qui est en retard ; `j` : le joueur en cause. */ version?(moi: boolean, j: Joueur): void;
  /** Circulation reçue de l'hôte, et choc d'un joueur avec l'un des pilotes. */ convoi?(b: ArrayBuffer): void; chocPilote?(j: Joueur, c: ChocPilote): void;
  /** Tôle des pilotes : une bosse de plus, la liste entière venue de l'hôte, ou quelqu'un qui la demande. */ tolePilote?(j: Joueur, k: number, c: Coup): void; tolesPilotes?(l: Coup[][]): void; donnerToles?(id: string): void;
}

const cle = (v: unknown) => (typeof v === "string" && /^[a-z]{1,16}$/i.test(v) ? v : undefined);
const nb = (v: unknown, m: number, d = 0) => (typeof v === "number" && Number.isFinite(v) ? Math.max(-m, Math.min(m, v)) : d);
const objet = (o: unknown): Record<string, unknown> | null => (typeof o === "object" && o !== null && !Array.isArray(o) ? (o as Record<string, unknown>) : null);
/** Nom affiché : lettres, chiffres et espaces, quinze signes au plus. */
export const lireNom = (s: unknown) => (typeof s === "string" ? s.replace(/[^\p{L}\p{N} _.'-]/gu, "").trim().slice(0, 15) : "") || "Joueur";
function lirePresentation(o: unknown): Presentation | null {
  const p = objet(o); if (!p || typeof p.vehicule !== "string" || !/^[a-z0-9_]{1,40}$/i.test(p.vehicule)) return null;
  return { nom: lireNom(p.nom), genre: p.genre === "moto" ? "moto" : "voiture", vehicule: p.vehicule, couleur: Math.round(Math.abs(nb(p.couleur, 0xffffff))), mobile: p.mobile === true };
}
/** Lieu réel d'une partie : son point de départ suffit, chacun lit la même carte autour. L'origine des coordonnées en découle, donc la même pour tous. */
export const mondeLieu = (lat: number, lon: number) => `lieu_${lat.toFixed(4)}_${lon.toFixed(4)}`;
export function lireLieu(monde: string | undefined): { lat: number; lon: number } | null { const m = /^lieu_(-?\d{1,2}\.\d{4})_(-?\d{1,3}\.\d{4})$/.exec(monde ?? ""); return m ? { lat: Number(m[1]), lon: Number(m[2]) } : null; }
/** L'île, seule carte ouverte à plusieurs qui ne soit ni un circuit ni un lieu réel. */
export const GRANDE_CARTE = "azur";
export function lireSalle(o: unknown): Salle | null { const s = objet(o); return s && typeof s.monde === "string" && (s.monde === GRANDE_CARTE || /^reel-[a-z-]{1,24}$/.test(s.monde) || lireLieu(s.monde)) ? { monde: s.monde, lieu: typeof s.lieu === "string" ? s.lieu.replace(/[^\p{L}\p{N} ,.'’()-]/gu, "").slice(0, 40) : undefined, heure: Math.abs(nb(s.heure, 24)), t: nb(s.t, 1e13), cadence: Math.abs(nb(s.cadence, 0.1)), pluie: s.pluie === true, pilotes: cle(s.pilotes), conduite: cle(s.conduite), gomme: lireGomme(s.gomme) } : null; }
const lireMobile = (o: unknown): Mobile => { const m = objet(o) ?? {}; return { x: nb(m.x, 3e4), z: nb(m.z, 3e4), cap: nb(m.cap, 1e4), vx: nb(m.vx, 150), vz: nb(m.vz, 150), w: nb(m.w, 40) }; };
const lireBosse = (o: unknown): Bosse | null => { const b = objet(o); return b ? { x: nb(b.x, 8), z: nb(b.z, 12), nx: nb(b.nx, 1), nz: nb(b.nz, 1), force: Math.abs(nb(b.force, 3)), vn: Math.abs(nb(b.vn, 90)) } : null; };
const lireCoup = (o: unknown): Coup | null => { const b = objet(o); return b ? { x: nb(b.x, 8), z: nb(b.z, 12), nx: nb(b.nx, 1), nz: nb(b.nz, 1), vn: Math.abs(nb(b.vn, 90)) } : null; };
const lireBosses = (o: unknown): Bosse[] => (Array.isArray(o) ? o.slice(-40).map(lireBosse).filter((b) => b !== null) : []);
const lireCasse = (o: unknown): Casse | null => { const c = objet(o); return c && typeof c.x === "number" ? { x: nb(c.x, 3e4), z: nb(c.z, 3e4), vx: nb(c.vx, 120), vz: nb(c.vz, 120), vitesse: Math.abs(nb(c.vitesse, 120)) } : null; };
const PING = 2, PONG = 3, CONVOI = 4;
/** Au-delà de cinq, chacun écrit deux fois moins souvent : la prolongation tient largement ces 30 ms. */
const NOMBREUX = 5, ESPACE = 28;
/** Débit admis d'un joueur : réserve, puis regain par seconde. Un gros accident en demande une trentaine d'un coup. */
const JETONS = 150, REGAIN = 40, LOURDS = 5, REGAIN_LOURD = 0.5, COUTEUX = new Set(["moi", "salle", "tole", "tole?", "repare", "salle?", "toles", "toles?"]);
/** Saut admis du numéro de jeton : au-delà, ce n'est pas une relève, c'est quelqu'un qui veut le garder pour toujours. */
const SAUT_JETON = 5, JETON_MAX = 1e6, /* onze heures d'abus pour y arriver, et loin du plafond */ JETON_ENTREE = 1e5, CASSES_MAX = 400;

export class PartieMulti {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly joueurs = new Map<string, Joueur>(); readonly horloge: HorlogeCommune;
  hote: string | null; numero = 0; salle: Salle | null = null;
  /** Version du jeu, vide dans les essais qui ne la comparent pas. */ private version: string;
  private l: Liaison; private r: Reaction; private moi: Presentation; private locale: () => number;
  private casses: Casse[] = []; private bosses: Bosse[] = []; private meilleur = 0; private tours = 0; private dernier = 0;
  private exclus = new Set<string>(); /** Partis d'eux-mêmes : muets jusqu'à une nouvelle liaison, sinon un aller-retour leur rendrait du débit. */ private partis = new Set<string>(); private pings: number[] = []; private etat: EtatVehicule | null = null; private absent = false; private dernierPing = -1e9; private rappel = -1e9; private dernierLent = -1e9; private dernierEnvoi = -1e9; private dernierTic = Infinity; private vuHote: number; private finie = false;
  constructor(l: Liaison, moi: Presentation, r: Reaction, salle: Salle | null, locale: () => number = () => performance.now(), version = "") {
    this.version = version;
    this.l = l; this.r = r; this.moi = moi; this.locale = locale; this.horloge = new HorlogeCommune(locale); this.salle = salle; this.hote = salle ? l.moi : null; this.numero = salle ? 1 : 0; this.vuHote = locale();
    if (salle) this.horloge.devenirReference();
    l.arrivee = (id) => this.arriver(id); l.depart = (id) => this.couper(id); l.recuFiable = (id, o) => this.lire(id, o); l.recuRapide = (id, b) => this.lireRapide(id, b); l.echec = () => this.r.change("echec", null);
  }
  get estHote() { return this.hote === this.l.moi; }
  get ids() { return [this.l.moi, ...this.joueurs.keys()]; }
  get id() { return this.l.moi; }
  private joueur(id: string): Joueur { let j = this.joueurs.get(id); if (!j) this.joueurs.set(id, (j = { jetons: JETONS, lourds: LOURDS, compte: this.locale(), attente: new Map(), id, p: null, distant: null, meilleur: 0, dernier: 0, tours: 0, bosses: [], vu: this.locale(), coupe: false, fiche: null, ecarts: 0 })); return j; }

  private arriver(id: string) {
    this.partis.delete(id);
    if (!this.accepter(id)) return;
    const j = this.joueur(id); if (j.coupe) { j.coupe = false; j.vu = this.locale(); this.r.change("retour", j); }
    this.l.fiable({ g: "moi", v: this.version, p: this.moi, bosses: this.bosses, meilleur: this.meilleur, dernier: this.dernier, tours: this.tours }, id);
    if (this.estHote) this.donnerSalle(id);
  }
  private donnerSalle(id: string) { this.l.fiable({ g: "salle", v: this.version, n: this.numero, s: this.salle, casses: this.casses }, id); }
  /** Même version chez tous : la physique et les messages en dépendent. Un jeu d'avant la 0.1.81 ne dit pas la sienne, il est en retard. */
  private memeVersion(v: unknown, j: Joueur): boolean {
    if (!this.version || v === this.version) return true; const sienne = typeof v === "string" && /^\d{1,3}(\.\d{1,4}){2}$/.test(v) ? v : "0.0.0";
    this.r.version?.(plusRecente(sienne, this.version), j); return false;
  }
  /** Liaison perdue : chacun continue chez soi, sa place et ses temps l'attendent jusqu'à `RETRAIT`. */
  private couper(id: string) { const j = this.joueurs.get(id); if (!j) return; if (!j.p) { this.joueurs.delete(id); return; } j.coupe = true; this.r.change("coupure", j); }
  /** Une place, quitte à céder celle du plus ancien des absents. */
  private accepter(id: string): boolean {
    if (this.exclus.has(id) || this.partis.has(id)) return false;
    if (this.joueurs.has(id) || this.joueurs.size < JOUEURS_MAX - 1) return true;
    const c = [...this.joueurs.values()].filter((j) => j.coupe).sort((a, b) => a.vu - b.vu)[0]; if (!c) return false; this.partir(c.id); return true;
  }
  /** L'hôte renvoie quelqu'un : tous cessent de l'entendre, et son jeu quitte la partie. */
  renvoyer(id: string) { if (!this.estHote || !this.joueurs.has(id)) return; this.l.fiable({ g: "exclu", id }); this.exclure(id); }
  /** Ne plus voir ni entendre quelqu'un, chez soi seulement. */
  exclure(id: string) { this.exclus.add(id); this.partir(id); }
  private partir(id: string) {
    const j = this.joueurs.get(id); if (!j) return; this.joueurs.delete(id);
    if (id === this.hote) this.elire();
    this.r.change("depart", j);
  }
  /** Le même choix se fait chez tous sans se parler : ordinateur avant téléphone, joueur présent avant absent, puis l'identifiant. */
  private candidat(): string {
    const t = this.horloge.maintenant(), note = (id: string) => { if (id === this.l.moi) return (this.absent ? 2 : 0) + (this.moi.mobile ? 1 : 0); const j = this.joueurs.get(id)!; return (j.distant?.absent(t) ?? true ? 2 : 0) + (j.p?.mobile ? 1 : 0); };
    return this.ids.filter((id) => id !== this.hote || this.ids.length === 1).sort((a, b) => note(a) - note(b) || (a < b ? -1 : 1))[0] ?? this.l.moi;
  }
  private elire() {
    if (!this.salle) return; // pas encore entré
    const c = this.candidat(); this.vuHote = this.locale();
    if (c === this.l.moi) { this.numero++; this.prendre(this.l.moi); this.l.fiable({ g: "hote", n: this.numero, h: this.l.moi }); }
  }
  private prendre(id: string) {
    if (id === this.hote) return; this.hote = id; this.vuHote = this.locale(); if (this.estHote) this.horloge.devenirReference(); else { this.horloge.changerReference(); this.dernierPing = -1e9; }
    this.r.change("hote", this.joueurs.get(id) ?? null);
  }

  private lire(id: string, o: unknown) {
    const m = objet(o); if (!m || this.finie) return; if (m.g === "adieu") { if (this.joueurs.has(id)) { this.partis.add(id); this.partir(id); } return; } if (!this.accepter(id)) return;
    const j = this.joueur(id); j.vu = this.locale(); this.crediter(j); if (j.jetons < 1) return; j.jetons--;
    // Trop de demandes coûteuses : la dernière de chaque sorte attend son tour, les précédentes ne valent plus.
    if (typeof m.g === "string" && COUTEUX.has(m.g)) { if (j.lourds < 1) { j.attente.set(m.g, m); return; } j.lourds--; j.attente.delete(m.g); }
    this.traiter(id, j, m);
  }
  private crediter(j: Joueur) { const t = this.locale(), d = Math.max(0, t - j.compte) / 1000; j.compte = t; j.jetons = Math.min(JETONS, j.jetons + d * REGAIN); j.lourds = Math.min(LOURDS, j.lourds + d * REGAIN_LOURD); }
  /** Un choc annoncé doit pouvoir avoir eu lieu : les deux véhicules au point de contact, le nôtre là où il est, une vitesse qui vient des leurs. */
  private plausible(j: Joueur, c: ChocRecu): boolean {
    const e = this.etat, l = j.distant?.etat, t = this.horloge.maintenant(); if (!e || !l || c.t > t + 500 || c.t < t - RETRAIT) return false;
    const loin = (a: Mobile, x: number, z: number) => Math.hypot(a.x - x, a.z - z), rel = Math.hypot(c.lui.vx - c.moi.vx, c.lui.vz - c.moi.vz) + (Math.abs(c.lui.w) + Math.abs(c.moi.w)) * 4, n = Math.hypot(c.nx, c.nz);
    return n > 0.9 && n < 1.1 && loin(c.moi, c.px, c.pz) < 6 && loin(c.lui, c.px, c.pz) < 6 && c.vn <= rel + 3 && loin(c.moi, e.x, e.z) < 15 + Math.hypot(e.vx, e.vz) && loin(c.lui, l.x, l.z) < 15 + Math.hypot(l.vx, l.vz) && Math.hypot(c.moi.vx - e.vx, c.moi.vz - e.vz) < 40;
  }
  private traiter(id: string, j: Joueur, m: Record<string, unknown>) {
    if (m.g === "moi") {
      // L'hôte tient la porte ; un invité a déjà comparé avec lui.
      if (this.estHote && !j.p && !this.memeVersion(m.v, j)) { this.renvoyer(id); return; }
      const p = lirePresentation(m.p), g = p && this.r.gabarit(p); if (!p || !g) return; const nouveau = !j.p, etat = j.distant?.etat ?? null;
      j.p = p; j.distant = new VehiculeDistant(g); j.distant.etat = etat; const autre = nouveau || JSON.stringify(p) !== JSON.stringify(j.vuP); j.vuP = p; if (autre) j.bosses = [];
      if (nouveau) { j.meilleur = Math.abs(nb(m.meilleur, 1e5)); j.dernier = Math.abs(nb(m.dernier, 1e5)); j.tours = Math.abs(nb(m.tours, 1e4)); }
      this.r.change(nouveau ? "arrivee" : "vehicule", j); this.accorder(j, lireBosses(m.bosses));
    } else if (m.g === "salle") {
      const s = lireSalle(m.s), n = nb(m.n, 1e12); if (!s || n < this.numero || n > (this.salle ? Math.min(JETON_MAX, this.numero + SAUT_JETON) : JETON_ENTREE) || (n === this.numero && this.hote !== null && id !== this.hote && id > this.hote)) return;
      if (this.salle === null && !this.memeVersion(m.v, j)) return;
      const premiere = this.salle === null || this.salle.monde !== s.monde; this.numero = n; if (premiere) this.casses = []; this.salle = s; this.prendre(id); this.r.salle(s, premiere);
      if (Array.isArray(m.casses)) for (const q of m.casses.slice(-200)) { const c = lireCasse(q); if (c) this.briser(c); }
    } else if (m.g === "salle?") { if (this.estHote) this.donnerSalle(id);
    } else if (m.g === "hote" && this.salle && typeof m.h === "string") {
      const n = nb(m.n, 1e12), h = m.h; if (n < this.numero || n > Math.min(JETON_MAX, this.numero + SAUT_JETON) || !this.ids.includes(h) || (n === this.numero && this.hote !== null && h >= this.hote)) return;
      if (j.lourds < 1) return; j.lourds--; // le rappel suivant le redira
      this.numero = n; this.prendre(h);
    } else if (m.g === "exclu" && typeof m.id === "string") {
      if (id !== this.hote) return; if (m.id === this.l.moi) this.r.renvoye?.(); else if (this.joueurs.has(m.id)) this.exclure(m.id);
    } else if (m.g === "choc" && j.distant) {
      const c: ChocRecu = { lui: lireMobile(m.lui), moi: lireMobile(m.moi), px: nb(m.px, 3e4), pz: nb(m.pz, 3e4), nx: nb(m.nx, 1), nz: nb(m.nz, 1), vn: Math.abs(nb(m.vn, 90)), t: nb(m.t, 1e13) };
      if (this.plausible(j, c) && j.distant.annoncer(this.horloge.maintenant())) this.r.choc(j, c);
    } else if (m.g === "chocp" && j.distant) {
      const c: ChocPilote = { k: Math.floor(Math.abs(nb(m.k, 100, 100))), lui: lireMobile(m.lui), moi: lireMobile(m.moi), px: nb(m.px, 3e4), pz: nb(m.pz, 3e4), nx: nb(m.nx, 1), nz: nb(m.nz, 1), vn: Math.abs(nb(m.vn, 90)), t: nb(m.t, 1e13) };
      const l = j.distant.etat, n = Math.hypot(c.nx, c.nz), loin = (a: Mobile) => Math.hypot(a.x - c.px, a.z - c.pz); if (l && n > 0.9 && n < 1.1 && loin(c.moi) < 7 && loin(c.lui) < 7 && Math.hypot(c.lui.x - l.x, c.lui.z - l.z) < 15 + Math.hypot(l.vx, l.vz) && c.vn <= Math.hypot(c.lui.vx - c.moi.vx, c.lui.vz - c.moi.vz) + (Math.abs(c.lui.w) + Math.abs(c.moi.w)) * 4 + 3) this.r.chocPilote?.(j, c);
    } else if (m.g === "tolep") { const c = lireCoup(m.c), k = Math.floor(Math.abs(nb(m.k, PILOTES_MAX - 1))); if (c) this.r.tolePilote?.(j, k, c);
    } else if (m.g === "toles?") { if (this.estHote) this.r.donnerToles?.(id);
    } else if (m.g === "toles") { if (id === this.hote && Array.isArray(m.l)) this.r.tolesPilotes?.(m.l.slice(0, PILOTES_MAX).map((q) => (Array.isArray(q) ? q.slice(-COUPS_MAX).map(lireCoup).filter((c) => c !== null) : [])));
    } else if (m.g === "lent") {
      const f = objet(m.f); if (!f) return; const u = (v: unknown) => Math.min(1, Math.abs(nb(v, 1))); j.fiche = { pneus: u(f.pneus), energie: u(f.energie), degats: u(f.degats), bosses: Math.abs(nb(f.bosses, 40)) };
      // Carrosserie différente de la sienne depuis deux relevés : on lui redemande la liste entière.
      if (j.fiche.bosses !== j.bosses.length) { if (++j.ecarts > 1) { j.ecarts = 0; this.l.fiable({ g: "tole?" }, id); } } else j.ecarts = 0;
    } else if (m.g === "tole?") this.l.fiable({ g: "tole", l: this.bosses }, id);
    else if (m.g === "tole") this.accorder(j, lireBosses(m.l));
    else if (m.g === "bosse") { const b = lireBosse(m.b); if (b) { j.bosses.push(b); if (j.bosses.length > 40) j.bosses.shift(); this.r.bosse(j, b); } }
    else if (m.g === "repare") { j.bosses = []; this.r.repare(j); }
    else if (m.g === "casse") { const c = lireCasse(m.c); if (c) this.briser(c); }
    else if (m.g === "tour") { const t = Math.abs(nb(m.t, 1e5)); if (t > 5) { j.dernier = t; j.tours++; if (m.valable === true && (!j.meilleur || t < j.meilleur)) j.meilleur = t; this.r.change("tour", j); } }
  }
  /** Carrosserie d'un joueur ramenée à la sienne : seuls les chocs manquants s'ajoutent. */
  private accorder(j: Joueur, l: Bosse[]) {
    const n = j.bosses.length, suite = n <= l.length && j.bosses.every((b, i) => b.x === l[i].x && b.z === l[i].z && b.force === l[i].force); if (!suite) this.r.repare(j);
    j.bosses = l; for (const b of suite ? l.slice(n) : l) this.r.bosse(j, b);
  }
  private lireRapide(id: string, b: ArrayBuffer) {
    const j = this.joueurs.get(id); if (!j || this.finie || b.byteLength < 1) return; const d = new DataView(b), g = d.getUint8(0);
    if (g === PING && b.byteLength === 9) { const r = new ArrayBuffer(17), w = new DataView(r); w.setUint8(0, PONG); w.setFloat64(1, d.getFloat64(1, true), true); w.setFloat64(9, this.horloge.maintenant(), true); this.l.rapide(r, id); return; }
    if (g === PONG && b.byteLength === 17) { const envoi = d.getFloat64(1, true), k = this.pings.indexOf(envoi); if (id === this.hote && k >= 0) { this.pings.splice(k, 1); this.vuHote = this.locale(); this.horloge.repondre(envoi, d.getFloat64(9, true)); } return; }
    if (g === CONVOI) { if (id === this.hote && this.horloge.reglee) this.r.convoi?.(b); return; }
    const e = lireEtat(b); if (!e || !j.distant || !this.horloge.reglee) return; const t = this.horloge.maintenant();
    if (e.t > t + 500 || e.t < t - 5000) return; // horloge pas encore calée chez l'un des deux
    j.vu = this.locale(); if (id === this.hote && !(e.drapeaux & DRAPEAUX.absent)) this.vuHote = j.vu; j.distant.recevoir(e, t);
  }

  /** À chaque image : envoie son état, entretient l'horloge, surveille l'hôte. */
  tic(etat: EtatVehicule | null, lent: Omit<Fiche, "bosses"> | null = null) {
    if (this.finie) return; if (etat) this.etat = etat; const t = this.locale(), trou = t - this.dernierTic; this.dernierTic = t;
    // Notre propre jeu s'est figé (chargement, onglet caché) : ce silence-là n'est pas celui de l'hôte.
    if (trou > 250) this.vuHote += trou;
    if (etat && this.horloge.reglee && (this.joueurs.size < NOMBREUX || t - this.dernierEnvoi >= ESPACE) && (this.dernierEnvoi = t) !== null) this.l.rapide(ecrireEtat(this.absent ? { ...etat, drapeaux: etat.drapeaux | DRAPEAUX.absent } : etat));
    if (lent && t - this.dernierLent > 1000) { this.dernierLent = t; this.l.fiable({ g: "lent", f: { ...lent, bosses: this.bosses.length } }); }
    if (t - this.dernierPing > 700) this.sonder(); // d'ordinaire, `sonder` est appelé plus souvent, hors de l'image
    // Entré pendant que le jeton changeait de main : personne ne nous a donné la salle, on la redemande.
    if (!this.salle && t - this.rappel > 2500) { this.rappel = t; this.l.fiable({ g: "salle?" }); }
    // Rappel régulier : après une coupure, l'ancien hôte apprend ainsi que le jeton a changé de main.
    if (this.estHote && t - this.rappel > 2000) { this.rappel = t; this.l.fiable({ g: "hote", n: this.numero, h: this.l.moi }); }
    if (this.salle && this.hote && !this.estHote && t - this.vuHote > RELEVE + (this.candidat() === this.l.moi ? 0 : 400)) this.elire();
    for (const j of [...this.joueurs.values()]) {
      if (t - j.vu > RETRAIT) { this.partir(j.id); continue; } if (!j.attente.size) continue;
      this.crediter(j); if (j.lourds < 1) continue; const [g, m] = j.attente.entries().next().value!; j.lourds--; j.attente.delete(g); this.traiter(j.id, j, m);
    }
  }
  /** Demande l'heure à l'hôte. À appeler à des moments quelconques de l'image, une dizaine de fois par seconde : quelques demandes tombent quand les deux jeux sont libres, et ce sont elles qui comptent. */
  sonder() {
    if (this.finie || !this.hote || this.estHote) return; const t = this.locale(), b = new ArrayBuffer(9), d = new DataView(b); this.dernierPing = t; this.pings.push(t); if (this.pings.length > 60) this.pings.shift(); d.setUint8(0, PING); d.setFloat64(1, t, true); this.l.rapide(b, this.hote);
  }
  /** Pause, menu ou onglet caché : les autres continuent, et l'hôte passe la main tout de suite. */
  absenter(v: boolean) {
    if (v === this.absent) return; this.absent = v; if (!v || !this.estHote || !this.joueurs.size) return;
    const c = this.candidat(), t = this.horloge.maintenant(); if (c === this.l.moi || (this.joueurs.get(c)?.distant?.absent(t) ?? true)) return;
    this.numero++; this.l.fiable({ g: "hote", n: this.numero, h: c }); this.prendre(c);
  }
  get estAbsent() { return this.absent; }
  /** L'hôte a emmené la partie ailleurs ; figé par le chargement, il avait pu perdre le jeton : arrivé, il le reprend. */
  reprendre() { if (this.finie || this.estHote || !this.salle || this.absent) return; this.numero++; this.prendre(this.l.moi); this.l.fiable({ g: "hote", n: this.numero, h: this.l.moi }); }
  presenter(p: Presentation) { this.moi = p; this.bosses = []; this.l.fiable({ g: "moi", p, bosses: [], meilleur: this.meilleur, dernier: this.dernier, tours: this.tours }); }
  reglerSalle(s: Salle) { if (this.salle?.monde !== s.monde) this.casses = []; this.salle = s; if (this.estHote) this.l.fiable({ g: "salle", n: this.numero, s, casses: [] }); }
  annoncerChoc(j: Joueur, c: ChocRecu) { this.l.fiable({ g: "choc", ...c }, j.id); }
  /** L'hôte en refait le calcul : la poussée qu'il garde vaut pour tous. */
  annoncerChocPilote(c: ChocPilote) { this.l.fiable({ g: "chocp", ...c }); }
  annoncerTole(k: number, c: Coup) { this.l.fiable({ g: "tolep", k, c }); }
  demanderToles() { if (this.hote && !this.estHote) this.l.fiable({ g: "toles?" }, this.hote); }
  donnerToles(l: Coup[][], id: string) { if (this.estHote) this.l.fiable({ g: "toles", l }, id); }
  envoyerConvoi(b: ArrayBuffer) { if (this.estHote && !this.finie && this.horloge.reglee) this.l.rapide(b); }
  annoncerBosse(b: Bosse) { this.bosses.push(b); if (this.bosses.length > 40) this.bosses.shift(); this.l.fiable({ g: "bosse", b }); }
  annoncerReparation() { if (!this.bosses.length) return; this.bosses = []; this.l.fiable({ g: "repare" }); }
  /** Tout ce qui est à terre, à recoucher sur une carte qui vient d'arriver. */
  get aTerre(): readonly Casse[] { return this.casses; }
  annoncerCasse(c: Casse) { if (this.noterCasse(c)) this.l.fiable({ g: "casse", c }); }
  annoncerTour(t: number, valable: boolean) { this.tours++; this.dernier = t; if (valable && (!this.meilleur || t < this.meilleur)) this.meilleur = t; this.l.fiable({ g: "tour", t, valable }); }
  get mesTemps() { return { meilleur: this.meilleur, dernier: this.dernier, tours: this.tours }; }
  private noterCasse(c: Casse) { if (this.casses.length >= CASSES_MAX || this.casses.some((q) => Math.hypot(q.x - c.x, q.z - c.z) < 0.3)) return false; this.casses.push(c); return true; }
  private briser(c: Casse) { if (this.noterCasse(c)) this.r.casse(c); }
  quitter() { if (this.finie) return; this.l.fiable({ g: "adieu" }); this.finie = true; this.l.quitter(); this.joueurs.clear(); }
}
