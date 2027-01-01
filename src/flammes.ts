// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Flammes d'échappement : une langue bleue à la base, orange au bout, et un halo ; chaque détonation dure moins d'un dixième de seconde.
 * La nuit, l'éclat déborde : lueur large autour des tubes, reflet sur la face arrière et tache chaude sur la route. Tout est peint en additif :
 * aucune vraie lampe, donc aucun coût quand rien ne brûle.
 */
import * as THREE from "three";

/** Bout d'un tube d'échappement, noté par qui le dessine : son centre, l'axe du tube et le rayon de son ouverture. La flamme en part, à sa taille. */
export class Bouche extends THREE.Vector3 {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  axe: THREE.Vector3; rayon: number;
  constructor(x = 0, y = 0, z = 0, rayon = 0.03, axe: THREE.Vector3 = new THREE.Vector3(0, 0, 1)) { super(x, y, z); this.rayon = rayon; this.axe = axe.clone().normalize(); }
}
/** Écarte les doublons et les silencieux intermédiaires : un tube dont un autre prend la suite dans son axe ne débouche pas à l'air libre. */
export const sortiesLibres = (l: readonly Bouche[]) => l.filter((q, i) => l.findIndex((r) => r.distanceTo(q) < 0.02) === i && !l.some((r) => {
  const d = new THREE.Vector3().subVectors(r, q), t = d.dot(q.axe); return t > 0.05 && t < 0.7 && d.addScaledVector(q.axe, -t).length() < 0.07;
}));

const MATIERE = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, toneMapped: false });
/** Fuseau effilé vers +z, base à l'origine, longueur 1. */
function langue(rayon: number, teintes: readonly (readonly [number, number])[]): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry([[0.55, 0], [1, 0.16], [0.85, 0.4], [0.42, 0.75], [0, 1]].map(([r, y]) => new THREE.Vector2(r * rayon, y)), 8).rotateX(Math.PI / 2), p = g.getAttribute("position"), col = new Float32Array(p.count * 3), a = new THREE.Color(), b = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i); let k = 0; while (k < teintes.length - 2 && z > teintes[k + 1][0]) k++;
    a.set(teintes[k][1]).lerp(b.set(teintes[k + 1][1]), Math.min(1, Math.max(0, (z - teintes[k][0]) / (teintes[k + 1][0] - teintes[k][0])))).toArray(col, i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return g;
}
/** Disque lumineux fondu du centre vers le bord, sans arête visible. */
function eclat(rayon: number, teinte: number): THREE.BufferGeometry {
  const g = new THREE.RingGeometry(0.001, rayon, 28, 7), p = g.getAttribute("position"), c = new Float32Array(p.count * 3), t = new THREE.Color(teinte);
  for (let i = 0; i < p.count; i++) { const k = Math.max(0, 1 - Math.hypot(p.getX(i), p.getY(i)) / rayon) ** 2.2; c.set([t.r * k, t.g * k, t.b * k], i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3)); return g;
}
let dedansNuit: THREE.BufferGeometry | null = null, sol: THREE.BufferGeometry | null = null;
let dehors: THREE.BufferGeometry | null = null, dedans: THREE.BufferGeometry | null = null, lueur: THREE.BufferGeometry | null = null;

const ARRIERE = new THREE.Vector3(0, 0, 1);
export class FlammesEchappement {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  racine = new THREE.Group(); readonly sorties: readonly Bouche[];
  /** Éclat de nuit : [autour des tubes, sur la route], une matière par voiture pour doser sa force. */
  private nuit: { matiere: THREE.MeshBasicMaterial; lueur: THREE.Mesh; route: THREE.Mesh };
  private feu = 0; private echelle: number;
  /** Où accrocher les flammes à la première détonation : un modèle qui n'en crache pas encore n'a rien de plus à porter. */
  private hote: THREE.Object3D | null;
  private jets: { groupe: THREE.Group; large: number; vie: number; duree: number; long: number }[] = [];
  /** @param echelle taille des flammes : 1 pour une voiture, moins pour une moto, dont l'éclat ne se peint pas au sol puisqu'elle penche. */
  constructor(sorties: readonly Bouche[], echelle = 1, hote: THREE.Object3D | null = null) {
    this.echelle = echelle; this.hote = hote; this.sorties = sorties;
    dehors ??= langue(0.05, [[0, 0x2a4cff], [0.3, 0xff7a1e], [0.7, 0xd23a08], [1, 0x000000]]);
    dedans ??= langue(0.026, [[0, 0x9fc0ff], [0.35, 0xffe2a0], [1, 0x401000]]);
    if (!lueur) {
      lueur = new THREE.CircleGeometry(0.2, 16); const n = lueur.getAttribute("position").count, c = new Float32Array(n * 3); c.set([0.34, 0.13, 0.03]);
      lueur.setAttribute("color", new THREE.BufferAttribute(c, 3));
    }
    for (const s of sorties) {
      const groupe = new THREE.Group(), halo = new THREE.Mesh(lueur, MATIERE); halo.position.z = 0.03;
      groupe.add(new THREE.Mesh(dehors, MATIERE), new THREE.Mesh(dedans, MATIERE), halo);
      groupe.position.copy(s); groupe.quaternion.setFromUnitVectors(ARRIERE, s.axe); groupe.visible = false; this.racine.add(groupe);
      this.jets.push({ groupe, large: s.rayon / 0.05, vie: 0, duree: 1, long: 0 });
    }
    dedansNuit ??= eclat(0.95, 0xff8a34); sol ??= eclat(1.7, 0x8a3a10).rotateX(-Math.PI / 2);
    const matiere = MATIERE.clone(), c = sorties.reduce((t, q) => t.add(q), new THREE.Vector3()).divideScalar(sorties.length), lueur2 = new THREE.Mesh(dedansNuit, matiere), route = new THREE.Mesh(sol, matiere);
    // Le disque reste au-dessus de la route : il la couperait d'un trait net.
    const yL = Math.max(c.y + 0.12, 0.42); lueur2.position.set(c.x, yL, c.z + 0.05); lueur2.scale.set(0.8 + Math.max(...sorties.map((q) => Math.abs(q.x - c.x))), (yL - 0.03) / 0.95, 1).multiplyScalar(echelle < 1 ? 0.45 : 1); route.position.set(c.x, 0.035, c.z + 0.6); route.scale.set(0.8, 1, 1);
    lueur2.visible = route.visible = false; this.racine.add(lueur2, route); this.nuit = { matiere, lueur: lueur2, route };
  }
  /** Une détonation : une ou plusieurs sorties crachent, d'autant plus loin qu'elle est forte. */
  cracher(force: number) {
    if (this.hote) { this.hote.add(this.racine); this.hote = null; }
    this.feu = Math.max(this.feu, 0.2 + 0.8 * force);
    const seule = force < 0.5 ? Math.floor(Math.random() * this.jets.length) : -1;
    this.jets.forEach((j, i) => { if (seule < 0 || seule === i) { j.duree = j.vie = 0.06 + 0.05 * force; j.long = this.echelle * (0.16 + 0.42 * force) * (0.75 + Math.random() * 0.5); } });
  }
  /** @param nuit 0 en plein jour, 1 en pleine nuit. */
  avancer(dt: number, nuit = 0) {
    // La lueur s'éteint un peu après la flamme : l'œil garde l'éclat.
    const e = this.feu * nuit; this.nuit.lueur.visible = e > 0.02; this.nuit.route.visible = e > 0.02 && this.echelle === 1;
    if (e > 0.02) this.nuit.matiere.color.setScalar(e * (0.85 + Math.random() * 0.3));
    this.feu = Math.max(0, this.feu - dt * (2.5 + 9 * this.feu));
    for (const j of this.jets) {
      const g = j.groupe; g.visible = j.vie > 0; if (!g.visible) continue;
      const k = j.vie / j.duree, e = Math.sin(Math.PI * Math.min(1, 0.25 + 0.75 * k));
      const [d, i, h] = g.children, w = j.large; d.rotation.z = i.rotation.z = Math.random() * 6;
      d.scale.set(w * (0.8 + 0.35 * e), w * (0.8 + 0.35 * e), j.long * (0.5 + 0.5 * e)); i.scale.set(w, w, j.long * 0.6 * e + 0.02); h.scale.setScalar((0.35 + j.long * 1.4 * e) * this.echelle);
      j.vie -= dt;
    }
  }
}
