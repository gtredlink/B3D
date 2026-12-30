/** Monde plat et vide pour les essais de poursuite : bitume sec, aucune voie marquée. */
import type { Obstacle } from "../src/chocs.ts";
import type { MondePolice } from "../src/poursuivant.ts";
import type { Usager } from "../src/trafic.ts";
export const mondePlat = (plus: Partial<MondePolice> = {}): MondePolice => ({ sol: () => ({ hauteur: 0, mu: 1, roulement: 0.013 }), voie: null, usagers: [], obstacles: () => [], ...plus });
export const voitureArretee = (x: number, z: number): Usager => ({ type: 0, teinte: 0, x, z, y: 0, cap: 0, vx: 0, vz: 0, w: 0, m: 1200, I: 1800, dl: 0.88, dL: 2.05, sens: 1, s: 0, d: 0, vit: 0, freine: false, klaxon: 0, bloque: 0, deport: false, libre: 0, tour: 0, biais: 0, clignotant: 0 });
export const mur = (x1: number, z1: number, x2: number, z2: number): Obstacle => ({ forme: "segment", x1, z1, x2, z2, r: 0.3, nom: "un mur" });
