// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { appliquerImpactDegats, chocMoto, creerDegats, ECLATEMENT_MOTO } from "../src/degats.ts";
import { GestionnaireGarage } from "../src/garage.ts";
import { separerCabrage, NIVEAUX } from "../src/physique/aides.ts";
import { etatAides } from "../src/panneauAides.ts";
import { MOTOS } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";

const encaisse = (kmh: number, degres: number) => { const v = kmh / 3.6, a = (degres * Math.PI) / 180; return chocMoto(v * Math.sin(a), v * Math.cos(a)); };
test("moto : à très haute vitesse elle éclate, même de biais ; un frottement ou une vitesse de route, non", () => {
  for (const [kmh, a] of [[300, 15], [250, 25], [200, 60], [170, 90]]) assert.ok(encaisse(kmh, a) >= ECLATEMENT_MOTO, `${kmh} km/h à ${a}°`);
  for (const [kmh, a] of [[300, 4], [130, 90], [150, 40], [110, 30]]) assert.ok(encaisse(kmh, a) < ECLATEMENT_MOTO, `${kmh} km/h à ${a}°`);
  assert.ok(appliquerImpactDegats(creerDegats(), 0, -1, encaisse(280, 20), true).pulverise);
});
test("bac à sable : réapparaître remet pneus, organes et moteur à neuf, et garde le compteur", () => {
  const g = new GestionnaireGarage(), c = g.carnet("moto", "ouragan");
  Object.assign(c, { km: 1200, moteur: 0.8, casse: true, cale: true, annee: 2020, creve: { roue: 1, air: 0, vite: true, metres: 900, jante: 0.5, aile: 0 } }); c.use.pneus = 1.2; c.use.freins = 0.9; c.elec.abs.mal = 1;
  g.remettreEtat("moto", "ouragan"); const d = g.carnet("moto", "ouragan");
  assert.deepEqual([d.use.pneus, d.use.freins, d.elec.abs.mal, d.creve, d.casse, d.cale, d.moteur, d.km, d.annee], [0, 0, 0, undefined, undefined, undefined, undefined, 1200, 2020]);
});
test("anti-wheeling : aide à part, absente des motos qui n'en ont pas, et reprise de l'ancien réglage", () => {
  for (const f of MOTOS) { const m = new Moto(f), l = etatAides(m, { ...NIVEAUX.sport.aides }), a = l.find((x) => x.aide === "cabrage")!; assert.equal(a.absente, !m.electronique.cabrage, f.nom); }
  const vieux = { ...NIVEAUX.route.aides, antipatinage: false }; separerCabrage(vieux, { antipatinage: false }); assert.equal(vieux.cabrage, false);
});
