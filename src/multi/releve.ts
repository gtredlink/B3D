// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Multijoueur : relève l'état de notre propre véhicule. */
import type { Commandes, Vehicule } from "../physique/vehicule.ts";
import { DRAPEAUX, type EtatVehicule } from "./etat.ts";

const memoire = new WeakMap<Vehicule, { t: number; u: number; v: number; ax: number; az: number }>();
/** `t` : instant de la physique à l'horloge commune (ms). L'accélération est moyennée sur quelques centièmes : une bosse ne doit pas envoyer la voiture ailleurs. */
export function etatDe(v: Vehicule, c: Commandes, t: number, drapeaux: number): EtatVehicule {
  const s = Math.sin(v.cap), k = Math.cos(v.cap), vx = v.u * s + v.v * k, vz = -v.u * k + v.v * s, m = memoire.get(v), dt = m ? (t - m.t) / 1000 : 0; let ax = 0, az = 0;
  if (m && dt > 0 && dt < 0.25) { const f = 1 - Math.exp(-dt / 0.03); ax = m.ax + ((vx - m.u) / dt - m.ax) * f; az = m.az + ((vz - m.v) / dt - m.az) * f; if (Math.hypot(ax, az) > 25) ax = az = 0; }
  memoire.set(v, { t, u: vx, v: vz, ax, az });
  return { t, x: v.x, y: v.y, z: v.z, cap: v.cap, tangage: v.tangage, roulis: v.roulis, vx, vz, w: v.lacet, ax, az, braquage: "braquage" in v ? Number(v.braquage) : 0, regime: "tours" in v ? Number(v.tours) : 0, gaz: c.gaz, tour: 0, drapeaux: drapeaux | (Math.max(c.freinAvant, c.freinArriere) > 0.05 ? DRAPEAUX.frein : 0) | (v.chute ? DRAPEAUX.chute : 0) };
}
