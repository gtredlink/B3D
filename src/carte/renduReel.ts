// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Décor propre aux cartes réelles : bâtiments en tuiles compactes et arbres posés un par un. */
import * as THREE from "three";
import { placerOmbreSol, rayonCouronne, semerOmbresSol } from "../ombres.ts";
import { dresser, Lot, type Alentours } from "./explo/bati.ts";
import { dessinerMonument } from "./monuments.ts";
import type { DonneesMonde } from "./types.ts";

export interface MatieresReelles { /** Façades peintes des bâtiments courants, et vitrages des bâtiments remarquables. */ facade: THREE.Material; vitres: THREE.Material; rdc: THREE.Material; decor: THREE.Material; vegetation: THREE.Material; arbre: THREE.BufferGeometry; pin: THREE.BufferGeometry }
const TUILE = 250, PORTEE_BATI = 1300, PORTEE_ARBRES = 620;

export { Lot } from "./explo/bati.ts";

export class DecorReel {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group();
  private tuiles: { x: number; z: number; bati: THREE.Object3D[]; arbres: THREE.Object3D[] }[] = [];
  private dx = Infinity; private dz = Infinity;

  constructor(donnees: DonneesMonde, m: MatieresReelles) {
    const par = new Map<string, { x: number; z: number; murs: Lot; vitres: Lot; rdc: Lot; toits: Lot; arbres: { x: number; z: number; e: number; pin?: boolean }[] }>();
    const tuile = (x: number, z: number) => { const i = Math.floor(x / TUILE), j = Math.floor(z / TUILE), k = `${i},${j}`; let t = par.get(k); if (!t) par.set(k, (t = { x: (i + 0.5) * TUILE, z: (j + 0.5) * TUILE, murs: new Lot(), vitres: new Lot(), rdc: new Lot(), toits: new Lot(), arbres: [] })); return t; };
    const sol = donnees.hauteurNaturelle, alentours: Alentours = { sol, boutique: (b) => donnees.reel!.couleurSol(b.x, b.z)[0] > 0.58, rue: () => null };
    for (const b of donnees.batiments) {
      const t = tuile(b.x, b.z); if (b.forme) { dessinerMonument(b, sol, t.vitres, t.toits); continue; }
      // Les murs dépassent toujours le terrain du côté de la pente.
      const c = Math.cos(b.cap), s = Math.sin(b.cap), sols = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => sol(b.x + (c * u * b.largeur - s * v * b.profondeur) / 2, b.z + (s * u * b.largeur + c * v * b.profondeur) / 2));
      dresser({ ...b, hauteur: Math.max(b.hauteur, Math.max(...sols) + Math.max(2.4, b.hauteur * 0.55) - sols.reduce((m, q) => m + q, 0) / 4) }, t, alentours, () => false);
    }
    for (const a of donnees.arbres ?? []) tuile(a.x, a.z).arbres.push(a);
    const couronne = rayonCouronne(m.arbre), pose = new THREE.Object3D();
    for (const t of par.values()) {
      const bati = [t.murs.maillage(m.facade), t.vitres.maillage(m.vitres), t.rdc.maillage(m.rdc), t.toits.maillage(m.decor)].filter((o) => o !== null) as THREE.Object3D[], arbres: THREE.Object3D[] = [];
      for (const pin of [false, true]) {
        const l = t.arbres.filter((a) => Boolean(a.pin) === pin); if (!l.length) continue;
        const im = new THREE.InstancedMesh(pin ? m.pin : m.arbre, m.vegetation, l.length), ys = l.map((a) => donnees.hauteurNaturelle(a.x, a.z));
        l.forEach((a, i) => { pose.position.set(a.x, ys[i] - 0.3, a.z); pose.rotation.set(0, (a.x * 7 + a.z * 3) % 6.28, 0); pose.scale.setScalar(a.e); pose.updateMatrix(); im.setMatrixAt(i, pose.matrix); }); im.castShadow = true; im.computeBoundingSphere();
        arbres.push(im, semerOmbresSol(l.map((a, i) => placerOmbreSol(a.x, ys[i], a.z, couronne * a.e * 1.2))));
      }
      this.groupe.add(...bati, ...arbres); this.tuiles.push({ x: t.x, z: t.z, bati, arbres });
    }
  }

  /** Cache ce qui est trop loin pour se voir derrière les façades. */
  suivre(x: number, z: number) {
    if (Math.hypot(x - this.dx, z - this.dz) < 40) return; this.dx = x; this.dz = z;
    for (const t of this.tuiles) { const d = Math.max(0, Math.hypot(t.x - x, t.z - z) - TUILE * 0.7); for (const o of t.bati) o.visible = d < PORTEE_BATI; for (const o of t.arbres) o.visible = d < PORTEE_ARBRES; }
  }
}
