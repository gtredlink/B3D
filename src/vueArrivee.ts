// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Vue d'arrivée devant un garage ou une concession : caméra libre reculée qui montre ensemble le véhicule et l'enseigne, puis retour exact à la vue
 * d'avant dès que le joueur repart. Logique pure, sans rendu.
 */
import type { Carte } from "./carte/types.ts";
import { type Concession, HAIE, PARCELLE } from "./concessions.ts";
import type { Garage } from "./garage.ts";

type P3 = readonly [number, number, number];
/** Volume qui cache la vue : bloc orienté, entre deux altitudes. */
export interface Ecran { x: number; z: number; cap: number; dl: number; dL: number; y0: number; y1: number }
export interface Cadrage { x: number; y: number; z: number; /** Orientation, hauteur (rad) et recul (m). */ a: number; b: number; rayon: number; /** Champ vertical (degrés) et format pour lesquels le recul est calculé. */ fov: number; ratio: number;
  /** Centre de l'enseigne : le mouvement d'arrivée en part. */ enseigne: P3; /** Vrai si la caméra serait dans un mur. */ dedans: (x: number, y: number, z: number) => boolean }
export interface Lieu { x: number; z: number; cap: number; vus: P3[]; ecrans: Ecran[]; angles: readonly number[] }

export const VUE_LIBRE = 4;
/** Champ vertical : plus ouvert en portrait, pour ne pas reculer trop loin. */
export const champ = (ratio: number) => (ratio < 1 ? 64 : 42);
const versMonde = (c: { x: number; z: number; cap: number }, la: number, lo: number) => ({ x: c.x + Math.cos(c.cap) * la + Math.sin(c.cap) * lo, z: c.z + Math.sin(c.cap) * la - Math.cos(c.cap) * lo });

/** Points de l'enseigne à garder dans l'image et volumes propres du lieu, en repère (droite, haut, avant). Cotes de modeleGarage.ts. */
export function lieuGarage(g: Pick<Garage, "x" | "z" | "cap">): { lieu: Lieu; faces: readonly { sens: 1 | -1; vus: P3[] }[] } {
  const bloc = (la: number, lo: number, dl: number, dL: number, y0: number, y1: number): Ecran => ({ ...versMonde(g, la, lo), cap: g.cap, dl, dL, y0, y1 });
  return {
    lieu: { x: g.x, z: g.z, cap: g.cap, vus: [], angles: [0.42, 0.28, 0.56, 0.14, 0.72, 0, 0.9, -0.14],
      ecrans: [bloc(5.2, 0, 1.9, 5.2, 0, 5.2), bloc(1.9, 0, 6, 5.45, 4.62, 5.3), bloc(-3.4, 4.8, 0.25, 0.25, 0, 4.8), bloc(-3.4, -4.8, 0.25, 0.25, 0, 4.8)] },
    // L'enseigne se lit des deux côtés : on se place derrière le véhicule d'abord, devant sinon.
    faces: ([-1, 1] as const).map((s) => ({ sens: s, vus: [[-1.6, 5.2, s * 5.7], [4, 5.2, s * 5.7], [-1.6, 6.6, s * 5.7], [4, 6.6, s * 5.7], [4.1, 9.2, s * 0.25], [6.7, 9.2, s * 0.25]] as P3[] })),
  };
}
export function lieuConcession(c: Pick<Concession, "x" | "z" | "cap" | "genre" | "style">): Lieu {
  const P = PARCELLE[c.genre], B = P.bati, xh = -P.axe + HAIE.recul, d = HAIE.demi[c.genre], haut = c.style === "aile" ? B.h - 0.65 : c.style === "portique" ? B.h + 1.05 : B.h - 0.75, x = B.x0 - (c.style === "portique" ? 1.3 : 0.25);
  const bloc = (la: number, lo: number, dl: number, dL: number, y0: number, y1: number): Ecran => ({ ...versMonde(c, la, lo), cap: c.cap, dl, dL, y0, y1 });
  return { x: c.x, z: c.z, cap: c.cap, angles: [-0.4, -0.25, -0.55, -0.1, 0.1, -0.75, 0.25, 0.4, 0.55, 0.75, -0.95, 0.95],
    vus: ([[-2.7, -0.65], [2.7, -0.65], [-2.7, 0.65], [2.7, 0.65]] as const).map(([lo, h]) => [x, haut + h, lo]),
    ecrans: [bloc((B.x0 + B.x1) / 2, 0, (B.x1 - B.x0) / 2, B.demi, 0, B.h), bloc(xh, d * 0.72, 0.25, 1, 0, 5.9), ...[-0.2, 0.22, 0.64].map((k) => bloc(xh, -d * k - 0.47, 0.08, 0.45, 3.1, 6.1))] };
}

/** Vrai si le segment caméra-point traverse le bloc. */
function coupe(e: Ecran, a: P3, b: P3): boolean {
  const s = Math.sin(e.cap), k = Math.cos(e.cap), loc = (p: P3) => { const dx = p[0] - e.x, dz = p[2] - e.z; return [dx * k + dz * s, p[1], dx * s - dz * k]; };
  const p = loc(a), q = loc(b), bas = [-e.dl, e.y0, -e.dL], haut = [e.dl, e.y1, e.dL]; let t0 = 0, t1 = 0.995;
  for (let i = 0; i < 3; i++) {
    const d = q[i] - p[i];
    if (Math.abs(d) < 1e-6) { if (p[i] < bas[i] || p[i] > haut[i]) return false; continue; }
    const u = (bas[i] - p[i]) / d, w = (haut[i] - p[i]) / d; t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w)); if (t0 > t1) return false;
  }
  return true;
}

/** Ce qui entoure le lieu et peut cacher la vue : bâtiments et arbres (feuillage compris). Le mobilier fin et les glissières ne comptent pas. */
function decor(carte: Pick<Carte, "autour" | "hauteurSol">, x: number, z: number, portee: number): Ecran[] {
  const vus = new Set<unknown>(), out: Ecran[] = [];
  for (let i = -portee; i <= portee; i += 8) for (let j = -portee; j <= portee; j += 8) for (const o of Math.hypot(i, j) > portee + 6 ? [] : carte.autour(x + i, z + j)) {
    if (vus.has(o) || o.forme === "segment" || (o.forme !== "boite" && o.casse)) continue; vus.add(o);
    if (/la concession|garage|atelier|pilier|haie|podium/.test(o.nom) && Math.hypot(o.x - x, o.z - z) < 26) continue; // volumes propres du lieu, décrits à part
    const sol = carte.hauteurSol(o.x, o.z), arbre = o.nom === "un arbre", r = o.forme === "boite" ? 0 : arbre ? Math.max(1.7, o.r * 7) : o.r;
    out.push({ x: o.x, z: o.z, cap: o.forme === "boite" ? o.cap : 0, dl: o.forme === "boite" ? o.dl : r, dL: o.forme === "boite" ? o.dL : r, y0: sol - 1, y1: Math.min(o.yMax ?? Infinity, sol + (arbre ? 8 : o.forme === "boite" ? 9 : 3)) });
  }
  return out;
}

export interface VehiculePose { x: number; z: number; cap: number; dl: number; dL: number; haut: number }
/** Essais de cadrage du lieu, du plus beau au dernier recours ; le premier où l'enseigne et le véhicule sont entiers et dégagés l'emporte. */
export function cadrer(l: { garage: Pick<Garage, "x" | "z" | "cap"> } | { concession: Pick<Concession, "x" | "z" | "cap" | "genre" | "style"> }, v: VehiculePose, carte: Pick<Carte, "autour" | "hauteurSol">, ratio: number): Cadrage & { degage: number } {
  const g = "garage" in l ? lieuGarage(l.garage) : null, lieu = g?.lieu ?? lieuConcession((l as { concession: Concession }).concession), y0 = carte.hauteurSol(lieu.x, lieu.z), yv = carte.hauteurSol(v.x, v.z);
  const auto: P3[] = [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [0.15, v.haut].map((h): P3 => { const q = versMonde(v, a * v.dl, b * v.dL); return [q.x, yv + h, q.z]; })));
  const propres = lieu.ecrans.map((e) => ({ ...e, y0: e.y0 + y0, y1: e.y1 + y0 })), autres = decor(carte, lieu.x, lieu.z, 40), murs = [...propres, ...autres];
  const dedans = (x: number, y: number, z: number) => murs.some((e) => { const dx = x - e.x, dz = z - e.z, s = Math.sin(e.cap), k = Math.cos(e.cap); return y > e.y0 && y < e.y1 + 0.3 && Math.abs(dx * k + dz * s) < e.dl + 0.4 && Math.abs(dx * s - dz * k) < e.dL + 0.4; });
  const fov = champ(ratio), tv = Math.tan((fov * Math.PI) / 360), th = tv * ratio;
  // Garage : dans l'axe de la route, décalé du côté de la chaussée (gauche). Concession : face à la vitrine.
  const essais = g ? g.faces.flatMap((f) => lieu.angles.map((d) => ({ vus: f.vus, a: f.sens < 0 ? lieu.cap + d : lieu.cap + Math.PI - d }))) : lieu.angles.map((d) => ({ vus: lieu.vus, a: lieu.cap + Math.PI / 2 + d }));
  // En paysage, on montre presque toute la façade ; en portrait, il faudrait trop reculer.
  const conc = g ? null : (l as { concession: Concession }).concession, B = conc && PARCELLE[conc.genre].bati, large: P3[] = B ? [-0.8, 0.8].map((k): P3 => [B.x0 - 0.3, B.h, k * B.demi]) : [];
  let mieux: (Cadrage & { degage: number }) | null = null;
  for (const b of [0.1, 0.2, 0.32]) for (const e of essais) {
    const signes = [...e.vus, ...(!g && ratio > 1 ? large : [])].map(([la, y, lo]): P3 => { const q = versMonde(lieu, la, lo); return [q.x, y0 + y, q.z]; }), pts = [...signes, ...auto];
    const min = (i: number) => Math.min(...pts.map((p) => p[i])), max = (i: number) => Math.max(...pts.map((p) => p[i]));
    const cx = (min(0) + max(0)) / 2, cz = (min(2) + max(2)) / 2, cy = (min(1) + max(1)) / 2, s = Math.sin(e.a), k = Math.cos(e.a), sb = Math.sin(b), kb = Math.cos(b);
    // Recul juste suffisant pour que tout tienne, avec une marge pour les compteurs et les boutons.
    let rayon = 9;
    for (const p of pts) {
      const dx = p[0] - cx, dy = p[1] - cy, dz = p[2] - cz, av = dx * s - dz * k, prof = av * kb - dy * sb, h = Math.abs(dx * k + dz * s), vert = Math.abs(dy * kb + av * sb);
      rayon = Math.max(rayon, h / (th * 0.86) - prof, vert / (tv * 0.66) - prof);
    }
    const x = cx - s * rayon * kb, y = cy + rayon * sb, z = cz + k * rayon * kb;
    let degage = 0; for (const p of pts) if (!murs.some((m) => coupe(m, [x, y, z], p))) degage++;
    // Le relief ne doit pas couper la vue non plus.
    let libre = !dedans(x, y, z) && carte.hauteurSol(x, z) + 0.6 < y; for (let t = 0.1; libre && t < 0.75; t += 0.1) { const tx = x + (cx - x) * t, tz = z + (cz - z) * t; if (carte.hauteurSol(tx, tz) > y + (min(1) - y) * t + 0.5) libre = false; }
    const c = { x: cx, y: cy, z: cz, a: e.a, b, rayon, fov, ratio, dedans, enseigne: [0, 1, 2].map((i) => signes.slice(0, 4).reduce((t, p) => t + p[i] / 4, 0)) as unknown as P3, degage: libre ? degage / pts.length : (degage / pts.length) * 0.5 };
    if (c.degage === 1) return c;
    if (!mieux || c.degage > mieux.degage + 0.01) mieux = c;
  }
  return mieux!;
}

// ----- Mouvement d'arrivée -----
/** Caméra posée en tournant autour d'un point : point visé, orientation, hauteur (rad), recul (m) et champ. */
export interface Pose { x: number; y: number; z: number; a: number; b: number; d: number; fov: number }
/** Durées (s) : première arrivée dans un garage, suivantes, retour à la vue du joueur, fin abrégée. */
export const DUREES = { premiere: 2, suivante: 0.6, retour: 0.5, abrege: 0.18 } as const;
export const adoucir = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * u * (u * (u * 6 - 15) + 10); };
export const oeilDe = (p: Pose): P3 => [p.x - Math.sin(p.a) * p.d * Math.cos(p.b), p.y + p.d * Math.sin(p.b), p.z + Math.cos(p.a) * p.d * Math.cos(p.b)];
export function melanger(p: Pose, q: Pose, t: number): Pose {
  const u = adoucir(t), m = (a: number, b: number) => a + (b - a) * u; if (u >= 1) return q;
  return { x: m(p.x, q.x), y: m(p.y, q.y), z: m(p.z, q.z), a: p.a + Math.atan2(Math.sin(q.a - p.a), Math.cos(q.a - p.a)) * u, b: m(p.b, q.b), d: m(p.d, q.d), fov: m(p.fov, q.fov) };
}
export const poseFinale = (c: Cadrage): Pose => ({ x: c.x, y: c.y, z: c.z, a: c.a, b: c.b, d: c.rayon, fov: c.fov });
/** Pose tenue par une caméra quelconque, vue comme un tour autour d'un point placé devant elle. */
export function poseDe(oeil: P3, avant: P3, d: number, fov: number): Pose {
  const b = Math.asin(Math.min(1, Math.max(-1, -avant[1])));
  return { x: oeil[0] + avant[0] * d, y: oeil[1] + avant[1] * d, z: oeil[2] + avant[2] * d, a: Math.atan2(avant[0], -avant[2]), b, d, fov };
}
/** Vrai si tout le trajet reste hors des murs, de l'auvent et du sol. */
export function trajetLibre(p: Pose, q: Pose, dedans: Cadrage["dedans"], sol: (x: number, z: number) => number): boolean {
  for (let i = 0; i <= 40; i++) { const [x, y, z] = oeilDe(melanger(p, q, i / 40)); if (dedans(x, y, z) || sol(x, z) + 0.4 > y) return false; }
  return true;
}
/**
 * Pose de départ du mouvement : la vue du joueur quand elle est proche et que le chemin est dégagé, sinon un gros plan de l'enseigne, d'où la caméra
 * recule en arc. Aucun chemin sûr : pas de mouvement.
 */
export function departMouvement(c: Cadrage, joueur: Pose | null, sol: (x: number, z: number) => number): Pose | null {
  const fin = poseFinale(c), [x, y, z] = c.enseigne;
  if (joueur) { const o = oeilDe(joueur), f = oeilDe(fin); if (Math.hypot(o[0] - f[0], o[1] - f[1], o[2] - f[2]) < 40 && trajetLibre(joueur, fin, c.dedans, sol)) return joueur; }
  for (const da of [0.4, -0.4, 0.2, -0.2, 0]) for (const k of [0.4, 0.55]) { const p: Pose = { x, y, z, a: c.a + da, b: Math.max(0.02, c.b * 0.5), d: Math.max(6, c.rayon * k), fov: c.fov }; if (trajetLibre(p, fin, c.dedans, sol)) return p; }
  return null;
}

/** Réglages d'une vue, à rendre tels quels. */
export interface EtatVue { vue: number; cap: number; a: number; b: number; zoom: number; inactif: number }
export interface CameraCadrable { vue: number; cadrage: Cadrage | null; lireEtat(): EtatVue; rendreEtat(e: EtatVue): void; cadrer(c: Cadrage, depart?: Pose | null, duree?: number): void; fondre(duree: number): void }
/** Distance (m) parcourue depuis l'arrivée qui rend la vue d'origine. */
export const DEPART = 3;

export class VueArrivee {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private avant: EtatVue | null = null; private x = 0; private z = 0; private relache = false;
  get active() { return this.avant !== null; }
  private vus = new Set<string>();
  /** Durée du mouvement : complet la première fois dans ce lieu pendant la partie, très court ensuite, aucun si le joueur préfère moins d'animations. */
  duree(id: string, reduit: boolean): number { const deja = this.vus.has(id); this.vus.add(id); return reduit ? 0 : deja ? DUREES.suivante : DUREES.premiere; }
  /** `avant` : vue relevée avant une téléportation ; sinon celle du moment. Deux arrivées d'affilée gardent la première. */
  arriver(cam: CameraCadrable, cadre: Cadrage, x: number, z: number, avant: EtatVue = cam.lireEtat(), depart: Pose | null = null, duree = 0) {
    if (!this.avant || cam.vue !== VUE_LIBRE || !cam.cadrage) this.avant = avant;
    this.x = x; this.z = z; this.relache = false; cam.cadrer(cadre, depart, duree);
  }
  /** Changement de carte ou d'épreuve : la vue d'origine revient sans mouvement. */
  oublier(cam: CameraCadrable) { const e = this.avant; this.avant = null; cam.cadrage = null; if (e && cam.vue === VUE_LIBRE) cam.rendreEtat(e); }
  /** À chaque image de conduite. Rend vrai quand la vue d'origine revient. */
  suivre(cam: CameraCadrable, x: number, z: number, gaz: number, reduit = false): boolean {
    if (!this.avant) return false;
    // Le joueur a choisi une autre vue : son choix l'emporte.
    if (cam.vue !== VUE_LIBRE || !cam.cadrage) { this.avant = null; cam.cadrage = null; return false; }
    // Les gaz encore tenus en arrivant ne comptent pas comme un départ.
    if (gaz < 0.05) this.relache = true;
    if (Math.hypot(x - this.x, z - this.z) < DEPART && !(this.relache && gaz > 0.12)) return false;
    const e = this.avant; this.avant = null; cam.cadrage = null; cam.rendreEtat(e); if (!reduit) cam.fondre(DUREES.retour); return true;
  }
}
