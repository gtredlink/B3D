// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import test, { afterEach } from "node:test";
import { AppuisSecrets, charte, cheminMiniature, definirCharte, demanderCharte, reprendreCharte, reseau } from "../src/charte.ts";
import { ENSEIGNES } from "../src/enseignes.ts";
import { t } from "../src/langues.ts";
import { COUCHES_ANCIEN_AD, HAUT_ANCIEN_AD } from "../src/logoAd.ts";
import { carre, COUCHES_ANCIEN_BD, HAUT_ANCIEN_BD, LETTRES_BD } from "../src/logoBd.ts";

afterEach(() => definirCharte("bd"));
test("charte : BD par défaut, AD au choix, partout où le nom s'affiche", () => {
  assert.equal(charte(), "bd"); assert.equal(ENSEIGNES.ad.nom, "Garage BD"); assert.equal(ENSEIGNES.ad.devise, "C'est carré !"); assert.equal(t("Garages BD"), "Garages BD");
  definirCharte("ad"); assert.equal(ENSEIGNES.ad.nom, "Garage AD"); assert.equal(ENSEIGNES.ad.devise, "C'est sûr"); assert.equal(t("Tarif réseau BD : réparations −20 %"), "Tarif réseau AD : réparations −20 %"); assert.equal(reseau("ABDOS"), "ABDOS");
  definirCharte("n'importe quoi"); assert.equal(charte(), "bd");
});
test("charte : sept appuis rapprochés, puis BD de nouveau au lancement suivant", () => {
  const a = new AppuisSecrets(); for (let i = 0; i < 6; i++) assert.ok(!a.appuyer(i * 300)); assert.ok(a.appuyer(1800)); const lent = new AppuisSecrets(); for (let i = 0; i < 20; i++) assert.ok(!lent.appuyer(i * 2000));
  const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  demanderCharte(s, "ad"); reprendreCharte(s); assert.equal(charte(), "ad"); reprendreCharte(s); assert.equal(charte(), "bd");
});
test("charte : aucun texte du jeu ne nomme AD en dur", () => {
  const voir = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? voir(`${d}/${f}`) : f.endsWith(".ts") ? [`${d}/${f}`] : []));
  for (const f of [...voir("src"), "index.html"]) if (!/\/(charte|logoAd)\.ts$/.test(f)) assert.ok(!/(?<![\p{L}_])AD(?![\p{L}_])/u.test(readFileSync(f, "utf8")), f);
});
test("charte : photos des fourgons selon l'enseigne, présentes dans les deux chartes", () => {
  for (const c of ["bd", "ad"]) for (const id of ["emissaire", "emissaire_elec", "musette"]) { definirCharte(c); statSync(`public/${cheminMiniature("voiture", id)}`); }
  definirCharte("ad"); assert.equal(cheminMiniature("voiture", "gti7"), "miniatures/voiture/gti7.webp"); assert.ok(cheminMiniature("voiture", "musette").includes("/ad/"));
});
test("badge BD : lettres dans le carré rouge, trous dans les lettres", () => {
  const cadre = (l: readonly (readonly [number, number])[]) => [Math.min(...l.map((p) => p[0])), Math.max(...l.map((p) => p[0])), Math.min(...l.map((p) => p[1])), Math.max(...l.map((p) => p[1]))];
  const c = cadre(carre(336, 242, 20)); for (const { contour, trous } of LETTRES_BD) { const a = cadre(contour); assert.ok(a[0] > c[0] + 15 && a[1] < c[1] - 15 && a[2] > c[2] + 15 && a[3] < c[3] - 15); for (const q of trous!) { const b = cadre(q); assert.ok(b[0] > a[0] && b[1] < a[1] && b[2] > a[2] && b[3] < a[3]); } }
});
test("anciens badges : trois couches (fond, lettres, ronds rouges), tout dans le cadre, rond au creux de chaque lettre", () => {
  for (const [l, h] of [[COUCHES_ANCIEN_BD, HAUT_ANCIEN_BD], [COUCHES_ANCIEN_AD, HAUT_ANCIEN_AD]] as const) {
    assert.equal(l.length, 3); assert.equal(l[2].formes.length, 2);
    for (const { formes } of l) for (const { contour } of formes) for (const [x, y] of contour) assert.ok(Math.abs(x) <= 200.1 && Math.abs(y) <= h / 2 + 0.1, `${x} ${y}`);
  }
});
