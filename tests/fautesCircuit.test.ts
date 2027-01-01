// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { construireCarteMonde } from "../src/carte/mondeProcedural.ts";
import { telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { estGrave } from "../src/pilotes.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { TraficCircuit } from "../src/traficCircuit.ts";
import { TYPES } from "../src/trafic.ts";
import { voitureParId } from "../src/voitures.ts";

const carte = construireCarteMonde(await telechargerCarteReelle("public/cartes/vermandois", async (f) => JSON.parse(readFileSync(f, "utf8"))), () => false), c = carte.circuit!.points, n = c.points.length, L = n * c.pas;
const creer = (erreurs = 0, cones = false, pluie = false) => { const t = new TraficCircuit({ points: c, mouille: () => pluie, cones: () => cones }); t.erreurs = erreurs; return t; };
const type = (id: string) => TYPES.findIndex((g) => g.fiche === id && !g.taxi);
const joueur = (s: number, d = 0, v = 0) => { const j = new Voiture(voitureParId("gti")), i = Math.round(s / c.pas) % n, p = c.points[i]; j.x = p.x - p.tz * d; j.z = p.z + p.tx * d; j.cap = Math.atan2(p.tx, -p.tz); j.u = v; return j; };
/** Un peloton pendant `duree` secondes : ce qui arrive pour 100 tours de pilote. */
const sinistralite = (erreurs: number, duree: number) => {
  const t = new TraficCircuit({ points: c, mouille: () => false, decor: (x, z) => carte.autour(x, z) }), j = joueur(2000, 70); t.erreurs = erreurs; t.regler(24, j.x, j.z);
  let s = 2000, metres = 0, touche = 0, sorties = 0, graves = 0, arret = 0, pire = 0; const accidents: { T: number; s: number; n: number }[] = [], fautes: unknown[] = [], dehors: boolean[] = [], vus = new Map<string, number>();
  for (let k = 0; k < duree * 50; k++) {
    const T = k * 0.02, p = c.points[Math.floor((s += 0.76) / c.pas) % n], avant = t.usagers.map((o) => o.libre > 0); j.x = p.x - p.tz * 70; j.z = p.z + p.tx * 70; j.u = 38;
    t.pas(0.02, j, (a, b) => { const cle = `${t.usagers.indexOf(a)}-${t.usagers.indexOf(b)}`; if (!a.libre && !b.libre && T - (vus.get(cle) ?? -9) > 4) touche++; vus.set(cle, T); });
    t.usagers.forEach((o, q) => {
      const e = t.etats[q], f = e.ia.faute; if (!o.libre) metres += o.vit * 0.02; if (estGrave(f) && f !== fautes[q]) graves++; fautes[q] = f; if (e.dehors && !dehors[q]) sorties++; dehors[q] = Boolean(e.dehors);
      if (o.libre > 0 && !avant[q]) { const a = accidents.find((a) => T - a.T < 12 && Math.abs(a.s - o.s) < 150); if (a) a.n++; else accidents.push({ T, s: o.s, n: 1 }); }
    });
    arret = t.usagers.filter((o, q) => !o.libre && o.vit < 1 && !t.etats[q].ia.hors).length >= 3 ? arret + 0.02 : 0; pire = Math.max(pire, arret);
  }
  const cent = (x: number) => (100 * x) / (metres / L); return { graves: cent(graves), legers: cent(touche + sorties), accidents: cent(accidents.length), chaine: accidents.filter((a) => a.n > 2).length, pire };
};
test("circuit, circulation : touchettes, sorties et accidents, ni jamais ni sans arrêt, selon les conducteurs choisis", () => {
  const [sans, prudents, realistes, imprudents] = [[0, 300], [1 / 3, 2500], [1, 2500], [3, 2500]].map(([e, d]) => sinistralite(e, d)); if (process.env.VOIR) console.log({ sans, prudents, realistes, imprudents });
  assert.equal(sans.graves + sans.legers + sans.accidents, 0, "réglage sans erreur");
  const tout = (x: typeof sans) => x.legers + x.accidents;
  assert.ok(prudents.graves > 0 && prudents.graves < realistes.graves * 0.6 && realistes.graves < imprudents.graves, `erreurs : ${prudents.graves} / ${realistes.graves} / ${imprudents.graves}`);
  assert.ok(tout(prudents) < tout(realistes) && tout(realistes) < tout(imprudents), `suites : ${tout(prudents)} / ${tout(realistes)} / ${tout(imprudents)}`);
  assert.ok(tout(realistes) > 1 && tout(realistes) < 8 && realistes.accidents < 2 && tout(imprudents) < 20, `réalistes ${tout(realistes)}, imprudents ${tout(imprudents)}`);
  for (const x of [prudents, realistes, imprudents]) assert.ok(x.chaine <= 2 && x.pire < 45, `chaînes ${x.chaine}, piste bouchée ${x.pire.toFixed(0)} s`);
});
test("circuit, circulation : aucune erreur grave ne commence juste devant ou à côté du joueur", () => {
  const t = creer(3), j = joueur(2000); t.regler(24, j.x, j.z); let s = 2000, graves = 0; const avant: unknown[] = [];
  for (let k = 0; k < 60000; k++) {
    const i = Math.floor((s % L) / c.pas), p = c.points[i], v = Math.min(45, 0.85 * t.allure(type("gti")).axe[i]); s += v * 0.02; j.x = p.x - p.tz * (c.demi[i] - 1); j.z = p.z + p.tx * (c.demi[i] - 1); j.cap = Math.atan2(p.tx, -p.tz); j.u = v; t.pas(0.02, j);
    t.usagers.forEach((o, q) => { const f = t.etats[q].ia.faute; if (estGrave(f) && f !== avant[q]) { graves++; const e = ((((o.s - s) % L) + L * 1.5) % L) - L / 2; assert.ok(e > 15 + 1.5 * v || e < -(15 + o.vit), `${f} à ${e.toFixed(0)} m du joueur`); } avant[q] = f; });
  }
  assert.ok(graves > 5, `${graves}`);
});
