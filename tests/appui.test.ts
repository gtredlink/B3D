// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES, voitureParId, type FicheVoiture } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.012 });
/** Meilleure accélération latérale tenue à cette allure, en g : virage établi, une fois la mise en appui passée. */
function tenue(f: FicheVoiture, kmh: number) {
  let mieux = 0;
  for (const D of [0.5, 0.65, 0.8, 1]) {
    const v = new Voiture(f); v.placer(0, 0, 0, sol, kmh / 3.6); let g = 0, n = 0;
    for (let k = 0; k < 4000; k++) { v.pas({ ...COMMANDES_NEUTRES, direction: D * Math.min(1, k / 1000), gaz: Math.max(0, Math.min(1, (kmh / 3.6 - v.u) * 0.8 + 0.25)) }, sol); if (k > 3000) { g += Math.abs(v.u * v.lacet) / 9.81; n++; } }
    mieux = Math.max(mieux, g / n);
  }
  return mieux;
}
test("appui : la voiture de piste tient de mieux en mieux avec la vitesse", () => {
  const f = voitureParId("gt3rs"), sans = { ...f, appuiAero: 0 };
  assert.ok(tenue(f, 80) < tenue(sans, 80) * 1.08, "presque rien en ville");
  assert.ok(tenue(f, 180) > tenue(sans, 180) * 1.08, "net à 180 km/h"); assert.ok(tenue(f, 250) > tenue(sans, 250) * 1.15, "fort à 250 km/h");
  assert.ok(tenue(f, 250) > tenue(f, 100));
});
test("appui : des valeurs plausibles, la voiture de piste en tête", () => {
  for (const f of VOITURES) assert.ok((f.appuiAero ?? 0) <= voitureParId("gt3rs").appuiAero!, f.nom);
  assert.ok((voitureParId("raiden").appuiAero ?? 0) < 0.3, "une berlinette de 1990 n'a presque pas d'appui");
});
