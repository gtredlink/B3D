// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Gare de péage : auvent, îlots au nez protégé, cabines, bornes, feux de couloir et bras qui se lèvent à l'approche. Tout vient de `GarePosee` (`peages.ts`),
 * qui dit où sont les couloirs. Une gare tient en quatre maillages : le fixe, les panneaux lumineux, les bras (instanciés) et la lumière au sol la nuit.
 */
import * as THREE from "three";
import { Atelier } from "../../formes.ts";
import { type BarrierePosee, DEMI_ILOT, type GarePosee, longIlot, PAS_COULOIR } from "./peages.ts";

const BETON = 0xbdb9ae, CLAIR = 0xe9eae6, GRIS = 0x9aa1a8, SOMBRE = 0x3b434c, VITRE = 0x29404f, BANDE = 0x2f6f8f, JAUNE = 0xf0b71c, NOIR = 0x1d1f22, ROUGE = 0xc8352c, BLANC = 0xf4f3ee;
/** Dessous de l'auvent, épaisseur, profondeur, longueur d'un bras, distance à laquelle un bras s'ouvre, portée d'affichage, m. */
const BAS = 5.3, EPAIS = 0.95, LARGE_BRAS = PAS_COULOIR - 2 * DEMI_ILOT - 0.15, OUVRE = 32, PORTEE = 1100;
type Motif = "fleche" | "croix" | "peage" | "tube" | "annonce";
/** Atlas 512 × 256 : [x, y, l, h]. */
const CASES: Record<Motif, [number, number, number, number]> = { fleche: [0, 0, 128, 128], croix: [128, 0, 128, 128], tube: [256, 0, 128, 128], annonce: [384, 0, 128, 128], peage: [0, 128, 512, 96] };
let commun: { fixe: THREE.MeshStandardMaterial; lumineux: THREE.MeshBasicMaterial; halo: THREE.MeshBasicMaterial; bras: THREE.BufferGeometry } | null = null;
function communs() {
  if (commun) return commun;
  const t = document.createElement("canvas"); t.width = 512; t.height = 256; const c = t.getContext("2d")!; c.textAlign = "center"; c.textBaseline = "middle";
  c.fillStyle = "#14171a"; c.fillRect(0, 0, 256, 128); c.lineCap = "round"; c.lineWidth = 17;
  c.strokeStyle = "#37e06a"; c.beginPath(); c.moveTo(64, 22); c.lineTo(64, 100); c.moveTo(32, 70); c.lineTo(64, 102); c.lineTo(96, 70); c.stroke();
  c.strokeStyle = "#ff3b30"; c.beginPath(); c.moveTo(158, 30); c.lineTo(226, 98); c.moveTo(226, 30); c.lineTo(158, 98); c.stroke();
  c.fillStyle = "#fff4d6"; c.fillRect(256, 0, 128, 128);
  c.fillStyle = "#1f4f9c"; c.fillRect(384, 0, 128, 128); c.strokeStyle = "#f4f3ee"; c.lineWidth = 5; c.strokeRect(390, 6, 116, 116); c.fillStyle = "#f4f3ee"; c.font = '800 31px "Segoe UI", Arial, sans-serif'; c.fillText("PÉAGE", 448, 38); c.fillRect(410, 84, 76, 7); for (const x of [410, 444, 479]) c.fillRect(x, 64, 7, 42);
  c.fillStyle = "#2f6f8f"; c.fillRect(0, 128, 512, 96); c.fillStyle = "#ffffff"; c.font = '800 66px "Segoe UI", Arial, sans-serif'; c.fillText("PÉAGE", 256, 179);
  const map = new THREE.CanvasTexture(t); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const h = document.createElement("canvas"); h.width = h.height = 64; const k = h.getContext("2d")!, g = k.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, "#fff0c8"); g.addColorStop(1, "#fff0c800"); k.fillStyle = g; k.fillRect(0, 0, 64, 64); const halo = new THREE.CanvasTexture(h); halo.colorSpace = THREE.SRGBColorSpace;
  const b = new Atelier(), n = 6; for (let i = 0; i < n; i++) b.boite([LARGE_BRAS / n, 0.12, 0.06], [-(LARGE_BRAS * (i + 0.5)) / n, 0, 0], i % 2 ? BLANC : ROUGE); b.boite([0.3, 0.2, 0.2], [0.1, 0, 0], SOMBRE);
  return (commun = {
    fixe: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.04, emissive: 0xfff0cc, emissiveIntensity: 0 }),
    lumineux: new THREE.MeshBasicMaterial({ map, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    halo: new THREE.MeshBasicMaterial({ map: halo, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), bras: b.geometrie(),
  });
}
/** Gares présentes dans la zone : leurs bras suivent la circulation. */
const vivantes = new Set<DecorPeage>();
/** Une fois par image : bras, portée d'affichage et éclairage. `passants` : usagers et joueurs. */
export function suivrePeages(passants: readonly { x: number; z: number }[], joueur: { x: number; z: number }, nuit: number, dt: number) { for (const g of vivantes) g.suivre(passants, joueur, nuit, dt); }

export class DecorPeage {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group(); private gare: GarePosee; private bras: THREE.InstancedMesh; private halo: THREE.Mesh; private ouvert: Float32Array; private pivots: THREE.Matrix4[] = []; private proches: { x: number; z: number }[] = [];
  constructor(gare: GarePosee, hauteurSol: (x: number, z: number, y?: number) => number) {
    this.gare = gare; const C = communs(), at = new Atelier(), L = longIlot(gare), prof = gare.grande ? 11 : 8, lum = { pos: [] as number[], uv: [] as number[] }, sol = { pos: [] as number[], uv: [] as number[] };
    // Repère d'un objet : x à droite, z vers l'arrière du sens de marche, couché sur la pente de la chaussée.
    const repere = (b: BarrierePosee) => { const s = Math.sin(b.cap), c = Math.cos(b.cap), av = hauteurSol(b.x + s * 6, b.z - c * 6, b.y + 1), ar = hauteurSol(b.x - s * 6, b.z + c * 6, b.y + 1), y = hauteurSol(b.x, b.z, b.y + 1); return new THREE.Matrix4().makeRotationY(-b.cap).multiply(new THREE.Matrix4().makeRotationX(Math.atan2(av - ar, 12))).setPosition(b.x, y, b.z); };
    const bloc = (m: THREE.Matrix4, t: [number, number, number], p: [number, number, number], k: number, rx = 0, ry = 0) => at.ajouter(new THREE.BoxGeometry(...t), k, m.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0)).setPosition(...p)));
    const face = (o: typeof lum, m: THREE.Matrix4, k: Motif | null, coins: [number, number, number][]) => { const [x, y, w, h] = k ? CASES[k] : [0, 0, 512, 256], u = [(x + 1) / 512, (x + w - 1) / 512], v = [1 - (y + h - 1) / 256, 1 - (y + 1) / 256], uv = [[u[0], v[0]], [u[1], v[0]], [u[1], v[1]], [u[0], v[1]]], P = coins.map((q) => new THREE.Vector3(...q).applyMatrix4(m)); for (const i of [0, 1, 2, 0, 2, 3]) { o.pos.push(P[i].x, P[i].y, P[i].z); o.uv.push(...uv[i]); } };
    /** Panneau debout, lu par qui arrive (`dos` : par qui vient d'en face). */
    const panneau = (m: THREE.Matrix4, k: Motif, x: number, y: number, z: number, l: number, h: number, dos = false) => { const s = dos ? -1 : 1; face(lum, m, k, [[x - (l / 2) * s, y, z], [x + (l / 2) * s, y, z], [x + (l / 2) * s, y + h, z], [x - (l / 2) * s, y + h, z]]); };

    gare.ilots.forEach((b, i) => {
      const m = repere(b), l = DEMI_ILOT * 2 - 0.2; bloc(m, [l, 0.72, L], [0, -0.14, 0], BETON);
      // Nez : musoir bas, atténuateur rayé jaune et noir, tourné vers qui arrive.
      const z = L / 2; bloc(m, [l * 0.8, 0.5, 1.4], [0, 0.2, z - 0.3], GRIS); for (let k = 0; k < 4; k++) bloc(m, [l * 0.82, 0.2, 0.9], [0, 0.34 + k * 0.2, z - 0.35], k % 2 ? NOIR : JAUNE); bloc(m, [0.12, 0.9, 0.12], [0, 1.45, z - 0.35], GRIS);
      if (gare.grande || gare.couloirs.length > 2) { bloc(m, [1.05, 1.1, 2.3], [0, 0.72, 0.6], CLAIR); bloc(m, [1, 1.05, 2.2], [0, 1.78, 0.6], VITRE); bloc(m, [1.25, 0.16, 2.6], [0, 2.38, 0.6], BANDE); for (const e of [-1, 1]) bloc(m, [0.06, 1.05, 0.08], [0.5 * e, 1.78, 0.6], CLAIR); }
      if ((gare.grande ? i % 2 === 0 : true)) bloc(m, [0.34, BAS + 0.3, 0.34], [0, BAS / 2 + 0.1, -1.6], GRIS);
      bloc(m, [0.4, 1.35, 0.5], [0.3, 0.85, 3], SOMBRE); bloc(m, [0.36, 0.34, 0.06], [0.3, 1.3, 3.27], BANDE); // borne
      bloc(m, [0.36, 1.05, 0.4], [-0.35, 0.72, -3.1], JAUNE); // tête de barrière
    });
    for (const b of gare.auvents) {
      const s = Math.sin(b.cap), c = Math.cos(b.cap), dl = b.large / 2 - 1, h0 = Math.max(...[-dl, 0, dl].map((d) => hauteurSol(b.x + c * d, b.z + s * d, b.y + 1))), m = new THREE.Matrix4().makeRotationY(-b.cap).setPosition(b.x, h0, b.z);
      bloc(m, [b.large, EPAIS * 0.55, prof], [0, BAS + EPAIS * 0.5, 0], CLAIR); bloc(m, [b.large + 0.3, EPAIS, 0.25], [0, BAS + EPAIS / 2, prof / 2], BANDE); bloc(m, [b.large + 0.3, EPAIS, 0.25], [0, BAS + EPAIS / 2, -prof / 2], BANDE); for (const e of [-1, 1]) bloc(m, [0.25, EPAIS, prof], [(b.large / 2 + 0.02) * e, BAS + EPAIS / 2, 0], BANDE); bloc(m, [b.large - 0.6, 0.1, prof - 0.6], [0, BAS + EPAIS + 0.02, 0], GRIS);
      if (b.large > 12) { const l = Math.min(7, b.large * 0.4); panneau(m, "peage", 0, BAS + EPAIS + 0.15, prof / 2 + 0.16, l, l * 0.19); bloc(m, [l + 0.2, l * 0.19 + 0.16, 0.12], [0, BAS + EPAIS + 0.15 + l * 0.095, prof / 2 + 0.06], BANDE); }
      // Dessous de l'auvent : deux rampes lumineuses.
      for (const z of [-prof / 4, prof / 4]) for (let x = -b.large / 2 + 2.5; x < b.large / 2 - 2; x += PAS_COULOIR) face(lum, m, "tube", [[x - 1.2, BAS + 0.21, z - 0.16], [x + 1.2, BAS + 0.21, z - 0.16], [x + 1.2, BAS + 0.21, z + 0.16], [x - 1.2, BAS + 0.21, z + 0.16]]);
    }
    const haut = Math.max(...gare.auvents.map((b) => b.y));
    for (const b of gare.couloirs) {
      const m = repere(b), plat = new THREE.Matrix4().makeRotationY(-b.cap).setPosition(b.x, Math.max(haut, hauteurSol(b.x, b.z, b.y + 1)), b.z);
      panneau(plat, "fleche", 0, BAS + 0.03, prof / 2 + 0.16, 0.88, 0.88); panneau(plat, "croix", 0, BAS + 0.03, -prof / 2 - 0.16, 0.88, 0.88, true);
      face(sol, m, null, [[-3.4, 0.06, 7], [3.4, 0.06, 7], [3.4, 0.06, -7], [-3.4, 0.06, -7]]);
      this.pivots.push(m.clone().multiply(new THREE.Matrix4().makeTranslation(PAS_COULOIR / 2 - DEMI_ILOT + 0.05, 1.05, -3.1))); this.proches.push({ x: b.x, z: b.z });
    }
    for (const b of gare.panneaux) { const m = repere(b); for (const x of [-0.55, 0.55]) bloc(m, [0.08, 3.6, 0.08], [x, 1.5, -0.08], GRIS); bloc(m, [1.7, 1.7, 0.05], [0, 2.45, -0.03], GRIS); panneau(m, "annonce", 0, 1.62, 0.01, 1.66, 1.66); }
    const maille = (o: typeof lum, mat: THREE.Material) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(o.uv, 2)); g.computeBoundingSphere(); return new THREE.Mesh(g, mat); };
    const fixe = new THREE.Mesh(at.geometrie(), C.fixe); fixe.castShadow = fixe.receiveShadow = true; this.halo = maille(sol, C.halo); this.halo.visible = false; this.halo.renderOrder = 2;
    this.bras = new THREE.InstancedMesh(C.bras, C.fixe, gare.couloirs.length); this.bras.frustumCulled = false; this.ouvert = new Float32Array(gare.couloirs.length).fill(-1); gare.couloirs.forEach((_, i) => this.lever(i, 0));
    this.groupe.add(fixe, maille(lum, C.lumineux), this.bras, this.halo); for (const m of this.groupe.children) m.name = "péage"; vivantes.add(this);
  }
  private static pli = new THREE.Matrix4();
  private lever(i: number, v: number) { if (v === this.ouvert[i]) return; this.ouvert[i] = v; const t = v * v * (3 - 2 * v); this.bras.setMatrixAt(i, DecorPeage.pli.makeRotationZ(-t * 1.5).premultiply(this.pivots[i])); this.bras.instanceMatrix.needsUpdate = true; }
  suivre(passants: readonly { x: number; z: number }[], j: { x: number; z: number }, nuit: number, dt: number) {
    const d = Math.hypot(j.x - this.gare.x, j.z - this.gare.z); this.groupe.visible = d < PORTEE; if (d >= PORTEE) return;
    const C = communs(); C.halo.opacity = nuit * 0.5; C.fixe.emissiveIntensity = nuit * 0.1; this.halo.visible = nuit > 0.05; if (d > 500) return;
    const la = passants.filter((q) => Math.abs(q.x - this.gare.x) < 260 && Math.abs(q.z - this.gare.z) < 260);
    for (let i = 0; i < this.proches.length; i++) {
      const b = this.gare.couloirs[i], s = Math.sin(b.cap), c = Math.cos(b.cap), vient = (q: { x: number; z: number }, loin: number) => { const x = q.x - b.x, z = q.z - b.z, a = x * s - z * c; return a > -loin && a < 9 && Math.abs(x * c + z * s) < PAS_COULOIR / 2; };
      const but = vient(j, OUVRE * 2) || la.some((q) => vient(q, OUVRE)) ? 1 : 0, v = this.ouvert[i]; this.lever(i, but > v ? Math.min(1, v + dt * 1.7) : Math.max(0, v - dt * 0.9));
    }
  }
  dispose() { vivantes.delete(this); this.bras.dispose(); this.groupe.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g && g !== communs().bras) g.dispose(); }); }
}
