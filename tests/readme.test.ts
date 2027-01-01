// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { readmeAJour } from "../outils/readme.ts";

const lire = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
test("README : tableaux de véhicules conformes au catalogue", () => assert.ok(lire("README.md") === readmeAJour(), "lancer : node outils/readme.ts --ecrire"));
test("journal : aucune ligne répétée d'une version à l'autre", () => {
  const l = lire("CHANGELOG.md").split("\n").filter((x) => x.startsWith("- ")); assert.deepEqual(l.filter((x, i) => l.indexOf(x) !== i), []);
});
