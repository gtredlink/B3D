// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Bâtiments remarquables des cartes réelles : volumes simples qui évoquent leur silhouette, sans enseigne ni logo.
 * Tout va dans les deux lots de la tuile : façades à fenêtres (`vitres`) et faces de couleur unie (`unis`), donc aucune matière de plus.
 */
import type { Lot } from "./renduReel.ts";
import type { BatimentMonde } from "./types.ts";

type P = number[];
const PIERRE = 0xb3a58c, PIERRE_CLAIRE = 0xc9bca3, PIERRE_OMBRE = 0x3a352e, BARDAGE = 0x8c9aa6, BARDAGE_SOMBRE = 0x55626e, ENDUIT = 0xd9d2c3, BETON = 0x8d8c86, ZINC = 0x737c83, ARDOISE = 0x3f4650, PORTE = 0x39414a, VITRE = 0x2f4256, CADRE = 0xe6e3dc, SIEGES = [0x8d3f36, 0x35527a, 0xb9b3a4];

export function dessinerMonument(b: BatimentMonde, sol: (x: number, z: number) => number, lotVitres: Lot, lotUnis: Lot) {
  // Une face ne se voit que d'un côté : ses sommets sont remis dans le sens direct vu du côté de sa normale.
  const orienter = (lot: Lot) => ({ face(q: P[], n: readonly number[], couleur: number, uv?: number[]) {
    let x = 0, y = 0, z = 0; for (let i = 0; i < q.length; i++) { const a = q[i], d = q[(i + 1) % q.length]; x += (a[1] - d[1]) * (a[2] + d[2]); y += (a[2] - d[2]) * (a[0] + d[0]); z += (a[0] - d[0]) * (a[1] + d[1]); }
    if (x * n[0] + y * n[1] + z * n[2] >= 0) return lot.face(q, n, couleur, uv);
    const r = [...q].reverse(), w = uv && q.map((_, i) => [uv[(q.length - 1 - i) * 2], uv[(q.length - 1 - i) * 2 + 1]]).flat(); lot.face(r, n, couleur, w);
  } });
  const vitres = orienter(lotVitres), unis = orienter(lotUnis);
  const c = Math.cos(b.cap), s = Math.sin(b.cap), L = b.largeur / 2, P2 = b.profondeur / 2, H = b.hauteur;
  /** Point à `a` m le long du bâtiment, `d` m en travers, à la hauteur absolue `y`. */
  const p = (a: number, d: number, y: number): P => [b.x + c * a - s * d, y, b.z + s * a + c * d];
  const hauteurs = [-1, -0.5, 0, 0.5, 1].flatMap((u) => [-1, 1].map((v) => { const q = p(u * L, v * P2, 0); return sol(q[0], q[2]); }));
  const bas = Math.min(...hauteurs), haut = Math.max(...hauteurs), y0 = bas - 0.6, y = hauteurs.reduce((m, q) => m + q, 0) / hauteurs.length;
  const normale = (na: number, nd: number, ny = 0) => [c * na - s * nd, ny, s * na + c * nd];
  /** Panneau vertical sur la face de normale (na, nd), de `e0` à `e1` le long de la face, à `saillie` m devant elle. */
  const pan = (lot: ReturnType<typeof orienter>, na: number, nd: number, e0: number, e1: number, y1: number, y2: number, couleur: number, saillie = 0, uv?: number[], demiL = L, demiP = P2) => {
    const q = (e: number, h: number) => (na ? p(na * (demiL + saillie), -e * na, h) : p(e * nd, nd * (demiP + saillie), h));
    lot.face([q(e0, y1), q(e1, y1), q(e1, y2), q(e0, y2)], normale(na, nd), couleur, uv);
  };
  const FACES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  const dessus = (demiL: number, demiP: number, h: number, couleur: number) => unis.face([p(-demiL, demiP, h), p(demiL, demiP, h), p(demiL, -demiP, h), p(-demiL, -demiP, h)], [0, 1, 0], couleur);
  /** Caisse à quatre murs et toit plat. */
  const caisse = (demiL: number, demiP: number, y1: number, y2: number, couleur: number, toit = couleur) => { for (const [na, nd] of FACES) pan(unis, na, nd, -(na ? demiP : demiL), na ? demiP : demiL, y1, y2, couleur, 0, undefined, demiL, demiP); dessus(demiL, demiP, y2, toit); };
  /** Fenêtres de la matière des façades : une travée tous les 2,7 m, un étage tous les 2,8 m. */
  const etages = (y1: number, y2: number, couleur: number, faces: readonly (readonly [number, number])[] = FACES) => { for (const [na, nd] of faces) { const e = na ? P2 : L; pan(vitres, na, nd, -e, e, y1, y2, couleur, 0, [0, 0, Math.max(1, Math.round((e * 2) / 2.7)) / 8, 0, Math.max(1, Math.round((e * 2) / 2.7)) / 8, Math.max(1, Math.round((y2 - y1) / 2.8)) / 8, 0, Math.max(1, Math.round((y2 - y1) / 2.8)) / 8]); } };

  if (b.forme === "donjon" || b.forme === "tourelle") {
    // Tour de pierre à huit pans, légèrement talutée, créneaux ébréchés ; le donjon garde un chemin de ronde saillant et des baies sombres.
    const grand = b.forme === "donjon", r = L * 1.05, tete = haut + H, n = 8, pt = (k: number, k2: number, h: number) => p(Math.cos((k / n) * Math.PI * 2) * k2, Math.sin((k / n) * Math.PI * 2) * k2, h);
    const anneau = (r1: number, r2: number, h1: number, h2: number, couleur: number) => { for (let k = 0; k < n; k++) { const m = ((k + 0.5) / n) * Math.PI * 2; unis.face([pt(k, r1, h1), pt(k + 1, r1, h1), pt(k + 1, r2, h2), pt(k, r2, h2)], normale(Math.cos(m), Math.sin(m)), k % 2 ? couleur : couleur - 0x080807); } };
    anneau(r * 1.18, r, y0, haut + 2, 0x8a7f6c); anneau(r, r * 0.94, haut + 2, tete, PIERRE);
    const crete = grand ? r * 1.06 : r * 0.94;
    if (grand) { anneau(r * 0.94, crete, tete - 1.2, tete - 0.5, 0x6e665a); anneau(crete, crete, tete - 0.5, tete + 0.4, PIERRE_CLAIRE); }
    const yc = grand ? tete + 0.4 : tete;
    for (let k = 0; k < n; k++) { const h = yc + (k === 2 || k === 3 ? 0.35 : 1.1 + ((k * 5) % 3) * 0.25), m = ((k + 0.5) / n) * Math.PI * 2, a = pt(k + 0.18, crete, yc), q = pt(k + 0.82, crete, yc); unis.face([a, q, [q[0], h, q[2]], [a[0], h, a[2]]], normale(Math.cos(m), Math.sin(m)), PIERRE_CLAIRE); }
    for (let k = 0; k < n; k++) unis.face([pt(k, crete, yc), pt(k + 1, crete, yc), pt(k, 0, yc), pt(k, 0, yc)], [0, 1, 0], PIERRE_OMBRE);
    for (const [k, part] of grand ? [[0, 0.35], [2, 0.55], [4, 0.4], [6, 0.7]] : [[1, 0.6], [5, 0.45]]) { const m = ((k + 0.5) / n) * Math.PI * 2, e = r * (1 - 0.06 * part) * Math.cos(Math.PI / n) + 0.06, o = (u: number, h: number) => p(Math.cos(m) * e - Math.sin(m) * u, Math.sin(m) * e + Math.cos(m) * u, h), h = haut + H * part; unis.face([o(-0.45, h), o(0.45, h), o(0.45, h + 1.5), o(-0.45, h + 1.5)], normale(Math.cos(m), Math.sin(m)), PIERRE_OMBRE); }
  } else if (b.forme === "courtine") {
    // Mur d'enceinte en ruine : il suit le terrain, crête inégale.
    const n = Math.max(1, Math.round((L * 2) / 4)), ici = (a: number) => { const q = p(a, 0, 0); return sol(q[0], q[2]); }, k0 = Math.abs(Math.round(b.x + b.z * 3));
    for (let k = 0; k < n; k++) {
      const a1 = -L + (k * L * 2) / n, a2 = -L + ((k + 1) * L * 2) / n, g1 = ici(a1), g2 = ici(a2), h = H * (0.6 + (((k0 + k * 7) % 5) / 5) * 0.55);
      for (const v of [-1, 1]) unis.face([p(a1, v * P2, g1 - 0.6), p(a2, v * P2, g2 - 0.6), p(a2, v * P2, g2 + h), p(a1, v * P2, g1 + h)], normale(0, v), k % 2 ? PIERRE : PIERRE_CLAIRE);
      unis.face([p(a1, P2, g1 + h), p(a2, P2, g2 + h), p(a2, -P2, g2 + h), p(a1, -P2, g1 + h)], [0, 1, 0], 0x7f776a);
      for (const [a, g, v] of [[a1, g1, -1], [a2, g2, 1]]) unis.face([p(a, -P2, g - 0.6), p(a, P2, g - 0.6), p(a, P2, g + h), p(a, -P2, g + h)], normale(v, 0), PIERRE);
    }
  } else if (b.forme === "tribune") {
    // Gradins en marches de couleur, dos et pignons en béton, grand auvent de tôle sur poteaux ; les gradins regardent vers -d.
    const rangs = 6, pied = y + 1.6, sommet = y + H - 3.5;
    pan(unis, 0, -1, -L, L, y0, pied, BETON); pan(unis, 0, 1, -L, L, y0, y + H - 3, BARDAGE_SOMBRE);
    for (let k = 0; k < rangs; k++) {
      const d1 = -P2 + (k * P2 * 2) / rangs, d2 = -P2 + ((k + 1) * P2 * 2) / rangs, h1 = pied + ((sommet - pied) * k) / rangs, h2 = pied + ((sommet - pied) * (k + 1)) / rangs;
      unis.face([p(-L, d2, h1), p(L, d2, h1), p(L, d1, h1), p(-L, d1, h1)], [0, 1, 0], SIEGES[k % 3]); unis.face([p(L, d2, h1), p(-L, d2, h1), p(-L, d2, h2), p(L, d2, h2)], normale(0, -1), BETON);
      for (const v of [-1, 1]) unis.face([p(v * L, d1, y0), p(v * L, d2, y0), p(v * L, d2, h1), p(v * L, d1, h1)], normale(v, 0), BETON);
    }
    const t1 = y + H - 1.6, t2 = y + H;
    for (const v of [1, -1]) unis.face([p(-L, P2 + 0.4, t2), p(L, P2 + 0.4, t2), p(L, -P2 * 0.8, t1), p(-L, -P2 * 0.8, t1)], [0, v, 0], v > 0 ? ZINC : ARDOISE);
    pan(unis, 0, -1, -L, L, t1 - 0.5, t1, CADRE, -P2 * 0.2);
    for (let a = -L + 1; a <= L; a += 25) for (const [na, nd] of FACES) { const q = (e: number, h: number) => p(a + (na ? na * 0.25 : e), P2 - 0.6 + (nd ? nd * 0.25 : e), h); unis.face([q(-0.25, sommet), q(0.25, sommet), q(0.25, t2 - 0.3), q(-0.25, t2 - 0.3)], normale(na, nd), CADRE); }
  } else if (b.forme === "stands") {
    // Bâtiment des stands : portes de garage au sol, bandeau, étage vitré sur toute la longueur, toit plat débordant.
    const rdc = y + 4.2, n = Math.round((L * 2) / 7.5);
    caisse(L, P2, y0, rdc, ENDUIT);
    for (const v of [-1, 1]) for (let k = 0; k < n; k++) { const a = -L + ((k + 0.5) * L * 2) / n; pan(unis, 0, v, v * a - 2.6, v * a + 2.6, haut, rdc - 0.7, k % 4 === 3 ? BARDAGE_SOMBRE : PORTE, 0.06); }
    for (const v of [-1, 1]) pan(unis, 0, v, -L, L, rdc, rdc + 0.6, BARDAGE_SOMBRE, 0.1);
    etages(rdc + 0.6, y + H - 0.5, 0xdfe1de); caisse(L + 0.9, P2 + 1.4, y + H - 0.5, y + H, CADRE, ZINC);
    for (let a = -L + 20; a < L; a += 45) caisse2(a, 0, 4, 3, y + H, y + H + 2, BARDAGE);
  } else if (b.forme === "vigie") {
    // Tour de contrôle : socle vitré bas, fût étroit à bandeaux, salle vitrée en surplomb et antenne.
    etages(y0, y + 7, 0xe9e3d4); dessus(L, P2, y + 7, ARDOISE);
    caisse(L * 0.34, P2 * 0.34, y + 7, y + H - 5, ENDUIT);
    caisse(L * 0.62, P2 * 0.68, y + H - 5, y + H - 4.4, CADRE); caisse(L * 0.56, P2 * 0.62, y + H - 4.4, y + H - 1.4, VITRE); caisse(L * 0.68, P2 * 0.74, y + H - 1.4, y + H - 0.8, CADRE, ZINC);
    caisse(0.15, 0.15, y + H - 0.8, y + H + 5, BARDAGE_SOMBRE);
  } else {
    // Hangar : soubassement, bardage nervuré, toit en tôle arrondie, grandes portes coulissantes et bandeau de fenêtres.
    const egout = y + H * 0.68, faite = y + H, n = 6, arc = (k: number) => { const u = (k / n) * Math.PI; return [-Math.cos(u) * P2, egout + Math.sin(u) * (faite - egout)] as const; };
    for (const [na, nd] of FACES) { const e = na ? P2 : L; pan(unis, na, nd, -e, e, y0, y + 1, BETON); pan(unis, na, nd, -e, e, y + 1, egout, BARDAGE); for (let u = -e + 6; u < e - 1; u += 6) pan(unis, na, nd, u - 0.12, u + 0.12, y + 1, egout, BARDAGE_SOMBRE, 0.05); }
    for (let k = 0; k < n; k++) {
      const [d1, h1] = arc(k), [d2, h2] = arc(k + 1), m = Math.PI * ((k + 0.5) / n), nd = -Math.cos(m), ny = Math.sin(m) * 1.6, ln = Math.hypot(nd, ny);
      unis.face([p(-L - 0.3, d1, h1), p(L + 0.3, d1, h1), p(L + 0.3, d2, h2), p(-L - 0.3, d2, h2)], normale(0, nd / ln, ny / ln), k % 2 ? ZINC : 0x808990);
      for (const v of [-1, 1]) unis.face([p(v * L, d1, egout), p(v * L, d2, egout), p(v * L, d2, h2), p(v * L, d1, h1)], normale(v, 0), BARDAGE);
    }
    for (const v of [-1, 1]) {
      for (let k = -1; k <= 1; k++) pan(unis, v, 0, k * P2 * 0.5 - P2 * 0.2, k * P2 * 0.5 + P2 * 0.2, haut, y + H * 0.56, k ? PORTE : BARDAGE_SOMBRE, 0.09);
      etages(egout - 2, egout - 0.4, 0xb9c2c6, [[0, v]]);
    }
  }
  function caisse2(a: number, d: number, demiL: number, demiP: number, y1: number, y2: number, couleur: number) {
    for (const [na, nd] of FACES) { const q = (e: number, h: number) => (na ? p(a + na * demiL, d - e * na, h) : p(a + e * nd, d + nd * demiP, h)), e = na ? demiP : demiL; unis.face([q(-e, y1), q(e, y1), q(e, y2), q(-e, y2)], normale(na, nd), couleur); }
    unis.face([p(a - demiL, d + demiP, y2), p(a + demiL, d + demiP, y2), p(a + demiL, d - demiP, y2), p(a - demiL, d - demiP, y2)], [0, 1, 0], ZINC);
  }
}
