// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Décor 3D des champs (`champs.ts`) : une nappe rayée par parcelle, lisible de loin, et des plants instanciés autour du joueur seulement. */
import * as THREE from "three";
import type { Etapes } from "./cadence.ts";
import type { Niveau } from "./animaux.ts";
import type { Carte } from "./carte/types.ts";
import { type Champs, type Culture, CULTURES, type Engin, type Parcelle, plants } from "./champs.ts";
import { mondeDe } from "./fondLieux.ts";
import { Atelier, toon } from "./formes.ts";

/** Teintes d'une nappe : entre les rangs, sur le rang, et semis de points clairs (fleurs). */
const NAPPES: Record<Culture, readonly [number, number, number?]> = {
  ble: [0xb79a55, 0xd6b65f], colza: [0x93a436, 0xe2cc33, 0xf2df4a], tournesol: [0x66803a, 0x57793a, 0xe9b32c], mais: [0x6d6a3c, 0x55803a], lavande: [0xb09a74, 0x8c74bb], vigne: [0xa8926a, 0x668f42],
  olivier: [0x9fa765, 0xa8ad70], verger: [0x7ea653, 0x89b05c], labour: [0x6d5138, 0x856548], chaume: [0xc9b276, 0xb89d60],
};
/** Quatre rangs par image : les mipmaps fondent les rayures en une teinte moyenne au loin. */
function rayer(c: Culture): THREE.DataTexture {
  const N = 64, d = new Uint8Array(N * N * 4), [a, b, f] = NAPPES[c], A = new THREE.Color(a), B = new THREE.Color(b), F = new THREE.Color(f ?? b), t = new THREE.Color(); let g = 77; const h = () => (g = (g * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = 0.5 + 0.5 * Math.cos((y / 16) * 2 * Math.PI), arbre = CULTURES[c].arbre; t.copy(A).lerp(B, arbre ? h() : Math.min(1, Math.max(0, k * 1.5 - 0.25))); if (f && k > 0.35 && h() < 0.3) t.copy(F); t.multiplyScalar(0.9 + 0.18 * h());
    const [r, v, u] = [t.r, t.g, t.b].map((q) => Math.round(255 * Math.min(1, q <= 0.0031308 ? q * 12.92 : 1.055 * q ** (1 / 2.4) - 0.055))); d.set([r, v, u, 255], (y * N + x) * 4);
  }
  const x = new THREE.DataTexture(d, N, N); x.colorSpace = THREE.SRGBColorSpace; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 4; x.needsUpdate = true; return x;
}
const MATIERES = new Map<Culture, THREE.Material>();
const matiere = (c: Culture) => { let m = MATIERES.get(c); if (!m) MATIERES.set(c, (m = toon({ map: rayer(c), roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }))); return m; };

/** Nappe drapée sur le terrain affiché. */
export function* etapesParcelle(p: Parcelle, carte: Carte, facette: (x: number, z: number) => number): Etapes<THREE.Mesh> {
  const n = Math.ceil((p.x1 - p.x0) / 5), m = Math.ceil((p.z1 - p.z0) / 5), pos: number[] = [], uv: number[] = [], idx: number[] = [], y0 = facette(p.x, p.z), periode = CULTURES[p.culture].rang * 4, [A, B, C, D] = p.coins;
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= m; j++) {
      const s = i / n, t = j / m, u = (A[0] + (B[0] - A[0]) * s) * (1 - t) + (D[0] + (C[0] - D[0]) * s) * t, w = (A[1] + (B[1] - A[1]) * s) * (1 - t) + (D[1] + (C[1] - D[1]) * s) * t, q = mondeDe(p.l, u, w);
      pos.push(q.x - p.x, Math.max(facette(q.x, q.z), carte.bordRoute!(q.x, q.z) < 14 ? carte.hauteurSol(q.x, q.z) : -1e9) - y0 + 0.07, q.z - p.z); uv.push(u / periode, w / periode);
      if (i && j) { const k = i * (m + 1) + j; idx.push(k - m - 2, k - m - 1, k, k - m - 2, k, k - 1); }
    }
    if (i % 2) yield;
  }
  yield; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); yield; g.computeVertexNormals(); yield; g.computeBoundingSphere();
  const M = new THREE.Mesh(g, matiere(p.culture)); M.position.set(p.x, y0, p.z); M.receiveShadow = true; return M;
}

// ===== Plants =====
const MAT_PLANT = toon({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
// Une feuille est aussi claire vue de dos : la normale n'est pas retournée
MAT_PLANT.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0")); };
/** Brins : quadrilatères effilés penchés au hasard, sombres au pied et clairs en tête. */
function brins(a: Atelier, n: number, h: number, u: number, w: number, bas: number, haut: number, l = 0.12, penche = 0.3) {
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * u, z = (((i * 7) % n) / n - 0.5) * w, t = i * 2.4, dx = Math.cos(t) * l, dz = Math.sin(t) * l, px = Math.sin(i * 5.1) * penche * h, pz = Math.cos(i * 3.7) * penche * h, H = h * (0.82 + 0.3 * ((i * 0.618) % 1));
    const P = [[x - dx, 0, z - dz], [x + dx, 0, z + dz], [x + px * 0.45 + dx * 0.8, H * 0.6, z + pz * 0.45 + dz * 0.8], [x + px * 0.45 - dx * 0.8, H * 0.6, z + pz * 0.45 - dz * 0.8], [x + px, H, z + pz]];
    const pan = (l: readonly number[], c: number) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(l.flatMap((q) => P[q]), 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(l.flatMap(() => [0, 0.95, 0.3]), 3)); a.ajouter(g, c); };
    pan([0, 1, 2, 0, 2, 3], bas); pan([3, 2, 4], haut);
  }
}
const octa = (a: Atelier, r: number, p: readonly [number, number, number], e: readonly [number, number, number], c: number) => a.ajouter(new THREE.OctahedronGeometry(r), c, new THREE.Matrix4().makeTranslation(...p).scale(new THREE.Vector3(...e)));
const boule = (a: Atelier, r: number, p: readonly [number, number, number], e: readonly [number, number, number], c: number) => a.ajouter(new THREE.IcosahedronGeometry(r), c, new THREE.Matrix4().makeTranslation(...p).scale(new THREE.Vector3(...e)));
/** Fruits posés sur le feuillage : milieux de faces de la boule, à moitié enfoncés, sous l'équateur ou juste au-dessus. */
const FRUITS = (() => { const p = new THREE.IcosahedronGeometry(1).getAttribute("position"), l: [number, number, number][] = []; for (let i = 0; i < p.count; i += 3) { const m = [0, 1, 2].map((k) => (p.getComponent(i, k) + p.getComponent(i + 1, k) + p.getComponent(i + 2, k)) / 3) as [number, number, number]; if (m[1] < 0.45 && m[1] > -0.7) l.push(m); } return l.filter((_, i) => i % 2 === 0); })();
function plant(c: Culture): THREE.BufferGeometry | null {
  const a = new Atelier();
  switch (c) {
    case "ble": brins(a, 13, 0.85, 1.6, 1.15, 0xbfa458, 0xe6cb76, 0.075); break;
    case "colza": brins(a, 4, 0.9, 1.3, 0.6, 0x6e8f3a, 0x8aa63c); octa(a, 0.42, [-0.35, 1, 0.1], [1.2, 0.55, 0.9], 0xecd53a); octa(a, 0.4, [0.4, 1.08, -0.1], [1.1, 0.5, 0.9], 0xf3e04c); break;
    case "tournesol": { brins(a, 3, 1.35, 0.5, 0.4, 0x55793a, 0x6b9145, 0.16, 0.25); const f = (r: number, x: number, k: number, y = 0) => a.ajouter(new THREE.CircleGeometry(r, 7), k, new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x, 1.5 + y, 0)); f(0.27, 0.08, 0xf0b92e); f(0.13, 0.1, 0x5a3b1e); a.ajouter(new THREE.CircleGeometry(0.25, 7), 0x7d9a45, new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(0.05, 1.5, 0)); a.tube([0, 0, 0], [0.05, 1.5, 0], 0.025, 0x67863c, 0.02, 3); break; }
    case "mais": brins(a, 8, 2.05, 0.9, 0.4, 0x4c7a34, 0x74a347, 0.13, 0.22); break;
    case "lavande": octa(a, 0.42, [0, 0.24, 0], [1.15, 0.6, 1.05], 0x7f8f6a); octa(a, 0.46, [0.03, 0.46, 0], [1.1, 0.72, 1], 0x8f73c4); octa(a, 0.3, [-0.2, 0.6, 0.12], [1, 0.8, 1], 0xa58ad6); break;
    case "vigne": a.tube([0, 0, 0], [0.04, 0.7, 0], 0.05, 0x5d4632, 0.04, 4); octa(a, 0.62, [-0.35, 1, 0], [1.15, 0.72, 0.52], 0x5f8f3e); octa(a, 0.6, [0.42, 1.12, 0.03], [1.15, 0.7, 0.5], 0x76a44b); a.boite([0.06, 1.5, 0.06], [0.85, 0.7, 0], 0x8a7355); break;
    case "olivier": a.tube([0, -0.2, 0], [0.18, 1.3, 0.05], 0.2, 0x7a6a55, 0.13, 6); boule(a, 1.35, [0, 2.25, 0], [1.15, 0.82, 1.05], 0x8c9f74); boule(a, 0.95, [0.95, 2.55, 0.3], [1, 0.8, 1], 0x9db087); boule(a, 0.9, [-0.7, 2.75, -0.4], [1, 0.8, 1], 0xa5b68e); break;
    case "verger": a.tube([0, -0.2, 0], [0, 1.3, 0], 0.13, 0x6b4a2e, 0.1, 6); boule(a, 1.3, [0, 2.2, 0], [1, 0.95, 1], 0x5f9440); boule(a, 0.85, [0.6, 2.85, 0.2], [1, 0.9, 1], 0x74a850); for (const [i, [x, y, z]] of FRUITS.entries()) octa(a, 0.11, [x * 1.3, 2.2 + y * 1.3 * 0.95, z * 1.3], [1, 1, 1], i % 2 ? 0xd8492f : 0xe88a35); break;
    default: return null;
  }
  return a.geometrie();
}
/** Rayon où les plants sont dessinés (m) par qualité : en ultra, une parcelle entière est plantée avant qu'on y arrive. Les arbres se voient de plus loin ; passé `plein`, un plant sur deux. */
const RAYON: Record<Niveau, { bas: number; haut: number; arbre: number; plein: number }> = { fluide: { bas: 20, haut: 34, arbre: 120, plein: 60 }, moyen: { bas: 32, haut: 50, arbre: 170, plein: 99 }, hd: { bas: 85, haut: 130, arbre: 360, plein: 48 }, ultra: { bas: 190, haut: 260, arbre: 560, plein: 80 } };
const PLACES = 9000;
/** Triangles des plants affichés à la fois, toutes cultures réunies. */
const BUDGET_PLANTS = 125000;
const pasDe = (R: number) => Math.max(5, R * 0.055);
const rayonDe = (c: Culture, n: Niveau) => { const R = RAYON[n]; return CULTURES[c].arbre ? R.arbre : c === "vigne" ? R.haut : R.bas; };

// ===== Tracteurs =====
const TEINTES_ENGIN = [0x2f6f9c, 0x3f7f45, 0xb5432f, 0xd08a2c], NOIR = 0x17181b, FER = 0x5b636a, SOMBRE = 0x23272f;
/** Trois tracteurs aux marques inventées : grand à cabine, ancien à arceau, étroit de vigneron. Avant vers −z. */
const GABARITS = [{ L: 2.2, l: 1, roue: 0.95, avant: 0.62, cabine: true }, { L: 1.8, l: 0.82, roue: 0.78, avant: 0.42, cabine: false }, { L: 1.65, l: 0.64, roue: 0.68, avant: 0.42, cabine: true }] as const;
function roue(r: number, l: number) { const a = new Atelier(); a.tube([-l / 2, 0, 0], [l / 2, 0, 0], r, NOIR, r, 14); a.tube([-l / 2 - 0.02, 0, 0], [l / 2 + 0.02, 0, 0], r * 0.52, 0xe3c23c, r * 0.52, 10); for (let i = 0; i < 12; i++) { const t = (i * Math.PI) / 6; a.boite([l, 0.07, 0.09], [0, Math.sin(t) * r, Math.cos(t) * r], 0x232427, [-t, 0, 0]); } return a.geometrie(); }
export function construireEngin(e: Engin): THREE.Group {
  const G = GABARITS[e.modele], c = TEINTES_ENGIN[e.teinte], a = new Atelier(), g = new THREE.Group(), y = G.roue;
  a.boite([G.l * 0.72, 0.6, G.L], [0, y + 0.35, -G.L * 0.62], c).boite([G.l * 0.6, 0.42, 0.06], [0, y + 0.33, -G.L * 1.13], SOMBRE).boite([G.l * 0.5, 0.35, G.L * 1.5], [0, y - 0.1, -G.L * 0.4], FER).tube([0.22, y + 0.6, -G.L * 0.8], [0.22, y + 1.35, -G.L * 0.8], 0.045, SOMBRE, 0.045, 6);
  for (const s of [-1, 1]) a.boite([0.36, 0.08, G.roue * 1.7], [s * (G.l * 0.62), y * 2 + 0.06, 0.35], c).boite([0.12, 0.1, 0.05], [s * G.l * 0.25, y + 0.42, -G.L * 1.14], 0xfff1c4);
  if (G.cabine) { const h = 1.35; for (const x of [-1, 1]) for (const z of [-0.5, 0.85]) a.boite([0.07, h, 0.07], [x * G.l * 0.52, y + 0.6 + h / 2, z], SOMBRE); a.boite([G.l * 1.04, 0.9, 1.28], [0, y + 1.35, 0.18], 0x7fa3b4).boite([G.l * 1.2, 0.12, 1.6], [0, y + 0.66 + h, 0.18], c); }
  else a.boite([0.5, 0.12, 0.45], [0, y + 0.55, 0.45], SOMBRE).boite([0.5, 0.45, 0.08], [0, y + 0.8, 0.68], SOMBRE).tube([0, y + 0.6, -0.35], [0, y + 0.95, -0.1], 0.03, SOMBRE, 0.03, 5).tube([-0.45, y + 0.4, 0.8], [-0.45, y + 1.6, 0.8], 0.04, FER, 0.04, 5).tube([0.45, y + 0.4, 0.8], [0.45, y + 1.6, 0.8], 0.04, FER, 0.04, 5).tube([-0.45, y + 1.6, 0.8], [0.45, y + 1.6, 0.8], 0.04, FER, 0.04, 5);
  const z0 = G.roue + 0.7; a.boite([0.12, 0.12, 0.9], [0, 0.65, z0], FER);
  if (e.outil === "charrue") { a.boite([0.12, 0.14, 2.6], [0.1, 0.95, z0 + 1.5], 0xb5432f, [0, 0.3, 0]); for (let i = 0; i < 4; i++) a.boite([0.5, 0.55, 0.06], [-0.45 + i * 0.32, 0.4, z0 + 0.5 + i * 0.62], 0xaab0b6, [0.2, 0.7, 0]).boite([0.07, 0.6, 0.07], [-0.4 + i * 0.32, 0.7, z0 + 0.4 + i * 0.62], FER); }
  else if (e.outil === "semoir") { a.boite([2.2, 0.55, 0.6], [0, 1.05, z0 + 0.9], 0x3f7f45).boite([2.3, 0.08, 0.7], [0, 1.36, z0 + 0.9], 0xdfe2dd); for (let i = 0; i < 8; i++) a.tube([-1 + i * 0.285, 0.8, z0 + 0.9], [-1 + i * 0.285, 0.08, z0 + 1.25], 0.03, FER, 0.03, 4); }
  else if (e.outil === "pulverisateur") { a.boite([1.1, 1, 1], [0, 1.15, z0 + 0.75], 0xe9e6d8).boite([1.2, 0.1, 1.1], [0, 0.6, z0 + 0.75], FER).boite([0.14, 1.5, 0.14], [0, 1.15, z0 + 1.35], 0xb5432f); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) a.boite([0.1, 0.62, 0.1], [s * (0.42 + i * 0.22), 1.3, z0 + 1.42], 0xb5432f); }
  else { a.boite([2.1, 0.16, 4], [0, 0.95, z0 + 2.3], 0x8a6242).boite([0.08, 0.5, 4], [-1.04, 1.25, z0 + 2.3], 0x3f7d5f).boite([0.08, 0.5, 4], [1.04, 1.25, z0 + 2.3], 0x3f7d5f); for (const s of [-1, 1]) a.tube([s * 0.95, 0.42, z0 + 2.7], [s * 1.18, 0.42, z0 + 2.7], 0.42, NOIR, 0.42, 12); for (const [u, k] of [[-0.05, 1.3], [0.05, 2.9]] as const) a.tube([-0.7 + u, 1.7, z0 + k], [0.7 + u, 1.7, z0 + k], 0.68, 0xd9b45c, 0.68, 12); }
  const corps = new THREE.Mesh(a.geometrie(), MAT_ENGIN); corps.castShadow = corps.receiveShadow = true; g.add(corps); const roues: { m: THREE.Mesh; r: number }[] = [];
  const gr = roue(G.roue, 0.42), pt = roue(G.avant, 0.28); for (const s of [-1, 1]) { const b = new THREE.Mesh(gr, MAT_ENGIN), f = new THREE.Mesh(pt, MAT_ENGIN); b.position.set(s * (G.l * 0.5 + 0.24), G.roue, 0.35); f.position.set(s * (G.l * 0.5 + 0.14), G.avant, -G.L * 0.95); b.castShadow = true; g.add(b, f); roues.push({ m: b, r: G.roue }, { m: f, r: G.avant }); }
  g.userData.roues = roues; return g;
}
const MAT_ENGIN = toon({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
const VUE_ENGIN = 420;

/** Plants, bottes et tracteurs autour du joueur. Les nappes sont bâties avec les autres terrains (`DecorCampagne`). */
export class DecorChamps {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group(); private C: Champs; private facette: (x: number, z: number) => number;
  private lots = new Map<Culture, { im: THREE.InstancedMesh; x: number; z: number; n: Niveau | null; faces: number }>(); private engins = new Map<Engin, { g: THREE.Group; s: number }>(); private bottes: THREE.InstancedMesh | null = null; private tour = 0; private liste: Culture[];
  constructor(C: Champs, carte: Carte, facette: (x: number, z: number) => number) {
    this.C = C; this.facette = facette; this.liste = [...new Set(C.parcelles.map((p) => p.culture))].filter((c) => CULTURES[c].plant > 0);
    for (const c of new Set(C.parcelles.map((p) => p.culture))) matiere(c); // images des nappes tirées au démarrage, pas en roulant
    const B = [...C.bottes.values()].flat(); if (!B.length) return;
    const a = new Atelier(); a.tube([-0.6, 0.8, 0], [0.6, 0.8, 0], 0.8, 0xd9b45c, 0.8, 14).tube([-0.61, 0.8, 0], [0.61, 0.8, 0], 0.45, 0xc49e48, 0.45, 10); const im = (this.bottes = new THREE.InstancedMesh(a.geometrie(), MAT_PLANT, B.length)), M = new THREE.Matrix4(); B.forEach((b, i) => im.setMatrixAt(i, M.makeRotationY(-b.cap).setPosition(b.x, facette(b.x, b.z), b.z))); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.groupe.add(im);
  }
  suivre(x: number, z: number, niveau: Niveau, tout = false) {
    for (const [e, q] of this.engins) { const pres = Math.hypot(e.x - x, e.z - z) < VUE_ENGIN; q.g.visible = pres; if (pres && e.boucle) this.placer(e, q); }
    // Une culture par image au plus : le renouvellement ne se sent pas
    for (let k = 0; k < (tout ? this.liste.length : 1); k++) { const c = this.liste[this.tour++ % Math.max(1, this.liste.length)]; if (c) this.semer(c, x, z, niveau); }
    if (this.tour % 20 !== 0 && !tout) return;
    if (this.bottes) this.bottes.visible = this.C.parcelles.some((p) => p.culture === "chaume" && Math.hypot(p.x - x, p.z - z) < 500);
    for (const e of this.C.engins) if (!this.engins.has(e) && Math.hypot(e.x - x, e.z - z) < VUE_ENGIN) { const q = { g: construireEngin(e), s: e.s }; this.placer(e, q); this.engins.set(e, q); this.groupe.add(q.g); if (!tout) break; }
  }
  private placer(e: Engin, q: { g: THREE.Group; s: number }) {
    const s = Math.sin(e.cap), c = Math.cos(e.cap), f = this.facette, av = f(e.x + s * 1.6, e.z - c * 1.6), ar = f(e.x - s * 1.6, e.z + c * 1.6), g = f(e.x - c, e.z - s), d = f(e.x + c, e.z + s); q.g.position.set(e.x, (av + ar) / 2 + 0.05, e.z); q.g.rotation.set(Math.atan2(av - ar, 3.2), -e.cap, Math.atan2(d - g, 2), "YXZ");
    for (const r of q.g.userData.roues as { m: THREE.Mesh; r: number }[]) r.m.rotation.x = -e.s / r.r;
  }
  private semer(c: Culture, x: number, z: number, niveau: Niveau) {
    let l = this.lots.get(c), R = rayonDe(c, niveau); const plage = R, proches = this.C.parcelles.filter((p) => p.culture === c && Math.hypot(p.x - x, p.z - z) < p.r + R + pasDe(R)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - a.r - Math.hypot(b.x - x, b.z - z) + b.r);
    if (!proches.length) { if (l) { l.im.visible = false; l.n = null; } return; }
    if (l && l.n === niveau && Math.hypot(l.x - x, l.z - z) < (CULTURES[c].arbre ? 20 : pasDe(plage))) return;
    if (!l) { const im = new THREE.InstancedMesh(plant(c)!, MAT_PLANT, CULTURES[c].arbre ? 1500 : PLACES); im.frustumCulled = false; im.receiveShadow = true; im.castShadow = !!CULTURES[c].arbre; this.lots.set(c, (l = { im, x: 0, z: 0, n: null, faces: (im.geometry.index ? im.geometry.index.count : im.geometry.getAttribute("position").count) / 3 })); this.groupe.add(im); }
    const A = l.im.instanceMatrix.array, max = A.length / 16, plein = RAYON[niveau].plein, oriente = c === "vigne" || c === "tournesol", { faces } = l; let n = 0;
    // Plusieurs cultures denses au même endroit se partagent le budget : le semis se resserre autour du joueur, sans bord net.
    let autres = 0; for (const q of this.lots.values()) if (q !== l && q.im.visible) autres += q.im.count * q.faces;
    const part = Math.max(BUDGET_PLANTS * 0.2, BUDGET_PLANTS - autres);
    for (let essai = 0; essai < 8; essai++) { n = 0; for (const p of proches) plants(p, x, z, R, (X, Z, h) => {
      if (n >= max) return; const d = Math.hypot(X - x, Z - z) / (h > 0.5 && !CULTURES[c].arbre ? Math.min(R, plein) : R); if (d > 1) return; const e = (0.84 + 0.32 * h) * (CULTURES[c].arbre ? 1 : Math.max(0.05, 1 - d ** 6)), a = oriente ? (c === "vigne" ? -p.l.cap : h * 0.5) : h * 62.8, s = Math.sin(a) * e, k = Math.cos(a) * e, q = n++ * 16;
      // Colonnes d'une rotation autour de la verticale, écrites en clair
      A[q] = k; A[q + 1] = 0; A[q + 2] = -s; A[q + 3] = 0; A[q + 4] = 0; A[q + 5] = e; A[q + 6] = 0; A[q + 7] = 0; A[q + 8] = s; A[q + 9] = 0; A[q + 10] = k; A[q + 11] = 0; A[q + 12] = X; A[q + 13] = this.facette(X, Z) + 0.03; A[q + 14] = Z; A[q + 15] = 1;
    }); if (n * faces <= part) break; R *= Math.max(0.5, Math.sqrt(part / (n * faces)) * 0.97); }
    l.im.count = n; l.im.visible = n > 0; l.im.instanceMatrix.needsUpdate = true; l.x = x; l.z = z; l.n = niveau;
  }
}
