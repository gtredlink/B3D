// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { assembler, geometries } from "../src/autoCaisse.ts";
import { eclairerTout, FEU, STOP, STOP_HALO, centres } from "../src/autoMatieres.ts";
import { geoStop, troisiemeFeu } from "../src/feuxStop.ts";
import { electroniqueDe } from "../src/physique/equipements.ts";
import { VOITURES } from "../src/voitures.ts";

const clarte = (m: THREE.MeshBasicMaterial) => 0.2126 * m.color.r + 0.7152 * m.color.g + 0.0722 * m.color.b;

test("feu stop : au moins trois fois plus clair que le feu de position, de jour comme de nuit", () => {
  for (const nuit of [0, 1]) {
    for (let i = 0; i < 200; i++) eclairerTout(nuit);
    assert.ok(clarte(STOP) > 3 * clarte(FEU), `nuit ${nuit} : ${clarte(STOP).toFixed(2)} contre ${clarte(FEU).toFixed(2)}`);
    assert.ok(STOP_HALO.opacity >= 0.45, "lueur visible en plein jour");
  }
});

test("troisième feu stop : sur les voitures récentes, au centre, à l'arrière et en hauteur ; jamais sur une ancienne", () => {
  let avec = 0; const fautes: string[] = [];
  for (const f of VOITURES) {
    const s = f.visuel, ca = assembler({ id: f.id, carrosserie: s.carrosserie, signature: s.signature, L: f.longueur, l: f.largeur, h: s.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: f.electrique }, s.couleur, 0.7, { bandes: s.bandes, aileron: s.aileron });
    const t = troisiemeFeu(ca), annee = electroniqueDe("voiture", f.id).annee; if (!t) continue; avec++;
    if (annee && annee < 1990) fautes.push(`${f.id} (${annee})`);
    if (Math.abs(t.x) > 0.01 || t.y < s.hauteur * 0.4 || t.y > s.hauteur + 0.03 || t.z < ca.c.zEssAr - 0.9 || t.z > ca.c.zAr + 0.05) fautes.push(`${f.id} mal placé : y ${t.y.toFixed(2)} z ${t.z.toFixed(2)}`);
    const g = geometries(ca.so), e = geoStop(centres(g.feu, 0.06), t); assert.ok(!Array.from(e.getAttribute("position").array).some(Number.isNaN), f.id);
  }
  assert.deepEqual(fautes, []); assert.ok(avec > VOITURES.length * 0.45, `${avec} voitures équipées`);
});
