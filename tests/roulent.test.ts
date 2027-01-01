// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Une voiture roule, elle ne glisse pas : son essieu arrière suit son cap, dans les files, les carrefours, les contournements et les manœuvres. */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PointRoute, TronconRoute } from "../src/carte/types.ts";
import type { Vehicule } from "../src/physique/vehicule.ts";
import { TraficReseau } from "../src/trafic.ts";

const points: PointRoute[] = [];
for (let s = 0; s <= 2400; s += 6) points.push({ x: 0, y: 0, z: 1200 - s, tx: 0, tz: -1, s, courbure: 0, devers: 0 } as PointRoute);
const route = { id: "droite", nom: "Droite", zone: "", points, largeur: 9, voies: 2, sensUnique: false, vitesseMax: 90, surface: "bitume", niveau: 0, importance: 2 } as TronconRoute;

for (const [nom, x, u] of [["arrêté dans leur voie", 2.2, 0], ["arrêté à contresens", -2.2, 0], ["qui arrive à contresens", -2.2, 14], ["qui roule sur la ligne", 0, 12]] as const)
  test(`circulation : personne ne glisse de côté devant un joueur ${nom}`, () => {
    const t = new TraficReseau([route]), dt = 0.01, j = { x, z: 300, cap: 0, u, v: 0, vitesse: u, lacet: 0, masse: 1400, gabarit: { demiLargeur: 0.9, demiLongueur: 2.15, inertie: 2200 } };
    t.regler(14, 0, 300); t.erreurs = 1; let pire = 0, ou = "", total = 0, glisse = 0;
    const essieu = (o: { x: number; z: number; cap: number; dL: number }) => [o.x - Math.sin(o.cap) * o.dL * 0.6, o.z + Math.cos(o.cap) * o.dL * 0.6];
    let avant = t.usagers.map(essieu);
    for (let i = 0; i < 90 / dt; i++) {
      j.z -= u * dt; if (j.z < -900) j.z = 900;
      t.pas(dt, j as unknown as Vehicule, () => {});
      t.usagers.forEach((o, k) => {
        const [px, pz] = avant[k], p = (avant[k] = essieu(o)), dx = p[0] - px, dz = p[1] - pz; if (o.libre || Math.hypot(dx, dz) > 1) return;
        const cote = Math.abs(dx * Math.cos(o.cap) + dz * Math.sin(o.cap)) / dt, avance = Math.abs(dx * Math.sin(o.cap) - dz * Math.cos(o.cap)) / dt;
        total += avance; glisse += cote; const trop = cote - 0.12 * avance;
        if (trop > pire) { pire = trop; ou = `${(i * dt).toFixed(1)} s, usager ${k} : ${cote.toFixed(2)} m/s de côté pour ${avance.toFixed(2)} m/s, d ${o.d.toFixed(1)}`; }
      });
    }
    assert.ok(pire < 0.35, ou); assert.ok(glisse < total * 0.01, `${((glisse / total) * 100).toFixed(2)} % du chemin de travers`);
  });
