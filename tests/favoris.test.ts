// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CLE_FAVORIS, Favoris } from "../src/favoris.ts";
import { exporterPartie, lirePartie } from "../src/sauvegarde.ts";

const boite = () => { const m = new Map<string, string>(); return { get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };

test("favoris : ajoutés, retirés, gardés, et emportés par la sauvegarde en fichier", () => {
  const s = boite(), f = new Favoris(s); assert.equal(f.basculer("voiture", "gti7"), true); f.basculer("moto", "roadster"); f.basculer("voiture", "s16"); assert.equal(f.basculer("voiture", "s16"), false);
  const g = new Favoris(s); assert.ok(g.a("voiture", "gti7") && g.a("moto", "roadster") && !g.a("voiture", "s16") && !g.a("moto", "gti7"));
  const l = lirePartie(exporterPartie(s)); assert.ok(l.ok); const t = boite(); for (const [k, v] of l.entrees) t.setItem(k, v); assert.ok(new Favoris(t).a("voiture", "gti7"));
});
test("favoris : une liste abîmée ou un stockage refusé ne bloquent rien", () => {
  for (const v of ["{", "3", '{"a":1}', '[1,null,"x","voiture:<b>"]']) { const s = boite(); s.setItem(CLE_FAVORIS, v); const f = new Favoris(s); assert.equal(f.a("voiture", "gti7"), false); assert.equal(f.basculer("voiture", "gti7"), true); }
  assert.equal(new Favoris(null).basculer("moto", "roadster"), true);
});
