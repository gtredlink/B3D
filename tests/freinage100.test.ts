// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Motos : arrêt de 100 à 0 dans la fourchette mesurée de leur famille, roue levée qu'on repose au frein arrière, embrayage qui ne patine qu'au départ. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { MOTOS } from "../src/motos.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 }), RPM = 60 / (2 * Math.PI);
const prete = (f: (typeof MOTOS)[number], u: number) => { const m = new Moto(f); m.placer(0, 0, 0, sol, u); Object.assign(m.aides, NIVEAUX.route.aides); m.tempAv = m.tempAr = 60; return m; };
/** Fourchettes relevées dans la presse, élargies de 5 % ; classiques à tambours ou simple disque sans antiblocage à part. */
const FAMILLES: [RegExp, number, number][] = [[/Superbike|Supersport|^Sportive$|Sport-GT|Roadster\+?$|Café racer|Maxi-scooter/, 36.5, 45], [/Trail|Scrambler|Supermotard|Tout-terrain/, 36.5, 45], [/Custom|cruiser/, 38, 51], [/^125$/, 39, 50], [/Classique/, 38, 58], [/./, 36.5, 49]];

test("motos : 100 à 0 dans la fourchette mesurée de leur famille", () => {
  const hors = MOTOS.flatMap((f) => {
    const m = prete(f, 100 / 3.6); for (let i = 0; i < 9000 && m.u > 0.2; i++) m.pas({ ...COMMANDES_NEUTRES, freinAvant: Math.min(0.92, i / 330), freinArriere: Math.min(0.32, i / 330) }, sol);
    const [, bas, haut] = FAMILLES.find(([r]) => r.test(f.categorie))!, d = -m.z; return m.chute || d < bas || d > haut ? [`${f.id} (${f.categorie}) ${d.toFixed(1)} m ${m.raisonChute}`] : [];
  });
  assert.deepEqual(hors, []);
});

test("motos : gaz grands ouverts en roulant bas dans les tours, l'embrayage reste collé", () => {
  const hors: string[] = [];
  for (const f of MOTOS) if (!f.electrique && !f.variateur && f.rapports.length > 2) {
    const m = prete(f, 40 / 3.6); m.aides.boiteAuto = false; m.rapport = 3; let pire = 0;
    for (let i = 0; i < 2000; i++) { m.pas({ ...COMMANDES_NEUTRES, gaz: i < 500 ? 0.12 : 1 }, sol); if (i > 700) pire = Math.max(pire, m.tours - m.roueAr * m.demult(3) * RPM); }
    if (pire > Math.max(400, 0.04 * f.rupteur)) hors.push(`${f.id} : ${pire.toFixed(0)} tr/min d'écart`);
  }
  assert.deepEqual(hors, []);
});

test("wheeling : le frein arrière repose la roue deux fois plus vite que les gaz coupés, sans jeter la moto", () => {
  for (const f of MOTOS.filter((_, i) => i % 6 === 0)) {
    const poser = (frein: number) => { const m = prete(f, 14); m.aides.boiteAuto = false; if (m.rapport > 0 && f.rapports.length > 1) m.rapport = 2; m.y += 0.35; for (let k = 0; k < 1500; k++) { m.tangage = m.pointEquilibre - 0.12; m.tangageV = 0; m.pas({ ...COMMANDES_NEUTRES, gaz: 0.1 }, sol); } m.tangageV = 0.5; let i = 0; while (i < 5000 && !m.chute && (m.chargeAv <= 0 || i < 30)) { m.pas({ ...COMMANDES_NEUTRES, freinArriere: Math.min(frein, i / 100) }, sol); i++; } for (let k = 0; k < 600; k++) m.pas(COMMANDES_NEUTRES, sol); assert.equal(m.raisonChute, "", f.id); return i; };
    const seul = poser(0), pied = poser(1), demi = poser(0.5); assert.ok(pied < seul * 0.6 && pied < demi && demi < seul, `${f.id} : ${seul} ms gaz coupés, ${demi} à mi-frein, ${pied} au frein`);
  }
});
