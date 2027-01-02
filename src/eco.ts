// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Défi éco d'une mission : la consommation à ne pas dépasser, propre au véhicule en main, à la charge et au relief du trajet. */
import { consoType } from "./autonomie.ts";
import type { Vehicule } from "./physique/vehicule.ts";

/** kWh d'électricité comptés comme un litre d'essence, pour juger tous les véhicules dans la même unité. */
export const KWH_PAR_LITRE = 4;
/** Marge sur un trajet tranquille : carrefours, giratoires et ralentissements de la circulation, que personne n'évite. */
const MARGE = 1.85;
/** Une moto relance et ralentit à moindre frais : la même marge offrirait le bonus aux plus sobres, gaz en grand. */
const MARGE_MOTO = 1.55;
/** Travail aux roues tiré d'un litre, kWh. */
const RENDU = { essence: 2.4, hybride: 3.1, electrique: 3.4 };

/** Peu de réserve de puissance : même à fond, il boit à peine plus qu'au calme, et la marge ordinaire offrirait le bonus. */
function retenue(f: { masse: number; scx?: number; couple: readonly (readonly [number, number])[] }): number {
  const kW = f.couple.reduce((m, [t, n]) => Math.max(m, (n * t * 0.10472) / 1000), 0), v = 75 / 3.6;
  const besoin = ((0.6 * (f.scx ?? 0.5) * v * v + (f.masse + 80) * 9.81 * 0.012) * v) / 1000;
  return Math.min(1, 0.35 + (0.093 * kW) / besoin);
}

export interface Relief { longueur: number; montee: number; descente: number }
/** Longueur, montées et descentes cumulées le long d'un tracé ; les points sans altitude sont sautés. */
export function reliefDe(points: readonly { x: number; z: number; y?: number }[], longueur: number): Relief {
  let y0: number | undefined, montee = 0, descente = 0;
  for (const { y } of points) {
    if (y === undefined) continue;
    if (y0 === undefined) { y0 = y; continue; }
    const d = y - y0; if (Math.abs(d) < 0.5) continue;
    if (d > 0) montee += d; else descente -= d;
    y0 = y;
  }
  return { longueur, montee, descente };
}

/** Consommation à tenir sur tout le trajet, L/100 (équivalent essence). `charge` : colis ou passagers, kg. */
export function cibleEco(v: Vehicule, charge: number, r: Relief): number {
  const f = v.fiche as { masse: number; hybride?: unknown }, genre = v.electrique ? "electrique" : f.hybride ? "hybride" : "essence";
  const plat = (consoType(v) / (v.electrique ? KWH_PAR_LITRE : 1)) * (1 + (0.6 * charge) / f.masse) * (v.genre === "moto" ? MARGE_MOTO : MARGE) * retenue(v.fiche);
  // La descente rend une part de ce que la montée a pris.
  const cote = (9.81 * (f.masse + charge) * Math.max(0, r.montee - 0.35 * Math.min(r.montee, r.descente))) / 3.6e6 / RENDU[genre];
  // Le lancement de départ pèse sur un trajet court : 50 km/h à prendre une fois.
  const elan = (0.5 * (f.masse + charge) * 14 ** 2) / 3.6e6 / RENDU[genre];
  return Math.round((plat + ((cote + elan) / Math.max(400, r.longueur)) * 1e5) * 10) / 10;
}
