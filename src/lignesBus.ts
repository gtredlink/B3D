// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Lignes de bus : arrêts, parcours et déroulement d'un service. Données pures ; le décor est dans `modeleArret.ts`, le jeu dans `vieBus.ts`.
 *
 * Aucune coordonnée en dur : les arrêts naissent des lieux de la carte (gare, plage, école…), posés à droite de la chaussée à l'abscisse libre la plus
 * proche. Une carte agrandie donne d'autres lignes, sans rien changer ici.
 * Repère d'un quai : `u` s'éloigne de la route depuis la bordure, `w` avance dans le sens de la marche ; w = 0 est la porte avant.
 */
import type { Biome, Carte, TronconRoute } from "./carte/types.ts";
import { centreObstacle, type Obstacle } from "./chocs.ts";
import { fondsDe, localDe, mondeDe } from "./fondLieux.ts";
import { campagneDe } from "./campagne.ts";
import type { GenreLieu, LieuTaxi } from "./lieux.ts";
import { SEUIL_CONFORT } from "./livraisons.ts";

export type Sens = 1 | -1;
export interface Quai {
  id: string; nom: string; genre: GenreLieu | null; zone: string; route: string; s: number; sens: Sens;
  /** Point de la bordure à hauteur de la porte avant, et cap de circulation. */
  x: number; z: number; cap: number; biome: Biome; urbain: boolean; variante: number;
}
/** Longueur du quai derrière et devant la porte avant, et profondeur libre exigée (trottoir de ville, bas-côté ailleurs). */
export const QUAI = { arriere: 11.5, avant: 3.2, ville: 2.5, campagne: 4.2 } as const;
/** Abri (dos vers l'extérieur), poteau et corbeille : demi-profondeur, demi-longueur, centre. Mêmes cotes pour le dessin et les chocs. */
export const ABRI = { u: 2.05, w: -4.1, du: 0.45, dw: 1.75 } as const, POTEAU = { u: 0.75, w: 1.1 } as const, CORBEILLE = { u: 2.05, w: -1.75 } as const;
/** Arbre et massif derrière le quai, hors des villes. */
export const ARBRE = { u: 3.3, w: 1.6 } as const;
export const placeQuai = (q: Quai, u: number, w: number) => mondeDe(q, u, -w);
export function obstaclesQuai(q: Quai): Obstacle[] {
  const p = placeQuai(q, ABRI.u, ABRI.w), m = placeQuai(q, POTEAU.u, POTEAU.w), c = placeQuai(q, CORBEILLE.u, CORBEILLE.w), a = placeQuai(q, ARBRE.u, ARBRE.w);
  return [{ forme: "boite", x: p.x, z: p.z, cap: q.cap, dl: ABRI.du, dL: ABRI.dw, nom: "l'abribus" }, { ...m, r: 0.08, nom: "le poteau d'arrêt" }, { ...c, r: 0.24, nom: "une corbeille" }, ...(q.urbain ? [] : [{ ...a, r: 0.2, nom: "un arbre" }])] as Obstacle[];
}

const long = (r: TronconRoute) => r.points[r.points.length - 1].s - r.points[0].s;
/** Point de l'axe à l'abscisse `s` (comptée depuis le début du tronçon). */
export function axe(r: TronconRoute, s: number) {
  const P = r.points, S = P[0].s + s; let a = 0, b = P.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (P[m].s <= S) a = m; else b = m; }
  const p = P[a], q = P[b], f = Math.min(1, Math.max(0, (S - p.s) / Math.max(0.01, q.s - p.s))), tx = p.tx + (q.tx - p.tx) * f, tz = p.tz + (q.tz - p.tz) * f, n = Math.hypot(tx, tz) || 1;
  return { i: a, x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f, z: p.z + (q.z - p.z) * f, tx: tx / n, tz: tz / n, courbure: Math.max(Math.abs(p.courbure), Math.abs(q.courbure)) };
}
/** Un autobus de douze mètres y passe : revêtue, assez large, hors circuit. */
export const desservable = (r: TronconRoute) => (r.surface === "bitume" || r.surface === "paves") && (r.largeur >= 7 || r.bretelle !== undefined) && !r.id.startsWith("circuit") && r.points.length > 7;
/** Lampadaires, bornes et arbres d'alignement restent, sauf devant les portes et à la place de l'abri, du poteau et de la corbeille (u0, u1, w0, w1). */
const GENE_ARBRE = [ARBRE.u - 0.5, ARBRE.u + 0.5, ARBRE.w - 0.5, ARBRE.w + 0.5] as const, GENE = [[0, 1.7, -1.1, 1.5], [0, 1.2, -6.3, -4.3], [ABRI.u - ABRI.du - 0.15, ABRI.u + ABRI.du, ABRI.w - ABRI.dw - 0.2, ABRI.w + ABRI.dw + 0.2], [1.75, 2.35, -2.05, -1.45]] as const;
const hacher = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };

/** Quai à droite, à l'abscisse `s` ; null si la place manque (virage, pente, carrefour, aire, bâtiment, eau, mobilier). */
export function poserQuai(carte: Carte, r: TronconRoute, sens: Sens, s: number, nom: string, genre: GenreLieu | null): Quai | null {
  const L = long(r), avant = (w: number) => s + sens * w, ville = Boolean(sens > 0 ? r.trottoirD : r.trottoirG);
  if (!desservable(r) || r.niveau !== 0 || r.voies > 2 || r.sensUnique || r.terrePlein || Math.min(avant(-QUAI.arriere), avant(QUAI.avant)) < 26 || Math.max(avant(-QUAI.arriere), avant(QUAI.avant)) > L - 26) return null;
  const p = axe(r, s), cap = Math.atan2(sens * p.tx, -sens * p.tz), q0 = { x: p.x - sens * p.tz * (r.largeur / 2), z: p.z + sens * p.tx * (r.largeur / 2), cap }, large = sens > 0 ? r.surLargeurD : r.surLargeurG, trottoir = sens > 0 ? r.trottoirD : r.trottoirG;
  for (let w = -QUAI.arriere - 8; w <= QUAI.avant + 8; w += 3) { const a = axe(r, avant(w)); if (a.courbure > 0.006 || (large?.[a.i] ?? 0) > 0.05 || (large?.[a.i + 1] ?? 0) > 0.05 || (ville && w > -QUAI.arriere - 1 && w < QUAI.avant + 1 && !((trottoir?.[a.i] ?? 0) > 0.12))) return null; }
  const a0 = axe(r, avant(-QUAI.arriere)), a1 = axe(r, avant(QUAI.avant)); if (Math.abs(a1.y - a0.y) / (QUAI.arriere + QUAI.avant) > 0.06) return null;
  const prof = ville ? QUAI.ville : QUAI.campagne;
  for (let w = -QUAI.arriere; w <= QUAI.avant + 0.01; w += 2.1) for (const u of [0.5, prof / 2, prof]) {
    const m = mondeDe(q0, u, -w); if (carte.estDansEau?.(m.x, m.z) || (carte.bordRoute?.(m.x, m.z) ?? 9) < Math.min(0.2, u - 0.3) || Math.abs(carte.hauteurSol(m.x, m.z) - axe(r, avant(w)).y) > (ville ? 0.35 : 0.55)) return null;
  }
  const libre = (o: Obstacle) => { const c = centreObstacle(o), l = localDe(q0, c.x, c.z), a = o.forme === "boite" ? o.cap - cap : 0, S = Math.abs(Math.sin(a)), C = Math.abs(Math.cos(a)), du = o.forme === "boite" ? C * o.dl + S * o.dL : c.demi, dw = o.forme === "boite" ? S * o.dl + C * o.dL : c.demi;
    // Un mur ne touche le quai nulle part ; un simple poteau reste s'il ne gêne ni les portes, ni l'abri, ni le poteau d'arrêt.
    return !(o.forme === "boite" || o.forme === "segment" ? [[0, prof, -QUAI.arriere, QUAI.avant] as const] : ville ? GENE : [...GENE, GENE_ARBRE]).some(([u0, u1, w0, w1]) => l.x > u0 - du && l.x < u1 + du && -l.z > w0 - dw && -l.z < w1 + dw); };
  for (const w of [-10, -5, 0, 3]) { const m = mondeDe(q0, 1.5, -w); if (!carte.autour(m.x, m.z).every(libre)) return null; }
  // Ni sur le terrain d'un lieu ou sa voie d'accès, ni devant une ferme ou un enclos.
  const coins = [[0.3, -QUAI.arriere], [0.3, 0], [0.3, QUAI.avant], [prof, -QUAI.arriere], [prof, -5], [prof, QUAI.avant]].map(([u, w]) => mondeDe(q0, u, -w)), camp = campagneDe(carte);
  for (const f of [...fondsDe(carte), ...(camp ? [...camp.fermes, ...camp.habitations.maisons].map((g) => g.fond) : [])]) {
    if (Math.hypot(f.cx - q0.x, f.cz - q0.z) > f.r + 60) continue;
    for (const c of coins) { const l = localDe(f.l, c.x, c.z); if (f.plan && l.x > f.x0 - 1 && l.x < f.x0 + f.plan.P + 1 && Math.abs(l.z - f.z0 - (f.m * (f.plan.w0 + f.plan.w1)) / 2) < (f.plan.w1 - f.plan.w0) / 2 + 1) return null; if (f.large && l.x > f.xRoute - 1 && l.x < f.x0 + 1 && Math.abs(l.z - f.zA) < f.large / 2 + 1) return null; }
  }
  for (const e of camp?.enclos ?? []) if (Math.hypot(e.x - q0.x, e.z - q0.z) < e.r + 20 && coins.some((c) => { const l = localDe(e.l, c.x, c.z); return l.x > e.x0 - 1 && l.x < e.x1 + 1 && l.z > e.z0 - 1 && l.z < e.z1 + 1; })) return null;
  const id = `${r.id}:${Math.round(s)}:${sens}`; return { id, nom, genre, zone: r.zone, route: r.id, s, sens, ...q0, biome: carte.lireBiome?.(q0.x, q0.z) ?? "plaine", urbain: ville, variante: hacher(id) % 4 };
}

const emprises = new WeakMap<TronconRoute, readonly [number, number, number, number]>();
/** Distance (m) d'un point au rectangle qui contient une route : évite d'en relire tous les points. */
function hors(r: TronconRoute, l: { x: number; z: number }): number {
  let e = emprises.get(r);
  if (!e) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of r.points) { a = Math.min(a, p.x); b = Math.min(b, p.z); c = Math.max(c, p.x); d = Math.max(d, p.z); } emprises.set(r, (e = [a, b, c, d])); }
  return Math.hypot(Math.max(e[0] - l.x, 0, l.x - e[2]), Math.max(e[1] - l.z, 0, l.z - e[3]));
}
/** Quais d'un lieu, dans chaque sens : l'abscisse libre la plus proche du lieu, sur sa propre route. */
export function quaisDe(carte: Carte, l: LieuTaxi): Quai[] {
  let r: TronconRoute | null = null, s0 = 0, d = 60; for (const q of carte.routes) if (desservable(q) && q.niveau === 0 && !(hors(q, l) >= d)) for (const p of q.points) { const e = Math.hypot(p.x - l.x, p.z - l.z); if (e < d) { d = e; r = q; s0 = p.s - q.points[0].s; } }
  if (!r) return []; const out: Quai[] = [];
  for (const sens of [1, -1] as Sens[]) for (let k = 0; k < 60; k++) { const q = poserQuai(carte, r, sens, s0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 9, l.nom, l.genre); if (q) { out.push(q); break; } }
  return out;
}

// --- Trajets : un bus ne fait pas demi-tour. Le graphe se parcourt donc par (tronçon, sens).
export interface Bout { route: number; sens: Sens; s0: number; s1: number }
export interface Trajet { bouts: Bout[]; longueur: number; /** Durée (s) à allure tranquille. */ duree: number }
/** Tronçon pris dans un sens, coût pour l'atteindre (s) et tronçon d'avant. */
interface Etat { route: number; sens: Sens; cout: number; de: Etat | null }
export class ReseauBus {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly routes: readonly TronconRoute[]; private rang = new Map<string, number>(); private depuis = new Map<number, { route: number; sens: Sens }[]>();
  constructor(routes: readonly TronconRoute[]) {
    this.routes = routes;
    routes.forEach((r, i) => { this.rang.set(r.id, i); if (!desservable(r) || r.noeudDepart === undefined || r.noeudArrivee === undefined) return; const mettre = (n: number, sens: Sens) => (this.depuis.get(n) ?? this.depuis.set(n, []).get(n)!).push({ route: i, sens }); mettre(r.noeudDepart, 1); if (!r.sensUnique) mettre(r.noeudArrivee, -1); });
  }
  private temps(i: number, l: number) { return l / ((Math.min(90, this.routes[i].vitesseMax) / 3.6) * 0.68); }
  private bouts = new Map<number, { x: number; z: number }>();
  private bout(i: number, sens: Sens, fin: boolean) { const k = i * 4 + (sens > 0 ? 2 : 0) + (fin ? 1 : 0); let b = this.bouts.get(k); if (!b) this.bouts.set(k, (b = this.calculerBout(i, sens, fin))); return b; }
  private calculerBout(i: number, sens: Sens, fin: boolean) { const P = this.routes[i].points, p = (sens > 0) === fin ? P[P.length - 1] : P[0]; return { x: p.tx * sens, z: p.tz * sens }; }
  private atteints = new WeakMap<Quai, Etat[]>();
  /** Tout ce qu'un bus parti du quai `a` peut atteindre, du plus proche au plus lointain. Gardé : la préparation des lignes repart cent fois des mêmes quais. */
  private explorer(a: Quai): Etat[] {
    const deja = this.atteints.get(a); if (deja) return deja;
    const ra = this.rang.get(a.route)!, La = long(this.routes[ra]), ordre: Etat[] = [];
    // `ouverts` : ce qui reste à examiner, dans le même ordre ; les états finis n'y sont plus relus.
    const etats = new Map<number, Etat>(), ouverts = new Map<number, Etat>(), cle = (i: number, s: Sens) => i * 2 + (s < 0 ? 1 : 0);
    const ouvrir = (n: number, cout: number, de: Etat | null, sortie: { x: number; z: number }, vientDe: number) => {
      for (const { route, sens } of this.depuis.get(n) ?? []) {
        const e = this.bout(route, sens, false), droit = sortie.x * e.x + sortie.z * e.z; if (route === vientDe && droit < 0) continue;
        const de0 = this.routes[vientDe], vers0 = this.routes[route]; // sur autoroute, on ne change de sens que par le giratoire d'un échangeur
        if (droit < 0 && (de0.terrePlein || de0.bretelle) && (vers0.terrePlein || vers0.bretelle) && de0.bretelle !== "sortie" && vers0.bretelle !== "entree") continue;
        const c = cout + (droit < -0.6 ? 90 : droit < 0.3 ? 8 : 0), k = cle(route, sens), deja = etats.get(k); if (deja && deja.cout <= c) continue;
        const e2: Etat = { route, sens, cout: c, de }; etats.set(k, e2); ouverts.set(k, e2);
      }
    };
    const r0 = this.routes[ra]; ouvrir(a.sens > 0 ? r0.noeudArrivee! : r0.noeudDepart!, this.temps(ra, a.sens > 0 ? La - a.s : a.s), null, this.bout(ra, a.sens, true), ra);
    for (;;) {
      let e: Etat | null = null; for (const x of ouverts.values()) if (!e || x.cout < e.cout) e = x;
      if (!e) break; ouverts.delete(cle(e.route, e.sens)); ordre.push(e); const r = this.routes[e.route];
      ouvrir(e.sens > 0 ? r.noeudArrivee! : r.noeudDepart!, e.cout + this.temps(e.route, long(r)), e, this.bout(e.route, e.sens, true), e.route);
    }
    this.atteints.set(a, ordre); return ordre;
  }
  /** Plus court trajet du quai `a` au premier venu des quais `vers`, sans demi-tour. */
  aller(a: Quai, vers: readonly Quai[]): { quai: Quai; trajet: Trajet } | null {
    const ra = this.rang.get(a.route)!, La = long(this.routes[ra]), but = vers.map((q) => ({ q, i: this.rang.get(q.route)! }));
    let mieux: { quai: Quai; cout: number; de: Etat | null } | null = null;
    const viser = (cout: number, i: number, sens: Sens, de: Etat | null, s: number) => { for (const { q, i: k } of but) if (k === i && q.sens === sens) { const reste = sens > 0 ? q.s - s : s - q.s; if (reste < 40) continue; const c = cout + this.temps(i, reste); if (!mieux || c < mieux.cout) mieux = { quai: q, cout: c, de }; } };
    viser(0, ra, a.sens, null, a.s);
    for (const e of this.explorer(a)) {
      if (mieux && e.cout >= (mieux as { cout: number }).cout) break;
      viser(e.cout, e.route, e.sens, e, e.sens > 0 ? 0 : long(this.routes[e.route]));
    }
    const m = mieux as { quai: Quai; cout: number; de: Etat | null } | null; if (!m) return null;
    const q = m.quai, bouts: Bout[] = []; let e = m.de;
    if (!e) bouts.push({ route: ra, sens: a.sens, s0: a.s, s1: q.s });
    else {
      bouts.push({ route: e.route, sens: e.sens, s0: e.sens > 0 ? 0 : long(this.routes[e.route]), s1: q.s });
      for (e = e.de; e; e = e.de) { const L = long(this.routes[e.route]); bouts.unshift({ route: e.route, sens: e.sens, s0: e.sens > 0 ? 0 : L, s1: e.sens > 0 ? L : 0 }); }
      bouts.unshift({ route: ra, sens: a.sens, s0: a.s, s1: a.sens > 0 ? La : 0 });
    }
    return { quai: q, trajet: { bouts, longueur: bouts.reduce((n, b) => n + Math.abs(b.s1 - b.s0), 0), duree: m.cout } };
  }
  /** Points de l'axe d'un trajet, tous les 6 m environ. */
  points(t: Trajet): { x: number; z: number }[] { return t.bouts.flatMap((b) => { const n = Math.max(1, Math.ceil(Math.abs(b.s1 - b.s0) / 6)), r = this.routes[b.route]; return Array.from({ length: n }, (_, k) => { const p = axe(r, b.s0 + ((b.s1 - b.s0) * k) / n); return { x: p.x, z: p.z }; }); }); }
}

// --- Lignes
export interface Arret { quai: Quai; /** Depuis l'arrêt précédent ; null au départ. */ trajet: Trajet | null }
export type ModeleBus = "citybus" | "carscolaire";
export interface Ligne { id: string; numero: string; nom: string; teinte: number; scolaire: "matin" | "soir" | null; vehicule: ModeleBus; arrets: Arret[]; longueur: number }
export const MIN_ARRETS = 5, MAX_ARRETS = 8;
/** Au-delà, un arrêt de bord de route coupe l'étape. */
const ETAPE_LONGUE = 1500;
type Lieu = LieuTaxi; const vol = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Enchaîne les lieux dans l'ordre, en choisissant à chaque fois le bon côté de la rue ; puis des arrêts de bord de route sur les longues étapes. */
function* tracer(carte: Carte, res: ReseauBus, quais: (l: Lieu) => Quai[], lieux: readonly Lieu[]): Generator<void, Arret[] | null> {
  let mieux: Arret[] | null = null, cout = Infinity;
  for (const depart of quais(lieux[0])) {
    const l: Arret[] = [{ quai: depart, trajet: null }]; let c = 0, ok = true;
    for (const but of lieux.slice(1)) { yield; const t = res.aller(l[l.length - 1].quai, quais(but)); if (!t) { ok = false; break; } l.push(t); c += t.trajet.duree; }
    if (ok && c < cout) { cout = c; mieux = l; }
  }
  if (!mieux) return null; const l: Arret[] = mieux;
  while (l.length < MAX_ARRETS) {
    const rangs = l.map((_, i) => i).filter((i) => (l[i].trajet?.longueur ?? 0) > ETAPE_LONGUE).sort((a, b) => l[b].trajet!.longueur - l[a].trajet!.longueur); let fait = false;
    for (const i of rangs) {
      yield; const q = intermediaire(carte, res, l[i].trajet!), a = q && res.aller(l[i - 1].quai, [q]), b = q && res.aller(q, [l[i].quai]); if (!q || !a || !b || a.trajet.longueur + b.trajet.longueur > l[i].trajet!.longueur + 30) continue;
      l.splice(i, 1, a, b); fait = true; break;
    }
    if (!fait) break;
  }
  return l;
}
/** Personne ne descend au milieu de rien : un arrêt de bord de route dessert une maison, une ferme, un commerce ou une rue bâtie, à cette distance au plus. */
export const DESSERTE = 230;
/** Distance (m) à la raison d'être la plus proche d'un arrêt en ce point ; 0 le long d'un trottoir de ville. */
export function raisonDe(carte: Carte, q: Pick<Quai, "x" | "z" | "urbain">): number {
  if (q.urbain) return 0; const c = campagneDe(carte); let d = Infinity; const voir = (x: number, z: number) => { d = Math.min(d, Math.hypot(x - q.x, z - q.z)); };
  for (const l of carte.lieux) voir(l.x, l.z); for (const m of c?.habitations.maisons ?? []) voir(m.x, m.z); for (const f of c?.fermes ?? []) voir(f.fond.cx, f.fond.cz); return d;
}
function intermediaire(carte: Carte, res: ReseauBus, t: Trajet): Quai | null {
  let mieux: Quai | null = null, note = Infinity;
  for (let k = 0; k * 22 < t.longueur; k++) {
    let d = t.longueur / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 22; if (d < 350 || d > t.longueur - 350) continue; const loin = Math.abs(d - t.longueur / 2);
    if (loin * 0.15 >= note) break;
    for (const b of t.bouts) {
      const L = Math.abs(b.s1 - b.s0); if (d > L) { d -= L; continue; } const r = res.routes[b.route], s = b.s0 + b.sens * d, p = axe(r, s), ville = Boolean(b.sens > 0 ? r.trottoirD : r.trottoirG), raison = raisonDe(carte, { x: p.x, z: p.z, urbain: ville }), n = raison + loin * 0.15;
      if (raison < DESSERTE - 10 && n < note) { const q = poserQuai(carte, r, b.sens, s, r.nom, null); if (q) { mieux = q; note = n; } } break;
    }
  }
  return mieux;
}
/** Boucle autour du barycentre : les lieux dans l'ordre des angles, en partant du premier. */
function boucle(lieux: readonly Lieu[], depart: Lieu, max: number, inverse: boolean): Lieu[] {
  const cx = lieux.reduce((n, l) => n + l.x, 0) / lieux.length, cz = lieux.reduce((n, l) => n + l.z, 0) / lieux.length, a = (l: Lieu) => Math.atan2(l.z - cz, l.x - cx), a0 = a(depart), tour = (l: Lieu) => (((inverse ? a0 - a(l) : a(l) - a0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const o = lieux.filter((l) => l !== depart).sort((p, q) => tour(p) - tour(q));
  while (o.length > max - 1) { let k = 0, d = Infinity; o.forEach((l, i) => { const e = vol(l, o[i - 1] ?? depart) + vol(l, o[i + 1] ?? depart); if (e < d) { d = e; k = i; } }); o.splice(k, 1); }
  return [depart, ...o];
}
/** De `a` à `b`, en ajoutant un à un les lieux qui allongent le moins la route, dans la limite de `detour` mètres chacun. */
function* desservir(res: ReseauBus, quais: (l: Lieu) => Quai[], lieux: readonly Lieu[], a: Lieu, b: Lieu, max: number, detour: number): Generator<void, Lieu[]> {
  const memo = new Map<string, number>(), route = (p: Lieu, q: Lieu) => { const k = `${p.id}>${q.id}`; let d = memo.get(k); if (d === undefined) memo.set(k, (d = Math.min(...quais(p).map((x) => res.aller(x, quais(q))?.trajet.longueur ?? Infinity)))); return d; }, l = [a, b];
  while (l.length < max) {
    let mieux = detour, k = 0, choix: Lieu | null = null;
    for (const q of lieux) { yield; if (!l.includes(q) && l.every((o) => vol(o, q) > 330)) for (let i = 1; i < l.length; i++) { if (i > 1) yield; const e = route(l[i - 1], q) + route(q, l[i]) - route(l[i - 1], l[i]); if (e < mieux) { mieux = e; k = i; choix = q; } } }
    if (!choix) break; l.splice(k, 0, choix);
  }
  return l;
}

/** Toutes les lignes d'une carte : la ville, la plage, les villages, et la tournée scolaire dans ses deux sens. */
export function lignesDe(carte: Carte, res = new ReseauBus(carte.routes)): Ligne[] { const g = preparerLignes(carte, res); for (;;) { const r = g.next(); if (r.done) return r.value; } }
/** Même calcul en petites étapes, à répartir sur plusieurs images. */
export function* preparerLignes(carte: Carte, res: ReseauBus): Generator<void, Ligne[]> {
  const cache = new Map<Lieu, Quai[]>(), quais = (l: Lieu) => cache.get(l) ?? cache.set(l, quaisDe(carte, l)).get(l)!, lieux: Lieu[] = [], out: Ligne[] = []; for (const l of carte.lieux) { if (quais(l).length) lieux.push(l); yield; }
  const proche = (de: { x: number; z: number }, l: readonly Lieu[]) => [...l].sort((a, b) => vol(a, de) - vol(b, de))[0] as Lieu | undefined, genre = (...g: GenreLieu[]) => lieux.filter((l) => g.includes(l.genre));
  const ajouter = function* (o: Omit<Ligne, "arrets" | "longueur">, essais: Lieu[][]): Generator<void, void> {
    const traces: (Arret[] | null)[] = []; for (const e of essais) if (e.length > 1) traces.push(yield* tracer(carte, res, quais, e));
    const l = traces.filter((a): a is Arret[] => a !== null && a.length >= MIN_ARRETS).map((arrets) => ({ arrets, longueur: arrets.reduce((n, a) => n + (a.trajet?.longueur ?? 0), 0) })).sort((a, b) => a.longueur - b.longueur)[0];
    if (!l) return;
    // Deux arrêts d'une même route : le plus bas et le plus haut, pour que l'aller et le retour portent les mêmes noms.
    for (const a of l.arrets) { const b = l.arrets.find((x) => x !== a && x.quai.nom === a.quai.nom); if (!b) continue; const haut = carte.hauteurSol(a.quai.x, a.quai.z) > carte.hauteurSol(b.quai.x, b.quai.z), nom = a.quai.nom; a.quai.nom = `${nom} (${haut ? "haut" : "bas"})`; b.quai.nom = `${nom} (${haut ? "bas" : "haut"})`; }
    out.push({ ...o, ...l });
  };
  const gare = genre("gare")[0]; if (!gare) return out;
  const ville = lieux.filter((l) => vol(l, gare) < 1700 && quais(l).some((q) => q.urbain));
  yield* ajouter({ id: "ville", numero: "1", nom: "Tour de ville", teinte: 0x2f7de0, scolaire: null, vehicule: "citybus" }, [boucle(ville, gare, MAX_ARRETS, false), boucle(ville, gare, MAX_ARRETS, true)]);
  const plage = proche(gare, genre("plage"));
  if (plage) { const c = yield* desservir(res, quais, lieux, gare, plage, 6, 900); yield* ajouter({ id: "plage", numero: "2", nom: "Gare et plages", teinte: 0x12a08f, scolaire: null, vehicule: "citybus" }, [c]); yield* ajouter({ id: "plage-retour", numero: "2", nom: "Plages et gare", teinte: 0x12a08f, scolaire: null, vehicule: "citybus" }, [[...c].reverse()]); }
  // Une ligne par bourg : le bord de mer porte le numéro 4, les villages gardent le 3.
  const mairies = genre("mairie").filter((l) => vol(l, gare) > 2500), mer = mairies.find((l) => l.id.startsWith("lieu-mer-"));
  for (const [mairie, id, numero, aller, retour, teinte] of [[proche(gare, mairies.filter((l) => l !== mer)), "villages", "3", "Ville et villages", "Villages et ville", 0xe07b2a], [mer, "corniche", "4", "Port-Mimosa et corniche", "Corniche et Port-Mimosa", 0xb0478e]] as const) {
    if (!mairie) continue;
    const v = lieux.filter((l) => vol(l, mairie) < 2700 && vol(l, gare) > 2500), l: Lieu[][] = [];
    for (const b of v) if (b !== mairie && vol(b, mairie) > 900) { const e = yield* desservir(res, quais, v, mairie, b, 7, 2600); if (e.length >= Math.min(MIN_ARRETS - 1, v.length)) l.push(e); }
    yield* ajouter({ id, numero, nom: aller, teinte, scolaire: null, vehicule: "citybus" }, l); yield* ajouter({ id: `${id}-retour`, numero, nom: retour, teinte, scolaire: null, vehicule: "citybus" }, l.map((e) => [...e].reverse()));
  }
  const ecole = genre("ecole")[0], bout = ecole && proche(ecole, genre("quartier").filter((l) => vol(l, ecole) > 900));
  if (ecole && bout) { const c = yield* desservir(res, quais, lieux, bout, ecole, 7, 900); yield* ajouter({ id: "ecole-matin", numero: "S", nom: "Ramassage scolaire", teinte: 0xf2b632, scolaire: "matin", vehicule: "carscolaire" }, [c]); yield* ajouter({ id: "ecole-soir", numero: "S", nom: "Retour de l'école", teinte: 0xf2b632, scolaire: "soir", vehicule: "carscolaire" }, [[...c].reverse()]); }
  return out;
}

// --- Service
/** Voyageur : l'enfant porte la tenue des écoliers et son cartable. */
export type TypePassager = "adulte" | "enfant";
export const MASSE_PASSAGER: Record<TypePassager, number> = { adulte: 68, enfant: 36 };
export interface Echange { montent: number; descendent: number }
/** Montées et descentes de chaque arrêt : personne ne reste à bord au terminus, et le bus n'est jamais plus que plein. */
export function tirerEchanges(l: Ligne, h: () => number, places: number): Echange[] {
  const n = l.arrets.length, out: Echange[] = []; let bord = 0; const entre = (a: number, b: number) => a + Math.floor(h() * (b - a + 1));
  if (l.scolaire === "soir") { let reste = Math.min(places, entre(3, 5) * (n - 1)); out.push({ montent: reste, descendent: 0 }); for (let i = 1; i < n; i++) { const d = i === n - 1 ? reste : Math.max(1, Math.min(reste - (n - 1 - i), entre(2, 6))); reste -= d; out.push({ montent: 0, descendent: d }); } return out; }
  for (let i = 0; i < n; i++) {
    const fin = i === n - 1, descendent = fin ? bord : l.scolaire || !i ? 0 : Math.min(bord, entre(0, 4)); bord -= descendent;
    const montent = fin ? 0 : Math.min(places - bord, l.scolaire ? entre(3, 6) : entre(2, 7)); bord += montent; out.push({ montent, descendent });
  }
  return out;
}
const dizaine = (x: number) => Math.round(x / 10) * 10;
/** Recette d'une ligne entière sans prime : comparable aux livraisons pour le même temps de conduite. */
/** Au nombre d'arrêts et à la distance ; une ligne de centre-ville, lente, est payée au temps passé. */
export const recette = (l: Ligne) => {
  const minutes = (l.arrets.reduce((n, a) => n + (a.trajet?.duree ?? 0), 0) + l.arrets.length * 14) / 60;
  return dizaine(Math.max(220 + 65 * l.arrets.length + l.longueur * 0.13, 100 * minutes) * (l.scolaire ? 1.12 : 1));
};
export const PART_HORAIRE = 0.25, PART_DOUCEUR = 0.25, TOLERANCE = 1.35;
/** Durée d'arrêt : on voit monter tout le monde, sans jamais attendre longtemps. */
export const dureeArret = (e: Echange) => Math.min(9, 2.2 + 0.55 * Math.max(e.montent, e.descendent));

export interface EtatBus { x: number; z: number; cap: number; vitesse: number; acceleration: number; dl: number; dL: number }
export interface Position { /** Porte avant par rapport au quai, m vers l'avant. */ w: number; /** Écart entre le flanc droit et la bordure. */ ecart: number; travers: number; d: number }
export const PORTE_AVANT = 1.0;
export function situer(q: Quai, v: EtatBus): Position {
  const s = Math.sin(v.cap), c = Math.cos(v.cap), k = v.dL - PORTE_AVANT, p = localDe(q, v.x + s * k + c * v.dl, v.z - c * k + s * v.dl);
  return { w: -p.z, ecart: -p.x, travers: Math.atan2(Math.sin(v.cap - q.cap), Math.cos(v.cap - q.cap)), d: Math.hypot(v.x - q.x, v.z - q.z) };
}
export const aQuai = (p: Position) => Math.abs(p.w) < 6 && p.ecart > -0.9 && p.ecart < 2.4 && Math.abs(p.travers) < 0.35;
/** Où viser : milieu du bus rangé le long du quai. */
export const placeBus = (q: Quai, dl: number, dL: number) => placeQuai(q, -dl - 0.35, -(dL - PORTE_AVANT));
export type Conseil = "" | "autre_sens" | "avancer" | "reculer" | "serrer" | "ecarter" | "redresser";
export const conseiller = (p: Position): Conseil => (Math.cos(p.travers) < 0 ? "autre_sens" : p.w < -5.5 ? "avancer" : p.w > 5.5 ? "reculer" : p.ecart > 2.3 ? "serrer" : p.ecart < -0.9 ? "ecarter" : aQuai(p) ? "" : "redresser");
export type EvenementBus =
  | { type: "quai"; i: number; echange: Echange; parfait: boolean; ponctuel: boolean }
  | { type: "depart"; i: number; gain: number }
  | { type: "saute"; i: number }
  | { type: "fini"; gain: number; total: number; confort: number };

/** Un service, du premier arrêt au terminus. Rien ne le fait échouer : retard, secousses ou arrêt sauté ne coûtent que des primes ou sa part. */
export class DeroulementBus {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly ligne: Ligne; readonly echanges: Echange[]; i = 0; etape: "route" | "quai" | "fini" = "route"; confort = 100; bord = 0; total = 0; servis = 0;
  /** Temps depuis le dernier départ, et temps prévu jusqu'au prochain arrêt (tolérance comprise). */
  chrono = 0; prevu = Infinity; reste = 0; private pause = 0; private courant: { parfait: boolean; ponctuel: boolean } | null = null; private part: number;
  constructor(l: Ligne, echanges: Echange[]) { this.ligne = l; this.echanges = echanges; this.part = recette(l) / l.arrets.length; }
  get quai(): Quai { return this.ligne.arrets[this.i].quai; }
  get passager(): TypePassager { return this.ligne.scolaire ? "enfant" : "adulte"; }
  get masse() { return this.bord * MASSE_PASSAGER[this.passager]; }
  /** Avance (s) sur l'horaire, négative en retard ; null avant le premier arrêt. */
  get avance() { return this.prevu === Infinity ? null : this.prevu - this.chrono; }
  /** Immobile assez près sans être à quai : que faire. */
  conseil(v: EtatBus): Conseil { const p = situer(this.quai, v); return this.etape === "route" && v.vitesse < 0.6 && this.pause > 1.2 && p.d < 35 ? conseiller(p) : ""; }
  choc(vn: number) { if (vn > 3 && this.bord) this.confort = Math.max(0, this.confort - Math.min(45, (vn - 2.5) * 5)); }

  avancer(dt: number, v: EtatBus): EvenementBus[] {
    if (this.etape === "fini") return [];
    if (this.etape === "quai") { this.reste -= dt; return this.reste > 0 ? [] : this.partir(); }
    this.chrono += dt; this.pause = v.vitesse < 0.6 ? this.pause + dt : 0;
    if (this.bord) { const exces = Math.min(v.acceleration, 14) - SEUIL_CONFORT; if (exces > 0) this.confort = Math.max(0, this.confort - exces * 1.4 * dt); }
    const p = situer(this.quai, v); if (this.pause < 0.35 || !aQuai(p)) return [];
    this.etape = "quai"; const echange = this.echanges[this.i], parfait = Math.abs(p.w) < 1.6 && p.ecart > -0.15 && p.ecart < 0.8, ponctuel = this.chrono <= this.prevu;
    this.courant = { parfait, ponctuel }; this.reste = dureeArret(echange); this.bord = Math.max(0, this.bord - echange.descendent); return [{ type: "quai", i: this.i, echange, parfait, ponctuel }];
  }
  private partir(): EvenementBus[] {
    const i = this.i, c = this.courant!, n = this.ligne.arrets.length, gain = dizaine(this.part * (1 + (i && c.ponctuel ? PART_HORAIRE : 0) + (i ? PART_DOUCEUR * (this.confort / 100) ** 2 : 0) + (c.parfait ? 0.08 : 0)));
    this.bord += this.echanges[i].montent; this.total += gain; this.servis++; const ev: EvenementBus[] = [{ type: "depart", i, gain }], conf = this.confort; this.confort = Math.min(100, this.confort + 12);
    if (i === n - 1) { this.etape = "fini"; ev.push({ type: "fini", gain, total: this.total, confort: conf }); } else this.suivant(); return ev;
  }
  private suivant() { this.i++; this.etape = "route"; this.pause = 0; this.chrono = 0; this.prevu = this.ligne.arrets[this.i].trajet!.duree * TOLERANCE + 25; }
  /** Laisse l'arrêt suivant de côté : sa part est perdue, le service continue. Le terminus ne se saute pas. */
  sauter(): EvenementBus[] {
    if (this.etape !== "route" || this.i >= this.ligne.arrets.length - 1) return [];
    const i = this.i, e = this.echanges[i]; this.bord = Math.max(0, this.bord - e.descendent); const p = this.prevu - this.chrono; this.suivant(); if (p !== Infinity) this.prevu += Math.max(0, p); return [{ type: "saute", i }];
  }
}
/** Le sens de la tournée scolaire selon l'heure : le matin on ramasse, l'après-midi on ramène. */
export const saisonScolaire = (heure: number): "matin" | "soir" => (heure >= 3 && heure < 12.5 ? "matin" : "soir");
/** Lignes proposées : une par numéro, celle dont le départ est le plus proche. */
export function offresBus(lignes: readonly Ligne[], depuis: { x: number; z: number }, heure: number): Ligne[] {
  const l = lignes.filter((q) => !q.scolaire || q.scolaire === saisonScolaire(heure)), d = (q: Ligne) => vol(q.arrets[0].quai, depuis);
  return [...new Set(l.map((q) => q.numero))].map((n) => l.filter((q) => q.numero === n).sort((a, b) => d(a) - d(b))[0]);
}
