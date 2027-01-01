// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fatigueDe } from "../src/audio/usure.ts";
import { type InstantPneus, lireCreve, METRES_GOMME, roueAPlat, SuiviPneus } from "../src/crevaison.ts";
import { choixConseille, etablirDevis } from "../src/devis.ts";
import { GestionnaireGarage } from "../src/garage.ts";
import { motoParId } from "../src/motos.ts";
import { SANS_ENNUI } from "../src/pannes.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { carnetNeuf, lireCarnet } from "../src/usure.ts";
import { voitureParId } from "../src/voitures.ts";

const graine = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const BASE: InstantPneus = { genre: "voiture", metres: 0, vitesse: 20, lateral: 0, frein: 0, frotte: 0, arriere: true, terre: false, hasard: true };
test("crevaison au hasard : une pour 25 000 km environ, jamais en virage, en épreuve ou au bac à sable", () => {
  const h = graine(7); let n = 0; const m = new SuiviPneus(h); for (let k = 0; k < 400_000; k++) { const c = carnetNeuf(); if (m.pas(0.05, c, { ...BASE, metres: 10_000 })) n++; }
  assert.ok(n > 130 && n < 190, `${n} pour 4 millions de km`);
  const v = new SuiviPneus(graine(3)); for (let k = 0; k < 100_000; k++) { const c = carnetNeuf(); assert.equal(v.pas(0.05, c, { ...BASE, metres: 10_000, lateral: 5 }), null); assert.equal(v.pas(0.05, c, { ...BASE, metres: 10_000, hasard: false }), null); }
});
test("éclatement : pneu usé à la corde qui glisse, ou burn interminable ; un burn court sur pneus sains ne risque rien", () => {
  const essai = (use: number, s: number, frotte: number) => { let n = 0; for (let g = 1; g <= 40; g++) { const c = carnetNeuf(), m = new SuiviPneus(graine(g * 77)); c.use.pneus = use; for (let t = 0; t < s && !c.creve; t += 0.05) m.pas(0.05, c, { ...BASE, vitesse: 0, frotte }); if (c.creve) { n++; assert.ok(c.creve.roue >= 2); } } return n / 40; };
  assert.equal(essai(0.3, 30, 12), 0); assert.ok(essai(0.3, 180, 12) > 0.9); assert.ok(essai(2.6, 20, 8) > 0.8); assert.ok(essai(1.2, 20, 8) < 0.1);
});
test("à plat : le pneu seul si l'on s'arrête vite, puis la jante, puis l'aile ; le devis suit", () => {
  const c = carnetNeuf(), m = new SuiviPneus(); c.creve = lireCreve({ roue: 1, air: 0.2, vite: true })!; const dits: string[] = [];
  const rouler = (metres: number) => { for (let k = 0; k < metres; k++) { const e = m.pas(0.1, c, { ...BASE, vitesse: 6, metres: 1 }); if (e) dits.push(e); } }, devis = () => etablirDevis({ carnet: c, elecs: [], electrique: false, sansEmbrayage: false, neuf: 20_000, genre: "voiture", facture: { total: 0, aPayer: 0, lignes: [] } as never, credits: 1e6, difficulte: "moyen", tarifs: { reparation: 1, entretien: 1 } }).find((l) => l.cle === "creve")!;
  rouler(400); assert.equal(c.creve.jante, 0); assert.equal(devis().nom, "Pneu neuf"); const seul = devis().prix; assert.ok(seul >= 90 && seul < 200, `${seul} €`);
  rouler(2200); assert.deepEqual(dits, ["jante"]); assert.ok(c.creve.jante > 0.2 && c.creve.metres > METRES_GOMME.voiture); assert.ok(devis().prix > 1.6 * seul); rouler(3000); assert.ok(c.creve.aile > 0.2);
  const f = fatigueDe(c, "voiture", 1); assert.ok(f.plat === 1 && f.jante === 1); assert.equal(fatigueDe(carnetNeuf(), "voiture", 1).plat, 0);
  assert.equal(lireCarnet(JSON.parse(JSON.stringify(c))).creve!.roue, 1); assert.equal(lireCarnet({ creve: 3 }).creve, undefined);
});
test("conduite à plat : la voiture ralentit et freine moins bien, mais reste conduisible ; la moto aussi", () => {
  const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
  for (const v of [new Voiture(voitureParId("pastille")), new Moto(motoParId("roadster"))]) {
    const moto = v instanceof Moto, essai = (plat: boolean, jante = false) => { v.placer(0, 0, 0, sol, 22); v.ennuis = plat ? { ...SANS_ENNUI, plat: { roue: 0, mou: 1, jante } } : SANS_ENNUI; for (let i = 0; i < 3000; i++) v.pas({ ...COMMANDES_NEUTRES }, sol); const lent = v.vitesse, cote = Math.abs(v.x); assert.ok(!v.chute); v.placer(0, 0, 0, sol, 22); let t = 0; while (v.vitesse > 0.5 && t < 20) { v.pas({ ...COMMANDES_NEUTRES, freinAvant: 0.7, freinArriere: 0.3 }, sol); t += 0.001; } assert.ok(!v.chute, moto ? "moto au sol" : "tonneau"); return { lent, cote, t }; };
    const sain = essai(false), plat = essai(true), nu = essai(true, true); assert.ok(plat.lent < sain.lent - 0.3 && nu.lent < plat.lent, `${sain.lent} ${plat.lent} ${nu.lent}`); assert.ok(plat.t >= sain.t * 0.99 && plat.cote < 12, `${JSON.stringify([sain, plat])}`);
  }
  assert.equal(roueAPlat(carnetNeuf(), "voiture"), undefined);
});
test("crevaison lente : réparation proposée d'abord ; sinon un pneu, l'essieu ou le train, un seul choix", () => {
  const de = (use: number, x: object) => { const c = carnetNeuf(); c.use.pneus = use; c.creve = lireCreve({ roue: 2, air: 0.5, ...x })!; const l = etablirDevis({ carnet: c, elecs: [], electrique: false, sansEmbrayage: false, neuf: 20_000, genre: "voiture", facture: { total: 0, aPayer: 0, lignes: [] } as never, credits: 1e6, difficulte: "moyen", tarifs: { reparation: 1, entretien: 1 } }); return { c, l, p: (k: string) => l.find((q) => q.cle === k), coche: [...choixConseille(l)] }; };
  const lente = de(0.5, {}); assert.deepEqual(lente.coche, ["meche"]); assert.ok(lente.p("meche")!.prix < 50 && lente.p("creve")!.nom === "Deux pneus arrière" && lente.p("pneus")); assert.ok(lente.p("creve")!.prix < lente.p("pneus")!.prix);
  assert.equal(de(0.1, {}).p("creve")!.nom, "Pneu neuf"); for (const x of [{ vite: true }, { flanc: true }, { metres: 800 }, { jante: 0.4 }]) { const d = de(0.5, x); assert.equal(d.p("meche"), undefined); assert.deepEqual(d.coche, ["creve"]); }
  assert.deepEqual(de(1.2, {}).coche, ["pneus"]); assert.ok(de(0.5, { jante: 0.4 }).p("pneus")!.prix > de(0.5, {}).p("pneus")!.prix); assert.equal(lireCreve({ roue: 1, flanc: true })!.flanc, true);
  const G = (k: "meche" | "creve" | "pneus") => { const g = new GestionnaireGarage(null as never), c = g.carnet("voiture", "gti7"); c.use.pneus = 0.6; c.creve = lireCreve({ roue: 0 })!; g.entretenir("voiture", "gti7", k, 0); assert.equal(c.creve, undefined); return c.use.pneus; };
  assert.equal(G("meche"), 0.6); assert.ok(Math.abs(G("creve") - 0.3) < 1e-9); assert.equal(G("pneus"), 0);
});
