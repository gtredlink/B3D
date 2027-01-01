// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { MOTOS } from "../src/motos.ts";
import { VOITURES } from "../src/voitures.ts";
import { KARTS } from "../src/karts.ts";

const DOSSIER = new URL("../public/miniatures/", import.meta.url);

test("miniatures : une par véhicule, légère, sans fichier orphelin (npm run miniatures)", () => {
  const ids = [...MOTOS.map((f) => `moto/${f.id}`), ...[...VOITURES, ...KARTS].map((f) => `voiture/${f.id}`)], fichiers = ["moto", "voiture"].flatMap((g) => readdirSync(new URL(`${g}/`, DOSSIER)).filter((f) => f.endsWith(".webp")).map((f) => `${g}/${f}`));
  // Fourgons du réseau dans l'autre charte (`charte.ts`) : mêmes noms, mêmes limites.
  const autres = readdirSync(new URL("voiture/ad/", DOSSIER)).map((f) => `voiture/ad/${f}`); assert.deepEqual(autres.filter((f) => !fichiers.includes(f.replace("/ad/", "/"))), []); fichiers.push(...autres);
  assert.deepEqual(ids.filter((i) => !fichiers.includes(`${i}.webp`)), [], "miniatures manquantes");
  assert.deepEqual(fichiers.filter((f) => !ids.includes(f.replace(".webp", "").replace("/ad/", "/"))), [], "miniatures sans véhicule");
  for (const f of fichiers) { const o = statSync(new URL(f, DOSSIER)).size; assert.ok(o > 1500 && o < 25000, `${f} : ${o} octets`); }
});
