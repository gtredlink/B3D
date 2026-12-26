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
  const src = geo.index ? geo.toNonIndexed() : geo, noms = ["position", "normal", "color"].filter((n) => src.getAttribute(n));
  // Un sommet = 9 nombres au plus (position, normale, couleur), absents laissés à zéro.
  let tris: number[][] = [];
  const nv = src.getAttribute("position").count, lire = (i: number) => { const v: number[] = []; for (const n of noms) { const a = src.getAttribute(n); v.push(a.getX(i), a.getY(i), a.getZ(i)); } return v; };
  for (let i = 0; i < nv; i += 3) tris.push([...lire(i), ...lire(i + 1), ...lire(i + 2)]);
  const T = noms.length * 3, p2 = pas * pas;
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
  noms.forEach((nom, j) => {
    const a = new Float32Array(tris.length * 9);
    tris.forEach((t, i) => { for (let s = 0; s < 3; s++) for (let k = 0; k < 3; k++) a[i * 9 + s * 3 + k] = t[s * T + j * 3 + k]; });
    if (nom === "normal") for (let i = 0; i < a.length; i += 3) { const l = Math.hypot(a[i], a[i + 1], a[i + 2]) || 1; a[i] /= l; a[i + 1] /= l; a[i + 2] /= l; }
    out.setAttribute(nom, new THREE.BufferAttribute(a, 3));
  });
  affinees.set(geo, out);
  return out;
}

/** Trois bruits par groupe, calculés une fois : ils ne dépendent que du repos. */
const bruitsFaits = new WeakMap<Soudure, Float32Array>();
function bruits(s: Soudure) {
  let b = bruitsFaits.get(s);
  if (!b) {
    b = new Float32Array(s.nb * 3);
    for (let g = 0; g < s.nb; g++) {
      const x = s.repos[g * 3], y = s.repos[g * 3 + 1], z = s.repos[g * 3 + 2];
      b[g * 3] = bruit(x * 1.9 + 11, y * 1.9, z * 1.9); b[g * 3 + 1] = bruit(x * 1.9, y * 1.9 + 7, z * 1.9 + 3); b[g * 3 + 2] = bruit(x * 4.3, y * 4.3, z * 4.3);
    }
    bruitsFaits.set(s, b);
  }
  return b;
}

interface Choc { x: number; z: number; nx: number; nz: number; prof: number; rayon: number; total: boolean }
interface Piece { dep?: Float32Array; mesh: THREE.Mesh; s: Soudure; pos0: Float32Array; norm0: Float32Array | null; coul0: Float32Array | null; dz: number; b: Float32Array }

const METAL = [0.24, 0.25, 0.27], SUIE = [0.035, 0.035, 0.04], ETOILE = [0.72, 0.77, 0.79], TROU = [0.03, 0.032, 0.036];
const COS_PLI = Math.cos(0.72), MAX_CHOCS = 8;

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
  private x0 = Infinity; private x1 = -Infinity; private y1 = -Infinity; private z0 = Infinity; private z1 = -Infinity;
  private vitres: [number, number, number][];
  private cellule: [number, number];
  private sale = false; private dernier = -1e9;
  /** Enfoncement le plus fort subi, en mètres. */
  pire = 0;

  /** Les géométries doivent appartenir en propre aux maillages (elles sont modifiées) ; `source` sert de clé de cache pour la soudure. */
  constructor(maillages: { mesh: THREE.Mesh; source?: THREE.BufferGeometry }[], o: OptionsFroissage = {}) {
    this.vitres = (o.vitres ?? []).map((c) => new THREE.Color(c).toArray() as [number, number, number]);
    this.cellule = o.cellule ?? [0.2, 0.42];
    for (const { mesh, source } of maillages) {
      if (mesh.geometry.index) mesh.geometry = mesh.geometry.toNonIndexed();
      const geo = mesh.geometry, cle = source && !source.index ? source : geo;
      let s = soudures.get(cle);
      if (!s) soudures.set(cle, (s = souder(geo)));
      const pos = geo.getAttribute("position").array as Float32Array, n = geo.getAttribute("normal"), c = geo.getAttribute("color");
      this.pieces.push({ mesh, s, pos0: new Float32Array(pos), norm0: n ? new Float32Array(n.array as Float32Array) : null, coul0: c ? new Float32Array(c.array as Float32Array) : null, dz: o.dz ?? 0, b: bruits(s) });
      for (let i = 0; i < pos.length; i += 3) {
        this.x0 = Math.min(this.x0, pos[i]); this.x1 = Math.max(this.x1, pos[i]); this.y1 = Math.max(this.y1, pos[i + 1]);
        this.z0 = Math.min(this.z0, pos[i + 2]); this.z1 = Math.max(this.z1, pos[i + 2]);
      }
    }
  }

  /** Choc au point (x, z) du repère des maillages, de direction (nx, nz), d'enfoncement `prof` mètres sur un rayon `rayon`. */
  frapper(x: number, z: number, nx: number, nz: number, prof: number, rayon: number, total = false) {
    const cx = (this.x0 + this.x1) / 2, cz = (this.z0 + this.z1) / 2;
    let l = Math.hypot(nx, nz);
    if (l < 1e-4) { nx = cx - x; nz = cz - z; l = Math.hypot(nx, nz) || 1; }
    nx /= l; nz /= l;
    // La normale doit entrer dans la caisse.
    if (nx * (cx - x) + nz * (cz - z) < 0) { nx = -nx; nz = -nz; }
    // Ramène le point sur le bord de la caisse : un choc ne part jamais de l'intérieur.
    x = Math.min(this.x1, Math.max(this.x0, x)); z = Math.min(this.z1, Math.max(this.z0, z));
    const proche = this.chocs.find((c) => Math.hypot(c.x - x, c.z - z) < 0.55 && c.nx * nx + c.nz * nz > 0.6);
    if (proche) {
      const avant = proche.prof;
      proche.prof = Math.min(Math.max(avant, prof) * 1.25, Math.hypot(avant, prof)); proche.rayon = Math.max(proche.rayon, rayon); proche.total ||= total;
      if (proche.prof < avant * 1.02 && proche.total === total) return;
    } else {
      this.chocs.push({ x, z, nx, nz, prof, rayon, total });
      if (this.chocs.length > MAX_CHOCS) this.chocs.splice(this.chocs.reduce((m, c, i, t) => (c.prof < t[m].prof ? i : m), 0), 1);
    }
    this.pire = Math.max(this.pire, prof);
    this.sale = true;
    // Les contacts qui se suivent de près sont regroupés : au plus un recalcul tous les 90 ms.
    if (performance.now() - this.dernier > 90) this.rafraichir();
  }

  /** À appeler à chaque image : applique les chocs en attente. */
  rafraichir() {
    if (!this.sale) return;
    this.sale = false; this.dernier = performance.now();
    this.appliquer();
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

  get intact() { return this.chocs.length === 0; }

  reparer() {
    if (!this.chocs.length) return;
    this.chocs.length = 0; this.pire = 0; this.sale = false;
    for (const p of this.pieces) {
      const g = p.mesh.geometry;
      const fixe = (nom: string, t: Float32Array | null) => { if (!t) return; const a = g.getAttribute(nom) as THREE.BufferAttribute; (a.array as Float32Array).set(t); a.needsUpdate = true; };
      fixe("position", p.pos0); fixe("normal", p.norm0); fixe("color", p.coul0);
      g.computeBoundingSphere();
    }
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
    return c.prof <= libre ? c.prof : libre + (c.prof - libre) * 0.3;
  }

  private appliquer() {
    const h = this.y1, cxm = (this.x0 + this.x1) / 2, czm = (this.z0 + this.z1) / 2, yAxe = h * 0.42, yCeinture = h * 0.62;
    const prep = this.chocs.map((c) => {
      const D = this.utile(c), Lc = Math.max(2.4 * D, 0.9);
      // Distance, le long du choc, du point d'impact au milieu de la caisse : là que le pavillon flambe.
      return { c, D, Lc, R: c.total ? Math.max(c.rayon, (this.x1 - this.x0) * 0.9) : c.rayon, lambda: 0.2 + 0.05 * D, sMil: (cxm - c.x) * c.nx + (czm - c.z) * c.nz, max: c.total ? 1.35 : 0.8 };
    });
    for (const p of this.pieces) {
      const { s } = p, geo = p.mesh.geometry, nb = s.nb;
      const dep = new Float32Array(nb * 3), usure = new Float32Array(nb), suie = new Float32Array(nb), crete = new Float32Array(nb);
      p.dep = dep;
      for (let g = 0; g < nb; g++) {
        const ox = s.repos[g * 3], oy = s.repos[g * 3 + 1], oz = s.repos[g * 3 + 2] + p.dz;
        let dx = 0, dy = 0, dz = 0, borneMax = 0.8;
        for (const { c, D, Lc, R, lambda, sMil, max } of prep) {
          const rx = ox - c.x, rz = oz - c.z;
          const sl = Math.max(0, rx * c.nx + rz * c.nz), u = -rx * c.nz + rz * c.nx;
          if (sl > Lc * 1.3 && !(c.total && oy > yCeinture)) continue;
          const wl = c.total ? 0.45 + 0.55 * Math.exp(-((u / R) ** 2)) : Math.exp(-((u / R) ** 2));
          if (wl < 0.01) continue;
          borneMax = Math.max(borneMax, max);
          const q = Math.max(0, 1 - sl / Lc), recul = D * wl * q * q;
          // Bruit cohérent basse fréquence : le front d'écrasement n'est jamais une ligne droite.
          const b1 = p.b[g * 3], b2 = p.b[g * 3 + 1];
          const zone = Math.max(0, 1 - sl / (Lc * 1.25)) * wl;
          const av = recul * (1 + 0.22 * b1 * q);
          dx += c.nx * av; dz += c.nz * av;
          // Plis en accordéon, perpendiculaires au choc, poussés vers l'extérieur de la caisse.
          const serre = (2 * D * wl * q) / Lc;
          const et = -(ox - cxm) * c.nz + (oz - czm) * c.nx, ey = oy - yAxe, en = 1 / Math.sqrt(et * et + ey * ey + 0.06);
          const phase = (sl / lambda) * 6.283 + 2.6 * b2 + 1.3 * p.b[g * 3 + 2];
          const pli = (lambda / 3.1) * Math.sqrt(Math.min(1, serre)) * (Math.sin(phase) + 0.35 * Math.sin(phase * 2.7 + 1.7 * b1));
          const lat = pli * et * en + 0.2 * D * zone * b2;
          dx += -c.nz * lat; dz += c.nx * lat;
          dy += pli * ey * en + 0.16 * D * zone * b1 + (oy > yAxe ? 0.1 * recul : -0.04 * recul);
          // Épave : le bout écrasé n'est plus porté par ses roues, il s'affaisse vers le sol.
          if (c.total) dy -= 0.24 * zone;
          // Pavillon : il flambe au milieu de la cellule et les montants se couchent du côté du choc.
          if (oy > yCeinture && D > 0.4) {
            const k = (oy - yCeinture) / Math.max(0.05, h - yCeinture), f = (D - 0.4) * (c.total ? 1 : 0.6) * (0.5 + 0.5 * wl);
            const bosse = Math.exp(-(((sl - sMil) / 0.42) ** 2)), couche = Math.max(0, 1 - sl / (Math.abs(sMil) * 2 + 0.2));
            dy += f * k * (0.2 * bosse * (0.6 + 0.4 * b2) - 0.26 * couche);
            dx += c.nx * f * k * 0.3 * couche; dz += c.nz * f * k * 0.3 * couche;
          }
          usure[g] = Math.max(usure[g], zone * Math.min(1, D / 0.35));
          crete[g] = Math.max(crete[g], Math.sqrt(Math.min(1, serre)) * Math.max(0, Math.sin(phase)));
          suie[g] = Math.max(suie[g], Math.max(0, 1 - Math.hypot(rx, rz) / (0.5 + D)) * Math.min(1, D / 0.6));
        }
        const d = Math.hypot(dx, dy, dz);
        if (d > borneMax) { const k = borneMax / d; dx *= k; dy *= k; dz *= k; }
        // Rien ne passe sous le plancher.
        if (oy + dy < Math.min(oy, 0.1)) dy = Math.min(oy, 0.1) - oy;
        dep[g * 3] = dx; dep[g * 3 + 1] = dy; dep[g * 3 + 2] = dz;
      }
      const pos = geo.getAttribute("position") as THREE.BufferAttribute, a = pos.array as Float32Array, n = a.length / 3;
      for (let i = 0; i < n; i++) { const g = s.groupe[i] * 3; a[i * 3] = p.pos0[i * 3] + dep[g]; a[i * 3 + 1] = p.pos0[i * 3 + 1] + dep[g + 1]; a[i * 3 + 2] = p.pos0[i * 3 + 2] + dep[g + 2]; }
      pos.needsUpdate = true;
      this.lisser(p, a);
      if (p.coul0) this.peindre(p, usure, suie, crete);
      geo.computeBoundingSphere();
    }
  }

  /** Normales lissées par groupe de sommets soudés, avec arête vive là où deux faces font un pli marqué. */
  private lisser(p: Piece, a: Float32Array) {
    const attr = p.mesh.geometry.getAttribute("normal") as THREE.BufferAttribute | undefined;
    if (!attr) return;
    const { s } = p, nf = a.length / 9, fn = new Float32Array(nf * 3), fu = new Float32Array(nf * 3), out = attr.array as Float32Array;
    for (let f = 0; f < nf; f++) {
      const i = f * 9, ux = a[i + 3] - a[i], uy = a[i + 4] - a[i + 1], uz = a[i + 5] - a[i + 2], vx = a[i + 6] - a[i], vy = a[i + 7] - a[i + 1], vz = a[i + 8] - a[i + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
      fn[f * 3] = x; fn[f * 3 + 1] = y; fn[f * 3 + 2] = z; fu[f * 3] = x / l; fu[f * 3 + 1] = y / l; fu[f * 3 + 2] = z / l;
    }
    for (let i = 0; i < nf * 3; i++) {
      const f = ((i / 3) | 0) * 3, g = s.groupe[i], ux = fu[f], uy = fu[f + 1], uz = fu[f + 2];
      let x = 0, y = 0, z = 0;
      for (let k = s.debut[g]; k < s.debut[g + 1]; k++) {
        const o = s.faces[k] * 3;
        if (fu[o] * ux + fu[o + 1] * uy + fu[o + 2] * uz > COS_PLI) { x += fn[o]; y += fn[o + 1]; z += fn[o + 2]; }
      }
      const l = Math.hypot(x, y, z);
      if (l > 1e-12) { out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l; } else { out[i * 3] = ux; out[i * 3 + 1] = uy; out[i * 3 + 2] = uz; }
    }
    attr.needsUpdate = true;
  }

  /** Peinture éraflée jusqu'au métal sur les plis, suie près du choc, vitres étoilées puis absentes. */
  private peindre(p: Piece, usure: Float32Array, suie: Float32Array, crete: Float32Array) {
    const attr = p.mesh.geometry.getAttribute("color") as THREE.BufferAttribute, c = attr.array as Float32Array, c0 = p.coul0!, { s } = p;
    for (let i = 0; i < c.length / 3; i++) {
      const g = s.groupe[i], u = usure[g], k = i * 3;
      let r = c0[k], v = c0[k + 1], b = c0[k + 2];
      if (u > 0.01) {
        const x = s.repos[g * 3], y = s.repos[g * 3 + 1], z = s.repos[g * 3 + 2];
        if (this.vitres.some((t) => Math.abs(t[0] - r) + Math.abs(t[1] - v) + Math.abs(t[2] - b) < 0.02)) {
          // Verre : d'abord laiteux et craquelé, puis il n'en reste que l'ouverture sombre.
          const parti = u > 0.42 + 0.12 * bruit(x * 2.3, y * 2.3, z * 2.3);
          const t = parti ? TROU : ETOILE, m = parti ? 1 : Math.min(0.9, u * 2.4) * (0.55 + 0.45 * Math.abs(bruit(x * 23, y * 23, z * 23)));
          r += (t[0] - r) * m; v += (t[1] - v) * m; b += (t[2] - b) * m;
        } else {
          const grain = 0.5 + 0.5 * bruit(x * 17, y * 17, z * 17), rayure = 0.5 + 0.5 * bruit(x * 2.5, y * 38, z * 2.5);
          // La peinture ne part qu'en éraflures fines, un peu plus sur les crêtes des plis ; ailleurs elle se ternit.
          const nu = Math.max(0, Math.min(1, (u * (0.5 + 0.1 * crete[g]) - 0.12 - grain * 0.6 - rayure * 0.4) * 6));
          const terne = u * 0.22, gris = (r + v + b) / 3 * 0.8;
          r += (gris - r) * terne; v += (gris - v) * terne; b += (gris - b) * terne;
          r += (METAL[0] - r) * nu * 0.8; v += (METAL[1] - v) * nu * 0.8; b += (METAL[2] - b) * nu * 0.8;
          const noir = Math.max(0, Math.min(0.8, suie[g] * (0.45 + 0.6 * grain) - 0.2));
          r += (SUIE[0] - r) * noir; v += (SUIE[1] - v) * noir; b += (SUIE[2] - b) * noir;
        }
      }
      c[k] = r; c[k + 1] = v; c[k + 2] = b;
    }
    attr.needsUpdate = true;
  }
}

/** Enfoncement en mètres d'un choc ordinaire de force `force` (0 à ~2,2). */
export const profondeurChoc = (force: number) => Math.min(0.78, force * 0.34);
/** Enfoncement d'un choc extrême à `vn` m/s. */
export const profondeurExtreme = (vn: number) => Math.min(1.7, 0.7 + Math.max(0, vn - 30) * 0.024);
