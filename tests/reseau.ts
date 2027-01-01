// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import type { Liaison } from "../src/multi/liaison.ts";
/** Réseau simulé : retard, gigue et pertes ; l'horloge de chaque joueur part d'une heure différente. */
export class Reseau {
  t = 0; file: { a: number; f: () => void }[] = []; postes = new Map<string, Liaison>(); coupes = new Set<string>();
  retard: number; gigue: number; pertes: number;
  constructor(retard: number, gigue = 0.3, pertes = 0.01) { this.retard = retard; this.gigue = gigue; this.pertes = pertes; }
  private apres(f: () => void) { this.file.push({ a: this.t + this.retard * (1 + Math.random() * this.gigue), f }); }
  /** Voie sûre : rien ne se perd ni ne se double. */ private der = new Map<string, number>();
  private enOrdre(voie: string, f: () => void) { const a = Math.max(this.der.get(voie) ?? 0, this.t + this.retard * (1 + Math.random() * this.gigue)); this.der.set(voie, a); this.file.push({ a, f }); }
  relier(moi: string): Liaison {
    const l: Liaison = { moi, arrivee() {}, depart() {}, recuRapide() {}, recuFiable() {}, echec() {},
      rapide: (b, a) => this.vers(moi, a, (q) => { if (Math.random() > this.pertes) this.apres(() => { if (!this.coupes.has(moi) && !this.coupes.has(q.moi)) q.recuRapide(moi, b); }); }),
      fiable: (o, a) => { const s = JSON.stringify(o); this.vers(moi, a, (q) => this.enOrdre(`${moi}>${q.moi}`, () => { if (!this.coupes.has(moi) && !this.coupes.has(q.moi)) q.recuFiable(moi, JSON.parse(s)); })); },
      quitter: () => { this.postes.delete(moi); for (const q of this.postes.values()) this.apres(() => q.depart(moi)); } };
    return l;
  }
  private vers(de: string, a: string | undefined, f: (q: Liaison) => void) { for (const [id, q] of this.postes) if (id !== de && (!a || a === id)) f(q); }
  entrer(l: Liaison) { for (const q of this.postes.values()) { this.apres(() => q.arrivee(l.moi)); this.apres(() => l.arrivee(q.moi)); } this.postes.set(l.moi, l); }
  avancer(ms: number) { this.t += ms; const l = this.file.filter((q) => q.a <= this.t); this.file = this.file.filter((q) => q.a > this.t); l.sort((x, y) => x.a - y.a).forEach((q) => q.f()); }
}
