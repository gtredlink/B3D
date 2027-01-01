// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Porte d'immeuble de l'appartement du joueur : posée contre la façade, avec son auvent, sa lampe et son numéro. */
import * as THREE from "three";
import type { Logement } from "./logements.ts";

export function modelerPorte(l: Logement, sol: number): THREE.Group {
  const g = new THREE.Group(), p = l.porte!, mat = (color: number, plus: object = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...plus });
  const boite = (m: THREE.Material, w: number, h: number, e: number, x: number, y: number, z: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, e), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  // +z local : vers la rue.
  const pierre = mat(0xb9ab93), bois = mat(0x4a5d4c), metal = mat(0x2a2d31, { metalness: 0.5, roughness: 0.5 });
  boite(pierre, 1.9, 2.75, 0.3, 0, 1.37, 0); boite(bois, 1.25, 2.3, 0.1, 0, 1.17, 0.16); boite(mat(0x26323a, { roughness: 0.25 }), 0.8, 0.7, 0.04, 0, 1.75, 0.21); boite(mat(0x6d7f68), 0.8, 0.75, 0.04, 0, 0.65, 0.21); boite(metal, 0.06, 0.2, 0.08, 0.5, 1.1, 0.23);
  boite(pierre, 1.7, 0.12, 0.6, 0, 0.06, 0.3); const a = boite(mat(0x8a4b3a), 2.1, 0.07, 0.95, 0, 2.86, 0.5); a.rotation.x = 0.16;
  boite(mat(0xffe2a8, { emissive: 0xffc870, emissiveIntensity: 0.9 }), 0.16, 0.2, 0.14, 0.78, 2.45, 0.24); boite(metal, 0.42, 0.55, 0.06, -0.76, 1.45, 0.17);
  g.position.set(p.x, sol, p.z); g.rotation.y = p.cap; return g;
}
