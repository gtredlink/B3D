// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Rendu d'un circuit : rubans continus (chaussée, cuvettes, vibreurs, accotements, glissières), repères, départ et massifs forestiers. */
import * as THREE from "three";
import { balisesFreinage, COURBURE_VIBREUR, creuxPiste, DEMI_ACCES, JEU_ACCES, LARGEUR_BASE, LARGEUR_VIBREUR, portailAcces, reculRails, surAcces, type PointsCircuit, VIBREURS_KART, VIBREURS_PETIT_CIRCUIT } from "./circuit.ts";
import { DecorKarting } from "./renduKarting.ts";
import { SolKarting } from "./karting.ts";
import { codes } from "./tuileReelle.ts";
import { DecorTouriste } from "./renduTouriste.ts";
import { zonesGrillages } from "../spectateurs.ts";
import type { Carte, DonneesMonde } from "./types.ts";

type P = readonly [number, number, number];
const BLOC = 240, PORTEE_BORD = 1100, PORTEE_PISTE = 2600, MASSIF = 500, PORTEE_MASSIF = 3200;

/** Faces colorées par sommet, sans indices : chaque face garde sa teinte franche. */
export class Faces {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  pos: number[] = []; col: number[] = []; private c = new THREE.Color();
  quad(a: P, b: P, c: P, d: P, coul: number | readonly number[], coul2 = coul) { // a, b au début, c, d plus loin ; vu de dessus a est à gauche
    const t = (k: number | readonly number[]) => (typeof k === "number" ? this.c.set(k).toArray() : k), p = t(coul), q = t(coul2);
    this.pos.push(...a, ...b, ...c, ...b, ...d, ...c); this.col.push(...p, ...p, ...q, ...p, ...q, ...q);
  }
  boite(cx: number, y0: number, cz: number, tx: number, tz: number, long: number, larg: number, haut: number, coul: number) {
    const s = (a: number, b: number, y: number): P => [cx + (tx * a * long) / 2 - (tz * b * larg) / 2, y, cz + (tz * a * long) / 2 + (tx * b * larg) / 2], y1 = y0 + haut;
    const f = (a: number, b: number, c: number, d: number) => this.quad(s(a, b, y0), s(c, d, y0), s(a, b, y1), s(c, d, y1), coul); f(-1, -1, -1, 1); f(-1, 1, 1, 1); f(1, 1, 1, -1); f(1, -1, -1, -1); this.quad(s(-1, -1, y1), s(-1, 1, y1), s(1, -1, y1), s(1, 1, y1), coul); this.quad(s(-1, 1, y0), s(-1, -1, y0), s(1, 1, y0), s(1, -1, y0), coul);
  }
  maillage(m: THREE.Material): THREE.Mesh | null { if (!this.pos.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3)); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.receiveShadow = true; return o; }
}

/** Enrobé de circuit : grain fin, trace de roulage, joints de reprise et filets blancs de rive. */
function textureEnrobe(beton: boolean): THREE.CanvasTexture {
  const t = document.createElement("canvas"); t.width = 256; t.height = 512; const c = t.getContext("2d")!; c.fillStyle = beton ? "#a9a69c" : "#4b4e54"; c.fillRect(0, 0, 256, 512);
  let g = 7; const alea = () => (g = (g * 16807) % 2147483647) / 2147483647;
  if (!beton) for (const [x, l, a] of [[70, 60, 0.10], [128, 80, 0.13], [186, 60, 0.10]]) { const d = c.createLinearGradient(x - l, 0, x + l, 0); d.addColorStop(0, "rgba(20,20,24,0)"); d.addColorStop(0.5, `rgba(20,20,24,${a})`); d.addColorStop(1, "rgba(20,20,24,0)"); c.fillStyle = d; c.fillRect(x - l, 0, l * 2, 512); }
  for (let i = 0; i < 9000; i++) { c.fillStyle = alea() > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.08)"; c.fillRect(alea() * 256, alea() * 512, 1 + alea(), 1 + alea() * 2); }
  if (beton) { c.fillStyle = "rgba(40,40,40,0.4)"; for (const y of [0, 171, 341]) c.fillRect(0, y, 256, 3); } else { c.fillStyle = "rgba(20,20,22,0.35)"; c.fillRect(130, 0, 1.5, 512); c.fillStyle = "#e9e8e2"; c.fillRect(4, 0, 4, 512); c.fillRect(248, 0, 4, 512); }
  const x = new THREE.CanvasTexture(t); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x;
}

export class DecorCircuit {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group();
  private blocs: { x: number; z: number; r: number; portee: number; o: THREE.Object3D }[] = [];
  private dx = Infinity; private dz = Infinity;

  private touriste?: DecorTouriste;

  constructor(donnees: DonneesMonde, carte: Carte) {
    const aire = donnees.reel!.touriste; if (aire) { this.touriste = new DecorTouriste(aire, carte, donnees.reel!.greffe?.herbe); this.groupe.add(this.touriste.groupe); }
    const { coupe, herbe } = donnees.reel!.greffe ?? {}; const { circuit: c, trace } = donnees.reel!, n = c.points.length, vibreur = trace.karting ? VIBREURS_KART : trace.abords ? VIBREURS_PETIT_CIRCUIT : { courbure: COURBURE_VIBREUR, largeur: LARGEUR_VIBREUR };
    const enrobe = this.matiere({ map: textureEnrobe(false), roughness: 0.8 }, -1), beton = this.matiere({ map: textureEnrobe(true), roughness: 0.85 }, -2), bords = this.matiere({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), surface = this.matiere({ vertexColors: true, roughness: 0.8 }, -1), feuillage = this.matiere({ vertexColors: true, roughness: 0.95, flatShading: true });
    // Ce que chaque tronçon sait de lui-même, ramené au tour complet
    const route = new Array<number>(n); donnees.routes.forEach((r, k) => { for (let i = 0; i < r.points.length - 1; i++) route[r.piste!.i0 + i] = k; });
    const creux = (i: number, d: number) => { const r = donnees.routes[route[i]]; return creuxPiste(r.piste!, i - r.piste!.i0, 0, d); };
    const extra = (i: number, cote: number) => { const r = donnees.routes[route[i]], s = cote > 0 ? r.surLargeurD! : r.surLargeurG!; return Math.max(0, s[i - r.piste!.i0] + LARGEUR_BASE / 2 - c.demi[i]); };
    const en = (i: number, d: number, dy = 0): P => { const p = c.points[i]; return [p.x - p.tz * d, p.y + p.devers * d + creux(i, d) + dy, p.z + p.tx * d]; };
    const auSol = (i: number, d: number, dy = 0): P => { const p = c.points[i], x = p.x - p.tz * d, z = p.z + p.tx * d; return [x, carte.hauteurSol(x, z) + dy, z]; };
    const pre = (i: number, d: number, dy: number): P => { const q = auSol(i, d, dy); return herbe ? [q[0], herbe(q[0], q[2], q[1]), q[2]] : q; };
    const rails = new Map<number, (typeof glissieres)[number][]>(), glissieres = carte.decor?.glissieres ?? [], balises = trace.karting ? [] : balisesFreinage(c);
    { let k = 0; const l = c.points; for (const s of glissieres) { let m = Infinity, b = k; for (let q = -6; q <= 40; q++) { const i = (k + q + n) % n, d = Math.hypot(l[i].x - s.x1, l[i].z - s.z1); if (d < m && l[i].tx * s.tx + l[i].tz * s.tz > 0.9) { m = d; b = i; } } if (m > 14) for (let i = 0; i < n; i += 2) { const d = Math.hypot(l[i].x - s.x1, l[i].z - s.z1); if (d < m) { m = d; b = i; } } k = b; const g = Math.floor(b / BLOC), t = rails.get(g); if (t) t.push(s); else rails.set(g, [s]); } }

    const annexes = trace.abords && new SolKarting(trace.abords), sousAnnexe = new WeakSet<P>();
    // Voies d'accès des secours : rangées avec le tronçon de piste d'où elles partent, sans maillage de plus.
    const voies = (trace.acces ?? []).map((l) => ({ l, q: portailAcces(c, l) })), surVoie = surAcces(trace.acces ?? []);
    for (let b = 0; b * BLOC < n; b++) {
      const i0 = b * BLOC, i1 = Math.min(n, i0 + BLOC), f = new Faces(), pos: number[] = [], uv: number[] = [], idx: number[] = [], posB: number[] = [], uvB: number[] = [], idxB: number[] = [], aire = new Faces();
      for (let k = i0; k <= i1; k++) {
        const i = k % n, w = c.demi[i], cv = trace.cuvettes.find((q) => i0 <= q.i1 && i1 >= q.i0), D = cv ? (cv.cote < 0 ? [-w, -Math.min(cv.d1, w - 0.05), -cv.d0, 0, w] : [-w, 0, cv.d0, Math.min(cv.d1, w - 0.05), w]) : [-w, 0, w], m = D.length;
        for (const d of D) { pos.push(...en(i, d, 0.022)); uv.push(0.5 + d / (2 * w), (k * c.pas) / 14); }
        if (k < i1) for (let q = 0; q < m - 1; q++) { const a = (k - i0) * m + q; idx.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); }
        if (cv && i >= cv.i0 && i <= cv.i1) { const o = posB.length / 3, d = Math.min(cv.d1, w - 0.05) * cv.cote, e = cv.d0 * cv.cote; for (const q of cv.cote < 0 ? [d, e] : [e, d]) { posB.push(...en(i, q, 0.032)); uvB.push(q === d ? 0 : 0.5, (k * c.pas) / 9); } if (k < i1 && i < cv.i1) idxB.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
        if (k === i1) break; const j = (k + 1) % n;
        for (const cote of [-1, 1]) {
          const quad = (l: Faces, a: P, a2: P, q: P, q2: P, c1: number | readonly number[], c2 = c1) => (cote > 0 ? l.quad(a, a2, q, q2, c1, c2) : l.quad(a2, a, q2, q, c1, c2)), eA = extra(i, cote), eB = extra(j, cote), wA = (c.demi[i] + eA) * cote, wB = (c.demi[j] + eB) * cote;
          if (eA > 0.02 || eB > 0.02) quad(aire, en(i, c.demi[i] * cote, 0.016), en(i, wA, 0.016), en(j, c.demi[j] * cote, 0.016), en(j, wB, 0.016), 0x53575e);
          else if ([k - (k % 2), k - (k % 2) + 1].some((q) => Math.abs(c.points[q % n].courbure) > vibreur.courbure)) for (const h of [0, 0.5]) {
            const mi = (u: P, v: P, t: number): P => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t, u[2] + (v[2] - u[2]) * t], a = en(i, wA, 0.03), e = en(j, wB, 0.03), a2 = auSol(i, wA + vibreur.largeur * cote, 0.045), e2 = auSol(j, wB + vibreur.largeur * cote, 0.045); quad(f, mi(a, e, h), mi(a2, e2, h), mi(a, e, h + 0.5), mi(a2, e2, h + 0.5), h ? 0xf1efe8 : trace.abords && !trace.abords.vert ? 0x8b8e92 : 0xc8352c);
          }
          // Accotement : suit le sol de la physique, puis plonge sous le terrain qui prend le relais ; coupé net devant une piste voisine.
          if (k % 2) continue; const j2 = (k + 2) % n, wC = (c.demi[j2] + extra(j2, cote)) * cote, vib = eA <= 0.02 && [i, j].some((q) => Math.abs(c.points[q].courbure) > vibreur.courbure), d0 = vib ? vibreur.largeur - 0.05 : 0, ps = [0, 1.4, 2.3, 3.2, 4.3, 5.4, 6.7, 8, 11.5]; let a = pre(i, wA + d0 * cote, -0.012), e = pre(j2, wC + d0 * cote, -0.012);
          for (let q = 1; q < ps.length; q++) {
            const dA = wA + ps[q] * cote, dB = wC + ps[q] * cote, bas = q === ps.length - 1 ? -0.7 : 0.005, a2 = pre(i, dA, bas), e2 = pre(j2, dB, bas);
            // Coupé seulement devant une autre chaussée : à l'intérieur d'une épingle, l'herbe va jusqu'au bout, sinon le terrain abaissé se voit.
            if (coupe && (coupe(a2[0], a2[2]) || coupe(e2[0], e2[2]) || coupe((a2[0] + e2[0]) / 2, (a2[2] + e2[2]) / 2))) break;
            if (carte.bordRoute!(a2[0], a2[2]) < 0.3 || carte.bordRoute!(e2[0], e2[2]) < 0.3) break;
            // Sous un bac à gravier ou un enrobé annexe, l'herbe passe dessous.
            if (annexes) for (const s of [a, e, a2, e2]) if (!sousAnnexe.has(s) && annexes.annexeEn(s[0], s[2])) { sousAnnexe.add(s); (s as unknown as number[])[1] -= 0.07; }
            const v = (((k * 7919 + q * 104729) % 97) / 97 - 0.5) * 0.03, s = donnees.reel!.couleurSol(a2[0], a2[2]), g = [0.19, 0.34, 0.08].map((u, w) => (ps[q] <= 3.2 ? u : u + (s[w] - u) * Math.min(1, (ps[q] - 3.2) / 8.3))).map((u) => u + v); quad(f, a, a2, e, e2, g); a = a2; e = e2;
          }
        }
      }
      for (const s of rails.get(b) ?? []) {
        if (coupe && (coupe(s.x1, s.z1) || coupe(s.x2, s.z2))) continue; // le garde-corps du pont prend le relais
        const h0 = s.deb ? 0.05 : 1, h1 = s.fin ? 0.05 : 1, p = (q: 1 | 2, y: number, d: number): P => (q === 1 ? [s.x1 + s.n1[0] * d, s.y1 + y * h0, s.z1 + s.n1[1] * d] : [s.x2 + s.n2[0] * d, s.y2 + y * h1, s.z2 + s.n2[1] * d]);
        for (const [y0, y1, d0, d1, k] of [[0.28, 0.42, 0, 0.06, 0x9ba2a9], [0.42, 0.56, 0.06, 0, 0xc4cad0], [0.62, 0.76, 0, 0.06, 0x9ba2a9], [0.76, 0.90, 0.06, 0, 0xc4cad0]]) f.quad(p(1, y0, d0), p(1, y1, d1), p(2, y0, d0), p(2, y1, d1), k);
        if (!s.deb) f.boite(s.x1 - s.n1[0] * 0.1, s.y1 - 0.5, s.z1 - s.n1[1] * 0.1, s.tx, s.tz, 0.09, 0.09, 1.36, 0x7b838d);
        if (s.chevron) { // plaque de virage, face au conducteur qui arrive
          const x = s.x1 - s.n1[0] * 0.75, z = s.z1 - s.n1[1] * 0.75, dir = s.cote, g = (a: number, y: number, av: number): P => [x - s.tz * a - s.tx * av, s.y1 + y, z + s.tx * a - s.tz * av]; f.boite(x, s.y1 - 0.4, z, s.tx, s.tz, 0.08, 0.08, 1.4, 0x707782); f.quad(g(-0.75, 1, 0), g(0.75, 1, 0), g(-0.75, 1.9, 0), g(0.75, 1.9, 0), 0xc8352c);
          for (const o of [-0.42, 0.18]) for (const [y0, y1] of [[1.06, 1.45], [1.84, 1.45]]) { const a = -dir * o, q = a - dir * 0.3; f.quad(g(a, y0, 0.03), g(a + 0.2, y0, 0.03), g(q, y1, 0.03), g(q + 0.2, y1, 0.03), 0xf4f1ea); }
        }
      }
      for (const { l, q } of voies) {
        const i = Math.round(q.s / c.pas) % n; if (i < i0 || i >= i1) continue;
        const pose = (x: number, z: number, dy: number): P => [x, Math.max(carte.hauteurSol(x, z), carte.hauteurTerrainRendu!(x, z)) + dy, z];
        // Points tous les 2 m, avec leur travers moyenné : le ruban tourne sans créneaux. Un bord qui mordrait sur la chaussée ou son vibreur est ramené à leur lisière.
        const axe: [number, number][] = [[l[0] / 10, l[1] / 10]], e0 = DEMI_ACCES;
        for (let k = 0; k + 3 < l.length; k += 2) { const ax = l[k] / 10, az = l[k + 1] / 10, dx = l[k + 2] / 10 - ax, dz = l[k + 3] / 10 - az, m = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 2)); for (let j = 1; j <= m; j++) axe.push([ax + (dx * j) / m, az + (dz * j) / m]); }
        const bords2 = axe.map(([x0, z0], j) => {
          const [ax, az] = axe[Math.max(0, j - 2)], [bx, bz] = axe[Math.min(axe.length - 1, j + 2)], L = Math.hypot(bx - ax, bz - az) || 1;
          return [-1, 1].map((cote): P => {
            let x = x0 - ((bz - az) / L) * e0 * cote, z = z0 + ((bx - ax) / L) * e0 * cote; const b = carte.bordRoute!(x, z);
            if (b < 1) { const gx = carte.bordRoute!(x + 0.5, z) - carte.bordRoute!(x - 0.5, z), gz = carte.bordRoute!(x, z + 0.5) - carte.bordRoute!(x, z - 0.5), g = Math.hypot(gx, gz) || 1; x += (gx / g) * (1 - b); z += (gz / g) * (1 - b); }
            return pose(x, z, 0.06);
          });
        });
        for (let j = 0; j + 1 < bords2.length; j++) aire.quad(bords2[j][0], bords2[j][1], bords2[j + 1][0], bords2[j + 1][1], 0x565a60);
        // Barrière basse rouge et blanche entre deux poteaux.
        const e = DEMI_ACCES + JEU_ACCES, y = carte.hauteurSol(q.x, q.z), nb = 10;
        for (const s of [-1, 1]) { const x = q.x - q.tz * e * s, z = q.z + q.tx * e * s; f.boite(x, carte.hauteurSol(x, z) - 0.4, z, q.tx, q.tz, 0.16, 0.16, 1.5, 0x4b525a); }
        for (let k = 0; k < nb; k++) { const u = -e + ((k + 0.5) * 2 * e) / nb; f.boite(q.x - q.tz * u, y + 0.8, q.z + q.tx * u, q.tx, q.tz, 0.08, (2 * e) / nb, 0.16, k % 2 ? 0xf1efe8 : 0xc8352c); }
      }
      for (const q of balises) if (q.i >= i0 && q.i < i1) { // trois, deux puis une barre rouge avant le freinage
        const p = c.points[q.i], d = (c.demi[q.i] + 7.2) * q.cote, [x, y, z] = auSol(q.i, d); if (carte.bordRoute!(x, z) < 5 || surVoie(x, z, 3)) continue; const g = (a: number, h: number, av: number): P => [x - p.tz * a - p.tx * av, y + h, z + p.tx * a - p.tz * av]; f.boite(x, y - 0.5, z, p.tx, p.tz, 0.1, 0.1, 2.4, 0x707782); f.quad(g(-0.5, 0.9, 0), g(0.5, 0.9, 0), g(-0.5, 2.3, 0), g(0.5, 2.3, 0), 0xf4f1ea);
        for (let k = 0; k < q.rang; k++) { const h = 1.0 + k * 0.4; f.quad(g(-0.42, h, 0.03), g(0.42, h + 0.18, 0.03), g(-0.42, h + 0.16, 0.03), g(0.42, h + 0.34, 0.03), 0xc8352c); }
      }
      const p = c.points[Math.min(n - 1, (i0 + i1) >> 1)], ruban = (P2: number[], U: number[], I: number[], m: THREE.Material) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P2, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.receiveShadow = true; return o; };
      this.ajouter(ruban(pos, uv, idx, enrobe), p.x, p.z, PORTEE_PISTE); if (idxB.length) this.ajouter(ruban(posB, uvB, idxB, beton), p.x, p.z, PORTEE_PISTE); this.ajouter(f.maillage(bords), p.x, p.z, PORTEE_BORD); this.ajouter(aire.maillage(surface), p.x, p.z, PORTEE_BORD);
    }

    // Ligne de départ : damier au sol et portique
    { const i = trace.ligne, p = c.points[i], w = c.demi[i], f = new Faces(), sol = new Faces(), nb = Math.round(w * 2 / 0.6), larg = (w * 2) / nb, q = (a: number, d: number, dy: number): P => [p.x + p.tx * a - p.tz * d, p.y + p.devers * d + dy, p.z + p.tz * a + p.tx * d], peint = (a: number, d: number): P => q(a, d, c.pentes[i] * a + 0.045), plat = (a: number, d: number, y: number): P => q(a, d, y - p.devers * d);
      for (let k = 0; k < nb; k++) for (const l of [0, 1]) sol.quad(peint(l * 0.6, -w + k * larg), peint(l * 0.6, -w + (k + 1) * larg), peint((l + 1) * 0.6, -w + k * larg), peint((l + 1) * 0.6, -w + (k + 1) * larg), (k + l) % 2 ? 0x15171b : 0xf4f3ee);
      // Petit circuit : pas de portique, seulement la ligne au sol et une balise de chaque côté.
      if (trace.abords) for (const s of [-1, 1]) { const [x, y, z] = auSol(i, (w + 3) * s); f.boite(x, y - 0.3, z, p.tx, p.tz, 0.12, 0.12, 1.5, 0xd8dce2); f.boite(x, y + 1.1, z, p.tx, p.tz, 0.16, 0.5, 0.4, 0x15171b); }
      else if (!trace.karting) { const e = w + 4.4; for (const s of [-1, 1]) { const [x, y, z] = auSol(i, e * s); f.boite(x, y - 0.6, z, p.tx, p.tz, 0.5, 0.5, 7.4, 0xd8dce2); } f.boite(p.x, p.y + 5.6, p.z, p.tx, p.tz, 0.5, e * 2 + 0.5, 1.3, 0x1f3a68);
      const m = Math.round((e * 2) / 0.5); // Le damier est d'aplomb comme la poutre (ni dévers ni pente), sur ses deux faces, noir et blanc.
      for (const av of [-0.27, 0.27]) for (let k = 0; k < m; k++) for (const l of [0, 1]) { const d = -e + (k / m) * e * 2; f.quad(plat(av, d, 6.34 + l * 0.25), plat(av, d + (e * 2) / m, 6.34 + l * 0.25), plat(av, d, 6.59 + l * 0.25), plat(av, d + (e * 2) / m, 6.59 + l * 0.25), (k + l) % 2 ? 0xf4f3ee : 0x15171b); } }
      for (const o of [f, sol]) { const g = o.maillage(bords); if (!g) continue; g.castShadow = o === f; this.ajouter(g, p.x, p.z, 1500); } }
    // Passerelles au-dessus de la piste
    for (const [x, z, cap, long, larg, y] of trace.ponts) { const f = new Faces(), tx = Math.sin(cap), tz = -Math.cos(cap); f.boite(x, y - 0.9, z, tx, tz, long, larg, 0.9, 0xb4b2aa); for (const s of [-1, 1]) { f.boite(x - (tz * s * larg) / 2, y, z + (tx * s * larg) / 2, tx, tz, long, 0.15, 1.1, 0x8d939b); const px = x + (tx * s * (long - 1.6)) / 2, pz = z + (tz * s * (long - 1.6)) / 2, ys = carte.hauteurSol(px, pz) - 1; f.boite(px, ys, pz, tx, tz, 1.4, larg * 0.8, Math.max(0.2, y - 0.9 - ys), 0x9d9b94); } const g = f.maillage(bords)!; g.castShadow = true; this.ajouter(g, x, z, 1800); }
    this.massifs(donnees, c, feuillage);
    if (!trace.karting) {
      const zones = zonesGrillages(carte, donnees);
      if (zones.length) {
        const R = [reculRails(c, -1), reculRails(c, 1)], grillage = new THREE.MeshStandardMaterial({ color: 0x6f7a80, transparent: true, opacity: 0.32, roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide, depthWrite: false });
        for (const z of zones) {
          const p = c.points[z.i], d = (c.demi[z.i] + R[z.cote > 0 ? 1 : 0][z.i] + 1.4) * z.cote, f = new Faces(), voile: number[] = [], segs = Math.max(1, Math.round(z.long / 3));
          const pt = (t: number, dy: number): P => { const ds = (t - 0.5) * z.long, x = p.x + p.tx * ds - p.tz * d, zz = p.z + p.tz * ds + p.tx * d; return [x, carte.hauteurSol(x, zz) + dy, zz]; };
          for (let k = 0; k <= segs; k++) {
            const [x, y, zz] = pt(k / segs, 0); f.boite(x, y - 0.2, zz, p.tx, p.tz, 0.06, 0.06, 2.0, 0x46604f);
            if (k < segs) {
              const A = pt(k / segs, 0.1), B = pt((k + 1) / segs, 0.1), C = pt(k / segs, 1.8), D = pt((k + 1) / segs, 1.8);
              voile.push(...A, ...B, ...C, ...B, ...D, ...C);
              for (const yL of [0.1, 1.8]) f.quad(pt(k / segs, yL - 0.03), pt(k / segs, yL + 0.03), pt((k + 1) / segs, yL - 0.03), pt((k + 1) / segs, yL + 0.03), 0x46604f);
            }
          }
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(voile, 3)); g.computeVertexNormals();
          const cx = p.x - p.tz * d, cz = p.z + p.tx * d;
          this.ajouter(f.maillage(bords), cx, cz, PORTEE_BORD);
          this.ajouter(new THREE.Mesh(g, grillage), cx, cz, PORTEE_BORD);
        }
      }
    }
    if (trace.karting || trace.abords) { this.karting = new DecorKarting(trace, c, carte); this.groupe.add(this.karting.groupe); }
  }
  readonly karting: DecorKarting | null = null;

  private matiere(p: THREE.MeshStandardMaterialParameters, decale = 0) { return new THREE.MeshStandardMaterial({ metalness: 0.02, ...p, ...(decale ? { polygonOffset: true, polygonOffsetFactor: decale, polygonOffsetUnits: decale } : {}) }); }
  private ajouter(o: THREE.Mesh | null, x: number, z: number, portee: number) { if (!o) return; this.groupe.add(o); o.geometry.computeBoundingSphere(); this.blocs.push({ x, z, r: o.geometry.boundingSphere!.radius, portee, o }); }

  /** Le cœur des bois : une voûte continue à mailles de 20 m, bordée d'un mur de feuillage. Des milliers d'arbres pour quelques faces. */
  private massifs(donnees: DonneesMonde, c: PointsCircuit, m: THREE.Material) {
    const reel = donnees.reel!, P = 20, D = donnees.rayon, N = (D * 2) / P, X0 = D - (reel.greffe?.x ?? 0), Z0 = D - (reel.greffe?.z ?? 0), pris = new Uint8Array(N * N), pres = new Uint8Array(N * N);
    const marquer = (t: Uint8Array, R: number, pas: number) => { const k = Math.ceil(R / P); for (let i = 0; i < c.points.length; i += pas) { const p = c.points[i], a = Math.floor((p.x + X0) / P), b = Math.floor((p.z + Z0) / P); for (let u = -k; u <= k; u++) for (let v = -k; v <= k; v++) { const x = a + u, z = b + v; if (x >= 0 && z >= 0 && x < N && z < N && Math.hypot((x + 0.5) * P - X0 - p.x, (z + 0.5) * P - Z0 - p.z) < R) t[z * N + x] = 1; } } };
    marquer(pris, 44, 2); marquer(pres, 900, 20);
    const bois = (i: number, j: number) => { if (i < 0 || j < 0 || i >= N || j >= N || pris[j * N + i] || !pres[j * N + i]) return false; const x = i * P - X0, z = j * P - Z0; for (const a of [5, 15]) for (const b of [5, 15]) if (reel.codeSol(x + a, z + b) !== codes.bois) return false; return !reel.dansBatiment(x + 10, z + 10, 12); };
    const h = (i: number, j: number, k: number) => { const s = Math.sin(i * 12.9898 + j * 78.233 + k * 37.7) * 43758.5453; return s - Math.floor(s); }, cache = new Map<number, number>(), haut = (i: number, j: number) => { const k = j * (N + 1) + i; let y = cache.get(k); if (y === undefined) cache.set(k, (y = donnees.hauteurNaturelle(i * P - X0, j * P - Z0) + 10.5 + h(i, j, 1) * 5)); return y; };
    const T = MASSIF / P; for (let tj = 0; tj < N / T; tj++) for (let ti = 0; ti < N / T; ti++) {
      const f = new Faces(), s = (i: number, j: number): P => [i * P - X0 + (h(i, j, 2) - 0.5) * 7, haut(i, j), j * P - Z0 + (h(i, j, 3) - 0.5) * 7], pied = (i: number, j: number): P => { const q = s(i, j); return [q[0], donnees.hauteurNaturelle(q[0], q[2]) - 0.5, q[2]]; };
      // Lisière : deux houppiers bombés par maille, clairs en tête et sombres au pied, plutôt qu'un pan de mur.
      const lisiere = (A: readonly [number, number], B: readonly [number, number], di: number, dj: number, clair: readonly number[], sombre: readonly number[], pin: boolean) => {
        const a = pied(...A), b = pied(...B), a1 = s(...A), b1 = s(...B), g = A[0] * 3 + B[0] * 5 + di, r = A[1] * 3 + B[1] * 5 + dj, n = 2;
        const en = (t: number, y: number, sort: number): P => { const x = a[0] + (b[0] - a[0]) * t + di * sort, z = a[2] + (b[2] - a[2]) * t + dj * sort, bas = donnees.hauteurNaturelle(x, z) - 0.5, haut = a1[1] + (b1[1] - a1[1]) * t; return [x, y <= 0 ? bas : bas + (haut - bas) * y, z]; };
        for (let q = 0; q < n; q++) {
          const e0 = q / n, e1 = (q + 1) / n, m0 = (e0 + e1) / 2 + (h(g, r, 6 + q) - 0.5) * 0.14, gros = 2.6 + h(g, r, 8 + q) * 2.6, cime = 1.05 + h(g, r, 10 + q) * (pin ? 0.38 : 0.2), ton = 0.88 + h(g, r, 12 + q) * 0.26;
          const c0 = sombre.map((u) => u * ton), c1 = clair.map((u, w) => (u * 0.6 + sombre[w] * 0.4) * ton), c2 = clair.map((u) => u * ton * 1.08), ventre = pin ? 0.2 : 0.45, tete = en(m0, cime, pin ? 0.2 : gros * 0.35);
          const cote = (t: number, u: number, gt: number, gu: number) => { f.quad(en(t, 0, gt * 0.55), en(u, 0, gu * 0.55), en(t, ventre, gt), en(u, ventre, gu), c0, c1); };
          cote(e0, m0, 0, gros); cote(m0, e1, gros, 0);
          f.quad(en(e0, ventre, 0), en(m0, ventre, gros), en(e0, 1, 0), tete, c1, c2); f.quad(en(m0, ventre, gros), en(e1, ventre, 0), tete, en(e1, 1, 0), c1, c2);
          f.quad(en(e1, 1, 0), en(e0, 1, 0), tete, tete, clair, c2); // dos de la cime
        }
      };
      for (let j = tj * T; j < (tj + 1) * T; j++) for (let i = ti * T; i < (ti + 1) * T; i++) {
        if (!bois(i, j)) continue; const v = h(i, j, 4) * 0.05, pin = h(i >> 2, j >> 2, 5) > 0.5, k = pin ? [0.13 + v, 0.24 + v, 0.13 + v * 0.6] : [0.19 + v, 0.31 + v, 0.12 + v * 0.6], o = [k[0] * 0.55, k[1] * 0.55, k[2] * 0.55]; f.quad(s(i, j + 1), s(i + 1, j + 1), s(i, j), s(i + 1, j), k);
        for (const [di, dj, a, b, c, d] of [[0, -1, 1, 0, 0, 0], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1], [1, 0, 1, 1, 1, 0]] as const) if (!bois(i + di, j + dj)) lisiere([i + a, j + b], [i + c, j + d], di, dj, k, o, pin);
      }
      this.ajouter(f.maillage(m), (ti + 0.5) * MASSIF - X0, (tj + 0.5) * MASSIF - Z0, PORTEE_MASSIF);
    }
  }

  suivre(x: number, z: number, temps = 0) { this.touriste?.suivre(x, z, temps); this.karting?.suivre(x, z); if (Math.hypot(x - this.dx, z - this.dz) < 40) return; this.dx = x; this.dz = z; for (const b of this.blocs) b.o.visible = Math.hypot(b.x - x, b.z - z) - b.r < b.portee; }
}
