// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cotesDe, enginPour, estLeger, ficheSecours, flotteSecours } from "../src/flotteSecours.ts";
import { assembler } from "../src/autoCaisse.ts";
import { M } from "../src/autoCoque.ts";
import { portraitDe } from "../src/autoPortraits.ts";
import { parcPolice, estMoto } from "../src/voituresPolice.ts";
import { VOITURES, type FicheVoiture } from "../src/voitures.ts";

const TIRAGES = Array.from({ length: 200 }, (_, k) => (k + 0.5) / 200);
const caisse = (f: FicheVoiture) => assembler({ id: f.id, carrosserie: f.visuel.carrosserie, signature: f.visuel.signature, L: f.longueur, l: f.largeur, h: f.visuel.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: f.electrique, moteur: f.architecture }, f.visuel.couleur, 0.7, { service: f.visuel.service });

test("grosse intervention : le camion, jamais un véhicule léger ; petite : des modèles variés", () => {
  for (const x of TIRAGES) { assert.equal(enginPour("pompiers", { gros: true }, x), "fpt"); assert.equal(enginPour("ambulance", { gros: true }, x), "ambulance"); }
  for (const [q, g, n] of [["police", false, 5], ["police", true, 4], ["pompiers", false, 4], ["ambulance", false, 3]] as const) {
    const vus = new Map<string, number>(); for (const x of TIRAGES) { const id = enginPour(q, { gros: false, gendarmerie: g }, x); vus.set(id, (vus.get(id) ?? 0) + 1); assert.ok(ficheSecours(id), id); }
    assert.equal(vus.size, n, `${q} : ${[...vus.keys()]}`); if (q === "police") assert.ok(Math.max(...vus.values()) < 70, "un seul modèle domine");
  }
});
test("chaque véhicule de police ou de secours garde le dessin soigné de son modèle", () => {
  for (const f of [...Object.values(parcPolice()), ...flotteSecours()]) { if (estMoto(f) || f.secours) continue; assert.ok(portraitDe({ id: f.id, signature: f.visuel.signature }), `${f.id} : dessin générique`); }
  for (const f of flotteSecours()) { const c = caisse(f); assert.ok((c.secours ?? c.toitService)?.gyros.length, `${f.id} : sans gyrophare`); assert.ok(cotesDe(f.id).m > 900); }
  assert.ok(!estLeger("secours_vsav") && estLeger("secours_citadine"));
});
test("clignotants arrière : aux coins de la caisse, jamais en travers du hayon", () => {
  const fautifs: string[] = [];
  for (const f of VOITURES) { const { so, c } = caisse(f); let n = 0; for (let k = 0; k < so.nt; k++) { if (so.m[k] !== M.CLIGNO) continue; const o = k * 27, x = (so.v[o] + so.v[o + 9] + so.v[o + 18]) / 3, z = so.v[o + 2]; if (z > c.zAr - 1 && Math.abs(x) < 0.15) n++; } if (n) fautifs.push(`${f.id} ${n}`); }
  assert.deepEqual(fautifs, []);
});
