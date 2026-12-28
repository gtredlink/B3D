/** Petits outils de modélisation : tout est assemblé en un seul maillage à couleurs par sommet. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const toon = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ roughness: 0.56, metalness: 0.14, ...o });
const MATIERE = toon({ vertexColors: true });

export type P3 = [number, number, number];

export class Atelier {
  private parts: THREE.BufferGeometry[] = [];

  ajouter(g: THREE.BufferGeometry, couleur: number, m?: THREE.Matrix4) {
    let h = g.index ? g.toNonIndexed() : g;
    if (m) h = h.applyMatrix4(m);
    const n = h.getAttribute("position").count, c = new THREE.Color(couleur), t = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(t, i * 3);
    const net = new THREE.BufferGeometry();
    net.setAttribute("position", h.getAttribute("position"));
    net.setAttribute("normal", h.getAttribute("normal"));
    net.setAttribute("color", new THREE.BufferAttribute(t, 3));
    this.parts.push(net);
    return this;
  }
  boite(t: P3, p: P3, couleur: number, r: P3 = [0, 0, 0]) {
    return this.ajouter(new THREE.BoxGeometry(...t), couleur, place(p, r));
  }
  /** Boîte aux arêtes arrondies : sellerie, garnitures. */
  galet(t: P3, p: P3, couleur: number, r: P3 = [0, 0, 0], rayon = 0.03) {
    return this.ajouter(new RoundedBoxGeometry(...t, 2, Math.min(rayon, Math.min(...t) * 0.48)), couleur, place(p, r));
  }
  bille(r: number, p: P3, couleur: number, e: P3 = [1, 1, 1], rot: P3 = [0, 0, 0]) {
    return this.ajouter(new THREE.SphereGeometry(r, 14, 10), couleur, place(p, rot, e));
  }
  tube(a: P3, b: P3, r: number, couleur: number, r2 = r, cotes = 8) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), l = va.distanceTo(vb);
    const m = new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(HAUT, vb.clone().sub(va).normalize()), UN);
    return this.ajouter(new THREE.CylinderGeometry(r2, r, l, cotes), couleur, m);
  }
  courbe(pts: P3[], r: number, couleur: number, seg = 20) {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    return this.ajouter(new THREE.TubeGeometry(c, seg, r, 8), couleur);
  }
  /** Disque ou tambour d'axe X. */
  rouleau(r: number, l: number, p: P3, couleur: number, cotes = 24) {
    return this.ajouter(new THREE.CylinderGeometry(r, r, l, cotes), couleur, place(p, [0, 0, Math.PI / 2]));
  }
  tore(r: number, t: number, p: P3, couleur: number, cotes = 32) {
    return this.ajouter(new THREE.TorusGeometry(r, t, 8, cotes), couleur, place(p, [0, Math.PI / 2, 0]));
  }
  /** Volume tendu entre des sections successives : z, y du centre, demi-largeur, demi-hauteur, carré (2 = ovale, 5 = presque carré). */
  carene(sections: [number, number, number, number, number][], couleur: number) {
    const n = 16, pos: number[] = [], idx: number[] = [];
    for (const [z, y, w, h, e] of sections) for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(w * Math.sign(c) * Math.abs(c) ** (2 / e), y + h * Math.sign(s) * Math.abs(s) ** (2 / e), z);
    }
    for (let k = 0; k < sections.length - 1; k++) for (let i = 0; i < n; i++) {
      const a = k * n + i, b = k * n + ((i + 1) % n);
      idx.push(a, b, a + n, b, b + n, a + n);
    }
    for (const [k, sens] of [[0, 1], [sections.length - 1, -1]]) {
      const c = pos.length / 3; pos.push(0, sections[k][1], sections[k][0]);
      for (let i = 0; i < n; i++) {
        const a = k * n + i, b = k * n + ((i + 1) % n);
        if (sens > 0) idx.push(c, b, a); else idx.push(c, a, b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return this.ajouter(g, couleur);
  }
  get vide() { return !this.parts.length; }
  geometrie() { return mergeGeometries(this.parts)!; }
  maillage() {
    const m = new THREE.Mesh(this.geometrie(), MATIERE);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

const HAUT = new THREE.Vector3(0, 1, 0), UN = new THREE.Vector3(1, 1, 1);
export const place = (p: P3, r: P3 = [0, 0, 0], e: P3 = [1, 1, 1]) => new THREE.Matrix4().compose(
  new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...e));

/** Étire un membre (maillage de hauteur 1 centré) entre deux points. */
export function tendre(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) {
  const d = b.clone().sub(a), l = d.length();
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(HAUT, d.divideScalar(l));
  m.scale.set(1, l, 1);
}
