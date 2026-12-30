import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { MOTOS } from "../src/motos.ts";
import { VOITURES } from "../src/voitures.ts";
import { KARTS } from "../src/karts.ts";

const DOSSIER = new URL("../public/miniatures/", import.meta.url);

test("miniatures : une par véhicule, légère, sans fichier orphelin (npm run miniatures)", () => {
  const ids = [...MOTOS.map((f) => `moto/${f.id}`), ...[...VOITURES, ...KARTS].map((f) => `voiture/${f.id}`)], fichiers = ["moto", "voiture"].flatMap((g) => readdirSync(new URL(`${g}/`, DOSSIER)).map((f) => `${g}/${f}`));
  assert.deepEqual(ids.filter((i) => !fichiers.includes(`${i}.webp`)), [], "miniatures manquantes");
  assert.deepEqual(fichiers.filter((f) => !ids.includes(f.replace(".webp", ""))), [], "miniatures sans véhicule");
  for (const f of fichiers) { const o = statSync(new URL(f, DOSSIER)).size; assert.ok(o > 1500 && o < 25000, `${f} : ${o} octets`); }
});
