// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { MOTOS } from "../src/motos.ts";
import { ModeleMoto } from "../src/modeleMoto.ts";
import { Moto } from "../src/physique/moto.ts";
import { gabarit } from "../src/motoGabarit.ts";
import { portraitMoto } from "../src/motoPortraits.ts";
import { ANCIENNES, SIGNATURES } from "../src/motoFeux.ts";

const modernes = MOTOS.filter((f) => !ANCIENNES.has(f.id));

test("feux arrière : chaque moto moderne a sa signature, sans pavé par défaut", () => {
  for (const f of modernes) assert.ok(SIGNATURES[f.id], `${f.id} : pas de signature arrière`);
  for (const id of Object.keys(SIGNATURES)) assert.ok(MOTOS.some((f) => f.id === id), `${id} : signature sans moto`);
});

test("feux arrière : deux motos du même genre et de marques différentes ne se confondent pas", () => {
  // Au complet : feu (forme et taille), coque (celle du portrait, propre à la moto, ou celle de la signature) et bavette.
  const arriere = (id: string) => { const s = SIGNATURES[id]; return [s.forme, portraitMoto(id) ? id : s.coque ?? "origine", s.bavette].join(" / "); };
  for (const a of modernes) for (const b of modernes) {
    if (a.id >= b.id || gabarit(a).genre !== gabarit(b).genre || a.marque === b.marque) continue;
    assert.notEqual(arriere(a.id), arriere(b.id), `${a.id} et ${b.id} : même arrière (${arriere(a.id)})`);
  }
  // Et jamais deux fois la même lampe (forme et cotes) dans tout le parc.
  const lampes = modernes.map((f) => { const s = SIGNATURES[f.id]; return `${s.forme} ${s.l} ${s.h}`; });
  assert.deepEqual(lampes.filter((l, i) => lampes.indexOf(l) !== i), []);
});

test("feux arrière : dans l'axe, visibles de derrière et non enfouis", () => {
  const ecarts: string[] = [], ray = new THREE.Raycaster(), avant = new THREE.Vector3(0, 0, -1);
  for (const f of MOTOS) {
    if (!SIGNATURES[f.id]) continue;
    const m = new ModeleMoto(f), moto = new Moto(f); moto.y = f.cgHauteur; m.suivre(moto, false, false); m.racine.updateMatrixWorld(true);
    const feu = (m as unknown as { feuStop: THREE.Mesh }).feuStop, opaques: THREE.Mesh[] = [];
    m.racine.traverse((o) => { if (o instanceof THREE.Mesh && !(o instanceof THREE.SkinnedMesh) && o !== feu && !(o.material as THREE.Material).transparent) opaques.push(o); });
    const boite = new THREE.Box3().setFromObject(feu), c = boite.getCenter(new THREE.Vector3());
    if (Math.abs(c.x) > 0.004) ecarts.push(`${f.id} : hors de l'axe (${c.x.toFixed(3)})`);
    // Vu de derrière : des rayons sur les triangles de la face arrière de la lampe, sans rien d'opaque devant.
    const p = feu.geometry.getAttribute("position"), ix = feu.geometry.index, n = ix ? ix.count : p.count;
    let vue = 0, total = 0;
    for (let k = 0; k < n; k += 3) {
      const t = [0, 1, 2].map((j) => new THREE.Vector3().fromBufferAttribute(p, ix ? ix.getX(k + j) : k + j).applyMatrix4(feu.matrixWorld));
      const normale = t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0]));
      if (normale.z <= 0.7 * normale.length()) continue;
      for (const [a, b, d] of [[1 / 3, 1 / 3, 1 / 3], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]]) {
        const q = t[0].clone().multiplyScalar(a).addScaledVector(t[1], b).addScaledVector(t[2], d), poids = normale.z / 8;
        ray.set(q.clone().setZ(q.z + 3), avant); ray.far = 3 - 0.0005; total += poids;
        if (!ray.intersectObjects(opaques, false).length) vue += poids;
      }
    }
    if (!(vue >= 0.0009) || vue / total < 0.8) ecarts.push(`${f.id} : ${Math.round((100 * vue) / total)} % visible de dos, ${(vue * 1e4).toFixed(1)} cm²`);
    m.dispose();
  }
  assert.deepEqual(ecarts, []);
});
