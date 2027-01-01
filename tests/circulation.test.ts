// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PointRoute, TronconRoute } from "../src/carte/types.ts";
import { contactBoites } from "../src/physique/collisions.ts";
import type { Vehicule } from "../src/physique/vehicule.ts";
import { TraficReseau } from "../src/trafic.ts";

/** Ligne droite de 2,4 km le long de z, deux voies. */
function droite(voies = 2, largeur = 9): TronconRoute {
  const points: PointRoute[] = [];
  for (let s = 0; s <= 2400; s += 6) points.push({ x: 0, y: 0, z: 1200 - s, tx: 0, tz: -1, s, courbure: 0, devers: 0 } as PointRoute);
  return { id: "droite", nom: "Droite", zone: "", points, largeur, voies, sensUnique: false, vitesseMax: 90, surface: "bitume", niveau: 0, importance: 2 } as TronconRoute;
}
const joueur = (x: number, cap: number) => ({ x, z: 0, cap, u: 0, v: 0, vitesse: 0, lacet: 0, masse: 1400, gabarit: { demiLargeur: 0.9, demiLongueur: 2.15, inertie: 2200 } }) as unknown as Vehicule;

for (const [nom, x, cap] of [
  ["dans sa voie", 2.2, 0], ["à cheval sur la ligne centrale", 0, 0], ["en travers de toute la route", 0, Math.PI / 2], ["en biais", 1, 0.7], ["à moitié sur le bas-côté", 3.9, 0.1], ["à contresens", -2.2, 0],
] as const) {
  test(`circulation : joueur arrêté ${nom}, personne ne le percute et chacun freine`, () => {
    const t = new TraficReseau([droite()]), j = joueur(x, cap);
    t.regler(14, 0, 0);
    let freins = 0, clign = 0, contacts = 0, chocs = 0, decelMax = 0;
    const vit = t.usagers.map((o) => o.vit), pos = t.usagers.map((o) => o.z), dt = 0.005;
    let passes = 0; const coince = t.usagers.map(() => 0); let pire = 0;
    for (let i = 0; i < 90 / dt; i++) {
      t.pas(dt, j, () => chocs++);
      t.usagers.forEach((o, k) => {
        if (Math.abs(o.z) < 80 && o.freine) freins += dt;
        if (o.clignotant) clign += dt;
        if (Math.abs(o.z - pos[k]) < 5 && Math.abs(o.z) < 200) { decelMax = Math.max(decelMax, (vit[k] - o.vit) / dt); if (Math.sign(o.z) !== Math.sign(pos[k])) passes++; }
        if (process.env.D && Math.abs(o.z - pos[k]) < 5 && Math.abs(o.z) < 200 && (vit[k] - o.vit) / dt > 12) console.log('saut', nom, (i * dt).toFixed(2), k, 'z', pos[k].toFixed(1), o.z.toFixed(1), 'v', vit[k].toFixed(1), o.vit.toFixed(1), 'x', o.x.toFixed(1), o.sens, o.libre);
        coince[k] = o.deport && o.vit < 0.05 ? coince[k] + dt : 0; pire = Math.max(pire, coince[k]);
        vit[k] = o.vit; pos[k] = o.z;
        if (Math.abs(o.z) < 12 && contactBoites({ x: o.x, z: o.z, cap: o.cap, dl: o.dl, dL: o.dL } as never, { x: j.x, z: j.z, cap: j.cap, dl: 0.9, dL: 2.15 } as never)) contacts++;
      });
    }
    assert.equal(contacts, 0, `${contacts} contacts`);
    assert.equal(chocs, 0);
    assert.ok(freins > 1, "personne n'a freiné");
    assert.ok(decelMax < 9.5, `freinage impossible : ${decelMax.toFixed(1)} m/s²`);
    assert.ok(passes > 2, `${passes} passages : la route reste bouchée`);
    assert.ok(pire < 12, `un usager reste ${pire.toFixed(0)} s arrêté en plein contournement`);
    if (process.env.V) console.log(nom, { freins: freins.toFixed(0), clign: clign.toFixed(0), passes, decelMax: decelMax.toFixed(1) });
  });
}
