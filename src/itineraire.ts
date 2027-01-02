// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Guidage GPS et routes découvertes, calculés sur le réseau routier du monde actif. */
import type { TronconRoute } from "./carte/types.ts";
import { nomTechnique } from "./carte/signalisation.ts";

export interface Etape { route: string; sens: 1 | -1 }
/** `etapes` : les tronçons suivis, dans l'ordre et dans leur sens, pour qui doit les conduire (`conduiteAuto.ts`). */
export interface Itineraire { points: { x: number; z: number }[]; longueur: number; etapes?: Etape[]; /** Secondes en roulant aux limitations, sans arrêt. */ duree?: number }

/** Repère posé par le joueur : le GPS y mène. */
export interface Repere { x: number; z: number; nom: string }
/** Où poser le repère pour un appui en (x, z) : sur le lieu connu à moins de `rayon`, sinon sur la route la plus proche. */
export function poserRepere(x: number, z: number, rayon: number, lieux: readonly { x: number; z: number; nom: string }[], route: (x: number, z: number) => { x: number; z: number }): Repere {
  let mieux: Repere | null = null, d = rayon;
  for (const l of lieux) { const e = Math.hypot(l.x - x, l.z - z); if (e < d) { d = e; mieux = { x: l.x, z: l.z, nom: l.nom }; } }
  if (mieux) return mieux;
  const r = route(x, z);
  return { x: r.x, z: r.z, nom: "Repère" };
}
export const RAYON_ARRIVEE_REPERE = 28; // m

interface Accroche { route: number; i: number; ecart: number; d: number }
/** Un tronçon parcouru dans un sens : c'est l'unité de calcul, pour ne jamais faire demi-tour sur une autoroute. */
interface Arc { route: number; sens: 1 | -1; cout: number; vers: number }

const longueurRoute = (r: TronconRoute) => r.points[r.points.length - 1].s - r.points[0].s;

/** Plus court chemin en temps entre deux points, par les routes ouvertes, dans le sens de circulation. */
export class Guide {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private routes: readonly TronconRoute[];
  private arcs: Arc[] = [];
  private departs = new Map<number, number[]>();
  /** x, z de chaque point de chaque route, et rang du premier point de chacune. */
  private places: Float64Array;
  private debuts: number[] = [];

  /** Routes encombrées : l'endroit du bouchon sur chacune, et ce qu'il coûte à traverser, s. */
  private genes = new Map<number, { s: number; retard: number; /** Chaussée séparée : le seul sens touché. */ sens: number }[]>();

  constructor(routes: readonly TronconRoute[]) {
    this.routes = routes;
    this.places = new Float64Array(2 * routes.reduce((n, r) => n + r.points.length, 0));
    let n = 0; for (const r of routes) { this.debuts.push(n); for (const p of r.points) { this.places[2 * n] = p.x; this.places[2 * n++ + 1] = p.z; } }
    routes.forEach((r, route) => {
      if (r.noeudDepart === undefined || r.noeudArrivee === undefined || r.points.length < 2) return;
      const cout = this.duree(route, longueurRoute(r));
      this.noter(r.noeudDepart, { route, sens: 1, cout, vers: r.noeudArrivee });
      if (!r.sensUnique) this.noter(r.noeudArrivee, { route, sens: -1, cout, vers: r.noeudDepart });
    });
  }

  private noter(n: number, a: Arc) { const k = this.arcs.push(a) - 1, l = this.departs.get(n); if (l) l.push(k); else this.departs.set(n, [k]); }
  private duree(route: number, longueur: number) {
    const r = this.routes[route];
    // Hameaux et entrées de ville à 50, au prorata d'un parcours partiel
    let lent = 0; for (const h of r.hameaux ?? []) lent += (h.s1 - h.s0) * Math.max(0, 3.6 / 50 - 3.6 / r.vitesseMax); for (const a of r.approches ?? []) if (!a.sens) lent += (a.s1 - a.s0) * Math.max(0, 3.6 / a.limite - 3.6 / r.vitesseMax); lent *= longueur / (r.points[r.points.length - 1].s || 1);
    return lent + longueur / (r.vitesseMax / 3.6) * (r.id.startsWith("circuit") ? 4 : r.surface === "terre" || r.surface === "gravier" ? 1.6 : 1);
  }

  /** Accidents à éviter : le tracé suivant les contourne quand le détour prend moins de temps que l'attente. */
  gener(l: readonly { x: number; z: number; retard: number }[]) {
    this.genes.clear(); for (const q of l) { const a = this.accrocher(q.x, q.z); if (!a || a.ecart > 25) continue; const g = this.genes.get(a.route) ?? []; g.push({ s: this.routes[a.route].points[a.i].s, retard: q.retard, sens: this.chaussee(a) }); this.genes.set(a.route, g); }
  }
  private chaussee(a: Accroche) { return this.routes[a.route].terrePlein ? Math.sign(a.d) : 0; }
  /** Mètres avant ce point s'il est sur l'itinéraire, et du même côté du terre-plein ; sinon null. */
  avant(it: Itineraire | null, x: number, z: number): number | null {
    const a = it && this.accrocher(x, z); if (!a || !it) return null; const c = this.chaussee(a), id = this.routes[a.route].id;
    return c && !it.etapes?.some((e) => e.route === id && e.sens === c) ? null : distanceSur(it, x, z);
  }
  /** Attente aux accidents entre deux abscisses de cette route, s. */
  private gene(route: number, sens: number, a = -Infinity, b = Infinity) { const g = this.genes.get(route); return g ? g.reduce((n, q) => ((!q.sens || q.sens === sens) && q.s >= Math.min(a, b) && q.s <= Math.max(a, b) ? n + q.retard : n), 0) : 0; }

  private accrocher(x: number, z: number, seule?: string): Accroche | null {
    // Tous les points de la carte à la suite : lus à chaque recalcul du guidage, ils doivent l'être vite
    const P = this.places; let k = -1, d2 = Infinity;
    const rang = seule === undefined ? -1 : this.routes.findIndex((r) => r.id === seule);
    const i0 = rang < 0 ? 0 : 2 * this.debuts[rang], i1 = rang < 0 ? P.length : i0 + 2 * this.routes[rang].points.length;
    for (let i = i0; i < i1; i += 2) { const dx = P[i] - x, dz = P[i + 1] - z, e = dx * dx + dz * dz; if (e < d2) { d2 = e; k = i / 2; } }
    if (k < 0) return null;
    let route = 0; while (route < this.debuts.length - 1 && this.debuts[route + 1] <= k) route++;
    const i = k - this.debuts[route], p = this.routes[route].points[i];
    return { route, i, ecart: Math.sqrt(d2), d: (z - p.z) * p.tx - (x - p.x) * p.tz };
  }

  /** Sens permis à cet endroit : un seul sur une bretelle ou le long d'un terre-plein, selon la chaussée où l'on se trouve. */
  private sensEn(a: Accroche): (1 | -1)[] {
    const r = this.routes[a.route];
    return r.sensUnique ? [1] : r.terrePlein && Math.abs(a.d) > 0.5 ? [a.d > 0 ? 1 : -1] : [1, -1];
  }

  /** Peut-on enchaîner ces deux arcs ? Jamais de demi-tour sur une chaussée séparée ni au bout d'une bretelle. */
  private enchaine(a: Arc, b: Arc): boolean {
    const ra = this.routes[a.route], rb = this.routes[b.route];
    if (a.route === b.route) return a.sens === b.sens;
    if (!(ra.terrePlein && rb.terrePlein) && !ra.bretelle && !rb.bretelle) return true;
    if (ra.bretelle === "sortie" || rb.bretelle === "entree") return true; // par le giratoire, tout est permis
    const p = a.sens > 0 ? ra.points[ra.points.length - 1] : ra.points[0], q = b.sens > 0 ? rb.points[0] : rb.points[rb.points.length - 1];
    return Math.hypot(p.x - q.x, p.z - q.z) > 90 || (p.tx * q.tx + p.tz * q.tz) * a.sens * b.sens > 0;
  }

  /** `depart` : tronçon et sens imposés au départ, pour qui ne peut pas faire demi-tour. */
  tracer(x0: number, z0: number, x1: number, z1: number, depart?: Etape): Itineraire | null {
    const A = depart ? this.accrocher(x0, z0, depart.route) : this.accrocher(x0, z0), B = this.accrocher(x1, z1);
    if (!A || !B) return null;
    const ra = this.routes[A.route], rb = this.routes[B.route];
    const troncon = (route: number, i: number, k: number) => {
      const p = this.routes[route].points;
      return i <= k ? p.slice(i, k + 1) : p.slice(k, i + 1).reverse();
    };
    const finir = (morceaux: { x: number; z: number }[][]): Itineraire => {
      const bruts = morceaux.flat(), points: { x: number; z: number }[] = [];
      // Entre l'autoroute et une bretelle, le tracé change de file en biais sur quelques dizaines de mètres
      for (const p of bruts) { const q = points[points.length - 1], n = q ? Math.ceil(Math.hypot(p.x - q.x, p.z - q.z) / 20) : 1; for (let i = 1; i < n; i++) points.push({ x: q.x + ((p.x - q.x) * i) / n, z: q.z + ((p.z - q.z) * i) / n }); points.push({ x: p.x, z: p.z }); }
      points.push({ x: x1, z: z1 });
      let longueur = 0;
      for (let i = 1; i < points.length; i++) longueur += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
      return { points, longueur };
    };
    const sA = depart ? [depart.sens] : this.sensEn(A), sB = this.sensEn(B), etape = (route: number, sens: 1 | -1): Etape => ({ route: this.routes[route].id, sens });
    const direct = A.route === B.route ? sA.find((s) => sB.includes(s) && (B.i - A.i) * s >= 0) : undefined;
    if (direct && !this.gene(A.route, direct, ra.points[A.i].s, ra.points[B.i].s)) return { ...finir([troncon(A.route, A.i, B.i)]), etapes: [etape(A.route, direct)], duree: this.duree(A.route, Math.abs(rb.points[B.i].s - ra.points[A.i].s)) };
    if (A.route === B.route && Math.abs(B.i - A.i) < 3) return { ...finir([[]]), etapes: [etape(A.route, sA[0])], duree: 0 }; // en face, de l'autre côté du terre-plein

    const s = (r: TronconRoute, i: number) => r.points[i].s - r.points[0].s, nA = this.arcs.length;
    // Dijkstra sur les arcs. `de` : arc précédent, ou -1 / -2 pour un départ dans le sens du tracé ou à rebours.
    const cout = new Float64Array(nA).fill(Infinity), de = new Int32Array(nA), tas: [number, number][] = [];
    const pousser = (c: number, k: number) => { let i = tas.push([c, k]) - 1; for (; i > 0; ) { const p = (i - 1) >> 1; if (tas[p][0] <= c) break; tas[i] = tas[p]; i = p; } tas[i] = [c, k]; };
    const tirer = () => { const haut = tas[0], e = tas.pop()!; if (tas.length) { let i = 0; for (;;) { let f = 2 * i + 1; if (f >= tas.length) break; if (f + 1 < tas.length && tas[f + 1][0] < tas[f][0]) f++; if (tas[f][0] >= e[0]) break; tas[i] = tas[f]; i = f; } tas[i] = e; } return haut; };
    // Arrivée : le meilleur bout de tronçon qui atteint B
    let fin = Infinity, arcFin = -3, sensFin: 1 | -1 = 1;
    const essayer = (a: Arc, k: number, c: number) => {
      for (const sens of sB) if ((sens > 0 ? rb.noeudDepart : rb.noeudArrivee) === a.vers) {
        const b: Arc = { route: B.route, sens, cout: 0, vers: -1 }; if (!this.enchaine(a, b)) continue;
        const t = c + this.duree(B.route, sens > 0 ? s(rb, B.i) : longueurRoute(rb) - s(rb, B.i)) + this.gene(B.route, sens, rb.points[B.i].s, sens > 0 ? -Infinity : Infinity); if (t < fin) { fin = t; arcFin = k; sensFin = sens; }
      }
    };
    const suivre = (a: Arc, k: number, c: number) => {
      essayer(a, k, c);
      for (const q of this.departs.get(a.vers) ?? []) { const b = this.arcs[q], t = c + b.cout + this.gene(b.route, b.sens); if (t < cout[q] && this.enchaine(a, b)) { cout[q] = t; de[q] = k; pousser(t, q); } }
    };
    for (const sens of sA) { const n = sens > 0 ? ra.noeudArrivee : ra.noeudDepart; if (n !== undefined) suivre({ route: A.route, sens, cout: 0, vers: n }, sens > 0 ? -1 : -2, this.duree(A.route, sens > 0 ? longueurRoute(ra) - s(ra, A.i) : s(ra, A.i)) + this.gene(A.route, sens, ra.points[A.i].s, sens > 0 ? Infinity : -Infinity)); }
    while (tas.length) { const [c, k] = tirer(); if (c >= fin) break; if (c <= cout[k]) suivre(this.arcs[k], k, c); }
    // Sur la même route, au-delà du bouchon : on y reste si le tour est plus long que l'attente.
    if (direct) { const d = this.duree(A.route, Math.abs(rb.points[B.i].s - ra.points[A.i].s)); if (d + this.gene(A.route, direct, ra.points[A.i].s, ra.points[B.i].s) <= fin) return { ...finir([troncon(A.route, A.i, B.i)]), etapes: [etape(A.route, direct)], duree: d }; }
    if (fin === Infinity) return null;
    const morceaux = [troncon(B.route, sensFin > 0 ? 0 : rb.points.length - 1, B.i)];
    let k = arcFin;
    const etapes = [etape(B.route, sensFin)];
    for (; k >= 0; k = de[k]) { const a = this.arcs[k], n = this.routes[a.route].points.length - 1; etapes.unshift(etape(a.route, a.sens)); morceaux.unshift(a.sens > 0 ? troncon(a.route, 0, n) : troncon(a.route, n, 0)); }
    etapes.unshift(etape(A.route, k === -1 ? 1 : -1));
    morceaux.unshift(troncon(A.route, A.i, k === -1 ? ra.points.length - 1 : 0));
    return { ...finir(morceaux), etapes, duree: fin };
  }
}

/** Mètres à parcourir avant de passer à moins de 20 m de ce point ; null si l'itinéraire n'y passe pas. */
export function distanceSur(it: Itineraire | null, x: number, z: number): number | null {
  if (!it) return null; let l = 0; for (let i = 0; i < it.points.length; i++) { if (i) l += Math.hypot(it.points[i].x - it.points[i - 1].x, it.points[i].z - it.points[i - 1].z); if (Math.hypot(it.points[i].x - x, it.points[i].z - z) < 20) return l; } return null;
}
/** Retire la partie déjà parcourue. Rend l'écart à l'itinéraire, pour savoir s'il faut recalculer. */
export function avancerItineraire(it: Itineraire, x: number, z: number): number {
  let mieux = Infinity, k = 0;
  for (let i = 0; i < Math.min(it.points.length, 60); i++) {
    const d = Math.hypot(it.points[i].x - x, it.points[i].z - z);
    if (d < mieux) { mieux = d; k = i; }
  }
  if (k > 0) {
    for (let i = 1; i <= k; i++) it.longueur -= Math.hypot(it.points[i].x - it.points[i - 1].x, it.points[i].z - it.points[i - 1].z);
    it.points.splice(0, k);
  }
  return mieux;
}

export const PAS_DECOUVERTE = 100;   // m de route par case

/** Une route entière, telle que la nomment les panneaux : souvent plusieurs tronçons. */
export interface RouteEntiere { nom: string; metres: number }
/** Prime d'une route parcourue en entier, € : un fixe, puis tant par kilomètre. */
export const primeRoute = (metres: number) => Math.round((50 + 0.08 * metres) / 10) * 10;
/** Part du réseau déjà parcourue, par cases de 100 m. */
export class Decouverte {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private cases = new Map<string, Set<number>>();
  private grille = new Map<string, { id: string; c: number; x: number; z: number; demi: number }[]>();
  private nb = new Map<string, number>(); private pas = new Map<string, number>();
  private total = 0; private metres = 0;
  private vues = 0;
  /** Routes que cette version de la carte n'a pas : gardées telles quelles. */
  private autres: Record<string, number[]> = {};
  private noms = new Map<string, RouteEntiere & { ids: string[] }>(); private groupe = new Map<string, string>();
  /** Routes achevées depuis la dernière lecture : à vider par qui les lit. */
  finies: RouteEntiere[] = [];

  constructor(routes: readonly TronconRoute[], sauvee?: unknown) {
    const connus = (sauvee && typeof sauvee === "object" ? sauvee : {}) as Record<string, unknown>;
    for (const r of routes) {
      // Droite assouplie : elle garde ses cases d'avant, un peu plus longues, et ce qu'on en avait vu reste vu.
      const n = Math.max(1, Math.ceil((r.origine ?? longueurRoute(r)) / PAS_DECOUVERTE)), s0 = r.points[0].s, pas = PAS_DECOUVERTE * (r.origine ? longueurRoute(r) / r.origine : 1);
      this.metres += longueurRoute(r); this.total += n; this.nb.set(r.id, n); this.pas.set(r.id, pas);
      // Ni bretelle, ni pont d'échangeur, ni raccord du tracé : ils n'ont pas de nom sur les panneaux
      if (!r.bretelle && !r.piste && !r.nom.startsWith("Pont : ") && !nomTechnique(r.nom)) { const g = this.noms.get(r.nom) ?? { nom: r.nom, metres: 0, ids: [] }; g.metres += longueurRoute(r); g.ids.push(r.id); this.noms.set(r.nom, g); this.groupe.set(r.id, r.nom); }
      // Route coupée depuis la sauvegarde : ses morceaux reprennent ce qu'on en avait vu.
      const { depuis } = r, k0 = depuis ? Math.round(depuis.s / PAS_DECOUVERTE) : 0, anciens = depuis && !(r.id in connus) ? connus[depuis.id] : undefined;
      const vus = new Set<number>(), lus = Array.isArray(anciens) ? anciens.map((c) => Number(c) - k0) : connus[r.id];
      if (Array.isArray(lus)) for (const c of lus) if (Number.isInteger(c) && c >= 0 && c < n) vus.add(c);
      this.cases.set(r.id, vus);
      this.vues += vus.size;
      for (const p of r.points) {
        const cle = `${Math.floor(p.x / 40)},${Math.floor(p.z / 40)}`, o = { id: r.id, c: Math.min(n - 1, Math.floor((p.s - s0) / pas)), x: p.x, z: p.z, demi: r.largeur / 2 + 2 };
        const l = this.grille.get(cle);
        if (l) l.push(o); else this.grille.set(cle, [o]);
      }
    }
    for (const [id, l] of Object.entries(connus)) if (!this.cases.has(id) && Array.isArray(l)) this.autres[id] = l;
  }

  /** Routes qui rapportent une prime : celles d'au moins 300 m. */
  get entieres(): readonly RouteEntiere[] { return [...this.noms.values()].filter((g) => g.metres >= 300); }
  /** Tous les tronçons parcourus. Les cases des deux bouts tombent parfois au milieu d'un carrefour, où l'on ne roule pas : elles ne comptent pas. */
  private complete(nom: string) { return this.noms.get(nom)!.ids.every((id) => { const n = this.nb.get(id)!, vus = this.cases.get(id)!; if (n <= 2) return vus.size > 0; for (let c = 1; c < n - 1; c++) if (!vus.has(c)) return false; return true; }); }

  /** Kilomètres de routes différentes déjà parcourus. */
  get km() { return (this.part * this.metres) / 1000; }
  get part() { return this.total ? this.vues / this.total : 0; }

  /** Note la case sous le véhicule. Rend le nombre de paliers de 10 % franchis. */
  passer(x: number, z: number): number {
    const gx = Math.floor(x / 40), gz = Math.floor(z / 40), avant = Math.floor(this.part * 10 + 1e-9), n0 = this.vues;
    for (let i = gx - 1; i <= gx + 1; i++) for (let k = gz - 1; k <= gz + 1; k++) for (const o of this.grille.get(`${i},${k}`) ?? []) {
      const vus = this.cases.get(o.id)!;
      if (!vus.has(o.c) && Math.hypot(o.x - x, o.z - z) < o.demi) {
        const nom = this.groupe.get(o.id), g = nom === undefined ? undefined : this.noms.get(nom), manquait = g !== undefined && g.metres >= 300 && !this.complete(g.nom);
        vus.add(o.c); this.vues++; if (manquait && this.complete(g.nom)) this.finies.push({ nom: g.nom, metres: g.metres });
      }
    }
    return this.vues === n0 ? 0 : Math.floor(this.part * 10 + 1e-9) - avant;
  }

  vue(id: string, distance: number) { return this.cases.get(id)?.has(Math.min((this.nb.get(id) ?? 1) - 1, Math.floor(distance / (this.pas.get(id) ?? PAS_DECOUVERTE)))) ?? false; }
  exporter(): Record<string, number[]> { return { ...this.autres, ...Object.fromEntries([...this.cases].filter(([, s]) => s.size).map(([id, s]) => [id, [...s]])) }; }
}
