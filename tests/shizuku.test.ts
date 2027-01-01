// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Shizuku : la goutte d'eau. Ce que l'œil reconnaît, mesuré sur les portraits (relevés sur des photos de profil, perspective corrigée). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { portraitDe } from "../src/autoPortraits.ts";
import { coter, tracer } from "../src/autoStyles.ts";
import { VOITURES } from "../src/voitures.ts";

const FAMILLE = VOITURES.filter((f) => f.id.startsWith("shizuku"));
const DERNIERES = FAMILLE.filter((f) => !["shizuku2", "shizuku3"].includes(f.id));
const mesures = (f: (typeof VOITURES)[number]) => ({ id: f.id, carrosserie: f.visuel.carrosserie, signature: f.visuel.signature, L: f.longueur, l: f.largeur, h: f.visuel.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: false });
const degres = (a: readonly number[], b: readonly number[]) => (Math.atan((b[1] - a[1]) / (b[0] - a[0])) * 180) / Math.PI;

test("goutte d'eau : un seul arc du pare-brise au becquet, sommet derrière la porte du conducteur", () => {
  for (const f of FAMILLE) {
    const p = portraitDe(mesures(f))!, l = p.profil!, i0 = l.findIndex(([d]) => d > 1.4);
    // Passé le pied du pare-brise, la ligne ne fait que se coucher : aucune bosse, aucun creux.
    let avant = 99; for (let i = i0; i + 2 < l.length; i++) { const a = degres(l[i], l[i + 1]); if (i > i0) assert.ok(a < avant + 0.6, `${f.id} à ${l[i][0]} m : ${a.toFixed(1)}° après ${avant.toFixed(1)}°`); avant = a; }
    const sommet = l.reduce((a, b) => (b[1] > a[1] ? b : a)); assert.ok(sommet[0] > 0.5 * f.longueur && sommet[0] < 0.65 * f.longueur, `${f.id} : sommet à ${sommet[0]} m`);
    const queue = l[l.length - 2]; assert.ok(queue[1] / sommet[1] > 0.73, `${f.id} : poupe haute`);
  }
});

test("dernière génération : capot et pare-brise presque dans le même plan, lunette très couchée, grandes roues à flanc bas, arches noires", () => {
  for (const f of DERNIERES) {
    const m = mesures(f), p = portraitDe(m)!, t = tracer(m), c = coter(m, t), l = p.profil!, y = (d: number) => { const i = l.findIndex(([x]) => x >= d), a = l[i - 1], b = l[i]; return a[1] + ((b[1] - a[1]) * (d - a[0])) / (b[0] - a[0]); };
    const pare = degres([1.45, y(1.45)], [2.05, y(2.05)]), capot = degres([0.35, y(0.35)], [1.3, y(1.3)]), lunette = -degres([3.47, y(3.47)], [4.19, y(4.19)]);
    assert.ok(pare > 17 && pare < 23, `pare-brise ${pare.toFixed(1)}°`); assert.ok(pare - capot < 8, `cassure ${(pare - capot).toFixed(1)}°`); assert.ok(lunette > 12 && lunette < 16, `lunette ${lunette.toFixed(1)}°`);
    assert.equal(t.jante, "eclats"); assert.ok(2 * f.rayonRoue > 0.67 && c.arche - f.rayonRoue > 0.055); assert.ok(p.lisereArche! > 0.03); assert.equal(p.sansPoignee, "arriere");
    // Vitrage en pointe derrière, bien au-delà de la dernière porte.
    const bout = Math.max(...p.vitres!.map(([d]) => d)); assert.ok(bout > p.ouvertures![2] + 0.12);
  }
});
