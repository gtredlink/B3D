// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Tuiles de la région : d'abord celles livrées avec le jeu, et au-delà les sources en direct de l'exploration, sans que la zone s'en aperçoive. */
import type { IndexReel, TraceCircuit, TuileReelle as TuileCircuit } from "../tuileReelle.ts";
import type { TuileReelle } from "../explo/tuile.ts";
import type { GrandRelief, Message } from "../explo/tuilesEnDirect.ts";
import type { Service } from "../explo/zoneGlissante.ts";
import { fichierDe, ouvrirPaquet, type IndexPaquets } from "./paquetsTuiles.ts";
import type { PoseRegion } from "./types.ts";

/** Contenu d'un fichier : octets pour un paquet `.bin`, objet pour un `.json`. */
export type Lire = (chemin: string) => Promise<unknown>;
/** Tout ce qui reste en mémoire quelle que soit la taille de la région : le circuit, sa pose, et le relief lointain. */
export interface Dossier { index: IndexPaquets; pose: PoseRegion; horizon: GrandRelief; circuit: { index: IndexReel; tuiles: Map<string, TuileCircuit>; trace: TraceCircuit } }

export async function lireDossier(region: string, circuit: string, lire: Lire): Promise<Dossier> {
  const [index, pose, loin, ic, trace] = (await Promise.all([`${region}/index.json`, `${region}/pose.json`, `${region}/horizon.json`, `${circuit}/index.json`, `${circuit}/circuit.json`].map(lire))) as [IndexPaquets, PoseRegion, Omit<GrandRelief, "h"> & { h: number[] }, IndexReel, TraceCircuit];
  if (index?.v !== 1 || pose?.v !== 1 || ic?.v !== 1 || trace?.v !== 1) throw new Error("index de région illisible");
  const tuiles = new Map(await Promise.all(ic.tuiles.map(async (k) => [k, (await lire(`${circuit}/${k}.json`)) as TuileCircuit] as const)));
  return { index, pose, horizon: { ...loin, h: Float32Array.from(loin.h) } as GrandRelief, circuit: { index: ic, tuiles, trace } };
}
export const livree = (ix: IndexPaquets, cle: string) => fichierDe(ix, cle) !== null;
/** Paquets gardés ouverts : un carrefour de quatre, et ceux qu'on vient de quitter. */
const OUVERTS = 6;

/** Service de la zone glissante : paquet local d'abord, direct ensuite. Le direct ne s'ouvre qu'à la première tuile qui manque. */
export const serviceRegion = (d: Dossier, dossier: string, lire: Lire, direct: (recevoir: (m: Message) => void, max?: number) => Service, nommee = (t: TuileReelle, _cle: string) => t) => (recevoir: (m: Message) => void, max?: number): Service => {
  const envoyees = new Set<string>(), paquets = new Map<string, Promise<Map<string, TuileReelle>>>(); let loin: Service | null = null, fini = false, relief = false, horsRegion = false;
  const paquet = (f: string) => { const p = paquets.get(f) ?? lire(`${dossier}/${f}`).then((b) => ouvrirPaquet(b as ArrayBuffer)); paquets.delete(f); paquets.set(f, p); p.catch(() => paquets.delete(f)); if (paquets.size > OUVERTS) paquets.delete(paquets.keys().next().value!); return p; };
  const prendre = async (cle: string, reste = 2): Promise<void> => {
    try { const tuile = (await paquet(fichierDe(d.index, cle)!)).get(cle); if (!tuile) throw new Error(`tuile ${cle} absente`); if (!fini && envoyees.has(cle)) recevoir({ genre: "tuile", cle, tuile: nommee(tuile, cle), source: "cache", ms: 0 }); }
    catch (e) { if (fini) return; if (!reste) { envoyees.delete(cle); recevoir({ genre: "etat", etat: "panne" } as Message); return; } await new Promise((f) => setTimeout(f, 700)); return prendre(cle, reste - 1); }
  };
  return {
    demander(cles, oubliees, centre, avance = []) {
      if (!relief) { relief = true; queueMicrotask(() => { if (!fini) recevoir({ genre: "relief", relief: d.horizon } as Message); }); }
      for (const k of oubliees) envoyees.delete(k);
      const dehors = (l: readonly string[]) => l.filter((k) => !livree(d.index, k)), ailleurs = dehors(cles);
      for (const k of cles) if (livree(d.index, k) && !envoyees.has(k)) { envoyees.add(k); void prendre(k); }
      // Le relief lointain du direct prend le relais seulement quand on a quitté la région : dedans, le nôtre est plus large.
      const [e, n] = centre, r = d.index.rect, parti = e < r.e0 * 1000 || n < r.n0 * 1000 || e > (r.e1 + 1) * 1000 || n > (r.n1 + 1) * 1000;
      horsRegion = parti;
      if (ailleurs.length || loin) (loin ??= direct((m) => { if (m.genre !== "relief" || horsRegion) recevoir(m); }, max)).demander(ailleurs, dehors(oubliees), centre, dehors(avance));
    },
    arreter() { fini = true; loin?.arreter(); },
  };
};
