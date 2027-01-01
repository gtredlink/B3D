// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Bruits de choc fabriqués d'avance par un second fil : leur calcul prend jusqu'à une seconde, trop pour l'instant de l'impact.
 * Une demande est un texte : matière, palier de force, verre, glisse (`voiture:2:1:0`), ou `verre` seul, ou `cloc:0` et `cloc:1` (suspension fatiguée, auto et moto). Le résultat ne dépend que d'elle.
 */
import { type MatiereKart, synthetiserKart } from "./chocKart.ts";
import { synthetiserCloc, synthetiserAirbag, synthetiserEclatement, synthetiserPlouf } from "./usure.ts";
import { type MatiereChoc, synthetiserFroissement, synthetiserVerre } from "./froissement.ts";

export type MatiereBruit = MatiereChoc | MatiereKart;
export type Palier = 0 | 1 | 2;
const VARIANTES = 4, FORCES = [0.18, 0.52, 0.92] as const;
export const cleChoc = (m: MatiereBruit, palier: Palier, verre: boolean, glisse: boolean) => `${m}:${palier}:${verre ? 1 : 0}:${glisse ? 1 : 0}`;

/** Paires gauche et droite d'une demande, une par variante. */
export function fabriquerBruit(sr: number, cle: string): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>][] {
  if (cle === "verre") return [1, 2, 3].map((k) => [synthetiserVerre(sr, 0.7, k + 700), synthetiserVerre(sr, 0.7, k + 737)]);
  if (cle === "eclate") return Array.from({ length: 2 }, () => { const d = synthetiserEclatement(sr); return [d, d.slice()]; });
  if (cle === "airbag") return Array.from({ length: 2 }, () => [synthetiserAirbag(sr), synthetiserAirbag(sr)]);
  if (cle.startsWith("plouf:")) return Array.from({ length: 2 }, () => { const g = +cle.slice(6); return [synthetiserPlouf(sr, g), synthetiserPlouf(sr, g)]; });
  if (cle.startsWith("cloc:")) return Array.from({ length: 6 }, () => { const d = synthetiserCloc(sr, cle === "cloc:1"); return [d, d.slice()]; });
  const [m, p, v, g] = cle.split(":"), palier = +p as Palier, verre = v === "1", glisse = g === "1", matiere = m as MatiereBruit;
  const un = (graine: number) => matiere === "plastique" || matiere === "eraflure" ? synthetiserKart(sr, palier, graine, matiere) : synthetiserFroissement(sr, { intensite: FORCES[palier], matiere, glisse: glisse ? 0.55 : 0, verre, graine });
  return Array.from({ length: VARIANTES }, (_, i) => { const n = i + 1 + palier * 11 + m.charCodeAt(0) * 13 + (verre ? 300 : 0) + (glisse ? 59 : 0); return [un(n), un(n + 41)]; });
}

/** Ce qui sert le plus, dans l'ordre : les autres demandes sont faites à leur premier choc. */
export const D_AVANCE: readonly string[] = [
  ...(["voiture", "mur", "poteau", "moto", "vegetation", "sol"] as const).flatMap((m) => ([2, 1, 0] as const).map((p) => cleChoc(m, p, false, false))),
  "verre", "cloc:0", "cloc:1", "eclate", "airbag", "plouf:1", "plouf:0", ...(["voiture", "mur", "poteau"] as const).map((m) => cleChoc(m, 2, true, false)), cleChoc("mur", 1, false, true), cleChoc("voiture", 1, false, true),
].sort((a, b) => rang(a) - rang(b));
function rang(c: string) { const [m, p] = c.split(":"); return (m === "voiture" || m === "mur" ? 0 : m === "verre" || m === "cloc" ? 1 : 2) + (p === "0" ? 0.5 : 0); }

/** Bruit déjà prêt le plus proche de celui demandé : même matière d'abord, puis même force. */
export function plusProche(cle: string, pretes: Iterable<string>): string | null {
  const a = cle.split(":"); if (a.length < 4) return null; let mieux: string | null = null, d = Infinity;
  for (const k of pretes) { const b = k.split(":"); if (b.length < 4) continue; const e = (a[0] === b[0] ? 0 : a[0] === "vegetation" || b[0] === "vegetation" ? 40 : 10) + 3 * Math.abs(+a[1] - +b[1]) + (a[2] === b[2] ? 0 : 1) + (a[3] === b[3] ? 0 : 1); if (e < d) { d = e; mieux = k; } }
  return mieux;
}

/** Second fil : une demande à la fois, les plus pressées d'abord. S'il ne démarre pas ou tombe, `vivant` devient faux et le jeu calcule sur place. */
export class ReserveChocs {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  vivant = false; private fil: Worker | null = null; private file: string[] = []; private enCours: string | null = null; private sr: number; private livrer: (cle: string, paires: [Float32Array, Float32Array][]) => void;
  constructor(sr: number, livrer: (cle: string, paires: [Float32Array, Float32Array][]) => void) {
    this.sr = sr; this.livrer = livrer; if (typeof Worker === "undefined") return;
    try {
      const w = (this.fil = new Worker(new URL("./chocsOuvrier.ts", import.meta.url), { type: "module" })); this.vivant = true;
      w.onmessage = (e: MessageEvent<{ cle: string; paires: [Float32Array, Float32Array][] }>) => { this.enCours = null; this.livrer(e.data.cle, e.data.paires); this.servir(); };
      w.onerror = w.onmessageerror = () => this.fermer();
      this.file = [...D_AVANCE]; this.servir();
    } catch { this.vivant = false; }
  }
  private servir() {
    if (!this.fil || this.enCours) return; const cle = this.file.shift();
    if (cle) { this.enCours = cle; this.fil.postMessage({ sr: this.sr, cle }); }
  }
  /** À faire en premier. */
  presser(cle: string) { if (!this.vivant || this.enCours === cle) return; this.file = [cle, ...this.file.filter((k) => k !== cle)]; this.servir(); }
  fermer() { this.fil?.terminate(); this.fil = null; this.vivant = false; this.file = []; this.enCours = null; }
}
