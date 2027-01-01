// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Mémorisation de la dernière position du joueur sur chaque carte du jeu.
 * Utilise localStorage dans le navigateur ou un stockage injecté.
 */
import { mondeReel } from "./mondeReel.ts";

export interface PositionMemo {
  x: number;
  z: number;
  y?: number;
  cap: number;
  zone: string;
}

export interface MondeMemo {
  id: string;
  graine: number;
  nom: string;
  dernierAcces: number;
  longueurKm: number;
  nbRoutes: number;
  nbCarrefours: number;
  dernierePos?: PositionMemo;
}

export interface StockageSimple {
  getItem(cle: string): string | null;
  setItem(cle: string, valeur: string): void;
}

export const CLE_MEMOIRE_MONDES = "b3d.mondes.v1";

/** Cartes encore proposées : la grande île et les cartes bonus. Les autres (retirées du jeu, ou d'une version plus récente) sont mises à part. */
const CONNUE = (id: string) => id === "azur" || Boolean(mondeReel(id));

function stockageNavigateur(): StockageSimple | null {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch { /* environnement restreint */ }
  return null;
}

/** Position relue : sans altitude avant la 0.1.21, ignorée si elle est illisible ou loin hors de toute carte. */
function lirePosition(p: unknown): PositionMemo | undefined {
  const q = (p && typeof p === "object" ? p : {}) as Partial<PositionMemo>, bon = (x: unknown): x is number => typeof x === "number" && Math.abs(x) < 50_000;
  if (!bon(q.x) || !bon(q.z)) return undefined;
  return { x: q.x, z: q.z, y: bon(q.y) ? q.y : undefined, cap: bon(q.cap) ? q.cap : 0, zone: typeof q.zone === "string" ? q.zone : "" };
}

export class MemoireMondes {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private storage: StockageSimple | null;
  private cle: string;
  private mondes: MondeMemo[] = [];
  /** Cartes que cette version ne propose pas : réécrites telles quelles, une version qui les connaît les retrouve. */
  private autres: unknown[] = [];

  constructor(storage: StockageSimple | null = stockageNavigateur(), cle = CLE_MEMOIRE_MONDES) {
    this.storage = storage;
    this.cle = cle;
    this.charger();
  }

  private charger() {
    try {
      const brut = this.storage?.getItem(this.cle), lu = brut ? (JSON.parse(brut) as { mondes?: MondeMemo[] }) : null;
      if (!Array.isArray(lu?.mondes)) return;
      for (const m of lu.mondes) {
        if (!m || typeof m.id !== "string" || !Number.isFinite(m.graine)) continue;
        if (CONNUE(m.id)) this.mondes.push({ ...m, dernierAcces: Number.isFinite(m.dernierAcces) ? m.dernierAcces : 0, dernierePos: lirePosition(m.dernierePos) });
        else this.autres.push(m);
      }
    } catch { /* données corrompues : on repart propre */ }
  }

  private sauver() {
    try {
      this.storage?.setItem(this.cle, JSON.stringify({ mondes: [...this.mondes, ...this.autres] }));
    } catch { /* quota plein ou navigation privée */ }
  }

  parId(id: string): MondeMemo | null {
    return this.mondes.find((m) => m.id === id) ?? null;
  }

  enregistrer(info: Omit<MondeMemo, "dernierAcces">) {
    const connu = this.parId(info.id);
    if (connu) Object.assign(connu, info, { dernierAcces: Date.now(), dernierePos: info.dernierePos ?? connu.dernierePos });
    else this.mondes.push({ ...info, dernierAcces: Date.now() });
    this.sauver();
  }

  sauverPosition(id: string, pos: PositionMemo) {
    const m = this.parId(id);
    if (!m) return;
    m.dernierePos = { x: pos.x, z: pos.z, y: pos.y, cap: pos.cap, zone: pos.zone };
    m.dernierAcces = Date.now();
    this.sauver();
  }

  /** Carte quittée en dernier : le jeu y reprend. `bonus` faux (mode carrière) : les cartes bonus sont passées. */
  dernier(bonus = true): MondeMemo | null {
    return this.mondes.filter((m) => bonus || !mondeReel(m.id)).reduce<MondeMemo | null>((r, m) => (r && r.dernierAcces > m.dernierAcces ? r : m), null);
  }
}
