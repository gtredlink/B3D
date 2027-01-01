// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Place des bornes de recharge au parking des circuits : rangée sur l'enrobé, à l'écart de la piste, des bâtiments, des pompes et de l'atelier. node outils/bornesCircuits.ts [--ecrire] */
import { readFileSync, writeFileSync } from "node:fs";
import { construireCarteMonde } from "../src/carte/mondeProcedural.ts";
import { MONDES_REELS, rangeeBornes, telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { projeterCircuit } from "../src/chrono.ts";
import { devantPlace, LARGEUR_PLACE, obstaclesBorne } from "../src/recharge.ts";
import type { Carte, DonneesMonde } from "../src/carte/types.ts";

type Pose = [number, number, number];
/** Ce qui empêche de garer une rangée là, ou `null`. Une allée de manœuvre de `ALLEE` m reste libre devant les places. */
const ALLEE = 6.5;
export function gene(d: DonneesMonde, carte: Carte, pose: Pose): string | null {
  const b = rangeeBornes("essai", pose), [p] = b.places, n = b.places.length, c = d.reel!.circuit, nez = obstaclesBorne(b), axes = [...d.stations, ...d.garages];
  for (let lo = -2.6 - ALLEE; lo <= 4; lo += 1.1) for (let la = -LARGEUR_PLACE / 2 - 0.6; la <= (n - 0.5) * LARGEUR_PLACE + 0.3; la += 1.1) {
    const q = devantPlace(p, lo, la), s = carte.lireSol(q.x, q.z); if (s.mu < 0.9 || s.roulement > 0.03) return "hors de l'enrobé"; if (projeterCircuit(c, q.x, q.z).bord < 7) return "trop près de la piste";
    for (const o of carte.autour(q.x, q.z)) { if (nez.some((k) => k.forme === "boite" && o.forme === "boite" && Math.hypot(k.x - o.x, k.z - o.z) < 0.05)) continue;
      if (o.forme === "boite") { const X = (q.x - o.x) * Math.cos(o.cap) + (q.z - o.z) * Math.sin(o.cap), Z = (q.x - o.x) * Math.sin(o.cap) - (q.z - o.z) * Math.cos(o.cap); if (Math.abs(X) < o.dl + 0.7 && Math.abs(Z) < o.dL + 0.7) return o.nom; }
      else { const a = o as unknown as { x: number; z: number; x1?: number; z1: number; x2: number; z2: number; r?: number }; let e; if (a.x1 === undefined) e = Math.hypot(q.x - a.x, q.z - a.z); else { const dx = a.x2 - a.x1, dz = a.z2 - a.z1, t = Math.max(0, Math.min(1, ((q.x - a.x1) * dx + (q.z - a.z1) * dz) / (dx * dx + dz * dz || 1))); e = Math.hypot(q.x - a.x1 - dx * t, q.z - a.z1 - dz * t); } if (e < (a.r ?? 0.2) + 0.6) return o.nom; } }
    // L'entrée et la sortie des pompes et de l'atelier restent libres ; là où l'on démarre aussi.
    for (const a of axes) { const X = (q.x - a.x) * Math.cos(a.cap) + (q.z - a.z) * Math.sin(a.cap), Z = (q.x - a.x) * Math.sin(a.cap) - (q.z - a.z) * Math.cos(a.cap); if (Math.abs(X) < 2.6 && Math.abs(Z) < 13 && lo > -2.7) return "dans l'axe des pompes ou de l'atelier"; }
    for (const a of d.departs) if ((a.id === "stands" || a.id === "touriste") && Math.hypot(a.x - q.x, a.z - q.z) < 6) return "sur le départ";
  }
  return null;
}
if (import.meta.main) for (const m of MONDES_REELS) {
  const f = `public/cartes/${m.dossier}/circuit.json`, texte = readFileSync(f, "utf8"), d = await telechargerCarteReelle(`public/cartes/${m.dossier}`, async (c) => JSON.parse(readFileSync(c, "utf8"))), sv = JSON.parse(texte).abords?.services;
  const posee = d.bornes?.[0]; if (!sv) { console.log(m.id, posee ? gene(d, construireCarteMonde(d), [posee.x, posee.z, posee.cap]) ?? "en règle" : "sans parking de service"); continue; }
  const carte = construireCarteMonde(d), [sx, sz, sc] = sv.station as Pose; if (posee && !process.argv.includes("--ecrire")) { console.log(m.id, gene(d, carte, [posee.x, posee.z, posee.cap]) ?? "en règle"); continue; }
  let mieux: { note: number; pose: Pose } | null = null; const vus: Record<string, number> = {};
  for (let r = 8; r <= 70; r += 2) for (let a = 0; a < 48; a++) for (let t = 0; t < 4; t++) {
    const w = (a * Math.PI) / 24, pose: Pose = [+(sx + Math.cos(w) * r).toFixed(2), +(sz + Math.sin(w) * r).toFixed(2), +(sc + (t * Math.PI) / 2).toFixed(4)], g = gene(d, carte, pose); if (g) { vus[g] = (vus[g] ?? 0) + 1; continue; }
    // Près des pompes, et nez contre un bord plutôt qu'au milieu du passage.
    const bord = [5, 7, 9].filter((k) => { const q = devantPlace({ x: pose[0], z: pose[1], cap: pose[2] }, k, 4.2); return carte.lireSol(q.x, q.z).mu < 0.9; }).length, note = r - bord * 9; if (!mieux || note < mieux.note) mieux = { note, pose };
  }
  console.log(m.id, mieux ?? vus); if (mieux && process.argv.includes("--ecrire")) writeFileSync(f, texte.replace(/("services":\{[^}]*?)(,"bornes":\[[^\]]*\])?\}/, `$1,"bornes":${JSON.stringify(mieux.pose)}}`));
}
