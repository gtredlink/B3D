// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Coussins gonflés puis retombés, dans la voiture du joueur : au volant (il tourne avec lui), face au passager, le long des vitres. Rien n'est construit tant qu'aucun n'est parti (`airbags.ts`). */
import * as THREE from "three";
import { FRONTAUX, gonflage, POSE, RIDEAU_D, RIDEAU_G } from "./airbags.ts";
import type { Carene } from "./autoCoque.ts";
import { lisse, melange } from "./physique/maths.ts";

const TOILE = new THREE.MeshStandardMaterial({ color: 0xe4e0d4, roughness: 0.96, metalness: 0, side: THREE.DoubleSide });
export interface PlaceAirbags { volant: THREE.Group; posVolant: THREE.Vector3; /** Hauteur du siège et recul du dossier. */ siege: [number, number]; decouvert: boolean; carene: Carene; /** Le passager en a un. */ passager: boolean }
interface Coussin { maille: THREE.Mesh; rideau: boolean; former: (g: number) => void }

/** Ballon aplati : plein, il fait face à l'occupant ; vide, la toile pend et fait des plis. `plein` et `vide` : demi-largeur, demi-hauteur, demi-épaisseur, puis centre y et z. */
function ballon(plein: readonly number[], vide: readonly number[]) {
  const geo = new THREE.SphereGeometry(1, 20, 14), p = geo.getAttribute("position") as THREE.BufferAttribute, o = Float32Array.from(p.array as Float32Array);
  return { geo, former: (g: number) => {
    const [a, b, e, y0, z0] = plein.map((v, i) => melange(vide[i], v, g)), mou = 1 - g;
    for (let i = 0; i < p.count; i++) {
      const x = o[i * 3], y = o[i * 3 + 1], z = o[i * 3 + 2], bas = lisse(0.3, -1, y), pli = Math.sin(x * 9 + y * 3) * 0.5 + Math.sin(y * 7 - x * 5) * 0.5;
      // Vidé : étroit en haut, près de sa sortie, plus large en bas, et froissé.
      p.setXYZ(i, x * a * (1 - 0.35 * mou * (1 - bas)), y0 + y * b, z0 + z * e + mou * (0.022 * pli * (1 - Math.abs(z) * 0.4) - 0.03 * bas));
    }
    p.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
  } };
}
/** Rideau : une nappe à boudins tendue de la rive du toit au bas des vitres, qui remonte en pendant une fois vide. */
function rideau(carene: Carene, cote: number, z0: number, z1: number) {
  const NZ = 22, NY = 6, geo = new THREE.PlaneGeometry(1, 1, NZ, NY), p = geo.getAttribute("position") as THREE.BufferAttribute, V = new THREE.Vector3();
  return { geo, former: (g: number) => {
    for (let j = 0, n = 0; j <= NY; j++) for (let i = 0; i <= NZ; i++, n++) {
      const u = i / NZ, k = j / NY, z = melange(z0, z1, u), haut = carene.surDessus(z, 0.42, V).y - 0.075, y = haut - k * melange(0.15, 0.43, g) * (0.94 + 0.06 * Math.cos(u * 19)), x = Math.abs(carene.surFlanc(z, y, V).x);
      const gonfle = Math.sin(Math.PI * k) * (0.45 + 0.55 * Math.abs(Math.sin(u * Math.PI * 5)));
      p.setXYZ(n, cote * Math.max(0.3, x - 0.045 - g * 0.085 * gonfle - (1 - g) * 0.012 * (1 + Math.sin(u * 31)) * k), y, z);
    }
    p.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
  } };
}

export class Airbags {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  partis = 0; private coussins: Coussin[] = []; private ages = new Map<Coussin, number>(); private ou: PlaceAirbags; private parent: THREE.Group;
  constructor(parent: THREE.Group, ou: PlaceAirbags) { this.parent = parent; this.ou = ou; }
  private poser(maille: THREE.Mesh, parent: THREE.Object3D, former: Coussin["former"], rid: boolean, age: number) {
    maille.userData.habitacle = true; maille.castShadow = false; maille.receiveShadow = true; parent.add(maille); const c = { maille, rideau: rid, former }; this.coussins.push(c); this.ages.set(c, age); former(gonflage(age, rid));
  }
  /** Fait partir ces groupes. `age` : depuis combien de temps (s) ; `POSE` pour une voiture retrouvée coussins déjà vides. */
  gonfler(bits: number, age = 0) {
    const neufs = bits & ~this.partis, { posVolant: v, siege, carene, decouvert, volant, passager } = this.ou; this.partis |= bits;
    if (neufs & FRONTAUX) {
      const b = ballon([0.31, 0.3, 0.15, 0, 0.17], [0.2, 0.17, 0.028, -0.15, 0.05]); this.poser(new THREE.Mesh(b.geo, TOILE), volant, b.former, false, age);
      if (passager) { const q = ballon([0.29, 0.25, 0.22, 0.08, 0.1], [0.22, 0.17, 0.03, -0.04, -0.05]), m = new THREE.Mesh(q.geo, TOILE); m.position.set(-v.x, v.y, v.z); this.poser(m, this.parent, q.former, false, age); }
    }
    if (!decouvert) for (const [bit, cote] of [[RIDEAU_G, -1], [RIDEAU_D, 1]] as const) if (neufs & bit) { const r = rideau(carene, cote, v.z + 0.1, siege[1] + 0.75); this.poser(new THREE.Mesh(r.geo, TOILE), this.parent, r.former, true, age); }
  }
  /** Avance de `dt` secondes ; rien à faire une fois la toile retombée. */
  suivre(dt: number) {
    if (!this.ages.size) return; const volant = this.coussins.find((c) => c.maille.parent === this.ou.volant); if (volant) volant.maille.rotation.z = this.ou.volant.children[0].rotation.z;
    for (const [c, a] of this.ages) if (a < POSE) { const b = a + dt; this.ages.set(c, b); c.former(gonflage(b, c.rideau)); }
  }
  retirer() { for (const c of this.coussins) { c.maille.removeFromParent(); c.maille.geometry.dispose(); } this.coussins = []; this.ages.clear(); this.partis = 0; }
}
