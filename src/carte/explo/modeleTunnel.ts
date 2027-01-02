// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Dessin des tunnels d'une tuile : deux maillages pour tous (béton, éclairage), d'après le tube de `tunnels.ts`. */
import * as THREE from "three";
import type { DonneesMonde, PointRoute } from "../types.ts";
import { Lot } from "./bati.ts";
import { BANQUETTE, DALLE, demiTube, DEVANT, HAUT_TUBE, type Tete } from "./tunnels.ts";

const SOL = 0x44474a, PLINTHE = 0x767b80, PAROI = 0xc9ccc8, VOUTE = 0x6d7175, TROTTOIR = 0x9a9c9a, FRONTON = 0xaeb0ab, COURONNEMENT = 0xc4c6c1, AILE = 8, RETRAIT = 8;
const LUMIERE = new THREE.MeshBasicMaterial({ color: 0xffe9c0, toneMapped: false });

export function* construireTunnels(donnees: DonneesMonde, beton: THREE.Material): Generator<void, THREE.Object3D[]> {
  const T = donnees.explo?.tunnels; if (!T) return []; const lot = new Lot(), feux = new Lot(), t = donnees.tuile, ici = (p: { x: number; z: number }) => !t || (p.x >= t.x && p.x < t.x + t.cote && p.z >= t.z && p.z < t.z + t.cote);
  for (const r of T.routes) {
    if (r.voisine) continue; const P = r.points, n = P.length, d = demiTube(r), demi = r.largeur / 2, pres = (k: number) => T.tetes.some((q) => q.r === r && (q.debut ? P[k].s : P[n - 1].s - P[k].s) < 16);
    for (let i = 0; i < n - 1; i++) {
      if (i % 20 === 19) yield; const a = P[i], b = P[i + 1], pt = (p: PointRoute, lat: number, h: number) => [p.x - p.tz * lat, p.y + h, p.z + p.tx * lat], bande = (l0: number, h0: number, l1: number, h1: number, nn: readonly number[], c: number, l = lot) => l.vers([pt(a, l0, h0), pt(a, l1, h1), pt(b, l1, h1), pt(b, l0, h0)], nn, c), H = T.hautDe(r, i), toit = H < HAUT_TUBE ? H : H + DALLE;
      bande(-d, H, d, H, [0, -1, 0], VOUTE);
      for (const c of [1, -1] as const) {
        const nx = a.tz * c, nz = -a.tx * c;
        for (const [u, v] of T.paroi(r, i, c)) { const bande = (l0: number, h0: number, l1: number, h1: number, nn: readonly number[], coul: number) => { const en = (t: number, l: number, h: number) => { const A = pt(a, l, h), B = pt(b, l, h); return A.map((q, k) => q + (B[k] - q) * t); }; lot.vers([en(u, l0, h0), en(u, l1, h1), en(v, l1, h1), en(v, l0, h0)], nn, coul); }; bande(demi * c, 0.02, (demi + BANQUETTE) * c, 0.02, [0, 1, 0], TROTTOIR); bande(d * c, -0.3, d * c, 1.1, [nx, 0, nz], PLINTHE); bande(d * c, 1.1, d * c, H, [nx, 0, nz], PAROI); }
        if (r.terrePlein) { bande(0.25 * c, 0, 0.25 * c, 1.1, [-nx, 0, -nz], PLINTHE); bande(0.25 * c, 1.1, 0.25 * c, H, [-nx, 0, -nz], PAROI); }
        if (Math.floor(a.s / 10) !== Math.floor(b.s / 10) || i === 0) { const m = r.terrePlein ? (demi + 0.25) / 2 : demi * 0.5; bande((m - 0.22) * c, H - 0.06, (m + 0.22) * c, H - 0.06, [0, -1, 0], 0xffffff, feux); }
        if (pres(i)) bande(d * c, toit, (d + 0.3) * c, -0.5, [-nx, 0, -nz], FRONTON);
      }
      if (pres(i)) bande(-d - 0.3, toit, d + 0.3, toit, [0, 1, 0], FRONTON);
    }
  }
  for (const q of T.salles.values()) if (ici(q)) {
    for (const [a, b, c, d] of T.murs(q)) { const m = Math.hypot(q.x - a, q.z - b) || 1; lot.vers([[a, q.y - 0.3, b], [c, q.y - 0.3, d], [c, q.y + HAUT_TUBE, d], [a, q.y + HAUT_TUBE, b]], [(q.x - a) / m, 0, (q.z - b) / m], PAROI); }
    if (q.ouverte) for (let k = 0; k < 16; k++) { const en = (j: number, h: number) => [q.x + Math.cos((Math.PI * j) / 8) * q.rayon, q.y + h, q.z + Math.sin((Math.PI * j) / 8) * q.rayon]; for (const [h, n, coul] of [[-0.05, 1, SOL], [HAUT_TUBE + 0.02, -1, VOUTE]]) lot.vers([[q.x, q.y + h, q.z], en(k, h), en(k + 0.5, h), en(k + 1, h)], [0, n, 0], coul); }
    yield;
  }
  for (const q of T.tetes) if (ici(q)) { fronton(donnees, q, lot); yield; }
  const out: THREE.Object3D[] = [], m = lot.maillage(beton), f = feux.maillage(LUMIERE); if (m) out.push(m); if (f) { f.castShadow = f.receiveShadow = false; out.push(f); } return out;
}

/** Mur de tête : il ferme le talus autour de l'ouverture, et sa couverture rejoint le terrain derrière lui. */
function fronton(donnees: DonneesMonde, q: Tete, lot: Lot) {
  const pt = (lat: number, au: number, y: number) => [q.x - q.tz * lat + q.tx * au, y, q.z + q.tx * lat + q.tz * au], sol = (lat: number, au: number) => donnees.hauteurNaturelle(...([0, 2].map((k) => pt(lat, au, 0)[k]) as [number, number]));
  const L = q.demi + AILE, nb = Math.ceil(2 * L), lats = Array.from({ length: nb + 1 }, (_, i) => -L + (2 * L * i) / nb); for (const s of [-1, 1]) { let m = 0; lats.forEach((v, i) => { if (Math.abs(v - s * q.demi) < Math.abs(lats[m] - s * q.demi)) m = i; }); lats[m] = s * q.demi; }
  const brut = lats.map((l) => Math.max(...[0.8, 3, 5, RETRAIT].map((au) => sol(l, au)), Math.abs(l) < q.demi + 1 ? q.y + HAUT_TUBE + DALLE : -Infinity) + 0.3), haut = brut.map((_, i) => Math.max(...[-2, -1, 0, 1, 2].map((k) => brut[Math.min(nb, Math.max(0, i + k))] - Math.abs(k) * 0.35)));
  // Murs en aile : ils tiennent le talus devant l'entrée.
  for (const c of [1, -1]) for (let k = 0, M = 7; k < M; k++) { const a0 = (-DEVANT * k) / M, a1 = (-DEVANT * (k + 1)) / M, h = (au: number) => Math.min(q.y + HAUT_TUBE + DALLE + 0.3, Math.max(...[0.5, 3, 6].map((e) => sol(c * (q.demi + e), au))) + 0.25), h0 = h(a0), h1 = h(a1), d = q.demi * c, e = (q.demi + 7) * c, n = [q.tz * c, 0, -q.tx * c]; if (Math.max(h0, h1) < q.y + 0.8) continue; lot.vers([pt(d, a0, q.y - 1), pt(d, a1, q.y - 1), pt(d, a1, h1), pt(d, a0, h0)], n, FRONTON); lot.vers([pt(d, a0, h0), pt(d, a1, h1), pt(e, a1, sol(e, a1) - 0.04), pt(e, a0, sol(e, a0) - 0.04)], [0, 1, 0], new THREE.Color(...donnees.explo!.couleurSol(q.x, q.z)).getHex()); }
  const face = [-q.tx, 0, -q.tz], [cr, cv, cb] = donnees.explo!.couleurSol(q.x + q.tx * 6, q.z + q.tz * 6), herbe = new THREE.Color(cr, cv, cb).getHex();
  for (let i = 0; i < nb; i++) {
    const a = lats[i], b = lats[i + 1], dans = Math.abs((a + b) / 2) < q.demi, bas = (l: number) => (dans ? q.y + HAUT_TUBE : Math.min(q.y, sol(l, -3)) - 1.5);
    lot.vers([pt(a, 0, bas(a)), pt(b, 0, bas(b)), pt(b, 0, haut[i + 1] - 0.35), pt(a, 0, haut[i] - 0.35)], face, FRONTON); lot.vers([pt(a, -0.12, haut[i] - 0.35), pt(b, -0.12, haut[i + 1] - 0.35), pt(b, -0.12, haut[i + 1]), pt(a, -0.12, haut[i])], face, COURONNEMENT);
    lot.vers([pt(a, -0.12, haut[i]), pt(b, -0.12, haut[i + 1]), pt(b, 0.5, haut[i + 1]), pt(a, 0.5, haut[i])], [0, 1, 0], COURONNEMENT); lot.vers([pt(a, 0.5, haut[i] - 0.05), pt(b, 0.5, haut[i + 1] - 0.05), pt(b, RETRAIT, sol(b, RETRAIT) - 0.04), pt(a, RETRAIT, sol(a, RETRAIT) - 0.04)], [0, 1, 0], herbe);
  }
}
