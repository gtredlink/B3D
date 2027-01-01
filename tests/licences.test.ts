// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { dependances, texte } from "../outils/licences.ts";

test("licences livrées : le fichier suit les bibliothèques importées et les mentions des cartes", () => {
  assert.equal(readFileSync(new URL("../public/LICENCES.txt", import.meta.url), "utf8"), texte(), "node outils/licences.ts --ecrire");
  assert.ok(dependances().livrees.includes("three"));
});
