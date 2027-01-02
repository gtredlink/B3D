// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Fluides répandus par un gros choc : huile, liquide de refroidissement, essence. Chaque flaque s'étale doucement, suit la pente du sol et finit par disparaître.
 * Taille tirée du volume : une nappe d'un litre, épaisse d'un millimètre, couvre un mètre carré.
 */
import * as THREE from "three";

export type Fluide = "huile" | "refroidissement" | "essence";
/** Couleur (neuve, puis usagée pour l'huile : chaque véhicule a la sienne), et durée d'étalement en secondes : l'huile est épaisse, l'essence court. */
const FLUIDES: Record<Fluide, { couleur: number; use?: number; etale: number; /** Adhérence gardée par un pneu dessus. */ tenue: number }> = {
  huile: { couleur: 0x7d420c, use: 0x3a1c07, etale: 7, tenue: 0.32 }, refroidissement: { couleur: 0x5f8f7c, etale: 3.5, tenue: 0.58 }, essence: { couleur: 0x6d6350, etale: 2.5, tenue: 0.5 },
};
/** Rayon final, m, pour `litres` répandus. */
export const rayonFlaque = (litres: number) => Math.sqrt(litres / Math.PI);
/** Une flaque reste à l'image, et glisse, dix minutes au plus ; au-delà de `NOMBRE`, la plus ancienne laisse la place. */
export const VIE_FLAQUE = 600;
const NOMBRE = 24, VIE = VIE_FLAQUE, FIN = 12;
interface Flaque { x: number; y: number; z: number; n: THREE.Vector3; cap: number; rayon: number; long: number; age: number; etale: number; reste: number; tenue: number; r: number; essence: boolean }

/** Contour irrégulier d'une nappe, rayon moyen 1. */
function contour() {
  const N = 28, p = [0, 0, 0], idx: number[] = [], nor = [0, 1, 0];
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, r = 1 + 0.13 * Math.sin(3 * a + 0.7) + 0.09 * Math.sin(5 * a + 2) + 0.05 * Math.sin(9 * a); p.push(Math.cos(a) * r, 0, Math.sin(a) * r); nor.push(0, 1, 0); idx.push(0, 1 + ((i + 1) % N), 1 + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

export class Flaques {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private mesh: THREE.InstancedMesh; private liste: (Flaque | null)[] = Array(NOMBRE).fill(null); private k = 0; private actives = 0;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private q2 = new THREE.Quaternion(); private p = new THREE.Vector3(); private s = new THREE.Vector3(); private haut = new THREE.Vector3(0, 1, 0);
  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.InstancedMesh(contour(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0, envMapIntensity: 0.35, transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), NOMBRE);
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.receiveShadow = true;
    for (let i = 0; i < NOMBRE; i++) { this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0)); this.mesh.setColorAt(i, new THREE.Color()); }
    scene.add(this.mesh);
  }
  /** Répand `litres` en (x, z). `cap` : sens dans lequel la nappe s'allonge. */
  repandre(x: number, z: number, sol: (x: number, z: number) => number, fluide: Fluide, litres: number, cap = 0, use = 0.5) {
    const f = FLUIDES[fluide], y = sol(x, z), d = 0.5, n = new THREE.Vector3(sol(x - d, z) - sol(x + d, z), 2 * d, sol(x, z - d) - sol(x, z + d)).normalize(); if (n.y < 0.8) return; // contre un mur ou un talus raide
    const i = this.k++ % NOMBRE; if (!this.liste[i]) this.actives++;
    this.liste[i] = { x, y: y + 0.05, z, n, cap, rayon: rayonFlaque(litres), long: 1.15 + Math.random() * 0.5, age: 0, etale: f.etale, reste: VIE, tenue: f.tenue, r: 0, essence: fluide === "essence" };
    this.mesh.setColorAt(i, new THREE.Color(f.couleur).lerp(new THREE.Color(f.use ?? f.couleur), use)); this.mesh.instanceColor!.needsUpdate = true; this.mesh.visible = true;
  }
  /** Les nappes autour de ce point finissent de sécher en quelques instants. */
  retirer(x: number, z: number, r: number) { for (const f of this.liste) if (f && Math.hypot(f.x - x, f.z - z) < r) f.reste = Math.min(f.reste, FIN * 0.99); }
  /** Part d'adhérence gardée par une roue posée en (x, z), à l'altitude `y` (un pont ne glisse pas pour la flaque d'en dessous) : 1 hors des flaques. */
  tenue(x: number, z: number, y?: number): number {
    if (!this.actives) return 1; let t = 1;
    for (const f of this.liste) { if (!f || f.tenue >= t || (y !== undefined && Math.abs(y - f.y) > 2.5)) continue; const dx = x - f.x, dz = z - f.z; if (Math.abs(dx) > 3 || Math.abs(dz) > 3) continue; const s = Math.sin(f.cap), c = Math.cos(f.cap), u = dx * s - dz * c, w = dx * c + dz * s; if ((u * u) / f.long + w * w * f.long < f.r * f.r) t = f.tenue; }
    return t;
  }
  /** Essence répandue à moins de `r` mètres. */
  essence(x: number, z: number, r: number) { return this.actives > 0 && this.liste.some((f) => f !== null && f.essence && Math.hypot(f.x - x, f.z - z) < r); }
  avancer(dt: number) {
    if (!this.actives) return; let change = false;
    this.liste.forEach((f, i) => {
      if (!f) return; const avant = f.age; f.age += dt; f.reste -= dt;
      if (avant > f.etale * 3 && f.reste > FIN) return; // étalée : plus rien à recalculer
      const r = f.reste <= 0 ? 0 : f.rayon * (1 - 0.92 * Math.exp((-2.2 * f.age) / f.etale)) * Math.min(1, f.reste / FIN); f.r = r;
      this.q.setFromUnitVectors(this.haut, f.n).multiply(this.q2.setFromAxisAngle(this.haut, -f.cap));
      this.mesh.setMatrixAt(i, this.m.compose(this.p.set(f.x, f.y, f.z), this.q, this.s.set(r / Math.sqrt(f.long), r ? 1 : 0, r * Math.sqrt(f.long)))); change = true;
      if (f.reste <= 0) { this.liste[i] = null; this.actives--; }
    });
    if (change) this.mesh.instanceMatrix.needsUpdate = true; if (!this.actives) this.mesh.visible = false;
  }
  vider() { this.liste.forEach((f, i) => { if (f) this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0)); this.liste[i] = null; }); this.actives = 0; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.visible = false; }
}

/** Ce qui saigne : un véhicule qu'on suit jusqu'à son arrêt. `avant` : distance du centre au bloc moteur, positive devant. */
export interface Blesse { x: number; z: number; cap: number; vx: number; vz: number }
interface Fuite { corps: () => Blesse; avant: number; fluides: [Fluide, number][]; age: number; goutte: number; /** Huile : 0 propre et ambrée, 1 noircie. */ use: number }

/** Litres perdus selon la violence du choc (m/s encaissés) : carter, durites et boîte perdent leur huile, le radiateur se vide un peu, le réservoir cède en dernier. Un moteur électrique n'a que du liquide de refroidissement. */
export function fluidesPerdus(vn: number, moto: boolean, electrique: boolean, moteurCasse: boolean, detruit: boolean): [Fluide, number][] {
  const l: [Fluide, number][] = []; if (vn < (moto ? 11 : 13) && !moteurCasse) return l;
  if (!moto || electrique) l.push(["refroidissement", electrique ? (moto ? 1 : 2 + Math.min(3, vn * 0.08)) : 0.6 + Math.min(0.9, vn * 0.025)]);
  // L'huile domine toujours : un filet sur un choc moyen, tout le carter quand le bloc casse.
  if (!electrique) l.push(["huile", moteurCasse || detruit ? (moto ? 3 : 5) : (moto ? 1 : 1.6) + Math.min(moto ? 1 : 2, Math.max(0, vn - 11) * 0.12)]);
  if (!electrique && detruit) l.push(["essence", moto ? 3 : 5]);
  return l;
}

/** Fuites en cours : des gouttes pendant la glissade, la nappe une fois arrêté. */
export class Fuites {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private liste: Fuite[] = []; private flaques: Flaques;
  constructor(flaques: Flaques) { this.flaques = flaques; }
  ouvrir(corps: () => Blesse, avant: number, fluides: [Fluide, number][]) { if (fluides.length && this.liste.length < 6) this.liste.push({ corps, avant, fluides, age: 0, goutte: 0, use: 0.15 + 0.85 * Math.random() }); }
  avancer(dt: number, sol: (x: number, z: number) => number, mouille: (x: number, z: number) => boolean) {
    this.liste = this.liste.filter((f) => {
      const c = f.corps(), vit = Math.hypot(c.vx, c.vz), s = Math.sin(c.cap), co = Math.cos(c.cap), x = c.x + s * f.avant, z = c.z - co * f.avant; f.age += dt; if (mouille(x, z)) return false;
      if (vit > 1.2 && f.age < 9) { if ((f.goutte -= vit * dt) <= 0 && f.age > 0.1) { f.goutte = 1.6 + Math.random() * 2.4; this.flaques.repandre(x, z, sol, (f.fluides.find(([q]) => q === "huile") ?? f.fluides[0])[0], 0.06 + Math.random() * 0.12, Math.atan2(c.vx, -c.vz), f.use); } return true; }
      f.fluides.forEach(([q, litres], i) => this.flaques.repandre(x + (Math.random() - 0.5) * 0.7 - s * (q === "essence" ? f.avant * 1.8 : i * 0.3), z + (Math.random() - 0.5) * 0.7 + co * (q === "essence" ? f.avant * 1.8 : i * 0.3), sol, q, litres, c.cap + i, f.use)); return false;
    });
  }
  vider() { this.liste = []; this.flaques.vider(); }
  /** La dépanneuse a passé l'absorbant : plus de fuite ni de nappe autour de ce point. */
  retirer(x: number, z: number, r: number) { this.liste = this.liste.filter((f) => { const c = f.corps(); return Math.hypot(c.x - x, c.z - z) > r; }); this.flaques.retirer(x, z, r); }
}
