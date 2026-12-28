/**
 * Karts qui tournent avec le joueur : même fiche et même calcul que le sien, conduits par des pilotes simulés.
 * Chacun suit la trajectoire de course à la vitesse que permet son kart, avec son talent, ses petites fautes et sa façon de doubler. Sans DOM.
 */
import type { PointsCircuit } from "./carte/circuit.ts";
import { testerObstacle, type Obstacle } from "./chocs.ts";
import { projeterCircuit } from "./chrono.ts";
import { KART_LOCATION } from "./karts.ts";
import { NIVEAUX } from "./physique/aides.ts";
import { contactBoites, corpsDe, heurter, rendre } from "./physique/collisions.ts";
import { COMMANDES_NEUTRES, type Commandes, type LecteurSol, type Sol, type Vehicule } from "./physique/vehicule.ts";
import { Voiture } from "./physique/voiture.ts";
import type { CallbackChocUsagers, Usager } from "./trafic.ts";
import { tracerLigne, type Trajectoire, vitessesLigne } from "./trajectoire.ts";

export const KARTS_MAX = 12, TYPE_KART = 0;
/** Allure du plateau : part de la vitesse possible, du plus lent au plus rapide. */
export const NIVEAUX_KARTS: Record<string, [string, number, number, string]> = {
  loisir: ["Loisir", 0.78, 0.87, "Des débutants : ils freinent tôt et laissent la place."],
  regulier: ["Réguliers", 0.86, 0.93, "Des habitués, qui se tiennent à quelques dixièmes."],
  rapide: ["Rapides", 0.93, 0.985, "Ils prennent la corde et freinent tard."],
  melange: ["Mélangés", 0.79, 0.985, "Tous les niveaux, tirés au hasard."],
};
export const CONDUITES_KARTS: Record<string, [string, number, string]> = {
  corrects: ["Corrects", 0, "Ils laissent la largeur d'un kart et ne poussent pas."],
  accrocheurs: ["Accrocheurs", 0.45, "Ils plongent à l'intérieur et se touchent parfois."],
  dangereux: ["Dangereux", 1, "Freinages trop tardifs, portes fermées, contacts : restez méfiant."],
};
/** Pas de calcul des autres karts, s : quatre fois moins fin que celui du joueur, pour tenir sur téléphone. */
const PAS_IA = 0.004;
const LARGEUR = KART_LOCATION.largeur, LONGUEUR = KART_LOCATION.longueur, borne = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Tour idéal d'un kart sur cette piste, selon l'adhérence du moment. */
export class Piste {
  readonly c: PointsCircuit; readonly ligne: number; readonly t: Trajectoire; v: Float64Array; mu = 0; readonly L: number;
  constructor(c: PointsCircuit, ligne: number) { this.c = c; this.ligne = ligne; this.L = c.points.length * c.pas; this.t = tracerLigne(c, LARGEUR / 2 + 0.12); this.v = new Float64Array(c.points.length); this.regler(1); }
  /** `mu` : adhérence des pneus et du sol réunis, 1 sur le sec sans aide. */
  regler(mu: number) { if (Math.abs(mu - this.mu) < 0.01) return; this.mu = mu; const g = 9.81 * mu * KART_LOCATION.pneuAvant.mu; this.v = vitessesLigne(this.c, this.t, g * 0.84, g * 0.42, 25); }
  /** Distance parcourue depuis la ligne, 0 à L. */
  depuis(i: number) { const n = this.c.points.length; return (((i - this.ligne) % n) + n) % n * this.c.pas; }
}

export interface Voisin { i: number; d: number; u: number }
/** Un pilote : regarde sa piste et ses voisins, rend des commandes. */
export class PiloteKart {
  readonly v: Voiture; talent: number; audace: number; rang: number;
  i = -1; d = 0; tours = 0; arrive = 0; temps = 0;
  private decale = 0; private vise = 0; private cmd: Commandes = { ...COMMANDES_NEUTRES }; private faute = 0; private genre = 0; private prochaine: number; private bloque = 0; private prec = -1; private mur = 0; private recule = 0; private alea: () => number;
  constructor(v: Voiture, talent: number, audace: number, rang: number, alea: () => number) { this.v = v; this.talent = talent; this.audace = audace; this.rang = rang; this.alea = alea; this.prochaine = 12 + alea() * 30; }
  /** Kart posé ailleurs : la position se cherche à nouveau sur toute la boucle. */
  recaler() { this.i = this.prec = -1; this.decale = this.vise = this.bloque = this.faute = this.mur = this.recule = 0; }
  toucher() { this.mur = Math.max(this.mur, 0.25); }
  /** Bloqué depuis trop longtemps : à remettre en piste. */
  get perdu() { return this.bloque > 5; }
  situer(p: Piste) {
    const c = p.c, n = c.points.length, q = projeterCircuit(c, this.v.x, this.v.z, this.i), a = c.points[q.i]; this.i = q.i; this.d = (this.v.x - a.x) * -a.tz + (this.v.z - a.z) * a.tx;
    const r = (((q.i - p.ligne) % n) + n) % n; if (this.prec >= 0) { if (this.prec > n * 0.75 && r < n * 0.25) this.tours++; else if (this.prec < n * 0.25 && r > n * 0.75) this.tours--; } this.prec = r;
  }
  /** Distance de course : tours et mètres. */
  progres(p: Piste) { return this.tours * p.L + p.depuis(this.i); }
  conduire(p: Piste, voisins: readonly Voisin[], dt: number): Commandes {
    const { c, t } = p, n = c.points.length, v = this.v, u = Math.max(0, v.u), cmd = this.cmd, demi = c.demi[this.i], surLigne = (m: number) => (this.i + Math.round(m / c.pas) + n) % n;
    // Petites fautes : freinage tardif, corde manquée ou lever de pied hésitant
    this.prochaine -= dt; if (this.faute > 0) this.faute -= dt; else if (this.prochaine < 0) { this.faute = 0.8 + this.alea() * 1.2; this.genre = Math.floor(this.alea() * 3); this.prochaine = (18 + this.alea() * 45) * (0.5 + this.talent * 0.6) / (1 + this.audace); }
    const f = this.faute > 0 ? this.genre : -1;
    let plafond = Infinity, cible = 0;
    for (const o of voisins) {
      let ds = (o.i - this.i) * c.pas; if (ds > p.L / 2) ds -= p.L; else if (ds < -p.L / 2) ds += p.L; if (ds < -2.6 || ds > 5 + u * 0.75) continue;
      const lat = o.d - this.d, marge = LARGEUR + 0.35 - 0.3 * this.audace;
      if (Math.abs(ds) < LONGUEUR + 0.3) { // côte à côte : chacun garde sa file
        if (Math.abs(lat) < marge + 0.3) cible += -Math.sign(lat || (this.rang % 2 ? 1 : -1)) * (marge + 0.3 - Math.abs(lat)) * (1 - 0.6 * this.audace); if (ds > 0.8 && Math.abs(lat) < LARGEUR * 0.8) plafond = Math.min(plafond, Math.max(2, o.u - 0.5)); continue;
      }
      if (ds < 0) continue; const j = surLigne(ds), ecart = o.d - (t.e[j] + this.decale), vite = u - o.u;
      if (Math.abs(ecart) < marge) {
        // Il gêne : passer du côté où il reste le plus de place, l'intérieur du prochain virage de préférence.
        const large = c.demi[j] - LARGEUR / 2, k = t.k[surLigne(ds + u * 0.8)], droite = large - o.d + (k > 0.01 ? 0.8 : 0), gauche = large + o.d + (k < -0.01 ? 0.8 : 0), cote = droite > gauche ? 1 : -1, place = Math.max(droite, gauche);
        if (place > marge - 0.25 * this.audace && (vite > -0.6 || this.audace > 0.3)) cible = o.d + cote * marge - t.e[j];
        // Tant que l'écart n'est pas fait, on reste derrière.
        if (Math.abs(lat) < LARGEUR * 0.95) { const garde = LONGUEUR + 0.5 - 0.35 * this.audace; plafond = Math.min(plafond, Math.max(1.5, o.u + (ds - garde) * (1.6 + this.audace))); }
      }
    }
    this.vise += (cible - this.vise) * Math.min(1, dt * 3); this.decale += borne(this.vise - this.decale, -2.6 * dt, 2.6 * dt);
    const loin = 2.6 + u * 0.27, j = surLigne(loin), marge = LARGEUR / 2 + 0.05, e = borne(t.e[j] + this.decale + (f === 1 ? -Math.sign(t.k[j]) * 0.9 : 0), -c.demi[j] + marge, c.demi[j] - marge), q = c.points[j], dx = q.x - q.tz * e - v.x, dz = q.z + q.tx * e - v.z, D = Math.hypot(dx, dz) || 1, a = angle(Math.atan2(dx, -dz) - v.cap);
    // Angle des roues qui mène au point visé, puis part de la course de volant que l'aide au pilotage laisse à cette vitesse.
    const K = v.fiche, roue = Math.atan((2 * Math.sin(a) * K.empattement) / D) * (1 + (u / 24) ** 2 * 0.9) + borne(v.glissade * 0.4, -0.1, 0.1), mu = K.pneuAvant.mu * p.mu, max = Math.min(K.braquage, Math.atan((K.empattement * 9.81 * mu) / Math.max(1, u * u)) + 0.115 - 0.07 * borne((u - 6) / 14, 0, 1));
    cmd.direction = borne(roue / max, -1, 1);
    const ici = Math.min(p.v[surLigne(u * 0.1)], p.v[surLigne(u * 0.22)]) * this.talent * (f === 0 ? 1.07 : f === 2 ? 0.9 : 1), hors = Math.abs(this.d) > demi + 0.3, voulu = Math.min(ici * (hors ? 0.75 : 1), plafond), manque = voulu - u;
    cmd.gaz = borne(0.35 + manque * 0.9, 0, 1); cmd.freinAvant = borne((-manque - 0.25) * 0.55, 0, 1); if (cmd.freinAvant > 0) cmd.gaz = 0; cmd.freinMain = 0;
    if (this.mur > 0) { this.mur -= dt; cmd.gaz *= 0.6; } // touché : il lève un instant
    // Contre une barrière : reculer un peu en contrebraquant, puis repartir
    this.bloque = v.vitesse < 0.7 ? this.bloque + dt : Math.max(0, this.bloque - dt * 0.6); if (this.bloque > 1.3 && this.recule <= 0) this.recule = 1.8;
    if (this.recule > 0) { this.recule -= dt; cmd.gaz = 0; cmd.freinAvant = 1; cmd.direction = -cmd.direction; }
    return cmd;
  }
}

export interface EtatKart { v: Voiture; livree: number }
export class TraficKarts {
  usagers: Usager[] = []; pilotes: PiloteKart[] = [];
  readonly piste: Piste; private sol: LecteurSol; private autour: (x: number, z: number) => Obstacle[];
  private alea: () => number; private reste = 0; private depuisMesure = 9; private solVu: Sol = { hauteur: 0, mu: 1, roulement: 0.015 };
  /** Vrai pendant le compte à rebours : les karts attendent, moteur au ralenti. */
  attente = false;
  allure = "melange"; conduite = "corrects"; adherence = NIVEAUX.route.aides.adherence;
  /** Livrée du joueur, que personne d'autre ne porte. */
  livreeJoueur = 0; pluie = false;
  constructor(c: PointsCircuit, ligne: number, sol: LecteurSol, autour: (x: number, z: number) => Obstacle[], alea: () => number = Math.random) { this.piste = new Piste(c, ligne); this.sol = sol; this.autour = autour; this.alea = alea; }

  private creer(rang: number): PiloteKart {
    const v = new Voiture(KART_LOCATION); v.aides = { ...NIVEAUX.route.aides, adherence: this.adherence }; v.consoFacteur = 0; v.tempAv = v.tempAr = 65; return new PiloteKart(v, 0.9, 0, rang, this.alea);
  }
  /** Tire le talent et le caractère de chacun ; `n` karts en tout. */
  private peupler(n: number) {
    n = Math.max(0, Math.min(KARTS_MAX, n)); while (this.pilotes.length < n) this.pilotes.push(this.creer(this.pilotes.length + 1)); this.pilotes.length = n; const [, bas, haut] = NIVEAUX_KARTS[this.allure] ?? NIVEAUX_KARTS.melange, [, a] = CONDUITES_KARTS[this.conduite] ?? CONDUITES_KARTS.corrects;
    this.pilotes.forEach((p, i) => { p.talent = bas + (haut - bas) * borne((i + this.alea()) / Math.max(1, n), 0, 1); p.audace = borne(a * (0.7 + 0.6 * this.alea()), 0, 1); p.v.aides.adherence = this.adherence; });
    this.usagers = this.pilotes.map((p, i) => ({ ...corpsDe(p.v), type: TYPE_KART, teinte: i, nom: "un kart", sens: 1, s: 0, d: 0, vit: 0, freine: false, klaxon: 0, bloque: 0, deport: false, libre: 0, tour: 0, biais: 0, clignotant: 0 }));
  }
  /** Karts répartis sur tout le tour, lancés, loin du joueur. */
  regler(n: number, x: number, z: number) {
    this.peupler(n); const N = this.piste.c.points.length, i0 = projeterCircuit(this.piste.c, x, z).i; this.pilotes.forEach((p, k) => this.remettre(k, i0 + Math.round((N * (k + 0.8)) / (this.pilotes.length + 0.8)), 0.8));
  }
  /** Départ arrêté : les karts prennent les places de la grille, sauf celle du joueur. */
  aligner(n: number, places: readonly { x: number; z: number; cap: number }[], joueur: number) {
    this.peupler(n); const libres = places.filter((_, i) => i !== joueur), ordre = [...this.pilotes].sort((a, b) => b.talent - a.talent); ordre.forEach((p, k) => { const q = libres[k]; p.v.placer(q.x, q.z, q.cap, this.sol, 0); p.recaler(); p.situer(this.piste); p.tours = -1; p.arrive = p.temps = 0; }); this.attente = true; this.synchroniser();
  }
  private remettre(k: number, i: number, part: number) {
    const { c, t, v } = this.piste, N = c.points.length, j = ((i % N) + N) % N, q = c.points[j], p = this.pilotes[k]; p.v.placer(q.x - q.tz * t.e[j], q.z + q.tx * t.e[j], Math.atan2(q.tx, -q.tz), this.sol, v[j] * p.talent * part); p.recaler(); p.situer(this.piste); this.copier(k);
  }
  private copier(k: number) { const p = this.pilotes[k], o = this.usagers[k]; Object.assign(o, corpsDe(p.v), { d: p.d, s: this.piste.depuis(p.i), vit: Math.max(0, p.v.u), tour: p.v.roues[2].tour, y: p.v.y, braquage: p.v.braquage }); }
  private synchroniser() { this.pilotes.forEach((_, k) => this.copier(k)); }
  /** Contact : personne ne part en épave ; le pilote lève un instant. */
  liberer(o: Usager) { const k = this.usagers.indexOf(o); if (k >= 0) this.pilotes[k].toucher(); }
  /** Fait de la place là où le joueur arrive. */
  degager(x: number, z: number, r = 12) { this.usagers.forEach((o, k) => { if (Math.hypot(o.x - x, o.z - z) < r && !this.attente) this.remettre(k, this.pilotes[k].i + 60 + k * 9, 0.8); }); }

  pas(dt: number, joueur: Vehicule, onChoc?: CallbackChocUsagers) {
    const { c } = this.piste, n = this.pilotes.length; if (!n) return;
    // Adhérence du sol, relue de temps en temps : une averse ralentit tout le monde.
    if ((this.depuisMesure += dt) > 0.5) { this.depuisMesure = 0; const q = c.points[this.pilotes[0].i]; this.solVu = this.sol(q.x, q.z); this.piste.regler(this.adherence * this.solVu.mu); }
    // Le choc du joueur est tombé sur l'usager : il revient au kart avant le calcul.
    for (let k = 0; k < n; k++) { const o = this.usagers[k], p = this.pilotes[k]; if (o.x !== p.v.x || o.z !== p.v.z || o.w !== p.v.lacet) { const u = p.v.u, w = p.v.v; rendre(p.v, o); p.v.subirChoc(p.v.u - u, p.v.v - w, 0, 1); } p.situer(this.piste); }
    const pj = projeterCircuit(c, joueur.x, joueur.z), a = c.points[pj.i], voisins: Voisin[] = this.pilotes.map((p) => ({ i: p.i, d: p.d, u: p.v.u })); if (pj.bord < 3) voisins.push({ i: pj.i, d: (joueur.x - a.x) * -a.tz + (joueur.z - a.z) * a.tx, u: joueur.u });
    const pas = Math.max(1, Math.round((dt + this.reste) / PAS_IA)); this.reste += dt - pas * PAS_IA;
    for (let k = 0; k < n; k++) {
      const p = this.pilotes[k], v = p.v; if (this.attente) { this.usagers[k].freine = true; continue; } const cmd = p.conduire(this.piste, voisins.filter((_, i) => i !== k), dt); if (p.arrive) { cmd.gaz *= 0.6; } p.temps += dt;
      // Sur la piste, le sol se lit dans le tracé ; dehors, dans la carte.
      const lire: LecteurSol = (x, z) => { const n = c.points.length; let i = p.i, q = c.points[i], s = (x - q.x) * q.tx + (z - q.z) * q.tz; if (s < 0) { i = (i + n - 1) % n; q = c.points[i]; s = (x - q.x) * q.tx + (z - q.z) * q.tz; } const d = (x - q.x) * -q.tz + (z - q.z) * q.tx; if (Math.abs(d) > c.demi[i] - 0.05) return this.sol(x, z); const r = c.points[(i + 1) % n], t = borne(s / c.pas, 0, 1.5); return { hauteur: q.y + (r.y - q.y) * t + (q.devers + (r.devers - q.devers) * t) * d, mu: this.solVu.mu, roulement: 0.015, eau: this.solVu.eau }; };
      for (let q = 0; q < pas; q++) v.pas(cmd, lire, PAS_IA);
      this.usagers[k].freine = cmd.freinAvant > 0.05; if (p.perdu && Math.hypot(v.x - joueur.x, v.z - joueur.z) > 9) this.remettre(k, p.i + 4, 0.2);
    }
    if (this.attente) return; this.synchroniser(); let bouge = false;
    for (let i = 0; i < n; i++) {
      const o = this.usagers[i];
      for (let k = i + 1; k < n; k++) { const b = this.usagers[k]; if (Math.abs(o.x - b.x) > 3 || Math.abs(o.z - b.z) > 3) continue; const q = contactBoites(o, b); if (!q) continue; const vn = heurter(o, b, q, 0.25, 0.12); bouge = true; this.pilotes[i].toucher(); this.pilotes[k].toucher(); if (vn > 0.8) onChoc?.(o, b, q, Math.min(vn, 4)); }
      if (Math.abs(this.pilotes[i].d) > c.demi[this.pilotes[i].i] - 0.9) for (const ob of this.autour(o.x, o.z)) { const q = testerObstacle(o, ob); if (q) { heurter(o, null, q, 0.15, 0.12); bouge = true; } }
    }
    if (bouge) this.pilotes.forEach((p, k) => { const o = this.usagers[k]; if (o.x !== p.v.x || o.z !== p.v.z || o.w !== p.v.lacet) { rendre(p.v, o); this.copier(k); } });
  }
}
