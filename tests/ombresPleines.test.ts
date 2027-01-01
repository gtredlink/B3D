// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Ombres portées des véhicules : un volume plein pour les autos, un double léger pour les motos. `PART=i/n` ne contrôle qu'une part du catalogue. */
import assert from "node:assert/strict";
import { test } from "node:test";
import type * as THREE from "three";
import { combler, ecartOmbres, masqueOmbre, trouOmbre } from "../src/controleOmbre.ts";
import { TYPES } from "../src/trafic.ts";
import { MOTOS } from "../src/motos.ts";
import { VOITURES } from "../src/voitures.ts";
import { ModeleMoto } from "../src/modeleMoto.ts";
import { vraiModele } from "../src/modeleGares.ts";
import { ModeleUsager, ModeleVoiture } from "../src/modeleVoiture.ts";
import { alleger, estOmbre } from "../src/ombreLegere.ts";
import { OMBRE_SEULE } from "../src/ombres.ts";
import { Moto } from "../src/physique/moto.ts";
import { Voiture } from "../src/physique/voiture.ts";

/** Soleils : presque au zénith, de côté, de l'avant, et rasant de biais. */
const SOLEILS = [[0.05, 0.05], [1.2, 0.3], [-0.4, 1.4], [2.2, -0.8]] as const, PAS = 0.04;
const [i0, n0] = (process.env.PART ?? "1/1").split("/").map(Number), part = <T>(l: readonly T[]) => l.filter((_, k) => k % n0 === i0 - 1);
const seule = (m: THREE.Mesh) => m.layers.mask === 1 << OMBRE_SEULE;
/** Tôle, vitrage, roues et conducteur, comme s'ils portaient encore leur ombre. */
const vraie = (m: THREE.Mesh) => m.layers.isEnabled(0) && m.visible && !(m.material as THREE.Material & { blending: number }).polygonOffset && !m.userData.halo;
const pose = (f: (typeof VOITURES)[number], dedans = false) => { const v = new Voiture(f), m = new ModeleVoiture(v); v.y = f.cgHauteur; m.suivre(v, false, dedans); return m; };
const trous = (r: THREE.Object3D) => Math.max(...SOLEILS.map(([e, u]) => trouOmbre(r, e, u, PAS)));

test("autos : ombre pleine, légère et fidèle au contour, sur tout le catalogue", () => {
  const fautes: string[] = [];
  for (const f of part(VOITURES)) {
    const m = pose(f), r = m.racine; let n = 0; r.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh && q.castShadow) n += q.geometry.getAttribute("position").count / 3; });
    const a = trous(r); if (a > 0.04) fautes.push(`${f.id} : ${a.toFixed(3)} m² de jour dans l'ombre`); if (n > 1200) fautes.push(`${f.id} : ${n} triangles`);
    const e = Math.max(...SOLEILS.slice(0, 3).map(([x, y]) => ecartOmbres(combler(masqueOmbre(r, x, y, PAS, vraie, true)), masqueOmbre(r, x, y, PAS), PAS).moyen)); if (e > 0.11) fautes.push(`${f.id} : contour à ${(e * 100).toFixed(1)} cm`);
  }
  assert.deepEqual(fautes, []);
});
test("autos : pleine aussi vue du volant, où la tôle seule laissait passer le soleil par les vitres", () => {
  for (const f of part(VOITURES).filter((_, k) => k % 12 === 0)) { const a = trous(pose(f, true).racine); assert.ok(a < 0.13, `${f.id} : ${a.toFixed(3)} m²`); }
});
test("circulation et véhicules garés : ombre pleine, camions et bus compris", () => {
  part(TYPES.map((_, i) => i)).forEach((i) => {
    const t = TYPES[i]; if (t.deux || t.velo) return; const a = trous(new ModeleUsager(i, 0).racine), g = trous(vraiModele({ fiche: t.fiche ?? null, type: i, teinte: 0, sorte: "", L: t.L, l: t.l, h: t.h }).racine);
    assert.ok(a < 0.02 && g < 0.02, `${t.nom} : ${a.toFixed(3)} et ${g.toFixed(3)} m²`);
  });
});
test("auto accidentée : l'ombre suit la tôle, perd le pare-chocs avec elle et revient à la réparation", () => {
  const f = VOITURES.find((v) => v.visuel.carrosserie !== "bus")!, v = new Voiture(f), m = new ModeleVoiture(v); v.y = f.cgHauteur;
  const bouts = () => { m.suivre(v, false, false); m.suivre(v, false, false); m.racine.updateMatrixWorld(true); const p = m.racine.getObjectByName("volume d'ombre") as THREE.Mesh; p.geometry.computeBoundingBox(); return p.geometry.boundingBox!; };
  const neuf = bouts().min.z; m.retirerPiece("pareChocsAv"); const nu = bouts().min.z; assert.ok(nu > neuf + 0.02, `sans pare-chocs : ${neuf} puis ${nu}`);
  m.deformer(0, -v.gabarit.demiLongueur, 0, 1, 1.5); const plie = bouts().min.z; assert.ok(plie > nu + 0.1, `enfoncée : ${nu} puis ${plie}`); assert.ok(trous(m.racine) < 0.02);
  m.reparer(); assert.equal(bouts().min.z, neuf);
});
test("motos : l'ombre allégée garde le contour de la vraie, pilote et roues compris, sur tout le catalogue", () => {
  const fautes: string[] = [];
  for (const f of part(MOTOS)) {
    const m = new ModeleMoto(f), v = new Moto(f); v.y = f.cgHauteur; m.suivre(v, false, false);
    const portent: THREE.Mesh[] = []; m.racine.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh && q.castShadow && !(q as THREE.SkinnedMesh).isSkinnedMesh) portent.push(q); });
    const avant = SOLEILS.map(([e, u]) => masqueOmbre(m.racine, e, u, PAS / 2, (q) => portent.includes(q))); m.allegerOmbre(); let n = 0; m.racine.traverse((o) => { if (estOmbre(o)) n += (o as THREE.Mesh).geometry.index!.count / 3; else assert.ok(!(o as THREE.Mesh).isMesh || !o.castShadow); });
    const e = Math.max(...SOLEILS.map(([x, y], i) => ecartOmbres(avant[i], masqueOmbre(m.racine, x, y, PAS / 2, (q) => estOmbre(q) && seule(q) && !(q as THREE.SkinnedMesh).isSkinnedMesh), PAS / 2).moyen));
    if (e > 0.03) fautes.push(`${f.id} : contour à ${(e * 100).toFixed(1)} cm`); if (n > 8000) fautes.push(`${f.id} : ${n} triangles`);
  }
  assert.deepEqual(fautes, []);
});
test("index allégé : os et flancs d'un tube gardés, aucun triangle en double", () => {
  const m = new ModeleMoto(MOTOS[0]); m.racine.traverse((o) => { const q = o as THREE.SkinnedMesh; if (!q.isSkinnedMesh) return; const ix = alleger(q.geometry), os = q.geometry.getAttribute("skinIndex"), vus = new Set<number>(), tous = new Set<number>(); for (const i of ix) vus.add(os.getX(i)); for (let i = 0; i < os.count; i++) tous.add(os.getX(i)); assert.deepEqual([...vus].sort(), [...tous].sort()); });
});
