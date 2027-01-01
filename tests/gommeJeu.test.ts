// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Adhérence du jeu : le 100 % du réglage est la gomme mesurée, chaque niveau y ajoute sa marge. Ce que cela doit donner, et ce que cela ne doit pas casser. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { MOTOS } from "../src/motos.ts";
import { GOMME_MESURE, GRIP, NIVEAUX, suivreAdherence, type Aides } from "../src/physique/aides.ts";
import { cransDe, mettreCran } from "../src/physique/crans.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.013 }), motoDe = (id: string) => new Moto(MOTOS.find((m) => m.id === id)!);

test("niveaux : 120 % en simulation et en Réaliste, 150 en Accessible, 170 en Arcade", () => {
  assert.deepEqual(["simulation", "sport", "route", "arcade"].map((n) => Math.round((NIVEAUX[n].aides.adherence / GRIP) * 100)), [120, 120, 150, 170]);
});
test("réglages d'avant : chaque niveau suit le sien, un réglage personnel se place entre les deux, jamais plus de 200 %", () => {
  for (const [repere, un] of [[undefined, 1], [2, 1.6]] as const) for (const [avant, apres] of [[1, 1], [1.04, 1.2], [1.13, 1.5], [1.34, 1.7], [1.5, 2], [2.5, 2], [0.5, 0.8]]) {
    const a: Aides = { ...NIVEAUX.simulation.aides, rattrapage: 0.2, adherence: avant * un }; suivreAdherence(a, repere); assert.ok(Math.abs(a.adherence / GRIP - apres) < 1e-9, `${avant} devient ${a.adherence / GRIP}`);
  }
});
test("Simulation pure restée d'origine : elle passe de 100 à 120 %, un réglage personnel reste", () => {
  for (const repere of [undefined, 4]) { const a: Aides = { ...NIVEAUX.simulation.aides, adherence: repere ? GRIP : 1 }; suivreAdherence(a, repere); assert.equal(a.adherence, NIVEAUX.simulation.aides.adherence); }
  for (const x of [{ adherence: 0.9 * GRIP }, { abs: true, adherence: GRIP }, { adherence: 1.5 * GRIP }]) { const a: Aides = { ...NIVEAUX.simulation.aides, ...x }; suivreAdherence(a, 4); assert.equal(a.adherence, x.adherence); }
});
/** g latéral tenu, volant à fond. */
const lateral = (id: string, gomme: Partial<Aides>, kmh = 110) => {
  const v = new Voiture(voitureParId(id)); Object.assign(v.aides, NIVEAUX.sport.aides, gomme); v.placer(0, 0, 0, sol, kmh / 3.6); let g = 0;
  for (let i = 0; i < 2400; i++) { v.pas({ ...COMMANDES_NEUTRES, direction: Math.min(1, i / 500), gaz: Math.max(0, Math.min(1, (kmh / 3.6 - v.u) * 0.5 + 0.2)) }, sol); if (i >= 1400) g += Math.abs(v.accelLat) / 9810; } return g;
};
test("en virage, Réaliste donne un peu plus que la gomme mesurée, même à une citadine haute", () => {
  for (const [id, mini] of [["gt3rs", 1.1], ["supercar", 1.1], ["gti7", 1.1], ["citadine", 1.03]] as const) { const a = lateral(id, GOMME_MESURE), b = lateral(id, {}); assert.ok(b > a * mini, `${id} : ${a.toFixed(2)} puis ${b.toFixed(2)} g`); }
});
test("coups de volant à fond sur le plat : aucune voiture du parc ne se couche sur sa seule gomme", () => {
  for (const f of VOITURES) { const v = new Voiture(f); Object.assign(v.aides, NIVEAUX.sport.aides); v.placer(0, 0, 0, sol, 80 / 3.6); let pire = 0;
    for (let i = 0; i < 2600; i++) { v.pas({ ...COMMANDES_NEUTRES, direction: i < 1300 ? 1 : -1, gaz: 0.25 }, sol); pire = Math.max(pire, Math.abs(v.roulis)); } assert.ok(pire < 0.3, `${f.id} : roulis ${pire.toFixed(2)} rad`); }
});
test("moto penchée à fond, gaz neutres : le rayon suit la physique, v² / (g·tan φ), à 12 % près jusqu'à 80 km/h ; plus vite, la gomme réelle limite l'angle", () => {
  for (const id of ["loup1290", "roadster", "mono125"]) for (const kmh of [40, 50, 65, 80, 100]) {
    const m = motoDe(id); Object.assign(m.aides, NIVEAUX.sport.aides); const V = kmh / 3.6; m.placer(0, 0, 0, sol, V); let l = 0, u = 0, n = 0;
    for (let i = 0; i < 3500; i++) { m.pas({ ...COMMANDES_NEUTRES, direction: Math.min(1, i / 150), gaz: Math.max(0, Math.min(0.6, (V - m.u) * 0.5 + 0.12)) }, sol); if (i > 2000) { l += Math.abs(m.lacet); u += m.u; n++; } }
    assert.ok(!m.chute, `${id} à ${kmh} km/h : ${m.raisonChute}`); const r = u / l, mini = (u / n) ** 2 / 9.81 / Math.tan(m.fiche.angleMax); assert.ok(r < mini * (kmh > 80 ? 1.25 : 1.12), `${id} à ${kmh} km/h : ${r.toFixed(1)} m pour ${mini.toFixed(1)}`);
  }
});
test("moto, gaz en grand sur l'angle : sage au réglage de route, elle glisse au cran le plus bas sans tomber, et tient plus longtemps que sans antipatinage", () => {
  const essai = (id: string, cran: number | null, duree: number) => {
    const m = motoDe(id); Object.assign(m.aides, NIVEAUX.sport.aides, { boiteAuto: true, modeBoite: "sport", antipatinage: cran !== null }); if (cran) mettreCran(m.aides, "antipatinage", "moto", id, cran); m.tempAv = m.tempAr = 70; m.placer(0, 0, 0, sol, 25); let pire = 0;
    for (let i = 0; i < 1200 + duree * 1000 && !m.chute; i++) { m.pas({ ...COMMANDES_NEUTRES, direction: Math.min(1, i / 300), gaz: i > 1200 ? 1 : 0.15 }, sol); pire = Math.max(pire, Math.abs(Math.atan2(m.v, m.u)) * 57.3); } return { pire, chute: m.chute };
  };
  for (const id of ["ouragan", "sportive"]) {
    const n = cransDe("antipatinage", "moto", id), bas = essai(id, 1, 2), route = essai(id, null, 2), haut = essai(id, n, 2); assert.ok(!bas.chute && bas.pire > 6, `${id} au cran 1 : ${bas.pire.toFixed(0)}°, chute ${bas.chute}`); assert.ok(!haut.chute && haut.pire < bas.pire, `${id} au plus haut : ${haut.pire.toFixed(0)}°`);
    assert.ok(route.chute || route.pire > bas.pire, `${id} sans aide : ${route.pire.toFixed(0)}°`);
  }
});
test("volant à fond : les roues vont au bout de leur vrai angle jusqu'à 28 km/h, et le rayon est celui de la géométrie ; plus vite, le pneu décide", () => {
  for (const id of ["estu2_s270", "gti7", "citadine", "isar343", "gt3rs", "4x4"]) for (const kmh of [6, 20, 50]) {
    const v = new Voiture(voitureParId(id)); Object.assign(v.aides, NIVEAUX.sport.aides); v.tempAv = v.tempAr = 60; v.placer(0, 0, 0, sol, kmh / 3.6); let l = 0, u = 0, b = 0, n = 0;
    for (let i = 0; i < 3500; i++) { v.pas({ ...COMMANDES_NEUTRES, direction: Math.min(1, i / 300), gaz: Math.max(0, Math.min(1, (kmh / 3.6 - v.u) * 0.5 + 0.12)) }, sol); if (i > 2200) { l += Math.abs(v.lacet); u += v.u; b += Math.abs(v.braquage); n++; } }
    const r = u / l, g = (u / n) ** 2 / r / 9.81;
    if (kmh <= 20) { assert.ok(b / n > v.fiche.braquage * 0.97, `${id} à ${kmh} km/h : ${((b / n) * 57.3).toFixed(0)}° sur ${(v.fiche.braquage * 57.3).toFixed(0)}`); const geo = v.fiche.empattement / Math.tan(v.fiche.braquage); assert.ok(r < geo * 1.12, `${id} à ${kmh} km/h : ${r.toFixed(1)} m pour ${geo.toFixed(1)}`); }
    else assert.ok(g > (id === "4x4" ? 0.85 : 1.1), `${id} à 50 km/h : ${g.toFixed(2)} g`);
  }
});

test("moto sur l'angle : stick relâché, elle se redresse sans hâte et sans passer de l'autre côté, plus vite aux gaz ; stick opposé, elle bascule vivement", () => {
  /** Secondes pour revenir à cinq degrés, et dépassement de l'autre côté (°). */
  const retour = (id: string, kmh: number, stick: number, gaz: number) => {
    const m = motoDe(id); Object.assign(m.aides, NIVEAUX.sport.aides); m.tempAv = m.tempAr = 75; m.placer(0, 0, 0, sol, kmh / 3.6); let d = 0, t = 0, autre = 0;
    for (let i = 0; i < 4500; i++) { d += Math.max(-0.012, Math.min(0.012, (i < 2000 ? 0.65 : stick) - d)); m.pas({ ...COMMANDES_NEUTRES, direction: d, gaz: i < 2000 ? Math.max(0, Math.min(1, (kmh / 3.6 - m.u) * 0.5 + 0.2)) : gaz }, sol); if (i > 2000) { if (!t && m.roulis < 0.09) t = (i - 2000) / 1000; autre = Math.max(autre, -m.roulis * 57.3); } }
    assert.equal(m.raisonChute, "", id); return { t, autre };
  };
  for (const id of ["loup1290", "sportive", "mono500", "mono125"]) for (const kmh of [60, 100]) {
    const seul = retour(id, kmh, 0, 0), gaz = retour(id, kmh, 0, 0.6), force = retour(id, kmh, -0.7, 0.2);
    assert.ok(seul.t > 0.9 && seul.t < 1.6, `${id} à ${kmh} : droite en ${seul.t} s`); assert.ok(gaz.t < seul.t - 0.05, `${id} à ${kmh} : ${gaz.t} s aux gaz`); assert.ok(force.t < 0.6, `${id} à ${kmh} : ${force.t} s en forçant`);
    assert.ok(seul.autre < 1.5 && gaz.autre < 1.8, `${id} à ${kmh} : passe de ${Math.max(seul.autre, gaz.autre).toFixed(1)}° de l'autre côté`);
  }
});
