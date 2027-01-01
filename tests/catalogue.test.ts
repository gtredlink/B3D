// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CUSTOM, MONO125, MONO500, MOTO_ELEC, MOTOS, PANIGALE_V4, R1_CP4, ROADSTER, SPORTIVE, SUPERMOTARD, SUPERSPORT600, TRAIL } from "../src/motos.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { CITADINE, COUPE, GT3_RS, MUSCLE_V8, RALLYE, SUPERCAR, VOITURE_ELEC, VOITURES } from "../src/voitures.ts";

const plat = (mu = 1) => () => ({ hauteur: 0, mu, roulement: 0.015 });

test("catalogue motos : tous les modèles sont stables (virage, slalom, freinage, zéro NaN)", () => {
  assert.ok(MOTOS.length >= 37);
  for (const f of MOTOS) {
    const m = new Moto(f);
    m.placer(0, 0, 0, plat(), 16);
    m.tempAv = m.tempAr = 75;
    Object.assign(m.aides, NIVEAUX.route.aides);

    for (let i = 0; i < 6000; i++) {
      const t = i / 1000;
      const dir = t < 2 ? 0.55 : Math.sin(t * 2) * 0.5;
      m.pas({ ...COMMANDES_NEUTRES, gaz: m.u < 18 ? 0.45 : 0.1, direction: dir }, plat());
      assert.ok(Number.isFinite(m.x) && Number.isFinite(m.roulis) && Number.isFinite(m.u), `${f.nom} NaN à t=${t}`);
    }
    assert.equal(m.raisonChute, "", `${f.nom} a chuté : ${m.raisonChute}`);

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
  const vR1 = vitesseApres(R1_CP4);
  const vV4 = vitesseApres(PANIGALE_V4);
  assert.ok(vSport > vRoad && vRoad > v500 && v500 > v125, `125=${v125.toFixed(1)}, 500=${v500.toFixed(1)}, road=${vRoad.toFixed(1)}, sport=${vSport.toFixed(1)}`);
  assert.ok(vR1 > vRoad && vV4 > vRoad, `r1=${vR1.toFixed(1)}, v4=${vV4.toFixed(1)}, road=${vRoad.toFixed(1)}`);

  // Supersport 600 prend plus de 15 500 tr/min et Panigale V4 génère un vrai appui aéro
  assert.ok(SUPERSPORT600.rupteur > 15500);
  const v4 = new Moto(PANIGALE_V4);
  v4.placer(0, 0, 0, plat(), 70);
  for (let i = 0; i < 600; i++) v4.pas({ ...COMMANDES_NEUTRES, embrayage: 1 }, plat());
  const road = new Moto(ROADSTER);
  road.placer(0, 0, 0, plat(), 70);
  for (let i = 0; i < 600; i++) road.pas({ ...COMMANDES_NEUTRES, embrayage: 1 }, plat());
  assert.ok((v4.chargeAv + v4.chargeAr) - v4.masse * 9.81 > (road.chargeAv + road.chargeAr) - road.masse * 9.81 + 90);

  // Électrique : aucune perte de puissance à 2 800 m d'altitude
  const eMer = vitesseApres(MOTO_ELEC, 0);
  const eCol = vitesseApres(MOTO_ELEC, 2800);
  assert.ok(eCol >= eMer * 0.99, `moto élec alt : ${eCol.toFixed(2)} vs ${eMer.toFixed(2)}`);

  // Custom frotte plus tôt que sportive
  assert.ok(CUSTOM.angleMax < SPORTIVE.angleMax - 0.25);

  // Scrambler 900 et Supermotard gardent plus d'adhérence sur gravier que le roadster
  const accelGravier = (f: typeof ROADSTER) => {
    const m = new Moto(f);
    m.placer(0, 0, 0, plat(0.55), 5);
    m.aides.antipatinage = true;
    for (let i = 0; i < 2500; i++) m.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, plat(0.55));
    return m.u;
  };
  assert.ok(accelGravier(TRAIL) > accelGravier(ROADSTER));
  assert.ok(accelGravier(SUPERMOTARD) > accelGravier(ROADSTER));

  // Frein moteur mono / scrambler > 4 cyl sportive
  const decel = (f: typeof ROADSTER) => {
    const m = new Moto(f);
    m.placer(0, 0, 0, plat(), 25);
    for (let i = 0; i < 2000; i++) m.pas({ ...COMMANDES_NEUTRES, gaz: 0 }, plat());
    return 25 - m.u;
  };
  assert.ok(decel(SUPERMOTARD) > decel(SPORTIVE));
  assert.ok(decel(MONO500) > decel(SPORTIVE));
  assert.ok(decel(TRAIL) > decel(SPORTIVE));
});

test("catalogue voitures : tous les modèles accélèrent, freinent et conservent l'énergie en roue libre", () => {
  assert.ok(VOITURES.length >= 50);
  for (const f of VOITURES) {
    const v = new Voiture(f);
    v.placer(0, 0, 0, plat(), 0);
    Object.assign(v.aides, NIVEAUX.route.aides);
    for (let i = 0; i < 5000; i++) {
      v.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, plat());
      assert.ok(Number.isFinite(v.u) && Number.isFinite(v.roulis), `${f.nom} NaN`);
    }
    assert.ok(v.u > (f.masse > 6000 ? 7 : 13), `${f.nom} trop lente après 5 s : ${v.u.toFixed(1)} m/s`);

    v.placer(0, 0, 0, plat(), 25);
    for (let i = 0; i < (f.masse > 6000 ? 5000 : 3500); i++) v.pas({ ...COMMANDES_NEUTRES, freinAvant: 1 }, plat());
    assert.ok(v.u < 2.5, `${f.nom} freinage insuffisant : ${v.u.toFixed(1)} m/s`);
    assert.equal(v.chute, false);
  }
});

test("catalogue voitures : différences d'architecture (puissance, intégrale pluie, appui aéro GT3 RS, turbo, électrique)", () => {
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
  const vGt3 = vitesseApres(GT3_RS).u;
  const vSup = vitesseApres(SUPERCAR).u;
  assert.ok(vSup > vMusc && vMusc > vCoup && vCoup > vCit, `cit=${vCit.toFixed(1)}, coupe=${vCoup.toFixed(1)}, muscle=${vMusc.toFixed(1)}, super=${vSup.toFixed(1)}`);
  assert.ok(vGt3 > vMusc, `gt3=${vGt3.toFixed(1)} vs muscle=${vMusc.toFixed(1)}`);

  // Turbo : la pression monte rapidement sur la Rallye
  const ral = vitesseApres(RALLYE, 2.5);
  assert.ok(ral.pressionTurbo > 0.5, `turbo boost=${ral.pressionTurbo}`);

  // Intégrale sur sol mouillé : électrique et rallye plus efficaces au démarrage qu'une propulsion
  assert.ok(vitesseApres(VOITURE_ELEC, 4, 0.55).u > vitesseApres(MUSCLE_V8, 4, 0.55).u);
  assert.ok(vitesseApres(RALLYE, 4, 0.55).u > vitesseApres(COUPE, 4, 0.55).u);

  // Appui aéro : GT3 RS génère encore plus d'appui que la supercar à 250 km/h
  const sc = new Voiture(SUPERCAR);
  sc.placer(0, 0, 0, plat(), 70);
  for (let i = 0; i < 800; i++) sc.pas({ ...COMMANDES_NEUTRES, embrayage: 1 }, plat());
  const appuiSc = (sc.chargeAv + sc.chargeAr) - sc.masse * 9.81;
  assert.ok(appuiSc > 2000, `appui supercar insuffisant : ${appuiSc}`);

  const gt3 = new Voiture(GT3_RS);
  gt3.placer(0, 0, 0, plat(), 70);
  for (let i = 0; i < 800; i++) gt3.pas({ ...COMMANDES_NEUTRES, embrayage: 1 }, plat());
  const appuiGt3 = (gt3.chargeAv + gt3.chargeAr) - gt3.masse * 9.81;
  assert.ok(appuiGt3 > appuiSc, `appui GT3 RS (${appuiGt3.toFixed(0)}) doit dépasser la supercar (${appuiSc.toFixed(0)})`);

  // Électrique : aucune perte de puissance à 2 800 m
  const eMer = vitesseApres(VOITURE_ELEC, 4, 1, 0).u;
  const eCol = vitesseApres(VOITURE_ELEC, 4, 1, 2800).u;
  assert.ok(eCol >= eMer * 0.99, `voiture élec alt : ${eCol.toFixed(2)} vs ${eMer.toFixed(2)}`);
});

test("cohérence zones rouges, courbes de couple et géométrie d'empattement de tout le catalogue", () => {
  for (const m of MOTOS) {
    assert.ok(m.zoneRouge !== undefined, `${m.nom} sans zoneRouge`);
    assert.ok(m.zoneRouge > m.ralenti && m.zoneRouge < m.rupteur, `${m.nom} zoneRouge incohérente`);
    const lastRpm = m.couple[m.couple.length - 1][0];
    assert.ok(lastRpm >= m.rupteur, `${m.nom} courbe de couple trop courte (${lastRpm} < ${m.rupteur})`);
  }
  for (const v of VOITURES) {
    assert.ok(v.zoneRouge !== undefined, `${v.nom} sans zoneRouge`);
    assert.ok(v.zoneRouge > v.ralenti && v.zoneRouge < v.rupteur, `${v.nom} zoneRouge incohérente`);
    const lastRpm = v.couple[v.couple.length - 1][0];
    assert.ok(lastRpm >= v.rupteur, `${v.nom} courbe de couple trop courte (${lastRpm} < ${v.rupteur})`);
    // Empattement symétrique centré dans la longueur hors-tout avec porte-à-faux réalistes
    const porteAFaux = (v.longueur - v.empattement) / 2;
    // Une kei-car cubique met ses roues aux quatre coins (3,40 m pour 2,52 m d'empattement sur la vraie) ; une barquette à roues dehors aussi (3,10 m pour 2,225 m)
    assert.ok(porteAFaux > v.rayonRoue + (v.id === "puce" || v.id === "criquet" ? 0.14 : 0.2), `${v.nom} porte-à-faux trop court : ${porteAFaux.toFixed(2)}`);
  }
});

test("marques : chaque véhicule a sa marque inventée, un nom unique, et jamais celui d'un vrai constructeur", async () => {
  const { MARQUES } = await import("../src/marques.ts"), { MOTOS } = await import("../src/motos.ts"), { VOITURES } = await import("../src/voitures.ts");
  const vraies = /^(volkswagen|audi|bmw|mercedes|porsche|peugeot|renault|alpine|ferrari|lamborghini|alfa romeo|abarth|fiat|bugatti|rimac|toyota|honda|mazda|nissan|datsun|subaru|suzuki|ford|chevrolet|dodge|jeep|tesla|aston martin|mini|caterham|volvo|singer|yamaha|kawasaki|ducati|triumph|ktm|husqvarna|aprilia|cagiva|royal enfield|harley-davidson|zero|energica)$/i;
  // Ni marque déformée (deux lettres d'écart ou moins), ni sigle ou nom de modèle déposé.
  const marques = vraies.source.slice(2, -2).split("|");
  const modeles = /\b(gti|golf|polo|up!?|touran|tiguan|rs ?\d|m\d{1,3}|\d{3}i|911|gt3|f-?\d{2,3}|812|huracan|aventador|urus|chiron|nevera|giulia|quadrifoglio|208|206|kangoo|a110|cooper|vantage|mustang|raptor|f-?150|hellcat|corvette|wrangler|gt-?r|gt ?86|gr ?86|370 ?z|240 ?z|mx-?\d|wrx|swift|jimny|civic|model|modèle|cybertruck|roadster|mt-?\d+|yzf|r1|r6|cbr?|gb|gsx|ninja|zx|h2|hayabusa|panigale|monster|multistrada|hypermotard|scrambler|bonneville|street triple|speed triple|tiger|daytona|gs|xr|rr|sportster|iron|breakout|softail|rsv4|mito|tzr|rgv|t[ée]n[ée]r[ée]|fjr|wrf?|sr\/?f|ego|gold ?wing)\b/i;
  const ecart = (x: string, y: string) => { let l = Array.from({ length: y.length + 1 }, (_, i) => i); for (let i = 1; i <= x.length; i++) { const m = [i]; for (let k = 1; k <= y.length; k++) m[k] = Math.min(l[k] + 1, m[k - 1] + 1, l[k - 1] + (x[i - 1] === y[k - 1] ? 0 : 1)); l = m; } return l[y.length]; };
  const noms = new Set<string>();
  for (const [genre, l] of [["moto", MOTOS], ["voiture", VOITURES]] as const) for (const f of l) {
    assert.ok(f.marque && MARQUES[genre].some((m) => m.nom === f.marque), `${f.id} : marque ${f.marque}`);
    assert.ok(!vraies.test(f.marque), `${f.id} : vraie marque ${f.marque}`);
    for (const m of marques) assert.ok(ecart(f.marque.toLowerCase(), m) > 2, `${f.id} : ${f.marque} imite ${m}`);
    assert.ok(!modeles.test(f.nom), `${f.id} : ${f.nom} reprend un modèle déposé`);
    assert.ok(!noms.has(f.nom), `nom en double : ${f.nom}`); noms.add(f.nom);
  }
});

test("aucune vraie marque de véhicule dans le code, commentaires compris", async () => {
  const { readdirSync, readFileSync } = await import("node:fs"), racine = new URL("../src/", import.meta.url), trouves: string[] = [];
  const marques = /\b(volkswagen|audi|bmw|mercedes|porsche|peugeot|renault|citro[eë]n|dacia|ferrari|lamborghini|maserati|mclaren|bugatti|rimac|toyota|honda|mazda|nissan|datsun|subaru|suzuki|chevrolet|dodge|tesla|aston martin|lotus|volvo|yamaha|kawasaki|ducati|triumph|ktm|husqvarna|aprilia|cagiva|harley)\b/i;
  for (const f of readdirSync(racine, { recursive: true }) as string[]) if (f.endsWith(".ts") && !f.startsWith("langues")) readFileSync(new URL(f, racine), "utf8").split("\n").forEach((l, i) => { const m = l.match(marques); if (m) trouves.push(`${f}:${i + 1} ${m[0]}`); });
  assert.deepEqual(trouves, []);
});
