// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Matières dédoublées pour la carte graphique. three.js garde un seul programme en place par matière : une vitre dessinée dos puis face, ou la
 * matière d'ombre commune aux objets simples et répétés, lui font chercher le bon programme à chaque dessin. Ici chaque usage a sa variante,
 * qui lit tout le reste dans l'original : même image, sans la recherche.
 */
import * as THREE from "three";

type Usage = "dos" | "face" | "repete" | "repeteTeinte";
const variantes = new WeakMap<THREE.Material, Partial<Record<Usage, THREE.Material>>>();
let rang = 0;
/** Même matière que `m`, propriétés lues en direct, avec son propre programme. */
export function variante(m: THREE.Material, u: Usage): THREE.Material {
  let l = variantes.get(m); if (!l) variantes.set(m, (l = {}));
  const deja = l[u]; if (deja) return deja;
  const v = Object.create(m) as THREE.Material; Object.defineProperty(v, "id", { value: m.id + ++rang / 65536 }); // jamais prise pour l'original
  if (u === "dos" || u === "face") Object.defineProperty(v, "side", { value: u === "dos" ? THREE.BackSide : THREE.FrontSide });
  return (l[u] = v);
}

/** Vitrage transparent vu des deux côtés : l'arrière des vitres d'abord, l'avant ensuite, comme le fait three.js. Ses copies le sont aussi. */
export function deuxFaces<M extends THREE.Material>(m: M): M { m.forceSinglePass = true; m.userData.deuxFaces = true; vitrages.add(m); return m; }
const vitrages = new Set<THREE.Material>();
/** Un petit objet par matière à préparer d'avance : son premier passage à l'image ne fige plus rien. `couleur` : valeurs par sommet. */
export function echantillon(m: THREE.Material, couleur: 3 | 4 = 3, repete = false): THREE.Mesh {
  const g = new THREE.BufferGeometry(), poser = (nom: string, n: number) => g.setAttribute(nom, new THREE.BufferAttribute(new Float32Array(3 * n), n));
  poser("position", 3); poser("normal", 3); poser("uv", 2); poser("color", couleur); poser("aVitreUv", 2); poser("aVitreId", 1);
  const o = repete ? new THREE.InstancedMesh(g, m, 1) : new THREE.Mesh(g, m); o.receiveShadow = true; return o;
}
/** Tous les vitrages du jeu, vus des deux côtés : le premier véhicule croisé, garé ou exposé fige sinon l'image un dixième de seconde. */
export function echantillonsVitrages(): THREE.Object3D[] { return [...vitrages].flatMap((m) => ([3, 4] as const).flatMap((c) => (["dos", "face"] as const).map((f) => echantillon(variante(m, f), c)))); }

/** À faire une fois par moteur de rendu. */
export function dedoubler(gl: THREE.WebGLRenderer) {
  const dessiner = gl.renderBufferDirect.bind(gl);
  gl.renderBufferDirect = (cam, scene, geo, m, o, groupe) => {
    if (m.userData.deuxFaces && m.side === THREE.DoubleSide) { dessiner(cam, scene, geo, variante(m, "dos"), o, groupe); dessiner(cam, scene, geo, variante(m, "face"), o, groupe); return; }
    if ((m as THREE.MeshDepthMaterial).isMeshDepthMaterial && (o as THREE.InstancedMesh).isInstancedMesh) m = variante(m, (o as THREE.InstancedMesh).instanceColor ? "repeteTeinte" : "repete");
    dessiner(cam, scene, geo, m, o, groupe);
  };
}
