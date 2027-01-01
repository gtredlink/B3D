// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Fourche pliée : une charnière sous le té inférieur, puis des tubes droits jusqu'à l'axe. Un seul calcul place les tubes,
 * les fourreaux, la roue, l'étrier et le garde-boue : rien ne peut se séparer. Sert à la moto du joueur et à la circulation.
 * Repère de la direction : y le long de la colonne, z vers l'arrière, axe de roue en (0, -L, 0) au repos.
 */
import * as THREE from "three";
import { borne } from "./physique/maths.ts";

/** Dessous du té inférieur, et longueur de tube qui se plie en dessous, m. */
export const TE_BAS = -0.185, COURBE = 0.07;

/** Pliage du cadre derrière la colonne, rad : il commence vers 45 km/h, une vingtaine de degrés à 150. */
export const pliCadre = (e: number) => borne((e - 12.5) * 0.0125, 0, 0.4);
/** Écrasement de la jante avant contre l'obstacle, m : rien sous 30 km/h. */
export const plat = (e: number) => borne((e - 8) * 0.0045, 0, 0.1);
/** Voile de la jante, m : rien sous 25 km/h. */
export const voile = (e: number) => borne((e - 7) * 0.0032, 0, 0.05);
/** Torsion du bas de fourche par rapport au guidon, rad. */
export const torsion = (e: number) => borne((e - 6.5) * 0.024, 0, 0.32);

/**
 * Recul de l'axe avant, m. Aux essais de choc, l'empattement perdu croît en ligne droite avec la vitesse : rien au pas, environ 15 cm à 35 km/h.
 * La roue atteint le moteur au plus tard à 58 km/h ; ensuite elle s'écrase contre lui, et c'est le cadre qui cède.
 */
export function reculRoue(e: number, jeu: number): { recul: number; appui: number } {
  const d = Math.max(0, e - 3.5), T = (d * d) / (d + 1.2) * Math.max(0.028, (jeu * 1.1) / 12.6);
  if (T <= jeu) return { recul: T, appui: 0 };
  const appui = 0.11 * (1 - Math.exp(-(T - jeu) / 0.16));
  return { recul: jeu + appui, appui };
}

export class PliFourche {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Angle des tubes sous le té, torsion et inclinaison de côté, rad. */
  angle = 0; tors = 0; cote = 0;
  /** Rentrée des fourreaux, m. */
  rentree = 0;
  /** Axe de roue dans le repère de la direction, m. */
  axe = new THREE.Vector3();
  private L: number;
  constructor(L: number) { this.L = L; this.droit(); }
  droit() { this.angle = this.tors = this.cote = this.rentree = 0; this.axe.set(0, -this.L, 0); }
  get plie() { return this.angle > 1e-4 || Math.abs(this.tors) > 1e-4 || Math.abs(this.cote) > 1e-4; }

  /** Plie les tubes pour amener l'axe au plus près de (y, z). */
  viser(y: number, z: number, tors: number, cote: number) {
    const h = TE_BAS - y, droit = this.L + TE_BAS - COURBE;
    let a = this.angle, m = droit;
    for (let i = 0; i < 24; i++) {
      const ey = a > 1e-4 ? (COURBE / a) * Math.sin(a) : COURBE, ez = a > 1e-4 ? (COURBE / a) * (1 - Math.cos(a)) : 0;
      a = borne(Math.atan2(z - ez, Math.max(0.02, h - ey)), 0, 1.25); m = Math.hypot(h - ey, z - ez);
    }
    this.angle = a; this.tors = tors; this.cote = cote; this.rentree = borne(droit - m, -0.05, 0.14);
    this.placer(this.axe.set(0, -(this.L - this.rentree), 0));
  }

  /** Point de la fourche droite, une fois pliée. La normale suit si on la donne. */
  placer(p: THREE.Vector3, n?: THREE.Vector3): THREE.Vector3 {
    const s = TE_BAS - p.y; if (s <= 0) return p;
    const k = Math.min(1, s / COURBE), a = this.angle * k, t = this.tors * k, f = this.cote * k;
    const ct = Math.cos(t), st = Math.sin(t), ca = Math.cos(a), sa = Math.sin(a), cf = Math.cos(f), sf = Math.sin(f);
    let y = -s, z = 0;
    if (this.angle > 1e-4) {
      const R = COURBE / this.angle; y = -R * sa; z = R * (1 - ca);
      if (s > COURBE) { y -= (s - COURBE) * ca; z += (s - COURBE) * sa; }
    }
    const tourner = (v: THREE.Vector3, vy: number) => { const x = v.x * ct + v.z * st, w = -v.x * st + v.z * ct, yy = vy * ca + w * sa; return v.set(x, yy, w * ca - vy * sa); };
    const x = p.x * ct + p.z * st, w = -p.x * st + p.z * ct; y += w * sa; z += w * ca;
    p.set(x * cf - y * sf, TE_BAS + x * sf + y * cf, z);
    if (n) { tourner(n, n.y); n.set(n.x * cf - n.y * sf, n.x * sf + n.y * cf, n.z); }
    return p;
  }

  /** Pose le bas de fourche : tout ce qu'il porte suit d'un bloc. `course` : débattement de la suspension, m. */
  poser(bas: THREE.Object3D, course: number) {
    if (!this.plie) { bas.position.set(0, -this.L + course, 0); bas.rotation.set(0, 0, 0); return; }
    const ca = Math.cos(this.angle);
    bas.rotation.set(-this.angle, this.tors, this.cote, "ZXY");
    bas.position.copy(this.axe); bas.position.x -= Math.sin(this.cote) * ca * course; bas.position.y += Math.cos(this.cote) * ca * course; bas.position.z -= Math.sin(this.angle) * course;
  }
}

/** Sommets d'un tube de fourche : ceux-là se plient, le té, le guidon et le phare restent droits. */
export const estTube = (min: { x: number; y: number; z: number }, max: { x: number; y: number; z: number }) =>
  min.x * max.x > 0 && Math.abs(min.x + max.x) / 2 > 0.07 && max.x - min.x < 0.08 && max.z - min.z < 0.08 && Math.abs(min.z + max.z) < 0.02 && min.y < TE_BAS - 0.05 && max.y > -0.3;

/** Écrase une roue avant : méplat de `avant` m côté obstacle, de `arriere` m côté moteur, jante voilée de `v` m. `d` : vers l'arrière, dans le repère de la roue. */
export function ovaliser(P: ArrayLike<number> & { [i: number]: number }, R: number, dy: number, dz: number, avant: number, arriere: number, v: number) {
  for (let k = 0; k < P.length; k += 3) {
    const y = P[k + 1], z = P[k + 2], r = Math.hypot(y, z); if (r <= 1e-4) continue;
    const s = (y * dy + z * dz) / R, c = s < 0 ? avant * s * s : -arriere * s * s;
    // Ce qui rentre d'un côté ressort un peu en travers : la jante devient ovale.
    const t = (y * dz - z * dy) / R, o = (avant + arriere) * 0.16 * t * Math.abs(t);
    P[k] += v * (r / R) * Math.sin(2 * Math.atan2(y, z));
    P[k + 1] = y + c * dy + o * dz; P[k + 2] = z + c * dz - o * dy;
  }
}
