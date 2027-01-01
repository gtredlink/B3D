// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";

const d = genererMonde(42, "azur", "A"), carte = construireCarteMonde(d, () => false), ponts = d.routes.filter((r) => r.niveau > 0);
const poser = (x: number, z: number, y?: number) => { const q = carte.recaler(x, z, y); return { ...q, sol: carte.hauteurSol(q.x, q.z, q.y! + 0.5) }; };

test("téléportation : sur un pont ou autour, on se pose sur la chaussée visée, à découvert et à sa hauteur", () => {
  let vus = 0; assert.ok(ponts.length > 5);
  for (const r of ponts) for (let i = 3; i < r.points.length - 3; i += 4) for (const e of [-30, -12, -2, 2, 12, 30]) for (const l of [-15, 0, 15]) {
    const p = r.points[i], x = p.x - p.tz * e + p.tx * l, z = p.z + p.tx * e + p.tz * l, q = poser(x, z); vus++;
    assert.ok(Math.abs(q.sol - q.y!) < 1.2, `${r.id} ${i} : posé à ${q.sol.toFixed(1)} m pour une chaussée à ${q.y!.toFixed(1)} m`);
    // Aucun tablier au-dessus : sans étage donné, la carte rend la chaussée la plus haute.
    assert.ok(carte.hauteurSol(q.x, q.z) - q.sol < 2, `${r.id} ${i}, à ${e} m : caché sous un pont`);
  }
  assert.ok(vus > 300);
});

test("changer de véhicule sous un pont laisse sur la route du dessous", () => {
  let vus = 0;
  for (const r of ponts) for (const p of r.points) {
    const bas = carte.hauteurSol(p.x, p.z, -1e3); if (!d.routes.some((q) => q.niveau === 0 && q.points.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 5 && p.y - c.y > 4.5))) continue; // au croisement d'une route du dessous
    const q = poser(p.x, p.z, bas + 0.6); vus++; assert.ok(q.sol < p.y - 3, `${r.id} : remonté sur le pont`);
  }
  assert.ok(vus > 0);
});
