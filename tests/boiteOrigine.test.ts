// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AUTO_DORIGINE, MemoireBoite } from "../src/boiteOrigine.ts";
import { voitureParId } from "../src/voitures.ts";

test("la Tarn Sport 220 démarre en automatique et rend la boîte manuelle aux autres", () => {
  const m = new MemoireBoite();
  assert.equal(m.prendre("citadine", "manuelle"), "manuelle");
  assert.equal(m.prendre("gti7", "manuelle"), "route");
  assert.equal(m.prendre("citadine", "route"), "manuelle");
});
test("une partie déjà enregistrée au volant de la Tarn Sport 220 passe en automatique", () => {
  assert.equal(new MemoireBoite().lire(undefined).prendre("gti7", "manuelle"), "route");
});
test("le choix du joueur reste, même après rechargement et changement de niveau", () => {
  const m = new MemoireBoite(); m.prendre("citadine", "manuelle"); m.prendre("gti7", "manuelle"); m.noter("manuelle");
  const n = new MemoireBoite().lire(JSON.parse(JSON.stringify(m)));
  assert.equal(n.prendre("gti7", "manuelle"), "manuelle");
  assert.equal(n.prendre("citadine", "manuelle"), "manuelle");
  assert.equal(n.prendre("gti7", "manuelle"), "manuelle");
  n.noter("sport"); assert.equal(n.niveau("manuelle"), "sport"); assert.equal(n.commun, "manuelle");
});
test("une sauvegarde abîmée est ignorée", () => { const m = new MemoireBoite().lire({ id: 3, commun: "x", propres: { gti7: 9 } }); assert.deepEqual([m.id, m.commun, m.propres], ["", null, {}]); });
test("ces voitures ont bien une boîte à double embrayage, ou une automatique annoncée par leur famille ou leur fiche", () => { for (const id of AUTO_DORIGINE) { const f = voitureParId(id); assert.ok(f.doubleEmbrayage || f.famille?.boite?.startsWith("Automatique") || /boîte automatique/.test(f.description), id); } });

test("nouvelle carrière : boîte Route, quels que soient les choix d'avant", () => {
  const m = new MemoireBoite(), auto = [...AUTO_DORIGINE][0]; m.id = auto; m.noter("sport"); m.id = "x"; m.noter("sport");
  assert.equal(m.neuve(), "route"); assert.equal(m.prendre(auto, "route"), "route"); assert.equal(m.prendre("y", "route"), "route");
});
