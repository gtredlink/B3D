import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("feuille de style : chaque bloc est refermé, et les règles d'écran étroit ne débordent pas sur la suite", () => {
  const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  let n = 0, ouvert = 0;
  css.split("\n").forEach((l, i) => {
    for (const c of l) if (c === "{") { if (!n) ouvert = i + 1; n++; assert.ok(n <= 2, `ligne ${i + 1} : bloc dans un bloc, celui de la ligne ${ouvert} n'est sans doute pas refermé`); }
      else if (c === "}") { n--; assert.ok(n >= 0, `ligne ${i + 1} : accolade en trop`); }
  });
  assert.equal(n, 0, `bloc ouvert ligne ${ouvert}, jamais refermé`);
});
