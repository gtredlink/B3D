// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Voitures-radars : des voitures ordinaires, conduites par un civil, qui mesurent en roulant ce qui les croise et ce qui les double. Aucun flash visible : seul le courrier le dit. */
import { TYPES, type Usager } from "./trafic.ts";

/** Hauteur du plan de mesure devant le pare-chocs, m ; largeur couverte de part et d'autre, m. */
const PLAN = 12, LARGE = 12;
/** Une même voiture ne remesure pas aussitôt le même véhicule, s. */
const REPOS = 20;
export const estRadar = (o: Usager) => TYPES[o.type]?.radar === true && !o.nom;

/** Zone d'un kilomètre qui suit une voiture-radar : elle y est, mais jamais au centre, et le boîtier ne dit pas laquelle c'est. */
export interface ZoneDanger { x: number; z: number; r: number; /** Accident, et non contrôle : un triangle. */ accident?: boolean }
export const RAYON_ZONE = 500;
const ECART = 260, phases = new WeakMap<object, number>();
export function zoneRadar(o: { x: number; z: number }, temps: number): ZoneDanger {
  let p = phases.get(o); if (p === undefined) phases.set(o, (p = Math.random() * 100));
  const a = p + temps / 45, d = ECART * (0.6 + 0.4 * Math.sin(p * 7 + temps / 31));
  return { x: o.x + Math.cos(a) * d, z: o.z + Math.sin(a) * d, r: RAYON_ZONE };
}

export interface Mesure { voiture: Usager; /** Photographié de face (croisé) ou de dos (il double). */ face: boolean }
export class MesureEnRoulant {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private avant = new Map<Usager, { a: number; repos: number }>();
  oublier() { this.avant.clear(); }
  /** Le joueur vient-il de passer devant l'appareil d'une voiture en marche ? */
  pas(dt: number, usagers: readonly Usager[], j: { x: number; z: number; y: number; cap: number }): Mesure | null {
    let vu: Mesure | null = null;
    for (const o of usagers) {
      if (!estRadar(o)) continue;
      const dx = j.x - o.x, dz = j.z - o.z, s = Math.sin(o.cap), c = Math.cos(o.cap), a = dx * s - dz * c - o.dL, q = this.avant.get(o);
      if (o.libre || Math.abs(a) > 80) { this.avant.delete(o); continue; }
      const de = q?.a ?? a, repos = Math.max(0, (q?.repos ?? 0) - dt), memeSens = Math.cos(j.cap - o.cap);
      const croise = de > PLAN && a <= PLAN && memeSens < -0.8, double = de < PLAN && a >= PLAN && memeSens > 0.8;
      const pris = (croise || double) && !repos && Math.abs(a - de) < 12 && o.vit > 4 && Math.abs(dx * c + dz * s) < LARGE && Math.abs(j.y - (o.y ?? j.y)) < 2.5;
      if (pris) vu = { voiture: o, face: croise };
      this.avant.set(o, { a, repos: pris ? REPOS : repos });
    }
    return vu;
  }
}
