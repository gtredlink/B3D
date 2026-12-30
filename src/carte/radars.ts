/** Emplacements des radars fixes et des contrôles de police, tirés de la carte : toujours les mêmes sur une île donnée. */
import { estCircuit, limiteEn } from "./limites.ts";
import type { Carte, PointRoute, TronconRoute } from "./types.ts";

export interface Poste {
  route: string; s: number; sens: 1 | -1; limite: number;
  /** Point de l'axe, tangente dans le sens contrôlé. */ x: number; y: number; z: number; tx: number; tz: number;
  /** Demi-largeur de la chaussée contrôlée, m. */ demi: number;
  /** Pied de l'appareil, ou place de la voiture de police. */ px: number; py: number; pz: number;
}
export interface Radar extends Poste { panneau: { x: number; y: number; z: number; tx: number; tz: number } }
/** Une île de 157 km n'aurait qu'un ou deux radars à la moyenne française ; quatre suffisent pour en croiser. */
export const RADARS = { autoroute: 1, route: 2, ville: 1 } as const;
/** Distance du panneau d'annonce, m. */
const ANNONCE = { autoroute: 900, route: 400, ville: 180 } as const;
export type Genre = keyof typeof RADARS;
export const genreRoute = (r: TronconRoute): Genre => (r.autoroute ? "autoroute" : r.agglo ? "ville" : "route");
const LIMITE_MIN: Record<Genre, number> = { autoroute: 110, route: 80, ville: 50 };

const libre = (carte: Carte, x: number, z: number, r: number) => !carte.autour(x, z).some((o) => (o.forme === "segment" ? distSegment(x, z, o) : Math.hypot(o.x - x, o.z - z) - (o.forme === "boite" ? Math.hypot(o.dl, o.dL) : o.r)) < r);
function distSegment(x: number, z: number, o: { x1: number; z1: number; x2: number; z2: number; r: number }) {
  const a = o.x2 - o.x1, b = o.z2 - o.z1, t = Math.max(0, Math.min(1, ((x - o.x1) * a + (z - o.z1) * b) / (a * a + b * b || 1))); return Math.hypot(x - o.x1 - a * t, z - o.z1 - b * t) - o.r;
}
/** Bord de route utilisable à `recul` m de la chaussée : ni surlargeur, ni obstacle, ni talus, ni autre route. */
function bord(carte: Carte, r: TronconRoute, i: number, sens: 1 | -1, recul: number, place: number) {
  const p = r.points[i]; if ((sens > 0 ? r.surLargeurD : r.surLargeurG)?.[i]) return null;
  const d = (r.largeur / 2 + recul) * sens, x = p.x - p.tz * d, z = p.z + p.tx * d, y = carte.hauteurSol(x, z);
  if (Math.abs(y - p.y) > 0.9 || carte.estDansEau?.(x, z) || (carte.bordRoute?.(x, z) ?? 9) < recul - 0.7 || !libre(carte, x, z, place)) return null;
  return { x, y, z };
}
const index = (P: readonly PointRoute[], s: number) => { let a = 0, b = P.length - 1; while (a < b) { const m = (a + b) >> 1; if (P[m].s < s) a = m + 1; else b = m; } return a; };

/** Tous les endroits convenables : route dégagée, limite stable, ligne droite ou grande courbe. */
export function postes(carte: Carte, recul: number, place: number, pas = 60, garde: (p: PointRoute, r: TronconRoute) => boolean = () => true): Poste[] {
  const l: Poste[] = [];
  for (const r of carte.routes) {
    if (estCircuit(r.id) || r.voisine || r.bretelle || r.acces || r.zone30 || r.niveau !== 0 || r.surface === "gravier" || r.surface === "terre") continue;
    const P = r.points, L = P[P.length - 1].s, g = genreRoute(r); if (L < 260) continue;
    for (let s = 120; s < L - 120; s += pas) {
      const i = index(P, s); if (!garde(P[i], r)) continue;
      const lim = limiteEn(r, s); if (!lim || lim < LIMITE_MIN[g] || [-110, 0, 60].some((d) => ([1, -1] as const).some((c) => limiteEn(r, s + d, false, c) !== lim))) continue;
      let droit = true; for (let k = index(P, s - 110); k < P.length && P[k].s < s + 60; k++) if (Math.abs(P[k].courbure) > 1 / 260) { droit = false; break; }
      if (!droit) continue;
      for (const sens of (r.sensUnique ? [1] : [1, -1]) as (1 | -1)[]) {
        const b = bord(carte, r, i, sens, recul, place); if (!b) continue;
        l.push({ route: r.id, s: P[i].s, sens, limite: lim, x: P[i].x, y: P[i].y, z: P[i].z, tx: P[i].tx * sens, tz: P[i].tz * sens, demi: r.largeur / 2 + 1, px: b.x, py: b.y, pz: b.z });
      }
    }
  }
  return l;
}
/** Quatre radars éloignés les uns des autres, chacun annoncé par son panneau. */
export function placerRadars(carte: Carte): Radar[] {
  // Ni masqué par un panneau, ni lui-même devant : 30 m de champ libre.
  const tous = postes(carte, 1.7, 3).filter((p) => !panneauPres(carte, p.px, p.pz, 30)), choix: Radar[] = [], par = new Map(carte.routes.map((r) => [r.id, r]));
  for (const g of Object.keys(RADARS) as Genre[]) for (let n = 0; n < RADARS[g]; n++) {
    const l = tous.filter((p) => genreRoute(par.get(p.route)!) === g).map((p) => ({ p, d: Math.min(9000, ...choix.map((q) => Math.hypot(q.x - p.x, q.z - p.z))) - Math.hypot(p.x, p.z) * 0.6 })).sort((a, b) => b.d - a.d);
    for (const { p } of l) { const r = par.get(p.route)!, panneau = annoncer(carte, r, p, ANNONCE[g]); if (panneau) { choix.push({ ...p, panneau }); break; } }
  }
  return choix;
}
const panneauPres = (carte: Carte, x: number, z: number, d: number) => Boolean(carte.decor?.panneaux.some((q) => Math.hypot(q.x - x, q.z - z) < d));
function annoncer(carte: Carte, r: TronconRoute, p: Poste, loin: number) {
  // Sur un tronçon court, le panneau se rapproche, sans jamais descendre sous 60 % de la distance voulue.
  for (let d = loin; d >= loin * 0.6; d -= 15) {
    const s = p.s - d * p.sens; if (s < 25 || s > r.points[r.points.length - 1].s - 25) continue;
    const i = index(r.points, s), b = bord(carte, r, i, p.sens, 1.9, 1.5); if (b && !panneauPres(carte, b.x, b.z, 20)) return { ...b, tx: r.points[i].tx * p.sens, tz: r.points[i].tz * p.sens };
  }
  return null;
}
/** Franchissement du radar entre deux images, dans le sens contrôlé et sur la bonne moitié de chaussée. */
export function franchit(p: Poste, ax: number, az: number, bx: number, bz: number, y: number): boolean {
  const a = (ax - p.x) * p.tx + (az - p.z) * p.tz, b = (bx - p.x) * p.tx + (bz - p.z) * p.tz; if (!(a < 0 && b >= 0) || b - a > 12 || Math.abs(y - p.y) > 4) return false;
  return Math.abs((bz - p.z) * p.tx - (bx - p.x) * p.tz) < p.demi;
}
/** Une place au hasard pour un contrôle de police, 450 à 950 m devant le joueur et dans son sens de marche ; sur sa propre route si possible. */
export function posteDevant(carte: Carte, x: number, z: number, cap: number, route: string | undefined, alea: () => number): Poste | null {
  const ux = Math.sin(cap), uz = -Math.cos(cap), l = postes(carte, 3.2, 2.8, 40, (p) => { const d = Math.hypot(p.x - x, p.z - z); return d > 450 && d < 950 && (p.x - x) * ux + (p.z - z) * uz > d * 0.5; })
    .filter((p) => (p.x - x) * p.tx + (p.z - z) * p.tz > 0), memes = l.filter((p) => p.route === route), q = memes.length ? memes : l;
  return q.length ? q[Math.floor(alea() * q.length)] : null;
}
