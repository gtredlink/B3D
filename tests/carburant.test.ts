import assert from "node:assert/strict";
import { test } from "node:test";
import { ROADSTER } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { obstaclesStation, ravitailler, type Station } from "../src/stations.ts";
import { COUPE } from "../src/voitures.ts";

const plat = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });

test("consommation : baisse plus vite plein gaz qu'au ralenti et allège le véhicule", () => {
  const m1 = new Moto(ROADSTER), m2 = new Moto(ROADSTER);
  m1.placer(0, 0, 0, plat, 20);
  m2.placer(0, 0, 0, plat, 20);
  const massePleine = m1.masse;
  for (let i = 0; i < 4000; i++) {
    m1.pas({ ...COMMANDES_NEUTRES, gaz: 0 }, plat);
    m2.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, plat);
  }
  assert.ok(m2.carburant < m1.carburant, "plein gaz consomme davantage");
  assert.ok(m2.carburant < ROADSTER.reservoir);
  assert.ok(m2.masse < massePleine, "la masse diminue avec le carburant consommé");
  assert.ok(m2.consoInst > 2 && m2.consoInst < 45, `conso instantanée réaliste : ${m2.consoInst}`);

  const v = new Voiture(COUPE);
  v.placer(0, 0, 0, plat, 0);
  const initV = v.carburant;
  for (let i = 0; i < 4000; i++) v.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, plat);
  assert.ok(v.carburant < initV);
  assert.ok(v.masse < COUPE.masse + COUPE.pilote);
});

test("panne sèche : coupe le moteur mais laisse rouler sur l'élan", () => {
  const m = new Moto(ROADSTER);
  m.placer(0, 0, 0, plat, 20);
  m.carburant = 0;
  assert.equal(m.panneSeche, true);
  const v0 = m.vitesse;
  for (let i = 0; i < 2000; i++) m.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, plat);
  assert.ok(m.vitesse < v0 - 1, `la moto ralentit sans carburant : ${m.vitesse} vs ${v0}`);
  assert.equal(m.chute, false);
});

test("ravitaillement : remplit à l'arrêt dans la zone, ignore si le véhicule roule vite", () => {
  const station: Station = { id: "s1", nom: "Test", x: 0, z: 0, cap: 0, prixEssence: 1.9 };
  const m = new Moto(ROADSTER);
  m.placer(0, 0, 0, plat, 10);
  m.carburant = 5;
  const roulant = ravitailler(m, [station], 0.5);
  assert.equal(roulant.enZone, true);
  assert.equal(roulant.enCours, false);
  assert.equal(m.carburant, 5);

  m.placer(0, 0, 0, plat, 0);
  let cout = 0;
  for (let i = 0; i < 100; i++) {
    const r = ravitailler(m, [station], 0.1);
    cout += r.coutAjoute;
    if (r.pleinFait) break;
  }
  assert.ok(Math.abs(m.carburant - ROADSTER.reservoir) < 0.1, `carburant=${m.carburant}`);
  assert.ok(cout > 18 && cout < 20, `coût ≈ 10 L × 1,90 $ : ${cout}`);
  assert.ok(obstaclesStation(station).length >= 3);
});
