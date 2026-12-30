/** Tenue de route en conduite engagée : l'antidérapage ne corrige qu'une voiture qui part vraiment, et le train avant mord encore quand l'arrière glisse. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { NIVEAUX } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
const creer = (id: string, vit: number, aides: object) => { const v = new Voiture(voitureParId(id)); v.consoFacteur = 0; v.aides = { ...v.aides, ...aides }; v.tempAv = v.tempAr = 65; v.placer(0, 0, 0, sol, vit); return v; };

/** Arrivée à 150, freinage appuyé relâché en entrant dans le virage, volant tourné en un quart de seconde, remise des gaz, volant rouvert. Rend la part du virage où l'antidérapage agit. */
function virage(id: string, part: number) {
  const v = creer(id, 150 / 3.6, { ...NIVEAUX.sport.aides, boiteAuto: true }), mu = v.fiche.pneuAvant.mu; let s = -1, cap = 0, n = 0, esp = 0;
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

test("une voiture en travers garde un train avant qui mord, aide à l'équilibre ou non", () => {
  for (const id of ["brise_rf", "coupe", "isar343", "kitsune_370", "sorano2000"]) {
    const v = creer(id, 14, { ...NIVEAUX.sport.aides, antipatinage: false, boiteAuto: true }); let n = 0, ripe = 0;
    for (let i = 0; i < 5000; i++) { v.pas({ ...COMMANDES_NEUTRES, gaz: 1, direction: 0.7 }, sol, 0.001); if (Math.abs(v.glissade) > 0.2) { n++; if (v.effortAv.usage > 1.15) ripe++; } }
    assert.ok(n > 1000, `${id} : pas de dérive (${n} ms)`); assert.ok(ripe / n < 0.12, `${id} : l'avant ripe pendant ${((100 * ripe) / n).toFixed(0)} % de la dérive`);
    // Toutes aides coupées, volant laissé libre dans la glisse : la chasse contre-braque d'elle-même.
    const w = creer(id, 14, NIVEAUX.simulation.aides); w.v = -14 * 0.36; for (let i = 0; i < 250; i++) w.pas({ ...COMMANDES_NEUTRES, embrayage: 1 }, sol, 0.001);
    assert.ok(w.braquage < -0.02, `${id} : les roues restent droites en glissade (${w.braquage.toFixed(3)})`);
  }
});
