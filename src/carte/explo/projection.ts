// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Lambert-93 (EPSG:2154), ellipsoïde GRS80. */
const N = 0.725607765053267, C = 11754255.4261, XS = 700000, YS = 12655612.0499, EX = 0.0818191910428158, R = Math.PI / 180;
import { versLambert } from "../projection.ts";
export { versLambert };
/** Mètres Lambert-93 vers degrés (longitude, latitude), au centimètre. */
export function versDegres(e: number, n: number): [number, number] {
  const dx = e - XS, dy = YS - n, l = -Math.log(Math.hypot(dx, dy) / C) / N; let p = 2 * Math.atan(Math.exp(l)) - Math.PI / 2;
  for (let k = 0; k < 12; k++) p = 2 * Math.atan(((1 + EX * Math.sin(p)) / (1 - EX * Math.sin(p))) ** (EX / 2) * Math.exp(l)) - Math.PI / 2;
  return [3 + Math.atan2(dx, dy) / N / R, p / R];
}
