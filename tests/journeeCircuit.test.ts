// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AccidentPiste, ATELIERS_PADDOCK, CLOTURE, COUVERTURES, DEPANNAGE_CIRCUIT, estCouverture, facturer, franchiseCircuit, garantieCircuit, LISTE_COUVERTURES, PLAFOND_TIERS, prixCouverture } from "../src/journeeCircuit.ts";
import { creerDegats } from "../src/degats.ts";
import { factureReparation, REMORQUAGE } from "../src/valeur.ts";

test("circuit : la facture suit les éléments de glissière pliés", () => {
  const a = new AccidentPiste(); a.glissiere(0, 0, 3); assert.equal(a.ouvert, false, "un frottement ne plie rien");
  a.glissiere(0, 0, 6); a.glissiere(0.3, 0, 7); assert.equal(a.suivre(1, "aucune"), null, "pas avant la fin de l'accident");
  const f = a.suivre(CLOTURE, "aucune")!; assert.equal(f.metres, 4, "le même élément ne se paie qu'une fois"); assert.equal(f.aPayer, f.total); assert.equal(a.ouvert, false);
  const fort = new AccidentPiste(); fort.glissiere(0, 0, 22); assert.equal(fort.suivre(CLOTURE, "aucune")!.metres, 20);
  const vingt = facturer(5, 0, "aucune").total; assert.ok(vingt > 1600 && vingt < 3000, `20 m : ${vingt} €`);
});
test("circuit : le fautif paie les autres, l'assurance couvre jusqu'au plafond", () => {
  const a = new AccidentPiste(), o = {}; a.autrui(o, 2000); a.autrui(o, 900); assert.equal(a.suivre(CLOTURE, "aucune")!.aPayer, 2000);
  for (const c of LISTE_COUVERTURES) { const f = facturer(3, 5000, c), gros = facturer(10, 50_000, c); assert.equal(f.aPayer, c === "aucune" ? f.total : 0); assert.equal(gros.aPayer, c === "aucune" ? gros.total : gros.total - PLAFOND_TIERS); }
});
test("circuit : son propre véhicule n'est couvert que par la formule complète, avec franchise", () => {
  const d = creerDegats(); Object.assign(d, { avant: 0.9, total: 0.6 }); const plein = factureReparation(d, 60_000, "aucune");
  assert.equal(factureReparation(d, 60_000, garantieCircuit("tiers")).aPayer, plein.aPayer); assert.ok(plein.total > 0);
  const f = factureReparation(d, 60_000, garantieCircuit("dommages")); assert.equal(f.aPayer, Math.min(plein.total, franchiseCircuit(60_000)));
});
test("circuit : prix à la journée croissants, dépannage moins cher que sur la route", () => {
  for (const v of [2000, 25_000, 250_000]) assert.ok(prixCouverture("aucune", v) === 0 && prixCouverture("tiers", v) < prixCouverture("dommages", v));
  assert.ok(DEPANNAGE_CIRCUIT.piste < DEPANNAGE_CIRCUIT.stands && DEPANNAGE_CIRCUIT.stands < REMORQUAGE.forfait);
  assert.ok(estCouverture("tiers") && !estCouverture("toString") && !estCouverture(null) && Object.keys(COUVERTURES).length === 3);
});
test("circuit : plusieurs ateliers, jamais le premier réseau", () => { for (const l of Object.values(ATELIERS_PADDOCK)) assert.ok(l.length > 1 && l.every((a) => a.id !== "ad")); });
