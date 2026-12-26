/** Corps 3D du motard éjecté, posé sur les points du pantin. */
import * as THREE from "three";
import { toon } from "./formes.ts";
import { POINTS, type Pantin, type PointPantin } from "./physique/pantin.ts";

const HAUT = new THREE.Vector3(0, 1, 0);
const SEGMENTS: [PointPantin, PointPantin, number, "veste" | "pantalon"][] = [
  ["epauleG", "coudeG", 0.055, "veste"], ["coudeG", "mainG", 0.045, "veste"], ["epauleD", "coudeD", 0.055, "veste"], ["coudeD", "mainD", 0.045, "veste"],
  ["hancheG", "genouG", 0.078, "pantalon"], ["genouG", "piedG", 0.056, "pantalon"], ["hancheD", "genouD", 0.078, "pantalon"], ["genouD", "piedD", 0.056, "pantalon"],
];

export class ModelePantin {
  readonly racine = new THREE.Group();
  private veste = toon({ color: 0x2d4f7f });
  private membres: { m: THREE.Mesh; a: number; b: number }[] = [];
  private buste: THREE.Mesh;
  private casque: THREE.Mesh;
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
    this.casque = ajouter(new THREE.SphereGeometry(0.142, 16, 12), toon({ color: 0xe4e8ee }));
    const visiere = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI, 0.9, 0.9), noir);
    visiere.position.z = -0.022; visiere.rotation.y = Math.PI;
    this.casque.add(visiere);
    for (const n of ["mainG", "mainD", "piedG", "piedD"] as PointPantin[]) this.bouts.push({ m: ajouter(new THREE.SphereGeometry(n.startsWith("main") ? 0.055 : 0.08, 8, 6), noir), i: POINTS.indexOf(n) });
    this.racine.visible = false;
    scene.add(this.racine);
  }

  teinter(couleur: number) { this.veste.color.setHex(couleur); }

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
    for (const { m, i } of this.bouts) lire(i, m.position);
  }
}
