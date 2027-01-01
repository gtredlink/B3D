// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Moto accidentée : la fourche plie sous le té, la roue avant recule jusqu'au moteur et se voile, l'habillage s'enfonce, et de vraies pièces
 * du modèle (rétroviseurs, clignotants, bulle, garde-boue, flancs) s'en détachent.
 * Tout est réglé par `v`, vitesse équivalente du choc (m/s) : celle qui, contre un mur, dissiperait la même énergie par kilo de moto.
 */
import * as THREE from "three";
import { suivreLegere } from "./ombreLegere.ts";
import { COURBE, estTube, ovaliser, plat, pliCadre as pli, PliFourche, reculRoue, TE_BAS, torsion, voile } from "./motoPli.ts";
import { borne } from "./physique/maths.ts";

/** Coque fermée ou panneau d'un seul tenant dans un maillage fusionné. */
interface Coque { sommets: number[]; min: THREE.Vector3; max: THREE.Vector3; taille: number; metal: number; aire: number }
export interface PieceMoto { objet: THREE.Mesh; masse: number; rayon: number }
type Role = "caisse" | "fourche" | "bas" | "roue" | "roueAr";
interface Maille { mesh: THREE.Mesh; role: Role; repos: THREE.BufferGeometry; perdues: Set<Coque> }
/** Pièces du modèle que le choc déplace d'un bloc. `L` : colonne à axe avant ; `avant`, `arriere` : rayons des roues. */
export interface Chassis { caisse: THREE.Object3D; pivot: THREE.Object3D; fourche: THREE.Object3D; bas: THREE.Object3D; bras: THREE.Object3D; roueAr: THREE.Object3D; poignees: THREE.Object3D[]; feu: THREE.Object3D; L: number; avant: number; arriere: number }

const COQUES = new WeakMap<THREE.BufferGeometry, Coque[]>();
/** Sépare un maillage fusionné en pièces : deux triangles qui partagent un point sont de la même pièce. */
export function coques(g: THREE.BufferGeometry): Coque[] {
  const deja = COQUES.get(g);
  if (deja) return deja;
  const p = g.getAttribute("position").array as Float32Array, a = g.getAttribute("aMat")?.array as Float32Array | undefined, n = p.length / 3, parent = new Uint32Array(n / 3), ids = new Map<number, number>();
  const racine = (i: number) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (let t = 0; t < parent.length; t++) parent[t] = t;
  for (let i = 0; i < n; i++) {
    // Pas de 0,2 mm sur ±5 m.
    const cle = (Math.round(p[i * 3] * 5000) + 25000) * 2500000000 + (Math.round(p[i * 3 + 1] * 5000) + 25000) * 50000 + Math.round(p[i * 3 + 2] * 5000) + 25000, t = (i / 3) | 0, u = ids.get(cle);
    if (u === undefined) ids.set(cle, t); else { const r = racine(u), s = racine(t); if (r !== s) parent[s] = r; }
  }
  const par = new Map<number, Coque>(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let t = 0; t < parent.length; t++) {
    const r = racine(t); let c = par.get(r);
    if (!c) par.set(r, c = { sommets: [], min: new THREE.Vector3(1e9, 1e9, 1e9), max: new THREE.Vector3(-1e9, -1e9, -1e9), taille: 0, metal: 0, aire: 0 });
    const q = [A, B, C].map((v, k) => v.fromArray(p, (t * 3 + k) * 3));
    for (let k = 0; k < 3; k++) { c.sommets.push(t * 3 + k); c.min.min(q[k]); c.max.max(q[k]); c.metal += a ? a[(t * 3 + k) * 4 + 1] : 0; }
    c.aire += B.clone().sub(A).cross(C.clone().sub(A)).length() / 2;
  }
  const l = [...par.values()];
  for (const c of l) { c.taille = c.min.distanceTo(c.max); c.metal /= c.sommets.length; }
  COQUES.set(g, l);
  return l;
}

/** Sommets des tubes de fourche d'un maillage de la direction. */
export function tubes(g: THREE.BufferGeometry): Set<number> {
  const l = new Set<number>(); for (const c of coques(g)) if (estTube(c.min, c.max)) for (const s of c.sommets) l.add(s);
  return l;
}
/** Mécanique pleine contre laquelle la roue s'arrête : ni tube, ni tôle, ni sabot. */
function dure(c: Coque, P: Float32Array) {
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), h = c.max.y - c.min.y, boite = (c.max.x - c.min.x) * h * (c.max.z - c.min.z); let v = 0;
  if (h < 0.065 || boite < 0.003) return false;
  for (let k = 0; k < c.sommets.length; k += 3) v += A.fromArray(P, c.sommets[k] * 3).dot(B.fromArray(P, c.sommets[k + 1] * 3).cross(C.fromArray(P, c.sommets[k + 2] * 3))) / 6;
  v = Math.abs(v); return v > 0.0025 && v > boite * 0.5 && (h > 0.15 || (c.metal > 0.45 && v > boite * 0.9));
}

export class FroissageMoto {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Fourche pliée sous le té. */
  readonly pliure: PliFourche;
  /** Roue avant serrée contre le moteur, 0..1. À 1 elle ne tourne plus. */
  serrage = 0;
  /** Bras oscillant faussé et roue arrière en travers, rad. */
  bras = 0; travers = 0;
  private mailles: Maille[];
  private c: Chassis;
  private caisse: THREE.Object3D;
  private pivot: THREE.Object3D;
  private poignees: THREE.Object3D[];
  private tubes = new Map<Maille, Set<number>>();
  /** Vitesse équivalente déjà encaissée de face, puis de dos, m/s. */
  private choc = 0;
  private dos = 0;
  private pousse = 0;
  /** Côté vers lequel part la roue avant, choisi au premier choc. */
  private sens = 0;
  private jeu: number | null = null;
  private pivotRepos: THREE.Matrix4;
  private rotRepos: number;
  private rayon: number;
  private feuRepos: THREE.Vector3;

  constructor(c: Chassis, mailles: { mesh: THREE.Mesh; role: Role }[]) {
    this.c = c; this.caisse = c.caisse; this.poignees = c.poignees; this.pivot = c.pivot; this.rayon = c.avant; this.pliure = new PliFourche(c.L); this.feuRepos = c.feu.position.clone();
    c.pivot.updateMatrix(); this.pivotRepos = c.pivot.matrix.clone(); this.rotRepos = c.pivot.rotation.x;
    this.mailles = mailles.map((m) => ({ ...m, repos: m.mesh.geometry, perdues: new Set() }));
  }

  /** Copie de travail : la géométrie de repos est partagée et doit rester intacte. */
  private ouvrir(m: Maille) {
    if (m.mesh.geometry === m.repos) { m.mesh.geometry = m.repos.clone(); suivreLegere(m.mesh); }
    return m.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
  }

  /**
   * Choc reçu en (x, z) dans le repère de la moto (x à droite, z vers l'arrière), poussée (nx, nz) vers l'intérieur.
   * Rend les pièces arrachées, placées dans le monde.
   */
  frapper(x: number, z: number, nx: number, nz: number, v: number): PieceMoto[] {
    if (v < 1.5) return [];
    this.caisse.updateWorldMatrix(true, true);
    const inv = this.caisse.matrixWorld.clone().invert(), l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    const M = this.mailles.map((m) => inv.clone().multiply(m.mesh.matrixWorld));
    const arrachees = this.arracher(M, x, z, nx, nz, v);
    // L'énergie croît comme v², la raideur aussi à mesure que tout se tasse : l'enfoncement suit la vitesse, sans palier jusqu'à l'éclatement.
    const prof = borne((v - 1.5) * 0.0105 + 0.012, 0.006, 0.46), long = Math.max(0.26, prof), large = 0.42 + prof * 0.5;
    const cotes = Math.abs(nx), arc = borne((v - 5) * 0.0065, 0, 0.2) * cotes;
    const p = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3(), rot = new THREE.Matrix3(), boite = new THREE.Box3();
    let bord = Infinity;
    this.mailles.forEach((m, i) => {
      if (m.role === "bas" || m.role === "roue" || m.role === "roueAr") return;
      m.repos.computeBoundingBox(); boite.copy(m.repos.boundingBox!).applyMatrix4(M[i]);
      bord = Math.min(bord, (nx > 0 ? boite.min.x : boite.max.x) * nx + (nz > 0 ? boite.min.z : boite.max.z) * nz);
    });
    const poids = (o: THREE.Vector3) => { const s = o.x * nx + o.z * nz - bord, t = (o.x - x) * -nz + (o.z - z) * nx; return Math.exp(-((s / long) ** 2) - (t / large) ** 2); };

    // Train avant. Chocs répétés : les énergies s'ajoutent.
    const frontal = z < 0 ? Math.max(0, nz) : 0, avant = this.choc, e = this.choc = Math.min(44, Math.hypot(avant, v * frontal)), P0 = this.pivot.position.clone();
    const dPli = pli(e) - pli(avant), dPousse = borne(0.42 * prof * poids(P0) * frontal, 0, 0.2 - this.pousse);
    this.pousse += dPousse;
    const jeu = this.jeu ??= this.mesurerJeu(), R = reculRoue(e, jeu), avance = e > avant + 1e-6;
    // Rarement d'aplomb : la roue part du côté opposé au point touché, d'autant plus que le choc est de biais.
    if (!this.sens && (frontal > 0 || z < -0.35)) this.sens = Math.abs(nx) > 0.12 ? Math.sign(nx) : x > 0 ? -1 : 1;
    const biais = borne(0.45 + Math.abs(x) * 1.2 + cotes * 1.4, 0, 1.5), flanc = z < -0.35 ? cotes : 0;
    const enfonce = borne((e - 12) * 0.007, 0, 0.1) - borne((avant - 12) * 0.007, 0, 0.1);
    // Choc arrière ou de flanc : le bras oscillant se fausse, la roue arrière se met en travers et remonte vers le moteur.
    const dorsal = z > 0 ? Math.max(0, -nz) : 0; this.dos = Math.min(44, Math.hypot(this.dos, v * dorsal));
    if (z > 0.1 && v > 5) {
      const s = Math.abs(nx) > 0.12 ? Math.sign(nx) : x > 0 ? -1 : 1, f = Math.max(cotes, 0.35 * dorsal);
      this.bras = borne(this.bras + s * f * (v - 5) * 0.011, -0.16, 0.16); this.travers = borne(this.travers - s * f * (v - 5) * 0.016, -0.26, 0.26);
    }

    this.mailles.forEach((m, i) => {
      if (m.role === "roue" || m.role === "roueAr") return;
      if (m.role === "bas") { if (avance) this.marquerGardeBoue(m, avant, e); return; }
      const a = this.ouvrir(m), P = a.array as Float32Array, mats = m.repos.getAttribute("aMat")?.array as Float32Array | undefined, fourche = m.role === "fourche", tube = fourche ? this.tubesDe(m) : null;
      rot.setFromMatrix4(M[i]).invert();
      for (let k = 0; k < P.length; k += 3) {
        if (tube?.has(k / 3)) continue;
        p.set(P[k], P[k + 1], P[k + 2]).applyMatrix4(M[i]); d.set(0, 0, 0);
        // Un repose-pied, un levier ou un guidon qui dépasse prend le choc de côté en premier.
        const w = poids(p), metal = Boolean(mats && mats[(k / 3) * 4 + 1] > 0.6) && !(cotes > 0.7 && Math.abs(p.x) > 0.17);
        // Bas moteur et cadre encaissent, plastiques et tôles cèdent.
        if (w >= 0.03) {
          const plis = 1 + 0.55 * Math.sin(p.y * 31 + p.x * 11 + p.z * 17) * Math.sin(p.y * 13 - p.z * 23);
          // La direction recule d'un bloc avec la colonne : seul le reste s'écrase davantage.
          const f = fourche ? (metal && cotes < 0.7 ? 0 : Math.max(0, prof * w * plis * (metal ? 0.42 : 1) - dPousse)) : prof * w * plis * (metal ? 0.42 : 1);
          d.set(nx, -0.12, nz).multiplyScalar(f);
        }
        if (!fourche) {
          // Cadre plié derrière la colonne : l'avant bascule avec elle, l'arrière ne bouge pas.
          if (dPli > 0) {
            const t = borne((P0.z + 0.38 - p.z) / 0.38, 0, 1), g = t * t * (3 - 2 * t) * dPli;
            d.y += (p.z - P0.z) * g; d.z -= (p.y - P0.y) * g;
          }
          // Le pilote et le guidon marquent l'avant du réservoir.
          if (enfonce > 0 && !metal && p.y > P0.y - 0.14) {
            const g = enfonce * Math.exp(-(((p.z - P0.z - 0.17) / 0.11) ** 2)) * borne((p.y - P0.y + 0.14) / 0.1, 0, 1) * (1 + 0.4 * Math.sin(p.x * 29 + p.z * 23));
            d.y -= g * 0.7; d.x -= p.x * g * 2.2;
          }
          // Choc de côté : le cadre s'arque autour du point touché, moins vers le bras oscillant.
          if (arc > 0) d.x += Math.sign(nx) * arc * Math.exp(-(((p.z - z) / 0.5) ** 2)) * borne((0.45 - p.z) / 0.4, 0, 1);
        }
        if (d.lengthSq() < 1e-8) continue;
        d.applyMatrix3(rot);
        P[k] += d.x; P[k + 1] += d.y; P[k + 2] += d.z;
      }
      a.needsUpdate = true;
    });
    // Le feu arrière suit la coque qui le porte.
    const wf = prof * poids(this.c.feu.position); if (wf > 0.002) { this.c.feu.position.x += nx * wf; this.c.feu.position.y -= 0.12 * wf; this.c.feu.position.z += nz * wf; }
    this.pivot.position.z += dPousse; this.pivot.rotation.x -= dPli;
    this.pivot.rotation.y -= this.sens * dPli * 0.5;
    if (flanc > 0) this.pivot.rotation.y = borne(this.pivot.rotation.y - this.sens * flanc * borne((v - 3) * 0.014, 0, 0.3), -0.45, 0.45);
    if (avance || flanc > 0) {
      const F = this.pliure, tors = borne(F.tors - this.sens * ((torsion(e) - torsion(avant)) * biais + flanc * borne((v - 5) * 0.01, 0, 0.2)), -0.4, 0.4);
      const cote = borne(F.cote + this.sens * ((torsion(e) - torsion(avant)) * 0.45 * biais + flanc * borne((v - 4) * 0.014, 0, 0.24)), -0.3, 0.3);
      // L'axe recule à hauteur constante : la roue reste au sol, les fourreaux rentrent d'autant.
      q.set(0, -this.c.L, 0).applyMatrix4(this.pivotRepos); q.z += R.recul;
      this.pivot.updateMatrix(); q.applyMatrix4(this.pivot.matrix.clone().invert());
      F.viser(q.y, q.z, tors, cote);
      this.serrage = borne(R.appui / 0.06, 0, 1);
      this.plierTubes(); this.plierBas(); this.ecraserRoue("roue", plat(e), R.appui, voile(e)); this.repousser();
    }
    if (this.dos > 0) this.ecraserRoue("roueAr", 0, plat(this.dos) * 0.8, voile(this.dos) * 0.8);
    return arrachees;
  }

  private tubesDe(m: Maille) { let l = this.tubes.get(m); if (!l) this.tubes.set(m, l = tubes(m.repos)); return l; }

  /** Tubes hauts recalculés depuis leur forme droite, normales comprises. */
  private plierTubes() {
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    for (const m of this.mailles) {
      if (m.role !== "fourche" || !this.tubesDe(m).size) continue;
      const a = this.ouvrir(m), N = m.mesh.geometry.getAttribute("normal") as THREE.BufferAttribute, P0 = m.repos.getAttribute("position") as THREE.BufferAttribute, N0 = m.repos.getAttribute("normal") as THREE.BufferAttribute;
      for (const s of this.tubesDe(m)) { p.fromBufferAttribute(P0, s); if (p.y > TE_BAS) continue; this.pliure.placer(p, n.fromBufferAttribute(N0, s)); a.setXYZ(s, p.x, p.y, p.z); N.setXYZ(s, n.x, n.y, n.z); }
      a.needsUpdate = N.needsUpdate = true;
    }
  }

  /** Fourche à parallélogramme : pas de tubes dans des fourreaux, c'est elle-même qui plie sous la biellette basse ; son haut reste tenu par les biellettes. */
  private plierBas() {
    if (this.mailles.some((m) => m.role === "fourche" && this.tubesDe(m).size)) return;
    const m = this.mailles.find((q) => q.role === "bas"); if (!m) return;
    this.placerBas(); this.c.bas.updateMatrix();
    const F = this.pliure, a = this.ouvrir(m), P0 = m.repos.getAttribute("position") as THREE.BufferAttribute, inv = this.c.bas.matrix.clone().invert(), p = new THREE.Vector3(), h = this.c.L + TE_BAS - COURBE - F.rentree;
    for (const c of coques(m.repos)) if (!m.perdues.has(c) && c.max.y > h) for (const s of c.sommets) {
      p.fromBufferAttribute(P0, s); if (p.y <= h) continue;
      p.y -= this.c.L - F.rentree; F.placer(p).applyMatrix4(inv); a.setXYZ(s, p.x, p.y, p.z);
    }
    a.needsUpdate = true;
  }

  private ecraserRoue(role: "roue" | "roueAr", av: number, ar: number, v: number) {
    const m = this.mailles.find((q) => q.role === role); if (!m || av + ar + v < 1e-4) return;
    this.placerBas();
    const a = this.ouvrir(m), P = a.array as Float32Array, d = new THREE.Vector3(0, 0, 1).applyMatrix3(new THREE.Matrix3().setFromMatrix4(this.caisse.matrixWorld.clone().invert().multiply(m.mesh.matrixWorld)).invert());
    const l = Math.hypot(d.y, d.z) || 1; P.set(m.repos.getAttribute("position").array);
    ovaliser(P, role === "roue" ? this.rayon : this.c.arriere, d.y / l, d.z / l, av, ar, v); a.needsUpdate = true;
  }

  /** Garde-boue avant froissé vers l'extérieur : il s'écarte du pneu, jamais dedans. */
  private marquerGardeBoue(m: Maille, avant: number, e: number) {
    const amp = borne((e - 4) * 0.0035, 0, 0.04) - borne((avant - 4) * 0.0035, 0, 0.04); if (amp <= 0) return;
    const a = this.ouvrir(m), P = a.array as Float32Array;
    for (const c of coques(m.repos)) {
      if (m.perdues.has(c) || c.max.y < this.rayon * 0.8 || Math.abs(c.min.x + c.max.x) > 0.05) continue;
      for (const s of c.sommets) {
        const y = P[s * 3 + 1], z = P[s * 3 + 2], r = Math.hypot(y, z); if (r < this.rayon * 0.85) continue;
        const f = amp * (0.35 + borne(-z / this.rayon, 0, 1)) * (1 + Math.sin(z * 41 + P[s * 3] * 19) * 0.8);
        P[s * 3 + 1] += (y / r) * f; P[s * 3 + 2] += (z / r) * f;
      }
    }
    a.needsUpdate = true;
  }

  /** Direction droite et bas de fourche à sa place de pliage, le temps d'une mesure. */
  private placerBas() { this.pliure.poser(this.c.bas, 0); this.caisse.updateWorldMatrix(true, true); }

  /** Recul possible de la roue avant jusqu'à la mécanique pleine, m. Radiateur et collecteurs s'écrasent en chemin. */
  mesurerJeu(): number {
    const axe = new THREE.Vector3(0, -this.c.L, 0).applyMatrix4(this.pivotRepos), R = this.rayon * 0.95; let jeu = 0.36;
    for (const m of this.mailles) {
      if (m.role !== "caisse") continue;
      const P = m.repos.getAttribute("position").array as Float32Array;
      for (const c of coques(m.repos)) {
        if (c.max.z < axe.z || c.min.z > axe.z + 0.8 || c.min.y > axe.y + R || !dure(c, P)) continue;
        for (const s of c.sommets) {
          const h = P[s * 3 + 1] - axe.y, z = P[s * 3 + 2]; if (Math.abs(P[s * 3]) > 0.12 || Math.abs(h) > R || z < axe.z) continue;
          jeu = Math.min(jeu, z - axe.z - Math.sqrt(this.rayon ** 2 - h * h));
        }
      }
    }
    return borne(jeu, 0.12, 0.36);
  }

  /** Ce que balaient la roue et les tubes en reculant (radiateur, collecteurs, sabot, carter) se plaque devant eux au lieu d'être traversé. */
  private repousser() {
    this.placerBas();
    this.pivot.updateMatrix(); this.c.bas.updateMatrix();
    const M = this.pivot.matrix.clone().multiply(this.c.bas.matrix), N = M.clone().invert(), G = this.pivotRepos.clone().invert(), axe = new THREE.Vector3(0, -this.c.L, 0).applyMatrix4(this.pivotRepos);
    const q = new THREE.Vector3(), d = new THREE.Vector3(0, 0, 1).applyMatrix3(new THREE.Matrix3().setFromMatrix4(N)), o = new THREE.Vector3();
    const R = this.rayon + 0.006, A = d.y * d.y + d.z * d.z, haut = this.c.L - this.pliure.rentree + TE_BAS;
    const roue = this.mailles.find((m) => m.role === "roue")!.repos; roue.computeBoundingBox(); const demi = roue.boundingBox!.max.x + 0.012;
    // Le pneu écrasé contre le moteur recule moins que l'axe.
    const appui = reculRoue(this.choc, this.jeu!).appui;
    for (const m of this.mailles) {
      if (m.role !== "caisse") continue;
      const a = this.ouvrir(m), P = a.array as Float32Array, P0 = m.repos.getAttribute("position").array as Float32Array;
      for (let k = 0; k < P.length; k += 3) {
        if (P[k + 2] > axe.z + 1.1) continue;
        q.set(P[k], P[k + 1], P[k + 2]).applyMatrix4(N); let f = 0;
        if (P0[k + 2] > axe.z && Math.abs(q.x) < demi) {
          // Sortie du disque par l'arrière : |q + f·d| = R dans le plan de la roue.
          const B = q.y * d.y + q.z * d.z, C = q.y * q.y + q.z * q.z - R * R, D = B * B - A * C;
          if (D > 0) { const t = (-B + Math.sqrt(D)) / A, s = (B + A * t) / R; if (t > 0 && (C < 0 || B < 0)) f = t - appui * s * s; }
        }
        // Nez et bulle rabattus sur le pneu : ils s'étalent dessus.
        else if (P0[k + 2] <= axe.z && Math.abs(q.x) < demi) {
          const r = Math.hypot(q.y, q.z);
          if (r < R && r > 0.02) { q.y *= R / r; q.z *= R / r; o.copy(q).applyMatrix4(M); P[k] = o.x; P[k + 1] = o.y; P[k + 2] = o.z; continue; }
        }
        // Tubes et fourreaux, du moyeu au té.
        if (q.y > 0 && q.y < haut && Math.abs(q.x) < 0.155 && q.z < 0.036 && o.set(P0[k], P0[k + 1], P0[k + 2]).applyMatrix4(G).z > 0.02) f = Math.max(f, (0.036 - q.z) / d.z);
        if (f > 0) P[k + 2] += Math.min(f, 0.4);
      }
      a.needsUpdate = true;
    }
  }

  private arracher(M: THREE.Matrix4[], x: number, z: number, nx: number, nz: number, v: number): PieceMoto[] {
    const nb = v < 5.6 ? 0 : borne(Math.floor((v - 1) / 6), 1, 7), sortie: PieceMoto[] = [];
    if (!nb) return sortie;
    const mains = this.poignees.map((o) => this.caisse.worldToLocal(o.getWorldPosition(new THREE.Vector3())));
    const l: { m: Maille; i: number; c: Coque; b: THREE.Box3; o: THREE.Vector3; rang: number; maitre: boolean }[] = [];
    this.mailles.forEach((m, i) => {
      if (m.role === "roue" || m.role === "roueAr") return;
      for (const c of coques(m.repos)) {
        // Les tubes, l'étrier et les fourreaux plient, ils ne partent pas.
        if ((m.role === "fourche" && estTube(c.min, c.max)) || (m.role === "bas" && ((Math.abs(c.min.x + c.max.x) > 0.06 && c.max.x - c.min.x > 0.015) || c.max.y < this.rayon * 0.8))) continue;
        if (m.perdues.has(c) || c.taille < 0.012 || c.taille > (m.role === "bas" ? 1.15 : 0.85)) continue;
        const b = new THREE.Box3(c.min.clone(), c.max.clone()).applyMatrix4(M[i]), o = b.getCenter(new THREE.Vector3());
        // Poignées, réservoir, selle, moteur et cadre ne partent pas.
        if (mains.some((q) => q.distanceTo(o) < 0.1)) continue;
        const dehors = Math.abs(o.x) > 0.2 || Math.abs(o.z) > 0.5 || m.role !== "caisse";
        const maitre = c.taille > 0.1 && (c.metal < 0.5 || m.role === "bas") && dehors && !(Math.abs(o.x) < 0.07 && c.taille > 0.3 && Math.abs(o.z) < 0.55 && m.role === "caisse") && (m.role !== "bas" || (c.taille > 0.22 && nz > 0.4));
        const s = o.x * nx + o.z * nz, t = (o.x - x) * -nz + (o.z - z) * nx;
        l.push({ m, i, c, b, o, maitre, rang: s + Math.abs(t) * 0.45 - (m.role === "bas" ? (v > 13 ? 9 : 0) : Math.min(c.taille, 0.5) * 0.3) + ((c.sommets[0] * 7919) % 97) / 97 * 0.12 });
      }
    });
    const pris = new Set<Coque>();
    for (const e of l.filter((q) => q.maitre).sort((a, b) => a.rang - b.rang)) {
      if (sortie.length >= nb) break;
      if (pris.has(e.c)) continue;
      // Une pièce part avec ce qu'elle porte : miroir et sa coque, ampoule et cabochon.
      const zone = e.b.clone().expandByScalar(0.018); if (e.m.role === "bas") zone.min.y -= this.rayon; // ses tringles partent avec lui
      const lot = l.filter((q) => !pris.has(q.c) && (q === e || (q.c.taille < Math.max(0.2, e.c.taille) && zone.containsBox(q.b))));
      for (const q of lot) pris.add(q.c);
      sortie.push(this.detacher(lot, e.o));
    }
    return sortie;
  }

  private detacher(lot: { m: Maille; i: number; c: Coque }[], centre: THREE.Vector3): PieceMoto {
    const n = lot.reduce((t, q) => t + q.c.sommets.length, 0), noms = [["position", 3], ["normal", 3], ["color", 3], ["aMat", 4]] as const;
    const g = new THREE.BufferGeometry(), tab = noms.map(([, k]) => new Float32Array(n * k)), monde = new THREE.Vector3(), N = new THREE.Matrix3(), org = this.caisse.localToWorld(centre.clone());
    let j = 0, aire = 0, rayon = 0.05;
    for (const { m, c } of lot) {
      const a = this.ouvrir(m), G = m.mesh.geometry; N.getNormalMatrix(m.mesh.matrixWorld); aire += c.aire; m.perdues.add(c);
      for (const s of c.sommets) {
        monde.fromBufferAttribute(a, s).applyMatrix4(m.mesh.matrixWorld).sub(org); monde.toArray(tab[0], j * 3); rayon = Math.max(rayon, monde.length());
        monde.fromBufferAttribute(G.getAttribute("normal") as THREE.BufferAttribute, s).applyMatrix3(N).normalize().toArray(tab[1], j * 3);
        for (const k of [2, 3]) { const src = G.getAttribute(noms[k][0]), t = noms[k][1]; if (src) for (let q = 0; q < t; q++) tab[k][j * t + q] = src.array[s * t + q]; }
        j++;
      }
      // Dans la moto, la pièce se réduit à un point : rien à redessiner.
      const s0 = c.sommets[0], X = a.getX(s0), Y = a.getY(s0), Z = a.getZ(s0);
      for (const s of c.sommets) a.setXYZ(s, X, Y, Z);
      a.needsUpdate = true;
    }
    noms.forEach(([nom, k], q) => g.setAttribute(nom, new THREE.BufferAttribute(tab[q], k)));
    const objet = new THREE.Mesh(g, lot[0].m.mesh.material); objet.position.copy(org); objet.castShadow = objet.receiveShadow = true;
    // Coque en plastique de 3 mm, vue des deux côtés.
    return { objet, masse: borne(aire * 2.2, 0.08, 5), rayon: borne(rayon * 0.6, 0.05, 0.35) };
  }

  /**
   * Choc violent : la moto éclate. Fourche, tête de fourche, réservoir, selle et arrière, flancs partent en blocs,
   * les petites pièces de leur côté. Il reste sur place le moteur et le cadre.
   */
  eclater(): PieceMoto[] {
    this.caisse.updateWorldMatrix(true, true);
    const inv = this.caisse.matrixWorld.clone().invert(), blocs = new Map<string, { m: Maille; i: number; c: Coque }[]>(), b = new THREE.Box3(), o = new THREE.Vector3();
    this.mailles.forEach((m, i) => {
      if (m.role === "roue" || m.role === "roueAr") return;
      const M = inv.clone().multiply(m.mesh.matrixWorld);
      for (const c of coques(m.repos)) {
        if (m.perdues.has(c)) continue;
        b.set(c.min, c.max).applyMatrix4(M).getCenter(o);
        const cote = o.x < 0 ? "g" : "d";
        let nom: string;
        if (m.role === "bas") nom = "fourche";
        else if (m.role === "fourche") nom = o.y > 0.78 && Math.abs(o.x) > 0.12 ? "guidon" + cote : "tete";
        else if (c.metal > 0.5 && (c.taille > 0.45 || o.y < 0.62) && Math.abs(o.x) < 0.17 && Math.abs(o.z) < 0.5) continue;
        else if (o.z < -0.42) nom = "nez" + (c.taille > 0.25 ? cote : "");
        else if (o.z > 0.36) nom = o.y > 0.6 ? "arriere" : "pot" + cote;
        else if (o.y > 0.62) nom = o.z < 0.02 ? "reservoir" : "selle";
        else if (Math.abs(o.x) > 0.1) nom = "flanc" + cote;
        else continue;
        const l = blocs.get(nom); if (l) l.push({ m, i, c }); else blocs.set(nom, [{ m, i, c }]);
      }
    });
    const boite = new THREE.Box3();
    return [...blocs].map(([nom, lot]) => {
      boite.makeEmpty(); for (const q of lot) boite.union(b.set(q.c.min, q.c.max).applyMatrix4(inv.clone().multiply(q.m.mesh.matrixWorld)));
      const p = this.detacher(lot, boite.getCenter(new THREE.Vector3()));
      return { ...p, masse: nom === "fourche" ? 14 : nom === "reservoir" ? 9 : nom.startsWith("pot") ? 5 : p.masse };
    });
  }

  reparer() {
    for (const m of this.mailles) { if (m.mesh.geometry !== m.repos) { m.mesh.geometry.dispose(); m.mesh.geometry = m.repos; suivreLegere(m.mesh); } m.perdues.clear(); }
    this.choc = this.dos = this.pousse = this.sens = this.serrage = this.bras = this.travers = 0; this.pliure.droit();
    this.pivot.position.setFromMatrixPosition(this.pivotRepos); this.pivot.rotation.set(this.rotRepos, 0, 0); this.c.feu.position.copy(this.feuRepos);
  }
}
