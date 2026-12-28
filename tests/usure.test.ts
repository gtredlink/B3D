import assert from "node:assert/strict";
import { test } from "node:test";
import { carnetNeuf, coutEntretien, decote, effets, ENTRETIEN_NEUF, kmRestants, lireCarnet, LISTE_ORGANES, deraper, frottement, rouler } from "../src/usure.ts";
import { BONUS_ECO, GestionnaireLivraisons } from "../src/livraisons.ts";
import { GestionnaireGarage } from "../src/garage.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { voitureParId } from "../src/voitures.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";

const CALME = { frein: 0.1, regime: 0.5, glisse: 0.05, secousses: 0.05 }, DUR = { frein: 0.6, regime: 0.95, glisse: 0.8, secousses: 0.6 };
test("entretien : échéances réelles, facteur d'échelle, aucune pénalité avant l'échéance", () => {
  const a = carnetNeuf(); rouler(a, 10_000_000, "voiture", 1, CALME);
  assert.ok(Math.abs(a.km - 10_000) < 1 && a.use.revision > 0.5 && a.use.revision < 0.8); assert.deepEqual(effets(a), ENTRETIEN_NEUF);
  const b = carnetNeuf(); rouler(b, 100_000, "voiture", 100, CALME); assert.ok(Math.abs(b.use.pneus - a.use.pneus) < 1e-9 && Math.abs(b.km - 100) < 1e-9);
  const d = carnetNeuf(); rouler(d, 100_000, "voiture", 100, DUR); for (const k of LISTE_ORGANES) assert.ok(d.use[k] > b.use[k], k);
  const n = carnetNeuf(); rouler(n, 1e9, "moto", 0, DUR); assert.deepEqual(effets(n), ENTRETIEN_NEUF); assert.equal(kmRestants(n, "pneus", "moto", 0), Infinity);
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
  rouler(c, 500_000, "voiture", 100, CALME); g.garderCarnets(); assert.ok(Math.abs(new GestionnaireGarage(s).carnet("voiture", "gti").km - 500) < 1e-6);
  const prix = coutEntretien("pneus", 30_000); assert.ok(g.entretenir("voiture", "gti", "pneus", prix).ok); assert.equal(g.credits, 1000 - prix); assert.equal(c.use.pneus, 0); assert.ok(c.use.freins > 0);
  assert.equal(g.entretenir("voiture", "gti", "freins", 1e6).ok, false);
  assert.deepEqual(lireCarnet({ km: "x", use: { pneus: NaN, freins: 9 } }).use, { revision: 0, pneus: 0, freins: 3, suspension: 0, transmission: 0 }); assert.equal(decote(carnetNeuf(), 100), 1);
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
