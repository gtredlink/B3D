// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ORGANES, auxPlaquettes, RECUPERATION, carnetNeuf, coutEntretien, decote, ECHELLES, effets, ENTRETIEN_NEUF, lireCarnet, lireEchelle, LISTE_ORGANES, deraper, frottement, rouler } from "../src/usure.ts";
import { BONUS_ECO, GestionnaireLivraisons } from "../src/livraisons.ts";
import { GestionnaireGarage } from "../src/garage.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { voitureParId } from "../src/voitures.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";

const CALME = { frein: 0.1, regime: 0.5, glisse: 0.05, secousses: 0.05 }, DUR = { frein: 0.6, regime: 0.95, glisse: 0.8, secousses: 0.6 };
test("entretien : échéances réelles, facteur d'échelle, aucune pénalité avant l'échéance", () => {
  const a = carnetNeuf(); rouler(a, 10_000_000, "voiture", 1, CALME);
  assert.ok(Math.abs(a.km - 10_000) < 1 && a.use.revision > 0.5 && a.use.revision < 0.8); delete a.degonfle; /* pneus regonflés : voir pression.test.ts */ assert.deepEqual({ ...effets(a), mouille: 1 }, { ...ENTRETIEN_NEUF, mouille: 1 }); assert.ok(effets(a).mouille! > 0.85, "seule la pluie sent des sculptures entamées");
  const b = carnetNeuf(); rouler(b, 100_000, "voiture", 100, CALME); assert.ok(Math.abs(b.use.pneus - a.use.pneus) < 1e-9 && Math.abs(b.km - a.km) < 1e-6);
  const d = carnetNeuf(); rouler(d, 100_000, "voiture", 100, DUR); for (const k of LISTE_ORGANES) assert.ok(d.use[k] > b.use[k], k);
  const n = carnetNeuf(); rouler(n, 1e9, "moto", 0, DUR); assert.deepEqual(effets(n), { ...ENTRETIEN_NEUF, mouille: 1 }); assert.equal(n.km, 1e6, "sans usure, le compteur avance quand même");
});
test("entretien en retard : puissance, freins, adhérence et amorti baissent, sans jamais immobiliser", () => {
  const c = carnetNeuf(); for (const k of LISTE_ORGANES) c.use[k] = 3; const e = effets(c);
  assert.ok(e.puissance > 0.6 && e.puissance < 0.75 && e.frein > 0.65 && e.adherence > 0.8 && e.amorti > 0.5);
  const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 }), essai = (use: boolean) => {
    const v = new Voiture(voitureParId("gti")); if (use) v.entretien = e; v.placer(0, 0, 0, sol, 0); let t = 0; while (v.u < 25 && t < 30) { v.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, sol); t += 1 / 1000; }
    const z = v.z; for (let i = 0; i < 12000 && v.u > 0.2; i++) v.pas({ ...COMMANDES_NEUTRES, freinAvant: 1 }, sol); return { t, d: z - v.z };
  };
  const neuf = essai(false), use = essai(true); assert.ok(use.t > neuf.t * 1.15 && use.t < neuf.t * 2, `0-90 : ${neuf.t} → ${use.t}`); assert.ok(use.d > neuf.d * 1.1, `freinage : ${neuf.d} → ${use.d}`);
});
test("carnet : gardé avec le garage, payé à l'entretien, lu sans erreur dans une ancienne sauvegarde", () => {
  const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  m.set("b3d.garage.v1", JSON.stringify({ credits: 1000, preparations: {}, possedes: ["voiture:gti"] }));
  const g = new GestionnaireGarage(s); const c = g.carnet("voiture", "gti"); assert.equal(c.km, 0);
  rouler(c, 500_000, "voiture", 100, CALME); g.garderCarnets(); assert.ok(Math.abs(new GestionnaireGarage(s).carnet("voiture", "gti").km - 50_000) < 1e-3);
  const prix = coutEntretien("pneus", 30_000); assert.ok(g.entretenir("voiture", "gti", "pneus", prix).ok); assert.equal(g.credits, 1000 - prix); assert.equal(c.use.pneus, 0); assert.ok(c.use.freins > 0);
  assert.equal(g.entretenir("voiture", "gti", "freins", 1e6).ok, false);
  assert.deepEqual(lireCarnet({ km: "x", use: { pneus: NaN, freins: 9 } }).use, { revision: 0, pneus: 0, freins: 3, suspension: 0, transmission: 0 }); assert.equal(decote(carnetNeuf()), 1);
});
test("défi d'éco-conduite : sobre, bonus versé ; gourmand, aucun malus ; gardé dans la sauvegarde", () => {
  const relais = [{ id: "a", nom: "A", x: 0, z: 0, cap: 0, difficulte: 1 }, { id: "b", nom: "B", x: 3000, z: 0, cap: 0, difficulte: 1 }];
  const course = (l100: number) => {
    const g = new GestionnaireLivraisons(); g.definirRelais(relais as never); let m = g.offres.find((o) => o.eco);
    for (let i = 0; !m && i < 50; i++) { g.rafraichirOffres(); m = g.offres.find((o) => o.eco); }
    assert.ok(m?.eco); assert.ok(g.accepter(m.id, { emplacements: 99, poidsMaxKg: 9999, tailleMax: "XL", passagers: 4 } as never).ok);
    g.mettreAJour(m.depart.x, m.depart.z, 0, 0.1); g.consommer((l100 * 3.5) / 100, 3500);
    const h = new GestionnaireLivraisons(); h.definirRelais(relais as never); h.restaurer(JSON.parse(JSON.stringify(g.exporter()))); assert.deepEqual(h.actives[0].eco, g.actives[0].eco);
    const f = g.mettreAJour(m.arrivee.x, m.arrivee.z, 0, 0.1).find((e) => e.type === "livree"); assert.ok(f?.type === "livree"); return { f, base: m.recompenseBase };
  };
  const bon = course(3), rate = course(20); assert.equal(bon.f.bonusEco, Math.round(bon.base * BONUS_ECO)); assert.equal(rate.f.bonusEco, 0); assert.ok(rate.f.gain >= rate.base);
});

test("conduite sportive et dérapages : l'usure suit la façon de conduire", () => {
  const a = carnetNeuf(), b = carnetNeuf(); rouler(a, 1e6, "voiture", 1, CALME); rouler(b, 1e6, "voiture", 1, { frein: 0.5, regime: 0.9, glisse: 0.7, secousses: 0.1 });
  for (const [k, n] of [["pneus", 4], ["freins", 2.5], ["revision", 2], ["transmission", 1.6]] as const) assert.ok(b.use[k] > a.use[k] * n, `${k} : ×${(b.use[k] / a.use[k]).toFixed(1)}`);
  assert.equal(frottement(30, 0.6, [30.5, 30.8]), 0, "virage ou accélération propres"); assert.equal(frottement(2.8, 0.9, [2.8]), 0, "demi-tour au pas"); assert.ok(frottement(20, 9, [20]) > 5, "travers"); assert.ok(frottement(25, 0, [0]) > 18, "roues bloquées"); assert.ok(frottement(0, 0, [15]) > 13, "burn");
  const d = carnetNeuf(); deraper(d, 1000, "voiture", 1); assert.ok(d.use.pneus > 0.008 && d.use.pneus < 0.05, `${d.use.pneus}`); assert.ok(d.use.transmission > 0 && d.use.transmission < d.use.pneus / 5);
  const e = carnetNeuf(); deraper(e, 1000, "voiture", 0); assert.equal(e.use.pneus, 0);
});

test("compteur et usure avancent ensemble : même usure au même kilométrage affiché, à toutes les échelles", () => {
  for (const { fois } of Object.values(ECHELLES)) { if (!fois) continue; const a = carnetNeuf(), b = carnetNeuf(); rouler(a, 1e6, "voiture", 1, DUR); rouler(b, 1e6 / fois, "voiture", fois, DUR); assert.ok(Math.abs(a.km - b.km) < 1e-6); for (const k of LISTE_ORGANES) assert.ok(Math.abs(a.use[k] - b.use[k]) < 1e-9, `${k} ×${fois}`); }
});
test("échelle d'usure : les anciens réglages retombent sur le plus proche", () => {
  assert.deepEqual(["aucun", "x1", "x2", "x3", "x5", "x10", "x100", "x1000", "toString", undefined].map(lireEchelle), ["aucun", "x1", "x1", "x1", "x10", "x10", "x100", "x500", "x1", "x1"]);
});

test("hybrides et électriques : la récupération épargne les plaquettes au quotidien, pas dans un freinage appuyé", () => {
  const douce = auxPlaquettes(1.5, 14, 1500, 50, 0.6), forte = auxPlaquettes(8, 25, 1500, 50, 0.6); assert.equal(douce, 0, "un feu qui passe au rouge"); assert.ok(forte > 6, `${forte}`);
  assert.ok(auxPlaquettes(1.5, 14, 1500, 50, 1) > 1.4, "batterie pleine : les disques travaillent"); assert.ok(auxPlaquettes(1.5, 1, 1500, 50, 0.6) > 1.4, "derniers mètres"); assert.ok(auxPlaquettes(2.5, 35, 1500, 30, 0.6) > auxPlaquettes(2.5, 15, 1500, 30, 0.6), "à haute vitesse, la batterie n'encaisse pas tout");
  const use = (recupere: boolean, frein: number) => { const c = carnetNeuf(), i = Object.fromEntries(Object.entries(ORGANES).map(([k, o]) => [k, o.voiture * (recupere && k === "freins" ? RECUPERATION.duree : 1)])) as never; rouler(c, 1e6, "voiture", 1, { ...CALME, recupere, frein }, 1, i); return c.use.freins; };
  assert.ok(use(true, 0) < use(false, 1.5 / 9) / 4, "quotidien"); assert.ok(use(true, 0.7) > use(false, 0.7) * 0.85, "conduite brutale : comme les autres");
});
