// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Consommation : des allures tenues et un trajet mixte calme retombent dans ce que relèvent les conducteurs et les essais. Une règle commune, aucun véhicule calé à part. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { MOTOS } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES, PAS, type Vehicule } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { voitureParId } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
const creer = (id: string): Vehicule => { const m = MOTOS.find((f) => f.id === id), v = m ? new Moto(m) : new Voiture(voitureParId(id)); assert.equal(v.fiche.id, id); v.aides.modeBoite = "route"; return v; };
/** Mixte, déjà lancé : 80 km/h, giratoire à 30 tous les 900 m, presque un arrêt tous les 1 800 m. L (ou kWh) aux 100 km, et part de l'affichage instantané dans le même total. */
function mixte(v: Vehicule) {
  v.placer(0, 0, 0, sol, 80 / 3.6); let m = 0, affiche = 0, d0 = v.depense;
  for (let t = 0; t < 150; t += PAS) {
    const s = m % 900, vise = (s > 830 ? (m % 1800 > 900 && s > 870 ? 5 : 30) : 80) / 3.6, e = vise - v.vitesse, frein = e < -1.5 ? 0.18 : 0;
    v.pas({ ...COMMANDES_NEUTRES, gaz: frein ? 0 : Math.max(0, Math.min(0.42, 0.12 + e * 0.1)), freinAvant: frein, freinArriere: frein }, sol, PAS);
    m += v.vitesse * PAS; affiche += (v.consoHeure * PAS) / 3600;
  }
  return { moyenne: ((v.depense - d0) / m) * 1e5 * (v.electrique ? 4 : 1), affichee: (affiche / m) * 1e5 };
}
/** Fourchettes relevées, moyennes d'utilisateurs et essais (sources : skill, « consommation ») ; le bas de la citadine descend de 10 %, ce trajet étant plat, calme et moteur chaud. */
const RELEVES: Record<string, [number, number]> = { pastille: [4.3, 6.9], gti7: [6.4, 9.3], muscle_v8: [10, 15], shizuku3: [3.6, 6.4], roadster: [3.1, 5], tarn7_elec: [12, 19], eclair_sr: [11, 22] };
test("consommation mixte : dans la fourchette des relevés d'utilisateurs", () => {
  const hors: string[] = [];
  for (const [id, [a, b]] of Object.entries(RELEVES)) { const v = creer(id), c = mixte(v); if (process.env.VOIR) console.log(id, c); if (!(c.moyenne >= a && c.moyenne <= b)) hors.push(`${id} : ${c.moyenne.toFixed(1)} pour ${a} à ${b}`); if (!v.electrique && !(v.fiche as { hybride?: unknown }).hybride) assert.ok(Math.abs(c.affichee / c.moyenne - 1) < 0.03, `${id} : l'affichage dit ${c.affichee}, le réservoir ${c.moyenne}`); }
  assert.deepEqual(hors, []);
});
test("consommation tenue à 130 km/h : une compacte sous 8 L, une citadine sous 7,5 L, une berline électrique sous 22,5 kWh", () => {
  for (const [id, maxi] of [["gti7", 8], ["pastille", 7.5], ["muscle_v8", 12], ["eclair_sr", 22.5]] as const) {
    const v = creer(id); v.placer(0, 0, 0, sol, 130 / 3.6); let i = 0.2, d0 = 0, m = 0;
    for (let t = 0; t < 30; t += PAS) { const e = 130 / 3.6 - v.vitesse; i = Math.max(0, Math.min(0.9, i + e * 0.1 * PAS)); v.pas({ ...COMMANDES_NEUTRES, gaz: Math.max(0, Math.min(1, i + e * 0.15)) }, sol, PAS); if (t < 14) d0 = v.depense; else m += v.vitesse * PAS; }
    const c = ((v.depense - d0) / m) * 1e5 * (v.electrique ? 4 : 1); if (process.env.VOIR) console.log(id, c); assert.ok(c < maxi && c > maxi * 0.6, `${id} : ${c.toFixed(1)}`);
  }
});
