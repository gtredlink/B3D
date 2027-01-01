// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fatigueDe } from "../src/audio/usure.ts";
import { etablirDevis } from "../src/devis.ts";
import { MOTOS } from "../src/motos.ts";
import { voyantsDe } from "../src/pannes.ts";
import { contrainte, programmeDe } from "../src/programmes.ts";
import { causePrincipale, coutMoteur, type InstantMoteur, SuiviMoteur } from "../src/surregime.ts";
import { type Carnet, carnetNeuf, lireCarnet, LISTE_ORGANES } from "../src/usure.ts";
import { VOITURES } from "../src/voitures.ts";

const BASE: InstantMoteur = { regime: 0.5, gaz: 0.4, metres: 0, tourne: true, genre: "voiture", fois: 1, vidange: 15_000, contrainte: 1, cassable: true };
/** Roule `s` secondes ; rend l'instant de la casse, ou l'infini. */
function rouler(c: Carnet, s: number, i: Partial<InstantMoteur>, m = new SuiviMoteur()) {
  const dits: string[] = []; for (let t = 0; t < s; t += 0.05) { const e = m.pas(0.05, c, { ...BASE, ...i }); if (e === "casse") return { t, dits }; if (e) dits.push(`${e} ${t.toFixed(0)}`); } return { t: Infinity, dits };
}
test("rupteur : de brefs passages ne coûtent presque rien, le tenir des minutes casse le moteur après avoir prévenu", () => {
  const bref = carnetNeuf(); for (let k = 0; k < 120; k++) { rouler(bref, 0.5, { regime: 1, gaz: 1 }); } assert.ok(bref.moteur! < 0.06, `120 passages : ${bref.moteur}`);
  const tenu = carnetNeuf(), r = rouler(tenu, 600, { regime: 1, gaz: 1 }); assert.ok(r.t > 90 && r.t < 240, `casse à ${r.t} s`); assert.ok(r.dits.length === 1 && Number(r.dits[0].split(" ")[1]) < 15, r.dits.join());
  assert.equal(tenu.casse, true); assert.equal(causePrincipale(tenu), "trop de zone rouge");
  // Avant la casse : cliquetis, cognement et voyant.
  const mal = { ...carnetNeuf(), moteur: 0.8 }, f = fatigueDe(mal, "voiture", 1); assert.ok(f.moteur > 0.4 && f.bielle > 0.4); assert.ok(voyantsDe(mal, [], false).includes("moteur")); assert.equal(fatigueDe(carnetNeuf(), "voiture", 1).bielle, 0);
  assert.equal(fatigueDe(mal, "voiture", 1, true).bielle, 0, "électrique");
});
test("moteur : ni l'âge ni une conduite normale ne le cassent ; bac à sable et usure coupée non plus", () => {
  for (const genre of ["voiture", "moto"] as const) {
    const c = carnetNeuf(), m = new SuiviMoteur(); m.chaud = 1; for (let k = 0; k < 40_000; k++) { m.pas(0.05, c, { ...BASE, genre, metres: 1000, fois: 100 }); c.use.revision = Math.min(c.use.revision, 0.9); } assert.ok(c.moteur! <= 0.8 && !c.casse, `${genre} ${c.moteur}`);
  }
  const bac = carnetNeuf(); rouler(bac, 600, { regime: 1, gaz: 1, cassable: false }); assert.ok(!bac.casse && bac.moteur! <= 0.95);
  const sans = carnetNeuf(); rouler(sans, 600, { regime: 1, gaz: 1, fois: 0 }); assert.equal(sans.moteur, undefined);
});
test("moteur : préparé, poussé à froid ou mal vidangé, il s'use plus vite", () => {
  const u = (i: Partial<InstantMoteur>, chaud = 1, revision = 0.2) => { const c = carnetNeuf(), m = new SuiviMoteur(); m.chaud = chaud; c.use.revision = revision; rouler(c, 60, { regime: 0.8, gaz: 0.9, metres: 2, ...i }, m); return c.moteur!; };
  assert.ok(u({ contrainte: 3 }) > 1.5 * u({})); assert.ok(u({}, 0) > 1.5 * u({})); assert.ok(u({ metres: 40 }, 1, 2) > 3 * u({ metres: 40 }));
});
test("programmes : intervalles d'usine plausibles sur tout le parc, resserrés par la préparation, plus longs pour une électrique", () => {
  for (const [genre, l] of [["voiture", VOITURES], ["moto", MOTOS]] as const) for (const f of l) {
    const p = programmeDe(genre, f), fort = programmeDe(genre, f, { moteur: 3, turbo: 3, pneus: 3 });
    for (const k of LISTE_ORGANES) assert.ok(p[k] > 0 && fort[k] <= p[k] + 500, `${f.id} ${k}`);
    assert.ok(f.electrique ? p.revision >= 20_000 : p.revision >= 4_000 && p.revision <= 25_000, `${f.id} ${p.revision}`);
    if (!f.electrique) assert.ok(fort.revision >= 1_000 && fort.revision <= p.revision * 0.45, `${f.id} ${p.revision} → ${fort.revision}`);
  }
  assert.equal(contrainte(), 1); assert.ok(contrainte({ moteur: 3, turbo: 3 }) > 2.5);
});
test("devis : moteur à refaire ou à remplacer, prix selon le véhicule, jamais plus que le portefeuille quand il est cassé", () => {
  const d = (c: Carnet, credits: number) => etablirDevis({ carnet: c, elecs: [], electrique: false, sansEmbrayage: false, neuf: 20_000, genre: "voiture", facture: { total: 0, aPayer: 0, lignes: [] } as never, credits, difficulte: "moyen", tarifs: { reparation: 1, entretien: 1 } }).find((l) => l.cle === "moteur");
  assert.equal(d(carnetNeuf(), 1e6), undefined); const use = d({ ...carnetNeuf(), moteur: 0.7 }, 1e6)!, mort = d({ ...carnetNeuf(), moteur: 1, casse: true }, 1e6)!; assert.ok(use.prix < 0.5 * mort.prix); assert.equal(mort.urgence, "maintenant"); assert.equal(mort.prix, 4200);
  assert.equal(d({ ...carnetNeuf(), moteur: 1, casse: true }, 900)!.prix, 900);
  const prix = (n: number) => { const p = coutMoteur("voiture", n, true); return p.piece + p.main; }; assert.ok(prix(15_000) > 2_500 && prix(45_000) < 10_000 && prix(230_000) > 35_000);
  const vieux = lireCarnet({ km: 200_000, use: {} }); assert.ok(vieux.moteur! > 0.2 && vieux.moteur! < 0.5 && !vieux.casse);
});
