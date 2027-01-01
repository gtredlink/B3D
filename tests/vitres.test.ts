// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { appliquerImpactDegats, creerDegats, raclerDegats, reparerDegats, typeVerre } from "../src/degats.ts";
import { SystemeDebris } from "../src/debris.ts";
import { ModeleVoiture } from "../src/modeleVoiture.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES } from "../src/voitures.ts";
import { atlasVitres, preparerVitres } from "../src/vitres.ts";
import { eclaircirVitres, VERRE } from "../src/autoMatieres.ts";

test("vitres : nature feuilleté vs trempé selon la vitre, le millésime et le pays", () => {
  assert.equal(typeVerre("pareBrise", 2013, "Allemagne"), "feuillete");
  assert.equal(typeVerre("pareBrise", 1983, "France"), "feuillete");
  assert.equal(typeVerre("pareBrise", 1982, "France"), "trempe");
  assert.equal(typeVerre("pareBrise", 1971, "France"), "trempe");
  assert.equal(typeVerre("pareBrise", 1968, "États-Unis"), "feuillete");
  for (const vitre of ["lunette", "gauche", "droite"] as const) {
    assert.equal(typeVerre(vitre, 2024, "France"), "trempe");
    assert.equal(typeVerre(vitre, 1971, "France"), "trempe");
    assert.equal(typeVerre(vitre, 1968, "États-Unis"), "trempe");
  }
});

test("vitres : seuils, cumul de 3 impacts feuilletés puis éclatement, et réparation", () => {
  const e = creerDegats();
  // Frôlement / choc de parking : rien ne casse.
  const r0 = appliquerImpactDegats(e, -0.3, -2.0, 4.0, false, { annee: 2013, pays: "Allemagne", graine: 10 });
  assert.equal(e.vitres.pareBrise, 0);
  assert.equal(r0.vitresFissurees.length, 0);
  assert.equal(r0.vitresBrisees.length, 0);

  // Choc léger/moyen : ajoute un impact à chaque fois sans remplacer les précédents.
  appliquerImpactDegats(e, -0.6, -2.0, 8.0, false, { annee: 2013, pays: "Allemagne", graine: 11 });
  assert.equal(e.vitres.pareBrise, 1);
  assert.equal(e.vitres.impacts.length, 1);
  const p1 = { ...e.vitres.impacts[0] };

  appliquerImpactDegats(e, 0.5, -2.0, 8.5, false, { annee: 2013, pays: "Allemagne", graine: 12 });
  assert.equal(e.vitres.pareBrise, 1);
  assert.equal(e.vitres.impacts.length, 2);
  assert.deepEqual(e.vitres.impacts[0], p1, "le premier impact reste en place");

  appliquerImpactDegats(e, 0.2, -2.0, 9.0, false, { annee: 2013, pays: "Allemagne", graine: 13 });
  assert.equal(e.vitres.pareBrise, 1);
  assert.equal(e.vitres.impacts.length, 3);

  // 4e impact : éclate.
  const r4 = appliquerImpactDegats(e, -0.4, -2.0, 9.0, false, { annee: 2013, pays: "Allemagne", graine: 14 });
  assert.equal(e.vitres.pareBrise, 2);
  assert.deepEqual(r4.vitresBrisees, ["pareBrise"]);

  reparerDegats(e);
  assert.equal(e.vitres.pareBrise, 0);
  assert.equal(e.vitres.lunette, 0);
  assert.equal(e.vitres.gauche, 0);
  assert.equal(e.vitres.droite, 0);
  assert.equal(e.vitres.impacts.length, 0);
});

test("vitres : zone touchée, pare-brise ancien trempé, tonneau et déterminisme", () => {
  // Ancienne européenne 1971 : givre d'un coup puis éclate.
  const anc = creerDegats();
  appliquerImpactDegats(anc, 0, -2.0, 8.5, false, { annee: 1971, pays: "France", graine: 7 });
  assert.equal(anc.vitres.pareBrise, 1);
  assert.equal(anc.vitres.impacts.length, 0, "verre trempé : pas d'étoile");
  appliquerImpactDegats(anc, 0, -2.0, 8.5, false, { annee: 1971, pays: "France", graine: 8 });
  assert.equal(anc.vitres.pareBrise, 2);

  // Latérale gauche et lunette.
  const z = creerDegats();
  appliquerImpactDegats(z, -0.9, 0.0, 9.0, false, { annee: 2018, pays: "France", graine: 1 });
  assert.equal(z.vitres.gauche, 1);
  assert.equal(z.vitres.droite, 0);
  appliquerImpactDegats(z, 0.0, 2.0, 18.0, false, { annee: 2018, pays: "France", graine: 2 });
  assert.equal(z.vitres.lunette, 2);

  // Tonneau : le côté écrasé part.
  const t = creerDegats();
  const bris = raclerDegats(t, 1, true, 4.5, 2018, "France");
  assert.ok(bris.includes("droite"));
  assert.equal(t.vitres.droite, 2);

  // Déterminisme à graine fixe.
  const d1 = creerDegats(), d2 = creerDegats();
  appliquerImpactDegats(d1, -0.5, -2.0, 10, false, { annee: 2016, pays: "France", graine: 123 });
  appliquerImpactDegats(d2, -0.5, -2.0, 10, false, { annee: 2016, pays: "France", graine: 123 });
  assert.deepEqual(d1.vitres, d2.vitres);
});

test("vitres : éclats bornés (<= 15, <= 7 en fluide, disparus en < 2 s)", () => {
  const scene = new THREE.Scene();
  const d = new SystemeDebris(scene);
  const nNorm = d.projeterVerre(0, 1, 0, 5, 0, 25, 42);
  assert.ok(nNorm > 0 && nNorm <= 15, `éclats normal=${nNorm}`);

  d.fluide = true;
  const nFluide = d.projeterVerre(0, 1, 0, 5, 0, 25, 42);
  assert.ok(nFluide > 0 && nFluide <= 7, `éclats fluide=${nFluide}`);

  // Après 2,05 s, tous les éclats sont expirés et le nuage est masqué.
  for (let i = 0; i < 125; i++) d.avancer(1 / 60, () => 0);
  const verreMesh = (d as unknown as { verre: { mesh: THREE.InstancedMesh } }).verre.mesh;
  assert.equal(verreMesh.visible, false, "éclats encore visibles après 2 s");
});

test("vitres : atlas partagé majoritairement clair, zéro triangle ajouté sur voiture intacte", () => {
  const tex = atlasVitres();
  assert.equal(tex.image.width, 512);
  assert.equal(tex.image.height, 512);
  const data = tex.image.data as Uint8Array;
  // Vérifie que la majorité du cadran (1, 0) feuilleté reste transparente (> 85 %).
  let clair = 0;
  for (let y = 0; y < 256; y++) {
    for (let x = 256; x < 512; x++) {
      if (data[(y * 512 + x) * 4 + 3] < 16) clair++;
    }
  }
  assert.ok(clair / (256 * 256) > 0.85, `tuile trop couverte : ${((1 - clair / (256 * 256)) * 100).toFixed(1)}%`);

  // Aucun triangle en plus sur les voitures les plus proches de la limite de 67 000.
  for (const id of ["hayama", "yamaneko", "shizuku"]) {
    const f = VOITURES.find((v) => v.id === id)!;
    const m = new ModeleVoiture(new Voiture(f));
    let tris = 0;
    m.racine.traverse((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (g && o.layers.isEnabled(0)) tris += g.getAttribute("position").count / 3;
    });
    assert.ok(tris <= 67_000, `${id} dépasse 67 000 triangles : ${tris}`);
  }

  // preparerVitres ne change pas le nombre de triangles.
  const g = new THREE.BoxGeometry(1.4, 0.7, 2.0).toNonIndexed();
  const nAvant = g.getAttribute("position").count;
  preparerVitres(g);
  assert.equal(g.getAttribute("position").count, nAvant);
  assert.ok(g.getAttribute("aVitreUv") && g.getAttribute("aVitreId"));
});

test("vitres : un modèle remplacé ne suit plus la vue intérieure", () => {
  const f = VOITURES.find((v) => v.id === "hayama")!, m = new ModeleVoiture(new Voiture(f)), d = creerDegats(), avant = VERRE.opacity;
  appliquerImpactDegats(d, 0, -2.0, 8.5, false, { annee: 2018, pays: "France", graine: 7 });
  m.montrerDegats(d, f.largeur, f.longueur);
  const verre = (m as unknown as { verre: THREE.Mesh }).verre, abimee = verre.material as THREE.Material;
  assert.notEqual(abimee, VERRE, "une vitre touchée prend sa propre matière");
  try {
    eclaircirVitres(true); assert.equal(abimee.opacity, VERRE.opacity, "tant que le modèle sert, sa vitre s'éclaircit avec les autres");
    m.liberer(); assert.equal(verre.material, VERRE);
    eclaircirVitres(false); assert.notEqual(abimee.opacity, VERRE.opacity, "la matière d'un modèle retiré restait tenue à jour à chaque image");
    // Le modèle ressert sans dommage : une nouvelle matière, de nouveau suivie.
    m.montrerDegats(d, f.largeur, f.longueur); assert.notEqual(verre.material, abimee); assert.equal((verre.material as THREE.Material).opacity, VERRE.opacity);
    m.liberer();
  } finally { VERRE.opacity = avant; }
});
