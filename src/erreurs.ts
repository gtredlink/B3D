// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Erreur répétée à chaque image : au lieu de figer la partie tout de suite, on remet à neuf ce qui peut l'être, une étape à la fois, et la cause
 * est gardée sur l'appareil pour le diagnostic. Le jeu n'est déclaré bloqué que si rien n'y fait.
 */
type Stockage = Pick<Storage, "getItem" | "setItem">;
/** Hors du préfixe « b3d. » : ne part jamais dans une sauvegarde exportée. */
export const CLE_ERREUR = "b3d-erreur";
/** Images ratées de suite avant chaque remise à neuf, puis avant d'abandonner. */
export const SECOURS_IMAGE = 5, ABANDON = 60;

export interface ErreurNotee { quoi: string; ou: string; version: string; carte: string; x: number; z: number; quand: string }
/** Une ligne de cause, sans adresse de site ni chemin : message, puis les premiers appels. */
export function resumer(e: unknown): { quoi: string; ou: string } {
  const net = (t: string) => t.replace(/(?:https?|file|b3d|app):\/\/[^\s)]*\//g, "");
  if (!(e instanceof Error)) return { quoi: net(String(e)).slice(0, 200), ou: "" };
  const pile = (e.stack ?? "").split("\n").filter((l) => /:\d+:\d+/.test(l)).slice(0, 5).map((l) => net(l.trim()));
  return { quoi: net(`${e.name} : ${e.message}`).slice(0, 200), ou: pile.join(" < ").slice(0, 600) };
}
export function lireErreur(s: Stockage | null): ErreurNotee | null { try { return JSON.parse(s?.getItem(CLE_ERREUR) ?? "null"); } catch { return null; } }

export class Rattrapage {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private rates = 0; private etape = 0; private s: Stockage | null; private etapes: readonly (() => void)[]; private lieu: () => Omit<ErreurNotee, "quoi" | "ou" | "quand">;
  constructor(s: Stockage | null, etapes: readonly (() => void)[], lieu: () => Omit<ErreurNotee, "quoi" | "ou" | "quand">) { this.s = s; this.etapes = etapes; this.lieu = lieu; }
  /** Image réussie. Une panne qui revient après coup reprend aux étapes suivantes ; il faut dix secondes sans faute pour tout oublier. */
  bonne() { this.rates = 0; if (this.etape && ++this.saines > 600) this.etape = 0; }
  private saines = 0;
  /** Garde la cause pour le diagnostic. */
  noter(e: unknown) { try { this.s?.setItem(CLE_ERREUR, JSON.stringify({ ...resumer(e), ...this.lieu(), quand: new Date().toISOString() })); } catch { /* stockage refusé */ } }
  /** Image ratée : vrai quand il n'y a plus rien à tenter. */
  ratee(e: unknown): boolean {
    this.saines = 0; this.rates++;
    if (this.rates === 1) this.noter(e);
    if (this.rates % SECOURS_IMAGE === 0 && this.etape < this.etapes.length) { try { this.etapes[this.etape++](); } catch (f) { console.error(f); } }
    return this.rates === ABANDON;
  }
}

/** Retient les nombres d'un objet et de ce qu'il porte ; la fonction rendue ne remet que ceux qui sont devenus illisibles, et dit combien. */
export function retenir(o: object, profondeur = 3): () => number {
  const l: [Record<string, unknown>, string, number][] = [], vus = new Set<object>();
  const lire = (q: object, k: number) => {
    if (vus.has(q) || ArrayBuffer.isView(q) || Object.isFrozen(q)) return; vus.add(q);
    for (const c of Object.keys(q)) { const x = (q as Record<string, unknown>)[c]; if (typeof x === "number") { if (!Number.isNaN(x)) l.push([q as Record<string, unknown>, c, x]); } else if (x && typeof x === "object" && k > 0) lire(x, k - 1); }
  };
  lire(o, profondeur);
  return () => { let n = 0; for (const [q, c, x] of l) if (Number.isNaN(q[c])) { q[c] = x; n++; } return n; };
}
