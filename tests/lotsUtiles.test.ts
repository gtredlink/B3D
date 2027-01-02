// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Choix des tests à relancer après un petit changement (`outils/lotsUtiles.ts`) : jamais un test oublié, peu de tests inutiles. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { concerne, lotsUtiles, TOUJOURS } from "../outils/lotsUtiles.ts";

const LOTS = readFileSync("tests/lots.txt", "utf8").split("\n").filter(Boolean), de = (...c: string[]) => lotsUtiles(LOTS, c)!, a = (l: string[], n: string) => l.some((x) => x.startsWith(`tests/${n}.test.ts`));
test("petit changement : un texte ne relance que les contrôles rapides, le menu ne relance pas la physique", () => {
  const readme = de("README.md", "CHANGELOG.md"); for (const t of TOUJOURS) assert.ok(readme.includes(t), t); assert.ok(readme.length < 15, `${readme.length}`);
  const menu = de("index.html", "src/main.ts", "src/style.css", "src/aide.ts"); assert.ok(a(menu, "menu") && a(menu, "aide")); assert.ok(menu.length < LOTS.length / 4, `${menu.length}`); assert.ok(!a(menu, "voiture"));
});
test("changement du jeu : tout test qui en dépend, même de loin, est relancé", () => {
  const v = de("src/physique/voiture.ts"); for (const n of ["voiture", "glisse", "tenue", "universelle", "performances", "multi"]) assert.ok(a(v, n), n);
  assert.ok(a(de("src/trafic.ts"), "blocage")); assert.ok(a(de("src/langues/de.ts"), "autoEcole")); assert.ok(a(de("bureau/steam/B3D-installer.sh"), "installeur")); assert.ok(a(de("public/deck/index.html"), "installeur")); assert.ok(a(de("src/portraits/hybrides.ts"), "plaques"));
  for (const l of LOTS) { const f = l.split("|")[0]; assert.ok(concerne(f, [f]), f); for (const [, x] of readFileSync(f, "utf8").matchAll(/from "\.\.\/(src\/[^"]+)"/g)) assert.ok(concerne(f, [x]), `${f} : ${x}`); }
});
test("au moindre doute, toute la suite ; un test nouveau tourne toujours", () => {
  for (const c of ["package-lock.json", "vite.config.ts", "tsconfig.json", ".github/workflows/suite.yml", "outils/lotsCi.sh", "tests/graine.ts"]) assert.equal(lotsUtiles(LOTS, ["README.md", c]), null, c);
  assert.equal(lotsUtiles(LOTS, []), null); assert.ok(lotsUtiles(LOTS, ["README.md"], LOTS.filter((l) => !l.includes("tests/glisse.test.ts")))!.some((l) => l.includes("tests/glisse.test.ts")));
});
