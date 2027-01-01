// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Contrôle hors écran de l'ombre portée d'un modèle : aire (m²) des trous enfermés dans son contour, le soleil venant de `sud` et `est`. Suit les règles de three.js pour les faces retenues. */
import * as THREE from "three";
export function trouOmbre(racine: THREE.Object3D, est = 0.25, sud = 0.3, pas = 0.04, plancher?: { larg: number; long: number; y: number; z0?: number }): number {
  const g = masqueOmbre(racine, est, sud, pas), n = Math.ceil(16 / pas);
  // Plancher plein : tout le rectangle, projeté depuis sa hauteur, doit être à l'ombre.
  if (plancher) { const { larg, long, y, z0 = 0 } = plancher; let vide = 0; for (let x = -larg / 2; x <= larg / 2; x += pas) for (let z = -long / 2; z <= long / 2; z += pas) if (g[Math.round((z + z0 - y * sud + 8) / pas) * n + Math.round((x - y * est + 8) / pas)] !== 1) vide++; return vide * pas * pas; }
  const pile = [0]; g[0] = 2; while (pile.length) { const k = pile.pop()!, x = k % n; for (const q of [x > 0 ? k - 1 : -1, x < n - 1 ? k + 1 : -1, k - n, k + n]) if (q >= 0 && q < n * n && !g[q]) { g[q] = 2; pile.push(q); } }
  let vide = 0; for (const q of g) if (!q) vide++; return vide * pas * pas;
}
/** Ombre portée au sol, vue de dessus : 1 à l'ombre, 0 au soleil, un point tous les `pas` mètres sur 16 m de côté. `retenir` : maillages à compter ; `deuxFaces` : silhouette vraie, toutes faces comptées. */
export function masqueOmbre(racine: THREE.Object3D, est: number, sud: number, pas: number, retenir: (m: THREE.Mesh) => boolean = (m) => m.castShadow, deuxFaces = false): Uint8Array {
  racine.updateMatrixWorld(true); const n = Math.ceil(16 / pas), g = new Uint8Array(n * n), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), vue = new THREE.Vector3(est, 1, sud).normalize(), nm = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  racine.traverseVisible((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || !retenir(m)) return; const mats = Array.isArray(m.material) ? m.material : [m.material], geo = m.geometry, p = geo.getAttribute("position"), ix = geo.index, total = ix ? ix.count : p.count, groupes = Array.isArray(m.material) ? geo.groups : [{ start: 0, count: total, materialIndex: 0 }];
    for (const q of groupes) {
      const mat = (m.customDepthMaterial ?? mats[q.materialIndex ?? 0]) as THREE.Material; if (!mat || !mats[q.materialIndex ?? 0].visible) continue; const src = mats[q.materialIndex ?? 0], cote = m.customDepthMaterial ? src.shadowSide ?? (src.side === THREE.FrontSide ? THREE.BackSide : src.side === THREE.BackSide ? THREE.FrontSide : THREE.DoubleSide) : src.shadowSide ?? (src.side === THREE.FrontSide ? THREE.BackSide : src.side === THREE.BackSide ? THREE.FrontSide : THREE.DoubleSide), det = Math.sign(m.matrixWorld.determinant()) || 1;
      const fin = Math.min(total, q.start + q.count, geo.drawRange.start + geo.drawRange.count);
      for (let i = Math.max(q.start, geo.drawRange.start); i + 2 < fin; i += 3) {
        const at = (k: number) => (ix ? ix.getX(k) : k); a.fromBufferAttribute(p, at(i)).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(p, at(i + 1)).applyMatrix4(m.matrixWorld); c.fromBufferAttribute(p, at(i + 2)).applyMatrix4(m.matrixWorld);
        const face = nm.crossVectors(u.subVectors(b, a), v.subVectors(c, a)).dot(vue) * det; if (!deuxFaces && cote !== THREE.DoubleSide && (cote === THREE.FrontSide ? face <= 0 : face >= 0)) continue;
        const X = [a, b, c].map((q) => (q.x - q.y * est + 8) / pas), Z = [a, b, c].map((q) => (q.z - q.y * sud + 8) / pas), d = (X[1] - X[0]) * (Z[2] - Z[0]) - (X[2] - X[0]) * (Z[1] - Z[0]); if (Math.abs(d) < 1e-9) continue;
        for (let y = Math.max(0, Math.floor(Math.min(...Z))); y <= Math.min(n - 1, Math.ceil(Math.max(...Z))); y++) for (let x = Math.max(0, Math.floor(Math.min(...X))); x <= Math.min(n - 1, Math.ceil(Math.max(...X))); x++) {
          const s = ((x - X[0]) * (Z[2] - Z[0]) - (X[2] - X[0]) * (y - Z[0])) / d, t = ((X[1] - X[0]) * (y - Z[0]) - (x - X[0]) * (Z[1] - Z[0])) / d; if (s >= -1e-3 && t >= -1e-3 && s + t <= 1.001) g[y * n + x] = 1;
        }
      }
    }
  });
  return g;
}
/** Écarts entre deux ombres : distance moyenne de contour et plus grand débord, en mètres. */
export function ecartOmbres(a: Uint8Array, b: Uint8Array, pas: number): { moyen: number; pire: number } {
  const n = Math.sqrt(a.length); let bord = 0, faux = 0;
  for (let k = n; k < a.length - n; k++) { if (a[k] && !(a[k - 1] && a[k + 1] && a[k - n] && a[k + n])) bord++; if (a[k] !== b[k]) faux++; }
  // Débord : on rogne la différence, couche après couche, jusqu'à ce qu'il n'en reste rien.
  const reste = (x: Uint8Array, y: Uint8Array) => { let l: number[] = []; for (let k = 0; k < x.length; k++) if (x[k] && !y[k]) l.push(k); let vus = new Set(l), e = 0; while (l.length) { const s = l.filter((k) => vus.has(k - 1) && vus.has(k + 1) && vus.has(k - n) && vus.has(k + n)); vus = new Set(s); l = s; e++; } return e; };
  return { moyen: (faux / Math.max(1, bord)) * pas, pire: Math.max(reste(a, b), reste(b, a)) * 2 * pas };
}
/** Bouche les trous d'une ombre : ne reste que son contour. */
export function combler(g: Uint8Array): Uint8Array {
  const n = Math.sqrt(g.length), r = new Uint8Array(g.length).fill(1), pile = [0]; r[0] = 0;
  while (pile.length) { const k = pile.pop()!, x = k % n; for (const q of [x > 0 ? k - 1 : -1, x < n - 1 ? k + 1 : -1, k - n, k + n]) if (q >= 0 && q < g.length && r[q] && !g[q]) { r[q] = 0; pile.push(q); } }
  return r;
}
