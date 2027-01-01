// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Fusion de maillages à matière par sommet (voir motoFormes.ts) : motos de la circulation, conducteur bousculé par un choc. */
import * as THREE from "three";

/** Assemble des maillages posés en une seule géométrie dans le repère du monde, ou dans `repere` ; un maillage articulé est figé dans sa pose. */
export function fondre(l: THREE.Mesh[], dz = 0, repere?: THREE.Matrix4): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], coul: number[] = [], mat: number[] = [], p = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Vector3(), N = new THREE.Matrix3();
  const M = new THREE.Matrix4();
  for (const m of l) {
    M.copy(m.matrixWorld); if (repere) M.premultiply(repere);
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, P = g.getAttribute("position"), Q = g.getAttribute("normal"), C = g.getAttribute("color"), A = g.getAttribute("aMat");
    const os = m instanceof THREE.SkinnedMesh ? m : null; N.getNormalMatrix(M);
    if (os) { os.geometry = g; os.skeleton.update(); }
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i); n.fromBufferAttribute(Q, i);
      if (os) { q.copy(p).addScaledVector(n, 0.01); os.applyBoneTransform(i, p); os.applyBoneTransform(i, q); n.copy(q).sub(p).normalize(); }
      p.applyMatrix4(M); n.applyMatrix3(N).normalize();
      pos.push(p.x, p.y, p.z - dz); nor.push(n.x, n.y, n.z);
      if (C) coul.push(C.getX(i), C.getY(i), C.getZ(i)); else coul.push(0.05, 0.05, 0.05);
      if (A) mat.push(A.getX(i), A.getY(i), A.getZ(i), A.getW(i)); else mat.push(0.6, 0, 0, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(coul, 3)); g.setAttribute("aMat", new THREE.Float32BufferAttribute(mat, 4));
  g.userData.partage = true;
  return g;
}
