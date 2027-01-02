// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Emplacements des radars fixes et des contrôles de police, tirés de la carte : toujours les mêmes sur une île donnée. */
import { estIle } from "./ileDepartementale.ts";
import { estPlaisir } from "./plaisir.ts";
import { estCircuit, limiteEn } from "./limites.ts";
import type { Carte, NoeudMonde, PointRoute, TronconRoute } from "./types.ts";

export interface Poste {
  route: string; s: number; sens: 1 | -1; limite: number;
  /** Point de l'axe, tangente dans le sens contrôlé. */ x: number; y: number; z: number; tx: number; tz: number;
  /** Demi-largeur de la chaussée contrôlée, m. */ demi: number;
  /** Pied de l'appareil, ou place de la voiture de police. */ px: number; py: number; pz: number;
}
export interface Radar extends Poste {
  panneau: { x: number; y: number; z: number; tx: number; tz: number };
  /** Photographie de face : une moto, sans plaque à l'avant, n'y est pas identifiable. */
  face: boolean;
  /** Tourelle sur mât de quatre mètres, vieille cabine grise au sol, ou petite tourelle de ville. */
  modele: ModeleRadar;
}
export type ModeleRadar = "tourelle" | "cabine" | "urbain";
/** Fin 2026, environ 1 400 tourelles pour 400 anciennes cabines ; les mini-tourelles sont pour la ville. */
const modeleDe = (g: Genre, i: number): ModeleRadar => (g === "ville" ? "urbain" : i % 4 === 1 ? "cabine" : "tourelle");
/** Plus de trois radars de vitesse fixes sur quatre photographient par l'arrière (Sécurité routière) : ici, quatre sur cinq. */
const RANG_FACE = (i: number) => i % 5 === 3;
/** Une île de 157 km n'aurait qu'un ou deux radars à la moyenne française ; cinq suffisent pour en croiser. */
export const RADARS = { autoroute: 2, route: 2, ville: 1 } as const;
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
/** Place de stationnement au bord de cette route, face au sens contrôlé, ou null si rien ne s'y prête. */
export function placeAuBord(carte: Carte, r: TronconRoute, i: number, sens: 1 | -1, recul: number, place: number): Poste | null {
  const b = bord(carte, r, i, sens, recul, place), p = r.points[i], limite = b && limiteEn(r, p.s, false, sens); if (!b || !limite) return null;
  return { route: r.id, s: p.s, sens, limite, x: p.x, y: p.y, z: p.z, tx: p.tx * sens, tz: p.tz * sens, demi: r.largeur / 2 + 1, px: b.x, py: b.y, pz: b.z };
}
const index = (P: readonly PointRoute[], s: number) => { let a = 0, b = P.length - 1; while (a < b) { const m = (a + b) >> 1; if (P[m].s < s) a = m + 1; else b = m; } return a; };

const rangDe = (S: Float64Array, s: number) => { let a = 0, b = S.length - 1; while (a < b) { const m = (a + b) >> 1; if (S[m] < s) a = m + 1; else b = m; } return a; };

/** Tous les endroits convenables : route dégagée, limite stable, ligne droite ou grande courbe. */
export function postes(carte: Carte, recul: number, place: number, pas = 60, garde: (p: PointRoute, r: TronconRoute) => boolean = () => true): Poste[] {
  const l: Poste[] = [];
  for (const r of carte.routes) {
    if (estCircuit(r.id) || r.voisine || r.bretelle || r.acces || r.zone30 || r.niveau !== 0 || r.surface === "gravier" || r.surface === "terre") continue;
    const P = r.points, A = r.courbee?.s, L = A ? A[A.length - 1] : P[P.length - 1].s, g = genreRoute(r); if (L < 260) continue;
    for (let s0 = 120; s0 < L - 120; s0 += pas) {
      const i = A ? rangDe(A, s0) : index(P, s0), s = A ? P[i].s : s0; if (!garde(P[i], r)) continue;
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
/** Crans du réglage : multiple du nombre de radars, ou de la fréquence des contrôles de police. */
export const DENSITES = [0.5, 1, 2, 3, 5] as const;
export const NOMS_DENSITE = ["Rares", "Habituels", "Fréquents", "Très fréquents", "Partout"] as const;
export const lireDensite = (x: unknown): number => (typeof x === "number" && (DENSITES as readonly number[]).includes(x) ? x : 1);
/** Quatre radars à la densité 1, éloignés les uns des autres, chacun annoncé par son panneau. Les premiers restent en place quand on en ajoute. */
export function placerRadars(carte: Carte, densite = 1): Radar[] {
  // Départementales ajoutées et droites assouplies : aucun radar fixe, pour que ceux d'avant gardent leur place.
  const ajoutee = new Set(carte.routes.filter((r) => estPlaisir(r.id) || estIle(r.id) || (r.origine !== undefined && !r.courbee)).map((r) => r.id));
  // Portion légèrement courbée depuis : pas de radar, ceux du reste de la route ne bougent pas.
  const courbees = new Map(carte.routes.filter((r) => r.courbee).map((r) => [r.id, r])), deplace = (p: Poste) => { const r = courbees.get(p.route), i = r ? index(r.points, p.s) : 0; return Boolean(r?.courbee!.portions.some(([a, b]) => i > a && i < b)); };
  // Ni masqué par un panneau, ni lui-même devant : 30 m de champ libre.
  const tous = postes(carte, 1.7, 3).filter((p) => !ajoutee.has(p.route) && !deplace(p) && !panneauPres(carte, p.px, p.pz, 30)), choix: Radar[] = [], par = new Map(carte.routes.map((r) => [r.id, r]));
  const genres = Object.keys(RADARS) as Genre[], ordre: Genre[] = []; for (let k = 0; k < Math.ceil(densite); k++) for (const g of genres) for (let n = 0; n < RADARS[g]; n++) ordre.push(g);
  const total = Math.max(1, Math.round((ordre.length / Math.ceil(densite)) * densite));
  for (const g of ordre.slice(0, total)) {
    const l = tous.filter((p) => genreRoute(par.get(p.route)!) === g).map((p) => ({ p, d: Math.min(9000, ...choix.map((q) => Math.hypot(q.x - p.x, q.z - p.z))) - Math.hypot(p.x, p.z) * 0.6 })).filter((q) => !choix.length || choix.every((c) => Math.hypot(c.x - q.p.x, c.z - q.p.z) > 500)).sort((a, b) => b.d - a.d);
    for (const { p } of l) { const r = par.get(p.route)!, panneau = annoncer(carte, r, p, ANNONCE[g]); if (panneau) { choix.push({ ...p, panneau, face: RANG_FACE(choix.length), modele: modeleDe(g, choix.length) }); break; } }
  }
  return choix;
}
const panneauPres = (carte: Carte, x: number, z: number, d: number) => Boolean(carte.decor?.panneaux.some((q) => Math.hypot(q.x - x, q.z - z) < d));
function annoncer(carte: Carte, r: TronconRoute, p: Poste, loin: number) {
  // Sur un tronçon court, le panneau se rapproche, sans jamais descendre sous 60 % de la distance voulue.
  for (let d = loin; d >= loin * 0.6; d -= 15) {
    const A = r.courbee?.s, s = (A ? A[index(r.points, p.s)] : p.s) - d * p.sens; if (s < 25 || s > (A ? A[A.length - 1] : r.points[r.points.length - 1].s) - 25) continue;
    const i = A ? rangDe(A, s) : index(r.points, s), b = bord(carte, r, i, p.sens, 1.9, 1.5); if (b && !panneauPres(carte, b.x, b.z, 20)) return { ...b, tx: r.points[i].tx * p.sens, tz: r.points[i].tz * p.sens };
  }
  return null;
}
/** Franchissement du radar entre deux images, dans le sens contrôlé et sur la bonne moitié de chaussée. */
export function franchit(p: Poste, ax: number, az: number, bx: number, bz: number, y: number): boolean {
  const a = (ax - p.x) * p.tx + (az - p.z) * p.tz, b = (bx - p.x) * p.tx + (bz - p.z) * p.tz; if (!(a < 0 && b >= 0) || b - a > 12 || Math.abs(y - p.y) > 4) return false;
  return Math.abs((bz - p.z) * p.tx - (bx - p.x) * p.tz) < p.demi;
}
/** Bras de carrefour en ville ou sur route, vus dans le sens où l'on arrive. */
function approches(carte: Carte, garde: (n: NoeudMonde) => boolean) {
  const l: { r: TronconRoute; sens: 1 | -1; noeud: NoeudMonde; L: number }[] = [];
  for (const r of carte.routes) {
    const L = r.points[r.points.length - 1].s; if (estCircuit(r.id) || r.voisine || r.bretelle || r.acces || r.autoroute || r.niveau !== 0 || r.surface !== "bitume" || L < 140) continue;
    for (const sens of (r.sensUnique ? [1] : [1, -1]) as (1 | -1)[]) { const n = carte.noeuds?.[(sens > 0 ? r.noeudArrivee : r.noeudDepart) ?? -1]; if (n && !n.voie && n.rayon && garde(n)) l.push({ r, sens, noeud: n, L }); }
  }
  return l;
}
/** Contrôle posté juste avant un carrefour, d'où les agents voient le feu ou la priorité. */
function guet(carte: Carte, x: number, z: number, ux: number, uz: number, route: string | undefined, alea: () => number): Poste | null {
  const l: Poste[] = [];
  for (const { r, sens, noeud, L } of approches(carte, (n) => Math.hypot(n.x - x, n.z - z) > 350 && Math.hypot(n.x - x, n.z - z) < 950 && (n.x - x) * ux + (n.z - z) * uz > 0)) for (const d of [28, 36, 44, 52, 60]) {
    const s = sens > 0 ? L - noeud.rayon! - d : noeud.rayon! + d, i = index(r.points, s), p = r.points[i], tx = p.tx * sens, tz = p.tz * sens; if ((p.x - x) * tx + (p.z - z) * tz <= 0 || (p.x - x) * ux + (p.z - z) * uz < Math.max(210, 0.5 * Math.hypot(p.x - x, p.z - z))) continue;
    const b = bord(carte, r, i, sens, 3.2, 2.8), limite = limiteEn(r, s, false, sens); if (b && limite) { l.push({ route: r.id, s: p.s, sens, limite, x: p.x, y: p.y, z: p.z, tx, tz, demi: r.largeur / 2 + 1, px: b.x, py: b.y, pz: b.z }); break; }
  }
  const memes = l.filter((p) => p.route === route), q = memes.length ? memes : l; return q.length ? q[Math.floor(alea() * q.length)] : null;
}
/** Une place au hasard pour un contrôle de police, 450 à 950 m devant le joueur et dans son sens de marche ; sur sa propre route si possible. */
export function posteDevant(carte: Carte, x: number, z: number, cap: number, route: string | undefined, alea: () => number): Poste | null {
  const ux = Math.sin(cap), uz = -Math.cos(cap), g = alea() < 0.5 ? guet(carte, x, z, ux, uz, route, alea) : null; if (g) return g;
  const l = postes(carte, 3.2, 2.8, 40, (p) => { const d = Math.hypot(p.x - x, p.z - z); return d > 450 && d < 950 && (p.x - x) * ux + (p.z - z) * uz > d * 0.5; })
    .filter((p) => (p.x - x) * p.tx + (p.z - z) * p.tz > 0), memes = l.filter((p) => p.route === route), q = memes.length ? memes : l;
  return q.length ? q[Math.floor(alea() * q.length)] : null;
}
