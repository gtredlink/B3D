// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CLE_TEMOIN, surveillerContexte, Temoin } from "../src/secoursDemarrage.ts";

const memoire = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };

test("arrêt brutal : reconnu au lancement suivant seulement si la page n'a pas été quittée ou cachée", () => {
  const s = memoire(); const a = new Temoin(s); assert.equal(a.brutal, false); assert.equal(s.getItem(CLE_TEMOIN), "1");
  const b = new Temoin(s); assert.equal(b.brutal, true); b.lever();
  assert.equal(new Temoin(s).brutal, false);
  assert.equal(new Temoin(null).brutal, false);
  assert.equal(new Temoin({ ...s, getItem: () => { throw new Error("refusé"); } }).brutal, false);
});

test("carte graphique perdue : message seulement si elle ne revient pas", async () => {
  const essai = async (revient: boolean) => {
    const t = new EventTarget(); let perdu = 0, revenu = 0; surveillerContexte(t, () => perdu++, () => revenu++, 15);
    const e = new Event("webglcontextlost", { cancelable: true }); t.dispatchEvent(e); assert.ok(e.defaultPrevented, "sans quoi le navigateur ne la rend jamais");
    if (revient) t.dispatchEvent(new Event("webglcontextrestored")); await new Promise((ok) => setTimeout(ok, 40)); return [perdu, revenu];
  };
  assert.deepEqual(await essai(true), [0, 1]); assert.deepEqual(await essai(false), [1, 0]);
});

test("jeu installé : fermé par Steam, il garde sa qualité ; une panne constatée allège toujours l'image", () => {
  const o: Record<string, string> = {}, s = { getItem: (k: string) => o[k] ?? null, setItem: (k: string, v: string) => { o[k] = v; }, removeItem: (k: string) => { delete o[k]; } };
  new Temoin(s, true); assert.equal(new Temoin(s, true).brutal, false); assert.equal(new Temoin(s).brutal, true, "sur le site, rien ne change");
  const t = new Temoin(s, true); t.panne = true; t.poser(); assert.equal(new Temoin(s, true).brutal, true); assert.equal(new Temoin(s, true).brutal, false); assert.equal(new Temoin(s, true, true).brutal, true);
});
