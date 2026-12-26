import assert from "node:assert/strict";
import { test } from "node:test";
import { creerDegats } from "../src/degats.ts";
import { PrimesFigures } from "../src/figures.ts";
import { ECART_FROLEMENT, Frolements } from "../src/frolements.ts";
import { factureReparation } from "../src/garage.ts";
import { emportVehicule, estTaxi, GestionnaireLivraisons, type PointRelais } from "../src/livraisons.ts";

const RELAIS: PointRelais[] = [
  { id: "a", nom: "A", zone: "Ville", x: 0, z: 0, cap: 0, difficulte: 1 },
  { id: "b", nom: "B", zone: "Port", x: 1000, z: 0, cap: 0, difficulte: 1.2 },
  { id: "c", nom: "C", zone: "Col", x: 0, z: -1500, cap: 0, difficulte: 1.4 },
];
const auto = emportVehicule("voiture", "berline_l6", 0), moto = emportVehicule("moto", "roadster", 0);
function charger() { const g = new GestionnaireLivraisons(5); g.definirRelais(RELAIS); return g; }

test("taxi : une course de bout en bout, une seule à la fois, un client seul toujours proposé à moto", () => {
  const g = charger();
  assert.ok(g.taxis.length >= 2 && g.taxis.every(estTaxi));
  assert.ok(g.taxis.some((m) => m.passagers <= moto.passagers), "rien pour une moto");
  const [m, autre] = g.taxis;
  assert.equal(g.accepter(m.id, auto).ok, true);
  assert.equal(g.accepter(autre.id, auto).ok, false);
  assert.equal(g.mettreAJour(m.depart.x, m.depart.z, 10, 0.1).length, 0, "embarqué en roulant");
  assert.equal(g.mettreAJour(m.depart.x, m.depart.z, 0, 0.1)[0].type, "prise");
  assert.ok(g.aBord && g.masseTotaleEnCours() >= 75 * m.passagers);
  const fin = g.mettreAJour(m.arrivee.x, m.arrivee.z, 0, 0.1)[0];
  assert.ok(fin.type === "livree" && fin.gain > 0);
  assert.equal(g.aBord, false);
});

test("taxi : une conduite brusque coûte du confort et de l'argent, une conduite souple non", () => {
  const course = (acc: number) => {
    const g = charger(), m = g.taxis[0];
    g.accepter(m.id, auto); g.mettreAJour(m.depart.x, m.depart.z, 0, 0.1);
    for (let i = 0; i < 100; i++) g.ressentir(acc, 0.1);
    const e = g.mettreAJour(m.arrivee.x, m.arrivee.z, 0, 0.1)[0];
    assert.ok(e.type === "livree");
    return { confort: m.integrite, gain: e.gain };
  };
  const doux = course(3), brusque = course(8);
  assert.equal(doux.confort, 100);
  assert.ok(brusque.confort < 40 && brusque.gain < doux.gain);
});

test("missions : elles survivent à un rechargement, et une sauvegarde abîmée ne casse rien", () => {
  const g = charger(), m = g.taxis[0];
  g.accepter(m.id, auto); g.mettreAJour(m.depart.x, m.depart.z, 0, 0.1);
  const h = charger();
  h.restaurer(JSON.parse(JSON.stringify(g.exporter())));
  assert.equal(h.actives.length, 1);
  assert.equal(h.actives[0].arrivee.id, m.arrivee.id);
  assert.equal(h.aBord, true);
  for (const x of [null, 3, "x", [null, 4, {}, { depart: "a" }, { ...g.exporter()[0], recompenseBase: "beaucoup" }, { ...g.exporter()[0], arrivee: "zzz" }]]) {
    const k = charger(); k.restaurer(x); assert.equal(k.actives.length, 0);
  }
});

test("facture : nulle si intact, croissante avec les dégâts, détaillée par organe", () => {
  const d = creerDegats();
  assert.equal(factureReparation(d, "voiture").total, 0);
  let avant = 0;
  for (const t of [0.1, 0.3, 0.6, 1]) { d.total = t; const f = factureReparation(d, "voiture").total; assert.ok(f > avant); avant = f; }
  d.moteurCasse = true;
  const f = factureReparation(d, "voiture");
  assert.equal(f.total, avant + 900);
  assert.ok(f.lignes.some((l) => l.nom === "moteur"));
  assert.equal(f.total, f.lignes.reduce((s, l) => s + l.cout, 0));
});

/** Le joueur croise une voiture à `ecart` mètres. */
function croiser(ecart: number, vitesse = 25, f = new Frolements(), o: any = usager(), t0 = 0, touche = false) {
  const v: any = { x: 0, z: 30, cap: 0, u: vitesse, v: 0, vitesse, chute: false, gabarit: { demiLargeur: 0.9, demiLongueur: 2.1 } };
  o.x = 1.8 + ecart;
  let gain = 0;
  for (let t = 0; v.z > -30; t += 1 / 60) {
    v.z -= vitesse / 60;
    if (touche && Math.abs(v.z) < 1) f.choc();
    gain += f.suivre(v, [o], t0 + t)?.gain ?? 0;
  }
  return gain;
}
const usager = () => ({ x: 0, z: 0, cap: 0, vx: 0, vz: 0, dl: 0.9, dL: 2.2, libre: 0 });

test("frôlement : payé si proche, rapide et sans contact ; plus près rapporte plus", () => {
  assert.ok(croiser(0.2) > croiser(1) && croiser(1) > 0);
  assert.equal(croiser(ECART_FROLEMENT + 0.2), 0);
  assert.equal(croiser(0.3, 9), 0, "trop lent");
  assert.equal(croiser(0.3, 25, undefined, undefined, 0, true), 0, "contact payé");
  const f = new Frolements(), o = usager();
  assert.ok(croiser(0.3, 25, f, o, 0) > 0);
  assert.equal(croiser(0.3, 25, f, o, 4), 0, "même voiture repayée aussitôt");
  assert.ok(croiser(0.3, 25, f, usager(), 5) > croiser(0.3), "la série doit payer davantage");
});

test("primes de figures : pas deux fois la même en moins de 30 s", () => {
  const p = new PrimesFigures();
  assert.ok(p.prime("Wheeling : 2 s", 0) > 0);
  assert.equal(p.prime("Wheeling : 3 s", 12), 0);
  assert.ok(p.prime("Burn", 12) > 0);
  assert.ok(p.prime("Wheeling : 1 s", 31) > 0);
});
