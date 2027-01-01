// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Multijoueur : voiture d'un autre joueur, prolongée jusqu'à maintenant, et ses chocs avec la nôtre. */
import type { Corps } from "../physique/collisions.ts";
import { CONFIANCE, DRAPEAUX, prolonger, type EtatVehicule } from "./etat.ts";

/** Rattrapage des écarts d'affichage (s) : assez court pour rester vrai, assez long pour ne rien voir sauter. */
const RATTRAPAGE = 0.08, SAUT = 6;
/** Filtre à deux étages, sans marche ni dépassement : assiette, hauteur sur le sol et braquage reçus par nouvelles séparées. `tau` en secondes. */
export class Lisse {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private a = NaN; private b = 0;
  suivre(x: number, dt: number, tau: number, saut = Infinity): number {
    if (!Number.isFinite(this.a) || Math.abs(x - this.b) > saut) return (this.a = this.b = x);
    const k = 1 - Math.exp(-Math.max(0, dt) / tau); this.a += (x - this.a) * k; return (this.b += (this.a - this.b) * k);
  }
}
/** Un même choc est vu par les deux jeux : le second à le dire n'est pas recompté (ms). */
export const MEME_CHOC = 260;
const SOURD = 90;
const tourner = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class VehiculeDistant {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly corps: Corps & { y: number };
  etat: EtatVehicule | null = null;
  /** Trajet d'un état (ms), moyenne glissante. */ retard = 0;
  private ex = 0; private ez = 0; private ey = 0; private ec = 0;
  /** Poussées calculées ici, chacune en attendant que le propriétaire l'ait vécue de son côté. */
  private elans: { t0: number; dvx: number; dvz: number; dw: number }[] = [];
  private avant = { x: 0, z: 0, vx: 0, vz: 0, w: 0 }; private dernierChoc = -1e9; private sourdJusqua = -1e9; private instant = NaN;
  /** `corps` : objet déjà connu du jeu, à tenir à jour sur place (un usager de la circulation). */
  constructor(gabarit: Pick<Corps, "m" | "I" | "dl" | "dL" | "coin">, corps?: Corps & { y: number }) { this.corps = corps ?? { x: 0, y: 0, z: 0, cap: 0, vx: 0, vz: 0, w: 0, ...gabarit }; if (corps) this.avant = { x: corps.x, z: corps.z, vx: corps.vx, vz: corps.vz, w: corps.w }; }

  /** Dernière nouvelle, en secondes ; infini si on n'en a jamais eu. */
  silence(t: number) { return this.etat ? (t - this.etat.t) / 1000 : Infinity; }
  absent(t: number) { return !this.etat || this.silence(t) > CONFIANCE || (this.etat.drapeaux & DRAPEAUX.absent) !== 0; }

  private pose(t: number) {
    const p = prolonger(this.etat!, (t - this.etat!.t) / 1000);
    for (const e of this.elans) { const d = Math.max(0, (t - e.t0) / 1000); p.x += e.dvx * d; p.z += e.dvz * d; p.cap += e.dw * d; p.vx += e.dvx; p.vz += e.dvz; p.w += e.dw; }
    return p;
  }
  /** Le propriétaire a vécu nos chocs, ou l'un d'eux attend encore sa réponse. */
  vecu() { this.elans = []; }
  get pousse() { return this.elans.length > 0; }
  /** `attente` (ms) : combien de temps une poussée calculée ici se garde quand le propriétaire ne l'apprend que par nous. */
  recevoir(e: EtatVehicule, t: number, attente = 4) {
    if (this.etat && e.t <= this.etat.t) return; // arrivé dans le désordre
    this.retard += (Math.max(0, t - e.t) - this.retard) * (this.etat ? 0.05 : 1);
    const connu = this.etat !== null, p0 = connu ? this.pose(t) : null;
    this.etat = e;
    // Le propriétaire a eu le temps de vivre le choc : son état contient sa propre version.
    if (this.elans.length) this.elans = this.elans.filter((q) => e.t <= q.t0 + attente);
    if (!p0) return;
    const p = this.pose(t); this.ex += p0.x - p.x; this.ez += p0.z - p.z; this.ey += p0.y - p.y; this.ec += tourner(p0.cap - p.cap);
    if (Math.hypot(this.ex, this.ez) > SAUT) this.ex = this.ez = this.ey = this.ec = 0;
  }
  /** Place le corps à l'instant `t` de l'horloge commune (ms). */
  avancer(t: number) {
    if (!this.etat) return;
    const dt = Number.isFinite(this.instant) ? Math.max(0, (t - this.instant) / 1000) : 0; this.instant = t;
    const k = Math.exp(-dt / RATTRAPAGE); this.ex *= k; this.ez *= k; this.ec *= k; this.ey *= k;
    const p = this.pose(t), c = this.corps; c.x = p.x + this.ex; c.y = p.y + this.ey; c.z = p.z + this.ez; c.cap = p.cap + this.ec; c.vx = p.vx; c.vz = p.vz; c.w = p.w;
    const a = this.avant; a.x = c.x; a.z = c.z; a.vx = c.vx; a.vz = c.vz; a.w = c.w;
  }
  /** Peut-on le heurter ? Pas s'il est absent, muet, ou si ce choc vient déjà d'être réglé. */
  heurtable(t: number) { return !this.absent(t) && !(this.etat!.drapeaux & DRAPEAUX.protege) && t >= this.sourdJusqua; }
  /** Après le calcul des chocs : garde la poussée donnée à sa voiture. Rend l'état d'avant la poussée, à joindre à l'annonce. */
  releverPoussee(t: number): { x: number; z: number; cap: number; vx: number; vz: number; w: number } | null {
    const juste = { ...this.avant, cap: this.corps.cap };
    const c = this.corps, a = this.avant, dvx = c.vx - a.vx, dvz = c.vz - a.vz, dw = c.w - a.w; this.ex += c.x - a.x; this.ez += c.z - a.z; a.x = c.x; a.z = c.z;
    if (Math.hypot(dvx, dvz) < 1e-6 && Math.abs(dw) < 1e-6) return null;
    if (this.elans.length > 60) this.elans.shift();
    this.elans.push({ t0: t, dvx, dvz, dw }); a.vx = c.vx; a.vz = c.vz; a.w = c.w;
    return juste;
  }
  /** Choc franc vu ici : l'annonce que l'autre enverra du même choc sera ignorée. */
  noterChoc(t: number) { const nouveau = t - this.dernierChoc > MEME_CHOC; this.dernierChoc = t; return nouveau; }
  /** L'autre annonce un choc : faut-il l'encaisser, ou l'a-t-on déjà vécu ? */
  annoncer(t: number): boolean { if (t - this.dernierChoc <= MEME_CHOC) return false; this.dernierChoc = t; this.sourdJusqua = t + SOURD; return true; }
}
