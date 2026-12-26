import * as THREE from "three";
import { hauteurSol } from "./piste.ts";
import { borne } from "./physique/maths.ts";
import type { Vehicule } from "./physique/vehicule.ts";

const VUES = { moto: ["poursuite", "proche", "casque", "guidon"], voiture: ["poursuite", "proche", "intérieure", "capot"] };

export class Camera {
  cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.12, 7000);
  vue = 0;
  private cap = 0; private y = 0; private recul = 0; private roulis = 0; private neuf = true;
  private secousse = 0;

  suivante(genre: Vehicule["genre"]) { this.vue = (this.vue + 1) % 4; this.neuf = true; return VUES[genre][this.vue]; }
  recaler() { this.neuf = true; }
  secouer(intensite: number) { this.secousse = Math.max(this.secousse, borne(intensite / 16, 0.08, 0.95)); }
  get interieure() { return this.vue >= 2; }

  suivre(m: Vehicule, caisse: THREE.Object3D, dt: number, lireHauteur: (x: number, z: number) => number = hauteurSol) {
    const auto = m.genre === "voiture";
    const c = this.cam, v = m.vitesse, ratio = innerWidth / Math.max(1, innerHeight);
    if (Math.abs(c.aspect - ratio) > 1e-3) c.aspect = ratio;
    const portrait = ratio < 1;
    const k = (r: number) => (this.neuf ? 1 : 1 - Math.exp(-r * dt));
    const derive = v > 3 ? Math.atan2(m.v, Math.max(3, Math.abs(m.u))) : 0;
    const vise = m.cap + (m.u < -1.5 ? 0 : borne(derive, -0.6, 0.6)) * (m.chute ? 0 : 1) + borne(m.lacet * 0.22, -0.3, 0.3);
    let e = vise - this.cap; e = Math.atan2(Math.sin(e), Math.cos(e));
    this.cap += e * k(5.5); this.recul += (borne(m.accelLong, -9, 9) - this.recul) * k(3); this.roulis += (m.roulis - this.roulis) * k(9);
    const sol = m.y - m.fiche.cgHauteur; this.y += (sol - this.y) * k(12);
    if (!this.interieure) {
      const pres = this.vue === 1;
      const d = (pres ? 2.7 : 4.1) + (auto ? 1.7 : 0) + (portrait ? 0.95 : 0) + this.recul * 0.045 + v * 0.008;
      const h = (pres ? 1.25 : 1.85) + (auto ? 0.2 : 0) + (portrait ? 0.25 : 0);
      const sx = Math.sin(this.cap), cx = Math.cos(this.cap), x = m.x - sx * d, z = m.z + cx * d;
      c.position.set(x, Math.max(this.y + h, lireHauteur(x, z) + 0.5), z);
      c.up.set(cx * Math.sin(this.roulis * 0.12), 1, sx * Math.sin(this.roulis * 0.12)).normalize();
      c.lookAt(m.x + sx * 5, this.y + (pres ? 0.95 : 1.0), m.z - cx * 5);
      const baseFov = 58 + v * 0.22;
      c.fov = portrait ? borne(baseFov / Math.pow(ratio, 0.45), baseFov, 92) : baseFov;
    } else {
      const casque = this.vue === 2;
      const p = auto
        ? new THREE.Vector3(casque ? -0.36 : 0, casque ? 1.1 : 1.12, casque ? 0.3 : -0.55)
        : new THREE.Vector3(0, casque ? 1.55 : 1.24, casque ? 0.10 : -0.02);
      caisse.localToWorld(p); c.position.copy(p);
      const garde = auto ? 1 : casque ? 0.45 : 0.85, r = m.roulis * garde;
      c.up.set(0, 1, 0); c.rotation.order = "YXZ";
      c.rotation.set(m.tangage * (casque ? 0.6 : 1) - (auto ? 0.07 : casque ? 0.24 : 0.11), -(m.cap + borne(m.lacet * (casque ? (auto ? 0.2 : 0.32) : 0), -0.45, 0.45)), -r);
      const baseFov = 68 + v * 0.16;
      c.fov = portrait ? borne(baseFov / Math.pow(ratio, 0.38), baseFov, 96) : baseFov;
    }
    this.neuf = false;
    if (this.secousse > 0.005) {
      const a = this.secousse * 0.24;
      c.position.x += (Math.random() - 0.5) * a;
      c.position.y += (Math.random() - 0.5) * a;
      c.position.z += (Math.random() - 0.5) * a;
      this.secousse *= Math.exp(-9 * dt);
    } else this.secousse = 0;
    c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
}
