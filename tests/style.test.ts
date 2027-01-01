// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("feuille de style : chaque bloc est refermé, et les règles d'écran étroit ne débordent pas sur la suite", () => {
  const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  let n = 0, ouvert = 0;
  css.split("\n").forEach((l, i) => {
    for (const c of l) if (c === "{") { if (!n) ouvert = i + 1; n++; assert.ok(n <= 2, `ligne ${i + 1} : bloc dans un bloc, celui de la ligne ${ouvert} n'est sans doute pas refermé`); }
      else if (c === "}") { n--; assert.ok(n >= 0, `ligne ${i + 1} : accolade en trop`); }
  });
  assert.equal(n, 0, `bloc ouvert ligne ${ouvert}, jamais refermé`);
});
