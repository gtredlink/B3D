// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { assembler } from "../src/autoCaisse.ts";
import type { Bouche } from "../src/flammes.ts";
import { ModeleMoto } from "../src/modeleMoto.ts";
import { MOTOS } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";
import { MOTOS_FLAMMES, VOITURES_A_FLAMMES } from "../src/petarades.ts";
import { VOITURES } from "../src/voitures.ts";

(globalThis as { document?: unknown }).document ??= { createElement: () => ({ getContext: () => null }) };

/** Chaque départ de flamme est au bout d'un tube dessiné, à son diamètre, et rien ne le bouche. */
function verifier(id: string, sorties: readonly Bouche[], sommets: ArrayLike<number>) {
  assert.ok(sorties.length > 0, `${id} : crache des flammes sans sortie d'échappement`);
  const v = new THREE.Vector3(), d = new THREE.Vector3();
  sorties.forEach((b, k) => {
    const autour = new Set<number>(); let devant = 0;
    for (let i = 0; i < sommets.length; i += 3) {
      d.subVectors(v.set(sommets[i], sommets[i + 1], sommets[i + 2]), b); const t = d.dot(b.axe), r = d.addScaledVector(b.axe, -t).length();
      if (Math.abs(t) < 0.03 && r > 0.6 * b.rayon && r < 1.8 * b.rayon) autour.add(Math.floor(((Math.atan2(d.y, Math.abs(b.axe.x) > 0.7 ? d.z : d.x) + Math.PI) / Math.PI) * 4) % 8);
      if (t > 0.03 && t < 0.25 && r < 0.7 * b.rayon) devant++;
    }
    assert.equal(autour.size, 8, `${id} : flamme ${k + 1} hors d'un tube (${b.toArray().map((q) => q.toFixed(2))})`); assert.equal(devant, 0, `${id} : flamme ${k + 1} à travers une pièce`);
  });
}

test("flammes : chaque voiture les crache par ses vrais tubes", () => {
  for (const id of VOITURES_A_FLAMMES) {
    const f = VOITURES.find((q) => q.id === id)!, ca = assembler({ id, carrosserie: f.visuel.carrosserie, signature: f.visuel.signature, L: f.longueur, l: f.largeur, h: f.visuel.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: f.electrique }, f.visuel.couleur, 1), p = new Float32Array(ca.so.nt * 9);
    for (let t = 0; t < ca.so.nt; t++) for (let k = 0; k < 3; k++) for (let a = 0; a < 3; a++) p[t * 9 + k * 3 + a] = ca.so.v[t * 27 + k * 9 + a];
    verifier(id, ca.bouches ?? [], p);
  }
});

test("flammes : chaque moto les crache par ses vrais silencieux, tous et rien qu'eux", () => {
  const nombre: Record<string, number> = { quatuor750: 4, goeland900: 4, goliath: 4, custom: 2, chacal: 1, panigale_v4: 2, trail: 2, sportive: 1 };
  for (const id of MOTOS_FLAMMES) {
    const m = new ModeleMoto(MOTOS.find((f) => f.id === id)!), p: number[] = [], sorties = m.flammes?.sorties ?? [];
    for (const o of (m as unknown as { caisse: THREE.Group }).caisse.children) if ((o as THREE.Mesh).isMesh && !o.userData.halo) { const a = (o as THREE.Mesh).geometry.getAttribute("position"); for (let i = 0; i < a.count; i++) p.push(a.getX(i), a.getY(i), a.getZ(i)); }
    verifier(id, sorties, p); if (nombre[id]) assert.equal(sorties.length, nombre[id], `${id} : nombre de sorties`);
  }
});

test("vue guidon : l'œil est devant tout le corps du pilote et au-dessus du compteur, sur toutes les motos", () => {
  for (const f of MOTOS) for (const vitesse of [0, 55]) {
    const v = new Moto(f), m = new ModeleMoto(f); v.u = vitesse; m.suivre(v, false, true); m.suivre(v, false, true); m.racine.updateMatrixWorld(true);
    const q = m as unknown as { caisse: THREE.Group; casque: THREE.Object3D; epaules: THREE.Object3D[]; ecran: THREE.Object3D }, o = q.caisse.localToWorld(new THREE.Vector3(...(q.caisse.userData.guidon as [number, number, number]))), monde = (x: THREE.Object3D) => x.getWorldPosition(new THREE.Vector3());
    for (const [nom, x, marge] of [["casque", q.casque, 0.12], ["épaule", q.epaules[0], 0.08], ["épaule", q.epaules[1], 0.08]] as const) assert.ok(monde(x).z - o.z > marge, `${f.id} à ${vitesse} m/s : ${nom} à ${(monde(x).z - o.z).toFixed(2)} m de l'œil`);
    const e = monde(q.ecran), bas = Math.atan2(o.y - e.y, o.z - e.z) * 57.3; assert.ok(e.z < o.z - 0.1 && bas > 12 && bas < 41, `${f.id} : compteur à ${bas.toFixed(0)}° sous l'horizon`);
  }
});
