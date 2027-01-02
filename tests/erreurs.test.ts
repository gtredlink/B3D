// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Erreur répétée : remise à neuf par étapes, cause gardée sans adresse, abandon seulement en dernier. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { ABANDON, lireErreur, Rattrapage, resumer, retenir } from "../src/erreurs.ts";

const boite = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const lieu = () => ({ version: "1", carte: "essai", x: 1, z: 2 });

test("erreur répétée : chaque étape une fois, puis le jeu repart dès que la cause est partie", () => {
  let panne = 2; const faites: number[] = [], r = new Rattrapage(boite(), [0, 1, 2].map((k) => () => { faites.push(k); panne--; }), lieu);
  for (let i = 0; i < 200; i++) if (panne > 0) assert.equal(r.ratee(new Error("x")), false); else r.bonne();
  assert.deepEqual(faites, [0, 1]);
});
test("erreur répétée : rien n'y fait, l'abandon n'est dit qu'une fois ; une étape qui échoue n'arrête rien", () => {
  const avant = console.error; console.error = () => {}; let dit = 0; const r = new Rattrapage(null, [() => { throw new Error("étape"); }], lieu);
  for (let i = 0; i < ABANDON * 3; i++) if (r.ratee(new Error("x"))) dit++; console.error = avant; assert.equal(dit, 1);
});
test("erreur répétée : la cause est relue au lancement suivant, sans adresse", () => {
  const s = boite(), e = new TypeError("lecture de 'r'"); e.stack = "TypeError\n at a (https://exemple.fr/b3d/assets/index-X.js:12:34)"; new Rattrapage(s, [], lieu).ratee(e);
  const l = lireErreur(s)!; assert.match(l.quoi, /TypeError : lecture/); assert.match(l.ou, /index-X\.js:12:34/); assert.ok(!/https|exemple/.test(JSON.stringify(l))); assert.equal(l.carte, "essai"); assert.equal(resumer("rien").ou, "");
});
test("état illisible : seuls les nombres perdus sont remis, le reste suit sa vie", () => {
  const v = { x: 1, y: 2, roues: [{ w: 3 }, { w: 4 }], nom: "a", libre: NaN }, rendre = retenir(v); v.x = NaN; v.y = 9; v.roues[1].w = NaN;
  assert.equal(rendre(), 2); assert.deepEqual(v, { x: 1, y: 9, roues: [{ w: 3 }, { w: 4 }], nom: "a", libre: NaN });
});
