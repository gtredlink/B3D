// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { aRecharger, chargerDerniereVersion, fichierDe } from "../src/miseAJour.ts";

test("mise à jour : la page annonce son fichier, et l'on ne recharge qu'une fois par nouvelle version", () => {
  assert.equal(fichierDe('<script type="module" crossorigin src="./assets/index-Ab_1-2.js"></script>'), "index-Ab_1-2.js"); assert.equal(fichierDe('<script type="module" src="/src/main.ts"></script>'), "");
  assert.equal(aRecharger("index-a.js", "index-b.js", null), true); assert.equal(aRecharger("index-a.js", "index-a.js", null), false);
  assert.equal(aRecharger("index-a.js", "index-b.js", "index-b.js"), false, "déjà tenté : pas de boucle"); assert.equal(aRecharger("index-a.js", "", null), false, "hors ligne"); assert.equal(aRecharger("", "index-b.js", null), false);
});
test("mise à jour : lancement avec une vieille page, rechargement une seule fois ; sans réseau, le jeu démarre", async () => {
  const g = globalThis as Record<string, unknown>, avant = ["location", "document", "sessionStorage", "fetch"].map((k) => [k, Object.getOwnPropertyDescriptor(g, k)] as const), mem = new Map<string, string>(); let recharges = 0, reseau = true;
  const mettre = (k: string, value: unknown) => Object.defineProperty(g, k, { value, configurable: true, writable: true });
  mettre("location", { protocol: "https:", href: "https://exemple.test/", reload: () => { recharges++; } }); mettre("document", { querySelectorAll: () => [{ src: "https://exemple.test/assets/index-vieux.js" }] });
  mettre("sessionStorage", { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v) }); mettre("fetch", async () => { if (!reseau) throw new Error("hors ligne"); return { ok: true, text: async () => "./assets/index-neuf.js" }; });
  try {
    assert.equal(await chargerDerniereVersion(), true); assert.equal(await chargerDerniereVersion(), false); assert.equal(recharges, 1);
    mem.clear(); reseau = false; assert.equal(await chargerDerniereVersion(), false); assert.equal(recharges, 1);
  } finally { for (const [k, d] of avant) if (d) Object.defineProperty(g, k, d); else delete g[k]; }
});
