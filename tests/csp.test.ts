// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { APPELS, poserPolitique } from "../outils/csp.ts";

/** Adresses que le code ne fait que proposer en lien : la page s'y rend, elle ne les appelle pas. */
const LIENS = ["https://github.com", "https://ko-fi.com", "http://www.w3.org"];

test("politique de contenu : toute adresse écrite dans le jeu est permise ou n'est qu'un lien", () => {
  const src = new URL("../src/", import.meta.url), fichiers = (readdirSync(src, { recursive: true }) as string[]).filter((f) => /\.(ts|css)$/.test(f) && !f.startsWith("langues"));
  const textes = [...fichiers.map((f) => readFileSync(new URL(f, src), "utf8")), readFileSync(new URL("../index.html", import.meta.url), "utf8")];
  const origines = new Set(textes.flatMap((t) => t.match(/(?:https?|wss?):\/\/[\w.-]+/g) ?? []));
  assert.ok(origines.has(APPELS[0]));
  assert.deepEqual([...origines].filter((o) => !APPELS.includes(o) && !LIENS.includes(o)), []);
});
test("politique de contenu : posée avant tout ce que la page charge", () => {
  const page = poserPolitique(readFileSync(new URL("../index.html", import.meta.url), "utf8"));
  const p = page.indexOf("Content-Security-Policy"); assert.ok(p > 0 && p < page.indexOf("<link") && p < page.indexOf("<script"));
  assert.match(page, /default-src 'self';[^"]*script-src 'self' blob:;[^"]*object-src 'none'/);
});
