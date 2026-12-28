import assert from "node:assert/strict";
import { test } from "node:test";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { MOTOS } from "../src/motos.ts";
import { voitureParId } from "../src/voitures.ts";

/** Pédale à fond à 200 km/h sans antiblocage : allure (km/h) du premier blocage. `lache` : au-dessous de 110 km/h, la pédale est relâchée peu à peu. */
function blocage(id: string, mu = 1, lache = false) {
  const m = MOTOS.find((q) => q.id === id), v = m ? new Moto(m) : new Voiture(voitureParId(id)), sol = () => ({ hauteur: 0, mu, roulement: 0.012 }); v.placer(0, 0, 0, sol, 200 / 3.6); v.aides.abs = false; let d = 0;
  for (let k = 0; k < 15000 && v.u > 3; k++) {
    const p = Math.min(1, k / 150) * (lache ? Math.min(1, 0.5 + 0.5 * Math.max(0, (v.u * 3.6 - 60) / 80)) : 1); v.pas({ ...COMMANDES_NEUTRES, freinAvant: p, freinArriere: v instanceof Moto ? 0.3 * p : p }, sol); d += v.u * 0.001;
    const w = v instanceof Moto ? v.roueAv * v.fiche.rayonAvant : Math.min(...v.roues.map((r) => r.w * v.fiche.rayonRoue)); if (w < v.u * 0.6) return v.u * 3.6;
  }
  return 0;
}
test("freinage : à fond et lancé sur sec, rien ne bloque ; ça bloque en tenant la pédale quand l'allure tombe", () => {
  for (const id of ["gti7", "gti", "citadine", "gt3rs", "m4", "tribu", "sportive"]) { const b = blocage(id); assert.ok(b < 120 && (b > 45 || id === "sportive"), `${id} bloque à ${b.toFixed(0)} km/h`); }
});
test("freinage : dégressif, on s'arrête sans bloquer ; sous la pluie ça bloque même vite", () => {
  for (const id of ["gti7", "citadine", "gt3rs"]) assert.equal(blocage(id, 1, true), 0, id);
  for (const id of ["gti7", "citadine"]) assert.ok(blocage(id, 0.6) > 150, id);
});
