// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Rétroviseurs : chaque glace renvoie l'arrière à l'œil, du bon côté ; tout véhicule qui en porte est reconnu ; rien en Fluide. `PART=i/n` : une part du parc. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as THREE from "three";
import { ModeleMoto } from "../src/modeleMoto.ts";
import { ModeleVoiture } from "../src/modeleVoiture.ts";
import { MOTOS } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { choixGlaces, CURSEURS_RETRO, glacesParDefaut, limiterArbres, lireRetro, REGLAGE_RETRO, reglageRetro, sansOmbres, reglerGlace, Retroviseurs } from "../src/retroviseurs.ts";
import { VOITURES } from "../src/voitures.ts";

/** Aucune glace dessinée : camions et ambulance (coquilles seules), motos de tout-terrain. */
const SANS = new Set(["fpt", "ccf", "ambulance", "criquet", "gerboise"]);
const [i0, n0] = (process.env.PART ?? "0/12").split("/").map(Number), part = <T,>(l: readonly T[]) => l.filter((_, k) => k % n0 === i0);
test("rétroviseurs : aucun en Fluide, plus fins et plus lointains avec la qualité", () => {
  const { fluide, moyen, hd, ultra } = REGLAGE_RETRO; assert.equal(fluide, null);
  assert.ok(moyen!.large < hd!.large && hd!.large < ultra!.large && moyen!.portee < hd!.portee && hd!.portee < ultra!.portee && moyen!.ips <= hd!.ips && hd!.ips <= ultra!.ips);
  for (const R of [moyen!, hd!, ultra!]) { assert.ok(!R.ombres && !R.details && R.vehicules >= R.arbres && R.arbres >= R.passants && R.vehicules <= R.portee, "l'essentiel d'abord : ce qui roule se voit le plus loin"); for (const [k, c] of Object.entries(CURSEURS_RETRO)) { const v = R[k as "ips"]; assert.ok(v >= c.min && v <= c.max && (v - c.min) % c.pas === 0, `${k} ${v} : le curseur sait le montrer`); } }
  assert.equal(reglageRetro("fluide", { ips: 60 }), null); assert.deepEqual(reglageRetro("hd", { portee: 100 }), { ...hd!, portee: 100 }); assert.deepEqual(lireRetro({ ips: 10, portee: 5, large: "9", ombres: true, details: 1 }), { ips: 10, ombres: true });
});
test("glaces : la gauche montre la gauche, le dehors vers l'extérieur, l'image dans le bon sens", () => {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), oeil = V(-0.35, 1.2, 0);
  const g = reglerGlace(oeil, V(-0.95, 1, -0.6)), d = reglerGlace(oeil, V(0.95, 1, -0.6)), m = reglerGlace(oeil, V(0, 1.3, -0.5));
  assert.ok(g(V(-0.95, 1, -0.6))[0] > 0.52 && d(V(0.95, 1, -0.6))[0] < 0.48); assert.ok(Math.abs(m(V(0, 1.3, -0.5))[0] - 0.5) < 0.02);
  for (const [f, c] of [[g, V(-0.95, 1, -0.6)], [d, V(0.95, 1, -0.6)], [m, V(0, 1.3, -0.5)]] as const) { const a = f(c.clone().add(V(-0.05, 0, 0))), b = f(c.clone().add(V(0.05, 0, 0))), h = f(c.clone().add(V(0, 0.02, 0))); assert.ok(a[0] > b[0], "miroir : le bord gauche montre ce qui est à gauche"); assert.ok(h[1] > f(c)[1], "le haut montre le haut"); }
});
test("parc : les glaces des véhicules sont trouvées et montrent l'arrière", () => {
  const sans: string[] = [], hors: string[] = [], voir = (id: string, m: { racine: THREE.Object3D; repereCaisse: THREE.Object3D }) => {
    const r = new Retroviseurs(), o = m.repereCaisse.userData.oeil as number[]; r.poser(m.racine, m.repereCaisse, o); if (!r.glaces) { if (!SANS.has(id)) sans.push(id); return; }
    m.racine.traverse((x) => { if (!x.userData.glace) return; const g = (x as THREE.Mesh).geometry, uv = g.getAttribute("uv"); let n = 0; for (const k of g.index!.array) if (uv.getX(k) < 0 || uv.getX(k) > 1 || uv.getY(k) < 0 || uv.getY(k) > 1) n++; if (n > g.index!.count * 0.15) hors.push(`${id} ${((100 * n) / g.index!.count) | 0} %`); });
  };
  for (const f of part(VOITURES)) voir(f.id, new ModeleVoiture(new Voiture(f)));
  for (const f of part(MOTOS)) { const m = new ModeleMoto(f), v = new Moto(f); m.suivre(v, false, true); voir(f.id, m); }
  assert.deepEqual({ sans, hors }, { sans: [], hors: [] });
});

test("sans ombres : la place d'ombre sort du cadre le temps du dessin, puis revient telle quelle", () => {
  const s = new THREE.Scene(), l = new THREE.DirectionalLight(); l.castShadow = true; l.shadow.matrix.makeTranslation(1, 2, 3); s.add(l); const avant = l.shadow.matrix.clone(); let z = 0;
  assert.throws(() => sansOmbres(s, () => { const p = new THREE.Vector4(5, 6, 7, 1).applyMatrix4(l.shadow.matrix); z = p.z / p.w; throw new Error("dessin raté"); }));
  assert.ok(z > 1, "au-delà du plan lointain : aucune ombre lue"); assert.ok(l.shadow.matrix.equals(avant));
});

test("arbres limités en distance : le programme de three.js garde les points d'accroche", () => {
  const m = limiterArbres(new THREE.MeshStandardMaterial()), s = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: "" };
  m.onBeforeCompile(s as never, null as never); assert.ok(s.uniforms.vueArbres && s.vertexShader.includes("uniform float vueArbres") && s.vertexShader.includes("transformed *= 1."));
});

test("rétroviseurs : habitacle allumé d'origine en Ultra seulement, virtuel jamais ; le choix du joueur passe avant", () => {
  for (const q of ["fluide", "moyen", "hd", "ultra"] as const) assert.equal(glacesParDefaut(q), q === "ultra", q);
  assert.equal(choixGlaces(undefined, undefined), null); assert.equal(choixGlaces(false, undefined), null, "ancienne partie : rien n'avait été choisi"); assert.equal(choixGlaces(false, true), false); assert.equal(choixGlaces(true, undefined), true);
  const m = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8"); assert.ok(m.includes("virtuel: lus.retroVirtuel === true"));
  assert.equal([...m.matchAll(/\bretros(\.\w+|\[\w+\]) = /g)].length, 1, "un seul endroit les change : leur bouton");
});
