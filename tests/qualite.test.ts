// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ShaderChunk } from "three";
import { brumeRonde, fondBrume } from "../src/brume.ts";
import { accorder, circulationTenue, composer, CURSEURS_IMAGE, qualiteDepart, lireGraphismes, MOYENS, apresArret, reprendreQualite, QualiteAuto, lireResolution, ratioRendu, resolutionMax } from "../src/qualite.ts";
test("qualité d'image : chaque cran demande plus que le précédent, et Fluide borne la circulation", () => {
  const Q = ["fluide", "moyen", "hd", "ultra"] as const, ordre = ["aucune", "legere", "normale", "dense", "ultra"];
  for (let i = 1; i < Q.length; i++) for (const k of ["finesse", "ombre", "passants", "flaneurs", "usagers", "brume", "arbres", "usagerFin"] as const) assert.ok(MOYENS[Q[i]][k] >= MOYENS[Q[i - 1]][k], `${Q[i]} : ${k}`);
  assert.equal(circulationTenue("ultra", MOYENS.fluide.circulation, ordre), "normale"); assert.equal(circulationTenue("legere", MOYENS.fluide.circulation, ordre), "legere"); assert.equal(circulationTenue("ultra", MOYENS.moyen.circulation, ordre), "ultra");
  // Un arbre caché n'est jamais un obstacle proche, même au plus bas du curseur : il rapetisse à partir de 80 % de la distance.
  assert.ok(CURSEURS_IMAGE.arbres.min * 0.8 >= 120 && MOYENS.fluide.arbres <= MOYENS.fluide.brume); assert.equal(CURSEURS_IMAGE.brume.min, 400); assert.equal(MOYENS.fluide.brume, 600);
  for (const b of [400, 600, 1200, 2400, 3600]) assert.ok(fondBrume(b, 1) < b && fondBrume(b, 1) <= 1200 && Math.abs(fondBrume(b, 0) - b) < 1e-9, "la pluie rapproche toujours la brume");
});

/** Roule `s` secondes sur un appareil dont chaque qualité prend `ms`, écran à 60 Hz. */
function rouler(a: QualiteAuto, q: "fluide" | "moyen" | "hd", ms: Record<string, number>, s: number, ecran = 1000 / 60, facteur = (t: number) => (t > ecran * 1.05 ? 0.73 : 1)) {
  const suite: string[] = [q]; let c: string = q; for (let t = 0; t < s;) { const d = Math.max(ecran, ms[c]) / 1000; t += d; const n = a.pas(d, c as "hd", facteur(ms[c])); if (n) { c = n; suite.push(n); } } return suite.join(">");
}
test("qualité automatique : monte si tout est fluide, descend si l'appareil peine, sans va-et-vient", () => {
  assert.equal(rouler(new QualiteAuto(), "moyen", { fluide: 5, moyen: 8, hd: 12 }, 120), "moyen>hd", "bonne machine");
  const a = new QualiteAuto(); assert.equal(rouler(a, "moyen", { fluide: 8, moyen: 14, hd: 30 }, 300), "moyen>hd>moyen", "un cran de trop"); assert.equal(a.plafond, "moyen");
  assert.equal(rouler(new QualiteAuto(a.plafond), "moyen", { fluide: 8, moyen: 14, hd: 30 }, 300), "moyen", "au lancement suivant, plus d'essai");
  assert.equal(rouler(new QualiteAuto(), "hd", { fluide: 15, moyen: 26, hd: 40 }, 300), "hd>moyen>fluide", "machine modeste");
  assert.equal(rouler(new QualiteAuto(), "hd", { fluide: 9, moyen: 9, hd: 9 }, 300, 1000 / 24), "hd>moyen>hd", "écran bridé : on rend la qualité");
  assert.equal(rouler(new QualiteAuto(), "hd", { fluide: 9, moyen: 9, hd: 9 }, 300, 1000 / 120), "hd");
});

test("résolution du rendu : automatique selon la qualité, ou exactement celle du joueur", () => {
  assert.equal(ratioRendu(1, "fluide", 1, 0), 0.7); assert.equal(ratioRendu(3, "ultra", 0.8, 0), 0.75 * 3 * 0.8);
  for (const e of [1, 1.25, 2, 3]) for (const q of ["fluide", "moyen", "hd"] as const) assert.ok(ratioRendu(e, q, 1, 0) <= e, "jamais plus de pixels que l'écran, sauf en Ultra"); assert.equal(ratioRendu(1, "ultra", 1, 0), 1.25);
  for (const e of [2.625, 3, 3.5, 4]) { const [f, m, h, u] = (["fluide", "moyen", "hd", "ultra"] as const).map((q) => ratioRendu(e, q, 1, 0)); assert.ok(f >= 0.45 * e - 1e-9 && ratioRendu(e, "fluide", 0.73, 0) >= 0.4 * e - 1e-9 && m >= 0.6 * e - 1e-9 && f < m && m < h && h <= u, `téléphone ×${e} : ${[f, m, h, u]}`); } assert.equal(ratioRendu(1, "moyen", 1, 0), 0.95, "ordinateur");
  for (const q of ["fluide", "moyen", "hd", "ultra"] as const) for (const r of [0.25, 0.7, 1, 1.5]) assert.equal(ratioRendu(2, q, 0.73, r), 2 * r, "ni la qualité ni la cadence n'y touchent");
  for (const v of [undefined, null, "0.5", NaN, -1, 0.1, 40]) assert.equal(lireResolution(v), 0); assert.equal(lireResolution(0.7), 0.7);
  assert.equal(resolutionMax(1280, 800, 1), 2); const tel = resolutionMax(844, 390, 3); assert.ok(tel >= 1 && 844 * 390 * 9 * tel * tel <= 8.4e6, `${tel}`); assert.equal(resolutionMax(3840, 2160, 2), 1);
});

test("image personnalisée : sans choix c'est le préréglage, un curseur ne change que ce qu'il annonce, valeurs lues bornées", () => {
  for (const q of ["fluide", "moyen", "hd", "ultra"] as const) {
    assert.deepEqual(composer(q, {}), MOYENS[q]); const M = composer(q, { arbres: 300 }); assert.deepEqual({ ...M, arbres: 0 }, { ...MOYENS[q], arbres: 0 }); assert.equal(M.arbres, 300);
    for (const [k, c] of Object.entries(CURSEURS_IMAGE)) { const v = MOYENS[q][k as "brume"]; assert.ok(v === Infinity ? c.sans : v >= c.min && v <= c.max, `${q} ${k} : le curseur sait montrer ${v}`); }
  }
  assert.equal(composer("fluide", { arbres: CURSEURS_IMAGE.arbres.max }).arbres, Infinity); assert.equal(composer("fluide", { usagers: 60 }).circulation, "ultra"); assert.equal(composer("ultra", { passants: 0 }).flaneurs, 0);
  assert.deepEqual(lireGraphismes({ brume: 900, arbres: 1, passants: "9", usagers: NaN, ombresLoin: true, autre: 3 }), { brume: 900, ombresLoin: true }); assert.deepEqual(lireGraphismes(null), {});
});

test("brume ronde : les morceaux de three.js sont bien tous réécrits", () => {
  brumeRonde(); const C = ShaderChunk as Record<string, string>; for (const k of ["fog_pars_vertex", "fog_vertex", "fog_pars_fragment", "fog_fragment"]) assert.ok(C[k].includes("vBrume") && !C[k].includes("vFogDepth"), k);
});

test("curseurs accordés : le décor suit ce qu'on veut voir plus loin, et ramène ce qui le dépasserait", () => {
  const M = { portee: 200, vehicules: 200, arbres: 100, passants: 40 }, suivis = ["vehicules", "arbres", "passants"];
  assert.deepEqual(accorder({ vehicules: 400 }, M, "portee", suivis), { vehicules: 400, portee: 400 }); assert.deepEqual(accorder({ portee: 80 }, M, "portee", suivis), { portee: 80, vehicules: 80, arbres: 80 });
  assert.deepEqual(accorder({ arbres: 60 }, M, "portee", suivis), { arbres: 60 }); assert.deepEqual(accorder({ ips: 30 }, M, "portee", suivis), { ips: 30 }); assert.deepEqual(accorder({ brume: 400 }, { arbres: Infinity }, "brume", ["arbres"]), { brume: 400 });
});

test("de Fluide à Ultra, chaque cran montre au moins autant que le précédent", () => {
  const L = (["fluide", "moyen", "hd", "ultra"] as const).map((q) => MOYENS[q]); for (const k of ["usagers", "passants", "flaneurs", "brume", "arbres", "usagerFin"] as const) for (let i = 1; i < L.length; i++) assert.ok(L[i][k] >= L[i - 1][k], `${k} : ${L.map((m) => m[k]).join(" / ")}`);
  for (let i = 1; i < L.length; i++) assert.ok(L[i].usagers - L[i - 1].usagers >= 8, "la circulation s'étoffe à chaque cran");
});

test("jeu installé : Ultra d'office, abaissé cran par cran si la machine ne suit pas ; sur le site, l'automatique s'arrête à HD", () => {
  assert.equal(qualiteDepart(false, 4, 4, true), "ultra"); assert.notEqual(qualiteDepart(false, 16, 32), "ultra");
  const voir = (ms: Record<string, number>, p: "ultra" | "hd", q: string) => rouler(new QualiteAuto(p), q as never, ms, 300);
  assert.equal(voir({ fluide: 5, moyen: 7, hd: 9, ultra: 13 }, "ultra", "ultra"), "ultra"); assert.equal(voir({ fluide: 6, moyen: 9, hd: 14, ultra: 45 }, "ultra", "ultra"), "ultra>hd");
  assert.equal(voir({ fluide: 5, moyen: 7, hd: 9, ultra: 10 }, "hd", "hd"), "hd");
});

test("réglage automatique : une machine à trois images par seconde redescend, un arrêt brutal retire un cran", () => {
  const a = new QualiteAuto("ultra"); let q: string = "ultra"; for (let t = 0; t < 60;) { const d = q === "ultra" ? 0.35 : q === "hd" ? 0.06 : 0.02; t += d; q = a.pas(d, q as "ultra", 0.6) ?? q; }
  assert.equal(q, "moyen"); assert.equal(apresArret("ultra"), "hd"); assert.equal(apresArret("fluide"), "fluide");
});

test("jeu installé : Ultra à chaque lancement, sauf choix du joueur sur cette machine ou vraie panne", () => {
  const A = "1280×800×1×8×bureau2", lire = (l: object, brutal = false) => { const r = reprendreQualite(l, A, true, brutal, "ultra"); return `${r.style} ${r.auto} ${r.plafond}`; };
  assert.equal(lire({}), "ultra true ultra");
  assert.equal(lire({ style: "fluide", styleAuto: true, stylePlafond: "fluide", styleAppareil: "1280×800×1×8×bureau" }), "ultra true ultra", "baisses de la 0.1.82 oubliées");
  assert.equal(lire({ style: "moyen", styleAuto: false, styleAppareil: "412×915×2.6×8" }), "ultra true ultra", "choix fait sur le téléphone");
  assert.equal(lire({ style: "moyen", styleAuto: false, styleAppareil: A }), "moyen false ultra", "choix fait ici");
  assert.equal(lire({ style: "ultra", styleAuto: true, stylePlafond: "ultra", styleAppareil: A }, true), "hd true hd");
  assert.equal(lire({ style: "hd", styleAuto: true, stylePlafond: "hd", styleAppareil: A }), "hd true hd");
  const site = reprendreQualite({ style: "moyen", styleAuto: false, styleAppareil: "x" }, "y", false, false, "hd"); assert.equal(`${site.style} ${site.auto}`, "moyen false", "le site garde le choix");
});
