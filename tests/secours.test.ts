// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COUPURE, DEUX_TONS, forceSirene, HARMONIQUES, tonSirene, VOLUME_SIRENE } from "../src/audio/sirene.ts";
import type { PointRoute, TronconRoute } from "../src/carte/types.ts";
import { exposes, modelesDe, vendeursPour } from "../src/concessions.ts";
import { MOTOS } from "../src/motos.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES, type Commandes, type Vehicule } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { TraficReseau } from "../src/trafic.ts";
import { VOITURES, VOITURES_EN_VENTE, voitureParId } from "../src/voitures.ts";

const IDS = ["ambulance", "fpt", "ccf"] as const;
function rouler(id: string, o: { v?: number; duree: number; charge?: number; pente?: number; cmd: (t: number, c: Voiture) => Partial<Commandes>; suivi?: (t: number, c: Voiture) => boolean | void }) {
  const c = new Voiture(voitureParId(id)), sol = (_x: number, z: number) => ({ hauteur: -(o.pente ?? 0) * z, mu: 1, roulement: 0.015 });
  c.placer(0, 0, 0, sol, o.v ?? 0); Object.assign(c.aides, NIVEAUX.route.aides); c.masseCargaison = o.charge ?? 0;
  for (let i = 0; i < o.duree * 1000; i++) { c.pas({ ...COMMANDES_NEUTRES, ...o.cmd(i / 1000, c) }, sol); if (o.suivi?.(i / 1000, c)) break; }
  return c;
}
const jusqua = (id: string, kmh: number, charge = 0) => { let t = 0; rouler(id, { duree: 70, charge, cmd: () => ({ gaz: 1 }), suivi: (s, c) => { t = s; return c.u > kmh / 3.6; } }); return t; };

test("secours : trois véhicules du catalogue, jamais en vitrine ni en occasion", () => {
  for (const id of IDS) assert.equal(voitureParId(id).id, id);
  assert.equal(VOITURES.filter((f) => f.secours).length, 3);
  assert.equal(voitureParId("fpt").secours!.eau, 3000); assert.equal(voitureParId("ccf").secours!.eau, 4000); assert.equal(voitureParId("ambulance").secours!.eau, 0);
  // Une marque de plus dans la liste déplacerait toutes les concessions déjà posées sur l'île.
  const v = vendeursPour(160, { voiture: VOITURES_EN_VENTE, moto: MOTOS }); assert.ok(!v.some((c) => c.marques.includes("Rochevert") && [...exposes(c, VOITURES_EN_VENTE), ...modelesDe(c, VOITURES_EN_VENTE)].some((f) => IDS.includes(f.id as "fpt"))));
});

test("secours : l'eau de la citerne pèse sur les reprises, et les camions restent dans les temps réels", () => {
  for (const [id, vide, plein, eau] of [["fpt", 20, 34, 3000], ["ccf", 16, 32, 4000]] as const) {
    const a = jusqua(id, 80), b = jusqua(id, 80, eau); assert.ok(b > a * 1.15, `${id} : ${a.toFixed(1)} s vide, ${b.toFixed(1)} s plein`); assert.ok(a > vide * 0.8 && b < plein, `${id} : ${a.toFixed(1)} / ${b.toFixed(1)} s`);
  }
  const t = jusqua("ambulance", 80); assert.ok(t > 8 && t < 13, `ambulance : ${t.toFixed(1)} s`);
});

test("secours : citerne pleine, le camion s'arrête droit, ne se couche pas en virage appuyé et tient en côte au frein à main", () => {
  for (const id of IDS) {
    const eau = voitureParId(id).secours!.eau, f = rouler(id, { v: 80 / 3.6, duree: 12, charge: eau, cmd: () => ({ freinAvant: 1, freinArriere: 1 }), suivi: (_t, c) => c.u < 0.2 });
    assert.ok(-f.z > 24 && -f.z < 50, `${id} : arrêt en ${(-f.z).toFixed(1)} m`); assert.ok(Math.abs(f.x) < 1, `${id} dévie de ${f.x.toFixed(1)} m`);
    let roulis = 0; const r = rouler(id, { v: 14, duree: 7, charge: eau, cmd: (_t, c) => ({ direction: 1, gaz: c.u < 14 ? 0.5 : 0 }), suivi: (_t, c) => { roulis = Math.max(roulis, Math.abs(c.roulis)); } });
    assert.ok(!r.chute && roulis < 0.14, `${id} : roulis ${(roulis * 57.3).toFixed(1)}°`);
    // Pompe en marche : c'est ce que reçoit la physique quand la lance est en main.
    const p = rouler(id, { duree: 20, charge: eau, pente: 0.12, cmd: () => ({ freinMain: 1, embrayage: 1 }) }); assert.ok(Math.hypot(p.x, p.z) < 0.5, `${id} glisse de ${Math.hypot(p.x, p.z).toFixed(2)} m dans la côte`);
  }
});

test("secours : le deux-tons alterne deux notes graves et rondes, jamais stridentes", () => {
  for (const d of Object.values(DEUX_TONS)) { assert.ok(d.grave >= 400 && d.aigu <= 700 && d.aigu > d.grave * 1.1); assert.ok(d.cadence >= 45 && d.cadence <= 65); }
  assert.ok(HARMONIQUES.slice(1).every((h) => h <= 0.25) && COUPURE <= 2000 && VOLUME_SIRENE <= 0.12);
  const notes = new Set<number>(), suite: number[] = []; for (let t = 0; t < 6; t += 0.01) { const n = tonSirene("urbain", t); notes.add(n); if (suite.at(-1) !== n) suite.push(n); }
  assert.deepEqual([...notes].sort(), [435, 488]); assert.ok(suite.length >= 10 && suite.length <= 13, `${suite.length} notes en 6 s`);
  assert.equal(tonSirene("ambulance", 0.7), 651);
});

const droite = (voies = 2, largeur = 9): TronconRoute => {
  const points: PointRoute[] = []; for (let s = 0; s <= 2400; s += 6) points.push({ x: 0, y: 0, z: 1200 - s, tx: 0, tz: -1, s, courbure: 0, devers: 0 } as PointRoute);
  return { id: "droite", nom: "Droite", zone: "", points, largeur, voies, sensUnique: false, vitesseMax: 80, surface: "bitume", niveau: 0, importance: 2 } as TronconRoute;
};
const joueur = (x: number, z: number, vit: number) => ({ x, z, cap: 0, u: vit, v: 0, vitesse: vit, lacet: 0, masse: 1400, gabarit: { demiLargeur: 1.05, demiLongueur: 2.8, inertie: 2200 } }) as unknown as Vehicule;

test("secours : au deux-tons, ceux de devant serrent à droite et ralentissent, ceux d'en face aussi", () => {
  const essai = (sirene: boolean, gyro = false) => {
    const t = new TraficReseau([droite()]), j = joueur(1.9, 700, 20); t.regler(16, 0, 700); t.sirene = sirene; t.gyro = gyro; let ecartes = 0, vus = 0;
    for (let i = 0; i < 40 / 0.01; i++) {
      j.z -= 0.2; if (j.z < -900) break; t.pas(0.01, j);
      if (i % 20) continue;
      for (const o of t.usagers) { const av = (o.z - j.z) * -1, d = Math.abs(av); if (o.libre || d > 60 || d < 8 || av < 0 || o.x > 1e4) continue; vus++; if (Math.abs(o.x) > 2.75) ecartes++; }
    }
    return { part: ecartes / Math.max(1, vus), vus };
  };
  const sans = essai(false), avec = essai(true), feux = essai(false, true);
  assert.ok(feux.part > sans.part + 0.1 && feux.part < avec.part - 0.05, `gyrophares seuls : ${Math.round(feux.part * 100)} %, entre ${Math.round(sans.part * 100)} et ${Math.round(avec.part * 100)}`); assert.ok(avec.vus >= 20, `${avec.vus} mesures`);
  assert.ok(avec.part > 0.5 && avec.part > sans.part + 0.3, `rangés : ${Math.round(avec.part * 100)} % avec, ${Math.round(sans.part * 100)} % sans`);
});

test("secours : route coupée, les deux sens attendent à distance et repartent à la réouverture", () => {
  const t = new TraficReseau([droite()]), j = joueur(-40, 0, 0); t.regler(16, -40, 0); t.couper({ route: "droite", s: 1200, marge: 48 }, j);
  let dedans = 0, chocs = 0; const passe = () => t.usagers.filter((o) => !o.libre && Math.abs(o.z) < 44 && Math.abs(o.x) < 20).length;
  for (let i = 0; i < 90 / 0.01; i++) { t.pas(0.01, j, () => chocs++); dedans = Math.max(dedans, passe()); }
  assert.equal(dedans, 0, "un usager est entré dans la zone coupée"); assert.equal(chocs, 0);
  assert.ok(t.usagers.filter((o) => o.vit < 0.3 && Math.abs(o.z) < 140 && Math.abs(o.x) < 20).length >= 2, "personne n'attend");
  t.couper(null); let passes = 0; for (let i = 0; i < 40 / 0.01; i++) { t.pas(0.01, j); passes = Math.max(passes, passe()); } assert.ok(passes > 0, "la route reste bouchée");
});

test("barrage : la circulation des deux sens s'arrête avant le véhicule, sans choc ni klaxon, et repart ensuite", () => {
  const t = new TraficReseau([droite()]), j = joueur(1.9, 0, 0); t.regler(16, 0, 0); t.gyro = true;
  for (let i = 0; i < 20 / 0.01; i++) { j.x = -40; t.pas(0.01, j); } // la circulation s'installe
  // Le joueur du test apparaît d'un coup dans la voie : on attend que personne n'arrive dessus de trop près pour freiner.
  for (let i = 0; i < 6000 && t.usagers.some((o) => !o.libre && o.sens * o.z < 12 && o.sens * o.z > -75 || Math.abs(o.z) < 12); i++) t.pas(0.01, j);
  j.x = 1.9; assert.ok(t.barrer(j)); let chocs = 0, klaxons = 0, tard = 0;
  for (let i = 0; i < 80 / 0.01; i++) { t.pas(0.01, j, () => chocs++); if (i > 1500) { klaxons += Number(t.usagers.some((o) => o.klaxon > 0)); tard = Math.max(tard, t.usagers.filter((o) => !o.libre && Math.abs(o.z) < 13 && Math.abs(o.x) < 20).length); } }
  assert.equal(tard, 0, "quelqu'un a forcé le barrage"); assert.equal(chocs, 0); assert.equal(klaxons, 0, "on ne klaxonne pas les secours");
  for (const sens of [-1, 1]) assert.ok(t.usagers.some((o) => o.sens === sens && o.vit < 0.3 && Math.abs(o.z) < 60), `personne n'attend dans le sens ${sens}`);
  j.x = -40; t.barrer(null); let passes = 0; for (let i = 0; i < 40 / 0.01; i++) { t.pas(0.01, j); passes = Math.max(passes, t.usagers.filter((o) => !o.libre && Math.abs(o.z) < 13 && Math.abs(o.x) < 20).length); } assert.ok(passes > 0, "la route reste bouchée");
  assert.equal(t.barrer({ x: 300, z: 0 }), false, "rien à barrer en plein champ"); assert.equal(t.barree, false);
});

test("sirène de police : nettement plus forte de près, de plus en plus faible en s'éloignant, muette au loin", () => {
  const dB = (a: number, b: number) => 20 * Math.log10(forceSirene(a) / forceSirene(b)); assert.equal(Math.round(forceSirene(5) * 100), 99); assert.equal(forceSirene(900), 0); assert.equal(forceSirene(2000), 0);
  for (let d = 12; d < 900; d += 10) assert.ok(forceSirene(d + 10) < forceSirene(d)); assert.ok(dB(20, 100) > 10 && dB(100, 400) > 10 && forceSirene(400) > 0.02);
});
