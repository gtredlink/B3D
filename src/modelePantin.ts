// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Corps 3D du motard ou du cycliste éjecté, posé sur les points du pantin. */
import * as THREE from "three";
import { toon } from "./formes.ts";
import { geometrieCasque } from "./motoCasque.ts";
import { matiereMoto } from "./motoFormes.ts";
import { TENUE_VELO, teteCycliste } from "./modeleVelo.ts";
import { POINTS, type Pantin, type PointPantin } from "./physique/pantin.ts";

const HAUT = new THREE.Vector3(0, 1, 0);
const SEGMENTS: [PointPantin, PointPantin, number, "veste" | "pantalon"][] = [
  ["epauleG", "coudeG", 0.055, "veste"], ["coudeG", "mainG", 0.045, "veste"], ["epauleD", "coudeD", 0.055, "veste"], ["coudeD", "mainD", 0.045, "veste"],
  ["hancheG", "genouG", 0.078, "pantalon"], ["genouG", "piedG", 0.056, "pantalon"], ["hancheD", "genouD", 0.078, "pantalon"], ["genouD", "piedD", 0.056, "pantalon"],
];

export class ModelePantin {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly racine = new THREE.Group();
  private veste = toon({ color: 0x2d4f7f });
  private membres: { m: THREE.Mesh; a: number; b: number }[] = [];
  private buste: THREE.Mesh;
  private casque: THREE.Mesh;
  /** Cycliste : maillot, cuissard, bras et jambes nus, visage découvert. Construit au premier cycliste tombé. */
  private velo: { peau: THREE.Material; noir: THREE.Material; clair: THREE.Material; casque: THREE.MeshStandardMaterial; tete: THREE.Mesh; coque: THREE.Mesh } | null = null;
  private moto: THREE.Material[];
  private bouts: { m: THREE.Mesh; i: number }[] = [];
  private u = new THREE.Vector3(); private v = new THREE.Vector3(); private w = new THREE.Vector3();
  private base = new THREE.Matrix4();

  constructor(scene: THREE.Scene) {
    const pantalon = toon({ color: 0x3a3f4c }), noir = toon({ color: 0x24262c });
    const ajouter = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.frustumCulled = false; this.racine.add(o); return o; };
    for (const [a, b, r, quoi] of SEGMENTS) {
      // Hauteur 1 : l'échelle donne la longueur du membre.
      this.membres.push({ m: ajouter(new THREE.CapsuleGeometry(r, 1, 3, 8), quoi === "veste" ? this.veste : pantalon), a: POINTS.indexOf(a), b: POINTS.indexOf(b) });
    }
    this.buste = ajouter(new THREE.BoxGeometry(0.4, 0.52, 0.22), this.veste);
    this.casque = ajouter(geometrieCasque("route", 0xf3f5f7, 0xf3f5f7, 0xf3f5f7, true), matiereMoto());
    for (const n of ["mainG", "mainD", "piedG", "piedD"] as PointPantin[]) this.bouts.push({ m: ajouter(new THREE.SphereGeometry(n.startsWith("main") ? 0.055 : 0.08, 8, 6), noir), i: POINTS.indexOf(n) });
    this.moto = [...this.membres, ...this.bouts].map(({ m }) => m.material as THREE.Material);
    this.racine.visible = false;
    scene.add(this.racine);
  }

  /** Habille le corps ; `casqueVelo` : couleur du casque d'un cycliste, absente pour un motard. */
  teinter(couleur: number, casqueVelo?: number) {
    this.veste.color.setHex(couleur); const velo = casqueVelo !== undefined;
    if (velo && !this.velo) {
      const g = teteCycliste(), mat = (c: number) => toon({ color: c }), peau = mat(TENUE_VELO.peau), casque = mat(0xffffff) as THREE.MeshStandardMaterial, poser = (q: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(q, m); o.castShadow = true; o.frustumCulled = false; this.racine.add(o); return o; };
      this.velo = { peau, casque, noir: mat(TENUE_VELO.cuissard), clair: mat(TENUE_VELO.chaussures), tete: poser(g.peau, peau), coque: poser(g.casque, casque) };
    }
    const V = this.velo; if (V) { V.tete.visible = V.coque.visible = velo; if (velo) V.casque.color.setHex(casqueVelo); }
    this.casque.visible = !velo;
    // Ordre de `SEGMENTS` : bras puis avant-bras, cuisse puis tibia, de chaque côté ; ensuite mains et pieds.
    [...this.membres, ...this.bouts].forEach(({ m }, i) => {
      m.material = !velo || !V ? this.moto[i] : i < 8 ? (i % 2 ? V.peau : i < 4 ? this.veste : V.noir) : i < 10 ? V.peau : V.clair;
      const fin = velo ? 0.82 : 1; if (i < 8) m.scale.x = m.scale.z = fin; else m.scale.setScalar(fin);
    });
    this.buste.scale.set(velo ? 0.84 : 1, 1, velo ? 0.82 : 1);
  }

  suivre(p: Pantin) {
    this.racine.visible = p.actif;
    if (!p.actif) return;
    const lire = (i: number, o: THREE.Vector3) => o.set(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]);
    for (const { m, a, b } of this.membres) {
      lire(a, this.u); lire(b, this.v);
      m.position.copy(this.u).add(this.v).multiplyScalar(0.5);
      this.v.sub(this.u);
      const l = this.v.length() || 1e-3;
      m.scale.y = l;
      m.quaternion.setFromUnitVectors(HAUT, this.v.divideScalar(l));
    }
    // Repère du buste : droite = épaules, haut = du bassin vers la nuque.
    const [eg, ed, hg, hd] = (["epauleG", "epauleD", "hancheG", "hancheD"] as PointPantin[]).map((n) => lire(POINTS.indexOf(n), new THREE.Vector3()));
    const droite = this.u.copy(ed).sub(eg).normalize();
    const haut = this.v.copy(eg).add(ed).sub(hg).sub(hd).normalize();
    const arriere = this.w.crossVectors(droite, haut).normalize();
    haut.crossVectors(arriere, droite);
    this.base.makeBasis(droite, haut, arriere);
    this.buste.quaternion.setFromRotationMatrix(this.base);
    this.buste.position.copy(eg).add(ed).add(hg).add(hd).multiplyScalar(0.25);
    lire(0, this.casque.position);
    this.casque.quaternion.copy(this.buste.quaternion);
    if (this.velo) for (const o of [this.velo.tete, this.velo.coque]) { o.position.copy(this.casque.position); o.quaternion.copy(this.casque.quaternion); }
    for (const { m, i } of this.bouts) lire(i, m.position);
  }
}
