// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Petits outils de modélisation : tout est assemblé en un seul maillage à couleurs par sommet. */
import * as THREE from "three";
import { type Etapes, finir } from "./cadence.ts";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const toon = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ roughness: 0.56, metalness: 0.14, ...o });
const MATIERE = toon({ vertexColors: true });

export type P3 = [number, number, number];

export class Atelier {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  protected parts: THREE.BufferGeometry[] = [];
  /** Sommets déjà posés : repère d'une pièce dans la géométrie fusionnée. */
  sommets = 0;

  ajouter(g: THREE.BufferGeometry, couleur: number, m?: THREE.Matrix4) {
    let h = g.index ? g.toNonIndexed() : g;
    if (m) h = h.applyMatrix4(m);
    const n = h.getAttribute("position").count, c = new THREE.Color(couleur), t = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(t, i * 3);
    const net = new THREE.BufferGeometry();
    net.setAttribute("position", h.getAttribute("position"));
    net.setAttribute("normal", h.getAttribute("normal"));
    net.setAttribute("color", new THREE.BufferAttribute(t, 3));
    this.parts.push(net); this.sommets += n;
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
  /** Null (malgré le type) si rien n'a été ajouté : une tuile de lieu réel peut n'avoir ni pont ni trottoir. */
  geometrie() { return this.parts.length ? mergeGeometries(this.parts)! : (null as unknown as THREE.BufferGeometry); }
  maillage() {
    const m = new THREE.Mesh(this.geometrie(), MATIERE);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

/** Atelier dont les pièces ne sont bâties qu'à la fin, quelques-unes par étape : un gros ouvrage ne fait sauter aucune image. */
export class AtelierEtale extends Atelier {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private file: (() => void)[] = []; private direct = false;
  private differer(f: () => void) { if (this.direct) f(); else this.file.push(f); return this; }
  override ajouter(g: THREE.BufferGeometry, couleur: number, m?: THREE.Matrix4) { const M = this.direct ? m : m?.clone(); return this.differer(() => super.ajouter(g, couleur, M)); }
  /** Comme `ajouter`, la pièce elle-même n'étant créée qu'à la fin. */
  ajouterTard(faire: () => THREE.BufferGeometry, couleur: number, m?: THREE.Matrix4) { return this.differer(() => super.ajouter(faire(), couleur, m)); }
  override boite(...a: Parameters<Atelier["boite"]>) { return this.differer(() => super.boite(...a)); }
  override galet(...a: Parameters<Atelier["galet"]>) { return this.differer(() => super.galet(...a)); }
  override bille(...a: Parameters<Atelier["bille"]>) { return this.differer(() => super.bille(...a)); }
  override tube(...a: Parameters<Atelier["tube"]>) { return this.differer(() => super.tube(...a)); }
  override courbe(...a: Parameters<Atelier["courbe"]>) { return this.differer(() => super.courbe(...a)); }
  override rouleau(...a: Parameters<Atelier["rouleau"]>) { return this.differer(() => super.rouleau(...a)); }
  override get vide() { return !this.file.length && super.vide; }
  override geometrie() { return finir(this.fondre()); }
  /** `maillage`, par étapes. */
  *monter(): Etapes<THREE.Mesh> { const m = new THREE.Mesh(yield* this.fondre(), MATIERE); m.castShadow = m.receiveShadow = true; return m; }
  /** Bâtit les pièces puis les fond en une géométrie : la même que `Atelier.geometrie`. */
  *fondre(): Etapes<THREE.BufferGeometry> {
    this.direct = true; let k = 0; for (const f of this.file) { f(); yield; } this.file = []; this.direct = false;
    const g = new THREE.BufferGeometry(), n = this.sommets; if (!this.parts.length) return g;
    for (const nom of ["position", "normal", "color"]) {
      const t = new Float32Array(n * 3); let d = 0; k = 0; yield;
      for (const p of this.parts) { const a = p.getAttribute(nom).array as Float32Array; t.set(a, d); d += a.length; if (++k % 60 === 0) yield; }
      g.setAttribute(nom, new THREE.BufferAttribute(t, 3));
    }
    yield; g.computeBoundingSphere(); return g;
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

/** Image collée à quelques millimètres d'un caisson : tirée vers l'œil, sinon les deux surfaces se disputent les mêmes pixels au-delà de 150 m et l'enseigne scintille. */
export const enseigne = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });

/** Patte commune à tous les personnages (passants, pilotes, conducteurs) : des facettes visibles, adoucies de moitié par l'arrondi du volume. */
export function facetter<M extends THREE.MeshStandardMaterial>(m: M, part = 0.6): M {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey();
  m.onBeforeCompile = function (this: THREE.Material, s, r) {
    avant.call(this, s, r);
    s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>\n#ifndef FLAT_SHADED\nvec3 facette = normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) );\nnormal = normalize( mix( normal, facette, ${part.toFixed(2)} ) ); nonPerturbedNormal = normal;\n#endif`);
  };
  m.customProgramCacheKey = () => `${cle}|facettes${part}`; return m;
}
