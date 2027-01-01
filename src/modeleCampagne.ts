// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Décor 3D de la campagne (`campagne.ts`) : fermes, enclos et forêts, construits à l'approche et cachés au loin. */
import * as THREE from "three";
import { type Etapes, finir, libre, mener } from "./cadence.ts";
import { abriEnclos, auge, type Campagne, campagneDe, cotesEnclos, type Enclos, type Essence, type Ferme, type Massif, OUVERTURE, type Peuplement, TRAVEES } from "./campagne.ts";
import type { Carte } from "./carte/types.ts";
import { mondeDe, placesFond, type Rect, solsFond } from "./fondLieux.ts";
import { Atelier, place, type P3, toon } from "./formes.ts";
import type { Parcelle } from "./champs.ts";
import { DecorChamps, etapesParcelle } from "./modeleChamps.ts";
import type { Chemin } from "./chemins.ts";
import type { Maison } from "./habitations.ts";
import { etapesChemin, etapesMaison, Silhouettes } from "./modeleHabitations.ts";
import { Chantier, MAT, MAT_SOL, MAT_VITRE, TEINTES } from "./modeleFonds.ts";
import { placerOmbreSol, semerOmbresSol } from "./ombres.ts";
import type { Niveau } from "./animaux.ts";
import { QUALITE } from "./gares.ts";
import type { Gares } from "./modeleGares.ts";

const PAILLE = 0xd9b45c, PAILLE2 = 0xc49e48, BOIS = 0x8a6242, BOIS2 = 0x6f4e35, PIERRE = 0xb9ab92, GRIS = 0xaab0b6, SOMBRE = 0x23272f, VERT = 0x4f8a3c, ROUGE = 0xb23a2e, TOLE = 0x9aa3a8, BLANC = 0xf3f1ea;

// ===== Ferme =====
/** Rend la main entre deux parties : bâtie sur plusieurs images, une ferme n'en fait sauter aucune. */
function* etapesFerme(f: Ferme, carte: Carte): Etapes<THREE.Group> {
  const k = new Chantier(f.fond, carte), g = new THREE.Group(), pierre = f.style === "pierre", chalet = f.style === "chalet"; g.position.set(f.fond.l.x, k.y0, f.fond.l.z); g.rotation.y = -f.fond.l.cap;
  solsFond(f.fond).forEach(({ r, m }, i) => k.nappe(r, i ? 0xa8977a : TEINTES[m], i ? 0.004 * i : 0.002));
  // Ornières de l'accès et de la cour, coin de terre battue devant la grange
  for (const w of [-0.85, 0.85]) k.peint(f.fond.x0 ? -10.6 : 0, 22, w - 0.22, w + 0.22, 0x8f7d62, 0.02); k.peint(20, 26.8, -9, 5, 0x94826a, 0.014);
  yield;
  // --- Maison d'habitation, face à la cour
  const M: Rect = [6, 14, -20, -11], murs = pierre ? 0xcdbf9f : chalet ? 0xa9794e : 0xefe6d2, volets = [0x4f7d8c, 0x5e7f4a, 0x8c4a3a][f.graine % 3], toit = chalet ? 0x5a4a40 : pierre ? 0x6a6f78 : 0xa9553b;
  k.mur(M, 5.3, murs); if (chalet) k.b([8.04, 2.5, 9.04], 10, 1.25, -15.5, 0xd8cfbd); k.toit(M, 5.3, 2.9, "u", toit, chalet ? 0x9a6b3f : murs, 0.6);
  k.vitre("d", -11, 9.9, 0.05, 1.1, 2.15, volets, 0.06, BLANC).fenetres("d", -11, 6.3, 9.2, 0.95, 1, 1.15, 1.3, volets).fenetres("d", -11, 10.7, 13.7, 0.95, 1, 1.15, 1.3, volets).fenetres("d", -11, 6.3, 13.7, 3.4, 3, 1, 1.2, volets).fenetres("a", 6, -19.6, -11.4, 0.95, 2, 1.1, 1.3, volets).fenetres("a", 6, -19.6, -11.4, 3.4, 2, 1, 1.2, volets).fenetres("r", 14, -19.6, -11.4, 3.4, 2, 1, 1.2, volets);
  k.b([0.75, 1.9, 0.75], 8, 7.7, -17.4, 0x9a7258).b([0.9, 0.16, 0.9], 8, 8.7, -17.4, 0x7a5a46).b([2, 0.14, 1.1], 9.9, 2.5, -10.5, toit).b([1.7, 0.16, 0.9], 9.9, 0.06, -10.6, PIERRE);
  for (const [u, c] of [[6.9, 0xc9566a], [13.2, 0xd98aa0]]) k.au(u, -10.6).b([0.8, 0.35, 0.4], u, 0.18, -10.6, 0x8c5a3c).boule(0.32, u, 0.52, -10.6, c, [1.3, 0.8, 0.8], 0);
  yield;
  // --- Grange : grande porte à croisillons, bardage, pignon
  const G: Rect = [27.4, 39.5, -13, 6], bard = pierre ? 0xb8a988 : chalet ? 0x8a6242 : ROUGE, clair = pierre ? 0x6f5a42 : BLANC; k.mur(G, 5.2, bard).toit(G, 5.2, 4.2, "u", pierre ? 0x8a5a44 : chalet ? 0x54453c : 0x59606a, bard, 0.7);
  if (!pierre) for (let w = -12.4; w < 6; w += 1.25) k.plaque("a", 27.4, w, 0, 0.07, 5.2, chalet ? 0x75523a : 0x9c3228, 0.02);
  const Y = 4.1, W = -3.5; k.plaque("a", 27.4, W, 0, 5.4, Y + 0.25, clair, 0.05).plaque("a", 27.4, W, 0, 5, Y, pierre ? 0x7d6248 : chalet ? 0x6b4a32 : 0x8f2f26, 0.07); for (const w of [W - 2.5, W, W + 2.5]) k.b([0.1, Y, 0.2], 27.3, Y / 2, w, clair); for (const s of [-1, 1]) for (const c of [-1, 1]) k.b([0.08, 0.18, 4.7], 27.3, Y / 2, W + s * 1.25, clair, [c * 1.03, 0, 0]);
  k.plaque("a", 27.4, W, 5.9, 1.7, 1.6, clair, 0.05).plaque("a", 27.4, W, 6, 1.4, 1.4, SOMBRE, 0.07).b([1.3, 0.18, 0.18], 26.9, 7.75, W, BOIS2); k.vitre("a", 27.4, -10, 1.4, 1.2, 1.1, 0x8fb4c2, 0.06, clair).vitre("a", 27.4, 3.2, 1.4, 1.2, 1.1, 0x8fb4c2, 0.06, clair);
  yield;
  // --- Hangar ouvert : poteaux, tôle, paille empilée
  k.au(13.5, 17); const hs = Math.max(k.sol(7, 14), k.sol(20, 14), k.sol(13.5, 20)); k.y = hs; for (const u of [7.3, 13.5, 19.7]) for (const w of [14.1, 20.3]) k.b([0.24, 5.6, 0.24], u, 1.6, w, BOIS2); k.b([13, 5.4, 0.12], 13.5, 1.9, 20.5, TOLE).b([0.12, 5.4, 6.6], 20, 1.9, 17.2, 0x8d969b).b([14, 0.14, 7.9], 13.5, 4.75, 17.2, 0x7d868c, [0.09, 0, 0]);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3 - (i === 3 ? 1 : 0); j++) k.b([1.55, 0.95, 5.0], 14.6 + i * 1.6 - 0.8, 0.45 + j * 0.97, 17.6, (i + j) % 2 ? PAILLE : PAILLE2); // bottes carrées
  // Remorque sous le hangar
  k.b([2.2, 0.16, 4.6], 9.8, 0.95, 17.2, BOIS); for (const s of [-1, 1]) k.b([0.08, 0.6, 4.6], 9.8 + s * 1.08, 1.3, 17.2, 0x3f7d5f).t([9.8 + s * 0.95, 0.42, 17.6], [9.8 + s * 1.2, 0.42, 17.6], 0.42, 0x17181b, 0.42, 12);
  yield;
  // --- Silo et son échelle
  k.au(32, 11.8).t([32, -0.8, 11.8], [32, 9.2, 11.8], 2.05, 0xc3c8c9, 2.05, 16).cone(2.2, 1.5, 32, 9.2, 11.8, 0x8d969b, 16); for (const y of [2.2, 4.6, 7]) k.t([32, y, 11.8], [32, y + 0.14, 11.8], 2.1, 0xa2a9ab, 2.1, 16); for (const w of [11.55, 12.05]) k.t([29.85, 0, w], [29.85, 9.4, w], 0.035, SOMBRE, 0.035, 4); for (let y = 0.5; y < 9.3; y += 0.6) k.t([29.85, y, 11.55], [29.85, y, 12.05], 0.025, SOMBRE, 0.025, 4);
  yield;
  // --- Ballots ronds
  for (const [u, w, y] of [[24.7, 15.1, 0], [24.7, 16.9, 0], [24.7, 18.7, 0], [24.7, 16, 1.5], [24.7, 17.8, 1.5]]) { k.au(24.7, 16.9); k.t([u - 0.7, 0.85 + y, w], [u + 0.7, 0.85 + y, w], 0.88, PAILLE, 0.88, 14).t([u - 0.72, 0.85 + y, w], [u + 0.72, 0.85 + y, w], 0.45, PAILLE2, 0.45, 10); }
  k.au(18.5, -12.9); for (const [u, y] of [[17, 0], [18.45, 0], [19.9, 0], [17.7, 0.62], [19.2, 0.62]]) k.b([1.35, 0.58, 0.95], u, 0.3 + y, -12.9, u > 18.5 ? PAILLE : PAILLE2);
  tracteur(k, 19.6, 8.6, f.graine % 2 ? 0x2f6f9c : 0x3f7f45);
  yield;
  // --- Puits, potager, arbres, boîte aux lettres
  k.au(3.4, -13).t([3.4, -0.3, -13], [3.4, 0.8, -13], 0.75, PIERRE, 0.75, 12).b([0.1, 1.6, 0.1], 3.4, 1.4, -13.7, BOIS2).b([0.1, 1.6, 0.1], 3.4, 1.4, -12.3, BOIS2).cone(1.15, 0.6, 3.4, 2.15, -13, toit, 4, 0.785);
  k.peint(15.6, 24, -19.6, -14.4, 0x6b5138, 0.05); for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) { const u = 16.4 + i * 1.35, w = -19 + r * 1.35; k.au(u, w).boule(0.24, u, 0.14, w, [VERT, 0x6a9e42, 0x8bb04e, 0xb85a3a][(r + (i > 3 ? 1 : 0)) % 4], [1, 0.9, 1], 0); }
  k.cloture(15.2, -20, 24.4, -20, 0.8, BOIS, 0).cloture(24.4, -20, 24.4, -14, 0.8, BOIS, 0);
  k.arbre(2.4, -18.4, 1.7).arbre(2, 18.5, 2, 0x5a8f3e).arbre(38.6, 17, 1.9).arbre(26, -17.6, 1.5, 0x6a9a46).lampe(16.4, -11.4, 4.6);
  const lettres = f.fond.x0 ? -3 : 0.5; k.au(lettres, 3.6).b([0.1, 1.1, 0.1], lettres, 0.5, 3.6, BOIS2).b([0.26, 0.26, 0.42], lettres, 1.15, 3.6, 0xc8372d); for (const s of [-1, 1]) k.cloture(1, s * 3.4, 1, s * 12.6, 1.05, chalet ? BOIS : BLANC, 0);
  const poser = (geo: THREE.BufferGeometry, mat: THREE.Material, ombre: boolean) => { const m = new THREE.Mesh(geo, mat); m.castShadow = ombre; m.receiveShadow = true; g.add(m); };
  poser(yield* k.s.fondre(), MAT_SOL, false); poser(yield* k.a.fondre(), MAT, true); if (k.verre) poser(yield* k.v.fondre(), MAT_VITRE, false); return g;
}
/** Tracteur de face vers la route (−u). */
function tracteur(k: Chantier, u: number, w: number, c: number) {
  k.au(u, w).b([1.9, 0.62, 0.72], u - 0.75, 1.12, w, c).b([0.12, 0.5, 0.6], u - 1.74, 1.1, w, SOMBRE).b([1.2, 0.34, 0.6], u - 0.7, 0.72, w, SOMBRE).b([1.3, 0.5, 0.9], u + 0.8, 0.95, w, 0x2f333b);
  for (const s of [-1, 1]) { const z = w + s * 0.86; k.t([u + 0.75, 0.82, z - 0.22], [u + 0.75, 0.82, z + 0.22], 0.82, 0x17181b, 0.82, 16).t([u + 0.75, 0.82, z - 0.24], [u + 0.75, 0.82, z + 0.24], 0.4, 0xe3c23c, 0.4, 10).b([1.2, 0.08, 0.5], u + 0.75, 1.72, z, c).b([0.5, 0.08, 0.5], u + 0.05, 1.5, z, c, [0, 0, 0.9]); const y = w + s * 0.72; k.t([u - 1.25, 0.46, y - 0.14], [u - 1.25, 0.46, y + 0.14], 0.46, 0x17181b, 0.46, 14).t([u - 1.25, 0.46, y - 0.16], [u - 1.25, 0.46, y + 0.16], 0.22, 0xe3c23c, 0.22, 8); for (const x of [0.12, 1.32]) k.b([0.07, 1.35, 0.07], u + x, 2.1, w + s * 0.52, SOMBRE); k.b([0.05, 0.12, 0.14], u - 1.8, 1.3, w + s * 0.24, 0xfff2c8); }
  k.b([1.5, 0.1, 1.25], u + 0.72, 2.8, w, c).b([0.45, 0.12, 0.5], u + 0.95, 1.4, w, SOMBRE).b([0.1, 0.5, 0.5], u + 1.2, 1.65, w, SOMBRE).t([u - 0.9, 1.4, w + 0.22], [u - 0.9, 2.25, w + 0.22], 0.045, SOMBRE, 0.045, 6).t([u + 0.35, 1.45, w], [u + 0.2, 1.75, w], 0.03, SOMBRE, 0.03, 4);
}

// ===== Enclos =====
function* etapesEnclos(e: Enclos, C: Campagne, carte: Carte): Etapes<THREE.Mesh> {
  const a = new Atelier(), sol = (x: number, z: number) => { const p = mondeDe(e.l, x, z), y = C.facette(p.x, p.z); return carte.bordRoute!(p.x, p.z) < 16 ? Math.max(y, carte.hauteurSol(p.x, p.z)) : y; }, y0 = sol(e.x0, (e.z0 + e.z1) / 2), { murs, battant } = cotesEnclos(e);
  const lisses = e.espece === "cheval" ? [0.55, 1.2] : e.espece === "vache" ? [0.45, 0.8, 1.12] : [0.35, 0.68, 1.0], fil = e.espece === "vache", c = e.espece === "cheval" ? (e.robe < 0.5 ? BLANC : BOIS) : BOIS, H = lisses[lisses.length - 1];
  // Début et fin de chaque travée dans la géométrie fusionnée, avec son milieu : une travée fauchée s'en retire
  const plages: number[][] = [];
  const travees = function* (x1: number, z1: number, x2: number, z2: number): Etapes {
    const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / 3.4)); let ax = x1, az = z1, ay = sol(x1, z1) - y0;
    for (let i = 0; i <= n; i++) {
      if (i) yield; const s0 = a.sommets;
      const x = x1 + ((x2 - x1) * i) / n, z = z1 + ((z2 - z1) * i) / n, y = sol(x, z) - y0; a.ajouter(new THREE.CylinderGeometry(0.06, 0.07, H + 0.55, 5, 1, false), i % 2 && c !== BLANC ? BOIS2 : c, place([x, y + (H + 0.12) / 2 - 0.15, z]));
      if (i) for (const h of lisses) a.tube([ax, ay + h, az], [x, y + h, z], fil ? 0.018 : 0.055, fil ? GRIS : c, fil ? 0.018 : 0.055, fil ? 3 : 4); if (i) plages.push([s0, a.sommets, (ax + x) / 2, Math.min(ay, y), (az + z) / 2]); ax = x; az = z; ay = y;
    }
  };
  for (const m of murs) { yield* travees(...m); yield; }
  { // Portail tubulaire fermé, dernière travée : il tombe d'un bloc, ses poteaux restent
    const [x1, z1, x2, z2] = battant, y1 = sol(x1, z1) - y0, y2 = sol(x2, z2) - y0, d = Math.sign(z2 - z1);
    for (const [z, y] of [[z1, y1], [z2, y2]]) a.boite([0.2, 1.75, 0.2], [x1, y + 0.62, z], BOIS2);
    const s0 = a.sommets, za = z1 + d * 0.16, zb = z2 - d * 0.16, ya = y1 + 0.14, yb = y2 + 0.14, G = 0x8d9599; for (const h of [0, 0.24, 0.48, 0.74, 1.02]) a.tube([x1, ya + h, za], [x2, yb + h, zb], 0.026, G, 0.026, 5);
    for (const t of [0, 0.5, 1]) { const z = za + (zb - za) * t, y = ya + (yb - ya) * t; a.tube([x1, y - 0.02, z], [x1, y + 1.05, z], 0.03, G, 0.03, 5); }
    a.boite([0.05, 0.1, 0.22], [x1 - 0.05, yb + 0.76, zb], SOMBRE); plages.push([s0, a.sommets, (x1 + x2) / 2, Math.min(y1, y2), (z1 + z2) / 2]);
  }
  { // Abri de planches, ouvert vers le pré, et abreuvoir
    const q = abriEnclos(e), y = sol(q.x, q.z) - y0, bas = Math.min(sol(q.x - 1.9, q.z), sol(q.x + 1.9, q.z), sol(q.x, q.z - 3), sol(q.x, q.z + 3)) - y0 - 0.2, h = y + 2.3 - bas, B = (t: P3, p: P3, c: number, r?: P3) => a.boite(t, p, c, r);
    B([0.12, h, 6.4], [q.x + 1.85, bas + h / 2, q.z], BOIS); for (const s of [-1, 1]) B([3.7, h, 0.12], [q.x, bas + h / 2, q.z + s * 3.15], BOIS); for (const s of [-1, 0, 1]) B([0.16, h + 0.2, 0.16], [q.x - 1.8, bas + h / 2 + 0.1, q.z + s * 3.1], BOIS2); B([4.5, 0.12, 7.2], [q.x, y + 2.5, q.z], 0x7a5548, [0, 0, -0.1]); B([1, 0.5, 2.2], [q.x + 1.2, y + 0.25, q.z], PAILLE);
    const g = auge(e), yg = sol(g.x, g.z) - y0; B([0.9, 0.6, 2.6], [g.x, yg + 0.25, g.z], 0x9b9f9d); B([0.68, 0.04, 2.36], [g.x, yg + 0.56, g.z], 0x4f7f95);
  }
  yield; const m = new THREE.Mesh(a.geometrie(), MAT), o = e.l; m.position.set(o.x, y0, o.z); m.rotation.y = -o.cap; m.castShadow = m.receiveShadow = true; m.userData.plages = plages; return m;
}

export const construireFerme = (f: Ferme, carte: Carte) => finir(etapesFerme(f, carte));
export const construireEnclos = (e: Enclos, C: Campagne, carte: Carte) => finir(etapesEnclos(e, C, carte));

// ===== Forêts =====
const TEINTES_ARBRE: Record<Essence, readonly [number, number]> = { sapin: [0xb4c8b4, 0xffffff], feuillu: [0xb8c49c, 0xfff6d8], parasol: [0xa9c08e, 0xffffff] };
const MAT_FORET = toon({ vertexColors: true, roughness: 0.92, metalness: 0 });
let GEO: Record<Essence, { pres: THREE.BufferGeometry; loin: THREE.BufferGeometry }> | null = null, BUISSON: THREE.BufferGeometry;
/** Teinte des feuillages selon la hauteur : pied sombre, cime claire. */
function ombrer(g: THREE.BufferGeometry, bas: number, haut: number, k = 0.55) { const p = g.getAttribute("position"), c = g.getAttribute("color") as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const t = Math.max(0, Math.min(1, (p.getY(i) - bas) / (haut - bas))), f = k + (1.12 - k) * t; c.setXYZ(i, c.getX(i) * f, c.getY(i) * f, c.getZ(i) * f); } return g; }
/** Géométries de forêt : l'arbre proche et sa silhouette lointaine ont le même gabarit, le passage de l'un à l'autre ne saute pas aux yeux. */
export function geosForet() {
  if (GEO) return GEO; const T = 0x6b4a35, tronc = (h: number, r: number, n = 5) => new THREE.CylinderGeometry(r * 0.7, r, h, n, 1, true).translate(0, h / 2, 0), cone = (r: number, h: number, y: number, n: number, tour = 0) => new THREE.ConeGeometry(r, h, n, 1, true).rotateY(tour).translate(0, y + h / 2, 0), bulle = (r: number, d: number, p: P3, e: P3) => new THREE.IcosahedronGeometry(r, d).applyMatrix4(place(p, [p[1], p[0], 0], e)), V = 0x457a4e, F = 0x6a9f4e, P = 0x5b9259;
  // Icosaèdre bas aux normales arrondies : lisse malgré ses 20 faces
  const rond = (g: THREE.BufferGeometry, cy: number) => { const p = g.getAttribute("position"), n = g.getAttribute("normal"), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i), (p.getY(i) - cy) * 1.2, p.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; };
  GEO = {
    sapin: { pres: ombrer(new Atelier().ajouter(tronc(2, 0.26), T).ajouter(cone(2.5, 4.1, 1.5, 9), V).ajouter(cone(2.0, 3.8, 3.8, 9, 0.35), V).ajouter(cone(1.4, 3.6, 6.1, 8, 0.7), V).geometrie(), 0, 9.5, 0.68), loin: ombrer(new Atelier().ajouter(tronc(1.7, 0.3, 3), T).ajouter(cone(2.25, 5.4, 1.5, 5), V).ajouter(cone(1.5, 5, 4.7, 5, 0.6), V).geometrie(), 0, 9.5, 0.68) },
    feuillu: { pres: ombrer(new Atelier().ajouter(tronc(3.8, 0.3), T).ajouter(bulle(2.6, 1, [0, 5.4, 0], [1, 0.92, 1]), F).ajouter(bulle(1.7, 1, [1.4, 4.3, 0.7], [1, 0.85, 1]), F).ajouter(bulle(1.7, 1, [-1.2, 6.7, -0.5], [1, 0.9, 1]), F).geometrie(), 2, 8.4, 0.72), loin: ombrer(new Atelier().ajouter(tronc(3.6, 0.32, 3), T).ajouter(rond(bulle(2.95, 0, [0, 5.4, 0], [1, 1, 1]), 5.4), F).geometrie(), 2, 8.4, 0.72) },
    parasol: { pres: ombrer(new Atelier().ajouter(tronc(6, 0.27), 0x7d5a40).ajouter(bulle(2.9, 1, [0, 7, 0], [1, 0.42, 1]), P).ajouter(bulle(1.9, 1, [1.3, 6.4, -0.8], [1, 0.45, 1]), P).geometrie(), 0, 8.2, 0.72), loin: ombrer(new Atelier().ajouter(tronc(6, 0.3, 3), 0x7d5a40).ajouter(rond(bulle(3.15, 0, [0, 6.9, 0], [1, 0.45, 1]), 6.6), P).geometrie(), 0, 8.2, 0.72) },
  };
  BUISSON = ombrer(new Atelier().ajouter(bulle(0.8, 0, [0, 0.42, 0], [1, 0.85, 1]), 0x5d8a45).ajouter(bulle(0.55, 0, [0.6, 0.3, 0.3], [1, 0.8, 1]), 0x6d9a4c).geometrie(), 0, 1.1, 0.6);
  return GEO;
}
const FORET: Record<Niveau, { vue: number; pres: number }> = { fluide: { vue: 380, pres: 20 }, moyen: { vue: 520, pres: 32 }, hd: { vue: 800, pres: 55 }, ultra: { vue: 950, pres: 90 } }, PAS_TRI = 10;

class Bois {
  readonly groupe = new THREE.Group(); pret = false; private etapes: Etapes; private m: Massif; private p: Peuplement; private lots: { pres: THREE.InstancedMesh; loin: THREE.InstancedMesh; rang: number }[] = []; private pied!: THREE.InstancedMesh; private bas!: THREE.InstancedMesh; private bx = Infinity; private bz = Infinity; private detail = true; private M: Float32Array; private C: Float32Array;
  constructor(m: Massif, p: Peuplement) { this.m = m; this.p = p; this.M = new Float32Array(p.n * 16); this.C = new Float32Array(p.n * 3); this.etapes = this.planter(m, p); }
  /** Plante le massif par étapes ; vrai quand il est complet. */
  avancer(tout: boolean) { return (this.pret ||= mener(this.etapes, tout) !== null); }
  private *planter(m: Massif, p: Peuplement): Etapes {
    const G = geosForet(), o = new THREE.Object3D(), c = new THREE.Color(), c2 = new THREE.Color(); const nb = [0, 0]; let y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < p.n; i++) {
      if (i % 150 === 149) yield; const q = i * 7, [x, y, z, e, rot, t, r] = p.t.subarray(q, q + 7); nb[r]++; y0 = Math.min(y0, y); y1 = Math.max(y1, y); o.position.set(x, y, z); o.rotation.set(0, rot, 0); o.scale.set(e, e * (0.88 + 0.26 * ((t * 7.3) % 1)), e); o.updateMatrix(); o.matrix.toArray(this.M, i * 16);
      const [a, b] = TEINTES_ARBRE[m.essences[r]]; c.setHex(a).lerp(c2.setHex(b), t); if (m.essences[r] === "feuillu" && t > 0.93) c.setRGB(1.5, 0.95, 0.5); c.toArray(this.C, i * 3);
    }
    const sphere = new THREE.Sphere(new THREE.Vector3(m.x, (y0 + y1) / 2 + 4, m.z), m.r + (y1 - y0) / 2 + 6), faire = (g: THREE.BufferGeometry, n: number, ombre: boolean) => { const im = new THREE.InstancedMesh(g, MAT_FORET, n); im.setColorAt(0, c); im.count = 0; im.boundingSphere = sphere; im.castShadow = ombre; im.receiveShadow = ombre; this.groupe.add(im); return im; };
    for (const r of [0, 1]) if (nb[r]) this.lots.push({ rang: r, pres: faire(G[m.essences[r]].pres, nb[r], true), loin: faire(G[m.essences[r]].loin, nb[r], false) });
    yield;
    // Sous-bois et ombres au pied des arbres : seulement de près
    this.bas = faire(BUISSON, Math.max(1, p.nb), false); this.bas.receiveShadow = true; for (let i = 0; i < p.nb; i++) { const [x, y, z, e, t] = p.buissons.subarray(i * 5, i * 5 + 5); o.position.set(x, y, z); o.rotation.set(0, t * 6.28, 0); o.scale.set(e, e * (0.7 + 0.5 * t), e); o.updateMatrix(); this.bas.setMatrixAt(i, o.matrix); this.bas.setColorAt(i, c.setHex(t > 0.8 ? 0xffd9a0 : 0xffffff).multiplyScalar(0.75 + 0.35 * t)); } this.bas.count = p.nb;
    yield; const pieds: THREE.Matrix4[] = []; for (let i = 0; i < p.n; i++) { if (i % 150 === 149) yield; pieds.push(placerOmbreSol(p.t[i * 7], p.t[i * 7 + 1] + 0.3, p.t[i * 7 + 2], 2.9 * p.t[i * 7 + 3])); }
    yield; this.pied = semerOmbresSol(pieds); this.groupe.add(this.pied);
  }
  get massif() { return this.m; }
  suivre(x: number, z: number, N: { vue: number; pres: number }) {
    const d = Math.hypot(this.m.x - x, this.m.z - z) - this.m.r, detail = d < N.pres + PAS_TRI; this.bas.visible = this.pied.visible = d < N.pres * 1.6;
    if (detail === this.detail && (!detail || Math.hypot(x - this.bx, z - this.bz) < PAS_TRI)) return; this.detail = detail; this.bx = x; this.bz = z;
    const { t, n } = this.p, R2 = N.pres * N.pres;
    for (const l of this.lots) {
      let a = 0, b = 0; const ma = l.pres.instanceMatrix.array, mb = l.loin.instanceMatrix.array, ca = l.pres.instanceColor!.array, cb = l.loin.instanceColor!.array, M = this.M, C = this.C;
      for (let i = 0; i < n; i++) { if (t[i * 7 + 6] !== l.rang) continue; const dx = t[i * 7] - x, dz = t[i * 7 + 2] - z, pres = detail && dx * dx + dz * dz < R2, k = pres ? a++ : b++, m = pres ? ma : mb, c = pres ? ca : cb; for (let j = 0; j < 16; j++) m[k * 16 + j] = M[i * 16 + j]; c[k * 3] = C[i * 3]; c[k * 3 + 1] = C[i * 3 + 1]; c[k * 3 + 2] = C[i * 3 + 2]; }
      l.pres.count = a; l.loin.count = b; l.pres.visible = a > 0; l.loin.visible = b > 0; for (const m of [l.pres, l.loin]) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; }
    }
  }
  dispose() { for (const o of this.groupe.children) (o as THREE.InstancedMesh).dispose(); }
}

/** Réglage commun, suivi par `main.ts` quand la qualité change. */
export { QUALITE };
const VUE_SITE: Record<Niveau, number> = { fluide: 240, moyen: 340, hd: 480, ultra: 620 };
/** Une nappe de champ ne coûte presque rien et se remarque de très loin : elle est posée bien avant qu'on la voie grandir. */
export const VUE_CHAMP: Record<Niveau, number> = { fluide: 700, moyen: 1100, hd: 2200, ultra: 3200 };

type Site = Ferme | Enclos | Maison | Chemin | Parcelle;
/** Campagne d'un monde : une construction à la fois, par étapes, la plus proche d'abord. */
export class DecorCampagne {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group(); private c: Campagne | null; private carte: Carte; private sites = new Map<Site, THREE.Object3D>(); private bois = new Map<Massif, Bois>(); private tic = 0;
  private loin: Silhouettes | null = null; private champs: DecorChamps | null = null; private couchees = new Map<number, Float32Array>(); private gares: Gares | null; private chantier: { site: Site; etapes: Etapes<THREE.Object3D> } | null = null;
  constructor(carte: Carte, gares: Gares | null = null) { this.carte = carte; this.gares = gares; this.c = campagneDe(carte); if (this.c) { this.loin = new Silhouettes(this.c, carte); this.groupe.add(this.loin.groupe); this.champs = new DecorChamps(this.c.champs, carte, this.c.facette); this.groupe.add(this.champs.groupe); } }
  suivre(x: number, z: number, tout = false) {
    if (!this.c) return; const C = this.c, vue = VUE_SITE[QUALITE.niveau], vueChamp = VUE_CHAMP[QUALITE.niveau], N = FORET[QUALITE.niveau]; this.loin!.suivre(x, z, (s) => this.sites.get(s as Site)?.visible === true); this.champs!.suivre(x, z, QUALITE.niveau, tout);
    for (const b of this.bois.values()) if (b.groupe.visible) b.suivre(x, z, N);
    // Chantier en cours : ce que le budget de l'image permet.
    if (this.chantier && !tout) { while (libre()) if (this.avancer()) break; return; }
    if (this.plantation && !tout) { if (this.plantation.avancer(false)) this.poserBois(x, z, N); return; }
    if (this.tic++ % 6 && !tout) return; // rien à construire ni à cacher à chaque image
    do {
      let site: Site | null = null, dp = 1; // le plus en retard sur sa propre distance de vue passe d'abord
      for (const l of [C.fermes, C.enclos, C.habitations.maisons, C.habitations.reseau.chemins, C.champs.parcelles] as const) for (const s of l) { const d = Math.hypot(s.x - x, s.z - z) - s.r, V = "culture" in s ? vueChamp : vue, g = this.sites.get(s); if (g) { g.visible = d < V + (g.visible ? 60 : 0); if (g.userData.gares) g.userData.gares.visible = g.visible; } else if (d / V < dp) { dp = d / V; site = s; } }
      if (this.chantier) while (!this.avancer());
      // Un champ lointain laisse un tour sur deux aux forêts.
      if (!site || (!tout && "culture" in site && dp > 0.3 && (this.relais = !this.relais))) break; if (this.sites.has(site)) continue;
      this.chantier = { site, etapes: "culture" in site ? etapesParcelle(site, this.carte, C.facette) : "sorte" in site ? etapesMaison(site, this.carte) : "pts" in site ? etapesChemin(site, this.carte) : "fond" in site ? etapesFerme(site, this.carte) : etapesEnclos(site, C, this.carte) }; if (!tout) return; while (!this.avancer());
    } while (tout);
    do {
      let bois: Massif | null = null, dp = N.vue + 80;
      for (const m of C.massifs) { const d = Math.hypot(m.x - x, m.z - z) - m.r, b = this.bois.get(m); if (b) { b.groupe.visible = d < N.vue + (b.groupe.visible ? 60 : 0); if (d > N.vue + 900) { this.groupe.remove(b.groupe); b.dispose(); this.bois.delete(m); } } else if (d < dp) { dp = d; bois = m; } }
      if (!bois) break; let p = C.peuplement(bois, tout ? Infinity : 0.3); while (!p.fini && libre()) p = C.peuplement(bois, 0.3); if (!p.fini) { this.tic = 0; break; }
      this.plantation = new Bois(bois, p); if (!this.plantation.avancer(tout)) break; this.poserBois(x, z, N);
    } while (tout);
  }
  private plantation: Bois | null = null; private relais = false;
  private poserBois(x: number, z: number, N: { vue: number; pres: number }) { const b = this.plantation!; this.plantation = null; b.suivre(x, z, N); this.bois.set(b.massif, b); this.groupe.add(b.groupe); }
  /** Retire une travée de sa clôture et la rend, prête à tomber ; null si la clôture n'est pas dessinée. */
  abattre(i: number): THREE.Object3D | null {
    const m = this.sites.get(this.c!.enclos[Math.floor(i / TRAVEES)]) as THREE.Mesh | undefined, q = (m?.userData.plages as number[][] | undefined)?.[i % TRAVEES]; if (!m || !q || this.couchees.has(i)) return null;
    const [s, e, cx, cy, cz] = q, P = m.geometry.getAttribute("position") as THREE.BufferAttribute, A = P.array as Float32Array, g = new THREE.BufferGeometry(), garde = A.slice(s * 3, e * 3), pos = garde.slice(); for (let k = 0; k < pos.length; k += 3) { pos[k] -= cx; pos[k + 1] -= cy; pos[k + 2] -= cz; }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); for (const n of ["normal", "color"]) g.setAttribute(n, new THREE.BufferAttribute((m.geometry.getAttribute(n).array as Float32Array).slice(s * 3, e * 3), 3));
    this.couchees.set(i, garde); for (let k = s * 3; k < e * 3; k += 3) A.set([cx, cy, cz], k); P.needsUpdate = true;
    const o = new THREE.Group(), t = new THREE.Mesh(g, MAT); t.castShadow = true; o.add(t); o.position.set(cx, cy, cz).applyMatrix4(m.matrixWorld); o.quaternion.copy(m.quaternion); return o;
  }
  relever(i: number) { const m = this.sites.get(this.c!.enclos[Math.floor(i / TRAVEES)]) as THREE.Mesh | undefined, garde = this.couchees.get(i); if (!m || !garde) return; const P = m.geometry.getAttribute("position") as THREE.BufferAttribute; (P.array as Float32Array).set(garde, (m.userData.plages as number[][])[i % TRAVEES][0] * 3); P.needsUpdate = true; this.couchees.delete(i); }
  /** Une étape du site en chantier ; vrai quand il est posé. */
  private avancer(): boolean { const c = this.chantier!, r = c.etapes.next(); if (!r.done) return false; if ("fond" in c.site) r.value.userData.gares = this.gares?.ajouter(placesFond(c.site.fond), true); this.sites.set(c.site, r.value); this.groupe.add(r.value); this.chantier = null; return true; }
}
/** Sol assombri sous les arbres : part de mélange (0 à 0,92) vers la litière. */
export function litiere(carte: Carte, x: number, z: number): number {
  const c = campagneDe(carte), f = c?.foret(x, z); if (!c || !f) return 0; let k = Math.min(0.92, f.k * 4.5);
  // Ni sur les bas-côtés, ni dans les prés et les cours que la forêt entoure
  k *= Math.max(0, Math.min(1, (carte.bordRoute!(x, z) - 6) / 12)); for (const l of [c.enclos, c.fermes, c.habitations.maisons] as const) for (const s of l) { const d = Math.hypot(s.x - x, s.z - z); if (d < s.r + 6) k *= Math.max(0, Math.min(1, (d - s.r * 0.85) / 10)); } return k;
}
