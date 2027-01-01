// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Garde-fou contre les à-coups : budget commun par image, étapes courtes, rien de manquant devant soi à 250 km/h, véhicules bâtis dans un second fil. */
import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { aise, BUDGET_IMAGE, fermer, finir, IMAGE, libre, mener, ouvrir } from "../src/cadence.ts";
import { avecCampagne } from "../src/campagne.ts";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { avecFonds } from "../src/fondLieux.ts";
import { Atelier, AtelierEtale } from "../src/formes.ts";
import { creerUsager } from "../src/modeleVoiture.ts";
import { TYPES } from "../src/trafic.ts";
import { battre, brancher, type Commande, deballer, emballer, enAttente, fabriquer, prete } from "../src/usine.ts";

/** Horloge simulée : chaque lecture avance de `pas` ms. Les étapes sont comptées, pas chronométrées. */
function horloge<T>(pas: number, f: (lue: () => number) => T): T {
  const vraie = performance.now; let t = 0; performance.now = () => (t += pas); try { return f(() => t); } finally { performance.now = vraie; }
}

test("cadence : un seul budget pour toute l'image, une étape de dépassement au plus", () => horloge(0.25, () => {
  let faites = 0; const sansFin = function* () { for (;;) { faites++; yield; } };
  ouvrir(); assert.equal(mener(sansFin()), null); const n = faites; assert.equal(mener(sansFin()), null); assert.equal(libre(), false); assert.ok(n <= BUDGET_IMAGE / 0.25 && faites === n, `${n} puis ${faites}`); fermer(); assert.equal(aise(), false);
  ouvrir(); fermer(); assert.equal(aise(), true); assert.equal(libre(), true, "hors d'une image, rien n'est limité");
  const deux = function* () { yield IMAGE; yield; return 7; }; ouvrir(); const g = deux(); assert.equal(mener(g), null, "laisse passer l'image"); assert.deepEqual(mener(g), { fini: 7 }); fermer(); assert.equal(finir(deux()), 7);
}));

test("atelier étalé : la même géométrie que l'atelier ordinaire, pièce par pièce", () => {
  const M = new THREE.Matrix4().makeTranslation(1, 2, 3), garnir = <T extends Atelier>(a: T) => { a.boite([1, 2, 3], [0, 1, 0], 0x336699, [0.1, 0, 0]).tube([0, 0, 0], [0, 2, 1], 0.1, 0xff0000).bille(0.3, [1, 1, 1], 0x00ff00).ajouter(new THREE.ConeGeometry(1, 2, 7), 0x0000ff, M); return a; };
  const a = garnir(new Atelier()).geometrie(), e = garnir(new AtelierEtale()); M.identity(); let etapes = 0; const g = e.fondre(); let r = g.next(); while (!r.done) { etapes++; r = g.next(); }
  for (const n of ["position", "normal", "color"]) assert.deepEqual(r.value.getAttribute(n).array, a.getAttribute(n).array, n); assert.ok(etapes >= 4);
});

test("usine : le véhicule qui revient du second fil est celui qu'on aurait bâti sur place", () => {
  const auto = TYPES.findIndex((t) => t.fiche && !t.deux), moto = TYPES.find((t) => t.deux)!.fiche!, somme = (t: ArrayLike<number>) => { let s = 0; for (let i = 0; i < t.length; i++) s += t[i] * ((i % 7) + 1); return [t.length, s]; };
  const mesurer = (o: unknown): unknown => (o instanceof THREE.BufferGeometry ? [Object.entries(o.attributes).map(([k, a]) => [k, a.itemSize, somme(a.array)]), o.index && somme(o.index.array), o.groups, o.userData] : o instanceof THREE.Matrix4 ? [...o.elements] : o instanceof Map ? [...o].map(([k, v]) => [k, mesurer(v)]) : Array.isArray(o) ? o.map(mesurer) : o && typeof o === "object" ? Object.entries(o).map(([k, v]) => [k, mesurer(v)]) : o);
  for (const c of [{ genre: "auto", type: auto, teinte: 1 }, { genre: "moto", id: moto, teinte: 0 }] as Commande[]) {
    const fait = fabriquer(c), avant = mesurer(fait), T = new Set<ArrayBuffer>(), colis = structuredClone(emballer(fait, T), { transfer: [...T] }); assert.ok(T.size > 5); assert.deepEqual(mesurer(deballer(colis)), avant, c.genre);
  }
});

test("usine : le plus proche d'abord, les demandes abandonnées s'oublient, une panne rend la main au jeu", () => {
  const types = TYPES.map((t, i) => (t.fiche && !t.deux ? i : -1)).filter((i) => i >= 0), cmd = (k: number): Commande => ({ genre: "auto", type: types[k], teinte: 1 }), recues: number[] = []; let rendre: ((c: unknown) => void) | null = null;
  assert.equal(prete(cmd(9)), true, "sans second fil, on bâtit sur place");
  brancher((c, r) => { recues.push(types.indexOf((c as { type: number }).type)); rendre = r; });
  try {
    assert.equal(prete(cmd(5), 400), false); prete(cmd(6), 300); prete(cmd(7), 50); prete(cmd(5), 400); assert.deepEqual(recues, [5]); assert.equal(enAttente(), 3);
    const T = new Set<ArrayBuffer>(); rendre!(structuredClone(emballer(fabriquer(cmd(5)), T), { transfer: [...T] })); assert.equal(prete(cmd(5)), true); assert.deepEqual(recues, [5, 7], "le plus proche passe devant");
    assert.ok(creerUsager(types[5], 1).racine.children.length > 4);
    for (let i = 0; i < 700; i++) battre(); rendre!(null); assert.equal(prete(cmd(7)), true, "échec : bâti sur place"); assert.deepEqual(recues, [5, 7], "demande oubliée"); assert.equal(enAttente(), 0);
  } finally { brancher(null); }
});

test("à 250 km/h : travail borné à chaque image, jamais de trou devant", async () => {
  const ctx = new Proxy({}, { get: (_t, k) => (k === "canvas" ? {} : k === "measureText" ? (t: string) => ({ width: t.length * 12 }) : k === "getImageData" ? (_a: number, _b: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop() {} })), set: () => true }), g = globalThis as { document?: unknown; Path2D?: unknown }, avant = g.document;
  g.Path2D ??= class {}; g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {}, toDataURL: () => "" }) };
  try {
    const { DecorProcedural } = await import("../src/carte/renduMonde.ts"), d = genererMonde(42, "azur", "Grande Île d'Azur"), carte = avecCampagne(avecFonds(construireCarteMonde(d), d), d); let terrain = 0, sol = 0;
    const hT = carte.hauteurTerrainRendu!, hS = carte.hauteurSol; carte.hauteurTerrainRendu = (x, z) => { terrain++; return hT(x, z); }; carte.hauteurSol = (x, z) => { sol++; return hS(x, z); };
    const r = d.routes.filter((q) => q.autoroute && q.niveau === 0).reduce((a, b) => (b.points.at(-1)!.s > a.points.at(-1)!.s ? b : a)).points, decor = new DecorProcedural(d, carte), p = new THREE.Vector3(r[0].x, 0, r[0].z); decor.suivre(p, 0, true);
    // Une étape vaut 0,25 ms sur cette horloge : dix par image (seize en retard), quel que soit le nombre d'ouvrages en cours.
    horloge(0.25, () => {
      for (let i = 0; i < 700; i++) decor.suivre(p, i / 60); let i = 0, maxT = 0, maxS = 0, manqueT = Infinity, manqueS = Infinity;
      for (let s = 0; s < r.at(-1)!.s - 5; s += 250 / 3.6 / 60) {
        while (r[i + 1].s < s) i++; p.set(r[i].x, 0, r[i].z); terrain = sol = 0; decor.suivre(p, 10 + s / 70);
        maxT = Math.max(maxT, terrain); maxS = Math.max(maxS, sol); manqueT = Math.min(manqueT, decor.solManque * 240); manqueS = Math.min(manqueS, decor.secteurManque);
      }
      assert.ok(maxT > 0 && maxT <= 25 * 25, `${maxT} hauteurs de terrain en une image : une tuile par image, et rien de plus`);
      assert.ok(maxS < 900, `${maxS} lectures du sol en une image`);
      assert.ok(manqueT >= 700, `terrain absent à ${manqueT.toFixed(0)} m`); assert.ok(manqueS >= 2100, `secteur absent à ${manqueS.toFixed(0)} m`);
      console.log(`    terrain ${maxT}, sol ${maxS}, absents à ${manqueT.toFixed(0)} et ${manqueS.toFixed(0)} m`);
    });
    decor.dispose();
  } finally { g.document = avant; }
});
