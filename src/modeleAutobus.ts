// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Autobus et car conduisibles : la coque du bus de la circulation (`modeleBus.ts`) aux cotes de la fiche, avec un vrai poste de conduite. */
import * as THREE from "three";
import { M, type Soupe } from "./autoCoque.ts";
import type { Mesures } from "./autoStyles.ts";
import { construireBus, type StyleBus } from "./modeleBus.ts";
import { ecrire, type EquipementSecours } from "./modeleSecours.ts";
import { NEZ_LOURDS } from "./voituresBus.ts";

export function autobus(so: Soupe, m: Mesures, coul: number): EquipementSecours {
  const D = m.L / 2 - 0.1, av = -m.L / 2 + NEZ_LOURDS[m.id], ar = av + m.emp, car = m.id === "carscolaire", w = m.l / 2, milieu = av + 2.9;
  // `D` : demi-longueur de la coque, les pare-chocs dépassent de dix centimètres et font la cote de la fiche.
  const style: StyleBus = {
    texte: car ? "SCOLAIRE" : "LIGNE", portes: [[-D + 0.42, -D + 1.6], [milieu - (car ? 0.45 : 0.68), milieu + (car ? 0.45 : 0.68)]], moteur: D - 1.55, ceinture: car ? 1.42 : 1.1, haut: car ? 2.72 : 2.42, poste: false, clim: [-2.2, 2.4],
    montants: [-D + 1.68, av + 0.72, milieu - 0.78, milieu + 0.76, ar - 0.7, ar + 0.75, D - 1.55], sieges: [av - 0.1, av + 0.72, av + 1.54, milieu + 1.25, milieu + 2.07, milieu + 2.89, milieu + 3.71, milieu + 4.5].filter((z) => z < D - 1.2), barres: car ? [] : [av - 0.6, milieu - 0.75, milieu + 0.75],
  };
  // Essieux : les roues tiennent à quelque chose.
  for (const z of [av, ar]) { so.geo(new THREE.CylinderGeometry(0.075, 0.075, m.l - 0.5, 10).rotateZ(Math.PI / 2).translate(0, m.r, z), M.PLASTIQUE, 0x1b1d21); so.geo(new THREE.BoxGeometry(0.5, 0.3, 0.4).translate(0, 0.4, z), M.PLASTIQUE, 0x1b1d21); }
  construireBus(so, { L: 2 * D, l: m.l, h: m.h, av, ar, r: m.r }, coul, style);
  if (car) for (const s of [-1, 1]) ecrire(so, "TRANSPORT SCOLAIRE", 0.17, s * (w + 0.006), 1.3, s > 0 ? (milieu + ar) / 2 + 0.9 : 0.4, (s * Math.PI) / 2, 0x1b1d21);
  else for (const s of [-1, 1]) ecrire(so, "LIGNES D AZUR", 0.2, s * (w + 0.006), 0.98, ar + 1.75, (s * Math.PI) / 2, 0xffffff);
  return { gyros: [], lance: [0, 0, 0], poste: { bus: true, x: -w + 0.66, demi: w - 0.1, plancher: 0.86, assise: 1.2, oeil: 1.95, zOeil: -D + 1.4, zPlanche: -D + 0.78, yPlanche: 1.36, toit: m.h - 0.62, fond: -D + 2.0, incl: 0.85, baie: -D + 0.12 } };
}
