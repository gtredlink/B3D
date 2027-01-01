// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { placesDe } from "../outils/banquettes.ts";
import { assembler } from "../src/autoCaisse.ts";
import { habitacle } from "../src/autoHabitacle.ts";
import { emportVehicule } from "../src/livraisons.ts";
import { enfantsDe, geoClients, placesClients } from "../src/passagers.ts";
import { VOITURES } from "../src/voitures.ts";

// PART=i/n : une part du parc seulement, pour chercher en parallèle.
const [part, parts] = (process.env.PART ?? "0/1").split("/").map(Number);
test("taxi : dans toutes les voitures, les clients sont assis sous le pavillon et entre les portières", () => {
  const maux: string[] = [], sans: string[] = [];
  for (const [i, f] of VOITURES.entries()) {
    if (i % parts !== part) continue;
    const v = f.visuel, ca = assembler({ id: f.id, carrosserie: v.carrosserie, signature: v.signature, L: f.longueur, l: f.largeur, h: v.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: f.electrique, moteur: f.architecture }, v.couleur, 0.5); if (ca.secours) continue;
    const h = habitacle(ca, { places: placesDe(f), sport: false, ancien: v.carrosserie === "classique", electrique: Boolean(f.electrique), ecossais: false, meplat: false, fin: 1 }), n = f.passagers ?? placesDe(f) - 1; if (n < 1) continue;
    const l = placesClients(ca, h, n), veut = emportVehicule("voiture", f.id).passagers; if (l.length < veut) sans.push(`${f.id} ${l.length}/${veut}`);
    const g = geoClients(ca, h, n, n, 5)!, p = g.getAttribute("position"), T = new THREE.Vector3(); let haut = -9, cote = -9, tri = p.count / 3;
    for (let i = 0; i < p.count; i++) {
      const x = Math.abs(p.getX(i)), y = p.getY(i), z = p.getZ(i); if (h.toit < 90) haut = Math.max(haut, y - ca.carene.surDessus(Math.min(z, ca.c.zAr - 0.02), x, T).y);
      cote = Math.max(cote, x - (y <= ca.carene.haut(z) ? ca.carene.flanc(z, Math.max(y, ca.t.garde + 0.1)) : h.toit < 90 ? ca.carene.vitre(z, y) : 9));
    }
    if (haut > 0 || cote > 0) maux.push(`${f.id} : toit ${haut.toFixed(3)} côté ${cote.toFixed(3)}`);
    for (const q of l) if (Math.min(0.67, q.toit - 0.145 - q.y) < 0.4) maux.push(`${f.id} : ${q.arriere ? "arrière" : "avant"} ${q.x.toFixed(2)}, tête à ${(q.toit - 0.145 - q.y).toFixed(2)} du coussin`);
    assert.ok(tri < 9000, `${f.id} : ${tri} triangles`);
  }
  console.log("places manquantes :", sans.join(", ")); assert.deepEqual(maux, []);
});
test("taxi : pas d'enfant sans adulte", () => { assert.equal(enfantsDe("Famille au complet", 4), 2); assert.equal(enfantsDe("Mère et enfant fiévreux", 2), 1); assert.equal(enfantsDe("Médecin de garde", 1), 0); });
