// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Carrefours en pente de la région : la chaussée dessinée, le sol sous les roues et le terrain y sont-ils d'accord ?
 *   node --max-old-space-size=5000 outils/carrefours.ts [xCentre zCentre rayon] [--tout]   sans centre : toute la région, tuile par tuile
 */
import fs from "node:fs";
import path from "node:path";
import { controlerCarrefour, Dessus, TerrainVu, fautif, type EtatCarrefour } from "../src/carte/explo/controleCarrefour.ts";
import { etapesTuile, origineDe, voisinesDe } from "../src/carte/explo/carteGlissante.ts";
import type { TuileReelle } from "../src/carte/explo/tuile.ts";
import { DecorProcedural, type Piece } from "../src/carte/renduMonde.ts";
import { ouvrirPaquet, type IndexPaquets } from "../src/carte/region/paquetsTuiles.ts";
import { ANCRE } from "../src/carte/region/pose.ts";

// Faux écran : seules les géométries comptent.
const ctx: unknown = new Proxy({}, { get: (_t, k) => (k === "canvas" ? {} : k === "measureText" ? (s: string) => ({ width: s.length * 12 }) : k === "getImageData" || k === "createImageData" ? (...a: number[]) => { const [w, h] = a.slice(-2); return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h }; } : () => ({ addColorStop() {} })), set: () => true });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
export const O = origineDe(ANCRE.e, ANCRE.n);
const D = "public/cartes/eifel-region", ROULABLES = new Set(["bitume", "paves", "gravier", "terre", "aire", "autoroute", "carrefourPaves"]);
/** Au-delà de cette pente d'une branche, le carrefour est contrôlé. */
export const SEUIL = 0.06;
export const indexRegion = () => JSON.parse(fs.readFileSync(path.join(D, "index.json"), "utf8")) as IndexPaquets;
export async function lireRegion(garder: (fichier: string) => boolean = () => true): Promise<Map<string, TuileReelle>> { const l = new Map<string, TuileReelle>(); for (const f of fs.readdirSync(D).filter((q) => q.endsWith(".bin") && garder(q))) for (const [k, t] of await ouvrirPaquet(new Uint8Array(fs.readFileSync(path.join(D, f))))) l.set(k, t); return l; }
/** Tous les carrefours à trois bras ou plus d'une tuile, mesurés sur le décor tel qu'il sera posé. */
export function controlerTuile(cle: string, lues: ReadonlyMap<string, TuileReelle>, garder: (x: number, z: number) => boolean = () => true): EtatCarrefour[] {
  const [e, n] = cle.split("_").map(Number), g = etapesTuile(cle, O, lues, () => false); let r = g.next(); while (!r.done) r = g.next(); const { donnees, carte } = r.value, x0 = e * 1000 - O.e, z0 = O.n - (n + 1) * 1000;
  const vu = new TerrainVu(donnees, carte);
  const nds = donnees.noeuds.filter((nd) => nd.rayon && !nd.voisin && garder(nd.x, nd.z) && donnees.routes.filter((q) => q.noeudDepart === nd.id || q.noeudArrivee === nd.id).length > 2); if (!nds.length) return [];
  const decor = new DecorProcedural(donnees, carte, "calcul") as unknown as { secteurEn(x: number, z: number): object; construireRoutesEtOuvrages(s: object, l: Piece[]): Iterator<unknown> }, bitume = new Dessus(), bord = new Dessus(), faits = new Set<object>();
  const batir = (px: number, pz: number) => { const s = decor.secteurEn(px, pz); if (faits.has(s)) return; faits.add(s); const l: Piece[] = [], it = decor.construireRoutesEtOuvrages(s, l); while (!it.next().done); for (const q of l) { const d = ROULABLES.has(q.matiere) ? bitume : q.matiere === "talus" || q.matiere === "accotement" ? bord : null; if (d) d.ajouter(q.geo.index ? q.geo.toNonIndexed().getAttribute("position").array : q.geo.getAttribute("position").array); q.geo.dispose(); } };
  return nds.map((nd) => { for (const a of [-1, 1]) for (const b of [-1, 1]) batir(nd.x + a * (nd.rayon! + 16), nd.z + b * (nd.rayon! + 16)); return controlerCarrefour(nd, donnees.routes, bitume, carte.hauteurSol, (a, b, m) => Math.max(vu.en(a, b) ?? -1e9, bord.en(a, b, m) ?? -1e9)); });
}
const cm = (v: number) => (v * 100).toFixed(1);
export const direCarrefour = (c: EtatCarrefour) => `${c.nd.nom} | ${c.nd.x.toFixed(0)}, ${c.nd.z.toFixed(0)} | rayon ${c.nd.rayon} | pente ${(c.pente * 100).toFixed(0)} % | écart ${cm(c.ecart)} cm en ${c.ou.ecart.map((v) => v.toFixed(1))} | marche ${cm(c.marche)} cm en ${c.ou.marche.map((v) => v.toFixed(1))} | terrain ${cm(c.terrain)} cm en ${c.ou.terrain.map((v) => v.toFixed(1))}`;

if (process.argv[1]?.endsWith("carrefours.ts")) {
  const [X, Z, R] = process.argv.slice(2).filter((a) => !a.startsWith("--")).map(Number), [part, parts] = (process.env.PART ?? "0/1").split("/").map(Number), { rect } = indexRegion(), lues = await lireRegion(), tous: EtatCarrefour[] = []; let vus = 0, rang = 0;
  for (const cle of lues.keys()) {
    const [e, n] = cle.split("_").map(Number), x = (e + 0.5) * 1000 - O.e, z = O.n - (n + 0.5) * 1000; if ((R && Math.hypot(x - X, z - Z) > R + 700) || e <= rect.e0 || e >= rect.e1 || n <= rect.n0 || n >= rect.n1 || !voisinesDe(cle).every((k) => lues.has(k)) || rang++ % parts !== part) continue;
    const l = controlerTuile(cle, lues, (a, b) => !R || Math.hypot(a - X, b - Z) < R); vus += l.length; tous.push(...l.filter((c) => c.pente > SEUIL));
  }
  const mauvais = tous.filter(fautif).sort((a, b) => Math.max(b.ecart, b.marche, b.terrain) - Math.max(a.ecart, a.marche, a.terrain)), max = (k: "ecart" | "marche" | "terrain") => cm(Math.max(...tous.map((c) => c[k])));
  for (const c of mauvais.slice(0, process.argv.includes("--tout") ? 1e9 : 25)) console.log(direCarrefour(c));
  console.log(`${vus} carrefours, ${tous.length} avec une branche à plus de ${SEUIL * 100} %, ${mauvais.length} fautifs (écart ${tous.filter((c) => c.ecart >= 0.03).length}, marche ${tous.filter((c) => c.marche > 0.03).length}, terrain ${tous.filter((c) => c.terrain > 0).length}) ; au pire : écart ${max("ecart")} cm, marche ${max("marche")} cm, terrain ${max("terrain")} cm`);
  if (mauvais.length) process.exitCode = 1;
}
