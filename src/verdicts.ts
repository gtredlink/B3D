// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Places de la campagne jugées d'avance. Fermes, maisons, enclos et forêts se tirent au hasard, et chaque essai est accepté ou refusé selon le
 * terrain. Un seul refus de plus, près d'une route ajoutée, et tous les tirages suivants changeraient : maisons achetées comprises. Pour une île
 * fournie, la suite des oui et des non est donc rangée (`carte/verdictsPoses.ts`, `outils/poserFonds.ts`) et relue telle quelle.
 */
import type { DonneesMonde } from "./carte/types.ts";

export interface VerdictsPoses { empreinte: string; nombre: number; /** Un verdict par bit, en base 64. */ suite: string; /** Ordre de passage des maisons d'origine (rang dans `batiments`). */ ordre: readonly number[] }
/** Ce dont dépendent les tirages : les routes d'avant, et le nombre de choses posées. */
export function empreinteCampagne(d: DonneesMonde): string {
  const R = d.routesAnciennes ?? d.routes; let h = 2166136261; const mettre = (v: number) => { h = Math.imul(h ^ (Math.round(v * 10) | 0), 16777619); };
  for (const r of R) { mettre(r.points.length); mettre(r.largeur); for (let i = 0; i < r.points.length; i += 9) { mettre(r.points[i].x); mettre(r.points[i].z); } }
  const A = d.avantIle ?? {};
  for (const l of [d.batiments.slice(0, A.batiments), d.stations.slice(0, A.stations), (d.bornes ?? []).slice(0, A.bornes), d.garages.slice(0, A.garages), d.concessions ?? [], d.parcs ?? [], d.relais.slice(0, A.relais), d.lieux.slice(0, A.lieux), d.departs.slice(0, A.departs)]) { mettre(l.length); for (const q of l) { mettre(q.x); mettre(q.z); } }
  return `${R.length}:${(h >>> 0).toString(36)}`;
}
export class Verdicts {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly empreinte: string; private lus: Uint8Array | null = null; private nombre = 0; private bits: number[] = []; private rang = 0; private file: readonly number[] = []; private fileLue: readonly number[] | null = null;
  constructor(d: DonneesMonde, poses: VerdictsPoses | null) {
    this.empreinte = empreinteCampagne(d);
    if (poses?.empreinte === this.empreinte) { this.lus = Uint8Array.from(atob(poses.suite), (c) => c.charCodeAt(0)); this.nombre = poses.nombre; this.fileLue = poses.ordre; }
  }
  /** Verdict de l'essai suivant : relu, ou calculé et noté. */
  dire(calcul: () => boolean): boolean {
    const n = this.rang++; if (this.lus && n < this.nombre) return ((this.lus[n >> 3] >> (n & 7)) & 1) === 1;
    const v = calcul(); if (!this.lus) { if (v) this.bits[n >> 3] = (this.bits[n >> 3] ?? 0) | (1 << (n & 7)); else this.bits[n >> 3] ??= 0; } return v;
  }
  /** Ordre de passage qui dépend de l'écart à la route : relu, ou calculé et noté. */
  ordonner(calcul: () => number[]): readonly number[] { return (this.file = this.fileLue ?? calcul()); }
  /** La suite rangée a servi jusqu'au bout, sans dépasser. */
  get rejoue() { return this.lus !== null && this.rang === this.nombre; }
  get poses(): VerdictsPoses { return { empreinte: this.empreinte, nombre: this.rang, suite: btoa(String.fromCharCode(...this.bits)), ordre: this.file }; }
}
