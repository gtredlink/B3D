/** La physique est la même pour tous : aucun véhicule ni aucun lieu nommé dans les calculs. Ce qui distingue deux machines tient dans leur fiche, calée sur des mesures. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { MOTOS } from "../src/motos.ts";
import { VOITURES } from "../src/voitures.ts";

test("physique : aucun véhicule ni circuit nommé dans les calculs", () => {
  const ids = [...MOTOS, ...VOITURES].map((f) => f.id), fautes: string[] = [];
  for (const nom of ["voiture", "moto", "pneu", "collisions", "boite", "sol", "terrains", "maths"]) {
    const code = readFileSync(new URL(`../src/physique/${nom}.ts`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    for (const id of ids) if (new RegExp(`["'\`]${id}["'\`]`).test(code)) fautes.push(`${nom}.ts cite ${id}`);
    if (/vermandois|tardenois|eifel|reel-|fiche\.id\s*===/i.test(code)) fautes.push(`${nom}.ts dépend d'un lieu ou d'un modèle`);
  }
  assert.deepEqual(fautes, []);
});
