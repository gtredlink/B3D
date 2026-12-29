import assert from "node:assert/strict";
import { test } from "node:test";
import { controler, mondeDuJeu, resumer } from "../outils/signalisation.ts";

test("signalisation de la grande carte : panneaux et marquages sans aucun défaut relevé", () => {
  const { d, carte } = mondeDuJeu(), defauts = controler(d, carte);
  assert.ok(carte.decor!.panneaux.length > 2000, `${carte.decor!.panneaux.length} panneaux`);
  assert.deepEqual(resumer(defauts), {}, defauts.slice(0, 8).map((q) => `${q.famille} : ${q.message} (${q.x}, ${q.z})`).join("\n"));
});
