// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Commissaires de piste : chacun reste à son poste tout le temps, et n'y agite un drapeau que lorsqu'il le faut. Quatre dessins pour tous. */
import * as THREE from "three";
import type { PointsCircuit } from "./carte/circuit.ts";
import { Atelier, toon } from "./formes.ts";
import { type Couleur, drapeauxDesPostes, type Lieu, type Poste, postesDuCircuit } from "./postesPiste.ts";

const VUE = 650, MAX = 16, TENUE = 1.5, TEINTES: Record<Couleur, number> = { jaune: 0xffd21c, bleu: 0x2272ff }, ORANGE = 0xf07a1e, SOMBRE = 0x2a2f38, PEAU = 0xd9a37c;
export class Commissaires {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group(); postes: Poste[] = [];
  private corps: THREE.InstancedMesh; private repos: THREE.InstancedMesh; private bras: THREE.InstancedMesh; private toile: THREE.InstancedMesh;
  private c: PointsCircuit | undefined; private tenus = new Map<number, { q: Couleur; t: number }>(); private vu = -1; private faits = new WeakMap<PointsCircuit, Poste[]>();
  constructor() {
    const mat = toon({ vertexColors: true }), lot = (g: THREE.BufferGeometry, m: THREE.Material) => { const q = new THREE.InstancedMesh(g, m, MAX); q.count = 0; q.frustumCulled = false; this.groupe.add(q); return q; };
    const a = new Atelier(); for (const x of [-0.1, 0.1]) { a.boite([0.16, 0.82, 0.19], [x, 0.43, 0], SOMBRE); a.boite([0.15, 0.09, 0.28], [x, 0.045, 0.02], 0x17191d); }
    a.boite([0.42, 0.6, 0.25], [0, 1.13, 0], ORANGE); a.boite([0.43, 0.06, 0.26], [0, 1.02, 0], 0xe6e8ea); a.boite([0.11, 0.56, 0.14], [-0.27, 1.12, 0], ORANGE); a.boite([0.09, 0.1, 0.1], [-0.27, 0.8, 0], PEAU); a.boite([0.12, 0.08, 0.12], [0, 1.46, 0], PEAU); a.boite([0.2, 0.22, 0.21], [0, 1.59, 0], PEAU); a.boite([0.23, 0.1, 0.25], [0, 1.72, 0], 0xf4f3ee);
    const b = new Atelier(); b.boite([0.11, 0.56, 0.14], [0.27, 1.12, 0], ORANGE); b.boite([0.09, 0.1, 0.1], [0.27, 0.8, 0], PEAU);
    // Repère du bras levé : l'épaule.
    const d = new Atelier(); d.boite([0.12, 0.56, 0.14], [0, 0.26, 0], ORANGE); d.boite([0.1, 0.1, 0.1], [0, 0.58, 0], PEAU); d.boite([0.035, 1.35, 0.035], [0, 1.05, 0], 0xd8dce2);
    this.corps = lot(a.geometrie(), mat); this.repos = lot(b.geometrie(), mat); this.bras = lot(d.geometrie(), mat); this.corps.castShadow = true;
    this.toile = lot(new THREE.PlaneGeometry(1, 0.78).translate(0.5, 1.32, 0), new THREE.MeshStandardMaterial({ roughness: 0.8, emissive: 0xffffff, emissiveIntensity: 0.06, side: THREE.DoubleSide })); this.toile.setColorAt(0, new THREE.Color(1, 1, 1));
  }
  private m = new THREE.Matrix4(); private q = new THREE.Matrix4(); private t = new THREE.Color();
  /** `bleu` : abscisse du joueur qu'un pilote va doubler, ou null. */
  suivre(c: PointsCircuit | undefined, lieu: Lieu, kart: boolean, dangers: readonly { s: number }[], bleu: number | null, x: number, z: number, temps: number) {
    if (c !== this.c) { this.c = c; this.postes = c ? this.faits.get(c) ?? postesDuCircuit(c, lieu, kart) : []; if (c) this.faits.set(c, this.postes); this.tenus.clear(); this.vu = -1; }
    this.groupe.visible = this.postes.length > 0; if (!c || !this.groupe.visible) return;
    // Un drapeau levé le reste un instant : un pilote qui hésite ne le fait pas clignoter.
    for (const [i, q] of drapeauxDesPostes(this.postes, c.points.length * c.pas, dangers, bleu, kart ? 12 : 40)) this.tenus.set(i, { q, t: temps });
    for (const [i, e] of this.tenus) if (temps - e.t > TENUE || temps < e.t) this.tenus.delete(i);
    const pres: [number, number][] = []; this.postes.forEach((p, i) => { const d = Math.hypot(p.x - x, p.z - z); if (d < VUE) pres.push([d, i]); }); if (pres.length > MAX) { pres.sort((a, b) => a[0] - b[0]); pres.length = MAX; }
    let signe = pres.length; for (const [, i] of pres) signe = (signe * 131 + i * 2 + Number(this.tenus.has(i))) % 2147483647; const neuf = signe !== this.vu; this.vu = signe; if (!neuf && !this.tenus.size) return;
    let n = 0, r = 0, l = 0;
    for (const [, i] of pres) {
      const p = this.postes[i], e = this.tenus.get(i); this.m.makeRotationY(Math.atan2(-p.uz, p.ux)).setPosition(p.x, p.y, p.z); this.corps.setMatrixAt(n++, this.m);
      if (!e) { this.repos.setMatrixAt(r++, this.m); continue; }
      const w = temps * 5.2 + i; this.m.multiply(this.q.makeTranslation(0.26, 1.36, 0)).multiply(this.q.makeRotationZ(-0.35 + 0.5 * Math.sin(w))); this.bras.setMatrixAt(l, this.m);
      this.m.multiply(this.q.makeRotationY(0.5 * Math.sin(w + 0.9))); this.toile.setMatrixAt(l, this.m); this.toile.setColorAt(l++, this.t.setHex(TEINTES[e.q]));
    }
    for (const [q, k] of [[this.corps, n], [this.repos, r], [this.bras, l], [this.toile, l]] as const) { q.count = k; q.visible = k > 0; q.instanceMatrix.needsUpdate = true; } if (this.toile.instanceColor) this.toile.instanceColor.needsUpdate = true;
  }
}
