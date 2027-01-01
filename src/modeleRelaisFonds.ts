// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Volumes des terrains de relais colis (`relaisFonds.ts`) : quais, hangars, silos, grumes, tas de pierres. */
import type { Rect } from "./fondLieux.ts";
import type { Chantier } from "./modeleFonds.ts";
import { type GenreRelais, TEINTE_RELAIS } from "./relaisFonds.ts";

const BARDAGE = 0xc9ced2, BARDAGE2 = 0x8fa3ad, METAL = 0x3a4350, BLANC = 0xf3f1ea, CARTON = 0xc89d66, BOIS = 0x9a6b3f, NOIR = 0x1f2227, JAUNE = 0xf2b632, TUILE = 0xa9553b;
/** Porte sectionnelle : panneaux clairs et joints sombres. */
function porte(k: Chantier, u: number, w: number, y: number, l: number, h: number, c = 0xe3e6e6) { k.plaque("a", u, w, y - 0.08, l + 0.24, h + 0.2, METAL, 0.03).plaque("a", u, w, y, l, h, c, 0.05); for (let i = 1; i < 4; i++) k.plaque("a", u, w, y + (h * i) / 4 - 0.02, l, 0.05, 0x9aa3a8, 0.07); }
/** Palette chargée. */
function palette(k: Chantier, u: number, w: number, n = 2, c = CARTON) { k.au(u, w).b([1.2, 0.14, 0.8], u, 0.08, w, BOIS); for (let i = 0; i < n; i++) k.b([1.1, 0.5, 0.74], u, 0.42 + i * 0.52, w, i % 2 ? c - 0x0c0c0a : c); }
/** Bardage nervuré : lignes verticales fines sur la façade. */
function nervures(k: Chantier, [u0, u1, w0, w1]: Rect, h: number, c: number) { for (let w = w0 + 1.5; w < w1 - 0.5; w += 3) k.plaque("a", u0, w, 0.4, 0.06, h - 0.6, c, 0.025); for (let u = u0 + 1.5; u < u1 - 0.5; u += 3) k.plaque("g", w0, u, 0.4, 0.06, h - 0.6, c, 0.025).plaque("d", w1, u, 0.4, 0.06, h - 0.6, c, 0.025); }

export const BATIR_RELAIS: Record<GenreRelais, (k: Chantier) => void> = {
  entrepot: (k) => {
    const R: Rect = [30, 49, -26, 9], B: Rect = [32, 43, 9, 16]; k.mur(R, 9.4, BARDAGE); nervures(k, R, 9.4, 0xb2b9be); k.terrasse(R, 9.4, TEINTE_RELAIS);
    k.plaque("a", 30, -8.5, 7.3, 35, 0.7, TEINTE_RELAIS, 0.04).enseigne("a", 30, -8.5, 7.05, 15, 1.35, k.f.l.nom, TEINTE_RELAIS);
    // Six quais numérotés : sas noir, butoirs, porte ; de plain-pied au bout pour les fourgons
    for (let i = 0; i < 6; i++) { const w = -22 + i * 5; if (i < 5) { k.plaque("a", 30, w, 0.9, 3.3, 3.5, NOIR, 0.03); porte(k, 29.98, w, 1.1, 2.5, 2.9); for (const s of [-1, 1]) k.b([0.3, 0.5, 0.3], 29.8, 0.9, w + s * 1.45, NOIR).b([0.5, 3.4, 0.24], 29.75, 2.7, w + s * 1.62, NOIR); k.b([0.6, 0.3, 3.5], 29.7, 4.5, w, NOIR); } else porte(k, 30, w, 0, 3.4, 3.9); k.plaque("a", 30, w, 5.1, 0.8, 0.8, JAUNE, 0.06); }
    for (let i = 0; i < 6; i++) k.peint(21.4, 29.4, -24.5 + i * 5 - 0.06, -24.5 + i * 5 + 0.06, JAUNE);
    k.mur(B, 6.6, 0xe9ebe8).terrasse(B, 6.6, 0x4d5a6b).fenetres("a", 32, 9.4, 15.6, 3.9, 3, 1.5, 1.4).vitre("a", 32, 13.6, 0.1, 1.6, 2.3, 0x9cc3cf).fenetres("d", 16, 33, 42, 3.9, 4, 1.4, 1.4).fenetres("d", 16, 33, 42, 0.9, 4, 1.4, 1.4).b([1.6, 0.14, 2.6], 31.3, 2.7, 13.6, METAL);
    // Benne, palettes en attente, clôture de rue et mâts d'éclairage
    k.au(14.2, -25.2).b([2.3, 1.3, 2.3], 14.2, 0.75, -25.2, 0x3f6b4a); for (const [u, w, n] of [[28.7, -9.8, 2], [28.7, -14, 3], [21, 14.6, 3], [22.6, 14.6, 1], [21, 13.4, 2]] as const) palette(k, u, w, n);
    k.cloture(1.15, -26.6, 1.15, -8, 1.8, 0x7d858b).cloture(1.15, -4, 1.15, 16, 1.8, 0x7d858b); k.lampe(12, -10, 8).lampe(12, 9.5, 8).lampe(30.6, 17.4, 7); k.haie(0.1, 0.7, -26, -9, 0.8);
  },
  depot: (k) => {
    const R: Rect = [15, 28, -14, 5], C = [BARDAGE, 0xd8cdb6, 0xb9c4bd][Math.abs(Math.round(k.f.l.x)) % 3]; k.mur(R, 5.6, C); nervures(k, R, 5.6, 0xa7a99f); k.toit(R, 5.6, 2, "w", BARDAGE2, C);
    porte(k, 15, -9.6, 0, 3.6, 3.7); porte(k, 15, -4.6, 0, 3.2, 3.7); k.vitre("a", 15, 2.6, 0.1, 1.1, 2.2, 0x9cc3cf).vitre("a", 15, 0.4, 1.1, 1.8, 1.2).enseigne("a", 15, -5, 4.25, 10, 1, k.f.l.nom, TEINTE_RELAIS);
    for (const [u, w, n] of [[12.4, 2.6, 3], [13.6, 2.6, 2], [12.4, 4, 2], [13.6, 4, 3]] as const) palette(k, u, w, n); k.lampe(14.2, 6.6, 6).lampe(0.8, -14.4, 6); k.cloture(28.6, -14.6, 28.6, 14.6, 1.6, 0x7d858b);
  },
  silos: (k) => {
    const R: Rect = [16, 29.6, -4, 7]; k.mur(R, 6, 0xcfc6b0); nervures(k, R, 6, 0xb3ab98); k.toit(R, 6, 2.4, "u", BARDAGE2, 0xcfc6b0); porte(k, 16, -1.2, 0, 3.6, 4, 0x6f8f63); k.vitre("a", 16, 3.4, 0.1, 1.1, 2.2, 0x9cc3cf).vitre("a", 16, 5.3, 1.1, 1.4, 1.2).enseigne("a", 16, 1.4, 4.6, 8.6, 0.95, k.f.l.nom, 0x4f7a3a);
    const S = [[19, -13.4], [25.6, -13.4], [22.3, -7.8]] as const; S.forEach(([u, w], i) => { const h = 11 + i; k.au(u, w).t([u, -0.8, w], [u, h, w], 2.6, 0xd3d7d8, 2.6, 16).cone(2.75, 1.7, u, h, w, 0xaab2b6, 16); for (let y = 2; y < h; y += 2.4) k.t([u, y, w], [u, y + 0.1, w], 2.65, 0xaeb5b9, 2.65, 16); });
    k.au(19, -13.4).b([10, 0.5, 0.9], 22.3, 13.6, -12.4, METAL).t([19, 11, -12.4], [19, 13.6, -12.4], 0.1, METAL).t([25.6, 12, -12.4], [25.6, 13.6, -12.4], 0.1, METAL); k.lampe(15, 8.2, 6); k.haie(0.2, 0.8, -16, -4, 0.8);
  },
  scierie: (k) => {
    // Hangar ouvert sur la cour, une scie sous le toit, grumes et planches devant
    const R: Rect = [17.6, 30, -15, 2]; k.mur([26, 30, -15, 2], 4.8, BOIS); const y = k.y; for (const w of [-14.8, -9.3, -3.8, 1.8]) k.t([17.8, -0.8, w], [17.8, 4.8, w], 0.17, 0x7a5231, 0.17, 6); k.toit(R, 4.8, 2.6, "w", TUILE, 0x8a5f3a).enseigne("a", 17.6, -6.5, 3.9, 8.6, 0.85, k.f.l.nom, 0x6b4a2e, 0xffe9b8); k.y = y;
    k.b([2, 0.9, 7], 22.4, 0.45, -7, METAL).b([0.6, 0.6, 5], 22.4, 1.15, -8, 0xb98a54).t([22.4, 1.2, -5.2], [22.44, 1.2, -5.2], 0.7, 0xc5cbd0, 0.7, 14);
    k.au(10.6, -12.6); for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - r; i++) { const w = -14.2 + r * 0.33 + i * 0.66; k.t([7.8, 0.32 + r * 0.56, w], [13.4, 0.32 + r * 0.56, w], 0.32, 0x7b5636, 0.29, 7).t([7.75, 0.32 + r * 0.56, w], [7.8, 0.32 + r * 0.56, w], 0.27, 0xd9b27c, 0.27, 7); }
    k.au(10.6, -7.2); for (const w of [-8, -6.5]) for (let i = 0; i < 5; i++) k.b([5.4, 0.24, 1.1], 10.6, 0.25 + i * 0.32, w, i % 2 ? 0xd9b77f : 0xcaa46a); k.cone(1.7, 1.5, 15.4, 0, 4.6, 0xdcbf8c, 9); k.lampe(16.4, 3.4, 6);
  },
  carriere: (k) => {
    const R: Rect = [8, 13.4, -14.6, -9.4], ocre = /tourb/i.test(k.f.l.nom) ? 0x4d3b2b : 0xaaa69a; k.mur(R, 3, 0xd9d3c4).terrasse(R, 3, METAL).vitre("a", 8, -11, 0.1, 1, 2.1, 0x9cc3cf).vitre("a", 8, -13, 1, 1.4, 1.1).enseigne("a", 8, -12, 3.2, 5, 0.8, k.f.l.nom, 0x6d6656);
    for (const [u, w, r, h] of [[21.5, -11.1, 3.7, 3.6], [24, -2.4, 3.2, 3.1], [16.8, 3.8, 2.4, 2.2]] as const) { k.au(u, w).cone(r, h + 0.6, u, -0.6, w, ocre, 10, u).cone(r * 0.7, h * 0.72, u + r * 0.45, -0.4, w + r * 0.3, ocre + 0x0a0a0a, 9, w); for (let i = 0; i < 6; i++) { const a = i * 1.05 + u; k.boule(0.32 + (i % 3) * 0.12, u + Math.cos(a) * r * 0.96, 0.15, w + Math.sin(a) * r * 0.96, ocre - 0x0c0c0c, [1, 0.8, 1.1], 0); } }
    // Bande transporteuse vers le grand tas
    k.au(17, -11.1).t([15.4, 0.4, -11.1], [21, 4.6, -11.1], 0.22, 0x545b61, 0.22, 4).t([18.8, 0, -11.7], [18.8, 2.8, -11.1], 0.08, JAUNE).t([18.8, 0, -10.5], [18.8, 2.8, -11.1], 0.08, JAUNE).b([1.6, 1.3, 1.6], 15.2, 0.7, -11.1, JAUNE); k.lampe(7, -8.4, 6);
  },
  comptoir: (k) => {
    const R: Rect = [9.4, 16.2, -8.4, 2.4], n = Math.abs(Math.round(k.f.l.x + k.f.l.z)), chalet = /refuge|chalet|bivouac|glacier|aiguilles/i.test(k.f.l.nom), C = chalet ? 0xa6774a : [0xe9dfc8, 0xf0ece0, 0xdcc3a0][n % 3];
    k.mur(R, 3.4, C).toit(R, 3.4, chalet ? 3 : 2.2, "w", chalet ? 0x5b5f63 : TUILE, C); k.vitre("a", 9.4, -6.4, 0.7, 2.2, 1.7).vitre("a", 9.4, -3.4, 0.05, 1.2, 2.3, 0x9cc3cf).vitre("a", 9.4, -0.4, 0.7, 2.2, 1.7).fenetres("d", 2.4, 10, 15.6, 1, 2, 1, 1.1).fenetres("g", -8.4, 10, 15.6, 1, 2, 1, 1.1);
    k.b([1.7, 0.1, 10.6], 8.6, 2.75, -3, chalet ? BOIS : TEINTE_RELAIS, [0, 0, 0.16]).enseigne("a", 7.75, -3, 2.62, 6.4, 0.72, k.f.l.nom, chalet ? 0x6b4a2e : TEINTE_RELAIS);
    palette(k, 10.8, 5.4, 2); palette(k, 10.8, 6.6, 3); palette(k, 11.9, 6.6, 1, 0xb88b52); k.banc(8.2, -5.2).lampe(0.6, -9, 5); k.au(8.6, 1.9).b([0.7, 0.55, 0.7], 8.6, 0.26, 1.9, BLANC).boule(0.42, 8.6, 0.85, 1.9, 0x4f8a3c);
  },
};
