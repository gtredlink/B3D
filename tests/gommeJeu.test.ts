/** Adhérence du jeu : le 100 % du réglage vaut 1,6 fois la gomme mesurée, en virage comme en ligne. Ce que cela doit donner, et ce que cela ne doit pas casser. */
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

test("les niveaux gardent leurs pourcentages : Réaliste reste à 104 %", () => {
  assert.equal(Math.round((NIVEAUX.sport.aides.adherence / GRIP) * 100), 104); assert.equal(Math.round((NIVEAUX.simulation.aides.adherence / GRIP) * 100), 100); assert.ok(GRIP >= 1.5);
});
test("réglages d'avant : un niveau suit le sien, 150 % devient 100 %", () => {
  const a: Aides = { ...NIVEAUX.sport.aides, adherence: 1.5 }; suivreAdherence(a); assert.ok(Math.abs(a.adherence / GRIP - 1) < 0.01, `${a.adherence / GRIP}`);
  const b: Aides = { ...NIVEAUX.sport.aides, adherence: 1.04 }; suivreAdherence(b); assert.equal(b.adherence, NIVEAUX.sport.aides.adherence);
});
/** g latéral tenu, volant à fond. */
const lateral = (id: string, gomme: Partial<Aides>, kmh = 110) => {
  const v = new Voiture(voitureParId(id)); Object.assign(v.aides, NIVEAUX.sport.aides, gomme); v.placer(0, 0, 0, sol, kmh / 3.6); let g = 0;
  for (let i = 0; i < 2400; i++) { v.pas({ ...COMMANDES_NEUTRES, direction: Math.min(1, i / 500), gaz: Math.max(0, Math.min(1, (kmh / 3.6 - v.u) * 0.5 + 0.2)) }, sol); if (i >= 1400) g += Math.abs(v.accelLat) / 9810; } return g;
};
test("en virage, une sportive tient moitié plus qu'avec la gomme mesurée ; une citadine haute gagne moins, mais gagne", () => {
  for (const [id, mini] of [["gt3rs", 1.4], ["supercar", 1.4], ["gti7", 1.35], ["citadine", 1.15]] as const) { const a = lateral(id, GOMME_MESURE), b = lateral(id, {}); assert.ok(b > a * mini, `${id} : ${a.toFixed(2)} puis ${b.toFixed(2)} g`); }
});
test("coups de volant à fond sur le plat : aucune voiture du parc ne se couche sur sa seule gomme", () => {
  for (const f of VOITURES) { const v = new Voiture(f); Object.assign(v.aides, NIVEAUX.sport.aides); v.placer(0, 0, 0, sol, 80 / 3.6); let pire = 0;
    for (let i = 0; i < 2600; i++) { v.pas({ ...COMMANDES_NEUTRES, direction: i < 1300 ? 1 : -1, gaz: 0.25 }, sol); pire = Math.max(pire, Math.abs(v.roulis)); } assert.ok(pire < 0.3, `${f.id} : roulis ${pire.toFixed(2)} rad`); }
});
test("moto penchée à fond, gaz neutres : le rayon suit la physique, v² / (g·tan φ), à 12 % près de 40 à 100 km/h", () => {
  for (const id of ["loup1290", "roadster", "mono125"]) for (const kmh of [40, 50, 65, 80, 100]) {
    const m = motoDe(id); Object.assign(m.aides, NIVEAUX.sport.aides); const V = kmh / 3.6; m.placer(0, 0, 0, sol, V); let l = 0, u = 0, n = 0;
    for (let i = 0; i < 3500; i++) { m.pas({ ...COMMANDES_NEUTRES, direction: Math.min(1, i / 150), gaz: Math.max(0, Math.min(0.6, (V - m.u) * 0.5 + 0.12)) }, sol); if (i > 2000) { l += Math.abs(m.lacet); u += m.u; n++; } }
    assert.ok(!m.chute, `${id} à ${kmh} km/h : ${m.raisonChute}`); const r = u / l, mini = (u / n) ** 2 / 9.81 / Math.tan(m.fiche.angleMax); assert.ok(r < mini * 1.12, `${id} à ${kmh} km/h : ${r.toFixed(1)} m pour ${mini.toFixed(1)}`);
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
