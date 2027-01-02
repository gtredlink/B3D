// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Cache local des tuiles converties : taille bornée, les moins récemment utilisées sont effacées. Rien d'autre n'est gardé de la carte. */
import { saine } from "./controleTuile.ts";
import type { TuileReelle } from "./tuile.ts";

/** À augmenter quand la conversion change : les anciennes tuiles sont alors refaites. */
export const VERSION_CONVERSION = 16;
export const TAILLE_CACHE = 100_000_000;
/** Selon la place que le navigateur accorde : jusqu'à 500 Mo sur ordinateur, 200 Mo sur téléphone, 40 Mo au moins. */
export const tailleConseillee = (quota: number | undefined, tactile: boolean) => Math.max(40_000_000, Math.min(tactile ? 200_000_000 : 500_000_000, (quota ?? 2 * TAILLE_CACHE) * (tactile ? 0.3 : 0.5)));
export const AGE_MAX = 90 * 86_400_000, AGE_SANS_OSM = 86_400_000;
export interface Fiche { cle: string; vu: number; ne: number; taille: number; v: number; osm: number }
/** Rangement élémentaire : IndexedDB dans le navigateur, mémoire dans les tests. */
export interface Magasin { fiches(): Promise<Fiche[]>; lire(cle: string): Promise<string | undefined>; ecrire(f: Fiche, texte?: string): Promise<void>; effacer(cles: string[]): Promise<void> }

export class CacheTuiles {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private m: Magasin; private max: number; private maintenant: () => number; private fiches: Promise<Map<string, Fiche>> | null = null;
  constructor(m: Magasin, max = TAILLE_CACHE, maintenant = () => Date.now()) { this.m = m; this.max = max; this.maintenant = maintenant; }
  private index() { return (this.fiches ??= this.m.fiches().then((l) => new Map(l.map((f) => [f.cle, f])), () => new Map())); }
  /** Relit le rangement : un autre fil (le worker) a pu y écrire. */
  oublier() { this.fiches = null; }
  async vider() { this.oublier(); await this.m.effacer([...(await this.index()).keys()]).catch(() => {}); this.oublier(); }
  async taille() { let s = 0; for (const f of (await this.index()).values()) s += f.taille; return s; }
  /** `perimee` : utilisable si le réseau manque, à relire sinon. */
  async lire(cle: string): Promise<{ t: TuileReelle; perimee: boolean } | null> {
    const ix = await this.index(), f = ix.get(cle); if (!f) return null;
    try {
      if (f.v !== VERSION_CONVERSION) throw 0; const texte = await this.m.lire(cle); if (!texte) throw 0; const t = JSON.parse(texte) as TuileReelle, h = this.maintenant(); if (!saine(t)) throw 0;
      const perimee = h - f.ne > (f.osm ? AGE_MAX : AGE_SANS_OSM); if (h - f.vu > 60_000) { f.vu = h; await this.m.ecrire(f); } return { t, perimee };
    } catch { ix.delete(cle); await this.m.effacer([cle]).catch(() => {}); return null; }
  }
  async ecrire(cle: string, t: TuileReelle) {
    const ix = await this.index(), texte = JSON.stringify(t), h = this.maintenant(), f: Fiche = { cle, vu: h, ne: h, taille: texte.length, v: VERSION_CONVERSION, osm: t.osm ?? 0 };
    if (texte.length > this.max) return; let total = (await this.taille()) - (ix.get(cle)?.taille ?? 0) + f.taille; const partent: string[] = [];
    for (const v of [...ix.values()].sort((a, b) => a.vu - b.vu)) { if (total <= this.max) break; if (v.cle !== cle) { total -= v.taille; partent.push(v.cle); } }
    try { if (partent.length) { await this.m.effacer(partent); for (const k of partent) ix.delete(k); } await this.m.ecrire(f, texte); ix.set(cle, f); } catch { /* stockage refusé ou plein : on joue sans cache */ }
  }
}

const BASE = "b3d-cartes";
export function magasinNavigateur(): Magasin {
  const attendre = <T,>(r: IDBRequest<T>) => new Promise<T>((ok, non) => { r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); });
  const base = new Promise<IDBDatabase>((ok, non) => { const r = indexedDB.open(BASE, 1); r.onupgradeneeded = () => { r.result.createObjectStore("fiches", { keyPath: "cle" }); r.result.createObjectStore("tuiles"); }; r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); });
  base.catch(() => {});
  const acte = async (mode: IDBTransactionMode, faire: (t: IDBTransaction) => void) => { const t = (await base).transaction(["fiches", "tuiles"], mode); return new Promise<void>((ok, non) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => non(t.error); faire(t); }); };
  return {
    fiches: async () => attendre((await base).transaction("fiches").objectStore("fiches").getAll() as IDBRequest<Fiche[]>),
    lire: async (cle) => attendre((await base).transaction("tuiles").objectStore("tuiles").get(cle) as IDBRequest<string | undefined>),
    ecrire: (f, texte) => acte("readwrite", (t) => { t.objectStore("fiches").put(f); if (texte !== undefined) t.objectStore("tuiles").put(texte, f.cle); }),
    effacer: (cles) => acte("readwrite", (t) => { for (const k of cles) { t.objectStore("fiches").delete(k); t.objectStore("tuiles").delete(k); } }),
  };
}
