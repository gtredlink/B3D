// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Lambert-93 (EPSG:2154), ellipsoïde GRS80 : longitude et latitude en degrés vers mètres (est, nord). */
export function versLambert(lon: number, lat: number): [number, number] {
  const n = 0.725607765053267, c = 11754255.4261, xs = 700000, ys = 12655612.0499, e = 0.0818191910428158, r = Math.PI / 180, p = lat * r;
  const l = Math.log(Math.tan(Math.PI / 4 + p / 2) * ((1 - e * Math.sin(p)) / (1 + e * Math.sin(p))) ** (e / 2)), R = c * Math.exp(-n * l), g = n * (lon - 3) * r;
  return [xs + R * Math.sin(g), ys - R * Math.cos(g)];
}
