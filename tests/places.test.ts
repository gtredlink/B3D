// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Places de garage : les logements bornent le nombre de véhicules, sans jamais en retirer. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { OBJECTIFS, PLACES, placesLogement } from "../src/carriere.ts";
import { avecCampagne } from "../src/campagne.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { avecFonds } from "../src/fondLieux.ts";
import { avecFourgons } from "../src/fourgonsAd.ts";
import { GestionnaireGarage } from "../src/garage.ts";
import { logementsDe, SORTES_VENDUES } from "../src/logements.ts";

const memoire = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
test("places : une maison plus chère en a au moins autant, et le total suffit à toutes les collections", () => {
  let avant = PLACES.appart; for (const s of Object.keys(SORTES_VENDUES)) { assert.ok(PLACES[s] >= avant, s); avant = PLACES[s]; }
  const { graine, id, nom } = MONDES_PRETS[0], d = genererMonde(graine, id, nom), L = logementsDe(avecCampagne(avecFonds(avecFourgons(construireCarteMonde(d), d), d), d)), total = L.reduce((n, l) => n + placesLogement(l.id), 0);
  assert.ok(L.length > 8); assert.ok(total >= OBJECTIFS.filter((o) => o.id.startsWith("col-")).reduce((n, o) => n + o.cible, 0), `${total} places`);
});
test("places : garage plein refusé sans rien payer, une maison en libère, et on ne la vend pas si le parc n'y tient plus", () => {
  const g = new GestionnaireGarage(memoire()); g.nouvellePartie(500_000); assert.equal(g.places, 1, "loué"); g.acheterVehicule("voiture", "puce", 1000); assert.equal(g.acheterVehicule("voiture", "gti7", 1000).ok, false);
  assert.ok(g.acheterMaison({ id: "appart:centre", prix: 52_000 }).ok); assert.equal(g.places, 2, "acheté");
  for (const id of ["puce", "gti7"]) assert.ok(g.acheterVehicule("voiture", id, 1000).ok); const c = g.credits;
  assert.equal(g.acheterVehicule("moto", "mono500", 1000).ok, false); assert.equal(g.credits, c); assert.ok(g.acheterVehicule("voiture", "puce", 1000).ok, "déjà à soi");
  assert.ok(g.acheterMaison({ id: "bourg:1:2", prix: 60_000 }).ok); assert.equal(g.places, 5); assert.ok(g.vendreMaison("appart:centre", 0.92) > 0); assert.equal(g.places, 3); assert.ok(g.acheterVehicule("moto", "mono500", 1000).ok); assert.equal(g.enTrop("bourg:1:2"), 2);
  assert.equal(g.vendreMaison("bourg:1:2", 0.92), 0); assert.ok(g.acheterMaison({ id: "mas:1:2", prix: 200_000 }).ok); assert.equal(g.places, 9); assert.ok(g.vendreMaison("bourg:1:2", 0.92) > 0); assert.equal(g.places, 6);
  assert.ok(g.vendreVehicule("moto", "mono500", 500)); assert.equal(g.vendreMaison("mas:1:2", 0.92), 0, "deux véhicules, une place en location"); assert.ok(g.vendreVehicule("voiture", "puce", 500)); assert.ok(g.vendreMaison("mas:1:2", 0.92) > 0); assert.equal(g.places, 1);
});
test("places : un parc plus grand, constitué avant la règle, est gardé", () => {
  const g = new GestionnaireGarage(memoire()); g.nouvellePartie(500_000); for (const id of ["puce", "gti7", "s16", "griffe19"]) g.offrir("voiture", id);
  assert.equal(g.parc.length, 4); assert.ok(g.garagePlein); assert.equal(g.acheterVehicule("moto", "mono500", 10).ok, false);
});
test("places : avec une seule place, on change de véhicule par échange, jamais à pied", () => {
  const g = new GestionnaireGarage(memoire()); g.nouvellePartie(20_000); g.acheterVehicule("voiture", "puce", 9000); const troc = { genre: "voiture", id: "puce", prix: 5000 } as const;
  assert.equal(g.acheterVehicule("voiture", "gti7", 16_001, undefined, troc).ok, false); assert.deepEqual(g.parc, [{ genre: "voiture", id: "puce" }]); assert.equal(g.credits, 11_000);
  assert.ok(g.acheterVehicule("voiture", "gti7", 15_000, undefined, troc).ok); assert.deepEqual(g.parc, [{ genre: "voiture", id: "gti7" }]); assert.equal(g.credits, 1000); assert.equal(g.vendreVehicule("voiture", "gti7", 9000), false);
  g.acheterMaison({ id: "appart:centre", prix: 0 }); assert.ok(g.acheterVehicule("moto", "mono500", 500, undefined, { genre: "voiture", id: "gti7", prix: 9000 }).ok); assert.equal(g.parc.length, 2, "une place libre : rien n'est repris");
});
