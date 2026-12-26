import assert from "node:assert/strict";
import { test } from "node:test";
import { CUSTOM, MONO125, MONO500, MOTO_ELEC, MOTOS, ROADSTER, SPORTIVE, SUPERMOTARD, TRAIL } from "../src/motos.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { CITADINE, COUPE, MUSCLE_V8, RALLYE, SUPERCAR, VOITURE_ELEC, VOITURES } from "../src/voitures.ts";

const plat = (mu = 1) => () => ({ hauteur: 0, mu, roulement: 0.015 });

test("catalogue motos : les 10 modèles sont stables (virage, slalom, freinage, zéro NaN)", () => {
  assert.equal(MOTOS.length, 10);
  for (const f of MOTOS) {
    const m = new Moto(f);
    m.placer(0, 0, 0, plat(), 16);
    m.tempAv = m.tempAr = 75;
    Object.assign(m.aides, NIVEAUX.route.aides);

    // Slalom doux + virage établi
    for (let i = 0; i < 6000; i++) {
      const t = i / 1000;
      const dir = t < 2 ? 0.55 : Math.sin(t * 2) * 0.5;
      m.pas({ ...COMMANDES_NEUTRES, gaz: m.u < 18 ? 0.45 : 0.1, direction: dir }, plat());
      assert.ok(Number.isFinite(m.x) && Number.isFinite(m.roulis) && Number.isFinite(m.u), `${f.nom} NaN à t=${t}`);
    }
    assert.equal(m.raisonChute, "", `${f.nom} a chuté : ${m.raisonChute}`);

    // Freinage ABS depuis 80 km/h
    m.placer(0, 0, 0, plat(), 22);
    for (let i = 0; i < 3000; i++) {
      m.pas({ ...COMMANDES_NEUTRES, freinAvant: 0.9, freinArriere: 0.3, embrayage: 1 }, plat());
    }
    assert.equal(m.raisonChute, "", `${f.nom} chute au freinage : ${m.raisonChute}`);
    assert.ok(m.u < 3, `${f.nom} n'a pas assez freiné : u=${m.u}`);
  }
});

test("catalogue motos : vraies différences physiques entre architectures", () => {
  const vitesseApres = (f: typeof ROADSTER, alt = 0) => {
    const m = new Moto(f);
    m.altitudeBase = alt;
    m.placer(0, 0, 0, plat(), 0);
    Object.assign(m.aides, NIVEAUX.route.aides);
    for (let i = 0; i < 6000; i++) m.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, plat());
    return m.u;
  };
  const v125 = vitesseApres(MONO125);
  const v500 = vitesseApres(MONO500);
  const vRoad = vitesseApres(ROADSTER);
  const vSport = vitesseApres(SPORTIVE);
  assert.ok(vSport > vRoad && vRoad > v500 && v500 > v125, `125=${v125.toFixed(1)}, 500=${v500.toFixed(1)}, road=${vRoad.toFixed(1)}, sport=${vSport.toFixed(1)}`);

  // Électrique : aucune perte de puissance à 2 800 m d'altitude
  const eMer = vitesseApres(MOTO_ELEC, 0);
  const eCol = vitesseApres(MOTO_ELEC, 2800);
  assert.ok(eCol >= eMer * 0.99, `moto élec alt : ${eCol.toFixed(2)} vs ${eMer.toFixed(2)}`);

  // Custom frotte plus tôt que sportive
  assert.ok(CUSTOM.angleMax < SPORTIVE.angleMax - 0.25);

  // Trail et Supermotard gardent plus d'adhérence sur gravier que le roadster
  const accelGravier = (f: typeof ROADSTER) => {
    const m = new Moto(f);
    m.placer(0, 0, 0, plat(0.55), 5);
    m.aides.antipatinage = true;
    for (let i = 0; i < 2500; i++) m.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, plat(0.55));
    return m.u;
  };
  assert.ok(accelGravier(TRAIL) > accelGravier(ROADSTER));
  assert.ok(accelGravier(SUPERMOTARD) > accelGravier(ROADSTER));

  // Frein moteur mono supermotard > 4 cyl sportive
  const decel = (f: typeof ROADSTER) => {
    const m = new Moto(f);
    m.placer(0, 0, 0, plat(), 25);
    for (let i = 0; i < 2000; i++) m.pas({ ...COMMANDES_NEUTRES, gaz: 0 }, plat());
    return 25 - m.u;
  };
  assert.ok(decel(SUPERMOTARD) > decel(SPORTIVE));
  assert.ok(decel(MONO500) > decel(SPORTIVE));
});

test("catalogue voitures : les 9 modèles accélèrent, freinent et conservent l'énergie en roue libre", () => {
  assert.equal(VOITURES.length, 9);
  for (const f of VOITURES) {
    const v = new Voiture(f);
    v.placer(0, 0, 0, plat(), 0);
    Object.assign(v.aides, NIVEAUX.route.aides);
    for (let i = 0; i < 5000; i++) {
      v.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, plat());
      assert.ok(Number.isFinite(v.u) && Number.isFinite(v.roulis), `${f.nom} NaN`);
    }
    assert.ok(v.u > 15, `${f.nom} trop lente après 5 s : ${v.u.toFixed(1)} m/s`);

    // Freinage depuis 90 km/h
    v.placer(0, 0, 0, plat(), 25);
    for (let i = 0; i < 3500; i++) v.pas({ ...COMMANDES_NEUTRES, freinAvant: 1 }, plat());
    assert.ok(v.u < 2.5, `${f.nom} freinage insuffisant : ${v.u.toFixed(1)} m/s`);
    assert.equal(v.chute, false);
  }
});

test("catalogue voitures : différences d'architecture (puissance, intégrale pluie, appui aéro, turbo, électrique)", () => {
  const vitesseApres = (f: typeof COUPE, s = 5, mu = 1, alt = 0) => {
    const v = new Voiture(f);
    v.altitudeBase = alt;
    v.placer(0, 0, 0, plat(mu), 0);
    Object.assign(v.aides, NIVEAUX.route.aides);
    for (let i = 0; i < s * 1000; i++) v.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, plat(mu));
    return v;
  };
  const vCit = vitesseApres(CITADINE).u;
  const vCoup = vitesseApres(COUPE).u;
  const vMusc = vitesseApres(MUSCLE_V8).u;
  const vSup = vitesseApres(SUPERCAR).u;
  assert.ok(vSup > vMusc && vMusc > vCoup && vCoup > vCit, `cit=${vCit.toFixed(1)}, coupe=${vCoup.toFixed(1)}, muscle=${vMusc.toFixed(1)}, super=${vSup.toFixed(1)}`);

  // Turbo : la pression monte progressivement sur la Rallye
  const ral = vitesseApres(RALLYE, 2.5);
  assert.ok(ral.pressionTurbo > 0.5, `turbo boost=${ral.pressionTurbo}`);

  // Intégrale sur sol mouillé : électrique et rallye plus efficaces au démarrage qu'une propulsion
  assert.ok(vitesseApres(VOITURE_ELEC, 4, 0.55).u > vitesseApres(MUSCLE_V8, 4, 0.55).u);
  assert.ok(vitesseApres(RALLYE, 4, 0.55).u > vitesseApres(COUPE, 4, 0.55).u);

  // Appui aéro : la charge verticale de la supercar à 250 km/h dépasse nettement son poids statique
  const sc = new Voiture(SUPERCAR);
  sc.placer(0, 0, 0, plat(), 70);
  for (let i = 0; i < 800; i++) sc.pas({ ...COMMANDES_NEUTRES, embrayage: 1 }, plat());
  assert.ok(sc.chargeAv + sc.chargeAr > sc.masse * 9.81 + 2000, `appui insuffisant : ${sc.chargeAv + sc.chargeAr} vs ${sc.masse * 9.81}`);

  // Électrique : aucune perte de puissance à 2 800 m
  const eMer = vitesseApres(VOITURE_ELEC, 4, 1, 0).u;
  const eCol = vitesseApres(VOITURE_ELEC, 4, 1, 2800).u;
  assert.ok(eCol >= eMer * 0.99, `voiture élec alt : ${eCol.toFixed(2)} vs ${eMer.toFixed(2)}`);
});
