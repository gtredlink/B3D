/** Guidage GPS et routes découvertes, calculés sur le réseau routier du monde actif. */
import type { TronconRoute } from "./carte/types.ts";

export interface Itineraire { points: { x: number; z: number }[]; longueur: number }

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

interface Arete { vers: number; route: number; sens: 1 | -1; cout: number }
interface Accroche { route: number; i: number; ecart: number }

const longueurRoute = (r: TronconRoute) => r.points[r.points.length - 1].s - r.points[0].s;

/** Plus court chemin en temps entre deux points, par les routes ouvertes. */
export class Guide {
  private routes: readonly TronconRoute[];
  private graphe = new Map<number, Arete[]>();

  constructor(routes: readonly TronconRoute[]) {
    this.routes = routes;
    routes.forEach((r, route) => {
      if (r.noeudDepart === undefined || r.noeudArrivee === undefined || r.points.length < 2) return;
      const cout = this.duree(route, longueurRoute(r));
      this.relier(r.noeudDepart, { vers: r.noeudArrivee, route, sens: 1, cout });
      if (!r.sensUnique) this.relier(r.noeudArrivee, { vers: r.noeudDepart, route, sens: -1, cout });
    });
  }

  private relier(n: number, a: Arete) { const l = this.graphe.get(n); if (l) l.push(a); else this.graphe.set(n, [a]); }
  private duree(route: number, longueur: number) {
    const r = this.routes[route];
    return longueur / (r.vitesseMax / 3.6) * (r.id.startsWith("circuit") ? 4 : r.surface === "terre" || r.surface === "gravier" ? 1.6 : 1);
  }

  private accrocher(x: number, z: number): Accroche | null {
    let mieux: Accroche | null = null;
    this.routes.forEach((r, route) => {
      for (let i = 0; i < r.points.length; i++) {
        const p = r.points[i], ecart = Math.hypot(p.x - x, p.z - z);
        if (!mieux || ecart < mieux.ecart) mieux = { route, i, ecart };
      }
    });
    return mieux;
  }

  tracer(x0: number, z0: number, x1: number, z1: number): Itineraire | null {
    const A = this.accrocher(x0, z0), B = this.accrocher(x1, z1);
    if (!A || !B) return null;
    const ra = this.routes[A.route], rb = this.routes[B.route];
    const troncon = (route: number, i: number, k: number) => {
      const p = this.routes[route].points;
      return i <= k ? p.slice(i, k + 1) : p.slice(k, i + 1).reverse();
    };
    const finir = (morceaux: { x: number; z: number }[][]): Itineraire => {
      const points = [...morceaux.flat().map((p) => ({ x: p.x, z: p.z })), { x: x1, z: z1 }];
      let longueur = 0;
      for (let i = 1; i < points.length; i++) longueur += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
      return { points, longueur };
    };
    if (A.route === B.route && (!ra.sensUnique || B.i >= A.i)) return finir([troncon(A.route, A.i, B.i)]);

    const s = (r: TronconRoute, i: number) => r.points[i].s - r.points[0].s;
    // Dijkstra : une trentaine de nœuds, une simple recherche du minimum suffit.
    const cout = new Map<number, number>(), venu = new Map<number, { de: number; a: Arete } | null>(), faits = new Set<number>();
    const ouvrir = (n: number | undefined, c: number) => { if (n !== undefined && c < (cout.get(n) ?? Infinity)) { cout.set(n, c); venu.set(n, null); } };
    ouvrir(ra.noeudArrivee, this.duree(A.route, longueurRoute(ra) - s(ra, A.i)));
    if (!ra.sensUnique) ouvrir(ra.noeudDepart, this.duree(A.route, s(ra, A.i)));
    for (;;) {
      let n = -1, c = Infinity;
      for (const [k, v] of cout) if (!faits.has(k) && v < c) { n = k; c = v; }
      if (n < 0) break;
      faits.add(n);
      for (const a of this.graphe.get(n) ?? []) if (c + a.cout < (cout.get(a.vers) ?? Infinity)) { cout.set(a.vers, c + a.cout); venu.set(a.vers, { de: n, a }); }
    }
    const parDebut = rb.noeudDepart !== undefined ? (cout.get(rb.noeudDepart) ?? Infinity) + this.duree(B.route, s(rb, B.i)) : Infinity;
    const parFin = rb.noeudArrivee !== undefined && !rb.sensUnique ? (cout.get(rb.noeudArrivee) ?? Infinity) + this.duree(B.route, longueurRoute(rb) - s(rb, B.i)) : Infinity;
    if (parDebut === Infinity && parFin === Infinity) return null;
    let n = parDebut <= parFin ? rb.noeudDepart! : rb.noeudArrivee!;
    const morceaux = [troncon(B.route, parDebut <= parFin ? 0 : rb.points.length - 1, B.i)];
    for (let e = venu.get(n); e; e = venu.get(n)) {
      const fin = this.routes[e.a.route].points.length - 1;
      morceaux.unshift(e.a.sens > 0 ? troncon(e.a.route, 0, fin) : troncon(e.a.route, fin, 0));
      n = e.de;
    }
    morceaux.unshift(troncon(A.route, A.i, n === ra.noeudArrivee && (ra.noeudDepart !== n || ra.sensUnique || s(ra, A.i) > longueurRoute(ra) / 2) ? ra.points.length - 1 : 0));
    return finir(morceaux);
  }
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
export const PRIME_DECOUVERTE = 400; // $ tous les 10 %

/** Part du réseau déjà parcourue, par cases de 100 m. */
export class Decouverte {
  private cases = new Map<string, Set<number>>();
  private grille = new Map<string, { id: string; c: number; x: number; z: number; demi: number }[]>();
  private nb = new Map<string, number>();
  private total = 0;
  private vues = 0;

  constructor(routes: readonly TronconRoute[], sauvee?: unknown) {
    const connus = (sauvee && typeof sauvee === "object" ? sauvee : {}) as Record<string, unknown>;
    for (const r of routes) {
      const n = Math.max(1, Math.ceil(longueurRoute(r) / PAS_DECOUVERTE)), s0 = r.points[0].s;
      this.total += n; this.nb.set(r.id, n);
      const vus = new Set<number>(), lus = connus[r.id];
      if (Array.isArray(lus)) for (const c of lus) if (Number.isInteger(c) && c >= 0 && c < n) vus.add(c);
      this.cases.set(r.id, vus);
      this.vues += vus.size;
      for (const p of r.points) {
        const cle = `${Math.floor(p.x / 40)},${Math.floor(p.z / 40)}`, o = { id: r.id, c: Math.min(n - 1, Math.floor((p.s - s0) / PAS_DECOUVERTE)), x: p.x, z: p.z, demi: r.largeur / 2 + 2 };
        const l = this.grille.get(cle);
        if (l) l.push(o); else this.grille.set(cle, [o]);
      }
    }
  }

  get part() { return this.total ? this.vues / this.total : 0; }

  /** Note la case sous le véhicule. Rend le nombre de paliers de 10 % franchis. */
  passer(x: number, z: number): number {
    const gx = Math.floor(x / 40), gz = Math.floor(z / 40), avant = Math.floor(this.part * 10 + 1e-9), n0 = this.vues;
    for (let i = gx - 1; i <= gx + 1; i++) for (let k = gz - 1; k <= gz + 1; k++) for (const o of this.grille.get(`${i},${k}`) ?? []) {
      const vus = this.cases.get(o.id)!;
      if (!vus.has(o.c) && Math.hypot(o.x - x, o.z - z) < o.demi) { vus.add(o.c); this.vues++; }
    }
    return this.vues === n0 ? 0 : Math.floor(this.part * 10 + 1e-9) - avant;
  }

  vue(id: string, distance: number) { return this.cases.get(id)?.has(Math.min((this.nb.get(id) ?? 1) - 1, Math.floor(distance / PAS_DECOUVERTE))) ?? false; }
  exporter(): Record<string, number[]> { return Object.fromEntries([...this.cases].filter(([, s]) => s.size).map(([id, s]) => [id, [...s]])); }
}
