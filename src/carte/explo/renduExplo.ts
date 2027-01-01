// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Décor propre aux lieux réels : bâtiments en tuiles compactes, eaux, arbres et raquettes d'impasse. */
import * as THREE from "three";
import { placerOmbreSol, rayonCouronne, semerOmbresSol } from "../../ombres.ts";
import type { DonneesMonde } from "../types.ts";
import { hauteurPlateau } from "../carrefours.ts";

export interface MatieresExplo { facade: THREE.Material; rdc: THREE.Material; decor: THREE.Material; vegetation: THREE.Material; bitume: THREE.Material; arbre: THREE.BufferGeometry }
const EAU = new THREE.MeshStandardMaterial({ color: 0x3d6274, roughness: 0.12, metalness: 0.25 });
const TUILE = 500, PORTEE_BATI = 800, PORTEE_ARBRES = 500, TRAVEE = 3.2, ETAGE = 3, RDC = 3.5;

/** Maillage indexé à attributs courts : 28 octets par sommet. */
class Lot {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; idx: number[] = []; private c = new THREE.Color();
  face(p: number[][], n: readonly number[], couleur: number, uv?: number[]) {
    const d = this.pos.length / 3; this.c.set(couleur); p.forEach((q, i) => { this.pos.push(q[0], q[1], q[2]); this.nor.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); this.uv.push(uv ? uv[i * 2] : 0, uv ? uv[i * 2 + 1] : 0); this.col.push(this.c.r * 255, this.c.g * 255, this.c.b * 255, 255); });
    for (let i = 1; i < p.length - 1; i++) this.idx.push(d, d + i, d + i + 1);
  }
  maillage(m: THREE.Material): THREE.Mesh | null {
    if (!this.idx.length) return null; const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(this.nor), 4, true)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute("color", new THREE.BufferAttribute(new Uint8Array(this.col), 4, true)); g.setIndex(this.idx);
    const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o;
  }
}

export class DecorExplo {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group();
  private tuiles: { x: number; z: number; bati: THREE.Object3D[]; arbres: THREE.Object3D[] }[] = [];
  private dx = Infinity; private dz = Infinity;

  private donnees: DonneesMonde; private m: MatieresExplo;

  constructor(donnees: DonneesMonde, m: MatieresExplo) { this.donnees = donnees; this.m = m; }

  /** Construction par petites étapes. */
  *etapes(): Generator<void> {
    const { donnees, m } = this; let nb0 = 0;
    const par = new Map<string, { x: number; z: number; murs: Lot; rdc: Lot; toits: Lot; arbres: { x: number; z: number; e: number }[] }>();
    const tuile = (x: number, z: number) => { const i = Math.floor(x / TUILE), j = Math.floor(z / TUILE), k = `${i},${j}`; let t = par.get(k); if (!t) par.set(k, (t = { x: (i + 0.5) * TUILE, z: (j + 0.5) * TUILE, murs: new Lot(), rdc: new Lot(), toits: new Lot(), arbres: [] })); return t; };
    for (const b of donnees.batiments) {
      if (++nb0 % 10 === 0) yield;
      const t = tuile(b.x, b.z), c = Math.cos(b.cap), s = Math.sin(b.cap), hl = b.largeur / 2, hp = b.profondeur / 2, k = Math.abs(Math.round(b.x * 7 + b.z * 13));
      const P = (a: number, d: number, y: number) => [b.x + c * a - s * d, y, b.z + s * a + c * d], sols = [[-hl, -hp], [hl, -hp], [hl, hp], [-hl, hp]].map(([a, d]) => { const q = P(a, d, 0); return donnees.hauteurNaturelle(q[0], q[2]); });
      const y0 = Math.min(...sols) - 0.4, sol = sols.reduce((v, q) => v + q, 0) / 4, plat = b.style === "immeuble" || b.style === "hangar", clocher = b.style === "clocher" && Math.max(hl, hp) < 5.5, boutique = b.style === "immeuble" && b.hauteur > 6.5 && donnees.explo!.couleurSol(b.x, b.z)[2] > 0.25, haut = sol + b.hauteur, yR = boutique ? sol + RDC : y0;
      const etages = Math.max(1, Math.round((haut - yR) / ETAGE)), v0 = ((k >> 3) % 8) / 8, v1 = v0 + etages / 8, lisse = b.style === "hangar" || b.style === "clocher";
      ([[0, -1, hl, -hp], [0, 1, hl, hp], [1, 0, hp, hl], [-1, 0, hp, -hl]] as const).forEach(([na, nd, demi, dec], f) => {
        // Sommets dans le sens direct vu de l'extérieur.
        const g = na === 0 ? (e: number, y: number) => P(e * demi * nd, dec, y) : (e: number, y: number) => P(dec, -e * demi * na, y), n = [c * na - s * nd, 0, s * na + c * nd];
        const u0 = ((k + f * 3) % 8) / 8, u1 = u0 + Math.max(1, Math.round((demi * 2) / TRAVEE)) / 8;
        (lisse ? t.toits : t.murs).face([g(-1, yR), g(1, yR), g(1, haut), g(-1, haut)], n, b.mur, [u0, v0, u1, v0, u1, v1, u0, v1]);
        if (boutique) { const s0 = ((k + f) % 4) / 4, s1 = s0 + Math.max(1, Math.round((demi * 2) / 6.4)) / 4; t.rdc.face([g(-1, y0), g(1, y0), g(1, yR), g(-1, yR)], n, 0xffffff, [s0, 0, s1, 0, s1, 1, s0, 1]); }
      });
      if (clocher) { const y = haut + Math.max(4, hl * 2.6), S = [P(-hl, -hp, haut), P(-hl, hp, haut), P(hl, hp, haut), P(hl, -hp, haut)], n = [[-1, 0], [0, 1], [1, 0], [0, -1]]; S.forEach((q, i) => t.toits.face([q, S[(i + 1) % 4], P(0, 0, y)], [(c * n[i][0] - s * n[i][1]) * 0.9, 0.4, (s * n[i][0] + c * n[i][1]) * 0.9], b.toit)); }
      else if (plat) t.toits.face([P(-hl, hp, haut), P(hl, hp, haut), P(hl, -hp, haut), P(-hl, -hp, haut)], [0, 1, 0], b.style === "hangar" ? b.toit : 0x7a7d80);
      else {
        // Toit à deux pans, faîtage parallèle à la rue ; débord de 25 cm.
        const y = haut + Math.min(b.style === "clocher" ? 9 : 3.6, hp * (b.style === "clocher" ? 1.1 : 0.75)), o = 0.25, L = Math.hypot(hp, y - haut), ny = hp / L, nd = (y - haut) / L, bas = haut - (o * (y - haut)) / hp;
        for (const e of [1, -1]) { const q = [P(-hl * e, (hp + o) * e, bas), P(hl * e, (hp + o) * e, bas), P(hl * e, 0, y), P(-hl * e, 0, y)]; t.toits.face(q, [-s * nd * e, ny, c * nd * e], b.toit); }
        for (const e of [1, -1]) t.toits.face([P(hl * e, hp * e, haut), P(hl * e, -hp * e, haut), P(hl * e, 0, y)], [c * e, 0, s * e], b.mur);
      }
    }
    for (const a of donnees.arbres ?? []) tuile(a.x, a.z).arbres.push(a);
    const couronne = rayonCouronne(m.arbre), pose = new THREE.Object3D();
    for (const t of par.values()) {
      yield;
      const bati: THREE.Object3D[] = [], arbres: THREE.Object3D[] = []; for (const [lot, mat] of [[t.murs, m.facade], [t.rdc, m.rdc], [t.toits, m.decor]] as const) { const o = lot.maillage(mat); if (o) bati.push(o); yield; }
      if (t.arbres.length) {
        const im = new THREE.InstancedMesh(m.arbre, m.vegetation, t.arbres.length), ys = t.arbres.map((a) => donnees.hauteurNaturelle(a.x, a.z));
        t.arbres.forEach((a, i) => { pose.position.set(a.x, ys[i] - 0.15, a.z); pose.rotation.set(0, (a.x * 7 + a.z * 3) % 6.28, 0); pose.scale.setScalar(a.e); pose.updateMatrix(); im.setMatrixAt(i, pose.matrix); }); im.castShadow = true; im.computeBoundingSphere();
        arbres.push(im, semerOmbresSol(t.arbres.map((a, i) => placerOmbreSol(a.x, ys[i], a.z, couronne * a.e * 1.2))));
      }
      this.groupe.add(...bati, ...arbres); this.tuiles.push({ x: t.x, z: t.z, bati, arbres });
    }
    // Eaux : nappes planes, un maillage par plan d'eau et par tuile.
    yield;
    for (const e of donnees.explo!.eaux) { const g = new THREE.ShapeGeometry(new THREE.Shape(e.contour.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, e.y - 0.45, 0), o = new THREE.Mesh(g, EAU); o.receiveShadow = true; this.groupe.add(o); }
    // Raquettes : le demi-tour en bout d'impasse est revêtu, comme le lit la physique.
    const nb = new Map<number, number>(); for (const r of donnees.routes) for (const n of [r.noeudDepart, r.noeudArrivee]) if (n !== undefined) nb.set(n, (nb.get(n) ?? 0) + 1);
    const lot = new Lot(); for (const n of donnees.noeuds) if (nb.get(n.id) === 1 && n.rayon && !n.voisin) { const c = Array.from({ length: 20 }, (_, i) => { const a = (-i / 20) * Math.PI * 2; const x = n.x + Math.cos(a) * n.rayon!, z = n.z + Math.sin(a) * n.rayon!; return [x, hauteurPlateau(n, x, z) + 0.02, z]; }); lot.face(c, [0, 1, 0], 0xffffff, c.flatMap((q) => [q[0] / 10, q[2] / 14])); }
    const r = lot.maillage(m.bitume); if (r) { r.castShadow = false; this.groupe.add(r); }
  }

  /** Cache ce qui est trop loin pour se voir derrière les façades. */
  suivre(x: number, z: number) {
    if (Math.hypot(x - this.dx, z - this.dz) < 40) return; this.dx = x; this.dz = z;
    for (const t of this.tuiles) { const d = Math.max(0, Math.hypot(t.x - x, t.z - z) - TUILE * 0.7); for (const o of t.bati) o.visible = d < PORTEE_BATI; for (const o of t.arbres) o.visible = d < PORTEE_ARBRES; }
  }
}
