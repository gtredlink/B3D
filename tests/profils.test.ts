import test from "node:test";
import assert from "node:assert/strict";
import { RELEVES, comparer } from "../outils/profils.ts";

test("profils relevés : la silhouette suit la photo à 3 % de la hauteur près", () => {
  const rates: string[] = [];
  for (const id of Object.keys(RELEVES)) for (const e of comparer(id)) if (e.ecart > 0.03) rates.push(`${id}, ${e.point} : vrai ${e.mesure.toFixed(3)}, jeu ${e.jeu.toFixed(3)}`);
  assert.deepEqual(rates, []);
});
