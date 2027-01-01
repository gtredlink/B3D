// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Décor 3D du fond des lieux (`fondLieux.ts`) : bâtiments, parkings, enseignes (véhicules garés : `modeleGares.ts`). Trois maillages par lieu, construits à l'approche. */
import { foyers, moment } from "./rythmeLieux.ts";
import { coinsDePlage } from "./carte/rivages.ts";
import type { LieuTaxi } from "./lieux.ts";
import * as THREE from "three";
import { type Etapes, finir, mener } from "./cadence.ts";
import type { Carte } from "./carte/types.ts";
import { Atelier, AtelierEtale, type P3, toon } from "./formes.ts";
import { etapesBorne } from "./modeleBorne.ts";
import { autosFond, borneFond, localDe, type Fond, fondsDe, KARTING, type Matiere, placesFond, pointFond, tracerKarting, type Rect, solsFond } from "./fondLieux.ts";
import { dessinerPicto, GENRES, type GenreLieu } from "./lieux.ts";
import { t as tr } from "./langues.ts";
import { BATIR_RELAIS } from "./modeleRelaisFonds.ts";
import { estGenreRelais, TEINTE_RELAIS } from "./relaisFonds.ts";
import type { Gares } from "./modeleGares.ts";
import { preparer } from "./usine.ts";

const BLANC = 0xf3f1ea, CREME = 0xe9dfc8, PIERRE = 0xd2c6ad, BETON = 0xb9bbb8, METAL = 0x3a4350, GRIS = 0xaab0b6, SOMBRE = 0x23272f, BOIS = 0x9a6b3f, VERT = 0x4f8a3c, HAIE = 0x3f7236, ROUGE = 0xc8372d, JAUNE = 0xf2b632, BLEU = 0x2b6cb0, TUILE = 0xa9553b, ARDOISE = 0x4b535e, VITRE = 0x8fb4c2, NUIT = 0x33414a;
export const TEINTES: Record<Matiere, number> = { bitume: 0x4c5159, dalle: 0xc3c0b6, paves: 0xb5ab98, gravier: 0xa3947a, sable: 0xdfc585, bois: 0xa87c50, herbe: 0x6c9a4b, cour: 0x6f7f8c };

export const MAT = toon({ vertexColors: true, roughness: 0.78, metalness: 0.04 });
export const MAT_SOL = toon({ vertexColors: true, roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
export const MAT_VITRE = toon({ vertexColors: true, roughness: 0.18, metalness: 0.35, emissive: 0xffcf86, emissiveIntensity: 0 });

type Face = "a" | "r" | "g" | "d";
interface Panneau { texte: string; fond: string; encre: string; picto?: GenreLieu; L: number; H: number }

/** Outils de construction dans le repère du plan : u vers le fond, w le long de la route, y au-dessus du plancher courant. */
export class Chantier {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly a = new AtelierEtale(); readonly s = new AtelierEtale(); readonly v = new AtelierEtale();
  readonly panneaux: Panneau[] = []; readonly posPan: number[][] = [];
  /** Plancher courant. */
  y = 0;
  readonly f: Fond; readonly carte: Carte; readonly y0: number; private n = 0; verre = false;
  constructor(f: Fond, carte: Carte) { this.f = f; this.carte = carte; this.y0 = carte.hauteurSol(f.l.x, f.l.z); }
  sol(u: number, w: number) { const p = pointFond(this.f, u, w); return this.carte.hauteurSol(p.x, p.z) - this.y0; }
  /** Pose le plancher sur le sol en (u, w). */
  au(u: number, w: number) { this.y = this.sol(u, w); return this; }
  private p(u: number, y: number, w: number): P3 { return [this.f.x0 + u, this.y + y, this.f.z0 + this.f.m * w]; }
  b(t: P3, u: number, y: number, w: number, c: number, r: P3 = [0, 0, 0]) { this.a.boite(t, this.p(u, y, w), c, [r[0] * this.f.m, r[1] * this.f.m, r[2]]); return this; }
  t(a: P3, b: P3, r: number, c: number, r2 = r, n = 7) { this.a.tube(this.p(...a), this.p(...b), r, c, r2, n); return this; }
  boule(r: number, u: number, y: number, w: number, c: number, e: P3 = [1, 1, 1], detail = 1) { this.a.ajouterTard(() => new THREE.IcosahedronGeometry(r, detail), c, new THREE.Matrix4().makeTranslation(...this.p(u, y, w)).scale(new THREE.Vector3(...e))); return this; }
  cone(r: number, h: number, u: number, y: number, w: number, c: number, n = 8, tour = 0) { this.a.ajouterTard(() => new THREE.ConeGeometry(r, h, n), c, new THREE.Matrix4().makeRotationY(tour).setPosition(...this.p(u, y + h / 2, w))); return this; }
  /** Bloc dont le plancher est de plain-pied avec sa façade : descend assez pour ne jamais laisser de jour dans la pente. */
  mur(R: Rect, h: number, c: number, socle = 0x8f8a80) {
    const [u0, u1, w0, w1] = R; let haut = -1e9, bas = 1e9; for (const u of [u0, (u0 + u1) / 2, u1]) for (const w of [w0, (w0 + w1) / 2, w1]) { const y = this.sol(u, w); if (u === u0) haut = Math.max(haut, y); bas = Math.min(bas, y); }
    this.y = haut + 0.05; const d = haut - bas + 0.5;
    this.b([u1 - u0, h, w1 - w0], (u0 + u1) / 2, h / 2, (w0 + w1) / 2, c); if (socle) this.b([u1 - u0 + 0.12, d + 0.4, w1 - w0 + 0.12], (u0 + u1) / 2, 0.4 - (d + 0.4) / 2, (w0 + w1) / 2, socle); return this;
  }
  private quad(l: AtelierEtale, P: P3[], n: P3, c: number) {
    if (l === this.v) this.verre = true;
    l.ajouterTard(() => {
      const [a, b, d] = [P[0], P[1], P[2]].map((q) => new THREE.Vector3(...q)), k = b.clone().sub(a).cross(d.clone().sub(a)).dot(new THREE.Vector3(...n)) > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2], g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.Float32BufferAttribute(k.flatMap((i) => P[i]), 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(k.flatMap(() => n), 3));return g;
    }, c);
  }
  /** Coins d'un rectangle posé sur une face, `e` devant elle : `q` = position le long de la face. */
  private coins(face: Face, au: number, q: number, y: number, l: number, h: number, e: number): { P: P3[]; n: P3 } {
    const lon = face === "a" || face === "r", s = face === "a" || face === "g" ? -1 : 1, P = ([[-1, 0], [1, 0], [1, 1], [-1, 1]] as const).map(([i, j]) => (lon ? this.p(au + s * e, y + h * j, q + (i * l) / 2) : this.p(q + (i * l) / 2, y + h * j, au + s * e)));
    return { P, n: lon ? [s, 0, 0] : [0, 0, s * this.f.m] };
  }
  plaque(face: Face, au: number, q: number, y: number, l: number, h: number, c: number, e = 0.03) { const { P, n } = this.coins(face, au, q, y, l, h, e); this.quad(this.a, P, n, c); return this; }
  vitre(face: Face, au: number, q: number, y: number, l: number, h: number, c = VITRE, e = 0.05, cadre = BLANC) {
    if (cadre >= 0) this.plaque(face, au, q, y - 0.08, l + 0.16, h + 0.16, cadre, e - 0.02);
    const { P, n } = this.coins(face, au, q, y, l, h, e), eteinte = cadre >= 0 && h < 2.3 && (this.n++ * 7 + Math.abs(Math.round(this.f.l.x))) % 10 < 4; this.quad(eteinte ? this.a : this.v, P, n, eteinte ? 0x5f7b87 : c); return this;
  }
  /** Rangée de fenêtres réparties de `q0` à `q1`. */
  fenetres(face: Face, au: number, q0: number, q1: number, y: number, n: number, l: number, h: number, volets = 0) {
    const pas = (q1 - q0) / n;
    for (let i = 0; i < n; i++) { const q = q0 + pas * (i + 0.5); this.vitre(face, au, q, y, l, h); if (volets) for (const k of [-1, 1]) this.plaque(face, au, q + k * (l * 0.75 + 0.1), y - 0.05, l * 0.46, h + 0.1, volets, 0.06); }
    return this;
  }
  enseigne(face: Face, au: number, q: number, y: number, l: number, h: number, texte: string, fond: number, encre = 0xffffff, picto?: GenreLieu, e = 0.12) {
    const lon = face === "a" || face === "r", s = face === "a" || face === "g" ? -1 : 1, x = au + s * e / 2;
    this.b(lon ? [e, h + 0.12, l + 0.12] : [l + 0.12, h + 0.12, e], lon ? x : q, y + h / 2, lon ? q : x, SOMBRE);
    const { P, n } = this.coins(face, au, q, y, l, h, e + 0.02), hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;
    // Le texte se lit de gauche à droite pour qui regarde la face
    const d = new THREE.Vector3(...P[1]).sub(new THREE.Vector3(...P[0])).cross(new THREE.Vector3(0, 1, 0)).dot(new THREE.Vector3(...n)) > 0, [A, B, C, D] = d ? P : [P[1], P[0], P[3], P[2]];
    this.panneaux.push({ texte, fond: hex(fond), encre: hex(encre), picto, L: l, H: h }); this.posPan.push([...A, ...B, ...C, ...A, ...C, ...D]); return this;
  }
  /** Toit à deux pentes, faîtage le long de `axe`. */
  toit(R: Rect, y: number, h: number, axe: "u" | "w", c: number, pignon = BLANC, d = 0.5) {
    const [u0, u1, w0, w1] = R, uc = (u0 + u1) / 2, wc = (w0 + w1) / 2, large = axe === "w" ? (u1 - u0) / 2 : (w1 - w0) / 2, long = axe === "w" ? w1 - w0 : u1 - u0, L = Math.hypot(large + d, (h * (large + d)) / large), a = Math.atan2(h, large), y2 = y + h - (h * (large + d)) / large / 2 + 0.08;
    for (const s of [-1, 1]) axe === "w" ? this.b([L, 0.16, long + 2 * d], uc + (s * (large + d)) / 2, y2, wc, c, [0, 0, -s * a]) : this.b([long + 2 * d, 0.16, L], uc, y2, wc + (s * (large + d)) / 2, c, [s * a, 0, 0]);
    for (const s of [-1, 1]) { const g = new THREE.BufferGeometry(), P = axe === "w" ? [this.p(u0, y, wc + s * long / 2), this.p(u1, y, wc + s * long / 2), this.p(uc, y + h, wc + s * long / 2)] : [this.p(uc + s * long / 2, y, w0), this.p(uc + s * long / 2, y, w1), this.p(uc + s * long / 2, y + h, wc)], n: P3 = axe === "w" ? [0, 0, s * this.f.m] : [s, 0, 0]; const V = P.map((q) => new THREE.Vector3(...q)), k = V[1].clone().sub(V[0]).cross(V[2].clone().sub(V[0])).dot(new THREE.Vector3(...n)) > 0 ? [0, 1, 2] : [0, 2, 1]; g.setAttribute("position", new THREE.Float32BufferAttribute(k.flatMap((i) => P[i]), 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(k.flatMap(() => n), 3)); this.a.ajouter(g, pignon); }
    return this;
  }
  /** Toit plat : acrotère et dalle. */
  terrasse(R: Rect, h: number, c = BETON, d = 0.12) { const [u0, u1, w0, w1] = R; return this.b([u1 - u0 + 2 * d, 0.45, w1 - w0 + 2 * d], (u0 + u1) / 2, h + 0.1, (w0 + w1) / 2, c); }

  // --- Sol
  /** Nappe drapée sur le terrain, en repère du lieu. */
  nappe([x0, x1, z0, z1]: Rect, c: number, leve: number, pas = 5) {
    const nx = Math.max(1, Math.ceil((x1 - x0) / pas)), nz = Math.max(1, Math.ceil((z1 - z0) / pas)), pos: number[] = [], nor: number[] = [], f = this.f, s = Math.sin(f.l.cap), k = Math.cos(f.l.cap);
    // Bords relevés un cheveu plus loin que la rive, là où le revêtement a déjà son épaisseur
    const H: P3[][] = []; for (let i = 0; i <= nx; i++) { H.push([]); for (let j = 0; j <= nz; j++) { const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz, xi = Math.min(x1 - 0.41, Math.max(x0 + 0.41, x)), zi = Math.min(z1 - 0.41, Math.max(z0 + 0.41, z)); H[i].push([x, this.carte.hauteurSol(f.l.x + k * xi - s * zi, f.l.z + s * xi + k * zi) - this.y0 + leve, z]); } }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) { pos.push(...H[i + a][j + b]); nor.push(0, 1, 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); this.s.ajouter(g, c); return this;
  }
  /** Peinture ou bande au sol, rectangle du plan. */
  peint(u0: number, u1: number, w0: number, w1: number, c = 0xe9e9e4, leve = 0.03) { const f = this.f, a = f.z0 + f.m * w0, b = f.z0 + f.m * w1; return this.nappe([f.x0 + u0, f.x0 + u1, Math.min(a, b), Math.max(a, b)], c, leve, 4); }

  /** Quadrilatère du plan [u, w] posé sur le sol. */
  ruban(Q: readonly (readonly [number, number])[], c: number, leve: number) {
    const f = this.f, P = Q.map(([u, w]) => [f.x0 + u, this.sol(u, w) + leve, f.z0 + f.m * w]), s = (P[1][0] - P[0][0]) * (P[2][2] - P[0][2]) - (P[1][2] - P[0][2]) * (P[2][0] - P[0][0]) < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2], g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(s.flatMap((i) => P[i]), 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(s.flatMap(() => [0, 1, 0]), 3)); this.s.ajouter(g, c); return this;
  }

  // --- Mobilier
  arbre(u: number, w: number, e = 1, c = VERT) { this.au(u, w).t([u, -0.2, w], [u, 1.9 * e, w], 0.13 * e, 0x6b4a2e, 0.09 * e, 6); return this.boule(1.25 * e, u, 2.9 * e, w, c, [1, 1.1, 1]).boule(0.85 * e, u + 0.5 * e, 3.8 * e, w - 0.3 * e, c + 0x0a0e08); }
  haie(u0: number, u1: number, w0: number, w1: number, h = 0.9) { const L = Math.max(u1 - u0, w1 - w0), n = Math.max(1, Math.ceil(L / 5)); for (let i = 0; i < n; i++) { const du = (u1 - u0) / (u1 - u0 > w1 - w0 ? n : 1), dw = (w1 - w0) / (u1 - u0 > w1 - w0 ? 1 : n), u = u1 - u0 > w1 - w0 ? u0 + du * (i + 0.5) : (u0 + u1) / 2, w = u1 - u0 > w1 - w0 ? (w0 + w1) / 2 : w0 + dw * (i + 0.5); this.au(u, w).b([du, h + 0.4, dw], u, h / 2 - 0.2, w, i % 2 ? HAIE : 0x447a3a); } return this; }
  lampe(u: number, w: number, h = 5) { this.au(u, w).t([u, -0.2, w], [u, h, w], 0.07, METAL); this.b([0.9, 0.09, 0.28], u, h, w, METAL); const { P, n } = { P: [this.p(u - 0.4, h - 0.06, w - 0.12), this.p(u + 0.4, h - 0.06, w - 0.12), this.p(u + 0.4, h - 0.06, w + 0.12), this.p(u - 0.4, h - 0.06, w + 0.12)], n: [0, -1, 0] as P3 }; this.quad(this.v, P, n, 0xfff4d8); return this; }
  banc(u: number, w: number, lon = true, c = BOIS) { return this.au(u, w).b(lon ? [0.45, 0.07, 1.7] : [1.7, 0.07, 0.45], u, 0.46, w, c).b(lon ? [0.06, 0.4, 1.7] : [1.7, 0.4, 0.06], lon ? u + 0.22 : u, 0.76, lon ? w : w + 0.22, c).b(lon ? [0.36, 0.44, 1.3] : [1.3, 0.44, 0.36], u, 0.22, w, METAL); }
  /** Pente du sable vers le large (rad). */
  private pente(u: number, w: number) { return Math.atan((this.sol(u - 0.9, w) - this.sol(u + 0.9, w)) / 1.8); }
  serviette(u: number, w: number, c: number) { const p = this.pente(u, w); return this.au(u, w).b([1.9, 0.03, 0.8], u, 0.045, w, c, [0, 0, -p]).b([0.16, 0.034, 0.8], u + 0.7, 0.046 - 0.7 * Math.tan(p), w, BLANC, [0, 0, -p]).b([0.16, 0.034, 0.8], u - 0.7, 0.046 + 0.7 * Math.tan(p), w, BLANC, [0, 0, -p]); }
  /** Parasol à huit pans, un sur deux blanc, et sa frange. */
  toile(u: number, w: number, c: number, h = 2.25, r = 1.45) {
    this.au(u, w).t([u, -0.2, w], [u, h + 0.06, w], 0.03, BLANC, 0.03, 5);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2, p = (q: number, R: number, y: number): P3 => this.p(u + Math.cos(q) * R, y, w + Math.sin(q) * R), T = i % 2 ? BLANC : c, m = (a + b) / 2, n: P3 = [Math.cos(m) * 0.38, 0.92, Math.sin(m) * 0.38 * this.f.m];
      for (const s of [1, -1]) { const d = s < 0 ? -0.012 : 0, N = n.map((v) => v * s) as P3; this.quad(this.a, [p(a, r, h - 0.55 + d), p(b, r, h - 0.55 + d), p(b, 0.02, h + d), p(a, 0.02, h + d)], N, T); this.quad(this.a, [p(a, r, h - 0.7), p(b, r, h - 0.7), p(b, r, h - 0.55), p(a, r, h - 0.55)], [Math.cos(m) * s, 0, Math.sin(m) * this.f.m * s], T); } }
    return this;
  }
  /** Bain de soleil, dossier relevé vers la terre. */
  transat(u: number, w: number, c: number) {
    this.au(u, w); for (const s of [-1, 1]) { this.b([1.35, 0.06, 0.06], u + 0.55, 0.28, w + s * 0.3, BOIS); for (const x of [-0.1, 1.15]) this.b([0.06, 0.4, 0.06], u + x, 0.1, w + s * 0.3, BOIS); }
    return this.b([1.35, 0.05, 0.56], u + 0.55, 0.31, w, BLANC).b([0.4, 0.056, 0.565], u + 0.6, 0.312, w, c).b([0.86, 0.05, 0.6], u - 0.42, 0.6, w, BLANC, [0, 0, -0.78]).b([0.3, 0.056, 0.605], u - 0.42, 0.602, w, c, [0, 0, -0.78]);
  }
  chateau(u: number, w: number) {
    const S = 0xcfae68; this.au(u, w).b([0.7, 0.24, 0.7], u, 0.08, w, S).b([0.34, 0.3, 0.34], u, 0.32, w, S);
    for (const x of [-1, 1]) for (const z of [-1, 1]) this.t([u + x * 0.35, -0.05, w + z * 0.35], [u + x * 0.35, 0.36, w + z * 0.35], 0.13, S, 0.1, 6);
    return this.t([u + 0.8, -0.05, w - 0.5], [u + 0.8, 0.24, w - 0.5], 0.15, S, 0.1, 6).t([u + 0.75, -0.05, w + 0.55], [u + 0.75, 0.24, w + 0.55], 0.15, S, 0.1, 6).t([u - 0.5, 0, w - 0.7], [u - 0.5, 0.2, w - 0.7], 0.08, ROUGE, 0.11, 8);
  }
  barque(u: number, w: number, c: number, niveau: number) {
    this.y = niveau - this.y0; const L = 4.2; this.b([1.3, 0.5, L], u, 0.2, w, BLANC).b([1.36, 0.12, L + 0.06], u, 0.42, w, c).b([0.92, 0.5, 0.92], u, 0.2, w - L / 2, BLANC, [0, Math.PI / 4, 0]).b([1, 0.05, L - 0.5], u, 0.475, w, BOIS);
    return this.b([1.2, 0.07, 0.3], u, 0.6, w + 0.5, BOIS).b([0.3, 0.7, 0.25], u, 0.5, w + L / 2 + 0.1, SOMBRE);
  }
  parasol(u: number, w: number, c: number, h = 2.3, r = 1.3) { return this.au(u, w).t([u, 0, w], [u, h, w], 0.035, BLANC, 0.035, 5).cone(r, 0.5, u, h - 0.2, w, c, 8); }
  table(u: number, w: number, c = BOIS, chaise = METAL) { this.au(u, w).t([u, 0, w], [u, 0.72, w], 0.05, METAL, 0.05, 5).t([u, 0.72, w], [u, 0.77, w], 0.48, c, 0.48, 10); for (const k of [-1, 1]) this.b([0.4, 0.06, 0.4], u, 0.45, w + k * 0.78, chaise).b([0.4, 0.5, 0.05], u, 0.7, w + k * 0.98, chaise).b([0.3, 0.44, 0.3], u, 0.22, w + k * 0.78, SOMBRE); return this; }
  drapeau(u: number, w: number, c: readonly number[], h = 6) { this.au(u, w).t([u, -0.2, w], [u, h, w], 0.05, GRIS); c.forEach((q, i) => this.b([0.03, 0.9, 0.5], u, h - 0.55, w + 0.3 + i * 0.5, q)); return this; }
  cloture(u0: number, w0: number, u1: number, w1: number, h = 1.1, c = METAL, barreaux = 0.5) {
    const L = Math.hypot(u1 - u0, w1 - w0), n = Math.max(1, Math.round(L / 3)), lon = Math.abs(w1 - w0) > Math.abs(u1 - u0);
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, um = u0 + (u1 - u0) * (a + b) / 2, wm = w0 + (w1 - w0) * (a + b) / 2, l = L / n; this.au(um, wm); for (const y of [h * 0.18, h]) this.b(lon ? [0.06, 0.07, l] : [l, 0.07, 0.06], um, y, wm, c); this.b([0.09, h + 0.3, 0.09], u0 + (u1 - u0) * a, h / 2 - 0.1, w0 + (w1 - w0) * a, c); if (barreaux) for (let q = barreaux; q < l; q += barreaux) this.b([0.04, h * 0.8, 0.04], u0 + (u1 - u0) * (a + q / L), h * 0.58, w0 + (w1 - w0) * (a + q / L), c); }
    return this.au(u1, w1).b([0.09, h + 0.3, 0.09], u1, h / 2 - 0.1, w1, c);
  }
}

/** Petit circuit de karting : piste, vibreurs aux cordes, boudins d'enceinte, piles de pneus, portique et karts à l'arrêt. */
function* karting(k: Chantier): Etapes {
  const { pts } = tracerKarting(1.2), n = pts.length, d = KARTING.largeur / 2, A = 0x3f4247;
  const bande = (i: number, e0: number, e1: number, c: number, leve: number) => {
    const P = [pts[i], pts[(i + 1) % n]], q = P.flatMap((p) => [e0, e1].map((e) => [p.u - p.dw * e, p.w + p.du * e] as const)); k.ruban([q[0], q[1], q[3], q[2]], c, leve);
  };
  for (let i = 0; i < n; i++) {
    if (i % 6 === 5) yield; const c = pts[i].k, dehors = c > 0 ? -1 : 1; bande(i, -d, d, A, 0.05); for (const s of [-1, 1]) bande(i, s * (d - 0.16), s * (d - 0.04), 0xe9e9e4, 0.06);
    // Vibreur à la corde des virages, et en sortie de l'autre côté
    if (Math.abs(c) > 0.09) bande(i, -dehors * d, -dehors * (d + 0.5), i % 2 ? ROUGE : BLANC, 0.07); if (Math.abs(pts[(i + n - 5) % n].k) > 0.12) bande(i, dehors * d, dehors * (d + 0.42), i % 2 ? ROUGE : BLANC, 0.065);
  }
  yield;
  // Ligne d'arrivée à damier et grille, sous le portique, devant la tribune
  for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { const u = 25.6 - d + 0.2 + i * 0.4, w = -4 + j * 0.4; k.ruban([[u, w], [u + 0.4, w], [u + 0.4, w + 0.4], [u, w + 0.4]], (i + j) % 2 ? 0x17181b : 0xf1f1ee, 0.07); }
  for (let i = 0; i < 4; i++) { const u = 25.6 + (i % 2 ? 0.8 : -0.8), w = -5.4 - i * 1.7; k.ruban([[u - 0.55, w], [u + 0.55, w], [u + 0.55, w + 0.1], [u - 0.55, w + 0.1]], 0xf1f1ee, 0.07); }
  k.au(25.6, -3.8); for (const u of [23.4, 27.9]) k.b([0.18, 3.4, 0.18], u, 1.6, -3.8, SOMBRE); k.b([4.9, 0.6, 0.22], 25.65, 3.4, -3.8, ROUGE); for (let i = 0; i < 10; i++) for (const f of ["g", "d"] as const) k.plaque(f, -3.8, 23.5 + i * 0.48, 3.14, 0.24, 0.24, i % 2 ? SOMBRE : BLANC, 0.13); for (let i = 0; i < 5; i++) k.b([0.16, 0.16, 0.06], 24.7 + i * 0.45, 2.98, -3.94, 0xe03a2e);
  yield;
  // Boudins rouges et blancs tout autour, piles de pneus au bout des lignes droites
  for (const [u0, u1, w0, w1] of KARTING.enceinte) { const lon = w1 - w0 > u1 - u0, L = lon ? w1 - w0 : u1 - u0, m = Math.round(L / 2.4); for (let i = 0; i < m; i++) { const a = ((i + 0.5) * L) / m, u = lon ? (u0 + u1) / 2 : u0 + a, w = lon ? w0 + a : (w0 + w1) / 2; k.au(u, w).b(lon ? [0.6, 0.72, L / m - 0.06] : [L / m - 0.06, 0.72, 0.6], u, 0.3, w, i % 2 ? ROUGE : BLANC); } }
  for (const [u, w, a] of [[25.6, 19.5, 0], [28.3, 19.6, 0], [36.4, 19.6, 0], [39.4, 19.6, 0], [33.7, -3.4, 0], [43.4, -12.5, 1], [38.5, -19.4, 0], [28.6, 8, 1], [34, 12, 1]] as const) for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = u + (a ? 0 : (i - 1.5) * 0.6), y = w + (a ? (i - 1.5) * 0.6 : 0); k.au(x, y).t([x, j * 0.26, y], [x, 0.24 + j * 0.26, y], 0.3, (i + j) % 3 ? 0x1b1c1f : [ROUGE, BLANC][j], 0.3, 7); }
  // Stand : auvent (deux karts au repos dessous, voir `Karts`), établi, projecteurs
  k.au(33, -11.2); for (const [u, w] of [[30, -13], [36, -13], [30, -9.4], [36, -9.4]]) k.t([u, 0, w], [u, 2.5, w], 0.05, METAL, 0.05, 5); k.b([6.6, 0.12, 4.2], 33, 2.55, -11.2, ROUGE).b([6.62, 0.3, 0.06], 33, 2.4, -9.1, BLANC).b([1.6, 0.8, 0.6], 34.8, 0.4, -12.6, 0x39404c);
  for (const [u, w] of [[23.3, 19.6], [43.6, 19.6], [23.3, -19.6], [43.6, -19.6]]) k.lampe(u, w, 8);
}
/** Kart d'environ 200 triangles, avant vers −z, posé en y = 0. Sans couleur propre à la carrosserie : elle vient de l'instance. */
let kartSeul: THREE.BufferGeometry | null = null, kartMonte: THREE.BufferGeometry | null = null;
function geoKart(pilote: boolean): THREE.BufferGeometry {
  const deja = pilote ? kartMonte : kartSeul; if (deja) return deja;
  const a = new Atelier(), N = 0x1a1b1e; a.boite([0.62, 0.07, 1.5], [0, 0.11, 0], 0x5a5f66).boite([1.12, 0.17, 0.24], [0, 0.17, -0.86], BLANC).boite([0.2, 0.2, 0.86], [0.55, 0.18, 0.02], BLANC).boite([0.2, 0.2, 0.86], [-0.55, 0.18, 0.02], BLANC).boite([1.1, 0.16, 0.14], [0, 0.2, 0.92], N).boite([0.3, 0.3, 0.32], [0.36, 0.3, 0.52], 0x33363b);
  a.boite([0.36, 0.34, 0.06], [0, 0.36, -0.5], BLANC, [-0.5, 0, 0]).boite([0.42, 0.44, 0.09], [0, 0.38, 0.42], N, [-0.3, 0, 0]).boite([0.4, 0.06, 0.42], [0, 0.2, 0.16], N);
  for (const [x, z, r, l] of [[0.52, -0.55, 0.13, 0.14], [-0.52, -0.55, 0.13, 0.14], [0.56, 0.6, 0.145, 0.2], [-0.56, 0.6, 0.145, 0.2]]) a.rouleau(r, l, [x, r, z], N, 9);
  if (pilote) { a.boite([0.38, 0.46, 0.26], [0, 0.56, 0.26], 0x2a3140, [-0.22, 0, 0]).ajouter(new THREE.IcosahedronGeometry(0.17, 1), BLANC, new THREE.Matrix4().makeTranslation(0, 0.93, 0.27)).boite([0.24, 0.09, 0.06], [0, 0.94, 0.12], N); for (const s of [-1, 1]) a.boite([0.1, 0.1, 0.5], [s * 0.2, 0.55, -0.08], 0x2a3140, [0.25, s * -0.25, 0]).boite([0.13, 0.12, 0.62], [s * 0.13, 0.28, -0.22], 0x2a3140, [0.12, 0, 0]); }
  const g = a.geometrie(); if (pilote) kartMonte = g; else kartSeul = g; return g;
}

/** Karts qui tournent : un seul appel de dessin, des positions lues dans une table. Rien ne se calcule quand le joueur est loin. */
export class Karts {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  static readonly NB = 5; static readonly VUE = 190;
  readonly groupe = new THREE.Group(); readonly maille: THREE.InstancedMesh; private f: Fond; private T: { x: number; y: number; z: number; t: number; dx: number; dy: number; dz: number }[]; private tour: number; private M = new THREE.Matrix4(); private av = new THREE.Vector3(); private dr = new THREE.Vector3(); private ha = new THREE.Vector3(); private i: number[] = [];
  constructor(f: Fond, carte: Carte) {
    const { pts, tour } = tracerKarting(1); this.f = f; this.tour = tour; this.T = pts.map((p) => { const q = pointFond(f, p.u, p.w), v = pointFond(f, p.u + p.du, p.w + p.dw), y = carte.hauteurSol(q.x, q.z); return { ...q, y: y + 0.055, t: p.t, dx: v.x - q.x, dy: carte.hauteurSol(v.x, v.z) - y, dz: v.z - q.z }; });
    this.maille = new THREE.InstancedMesh(geoKart(true), MAT, Karts.NB); this.maille.castShadow = true; this.maille.frustumCulled = false; [ROUGE, JAUNE, 0x2b6cb0, 0x3f9d5f, 0xf08a3c].forEach((c, i) => { this.maille.setColorAt(i, new THREE.Color(c)); this.i.push(0); });
    // Deux karts sans pilote sous l'auvent du stand
    const repos = new THREE.InstancedMesh(geoKart(false), MAT, 2); repos.castShadow = true; [[31.6, -11.2, 0xd8d8d2], [33.4, -10.9, 0x7a4fa3]].forEach(([u, w, c], i) => { const q = pointFond(f, u, w); repos.setMatrixAt(i, this.M.makeRotationY(-f.l.cap + 0.4).setPosition(q.x, carte.hauteurSol(q.x, q.z) + 0.03, q.z)); repos.setColorAt(i, new THREE.Color(c)); });
    this.groupe.add(this.maille, repos);
  }
  /** `temps` : horloge du monde (s), arrêtée avec lui. */
  suivre(x: number, z: number, temps: number) {
    const pres = this.groupe.visible = Math.hypot(this.f.cx - x, this.f.cz - z) < Karts.VUE; if (!pres) return;
    const T = this.T, n = T.length;
    for (let j = 0; j < Karts.NB; j++) {
      // Écarts inégaux entre les karts ; chacun a sa ligne, à quelques décimètres près
      const t = (((temps + [0, 1.3, 4.9, 8.2, 11.6][j]) % this.tour) + this.tour) % this.tour; let i = this.i[j]; for (let k = 0; k < n && !(T[i].t <= t && (i === n - 1 || T[i + 1].t > t)); k++) i = (i + 1) % n; this.i[j] = i;
      const a = T[i], b = T[(i + 1) % n], k = (t - a.t) / ((i === n - 1 ? this.tour : b.t) - a.t), ligne = Math.sin((t / this.tour) * 4 * Math.PI + j * 2) * 0.35 + (j % 2 ? 0.25 : -0.25);
      this.av.set(a.dx + (b.dx - a.dx) * k, a.dy + (b.dy - a.dy) * k, a.dz + (b.dz - a.dz) * k).normalize(); this.dr.set(-this.av.z, 0, this.av.x).normalize(); this.ha.crossVectors(this.dr, this.av);
      this.maille.setMatrixAt(j, this.M.makeBasis(this.dr, this.ha, this.av.clone().negate()).setPosition(a.x + (b.x - a.x) * k + this.dr.x * ligne, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k + this.dr.z * ligne));
    }
    this.maille.instanceMatrix.needsUpdate = true;
  }
}

// --- Un décor par genre
/** Plage sauvage : table de bois, écriteau, piquets, herbes de dune, rochers et bois flotté ; quelques serviettes près de l'eau. */
function plageSauvage(k: Chantier) {
  const HERBE = 0x8a9a52, ROCHE = 0x9a958a, GRIS = 0xa89a86;
  k.au(13.6, 8).b([0.8, 0.08, 1.9], 13.6, 0.76, 8, BOIS).b([0.14, 0.76, 1.5], 13.6, 0.38, 8, 0x6b4a2e); for (const s of [-1, 1]) k.b([0.32, 0.07, 1.9], 13.6 + s * 0.8, 0.46, 8, BOIS).b([0.08, 0.46, 1.4], 13.6 + s * 0.8, 0.23, 8, 0x6b4a2e);
  k.au(11, 1.4).enseigne("a", 11, 1.4, 0.9, 3.2, 0.8, k.f.l.nom, 0x6b4a2e, 0xf3ead2, "plage"); for (const w of [0, 2.8]) k.t([11.1, -0.2, w], [11.1, 1.7, w], 0.07, BOIS, 0.07, 5);
  k.cloture(10.7, -10, 10.7, -4.4, 0.7, BOIS, 0).cloture(10.7, -1.8, 10.7, -0.2, 0.7, BOIS, 0);
  for (let i = 0; i < 26; i++) { const r = (n: number) => { const v = Math.sin(i * 12.9 + n * 78.2) * 43758.5; return v - Math.floor(v); }, u = 12 + r(1) * 21, w = (r(2) < 0.5 ? -1 : 1) * (6 + r(3) * 13.5); if (Math.hypot(u - 13.6, w - 8) < 2.4) continue; k.au(u, w); for (let j = 0; j < 5; j++) k.cone(0.12, 0.7 + r(4) * 0.5, u + Math.cos(j * 1.3) * 0.4, -0.1, w + Math.sin(j * 1.3) * 0.35, HERBE, 4); }
  for (const [u, w, r] of [[24, -14, 1.3], [26, -15.4, 0.8], [30.6, 16.4, 1.5], [28.4, 17.6, 0.9], [19, 18.6, 0.7]]) k.au(u, w).boule(r, u, r * 0.25, w, ROCHE, [1.25, 0.75, 1], 0);
  k.au(28, 5.4).t([27.2, 0.15, 3.6], [28.6, 0.3, 7.2], 0.2, GRIS, 0.12, 6).t([28, 0.2, 5.6], [29, 0.7, 5.9], 0.09, GRIS, 0.04, 5);
  const C = [ROUGE, JAUNE, BLEU, 0xe07b2a, 0x1ba3b5, 0xd98aa0];
  for (const c of coinsDePlage(k.f.l as LieuTaxi, k.f.x0 + 34)) { const u = c.u - k.f.x0, w = (c.w - k.f.z0) * k.f.m; if (c.sorte === "parasol") k.toile(u - 0.9, w, C[c.teinte]); k.serviette(u, w - 0.75, C[(c.teinte + 2) % 6]).serviette(u, w + 0.75, C[(c.teinte + 3) % 6]); }
}
const BATIR: Partial<Record<GenreLieu, (k: Chantier) => void | Etapes>> = {
  supermarche: (k) => {
    const R: Rect = [26, 43.5, -18.5, 9], nom = k.f.l.nom.replace(/^Supermarché (du |de la |de l'|de |des )?/, "").toUpperCase();
    k.mur(R, 6.4, 0xe6e4dc).terrasse(R, 6.4, 0xc2562a);
    // Façade vitrée, entrée en avancée, long bandeau
    for (let i = 0; i < 9; i++) k.vitre("a", 26, -16.6 + i * 2.9, 0.35, 2.6, 2.6, i % 3 === 1 ? 0xb7d8df : VITRE, 0.06, METAL);
    k.b([1.3, 0.9, 27.3], 25.5, 3.75, -4.75, 0xc2562a).b([1.34, 0.1, 27.4], 25.5, 3.28, -4.75, BLANC); k.b([2.2, 5.2, 7.2], 25.1, 2.6, -4, 0xf1efe8).b([2.4, 0.3, 7.5], 25.1, 5.3, -4, 0xc2562a);
    k.vitre("a", 24, -4, 0.1, 5.2, 2.9, 0xcfe6ea, 0.05, METAL); for (const w of [-5.3, -4, -2.7]) k.plaque("a", 24, w, 0.1, 0.07, 2.9, METAL, 0.07);
    k.enseigne("a", 24, -4, 3.55, 6.4, 1.35, nom, 0xc2562a, 0xffffff, "supermarche"); k.enseigne("a", 26, -14, 4.75, 7.4, 1.2, tr("Supermarché"), 0xf3f1ea, 0xc2562a); k.enseigne("g", -18.5, 34, 3.9, 9, 1.7, nom, 0xc2562a, 0xffffff, "supermarche");
    // Affiches, quai de livraison, groupes froids en toiture
    for (const [w, c] of [[4.4, JAUNE], [6.6, 0x7ab648]] as const) k.plaque("a", 26, w, 0.5, 1.6, 2.2, c, 0.09).boule(0.45, 25.86, 1.8, w, c === JAUNE ? ROUGE : BLANC, [0.1, 1, 1], 1);
    k.b([5, 3.4, 0.2], 36, 1.75, 9.05, 0x6d747c).b([5.6, 0.2, 1.4], 36, 3.7, 9.6, METAL); for (const [u, w] of [[31, -12], [38, -9], [35, 2]]) k.b([2.4, 1.2, 1.8], u, 7.2, w, GRIS).t([u, 7.8, w], [u, 7.95, w], 0.6, METAL, 0.6, 10);
    // Abri à chariots sur une place du parking
    k.au(15, -4.25); for (const u of [12.9, 17.1]) for (const w of [-5.3, -3.2]) k.t([u, 0, w], [u, 2.2, w], 0.045, METAL, 0.045, 5); k.b([4.7, 0.09, 2.5], 15, 2.25, -4.25, 0xc2562a, [0, 0, 0.04]).b([4.2, 0.05, 0.05], 15, 0.9, -5.3, GRIS).b([4.2, 0.05, 0.05], 15, 0.9, -3.2, GRIS);
    for (const w of [-4.75, -3.75]) for (let i = 0; i < 6; i++) { const u = 13.6 + i * 0.42; k.b([0.8, 0.05, 0.52], u, 0.55, w, GRIS).b([0.03, 0.4, 0.52], u + 0.4, 0.76, w, GRIS).b([0.05, 0.05, 0.56], u - 0.45, 1.0, w, ROUGE); for (const s of [-1, 1]) k.b([0.8, 0.36, 0.03], u, 0.76, w + s * 0.26, GRIS); }
    // Totem au bord de la route, rangs d'arbres
    k.au(0.8, 8.4).b([0.4, 6.4, 0.4], 0.8, 3.2, 8.4, METAL).enseigne("g", 8.4, 0.8, 4.4, 2.8, 2, nom, 0xc2562a, 0xffffff, undefined, 0.3).enseigne("d", 8.4, 0.8, 4.4, 2.8, 2, nom, 0xc2562a, 0xffffff, undefined, 0.3);
    k.haie(0.1, 0.7, -18.6, 7, 0.7); for (const w of [-18.4, -10.6, -0.6]) k.arbre(18.6, w === -18.4 ? -18.5 : w + 0.1, 0.8); for (const [u, w] of [[9.2, -18.4], [9.2, 8.4], [21, 8.6]]) k.lampe(u, w, 6);
    for (let i = 0; i < 6; i++) k.peint(19.2, 22.8, -6.3 + i * 0.95, -5.8 + i * 0.95);
  },
  gare: (k) => {
    const A: Rect = [12.4, 20.4, -7, 5];
    for (const [w0, w1] of [[-18, -7], [5, 16]]) { const R: Rect = [13, 19.8, w0, w1]; k.mur(R, 4.6, CREME).toit(R, 4.6, 1.9, "w", ARDOISE, CREME, 0.45).fenetres("a", 13, w0 + 0.6, w1 - 0.6, 1.1, 4, 1.2, 2.1).fenetres("r", 19.8, w0 + 0.6, w1 - 0.6, 1.1, 4, 1.2, 2.1); k.b([0.1, 0.3, w1 - w0], 12.95, 4.2, (w0 + w1) / 2, PIERRE); }
    // Grand hall : trois arches vitrées
    k.mur(A, 7.8, CREME).toit(A, 7.8, 2.8, "w", ARDOISE, CREME, 0.6).b([0.2, 0.4, 12.2], 12.35, 7.4, -1, PIERRE);
    for (const w of [-4.6, -1, 2.6]) for (const [f, u] of [["a", 12.4], ["r", 20.4]] as const) { k.vitre(f, u, w, 0.1, 2.4, 4.3, 0xa8cbd6, 0.06, PIERRE); k.a.ajouter(new THREE.CircleGeometry(1.2, 12, 0, Math.PI).rotateY(f === "a" ? -Math.PI / 2 : Math.PI / 2), 0x86a9b5, new THREE.Matrix4().makeTranslation(k.f.x0 + u + (f === "a" ? -0.06 : 0.06), k.y + 4.4, k.f.z0 + k.f.m * w)); k.plaque(f, u, w, 0.1, 0.09, 4.3, METAL, 0.08).plaque(f, u, w, 2.6, 2.4, 0.09, METAL, 0.08); }
    k.enseigne("a", 12.4, -1, 5.95, 9.4, 1.1, k.f.l.nom, 0x3a4a9c, 0xffffff, "gare", 0.2);
    // Tour de l'horloge
    const T: Rect = [11.2, 14.8, -10.4, -6.8]; k.mur(T, 13.4, 0xe2d6bd).b([4.1, 0.4, 4.1], 13, 10.2, -8.6, PIERRE).b([4.2, 0.5, 4.2], 13, 13.5, -8.6, PIERRE); k.cone(2.95, 3.6, 13, 13.7, -8.6, ARDOISE, 4, Math.PI / 4).t([13, 17.2, -8.6], [13, 18.4, -8.6], 0.05, JAUNE);
    for (const f of ["a", "g", "d"] as const) { const lon = f === "a", au = lon ? 11.2 : f === "g" ? -10.4 : -6.8, s = f === "d" ? 1 : -1, u = lon ? 11.1 : 13, w = lon ? -8.6 : au + s * 0.1; if (lon) k.t([11.24, 11.9, -8.6], [11.08, 11.9, -8.6], 1.15, SOMBRE, 1.15, 20).t([11.1, 11.9, -8.6], [11.04, 11.9, -8.6], 1.0, BLANC, 1.0, 20).b([0.04, 0.75, 0.09], 11.02, 12.2, -8.6, SOMBRE).b([0.04, 0.09, 0.55], 11.02, 11.9, -8.35, ROUGE); else k.t([13, 11.9, w - s * 0.06], [13, 11.9, w + s * 0.06], 1.0, BLANC, 1.0, 16).b([0.09, 0.75, 0.04], u, 12.2, w + s * 0.08, SOMBRE).b([0.55, 0.09, 0.04], 13.2, 11.9, w + s * 0.08, ROUGE); }
    k.fenetres("a", 11.2, -10.2, -7, 6.2, 1, 0.9, 2.2);
    // Marquise d'entrée et du quai
    k.y = k.sol(11.4, -1); k.b([2.4, 0.12, 12], 11.3, 5.2, -1, METAL); for (const w of [-6.6, 4.6]) k.t([10.3, 0, w], [10.3, 5.2, w], 0.08, METAL);
    k.y = k.sol(22.6, 0); for (const w of [-15, -7.5, 0, 7.5, 15]) k.t([22.9, 0, w], [22.9, 4.1, w], 0.1, 0x35557d); k.b([4.6, 0.14, 33], 22.8, 4.2, 0, 0x55606c).b([4.7, 0.3, 33.1], 22.8, 4.05, 0, 0x35557d);
    for (const w of [-10.5, 10.5]) k.banc(21.6, w).enseigne("r", 22.8, w * 0.35, 3.0, 2.6, 0.6, k.f.l.nom.replace(/^Gare (de |du |d')?/, ""), 0x3a4a9c);
    k.peint(24.2, 24.45, -20, 20, JAUNE);
    // Voie, butoirs et rame
    for (let w = -19.4; w <= 19.5; w += 1.3) k.au(27.2, w).b([2.5, 0.14, 0.26], 27.2, 0.02, w, 0x5b4a3a); k.au(27.2, 0); for (const u of [26.48, 27.92]) for (let w = -16; w <= 16; w += 8) k.y = k.sol(u, w), k.b([0.08, 0.18, 8], u, 0.14, w, 0x8b8f94);
    for (const w of [-19.4, 19.4]) k.au(27.2, w).b([2.3, 0.35, 0.3], 27.2, 1.0, w, ROUGE).b([0.2, 1.1, 0.7], 26.5, 0.5, w, METAL).b([0.2, 1.1, 0.7], 27.9, 0.5, w, METAL);
    for (const c of [-1, 1]) {
      const w = c * 8.05; k.au(27.2, w).b([2.8, 2.5, 15.6], 27.2, 2.3, w, BLANC).b([2.5, 0.5, 15.4], 27.2, 3.75, w, 0xd5d9dc).b([2.82, 0.42, 15.62], 27.2, 1.2, w, 0x2b6cb0).b([2.4, 0.6, 14.6], 27.2, 0.72, w, SOMBRE).b([2.5, 1.2, 0.1], 27.2, 2.6, w + c * 7.8, SOMBRE);
      for (const f of ["a", "r"] as const) { const u = f === "a" ? 25.8 : 28.6; for (let i = 0; i < 6; i++) k.vitre(f, u, w - 5.9 + i * 2.36, 2.1, 1.7, 0.95, 0x4d6874, 0.03, -1); for (const q of [-4.72, 4.72]) k.plaque(f, u, w + q, 0.95, 0.6, 2.4, JAUNE, 0.035); }
      for (const q of [-5.6, -3.6, 3.6, 5.6]) for (const u of [26.45, 27.95]) k.t([u - 0.06, 0.55, w + q], [u + 0.06, 0.55, w + q], 0.42, 0x2a2c30, 0.42, 10);
    }
    k.cloture(30.55, -20, 30.55, 20, 1.5, 0x5d7a55, 0);
    // Parvis : bacs, bancs, arbres, aubette des taxis
    for (const w of [-17, -5.6, 3.6]) k.arbre(4.4, w, 0.85); k.banc(8.4, -10.4).banc(8.4, 5.6); for (const w of [-3.4, 1.4]) k.lampe(2.2, w, 4.2);
    k.peint(0.6, 11.4, 15.55, 15.7); k.enseigne("a", 11.2, 17.9, 2.2, 1.8, 0.6, "TAXI", 0xf2b632, 0x1b2027).au(11.3, 17.9).b([0.1, 2.9, 0.1], 11.3, 1.4, 17.9, METAL);
  },
  hopital: (k) => {
    const R: Rect = [23.5, 35.5, -19, 7.5], U: Rect = [23.5, 33, 7.5, 18.5];
    k.mur(R, 13.6, 0xeef0ee).terrasse(R, 13.6, 0xcfd4d6); for (let e = 0; e < 4; e++) { if (e) k.b([12.2, 0.3, 26.7], 29.5, e * 3.4, -5.75, 0x1d6fb8); k.fenetres("a", 23.5, -18.4, e ? 7 : -10.4, 0.95 + e * 3.4, e ? 10 : 3, 1.7, 1.5); k.fenetres("g", -19, 24, 35, 0.95 + e * 3.4, 4, 1.7, 1.5); if (e) k.fenetres("d", 7.5, 24, 35, 0.95 + e * 3.4, 4, 1.7, 1.5); k.fenetres("r", 35.5, -18.4, 7, 0.95 + e * 3.4, 6, 1.7, 1.5); }
    // Hall vitré et auvent
    k.vitre("a", 23.5, -4, 0.1, 8.4, 2.8, 0xbfe0e6, 0.06, METAL); for (const w of [-6.8, -4, -1.2]) k.plaque("a", 23.5, w, 0.1, 0.09, 2.8, METAL, 0.09); k.b([4.6, 0.25, 11], 21.4, 3.3, -4, 0x1d6fb8); for (const w of [-9, 1]) k.t([19.6, -0.2, w], [19.6, 3.2, w], 0.13, BLANC);
    k.enseigne("a", 23.5, -4, 11.0, 11.5, 1.5, k.f.l.nom, 0x1d6fb8, 0xffffff, "hopital", 0.2).enseigne("g", -19, 29.5, 11, 5, 1.5, "H", 0x1d6fb8);
    // Hélisurface sur le toit
    k.t([29.5, 13.9, -12], [29.5, 14.35, -12], 5, 0x5a6067, 5, 24).b([3.6, 0.04, 0.6], 29.5, 14.38, -13.3, BLANC).b([3.6, 0.04, 0.6], 29.5, 14.38, -10.7, BLANC).b([0.6, 0.04, 2.2], 29.5, 14.38, -12, BLANC).b([4, 2.2, 5], 31, 14.6, 1, BETON);
    // Urgences
    k.mur(U, 4.4, 0xe3e6e4).terrasse(U, 4.4, ROUGE).fenetres("d", 18.5, 24.4, 32.4, 1.2, 3, 1.6, 1.5).vitre("a", 23.5, 13, 0.1, 4.6, 2.7, 0xbfe0e6, 0.06, METAL).plaque("a", 23.5, 13, 0.1, 0.09, 2.7, METAL, 0.09).enseigne("a", 23.5, 13, 3.15, 7.6, 1, tr("Urgences").toUpperCase(), ROUGE, 0xffffff, undefined, 0.25);
    k.b([3.4, 0.2, 6.6], 22, 3.0, 13, ROUGE); for (const w of [10, 16]) k.y = k.sol(20.7, w), k.t([20.7, -0.2, w], [20.7, 3.1, w], 0.1, BLANC);
    k.haie(0.1, 0.7, -19.6, 5.6, 0.7); for (const w of [-19.2, 6.6]) k.lampe(9, w, 6).arbre(18.4, w === 6.6 ? 7 : -19, 0.85); k.banc(22.8, -13).banc(22.8, 4.6); for (let i = 0; i < 6; i++) k.peint(17.6, 20.2, -6.5 + i * 0.95, -6 + i * 0.95);
  },
  medecin: (k) => {
    const R: Rect = [11.6, 20, -8.5, 8.5]; k.mur(R, 3.7, 0xf0ebe0).terrasse(R, 3.7, 0x2a93a8, 0.35); k.b([5.6, 2.4, 7], 16.6, 4.9, -4.4, 0xb98a5a).b([5.9, 0.25, 7.3], 16.6, 6.2, -4.4, BETON);
    k.fenetres("a", 11.6, -8, -3.6, 1.1, 2, 1.4, 1.5).fenetres("a", 13.8, -7.6, -1.2, 4.4, 3, 1.2, 1.2).fenetres("a", 11.6, 0.8, 8, 1.1, 3, 1.5, 1.5).fenetres("g", -8.5, 12.4, 19.4, 1.1, 3, 1.3, 1.4).fenetres("d", 8.5, 12.4, 19.4, 1.1, 3, 1.3, 1.4);
    k.vitre("a", 11.6, -1.7, 0.1, 2.2, 2.5, 0xbfe0e6, 0.06, METAL).plaque("a", 11.6, -1.7, 0.1, 0.07, 2.5, METAL, 0.08).b([1.5, 0.14, 3.4], 10.9, 2.85, -1.7, 0x2a93a8); k.enseigne("a", 11.6, 4.4, 2.85, 6.8, 0.7, k.f.l.nom, 0x2a93a8, 0xffffff, "medecin");
    k.b([0.16, 0.36, 1.1], 11.45, 5.0, -8, 0x2a93a8).b([0.16, 1.1, 0.36], 11.45, 5.0, -8, 0x2a93a8); k.banc(11.1, 2.6).haie(0.1, 0.7, -9.3, 1.4, 0.7).haie(12, 20, -9.4, -8.9, 1.1).arbre(3, -8.9, 0.8).lampe(1.6, 9.1, 4.5);
  },
  pharmacie: (k) => {
    const R: Rect = [11.6, 20, -8.5, 8.5]; k.mur(R, 4.2, 0xf4f2ec).toit(R, 4.2, 2, "w", 0x6b7077, 0xf4f2ec, 0.5);
    for (let i = 0; i < 5; i++) k.vitre("a", 11.6, -7 + i * 2.9 + (i > 1 ? 0.9 : 0), 0.4, 2.5, 2.3, VITRE, 0.06, 0x1f9d4d); k.b([0.9, 0.12, 16.6], 11.2, 2.95, 0, 0x1f9d4d); k.vitre("a", 11.6, -1.35, 0.1, 1.5, 2.6, 0xcfe6ea, 0.08, METAL);
    k.enseigne("a", 11.6, 0.6, 3.15, 11, 0.85, k.f.l.nom, 0x1f9d4d, 0xffffff, "pharmacie"); k.fenetres("g", -8.5, 12.4, 19.4, 1.2, 2, 1.3, 1.3).fenetres("d", 8.5, 12.4, 19.4, 1.2, 2, 1.3, 1.3);
    // Croix en drapeau, éclairée la nuit
    k.b([0.9, 0.09, 0.09], 11.2, 4.6, -8.2, METAL); for (const [a, b] of [[1.5, 0.5], [0.5, 1.5]]) k.b([a, b, 0.2], 10.4, 4.6, -8.2, 0x1f9d4d); for (const f of ["g", "d"] as const) for (const [a, b] of [[1.3, 0.3], [0.3, 1.3]]) k.vitre(f, f === "g" ? -8.3 : -8.1, 10.4, 4.6 - b / 2, a, b, 0x5be08a, 0.02, -1);
    k.haie(0.1, 0.7, -9.3, 1.4, 0.6).arbre(3, -8.9, 0.8).lampe(1.6, 9.1, 4.5); for (const w of [-4.4, 3.4]) k.au(10.6, w).b([0.6, 0.5, 0.6], 10.9, 0.25, w, 0x8c5a3c).boule(0.42, 10.9, 0.8, w, VERT);
  },
  hotel: (k) => {
    const R: Rect = [15.5, 27.5, -16, 9]; k.mur(R, 13.2, 0xf1e6d2).terrasse(R, 13.2, 0x7a4a9a, 0.3).b([11.6, 1.6, 24.4], 21.7, 14, -3.5, 0x6d5a80);
    for (let e = 1; e < 4; e++) { const y = 0.9 + e * 3.25; k.fenetres("a", 15.5, -15.5, 8.5, y, 8, 1.3, 1.9); for (let i = 0; i < 8; i++) { const w = -14 + i * 3; k.b([0.95, 0.12, 2.3], 15.1, y - 0.25, w, BLANC).b([0.06, 0.75, 2.3], 14.65, y + 0.25, w, 0x7a4a9a); } k.fenetres("g", -16, 16, 27, y, 3, 1.3, 1.7).fenetres("d", 9, 16, 27, y, 3, 1.3, 1.7).fenetres("r", 27.5, -15.5, 8.5, y, 7, 1.3, 1.7); }
    k.fenetres("a", 15.5, -15.5, -6.5, 0.7, 3, 2.1, 2.1).fenetres("a", 15.5, 0.5, 8.5, 0.7, 3, 2, 2.1).vitre("a", 15.5, -3, 0.1, 3.6, 2.7, 0xf0dcae, 0.06, 0xd8b04a).plaque("a", 15.5, -3, 0.1, 0.09, 2.7, 0xd8b04a, 0.09);
    // Marquise, tapis rouge, bagages
    k.y = k.sol(13.6, -3); k.b([4.4, 0.3, 6.4], 13.3, 3.25, -3, 0x7a4a9a).b([4.5, 0.1, 6.5], 13.3, 3.08, -3, 0xd8b04a); for (const w of [-5.8, -0.2]) k.t([11.5, 0, w], [11.5, 3.2, w], 0.1, 0xd8b04a, 0.1, 10); k.peint(11.4, 15.5, -4, -2, 0xa8232f, 0.04);
    k.enseigne("a", 15.5, -3, 11.6, 12, 1.35, k.f.l.nom, 0x7a4a9a, 0xffe9b8, "hotel", 0.2).enseigne("g", -16, 21.5, 11.6, 7, 1.2, k.f.l.nom, 0x7a4a9a, 0xffe9b8);
    // Parterre devant l'entrée
    k.au(4.4, 2.2).b([4.4, 0.5, 8.5], 4.4, 0.1, 2.25, PIERRE).b([4.0, 0.12, 8.1], 4.4, 0.4, 2.25, VERT); for (let i = 0; i < 12; i++) k.boule(0.36, 3.1 + (i % 3) * 1.3, 0.55, -1.1 + Math.floor(i / 3) * 2.2, [0xd98aa0, 0xe9c04a, 0x9483bd][i % 3], [1, 0.7, 1], 0);
    // Piscine, transats et parasols sur la terrasse de bois
    k.au(22.4, 14).b([8.4, 0.3, 4], 22.4, 0.02, 14, BLANC).b([7.8, 0.06, 3.4], 22.4, 0.16, 14, 0x36b3cf); k.parasol(16.4, 12.6, JAUNE).parasol(16.4, 15.4, BLANC); for (const w of [11.8, 13.4, 14.7, 16.1]) k.au(15.3, w).b([1.7, 0.1, 0.6], 15.2, 0.35, w, BLANC).b([0.7, 0.1, 0.6], 16.2, 0.6, w, BLANC, [0, 0, 0.6]); k.cloture(28.3, 9.6, 28.3, 16.8, 1.1, BLANC, 0.6).haie(13.2, 28.2, 16.7, 17.2, 1.1);
    k.arbre(1.3, -16.4, 0.9).arbre(9.6, -16.3, 0.9).lampe(1.4, 8.6, 5);
  },
  restaurant: (k) => {
    const R: Rect = [14.6, 23.5, -12.5, 6]; k.mur(R, 5.6, 0xeadbc0, 0x9a8d78).toit(R, 5.6, 3.2, "w", TUILE, 0xeadbc0, 0.6);
    for (const y of [2.75, 5.45]) k.b([0.12, 0.2, 18.5], 14.55, y, -3.25, 0x6b4a2e); for (const w of [-12.4, -7.8, -3.2, 1.4, 5.9]) k.b([0.12, 5.6, 0.2], 14.55, 2.8, w, 0x6b4a2e);
    k.fenetres("a", 14.6, -12.2, 5.8, 3.4, 4, 1.1, 1.3, 0xb23a48).fenetres("a", 14.6, -12.2, -3.4, 0.9, 2, 2, 1.5).fenetres("a", 14.6, 1.6, 5.8, 0.9, 1, 2, 1.5).fenetres("g", -12.5, 15.4, 22.8, 0.9, 2, 1.3, 1.5).fenetres("d", 6, 15.4, 22.8, 0.9, 2, 1.3, 1.5).fenetres("d", 6, 15.4, 22.8, 3.4, 2, 1.1, 1.3);
    k.vitre("a", 14.6, -0.9, 0.05, 1.5, 2.3, 0xf0dcae, 0.08, 0x6b4a2e).enseigne("a", 14.6, -3.2, 2.5, 7.2, 0.8, k.f.l.nom, 0xb23a48, 0xffe9b8, "restaurant", 0.2); k.b([1, 2.4, 1], 20.6, 8.6, -9.6, 0x9a8d78).b([1.2, 0.2, 1.2], 20.6, 9.9, -9.6, TUILE);
    [-11.2, -8.4, -5.6, 1.4, 4.4].forEach((w, i) => { k.table(12.4, w, BLANC, i % 2 ? 0xb23a48 : BOIS); k.parasol(12.4, w, i % 2 ? 0xe9dfc6 : 0xb23a48, 2.4, 1.35); });
    for (const w of [-13.6, 6.6]) k.haie(10.4, 14.5, w - 0.25, w + 0.25, 0.8); for (const w of [-9.8, -3.6, -0.3]) k.au(10.5, w).b([0.5, 0.45, 1.4], 10.5, 0.2, w, 0x8c5a3c).boule(0.36, 10.5, 0.6, w - 0.35, 0xd98aa0, [1, 0.8, 1], 0).boule(0.36, 10.5, 0.6, w + 0.35, VERT, [1, 0.8, 1], 0);
    for (const [u, w, e] of [[13, 12.6, 1.2], [19, 11.4, 1], [23, 13, 1.25], [1.2, -13.2, 1]]) k.arbre(u, w, e); k.lampe(1.4, 5.6, 4.2); k.banc(16, 9.6, false);
  },
  plage: (k) => {
    if (k.f.l.sauvage) return plageSauvage(k);
    // Buvette à toit de palme, cabines rayées, poste de secours
    const R: Rect = [12, 16, -19, -11.5]; k.mur(R, 3.6, 0x1ba3b5, BOIS).toit(R, 3.6, 1.5, "w", 0xc9a45c, 0x1ba3b5, 0.8).b([0.9, 0.12, 6.4], 11.7, 1.1, -15.2, BOIS).vitre("a", 12, -15.2, 1.2, 5.8, 1.2, 0xf0dcae, 0.05, BLANC).enseigne("a", 12, -15.2, 2.5, 6, 0.6, k.f.l.nom, 0xf2b632, 0x1b2027); for (const w of [-17.6, -15.2, -12.8]) k.au(10.9, w).t([10.9, 0, w], [10.9, 0.75, w], 0.05, METAL).t([10.9, 0.75, w], [10.9, 0.83, w], 0.2, BOIS, 0.2, 8);
    [ROUGE, BLEU, 0x4fa04a, JAUNE, 0xe07b2a].forEach((c, i) => { const w0 = 7.05 + i * 2.32, Q: Rect = [12.1, 13.9, w0, w0 + 2]; k.mur(Q, 2.2, BLANC, 0).toit(Q, 2.2, 0.8, "u", c, BLANC, 0.2); for (let j = 0; j < 4; j++) k.plaque("a", 12.1, w0 + 0.25 + j * 0.5, 0, 0.25, 2.2, c, 0.02).plaque("r", 13.9, w0 + 0.25 + j * 0.5, 0, 0.25, 2.2, c, 0.02); k.plaque("r", 13.9, w0 + 1, 0.05, 0.8, 1.9, 0xd8b98a, 0.04); });
    k.au(25.5, -7); for (const s of [-1, 1]) for (const t of [-1, 1]) k.t([25.5 + s * 0.65, -0.1, -7 + t * 0.65], [25.5 + s * 0.45, 2.2, -7 + t * 0.45], 0.06, BLANC, 0.06, 5); k.b([1.4, 0.12, 1.4], 25.5, 2.2, -7, BOIS).b([1.2, 0.9, 0.1], 25.5, 2.7, -7.6, ROUGE).b([0.1, 0.9, 1.2], 24.95, 2.7, -7, ROUGE).b([1.7, 0.1, 1.7], 25.5, 4, -7, ROUGE).t([24.9, 2.2, -7.6], [24.9, 4, -7.6], 0.05, BLANC).t([26.1, 2.2, -6.4], [26.1, 4, -6.4], 0.05, BLANC).drapeau(26.6, -8.2, [0x4fa04a], 5);
    // Parasols, serviettes, château de sable
    const C = [ROUGE, JAUNE, BLEU, 0xe07b2a, 0x1ba3b5, 0xd98aa0]; [[17.6, -7.4], [21, -14.4], [22.2, 1.4], [18.6, 2.2], [27.8, -13], [28.2, 3], [21.4, -18], [30.6, -7.6], [17.6, 17.4], [31.6, 17.8]].forEach(([u, w], i) => { k.toile(u, w, C[i % 6]); for (const s of i % 3 ? [-1, 1] : [1]) k.serviette(u + 0.5, w + s * 0.95, C[(i + 2 + s) % 6]); });
    k.au(24, 4.4).cone(0.7, 0.55, 24, -0.05, 4.4, 0xcbb27c, 9); for (const s of [-1, 1]) k.t([24 + s * 0.55, 0, 4.4], [24 + s * 0.55, 0.5, 4.4], 0.17, 0xcbb27c, 0.15, 7);
    // Filet de volley
    for (const w of [8.4, 16.4]) k.au(24.4, w).t([24.4, -0.2, w], [24.4, 2.5, w], 0.06, 0x35557d); k.b([0.03, 0.9, 7.9], 24.4, 1.95, 12.4, 0xdfe3e6).b([0.05, 0.07, 7.9], 24.4, 2.42, 12.4, JAUNE).boule(0.16, 26, 0.12, 13.6, JAUNE); for (const w of [8, 16.8]) k.peint(19.4, 29.4, w, w + 0.1, BLEU); for (const u of [19.4, 29.4]) k.peint(u, u + 0.1, 8, 16.8, BLEU);
    k.cloture(10.7, -11, 10.7, -4.4, 0.8, BOIS, 0).cloture(10.7, -1.8, 10.7, 6.6, 0.8, BOIS, 0); for (const [u, w] of [[11.4, 19.6], [33, -19.4]]) for (let i = 0; i < 5; i++) k.au(u, w).cone(0.12, 1, u + Math.cos(i * 1.3) * 0.4, -0.1, w - 0.3 + Math.sin(i * 1.3) * 0.3, 0x8a9a52, 4);
    // Jusqu'à l'eau : parasols rayés, transats, serviettes, châteaux de sable, et deux barques au large
    const l = k.f.l as LieuTaxi, A = l.anse; if (!A) return;
    for (const c of coinsDePlage(l, k.f.x0 + 34)) {
      const u = c.u - k.f.x0, w = (c.w - k.f.z0) * k.f.m, m = k.f.m, t = C[c.teinte];
      if (c.sorte === "transats") { k.toile(u - 0.3, w, t); for (const s of [-1, 1]) k.transat(u, w + s * 0.85, t); }
      else if (c.sorte === "chateau") k.chateau(u, w).serviette(u - 1.6, w + 1.7 * m, t);
      else { if (c.sorte === "parasol") k.toile(u - 0.9, w, t); k.serviette(u, w - 0.75, C[(c.teinte + 2) % 6]).serviette(u, w + 0.75, C[(c.teinte + 3) % 6]); }
    }
    const bord = A.eau - k.f.x0; for (const [du, w, c] of A.lagune ? [[26, 18, ROUGE]] : [[46, -30, BLEU], [58, 26, ROUGE]]) k.barque(bord + du, w, c, A.niveau);
  },
  panorama: (k) => {
    k.cloture(20.5, -11, 20.5, 5, 1.1, BOIS, 0).cloture(10.6, -10.9, 20.4, -10.9, 1.1, BOIS, 0);
    for (const w of [-7.6, -1.4]) { k.au(19.2, w).t([19.2, 0, w], [19.2, 1.15, w], 0.08, METAL).boule(0.14, 19.2, 1.2, w, METAL).t([18.8, 1.22, w], [19.7, 1.36, w], 0.1, 0x2f6fb0, 0.15, 10); }
    k.au(18.6, -4.8).t([18.2, 0, -5.6], [18.2, 0.85, -5.6], 0.2, 0x9a958a).t([18.2, 0.85, -5.6], [18.2, 0.95, -5.6], 0.75, PIERRE, 0.75, 16).b([0.9, 0.02, 0.08], 18.2, 0.97, -5.6, ROUGE, [0, 0.6, 0]);
    // Abri de bois et panneau de lecture
    k.au(14.6, -7.5); for (const u of [12.4, 16.8]) for (const w of [-9.8, -5.2]) k.t([u, -0.1, w], [u, 2.7, w], 0.1, 0x6b4a2e, 0.1, 6); k.toit([12.2, 17, -10, -5], 2.7, 1.3, "u", 0x6b4a2e, BOIS, 0.5).banc(14.6, -9.4, false).table(14.6, -7.2); k.enseigne("a", 10.9, 1.2, 0.9, 3.4, 0.9, k.f.l.nom, 0x3f7d4a, 0xffffff, "panorama"); for (const w of [-0.3, 2.7]) k.b([0.1, 1.8, 0.1], 11, 0.9, w, 0x6b4a2e);
    for (const w of [8, 11.6]) { k.au(14, w).b([0.8, 0.08, 1.9], 14, 0.76, w, BOIS).b([0.14, 0.76, 1.5], 14, 0.38, w, 0x6b4a2e); for (const s of [-1, 1]) k.b([0.32, 0.07, 1.9], 14 + s * 0.8, 0.46, w, BOIS).b([0.08, 0.46, 1.4], 14 + s * 0.8, 0.23, w, 0x6b4a2e); }
    k.arbre(18.4, 7.4, 1.1).arbre(17.6, 12.6, 1.3).arbre(11.4, 13.4, 0.9); for (const [u, w, r] of [[19.6, 9.8, 0.7], [12, 6, 0.45], [0.8, 4.6, 0.55]]) k.au(u, w).boule(r, u, r * 0.3, w, 0x9a958a, [1.2, 0.8, 1], 0); for (let i = 0; i < 5; i++) k.au(10.1, -12.4 + i * 2.5).b([0.22, 0.24, 1.9], 10.1, 0.12, -12.4 + i * 2.5, BOIS);
  },
  refuge: (k) => {
    const R: Rect = [11.6, 20, -10, 2]; k.mur(R, 2.7, 0x8c8478, 0x79726a).b([8.5, 2.6, 12.1], 15.8, 4, -4, 0x9c6f45).toit(R, 5.2, 3.6, "u", 0x5b4334, 0x9c6f45, 1);
    k.fenetres("a", 11.55, -9.6, 1.6, 3.6, 4, 1, 1.2, ROUGE).fenetres("a", 11.6, -9.6, -5, 0.9, 2, 1.2, 1.2).fenetres("a", 11.6, -1.4, 1.6, 0.9, 1, 1.2, 1.2).vitre("a", 11.55, -4, 6.1, 1.2, 1.1).vitre("a", 11.6, -3.2, 0.05, 1.3, 2.1, 0xf0dcae, 0.08, 0x5b4334).fenetres("g", -10, 12.6, 19, 3.6, 2, 1, 1.1).fenetres("d", 2, 12.6, 19, 3.6, 2, 1, 1.1);
    // Balcon, cheminée de pierre, enseigne
    k.b([1.1, 0.14, 11.6], 11.1, 2.95, -4, 0x6b4a2e).b([0.08, 0.1, 11.6], 10.6, 3.9, -4, 0x6b4a2e); for (let i = 0; i < 20; i++) k.b([0.05, 0.85, 0.14], 10.6, 3.45, -9.6 + i * 0.59, 0x9c6f45); for (const w of [-9.6, 1.6]) k.b([0.18, 3, 0.18], 10.6, 1.4, w, 0x6b4a2e); k.b([1.1, 4.4, 1.1], 17.4, 7.2, -7, 0x8c8478).b([1.3, 0.2, 1.3], 17.4, 9.4, -7, 0x5b4334); k.enseigne("a", 10.55, -4, 3.1, 5, 0.62, k.f.l.nom, 0x5b3a22, 0xffe9b8, "refuge", 0.08);
    // Tas de bois sous appentis, table, skis, sapins, drapeau
    k.au(13.1, 6.9); for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) k.t([12.6, 0.2 + r * 0.3, 4.8 + i * 0.52 + (r % 2) * 0.2], [13.6, 0.2 + r * 0.3, 4.8 + i * 0.52 + (r % 2) * 0.2], 0.16, r % 2 ? BOIS : 0x7d5532, 0.16, 5); for (const w of [4.5, 9.3]) k.b([0.12, 2.3, 0.12], 12.5, 1.1, w, 0x6b4a2e).b([0.12, 2.7, 0.12], 13.7, 1.3, w, 0x6b4a2e); k.b([1.9, 0.1, 5.4], 13.1, 2.4, 6.9, 0x5b4334, [0, 0, 0.25]);
    k.table(10.2, -5.8, BOIS, BOIS).parasol(10.2, -5.8, ROUGE, 2.3, 1.2); for (const [u, w, e] of [[18, 9.6, 1.2], [20.2, 5.4, 0.9], [2, -11, 1]]) { k.au(u, w).t([u, -0.2, w], [u, 1, w], 0.16 * e, 0x5b4334, 0.12 * e, 6); for (let i = 0; i < 3; i++) k.cone((1.7 - i * 0.42) * e, 2.1 * e, u, (0.8 + i * 1.25) * e, w, [0x2f5d38, 0x356640, 0x3b7048][i], 7); } k.drapeau(9.2, 3.6, [BLEU, BLANC, ROUGE], 6);
  },
  phare: (k) => {
    // Maison du gardien et mât de signaux : le phare lui-même est déjà sur le cap
    const R: Rect = [11.4, 18.8, -10, 1]; k.mur(R, 3.4, 0xf4efe2, 0x8f8a80).toit(R, 3.4, 2.5, "w", 0xb8322c, 0xf4efe2, 0.5).fenetres("a", 11.4, -9.7, -5.3, 1.1, 2, 1.1, 1.3, 0x2f5f9c).fenetres("a", 11.4, -2.9, 0.7, 1.1, 1, 1.1, 1.3, 0x2f5f9c).fenetres("g", -10, 12, 18.2, 1.1, 2, 1.1, 1.3).fenetres("d", 1, 12, 18.2, 1.1, 2, 1.1, 1.3).vitre("a", 11.4, -4, 0.05, 1.1, 2.1, 0x2f5f9c, 0.06, BLANC); k.b([1, 1.9, 1], 16.6, 5.8, -7.6, 0xf4efe2).b([1.2, 0.18, 1.2], 16.6, 6.8, -7.6, 0xb8322c); k.enseigne("a", 11.4, -4, 2.28, 4.6, 0.6, k.f.l.nom, 0xb8322c, 0xffffff, "phare");
    // Lanterne de l'ancien feu, exposée sur un socle
    k.au(15, 7.6).b([3.2, 0.5, 3.2], 15, 0.2, 7.6, 0x8f8a80).t([15, 0.4, 7.6], [15, 1.3, 7.6], 1.1, BLANC, 1.1, 14).t([15, 1.3, 7.6], [15, 1.4, 7.6], 1.35, SOMBRE, 1.35, 14).t([15, 2.95, 7.6], [15, 3.05, 7.6], 1.2, SOMBRE, 1.2, 14).cone(1.3, 1, 15, 3.0, 7.6, 0xb8322c, 14).t([15, 1.5, 7.6], [15, 2.8, 7.6], 0.42, 0xffe9a0, 0.42, 10); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; k.t([15 + Math.cos(a) * 1.05, 1.4, 7.6 + Math.sin(a) * 1.05], [15 + Math.cos(a) * 1.05, 3, 7.6 + Math.sin(a) * 1.05], 0.05, SOMBRE, 0.05, 4); }
    k.au(19.6, 3.4).t([19.6, -0.2, 3.4], [19.6, 10, 3.4], 0.12, BLANC, 0.07).t([19.6, 7, 1.4], [19.6, 7, 5.4], 0.06, BLANC); [ROUGE, JAUNE, BLEU, BLANC, ROUGE].forEach((c, i) => k.b([0.03, 0.55, 0.75], 19.6, 6.3 - i * 0.75, 4.7, c)); [BLEU, JAUNE, ROUGE].forEach((c, i) => k.b([0.03, 0.55, 0.75], 19.6, 6.3 - i * 0.75, 2.1, c));
    k.cloture(9.7, -11.8, 9.7, -5, 0.7, BLANC, 0.35).cloture(9.7, -3, 9.7, 1.6, 0.7, BLANC, 0.35).banc(11.2, 9, true).haie(11.4, 19, -11.9, -11.4, 0.7); for (const [w, c] of [[-9, 0xd98aa0], [-7.6, 0x9483bd], [-1.2, 0xd98aa0], [0.2, JAUNE]] as const) k.au(10.7, w).boule(0.42, 10.7, 0.25, w, c, [1, 0.8, 1], 0);
  },
  port: (k) => {
    const R: Rect = [12.6, 21, -18.5, -4]; k.mur(R, 5, 0xe9eef0).terrasse(R, 5, 0x1f4e79, 0.4).b([5, 2.4, 6], 17.2, 6.3, -8, 0xe9eef0).b([5.6, 0.25, 6.6], 17.2, 7.6, -8, 0x1f4e79).vitre("a", 14.7, -8, 5.7, 5.4, 1.4, 0xa8cbd6, 0.05, METAL).vitre("g", -11, 17.2, 5.7, 4.2, 1.4, 0xa8cbd6, 0.05, METAL).vitre("d", -5, 17.2, 5.7, 4.2, 1.4, 0xa8cbd6, 0.05, METAL);
    for (let i = 0; i < 5; i++) k.vitre("a", 12.6, -17 + i * 2.85, 0.3, 2.4, 2.5, i === 3 ? 0xcfe6ea : VITRE, 0.06, 0x1f4e79); k.enseigne("a", 12.6, -11.2, 3.35, 12.4, 1.1, k.f.l.nom, 0x1f4e79, 0xffffff, "port", 0.2).fenetres("g", -18.5, 13.4, 20.4, 1.2, 3, 1.4, 1.5).b([1.5, 0.15, 14.6], 11.9, 3.1, -11.2, 0x1f4e79);
    // Conteneurs empilés
    [[7.5, 0, 0x2b6cb0], [7.5, 2.55, 0xc8602d]].forEach(([w, y, c], i) => { k.au(17.1, 7.5).b([6.1, 2.5, 2.44], 17.1, 1.27 + y, w - 1.24, c).b([6.1, 2.5, 2.44], 17.1, 1.27 + y, w + 1.24, i ? 0xd8d2c2 : 0x8f3f2f); for (let j = 0; j < 10; j++) for (const s of [-1, 1]) k.b([0.12, 2.2, 0.06], 14.4 + j * 0.6, 1.27 + y, w + s * 2.48, SOMBRE); });
    // Bateaux à sec sur leurs bers
    [[-16, 0xf3f1ea, 0x1f4e79, 1], [-8, 0xc8372d, BLANC, 0], [0, 0x2f6f8f, JAUNE, 1]].forEach(([w, c, d, voile]) => {
      k.au(28.8, w as number); const g = new THREE.BufferGeometry(), P: number[] = [], S = [[-3.8, 0.02, 0.35], [-2.6, 0.75, 0.16], [-0.6, 1.25, 0.03], [1.6, 1.3, 0], [3.6, 1.05, 0.06]];
      const v = (i: number, y: 0 | 1, s: number): P3 => { const [u, l, r] = S[i]; return [k.f.x0 + 28.8 + u, k.y + (y ? 2.3 + r : 0.75 + r * 2), k.f.z0 + k.f.m * ((w as number) + s * l * (y ? 1 : 0.12))]; };
      const tri = (a: P3, b: P3, q: P3, dehors: P3) => { const A = new THREE.Vector3(...a), n = new THREE.Vector3(...b).sub(A).cross(new THREE.Vector3(...q).sub(A)); P.push(...(n.dot(new THREE.Vector3(...dehors)) > 0 ? [...a, ...b, ...q] : [...a, ...q, ...b])); };
      for (let i = 0; i < 4; i++) { for (const s of [-1, 1]) { const n: P3 = [0, -0.2, s * k.f.m]; tri(v(i, 0, s), v(i + 1, 0, s), v(i + 1, 1, s), n); tri(v(i, 0, s), v(i + 1, 1, s), v(i, 1, s), n); } tri(v(i, 1, -1), v(i + 1, 1, -1), v(i + 1, 1, 1), [0, 1, 0]); tri(v(i, 1, -1), v(i + 1, 1, 1), v(i, 1, 1), [0, 1, 0]); }
      tri(v(4, 0, -1), v(4, 0, 1), v(4, 1, 1), [1, 0, 0]); tri(v(4, 0, -1), v(4, 1, 1), v(4, 1, -1), [1, 0, 0]);
      g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); k.a.ajouter(g, c as number);
      k.b([2.6, 0.9, 1.5], 29.4, 2.75, w as number, BLANC).b([2.62, 0.35, 1.52], 29.3, 2.85, w as number, NUIT).b([3.0, 0.1, 1.7], 29.4, 3.25, w as number, d as number); if (voile) k.t([28, 2.3, w as number], [28, 9.6, w as number], 0.07, GRIS, 0.05).t([28, 3.6, w as number], [31.6, 3.5, w as number], 0.1, d as number);
      for (const u of [26.8, 30.8]) { k.b([0.25, 0.2, 2.8], u, 0.1, w as number, 0x35557d); for (const s of [-1, 1]) k.t([u, 0.1, (w as number) + s * 1.3], [u, 1.7, (w as number) + s * 0.95], 0.08, 0x35557d, 0.08, 5); }
    });
    // Portique de levage et bittes
    for (const w of [11.8, 18.4]) k.au(28.5, w).b([10, 0.7, 0.7], 28.5, 0.6, w, JAUNE).b([0.5, 6.4, 0.5], 24.6, 3.6, w, JAUNE).b([0.5, 6.4, 0.5], 32.4, 3.6, w, JAUNE).b([8.4, 0.6, 0.6], 28.5, 6.9, w, JAUNE); for (const u of [24.6, 32.4]) k.b([0.6, 0.7, 7.2], u, 6.9, 15.1, JAUNE); for (const w of [13, 17]) k.t([28.5, 6.6, w], [28.5, 2.6, w], 0.03, SOMBRE, 0.03, 4); k.b([1.2, 0.8, 1.2], 24.6, 7.6, 12, BLANC);
    for (const w of [-18, -11, -4, 3]) k.au(34.3, w).t([34.3, 0, w], [34.3, 0.5, w], 0.2, SOMBRE).t([34.3, 0.5, w], [34.3, 0.62, w], 0.3, SOMBRE); k.lampe(22.4, 2.8, 7).lampe(1, 8.4, 6).drapeau(10, 2.2, [BLEU, BLANC, ROUGE], 7);
  },
  ecole: (k) => {
    const R: Rect = [22, 31, -17, 13]; k.mur(R, 6.8, 0xf3e3bd).terrasse(R, 6.8, 0xd08a12, 0.4); const C = [ROUGE, JAUNE, BLEU, 0x4fa04a, 0xe07b2a, 0x7a4a9a];
    for (const y of [0.9, 4.2]) { k.fenetres("a", 22, -16.6, y > 2 ? 12.6 : -7.6, y, y > 2 ? 9 : 3, 2, 1.6); if (y < 2) k.fenetres("a", 22, -0.6, 12.6, y, 4, 2, 1.6); k.fenetres("r", 31, -16.6, 12.6, y, 8, 2, 1.6).fenetres("g", -17, 22.6, 30.4, y, 2, 2, 1.6).fenetres("d", 13, 22.6, 30.4, y, 2, 2, 1.6); }
    for (let i = 0; i < 10; i++) k.b([0.12, 1.1, 2.9], 21.97, 3.3, -15.6 + i * 3, C[i % 6]); k.b([0.8, 7.6, 5.4], 21.8, 3.8, -4, 0xd08a12).vitre("a", 21.4, -4, 0.05, 3.4, 2.6, 0xcfe6ea, 0.06, BLANC).plaque("a", 21.4, -4, 0.05, 0.08, 2.6, BLANC, 0.09).t([21.42, 6.4, -4], [21.3, 6.4, -4], 0.75, BLANC, 0.75, 16).b([0.05, 0.5, 0.07], 21.27, 6.6, -4, SOMBRE).b([0.05, 0.07, 0.4], 21.27, 6.4, -3.85, SOMBRE);
    k.enseigne("a", 21.4, -4, 3.4, 5, 1.1, k.f.l.nom, 0xd08a12, 0xffffff, "ecole");
    // Grille de la cour en crayons, portail
    for (const [a, b] of [[-17.9, -6], [-2.3, 17.9]]) { k.cloture(10.55, a, 10.55, b, 1.2, 0x5b6f86, 0); for (let w = a + 0.5, i = 0; w < b; w += 0.75, i++) k.au(10.55, w).t([10.55, 0, w], [10.55, 1.25, w], 0.1, C[i % 6], 0.1, 5).cone(0.1, 0.22, 10.55, 1.25, w, 0xe8c79a, 5); }
    // Toboggan, marelle, panier, arbres
    k.au(17.2, 9.8); for (const u of [15.4, 16.6]) for (const w of [9, 10.6]) k.t([u, -0.1, w], [u, 3, w], 0.07, BLEU, 0.07, 5); k.b([1.4, 0.12, 1.8], 16, 1.6, 9.8, JAUNE).cone(1.4, 0.9, 16, 3, 9.8, ROUGE, 4, Math.PI / 4).b([2.9, 0.08, 0.9], 17.9, 0.85, 9.8, ROUGE, [0, 0, -0.55]); for (const s of [-1, 1]) k.b([2.9, 0.22, 0.07], 17.9, 0.98, 9.8 + s * 0.46, JAUNE, [0, 0, -0.55]); for (let i = 0; i < 4; i++) k.b([0.08, 0.06, 0.9], 15.2, 0.35 + i * 0.38, 9.8, METAL);
    for (let i = 0; i < 8; i++) for (const s of i % 3 === 2 ? [-0.35, 0.35] : [0]) k.peint(12.2 + i * 0.75, 12.86 + i * 0.75, 4.2 + s, 4.86 + s, C[(i + (s > 0 ? 1 : 0)) % 6]);
    k.au(12, -16.6).t([12, -0.1, -16.6], [12, 3, -16.6], 0.08, METAL).b([1.4, 1, 0.08], 12, 3.2, -16.4, BLANC).b([0.6, 0.45, 0.02], 12, 3.05, -16.35, ROUGE); k.a.ajouter(new THREE.TorusGeometry(0.24, 0.025, 5, 12).rotateX(Math.PI / 2), 0xe07b2a, new THREE.Matrix4().makeTranslation(k.f.x0 + 12, k.y + 2.8, k.f.z0 + k.f.m * -16.08));
    k.arbre(19.4, -14.8, 1.1).arbre(13, 16.6, 1).banc(20.8, -12.6).banc(20.8, 3); k.peint(11.4, 20.4, -13.05, -12.95, JAUNE).peint(11.4, 20.4, -6.05, -5.95, JAUNE); k.drapeau(21, -0.4, [BLEU, BLANC, ROUGE], 7.6);
  },
  cinema: (k) => {
    const R: Rect = [15.4, 27, -15, 8.6]; k.mur(R, 9.6, 0x5a2036).terrasse(R, 9.6, 0x3b1424); for (let i = 0; i < 9; i++) k.b([0.35, 9.4, 0.35], 15.3, 4.7, -14.8 + i * 2.9, 0x8a1f3d);
    k.b([3.2, 1.7, 15], 14, 4.6, -3.2, 0x8a1f3d).b([3.3, 0.12, 15.1], 14, 3.7, -3.2, 0xd8b04a).b([3.3, 0.12, 15.1], 14, 5.48, -3.2, 0xd8b04a).enseigne("a", 12.4, -3.2, 3.95, 13.6, 1.3, k.f.l.nom, 0xfff3cf, 0x8a1f3d, "cinema");
    // Ampoules de la marquise, allumées la nuit
    for (let i = 0; i < 26; i++) for (const y of [3.75, 5.36]) k.vitre("a", 12.35, -10.4 + i * 0.576, y, 0.13, 0.13, 0xffe07a, 0.03, -1);
    k.vitre("a", 15.4, -3.2, 0.1, 9.4, 3.1, 0xf0dcae, 0.2, 0xd8b04a); for (let i = 0; i < 5; i++) k.plaque("a", 15.4, -7 + i * 1.9, 0.1, 0.09, 3.1, 0xd8b04a, 0.24);
    [[-13.2, 0x1f4e79, JAUNE], [-10.4, 0xe07b2a, SOMBRE], [4, 0x3d6b52, ROUGE], [6.8, 0x7a4a9a, BLANC]].forEach(([w, c, d]) => { k.b([0.14, 3, 2.1], 15.1, 2.2, w, 0xd8b04a).plaque("a", 15.03, w, 0.85, 1.9, 2.7, c, 0.02).boule(0.55, 15, 2.5, w, d, [0.05, 1, 1]).plaque("a", 15.03, w, 1.1, 1.4, 0.22, BLANC, 0.03); });
    // Grande étoile et lame verticale
    k.b([1.6, 7.6, 0.5], 14.6, 7.4, 8.2, 0xd8b04a).b([1.3, 7.2, 0.54], 14.6, 7.4, 8.2, 0x8a1f3d); for (let i = 0; i < 5; i++) for (const f of ["g", "d"] as const) k.vitre(f, f === "g" ? 7.93 : 8.47, 14.6, 4.4 + i * 1.35, 0.8, 0.8, 0xffe07a, 0.02, -1);
    for (const w of [-14, 7.4]) k.arbre(12.4, w, 0.85); k.lampe(1.3, 6.4, 5.5).lampe(1.3, -15.4, 5.5); for (const w of [-12, 5]) k.banc(11.6, w - 0.4, true);
  },
  stade: function* (k) {
    // Tribune dos à la route : haut mur de façade à l'enseigne, gradins qui descendent vers le karting, toit en porte-à-faux, public
    yield; const G0 = 13, W = 26, wc = -4; k.mur([G0, 20.6, -17, 9], 1.1, 0xa7adb3); const yb = k.y;
    yield; for (let i = 0; i < 6; i++) { const u1 = 20.6 - i * 1.15; k.b([u1 - G0, 0.55, W - 0.1], (u1 + G0) / 2, 1.1 + i * 0.55 + 0.27, wc, i % 2 ? 0x9da3ab : 0xb3b8be); for (let q = 0; q < 7; q++) if (q !== 3) k.b([0.42, 0.36, 3.1], u1 - 0.72, 1.83 + i * 0.55, -15.1 + q * 3.7, (q + i) % 3 ? [ROUGE, 0x2b6cb0][q % 2] : BLANC); }
    yield; for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) k.b([0.58, 0.28, 1.1], 20.2 - i * 1.15 - j * 0.5, 1.2 + i * 0.55 + j * 0.28, wc, 0xd8dbdf); // escalier central
    yield; for (let i = 0; i < 16; i++) { const n = (i * 7 + 3) % 6, w = -15.8 + ((i * 53) % 236) / 10, u = 19.75 - n * 1.15, c = [ROUGE, JAUNE, BLEU, BLANC, 0x3f7d5f, 0xd98aa0][i % 6]; if (Math.abs(w - wc) < 1.2) continue; k.b([0.34, 0.62, 0.44], u, 2.3 + n * 0.55, w, c).b([0.5, 0.16, 0.38], u + 0.28, 2.04 + n * 0.55, w, 0x2f3b52).b([0.14, 0.46, 0.34], u + 0.5, 1.78 + n * 0.55, w, 0x2f3b52).boule(0.15, u + 0.02, 2.8 + n * 0.55, w, [0xe0b08c, 0x8d5a3c, 0xf0c8a4][i % 3], [1, 1.15, 1], 0); }
    yield; k.b([0.35, 9.4, W], G0 + 0.17, 4.7, wc, 0xe4e6e8).b([0.42, 1.5, W + 0.06], G0 + 0.17, 0.75, wc, 0x2b2f38).b([0.4, 0.5, W + 0.1], G0 + 0.17, 5.6, wc, ROUGE);
    yield; for (const w of [-16.6, -8.3, 0.3, 8.6]) k.b([0.4, 9.3, 0.4], G0 + 0.4, 4.65, w, 0x2b2f38).b([8.6, 0.32, 0.26], G0 + 4.3, 9.5, w, 0x2b2f38, [0, 0, 0.07]).b([0.14, 4.4, 0.14], G0 + 2.2, 7.85, w, 0x2b2f38, [0, 0, -0.9]);
    yield; k.b([9.4, 0.2, W + 1], G0 + 4.4, 9.85, wc, BLANC, [0, 0, 0.07]).b([0.26, 0.75, W + 1], G0 + 9.0, 10.15, wc, ROUGE);
    yield; k.enseigne("a", G0, wc, 6.6, 15, 1.35, k.f.l.nom, 0x2b2f38, 0xffffff, "stade"); for (const w of [-14, -4, 6]) k.vitre("a", G0, w, 0.05, 2.2, 2.3, SOMBRE, 0.05, METAL); for (const w of [-10.5, -7.5, -0.5, 2.5]) k.vitre("a", G0, w, 2.9, 2.2, 1.5, VITRE, 0.05, METAL);
    // Guichet du karting au passage, drapeaux à damier
    yield; const G: Rect = [13.4, 15.8, 14.4, 17.8]; k.mur(G, 2.8, ROUGE).terrasse(G, 2.8, BLANC, 0.3).vitre("a", 13.4, 16.1, 1.1, 2.4, 1.1, 0xf0dcae, 0.05, BLANC).enseigne("a", 13.1, 16.1, 3.1, 3.2, 0.7, "KARTING", 0x2b2f38, 0xffe9b8, undefined, 0.12);
    yield; for (const [u, w] of [[12, -20.4], [21.7, 12.4], [1, 12.2]]) { k.au(u, w).t([u, -0.2, w], [u, 7, w], 0.06, GRIS); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) k.plaque("a", u, w + 0.25 + i * 0.32, 5.6 + j * 0.32, 0.32, 0.32, (i + j) % 2 ? SOMBRE : BLANC, 0.02).plaque("r", u, w + 0.25 + i * 0.32, 5.6 + j * 0.32, 0.32, 0.32, (i + j) % 2 ? SOMBRE : BLANC, 0.02); }
    yield* karting(k); yield; k.y = yb; k.haie(0.1, 0.7, -20.6, 11, 0.6).lampe(8.8, -20.6, 7).lampe(8.8, 12.4, 7);
  },
  mairie: (k) => {
    const R: Rect = [14, 25, -13, 7]; k.mur(R, 8.4, 0xeadfc6, PIERRE).b([11.5, 0.5, 20.6], 19.5, 8.4, -3, PIERRE).b([10.4, 2.4, 19.4], 19.5, 9.8, -3, ARDOISE).b([8.6, 0.8, 17.4], 19.5, 11.3, -3, ARDOISE);
    for (const y of [1.2, 5]) k.fenetres("a", 14, -12.6, -6.8, y, 3, 1.2, 2.2).fenetres("a", 14, 0.8, 6.6, y, 3, 1.2, 2.2).fenetres("g", -13, 14.8, 24.4, y, 4, 1.2, 2.2).fenetres("d", 7, 14.8, 24.4, y, 4, 1.2, 2.2).fenetres("r", 25, -12.4, 6.4, y, 7, 1.2, 2.2);
    // Avant-corps à colonnes, fronton, perron
    k.b([1.2, 8.6, 7.4], 13.6, 4.3, -3, 0xf1e8d4).b([1.9, 0.6, 8], 13.3, 8.4, -3, PIERRE).toit([12.4, 14.6, -7, 1], 8.7, 1.9, "u", ARDOISE, 0xf1e8d4, 0.2); for (const w of [-6.2, -4.3, -1.7, 0.2]) k.t([12.7, 0.3, w], [12.7, 8.1, w], 0.28, 0xf4ecd9, 0.24, 10); k.vitre("a", 13, -3, 0.2, 1.9, 3.2, 0x35557d, 0.05, PIERRE).vitre("a", 13, -3, 4.8, 1.7, 2.2);
    for (let i = 0; i < 3; i++) k.b([1.4 - i * 0.4, 0.5 + i * 0.12, 8.4 - i * 0.5], 12.6 + i * 0.25, -0.15 + i * 0.06, -3, PIERRE); k.enseigne("a", 13, -3, 3.7, 5.2, 0.75, k.f.l.nom, 0x35557d, 0xffe9b8, undefined, 0.1);
    // Clocheton et horloge
    k.b([2.6, 3, 2.6], 15.6, 12.6, -3, 0xf1e8d4).b([3, 0.3, 3], 15.6, 14.2, -3, PIERRE).cone(2, 2.4, 15.6, 14.3, -3, ARDOISE, 4, Math.PI / 4).t([14.34, 12.9, -3], [14.2, 12.9, -3], 0.85, BLANC, 0.85, 16).b([0.05, 0.6, 0.08], 14.17, 13.1, -3, SOMBRE).b([0.05, 0.08, 0.45], 14.17, 12.9, -2.8, SOMBRE);
    [[BLEU, BLANC, ROUGE], [BLEU, JAUNE], [0x3f7d5f, BLANC]].forEach((c, i) => k.drapeau(10.4, [1.6, 4.4, -9.4][i], c, 7));
    // Parterres et fontaine de la place
    for (const w of [-9.7, 3.7]) { k.au(6.8, w).b([4.4, 0.55, 4.6], 6.8, 0.1, w, PIERRE).b([4, 0.12, 4.2], 6.8, 0.42, w, VERT); for (let i = 0; i < 9; i++) k.boule(0.4, 5.6 + (i % 3) * 1.2, 0.55, w - 1.3 + Math.floor(i / 3) * 1.3, [ROUGE, JAUNE, 0xd98aa0][(i + (i / 3 | 0)) % 3], [1, 0.6, 1], 0); }
    for (const w of [-14.2, 7]) k.arbre(3, w, 0.9); k.lampe(2, -5.4, 4.2).lampe(2, -0.6, 4.2).banc(10.6, -11.4).banc(10.6, -7);
  },
  quartier: (k) => {
    // Quatre pavillons autour d'une impasse ; portes tournées vers elle
    const M: [Rect, number, number, number, 1 | -1][] = [[[4, 12, -16, -7], 0xf0e2c8, TUILE, 0x4f7a5a, 1], [[4, 12, 7, 16], 0xe3d8d0, ARDOISE, 0x2f5f9c, -1], [[21.6, 30.4, -18, -9], 0xefe9dc, ARDOISE, 0xb23a48, 1], [[21.6, 30.4, 9, 18], 0xf0d9b8, TUILE, 0x6b4a2e, -1]];
    M.forEach(([R, c, toit, volets, s], i) => {
      const [u0, u1, w0, w1] = R, f: Face = s > 0 ? "d" : "g", au = s > 0 ? w1 : w0, etage = i % 2 === 0, h = etage ? 5.4 : 3;
      k.mur(R, h, c).toit(R, h, 2.6, "u", toit, c, 0.5).vitre(f, au, (u0 + u1) / 2, 0.05, 1.05, 2.15, volets, 0.06, BLANC).fenetres(f, au, u0 + 0.2, (u0 + u1) / 2 - 0.7, 1, 1, 1.2, 1.3, volets).fenetres(f, au, (u0 + u1) / 2 + 0.7, u1 - 0.2, 1, 1, 1.2, 1.3, volets).fenetres("a", u0, w0 + 0.4, w1 - 0.4, 1, 2, 1.3, 1.3, volets).fenetres("r", u1, w0 + 0.4, w1 - 0.4, 1, 2, 1.3, 1.3, volets); if (etage) k.fenetres(f, au, u0 + 0.3, u1 - 0.3, 3.5, 3, 1.1, 1.3, volets).fenetres("a", u0, w0 + 0.4, w1 - 0.4, 3.5, 2, 1.2, 1.3, volets);
      k.b([1.9, 0.12, 1.3], (u0 + u1) / 2, 2.45, au + s * 0.65, toit).b([0.8, 1.7, 0.8], u1 - 1.8, h + 2.2, (w0 + w1) / 2 - s * 1.6, 0x9a7258); k.y = k.sol((u0 + u1) / 2, au + s * 0.8); k.b([1.6, 0.16, 1.2], (u0 + u1) / 2, 0.06, au + s * 0.6, PIERRE);
      k.boule(0.45, u0 + 0.8, 0.3, au + s * 0.6, i % 2 ? 0xd98aa0 : 0x9483bd, [1, 0.8, 1], 0).boule(0.4, u1 - 0.8, 0.3, au + s * 0.6, VERT, [1, 0.9, 1], 0);
    });
    k.haie(0.4, 1, -18.6, -4, 0.8).haie(0.4, 1, 4.8, 18.6, 0.8).haie(1.2, 16, -18.8, -18.2, 1.1).haie(1.2, 16, 18.2, 18.8, 1.1); for (const [u, w, e] of [[2.6, -14, 1], [2.6, 14.6, 1.1], [17.6, -15.6, 1.2], [17.8, 15.4, 0.9], [28.6, 0, 1.3]]) k.arbre(u, w, e);
    for (const [u, w] of [[12.4, -3.6], [16.2, 3.6], [19.8, -7.4], [19.8, 7.4]]) k.au(u, w).b([0.1, 1, 0.1], u, 0.5, w, METAL).b([0.45, 0.3, 0.25], u, 1.1, w, [ROUGE, JAUNE, BLEU, VERT][Math.abs(Math.round(u + w)) % 4]);
    k.lampe(3, 3.6, 4.5).lampe(19, -6.9, 4.5); k.enseigne("a", 0.6, -5, 1.25, 3.6, 0.7, k.f.l.nom, 0x5c7a3a, 0xffffff, "quartier", 0.1).au(27.6, -6).b([0.1, 1.9, 0.1], 27.6, 0.9, -7.4, BOIS).b([0.1, 1.9, 0.1], 27.6, 0.9, -4.6, BOIS).b([0.1, 0.1, 2.9], 27.6, 1.85, -6, BOIS); for (const w of [-6.5, -5.5]) k.t([27.6, 1.85, w], [27.6, 0.5, w], 0.015, GRIS, 0.015, 4); k.b([0.35, 0.06, 1.1], 27.6, 0.5, -6, ROUGE);
  },
  bureaux: (k) => {
    const R: Rect = [17, 30, -13, 5]; k.mur(R, 21.6, 0x55677a).terrasse(R, 21.6, 0x3f4a58);
    // Mur rideau : bandes vitrées et montants
    for (let e = 0; e < 6; e++) { const y = 0.5 + e * 3.55 + (e ? 0.2 : -0.35); for (const [f, au, a, b, n] of [["a", 17, -13, 5, 6], ["r", 30, -13, 5, 6], ["g", -13, 17, 30, 4], ["d", 5, 17, 30, 4]] as const) { const l = (b - a) / n; for (let i = 0; i < n; i++) k.vitre(f, au, a + l * (i + 0.5), y, l - 0.14, 2.75, (i * 5 + e * 3) % 7 < 2 ? 0xb9dbe6 : (i + e) % 3 ? 0x86b3c6 : 0x9cc4d3, 0.05, 0x4d5a6b); } }
    k.b([4.4, 0.3, 8], 15, 3.7, -4, 0x4d5a6b); for (const w of [-7.6, -0.4]) k.t([13.2, -0.2, w], [13.2, 3.7, w], 0.12, BLANC, 0.12, 10); k.enseigne("a", 13, -4, 4.0, 8.4, 0.95, k.f.l.nom, 0x4d5a6b, 0xffffff, "bureaux").b([5, 2.2, 6], 24, 23, -4, 0x6d7a88).b([1.2, 1.4, 1.2], 21, 22.8, 2, GRIS);
    k.plaque("a", 17, -4, 0, 0.12, 3, BLANC, 0.1);
    // Abri à vélos, bacs, pelouse
    k.au(14, -12.7); for (const u of [12.5, 15.5]) k.t([u, -0.1, -14.4], [u, 2.2, -14.4], 0.05, METAL).t([u, -0.1, -11], [u, 2.2, -11], 0.05, METAL); k.b([3.5, 0.08, 4], 14, 2.25, -12.7, 0x4d5a6b); [ROUGE, BLEU, VERT, JAUNE, BLANC].forEach((c, i) => { const w = -14.1 + i * 0.7; for (const u of [13.5, 14.6]) k.t([u, 0.34, w - 0.02], [u, 0.34, w + 0.02], 0.33, SOMBRE, 0.33, 10); k.t([13.5, 0.34, w], [13.7, 0.85, w], 0.03, c, 0.03, 4).t([13.7, 0.75, w], [14.3, 0.75, w], 0.03, c, 0.03, 4).t([14.3, 0.85, w], [14.1, 0.34, w], 0.03, c, 0.03, 4).t([14.1, 0.34, w], [14.6, 0.34, w], 0.03, c, 0.03, 4).b([0.05, 0.05, 0.45], 13.7, 0.92, w, SOMBRE); });
    for (const w of [-9.6, 3.4, 7.6]) k.au(13.4, w).b([1.3, 0.6, 1.3], 13.4, 0.28, w, 0x6d7a88).boule(0.7, 13.4, 1.05, w, VERT); k.banc(16.4, -10).banc(16.4, 3.8); k.lampe(1.3, 7.8, 5.5).lampe(1.3, -15.6, 5.5); k.haie(17, 30, 6.4, 7, 0.8); for (const u of [19, 24, 29]) k.arbre(u, 8.2, 0.9);
  },
};

/** Façade d'un immeuble voisin habillée : auvents, enseigne, et ce qui dit le genre du lieu. */
function habillerFacade(k: Chantier) {
  const f = k.f, F = f.facade!, G = GENRES[f.l.genre as GenreLieu], z0 = Math.max(F.z0 + 0.4, -14), z1 = Math.min(F.z1 - 0.4, 16), c = (z0 + z1) / 2, L = z1 - z0; k.y = k.sol(-0.4, c);
  if (f.l.genre === "musee") {
    // Portique plaqué : colonnes engagées, architrave, fronton, bannières
    const n = Math.max(4, Math.round(L / 2.7)); for (let i = 0; i <= n; i++) { const w = z0 + (L * i) / n; k.b([0.5, 0.5, 1], -0.2, 0.25, w, PIERRE).t([-0.16, 0.5, w], [-0.16, 5.9, w], 0.3, 0xefe6d0, 0.25, 12).b([0.55, 0.3, 0.9], -0.2, 6, w, PIERRE); }
    k.b([0.9, 0.9, L + 1.2], -0.3, 6.6, c, 0xe2d8c0).enseigne("a", -0.7, c, 6.22, Math.min(L - 1, 11), 0.78, f.l.nom, 0x7b6240, 0xffe9b8, "musee", 0.06).b([1.1, 0.25, L + 1.5], -0.35, 7.15, c, PIERRE);
    k.b([0.5, 0.4, 0.4], -0.1, 7.4, c, PIERRE); for (let i = 0; i < 6; i++) k.b([0.7, 0.36, (L + 1) * (1 - (i + 0.5) / 6)], -0.25, 7.45 + i * 0.36, c, i % 2 ? 0xe9dfc8 : 0xe2d8c0);
    [ROUGE, 0x2f5f8a, 0xb98a2e].forEach((t, i) => { const w = c + (i - 1) * L * 0.3; k.b([0.08, 3.4, 1.3], -0.62, 3.9, w, t).b([0.09, 0.5, 0.9], -0.63, 4.9, w, 0xffe9b8).boule(0.4, -0.64, 3.5, w, 0xffe9b8, [0.1, 1, 1], 1).b([0.12, 0.1, 1.5], -0.62, 5.62, w, 0xd8b04a); });
    return;
  }
  const T = f.l.genre === "marche" ? ROUGE : G.teinte, n = Math.max(2, Math.round(L / 3.4));
  for (let i = 0; i < n; i++) { const w0 = z0 + (L * i) / n, l = L / n; for (let j = 0; j < 6; j++) k.b([1.7, 0.06, l / 6 - 0.01], -0.8, 3.15, w0 + (l * (j + 0.5)) / 6, j % 2 ? BLANC : T, [0, 0, 0.3]).b([0.04, 0.28, l / 6 - 0.01], -1.6, 2.78, w0 + (l * (j + 0.5)) / 6, j % 2 ? BLANC : T); }
  k.enseigne("a", 0, c, 3.75, Math.min(L - 0.5, 12), 1.15, f.l.nom, G.teinte, 0xffffff, f.l.genre as GenreLieu, 0.18);
  for (const w of [z0 + 0.5, z1 - 0.5]) k.b([1.1, 0.08, 0.08], -0.6, 6.2, w, METAL).b([0.9, 1.6, 0.08], -0.65, 5.35, w, G.teinte).b([0.6, 0.6, 0.1], -0.65, 5.4, w, BLANC);
  // Étals garnis au pied de la façade
  f.etals.forEach(([x0, x1, a, b], i) => {
    const u = (x0 + x1) / 2 - f.x0, w = (a + b) / 2; k.y = k.sol(u, w); k.b([x1 - x0 - 0.1, 0.75, b - a - 0.1], u, 0.37, w, BOIS); const C = [ROUGE, 0xe88a2a, 0x7ab648, JAUNE, 0x7b3f8c, 0xd8c9a0];
    for (let q = 0; q < 4; q++) { const z = w - 1.1 + q * 0.74; k.b([1.05, 0.14, 0.66], u, 0.85, z, 0xcaa06a, [0, 0, 0.14]); for (let e = 0; e < 6; e++) k.boule(0.13, u - 0.35 + (e % 3) * 0.34, 0.95 + (e % 3) * 0.045, z - 0.15 + (e > 2 ? 0.3 : 0), C[(i * 2 + q) % 6], [1, 1, 1], 0); }
    k.b([0.4, 0.34, 0.5], u - 0.85, 0.17, w + 1.0, 0xcaa06a).boule(0.2, u - 0.85, 0.4, w + 1.0, C[(i + 3) % 6], [1, 0.8, 1], 0);
  });
}

/** Arche à l'entrée du passage à pied, entre deux maisons : elle annonce le lieu depuis la rue. */
function arche(k: Chantier) {
  const f = k.f, p = f.passage!, u = f.l.bord + 3.3 - f.x0, w = (p.z - f.z0) * f.m, l = p.large + 0.5, relais = estGenreRelais(f.l.genre), teinte = relais ? TEINTE_RELAIS : GENRES[f.l.genre as GenreLieu].teinte; k.y = k.sol(u, w);
  for (const s of [-1, 1]) k.b([0.3, 5.0, 0.3], u, 2.4, w + (s * l) / 2, METAL); k.b([0.34, 0.16, l + 0.3], u, 4.95, w, METAL).enseigne("a", u, w, 3.85, l - 0.4, 0.95, f.l.nom, teinte, 0xffffff, relais ? undefined : f.l.genre as GenreLieu, 0.12);
  for (let x = u + 3.5; x < -2; x += 6) for (const s of [-1, 1]) k.au(x, w + s * (p.large / 2 - 0.35)).b([0.6, 0.5, 0.6], x, 0.24, w + s * (p.large / 2 - 0.35), 0x8c5a3c).boule(0.42, x, 0.85, w + s * (p.large / 2 - 0.35), VERT, [1, 1.2, 1]);
}

export function textureEnseignes(P: readonly Panneau[]): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const t = document.createElement("canvas"); t.width = 768; t.height = 96 * P.length; const c = t.getContext("2d")!; c.textBaseline = "middle"; c.textAlign = "center";
  P.forEach((p, i) => {
    const y = i * 96, e = (p.L / p.H) * (96 / 768); c.fillStyle = p.fond; c.fillRect(0, y, 768, 96); c.save(); c.translate(384, y + 50); c.scale(1 / e, 1); c.fillStyle = p.encre; // les lettres gardent leur allure quelle que soit la forme du panneau
    const large = 768 * e, d = p.picto ? 84 : 0; let q = 66; do c.font = `800 ${q}px system-ui, sans-serif`; while (c.measureText(p.texte).width > large - 36 - d && q-- > 10);
    const l = c.measureText(p.texte).width; if (p.picto) dessinerPicto(c, p.picto, -l / 2 - 4, 0, 68); c.fillText(p.texte, d / 2, 2); c.restore();
  });
  const x = new THREE.CanvasTexture(t); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return x;
}

/** Construit le fond d'un lieu : sol, volumes, vitrages, enseignes. */
export const construireFond = (f: Fond, carte: Carte): THREE.Group => finir(etapesFond(f, carte));
export function* etapesFond(f: Fond, carte: Carte): Etapes<THREE.Group> {
  const k = new Chantier(f, carte), g = new THREE.Group(); g.position.set(f.l.x, k.y0, f.l.z); g.rotation.y = -f.l.cap;
  solsFond(f).forEach(({ r, m }, i) => k.nappe(r, TEINTES[m], i ? 0.004 * i : 0.002));
  if (f.plan) {
    for (const p of f.plan.parcs) if (f.plan.sols[0][1] === "bitume") for (let i = 0; i <= p.n; i++) k.peint(p.u - 2.4, p.u + 2.4, p.w0 + i * 2.5 - 0.05, p.w0 + i * 2.5 + 0.05);
    yield; const parties = (estGenreRelais(f.l.genre) ? BATIR_RELAIS[f.l.genre](k) : BATIR[f.l.genre]?.(k)); if (parties) yield* parties; yield;
    if (f.passage) arche(k);
  } else habillerFacade(k);
  const poser = (geo: THREE.BufferGeometry | null, mat: THREE.Material, ombre: boolean) => { if (!geo) return; const m = new THREE.Mesh(geo, mat); m.castShadow = ombre; m.receiveShadow = true; g.add(m); };
  yield; if (f.plan) { poser(yield* k.s.fondre(), MAT_SOL, false); yield; }
  poser(yield* k.a.fondre(), MAT, true); yield; if (k.verre) poser(yield* k.v.fondre(), MAT_VITRE, false);
  if (k.panneaux.length) {
    const uv: number[] = [], N = k.panneaux.length; k.panneaux.forEach((_, i) => { const v0 = 1 - (i + 0.98) / N, v1 = 1 - (i + 0.02) / N; uv.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1); });
    const e = new THREE.BufferGeometry(); e.setAttribute("position", new THREE.Float32BufferAttribute(k.posPan.flat(), 3)); e.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.add(new THREE.Mesh(e, new THREE.MeshBasicMaterial({ map: textureEnseignes(k.panneaux), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })));
  }
  const b = borneFond(f); if (b) { const m = yield* etapesBorne(b, (x, z) => carte.hauteurSol(x, z)), r = new THREE.Group(), p = localDe(f.l, b.x, b.z); r.position.set(p.x, m.position.y - k.y0, p.z); r.rotation.y = f.l.cap; m.position.set(0, 0, 0); r.add(m); g.add(r); }
  return g;
}

type Lumieres = (THREE.MeshStandardMaterial | THREE.MeshBasicMaterial)[];
/** Un vitrage propre au lieu : la matière commune allumerait toute l'île ensemble. */
function lumieresDe(g: THREE.Group): Lumieres {
  const l: Lumieres = []; g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; if (m.material === MAT_VITRE) l.push((m.material = MAT_VITRE.clone())); else if (m.material instanceof THREE.MeshBasicMaterial) l.push(m.material); }); return l;
}
const VUE = 520, OUBLI = 640;
/** Fonds d'un monde : construits un à la fois, par étapes, le plus proche d'abord, cachés au loin. */
export class DecorFonds {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group(); private faits = new Map<Fond, readonly [THREE.Group, THREE.Group]>(); private carte: Carte; private gares: Gares;
  constructor(carte: Carte, gares: Gares) { this.carte = carte; this.gares = gares; preparer(fondsDe(carte).flatMap((f) => autosFond(f).map((v) => ({ genre: "silhouette", v }) as const))); } // silhouettes demandées d'avance
  private karts = new Map<Fond, Karts>(); private chantier: { f: Fond; etapes: Etapes<THREE.Group> } | null = null;
  /** `temps` : horloge du monde, pour ce qui bouge. */
  suivre(x: number, z: number, temps = 0, tout = false) {
    for (const k of this.karts.values()) k.suivre(x, z, temps);
    let proche: Fond | null = null, dp = VUE;
    for (const f of fondsDe(this.carte)) {
      const d = Math.hypot(f.cx - x, f.cz - z), g = this.faits.get(f);
      if (g) { const v = d < (g[0].visible ? OUBLI : VUE); g[0].visible = g[1].visible = v; } else if (d < dp) { dp = d; proche = f; }
    }
    // Parti ailleurs (dépanneuse, nouveau départ) : on n'achève pas un décor hors de vue avant celui qu'on a sous les yeux.
    if (this.chantier && proche && Math.hypot(this.chantier.f.cx - x, this.chantier.f.cz - z) > OUBLI) this.chantier = null;
    if (proche && !this.chantier) this.chantier = { f: proche, etapes: this.elever(proche) };
    const c = this.chantier, r = c && mener(c.etapes, tout); if (!c || !r) return;
    this.chantier = null; this.groupe.add(r.fini); this.faits.set(c.f, [r.fini, this.gares.ajouter(placesFond(c.f), !tout)]);
  }
  private *elever(f: Fond): Etapes<THREE.Group> {
    const g = yield* etapesFond(f, this.carte); if (f.l.genre !== "stade" || !f.plan) return g;
    yield; geoKart(true); yield; geoKart(false); yield; const k = new Karts(f, this.carte); this.karts.set(f, k); this.groupe.add(k.groupe); return g;
  }
  /** Vitrages et enseignes : chaque lieu s'allume et s'éteint à ses heures. */
  mettreNuit(nuit: number, heure = 21) {
    MAT_VITRE.emissiveIntensity = nuit * 0.75 * foyers(heure);
    for (const [f, [g]] of this.faits) { if (!g.visible) continue; const l = moment(f.l.genre, heure, f.l.id).lumiere; for (const m of (g.userData.lumieres ??= lumieresDe(g)) as Lumieres) if (m instanceof THREE.MeshStandardMaterial) m.emissiveIntensity = nuit * 0.75 * l; else m.color.setScalar(1 - nuit * 0.75 * (1 - l)); }
  }
}
