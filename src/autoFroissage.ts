// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Tôle froissée continue : le déplacement d'un sommet ne dépend que de sa position de repos,
 * donc les sommets confondus bougent ensemble et la carrosserie ne s'ouvre jamais en éclats.
 * Chaque choc écrase la caisse en accordéon le long de sa direction, la cellule habitacle résiste,
 * le pavillon flambe, la peinture s'érafle et les vitres s'étoilent puis disparaissent.
 */
import * as THREE from "three";
import { envoyerTole, filOuvert, nouvelId } from "./filTole.ts";
import { calculerTole, type Choc, type EtatTole, type FormeChoc, type Genre, type Panneau, preparerTole, type Tassement, type ToleFaite, type ToleRepos, type Travail, utile } from "./tole.ts";
export type { FormeChoc, Genre } from "./tole.ts";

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

interface Piece {
  mesh: THREE.Mesh; repos: ToleRepos; /** Géométrie d'origine : deux voitures du même modèle partagent la soudure. */ cle: THREE.BufferGeometry; travail: Travail | null;
  caches: [number, number][]; masqueSommets: Uint8Array | null; panneaux: Panneau[];
  /** Tôle affichée au début du froissement et tôle visée. */
  de: Float32Array | null; vers: Float32Array | null;
}
/** Pièces déjà soudées sur place, et numéro de chaque modèle pour le second fil. */
const soudees = new WeakMap<THREE.BufferGeometry, Travail>(), numeros = new WeakMap<THREE.BufferGeometry, number>();
const numero = (g: THREE.BufferGeometry) => { let n = numeros.get(g); if (n === undefined) numeros.set(g, (n = nouvelId())); return n; };
const MAX_CHOCS = 8;
/** Durée du froissement à l'écran, en ms. */
const DUREE = 170;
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
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private pieces: Piece[] = [];
  private chocs: Choc[] = [];
  private toits: Tassement[] = [];
  x0 = Infinity; x1 = -Infinity; y1 = -Infinity; z0 = Infinity; z1 = -Infinity; // étendue de la caisse
  private vitres: [number, number, number][];
  private cellule: [number, number];
  private sale = false; private dernier = -1e9;
  /** Change chaque fois que la forme affichée a changé pour de bon. */
  version = 0;
  /** Enfoncement le plus fort subi, en mètres. */
  pire = 0;
  /** En jeu, la tôle se plie sur quelques images au lieu de sauter à sa forme finale (coupé dans les tests). */
  static anime = false;
  private debut = -1;
  private id = nouvelId();
  /** Demande en cours au second fil ; `tour` change à la réparation, pour ignorer une réponse périmée. */
  private attente = false; private tour = 0;

  /** Les géométries doivent appartenir en propre aux maillages (elles sont modifiées) ; `source` sert de clé de cache pour la soudure. */
  constructor(maillages: { mesh: THREE.Mesh; source?: THREE.BufferGeometry; genre?: Genre }[], o: OptionsFroissage = {}) {
    this.vitres = (o.vitres ?? []).map((c) => new THREE.Color(c).toArray() as [number, number, number]);
    this.cellule = o.cellule ?? [0.2, 0.42];
    for (const { mesh, source, genre } of maillages) {
      if (mesh.geometry.index) mesh.geometry = mesh.geometry.toNonIndexed();
      const geo = mesh.geometry, cle = source && !source.index ? source : geo;
      const pos = geo.getAttribute("position").array as Float32Array, n = geo.getAttribute("normal"), c = geo.getAttribute("color");
      const gGenre = genre ?? "tole";
      const uv0 = gGenre === "tole" ? (geo.getAttribute("uv") ? new Float32Array(geo.getAttribute("uv").array as Float32Array) : null) : null;
      this.pieces.push({
        mesh, cle, travail: null, caches: [], masqueSommets: null, panneaux: [], de: null, vers: null,
        repos: { pos0: new Float32Array(pos), norm0: n ? new Float32Array(n.array as Float32Array) : null, coul0: c ? new Float32Array(c.array as Float32Array) : null, uv0, dz: o.dz ?? 0, genre: gGenre },
      });
      for (let i = 0; i < pos.length; i += 3) {
        this.x0 = Math.min(this.x0, pos[i]); this.x1 = Math.max(this.x1, pos[i]); this.y1 = Math.max(this.y1, pos[i + 1]);
        this.z0 = Math.min(this.z0, pos[i + 2]); this.z1 = Math.max(this.z1, pos[i + 2]);
      }
    }
    if (Froisseur.anime) this.confier();
  }
  /** Remet les pièces au repos au second fil, qui les soude aussitôt. */
  private confier() { if (filOuvert()) envoyerTole({ quoi: "repos", id: this.id, pieces: this.pieces.map((p) => p.repos), modeles: this.pieces.map((p) => numero(p.cle)) }); }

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
    if (!this.sale || this.attente) { this.animer(); return; }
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
    if (t >= 1) { this.debut = -1; this.version++; }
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
  /** Déplacement de la tôle au point de repos donné (repère des chocs) : pour entraîner roues et accessoires. */
  deplacement(x: number, y: number, z: number, cible = new THREE.Vector3(), marge = 0.45) {
    cible.set(0, 0, 0);
    for (const c of this.chocs) {
      const D = utile(c, this, this.cellule), Lc = Math.max(2.4 * D, 0.9), R = c.total ? Math.max(c.rayon, (this.x1 - this.x0) * 0.9) : c.rayon;
      const rx = x - c.x, rz = z - c.z, sl = Math.max(0, rx * c.nx + rz * c.nz - marge), u = -rx * c.nz + rz * c.nx;
      const wl = c.total ? 0.45 + 0.55 * Math.exp(-((u / R) ** 2)) : Math.exp(-((u / R) ** 2)), q = Math.max(0, 1 - sl / Lc), recul = D * wl * q * q;
      cible.x += c.nx * recul; cible.z += c.nz * recul;
    }
    return cible.set(cible.x, y * 0, cible.z);
  }

  /** Aucun froissement en cours ni en attente. */
  get calme() { return this.debut < 0 && !this.sale && !this.attente; }
  /** Ni creux, ni pièce ou vitre perdue. */
  get neuve() { return this.intact && !this.pieces.some((p) => p.caches.length || p.masqueSommets !== null); }
  get intact() { return this.chocs.length === 0 && this.toits.length === 0; }

  reparer() {
    const cache = this.pieces.some((p) => p.caches.length || p.masqueSommets !== null);
    if (this.intact && !cache) return; this.version++;
    for (const p of this.pieces) { p.caches.length = 0; p.masqueSommets = null; p.panneaux.length = 0; p.de = p.vers = null; }
    this.debut = -1; this.tour++; this.attente = false;
    if (this.intact) { for (const p of this.pieces) { const a = p.mesh.geometry.getAttribute("position") as THREE.BufferAttribute; (a.array as Float32Array).set(p.repos.pos0); a.needsUpdate = true; } return; }
    this.chocs.length = this.toits.length = 0; this.pire = 0; this.sale = false;
    for (const p of this.pieces) {
      const g = p.mesh.geometry;
      const fixe = (nom: string, t: Float32Array | null) => { if (!t) return; const a = g.getAttribute(nom) as THREE.BufferAttribute; (a.array as Float32Array).set(t); a.needsUpdate = true; };
      fixe("position", p.repos.pos0); fixe("normal", p.repos.norm0); fixe("color", p.repos.coul0); fixe("uv", p.repos.uv0);
      this.masquer(p);
      g.computeBoundingSphere();
    }
  }

  private appliquer() {
    // Copies : le second fil reçoit l'état de cet instant, d'autres chocs peuvent suivre.
    const etat: EtatTole = { chocs: this.chocs, toits: this.toits, boite: { x0: this.x0, x1: this.x1, y1: this.y1, z0: this.z0, z1: this.z1 }, cellule: this.cellule, vitres: this.vitres };
    if (Froisseur.anime && filOuvert()) { this.demander(etat, true); return; }
    this.montrer(this.pieces.map((p) => {
      if (!p.travail) { p.travail = preparerTole(p.repos, soudees.get(p.cle)); soudees.set(p.cle, p.travail); }
      return calculerTole(p.travail, etat, p.panneaux);
    }));
  }
  /** Le bruit, les éclats et les débris partent au choc ; la tôle se calcule à côté et se plie dès qu'elle est prête. */
  private demander(etat: EtatTole, encore: boolean) {
    const tour = this.tour; this.attente = true;
    envoyerTole({ quoi: "choc", id: this.id, tour, etat, panneaux: this.pieces.map((p) => p.panneaux) }, (r) => {
      if (tour !== this.tour) return;
      this.attente = false;
      if (r?.faites) this.montrer(r.faites);
      else if (r && encore) { this.confier(); this.demander(etat, false); }
      else this.sale = true; // second fil tombé : repris sur place à la prochaine image
    });
  }
  /** Formes, reflets et peinture changent dans la même image. */
  private montrer(faites: (ToleFaite | null)[]) {
    const anime = Froisseur.anime; if (!anime) this.version++;
    faites.forEach((f, i) => {
      if (!f) return;
      const p = this.pieces[i], geo = p.mesh.geometry, pos = geo.getAttribute("position") as THREE.BufferAttribute, a = pos.array as Float32Array;
      const poser = (nom: string, t: Float32Array | null) => { const q = t && (geo.getAttribute(nom) as THREE.BufferAttribute | undefined); if (q) { (q.array as Float32Array).set(t); q.needsUpdate = true; } };
      if (anime) { p.de = new Float32Array(a); p.vers = f.pos; this.debut = performance.now(); } else { a.set(f.pos); pos.needsUpdate = true; }
      poser("normal", f.norm); poser("color", f.coul); poser("uv", f.uv);
      const [x, y, z, r] = f.centre; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, z), r);
      this.masquer(p);
    });
  }

  /** Retire de l'affichage une plage de sommets d'un maillage (pièce arrachée) : ses triangles sont réduits à un point. */
  cacher(mesh: THREE.Mesh, debut: number, nombre: number) {
    const p = this.pieces.find((q) => q.mesh === mesh);
    if (!p || !nombre) return;
    p.caches.push([debut, nombre]); this.version++;
    this.masquer(p);
  }
  /** Retire de l'affichage les sommets marqués (ex. vitres éclatées) sans modifier les plages des pièces. */
  masquerSommets(mesh: THREE.Mesh, masque: Uint8Array | null) {
    const p = this.pieces.find((q) => q.mesh === mesh);
    if (!p) return;
    const etait = p.masqueSommets !== null;
    p.masqueSommets = masque; this.version++;
    if (masque) this.masquer(p);
    else if (etait) {
      const a = p.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
      (a.array as Float32Array).set(p.repos.pos0);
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
}

/** Enfoncement en mètres d'un choc ordinaire de force `force` (0 à ~2,2). */
export const profondeurChoc = (force: number) => Math.min(0.78, force * 0.34);
/** Enfoncement d'un choc extrême à `vn` m/s. */
export const profondeurExtreme = (vn: number) => Math.min(1.7, 0.7 + Math.max(0, vn - 30) * 0.024);
