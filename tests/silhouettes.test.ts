// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { MONDES_REELS } from "../src/carte/mondeReel.ts";
import { SILHOUETTES } from "../src/carte/silhouettes.ts";
import { fichier } from "../outils/silhouettes.ts";
test("menu : chaque circuit a sa silhouette, à jour de son tracé", () => {
  for (const m of MONDES_REELS) assert.ok(SILHOUETTES[m.dossier], m.id);
  assert.equal(readFileSync(new URL("../src/carte/silhouettes.ts", import.meta.url), "utf8"), fichier(), "node outils/silhouettes.ts --ecrire");
});
