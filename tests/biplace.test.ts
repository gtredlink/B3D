// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Passager à moto : la règle tirée des fiches et la selle dessinée disent la même chose, sur tout le catalogue. `PART=i/n` : une part du parc. */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { clientPourMoto, passagersMoto, RECUL_PASSAGER } from "../src/biplace.ts";
import { emportVehicule, GestionnaireLivraisons, peutEmbarquer } from "../src/livraisons.ts";
import { MOTIFS } from "../src/lieux.ts";
import { ModeleMoto } from "../src/modeleMoto.ts";
import { gabarit } from "../src/motoGabarit.ts";
import { MOTOS } from "../src/motos.ts";
import { dessusSelle } from "../src/passagerMoto.ts";
import { Moto } from "../src/physique/moto.ts";

const [part, parts] = (process.env.PART ?? "0/1").split("/").map(Number);
test("biplace : là où la règle annonce une place, la selle porte le passager, qui touche la selle, le pilote et ses repose-pieds", () => {
  for (const f of MOTOS.filter((_, i) => i % parts === part)) {
    if (!passagersMoto(f)) continue;
    const G = gabarit(f), M = new ModeleMoto(f), m = new Moto(f), selle = (M.repereCaisse.children.find((o) => o instanceof THREE.Mesh) as THREE.Mesh).geometry;
    for (const d of [0.15, 0.22, 0.28, 0.34]) assert.ok(Math.max(...[-0.04, 0, 0.04].map((e) => dessusSelle(selle, G.bassin[1] + d + e))) > G.hs - 0.065, `${f.id} : rien sous le passager à ${d} m derrière le pilote`);
    M.transporter({ id: "taxi-1" }, m); M.suivre(m, false, false); M.racine.updateMatrixWorld(true);
    const g = M.repereCaisse.getObjectByName("client")!, os = (n: string) => g.children.find((o) => o.name === n)!.position, buste = os("buste");
    assert.ok(Math.abs(buste.z - G.bassin[1] - RECUL_PASSAGER) < 0.02, f.id); assert.ok(buste.y > G.hs && buste.y < G.hs + 0.4, `${f.id} assis à ${buste.y}`);
    for (const c of ["G", "D"]) {
      assert.ok(os("main" + c).distanceTo(new THREE.Vector3(0, G.bassin[0] + 0.1, G.bassin[1])) < 0.3, `${f.id} : mains loin du pilote`);
      for (const n of ["bras", "avant", "cuisse", "tibia"]) { const e = g.children.find((o) => o.name === n + c)!.scale.y; assert.ok(e < 1.08 && e > 0.5, `${f.id} ${n}${c} étiré ×${e.toFixed(2)}`); }
    }
    M.transporter(undefined, m); M.dispose();
  }
});
test("biplace : bobbers, cafés racers et tout-terrain restent monoplaces, l'essentiel du parc prend un client", () => {
  const n = MOTOS.filter((f) => passagersMoto(f)).length; assert.ok(n > MOTOS.length * 0.75 && n < MOTOS.length, `${n} sur ${MOTOS.length}`);
  for (const f of MOTOS) if (/café racer|tout-terrain/i.test(f.categorie)) assert.equal(passagersMoto(f), 0, f.id);
});
test("taxi à moto : un client valide et seul, jamais malade, chargé de valises ni avec un enfant", () => {
  const moto = MOTOS.find((f) => passagersMoto(f))!, seule = MOTOS.find((f) => !passagersMoto(f))!, cap = emportVehicule("moto", moto.id), rien = emportVehicule("moto", seule.id), colis = { taille: "S", emplacements: 0, poidsKg: 75 } as const;
  assert.equal(cap.passagers, 1); assert.equal(rien.passagers, 0);
  assert.ok(peutEmbarquer({ ...colis, passagers: 1, titre: "Cinéphile", profil: "presse" }, [], cap).ok); assert.equal(peutEmbarquer({ ...colis, passagers: 1, titre: "Cinéphile" }, [], rien).ok, false);
  for (const [titre, profil] of [["Femme enceinte", "urgence"], ["Voyageuse et ses valises", undefined], ["Convalescent", "fragile"]] as const) { assert.equal(peutEmbarquer({ ...colis, passagers: 1, titre, profil }, [], cap).ok, false, titre); assert.ok(peutEmbarquer({ ...colis, passagers: 1, titre, profil }, [], emportVehicule("voiture", "gti7")).ok, titre); }
  assert.ok(MOTIFS.filter((m) => m.clients.some(([t, n]) => clientPourMoto(t, n, m.profil))).length > 12);
  const g = new GestionnaireLivraisons(), p = (id: string, x: number, genre: string) => ({ id, nom: id, x, z: 0, cap: 0, difficulte: 1, genre }) as never;
  g.definirRelais([], ["quartier", "gare", "hopital", "medecin", "hotel", "cinema", "plage", "bureaux"].map((k, i) => p(k, i * 1500, k)));
  for (let k = 0; k < 40; k++) { g.rafraichirOffres(); assert.ok(g.taxis.some((t) => peutEmbarquer(t, [], cap).ok), g.taxis.map((t) => t.titre).join(", ")); }
});
