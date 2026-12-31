import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { dependances, texte } from "../outils/licences.ts";

test("licences livrées : le fichier suit les bibliothèques importées et les mentions des cartes", () => {
  assert.equal(readFileSync(new URL("../public/LICENCES.txt", import.meta.url), "utf8"), texte(), "node outils/licences.ts --ecrire");
  assert.ok(dependances().livrees.includes("three"));
});
