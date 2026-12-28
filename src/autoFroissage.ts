/**
 * Tôle froissée continue : le déplacement d'un sommet ne dépend que de sa position de repos,
 * donc les sommets confondus bougent ensemble et la carrosserie ne s'ouvre jamais en éclats.
 * Chaque choc écrase la caisse en accordéon le long de sa direction, la cellule habitacle résiste,
 * le pavillon flambe, la peinture s'érafle et les vitres s'étoilent puis disparaissent.
 */
import * as THREE from "three";

/** Bruit de valeur lissé, entre -1 et 1, fonction de la seule position. */
function bruit(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let fx = x - xi, fy = y - yi, fz = z - zi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const h = (i: number, j: number, k: number) => {
    let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
  };
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), fx), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), fx), fy),
    l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), fx), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), fx), fy), fz);
}

/** Soudure des sommets confondus d'une géométrie non indexée : un groupe par position de repos. */
interface Soudure {
  groupe: Uint32Array; nb: number;
  /** Position de repos de chaque groupe. */
  repos: Float32Array;
  /** Faces de chaque groupe, rangées à la suite : debut[g] .. debut[g + 1]. */
  debut: Uint32Array; faces: Uint32Array;
}
const soudures = new WeakMap<THREE.BufferGeometry, Soudure>();
function souder(geo: THREE.BufferGeometry): Soudure {
  const p = geo.getAttribute("position").array as Float32Array, n = p.length / 3;
  const groupe = new Uint32Array(n), ids = new Map<number, number>(), repos: number[] = [];
  for (let i = 0; i < n; i++) {
    // Pas de 2 mm sur ±40 m : la clé tient dans un entier exact.
    const cle = (Math.round(p[i * 3] * 500) + 20000) * 1600000000 + (Math.round(p[i * 3 + 1] * 500) + 20000) * 40000 + Math.round(p[i * 3 + 2] * 500) + 20000;
    let g = ids.get(cle);
    if (g === undefined) { g = ids.size; ids.set(cle, g); repos.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); }
    groupe[i] = g;
  }
  const nb = ids.size, debut = new Uint32Array(nb + 1);
  for (let i = 0; i < n; i++) debut[groupe[i] + 1]++;
  for (let g = 0; g < nb; g++) debut[g + 1] += debut[g];
  const curseur = debut.slice(0, nb), faces = new Uint32Array(n);
  for (let i = 0; i < n; i++) faces[curseur[groupe[i]]++] = (i / 3) | 0;
  return { groupe, nb, repos: new Float32Array(repos), debut, faces };
}

/**
 * Recoupe les grandes facettes pour que la tôle ait de quoi se plisser. La règle ne dépend que de la longueur
 * de chaque arête : deux triangles voisins coupent leur arête commune au même point, sans fissure.
 */
const affinees = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
export function affiner(geo: THREE.BufferGeometry, pas = 0.15): THREE.BufferGeometry {
  const deja = affinees.get(geo);
  if (deja) return deja;
  const src = geo.index ? geo.toNonIndexed() : geo, noms = ["position", "normal", "color", "uv"].filter((n) => src.getAttribute(n)), tailles = noms.map((n) => src.getAttribute(n).itemSize), T = tailles.reduce((a, b) => a + b, 0);
  let tris: number[][] = [];
  const nv = src.getAttribute("position").count, lire = (i: number) => { const v: number[] = []; for (const n of noms) { const a = src.getAttribute(n); for (let k = 0; k < a.itemSize; k++) v.push(a.getComponent(i, k)); } return v; };
  for (let i = 0; i < nv; i += 3) tris.push([...lire(i), ...lire(i + 1), ...lire(i + 2)]);
  const p2 = pas * pas;
  for (let passe = 0; passe < 4; passe++) {
    const suite: number[][] = [];
    let coupe = false;
    for (const t of tris) {
      const S = [t.slice(0, T), t.slice(T, 2 * T), t.slice(2 * T)];
      const long = (a: number[], b: number[]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 > p2;
      const mil = (a: number[], b: number[]) => a.map((x, k) => (x + b[k]) / 2);
      const c = [long(S[0], S[1]), long(S[1], S[2]), long(S[2], S[0])], n = +c[0] + +c[1] + +c[2];
      if (n === 0) { suite.push(t); continue; }
      coupe = true;
      const tri = (a: number[], b: number[], d: number[]) => suite.push([...a, ...b, ...d]);
      if (n === 3) {
        const m0 = mil(S[0], S[1]), m1 = mil(S[1], S[2]), m2 = mil(S[2], S[0]);
        tri(S[0], m0, m2); tri(m0, S[1], m1); tri(m2, m1, S[2]); tri(m0, m1, m2);
      } else if (n === 1) {
        const k = c.indexOf(true), A = S[k], B = S[(k + 1) % 3], C = S[(k + 2) % 3], m = mil(A, B);
        tri(A, m, C); tri(m, B, C);
      } else {
        // Deux arêtes coupées : celle qui reste entière va de A à B.
        const k = c.indexOf(false), A = S[k], B = S[(k + 1) % 3], C = S[(k + 2) % 3], mb = mil(B, C), ma = mil(C, A);
        tri(C, ma, mb); tri(ma, A, mb); tri(A, B, mb);
      }
    }
    tris = suite;
    if (!coupe || tris.length > 60000) break;
  }
  const out = new THREE.BufferGeometry();
  let decal = 0;
  noms.forEach((nom, j) => {
    const q = tailles[j], d = decal, a = new Float32Array(tris.length * 3 * q); decal += q;
    tris.forEach((t, i) => { for (let s = 0; s < 3; s++) for (let k = 0; k < q; k++) a[(i * 3 + s) * q + k] = t[s * T + d + k]; });
    if (nom === "normal") for (let i = 0; i < a.length; i += 3) { const l = Math.hypot(a[i], a[i + 1], a[i + 2]) || 1; a[i] /= l; a[i + 1] /= l; a[i + 2] /= l; }
    out.setAttribute(nom, new THREE.BufferAttribute(a, q));
  });
  affinees.set(geo, out);
  return out;
}

/** Cinq bruits par groupe (3 pour les plis, 2 pour grain/rayure de peinture), calculés une fois. */
const bruitsFaits = new WeakMap<Soudure, Float32Array>();
function bruits(s: Soudure) {
  let b = bruitsFaits.get(s);
  if (!b) {
    b = new Float32Array(s.nb * 5);
    for (let g = 0; g < s.nb; g++) {
      const x = s.repos[g * 3], y = s.repos[g * 3 + 1], z = s.repos[g * 3 + 2];
      b[g * 5] = bruit(x * 1.6 + 11, y * 1.6, z * 1.6);
      b[g * 5 + 1] = bruit(x * 1.6, y * 1.6 + 7, z * 1.6 + 3);
      b[g * 5 + 2] = bruit(x * 2.5, y * 2.5, z * 2.5);
      b[g * 5 + 3] = 0.5 + 0.5 * bruit(x * 17, y * 17, z * 17);
      b[g * 5 + 4] = 0.5 + 0.5 * bruit(x * 2.5, y * 38, z * 2.5);
    }
    bruitsFaits.set(s, b);
  }
  return b;
}

/** Pavillon écrasé par le sol pendant un tonneau : point (x, z), enfoncement vers le bas. */
interface Tassement { x: number; z: number; prof: number }
interface Choc { x: number; z: number; nx: number; nz: number; prof: number; rayon: number; total: boolean; forme?: FormeChoc }
/** Ce qui a été touché : un mur aplatit, un poteau entaille en V, le reste bosselle. */
export type FormeChoc = "mur" | "poteau";
/** Panneau qui joue sur ses fixations après le choc. */
interface Panneau { nom: string; debut: number; nombre: number; geste: "capot" | "coffre" | "pendre"; angle: number }
interface Piece {
  dep: Float32Array; usure: Float32Array; suie: Float32Array; crete: Float32Array; bouge: Uint8Array;
  fn: Float32Array; fu: Float32Array; mat: Uint8Array;
  mesh: THREE.Mesh; s: Soudure; pos0: Float32Array; norm0: Float32Array | null; coul0: Float32Array | null; dz: number; b: Float32Array;
  genre: Genre; uv0: Float32Array | null; caches: [number, number][]; masqueSommets: Uint8Array | null; panneaux: Panneau[];
  /** Tôle affichée au début du froissement et tôle visée. */
  de: Float32Array | null; vers: Float32Array | null;
}
/** Durée du froissement à l'écran, en ms. */
const DUREE = 170;
/** Tôle peinte, vitrage à opacité par sommet, ou optique qui s'éteint. */
export type Genre = "tole" | "verre" | "feu";

const METAL = [0.42, 0.44, 0.47], SUIE = [0.14, 0.14, 0.16], ETOILE = [0.64, 0.69, 0.72], TROU = [0.04, 0.042, 0.046];
// Seuil de pli vif relevé (~58°) pour des bosses douces sans facettes miroir.
const COS_PLI = Math.cos(1.02), MAX_CHOCS = 8;
/** Enfoncement maximal du pavillon (m) : la tête du conducteur garde sa place. */
const TOIT_MAX = 0.22;

export interface OptionsFroissage {
  /** Couleurs de sommet tenues pour du vitrage (hexadécimal). */
  vitres?: number[];
  /** Décalage en z entre le repère des chocs et celui des maillages. */
  dz?: number;
  /** Demi-longueur et demi-largeur de la cellule habitacle, en part de la caisse. */
  cellule?: [number, number];
}

export class Froisseur {
  private pieces: Piece[] = [];
  private chocs: Choc[] = [];
  private toits: Tassement[] = [];
  private x0 = Infinity; private x1 = -Infinity; private y1 = -Infinity; private z0 = Infinity; private z1 = -Infinity;
  private vitres: [number, number, number][];
  private cellule: [number, number];
  private sale = false; private dernier = -1e9;
  /** Enfoncement le plus fort subi, en mètres. */
  pire = 0;
  /** En jeu, la tôle se plie sur quelques images au lieu de sauter à sa forme finale (coupé dans les tests). */
  static anime = false;
  private debut = -1;

  /** Les géométries doivent appartenir en propre aux maillages (elles sont modifiées) ; `source` sert de clé de cache pour la soudure. */
  constructor(maillages: { mesh: THREE.Mesh; source?: THREE.BufferGeometry; genre?: Genre }[], o: OptionsFroissage = {}) {
    this.vitres = (o.vitres ?? []).map((c) => new THREE.Color(c).toArray() as [number, number, number]);
    this.cellule = o.cellule ?? [0.2, 0.42];
    for (const { mesh, source, genre } of maillages) {
      if (mesh.geometry.index) mesh.geometry = mesh.geometry.toNonIndexed();
      const geo = mesh.geometry, cle = source && !source.index ? source : geo;
      let s = soudures.get(cle);
      if (!s) soudures.set(cle, (s = souder(geo)));
      const pos = geo.getAttribute("position").array as Float32Array, n = geo.getAttribute("normal"), c = geo.getAttribute("color");
      const nf = pos.length / 9, nv = pos.length / 3, nb = s.nb;
      const gGenre = genre ?? "tole";
      const uv0 = gGenre === "tole" ? (geo.getAttribute("uv") ? new Float32Array(geo.getAttribute("uv").array as Float32Array) : null) : null;
      this.pieces.push({
        mesh, s, pos0: new Float32Array(pos), norm0: n ? new Float32Array(n.array as Float32Array) : null, coul0: c ? new Float32Array(c.array as Float32Array) : null,
        dz: o.dz ?? 0, b: bruits(s), genre: gGenre, uv0, caches: [], masqueSommets: null, panneaux: [], de: null, vers: null,
        dep: new Float32Array(nb * 3), usure: new Float32Array(nb), suie: new Float32Array(nb), crete: new Float32Array(nb), bouge: new Uint8Array(nb),
        fn: new Float32Array(nf * 3), fu: new Float32Array(nf * 3), mat: new Uint8Array(uv0 ? nv : 0),
      });
      for (let i = 0; i < pos.length; i += 3) {
        this.x0 = Math.min(this.x0, pos[i]); this.x1 = Math.max(this.x1, pos[i]); this.y1 = Math.max(this.y1, pos[i + 1]);
        this.z0 = Math.min(this.z0, pos[i + 2]); this.z1 = Math.max(this.z1, pos[i + 2]);
      }
    }
  }

  /** Choc au point (x, z) du repère des maillages, de direction (nx, nz), d'enfoncement `prof` mètres sur un rayon `rayon`. */
  frapper(x: number, z: number, nx: number, nz: number, prof: number, rayon: number, total = false, forme?: FormeChoc) {
    const cx = (this.x0 + this.x1) / 2, cz = (this.z0 + this.z1) / 2;
    let l = Math.hypot(nx, nz);
    if (l < 1e-4) { nx = cx - x; nz = cz - z; l = Math.hypot(nx, nz) || 1; }
    nx /= l; nz /= l;
    // La normale doit entrer dans la caisse.
    if (nx * (cx - x) + nz * (cz - z) < 0) { nx = -nx; nz = -nz; }
    // Ramène le point sur le bord de la caisse : un choc ne part jamais de l'intérieur.
    x = Math.min(this.x1, Math.max(this.x0, x)); z = Math.min(this.z1, Math.max(this.z0, z));
    if (forme === "poteau" && !total) { rayon = 0.26 + prof * 0.35; prof = Math.min(0.95, prof * 1.3); }
    else if (forme === "mur" && !total) rayon = Math.min(2.6, rayon * 0.8 + prof * 3.2);
    const proche = this.chocs.find((c) => Math.hypot(c.x - x, c.z - z) < 0.55 && c.nx * nx + c.nz * nz > 0.6);
    if (proche) {
      const avant = proche.prof;
      proche.prof = Math.min(Math.max(avant, prof) * 1.25, Math.hypot(avant, prof)); proche.rayon = Math.max(proche.rayon, rayon); proche.total ||= total;
      if (proche.prof < avant * 1.02 && proche.total === total) return;
    } else {
      this.chocs.push({ x, z, nx, nz, prof, rayon, total, forme });
      if (this.chocs.length > MAX_CHOCS) this.chocs.splice(this.chocs.reduce((m, c, i, t) => (c.prof < t[m].prof ? i : m), 0), 1);
    }
    this.pire = Math.max(this.pire, prof);
    this.sale = true;
    // Les contacts qui se suivent de près sont regroupés : au plus un recalcul tous les 90 ms.
    if (performance.now() - this.dernier > 90) this.rafraichir();
  }

  /** Le pavillon cogne le sol au point (x, z) : il s'enfonce de `prof` mètres, les montants se couchent vers l'intérieur. Les coups au même endroit s'ajoutent. */
  tasser(x: number, z: number, prof: number) {
    const proche = this.toits.find((t) => t.x * x > 0 && Math.abs(t.z - z) < 0.6);
    if (proche) {
      if (proche.prof >= TOIT_MAX) return;
      proche.prof = Math.min(TOIT_MAX, Math.hypot(proche.prof, prof));
    } else if (this.toits.length < 6) this.toits.push({ x, z, prof: Math.min(TOIT_MAX, prof) });
    this.sale = true;
    if (performance.now() - this.dernier > 90) this.rafraichir();
  }

  /** À appeler à chaque image : applique les chocs en attente. */
  rafraichir() {
    if (!this.sale) { this.animer(); return; }
    this.sale = false; this.dernier = performance.now();
    this.appliquer();
  }

  /** Avance le froissement en cours : la tôle dépasse un peu sa forme finale puis revient (retour élastique). */
  private animer() {
    if (this.debut < 0) return;
    const t = Math.min(1, (performance.now() - this.debut) / DUREE), r = t - 1, k = t >= 1 ? 1 : 1 + 2.1 * r * r * r + 1.1 * r * r;
    for (const p of this.pieces) {
      if (!p.de || !p.vers) continue;
      const a = p.mesh.geometry.getAttribute("position") as THREE.BufferAttribute, x = a.array as Float32Array, d = p.de, v = p.vers;
      if (k === 1) { x.set(v); p.de = p.vers = null; } else for (let i = 0; i < x.length; i++) x[i] = d[i] + (v[i] - d[i]) * k;
      a.needsUpdate = true;
      this.masquer(p);
    }
    if (t >= 1) this.debut = -1;
  }

  /** Un panneau joue sur ses fixations : capot plié en toit de tente, coffre qui bâille, pare-chocs qui pend d'un côté (signe de l'angle). */
  dejeter(mesh: THREE.Mesh, nom: string, plage: [number, number], geste: Panneau["geste"], angle: number) {
    const p = this.pieces.find((q) => q.mesh === mesh);
    if (!p || !plage[1]) return;
    const deja = p.panneaux.find((q) => q.nom === nom);
    if (deja) { if (Math.abs(angle) > Math.abs(deja.angle)) deja.angle = angle; }
    else p.panneaux.push({ nom, debut: plage[0], nombre: plage[1], geste, angle });
    this.sale = true;
  }
  private plierPanneau(p: Piece, a: Float32Array, q: Panneau, usure: Float32Array) {
    const i0 = q.debut * 3, i1 = i0 + q.nombre * 3;
    let zA = Infinity, zB = -Infinity, xA = Infinity, xB = -Infinity, yM = 0, n = 0;
    for (let i = i0; i < i1; i += 3) { zA = Math.min(zA, a[i + 2]); zB = Math.max(zB, a[i + 2]); xA = Math.min(xA, a[i]); xB = Math.max(xB, a[i]); }
    if (q.geste === "pendre") {
      // Tient encore d'un côté : l'autre bout descend vers le sol.
      const pivot = q.angle > 0 ? xA : xB, sens = Math.sign(q.angle), t = Math.abs(q.angle);
      for (let i = i0; i < i1; i += 3) { const d = (a[i] - pivot) * sens; a[i + 1] = Math.max(0.03, a[i + 1] - d * Math.sin(t)); a[i] = pivot + sens * d * Math.cos(t); }
    } else {
      // Charnière au pied du pare-brise (capot) ou de la lunette (coffre), pli au milieu pour le capot.
      const av = q.geste === "capot", zP = av ? zB : zA, sens = av ? -1 : 1, L = zB - zA, bord = L * 0.12;
      for (let i = i0; i < i1; i += 3) if ((a[i + 2] - zP) * sens < bord) { yM += a[i + 1]; n++; }
      yM /= Math.max(1, n);
      const pli = av ? L * 0.52 : L * 2, S = Math.sin(q.angle), C = Math.cos(q.angle), b2 = av ? -q.angle * 0.75 : 0, S2 = Math.sin(b2), C2 = Math.cos(b2);
      for (let i = i0; i < i1; i += 3) {
        const d = Math.max(0, (a[i + 2] - zP) * sens), h = a[i + 1] - yM, d1 = Math.min(d, pli), d2 = d - d1;
        a[i + 1] = yM + d1 * S + d2 * S2 + h * (d2 > 0 ? C2 : C); a[i + 2] = zP + sens * (d1 * C + d2 * C2 - h * (d2 > 0 ? S2 : S));
      }
    }
    for (let i = q.debut; i < q.debut + q.nombre; i++) { const g = p.s.groupe[i]; p.bouge[g] = 1; usure[g] = Math.max(usure[g], 0.08); }
  }

  /** Déplacement de la tôle au point de repos donné (repère des chocs) : pour entraîner roues et accessoires. */
  deplacement(x: number, y: number, z: number, cible = new THREE.Vector3(), marge = 0.45) {
    cible.set(0, 0, 0);
    for (const c of this.chocs) {
      const D = this.utile(c), Lc = Math.max(2.4 * D, 0.9), R = c.total ? Math.max(c.rayon, (this.x1 - this.x0) * 0.9) : c.rayon;
      const rx = x - c.x, rz = z - c.z, sl = Math.max(0, rx * c.nx + rz * c.nz - marge), u = -rx * c.nz + rz * c.nx;
      const wl = c.total ? 0.45 + 0.55 * Math.exp(-((u / R) ** 2)) : Math.exp(-((u / R) ** 2)), q = Math.max(0, 1 - sl / Lc), recul = D * wl * q * q;
      cible.x += c.nx * recul; cible.z += c.nz * recul;
    }
    return cible.set(cible.x, y * 0, cible.z);
  }

  get intact() { return this.chocs.length === 0 && this.toits.length === 0; }

  reparer() {
    const cache = this.pieces.some((p) => p.caches.length || p.masqueSommets !== null);
    if (this.intact && !cache) return;
    for (const p of this.pieces) { p.caches.length = 0; p.masqueSommets = null; p.panneaux.length = 0; p.de = p.vers = null; }
    this.debut = -1;
    if (this.intact) { for (const p of this.pieces) { const a = p.mesh.geometry.getAttribute("position") as THREE.BufferAttribute; (a.array as Float32Array).set(p.pos0); a.needsUpdate = true; } return; }
    this.chocs.length = this.toits.length = 0; this.pire = 0; this.sale = false;
    for (const p of this.pieces) {
      const g = p.mesh.geometry;
      const fixe = (nom: string, t: Float32Array | null) => { if (!t) return; const a = g.getAttribute(nom) as THREE.BufferAttribute; (a.array as Float32Array).set(t); a.needsUpdate = true; };
      fixe("position", p.pos0); fixe("normal", p.norm0); fixe("color", p.coul0); fixe("uv", p.uv0);
      this.masquer(p);
      g.computeBoundingSphere();
    }
  }

  /** Retire de l'affichage une plage de sommets d'un maillage (pièce arrachée) : ses triangles sont réduits à un point. */
  cacher(mesh: THREE.Mesh, debut: number, nombre: number) {
    const p = this.pieces.find((q) => q.mesh === mesh);
    if (!p || !nombre) return;
    p.caches.push([debut, nombre]);
    this.masquer(p);
  }
  /** Retire de l'affichage les sommets marqués (ex. vitres éclatées) sans modifier les plages des pièces. */
  masquerSommets(mesh: THREE.Mesh, masque: Uint8Array | null) {
    const p = this.pieces.find((q) => q.mesh === mesh);
    if (!p) return;
    const etait = p.masqueSommets !== null;
    p.masqueSommets = masque;
    if (masque) this.masquer(p);
    else if (etait) {
      const a = p.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
      (a.array as Float32Array).set(p.pos0);
      a.needsUpdate = true;
      this.masquer(p);
    }
  }
  private masquer(p: Piece) {
    if (!p.caches.length && !p.masqueSommets) return;
    const a = p.mesh.geometry.getAttribute("position") as THREE.BufferAttribute, t = a.array as Float32Array;
    for (const [d, n] of p.caches) for (let i = d; i < d + n; i++) { t[i * 3] = 0; t[i * 3 + 1] = -30; t[i * 3 + 2] = 0; }
    const m = p.masqueSommets;
    if (m) for (let i = 0; i < m.length; i++) if (m[i]) { t[i * 3] = 0; t[i * 3 + 1] = -30; t[i * 3 + 2] = 0; }
    a.needsUpdate = true;
  }

  /** Profondeur utile d'un choc : la cellule habitacle ne cède que du tiers de ce qui la dépasse. */
  private utile(c: Choc) {
    const L = this.z1 - this.z0, l = this.x1 - this.x0, cz = (this.z0 + this.z1) / 2, cx = (this.x0 + this.x1) / 2;
    const a = l * this.cellule[1], b = L * this.cellule[0];
    // Intersection du rayon (point, normale) avec l'ellipse de la cellule.
    const px = (c.x - cx) / a, pz = (c.z - cz) / b, dx = c.nx / a, dz = c.nz / b;
    const A = dx * dx + dz * dz, B = px * dx + pz * dz, C = px * px + pz * pz - 1, delta = B * B - A * C;
    let libre = delta > 0 ? (-B - Math.sqrt(delta)) / A : Math.hypot(L, l) * 0.35;
    libre = Math.max(0.1, libre) * 0.82;
    // De côté, longerons, pieds milieu et barres de porte tiennent bien mieux que les zones programmées pour se plisser devant et derrière.
    return (c.prof <= libre ? c.prof : libre + (c.prof - libre) * 0.3) * (1 - 0.4 * c.nx * c.nx);
  }

  private appliquer() {
    const anime = Froisseur.anime;
    if (anime) this.debut = performance.now();
    const h = this.y1, cxm = (this.x0 + this.x1) / 2, czm = (this.z0 + this.z1) / 2, yAxe = h * 0.42, yCeinture = h * 0.62;
    const prep = this.chocs.map((c) => {
      const D = this.utile(c), Lc = Math.max(2.4 * D, 0.9);
      // Grands plis doux (longueur d'onde augmentée) pour éviter l'aspect froissé en éclats.
      return { c, D, Lc, R: c.total ? Math.max(c.rayon, (this.x1 - this.x0) * 0.9) : c.rayon, lambda: 0.34 + 0.12 * D, sMil: (cxm - c.x) * c.nx + (czm - c.z) * c.nz, flanc: c.nx * c.nx, max: (c.total ? 1.35 : 0.8) * (1 - 0.45 * c.nx * c.nx) };
    });
    for (const p of this.pieces) {
      const { s, dep, usure, suie, crete, bouge, b } = p, geo = p.mesh.geometry, nb = s.nb;
      const estVerre = p.genre === "verre";
      dep.fill(0); usure.fill(0); suie.fill(0); crete.fill(0); bouge.fill(0);
      let bougeQuelque = false;
      for (let g = 0; g < nb; g++) {
        const ox = s.repos[g * 3], oy = s.repos[g * 3 + 1], oz = s.repos[g * 3 + 2] + p.dz;
        let dx = 0, dy = 0, dz = 0, borneMax = 0.4;
        for (let ci = 0; ci < prep.length; ci++) {
          const pr = prep[ci], c = pr.c;
          const rx = ox - c.x, rz = oz - c.z;
          const sl = rx * c.nx + rz * c.nz;
          if (sl < -0.3 || (sl > pr.Lc * 1.3 && !(c.total && oy > yCeinture))) continue;
          // La garniture de porte suit la tôle qui la porte : elle ne doit pas la traverser.
          const slp = Math.max(0, sl - (p.genre === "feu" ? 0.17 * pr.flanc : 0));
          const u = -rx * c.nz + rz * c.nx;
          if (!c.total && Math.abs(u) > pr.R * 2.15) continue;
          const wl = c.total ? 0.45 + 0.55 * Math.exp(-((u / pr.R) ** 2)) : Math.exp(-((u / pr.R) ** 2));
          if (wl < 0.01) continue;
          const D = pr.D, Lc = pr.Lc, lambda = pr.lambda, sMil = pr.sMil;
          const b1 = b[g * 5], b2 = b[g * 5 + 1], b3 = b[g * 5 + 2];
          borneMax = Math.max(borneMax, pr.max);
          // Le flanc se creuse à hauteur de porte ; bas de caisse et pavillon le retiennent.
          const hy = oy / h, tenue = 1 - pr.flanc * (hy < 0.45 ? 0.55 * (1 - hy / 0.45) : 0.6 * Math.min(1, (hy - 0.45) / 0.5));
          const q = Math.max(0, 1 - slp / Lc), recul = D * wl * q * q * tenue;
          const zone = Math.max(0, 1 - slp / (Lc * 1.25)) * wl;
          const av = recul * (1 + 0.16 * b1 * q);
          dx += c.nx * av; dz += c.nz * av;
          // Plis en accordéon doux, fortement amortis sur le vitrage.
          const serre = (2 * D * wl * q) / Lc;
          const et = -(ox - cxm) * c.nz + (oz - czm) * c.nx, ey = oy - yAxe, en = 1 / Math.sqrt(et * et + ey * ey + 0.06);
          const phase = (slp / lambda) * 6.283 + 1.8 * b2 + 0.55 * b3;
          let pli = (lambda / 3.4) * Math.sqrt(Math.min(1, serre)) * (Math.sin(phase) + 0.2 * Math.sin(phase * 1.5 + b1)) * (1 - 0.72 * pr.flanc);
          if (estVerre) pli *= 0.22;
          const lat = pli * et * en + 0.14 * D * zone * b2 * (estVerre ? 0.3 : 1);
          dx += -c.nz * lat; dz += c.nx * lat;
          dy += pli * ey * en + 0.12 * D * zone * b1 * (estVerre ? 0.3 : 1) + (oy > yAxe ? 0.09 * recul : -0.04 * recul);
          // Épave : le bout écrasé n'est plus porté par ses roues, il s'affaisse vers le sol.
          if (c.total) dy -= 0.22 * zone;
          // Pavillon : il flambe au milieu de la cellule et les montants se couchent du côté du choc.
          if (oy > yCeinture && D > 0.4) {
            const k = (oy - yCeinture) / Math.max(0.05, h - yCeinture), f = (D - 0.4) * (c.total ? 1 : 0.6) * (0.5 + 0.5 * wl);
            const bosse = Math.exp(-(((slp - sMil) / 0.46) ** 2)), couche = Math.max(0, 1 - slp / (Math.abs(sMil) * 2 + 0.2));
            dy += f * k * (0.18 * bosse * (0.65 + 0.35 * b2) - 0.24 * couche);
            dx += c.nx * f * k * 0.28 * couche; dz += c.nz * f * k * 0.28 * couche;
          }
          usure[g] = Math.max(usure[g], zone * Math.min(1, D / 0.35));
          crete[g] = Math.max(crete[g], Math.sqrt(Math.min(1, serre)) * Math.max(0, Math.sin(phase)));
          suie[g] = Math.max(suie[g], Math.max(0, 1 - Math.hypot(rx, rz) / (0.5 + D)) * Math.min(1, D / 0.6));
        }
        // Tonneau : le pavillon s'affaisse là où il a porté, les montants suivent, le haut des portes se gondole.
        // Deux coups voisins ne s'additionnent pas : le plus fort décide.
        let toit = 0;
        if (oy > yCeinture) for (const t of this.toits) {
          const k = Math.min(1, (oy - yCeinture) / Math.max(0.05, h - yCeinture)), u = (ox - t.x) / 0.55, w = (oz - t.z) / 0.85, poids = Math.exp(-u * u - w * w);
          if (poids < 0.02) continue;
          const b1 = b[g * 5], b2 = b[g * 5 + 1], b3 = b[g * 5 + 2], mou = estVerre ? 0.3 : 1, e = t.prof * poids * k;
          toit = Math.max(toit, e * (1 + 0.45 * b3 * mou) - 0.16 * t.prof * k * poids * b1 * mou);
          dx -= Math.sign(t.x) * e * 0.5 * (1 + 0.3 * b2); dz += e * 0.3 * b1 * mou;
          usure[g] = Math.max(usure[g], poids * (0.25 + 0.75 * k) * Math.min(1, t.prof / 0.16));
          crete[g] = Math.max(crete[g], poids * k * Math.max(0, b3));
        }
        dy -= toit;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          if (d > borneMax) { const k = borneMax / d; dx *= k; dy *= k; dz *= k; }
          if (oy + dy < Math.min(oy, 0.1)) dy = Math.min(oy, 0.1) - oy;
          dep[g * 3] = dx; dep[g * 3 + 1] = dy; dep[g * 3 + 2] = dz;
          bouge[g] = 1; bougeQuelque = true;
        }
      }
      if (!bougeQuelque) continue;
      const pos = geo.getAttribute("position") as THREE.BufferAttribute, a = pos.array as Float32Array, n = a.length / 3;
      if (anime) p.de = new Float32Array(a);
      for (let i = 0; i < n; i++) {
        const gr = s.groupe[i], g = gr * 3;
        if (bouge[gr]) { a[i * 3] = p.pos0[i * 3] + dep[g]; a[i * 3 + 1] = p.pos0[i * 3 + 1] + dep[g + 1]; a[i * 3 + 2] = p.pos0[i * 3 + 2] + dep[g + 2]; }
        else { a[i * 3] = p.pos0[i * 3]; a[i * 3 + 1] = p.pos0[i * 3 + 1]; a[i * 3 + 2] = p.pos0[i * 3 + 2]; }
      }
      for (const q of p.panneaux) this.plierPanneau(p, a, q, usure);
      pos.needsUpdate = true;
      this.lisser(p, a, bouge, usure);
      if (p.coul0) this.peindre(p, usure, suie, crete);
      geo.computeBoundingSphere();
      if (anime) { p.vers = new Float32Array(a); a.set(p.de!); }
      this.masquer(p);
    }
  }

  /** Normales lissées uniquement sur les sommets déplacés ; vitrage entièrement lissé sans cassure de facettes. */
  private lisser(p: Piece, a: Float32Array, bouge: Uint8Array, usure: Float32Array) {
    const attr = p.mesh.geometry.getAttribute("normal") as THREE.BufferAttribute | undefined;
    if (!attr || !p.norm0) return;
    const { s, fn, fu } = p, nf = a.length / 9, out = attr.array as Float32Array, n0 = p.norm0;
    const seuil = p.genre === "verre" ? -1.01 : COS_PLI;
    for (let f = 0; f < nf; f++) {
      const i0 = f * 3;
      if (!bouge[s.groupe[i0]] && !bouge[s.groupe[i0 + 1]] && !bouge[s.groupe[i0 + 2]]) continue;
      const i = f * 9, ux = a[i + 3] - a[i], uy = a[i + 4] - a[i + 1], uz = a[i + 5] - a[i + 2], vx = a[i + 6] - a[i], vy = a[i + 7] - a[i + 1], vz = a[i + 8] - a[i + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
      fn[f * 3] = x; fn[f * 3 + 1] = y; fn[f * 3 + 2] = z; fu[f * 3] = x / l; fu[f * 3 + 1] = y / l; fu[f * 3 + 2] = z / l;
    }
    for (let i = 0; i < nf * 3; i++) {
      const g = s.groupe[i], k = i * 3;
      if (!bouge[g]) { out[k] = n0[k]; out[k + 1] = n0[k + 1]; out[k + 2] = n0[k + 2]; continue; }
      const f = ((i / 3) | 0) * 3, ux = fu[f], uy = fu[f + 1], uz = fu[f + 2];
      let x = 0, y = 0, z = 0;
      for (let j = s.debut[g]; j < s.debut[g + 1]; j++) {
        const o = s.faces[j] * 3;
        if (fu[o] * ux + fu[o + 1] * uy + fu[o + 2] * uz > seuil) { x += fn[o]; y += fn[o + 1]; z += fn[o + 2]; }
      }
      const l = Math.hypot(x, y, z);
      let nx = l > 1e-12 ? x / l : ux, ny = l > 1e-12 ? y / l : uy, nz = l > 1e-12 ? z / l : uz;
      // Mélange doux avec la normale de repos dans la zone de transition (zéro cassure visuelle).
      const u = usure[g];
      if (u < 0.08) {
        const t = p.genre === "verre" ? 0.35 : u / 0.08;
        nx = n0[k] + (nx - n0[k]) * t; ny = n0[k + 1] + (ny - n0[k + 1]) * t; nz = n0[k + 2] + (nz - n0[k + 2]) * t;
        const ln = Math.hypot(nx, ny, nz) || 1; nx /= ln; ny /= ln; nz /= ln;
      } else if (p.genre === "verre") {
        nx = n0[k] * 0.5 + nx * 0.5; ny = n0[k + 1] * 0.5 + ny * 0.5; nz = n0[k + 2] * 0.5 + nz * 0.5;
        const ln = Math.hypot(nx, ny, nz) || 1; nx /= ln; ny /= ln; nz /= ln;
      }
      out[k] = nx; out[k + 1] = ny; out[k + 2] = nz;
    }
    attr.needsUpdate = true;
  }

  /** Peinture éraflée (mate plus tôt) jusqu'au métal sur les plis, suie près du choc, vitres étoilées puis absentes. */
  private peindre(p: Piece, usure: Float32Array, suie: Float32Array, crete: Float32Array) {
    const attr = p.mesh.geometry.getAttribute("color") as THREE.BufferAttribute, c = attr.array as Float32Array, c0 = p.coul0!, { s, b: br, mat } = p, pas = attr.itemSize, n = c.length / pas;
    const uv = p.uv0 ? (p.mesh.geometry.getAttribute("uv") as THREE.BufferAttribute) : null;
    if (uv) mat.fill(0);
    for (let i = 0; i < n; i++) {
      const g = s.groupe[i], u = usure[g], k = i * pas;
      if (u <= 0.01) {
        c[k] = c0[k]; c[k + 1] = c0[k + 1]; c[k + 2] = c0[k + 2];
        if (pas === 4) c[k + 3] = c0[k + 3];
        continue;
      }
      let r = c0[k], v = c0[k + 1], b = c0[k + 2], a = pas === 4 ? c0[k + 3] : 1;
      {
        const grain = br[g * 5 + 3], rayure = br[g * 5 + 4], varV = br[g * 5 + 2];
        if (p.genre === "verre") {
          // Les vitres (fissures feuilletées, grains trempés, éclatement) sont pilotées par src/vitres.ts.
          c[k] = c0[k]; c[k + 1] = c0[k + 1]; c[k + 2] = c0[k + 2];
          if (pas === 4) c[k + 3] = c0[k + 3];
          continue;
        } else if (p.genre === "tole" && this.vitres.some((t) => Math.abs(t[0] - r) + Math.abs(t[1] - v) + Math.abs(t[2] - b) < 0.02)) {
          // Ancien fallback de vitres peintes dans la tôle.
          const parti = u > 0.32 + 0.1 * varV;
          const t = parti ? TROU : ETOILE, m = parti ? 1 : u > 0.04 ? Math.min(0.85, (u - 0.04) * 3.0) * (0.55 + 0.45 * grain) : 0;
          r += (t[0] - r) * m; v += (t[1] - v) * m; b += (t[2] - b) * m;
          if (pas === 4) a = parti ? 0 : a + (0.86 - a) * m;
        } else if (p.genre === "feu") {
          // Optique : elle s'éteint en s'enfonçant.
          const e = 1 - Math.min(1, u * 1.8) * 0.9; r *= e; v *= e; b *= e;
        } else {
          const nu = Math.max(0, Math.min(1, (u * (0.55 + 0.12 * crete[g]) - 0.12 - grain * 0.55 - rayure * 0.38) * 5.5));
          const terne = Math.min(0.48, u * 0.36), gris = (r + v + b) / 3 * 0.85;
          r += (gris - r) * terne; v += (gris - v) * terne; b += (gris - b) * terne;
          r += (METAL[0] - r) * nu * 0.75; v += (METAL[1] - v) * nu * 0.75; b += (METAL[2] - b) * nu * 0.75;
          const noir = Math.max(0, Math.min(0.38, suie[g] * (0.4 + 0.45 * grain) - 0.2));
          r += (SUIE[0] - r) * noir; v += (SUIE[1] - v) * noir; b += (SUIE[2] - b) * noir;
          if (uv) mat[i] = nu > 0.42 ? 2 : u > 0.18 + 0.22 * grain ? 1 : 0;
        }
      }
      c[k] = r; c[k + 1] = v; c[k + 2] = b;
      if (pas === 4) c[k + 3] = a;
    }
    attr.needsUpdate = true;
    if (uv && p.uv0) {
      // Matière par triangle : la peinture vernie devient mate/râpée là où elle est touchée, métal nu là où elle est partie.
      const t = uv.array as Float32Array, u0 = p.uv0, VERNIE = 0.5 / 8;
      for (let f = 0; f < n / 3; f++) {
        const i = f * 3, etat = Math.max(mat[i], mat[i + 1], mat[i + 2]), peint = Math.abs(u0[i * 2] - VERNIE) < 0.01;
        const u = peint && etat === 2 ? 7.5 / 8 : peint && etat === 1 ? 2.5 / 8 : -1;
        for (let k = 0; k < 3; k++) t[(i + k) * 2] = u < 0 ? u0[(i + k) * 2] : u;
      }
      uv.needsUpdate = true;
    }
  }
}

/** Enfoncement en mètres d'un choc ordinaire de force `force` (0 à ~2,2). */
export const profondeurChoc = (force: number) => Math.min(0.78, force * 0.34);
/** Enfoncement d'un choc extrême à `vn` m/s. */
export const profondeurExtreme = (vn: number) => Math.min(1.7, 0.7 + Math.max(0, vn - 30) * 0.024);
