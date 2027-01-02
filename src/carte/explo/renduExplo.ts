// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Décor propre aux lieux réels : bâtiments en tuiles compactes, eaux, arbres et raquettes d'impasse. */
import * as THREE from "three";
import { placerOmbreSol, rayonCouronne, semerOmbresSol } from "../../ombres.ts";
import type { BatimentMonde, DonneesMonde } from "../types.ts";
import { Lot, dresser, voisinage, type Alentours, type Detail, type Enfoui } from "./bati.ts";
import { hauteurPlateau } from "../carrefours.ts";
import { construireTunnels } from "./modeleTunnel.ts";

export interface MatieresExplo { facade: THREE.Material; rdc: THREE.Material; decor: THREE.Material; vegetation: THREE.Material; bitume: THREE.Material; arbre: THREE.BufferGeometry }
const EAU = new THREE.MeshStandardMaterial({ color: 0x3d6274, roughness: 0.12, metalness: 0.25 });
const TUILE = 500, PORTEE_BATI = 800, PORTEE_ARBRES = 500;
/** Les ornements d'une case se construisent à moins de PRES m d'elle et se libèrent au-delà de LOIN. */
const PRES = 120, LOIN = 260;
/** Triangles d'une case ornée, rapportés à ses volumes nus ; en ville dense (plus de DENSE bâtiments), pas plus qu'eux. */
export const AJOUT = 1.3, AJOUT_DENSE = 1, DENSE = 250;

interface Case {
  x: number; z: number; batiments: BatimentMonde[]; bati: THREE.Object3D[]; fin: THREE.Object3D[] | null; arbres: THREE.Object3D[];
}

export class DecorExplo {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group();
  private tuiles: Case[] = [];
  private a!: Alentours; private enfoui!: Enfoui;
  private dx = Infinity; private dz = Infinity;

  private donnees: DonneesMonde; private m: MatieresExplo;

  constructor(donnees: DonneesMonde, m: MatieresExplo) { this.donnees = donnees; this.m = m; }

  /** Construction par petites étapes. */
  *etapes(): Generator<void> {
    const { donnees, m } = this; let nb0 = 0;
    const par = new Map<string, { x: number; z: number; batiments: BatimentMonde[]; arbres: { x: number; z: number; e: number }[] }>();
    const tuile = (x: number, z: number) => { const i = Math.floor(x / TUILE), j = Math.floor(z / TUILE), k = `${i},${j}`; let t = par.get(k); if (!t) par.set(k, (t = { x: (i + 0.5) * TUILE, z: (j + 0.5) * TUILE, batiments: [], arbres: [] })); return t; };
    for (const b of donnees.batiments) tuile(b.x, b.z).batiments.push(b);
    for (const a of donnees.arbres ?? []) tuile(a.x, a.z).arbres.push(a);
    this.a = { sol: donnees.hauteurNaturelle, boutique: (b) => donnees.explo!.couleurSol(b.x, b.z)[2] > 0.25, rue: rues(donnees) };
    yield; this.enfoui = voisinage(donnees.batiments, this.a); yield;
    const couronne = rayonCouronne(m.arbre), pose = new THREE.Object3D();
    for (const t of par.values()) {
      yield;
      const lots = { murs: new Lot(), rdc: new Lot(), toits: new Lot() };
      for (const b of t.batiments) { if (++nb0 % 10 === 0) yield; dresser(b, lots, this.a, this.enfoui); }
      const bati: THREE.Object3D[] = [], arbres: THREE.Object3D[] = []; for (const [lot, mat] of [[lots.murs, m.facade], [lots.rdc, m.rdc], [lots.toits, m.decor]] as const) { const o = lot.maillage(mat); if (o) bati.push(o); yield; }
      if (t.arbres.length) {
        const im = new THREE.InstancedMesh(m.arbre, m.vegetation, t.arbres.length), ys = t.arbres.map((a) => donnees.hauteurNaturelle(a.x, a.z));
        t.arbres.forEach((a, i) => { pose.position.set(a.x, ys[i] - 0.15, a.z); pose.rotation.set(0, (a.x * 7 + a.z * 3) % 6.28, 0); pose.scale.setScalar(a.e); pose.updateMatrix(); im.setMatrixAt(i, pose.matrix); }); im.castShadow = true; im.computeBoundingSphere();
        arbres.push(im, semerOmbresSol(t.arbres.map((a, i) => placerOmbreSol(a.x, ys[i], a.z, couronne * a.e * 1.2))));
      }
      this.groupe.add(...bati, ...arbres); this.tuiles.push({ x: t.x, z: t.z, batiments: t.batiments, bati, fin: null, arbres });
    }
    // Eaux : nappes planes, un maillage par plan d'eau et par tuile.
    yield;
    for (const e of donnees.explo!.eaux) { const g = new THREE.ShapeGeometry(new THREE.Shape(e.contour.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, e.y - 0.45, 0), o = new THREE.Mesh(g, EAU); o.receiveShadow = true; this.groupe.add(o); }
    const tubes = yield* construireTunnels(donnees, m.decor); if (tubes.length) this.groupe.add(...tubes);
    // Raquettes : le demi-tour en bout d'impasse est revêtu, comme le lit la physique.
    const nb = new Map<number, number>(); for (const r of donnees.routes) for (const n of [r.noeudDepart, r.noeudArrivee]) if (n !== undefined) nb.set(n, (nb.get(n) ?? 0) + 1);
    const lot = new Lot(); for (const n of donnees.noeuds) if (nb.get(n.id) === 1 && n.rayon && !n.voisin) { const c = Array.from({ length: 20 }, (_, i) => { const a = (-i / 20) * Math.PI * 2; const x = n.x + Math.cos(a) * n.rayon!, z = n.z + Math.sin(a) * n.rayon!; return [x, hauteurPlateau(n, x, z) + 0.02, z]; }); lot.face(c, [0, 1, 0], 0xffffff, c.flatMap((q) => [q[0] / 10, q[2] / 14])); }
    const r = lot.maillage(m.bitume); if (r) { r.castShadow = false; this.groupe.add(r); }
  }

  private ecart(t: Case, x: number, z: number) { return Math.hypot(Math.max(0, Math.abs(t.x - x) - TUILE / 2), Math.max(0, Math.abs(t.z - z) - TUILE / 2)); }

  /** Cache ce qui est trop loin pour se voir derrière les façades, et rend les ornements des cases quittées. */
  suivre(x: number, z: number) {
    if (Math.hypot(x - this.dx, z - this.dz) < 40) return; this.dx = x; this.dz = z;
    for (const t of this.tuiles) {
      if (t.fin && this.ecart(t, x, z) > LOIN) { for (const o of t.fin) { this.groupe.remove(o); (o as THREE.Mesh).geometry.dispose(); } t.fin = null; }
      this.montrer(t, x, z);
    }
  }
  private montrer(t: Case, x: number, z: number) {
    const d = Math.max(0, Math.hypot(t.x - x, t.z - z) - TUILE * 0.7);
    for (const o of t.bati) o.visible = !t.fin && d < PORTEE_BATI; for (const o of t.fin ?? []) o.visible = d < PORTEE_BATI; for (const o of t.arbres) o.visible = d < PORTEE_ARBRES;
  }

  /** La case à orner la plus pressante (proche, puis devant), ou null. `note` : plus petite, plus urgente. */
  aOrner(x: number, z: number, vx: number, vz: number): { note: number; etapes(): Generator<void> } | null {
    const v = Math.hypot(vx, vz); let choix: Case | null = null, note = Infinity;
    for (const t of this.tuiles) {
      if (t.fin || !t.batiments.length) continue; const d = this.ecart(t, x, z); if (d > PRES) continue;
      const n = d - (v > 1 ? (((t.x - x) * vx + (t.z - z) * vz) / (v * Math.hypot(t.x - x, t.z - z) || 1)) * 60 : 0); if (n < note) { note = n; choix = t; }
    }
    return choix && { note, etapes: () => this.orner(choix) };
  }

  /** Refait les bâtiments d'une case avec leurs ornements, puis les substitue aux volumes nus : pas un appel de dessin de plus. */
  *orner(t: Case): Generator<void> {
    const lots = { murs: new Lot(), rdc: new Lot(), toits: new Lot() }, details: Detail[] = []; let nb = 0;
    for (const b of t.batiments) { dresser(b, lots, this.a, this.enfoui, details); if (++nb % 10 === 0) yield; }
    let reste = budget(t.batiments, this.a.boutique, lots.murs.triangles + lots.rdc.triangles + lots.toits.triangles);
    details.sort((p, q) => p.rang - q.rang); yield;
    for (const d of details) if (d.tris <= reste) { reste -= d.tris; d.poser(); if (++nb % 25 === 0) yield; }
    const fin: THREE.Object3D[] = []; for (const [lot, mat] of [[lots.murs, this.m.facade], [lots.rdc, this.m.rdc], [lots.toits, this.m.decor]] as const) { const o = lot.maillage(mat); if (o) { o.visible = false; fin.push(o); } yield; }
    this.groupe.add(...fin); t.fin = fin; for (const o of t.bati) (o as THREE.Mesh).geometry.dispose(); // hors de la carte graphique tant qu'ils sont cachés
    this.montrer(t, this.dx, this.dz);
  }
}

/** Triangles d'ornements admis dans une case qui en compte déjà `nus`. */
export function budget(batiments: readonly BatimentMonde[], boutique: Alentours["boutique"], nus: number): number {
  // Volumes sans rien retirer : quatre murs (huit triangles de plus avec une devanture) et un toit simple.
  let base = 0; for (const b of batiments) base += b.style === "immeuble" ? (b.hauteur > 6.5 && boutique(b) ? 18 : 10) : b.style === "clocher" ? 12 : 14;
  return Math.max(0, Math.floor(base * (batiments.length > DENSE ? AJOUT_DENSE : AJOUT)) - nus);
}

/** Écart d'un point à la rue la plus proche (à moins de 45 m), d'après les points des routes. */
export function rues(donnees: Pick<DonneesMonde, "routes">): Alentours["rue"] {
  const CASE = 45, grille = new Map<number, number[]>(), cle = (i: number, j: number) => (i + 2000) * 5000 + j + 2000;
  for (const r of donnees.routes) if (!r.niveau) for (const p of r.points) { const k = cle(Math.floor(p.x / CASE), Math.floor(p.z / CASE)), l = grille.get(k); if (l) l.push(p.x, p.z); else grille.set(k, [p.x, p.z]); }
  return (x, z) => {
    let m: [number, number] | null = null, d = CASE * CASE; const i = Math.floor(x / CASE), j = Math.floor(z / CASE);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const l = grille.get(cle(a, b)); if (l) for (let n = 0; n < l.length; n += 2) { const dx = l[n] - x, dz = l[n + 1] - z, e = dx * dx + dz * dz; if (e < d) { d = e; m = [dx, dz]; } } }
    return m;
  };
}
