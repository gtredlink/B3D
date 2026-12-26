/**
 * Mémorisation persistante des mondes générés et historique de navigation (retour en arrière / favoris).
 * Utilise localStorage dans le navigateur ou un stockage injecté.
 */
export interface PositionMemo {
  x: number;
  z: number;
  cap: number;
  zone: string;
}

export interface MondeMemo {
  id: string;
  graine: number;
  nom: string;
  creeLe: number;
  dernierAcces: number;
  longueurKm: number;
  nbRoutes: number;
  nbCarrefours: number;
  favori?: boolean;
  dernierePos?: PositionMemo;
}

export interface StockageSimple {
  getItem(cle: string): string | null;
  setItem(cle: string, valeur: string): void;
}

interface EtatStocke {
  mondes: MondeMemo[];
  pile: string[]; // identifiants visités dans l'ordre chronologique
  index: number;  // position courante dans `pile`
}

export const CLE_MEMOIRE_MONDES = "balade3d.mondes.v1";
const MAX_MONDES = 20;
const MAX_PILE = 40;

const PRESETS_IDS = new Set(["azur", "cretes", "sauvage"]);

function stockageNavigateur(): StockageSimple | null {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch { /* environnement restreint */ }
  return null;
}

export class MemoireMondes {
  private storage: StockageSimple | null;
  private cle: string;
  private etat: EtatStocke = { mondes: [], pile: [], index: -1 };

  constructor(storage: StockageSimple | null = stockageNavigateur(), cle = CLE_MEMOIRE_MONDES) {
    this.storage = storage;
    this.cle = cle;
    this.charger();
  }

  private charger() {
    if (!this.storage) return;
    try {
      const brut = this.storage.getItem(this.cle);
      if (!brut) return;
      const parsed = JSON.parse(brut) as Partial<EtatStocke>;
      if (Array.isArray(parsed.mondes)) this.etat.mondes = parsed.mondes.filter((m) => m && typeof m.id === "string" && Number.isFinite(m.graine));
      if (Array.isArray(parsed.pile)) this.etat.pile = parsed.pile.filter((id) => typeof id === "string");
      if (typeof parsed.index === "number" && Number.isFinite(parsed.index)) {
        this.etat.index = Math.max(-1, Math.min(this.etat.pile.length - 1, Math.floor(parsed.index)));
      }
    } catch { /* données corrompues : on repart propre */ }
  }

  private sauver() {
    if (!this.storage) return;
    try {
      this.storage.setItem(this.cle, JSON.stringify(this.etat));
    } catch { /* quota plein ou navigation privée */ }
  }

  private purgerSiBesoin() {
    if (this.etat.mondes.length <= MAX_MONDES) return;
    const tries = [...this.etat.mondes].sort((a, b) => a.dernierAcces - b.dernierAcces);
    for (const m of tries) {
      if (this.etat.mondes.length <= MAX_MONDES) break;
      if (m.favori || PRESETS_IDS.has(m.id)) continue;
      this.etat.mondes = this.etat.mondes.filter((x) => x.id !== m.id);
    }
  }

  parId(id: string): MondeMemo | null {
    return this.etat.mondes.find((m) => m.id === id) ?? null;
  }

  parGraine(graine: number): MondeMemo | null {
    return this.etat.mondes.find((m) => m.graine === graine) ?? null;
  }

  enregistrer(
    info: Omit<MondeMemo, "creeLe" | "dernierAcces">,
    depuisHistorique = false,
  ): MondeMemo {
    const now = Date.now();
    let entry = this.parGraine(info.graine);
    if (entry) {
      entry.id = info.id;
      entry.nom = info.nom;
      entry.longueurKm = info.longueurKm;
      entry.nbRoutes = info.nbRoutes;
      entry.nbCarrefours = info.nbCarrefours;
      entry.dernierAcces = now;
      if (info.dernierePos) entry.dernierePos = info.dernierePos;
    } else {
      entry = {
        ...info,
        creeLe: now,
        dernierAcces: now,
      };
      this.etat.mondes.push(entry);
      this.purgerSiBesoin();
    }

    if (!depuisHistorique) {
      const courant = this.etat.pile[this.etat.index];
      if (courant !== entry.id) {
        if (this.etat.index < this.etat.pile.length - 1) {
          this.etat.pile = this.etat.pile.slice(0, this.etat.index + 1);
        }
        this.etat.pile.push(entry.id);
        if (this.etat.pile.length > MAX_PILE) {
          this.etat.pile.shift();
        }
        this.etat.index = this.etat.pile.length - 1;
      }
    }
    this.sauver();
    return entry;
  }

  sauverPosition(id: string, pos: PositionMemo) {
    const entry = this.parId(id);
    if (!entry) return;
    entry.dernierePos = { x: pos.x, z: pos.z, cap: pos.cap, zone: pos.zone };
    entry.dernierAcces = Date.now();
    this.sauver();
  }

  peutPrecedent(): boolean {
    return this.etat.index > 0;
  }

  peutSuivant(): boolean {
    return this.etat.index >= 0 && this.etat.index < this.etat.pile.length - 1;
  }

  precedent(): MondeMemo | null {
    if (!this.peutPrecedent()) return null;
    this.etat.index--;
    const m = this.parId(this.etat.pile[this.etat.index]);
    this.sauver();
    return m;
  }

  suivant(): MondeMemo | null {
    if (!this.peutSuivant()) return null;
    this.etat.index++;
    const m = this.parId(this.etat.pile[this.etat.index]);
    this.sauver();
    return m;
  }

  basculerFavori(id: string) {
    const m = this.parId(id);
    if (!m) return;
    m.favori = !m.favori;
    this.sauver();
  }

  supprimer(id: string) {
    this.etat.mondes = this.etat.mondes.filter((m) => m.id !== id);
    const nouvellePile = this.etat.pile.filter((x) => x !== id);
    this.etat.pile = nouvellePile;
    if (this.etat.index >= nouvellePile.length) this.etat.index = nouvellePile.length - 1;
    this.sauver();
  }

  liste(): MondeMemo[] {
    return [...this.etat.mondes].sort((a, b) => {
      if (Boolean(a.favori) !== Boolean(b.favori)) return a.favori ? -1 : 1;
      return b.dernierAcces - a.dernierAcces;
    });
  }

  dernier(): MondeMemo | null {
    if (this.etat.index >= 0 && this.etat.index < this.etat.pile.length) {
      const courant = this.parId(this.etat.pile[this.etat.index]);
      if (courant) return courant;
    }
    return this.liste()[0] ?? null;
  }
}
