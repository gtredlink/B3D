// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Image des secours réels : dépanneuses, épave sur le plateau et triangle. Rien n'est construit avant le premier accident, rien n'est posé hors champ. */
import * as THREE from "three";
import { creerTriangle, ModeleDepanneuse } from "./modeleDepanneuse.ts";
import type { SecoursReels } from "./secoursReels.ts";
import type { Usager } from "./trafic.ts";

type Sol = (x: number, z: number, y?: number) => number;
interface Pose { x: number; y: number; z: number; tangage: number }

export class VueSecours {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private scene: THREE.Scene; private sol: Sol; private modeles: ModeleDepanneuse[] = []; private triangles: THREE.Group[] = []; private poses = new Map<Usager, Pose>();
  constructor(scene: THREE.Scene, sol: Sol) { this.scene = scene; this.sol = sol; }

  montrer(s: SecoursReels | null, x: number, z: number, t: number, nuit: number, voit: (x: number, z: number, r: number) => boolean) {
    this.poses.clear(); let n = 0, k = 0;
    for (const c of s?.posees ?? []) {
      const o = c.corps, d = Math.hypot(o.x - x, o.z - z); if (d > 900) continue; const neuf = !this.modeles[n], m = (this.modeles[n] ??= new ModeleDepanneuse()); n++; if (neuf) this.scene.add(m.racine);
      const sn = Math.sin(o.cap), cs = Math.cos(o.cap), px = o.x + sn * c.recul, pz = o.z - cs * c.recul, h = (a: number, l = 0) => this.sol(px + sn * a + cs * l, pz - cs * a + sn * l, o.y === undefined ? undefined : o.y + 0.5);
      const av = h(-m.av), ar = h(-m.ar), e = m.ar - m.av, g = m.racine, tangage = Math.atan2(av - ar, e), y = ar + ((av - ar) * m.ar) / e;
      g.position.set(px, y, pz); g.rotation.set(tangage, -o.cap, Math.atan2(h(0, o.dl) - h(0, -o.dl), 2 * o.dl)); this.poses.set(o, { x: px, y, z: pz, tangage });
      g.visible = voit(px, pz, nuit > 0.02 ? 40 : 12); if (!g.visible) continue;
      const q = c.epave?.porte; m.poserPlateau(c.plateau, c.plateau > 0.9 && q && c.epave ? Math.max(0, q.recule - c.epave.dL + 1.1) : 0); m.rouler(o.tour, o.braquage ?? 0); m.image(t, nuit, o.freine, c.etat === "route" || c.etat === "repart" ? o.clignotant : 2);
    }
    for (; n < this.modeles.length; n++) this.modeles[n].racine.visible = false;
    for (const q of s?.scenes ?? []) { const p = q.triangle; if (!p || Math.hypot(p.x - x, p.z - z) > 260) continue; let g = this.triangles[k]; if (!g) { g = this.triangles[k] = creerTriangle(); this.scene.add(g); } k++; g.visible = true; g.position.set(p.x, this.sol(p.x, p.z, p.y + 0.5), p.z); g.rotation.y = -p.cap; }
    for (; k < this.triangles.length; k++) this.triangles[k].visible = false;
  }
  /** Épave tirée puis hissée : elle suit le sol, puis le plateau et sa pente. Faux si son camion n'est pas à l'image. */
  porter(o: Usager, g: THREE.Object3D): boolean {
    const q = o.porte!, k = this.poses.get(q.sur); if (!k) return false; const h = this.sol(q.x, q.z, k.y + 0.5), y = k.y - q.recule * Math.sin(k.tangage), p = q.pose;
    g.position.set(q.x, h + (y - h) * p + q.h, q.z); g.rotation.set(q.tangage + k.tangage * p * (q.envers ? -1 : 1), -q.cap, 0); return true;
  }
}
