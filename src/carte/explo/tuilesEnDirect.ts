// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Fourniture des tuiles demandées : cache local, sinon lecture groupée des données publiques puis conversion. Sans DOM : tourne dans un Web Worker. */
import type { CacheTuiles } from "./cacheTuiles.ts";
import { convertirTuile } from "./convertir.ts";
import { controler } from "./controleTuile.ts";
import { decoderImage, dormir, lireLot, lireRelief, lireReliefMondial, type Decoder, type Lire, type Lot, type Rectangle } from "./sourcesReelles.ts";
import type { TuileReelle } from "./tuile.ts";

export interface GrandRelief { x0: number; y1: number; pas: number; nx: number; ny: number; h: Float32Array }
export type Message =
  | { genre: "tuile"; cle: string; tuile: TuileReelle; source: "cache" | "reseau"; ms: number }
  | { genre: "relief"; relief: GrandRelief }
  | { genre: "suivi"; etape: string }
  | { genre: "etat"; etat: "ok" | "panne"; detail?: string; lues?: number; octets?: number };
export const PAS_HORIZON = 250, COTE_HORIZON = 40_000;

const nom = (e: number, n: number) => `${e}_${n}`;
/** Plus grand rectangle (3 × 3 au plus) de tuiles manquantes autour de la première de la liste : moins de requêtes. */
export function regrouper(manquent: readonly string[], cote = 3): Rectangle {
  const s = new Set(manquent), [e, n] = manquent[0].split("_").map(Number), r = { e, n, le: 1, ln: 1 }, plein = (q: Rectangle) => { for (let i = 0; i < q.le; i++) for (let j = 0; j < q.ln; j++) if (!s.has(nom(q.e + i, q.n + j))) return false; return true; };
  for (let change = true; change; ) { change = false; for (const q of [{ ...r, le: r.le + 1 }, { ...r, e: r.e - 1, le: r.le + 1 }, { ...r, ln: r.ln + 1 }, { ...r, n: r.n - 1, ln: r.ln + 1 }]) if (q.le <= cote && q.ln <= cote && plein(q)) { Object.assign(r, q); change = true; break; } }
  return r;
}

export class TuilesEnDirect {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private lire: Lire; private cache: CacheTuiles | null; private publier: (m: Message) => void; private pause: (ms: number) => Promise<void>;
  private voulues: string[] = []; private faites = new Set<string>(); private actif = false; private echecs = 0; private horizon = ""; private horizonVoulu: [number, number] | null = null;
  /** Suite probable du trajet, demandée quand l'appareil a du temps : rangée dans le cache, jamais envoyée au jeu. */
  private avance: string[] = []; private rangees = new Set<string>();
  requetes = 0; octets = 0; private approx = false; private decoder: Decoder;
  constructor(lire: Lire, cache: CacheTuiles | null, publier: (m: Message) => void, pause = dormir, decoder: Decoder = decoderImage) {
    this.decoder = decoder;
    this.lire = async (...a) => { const b = await lire(...a); this.requetes++; this.octets += b.byteLength; return b; }; this.cache = cache; this.publier = publier; this.pause = pause;
  }
  /** Liste complète des tuiles utiles, la plus pressée d'abord : elle remplace la précédente. `oubliees` : rendues par le jeu, à refournir si elles reviennent. */
  demander(cles: string[], oubliees: string[] = [], centre?: [number, number], avance: string[] = []) {
    this.avance = avance;
    for (const k of oubliees) this.faites.delete(k); this.voulues = cles; if (centre) this.horizonVoulu = centre; if (!this.actif) { this.actif = true; void this.tourner().finally(() => { this.actif = false; }); }
  }
  arreter() { this.voulues = []; this.avance = []; this.horizonVoulu = null; }
  private donner(cle: string, tuile: TuileReelle, source: "cache" | "reseau", ms: number) { this.faites.add(cle); this.publier({ genre: "tuile", cle, tuile, source, ms }); }

  private async tourner() {
    const vides = new Set<string>(), secours = new Map<string, TuileReelle>();
    for (;;) {
      const reste = this.voulues.filter((k) => !this.faites.has(k));
      const neuve = reste.find((k) => !vides.has(k));
      if (neuve && this.cache) { const t0 = performance.now(), c = await this.cache.lire(neuve); if (c && !c.perimee) this.donner(neuve, c.t, "cache", performance.now() - t0); else { vides.add(neuve); if (c) secours.set(neuve, c.t); } continue; }
      if (!reste.length) { if (this.horizonVoulu && (await this.lireHorizon())) continue; if (this.voulues.some((k) => !this.faites.has(k)) || (await this.prendreAvance())) continue; return; }
      // Au départ, tout le voisinage en une seule lecture (4 × 4) ; ensuite, des bandes plus petites au fil de la route.
      const r = regrouper(reste, this.faites.size ? 3 : 4); let lot: Lot;
      try { lot = await lireLot(this.lire, r, this.lire, this.decoder, (etape) => this.publier({ genre: "suivi", etape })); this.echecs = 0; this.approx = Boolean(lot.approx); }
      catch (e) {
        // Hors ligne : une tuile ancienne vaut mieux que rien ; sinon on attend, de plus en plus longtemps.
        for (const k of reste) { const t = secours.get(k); if (t) this.donner(k, t, "cache", 0); }
        this.publier({ genre: "etat", etat: "panne", detail: String((e as Error).message ?? e) }); await this.pause(Math.min(60_000, 3000 * 2 ** this.echecs++)); continue;
      }
      // La tuile la plus pressée du lot d'abord ; ce qui n'intéresse plus personne est converti quand même, pour le cache.
      const cles: string[] = []; for (let i = 0; i < r.le; i++) for (let j = 0; j < r.ln; j++) cles.push(nom(r.e + i, r.n + j)); const rang = (k: string) => { const i = this.voulues.indexOf(k); return i < 0 ? 1e6 : i; };
      while (cles.length) {
        cles.sort((a, b) => rang(a) - rang(b)); const k = cles.shift()!, [e, n] = k.split("_").map(Number), t0 = performance.now(); let t: TuileReelle;
        let bonne = true; try { const v = controler(convertirTuile(lot, e, n)); t = v.tuile; bonne = !v.repli; if (Object.keys(v.defauts).length) console.info(`Tuile ${k}, défauts réparés :`, v.defauts); } catch (err) { console.warn(`Tuile ${k} :`, err); t = tuileVide(); bonne = false; }
        this.donner(k, t, "reseau", performance.now() - t0); if (bonne) await this.cache?.ecrire(k, t); await this.pause(0);
      }
      this.publier({ genre: "etat", etat: "ok", lues: this.requetes, octets: this.octets });
    }
  }
  /** Une bande de tuiles d'avance dans le cache. Rend faux s'il n'y a plus rien à prendre ; s'arrête dès que le jeu attend une tuile. */
  private async prendreAvance(): Promise<boolean> {
    if (!this.cache) return false; const manquent: string[] = [];
    for (const k of this.avance) { if (this.rangees.has(k) || this.faites.has(k)) continue; const c = await this.cache.lire(k); if (c && !c.perimee) this.rangees.add(k); else manquent.push(k); }
    if (!manquent.length || this.voulues.some((k) => !this.faites.has(k))) return manquent.length > 0;
    const r = regrouper(manquent); let lot: Lot; const cles: string[] = []; for (let i = 0; i < r.le; i++) for (let j = 0; j < r.ln; j++) cles.push(nom(r.e + i, r.n + j));
    try { lot = await lireLot(this.lire, r, this.lire, this.decoder, () => {}); } catch { this.avance = []; return false; } // facultatif : la tuile sera relue le moment venu
    for (const k of cles) {
      if (this.voulues.some((q) => !this.faites.has(q) && !cles.includes(q))) break; const [e, n] = k.split("_").map(Number); this.rangees.add(k);
      try { const v = controler(convertirTuile(lot, e, n)); if (!v.repli) await this.cache.ecrire(k, v.tuile); } catch { /* relue le moment venu */ } await this.pause(0);
    }
    return true;
  }
  private async lireHorizon() {
    const [e, n] = this.horizonVoulu!, d = COTE_HORIZON / 2, x0 = Math.round((e - d) / 5000) * 5000, y0 = Math.round((n - d) / 5000) * 5000, k = `${x0},${y0}`; if (k === this.horizon) { this.horizonVoulu = null; return false; }
    // Points sur les multiples de 250 m ; hors de France, images moins détaillées et moitié moins étendues.
    const c = this.approx ? COTE_HORIZON / 2 : COTE_HORIZON, a = x0 + (COTE_HORIZON - c) / 2, b = y0 + (COTE_HORIZON - c) / 2, bb = [a - PAS_HORIZON / 2, b - PAS_HORIZON / 2, a + c - PAS_HORIZON / 2, b + c - PAS_HORIZON / 2] as const;
    try { this.publier({ genre: "relief", relief: this.approx ? await lireReliefMondial(this.lire, this.decoder, ...bb, PAS_HORIZON, 10) : await lireRelief(this.lire, ...bb, PAS_HORIZON) }); this.horizon = k; } catch { /* facultatif */ }
    this.horizonVoulu = null; return true;
  }
}
/** Conversion impossible : un pré plat plutôt qu'un trou. */
const tuileVide = (): TuileReelle => ({ v: 1, h: new Array(51 * 51).fill(0), sol: "10000a", noms: [], noeuds: [], routes: [], bat: [], eaux: [], services: [], lieux: [], osm: 0 });
