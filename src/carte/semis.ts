// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Arbres, rochers et ombres au sol des tuiles de terrain, réunis. Chaque tuile garde la place de ses plantes ; celles que l'image peut
 * montrer sont recopiées dans quelques maillages répétés communs, au lieu d'un dessin par tuile et par espèce.
 */
import * as THREE from "three";

/** Plantes d'une tuile : par espèce, une matrice de seize nombres par plante. */
export type Plants = (Float32Array | null)[];
export interface TuilePlantee { plants: Plants; groupe: THREE.Object3D; x: number; z: number; arbres: boolean }

/** Portée des ombres : proches (toutes les lumières), lointaines (seconde tuile d'ombre d'Ultra), aucune. Mesurée au centre de la tuile, m. */
const PRES = 240, LOIN = 450;

class Nappe {
  im: THREE.InstancedMesh | null = null; private n = 0; private creer: (max: number) => THREE.InstancedMesh; private dans: THREE.Group;
  constructor(creer: (max: number) => THREE.InstancedMesh, dans: THREE.Group) { this.creer = creer; this.dans = dans; }
  vider() { this.n = 0; }
  ajouter(m: Float32Array) {
    const total = this.n + m.length / 16;
    if (!this.im || total > this.im.instanceMatrix.count) {
      const max = Math.max(64, 2 ** Math.ceil(Math.log2(total))), im = this.creer(max), avant = this.im;
      if (avant) { im.instanceMatrix.array.set(avant.instanceMatrix.array.subarray(0, this.n * 16)); this.dans.remove(avant); avant.dispose(); }
      // Le tri est déjà fait, tuile par tuile.
      im.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.matrixAutoUpdate = false; this.dans.add(im); this.im = im;
    }
    this.im.instanceMatrix.array.set(m, this.n * 16); this.n = total;
  }
  poser() { const im = this.im; if (!im) return; im.count = this.n; im.visible = this.n > 0; if (!this.n) return; const a = im.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 16); a.needsUpdate = true; }
}

export class Semis {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group();
  private nappes: Nappe[][]; private vues: TuilePlantee[] = []; private bandes: number[] = [];
  /** `creer(espece, max)` : maillage répété vide d'une espèce ; la dernière porte les ombres au sol. */
  constructor(especes: number, creer: (espece: number, max: number) => THREE.InstancedMesh) {
    this.nappes = Array.from({ length: especes }, (_, e) => [0, 1, 2].map((b) => new Nappe((max) => {
      const im = creer(e, max); if (b === 1) im.userData.tuile = 1; if (b === 2) im.castShadow = false; return im;
    }, this.groupe)));
  }
  /** Reprend les tuiles visibles ; ne recopie rien si ce sont les mêmes que la fois d'avant. */
  suivre(tuiles: Iterable<TuilePlantee>, x: number, z: number) {
    let k = 0, change = false; const V = this.vues, B = this.bandes;
    for (const t of tuiles) {
      if (!t.groupe.visible || !t.arbres) continue;
      const d = Math.hypot(t.x - x, t.z - z), b = d < PRES ? 0 : d < LOIN ? 1 : 2; if (V[k] !== t || B[k] !== b) { V[k] = t; B[k] = b; change = true; } k++;
    }
    if (V.length !== k) { V.length = B.length = k; change = true; }
    if (!change) return;
    for (const l of this.nappes) for (const n of l) n.vider();
    for (let i = 0; i < k; i++) V[i].plants.forEach((m, e) => { if (m) this.nappes[e][this.sansOmbre(e) ? 0 : B[i]].ajouter(m); });
    for (const l of this.nappes) for (const n of l) n.poser();
  }
  /** Les taches au sol ne portent pas d'ombre : une seule nappe suffit. */
  private sansOmbre(e: number) { return e === this.nappes.length - 1; }
  liberer() { for (const l of this.nappes) for (const n of l) { n.im?.dispose(); n.im = null; } this.groupe.clear(); this.vues = []; this.bandes = []; }
}
