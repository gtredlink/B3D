/**
 * Moto accidentée : la fourche recule et cintre, la roue avant se voile, l'habillage s'enfonce, et de vraies pièces
 * du modèle (rétroviseurs, clignotants, bulle, garde-boue, flancs) s'en détachent.
 * Tout est réglé par `v`, vitesse équivalente du choc (m/s) : celle qui, contre un mur, dissiperait la même énergie par kilo de moto.
 */
import * as THREE from "three";
import { borne } from "./physique/maths.ts";

/** Coque fermée ou panneau d'un seul tenant dans un maillage fusionné. */
interface Coque { sommets: number[]; min: THREE.Vector3; max: THREE.Vector3; taille: number; metal: number; aire: number }
export interface PieceMoto { objet: THREE.Mesh; masse: number; rayon: number }
type Role = "caisse" | "fourche" | "bas" | "roue";
interface Maille { mesh: THREE.Mesh; role: Role; repos: THREE.BufferGeometry; perdues: Set<Coque> }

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

export class FroissageMoto {
  /** Recul de l'axe avant dans le repère de la direction, m. */
  recul = 0;
  private mailles: Maille[];
  private caisse: THREE.Object3D;
  private poignees: THREE.Object3D[];
  /** Hauteur du té de fourche au-dessus de l'axe avant, m. */
  private fut: number;
  private voile = 0;

  constructor(caisse: THREE.Object3D, mailles: { mesh: THREE.Mesh; role: Role }[], poignees: THREE.Object3D[], fut: number) {
    this.caisse = caisse; this.poignees = poignees; this.fut = fut;
    this.mailles = mailles.map((m) => ({ ...m, repos: m.mesh.geometry, perdues: new Set() }));
  }

  /** Copie de travail : la géométrie de repos est partagée et doit rester intacte. */
  private ouvrir(m: Maille) {
    if (m.mesh.geometry === m.repos) m.mesh.geometry = m.repos.clone();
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
    // Énergie au carré de la vitesse, tôle et tubes de plus en plus raides : l'enfoncement suit à peu près la vitesse.
    const prof = borne((v - 1.5) * 0.028, 0.006, 0.36), frontal = Math.max(0, nz) * (z < 0 ? 1 : 0);
    const dRecul = Math.min(0.2 - this.recul, frontal * borne((v - 2) * 0.018, 0, 0.2)), dVoile = Math.min(0.045 - this.voile, borne((v - 3.5) * 0.0034, 0, 0.045) * (z < 0 ? 1 : 0));
    const p = new THREE.Vector3(), d = new THREE.Vector3(), rot = new THREE.Matrix3();
    let bord = Infinity;
    const boite = new THREE.Box3();
    this.mailles.forEach((m, i) => {
      if (m.role === "bas" || m.role === "roue") return;
      m.repos.computeBoundingBox(); boite.copy(m.repos.boundingBox!).applyMatrix4(M[i]);
      bord = Math.min(bord, (nx > 0 ? boite.min.x : boite.max.x) * nx + (nz > 0 ? boite.min.z : boite.max.z) * nz);
    });
    this.mailles.forEach((m, i) => {
      if (m.role === "roue") {
        if (dVoile <= 0) return;
        const a = this.ouvrir(m), P = a.array as Float32Array;
        for (let k = 0; k < P.length; k += 3) { const r = Math.hypot(P[k + 1], P[k + 2]); if (r > 1e-4) P[k] += dVoile * (r / 0.3) * Math.sin(2 * Math.atan2(P[k + 1], P[k + 2])); }
        a.needsUpdate = true; return;
      }
      if (m.role === "bas") {
        if (dRecul <= 0) return;
        // Tube cintré : nul au té, `dRecul` à l'axe. La roue suit par `recul`, on n'écrit que l'écart.
        const a = this.ouvrir(m), P = a.array as Float32Array;
        for (let k = 0; k < P.length; k += 3) { const t = borne(1 - P[k + 1] / this.fut, 0, 1); P[k + 2] += dRecul * (t * t - 1); }
        a.needsUpdate = true; return;
      }
      const a = this.ouvrir(m), P = a.array as Float32Array, mats = m.repos.getAttribute("aMat")?.array as Float32Array | undefined;
      rot.setFromMatrix4(M[i]).invert();
      for (let k = 0; k < P.length; k += 3) {
        // Les tubes hauts cintrent dans la continuité des fourreaux.
        if (m.role === "fourche" && dRecul > 0) { const t = borne(-P[k + 1] / this.fut, 0, 1); P[k + 2] += dRecul * t * t; }
        p.set(P[k], P[k + 1], P[k + 2]).applyMatrix4(M[i]);
        const s = p.x * nx + p.z * nz - bord, t = (p.x - x) * -nz + (p.z - z) * nx, w = Math.exp(-((s / 0.26) ** 2) - (t / 0.42) ** 2);
        if (w < 0.03) continue;
        // Bas moteur et cadre encaissent, plastiques et tôles cèdent.
        const dur = mats && mats[(k / 3) * 4 + 1] > 0.6 ? 0.42 : 1, pli = 1 + 0.55 * Math.sin(p.y * 31 + p.x * 11 + p.z * 17) * Math.sin(p.y * 13 - p.z * 23);
        d.set(nx, -0.12, nz).multiplyScalar(prof * w * dur * pli).applyMatrix3(rot);
        P[k] += d.x; P[k + 1] += d.y; P[k + 2] += d.z;
      }
      a.needsUpdate = true;
    });
    this.recul += Math.max(0, dRecul); this.voile += Math.max(0, dVoile);
    return arrachees;
  }

  private arracher(M: THREE.Matrix4[], x: number, z: number, nx: number, nz: number, v: number): PieceMoto[] {
    const nb = v < 4 ? 0 : borne(Math.floor((v - 1) / 6), 1, 5), sortie: PieceMoto[] = [];
    if (!nb) return sortie;
    const mains = this.poignees.map((o) => this.caisse.worldToLocal(o.getWorldPosition(new THREE.Vector3())));
    const l: { m: Maille; i: number; c: Coque; b: THREE.Box3; o: THREE.Vector3; rang: number; maitre: boolean }[] = [];
    this.mailles.forEach((m, i) => {
      if (m.role === "roue") return;
      for (const c of coques(m.repos)) {
        if (m.perdues.has(c) || c.taille < 0.012 || c.taille > (m.role === "bas" ? 1.15 : 0.85)) continue;
        const b = new THREE.Box3(c.min.clone(), c.max.clone()).applyMatrix4(M[i]), o = b.getCenter(new THREE.Vector3());
        // Poignées, réservoir, selle, moteur et cadre ne partent pas.
        if (mains.some((q) => q.distanceTo(o) < 0.1)) continue;
        const dehors = Math.abs(o.x) > 0.2 || Math.abs(o.z) > 0.5 || m.role !== "caisse";
        const maitre = c.taille > 0.1 && c.metal < 0.5 && dehors && !(Math.abs(o.x) < 0.07 && c.taille > 0.3 && Math.abs(o.z) < 0.55 && m.role === "caisse") && (m.role !== "bas" || (c.taille > 0.22 && nz > 0.4));
        const s = o.x * nx + o.z * nz, t = (o.x - x) * -nz + (o.z - z) * nx;
        l.push({ m, i, c, b, o, maitre, rang: s + Math.abs(t) * 0.45 - (m.role === "bas" ? 0 : Math.min(c.taille, 0.5) * 0.3) + ((c.sommets[0] * 7919) % 97) / 97 * 0.12 });
      }
    });
    const pris = new Set<Coque>();
    for (const e of l.filter((q) => q.maitre).sort((a, b) => a.rang - b.rang)) {
      if (sortie.length >= nb) break;
      if (pris.has(e.c)) continue;
      // Une pièce part avec ce qu'elle porte : miroir et sa coque, ampoule et cabochon.
      const zone = e.b.clone().expandByScalar(0.018), lot = l.filter((q) => !pris.has(q.c) && (q === e || (q.c.taille < Math.max(0.2, e.c.taille) && zone.containsBox(q.b))));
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
      if (m.role === "roue") return;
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
    for (const m of this.mailles) { if (m.mesh.geometry !== m.repos) { m.mesh.geometry.dispose(); m.mesh.geometry = m.repos; } m.perdues.clear(); }
    this.recul = this.voile = 0;
  }
}
