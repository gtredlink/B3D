// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Volants dessinés à part, partagés par plusieurs voitures d'une même époque. Dans leur plan, face à +z. */
import * as THREE from "three";
import { M, type Soupe } from "./autoCoque.ts";
import type { Outils } from "./habitaclePiste.ts";
import { plaque } from "./habitacleTarn.ts";

type V2 = [number, number];
const PI = Math.PI, CUIR = 0x141518, COUSSIN = 0x26282c, OMBRE = 0x08090a;

/**
 * Volant des années 1998 à 2008 : grand coussin en écusson qui descend en pointe vers la branche basse, trois branches larges de la même matière,
 * cuir coupé par quatre coutures, renflements aux pouces. Aucune touche : la radio et le régulateur sont sur des satellites.
 */
export function volantEcusson(o: Outils, vo: Soupe, R: number, piqure: number | null) {
  const { place } = o, jante = new THREE.TorusGeometry(R, 0.0168, 7, 30), p = jante.getAttribute("position");
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), Math.abs(p.getX(i))), b = Math.abs(a - 0.5) < 0.34 ? 0.0032 * Math.cos((a - 0.5) * 4.6) : 0, k = 1 - b / Math.hypot(p.getX(i), p.getY(i)); p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k); }
  jante.computeVertexNormals(); vo.geo(jante, M.TISSU, CUIR);
  vo.geo(new THREE.TorusGeometry(R - 0.015, 0.001, 3, 30), M.TISSU, piqure ?? 0x303338, place(0, 0, 0.0072));
  // Quatre raccords de cuir : au-dessus des pouces et de part et d'autre du bas.
  for (const s of [-1, 1]) for (const a of [1.02, -1.02]) vo.geo(new THREE.TorusGeometry(0.0172, 0.0009, 3, 9).rotateX(PI / 2), M.TISSU, OMBRE, place(s * Math.cos(a) * R, Math.sin(a) * R, 0, 0, 0, s > 0 ? a : PI - a));
  // Branches : larges au coussin, évasées à la jante, dans le prolongement de l'écusson.
  const miroir = (l: V2[]): V2[] => [...l, ...l.slice().reverse().map(([x, y]) => [-x, y] as V2)], r = R - 0.007;
  vo.geo(plaque([[-r, -0.03], [-0.07, -0.026], [0.07, -0.026], [r, -0.03], [r, 0.026], [0.09, 0.03], [-0.09, 0.03], [-r, 0.026]], 0.012, 0.015, 3), M.PLASTIQUE, 0x1b1c20, place(0, 0, -0.001));
  vo.geo(plaque([[-0.043, -r], [0.043, -r], [0.031, -0.115], [0.04, -0.07], [-0.04, -0.07], [-0.031, -0.115]], 0.012, 0.015, 3), M.PLASTIQUE, 0x1b1c20, place(0, 0, -0.001));
  // Coussin : bombé en deux marches, bord supérieur en arc.
  const contour = (e: number): V2[] => miroir([[0.03 - e, -0.108 + e], [0.052 - e, -0.062], [0.092 - e, -0.018 + e * 0.4], [0.096 - e, 0.03 - e], [0.06 - e * 0.6, 0.053 - e], [0.02, 0.06 - e]]);
  const bombe = (l: V2[], ep: number, biseau: number) => { const f = new THREE.Shape(l.map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(f, { depth: ep, bevelEnabled: true, bevelThickness: biseau, bevelSize: biseau, bevelSegments: 2, curveSegments: 1 }); return g; };
  vo.geo(bombe(contour(0.008), 0.016, 0.008), M.PLASTIQUE, 0x1b1c20, place(0, 0, 0.004));
  vo.geo(bombe(contour(0.017), 0.004, 0.007), M.PLASTIQUE, COUSSIN, place(0, 0, 0.0275));
  // Écusson uni.
  vo.geo(new THREE.CylinderGeometry(0.0135, 0.014, 0.0025, 14).rotateX(PI / 2), M.CHROME, 0xc9cdd3, place(0, 0.012, 0.0395)); vo.geo(new THREE.CylinderGeometry(0.0108, 0.0108, 0.003, 14).rotateX(PI / 2), M.LAQUE, 0x23262c, place(0, 0.012, 0.0396));
}
