// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Quartiers calculés dans le second fil : même géométrie que sur place, pose sans calcul lourd, repli quand le fil tombe. */
import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { avecCampagne } from "../src/campagne.ts";
import { calculateur } from "../src/carte/calculQuartiers.ts";
import { assezDeMemoire, type FilQuartiers } from "../src/carte/filQuartiers.ts";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { avecFonds } from "../src/fondLieux.ts";
import { avecFourgons } from "../src/fourgonsAd.ts";
import { deballer, emballer } from "../src/usine.ts";
import type { CalculSecteur } from "../src/carte/renduMonde.ts";

const g = globalThis as unknown as Record<string, unknown>, ctx = new Proxy({}, { get: (_t, k) => (k === "canvas" ? {} : k === "measureText" ? (t: string) => ({ width: t.length * 12 }) : k === "getImageData" ? (_a: number, _b: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop() {} })), set: () => true });
const sansPage = calculateur({ graine: 42, id: "azur", nom: "Grande Île d'Azur" }); // comme dans le second fil : ni page, ni image
const parFil = (x: number, z: number) => { const T = new Set<ArrayBuffer>(); return deballer(structuredClone(emballer(sansPage(x, z), T), { transfer: [...T] })) as CalculSecteur; };

test("second fil réservé aux appareils qui ont la mémoire et les cœurs", () => {
  assert.equal(assezDeMemoire(8, 8, false), true); assert.equal(assezDeMemoire(undefined, 8, false), true, "ordinateur qui ne dit rien");
  assert.equal(assezDeMemoire(undefined, 6, true), false, "téléphone qui ne dit rien"); assert.equal(assezDeMemoire(4, 8, false), false); assert.equal(assezDeMemoire(8, 2, false), false);
});

test("un quartier venu du second fil est celui qu'on aurait bâti sur place ; un fil tombé rend la main", async () => {
  g.Path2D ??= class {}; g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {}, toDataURL: () => "" }) };
  try {
    const { DecorProcedural } = await import("../src/carte/renduMonde.ts"), d = genererMonde(42, "azur", "Grande Île d'Azur"), carte = avecCampagne(avecFonds(avecFourgons(construireCarteMonde(d), d), d), d);
    const decor = new DecorProcedural(d, carte), interne = decor as unknown as { secteurs: Map<string, { x0: number; z0: number; groupe: THREE.Group | null; travail: unknown; calcul?: unknown; cles: string[] }>; libererSecteur(s: unknown): void; batirSecteur(s: unknown): Generator<unknown, void>; lotsMobilier: Map<string, unknown> };
    const releve = (s: { groupe: THREE.Group | null }) => { const l: unknown[] = []; s.groupe!.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; let h = 0; const im = o as THREE.InstancedMesh; for (const a of [...Object.values(o.geometry.attributes as Record<string, THREE.BufferAttribute>), ...(im.isInstancedMesh ? [im.instanceMatrix] : [])]) for (let i = 0; i < a.array.length; i++) h = (h * 31 + Math.round(a.array[i] * 1000)) | 0; l.push([o.castShadow, o.receiveShadow, (o.material as THREE.Material).type, (o.material as THREE.MeshStandardMaterial).color?.getHex(), h]); }); return l; };
    const batir = (s: unknown) => { const e = interne.batirSecteur(s); while (!e.next().done); };
    // Ville, autoroute et campagne : les secteurs les plus garnis de chaque genre
    const tous = [...interne.secteurs.values()], choisis = [...new Set(["batiments", "rails", "panneaux", "arbres", "noeuds"].map((k) => tous.reduce((a, b) => ((b as never as Record<string, unknown[]>)[k].length > (a as never as Record<string, unknown[]>)[k].length ? b : a))))];
    assert.ok(choisis.length >= 2);
    for (const s of choisis) {
      if (s.groupe) interne.libererSecteur(s); batir(s); const avant = releve(s), cles = [...s.cles]; interne.libererSecteur(s);
      s.calcul = parFil(s.x0, s.z0); batir(s); assert.deepEqual(releve(s), avant, `${s.x0},${s.z0}`); assert.deepEqual(s.cles, cles); assert.ok(cles.every((c) => interne.lotsMobilier.has(c))); interne.libererSecteur(s);
    }
    // Déroulé : deux demandes à la fois, les plus proches ; après une panne, tout se bâtit sur place.
    const loin = choisis[0], recues: ((c: CalculSecteur | null) => void)[] = [], fil: FilQuartiers = { pret: true, demander: (_x, _z, r) => { recues.push(r); }, fermer() {} }; decor.fil = fil;
    const p = new THREE.Vector3(loin.x0 + 750, 0, loin.z0 - 900); decor.suivre(p, 0); let surPlace = 0; const espion = decor as unknown as { calculerSecteur(s: unknown): unknown }, vrai = espion.calculerSecteur; espion.calculerSecteur = function (s) { surPlace++; return vrai.call(this, s); };
    for (let i = 0; i < 40; i++) decor.suivre(p, 0);
    assert.equal(recues.length, 2); assert.equal(surPlace, 0, "le fil du jeu ne calcule rien pendant que l'autre travaille"); fil.pret = false; for (const r of recues) r(null); for (let i = 0; i < 4000 && !(loin.groupe && !loin.travail); i++) decor.suivre(p, 0);
    assert.ok(loin.groupe && !loin.travail, "bâti sur place");
    // Horizon : tout le relief lointain, en peu de tuiles ; chacune annonce une sphère qui contient ses sommets, sinon elle disparaîtrait à tort.
    const horizon = decor.groupe.children.filter((o): o is THREE.Mesh => o.name === "horizon"), v = new THREE.Vector3(), n = horizon.reduce((t, m) => t + m.geometry.index!.count, 0), cote = Math.sqrt(n / 6);
    assert.ok(horizon.length > 20 && horizon.length <= 110, `${horizon.length} tuiles`); assert.ok(n > 150_000 && Number.isInteger(cote), "grille complète, aucun triangle perdu");
    for (const m of horizon) for (const i of m.geometry.index!.array) assert.ok(v.fromBufferAttribute(m.geometry.getAttribute("position"), i).distanceTo(m.geometry.boundingSphere!.center) <= m.geometry.boundingSphere!.radius + 0.01);
    decor.dispose();
  } finally { delete g.document; }
});
