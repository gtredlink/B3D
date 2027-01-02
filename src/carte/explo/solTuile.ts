// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Terrain d'une tuile de lieu réel : 4 × 4 carrés de 250 m, mailles de 5 m près du joueur et de 21 m au loin.
 * Près du joueur, les mailles que longe une route sont coupées en deux ou en quatre et suivent le sol des roues jusqu'à la rive. Deux mailles voisines partagent leurs sommets :
 * sur leur bord commun, la plus fine prend la hauteur de la plus large. Un seul maillage, sans jour ni marche.
 */
import * as THREE from "three";
import { borne } from "../../physique/maths.ts";
import type { Carte, DonneesMonde } from "../types.ts";

export class SolTuile {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private carres: { fin: THREE.Mesh | null; loin: THREE.Mesh | null }[] = Array.from({ length: 16 }, () => ({ fin: null, loin: null }));
  private donnees: DonneesMonde; private carte: Carte; private matiere: THREE.Material; private groupe: THREE.Group;
  constructor(donnees: DonneesMonde, carte: Carte, matiere: THREE.Material, groupe: THREE.Group) { this.donnees = donnees; this.carte = carte; this.matiere = matiere; this.groupe = groupe; }

  /** Construit un carré par petites étapes. Le bord porte une jupe : jamais de jour entre deux finesses ni au bord de la zone. */
  *carre(k: number, fin: boolean): Generator<void> {
    if (fin && this.carte.mailleFine) return yield* this.carreCousu(k);
    const t = this.donnees.tuile!, C = t.cote / 4, n = fin ? 50 : 12, pas = C / n, x0 = t.x + (k % 4) * C, z0 = t.z + Math.floor(k / 4) * C, N = n + 3;
    const pos = new Float32Array(N * N * 3), col = new Uint8Array(N * N * 4), nor = new Float32Array(N * N * 3), ys = new Float32Array(N * N);
    const terrain = (x: number, z: number) => this.carte.hauteurTerrainRendu!(x, z, fin ? 0 : pas);
    for (let j = 0; j < N; j++) { if (fin || j % 3 === 2) yield; for (let i = 0; i < N; i++) ys[j * N + i] = terrain(x0 + (i - 1) * pas, z0 + (j - 1) * pas); }
    for (let j = 0; j < N; j++) { if (j % 6 === 5) yield; for (let i = 0; i < N; i++) {
      const q = j * N + i, ib = Math.min(n, Math.max(0, i - 1)), jb = Math.min(n, Math.max(0, j - 1)), jupe = ib !== i - 1 || jb !== j - 1, w = (jb + 1) * N + ib + 1, x = x0 + ib * pas, z = z0 + jb * pas;
      pos[q * 3] = x; pos[q * 3 + 1] = jupe ? this.pied(x, ys[w], z, fin ? 6 : pas) : ys[w]; pos[q * 3 + 2] = z;
      const nx = ys[w - 1] - ys[w + 1], nz = ys[w - N] - ys[w + N], l = Math.hypot(nx, 2 * pas, nz); nor[q * 3] = nx / l; nor[q * 3 + 1] = (2 * pas) / l; nor[q * 3 + 2] = nz / l;
      const c = this.donnees.explo!.couleurSol(x, z); for (let b = 0; b < 3; b++) col[q * 4 + b] = borne(c[b], 0, 1) * 255; col[q * 4 + 3] = 255;
    } }
    const perce = fin ? this.percer(pos) : undefined;
    const idx = new Uint16Array((N - 1) * (N - 1) * 6); let e = 0; for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { if (perce && i % 10 === 9) yield; const a = j * N + i; if (!perce?.(a, a + N, a + 1)) { idx[e++] = a; idx[e++] = a + N; idx[e++] = a + 1; } if (!perce?.(a + N, a + N + 1, a + 1)) { idx[e++] = a + N; idx[e++] = a + N + 1; idx[e++] = a + 1; } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 4, true)); g.setIndex(new THREE.BufferAttribute(e < idx.length ? idx.slice(0, e) : idx, 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, this.matiere), c = this.carres[k]; m.receiveShadow = true; m.visible = false; this.groupe.add(m); if (fin) c.fin = m; else c.loin = m;
  }
  /** Entrée de tunnel : le talus s'y arrête, aucun triangle ne barre le passage. Rend le test d'un triangle, ou rien sans tunnel dans la tuile. */
  private percer(pos: ArrayLike<number>): ((...q: number[]) => boolean) | undefined {
    const T = this.donnees.explo?.tunnels; if (!T?.routes.length) return undefined;
    return (...q) => { const [A, B, C] = q.map((k) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]); if (!T.presque((A[0] + B[0] + C[0]) / 3, (A[2] + B[2] + C[2]) / 3)) return false; for (let u = 0; u <= 6; u++) for (let v = 0; u + v <= 6; v++) { const w = 6 - u - v, m = [0, 1, 2].map((k) => (A[k] * u + B[k] * v + C[k] * w) / 6); if (T.creux(m[0], m[2], m[1])) return true; } return false; };
  }
  /** Bas de la jupe d'un carré : 6 m plus bas, mais jamais à travers le plafond d'un tunnel. */
  private pied(x: number, y: number, z: number, marge: number): number { const t = this.donnees.explo?.tunnels?.en(x, z, marge), c = t ? t.y + t.haut + 0.05 : -Infinity; return y > c - 0.3 ? Math.max(y - 6, Math.min(y, c)) : y - 6; }
  private *carreCousu(k: number): Generator<void> {
    const t = this.donnees.tuile!, C = t.cote / 4, n = 50, pas = C / n, x0 = t.x + (k % 4) * C, z0 = t.z + Math.floor(k / 4) * C, N = 4 * n + 1, q = pas / 4, M = n + 2;
    // Hauteurs et marges gardées : la découpe et le maillage lisent les mêmes points.
    const LARGE = N + 8, H = new Float64Array(LARGE * LARGE).fill(NaN), R = new Float32Array(LARGE * LARGE), brut = (a: number, b: number) => { const c = (b + 4) * LARGE + a + 4; if (Number.isNaN(H[c])) { const x = x0 + a * q, z = z0 + b * q; H[c] = this.carte.hauteurTerrainRendu!(x, z, 0); R[c] = this.carte.couverture!(); } return H[c]; };
    /** Plus petit nombre de coupes qui garde le terrain à 10 cm près le long de la route, 20 cm dans les talus, et sous ce qui le couvre ailleurs. Sur un talus seul, le milieu des côtés dit déjà s'il est droit. */
    const couper = (i: number, j: number, rive: boolean): number => {
      const A = i * 4, B = j * 4, visible = rive ? 0.1 : 0.2; for (const m of [1, 2]) { const saut = rive || m === 2 ? 1 : 2;
        const e = 4 / m; let bon = true;
        for (let b = 0; b <= 4 && bon; b += saut) for (let a = 0; a <= 4; a += saut) { const u0 = Math.min(m - 1, Math.floor(a / e)) * e, v0 = Math.min(m - 1, Math.floor(b / e)) * e, u = (a - u0) / e, v = (b - v0) / e; if ((u === 0 || u === 1) && (v === 0 || v === 1)) continue;
          const y1 = brut(A + u0, B + v0 + e), y2 = brut(A + u0 + e, B + v0), y = u + v <= 1 ? brut(A + u0, B + v0) * (1 - u - v) + y2 * u + y1 * v : brut(A + u0 + e, B + v0 + e) * (u + v - 1) + y1 * (1 - u) + y2 * (1 - v), h = brut(A + a, B + b), r = R[(B + b + 4) * LARGE + A + a + 4]; if (y > h + (r || visible) || y < h - (r > 0.1 ? 1 : visible)) { bon = false; break; } }
        if (bon) return m;
      } return 4;
    };
    // Découpe de chaque maille, avec un rang de voisines pour que deux carrés s'accordent sur leur bord.
    const fins = new Uint8Array(M * M); for (let j = 0, vus = 0; j < M; j++) { yield; for (let i = 0; i < M; i++) { const voir = this.carte.mailleFine!(x0 + (i - 0.5) * pas, z0 + (j - 0.5) * pas); fins[j * M + i] = voir ? couper(i - 1, j - 1, voir === 2) : 1; if ((vus += voir * voir) >= 12) { vus = 0; yield; } } }
    const finesse = (i: number, j: number) => fins[(j + 1) * M + i + 1];
    /** Hauteur d'un point de la grille fine ; sur le bord d'une maille plus large, celle de son arête. */
    const hauteur = (a: number, b: number): number => {
      const i = Math.floor(a / 4), j = Math.floor(b / 4), u = a - i * 4, v = b - j * 4; if ((u === 0) === (v === 0)) return brut(a, b);
      const m = u === 0 ? Math.min(finesse(i - 1, j), finesse(i, j)) : Math.min(finesse(i, j - 1), finesse(i, j)), e = 4 / m, w = u + v, r = w % e; if (!r) return brut(a, b);
      return u === 0 ? brut(a, b - r) + ((brut(a, b - r + e) - brut(a, b - r)) * r) / e : brut(a - r, b) + ((brut(a - r + e, b) - brut(a - r, b)) * r) / e;
    };
    const teintes = new Float32Array((n + 1) * (n + 1) * 3); for (let j = 0; j <= n; j++) { if (j % 8 === 7) yield; for (let i = 0; i <= n; i++) teintes.set(this.donnees.explo!.couleurSol(x0 + i * pas, z0 + j * pas), (j * (n + 1) + i) * 3); }
    const rang = new Int32Array(N * N).fill(-1), P: number[] = [], K: number[] = [], idx: number[] = [], sommet = (a: number, b: number) => {
      const c = b * N + a; if (rang[c] >= 0) return rang[c]; const i = Math.min(n - 1, a >> 2), j = Math.min(n - 1, b >> 2), u = a / 4 - i, v = b / 4 - j, o = (j * (n + 1) + i) * 3, s = o + (n + 1) * 3; P.push(x0 + a * q, hauteur(a, b), z0 + b * q);
      for (let d = 0; d < 3; d++) K.push((teintes[o + d] * (1 - u) + teintes[o + 3 + d] * u) * (1 - v) + (teintes[s + d] * (1 - u) + teintes[s + 3 + d] * u) * v); return (rang[c] = P.length / 3 - 1);
    };
    const perce = this.percer(P);
    for (let j = 0; j < n; j++) { yield; for (let i = 0; i < n; i++) { if (i === 25) yield; const f = finesse(i, j), e = 4 / f; for (let b = 0; b < f; b++) for (let a = 0; a < f; a++) { const A = i * 4 + a * e, B = j * 4 + b * e, s0 = sommet(A, B), s1 = sommet(A, B + e), s2 = sommet(A + e, B), s3 = sommet(A + e, B + e); if (!perce?.(s0, s1, s2)) idx.push(s0, s1, s2); if (!perce?.(s1, s3, s2)) idx.push(s1, s3, s2); } } }
    yield; const nb = P.length / 3, nor = new Float32Array((nb + 4 * 4 * n * 2 + 8) * 3);
    for (let f = 0; f < idx.length; f += 3) { const a = idx[f] * 3, b = idx[f + 1] * 3, c = idx[f + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx; for (const s of [a, b, c]) { nor[s] += X; nor[s + 1] += Y; nor[s + 2] += Z; } }
    // Au bord du carré, la pente est lue de part et d'autre : le carré voisin trouve la même.
    for (let c = 0; c < N * N; c++) { if (c % 8000 === 7999) yield; const s = rang[c] * 3; if (s < 0) continue; const a = c % N, b = (c - a) / N; if (a === 0 || b === 0 || a === N - 1 || b === N - 1) { nor[s] = brut(a - 4, b) - brut(a + 4, b); nor[s + 1] = 2 * pas; nor[s + 2] = brut(a, b - 4) - brut(a, b + 4); } const l = Math.hypot(nor[s], nor[s + 1], nor[s + 2]) || 1; nor[s] /= l; nor[s + 1] /= l; nor[s + 2] /= l;
      // Trop raide pour de l'herbe : enrochement.
      const pierre = borne((0.8 - nor[s + 1]) / 0.16, 0, 1); if (pierre > 0) for (const [d, v] of [0.36, 0.34, 0.3].entries()) K[s + d] += (v * (0.9 + 0.2 * (((a * 7 + b * 13) % 5) / 4)) - K[s + d]) * pierre; }
    yield; // Jupe : jamais de jour entre deux finesses ni au bord de la zone.
    const jupe = (pts: number[], sens: boolean) => { let avant: [number, number] | null = null; for (const c of pts) { const s = rang[c]; if (s < 0) continue; const b = P.length / 3; P.push(P[s * 3], this.pied(P[s * 3], P[s * 3 + 1], P[s * 3 + 2], 6), P[s * 3 + 2]); K.push(K[s * 3], K[s * 3 + 1], K[s * 3 + 2]); for (let d = 0; d < 3; d++) nor[b * 3 + d] = nor[s * 3 + d]; if (avant) { const [S, B] = avant; if (sens) idx.push(S, B, s, B, b, s); else idx.push(S, s, B, B, s, b); } avant = [s, b]; } };
    const bord = Array.from({ length: N }, (_, i) => i); jupe(bord, false); jupe(bord.map((i) => (N - 1) * N + i), true); jupe(bord.map((i) => i * N), true); jupe(bord.map((i) => i * N + N - 1), false);
    const V = P.length / 3, col = new Uint8Array(V * 4); for (let s = 0; s < V; s++) { for (let d = 0; d < 3; d++) col[s * 4 + d] = borne(K[s * 3 + d], 0, 1) * 255; col[s * 4 + 3] = 255; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor.slice(0, V * 3), 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 4, true)); g.setIndex(new THREE.BufferAttribute(V > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, this.matiere); m.receiveShadow = true; m.visible = false; this.groupe.add(m); this.carres[k].fin = m;
  }
  /** Montre la bonne finesse de chaque carré, rend le premier à affiner (-1 : aucun), libère ce qui est loin. */
  regler(x: number, z: number): number {
    const t = this.donnees.tuile!, C = t.cote / 4; let voulu = -1, d0 = 320;
    this.carres.forEach((c, k) => {
      const d = Math.hypot(Math.max(0, Math.abs(x - t.x - ((k % 4) + 0.5) * C) - C / 2), Math.max(0, Math.abs(z - t.z - (Math.floor(k / 4) + 0.5) * C) - C / 2));
      if (c.fin && d > 480) { this.groupe.remove(c.fin); c.fin.geometry.dispose(); c.fin = null; }
      if (!c.fin && d < d0) { d0 = d; voulu = k; }
      if (c.fin) c.fin.visible = true; if (c.loin) c.loin.visible = !c.fin;
    });
    return voulu;
  }
}
