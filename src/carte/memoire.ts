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

/** Cartes encore proposées : la grande île et les cartes bonus. Les autres, retirées du jeu, sont oubliées à la lecture. */
const CONNUE = (id: string) => id === "azur" || Boolean(mondeReel(id));

function stockageNavigateur(): StockageSimple | null {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch { /* environnement restreint */ }
  return null;
}

export class MemoireMondes {
  private storage: StockageSimple | null;
  private cle: string;
  private mondes: MondeMemo[] = [];

  constructor(storage: StockageSimple | null = stockageNavigateur(), cle = CLE_MEMOIRE_MONDES) {
    this.storage = storage;
    this.cle = cle;
    this.charger();
  }

  private charger() {
    try {
      const brut = this.storage?.getItem(this.cle), lu = brut ? (JSON.parse(brut) as { mondes?: MondeMemo[] }) : null;
      if (Array.isArray(lu?.mondes)) this.mondes = lu.mondes.filter((m) => m && typeof m.id === "string" && Number.isFinite(m.graine) && CONNUE(m.id));
    } catch { /* données corrompues : on repart propre */ }
  }

  private sauver() {
    try {
      this.storage?.setItem(this.cle, JSON.stringify({ mondes: this.mondes }));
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

  /** Carte quittée en dernier : le jeu y reprend. `bonus` faux (partie normale) : les cartes bonus sont passées. */
  dernier(bonus = true): MondeMemo | null {
    return this.mondes.filter((m) => bonus || !mondeReel(m.id)).reduce<MondeMemo | null>((r, m) => (r && r.dernierAcces > m.dernierAcces ? r : m), null);
  }
}
