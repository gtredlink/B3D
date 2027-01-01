// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Arrêts brutaux (navigateur ou carte graphique à bout, surtout sur téléphone) : un témoin reste posé tant que le jeu est à l'écran.
 * S'il est encore là au lancement suivant, la partie précédente s'est arrêtée sans prévenir : on repart en image allégée, pour cette fois seulement.
 * Jeu installé : Steam ou le système le ferment sans prévenir la page, ce n'est pas une panne. Seule compte une panne constatée, par la page ou par l'application (`?arret`).
 */
/** Hors du préfixe « b3d. » : ce témoin de l’appareil ne part jamais dans une sauvegarde exportée. */
export const CLE_TEMOIN = "b3d-temoin";
type Stockage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export class Temoin {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** La partie précédente s'est arrêtée brutalement. */
  readonly brutal: boolean;
  private s: Stockage | null;
  /** Panne constatée : le témoin reste, même si le joueur recharge la page. */
  panne = false;
  constructor(s: Stockage | null, installe = false, arret = false) { this.s = s; let la: string | null = null; try { la = s?.getItem(CLE_TEMOIN) ?? null; } catch { /* stockage refusé */ } this.brutal = arret || la === "panne" || (!installe && la === "1"); this.poser(); }
  poser() { try { this.s?.setItem(CLE_TEMOIN, this.panne ? "panne" : "1"); } catch { /* stockage refusé */ } }
  /** Page quittée ou mise de côté : le système peut la fermer sans que ce soit une panne. */
  lever() { if (this.panne) return; try { this.s?.removeItem(CLE_TEMOIN); } catch { /* stockage refusé */ } }
}

/** Suit la page : quittée ou cachée, le témoin est levé ; revenue à l'écran, il est reposé. */
export function veiller(t: Temoin) {
  if (document.visibilityState === "hidden") t.lever();
  addEventListener("pagehide", () => t.lever());
  addEventListener("pageshow", (e) => { if (e.persisted) t.poser(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") t.lever(); else t.poser(); });
}

/** Carte graphique perdue : le navigateur la rend d'ordinaire en un instant, et l'image revient seule. Sinon `perdue` est appelé. */
export function surveillerContexte(toile: EventTarget, perdue: () => void, revenue: () => void, delai = 5000) {
  let t: ReturnType<typeof setTimeout> | undefined;
  toile.addEventListener("webglcontextlost", (e) => { e.preventDefault(); clearTimeout(t); t = setTimeout(perdue, delai); });
  toile.addEventListener("webglcontextrestored", () => { clearTimeout(t); revenue(); });
}
