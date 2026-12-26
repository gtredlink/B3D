/** Carrosseries paramétrées pour toutes les voitures du catalogue et le trafic. */
import * as THREE from "three";
import { Atelier, toon, type P3 } from "./formes.ts";
import { creerOmbreUsager } from "./ombres.ts";
import type { Voiture } from "./physique/voiture.ts";
import { TYPES } from "./trafic.ts";

const NOIR = 0x1d2028, GOMME = 0x26262c, ALU = 0xb4bcc8, VITRE = 0x31455c, SOMBRE = 0x2b2f3a, PHARE = 0xfff4d0, CLAIR = 0xe4e8ee;
type Profil = [number, number][];
type Largeur = (z: number, y: number) => number;

const TRANCHES = 5;
function coque(a: Atelier, contour: Profil, larg: Largeur, couleur: number) {
  const v = contour.map(([z, y]) => new THREE.Vector2(z, y));
  if (THREE.ShapeUtils.area(v) < 0) v.reverse();
  const pos: number[] = [];
  const pt = (p: THREE.Vector2, s: number) => [s * larg(p.x, p.y), p.y, p.x];
  v.forEach((p, i) => {
    const q = v[(i + 1) % v.length];
    for (let k = 0; k < TRANCHES; k++) {
      const s0 = -1 + (2 * k) / TRANCHES, s1 = -1 + (2 * (k + 1)) / TRANCHES;
      pos.push(...pt(p, s0), ...pt(p, s1), ...pt(q, s0), ...pt(p, s1), ...pt(q, s1), ...pt(q, s0));
    }
  });
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(v, [])) {
    pos.push(...pt(v[i], 1), ...pt(v[k], 1), ...pt(v[j], 1), ...pt(v[i], -1), ...pt(v[j], -1), ...pt(v[k], -1));
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
  a.ajouter(geo, couleur);
}

/** Déformation directionnelle (enfoncement + froissement + limite max). */
function deformerMaillage(
  mesh: THREE.Mesh,
  origine: Float32Array,
  xLocal: number,
  zLocal: number,
  nxLocal: number,
  nzLocal: number,
  force: number,
  rayon = 1.25,
  maxAbs = 0.55,
) {
  const pos = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
  const arr = pos.array as Float32Array;
  const maxDent = Math.min(0.65, force * 0.32);
  const ln = Math.hypot(nxLocal, nzLocal);
  const baseNx = ln > 1e-4 ? nxLocal / ln : 0;
  const baseNz = ln > 1e-4 ? nzLocal / ln : 0;
  for (let i = 0; i < pos.count; i++) {
    const ix = i * 3;
    const x = arr[ix], y = arr[ix + 1], z = arr[ix + 2];
    const ox = origine[ix], oy = origine[ix + 1], oz = origine[ix + 2];
    const d = Math.hypot(x - xLocal, z - zLocal);
    if (d > rayon) continue;
    const w = (1 - d / rayon) ** 2;
    const cX = -x, cZ = -z, cl = Math.hypot(cX, cZ) || 1;
    const dirX = ln > 1e-4 ? baseNx * 0.72 + (cX / cl) * 0.28 : cX / cl;
    const dirZ = ln > 1e-4 ? baseNz * 0.72 + (cZ / cl) * 0.28 : cZ / cl;
    const froisse = Math.sin(i * 12.7 + ox * 7.3 + oz * 5.1) * 0.045 * w * force;
    const nx = x + dirX * maxDent * w + froisse;
    const ny = y + (Math.abs(froisse) * 0.85 + (y > 0.65 ? maxDent * w * 0.16 : 0));
    const nz = z + dirZ * maxDent * w + froisse;
    const dx = nx - ox, dy = ny - oy, dz = nz - oz, dist = Math.hypot(dx, dy, dz);
    if (dist > maxAbs) {
      const s = maxAbs / dist;
      arr[ix] = ox + dx * s; arr[ix + 1] = oy + dy * s; arr[ix + 2] = oz + dz * s;
    } else {
      arr[ix] = nx; arr[ix + 1] = ny; arr[ix + 2] = nz;
    }
  }
  pos.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}
const passage = (z: number, r: number, bas: number): Profil => Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * Math.PI; return [z + Math.cos(t) * r, bas + Math.sin(t) * r * 1.08]; });

function essieu(r: number, voie: number, l = 0.2, janteCoul = ALU) {
  const a = new Atelier();
  for (const c of [-1, 1]) roue(a, r, l, c * voie / 2, c, janteCoul);
  return a.geometrie();
}
function roue(a: Atelier, r: number, l: number, x: number, c: number, janteCoul = ALU) {
  a.rouleau(r, l, [x, 0, 0], GOMME, 24); a.rouleau(r * 0.68, l + 0.012, [x, 0, 0], SOMBRE, 20);
  for (let i = 0; i < 5; i++) { const t = (i / 5) * Math.PI * 2; a.boite([0.03, r * 0.62, 0.07], [x + c * (l / 2 + 0.005), Math.cos(t) * r * 0.34, Math.sin(t) * r * 0.34], janteCoul, [t, 0, 0]); }
  a.tore(r * 0.68, 0.018, [x + c * l * 0.5, 0, 0], janteCoul, 22);
}

interface Forme { corps: THREE.BufferGeometry; feux: THREE.BufferGeometry; rayon: number; voie: number; av: number; ar: number }

function tourisme(
  L: number, l: number, h: number, av: number, ar: number, r: number, coul: number,
  o: { pareBrise: number; toit: [number, number]; custode: number; capot: number; coffre: number; malle: number; bas?: number; jantes?: number },
): Forme {
  const a = new Atelier(), f = new Atelier(), w = l / 2, D = L / 2, bas = o.bas ?? 0.2, ceinture = o.capot + 0.08;
  const larg: Largeur = (z, y) => { const b = Math.max(0, (Math.abs(z) - D * 0.72) / (D * 0.28)); return (w - Math.max(0, y - 0.6) * 0.14 - Math.max(0, 0.42 - y) * 0.2) * (1 - 0.15 * b * b); };
  coque(a, [[-D + 0.06, bas], [-D, bas + 0.22], [-D + 0.05, bas + 0.40], [-D + 0.2, o.capot - 0.12], [o.pareBrise - 0.05, o.capot], [0, ceinture], [o.custode, ceinture + 0.03], [o.malle, o.coffre], [D - 0.05, o.coffre - 0.05], [D, bas + 0.35], [D - 0.06, bas + 0.04],
    ...passage(ar, r + 0.06, bas), ...passage(av, r + 0.06, bas)], larg, coul);
  const vitre: Largeur = (_z, y) => w - 0.1 - (y - ceinture) * 0.40;
  coque(a, [[o.pareBrise, o.capot - 0.02], [o.toit[0], h - 0.03], [o.toit[1], h - 0.02], [o.custode + 0.12, ceinture]], vitre, VITRE);
  const wt = vitre(0, h), wb = vitre(0, ceinture), mil = (o.toit[0] + o.toit[1]) / 2;
  a.boite([wt * 2 + 0.03, 0.05, o.toit[1] - o.toit[0] + 0.1], [0, h, mil], coul);
  for (const c of [-1, 1]) {
    a.tube([c * wb, o.capot, o.pareBrise], [c * wt, h, o.toit[0]], 0.035, coul);
    a.tube([c * wt, h, o.toit[1]], [c * wb, ceinture, o.custode + 0.1], 0.05, coul);
    a.tube([c * wt, h, mil + 0.1], [c * (wb + 0.01), ceinture, mil + 0.18], 0.03, coul);
    a.boite([0.16, 0.12, 0.1], [c * (w + 0.04), ceinture + 0.08, o.pareBrise + 0.35], coul);
    a.boite([0.36, 0.12, 0.1], [c * (w * 0.85 - 0.2), bas + 0.38, -D + 0.09], PHARE, [0, c * -0.22, 0]);
    f.boite([0.38, 0.12, 0.08], [c * (w * 0.85 - 0.2), o.coffre - 0.18, D - 0.03], 0xffffff);
  }
  a.boite([w * 1.0, 0.13, 0.05], [0, bas + 0.22, -D + 0.02], NOIR);
  a.boite([0.52, 0.11, 0.03], [0, bas + 0.09, -D + 0.02], CLAIR);
  a.boite([0.52, 0.11, 0.03], [0, bas + 0.26, D + 0.005], CLAIR);
  a.boite([w * 1.5, 0.1, 0.08], [0, bas + 0.07, D - 0.05], SOMBRE);
  return { corps: a.geometrie(), feux: f.geometrie(), rayon: r, voie: l - 0.24, av, ar };
}

function fourgon(coul: number): Forme {
  const a = new Atelier(), f = new Atelier(), D = 2.6, w = 0.99, h = 2.3;
  const larg: Largeur = (z, y) => w - Math.max(0, y - 1.1) * 0.07 - (z < -2.3 ? 0.06 : 0);
  coque(a, [[-D + 0.05, 0.26], [-D, 0.6], [-D + 0.1, 0.98], [-1.75, 1.2], [-1.0, 2.2], [-0.8, h], [D - 0.05, h], [D, 0.35], ...passage(1.6, 0.42, 0.26), ...passage(-1.75, 0.42, 0.26)], larg, coul);
  coque(a, [[-1.72, 1.24], [-1.06, 2.13], [-0.99, 2.13], [-1.6, 1.24]], (_z, y) => 0.93 - (y - 1.2) * 0.08, VITRE);
  for (const c of [-1, 1]) {
    a.boite([0.02, 0.6, 0.85], [c * 0.955, 1.6, -0.75], VITRE); a.boite([0.02, 0.05, 2.7], [c * 0.985, 0.95, 1.0], SOMBRE); a.boite([0.18, 0.26, 0.12], [c * 1.08, 1.45, -1.35], NOIR);
    a.boite([0.3, 0.2, 0.08], [c * 0.72, 0.86, -D + 0.05], PHARE); f.boite([0.14, 0.4, 0.05], [c * 0.88, 1.1, D + 0.005], 0xffffff);
  }
  a.boite([1.3, 0.2, 0.05], [0, 0.6, -D + 0.01], NOIR); a.boite([0.02, 1.7, 0.02], [0, 1.3, D], SOMBRE); a.boite([1.9, 0.14, 0.12], [0, 0.42, D], SOMBRE); a.boite([0.52, 0.11, 0.03], [0.3, 0.62, D + 0.01], CLAIR);
  return { corps: a.geometrie(), feux: f.geometrie(), rayon: 0.35, voie: 1.74, av: -1.75, ar: 1.6 };
}

function camion(coul: number): Forme {
  const a = new Atelier(), f = new Atelier(), D = 3.8;
  coque(a, [[-D, 0.45], [-D, 1.4], [-D + 0.22, 2.65], [-2.0, 2.75], [-2.0, 0.5], ...passage(-2.75, 0.55, 0.45)], () => 1.12, coul);
  coque(a, [[-D - 0.01, 1.5], [-D + 0.17, 2.45], [-D + 0.3, 2.45], [-D + 0.12, 1.5]], () => 1.0, VITRE);
  a.boite([2.35, 2.35, 5.6], [0, 1.95, 0.98], 0xe9ebee); a.boite([2.37, 0.3, 5.62], [0, 1.6, 0.98], coul); a.boite([0.9, 0.22, 7.2], [0, 0.68, 0], SOMBRE);
  for (const c of [-1, 1]) {
    a.boite([0.02, 0.75, 0.9], [c * 1.13, 1.95, -2.85], VITRE); a.boite([0.36, 0.2, 0.06], [c * 0.8, 0.8, -D], PHARE); a.boite([0.2, 0.5, 0.12], [c * 1.25, 1.95, -3.5], NOIR); a.boite([0.06, 0.4, 2.2], [c * 1.1, 0.62, -0.6], ALU);
    f.boite([0.36, 0.16, 0.05], [c * 0.9, 0.66, D + 0.005], 0xffffff);
  }
  a.boite([1.7, 0.4, 0.05], [0, 1.1, -D - 0.005], NOIR); a.boite([2.2, 0.14, 0.1], [0, 0.52, D - 0.02], 0xd8372f);
  return { corps: a.geometrie(), feux: f.geometrie(), rayon: 0.48, voie: 1.95, av: -2.75, ar: 2.3 };
}

const TEINTES = [0xe8e9ec, 0x8d96a3, 0x2f5f9a, 0x9c3038, 0x3d6b52, 0x3a3e4a];
const CORPS = toon({ vertexColors: true }), FEU = new THREE.MeshBasicMaterial({ color: 0x8e1f22 }), STOP = new THREE.MeshBasicMaterial({ color: 0xff3a2a });
const formes = new Map<string, Forme>();
const essieux = new Map<string, THREE.BufferGeometry>();
const garder = <K, V>(m: Map<K, V>, k: K, f: () => V) => { let v = m.get(k); if (!v) m.set(k, (v = f())); return v; };

function ecraserTotal(
  mesh: THREE.Mesh,
  origine: Float32Array,
  xLocal: number,
  zLocal: number,
  nxLocal: number,
  nzLocal: number,
  intensite: number,
) {
  const pos = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
  const arr = pos.array as Float32Array;
  const kForce = Math.min(1.8, Math.max(1.0, intensite / 32));
  const ln = Math.hypot(nxLocal, nzLocal);
  const bx = ln > 1e-4 ? nxLocal / ln : 0;
  const bz = ln > 1e-4 ? nzLocal / ln : 0;
  for (let i = 0; i < pos.count; i++) {
    const ix = i * 3;
    const ox = origine[ix], oy = origine[ix + 1], oz = origine[ix + 2];
    const d = Math.hypot(ox - xLocal, oz - zLocal);
    const w = Math.max(0.28, 1 - d / 3.4);
    const cX = -ox, cZ = -oz, cl = Math.hypot(cX, cZ) || 1;
    const dxDir = bx * 0.55 + (cX / cl) * 0.45;
    const dzDir = bz * 0.55 + (cZ / cl) * 0.45;
    const chaos = Math.sin(i * 19.3 + ox * 9.7 + oz * 6.3) * 0.14 * w * kForce;
    let nx = ox + dxDir * 0.58 * w * kForce + chaos;
    let ny = oy + (oy > 0.95 ? -0.30 * w : 0.14 * w) + Math.abs(chaos) * 0.65;
    let nz = oz + dzDir * 0.62 * w * kForce + Math.cos(i * 14.1 + oz * 8.1) * 0.12 * w * kForce;
    const dx = nx - ox, dy = ny - oy, dz = nz - oz, dist = Math.hypot(dx, dy, dz);
    if (dist > 0.92) {
      const s = 0.92 / dist;
      nx = ox + dx * s; ny = oy + dy * s; nz = oz + dz * s;
    }
    arr[ix] = nx; arr[ix + 1] = Math.max(0.12, ny); arr[ix + 2] = nz;
  }
  pos.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

export class ModeleUsager {
  racine = new THREE.Group();
  readonly av: number; readonly ar: number;
  readonly couleur: number;
  endommage = false;
  private feux: THREE.Mesh; private roues: THREE.Mesh[];
  private corpsMesh: THREE.Mesh;
  private corpsOrigine: Float32Array | null = null;
  constructor(type: number, teinte: number) {
    const coul = TEINTES[teinte % TEINTES.length], g = TYPES[type];
    this.couleur = coul;
    const f = garder(formes, `${type}-${teinte}`, () => type === 0
      ? tourisme(g.L, g.l, g.h, -1.2, 1.25, 0.3, coul, { pareBrise: -0.95, toit: [-0.3, 1.35], custode: 1.62, capot: 0.92, coffre: 0.94, malle: 1.8 })
      : type === 1 ? tourisme(g.L, g.l, g.h, -1.4, 1.35, 0.33, coul, { pareBrise: -0.85, toit: [-0.15, 0.95], custode: 1.45, capot: 0.9, coffre: 0.98, malle: 1.75 })
      : type === 2 ? fourgon(coul) : camion(coul));
    const maille = (geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; this.racine.add(o); return o; };
    this.corpsMesh = maille(f.corps, CORPS); this.feux = maille(f.feux, FEU); this.av = f.av; this.ar = f.ar;
    const e = garder(essieux, `${f.rayon}-${f.voie}`, () => essieu(f.rayon, f.voie));
    this.roues = [f.av, f.ar].map((z) => { const o = maille(e, CORPS); o.position.set(0, f.rayon, z); return o; });
    this.racine.add(creerOmbreUsager(g.l * 1.15, g.L * 1.08));
    this.racine.rotation.order = "YXZ";
  }
  deformer(xLocal: number, zLocal: number, nxLocal: number, nzLocal: number, force: number) {
    if (!this.corpsOrigine) {
      this.corpsMesh.geometry = this.corpsMesh.geometry.clone();
      this.corpsOrigine = new Float32Array((this.corpsMesh.geometry.getAttribute("position") as THREE.BufferAttribute).array);
    }
    this.endommage = true;
    const rayon = Math.min(1.85, 0.95 + force * 0.40);
    deformerMaillage(this.corpsMesh, this.corpsOrigine, xLocal, zLocal, nxLocal, nzLocal, force, rayon, 0.58);
  }
  pulveriser(xLocal: number, zLocal: number, nxLocal: number, nzLocal: number, intensite: number) {
    if (!this.corpsOrigine) {
      this.corpsMesh.geometry = this.corpsMesh.geometry.clone();
      this.corpsOrigine = new Float32Array((this.corpsMesh.geometry.getAttribute("position") as THREE.BufferAttribute).array);
    }
    this.endommage = true;
    ecraserTotal(this.corpsMesh, this.corpsOrigine, xLocal, zLocal, nxLocal, nzLocal, intensite);
    if (intensite >= 44) this.roues.forEach((r) => { r.visible = false; });
    else if (this.roues[0]) this.roues[0].visible = false;
  }
  reparer() {
    if (!this.endommage) return;
    if (this.corpsOrigine) {
      const pos = this.corpsMesh.geometry.getAttribute("position") as THREE.BufferAttribute;
      (pos.array as Float32Array).set(this.corpsOrigine);
      pos.needsUpdate = true;
      this.corpsMesh.geometry.computeVertexNormals();
    }
    this.roues.forEach((r) => { r.visible = true; });
    this.endommage = false;
  }
  freiner(v: boolean) { this.feux.material = v ? STOP : FEU; }
  tourner(t: number) { for (const r of this.roues) r.rotation.x = -t; }
}

/** Voiture du joueur : roues suspendues, volant, habitacle et silhouette adaptée au modèle. */
export class ModeleVoiture {
  racine = new THREE.Group();
  repereCaisse = new THREE.Group();
  private roues: { pivot: THREE.Group; roue: THREE.Mesh }[] = [];
  private feux: THREE.Mesh; private volant = new THREE.Group(); private habitacle = new THREE.Group(); private dehors: THREE.Object3D[];
  private corpsMesh: THREE.Mesh;
  private corpsOrigine: Float32Array;
  private aileronMesh: THREE.Mesh | null = null;

  constructor(v: Voiture) {
    const f = v.fiche, vis = f.visuel, av = -(f.empattement - f.cgArriere), ar = f.cgArriere, c = this.repereCaisse;
    const D = f.longueur / 2, w = f.largeur / 2;
    const profil = (() => {
      switch (vis.carrosserie) {
        case "citadine": return { pareBrise: -0.92, toit: [-0.30, 1.32] as [number, number], custode: 1.56, capot: 0.90, coffre: 0.94, malle: D - 0.12, bas: 0.20 };
        case "compacte": return { pareBrise: -0.88, toit: [-0.22, 1.25] as [number, number], custode: 1.66, capot: 0.88, coffre: 0.92, malle: D - 0.16, bas: 0.19 };
        case "berline":  return { pareBrise: -0.85, toit: [-0.15, 0.95] as [number, number], custode: 1.52, capot: 0.89, coffre: 0.96, malle: D - 0.25, bas: 0.20 };
        case "muscle":   return { pareBrise: -0.58, toit: [0.06, 0.85] as [number, number], custode: 1.58, capot: 0.92, coffre: 0.96, malle: D - 0.15, bas: 0.18 };
        case "rallye":   return { pareBrise: -0.82, toit: [-0.15, 0.95] as [number, number], custode: 1.52, capot: 0.88, coffre: 0.94, malle: D - 0.20, bas: 0.22 };
        case "supercar": return { pareBrise: -1.05, toit: [-0.35, 0.55] as [number, number], custode: 1.30, capot: 0.72, coffre: 0.84, malle: D - 0.14, bas: 0.14 };
        case "4x4":      return { pareBrise: -0.96, toit: [-0.38, 1.72] as [number, number], custode: 1.92, capot: 1.12, coffre: 1.16, malle: D - 0.12, bas: 0.34 };
        default:         return { pareBrise: -0.72, toit: [-0.05, 0.62] as [number, number], custode: 1.38, capot: 0.86, coffre: 0.95, malle: 1.62, bas: 0.20 };
      }
    })();

    const forme = tourisme(f.longueur, f.largeur, vis.hauteur, av, ar, f.rayonRoue, vis.couleur, profil);
    const maille = (geo: THREE.BufferGeometry, m: THREE.Material, p: THREE.Object3D) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
    const corps = maille(forme.corps, CORPS, c); this.feux = maille(forme.feux, FEU, c);
    this.corpsMesh = corps;
    this.corpsOrigine = new Float32Array((forme.corps.getAttribute("position") as THREE.BufferAttribute).array);

    const plus = new Atelier();
    if (vis.bandes !== undefined) {
      for (const x of [-0.2, 0.2]) {
        plus.boite([0.16, 0.014, Math.max(0.8, (-D * 0.6 - profil.pareBrise) * -1)], [x, profil.capot - 0.04, (profil.pareBrise - D) / 2 + 0.15], vis.bandes, [0.10, 0, 0]);
      }
    }
    if (vis.aileron) {
      const aAil = new Atelier();
      const hAil = vis.carrosserie === "rallye" ? profil.coffre + 0.26 : vis.carrosserie === "supercar" ? profil.coffre + 0.24 : profil.coffre + 0.14;
      aAil.boite([f.largeur * 0.82, 0.04, vis.carrosserie === "supercar" ? 0.30 : 0.20], [0, hAil, D - 0.14], NOIR, [-0.1, 0, 0]);
      for (const x of [-f.largeur * 0.30, f.largeur * 0.30]) {
        aAil.boite([0.04, hAil - profil.coffre + 0.08, 0.14], [x, (hAil + profil.coffre) / 2, D - 0.16], NOIR);
      }
      this.aileronMesh = maille(aAil.geometrie(), CORPS, c);
    }
    if (vis.carrosserie === "muscle") {
      plus.boite([0.52, 0.08, 0.92], [0, profil.capot + 0.02, -1.25], NOIR);
    }
    if (vis.carrosserie === "rallye") {
      // Prise d'air capot + rampe de 4 phares
      plus.boite([0.46, 0.07, 0.38], [0, profil.capot + 0.03, -1.15], vis.couleur);
      for (const x of [-0.46, -0.16, 0.16, 0.46]) plus.bille(0.08, [x, profil.bas + 0.44, -D + 0.02], PHARE);
    }
    if (vis.carrosserie === "supercar") {
      // Prises d'air latérales sombres + gros diffuseur
      for (const s of [-1, 1]) plus.boite([0.06, 0.28, 0.72], [s * (w - 0.02), 0.50, 0.45], NOIR);
      plus.boite([f.largeur * 0.75, 0.18, 0.12], [0, 0.22, D - 0.03], NOIR);
    }
    if (vis.carrosserie === "4x4") {
      // Pare-buffle avant, galerie de toit et roue de secours arrière
      plus.boite([1.28, 0.44, 0.08], [0, 0.72, -D - 0.02], NOIR);
      plus.boite([f.largeur * 0.74, 0.08, 1.8], [0, vis.hauteur + 0.08, 0.45], SOMBRE);
      plus.rouleau(f.rayonRoue * 0.85, 0.24, [0, 1.05, D + 0.12], GOMME, 18);
    }
    // Sorties d'échappement (sauf électrique)
    if (!f.electrique) {
      const xs = vis.carrosserie === "citadine" ? [0.42] : [-0.48, 0.48];
      for (const x of xs) plus.tube([x, profil.bas + 0.07, D - 0.02], [x, profil.bas + 0.07, D + 0.14], 0.045, ALU);
    }
    const ajouts = maille(plus.geometrie(), CORPS, c); this.dehors = this.aileronMesh ? [corps, ajouts, this.aileronMesh] : [corps, ajouts];

    for (const r of v.roues) {
      const a = new Atelier(), pivot = new THREE.Group(), cote = Math.sign(r.l);
      roue(a, f.rayonRoue, vis.carrosserie === "4x4" ? 0.28 : 0.22, 0, cote, vis.jantes);
      pivot.position.set(r.l, f.rayonRoue, -r.a); pivot.rotation.order = "YXZ"; c.add(pivot);
      this.roues.push({ pivot, roue: maille(a.geometrie(), CORPS, pivot) });
    }

    const h = new Atelier()
      .boite([1.44, 0.2, 0.5], [0, 0.78, -0.52], SOMBRE)
      .boite([0.44, 0.09, 0.2], [-0.36, 0.9, -0.42], NOIR)
      .boite([0.3, 0.16, 0.03], [0.06, 0.8, -0.26], 0x3f5b78)
      .boite([0.05, 0.6, 1.7], [-0.77, 0.6, 0.2], SOMBRE)
      .boite([0.05, 0.6, 1.7], [0.77, 0.6, 0.2], SOMBRE)
      .boite([0.24, 0.07, 0.02], [0.02, vis.hauteur - 0.13, -0.2], 0x8fa9bb)
      .boite([0.26, 0.09, 0.02], [0.02, vis.hauteur - 0.13, -0.215], NOIR);
    const GARNITURE = 0x4a4f5e;
    coque(h, [[-D + 0.05, 0.6], [-D + 0.2, 0.7], [-0.77, profil.capot], [-0.72, profil.capot - 0.06], [-D + 0.2, 0.55]], (z) => (w - 0.04) * (1 - 0.13 * Math.max(0, (-z - 1.5) / 0.6) ** 2), vis.couleur);
    if (vis.bandes !== undefined) {
      for (const x of [-0.2, 0.2]) h.boite([0.16, 0.012, 0.95], [x, profil.capot - 0.04, -1.27], vis.bandes, [0.115, 0, 0]);
    }
    for (const x of [-1, 1]) {
      h.tube([x * 0.78, 0.84, -0.74], [x * 0.62, vis.hauteur - 0.01, -0.05], 0.03, GARNITURE);
      h.boite([0.16, 0.12, 0.08], [x * 0.95, 1.0, -0.42], vis.couleur);
      h.boite([0.13, 0.09, 0.01], [x * 0.95, 1.0, -0.375], 0x8fa9bb);
    }
    h.boite([1.28, 0.04, 0.9], [0, vis.hauteur, 0.36], GARNITURE);
    this.habitacle.add(new THREE.Mesh(h.geometrie(), CORPS));
    const vol = new Atelier().ajouter(new THREE.TorusGeometry(0.175, 0.016, 8, 28), NOIR).boite([0.33, 0.03, 0.02], [0, 0, 0], SOMBRE).boite([0.03, 0.17, 0.02], [0, -0.085, 0], SOMBRE).bille(0.045, [0, 0, 0], 0xd8372f, [1, 1, 0.4]);
    this.volant.add(new THREE.Mesh(vol.geometrie(), CORPS)); this.volant.position.set(-0.36, 0.86, -0.17); this.volant.rotation.set(-0.35, 0, 0);
    this.habitacle.add(this.volant); c.add(this.habitacle); this.racine.add(c); c.rotation.order = "YXZ";
  }

  /** Enfonce les sommets de carrosserie autour du point d'impact local. */
  deformer(xLocal: number, zLocal: number, nxLocal: number, nzLocal: number, force: number) {
    const rayon = Math.min(1.85, 0.95 + force * 0.40);
    deformerMaillage(this.corpsMesh, this.corpsOrigine, xLocal, zLocal, nxLocal, nzLocal, force, rayon, 0.65);
  }

  detacherRoue(idx: number) {
    if (this.roues[idx]) this.roues[idx].pivot.visible = false;
  }

  pulveriser(xLocal: number, zLocal: number, nxLocal: number, nzLocal: number, intensite: number) {
    ecraserTotal(this.corpsMesh, this.corpsOrigine, xLocal, zLocal, nxLocal, nzLocal, intensite);
    this.casserAileron();
  }

  casserAileron() {
    if (this.aileronMesh) {
      this.aileronMesh.userData.casse = true;
      this.aileronMesh.visible = false;
    }
  }

  reparer() {
    const pos = this.corpsMesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    (pos.array as Float32Array).set(this.corpsOrigine);
    pos.needsUpdate = true;
    this.corpsMesh.geometry.computeVertexNormals();
    for (const r of this.roues) r.pivot.visible = true;
    if (this.aileronMesh) {
      this.aileronMesh.userData.casse = false;
      this.aileronMesh.visible = true;
    }
  }

  suivre(v: Voiture, freine: boolean, interieur: boolean) {
    const c = this.repereCaisse, h = v.fiche.cgHauteur;
    this.racine.position.set(v.x, v.y, v.z); c.rotation.set(v.tangage, -v.cap, -v.roulis); c.position.set(0, -h, 0).applyEuler(c.rotation);
    v.roues.forEach((r, i) => {
      const m = this.roues[i];
      const deg = v.degats ? v.degats.roues[i] : 0;
      const cote = i % 2 === 0 ? -1 : 1;
      const voile = deg > 0.12 ? Math.sin(r.tour) * deg * 0.18 : 0;
      const carrossageDeg = deg > 0.12 ? cote * deg * 0.32 : 0;
      m.pivot.position.y = v.fiche.rayonRoue + Math.max(-0.09, Math.min(0.1, r.comp));
      m.pivot.rotation.y = (r.avant ? -v.braquage : 0) + voile;
      m.pivot.rotation.z = carrossageDeg;
      m.roue.rotation.x = -r.tour;
    });
    this.feux.material = freine ? STOP : FEU;
    this.habitacle.visible = interieur;
    for (const o of this.dehors) {
      if (o === this.aileronMesh && this.aileronMesh && !this.aileronMesh.userData.casse) o.visible = !interieur;
      else if (o !== this.aileronMesh) o.visible = !interieur;
    }
    this.volant.children[0].rotation.z = -v.braquage * 6;
  }
}
export type { P3 };
