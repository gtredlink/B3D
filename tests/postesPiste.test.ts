// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Commissaires de piste : des places fixes, hors de la piste, et le bon drapeau au bon poste. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { construireCarteMonde } from "../src/carte/mondeProcedural.ts";
import { MONDES_REELS, telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { projeterCircuit } from "../src/chrono.ts";
import { drapeauxDesPostes, postesDuCircuit, type Poste } from "../src/postesPiste.ts";

for (const m of MONDES_REELS) test(`postes de commissaires : ${m.dossier}, hors de la piste et sans grand trou`, async () => {
  const carte = construireCarteMonde(await telechargerCarteReelle(`public/cartes/${m.dossier}`, async (f) => JSON.parse(readFileSync(f, "utf8")))), k = Boolean(carte.circuit!.karting), c = carte.circuit!.points, L = c.points.length * c.pas, t0 = performance.now(), P = postesDuCircuit(c, carte, k), ms = performance.now() - t0;
  const S = P.map((p) => p.s).sort((a, b) => a - b), trou = Math.max(...S.map((s, i) => (i ? s - S[i - 1] : s + L - S.at(-1)!)));
  console.log(`${m.dossier} : ${P.length} postes sur ${(L / 1000).toFixed(1)} km, plus grand trou ${trou.toFixed(0)} m, ${ms.toFixed(0)} ms`);
  assert.ok(P.length >= 3); assert.ok(trou < (k ? 220 : 800), `${trou} m`);
  for (const p of P) { assert.ok(projeterCircuit(c, p.x, p.z).bord > (k ? 1.5 : 2.4), `sur la piste à ${p.s} m`); assert.ok(Math.abs(p.y - carte.hauteurSol(p.x, p.z)) < 0.01); }
  assert.deepEqual(postesDuCircuit(c, carte, k), P);
});
test("drapeaux : jaune avant le danger, bleu devant le joueur, et personne ne bouge", () => {
  const P = Array.from({ length: 10 }, (_, i) => ({ s: i * 200 }) as Poste), lire = (d: number[], b: number | null) => [...drapeauxDesPostes(P, 2000, d.map((s) => ({ s })), b)].sort((x, y) => x[0] - y[0]);
  assert.deepEqual(lire([], null), []);
  assert.deepEqual(lire([1050], null), [[4, "jaune"], [5, "jaune"]]);
  assert.deepEqual(lire([1010], null), [[3, "jaune"], [4, "jaune"]], "un poste au ras du danger préviendrait trop tard");
  assert.deepEqual(lire([50], null), [[0, "jaune"], [9, "jaune"]], "d'un tour à l'autre");
  // Le joueur avance : le même commissaire garde le drapeau tant qu'il n'est pas dépassé.
  for (const s of [410, 480, 570]) assert.deepEqual(lire([], s), [[3, "bleu"]]);
  assert.deepEqual(lire([], 1990), [[1, "bleu"]].map(() => [1, "bleu"]));
  assert.deepEqual(lire([850], 700), [[3, "jaune"], [4, "jaune"]], "le jaune l'emporte");
});
