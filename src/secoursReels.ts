// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Secours réels : ce qui se passe après l'accident d'un usager. Trois paliers : il se range et repart, une dépanneuse vient chercher l'épave, ou la
 * scène complète. Sans rendu ni DOM. Le chemin des dépanneuses est donné par `secoursChemins.ts`, leur image par `vieSecoursReels.ts`.
 */
import type { Corps } from "./physique/collisions.ts";
import type { Blessure } from "./blessures.ts";
import type { Usager } from "./trafic.ts";

export type Palier = "leger" | "moyen" | "lourd";
/** Qui peut venir. `patrouille` : fourgon de l'exploitant d'autoroute, premier sur place et dernier parti. */
export type Service = "police" | "pompiers" | "ambulance" | "depanneuse" | "voirie" | "patrouille";

/** Feux et sirène d'un véhicule de secours : sirène pendant le trajet vers l'accident seulement, gyrophares seuls une fois arrêté. Dépanneuse, voirie et patrouille d'autoroute : feux orange, jamais de sirène. */
export function signaux(s: Service, versAccident: boolean, vitesse: number): { feux: "bleu" | "orange"; sirene: boolean } {
  const orange = s === "depanneuse" || s === "voirie" || s === "patrouille"; return { feux: orange ? "orange" : "bleu", sirene: !orange && versAccident && vitesse > 0.5 };
}

/** Gravité d'un accident. L'état du conducteur décide des secours ; la tôle, l'angle et l'immobilité, de la dépanneuse. `choc` : vitesse encaissée la plus forte, m/s, seul indice si l'état du conducteur n'est pas connu. `travers` : angle avec la route, rad. */
export function gravite(e: { choc: number; immobile: boolean; renverse: boolean; deuxRoues: boolean; travers: number; blessure?: Blessure }): Palier {
  if (e.renverse || (e.blessure ? e.blessure === "serieuse" || e.blessure === "grave" : e.choc > 17)) return "lourd";
  return e.immobile || e.deuxRoues || e.choc > 9 || Math.abs(e.travers) > 0.9 ? "moyen" : "leger";
}

/**
 * Qui vient. Accident lourd sur route : police, pompiers ou ambulance, une dépanneuse par épave, puis la voirie qui nettoie.
 * Pompiers s'il y a le feu ou une fuite, sinon pompiers ou ambulance, jamais les deux. Deux voitures de police dès trois épaves.
 * Autoroute : la patrouille de l'exploitant d'abord, et c'est elle qui nettoie. Circuit : ni police ni pompiers ni voirie, une ambulance si c'est violent, deux si plusieurs véhicules le sont.
 */
export function intervenants(p: Palier, o: { circuit: boolean; feu: boolean; epaves: number; /** Véhicules violemment touchés. */ lourds?: number; autoroute?: boolean }, alea: () => number): Service[] {
  if (p === "leger") return [];
  const plateaux = Array<Service>(Math.max(1, o.epaves)).fill("depanneuse"), patrouille: Service[] = o.autoroute && !o.circuit ? ["patrouille"] : [];
  if (p === "moyen") return [...patrouille, ...plateaux];
  if (o.circuit) return [...Array<Service>((o.lourds ?? 1) > 1 ? 2 : 1).fill("ambulance"), ...plateaux];
  const premiers: Service[] = ["police", o.feu || alea() < 0.5 ? "pompiers" : "ambulance"]; if (alea() < 0.5) premiers.reverse(); if (o.epaves > 2) premiers.push("police");
  return [...patrouille, ...premiers, ...plateaux, ...(o.autoroute ? [] : ["voirie" as const])];
}

/** Arrivée de la première dépanneuse, s après l'accident : deux à trois minutes, selon la distance de sa base (m). */
export const DELAI = [120, 180] as const;
export const delaiDepanneuse = (base: number, x: number) => Math.min(DELAI[1], Math.max(DELAI[0], 60 + base / 14 + 30 * x));
/** Sur circuit elles attendent tout près, aux voies d'accès : la première arrive en une minute, la suivante peu après, s. */
export const DELAI_CIRCUIT = 60, SUIVANTE_CIRCUIT = 15;
/** Arrivée des premiers secours, s après l'accident, du plus tôt au plus tard. */
export const DELAIS = { patrouille: [35, 60], police: [45, 90], pompiers: [60, 120], ambulance: [60, 120] } as const;
/** Plus la base est loin (m), plus c'est long ; le reste est au hasard, si bien que l'ordre d'arrivée change. */
export const delaiService = (q: keyof typeof DELAIS, base: number, x: number) => DELAIS[q][0] + (DELAIS[q][1] - DELAIS[q][0]) * (0.5 * Math.min(1, base / 5000) + 0.5 * x);
/** Sur circuit, l'ambulance attend elle aussi au bord de la piste, s. */
export const AMBULANCE_CIRCUIT = 50;
/** Véhicules de secours en scène en même temps, au plus. */
export const PLAFOND = 4;
/** Dépanneuses au travail en même temps sur une scène ; les suivantes prennent le relais. */
export const PRESENTES = 2;
/** Distance du joueur le plus proche, m : au-delà de la première, seule l'horloge avance ; au-delà de la seconde, tout est nettoyé (jamais sur circuit). */
export const PRES = 1500, OUBLI = 5000;
/** Une scène ne dure jamais plus longtemps, quoi que fassent les joueurs, s. Sur route, on attend au plus `SURSIS` de plus que personne ne regarde. */
export const LIMITE = 600, SURSIS = 60;
/** Sur route, qui n'atteint pas l'accident dans ce délai y renonce : l'épave suit alors la règle ordinaire, s. */
const RENONCE = 75;
/** Reparti, mais coincé dans les bouchons : il ne reste pas plus longtemps, s. */
const ADIEU = 240;
/** Deux épaves à moins de cette distance font une seule scène, m. */
const RAYON_SCENE = 45;

// --- Chemin suivi, du départ de la dépanneuse à sa sortie

export interface PointChemin { x: number; z: number; y: number; cap: number; s: number; /** Allure permise, m/s. */ v: number; /** Du chemin au bord droit et au bord gauche de la chaussée, m. */ droite: number; gauche: number;
  /** Place sur le réseau, absente au milieu d'un carrefour. */ ou?: { route: number; sens: 1 | -1; s: number; fin: number; /** Abscisse du tronçon, sans égard au sens. */ a: number } }
/** `noeuds` : lignes où demander le passage. `bord` : on reste sur le chemin même à l'arrêt (bord de piste). */
export interface Chemin { pts: PointChemin[]; s: number; noeuds: { s: number; accorde: boolean; noeud: number }[]; bord: boolean; base: number; /** Chaussée d'autoroute : c'est la patrouille qui protège et nettoie. */ autoroute?: boolean }

const borne = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), tourner = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
function rang(c: Chemin, s: number) { const p = c.pts; let a = 0, b = p.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (p[m].s <= s) a = m; else b = m - 1; } return a; }
export function enChemin(c: Chemin, s: number, e = 0) {
  const i = rang(c, s), p = c.pts[i], q = c.pts[i + 1], t = borne((s - p.s) / Math.max(1e-6, q.s - p.s), 0, 1), cap = p.cap + tourner(q.cap - p.cap) * t;
  return { x: p.x + (q.x - p.x) * t + Math.cos(cap) * e, z: p.z + (q.z - p.z) * t + Math.sin(cap) * e, y: p.y + (q.y - p.y) * t, cap, v: Math.min(p.v, q.v), droite: p.droite, gauche: p.gauche };
}
/** Abscisse et écart à droite d'un point, cherchés entre deux abscisses. */
export function surChemin(c: Chemin, x: number, z: number, de = -Infinity, a = Infinity) {
  let m = Infinity, k = -1; for (let i = de > 0 ? rang(c, de) : 0; i < c.pts.length && c.pts[i].s <= a; i++) { const p = c.pts[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; k = i; } }
  if (k < 0) return null; const p = c.pts[k], dx = x - p.x, dz = z - p.z, sn = Math.sin(p.cap), cs = Math.cos(p.cap);
  return { s: p.s + dx * sn - dz * cs, e: dx * cs + dz * sn, loin: Math.sqrt(m), i: k, cap: p.cap, y: p.y };
}
const emprise = (b: { cap: number; dl: number; dL: number }, cap: number) => { const c = Math.abs(Math.cos(b.cap - cap)), s = Math.abs(Math.sin(b.cap - cap)); return { lat: b.dl * c + b.dL * s, lon: b.dL * c + b.dl * s }; };

// --- Monde vu par les secours

/** Joueur sur la chaussée : obstacle, et témoin dont on mesure la distance. */
export interface Temoin { x: number; z: number; y?: number; cap: number; vx: number; vz: number; dl: number; dL: number }
export interface Lieu {
  readonly circuit: boolean;
  usagers(): readonly Usager[];
  /** Distance de la base la plus proche, m ; absente : celle du chemin. */ base?(q: Service, x: number, z: number): number | undefined;
  /** Essence ou feu à cet endroit : ce sont les pompiers qui viennent. */ fuite?(x: number, z: number): boolean;
  /** Le joueur tient déjà ce rôle dans une mission : personne n'est envoyé en double. */ tenu?(q: Service): boolean;
  /** Chemin des secours par l'endroit de l'accident ; null si aucune route n'y mène. */
  chemin(o: Usager): Chemin | null;
  deuxRoues(o: Usager): boolean;
  /** Ni vélo ni engin hors gabarit : une dépanneuse peut l'emporter. */
  prenable(o: Usager): boolean;
  passer(c: Chemin, n: Chemin["noeuds"][number], camion: Usager, attente: number, sirene: boolean): boolean;
  /** Rien de dur à cet endroit. */
  solLibre(x: number, z: number, cap: number, dl: number, dL: number, y: number): boolean;
  /** L'usager reprend sa route d'ici. */
  reprendre(o: Usager, c: Chemin, s: number, e: number): boolean;
  /** L'épave est partie : sa place revient à la circulation. */
  retirer(o: Usager): void;
  /** Fluides et débris enlevés autour d'un point. */
  nettoyer(x: number, z: number, rayon: number): void;
}

/** Cotes de la dépanneuse : plateau derrière la cabine, hauteur de chargement. */
export const CAMION = { L: 8.6, l: 2.44, h: 2.75, m: 9500, plateau: 1.0, milieu: 1.2 } as const;
/** Cotes (m), masse (kg), et part de l'allure d'un porteur. */
export interface Cotes { nom: string; L: number; l: number; m: number; vite: number }
export const COTES: Record<Service, Cotes> = {
  depanneuse: { nom: "une dépanneuse", L: CAMION.L, l: CAMION.l, m: CAMION.m, vite: 1 }, police: { nom: "une voiture de police", L: 4.75, l: 1.9, m: 1750, vite: 1.25 }, ambulance: { nom: "une ambulance", L: 5.55, l: 2.07, m: 2850, vite: 1.15 },
  pompiers: { nom: "un camion de pompiers", L: 7.4, l: 2.5, m: 11200, vite: 1.05 }, voirie: { nom: "un camion de la voirie", L: 6.4, l: 2.3, m: 8000, vite: 1 }, patrouille: { nom: "un fourgon de patrouille", L: 5.55, l: 2.07, m: 2700, vite: 1.1 },
};
/** Bout arrière du plateau dans le repère du camion (z vers l'arrière) et pente : à plat, puis glissé et posé au sol. */
export const berceau = (p: number) => ({ z: CAMION.L / 2 + p, y: CAMION.plateau - (CAMION.plateau - 0.06) * p, pente: 0.39 * p });
const DLONG = CAMION.L / 2;
/** Au-delà de cette demi-longueur, le véhicule ne tient pas sur le plateau : il est tiré derrière. */
const TIENT = 3.05;
/** Écart pris par mètre roulé, au plus. */
const PENTE = 0.4;
/** Durée de chaque geste, s. `poste` : il protège, et ne part que quand tout est fini. */
const ETAPES = { plateau: 3, treuil: 10, arrime: 4, nettoie: 6, soigne: 50, balaie: 40, poste: Infinity } as const;
type Travail = keyof typeof ETAPES;
const DEBUT: Record<Service, Travail> = { depanneuse: "plateau", police: "poste", patrouille: "poste", pompiers: "soigne", ambulance: "soigne", voirie: "balaie" };
/** Place laissée devant l'épave par qui s'arrête en amont, puis entre deux véhicules ; recul de la patrouille d'autoroute ; longueur que prend une dépanneuse en aval, m. */
const ECART = 7, SERRE = 2.5, FLECHE = 55, AVAL_LIBRE = 26;
/** La circulation s'arrête quand un véhicule de secours est à cette distance, et laisse cette place libre de chaque côté de l'accident, m. */
const ANNONCE = 260, RESERVE = 34, RABAT = 14;

/** Véhicule de secours, dépanneuse ou autre. */
export interface Engin {
  readonly service: Service; readonly cotes: Cotes; /** Il n'a pas trouvé de place derrière l'accident : il se gare devant. */ aval: boolean;
  readonly corps: Usager; readonly chemin: Chemin; epave: Usager | null; scene: Scene;
  etat: "route" | "recule" | Travail | "repart";
  /** Sur la route ; sinon elle est encore loin et seule l'horloge la connaît. */ posee: boolean;
  echeance: number; s: number; e: number; t: number; vit: number; arret: number; eArret: number; attente: number; depuis: number; /** Secondes perdues à l'arrêt, qui s'effacent en roulant. */ lasse: number; /** Lasse d'attendre : elle remonte la file arrêtée devant l'accident. */ /** Où il recule pour laisser sortir qui est nez à nez avec lui. */ nez?: number; remonte: boolean;
  /** Le corps couvre aussi ce qu'elle tire : recul de son milieu, m. */ recul: number; partie: boolean;
  /** 0 à plat, 1 incliné. */ plateau: number;
  depart: { x: number; z: number; cap: number } | null;
}
interface Dossier { o: Usager; palier: Palier; t: number; etat: "constat" | "range" | "pause" | "attend" | "charge"; but: number; pause: number; camion: Engin | null; s: number }
export interface Scene { chemin: Chemin; x: number; z: number; y: number; horloge: number; delai: number; appels: number; palier: Palier; dossiers: Dossier[]; equipe: Service[]; triangle: Borne | null; /** Posés par qui protège la scène. */ cones: Borne[];
  /** Combien de chaque service ont été appelés ; qui soigne, tiré une fois pour toutes. */ venus: Partial<Record<Service, number>>; soins: "pompiers" | "ambulance" | null;
  /** Étendue des épaves sur le chemin et leur écart moyen, gardés après leur départ. */ amont: number; aval: number; e: number; /** Ligne où attendent ceux d'en face, sur le chemin. */ ligne?: number; /** Lignes tenues en ce moment, amont et aval. */ tenues?: [number, number]; /** Signalé au joueur. */ dit?: boolean;
  /** Route barrée d'un bord à l'autre : épaves qu'on tire une à une sur le côté droit, la plus lointaine d'abord. */ degage?: { o: Usager; de: { x: number; z: number; cap: number }; a: { x: number; z: number; cap: number }; t: number; duree: number }[] }
interface Borne { x: number; z: number; cap: number; y: number }

export class SecoursReels {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly lieu: Lieu; scenes: Scene[] = []; camions: Engin[] = [];
  /** Véhicules de secours en même temps : moins quand l'image est allégée. */ plafond: number = PLAFOND;
  private graine: number; private tic = 0; private rejets = new WeakSet<Usager>();
  constructor(lieu: Lieu, graine = 4211) { this.lieu = lieu; this.graine = graine; }
  private alea() { this.graine = (this.graine * 16807) % 2147483647; return this.graine / 2147483647; }

  /** Véhicules sur la route, à montrer et à heurter. */
  get posees() { return this.camions.filter((c) => c.posee); }
  get corps(): Usager[] { return this.posees.map((c) => c.corps); }
  /** Accidents à signaler sur la carte et au guidage : l'épave attend encore les secours. */
  get signales(): Scene[] { return this.scenes.filter((s) => s.horloge > 8 && s.dossiers.some((d) => d.palier !== "leger")); }
  /** Ceux qu'on entend venir, même pris dans une file ; coincé trop longtemps, il laisse la file s'écouler. */
  get sirenes(): Engin[] { return this.camions.filter((c) => c.posee && c.attente < 2.5 && c.arret - c.s > 25 && signaux(c.service, c.etat === "route", 1).sirene); }
  /** Ceux devant qui les usagers se rangent : sirènes, et dépanneuse ou voirie à l'approche quand la police ou la patrouille règle la circulation, ou qu'elles attendent depuis longtemps. */
  get prioritaires(): Engin[] { return this.camions.filter((c) => c.posee && c.attente < 20 && this.prioritaire(c)); }
  private prioritaire(c: Engin) { return c.etat === "route" && !this.lieu.circuit && (signaux(c.service, true, 1).sirene || (c.arret - c.s < 260 && (c.remonte || this.camions.some((q) => q.scene === c.scene && q.posee && q.etat === "poste")))); }
  /** Route à deux sens : quand l'un d'eux arrive, chacun attend à une ligne de part et d'autre de l'accident. La place se vide, il passe et se gare, puis la circulation reprend. Elle attend aussi tant que la dépanneuse manœuvre, charge et reprend sa voie. */
  private manoeuvre(c: Engin) { return c.service === "depanneuse" && c.etat !== "route" && (c.etat !== "repart" || (c.t < 20 && c.s < c.arret + 30)); }
  get lignes(): { route: number; s: number; marge: number; sens: 1 | -1 }[] {
    const l: ReturnType<SecoursReels["lignesDe"]> = []; for (const s of this.scenes) if (!this.lieu.circuit && !s.chemin.autoroute && this.camions.some((c) => c.scene === s && c.posee && (this.manoeuvre(c) || (this.prioritaire(c) && c.arret - c.s < ANNONCE && c.attente < 45)))) l.push(...this.lignesDe(s)); else s.tenues = undefined; return l;
  }
  private lignesDe(s: Scene) {
    // De quoi se garer et se rabattre, de chaque côté, autour de ceux qui sont déjà là.
    let amont = s.amont - RESERVE, aval = s.aval + RESERVE; for (const c of this.camions) if (c.scene === s && c.etat !== "repart" && !c.partie) { if (c.aval) aval = Math.max(aval, c.arret + c.cotes.L / 2 + RABAT); else amont = Math.min(amont, c.arret - c.cotes.L / 2 - RABAT); }
    // Et de la place pour ceux qui viendront se garer à la suite, devant l'accident.
    const ceux = (q: Service) => q === "police" || q === "pompiers" || q === "ambulance"; aval = Math.max(aval, s.aval + RESERVE + 13 * Math.max(0, s.equipe.filter(ceux).length - 1));
    // Une fois tenues, elles ne bougent plus : qui attendait à l'une ne se retrouve pas du mauvais côté.
    if (s.tenues) [amont, aval] = s.tenues; else s.tenues = [amont, aval];
    s.ligne = aval; const P = s.chemin.pts, l: { route: number; s: number; marge: number; sens: 1 | -1 }[] = [];
    for (const [x, sens, pas] of [[amont, 1, 1], [aval, -1, -1]] as const) { let i = rang(s.chemin, Math.max(0, x)); while (P[i] && !P[i].ou) i += pas; const o = P[i]?.ou; if (o) l.push({ route: o.route, s: o.a, marge: 0, sens: (o.sens * sens) as 1 | -1 }); }
    return l;
  }
  estElle(o: Usager) { return this.camions.some((c) => c.corps === o); }

  /** Option décochée ou carte quittée : chaque épave retrouve la règle ordinaire. */
  arreter() {
    for (const s of this.scenes) for (const d of s.dossiers) this.rendre(d.o);
    for (const c of this.camions) if (c.epave?.porte) this.lieu.retirer(c.epave);
    this.scenes = []; this.camions = [];
  }
  private rendre(o: Usager) { o.suivi = undefined; if (o.porte) this.lieu.retirer(o); }

  private static ecart(t: readonly Temoin[], x: number, z: number) { let m = Infinity; for (const j of t) m = Math.min(m, Math.hypot(j.x - x, j.z - z)); return m; }
  private static vu(t: readonly Temoin[], x: number, z: number) { return t.some((j) => { const dx = x - j.x, dz = z - j.z, d = Math.hypot(dx, dz); return d < 120 || (d < 420 && dx * Math.sin(j.cap) - dz * Math.cos(j.cap) > d * 0.4); }); }

  pas(dt: number, temoins: readonly Temoin[]) {
    if (dt <= 0) return;
    if ((this.tic -= dt) <= 0) { this.tic = 0.25; this.reperer(temoins); }
    for (const s of [...this.scenes]) this.vivre(s, dt, temoins);
    for (const c of [...this.camions]) if (c.posee) this.rouler(c, dt, temoins);
    this.camions = this.camions.filter((c) => !c.partie);
  }

  // --- Scènes

  private reperer(temoins: readonly Temoin[]) {
    const tous = this.lieu.usagers();
    for (const o of tous) {
      if (o.suivi || o.porte || !(o.libre > 2.5) || o.vol?.w || Math.hypot(o.vx, o.vz) > 0.1 || this.rejets.has(o)) { if (!o.libre) this.rejets.delete(o); continue; }
      if (SecoursReels.ecart(temoins, o.x, o.z) > PRES) continue;
      if (!this.lieu.prenable(o)) { this.rejets.add(o); continue; }
      // Même scène : même route, à la bonne hauteur le long de la pente ; la route du dessous ou du dessus a la sienne.
      let s = this.scenes.find((q) => { if (Math.hypot(q.x - o.x, q.z - o.z) >= RAYON_SCENE) return false; if (o.y === undefined) return true; const k = surChemin(q.chemin, o.x, o.z, q.chemin.s - 90, q.chemin.s + 90); return Math.abs((k?.y ?? q.y) - o.y) < 3; });
      let chemin = s?.chemin ?? this.lieu.chemin(o); const p = chemin && surChemin(chemin, o.x, o.z, chemin.s - 90, chemin.s + 90);
      if (!chemin || !p || p.loin > 22) { this.rejets.add(o); continue; }
      const palier = gravite({ choc: o.choc ?? 0, blessure: o.blessure, immobile: Boolean(o.immobile), renverse: Math.abs(Math.sin((o.vol?.roulis ?? 0) / 2)) > 0.4, deuxRoues: this.lieu.deuxRoues(o), travers: tourner(o.cap - p.cap) });
      if (!s) this.scenes.push((s = { chemin, x: o.x, z: o.z, y: o.y ?? p.y, horloge: o.libre, delai: this.lieu.circuit ? DELAI_CIRCUIT : delaiDepanneuse(chemin.base, this.alea()), appels: 0, palier, dossiers: [], equipe: [], triangle: null, cones: [], venus: {}, soins: null, amont: p.s, aval: p.s, e: p.e }));
      o.suivi = true; s.dossiers.push({ o, palier, t: 0, etat: "constat", but: 0, pause: 4 + 4 * this.alea(), camion: null, s: p.s });
      this.composer(s, palier);
    }
  }

  /** Gravité de la scène et qui doit venir : revu à chaque accidenté de plus, et quand un véhicule finalement ne repart pas. */
  private composer(s: Scene, palier: Palier) {
    const ordre: Palier[] = ["leger", "moyen", "lourd"]; if (ordre.indexOf(palier) > ordre.indexOf(s.palier)) s.palier = palier;
    if (s.palier === "lourd") s.soins ??= this.lieu.fuite?.(s.x, s.z) || this.alea() < 0.5 ? "pompiers" : "ambulance";
    const epaves = s.dossiers.filter((d) => d.palier !== "leger"); s.equipe = intervenants(s.palier, { circuit: this.lieu.circuit, autoroute: s.chemin.autoroute, feu: s.soins === "pompiers", epaves: epaves.length, lourds: epaves.filter((d) => d.palier === "lourd").length }, () => 0.9);
  }
  private vivre(s: Scene, dt: number, temoins: readonly Temoin[]) {
    s.horloge += dt; const loin = SecoursReels.ecart(temoins, s.x, s.z), circuit = this.lieu.circuit, pres = loin < PRES;
    if ((!circuit && loin > OUBLI) || (s.horloge > LIMITE && (circuit || s.horloge > LIMITE + SURSIS || !SecoursReels.vu(temoins, s.x, s.z)))) { this.nettoyerTout(s); return; }
    const tous = this.lieu.usagers();
    // Repris ailleurs par la circulation (carte rechargée, joueur reposé là) : plus rien à faire pour lui.
    s.dossiers = s.dossiers.filter((d) => { if (d.o.libre > 0 && tous.includes(d.o)) return true; d.o.suivi = undefined; if (d.camion) { d.camion.epave = null; if (d.camion.posee) this.partir(d.camion); else d.camion.partie = true; } return false; });
    for (const d of [...s.dossiers]) { d.t += dt; if (pres && d.palier === "leger") this.ranger(s, d, dt, temoins); }
    if (pres) this.degager(s, dt);
    this.etendre(s); this.convoquer(s); this.relever(s);
    if (!s.triangle && !s.cones.length && !s.chemin.autoroute && s.horloge > 9 && s.dossiers.some((d) => d.palier !== "leger")) this.poserTriangle(s);
    for (const c of this.camions) if (c.scene === s && !c.posee && !c.partie) pres ? this.materialiser(c, temoins) : this.veiller(c, dt);
    if (!pres) for (const c of this.camions) if (c.scene === s && c.posee) this.eloigner(c);
    if (!s.dossiers.length && !this.reste(s, "voirie") && !this.camions.some((c) => c.scene === s && !c.partie && (circuit || c.etat !== "repart"))) this.scenes = this.scenes.filter((q) => q !== s);
  }
  /** Plus de place pour un camion entre les épaves, ni d'un côté ni de l'autre. */
  private barree(s: Scene): boolean {
    const C = s.chemin, l = s.dossiers.filter((d) => d.palier !== "leger" && !d.o.porte).map((d) => { const k = surChemin(C, d.o.x, d.o.z, C.s - 120, C.s + 120), g = k && emprise(d.o, k.cap).lat; return k && g ? [k.e - g, k.e + g] : null; }).filter((q) => q !== null).sort((a, b) => a[0] - b[0]), p = enChemin(C, C.s); let bord = -p.gauche;
    for (const [a, b] of l) { if (a - bord > CAMION.l + 0.7) return false; bord = Math.max(bord, b); } return p.droite - bord <= CAMION.l + 0.7;
  }
  /** Le premier arrivé ne passe pas entre les épaves : les épaves sont traînées sur le bas-côté, l'une derrière l'autre, ce qui ouvre la route à tous les secours. */
  private degager(s: Scene, dt: number) {
    const C = s.chemin;
    if (!s.degage) {
      if (!this.camions.some((c) => c.scene === s && c.posee && c.etat === "route" && c.attente > 10 && s.amont - c.s < 30 && c.s < s.aval) || this.camions.some((c) => c.scene === s && c.posee && this.manoeuvre(c)) || !this.barree(s)) return;
      let fin = -Infinity; s.degage = [];
      for (const d of [...s.dossiers].filter((q) => q.palier !== "leger" && !q.o.porte).sort((a, b) => a.s - b.s)) {
        const o = d.o, k = surChemin(C, o.x, o.z, C.s - 120, C.s + 120); if (!k) continue; const x = Math.max(k.s, fin + o.dL); fin = x + o.dL + 0.5;
        const p = enChemin(C, x), bas = p.droite - o.dl * 0.3, but = enChemin(C, x, !C.bord && this.sol(C, x, bas, o) ? bas : p.droite - o.dl - 0.15), sens = Math.cos(o.cap - p.cap) < 0 ? Math.PI : 0;
        s.degage.unshift({ o, de: { x: o.x, z: o.z, cap: o.cap }, a: { x: but.x, z: but.z, cap: o.cap + tourner(p.cap + sens - o.cap) }, t: 0, duree: Math.max(3, Math.hypot(but.x - o.x, but.z - o.z) / 0.45) });
      }
    }
    const m = s.degage.find((q) => q.t < q.duree && !q.o.porte && q.o.suivi); if (!m) return;
    m.t = Math.min(m.duree, m.t + dt); const u = m.t / m.duree, k = u * u * (3 - 2 * u); m.o.x = m.de.x + (m.a.x - m.de.x) * k; m.o.z = m.de.z + (m.a.z - m.de.z) * k; m.o.cap = m.de.cap + (m.a.cap - m.de.cap) * k; m.o.vx = m.o.vz = m.o.w = 0;
  }
  /** Ce service est attendu et n'a pas encore été appelé. */
  private reste(s: Scene, q: Service) { return s.equipe.filter((x) => x === q).length > (s.venus[q] ?? 0); }
  private etendre(s: Scene) {
    let a = Infinity, b = -Infinity, e = 0, n = 0;
    for (const d of s.dossiers) { if (d.palier === "leger" || d.o.porte) continue; const p = surChemin(s.chemin, d.o.x, d.o.z, s.chemin.s - 120, s.chemin.s + 120); if (!p) continue; const g = emprise(d.o, p.cap).lon; a = Math.min(a, p.s - g); b = Math.max(b, p.s + g); e += p.e; n++; }
    if (n) { s.amont = a; s.aval = b; s.e = e / n; }
  }
  /** Qui part maintenant : d'abord un de chaque, puis les dépanneuses, puis les renforts ; jamais plus que le plafond. La voirie attend que la dernière épave soit partie. */
  private convoquer(s: Scene) {
    const actifs = (q?: Service) => this.camions.filter((c) => c.etat !== "repart" && !c.partie && (!q || c.service === q)).length, plein = () => this.camions.filter((c) => !c.partie).length >= this.plafond, attente = s.dossiers.filter((d) => d.palier !== "leger" && !d.camion).sort((a, b) => b.s - a.s);
    for (const q of ["patrouille", "police", "pompiers", "ambulance"] as const) if (this.reste(s, q) && !s.venus[q]) { if (this.lieu.tenu?.(q)) { s.venus[q] = 9; continue; } if (plein()) return; this.envoyer(s, q, null); }
    if (attente.length && actifs("depanneuse") < PRESENTES) { if (plein()) return; this.envoyer(s, "depanneuse", attente[0]); return; }
    // Un renfort qui arriverait après la bataille ne part pas.
    if (s.horloge < 60) for (const q of ["police", "ambulance"] as const) if (this.reste(s, q) && !plein()) this.envoyer(s, q, null);
    if (!s.dossiers.some((d) => d.palier !== "leger") && this.reste(s, "voirie") && !plein()) this.envoyer(s, "voirie", null);
  }
  /** Ceux qui protègent s'en vont à leur tour : la police quand la voirie prend le relais, la patrouille d'autoroute en dernier, après avoir nettoyé. */
  private relever(s: Scene) {
    if (s.dossiers.some((d) => d.palier !== "leger")) {
      // Nouvel accident pendant le balayage : la patrouille reprend sa place et reprotège.
      for (const c of this.camions) if (c.scene === s && c.service === "patrouille" && c.etat === "nettoie") { c.etat = "poste"; c.t = 0; } return;
    }
    const siens = this.camions.filter((c) => c.scene === s && !c.partie && c.etat !== "repart");
    for (const c of siens) {
      if (c.etat !== "poste") continue;
      if (c.service === "police" ? !this.reste(s, "voirie") && !siens.some((q) => q.service === "voirie" && q.etat === "route") : siens.every((q) => q === c)) { if (c.service === "police") this.partir(c); else { c.etat = "nettoie"; c.t = 0; } s.cones = []; }
    }
  }
  /** Cônes de qui protège : en biais derrière lui ; sur autoroute, aussi le long de la voie fermée, jusqu'à l'épave. */
  private baliser(c: Engin) {
    const s = c.scene, K = c.chemin; if (s.cones.length) return; s.triangle = null; const ar = c.arret - c.cotes.L / 2, g = c.eArret - c.cotes.l / 2 - 0.25, d = Math.max(g + 0.8, enChemin(K, ar).droite - 0.4);
    const poser = (x: number, e: number) => { if (x < 1) return; const p = enChemin(K, x, e); s.cones.push({ x: p.x, z: p.z, cap: p.cap, y: p.y }); }, n = K.autoroute ? 7 : 4, pas = K.autoroute ? 6 : 3;
    for (let k = 0; k < n; k++) poser(ar - 2 - k * pas, g + ((d - g) * k) / (n - 1)); if (K.autoroute) for (let x = ar + c.cotes.L + 5; x < s.aval + 4; x += 9) poser(x, g);
  }
  private nettoyerTout(s: Scene) {
    for (const c of this.camions) if (c.scene === s) { if (c.epave) this.lieu.retirer(c.epave); c.partie = true; }
    for (const d of s.dossiers) if (d.o.suivi) this.lieu.retirer(d.o);
    this.camions = this.camions.filter((c) => !c.partie); this.scenes = this.scenes.filter((q) => q !== s); this.lieu.nettoyer(s.x, s.z, 60);
  }
  /** Trente mètres en amont, soixante-dix où l'on roule vite. */
  private poserTriangle(s: Scene) {
    const amont = Math.min(...s.dossiers.map((d) => d.s - d.o.dL)), vite = enChemin(s.chemin, amont).v > 19, sT = Math.max(2, amont - (vite ? 70 : 30)), p = enChemin(s.chemin, sT), q = enChemin(s.chemin, sT, s.chemin.bord ? 0.9 : Math.max(0.6, p.droite - 0.5));
    s.triangle = { x: q.x, z: q.z, cap: p.cap, y: p.y };
  }

  // --- Accrochage sans gravité : il se range, souffle, puis reprend sa route

  private ranger(s: Scene, d: Dossier, dt: number, temoins: readonly Temoin[]) {
    const o = d.o, c = s.chemin; if (o.immobile || o.vol?.w) { d.palier = "moyen"; d.etat = "attend"; this.composer(s, "moyen"); return; }
    if (Math.hypot(o.vx, o.vz) > 0.1) return;
    if (d.etat === "constat") { if (d.t < d.pause) return; d.etat = "range"; d.t = 0; d.s = surChemin(c, o.x, o.z, c.s - 90, c.s + 90)!.s; d.but = d.s + 14; }
    const p = surChemin(c, o.x, o.z, d.s - 6, d.s + 8); if (!p) { d.palier = "moyen"; this.composer(s, "moyen"); return; } d.s = p.s;
    const ici = enChemin(c, p.s), serre = ici.droite - o.dl - 0.15, bas = ici.droite - o.dl * 0.3, e = c.bord ? 0.4 : this.sol(c, p.s + 5, bas, o) ? bas : serre;
    if (d.etat === "range") {
      if (d.t > 45) { d.palier = "moyen"; d.etat = "attend"; this.composer(s, "moyen"); return; } // personne ne lui laisse la place : on viendra le chercher
      if (p.s >= d.but && Math.abs(tourner(o.cap - ici.cap)) < 0.12 && (Math.abs(p.e - e) < 0.5 || p.s > d.but + 20)) { d.etat = "pause"; d.t = 0; d.pause = 6 + 8 * this.alea(); return; }
      this.manoeuvrer(o, c, p.s, e, 1.7, dt, temoins); return;
    }
    if (d.t < d.pause) return;
    // Personne derrière lui dans la file : il repart.
    const vient = this.corpsAutour(o, temoins, 110).some((b) => { const q = surChemin(c, b.x, b.z, p.s - 110, p.s + 12); if (!q || q.loin > 6 || q.e < -ici.gauche * 0.3 - 1) return false; const v = b.vx * Math.sin(q.cap) - b.vz * Math.cos(q.cap); return v > 1 && p.s - q.s < 8 + v * 4 && p.s - q.s > -12; });
    if (vient && d.t < d.pause + 40) return;
    const q = surChemin(c, o.x, o.z, p.s - 4, p.s + 4)!; if (this.lieu.reprendre(o, c, q.s, q.e)) { o.suivi = undefined; s.dossiers = s.dossiers.filter((x) => x !== d); } else this.manoeuvrer(o, c, p.s, e, 1.7, dt, temoins);
  }
  private sol(c: Chemin, s: number, e: number, o: { dl: number; dL: number }) { const p = enChemin(c, s, e); return this.lieu.solLibre(p.x, p.z, p.cap, o.dl + 0.1, o.dL, p.y); }
  /** Au pas vers un point du chemin, sans jamais pivoter sur place ni toucher personne. */
  private manoeuvrer(o: Usager, c: Chemin, s: number, e: number, v: number, dt: number, temoins: readonly Temoin[]) {
    const but = enChemin(c, s + 6, e), vise = Math.atan2(but.x - o.x, -(but.z - o.z)), sn = Math.sin(o.cap), cs = Math.cos(o.cap);
    if (this.corpsAutour(o, temoins).some((b) => { const dx = b.x - o.x, dz = b.z - o.z, lo = dx * sn - dz * cs, g = emprise(b, o.cap); return lo > 0 && lo < o.dL + g.lon + 1 && Math.abs(dx * cs + dz * sn) < o.dl + g.lat + 0.1; })) return;
    const pas = v * dt; o.cap += borne(tourner(vise - o.cap), -0.2 * pas, 0.2 * pas); o.x += Math.sin(o.cap) * pas; o.z -= Math.cos(o.cap) * pas; o.tour += pas / 0.32;
  }
  private corpsAutour(moi: Corps, temoins: readonly Temoin[], R = 40): { x: number; z: number; cap: number; vx: number; vz: number; dl: number; dL: number; libre: number; o?: Usager }[] {
    const l: ReturnType<SecoursReels["corpsAutour"]> = [], ajoute = (b: Temoin | Usager, libre: number, o?: Usager) => { if (b !== moi && Math.abs(b.x - moi.x) < R && Math.abs(b.z - moi.z) < R && (b.y === undefined || (moi as Usager).y === undefined || Math.abs(b.y - (moi as Usager).y!) < 3)) l.push({ x: b.x, z: b.z, cap: b.cap, vx: b.vx, vz: b.vz, dl: b.dl, dL: b.dL, libre, o }); };
    for (const o of this.lieu.usagers()) if (!o.porte) ajoute(o, o.libre || Number(o.constat?.arrete ?? false), o); for (const j of temoins) ajoute(j, 0); for (const c of this.camions) if (c.posee) ajoute(c.corps, c.etat in ETAPES && c.etat !== "balaie" ? 1 : 0); // au travail, on le contourne comme une épave
    return l;
  }

  // --- Véhicules de secours

  private envoyer(s: Scene, q: Service, d: Dossier | null) {
    const cotes = COTES[q], rang = s.venus[q] ?? 0, k = d ? s.appels++ : rang, { circuit } = this.lieu; s.venus[q] = rang + 1;
    const echeance = d ? Math.max(s.delai + k * (circuit ? SUIVANTE_CIRCUIT : 30), s.horloge + (k ? 45 : 20)) : q === "voirie" ? s.horloge + 15 + 20 * this.alea()
      : Math.max((circuit ? AMBULANCE_CIRCUIT : delaiService(q as keyof typeof DELAIS, this.lieu.base?.(q, s.x, s.z) ?? s.chemin.base, this.alea())) + k * 12, s.horloge + 20);
    const c: Engin = {
      service: q, cotes, aval: false, corps: { type: 0, teinte: 0, nom: cotes.nom, secours: true, sens: 1, s: 0, d: 0, vit: 0, freine: false, klaxon: 0, bloque: 0, deport: false, libre: 0, tour: 0, biais: 0, clignotant: 0, x: 0, z: 0, cap: 0, vx: 0, vz: 0, w: 0, m: cotes.m, I: (cotes.m * (cotes.L ** 2 + cotes.l ** 2)) / 12, dl: cotes.l / 2, dL: cotes.L / 2, coin: [0.1, 0.08] },
      chemin: s.chemin.noeuds.length ? { ...s.chemin, noeuds: s.chemin.noeuds.map((n) => ({ ...n, accorde: false })) } : s.chemin, epave: d?.o ?? null, scene: s, etat: "route", posee: false, echeance, s: 0, e: 0, t: 0, vit: 0, arret: 0, eArret: 0, attente: 0, depuis: 0, recul: 0, partie: false, remonte: false, lasse: 0, plateau: 0, depart: null };
    if (d) { d.camion = c; d.etat = "attend"; this.viser(c, d); } else this.garer(c); this.camions.push(c);
  }
  /** Où s'arrêter pour protéger, soigner ou balayer : à la suite derrière l'accident ; si la place est prise ou tombe dans un carrefour, devant, après la dépanneuse. */
  private garer(c: Engin) {
    const s = c.scene, K = c.chemin, dL = c.cotes.L / 2, dl = c.cotes.l / 2, bout = K.pts.at(-1)!.s, autres = this.camions.filter((q) => q !== c && q.scene === s && !q.partie && q.service !== "depanneuse" && q.etat !== "route" && q.etat !== "repart");
    const serrer = (x: number, sens: 1 | -1) => { for (const q of [...autres].sort((a, b) => (a.arret - b.arret) * sens)) if (Math.abs(q.arret - x) < q.cotes.L / 2 + dL + SERRE) x = q.arret + sens * (q.cotes.L / 2 + dL + SERRE); return x; };
    const ici = (x: number) => { const p = enChemin(K, x); return K.bord ? borne(s.e, dl + 0.2 - p.gauche, 0) : borne(s.e, 0, Math.max(0, p.droite - dl - 0.15)); };
    const carrefour = (x: number) => !K.bord && (x - dL < 3 || x + dL > bout - 3 || [-1, 0, 1].some((k) => !K.pts[rang(K, x + k * dL)].ou)), a = serrer(s.amont - (c.service === "patrouille" ? FLECHE : ECART) - dL, -1);
    // La voirie passe quand la route est dégagée : elle balaie dans le sens de la marche, jamais depuis l'aval.
    if (!c.aval && c.etat === "route" && c.service !== "voirie") {
      const e = ici(a), pris = c.posee && a - c.s < 70 && this.lieu.usagers().some((o) => { if (o.libre || o.vit > 1 || Math.abs(o.x - s.x) > 120 || Math.abs(o.z - s.z) > 120) return false; const q = surChemin(K, o.x, o.z, a - 20, a + 20); return q !== null && q.loin < 6 && Math.abs(q.s - a) < dL + o.dL && Math.abs(q.e - e) < dl + o.dl; });
      if (carrefour(a) || pris) { const b = serrer(s.aval + AVAL_LIBRE + dL, 1); if (!carrefour(b)) c.aval = true; }
    }
    c.arret = c.aval ? serrer(s.aval + AVAL_LIBRE + dL, 1) : Math.max(dL + 1, a); c.eArret = ici(c.arret);
  }
  /** Où s'arrêter : devant l'épave, dans sa propre voie. */
  private viser(c: Engin, d: Dossier) {
    const p = surChemin(c.chemin, d.o.x, d.o.z, c.chemin.s - 120, c.chemin.s + 120); if (!p) return; d.s = p.s; const g = emprise(d.o, p.cap), ici = enChemin(c.chemin, p.s);
    c.arret = Math.min(p.s + g.lon + 1.3 + DLONG, c.chemin.pts.at(-1)!.s - 1); // Sur circuit, dans l'ombre de l'épave : la piste reste ouverte du même côté.
    c.eArret = c.chemin.bord ? borne(p.e, c.cotes.l / 2 + 0.2 - ici.gauche, 0) : borne(p.e, 0, Math.max(0, ici.droite - c.cotes.l / 2 - 0.1));
  }
  private static duree(c: Chemin, de: number, a: number, vite: number) { let t = 8; for (let i = rang(c, de); i < c.pts.length - 1 && c.pts[i].s < a; i++) t += (c.pts[i + 1].s - c.pts[i].s) / Math.max(3, c.pts[i].v * vite); return t; }
  /** Elle entre en scène hors de la vue des joueurs, à l'endroit où elle doit être pour arriver à l'heure. */
  private materialiser(c: Engin, temoins: readonly Temoin[]) {
    const d = c.scene.dossiers.find((q) => q.camion === c); if (c.service === "depanneuse" ? !d : c.etat === "repart") return; const poser = (s: number, e: number) => { c.posee = true; c.s = s; c.e = e; c.depuis = 0; this.situer(c, 0); };
    if (c.etat !== "route") { poser(c.arret, c.eArret); return; } // le travail avait commencé pendant que le joueur était loin
    const reste = c.echeance - c.scene.horloge, P = c.chemin.pts; let t = 8, i = rang(c.chemin, c.arret); for (; i > 0 && t < reste; i--) t += (P[i].s - P[i - 1].s) / Math.max(3, P[i].v * c.cotes.vite);
    if (t < reste) return;
    // Autour de tout le tronçon où elle peut entrer : jamais sur quelqu'un, ni juste devant qui arrive vite.
    const corps = this.corpsAutour({ ...c.corps, x: P[i].x, z: P[i].z, y: c.chemin.bord ? undefined : P[i].y } as Usager, temoins, c.chemin.bord ? 1300 : 40), surprend = (b: { x: number; z: number; vx: number; vz: number }, p: PointChemin) => { const d = Math.hypot(b.x - p.x, b.z - p.z); return d < 16 || (c.chemin.bord && b.vx * (p.x - b.x) + b.vz * (p.z - b.z) > 0 && d < 5 * Math.hypot(b.vx, b.vz)); };
    // Route courte que le joueur a toute sous les yeux : elle finit par arriver du plus loin possible. Aucune place : elle renonce.
    const tard = c.scene.horloge - c.echeance > 15; if (!this.lieu.circuit && c.scene.horloge - c.echeance > RENONCE) { this.renoncer(c, d); c.partie = true; return; }
    const cache = (x: number, z: number) => !SecoursReels.vu(temoins, x, z), ordre: number[] = []; for (let k = i; k >= 0; k -= 3) if (cache(P[k].x, P[k].z)) ordre.push(k); if (!ordre.length && tard) for (let k = 0; k < i; k += 3) if (SecoursReels.ecart(temoins, P[k].x, P[k].z) > 180) ordre.push(k);
    for (const k of ordre) { const p = P[k]; if (c.arret - p.s < 60 || corps.some((b) => surprend(b, p))) continue; c.vit = p.v * 0.8 * c.cotes.vite; for (const n of c.chemin.noeuds) if (n.s < p.s + 12) n.accorde = true; poser(p.s, 0); return; }
  }
  /** Joueur loin : le travail avance à l'horloge, sans rien calculer d'autre. */
  private veiller(c: Engin, dt: number) {
    if (c.etat === "route") { if (c.scene.horloge < c.echeance) return; if (c.service !== "depanneuse") this.garer(c); this.commencer(c); }
    if ((c.t += dt) > ETAPES[c.etat as Travail]) this.suite(c); if (this.partie(c)) this.finir(c);
  }
  /** Arrivé : il se met au travail. */
  private commencer(c: Engin) { c.etat = DEBUT[c.service]; c.t = 0; c.vit = 0; c.attente = 0; if (c.etat === "poste") this.baliser(c); }
  private eloigner(c: Engin) {
    if (c.etat === "repart") { this.finir(c); return; }
    if (c.etat === "route" || c.etat === "recule") { c.echeance = Math.max(c.echeance, c.scene.horloge + SecoursReels.duree(c.chemin, c.s, c.arret, c.cotes.vite)); c.etat = "route"; } c.posee = false;
  }
  private partie(c: Engin) { return c.etat === "repart"; }
  private finir(c: Engin) { if (c.epave) this.lieu.retirer(c.epave); c.epave = null; c.posee = false; c.partie = true; }
  /** Elle n'a pas pu l'atteindre : l'épave suit la règle ordinaire et part hors de vue. */
  private renoncer(c: Engin, d?: Dossier) { if (!d) return; d.o.suivi = undefined; d.o.epave = 0; this.rejets.add(d.o); c.epave = null; c.scene.dossiers = c.scene.dossiers.filter((q) => q !== d); if (!c.scene.dossiers.length) c.scene.triangle = null; }
  private partir(c: Engin) { c.etat = "repart"; c.t = 0; c.attente = 0; }
  private suite(c: Engin) {
    if (c.service !== "depanneuse") { if (c.etat === "nettoie" || c.etat === "balaie") this.lieu.nettoyer(c.scene.x, c.scene.z, 45); this.partir(c); return; }
    const ordre: Travail[] = this.lieu.circuit ? ["plateau", "treuil", "arrime", "nettoie"] : ["plateau", "treuil", "arrime"], k = ordre.indexOf(c.etat as Travail); c.t = 0;
    if (c.etat === "nettoie") this.lieu.nettoyer(c.scene.x, c.scene.z, 45);
    c.etat = ordre[k + 1] ?? "repart"; c.attente = 0;
    if (c.etat === "treuil" && c.epave) { const o = c.epave; c.depart = { x: o.x, z: o.z, cap: o.cap }; const d = c.scene.dossiers.find((q) => q.camion === c); if (d) d.etat = "charge"; }
    if (this.partie(c)) { c.scene.dossiers = c.scene.dossiers.filter((d) => d.camion !== c); if (!c.scene.dossiers.some((d) => d.palier !== "leger")) c.scene.triangle = null; }
  }

  private rouler(c: Engin, dt: number, temoins: readonly Temoin[]) {
    const K = c.chemin, fin = K.pts.at(-1)!.s, k = c.corps; c.depuis += dt;
    if (c.etat === "route" || c.etat === "repart") {
      const aller = c.etat === "route", dossier = aller ? c.scene.dossiers.find((d) => d.camion === c) : undefined; if (dossier) this.viser(c, dossier); else if (aller) this.garer(c);
      const camion = c.service === "depanneuse", but = aller ? Math.min(c.arret + (camion ? 12 : 0), fin - 0.5) : fin, { v, e } = this.allure(c, but, temoins);
      c.vit = v > c.vit ? Math.min(v, c.vit + 1.3 * dt) : Math.max(v, c.vit - 4.5 * dt); k.freine = v < c.vit - 0.2 || c.vit < 0.1;
      c.s = Math.max(0, Math.min(fin, c.s + c.vit * dt)); const pas = borne((e - c.e) * 0.9, -PENTE, PENTE) * (c.nez === undefined ? Math.max(0, c.vit) : Math.abs(c.vit)) * dt; c.e += pas; k.biais += (Math.atan2(c.vit < 0 ? -pas : pas, Math.max(0.02, c.vit * dt)) - k.biais) * Math.min(1, Math.abs(c.vit) * 0.6 * dt);
      c.attente = Math.abs(c.vit) < 0.3 ? c.attente + dt : 0; c.lasse = c.vit < 1.5 ? c.lasse + dt : Math.max(0, c.lasse - dt * c.vit * 0.3); k.clignotant = Math.abs(e - c.e) > 0.5 ? (e > c.e ? 1 : -1) : 0;
      if (aller && this.assezPres(c)) { c.aval = false; c.arret = c.s; c.eArret = c.e; this.commencer(c); }
      else if (aller && but - c.s < 0.8 && c.vit < 0.6) { if (camion) { c.etat = "recule"; c.vit = 0; c.attente = 0; } else this.commencer(c); }
      else if (aller && !this.lieu.circuit && c.depuis > 2 * RENONCE && c.scene.horloge > c.echeance + 1.5 * RENONCE) { this.renoncer(c, dossier); if (c.service === "voirie") this.lieu.nettoyer(c.scene.x, c.scene.z, 45); this.partir(c); }
      // Sur circuit, le bout du chemin est une voie d'accès : il sort de la piste là, sans y stationner.
      else if (!aller) { c.t += dt; const loin = SecoursReels.ecart(temoins, k.x, k.z); if ((loin > (c.attente > 20 ? 60 : 150) && !SecoursReels.vu(temoins, k.x, k.z)) || loin > 700 || c.t > ADIEU || (fin - c.s < 12 && (c.attente > 90 || loin > 420 || (this.lieu.circuit && c.attente > 6 && loin > 100)))) { this.finir(c); return; } }
    } else if (c.etat === "recule") {
      // Marche arrière jusqu'à l'épave ; quelqu'un s'est glissé derrière : elle attend.
      const libre = this.derriereLibre(c, temoins);
      c.vit = libre ? Math.max(-1.3, c.vit - 0.8 * dt) : 0; c.s += c.vit * dt; c.e += borne(c.eArret - c.e, -0.25, 0.25) * Math.abs(c.vit) * dt; k.biais *= Math.exp(-2 * Math.abs(c.vit) * dt); k.freine = !libre;
      c.attente = libre ? 0 : c.attente + dt;
      // Personne ne lui laisse la place : elle treuille de là où elle est.
      if (c.s <= c.arret || c.attente > 20) { c.attente = 0; c.vit = 0; c.t = 0; c.etat = "plateau"; }
    } else if (c.etat === "balaie") {
      // Au pas d'un bout à l'autre de l'accident, brosses posées.
      const { v, e } = this.allure(c, fin, temoins); c.vit = Math.max(0, Math.min(v, 1.3, c.vit + 0.8 * dt)); c.s += c.vit * dt; c.e += borne((e - c.e) * 0.9, -PENTE, PENTE) * c.vit * dt; k.biais *= Math.exp(-2 * c.vit * dt); k.freine = c.vit < 0.1;
      if ((c.t += dt) > ETAPES.balaie || c.s > c.scene.aval + c.cotes.L / 2 + 3) this.suite(c);
    } else { c.vit = 0; k.freine = true; if ((c.t += dt) > ETAPES[c.etat]) this.suite(c); }
    const sens = c.etat === "plateau" || c.etat === "treuil" ? 1 : -1; c.plateau = borne(c.plateau + (sens * dt) / 3, 0, 1);
    this.situer(c, dt);
  }

  private derriereLibre(c: Engin, temoins: readonly Temoin[]): boolean {
    return !this.corpsAutour(c.corps, temoins).some((b) => { if (b.o === c.epave) return false; const q = surChemin(c.chemin, b.x, b.z, c.s - 22, c.s); if (!q || q.loin > 9) return false; const g = emprise(b, q.cap); return c.s - c.cotes.L / 2 - (q.s + g.lon) < 1 && q.s < c.s && Math.abs(q.e - c.e) < c.cotes.l / 2 + g.lat + 0.1; });
  }

  /** Allure et place dans la voie : elle suit la route, contourne ce qui est accidenté quand la place d'en face est libre, et attend derrière tout le reste. */
  private allure(c: Engin, but: number, temoins: readonly Temoin[]): { v: number; e: number } {
    const K = c.chemin, k = c.corps, aller = c.etat === "route", DL = c.cotes.l / 2, DLONG = c.cotes.L / 2, poste = aller && c.service !== "depanneuse", sirene = this.prioritaire(c), R = aller && c.arret - c.s < 300 ? 290 : 130, autour = this.corpsAutour(k, temoins, R).map((b) => { const q = surChemin(K, b.x, b.z, c.s - 30, c.s + R); if (!q || q.loin > 14) return null; const g = emprise(b, q.cap); return { b, face: Math.cos(b.cap - q.cap) < -0.5, s: q.s, e: q.e, lat: g.lat, lon: g.lon, v: b.vx * Math.sin(q.cap) - b.vz * Math.cos(q.cap) }; }).filter((q) => q !== null).filter((q) => !poste || q.face || q.s - q.lon < c.arret + DLONG + 1);
    // Passages à contourner, une suite d'épaves ne faisant qu'un.
    // Sur autoroute, la bande d'arrêt d'urgence sert à ça : on y dépasse la file, même au pas.
    // Sirène : elle passe devant tous ceux qui se sont rangés.
    if (aller && (sirene || ((K.autoroute || c.lasse > 15) && c.arret - c.s < 260))) c.remonte = true; const pas = K.autoroute ? 7 : sirene ? 2.5 : 0.5;
    const file = (q: { b: { o?: Usager; libre: number }; v: number; s: number }) => aller && c.remonte && Boolean(q.b.o) && Math.abs(q.v) < pas && q.s < c.arret + 5;
    const flancs: { a: number; b: number; g: number; d: number; e: number }[] = [];
    for (const q of autour.filter((q) => ((q.b.libre > 0 && Math.abs(q.v) < 0.5) || file(q)) && q.s + q.lon > c.s - DLONG && Math.abs(q.e) < DL + q.lat + 0.3).sort((p, q) => p.s - q.s)) {
      const f = flancs.at(-1), a = q.s - q.lon - DLONG, b = q.s + q.lon + DLONG, g = q.e - q.lat - DL - (sirene ? 0.2 : 0.35), d = q.e + q.lat + DL + 0.35; if (f && a < f.b + (c.remonte ? 70 : 16)) { f.b = Math.max(f.b, b); f.g = Math.min(f.g, g); f.d = Math.max(f.d, d); } else flancs.push({ a, b, g, d, e: 0 });
    }
    const { vite } = c.cotes; let v = enChemin(K, c.s).v * vite; for (let d = 6; d < 90; d += 8) v = Math.min(v, Math.sqrt((enChemin(K, Math.min(but, c.s + d)).v * vite) ** 2 + 2 * 1.5 * d));
    const arreter = (d: number) => { v = Math.min(v, Math.sqrt(2 * 1.6 * Math.max(0, d - 0.3))); };
    k.cede = undefined; const tenue = sirene && c.scene.ligne && !K.autoroute && c.arret - c.s < ANNONCE ? c.scene.ligne - 14 : 0; // lignes tenues : la voie d'en face se vide, elle attend que ce soit fait
    for (const f of flancs) {
      const p = enChemin(K, f.a), placeD = f.d <= p.droite - DL + 0.6 || ((!c.remonte || K.bord || K.autoroute) && f.d < p.droite + 2.2 && [0, 4, 8].every((q) => this.sol(K, f.a + q, f.d, k))), placeG = -f.g <= p.gauche - DL + 0.1 || (!K.bord && !K.autoroute && -f.g < p.gauche + 1.6 && [0, 4, 8].every((q) => this.sol(K, f.a + q, f.g, k)));
      const pris = (e: number) => autour.some((q) => !q.b.libre && Math.abs(q.v) < 0.5 && q.s > Math.max(c.s, f.a - 4) && q.s < f.b + 4 && Math.abs(q.e - e) < DL + q.lat + 0.1);
      // Engagée d'un côté, elle y reste.
      const cote = Math.abs(c.e) > 0.7 && c.s > f.a - 14 ? Math.sign(c.e) : 0;
      f.e = cote < 0 && placeG ? f.g : cote > 0 && placeD ? f.d : placeD && (f.d < 1.2 || (K.autoroute && !pris(f.d)) || !placeG || (pris(f.g) && !pris(f.d))) ? f.d : placeG ? f.g : NaN; if (Number.isNaN(f.e)) { arreter(f.a - 6 - c.s); continue; }
      // La voie d'en face : vide assez loin. Après une longue attente, on se contente de moins.
      if (f.e < -1 && c.s < f.a - 3) { const loin = sirene ? (c.attente > 6 ? 18 : 50) : c.attente > 20 ? 30 : 85; if (autour.some((q) => !q.b.libre && q.s > c.s && q.e < 0.5 && q.face && q.s < Math.max(f.b + (q.v < -1 ? loin : 9), tenue) && (!sirene || c.attente < 12 || Math.abs(q.e - f.e) < DL + q.lat + 0.3))) arreter(f.a - 11 - c.s); }
      // Lignes tenues : ceux d'en face déjà engagés doivent finir de passer, pas l'attendre.
      if (f.e < -1 && c.s > f.a - 40 && !k.cede && !tenue) { const q = enChemin(K, Math.min(K.pts.at(-1)!.s, f.b + 9), f.e); k.cede = { x: q.x, z: q.z, cap: q.cap }; }
      if (c.s > f.a - 30) v = Math.min(v, sirene ? 7 : 5);
    }
    // Restée dans la voie d'en face (elle a renoncé en remontant la file) : on la laisse se rabattre.
    if (!k.cede && !tenue && c.e < -1.2) { const q = enChemin(K, Math.min(K.pts.at(-1)!.s, c.s + 26), c.e); k.cede = { x: q.x, z: q.z, cap: q.cap }; }
    // Trop près pour s'écarter : quelques mètres en arrière, comme tout le monde.
    const serre = flancs.find((f) => !Number.isNaN(f.e) && f.a - c.s < (Math.abs(f.e - c.e) - 0.3) / PENTE && f.a - c.s < 12 && (c.s < f.a || (Math.abs(c.e) < 0.7 && autour.some((q) => q.s > c.s && q.s - q.lon - c.s - DLONG < 3 && q.s < f.b && Math.abs(q.e - c.e) < DL + q.lat + 0.1)))); if (aller && serre && c.vit < 0.6) v = this.derriereLibre(c, temoins) ? -1 : 0;
    // Déjà décalée du bon côté, elle y reste jusqu'au prochain obstacle plutôt que de se rabattre pour rien.
    const plan = (s: number) => { const f = flancs.find((q) => s > q.a - (Math.abs(c.e) > 0.7 && c.e * q.e > 0 ? 45 : 11) && s < q.b && !Number.isNaN(q.e)); return f ? f.e : aller && s > c.arret - (poste ? 9 : 4) ? c.eArret : 0; };
    for (const q of autour) {
      if (q.s < c.s || ((q.b.libre > 0 || file(q)) && flancs.some((f) => !Number.isNaN(f.e) && q.s > f.a && q.s < f.b && Math.abs(q.e - f.e) > DL + q.lat + 0.1))) continue;
      const gap = q.s - q.lon - c.s - DLONG, e = gap < 3 ? c.e : plan(q.s - q.lon - DLONG); if (Math.abs(q.e - e) > DL + q.lat + (sirene ? 0.1 : 0.25)) continue;
      v = Math.min(v, Math.sqrt(2 * 2 * Math.max(0, gap - (aller && Math.abs(q.v) < 3 && (sirene || c.arret - c.s < 260) ? 12 : 2.2))) + Math.max(0, q.v) * 0.9);
    }
    // Sortie de l'accotement : on laisse passer qui arrive.
    if (!aller && c.vit < 0.5 && c.t < 15 && autour.some((q) => !q.b.libre && q.v > 2 && q.s < c.s && q.s > c.s - 30 && q.e > -DL - 1)) v = 0;
    for (const n of K.noeuds) { const d = n.s - c.s - DLONG; if (n.accorde || d < -4 || d > 45) continue; if (d < 22 && !autour.some((q) => q.s > c.s && q.s < n.s + 1 && Math.abs(q.e) < DL + q.lat) && this.lieu.passer(K, n, k, c.attente, sirene)) n.accorde = true; else arreter(d - 0.7); }
    if (aller && c.arret - c.s < 70) v = Math.min(v, 9); arreter(but - c.s);
    // Nez à nez avec quelqu'un qui finissait de passer, sans place pour se croiser : il recule, se range derrière sa file, et le laisse sortir.
    if (aller && c.nez === undefined && c.e < -1 && c.attente > 6 && autour.some((q) => q.face && !q.b.libre && Math.abs(q.v) < 0.5 && q.s > c.s && q.s - q.lon - c.s - DLONG < 16 && Math.abs(q.e - c.e) < DL + q.lat + 0.3)) c.nez = this.creneau(c, temoins);
    if (c.nez !== undefined) { if (c.s <= c.nez || c.attente > 14) c.nez = undefined; else return { v: this.derriereLibre(c, temoins) ? -1.8 : 0, e: c.s < c.nez + c.cotes.L + 7 ? 0 : c.e }; }
    return { v, e: plan(c.s + Math.min(3, c.vit)) };
  }

  /** Première place libre de sa voie derrière lui, à 90 m au plus. */
  private creneau(c: Engin, temoins: readonly Temoin[]): number | undefined {
    const long = c.cotes.L + 8, pris = this.corpsAutour(c.corps, temoins, 110).map((b) => { const q = surChemin(c.chemin, b.x, b.z, Math.max(0, c.s - 110), c.s + 10); return q && q.loin < 6 && Math.abs(q.e) < c.cotes.l / 2 + 1.2 ? { a: q.s - emprise(b, q.cap).lon, b: q.s + emprise(b, q.cap).lon } : null; }).filter((q) => q !== null).sort((p, q) => q.b - p.b);
    let haut = c.s + c.cotes.L / 2; for (const q of pris) { if (haut - q.b > long) break; haut = Math.min(haut, q.a); } const s = haut - long + c.cotes.L / 2 + 1; return s > 4 && c.s - s < 90 ? s : undefined;
  }
  /** Plus moyen d'approcher, mais tout près et dans sa voie : il s'installe là. */
  private assezPres(c: Engin) { return c.service !== "depanneuse" && !c.chemin.autoroute && c.attente > 5 && c.scene.amont - c.s - c.cotes.L / 2 > 3 && c.scene.amont - c.s < 45 && Math.abs(c.e) < 0.8; }
  private situer(c: Engin, dt: number) {
    const k = c.corps, DLONG = c.cotes.L / 2, p = enChemin(c.chemin, c.s, c.e), ar = enChemin(c.chemin, Math.max(0, c.s - 2), c.e); k.cap = ar.cap + k.biais; k.y = p.y; k.vit = Math.max(0, c.vit); k.vx = Math.sin(k.cap) * c.vit; k.vz = -Math.cos(k.cap) * c.vit; k.w = 0; k.tour += (c.vit * dt) / 0.48; k.s = c.s; k.d = c.e;
    const sn = Math.sin(k.cap), cs = Math.cos(k.cap), devant = enChemin(c.chemin, c.s + 4).cap; k.braquage = borne(Math.atan(tourner(devant - ar.cap) * 0.75) - k.biais, -0.6, 0.6);
    let arriere = DLONG; const o = c.epave;
    if (o && c.depart && (c.etat === "treuil" || c.etat === "arrime" || c.etat === "nettoie" || c.etat === "repart")) {
      // Tirée d'abord dans l'axe, derrière le plateau, puis hissée dessus ; trop longue, elle reste derrière, l'avant soulevé.
      const u = c.etat === "treuil" ? borne(c.t / ETAPES.treuil, 0, 1) : 1, u1 = borne(u / 0.4, 0, 1), u2 = borne((u - 0.4) / 0.6, 0, 1), tient = o.dL <= TIENT, B = berceau(c.plateau), l0 = -o.dL - 0.05, l = l0 + (DLONG - Math.max(CAMION.milieu, -DLONG + 2.45 + o.dL) - l0) * u2, e = 0.62 * o.dL, sous = (x: number) => (x < -0.15 ? 0 : x < 0 ? B.y * (1 + x / 0.15) : B.y + x * Math.tan(B.pente)), hAv = sous(l + e), hAr = sous(l - e);
      const face = Math.cos(c.depart.cap - k.cap) >= 0 ? 0 : Math.PI, z = tient ? B.z - l * Math.cos(B.pente) : DLONG + o.dL + 0.25, tire = tient ? k.cap : enChemin(c.chemin, Math.max(0, c.s - z), c.e).cap, xB = tient ? p.x - sn * z : p.x - sn * DLONG - Math.sin(tire) * (z - DLONG), zB = tient ? p.z + cs * z : p.z + cs * DLONG + Math.cos(tire) * (z - DLONG);
      const q = (o.porte = { x: c.depart.x + (xB - c.depart.x) * u1, z: c.depart.z + (zB - c.depart.z) * u1, cap: c.depart.cap + tourner(tire + face - c.depart.cap) * u1, sur: k, pose: tient ? u2 : 0, recule: z, h: tient ? (hAv + hAr) / 2 : 0.18 * u2, tangage: (tient ? Math.atan2(hAv - hAr, 2 * e) : 0.06 * u2) * (face ? -1 : 1), envers: face !== 0 });
      o.x = HORS + this.lieu.usagers().indexOf(o) * 60; o.z = HORS; o.vx = o.vz = o.w = 0;
      // Un seul corps couvre le camion et ce qu'il tire : rien ne passe au travers.
      arriere = Math.max(DLONG, (p.x - q.x) * sn - (p.z - q.z) * cs + emprise({ cap: q.cap, dl: o.dl, dL: o.dL }, k.cap).lon);
    }
    k.dL = (DLONG + arriere) / 2; const recul = k.dL - DLONG; c.recul = recul; k.x = p.x - sn * recul; k.z = p.z + cs * recul;
  }
}
/** Hors du monde : une épave chargée n'est plus un obstacle, seul son dessin suit le camion. */
const HORS = 1e6;
