import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { MOTOS } from "../src/motos.ts";
import { ModeleMoto } from "../src/modeleMoto.ts";
import { Moto } from "../src/physique/moto.ts";
import { gabarit } from "../src/motoGabarit.ts";

test("modèles moto : chaque moto se construit sans sommet invalide, dans son budget de triangles et d'appels de dessin", () => {
  const silhouettes = new Set<string>();
  for (const f of MOTOS) {
    const m = new ModeleMoto(f), moto = new Moto(f);
    let triangles = 0, appels = 0;
    for (const [vitesse, guidon, casque] of [[0, 0, false], [30, 0.4, false], [60, -0.5, true]] as const) {
      moto.u = vitesse; moto.guidon = guidon; moto.y = f.cgHauteur;
      m.suivre(moto, vitesse > 0, casque);
    }
    m.racine.updateMatrixWorld(true);
    m.racine.traverse((o) => {
      for (const x of o.matrixWorld.elements) assert.ok(Number.isFinite(x), `${f.id} : pose invalide (${o.name || o.type})`);
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (!g) return;
      appels++;
      const p = g.getAttribute("position"), n = g.getAttribute("normal");
      triangles += (g.index ? g.index.count : p.count) / 3;
      for (const t of [p, n]) if (t) for (const x of t.array as Float32Array) assert.ok(Number.isFinite(x), `${f.id} : sommet invalide`);
    });
    assert.ok(triangles <= 45_000, `${f.id} : ${triangles} triangles`);
    assert.ok(appels <= 14, `${f.id} : ${appels} appels de dessin`);
    // La roue arrière reste à sa place : axe à l'empattement, rayon de la fiche.
    const boite = new THREE.Box3().setFromObject(m.racine);
    assert.ok(boite.max.z - boite.min.z > f.empattement + 0.5 && boite.max.z - boite.min.z < f.empattement + 1.1, `${f.id} : longueur ${(boite.max.z - boite.min.z).toFixed(2)}`);
    const G = gabarit(f);
    silhouettes.add(`${G.genre}/${G.variante}/${G.arch}`);
    m.dispose();
  }
  assert.ok(silhouettes.size >= 24, `${silhouettes.size} silhouettes distinctes seulement`);
});

test("modèles moto : la position des yeux suit le casque du pilote", () => {
  const f = MOTOS.find((x) => x.id === "mesange_mt") ?? MOTOS[0], m = new ModeleMoto(f), moto = new Moto(f);
  moto.y = f.cgHauteur; moto.u = 20;
  m.suivre(moto, false, true);
  const oeil = m.repereCaisse.userData.oeil as number[];
  assert.ok(oeil[1] > 1.2 && oeil[1] < 1.7 && Math.abs(oeil[0]) < 0.05, `yeux en ${oeil.map((x) => x.toFixed(2))}`);
});
