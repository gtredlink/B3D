// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import test from "node:test";
import { avancerPolice, choisirFormule, COEF, cotisation, declarer, JOURNEE, lirePolice, siDeclare, type Police } from "../src/assurance.ts";
import { creerDegats } from "../src/degats.ts";
import { GestionnaireGarage } from "../src/garage.ts";
import { ASSURANCES, BORNES_PERSO, DIFFICULTES, lirePerso, reglerPerso, coutRemorquage, factureReparation, franchiseDe, prixRemplacement, type Assurance } from "../src/valeur.ts";

const jour = (p: Police) => { let n = 0; for (let t = 0; t < JOURNEE + 1; t += 1) if (avancerPolice(p, 1, 15)) n++; return n; };
const PAYANTES: Assurance[] = ["eco", "franchise", "tous"];

test("assurance : plus la cotisation est chère, moins l'accident coûte", () => {
  const d = creerDegats(); d.total = 0.6; d.moteurCasse = true;
  for (const prix of [6000, 20000, 200000]) {
    const l = PAYANTES.map((a) => ({ c: cotisation(a, prix, 1, "difficile"), f: franchiseDe(a, prix), r: factureReparation(d, prix, a).aPayer, t: coutRemorquage(4000, a, 1e6, "difficile"), n: prixRemplacement(prix, "neuf", "difficile", a) }));
    for (let i = 1; i < l.length; i++) { const x = l[i - 1], y = l[i]; assert.ok(y.c > x.c && y.f < x.f && y.r < x.r && y.t < x.t && y.n < x.n, `${prix} ${PAYANTES[i]}`); }
    assert.ok(l[0].r < factureReparation(d, prix, "aucune").aPayer); assert.equal(l[2].r, 0);
    // La cotisation doit rester petite devant une réparation.
    assert.ok(l[2].c < factureReparation(d, prix).total * 0.1);
  }
  assert.equal(cotisation("aucune", 20000, 1, "difficile"), 0);
  assert.equal(cotisation("tous", 200000, 2.5, "difficile", 0), 0); assert.ok(cotisation("tous", 200000, 2.5, "facile", 1000) <= 80);
});

test("assurance : bonus sans accident, malus à chaque sinistre, le tout borné", () => {
  const p = lirePolice(null); assert.equal(jour(p), 1); assert.ok(Math.abs(p.coef - COEF.bonus) < 1e-9);
  assert.ok(declarer(p, { total: 5000, aPayer: 300 })); const m = p.coef; assert.ok(m > 1.1);
  jour(p); assert.equal(p.coef, m, "pas de bonus le jour d'un accident"); jour(p); assert.ok(p.coef < m);
  assert.ok(!declarer(p, { total: 200, aPayer: 200 }), "une rayure sous la franchise ne compte pas");
  for (let i = 0; i < 20; i++) declarer(p, { total: 9000, aPayer: 0 }); assert.equal(p.coef, COEF.max);
  assert.ok(p.refus && p.formule === "aucune", "trop de malus : résilié"); assert.ok(!choisirFormule(p, "eco") && p.prochaine === "aucune"); assert.ok(lirePolice(p).refus);
  declarer(p, { total: 4000, aPayer: 4000 }); jour(p); assert.equal(p.coef, COEF.max, "un accident sans assurance ne rassure personne");
  let n = 0; while (p.refus && n < 9) { jour(p); n++; } assert.ok(n >= 2 && n <= 4, `${n} journées pour retrouver un assureur`); assert.ok(choisirFormule(p, "eco"));
  for (let i = 0; i < 60; i++) jour(p); assert.equal(p.coef, COEF.min);
  const q = lirePolice(null); for (let i = 0; i < 9999; i++) assert.ok(!avancerPolice(q, 1, 0)); assert.equal(q.temps, 0, "à l'arrêt, rien ne court");
});

test("assurance : une formule choisie après l'accident ne vaut que le lendemain", () => {
  const p = lirePolice({ formule: "eco" }); choisirFormule(p, "tous"); assert.equal(p.formule, "eco"); jour(p); assert.equal(p.formule, "tous");
  assert.equal(lirePolice({ formule: "gratuit" }).formule, "franchise", "la formule gratuite n'existe plus");
  const sans = lirePolice({ formule: "aucune" }); jour(sans); assert.equal(sans.coef, 1); assert.ok(!declarer(sans, { total: 9000, aPayer: 0 }));
});

test("assurance : le contrat se garde, et une sauvegarde abîmée ou ancienne ne casse rien", () => {
  const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  const g = new GestionnaireGarage(s); g.formuleInitiale = "aucune"; assert.equal(g.police.formule, "aucune");
  g.police.coef = 0.8; g.garderPolice(); assert.equal(new GestionnaireGarage(s).police.coef, 0.8);
  g.reglerDepart(5000); assert.equal(g.police.coef, 1, "nouvelle partie, nouveau contrat");
  for (const x of [null, 3, "a", { formule: "toString", coef: "x", temps: -4 }, { coef: NaN }]) { const p = lirePolice(x); assert.ok(p.formule in ASSURANCES && p.coef === 1 && p.temps === 0); }
});

test("difficulté personnalisée : règles bornées, coupables une à une, sans toucher aux niveaux fixes", () => {
  const avant = lirePerso(), moyen = { ...DIFFICULTES.moyen };
  reglerPerso({ gains: 99, casse: -3, plafond: "x", assurance: false, hopital: 1 }); const r = lirePerso();
  assert.ok(r.gains === BORNES_PERSO.gains[1] && r.casse === 0 && r.plafond === avant.plafond && !r.assurance && r.hopital === avant.hopital);
  assert.equal(coutRemorquage(5000, "aucune", 1e5, "libre"), 0, "accidents gratuits"); reglerPerso(null); reglerPerso(avant);
  assert.deepEqual(lirePerso(), avant); assert.deepEqual(DIFFICULTES.moyen, moyen);
  const p = lirePolice(null); for (let i = 0; i < 12; i++) declarer(p, { total: 5000, aPayer: 100 }, false); assert.ok(!p.refus && p.formule === "franchise", "sans la règle, jamais résilié");
});

test("assurance : prévoir le malus avant de déclarer ne touche pas au contrat", () => {
  const p = lirePolice({ formule: "franchise", coef: 2.2 }), gros = { total: 3000, aPayer: 300 };
  assert.deepEqual(siDeclare(p, gros), { coef: 2.5, resilie: true }); assert.equal(p.coef, 2.2); assert.equal(p.sinistres, 0);
  assert.equal(siDeclare(p, { total: 200, aPayer: 180 }), null, "sous la franchise"); assert.equal(siDeclare(p, { total: 3000, aPayer: 0, tiers: 3000 }), null, "l'autre conducteur est en tort");
});
