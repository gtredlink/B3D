// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { avecCampagne, campagneDe } from "../src/campagne.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { avecFonds } from "../src/fondLieux.ts";
import { avecFourgons } from "../src/fourgonsAd.ts";
import { coteFacade, devant, dessinerMaison } from "../src/modeleMaisons.ts";

const { graine, id, nom } = MONDES_PRETS[0], d = genererMonde(graine, id, nom), carte = avecCampagne(avecFonds(avecFourgons(construireCarteMonde(d), d), d), d), C = campagneDe(carte)!;
const batis = d.batiments.filter((b) => b.ilot === undefined && ["maison", "hangar", "refuge"].includes(b.style));

test("maisons isolées : la porte regarde le chemin, sinon la route", () => {
  let vus = 0;
  for (const b of batis) {
    const k = C.habitations.anciennes.find((a) => a.x === b.x && a.z === b.z)?.chemin?.pts[0], f = coteFacade(b, carte), e = (i: number) => { const p = devant(b, i, 1.5); return k ? Math.hypot(p.x - k.x, p.z - k.z) : carte.bordRoute!(p.x, p.z); };
    if (k) vus++; for (let i = 0; i < 4; i++) assert.ok(e(f) <= e(i) + 0.02, `${b.style} en ${b.x | 0}, ${b.z | 0}`);
  }
  assert.ok(vus > 50, `${vus} maisons au bout d'un chemin`);
});

test("maisons isolées : plancher hors de terre, perron court, géométrie saine et légère", () => {
  let total = 0;
  for (const b of batis) {
    const m = dessinerMaison(b, carte), p = m.mur.getAttribute("position"), n = p.count / 3 + (m.verre ? m.verre.getAttribute("position").count / 3 : 0); total += n;
    assert.ok(m.plancher >= carte.hauteurSol(b.x, b.z)); assert.ok(m.marches <= 8); assert.ok(n < 1100, `${b.style} : ${n} triangles`);
    m.mur.computeBoundingBox(); const q = m.mur.boundingBox!; assert.ok(Number.isFinite(q.min.x + q.max.y)); assert.ok(q.max.y - m.plancher < b.hauteur + 7);
    for (let i = 0; i < 4; i++) { const r = devant(b, i); assert.ok(q.min.y < carte.hauteurSol(r.x, r.z), "socle au-dessus du sol"); }
  }
  console.log(`${batis.length} bâtiments, ${Math.round(total / batis.length)} triangles en moyenne`);
});
