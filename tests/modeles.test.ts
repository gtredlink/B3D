import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { VOITURES } from "../src/voitures.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { TYPES } from "../src/trafic.ts";

test("modèles : chaque voiture a une carrosserie complète, sans sommet invalide et dans son gabarit", async () => {
  const { ModeleVoiture } = await import("../src/modeleVoiture.ts");
  for (const f of VOITURES) {
    const m = new ModeleVoiture(new Voiture(f));
    let triangles = 0;
    m.racine.traverse((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (!g) return;
      const p = g.getAttribute("position"), n = g.getAttribute("normal");
      triangles += p.count / 3;
      for (const t of [p, n]) if (t) for (const x of t.array as Float32Array) assert.ok(Number.isFinite(x), `${f.id} : sommet invalide`);
    });
    assert.ok(triangles < 60_000, `${f.id} : ${triangles} triangles`);
    const caisse = m.corpsMesh.geometry;
    caisse.computeBoundingBox();
    const t = caisse.boundingBox!.getSize(new THREE.Vector3());
    assert.ok(Math.abs(t.z - f.longueur) < 0.15, `${f.id} : longueur ${t.z.toFixed(2)} pour ${f.longueur}`);
    assert.ok(t.x > f.largeur * 0.98 && t.x < f.largeur + 0.5, `${f.id} : largeur ${t.x.toFixed(2)} pour ${f.largeur}`);
  }
});

test("trafic : les 14 types d'usagers se construisent proprement avec clignotants et déformation", async () => {
  const { ModeleUsager } = await import("../src/modeleVoiture.ts");
  TYPES.forEach((g, type) => {
    const u = new ModeleUsager(type, type % 12);
    u.racine.traverse((o) => {
      const geo = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (!geo) return;
      for (const attr of [geo.getAttribute("position"), geo.getAttribute("normal")]) {
        if (attr) for (const x of attr.array as Float32Array) assert.ok(Number.isFinite(x), `${g.modele} : sommet invalide`);
      }
    });
    u.clignoter(-1); u.clignoter(1); u.clignoter(2); u.clignoter(0);
    u.freiner(true); u.freiner(false);
    u.deformer(0, -g.L / 2, 0, 1, 1.0);
    u.tourner(1.2);
    u.reparer();
  });
});

test("chocs & pièces : pièces détachables, déformation sans NaN, réparation et taxi", async () => {
  const { ModeleVoiture } = await import("../src/modeleVoiture.ts");
  const gti = VOITURES.find((v) => v.id === "gti7")!;
  const m = new ModeleVoiture(new Voiture(gti));
  const liste = m.pieces();
  assert.ok(liste.length >= 6, `pieces=${liste.length}`);
  assert.ok(liste.some((p) => p.nom === "pareChocsAv"));
  const copie = liste.find((p) => p.nom === "pareChocsAv")!.creer();
  assert.ok(copie.children.length > 0);
  m.retirerPiece("pareChocsAv");
  assert.ok(!m.pieces().some((p) => p.nom === "pareChocsAv"));
  m.deformer(0, -gti.longueur / 2, 0, 1, 1.4);
  m.pulveriser(0.2, -gti.longueur / 2, 0, 1, 38);
  m.racine.traverse((o) => {
    const geo = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!geo) return;
    for (const x of geo.getAttribute("position").array as Float32Array) assert.ok(Number.isFinite(x), "NaN après pulveriser");
  });
  m.reparer();
  assert.ok(m.pieces().some((p) => p.nom === "pareChocsAv"));

  const taxi = VOITURES.find((v) => v.id === "taxi_diesel")!;
  const mt = new ModeleVoiture(new Voiture(taxi));
  mt.taxiOccupe(true);
  mt.taxiOccupe(false);
});
