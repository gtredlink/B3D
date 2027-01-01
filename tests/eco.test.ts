// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Défi éco : la cible suit le véhicule, la charge et le relief ; une conduite calme la tient, une conduite vive non, et la mission n'est jamais chronométrée. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { cibleEco, reliefDe } from "../src/eco.ts";
import { GestionnaireLivraisons, consoEco, type MissionLivraison } from "../src/livraisons.ts";
import { MOTOS } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES, PAS, type Vehicule } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.012 });
/** Route de campagne avec giratoires : 75 km/h, un ralentissement à 30 tous les 450 m. Rend la consommation en L/100. */
function trajet(v: Vehicule, vif: boolean, duree = 75): number {
  v.placer(0, 0, 0, sol, 0); let m = 0;
  for (let t = 0; t < duree; t += PAS) {
    const s = m % 450, vise = (s > 390 ? 30 : vif ? 125 : 75) / 3.6, e = vise - v.vitesse;
    const frein = e < -1.5 ? (vif ? 0.6 : 0.2) : 0;
    v.pas({ ...COMMANDES_NEUTRES, gaz: frein ? 0 : vif ? (e > 0 ? 1 : 0) : Math.max(0, Math.min(0.45, 0.12 + e * 0.12)), freinAvant: frein, freinArriere: frein }, sol, PAS);
    m += v.vitesse * PAS;
  }
  assert.ok(m > 300, `${v.fiche.id} : ${m} m`);
  return (v.depense / m) * 1e5;
}
const plat = { longueur: 3000, montee: 0, descente: 0 };

test("cible éco : tenue au calme par tout le catalogue, manquée pied au plancher", () => {
  const tous: [string, () => Vehicule][] = [...VOITURES.map((f) => [f.id, () => new Voiture(f)] as [string, () => Vehicule]), ...MOTOS.map((f) => [f.id, () => new Moto(f)] as [string, () => Vehicule])];
  const rates: string[] = [], donnes: string[] = [];
  tous.filter((_, i) => i % 6 === 0).forEach(([id, creer], k) => {
    const v = creer(), cible = cibleEco(v, 80, plat), calme = trajet(v, false);
    if (calme > cible) rates.push(`${id} : ${calme.toFixed(1)} pour ${cible}`);
    if (k % 3 === 0) { const vif = trajet(creer(), true, 45); if (vif <= cible) donnes.push(`${id} : ${vif.toFixed(1)} pour ${cible}`); }
  });
  assert.deepEqual(rates, [], "infaisable"); assert.deepEqual(donnes, [], "gagné sans effort");
});

test("cible éco : une montée la relève, une charge aussi", () => {
  const v = new Voiture(VOITURES[0]), p = cibleEco(v, 0, plat);
  assert.ok(cibleEco(v, 0, { longueur: 3000, montee: 200, descente: 0 }) > p + 5); assert.ok(cibleEco(v, 300, plat) > p);
  assert.deepEqual(reliefDe([{ x: 0, z: 0, y: 0 }, { x: 5, z: 0 }, { x: 9, z: 0, y: 6 }, { x: 20, z: 0, y: 2 }], 20), { longueur: 20, montee: 6, descente: 4 });
});

test("mission à défi éco : ni compte à rebours ni prime de rapidité, le bonus vient de la seule consommation", () => {
  const relais = [{ id: "a", nom: "A", x: 0, z: 0, cap: 0, difficulte: 1 }, { id: "b", nom: "B", x: 2000, z: 0, cap: 0, difficulte: 1 }];
  const livrer = (eco: boolean, temps: number, litres: number) => {
    const g = new GestionnaireLivraisons(4); g.definirRelais(relais as never); const m = g.offres.find((o) => o.taille === "S") as MissionLivraison;
    m.eco = eco ? { cible: 7, litres: 0, metres: 0 } : undefined; m.fragile = false;
    assert.ok(g.accepter(m.id, { emplacements: 99, poidsMaxKg: 9999, tailleMax: "XL", passagers: 0 } as never).ok);
    g.mettreAJour(m.depart.x, m.depart.z, 0, 0.1); g.consommer(litres, 2400); m.tempsEcoule = temps;
    const [e] = g.mettreAJour(m.arrivee.x, m.arrivee.z, 0, 0.1); assert.equal(e.type, "livree"); return e as Extract<typeof e, { type: "livree" }>;
  };
  const lent = livrer(true, 9e4, 0.12), vite = livrer(true, 5, 0.12), rate = livrer(true, 5, 0.4), simple = livrer(false, 5, 0);
  assert.equal(lent.gain, vite.gain); assert.ok(lent.bonusEco > 0 && vite.bonusRapide === 0 && rate.bonusEco === 0 && simple.bonusRapide > 0);
  assert.ok(consoEco(rate.mission.eco!)! > 7); assert.ok(rate.gain >= rate.mission.recompenseBase, "un défi raté ne coûte rien");
});
