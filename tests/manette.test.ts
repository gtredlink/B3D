// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { calmerDirection, ChoixManette, doserFrein, doserGachette, doserStick, GestesMenu, mainStick, normaliser, poidsStick, tirerStick, voisine } from "../src/manette.ts";

const pad = (o: { index?: number; mapping?: string; axes?: number[]; b?: Record<number, number>; n?: number; id?: string } = {}) => ({
  id: o.id ?? "pad", index: o.index ?? 0, connected: true, mapping: o.mapping ?? "standard", axes: o.axes ?? [0, 0, 0, 0],
  buttons: Array.from({ length: o.n ?? 17 }, (_, i) => ({ value: o.b?.[i] ?? 0, pressed: (o.b?.[i] ?? 0) > 0.5 })),
}) as unknown as Gamepad;

test("manette : la disposition brute de Linux est ramenée au standard, gâchettes au repos comprises", () => {
  const vues = new Set<number>();
  // Avant tout appui le pilote annonce 0 : ce n'est pas une gâchette à moitié enfoncée.
  assert.equal(normaliser(pad({ mapping: "", n: 11, axes: [0, 0, 0, 0, 0, 0, 0, 0] }), vues).boutons[7], 0);
  const m = normaliser(pad({ mapping: "", n: 11, axes: [0.5, 0, -1, 0.2, 0, 1, -1, 0], b: { 7: 1 } }), vues);
  assert.equal(m.boutons[7], 1); assert.equal(m.boutons[6], 0); assert.equal(m.boutons[9], 1); assert.equal(m.boutons[14], 1); assert.equal(m.axes[2], 0.2);
});

test("manette : celle qu'on tient l'emporte sur une manette muette", () => {
  const c = new ChoixManette();
  assert.equal(c.lire([null, pad({ index: 1 }), pad({ index: 2, b: { 7: 1 } })])?.source.index, 2);
  assert.equal(c.lire([null, pad({ index: 1 }), pad({ index: 2 })])?.source.index, 2);
  assert.equal(c.lire([null]), null);
  assert.equal(c.lire([pad({ id: "Virtual mouse" })]), null);
});

test("menus à la manette : un pas par appui, répétition si on maintient, A et B sur le front", () => {
  const g = new GestesMenu(), bas = normaliser(pad({ b: { 13: 1, 0: 1 } }));
  let pas = 0, ok = 0;
  for (let i = 0; i < 60; i++) { const r = g.lire(bas, 1 / 60); pas += r.dy; ok += Number(r.valider); }
  assert.equal(ok, 1);
  assert.ok(pas >= 5 && pas <= 8, `${pas} pas en une seconde`);
  const cases = [{ x: 120, y: 0, w: 100, h: 40 }, { x: 0, y: 50, w: 100, h: 40 }, { x: 0, y: 100, w: 100, h: 40 }];
  const ici = { x: 0, y: 0, w: 100, h: 40 };
  assert.equal(voisine(ici, cases, 1, 0), 0); assert.equal(voisine(ici, cases, 0, 1), 1); assert.equal(voisine(ici, cases, -1, 0), -1);
});

test("manette : gâchettes progressives, stick précis au centre et plein en butée", () => {
  // Le navigateur annonce « enfoncé » dès 12 % de course : la valeur doit l'emporter.
  const g = { ...pad(), buttons: Array.from({ length: 17 }, (_, i) => ({ value: i === 7 ? 0.3 : 0, pressed: i === 7 })) } as unknown as Gamepad;
  assert.equal(normaliser(g).boutons[7], 0.3);
  assert.equal(doserFrein(0.03), 0); assert.equal(doserFrein(1), 1);
  assert.ok(doserFrein(0.5) < 0.4 && doserFrein(0.75) < 0.72, "le frein se dose sur toute la course");
  for (const f of [doserFrein, doserGachette]) assert.ok(f(0.95) - f(0.85) < 0.14, "pas de marche en fin de course, là où les pneus arrivent à leur limite");
  for (let v = 0.05; v < 1; v += 0.05) assert.ok(doserFrein(v + 0.05) >= doserFrein(v));
  assert.equal(doserGachette(0.03), 0); assert.equal(doserGachette(1), 1);
  assert.ok(doserGachette(0.3) > 0.1 && doserGachette(0.3) < 0.3 && doserGachette(0.7) > doserGachette(0.4));
  assert.equal(doserStick(0.05), 0); assert.equal(doserStick(-1), -1);
  assert.ok(doserStick(0.4) < 0.15 && doserStick(0.4, 1.6) > doserStick(0.4) && doserStick(0.4, 0.5) < doserStick(0.4));
  // Plus on va vite, plus le centre est calme ; la butée donne toujours tout, et la réponse reste croissante.
  for (const s of [0.5, 1, 1.6]) for (let v = 0.2; v < 0.95; v += 0.05) for (const [lent, vite] of [[3, 20], [20, 40]]) assert.ok(doserStick(v, s, vite) < doserStick(v, s, lent) && doserStick(v + 0.05, s, vite) > doserStick(v, s, vite));
  assert.ok(doserStick(0.3, 1, 36) < 0.025 && doserStick(0.5, 1, 36) < 0.2 && doserStick(0.5) > 0.18); assert.equal(doserStick(1, 1, 60), 1); assert.equal(doserStick(0.09), 0);
  assert.equal(calmerDirection(1, 50), 1); assert.equal(calmerDirection(-0.5, 0), -0.5); assert.ok(calmerDirection(0.5, 40) > 0.38 && calmerDirection(0.5, 40) < 0.5);
  assert.ok(mainStick(1, 40)[0] < mainStick(1, 0)[0] && mainStick(1, 40)[1] > 5, "le retour au centre reste prompt");
  // Lever la roue : seulement au-delà des trois quarts de la course vers soi.
  assert.equal(tirerStick(0.74), 0); assert.equal(tirerStick(-1), 0); assert.ok(tirerStick(0.76) > 0.5); assert.equal(tirerStick(1), 1);
});

test("stick gauche à moto : le poids suit la main sans déclencher de figure avant les trois quarts", () => {
  assert.equal(poidsStick(0, 0.15), 0); assert.ok(poidsStick(0, -0.5) > 0.2 && poidsStick(0, 0.5) < -0.2);
  for (let y = 0; y < 0.75; y += 0.05) assert.ok(Math.abs(poidsStick(0, y)) <= 0.51); assert.ok(poidsStick(0, 0.78) < -0.6); assert.equal(poidsStick(0, 1), -1); assert.equal(poidsStick(0, -1), 1);
  assert.ok(Math.abs(poidsStick(1, 0.6)) < Math.abs(poidsStick(0, 0.6)) * 0.6);
});
