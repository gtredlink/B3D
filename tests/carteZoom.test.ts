// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ecranVersMonde } from "../src/hud.ts";

test("grande carte : l'appui tombe au bon endroit à tous les zooms et tous les décalages", () => {
  for (const [W, H] of [[390, 600], [1200, 700]]) for (const zoom of [1, 3.7, 24]) for (const [x, z] of [[0, 0], [4200, -3100]]) {
    const vue = { x, z, rayon: 9000, zoom }, e = (Math.min(W, H) * zoom) / 18000;
    for (const [mx, mz] of [[x + 40, z - 25], [x - 900 / zoom, z + 700 / zoom]]) {
      const p = ecranVersMonde(vue, W, H, W / 2 + (mx - x) * e, H / 2 + (mz - z) * e); assert.ok(Math.hypot(p.x - mx, p.z - mz) < 1e-6);
    }
  }
});
