// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Tôle froissée au second fil : même résultat que sur place, réponses périmées ignorées, reprise si le fil tombe. */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { Froisseur } from "../src/autoFroissage.ts";
import { ouvrirFilTole } from "../src/filTole.ts";

const G = globalThis as any, attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Faux second fil : le vrai code de l'ouvrier, les messages copiés comme le fait le navigateur. */
let instances: any[] = [], muet = false; const ici: any = (G.self = {}); await import("../src/toleOuvrier.ts");
G.Worker = class { onmessage: any; constructor() { instances.push(this); } postMessage(d: unknown) { const m = structuredClone(d); if (!muet) setTimeout(() => { ici.postMessage = (r: unknown) => this.onmessage?.({ data: structuredClone(r) }); ici.onmessage({ data: m }); }, 5); } terminate() {} };
const caisse = () => { const g = new THREE.BoxGeometry(1.7, 1.3, 4.2, 8, 6, 16).toNonIndexed(); g.translate(0, 0.75, 0); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count * 3).fill(0.6), 3)); return new THREE.Mesh(g); };
const frapper = (f: Froisseur) => f.frapper(0.2, -2.1, 0.1, 1, 0.5, 0.9);
const lire = (m: THREE.Mesh, nom: string) => Array.from(m.geometry.getAttribute(nom).array);
const finir = async (f: Froisseur) => { for (let k = 0; k < 12; k++) { await attendre(25); f.rafraichir(); } };

test("tôle : le second fil rend exactement la même carrosserie", async () => {
  const a = caisse(), neuve = lire(a, "position"); Froisseur.anime = false; frapper(new Froisseur([{ mesh: a }]));
  Froisseur.anime = true; ouvrirFilTole(); const b = caisse(), f = new Froisseur([{ mesh: b }]); frapper(f);
  assert.deepEqual(lire(b, "position"), neuve, "rien ne se calcule dans l'image du choc"); await finir(f);
  assert.notDeepEqual(lire(b, "position"), neuve); for (const n of ["position", "normal", "color", "uv"]) assert.deepEqual(lire(b, n), lire(a, n), n);
  assert.ok(Math.abs(a.geometry.boundingSphere!.radius - b.geometry.boundingSphere!.radius) < 1e-6);
});
test("tôle : réparée avant la réponse, la voiture reste neuve ; et plus de voitures que n'en garde le fil", async () => {
  const m = caisse(), neuve = lire(m, "position"), f = new Froisseur([{ mesh: m }]); frapper(f); f.reparer(); await finir(f); assert.deepEqual(lire(m, "position"), neuve);
  for (let k = 0; k < 16; k++) new Froisseur([{ mesh: caisse() }]); await attendre(250); frapper(f); await finir(f); assert.notDeepEqual(lire(m, "position"), neuve, "oubliée par le fil, elle est renvoyée");
});
test("tôle : fil tombé en route, le calcul reprend sur place", async () => {
  const m = caisse(), neuve = lire(m, "position"), f = new Froisseur([{ mesh: m }]); muet = true; frapper(f); instances.at(-1).onerror(); await finir(f); assert.notDeepEqual(lire(m, "position"), neuve);
});
