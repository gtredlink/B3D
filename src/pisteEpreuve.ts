// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Épreuves sur circuit : temps de référence d'une portion et avancée réelle du joueur sur la piste. Sans DOM. */
import type { PointsCircuit } from "./carte/circuit.ts";
import { allures, tracer, type Trajectoire } from "./carte/trajectoire.ts";
import { projeterCircuit, TOLERANCE_BORD } from "./chrono.ts";
import { type Limites, limitesMoto, limitesVoiture, poussee } from "./limitesVehicule.ts";
import type { FicheMoto } from "./motos.ts";
import { G } from "./physique/maths.ts";
import type { FicheVoiture } from "./voitures.ts";

/** Portion à parcourir : abscisse de départ dans le tour et longueur (m). */
export interface Portion { de: number; longueur: number }
const traces = new WeakMap<PointsCircuit, Trajectoire>();

/** Temps (s) d'un excellent pilote sur la portion, départ arrêté : la trajectoire des pilotes du circuit, et les relances que permet le moteur. */
export function tempsPiste(c: PointsCircuit, genre: "moto" | "voiture", f: FicheMoto | FicheVoiture, p: Portion): number {
  let t = traces.get(c); if (!t) traces.set(c, (t = tracer(c)));
  const l: Limites = genre === "moto" ? limitesMoto(f as FicheMoto) : limitesVoiture(f as FicheVoiture), v = allures(c, t, l, t.k), n = v.length, i0 = Math.round(p.de / c.pas), N = Math.round(p.longueur / c.pas);
  let u = 1, temps = 0;
  for (let j = 0; j < N; j++) {
    const i = (i0 + j) % n, suite = Math.min(v[(i + 1) % n], Math.sqrt(Math.max(1, u * u + 2 * (poussee(l, u) - G * c.pentes[i]) * c.pas)));
    temps += (2 * c.pas) / (u + suite); u = suite;
  }
  return temps;
}

/** Au-delà de ce saut (m) entre deux images, le véhicule n'a pas suivi la piste. */
const SAUT = 60;
/** Suit le joueur le long de la piste. `fait` ne monte qu'en roulant dans le bon sens, sans sauter de portion. */
export class SuiviPiste {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  fait = 0; hors = false; coupe = false;
  private c: PointsCircuit; private rang: number; private s: number;
  constructor(c: PointsCircuit, de: number) { this.c = c; this.rang = Math.round(de / c.pas) % c.points.length; this.s = de; }
  suivre(x: number, z: number) {
    const L = this.c.points.length * this.c.pas, p = projeterCircuit(this.c, x, z, this.rang); let d = p.s - this.s; if (d > L / 2) d -= L; else if (d < -L / 2) d += L;
    this.rang = p.i; this.s = p.s; this.hors = p.bord > TOLERANCE_BORD;
    if (Math.abs(d) > SAUT) this.coupe = true; else this.fait += d;
  }
}
