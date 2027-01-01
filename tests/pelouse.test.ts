// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Bord du plateau de Port-Azur : de l'herbe hors des rues et des immeubles, et des champs qui ne passent pas sous la dalle. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { avecCampagne, campagneDe } from "../src/campagne.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { PAS_PELOUSE } from "../src/carte/pelouse.ts";
import { avecFonds, mondeDe } from "../src/fondLieux.ts";
import { avecFourgons } from "../src/fourgonsAd.ts";

const { graine, id, nom } = MONDES_PRETS[0], d = genererMonde(graine, id, nom), carte = avecCampagne(avecFonds(avecFourgons(construireCarteMonde(d), d), d), d), P = carte.pelouseVille!(), C = campagneDe(carte)!;
test("pelouse de Port-Azur : jamais dans une rue ni sous un immeuble, moins adhérente que la dalle", () => {
  let n = 0; P.cases.forEach((v, k) => { if (!v) return; n++; const x = P.x0 + (Math.floor(k / P.m) + 0.5) * PAS_PELOUSE, z = P.z0 + ((k % P.m) + 0.5) * PAS_PELOUSE; assert.ok(carte.bordRoute!(x, z) >= 9); assert.ok(d.batiments.every((b) => Math.hypot(b.x - x, b.z - z) > Math.min(b.largeur, b.profondeur) / 2 + 3)); if (n % 400 === 1) assert.ok(carte.lireSol(x, z).mu < 0.88, `sol en ${x | 0}, ${z | 0}`); });
  const part = n / P.cases.length; assert.ok(part > 0.03 && part < 0.5, `${(part * 100).toFixed(0)} % du plateau`);
});
test("champs : la nappe suit le sol visible, dalle de la ville comprise", () => {
  let vus = 0; for (const p of C.champs.parcelles) for (const [u, w] of p.coins) { const q = mondeDe(p.l, u * 0.95, w * 0.95); if (!carte.surPlateauVille!(q.x, q.z)) continue; vus++; assert.ok(C.facette(q.x, q.z) >= carte.hauteurSol(q.x, q.z) - 0.01); }
  assert.ok(vus > 0, "au moins un champ déborde sur le plateau");
});
