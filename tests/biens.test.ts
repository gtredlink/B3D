// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Biens à vendre : partout sur l'île, accessibles, jamais deux pareils, et les anciens toujours là. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { avecCampagne, campagneDe } from "../src/campagne.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { libreDeSolide } from "../src/chemins.ts";
import { avecFonds, mondeDe } from "../src/fondLieux.ts";
import { avecFourgons } from "../src/fourgonsAd.ts";

import { construireMaison, couleursDe } from "../src/modeleHabitations.ts";
import { Guide } from "../src/itineraire.ts";
import { ECART_BIENS, regionDe, type Sorte, TRAITS, traitDe, VARIANTES } from "../src/habitations.ts";
import { logementsDe, SORTES_VENDUES } from "../src/logements.ts";

const { graine, id, nom } = MONDES_PRETS[0], d = genererMonde(graine, id, nom), avant = avecFonds(avecFourgons(construireCarteMonde(d), d), d), carte = avecCampagne(avant, d), H = campagneDe(carte)!.habitations, L = logementsDe(carte), V = H.maisons.filter((m) => m.vente !== undefined);
const loin = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** Biens des versions 0.1.59 à 0.1.63 : une partie peut les avoir achetés. */
const ACHETABLES = ["bourg:-2489:-1033", "bourg:8091:-1022", "bourg:4809:8823", "neuve:1918:6929", "chalet:-9837:969", "chalet:8956:-9375", "mas:-6579:7874", "mas:-7977:-6272", "villa:-2013:10224", "villa:9811:7978", "bastide:-9460:7922", "chateau:-2154:42", "appart:centre"];

test("biens : aucun identifiant perdu, noms distincts", () => {
  for (const id of ACHETABLES) assert.ok(L.some((l) => l.id === id), `${id} a disparu : les parties qui l'ont acheté le perdraient`);
  assert.equal(new Set(L.map((l) => l.nom)).size, L.length); assert.equal(L.length, V.length + 1);
});
test("biens : toutes les régions habitées, jamais deux voisins", () => {
  const sols = V.map((m) => regionDe(carte, m.x, m.z));
  // Un hameau peut porter le nom d'un lieu-dit : la région compte aussi couverte si un bien est tout près
  for (const m of H.maisons) assert.ok(sols.includes(regionDe(carte, m.x, m.z)) || V.some((q) => loin(q, m) < 3000), `rien à vendre vers ${regionDe(carte, m.x, m.z)}`);
  for (const m of H.maisons) assert.ok(V.some((q) => loin(q, m) < 4000), `rien à moins de 4 km de ${m.x | 0}, ${m.z | 0}`);
  const ancien = (m: (typeof V)[number]) => ACHETABLES.includes(`${m.sorte}:${Math.round(m.x)}:${Math.round(m.z)}`);
  for (const a of V) for (const b of V) if (a !== b && !(ancien(a) && ancien(b))) assert.ok(loin(a, b) > ECART_BIENS, `${a.sorte} et ${b.sorte} à ${loin(a, b) | 0} m`);
  assert.ok(new Set(sols).size >= 12, `${new Set(sols).size} régions`);
});
test("biens : deux ou trois par type, tous d'aspect différent", () => {
  for (const s of Object.keys(TRAITS) as Sorte[]) {
    const l = V.filter((m) => m.sorte === s); assert.equal(l.length, VARIANTES[s].length, s); assert.ok(l.length >= 2 && l.length <= 3); assert.equal(new Set(l.map((m) => m.vente)).size, l.length);
    assert.equal(new Set(l.map((m) => JSON.stringify(couleursDe(m)))).size, l.length); assert.equal(new Set(l.map((m) => { const t = traitDe(m); return JSON.stringify([t.maison, t.annexe, t.murs, t.tours, t.plat]); })).size, l.length, `${s} : volumes`);
    for (const m of l) for (const k of ["P", "w", "allee"] as const) assert.deepEqual(traitDe(m)[k], TRAITS[s][k], "terrain et entrée inchangés");
  }
});
test("biens : volumes dans le terrain, allée libre", () => {
  for (const s of Object.keys(VARIANTES) as Sorte[]) VARIANTES[s].forEach((_, vente) => {
    const t = traitDe({ sorte: s, vente }), ou = `${s} ${vente}`, [fond, a0, a1] = t.allee, tours = (t.tours ?? []).map(([u, v, r]) => [u - r, u + r, v - r, v + r] as const), pleins = [t.maison, ...(t.annexe ? [t.annexe] : []), ...tours], p = t.piscine;
    for (const [u0, u1, w0, w1] of [...pleins, ...(p ? [[p[0] - 1.6, p[1] + 1.6, p[2] - 1.6, p[3] + 1.6] as const] : [])]) assert.ok(u0 > 0.5 && u1 < t.P - 0.4 && w0 > -t.w + 0.4 && w1 < t.w - 0.4, `${ou} : déborde`);
    for (const [u0, , w0, w1] of pleins) assert.ok(u0 >= fond - 0.01 || w1 <= a0 + 0.2 || w0 >= a1, `${ou} : bâti dans l'allée`);
    if (p) for (const [, u1, w0, w1] of pleins) assert.ok(u1 <= p[0] - 1 || w1 < p[2] - 1 || w0 > p[3] + 1, `${ou} : piscine contre la maison`);
    for (const [u, v] of t.arbres) { assert.ok(!(u < fond && v > a0 - 0.6 && v < a1 + 0.6), `${ou} : arbre dans l'allée`); for (const [u0, u1, w0, w1] of pleins) assert.ok(u < u0 || u > u1 || v < w0 || v > w1, `${ou} : arbre dans un mur`); }
  });
});
test("biens : on arrive par la route ou un chemin et l'on se gare à l'entrée", () => {
  const gps = new Guide(carte.routes), dep = d.departs[0];
  for (const l of L) { const it = gps.tracer(dep.x, dep.z, l.x, l.z), vol = loin(dep, l); assert.ok(it && it.longueur < vol * 4 + 2500, `${l.nom} : GPS`); }
  for (const m of V) {
    const l = L.find((q) => q.id === `${m.sorte}:${Math.round(m.x)}:${Math.round(m.z)}`)!, e = mondeDe(m.fond.l, 0, m.fond.m * m.fond.plan!.acces); assert.ok(l, m.sorte); assert.equal(m.fond.plan!.autos!.length, 0);
    assert.ok(libreDeSolide(carte.autour(l.x, l.z), l.x, l.z, 1.2), `${l.nom} : entrée encombrée`); assert.ok(!carte.estDansEau?.(l.x, l.z));
    if (m.acces === "route") assert.ok(avant.bordRoute!(e.x, e.z) < 0.6, l.nom); else assert.ok(H.reseau.chemins.some((c) => c.pts.some((p) => loin(p, e) < 7)), `${l.nom} : sans chemin`);
    let n = 0; construireMaison(m, carte).traverse((o) => { const g = (o as unknown as { geometry?: { index: { count: number } | null; getAttribute(k: string): { count: number } } }).geometry; if (g) n += (g.index?.count ?? g.getAttribute("position").count) / 3; }); assert.ok(n < 6000, `${l.nom} : ${n} triangles`);
  }
});
test("biens : une plus belle sorte coûte plus cher, le prix suit l'emplacement", () => {
  const moyenne = (s: Sorte) => { const l = L.filter((q) => q.sorte === s); return l.reduce((a, q) => a + q.prix, 0) / l.length; }, S = Object.keys(SORTES_VENDUES) as Sorte[];
  S.forEach((s, i) => { if (i) assert.ok(moyenne(s) > moyenne(S[i - 1]), `${s} : ${moyenne(s)}`); for (const l of L.filter((q) => q.sorte === s)) assert.ok(l.prix > 0.78 * SORTES_VENDUES[s].prix && l.prix < 1.35 * SORTES_VENDUES[s].prix, `${l.nom} : ${l.prix}`); });
});
