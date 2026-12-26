/** Pool de débris 3D avec gravité, rotations, rebonds et pulvérisation haute vitesse. */
import * as THREE from "three";
import { toon } from "./formes.ts";

interface ParticuleDebris {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  vx: number; vy: number; vz: number;
  vrx: number; vry: number; vrz: number;
  vie: number;
  auSol: boolean;
}

const MAX_DEBRIS = 112; // 0..9 : gros panneaux/barres, 10..15 : roues, 16..111 : éclats tôle/verre

export class SystemeDebris {
  private pool: ParticuleDebris[] = [];
  private cursor = 0;
  private cursorGros = 0;
  private cursorRoue = 0;

  constructor(scene: THREE.Scene) {
    const geoPlaque = new THREE.BoxGeometry(0.30, 0.055, 0.24);
    const geoBarre = new THREE.BoxGeometry(0.82, 0.16, 0.14);
    const geoVerre = new THREE.BoxGeometry(0.12, 0.028, 0.12);
    const geoRoue = new THREE.CylinderGeometry(0.29, 0.29, 0.19, 12).rotateZ(Math.PI / 2);

    for (let i = 0; i < MAX_DEBRIS; i++) {
      const geo = i < 10 ? geoBarre : i < 16 ? geoRoue : i % 3 === 0 ? geoVerre : geoPlaque;
      const mat = toon({ color: 0xffffff });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.visible = false;
      scene.add(mesh);
      this.pool.push({ mesh, mat, vx: 0, vy: 0, vz: 0, vrx: 0, vry: 0, vrz: 0, vie: 0, auSol: false });
    }
  }

  private lancer(
    slot: ParticuleDebris,
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    couleur: number, scale = 1,
  ) {
    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
    slot.mesh.scale.setScalar(scale);
    slot.mat.color.setHex(couleur);
    slot.mesh.visible = true;
    slot.vx = vx; slot.vy = vy; slot.vz = vz;
    slot.vrx = (Math.random() - 0.5) * 16;
    slot.vry = (Math.random() - 0.5) * 16;
    slot.vrz = (Math.random() - 0.5) * 16;
    slot.vie = 7 + Math.random() * 5;
    slot.auSol = false;
  }

  projeter(
    x: number, y: number, z: number,
    vxBase: number, vzBase: number,
    intensite: number,
    couleurVehicule: number,
    estVoiture: boolean,
  ) {
    const nb = Math.min(28, Math.max(4, Math.floor(intensite * 1.3)));
    for (let i = 0; i < nb; i++) {
      const idx = 16 + (this.cursor++ % (MAX_DEBRIS - 16));
      const slot = this.pool[idx];
      const estVerre = estVoiture && intensite > 6 && i % 3 === 0;
      const coul = estVerre ? 0x9fc4d8 : i % 4 === 0 ? 0x262934 : i % 5 === 0 ? 0xb4bcc8 : couleurVehicule;
      const force = 2.5 + Math.min(14, intensite * 0.65) * (0.4 + Math.random() * 0.9);
      const ang = Math.random() * Math.PI * 2;
      this.lancer(
        slot,
        x + (Math.random() - 0.5) * 0.6,
        y + 0.35 + Math.random() * 0.45,
        z + (Math.random() - 0.5) * 0.6,
        vxBase * 0.35 + Math.cos(ang) * force,
        2.6 + Math.random() * Math.min(8.5, intensite * 0.42),
        vzBase * 0.35 + Math.sin(ang) * force,
        coul,
        0.7 + Math.random() * 0.85,
      );
    }
    if (intensite > 10.5) {
      const idx = this.cursorGros++ % 10;
      const ang = Math.random() * Math.PI * 2;
      this.lancer(
        this.pool[idx],
        x, y + 0.65, z,
        vxBase * 0.3 + Math.cos(ang) * 5.0,
        4.5 + Math.random() * 3.5,
        vzBase * 0.3 + Math.sin(ang) * 5.0,
        estVoiture ? couleurVehicule : 0x262934,
        estVoiture ? 1.15 : 0.75,
      );
    }
  }

  /** Explosion de débris sur collision à très haute vitesse (120–200+ km/h). */
  pulveriser(
    x: number, y: number, z: number,
    vxBase: number, vzBase: number,
    intensite: number,
    couleurVehicule: number,
    estVoiture: boolean,
  ) {
    const energie = Math.min(28, 10 + intensite * 0.42);
    for (let i = 0; i < 38; i++) {
      const idx = 16 + (this.cursor++ % (MAX_DEBRIS - 16));
      const estVerre = estVoiture && i % 3 === 0;
      const coul = estVerre ? 0xaad0e4 : i % 4 === 0 ? 0x1e212a : i % 5 === 0 ? 0xc0c8d2 : i % 7 === 0 ? 0xff7b29 : couleurVehicule;
      const ang = Math.random() * Math.PI * 2;
      const f = energie * (0.35 + Math.random() * 0.85);
      this.lancer(
        this.pool[idx],
        x + (Math.random() - 0.5) * 1.1,
        y + 0.3 + Math.random() * 0.9,
        z + (Math.random() - 0.5) * 1.1,
        vxBase * 0.45 + Math.cos(ang) * f,
        4.2 + Math.random() * (energie * 0.55),
        vzBase * 0.45 + Math.sin(ang) * f,
        coul,
        0.85 + Math.random() * 1.25,
      );
    }
    // 5 gros panneaux / pare-chocs / portières arrachés
    for (let i = 0; i < 5; i++) {
      const idx = this.cursorGros++ % 10;
      const ang = Math.random() * Math.PI * 2;
      const f = energie * (0.35 + Math.random() * 0.55);
      this.lancer(
        this.pool[idx],
        x + (Math.random() - 0.5) * 0.8,
        y + 0.7 + Math.random() * 0.6,
        z + (Math.random() - 0.5) * 0.8,
        vxBase * 0.4 + Math.cos(ang) * f,
        5.5 + Math.random() * 6.5,
        vzBase * 0.4 + Math.sin(ang) * f,
        i % 2 === 0 ? couleurVehicule : 0x262934,
        estVoiture ? 1.35 + Math.random() * 0.45 : 0.85,
      );
    }
    // 2 à 4 roues volantes
    if (estVoiture) {
      const nbRoues = intensite >= 44 ? 4 : 2;
      for (let i = 0; i < nbRoues; i++) {
        this.projeterRoue(x + (Math.random() - 0.5) * 0.9, y + 0.4, z + (Math.random() - 0.5) * 0.9, vxBase * 0.55, vzBase * 0.55, energie * 0.65);
      }
    }
  }

  projeterAileron(x: number, y: number, z: number, vxBase: number, vzBase: number, couleur: number) {
    this.lancer(
      this.pool[this.cursorGros++ % 10],
      x, y + 1.0, z,
      vxBase * 0.25 + (Math.random() - 0.5) * 4.0,
      6.0,
      vzBase * 0.25 + (Math.random() - 0.5) * 4.0,
      couleur,
      1.6,
    );
  }

  projeterRoue(x: number, y: number, z: number, vxBase: number, vzBase: number, force = 4.6) {
    const slot = this.pool[10 + (this.cursorRoue++ % 6)];
    const ang = Math.random() * Math.PI * 2;
    this.lancer(
      slot,
      x, y + 0.35, z,
      vxBase * 0.45 + Math.cos(ang) * force,
      4.0 + Math.random() * (2.5 + force * 0.25),
      vzBase * 0.45 + Math.sin(ang) * force,
      0x26262c,
      1.12,
    );
  }

  avancer(dt: number, hauteurSol: (x: number, z: number) => number) {
    for (const p of this.pool) {
      if (p.vie <= 0) continue;
      p.vie -= dt;
      if (p.vie <= 0) { p.mesh.visible = false; continue; }
      const m = p.mesh;
      if (!p.auSol) {
        p.vy -= 9.81 * dt;
        m.position.x += p.vx * dt;
        m.position.y += p.vy * dt;
        m.position.z += p.vz * dt;
        m.rotation.x += p.vrx * dt;
        m.rotation.y += p.vry * dt;
        m.rotation.z += p.vrz * dt;
        const sol = hauteurSol(m.position.x, m.position.z) + 0.08;
        if (m.position.y <= sol) {
          m.position.y = sol;
          if (Math.abs(p.vy) > 1.2) {
            p.vy = -p.vy * 0.42;
            p.vx *= 0.62;
            p.vz *= 0.62;
            p.vrx *= 0.65;
            p.vry *= 0.65;
            p.vrz *= 0.65;
          } else {
            p.vy = 0; p.vx = 0; p.vz = 0;
            p.vrx = p.vry = p.vrz = 0;
            p.auSol = true;
          }
        }
      }
      if (p.vie < 1.2) m.scale.setScalar(Math.max(0.05, p.vie / 1.2));
    }
  }

  vider() {
    for (const p of this.pool) { p.vie = 0; p.mesh.visible = false; p.auSol = false; }
  }
}
