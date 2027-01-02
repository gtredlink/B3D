// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Bonus à trouver du mode carrière : semés sur l'accotement des petites routes, absents de la carte. Un seul objet affiché, le plus proche. */
import * as THREE from "three";
import type { Carte } from "./carte/types.ts";
import { estIle } from "./carte/ileDepartementale.ts";
import { alea } from "./hasard.ts";

export interface Bonus { id: string; x: number; z: number; y: number }
export const NOMBRE_BONUS = 30, PRIME_BONUS = 400;
const RAYON = 4.5, VUE = 420, ECART = 1500;
const connus = new WeakMap<Carte, readonly Bonus[]>();
/** Mêmes places d'une partie à l'autre : elles ne dépendent que de la carte, sans Courbelande, arrivée après des bonus déjà trouvés. */
export function bonusDe(carte: Carte): readonly Bonus[] {
  const deja = connus.get(carte); if (deja) return deja;
  const out: Bonus[] = [], routes = carte.estPiste || carte.circuit ? [] : carte.routes.filter((r) => r.voies < 4 && !r.bretelle && !r.agglo && !r.sensUnique && r.niveau === 0 && !r.id.startsWith("circuit-") && r.points.length > 60 && !estIle(r.id)), h = alea(20261230);
  for (let essai = 0, ecart = ECART; routes.length && out.length < NOMBRE_BONUS && essai < 6000; essai++) {
    if (essai % 800 === 799) ecart *= 0.8;
    const r = routes[Math.floor(h() * routes.length)], i = 25 + Math.floor(h() * (r.points.length - 50)), p = r.points[i], c = h() < 0.5 ? -1 : 1, e = r.largeur / 2 - 0.5, x = p.x - p.tz * c * e, z = p.z + p.tx * c * e;
    if (out.some((b) => Math.hypot(b.x - x, b.z - z) < ecart)) continue;
    out.push({ id: `${Math.round(x)}:${Math.round(z)}`, x, z, y: p.y });
  }
  connus.set(carte, out); return out;
}

export class ChasseBonus {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private objet: THREE.Mesh | null = null; private t = 0; private scene: THREE.Scene;
  constructor(scene: THREE.Scene) { this.scene = scene; }
  /** Rend le bonus ramassé à cet instant. */
  suivre(carte: Carte | null, pris: readonly string[], x: number, z: number, dt: number): Bonus | null {
    let b: Bonus | null = null, d = VUE; if (carte) for (const q of bonusDe(carte)) { const e = Math.hypot(q.x - x, q.z - z); if (e < d && !pris.includes(q.id)) { d = e; b = q; } }
    if (!b) { if (this.objet) this.objet.visible = false; return null; }
    if (!this.objet) { this.objet = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), new THREE.MeshStandardMaterial({ color: 0xffc21a, emissive: 0xc77f00, emissiveIntensity: 0.8, metalness: 0.4, roughness: 0.3, flatShading: true })); this.scene.add(this.objet); }
    this.t += dt; this.objet.visible = d >= RAYON; this.objet.position.set(b.x, b.y + 1.5 + 0.15 * Math.sin(this.t * 2.2), b.z); this.objet.rotation.y = this.t * 1.6;
    return d < RAYON ? b : null;
  }
}
