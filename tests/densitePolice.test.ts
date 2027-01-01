// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Réglages de densité : radars et contrôles, et blocs du menu empruntés par l'assistant de départ. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ETAPES } from "../src/assistant.ts";
import { DENSITES, lireDensite, placerRadars } from "../src/carte/radars.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { Patrouille } from "../src/police.ts";

test("radars : le curseur en ajoute sans déplacer les premiers, jamais deux au même endroit", () => {
  const carte = construireCarteMonde(genererMonde(MONDES_PRETS[0].graine, MONDES_PRETS[0].id, MONDES_PRETS[0].nom)), n = DENSITES.map((d) => placerRadars(carte, d)), cle = (r: { route: string; s: number }) => `${r.route}:${r.s}`;
  for (let i = 1; i < n.length; i++) { assert.ok(n[i].length > n[i - 1].length, n.map((l) => l.length).join()); assert.deepEqual(n[i].slice(0, n[i - 1].length).map(cle), n[i - 1].map(cle)); }
  const l = n.at(-1)!; for (const [i, a] of l.entries()) for (const b of l.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 500); assert.equal(lireDensite("x"), 1); assert.equal(lireDensite(7), 1);
});
test("police : deux fois plus fréquente, deux fois moins de route entre deux contrôles", () => {
  const route = (f: number) => { const p = new Patrouille(() => 0.5); p.frequence = f; let x = 0, vu = false; while (!vu && x < 1e5) { x += 10; p.pas(0.3, { x, z: 0, y: 0, vitesse: 30 }, () => 80, () => { vu = true; return null; }); } return x; };
  assert.ok(Math.abs(route(1) / route(2) - 2) < 0.05); assert.ok(route(0.5) > 1.9 * route(1));
});
test("assistant : chaque bloc emprunté existe une seule fois dans la page", () => {
  const page = readFileSync("index.html", "utf8"); for (const id of ETAPES.flatMap((e) => e.blocs)) assert.equal(page.split(`id="${id}"`).length, 2, id);
});
