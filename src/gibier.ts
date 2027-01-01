// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Gros gibier : de loin en loin, la nuit surtout, une biche ou des sangliers sortent d'un massif et traversent devant le joueur.
 * Eux seuls peuvent être heurtés : les bêtes de `animaux.ts` esquivent toujours. Données pures, sans rendu.
 */
import type { Bete } from "./animaux.ts";
import type { Campagne } from "./campagne.ts";
import type { Carte, PointRoute, TronconRoute } from "./carte/types.ts";
import { creerLecteurVoie } from "./carte/voies.ts";
import { contactBoites, corpsDe, heurter, partChoc, rendre, type Corps } from "./physique/collisions.ts";
import type { Equipement, LecteurVoie } from "./physique/regulateur.ts";
import type { Vehicule } from "./physique/vehicule.ts";

export type EspeceGibier = "biche" | "sanglier";
/** Masse (kg), demi-emprises (m), allure de traversée (m/s). */
export const GIBIER: Record<EspeceGibier, { masse: number; dl: number; dL: number; allure: readonly [number, number] }> = {
  biche: { masse: 90, dl: 0.24, dL: 0.85, allure: [6.5, 8.5] },
  sanglier: { masse: 80, dl: 0.27, dL: 0.7, allure: [4.5, 6] },
};
export const REGLES = {
  /** Kilomètres de nuit en lisière entre deux traversées : un plancher, puis un tirage exponentiel. */
  plancher: 8_000, moyenne: 20_000,
  /** Secondes de jeu au moins entre deux. */
  delai: 1200,
  /** La bête apparaît au moins si loin, sous les arbres : jamais sous les yeux. */
  apparition: 150, apparitionMin: 120,
  /** Portée de la caméra contre un animal en pleine nuit, m ; au crépuscule elle voit plus loin. */
  portee: [25, 45], porteeCrepuscule: 70,
} as const;

/** Poids d'une heure dans le compte des kilomètres : presque rien le jour, plein la nuit, plus du double à l'aube et au crépuscule. */
export function poidsHeure(h: number): number {
  const t = ((h % 24) + 24) % 24;
  if (t >= 7 && t < 17.75) return 0.08;
  return (t >= 4.75 && t < 7) || (t >= 17.75 && t < 20.5) ? 2.2 : 1;
}

/** Route où le gibier peut passer : ni autoroute clôturée ou 2×2 voies, ni pont ni galerie, ni circuit, ni agglomération, ni hameau. */
export function routeAGibier(r: TronconRoute, s: number): boolean {
  if (r.niveau !== 0 || r.autoroute || r.bretelle || r.terrePlein || r.sensUnique || r.voies >= 4 || r.piste || r.agglo || r.zone30) return false;
  if (/^(circuit-|piste-essai|ville|village)/.test(r.id)) return false;
  return !r.hameaux?.some((h) => s > h.s0 - 60 && s < h.s1 + 60);
}

/** Côtés (±1 sur la normale) où un massif borde la route à cet endroit. */
export function bordeForet(r: TronconRoute, p: PointRoute, foret: (x: number, z: number) => boolean): (1 | -1)[] {
  const demi = r.largeur / 2, out: (1 | -1)[] = [];
  for (const c of [1, -1] as const) if ([18, 35, 60, 90].some((e) => foret(p.x - p.tz * (demi + e) * c, p.z + p.tx * (demi + e) * c))) out.push(c);
  return out;
}

export interface Membre {
  b: Bete; esp: EspeceGibier;
  /** Place en travers de la route (m, depuis l'axe, le long de la normale) et le long, pour ceux d'une compagnie. */
  q: number; recul: number; v: number; vmax: number;
  /** Départ après le meneur, s. */
  retard: number;
  etat: "attend" | "traverse" | "fige" | "hesite" | "rentre" | "projete" | "couche" | "fuit";
  reste: number; touche: boolean; vx: number; vz: number;
}
export interface Traversee {
  esp: EspeceGibier; x: number; y: number; z: number; /** Normale de la route : du côté droit du tracé. */ nx: number; nz: number; demi: number;
  /** Côté d'où viennent les bêtes (±1 sur la normale). */
  cote: 1 | -1;
  membres: Membre[];
  manege: "traverse" | "fige" | "hesite"; tard: boolean; tau: number; dmin: number;
  /** Tirages faits une fois pour toutes : la caméra la verra-t-elle, à quelle distance, et les phares la font-ils partir. */
  tirage: number; portee: number; reagit: boolean; repart: boolean; fige: { q: number; duree: number; fait: boolean }; partie: boolean; age: number; vu: number;
}
export interface Joueur { x: number; y: number; z: number; cap: number; u: number }
export interface ChocGibier { esp: EspeceGibier; /** Rapprochement au contact, m/s. */ vn: number; /** Vitesse de choc pour les dégâts et la chute, m/s. */ degats: number; px: number; pz: number; nx: number; nz: number }

/**
 * Chance que l'électronique voie un gros animal : seul un adaptatif à caméra récent y arrive souvent. Sans caméra (radar seul), ou sur les
 * premières générations, jamais ou presque ; aucune moto.
 */
export function chanceDetection(e: Equipement, moto: boolean): number {
  if (moto || e.regulateur !== "adaptatif") return 0;
  if (!e.voie) return e.annee >= 2022 ? 0.08 : 0;
  return e.annee >= 2021 ? 0.75 : e.annee >= 2018 ? 0.55 : e.annee >= 2015 ? 0.15 : 0.04;
}
/** Portée de détection : courte en pleine nuit, plus longue tant qu'il reste du jour. */
export const porteeDetection = (tirage: number, nuit: number) => {
  const [a, b] = REGLES.portee, n = Math.max(0, Math.min(1, nuit)), de = a + (b - a) * tirage;
  return de + (REGLES.porteeCrepuscule - de) * (1 - n);
};
/** Vitesse qui compte pour la tôle : selon les masses, et plus dure qu'entre voitures car la bête tape haut et sur un point. */
export const vitesseDegats = (vn: number, masse: number, esp: EspeceGibier, moto: boolean) => Math.min(vn, vn * partChoc(masse, GIBIER[esp].masse) * (moto ? 1 : 1.8));

const RETRAIT = 9;
const ecart = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Lecture des routes et points d'ouvrage d'une carte, rangés une seule fois. */
const REPERES = new WeakMap<Carte, { lire: LecteurVoie; ponts: Map<number, PointRoute[]> }>();
function reperesDe(carte: Carte) {
  let q = REPERES.get(carte); if (q) return q;
  const ponts = new Map<number, PointRoute[]>();
  for (const r of carte.routes) if (r.niveau !== 0) for (const p of r.points) { const k = Math.floor(p.x / 64) * 4096 + Math.floor(p.z / 64), l = ponts.get(k); if (l) l.push(p); else ponts.set(k, [p]); }
  REPERES.set(carte, (q = { lire: creerLecteurVoie(carte.routes), ponts }));
  return q;
}

export class Gibier {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  active: Traversee | null = null;
  readonly betes: Bete[] = [];
  /** Kilomètres pondérés roulés en lisière, et traversées créées : de quoi mesurer la fréquence. */
  km = 0; nombre = 0;
  private carte: Carte; private c: Campagne; private h: () => number; private lire: LecteurVoie; private ponts: Map<number, PointRoute[]>;
  private reste: number; private attente = 0; private repos = 0; private xAvant = NaN; private zAvant = 0;

  constructor(carte: Carte, c: Campagne, hasard: () => number = Math.random) {
    this.carte = carte; this.c = c; this.h = hasard; ({ lire: this.lire, ponts: this.ponts } = reperesDe(carte));
    // Premier tirage entamé au hasard : une partie courte a sa juste chance
    this.reste = hasard() * this.seuil();
  }
  private seuil() { return REGLES.plancher - REGLES.moyenne * Math.log(1 - this.h() * 0.999); }

  lisiere(r: TronconRoute, p: PointRoute): (1 | -1)[] { return bordeForet(r, p, (x, z) => this.c.foret(x, z) !== null); }
  /** Endroit convenable : bonne route, loin des ponts et des maisons. */
  convient(r: TronconRoute, p: PointRoute): boolean {
    if (!routeAGibier(r, p.s)) return false;
    const i = Math.floor(p.x / 64), j = Math.floor(p.z / 64);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (this.ponts.get((i + a) * 4096 + j + b)?.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 45)) return false;
    const pres = (l: readonly { x: number; z: number }[], d: number) => l.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < d);
    return !pres(this.c.fermes, 70) && !pres(this.c.habitations.maisons, 60) && !pres(this.carte.stations, 80) && !pres(this.carte.bornes ?? [], 80) && !pres(this.carte.garages, 80) && !pres(this.carte.lieux, 50);
  }

  /** @param permis faux pendant une épreuve. */
  pas(dt: number, j: Joueur, heure: number, permis: boolean, usagers: readonly { x: number; z: number }[] = []) {
    if (dt <= 0) return;
    this.repos = Math.max(0, this.repos - dt);
    if (this.active) this.animer(dt, j);
    if ((this.attente -= dt) > 0) return;
    this.attente = 0.5;
    const d = Number.isNaN(this.xAvant) ? 0 : Math.hypot(j.x - this.xAvant, j.z - this.zAvant); this.xAvant = j.x; this.zAvant = j.z;
    const poids = poidsHeure(heure); if (!permis || !poids || d > 150) return;
    const ici = this.lire(j.x, j.z, j.y); if (!ici?.trace) return;
    const { r, k } = ici.trace, p = r.points[k];
    if (!routeAGibier(r, p.s) || !this.lisiere(r, p).length) return;
    this.reste -= d * poids; this.km += (d * poids) / 1000;
    if (this.reste > 0 || this.repos > 0 || this.active || j.u < 6) return;
    if (this.creer(j, r, k, Math.max(REGLES.apparition, j.u * 7), usagers)) { this.reste = this.seuil(); this.repos = REGLES.delai; }
  }

  /** Point de la route à `d` mètres devant, ou null si elle finit avant. */
  private devant(j: Joueur, r: TronconRoute, k: number, d: number): PointRoute | null {
    const P = r.points, sens = Math.sin(j.cap) * P[k].tx - Math.cos(j.cap) * P[k].tz >= 0 ? 1 : -1, s = P[k].s + sens * d;
    if (s < 30 || s > P[P.length - 1].s - 30) return null;
    let i = k; while (i > 0 && i < P.length - 1 && (s - P[i].s) * sens > 0) i += sens;
    return P[i];
  }
  private creer(j: Joueur, r: TronconRoute, k: number, loin: number, usagers: readonly { x: number; z: number }[], force?: { esp?: EspeceGibier; manege?: Traversee["manege"]; tard?: boolean; nombre?: number; partout?: boolean }): boolean {
    const p = this.devant(j, r, k, loin); if (!p) return false;
    const cotes = force?.partout ? [this.lisiere(r, p)[0] ?? 1] : this.convient(r, p) ? this.lisiere(r, p) : [];
    if (!cotes.length || (!force && (Math.hypot(p.x - j.x, p.z - j.z) < REGLES.apparitionMin || usagers.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 90)))) return false;
    const h = this.h, cote = cotes[Math.floor(h() * cotes.length)], demi = r.largeur / 2, q0 = (demi + RETRAIT) * cote, nx = -p.tz, nz = p.tx;
    if (!force?.partout && (this.carte.hauteurSol(p.x + nx * q0, p.z + nz * q0, p.y) < 3 || Math.abs(this.carte.hauteurSol(p.x + nx * q0, p.z + nz * q0, p.y) - p.y) > 5)) return false;
    const esp: EspeceGibier = force?.esp ?? (h() < 0.55 ? "biche" : "sanglier"), n = force?.nombre ?? (esp === "sanglier" && h() < 0.4 ? 2 + Math.floor(h() * 4) : 1);
    const u = h(), manege = force?.manege ?? (u < 0.62 ? "traverse" : u < 0.85 ? "fige" : "hesite"), tard = force?.tard ?? h() < 0.18;
    const t: Traversee = {
      esp, x: p.x, y: p.y, z: p.z, nx, nz, demi, cote, membres: [], manege, tard,
      tau: tard ? 1.7 + 1.1 * h() : 4.2 + 2.5 * h(), dmin: tard ? 22 : 60,
      tirage: h(), portee: h(), reagit: h() < 0.7, repart: h() < 0.7, fige: { q: (h() - 0.5) * demi * 1.4, duree: 1 + h(), fait: false }, partie: false, age: 0, vu: 0,
    };
    const [a, b] = GIBIER[esp].allure, vmax = a + (b - a) * h();
    for (let i = 0; i < n; i++) {
      const petit = i > 0 && h() < 0.5, recul = i ? (h() - 0.5) * 3 : 0, q = q0 + cote * (i ? i * 0.9 : 0);
      const bete: Bete = { espece: esp, x: 0, y: 0, z: 0, cap: 0, vit: 0, phase: h() * 6.283, e: petit ? 0.68 : 0.94 + h() * 0.12, robe: h(), tic: h() * 100, vif: h(), etat: "regarde", reste: 0, bx: 0, bz: 0, tete: 0, vise: 0, bas: 0, couche: 0, pente: 0, pas: 0 };
      const m: Membre = { b: bete, esp, q, recul, v: 0, vmax: vmax * (i ? 0.95 : 1), retard: i * (0.45 + h() * 0.4), etat: "attend", reste: 0, touche: false, vx: 0, vz: 0 };
      this.placer(t, m); this.cap(t, m, -cote); t.membres.push(m);
    }
    this.active = t; this.nombre++;
    this.betes.length = 0; this.betes.push(...t.membres.map((m) => m.b));
    return true;
  }
  /** Repère de mise au point : une traversée tout de suite, sans les conditions de rareté. */
  forcer(j: Joueur, opts: { esp?: EspeceGibier; manege?: Traversee["manege"]; tard?: boolean; nombre?: number } = {}, loin = 90): boolean {
    const ici = this.lire(j.x, j.z, j.y); return Boolean(ici?.trace && this.creer(j, ici.trace.r, ici.trace.k, loin, [], { ...opts, partout: true }));
  }
  vider() { this.active = null; this.betes.length = 0; this.xAvant = NaN; }

  /** Appel de phares (ou avertisseur) : une bête figée ou hésitante repart le plus souvent ; une qui attend rentre sous les arbres. */
  alerter(j: Joueur) {
    const t = this.active; if (!t || !t.reagit || Math.hypot(t.x - j.x, t.z - j.z) > 160) return;
    t.reagit = false;
    for (const m of t.membres) {
      if (m.etat === "fige" || (m.etat === "hesite" && t.repart)) { m.etat = "traverse"; m.reste = 0; t.fige.fait = true; }
      else if (m.etat === "attend" || m.etat === "hesite") m.etat = "rentre";
    }
  }

  private placer(t: Traversee, m: Membre) {
    m.b.x = t.x + t.nx * m.q + t.nz * m.recul; m.b.z = t.z + t.nz * m.q - t.nx * m.recul;
    m.b.y = this.carte.hauteurSol(m.b.x, m.b.z, t.y + 0.5);
  }
  /** Nez vers `sens` le long de la normale. */
  private cap(t: Traversee, m: Membre, sens: number) { m.b.cap = Math.atan2(t.nx * sens, -t.nz * sens); }

  private animer(dt: number, j: Joueur) {
    const t = this.active!, d = Math.hypot(t.x - j.x, t.z - j.z), s = Math.sin(j.cap), c = Math.cos(j.cap), approche = (t.x - j.x) * s - (t.z - j.z) * c > 0;
    t.age += dt;
    if (!t.partie && t.membres[0].etat === "attend") {
      if (approche && j.u > 5 && d <= Math.max(t.dmin, j.u * t.tau)) t.partie = true;
      // Arrivé tout près au pas, ou reparti ailleurs : la bête renonce
      else if (d < 25 || (t.age > 20 && (!approche || d > 250)) || t.age > 60) { t.partie = true; for (const m of t.membres) m.etat = "rentre"; }
    }
    const meneur = t.membres[0];
    for (const m of t.membres) {
      const b = m.b; b.tic += dt;
      if (m.etat === "projete") { this.glisser(t, m, dt); continue; }
      if (m.etat === "couche") { b.couche = Math.min(1, b.couche + dt * 4); b.vit = 0; continue; }
      let sens = -t.cote, vise = 0;
      if (m.etat === "attend" && t.partie) { if ((m.retard -= dt) <= 0) m.etat = "traverse"; }
      if (m.etat === "traverse") {
        vise = m.vmax;
        const dedans = m.q * t.cote, but = t.fige.q * t.cote;
        // Figée dans les phares, au milieu de la chaussée ; les suiveurs attendent derrière
        if (t.manege === "fige" && !t.fige.fait && m === meneur && dedans <= Math.max(0.2, Math.abs(but)) && approche && d < 100) { m.etat = "fige"; m.reste = t.fige.duree; t.fige.fait = true; }
        else if (t.manege === "hesite" && !t.fige.fait && m === meneur && dedans <= t.demi + 0.9) { m.etat = "hesite"; m.reste = 0.6 + t.fige.duree * 0.5; t.fige.fait = true; }
        else if (m !== meneur && (meneur.etat === "fige" || meneur.etat === "hesite") && dedans - meneur.q * t.cote < 1.4) vise = 0;
      } else if (m.etat === "fige") { m.v = 0; if ((m.reste -= dt) <= 0) m.etat = "traverse"; }
      else if (m.etat === "hesite") {
        // Au bord : un arrêt, un pas en arrière, puis elle se lance ou renonce
        vise = m.reste < 0.45 ? 1.2 : 0; sens = t.cote; if (!vise) m.v = 0;
        if ((m.reste -= dt) <= 0) m.etat = t.repart ? "traverse" : "rentre";
      } else if (m.etat === "rentre" || m.etat === "fuit") { sens = t.cote; vise = m.etat === "fuit" ? m.vmax * 1.2 : m.vmax * 0.6; if (m.q * t.cote > t.demi + 28) vise = 0; }
      if (m.etat === "rentre" && meneur.etat === "rentre" && m !== meneur) vise = m.vmax * 0.6;
      // De l'autre côté, elle s'enfonce sous les arbres et s'arrête
      if (m.etat === "traverse" && m.q * t.cote < -(t.demi + 28)) vise = 0;
      m.v += Math.max(-25 * dt, Math.min(9 * dt, vise - m.v));
      if (m.v > 0.05) { m.q += sens * m.v * dt; this.placer(t, m); this.cap(t, m, sens); b.phase = (b.phase + (m.v * dt * 6.283) / (0.9 + m.v * 0.2)) % 6.2832; }
      b.vit = m.v;
      // À l'arrêt, elle tourne la tête vers le véhicule
      b.tete = m.v < 0.5 && d < 200 ? Math.max(-1.4, Math.min(1.4, ecart(Math.atan2(j.x - b.x, b.z - j.z) - b.cap))) : b.tete * Math.max(0, 1 - 8 * dt);
      b.bas += ((m.etat === "attend" && Math.sin(b.tic * 0.4 + b.vif * 6) > 0.75 && d > 120 ? 0.8 : 0) - b.bas) * Math.min(1, dt * 3);
    }
    // Oubliée une fois loin derrière, et jamais sous les yeux
    if (t.age > 4 && t.membres.every((m) => Math.hypot(m.b.x - j.x, m.b.z - j.z) > (m.etat === "couche" ? 260 : 170) || (!approche && d > 130))) this.vider();
  }
  /** Projetée : elle glisse, puis reste couchée hors de la chaussée. */
  private glisser(t: Traversee, m: Membre, dt: number) {
    const b = m.b, v = Math.hypot(m.vx, m.vz), k = v > 0 ? Math.max(0, v - 8 * dt) / v : 0;
    m.vx *= k; m.vz *= k; b.x += m.vx * dt; b.z += m.vz * dt; b.couche = Math.min(1, b.couche + dt * 4); b.vit = 0;
    let q = (b.x - t.x) * t.nx + (b.z - t.z) * t.nz; const bord = t.demi + 1.3;
    if (Math.abs(q) < bord) { const c = q >= 0 ? 1 : -1, pousse = Math.min(bord - Math.abs(q), 4 * dt) * c; b.x += t.nx * pousse; b.z += t.nz * pousse; q += pousse; }
    if (v > 1) b.cap += dt * 3 * (b.vif - 0.5);
    b.y = this.carte.hauteurSol(b.x, b.z, t.y + 0.5);
    if (v < 0.1 && Math.abs(q) >= bord - 0.01) { m.etat = "couche"; m.q = q; }
  }

  private corps(m: Membre): Corps {
    const g = GIBIER[m.esp], e = m.b.e, masse = g.masse * e * e, sens = m.v > 0 ? m.v : 0;
    return { x: m.b.x, z: m.b.z, cap: m.b.cap, vx: Math.sin(m.b.cap) * sens, vz: -Math.cos(m.b.cap) * sens, w: 0, m: masse, I: (masse * (g.dl ** 2 + g.dL ** 2)) / 3, dl: g.dl * e, dL: g.dL * e };
  }
  /** Contact avec le véhicule du joueur : échange de quantité de mouvement, puis la bête est projetée ou s'enfuit. */
  heurter(v: Vehicule): ChocGibier | null {
    const t = this.active; if (!t || Math.abs(v.x - t.x) > 60 || Math.abs(v.z - t.z) > 60 || Math.abs(v.y - t.y) > 4) return null;
    for (const m of t.membres) {
      if (m.touche || m.etat === "couche") continue;
      if ((m.b.x - v.x) ** 2 + (m.b.z - v.z) ** 2 > 100) continue;
      const k = corpsDe(v), a = this.corps(m), c = contactBoites(k, a); if (!c) continue;
      const u0 = v.u, v0 = v.v, w0 = v.lacet, vn = heurter(k, a, c, 0.05, 0.25);
      if (vn <= 0.3) continue;
      m.touche = true;
      const degats = vitesseDegats(vn, v.masse, m.esp, v.genre === "moto");
      rendre(v, k); v.subirChoc(v.u - u0, v.v - v0, v.lacet - w0, degats);
      if (v.genre === "moto" && degats > v.aides.chocs) (v as Vehicule & { tomber(r: string): void }).tomber(`choc contre ${m.esp === "biche" ? "une biche" : "un sanglier"}`);
      if (vn > 4.5) { m.etat = "projete"; m.vx = a.vx; m.vz = a.vz; } else { m.etat = "fuit"; m.v = 2; m.vmax = GIBIER[m.esp].allure[1]; }
      t.partie = true;
      return { esp: m.esp, vn, degats, px: c.px, pz: c.pz, nx: c.nx, nz: c.nz };
    }
    return null;
  }

  /** Distance libre (m) jusqu'à une bête qui barre la route du véhicule dans la portée de la caméra ; null s'il n'y en a pas. */
  obstacle(v: Vehicule, portee: number): number | null {
    let mieux: number | null = null; const s = Math.sin(v.cap), c = Math.cos(v.cap);
    for (const m of this.active?.membres ?? []) {
      if (m.touche) continue;
      const dx = m.b.x - v.x, dz = m.b.z - v.z, lo = dx * s - dz * c, la = dx * c + dz * s, gap = lo - v.gabarit.demiLongueur - GIBIER[m.esp].dl;
      if (gap < -0.5 || gap > portee) continue;
      const vl = m.v * (Math.sin(m.b.cap) * c + Math.cos(m.b.cap) * s), plus = la + vl * Math.min(1.5, Math.max(0, gap) / Math.max(3, v.u)), large = v.gabarit.demiLargeur + GIBIER[m.esp].dL;
      // Devant maintenant, ou elle y sera quand on arrivera
      if (Math.abs(la) > large && Math.abs(plus) > large && la * plus > 0) continue;
      if (mieux === null || gap < mieux) mieux = Math.max(0, gap);
    }
    return mieux;
  }

  private vuDepuis = 0;
  /** À appeler à chaque image : une fois la bête vue (tirage unique de la traversée), rend ce qu'il reste de distance, à suivre pour freiner. */
  detecter(v: Vehicule, e: Equipement, nuit: number, dt: number): (() => number | null) | null {
    const t = this.active;
    if (!t || t.vu || v.ennuis.camera || t.tirage >= chanceDetection(e, v.genre === "moto")) return null;
    const portee = porteeDetection(t.portee, nuit);
    if (this.obstacle(v, portee) === null) { this.vuDepuis = 0; return null; }
    // La caméra confirme avant d'agir : de nuit, c'est tard
    if ((this.vuDepuis += dt) < 0.2 + 0.15 * nuit) return null;
    this.vuDepuis = 0; t.vu = 1;
    return () => (this.active === t ? this.obstacle(v, portee + 10) : null);
  }

  /** Yeux renvoyant les phares : deux points par bête qui regarde à peu près vers le véhicule. Rend [x, y, z, …]. */
  yeux(x: number, z: number, out: number[] = []): number[] {
    out.length = 0;
    for (const m of this.active?.membres ?? []) {
      if (m.etat === "couche" || m.etat === "projete") continue;
      const b = m.b, D = Math.hypot(x - b.x, z - b.z); if (D > 220 || D < 14) continue;
      const nez = b.cap + b.tete; if (Math.abs(ecart(Math.atan2(x - b.x, b.z - z) - nez)) > 1.7) continue;
      const s = Math.sin(b.cap), c = Math.cos(b.cap), L = (m.esp === "biche" ? 0.6 : 0.45) * b.e, h = (m.esp === "biche" ? 1.55 : 0.72) * b.e;
      const sn = Math.sin(nez), cn = Math.cos(nez), tete = (m.esp === "biche" ? 0.3 : 0.18) * b.e, X = b.x + s * L + sn * tete, Z = b.z - c * L - cn * tete, l = 0.08 * b.e;
      out.push(X + cn * l, b.y + h - b.bas * 0.5, Z + sn * l, X - cn * l, b.y + h - b.bas * 0.5, Z - sn * l);
    }
    return out;
  }}
