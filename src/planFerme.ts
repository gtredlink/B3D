// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import type { Plan } from "./fondLieux.ts";

/** Cour ouverte sur la route : maison à gauche, grange au fond, hangar à droite, silo et ballots. */
export const PLAN_FERME: Plan = {
  P: 41, w0: -21, w1: 21, acces: 0, entree: 0,
  sols: [[[0, 27, -10.5, 13], "gravier"]],
  boites: [
    [[6, 14, -20, -11], "un bâtiment"], [[27.4, 39.5, -13, 6], "un bâtiment"], [[7, 20, 13.8, 20.6], "un bâtiment"],
    [[29.8, 34.2, 9.6, 14], "le silo"], [[23, 26.4, 14, 20.4], "les ballots de paille"], [[17.6, 21.6, 7.4, 9.8], "le tracteur"], [[16.4, 20.6, -13.6, -12.2], "les ballots de paille"],
  ],
  parcs: [], autos: [[10, -7.9, 90, "pickup"]],
  gens: [
    { pts: [[4, -3], [15, -4.6], [25.6, -5], [25.6, 4]] }, { pts: [[15.6, 11], [22.6, 11.4], [22.8, 5.4]] },
    { pts: [[15.4, -9.4]], pose: "discute", vers: 90 }, { pts: [[15.4, -8.5]], pose: "discute", vers: -90 }, { pts: [[8, 4], [13, 10], [6, 10]], enfant: true },
  ],
  pente: 0.13,
};
