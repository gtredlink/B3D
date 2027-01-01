// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Terrain d'une tuile de lieu réel : 4 × 4 carrés de 250 m, mailles de 5 m près du joueur et de 21 m au loin. */
import * as THREE from "three";
import { borne } from "../../physique/maths.ts";
import type { Carte, DonneesMonde } from "../types.ts";

export class SolTuile {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private carres: { fin: THREE.Mesh | null; loin: THREE.Mesh | null }[] = Array.from({ length: 16 }, () => ({ fin: null, loin: null }));
  private donnees: DonneesMonde; private carte: Carte; private matiere: THREE.Material; private groupe: THREE.Group;
  constructor(donnees: DonneesMonde, carte: Carte, matiere: THREE.Material, groupe: THREE.Group) { this.donnees = donnees; this.carte = carte; this.matiere = matiere; this.groupe = groupe; }

  /** Construit un carré par petites étapes. Le bord porte une jupe : jamais de jour entre deux finesses ni au bord de la zone. */
  *carre(k: number, fin: boolean): Generator<void> {
    const t = this.donnees.tuile!, C = t.cote / 4, n = fin ? 50 : 12, pas = C / n, x0 = t.x + (k % 4) * C, z0 = t.z + Math.floor(k / 4) * C, N = n + 3;
    const pos = new Float32Array(N * N * 3), col = new Uint8Array(N * N * 4), nor = new Float32Array(N * N * 3), ys = new Float32Array(N * N);
    const terrain = (x: number, z: number) => this.carte.hauteurTerrainRendu!(x, z, fin ? 0 : pas);
    for (let j = 0; j < N; j++) { if (fin || j % 3 === 2) yield; for (let i = 0; i < N; i++) ys[j * N + i] = terrain(x0 + (i - 1) * pas, z0 + (j - 1) * pas); }
    for (let j = 0; j < N; j++) { if (j % 6 === 5) yield; for (let i = 0; i < N; i++) {
      const q = j * N + i, ib = Math.min(n, Math.max(0, i - 1)), jb = Math.min(n, Math.max(0, j - 1)), jupe = ib !== i - 1 || jb !== j - 1, w = (jb + 1) * N + ib + 1, x = x0 + ib * pas, z = z0 + jb * pas;
      pos[q * 3] = x; pos[q * 3 + 1] = ys[w] - (jupe ? 6 : 0); pos[q * 3 + 2] = z;
      const nx = ys[w - 1] - ys[w + 1], nz = ys[w - N] - ys[w + N], l = Math.hypot(nx, 2 * pas, nz); nor[q * 3] = nx / l; nor[q * 3 + 1] = (2 * pas) / l; nor[q * 3 + 2] = nz / l;
      const c = this.donnees.explo!.couleurSol(x, z); for (let b = 0; b < 3; b++) col[q * 4 + b] = borne(c[b], 0, 1) * 255; col[q * 4 + 3] = 255;
    } }
    const idx = new Uint16Array((N - 1) * (N - 1) * 6); let e = 0; for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i; idx[e++] = a; idx[e++] = a + N; idx[e++] = a + 1; idx[e++] = a + N; idx[e++] = a + N + 1; idx[e++] = a + 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, this.matiere), c = this.carres[k]; m.receiveShadow = true; m.visible = false; this.groupe.add(m); if (fin) c.fin = m; else c.loin = m;
  }
  /** Montre la bonne finesse de chaque carré, rend le premier à affiner (-1 : aucun), libère ce qui est loin. */
  regler(x: number, z: number): number {
    const t = this.donnees.tuile!, C = t.cote / 4; let voulu = -1, d0 = 320;
    this.carres.forEach((c, k) => {
      const d = Math.hypot(Math.max(0, Math.abs(x - t.x - ((k % 4) + 0.5) * C) - C / 2), Math.max(0, Math.abs(z - t.z - (Math.floor(k / 4) + 0.5) * C) - C / 2));
      if (c.fin && d > 480) { this.groupe.remove(c.fin); c.fin.geometry.dispose(); c.fin = null; }
      if (!c.fin && d < d0) { d0 = d; voulu = k; }
      if (c.fin) c.fin.visible = true; if (c.loin) c.loin.visible = !c.fin;
    });
    return voulu;
  }
}
