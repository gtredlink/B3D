// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { motoParId, ROADSTER } from "../src/motos.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { obstaclesStation, placeBoutique, placeTotem, ravitailler, type Station } from "../src/stations.ts";
import { COUPE, VOITURES, voitureParId } from "../src/voitures.ts";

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
  assert.ok(cout > 18 && cout < 20, `coût ≈ 10 L × 1,90 € : ${cout}`);
  assert.ok(obstaclesStation(station).length >= 3);
});

/** Consommation (L ou kWh aux 100 km) tenue à vitesse constante sur le plat, boîte automatique. */
function stabilisee(v: Moto | Voiture, kmh: number): number {
  const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.012 });
  Object.assign(v.aides, NIVEAUX.route.aides); v.placer(0, 0, 0, sol, kmh / 3.6);
  let integrale = 0.1, c0 = 0, z0 = 0;
  for (let i = 0; i < 17000; i++) { // l'allure met une dizaine de secondes à se poser
    const e = kmh / 3.6 - v.vitesse; integrale = Math.max(0, Math.min(1, integrale + e * 0.0004));
    v.pas({ ...COMMANDES_NEUTRES, gaz: Math.max(0, Math.min(1, e * 0.4 + integrale)) }, sol);
    if (i === 13000) { c0 = v.carburant; z0 = v.z; }
  }
  return ((c0 - v.carburant) / Math.abs(v.z - z0)) * 1e5;
}

test("consommation : chaque véhicule boit selon sa cylindrée, son poids et son allure", () => {
  // [véhicule, 90 km/h, 130 km/h] : fourchettes larges autour des relevés courants
  const voitures: [string, [number, number], [number, number]][] = [["citadine", [3.8, 5.5], [5.8, 8]], ["mistral", [4.7, 6.3], [6.2, 7.9]], ["gti7", [5, 7.5], [7, 9.5]], ["taxi_diesel", [3.6, 5.2], [5, 7]],
    ["muscle_v8", [7.8, 14], [10.5, 16]], ["bronco68", [12, 23], [16, 28]], ["electrique", [11, 17], [17, 24]]];
  for (const [id, a, b] of voitures) for (const [k, [min, max]] of [[90, a], [130, b]] as const) {
    const c = stabilisee(new Voiture(voitureParId(id)), k); assert.ok(c > min && c < max, `${id} à ${k} km/h : ${c.toFixed(1)}`);
  }
  for (const [id, min, max] of [["mono125", 1.6, 3], ["mesange_mt", 2.8, 4.6], ["sportive", 4.1, 6.5], ["martinet125", 3.6, 6.5]] as const) {
    const c = stabilisee(new Moto(motoParId(id)), 90); assert.ok(c > min && c < max, `${id} à 90 km/h : ${c.toFixed(1)}`);
  }
});

test("consommation : au ralenti le gros V8 boit bien plus, et lever le pied coupe l'injection", () => {
  const ralenti = (id: string) => { const v = new Voiture(voitureParId(id)); v.placer(0, 0, 0, plat, 0); for (let i = 0; i < 4000; i++) v.pas({ ...COMMANDES_NEUTRES }, plat); return v.consoHeure; };
  const petit = ralenti("citadine"), gros = ralenti("muscle_v8");
  assert.ok(petit > 0.3 && petit < 0.7 && gros > 1.3 && gros < 2.6, `ralenti : ${petit.toFixed(2)} et ${gros.toFixed(2)} L/h`);
  const leve = (id: string) => { const v = new Voiture(voitureParId(id)); Object.assign(v.aides, NIVEAUX.route.aides); v.placer(0, 0, 0, plat, 30); for (let i = 0; i < 2500; i++) v.pas({ ...COMMANDES_NEUTRES }, plat); return v.consoInst; };
  assert.ok(leve("gti7") < 0.2, "injection coupée au lever de pied");
  assert.ok(leve("bronco68") > 1, "un carburateur continue de débiter");
});

test("turbo : la pression reste basse à allure stabilisée et monte à fond en appuyant", () => {
  const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.012 }), rates: string[] = [];
  for (const f of VOITURES.filter((x) => x.turbo)) {
    const v = new Voiture(f); Object.assign(v.aides, NIVEAUX.route.aides); v.placer(0, 0, 0, sol, 25); let I = 0.1; if (v.energie?.options.sources) v.energie.source = "hv"; // rechargeable : moteur thermique en service
    for (let i = 0; i < 7000; i++) { const e = 25 - v.u; I = Math.max(0, Math.min(1, I + e * 0.0004)); v.pas({ ...COMMANDES_NEUTRES, gaz: Math.max(0, Math.min(1, e * 0.4 + I)) }, sol); }
    const calme = v.pressionTurbo; let fond = 0; for (let i = 0; i < 4000; i++) { v.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, sol); fond = Math.max(fond, v.pressionTurbo); }
    if (calme > (f.bus ? 1 : f.masse > 3600 ? 0.8 : f.id === "puce" || f.id === "tarn7_10a" || f.typeSon === "diesel" ? 0.5 : 0.25) || fond < 0.9) rates.push(`${f.id} : ${calme.toFixed(2)} à 90 km/h, ${fond.toFixed(2)} à fond`);
  }
  assert.deepEqual(rates, []);
});

test("station : totem des prix dégagé de l'auvent et de la chaussée, boutique hors de la voie", () => {
  for (const bord of [-7.5, 7.5, -4.2, 4.2, undefined]) {
    const s: Station = { id: "t", nom: "t", x: 0, z: 0, cap: 0, bord }, t = placeTotem(s), b = placeBoutique(s);
    assert.ok(Math.abs(t.lo) > 5.4 + 0.9, "le totem est sous l'auvent ou contre un pilier");
    assert.ok(Math.abs(t.la) - 0.75 > 1.6, "le totem gêne la voie d'arrêt");
    if (bord === undefined) { assert.equal(b, null); continue; }
    assert.ok(Math.abs(t.la) + 0.75 <= Math.abs(bord) + 0.01, "le totem mord sur la chaussée");
    assert.equal(Math.sign(t.la), Math.sign(bord)); assert.equal(Math.sign(b!.la), -Math.sign(bord)); assert.ok(Math.abs(b!.la) - b!.dl > 4.5, "la boutique est sous l'auvent");
    // Des deux sens de la route, aucun pilier entre l'œil du conducteur et le milieu du totem.
    for (const lo of [-60, -30, 30, 60]) for (const la of [bord * 1.3, bord * 1.9]) for (const pl of [-4.2, 4.2]) for (const pa of [-3.1, 3.2]) { const k = (pl - lo) / (t.lo - lo); if (k > 0 && k < 1) assert.ok(Math.abs(la + (t.la - la) * k - pa) > 0.3, `pilier devant le totem (${bord}, ${lo}, ${la.toFixed(1)})`); }
  }
});
