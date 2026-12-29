/**
 * Hasard reproductible pour toute la suite : chargé avant chaque fichier par `npm test` (`--import`).
 * Un échec se rejoue donc à l'identique ; `GRAINE=7 npm test` tire une autre suite, pour débusquer un test fragile.
 */
let g = (Number(process.env.GRAINE ?? 1) * 7919 + 1) % 2147483647;
Math.random = () => ((g = (g * 16807) % 2147483647) - 1) / 2147483646;
