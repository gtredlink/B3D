/** Structure du menu : tout réglage reste atteignable en deux pas, et l'assistant de départ retrouve ses blocs. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ETAPES } from "../src/assistant.ts";
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8"), main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
const menu = html.slice(html.indexOf('id="menu"'), html.indexOf('id="onglet-aide"') + 4000);

test("menu : chaque page à onglets a sa section, et chaque section un onglet", () => {
  const sections = [...html.matchAll(/id="onglet-(\w+)"/g)].map((m) => m[1]).sort();
  const ligne = main.match(/const ONGLETS = \{(.*?)\} as const/)![1], onglets = [...ligne.matchAll(/(\w+): "/g)].map((m) => m[1]).sort();
  assert.deepEqual(onglets, sections);
});
test("menu : les blocs empruntés par l'assistant existent une seule fois", () => {
  for (const id of ETAPES.flatMap((e) => e.blocs)) assert.equal(html.split(`id="${id}"`).length, 2, id);
});
test("menu : jamais de réglages à déplier l'un dans l'autre", () => {
  let fond = 0;
  for (const m of menu.matchAll(/<(\/?)details/g)) { fond += m[1] ? -1 : 1; assert.ok(fond >= 0 && fond <= 1, menu.slice(m.index, m.index! + 90)); }
});
