// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Combiné numérique vivant : barregraphe de régime dont les segments s'allument l'un après l'autre, vitesse en gros chiffres et jauge de carburant.
 * Pas d'aiguille. Un seul maillage : à chaque changement, l'index ne garde que les segments allumés.
 */
import * as THREE from "three";

/** Segment lumineux : centre, largeur, hauteur, inclinaison, teinte. */
export interface Segment { x: number; y: number; l: number; h: number; a: number; c: number }
export interface PlanNumerique { z: number; tours: number; regime: Segment[]; chiffres: Segment[][]; carburant: Segment[] }

/** Barres a b c d e f g d'un chiffre, de 0 à 9 : bit 6 = haut, bit 0 = milieu. */
const CHIFFRES = [0b1111110, 0b0110000, 0b1101101, 0b1111001, 0b0110011, 0b1011011, 0b1011111, 0b1110000, 0b1111111, 0b1111011];

/** Les sept barres d'un chiffre centré en (x, y), dans l'ordre a…g. */
export function septBarres(x: number, y: number, haut: number, c: number): Segment[] {
  const l = haut * 0.5, e = haut * 0.13, m = haut / 4, b = (dx: number, dy: number, droit: boolean): Segment => ({ x: x + dx, y: y + dy, l: droit ? e : l - e * 0.6, h: droit ? haut / 2 - e * 0.8 : e, a: 0, c });
  return [b(0, haut / 2, false), b(l / 2, m, true), b(l / 2, -m, true), b(0, -haut / 2, false), b(-l / 2, -m, true), b(-l / 2, m, true), b(0, 0, false)];
}
/** Rangs des segments allumés, dans l'ordre régime, chiffres, carburant. */
export function allumes(p: PlanNumerique, tours: number, kmh: number, plein: number): number[] {
  const out: number[] = [], n = Math.round(Math.max(0, Math.min(1, tours / p.tours)) * p.regime.length); for (let i = 0; i < n; i++) out.push(i);
  const s = String(Math.max(0, Math.min(999, Math.floor(kmh)))).padStart(p.chiffres.length); let r = p.regime.length;
  p.chiffres.forEach((barres, k) => { if (s[k] !== " ") barres.forEach((_, q) => { if (CHIFFRES[Number(s[k])] & (1 << (6 - q))) out.push(r + q); }); r += barres.length; });
  const g = Math.ceil(Math.max(0, Math.min(1, plein)) * p.carburant.length - 1e-6); for (let i = 0; i < g; i++) out.push(r + i);
  return out;
}

const MATIERE = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false });

export class CompteurNumerique {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly mesh: THREE.Mesh; private plan: PlanNumerique; private cle = ""; private vitesse = 0; private lu = -1;
  constructor(plan: PlanNumerique) {
    this.plan = plan; const l = [...plan.regime, ...plan.chiffres.flat(), ...plan.carburant], pos: number[] = [], cou: number[] = [], c = new THREE.Color();
    for (const s of l) { const u = Math.cos(s.a), v = Math.sin(s.a); c.set(s.c); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const dx = (i * s.l) / 2, dy = (j * s.h) / 2; pos.push(s.x + dx * u - dy * v, s.y + dx * v + dy * u, plan.z); cou.push(c.r, c.g, c.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(cou, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(l.length * 6), 1).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0); g.computeBoundingSphere();
    this.mesh = new THREE.Mesh(g, MATIERE);
  }
  /** Le chiffre de vitesse se rafraîchit dix fois par seconde, comme un vrai afficheur : illisible s'il suivait chaque image. */
  suivre(tours: number, kmh: number, plein: number, t: number) {
    if (this.lu < 0 || t - this.lu > 0.1 || t < this.lu) { this.vitesse = kmh; this.lu = t; }
    const l = allumes(this.plan, tours, this.vitesse, plein), cle = l.join(); if (cle === this.cle) return; this.cle = cle;
    const ix = this.mesh.geometry.index!; l.forEach((s, k) => [0, 1, 2, 0, 2, 3].forEach((q, i) => ix.setX(k * 6 + i, s * 4 + q))); ix.needsUpdate = true; this.mesh.geometry.setDrawRange(0, l.length * 6);
  }
}
