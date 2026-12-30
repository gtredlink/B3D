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
export function deuxFaces<M extends THREE.Material>(m: M): M { m.forceSinglePass = true; m.userData.deuxFaces = true; return m; }

/** À faire une fois par moteur de rendu. */
export function dedoubler(gl: THREE.WebGLRenderer) {
  const dessiner = gl.renderBufferDirect.bind(gl);
  gl.renderBufferDirect = (cam, scene, geo, m, o, groupe) => {
    if (m.userData.deuxFaces && m.side === THREE.DoubleSide) { dessiner(cam, scene, geo, variante(m, "dos"), o, groupe); dessiner(cam, scene, geo, variante(m, "face"), o, groupe); return; }
    if ((m as THREE.MeshDepthMaterial).isMeshDepthMaterial && (o as THREE.InstancedMesh).isInstancedMesh) m = variante(m, (o as THREE.InstancedMesh).instanceColor ? "repeteTeinte" : "repete");
    dessiner(cam, scene, geo, m, o, groupe);
  };
}
