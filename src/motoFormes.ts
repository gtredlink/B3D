// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Forge des motos : surfaces galbées lissées par spline et matière par sommet, pour qu'un ensemble rigide tienne en un seul appel de dessin. */
import * as THREE from "three";
import { deuxFaces } from "./variantes.ts";
import { Bouche } from "./flammes.ts";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export type P3 = [number, number, number];
/** Matière : couleur, rugosité, métal, vernis, émission. */
export interface Matiere { c: number; r: number; m: number; v: number; e: number }
export const matiere = (c: number, r = 0.6, m = 0, v = 0, e = 0): Matiere => ({ c, r, m, v, e });
export const peinture = (c: number) => matiere(c, 0.5, 0.18, 1);
export const mat = (c: number) => matiere(c, 0.62, 0.1, 0);
export const anodise = (c: number) => matiere(c, 0.3, 0.85);
export const led = (c: number, e = 2.2) => matiere(c, 0.3, 0, 0, e);

export const CHROME = matiere(0xe6eaf0, 0.07, 1), ACIER = matiere(0xb9bec8, 0.26, 0.95), ALU = matiere(0xaab1bc, 0.4, 0.85), FONTE = matiere(0x6a707b, 0.55, 0.7);
export const NOIRMAT = matiere(0x17181c, 0.62, 0.25), NOIRBRILLANT = matiere(0x0c0d10, 0.18, 0.1, 1), PLASTIQUE = matiere(0x1c1d21, 0.78), GOMME = matiere(0x161618, 0.92);
export const CUIR = matiere(0x1f1f24, 0.7), INOX = matiere(0xb5ad9f, 0.3, 0.95), TITANE = matiere(0x9a8f86, 0.32, 0.9), CARBONE = matiere(0x202226, 0.35, 0.3, 1);
export const VERRE_FUME = matiere(0x0a0c10, 0.06, 0.1, 1), DISQUE = matiere(0xa4abb6, 0.3, 0.95), OR = anodise(0xc79a3c);
export const ORANGE = led(0xff8a1c, 0.5), ROUGE = matiere(0x7a0f10, 0.2, 0, 1, 0.25), BLANC_LED = led(0xf2f7ff, 2.6), REFLECTEUR = matiere(0xdfe6ee, 0.12, 1, 0, 1.15), MIROIR = matiere(0xdfe6ee, 0.12, 1);
/** Émission à partir de laquelle une matière est une optique de phare : elle s'éteint avec le courant. */
export const SEUIL_OPTIQUE = 0.6;

/** Catmull-Rom scalaire. */
const cr = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
/** Rééchantillonne une suite de n-uplets par spline, `sub` pas par intervalle. */
export function lisser<T extends number[]>(pts: T[], sub: number): T[] {
  if (sub <= 1 || pts.length < 3) return pts;
  const s: T[] = [], n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n - 1, i + 2)];
    for (let k = 0; k < sub; k++) s.push(b.map((_, j) => cr(a[j], b[j], c[j], d[j], k / sub)) as T);
  }
  s.push(pts[n - 1]);
  return s;
}

/** Section de coque : z, bas, haut, demi-largeur, carré (2 = ovale, 6 = presque carré), largeur relative en bas, en haut, hauteur relative du maître-couple, décalage x. */
export type Section = [z: number, y0: number, y1: number, w: number, e?: number, wb?: number, wt?: number, ym?: number, x?: number];
type Peindre = (x: number, y: number, z: number) => Matiere | undefined | null;
/** Par facette, dans les paramètres de la nappe (u le long, v autour) : bords nets sur les lignes du maillage ; `false` supprime la facette. */
export type Facette = (u: number, v: number, x: number, y: number, z: number) => Matiere | undefined | null | false;
interface OptionsGrille { fermeV?: boolean; vif?: boolean; peindre?: Peindre; facette?: Facette }

const HAUT = new THREE.Vector3(0, 1, 0), UN = new THREE.Vector3(1, 1, 1);
export const place = (p: P3, r: P3 = [0, 0, 0], e: P3 = [1, 1, 1]) => new THREE.Matrix4().compose(
  new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...e));

export class Forge {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private cap = 4096; private n = 0;
  private pos = new Float32Array(this.cap * 3); private nor = new Float32Array(this.cap * 3); private col = new Float32Array(this.cap * 3); private mats = new Float32Array(this.cap * 4); private os = new Uint8Array(this.cap);
  private M: Matiere = PLASTIQUE;
  private derniere: Matiere | null = null;
  private coul = new THREE.Color(); private tp = new THREE.Vector3(); private tn = new THREE.Vector3();
  /** Os courant (pilote articulé) ; -1 : maillage rigide. */
  osCourant = -1;
  /** Transformation (rotation, translation) appliquée à tout ce qui est ajouté. */
  repere: THREE.Matrix4 | null = null;
  /** Bouts des silencieux, notés par qui les dessine : les flammes partent de là. */
  bouches: Bouche[] = [];

  de(m: Matiere) { this.M = m; return this; }
  get triangles() { return this.n / 3; }

  private agrandir(besoin: number) {
    if (this.n + besoin <= this.cap) return;
    while (this.n + besoin > this.cap) this.cap *= 2;
    const plus = <T extends Float32Array | Uint8Array>(t: T, k: number): T => { const r = new (t.constructor as new (n: number) => T)(this.cap * k); r.set(t.subarray(0, this.n * k)); return r; };
    this.pos = plus(this.pos, 3); this.nor = plus(this.nor, 3); this.col = plus(this.col, 3); this.mats = plus(this.mats, 4); this.os = plus(this.os, 1);
  }

  private sommet(p0: THREE.Vector3, n0: THREE.Vector3, m: Matiere) {
    let p = p0, n = n0;
    if (this.repere) { p = this.tp.copy(p0).applyMatrix4(this.repere); n = this.tn.copy(n0).transformDirection(this.repere); }
    if (this.n >= this.cap) this.agrandir(1);
    const i = this.n++, i3 = i * 3, i4 = i * 4;
    this.pos[i3] = p.x; this.pos[i3 + 1] = p.y; this.pos[i3 + 2] = p.z; this.nor[i3] = n.x; this.nor[i3 + 1] = n.y; this.nor[i3 + 2] = n.z;
    if (m !== this.derniere) { this.derniere = m; this.coul.setHex(m.c); }
    this.col[i3] = this.coul.r; this.col[i3 + 1] = this.coul.g; this.col[i3 + 2] = this.coul.b;
    this.mats[i4] = m.r; this.mats[i4 + 1] = m.m; this.mats[i4 + 2] = m.v; this.mats[i4 + 3] = m.e; this.os[i] = Math.max(0, this.osCourant);
  }

  /** Ajoute une géométrie three avec ses normales, dans la matière courante. */
  ajouter(g: THREE.BufferGeometry, m?: THREE.Matrix4) {
    const h = g.index ? g.toNonIndexed() : g, tm = m;
    const p = h.getAttribute("position"), n = h.getAttribute("normal"), nm = tm ? new THREE.Matrix3().getNormalMatrix(tm) : null, inv = tm ? tm.determinant() < 0 : false;
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) for (const k of inv ? [0, 2, 1] : [0, 1, 2]) {
      a.fromBufferAttribute(p, i + k); b.fromBufferAttribute(n, i + k);
      if (tm) { a.applyMatrix4(tm); b.applyMatrix3(nm!).normalize(); }
      this.sommet(a, b, this.M);
    }
    if (h !== g) h.dispose();
    g.dispose();
    return this;
  }

  /** Nappe de points (lignes × colonnes) : normales lissées, matière décidée par sommet (bords de peinture fondus), facettes filtrables. */
  grille(P: THREE.Vector3[][], o: OptionsGrille = {}) {
    const L = P.length, C = P[0].length, N: THREE.Vector3[][] = [], du = new THREE.Vector3(), dv = new THREE.Vector3();
    const col = (j: number) => o.fermeV ? (j + C) % C : Math.min(C - 1, Math.max(0, j));
    for (let i = 0; i < L; i++) {
      N.push([]);
      for (let j = 0; j < C; j++) {
        du.copy(P[Math.min(L - 1, i + 1)][j]).sub(P[Math.max(0, i - 1)][j]);
        dv.copy(P[i][col(j + 1)]).sub(P[i][col(j - 1)]);
        const n = new THREE.Vector3().crossVectors(du, dv);
        // Pôle ou section écrasée : on reprend la normale voisine le long de la nappe.
        if (n.lengthSq() < 1e-14) { du.copy(P[Math.min(L - 1, i + 2)][j]).sub(P[Math.max(0, i - 2)][j]); n.crossVectors(du, dv); }
        N[i].push(n.lengthSq() < 1e-16 ? n.set(0, 1, 0) : n.normalize());
      }
    }
    const fin = o.fermeV ? C : C - 1, centre = new THREE.Vector3(), nf = new THREE.Vector3();
    for (let i = 0; i < L - 1; i++) for (let j = 0; j < fin; j++) {
      const j2 = col(j + 1), a = P[i][j], b = P[i + 1][j], c = P[i + 1][j2], d = P[i][j2];
      let m = this.M;
      if (o.facette) { centre.copy(a).add(b).add(c).add(d).multiplyScalar(0.25); const r = o.facette((i + 0.5) / (L - 1), (j + 0.5) / C, centre.x, centre.y, centre.z); if (r === false) continue; if (r) m = r; }
      const mv = (p: THREE.Vector3) => o.peindre ? o.peindre(p.x, p.y, p.z) ?? m : m, ma = mv(a), mb = mv(b), mc = mv(c), md = mv(d);
      let na = N[i][j], nb = N[i + 1][j], nc = N[i + 1][j2], nd = N[i][j2];
      if (o.vif) {
        // Arêtes vives entre les lignes : la normale ne suit que le tour.
        du.copy(b).sub(a); dv.copy(d).sub(a); nf.crossVectors(du, dv);
        const n1 = new THREE.Vector3().crossVectors(du, dv.copy(P[i][col(j + 1)]).sub(P[i][col(j - 1)]));
        const n2 = new THREE.Vector3().crossVectors(du.copy(c).sub(d), dv.copy(P[i][col(j2 + 1)]).sub(P[i][col(j2 - 1)]));
        if (n1.lengthSq() < 1e-16) n1.copy(nf); if (n2.lengthSq() < 1e-16) n2.copy(nf);
        na = nb = n1.normalize(); nc = nd = n2.normalize();
      }
      this.sommet(a, na, ma); this.sommet(b, nb, mb); this.sommet(d, nd, md);
      this.sommet(b, nb, mb); this.sommet(c, nc, mc); this.sommet(d, nd, md);
    }
    return this;
  }

  private eventail(tour: THREE.Vector3[], sens: number, peindre?: Peindre) {
    const c = new THREE.Vector3(); for (const p of tour) c.add(p); c.multiplyScalar(1 / tour.length);
    const n = new THREE.Vector3();
    for (let i = 0; i < tour.length && n.lengthSq() < 1e-12; i++) n.crossVectors(tour[i].clone().sub(c), tour[(i + 1) % tour.length].clone().sub(c));
    if (n.lengthSq() < 1e-14) return;
    n.normalize().multiplyScalar(sens);
    const m = peindre?.(c.x, c.y, c.z) ?? this.M;
    for (let i = 0; i < tour.length; i++) {
      const a = tour[i], b = tour[(i + 1) % tour.length];
      if (sens > 0) { this.sommet(c, n, m); this.sommet(a, n, m); this.sommet(b, n, m); } else { this.sommet(c, n, m); this.sommet(b, n, m); this.sommet(a, n, m); }
    }
  }

  /** Volume tendu entre des sections successives, lissé dans la longueur. */
  coque(sections: Section[], o: { n?: number; sub?: number; peindre?: Peindre; bouts?: boolean; facette?: Facette } = {}) {
    const n = o.n ?? 24, plein = sections.map((s) => [s[0], s[1], s[2], s[3], s[4] ?? 2.6, s[5] ?? 1, s[6] ?? 1, s[7] ?? 0.5, s[8] ?? 0]);
    const P = lisser(plein, o.sub ?? 4).map(([z, y0, y1, w, e, wb, wt, ym, x]) => {
      const ex = 2 / Math.max(1.2, e), ymid = y0 + (y1 - y0) * ym, ligne: THREE.Vector3[] = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), u = Math.sign(c) * Math.abs(c) ** ex, v = Math.sign(s) * Math.abs(s) ** ex;
        const k = v > 0 ? 1 + (wt - 1) * v * v : 1 + (wb - 1) * v * v;
        ligne.push(new THREE.Vector3(x + Math.max(0, w) * u * k, ymid + (v > 0 ? (y1 - ymid) * v : (ymid - y0) * v), z));
      }
      return ligne;
    });
    this.grille(P, { fermeV: true, peindre: o.peindre, facette: o.facette });
    if (o.bouts !== false) { this.eventail(P[0], -1, o.peindre); this.eventail(P[P.length - 1], 1, o.peindre); }
    return this;
  }

  /** Bande peinte posée sur une coque : suit le chemin [u le long, v autour, demi-largeur en u], décollée de `jeu`. Sert aux décors en courbe. */
  ruban(sections: Section[], chemin: [number, number, number][], jeu = 0.0015) {
    const K = sections.length - 1, plein = sections.map((s) => [s[0], s[1] - jeu, s[2] + jeu, s[3] + jeu, s[4] ?? 2.6, s[5] ?? 1, s[6] ?? 1, s[7] ?? 0.5, s[8] ?? 0]);
    const point = (u: number, v: number) => {
      const t = Math.min(K - 1e-6, Math.max(0, u * K)), i = Math.floor(t), f = t - i, a = plein[Math.max(0, i - 1)], b = plein[i], c = plein[i + 1], d = plein[Math.min(K, i + 2)];
      const [z, y0, y1, w, e, wb, wt, ym, x] = b.map((_, j) => cr(a[j], b[j], c[j], d[j], f));
      const ex = 2 / Math.max(1.2, e), ymid = y0 + (y1 - y0) * ym, an = v * Math.PI * 2, co = Math.cos(an), si = Math.sin(an), uu = Math.sign(co) * Math.abs(co) ** ex, vv = Math.sign(si) * Math.abs(si) ** ex;
      return new THREE.Vector3(x + Math.max(0, w) * uu * (vv > 0 ? 1 + (wt - 1) * vv * vv : 1 + (wb - 1) * vv * vv), ymid + (vv > 0 ? (y1 - ymid) * vv : (ymid - y0) * vv), z);
    };
    return this.grille(lisser(chemin, 6).map(([u, v, d]) => [point(u - d, v), point(u, v), point(u + d, v)]));
  }

  /** Panneau galbé passant par une grille de points de contrôle. */
  voile(points: P3[][], o: { sub?: number; subV?: number; peindre?: Peindre; vif?: boolean; facette?: Facette } = {}) {
    const sub = o.sub ?? 4, lignes = lisser(points.map((l) => l.flat()), sub);
    const P = lignes.map((l) => {
      const pts: P3[] = []; for (let i = 0; i < l.length; i += 3) pts.push([l[i], l[i + 1], l[i + 2]]);
      return lisser(pts, o.subV ?? sub).map((p) => new THREE.Vector3(...p));
    });
    return this.grille(P, { peindre: o.peindre, vif: o.vif, facette: o.facette });
  }

  /** Tube de rayon variable le long d'une courbe ; `ex` aplatit la section. */
  tube(pts: P3[], r: number | number[], o: { n?: number; sub?: number; ex?: number; bouts?: boolean; ferme?: boolean } = {}) {
    const n = o.n ?? 10, ctrl = pts.map((p, i) => [...p, typeof r === "number" ? r : r[Math.min(i, r.length - 1)]]);
    const c = pts.length < 3 ? ctrl : lisser(ctrl, o.sub ?? 5), P: THREE.Vector3[][] = [];
    const t = new THREE.Vector3(), nrm = new THREE.Vector3(), bin = new THREE.Vector3(), q = new THREE.Quaternion(), tp = new THREE.Vector3();
    for (let i = 0; i < c.length; i++) {
      const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)];
      t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      if (i === 0) { nrm.set(1, 0, 0); if (Math.abs(t.x) > 0.9) nrm.set(0, 1, 0); nrm.addScaledVector(t, -nrm.dot(t)).normalize(); } else { q.setFromUnitVectors(tp, t); nrm.applyQuaternion(q).addScaledVector(t, -nrm.dot(t)).normalize(); }
      tp.copy(t); bin.crossVectors(t, nrm);
      const ligne: THREE.Vector3[] = [], ray = c[i][3];
      for (let j = 0; j < n; j++) {
        const an = (j / n) * Math.PI * 2;
        ligne.push(new THREE.Vector3(c[i][0], c[i][1], c[i][2]).addScaledVector(nrm, Math.cos(an) * ray * (o.ex ?? 1)).addScaledVector(bin, Math.sin(an) * ray));
      }
      P.push(ligne);
    }
    if (o.ferme) P.push(P[0]);
    this.grille(P, { fermeV: true });
    if (o.bouts !== false && !o.ferme) { this.eventail(P[0], -1); this.eventail(P[P.length - 1], 1); }
    return this;
  }

  /** Pièce de révolution : profil [position sur l'axe, rayon], autour de l'axe X par défaut. */
  tour(profil: [number, number][], o: { seg?: number; p?: P3; rot?: P3; vif?: boolean; arc?: [number, number]; onde?: (a: number, r: number) => number } = {}) {
    const seg = o.seg ?? 32, m = place(o.p ?? [0, 0, 0], o.rot), P: THREE.Vector3[][] = [], [a0, a1] = o.arc ?? [0, Math.PI * 2], ouvert = !!o.arc;
    for (const [x, r] of profil) {
      const ligne: THREE.Vector3[] = [];
      for (let j = 0; j < seg + (ouvert ? 1 : 0); j++) {
        const a = a0 + (j / seg) * (a1 - a0), rr = o.onde ? o.onde(a, r) : r;
        ligne.push(new THREE.Vector3(x, Math.cos(a) * rr, Math.sin(a) * rr).applyMatrix4(m));
      }
      P.push(ligne);
    }
    return this.grille(P, { fermeV: !ouvert, vif: o.vif });
  }

  boite(t: P3, p: P3, r: P3 = [0, 0, 0]) { return this.ajouter(new THREE.BoxGeometry(...t), place(p, r)); }
  galet(t: P3, p: P3, r: P3 = [0, 0, 0], rayon = 0.02, seg = 2) { return this.ajouter(new RoundedBoxGeometry(...t, seg, Math.min(rayon, Math.min(...t) * 0.49)), place(p, r)); }
  bille(r: number, p: P3, e: P3 = [1, 1, 1], rot: P3 = [0, 0, 0], seg = 16) { return this.ajouter(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), place(p, rot, e)); }
  /** Cylindre droit entre deux points. */
  barre(a: P3, b: P3, r: number, r2 = r, n = 10) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), l = va.distanceTo(vb);
    return this.ajouter(new THREE.CylinderGeometry(r2, r, l, n), new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(HAUT, vb.clone().sub(va).normalize()), UN));
  }
  /** Plaque découpée dans le plan (z, y), d'épaisseur `ep` centrée en x, arêtes adoucies. */
  plaque(contour: [number, number][], x: number, ep: number, biseau = 0.006, courbe = false) {
    const s = new THREE.Shape();
    s.moveTo(...contour[0]);
    if (courbe) s.splineThru([...contour.slice(1), contour[0]].map(([z, y]) => new THREE.Vector2(z, y))); else contour.slice(1).forEach(([z, y]) => s.lineTo(z, y));
    s.closePath();
    const b = Math.min(biseau, ep * 0.45), g = new THREE.ExtrudeGeometry(s, { depth: ep - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 5 });
    return this.ajouter(g, new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)).setPosition(x - ep / 2 + b, 0, 0));
  }

  /** Exécute `f` puis recopie ce qu'il a ajouté en miroir gauche/droite. */
  sym(f: () => void) {
    const d = this.n, b = this.bouches.length;
    f();
    for (const q of this.bouches.slice(b)) this.bouches.push(new Bouche(-q.x, q.y, q.z, q.rayon, new THREE.Vector3(-q.axe.x, q.axe.y, q.axe.z)));
    const fin = this.n;
    this.agrandir(fin - d);
    for (let t = d; t < fin; t += 3) for (const k of [0, 2, 1]) {
      const v = t + k, i = this.n++;
      this.pos[i * 3] = -this.pos[v * 3]; this.pos[i * 3 + 1] = this.pos[v * 3 + 1]; this.pos[i * 3 + 2] = this.pos[v * 3 + 2];
      this.nor[i * 3] = -this.nor[v * 3]; this.nor[i * 3 + 1] = this.nor[v * 3 + 1]; this.nor[i * 3 + 2] = this.nor[v * 3 + 2];
      this.col.copyWithin(i * 3, v * 3, v * 3 + 3); this.mats.copyWithin(i * 4, v * 4, v * 4 + 4); this.os[i] = this.os[v];
    }
    return this;
  }

  /** Dans le repère donné le temps de `f`. */
  dans(m: THREE.Matrix4, f: () => void) {
    const avant = this.repere; this.repere = avant ? avant.clone().multiply(m) : m;
    f(); this.repere = avant;
    return this;
  }

  geometrie(articule = false) {
    const g = new THREE.BufferGeometry(), n = this.n;
    g.setAttribute("position", new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(this.nor.slice(0, n * 3), 3));
    g.setAttribute("color", new THREE.BufferAttribute(this.col.slice(0, n * 3), 3));
    g.setAttribute("aMat", new THREE.BufferAttribute(this.mats.slice(0, n * 4), 4));
    if (articule) {
      const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { si[i * 4] = this.os[i]; sw[i * 4] = 1; }
      g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
    }
    return g;
  }
  maillage(mat: THREE.Material = matiereMoto()) {
    const m = new THREE.Mesh(this.geometrie(), mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

const parType = new Map<string, THREE.MeshPhysicalMaterial>();
/** 1 : phare de la moto du joueur allumé (de jour aussi, c'est la règle pour les motos) ; 0 : courant coupé. */
export const PHARE_MOTO = { value: 1 };
let vitre: THREE.MeshPhysicalMaterial | undefined;

/** Matière unique des motos : rugosité, métal, vernis et émission lus par sommet (`aMat`). */
export function matiereMoto(type: "joueur" | "usager" | "eteinte" = "joueur") {
  const deja = parType.get(type);
  if (deja) return deja;
  const uPhare = type === "joueur" ? PHARE_MOTO : { value: type === "usager" ? 1 : 0 };
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.07, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uPhare = uPhare;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aMat;\nvarying vec4 vMat;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvMat = aMat;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uPhare;\nvarying vec4 vMat;")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor *= vMat.x;")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor *= vMat.y;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vMat.w * (vMat.w > 0.6 ? uPhare : 1.);")
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= vMat.z;\n#endif");
  };
  m.customProgramCacheKey = () => "matiere-moto";
  parType.set(type, m);
  return m;
}

/** Verre des bulles et des optiques, partagé. */
export function verreMoto() {
  return vitre ??= deuxFaces(new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, opacity: 0.5, roughness: 0.04, metalness: 0, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }));
}

/** Étire un os ou un maillage (modelé sur l'axe Y, de longueur `l0`) entre deux points. */
export function tendre(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, l0 = 1) {
  const d = b.clone().sub(a), l = d.length() || 1e-4;
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(HAUT, d.divideScalar(l));
  m.scale.set(1, l / l0, 1);
}

/** Coude ou genou : point de pliage entre deux articulations. */
export function pli(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, vers: THREE.Vector3) {
  const ab = b.clone().sub(a), d = Math.min(ab.length(), (l1 + l2) * 0.999); ab.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const n = vers.clone().addScaledVector(ab, -vers.dot(ab)).normalize();
  return a.clone().addScaledVector(ab, x).addScaledVector(n, h);
}
