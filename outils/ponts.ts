// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Ponts des lieux réels : chaque tablier est parcouru en trois files, avec 15 m de la route qui le continue, et la plus grande marche est relevée.
 * `node outils/ponts.ts` (toute la région), `node outils/ponts.ts dossier` (tuiles converties d'un autre lieu, `colonne_rangée.json`). Contrôle permanent : `tests/exploPonts.test.ts`.
 */
import fs from "node:fs";
import path from "node:path";
import { etapesTuile, origineDe, voisinesDe } from "../src/carte/explo/carteGlissante.ts";
import type { TuileReelle } from "../src/carte/explo/tuile.ts";
import type { PointRoute, TronconRoute } from "../src/carte/types.ts";
import { lireRegion } from "./carrefours.ts";

export interface FilePont { tuile: string; route: string; file: number; marche: number; e: number; n: number }
export const avecPont = (t: TuileReelle) => t.routes.some((r) => r[10] > 0);

export function parcourirPonts(tuile: string, lues: ReadonlyMap<string, TuileReelle>): FilePont[] {
  const [ce, cn] = tuile.split("_").map(Number), O = origineDe(ce * 1000, cn * 1000), g = etapesTuile(tuile, O, lues, () => false); let r = g.next(); while (!r.done) r = g.next();
  const { donnees, carte } = r.value, out: FilePont[] = [];
  const suite = (p: TronconRoute, noeud?: number): PointRoute[] => {
    const l = donnees.routes.filter((q) => q !== p && q.niveau === 0 && (q.noeudDepart === noeud || q.noeudArrivee === noeud)); if (noeud === undefined || l.length !== 1) return [];
    const P = l[0].noeudDepart === noeud ? l[0].points : [...l[0].points].reverse().map((q) => ({ ...q, tx: -q.tx, tz: -q.tz })); return P.slice(1).filter((q) => Math.abs(q.s - P[0].s) < 15);
  };
  for (const p of donnees.routes) if (p.niveau > 0) for (const file of [-0.3, 0, 0.3]) {
    const P = [...suite(p, p.noeudDepart).reverse().map((q) => ({ ...q, tx: -q.tx, tz: -q.tz })), ...p.points, ...suite(p, p.noeudArrivee)], f: FilePont = { tuile, route: p.id, file, marche: 0, e: 0, n: 0 }; let y = P[0].y, vu = false;
    const L = P.map((q) => [q.x - q.tz * file * p.largeur, q.z + q.tx * file * p.largeur]);
    for (let i = 1; i < L.length; i++) { const [a, b] = [L[i - 1], L[i]], m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25)); for (let k = 0; k < m; k++) { const x = a[0] + ((b[0] - a[0]) * k) / m, z = a[1] + ((b[1] - a[1]) * k) / m, h = carte.lireSol(x, z, y + 0.5).hauteur; if (vu && Math.abs(h - y) > f.marche) { f.marche = Math.abs(h - y); f.e = Math.round(x + O.e); f.n = Math.round(O.n - z); } y = h; vu = true; } }
    out.push(f);
  }
  return out;
}
export const direPont = (f: FilePont) => `${f.tuile} ${f.route.slice(-12)} file ${f.file} : ${(f.marche * 100).toFixed(0)} cm en ${f.e},${f.n}`;

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const D = process.argv[2], lues = D ? new Map(fs.readdirSync(D).filter((f) => /^\d+_\d+\.json$/.test(f)).map((f) => [f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(D, f), "utf8")) as TuileReelle])) : await lireRegion();
  let nb = 0, mal = 0; for (const [k, t] of lues) if (avecPont(t) && voisinesDe(k).every((q) => lues.has(q))) for (const f of parcourirPonts(k, lues)) { nb++; if (f.marche > 0.1) { mal++; console.log(direPont(f)); } }
  console.log(`${nb} files de pont, ${mal} avec une marche de plus de 10 cm`);
}
