// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { aPayer, AVIS, choisirSaisie, delai, dette, ECHEANCE, lireCourrier, nouvelleLettre, recue, REDUIT, RELANCE, SAISIE, soldeImpaye, vieillirCourrier } from "../src/courrier.ts";
import { GestionnaireGarage } from "../src/garage.ts";

test("contravention : avis différé, tarif réduit, forfait, majoration, relance puis saisie", () => {
  const l = nouvelleLettre("Feu rouge grillé", "Port-Azur", 135, 4), L = [l], vus: string[] = []; assert.ok(!recue(l) && dette(L) === 0);
  const en = (t: number) => { while (l.age < t) vus.push(...vieillirCourrier(L, 1).map((e) => e.quoi)); return aPayer(l); };
  assert.equal(en(AVIS), 90); assert.ok(recue(l) && delai(l) > 0); assert.equal(en(REDUIT), 135); assert.equal(en(ECHEANCE), 375); assert.ok(!l.lu); en(RELANCE); en(SAISIE); assert.deepEqual(vus, ["avis", "majoree", "relance", "saisie"]);
  assert.equal(aPayer({ ...l, montant: 68, age: AVIS }), 45); assert.equal(aPayer({ ...l, montant: 68, age: SAISIE }), 180); assert.equal(aPayer({ ...l, montant: 300, age: AVIS }), 300);
  const s = soldeImpaye("Amende impayée", 80); assert.ok(recue(s) && s.retire); assert.equal(aPayer(s), 80);
});
test("saisie : le moins cher qui suffit, sinon le plus cher, rien s'il n'y en a pas d'autre", () => {
  const p = [{ valeur: 20_000 }, { valeur: 900 }, { valeur: 4000 }]; assert.equal(choisirSaisie(p, 375)!.valeur, 900); assert.equal(choisirSaisie(p, 2000)!.valeur, 4000); assert.equal(choisirSaisie(p, 90_000)!.valeur, 20_000); assert.equal(choisirSaisie([], 10), null);
});
test("courrier gardé dans la sauvegarde, valeurs abîmées écartées", () => {
  const m = new Map<string, string>(), st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage, g = new GestionnaireGarage(st);
  g.courrier.push(nouvelleLettre("Excès de vitesse", "A1", 68, 1)); g.garderPermis(); assert.deepEqual(new GestionnaireGarage(st).courrier, g.courrier);
  assert.deepEqual(lireCourrier("x"), []); assert.deepEqual(lireCourrier([null, { montant: "a" }, { montant: -3 }]), []); assert.equal(lireCourrier([{ montant: 135, age: -5, points: 99 }])[0].points, 8);
});

test("poursuite ou accident ouverts à la fermeture : repris une seule fois, effacés si le joueur revient, jamais en bac à sable", () => {
  const m = new Map<string, string>(), st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, x: string) => void m.set(k, x), removeItem: (k: string) => void m.delete(k) } as unknown as Storage, l = () => [nouvelleLettre("Refus d'obtempérer", "A1", 1500, 6, true)];
  const g = new GestionnaireGarage(st); g.suspendre(l()); assert.equal(g.courrier.length, 0, "rien tant que la page vit");
  const h = new GestionnaireGarage(st); assert.equal(h.courrier.length, 1); h.garderPermis(); assert.equal(new GestionnaireGarage(st).courrier.length, 1, "pas de doublon");
  g.suspendre(l()); g.suspendre([]); assert.equal(new GestionnaireGarage(st).courrier.length, 0);
});
