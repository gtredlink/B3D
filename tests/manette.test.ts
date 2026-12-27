import assert from "node:assert/strict";
import { test } from "node:test";
import { ChoixManette, doserFrein, doserGachette, doserStick, GestesMenu, normaliser, tirerStick, voisine } from "../src/manette.ts";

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
  assert.ok(doserFrein(0.75) < 0.5 && doserFrein(0.9) < 0.75, "le frein ne bloque qu'en fin de course");
  for (let v = 0.05; v < 1; v += 0.05) assert.ok(doserFrein(v + 0.05) >= doserFrein(v));
  assert.equal(doserGachette(0.03), 0); assert.equal(doserGachette(1), 1);
  assert.ok(doserGachette(0.3) > 0.1 && doserGachette(0.3) < 0.3 && doserGachette(0.7) > doserGachette(0.4));
  assert.equal(doserStick(0.05), 0); assert.equal(doserStick(-1), -1);
  assert.ok(doserStick(0.4) < 0.15 && doserStick(0.4, 1.6) > doserStick(0.4) && doserStick(0.4, 0.5) < doserStick(0.4));
  // Lever la roue : seulement au-delà des trois quarts de la course vers soi.
  assert.equal(tirerStick(0.74), 0); assert.equal(tirerStick(-1), 0); assert.ok(tirerStick(0.76) > 0.5); assert.equal(tirerStick(1), 1);
});
