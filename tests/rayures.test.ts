// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { creerDegats, garderDegats, reparerDegats, reprendreDegats } from "../src/degats.ts";
import { partsRayees, Rayures } from "../src/rayures.ts";

test("glissière : une caisse parallèle est rayée tout du long, de biais au coin seulement, d'un seul côté", () => {
  const r = new Rayures(4.3, 1.8); for (let k = 0; k < 20; k++) r.frotter(-0.9, -2, 1, 0.01, 4, "lisse");
  let p = partsRayees(r.texte); assert.ok(p.gauche > 0.9 && p.droite === 0 && p.avant === 0 && p.toit === 0, JSON.stringify(p));
  const b = new Rayures(4.3, 1.8); for (let k = 0; k < 20; k++) b.frotter(-0.9, -2, 1, 0.3, 4, "lisse"); p = partsRayees(b.texte); assert.ok(p.gauche > 0.02 && p.gauche < 0.25, JSON.stringify(p));
  const c = new Rayures(4.3, 1.8); for (let z = -2; z < 2; z += 0.3) c.frotter(0.9, z, -1, 0, 0.5, "lisse", true); p = partsRayees(c.texte); assert.ok(p.droite > 0.08 && p.gauche === 0, "un poteau laisse une traînée");
  const h = new Rayures(4.3, 1.8); h.frotter(-0.9, 0, 1, 0, 20, "branches"); r.effacer(); assert.equal(r.texte, ""); assert.ok(partsRayees(h.texte).gauche < 0.2);
});
test("rayures : gardées avec les dégâts, effacées à la réparation, une valeur abîmée vaut « intact »", () => {
  const r = new Rayures(4, 2), e = creerDegats(), f = creerDegats(); assert.equal(garderDegats(e), undefined); r.racler(1, true, 10); e.rayures = r.texte;
  reprendreDegats(f, JSON.parse(JSON.stringify(garderDegats(e)))); assert.equal(f.rayures, r.texte); assert.ok(partsRayees(f.rayures).toit > 0.2); reparerDegats(f); assert.equal(f.rayures, "");
  assert.equal(partsRayees("99").gauche, 0); assert.equal(partsRayees(undefined).toit, 0);
});
test("tôle : seule la face frottée reçoit des rayures, rien n'est ajouté à une caisse intacte", () => {
  const g = new THREE.BoxGeometry(1.8, 1.4, 4, 2, 4, 30).toNonIndexed().translate(0, 0.7, 0), r = new Rayures(4, 1.8); r.peindre(g); assert.equal(g.getAttribute("raye"), undefined);
  r.frotter(-0.9, 0, 1, 0, 50, "mur"); r.peindre(g); const a = g.getAttribute("raye"), N = g.getAttribute("normal"); let marque = 0;
  for (let i = 0; i < a.count; i++) { const v = a.getX(i) + a.getY(i); if (v > 0.5) { marque++; assert.ok(N.getX(i) < -0.9); } } assert.ok(marque > 100);
  r.effacer(); r.peindre(g); for (let i = 0; i < a.count; i++) assert.equal(a.getX(i) + a.getY(i), 0);
});
