// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { genererMonde } from "../src/carte/mondeProcedural.ts";
import { TraficReseau } from "../src/trafic.ts";

test("conducteurs humains : ils démarrent l'un après l'autre et ne tiennent pas tous le milieu de la voie, sans jamais le quitter", () => {
  const d = genererMonde(42, "azur", "A"), nd = d.noeuds.find((n) => n.feux)!, mesurer = (erreurs: number) => {
    const T = new TraficReseau(d.routes, d.noeuds) as any, j = { x: nd.x + 60, z: nd.z + 400, y: 0, cap: 0, vitesse: 0, u: 0, v: 0, gabarit: { demiLargeur: 0.9, demiLongueur: 2.1 }, genre: "voiture" }; T.graine = 77; T.erreurs = erreurs; T.regler(50, j.x, j.z);
    let retards = 0, departs = 0, ecart = 0, n = 0, max = 0; const pret = new Map<number, number>();
    for (let t = 0; t < 150; t += 1 / 30) { T.pas(1 / 30, j); T.usagers.forEach((o: any, i: number) => { const s = T.etats[i]; if (o.libre > 0) return;
      if (s.reveil !== undefined && s.reveil > 0) pret.set(i, 1); else if (pret.delete(i)) { departs++; } if (o.vit < 0.05 && s.reveil > 0) retards++;
      if (o.vit > 8 && !s.engage && !o.deport && !s.geste && !s.faute && !s.presse) { const e = Math.abs(o.d - T.decalage(s.route, s.voie)); if (e < 0.4) { ecart += e; n++; max = Math.max(max, e); } } }); }
    return { retards, departs, ecart: ecart / n };
  };
  const a = mesurer(0), b = mesurer(1);
  assert.equal(a.departs, 0); assert.ok(b.departs > 5 && b.retards / 30 / b.departs > 0.2 && b.retards / 30 / b.departs < 3, `${b.departs} départs, ${(b.retards / 30 / b.departs).toFixed(2)} s`);
  assert.ok(b.ecart > a.ecart + 0.02 && b.ecart < 0.2, `écart moyen ${a.ecart.toFixed(3)} puis ${b.ecart.toFixed(3)} m`);
});
