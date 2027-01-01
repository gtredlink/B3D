// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
export const G = 9.81;
export const AIR_MER = 1.2;
export const densiteAir = (altitude: number) => AIR_MER * Math.exp(-Math.max(0, altitude) / 8500);
export const borne = (x: number, min: number, max: number) => (x < min ? min : x > max ? max : x);
export const melange = (a: number, b: number, t: number) => a + (b - a) * t;
export const lisse = (a: number, b: number, x: number) => {
  const t = borne((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Interpolation linéaire dans une table de points [x, y] triée. */
export function table(points: readonly (readonly [number, number])[], x: number): number {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i];
    if (x <= x1) {
      const [x0, y0] = points[i - 1];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return points[points.length - 1][1];
}
