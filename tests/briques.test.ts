// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { partBrique } from "../src/carte/explo/donneesTuile.ts";
test("lieux réels : la brique domine au nord, reste rare ailleurs, sans frontière nette", () => {
  for (const [a, o] of [[50.63, 3.06], [50.3, 2.8], [51.2, 4.4]]) assert.ok(partBrique(a, o) > 0.5, `${a} ${o}`);
  for (const [a, o] of [[48.85, 2.35], [43.3, 5.4], [45.76, 4.84], [48.1, -1.7], [44.84, -0.58], [50.35, 6.95]]) assert.ok(partBrique(a, o) < 0.25, `${a} ${o} ${partBrique(a, o)}`);
  for (let a = 42; a < 55; a += 0.05) for (const o of [-1, 2.3, 5]) assert.ok(Math.abs(partBrique(a + 0.01, o) - partBrique(a, o)) < 0.05);
});
