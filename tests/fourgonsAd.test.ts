// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { enseigneDe, habillerGarages } from "../src/enseignes.ts";
import { avecFourgons, estVegetal, fourgonsDe, marquerAnciennes, placerFourgon } from "../src/fourgonsAd.ts";
import { obstaclesGarage, type Garage } from "../src/garage.ts";
import { TYPES } from "../src/trafic.ts";
import { voitureParId } from "../src/voitures.ts";

// L'île du jeu, et une autre jamais proposée : rien ne doit tenir à un numéro de garage.
const mondes = [MONDES_PRETS[0], { graine: 7, id: "essai", nom: "Île d'essai" }].map((p) => { const d = genererMonde(p.graine, p.id, p.nom), brute = construireCarteMonde(d); return { d, brute, carte: avecFourgons(brute, d) }; });
const ad = (l: readonly Garage[]) => l.filter((g) => enseigneDe(g) === "ad");

test("ancienne enseigne : exactement deux garages AD, en pleine campagne et loin l'un de l'autre", () => {
  for (const { d } of mondes) {
    const a = d.garages.filter((g) => g.epoque); assert.equal(a.length, 2, d.id); assert.ok(a.every((g) => g.propre === "ad"));
    for (const g of a) assert.ok(Math.min(...d.batiments.map((b) => Math.hypot(b.x - g.x, b.z - g.z))) > 400, `${d.id} : ${g.nom} est en ville`);
    assert.ok(Math.hypot(a[0].x - a[1].x, a[0].z - a[1].z) > 1000, `${d.id} : les deux anciens se touchent`);
    // Indépendant de l'ordre et répétable ; la carte peut s'agrandir, il en reste deux
    const noms = a.map((g) => g.id).sort(), melange = [...d.garages].reverse(); marquerAnciennes(melange, d.batiments); assert.deepEqual(d.garages.filter((g) => g.epoque).map((g) => g.id).sort(), noms);
    const plus = [...d.garages.map((g) => ({ ...g })), { id: "neuf", nom: "", propre: "ad", x: 40000, z: 0, cap: 0 } as Garage]; marquerAnciennes(plus, d.batiments); assert.equal(plus.filter((g) => g.epoque).length, 2);
  }
});

test("un fourgon à côté de chaque garage AD, à l'enseigne du garage, posé à plat, hors des accès", () => {
  for (const { d, brute, carte } of mondes) {
    const l = fourgonsDe(d.garages); assert.equal(l.length, ad(d.garages).length); assert.equal(new Set(l.map((f) => f.garage)).size, l.length);
    assert.deepEqual(l.filter((f) => f.fiche === "musette").map((f) => f.garage.id), d.garages.filter((g) => g.epoque).map((g) => g.id)); assert.equal(new Set(l.map((f) => f.fiche)).size, 3, "thermique, électrique et ancien");
    for (const f of l) {
      const ctx = `${d.id} ${f.garage.id}`, q = voitureParId(f.fiche!), g = f.garage, s = Math.sin(f.cap), c = Math.cos(f.cap), hs: number[] = [];
      assert.deepEqual(placerFourgon(g, brute.hauteurSol, brute.bordRoute!, brute.autour), f, ctx); assert.ok(Math.hypot(f.x - g.x, f.z - g.z) < 14, ctx);
      for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
        const x = f.x + (s * a * q.longueur) / 2 + (c * b * q.largeur) / 2, z = f.z - (c * a * q.longueur) / 2 + (s * b * q.largeur) / 2; hs.push(brute.hauteurSol(x, z));
        assert.ok(brute.bordRoute!(x, z) > 0.5, `${ctx} : sur la chaussée ou la bretelle`);
        const dx = x - g.x, dz = z - g.z, lo = dx * Math.sin(g.cap) - dz * Math.cos(g.cap), la = dx * Math.cos(g.cap) + dz * Math.sin(g.cap); assert.ok(la > 3, `${ctx} : dans la baie`);
        for (const o of obstaclesGarage(g)) if (o.forme === "boite" && o.dl > 1) assert.ok(Math.abs(lo) > o.dL + 0.3 || la > 4.75 + o.dl + 0.3, `${ctx} : dans l'atelier`);
      }
      assert.ok(Math.max(...hs) - Math.min(...hs) < 0.9, `${ctx} : pente ${(Math.max(...hs) - Math.min(...hs)).toFixed(2)}`);
      const o = carte.autour(f.x, f.z), ici = o.filter((k) => k.nom === "le fourgon du garage"); assert.equal(ici.length, 1, ctx); const k = ici[0]; assert.ok(k.forme === "boite" && k.dl * 2 === q.largeur && k.dL * 2 === q.longueur);
      assert.ok(!o.some((k) => estVegetal(k) && k.forme === undefined && Math.hypot(k.x - f.x, k.z - f.z) < 4), `${ctx} : arbre dans le fourgon`);
    }
  }
});

test("bac à sable : les indépendants passent au réseau et reçoivent leur fourgon, deux anciennes enseignes toujours", () => {
  const { d, carte } = mondes[0], indep = d.garages.find((g) => g.propre !== "ad" && g.propre !== "moto")!, avant = fourgonsDe(d.garages).length;
  habillerGarages(d.garages, true); const l = fourgonsDe(d.garages), f = l.find((q) => q.garage === indep)!; assert.ok(l.length > avant && f); assert.ok(carte.autour(f.x, f.z).some((o) => o.nom === "le fourgon du garage")); assert.equal(ad(d.garages).filter((g) => g.epoque).length, 2);
  habillerGarages(d.garages, false); assert.equal(fourgonsDe(d.garages).length, avant); assert.ok(!carte.autour(f.x, f.z).some((o) => o.nom === "le fourgon du garage"));
});

test("circulation : fourgons AD peu fréquents, l'ancien encore plus rare, toujours blancs", () => {
  const part = (id: string) => TYPES.find((g) => g.fiche === id)!.part / TYPES.reduce((n, g) => n + g.part, 0), [t, e, v] = ["emissaire", "emissaire_elec", "musette"].map(part);
  assert.ok(t + e < 0.04 && t > 0.005 && e > 0.005 && v < e / 3 && v > 0.001, `${t} ${e} ${v}`); for (const id of ["emissaire", "emissaire_elec", "musette"]) assert.ok(TYPES.find((g) => g.fiche === id)!.livree);
});
