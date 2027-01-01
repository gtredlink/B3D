// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Clients du taxi, assis dans la voiture du joueur : à l'arrière d'abord, puis à côté du conducteur. Un seul maillage par course. */
import * as THREE from "three";
import { type Caisse, geometries } from "./autoCaisse.ts";
import { peauDe, teteTrafic } from "./autoConducteur.ts";
import { M, Soupe } from "./autoCoque.ts";
import type { Habitacle } from "./autoHabitacle.ts";

/** Place assise : milieu, dessus du coussin, plan du dos, plancher, limite des genoux et dessous du pavillon. */
export interface Place { x: number; y: number; dos: number; sol: number; devant: number; toit: number; arriere: boolean }

/** Hauteur du centre de la tête au-dessus du coussin, et haut du crâne au-dessus de ce centre. */
const TETE = 0.67, CRANE = 0.145;
const HAUTS = [0x2d4f7f, 0x8c3b35, 0x4f6b4c, 0xb9b3a6, 0x35373d, 0xc79a4b, 0x6d5a86], BAS = [0x2a2e38, 0x5a5348, 0x3a4a63, 0x1f2024];

/** Places libres pour des clients, dans l'ordre où elles se prennent. */
export function placesClients(ca: Caisse, h: Habitacle, passagers: number): Place[] {
  if (ca.secours) return [];
  const toit = (x: number, z: number) => (h.toit > 90 ? 99 : ca.carene.surDessus(Math.min(z, ca.c.zAr - 0.06), Math.abs(x) + 0.08, new THREE.Vector3()).y - 0.035), l: Place[] = [], b = h.banquette;
  if (b) {
    const borne = (a: readonly number[], k: number) => { let lo = Infinity, hi = -Infinity; for (let i = k; i < a.length; i += 3) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); } return [lo, hi]; };
    const y = borne(b.assise, 1)[1], demi = borne(b.dossier, 0)[1], [z0] = borne(b.dossier, 2), x = Math.min(0.42, demi - 0.25);
    for (const s of [1, -1]) l.push({ x: s * x, y, dos: z0 + 0.02, sol: h.pieds.sol, devant: b.dosAvant, toit: toit(x, z0), arriere: true });
    if (demi > 0.6) l.push({ x: 0, y, dos: z0 + 0.02, sol: h.pieds.sol + 0.06, devant: b.dosAvant, toit: toit(0, z0), arriere: true });
  }
  const avant: Place = { x: -h.oeil[0], y: h.siege[0] + 0.03, dos: h.oeil[2] + 0.2, sol: h.pieds.sol, devant: h.pieds.z, toit: h.toit, arriere: false };
  // Le siège avant se prend avant la place du milieu.
  l.splice(Math.min(2, l.length), 0, avant);
  return l.slice(0, passagers);
}

/** Un client : buste adossé, mains sur les cuisses, jambes pliées. `taille` : 1 pour un adulte, moins pour un enfant. */
function asseoir(so: Soupe, p: Place, graine: number, taille: number) {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(p.x + x, y, z), haut = HAUTS[graine % HAUTS.length], bas = BAS[(graine >> 2) % BAS.length];
  const tube = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, c: number) => so.geo(new THREE.CylinderGeometry(r1, r0, Math.max(0.02, a.distanceTo(b)), 7), M.TISSU, c,
    new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1)));
  const boule = (o: THREE.Vector3, r: number, c: number) => so.geo(new THREE.SphereGeometry(r, 8, 6), M.TISSU, c, new THREE.Matrix4().setPosition(o));
  // Sous un pavillon bas, on se tasse.
  const yT = Math.min(p.y + TETE * taille, p.toit - CRANE), H = yT - p.y, k = H / TETE, zT = p.dos - 0.05, zB = p.dos - 0.15;
  teteTrafic(so, p.x, yT, zT, graine);
  const cou = V(0, yT - 0.15, zT + 0.02), bassin = V(0, p.y + 0.1, zB), axe = cou.clone().sub(bassin), long = Math.max(0.14, axe.length());
  const profil = ([[0.13, -0.1], [0.15, 0.05], [0.148, 0.4], [0.168, 0.76], [0.14, 0.92], [0.055, 1]] as const).map(([r, y]) => new THREE.Vector2(r * (0.7 + 0.3 * taille), y * long));
  so.geo(new THREE.LatheGeometry(profil, 12).scale(1.16, 1, 0.7), M.TISSU, haut, new THREE.Matrix4().compose(bassin, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axe.clone().normalize()), new THREE.Vector3(1, 1, 1)));
  const epaule = bassin.clone().addScaledVector(axe, 0.8), genouZ = Math.max(p.devant + 0.1, zB - 0.44 * taille), yG = Math.max(p.y + 0.12, p.sol + 0.38 * taille);
  for (const s of [-1, 1]) {
    const hanche = V(s * 0.09, p.y + 0.09, zB), genou = V(s * 0.12, yG, genouZ), pied = V(s * 0.11, p.sol + 0.07, Math.max(p.devant + 0.12, genouZ - (p.arriere ? 0 : 0.2) + (p.arriere ? 0.04 : 0)));
    tube(hanche, genou, 0.082, 0.062, bas); boule(genou, 0.062, bas); tube(genou, pied, 0.058, 0.042, bas);
    so.geo(new THREE.BoxGeometry(0.085, 0.07, 0.23), M.TISSU, 0x1b1c20, new THREE.Matrix4().setPosition(pied.x, p.sol + 0.036, pied.z - 0.05));
    const e = V(s * 0.175 * (0.7 + 0.3 * taille), epaule.y, epaule.z), main = hanche.clone().lerp(genou, 0.62).add(new THREE.Vector3(-s * 0.02, 0.09, 0)), coude = V(s * 0.215, epaule.y - 0.25 * k * taille, epaule.z - 0.06);
    tube(e, coude, 0.056, 0.045, haut); boule(e, 0.06, haut); boule(coude, 0.046, haut); tube(coude, main, 0.044, 0.032, haut); boule(main, 0.038, peauDe(graine));
  }
}

/** Géométrie des clients d'une course (repère de la caisse) ; null si aucun ne tient. */
export function geoClients(ca: Caisse, h: Habitacle, passagers: number, nombre: number, graine: number, enfants = 0): THREE.BufferGeometry | null {
  const l = placesClients(ca, h, passagers).slice(0, nombre); if (!l.length) return null;
  const so = new Soupe(); l.forEach((p, i) => asseoir(so, p, (graine + i * 7919) >>> 0, i > 0 && i <= enfants ? 0.78 : 1));
  return geometries(so).opaque;
}
/** Enfants d'après le nom des clients : au plus deux, jamais seuls en voiture. */
export const enfantsDe = (titre: string, n: number) => (/famille|enfant|parents et/i.test(titre) ? Math.min(2, n - 1) : 0);
