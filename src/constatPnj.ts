// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Après un petit choc sur route : le conducteur se range, descend, va voir la tôle touchée, remonte et repart. Ici, tout ce qui ne dépend pas du réseau :
 * paliers, durées, tour de la voiture à pied, pas de côté devant un véhicule. Le déroulé est dans `TraficReseau` (`vivreConstat`, trafic.ts), l'image dans `vueConstat.ts`.
 */
import type { Usager } from "./trafic.ts";

/** Ce que le choc a changé à sa propre vitesse, m/s. `EFFLEURE` : en dessous, il continue. `FRANC` : au-delà, la voiture part en glissade. */
export const EFFLEURE = 0.8, FRANC = 2.2;
/** Vitesse d'impact à partir de laquelle la tôle est touchée même si le véhicule, très lourd, n'a presque rien senti, m/s. */
const TOLE = 2;
export type PalierChoc = "effleure" | "petit" | "franc";
export const palierChoc = (dv: number, vn: number): PalierChoc => (dv >= FRANC ? "franc" : dv >= EFFLEURE || vn >= TOLE ? "petit" : "effleure");

/** Conducteurs dehors en même temps au plus, et distance du joueur au-delà de laquelle tout se termine aussitôt, m. */
export const DEHORS_MAX = 4, OUBLI_CONSTAT = 150;
/** Distance parcourue au plus en cherchant où se ranger, m ; durée totale au plus, s. */
export const CHERCHE_MAX = 400, CONSTAT_MAX = 110;

export type Phase = "sonne" | "range" | "arret" | "fenetre" | "sort" | "va" | "regarde" | "rejoint" | "parle" | "retour" | "revient" | "monte" | "pret";
/** Conducteur descendu, à l'endroit où il est. `pose` : il marche, se penche sur la tôle, ou parle (`tour` : chacun le sien). */
export interface Dehors { x: number; z: number; cap: number; vit: number; pose: "marche" | "penche" | "parle"; tour: 1 | -1 }
export interface Constat {
  phase: Phase; /** Secondes dans la phase, durée prévue, et secondes depuis le début. */ t: number; duree: number; total: number;
  /** Point touché, dans le repère de la caisse (x à droite, z vers l'arrière), m. */ zone: { x: number; z: number };
  /** Lenteur du conducteur : 1 en moyenne, plus chez un prudent. */ lenteur: number; /** Il descend, ou regarde seulement par la vitre. */ descend: boolean;
  /** Garé : on le contourne comme un véhicule en panne. */ arrete: boolean;
  /** Où il se range : route, abscisse, écart à l'axe. */ stop?: { route: number; s: number; d: number }; parcouru: number;
  /** Secondes depuis qu'il est garé. */ depuis: number;
  /** L'autre conducteur, s'ils se sont touchés entre eux. */ autre?: Usager;
  /** Place sur le tour de la caisse, but, sens de marche, portière choisie. */ u: number; but: number; sens: 1 | -1; porte: number;
}
type Caisse = { x: number; z: number; cap: number; dl: number; dL: number };

/** Durées selon le caractère : `hate` est son rapport à la limitation (0,72 flâneur à 1,34 sportif). */
export const lenteurDe = (hate: number) => Math.min(1.3, Math.max(0.65, 1 + (1 - hate) * 1.1));
/** Un pressé sur deux ne descend pas. */
export const descendra = (hate: number, x: number) => hate < 1.1 || x < 0.5;
/** Temps passé penché sur la tôle, s : ce qui reste d'un arrêt de 13 à 19 s en moyenne, marche comprise. */
export const regard = (lenteur: number, marche: number, x: number) => Math.max(2.5, Math.min(12, (13 + 6 * x) * lenteur - marche - 4));

// --- Tour de la caisse à pied. Abscisse `u` : 0 à l'avant gauche, puis l'avant, la droite, l'arrière, la gauche.

/** Distance du corps à la tôle, m. */
export const TOUR = 0.42;
const modulo = (a: number, n: number) => ((a % n) + n) % n, tourner = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const perimetre = (c: Caisse) => 4 * (c.dl + c.dL + 2 * TOUR);
/** Repère de la caisse vers le monde. */
export const versMonde = (c: Caisse, x: number, z: number) => { const s = Math.sin(c.cap), k = Math.cos(c.cap); return { x: c.x + x * k - z * s, z: c.z + x * s + z * k }; };
export const versCaisse = (c: Caisse, x: number, z: number) => { const s = Math.sin(c.cap), k = Math.cos(c.cap), dx = x - c.x, dz = z - c.z; return { x: dx * k + dz * s, z: dz * k - dx * s }; };
function local(c: Caisse, u: number) {
  const W = c.dl + TOUR, H = c.dL + TOUR; let v = modulo(u, perimetre(c));
  if (v < 2 * W) return { x: v - W, z: -H }; v -= 2 * W; if (v < 2 * H) return { x: W, z: v - H }; v -= 2 * H;
  if (v < 2 * W) return { x: W - v, z: H }; return { x: -W, z: H - (v - 2 * W) };
}
export const lieu = (c: Caisse, u: number) => { const p = local(c, u); return versMonde(c, p.x, p.z); };
/** Place du tour la plus proche d'un point de la caisse. */
export function abscisse(c: Caisse, x: number, z: number): number {
  const W = c.dl + TOUR, H = c.dL + TOUR, bx = Math.max(-c.dl, Math.min(c.dl, x)), bz = Math.max(-c.dL, Math.min(c.dL, z));
  const e = [z + c.dL, c.dl - x, c.dL - z, x + c.dl], k = e.indexOf(Math.min(...e)); return k === 0 ? bx + W : k === 1 ? 2 * W + bz + H : k === 2 ? 2 * W + 2 * H + W - bx : 4 * W + 2 * H + H - bz;
}
/** Du côté de la circulation (à gauche), entre les deux bouts de la caisse. */
export const aGauche = (c: Caisse, u: number) => local(c, u).x < -c.dl;
/** Portières avant : gauche, puis droite. */
export const portieres = (c: Caisse) => [abscisse(c, -c.dl, -0.08 * c.dL), abscisse(c, c.dl, -0.08 * c.dL)] as const;
/** Coin arrière droit ou avant droit, d'où l'on rejoint l'autre conducteur par le bas-côté. */
export const coin = (c: Caisse, arriere: boolean) => abscisse(c, c.dl, arriere ? c.dL - 0.15 : 0.15 - c.dL);
/** Sens du tour : le plus court, en évitant le côté de la circulation. */
export function sensVers(c: Caisse, de: number, vers: number): 1 | -1 {
  const P = perimetre(c), cout = (sens: 1 | -1) => { const L = modulo((vers - de) * sens, P); let n = 0; for (let k = 0; k < 16; k++) if (aGauche(c, de + sens * L * (k + 0.5) / 16)) n++; return L * (1 + n / 8); };
  return cout(1) <= cout(-1) ? 1 : -1;
}
export const chemin = (c: Caisse, de: number, vers: number, sens: 1 | -1) => modulo((vers - de) * sens, perimetre(c));

/** Un pas sur le tour. Rend vrai une fois arrivé. */
export function longer(c: Caisse, k: Constat, pas: number): boolean {
  const reste = chemin(c, k.u, k.but, k.sens); if (reste < 1e-3 || reste > perimetre(c) - 1e-3) return true;
  if (pas >= reste) { k.u = k.but; return true; } k.u = modulo(k.u + k.sens * pas, perimetre(c)); return false;
}
/** Cap à prendre pour regarder un point. */
export const vers = (p: { x: number; z: number }, q: { x: number; z: number }) => Math.atan2(q.x - p.x, -(q.z - p.z));
export const pivoter = (p: { cap: number }, vise: number, dt: number) => { p.cap += Math.max(-5 * dt, Math.min(5 * dt, tourner(vise - p.cap))); };

// --- Personne n'est jamais renversé

export interface Menace { x: number; z: number; vx: number; vz: number; cap: number; dl: number; dL: number }
/** Rayon d'un corps, m. */
const CORPS = 0.3;
const dans = (c: Caisse, x: number, z: number, e: number) => { const p = versCaisse(c, x, z); return Math.abs(p.x) < c.dl + e && Math.abs(p.z) < c.dL + e; };
/** Vrai si un véhicule passera contre le flanc gauche de la caisse dans les `delai` secondes. */
export function gaucheExposee(c: Caisse, M: readonly Menace[], delai: number): boolean {
  const s = Math.sin(c.cap), k = Math.cos(c.cap);
  return M.some((m) => { const p = versCaisse(c, m.x, m.z), v = -(m.vx * s - m.vz * k); /* v > 0 : il recule vers l'arrière de la caisse */ if (p.x > c.dl || p.x < -c.dl - 2 * TOUR - 1.2 - m.dl) return false; const long = c.dL + m.dL + 1.2; if (Math.abs(p.z) < long) return true; const t = (Math.abs(p.z) - long) / Math.max(0.1, p.z > 0 ? -v : v); return t > 0 && t < delai; });
}
/**
 * Pas de côté devant un véhicule qui arrive, jamais à travers sa propre voiture, puis mise hors de toute caisse. Rend « coincé » s'il n'y a pas de place :
 * il est alors remonté à bord. Appelé à chaque pas, après la marche.
 */
export function esquiver(p: Dehors, M: readonly Menace[], sienne: Caisse, dt: number): "libre" | "fuit" | "coince" {
  let etat: "libre" | "fuit" = "libre";
  for (const m of M) {
    const v = Math.hypot(m.vx, m.vz), dx = p.x - m.x, dz = p.z - m.z; if (v < 1.2 || dx * dx + dz * dz > (12 + 2.5 * v) ** 2) continue;
    const ax = m.vx / v, az = m.vz / v, long = dx * ax + dz * az, trav = dz * ax - dx * az, b = Math.abs(ax * Math.sin(m.cap) - az * Math.cos(m.cap)), q = Math.sqrt(Math.max(0, 1 - b * b));
    const large = m.dl * b + m.dL * q + CORPS + 0.25, L = m.dL * b + m.dl * q; if (Math.abs(trav) >= large || long < -L - 0.3 || long > L + 1 + 2.2 * v) continue;
    const delai = Math.max(0.05, (long - L) / v - 0.25); let mieux = Infinity, w = 0;
    for (const c of [1, -1]) { const e = c * large * 1.05 - trav; if (e * c < 0 || Math.abs(e) >= mieux) continue; let libre = true; for (let n = 1; n <= 6; n++) if (dans(sienne, p.x - az * e * n / 6, p.z + ax * e * n / 6, 0.12)) libre = false; if (libre) { mieux = Math.abs(e); w = Math.sign(e); } }
    if (!w) return "coince";
    const pas = Math.min(mieux, Math.max(1.8, Math.min(7, mieux / delai)) * dt); p.x += -az * w * pas; p.z += ax * w * pas; p.vit = pas / dt; etat = "fuit";
  }
  // Hors de toute caisse, la sienne comprise : poussé vers le bord le plus proche.
  const tous: Caisse[] = [...M.filter((m) => Math.abs(m.x - p.x) + Math.abs(m.z - p.z) < 14), sienne];
  for (let n = 0; n < 3; n++) for (const c of tous) { const e = c === sienne ? 0.2 : CORPS; if (!dans(c, p.x, p.z, e)) continue; const q = versCaisse(c, p.x, p.z), ex = c.dl + e - Math.abs(q.x), ez = c.dL + e - Math.abs(q.z); if (ex < ez) q.x += (q.x < 0 ? -1 : 1) * (ex + 0.01); else q.z += (q.z < 0 ? -1 : 1) * (ez + 0.01); Object.assign(p, versMonde(c, q.x, q.z)); }
  return tous.some((c) => dans(c, p.x, p.z, 0.15)) ? "coince" : etat;
}
