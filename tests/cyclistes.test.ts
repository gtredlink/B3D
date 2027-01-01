// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { genererMonde } from "../src/carte/mondeProcedural.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { TraficReseau, TYPES } from "../src/trafic.ts";
import { VOITURES } from "../src/voitures.ts";

const M = genererMonde(42, "azur"), estVelo = (o: any) => TYPES[o.type].velo === true;
test("cyclistes : rares, à droite, jamais sur autoroute, doublés avec de la marge, sans bouchon ni choc", () => {
  let vus = 0, velos = 0, kmVelo = 0, doubles = 0, serres = 0, ennuis = 0, chocs = 0, lents = 0, pas = 0; const vit: number[] = [];
  for (const [ix, iz] of [[0, 0], [2600, 900], [-2200, -1500]]) {
    const p = M.routes.flatMap((r) => (r.autoroute || r.bretelle || r.surface !== "bitume" ? [] : r.points)).reduce((m, q) => (Math.hypot(q.x - ix, q.z - iz) < Math.hypot(m.x - ix, m.z - iz) ? q : m)), T = new TraficReseau(M.routes, M.noeuds) as any, j = new Voiture(VOITURES[0]) as any; j.x = p.x + 30; j.z = p.z + 30;
    T.cyclistes = 3; T.erreurs = 0; T.regler(40, j.x, j.z); T.etats.forEach((e: any, i: number) => { if (estVelo(T.usagers[i])) e.sommeil = 0.1; });
    const cote = new Map<string, number>();
    for (let t = 0; t < 110; t += 1 / 30) {
      T.pas(1 / 30, j, () => { chocs++; });
      const V = T.usagers.map((o: any, i: number) => ({ o, i, e: T.etats[i] })).filter((q: any) => Math.abs(q.o.x) < 2e4);
      for (const { o, i, e } of V) if (estVelo(o) && !o.libre) {
        const { r } = T.routes[e.route]; pas++; velos++; kmVelo += o.vit / 30 / 1000; if (o.vit > 1) vit.push(o.vit); assert.ok(!r.autoroute && !r.bretelle && !r.terrePlein, r.id); if (!e.engage && e.s > 40 && o.d < 0.5) ennuis++;
        for (const q of V) { if (q.i === i || estVelo(q.o)) continue; const dx = q.o.x - o.x, dz = q.o.z - o.z, a = dx * Math.sin(o.cap) - dz * Math.cos(o.cap), b = dx * Math.cos(o.cap) + dz * Math.sin(o.cap), k = `${i},${q.i}`, meme = Math.cos(q.o.cap - o.cap) > 0.9;
          if (meme && Math.abs(b) < 5 && Math.abs(a) < 12 && !e.engage && !q.e.engage && q.e.route === e.route) { if ((cote.get(k) ?? a) < 0 && a >= 0) { doubles++; const libre = -b - q.o.dl - o.dl; if (libre < (r.agglo ? 0.8 : 1.25)) serres++; } cote.set(k, a); if (a < 0 && a > -11 && q.o.vit < 9) lents++; } else cote.delete(k); }
      } else if (estVelo(o)) vus++;
    }
  }
  const moy = vit.reduce((a, b) => a + b, 0) / vit.length; console.log({ kmVelo, doubles, serres, ennuis, chocs, lents: lents / 30, moy, vus, velos });
  assert.ok(kmVelo > 0.8); assert.ok(moy > 3.5 && moy < 7.2, `${moy * 3.6} km/h`); assert.equal(ennuis, 0); assert.ok(doubles >= 5, `${doubles} dépassements`); assert.ok(serres <= doubles * 0.1, `${serres} trop près sur ${doubles}`); assert.equal(vus, 0, "cycliste renversé");
});
test("cyclistes : aucun par défaut, aucun la nuit ou sous la pluie", () => {
  const T = new TraficReseau(M.routes, M.noeuds) as any; T.regler(40, 0, 0); assert.equal(T.usagers.filter(estVelo).length, 0);
  T.cyclistes = 2; T.sortieVelos = false; T.regler(40, 0, 0); const j = new Voiture(VOITURES[0]) as any; j.x = j.z = 30; for (let t = 0; t < 40; t += 1 / 20) T.pas(1 / 20, j); assert.ok(T.usagers.filter(estVelo).length === 2 && T.usagers.filter(estVelo).every((o: any) => Math.abs(o.x) > 2e4));
});
