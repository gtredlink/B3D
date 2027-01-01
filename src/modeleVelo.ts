// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Cycliste de la circulation : vélo de route et son cavalier, jambes qui pédalent. Même contrat que `ModeleMotoUsager`. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { creerOmbreUsager } from "./ombres.ts";

const R = 0.34, AV = -0.51, AR = 0.49, PEDALIER = new THREE.Vector3(0, 0.29, 0.07), SELLE = new THREE.Vector3(0, 0.98, 0.22), CINTRE = new THREE.Vector3(0, 0.99, -0.4), MANIVELLE = 0.17, CUISSE = 0.43, TIBIA = 0.45;
export const MAILLOTS = [0xd8433a, 0x2f6fb5, 0xf0c02e, 0xf2f3f0, 0x3c9a64, 0xe67d2e], CADRES = [0x22262d, 0xc9302c, 0xe9ebe8, 0x2a63a8];
const PEAU = 0xd9a57e, NOIR = 0x1b1d21, mats = new Map<string, THREE.MeshStandardMaterial>();
const mat = (c: number, rugueux = 0.65, metal = 0) => { const k = `${c}/${rugueux}/${metal}`; let m = mats.get(k); if (!m) mats.set(k, (m = new THREE.MeshStandardMaterial({ color: c, roughness: rugueux, metalness: metal }))); return m; };
const AXE = new THREE.Vector3(0, 1, 0), v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Barre de `a` à `b`, éventuellement conique. */
function barre(a: THREE.Vector3, b: THREE.Vector3, r: number, r2 = r, n = 7) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r2, r, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(AXE, d.clone().normalize())); const m = a.clone().add(b).multiplyScalar(0.5); return g.translate(m.x, m.y, m.z);
}
const boule = (p: THREE.Vector3, r: number, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 10, 8).scale(sx, sy, sz).translate(p.x, p.y, p.z);
let formes: ReturnType<typeof batir> | null = null;
function batir() {
  const f = (...g: THREE.BufferGeometry[]) => { const r = mergeGeometries(g.map((q) => q.index ? q.toNonIndexed() : q))!; r.userData.partage = true; return r; }, dir = v3(0, 0.83, -0.34), ax = v3(0, R, AV), arr = v3(0, R, AR), tube = v3(0, 0.84, 0.19);
  const rayons = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI; return new THREE.BoxGeometry(0.006, 2 * (R - 0.02), 0.006).rotateX(a); });
  const roue = f(new THREE.TorusGeometry(R - 0.014, 0.014, 6, 26).rotateY(Math.PI / 2), new THREE.CylinderGeometry(0.022, 0.022, 0.08, 8).rotateZ(Math.PI / 2), ...rayons);
  const cadre = f(barre(tube, dir, 0.016), barre(PEDALIER, v3(0, 0.72, -0.37), 0.021), barre(PEDALIER, tube, 0.017), ...[-1, 1].flatMap((s) => [barre(v3(s * 0.03, PEDALIER.y, PEDALIER.z), v3(s * 0.06, arr.y, arr.z), 0.01), barre(v3(s * 0.02, 0.82, 0.19), v3(s * 0.06, arr.y, arr.z), 0.009), barre(v3(s * 0.045, 0.7, -0.375), v3(s * 0.055, ax.y, ax.z), 0.013, 0.009)]), barre(v3(0, 0.68, -0.365), dir, 0.022));
  const noir = f(barre(tube, v3(0, 0.95, 0.225), 0.014), new THREE.BoxGeometry(0.13, 0.035, 0.25).translate(0, 0.965, 0.23), barre(dir, v3(0, 0.95, -0.36), 0.015), barre(v3(0, 0.95, -0.36), v3(0, 0.96, -0.42), 0.015), barre(v3(-0.21, 0.96, -0.42), v3(0.21, 0.96, -0.42), 0.014), ...[-1, 1].flatMap((s) => [barre(v3(s * 0.2, 0.96, -0.42), v3(s * 0.2, 0.93, -0.5), 0.014), barre(v3(s * 0.2, 0.93, -0.5), v3(s * 0.2, 0.83, -0.46), 0.013)]), new THREE.CylinderGeometry(0.09, 0.09, 0.008, 16).rotateZ(Math.PI / 2).translate(0.045, PEDALIER.y, PEDALIER.z));
  const epaule = v3(0, 1.4, -0.17), tete = v3(0, 1.6, -0.32), bras = (s: number) => [v3(s * 0.17, 1.38, -0.17), v3(s * 0.22, 1.17, -0.27), v3(s * 0.2, 1.0, -0.47)];
  const maillot = f(barre(v3(0, 1.0, 0.2), epaule, 0.135, 0.165, 10).scale(1.12, 1, 1), boule(epaule, 0.165, 1.12, 0.62, 0.9), ...[-1, 1].map((s) => barre(bras(s)[0], bras(s)[0].clone().lerp(bras(s)[1], 0.6), 0.06, 0.05)));
  const cuissard = f(boule(v3(0, 1.02, 0.21), 0.155, 1.05, 0.8, 1)), peau = f(boule(tete, 0.098, 0.9, 1.12, 1), barre(epaule, tete, 0.055), ...[-1, 1].flatMap((s) => [barre(bras(s)[0].clone().lerp(bras(s)[1], 0.55), bras(s)[1], 0.043), barre(bras(s)[1], bras(s)[2], 0.04, 0.03), boule(bras(s)[2], 0.042)]));
  const casque = f(new THREE.SphereGeometry(0.128, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(0.92, 0.95, 1.25).translate(0, 1.625, -0.31));
  const membre = (l: number, a: number, b: number) => { const g = barre(v3(0, 0, 0), v3(0, -l, 0), a, b, 8); g.userData.partage = true; return g; };
  return { roue, cadre, noir, maillot, cuissard, peau, casque, cuisse: membre(CUISSE, 0.085, 0.06), tibia: membre(TIBIA, 0.056, 0.036), pied: f(new THREE.BoxGeometry(0.085, 0.07, 0.25).translate(0, -0.01, -0.05)), manivelle: f(new THREE.BoxGeometry(0.02, MANIVELLE, 0.028).translate(0, -MANIVELLE / 2, 0)), feu: f(new THREE.BoxGeometry(0.045, 0.045, 0.03).translate(0, 0.86, 0.24)) };
}
/** Tête nue et casque de vélo, centrés sur la tête : le cycliste tombé (`modelePantin.ts`) garde son allure. */
export const teteCycliste = () => ({ peau: mergeGeometries([boule(v3(0, 0, 0), 0.098, 0.9, 1.12, 1), barre(v3(0, 0, 0), v3(0, -0.2, 0.03), 0.05)])!, casque: new THREE.SphereGeometry(0.128, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(0.92, 0.95, 1.25).translate(0, 0.025, 0.01) });
export const TENUE_VELO = { peau: PEAU, cuissard: NOIR, chaussures: 0xe8e9ea, casque: (teinte: number) => (teinte % 3 ? 0xf0f1ee : NOIR) };
interface Jambe { cuisse: THREE.Mesh; tibia: THREE.Mesh; pied: THREE.Mesh; manivelle: THREE.Mesh; s: number }

export class ModeleVelo {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  racine = new THREE.Group();
  readonly av = AV; readonly ar = AR; readonly couleur: number; readonly veste: number; readonly casque: number; readonly moto = true;
  endommage = false; fume = false;
  private penche = new THREE.Group(); private cavalier = new THREE.Group(); private roues: THREE.Mesh[]; private jambes: Jambe[];
  private angle = 0; private capAvant = NaN; private cote = 1; private lampes = 15; private tourAvant = NaN; private pedale = 0; private vit = 0; private feu: THREE.Mesh;
  constructor(teinte: number) {
    const F = (formes ??= batir()), maille = (g: THREE.BufferGeometry, m: THREE.Material, dans: THREE.Object3D = this.penche) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; dans.add(o); return o; };
    this.veste = MAILLOTS[teinte % MAILLOTS.length]; this.casque = TENUE_VELO.casque(teinte); this.couleur = CADRES[(teinte >> 1) % CADRES.length];
    maille(F.cadre, mat(this.couleur, 0.3, 0.3)); maille(F.noir, mat(NOIR)); this.feu = maille(F.feu, new THREE.MeshStandardMaterial({ color: 0x5a0c0c, emissive: 0xff2a1a, emissiveIntensity: 0.8 }));
    this.roues = [AV, AR].map((z) => { const o = maille(F.roue, mat(0x24272c, 0.5, 0.2)); o.position.set(0, R, z); return o; });
    this.penche.add(this.cavalier); const c = this.cavalier; maille(F.maillot, mat(this.veste, 0.8), c); maille(F.cuissard, mat(NOIR, 0.8), c); maille(F.peau, mat(PEAU, 0.75), c); maille(F.casque, mat(this.casque, 0.4), c);
    this.jambes = [-1, 1].map((s) => ({ s, cuisse: maille(F.cuisse, mat(NOIR, 0.8), c), tibia: maille(F.tibia, mat(PEAU, 0.75), c), pied: maille(F.pied, mat(0xe8e9ea, 0.5), c), manivelle: maille(F.manivelle, mat(0x8d939b, 0.35, 0.7)) }));
    this.racine.add(this.penche); this.racine.rotation.order = "YXZ"; if (typeof document !== "undefined") this.racine.add(creerOmbreUsager(0.55, 1.75, true)); this.poserJambes();
  }
  /** Hanche, genou et cheville : deux segments de longueur fixe entre la selle et la pédale. */
  private poserJambes() {
    for (const { s, cuisse, tibia, pied, manivelle } of this.jambes) {
      const a = this.pedale + (s > 0 ? Math.PI : 0), hx = s * 0.085, hy = SELLE.y + 0.02, hz = SELLE.z - 0.02, py = PEDALIER.y - Math.cos(a) * MANIVELLE + 0.07, pz = PEDALIER.z + Math.sin(a) * MANIVELLE + 0.05;
      const dy = py - hy, dz = pz - hz, D = Math.min(CUISSE + TIBIA - 0.002, Math.hypot(dy, dz)), base = Math.atan2(-dz, -dy), plie = Math.acos((CUISSE ** 2 + D * D - TIBIA ** 2) / (2 * CUISSE * D)), q = base + plie, ky = hy - Math.cos(q) * CUISSE, kz = hz - Math.sin(q) * CUISSE;
      cuisse.position.set(hx, hy, hz); cuisse.rotation.x = q; tibia.position.set(hx, ky, kz); tibia.rotation.x = Math.atan2(kz - pz, ky - py); pied.position.set(hx, py - 0.03, pz); pied.rotation.x = -0.12; manivelle.position.set(s * 0.055, PEDALIER.y, PEDALIER.z); manivelle.rotation.x = -a;
    }
  }
  pencher(cap: number, v: number, accidentee: boolean, dt: number, ecart = 0) {
    if (dt <= 0) return; this.vit = v; let vise = 0;
    if (accidentee) vise = this.cote * 1.42;
    else { const d = Number.isNaN(this.capAvant) ? 0 : Math.atan2(Math.sin(cap - this.capAvant), Math.cos(cap - this.capAvant)); vise = Math.max(-0.45, Math.min(0.45, Math.atan((v * d) / dt / 9.81))) + Math.sin(this.pedale) * 0.025; if (Math.abs(this.angle) > 0.05) this.cote = Math.sign(this.angle); }
    this.capAvant = cap; this.angle += (vise - this.angle) * (1 - Math.exp(-(accidentee ? 7 : 5) * dt)); const r = this.angle + ecart; this.penche.rotation.z = -r; const s = Math.sin(r); this.penche.position.set(-s * Math.abs(s) * 0.4, Math.abs(s) * 0.06, 0);
  }
  get roulis() { return this.angle; }
  ejecter() { if (!this.cavalier.visible) return false; this.cavalier.visible = false; this.endommage = true; return true; }
  deformer(_x: number, z: number, nx: number, _nz: number, force: number) { if (Math.abs(nx) > 0.5) this.cote = nx > 0 ? 1 : -1; this.endommage = true; const r = this.roues[z < 0 ? 0 : 1]; r.rotation.z = Math.min(0.35, force * 0.05); r.scale.set(1, 1 - Math.min(0.2, force * 0.02), 1); }
  pulveriser(x: number, z: number, nx: number, nz: number) { this.deformer(x, z, nx, nz, 6); }
  poserSurLaTole() { /* couché par `pencher` */ }
  arracher(): { objet: THREE.Object3D; nom: string }[] { return []; }
  get feuxVivants() { return this.lampes; }
  casserFeux(zones: number) { this.lampes &= ~zones; this.feu.visible = (this.lampes & 12) !== 0; }
  reparer() { this.lampes = 15; this.feu.visible = this.cavalier.visible = true; for (const r of this.roues) { r.rotation.z = 0; r.scale.set(1, 1, 1); } this.angle = 0; this.capAvant = NaN; this.endommage = this.fume = false; }
  clignoter(_v: number) { /* tend le bras : trop discret pour être montré */ }
  freiner(_v: boolean) { /* pas de feu stop */ }
  tourner(t: number, _braq = 0) {
    const d = Number.isNaN(this.tourAvant) ? 0 : t - this.tourAvant; this.tourAvant = t; for (const r of this.roues) r.rotation.x = (-t * 0.32) / R;
    // Développement moyen : un tour de pédalier pour 5,2 m. En roue libre à l'arrêt, les pieds restent où ils sont.
    if (d > 0 && d < 3 && this.vit > 0.3 && this.cavalier.visible) { this.pedale = (this.pedale + ((d * 0.32) / 5.2) * Math.PI * 2) % (Math.PI * 2); this.poserJambes(); }
  }
}
