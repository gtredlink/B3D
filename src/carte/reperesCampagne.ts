// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * La campagne (fermes, hameaux, chemins) s'est bâtie autour d'une signalisation donnée. Ce qui l'a alors fait reculer est gardé
 * ici, et les panneaux d'aujourd'hui n'y comptent plus : on les revoit sans déplacer une maison. Ne rien ajouter.
 */
/** Pieds de panneaux et de bornes qui ont écarté une construction ou un chemin : x, z, rayon. */
export const EMPRISES_CAMPAGNE: readonly (readonly [number, number, number])[] = [[-628.43,522.72,0.09], [-6689.2,7512.13,0.09], [6604.44,-863.45,0.09], [5299.08,-6983.14,0.09], [1268.31,6626.02,0.09], [9694.77,6059.28,0.09], [1987.23,9725.23,0.09], [2491.21,10502.6,0.09], [7638.04,6487.21,0.09], [-139.63,-205.44,0.09], [9082.38,6120.21,0.09], [-576.5,1953.55,0.09], [-666.23,2855.1,0.09], [8681.51,7971.06,0.09], [8625.88,5788.28,0.09], [7593.17,7093.41,0.09], [-9515.21,1739.76,0.09], [7841.62,2551.8,0.09], [2814.19,-2622,0.09], [5118.46,9684.98,0.09], [3946,-1793.61,0.09], [-10988.97,-1992.31,0.09], [-2299.59,899.13,0.09], [-8233.22,8959.04,0.09], [5889.03,-9980.39,0.09], [2369.26,3144.98,0.09], [-8265.18,25.87,0.09], [1491.48,3094.01,0.09], [1933.77,7298.91,0.09], [857.68,-2062.12,0.09], [5895.08,-7476.68,0.09], [-1938.19,-3079.9,0.09], [10113.7,5645.33,0.09], [-76.47,118.11,0.09], [-8811.7,-1040.52,0.09], [-8901.76,-975.82,0.09], [867.01,3189.96,0.09], [1321.68,8556.04,0.09], [3155.12,6981.76,0.09], [3079.59,10061.65,0.09], [-7781.91,-6404.9,0.09], [755.82,-2191.56,0.09], [716.06,-2219.82,0.09], [-110.86,12.89,0.09], [-97.91,10.33,0.09], [-8985.87,-933.47,0.07]];
/** Rappels de limitation qui ont écarté un hameau : x, z, route. */
export const RAPPELS_CAMPAGNE: readonly (readonly [number, number, string])[] = [[-9567.67, 1724.42, "corniche-landes~3"], [7225.86, -1689.04, "tour-du-lac~3"]];
