// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Multijoueur : état d'un véhicule tel qu'il voyage d'un joueur à l'autre, et prolongation de sa trajectoire.
 * Chacun calcule sa propre voiture ; les autres la prolongent depuis le dernier état reçu, à la même horloge, au lieu de l'afficher en retard.
 */
export interface EtatVehicule {
  /** Instant de l'état, à l'horloge commune (ms). */ t: number;
  x: number; y: number; z: number; cap: number; tangage: number; roulis: number;
  /** Vitesses (m/s) et accélérations (m/s²) dans le plan du sol, rotation (rad/s). */
  vx: number; vz: number; w: number; ax: number; az: number;
  braquage: number; regime: number; gaz: number; tour: number;
  drapeaux: number;
}
export const DRAPEAUX = { frein: 1, phares: 2, chute: 4, absent: 8, klaxon: 16, recul: 32, protege: 64, appel: 128 } as const;
export const TAILLE_ETAT = 64;
const GENRE_ETAT = 1;

const borne = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export function ecrireEtat(e: EtatVehicule): ArrayBuffer {
  const b = new ArrayBuffer(TAILLE_ETAT), d = new DataView(b);
  d.setUint8(0, GENRE_ETAT); d.setUint8(1, e.drapeaux & 255); d.setInt16(2, borne(e.braquage, -3, 3) * 1e4, true); d.setFloat64(4, e.t, true);
  [e.x, e.y, e.z, e.cap % (Math.PI * 2), e.vx, e.vz, e.w, e.ax, e.az, e.tour % 1e4].forEach((v, i) => d.setFloat32(12 + i * 4, v, true));
  d.setFloat32(52, e.tangage, true); d.setFloat32(56, e.roulis, true); d.setUint16(60, borne(e.regime, 0, 65535), true); d.setUint8(62, borne(e.gaz, 0, 1) * 255); d.setUint8(63, 0);
  return b;
}
/** Rien de ce qui arrive du réseau n'est cru sur parole : taille, nombres finis et bornes, sinon `null`. */
export function lireEtat(b: ArrayBuffer): EtatVehicule | null {
  if (!(b instanceof ArrayBuffer) || b.byteLength !== TAILLE_ETAT) return null;
  const d = new DataView(b); if (d.getUint8(0) !== GENRE_ETAT) return null;
  const f = (i: number) => d.getFloat32(12 + i * 4, true), e: EtatVehicule = {
    t: d.getFloat64(4, true), drapeaux: d.getUint8(1), braquage: d.getInt16(2, true) / 1e4, x: f(0), y: f(1), z: f(2), cap: f(3), vx: f(4), vz: f(5), w: f(6), ax: f(7), az: f(8), tour: f(9),
    tangage: d.getFloat32(52, true), roulis: d.getFloat32(56, true), regime: d.getUint16(60, true), gaz: d.getUint8(62) / 255,
  };
  for (const v of Object.values(e)) if (!Number.isFinite(v)) return null;
  if (Math.abs(e.x) > 3e4 || Math.abs(e.z) > 3e4 || Math.abs(e.y) > 5e3 || Math.hypot(e.vx, e.vz) > 200 || Math.abs(e.w) > 40) return null;
  const a = Math.hypot(e.ax, e.az); if (a > 30) { e.ax *= 30 / a; e.az *= 30 / a; }
  return e;
}

export interface Pose { x: number; y: number; z: number; cap: number; vx: number; vz: number; w: number }
/** Au-delà (s), on ne sait plus : la voiture finit sa course doucement. */
export const CONFIANCE = 0.3;
const PAS = 0.01;
/** Prolonge un état de `dt` secondes : l'accélération tourne avec la voiture, et un freinage s'arrête à l'arrêt au lieu de repartir en arrière. */
export function prolonger(e: EtatVehicule, dt: number): Pose {
  const p: Pose = { x: e.x, y: e.y, z: e.z, cap: e.cap, vx: e.vx, vz: e.vz, w: e.w };
  // Nouvelle plus récente que l'image en cours (joueurs voisins, trajet très court) : on recule d'autant, sinon la voiture avancerait par à-coups.
  if (dt < 0) { const h = Math.max(-0.1, dt); p.x += e.vx * h; p.z += e.vz * h; p.cap += e.w * h; return p; }
  let { ax, az } = e, reste = Math.max(0, Math.min(dt, 1.5)), t = 0;
  while (reste > 1e-6) {
    const h = Math.min(PAS, reste); reste -= h; t += h;
    const sur = t > CONFIANCE; if (sur) { const k = Math.exp(-3 * h); p.vx *= k; p.vz *= k; p.w *= k; ax = az = 0; }
    const v0 = Math.hypot(p.vx, p.vz), nx = p.vx + ax * h, nz = p.vz + az * h;
    if (v0 < 2 && ax * p.vx + az * p.vz < 0 && nx * p.vx + nz * p.vz <= 0) { p.vx = p.vz = ax = az = 0; p.w = 0; continue; }
    p.x += ((p.vx + nx) / 2) * h; p.z += ((p.vz + nz) / 2) * h; p.vx = nx; p.vz = nz; p.cap += p.w * h;
    const c = Math.cos(p.w * h), s = Math.sin(p.w * h), a = ax; ax = a * c - az * s; az = a * s + az * c;
  }
  return p;
}
