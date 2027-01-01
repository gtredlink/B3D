// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { MOTOS } from "../src/motos.ts";
import { VOITURES } from "../src/voitures.ts";
import { Moto } from "../src/physique/moto.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { profilPourVehicule } from "../src/audio/moteurDsp.ts";
import type { ModeBoite } from "../src/physique/boite.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.012 }) as never, base = { gaz: 0, freinAvant: 0, freinArriere: 0, freinMain: 0, embrayage: 0, direction: 0, poids: 0 };
/** Freine de 90 à 25 km/h en descendant les rapports : régime moteur rapporté à celui des roues, au plus bas, et régime moyen au moment de rétrograder. */
function freiner(v: Moto | Voiture, frein: number, mode: ModeBoite | null) {
  Object.assign(v.aides, NIVEAUX.sport.aides, { boiteAuto: mode !== null, modeBoite: mode ?? "sport" });
  v.placer(0, 0, 0, sol, 25); const cruise = { ...base, gaz: 0.25 }; for (let i = 0; i < 400; i++) v.pas(cruise as never, sol);
  if (!mode) while (v.rapport < 4) { v.changerRapport(1); for (let i = 0; i < 200; i++) v.pas(cruise as never, sol); }
  let pire = 9, avant = v.rapport, depuis = 0; const passages: number[] = [];
  for (let i = 0; i < 6000 && v.vitesse > 7; i++) {
    if (!mode && i % 500 === 499) v.changerRapport(-1);
    const t = v.tours; v.pas({ ...base, freinAvant: frein, freinArriere: frein * 0.6 } as never, sol);
    depuis++; if (v.rapport < avant) { passages.push(t / v.fiche.rupteur); depuis = 0; } avant = v.rapport;
    const roue = v instanceof Moto ? (v.vitesse / v.fiche.rayonArriere) * v.demult(v.rapport) * 9.549 : 0;
    if (roue > v.fiche.ralenti * 2 && i > 200 && depuis > 90) // le temps du coup de gaz
      pire = Math.min(pire, v.tours / roue);
  }
  return { pire, passages: passages.length, moyen: passages.reduce((a, b) => a + b, 0) / Math.max(1, passages.length) };
}
const BOITES = MOTOS.filter((f) => !f.electrique && !f.variateur && f.rapports.length > 3);

test("moto au freinage : le moteur reste en prise, il ne retombe pas au ralenti en descendant les rapports", () => {
  for (const [i, f] of BOITES.entries()) for (const frein of i % 3 ? [0.6] : [0, 0.6]) {
    const r = freiner(new Moto(f), frein, null); // Au ralenti il serait à moins de 50 % ; la roue arrière délestée glisse, d'où la marge.
    assert.ok(r.pire > 0.75, `${f.id}, frein ${frein} : moteur à ${(r.pire * 100).toFixed(0)} % du régime de la roue`);
  }
});
test("moto en automatique : Éco descend ses rapports bas, Route au milieu, Sport dans les tours", () => {
  for (const id of ["nobushi600", "roadster", "guepier600", "mesange_mt", "custom"]) {
    const f = MOTOS.find((m) => m.id === id)!, [e, d, s] = (["eco", "route", "sport"] as const).map((m) => freiner(new Moto(f), 0.6, m));
    assert.ok(e.passages && d.passages && s.passages, `${id} : ${e.passages}, ${d.passages}, ${s.passages} rétrogradages`); assert.ok(e.moyen < d.moyen && d.moyen < s.moyen && s.moyen > 0.42 && s.moyen < 0.85, `${id} : ${[e, d, s].map((x) => x.moyen.toFixed(2)).join(" / ")}`);
    assert.ok(Math.min(e.pire, d.pire, s.pire) > 0.8, `${id} : moteur débrayé`);
  }
});
test("rétrogradage en manuelle : petit coup de gaz du conducteur, à moto comme en voiture", () => {
  for (const id of ["brise", "sorano2000", "citadine"]) {
    const v = new Voiture(VOITURES.find((f) => f.id === id)!); Object.assign(v.aides, NIVEAUX.sport.aides, { boiteAuto: false }); v.placer(0, 0, 0, sol, 20); for (let i = 0; i < 300; i++) v.pas({ ...base, gaz: 0.2 } as never, sol);
    while (v.rapport < 4) { v.changerRapport(1); for (let i = 0; i < 250; i++) v.pas({ ...base, gaz: 0.2 } as never, sol); }
    const t = v.tours; let bas = t; v.changerRapport(-1); assert.equal(v.rapport, 3); for (let i = 0; i < 300; i++) { v.pas(base as never, sol); bas = Math.min(bas, v.tours); }
    assert.ok(bas > t * 0.95 && v.tours > t * 1.1, `${id} : ${t.toFixed(0)} > ${bas.toFixed(0)} > ${v.tours.toFixed(0)}`);
  }
  for (const f of BOITES) assert.ok(profilPourVehicule(f.id, f.typeSon, "moto", f as never).talon! >= 0.6, f.id);
});
