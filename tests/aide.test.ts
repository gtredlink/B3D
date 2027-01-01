// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AIDE } from "../src/aide.ts";
import { ACTIONS } from "../src/entrees.ts";
import { CHARGEURS } from "../src/langues.ts";

test("aide : rubriques courtes, commandes existantes, tout traduit dans chaque langue", async () => {
  assert.ok(AIDE.length >= 10); assert.equal(new Set(AIDE.map((r) => r.titre)).size, AIDE.length);
  for (const r of AIDE) { assert.ok(r.texte.length >= 1 && r.texte.length <= 4 && r.texte.every((t) => t.length <= 190), `${r.titre} : trop long`); for (const a of r.actions) assert.ok(a in ACTIONS, a); }
  for (const [l, charger] of Object.entries(CHARGEURS)) { const d = (await charger()).default; for (const r of AIDE) for (const t of [r.titre, ...r.texte]) assert.ok(d[t], `${l} : « ${t} » sans traduction`); }
});
