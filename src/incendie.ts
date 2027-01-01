// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Feu et lance à incendie, en données pures : des foyers qui reculent sous l'eau, reprennent s'ils sont délaissés et gagnent leurs voisins secs.
 * Un feu ne sort jamais de ses foyers de départ : on peut manquer d'eau ou viser à côté, jamais perdre.
 */
import { borne } from "./physique/maths.ts";

export interface PointFeu { x: number; y: number; z: number; /** Taille des flammes, m. */ taille: number }
export interface Foyer extends PointFeu {
  /** 0 éteint, 1 en plein feu. */
  force: number;
  /** Secondes depuis le dernier arrosage. */
  sec: number;
}
/** Eau (L) pour éteindre un foyer en plein feu, rayon mouillé (m), reprise par seconde, et répit (s) avant qu'il ne reprenne. */
export const LITRES_FOYER = 130, RAYON_JET = 3.4, REPRISE = 0.02, REPIT = 6;
/** Un foyer éteint reste noyé ce temps (s) ; ensuite, un voisin en plein feu à moins de `PORTEE_VOISIN` m peut le rallumer. */
export const NOYE = 45, PORTEE_VOISIN = 8;
/** Débit du remplissage sur une borne ou en station, L/s : une citerne vide se refait en un quart de minute. */
export const REMPLISSAGE = 260;

export class Incendie {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly foyers: Foyer[];
  constructor(points: readonly PointFeu[]) { this.foyers = points.map((p) => ({ ...p, force: 1, sec: 0 })); }
  get actifs() { return this.foyers.filter((f) => f.force > 0).length; }
  get eteint() { return this.foyers.every((f) => f.force <= 0); }
  /** Part du feu encore vive, 0 à 1. */
  get part() { return this.foyers.length ? this.foyers.reduce((s, f) => s + f.force, 0) / this.foyers.length : 0; }

  avancer(dt: number) {
    if (this.eteint) return;
    for (const f of this.foyers) {
      f.sec += dt;
      if (f.force > 0) { if (f.sec > REPIT) f.force = Math.min(1, f.force + REPRISE * dt); }
      else if (f.sec > NOYE && this.foyers.some((g) => g !== f && g.force > 0.7 && Math.hypot(g.x - f.x, g.z - f.z) < PORTEE_VOISIN)) { f.force = 0.15; f.sec = 0; }
    }
  }
  /** Verse `litres` autour de (x, z) ; l'eau va d'abord au foyer le plus proche du jet. Rend ce qui a touché du feu. */
  arroser(x: number, y: number, z: number, litres: number): number {
    const l = this.foyers.map((f) => ({ f, d: Math.hypot(f.x - x, f.z - z, (f.y - y) * 0.8) })).filter((q) => q.d < RAYON_JET).sort((a, b) => a.d - b.d);
    let reste = litres;
    for (const { f } of l) {
      f.sec = 0; if (f.force <= 0 || reste <= 0) continue;
      const besoin = f.force * LITRES_FOYER, verse = Math.min(besoin, reste);
      f.force = verse >= besoin - 1e-9 ? 0 : f.force - verse / LITRES_FOYER; reste -= verse;
    }
    return litres - reste;
  }
}

/** Rotation de la tourelle (rad/s), écart (rad) dans lequel le jet s'accroche au foyer visé, et allonge par défaut (m). */
export const VITESSE_LANCE = 0.95, ACCROCHE = 0.17, ALLONGE = 20, ALLONGE_MIN = 5;

/** Tourelle du camion : la direction vise, l'accélérateur ouvre l'eau, la distance se règle seule sur le foyer visé. */
export class Lance {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  ouverte = false;
  /** Cap du jet dans le monde (rad), distance d'impact (m), et 0..1 : ouverture de l'eau. */
  cap = 0; distance = ALLONGE; jet = 0;
  impact = { x: 0, y: 0, z: 0 };
  private vise: Foyer | null = null;

  /** Prend la lance en main : elle se tourne d'elle-même vers le foyer le plus proche. */
  ouvrir(x: number, z: number, cap: number, feu: Incendie) {
    const f = [...feu.foyers].filter((q) => q.force > 0).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    this.ouverte = true; this.jet = 0; this.cap = f ? Math.atan2(f.x - x, -(f.z - z)) : cap; this.distance = f ? Math.hypot(f.x - x, f.z - z) : ALLONGE; this.vise = f ?? null;
  }
  fermer() { this.ouverte = false; this.jet = 0; this.vise = null; }

  /** @returns litres sortis de la citerne pendant `dt`. */
  suivre(dt: number, gaz: number, direction: number, v: { x: number; z: number }, eau: number, debit: number, portee: number, feu: Incendie, sol: (x: number, z: number) => number): number {
    if (!this.ouverte) return 0;
    this.cap += borne(direction, -1, 1) * VITESSE_LANCE * dt;
    // Accroche : parmi les foyers vifs à portée, celui qui est le plus près de l'axe du jet ; on garde le même tant qu'il brûle.
    let mieux: Foyer | null = null, d0 = Infinity;
    for (const f of feu.foyers) {
      const dx = f.x - v.x, dz = f.z - v.z, d = Math.hypot(dx, dz); if (f.force <= 0 || d > portee) continue;
      const e = Math.abs(ecartCap(Math.atan2(dx, -dz), this.cap)); if (e > ACCROCHE) continue;
      const note = e * d + Math.abs(d - this.distance) * 0.25 - (f === this.vise ? 1.2 : 0); if (note < d0) { d0 = note; mieux = f; }
    }
    this.vise = mieux;
    const voulu = mieux ? Math.hypot(mieux.x - v.x, mieux.z - v.z) : this.distance;
    this.distance = borne(this.distance + borne(voulu - this.distance, -22 * dt, 22 * dt), ALLONGE_MIN, portee);
    // Sans action sur la direction, le jet se centre doucement sur le foyer accroché.
    if (mieux && Math.abs(direction) < 0.08) this.cap += borne(ecartCap(Math.atan2(mieux.x - v.x, -(mieux.z - v.z)), this.cap), -0.5 * dt, 0.5 * dt);
    const ix = v.x + Math.sin(this.cap) * this.distance, iz = v.z - Math.cos(this.cap) * this.distance;
    this.impact = { x: ix, z: iz, y: mieux ? mieux.y : sol(ix, iz) };
    const demande = eau > 0 ? borne(gaz, 0, 1) : 0; this.jet += (demande - this.jet) * Math.min(1, 6 * dt); if (this.jet < 0.02 && !demande) this.jet = 0;
    const litres = Math.min(eau, (debit / 60) * this.jet * dt); if (litres > 0) feu.arroser(ix, this.impact.y, iz, litres);
    return litres;
  }
}
/** Écart signé entre deux caps, dans ]−π, π]. */
export const ecartCap = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
