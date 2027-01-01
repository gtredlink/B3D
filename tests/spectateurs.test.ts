// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { reculRails } from "../src/carte/circuit.ts";
import { construireCarteMonde } from "../src/carte/mondeProcedural.ts";
import { telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { TERRASSE } from "../src/carte/touriste.ts";
import { MAX_SPECTATEURS_CIRCUIT, PORTEE_SPECTATEURS, SpectateursCircuit, partSpectateurs, zonesGrillages } from "../src/spectateurs.ts";

const donnees = await telechargerCarteReelle("public/cartes/eifel", async (f) => JSON.parse(readFileSync(f, "utf8")));
const carte = construireCarteMonde(donnees);
const c = donnees.reel!.circuit, P = c.points, R = [reculRails(c, -1), reculRails(c, 1)], touriste = carte.touriste!;
const graine = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;

function grillePiste() {
  const g = new Map<number, number[]>(), cle = (x: number, z: number) => Math.floor(x / 50 + 4000) * 8000 + Math.floor(z / 50 + 4000);
  P.forEach((p, i) => { const k = cle(p.x, p.z), l = g.get(k); if (l) l.push(i); else g.set(k, [i]); });
  return { g, cle };
}

test("spectateurs du circuit : groupes des trois sources, effectif borné", () => {
  const sc = new SpectateursCircuit(carte, donnees);
  assert.ok(sc.gens.length > 20 && sc.gens.length <= MAX_SPECTATEURS_CIRCUIT, `total ${sc.gens.length}`);
  const sources = new Set(sc.groupes.map((q) => q.source));
  assert.ok(sources.has("touriste") && sources.has("maison") && sources.has("grillage"), `sources ${[...sources]}`);
  assert.ok(zonesGrillages(carte, donnees).length >= 4);
});

test("spectateurs du circuit : tous derrière les protections, hors piste, hors murs et posés au sol", () => {
  const sc = new SpectateursCircuit(carte, donnees), { g, cle } = grillePiste();
  for (const grp of sc.groupes) {
    for (let j = grp.debut; j < grp.debut + grp.nb; j++) {
      const p = sc.gens[j];
      assert.ok(Math.abs(p.y - carte.hauteurSol(p.x, p.z)) < 0.15, `hauteur ${p.y} vs sol ${carte.hauteurSol(p.x, p.z)}`);
      if (grp.source === "touriste") {
        const q = touriste.lire(p.x, p.z);
        assert.ok(q !== null && q.d > TERRASSE.d0 && q.d < TERRASSE.d1 && q.s > TERRASSE.s0 && q.s < TERRASSE.s1, "hors terrasse");
        continue;
      }
      assert.ok(!donnees.reel!.dansBatiment(p.x, p.z, 0.5), `dans bâtiment ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
      assert.ok(touriste.bord(p.x, p.z) > 1.5, `sur aire touriste ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const k of g.get(cle(p.x + a * 50, p.z + b * 50)) ?? []) {
        const q = P[k], lat = (p.x - q.x) * -q.tz + (p.z - q.z) * q.tx;
        assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= c.demi[k] + R[lat > 0 ? 1 : 0][k] + 1.8, `devant glissière en ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
      }
    }
  }
});

test("spectateurs du circuit : moins nombreux le soir, la nuit et sous la pluie", () => {
  const sc = new SpectateursCircuit(carte, donnees);
  assert.ok(partSpectateurs(10.5, false) > partSpectateurs(18.9, false));
  assert.ok(partSpectateurs(18.9, false) > partSpectateurs(23, false));
  assert.ok(sc.actifsPour(10.5, false) > sc.actifsPour(18.9, false));
  assert.ok(sc.actifsPour(18.9, false) > sc.actifsPour(23, false));
  assert.ok(sc.actifsPour(10.5, false) > sc.actifsPour(10.5, true));
  assert.ok(sc.actifsPour(18.9, false) > sc.actifsPour(18.9, true));
});

test("spectateurs du circuit : filtrage par portée et animation déterministe", () => {
  const a = new SpectateursCircuit(carte, donnees), b = new SpectateursCircuit(carte, donnees), cible = a.gens[0];
  const va = a.pas(0.1, cible.x, cible.z, 10.5, false, graine(7)), vb = b.pas(0.1, cible.x, cible.z, 10.5, false, graine(7));
  assert.ok(va.length > 0 && va.length <= MAX_SPECTATEURS_CIRCUIT);
  assert.equal(va.length, vb.length);
  for (let i = 0; i < va.length; i++) {
    assert.ok(Math.hypot(va[i].x - cible.x, va[i].z - cible.z) < PORTEE_SPECTATEURS);
    assert.equal(va[i].tic, vb[i].tic);
    assert.equal(va[i].tete, vb[i].tete);
  }
  assert.equal(a.pas(0.1, cible.x + 5000, cible.z + 5000, 10.5, false, graine(7)).length, 0);
});
