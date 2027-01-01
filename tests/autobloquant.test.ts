// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Tractions à vrai autobloquant : elles tirent leur nez vers la corde à l'accélération, par une seule règle pour toutes. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { AIDES_MESURE, NIVEAUX } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { PONT_MORDANT, Voiture } from "../src/physique/voiture.ts";
import { type FicheVoiture, VOITURES } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 }), munies = VOITURES.filter((f) => f.transmission === "traction" && f.autobloquant >= PONT_MORDANT);
/** Rayon tenu (m) volant braqué, gaz `gaz`, depuis `kmh`. */
function rayon(f: FicheVoiture, gaz: number, kmh: number) {
  const v = new Voiture(f); v.aides = { ...v.aides, ...NIVEAUX.sport.aides, adherence: AIDES_MESURE.adherence, boiteAuto: true }; // gomme mesurée : au plancher, la roue intérieure cherche son appui
  v.tempAv = v.tempAr = 60; v.placer(0, 0, 0, sol, kmh / 3.6); let u = 0, l = 0;
  for (let i = 0; i < 3500; i++) { v.pas({ ...COMMANDES_NEUTRES, direction: i > 400 ? Math.min(1, (i - 400) * 0.006) : 0, gaz: i > 800 ? gaz : 0.15 }, sol, 0.001); if (i > 1300) { u += v.u; l += Math.abs(v.lacet); } }
  return u / l;
}
test("autobloquant : la fiche qui l'annonce l'a vraiment", () => {
  for (const f of VOITURES) if (f.transmission === "traction" && /autobloquant/i.test(f.description)) assert.ok(f.autobloquant >= PONT_MORDANT, f.id);
  assert.ok(munies.length >= 10);
});
test("autobloquant : pied au plancher en virage, il élargit nettement moins, et ne change rien gaz légers", () => {
  for (const f of munies) {
    const sans = { ...f, autobloquant: 90 };
    for (const kmh of [45, 70]) { const a = rayon(f, 1, kmh), b = rayon(sans, 1, kmh); assert.ok(a < b * 0.95, `${f.id} à ${kmh} km/h : ${a.toFixed(1)} m contre ${b.toFixed(1)} sans`); }
    const a = rayon(f, 0.2, 70), b = rayon(sans, 0.2, 70); assert.ok(Math.abs(a / b - 1) < 0.02, `${f.id} gaz légers : ${a.toFixed(1)} contre ${b.toFixed(1)}`);
  }
});
