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

/** Pliage du cadre derrière la colonne, rad : rien sous 40 km/h, une vingtaine de degrés à 160. */
const pli = (e: number) => borne((e - 11) * 0.0112, 0, 0.37);
/** Écrasement de la jante avant, m : rien sous 30 km/h. */
const plat = (e: number) => borne((e - 8) * 0.003, 0, 0.105);

export class FroissageMoto {
  /** Recul de l'axe avant dans le repère de la direction, m. */
  recul = 0;
  private mailles: Maille[];
  private caisse: THREE.Object3D;
  private poignees: THREE.Object3D[];
  /** Hauteur du té de fourche au-dessus de l'axe avant, m. */
  private fut: number;
  private voile = 0;
  /** Remontée des fourreaux dans les tubes, m. */
  remontee = 0;
  /** Vitesse équivalente déjà encaissée de face, m/s. */
  private choc = 0;
  private pousse = 0;
  private jeu: number | null = null;
  private pivot: THREE.Object3D;
  private pivotRepos: { z: number; x: number };
  private rayon: number;
  /** Avance de l'axe avant sur la colonne, m. */
  private chasse: number;
  private reculPose = 0;
  private remonteePosee = 0;

  constructor(caisse: THREE.Object3D, mailles: { mesh: THREE.Mesh; role: Role }[], poignees: THREE.Object3D[], fut: number, pivot: THREE.Object3D, rayon: number, chasse: number) {
    this.caisse = caisse; this.poignees = poignees; this.fut = fut; this.pivot = pivot; this.rayon = rayon; this.chasse = chasse;
    this.pivotRepos = { z: pivot.position.z, x: pivot.rotation.x };
    this.mailles = mailles.map((m) => ({ ...m, repos: m.mesh.geometry, perdues: new Set() }));
  }

  /** Le modèle vient de placer le train avant avec ces écarts. */
  noter() { this.reculPose = this.recul; this.remonteePosee = this.remontee; }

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
    // L'énergie croît comme v², la raideur aussi à mesure que tout se tasse : l'enfoncement suit la vitesse, sans palier jusqu'à l'éclatement.
    const prof = borne((v - 1.5) * 0.0095 + 0.02, 0.006, 0.44), long = Math.max(0.26, prof), large = 0.42 + prof * 0.5;
    const cotes = Math.abs(nx), arc = borne((v - 6) * 0.004, 0, 0.14) * cotes;
    const p = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3(), rot = new THREE.Matrix3(), boite = new THREE.Box3();
    let bord = Infinity;
    this.mailles.forEach((m, i) => {
      if (m.role === "bas" || m.role === "roue") return;
      m.repos.computeBoundingBox(); boite.copy(m.repos.boundingBox!).applyMatrix4(M[i]);
      bord = Math.min(bord, (nx > 0 ? boite.min.x : boite.max.x) * nx + (nz > 0 ? boite.min.z : boite.max.z) * nz);
    });
    const poids = (o: THREE.Vector3) => { const s = o.x * nx + o.z * nz - bord, t = (o.x - x) * -nz + (o.z - z) * nx; return Math.exp(-((s / long) ** 2) - (t / large) ** 2); };

    // Train avant. Chocs répétés : les énergies s'ajoutent.
    const frontal = z < 0 ? Math.max(0, nz) : 0, avant = this.choc, e = this.choc = Math.min(44, Math.hypot(avant, v * frontal));
    const roue = this.mailles.find((m) => m.role === "roue"), P0 = this.pivot.position.clone(), pousse = 0.42 * prof * poids(P0) * frontal;
    const dPli = pli(e) - pli(avant), dPousse = Math.min(pousse, 0.2 - this.pousse);
    this.pousse += dPousse;
    // Recul de l'axe : libre jusqu'au moteur, puis la roue s'écrase contre lui. Ce que ne donnent ni le cadre ni la colonne, les tubes le cintrent.
    const jeu = this.jeu ??= this.mesurerJeu(), libre = Math.max(0, (e - 2) * 0.0135), total = Math.min(libre, jeu) + Math.max(0, libre - jeu) * 0.5;
    const recul = Math.max(this.recul, total - this.pousse - pli(e) * this.fut * 0.95), dRecul = recul - this.recul;
    const dVoile = z < 0 ? borne((v - 3.5) * 0.0012, 0, 0.05 - this.voile) : 0, dPlat = plat(e) - plat(avant);

    this.mailles.forEach((m, i) => {
      if (m.role === "roue") {
        if (dVoile <= 0 && dPlat <= 0) return;
        const a = this.ouvrir(m), P = a.array as Float32Array, R = this.rayon;
        // Sens de l'écrasement dans le repère de la roue, qui a pu tourner.
        d.set(0, 0, 1).applyMatrix3(rot.setFromMatrix4(M[i]).invert());
        for (let k = 0; k < P.length; k += 3) {
          const r = Math.hypot(P[k + 1], P[k + 2]); if (r <= 1e-4) continue;
          P[k] += dVoile * (r / R) * Math.sin(2 * Math.atan2(P[k + 1], P[k + 2]));
          const s = (P[k + 1] * d.y + P[k + 2] * d.z) / R, c = s < 0 ? dPlat * s * s : -dPlat * 0.8 * s * s;
          P[k + 1] += c * d.y; P[k + 2] += c * d.z;
        }
        a.needsUpdate = true; return;
      }
      if (m.role === "bas") {
        if (dRecul <= 0) return;
        // Tube cintré : nul au té, `dRecul` à l'axe. La roue suit par `recul`, on n'écrit que l'écart.
        const a = this.ouvrir(m), P = a.array as Float32Array;
        for (let k = 0; k < P.length; k += 3) { const t = borne(1 - P[k + 1] / this.fut, 0, 1); P[k + 2] += dRecul * (t * t - 1); }
        a.needsUpdate = true; return;
      }
      const a = this.ouvrir(m), P = a.array as Float32Array, mats = m.repos.getAttribute("aMat")?.array as Float32Array | undefined, fourche = m.role === "fourche";
      rot.setFromMatrix4(M[i]).invert();
      for (let k = 0; k < P.length; k += 3) {
        // Les tubes hauts cintrent dans la continuité des fourreaux.
        if (fourche && dRecul > 0) { const t = borne(-P[k + 1] / this.fut, 0, 1); P[k + 2] += dRecul * t * t; }
        p.set(P[k], P[k + 1], P[k + 2]).applyMatrix4(M[i]); d.set(0, 0, 0);
        const w = poids(p), metal = Boolean(mats && mats[(k / 3) * 4 + 1] > 0.6);
        // Bas moteur et cadre encaissent, plastiques et tôles cèdent.
        if (w >= 0.03) {
          const plis = 1 + 0.55 * Math.sin(p.y * 31 + p.x * 11 + p.z * 17) * Math.sin(p.y * 13 - p.z * 23);
          // La direction recule d'un bloc avec la colonne : ses tubes restent dans l'axe, seul le reste s'écrase davantage.
          const f = fourche ? (metal && cotes < 0.7 ? 0 : Math.max(0, prof * w * plis * (metal ? 0.42 : 1) - dPousse)) : prof * w * plis * (metal ? 0.42 : 1);
          d.set(nx, -0.12, nz).multiplyScalar(f);
        }
        if (!fourche) {
          // Cadre plié derrière la colonne : l'avant bascule avec elle, l'arrière ne bouge pas.
          if (dPli > 0) {
            const t = borne((P0.z + 0.38 - p.z) / 0.38, 0, 1), g = t * t * (3 - 2 * t) * dPli;
            d.y += (p.z - P0.z) * g; d.z -= (p.y - P0.y) * g;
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
    this.pivot.position.z += dPousse; this.pivot.rotation.x -= dPli;
    // Rarement d'aplomb : le train avant part de travers, du côté opposé au point touché.
    this.pivot.rotation.y += (x > 0 ? 1 : -1) * dPli * 0.7;
    this.recul = recul; this.voile += Math.max(0, dVoile);
    // La colonne qui bascule enfoncerait la roue dans le sol : les fourreaux rentrent d'autant.
    if (roue && e > avant) {
      this.remontee = pli(e) * this.chasse;
      this.repousser(roue, q);
    }
    return arrachees;
  }

  /** Vide entre le pneu avant et la mécanique, m. */
  private mesurerJeu(): number {
    const inv = this.caisse.matrixWorld.clone().invert(), roue = this.mailles.find((m) => m.role === "roue"), axe = new THREE.Vector3(), p = new THREE.Vector3();
    if (!roue) return 0.2;
    axe.setFromMatrixPosition(roue.mesh.matrixWorld).applyMatrix4(inv);
    let jeu = 0.45;
    for (const m of this.mailles) {
      if (m.role !== "caisse") continue;
      const P = m.repos.getAttribute("position").array as Float32Array, mats = m.repos.getAttribute("aMat")?.array as Float32Array | undefined;
      for (let k = 0; k < P.length; k += 3) {
        if (Math.abs(P[k]) > 0.09 || (mats && mats[(k / 3) * 4 + 1] < 0.5)) continue;
        p.set(P[k], P[k + 1], P[k + 2]); const h = p.y - axe.y;
        if (Math.abs(h) < this.rayon * 0.8 && p.z > axe.z) jeu = Math.min(jeu, p.z - axe.z - Math.sqrt(this.rayon ** 2 - h * h));
      }
    }
    return borne(jeu, 0.06, 0.45);
  }

  /** Radiateur, collecteurs et sabot se plaquent devant la roue reculée au lieu de la traverser. */
  private repousser(roue: Maille, axe: THREE.Vector3) {
    const bas = roue.mesh.parent!, y = bas.position.y, z = bas.position.z;
    bas.position.y += this.remontee - this.remonteePosee; bas.position.z += this.recul - this.reculPose;
    this.caisse.updateWorldMatrix(true, true);
    axe.setFromMatrixPosition(roue.mesh.matrixWorld).applyMatrix4(this.caisse.matrixWorld.clone().invert());
    bas.position.y = y; bas.position.z = z;
    const R = this.rayon - plat(this.choc) * 0.8;
    for (const m of this.mailles) {
      if (m.role !== "caisse") continue;
      const a = m.mesh.geometry.getAttribute("position") as THREE.BufferAttribute, P = a.array as Float32Array;
      for (let k = 0; k < P.length; k += 3) {
        const h = P[k + 1] - axe.y; if (Math.abs(P[k]) > 0.12 || Math.abs(h) >= R) continue;
        const f = axe.z + Math.sqrt(R * R - h * h) - P[k + 2];
        if (f > 0 && P[k + 2] > axe.z - 0.05) P[k + 2] += Math.min(f, 0.16);
      }
      a.needsUpdate = true;
    }
  }

  private arracher(M: THREE.Matrix4[], x: number, z: number, nx: number, nz: number, v: number): PieceMoto[] {
    const nb = v < 4 ? 0 : borne(Math.floor((v - 1) / 6), 1, 7), sortie: PieceMoto[] = [];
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
    this.recul = this.voile = this.remontee = this.choc = this.pousse = this.reculPose = this.remonteePosee = 0;
    this.pivot.position.z = this.pivotRepos.z; this.pivot.rotation.x = this.pivotRepos.x; this.pivot.rotation.y = 0;
  }
}
