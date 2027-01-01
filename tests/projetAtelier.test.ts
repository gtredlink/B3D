// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Projet de préparation : rien n'est monté ni payé avant l'accord, et la facture est exactement le devis. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { CATEGORIES_PIECES, GestionnaireGarage, LIVREES } from "../src/garage.ts";
import { accepterProjet, apercu, choixDe, choixOrigine, habiller, lignesProjet, peindre, totalProjet } from "../src/projetAtelier.ts";
import { voitureParId } from "../src/voitures.ts";

const stock = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage; };
const f = voitureParId("gti7"), o = { fiche: f, tarifPneus: 0.9, teinte: () => "Teinte" };
const partie = (credits = 90_000) => { const g = new GestionnaireGarage(stock()); g.nouvellePartie(credits); g.acheterVehicule("voiture", "gti7", 0); return g; };

test("choisir ne coûte rien et ne monte rien ; accepter facture exactement le devis", () => {
  const g = partie(), avant = g.credits, c = choixDe(g.preparation("voiture", "gti7")), fige = JSON.stringify(g.preparation("voiture", "gti7"));
  for (const { id } of CATEGORIES_PIECES) if (id !== "pneus") c.pieces[id] = 2;
  peindre(c, "couleur", 0xc92a2a); peindre(c, "couleur", 0x1d5bbf); peindre(c, "jantes", 0x3b414c); peindre(c, "aileron", true); c.pneus = { neuf: { type: "hyper", gamme: "haut" } };
  const l = lignesProjet(g, "voiture", "gti7", c, o), t = totalProjet(l); assert.equal(l.filter((x) => x.cle === "couleur").length, 1, "une seule peinture facturée"); assert.ok(t > 5000);
  assert.equal(g.credits, avant); assert.equal(JSON.stringify(g.preparation("voiture", "gti7")), fige); assert.equal(apercu(g.preparation("voiture", "gti7"), c).monte?.type, "hyper");
  assert.ok(accepterProjet(g, l).ok); assert.equal(g.credits, avant - t); const p = g.preparation("voiture", "gti7"); assert.equal(p.pieces.moteur, 2); assert.equal(p.couleur, 0x1d5bbf); assert.deepEqual(p.couleursAchetees, [0x1d5bbf]); assert.equal(p.monte?.type, "hyper");
  assert.equal(lignesProjet(g, "voiture", "gti7", choixDe(p), o).length, 0);
  const r = lignesProjet(g, "voiture", "gti7", choixOrigine(choixDe(p)), o); assert.ok(r.length >= 6); assert.equal(totalProjet(r), 0, "remettre d'origine est gratuit");
});
test("sans la somme entière, rien n'est monté ; retirer des lignes rend le devis abordable", () => {
  const g = partie(3000), c = choixDe(g.preparation("voiture", "gti7")); c.pieces.moteur = 1; c.pieces.turbo = 3; let l = lignesProjet(g, "voiture", "gti7", c, o);
  assert.ok(!accepterProjet(g, l).ok); assert.equal(g.credits, 3000); assert.equal(g.preparation("voiture", "gti7").pieces.moteur, 0);
  l.find((x) => x.cle === "turbo")!.annuler(); l = lignesProjet(g, "voiture", "gti7", c, o); assert.equal(l.length, 1); assert.ok(accepterProjet(g, l).ok); assert.equal(g.credits, 1800);
});
test("livrée complète : une seule ligne, au prix du lot", () => {
  const g = new GestionnaireGarage(stock()); g.nouvellePartie(9000); const L = LIVREES.r1_cp4[0], c = choixDe(g.preparation("moto", "r1_cp4")); habiller(c, L);
  const l = lignesProjet(g, "moto", "r1_cp4", c, { ...o, fiche: null }); assert.deepEqual(l.map((x) => [x.cle, x.prix]), [["livree", 700]]); assert.ok(accepterProjet(g, l).ok); assert.equal(g.credits, 8300); assert.ok(g.livreeAcquise("moto", "r1_cp4", L));
});

test("préparation : plus de puissance, plus de carburant à pleine charge ; rien de changé à allure tranquille", async () => {
  const { appliquerPreparationVoiture, appliquerPreparationMoto, GestionnaireGarage } = await import("../src/garage.ts"), { debitCarburant, profilConso } = await import("../src/physique/consommation.ts"), { VOITURES_EN_VENTE } = await import("../src/voitures.ts"), { MOTOS } = await import("../src/motos.ts");
  const m = new Map<string, string>(), g = new GestionnaireGarage({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage);
  for (const [genre, liste, preparer] of [["voiture", VOITURES_EN_VENTE, appliquerPreparationVoiture], ["moto", MOTOS, appliquerPreparationMoto]] as const) for (const f of liste as any[]) {
    if (f.electrique || f.architecture === "electrique") continue; const p = structuredClone(g.preparation(genre, f.id)); p.pieces.moteur = 3; p.pieces.turbo = 3; const q = (preparer as any)(f, p), max = (x: any) => Math.max(...x.couple.map((c: number[]) => c[1]));
    const tr = f.couple.reduce((a: number[], c: number[]) => (c[1] > a[1] ? c : a))[0], w = tr / 9.549, plein = (x: any) => debitCarburant(profilConso(x, genre), max(x), w, 1, false), calme = (x: any) => debitCarburant(profilConso(x, genre), max(f) * 0.25, w * 0.6, 0.3, false), k = max(q) / max(f);
    assert.ok(k > 1.03, `${f.id} : préparation sans effet`); assert.ok(plein(q) / plein(f) > 1 + (k - 1) * 0.75, `${f.id} : ${(plein(q) / plein(f)).toFixed(2)} fois le débit pour ${k.toFixed(2)} fois le couple`); assert.ok(Math.abs(calme(q) / calme(f) - 1) < 0.08, `${f.id} : ${(calme(q) / calme(f)).toFixed(2)} à allure tranquille`);
  }
});
