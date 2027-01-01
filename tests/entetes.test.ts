// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BANNIERE, fichiers, marquer } from "../outils/entetes.ts";

test("licence : chaque fichier source porte sa mention (sinon : node outils/entetes.ts --ecrire)", () => {
  const l = fichiers(); assert.ok(l.length > 500);
  assert.deepEqual(l.filter((f) => { const t = readFileSync(f, "utf8"); return marquer(f, t) !== t; }), []);
  assert.match(BANNIERE, /GPL-3\.0-only[\s\S]*github\.com\/gtredlink\/B3D/);
});
