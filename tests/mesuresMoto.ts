// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Mesures de silhouette d'une moto, prises sur la géométrie construite : garde-boue avant, assise du réservoir, jour sous le réservoir. */
import * as THREE from "three";
import type { FicheMoto } from "../src/motos.ts";
import type { ModeleMoto } from "../src/modeleMoto.ts";
import { gabarit } from "../src/motoGabarit.ts";

/** Triangles d'un groupe en coordonnées de la caisse, verres et pilote exclus. */
function triangles(racine: THREE.Object3D, caisse: THREE.Object3D, voir: (t: THREE.Vector3[], de: THREE.Mesh) => void, saute: (m: THREE.Object3D) => boolean) {
  const inv = caisse.matrixWorld.clone().invert(), M = new THREE.Matrix4(), t = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  racine.traverse((o) => {
    const m = o as THREE.SkinnedMesh; if (!m.isMesh || m.isSkinnedMesh || saute(o) || (m.material as THREE.Material).transparent) return;
    const p = m.geometry.getAttribute("position"), ix = m.geometry.index; M.multiplyMatrices(inv, m.matrixWorld);
    for (let i = 0, n = ix ? ix.count : p.count; i < n; i += 3) { for (let k = 0; k < 3; k++) t[k].fromBufferAttribute(p as THREE.BufferAttribute, ix ? ix.getX(i + k) : i + k).applyMatrix4(M); voir(t, m); }
  });
}
export function mesurerMoto(m: ModeleMoto, f: FicheMoto) {
  const G = gabarit(f), i = m as unknown as { caisse: THREE.Object3D; fourche: THREE.Object3D; bas: THREE.Object3D; pivot: THREE.Object3D; bras: THREE.Object3D; rAv: THREE.Mesh; poignees: THREE.Object3D[] };
  m.racine.updateMatrixWorld(true);
  const axe = i.caisse.worldToLocal(i.rAv.getWorldPosition(new THREE.Vector3()));
  // Garde-boue avant : matière au-dessus du pneu, dans le plan de la roue ; au-dessus de l'axe pour ne pas compter les étriers.
  let gbAvant = 0, gbArriere = 0; const enduro = G.genre === "sm";
  triangles(enduro ? i.fourche : i.bas, i.caisse, (t) => {
    for (const p of t) { const y = p.y - axe.y, z = p.z - axe.z, d = Math.hypot(y, z); if (Math.abs(p.x) > G.lAv * 0.42 || d < G.rAv + 0.004 || d > G.rAv + 0.34 || y < -0.12 || enduro && z > 0.05) continue; const a = Math.atan2(-z, y) * 180 / Math.PI; gbAvant = Math.max(gbAvant, a); gbArriere = Math.max(gbArriere, -a); }
  }, (o) => o === i.rAv);
  // Sommet du réservoir : profil de la caisse dans l'axe, entre la colonne et la selle ; hors du compteur fixe.
  let reservoir = 0; const z0 = G.zPiv + 0.15, z1 = 0.06;
  // Silhouette de profil (mailles de 5 mm) : les trous sont le jour.
  const pas = 0.005, za = G.zPiv + 0.12, zb = 0.12, ya = 0.45, yb = G.hs + 0.05, nz = Math.round((zb - za) / pas), ny = Math.round((yb - ya) / pas), plein = new Uint8Array(nz * ny);
  triangles(i.caisse, i.caisse, (t, de) => {
    if (de.parent === i.caisse) for (const p of t) if (Math.abs(p.x) < 0.045 && p.z > z0 && p.z < z1) reservoir = Math.max(reservoir, p.y);
    const [a, b, c] = t, d = (b.z - a.z) * (c.y - a.y) - (c.z - a.z) * (b.y - a.y); if (Math.abs(d) < 1e-9) return;
    const u0 = Math.max(0, Math.floor((Math.min(a.z, b.z, c.z) - za) / pas)), u1 = Math.min(nz - 1, Math.ceil((Math.max(a.z, b.z, c.z) - za) / pas)), v0 = Math.max(0, Math.floor((Math.min(a.y, b.y, c.y) - ya) / pas)), v1 = Math.min(ny - 1, Math.ceil((Math.max(a.y, b.y, c.y) - ya) / pas));
    for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { const z = za + (u + 0.5) * pas - a.z, y = ya + (v + 0.5) * pas - a.y, s = (z * (c.y - a.y) - y * (c.z - a.z)) / d, r = (y * (b.z - a.z) - z * (b.y - a.y)) / d; if (s >= -0.001 && r >= -0.001 && s + r <= 1.001) plein[v * nz + u] = 1; }
  }, (o) => o === i.rAv);
  let vides = 0; for (const x of plein) if (!x) vides++;
  // Vide sous le réservoir : par colonne, de la première tôle rencontrée en descendant jusqu'à la matière suivante ; médiane sur la moitié avant de la selle.
  const vide: number[] = [];
  for (let u = Math.round((-0.26 - za) / pas); u < Math.round((0.02 - za) / pas); u++) { if (u < 0) continue; let v = ny - 1; while (v >= 0 && !plein[v * nz + u]) v--; while (v >= 0 && plein[v * nz + u]) v--; const h = v; while (v >= 0 && !plein[v * nz + u]) v--; vide.push(h < 0 ? 0 : (h - v) * pas); }
  vide.sort((a, b) => a - b);
  // Guidon en butée : plus courte distance entre les poignées et la caisse, verre exclu.
  let butee = Infinity; const P: THREE.Vector3[] = [], r0 = i.fourche.rotation.y;
  for (const c of [-0.6, 0.6]) { i.fourche.rotation.y = c; i.fourche.updateMatrixWorld(true); for (const q of i.poignees) for (const dx of [-0.05, 0, 0.05]) P.push(i.caisse.worldToLocal(q.localToWorld(new THREE.Vector3(dx, 0, 0)))); }
  i.fourche.rotation.y = r0; i.fourche.updateMatrixWorld(true);
  triangles(i.caisse, i.caisse, (t, de) => { if (de.parent === i.caisse) for (const q of P) for (const p of t) if (p.z > G.zPiv + 0.06) butee = Math.min(butee, p.distanceTo(q)); }, () => false);
  const monde = (o: THREE.Object3D) => i.caisse.worldToLocal(o.getWorldPosition(new THREE.Vector3())).y;
  return { genre: G.genre, gbAvant: Math.round(gbAvant), gbArriere: Math.round(gbArriere), reservoir, selle: G.hs, te: G.hPiv + 0.03, guidon: monde(i.poignees[1]), jour: Math.round(vides * pas * pas * 1e4), vide: vide[vide.length >> 1], butee };
}
