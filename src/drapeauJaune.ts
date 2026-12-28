/** Drapeau jaune agité au bord de la piste, avant un véhicule arrêté : un commissaire de piste réduit à son mât, son drapeau et son gilet. */
import * as THREE from "three";
import type { PointsCircuit } from "./carte/circuit.ts";
import { Atelier, toon } from "./formes.ts";

export class DrapeauJaune {
  readonly groupe = new THREE.Group(); private toile: THREE.Mesh;
  constructor() {
    const a = new Atelier(); a.boite([0.42, 0.62, 0.26], [0, 1.15, 0], 0xf07a1e); a.boite([0.36, 0.84, 0.24], [0, 0.42, 0], 0x2a2f38); a.boite([0.24, 0.26, 0.24], [0, 1.6, 0], 0xf4f3ee); a.boite([0.04, 1.5, 0.04], [0.34, 1.9, 0], 0xd8dce2);
    const m = new THREE.Mesh(a.geometrie(), toon({ vertexColors: true })); m.castShadow = true;
    this.toile = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.75).translate(0.5, 0, 0), new THREE.MeshStandardMaterial({ color: 0xffd21c, emissive: 0x6a5200, roughness: 0.8, side: THREE.DoubleSide })); this.toile.position.set(0.34, 2.25, 0);
    this.groupe.add(m, this.toile); this.groupe.visible = false;
  }
  /** `s` : abscisse du danger, ou null. Le drapeau se tient 130 m avant, derrière la glissière de droite. */
  suivre(s: number | null, c: PointsCircuit | undefined, sol: (x: number, z: number) => number, temps: number) {
    this.groupe.visible = s !== null && c !== undefined; if (s === null || !c) return;
    const n = c.points.length, i = ((Math.round((s - 130) / c.pas) % n) + n) % n, p = c.points[i], d = c.demi[i] + 3.6, x = p.x - p.tz * d, z = p.z + p.tx * d;
    this.groupe.position.set(x, sol(x, z), z); this.groupe.rotation.y = -Math.atan2(p.tx, -p.tz); this.toile.rotation.set(0.1 * Math.sin(temps * 9), 0.7 * Math.sin(temps * 5.5), 0.35 * Math.sin(temps * 5.5 + 0.8));
  }
}
