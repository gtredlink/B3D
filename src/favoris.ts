/** Véhicules favoris : une liste gardée sur l'appareil, commune à la partie normale et au bac à sable, et emportée par la sauvegarde en fichier. */
import type { Genre } from "./pays.ts";

export const CLE_FAVORIS = "b3d.favoris.1";
type Boite = Pick<Storage, "getItem" | "setItem">;

export class Favoris {
  private s: Boite | null; private cles: string[] = [];
  constructor(s: Boite | null) { this.s = s; this.relire(); }
  /** Relit la liste ; vide si elle manque ou si elle est abîmée. */
  relire() { let l: unknown = null; try { l = JSON.parse(this.s?.getItem(CLE_FAVORIS) ?? "[]"); } catch { /* abîmée ou refusée */ } this.cles = Array.isArray(l) ? [...new Set(l.filter((k): k is string => typeof k === "string" && /^(moto|voiture):[\w-]{1,40}$/.test(k)))].slice(0, 500) : []; }
  a(genre: Genre, id: string) { return this.cles.includes(`${genre}:${id}`); }
  /** Ajoute ou retire ; rend vrai si le véhicule est désormais favori. */
  basculer(genre: Genre, id: string): boolean {
    const k = `${genre}:${id}`, i = this.cles.indexOf(k); if (i < 0) this.cles.push(k); else this.cles.splice(i, 1);
    try { this.s?.setItem(CLE_FAVORIS, JSON.stringify(this.cles)); } catch { /* stockage plein : gardé jusqu'à la fermeture */ }
    return i < 0;
  }
}
