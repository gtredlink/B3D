// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Ce qui distingue certains postes de conduite au premier regard : pièces ajoutées à la planche et à la console communes. */
import * as THREE from "three";
import { M } from "./autoCoque.ts";
import type { Outils } from "./habitaclePiste.ts";

/** Cotes du poste : planche (`zB`, `yB`), plancher, combiné (`xC`, `yCad`, `zCad`, demi-largeur `dw`), yeux (`zOeil`). */
export interface Cotes { xC: number; yCad: number; zCad: number; dw: number; zB: number; yB: number; yPl: number; zOeil: number }

const ALU = 0xa9adb4, NOIR = 0x0c0d0f, JAUNE = 0xe6b422;

/** Sportive à moteur central : cloison inclinée entre les sièges, rangée de touches sur son arête, sélecteur à boutons. */
function cloison(o: Outils, c: Cotes) {
  const { so, lum, place } = o, x = 0.095, z0 = c.zB - 0.02, z1 = c.zOeil + 0.14, y0 = c.yB - 0.004, y1 = c.yPl + 0.31;
  const forme = new THREE.Shape([[z0, c.yPl + 0.14], [z0, y0], [z0 + 0.07, y0 - 0.008], [z1, y1], [z1, c.yPl + 0.14]].map(([z, y]) => new THREE.Vector2(z, y)));
  so.geo(new THREE.ExtrudeGeometry(forme, { depth: 0.034, bevelEnabled: false }).rotateY(-Math.PI / 2), M.PLASTIQUE, 0x191a1e, place(x + 0.017, 0, 0));
  const dz = z1 - (z0 + 0.07), dy = y1 - (y0 - 0.008), pente = Math.atan2(-dy, dz), l = Math.hypot(dz, dy);
  const sur = (u: number, h: number) => [z0 + 0.07 + dz * u + Math.sin(pente) * h, y0 - 0.008 + dy * u + Math.cos(pente) * h] as const;
  for (const [dx, col, m] of [[-0.020, JAUNE, M.TISSU], [0.020, ALU, M.ALU]] as const) { const [z, y] = sur(0.5, 0.001); so.geo(new THREE.BoxGeometry(0.004, 0.004, l), m, col, place(x + dx, y, z, pente)); }
  for (let i = 0; i < 11; i++) {
    const [z, y] = sur(0.07 + i * 0.08, 0.006);
    so.geo(new THREE.BoxGeometry(0.026, 0.012, l * 0.055), M.ALU, 0x80858d, place(x, y, z, pente));
    const [z2, y2] = sur(0.07 + i * 0.08, 0.0128);
    lum.geo(new THREE.BoxGeometry(0.010, 0.001, 0.004), 0, i < 2 || i > 8 ? 0xff5a3c : 0xcfe0ff, place(x, y2, z2, pente));
  }
  // Sélecteur : quatre touches sur la console.
  for (let i = 0; i < 4; i++) so.geo(o.galet(0.034, 0.016, 0.030, 0.006), M.ALU, i === 3 ? 0x6d737b : ALU, place(0.005, c.yPl + 0.268, c.zOeil - 0.235 + i * 0.038));
}

/** Coupé américain : seconde casquette côté passager et rangée de basculeurs chromés sous la façade. */
function basculeurs(o: Outils, c: Cotes) {
  const { so, place } = o, x = -c.xC, H = 0.085, d = c.dw;
  so.geo(new THREE.TorusGeometry(d, 0.016, 6, 18, Math.PI).scale(1, H / d, 3.2), M.PLASTIQUE, 0x17181b, place(x, c.yCad - 0.05, c.zCad - 0.02));
  so.geo(new THREE.CircleGeometry(d, 18, 0, Math.PI).scale(1, H / d, 1), M.PLASTIQUE, 0x22242a, place(x, c.yCad - 0.05, c.zCad - 0.012));
  const y = c.yB - 0.196, z = c.zB + 0.046;
  so.geo(o.galet(0.24, 0.052, 0.030, 0.008), M.ALU, ALU, place(0.02, y, z - 0.018));
  for (let i = 0; i < 5; i++) {
    const xb = 0.02 + (i - 2) * 0.042;
    so.geo(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 10).rotateX(Math.PI / 2), M.PLASTIQUE, NOIR, place(xb, y, z));
    so.geo(new THREE.CylinderGeometry(0.0075, 0.005, 0.034, 8), M.CHROME, 0xdfe3e8, place(xb, y + 0.007, z + 0.014, 1.15));
  }
}

/** Pick-up de rallye : aérateurs en hauteur de part et d'autre de l'écran, grosses molettes, molette de transmission et porte-gobelets. */
function console4x4(o: Outils, c: Cotes) {
  const { so, lum, place } = o, z = c.zB + 0.022, y = c.yB - 0.085;
  for (const s of [-1, 1]) {
    const x = 0.02 + s * 0.148;
    so.geo(o.galet(0.058, 0.132, 0.036, 0.012), M.ALU, 0x80858d, place(x, y, z));
    so.geo(o.galet(0.042, 0.116, 0.038, 0.008), M.PLASTIQUE, NOIR, place(x, y, z + 0.0045));
    for (let k = -2; k <= 2; k++) so.geo(new THREE.BoxGeometry(0.038, 0.004, 0.004), M.PLASTIQUE, 0x4a4d53, place(x, y + k * 0.022, z + 0.023));
    so.geo(new THREE.BoxGeometry(0.006, 0.096, 0.005), M.ALU, ALU, place(x, y, z + 0.024));
  }
  for (const s of [-1, 0, 1]) {
    const x = 0.02 + s * 0.078, r = s ? 0.021 : 0.027, yk = c.yB - 0.196;
    so.geo(new THREE.CylinderGeometry(r, r * 1.08, 0.034, 14).rotateX(Math.PI / 2), M.PLASTIQUE, 0x2c2f35, place(x, yk, c.zB + 0.045));
    so.geo(new THREE.RingGeometry(r * 0.72, r * 0.92, 14), M.ALU, ALU, place(x, yk, c.zB + 0.063));
    lum.geo(new THREE.RingGeometry(r * 1.05, r * 1.16, 14), 0, 0x4f9bff, place(x, yk, c.zB + 0.050));
  }
  const yc = c.yPl + 0.266;
  so.geo(new THREE.CylinderGeometry(0.030, 0.034, 0.026, 16), M.ALU, ALU, place(-0.035, yc, c.zOeil - 0.085));
  so.geo(new THREE.BoxGeometry(0.008, 0.004, 0.045), M.TISSU, NOIR, place(-0.035, yc + 0.015, c.zOeil - 0.085));
  for (const x of [0.0, 0.075]) { so.geo(new THREE.TorusGeometry(0.033, 0.005, 4, 10).rotateX(Math.PI / 2), M.ALU, 0x80858d, place(x, c.yPl + 0.294, c.zOeil + 0.045)); so.geo(new THREE.CircleGeometry(0.031, 10).rotateX(-Math.PI / 2), M.PLASTIQUE, 0x050506, place(x, c.yPl + 0.292, c.zOeil + 0.045)); }
}

/** Roadster japonais 9 000 tr/min : satellite gauche avec gros bouton rouge de démarrage, satellite droit de climatisation, trappe radio alu et tunnel haut. */
function posteRoadster(o: Outils, c: Cotes) {
  const { so, lum, place, galet } = o;
  const zS = c.zB + 0.010, yS = c.yCad - 0.052;
  // Satellite gauche : gros bouton rouge ENGINE START + commandes audio
  const limG = o.demiInt(zS, yS, 0.10);
  const xG = Math.max(-limG + 0.044, c.xC - c.dw - 0.040);
  so.geo(galet(0.068, 0.108, 0.032, 0.012), M.PLASTIQUE, 0x16181c, place(xG, yS, zS - 0.014, 0, 0.22));
  // Bague argentée autour du bouton rouge
  so.geo(new THREE.TorusGeometry(0.020, 0.0038, 8, 22), M.CHROME, 0xd8dde4, place(xG, yS + 0.020, zS + 0.007, 0, 0.22));
  // Gros bouton rouge de démarrage
  so.geo(new THREE.CylinderGeometry(0.0185, 0.0195, 0.016, 22).rotateX(Math.PI / 2), M.LAQUE, 0xd91418, place(xG, yS + 0.020, zS + 0.010, 0, 0.22));
  lum.geo(new THREE.RingGeometry(0.017, 0.021, 22), 0, 0xff2820, place(xG, yS + 0.020, zS + 0.019, 0, 0.22));
  lum.geo(new THREE.CircleGeometry(0.013, 18), 0, 0xff3b2f, place(xG, yS + 0.020, zS + 0.0185, 0, 0.22));
  // Deux touches audio sous le bouton rouge
  for (let i = 0; i < 2; i++) {
    so.geo(galet(0.034, 0.015, 0.012, 0.004), M.PLASTIQUE, 0x2a2d33, place(xG, yS - 0.016 - i * 0.020, zS + 0.006, 0, 0.22));
  }
  // Satellite droit : deux molettes de climatisation cerclées d'ambre
  const xD = Math.min(-0.085, c.xC + c.dw + 0.038);
  so.geo(galet(0.064, 0.104, 0.032, 0.012), M.PLASTIQUE, 0x16181c, place(xD, yS, zS - 0.014, 0, -0.18));
  for (let i = 0; i < 2; i++) {
    const yk = yS + 0.022 - i * 0.044;
    so.geo(new THREE.CylinderGeometry(0.0155, 0.0165, 0.016, 16).rotateX(Math.PI / 2), M.PLASTIQUE, 0x24262b, place(xD, yk, zS + 0.008, 0, -0.18));
    lum.geo(new THREE.RingGeometry(0.016, 0.019, 16), 0, 0xff6a1a, place(xD, yk, zS + 0.012, 0, -0.18));
  }
  // Trappe radio métallique brossée intégrée flush dans la console centrale
  const yR = c.yB - 0.094, zR = c.zB - 0.002;
  so.geo(galet(0.186, 0.072, 0.020, 0.008), M.ALU, 0x9aa0a8, place(0.0, yR, zR));
  so.geo(new THREE.BoxGeometry(0.176, 0.005, 0.008), M.PLASTIQUE, 0x0b0c0f, place(0.0, yR + 0.028, zR + 0.010));
  // Tunnel central étroit et haut dans l'axe
  so.geo(galet(0.125, 0.09, 0.36, 0.022), M.PLASTIQUE, 0x17181c, place(0.0, c.yPl + 0.22, c.zOeil - 0.16));
}

export function signature(facade: string | undefined, o: Outils, c: Cotes) {
  if (facade === "cloison") cloison(o, c);
  else if (facade === "basculeurs") basculeurs(o, c);
  else if (facade === "franchisseur") console4x4(o, c);
  else if (facade === "sorano") posteRoadster(o, c);
}
