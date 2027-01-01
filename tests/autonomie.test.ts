// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { consoType, texteAutonomie, Trajet } from "../src/autonomie.ts";
import { MOTOS } from "../src/motos.ts";
import { COMMANDES_NEUTRES, Moto } from "../src/physique/moto.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.012 });

test("autonomie : une valeur crédible pour tout le parc dès le départ, réservoir plein", () => {
  for (const v of [...VOITURES.map((f) => new Voiture(f)), ...MOTOS.map((f) => new Moto(f))]) {
    if ((v.fiche as { kart?: unknown }).kart) continue;
    v.consoFacteur = 1; const t = new Trajet(); assert.ok(t.autonomie(v)! > 50, `${v.fiche.id} : avant le premier tour de roue`); t.suivre(v, 0);
    const c = consoType(v), a = t.autonomie(v)!; assert.equal(t.moyenne, null);
    assert.ok(v.electrique ? c > 2.5 && c < 40 : c > 1.5 && c < 28, `${v.fiche.id} : ${c.toFixed(1)}`);
    assert.ok(a > 50 && a < 1450, `${v.fiche.id} : ${a.toFixed(0)} km`);
  }
});

test("autonomie : la moyenne suit la conduite, le réglage de consommation du jeu et un plein ne la faussent pas", () => {
  for (const id of ["gti", "electrique", "shizuku"]) {
    const rouler = (facteur: number) => { const v = new Voiture(voitureParId(id)); v.consoFacteur = facteur; v.placer(0, 0, 0, sol, 34); const t = new Trajet(); t.suivre(v, 0); let brut = 0, m = 0;
      for (let i = 0; i < 16000; i++) { const avant = v.carburant; v.pas({ ...COMMANDES_NEUTRES, gaz: Math.max(0, Math.min(1, (34 - v.u) * 0.3 + 0.12)) }, sol); brut += avant - v.carburant; m += v.vitesse * 0.001; if (i % 16 === 0) t.suivre(v, v.vitesse * 0.016); }
      return { v, t, vrai: (brut / facteur / m) * 1e5 }; };
    const a = rouler(1), b = rouler(4);
    assert.ok(Math.abs(a.t.moyenne! / a.vrai - 1) < 0.08, `${id} : ${a.t.moyenne} contre ${a.vrai}`); assert.ok(Math.abs(b.t.moyenne! / a.t.moyenne! - 1) < 0.08);
    assert.ok(b.t.autonomie(b.v)! < a.t.autonomie(a.v)! / 3, "quatre fois la consommation : quatre fois moins loin");
    const avant = a.t.moyenne!; a.v.carburant = a.v.capaciteReservoir * 0.2; a.t.suivre(a.v, 0); const bas = a.t.autonomie(a.v)!; a.v.remplir(a.v.capaciteReservoir * 0.8); a.t.suivre(a.v, 0);
    assert.equal(a.t.moyenne, avant); assert.ok(a.t.autonomie(a.v)! > bas * 4);
  }
  assert.equal(texteAutonomie(7.25), "7,3 km"); assert.equal(texteAutonomie(43.4), "43 km"); assert.equal(texteAutonomie(642), "640 km");
});
