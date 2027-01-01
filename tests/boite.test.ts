// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { REGLAGES } from "../src/voituresReglages.ts";
import { test } from "node:test";
import { MOTOS, ROADSTER } from "../src/motos.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { MODES_BOITE, type ModeBoite } from "../src/physique/boite.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES, type Commandes } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { BERLINE_L6, GTI, VOITURES } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
const MODES = Object.keys(MODES_BOITE) as ModeBoite[];

function essai(genre: "auto" | "moto", mode: ModeBoite, v0: number, duree: number, cmd: (t: number, v: Voiture | Moto) => Partial<Commandes>, suivi?: (t: number, v: Voiture | Moto) => void) {
  const v = genre === "auto" ? new Voiture(BERLINE_L6) : new Moto(ROADSTER);
  Object.assign(v.aides, NIVEAUX.route.aides, { modeBoite: mode });
  v.placer(0, 0, 0, sol, v0); v.tempAv = v.tempAr = 70;
  let passages = 0, r = v.rapport;
  for (let i = 0; i < duree * 1000; i++) {
    v.pas({ ...COMMANDES_NEUTRES, ...cmd(i / 1000, v) }, sol);
    if (v.rapport !== r) { passages++; r = v.rapport; }
    suivi?.(i / 1000, v);
  }
  return { v, passages };
}
/** Tient une vitesse au pied, comme un conducteur. */
const tenir = (vit: number) => (_t: number, v: Voiture | Moto) => ({ gaz: Math.max(0, Math.min(0.7, (vit - v.u) * 0.25 + 0.12)) });

for (const genre of ["auto", "moto"] as const) {
  test(`boîte auto (${genre}) : plus on appuie, plus on monte tard ; sport tient les tours, éco les évite`, () => {
    const regime = (mode: ModeBoite, gaz: number) => {
      let r = 1, premier = 0;
      essai(genre, mode, 2, 14, () => ({ gaz }), (_t, v) => { if (!premier && v.rapport > r) premier = v.tours; r = v.rapport; });
      return premier;
    };
    for (const m of MODES) assert.ok(regime(m, 0.3) < regime(m, 1) * 0.9, `${m} : ${regime(m, 0.3).toFixed(0)} puis ${regime(m, 1).toFixed(0)}`);
    assert.ok(regime("eco", 0.35) < regime("route", 0.35) && regime("route", 0.35) < regime("sport", 0.35), MODES.map((m) => regime(m, 0.35).toFixed(0)).join(", "));
  });

  if (genre === "auto") test("boîte auto (auto) : en Route, pied léger, elle monte tôt sans pomper entre deux rapports", () => {
    const vus: number[] = []; let r = 1, retours = 0;
    essai(genre, "route", 1, 25, () => ({ gaz: 0.25 }), (_t, v) => { if (v.rapport > r) vus.push(v.tours); if (v.rapport < r) retours++; r = v.rapport; });
    assert.ok(vus.length >= 3 && Math.max(...vus) < 2900, vus.map((x) => x.toFixed(0)).join(", ")); assert.equal(retours, 0);
  });

  test(`boîte auto (${genre}) : à vitesse stable elle ne cherche pas ses rapports`, () => {
    for (const m of MODES) for (const v of [14, 25, 36]) {
      const { v: fin } = essai(genre, m, v, 6, tenir(v));
      let n = 0, r = fin.rapport;
      for (let i = 0; i < 12000; i++) { fin.pas({ ...COMMANDES_NEUTRES, ...tenir(v)(0, fin) }, sol); if (fin.rapport !== r) { n++; r = fin.rapport; } }
      assert.ok(n <= 1, `${m} à ${v} m/s : ${n} passages en 12 s`);
    }
  });

  test(`boîte auto (${genre}) : en Route, un petit coup de pédale ne fait pas rétrograder ; en Sport, elle va plus loin dans les tours`, () => {
    let avant = 0, mini = 9; essai(genre, "route", 25, 8, (t, v) => (t > 6 && t < 6.3 ? { gaz: 0.6 } : tenir(25)(t, v)), (t, v) => { if (t < 6) avant = v.rapport; else mini = Math.min(mini, v.rapport); });
    assert.equal(mini, avant, `${avant} puis ${mini}`);
    const haut = (m: ModeBoite) => { let r = 1, premier = 0; essai(genre, m, 2, 14, () => ({ gaz: 1 }), (_t, v) => { if (!premier && v.rapport > r) premier = v.tours; r = v.rapport; }); return premier; };
    assert.ok(haut("sport") >= haut("route"), `${haut("sport").toFixed(0)} contre ${haut("route").toFixed(0)}`);
  });

  test(`boîte auto (${genre}) : pied au plancher, elle rétrograde aussitôt`, () => {
    const avantApres = (m: ModeBoite) => {
      let avant = 0, mini = 9;
      essai(genre, m, 22, 8, (t, v) => (t < 6 ? tenir(22)(t, v) : { gaz: 1 }), (t, v) => { if (t < 6) avant = v.rapport; else if (t < 7.2) mini = Math.min(mini, v.rapport); });
      return [avant, mini];
    };
    const [avant, mini] = avantApres("route");
    assert.ok(mini < avant, `route : ${avant} puis ${mini}`);
  });
}

test("boîte auto : elle respecte un passage aux palettes, puis reprend la main", () => {
  const v = new Voiture(GTI);
  Object.assign(v.aides, NIVEAUX.route.aides); v.placer(0, 0, 0, sol, 22);
  for (let i = 0; i < 5000; i++) v.pas({ ...COMMANDES_NEUTRES, ...tenir(22)(0, v) }, sol);
  const avant = v.rapport;
  v.changerRapport(-1);
  for (let i = 0; i < 3000; i++) v.pas({ ...COMMANDES_NEUTRES, ...tenir(22)(0, v) }, sol);
  assert.equal(v.rapport, avant - 1);
  for (let i = 0; i < 6000; i++) v.pas({ ...COMMANDES_NEUTRES, ...tenir(22)(0, v) }, sol);
  assert.equal(v.rapport, avant);
});

test("boîte manuelle : aucun passage sans demande, à moto comme en voiture", () => {
  for (const v of [new Voiture(GTI), new Moto(ROADSTER)]) {
    Object.assign(v.aides, NIVEAUX.route.aides, { boiteAuto: false }); v.placer(0, 0, 0, sol, 0);
    for (let i = 0; i < 6000; i++) v.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, sol);
    assert.equal(v.rapport, 1);
    v.changerRapport(1);
    assert.equal(v.rapport, 2);
  }
});

test("catalogue : puissance, vitesse théorique et freins restent plausibles pour chaque véhicule", () => {
  for (const f of [...VOITURES, ...MOTOS]) {
    const ch = f.couple.reduce((m, [t, n]) => Math.max(m, (n * t) / 7023.5), 0), masse = f.masse + f.pilote;
    let v = 10;
    while (ch * 735.5 * 0.92 > (0.6 * f.scx * v * v + masse * 9.81 * 0.015) * v) v += 0.2;
    const auto = "empattement" in f && "voie" in f;
    // Un rapport de croisière, ajouté pour l'autoroute, tire bien plus long que nécessaire. La démultiplication la plus longue doit permettre d'atteindre une bonne part de cette vitesse, sans être démesurée.
    const rayon = auto ? f.rayonRoue : f.rayonArriere, prim = auto ? 1 : f.primaire;
    const vRapport = ((f.rupteur * Math.PI) / 30) * rayon / (prim * f.finale * f.rapports[f.rapports.length - 1]);
    // Une surmultipliée d'origine très longue, comme celle des gros dix cylindres, est admise si le rapport d'avant suffit à la vitesse maximale.
    const avantDernier = (vRapport * f.rapports[f.rapports.length - 1]) / (f.rapports[f.rapports.length - 2] ?? 1e-3);
    assert.ok(f.electrique || (vRapport > v * 0.74 && vRapport < v * (REGLAGES[f.id]?.croisiere || avantDernier < v * 1.45 ? 2.3 : 1.75)), `${f.nom} : ${(vRapport * 3.6).toFixed(0)} km/h au rupteur pour ${(v * 3.6).toFixed(0)} km/h possibles`);
    const muMoyen = (f.pneuAvant.mu + f.pneuArriere.mu) / 2, r = auto ? f.rayonRoue : f.rayonAvant;
    const decel = ((auto ? 2 : 1) * (f.freinAvant + f.freinArriere)) / r / masse;
    assert.ok(decel > muMoyen * 9.81 * 0.8, `${f.nom} : freins trop faibles (${decel.toFixed(1)} m/s²)`);
  }
});

test("moto, boîte auto : ni en ligne ni en courbe elle ne va chercher le rupteur", () => {
  for (const id of ["loup1290", "sportive", "mono500", "twin", "renard390"]) for (const modeBoite of ["sport", "route"] as const) for (const direction of [0, 0.5]) for (const gaz of [0.4, 0.75, 1]) {
    const f = MOTOS.find((m) => m.id === id); if (!f) continue;
    const m = new Moto(f); Object.assign(m.aides, NIVEAUX.sport.aides, { boiteAuto: true, modeBoite }); m.tempAv = m.tempAr = 75; m.placer(0, 0, 0, sol, 14); let haut = 0, n = 0;
    for (let i = 0; i < 7000 && !m.chute; i++) { m.pas({ ...COMMANDES_NEUTRES, gaz, direction }, sol); if (m.rapport < f.rapports.length) { n++; if (m.tours > f.ralenti + 0.96 * (f.rupteur - f.ralenti)) haut++; } }
    assert.ok(haut < 0.05 * n, `${f.nom}, ${modeBoite}, ${direction ? "courbe" : "ligne"}, gaz ${gaz} : ${((haut / n) * 100).toFixed(0)} % du temps au rupteur`);
  }
});
