// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Barème de carrosserie (`pieces.ts`) : ordres de grandeur d'un vrai devis, pour tout le parc. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { factureChoc } from "../outils/pieces.ts";
import { creerDegats, garderDegats, reparerDegats, reprendreDegats } from "../src/degats.ts";
import { MOTOS } from "../src/motos.ts";
import { chiffrer, tauxHoraire } from "../src/pieces.ts";
import { baremePour, factureReparation, prixVehicule } from "../src/valeur.ts";
import { VOITURES } from "../src/voitures.ts";

const voiture = (id: string) => VOITURES.find((f) => f.id === id)!;
test("devis de choc : une citadine moderne coûte des milliers d'euros dès 40 km/h, avec le détail des pièces", () => {
  const f = voiture("pastille"), petit = factureChoc(f, 15).total, moyen = factureChoc(f, 25).total, gros = factureChoc(f, 40);
  assert.ok(petit > 200 && petit < 800, `15 km/h : ${petit} €`); assert.ok(moyen > 1500 && moyen < 3500, `25 km/h : ${moyen} €`); assert.ok(gros.total > 5000 && gros.total < 9000, `40 km/h : ${gros.total} €`);
  for (const n of ["pare-chocs avant", "capot", "airbags et ceintures"]) assert.ok(gros.lignes.some((l) => l.nom === n), n);
  const piece = gros.lignes.reduce((s, l) => s + l.piece, 0) / gros.total; assert.ok(piece > 0.5 && piece < 0.8, `pièces : ${Math.round(100 * piece)} %`);
  assert.ok(!factureChoc(voiture("musette"), 40).lignes.some((l) => l.nom.startsWith("airbags")), "pas d'airbag sur une ancienne");
});
test("devis de choc : tout le parc croît avec la vitesse, sans dépasser la valeur du véhicule", () => {
  for (const f of [...VOITURES, ...MOTOS]) {
    let avant = -1; for (const v of [15, 25, 40, 60, 90]) { const x = factureChoc(f, v); assert.ok(x.total >= avant * 0.95, `${f.id} à ${v} km/h : ${x.total} après ${avant}`); assert.ok(x.total <= prixVehicule(f), f.id); assert.equal(x.total, x.lignes.reduce((s, l) => s + l.cout, 0), f.id); for (const l of x.lignes) assert.equal(l.cout, l.piece + l.main); avant = x.total; }
    const t = tauxHoraire(baremePour(f)); assert.ok(t >= 70 && t <= 190); assert.equal(factureReparation(creerDegats(), baremePour(f)).total, 0);
  }
});
test("devis de choc : la moindre marque se redresse", () => {
  for (const id of ["pastille", "gt3rs"]) for (const total of [0.001, 0.01, 0.05]) { const d = creerDegats(); d.total = total; const f = factureReparation(d, baremePour(voiture(id))); assert.ok(f.total >= 70, `${id} ${total} : ${f.total} €`); }
});

test("moteur noyé : une ligne à part, moins chère qu'un moteur neuf, gardée puis effacée par la réparation", () => {
  for (const f of [voiture("gti7"), voiture("electrique"), ...["roadster", "electrique"].map((id) => MOTOS.find((m) => m.id === id)!)]) {
    const b = baremePour(f), d = creerDegats(), casse = creerDegats(); d.moteurCasse = d.noye = casse.moteurCasse = true;
    const l = chiffrer(d, b), neuf = chiffrer(casse, b); assert.ok(l.length === 1 && /noyé/.test(l[0].nom), f.id); assert.ok(l[0].cout > 0 && l[0].cout < neuf[0].cout, `${f.id} : ${l[0].cout} pour ${neuf[0].cout}`);
    const garde = garderDegats(d); assert.equal(garde?.noye, true); reparerDegats(d); assert.equal(d.noye || d.moteurCasse, false); reprendreDegats(d, garde); assert.equal(d.noye && d.moteurCasse, true);
  }
});
