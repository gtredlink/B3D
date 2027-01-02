// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Image des secours réels : véhicules, épave sur le plateau, triangle et cônes. Rien n'est construit avant le premier accident, rien n'est posé hors champ. */
import * as THREE from "three";
import { creerTriangle, ModeleDepanneuse } from "./modeleDepanneuse.ts";
import { commandeEngin, creerCones, creerEngin, type ModeleEngin } from "./modeleEngins.ts";
import type { SecoursReels, Service } from "./secoursReels.ts";
import type { Usager } from "./trafic.ts";
import { prete } from "./usine.ts";

type Sol = (x: number, z: number, y?: number) => number;
interface Pose { x: number; y: number; z: number; tangage: number }
const CONES = 48;

export class VueSecours {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private scene: THREE.Scene; private sol: Sol; private modeles: Partial<Record<Service, ModeleEngin[]>> = {}; private triangles: THREE.Group[] = []; private poses = new Map<Usager, Pose>();
  private cones: THREE.InstancedMesh | null = null; private posesCones = ""; private m = new THREE.Matrix4();
  constructor(scene: THREE.Scene, sol: Sol) { this.scene = scene; this.sol = sol; }

  /** Modèle libre de ce service, ou null tant que le second fil n'a pas fini ses pièces. */
  private modele(q: Service, k: number): ModeleEngin | null {
    const l = (this.modeles[q] ??= []); if (l[k]) return l[k]; const c = commandeEngin(q); if (c && !prete(c, 40)) return null;
    l[k] = q === "depanneuse" ? new ModeleDepanneuse() : creerEngin(q); this.scene.add(l[k].racine); return l[k];
  }
  montrer(s: SecoursReels | null, x: number, z: number, t: number, nuit: number, voit: (x: number, z: number, r: number) => boolean) {
    this.poses.clear(); const pris: Partial<Record<Service, number>> = {}; let k = 0;
    // Appelés mais encore loin : leurs pièces se préparent déjà.
    for (const c of s?.camions ?? []) if (!c.posee) { const q = commandeEngin(c.service); if (q && !this.modeles[c.service]?.length) prete(q, 400); }
    for (const c of s?.posees ?? []) {
      const o = c.corps, d = Math.hypot(o.x - x, o.z - z); if (d > 900) continue; const n = pris[c.service] ?? 0, m = this.modele(c.service, n); if (!m) continue; pris[c.service] = n + 1;
      const sn = Math.sin(o.cap), cs = Math.cos(o.cap), px = o.x + sn * c.recul, pz = o.z - cs * c.recul, depanneuse = m instanceof ModeleDepanneuse, g = m.racine, vu = voit(px, pz, nuit > 0.02 ? 40 : 12);
      g.visible = vu; if (!vu && !depanneuse) continue; // l'épave qu'elle porte a besoin de sa pose, même si la cabine est hors champ
      const h = (a: number, l = 0) => this.sol(px + sn * a + cs * l, pz - cs * a + sn * l, o.y === undefined ? undefined : o.y + 0.5), av = h(-m.av), ar = h(-m.ar), e = m.ar - m.av, tangage = Math.atan2(av - ar, e), y = ar + ((av - ar) * m.ar) / e;
      g.position.set(px, y, pz); g.rotation.set(tangage, -o.cap, Math.atan2(h(0, o.dl) - h(0, -o.dl), 2 * o.dl)); if (depanneuse) this.poses.set(o, { x: px, y, z: pz, tangage }); if (!vu) continue;
      if (depanneuse) { const q = c.epave?.porte; m.poserPlateau(c.plateau, c.plateau > 0.9 && q && c.epave ? Math.max(0, q.recule - c.epave.dL + 1.1) : 0); }
      const roule = c.etat === "route" || c.etat === "repart"; if (!depanneuse) m.travailler?.(!roule, t); m.rouler((o.tour * 0.48) / m.rayon, o.braquage ?? 0); m.image(t, nuit, o.freine, roule ? o.clignotant : 2);
    }
    for (const q of Object.keys(this.modeles) as Service[]) this.modeles[q]!.forEach((m, i) => { if (i >= (pris[q] ?? 0)) m.racine.visible = false; });
    for (const q of s?.scenes ?? []) { const p = q.triangle; if (!p || Math.hypot(p.x - x, p.z - z) > 260) continue; let g = this.triangles[k]; if (!g) { g = this.triangles[k] = creerTriangle(); this.scene.add(g); } k++; g.visible = true; g.position.set(p.x, this.sol(p.x, p.z, p.y + 0.5), p.z); g.rotation.y = -p.cap; }
    for (; k < this.triangles.length; k++) this.triangles[k].visible = false;
    this.montrerCones(s, x, z);
  }
  /** Les cônes ne bougent pas : posés une fois par changement de scène. */
  private montrerCones(s: SecoursReels | null, x: number, z: number) {
    const l = (s?.scenes ?? []).filter((q) => q.cones.length && Math.hypot(q.x - x, q.z - z) < 450), cle = l.map((q) => `${q.x},${q.z},${q.cones.length}`).join(";"); if (cle === this.posesCones) return; this.posesCones = cle;
    if (!this.cones) { if (!l.length) return; this.cones = creerCones(CONES); this.scene.add(this.cones); } let n = 0;
    for (const q of l) for (const p of q.cones) if (n < CONES) this.cones.setMatrixAt(n++, this.m.makeRotationY(-p.cap).setPosition(p.x, this.sol(p.x, p.z, p.y + 0.5), p.z));
    this.cones.count = n; this.cones.visible = n > 0; this.cones.instanceMatrix.needsUpdate = true;
  }
  /** Épave tirée puis hissée : elle suit le sol, puis le plateau et sa pente. Faux si son camion n'est pas à l'image. */
  porter(o: Usager, g: THREE.Object3D): boolean {
    const q = o.porte!, k = this.poses.get(q.sur); if (!k) return false; const h = this.sol(q.x, q.z, k.y + 0.5), y = k.y - q.recule * Math.sin(k.tangage), p = q.pose;
    g.position.set(q.x, h + (y - h) * p + q.h, q.z); g.rotation.set(q.tangage + k.tangage * p * (q.envers ? -1 : 1), -q.cap, 0); return true;
  }
}
