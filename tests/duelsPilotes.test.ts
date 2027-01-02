// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
// Les pilotes se battent entre eux comme avec le joueur : présents en roulage libre et en course, selon le caractère, sans zigzag ni carnage.
import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import { test } from "node:test";
import { construireCarteMonde } from "../src/carte/mondeProcedural.ts"; import { telechargerCarteReelle } from "../src/carte/mondeReel.ts"; import { mesurerDuels } from "./duels.ts";

const carte = construireCarteMonde(await telechargerCarteReelle("public/cartes/vermandois", async (f) => JSON.parse(readFileSync(f, "utf8"))), () => false);
for (const mode of ["libre", "course"] as const) test(`duels entre pilotes, ${mode}`, () => {
  const [prudents, realistes, imprudents] = [1 / 3, 1, 3].map((e) => mesurerDuels(carte, mode, e, 1500, 77)), vu = JSON.stringify([prudents, realistes, imprudents].map((r) => r.N));
  // En course, tous sont là pour se battre : l'écart entre réalistes et imprudents y est bien plus mince.
  const ardeur = (r: typeof prudents) => r.c100.ripostes * 4 + r.c100.elans * 2 + (mode === "libre" ? r.c100.defenses : 0);
  assert.ok(realistes.N.ripostes > 0 && realistes.N.defenses > 0 && realistes.N.elans > 0, `aucun duel : ${vu}`);
  assert.ok(ardeur(prudents) < ardeur(realistes) * 0.75 && ardeur(realistes) * (mode === "libre" ? 1.2 : 0.9) < ardeur(imprudents), `ordre des caractères : ${vu}`);
  for (const r of [prudents, realistes, imprudents]) {
    assert.ok(r.N.repris > 0, `aucune place rendue : ${vu}`); assert.ok(r.zigzags <= 2, `zigzags : ${r.zigzags}`);
    assert.ok(r.c100.accidents < 5 && r.chaines <= 1, `carnage : ${vu}`); if (mode === "libre") assert.ok(r.N.fairplay > 0, `personne ne se range : ${vu}`);
  }
});
