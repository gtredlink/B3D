// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { SILHOUETTES } from "../src/autoGabarits.ts";

/** Voitures dessinées à la règle : remarque répétée, elles ressortaient trop rondes. */
const AU_CORDEAU = ["tarn1800", "tarn16s"];

test("caisses au cordeau : angles vifs, toit et capot plats, vitres peu cintrées", () => {
  for (const id of AU_CORDEAU) {
    const s = SILHOUETTES[id]; assert.ok(s, id);
    assert.ok(s.aAv! <= 0.15 && s.aAr! <= 0.15 && s.nAv! >= 4.5 && s.nAr! >= 4.5, `${id} : coins arrondis`);
    assert.ok(s.mToit! >= 6 && s.mCapot! >= 6, `${id} : toit ou capot bombé`);
    assert.ok(s.cintrePB! <= 0.1 && s.epaule! <= 0.02, `${id} : pare-brise ou flanc galbé`);
  }
});
