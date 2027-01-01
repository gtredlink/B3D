// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { anneeCourante, facteurAge, reperesDe } from "../src/courbeCote.ts";
import { GestionnaireGarage } from "../src/garage.ts";
import { coteDe, offresDe } from "../src/marche.ts";
import { MOTOS } from "../src/motos.ts";
import { ATTENTE, avancerAnnonce, estimer, lireAnnonce, montantOffre, publier } from "../src/revente.ts";
import { type Carnet, carnetNeuf, LISTE_ORGANES } from "../src/usure.ts";
import { prixVehicule } from "../src/valeur.ts";
import { VOITURES } from "../src/voitures.ts";

const appareil = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };

test("revente : jamais de gain sans travail, sur tout le parc ; l'annonce paie mieux que la reprise, l'état et l'âge comptent", () => {
  for (const [genre, l] of [["voiture", VOITURES], ["moto", MOTOS]] as const) for (const f of l) { const base = prixVehicule(f);
    for (const t of [0, 5e7, 9e8]) for (const o of offresDe(genre, f.id, base, t)) {
      const c: Carnet = { ...structuredClone(o.carnet ?? carnetNeuf()), paye: o.prix }, nom = `${f.id} ${o.etat}`, e = (x: Carnet, degats = 0) => estimer(genre, f.id, base, x, degats, 0), { particulier: p, reprise } = e(c);
      assert.ok(p <= o.prix && reprise <= p, `${nom} : acheté ${o.prix}, annonce ${p}, reprise ${reprise}`); assert.ok(reprise > o.prix * 0.4, `${nom} : reprise ${reprise} pour ${o.prix}`);
      // Entretien payé : on le retrouve en partie, jamais plus que le marché.
      const refait = { ...structuredClone(c), investi: o.prix * 0.1 }; for (const k of LISTE_ORGANES) refait.use[k] = 0;
      assert.ok(e(refait).particulier >= p && e(refait).particulier <= Math.max(base * 0.8, reperesDe(genre, f.id, base).haut * 1.1), nom); assert.ok(e(c, 0.6).particulier < p, "abîmé, il vaut moins");
      assert.ok(e({ ...c, paye: 1000 }).particulier <= 1000, "payé une misère, revendu une misère"); assert.equal(montantOffre(1000, 0.9, 980), 980);
    } }
});

test("décote : un neuf perd environ 20 % à la sortie du garage, puis suit la cote selon les kilomètres et l'âge", () => {
  const f = VOITURES.find((x) => x.id === "altair")!, base = prixVehicule(f), an = anneeCourante(), v = (km: number, age: number) => estimer("voiture", "altair", base, { ...carnetNeuf(), km, annee: an - age, paye: base }, 0, 0);
  const neuf = v(5, 0); assert.ok(neuf.particulier > base * 0.77 && neuf.particulier <= base * 0.8, `${neuf.particulier} pour ${base}`); assert.ok(neuf.reprise > base * 0.62 && neuf.reprise < base * 0.72, `reprise ${neuf.reprise}`);
  let avant = Infinity; for (const [km, age] of [[5, 0], [5_000, 0.4], [20_000, 1.6], [60_000, 5], [120_000, 9]]) { const p = v(km, age).particulier; assert.ok(p < avant, `${km} km : ${p} après ${avant}`); avant = p; }
  assert.ok(v(60_000, 8).particulier < v(60_000, 5).particulier && v(60_000, 3).particulier >= v(60_000, 5).particulier, "à kilométrage égal, la plus récente vaut plus");
  assert.equal(facteurAge("voiture", "gt3rs", 1990, 1000), 1);
  for (const [genre, l] of [["voiture", VOITURES], ["moto", MOTOS]] as const) for (const q of l) for (const o of offresDe(genre, q.id, prixVehicule(q), 5e7)) if (o.carnet?.annee) { const c = coteDe(genre, q.id); assert.ok(o.carnet.annee <= an && (!c || (o.carnet.annee >= c.debut && o.carnet.annee <= (c.fin ?? 9999) + 1)), `${q.id} : ${o.carnet.annee}`); }
});

test("annonce : une offre après quelques minutes de conduite, gardée dans la sauvegarde ; le dernier véhicule ne se vend pas", () => {
  const a = publier(() => 0); assert.equal(a.reste, ATTENTE[0]); assert.equal(avancerAnnonce(a, 100, () => 1), false); assert.equal(avancerAnnonce(a, 200, () => 1), true); assert.equal(a.offre, 1); assert.equal(avancerAnnonce(a, 999), false);
  assert.equal(lireAnnonce({ reste: "x" }), null); assert.deepEqual(lireAnnonce({ reste: 1e9, offre: 5 }), { reste: ATTENTE[1] });
  const s = appareil(), g = new GestionnaireGarage(s); g.nouvellePartie(90_000); g.acheterMaison({ id: "appart:centre", prix: 0 }); g.acheterVehicule("voiture", "gti7", 9_000); assert.equal(g.carnet("voiture", "gti7").paye, 9_000);
  g.annoncer("voiture", "gti7", true); assert.equal(g.vendreVehicule("voiture", "gti7", 8_000), false); g.acheterVehicule("moto", "roadster", 4_000);
  assert.deepEqual(g.suivreAnnonces(ATTENTE[1] + 1), [{ genre: "voiture", id: "gti7" }]); assert.deepEqual(g.suivreAnnonces(1e4), []);
  const r = new GestionnaireGarage(s); assert.ok(r.annonce("voiture", "gti7")!.offre! >= 0.9); assert.equal(r.carnet("voiture", "gti7").paye, 9_000);
  g.entretenir("voiture", "gti7", "pneus", 400); assert.equal(g.carnet("voiture", "gti7").investi, 400);
  assert.ok(g.vendreVehicule("voiture", "gti7", 8_000)); assert.equal(g.annonce("voiture", "gti7"), undefined); assert.equal(g.possede("voiture", "gti7"), false);
});
