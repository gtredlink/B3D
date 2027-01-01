// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Tenue de route en conduite engagée : l'antidérapage ne corrige qu'une voiture qui part vraiment, et le train avant mord encore quand l'arrière glisse. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { NIVEAUX, GOMME_MESURE } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
const creer = (id: string, vit: number, aides: object) => { const v = new Voiture(voitureParId(id)); v.consoFacteur = 0; v.aides = { ...v.aides, ...aides }; v.tempAv = v.tempAr = 65; v.placer(0, 0, 0, sol, vit); return v; };

/** Arrivée à 150, freinage appuyé relâché en entrant dans le virage, volant tourné en un quart de seconde, remise des gaz, volant rouvert. Rend la part du virage où l'antidérapage agit. */
function virage(id: string, part: number) {
  const v = creer(id, 150 / 3.6, { ...NIVEAUX.sport.aides, ...GOMME_MESURE, boiteAuto: true, modeBoite: "sport" }), mu = v.fiche.pneuAvant.mu; let s = -1, cap = 0, n = 0, esp = 0;
  for (let i = 0; i < 12000; i++) {
    if (s < 0 && v.u < 85 / 3.6) { s = 0; cap = v.cap; } else if (s >= 0) s += 0.001;
    const tourne = v.cap - cap, volant = Math.atan((v.fiche.empattement * 9.81 * mu * part) / (v.u * v.u) + 0.03) / v.butee;
    v.pas({ ...COMMANDES_NEUTRES, gaz: s < 0.6 ? 0 : 0.25, freinAvant: s < 0 ? 0.8 : Math.max(0, 0.5 - s), freinArriere: 0, direction: s < 0 ? 0 : tourne > 1 ? Math.max(0, 1 - (tourne - 1) * 3) * volant : Math.min(1, s / 0.25) * volant }, sol, 0.001);
    if (s >= 0) { n++; if (v.stabActive > 0.05) esp++; }
    if (tourne > 1.33 || (s > 5)) break;
  }
  return esp / n;
}

test("tout le parc : un virage appuyé, pris sur les freins puis rouvert, ne réveille pas l'antidérapage", () => {
  for (const f of VOITURES) {
    if (f.kart || f.bus || f.secours) continue;
    const p = virage(f.id, 0.75); assert.ok(p < (f.electrique && f.transmission === "propulsion" ? 0.08 : 0.02), `${f.id} : l'antidérapage agit pendant ${(p * 100).toFixed(0)} % d'un virage sain`);
  }
});

/** Rond-point de 18 m de rayon, roues motrices arrière, antipatinage et antidérapage coupés. « tenu » : volant vers l'intérieur, gaz ouverts, sans rien corriger. « adroit » : contre-braque et dose les gaz avec un dixième de seconde de retard. */
function rond(id: string, adroit: boolean, niveau: "route" | "sport" | "simulation") {
  const v = creer(id, 11, { ...NIVEAUX[niveau].aides, ...GOMME_MESURE, origine: false, antipatinage: false, stabilite: false, boiteAuto: true, modeBoite: "sport", embrayageAuto: true }), f = v.fiche, a = f.empattement - f.cgArriere, file: number[][] = [];
  let parti = false, tenu = 0, n = 0, d = 0, gaz = 0.3;
  for (let i = 0; i < 8000; i++) {
    const b = -v.glissade;
    if (i % 10 === 0) {
      file.push([b, v.lacet, v.vitesse, Math.atan2(v.v + v.lacet * a, Math.max(1, v.u))]); const k = Math.max(0, file.length - 11), [B, L, V, F] = file[k], db = (B - file[Math.max(0, k - 10)][0]) / 0.1; if (B > 0.1) parti = true;
      let but = 0.7, bg = 0.7;
      if (parti && adroit) { const w = V / 18 + 1.6 * (0.35 - B), derive = Math.max(-0.16, Math.min(0.16, 0.2 * (w - L) + 0.05)) + 0.1 * F; but = derive / 0.13; bg = 0.5 + 1.5 * (0.35 - B) - 0.3 * db + 0.08 * (11 - V); }
      d += Math.max(-0.08, Math.min(0.08, Math.max(-1, Math.min(1, but)) - d)); gaz += Math.max(-0.08, Math.min(0.08, Math.max(0, Math.min(1, bg)) - gaz));
    }
    v.pas({ ...COMMANDES_NEUTRES, gaz, direction: d }, sol, 0.001); if (i > 2000) { n++; if (b > 0.14 && b < 0.9) tenu++; } if (Math.abs(b) > 1.35) return "tête-à-queue";
  }
  return tenu / n;
}

test("dérive au rond-point : la voiture ne se rattrape pas toute seule, un pilote adroit la tient, et la règle est la même pour toutes", () => {
  for (const id of ["brise", "brise_rf", "isar343", "coupe", "kitsune_240", "sorano2000", "hachi"]) {
    assert.equal(rond(id, false, "sport"), "tête-à-queue", `${id} : gaz ouverts et volant tenu vers l'intérieur, elle doit partir`);
    const r = rond(id, true, "sport"); assert.ok(typeof r === "number" && r > 0.8, `${id} : contre-braquée et dosée, elle doit tenir (${r})`);
  }
});

test("une voiture en travers, volant laissé libre : la chasse contre-braque un peu d'elle-même", () => {
  for (const id of ["brise_rf", "coupe", "isar343", "s16"]) for (const n of ["sport", "simulation"] as const) {
    const w = creer(id, 14, { ...NIVEAUX[n].aides, ...GOMME_MESURE }); w.v = -14 * 0.36; for (let i = 0; i < 250; i++) w.pas({ ...COMMANDES_NEUTRES, embrayage: 1 }, sol, 0.001);
    assert.ok(w.braquage < -0.02 && w.braquage > -0.3, `${id} ${n} : ${w.braquage.toFixed(3)}`);
  }
});

test("appui aérodynamique : il charge l'arrière un peu plus que sa part du poids, et une bosse en courbe rapide ne fait pas partir l'arrière", () => {
  // Creux de 1,1 m puis sommet en pleine courbe à gauche, 215 km/h, gaz coupés sur le sommet : le relief le plus sec relevé dans une courbe rapide de l'Eifel.
  const crete = (x: number, z: number) => ({ hauteur: 0.55 * Math.cos((Math.hypot(x, z) - 110) * 0.075), mu: 1, roulement: 0.013 });
  for (const f of VOITURES.filter((f) => (f.appuiAero ?? 0) >= 0.6)) {
    const charges = [0, 1].map((k) => { const v = new Voiture(k ? f : { ...f, appuiAero: 0 }); v.consoFacteur = 0; v.placer(0, 0, 0, sol, 60); let av = 0, ar = 0; for (let i = 0; i < 1500; i++) { v.pas({ ...COMMANDES_NEUTRES, gaz: 0.5 }, sol, 0.001); if (i > 1000) { av += v.chargeAv; ar += v.chargeAr; } } return [av, ar]; });
    const part = (charges[1][1] - charges[0][1]) / (charges[1][0] + charges[1][1] - charges[0][0] - charges[0][1]), poids = 1 - f.cgArriere / f.empattement;
    assert.ok(part > poids + 0.04 && part < poids + 0.2, `${f.nom} : ${(part * 100).toFixed(0)} % de l'appui à l'arrière pour ${(poids * 100).toFixed(0)} % du poids`);
    const v = creer(f.id, 215 / 3.6, { ...NIVEAUX.sport.aides }); v.placer(0, 0, 0, crete, 215 / 3.6); let der = 0;
    for (let i = 0; i < 3500; i++) { v.pas({ ...COMMANDES_NEUTRES, direction: -Math.min(0.5, i / 600), gaz: i > 1700 ? 0 : 0.5 }, crete, 0.001); der = Math.max(der, Math.abs(v.glissade)); }
    assert.ok(der < 0.44, `${f.nom} : dérive de ${(der * 57.3).toFixed(0)}° sur la bosse`);
  }
});
