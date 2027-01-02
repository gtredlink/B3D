// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { AIDE } from "../src/aide.ts";
import { ACTIONS } from "../src/entrees.ts";
import { CHARGEURS } from "../src/langues.ts";

test("aide : rubriques courtes, commandes existantes, tout traduit dans chaque langue", async () => {
  assert.ok(AIDE.length >= 10); assert.equal(new Set(AIDE.map((r) => r.titre)).size, AIDE.length);
  for (const r of AIDE) { assert.ok(r.texte.length >= 1 && r.texte.length <= 4 && r.texte.every((t) => t.length <= 190), `${r.titre} : trop long`); for (const a of r.actions) assert.ok(a in ACTIONS, a); }
  for (const [l, charger] of Object.entries(CHARGEURS)) { const d = (await charger()).default; for (const r of AIDE) for (const t of [r.titre, ...r.texte]) assert.ok(d[t], `${l} : « ${t} » sans traduction`); }
});

test("aide : chaque curseur de l'onglet Commandes est expliqué", () => {
  const lire = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
  const page = lire("index.html"), onglet = page.slice(page.indexOf('id="onglet-commandes"'), page.indexOf("</section>", page.indexOf('id="onglet-commandes"')));
  const noms = [...onglet.matchAll(/<label class="curseur"><span>([^<]+)<\/span>/g)].map((m) => m[1]);
  assert.equal(noms.length, (onglet.match(/type="range"/g) ?? []).length, "curseur sans nom lisible"); assert.ok(noms.length >= 7);
  // Réglages du téléphone, créés en code.
  const angle = lire("src/main.ts").match(/nSens\.textContent = "([^"]+)"/)?.[1]; assert.ok(angle); noms.push(angle);
  const texte = AIDE.flatMap((r) => r.texte).join("\n");
  for (const n of noms) assert.ok(texte.includes(n), `« ${n} » absent de l'aide`);
});
