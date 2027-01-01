// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Ce qu'un accident laisse sur la route. À l'échelle réelle : du verre trempé en grains, des éclats de plastique
 * de quelques centimètres, quelques vraies pièces (capot, bouclier, aile, rétroviseur, roue) et des étincelles.
 */
import * as THREE from "three";
import { dansEau, FLOTTEURS } from "./eau.ts";
import { contactRond, contactSegment, heurter, type Contact2D, type Corps } from "./physique/collisions.ts";

type Hauteur = (x: number, z: number) => number;
const alea = (a: number, b: number) => a + Math.random() * (b - a);
const HAUT = new THREE.Vector3(0, 1, 0);

const PEINTURE = () => new THREE.MeshPhysicalMaterial({ roughness: 0.38, metalness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.2, side: THREE.DoubleSide });
const PLASTIQUE = new THREE.MeshStandardMaterial({ color: 0x191b20, roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
const GOMME = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.93, metalness: 0 });
const JANTE = new THREE.MeshStandardMaterial({ color: 0xa9b0ba, roughness: 0.34, metalness: 0.85 });

/** Tôle arrachée : panneau mince, galbé puis plié, jamais une boîte. */
function tole(l: number, L: number, galbe: number, pli: number, froisse: number, graine: number) {
  const g = new THREE.PlaneGeometry(l, L, 14, 14).rotateX(-Math.PI / 2), p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), u = x / l, v = z / L;
    // Bord rogné, puis galbe, pli franc et ondulations qui se resserrent près du pli.
    const bord = 1 - 0.12 * Math.max(0, Math.sin(v * 9 + graine) * Math.abs(u) * 2);
    const y = -galbe * u * u + pli * Math.abs(v - 0.12) + froisse * Math.sin(v * 13 + u * 5 + graine) * Math.exp(-((v - 0.12) ** 2) * 9);
    p.setXYZ(i, x * bord, y, z);
  }
  g.computeVertexNormals();
  return g;
}

/** Bouclier : bandeau continu, cintré vu de dessus, avec un retour en haut et en bas. */
function bouclier(l: number, h: number) {
  const g = new THREE.PlaneGeometry(1, 1, 24, 6), p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i) * 2, v = p.getY(i) * 2;
    p.setXYZ(i, s * l / 2 * (1 - 0.04 * s * s), v * h / 2 * (1 - 0.18 * s * s), 0.34 * s * s * Math.abs(s) + 0.07 * v * v + 0.015 * Math.sin(s * 11));
  }
  g.computeVertexNormals();
  return g;
}

function roueComplete() {
  const g = new THREE.Group();
  const pneu = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.085, 12, 32).scale(1, 1, 1.15).rotateY(Math.PI / 2), GOMME);
  const jante = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.15, 24, 1, true).rotateZ(Math.PI / 2), JANTE);
  g.add(pneu, jante);
  for (let k = 0; k < 5; k++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.19, 0.045).translate(0.045, 0.1, 0), JANTE);
    b.rotation.x = (k / 5) * Math.PI * 2; g.add(b);
  }
  return g;
}

interface Piece {
  objet: THREE.Object3D; peinture: THREE.MeshPhysicalMaterial | null; genre: "plat" | "roue" | "mat"; prete: boolean;
  v: THREE.Vector3; w: THREE.Vector3; vie: number; pose: boolean; hauteur: number; penche: number; enfonce: number;
  /** Masse (kg) et demi-largeur au sol (m) : ce que rencontre un véhicule qui roule dessus. */
  masse: number; rayon: number;
  /** Secondes avant de pouvoir heurter : le temps de quitter la caisse dont elle vient. */
  neuve: number;
  mouille?: boolean;
}
/** Choc d'un véhicule contre une pièce au sol. */
export interface ChocDebris { vn: number; masse: number; x: number; y: number; z: number; nom: string }
/** Masse et rayon de ce qui traîne sur la route. */
const CORPS_DEBRIS: Record<string, [number, number]> = { capot: [16, 0.5], aile: [6, 0.26], bouclier: [7, 0.42], garniture: [1.2, 0.18], retro: [1.5, 0.1], roue: [21, 0.33], moteur: [140, 0.38], coffre: [14, 0.45] };
interface Grain { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; rx: number; ry: number; dr: number; vie: number; pose: boolean }

/** Vrai au-dessus de la mer (surface à y = 0). */
export type Mer = (x: number, z: number) => boolean;
const V = { x: 0, y: 0, z: 0 };
/** Petits éclats instanciés : un seul appel de dessin par famille, quel que soit leur nombre. */
class Nuage {
  mesh: THREE.InstancedMesh;
  private grains: Grain[] = [];
  private k = 0;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private p = new THREE.Vector3(); private s = new THREE.Vector3();
  private rebond: number;
  constructor(scene: THREE.Scene, geo: THREE.BufferGeometry, mat: THREE.Material, n: number, rebond: number) {
    this.rebond = rebond;
    this.mesh = new THREE.InstancedMesh(geo, mat, n); this.mesh.frustumCulled = false; this.mesh.count = n; this.mesh.visible = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.m.makeScale(0, 0, 0);
    for (let i = 0; i < n; i++) { this.mesh.setMatrixAt(i, this.m); this.mesh.setColorAt(i, new THREE.Color(0xffffff)); this.grains.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, rx: 0, ry: 0, dr: 0, vie: 0, pose: false }); }
    scene.add(this.mesh);
  }
  lancer(x: number, y: number, z: number, vx: number, vy: number, vz: number, taille: number, couleur: THREE.Color, vie: number) {
    const i = this.k++ % this.grains.length;
    Object.assign(this.grains[i], { x, y, z, vx, vy, vz, t: taille, rx: alea(0, 6.3), ry: alea(0, 6.3), dr: alea(-14, 14), vie, pose: false });
    this.mesh.setColorAt(i, couleur); if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.mesh.visible = true;
  }
  avancer(dt: number, sol: Hauteur, eau: Mer) {
    if (!this.mesh.visible) return;
    let vivants = 0;
    this.grains.forEach((g, i) => {
      if (g.vie <= 0) return;
      g.vie -= dt; vivants++;
      if (g.pose && g.vie > 1) return;
      if (!g.pose) {
        g.vy -= 9.81 * dt; const f = Math.exp(-0.5 * dt); g.vx *= f; g.vz *= f;
        const noye = g.y < 0 && eau(g.x, g.z); if (noye) { V.x = g.vx; V.y = g.vy; V.z = g.vz; dansEau(V, g.y, FLOTTEURS.eclat, dt); g.vx = V.x; g.vy = V.y; g.vz = V.z; g.dr *= Math.exp(-3 * dt); }
        g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; g.rx += g.dr * dt; g.ry += g.dr * 0.7 * dt;
        const h = sol(g.x, g.z) + g.t * 0.35;
        if (g.y <= h) {
          g.y = h;
          if (g.vy < -0.7 && !noye) { g.vy *= -this.rebond; g.vx *= 0.6; g.vz *= 0.6; g.dr *= 0.6; } else { g.pose = true; g.rx = alea(-0.2, 0.2); }
        }
      }
      const e = g.vie <= 0 ? 0 : Math.min(1, g.vie) * g.t;
      this.m.compose(this.p.set(g.x, g.y, g.z), this.q.setFromEuler(this.e.set(g.rx, g.ry, 0)), this.s.setScalar(e));
      this.mesh.setMatrixAt(i, this.m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (!vivants) this.mesh.visible = false;
  }
  vider() { this.m.makeScale(0, 0, 0); this.grains.forEach((g, i) => { g.vie = 0; this.mesh.setMatrixAt(i, this.m); }); this.mesh.instanceMatrix.needsUpdate = true; this.mesh.visible = false; }
}

/** Étincelles : traits lumineux étirés par leur vitesse, qui rebondissent puis s'éteignent. */
class Etincelles {
  private n: number; private p: Float32Array; private v: Float32Array; private vie: Float32Array; private k = 0; private actif = false;
  private pos: THREE.BufferAttribute; private col: THREE.BufferAttribute; private lignes: THREE.LineSegments;
  constructor(scene: THREE.Scene, n: number) {
    this.n = n; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.vie = new Float32Array(n);
    const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(n * 6), 3); this.col = new THREE.BufferAttribute(new Float32Array(n * 6), 3);
    g.setAttribute("position", this.pos); g.setAttribute("color", this.col);
    this.lignes = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.lignes.frustumCulled = false; this.lignes.visible = false; scene.add(this.lignes);
  }
  lancer(x: number, y: number, z: number, vx: number, vy: number, vz: number, vie: number) {
    const i = this.k++ % this.n, j = i * 3;
    this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz; this.vie[i] = vie;
    this.actif = this.lignes.visible = true;
  }
  avancer(dt: number, sol: Hauteur, eau: Mer) {
    if (!this.actif) return;
    const P = this.pos.array as Float32Array, C = this.col.array as Float32Array; let n = 0;
    for (let i = 0; i < this.n; i++) {
      const j = i * 3, q = i * 6;
      if (this.vie[i] > 0) {
        n++; this.vie[i] -= dt; this.v[j + 1] -= 9.81 * dt;
        for (let a = 0; a < 3; a++) this.p[j + a] += this.v[j + a] * dt;
        if (this.p[j + 1] < 0 && eau(this.p[j], this.p[j + 2])) this.vie[i] = 0; // éteinte
        if (this.v[j + 1] < 0) { const h = sol(this.p[j], this.p[j + 2]) + 0.02; if (this.p[j + 1] < h) { this.p[j + 1] = h; this.v[j + 1] *= -0.45; } }
      }
      const e = Math.max(0, Math.min(1, this.vie[i] * 2.5));
      for (let a = 0; a < 3; a++) { P[q + a] = this.p[j + a]; P[q + 3 + a] = this.p[j + a] - this.v[j + a] * 0.018; }
      C[q] = 1.6 * e; C[q + 1] = 1.05 * e * e; C[q + 2] = 0.45 * e * e * e; C[q + 3] = C[q + 4] = C[q + 5] = 0;
    }
    this.pos.needsUpdate = this.col.needsUpdate = true;
    if (!n) this.actif = this.lignes.visible = false;
  }
  vider() { this.vie.fill(0); this.actif = this.lignes.visible = false; }
}

const MAX_PIECES = 30;
/** Les grandes pièces restent aussi longtemps que les épaves. */
const VIE_PIECE = [90, 120] as const;

export class SystemeDebris {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Une pièce vient de percer la surface de la mer. */
  plouf?: (x: number, z: number, vChute: number, rayon: number) => void;
  /** En qualité « fluide », la moitié des éclats de verre sont émis. */
  fluide = false;
  private scene: THREE.Scene;
  private pool: Piece[] = [];
  private libres: Piece[] = [];
  private curseurs: Record<string, number> = {};
  private familles: Record<string, Piece[]> = {};
  private verre: Nuage; private eclats: Nuage; private feu: Etincelles;
  private c = new THREE.Color(); private n = new THREE.Vector3(); private q = new THREE.Quaternion(); private q2 = new THREE.Quaternion();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    // Verre trempé : grains de 6 à 14 mm, qui accrochent la lumière.
    this.verre = new Nuage(scene, new THREE.OctahedronGeometry(0.5), new THREE.MeshStandardMaterial({ roughness: 0.06, metalness: 0.35, emissive: 0x24343a, transparent: true, opacity: 0.8 }), 420, 0.32);
    // Éclats de plastique et de peinture : triangles minces et cintrés de 2 à 7 cm.
    const eclat = new THREE.CylinderGeometry(0.5, 0.42, 0.06, 5, 1).scale(1, 1, 0.55); eclat.translate(0.08, 0, 0.05);
    this.eclats = new Nuage(scene, eclat, new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1 }), 150, 0.22);
    this.feu = new Etincelles(scene, 260);
    const famille = (nom: string, nb: number, geo: THREE.BufferGeometry, peinte: boolean, hauteur: number) => {
      this.familles[nom] = Array.from({ length: nb }, () => {
        const mat = peinte ? PEINTURE() : PLASTIQUE, m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true;
        return this.piece(m, "plat", hauteur, peinte ? mat as THREE.MeshPhysicalMaterial : null, nom);
      });
    };
    famille("capot", 2, tole(1.25, 0.95, 0.09, 0.5, 0.035, 1), true, 0.05);
    famille("aile", 4, tole(0.42, 0.62, 0.12, 0.28, 0.03, 4), true, 0.05);
    famille("bouclier", 3, bouclier(1.62, 0.42), true, 0.12);
    famille("garniture", 4, tole(0.5, 0.2, 0.05, 0.12, 0.012, 7), false, 0.03);
    famille("retro", 3, new THREE.SphereGeometry(0.1, 16, 10).scale(1.15, 0.75, 0.7), true, 0.07);
    this.familles.roue = Array.from({ length: 5 }, () => this.piece(roueComplete(), "roue", 0.34, null, "roue"));
  }

  private piece(objet: THREE.Object3D, genre: Piece["genre"], hauteur: number, peinture: Piece["peinture"], nom = "aile"): Piece {
    objet.visible = false; this.scene.add(objet);
    const p: Piece = { objet, peinture, genre, prete: true, v: new THREE.Vector3(), w: new THREE.Vector3(), vie: 0, pose: false, hauteur, penche: 0, enfonce: 0, masse: (CORPS_DEBRIS[nom] ?? CORPS_DEBRIS.aile)[0], rayon: (CORPS_DEBRIS[nom] ?? CORPS_DEBRIS.aile)[1], neuve: 0 };
    this.pool.push(p);
    return p;
  }

  private jeter(nom: string, x: number, y: number, z: number, vx: number, vy: number, vz: number, couleur: number) {
    const f = this.familles[nom], i = (this.curseurs[nom] = ((this.curseurs[nom] ?? -1) + 1) % f.length), p = f[i];
    p.peinture?.color.setHex(couleur);
    this.partir(p, x, y, z, vx, vy, vz);
  }
  private partir(p: Piece, x: number, y: number, z: number, vx: number, vy: number, vz: number) {
    p.objet.position.set(x, y, z); p.objet.visible = true;
    p.v.set(vx, vy, vz); p.vie = alea(...VIE_PIECE); p.pose = false; p.neuve = 0.7; p.penche = 0; p.enfonce = 0;
    if (p.genre === "roue") { p.objet.rotation.set(0, Math.atan2(-vx, -vz), 0, "YZX"); p.w.set(0, 0, 0); }
    else { p.objet.rotation.set(alea(-0.6, 0.6), alea(0, 6.28), alea(-0.6, 0.6), "XYZ"); p.w.set(alea(-7, 7), alea(-5, 5), alea(-7, 7)); }
  }

  /** Projette une vraie pièce, détachée d'un modèle. Elle est retirée de la scène à la fin de sa vie. */
  projeterPiece(objet: THREE.Object3D, vx: number, vy: number, vz: number, hauteur = 0.06, genre: "plat" | "roue" = "plat", nom: string = genre === "roue" ? "roue" : "aile", corps?: { masse: number; rayon: number }) {
    if (this.libres.length >= MAX_PIECES) this.oublier(this.libres[0]);
    const p = Object.assign(this.piece(objet, genre, hauteur, null, nom), corps), { x, y, z } = objet.position, q = objet.quaternion.clone();
    this.libres.push(p); this.partir(p, x, y, z, vx, vy, vz);
    if (genre === "plat") objet.quaternion.copy(q);
  }
  /**
   * Poteau fauché : le pied part avec le véhicule, la tête reste en arrière, puis tout retombe et glisse.
   * `objet` a son origine au pied ; `masse` en kg règle l'envolée.
   */
  faucher(objet: THREE.Object3D, hauteur: number, masse: number, vx: number, vz: number) {
    if (this.libres.length >= MAX_PIECES) this.oublier(this.libres[0]);
    const { x, y, z } = objet.position, q = objet.quaternion.clone(), v = Math.hypot(vx, vz) || 1, leger = 1 / (1 + masse / 60);
    // On fait tourner le poteau autour de son milieu.
    const milieu = new THREE.Group(); milieu.position.set(x, y + hauteur / 2, z);
    objet.position.set(0, -hauteur / 2, 0); objet.quaternion.copy(q); milieu.add(objet);
    const p = this.piece(milieu, "mat", 0.1, null); p.masse = Math.max(4, masse); p.rayon = 0.09;
    this.libres.push(p);
    this.partir(p, x, y + hauteur / 2, z, vx * (0.35 + 0.4 * leger), Math.min(7, 1.2 + v * 0.16 * (0.4 + leger)), vz * (0.35 + 0.4 * leger));
    milieu.quaternion.identity();
    // Axe horizontal en travers de la route : le pied avance plus vite que la tête.
    const tour = Math.min(7, (v * 0.9) / hauteur);
    p.w.set(-(vz / v) * tour, alea(-0.6, 0.6), (vx / v) * tour);
    p.enfonce = hauteur / 2;
  }
  /** Retire un poteau couché, quand le décor le remet debout. */
  ramasser(objet: THREE.Object3D) { const p = this.libres.find((l) => l.objet === objet.parent); if (p) this.oublier(p); }
  /** Chaussée nettoyée : pièces tombées autour de ce point, hors du modèle qui les a perdues. */
  ramasserAutour(x: number, z: number, r: number) { for (const p of [...this.libres]) if (Math.hypot(p.objet.position.x - x, p.objet.position.z - z) < r) this.oublier(p); }
  private oublier(p: Piece) {
    this.scene.remove(p.objet); this.pool.splice(this.pool.indexOf(p), 1); this.libres.splice(this.libres.indexOf(p), 1);
    p.objet.traverse((o) => { if (o instanceof THREE.Mesh && !o.geometry.userData.partage) o.geometry.dispose(); });
  }

  /** Verre, éclats et étincelles d'un choc, dans une gerbe orientée par l'élan. */
  private gerbe(x: number, y: number, z: number, vx: number, vz: number, vn: number, couleur: number, verre: number, eclats: number, feu: number) {
    const f = Math.min(9, 1.2 + vn * 0.17);
    const dir = () => { const a = alea(0, 6.283), r = f * Math.sqrt(Math.random()); return [vx * alea(0.25, 0.75) + Math.cos(a) * r, vz * alea(0.25, 0.75) + Math.sin(a) * r]; };
    for (let i = 0; i < verre; i++) { const [a, b] = dir(); this.verre.lancer(x + alea(-0.4, 0.4), y + alea(0.1, 0.7), z + alea(-0.4, 0.4), a, alea(0.6, 1.5 + f * 0.45), b, alea(0.007, 0.017), this.c.setHSL(0.52, 0.25, alea(0.65, 0.95)), alea(16, 26)); }
    for (let i = 0; i < eclats; i++) {
      const [a, b] = dir(), t = Math.random();
      this.c.setHex(t < 0.55 ? 0x1b1d22 : t < 0.8 ? couleur : t < 0.92 ? 0x8f969f : 0xb4431f);
      this.eclats.lancer(x + alea(-0.4, 0.4), y + alea(0, 0.5), z + alea(-0.4, 0.4), a, alea(0.8, 1.8 + f * 0.5), b, alea(0.02, 0.07), this.c, alea(16, 26));
    }
    for (let i = 0; i < feu; i++) { const [a, b] = dir(); this.feu.lancer(x, y + alea(-0.2, 0.3), z, a * 1.5, alea(0.5, 2 + f * 0.7), b * 1.5, alea(0.25, 0.9)); }
  }

  /**
   * Éclats de verre bornés lors de l'éclatement d'une vitre :
   * 15 au plus par choc (7 en qualité fluide), instanciés, disparus en moins de 2 s.
   */
  projeterVerre(x: number, y: number, z: number, vxBase: number, vzBase: number, intensite: number, graine?: number): number {
    const max = this.fluide ? 7 : 15;
    const n = Math.min(max, Math.max(this.fluide ? 5 : 9, Math.round((this.fluide ? 5 : 10) + Math.min(1, intensite / 20) * (this.fluide ? 2 : 5))));
    const f = Math.min(7, 1.4 + intensite * 0.14);
    let g = graine !== undefined ? (Math.abs(Math.floor(graine * 7919 + 19)) % 2147483647) || 1 : 0;
    const rng = g ? () => ((g = (g * 16807) % 2147483647) / 2147483647) : Math.random;
    const entre = (a: number, b: number) => a + rng() * (b - a);
    for (let i = 0; i < n; i++) {
      const a = entre(0, 6.283), r = f * Math.sqrt(rng());
      this.verre.lancer(
        x + entre(-0.35, 0.35),
        y + entre(0.35, 0.9),
        z + entre(-0.35, 0.35),
        vxBase * entre(0.25, 0.7) + Math.cos(a) * r,
        entre(0.6, 1.4 + f * 0.35),
        vzBase * entre(0.25, 0.7) + Math.sin(a) * r,
        entre(0.008, 0.016),
        this.c.setHSL(0.52, 0.25, entre(0.7, 0.96)),
        entre(0.95, 1.85),
      );
    }
    return n;
  }

  projeter(x: number, y: number, z: number, vxBase: number, vzBase: number, intensite: number, couleurVehicule: number, estVoiture: boolean, sansGrossesPieces = false) {
    const n = Math.min(1, Math.max(0, (intensite - 3) / 22));
    this.gerbe(x, y, z, vxBase, vzBase, intensite, couleurVehicule, 0, Math.round(4 + n * 26), Math.round(10 + n * 50));
    if (sansGrossesPieces) return;
    const lance = (nom: string, haut: number) => this.jeter(nom, x, y + haut, z, vxBase * 0.45 + alea(-2.5, 2.5), alea(1.8, 3.6), vzBase * 0.45 + alea(-2.5, 2.5), couleurVehicule);
    if (intensite > 9) lance("garniture", 0.1);
    if (estVoiture && intensite > 12) lance("bouclier", 0.15);
    if (intensite > 17) lance(estVoiture ? "aile" : "garniture", 0.4);
  }

  /** Choc à très haute vitesse : quelques grandes pièces, pas de pluie infinie de verre. */
  pulveriser(x: number, y: number, z: number, vxBase: number, vzBase: number, intensite: number, couleurVehicule: number, estVoiture: boolean, sansGrossesPieces = false) {
    this.gerbe(x, y, z, vxBase, vzBase, intensite, couleurVehicule, 0, 60, 130);
    if (sansGrossesPieces) return;
    const f = Math.min(9, 3 + intensite * 0.11);
    const lance = (nom: string, haut: number, force = 1) => this.jeter(nom, x + alea(-0.5, 0.5), y + haut, z + alea(-0.5, 0.5), vxBase * 0.5 + alea(-f, f) * force, alea(2.5, 3.5 + f * 0.5) * force, vzBase * 0.5 + alea(-f, f) * force, couleurVehicule);
    if (!estVoiture) { lance("garniture", 0.3); lance("aile", 0.5, 0.8); return; }
    lance("capot", 0.8); lance("bouclier", 0.2); lance("aile", 0.4); lance("aile", 0.4); lance("garniture", 0.3); lance("garniture", 0.3); lance("retro", 0.7);
    for (let i = 0; i < (intensite >= 44 ? 3 : 2); i++) this.projeterRoue(x, y, z, vxBase * 0.8, vzBase * 0.8, f * 0.7);
  }

  projeterAileron(x: number, y: number, z: number, vxBase: number, vzBase: number, couleur: number) {
    this.jeter("garniture", x, y + 1, z, vxBase * 0.35 + alea(-2, 2), 4.5, vzBase * 0.35 + alea(-2, 2), couleur);
  }
  projeterRoue(x: number, y: number, z: number, vxBase: number, vzBase: number, force = 3.2) {
    this.jeter("roue", x + alea(-0.6, 0.6), y + 0.35, z + alea(-0.6, 0.6), vxBase * 0.6 + alea(-force, force), alea(1.8, 3 + force * 0.25), vzBase * 0.6 + alea(-force, force), 0);
  }

  /**
   * Un véhicule roule dans les débris : il les pousse, les projette et y laisse un peu d'élan selon leur masse.
   * `k` est modifié sur place ; rend le choc le plus rude, ou null. `y` : sol sous le véhicule (rien ne le touche s'il vole).
   */
  heurter(k: Corps, y: number): ChocDebris | null {
    let pire: ChocDebris | null = null, dur = 0;
    const portee = Math.hypot(k.dL, k.dl);
    for (const p of this.pool) {
      if (p.vie <= 1.5 || p.neuve > 0) continue;
      const o = p.objet.position, L = p.genre === "mat" ? p.enfonce : 0, d = portee + p.rayon + L;
      if (Math.abs(o.x - k.x) > d || Math.abs(o.z - k.z) > d || o.y - y > 1.3 || y - o.y > 1.2) continue;
      let c: Contact2D | null;
      if (L > 0) { const a = this.n.set(0, L, 0).applyQuaternion(p.objet.quaternion); c = contactSegment(k, o.x - a.x, o.z - a.z, o.x + a.x, o.z + a.z, p.rayon); }
      else c = contactRond(k, o.x, o.z, p.rayon);
      if (!c) continue;
      // La pièce s'écarte, jamais le véhicule : elle pèse dix à mille fois moins.
      const b: Corps = { x: o.x, z: o.z, cap: 0, vx: p.v.x, vz: p.v.z, w: 0, m: p.masse, I: p.masse * (p.rayon ** 2 * 0.5 + (L * L) / 3) + 0.01, dl: p.rayon, dL: p.rayon + L };
      const x0 = k.x, z0 = k.z, prof = Math.min(c.prof, 0.12), vn = heurter(k, b, { ...c, prof }, 0.25, 0.3);
      k.x = x0; k.z = z0; o.x = b.x; o.z = b.z;
      if (vn < 0.25) { if (p.pose) { p.v.set(0, 0, 0); } continue; }
      p.pose = false; p.v.x = b.vx; p.v.z = b.vz;
      if (p.genre === "roue") { p.penche = Math.min(p.penche, 1.1); p.hauteur = 0.34 * Math.cos(p.penche) + 0.09; p.v.y = Math.min(3, vn * 0.12); }
      else if (p.genre === "mat") { p.v.y = Math.min(1.5, vn * 0.05); p.w.y += b.w * 0.6; }
      else { p.v.y = Math.min(4.5, 0.4 + (vn * 1.6) / Math.sqrt(p.masse + 1)); const e = Math.min(9, vn * 0.6); p.w.set(alea(-e, e), alea(-e, e) * 0.6, alea(-e, e)); }
      const f = vn * Math.sqrt(p.masse);
      if (vn > 4 && p.masse > 3) for (let i = 0; i < 5; i++) this.feu.lancer(c.px, o.y + 0.05, c.pz, b.vx * alea(0.4, 0.9), alea(0.5, 2), b.vz * alea(0.4, 0.9), alea(0.2, 0.5));
      if (f > dur) { dur = f; pire = { vn, masse: p.masse, x: c.px, y: o.y, z: c.pz, nom: p.genre === "roue" ? "une roue" : p.genre === "mat" ? "un poteau couché" : p.masse > 100 ? "un moteur" : "des débris" }; }
    }
    return pire;
  }

  avancer(dt: number, hauteurSol: Hauteur, eau: Mer = () => false) {
    this.verre.avancer(dt, hauteurSol, eau); this.eclats.avancer(dt, hauteurSol, eau); this.feu.avancer(dt, hauteurSol, eau);
    for (const p of [...this.pool]) {
      if (p.vie <= 0) continue;
      p.vie -= dt; p.neuve -= dt;
      if (p.vie <= 0) { if (this.libres.includes(p)) this.oublier(p); else p.objet.visible = false; continue; }
      const o = p.objet.position;
      // En fin de vie la pièce s'enfonce doucement dans le sol, sans rétrécir.
      if (p.vie < 1.5) { o.y -= dt * 0.25; continue; }
      if (p.pose) continue;
      p.v.y -= 9.81 * dt;
      if (p.genre === "plat") p.v.multiplyScalar(Math.exp(-0.25 * dt));
      // Dans l'eau : ce qui flotte remonte, le reste coule sans se presser et se pose au fond sans rebondir.
      const nage = p.genre === "roue" ? FLOTTEURS.roue : p.genre === "mat" ? FLOTTEURS.mat : p.masse > 60 ? FLOTTEURS.moteur : FLOTTEURS.plat, noye = o.y < nage.rayon && eau(o.x, o.z);
      if (noye) {
        if (!p.mouille) { p.mouille = true; this.plouf?.(o.x, o.z, -p.v.y, p.rayon); }
        dansEau(p.v, o.y, nage, dt); p.w.multiplyScalar(Math.exp(-2.5 * dt));
      } else p.mouille = false;
      o.addScaledVector(p.v, dt);
      const sol = hauteurSol(o.x, o.z), touche = o.y <= sol + p.hauteur, vh = Math.hypot(p.v.x, p.v.z);
      if (noye) {
        if (p.genre === "roue") { p.penche = Math.min(1.5, p.penche + 0.9 * dt); p.objet.rotation.z = p.penche; } // elle se met à plat et dérive
        else { const w = p.w.length(); if (w > 1e-3) p.objet.quaternion.premultiply(this.q.setFromAxisAngle(this.n.copy(p.w).divideScalar(w), w * dt)); }
        if (touche) { o.y = sol + p.hauteur; p.v.set(p.v.x * Math.exp(-6 * dt), Math.max(0, p.v.y), p.v.z * Math.exp(-6 * dt)); if (p.genre !== "roue" && Math.hypot(p.v.x, p.v.z) < 0.1) p.pose = true; }
        continue;
      }
      if (p.genre === "roue") {
        // Une roue libre roule longtemps, zigzague, puis se couche.
        p.objet.rotation.x -= (vh / 0.34) * dt;
        if (touche) {
          o.y = sol + p.hauteur; p.v.y = p.v.y < -1 ? -p.v.y * 0.52 : 0;
          const cap = Math.atan2(-p.v.x, -p.v.z) + 0.25 * Math.sin(p.vie * 1.7) * dt, frein = Math.max(0, vh - 0.7 * dt - vh * 0.1 * dt);
          p.v.x = -Math.sin(cap) * frein; p.v.z = -Math.cos(cap) * frein; p.objet.rotation.y = cap;
          if (frein < 1.6) p.penche = Math.min(1.5, p.penche + dt * (0.4 + p.penche * 3));
          p.objet.rotation.z = p.penche; p.hauteur = 0.34 * Math.cos(p.penche) + 0.09;
          if (p.penche >= 1.5) { p.pose = true; p.hauteur = 0.34; o.y = sol + 0.1; }
        }
        continue;
      }
      if (p.genre === "mat") {
        const w0 = p.w.length();
        if (w0 > 1e-3) p.objet.quaternion.premultiply(this.q.setFromAxisAngle(this.n.copy(p.w).divideScalar(w0), w0 * dt));
        // Extrémité la plus basse contre le sol
        const axe = this.n.set(0, 1, 0).applyQuaternion(p.objet.quaternion), bas = axe.y > 0 ? -1 : 1, L = p.enfonce;
        const yBas = o.y + axe.y * bas * L, hs = hauteurSol(o.x + axe.x * bas * L, o.z + axe.z * bas * L) + 0.07;
        if (yBas >= hs) continue;
        o.y += hs - yBas;
        if (p.v.y < 0) p.v.y *= -0.22;
        const vh2 = Math.hypot(p.v.x, p.v.z);
        if (vh2 > 5 && Math.random() < 0.5) this.feu.lancer(o.x + axe.x * bas * L, hs, o.z + axe.z * bas * L, p.v.x * 0.7, 1.4, p.v.z * 0.7, 0.4);
        const f = Math.max(0, vh2 - 7 * dt) / Math.max(vh2, 1e-6); p.v.x *= f; p.v.z *= f;
        // Il se couche : le poids fait basculer l'axe vers l'horizontale.
        const plat = Math.hypot(axe.x, axe.z);
        if (Math.abs(axe.y) > 0.02) {
          const hx = plat > 0.02 ? axe.x / plat : 1, hz = plat > 0.02 ? axe.z / plat : 0, sens = axe.y > 0 ? 1 : -1;
          p.w.multiplyScalar(Math.exp(-4 * dt)); p.w.x += hz * sens * plat * (9 / Math.max(1, L)) * dt * 2; p.w.z -= hx * sens * plat * (9 / Math.max(1, L)) * dt * 2;
        } else { p.w.multiplyScalar(Math.exp(-9 * dt)); if (vh2 < 0.15 && p.w.length() < 0.15) p.pose = true; }
        continue;
      }
      const w = p.w.length();
      if (w > 1e-3) p.objet.quaternion.premultiply(this.q.setFromAxisAngle(this.n.copy(p.w).divideScalar(w), w * dt));
      if (!touche) continue;
      o.y = sol + p.hauteur;
      if (p.v.y < -1.4) { p.v.y *= -0.28; p.w.multiplyScalar(0.55); if (vh > 5) this.feu.lancer(o.x, o.y, o.z, p.v.x * 0.8, 1.5, p.v.z * 0.8, 0.4); } else p.v.y = 0;
      // Au sol, elle glisse et se plaque sur sa grande face.
      const reste = Math.max(0, vh - 6.5 * dt) / Math.max(vh, 1e-6); p.v.x *= reste; p.v.z *= reste;
      this.n.set(0, 1, 0).applyQuaternion(p.objet.quaternion);
      this.q2.setFromUnitVectors(this.n, this.n.y >= 0 ? HAUT : new THREE.Vector3(0, -1, 0)).multiply(p.objet.quaternion);
      p.objet.quaternion.slerp(this.q2, 1 - Math.exp(-7 * dt)); p.w.multiplyScalar(Math.exp(-5 * dt));
      if (vh < 0.15 && p.v.y === 0 && Math.abs(this.n.y) > 0.995) p.pose = true;
    }
  }

  vider() {
    for (const p of [...this.libres]) this.oublier(p);
    for (const p of this.pool) { p.vie = 0; p.objet.visible = false; }
    this.verre.vider(); this.eclats.vider(); this.feu.vider();
  }
}
