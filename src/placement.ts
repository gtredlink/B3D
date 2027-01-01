// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Place des objets dans le monde, avant chaque image. three.js recompose et remultiplie les matrices de toute la scène à chaque fois,
 * décor fixe et objets cachés compris ; ici, seul ce qui a bougé depuis l'image précédente est recalculé. Le résultat est le même.
 */
import * as THREE from "three";

/** Dernière place connue d'un objet : position, quaternion, échelle, le parent sous lequel elle a été calculée et la révision de ce parent. `rev` change dès que l'objet bouge dans le monde. */
interface Vu { p: Float64Array; parent: THREE.Object3D | null; rev: number; revParent: number }
type Suivi = THREE.Object3D & { vuPlace?: Vu };
const commune = THREE.Object3D.prototype.updateMatrixWorld;

/** Met à jour les matrices de `racine` et de tout ce qui y est visible. Un objet caché n'est repris qu'à sa réapparition, et seulement si lui ou ses parents ont bougé entre-temps. */
export function placerTout(racine: THREE.Object3D) { placer(racine, 0); }

function placer(o: Suivi, revParent: number) {
  if (!o.visible) return;
  // Caméras, sources à cibles propres, peaux : elles ont leur propre calcul.
  if (o.updateMatrixWorld !== commune) { o.updateMatrixWorld(true); return; }
  let v = o.vuPlace, force = false; const P = o.position, q = o.quaternion, s = o.scale;
  if (!v) { v = o.vuPlace = { p: new Float64Array(10), parent: null, rev: 0, revParent: -1 }; }
  const p = v.p;
  if (v.revParent !== revParent || v.parent !== o.parent || !o.matrixAutoUpdate || o.matrixWorldNeedsUpdate) force = true;
  if (force || p[0] !== P.x || p[1] !== P.y || p[2] !== P.z || p[3] !== q.x || p[4] !== q.y || p[5] !== q.z || p[6] !== q.w || p[7] !== s.x || p[8] !== s.y || p[9] !== s.z) {
    if (o.matrixAutoUpdate) { o.updateMatrix(); p[0] = P.x; p[1] = P.y; p[2] = P.z; p[3] = q.x; p[4] = q.y; p[5] = q.z; p[6] = q.w; p[7] = s.x; p[8] = s.y; p[9] = s.z; }
    if (o.matrixWorldAutoUpdate) { if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix); }
    v.parent = o.parent; v.revParent = revParent; v.rev++; o.matrixWorldNeedsUpdate = false;
  }
  const l = o.children; for (let i = 0; i < l.length; i++) placer(l[i], v.rev);
}
