// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Contrôles géométriques communs aux voitures et aux motos, partagés par `outils/vehicules.ts` et les tests. */
import * as THREE from "three";

export interface Flottant { taille: number; x: number; y: number; z: number }

/**
 * Morceaux qui ne touchent rien : toutes les surfaces visibles sont échantillonnées dans une grille, les cases voisines sont réunies,
 * et tout ce qui reste à l'écart du plus gros ensemble est rendu (cotes en mètres, z négatif vers l'avant).
 */
export function flottants(racine: THREE.Object3D, maille = 0.03): Flottant[] {
  racine.updateMatrixWorld(true);
  const cases = new Map<number, number>(), pere: number[] = [], bornes: number[][] = [], N = 1024, v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const cle = (i: number, j: number, k: number) => ((i + 512) * N + (j + 512)) * N + (k + 512);
  const noter = (x: number, y: number, z: number) => {
    const c = cle(Math.floor(x / maille), Math.floor(y / maille), Math.floor(z / maille));
    let n = cases.get(c);
    if (n === undefined) { cases.set(c, (n = pere.length)); pere.push(n); bornes.push([x, y, z, x, y, z]); }
    const b = bornes[n];
    b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], x); b[4] = Math.max(b[4], y); b[5] = Math.max(b[5], z);
  };
  racine.traverseVisible((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.Material;
    if (mat.blending === THREE.AdditiveBlending || mat.side === THREE.BackSide) return;
    const p = mesh.geometry.getAttribute("position"), ix = mesh.geometry.index, n = ix ? ix.count : p.count;
    for (let t = 0; t + 2 < n; t += 3) {
      for (let s = 0; s < 3; s++) v[s].fromBufferAttribute(p, ix ? ix.getX(t + s) : t + s).applyMatrix4(mesh.matrixWorld);
      const [a, b, c] = v, q = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (maille * 0.8)));
      if (q > 200) continue;
      for (let i = 0; i <= q; i++) for (let j = 0; j <= q - i; j++) { const u = i / q, w = j / q, r = 1 - u - w; noter(a.x * r + b.x * u + c.x * w, a.y * r + b.y * u + c.y * w, a.z * r + b.z * u + c.z * w); }
    }
  });
  const tete = (n: number) => { while (pere[n] !== n) n = pere[n] = pere[pere[n]]; return n; };
  for (const [c, n] of cases) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const w = cases.get(c + (i * N + j) * N + k); if (w !== undefined) pere[tete(w)] = tete(n); }
  const lots = new Map<number, number[]>(), nb = new Map<number, number>();
  for (let n = 0; n < pere.length; n++) { const t = tete(n), b = bornes[n], g = lots.get(t); nb.set(t, (nb.get(t) ?? 0) + 1); if (!g) lots.set(t, [...b]); else for (let k = 0; k < 3; k++) { g[k] = Math.min(g[k], b[k]); g[k + 3] = Math.max(g[k + 3], b[k + 3]); } }
  const gros = [...nb].sort((a, b) => b[1] - a[1])[0]?.[0];
  return [...lots].filter(([t]) => t !== gros).map(([, b]) => ({ taille: Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]), x: (b[0] + b[3]) / 2, y: (b[1] + b[4]) / 2, z: (b[2] + b[5]) / 2 })).filter((f) => f.taille > 0.015).sort((a, b) => b.taille - a.taille);
}
