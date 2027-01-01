// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Hasard reproductible pour toute la suite : chargé avant chaque fichier par `npm test` (`--import`).
 * Un échec se rejoue donc à l'identique ; `GRAINE=7 npm test` tire une autre suite, pour débusquer un test fragile.
 */
let g = (Number(process.env.GRAINE ?? 1) * 7919 + 1) % 2147483647;
Math.random = () => ((g = (g * 16807) % 2147483647) - 1) / 2147483646;
