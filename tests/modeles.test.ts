import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { VOITURES } from "../src/voitures.ts";
import { Voiture } from "../src/physique/voiture.ts";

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
    const caisse = (m as unknown as { corpsMesh: THREE.Mesh }).corpsMesh.geometry;
    caisse.computeBoundingBox();
    const t = caisse.boundingBox!.getSize(new THREE.Vector3());
    assert.ok(Math.abs(t.z - f.longueur) < 0.15, `${f.id} : longueur ${t.z.toFixed(2)} pour ${f.longueur}`);
    assert.ok(t.x > f.largeur * 0.98 && t.x < f.largeur + 0.5, `${f.id} : largeur ${t.x.toFixed(2)} pour ${f.largeur}`);
  }
});
