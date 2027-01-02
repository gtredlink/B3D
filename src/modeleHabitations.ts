// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Décor 3D des maisons de campagne et des chemins (`habitations.ts`, `chemins.ts`) : bâti étape par étape à l'approche, silhouettes au loin. */
import * as THREE from "three";
import { type Etapes, finir } from "./cadence.ts";
import type { Campagne } from "./campagne.ts";
import type { Carte } from "./carte/types.ts";
import type { Chemin } from "./chemins.ts";
import { type Rect, pointFond } from "./fondLieux.ts";
import { toon } from "./formes.ts";
import { type Maison, traitDe, varianteDe } from "./habitations.ts";
import { Chantier, MAT, MAT_SOL, MAT_VITRE } from "./modeleFonds.ts";

const ENDUITS = [0xf1e3c6, 0xe9d0a6, 0xe8bf95, 0xf4eadb, 0xddb98f, 0xe6c7a8], TUILES = [0xc4744c, 0xb8633f, 0xcb8459, 0xb06a4a], VOLETS = [0x7f9bb5, 0x6f8f6a, 0x8f4b3b, 0x9db6a5, 0x55779a, 0xa58a5e];
const PIERRE = 0xcbbd9f, PIERRE2 = 0xb7a98b, BOIS = 0x8a6242, BLANC = 0xf3f1ea, GAZON = 0x79a653, EAU = 0x4fb3cf, METAL = 0x5c6670;

/** Couleurs d'une maison : tirées de sa graine, les mêmes de près et de loin. */
export function couleursDe(q: Pick<Maison, "sorte" | "graine" | "vente">): { murs: number; toit: number; volets: number; bois?: number } {
  const g = q.graine, chalet = q.sorte === "chalet", propre = varianteDe(q)?.couleurs; if (propre) return propre;
  return { murs: chalet ? 0xb2a48c : q.sorte === "mas" ? (g % 3 ? PIERRE : 0xe6cfa8) : ENDUITS[g % 6], toit: chalet ? [0x5d4c41, 0x6b6f75][g % 2] : TUILES[(g >> 3) % 4], volets: chalet ? [0x4d6b4a, 0x8f3f34][(g >> 5) % 2] : VOLETS[(g >> 5) % 6] };
}
/** Hauteur du toit pointu d'une tour de rayon `R`. */
const POINTE = (R: number) => R * 2.19;
/** Hauteur du faîte : pente faible des tuiles canal, plus forte en montagne. */
const faite = (M: Rect, axe: "u" | "w", sorte: Maison["sorte"] | "") => (axe === "w" ? M[1] - M[0] : M[3] - M[2]) / 2 * (sorte === "chateau" ? 0.95 : sorte === "chalet" ? 0.62 : 0.3);

export function* etapesMaison(q: Maison, carte: Carte): Etapes<THREE.Group> {
  const k = new Chantier(q.fond, carte), g = new THREE.Group(), t = traitDe(q), c = couleursDe(q), chalet = q.sorte === "chalet", noble = q.sorte === "chateau", bois = c.bois ?? 0x94653f, { P, w, maison: M, annexe: A } = t, [fond, a0, a1] = t.allee, um = (M[0] + M[1]) / 2;
  g.position.set(q.fond.l.x, k.y0, q.fond.l.z); g.rotation.y = -q.fond.l.cap;
  // --- Pelouse, allée et accès, terrasse
  k.nappe([q.fond.x0 + 0.2, q.fond.x0 + P - 0.2, -w + 0.2, w - 0.2], GAZON, 0.012, 6); k.peint(q.fond.large ? -q.fond.x0 + 0.1 : 0, fond, a0, a1, chalet ? 0x9a8b72 : q.sorte === "neuve" ? 0xa9a49a : 0xb9a888, 0.05);
  if (t.treille) { const [u0, u1, w0, w1] = t.treille; k.peint(u0, u1, w0, w1, q.sorte === "mas" ? 0xb99e7c : 0xd3b796, 0.05); }
  k.peint(M[0] - 1.2, M[0], M[2], a0 + 0.4, 0xc9b596, 0.045);
  yield;
  // --- Maison : porte et fenêtres à volets côté rue et côté jardin
  const H = t.murs[0], etage = H > 4.5, haut = t.plat ? 0.15 : faite(M, t.faitage, q.sorte), bord = t.tours ? 2 : 0.4; k.mur(M, chalet ? 2.66 : H, c.murs, chalet ? 0x8f8a80 : 0xa89a82);
  if (chalet) { const wc = (M[2] + M[3]) / 2; k.b([M[1] - M[0], H - 2.66, M[3] - M[2]], um, (H + 2.66) / 2, wc, bois).b([0.9, 0.14, M[3] - M[2]], M[0] - 0.45, 2.62, wc, BOIS); k.b([0.07, 0.8, M[3] - M[2]], M[0] - 0.86, 3.1, wc, 0x7a5334); }
  if (t.plat) k.terrasse(M, H, c.toit); else k.toit(M, H, haut, t.faitage, c.toit, chalet ? bois : c.murs, chalet ? 1.1 : 0.45);
  const lw = M[3] - M[2], porte = noble ? (M[2] + M[3]) / 2 : M[3] - 1.7; k.vitre("a", M[0], porte, 0.05, 1.05, 2.1, c.volets, 0.06, BLANC).b([1.5, 0.12, 0.9], M[0] - 0.6, 0.02, porte, PIERRE2);
  const n = Math.max(2, Math.round((lw - 3) / 3)); (noble ? k.fenetres("a", M[0], M[2] + 2, porte - 1.3, 0.95, 2, 1, 1.4, c.volets).fenetres("a", M[0], porte + 1.3, M[3] - 2, 0.95, 2, 1, 1.4, c.volets) : k.fenetres("a", M[0], M[2] + bord, M[3] - 3, 0.95, n - (t.tours ? 1 : 0), 1, 1.2, c.volets)).fenetres("r", M[1], M[2] + (t.tours ? 1.6 : 0.4), M[3] - (t.tours ? 1.6 : 0.6), 0.2, n, 1.3, 2.05, c.volets);
  if (etage) k.fenetres("a", M[0], M[2] + bord, M[3] - bord, 3.35, n + 1 - (t.tours ? 1 : 0), 0.95, 1.2, c.volets).fenetres("r", M[1], M[2] + bord, M[3] - bord, 3.35, n, 0.95, 1.2, c.volets);
  for (const [f, au] of [["g", M[2]], ["d", M[3]]] as const) if (!(A && f === "d")) k.fenetres(f, au, M[0] + (t.tours ? 2.2 : 1), M[1] - (t.tours ? 2.2 : 1), etage ? 3.35 : 1, 2, 0.8, 1, c.volets);
  if (H > 8) k.fenetres("a", M[0], M[2] + bord, M[3] - bord, H - 2.7, n, 0.95, 1.3, c.volets).fenetres("r", M[1], M[2] + bord, M[3] - bord, H - 2.7, n, 0.95, 1.3, c.volets);
  if (t.attique) {
    // Étage en retrait, large baie et casquette
    const B = t.attique, y = k.y, m = (B[2] + B[3]) / 2; k.y = y + H + 0.3; k.b([B[1] - B[0], 2.8, B[3] - B[2]], (B[0] + B[1]) / 2, 1.4, m, c.volets).terrasse(B, 2.8, c.toit, 0.5).vitre("a", B[0], m, 0.25, B[3] - B[2] - 1.2, 2.1, 0x33475c).vitre("r", B[1], m, 0.25, B[3] - B[2] - 1.2, 2.1, 0x33475c); k.y = y;
  }
  if (t.tours) {
    // Tours d'angle, coiffées ou crénelées
    if (noble) for (const y of [3, 5.95, H - 0.12].filter((y, i) => i > 1 || y < H - 1)) k.b([M[1] - M[0] + 0.16, 0.14, lw + 0.16], um, y, (M[2] + M[3]) / 2, PIERRE);
    for (const [u, v, R, haute] of t.tours) {
      const h = haute ?? H + 1.6, dehors = u < um ? -1 : 1, pointe = POINTE(R); k.au(u, v).t([u, -1.4, v], [u, h, v], R, c.murs, R, 12).t([u, h - 0.35, v], [u, h, v], R + 0.18, PIERRE, R + 0.18, 12);
      if (t.creneaux) for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; k.b([0.55, 0.8, 0.8], u + Math.cos(a) * (R - 0.12), h + 0.4, v + Math.sin(a) * (R - 0.12), c.murs, [0, -a, 0]); }
      else k.cone(R + 0.45, pointe, u, h, v, c.toit, 12).t([u, h + pointe - 0.2, v], [u, h + pointe + 0.9, v], 0.05, METAL, 0.02, 5);
      for (const y of [2.2, 5.2, 8.2, 11.2].filter((y) => y < h - 1.4)) k.b([0.1, 1.2, 0.5], u + dehors * (R - 0.02), y, v, 0x33475c).b([0.06, 1.44, 0.74], u + dehors * (R - 0.06), y, v, PIERRE);
    }
    if (noble) { const [u, v, R, haute] = t.creneaux ? t.tours[0] : t.tours[1], h = haute ?? H + 1.6, y = h + (t.creneaux ? 2.6 : POINTE(R) + 0.6); k.au(u, v).b([0.03, 0.55, 1], u, y, v + 0.55, 0xc8372d); if (t.creneaux) k.t([u, h - 0.1, v], [u, y + 0.35, v], 0.05, METAL, 0.03, 5); }
    if (noble) k.au(M[0], porte); if (noble) for (let i = 0; i < 3; i++) k.b([0.5 * (3 - i), 0.16, 3.4 - i * 0.5], M[0] - 0.25 * (3 - i), 0.05 + i * 0.05, porte, PIERRE);
  }
  yield;
  // Cheminée, annexe : garage ou remise
  { const v = M[2] + (t.tours ? 4 : 1.6); k.au(um, v); k.b([0.7, 1.6, 0.7], um, H + haut * 0.9 + 0.5, v, chalet ? 0x9a917f : c.murs).b([0.85, 0.12, 0.85], um, H + haut * 0.9 + 1.32, v, c.toit); }
  if (A) {
    k.mur(A, t.murs[1], q.sorte === "mas" && q.vente === undefined ? PIERRE2 : c.murs, 0xa89a82); if (t.plat) k.terrasse(A, t.murs[1], c.toit); else k.toit(A, t.murs[1], faite(A, "u", ""), "u", c.toit, c.murs, 0.35); const wc = (A[2] + A[3]) / 2, L = Math.min(2.8, A[3] - A[2] - 0.7);
    k.plaque("a", A[0], wc, 0.02, L + 0.24, 2.25, BLANC, 0.03).plaque("a", A[0], wc, 0.02, L, 2.12, q.sorte === "neuve" ? 0xe3e4e2 : c.volets, 0.05); for (const y of [0.55, 1.08, 1.6]) k.b([0.03, 0.03, L], A[0] - 0.05, y, wc, 0xb8b8b2);
  }
  // Treille : poteaux, lattes et vigne
  if (t.treille) {
    const [u0, u1, w0, w1] = t.treille, dehors = u0 < um ? u0 + 0.2 : u1 - 0.2, h = 2.5; k.au(M[0], (w0 + w1) / 2); for (let i = 0; i < 3; i++) k.b([0.13, h + 0.5, 0.13], dehors, h / 2 - 0.25, w0 + 0.2 + ((w1 - w0 - 0.4) * i) / 2, q.sorte === "neuve" ? METAL : BOIS);
    for (let i = 0; i <= 5; i++) k.b([u1 - u0, 0.07, 0.09], (u0 + u1) / 2, h + 0.03, w0 + 0.1 + ((w1 - w0 - 0.2) * i) / 5, BOIS); for (let i = 0; i < 6; i++) k.boule(0.75, u0 + 0.7 + (i % 2) * (u1 - u0 - 1.4), h + 0.2, w0 + 0.6 + ((w1 - w0 - 1.2) * i) / 5, [0x5f8f3f, 0x78a24a, 0x8b5f9b][(i + q.graine) % 3], [1.1, 0.35, 1], 0);
    k.table((u0 + u1) / 2, (w0 + w1) / 2, 0xc9a679, 0x7f9bb5);
  }
  yield;
  // --- Bordures
  const muret = t.bord === "muret", ligne = (u0: number, w0: number, u1: number, w1: number, devant: boolean) => {
    if (Math.hypot(u1 - u0, w1 - w0) < 0.6) return;
    if (t.bord === "haie") { k.haie(Math.min(u0, u1) - (u0 === u1 ? 0.35 : 0), Math.max(u0, u1) + (u0 === u1 ? 0.35 : 0), Math.min(w0, w1) - (w0 === w1 ? 0.35 : 0), Math.max(w0, w1) + (w0 === w1 ? 0.35 : 0), devant ? 1 : 1.5); return; }
    if (t.bord === "bois") { k.cloture(u0, w0, u1, w1, 0.95, BOIS, 0); return; }
    const L = Math.hypot(u1 - u0, w1 - w0), m = Math.max(1, Math.round(L / 4)), lon = u0 === u1, h = muret ? (devant ? 0.85 : 1) : 0.45;
    for (let i = 0; i < m; i++) { const u = u0 + ((u1 - u0) * (i + 0.5)) / m, v = w0 + ((w1 - w0) * (i + 0.5)) / m; k.au(u, v).b(lon ? [0.32, h + 0.5, L / m + 0.04] : [L / m + 0.04, h + 0.5, 0.32], u, h / 2 - 0.25, v, muret ? PIERRE2 : c.murs); if (muret) k.b(lon ? [0.4, 0.08, L / m + 0.04] : [L / m + 0.04, 0.08, 0.4], u, h + 0.02, v, PIERRE); }
    if (!muret) k.cloture(u0, w0, u1, w1, 1.25, METAL, devant ? 0.4 : 0);
  };
  const b = 0.18; ligne(b, -w + b, b, a0 - 0.6, true); ligne(b, a1 + 0.6, b, w - b, true); ligne(b, -w + b, P - b, -w + b, false); ligne(b, w - b, P - b, w - b, false); ligne(P - b, -w + b, P - b, w - b, false);
  // Portail ouvert, piles, boîte aux lettres
  for (const [v, s] of [[a0 - 0.5, 1], [a1 + 0.5, -1]] as const) { k.au(b, v).b([0.42, 1.75, 0.42], b, 0.5, v, muret || chalet ? PIERRE2 : c.murs).b([0.52, 0.1, 0.52], b, 1.4, v, chalet ? BOIS : c.toit); k.b([1.6, 0.95, 0.06], b + 1, 0.72, v + s * 0.2, c.volets); }
  k.au(b, a1 + 1.1).b([0.28, 0.3, 0.42], b, 1.2, a1 + 1.1, [0xd9b13b, 0x4d7a52, 0xc8372d][q.graine % 3]).b([0.08, 1.2, 0.08], b, 0.5, a1 + 1.1, METAL);
  yield;
  // --- Jardin
  if (q.piscine && t.piscine) {
    const [u0, u1, w0, w1] = t.piscine, uc = (u0 + u1) / 2, wc = (w0 + w1) / 2; let y = -9; for (const u of [u0, u1]) for (const v of [w0, w1]) y = Math.max(y, k.sol(u, v)); k.y = y;
    k.b([u1 - u0 + 1.6, 1.2, w1 - w0 + 1.6], uc, -0.5, wc, 0xe2d6bf).b([u1 - u0, 0.06, w1 - w0], uc, 0.09, wc, EAU).b([u1 - u0 - 1, 0.02, w1 - w0 - 1], uc, 0.125, wc, 0x6cc6dc); for (const s of [-0.3, 0.3]) k.t([u0 + 0.2, 0.1, wc + s], [u0 + 0.2, 0.75, wc + s], 0.03, 0xd5dadd, 0.03, 5);
    const e = 1.5; k.cloture(u0 - e, w0 - e, u1 + e, w0 - e, 1.05, 0xdadfe0, 0).cloture(u1 + e, w0 - e, u1 + e, w1 + e, 1.05, 0xdadfe0, 0).cloture(u1 + e, w1 + e, u0 - e, w1 + e, 1.05, 0xdadfe0, 0).cloture(u0 - e, w1 + e, u0 - e, w0 - e, 1.05, 0xdadfe0, 0);
  }
  if (t.potager) { const [u0, u1, w0, w1] = t.potager; k.peint(u0, u1, w0, w1, 0x6b5138, 0.05); for (let v = w0 + 0.6; v < w1; v += 1.3) for (let u = u0 + 0.6; u < u1; u += 1.15) k.au(u, v).boule(0.23, u, 0.13, v, [0x4f8a3c, 0x6a9e42, 0x8bb04e, 0xc0533a][Math.round(v * 3 + (u > (u0 + u1) / 2 ? 1 : 0)) & 3], [1, 0.8, 1], 0); }
  if (t.linge) { const [u, w0, w1] = t.linge; k.au(u, (w0 + w1) / 2); for (const v of [w0, w1]) k.b([0.08, 2.2, 0.08], u, 0.9, v, METAL); k.b([0.02, 0.02, w1 - w0], u, 1.95, (w0 + w1) / 2, 0xd8d8d2); for (let v = w0 + 0.7, i = 0; v < w1 - 0.4; v += 1.05, i++) k.b([0.03, 0.75 + (i % 2) * 0.35, 0.72], u, 1.56 - (i % 2) * 0.17, v, [0xffffff, 0x8fb4d6, 0xe39a86, 0xf1d98a][(i + q.graine) % 4]); }
  for (const [u, v, e, s] of t.arbres) {
    if (s === "cypres") k.au(u, v).t([u, -0.2, v], [u, 1, v], 0.14, 0x6b4a2e, 0.12, 5).cone(0.62 * Math.sqrt(e), 3.1 * e, u, 0.4, v, 0x3f6a3c, 7);
    else if (s === "sapin") k.au(u, v).t([u, -0.2, v], [u, 1.4 * e, v], 0.17 * e, 0x6b4a2e, 0.14, 5).cone(1.7 * e, 2.6 * e, u, 0.9 * e, v, 0x3d6b45, 8).cone(1.3 * e, 2.4 * e, u, 2.3 * e, v, 0x457550, 8).cone(0.85 * e, 2.1 * e, u, 3.7 * e, v, 0x4f8058, 7);
    else if (s === "olivier") k.au(u, v).t([u, -0.2, v], [u + 0.15, 1.2 * e, v], 0.2 * e, 0x7a6a55, 0.12 * e, 6).boule(1.15 * e, u, 2 * e, v, 0x8fa277, [1.15, 0.8, 1]).boule(0.75 * e, u + 0.7 * e, 2.35 * e, v + 0.3, 0x9aad84, [1, 0.8, 1], 0);
    else k.arbre(u, v, e, [0x5a8f3e, 0x6a9a46, 0x74a14c][q.graine % 3]);
  }
  for (let i = 0; i < 5; i++) k.au(M[0] - 0.5, M[2] + 0.8 + i * 1.5).boule(0.34, M[0] - 0.5, 0.2, M[2] + 0.8 + i * 1.5, [0xa77fc0, 0xd98aa0, 0xe7b84c][(i + q.graine) % 3], [0.9, 0.8, 1.2], 0);
  yield;
  const poser = (geo: THREE.BufferGeometry, mat: THREE.Material, ombre: boolean) => { const m = new THREE.Mesh(geo, mat); m.castShadow = ombre; m.receiveShadow = true; g.add(m); };
  poser(yield* k.s.fondre(), MAT_SOL, false); poser(yield* k.a.fondre(), MAT, true); if (k.verre) poser(yield* k.v.fondre(), MAT_VITRE, false); return g;
}

// ===== Chemins =====
const MAT_CHEMIN = toon({ vertexColors: true, roughness: 0.96, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
/** Profil en travers : écart (part de la demi-largeur), teinte, opacité. Bords fondus dans l'herbe, deux ornières, herbe au milieu. */
const TERRE: readonly (readonly [number, number, number])[] = [[-1.3, 0xa58f66, 0], [-0.86, 0xa8905f, 0.85], [-0.52, 0x957a52, 1], [-0.24, 0x9b8a58, 0.75], [0, 0x84994f, 0.45], [0.24, 0x9b8a58, 0.75], [0.52, 0x957a52, 1], [0.86, 0xa8905f, 0.85], [1.3, 0xa58f66, 0]];
const GOUDRON: readonly (readonly [number, number, number])[] = [[-1.06, 0xb9b2a2, 1], [-0.97, 0xb9b2a2, 1], [-0.96, 0x565b62, 1], [0, 0x5c6168, 1], [0.96, 0x565b62, 1], [0.97, 0xb9b2a2, 1], [1.06, 0xb9b2a2, 1]];
export function* etapesChemin(c: Chemin, carte: Carte): Etapes<THREE.Mesh> {
  const P = c.pts, prof = c.matiere === "terre" ? TERRE : GOUDRON, m = prof.length, n = P.length, pos = new Float32Array(n * m * 3), cou = new Float32Array(n * m * 4), nor = new Float32Array(n * m * 3), idx: number[] = [], t = new THREE.Color(), y0 = carte.hauteurSol(P[0].x, P[0].z);
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L, v = 0.94 + 0.07 * Math.sin(i * 1.7) + 0.05 * Math.sin(i * 0.61);
    // Fondu au départ ; au bout, le chemin arrive franc sur la chaussée, ou se fond dans l'autre chemin
    const bout = c.vers === "chemin" ? Math.min(1, (n - 1 - i) / 2) : 1;
    prof.forEach(([e, h, o], j) => {
      const k = i * m + j, x = P[i].x + nx * e * P[i].e, z = P[i].z + nz * e * P[i].e, y = carte.hauteurSol(x, z); pos.set([x - c.x, y - y0 + 0.02, z - c.z], k * 3); nor.set([0, 1, 0], k * 3); t.setHex(h); cou.set([t.r * v, t.g * v, t.b * v, o * bout], k * 4);
      if (i && j) idx.push(k - m - 1, k, k - 1, k - m - 1, k - m, k); // faces vers le haut
    });
    if (i % 6 === 5) yield;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.BufferAttribute(cou, 4));
  g.setIndex(idx); g.computeBoundingSphere(); const M = new THREE.Mesh(g, MAT_CHEMIN); M.position.set(c.x, y0, c.z); M.receiveShadow = true; M.renderOrder = 1; return M;
}

// ===== Silhouettes =====
const VUE_LOIN = 1500;
/** Volumes simples des habitations au-delà de la distance de détail : deux appels de dessin pour toute l'île. */
export class Silhouettes {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group(); private boites: THREE.InstancedMesh; private toits: THREE.InstancedMesh; private lots: { x: number; z: number; site: object }[] = []; private M: THREE.Matrix4[] = []; private T: THREE.Matrix4[] = []; private montre: Uint8Array; private suivant = 0;
  constructor(C: Campagne, carte: Carte) {
    const V = (R: Rect, h: number, axe: "u" | "w", hT: number, f: Maison["fond"], murs: number, toit: number, site: object) => {
      const p = pointFond(f, (R[0] + R[1]) / 2, (R[2] + R[3]) / 2), y = carte.hauteurSol(p.x, p.z), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -f.l.cap), du = R[1] - R[0], dw = R[3] - R[2];
      this.M.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, y + h / 2 - 0.5, p.z), q, new THREE.Vector3(du, h + 1, dw))); if (axe === "u") q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2));
      this.T.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, y + h, p.z), q, new THREE.Vector3((axe === "w" ? du : dw) + 0.8, hT, (axe === "w" ? dw : du) + 0.8))); cm.push(murs); ct.push(toit); this.lots.push({ x: p.x, z: p.z, site });
    };
    const cm: number[] = [], ct: number[] = [];
    for (const q of C.habitations.maisons) { const t = traitDe(q), c = couleursDe(q); for (const [u, v, R, h] of t.tours ?? []) V([u - R, u + R, v - R, v + R], h ?? t.murs[0] + 1.6, "u", t.creneaux ? 0.4 : POINTE(R), q.fond, c.murs, c.toit, q); V(t.maison, t.murs[0], t.faitage, t.plat ? 0.4 : faite(t.maison, t.faitage, q.sorte), q.fond, c.murs, c.toit, q); if (t.attique) V(t.attique, t.murs[0] + 3.1, "w", 0.4, q.fond, c.volets, c.toit, q); }
    for (const f of C.fermes) { const p = f.style === "pierre", ch = f.style === "chalet"; V([6, 14, -20, -11], 5.3, "u", 2.9, f.fond, p ? 0xcdbf9f : ch ? 0xa9794e : 0xefe6d2, ch ? 0x5a4a40 : p ? 0x6a6f78 : 0xa9553b, f); V([27.4, 39.5, -13, 6], 5.2, "u", 4.2, f.fond, p ? 0xb8a988 : ch ? 0x8a6242 : 0xb23a2e, p ? 0x8a5a44 : ch ? 0x54453c : 0x59606a, f); }
    const prisme = new THREE.BufferGeometry(), A = [-0.5, 0, -0.5], B = [0.5, 0, -0.5], D = [0.5, 0, 0.5], E = [-0.5, 0, 0.5], F = [0, 1, -0.5], G = [0, 1, 0.5];
    prisme.setAttribute("position", new THREE.Float32BufferAttribute([A, G, F, A, E, G, B, F, G, B, G, D, A, F, B, E, D, G].flat(), 3)); prisme.computeVertexNormals();
    const n = this.lots.length, faire = (g: THREE.BufferGeometry, c: number[], map: THREE.Texture | null = null) => { const im = new THREE.InstancedMesh(g, toon({ roughness: 0.9, metalness: 0, map }), Math.max(1, n)), t = new THREE.Color(); im.count = n; c.forEach((h, i) => im.setColorAt(i, t.setHex(h))); im.frustumCulled = false; this.groupe.add(im); return im; };
    this.montre = new Uint8Array(n).fill(2); this.boites = faire(new THREE.BoxGeometry(1, 1, 1), cm, ouvertures()); this.toits = faire(prisme, ct);
  }
  /** Montre ce qui n'est pas encore dessiné en détail, jusqu'à `VUE_LOIN`. */
  suivre(x: number, z: number, detail: (site: object) => boolean) {
    if (this.suivant-- > 0) return; this.suivant = 12; let change = false;
    this.lots.forEach((l, i) => { const v = +(Math.hypot(l.x - x, l.z - z) < VUE_LOIN && !detail(l.site)); if (v === this.montre[i]) return; this.montre[i] = v; change = true; this.boites.setMatrixAt(i, v ? this.M[i] : NUL); this.toits.setMatrixAt(i, v ? this.T[i] : NUL); });
    if (change) this.boites.instanceMatrix.needsUpdate = this.toits.instanceMatrix.needsUpdate = true;
  }
}
const NUL = new THREE.Matrix4().makeScale(0, 0, 0);
/** Murs des maisons vues de loin : deux rangs de fenêtres, une porte sur quatre en bas. Une petite image pour toutes ; sans elle, ce sont des boîtes blanches. */
function ouvertures() {
  const L = 64, H = 32, d = new Uint8Array(L * H * 4).fill(255), trou = (x0: number, x1: number, y0: number, y1: number) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) d.set([74, 84, 98], (y * L + x) * 4); };
  for (let k = 0; k < 4; k++) { const x = 5 + k * 16; trou(x, x + 6, 20, 27); if (k === 1) trou(x, x + 6, 3, 14); else trou(x, x + 6, 7, 14); }
  const t = new THREE.DataTexture(d, L, H); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export const construireMaison = (q: Maison, carte: Carte) => finir(etapesMaison(q, carte));
export const construireChemin = (c: Chemin, carte: Carte) => finir(etapesChemin(c, carte));
