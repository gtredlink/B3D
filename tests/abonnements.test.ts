// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Abonnements de recharge : prix, échéances, rentabilité, relecture d'une partie. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { type Abonnement, enCours, FORMULES, formuleDe, inutile, lireAbonnements, renouveler, resilier, souscrire, tarifAbonne } from "../src/abonnements.ts";
import { MOIS } from "../src/carriere.ts";
import { MARQUE_RESEAU, RESEAUX, type Reseau, tarif } from "../src/recharge.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const RESEAUX_TOUS = Object.keys(RESEAUX) as Reseau[], braise = { genre: "voiture" as const, fiche: voitureParId("braise") } as unknown as NonNullable<Parameters<typeof tarif>[1]>, tama = { genre: "voiture", fiche: VOITURES.find((f) => f.marque === MARQUE_RESEAU)! } as unknown as typeof braise;
const pris = (...ids: string[]): Abonnement[] => ids.map((id) => ({ id, fin: 5, suite: true, gain: 0 }));

test("chaque carte baisse le prix de ses réseaux et d'eux seuls, les remises ne s'ajoutent pas", () => {
  for (const f of FORMULES) for (const reseau of RESEAUX_TOUS) for (const ecart of [-0.05, 0, 0.05]) {
    const b = { reseau, ecart }, plein = tarif(b, braise), { prix, par } = tarifAbonne(b, braise, pris(f.id)); assert.equal(prix < plein, f.reseaux.includes(reseau), `${f.id} ${reseau}`); assert.equal(par !== null, prix < plein); assert.ok(prix > 0.25);
  }
  const b = { reseau: "rapide" as const, ecart: 0 }, tous = tarifAbonne(b, braise, pris("multi", "route", "voyage")); assert.equal(tous.prix, formuleDe("route")!.prix); assert.equal(tous.par?.id, "route");
  const m = { reseau: "marque" as const, ecart: 0 }; assert.equal(tarifAbonne(m, braise, pris("tamarack")).prix, tarif(m, tama)); assert.equal(tarifAbonne(m, tama, pris("tamarack")).par, null); assert.ok(inutile(formuleDe("tamarack")!, tama) && !inutile(formuleDe("tamarack")!, braise));
});
test("rentable dès une à trois charges par mois, sur le réseau visé ; la grande formule seulement pour qui roule beaucoup", () => {
  for (const f of FORMULES.filter((q) => q.mensuel)) { const b = { reseau: f.reseaux.at(-1)!, ecart: 0 }, gain = tarif(b, braise) - tarifAbonne(b, braise, pris(f.id)).prix, kWh = f.mensuel / gain; assert.ok(kWh > 25 && kWh <= 101, `${f.id} : ${kWh.toFixed(0)} kWh`); }
});
test("souscrire, arrêter, reprendre, renouveler : un mois payé est un mois servi, rien n'est payé deux fois", () => {
  const l: Abonnement[] = []; let compte = 20; const payer = (n: number) => n <= compte && (compte -= n, true);
  assert.equal(souscrire(l, "route", 3), 12); assert.equal(l[0].fin, 3 + MOIS); assert.deepEqual(renouveler(l, 4, payer), { preleve: 0, coupes: [] });
  resilier(l, "route"); assert.equal(enCours(l, 7).length, 1); assert.equal(souscrire(l, "route", 7), 0); assert.ok(l[0].suite);
  assert.equal(renouveler(l, 3 + MOIS, payer).preleve, 12); assert.equal(compte, 8); assert.deepEqual(renouveler(l, 3 + 2 * MOIS, payer), { preleve: 0, coupes: ["Grand Volt Grande Route"] }); assert.equal(l.length, 0); assert.equal(compte, 8);
  souscrire(l, "multi", 20); resilier(l, "multi"); assert.deepEqual(renouveler(l, 20 + MOIS, payer), { preleve: 0, coupes: [] }); assert.equal(l.length, 0);
});
test("deux cartes du même réseau se remplacent, une carte gratuite ne s'arrête jamais faute d'argent", () => {
  const l: Abonnement[] = []; souscrire(l, "voyage", 1); souscrire(l, "route", 2); assert.deepEqual(l.map((a) => a.suite), [false, true]); assert.equal(souscrire(l, "caddy", 2), 0);
  const { coupes } = renouveler(l, 2 + MOIS, () => false); assert.deepEqual(coupes, ["Grand Volt Grande Route"]); assert.deepEqual(l.map((a) => a.id), ["caddy"]);
});
test("heures creuses et de pointe : le réseau de constructeur seul, abonné ou non", () => {
  const m = { reseau: "marque" as const, ecart: 0 }, r = { reseau: "rapide" as const, ecart: 0 }; for (const l of [[], pris("tamarack")]) { const p = (h: number) => tarifAbonne(m, braise, l, h).prix; assert.ok(p(3) < p(9) && p(9) < p(18)); assert.ok(p(3) >= 0.26 && p(18) <= 0.59); }
  for (let h = 0; h < 24; h++) { assert.equal(tarif(r, braise, h), tarif(r, braise)); assert.ok(tarif(m, tama, h) < tarif(m, braise, h)); }
});
test("relecture d'une partie : contenu abîmé écarté, bornes tenues", () => {
  assert.deepEqual(lireAbonnements(undefined, 3), []); assert.deepEqual(lireAbonnements([{ id: "x", fin: 4 }, null, { id: "multi", fin: 1e9, suite: false, gain: -4 }, { id: "multi", fin: 4 }], 3), [{ id: "multi", fin: 3 + MOIS, suite: false, gain: 0 }]);
});
