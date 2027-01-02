// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { MARQUES } from "../src/marques.ts";
import { MOTOS } from "../src/motos.ts";
import { compterFiltres, compterPays, DRAPEAUX, filtrer, PAYS_DES_MARQUES, paysDe } from "../src/pays.ts";
import { VOITURES } from "../src/voitures.ts";

const parcs = [["voiture", VOITURES], ["moto", MOTOS]] as const;

test("pays : chaque véhicule du catalogue a un pays connu et dessiné", () => {
  for (const [genre, l] of parcs) for (const f of l) {
    const p = paysDe(genre, f);
    assert.ok(p, `${f.id} : marque ${f.marque} sans pays`);
    assert.ok(DRAPEAUX[p], `${f.id} : pas de drapeau pour ${p}`);
  }
});

test("pays : table sans marque ni drapeau inutile, une marque n'a qu'un pays", () => {
  for (const [genre, l] of parcs) for (const m of MARQUES[genre]) {
    assert.ok(l.some((f) => f.marque === m.nom), `marque sans véhicule : ${m.nom} (${genre})`);
    assert.equal(PAYS_DES_MARQUES.get(m.nom), m.pays, `${m.nom} : deux pays`);
  }
  const utiles = new Set(PAYS_DES_MARQUES.values());
  assert.deepEqual(Object.keys(DRAPEAUX).filter((p) => !utiles.has(p)), []);
});

test("pays : les comptes couvrent tout le genre affiché, sans pays vide", () => {
  for (const [genre, l] of parcs) {
    const comptes = compterPays(genre, l);
    assert.equal(comptes.reduce((s, [, n]) => s + n, 0), l.length);
    for (const [p, n] of comptes) { assert.ok(n > 0); assert.equal(filtrer(genre, l, { pays: p }).length, n); }
  }
  assert.ok(!compterPays("voiture", VOITURES).some(([p]) => p === "Inde"));
  assert.deepEqual(filtrer("moto", MOTOS, { pays: "France" }).map((m) => m.id), ["butor500", "burle_rs", "burle_cr", "burle_sc", "burle_ss", "burle_mn", "burle_gn"]);
});

test("pays : filtrage combiné avec catégorie, marque et recherche", () => {
  const f = VOITURES.find((v) => v.id === "luciole")!;
  const tout = { pays: "France", categorie: f.categorie, marque: f.marque, cherche: "LUCIOLE" };
  assert.deepEqual(filtrer("voiture", VOITURES, tout).map((v) => v.id), ["luciole"]);
  assert.deepEqual(filtrer("voiture", VOITURES, { ...tout, pays: "Japon" }), []);
  assert.equal(filtrer("voiture", VOITURES, {}).length, VOITURES.length);
  // La recherche ignore les accents.
  assert.ok(filtrer("voiture", VOITURES, { cherche: "electrique", pays: "Japon" }).length > 0);
});

test("compteurs des filtres : ils portent sur la liste proposée (occasions comprises), chacun selon les autres filtres", () => {
  const lot = VOITURES.slice(0, 12), sans = { categorie: "", marque: "", pays: "", cherche: "" }, n = (l: Iterable<number>) => [...l].reduce((a, b) => a + b, 0);
  const tout = compterFiltres("voiture", lot, sans);
  assert.equal(n(tout.categories.values()), lot.length); assert.equal(n(tout.pays.map(([, k]) => k)), lot.length);
  for (const [p, k] of tout.pays) {
    assert.equal(filtrer("voiture", lot, { ...sans, pays: p }).length, k, p);
    const la = compterFiltres("voiture", lot, { ...sans, pays: p });
    assert.deepEqual(la.pays, tout.pays, "choisir un pays ne change pas les autres pays"); assert.equal(n(la.categories.values()), k); assert.equal(n(la.marques.values()), k);
  }
});
