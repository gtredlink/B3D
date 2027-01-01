// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Décor d'une piste de karting : blocs plastiques et piles de pneus, surfaces annexes, grille, stands, bâtiments. Peu de faces, tout ce qui se répète est instancié. */
import * as THREE from "three";
import { geoKartRepos } from "../modeleKart.ts";
import { toon } from "../formes.ts";
import { type PointsCircuit, VIBREURS_KART, VIBREURS_PETIT_CIRCUIT } from "./circuit.ts";
import { GARDE_GRAVIER } from "./karting.ts";
import { Faces } from "./renduCircuit.ts";
import type { TraceCircuit } from "./tuileReelle.ts";
import type { Carte } from "./types.ts";

type P = readonly [number, number, number];
/** Partie d'un contour comprise dans une maille carrée (Sutherland-Hodgman). */
export function decouperMaille(p: readonly [number, number][], x: number, z: number, m: number): [number, number][] {
  let l = [...p];
  for (const [axe, lim, s] of [[0, x, 1], [0, x + m, -1], [1, z, 1], [1, z + m, -1]] as const) {
    const o: [number, number][] = [];
    l.forEach((a, i) => { const b = l[(i + 1) % l.length], da = (a[axe] - lim) * s, db = (b[axe] - lim) * s; if (da >= 0) o.push(a); if (da * db < 0) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } });
    l = o; if (l.length < 3) return [];
  }
  return l.filter((a, i) => { const b = l[(i + 1) % l.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-3; });
}
const PORTEE = 520, BLOC = 2, H_BLOC = 0.78;
const TEINTES = { asphalte: 0x565a60, gravier: 0xb3a27f, peint: 0x4f86a8, beton: 0xa39d92, dalle: 0xd9d8d2 } as const;
const BLANC = 0xf1efe8, METAL = 0x6d747d, VITRE = 0x31414e, ROUGE = 0xc8352c;

const RANGS = ["gravier", "peint", "asphalte", "beton", "dalle"];
/** Hauteur de pose (m) des surfaces au contour relevé : chacune passe nettement au-dessus de celle qu'elle recouvre. */
const POSE = { gravier: 0.02, peint: 0.02, asphalte: 0.026, beton: 0.034, dalle: 0.044 } as const;

export class DecorKarting {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group();
  constructor(trace: TraceCircuit, c: PointsCircuit, carte: Carte) {
    const estKart = Boolean(trace.karting), k = (trace.karting ?? trace.abords)!, sol = (x: number, z: number) => carte.hauteurSol(x, z), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), HAUT = new THREE.Vector3(0, 1, 0), UN = new THREE.Vector3(1, 1, 1);
    const vert = trace.abords?.vert ?? false;
    const decPlat = estKart ? -1 : -2;
    const couleurs = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide }), plat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: decPlat, polygonOffsetUnits: decPlat }), marque = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const poser = (f: Faces, m: THREE.Material, ombre = false) => { const g = f.maillage(m); if (!g) return; g.castShadow = ombre; this.groupe.add(g); };
    const instancier = (g: THREE.BufferGeometry, m: THREE.Material, l: { m: THREE.Matrix4; c?: number }[], ombre = true) => { if (!l.length) return; const o = new THREE.InstancedMesh(g, m, l.length), t = new THREE.Color(); l.forEach((e, i) => { o.setMatrixAt(i, e.m); if (e.c !== undefined) o.setColorAt(i, t.set(e.c)); }); o.castShadow = ombre; o.receiveShadow = true; o.computeBoundingSphere(); this.groupe.add(o); };
    /** Points tous les `pas` mètres le long d'une ligne brisée, avec leur direction. */
    const long = (l: readonly number[], pas: number, f: (x: number, z: number, tx: number, tz: number, i: number) => void) => { let reste = pas / 2, i = 0; for (let q = 0; q + 3 < l.length; q += 2) { const x0 = l[q] / 10, z0 = l[q + 1] / 10, dx = l[q + 2] / 10 - x0, dz = l[q + 3] / 10 - z0, L = Math.hypot(dx, dz) || 1; for (; reste <= L; reste += pas) f(x0 + (dx * reste) / L, z0 + (dz * reste) / L, dx / L, dz / L, i++); reste -= L; } };

    // Blocs lestés : bleus/blanc/jaune au karting, muret béton rouge/blanc sur les petits circuits
    const profil = new THREE.Shape([[-0.26, 0], [0.26, 0], [0.24, 0.16], [0.13, 0.36], [0.1, H_BLOC], [-0.1, H_BLOC], [-0.13, 0.36], [-0.24, 0.16]].map(([x, y]) => new THREE.Vector2(x, y))), bloc = new THREE.ExtrudeGeometry(profil, { depth: BLOC - 0.06, bevelEnabled: false }).translate(0, 0, -(BLOC - 0.06) / 2), blocs: { m: THREE.Matrix4; c: number }[] = [];
    for (const l of k.barrieres ?? []) long(l, BLOC, (x, z, tx, tz, i) => { Q.setFromAxisAngle(HAUT, Math.atan2(tx, tz)); blocs.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, sol(x, z) - 0.05, z), Q, UN), c: estKart ? [0x2f62a8, 0x2f62a8, 0xe9e7de, 0xe8bd32][i % 4] : i % 2 ? (vert ? 0x2f8f6b : 0xc8352c) : 0xe9e7de }); });
    instancier(bloc, toon({ roughness: 0.6, metalness: 0 }), blocs);
    // Piles de trois pneus liées entre elles, couvertes d'une bande blanche ou rouge par endroits
    const pneu = new THREE.LatheGeometry([[0.17, 0.02], [0.29, 0], [0.33, 0.05], [0.33, 0.17], [0.29, 0.22], [0.17, 0.2]].map(([r, y]) => new THREE.Vector2(r, y)), 9), pneus: { m: THREE.Matrix4; c: number }[] = [];
    if (trace.abords?.paille) {
      const bottes: { m: THREE.Matrix4; c: number }[] = [];
      for (const l of k.pneus) long(l, 1.1, (x, z, tx, tz, i) => { const y = sol(x, z); Q.setFromAxisAngle(HAUT, Math.atan2(tx, tz)); for (let j = 0; j < 2; j++) bottes.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, y + 0.22 + j * 0.45, z), Q, UN), c: [0xcfae62, 0xc4a055, 0xd8ba72][(i + j) % 3] }); });
      instancier(new THREE.BoxGeometry(0.5, 0.45, 1.06), toon({ roughness: 0.95, metalness: 0 }), bottes);
    } else for (const l of k.pneus) long(l, 0.64, (x, z, _tx, _tz, i) => { const y = sol(x, z); for (let j = 0; j < 3; j++) pneus.push({ m: new THREE.Matrix4().makeRotationY(i * 1.7 + j).setPosition(x, y + j * 0.215 - 0.02, z), c: j === 1 && i % 6 < 3 ? (i % 12 < 6 ? 0xe9e7de : ROUGE) : 0x1f2023 }); });
    instancier(pneu, toon({ roughness: 0.9, metalness: 0 }), pneus);

    // Surfaces annexes : rubans posés sur le sol, resserrés pour en suivre les bosses ; ils passent sous la piste.
    const fond = new Faces();
    /** Au droit d'un vibreur, l'enrobé annexe passe dessous ; ailleurs il rejoint le bord de piste, par-dessus l'herbe de l'accotement. */
    const vib = estKart ? VIBREURS_KART : VIBREURS_PETIT_CIRCUIT;
    const sousVibreur = (x: number, z: number) => { const b = carte.bordRoute?.(x, z) ?? 9; if (b >= (estKart ? 0.7 : vib.largeur)) return false; if (b < (estKart ? -0.1 : 0.02)) return true; let m = Infinity, k = 0; c.points.forEach((p, i) => { const e = (p.x - x) ** 2 + (p.z - z) ** 2; if (e < m) { m = e; k = i; } }); const n = c.points.length; for (let q = -2; q <= 2; q++) if (Math.abs(c.points[(k + q + n) % n].courbure) > vib.courbure) return true; return false; };
    for (const [genre, larg, l] of [...k.annexes].sort((a, b) => RANGS.indexOf(a[0]) - RANGS.indexOf(b[0]))) {
      const rang: [number, number, number, number][] = [[l[0] / 10, l[1] / 10, (l[2] - l[0]) / 10, (l[3] - l[1]) / 10]]; long(l, estKart ? 1 : 2, (x, z, tx, tz) => rang.push([x, z, tx, tz])); { const n = l.length; rang.push([l[n - 2] / 10, l[n - 1] / 10, (l[n - 2] - l[n - 4]) / 10, (l[n - 1] - l[n - 3]) / 10]); }
      // Sur les circuits auto-moto : mailles d'un mètre (un bord plongé sous la piste ne tire pas tout le ruban sous l'herbe), et l'enrobé rejoint la piste hors des vibreurs.
      const cols = estKart ? Math.max(2, Math.round(larg)) : Math.max(2, Math.ceil(larg / 1.2)), dy = genre === "beton" ? POSE.beton : genre === "asphalte" ? (estKart ? 0.014 : 0.025) : genre === "peint" ? 0.01 : (estKart ? 0.006 : 0.018);
      // Le gravier ne passe pas sous la piste par une pente : son bord est ramené net à un mètre de la chaussée.
      const sommet = (x: number, z: number): P => {
        if (!estKart && genre === "gravier") { for (let essai = 0; essai < 3; essai++) { const b = carte.bordRoute?.(x, z) ?? 9; if (b >= GARDE_GRAVIER - 0.02) break; let m = Infinity, q = c.points[0]; for (const p of c.points) { const e = (p.x - x) ** 2 + (p.z - z) ** 2; if (e < m) { m = e; q = p; } } const sens = (x - q.x) * -q.tz + (z - q.z) * q.tx >= 0 ? 1 : -1, pousse = (GARDE_GRAVIER - b) * sens; x -= q.tz * pousse; z += q.tx * pousse; } return [x, sol(x, z) + dy, z]; }
        return [x, sol(x, z) + (sousVibreur(x, z) ? -0.05 : dy), z];
      };
      // Le gravier ramené au bord ne doit jamais enjamber un coin de piste : centre et milieux des côtés restent dehors.
      const dehors = (a: P, b: P) => (carte.bordRoute?.((a[0] + b[0]) / 2, (a[2] + b[2]) / 2) ?? 9) >= GARDE_GRAVIER - 0.5;
      const quad = (a: P, b: P, c2: P, d: P) => { if (!estKart && genre === "gravier" ? [[a, d], [b, c2], [a, b], [a, c2], [b, d], [c2, d]].every(([u, v]) => dehors(u, v)) : (carte.bordRoute?.((a[0] + d[0]) / 2, (a[2] + d[2]) / 2) ?? 9) >= -0.6) fond.quad(a, b, c2, d, TEINTES[genre]); };
      const en = (r: (typeof rang)[number], u: number): P => { const L = Math.hypot(r[2], r[3]) || 1, d = (u / cols - 0.5) * larg; return sommet(r[0] - (r[3] / L) * d, r[1] + (r[2] / L) * d); }; // sous les vibreurs, pas au travers
      for (let i = 0; i + 1 < rang.length; i++) for (let u = 0; u < cols; u++) quad(en(rang[i], u), en(rang[i], u + 1), en(rang[i + 1], u), en(rang[i + 1], u + 1));
      // Bouts arrondis, comme la surface que sentent les roues.
      if (!estKart) for (const [r, sens] of [[rang[0], -1], [rang[rang.length - 1], 1]] as const) {
        const cap = Math.atan2(r[3] * sens, r[2] * sens), anneaux = Math.ceil(larg / 2.4), q = (i: number, j: number) => { const a = cap - Math.PI / 2 + (j / 12) * Math.PI, d = ((i / anneaux) * larg) / 2; return sommet(r[0] + Math.cos(a) * d, r[1] + Math.sin(a) * d); };
        for (let i = 0; i < anneaux; i++) for (let j = 0; j < 12; j++) quad(q(i, j), q(i, j + 1), q(i + 1, j), q(i + 1, j + 1));
      }
    }
    // Surfaces au contour relevé : découpées en mailles de trois mètres qui suivent le sol, jamais sous le terrain dessiné ni sur la piste.
    if (trace.abords) for (const [genre, l] of [...trace.abords.nappes].sort((a, b) => RANGS.indexOf(a[0]) - RANGS.indexOf(b[0]))) {
      const p = Array.from({ length: l.length / 2 }, (_, i): [number, number] => [l[i * 2] / 10, l[i * 2 + 1] / 10]), M2 = 3, xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), garde = genre === "gravier" ? GARDE_GRAVIER : 0, y = new Map<string, number>();
      const haut = ([x, z]: readonly [number, number]): P => { const c = `${x.toFixed(2)},${z.toFixed(2)}`; let h = y.get(c); if (h === undefined) { const b = carte.bordRoute?.(x, z) ?? 9; h = sol(x, z) + (b < 0.02 || sousVibreur(x, z) ? -0.05 : POSE[genre]); if (b > 1) h = Math.max(h, (carte.hauteurTerrainRendu?.(x, z) ?? -1e9) + POSE[genre]); y.set(c, h); } return [x, h, z]; };
      for (let a = Math.floor(Math.min(...xs) / M2); a * M2 < Math.max(...xs); a++) for (let b = Math.floor(Math.min(...zs) / M2); b * M2 < Math.max(...zs); b++) {
        const bout = decouperMaille(p, a * M2, b * M2, M2); if (bout.length < 3) continue;
        const v = bout.map(([x, z]) => new THREE.Vector2(x, z)), g = (((a * 7919 + b * 104729) % 97) / 97 - 0.5) * (genre === "gravier" ? 0.02 : 0), t = new THREE.Color(genre === "gravier" ? (vert ? 0xd2cfc4 : 0xdccdab) : TEINTES[genre]).offsetHSL(0, 0, g), teinte = [t.r, t.g, t.b] as const;
        for (const [i, j, k2] of THREE.ShapeUtils.triangulateShape(v, [])) {
          const t3 = [bout[i], bout[j], bout[k2]], cx = (t3[0][0] + t3[1][0] + t3[2][0]) / 3, cz = (t3[0][1] + t3[1][1] + t3[2][1]) / 3; if ((carte.bordRoute?.(cx, cz) ?? 9) < garde - 0.4) continue;
          const [A, B, C] = t3.map(haut), sens = (B[0] - A[0]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[0] - A[0]) > 0; fond.quad(A, sens ? C : B, sens ? B : C, sens ? B : C, teinte);
        }
      }
    }
    poser(fond, plat);
    if (trace.abords) this.borner(trace.abords, sol, poser);

    const f = new Faces();
    if (trace.karting) {
      // Grille : un crochet blanc par place ; flèches de sens sur la ligne droite
      const peint = new Faces(), sur = (i: number, a: number, d: number, dy = 0.036): P => { const n = c.points.length, p = c.points[((Math.round(i) % n) + n) % n]; return [p.x + p.tx * a - p.tz * d, p.y + p.devers * d + dy, p.z + p.tz * a + p.tx * d]; };
      const barre = (i: number, a0: number, a1: number, d0: number, d1: number, t = BLANC) => peint.quad(sur(i, a0, d0), sur(i, a0, d1), sur(i, a1, d0), sur(i, a1, d1), t);
      for (const [recul, ecart] of trace.karting.grille) { const i = trace.ligne - (recul - 1.25) / c.pas; barre(i, -0.12, 0, ecart - 0.85, ecart + 0.85); for (const s of [-1, 1]) barre(i, -0.75, -0.12, ecart + s * 0.85 - (s > 0 ? 0.1 : 0), ecart + s * 0.85 + (s < 0 ? 0.1 : 0)); }
      for (const av of [14, 44]) { const i = trace.ligne + av / c.pas; barre(i, -1.6, 0.4, -0.12, 0.12); peint.quad(sur(i, 0.4, -0.5), sur(i, 0.4, 0.5), sur(i, 1.5, -0.01), sur(i, 1.5, 0.01), BLANC); }
      poser(peint, marque);
      // Portique de la ligne : deux mâts, une poutre à damier et cinq feux
      { const i = trace.ligne, p = c.points[i], e = c.demi[i] + 2.6, q = (a: number, d: number, y: number): P => [p.x + p.tx * a - p.tz * d, p.y + y, p.z + p.tz * a + p.tx * d]; for (const s of [-1, 1]) { const [x, , z] = q(0, e * s, 0); f.boite(x, sol(x, z) - 0.4, z, p.tx, p.tz, 0.22, 0.22, 5.2, METAL); } f.boite(p.x, p.y + 4.1, p.z, p.tx, p.tz, 0.3, e * 2 + 0.2, 0.7, 0x1f3a68); const m = Math.round((e * 2) / 0.35); for (const a of [-0.17, 0.17]) for (let u = 0; u < m; u++) for (const l of [0, 1]) if ((u + l) % 2) { const d0 = -e + (u / m) * e * 2, d1 = d0 + (e * 2) / m; f.quad(q(a, d0, 4.42 + l * 0.17), q(a, d1, 4.42 + l * 0.17), q(a, d0, 4.59 + l * 0.17), q(a, d1, 4.59 + l * 0.17), BLANC); } for (let u = 0; u < 5; u++) { const [x, y, z] = q(-0.2, (u - 2) * 0.5, 3.72); f.boite(x, y, z, p.tx, p.tz, 0.12, 0.3, 0.32, 0x15171b); f.boite(x - p.tx * 0.07, y + 0.06, z - p.tz * 0.07, p.tx, p.tz, 0.03, 0.2, 0.2, 0x8e1f1a); } }
    }
    for (const [genre, x, z, cap, l, p, h] of k.boites) this.batir(f, genre, x, z, (cap * Math.PI) / 180, l, p, h, sol);
    const [sx, sz, sc] = k.stands;
    if (estKart) {
      // Karts au repos en épi sous l'auvent et de l'autre côté de la voie ; la place du joueur reste libre
      const parRang = new Map<number, THREE.Matrix4[]>(), tx = Math.sin(sc), tz = -Math.cos(sc);
      for (let i = 0; i < 10; i++) { const u = (i % 5 - 2) * 2.1, w = i < 5 ? 4.6 : -4.8, x = sx + tx * u - tz * w, z = sz + tz * u + tx * w; Q.setFromAxisAngle(HAUT, -(sc + (i < 5 ? -0.85 : 0.85))); M.compose(new THREE.Vector3(x, sol(x, z) + 0.015, z), Q, UN); const r = (i + 1) % 5, m = parRang.get(r); if (m) m.push(M.clone()); else parRang.set(r, [M.clone()]); }
      for (const [r, l] of parRang) instancier(geoKartRepos(r), toon({ vertexColors: true, roughness: 0.55, metalness: 0.08 }), l.map((m) => ({ m })));
    }
    poser(f, couleurs, true);
    if (estKart) { this.centre = [sx * 0.3, sz * 0.3]; this.portee = PORTEE * 2; }
    else { let ax = 0, az = 0; for (const p of c.points) { ax += p.x; az += p.z; } this.centre = [ax / c.points.length, az / c.points.length]; this.portee = 1800; }
  }
  private centre: [number, number]; private portee: number;

  /** Clôtures grillagées et haies taillées, là où la photo aérienne les montre. */
  private borner(ab: NonNullable<TraceCircuit["abords"]>, sol: (x: number, z: number) => number, poser: (f: Faces, m: THREE.Material, ombre?: boolean) => void) {
    const f = new Faces(), h = new Faces(), voile: number[] = [];
    const pas = (l: readonly number[], m: number, agir: (a: P, b: P, tx: number, tz: number, k: number) => void) => { let k = 0; for (let i = 0; i + 3 < l.length; i += 2) { const [x0, z0, x1, z1] = l.slice(i, i + 4).map((v) => v / 10), L = Math.hypot(x1 - x0, z1 - z0) || 1, n = Math.max(1, Math.round(L / m)), en = (t: number): P => { const x = x0 + ((x1 - x0) * t) / n, z = z0 + ((z1 - z0) * t) / n; return [x, sol(x, z), z]; }; for (let q = 0; q < n; q++) agir(en(q), en(q + 1), (x1 - x0) / L, (z1 - z0) / L, k++); } };
    for (const l of ab.clotures) pas(l, 3, (a, b, tx, tz) => {
      f.boite(a[0], a[1] - 0.2, a[2], tx, tz, 0.06, 0.06, 2, 0x46604f); for (const y of [0.1, 1.75]) f.quad([a[0], a[1] + y - 0.02, a[2]], [a[0], a[1] + y + 0.02, a[2]], [b[0], b[1] + y - 0.02, b[2]], [b[0], b[1] + y + 0.02, b[2]], 0x46604f);
      const [A, B, C, D] = [[a, 0.1], [b, 0.1], [a, 1.75], [b, 1.75]].map(([q, y]) => [(q as P)[0], (q as P)[1] + (y as number), (q as P)[2]]); voile.push(...A, ...B, ...C, ...B, ...D, ...C);
    });
    for (const l of ab.haies) pas(l, 1.6, (a, b, tx, tz, k) => { const u = ((k * 7919) % 31) / 31; h.boite((a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 0.3, (a[2] + b[2]) / 2, tx, tz, 1.75, 1 + u * 0.25, 1.65 + u * 0.35, [0x2f4a22, 0x35522a, 0x2a431f][k % 3]); });
    poser(f, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide })); poser(h, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }), true);
    if (voile.length) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(voile, 3)); g.computeVertexNormals(); this.groupe.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x6f7a80, transparent: true, opacity: 0.3, roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide, depthWrite: false }))); }
  }

  private batir(f: Faces, genre: string, x: number, z: number, cap: number, l: number, p: number, h: number, sol: (x: number, z: number) => number) {
    // `l` : largeur, à droite du cap ; `p` : profondeur, le long du cap.
    const tx = Math.sin(cap), tz = -Math.cos(cap), en = (a: number, d: number): [number, number] => [x + tx * a - tz * d, z + tz * a + tx * d], coins = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, d]) => sol(...en((a * p) / 2, (d * l) / 2))), y = Math.max(...coins), bas = Math.min(...coins) - 0.6;
    const bloc = (a: number, d: number, y0: number, long: number, larg: number, haut: number, t: number) => { const [u, w] = en(a, d); f.boite(u, y0, w, tx, tz, long, larg, haut, t); };
    if (genre === "tente") { for (const a of [-1, 1]) for (const d of [-1, 1]) bloc(a * (p / 2 - 0.15), d * (l / 2 - 0.15), bas, 0.1, 0.1, y + 2.3 - bas, METAL); const s = (a: number, d: number, q: number): P => { const [u, w] = en(a, d); return [u, y + q, w]; }, A = p / 2, D = l / 2, o = s(0, 0, h + 0.9); for (const [a, d, a2, d2] of [[-A, -D, -A, D], [-A, D, A, D], [A, D, A, -D], [A, -D, -A, -D]]) { f.quad(s(a, d, 2.3), s(a2, d2, 2.3), o, o, 0xf3f1ea); f.quad(s(a, d, 1.95), s(a2, d2, 1.95), s(a, d, 2.3), s(a2, d2, 2.3), ROUGE); } return; }
    if (genre === "auvent") { for (const a of [-1, 0, 1]) for (const d of [-1, 1]) bloc(a * (p / 2 - 0.25), d * (l / 2 - 0.25), bas, 0.14, 0.14, y + h - bas, METAL); bloc(0, 0, y + h, p + 0.5, l + 0.5, 0.22, 0x2c4f86); bloc(0, 0, y + h - 0.12, p + 0.55, l + 0.55, 0.12, BLANC); return; }
    if (genre === "pylone") { // pylône électrique : quatre pieds qui se rejoignent, croisillons, trois consoles
      const pied = (a: number, d: number, q: number): P => { const t = 1 - 0.86 * Math.min(1, q / (h * 0.8)), [u, w] = en((a * p * t) / 2, (d * l * t) / 2); return [u, y - 0.4 + q, w]; }, tige = (a: P, b: P, r: number) => { const dx = b[0] - a[0], dz = b[2] - a[2], n = Math.hypot(dx, dz) || 1, ox = (-dz / n) * r, oz = (dx / n) * r; f.quad([a[0] - ox, a[1], a[2] - oz], [a[0] + ox, a[1], a[2] + oz], [b[0] - ox, b[1], b[2] - oz], [b[0] + ox, b[1], b[2] + oz], 0x8b929a); f.quad([a[0] - oz, a[1], a[2] + ox], [a[0] + oz, a[1], a[2] - ox], [b[0] - oz, b[1], b[2] + ox], [b[0] + oz, b[1], b[2] - ox], 0x9aa1a8); };
      const N = 6, C = [[-1, -1], [-1, 1], [1, 1], [1, -1]]; C.forEach(([a, d], i) => { const [a2, d2] = C[(i + 1) % 4]; tige(pied(a, d, 0), pied(a, d, h), 0.13); for (let q = 0; q < N; q++) { const y0 = (q / N) * h * 0.95, y1 = ((q + 1) / N) * h * 0.95; tige(pied(a, d, y0), pied(a2, d2, y1), 0.05); tige(pied(a2, d2, y0), pied(a, d, y1), 0.05); } });
      for (const q of [0.72, 0.84, 0.95]) bloc(0, 0, y + h * q, 0.35, q === 0.84 ? 11 : 8, 0.3, 0x8b929a); return;
    }
    if (genre === "stand") { // vieux stands en béton blanc : cases ouvertes vers la piste, muret, toit en terrasse
      bloc(-p / 2 + 0.15, 0, bas, 0.3, l, y + h - bas, BLANC); bloc(0.4, 0, y + h, p + 1.6, l + 0.3, 0.28, 0xdedbd0); bloc(p / 2, 0, bas, 0.25, l, y + 0.95 - bas, BLANC); bloc(p / 2 + 1.15, 0, y + h - 0.35, 0.12, l, 0.75, 0x2f5f9a);
      const n = Math.max(2, Math.round(l / 5)); for (let i = 0; i <= n; i++) bloc(0, (i / n - 0.5) * (l - 0.25), bas, p, 0.25, y + h - bas, 0xe9e6db); return;
    }
    if (genre === "tribune") { // gradins couverts : l'avant est tourné vers la piste
      const n = Math.max(3, Math.round(p / 1.1)), m = p / n, monte = Math.min(0.5, (h - 2.6) / n); for (let i = 0; i < n; i++) bloc(p / 2 - (i + 0.5) * m, 0, bas, m, l, y + 0.7 + i * monte - bas, i % 2 ? 0xd9d5c8 : 0xc9c5b8);
      if (h > 5) { bloc(-p / 2 + 0.12, 0, bas, 0.24, l, y + h - bas, BLANC); bloc(0.3, 0, y + h, p + 1.2, l + 0.4, 0.3, 0xe6e3d9); const k = Math.max(2, Math.round(l / 9)); for (let i = 0; i <= k; i++) bloc(p / 2 - 0.4, (i / k - 0.5) * (l - 0.4), bas, 0.28, 0.28, y + h - bas, BLANC); }
      return;
    }
    if (genre === "paddock") { // bardage en damier rouge, blanc et noir ; une tour a des baies vitrées à l'étage
      bloc(0, 0, bas, p, l, y + h - bas, BLANC); bloc(0, 0, y + h, p + 0.3, l + 0.3, 0.22, 0x3a3f45); const T = [BLANC, 0x1c1e22, ROUGE], tour = h > 6;
      for (const [L, R, long] of [[p, l / 2, true], [l, p / 2, false]] as const) { const n = Math.max(2, Math.round(L / 2)), m = L / n; for (const s of [-1, 1]) for (let i = 0; i < n; i++) for (const r of [0, 1]) { const u = (i - (n - 1) / 2) * m, porte = r === 0 && i % 4 === 1 && !tour, vitre = tour && r === 1, y0 = tour ? y + (r ? h - 2.4 : h * 0.3) : y + 0.15 + r * (h - 0.3) / 2, hh = tour ? (r ? 1.6 : h * 0.25) : (h - 0.3) / 2, t = porte ? 0x5b626b : vitre ? VITRE : T[(i + r + (i >> 2)) % 3]; if (long) bloc(u, s * (R + 0.02), y0, m, 0.06, hh, t); else bloc(s * (R + 0.02), u, y0, 0.06, m, hh, t); } }
      return;
    }
    const mur = { accueil: 0xe9dfc8, local: 0xdad6cb, hangar: 0x8d98a3, boxes: 0xc9ccc9 }[genre] ?? BLANC, toit = { accueil: 0x5b6570, local: 0xa9553b, hangar: 0x5f6d7a, boxes: 0x7d858c }[genre] ?? METAL;
    bloc(0, 0, bas, p, l, y + h - bas, mur); bloc(0, 0, y + h, p + 0.5, l + 0.5, 0.25, toit);
    // Fenêtres ou rideaux sur les deux longs côtés, porte au milieu
    const surP = p >= l, L = surP ? p : l, R = (surP ? l : p) / 2, pas = genre === "boxes" ? 3 : genre === "hangar" ? 5 : 3.2, n = Math.max(1, Math.floor((L - 1) / pas));
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * pas, volet = genre === "boxes" || genre === "hangar", porte = !volet && i === n >> 1, hV = volet ? h * 0.72 : porte ? 2.15 : 1.25, y0 = volet || porte ? y + 0.05 : y + 1, larg = volet ? pas - 0.6 : porte ? 1.6 : 2, t = volet ? [0xb6bcc1, 0x2f62a8, 0xc8352c][i % 3] : porte ? 0x3a4350 : VITRE; if (surP) bloc(u, s * (R + 0.02), y0, larg, 0.08, hV, t); else bloc(s * (R + 0.02), u, y0, 0.08, larg, hV, t); }
    if (genre !== "accueil") return;
    // Accueil : bandeau, et terrasse sur pilotis tournée vers la piste (à gauche du cap), avec garde-corps, tables et parasols
    bloc(0, 0, y + h - 0.75, p + 0.12, l + 0.12, 0.55, ROUGE); const T = 6, d0 = -l / 2 - T / 2, hT = 2.9; bloc(0, d0, y + hT - 0.22, p * 0.7, T, 0.22, 0xa87c50); for (const a of [-1, 0, 1]) bloc(a * p * 0.32, d0 - T / 2 + 0.3, bas, 0.22, 0.22, y + hT - bas, METAL);
    for (const q of [0.5, 1]) { bloc(0, d0 - T / 2 + 0.06, y + hT + q, p * 0.7, 0.06, 0.06, BLANC); for (const s of [-1, 1]) bloc(s * p * 0.35, d0, y + hT + q, 0.06, T, 0.06, BLANC); } for (let i = 0; i <= 14; i++) bloc((i / 14 - 0.5) * p * 0.7, d0 - T / 2 + 0.06, y + hT, 0.06, 0.06, 1.05, BLANC);
    for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 7; bloc(a, d0, y + hT + 0.68, 1.1, 1.1, 0.06, BLANC); bloc(a, d0, y + hT, 0.08, 0.08, 2.3, METAL); bloc(a, d0, y + hT + 2.2, 2.3, 2.3, 0.1, i % 2 ? 0xf2b632 : ROUGE); for (const s of [-1, 1]) bloc(a, d0 + s * 0.95, y + hT + 0.42, 0.9, 0.35, 0.06, 0x7c5a3a); }
    // Escalier vers les stands, au bout de la terrasse
    for (let i = 0; i < 10; i++) bloc(-p * 0.35 - 0.2 - i * 0.32, d0, y + hT - 0.22 - (i + 1) * 0.27, 0.36, 1.6, 0.1, 0xa87c50);
  }

  suivre(x: number, z: number) { this.groupe.visible = Math.hypot(x - this.centre[0], z - this.centre[1]) < this.portee; }
}
