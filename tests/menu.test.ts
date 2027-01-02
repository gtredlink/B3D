// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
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
test("menu : prendre un véhicule ferme la fenêtre et rend la main", () => {
  const s = readFileSync(new URL("../src/showroom.ts", import.meta.url), "utf8");
  const choix = [...s.matchAll(/o\.choisir\(genre, f\.id\);(.{0,60})/g)];
  assert.ok(choix.length >= 2); for (const m of choix) assert.match(m[1], /ouvrirShowroom\(null, true\)/);
  assert.match(main, /else if \(roule\) prendreRoute\(\)/);
});
test("menu : en carrière, pas d'atelier hors d'un garage ou de chez soi", () => {
  const f = main.slice(main.indexOf("function atelierDuMenu"), main.indexOf('$("ouvrir-garage-menu").onclick'));
  assert.match(f, /mode === "bac"/); assert.match(f, /RAYON_GARAGE/); assert.match(f, /chezMoi\(l\)/);
});
test("menu : l'accueil ne montre que reprendre, les entrées et le plein écran ; missions, atelier et véhicules sont sur la page de la partie", () => {
  const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8"), regle = css.match(/#menu:not\(\[data-page="jeu"\]\) :is\(([^)]*)\)/)![1];
  for (const id of ["ouvrir-livraisons-menu", "ouvrir-garage-menu", "vehicules", "ouvrir-reglages"]) assert.ok(regle.includes(`#${id}`), id);
  assert.match(main, /if \(aRoule && !epreuve && !sansVehicule\(\)\) \{ page = "jeu"/);
});
test("menu : une carrière gardée se reconnaît sous le nom exact de la sauvegarde", () => {
  const champ = main.match(/function carriereGardee[\s\S]*?"\{\}"\)\.(\w+)/)![1], s = JSON.parse(readFileSync(new URL("./sauvegardes/v0.1.87.json", import.meta.url), "utf8"));
  const brut = JSON.stringify(s).replaceAll('\\"', '"'); assert.ok(brut.includes(`"${champ}":[`), champ);
});
