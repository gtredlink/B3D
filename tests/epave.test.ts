// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Véhicule détruit : seuil, remboursement, retrait du garage, et une solution pour repartir dans tous les cas. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { occasionDe, type GenreConcession } from "../src/concessions.ts";
import { appliquerImpactDegats, creerDegats } from "../src/degats.ts";
import { coutTaxi, dernierRecours, irreparable, lirePerte, offresTaxi, pertePossible, recoursOuvert, reglerPerte, SEUIL_EPAVE, type Situation } from "../src/epave.ts";
import { GestionnaireGarage } from "../src/garage.ts";
import { MOTOS } from "../src/motos.ts";
import { ASSURANCES, DIFFICULTES, horsService, prixVehicule, type Assurance, type Difficulte } from "../src/valeur.ts";
import { VOITURES_EN_VENTE } from "../src/voitures.ts";

const GENRES: GenreConcession[] = ["voiture", "moto"], FORMULES = Object.keys(ASSURANCES) as Assurance[], NIVEAUX = ["facile", "moyen", "difficile"] as Difficulte[];
const memoire = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const cas = { genre: "voiture" as const, id: "puce", prix: 20_000, decote: 0.9, formule: "franchise" as Assurance, difficulte: "difficile" as Difficulte, credits: 3000, hopital: true, missions: 0 };

test("seuil : seul un choc qui pulvérise le véhicule le rend irréparable", () => {
  for (const g of GENRES) {
    // Même limite que l'éclatement à l'écran.
    for (let v = 1; v < 70; v += 0.5) { const e = creerDegats(), r = appliquerImpactDegats(e, 0, -2, v, g === "moto"); assert.equal(irreparable(g, v, 0), r.pulverise, `${g} à ${v} m/s`); if (r.pulverise) assert.ok(horsService(e)); }
    assert.ok(!irreparable(g, 130 / 3.6, 0), "130 km/h : la dépanneuse suffit"); assert.ok(irreparable(g, 161 / 3.6, 0));
    assert.ok(!irreparable(g, 50 / 3.6, 1), "un accrochage n'achève jamais une épave"); assert.ok(irreparable(g, 125 / 3.6, 0.8)); assert.ok(!irreparable(g, 125 / 3.6, 0.5));
    assert.ok(SEUIL_EPAVE[g] > 39);
  }
});

test("autres modes : rien ne se perd en bac à sable, épreuve, prêt, service, piste ou circuit", () => {
  const s: Situation = { illimite: false, epreuve: false, pret: false, service: false, bonus: false, depannage: true, possede: true };
  assert.ok(pertePossible(s));
  for (const k of ["illimite", "epreuve", "pret", "service", "bonus"] as const) assert.ok(!pertePossible({ ...s, [k]: true }), k);
  for (const k of ["depannage", "possede"] as const) assert.ok(!pertePossible({ ...s, [k]: false }), k);
  const g = new GestionnaireGarage(memoire()); g.utiliser("bac", true); assert.ok(!g.perdreVehicule(reglerPerte(cas))); assert.equal(g.perte, null);
});

test("remboursement : mieux assuré, mieux remboursé, sans jamais gagner à casser", () => {
  for (const prix of [3900, 14_300, 60_000, 900_000]) for (const difficulte of NIVEAUX) {
    const l = (["aucune", "eco", "franchise", "tous"] as Assurance[]).map((formule) => reglerPerte({ ...cas, prix, difficulte, formule }));
    for (let i = 1; i < l.length; i++) assert.ok(l[i].assurance > l[i - 1].assurance, `${prix} ${l[i].formule}`);
    assert.equal(l[0].assurance, 0); assert.equal(l[3].assurance, l[3].valeur);
    for (const p of l) { assert.ok(p.assurance + p.aide <= p.valeur + 10 && p.valeur <= prix * 0.7 + 10); assert.ok(p.assurance % 10 === 0 && p.enlevement >= 0 && p.hopital > 0); }
    if (difficulte === "difficile") assert.equal(l[0].aide, 0); else assert.ok(l[0].aide > 0);
  }
  assert.equal(reglerPerte({ ...cas, hopital: false }).hopital, 0); const p = reglerPerte({ ...cas, formule: "aucune", credits: 0 }); assert.equal(p.enlevement + p.hopital, 0, "sans argent, rien à payer");
});

test("garage : le véhicule détruit disparaît, même le dernier, et le rechargement s'en souvient", () => {
  const s = memoire(), g = new GestionnaireGarage(s); g.nouvellePartie(50_000);
  g.acheterMaison({ id: "appart:centre", prix: 0 }); g.acheterVehicule("voiture", "puce", 14_300); g.acheterVehicule("moto", "mono125", 3900); g.acheterPiece("voiture", "puce", "freins", 1); g.carnet("voiture", "puce").km = 900;
  const avant = g.credits, p = reglerPerte({ ...cas, credits: avant }); assert.ok(g.perdreVehicule(p)); assert.ok(!g.perdreVehicule(p), "une seule fois");
  assert.equal(g.credits, avant + p.assurance + p.aide - p.enlevement - p.hopital);
  const h = new GestionnaireGarage(s); assert.deepEqual(h.parc, [{ genre: "moto", id: "mono125" }]); assert.deepEqual(h.perte, p); assert.ok(!s.m.get("b3d.garage.v1")!.includes("voiture:puce"));
  h.oublierPerte(); assert.equal(new GestionnaireGarage(s).perte, null);
  h.perdreVehicule(reglerPerte({ ...cas, genre: "moto", id: "mono125", prix: 3900 })); assert.equal(h.parc.length, 0);
  // Racheté, il repart d'un carnet neuf et sans pièces.
  h.carnet("voiture", "puce").km = 5; h.acheterVehicule("voiture", "puce", 100); assert.equal(h.carnet("voiture", "puce").km, 0); assert.equal(h.preparation("voiture", "puce").pieces.freins, 0);
});

test("anciennes sauvegardes : sans perte notée, ou illisible, la partie reprend telle quelle", () => {
  for (const perte of [undefined, null, 3, "x", {}, { genre: "avion", id: "a" }, { genre: "moto" }]) {
    const s = memoire(); s.setItem("b3d.garage.v1", JSON.stringify({ credits: 700, preparations: {}, possedes: ["moto:mono125"], perte }));
    const g = new GestionnaireGarage(s); assert.equal(g.perte, null); assert.equal(g.credits, 700); assert.equal(g.parc.length, 1);
  }
  const p = lirePerte({ genre: "moto", id: "mono125", valeur: -4, assurance: NaN, formule: "toString", difficulte: "x" })!; assert.deepEqual([p.valeur, p.assurance, p.formule, p.difficulte, p.arrive], [0, 0, "aucune", "moyen", false]);
});

test("jamais bloqué : de chaque hôpital, quel que soit l'argent, une solution que l'on peut payer", () => {
  const P = MONDES_PRETS[0], carte = construireCarteMonde(genererMonde(P.graine, P.id, P.nom)), hopitaux = carte.lieux.filter((l) => l.genre === "hopital"); assert.ok(hopitaux.length >= 1);
  let recours = 0, achats = 0;
  for (const h of hopitaux) for (const genre of GENRES) for (const t of [0, 7e6, 9e7]) for (const credits of [0, 3, 40, 900, 3903, 5000, 14_310, 20_000, 1e6]) {
    const fiches = genre === "moto" ? MOTOS : VOITURES_EN_VENTE, prix = (f: { id: string }) => prixVehicule(f as (typeof MOTOS)[number]);
    const l = offresTaxi({ concessions: carte.concessions ?? [], genre, credits, fiches: fiches as readonly { id: string; marque?: string }[], prix, possede: () => false, metres: (c) => Math.hypot(c.x - h.x, c.z - h.z) * 1.3, occasion: (c) => occasionDe(c, fiches, prixVehicule, t) });
    for (let i = 0; i < l.length; i++) { const o = l[i], meilleur = Math.min(o.neuf ?? Infinity, o.occasion?.prix ?? Infinity); assert.ok(o.c.genre === genre && o.course + meilleur <= credits); if (i) assert.ok(o.metres >= l[i - 1].metres); }
    if (recoursOuvert(0, l)) { recours++; const r = dernierRecours(fiches as readonly { id: string; marque?: string }[], prix, credits); assert.ok(r.prix >= 0 && r.prix + coutTaxi(4000, credits - r.prix) <= credits, `${genre} ${credits} €`); } else { achats++; assert.ok(l.length); }
    assert.ok(!recoursOuvert(1, []), "avec un autre véhicule, pas de cadeau");
  }
  assert.ok(recours > 10 && achats > 10); assert.equal(coutTaxi(8000, 5), 5); assert.equal(coutTaxi(8000, 1e4), 20);
});
