// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Éclat des feux stop : lueur vive sur les deux feux, de jour comme de nuit, et troisième feu central des voitures récentes.
 * Une seule pièce par véhicule, montrée seulement au freinage ; elle suit les feux cassés comme les autres (`vestirFeux`).
 */
import * as THREE from "three";
import { M, type Soupe } from "./autoCoque.ts";
import type { Caisse } from "./autoCaisse.ts";
import { geoHalos, TROISIEME, type Optique } from "./autoMatieres.ts";
import { electroniqueDe } from "./physique/equipements.ts";

/** Première année où le troisième feu est courant (obligatoire en Europe sur les modèles neufs à partir de 1998). */
export const ANNEE_TROISIEME = 1998;
export interface Troisieme { x: number; y: number; z: number; /** Demi-largeur et demi-hauteur. */ l: number; h: number; /** Inclinaison du verre, rad : 0 = d'aplomb. */ a: number }

/** Où se trouve le troisième feu : celui du portrait, sinon en haut de la lunette, ou au bout de la poupe quand le toit finit loin devant ; `null` pour une ancienne, une découverte ou un pick-up. */
export function troisiemeFeu(ca: Caisse, annee = electroniqueDe("voiture", ca.m.id).annee): Troisieme | null {
  const dessine = celuiDuPortrait(ca.so); if (dessine) return dessine;
  if (ca.secours || (annee && annee < ANNEE_TROISIEME) || ["classique", "groupeb"].includes(ca.m.carrosserie ?? "") || ["cabriolet", "barquette", "pickup"].includes(ca.t.corps)) return null;
  const { zFin, zPied } = ca.c, loin = zFin < ca.c.zEssAr - 0.85, haut = ca.carene.dessus(zFin, 0);
  // Sous l'arête du toit, derrière la vitre : 8 cm plus bas, sans dépasser le milieu de la lunette.
  let s = loin ? ca.c.zAr - 0.08 : zFin; if (!loin) for (const fin = zFin + (zPied - zFin) * 0.5; s < fin && ca.carene.dessus(s, 0) > haut - 0.08;) s += 0.01;
  const y = ca.carene.dessus(s, 0), e = 0.02, pente = (ca.carene.dessus(s + e, 0) - ca.carene.dessus(s - e, 0)) / (2 * e),
    a = Math.max(0, Math.min(0.6, Math.PI / 2 - Math.atan(Math.max(0, -pente))));
  return { x: 0, y: y + Math.sin(a) * 0.022, z: s + Math.cos(a) * 0.022, l: 0.16, h: 0.016, a };
}
function celuiDuPortrait(so: Soupe): Troisieme | null {
  let n = 0; const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let t = 0; t < so.nt; t++) if (so.c[t] === TROISIEME && so.m[t] !== M.VIDE) { n++; for (let s = 0; s < 3; s++) for (let a = 0; a < 3; a++) { const v = so.v[t * 27 + s * 9 + a]; b[a] = Math.min(b[a], v); b[a + 3] = Math.max(b[a + 3], v); } }
  return n ? { x: 0, y: (b[1] + b[4]) / 2, z: b[5] + 0.012, l: (b[3] - b[0]) / 2, h: Math.max(0.008, (b[4] - b[1]) / 2), a: 0 } : null;
}

/** Lueur de freinage : halos posés sur les feux, cœur presque blanc-rouge, et troisième feu plein. */
export function geoStop(feux: Optique[], troisieme: Troisieme | null = null): THREE.BufferGeometry {
  const g = geoHalos([], feux, null, 0, 0.1), c = g.getAttribute("color"), ajout: number[] = [], teinte: number[] = [];
  for (let i = 0; i < c.count; i++) { const r = c.getX(i); c.setXYZ(i, r * 1.5, r * r * 0.14, r * r * 0.08); }
  if (troisieme) {
    const { x, y, z, l, h, a } = troisieme, ca = Math.cos(a), sa = Math.sin(a), pt = (u: number, v: number) => [x + u, y + v * ca, z - v * sa], rect = (L: number, H: number, k: number[], bord: number[]) => {
      // Un cœur plein et un bord qui s'éteint : huit triangles par nappe.
      const p = [[-L, -H], [L, -H], [L, H], [-L, H]]; for (let i = 0; i < 4; i++) { const q = p[i], r = p[(i + 1) % 4]; ajout.push(...pt(0, 0), ...pt(q[0], q[1]), ...pt(r[0], r[1])); teinte.push(...k, ...bord, ...bord); }
    };
    rect(l, h, [1, 0.12, 0.07], [1, 0.09, 0.05]); rect(l + 0.06, h + 0.04, [0.5, 0.02, 0.01], [0, 0, 0]);
  }
  const pos = g.getAttribute("position").array, col = c.array, P = new Float32Array(pos.length + ajout.length), C = new Float32Array(P.length);
  P.set(pos); P.set(ajout, pos.length); C.set(col); C.set(teinte, pos.length); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("color", new THREE.BufferAttribute(C, 3)); return g;
}
