import assert from "node:assert/strict";
import { test } from "node:test";
import { circulationTenue, composer, CURSEURS_IMAGE, lireGraphismes, MOYENS, QualiteAuto, lireResolution, ratioRendu, resolutionMax } from "../src/qualite.ts";
test("qualité d'image : chaque cran demande plus que le précédent, et Fluide borne la circulation", () => {
  const Q = ["fluide", "moyen", "hd", "ultra"] as const, ordre = ["aucune", "legere", "normale", "dense", "ultra"];
  for (let i = 1; i < Q.length; i++) for (const k of ["finesse", "ombre", "passants", "flaneurs", "usagers", "brume", "arbres", "usagerFin"] as const) assert.ok(MOYENS[Q[i]][k] >= MOYENS[Q[i - 1]][k], `${Q[i]} : ${k}`);
  assert.equal(circulationTenue("ultra", MOYENS.fluide.circulation, ordre), "normale"); assert.equal(circulationTenue("legere", MOYENS.fluide.circulation, ordre), "legere"); assert.equal(circulationTenue("ultra", MOYENS.moyen.circulation, ordre), "ultra");
  // Un arbre caché n'est jamais un obstacle proche : la tuile (240 m) qui porte le véhicule et ses voisines restent plantées.
  assert.ok(MOYENS.fluide.arbres > 240 * 1.5 * Math.SQRT2 * 0.8);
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
  assert.equal(ratioRendu(1, "fluide", 1, 0), 0.7); assert.equal(ratioRendu(3, "ultra", 0.8, 0), 1.6);
  for (const e of [1, 1.25, 2, 3]) for (const q of ["fluide", "moyen", "hd"] as const) assert.ok(ratioRendu(e, q, 1, 0) <= e, "jamais plus de pixels que l'écran, sauf en Ultra"); assert.equal(ratioRendu(1, "ultra", 1, 0), 1.25);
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
