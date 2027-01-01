// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Places d'un barrage de police : une sur chaque chemin que le joueur peut prendre, en ligne droite, loin des carrefours, hors de sa vue. */
import type { LecteurVoie } from "../physique/regulateur.ts";
import { estCircuit } from "./limites.ts";
import type { Carte, TronconRoute } from "./types.ts";

/** Une voiture en travers de la chaussée. */
export interface EnTravers { x: number; y: number; z: number; cap: number }
/** `tx`, `tz` : sens de marche du joueur ; `m` : mètres à rouler jusque-là. */
export interface PlaceBarrage { route: string; x: number; y: number; z: number; tx: number; tz: number; m: number; autos: EnTravers[]; agents: { x: number; y: number; z: number }[] }
export const PRES = 700, LOIN = 1700;
/** Distance d'où un conducteur doit voir le barrage, m. */
const VISIBLE = 120, NOEUD = 60, MAX = 3, /** Entre deux barrages, m : jamais deux équipes à portée du même véhicule. */ ECART = 180, LONG_AUTO = 4.6;
type Reseau = Pick<Carte, "routes" | "noeuds">;

function droite(r: TronconRoute, i: number, sens: 1 | -1): boolean {
  const P = r.points, s = P[i].s; for (let k = i; k >= 0 && k < P.length; k -= sens) { const e = Math.abs(P[k].s - s); if (e > VISIBLE) break; if (Math.abs(P[k].courbure) > 1 / 200) return false; }
  return true;
}
function poser(r: TronconRoute, i: number, sens: 1 | -1, m: number): PlaceBarrage {
  const p = r.points[i], tx = p.tx * sens, tz = p.tz * sens, a = r.terrePlein ? r.terrePlein.demi : -r.largeur / 2, b = r.largeur / 2, l = b - a, n = l < 5 ? 1 : l < 12 ? 2 : 3;
  const pt = (long: number, lat: number) => ({ x: p.x + tx * long - tz * lat, y: p.y, z: p.z + tz * long + tx * lat }), cap = Math.atan2(tx, -tz);
  // Deux voitures nez à nez et décalées : elles ferment la chaussée, sans un mur parfait.
  const autos = Array.from({ length: n }, (_, k) => { const cote = k % 2 ? 1 : -1, lat = n === 3 ? (a + b) / 2 + (k - 1) * Math.max(LONG_AUTO + 0.3, l / 3) : n === 1 ? (a + b) / 2 : (a + b) / 2 + cote * Math.max(LONG_AUTO / 2 + 0.25, l / 4); return { ...pt((k % 2) * 1.6, lat), cap: cap + (cote * Math.PI) / 2 + cote * 0.2 }; });
  return { route: r.id, x: p.x, y: p.y, z: p.z, tx, tz, m, autos, agents: [pt(6, b + 1.3), pt(7.5, r.terrePlein ? b + 2.6 : a - 1.3)] };
}
/** Une place par chemin possible, la plus proche d'abord. `libre` écarte un endroit déjà occupé par la circulation. */
export function placesBarrage(carte: Reseau, voie: LecteurVoie | null, j: { x: number; y: number; z: number; cap: number }, libre: (x: number, z: number) => boolean = () => true): PlaceBarrage[] {
  const q = voie?.(j.x, j.z, j.y); if (!q?.trace || q.s === undefined) return [];
  const sens: 1 | -1 = Math.sin(j.cap) * q.tx - Math.cos(j.cap) * q.tz > 0 ? 1 : -1, l: PlaceBarrage[] = [], vus = new Set<string>();
  const suivre = (r: TronconRoute, i: number, sens: 1 | -1, m: number) => {
    const cle = `${r.id}|${sens}`; if (vus.has(cle) || (r.sensUnique && sens < 0)) return; vus.add(cle); const P = r.points, L = P[P.length - 1].s;
    const bonne = !estCircuit(r.id) && !r.bretelle && !r.acces && r.niveau === 0 && r.surface !== "terre" && r.surface !== "gravier" && !r.voisine;
    for (let k = i, avant = P[i]; k >= 0 && k < P.length; k += sens) {
      const p = P[k]; m += Math.hypot(p.x - avant.x, p.z - avant.z); avant = p; if (m > LOIN) return;
      if (bonne && m > PRES && p.s > NOEUD && L - p.s > NOEUD && Math.hypot(p.x - j.x, p.z - j.z) > PRES * 0.6 && !r.terrePlein?.coupures.some((c) => p.s > c.s0 - 25 && p.s < c.s1 + 25) && !l.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < ECART) && droite(r, k, sens) && libre(p.x, p.z)) {
        // La chaussée doit se lire sous chaque voiture : ni pont au-dessus, ni raccord.
        const b = poser(r, k, sens, m); if (b.autos.every((a) => { const v = voie!(a.x, a.z, a.y); return v?.trace?.r.id === r.id; })) { l.push(b); return; }
      }
    }
    const n = sens > 0 ? r.noeudArrivee : r.noeudDepart; if (n === undefined) return;
    for (const s of carte.routes) if (s !== r) { if (s.noeudDepart === n) suivre(s, 0, 1, m); if (s.noeudArrivee === n) suivre(s, s.points.length - 1, -1, m); }
  };
  const r = carte.routes.find((o) => o.id === q.trace!.r.id); if (!r) return []; let i = 0; while (i < r.points.length - 1 && r.points[i].s < q.s) i++;
  suivre(r, i, sens, 0); return l.sort((a, b) => a.m - b.m).slice(0, MAX);
}
