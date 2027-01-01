// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { VOITURES } from "../src/voitures.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { ModeleVoiture } from "../src/autoJoueur.ts";

/** Dépassement du pneu sur la tôle au-dessus de la roue, en mètres. */
function debord(f: (typeof VOITURES)[number]): number {
  const m = new ModeleVoiture(new Voiture(f)); m.racine.updateMatrixWorld(true);
  const roues = (m as unknown as { roues: { pivot: THREE.Group; roue: THREE.Mesh; z: number }[] }).roues, siens = new Set<THREE.Object3D>(), tole: THREE.Mesh[] = [];
  for (const r of roues) r.pivot.traverse((x) => siens.add(x));
  m.racine.traverse((x) => { if (x instanceof THREE.Mesh && x.visible && !siens.has(x) && !(x.material as THREE.Material).transparent) tole.push(x); });
  const r = roues[1], b = new THREE.Box3().setFromObject(r.roue); let bord = 0;
  for (const dy of [0.05, 0.09, 0.13]) for (const dz of [-0.06, 0.06]) bord = Math.max(bord, new THREE.Raycaster(new THREE.Vector3(3, b.max.y + dy, r.z + dz), new THREE.Vector3(-1, 0, 0)).intersectObjects(tole, false)[0]?.point.x ?? 0);
  return b.max.x - bord;
}
// Roues découvertes ou garde-boue à part, et la `kitsune`, dont le dessin est validé tel quel.
test("tout le parc se construit, bus et secours compris", () => { for (const f of VOITURES.filter((v) => /Bus|Secours/.test(v.categorie) || v.kart)) assert.ok(new ModeleVoiture(new Voiture(f)).racine, f.id); });
const LISTE = VOITURES.filter((f) => !f.kart && f.id !== "criquet" && f.id !== "kitsune" && !/Bus|Secours/.test(f.categorie));
for (let k = 0; k < 4; k++) test(`pneus avant sous l'aile, ${k + 1} sur 4`, () => {
  for (const f of LISTE.filter((_, i) => i % 4 === k)) { const d = debord(f); assert.ok(d < (f.visuel.carrosserie === "supercar" ? 0.032 : 0.02), `${f.id} : le pneu avant dépasse de ${(d * 1000).toFixed(0)} mm`); }
});
