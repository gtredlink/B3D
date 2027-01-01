// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { aShifter, claquementShifter, flammeShifter, MOTOS_FLAMMES, petaradesDe, Petarades, VOITURES_A_FLAMMES } from "../src/petarades.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { voitureParId } from "../src/voitures.ts";

const tirage = (g: number) => () => ((g = (g * 16807) % 2147483647) / 2147483647);
/** Joue une suite de phases [durée, gaz, régime de départ, régime d'arrivée] ; rend l'instant de chaque détonation, compté dans la dernière phase. */
function jouer(p: Petarades, phases: [number, number, number, number][]): number[] {
  const coups: number[] = [];
  phases.forEach(([duree, gaz, a, b], i) => { for (let t = 0; t < duree; t += 1 / 60) { const f = p.suivre(1 / 60, gaz, a + ((b - a) * t) / duree); assert.ok(f >= 0 && f <= 1); if (f > 0) { assert.equal(i, phases.length - 1, "détonation hors du lever de pied"); coups.push(t); } } });
  return coups;
}

test("pétarades : une salve au lever de pied à haut régime, qui s'éteint avant le ralenti", () => {
  for (let g = 1; g <= 40; g++) {
    const c = jouer(new Petarades(tirage(g * 7919)), [[1.5, 1, 0.5, 0.95], [4, 0, 0.95, 0.13]]);
    assert.ok(c.length >= 3 && c.length <= 16, `${c.length} détonations`);
    assert.ok(c[0] > 0.15 && c[0] < 0.35 && c.at(-1)! < 2.4, `de ${c[0]} à ${c.at(-1)} s`);
  }
});

test("pétarades : rien au ralenti, en charge, à bas régime, à vitesse stabilisée ni moteur coupé", () => {
  const muet = (ph: [number, number, number, number][]) => assert.equal(jouer(new Petarades(tirage(5)), [...ph, [0.02, 0, 0.13, 0.13]]).length, 0);
  muet([[20, 0, 0.13, 0.13]]); muet([[10, 1, 0.3, 1]]); muet([[2, 0.3, 0.6, 0.6], [2, 0, 0.6, 0.2]]); muet([[3, 1, 0.2, 0.38], [3, 0, 0.38, 0.13]]); muet([[0.15, 1, 0.13, 0.5], [3, 0, 0.5, 0.13]]);
  const p = new Petarades(tirage(9)); for (let i = 0; i < 90; i++) p.suivre(1 / 60, 1, 0.9);
  for (let i = 0; i < 90; i++) assert.equal(p.suivre(1 / 60, 0, 0.9, false), 0);
});

test("pétarades : voitures anciennes ou suralimentées seulement, et leurs flammes sortent des tubes dessinés", async () => {
  const { ModeleVoiture } = await import("../src/modeleVoiture.ts");
  for (const id of VOITURES_A_FLAMMES) {
    const f = voitureParId(id); assert.equal(f.id, id); assert.ok(!/diesel|hybride •/i.test(f.architecture) || id === "endurance", `${id} : ${f.architecture}`);
    const m = new ModeleVoiture(new Voiture(f)), jets = (m.flammes as unknown as { jets: { groupe: { position: { x: number; y: number; z: number } } }[] } | null)?.jets; assert.ok(jets?.length, `${id} : aucune sortie d'échappement notée`);
    for (const { groupe: { position: p } } of jets!) assert.ok(Math.abs(p.x) < f.largeur / 2 + 0.03 && p.y > 0.12 && p.y < 0.75 && p.z < f.longueur * 0.62 && (p.z > f.longueur * 0.38 || Math.abs(p.x) > f.largeur * 0.36), /* à l'arrière, ou au bas de caisse pour des pots latéraux */ `${id} : flamme en ${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}`);
  }
});

test("pétarades : hors course, quelques coups de temps en temps, jamais une mitraille", () => {
  for (const id of [...VOITURES_A_FLAMMES, ...MOTOS_FLAMMES]) {
    const T = petaradesDe(id)!, p = new Petarades(tirage(id.length * 7919 + 3)); let coups = 0, muets = 0; const leves = 60;
    for (let k = 0; k < leves; k++) { // une accélération franche puis un lever de pied, toutes les 5 s
      let n = 0; for (let i = 0; i < 300; i++) { const charge = i < 150, r = charge ? 0.5 + 0.45 * (i / 150) : 0.95 - 0.7 * ((i - 150) / 150); const f = p.suivre(1 / 60, charge ? 1 : 0, r, true, T, i === 80); assert.ok(f >= 0 && f <= T.force); if (f > 0) n++; }
      coups += n; if (!n) muets++;
    }
    if (petaradesDe(id)!.coups > 90) continue; // voitures de course : pétarade continue au lever de pied
    assert.ok(coups > 0, `${id} muette`); if (id !== "groupeb") assert.ok(coups / leves < 1.3 && muets / leves > 0.4, `${id} : ${(coups / leves).toFixed(2)} coup par lever, ${muets} silences`);
  }
});

test("pétarades : en conduite, elles suivent le lever de pied et se taisent au ralenti comme en croisière", () => {
  const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 }), v = new Voiture(voitureParId("quaranta")), p = new Petarades(tirage(11));
  Object.assign(v.aides, NIVEAUX.route.aides, { modeBoite: "route" }); v.placer(0, 0, 0, sol, 15); v.tempAv = v.tempAr = 70;
  const phase = (duree: number, gaz: () => number) => { let n = 0; for (let i = 0; i < duree * 60; i++) { const g = gaz(); for (let k = 0; k < 16; k++) v.pas({ ...COMMANDES_NEUTRES, gaz: g }, sol); if (p.suivre(1 / 60, g, v.tours / v.fiche.rupteur) > 0) n++; } return n; };
  assert.equal(phase(6, () => 1), 0, "en pleine charge");
  assert.ok(phase(3, () => 0) >= 2, "au lever de pied");
  const vit = v.u; assert.equal(phase(8, () => Math.max(0.12, Math.min(0.6, (vit - v.u) * 0.25 + 0.15))), 0, "à vitesse tenue");
  v.placer(0, 0, 0, sol, 0); phase(2, () => 0); assert.equal(phase(15, () => 0), 0, "au ralenti");
});

test("pétarades : motos aux bouts de leurs silencieux, ni électrique ni petite cylindrée", async () => {
  const { ModeleMoto } = await import("../src/modeleMoto.ts"), { MOTOS } = await import("../src/motos.ts");
  for (const id of MOTOS_FLAMMES) {
    const f = MOTOS.find((m) => m.id === id)!; assert.ok(f, id); assert.ok(!/lectrique|2 temps|125|300/.test(f.architecture), `${id} : ${f.architecture}`);
    const jets = (new ModeleMoto(f).flammes as unknown as { jets: { groupe: { position: { x: number; y: number; z: number } } }[] } | null)?.jets; assert.ok(jets?.length, `${id} : aucune sortie d'échappement notée`);
    for (const { groupe: { position: p } } of jets!) assert.ok(Math.abs(p.x) < 0.4 && p.y > 0.15 && p.y < 1.1 && p.z > 0.2 && p.z < 1.3, `${id} : flamme en ${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}`);
  }
});

test("pétarades : le rupteur tenu longtemps finit par en donner, un simple passage au rupteur jamais", () => {
  for (const id of [...VOITURES_A_FLAMMES, ...MOTOS_FLAMMES]) {
    if (petaradesDe(id)!.coups > 90) continue; // voitures de course : pétarade continue au lever de pied
    const T = petaradesDe(id)!, p = new Petarades(tirage(id.length * 131 + 7)); let coups = 0;
    for (let i = 0; i < 240; i++) p.suivre(1 / 60, 1, 0.9, true, T);
    for (let i = 0; i < 55; i++) assert.equal(p.suivre(1 / 60, 1, 0.995, true, T), 0, `${id} : trop tôt`);
    for (let i = 0; i < 3600; i++) if (p.suivre(1 / 60, 1, 0.985 + 0.02 * (i % 2), true, T) > 0) coups++;
    assert.ok(coups > T.rupteur * 25 && coups < T.rupteur * 100, `${id} : ${coups} en une minute`);
  }
});

test("pétarades : échappement froid, rien ; la plupart des coups d'une moto ne se voient pas", () => {
  for (const id of ["isar343", "m4", "sportive", "mono500"]) {
    const T = petaradesDe(id)!;
    for (let g = 1; g < 60; g++) { const p = new Petarades(tirage(g * 997)); for (let i = 0; i < 60; i++) assert.equal(p.suivre(1 / 60, 1, 0.9, true, T), 0); for (let i = 0; i < 120; i++) assert.equal(p.suivre(1 / 60, 0, 0.9 - i / 240, true, T), 0, `${id} à froid`); }
  }
  const T = petaradesDe("mono500")!, p = new Petarades(tirage(77)); let vus = 0, coups = 0;
  for (let i = 0; i < 60 * 1200; i++) if (p.suivre(1 / 60, 1, 0.99, true, T) > 0) { coups++; if (p.visible) vus++; }
  assert.ok(coups > 100 && vus / coups > 0.2 && vus / coups < 0.42, `${vus}/${coups}`);
});
test("shifter : le claquement suit les gaz et le régime, la flamme reste rare", () => {
  assert.equal(claquementShifter(0.1, 0.9), 0); assert.equal(claquementShifter(1, 0.2), 0);
  assert.ok(claquementShifter(1, 0.95) > 2 * claquementShifter(0.5, 0.95) * 0.9 && claquementShifter(1, 0.95) > 2 * claquementShifter(1, 0.55));
  for (const id of ["mono500", "custom", "colibri125", "quatuor750"]) assert.ok(!aShifter({ id }), id);
  for (const id of ["triple", "r1_cp4", "panigale_v4"]) assert.ok(MOTOS_FLAMMES.includes(id) && aShifter({ id }), id);
  assert.ok(aShifter({ id: "gt3rs", doubleEmbrayage: true }) && !aShifter({ id: "berline_l6", doubleEmbrayage: true })); assert.ok(!flammeShifter(1, 0.2, 0) && !flammeShifter(0.3, 1, 0) && flammeShifter(1, 1, 0.05) && !flammeShifter(1, 1, 0.5));
});

test("pétarades mode sport : bramwell_s, belgrave, tirreno_s et sirio_v6 ont des retours plus francs en sport qu'en mode route", () => {
  for (const id of ["bramwell_s", "belgrave", "tirreno_s", "sirio_v6"]) {
    const route = petaradesDe(id, false)!, sport = petaradesDe(id, true)!;
    assert.ok(sport.force > route.force && sport.chance > route.chance && sport.repos < route.repos, id);
  }
  assert.ok(petaradesDe("bramwell_s", true)!.chance >= 0.7);
});
