// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Réglages des hybrides et des électriques : qui en a, comment ils changent, ce qui est mémorisé, ce que montre le schéma. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { ACTIONS, DEFAUT } from "../src/entrees.ts";
import { MOTOS } from "../src/motos.ts";
import { chargeAffichee, chiffresEnergie, CLE_ENERGIE, etatEnergie, garderEnergie, rappelerEnergie, sensFlux } from "../src/panneauEnergie.ts";
import { Energie, optionsEnergie } from "../src/physique/energie.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES } from "../src/physique/moto.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const stock = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

test("réglages d'énergie : seulement sur les hybrides et les électriques, au réglage d'usine", () => {
  for (const f of VOITURES) {
    const e = new Voiture(f).energie;
    if (!f.hybride && !f.electrique) assert.ok(!e?.reglable, `${f.id} : aucun bouton`);
    if (f.hybride) assert.ok(e?.options.modes && e.mode === "normal" && e.niveau === e.options.usine && !e.options.pedale, f.id);
  }
  for (const f of MOTOS) if (!f.electrique) assert.equal(optionsEnergie("moto", f), null, f.id);
});

test("réglages d'énergie : mémorisés par véhicule, le mode électrique ne l'est pas", () => {
  const m = stock(), a = new Voiture(voitureParId("shizuku")), b = new Voiture(voitureParId("electrique"));
  a.energie!.choisirMode("eco"); a.energie!.niveauSuivant(); garderEnergie(m, a);
  b.energie!.basculerPedale(); const pedale = b.energie!.pedale; garderEnergie(m, b);
  const a2 = new Voiture(voitureParId("shizuku")), b2 = new Voiture(voitureParId("electrique")), c = new Voiture(voitureParId("yamaneko"));
  for (const v of [a2, b2, c]) rappelerEnergie(m, v);
  assert.equal(a2.energie!.mode, "eco"); assert.equal(a2.energie!.niveau, a.energie!.niveau); assert.equal(b2.energie!.pedale, pedale); assert.equal(c.energie!.mode, "normal");
  a.energie!.choisirMode("ve"); garderEnergie(m, a); const a3 = new Voiture(voitureParId("shizuku")); rappelerEnergie(m, a3); assert.notEqual(a3.energie!.mode, "ve");
  m.setItem(CLE_ENERGIE, "abîmé"); rappelerEnergie(m, new Voiture(voitureParId("shizuku")));
});

test("palettes : de la roue libre au plus fort niveau, puis une pédale, et retour", () => {
  const e = new Voiture(voitureParId("libellule")).energie!; while (e.changerNiveau(-1));
  const haut = e.options.retenue.length - 1; for (let i = 0; i < haut; i++) e.palette(1);
  assert.equal(e.niveau, haut); assert.equal(e.pedale, false); e.palette(1); assert.equal(e.pedale, true); assert.equal(e.palette(1), "");
  e.palette(-1); assert.equal(e.pedale, false); e.palette(-1); assert.equal(e.niveau, haut - 1);
});

test("schéma : flèches sans clignotement, charge utile ramenée de vide à plein, touches libres", () => {
  const e = new Voiture(voitureParId("shizuku")).energie!;
  Object.assign(e.flux, { essence: 1, batterie: -1 }); assert.deepEqual(sensFlux(e), { essence: false, batterie: "" });
  Object.assign(e.flux, { essence: 20, batterie: -8 }); assert.deepEqual(sensFlux(e), { essence: true, batterie: "entre" });
  assert.equal(chargeAffichee(0.3), 0); assert.equal(chargeAffichee(0.9), 1); assert.ok(chargeAffichee(0.6) > 0.45 && chargeAffichee(0.6) < 0.65);
  const touches = Object.values(DEFAUT).flat(); assert.equal(new Set(touches).size, touches.length); assert.ok("retenue" in ACTIONS && "pedale" in ACTIONS);
});

test("récupération : chaque niveau se sent, et une pédale arrête la voiture sans le frein", () => {
  const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.012 });
  /** Temps de 80 à 30 km/h au lever de pied, puis vitesse 11 s après ce lever. */
  const lever = (id: string, niveau: number, pedale: boolean) => {
    const v = new Voiture(voitureParId(id)); Object.assign(v.aides, NIVEAUX.route.aides, { boiteAuto: true }); Object.assign(v.energie!, { niveau, pedale }); v.placer(0, 0, 0, sol, 80 / 3.6);
    let t = 0, a30 = Infinity; for (; t < 11 || (a30 === Infinity && t < 60); t += 0.001) { v.pas({ ...COMMANDES_NEUTRES }, sol); if (v.vitesse * 3.6 < 30) a30 = Math.min(a30, t); if (t < 11) fin = v.vitesse * 3.6; }
    return a30;
  };
  let fin = 0;
  for (const id of ["electrique", "libellule"]) {
    const t = [0, 1, 2].map((n) => lever(id, n, false)); assert.ok(t[0] > 1.5 * t[1] && t[1] > 1.3 * t[2], `${id} : ${t.map((x) => x.toFixed(1)).join(", ")} s`);
    const p = lever(id, 0, true); assert.ok(p < 0.9 * t[2], `${id}, une pédale : ${p.toFixed(1)} s contre ${t[2].toFixed(1)} s`); assert.ok(fin < 0.5, `${id} : roule encore à ${fin.toFixed(1)} km/h`);
  }
  const e = new Energie(optionsEnergie("voiture", voitureParId("electrique"))!); assert.ok(e.pedale); e.niveauSuivant(); assert.ok(!e.pedale && e.niveau === 0, "choisir un niveau coupe la conduite à une pédale");
  const suite: string[] = []; for (let i = 0; i < 4; i++) { suite.push(e.pedale ? "1P" : e.options.retenue[e.niveau].court); e.niveauSuivant(); } assert.deepEqual(suite, ["R1", "R2", "R3", "1P"], "un seul bouton, une pédale en dernier cran"); assert.ok(!e.pedale && e.niveau === 0);
});

test("panneau : consommation électrique signée, charge et capacité de la batterie, et les deux moteurs ensemble", () => {
  assert.deepEqual(chiffresEnergie(15, 100 / 3.6, 0.58, 0.91), ["15,0 kWh/100", "58 % · 0,9 kWh"]);
  assert.equal(chiffresEnergie(-20, 50 / 3.6, 0.5, 60)[0], "−40,0 kWh/100"); assert.equal(chiffresEnergie(0.42, 0, 0.5, 60)[0], "0,4 kW");
  for (const f of VOITURES.filter((x) => x.hybride && !x.hybride.prise)) {
    const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.012 }), v = new Voiture(f); v.placer(0, 0, 0, sol, 70 / 3.6); v.batterie = 0.6;
    const vus = new Set<string>(); for (const gaz of [0.05, 0.6, 1, 0]) for (let i = 0; i < 5000; i++) { v.pas({ ...COMMANDES_NEUTRES, gaz }, sol); if (i > 3000) vus.add(etatEnergie(v.energie!, v.tours)); if (i === 2900 && gaz === 0.6) assert.ok(v.energie!.flux.batterie > 3 && v.energie!.flux.essence > 10, `${f.id} : la batterie épaule l'essence dès une accélération moyenne`); }
    assert.ok(vus.has("LES DEUX") && vus.has("RÉCUP."), `${f.id} : ${[...vus]}`);
  }
});
