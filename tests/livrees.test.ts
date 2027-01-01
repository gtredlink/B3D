// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { appliquerPreparationVoiture, GestionnaireGarage } from "../src/garage.ts";
import { assembler } from "../src/autoCaisse.ts";
import { M } from "../src/autoCoque.ts";


import { convient, equipementDe, SERVICES, servicesDe, type Service } from "../src/livrees.ts";
import { VOITURES, type FicheVoiture } from "../src/voitures.ts";

const TOUS = Object.keys(SERVICES) as Service[], peindre = (f: FicheVoiture, s: Service) => ({ ...f, visuel: { ...f.visuel, service: s, couleur: SERVICES[s].couleur } });

test("livrées de service : seules les carrosseries prévues y ont droit", () => {
  const liste = (s: Service) => VOITURES.filter((f) => servicesDe(f).includes(s));
  for (const s of TOUS) { const l = liste(s); assert.ok(l.length >= 3, `${s} : ${l.length}`); for (const f of l) assert.ok(SERVICES[s].carrosseries.includes(f.visuel.carrosserie), f.id); }
  for (const f of VOITURES) {
    if (["supercar", "gt3rs", "cabriolet", "coupe", "muscle", "classique"].includes(f.visuel.carrosserie) || f.secours || f.bus) assert.deepEqual(servicesDe(f), [], f.id);
  }
  for (const f of liste("taxi")) assert.ok((f.passagers ?? 4) >= 4 && f.longueur >= 4.2, f.id);
  const a = (id: string) => servicesDe(VOITURES.find((f) => f.id === id)!);
  assert.deepEqual(a("tribu"), ["taxi", "ambulance"]); assert.deepEqual(a("atelier"), ["ambulance", "pompier"]); assert.ok(a("4x4").includes("pompier") && a("ambassade").includes("taxi"));
  console.log(TOUS.map((s) => `${s} : ${liste(s).map((f) => f.id).join(" ")}`).join("\n"));
});

test("atelier : la livrée se paie une fois, suit la fiche, et se retire", () => {
  const boite = new Map<string, string>(), st = { getItem: (k: string) => boite.get(k) ?? null, setItem: (k: string, v: string) => void boite.set(k, v), removeItem: (k: string) => void boite.delete(k) };
  const g = new GestionnaireGarage(st), f = VOITURES.find((x) => x.id === "tribu")!; g.reglerDepart(5000);
  assert.equal(g.poserService("tribu", "pompier", f).ok, false); assert.equal(g.credits, 5000);
  assert.ok(g.poserService("tribu", "taxi", f).ok); const reste = g.credits; assert.ok(reste < 5000);
  let p = appliquerPreparationVoiture(f, g.preparation("voiture", "tribu")); assert.equal(p.visuel.service, "taxi"); assert.equal(p.visuel.taxi, true); assert.equal(p.visuel.couleur, SERVICES.taxi.couleur);
  g.poserService("tribu", null, f); p = appliquerPreparationVoiture(f, g.preparation("voiture", "tribu")); assert.equal(p.visuel.service, undefined); assert.equal(p.visuel.couleur, f.visuel.couleur); assert.ok(!p.visuel.taxi);
  g.poserService("tribu", "taxi", f); assert.equal(g.credits, reste, "déjà payée");
  assert.equal(new GestionnaireGarage(st).preparation("voiture", "tribu").service, "taxi", "gardée dans la sauvegarde");
  g.acheterVisuel("voiture", "tribu", "couleur", null); assert.equal(g.preparation("voiture", "tribu").service, null);
  // Une partie d'avant n'a pas ces champs ; une livrée devenue interdite est ignorée.
  const vieux = { ...g.preparation("voiture", "tribu") }; delete vieux.service; delete vieux.servicesAchetes; assert.equal(appliquerPreparationVoiture(f, vieux).visuel.service, undefined);
  assert.equal(appliquerPreparationVoiture(f, { ...vieux, service: "pompier" }).visuel.service, undefined);
});

test("dessin : bandes et rampe sur quatre modèles types, sans déborder du gabarit ni multiplier les triangles", () => {
  for (const [id, s] of [["tribu", "taxi"], ["tribu", "ambulance"], ["4x4", "pompier"]] as const) {
    const f = VOITURES.find((x) => x.id === id)!;
    const m = { id: f.id, carrosserie: f.visuel.carrosserie, signature: f.visuel.signature, L: f.longueur, l: f.largeur, h: f.visuel.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: f.electrique, moteur: f.architecture };
    const c = assembler(m, SERVICES[s].couleur, 0.5, { service: s, taxi: s === "taxi" }), so = c.so; assert.ok(so.nt < 40000, `${id} ${s} : ${so.nt} triangles, la découpe s'emballe`); let aire = 0, gauche = 0;
    for (let t = 0; t < so.nt; t++) if (so.m[t] === M.LAQUE && so.c[t] === SERVICES[s].bande) { const o = t * 27, v = so.v, a = Math.abs((v[o + 10] - v[o + 1]) * (v[o + 20] - v[o + 2]) - (v[o + 11] - v[o + 2]) * (v[o + 19] - v[o + 1])) / 2; aire += a; if (v[o] < 0) gauche += a; }
    assert.ok(aire > (s === "taxi" ? 0.15 : 0.3), `${f.id} ${s} : bande de ${aire.toFixed(2)} m²`); assert.ok(Math.abs(gauche / aire - 0.5) < 0.05, `${f.id} ${s} : symétrie`);
    if (s === "taxi") assert.equal(c.toitService, undefined);
    else for (const g of c.toitService!.gyros) assert.ok(g.y > f.visuel.hauteur - 0.12 && g.y < f.visuel.hauteur + 0.2 && Math.abs(g.x) + g.l / 2 < f.largeur / 2, `${f.id} : feu à ${g.y.toFixed(2)} m`);
  }
});

test("missions : la livrée ouvre les interventions à sa mesure, jamais les autres", () => {
  const f = (id: string) => VOITURES.find((x) => x.id === id)!, amb = peindre(f("tribu"), "ambulance"), pomp = peindre(f("4x4"), "pompier");
  assert.ok(convient(amb, { vehicule: "ambulance", niveau: 3 }) && !convient(amb, { vehicule: "fpt", niveau: 1 }));
  assert.ok(convient(pomp, { vehicule: "ccf", niveau: 1 }) && convient(pomp, { vehicule: "fpt", niveau: 1 }) && !convient(pomp, { vehicule: "fpt", niveau: 2 }) && !convient(pomp, { vehicule: "ambulance", niveau: 1 }));
  assert.ok(!convient(f("4x4"), { vehicule: "ccf", niveau: 1 })); assert.equal(equipementDe(f("4x4")), null); assert.equal(equipementDe(amb)!.eau, 0); assert.ok(equipementDe(pomp)!.eau > 0);
});
